#!/usr/bin/env bash
# Tests for the Android app's server, phone relay and updater (plain Java, no Android SDK needed).
# Run from anywhere:  android/test/run.sh
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
src="$here/app/src/main/java/com/harrispartypack/tv"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
javac -d "$out" "$src/GameServer.java" "$src/Updater.java" "$here/test/ServerTest.java"
java -cp "$out" ServerTest "$here"
