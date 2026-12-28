const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const { pathToFileURL } = require('url');

let mainWindow = null;

function findFreePort(preferred = 3000) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => {
      const fallback = net.createServer();
      fallback.listen(0, '127.0.0.1', () => {
        const { port } = fallback.address();
        fallback.close(() => resolve(port));
      });
    });
    tester.listen(preferred, '127.0.0.1', () => {
      tester.close(() => resolve(preferred));
    });
  });
}

function loadUserEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function waitForServer(url, retries = 40) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (left <= 0) return reject(new Error('Local server timed out'));
        setTimeout(() => attempt(left - 1), 150);
      });
      req.end();
    };
    attempt(retries);
  });
}

async function createDesktopWindow() {
  const userDataDir = app.getPath('userData');
  const dataDir = path.join(userDataDir, 'data');
  const envFile = path.join(userDataDir, '.env');
  fs.mkdirSync(dataDir, { recursive: true });

  // Create template .env in user data folder on first launch for Synology NAS sync config
  if (!fs.existsSync(envFile)) {
    fs.writeFileSync(
      envFile,
      [
        '# Rugs by Balazs - Helyi PC + Synology NAS szinkron beallitasok',
        '# DEVICE_NAME=Balazs-PC',
        '# NAS_SYNC_DIR=Z:\\RugsByBalazs',
        '# NAS_WEBDAV_URL=',
        '# NAS_WEBDAV_USER=',
        '# NAS_WEBDAV_PASS=',
        '',
      ].join('\n'),
      'utf8'
    );
  }
  loadUserEnvFile(envFile);

  const port = await findFreePort(3000);
  const appRoot = app.getAppPath();
  const staticDir = path.join(appRoot, 'dist');
  const serverEntry = path.join(appRoot, 'dist-server', 'server.mjs');

  process.env.NODE_ENV = 'production';
  process.env.PORT = String(port);
  process.env.BIND_HOST = '127.0.0.1';
  process.env.DATA_DIR = dataDir;
  process.env.STATIC_DIR = staticDir;

  await import(pathToFileURL(serverEntry).href);

  const localUrl = `http://127.0.0.1:${port}`;
  await waitForServer(`${localUrl}/api/health`);

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    title: 'Rugs by Balázs',
    backgroundColor: '#0B141E',
    icon: path.join(appRoot, 'public', 'pwa-512x512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  await mainWindow.loadURL(localUrl);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createDesktopWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createDesktopWindow();
  }
});
