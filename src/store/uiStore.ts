import { create } from 'zustand';
import type { Behavior } from '../model/schema';

export type Dialog = 'prompt' | 'ai' | 'check';

interface UiState {
  dialog: Dialog | null;
  // The dialog to return to after AI setup, so setup never loses the user's place.
  returnTo: Dialog | null;
  previewing: boolean;
  previewRun: number;
  behaviorClipboard: Behavior | null;
  open: (dialog: Dialog) => void;
  openAiSetup: () => void;
  close: () => void;
  setPreviewing: (previewing: boolean) => void;
  replayPreview: () => void;
  copyBehavior: (behavior: Behavior) => void;
}

export const useUi = create<UiState>((set, get) => ({
  dialog: null,
  returnTo: null,
  previewing: false,
  previewRun: 0,
  behaviorClipboard: null,
  open: (dialog) => set({ dialog, returnTo: null }),
  openAiSetup: () => set({ returnTo: get().dialog, dialog: 'ai' }),
  close: () => set({ dialog: get().returnTo, returnTo: null }),
  setPreviewing: (previewing) => set({ previewing, previewRun: get().previewRun + 1 }),
  replayPreview: () => set({ previewRun: get().previewRun + 1 }),
  copyBehavior: (behavior) => set({ behaviorClipboard: structuredClone(behavior) }),
}));
