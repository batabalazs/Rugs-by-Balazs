import { useRef, useState } from 'react';
import {
  Moon,
  Sun,
  Download,
  Upload,
  RotateCcw,
  HardDrive,
  Check,
  Database,
  RefreshCw,
} from 'lucide-react';
import type { ServerStatus, WorkshopSettings, WorkshopState } from '../types/workshop';
import { formatHuDateTime } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';
import { PatchInstallationCard } from './PatchInstallationCard';

interface SettingsViewProps {
  settings: WorkshopSettings;
  fullState: WorkshopState;
  serverStatus: ServerStatus | null;
  lastSavedAt: string | null;
  backingUp: boolean;
  syncing: boolean;
  onSyncNow: () => void;
  onTriggerBackup: () => void;
  onUpdateSettings: (patch: Partial<WorkshopSettings>) => void;
  onImportState: (state: WorkshopState) => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  settings,
  fullState,
  serverStatus,
  lastSavedAt,
  backingUp,
  syncing,
  onSyncNow,
  onTriggerBackup,
  onUpdateSettings,
  onImportState,
  onResetDemoData,
}: SettingsViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeDisk = serverStatus?.nasDisk ?? serverStatus?.disk ?? null;
  const nasPercent = activeDisk
    ? activeDisk.usedPercent
    : Math.min(100, Math.round((settings.nasUsedTb / settings.nasTotalTb) * 100));
  const diskSummary = activeDisk
    ? `${activeDisk.usedGb.toFixed(1).replace('.', ',')} GB / ${activeDisk.totalGb.toFixed(0)} GB foglalt (${nasPercent}%)`
    : `${settings.nasUsedTb.toFixed(1).replace('.', ',')} TB / ${settings.nasTotalTb.toFixed(0)} TB foglalt (${nasPercent}%)`;
  const syncModeLabel =
    serverStatus?.syncMode === 'folder'
      ? 'Megosztott NAS mappa (SMB / Synology Drive)'
      : serverStatus?.syncMode === 'webdav'
      ? 'Synology WebDAV (HTTPS)'
      : 'Helyi PC gyorsítótár (NAS_SYNC_DIR nincs beállítva)';

  const showSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(fullState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rugs-by-balazs-mentes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorkshopState;
        if (parsed && Array.isArray(parsed.projects) && parsed.settings) {
          onImportState(parsed);
        }
      } catch {
        // Ignore malformed JSON gracefully
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-5 max-w-[1000px] w-full mx-auto">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
            Beállítások
          </h1>
          <p className="text-sm text-on-surface-variant">
            Műhely adatok, megjelenés, árkalkuláció és biztonsági mentések
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-emerald">
            <Check className="w-4 h-4" />
            Mentve
          </span>
        )}
      </div>

      {/* Installable Beta App */}
      <PWAInstallButton variant="card" />

      {/* Appearance */}
      <section className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-[16px] font-semibold text-on-surface">Megjelenés</h2>
          <p className="text-sm text-on-surface-variant">
            Válassz a műhely sötét vagy világos felülete között.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-surface-container border border-outline-variant/40">
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ theme: 'dark' });
              showSaved();
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              settings.theme === 'dark'
                ? 'bg-surface-low text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Moon className="w-4 h-4" />
            Sötét
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ theme: 'light' });
              showSaved();
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              settings.theme === 'light'
                ? 'bg-surface-low text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Sun className="w-4 h-4" />
            Világos
          </button>
        </div>
      </section>

      {/* Studio Profile */}
      <section className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
        <h2 className="font-headline text-[16px] font-semibold text-on-surface">Műhely profil</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            Tulajdonos neve
            <input
              value={settings.ownerName}
              onChange={(e) => onUpdateSettings({ ownerName: e.target.value })}
              onBlur={showSaved}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            Műhely neve
            <input
              value={settings.studioName}
              onChange={(e) => onUpdateSettings({ studioName: e.target.value })}
              onBlur={showSaved}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            E-mail cím
            <input
              type="email"
              value={settings.email}
              onChange={(e) => onUpdateSettings({ email: e.target.value })}
              onBlur={showSaved}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            Telephely / Város
            <input
              value={settings.city}
              onChange={(e) => onUpdateSettings({ city: e.target.value })}
              onBlur={showSaved}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </label>
        </div>
      </section>

      {/* Pricing defaults */}
      <section className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
        <h2 className="font-headline text-[16px] font-semibold text-on-surface">
          Szőnyegmérő &amp; árképzési alapértékek
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            Négyzetméter ár (Ft/m²)
            <input
              type="number"
              value={settings.pricePerSqm}
              onChange={(e) => onUpdateSettings({ pricePerSqm: Number(e.target.value) || 0 })}
              onBlur={showSaved}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            Minimum ár (Ft)
            <input
              type="number"
              value={settings.minRugPrice}
              onChange={(e) => onUpdateSettings({ minRugPrice: Number(e.target.value) || 0 })}
              onBlur={showSaved}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            Óradíj (Ft/óra)
            <input
              type="number"
              value={settings.hourlyRate}
              onChange={(e) => onUpdateSettings({ hourlyRate: Number(e.target.value) || 0 })}
              onBlur={showSaved}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            Fonal (g/m²)
            <input
              type="number"
              value={settings.yarnGramsPerSqm}
              onChange={(e) => onUpdateSettings({ yarnGramsPerSqm: Number(e.target.value) || 0 })}
              onBlur={showSaved}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </label>
        </div>
      </section>

      {/* Local PC + Synology NAS Sync */}
      <section className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-surface-high border border-outline-variant/40 flex items-center justify-center text-primary">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-headline text-[16px] font-semibold text-on-surface">
                Helyi PC + Synology NAS Szinkronizáció
              </h2>
              <p className="text-xs text-on-surface-variant tabular-nums">
                {diskSummary} · Képek: {serverStatus?.uploadsCount ?? 0} db · Mentések: {serverStatus?.backupsCount ?? 0} db
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              serverStatus?.nasReachable
                ? 'bg-accent-emerald-soft text-accent-emerald border-accent-emerald/30'
                : serverStatus?.online
                ? 'bg-accent-sky-soft text-primary border-accent-sky/30'
                : 'bg-accent-amber-soft text-accent-amber border-accent-amber/30'
            }`}
          >
            {serverStatus?.nasReachable
              ? 'NAS szinkron aktív'
              : serverStatus?.online
              ? 'Helyi PC cache'
              : 'Offline mód'}
          </span>
        </div>

        <div className="w-full h-2 rounded-full bg-surface-high overflow-hidden">
          <div className="h-full rounded-full bg-accent-emerald transition-all duration-300" style={{ width: `${nasPercent}%` }} />
        </div>

        {/* Real Sync & Device info strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
            <p className="text-xs text-on-surface-variant">Ez a számítógép</p>
            <p className="text-sm font-mono font-medium text-on-surface mt-0.5 truncate">
              {serverStatus?.deviceName || 'Helyi böngésző'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
            <p className="text-xs text-on-surface-variant">Szinkron mód</p>
            <p className="text-sm font-medium text-on-surface mt-0.5 truncate" title={syncModeLabel}>
              {serverStatus?.syncMode === 'folder'
                ? 'SMB / Synology Drive'
                : serverStatus?.syncMode === 'webdav'
                ? 'WebDAV (HTTPS)'
                : 'Helyi cache'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
            <p className="text-xs text-on-surface-variant">Utolsó szinkron</p>
            <p className="text-sm font-medium text-on-surface tabular-nums mt-0.5">
              {serverStatus?.lastSyncedAt
                ? formatHuDateTime(serverStatus.lastSyncedAt)
                : lastSavedAt
                ? formatHuDateTime(lastSavedAt)
                : 'Még nincs'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
            <p className="text-xs text-on-surface-variant">Verzió / Állapot</p>
            <p className="text-sm font-medium text-on-surface tabular-nums mt-0.5">
              rev #{serverStatus?.revision ?? 1} · {serverStatus?.pendingChanges ? 'Várakozik' : 'Naprakész'}
            </p>
          </div>
        </div>

        <p className="text-xs text-on-surface-variant">
          Az alkalmazás helyben fut ezen a gépen. A Synology NAS csak központi fájltárolóként és többgépes szinkron célként működik (beállítás: <span className="font-mono text-on-surface">.env</span> → <span className="font-mono text-on-surface">NAS_SYNC_DIR</span> vagy <span className="font-mono text-on-surface">NAS_WEBDAV_URL</span>, részletek: <span className="font-mono text-on-surface">NAS_SETUP.md</span>).
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={!serverStatus?.online || syncing}
            onClick={onSyncNow}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-sky text-surface-lowest text-sm font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            Szinkronizálás most
          </button>

          <button
            type="button"
            disabled={!serverStatus?.online || backingUp}
            onClick={onTriggerBackup}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-emerald-soft text-accent-emerald border border-accent-emerald/30 text-sm font-medium hover:bg-surface-high cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {backingUp ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            Mentés most
          </button>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container text-on-surface border border-outline-variant/40 text-sm font-medium hover:bg-surface-high cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportálás (JSON)
          </button>

          <input ref={fileRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container text-on-surface border border-outline-variant/40 text-sm font-medium hover:bg-surface-high cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Visszaállítás
          </button>

          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-rose-soft text-accent-rose border border-accent-rose/30 text-sm font-medium hover:bg-surface-high cursor-pointer ml-auto"
          >
            <RotateCcw className="w-4 h-4" />
            Alaphelyzet
          </button>
        </div>
      </section>

      {/* Built-in Patch Installation */}
      <PatchInstallationCard />
    </div>
  );
}
