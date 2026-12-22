import { useEffect } from 'react';
import type { Settings } from '../../settings/schema';
import { useSettings } from '../../settings/store';
import './appearance.css';

// The interface is sized in rem, so the root font size scales all of it.
const ROOT_SIZE: Record<Settings['appearance']['scale'], string> = { compact: '14px', normal: '', large: '18px' };

export function useAppearance(): void {
  const { accent, scale, motion } = useSettings((state) => state.settings.appearance);
  useEffect(() => {
    const { style, dataset } = document.documentElement;
    if (accent) style.setProperty('--color-signal', accent);
    else style.removeProperty('--color-signal');
    style.fontSize = ROOT_SIZE[scale];
    dataset.motion = motion;
  }, [accent, scale, motion]);
}
