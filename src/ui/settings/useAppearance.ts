import { useEffect } from 'react';
import type { Settings } from '../../settings/schema';
import { useSettings } from '../../settings/store';
import './appearance.css';

// The interface is sized in rem, so the root font size scales all of it.
const ROOT_SIZE: Record<Settings['appearance']['scale'], string> = { compact: '14px', normal: '', large: '18px' };

export function useAppearance(): void {
  const appearance = useSettings((state) => state.settings.appearance);
  useEffect(() => {
    const { style, dataset } = document.documentElement;
    if (appearance.accent) style.setProperty('--holo-sky', appearance.accent);
    else style.removeProperty('--holo-sky');
    style.setProperty('--glass-opacity', String(appearance.glassOpacity / 100));
    style.setProperty('--glass-blur', `${appearance.glassBlur}px`);
    style.setProperty('--holo-strength', String(appearance.hologram / 100));
    style.fontSize = ROOT_SIZE[appearance.scale];
    dataset.theme = appearance.theme;
    dataset.motion = appearance.motion;
  }, [appearance]);
}
