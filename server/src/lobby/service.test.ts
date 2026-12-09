import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOBBY_IDLE_MS, MAX_PLAYERS, RECONNECT_GRACE_MS, type Lobby, type Player } from '@keyduel/shared';
import { RecordingNotifier } from '../test/recorder.ts';
import { LobbyService } from './service.ts';
import { LobbyStore } from './store.ts';
import { toLobbyState } from './view.ts';

let store: LobbyStore;
let notifier: RecordingNotifier;
let service: LobbyService;

beforeEach(() => {
  vi.useFakeTimers();
  store = new LobbyStore();
  notifier = new RecordingNotifier();
  service = new LobbyService(store, notifier);
});

afterEach(() => {
  service.dispose();
  vi.useRealTimers();
});

function create(name = 'Anna'): { lobby: Lobby; host: Player } {
  const res = service.create(name);
  if (!res.ok) throw new Error(res.error);
  return { lobby: res.lobby, host: res.player };
}

function join(code: string, name = 'Ben'): Player {
  const res = service.join(code, name);
  if (!res.ok) throw new Error(res.error);
  return res.player;
}

describe('create / join (US-04)', () => {
  it('erstellt eine Lobby mit Host und 6-stelligem Code', () => {
    const { lobby, host } = create();
    expect(lobby.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(lobby.hostId).toBe(host.id);
    expect(lobby.phase).toBe('waiting');
    expect(store.get(lobby.code)).toBe(lobby);
  });

  it('lehnt ungültige Namen ab', () => {
    expect(service.create('')).toEqual({ ok: false, error: 'INVALID_NAME' });
    const { lobby } = create();
    expect(service.join(lobby.code, 'x'.repeat(21))).toEqual({ ok: false, error: 'INVALID_NAME' });
  });

  it('Beitritt per Code, auch kleingeschrieben', () => {
    const { lobby } = create();
    const ben = join(lobby.code.toLowerCase());
    expect(lobby.players.get(ben.id)?.name).toBe('Ben');
  });

  it('meldet NOT_FOUND für unbekannte oder ungültige Codes', () => {
    expect(service.join('ZZZZZZ', 'Ben')).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(service.join({ code: 1 }, 'Ben')).toEqual({ ok: false, error: 'NOT_FOUND' });
  });

  it('meldet FULL ab 8 Personen', () => {
    const { lobby } = create();
    for (let i = 1; i < MAX_PLAYERS; i++) join(lobby.code, `P${i}`);
    expect(service.join(lobby.code, 'Neun')).toEqual({ ok: false, error: 'FULL' });
  });
});

describe('lobby:state', () => {
  it('enthält keine Tokens', () => {
    const { lobby, host } = create();
    join(lobby.code);
    expect(JSON.stringify(toLobbyState(lobby))).not.toContain(host.token);
  });
});

describe('Verlassen und Verbindungsabbruch (§9)', () => {
  it('Host verlässt die Lobby: sie endet für alle', () => {
    const { lobby, host } = create();
    join(lobby.code);
    service.leave(lobby.code, host.id);
    expect(store.has(lobby.code)).toBe(false);
    expect(notifier.ofType('closed')).toEqual([{ type: 'closed', code: lobby.code, reason: 'HOST_LEFT' }]);
  });

  it('andere verlassen die Lobby: sie läuft weiter', () => {
    const { lobby } = create();
    const ben = join(lobby.code);
    service.leave(lobby.code, ben.id);
    expect(lobby.players.has(ben.id)).toBe(false);
    expect(store.has(lobby.code)).toBe(true);
  });

  it('Rückkehr mit Token innerhalb von 10 s', () => {
    const { lobby } = create();
    const ben = join(lobby.code);
    service.disconnect(lobby.code, ben.id);
    expect(ben.connected).toBe(false);
    vi.advanceTimersByTime(RECONNECT_GRACE_MS - 1);
    const res = service.rejoin(lobby.code, ben.token);
    expect(res.ok && res.player.id).toBe(ben.id);
    expect(ben.connected).toBe(true);
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    expect(lobby.players.has(ben.id)).toBe(true);
  });

  it('ohne Rückkehr wird die Person nach 10 s entfernt', () => {
    const { lobby } = create();
    const ben = join(lobby.code);
    service.disconnect(lobby.code, ben.id);
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    expect(lobby.players.has(ben.id)).toBe(false);
  });

  it('Host kommt nicht innerhalb von 10 s zurück: Lobby endet', () => {
    const { lobby, host } = create();
    service.disconnect(lobby.code, host.id);
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    expect(store.has(lobby.code)).toBe(false);
    expect(notifier.ofType('closed')[0]?.reason).toBe('HOST_LEFT');
  });

  it('Host lädt neu und kommt zurück: bleibt Host', () => {
    const { lobby, host } = create();
    service.disconnect(lobby.code, host.id);
    service.rejoin(lobby.code, host.token);
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    expect(store.get(lobby.code)?.hostId).toBe(host.id);
  });

  it('falsches Token wird abgelehnt', () => {
    const { lobby } = create();
    expect(service.rejoin(lobby.code, 'falsch')).toEqual({ ok: false, error: 'INVALID_TOKEN' });
    expect(service.rejoin(lobby.code, '')).toEqual({ ok: false, error: 'INVALID_TOKEN' });
    expect(service.rejoin(lobby.code, undefined)).toEqual({ ok: false, error: 'INVALID_TOKEN' });
  });
});

describe('Inaktivität (NFR-04)', () => {
  it('löscht Lobbys nach 30 min ohne Aktivität', () => {
    const { lobby } = create();
    service.sweepInactive(Date.now() + LOBBY_IDLE_MS - 1);
    expect(store.has(lobby.code)).toBe(true);
    service.sweepInactive(Date.now() + LOBBY_IDLE_MS);
    expect(store.has(lobby.code)).toBe(false);
    expect(notifier.ofType('closed')[0]?.reason).toBe('INACTIVE');
  });
});
