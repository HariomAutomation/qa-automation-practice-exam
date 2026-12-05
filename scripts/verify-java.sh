#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
JAVA_SRC_DIR="$ROOT_DIR/solutions/java"

BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT

echo "[1/3] Compiling pure-JDK selenium_mock and Java reference solutions..."
javac -d "$BUILD_DIR" \
  "$JAVA_SRC_DIR"/selenium_mock/*.java \
  "$JAVA_SRC_DIR"/BuggyFareCalculatorFixed.java \
  "$JAVA_SRC_DIR"/SeleniumBookingTest.java

echo "[2/3] Running BuggyFareCalculatorFixed..."
java -cp "$BUILD_DIR" BuggyFareCalculatorFixed

echo "[3/3] Running SeleniumBookingTest..."
java -cp "$BUILD_DIR" SeleniumBookingTest

echo "ALL JAVA & SELENIUM VERIFICATION CHECKS PASSED."
