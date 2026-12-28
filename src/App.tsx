import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type {
  AppNotification,
  InventoryItem,
  LogEntry,
  NavSection,
  Order,
  OrderStatus,
  Pattern,
  Project,
  ProjectStatus,
  RugShape,
  ServerStatus,
  SyncResult,
  WorkshopSettings,
  WorkshopState,
} from './types/workshop';
import { SEED_STATE } from './data/seedData';
import { nextOrderId, nextProjectId } from './utils/format';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { OrdersView } from './components/OrdersView';
import { ProjectsView } from './components/ProjectsView';
import { PatternsView } from './components/PatternsView';
import { ProjectionView } from './components/ProjectionView';
import { RugSizerView } from './components/RugSizerView';
import { StatsView } from './components/StatsView';
import { InventoryView } from './components/InventoryView';
import { LogView } from './components/LogView';
import { SettingsView } from './components/SettingsView';
import {
  CommandPalette,
  NewOrderModal,
  NewProjectModal,
  ProjectDetailDrawer,
} from './components/Modals';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_KEY = 'rugs_by_balazs_state_v1';

const PAGE_TITLES: Record<NavSection, string> = {
  overview: 'Áttekintés — Rugs by Balázs',
  orders: 'Rendelések — Rugs by Balázs',
  projects: 'Projektek — Rugs by Balázs',
  patterns: 'Minták — Rugs by Balázs',
  projection: 'Kivetítés — Rugs by Balázs',
  sizer: 'Szőnyegmérő — Rugs by Balázs',
  stats: 'Statisztikák — Rugs by Balázs',
  inventory: 'Anyagkészlet — Rugs by Balázs',
  log: 'Napló — Rugs by Balázs',
  settings: 'Beállítások — Rugs by Balázs',
};

function loadInitialState(): WorkshopState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_STATE;
    const parsed = JSON.parse(raw) as WorkshopState;
    if (parsed && Array.isArray(parsed.projects) && parsed.settings) {
      return parsed;
    }
  } catch {
    // Fallback to seed data
  }
  return SEED_STATE;
}

export default function App() {
  const [state, setState] = useState<WorkshopState>(loadInitialState);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projectionPatternId, setProjectionPatternId] = useState<string>(
    SEED_STATE.patterns[0].id
  );
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectPatternId, setNewProjectPatternId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const hydratedFromServerRef = useRef(false);
  const pendingDeletedIdsRef = useRef<string[]>([]);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const refreshServerStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = (await res.json()) as ServerStatus;
        setServerStatus(data);
        if (data.updatedAt) setLastSavedAt(data.updatedAt);
      }
    } catch {
      setServerStatus((prev) => (prev ? { ...prev, online: false } : null));
    }
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Initial load from NAS/Express database (seeds server disk on first run)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/state');
        if (!res.ok) {
          hydratedFromServerRef.current = true;
          return;
        }
        const data = (await res.json()) as { state: WorkshopState | null; updatedAt: string | null };
        if (!active) return;
        if (data.state && Array.isArray(data.state.projects) && data.state.settings) {
          setState(data.state);
          if (data.updatedAt) setLastSavedAt(data.updatedAt);
        } else {
          // First run on fresh NAS volume: persist initial workshop state
          const seedRes = await fetch('/api/state', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ state: loadInitialState() }),
          });
          if (seedRes.ok) {
            const saved = (await seedRes.json()) as { updatedAt?: string };
            if (saved.updatedAt) setLastSavedAt(saved.updatedAt);
          }
        }
      } catch {
        // Offline / static preview fallback stays on localStorage
      } finally {
        hydratedFromServerRef.current = true;
        refreshServerStatus();
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshServerStatus]);

  // Persist to localStorage cache + debounced atomic save to server/NAS disk
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Quota or disabled storage ignored gracefully
    }
    if (!hydratedFromServerRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      const deletedIds = [...pendingDeletedIdsRef.current];
      pendingDeletedIdsRef.current = [];
      try {
        const res = await fetch('/api/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state, deletedIds }),
        });
        if (res.ok) {
          const data = (await res.json()) as { updatedAt?: string };
          if (data.updatedAt) setLastSavedAt(data.updatedAt);
          refreshServerStatus();
        } else {
          pendingDeletedIdsRef.current.push(...deletedIds);
        }
      } catch {
        pendingDeletedIdsRef.current.push(...deletedIds);
      }
    }, 350);
  }, [state, refreshServerStatus]);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.settings.theme === 'dark');
  }, [state.settings.theme]);

  // Sync document title
  useEffect(() => {
    document.title = PAGE_TITLES[activeSection];
  }, [activeSection]);

  // Global Cmd/Ctrl + K and Escape shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setSelectedProjectId(null);
        setNewOrderOpen(false);
        setNewProjectOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const appendLog = useCallback(
    (category: LogEntry['category'], message: string, refId?: string) => {
      const entry: LogEntry = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        timestamp: new Date().toISOString(),
        category,
        message,
        refId,
      };
      setState((prev) => ({
        ...prev,
        logs: [entry, ...prev.logs].slice(0, 120),
      }));
    },
    []
  );

  const selectedProject = state.projects.find((p) => p.id === selectedProjectId) ?? null;
  const activeOrdersBadgeCount = state.projects.filter((p) => p.status !== 'done').length;

  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  };

  const handleUpdateSettings = (patch: Partial<WorkshopSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleUpdateProject = (projectId: string, patch: Partial<Project>) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? { ...p, ...patch } : p)),
    }));
    if (patch.status) {
      appendLog('projekt', `${projectId} státusza frissítve.`, projectId);
      showToast(`${projectId} frissítve`);
    }
  };

  const handleUpdateProjectStatus = (projectId: string, status: ProjectStatus) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const progress =
          status === 'done' ? 100 : status === 'new' ? 0 : p.progress === 100 ? 60 : p.progress;
        return { ...p, status, progress };
      }),
    }));
    appendLog('projekt', `${projectId} státusza módosítva.`, projectId);
    showToast(`${projectId} státusza mentve`);
  };

  const handleDeleteProject = (projectId: string) => {
    pendingDeletedIdsRef.current.push(projectId);
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== projectId),
    }));
    setSelectedProjectId(null);
    appendLog('projekt', `${projectId} projekt törölve.`, projectId);
    showToast(`${projectId} törölve`);
  };

  const handleAddProject = (data: Omit<Project, 'id' | 'createdAt' | 'featured'>) => {
    const id = nextProjectId(state.projects.map((p) => p.id));
    const created: Project = {
      ...data,
      id,
      createdAt: new Date().toISOString().slice(0, 10),
      featured: true,
    };
    setState((prev) => ({
      ...prev,
      projects: [created, ...prev.projects],
    }));
    appendLog('projekt', `Új projekt létrehozva: ${id} ${created.title}.`, id);
    showToast(`Új projekt létrehozva (${id})`);
    setSelectedProjectId(id);
  };

  const handleAddOrder = (data: Omit<Order, 'id' | 'createdAt' | 'status'>) => {
    const id = nextOrderId(state.orders.map((o) => o.id));
    const created: Order = {
      ...data,
      id,
      status: 'pending',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      orders: [created, ...prev.orders],
      notifications: [
        {
          id: `not-${Date.now()}`,
          title: 'Új rendelés rögzítve',
          description: `${created.customer} — ${created.patternName}`,
          timeAgo: 'Most',
          read: false,
          targetSection: 'orders',
        },
        ...prev.notifications,
      ],
    }));
    appendLog('rendelés', `Új rendelés rögzítve: ${id} (${created.customer}).`, id);
    showToast(`Új rendelés mentve (${id})`);
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
    appendLog('rendelés', `${orderId} státusza frissítve.`, orderId);
    showToast(`${orderId} státusza frissítve`);
  };

  const handleConvertOrderToProject = (order: Order) => {
    const newId = nextProjectId(state.projects.map((p) => p.id));
    const matchedPattern =
      state.patterns.find((p) =>
        order.patternName.toLowerCase().includes(p.name.toLowerCase().split(' ')[0])
      ) ?? state.patterns[0];

    const project: Project = {
      id: newId,
      title: `${order.patternName} – egyedi`,
      customer: order.customer,
      customerEmail: order.contact.includes('@') ? order.contact : undefined,
      patternId: matchedPattern.id,
      imageUrl: matchedPattern.imageUrl,
      svgPreset: matchedPattern.svgPreset,
      status: 'new',
      widthCm: order.widthCm,
      heightCm: order.heightCm,
      shape: order.shape,
      progress: 0,
      priceFt: order.priceFt,
      deadline: order.deadline,
      createdAt: new Date().toISOString().slice(0, 10),
      notes: order.notes,
      yarnColors: matchedPattern.colors,
      featured: true,
    };

    setState((prev) => ({
      ...prev,
      projects: [project, ...prev.projects],
      orders: prev.orders.map((o) =>
        o.id === order.id ? { ...o, status: 'approved', projectId: newId } : o
      ),
    }));
    appendLog('projekt', `${order.id} rendelésből új projekt indult: ${newId}.`, newId);
    showToast(`Projekt elindítva: ${newId}`);
    setActiveSection('projects');
    setSelectedProjectId(newId);
  };

  const handleDeleteOrder = (orderId: string) => {
    pendingDeletedIdsRef.current.push(orderId);
    setState((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== orderId),
    }));
    appendLog('rendelés', `${orderId} rendelés törölve.`, orderId);
    showToast(`${orderId} törölve`);
  };

  const handleCreateOrderFromSizer = (data: {
    widthCm: number;
    heightCm: number;
    shape: RugShape;
    priceFt: number;
    notes: string;
  }) => {
    const id = nextOrderId(state.orders.map((o) => o.id));
    const order: Order = {
      id,
      customer: 'Új érdeklődő',
      contact: 'egyeztetés alatt',
      patternName: 'Egyedi méretes terv',
      widthCm: data.widthCm,
      heightCm: data.heightCm,
      shape: data.shape,
      priceFt: data.priceFt,
      status: 'quoted',
      createdAt: new Date().toISOString().slice(0, 10),
      deadline: '2027-01-25',
      notes: data.notes,
    };
    setState((prev) => ({
      ...prev,
      orders: [order, ...prev.orders],
    }));
    appendLog('rendelés', `Szőnyegmérőből mentett árajánlat: ${id}.`, id);
    showToast(`Árajánlat elmentve a rendelésekhez (${id})`);
    setActiveSection('orders');
  };

  const handleAdjustInventory = (id: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item) => {
        if (item.id !== id) return item;
        const nextQty = Math.max(0, +(item.quantity + delta).toFixed(1));
        return { ...item, quantity: nextQty };
      }),
    }));
  };

  const handleAddInventoryItem = (item: Omit<InventoryItem, 'id'>) => {
    const created: InventoryItem = { ...item, id: `inv-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      inventory: [created, ...prev.inventory],
    }));
    appendLog('készlet', `Új alapanyag rögzítve: ${created.name} (${created.quantity} ${created.unit}).`, created.sku);
    showToast(`${created.name} hozzáadva`);
  };

  const handleAddCustomPattern = (pattern: Pattern) => {
    setState((prev) => ({
      ...prev,
      patterns: [pattern, ...prev.patterns],
    }));
    appendLog('kivetítés', `Új egyedi minta feltöltve: ${pattern.name}.`, pattern.id);
    showToast(`${pattern.name} hozzáadva a mintákhoz`);
  };

  const handleMarkAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const handleClickNotification = (n: AppNotification) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((item) =>
        item.id === n.id ? { ...item, read: true } : item
      ),
    }));
    setActiveSection(n.targetSection);
    if (n.targetId) {
      setSelectedProjectId(n.targetId);
    }
  };

  const handleProjectPattern = (patternId: string) => {
    setProjectionPatternId(patternId);
    setSelectedProjectId(null);
    setActiveSection('projection');
  };

  const handleImportState = (nextState: WorkshopState) => {
    setState(nextState);
    showToast('Mentés sikeresen visszaállítva');
  };

  const handleResetDemoData = () => {
    setState(SEED_STATE);
    localStorage.removeItem(STORAGE_KEY);
    showToast('Alapértelmezett műhely adatok visszaállítva');
  };

  const handleTriggerBackup = async () => {
    setBackingUp(true);
    try {
      const res = await fetch('/api/backup', { method: 'POST' });
      if (!res.ok) throw new Error('backup failed');
      const data = (await res.json()) as {
        filename: string;
        nasSaved?: boolean;
      };
      await refreshServerStatus();
      appendLog('rendszer', `Kézi biztonsági mentés elkészült: ${data.filename}.`);
      showToast(data.nasSaved ? 'Mentés kész (helyben + NAS-on)' : `Helyi mentés kész: ${data.filename}`);
    } catch {
      showToast('Nem sikerült a biztonsági mentés');
    } finally {
      setBackingUp(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      const data = (await res.json()) as SyncResult;
      if (data.state && Array.isArray(data.state.projects)) {
        setState(data.state);
      }
      await refreshServerStatus();
      showToast(data.message || (data.ok ? 'Szinkronizáció kész' : 'NAS nem elérhető'));
    } catch {
      showToast('A szinkronizáció jelenleg nem elérhető');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-surface text-on-surface relative overflow-x-hidden">
      {/* Ambient bottom-right organic rug contour accent (faithful to Stitch design) */}
      <svg
        className="pointer-events-none fixed bottom-0 right-0 w-72 h-56 opacity-90 z-0"
        viewBox="0 0 320 240"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M120 240C138 190 175 186 212 162C246 140 264 90 320 76V240H120Z"
          fill="var(--contour-1)"
          fillOpacity={state.settings.theme === 'dark' ? '0.92' : '0.55'}
        />
        <path
          d="M195 240C215 206 250 198 282 174C302 158 310 138 320 128V240H195Z"
          fill="var(--contour-2)"
          fillOpacity={state.settings.theme === 'dark' ? '0.45' : '0.35'}
        />
      </svg>

      {/* Persistent Left Sidebar */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        activeOrdersCount={activeOrdersBadgeCount}
        settings={state.settings}
        serverStatus={serverStatus}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <Header
          settings={state.settings}
          notifications={state.notifications}
          searchQuery={headerSearch}
          onSearchChange={setHeaderSearch}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onToggleTheme={handleToggleTheme}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          onClickNotification={handleClickNotification}
          onNavigate={setActiveSection}
        />

        <main className="flex-1 p-4 sm:p-7">
          {activeSection === 'overview' && (
            <OverviewView
              projects={state.projects}
              statsByYear={state.statsByYear}
              onSelectProject={(p) => setSelectedProjectId(p.id)}
              onNavigate={setActiveSection}
              onOpenNewOrder={() => setNewOrderOpen(true)}
              onOpenNewProject={() => {
                setNewProjectPatternId(null);
                setNewProjectOpen(true);
              }}
            />
          )}

          {activeSection === 'orders' && (
            <OrdersView
              orders={state.orders}
              onOpenNewOrder={() => setNewOrderOpen(true)}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onConvertOrderToProject={handleConvertOrderToProject}
              onDeleteOrder={handleDeleteOrder}
            />
          )}

          {activeSection === 'projects' && (
            <ProjectsView
              projects={state.projects}
              onSelectProject={(p) => setSelectedProjectId(p.id)}
              onUpdateProjectStatus={handleUpdateProjectStatus}
              onOpenNewProject={() => {
                setNewProjectPatternId(null);
                setNewProjectOpen(true);
              }}
            />
          )}

          {activeSection === 'patterns' && (
            <PatternsView
              patterns={state.patterns}
              onProjectPattern={handleProjectPattern}
              onStartProjectFromPattern={(pat) => {
                setNewProjectPatternId(pat.id);
                setNewProjectOpen(true);
              }}
              onAddCustomPattern={handleAddCustomPattern}
            />
          )}

          {activeSection === 'projection' && (
            <ProjectionView
              patterns={state.patterns}
              selectedPatternId={projectionPatternId}
              onSelectPatternId={setProjectionPatternId}
              onLogProjection={(name, frame) => {
                appendLog('kivetítés', `${name} minta kivetítve ${frame} keretre.`);
              }}
            />
          )}

          {activeSection === 'sizer' && (
            <RugSizerView
              settings={state.settings}
              onCreateOrderFromSizer={handleCreateOrderFromSizer}
            />
          )}

          {activeSection === 'stats' && (
            <StatsView
              statsByYear={state.statsByYear}
              projects={state.projects}
              patterns={state.patterns}
            />
          )}

          {activeSection === 'inventory' && (
            <InventoryView
              items={state.inventory}
              onAdjustQuantity={handleAdjustInventory}
              onAddItem={handleAddInventoryItem}
            />
          )}

          {activeSection === 'log' && <LogView logs={state.logs} />}

          {activeSection === 'settings' && (
            <SettingsView
              settings={state.settings}
              fullState={state}
              serverStatus={serverStatus}
              lastSavedAt={lastSavedAt}
              backingUp={backingUp}
              syncing={syncing}
              onSyncNow={handleSyncNow}
              onTriggerBackup={handleTriggerBackup}
              onUpdateSettings={handleUpdateSettings}
              onImportState={handleImportState}
              onResetDemoData={handleResetDemoData}
            />
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <ProjectDetailDrawer
        project={selectedProject}
        onClose={() => setSelectedProjectId(null)}
        onUpdate={handleUpdateProject}
        onDelete={handleDeleteProject}
        onProjectToCanvas={handleProjectPattern}
      />

      <NewOrderModal
        open={newOrderOpen}
        patterns={state.patterns}
        settings={state.settings}
        onClose={() => setNewOrderOpen(false)}
        onSubmit={handleAddOrder}
      />

      <NewProjectModal
        open={newProjectOpen}
        patterns={state.patterns}
        settings={state.settings}
        defaultPatternId={newProjectPatternId}
        onClose={() => setNewProjectOpen(false)}
        onSubmit={handleAddProject}
      />

      <CommandPalette
        open={paletteOpen}
        initialQuery={headerSearch}
        projects={state.projects}
        orders={state.orders}
        patterns={state.patterns}
        inventory={state.inventory}
        onClose={() => {
          setPaletteOpen(false);
          setHeaderSearch('');
        }}
        onNavigate={setActiveSection}
        onSelectProject={(p) => setSelectedProjectId(p.id)}
        onProjectPattern={handleProjectPattern}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[80] inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-inverse-surface text-inverse-on-surface text-sm font-medium shadow-2xl"
        >
          <CheckCircle2 className="w-4 h-4 text-accent-emerald shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
