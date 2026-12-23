import { VIEWPORT_WIDTH, VIEWPORTS, type Frame, type Page, type Project, type Viewport } from './schema';
import { arrangeMobile } from './responsive';

const MAX_PAGE_HEIGHT = 20_000;

// Keeps a frame inside the site: full width at most, never past the sides or the
// top. The bottom stays open because pages grow downwards.
export function containFrame(frame: Frame, viewport: Viewport): Frame {
  const width = Math.min(frame.width, VIEWPORT_WIDTH[viewport]);
  const height = Math.min(frame.height, MAX_PAGE_HEIGHT);
  return {
    x: Math.min(Math.max(0, frame.x), VIEWPORT_WIDTH[viewport] - width),
    y: Math.min(Math.max(0, frame.y), MAX_PAGE_HEIGHT - height),
    width,
    height,
  };
}

// Limits a drag so the selection stops at the edge as one block instead of
// collapsing against it.
export function limitMove(frames: readonly Frame[], dx: number, dy: number, viewport: Viewport): { dx: number; dy: number } {
  if (frames.length === 0) return { dx, dy };
  const left = Math.min(...frames.map((frame) => frame.x));
  const right = Math.max(...frames.map((frame) => frame.x + frame.width));
  const top = Math.min(...frames.map((frame) => frame.y));
  return {
    dx: Math.max(-left, Math.min(dx, VIEWPORT_WIDTH[viewport] - right)),
    dy: Math.max(-top, dy),
  };
}

export function settlePage(page: Page, direction: Project['siteDirection']): void {
  if (page.mobileLayout === 'auto') arrangeMobile(page, direction);
  for (const viewport of VIEWPORTS) {
    let bottom = 0;
    for (const element of page.elements) {
      const frame = element.frames[viewport];
      if (!frame) continue;
      const contained = containFrame(frame, viewport);
      element.frames[viewport] = contained;
      bottom = Math.max(bottom, contained.y + contained.height);
    }
    page.canvasHeight[viewport] = Math.min(MAX_PAGE_HEIGHT, Math.max(page.canvasHeight[viewport], Math.ceil(bottom)));
  }
}

export function settleProject(project: Project): void {
  for (const page of project.pages) settlePage(page, project.siteDirection);
}
