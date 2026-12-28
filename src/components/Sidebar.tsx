import {
  Home,
  Package,
  Layers,
  Image as ImageIcon,
  Video,
  Ruler,
  BarChart3,
  Archive,
  ClipboardList,
  Settings,
  HardDrive,
  X,
} from 'lucide-react';
import type { NavSection, ServerStatus, WorkshopSettings } from '../types/workshop';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  activeOrdersCount: number;
  settings: WorkshopSettings;
  serverStatus?: ServerStatus | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const PRIMARY_NAV: Array<{
  id: NavSection;
  label: string;
  icon: typeof Home;
  hasBadge?: boolean;
}> = [
  { id: 'overview', label: 'Áttekintés', icon: Home },
  { id: 'orders', label: 'Rendelések', icon: Package, hasBadge: true },
  { id: 'projects', label: 'Projektek', icon: Layers },
  { id: 'patterns', label: 'Minták', icon: ImageIcon },
  { id: 'projection', label: 'Kivetítés', icon: Video },
  { id: 'sizer', label: 'Szőnyegmérő', icon: Ruler },
  { id: 'stats', label: 'Statisztikák', icon: BarChart3 },
];

const SECONDARY_NAV: Array<{
  id: NavSection;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'inventory', label: 'Anyagkészlet', icon: Archive },
  { id: 'log', label: 'Napló', icon: ClipboardList },
  { id: 'settings', label: 'Beállítások', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  activeOrdersCount,
  settings,
  serverStatus,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const activeDisk = serverStatus?.nasDisk ?? serverStatus?.disk ?? null;
  const nasPercent = activeDisk
    ? activeDisk.usedPercent
    : Math.min(100, Math.round((settings.nasUsedTb / settings.nasTotalTb) * 100));
  const storageLabel = activeDisk
    ? activeDisk.totalGb >= 1000
      ? `${(activeDisk.usedGb / 1024).toFixed(1).replace('.', ',')} TB / ${(activeDisk.totalGb / 1024).toFixed(1).replace('.', ',')} TB (${nasPercent}%)`
      : `${activeDisk.usedGb.toFixed(1).replace('.', ',')} GB / ${activeDisk.totalGb.toFixed(0)} GB (${nasPercent}%)`
    : `${settings.nasUsedTb.toFixed(1).replace('.', ',')} TB / ${settings.nasTotalTb.toFixed(0)} TB (${nasPercent}%)`;
  const isSyncedMode = serverStatus ? serverStatus.syncMode !== 'local' && serverStatus.nasReachable : false;
  const modeTitle =
    serverStatus?.syncMode === 'folder'
      ? 'NAS Szinkronmappa'
      : serverStatus?.syncMode === 'webdav'
      ? 'NAS WebDAV'
      : 'Helyi PC + NAS';

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <aside className="w-60 shrink-0 h-full min-h-screen bg-surface-low border-r border-outline-variant/40 flex flex-col justify-between p-4 relative overflow-hidden">
      {/* Ambient bottom-left organic contour inside sidebar */}
      <svg
        className="pointer-events-none absolute bottom-0 left-0 w-60 h-44 opacity-25 z-0"
        viewBox="0 0 240 180"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 40C48 52 68 92 108 112C152 134 196 122 240 156V180H0V40Z"
          fill="var(--primary)"
          fillOpacity="0.22"
        />
      </svg>

      <div className="flex flex-col gap-4 relative z-10">
        {/* Mobile close button */}
        <div className="flex items-center justify-end lg:hidden -mb-2">
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Menü bezárása"
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Brand Logo Sticker */}
        <button
          type="button"
          onClick={() => handleNav('overview')}
          className="px-1 pt-1 pb-2 flex items-center justify-center cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-2xl"
          aria-label="Rugs by Balázs — Áttekintés"
        >
          <svg viewBox="0 0 210 88" className="w-44 h-auto drop-shadow" role="img" aria-label="Rugs by Balázs">
            <rect
              x="6"
              y="6"
              width="198"
              height="76"
              rx="22"
              fill={settings.theme === 'dark' ? '#0B141E' : '#131C26'}
              stroke={settings.theme === 'dark' ? '#F8F9FF' : '#E6EEFD'}
              strokeWidth="4"
            />
            <text
              x="105"
              y="40"
              textAnchor="middle"
              fill="#F8F9FF"
              fontFamily="'Plus Jakarta Sans', 'Instrument Sans', sans-serif"
              fontWeight="700"
              fontSize="24"
              letterSpacing="-0.5"
            >
              Rugs by
            </text>
            <text
              x="105"
              y="69"
              textAnchor="middle"
              fill="#F8F9FF"
              fontFamily="'Plus Jakarta Sans', 'Instrument Sans', sans-serif"
              fontWeight="700"
              fontSize="27"
              letterSpacing="-0.5"
            >
              Balázs
            </text>
          </svg>
        </button>

        {/* Primary Navigation */}
        <nav aria-label="Fő navigáció" className="flex flex-col gap-1">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-full text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  active
                    ? 'bg-accent-sky-soft border border-accent-sky/30 text-on-surface'
                    : 'border border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[19px] h-[19px] shrink-0 ${active ? 'text-primary' : ''}`}
                    strokeWidth={active ? 2.1 : 1.75}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.hasBadge && (
                  <span
                    className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-surface-high text-on-surface border border-outline-variant/40 text-xs font-medium tabular-nums shrink-0"
                    aria-label={`${activeOrdersCount} aktív projekt és rendelés`}
                  >
                    {activeOrdersCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-outline-variant/30" />

        {/* Secondary Navigation */}
        <nav aria-label="Műhely eszközök" className="flex flex-col gap-1">
          {SECONDARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-full text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  active
                    ? 'bg-accent-sky-soft border border-accent-sky/30 text-on-surface'
                    : 'border border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 ${active ? 'text-primary' : ''}`}
                  strokeWidth={active ? 2.1 : 1.75}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom NAS Storage Status */}
      <div className="pt-4 relative z-10">
        <button
          type="button"
          onClick={() => handleNav('settings')}
          className="w-full text-left flex flex-col gap-2 p-3 rounded-xl bg-surface/60 border border-outline-variant/30 hover:border-outline-variant/60 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          title="NAS tárhely és biztonsági mentések kezelése"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-high border border-outline-variant/40 flex items-center justify-center text-primary shrink-0">
              <HardDrive className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-on-surface truncate">
                  {modeTitle}
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full inline-block shrink-0 ${
                    isSyncedMode
                      ? 'bg-accent-emerald'
                      : serverStatus?.online
                      ? 'bg-accent-sky'
                      : 'bg-accent-amber'
                  }`}
                  aria-label={isSyncedMode ? 'Szinkronizálva' : 'Helyi cache'}
                />
              </div>
              <p className="text-xs text-on-surface-variant tabular-nums">{storageLabel}</p>
            </div>
          </div>
          <div
            className="w-full h-1.5 rounded-full bg-surface-high overflow-hidden"
            role="progressbar"
            aria-valuenow={nasPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="NAS tárhely használat"
          >
            <div
              className="h-full rounded-full bg-accent-emerald transition-all duration-300"
              style={{ width: `${nasPercent}%` }}
            />
          </div>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block sticky top-0 h-screen shrink-0 z-20">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
