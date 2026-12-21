import { VIEWPORT_WIDTH, type CanvasElement, type ComponentType, type DesignTokens, type Viewport } from './schema';

// Geometry-only guess used to offer a one-click conversion after drawing. It is a
// suggestion the designer accepts or dismisses, so a cheap heuristic is enough.
export function suggestComponent(element: CanvasElement, viewport: Viewport, canvasHeight: number): ComponentType | null {
  if (element.component !== 'shape' || element.shape !== 'rect') return null;
  const frame = element.frames[viewport];
  if (!frame || frame.width < 8 || frame.height < 8) return null;

  const canvasWidth = VIEWPORT_WIDTH[viewport];
  const widthRatio = frame.width / canvasWidth;
  const aspect = frame.width / frame.height;

  if (widthRatio > 0.85 && frame.height <= 110 && frame.y < 120) return 'navbar';
  if (widthRatio > 0.85 && frame.height <= 260 && frame.y + frame.height > canvasHeight - 320) return 'footer';
  if (widthRatio > 0.85 && frame.height >= 320 && frame.y < 400) return 'hero';
  if (widthRatio > 0.85) return 'section';
  if (frame.height <= 64 && aspect >= 1.8 && aspect <= 6 && frame.width <= 320) return 'button';
  if (frame.height <= 64 && aspect > 6) return 'input';
  if (frame.width <= 64 && frame.height <= 64 && aspect > 0.7 && aspect < 1.4) return 'icon';
  if (frame.height > 120 && frame.width > 120) return 'card';
  return null;
}

// Converting gives the shape sensible styling for its new role without touching
// geometry or behavior the designer already set.
export function applyComponent(element: CanvasElement, component: ComponentType, tokens: DesignTokens): void {
  element.component = component;
  switch (component) {
    case 'button':
      element.style.fill = tokens.colors.primary;
      element.style.textColor = tokens.colors.background;
      element.style.fontSize = 16;
      break;
    case 'input':
      element.style.fill = tokens.colors.background;
      element.style.stroke = tokens.colors.secondary;
      element.style.textColor = tokens.colors.muted;
      element.style.fontSize = 16;
      break;
    case 'navbar':
    case 'footer':
      element.style.fill = tokens.colors.surface;
      element.style.radius = 0;
      break;
    case 'hero':
    case 'section':
      element.style.radius = 0;
      break;
    default:
      break;
  }
}
