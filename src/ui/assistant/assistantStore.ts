import { create } from 'zustand';
import type { AssistantAction } from '../../ai/assistant/actions';
import { applyActions, type AppliedActions } from '../../ai/assistant/apply';
import { FEATURED_TYPES, type BusinessType } from '../../ai/assistant/content';
import { ASSISTANT } from '../../ai/assistant/identity';
import { askModel } from '../../ai/assistant/model';
import { buildActions, detectLocale, understand } from '../../ai/assistant/skills';
import type { Suggestion } from '../../ai/assistant/suggestions';
import { AiError } from '../../ai/client';
import { isConfigured, useAiSettings } from '../../ai/settings';
import { translate, useLocaleStore, type Locale, type MessageKey } from '../../i18n';
import { VIEWPORTS, type Project } from '../../model/schema';
import { downloadText, fileSlug } from '../../persistence/projectFile';
import { encodeSketches } from '../../sketch/picture';
import { hasSketch, readSketch } from '../../sketch/read';
import { describeFact } from '../../sketch/describe';
import { actionsFromSketch } from '../../sketch/toActions';
import { compileSite } from '../../site/compile';
import { findPage, useEditor } from '../../store/projectStore';
import { useUi } from '../../store/uiStore';

export interface Choice {
  label: string;
  run: () => void;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  changes: string[];
  choices: Choice[];
  // The project right after this message changed it; undo is offered only while
  // it is still the current one, so it never discards later edits.
  resultProject: Project | null;
  undone: boolean;
}

export type AssistantMood = 'idle' | 'thinking' | 'happy';

interface AssistantState {
  open: boolean;
  showBrain: boolean;
  mood: AssistantMood;
  messages: ChatMessage[];
  projectId: string | null;
  setOpen: (open: boolean) => void;
  setShowBrain: (show: boolean) => void;
  clear: () => void;
  send: (text: string) => Promise<void>;
  pick: (suggestion: Suggestion) => void;
  explainDrawing: () => void;
  undo: (messageId: number) => void;
  stop: () => void;
}

const HAPPY_MS = 1600;
let nextId = 1;
let controller: AbortController | null = null;
let happyTimer: ReturnType<typeof setTimeout> | undefined;

export function assistantName(locale: Locale): string {
  return ASSISTANT.shortName[locale];
}

export const useAssistant = create<AssistantState>((set, get) => {
  const push = (role: ChatMessage['role'], text: string, extra: Partial<ChatMessage> = {}) =>
    set({ messages: [...get().messages, { id: nextId++, role, text, changes: [], choices: [], resultProject: null, undone: false, ...extra }] });

  const say = (locale: Locale, key: MessageKey, extra?: Partial<ChatMessage>, params?: Record<string, string | number>) => push('assistant', translate(locale, key, { name: assistantName(locale), fullName: ASSISTANT.fullName, ...params }), extra);

  const celebrate = () => {
    clearTimeout(happyTimer);
    set({ mood: 'happy' });
    happyTimer = setTimeout(() => set({ mood: 'idle' }), HAPPY_MS);
  };

  const openTarget = (target: AppliedActions['open']) => {
    const ui = useUi.getState();
    if (target === 'run') ui.open('build');
    else if (target === 'model') set({ showBrain: true });
    else if (target === 'export') {
      const { project } = useEditor.getState();
      downloadText(`${fileSlug(project.name)}.html`, compileSite(project).html, 'text/html');
    } else if (target) ui.open(target);
  };

  const perform = (actions: AssistantAction[], locale: Locale, reply?: string) => {
    const editor = useEditor.getState();
    const edits = actions.filter((action) => action.type !== 'open');
    let applied: AppliedActions | null = null;
    const context = { activePageId: editor.activePageId, selectedIds: editor.selectedIds };
    if (edits.length > 0) {
      const draft = structuredClone(editor.project);
      applied = applyActions(draft, edits, context);
      if (applied.results.some((result) => result.ok)) {
        editor.mutate((target) => Object.assign(target, draft));
        useEditor.setState({ activePageId: applied.activePageId, selectedIds: applied.selectedIds });
      }
    }
    const succeeded = applied?.results.filter((result) => result.ok) ?? [];
    const changes = succeeded.map((result) => translate(locale, `assistant.done.${result.type as Exclude<AssistantAction["type"], "open">}`, { name: result.name, count: result.count, left: result.left ?? 0 }));
    const target = actions.find((action) => action.type === 'open')?.what ?? null;
    const failedOnly = edits.length > 0 && succeeded.length === 0;
    if (failedOnly) say(locale, 'assistant.nothingChanged');
    else if (reply || changes.length > 0) {
      push('assistant', reply || translate(locale, 'assistant.did'), { changes, resultProject: changes.length > 0 ? useEditor.getState().project : null });
    }
    if (changes.length > 0) celebrate();
    else set({ mood: 'idle' });
    openTarget(target);
  };

  const askBusiness = (locale: Locale) =>
    say(locale, 'assistant.askBusiness', { choices: FEATURED_TYPES.map((type) => ({ label: translate(locale, `assistant.try.build.${type}`), run: () => build(type, locale) })) });

  const confirmBuild = (actions: AssistantAction[], locale: Locale) =>
    say(locale, 'assistant.confirmBuild', {
      choices: [
        { label: translate(locale, 'assistant.confirmYes'), run: () => perform(actions, locale) },
        { label: translate(locale, 'assistant.confirmNo'), run: () => say(locale, 'assistant.kept') },
      ],
    });

  const build = (type: BusinessType, locale: Locale) => {
    const actions = buildActions(type, locale);
    const hasWork = useEditor.getState().project.pages.some((page) => page.elements.length > 0 || hasSketch(page));
    if (hasWork) confirmBuild(actions, locale);
    else perform(actions, locale);
  };

  const readDrawing = (locale: Locale) => {
    const { project, activePageId } = useEditor.getState();
    const page = findPage(project, activePageId);
    const facts = VIEWPORTS.flatMap((viewport) => readSketch(page, viewport, project.siteDirection));
    if (facts.length === 0) {
      say(locale, 'assistant.drawingNone');
      return;
    }
    const lines = facts.map((fact) => `• ${describeFact(fact, (key, params) => translate(locale, key, params))}`);
    const actions = actionsFromSketch(facts, project, page);
    const apply = () => {
      perform(actions, locale);
      // Added pages open one by one; the designer stays where the drawing is.
      useEditor.getState().setActivePage(page.id);
    };
    push(
      'assistant',
      [translate(locale, 'assistant.drawingRead', { page: page.name }), ...lines, ...(facts.some((fact) => fact.kind === 'freehand') ? ['', translate(locale, 'assistant.drawingHandwriting')] : [])].join('\n'),
      actions.length > 0 ? { choices: [{ label: translate(locale, 'assistant.drawingApply'), run: apply }] } : {},
    );
  };

  const runSkills = (text: string, locale: Locale) => {
    const { project, activePageId, selectedIds } = useEditor.getState();
    const result = understand(text, project, { activePageId, hasSelection: selectedIds.length > 0 });
    set({ mood: 'idle' });
    switch (result.kind) {
      case 'actions':
        { perform(result.actions, locale); return; }
      case 'confirmBuild':
        { confirmBuild(result.actions, locale); return; }
      case 'askBusiness':
        { askBusiness(locale); return; }
      case 'readDrawing':
        { readDrawing(locale); return; }
      case 'unknown':
        { say(locale, 'assistant.unknown', { choices: [{ label: translate(locale, 'assistant.connect'), run: () => set({ showBrain: true }) }] }); return; }
      default:
        { say(locale, `assistant.${result.kind}`); return; }
    }
  };

  const askConnected = async (locale: Locale, text: string) => {
    const current = new AbortController();
    controller = current;
    const { project, activePageId, selectedIds } = useEditor.getState();
    const turns = get().messages.map(({ role, text: said }) => ({ role, text: said }));
    try {
      const drawings = await encodeSketches(project, [activePageId]);
      const { reply, actions, dropped, missedDrawing } = await askModel(useAiSettings.getState().settings, project, { activePageId, selectedIds }, turns, drawings, current.signal);
      // The answer belongs to the project it was asked about.
      if (current.signal.aborted || useEditor.getState().project.id !== project.id) return;
      const replaces = actions.some((action) => action.type === 'buildSite') && project.pages.some((page) => page.elements.length > 0 || hasSketch(page));
      const notes = [dropped > 0 ? translate(locale, 'assistant.dropped', { n: dropped }) : '', missedDrawing ? translate(locale, 'assistant.drawingUnseen') : ''];
      const answer = [reply, ...notes].filter(Boolean).join('\n');
      if (replaces) {
        set({ mood: 'idle' });
        confirmBuild(actions, locale);
      } else perform(actions, locale, answer);
    } catch (error) {
      if (current.signal.aborted) return;
      const kind = error instanceof AiError ? error.kind : 'badResponse';
      say(locale, 'assistant.modelFailed', {}, { reason: translate(locale, `aiError.${kind}`) });
      runSkills(text, locale);
    } finally {
      if (controller === current) controller = null;
    }
  };

  return {
    open: false,
    showBrain: false,
    mood: 'idle',
    messages: [],
    projectId: null,

    setOpen: (open) => {
      const projectId = useEditor.getState().project.id;
      if (open && projectId !== get().projectId) get().clear();
      set({ open, projectId });
    },
    setShowBrain: (showBrain) => set({ showBrain }),
    clear: () => {
      get().stop();
      set({ messages: [], showBrain: false });
    },

    send: async (raw) => {
      const text = raw.trim();
      if (!text || get().mood === 'thinking') return;
      const locale = detectLocale(text);
      push('user', text);
      set({ mood: 'thinking' });
      if (isConfigured(useAiSettings.getState().settings)) await askConnected(locale, text);
      else runSkills(text, locale);
    },

    explainDrawing: () => {
      get().setOpen(true);
      void get().send(translate(useLocaleStore.getState().locale, 'assistant.try.drawing'));
    },

    pick: ({ id, actions }) => {
      if (id === 'drawing') {
        get().explainDrawing();
        return;
      }
      const { locale } = useLocaleStore.getState();
      push('user', translate(locale, `assistant.try.${id}`));
      if (actions) perform(actions, locale);
      else build(id.replace('build.', '') as BusinessType, locale);
    },

    undo: (messageId) => {
      const message = get().messages.find((candidate) => candidate.id === messageId);
      if (!message || message.resultProject !== useEditor.getState().project) return;
      useEditor.getState().undo();
      set({ messages: get().messages.map((candidate) => (candidate.id === messageId ? { ...candidate, undone: true } : candidate)) });
    },

    stop: () => {
      controller?.abort();
      controller = null;
      set({ mood: 'idle' });
    },
  };
});

