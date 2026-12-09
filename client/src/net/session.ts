// Token zum Wiederbeitreten nach Neuladen (architecture.md §9).
// sessionStorage statt localStorage: gilt nur für diesen Tab und verschwindet
// mit ihm. So bleibt nichts dauerhaft im Browser (NFR-04).

const KEY = 'keyduel:session';

export interface Session {
  code: string;
  token: string;
}

export function loadSession(): Session | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (typeof value !== 'object' || value === null) return null;
    const { code, token } = value as Record<string, unknown>;
    return typeof code === 'string' && typeof token === 'string' ? { code, token } : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  sessionStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession(): void {
  sessionStorage.removeItem(KEY);
}
