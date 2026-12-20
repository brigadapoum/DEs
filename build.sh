#!/bin/sh
# Пересобрать архив после правки. Порядок: поднять "version" в module.json и поменять в "download" имя архива на disco-<версия>.zip, затем ./build.sh
set -e
cd "$(dirname "$0")"
V=$(python3 -c "import json;print(json.load(open('module.json'))['version'])")
grep -q "dist/disco-$V.zip" module.json || { echo "download в module.json не указывает на disco-$V.zip"; exit 1; }
mkdir -p dist  # старые архивы не удаляем: пока GitHub кэширует старый манифест, он должен находить свой архив
rm -f "dist/disco-$V.zip"
rm -f packs/*/LOCK
zip -qr "dist/disco-$V.zip" module.json scripts templates styles fonts lang art packs data README.md -x "packs/*/LOCK"
echo "dist/disco-$V.zip"
