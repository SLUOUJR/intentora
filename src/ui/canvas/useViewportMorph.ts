import { useEffect, useState } from 'react';
import type { Frame, Viewport } from '../../model/schema';

const MORPH_MS = 380;

interface Morph {
  from: Viewport;
  to: Viewport;
  fromZoom: number;
  progress: number;
}

export function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

export function lerpFrame(from: Frame, to: Frame, progress: number): Frame {
  if (progress >= 1) return to;
  return {
    x: lerp(from.x, to.x, progress),
    y: lerp(from.y, to.y, progress),
    width: lerp(from.width, to.width, progress),
    height: lerp(from.height, to.height, progress),
  };
}

// Switching device moves every element from one layout to the other, so it reads
// as the same site changing size and not as a different page.
export function useViewportMorph(viewport: Viewport, zoom: number, enabled: boolean): Morph {
  const [morph, setMorph] = useState<Morph>({ from: viewport, to: viewport, fromZoom: zoom, progress: 1 });
  const [lastZoom, setLastZoom] = useState(zoom);
  let current = morph;
  if (morph.to !== viewport) {
    current = { from: morph.to, to: viewport, fromZoom: lastZoom, progress: enabled ? 0 : 1 };
    setMorph(current);
  }
  if (current.progress >= 1 && lastZoom !== zoom) setLastZoom(zoom);

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const linear = Math.min(1, Math.max(0, now - start) / MORPH_MS);
      setMorph((value) => (value.progress >= 1 ? value : { ...value, progress: 1 - (1 - linear) ** 3 }));
      if (linear < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [viewport]);

  return current;
}
