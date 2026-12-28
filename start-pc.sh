#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d "node_modules" ]; then
  echo "Első indítás: függőségek telepítése..."
  npm install
fi

if [ ! -d "dist" ]; then
  echo "Alkalmazás buildelése..."
  npm run build
fi

echo ""
echo "Rugs by Balázs elindult helyben: http://localhost:3000"
echo ""

if command -v open >/dev/null 2>&1; then
  open "http://localhost:3000" || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:3000" || true
fi

NODE_ENV=production node server.ts
