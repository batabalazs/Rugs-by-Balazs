#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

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

if [ ! -d "node_modules" ]; then
  echo "Első indítás: csomagok telepítése..."
  npm install
fi

if [ ! -f "dist/index.html" ]; then
  echo "Alkalmazás előkészítése (build)..."
  npm run build
fi

echo ""
echo "Rugs by Balázs elindult helyben: http://localhost:3000"
echo ""

(sleep 2 && (open "http://localhost:3000" 2>/dev/null || xdg-open "http://localhost:3000" 2>/dev/null || true)) &
NODE_ENV=production npx tsx server.ts
