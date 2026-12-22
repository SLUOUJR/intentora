import { VIEWPORTS, VIEWPORT_WIDTH, type Frame, type Project, type Viewport } from '../model/schema';

export function mirrorFrame(frame: Frame, viewport: Viewport): Frame {
  return { ...frame, x: VIEWPORT_WIDTH[viewport] - frame.x - frame.width };
}

// Start/end motion and text alignment already follow the site direction, so only
// geometry and gradients have to flip. Mirroring twice returns the original layout.
export function mirrorProject(draft: Project, siteLanguage: string): void {
  draft.siteDirection = draft.siteDirection === 'ltr' ? 'rtl' : 'ltr';
  draft.siteLanguage = siteLanguage;
  for (const page of draft.pages) {
    for (const element of page.elements) {
      const { gradient } = element.style;
      if (gradient) gradient.angle = (360 - gradient.angle) % 360;
      for (const viewport of VIEWPORTS) {
        const frame = element.frames[viewport];
        if (frame) element.frames[viewport] = mirrorFrame(frame, viewport);
      }
    }
  }
}
