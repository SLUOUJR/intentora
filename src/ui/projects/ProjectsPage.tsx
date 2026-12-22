import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../api/auth';
import { ApiError } from '../../api/http';
import { createRemoteProject, deleteRemoteProject, fetchProject, listProjects, type ProjectSummary } from '../../api/projects';
import { formatRelativeTime, useLocaleStore, useT } from '../../i18n';
import { createProject } from '../../model/factory';
import { createSampleProject } from '../../model/sample';
import type { Project } from '../../model/schema';
import { downloadText, parseProjectFile, projectFileName, serializeProject } from '../../persistence/projectFile';
import { navigate } from '../../router';
import { Button } from '../controls';
import { icons } from '../icons';
import { AccountMenu } from '../shell/AccountMenu';
import { Brand } from '../shell/Brand';
import { importLocalProject } from './localImport';
import { ProjectThumbnail } from './ProjectThumbnail';

const NOTICE_MS = 3600;

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; projects: ProjectSummary[] };

function ProjectMenu({ project, onDuplicate, onExport, onDelete }: { project: ProjectSummary; onDuplicate: () => void; onExport: () => void; onDelete: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setConfirming(false);
      }
    };
    window.addEventListener('pointerdown', onPointer);
    return () => window.removeEventListener('pointerdown', onPointer);
  }, [open]);

  const item = 'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-start text-sm hover:bg-ink-800';
  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={`${t('projects.actions')}: ${project.name}`}
        aria-expanded={open}
        className="grid size-8 place-items-center rounded-md text-ink-400 hover:bg-ink-800 hover:text-ink-100"
        data-testid="project-menu"
      >
        {icons.menu}
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-9 z-20 w-56 rounded-lg border border-ink-700 bg-ink-850 p-1.5 shadow-2xl shadow-black/60">
          {confirming ? (
            <div className="p-2">
              <p className="text-sm text-ink-200" dir="auto">
                {t('projects.deleteConfirm', { name: project.name })}
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" className="h-8 rounded-md px-3 text-sm text-ink-300 hover:bg-ink-800" onClick={() => setConfirming(false)}>
                  {t('topbar.cancel')}
                </button>
                <button type="button" className="h-8 rounded-md bg-red-600 px-3 text-sm font-medium text-white hover:bg-red-500" onClick={onDelete} data-testid="confirm-delete">
                  {t('projects.delete')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button type="button" role="menuitem" className={`${item} text-ink-200`} onClick={() => navigate({ name: 'editor', projectId: project.id })}>
                <span className="text-ink-400">{icons.pencil}</span>
                {t('projects.open')}
              </button>
              <button type="button" role="menuitem" className={`${item} text-ink-200`} onClick={() => { setOpen(false); onDuplicate(); }}>
                <span className="text-ink-400">{icons.duplicate}</span>
                {t('projects.duplicate')}
              </button>
              <button type="button" role="menuitem" className={`${item} text-ink-200`} onClick={() => { setOpen(false); onExport(); }}>
                <span className="text-ink-400">{icons.download}</span>
                {t('projects.export')}
              </button>
              <div className="my-1 h-px bg-ink-700" />
              <button type="button" role="menuitem" className={`${item} text-red-300`} onClick={() => setConfirming(true)} data-testid="delete-project">
                {icons.trash}
                {t('projects.delete')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function ProjectsPage() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const auth = useAuth((store) => store.state);
  const expire = useAuth((store) => store.expire);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const userId = auth.status === 'signedIn' ? auth.user.id : null;

  const fail = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.code === 'unauthorized') expire();
      else setNotice({ tone: 'error', text: t('projects.actionFailed') });
    },
    [expire, t],
  );

  const refresh = useCallback(async () => {
    try {
      setLoad({ status: 'ready', projects: await listProjects() });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'unauthorized') expire();
      else setLoad({ status: 'error' });
    }
  }, [expire]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void importLocalProject(userId)
      .then((imported) => {
        if (active && imported) setNotice({ tone: 'ok', text: t('projects.importedLocal') });
      })
      .catch((error: unknown) => console.error('Could not copy the browser project', error))
      .finally(() => {
        if (active) void refresh();
      });
    return () => {
      active = false;
    };
    // The local copy runs once per account; t only changes the notice wording.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, refresh]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const create = async (project: Project) => {
    setCreating(true);
    try {
      const created = await createRemoteProject(project);
      navigate({ name: 'editor', projectId: created.id });
    } catch (error) {
      fail(error);
      setCreating(false);
    }
  };

  const importFile = async (file: File) => {
    const result = parseProjectFile(await file.text());
    if (!result.ok) {
      setNotice({ tone: 'error', text: t(result.reason === 'tooLarge' ? 'topbar.importTooLarge' : 'topbar.importFailed') });
      return;
    }
    try {
      await createRemoteProject(result.project);
      setNotice({ tone: 'ok', text: t('topbar.imported') });
      await refresh();
    } catch (error) {
      fail(error);
    }
  };

  const duplicate = async (summary: ProjectSummary) => {
    try {
      const source = await fetchProject(summary.id);
      await createRemoteProject({ ...source, name: t('projects.copyName', { name: source.name }).slice(0, 200) });
      await refresh();
    } catch (error) {
      fail(error);
    }
  };

  const exportProject = async (summary: ProjectSummary) => {
    try {
      const project = await fetchProject(summary.id);
      downloadText(projectFileName(project), serializeProject(project), 'application/json');
    } catch (error) {
      fail(error);
    }
  };

  const remove = async (summary: ProjectSummary) => {
    try {
      await deleteRemoteProject(summary.id);
      await refresh();
    } catch (error) {
      fail(error);
    }
  };

  const visible = useMemo(() => {
    if (load.status !== 'ready') return [];
    const needle = query.trim().toLowerCase();
    return needle ? load.projects.filter((project) => `${project.name} ${project.description}`.toLowerCase().includes(needle)) : load.projects;
  }, [load, query]);

  return (
    <div className="flex h-full flex-col bg-ink-950">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-ink-800 bg-ink-900 px-4 sm:px-6">
        <Brand />
        <span className="text-ink-600" aria-hidden="true">/</span>
        <span className="text-sm text-ink-200">{t('projects.title')}</span>
        <div className="ms-auto flex items-center gap-2">
          <AccountMenu />
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex flex-wrap items-end gap-4">
            <div className="me-auto min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">{t('projects.title')}</h1>
              <p className="mt-1 max-w-xl text-sm text-ink-400">{t('projects.subtitle')}</p>
            </div>
            <div className="grid w-full grid-cols-2 items-center gap-2 sm:flex sm:w-auto">
              <label className="relative col-span-2 sm:w-64">
                <span className="sr-only">{t('projects.search')}</span>
                <span className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-ink-500">{icons.search}</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t('projects.search')}
                  className="h-9 w-full rounded-md border border-ink-700 bg-ink-900 ps-9 pe-3 text-sm placeholder:text-ink-500 hover:border-ink-600 focus:border-ink-400 focus:outline-none"
                  data-testid="project-search"
                  type="search"
                />
              </label>
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                {icons.upload}
                {t('topbar.import')}
              </Button>
              <Button variant="primary" onClick={() => void create(createProject(t('projects.untitled')))} disabled={creating} testId="new-project">
                {icons.plus}
                {t('projects.new')}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                tabIndex={-1}
                data-testid="import-input"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void importFile(file);
                }}
              />
            </div>
          </div>

          {load.status === 'loading' && (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-64 animate-pulse rounded-xl border border-ink-800 bg-ink-900" />
              ))}
            </div>
          )}

          {load.status === 'error' && (
            <div className="mt-8 rounded-xl border border-ink-800 bg-ink-900 p-8 text-center">
              <p className="text-sm text-ink-300">{t('projects.loadFailed')}</p>
              <div className="mt-4 flex justify-center">
                <Button variant="outline" onClick={() => void refresh()}>
                  {t('auth.retry')}
                </Button>
              </div>
            </div>
          )}

          {load.status === 'ready' && load.projects.length === 0 && (
            <div className="mt-8 grid gap-4 sm:grid-cols-2" data-testid="projects-empty">
              <button type="button" disabled={creating} onClick={() => void create(createProject(t('projects.untitled')))} className="group flex flex-col items-start gap-3 rounded-xl border border-dashed border-ink-700 bg-ink-900/40 p-6 text-start transition-colors hover:border-ink-500 hover:bg-ink-900">
                <span className="grid size-10 place-items-center rounded-lg border border-ink-700 bg-ink-850 text-ink-200">{icons.plus}</span>
                <span className="text-base font-semibold">{t('projects.newBlank')}</span>
                <span className="text-sm text-ink-400">{t('projects.newBlankBody')}</span>
              </button>
              <button type="button" disabled={creating} onClick={() => void create(createSampleProject())} className="group flex flex-col items-start gap-3 rounded-xl border border-ink-700 bg-ink-900 p-6 text-start transition-colors hover:border-ink-500" data-testid="new-sample">
                <span className="grid size-10 place-items-center rounded-lg border border-signal/40 bg-signal/10 text-signal">{icons.sparkle}</span>
                <span className="text-base font-semibold">{t('projects.newSample')}</span>
                <span className="text-sm text-ink-400">{t('projects.newSampleBody')}</span>
              </button>
            </div>
          )}

          {load.status === 'ready' && load.projects.length > 0 && (
            <>
              {visible.length === 0 ? (
                <p className="mt-10 text-center text-sm text-ink-400">{t('projects.noMatch', { query: query.trim() })}</p>
              ) : (
                <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="project-list">
                  {visible.map((project) => (
                    <li key={project.id} className="group relative flex flex-col rounded-xl border border-ink-800 bg-ink-900 transition-colors hover:border-ink-600">
                      <a
                        href={`/p/${project.id}`}
                        onClick={(event) => {
                          event.preventDefault();
                          navigate({ name: 'editor', projectId: project.id });
                        }}
                        className="block aspect-[16/9] overflow-hidden rounded-t-[11px] border-b border-ink-800 bg-ink-950"
                        aria-label={project.name}
                        data-testid="project-card"
                      >
                        <span className="block h-full w-full p-3 transition-transform duration-300 group-hover:scale-[1.02]">
                          <span className="block h-full w-full overflow-hidden rounded-md ring-1 ring-ink-800">
                            <ProjectThumbnail thumbnail={project.thumbnail} />
                          </span>
                        </span>
                      </a>
                      <div className="flex items-start gap-2 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            <bdi>{project.name}</bdi>
                          </p>
                          <p className="mt-0.5 truncate text-xs text-ink-400">
                            {t('projects.meta', { pages: project.pageCount, elements: project.elementCount })} · {formatRelativeTime(locale, new Date(project.updatedAt))}
                          </p>
                        </div>
                        <ProjectMenu project={project} onDuplicate={() => void duplicate(project)} onExport={() => void exportProject(project)} onDelete={() => void remove(project)} />
                      </div>
                    </li>
                  ))}
                  <li>
                    <button type="button" disabled={creating} onClick={() => void create(createSampleProject())} className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ink-800 text-sm text-ink-400 transition-colors hover:border-ink-600 hover:text-ink-200" data-testid="new-sample">
                      {icons.sparkle}
                      {t('projects.newSample')}
                    </button>
                  </li>
                </ul>
              )}
            </>
          )}
        </div>
      </main>

      {notice && (
        <p
          role="status"
          className={`fixed start-1/2 bottom-6 z-40 -translate-x-1/2 rounded-lg border px-3 py-2 text-sm shadow-xl rtl:translate-x-1/2 ${
            notice.tone === 'ok' ? 'border-emerald-700 bg-emerald-950 text-emerald-200' : 'border-red-800 bg-red-950 text-red-200'
          }`}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}
