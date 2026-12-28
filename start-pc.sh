#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f "package.json" ]; then
  echo "[HIBA] A package.json nem található a start-pc.sh mellett!"
  echo "Csomagold ki a teljes ZIP mappát, majd ott indítsd újra."
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[HIBA] A Node.js nincs telepítve ezen a gépen!"
  echo "Töltsd le és telepítsd innen: https://nodejs.org (LTS verzió)"
  exit 1
fi

echo "Node.js verzió: $(node -v)"

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp ".env.example" ".env"
  echo "Létrehoztam a .env fájlt a .env.example alapján."
fi

if [ ! -x "node_modules/.bin/tsx" ]; then
  echo "Első indítás: csomagok telepítése..."
  npm install --include=dev
fi

if [ ! -f "dist/index.html" ]; then
  echo "Alkalmazás előkészítése (build)..."
  npm run build
fi

echo ""
echo "Rugs by Balázs indul helyben: http://localhost:3000"
echo "A böngésző automatikusan megnyílik, amint a szerver kész."
echo ""

NODE_ENV=production OPEN_BROWSER=1 ./node_modules/.bin/tsx server.ts
