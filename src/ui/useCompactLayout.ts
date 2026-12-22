import { useSyncExternalStore } from 'react';

// Matches the md breakpoint in index.css: below it the side panels would leave no
// room for the canvas and its toolbar.
const QUERY = '(max-width: 1023px)';

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

export function isCompactViewport(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

export function useCompactLayout(): boolean {
  return useSyncExternalStore(subscribe, isCompactViewport, () => false);
}
