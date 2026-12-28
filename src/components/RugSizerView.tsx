import { useMemo, useState } from 'react';
import { Ruler, Plus, CheckCircle2 } from 'lucide-react';
import type { RugShape, WorkshopSettings } from '../types/workshop';
import {
  calcRugAreaSqm,
  formatDecimalHu,
  formatFt,
  SHAPE_LABELS,
} from '../utils/format';

interface RugSizerViewProps {
  settings: WorkshopSettings;
  onCreateOrderFromSizer: (data: {
    widthCm: number;
    heightCm: number;
    shape: RugShape;
    priceFt: number;
    notes: string;
  }) => void;
}

const REFERENCE_PRESETS = [
  { id: 'door', label: 'Bejárati ajtó', widthCm: 90, heightCm: 60 },
  { id: 'desk', label: 'Gamer szék', widthCm: 100, heightCm: 100 },
  { id: 'sofa', label: 'Kanapé (200 cm)', widthCm: 200, heightCm: 140 },
  { id: 'bed', label: 'Franciaágy mellett', widthCm: 160, heightCm: 80 },
] as const;

export function RugSizerView({ settings, onCreateOrderFromSizer }: RugSizerViewProps) {
  const [widthCm, setWidthCm] = useState(120);
  const [heightCm, setHeightCm] = useState(80);
  const [shape, setShape] = useState<RugShape>('rectangle');
  const [complexity, setComplexity] = useState<'simple' | 'medium' | 'detailed'>('medium');
  const [nonSlipBacking, setNonSlipBacking] = useState(true);
  const [densePile, setDensePile] = useState(false);

  const calc = useMemo(() => {
    const safeW = Math.max(20, Math.min(350, widthCm));
    const safeH = Math.max(20, Math.min(350, heightCm));
    const areaSqm = calcRugAreaSqm(safeW, safeH, shape);
    const backingClothSqm = ((safeW + 16) / 100) * ((safeH + 16) / 100);
    const densityFactor = densePile ? 1.25 : 1.0;
    const yarnGrams = areaSqm * settings.yarnGramsPerSqm * densityFactor;
    const skeins = Math.max(2, Math.ceil(yarnGrams / 100));

    const complexityFactor =
      complexity === 'simple' ? 1.0 : complexity === 'medium' ? 1.2 : 1.45;
    const hours = Math.max(2, +(areaSqm * 5.2 * complexityFactor).toFixed(1));
    const backingCost = nonSlipBacking ? Math.round(areaSqm * 4500) : 0;

    const rawPrice =
      areaSqm * settings.pricePerSqm * complexityFactor * (densePile ? 1.12 : 1) + backingCost;
    const recommendedPrice = Math.max(settings.minRugPrice, Math.round(rawPrice / 500) * 500);
    const materialCostEstimate = Math.round(skeins * 920 + backingClothSqm * 6400 + (nonSlipBacking ? areaSqm * 3800 : 0) + areaSqm * 2600);
    const marginFt = Math.max(0, recommendedPrice - materialCostEstimate);

    return {
      areaSqm,
      backingClothSqm,
      yarnGrams,
      skeins,
      hours,
      recommendedPrice,
      materialCostEstimate,
      marginFt,
    };
  }, [widthCm, heightCm, shape, complexity, nonSlipBacking, densePile, settings]);

  // Scale preview inside 360 x 260 SVG box where max ref is 240 x 180 cm
  const maxRefCm = Math.max(240, widthCm + 40, heightCm + 40);
  const scale = 280 / maxRefCm;
  const rugPxW = Math.max(28, widthCm * scale);
  const rugPxH = Math.max(28, heightCm * scale);

  return (
    <div className="flex flex-col gap-5 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
            Szőnyegmérő
          </h1>
          <p className="text-sm text-on-surface-variant">
            Méret-, fonal-, munkaidő- és árkalkulátor a beállított műhely díjak alapján
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onCreateOrderFromSizer({
              widthCm,
              heightCm,
              shape,
              priceFt: calc.recommendedPrice,
              notes: `Szőnyegmérő kalkuláció: ${SHAPE_LABELS[shape]}, ~${calc.skeins} gombolyag fonal, ${nonSlipBacking ? 'csúszásgátlós hátlappal' : 'normál hátlappal'}.`,
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-amber text-surface-lowest font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Mentés új rendelésként
        </button>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-on-surface-variant mr-1">Gyors méretek:</span>
        {REFERENCE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setWidthCm(p.widthCm);
              setHeightCm(p.heightCm);
              if (p.id === 'desk') setShape('round');
              else setShape('rectangle');
            }}
            className="px-3 py-1.5 rounded-full bg-surface-low border border-outline-variant/40 text-xs font-medium text-on-surface-variant hover:text-on-surface hover:border-primary/50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {p.label} ({p.widthCm}×{p.heightCm})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Parameters */}
        <article className="lg:col-span-5 bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-5">
          <div className="flex items-center gap-2">
            <Ruler className="w-5 h-5 text-accent-amber" />
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">Paraméterek</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-on-surface-variant" htmlFor="sizer-w">
                Szélesség (cm)
              </label>
              <input
                id="sizer-w"
                type="number"
                min={20}
                max={350}
                value={widthCm}
                onChange={(e) => setWidthCm(Math.max(20, Math.min(350, Number(e.target.value) || 20)))}
                className="px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant/40 text-base font-semibold text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
              <input
                type="range"
                min={30}
                max={250}
                value={Math.min(250, widthCm)}
                onChange={(e) => setWidthCm(Number(e.target.value))}
                className="accent-accent-amber"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-on-surface-variant" htmlFor="sizer-h">
                Magasság (cm)
              </label>
              <input
                id="sizer-h"
                type="number"
                min={20}
                max={350}
                value={heightCm}
                onChange={(e) => {
                  const val = Math.max(20, Math.min(350, Number(e.target.value) || 20));
                  setHeightCm(val);
                  if (shape === 'round') setWidthCm(val);
                }}
                className="px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant/40 text-base font-semibold text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
              <input
                type="range"
                min={30}
                max={250}
                value={Math.min(250, heightCm)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setHeightCm(val);
                  if (shape === 'round') setWidthCm(val);
                }}
                className="accent-accent-amber"
              />
            </div>
          </div>

          {/* Shape selector */}
          <div className="flex flex-col gap-2">
            <span className="text-xs text-on-surface-variant">Forma</span>
            <div className="grid grid-cols-3 gap-2">
              {(['rectangle', 'round', 'organic'] as RugShape[]).map((sh) => (
                <button
                  key={sh}
                  type="button"
                  onClick={() => {
                    setShape(sh);
                    if (sh === 'round') setHeightCm(widthCm);
                  }}
                  className={`px-2 py-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                    shape === sh
                      ? 'bg-accent-amber-soft text-accent-amber border-accent-amber/40'
                      : 'bg-surface-container text-on-surface-variant border-outline-variant/30 hover:text-on-surface'
                  }`}
                >
                  {SHAPE_LABELS[sh].split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Complexity */}
          <div className="flex flex-col gap-2">
            <span className="text-xs text-on-surface-variant">Minta részletessége</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'simple', label: 'Egyszerű' },
                { id: 'medium', label: 'Közepes' },
                { id: 'detailed', label: 'Részletes' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setComplexity(opt.id as 'simple' | 'medium' | 'detailed')}
                  className={`px-2 py-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                    complexity === opt.id
                      ? 'bg-accent-sky-soft text-primary border-accent-sky/40'
                      : 'bg-surface-container text-on-surface-variant border-outline-variant/30 hover:text-on-surface'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Options */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-outline-variant/25">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm text-on-surface">Csúszásgátlós prémium hátlap</span>
              <input
                type="checkbox"
                checked={nonSlipBacking}
                onChange={(e) => setNonSlipBacking(e.target.checked)}
                className="w-4 h-4 accent-accent-amber rounded"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm text-on-surface">Extra sűrű öltés (+25% fonal)</span>
              <input
                type="checkbox"
                checked={densePile}
                onChange={(e) => setDensePile(e.target.checked)}
                className="w-4 h-4 accent-accent-amber rounded"
              />
            </label>
          </div>
        </article>

        {/* Right: Scaled Preview + Pricing Breakdown */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Interactive scaled preview */}
          <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[16px] font-semibold text-on-surface">
                Méretarányos előnézet
              </h2>
              <span className="text-xs text-on-surface-variant font-mono tabular-nums">
                {widthCm} × {heightCm} cm ({formatDecimalHu(calc.areaSqm, 2)} m²)
              </span>
            </div>

            <div className="w-full h-56 rounded-xl bg-surface-container/60 border border-outline-variant/30 flex items-center justify-center relative overflow-hidden">
              <svg viewBox="0 0 380 220" className="w-full h-full" role="img" aria-label="Méretarányos szőnyeg vázlat">
                {/* Grid lines */}
                <defs>
                  <pattern id="sizerGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--outline-variant)" strokeOpacity="0.18" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="380" height="220" fill="url(#sizerGrid)" />

                {/* Rug shape */}
                <g transform={`translate(${190 - rugPxW / 2}, ${110 - rugPxH / 2})`}>
                  {shape === 'round' ? (
                    <ellipse
                      cx={rugPxW / 2}
                      cy={rugPxH / 2}
                      rx={rugPxW / 2}
                      ry={rugPxH / 2}
                      fill="var(--accent-amber-soft)"
                      stroke="var(--accent-amber)"
                      strokeWidth="2.5"
                    />
                  ) : shape === 'organic' ? (
                    <rect
                      width={rugPxW}
                      height={rugPxH}
                      rx={Math.min(rugPxW, rugPxH) * 0.34}
                      fill="var(--accent-amber-soft)"
                      stroke="var(--accent-amber)"
                      strokeWidth="2.5"
                    />
                  ) : (
                    <rect
                      width={rugPxW}
                      height={rugPxH}
                      rx={6}
                      fill="var(--accent-amber-soft)"
                      stroke="var(--accent-amber)"
                      strokeWidth="2.5"
                    />
                  )}

                  {/* Width label */}
                  <text
                    x={rugPxW / 2}
                    y={-8}
                    textAnchor="middle"
                    fill="var(--on-surface)"
                    fontSize="11"
                    fontFamily="'Fira Code', monospace"
                  >
                    {widthCm} cm
                  </text>
                  {/* Height label */}
                  <text
                    x={rugPxW + 10}
                    y={rugPxH / 2 + 4}
                    fill="var(--on-surface)"
                    fontSize="11"
                    fontFamily="'Fira Code', monospace"
                  >
                    {heightCm} cm
                  </text>
                  {/* Center area */}
                  <text
                    x={rugPxW / 2}
                    y={rugPxH / 2 + 4}
                    textAnchor="middle"
                    fill="var(--accent-amber)"
                    fontSize="12"
                    fontWeight="600"
                    fontFamily="'Fira Code', monospace"
                  >
                    {formatDecimalHu(calc.areaSqm, 2)} m²
                  </text>
                </g>
              </svg>
            </div>
          </article>

          {/* Summary KPI grid */}
          <article className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-outline-variant/25">
              <div>
                <p className="text-xs text-on-surface-variant">Ajánlott fogyasztói ár</p>
                <p className="font-display text-3xl font-bold text-on-surface tabular-nums">
                  {formatFt(calc.recommendedPrice)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-accent-emerald">
                <CheckCircle2 className="w-4 h-4" />
                <span>Becsült árrés: {formatFt(calc.marginFt)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
                <p className="text-xs text-on-surface-variant">Fonal szükséglet</p>
                <p className="text-base font-semibold text-on-surface tabular-nums mt-0.5">
                  {formatDecimalHu(calc.yarnGrams / 1000, 2)} kg
                </p>
                <p className="text-[11px] text-on-surface-variant tabular-nums">~{calc.skeins} gombolyag</p>
              </div>

              <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
                <p className="text-xs text-on-surface-variant">Alapszövet (+keret)</p>
                <p className="text-base font-semibold text-on-surface tabular-nums mt-0.5">
                  {formatDecimalHu(calc.backingClothSqm, 2)} m²
                </p>
                <p className="text-[11px] text-on-surface-variant">+8 cm kifeszítés</p>
              </div>

              <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
                <p className="text-xs text-on-surface-variant">Becsült munkaidő</p>
                <p className="text-base font-semibold text-on-surface tabular-nums mt-0.5">
                  {formatDecimalHu(calc.hours, 1)} óra
                </p>
                <p className="text-[11px] text-on-surface-variant">nyírással együtt</p>
              </div>

              <div className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/25">
                <p className="text-xs text-on-surface-variant">Anyagköltség</p>
                <p className="text-base font-semibold text-on-surface tabular-nums mt-0.5">
                  {formatFt(calc.materialCostEstimate)}
                </p>
                <p className="text-[11px] text-on-surface-variant">fonal + hátlap + ragasztó</p>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
