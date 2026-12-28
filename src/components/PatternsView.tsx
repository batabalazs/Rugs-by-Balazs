import { useMemo, useRef, useState } from 'react';
import {
  Video,
  Plus,
  Upload,
  Search,
} from 'lucide-react';
import type { Pattern } from '../types/workshop';
import { RugImage } from './RugImage';

interface PatternsViewProps {
  patterns: Pattern[];
  onProjectPattern: (patternId: string) => void;
  onStartProjectFromPattern: (pattern: Pattern) => void;
  onAddCustomPattern: (pattern: Pattern) => void;
}

const CATEGORIES = ['Mind', 'Absztrakt', 'Pop-kultúra', 'Természet', 'Geometrikus', 'Egyedi logó'] as const;

export function PatternsView({
  patterns,
  onProjectPattern,
  onStartProjectFromPattern,
  onAddCustomPattern,
}: PatternsViewProps) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Mind');
  const [query, setQuery] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patterns.filter((p) => {
      if (category !== 'Mind' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [patterns, category, query]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      let imageUrl = reader.result;
      try {
        const res = await fetch('/api/uploads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        if (res.ok) {
          const data = (await res.json()) as { url?: string };
          if (data.url) imageUrl = data.url;
        }
      } catch {
        // Fallback to local data URL when offline
      }
      onAddCustomPattern({
        id: `pat-custom-${Date.now()}`,
        name: baseName || 'Feltöltött minta',
        category: 'Egyedi logó',
        imageUrl,
        difficulty: 'Közepes',
        recommendedSize: '100 × 100 cm',
        colors: ['#5BA4E6', '#DAE3F2', '#17202B'],
        timesUsed: 0,
        notes: 'A NAS adatbázisba feltöltött egyedi sablon kivetítéshez.',
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-5 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
            Minták
          </h1>
          <p className="text-sm text-on-surface-variant">
            {patterns.length} sablon és egyedi szőnyegterv kivetítéshez és új projektekhez
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-sky text-surface-lowest font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Minta feltöltése
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-low border border-outline-variant/40 overflow-x-auto max-w-full">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                category === cat
                  ? 'bg-accent-sky-soft text-primary border border-accent-sky/30'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-transparent'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-low border border-outline-variant/40 w-full sm:w-64 focus-within:border-primary transition-colors">
          <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Keresés mintára..."
            className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-stretch">
        {filtered.map((pat) => (
          <article
            key={pat.id}
            className="bg-surface-low border border-outline-variant/40 rounded-2xl overflow-hidden flex flex-col h-full hover:border-primary/50 transition-colors"
          >
            <div className="aspect-square w-full overflow-hidden bg-surface-container border-b border-outline-variant/30 relative">
              <RugImage
                src={pat.imageUrl}
                svgPreset={pat.svgPreset}
                colors={pat.colors}
                alt={pat.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-4 flex flex-col gap-3 flex-1">
              <div className="flex flex-col gap-1">
                <p className="text-xs text-on-surface-variant">
                  {pat.category} · {pat.difficulty} · {pat.recommendedSize}
                </p>
                <h2 className="text-base font-semibold text-on-surface">{pat.name}</h2>
                <p className="text-xs text-on-surface-variant line-clamp-2">{pat.notes}</p>
              </div>

              <div className="flex items-center justify-between gap-2 mt-auto pt-2 border-t border-outline-variant/25">
                <div className="flex items-center gap-1.5" aria-label="Fonal színpaletta">
                  {pat.colors.map((hex) => (
                    <span
                      key={hex}
                      className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
                <span className="text-xs text-on-surface-variant tabular-nums">
                  {pat.timesUsed}× készítve
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onProjectPattern(pat.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-accent-emerald-soft text-accent-emerald border border-accent-emerald/30 text-xs font-medium hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5" />
                  Kivetítés
                </button>
                <button
                  type="button"
                  onClick={() => onStartProjectFromPattern(pat)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container text-on-surface border border-outline-variant/40 text-xs font-medium hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Projektbe
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
