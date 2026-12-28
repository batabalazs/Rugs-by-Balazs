import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PackageCheck,
  Upload,
  RotateCcw,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  History,
  X,
} from 'lucide-react';
import type { PatchStatus } from '../types/workshop';
import { formatHuDateTime } from '../utils/format';

interface ParsedPatchPreview {
  rawText: string;
  payload: Record<string, unknown>;
  id: string;
  version: string;
  minBaseVersion: string;
  title: string;
  description: string;
  releasedAt: string;
  fileCount: number;
  fileSizeBytes: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

async function clearCachesAndReload(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch {
    // Reload even if cache cleanup fails
  }
  window.location.reload();
}

export function PatchInstallationCard() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<PatchStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<ParsedPatchPreview | null>(null);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [needsReload, setNeedsReload] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/patches/status');
      if (!res.ok) throw new Error('status');
      const data = (await res.json()) as PatchStatus;
      setStatus(data);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const readPatchFile = async (file: File) => {
    setMessage(null);
    setNeedsReload(false);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (!parsed || parsed.format !== 'rbb-patch-v1' || !Array.isArray(parsed.files)) {
        setPreview(null);
        setMessage({
          kind: 'error',
          text: 'Ez a fájl nem érvényes Rugs by Balázs patch csomag (elvárt: .rbbpatch.json / rbb-patch-v1).',
        });
        return;
      }

      setPreview({
        rawText: text,
        payload: parsed,
        id: typeof parsed.id === 'string' ? parsed.id : 'ismeretlen',
        version: typeof parsed.version === 'string' ? parsed.version : '?',
        minBaseVersion: typeof parsed.minBaseVersion === 'string' ? parsed.minBaseVersion : '1.0.0',
        title: typeof parsed.title === 'string' ? parsed.title : file.name,
        description: typeof parsed.description === 'string' ? parsed.description : '',
        releasedAt: typeof parsed.releasedAt === 'string' ? parsed.releasedAt : '',
        fileCount: parsed.files.length,
        fileSizeBytes: file.size,
      });
    } catch {
      setPreview(null);
      setMessage({
        kind: 'error',
        text: 'A kiválasztott fájl nem olvasható vagy hibás JSON formátumú.',
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void readPatchFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void readPatchFile(file);
    }
  };

  const handleInstall = async () => {
    if (!preview) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/patches/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: preview.rawText,
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; status?: PatchStatus };
      if (!res.ok || !data.ok || !data.status) {
        setMessage({
          kind: 'error',
          text: data.error || 'Nem sikerült telepíteni a patch csomagot.',
        });
        return;
      }
      setStatus(data.status);
      setPreview(null);
      setNeedsReload(true);
      setMessage({
        kind: 'success',
        text: `A v${data.status.activeVersion} frissítés sikeresen telepítve! A projektadatok és a NAS beállítások változatlanok maradtak.`,
      });
    } catch {
      setMessage({
        kind: 'error',
        text: 'Hiba történt a helyi szerverrel való kommunikáció során.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/patches/rollback', { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; error?: string; status?: PatchStatus };
      if (!res.ok || !data.ok || !data.status) {
        setMessage({ kind: 'error', text: data.error || 'A visszaállítás nem sikerült.' });
        return;
      }
      setStatus(data.status);
      setNeedsReload(true);
      setMessage({
        kind: 'success',
        text: `Visszaállítva a v${data.status.activeVersion} verzióra. Töltsd újra az oldalt a változások aktiválásához.`,
      });
    } catch {
      setMessage({ kind: 'error', text: 'Nem sikerült kapcsolódni a helyi szerverhez.' });
    } finally {
      setBusy(false);
    }
  };

  const handleResetBase = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/patches/reset-base', { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; error?: string; status?: PatchStatus };
      if (!res.ok || !data.ok || !data.status) {
        setMessage({ kind: 'error', text: data.error || 'Nem sikerült visszaállni az alapverzióra.' });
        return;
      }
      setStatus(data.status);
      setNeedsReload(true);
      setMessage({
        kind: 'success',
        text: `Visszaálltál az alapverzióra (v${data.status.baseVersion}). A projektadatok és a NAS beállítások érintetlenek.`,
      });
    } catch {
      setMessage({ kind: 'error', text: 'Nem sikerült kapcsolódni a helyi szerverhez.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-surface-high border border-outline-variant/40 flex items-center justify-center text-primary">
            <PackageCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-headline text-[16px] font-semibold text-on-surface">
              Patch telepítés
            </h2>
            <p className="text-xs text-on-surface-variant">
              Frissítések, új funkciók és hibajavítások telepítése újratelepítés nélkül
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium border ${
            status?.isPatched
              ? 'bg-accent-emerald-soft text-accent-emerald border-accent-emerald/30'
              : 'bg-accent-sky-soft text-primary border-accent-sky/30'
          }`}
        >
          {loading ? 'Betöltés...' : status ? `v${status.activeVersion}` : 'Offline'}
          {status?.isPatched ? ' · Patch aktív' : status ? ' · Alap' : ''}
        </span>
      </div>

      {/* Data protection note */}
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25 text-xs text-on-surface-variant">
        <ShieldCheck className="w-4 h-4 text-accent-emerald shrink-0 mt-0.5" />
        <span>
          A patch telepítése SHA-256 ellenőrzéssel, elkülönített rétegként történik: a{' '}
          <span className="font-mono text-on-surface">workshop.db.json</span>, a feltöltött képek, a biztonsági mentések és a{' '}
          <span className="font-mono text-on-surface">.env</span> Synology NAS szinkron beállítások soha nem íródnak felül.
        </span>
      </div>

      {/* Current versions row */}
      {status && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
            <p className="text-xs text-on-surface-variant">Aktív verzió</p>
            <p className="text-sm font-mono font-medium text-on-surface mt-0.5">v{status.activeVersion}</p>
          </div>
          <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
            <p className="text-xs text-on-surface-variant">Telepített alapverzió</p>
            <p className="text-sm font-mono font-medium text-on-surface mt-0.5">v{status.baseVersion}</p>
          </div>
          <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
            <p className="text-xs text-on-surface-variant">Előző mentés</p>
            <p className="text-sm font-medium text-on-surface mt-0.5">
              {status.canRollback
                ? `Visszaállítható${status.rollbackTargetVersion ? ` (v${status.rollbackTargetVersion})` : ''}`
                : 'Nincs még'}
            </p>
          </div>
        </div>
      )}

      {/* Dropzone & file selector */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed p-5 flex flex-col items-center justify-center text-center gap-2 transition-colors ${
          dragging
            ? 'border-primary bg-accent-sky-soft/40'
            : 'border-outline-variant/60 bg-surface-container/40 hover:border-primary/60'
        }`}
      >
        <Upload className="w-5 h-5 text-primary" />
        <p className="text-sm font-medium text-on-surface">
          Húzd ide a <span className="font-mono">.rbbpatch.json</span> frissítőfájlt
        </p>
        <p className="text-xs text-on-surface-variant">
          A telepítés előtt megjelenik a verzió és a módosítások előnézete.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.rbbpatch.json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={!status || busy}
          onClick={() => fileRef.current?.click()}
          className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-low border border-outline-variant/40 text-sm font-medium text-on-surface hover:bg-surface-high cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Upload className="w-4 h-4" />
          Patch fájl kiválasztása
        </button>
      </div>

      {/* Preview before applying */}
      {preview && (
        <div className="p-4 rounded-xl bg-surface-container border border-primary/40 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-primary">
                v{preview.version} · {preview.id}
              </p>
              <h3 className="text-sm font-semibold text-on-surface mt-0.5">{preview.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="p-1 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-high cursor-pointer"
              aria-label="Előnézet bezárása"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {preview.description && (
            <p className="text-xs text-on-surface-variant leading-relaxed">{preview.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant tabular-nums">
            <span>Min. alapverzió: v{preview.minBaseVersion}</span>
            <span>Fájlok: {preview.fileCount} db</span>
            <span>Méret: {formatBytes(preview.fileSizeBytes)}</span>
            {preview.releasedAt && <span>Kiadva: {formatHuDateTime(preview.releasedAt)}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={handleInstall}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-sky text-surface-lowest text-sm font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <PackageCheck className="w-4 h-4" />}
              Patch telepítése
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setPreview(null)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-low border border-outline-variant/40 text-sm text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Mégse
            </button>
          </div>
        </div>
      )}

      {/* Result banner */}
      {message && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border text-xs ${
            message.kind === 'success'
              ? 'bg-accent-emerald-soft text-accent-emerald border-accent-emerald/30'
              : 'bg-accent-rose-soft text-accent-rose border-accent-rose/30'
          }`}
        >
          <div className="flex items-start gap-2">
            {message.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{message.text}</span>
          </div>
          {needsReload && (
            <button
              type="button"
              onClick={() => void clearCachesAndReload()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-low text-on-surface border border-outline-variant/40 text-xs font-semibold hover:bg-surface-high cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Újratöltés most
            </button>
          )}
        </div>
      )}

      {/* Rollback & Reset controls */}
      {status && (status.canRollback || status.isPatched) && (
        <div className="flex flex-wrap items-center gap-2.5">
          {status.canRollback && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRollback}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-medium text-on-surface hover:bg-surface-high cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Visszaállítás előzőre
            </button>
          )}
          {status.isPatched && (
            <button
              type="button"
              disabled={busy}
              onClick={handleResetBase}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-accent-amber-soft text-accent-amber border border-accent-amber/30 text-xs font-medium hover:bg-surface-high cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Visszaállás alapverzióra (v{status.baseVersion})
            </button>
          )}
        </div>
      )}

      {/* Installed Patch History */}
      {status && status.history.length > 0 && (
        <div className="pt-2 border-t border-outline-variant/30 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
            <History className="w-3.5 h-3.5" />
            Frissítési előzmények
          </div>
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
            {status.history.slice(0, 8).map((entry, idx) => (
              <div
                key={`${entry.id}-${entry.installedAt}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-container/50 border border-outline-variant/20 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono text-primary mr-2">v{entry.version}</span>
                  <span className="text-on-surface font-medium">{entry.title}</span>
                </div>
                <span className="text-on-surface-variant tabular-nums">
                  {entry.action === 'rollback'
                    ? 'Visszaállítva · '
                    : entry.action === 'reset'
                    ? 'Alapverzió · '
                    : ''}
                  {formatHuDateTime(entry.installedAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
