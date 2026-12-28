import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DEVICE_NAME = (process.env.DEVICE_NAME || os.hostname() || 'Műhely-PC').slice(0, 64);

// Local PC cache & state directory (fast offline execution on this computer)
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const DB_FILE = path.join(DATA_DIR, 'workshop.db.json');
const META_FILE = path.join(DATA_DIR, 'sync.meta.json');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

for (const dir of [DATA_DIR, BACKUPS_DIR, UPLOADS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// Synology NAS sync configuration (server-side env only — NAS stores & syncs data, PC runs app)
const RAW_NAS_SYNC_DIR = process.env.NAS_SYNC_DIR?.trim() || '';
const NAS_SYNC_DIR = RAW_NAS_SYNC_DIR ? path.resolve(RAW_NAS_SYNC_DIR) : null;
const MAX_BACKUPS = 14;
const ALLOWED_UPLOAD_EXT = new Map<string, string>([
  ['image/png', 'png'],
  ['image/jpeg', 'jpg'],
  ['image/webp', 'webp'],
]);

type SyncMode = 'folder' | 'webdav' | 'local';

interface SyncMeta {
  deviceId: string;
  revision: number;
  lastSyncedAt: string | null;
  pendingChanges: boolean;
  deletedIds: Record<string, string>; // id -> ISO deletion timestamp
}

interface WorkshopPayload {
  projects: Array<Record<string, unknown>>;
  orders: Array<Record<string, unknown>>;
  patterns: Array<Record<string, unknown>>;
  inventory: Array<Record<string, unknown>>;
  logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  settings: Record<string, unknown>;
  statsByYear: Record<string, unknown>;
}

interface SyncEnvelope {
  state: WorkshopPayload;
  updatedAt: string;
  deviceName: string;
  revision: number;
  deletedIds: Record<string, string>;
}

function getWebDavConfig(): { url: URL; user: string; pass: string } | null {
  const rawUrl = process.env.NAS_WEBDAV_URL?.trim();
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return {
      url: parsed,
      user: process.env.NAS_WEBDAV_USER || '',
      pass: process.env.NAS_WEBDAV_PASS || '',
    };
  } catch {
    return null;
  }
}

function getSyncMode(): SyncMode {
  if (NAS_SYNC_DIR) return 'folder';
  if (getWebDavConfig()) return 'webdav';
  return 'local';
}

function loadSyncMeta(): SyncMeta {
  try {
    if (fs.existsSync(META_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(META_FILE, 'utf8')) as Partial<SyncMeta>;
      return {
        deviceId: parsed.deviceId || crypto.randomUUID(),
        revision: Number(parsed.revision) || 0,
        lastSyncedAt: parsed.lastSyncedAt || null,
        pendingChanges: Boolean(parsed.pendingChanges),
        deletedIds: parsed.deletedIds && typeof parsed.deletedIds === 'object' ? parsed.deletedIds : {},
      };
    }
  } catch {
    // Recreate meta below
  }
  const fresh: SyncMeta = {
    deviceId: crypto.randomUUID(),
    revision: 0,
    lastSyncedAt: null,
    pendingChanges: false,
    deletedIds: {},
  };
  atomicWriteJson(META_FILE, fresh);
  return fresh;
}

function saveSyncMeta(meta: SyncMeta): void {
  atomicWriteJson(META_FILE, meta);
}

function atomicWriteJson(filePath: string, payload: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = path.join(
    dir,
    `.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.json`
  );
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpFile, filePath);
}

function isValidImageMagic(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false;
  if (ext === 'png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === 'jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === 'webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function isValidImageName(name: string): boolean {
  return /^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(name);
}

function validateWorkshopState(candidate: unknown): candidate is WorkshopPayload {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return false;
  const obj = candidate as Record<string, unknown>;
  return (
    Array.isArray(obj.projects) &&
    Array.isArray(obj.orders) &&
    Array.isArray(obj.patterns) &&
    Array.isArray(obj.inventory) &&
    Array.isArray(obj.logs) &&
    Array.isArray(obj.notifications) &&
    typeof obj.settings === 'object' &&
    obj.settings !== null &&
    typeof obj.statsByYear === 'object' &&
    obj.statsByYear !== null
  );
}

function stampRecordUpdates(
  incoming: WorkshopPayload,
  previous: WorkshopPayload | null,
  nowIso: string
): WorkshopPayload {
  const stampList = (
    nextList: Array<Record<string, unknown>>,
    prevList: Array<Record<string, unknown>> | undefined
  ) => {
    const prevById = new Map<string, Record<string, unknown>>();
    for (const item of prevList || []) {
      if (typeof item.id === 'string') prevById.set(item.id, item);
    }
    return nextList.map((item) => {
      const id = typeof item.id === 'string' ? item.id : '';
      const prevItem = id ? prevById.get(id) : undefined;
      if (!prevItem) {
        return { ...item, _updatedAt: typeof item._updatedAt === 'string' ? item._updatedAt : nowIso };
      }
      const { _updatedAt: _a, ...prevClean } = prevItem;
      const { _updatedAt: _b, ...nextClean } = item;
      const changed = JSON.stringify(prevClean) !== JSON.stringify(nextClean);
      return {
        ...item,
        _updatedAt: changed ? nowIso : (prevItem._updatedAt as string) || nowIso,
      };
    });
  };

  return {
    ...incoming,
    projects: stampList(incoming.projects, previous?.projects),
    orders: stampList(incoming.orders, previous?.orders),
    patterns: stampList(incoming.patterns, previous?.patterns),
    inventory: stampList(incoming.inventory, previous?.inventory),
    logs: stampList(incoming.logs, previous?.logs),
    notifications: stampList(incoming.notifications, previous?.notifications),
  };
}

function mergeByIdLWW(
  localList: Array<Record<string, unknown>>,
  remoteList: Array<Record<string, unknown>>,
  deletedIds: Record<string, string>
): { merged: Array<Record<string, unknown>>; remoteWins: number } {
  const map = new Map<string, Record<string, unknown>>();
  let remoteWins = 0;

  for (const item of localList) {
    if (typeof item.id === 'string') map.set(item.id, item);
  }

  for (const remoteItem of remoteList) {
    const id = typeof remoteItem.id === 'string' ? remoteItem.id : null;
    if (!id) continue;
    const localItem = map.get(id);
    if (!localItem) {
      map.set(id, remoteItem);
      remoteWins += 1;
      continue;
    }
    const localTs = typeof localItem._updatedAt === 'string' ? localItem._updatedAt : '';
    const remoteTs = typeof remoteItem._updatedAt === 'string' ? remoteItem._updatedAt : '';
    if (remoteTs > localTs) {
      map.set(id, remoteItem);
      remoteWins += 1;
    }
  }

  const merged = Array.from(map.values()).filter((item) => {
    const id = typeof item.id === 'string' ? item.id : '';
    const delTs = deletedIds[id];
    if (!delTs) return true;
    const itemTs = typeof item._updatedAt === 'string' ? item._updatedAt : '';
    return itemTs > delTs;
  });

  return { merged, remoteWins };
}

function mergeStatesLWW(
  localEnv: SyncEnvelope,
  remoteEnv: SyncEnvelope
): { mergedEnv: SyncEnvelope; remoteChanges: number } {
  const deletedIds: Record<string, string> = { ...localEnv.deletedIds };
  for (const [id, ts] of Object.entries(remoteEnv.deletedIds || {})) {
    if (!deletedIds[id] || ts > deletedIds[id]) {
      deletedIds[id] = ts;
    }
  }

  const projects = mergeByIdLWW(localEnv.state.projects, remoteEnv.state.projects, deletedIds);
  const orders = mergeByIdLWW(localEnv.state.orders, remoteEnv.state.orders, deletedIds);
  const patterns = mergeByIdLWW(localEnv.state.patterns, remoteEnv.state.patterns, deletedIds);
  const inventory = mergeByIdLWW(localEnv.state.inventory, remoteEnv.state.inventory, deletedIds);
  const logs = mergeByIdLWW(localEnv.state.logs, remoteEnv.state.logs, deletedIds);
  const notifications = mergeByIdLWW(
    localEnv.state.notifications,
    remoteEnv.state.notifications,
    deletedIds
  );

  // Sort logs newest first and cap at 120
  logs.merged.sort((a, b) =>
    String(b.timestamp || '').localeCompare(String(a.timestamp || ''))
  );

  const remoteIsNewerEnvelope = remoteEnv.updatedAt > localEnv.updatedAt;
  const mergedState: WorkshopPayload = {
    projects: projects.merged,
    orders: orders.merged,
    patterns: patterns.merged,
    inventory: inventory.merged,
    logs: logs.merged.slice(0, 120),
    notifications: notifications.merged.slice(0, 40),
    settings: remoteIsNewerEnvelope ? remoteEnv.state.settings : localEnv.state.settings,
    statsByYear: remoteIsNewerEnvelope ? remoteEnv.state.statsByYear : localEnv.state.statsByYear,
  };

  const remoteChanges =
    projects.remoteWins +
    orders.remoteWins +
    patterns.remoteWins +
    inventory.remoteWins +
    logs.remoteWins +
    notifications.remoteWins;

  const nowIso = new Date().toISOString();
  return {
    mergedEnv: {
      state: mergedState,
      updatedAt: remoteIsNewerEnvelope ? remoteEnv.updatedAt : nowIso,
      deviceName: DEVICE_NAME,
      revision: Math.max(localEnv.revision, remoteEnv.revision) + 1,
      deletedIds,
    },
    remoteChanges,
  };
}

function readDiskMetrics(targetDir: string): { usedGb: number; totalGb: number; usedPercent: number } | null {
  try {
    const stats = fs.statfsSync(targetDir);
    const totalBytes = Number(stats.blocks) * Number(stats.bsize);
    const freeBytes = Number(stats.bavail) * Number(stats.bsize);
    const usedBytes = Math.max(0, totalBytes - freeBytes);
    const totalGb = +(totalBytes / 1024 ** 3).toFixed(1);
    const usedGb = +(usedBytes / 1024 ** 3).toFixed(1);
    const usedPercent =
      totalBytes > 0 ? Math.min(100, Math.round((usedBytes / totalBytes) * 100)) : 0;
    return { usedGb, totalGb, usedPercent };
  } catch {
    return null;
  }
}

function pruneOldBackups(dir: string): void {
  if (!fs.existsSync(dir)) return;
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^workshop-.*\.json$/.test(f))
    .sort()
    .reverse();

  for (const stale of files.slice(MAX_BACKUPS)) {
    const resolved = path.resolve(dir, stale);
    if (resolved.startsWith(dir + path.sep)) {
      fs.unlinkSync(resolved);
    }
  }
}

function writeSnapshotBackup(dir: string, stateObj: unknown, prefix = 'workshop'): string {
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `${prefix}-${stamp}.json`;
  const target = path.resolve(dir, filename);
  if (!target.startsWith(dir + path.sep)) {
    throw new Error('Invalid backup filename');
  }
  atomicWriteJson(target, stateObj);
  pruneOldBackups(dir);
  return filename;
}

function listBackups(dir: string): Array<{ filename: string; sizeBytes: number; modifiedAt: string }> {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /^workshop-.*\.json$/.test(f))
    .map((filename) => {
      const full = path.resolve(dir, filename);
      const stat = fs.statSync(full);
      return { filename, sizeBytes: stat.size, modifiedAt: stat.mtime.toISOString() };
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

function isNasFolderReachable(): boolean {
  if (!NAS_SYNC_DIR) return false;
  try {
    return fs.existsSync(NAS_SYNC_DIR) && fs.statSync(NAS_SYNC_DIR).isDirectory();
  } catch {
    return false;
  }
}

function readLocalEnvelope(): SyncEnvelope | null {
  if (!fs.existsSync(DB_FILE)) return null;
  const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  const meta = loadSyncMeta();
  if (raw && typeof raw === 'object' && 'state' in raw && validateWorkshopState(raw.state)) {
    return raw as SyncEnvelope;
  }
  if (validateWorkshopState(raw)) {
    const stat = fs.statSync(DB_FILE);
    return {
      state: raw,
      updatedAt: stat.mtime.toISOString(),
      deviceName: DEVICE_NAME,
      revision: meta.revision || 1,
      deletedIds: meta.deletedIds,
    };
  }
  return null;
}

function syncImagesWithNasFolder(): number {
  if (!NAS_SYNC_DIR || !isNasFolderReachable()) return 0;
  const nasImagesDir = path.join(NAS_SYNC_DIR, 'images');
  fs.mkdirSync(nasImagesDir, { recursive: true });
  let count = 0;

  // Push local images missing on NAS
  for (const name of fs.readdirSync(UPLOADS_DIR)) {
    if (!isValidImageName(name)) continue;
    const localFile = path.resolve(UPLOADS_DIR, name);
    const nasFile = path.resolve(nasImagesDir, name);
    if (localFile.startsWith(UPLOADS_DIR + path.sep) && nasFile.startsWith(nasImagesDir + path.sep)) {
      if (!fs.existsSync(nasFile)) {
        fs.copyFileSync(localFile, nasFile);
        count += 1;
      }
    }
  }

  // Pull NAS images missing on this PC
  for (const name of fs.readdirSync(nasImagesDir)) {
    if (!isValidImageName(name)) continue;
    const localFile = path.resolve(UPLOADS_DIR, name);
    const nasFile = path.resolve(nasImagesDir, name);
    if (localFile.startsWith(UPLOADS_DIR + path.sep) && nasFile.startsWith(nasImagesDir + path.sep)) {
      if (!fs.existsSync(localFile)) {
        fs.copyFileSync(nasFile, localFile);
        count += 1;
      }
    }
  }
  return count;
}

async function fetchWebDavJson(filename: string): Promise<SyncEnvelope | null> {
  const cfg = getWebDavConfig();
  if (!cfg) return null;
  const basePath = cfg.url.pathname.endsWith('/') ? cfg.url.pathname : `${cfg.url.pathname}/`;
  const targetUrl = new URL(`${basePath}${encodeURIComponent(filename)}`, cfg.url.origin);
  const headers: Record<string, string> = {};
  if (cfg.user || cfg.pass) {
    headers.Authorization = `Basic ${Buffer.from(`${cfg.user}:${cfg.pass}`).toString('base64')}`;
  }
  const res = await fetch(targetUrl, { method: 'GET', headers, signal: AbortSignal.timeout(8000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`WebDAV GET HTTP ${res.status}`);
  const parsed = await res.json();
  if (parsed && typeof parsed === 'object' && 'state' in parsed && validateWorkshopState(parsed.state)) {
    return parsed as SyncEnvelope;
  }
  return null;
}

async function putWebDavJson(filename: string, payload: unknown): Promise<void> {
  const cfg = getWebDavConfig();
  if (!cfg) throw new Error('WebDAV not configured');
  const basePath = cfg.url.pathname.endsWith('/') ? cfg.url.pathname : `${cfg.url.pathname}/`;
  const targetUrl = new URL(`${basePath}${encodeURIComponent(filename)}`, cfg.url.origin);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
  };
  if (cfg.user || cfg.pass) {
    headers.Authorization = `Basic ${Buffer.from(`${cfg.user}:${cfg.pass}`).toString('base64')}`;
  }
  const res = await fetch(targetUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload, null, 2),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`WebDAV PUT HTTP ${res.status}`);
}

async function performNasSync(): Promise<{
  ok: boolean;
  mode: SyncMode;
  syncedAt: string;
  mergedRecords: number;
  imagesSynced: number;
  message: string;
  envelope: SyncEnvelope | null;
}> {
  const mode = getSyncMode();
  const meta = loadSyncMeta();
  const localEnv = readLocalEnvelope();
  const nowIso = new Date().toISOString();

  if (mode === 'local') {
    return {
      ok: true,
      mode: 'local',
      syncedAt: nowIso,
      mergedRecords: 0,
      imagesSynced: 0,
      message: 'Helyi PC mód aktív — állítsd be a NAS_SYNC_DIR vagy NAS_WEBDAV_URL változót a többgépes szinkronhoz.',
      envelope: localEnv,
    };
  }

  if (mode === 'folder' && NAS_SYNC_DIR) {
    if (!isNasFolderReachable()) {
      return {
        ok: false,
        mode: 'folder',
        syncedAt: nowIso,
        mergedRecords: 0,
        imagesSynced: 0,
        message: 'A Synology NAS szinkronmappa jelenleg nem elérhető. A helyi mód zavartalanul működik.',
        envelope: localEnv,
      };
    }

    const nasFile = path.join(NAS_SYNC_DIR, 'workshop.sync.json');
    const nasBackupsDir = path.join(NAS_SYNC_DIR, 'backups');
    let remoteEnv: SyncEnvelope | null = null;
    if (fs.existsSync(nasFile)) {
      const parsed = JSON.parse(fs.readFileSync(nasFile, 'utf8'));
      if (parsed && 'state' in parsed && validateWorkshopState(parsed.state)) {
        remoteEnv = parsed as SyncEnvelope;
      }
    }

    let finalEnv: SyncEnvelope | null = localEnv;
    let mergedRecords = 0;

    if (localEnv && remoteEnv) {
      const res = mergeStatesLWW(localEnv, remoteEnv);
      finalEnv = res.mergedEnv;
      mergedRecords = res.remoteChanges;
    } else if (!localEnv && remoteEnv) {
      finalEnv = remoteEnv;
      mergedRecords =
        remoteEnv.state.projects.length + remoteEnv.state.orders.length + remoteEnv.state.patterns.length;
    }

    if (finalEnv) {
      atomicWriteJson(DB_FILE, finalEnv);
      atomicWriteJson(nasFile, finalEnv);
      const today = nowIso.slice(0, 10);
      if (!fs.existsSync(nasBackupsDir) || !fs.readdirSync(nasBackupsDir).some((f) => f.startsWith(`workshop-${today}`))) {
        writeSnapshotBackup(nasBackupsDir, finalEnv, 'workshop');
      }
      meta.revision = finalEnv.revision;
      meta.deletedIds = finalEnv.deletedIds;
    }

    const imagesSynced = syncImagesWithNasFolder();
    meta.lastSyncedAt = nowIso;
    meta.pendingChanges = false;
    saveSyncMeta(meta);

    return {
      ok: true,
      mode: 'folder',
      syncedAt: nowIso,
      mergedRecords,
      imagesSynced,
      message: `Szinkronizálva a NAS mappával (${mergedRecords} módosítás, ${imagesSynced} kép).`,
      envelope: finalEnv,
    };
  }

  // WebDAV mode
  try {
    const remoteEnv = await fetchWebDavJson('workshop.sync.json');
    let finalEnv: SyncEnvelope | null = localEnv;
    let mergedRecords = 0;

    if (localEnv && remoteEnv) {
      const res = mergeStatesLWW(localEnv, remoteEnv);
      finalEnv = res.mergedEnv;
      mergedRecords = res.remoteChanges;
    } else if (!localEnv && remoteEnv) {
      finalEnv = remoteEnv;
    }

    if (finalEnv) {
      atomicWriteJson(DB_FILE, finalEnv);
      await putWebDavJson('workshop.sync.json', finalEnv);
      meta.revision = finalEnv.revision;
      meta.deletedIds = finalEnv.deletedIds;
    }

    meta.lastSyncedAt = nowIso;
    meta.pendingChanges = false;
    saveSyncMeta(meta);

    return {
      ok: true,
      mode: 'webdav',
      syncedAt: nowIso,
      mergedRecords,
      imagesSynced: 0,
      message: `WebDAV szinkron kész (${mergedRecords} egyesített rekord).`,
      envelope: finalEnv,
    };
  } catch (err) {
    console.error('WebDAV sync error:', err);
    return {
      ok: false,
      mode: 'webdav',
      syncedAt: nowIso,
      mergedRecords: 0,
      imagesSynced: 0,
      message: 'A Synology WebDAV szerver jelenleg nem elérhető. A változások helyben mentve.',
      envelope: localEnv,
    };
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: IS_PROD ? 'production' : 'development', deviceName: DEVICE_NAME });
  });

  app.get('/api/status', (_req, res) => {
    const meta = loadSyncMeta();
    const exists = fs.existsSync(DB_FILE);
    const stat = exists ? fs.statSync(DB_FILE) : null;
    const uploadsCount = fs.readdirSync(UPLOADS_DIR).filter(isValidImageName).length;
    const backups = listBackups(BACKUPS_DIR);
    const syncMode = getSyncMode();
    const nasReachable = syncMode === 'folder' ? isNasFolderReachable() : syncMode === 'webdav';

    res.json({
      online: true,
      deviceName: DEVICE_NAME,
      syncMode,
      nasReachable,
      dbExists: exists,
      dbSizeBytes: stat?.size ?? 0,
      updatedAt: stat?.mtime.toISOString() ?? null,
      lastSyncedAt: meta.lastSyncedAt,
      revision: meta.revision,
      pendingChanges: meta.pendingChanges,
      uploadsCount,
      backupsCount: backups.length,
      latestBackup: backups[0] ?? null,
      webdavConfigured: Boolean(getWebDavConfig()),
      disk: readDiskMetrics(DATA_DIR),
      nasDisk: syncMode === 'folder' && nasReachable && NAS_SYNC_DIR ? readDiskMetrics(NAS_SYNC_DIR) : null,
    });
  });

  app.get('/api/state', (_req, res) => {
    try {
      const env = readLocalEnvelope();
      if (!env) {
        res.json({ state: null, updatedAt: null });
        return;
      }
      res.json({ state: env.state, updatedAt: env.updatedAt, revision: env.revision });
    } catch (err) {
      console.error('Failed to read local database:', err);
      res.status(500).json({ error: 'Nem sikerült beolvasni a helyi adatbázist.' });
    }
  });

  app.put('/api/state', (req, res) => {
    const candidate = req.body?.state;
    const deletedList = Array.isArray(req.body?.deletedIds) ? (req.body.deletedIds as string[]) : [];
    if (!validateWorkshopState(candidate)) {
      res.status(400).json({ error: 'Érvénytelen adatstruktúra.' });
      return;
    }

    try {
      const nowIso = new Date().toISOString();
      const prevEnv = readLocalEnvelope();
      const meta = loadSyncMeta();

      const stampedState = stampRecordUpdates(candidate, prevEnv?.state ?? null, nowIso);
      for (const delId of deletedList) {
        if (typeof delId === 'string' && delId.length > 0 && delId.length < 100) {
          meta.deletedIds[delId] = nowIso;
        }
      }

      const nextRev = (prevEnv?.revision ?? meta.revision) + 1;
      const envelope: SyncEnvelope = {
        state: stampedState,
        updatedAt: nowIso,
        deviceName: DEVICE_NAME,
        revision: nextRev,
        deletedIds: meta.deletedIds,
      };

      atomicWriteJson(DB_FILE, envelope);
      const today = nowIso.slice(0, 10);
      if (!fs.readdirSync(BACKUPS_DIR).some((f) => f.startsWith(`workshop-${today}`))) {
        writeSnapshotBackup(BACKUPS_DIR, envelope, 'workshop');
      }

      meta.revision = nextRev;
      meta.pendingChanges = getSyncMode() !== 'local';
      saveSyncMeta(meta);

      // Best-effort background push if NAS folder is mapped locally
      if (getSyncMode() === 'folder' && isNasFolderReachable()) {
        performNasSync().catch(() => {});
      }

      res.json({ ok: true, updatedAt: nowIso, revision: nextRev });
    } catch (err) {
      console.error('Failed to write local database:', err);
      res.status(500).json({ error: 'Nem sikerült menteni a helyi adatbázist.' });
    }
  });

  // Explicit multi-PC Synology NAS Pull -> LWW Merge -> Push
  app.post('/api/sync', async (_req, res) => {
    try {
      const result = await performNasSync();
      res.status(result.ok ? 200 : 503).json({
        ok: result.ok,
        mode: result.mode,
        syncedAt: result.syncedAt,
        mergedRecords: result.mergedRecords,
        imagesSynced: result.imagesSynced,
        message: result.message,
        state: result.envelope?.state,
      });
    } catch (err) {
      console.error('Sync failed:', err);
      res.status(500).json({ ok: false, message: 'Szinkronizálási hiba történt.' });
    }
  });

  app.get('/api/backups', (_req, res) => {
    try {
      res.json({ backups: listBackups(BACKUPS_DIR) });
    } catch {
      res.status(500).json({ error: 'Nem sikerült listázni a mentéseket.' });
    }
  });

  app.post('/api/backup', async (_req, res) => {
    try {
      const env = readLocalEnvelope();
      if (!env) {
        res.status(404).json({ error: 'Még nincs mentett helyi adatbázis.' });
        return;
      }
      const filename = writeSnapshotBackup(BACKUPS_DIR, env, 'workshop-manual');
      let nasSaved = false;

      if (NAS_SYNC_DIR && isNasFolderReachable()) {
        writeSnapshotBackup(path.join(NAS_SYNC_DIR, 'backups'), env, 'workshop-manual');
        nasSaved = true;
      } else if (getWebDavConfig()) {
        try {
          await putWebDavJson(`backups/${filename}`, env);
          nasSaved = true;
        } catch (err) {
          console.error('WebDAV backup push failed:', err);
        }
      }

      res.json({ ok: true, filename, nasSaved, backups: listBackups(BACKUPS_DIR) });
    } catch (err) {
      console.error('Backup error:', err);
      res.status(500).json({ error: 'Sikertelen biztonsági mentés.' });
    }
  });

  // Upload image locally + replicate to NAS sync folder
  app.post('/api/uploads', (req, res) => {
    const dataUrl = req.body?.dataUrl;
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Hiányzó kép adat.' });
      return;
    }
    const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Csak PNG, JPG vagy WEBP kép tölthető fel.' });
      return;
    }
    const ext = ALLOWED_UPLOAD_EXT.get(match[1]);
    if (!ext) {
      res.status(400).json({ error: 'Nem támogatott képformátum.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 6 * 1024 * 1024) {
      res.status(413).json({ error: 'A kép mérete legfeljebb 6 MB lehet.' });
      return;
    }
    if (!isValidImageMagic(buffer, ext)) {
      res.status(400).json({ error: 'A fájl tartalma nem érvényes kép.' });
      return;
    }

    const filename = `pat_${crypto.randomUUID().replace(/-/g, '')}.${ext}`;
    const localTarget = path.resolve(UPLOADS_DIR, filename);
    if (!localTarget.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Érvénytelen fájlnév.' });
      return;
    }
    fs.writeFileSync(localTarget, buffer);

    if (NAS_SYNC_DIR && isNasFolderReachable()) {
      const nasImages = path.join(NAS_SYNC_DIR, 'images');
      fs.mkdirSync(nasImages, { recursive: true });
      const nasTarget = path.resolve(nasImages, filename);
      if (nasTarget.startsWith(nasImages + path.sep)) {
        fs.writeFileSync(nasTarget, buffer);
      }
    }

    res.status(201).json({ url: `/api/uploads/${filename}`, filename, sizeBytes: buffer.length });
  });

  // Serve uploaded pattern image (pulls lazily from NAS if missing locally!)
  app.get('/api/uploads/:filename', (req, res) => {
    const name = req.params.filename;
    if (!isValidImageName(name)) {
      res.status(400).send('Invalid filename');
      return;
    }
    const localPath = path.resolve(UPLOADS_DIR, name);
    if (!localPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).send('Invalid path');
      return;
    }

    if (!fs.existsSync(localPath) && NAS_SYNC_DIR && isNasFolderReachable()) {
      const nasPath = path.resolve(NAS_SYNC_DIR, 'images', name);
      if (nasPath.startsWith(path.join(NAS_SYNC_DIR, 'images') + path.sep) && fs.existsSync(nasPath)) {
        fs.copyFileSync(nasPath, localPath);
      }
    }

    if (!fs.existsSync(localPath)) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(localPath);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.env.STATIC_DIR || path.join(__dirname, 'dist'));
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Periodic background sync when running locally with NAS configured
  if (getSyncMode() !== 'local') {
    setInterval(() => {
      performNasSync().catch(() => {});
    }, 30000).unref();
  }

  const bindHost = process.env.BIND_HOST || '0.0.0.0';
  const server = app.listen(PORT, bindHost, () => {
    const localUrl = `http://localhost:${PORT}`;
    console.log(`Rugs by Balázs (${DEVICE_NAME}) running locally on ${localUrl}`);
    console.log(`Local cache: ${DATA_DIR} | NAS Sync Mode: ${getSyncMode()}`);
    if (process.env.OPEN_BROWSER === '1') {
      try {
        if (process.platform === 'win32') {
          execFile('rundll32.exe', ['url.dll,FileProtocolHandler', localUrl], () => {});
        } else if (process.platform === 'darwin') {
          execFile('open', [localUrl], () => {});
        } else {
          execFile('xdg-open', [localUrl], () => {});
        }
      } catch {
        // Ignore browser auto-launch failures; URL is printed above.
      }
    }
  });
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Open http://localhost:${PORT} in your browser or close the existing server window.`);
    } else {
      console.error('Server listen error:', err.message);
    }
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
