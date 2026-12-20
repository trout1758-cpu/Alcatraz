#!/usr/bin/env bash
# Tests for the Android app's server and phone relay (plain Java, no Android SDK needed).
# Run from anywhere:  android/test/run.sh
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
javac -d "$out" \
  "$here/app/src/main/java/com/alcatraz/tablet/GameServer.java" \
  "$here/test/ServerTest.java"
java -cp "$out" ServerTest "$here"
