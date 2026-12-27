import { create } from 'zustand';
import type { Behavior } from '../model/schema';
import { INK_COLORS, INK_WIDTHS } from '../sketch/pen';
import { readFlag, writeFlag } from '../persistence/localFlags';

const COMPANION_KEY = 'intentora.companion';

export type Dialog = 'prompt' | 'ai' | 'check' | 'build' | 'whatsNew' | 'password' | 'studio' | 'settings' | 'commands';
export const STUDIO_TABS = ['blocks', 'motion', 'colors', 'mirror', 'versions'] as const;
export type StudioTab = (typeof STUDIO_TABS)[number];
export type MobileSheet = 'pages' | 'layers' | 'edit' | 'more';

export interface BuildResult {
  html: string;
  model: string;
}

interface UiState {
  dialog: Dialog | null;
  // The dialog to return to after AI setup, so setup never loses the user's place.
  returnTo: Dialog | null;
  previewing: boolean;
  previewRun: number;
  behaviorClipboard: Behavior | null;
  touring: boolean;
  sheet: MobileSheet | null;
  build: BuildResult | null;
  studioTab: StudioTab;
  penColor: string;
  // In screen pixels, so a line feels the same at any zoom.
  penWidth: number;
  sketchVisible: boolean;
  setPen: (pen: Partial<Pick<UiState, 'penColor' | 'penWidth'>>) => void;
  setSketchVisible: (visible: boolean) => void;
  companion: boolean;
  toggleCompanion: () => void;
  open: (dialog: Dialog) => void;
  openStudio: (tab: StudioTab) => void;
  openAiSetup: () => void;
  close: () => void;
  setPreviewing: (previewing: boolean) => void;
  replayPreview: () => void;
  copyBehavior: (behavior: Behavior) => void;
  setTouring: (touring: boolean) => void;
  setSheet: (sheet: MobileSheet | null) => void;
  setBuild: (build: BuildResult) => void;
}

export const useUi = create<UiState>((set, get) => ({
  dialog: null,
  returnTo: null,
  previewing: false,
  previewRun: 0,
  behaviorClipboard: null,
  touring: false,
  sheet: null,
  build: null,
  studioTab: 'blocks',
  openStudio: (studioTab) => set({ studioTab, dialog: 'studio', returnTo: null, sheet: null }),
  penColor: INK_COLORS[0],
  penWidth: INK_WIDTHS.medium,
  sketchVisible: true,
  setPen: (pen) => set(pen),
  setSketchVisible: (sketchVisible) => set({ sketchVisible }),
  companion: readFlag(COMPANION_KEY) !== 'off',
  toggleCompanion: () => {
    const companion = !get().companion;
    writeFlag(COMPANION_KEY, companion ? 'on' : 'off');
    set({ companion });
  },
  open: (dialog) => set({ dialog, returnTo: null, sheet: null }),
  openAiSetup: () => set({ returnTo: get().dialog, dialog: 'ai' }),
  close: () => set({ dialog: get().returnTo, returnTo: null }),
  setPreviewing: (previewing) => set({ previewing, previewRun: get().previewRun + 1 }),
  replayPreview: () => set({ previewRun: get().previewRun + 1 }),
  copyBehavior: (behavior) => set({ behaviorClipboard: structuredClone(behavior) }),
  setTouring: (touring) => set({ touring, sheet: null }),
  setSheet: (sheet) => set({ sheet }),
  setBuild: (build) => set({ build }),
}));
