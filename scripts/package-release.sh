#!/usr/bin/env bash
# Builds release/intentora-<version>.zip from the committed files, with a checksum list the app compares itself against.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="$(node -p "require('./package.json').version")"
NAME="intentora-$VERSION"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

git archive --prefix="$NAME/" HEAD | tar -x -C "$WORK"
node scripts/write-manifest.mjs "$WORK/$NAME" "$VERSION"
mkdir -p release
rm -f "release/$NAME.zip"
(cd "$WORK" && zip -qrX "$OLDPWD/release/$NAME.zip" "$NAME")
(cd release && sha256sum "$NAME.zip" > "$NAME.zip.sha256")
echo "release/$NAME.zip"
