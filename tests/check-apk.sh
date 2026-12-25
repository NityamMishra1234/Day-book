#!/usr/bin/env bash
set -eu
apk="$(realpath "$1")"
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -d "$tmp" \
  app/src/main/java/dev/daybook/pocket/{OfflinePage,CreditParser}.java \
  tests/{OfflinePageTest,CreditParserTest}.java
java -cp "$tmp" dev.daybook.pocket.OfflinePageTest "$apk" "$tmp"
java -cp "$tmp" CreditParserTest
DAYBOOK_APK_TEST="$tmp" TZ=Asia/Kolkata node --test tests/*.test.cjs
