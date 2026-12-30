# Pravidlá R8 pre Odkiaľ Kam (kopíruje scripts/mhd/android-project.sh do android/app/).
# Pluginy Capacitoru (aj naše WidgetBridge a TripTracker) chráni proguard-rules.pro
# knižnice @capacitor/android: „public class * extends com.getcapacitor.Plugin { *; }“.

# čitateľné pády v Play Console (čísla riadkov + mapping.txt z AAB)
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# anotácie pluginov a metódy volané z JavaScriptu cez WebView
-keepattributes RuntimeVisibleAnnotations,RuntimeVisibleParameterAnnotations,AnnotationDefault
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }
