import { create } from 'zustand';
import { alignFrames, distributeFrames, type Alignment, type Axis } from '../model/arrange';
import { limitMove, settleProject } from '../model/bounds';
import { createElement, createId, createPage, createProject, deriveFrame, slugify } from '../model/factory';
import { boundsOf } from '../model/guides';
import { MAX_INK_PER_SKETCH, VIEWPORT_WIDTH, type CanvasElement, type Frame, type Ink, type Page, type Project, type ShapeKind, type Viewport } from '../model/schema';

// A circle is a rectangle with fully rounded corners, so it keeps every rectangle feature.
export type DrawTool = ShapeKind | 'circle';
// These work on the drawing over the page, never on its elements.
export type InkTool = 'pen' | 'note' | 'eraser';
export type Tool = 'select' | DrawTool | InkTool;

export function isInkTool(tool: Tool): tool is InkTool {
  return tool === 'pen' || tool === 'note' || tool === 'eraser';
}

const HISTORY_LIMIT = 100;
const COALESCE_WINDOW_MS = 1200;
const DUPLICATE_OFFSET = 24;
export const CIRCLE_RADIUS = 1000;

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
  clipboard: { pageId: string; elements: CanvasElement[] } | null;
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
  // Picks one member of a group without the rest of it.
  selectOnly: (id: string) => void;
  dismissSuggestion: (elementId: string) => void;

  addElement: (tool: DrawTool, frame: Frame) => void;
  updateElement: (id: string, recipe: (element: CanvasElement) => void, coalesceKey?: string) => void;
  moveElements: (ids: string[], dx: number, dy: number) => void;
  setFrame: (id: string, frame: Frame, coalesceKey?: string) => void;
  // The page never gets shorter than what is on it.
  setPageHeight: (height: number) => void;
  // Replaces the item with the same id, or adds it.
  putInk: (ink: Ink) => void;
  eraseInk: (ids: readonly string[]) => void;
  clearSketch: () => void;
  setVisibility: (id: string, viewport: Viewport, visible: boolean) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  copySelected: () => void;
  cutSelected: () => void;
  paste: () => void;
  alignSelected: (alignment: Alignment) => void;
  distributeSelected: (axis: Axis) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  reorder: (id: string, direction: 'forward' | 'backward') => void;
  stackSelected: (place: 'front' | 'back') => void;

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

// Groups move as one block; everything else is a block of its own.
function selectedBlocks(page: Page, ids: string[], viewport: Viewport): Frame[][] {
  const blocks = new Map<string, Frame[]>();
  for (const element of page.elements) {
    const frame = element.frames[viewport];
    if (!frame || !ids.includes(element.id)) continue;
    const key = element.groupId ?? element.id;
    blocks.set(key, [...(blocks.get(key) ?? []), frame]);
  }
  return [...blocks.values()];
}

function insertCopies(page: Page, originals: readonly CanvasElement[], offset: number): string[] {
  const groups = new Map<string, string>();
  return originals.map((original) => {
    const copy = structuredClone(original);
    copy.id = createId();
    if (copy.groupId) {
      const groupId = groups.get(copy.groupId) ?? createId();
      groups.set(copy.groupId, groupId);
      copy.groupId = groupId;
    }
    for (const frame of [copy.frames.desktop, copy.frames.mobile]) {
      if (!frame) continue;
      frame.x += offset;
      frame.y += offset;
    }
    page.elements.push(copy);
    return copy.id;
  });
}

const stillThere = (project: Project, pageId: string, ids: string[]) => {
  const kept = new Set(findPage(project, pageId).elements.map((element) => element.id));
  return ids.filter((id) => kept.has(id));
};

const emptyHistory = (): History => ({ past: [], future: [], lastKey: null, lastAt: 0 });

export const useEditor = create<EditorState>((set, get) => {
  const initial = createProject('Untitled project');

  const activePage = (draft: Project) => findPage(draft, get().activePageId);

  const moveBlocks = (arrange: (boxes: Frame[], site: Frame) => Frame[]) => {
    const { viewport, selectedIds } = get();
    get().mutate((draft) => {
      const page = activePage(draft);
      const blocks = selectedBlocks(page, selectedIds, viewport);
      if (blocks.length === 0) return;
      if (viewport === 'mobile') page.mobileLayout = 'custom';
      const boxes = blocks.map(boundsOf);
      const placed = arrange(boxes, { x: 0, y: 0, width: VIEWPORT_WIDTH[viewport], height: page.canvasHeight[viewport] });
      for (const [index, block] of blocks.entries()) {
        const [from, to] = [boxes[index], placed[index]];
        if (!from || !to) continue;
        for (const frame of block) {
          frame.x += to.x - from.x;
          frame.y += to.y - from.y;
        }
      }
    });
  };

  return {
    project: initial,
    activePageId: findPage(initial, '').id,
    viewport: 'desktop',
    tool: 'select',
    selectedIds: [],
    dismissedSuggestions: [],
    clipboard: null,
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
      const { project, history, activePageId, selectedIds } = get();
      const previous = history.past.at(-1);
      if (!previous) return;
      set({
        project: previous,
        activePageId: findPage(previous, activePageId).id,
        selectedIds: stillThere(previous, activePageId, selectedIds),
        history: { past: history.past.slice(0, -1), future: [project, ...history.future], lastKey: null, lastAt: 0 },
      });
    },

    redo: () => {
      const { project, history, activePageId, selectedIds } = get();
      const next = history.future[0];
      if (!next) return;
      set({
        project: next,
        activePageId: findPage(next, activePageId).id,
        selectedIds: stillThere(next, activePageId, selectedIds),
        history: { past: [...history.past, project], future: history.future.slice(1), lastKey: null, lastAt: 0 },
      });
    },

    setViewport: (viewport) => set({ viewport }),
    // A selection would leave its handles in the way of the pen.
    setTool: (tool) => set(isInkTool(tool) ? { tool, selectedIds: [] } : { tool }),
    setActivePage: (pageId) => set({ activePageId: pageId, selectedIds: [] }),

    select: (ids, additive = false) => {
      const page = findPage(get().project, get().activePageId);
      const base = additive ? [...new Set([...get().selectedIds, ...ids])] : ids;
      set({ selectedIds: expandGroups(page, base) });
    },

    selectOnly: (id) => set({ selectedIds: [id] }),

    dismissSuggestion: (elementId) => set({ dismissedSuggestions: [...get().dismissedSuggestions, elementId] }),

    addElement: (tool, frame) => {
      const { viewport, project } = get();
      const element = createElement(tool === 'circle' ? 'rect' : tool, frame, viewport, project.tokens);
      if (tool === 'circle') element.style.radius = CIRCLE_RADIUS;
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

    setFrame: (id, frame, coalesceKey) => {
      const { viewport } = get();
      get().mutate((draft) => {
        const page = activePage(draft);
        const element = page.elements.find((candidate) => candidate.id === id);
        if (!element) return;
        if (viewport === 'mobile') page.mobileLayout = 'custom';
        element.frames[viewport] = frame;
      }, coalesceKey);
    },

    setPageHeight: (height) => {
      const { viewport } = get();
      get().mutate((draft) => {
        const page = activePage(draft);
        if (viewport === 'mobile') page.mobileLayout = 'custom';
        page.canvasHeight[viewport] = height;
      }, 'pageHeight');
    },

    putInk: (ink) => {
      const { viewport } = get();
      get().mutate((draft) => {
        const sketch = activePage(draft).sketch[viewport];
        const index = sketch.findIndex((candidate) => candidate.id === ink.id);
        if (index >= 0) sketch[index] = ink;
        else if (sketch.length < MAX_INK_PER_SKETCH) sketch.push(ink);
      });
    },

    eraseInk: (ids) => {
      if (ids.length === 0) return;
      const { viewport } = get();
      get().mutate((draft) => {
        const { sketch } = activePage(draft);
        sketch[viewport] = sketch[viewport].filter((ink) => !ids.includes(ink.id));
      });
    },

    clearSketch: () => {
      const { viewport } = get();
      get().mutate((draft) => {
        activePage(draft).sketch[viewport] = [];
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
      let copies: string[] = [];
      get().mutate((draft) => {
        const page = activePage(draft);
        copies = insertCopies(page, page.elements.filter((el) => selectedIds.includes(el.id)), DUPLICATE_OFFSET);
      });
      set({ selectedIds: copies });
    },

    copySelected: () => {
      const { project, activePageId, selectedIds } = get();
      const page = findPage(project, activePageId);
      const elements = page.elements.filter((element) => selectedIds.includes(element.id));
      if (elements.length > 0) set({ clipboard: { pageId: page.id, elements: structuredClone(elements) } });
    },

    cutSelected: () => {
      get().copySelected();
      get().deleteSelected();
    },

    paste: () => {
      const { clipboard, project, activePageId } = get();
      if (!clipboard) return;
      const taken = new Set(findPage(project, activePageId).elements.map((element) => element.id));
      const overlaps = clipboard.pageId === activePageId && clipboard.elements.some((element) => taken.has(element.id));
      let copies: string[] = [];
      get().mutate((draft) => {
        const page = activePage(draft);
        copies = insertCopies(page, clipboard.elements, overlaps ? DUPLICATE_OFFSET : 0);
        const pages = new Set(draft.pages.map((candidate) => candidate.id));
        for (const { id, behavior } of page.elements) {
          if (copies.includes(id) && behavior.click.targetPageId && !pages.has(behavior.click.targetPageId)) behavior.click.targetPageId = null;
        }
      });
      set({ selectedIds: copies });
    },

    alignSelected: (alignment) => moveBlocks((boxes, site) => alignFrames(boxes, alignment, site)),
    distributeSelected: (axis) => moveBlocks((boxes) => distributeFrames(boxes, axis)),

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

    stackSelected: (place) => {
      const { selectedIds } = get();
      if (selectedIds.length === 0) return;
      get().mutate((draft) => {
        const page = activePage(draft);
        const picked = page.elements.filter((element) => selectedIds.includes(element.id));
        const others = page.elements.filter((element) => !selectedIds.includes(element.id));
        page.elements = place === 'front' ? [...others, ...picked] : [...picked, ...others];
      });
    },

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
