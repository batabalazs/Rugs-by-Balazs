import { useRef, useState } from 'react';
import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCw,
  Grid3X3,
  Crosshair,
  Maximize2,
  Minimize2,
  Upload,
  RefreshCcw,
} from 'lucide-react';
import type { Pattern } from '../types/workshop';
import { RugImage } from './RugImage';

interface ProjectionViewProps {
  patterns: Pattern[];
  selectedPatternId: string;
  onSelectPatternId: (id: string) => void;
  onLogProjection: (patternName: string, frameLabel: string) => void;
}

export function ProjectionView({
  patterns,
  selectedPatternId,
  onSelectPatternId,
  onLogProjection,
}: ProjectionViewProps) {
  const activePattern = patterns.find((p) => p.id === selectedPatternId) ?? patterns[0];
  const [customImage, setCustomImage] = useState<string | null>(null);
  const [frameW, setFrameW] = useState(120);
  const [frameH, setFrameH] = useState(80);
  const [zoom, setZoom] = useState(88);
  const [rotation, setRotation] = useState(0);
  const [opacity, setOpacity] = useState(100);
  const [contrast, setContrast] = useState(110);
  const [mirrorX, setMirrorX] = useState(true); // Tufting works from the back of the cloth!
  const [mirrorY, setMirrorY] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showCrosshair, setShowCrosshair] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const resetTransforms = () => {
    setZoom(88);
    setRotation(0);
    setOpacity(100);
    setContrast(110);
    setMirrorX(true);
    setMirrorY(false);
  };

  const toggleFullscreen = () => {
    const next = !fullscreen;
    setFullscreen(next);
    if (next && activePattern) {
      onLogProjection(activePattern.name, `${frameW} × ${frameH} cm`);
    }
  };

  const transformStyle = `scale(${zoom / 100}) scaleX(${mirrorX ? -1 : 1}) scaleY(${mirrorY ? -1 : 1}) rotate(${rotation}deg)`;

  const canvasViewport = (
    <div
      className={`relative bg-[#05080d] overflow-hidden flex items-center justify-center ${
        fullscreen ? 'fixed inset-0 z-[70]' : 'w-full min-h-[460px] lg:min-h-[540px] rounded-2xl border border-outline-variant/50'
      }`}
    >
      {/* Projected rug frame */}
      <div
        className="relative overflow-hidden border-2 border-accent-emerald/60 shadow-2xl flex items-center justify-center"
        style={{
          aspectRatio: `${Math.max(20, frameW)} / ${Math.max(20, frameH)}`,
          width: fullscreen ? 'min(92vw, 90vh)' : 'min(88%, 620px)',
          maxHeight: fullscreen ? '88vh' : '440px',
        }}
      >
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-150"
          style={{
            transform: transformStyle,
            opacity: opacity / 100,
            filter: `contrast(${contrast}%)`,
          }}
        >
          <RugImage
            src={customImage || activePattern?.imageUrl}
            svgPreset={customImage ? undefined : activePattern?.svgPreset}
            colors={activePattern?.colors}
            alt={activePattern?.name ?? 'Kivetített minta'}
            className="w-full h-full object-contain"
          />
        </div>

        {/* Grid overlay */}
        {showGrid && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(56,184,124,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,184,124,0.28) 1px, transparent 1px)',
              backgroundSize: '10% 10%',
            }}
          />
        )}

        {/* Center crosshair */}
        {showCrosshair && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="absolute w-full h-px bg-accent-amber/55" />
            <div className="absolute h-full w-px bg-accent-amber/55" />
            <div className="w-5 h-5 rounded-full border-2 border-accent-amber" />
          </div>
        )}

        {/* Frame size readout */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 text-[11px] font-mono text-white/90 tabular-nums">
          {frameW} × {frameH} cm {mirrorX ? '· Tükrözött' : ''}
        </span>
      </div>

      {/* Fullscreen exit button */}
      {fullscreen && (
        <button
          type="button"
          onClick={toggleFullscreen}
          className="absolute top-4 right-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/80 text-white border border-white/20 text-sm font-medium hover:bg-white/15 transition-colors cursor-pointer"
        >
          <Minimize2 className="w-4 h-4" />
          Kilépés a kivetítésből
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-5 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
            Kivetítés
          </h1>
          <p className="text-sm text-on-surface-variant">
            Minta kalibrálása tufting keretre · Hátoldali tükrözés alapból bekapcsolva
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-low border border-outline-variant/40 text-on-surface text-sm font-medium hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Saját kép
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-emerald text-surface-lowest font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-4 h-4" />
            Teljes képernyős kivetítés
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Canvas */}
        <div className="lg:col-span-8">{canvasViewport}</div>

        {/* Controls */}
        <aside className="lg:col-span-4 bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-on-surface-variant" htmlFor="proj-pattern">
              Kiválasztott minta
            </label>
            <select
              id="proj-pattern"
              value={selectedPatternId}
              onChange={(e) => {
                setCustomImage(null);
                onSelectPatternId(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            >
              {patterns.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.recommendedSize})
                </option>
              ))}
            </select>
          </div>

          {/* Frame dimensions */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-on-surface-variant" htmlFor="frame-w">
                Keret szélesség (cm)
              </label>
              <input
                id="frame-w"
                type="number"
                min={30}
                max={350}
                value={frameW}
                onChange={(e) => setFrameW(Number(e.target.value) || 100)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-on-surface-variant" htmlFor="frame-h">
                Keret magasság (cm)
              </label>
              <input
                id="frame-h"
                type="number"
                min={30}
                max={350}
                value={frameH}
                onChange={(e) => setFrameH(Number(e.target.value) || 80)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Sliders */}
          <div className="flex flex-col gap-3 pt-1 border-t border-outline-variant/25">
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              <span className="flex justify-between">
                <span>Méretarány (Zoom)</span>
                <span className="text-on-surface tabular-nums">{zoom}%</span>
              </span>
              <input
                type="range"
                min={30}
                max={160}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="accent-accent-emerald"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              <span className="flex justify-between">
                <span>Átlátszóság</span>
                <span className="text-on-surface tabular-nums">{opacity}%</span>
              </span>
              <input
                type="range"
                min={20}
                max={100}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="accent-accent-emerald"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              <span className="flex justify-between">
                <span>Kontraszt</span>
                <span className="text-on-surface tabular-nums">{contrast}%</span>
              </span>
              <input
                type="range"
                min={60}
                max={200}
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="accent-accent-emerald"
              />
            </label>
          </div>

          {/* Toggle controls */}
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-outline-variant/25">
            <button
              type="button"
              onClick={() => setMirrorX((v) => !v)}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                mirrorX
                  ? 'bg-accent-emerald-soft text-accent-emerald border-accent-emerald/40'
                  : 'bg-surface-container text-on-surface-variant border-outline-variant/30'
              }`}
            >
              <FlipHorizontal2 className="w-4 h-4" />
              Vízszintes tükör
            </button>
            <button
              type="button"
              onClick={() => setMirrorY((v) => !v)}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                mirrorY
                  ? 'bg-accent-emerald-soft text-accent-emerald border-accent-emerald/40'
                  : 'bg-surface-container text-on-surface-variant border-outline-variant/30'
              }`}
            >
              <FlipVertical2 className="w-4 h-4" />
              Függőleges tükör
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                showGrid
                  ? 'bg-accent-sky-soft text-primary border-accent-sky/40'
                  : 'bg-surface-container text-on-surface-variant border-outline-variant/30'
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
              Rács
            </button>
            <button
              type="button"
              onClick={() => setShowCrosshair((v) => !v)}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                showCrosshair
                  ? 'bg-accent-amber-soft text-accent-amber border-accent-amber/40'
                  : 'bg-surface-container text-on-surface-variant border-outline-variant/30'
              }`}
            >
              <Crosshair className="w-4 h-4" />
              Középpont
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-medium text-on-surface hover:bg-surface-high cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Forgatás ({rotation}°)
            </button>
            <button
              type="button"
              onClick={resetTransforms}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-high cursor-pointer"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              Alaphelyzet
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
