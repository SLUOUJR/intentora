import { useSyncExternalStore } from 'react';

const PLACES = { projects: '/', account: '/account', admin: '/admin', join: '/join', reset: '/reset' } as const;

export type Route = { name: keyof typeof PLACES } | { name: 'editor'; projectId: string } | { name: 'notFound' };

const EDITOR = /^\/p\/([0-9a-f-]{36})\/?$/i;

export function parseRoute(pathname: string): Route {
  const path = pathname.replace(/(.)\/$/, '$1') || '/';
  const place = (Object.keys(PLACES) as (keyof typeof PLACES)[]).find((name) => PLACES[name] === path);
  if (place) return { name: place };
  const editor = EDITOR.exec(pathname);
  if (editor?.[1]) return { name: 'editor', projectId: editor[1].toLowerCase() };
  return { name: 'notFound' };
}

export function routePath(route: Route): string {
  if (route.name === 'editor') return `/p/${route.projectId}`;
  return route.name === 'notFound' ? '/' : PLACES[route.name];
}

// Tokens travel after the #, which browsers never send to a server or a proxy log.
export function linkWithToken(name: 'join' | 'reset', token: string): string {
  return `${window.location.origin}${PLACES[name]}#${token}`;
}

export function tokenInLink(): string | null {
  return window.location.hash.slice(1) || null;
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

export function navigate(route: Route, { replace = false }: { replace?: boolean } = {}): void {
  const path = routePath(route);
  if (path !== window.location.pathname) {
    if (replace) window.history.replaceState(null, '', path);
    else window.history.pushState(null, '', path);
  }
  for (const listener of listeners) listener();
}

export function useRoute(): Route {
  const pathname = useSyncExternalStore(subscribe, () => window.location.pathname, () => '/');
  return parseRoute(pathname);
}
