import { useSettings } from './store';

export function prefersReducedMotion(): boolean {
  const { motion } = useSettings.getState().settings.appearance;
  if (motion !== 'system') return motion === 'reduced';
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
