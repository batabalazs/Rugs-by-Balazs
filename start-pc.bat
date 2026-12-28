@echo off
title Rugs by Balazs - Helyi Muhely Alkalmazas
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [HIBA] A Node.js nincs telepitve ezen a gepen!
  echo Toltsd le es telepitsd innen: https://nodejs.org (LTS verzio)
  echo.
  pause
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do echo Node.js verzio: %%v

if not exist ".env" (
  if exist ".env.example" (
    copy ".env.example" ".env" >nul
    echo Letrehoztam a .env fajlt a .env.example alapjan.
  )
)

if not exist "node_modules" (
  echo.
  echo Elso inditas: csomagok telepitese ^(ez 1-2 percig tarthat^)...
  call npm install
  if errorlevel 1 (
    echo.
    echo [HIBA] Az npm install nem sikerult!
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo.
  echo Alkalmazas elokeszitese ^(build^)...
  call npm run build
  if errorlevel 1 (
    echo.
    echo [HIBA] A build nem sikerult!
    pause
    exit /b 1
  )
)

echo.
echo Rugs by Balazs indul helyben: http://localhost:3000
echo Ha a bongeszo nem nyilik meg magatol, ird be: http://localhost:3000
echo Ne zard be ezt az ablakot hasznalat kozben!
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
set NODE_ENV=production
call npx tsx server.ts
if errorlevel 1 (
  echo.
  echo [HIBA] A szerver leallt egy hiba miatt.
  pause
  exit /b 1
)
