#!/usr/bin/env bash
# Builds one installable .vsix:  scripts/package.sh <Orca resources folder> win32-x64
set -euo pipefail
cd "$(dirname "$0")/.."
resources=$1 platform=$2 node=24.22.3 orca=$(cat ORCA_VERSION)
case $platform in
  win32-x64) name=node-win-x64 bin=bin/node.exe target=win32-x64 ;;
  darwin-arm64) name=node-bin-darwin-arm64 bin=bin/node target=darwin-arm64 ;;
  darwin-x64) name=node-darwin-x64 bin=bin/node target=darwin-x64 ;;
  linux-x64) name=node-linux-x64 bin=bin/node target=linux-x64-glibc ;;
  *) echo "unknown platform $platform" >&2; exit 1 ;;
esac
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
(cd "$work" && npm pack --silent "$name@$node" >/dev/null && tar xzf ./*.tgz)
node scripts/build-runtime.mjs --resources "$resources" --node "$work/package/$bin" --target "$target" --version "$orca"
npx --yes @vscode/vsce@4.1.1 package --no-dependencies --target "$platform"
