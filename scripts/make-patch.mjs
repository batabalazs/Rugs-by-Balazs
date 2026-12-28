#!/usr/bin/env node
/**
 * Rugs by Balázs — Patch Package Builder (rbb-patch-v1)
 *
 * Builds a SHA-256 verified overlay patch file from dist/ that can be installed
 * directly via Settings -> Patch Installation (without reinstalling or rebuilding
 * the desktop app, and without touching project data, uploads, backups, or .env).
 *
 * Usage:
 *   npm run build
 *   node scripts/make-patch.mjs --version 1.1.0 --title "Új funkció" --description "..."
 *
 * Options:
 *   --version <X.Y.Z>      Required patch version (e.g. 1.1.0)
 *   --title <text>         Required short title shown in Settings
 *   --description <text>   Optional changelog / description
 *   --min-base <X.Y.Z>     Minimum required installed base version (default: 1.0.0)
 *   --dist <dir>           Built dist folder (default: ./dist)
 *   --out <file>           Output .rbbpatch.json path
 *   --skip-images          Omit large unchanged image assets from the patch file
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const TEXT_EXTENSIONS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.svg',
  '.json',
  '.webmanifest',
  '.txt',
]);

const ALLOWED_EXTENSIONS = new Set([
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

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

function parseArgs(argv) {
  const args = {
    version: '',
    title: '',
    description: '',
    minBase: '1.0.0',
    dist: path.resolve('dist'),
    out: '',
    skipImages: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--version') args.version = argv[++i] || '';
    else if (key === '--title') args.title = argv[++i] || '';
    else if (key === '--description') args.description = argv[++i] || '';
    else if (key === '--min-base') args.minBase = argv[++i] || '1.0.0';
    else if (key === '--dist') args.dist = path.resolve(argv[++i] || 'dist');
    else if (key === '--out') args.out = argv[++i] || '';
    else if (key === '--skip-images') args.skipImages = true;
  }
  return args;
}

function walkFiles(baseDir, currentDir = baseDir, acc = []) {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(baseDir, full, acc);
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      acc.push({ full, rel });
    }
  }
  return acc;
}

const args = parseArgs(process.argv.slice(2));
if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[a-zA-Z0-9.-]+)?$/.test(args.version)) {
  console.error('Error: --version must follow X.Y.Z format (e.g. --version 1.1.0)');
  process.exit(1);
}
if (!args.title.trim()) {
  console.error('Error: --title is required');
  process.exit(1);
}
if (!fs.existsSync(path.join(args.dist, 'index.html'))) {
  console.error(`Error: ${path.join(args.dist, 'index.html')} not found. Run "npm run build" first.`);
  process.exit(1);
}

const files = [];
let totalBytes = 0;

for (const item of walkFiles(args.dist)) {
  const lower = item.rel.toLowerCase();
  const ext = path.posix.extname(lower);
  if (!ALLOWED_EXTENSIONS.has(ext)) continue;
  if (lower === '__rbb_meta.json') continue;
  if (args.skipImages && IMAGE_EXTENSIONS.has(ext)) continue;

  const buf = fs.readFileSync(item.full);
  totalBytes += buf.length;
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const isText = TEXT_EXTENSIONS.has(ext);
  files.push({
    path: item.rel,
    encoding: isText ? 'utf8' : 'base64',
    content: isText ? buf.toString('utf8') : buf.toString('base64'),
    sha256,
  });
}

const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const patch = {
  format: 'rbb-patch-v1',
  id: `patch-${args.version}-${stamp}`,
  version: args.version,
  minBaseVersion: args.minBase,
  title: args.title.trim(),
  description: args.description.trim(),
  releasedAt: new Date().toISOString(),
  files,
};

const outPath = path.resolve(
  args.out || path.join('release', `rugs-by-balazs-patch-v${args.version}.rbbpatch.json`)
);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(patch), 'utf8');

console.log(`Patch created: ${outPath}`);
console.log(`Files: ${files.length} | Raw size: ${(totalBytes / 1024).toFixed(1)} KB | Package: ${(fs.statSync(outPath).size / 1024).toFixed(1)} KB`);
