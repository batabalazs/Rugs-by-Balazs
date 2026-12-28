import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import type { Project, ProjectStatus } from '../types/workshop';
import {
  formatDimensionsM,
  formatFt,
  STATUS_META,
} from '../utils/format';
import { RugImage } from './RugImage';

interface ProjectsViewProps {
  projects: Project[];
  onSelectProject: (project: Project) => void;
  onUpdateProjectStatus: (projectId: string, status: ProjectStatus) => void;
  onOpenNewProject: () => void;
}

const COLUMNS: ProjectStatus[] = ['new', 'design', 'in_progress', 'done'];

export function ProjectsView({
  projects,
  onSelectProject,
  onUpdateProjectStatus,
  onOpenNewProject,
}: ProjectsViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.customer.toLowerCase().includes(q)
      );
    });
  }, [projects, statusFilter, query]);

  return (
    <div className="flex flex-col gap-5 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-tight font-bold text-on-surface">
            Projektek
          </h1>
          <p className="text-sm text-on-surface-variant">
            {projects.filter((p) => p.status !== 'done').length} aktív munka ·{' '}
            {projects.filter((p) => p.status === 'done').length} elkészült szőnyeg
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-purple text-surface-lowest font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Új projekt
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-low border border-outline-variant/40 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              statusFilter === 'all'
                ? 'bg-accent-sky-soft text-primary border border-accent-sky/30'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-transparent'
            }`}
          >
            Mind ({projects.length})
          </button>
          {COLUMNS.map((st) => {
            const count = projects.filter((p) => p.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? `${STATUS_META[st].bgClass} ${STATUS_META[st].textClass} border ${STATUS_META[st].borderClass}`
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-transparent'
                }`}
              >
                {STATUS_META[st].label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-low border border-outline-variant/40 flex-1 sm:w-56 focus-within:border-primary transition-colors">
            <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Keresés projektre..."
              className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-surface-low border border-outline-variant/40 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-label="Tábla nézet"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-accent-sky-soft text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Lista nézet"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-accent-sky-soft text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {(statusFilter === 'all' ? COLUMNS : [statusFilter]).map((colStatus) => {
            const meta = STATUS_META[colStatus];
            const items = filtered.filter((p) => p.status === colStatus);
            return (
              <div
                key={colStatus}
                className="flex flex-col gap-3 rounded-2xl bg-surface-low/60 border border-outline-variant/30 p-3"
              >
                <div className="flex items-center justify-between px-1">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                  >
                    {meta.label}
                  </span>
                  <span className="text-xs font-medium text-on-surface-variant tabular-nums">
                    {items.length}
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  {items.length === 0 ? (
                    <p className="text-xs text-on-surface-variant text-center py-6 px-2">
                      Nincs projekt ebben a fázisban.
                    </p>
                  ) : (
                    items.map((project) => (
                      <article
                        key={project.id}
                        className="bg-surface-low border border-outline-variant/40 rounded-xl p-3 flex flex-col gap-3 hover:border-primary/50 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProject(project)}
                          className="w-full text-left flex items-start gap-3 cursor-pointer"
                        >
                          <RugImage
                            src={project.imageUrl}
                            svgPreset={project.svgPreset}
                            colors={project.yarnColors}
                            alt={project.title}
                            className="w-12 h-12 rounded-lg object-cover border border-outline-variant/40 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-mono text-xs font-semibold text-primary">{project.id}</p>
                            <p className="text-sm font-semibold text-on-surface truncate">
                              {project.title}
                            </p>
                            <p className="text-xs text-on-surface-variant truncate">{project.customer}</p>
                          </div>
                        </button>

                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-on-surface-variant tabular-nums">
                              {formatDimensionsM(project.widthCm, project.heightCm)}
                            </span>
                            <span className="font-medium text-on-surface tabular-nums">
                              {project.progress}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-surface-high overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                              style={{ width: `${project.progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-outline-variant/25">
                          <span className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant tabular-nums">
                            <Calendar className="w-3 h-3" />
                            {project.deadline}
                          </span>
                          <select
                            aria-label={`Státusz váltása: ${project.id}`}
                            value={project.status}
                            onChange={(e) =>
                              onUpdateProjectStatus(project.id, e.target.value as ProjectStatus)
                            }
                            className="text-[11px] bg-surface-container text-on-surface rounded-md px-1.5 py-0.5 border border-outline-variant/30 cursor-pointer focus:outline-none"
                          >
                            {COLUMNS.map((st) => (
                              <option key={st} value={st} className="bg-surface-low text-on-surface">
                                {STATUS_META[st].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-surface-low border border-outline-variant/40 rounded-2xl overflow-hidden divide-y divide-outline-variant/25">
          {filtered.map((project) => {
            const meta = STATUS_META[project.status];
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => onSelectProject(project)}
                className="w-full text-left px-4 py-3 flex items-center justify-between gap-4 hover:bg-surface-container/60 transition-colors cursor-pointer"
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
                    <p className="font-mono text-sm font-semibold text-on-surface">
                      {project.id} <span className="font-body font-medium text-on-surface-variant">· {project.customer}</span>
                    </p>
                    <p className="text-xs text-on-surface-variant truncate">{project.title}</p>
                  </div>
                </div>

                <span
                  className={`hidden sm:inline-flex items-center px-3 py-1 rounded-full border text-xs font-medium shrink-0 ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                >
                  {meta.label}
                </span>

                <span className="hidden md:inline text-xs tabular-nums text-on-surface shrink-0">
                  {formatDimensionsM(project.widthCm, project.heightCm)}
                </span>

                <span className="hidden lg:inline text-xs font-semibold tabular-nums text-on-surface shrink-0 w-24 text-right">
                  {formatFt(project.priceFt)}
                </span>

                <div className="flex items-center gap-2 w-24 shrink-0">
                  <div className="flex-1 flex flex-col gap-1">
                    <span className="text-xs font-medium text-on-surface tabular-nums">
                      {project.progress}%
                    </span>
                    <div className="w-full h-1.5 rounded-full bg-surface-high overflow-hidden">
                      <div
                        className={`h-full rounded-full ${meta.barClass}`}
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-on-surface-variant" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
