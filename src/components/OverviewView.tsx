import { useMemo, useRef, useState, useEffect } from 'react';
import {
  Package,
  Check,
  Ruler,
  Coins,
  TrendingUp,
  Layers,
  ArrowRight,
  ChevronRight,
  BarChart3,
  Calendar,
  ChevronDown,
  Zap,
  Plus,
  Video,
  Hand,
  Square,
} from 'lucide-react';
import type { MonthlyStat, NavSection, Project } from '../types/workshop';
import {
  calcRugAreaSqm,
  formatDecimalHu,
  formatDimensionsM,
  formatFt,
  formatHuDateShort,
  STATUS_META,
} from '../utils/format';
import { RugImage } from './RugImage';

interface OverviewViewProps {
  projects: Project[];
  statsByYear: Record<number, MonthlyStat[]>;
  onSelectProject: (project: Project) => void;
  onNavigate: (section: NavSection) => void;
  onOpenNewOrder: () => void;
  onOpenNewProject: () => void;
}

export function OverviewView({
  projects,
  statsByYear,
  onSelectProject,
  onNavigate,
  onOpenNewOrder,
  onOpenNewProject,
}: OverviewViewProps) {
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(11); // December
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date(2026, 11, 28));
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const yearRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (yearRef.current && !yearRef.current.contains(e.target as Node)) setYearMenuOpen(false);
      if (dateRef.current && !dateRef.current.contains(e.target as Node)) setDateMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const kpis = useMemo(() => {
    const activeCount = projects.filter((p) => p.status !== 'done').length;
    const completedCount = projects.filter((p) => p.status === 'done').length;
    const inProgressArea = projects
      .filter((p) => p.status === 'in_progress')
      .reduce((acc, p) => acc + calcRugAreaSqm(p.widthCm, p.heightCm, p.shape), 0);
    const decCompletedRevenue = projects
      .filter((p) => p.status === 'done')
      .reduce((acc, p) => acc + p.priceFt, 0);
    return {
      activeCount,
      completedCount,
      inProgressArea,
      monthlyRevenue: decCompletedRevenue,
    };
  }, [projects]);

  const displayedProjects = useMemo(() => {
    const featured = projects.filter((p) => p.featured);
    const rest = projects.filter((p) => !p.featured);
    return [...featured, ...rest].slice(0, 5);
  }, [projects]);

  const yearStats = statsByYear[selectedYear] ?? [];
  const activeMonthStat = yearStats[hoveredMonthIdx ?? selectedMonthIdx] ?? yearStats[yearStats.length - 1];
  const yMax = useMemo(() => {
    const maxVal = Math.max(20, ...yearStats.map((m) => m.rugsCount));
    return Math.ceil(maxVal / 5) * 5;
  }, [yearStats]);
  const yTicks = [yMax, Math.round(yMax * 0.75), Math.round(yMax * 0.5), Math.round(yMax * 0.25), 0];

  const availableYears = Object.keys(statsByYear)
    .map(Number)
    .sort((a, b) => b - a);

  const shiftDate = (days: number) => {
    setCurrentDate((prev) => {
      const next = new Date(prev);
      next.setDate(prev.getDate() + days);
      return next;
    });
    setDateMenuOpen(false);
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      {/* Greeting & Date Picker Row */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] sm:text-[36px] leading-[1.2] font-bold tracking-[-0.5px] text-on-surface flex items-center gap-2.5 text-balance">
            <span>Szia Balázs!</span>
            <Hand className="w-7 h-7 sm:w-8 sm:h-8 text-accent-amber rotate-12" strokeWidth={2} />
          </h1>
          <p className="text-sm sm:text-[15px] text-on-surface-variant text-pretty">
            Íme a mai áttekintés a projektekről és rendelésekről.
          </p>
        </div>

        {/* Date Picker Button */}
        <div className="relative" ref={dateRef}>
          <button
            type="button"
            onClick={() => setDateMenuOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-low text-on-surface border border-outline-variant/40 text-xs sm:text-sm font-medium transition-colors hover:bg-surface-high cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Calendar className="w-4 h-4 text-on-surface-variant" />
            <span className="tabular-nums">{formatHuDateShort(currentDate)}</span>
            <ChevronDown className="w-4 h-4 text-on-surface-variant" />
          </button>

          {dateMenuOpen && (
            <div className="absolute right-0 mt-2 w-52 rounded-xl bg-surface-low border border-outline-variant/50 shadow-xl p-1.5 z-40 flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                className="w-full text-left px-3 py-2 rounded-lg text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface cursor-pointer"
              >
                Előző nap
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentDate(new Date(2026, 11, 28));
                  setDateMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-primary hover:bg-surface-container cursor-pointer"
              >
                Mai nap (dec. 28.)
              </button>
              <button
                type="button"
                onClick={() => shiftDate(1)}
                className="w-full text-left px-3 py-2 rounded-lg text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface cursor-pointer"
              >
                Következő nap
              </button>
              <button
                type="button"
                onClick={() => shiftDate(-7)}
                className="w-full text-left px-3 py-2 rounded-lg text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface cursor-pointer"
              >
                Egy héttel korábban
              </button>
            </div>
          )}
        </div>
      </section>

      {/* KPI Metric Row */}
      <section aria-label="Fő mutatók" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        {/* KPI 1 */}
        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="text-left bg-surface-low border border-outline-variant/40 rounded-2xl p-4 flex items-center gap-4 h-full hover:border-accent-sky/40 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-full bg-accent-sky-soft border border-accent-sky/30 flex items-center justify-center text-accent-sky shrink-0">
            <Package className="w-[22px] h-[22px]" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <p className="font-headline text-[22px] leading-7 font-bold text-on-surface tabular-nums">
              {kpis.activeCount}
            </p>
            <p className="text-xs text-on-surface-variant">Aktív projekt</p>
          </div>
        </button>

        {/* KPI 2 */}
        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="text-left bg-surface-low border border-outline-variant/40 rounded-2xl p-4 flex items-center gap-4 h-full hover:border-accent-emerald/40 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-full bg-accent-emerald-soft border border-accent-emerald/30 flex items-center justify-center text-accent-emerald shrink-0">
            <Check className="w-[22px] h-[22px]" strokeWidth={2.5} />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <p className="font-headline text-[22px] leading-7 font-bold text-on-surface tabular-nums">
              {kpis.completedCount}
            </p>
            <p className="text-xs text-on-surface-variant">Készre jelentve</p>
          </div>
        </button>

        {/* KPI 3 */}
        <button
          type="button"
          onClick={() => onNavigate('sizer')}
          className="text-left bg-surface-low border border-outline-variant/40 rounded-2xl p-4 flex items-center gap-4 h-full hover:border-accent-sky/40 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-full bg-accent-sky-soft border border-accent-sky/30 flex items-center justify-center text-primary shrink-0">
            <Ruler className="w-[22px] h-[22px]" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <p className="font-headline text-[22px] leading-7 font-bold text-on-surface tabular-nums">
              {formatDecimalHu(kpis.inProgressArea, 1)} m²
            </p>
            <p className="text-xs text-on-surface-variant">Gyártás alatt</p>
          </div>
        </button>

        {/* KPI 4 */}
        <button
          type="button"
          onClick={() => onNavigate('stats')}
          className="text-left bg-surface-low border border-outline-variant/40 rounded-2xl p-4 flex items-center gap-4 h-full hover:border-accent-amber/40 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-full bg-accent-amber-soft border border-accent-amber/30 flex items-center justify-center text-accent-amber shrink-0">
            <Coins className="w-[22px] h-[22px]" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0 flex-1">
            <p className="font-headline text-[22px] leading-7 font-bold text-on-surface tabular-nums whitespace-nowrap">
              {formatFt(kpis.monthlyRevenue)}
            </p>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-on-surface-variant truncate">Havi árbevétel</p>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-emerald tabular-nums shrink-0">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>+28%</span>
              </span>
            </div>
          </div>
        </button>
      </section>

      {/* Middle Content: Active Projects + Stats & Monthly Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Aktív projektek */}
        <article className="lg:col-span-7 bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-3">
          <header className="flex items-center justify-between gap-3 pb-1">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-on-surface-variant" />
              <h2 className="font-headline text-[18px] font-semibold text-on-surface">Aktív projektek</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Összes megnyitása</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </header>

          <div className="divide-y divide-outline-variant/30">
            {displayedProjects.map((project) => {
              const meta = STATUS_META[project.status];
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onSelectProject(project)}
                  className="w-full text-left py-3 flex items-center justify-between gap-3 sm:gap-4 hover:bg-surface-container/60 -mx-2 px-2 rounded-xl transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <RugImage
                      src={project.imageUrl}
                      svgPreset={project.svgPreset}
                      colors={project.yarnColors}
                      alt={project.title}
                      className="w-11 h-11 rounded-xl object-cover border border-outline-variant/40 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-on-surface truncate">{project.id}</p>
                      <p className="text-xs text-on-surface-variant truncate">{project.title}</p>
                    </div>
                  </div>

                  <span
                    className={`hidden sm:inline-flex items-center px-3 py-1 rounded-full border shrink-0 text-xs font-medium whitespace-nowrap ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                  >
                    {meta.label}
                  </span>

                  <span className="hidden md:inline text-xs text-on-surface tabular-nums shrink-0 whitespace-nowrap w-24 text-right">
                    {formatDimensionsM(project.widthCm, project.heightCm)}
                  </span>

                  <div className="flex items-center gap-2 w-24 shrink-0">
                    <div className="flex-1 flex flex-col gap-1">
                      <span className="text-xs font-medium text-on-surface tabular-nums">{project.progress}%</span>
                      <div className="w-full h-1.5 rounded-full bg-surface-high overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" />
                  </div>
                </button>
              );
            })}
          </div>
        </article>

        {/* Right Column: Chart + Monthly Summary */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Statisztika – Szőnyegek száma */}
          <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BarChart3 className="w-5 h-5 text-on-surface-variant shrink-0" />
                <h2 className="font-headline text-[17px] sm:text-[18px] font-semibold text-on-surface truncate">
                  Statisztika – Szőnyegek száma
                </h2>
              </div>

              <div className="relative shrink-0" ref={yearRef}>
                <button
                  type="button"
                  onClick={() => setYearMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-surface-container border border-outline-variant/40 text-xs font-medium text-on-surface hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="tabular-nums">{selectedYear}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant" />
                </button>
                {yearMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-24 rounded-xl bg-surface-low border border-outline-variant/50 shadow-xl p-1 z-30">
                    {availableYears.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setSelectedYear(yr);
                          setYearMenuOpen(false);
                        }}
                        className={`w-full text-center px-2 py-1.5 rounded-lg text-xs font-medium tabular-nums cursor-pointer ${
                          yr === selectedYear
                            ? 'bg-accent-sky-soft text-primary'
                            : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </header>

            {/* Interactive Bar Chart */}
            <div className="relative pt-8">
              <div className="flex gap-2.5 items-stretch">
                {/* Y Axis */}
                <div className="flex flex-col justify-between text-right text-[11px] font-medium text-on-surface-variant tabular-nums pb-6 select-none w-5 shrink-0">
                  {yTicks.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>

                {/* Bars Area */}
                <div className="flex-1 flex flex-col min-w-0">
                  <div className="relative h-40 grid grid-cols-12 items-end gap-1 border-b border-outline-variant/40">
                    {/* Horizontal Gridlines */}
                    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                      <div className="border-t border-outline-variant/20 w-full" />
                      <div className="border-t border-outline-variant/20 w-full" />
                      <div className="border-t border-outline-variant/20 w-full" />
                      <div className="border-t border-outline-variant/20 w-full" />
                      <div />
                    </div>

                    {yearStats.map((m, idx) => {
                      const pct = Math.max(4, Math.min(100, (m.rugsCount / yMax) * 100));
                      const isActive = idx === (hoveredMonthIdx ?? selectedMonthIdx);
                      const isRightSide = idx >= 9;
                      return (
                        <button
                          key={m.label}
                          type="button"
                          onClick={() => setSelectedMonthIdx(idx)}
                          onMouseEnter={() => setHoveredMonthIdx(idx)}
                          onMouseLeave={() => setHoveredMonthIdx(null)}
                          aria-label={`${m.fullLabel}: ${m.rugsCount} db szőnyeg`}
                          style={{ height: `${pct}%` }}
                          className={`relative z-10 rounded-t-md transition-all duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                            isActive
                              ? 'bg-gradient-to-t from-accent-sky to-primary'
                              : 'bg-secondary-container/70 hover:bg-secondary-container'
                          }`}
                        >
                          {isActive && (
                            <span
                              className={`absolute -top-9 whitespace-nowrap px-2 py-1 rounded-md bg-inverse-surface text-inverse-on-surface text-[11px] font-medium shadow-md tabular-nums pointer-events-none ${
                                isRightSide ? 'right-0' : idx <= 1 ? 'left-0' : 'left-1/2 -translate-x-1/2'
                              }`}
                            >
                              {m.label}: {m.rugsCount} db
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* X Axis Labels */}
                  <div className="grid grid-cols-12 pt-2 text-center text-[11px] font-medium text-on-surface-variant">
                    {yearStats.map((m, idx) => {
                      const isActive = idx === (hoveredMonthIdx ?? selectedMonthIdx);
                      return (
                        <span
                          key={m.label}
                          className={`truncate ${isActive ? 'text-on-surface font-semibold' : ''}`}
                        >
                          {m.label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* Monthly Summary Card */}
          <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-[18px] h-[18px] text-on-surface-variant" />
                <h2 className="font-headline text-[18px] font-semibold text-on-surface">
                  {activeMonthStat?.fullLabel ?? '2026. december'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('stats')}
                className="text-xs font-medium text-primary hover:underline cursor-pointer whitespace-nowrap"
              >
                Részletek
              </button>
            </header>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-accent-sky-soft border border-accent-sky/30 flex items-center justify-center text-accent-sky shrink-0">
                  <Package className="w-[18px] h-[18px]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-[15px] font-semibold text-on-surface tabular-nums whitespace-nowrap">
                    {activeMonthStat?.rugsCount ?? 0} db
                  </p>
                  <p className="text-xs text-on-surface-variant truncate">Szőnyeg</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-accent-sky-soft border border-accent-sky/30 flex items-center justify-center text-accent-sky shrink-0">
                  <Square className="w-[18px] h-[18px]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-[15px] font-semibold text-on-surface tabular-nums whitespace-nowrap">
                    {formatDecimalHu(activeMonthStat?.areaSqm ?? 0, 1)} m²
                  </p>
                  <p className="text-xs text-on-surface-variant truncate">Összterület</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-accent-amber-soft border border-accent-amber/30 flex items-center justify-center text-accent-amber shrink-0">
                  <Coins className="w-[18px] h-[18px]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-[15px] font-semibold text-on-surface tabular-nums whitespace-nowrap">
                    {formatFt(activeMonthStat?.revenueFt ?? 0)}
                  </p>
                  <p className="text-xs text-on-surface-variant truncate">Árbevétel</p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Bottom Section: Gyors műveletek */}
      <section className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
        <header className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-on-surface-variant" />
          <h2 className="font-headline text-[18px] font-semibold text-on-surface">Gyors műveletek</h2>
        </header>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 items-stretch">
          <button
            type="button"
            onClick={onOpenNewOrder}
            className="bg-accent-sky-soft border border-accent-sky/30 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 text-center transition-colors duration-150 hover:border-accent-sky/60 hover:bg-surface-high cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary h-full"
          >
            <div className="w-11 h-11 rounded-full bg-accent-sky/20 flex items-center justify-center text-accent-sky">
              <Plus className="w-6 h-6" />
            </div>
            <span className="text-[15px] font-semibold text-on-surface whitespace-nowrap">Új rendelés</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewProject}
            className="bg-accent-purple-soft border border-accent-purple/30 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 text-center transition-colors duration-150 hover:border-accent-purple/60 hover:bg-surface-high cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary h-full"
          >
            <div className="w-11 h-11 rounded-full bg-accent-purple/20 flex items-center justify-center text-accent-purple">
              <Layers className="w-5 h-5" />
            </div>
            <span className="text-[15px] font-semibold text-on-surface whitespace-nowrap">Új projekt</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('projection')}
            className="bg-accent-emerald-soft border border-accent-emerald/30 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 text-center transition-colors duration-150 hover:border-accent-emerald/60 hover:bg-surface-high cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary h-full"
          >
            <div className="w-11 h-11 rounded-full bg-accent-emerald/20 flex items-center justify-center text-accent-emerald">
              <Video className="w-5 h-5" />
            </div>
            <span className="text-[15px] font-semibold text-on-surface whitespace-nowrap">Minta kivetítése</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('sizer')}
            className="bg-accent-amber-soft border border-accent-amber/30 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 text-center transition-colors duration-150 hover:border-accent-amber/60 hover:bg-surface-high cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary h-full"
          >
            <div className="w-11 h-11 rounded-full bg-accent-amber/20 flex items-center justify-center text-accent-amber">
              <Ruler className="w-5 h-5" />
            </div>
            <span className="text-[15px] font-semibold text-on-surface whitespace-nowrap">Szőnyegmérő</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('stats')}
            className="bg-accent-rose-soft border border-accent-rose/30 rounded-2xl p-5 flex flex-col items-center justify-center gap-3 text-center transition-colors duration-150 hover:border-accent-rose/60 hover:bg-surface-high cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary h-full col-span-2 sm:col-span-1"
          >
            <div className="w-11 h-11 rounded-full bg-accent-rose/20 flex items-center justify-center text-accent-rose">
              <BarChart3 className="w-5 h-5" />
            </div>
            <span className="text-[15px] font-semibold text-on-surface whitespace-nowrap">Statisztika</span>
          </button>
        </div>
      </section>
    </div>
  );
}
