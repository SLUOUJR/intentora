import {
  DEFAULT_LINE_HEIGHT,
  VIEWPORT_WIDTH,
  type Behavior,
  type CanvasElement,
  type DesignTokens,
  type Frame,
  type Page,
  type Project,
  type ShapeKind,
  type Viewport,
} from './schema';

export function createId(): string {
  // randomUUID exists only in secure contexts; plain http on a LAN or tailnet address has just getRandomValues.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // Set the RFC 4122 version 4 and variant bits.
  const hex = Array.from(bytes, (b, i) => {
    if (i === 6) return (b & 0x0f) | 0x40;
    if (i === 8) return (b & 0x3f) | 0x80;
    return b;
  })
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function defaultBehavior(): Behavior {
  return {
    appear: { trigger: 'immediate', delayMs: 0, event: '' },
    animation: { type: 'none', durationMs: 300, easing: 'easeOut' },
    hover: { effect: 'none', note: '' },
    click: { action: 'none', targetPageId: null, target: '', effect: 'none' },
    states: { empty: '', loading: '', error: '' },
    notes: '',
  };
}

export function defaultTokens(): DesignTokens {
  return {
    colors: {
      primary: '#e4e4e7',
      secondary: '#3f3f46',
      accent: '#f59e0b',
      background: '#09090b',
      surface: '#18181b',
      text: '#fafafa',
      muted: '#a1a1aa',
    },
    fonts: { heading: 'Inter', body: 'Inter' },
    radius: 12,
  };
}

const MOBILE_GUTTER = 16;

// The other viewport gets a best-effort frame so a new element shows up on both
// canvases; the designer then adjusts it independently.
export function deriveFrame(frame: Frame, from: Viewport, to: Viewport): Frame {
  if (from === to) return { ...frame };
  const scale = VIEWPORT_WIDTH[to] / VIEWPORT_WIDTH[from];
  const maxWidth = VIEWPORT_WIDTH[to] - MOBILE_GUTTER * 2;
  const width = Math.round(Math.min(maxWidth, to === 'mobile' ? frame.width : frame.width * scale));
  const maxX = VIEWPORT_WIDTH[to] - MOBILE_GUTTER - width;
  const x = Math.round(Math.min(Math.max(frame.x * scale, MOBILE_GUTTER), Math.max(maxX, MOBILE_GUTTER)));
  return { x, y: Math.round(frame.y), width, height: Math.round(frame.height) };
}

export function createElement(shape: ShapeKind, frame: Frame, viewport: Viewport, tokens: DesignTokens): CanvasElement {
  const other: Viewport = viewport === 'desktop' ? 'mobile' : 'desktop';
  const frames = { [viewport]: frame, [other]: deriveFrame(frame, viewport, other) } as CanvasElement['frames'];
  return {
    id: createId(),
    name: '',
    shape,
    component: shape === 'image' ? 'image' : shape === 'line' ? 'divider' : shape === 'text' ? 'paragraph' : 'shape',
    text: shape === 'text' ? 'Text' : '',
    frames,
    style: {
      fill: shape === 'rect' ? tokens.colors.surface : null,
      stroke: shape === 'line' ? tokens.colors.muted : shape === 'image' ? tokens.colors.secondary : null,
      textColor: tokens.colors.text,
      fontSize: 18,
      mobileFontSize: null,
      radius: shape === 'rect' ? tokens.radius : 0,
      gradient: null,
      opacity: 100,
      shadow: 'none',
      fontWeight: null,
      textAlign: 'auto',
      lineHeight: DEFAULT_LINE_HEIGHT,
    },
    imageData: null,
    groupId: null,
    behavior: defaultBehavior(),
  };
}

export function createPage(name: string, path: string): Page {
  return {
    id: createId(),
    name,
    path,
    purpose: '',
    canvasHeight: { desktop: 1600, mobile: 844 },
    mobileLayout: 'auto',
    seo: { title: '', description: '' },
    sketch: { desktop: [], mobile: [] },
    elements: [],
  };
}

export function createProject(name: string): Project {
  return {
    schemaVersion: 1,
    id: createId(),
    name,
    description: '',
    siteLanguage: 'en',
    siteDirection: 'ltr',
    tokens: defaultTokens(),
    pages: [createPage('Home', '/')],
    updatedAt: new Date().toISOString(),
  };
}

export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `/${slug}` : '/page';
}
