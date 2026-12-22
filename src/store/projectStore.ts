import { create } from 'zustand';
import { limitMove, settleProject } from '../model/bounds';
import { createElement, createId, createPage, createProject, deriveFrame, slugify } from '../model/factory';
import type { CanvasElement, Frame, Page, Project, ShapeKind, Viewport } from '../model/schema';

export type Tool = 'select' | ShapeKind;

const HISTORY_LIMIT = 100;
const COALESCE_WINDOW_MS = 1200;
const DUPLICATE_OFFSET = 24;

interface History {
  past: Project[];
  future: Project[];
  lastKey: string | null;
  lastAt: number;
}

interface EditorState {
  project: Project;
  activePageId: string;
  viewport: Viewport;
  tool: Tool;
  selectedIds: string[];
  dismissedSuggestions: string[];
  history: History;

  loadProject: (project: Project) => void;
  resetProject: () => void;
  // Applies a recipe to a cloned project. Edits sharing a coalesceKey within a short
  // window collapse into one undo step, so typing a word is not twenty undo steps.
  mutate: (recipe: (draft: Project) => void, coalesceKey?: string) => void;
  undo: () => void;
  redo: () => void;

  setViewport: (viewport: Viewport) => void;
  setTool: (tool: Tool) => void;
  setActivePage: (pageId: string) => void;
  select: (ids: string[], additive?: boolean) => void;
  dismissSuggestion: (elementId: string) => void;

  addElement: (shape: ShapeKind, frame: Frame) => void;
  updateElement: (id: string, recipe: (element: CanvasElement) => void, coalesceKey?: string) => void;
  moveElements: (ids: string[], dx: number, dy: number) => void;
  setFrame: (id: string, frame: Frame) => void;
  setVisibility: (id: string, viewport: Viewport, visible: boolean) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  reorder: (id: string, direction: 'forward' | 'backward') => void;

  // Rebuilds the mobile layout from desktop and keeps it following desktop edits.
  matchDesktop: () => void;

  addPage: (name: string) => void;
  deletePage: (pageId: string) => void;
}

export function findPage(project: Project, pageId: string): Page {
  const page = project.pages.find((candidate) => candidate.id === pageId) ?? project.pages[0];
  if (!page) throw new Error('Project has no pages');
  return page;
}

function uniquePath(project: Project, base: string): string {
  const taken = new Set(project.pages.map((page) => page.path));
  if (!taken.has(base)) return base;
  let index = 2;
  while (taken.has(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}

// Clicking one member of a group selects the whole group.
function expandGroups(page: Page, ids: string[]): string[] {
  const groupIds = new Set(page.elements.filter((el) => ids.includes(el.id) && el.groupId).map((el) => el.groupId));
  if (groupIds.size === 0) return ids;
  const expanded = new Set(ids);
  for (const el of page.elements) if (el.groupId && groupIds.has(el.groupId)) expanded.add(el.id);
  return [...expanded];
}

const emptyHistory = (): History => ({ past: [], future: [], lastKey: null, lastAt: 0 });

export const useEditor = create<EditorState>((set, get) => {
  const initial = createProject('Untitled project');

  const activePage = (draft: Project) => findPage(draft, get().activePageId);

  return {
    project: initial,
    activePageId: findPage(initial, '').id,
    viewport: 'desktop',
    tool: 'select',
    selectedIds: [],
    dismissedSuggestions: [],
    history: emptyHistory(),

    loadProject: (source) => {
      const project = structuredClone(source);
      settleProject(project);
      set({ project, activePageId: findPage(project, '').id, selectedIds: [], history: emptyHistory(), dismissedSuggestions: [] });
    },

    resetProject: () => get().loadProject(createProject('Untitled project')),

    mutate: (recipe, coalesceKey) => {
      const { project, history } = get();
      const draft = structuredClone(project);
      recipe(draft);
      // Every edit passes here, so no tool can leave an element outside the site.
      settleProject(draft);
      draft.updatedAt = new Date().toISOString();
      const now = Date.now();
      const coalesce = coalesceKey !== undefined && coalesceKey === history.lastKey && now - history.lastAt < COALESCE_WINDOW_MS;
      set({
        project: draft,
        history: {
          past: coalesce ? history.past : [...history.past, project].slice(-HISTORY_LIMIT),
          future: [],
          lastKey: coalesceKey ?? null,
          lastAt: now,
        },
      });
    },

    undo: () => {
      const { project, history, activePageId } = get();
      const previous = history.past.at(-1);
      if (!previous) return;
      set({
        project: previous,
        activePageId: findPage(previous, activePageId).id,
        selectedIds: [],
        history: { past: history.past.slice(0, -1), future: [project, ...history.future], lastKey: null, lastAt: 0 },
      });
    },

    redo: () => {
      const { project, history, activePageId } = get();
      const next = history.future[0];
      if (!next) return;
      set({
        project: next,
        activePageId: findPage(next, activePageId).id,
        selectedIds: [],
        history: { past: [...history.past, project], future: history.future.slice(1), lastKey: null, lastAt: 0 },
      });
    },

    setViewport: (viewport) => set({ viewport }),
    setTool: (tool) => set({ tool }),
    setActivePage: (pageId) => set({ activePageId: pageId, selectedIds: [] }),

    select: (ids, additive = false) => {
      const page = findPage(get().project, get().activePageId);
      const base = additive ? [...new Set([...get().selectedIds, ...ids])] : ids;
      set({ selectedIds: expandGroups(page, base) });
    },

    dismissSuggestion: (elementId) => set({ dismissedSuggestions: [...get().dismissedSuggestions, elementId] }),

    addElement: (shape, frame) => {
      const { viewport, project } = get();
      const element = createElement(shape, frame, viewport, project.tokens);
      get().mutate((draft) => {
        const page = activePage(draft);
        if (viewport === 'mobile') page.mobileLayout = 'custom';
        page.elements.push(element);
      });
      set({ selectedIds: [element.id], tool: 'select' });
    },

    updateElement: (id, recipe, coalesceKey) =>
      get().mutate((draft) => {
        const element = activePage(draft).elements.find((el) => el.id === id);
        if (element) recipe(element);
      }, coalesceKey),

    moveElements: (ids, dx, dy) => {
      const { viewport } = get();
      get().mutate((draft) => {
        const page = activePage(draft);
        if (viewport === 'mobile') page.mobileLayout = 'custom';
        const frames = page.elements.flatMap((element) => (ids.includes(element.id) ? [element.frames[viewport]] : [])).filter((frame) => frame !== null);
        const move = limitMove(frames, dx, dy, viewport);
        for (const frame of frames) {
          frame.x = Math.round(frame.x + move.dx);
          frame.y = Math.round(frame.y + move.dy);
        }
      });
    },

    setFrame: (id, frame) => {
      const { viewport } = get();
      get().mutate((draft) => {
        const page = activePage(draft);
        const element = page.elements.find((candidate) => candidate.id === id);
        if (!element) return;
        if (viewport === 'mobile') page.mobileLayout = 'custom';
        element.frames[viewport] = frame;
      });
    },

    setVisibility: (id, viewport, visible) =>
      get().updateElement(id, (element) => {
        if (visible === Boolean(element.frames[viewport])) return;
        if (!visible) {
          element.frames[viewport] = null;
          return;
        }
        const otherViewport: Viewport = viewport === 'desktop' ? 'mobile' : 'desktop';
        const source = element.frames[otherViewport];
        element.frames[viewport] = source ? deriveFrame(source, otherViewport, viewport) : { x: 16, y: 16, width: 200, height: 80 };
      }),

    deleteSelected: () => {
      const { selectedIds } = get();
      if (selectedIds.length === 0) return;
      get().mutate((draft) => {
        const page = activePage(draft);
        page.elements = page.elements.filter((el) => !selectedIds.includes(el.id));
      });
      set({ selectedIds: [] });
    },

    duplicateSelected: () => {
      const { selectedIds } = get();
      if (selectedIds.length === 0) return;
      const copies: string[] = [];
      get().mutate((draft) => {
        const page = activePage(draft);
        const groupMap = new Map<string, string>();
        for (const original of page.elements.filter((el) => selectedIds.includes(el.id))) {
          const copy = structuredClone(original);
          copy.id = createId();
          if (copy.groupId) {
            if (!groupMap.has(copy.groupId)) groupMap.set(copy.groupId, createId());
            copy.groupId = groupMap.get(copy.groupId) ?? null;
          }
          for (const frame of [copy.frames.desktop, copy.frames.mobile]) {
            if (frame) {
              frame.x += DUPLICATE_OFFSET;
              frame.y += DUPLICATE_OFFSET;
            }
          }
          page.elements.push(copy);
          copies.push(copy.id);
        }
      });
      set({ selectedIds: copies });
    },

    groupSelected: () => {
      const { selectedIds } = get();
      if (selectedIds.length < 2) return;
      const groupId = createId();
      get().mutate((draft) => {
        for (const el of activePage(draft).elements) if (selectedIds.includes(el.id)) el.groupId = groupId;
      });
    },

    ungroupSelected: () => {
      const { selectedIds } = get();
      get().mutate((draft) => {
        for (const el of activePage(draft).elements) if (selectedIds.includes(el.id)) el.groupId = null;
      });
    },

    reorder: (id, direction) =>
      get().mutate((draft) => {
        const elements = activePage(draft).elements;
        const index = elements.findIndex((el) => el.id === id);
        const target = direction === 'forward' ? index + 1 : index - 1;
        if (index < 0 || target < 0 || target >= elements.length) return;
        const [moved] = elements.splice(index, 1);
        if (moved) elements.splice(target, 0, moved);
      }),

    matchDesktop: () =>
      get().mutate((draft) => {
        activePage(draft).mobileLayout = 'auto';
      }),

    addPage: (name) => {
      const page = createPage(name, '/');
      get().mutate((draft) => {
        page.path = uniquePath(draft, slugify(name));
        draft.pages.push(page);
      });
      set({ activePageId: page.id, selectedIds: [] });
    },

    deletePage: (pageId) => {
      if (get().project.pages.length <= 1) return;
      get().mutate((draft) => {
        draft.pages = draft.pages.filter((page) => page.id !== pageId);
        for (const page of draft.pages) {
          for (const el of page.elements) if (el.behavior.click.targetPageId === pageId) el.behavior.click.targetPageId = null;
        }
      });
      const { project, activePageId } = get();
      if (activePageId === pageId) set({ activePageId: findPage(project, '').id, selectedIds: [] });
    },
  };
});

export function useActivePage(): Page {
  return useEditor((state) => findPage(state.project, state.activePageId));
}
