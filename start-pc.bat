@echo off
title Rugs by Balazs - Local Workshop App
echo.
echo ============================================
echo   Starting Rugs by Balazs (Local PC App)
echo ============================================
echo.

pushd "%~dp0"
if errorlevel 1 goto :err_dir

if not exist "package.json" goto :err_zip

where node >nul 2>nul
if not errorlevel 1 goto :node_ok

if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"

where node >nul 2>nul
if errorlevel 1 goto :err_node

:node_ok
echo Node.js found:
node -v
echo.

if exist ".env" goto :env_ok
if not exist ".env.example" goto :env_ok
copy ".env.example" ".env" >nul
echo Created .env from .env.example.
echo.

:env_ok
if exist "node_modules\.bin\tsx.cmd" goto :deps_ok
echo First launch: installing required packages (this can take 1-2 minutes)...
echo.
call npm install --include=dev
if errorlevel 1 goto :err_npm
echo.

:deps_ok
if exist "dist\index.html" goto :build_ok
echo Building the app for local use...
echo.
call npm run build
if errorlevel 1 goto :err_build
echo.

:build_ok
echo Starting local server on http://localhost:3000
echo Your browser will open automatically once the server is ready.
echo Keep this window open while using the app!
echo.

set "NODE_ENV=production"
set "OPEN_BROWSER=1"

if exist "node_modules\.bin\tsx.cmd" goto :run_local_tsx
call npx --yes tsx server.ts
goto :after_run

:run_local_tsx
call "node_modules\.bin\tsx.cmd" server.ts

:after_run
if errorlevel 1 goto :err_server
popd
echo.
echo Server stopped.
pause
exit /b 0

:err_dir
echo [ERROR] Could not open the application folder.
echo Make sure you extracted the files to a normal folder on your PC (e.g. Desktop or Documents).
echo.
pause
exit /b 1

:err_zip
echo [ERROR] package.json was not found next to start-pc.bat!
echo If you opened start-pc.bat directly inside a ZIP file:
echo   1. Right-click the ZIP file and choose "Extract All..."
echo   2. Open the extracted folder
echo   3. Double-click start-pc.bat there
echo.
pause
exit /b 1

:err_node
echo [ERROR] Node.js is not installed on this computer!
echo Download and install the LTS version from: https://nodejs.org
echo After installing Node.js, close this window and double-click start-pc.bat again.
echo.
pause
exit /b 1

:err_npm
echo.
echo [ERROR] npm install failed. Check your internet connection and the error above.
echo.
pause
exit /b 1

:err_build
echo.
echo [ERROR] App build failed. Check the error message above.
echo.
pause
exit /b 1

:err_server
echo.
echo [ERROR] The local server stopped with an error (see message above).
echo If port 3000 is already in use, try opening http://localhost:3000 in your browser.
echo.
pause
exit /b 1
