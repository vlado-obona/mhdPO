# Pravidlá R8 pre Odkiaľ Kam (kopíruje scripts/mhd/android-project.sh do android/app/).
# Pluginy Capacitoru (aj naše WidgetBridge a TripTracker) chráni proguard-rules.pro
# knižnice @capacitor/android: „public class * extends com.getcapacitor.Plugin { *; }“.

# čitateľné pády v Play Console (čísla riadkov + mapping.txt z AAB)
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# anotácie pluginov a metódy volané z JavaScriptu cez WebView
-keepattributes RuntimeVisibleAnnotations,RuntimeVisibleParameterAnnotations,AnnotationDefault
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }

# Capacitor a pluginy čítajú svoje anotácie (názov, povolenia, metódy) až za behu. R8 nevidí
# žiadnu triedu, ktorá by tie anotácie implementovala, a čítanie povolení nahradil hodnotou
# null → appka spadla pri otvorení mapy (skúška na emulátore 30. 12. 2026). Pravidlá
# v knižnici chránia len triedy pluginov, preto jadro aj pluginy ostávajú celé.
-keep class com.getcapacitor.** { *; }
-keep interface com.getcapacitor.** { *; }
-keep @interface com.getcapacitor.** { *; }
-keep class com.capacitorjs.plugins.** { *; }
-keep class ee.forgr.nativepurchases.** { *; }
-keep class sk.operatorsystem.mhdpresov.** { *; }
