import { useEffect, useRef, useState } from 'react';
import { createPreview } from '../../api/projects';
import { useT } from '../../i18n';
import { sandboxDocument } from '../sandbox';

export type Device = 'desktop' | 'tablet' | 'mobile';
const DEVICE_WIDTH: Record<Device, number> = { desktop: 1440, tablet: 1024, mobile: 390 };
const MOBILE_HEIGHT = 844;

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
}

// Shows a page in a sandboxed frame at a real device width, scaled to fit, so
// the site picks the same layout it would on that screen.
export function SiteFrame({ html, device, route, onRoute }: { html: string; device: Device; route: string | null; onRoute: (route: string) => void }) {
  const t = useT();
  const { ref, size } = useSize();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const reportedRoute = useRef<string | null>(null);
  const greetedUrl = useRef<string | null>(null);
  // A url of 'inline' means hosting failed and the page is shown through srcdoc instead.
  const [hosted, setHosted] = useState<{ html: string; url: string } | null>(null);
  const url = hosted?.html === html ? hosted.url : null;

  // The server hosts the preview under its own policy. srcdoc is only a fallback:
  // it inherits the editor's policy, which blocks the page's inline scripts.
  useEffect(() => {
    let active = true;
    createPreview(html)
      .then((previewUrl) => {
        if (active) setHosted({ html, url: previewUrl });
      })
      .catch((error: unknown) => {
        console.error('Could not host the preview', error);
        if (active) setHosted({ html, url: 'inline' });
      });
    return () => {
      active = false;
    };
  }, [html]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // The sandboxed page has no origin to compare, so its window is checked instead.
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return;
      const message = event.data as { type?: unknown; route?: unknown } | null;
      if (message?.type !== 'intentora:route' || typeof message.route !== 'string') return;
      reportedRoute.current = message.route;
      const justLoaded = greetedUrl.current !== url;
      greetedUrl.current = url;
      // A page picked while the site was still loading would otherwise be lost to the site's own first page.
      if (justLoaded && route !== null && route !== message.route) {
        frameRef.current.contentWindow?.postMessage({ type: 'intentora:go', route }, '*');
        return;
      }
      onRoute(message.route);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onRoute, route, url]);

  useEffect(() => {
    if (route !== null && route !== reportedRoute.current) frameRef.current?.contentWindow?.postMessage({ type: 'intentora:go', route }, '*');
  }, [route]);

  const width = DEVICE_WIDTH[device];
  const framed = device === 'mobile';
  const scale = Math.min(1, size.width / width, framed ? size.height / MOBILE_HEIGHT : 1);
  const height = framed ? MOBILE_HEIGHT : size.height / (scale || 1);

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden md:inset-4">
      {url === null || size.width === 0 ? (
        <div className="grid h-full place-items-center" aria-busy="true">
          <span className="size-5 animate-spin rounded-full border-2 border-ink-700 border-t-ink-300" aria-hidden="true" />
        </div>
      ) : (
        <div className="absolute top-0 left-1/2" style={{ width: width * scale, height: height * scale, transform: 'translateX(-50%)' }}>
          <iframe
            ref={frameRef}
            key={url}
            title={t('build.preview')}
            sandbox="allow-scripts"
            {...(url === 'inline' ? { srcDoc: sandboxDocument(html) } : { src: url })}
            className={`absolute top-0 left-0 origin-top-left border-0 bg-white ${framed ? 'rounded-[36px]' : 'md:rounded-xl'}`}
            style={{ width, height, transform: `scale(${scale})` }}
            data-testid="build-preview"
          />
        </div>
      )}
    </div>
  );
}
