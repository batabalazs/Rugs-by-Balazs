import { useEffect, useRef, useState } from 'react';
import {
  Search,
  Bell,
  ChevronDown,
  Menu,
  Moon,
  Sun,
  Settings,
  CheckCheck,
  User,
} from 'lucide-react';
import type { AppNotification, NavSection, WorkshopSettings } from '../types/workshop';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  settings: WorkshopSettings;
  notifications: AppNotification[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenCommandPalette: () => void;
  onOpenMobileMenu: () => void;
  onToggleTheme: () => void;
  onMarkAllNotificationsRead: () => void;
  onClickNotification: (n: AppNotification) => void;
  onNavigate: (section: NavSection) => void;
}

export function Header({
  settings,
  notifications,
  searchQuery,
  onSearchChange,
  onOpenCommandPalette,
  onOpenMobileMenu,
  onToggleTheme,
  onMarkAllNotificationsRead,
  onClickNotification,
  onNavigate,
}: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-surface/85 backdrop-blur-md px-4 sm:px-7 py-3.5 flex items-center justify-between gap-4 border-b border-outline-variant/25">
      <div className="flex items-center gap-3 flex-1 min-w-0 max-w-lg">
        {/* Mobile menu button */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Navigáció megnyitása"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-low text-on-surface-variant border border-outline-variant/40 hover:bg-surface-high hover:text-on-surface transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Search bar */}
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            onOpenCommandPalette();
          }}
          className="flex items-center gap-2.5 w-full max-w-md px-4 py-2 rounded-full bg-surface-low border border-outline-variant/40 focus-within:border-primary transition-colors duration-150"
        >
          <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
          <input
            id="global-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={onOpenCommandPalette}
            aria-label="Keresés rendelésre, projektre, mintára"
            placeholder="Keresés rendelésre, projektre, mintára..."
            className="w-full bg-transparent border-0 p-0 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none min-w-0"
          />
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-surface-high text-on-surface-variant font-mono text-[11px] border border-outline-variant/30 shrink-0 hover:text-on-surface transition-colors cursor-pointer whitespace-nowrap"
          >
            ⌘ K
          </button>
        </form>
      </div>

      {/* Right Header Controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        <PWAInstallButton variant="header" />

        {/* Theme toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={settings.theme === 'dark' ? 'Váltás világos módra' : 'Váltás sötét módra'}
          title={settings.theme === 'dark' ? 'Világos mód' : 'Sötét mód'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-low text-on-surface-variant border border-outline-variant/40 transition-colors hover:bg-surface-high hover:text-on-surface cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {settings.theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Értesítések"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-low text-on-surface-variant border border-outline-variant/40 transition-colors hover:bg-surface-high hover:text-on-surface cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Bell className="w-[18px] h-[18px]" />
          </button>
          {unreadCount > 0 && (
            <span
              role="status"
              aria-label={`${unreadCount} olvasatlan értesítés`}
              className="pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent-rose"
            />
          )}

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-surface-low border border-outline-variant/50 shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-outline-variant/30 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-on-surface">
                  Értesítések {unreadCount > 0 && `(${unreadCount})`}
                </h3>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mind olvasott
                  </button>
                )}
              </div>
              <div className="divide-y divide-outline-variant/25 max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="p-6 text-center text-sm text-on-surface-variant">
                    Nincsenek új értesítések.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onClickNotification(n);
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-surface-container transition-colors cursor-pointer flex items-start gap-3 ${
                        n.read ? 'opacity-70' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                          n.read ? 'bg-outline-variant/40' : 'bg-accent-rose'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-on-surface truncate">{n.title}</p>
                        <p className="text-xs text-on-surface-variant mt-0.5 line-clamp-2">{n.description}</p>
                        <p className="text-[11px] text-on-surface-variant/75 mt-1">{n.timeAgo}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full hover:bg-surface-low transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="w-8 h-8 rounded-full bg-accent-sky-soft border border-accent-sky/30 flex items-center justify-center text-xs font-semibold text-primary shrink-0">
              {settings.ownerInitials}
            </span>
            <span className="hidden sm:inline text-sm font-medium text-on-surface whitespace-nowrap">
              {settings.ownerName}
            </span>
            <ChevronDown className="w-4 h-4 text-on-surface-variant shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-surface-low border border-outline-variant/50 shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-outline-variant/30">
                <p className="text-sm font-semibold text-on-surface truncate">{settings.ownerName}</p>
                <p className="text-xs text-on-surface-variant truncate">{settings.email}</p>
              </div>
              <div className="p-1.5 flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                  Műhely beállítások
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('log');
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                >
                  <User className="w-4 h-4" />
                  Tevékenységnapló
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleTheme();
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                >
                  {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  {settings.theme === 'dark' ? 'Világos téma' : 'Sötét téma'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
