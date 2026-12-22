import { useEffect, useState } from 'react';
import type { DesignTokens } from '../../model/schema';
import { siteFontsUrl } from '../../site/fonts';

// Readex Pro ships with the interface, so it is there even without a connection.
const FALLBACK = "'Readex Pro Variable', 'Noto Sans Arabic', system-ui, sans-serif";

export function canvasFont(tokens: DesignTokens, heading: boolean): string {
  const name = (heading ? tokens.fonts.heading : tokens.fonts.body).replace(/["\\]/g, '').trim();
  return name ? `"${name}", ${FALLBACK}` : FALLBACK;
}

// Changes each time a font arrives: a canvas does not measure or repaint text by itself.
export function useFontVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const onLoaded = () => setVersion((current) => current + 1);
    document.fonts.addEventListener('loadingdone', onLoaded);
    return () => document.fonts.removeEventListener('loadingdone', onLoaded);
  }, []);
  return version;
}

// Loads the fonts the running site uses, so text wraps the same on the canvas.
export function useSiteFonts({ heading, body }: DesignTokens['fonts']): void {
  const url = siteFontsUrl([heading, body]);
  useEffect(() => {
    if (!url) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    // A font name being typed goes through many unknown names; only the last one matters.
    const timer = setTimeout(() => document.head.append(link), 400);
    return () => {
      clearTimeout(timer);
      link.remove();
    };
  }, [url]);
}
