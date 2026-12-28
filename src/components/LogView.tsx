import { useMemo, useState } from 'react';
import { ClipboardList, Search } from 'lucide-react';
import type { LogEntry } from '../types/workshop';
import { formatHuDateTime } from '../utils/format';

interface LogViewProps {
  logs: LogEntry[];
}

const CATEGORY_LABELS: Record<LogEntry['category'], { label: string; color: string }> = {
  projekt: { label: 'Projekt', color: 'text-accent-purple bg-accent-purple-soft border-accent-purple/30' },
  rendelés: { label: 'Rendelés', color: 'text-accent-sky bg-accent-sky-soft border-accent-sky/30' },
  készlet: { label: 'Készlet', color: 'text-accent-amber bg-accent-amber-soft border-accent-amber/30' },
  kivetítés: { label: 'Kivetítés', color: 'text-accent-emerald bg-accent-emerald-soft border-accent-emerald/30' },
  rendszer: { label: 'Rendszer', color: 'text-on-surface-variant bg-surface-container border-outline-variant/40' },
};

export function LogView({ logs }: LogViewProps) {
  const [cat, setCat] = useState<'all' | LogEntry['category']>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (cat !== 'all' && entry.category !== cat) return false;
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        (entry.refId?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [logs, cat, query]);

  return (
    <div className="flex flex-col gap-5 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
          Napló
        </h1>
        <p className="text-sm text-on-surface-variant">
          Műhely események és módosítások időrendi előzményei ({logs.length} bejegyzés)
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-low border border-outline-variant/40 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setCat('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              cat === 'all'
                ? 'bg-accent-sky-soft text-primary border border-accent-sky/30'
                : 'text-on-surface-variant hover:text-on-surface border border-transparent'
            }`}
          >
            Mind
          </button>
          {(Object.keys(CATEGORY_LABELS) as LogEntry['category'][]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setCat(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                cat === k
                  ? CATEGORY_LABELS[k].color + ' border'
                  : 'text-on-surface-variant hover:text-on-surface border border-transparent'
              }`}
            >
              {CATEGORY_LABELS[k].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-low border border-outline-variant/40 w-full sm:w-64 focus-within:border-primary transition-colors">
          <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Keresés a naplóban..."
            className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
        </div>
      </div>

      <div className="bg-surface-low border border-outline-variant/40 rounded-2xl divide-y divide-outline-variant/25">
        {filtered.length === 0 ? (
          <div className="p-12 flex flex-col items-center text-center gap-2">
            <ClipboardList className="w-7 h-7 text-on-surface-variant" />
            <p className="text-sm text-on-surface-variant">Nincs a szűrésnek megfelelő naplóbejegyzés.</p>
          </div>
        ) : (
          filtered.map((entry) => {
            const meta = CATEGORY_LABELS[entry.category];
            return (
              <div
                key={entry.id}
                className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0 ${meta.color}`}
                  >
                    {meta.label}
                  </span>
                  <p className="text-sm text-on-surface">{entry.message}</p>
                </div>
                <span className="text-xs text-on-surface-variant font-mono tabular-nums whitespace-nowrap shrink-0">
                  {formatHuDateTime(entry.timestamp)}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
