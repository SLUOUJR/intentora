// Chosen to stay visible on both dark and light sites.
export const INK_COLORS = ['#ff4d6d', '#ffb020', '#22c55e', '#3b9dff', '#ffffff', '#111318'] as const;
export const INK_WIDTHS = { thin: 2, medium: 4, thick: 9 } as const;
export type InkWidth = keyof typeof INK_WIDTHS;
export const NOTE_SIZE = 15;
export const MAX_NOTE_CHARS = 500;
