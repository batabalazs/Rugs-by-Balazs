import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  ArrowUpRight,
  Package,
} from 'lucide-react';
import type { Order, OrderStatus } from '../types/workshop';
import {
  formatDimensionsM,
  formatFt,
  ORDER_STATUS_META,
  SHAPE_LABELS,
} from '../utils/format';

interface OrdersViewProps {
  orders: Order[];
  onOpenNewOrder: () => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onConvertOrderToProject: (order: Order) => void;
  onDeleteOrder: (orderId: string) => void;
}

const FILTER_TABS: Array<{ id: 'all' | OrderStatus; label: string }> = [
  { id: 'all', label: 'Összes' },
  { id: 'pending', label: 'Beérkezett' },
  { id: 'quoted', label: 'Árajánlat' },
  { id: 'approved', label: 'Elfogadva' },
  { id: 'in_production', label: 'Gyártásban' },
  { id: 'shipped', label: 'Átadva' },
];

export function OrdersView({
  orders,
  onOpenNewOrder,
  onUpdateOrderStatus,
  onConvertOrderToProject,
  onDeleteOrder,
}: OrdersViewProps) {
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== 'all' && o.status !== filter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        o.patternName.toLowerCase().includes(q) ||
        o.contact.toLowerCase().includes(q)
      );
    });
  }, [orders, filter, query]);

  const totalValue = useMemo(
    () => filtered.reduce((sum, o) => sum + o.priceFt, 0),
    [filtered]
  );

  return (
    <div className="flex flex-col gap-5 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
            Rendelések
          </h1>
          <p className="text-sm text-on-surface-variant">
            Beérkezett érdeklődések, árajánlatok és átadott egyedi szőnyegek · Összesen{' '}
            <span className="text-on-surface font-medium tabular-nums">{formatFt(totalValue)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewOrder}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-sky text-surface-lowest font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Új rendelés
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-low border border-outline-variant/40 overflow-x-auto max-w-full">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            const count =
              tab.id === 'all'
                ? orders.length
                : orders.filter((o) => o.status === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-accent-sky-soft text-primary border border-accent-sky/30'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-transparent'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-low border border-outline-variant/40 w-full sm:w-64 focus-within:border-primary transition-colors">
          <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Szűrés ügyfélre vagy mintára..."
            className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
        </div>
      </div>

      {/* Orders table */}
      <div className="bg-surface-low border border-outline-variant/40 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-surface-container flex items-center justify-center text-on-surface-variant">
              <Package className="w-6 h-6" />
            </div>
            <p className="text-base font-semibold text-on-surface">Nincs találat a szűrőkre</p>
            <p className="text-sm text-on-surface-variant max-w-sm">
              Próbálj más keresőszót, vagy vegyél fel egy új egyedi szőnyegrendelést.
            </p>
            <button
              type="button"
              onClick={onOpenNewOrder}
              className="mt-1 px-4 py-2 rounded-xl bg-accent-sky-soft border border-accent-sky/30 text-primary text-sm font-medium hover:bg-surface-high transition-colors cursor-pointer"
            >
              Új rendelés rögzítése
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-outline-variant/30 text-xs font-medium text-on-surface-variant bg-surface-container/40">
                  <th className="py-3 px-4">Azonosító</th>
                  <th className="py-3 px-4">Ügyfél</th>
                  <th className="py-3 px-4">Minta &amp; Forma</th>
                  <th className="py-3 px-4">Méret</th>
                  <th className="py-3 px-4">Határidő</th>
                  <th className="py-3 px-4 text-right">Összeg</th>
                  <th className="py-3 px-4">Státusz</th>
                  <th className="py-3 px-4 text-right">Műveletek</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25 text-sm">
                {filtered.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-surface-container/45 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-on-surface whitespace-nowrap">
                        {order.id}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-on-surface">{order.customer}</p>
                        <p className="text-xs text-on-surface-variant">{order.contact}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-on-surface">{order.patternName}</p>
                        <p className="text-xs text-on-surface-variant">
                          {SHAPE_LABELS[order.shape]}
                        </p>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-on-surface whitespace-nowrap">
                        {formatDimensionsM(order.widthCm, order.heightCm)}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-on-surface-variant whitespace-nowrap">
                        {order.deadline}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums text-on-surface whitespace-nowrap">
                        {formatFt(order.priceFt)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Státusz módosítása: ${order.id}`}
                          value={order.status}
                          onChange={(e) =>
                            onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          className={`text-xs font-medium rounded-full px-3 py-1 border cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/50 ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                        >
                          {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
                            <option
                              key={st}
                              value={st}
                              className="bg-surface-low text-on-surface"
                            >
                              {ORDER_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {!order.projectId ? (
                            <button
                              type="button"
                              onClick={() => onConvertOrderToProject(order)}
                              title="Projekt indítása ebből a rendelésből"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent-purple-soft text-accent-purple border border-accent-purple/30 text-xs font-medium hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              Projektbe
                            </button>
                          ) : (
                            <span className="text-xs font-mono text-on-surface-variant px-2">
                              {order.projectId}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteOrder(order.id)}
                            aria-label={`Rendelés törlése: ${order.id}`}
                            className="p-1.5 rounded-lg text-on-surface-variant hover:text-accent-rose hover:bg-accent-rose-soft transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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
