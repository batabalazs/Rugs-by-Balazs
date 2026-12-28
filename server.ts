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

// Built-in patch overlay directories (strictly separated from project data, uploads, backups & .env)
const BASE_APP_VERSION = '1.0.0';
const ACTIVE_PATCH_DIR = path.join(DATA_DIR, 'app-patch');
const PATCH_BACKUPS_DIR = path.join(DATA_DIR, 'patch-backups');
const PATCH_HISTORY_FILE = path.join(DATA_DIR, 'patches.history.json');
const MAX_PATCH_BACKUPS = 3;
const MAX_PATCH_FILE_COUNT = 250;
const MAX_PATCH_SINGLE_FILE_BYTES = 12 * 1024 * 1024;
const MAX_PATCH_TOTAL_BYTES = 40 * 1024 * 1024;
const PATCH_FORMAT = 'rbb-patch-v1';
const PATCH_ALLOWED_EXTENSIONS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.ico',
  '.json',
  '.webmanifest',
  '.woff',
  '.woff2',
  '.txt',
]);
const PATCH_BLOCKED_SEGMENTS = new Set([
  'data',
  'uploads',
  'backups',
  'app-patch',
  'patch-backups',
  'node_modules',
  'electron',
  'dist-server',
  'release',
  '.git',
]);

for (const dir of [DATA_DIR, BACKUPS_DIR, UPLOADS_DIR, PATCH_BACKUPS_DIR]) {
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

// ---------------------------------------------------------------------------
// Built-in Patch Installation Engine (safe overlay; never touches data or .env)
// ---------------------------------------------------------------------------
interface PatchHistoryEntry {
  id: string;
  version: string;
  title: string;
  description: string;
  releasedAt: string;
  installedAt: string;
  fileCount: number;
  totalBytes: number;
  action: 'install' | 'rollback' | 'reset';
}

interface PatchHistoryStore {
  active: PatchHistoryEntry | null;
  entries: PatchHistoryEntry[];
}

function parseSemverParts(ver: string): [number, number, number] | null {
  const m = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})(?:-[a-zA-Z0-9.-]+)?$/.exec(ver.trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function compareSemver(a: string, b: string): number | null {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

function isSafePatchRelPath(rawPath: string): boolean {
  if (typeof rawPath !== 'string' || rawPath.length === 0 || rawPath.length > 180) return false;
  if (rawPath.includes('\0') || rawPath.includes('\\') || rawPath.startsWith('/')) return false;
  if (/^[a-zA-Z]:/.test(rawPath)) return false;

  const segments = rawPath.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return false;
    if (/[\x00-\x1f<>:"|?*]/.test(seg)) return false;
    const lowerSeg = seg.toLowerCase();
    if (lowerSeg.startsWith('.env') || lowerSeg.includes('workshop.db') || lowerSeg.includes('sync.meta')) {
      return false;
    }
    if (PATCH_BLOCKED_SEGMENTS.has(lowerSeg)) return false;
  }

  const lowerFull = rawPath.toLowerCase();
  if (
    lowerFull === 'server.ts' ||
    lowerFull === 'package.json' ||
    lowerFull === 'package-lock.json' ||
    lowerFull === '__rbb_meta.json'
  ) {
    return false;
  }

  const ext = path.posix.extname(lowerFull);
  return PATCH_ALLOWED_EXTENSIONS.has(ext);
}

function loadPatchHistory(): PatchHistoryStore {
  try {
    if (fs.existsSync(PATCH_HISTORY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PATCH_HISTORY_FILE, 'utf8')) as Partial<PatchHistoryStore>;
      return {
        active: parsed.active ?? null,
        entries: Array.isArray(parsed.entries) ? parsed.entries.slice(0, 50) : [],
      };
    }
  } catch {
    // Recreate cleanly on malformed history file
  }
  return { active: null, entries: [] };
}

function savePatchHistory(store: PatchHistoryStore): void {
  atomicWriteJson(PATCH_HISTORY_FILE, {
    active: store.active,
    entries: store.entries.slice(0, 50),
  });
}

function hasValidActivePatch(): boolean {
  const indexHtml = path.join(ACTIVE_PATCH_DIR, 'index.html');
  return fs.existsSync(indexHtml);
}

function listPatchSnapshots(): string[] {
  if (!fs.existsSync(PATCH_BACKUPS_DIR)) return [];
  return fs
    .readdirSync(PATCH_BACKUPS_DIR)
    .filter((name) => /^snapshot-\d+/.test(name))
    .map((name) => {
      const full = path.join(PATCH_BACKUPS_DIR, name);
      try {
        return { name, stat: fs.statSync(full) };
      } catch {
        return null;
      }
    })
    .filter((item): item is { name: string; stat: fs.Stats } => Boolean(item && item.stat.isDirectory()))
    .sort((a, b) => b.name.localeCompare(a.name))
    .map((item) => item.name);
}

function prunePatchBackups(): void {
  const snapshots = listPatchSnapshots();
  for (const oldName of snapshots.slice(MAX_PATCH_BACKUPS)) {
    const target = path.resolve(PATCH_BACKUPS_DIR, oldName);
    if (target.startsWith(PATCH_BACKUPS_DIR + path.sep)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  }
}

function readSnapshotMeta(snapshotName: string): PatchHistoryEntry | null {
  const metaPath = path.resolve(PATCH_BACKUPS_DIR, snapshotName, '__rbb_meta.json');
  if (!metaPath.startsWith(PATCH_BACKUPS_DIR + path.sep) || !fs.existsSync(metaPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8')) as PatchHistoryEntry;
  } catch {
    return null;
  }
}

function swapDirectorySafe(stagingDir: string, targetDir: string, backupDir: string | null): void {
  if (fs.existsSync(targetDir)) {
    if (backupDir) {
      try {
        fs.renameSync(targetDir, backupDir);
      } catch {
        fs.cpSync(targetDir, backupDir, { recursive: true, force: true });
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
    } else {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  }

  try {
    fs.renameSync(stagingDir, targetDir);
  } catch {
    fs.cpSync(stagingDir, targetDir, { recursive: true, force: true });
    fs.rmSync(stagingDir, { recursive: true, force: true });
  }
}

function getPatchStatusPayload() {
  const history = loadPatchHistory();
  const patchActive = hasValidActivePatch();
  const snapshots = listPatchSnapshots();
  const latestSnapshotMeta = snapshots.length > 0 ? readSnapshotMeta(snapshots[0]) : null;
  return {
    baseVersion: BASE_APP_VERSION,
    activeVersion: patchActive && history.active ? history.active.version : BASE_APP_VERSION,
    isPatched: patchActive,
    activePatch: patchActive ? history.active : null,
    history: history.entries,
    canRollback: snapshots.length > 0,
    rollbackTargetVersion: latestSnapshotMeta?.version ?? null,
    mode: IS_PROD ? 'production' : 'development',
  };
}

function installPatchPackage(rawPayload: unknown): { ok: true; status: ReturnType<typeof getPatchStatusPayload>; entry: PatchHistoryEntry } | { ok: false; statusCode: number; error: string } {
  if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
    return { ok: false, statusCode: 400, error: 'Érvénytelen patch fájl formátum.' };
  }
  const pkg = rawPayload as Record<string, unknown>;
  if (pkg.format !== PATCH_FORMAT) {
    return { ok: false, statusCode: 400, error: 'Nem kompatibilis patch formátum (várt: rbb-patch-v1).' };
  }
  const id = typeof pkg.id === 'string' ? pkg.id.trim() : '';
  const version = typeof pkg.version === 'string' ? pkg.version.trim() : '';
  const minBaseVersion = typeof pkg.minBaseVersion === 'string' ? pkg.minBaseVersion.trim() : BASE_APP_VERSION;
  const title = typeof pkg.title === 'string' ? pkg.title.trim().slice(0, 120) : '';
  const description = typeof pkg.description === 'string' ? pkg.description.trim().slice(0, 1000) : '';
  const releasedAt = typeof pkg.releasedAt === 'string' ? pkg.releasedAt.trim() : new Date().toISOString();
  const files = pkg.files;

  if (!/^[a-zA-Z0-9._-]{3,80}$/.test(id)) {
    return { ok: false, statusCode: 400, error: 'Érvénytelen patch azonosító.' };
  }
  if (!parseSemverParts(version)) {
    return { ok: false, statusCode: 400, error: 'Érvénytelen patch verziószám (elvárt: X.Y.Z).' };
  }
  const compatCmp = compareSemver(minBaseVersion, BASE_APP_VERSION);
  if (compatCmp === null || compatCmp > 0) {
    return {
      ok: false,
      statusCode: 409,
      error: `Ez a patch minimum v${minBaseVersion} alapverziót igényel (telepítve: v${BASE_APP_VERSION}).`,
    };
  }
  if (!title) {
    return { ok: false, statusCode: 400, error: 'Hiányzik a patch címe.' };
  }
  if (!Array.isArray(files) || files.length === 0 || files.length > MAX_PATCH_FILE_COUNT) {
    return { ok: false, statusCode: 400, error: `A patch fájlok száma érvénytelen (1–${MAX_PATCH_FILE_COUNT} fájl engedélyezett).` };
  }

  const stagingDir = path.resolve(PATCH_BACKUPS_DIR, `.staging-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
  fs.mkdirSync(stagingDir, { recursive: true });

  let totalBytes = 0;
  let hasIndexHtml = false;
  const seenPaths = new Set<string>();

  try {
    for (const rawFile of files) {
      if (!rawFile || typeof rawFile !== 'object' || Array.isArray(rawFile)) {
        throw new Error('Érvénytelen fájl bejegyzés a patch csomagban.');
      }
      const f = rawFile as Record<string, unknown>;
      const relPath = typeof f.path === 'string' ? f.path : '';
      const encoding = f.encoding === 'base64' ? 'base64' : f.encoding === 'utf8' ? 'utf8' : null;
      const content = typeof f.content === 'string' ? f.content : null;
      const expectedSha = typeof f.sha256 === 'string' ? f.sha256.trim().toLowerCase() : '';

      if (!isSafePatchRelPath(relPath)) {
        throw new Error(`Tiltott vagy nem biztonságos fájlelérési út: ${relPath || '(üres)'}`);
      }
      if (seenPaths.has(relPath)) {
        throw new Error(`Duplikált fájlnév a patch csomagban: ${relPath}`);
      }
      seenPaths.add(relPath);
      if (!encoding || content === null) {
        throw new Error(`Hiányzó tartalom vagy kódolás: ${relPath}`);
      }
      if (!/^[a-f0-9]{64}$/.test(expectedSha)) {
        throw new Error(`Hiányzó vagy érvénytelen SHA-256 ellenőrzőösszeg: ${relPath}`);
      }

      const buf = encoding === 'base64' ? Buffer.from(content, 'base64') : Buffer.from(content, 'utf8');
      if (buf.length > MAX_PATCH_SINGLE_FILE_BYTES) {
        throw new Error(`Túl nagy fájl a patchben: ${relPath}`);
      }
      totalBytes += buf.length;
      if (totalBytes > MAX_PATCH_TOTAL_BYTES) {
        throw new Error('A patch teljes mérete meghaladja a 40 MB-os limitet.');
      }

      const actualSha = crypto.createHash('sha256').update(buf).digest('hex');
      if (actualSha !== expectedSha) {
        throw new Error(`Sérült fájl (SHA-256 eltérés): ${relPath}`);
      }

      const targetPath = path.resolve(stagingDir, relPath);
      if (!targetPath.startsWith(stagingDir + path.sep)) {
        throw new Error(`Tiltott célútvonal: ${relPath}`);
      }
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, buf);

      if (relPath === 'index.html') hasIndexHtml = true;
    }

    if (!hasIndexHtml) {
      throw new Error('A patch csomagból hiányzik az index.html fájl.');
    }

    const nowIso = new Date().toISOString();
    const entry: PatchHistoryEntry = {
      id,
      version,
      title,
      description,
      releasedAt,
      installedAt: nowIso,
      fileCount: files.length,
      totalBytes,
      action: 'install',
    };

    const history = loadPatchHistory();
    let backupDir: string | null = null;
    if (hasValidActivePatch()) {
      backupDir = path.resolve(PATCH_BACKUPS_DIR, `snapshot-${Date.now()}`);
      const prevMetaPath = path.join(ACTIVE_PATCH_DIR, '__rbb_meta.json');
      if (history.active && !fs.existsSync(prevMetaPath)) {
        fs.writeFileSync(prevMetaPath, JSON.stringify(history.active, null, 2), 'utf8');
      }
    }

    fs.writeFileSync(path.join(stagingDir, '__rbb_meta.json'), JSON.stringify(entry, null, 2), 'utf8');
    swapDirectorySafe(stagingDir, ACTIVE_PATCH_DIR, backupDir);
    prunePatchBackups();

    history.active = entry;
    history.entries = [entry, ...history.entries].slice(0, 50);
    savePatchHistory(history);

    return { ok: true, status: getPatchStatusPayload(), entry };
  } catch (err) {
    fs.rmSync(stagingDir, { recursive: true, force: true });
    return {
      ok: false,
      statusCode: 400,
      error: err instanceof Error ? err.message : 'Nem sikerült érvényesíteni a patch fájlt.',
    };
  }
}

function rollbackPatchPackage(): { ok: true; status: ReturnType<typeof getPatchStatusPayload> } | { ok: false; statusCode: number; error: string } {
  const snapshots = listPatchSnapshots();
  if (snapshots.length === 0) {
    return { ok: false, statusCode: 404, error: 'Nincs korábbi patch mentés a visszaállításhoz.' };
  }
  const latestName = snapshots[0];
  const snapshotDir = path.resolve(PATCH_BACKUPS_DIR, latestName);
  if (
    !snapshotDir.startsWith(PATCH_BACKUPS_DIR + path.sep) ||
    !fs.existsSync(snapshotDir) ||
    !fs.existsSync(path.join(snapshotDir, 'index.html'))
  ) {
    return { ok: false, statusCode: 404, error: 'A visszaállítási pont nem található vagy sérült.' };
  }

  const restoredMeta = readSnapshotMeta(latestName);
  const stagingDir = path.resolve(PATCH_BACKUPS_DIR, `.rollback-${Date.now()}`);
  fs.cpSync(snapshotDir, stagingDir, { recursive: true, force: true });
  swapDirectorySafe(stagingDir, ACTIVE_PATCH_DIR, null);
  fs.rmSync(snapshotDir, { recursive: true, force: true });

  const history = loadPatchHistory();
  const nowIso = new Date().toISOString();
  const fallbackEntry: PatchHistoryEntry = restoredMeta
    ? { ...restoredMeta, installedAt: nowIso, action: 'rollback' }
    : {
        id: `rollback-${Date.now()}`,
        version: BASE_APP_VERSION,
        title: 'Előző verzió visszaállítva',
        description: 'Visszaállás a korábbi telepített patch állapotra.',
        releasedAt: nowIso,
        installedAt: nowIso,
        fileCount: 0,
        totalBytes: 0,
        action: 'rollback',
      };
  history.active = restoredMeta ?? null;
  history.entries = [fallbackEntry, ...history.entries].slice(0, 50);
  savePatchHistory(history);

  return { ok: true, status: getPatchStatusPayload() };
}

function resetPatchToBase(): { ok: true; status: ReturnType<typeof getPatchStatusPayload> } {
  const history = loadPatchHistory();
  if (hasValidActivePatch()) {
    const backupDir = path.resolve(PATCH_BACKUPS_DIR, `snapshot-${Date.now()}`);
    if (history.active) {
      fs.writeFileSync(path.join(ACTIVE_PATCH_DIR, '__rbb_meta.json'), JSON.stringify(history.active, null, 2), 'utf8');
    }
    try {
      fs.renameSync(ACTIVE_PATCH_DIR, backupDir);
    } catch {
      fs.cpSync(ACTIVE_PATCH_DIR, backupDir, { recursive: true, force: true });
      fs.rmSync(ACTIVE_PATCH_DIR, { recursive: true, force: true });
    }
    prunePatchBackups();
  }
  const nowIso = new Date().toISOString();
  history.active = null;
  history.entries = [
    {
      id: `reset-base-${Date.now()}`,
      version: BASE_APP_VERSION,
      title: `Visszaállás alapverzióra (v${BASE_APP_VERSION})`,
      description: 'A telepített patch eltávolítva; a projektadatok és NAS beállítások érintetlenek.',
      releasedAt: nowIso,
      installedAt: nowIso,
      fileCount: 0,
      totalBytes: 0,
      action: 'reset' as const,
    },
    ...history.entries,
  ].slice(0, 50);
  savePatchHistory(history);
  return { ok: true, status: getPatchStatusPayload() };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const standardJsonParser = express.json({ limit: '10mb' });
  const patchJsonParser = express.json({ limit: '45mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/patches/install') {
      next();
      return;
    }
    standardJsonParser(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    const history = loadPatchHistory();
    const version = hasValidActivePatch() && history.active ? history.active.version : BASE_APP_VERSION;
    res.json({ ok: true, mode: IS_PROD ? 'production' : 'development', deviceName: DEVICE_NAME, version });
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

  // Same-origin guard blocks external websites from posting patches to localhost
  const requireSameOriginForPatch: express.RequestHandler = (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        const reqHost = req.headers.host;
        if (!reqHost || originHost !== reqHost) {
          res.status(403).json({ error: 'Külső forrásból patch telepítése nem engedélyezett.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Érvénytelen Origin fejléc.' });
        return;
      }
    }
    next();
  };

  // Built-in Patch Installation routes (isolated from project DB, uploads & .env)
  app.get('/api/patches/status', (_req, res) => {
    try {
      res.json(getPatchStatusPayload());
    } catch {
      res.status(500).json({ error: 'Nem sikerült lekérdezni a patch állapotot.' });
    }
  });

  app.post('/api/patches/install', requireSameOriginForPatch, patchJsonParser, (req, res) => {
    try {
      const result = installPatchPackage(req.body);
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({
        ok: true,
        entry: result.entry,
        status: result.status,
      });
    } catch (err) {
      console.error('Patch install error:', err);
      res.status(500).json({ error: 'Váratlan hiba történt a patch telepítése közben.' });
    }
  });

  app.post('/api/patches/rollback', requireSameOriginForPatch, (_req, res) => {
    try {
      const result = rollbackPatchPackage();
      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ ok: true, status: result.status });
    } catch (err) {
      console.error('Patch rollback error:', err);
      res.status(500).json({ error: 'Nem sikerült visszaállítani az előző patch verziót.' });
    }
  });

  app.post('/api/patches/reset-base', requireSameOriginForPatch, (_req, res) => {
    try {
      const result = resetPatchToBase();
      res.json({ ok: true, status: result.status });
    } catch (err) {
      console.error('Patch reset error:', err);
      res.status(500).json({ error: 'Nem sikerült visszaállni az alapverzióra.' });
    }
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
    const noCacheHtml = (res: express.Response, filePath: string) => {
      if (filePath.endsWith('.html') || filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
    };

    // Serve installed overlay patch first (keeps data/, uploads/, backups/ and .env untouched)
    app.use((req, res, next) => {
      if (req.path.startsWith('/api') || req.path === '/__rbb_meta.json' || !hasValidActivePatch()) {
        next();
        return;
      }
      express.static(ACTIVE_PATCH_DIR, {
        index: false,
        setHeaders: noCacheHtml,
      })(req, res, next);
    });

    app.use(
      express.static(distDir, {
        setHeaders: noCacheHtml,
      })
    );

    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      const patchedIndex = path.join(ACTIVE_PATCH_DIR, 'index.html');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      if (fs.existsSync(patchedIndex)) {
        res.sendFile(patchedIndex);
        return;
      }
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
