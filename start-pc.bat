@echo off
title Rugs by Balazs - Helyi Műhely Alkalmazás
cd /d "%~dp0"

if not exist "node_modules" (
  echo Elso inditas: fuggosegek telepitese...
  call npm install
)

if not exist "dist" (
  echo Alkalmazas buildelese...
  call npm run build
)

echo.
echo Rugs by Balazs elindult helyben: http://localhost:3000
echo Az ablakot ne zard be hasznalat kozben.
echo.
start "" "http://localhost:3000"
set NODE_ENV=production
node server.ts
