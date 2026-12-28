import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Video,
  Trash2,
  Search,
  Layers,
  Package,
  Image as ImageIcon,
  Ruler,
  BarChart3,
  Archive,
  Settings,
  ArrowRight,
} from 'lucide-react';
import type {
  InventoryItem,
  NavSection,
  Order,
  Pattern,
  Project,
  ProjectStatus,
  RugShape,
  WorkshopSettings,
} from '../types/workshop';
import {
  calcRugAreaSqm,
  formatDecimalHu,
  formatDimensionsM,
  formatFt,
  SHAPE_LABELS,
  STATUS_META,
} from '../utils/format';
import { RugImage } from './RugImage';

/* ----------------------------- Project Detail Drawer ----------------------------- */
interface ProjectDrawerProps {
  project: Project | null;
  onClose: () => void;
  onUpdate: (projectId: string, patch: Partial<Project>) => void;
  onDelete: (projectId: string) => void;
  onProjectToCanvas: (patternId: string) => void;
}

export function ProjectDetailDrawer({
  project,
  onClose,
  onUpdate,
  onDelete,
  onProjectToCanvas,
}: ProjectDrawerProps) {
  if (!project) return null;
  const meta = STATUS_META[project.status];
  const area = calcRugAreaSqm(project.widthCm, project.heightCm, project.shape);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md h-full bg-surface-low border-l border-outline-variant/50 shadow-2xl flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-base font-bold text-primary">{project.id}</span>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
            >
              {meta.label}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Részletek bezárása"
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-outline-variant/40 bg-surface-container">
            <RugImage
              src={project.imageUrl}
              svgPreset={project.svgPreset}
              colors={project.yarnColors}
              alt={project.title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-on-surface-variant" htmlFor="proj-title">
              Projekt neve
            </label>
            <input
              id="proj-title"
              value={project.title}
              onChange={(e) => onUpdate(project.id, { title: e.target.value })}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm font-semibold text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-on-surface-variant" htmlFor="proj-customer">
                Megrendelő
              </label>
              <input
                id="proj-customer"
                value={project.customer}
                onChange={(e) => onUpdate(project.id, { customer: e.target.value })}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs text-on-surface-variant" htmlFor="proj-deadline">
                Határidő
              </label>
              <input
                id="proj-deadline"
                type="date"
                value={project.deadline}
                onChange={(e) => onUpdate(project.id, { deadline: e.target.value })}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-on-surface-variant" htmlFor="proj-status">
                Státusz
              </label>
              <select
                id="proj-status"
                value={project.status}
                onChange={(e) => {
                  const st = e.target.value as ProjectStatus;
                  const nextProgress =
                    st === 'done' ? 100 : st === 'new' ? 0 : project.progress === 100 ? 60 : project.progress;
                  onUpdate(project.id, { status: st, progress: nextProgress });
                }}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              >
                {(Object.keys(STATUS_META) as ProjectStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs text-on-surface-variant" htmlFor="proj-price">
                Ár (Ft)
              </label>
              <input
                id="proj-price"
                type="number"
                value={project.priceFt}
                onChange={(e) => onUpdate(project.id, { priceFt: Math.max(0, Number(e.target.value) || 0) })}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm font-semibold text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Progress slider */}
          <div className="p-4 rounded-xl bg-surface-container/60 border border-outline-variant/30 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface-variant">Elkészültség</span>
              <span className="font-semibold text-on-surface tabular-nums">{project.progress}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={project.progress}
              onChange={(e) => {
                const val = Number(e.target.value);
                const autoStatus: ProjectStatus =
                  val === 100 ? 'done' : val === 0 ? 'new' : project.status === 'done' ? 'in_progress' : project.status;
                onUpdate(project.id, { progress: val, status: autoStatus });
              }}
              className="accent-accent-sky"
            />
            <div className="flex items-center justify-between text-xs text-on-surface-variant pt-1">
              <span className="tabular-nums">{formatDimensionsM(project.widthCm, project.heightCm)}</span>
              <span className="tabular-nums">
                {SHAPE_LABELS[project.shape]} · {formatDecimalHu(area, 2)} m²
              </span>
            </div>
          </div>

          {/* Yarn colors */}
          {project.yarnColors.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs text-on-surface-variant">Használt fonal színek</span>
              <div className="flex items-center gap-2 flex-wrap">
                {project.yarnColors.map((hex) => (
                  <span
                    key={hex}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container border border-outline-variant/30 text-xs font-mono text-on-surface"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/25"
                      style={{ backgroundColor: hex }}
                    />
                    {hex}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-on-surface-variant" htmlFor="proj-notes">
              Műhely megjegyzés
            </label>
            <textarea
              id="proj-notes"
              rows={3}
              value={project.notes}
              onChange={(e) => onUpdate(project.id, { notes: e.target.value })}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary resize-none"
            />
          </div>
        </div>

        <footer className="p-4 border-t border-outline-variant/30 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onProjectToCanvas(project.patternId)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-accent-emerald-soft text-accent-emerald border border-accent-emerald/30 text-sm font-medium hover:bg-surface-high cursor-pointer"
          >
            <Video className="w-4 h-4" />
            Minta kivetítése
          </button>
          <button
            type="button"
            onClick={() => onDelete(project.id)}
            aria-label="Projekt törlése"
            className="inline-flex items-center justify-center p-2.5 rounded-xl bg-accent-rose-soft text-accent-rose border border-accent-rose/30 hover:bg-surface-high cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </footer>
      </aside>
    </div>
  );
}

/* ----------------------------- New Order Modal ----------------------------- */
interface NewOrderModalProps {
  open: boolean;
  patterns: Pattern[];
  settings: WorkshopSettings;
  onClose: () => void;
  onSubmit: (data: Omit<Order, 'id' | 'createdAt' | 'status'>) => void;
}

export function NewOrderModal({ open, patterns, settings, onClose, onSubmit }: NewOrderModalProps) {
  const [customer, setCustomer] = useState('');
  const [contact, setContact] = useState('');
  const [patternName, setPatternName] = useState(patterns[0]?.name ?? 'Egyedi minta');
  const [widthCm, setWidthCm] = useState(120);
  const [heightCm, setHeightCm] = useState(80);
  const [shape, setShape] = useState<RugShape>('rectangle');
  const [deadline, setDeadline] = useState('2027-01-20');
  const [notes, setNotes] = useState('');

  if (!open) return null;

  const estPrice = Math.max(
    settings.minRugPrice,
    Math.round((calcRugAreaSqm(widthCm, heightCm, shape) * settings.pricePerSqm) / 500) * 500
  );

  const handleForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer.trim()) return;
    onSubmit({
      customer: customer.trim(),
      contact: contact.trim() || 'nincs megadva',
      patternName: patternName.trim() || 'Egyedi szőnyeg',
      widthCm,
      heightCm,
      shape,
      priceFt: estPrice,
      deadline,
      notes: notes.trim(),
    });
    setCustomer('');
    setContact('');
    setNotes('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleForm}
        className="relative z-10 w-full max-w-lg rounded-2xl bg-surface-low border border-outline-variant/50 shadow-2xl overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between">
          <h2 className="font-headline text-lg font-semibold text-on-surface">Új rendelés rögzítése</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bezárás"
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-5 flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Ügyfél neve *
              <input
                required
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="pl. Horváth Zoltán"
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Elérhetőség
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="e-mail vagy telefon"
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
            Minta megnevezése
            <input
              list="order-pattern-list"
              value={patternName}
              onChange={(e) => setPatternName(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
            <datalist id="order-pattern-list">
              {patterns.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
          </label>

          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Szélesség (cm)
              <input
                type="number"
                min={30}
                max={350}
                value={widthCm}
                onChange={(e) => setWidthCm(Number(e.target.value) || 80)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Magasság (cm)
              <input
                type="number"
                min={30}
                max={350}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value) || 80)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Forma
              <select
                value={shape}
                onChange={(e) => setShape(e.target.value as RugShape)}
                className="px-2.5 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="rectangle">Téglalap</option>
                <option value="round">Kerek</option>
                <option value="organic">Organikus</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Kívánt határidő
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </label>
            <div className="px-3 py-2 rounded-xl bg-accent-sky-soft border border-accent-sky/30 flex items-center justify-between">
              <span className="text-xs text-primary">Becsült ár:</span>
              <span className="text-sm font-bold text-on-surface tabular-nums">{formatFt(estPrice)}</span>
            </div>
          </div>

          <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
            Megjegyzés
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Színigények, hátlap, szállítás..."
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary resize-none"
            />
          </label>
        </div>

        <footer className="px-5 py-3.5 border-t border-outline-variant/30 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            Mégse
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-accent-sky text-surface-lowest font-semibold text-sm hover:opacity-90 cursor-pointer"
          >
            Rendelés mentése
          </button>
        </footer>
      </form>
    </div>
  );
}

/* ----------------------------- New Project Modal ----------------------------- */
interface NewProjectModalProps {
  open: boolean;
  patterns: Pattern[];
  settings: WorkshopSettings;
  defaultPatternId?: string | null;
  onClose: () => void;
  onSubmit: (data: Omit<Project, 'id' | 'createdAt' | 'featured'>) => void;
}

export function NewProjectModal({
  open,
  patterns,
  settings,
  defaultPatternId,
  onClose,
  onSubmit,
}: NewProjectModalProps) {
  const [title, setTitle] = useState('');
  const [customer, setCustomer] = useState('');
  const [patternId, setPatternId] = useState(defaultPatternId ?? patterns[0]?.id ?? '');
  const [widthCm, setWidthCm] = useState(100);
  const [heightCm, setHeightCm] = useState(80);
  const [shape, setShape] = useState<RugShape>('rectangle');
  const [status, setStatus] = useState<ProjectStatus>('new');
  const [deadline, setDeadline] = useState('2027-01-18');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (defaultPatternId) setPatternId(defaultPatternId);
  }, [defaultPatternId]);

  if (!open) return null;

  const chosenPattern = patterns.find((p) => p.id === patternId) ?? patterns[0];
  const estPrice = Math.max(
    settings.minRugPrice,
    Math.round((calcRugAreaSqm(widthCm, heightCm, shape) * settings.pricePerSqm) / 500) * 500
  );

  const handleForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({
      title: title.trim(),
      customer: customer.trim() || 'Saját raktárkészlet',
      patternId: chosenPattern?.id ?? 'custom',
      imageUrl: chosenPattern?.imageUrl,
      svgPreset: chosenPattern?.svgPreset,
      status,
      widthCm,
      heightCm,
      shape,
      progress: status === 'done' ? 100 : status === 'in_progress' ? 20 : 0,
      priceFt: estPrice,
      deadline,
      notes: notes.trim(),
      yarnColors: chosenPattern?.colors ?? ['#5BA4E6', '#DAE3F2'],
    });
    setTitle('');
    setCustomer('');
    setNotes('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleForm}
        className="relative z-10 w-full max-w-lg rounded-2xl bg-surface-low border border-outline-variant/50 shadow-2xl overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between">
          <h2 className="font-headline text-lg font-semibold text-on-surface">Új projekt létrehozása</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bezárás"
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-5 flex flex-col gap-3.5">
          <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
            Projekt címe *
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="pl. Hullám minta – dolgozószoba"
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Megrendelő
              <input
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="Ügyfél neve"
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Minta
              <select
                value={patternId}
                onChange={(e) => setPatternId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              >
                {patterns.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Szélesség (cm)
              <input
                type="number"
                min={30}
                max={350}
                value={widthCm}
                onChange={(e) => setWidthCm(Number(e.target.value) || 80)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Magasság (cm)
              <input
                type="number"
                min={30}
                max={350}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value) || 80)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Forma
              <select
                value={shape}
                onChange={(e) => setShape(e.target.value as RugShape)}
                className="px-2.5 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="rectangle">Téglalap</option>
                <option value="round">Kerek</option>
                <option value="organic">Organikus</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Kezdő státusz
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
              >
                {(Object.keys(STATUS_META) as ProjectStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Határidő
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
            Megjegyzés
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Fonal megjegyzés, hátlap..."
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary resize-none"
            />
          </label>
        </div>

        <footer className="px-5 py-3.5 border-t border-outline-variant/30 flex items-center justify-between gap-2">
          <span className="text-xs text-on-surface-variant tabular-nums">
            Becsült ár: <strong className="text-on-surface">{formatFt(estPrice)}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm text-on-surface-variant hover:bg-surface-container cursor-pointer"
            >
              Mégse
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-accent-purple text-surface-lowest font-semibold text-sm hover:opacity-90 cursor-pointer"
            >
              Projekt indítása
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}

/* ----------------------------- Global Command Palette (⌘K) ----------------------------- */
interface CommandPaletteProps {
  open: boolean;
  initialQuery: string;
  projects: Project[];
  orders: Order[];
  patterns: Pattern[];
  inventory: InventoryItem[];
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
  onSelectProject: (p: Project) => void;
  onProjectPattern: (patternId: string) => void;
}

const QUICK_NAV: Array<{ id: NavSection; label: string; icon: typeof Layers }> = [
  { id: 'overview', label: 'Áttekintés', icon: Layers },
  { id: 'orders', label: 'Rendelések', icon: Package },
  { id: 'projects', label: 'Projektek', icon: Layers },
  { id: 'patterns', label: 'Minták', icon: ImageIcon },
  { id: 'projection', label: 'Kivetítés', icon: Video },
  { id: 'sizer', label: 'Szőnyegmérő', icon: Ruler },
  { id: 'stats', label: 'Statisztikák', icon: BarChart3 },
  { id: 'inventory', label: 'Anyagkészlet', icon: Archive },
  { id: 'settings', label: 'Beállítások', icon: Settings },
];

export function CommandPalette({
  open,
  initialQuery,
  projects,
  orders,
  patterns,
  inventory,
  onClose,
  onNavigate,
  onSelectProject,
  onProjectPattern,
}: CommandPaletteProps) {
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open, initialQuery]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return {
      projects: projects.filter(
        (p) =>
          !q ||
          p.id.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.customer.toLowerCase().includes(q)
      ).slice(0, 4),
      orders: orders.filter(
        (o) =>
          q &&
          (o.id.toLowerCase().includes(q) ||
            o.customer.toLowerCase().includes(q) ||
            o.patternName.toLowerCase().includes(q))
      ).slice(0, 3),
      patterns: patterns.filter(
        (pat) => q && (pat.name.toLowerCase().includes(q) || pat.category.toLowerCase().includes(q))
      ).slice(0, 3),
      inventory: inventory.filter(
        (inv) => q && (inv.name.toLowerCase().includes(q) || inv.sku.toLowerCase().includes(q))
      ).slice(0, 3),
      nav: QUICK_NAV.filter((n) => !q || n.label.toLowerCase().includes(q)).slice(0, q ? 4 : 5),
    };
  }, [query, projects, orders, patterns, inventory]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[10vh] px-4">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl rounded-2xl bg-surface-low border border-outline-variant/60 shadow-2xl overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-outline-variant/30 flex items-center gap-3">
          <Search className="w-5 h-5 text-on-surface-variant shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Keresés rendelésre, projektre, mintára vagy nézetre..."
            className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-0.5 rounded bg-surface-high text-[11px] font-mono text-on-surface-variant cursor-pointer"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 flex flex-col gap-3">
          {results.projects.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-medium text-on-surface-variant">Projektek</p>
              {results.projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(p);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-surface-container text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <RugImage
                      src={p.imageUrl}
                      svgPreset={p.svgPreset}
                      colors={p.yarnColors}
                      alt={p.title}
                      className="w-8 h-8 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-on-surface truncate">
                        <span className="font-mono text-primary mr-1.5">{p.id}</span>
                        {p.title}
                      </p>
                      <p className="text-xs text-on-surface-variant truncate">{p.customer}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-on-surface-variant shrink-0" />
                </button>
              ))}
            </div>
          )}

          {results.patterns.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-medium text-on-surface-variant">Minták (kivetítéshez)</p>
              {results.patterns.map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => {
                    onProjectPattern(pat.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-surface-container text-left cursor-pointer"
                >
                  <span className="text-sm text-on-surface">{pat.name}</span>
                  <span className="text-xs text-accent-emerald">Kivetítés</span>
                </button>
              ))}
            </div>
          )}

          {results.orders.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-medium text-on-surface-variant">Rendelések</p>
              {results.orders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    onNavigate('orders');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-surface-container text-left cursor-pointer"
                >
                  <span className="text-sm text-on-surface">
                    <span className="font-mono text-primary mr-1.5">{o.id}</span>
                    {o.customer} — {o.patternName}
                  </span>
                  <span className="text-xs text-on-surface-variant tabular-nums">{formatFt(o.priceFt)}</span>
                </button>
              ))}
            </div>
          )}

          {results.inventory.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-medium text-on-surface-variant">Anyagkészlet</p>
              {results.inventory.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => {
                    onNavigate('inventory');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-surface-container text-left cursor-pointer"
                >
                  <span className="text-sm text-on-surface">{inv.name}</span>
                  <span className="text-xs text-on-surface-variant tabular-nums">
                    {inv.quantity} {inv.unit}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.nav.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-medium text-on-surface-variant">Ugrás oldalra</p>
              {results.nav.map((n) => {
                const Icon = n.icon;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onNavigate(n.id);
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-surface-container text-left text-sm text-on-surface cursor-pointer"
                  >
                    <Icon className="w-4 h-4 text-on-surface-variant" />
                    {n.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
