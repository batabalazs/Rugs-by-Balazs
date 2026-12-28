import { useMemo, useState } from 'react';
import {
  Plus,
  Minus,
  Search,
  AlertTriangle,
  Archive,
} from 'lucide-react';
import type { InventoryItem } from '../types/workshop';
import { formatFt } from '../utils/format';

interface InventoryViewProps {
  items: InventoryItem[];
  onAdjustQuantity: (id: string, delta: number) => void;
  onAddItem: (item: Omit<InventoryItem, 'id'>) => void;
}

const CATEGORIES = ['Mind', 'Fonal', 'Alapanyag', 'Ragasztó', 'Eszköz'] as const;

export function InventoryView({ items, onAdjustQuantity, onAddItem }: InventoryViewProps) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Mind');
  const [query, setQuery] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<InventoryItem['category']>('Fonal');
  const [newSku, setNewSku] = useState('');
  const [newQty, setNewQty] = useState(5);
  const [newUnit, setNewUnit] = useState<InventoryItem['unit']>('gombolyag');
  const [newColor, setNewColor] = useState('#5BA4E6');

  const lowStockCount = items.filter((i) => i.quantity <= i.minThreshold).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (category !== 'Mind' && i.category !== category) return false;
      if (onlyLow && i.quantity > i.minThreshold) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        i.supplier.toLowerCase().includes(q)
      );
    });
  }, [items, category, query, onlyLow]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddItem({
      name: newName.trim(),
      category: newCat,
      sku: newSku.trim() || `MAT-${Math.floor(100 + Math.random() * 899)}`,
      quantity: Math.max(0, newQty),
      unit: newUnit,
      minThreshold: 4,
      colorHex: newCat === 'Fonal' ? newColor : undefined,
      supplier: 'FonalBolt HU',
      pricePerUnit: 950,
    });
    setNewName('');
    setNewSku('');
    setNewQty(5);
    setShowAddForm(false);
  };

  return (
    <div className="flex flex-col gap-5 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
            Anyagkészlet
          </h1>
          <p className="text-sm text-on-surface-variant">
            {items.length} tétel raktáron ·{' '}
            {lowStockCount > 0 ? (
              <span className="text-accent-amber font-medium">{lowStockCount} alacsony készletszint</span>
            ) : (
              'Minden alapanyag készleten van'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-sky text-surface-lowest font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Új alapanyag
        </button>
      </div>

      {/* Add form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface-low border border-primary/40 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div className="lg:col-span-2 flex flex-col gap-1">
            <label className="text-xs text-on-surface-variant">Megnevezés</label>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="pl. Akril fonal – Okkersárga"
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-on-surface-variant">Kategória</label>
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as InventoryItem['category'])}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none"
            >
              <option value="Fonal">Fonal</option>
              <option value="Alapanyag">Alapanyag</option>
              <option value="Ragasztó">Ragasztó</option>
              <option value="Eszköz">Eszköz</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-on-surface-variant">Mennyiség</label>
            <input
              type="number"
              min={0}
              step="0.5"
              value={newQty}
              onChange={(e) => setNewQty(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface tabular-nums focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-on-surface-variant">Egység {newCat === 'Fonal' && '/ Szín'}</label>
            <div className="flex items-center gap-2">
              <select
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as InventoryItem['unit'])}
                className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:outline-none"
              >
                <option value="gombolyag">gombolyag</option>
                <option value="m²">m²</option>
                <option value="kg">kg</option>
                <option value="db">db</option>
                <option value="tekercs">tekercs</option>
              </select>
              {newCat === 'Fonal' && (
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="w-9 h-9 rounded-lg border border-outline-variant/40 bg-transparent cursor-pointer shrink-0"
                />
              )}
            </div>
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-accent-emerald text-surface-lowest font-semibold text-sm hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            Hozzáadás
          </button>
        </form>
      )}

      {/* Low stock banner */}
      {lowStockCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-accent-amber-soft border border-accent-amber/30 text-sm">
          <div className="flex items-center gap-2.5 text-accent-amber">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>{lowStockCount} alapanyag</strong> a minimális készletszint alatt van.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyLow((v) => !v)}
            className="text-xs font-semibold text-accent-amber underline cursor-pointer whitespace-nowrap"
          >
            {onlyLow ? 'Összes mutatása' : 'Csak az alacsonyak mutatása'}
          </button>
        </div>
      )}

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
            placeholder="Keresés fonalra, cikkszámra..."
            className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-surface-low border border-outline-variant/40 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-center gap-2">
            <Archive className="w-8 h-8 text-on-surface-variant" />
            <p className="text-sm font-medium text-on-surface">Nincs ilyen tétel a készletben.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-outline-variant/30 text-xs font-medium text-on-surface-variant bg-surface-container/40">
                  <th className="py-3 px-4">Anyag</th>
                  <th className="py-3 px-4">Cikkszám</th>
                  <th className="py-3 px-4">Beszállító</th>
                  <th className="py-3 px-4 text-right">Egységár</th>
                  <th className="py-3 px-4">Állapot</th>
                  <th className="py-3 px-4 text-right">Készlet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25 text-sm">
                {filtered.map((item) => {
                  const isLow = item.quantity <= item.minThreshold;
                  return (
                    <tr key={item.id} className="hover:bg-surface-container/45 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {item.colorHex ? (
                            <span
                              className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                              style={{ backgroundColor: item.colorHex }}
                            />
                          ) : (
                            <span className="w-6 h-6 rounded-md bg-surface-high border border-outline-variant/40 flex items-center justify-center shrink-0">
                              <Archive className="w-3.5 h-3.5 text-on-surface-variant" />
                            </span>
                          )}
                          <div>
                            <p className="font-medium text-on-surface">{item.name}</p>
                            <p className="text-xs text-on-surface-variant">{item.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-on-surface-variant">{item.sku}</td>
                      <td className="py-3 px-4 text-on-surface-variant">{item.supplier}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-on-surface">
                        {formatFt(item.pricePerUnit)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            isLow
                              ? 'bg-accent-amber-soft text-accent-amber border-accent-amber/30'
                              : 'bg-accent-emerald-soft text-accent-emerald border-accent-emerald/30'
                          }`}
                        >
                          {isLow ? 'Utánrendelés' : 'Rendben'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onAdjustQuantity(item.id, item.unit === 'm²' || item.unit === 'kg' ? -0.5 : -1)}
                            aria-label="Készlet csökkentése"
                            className="w-7 h-7 rounded-lg bg-surface-container border border-outline-variant/40 flex items-center justify-center text-on-surface hover:bg-surface-high cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[82px] text-center font-semibold tabular-nums text-on-surface">
                            {String(item.quantity).replace('.', ',')} {item.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAdjustQuantity(item.id, item.unit === 'm²' || item.unit === 'kg' ? 0.5 : 1)}
                            aria-label="Készlet növelése"
                            className="w-7 h-7 rounded-lg bg-surface-container border border-outline-variant/40 flex items-center justify-center text-on-surface hover:bg-surface-high cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
