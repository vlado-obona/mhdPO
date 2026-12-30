#!/usr/bin/env bash
# Pripraví Android projekt appky (Capacitor 8) v priečinku cap-build/ — spoločné pre
# vydanie (mhd-apk-offline.yml) aj skúšku zmenšenej appky (mhd-android-r8-test.yml),
# aby sa skúšalo presne to, čo sa vydá.
#
#   scripts/mhd/android-project.sh <verzia>          (z koreňa repozitára)
#   WEBVIEW_DEBUG=1  … povolí ladenie WebView (LEN skúšobný build na emulátore)
set -euo pipefail
VERSION="${1:?verzia}"
if [ "${WEBVIEW_DEBUG:-}" = 1 ]; then DBG=', "webContentsDebuggingEnabled": true'; else DBG=''; fi

mkdir cap-build && cd cap-build
npm init -y >/dev/null
npm i --no-audit --no-fund @capacitor/core@8.5.2 @capacitor/cli@8.5.2 @capacitor/android@8.5.2 @capacitor/geolocation@8.2.2 @capacitor/local-notifications@8.3.1 @capacitor/haptics@8.0.2 @capacitor/app@8.1.2 @capacitor-community/keep-awake@8.0.1 @capacitor-community/text-to-speech@8.0.2 @capgo/native-purchases@8.8.1 >/dev/null
cat > capacitor.config.json <<EOF
{
  "appId": "sk.operatorsystem.mhdpresov",
  "appName": "Odkiaľ Kam v$VERSION",
  "webDir": "www",
  "android": { "allowMixedContent": false$DBG }
}
EOF
cp -r ../mhd-app www
grep -q "APP_VERSION = '$VERSION'" www/app.js || { echo "::error::APP_VERSION v app.js nesedí s $VERSION"; exit 1; }
npx cap add android
npx cap sync android
grep -E 'targetSdkVersion|compileSdkVersion' android/variables.gradle
grep -q 'targetSdkVersion = 36' android/variables.gradle || { echo "::error::targetSdk nie je 36 (Google Play)"; exit 1; }
# oprávnenia: geolokácia (len pri používaní appky), nákup Plus cez Google Play Billing. Presné upozornenie na výstup:
# SCHEDULE_EXACT_ALARM pridáva plugin LocalNotifications (USE_EXACT_ALARM Google Play
# povoľuje len budíkom/kalendárom — nepoužívame).
M=android/app/src/main/AndroidManifest.xml
sed -i 's#</manifest>#    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n    <uses-permission android:name="com.android.vending.BILLING" />\n</manifest>#' "$M"
grep -c LOCATION "$M"
# widget „Najbližší autobus“ (Odkiaľ Kam Plus): natívny kód z android-native/
cp -r ../android-native/app/src/main/. android/app/src/main/
sed -i 's#</application>#    <receiver android:name=".NextBusWidget" android:exported="false" android:label="@string/widget_label">\n            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>\n            <meta-data android:name="android.appwidget.provider" android:resource="@xml/next_bus_widget_info" />\n        </receiver>\n    </application>#' "$M"
grep -q 'NextBusWidget' "$M" || { echo "::error::widget nie je v AndroidManifest"; exit 1; }
# Play Billing Library posiela diagnostiku o volaniach billing API do Google
# (datatransport/CCT). Appka nemá zbierať žiadne údaje (Data safety „nezbiera“),
# preto sa odosielač (backend CCT) z manifestu odstráni — logger knižnice je
# celý v try/catch, udalosti ostanú bez backendu a zahodia sa; nákupy fungujú.
grep -q 'xmlns:tools=' "$M" || sed -i 's#<manifest #<manifest xmlns:tools="http://schemas.android.com/tools" #' "$M"
sed -i 's#</application>#    <service android:name="com.google.android.datatransport.runtime.backends.TransportBackendDiscovery" tools:node="remove" />\n    </application>#' "$M"
grep -q 'TransportBackendDiscovery' "$M" || { echo "::error::odstránenie diagnostiky nie je v AndroidManifest"; exit 1; }
grep -q 'registerPlugin(WidgetBridgePlugin.class)' android/app/src/main/java/sk/operatorsystem/mhdpresov/MainActivity.java || { echo "::error::MainActivity bez WidgetBridge"; exit 1; }
# režim cesty: služba v popredí (typ „location“) drží GPS aj pri zamknutom displeji,
# aby upozornenie na výstup išlo podľa skutočnej polohy autobusu (zápchy, meškanie).
# Spúšťa sa len z otvorenej appky (poloha „pri používaní“) — bez ACCESS_BACKGROUND_LOCATION.
sed -i 's#</manifest>#    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />\n</manifest>#' "$M"
sed -i 's#</application>#    <service android:name=".TripTrackerService" android:exported="false" android:foregroundServiceType="location" />\n    </application>#' "$M"
grep -q 'TripTrackerService' "$M" && grep -q 'FOREGROUND_SERVICE_LOCATION' "$M" || { echo "::error::sledovanie cesty nie je v AndroidManifest"; exit 1; }
grep -q 'registerPlugin(TripTrackerPlugin.class)' android/app/src/main/java/sk/operatorsystem/mhdpresov/MainActivity.java || { echo "::error::MainActivity bez TripTracker"; exit 1; }
! grep -q 'ACCESS_BACKGROUND_LOCATION' "$M" || { echo "::error::ACCESS_BACKGROUND_LOCATION nechceme"; exit 1; }

# ── R8: zmenšenie a znejasnenie kódu (Google Play žiada optimalizovaný DEX) ──
# Pravidlá pre pluginy prináša knižnica Capacitor, vlastné sú v android-native/proguard-rules.pro.
# Mapovanie názvov (mapping.txt) je súčasťou AAB, takže pády v Play Console ostanú čitateľné.
# -PapkSuffix=.github → iný balíček pre APK z GitHubu (dá sa nainštalovať vedľa appky z Play).
G=android/app/build.gradle
cp ../android-native/proguard-rules.pro android/app/proguard-rules.pro
python3 - "$G" <<'PY'
import sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
old = """            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
"""
new = """            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
            if (project.hasProperty('apkSuffix')) { applicationIdSuffix project.property('apkSuffix') }
"""
if s.count(old) != 1:
    sys.exit('::error::android/app/build.gradle má inú šablónu – R8 sa nezapol')
open(p, 'w', encoding='utf-8').write(s.replace(old, new))
PY
grep -q 'minifyEnabled true' "$G"

# ikony
npm i --no-audit --no-fund -D @capacitor/assets sharp >/dev/null
mkdir -p assets
node -e "const s=require('sharp'); s('../mhd-app/icons/icon-512.png').resize(1024,1024).png().toFile('assets/logo.png').then(()=>console.log('logo ok'))"
npx capacitor-assets generate --android || echo "generovanie ikon zlyhalo — ostane predvolena"
