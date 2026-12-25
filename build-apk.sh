#!/usr/bin/env bash
# Standalone build for Android SDK 35 on Linux. Never check a signing key into source control.
set -euo pipefail
cd "$(dirname "$0")"
base="$PWD"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
bt="${BUILD_TOOLS:-$sdk/build-tools/35.0.0}"
platform="${ANDROID_JAR:-$sdk/platforms/android-35/android.jar}"
dest="${APK_OUT:-$base/build/Daybook.apk}"
: "${DAYBOOK_KEYSTORE:?Set DAYBOOK_KEYSTORE to a private PKCS12 file}"
: "${DAYBOOK_PASSWORD:?Set DAYBOOK_PASSWORD to its password}"
export DAYBOOK_PASSWORD
if [[ ! -e "$DAYBOOK_KEYSTORE" ]]; then
    (umask 077
     keytool -genkeypair -keystore "$DAYBOOK_KEYSTORE" -storetype PKCS12 -alias daybook \
        -storepass:env DAYBOOK_PASSWORD -keypass:env DAYBOOK_PASSWORD -validity 10000 \
        -keyalg RSA -keysize 3072 -sigalg SHA256withRSA -dname 'CN=Daybook Personal, O=Daybook, C=IN')
fi
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
src="$base/app/src/main"
mkdir -p "$tmp/classes" "$tmp/dex" "$(dirname "$dest")"
sed 's/<manifest xmlns:android/<manifest package="dev.daybook.pocket" xmlns:android/' "$src/AndroidManifest.xml" > "$tmp/AndroidManifest.xml"
"$bt/aapt2" compile --dir "$src/res" -o "$tmp/res.zip"
"$bt/aapt2" link -o "$tmp/app.apk" --manifest "$tmp/AndroidManifest.xml" -I "$platform" \
    -A "$src/assets" --min-sdk-version 26 --target-sdk-version 35 --version-name 1.0.1 --version-code 2 "$tmp/res.zip"
mapfile -d '' -t srcs < <(find "$src/java" -name '*.java' -print0)
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 \
   -Xlint:-options -bootclasspath "$platform:$bt/core-lambda-stubs.jar" -d "$tmp/classes" "${srcs[@]}"
mapfile -d '' -t classes < <(find "$tmp/classes" -name '*.class' -print0)
"$bt/d8" --min-api 26 --lib "$platform" --output "$tmp/dex" "${classes[@]}"
(cd "$tmp/dex"; zip -q -0 "$tmp/app.apk" classes.dex)
"$bt/zipalign" -f -p 4 "$tmp/app.apk" "$tmp/aligned.apk"
"$bt/apksigner" sign --ks "$DAYBOOK_KEYSTORE" --ks-key-alias daybook \
   --ks-pass env:DAYBOOK_PASSWORD --key-pass env:DAYBOOK_PASSWORD --v4-signing-enabled false \
   --out "$dest" "$tmp/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs "$dest"
"$bt/zipalign" -c -p 4 "$dest"
"$bt/aapt" dump badging "$dest" | grep -E '^(package:|sdkVersion|targetSdkVersion|launchable-activity:|uses-permission:|application-label:)'
echo "Built $dest"
