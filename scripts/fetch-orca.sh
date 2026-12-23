#!/usr/bin/env bash
# Gets one official Orca release and unpacks its resources folder (Linux only; it holds every platform's files).
#   scripts/fetch-orca.sh 1.4.320 <folder>
set -euo pipefail
version=$1 out=$2
mkdir -p "$out" && cd "$out"
curl -fsSL --retry 3 -o orca.AppImage "https://github.com/stablyai/orca/releases/download/v$version/orca-linux.AppImage"
chmod +x orca.AppImage
./orca.AppImage --appimage-extract >/dev/null
rm orca.AppImage
echo "$out/squashfs-root/resources"
