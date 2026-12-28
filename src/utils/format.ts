import type { OrderStatus, ProjectStatus, RugShape } from '../types/workshop';

export const STATUS_META: Record<
  ProjectStatus,
  {
    label: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    barClass: string;
  }
> = {
  new: {
    label: 'Új megrendelés',
    bgClass: 'bg-accent-sky-soft',
    textClass: 'text-accent-sky',
    borderClass: 'border-accent-sky/30',
    barClass: 'bg-accent-sky',
  },
  design: {
    label: 'Tervezés alatt',
    bgClass: 'bg-accent-amber-soft',
    textClass: 'text-accent-amber',
    borderClass: 'border-accent-amber/30',
    barClass: 'bg-accent-amber',
  },
  in_progress: {
    label: 'Gyártás alatt',
    bgClass: 'bg-accent-purple-soft',
    textClass: 'text-accent-purple',
    borderClass: 'border-accent-purple/30',
    barClass: 'bg-accent-purple',
  },
  done: {
    label: 'Elkészült',
    bgClass: 'bg-accent-emerald-soft',
    textClass: 'text-accent-emerald',
    borderClass: 'border-accent-emerald/30',
    barClass: 'bg-accent-emerald',
  },
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
  }
> = {
  pending: {
    label: 'Beérkezett',
    bgClass: 'bg-accent-sky-soft',
    textClass: 'text-accent-sky',
    borderClass: 'border-accent-sky/30',
  },
  quoted: {
    label: 'Árajánlat küldve',
    bgClass: 'bg-accent-amber-soft',
    textClass: 'text-accent-amber',
    borderClass: 'border-accent-amber/30',
  },
  approved: {
    label: 'Elfogadva',
    bgClass: 'bg-accent-purple-soft',
    textClass: 'text-accent-purple',
    borderClass: 'border-accent-purple/30',
  },
  in_production: {
    label: 'Gyártásban',
    bgClass: 'bg-accent-purple-soft',
    textClass: 'text-accent-purple',
    borderClass: 'border-accent-purple/30',
  },
  shipped: {
    label: 'Átadva / Kész',
    bgClass: 'bg-accent-emerald-soft',
    textClass: 'text-accent-emerald',
    borderClass: 'border-accent-emerald/30',
  },
};

export const SHAPE_LABELS: Record<RugShape, string> = {
  rectangle: 'Téglalap',
  round: 'Kerek',
  organic: 'Organikus / Egyedi',
};

export function formatFt(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} Ft`;
}

export function formatDecimalHu(value: number, decimals = 1): string {
  return value.toFixed(decimals).replace('.', ',');
}

export function formatDimensionsM(widthCm: number, heightCm: number): string {
  const w = (widthCm / 100).toFixed(2).replace('.', ',');
  const h = (heightCm / 100).toFixed(2).replace('.', ',');
  return `${w} × ${h} m`;
}

export function calcRugAreaSqm(widthCm: number, heightCm: number, shape: RugShape = 'rectangle'): number {
  const w = widthCm / 100;
  const h = heightCm / 100;
  if (shape === 'round') {
    return Math.PI * (w / 2) * (h / 2);
  }
  if (shape === 'organic') {
    return w * h * 0.85;
  }
  return w * h;
}

export function formatHuDateShort(date: Date): string {
  const months = [
    'jan.',
    'feb.',
    'márc.',
    'ápr.',
    'máj.',
    'jún.',
    'júl.',
    'aug.',
    'szept.',
    'okt.',
    'nov.',
    'dec.',
  ];
  const days = ['V', 'H', 'K', 'Sze', 'Cs', 'P', 'Szo'];
  return `${date.getFullYear()}. ${months[date.getMonth()]} ${date.getDate()}., ${days[date.getDay()]}`;
}

export function formatHuDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = [
    'jan.',
    'feb.',
    'márc.',
    'ápr.',
    'máj.',
    'jún.',
    'júl.',
    'aug.',
    'szept.',
    'okt.',
    'nov.',
    'dec.',
  ];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}. ${months[d.getMonth()]} ${d.getDate()}. ${hh}:${mm}`;
}

export function nextProjectId(existingIds: string[]): string {
  const nums = existingIds
    .map((id) => {
      const m = id.match(/(\d+)/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const max = nums.length > 0 ? Math.max(...nums) : 80;
  return `#RB-${String(max + 1).padStart(3, '0')}`;
}

export function nextOrderId(existingIds: string[]): string {
  const nums = existingIds
    .map((id) => {
      const m = id.match(/(\d+)/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const max = nums.length > 0 ? Math.max(...nums) : 240;
  return `#ORD-${max + 1}`;
}
