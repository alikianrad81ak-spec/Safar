#!/bin/bash
# Baut Safar.apk mit den Android-Werkzeugen aus Ubuntu: apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java
set -e; cd "$(dirname "$0")"; J=/usr/share/java/com.android.android-23.jar; rm -rf out assets; mkdir -p out/cls assets/web; cp -r ${WEB:-../app}/. assets/web/; rm -f assets/web/sw.js
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath $J -classpath $J -d out/cls src/de/safar/app/*.java
aapt package -f -M AndroidManifest.xml -S res -A assets -I $J -0 arsc -0 woff2 -F out/a.apk
dalvik-exchange --dex --min-sdk-version=26 --output=out/classes.dex out/cls
(cd out && aapt add a.apk classes.dex >/dev/null); zipalign -f -p 4 out/a.apk out/b.apk
[ -f safar.jks ] || keytool -genkeypair -keystore safar.jks -storepass ${SAFAR_KEY:?Kennwort in SAFAR_KEY setzen} -alias safar -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=Safar, O=Hochschulprojekt"
apksigner sign --ks safar.jks --ks-pass env:SAFAR_KEY --min-sdk-version 26 --out Safar.apk out/b.apk; ls -la Safar.apk
