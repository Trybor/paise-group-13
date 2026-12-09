// Minimales Routing für genau zwei Seiten: `/` und `/lobby/:code`
// (architecture.md §6). Dafür lohnt sich keine Router-Bibliothek.

import { useSyncExternalStore } from 'react';
import { normalizeLobbyCode } from '@keyduel/shared';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}

/** Aktueller Pfad, aktualisiert bei navigate() und Zurück/Vor im Browser. */
export function usePath(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export function navigate(path: string): void {
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** Lobby-Code aus `/lobby/:code`, sonst null. */
export function lobbyCodeFromPath(path: string): string | null {
  const match = /^\/lobby\/([^/]+)\/?$/.exec(path);
  return match ? normalizeLobbyCode(match[1]) : null;
}

export function lobbyPath(code: string): string {
  return `/lobby/${code}`;
}
