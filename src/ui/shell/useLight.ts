import { useEffect } from 'react';
import { prefersReducedMotion } from '../../settings/motion';
import { useSettings } from '../../settings/store';

const STEP = 0.01;

// Moves the reflections on foil and glass rims with the pointer. Paused while a
// button is held so dragging on the canvas never competes with a style update.
export function useLight(): void {
  const motion = useSettings((state) => state.settings.appearance.motion);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    let lastX = 0;
    let lastY = 0;
    const onMove = (event: PointerEvent) => {
      if (event.buttons !== 0 || event.pointerType === 'touch' || frame) return;
      const x = event.clientX / window.innerWidth;
      const y = event.clientY / window.innerHeight;
      if (Math.abs(x - lastX) < STEP && Math.abs(y - lastY) < STEP) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        lastX = x;
        lastY = y;
        document.documentElement.style.setProperty('--light-x', x.toFixed(3));
        document.documentElement.style.setProperty('--light-y', y.toFixed(3));
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, [motion]);
}
