import { SERVER_URL } from './config.ts';

export type ServerStatus = 'checking' | 'ok' | 'unreachable';

/**
 * Ruft /health auf. Weckt den Gratis-Server beim Laden der Seite auf
 * (docs/hosting.md). Wirft nie: Der Einzelspieler funktioniert auch ohne Server.
 */
export async function checkServerHealth(signal?: AbortSignal): Promise<ServerStatus> {
  try {
    const res = await fetch(`${SERVER_URL}/health`, { signal });
    return res.ok ? 'ok' : 'unreachable';
  } catch {
    return 'unreachable';
  }
}
