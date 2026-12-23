import { useSyncExternalStore } from 'react';

export type Route = { name: 'projects' } | { name: 'editor'; projectId: string } | { name: 'notFound' };

const EDITOR = /^\/p\/([0-9a-f-]{36})\/?$/i;

export function parseRoute(pathname: string): Route {
  if (pathname === '/' || pathname === '') return { name: 'projects' };
  const editor = EDITOR.exec(pathname);
  if (editor?.[1]) return { name: 'editor', projectId: editor[1].toLowerCase() };
  return { name: 'notFound' };
}

export function routePath(route: Route): string {
  return route.name === 'editor' ? `/p/${route.projectId}` : '/';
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
