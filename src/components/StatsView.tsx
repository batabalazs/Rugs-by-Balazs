import { useMemo, useState } from 'react';
import { BarChart3, TrendingUp, Package, Square, Coins } from 'lucide-react';
import type { MonthlyStat, Pattern, Project, ProjectStatus } from '../types/workshop';
import { formatDecimalHu, formatFt, STATUS_META } from '../utils/format';
import { RugImage } from './RugImage';

interface StatsViewProps {
  statsByYear: Record<number, MonthlyStat[]>;
  projects: Project[];
  patterns: Pattern[];
}

type MetricKey = 'rugsCount' | 'revenueFt' | 'areaSqm';

export function StatsView({ statsByYear, projects, patterns }: StatsViewProps) {
  const [year, setYear] = useState<number>(2026);
  const [metric, setMetric] = useState<MetricKey>('revenueFt');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const yearData = statsByYear[year] ?? [];
  const prevYearData = statsByYear[year - 1];

  const totals = useMemo(() => {
    const rugs = yearData.reduce((s, m) => s + m.rugsCount, 0);
    const area = yearData.reduce((s, m) => s + m.areaSqm, 0);
    const revenue = yearData.reduce((s, m) => s + m.revenueFt, 0);
    const prevRevenue = prevYearData?.reduce((s, m) => s + m.revenueFt, 0) ?? 0;
    const yoyPct = prevRevenue > 0 ? Math.round(((revenue - prevRevenue) / prevRevenue) * 100) : null;
    return { rugs, area, revenue, avgPrice: rugs > 0 ? revenue / rugs : 0, yoyPct };
  }, [yearData, prevYearData]);

  const maxMetric = useMemo(() => {
    const max = Math.max(1, ...yearData.map((m) => m[metric]));
    if (metric === 'revenueFt') return Math.ceil(max / 50000) * 50000;
    if (metric === 'areaSqm') return Math.ceil(max / 2) * 2;
    return Math.ceil(max / 5) * 5;
  }, [yearData, metric]);

  const formatMetricValue = (v: number) => {
    if (metric === 'revenueFt') return formatFt(v);
    if (metric === 'areaSqm') return `${formatDecimalHu(v, 1)} m²`;
    return `${v} db`;
  };

  const statusBreakdown = useMemo(() => {
    const keys: ProjectStatus[] = ['new', 'design', 'in_progress', 'done'];
    return keys.map((st) => ({
      status: st,
      count: projects.filter((p) => p.status === st).length,
      pct: projects.length > 0 ? Math.round((projects.filter((p) => p.status === st).length / projects.length) * 100) : 0,
    }));
  }, [projects]);

  const topPatterns = useMemo(
    () => [...patterns].sort((a, b) => b.timesUsed - a.timesUsed).slice(0, 5),
    [patterns]
  );

  return (
    <div className="flex flex-col gap-5 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
            Statisztikák
          </h1>
          <p className="text-sm text-on-surface-variant">
            Éves műhely teljesítmény, havi trendek és népszerű szőnyegminták
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-surface-low border border-outline-variant/40">
          {Object.keys(statsByYear)
            .map(Number)
            .sort((a, b) => a - b)
            .map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setYear(yr)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                  yr === year
                    ? 'bg-accent-sky-soft text-primary border border-accent-sky/30'
                    : 'text-on-surface-variant hover:text-on-surface border border-transparent'
                }`}
              >
                {yr}
              </button>
            ))}
        </div>
      </div>

      {/* Annual KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-accent-amber-soft border border-accent-amber/30 flex items-center justify-center text-accent-amber shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold text-on-surface tabular-nums">{formatFt(totals.revenue)}</p>
            <p className="text-xs text-on-surface-variant">
              Éves árbevétel {totals.yoyPct !== null && (
                <span className="text-accent-emerald font-medium">
                  · {totals.yoyPct >= 0 ? `+${totals.yoyPct}%` : `${totals.yoyPct}%`}
                </span>
              )}
            </p>
          </div>
        </article>

        <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-accent-sky-soft border border-accent-sky/30 flex items-center justify-center text-accent-sky shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold text-on-surface tabular-nums">{totals.rugs} db</p>
            <p className="text-xs text-on-surface-variant">Elkészült szőnyeg</p>
          </div>
        </article>

        <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-accent-purple-soft border border-accent-purple/30 flex items-center justify-center text-accent-purple shrink-0">
            <Square className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold text-on-surface tabular-nums">
              {formatDecimalHu(totals.area, 1)} m²
            </p>
            <p className="text-xs text-on-surface-variant">Összesített felület</p>
          </div>
        </article>

        <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-accent-emerald-soft border border-accent-emerald/30 flex items-center justify-center text-accent-emerald shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold text-on-surface tabular-nums">{formatFt(totals.avgPrice)}</p>
            <p className="text-xs text-on-surface-variant">Átlagos darabár</p>
          </div>
        </article>
      </div>

      {/* Main Chart */}
      <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-on-surface-variant" />
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">
              Havi alakulás — {year}
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-container border border-outline-variant/40">
            {[
              { id: 'revenueFt', label: 'Árbevétel' },
              { id: 'rugsCount', label: 'Darabszám' },
              { id: 'areaSqm', label: 'Terület (m²)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMetric(tab.id as MetricKey)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  metric === tab.id
                    ? 'bg-surface-low text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>

        <div className="pt-8">
          <div className="relative h-60 grid grid-cols-12 items-end gap-2 sm:gap-3 border-b border-outline-variant/40">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              <div className="border-t border-outline-variant/20 w-full" />
              <div className="border-t border-outline-variant/20 w-full" />
              <div className="border-t border-outline-variant/20 w-full" />
              <div className="border-t border-outline-variant/20 w-full" />
              <div />
            </div>

            {yearData.map((m, idx) => {
              const value = m[metric];
              const pct = Math.max(4, Math.min(100, (value / maxMetric) * 100));
              const isHighlighted = hoveredIdx === idx || (hoveredIdx === null && idx === yearData.length - 1);
              return (
                <div
                  key={m.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{ height: `${pct}%` }}
                  className={`relative z-10 rounded-t-md transition-all duration-150 cursor-pointer ${
                    isHighlighted
                      ? metric === 'revenueFt'
                        ? 'bg-gradient-to-t from-accent-amber to-amber-300'
                        : metric === 'areaSqm'
                        ? 'bg-gradient-to-t from-accent-purple to-purple-300'
                        : 'bg-gradient-to-t from-accent-sky to-primary'
                      : 'bg-secondary-container/75 hover:bg-secondary-container'
                  }`}
                >
                  {isHighlighted && (
                    <span
                      className={`absolute -top-9 whitespace-nowrap px-2.5 py-1 rounded-md bg-inverse-surface text-inverse-on-surface text-[11px] font-medium shadow-md tabular-nums pointer-events-none ${
                        idx >= 9 ? 'right-0' : idx <= 1 ? 'left-0' : 'left-1/2 -translate-x-1/2'
                      }`}
                    >
                      {m.label}: {formatMetricValue(value)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-12 pt-2 text-center text-xs text-on-surface-variant">
            {yearData.map((m, idx) => (
              <span
                key={m.label}
                className={
                  hoveredIdx === idx || (hoveredIdx === null && idx === yearData.length - 1)
                    ? 'text-on-surface font-semibold'
                    : ''
                }
              >
                {m.label}
              </span>
            ))}
          </div>
        </div>
      </article>

      {/* Bottom 2-column breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
          <h2 className="font-headline text-[18px] font-semibold text-on-surface">
            Projekt státusz megoszlás
          </h2>
          <div className="flex flex-col gap-4">
            {statusBreakdown.map((item) => {
              const meta = STATUS_META[item.status];
              return (
                <div key={item.status} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-on-surface">{meta.label}</span>
                    <span className="text-on-surface-variant tabular-nums">
                      {item.count} db ({item.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-high overflow-hidden">
                    <div
                      className={`h-full rounded-full ${meta.barClass}`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
          <h2 className="font-headline text-[18px] font-semibold text-on-surface">
            Legnépszerűbb minták
          </h2>
          <div className="divide-y divide-outline-variant/25">
            {topPatterns.map((pat) => (
              <div key={pat.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <RugImage
                    src={pat.imageUrl}
                    svgPreset={pat.svgPreset}
                    colors={pat.colors}
                    alt={pat.name}
                    className="w-10 h-10 rounded-lg object-cover border border-outline-variant/30 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-on-surface truncate">{pat.name}</p>
                    <p className="text-xs text-on-surface-variant">
                      {pat.category} · {pat.recommendedSize}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-primary tabular-nums shrink-0">
                  {pat.timesUsed}×
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
