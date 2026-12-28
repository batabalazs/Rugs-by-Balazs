export type NavSection =
  | 'overview'
  | 'orders'
  | 'projects'
  | 'patterns'
  | 'projection'
  | 'sizer'
  | 'stats'
  | 'inventory'
  | 'log'
  | 'settings';

export type ProjectStatus = 'new' | 'design' | 'in_progress' | 'done';

export type OrderStatus = 'pending' | 'quoted' | 'approved' | 'in_production' | 'shipped';

export type RugShape = 'rectangle' | 'round' | 'organic';

export interface Project {
  id: string; // e.g. #RB-076
  title: string; // e.g. Egyedi minta – nappali
  customer: string;
  customerEmail?: string;
  patternId: string;
  imageUrl?: string;
  svgPreset?: string;
  status: ProjectStatus;
  widthCm: number;
  heightCm: number;
  shape: RugShape;
  progress: number; // 0-100
  priceFt: number;
  deadline: string; // YYYY-MM-DD
  createdAt: string; // YYYY-MM-DD
  notes: string;
  yarnColors: string[];
  featured?: boolean;
}

export interface Order {
  id: string; // e.g. #ORD-241
  customer: string;
  contact: string;
  patternName: string;
  widthCm: number;
  heightCm: number;
  shape: RugShape;
  priceFt: number;
  status: OrderStatus;
  createdAt: string;
  deadline: string;
  notes: string;
  projectId?: string;
}

export interface Pattern {
  id: string;
  name: string;
  category: 'Absztrakt' | 'Pop-kultúra' | 'Természet' | 'Egyedi logó' | 'Geometrikus';
  imageUrl?: string;
  svgPreset?: 'checker_wave' | 'spiral_arch' | 'cloud_contour' | 'star_badge';
  difficulty: 'Könnyű' | 'Közepes' | 'Haladó';
  recommendedSize: string;
  colors: string[];
  timesUsed: number;
  notes: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'Fonal' | 'Alapanyag' | 'Ragasztó' | 'Eszköz';
  sku: string;
  quantity: number;
  unit: 'gombolyag' | 'm²' | 'kg' | 'db' | 'tekercs';
  minThreshold: number;
  colorHex?: string;
  supplier: string;
  pricePerUnit: number;
}

export interface LogEntry {
  id: string;
  timestamp: string; // ISO
  category: 'projekt' | 'rendelés' | 'készlet' | 'kivetítés' | 'rendszer';
  message: string;
  refId?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  read: boolean;
  targetSection: NavSection;
  targetId?: string;
}

export interface MonthlyStat {
  monthIndex: number; // 0-11
  label: string;
  fullLabel: string;
  rugsCount: number;
  areaSqm: number;
  revenueFt: number;
}

export interface WorkshopSettings {
  ownerName: string;
  ownerInitials: string;
  studioName: string;
  email: string;
  city: string;
  theme: 'dark' | 'light';
  pricePerSqm: number;
  minRugPrice: number;
  hourlyRate: number;
  yarnGramsPerSqm: number;
  nasUsedTb: number;
  nasTotalTb: number;
  nasHost: string;
}

export interface BackupInfo {
  filename: string;
  sizeBytes: number;
  modifiedAt: string;
}

export type SyncMode = 'folder' | 'webdav' | 'local';

export interface ServerStatus {
  online: boolean;
  deviceName: string;
  syncMode: SyncMode;
  nasReachable: boolean;
  dbExists: boolean;
  dbSizeBytes: number;
  updatedAt: string | null;
  lastSyncedAt: string | null;
  revision: number;
  pendingChanges: boolean;
  uploadsCount: number;
  backupsCount: number;
  latestBackup: BackupInfo | null;
  webdavConfigured: boolean;
  disk: {
    usedGb: number;
    totalGb: number;
    usedPercent: number;
  } | null;
  nasDisk: {
    usedGb: number;
    totalGb: number;
    usedPercent: number;
  } | null;
}

export interface SyncResult {
  ok: boolean;
  mode: SyncMode;
  syncedAt: string;
  mergedRecords: number;
  imagesSynced: number;
  message: string;
  state?: WorkshopState;
}

export interface PatchHistoryEntry {
  id: string;
  version: string;
  title: string;
  description: string;
  releasedAt: string;
  installedAt: string;
  fileCount: number;
  totalBytes: number;
  action: 'install' | 'rollback' | 'reset';
}

export interface PatchStatus {
  baseVersion: string;
  activeVersion: string;
  isPatched: boolean;
  activePatch: PatchHistoryEntry | null;
  history: PatchHistoryEntry[];
  canRollback: boolean;
  rollbackTargetVersion: string | null;
  mode: 'production' | 'development';
}

export interface WorkshopState {
  projects: Project[];
  orders: Order[];
  patterns: Pattern[];
  inventory: InventoryItem[];
  logs: LogEntry[];
  notifications: AppNotification[];
  settings: WorkshopSettings;
  statsByYear: Record<number, MonthlyStat[]>;
}
