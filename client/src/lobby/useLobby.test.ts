// @vitest-environment jsdom
// KI-generierte Tests für useLobby. Die Erwartungen sind aus den Anforderungen
// abgeleitet (docs/requirements.md US-04, US-05, NFR-04; architecture.md §8, §9;
// docs/implementation.md "Multiplayer"), nicht aus dem Code.
// Der Socket wird durch einen einfachen Event-Emitter ersetzt, sessionStorage kommt von jsdom.

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LobbyStateEvent, RoundCountdownEvent, RoundResultsEvent, TypingStats } from '@keyduel/shared';
import { loadSession, saveSession } from '../net/session.ts';

type Handler = (...args: unknown[]) => void;

const { fakeSocket, apiMock } = vi.hoisted(() => {
  class FakeSocket {
    connected = true;
    private handlers = new Map<string, Set<Handler>>();
    on(event: string, handler: Handler) {
      if (!this.handlers.has(event)) this.handlers.set(event, new Set());
      this.handlers.get(event)!.add(handler);
      return this;
    }
    off(event: string, handler: Handler) {
      this.handlers.get(event)?.delete(handler);
      return this;
    }
    /** Simuliert ein Ereignis vom Server bzw. von Socket.IO. */
    serverEmit(event: string, ...args: unknown[]) {
      for (const h of [...(this.handlers.get(event) ?? [])]) h(...args);
    }
    listenerCount(event?: string) {
      if (event) return this.handlers.get(event)?.size ?? 0;
      let n = 0;
      for (const set of this.handlers.values()) n += set.size;
      return n;
    }
    reset() {
      this.connected = true;
      this.handlers.clear();
    }
  }
  return {
    fakeSocket: new FakeSocket(),
    apiMock: {
      create: vi.fn(),
      join: vi.fn(),
      rejoin: vi.fn(),
      leave: vi.fn(),
      startRound: vi.fn(),
      sendResult: vi.fn(),
    },
  };
});

vi.mock('../net/socket.ts', () => ({
  getSocket: () => fakeSocket,
  api: apiMock,
}));

// Import erst nach vi.mock (vi.mock wird ohnehin nach oben gezogen).
import { useLobby } from './useLobby.ts';

// Korrigiert (T-2): die AI hatte 'AB12CD' gewählt, '1' kommt im Code-Alphabet nicht vor.
const CODE = 'AB23CD';
const OTHER_CODE = 'ZZ99ZZ';

function lobbyState(code: string, overrides: Partial<LobbyStateEvent> = {}): LobbyStateEvent {
  return {
    code,
    phase: 'waiting',
    hostId: 'p1',
    players: [
      { id: 'p1', name: 'Anna', connected: true },
      { id: 'p2', name: 'Ben', connected: true },
    ],
    ...overrides,
  } as LobbyStateEvent;
}

const COUNTDOWN: RoundCountdownEvent = {
  roundNr: 1,
  words: ['the', 'cat', 'sat'],
  countdownMs: 3_000,
  durationMs: 30_000,
};

const RESULTS: RoundResultsEvent = {
  roundNr: 1,
  ranking: [{ playerId: 'p1', name: 'Anna', result: null }],
};

const STATS: TypingStats = { correctChars: 11, incorrectChars: 0, keystrokes: 11, errorKeystrokes: 0 };

function emit(event: string, ...args: unknown[]) {
  act(() => fakeSocket.serverEmit(event, ...args));
}

/** Lässt ausstehende Promises (z. B. rejoin) durchlaufen. */
async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  fakeSocket.reset();
  sessionStorage.clear();
  for (const fn of Object.values(apiMock)) fn.mockReset();
  apiMock.leave.mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useLobby – Beitritt per Link (US-04)', () => {
  it('US-04: ohne gespeicherte Sitzung wird nach einem Namen gefragt, ohne rejoin', async () => {
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status).toEqual({ kind: 'needName' }));
    expect(apiMock.rejoin).not.toHaveBeenCalled();
    expect(result.current.playerId).toBeNull();
  });

  it('US-04: solange keine Verbindung besteht, ist der Status "connecting", nach connect "needName"', async () => {
    fakeSocket.connected = false;
    const { result } = renderHook(() => useLobby(CODE));
    expect(result.current.status).toEqual({ kind: 'connecting' });

    act(() => {
      fakeSocket.connected = true;
      fakeSocket.serverEmit('connect');
    });
    await waitFor(() => expect(result.current.status).toEqual({ kind: 'needName' }));
  });

  it('US-04: erfolgreicher Beitritt speichert das Token im sessionStorage und setzt Status und playerId', async () => {
    apiMock.join.mockResolvedValue({ ok: true, playerId: 'p2', token: 'tok-2' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('needName'));

    let error: unknown = 'unset';
    await act(async () => {
      error = await result.current.join('Ben');
    });

    expect(apiMock.join).toHaveBeenCalledWith(CODE, 'Ben');
    expect(error).toBeNull();
    expect(result.current.status).toEqual({ kind: 'joined' });
    expect(result.current.playerId).toBe('p2');
    expect(loadSession()).toEqual({ code: CODE, token: 'tok-2' });
  });

  it('US-04: Lobby existiert nicht (NOT_FOUND) führt zu einer Fehlermeldung und speichert nichts', async () => {
    apiMock.join.mockResolvedValue({ ok: false, error: 'NOT_FOUND' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('needName'));

    let error: unknown;
    await act(async () => {
      error = await result.current.join('Ben');
    });

    expect(error).toBe('NOT_FOUND');
    expect(result.current.status).toEqual({ kind: 'failed', error: 'NOT_FOUND' });
    expect(result.current.playerId).toBeNull();
    expect(loadSession()).toBeNull();
  });

  it('US-04: volle Lobby (FULL, 8 Personen) führt zu einer Fehlermeldung', async () => {
    apiMock.join.mockResolvedValue({ ok: false, error: 'FULL' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('needName'));

    let error: unknown;
    await act(async () => {
      error = await result.current.join('Ben');
    });

    expect(error).toBe('FULL');
    expect(result.current.status).toEqual({ kind: 'failed', error: 'FULL' });
    expect(loadSession()).toBeNull();
  });

  it('US-04: ungültiger Name (INVALID_NAME) liefert den Fehler, man darf es aber erneut versuchen', async () => {
    apiMock.join.mockResolvedValue({ ok: false, error: 'INVALID_NAME' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('needName'));

    let error: unknown;
    await act(async () => {
      error = await result.current.join('x'.repeat(21));
    });

    expect(error).toBe('INVALID_NAME');
    expect(result.current.status).toEqual({ kind: 'needName' });
    expect(loadSession()).toBeNull();
  });

  it('US-04: keine Antwort vom Server (TIMEOUT) beim Beitritt liefert TIMEOUT und tritt nicht bei', async () => {
    apiMock.join.mockResolvedValue({ ok: false, error: 'TIMEOUT' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('needName'));

    let error: unknown;
    await act(async () => {
      error = await result.current.join('Ben');
    });

    expect(error).toBe('TIMEOUT');
    expect(result.current.status.kind).not.toBe('joined');
    expect(result.current.playerId).toBeNull();
    expect(loadSession()).toBeNull();
  });

  it('US-04: lobby:state der eigenen Lobby wird übernommen (Mitgliederliste für alle)', async () => {
    const { result } = renderHook(() => useLobby(CODE));
    const state = lobbyState(CODE);
    emit('lobby:state', state);
    expect(result.current.lobby).toEqual(state);
    expect(result.current.lobby?.players).toHaveLength(2);
  });

  it('US-04: lobby:state einer anderen Lobby wird ignoriert', async () => {
    const { result } = renderHook(() => useLobby(CODE));
    const own = lobbyState(CODE);
    emit('lobby:state', own);
    emit('lobby:state', lobbyState(OTHER_CODE, { hostId: 'x9' }));
    expect(result.current.lobby).toEqual(own);
  });

  it('US-04: lobby:state einer anderen Lobby setzt auch keinen Anfangszustand', async () => {
    const { result } = renderHook(() => useLobby(CODE));
    emit('lobby:state', lobbyState(OTHER_CODE));
    expect(result.current.lobby).toBeNull();
  });
});

describe('useLobby – Rückkehr nach Neuladen / Verbindungsabbruch (architecture.md §9)', () => {
  it('US-05: mit gespeichertem Token derselben Lobby wird automatisch per rejoin zurückgekehrt', async () => {
    saveSession({ code: CODE, token: 'tok-1' });
    apiMock.rejoin.mockResolvedValue({ ok: true, playerId: 'p1' });

    const { result } = renderHook(() => useLobby(CODE));

    await waitFor(() => expect(result.current.status).toEqual({ kind: 'joined' }));
    expect(apiMock.rejoin).toHaveBeenCalledWith(CODE, 'tok-1');
    expect(result.current.playerId).toBe('p1');
    expect(apiMock.join).not.toHaveBeenCalled();
  });

  it('US-05: Token einer anderen Lobby wird nicht für rejoin verwendet', async () => {
    saveSession({ code: OTHER_CODE, token: 'tok-x' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status).toEqual({ kind: 'needName' }));
    expect(apiMock.rejoin).not.toHaveBeenCalled();
  });

  it('US-05: ungültiges Token (INVALID_TOKEN) löscht die Sitzung und fragt nach einem Namen', async () => {
    saveSession({ code: CODE, token: 'alt' });
    apiMock.rejoin.mockResolvedValue({ ok: false, error: 'INVALID_TOKEN' });

    const { result } = renderHook(() => useLobby(CODE));

    await waitFor(() => expect(result.current.status).toEqual({ kind: 'needName' }));
    expect(loadSession()).toBeNull();
    expect(result.current.playerId).toBeNull();
  });

  it('US-04: rejoin in eine nicht mehr existierende Lobby (NOT_FOUND) zeigt einen Fehler und löscht die Sitzung', async () => {
    saveSession({ code: CODE, token: 'tok-1' });
    apiMock.rejoin.mockResolvedValue({ ok: false, error: 'NOT_FOUND' });

    const { result } = renderHook(() => useLobby(CODE));

    await waitFor(() => expect(result.current.status).toEqual({ kind: 'failed', error: 'NOT_FOUND' }));
    expect(loadSession()).toBeNull();
    expect(result.current.playerId).toBeNull();
  });

  it('US-05: keine Antwort beim rejoin (TIMEOUT) zeigt einen Fehler, behält aber das Token für einen neuen Versuch', async () => {
    saveSession({ code: CODE, token: 'tok-1' });
    apiMock.rejoin.mockResolvedValue({ ok: false, error: 'TIMEOUT' });

    const { result } = renderHook(() => useLobby(CODE));

    await waitFor(() => expect(result.current.status).toEqual({ kind: 'failed', error: 'TIMEOUT' }));
    expect(loadSession()).toEqual({ code: CODE, token: 'tok-1' });
  });

  it('US-05: Verbindungsabbruch setzt online auf false, Wiederverbinden kehrt mit dem Token zurück', async () => {
    apiMock.join.mockResolvedValue({ ok: true, playerId: 'p2', token: 'tok-2' });
    apiMock.rejoin.mockResolvedValue({ ok: true, playerId: 'p2' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('needName'));
    await act(async () => {
      await result.current.join('Ben');
    });
    expect(result.current.online).toBe(true);

    act(() => {
      fakeSocket.connected = false;
      fakeSocket.serverEmit('disconnect');
    });
    expect(result.current.online).toBe(false);
    // Kurzer Abbruch: man bleibt in der Lobby (10 s Gnadenfrist auf dem Server)
    expect(result.current.status).toEqual({ kind: 'joined' });

    act(() => {
      fakeSocket.connected = true;
      fakeSocket.serverEmit('connect');
    });
    await flush();

    await waitFor(() => expect(result.current.online).toBe(true));
    expect(apiMock.rejoin).toHaveBeenCalledWith(CODE, 'tok-2');
    expect(result.current.status).toEqual({ kind: 'joined' });
    expect(result.current.playerId).toBe('p2');
  });

  it('US-05: Antwort auf rejoin nach dem Aushängen wird nicht mehr verarbeitet (Sitzung bleibt unverändert)', async () => {
    saveSession({ code: CODE, token: 'tok-1' });
    let resolve!: (v: unknown) => void;
    apiMock.rejoin.mockReturnValue(new Promise((r) => (resolve = r)));

    const { unmount } = renderHook(() => useLobby(CODE));
    unmount();
    await act(async () => {
      resolve({ ok: false, error: 'INVALID_TOKEN' });
      await Promise.resolve();
    });
    // Nach dem Aushängen darf der Hook nicht mehr in den Speicher eingreifen.
    expect(loadSession()).toEqual({ code: CODE, token: 'tok-1' });
  });
});

describe('useLobby – Runde und Rangliste (US-05)', () => {
  it('US-05: round:countdown legt die Runde mit denselben Wörtern und gemeinsamem Startzeitpunkt an', async () => {
    vi.spyOn(performance, 'now').mockReturnValue(10_000);
    const { result } = renderHook(() => useLobby(CODE));

    emit('round:countdown', COUNTDOWN);

    expect(result.current.round).not.toBeNull();
    expect(result.current.round?.words).toEqual(['the', 'cat', 'sat']);
    expect(result.current.round?.roundNr).toBe(1);
    expect(result.current.round?.durationMs).toBe(30_000);
    // startAt = Empfangszeitpunkt + 3000 ms (implementation.md "Ablauf einer Runde im Client")
    expect(result.current.round?.startAt).toBe(13_000);
  });

  it('US-05: round:results liefert die Rangliste', async () => {
    const { result } = renderHook(() => useLobby(CODE));
    emit('round:countdown', COUNTDOWN);
    emit('round:results', RESULTS);
    expect(result.current.results).toEqual(RESULTS);
  });

  it('US-05: eine neue Runde (neuer Countdown) setzt die alte Rangliste zurück und bringt neue Wörter', async () => {
    const { result } = renderHook(() => useLobby(CODE));
    emit('round:countdown', COUNTDOWN);
    emit('round:results', RESULTS);
    expect(result.current.results).not.toBeNull();

    emit('round:countdown', { ...COUNTDOWN, roundNr: 2, words: ['new', 'words'] });

    expect(result.current.results).toBeNull();
    expect(result.current.round?.roundNr).toBe(2);
    expect(result.current.round?.words).toEqual(['new', 'words']);
  });

  it('US-05: startRound gibt bei Erfolg null zurück', async () => {
    apiMock.startRound.mockResolvedValue({ ok: true });
    const { result } = renderHook(() => useLobby(CODE));
    let error: unknown = 'unset';
    await act(async () => {
      error = await result.current.startRound();
    });
    expect(apiMock.startRound).toHaveBeenCalledTimes(1);
    expect(error).toBeNull();
  });

  // Zusammengefasst (T-3): Die AI hatte je einen Test für NOT_HOST, NOT_ENOUGH_PLAYERS und TOO_LATE,
  // benannt nach den Server-Regeln. Der Hook reicht die Codes aber nur durch; die Regeln selbst
  // prüfen round/service.test.ts und gateway.test.ts.
  it.each(['NOT_HOST', 'NOT_ENOUGH_PLAYERS', 'TIMEOUT'])('US-05: startRound reicht den Fehler %s unverändert weiter', async (code) => {
    apiMock.startRound.mockResolvedValue({ ok: false, error: code });
    const { result } = renderHook(() => useLobby(CODE));
    let error: unknown;
    await act(async () => {
      error = await result.current.startRound();
    });
    expect(error).toBe(code);
  });

  it('US-05: sendResult schickt Rundennummer und Zähler und gibt bei Erfolg null zurück', async () => {
    apiMock.sendResult.mockResolvedValue({ ok: true });
    const { result } = renderHook(() => useLobby(CODE));
    let error: unknown = 'unset';
    await act(async () => {
      error = await result.current.sendResult(1, STATS);
    });
    expect(apiMock.sendResult).toHaveBeenCalledWith(1, STATS);
    expect(error).toBeNull();
  });
});

// Bug B-04 (docs/review.md): socket.io-client schickt während eines Abbruchs gepufferte Nachrichten
// beim Neuverbinden VOR dem connect-Event, also vor lobby:rejoin. Der Server kennt die neue
// Verbindung dann noch nicht und antwortet NOT_IN_LOBBY. Das Ergebnis ging verloren.
describe('useLobby – Ergebnis bei Verbindungsabbruch (US-05)', () => {
  it.each(['NOT_IN_LOBBY', 'TIMEOUT'])('US-05: nach %s wird das Ergebnis nach dem Wiederverbinden erneut geschickt', async (code) => {
    saveSession({ code: CODE, token: 'tok-2' });
    apiMock.rejoin.mockResolvedValue({ ok: true, playerId: 'p2' });
    apiMock.sendResult.mockResolvedValueOnce({ ok: false, error: code }).mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status).toEqual({ kind: 'joined' }));

    let error: unknown = 'unset';
    await act(async () => {
      error = await result.current.sendResult(1, STATS);
    });
    expect(error).toBeNull(); // kein irreführendes "Du bist nicht mehr in dieser Lobby"

    emit('connect');
    await waitFor(() => expect(apiMock.sendResult).toHaveBeenCalledTimes(2));
    expect(apiMock.sendResult).toHaveBeenLastCalledWith(1, STATS);
  });

  it('US-05: andere Fehler (z. B. TOO_LATE) werden gemeldet und nicht wiederholt', async () => {
    saveSession({ code: CODE, token: 'tok-2' });
    apiMock.rejoin.mockResolvedValue({ ok: true, playerId: 'p2' });
    apiMock.sendResult.mockResolvedValue({ ok: false, error: 'TOO_LATE' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status).toEqual({ kind: 'joined' }));
    let error: unknown;
    await act(async () => {
      error = await result.current.sendResult(1, STATS);
    });
    expect(error).toBe('TOO_LATE');
    emit('connect');
    await flush();
    expect(apiMock.sendResult).toHaveBeenCalledTimes(1);
  });
});

describe('useLobby – Lobby endet / Verlassen (US-05, NFR-04)', () => {
  it('US-05: lobby:closed (HOST_LEFT) beendet die Lobby für alle und löscht die Sitzung', async () => {
    saveSession({ code: CODE, token: 'tok-1' });
    apiMock.rejoin.mockResolvedValue({ ok: true, playerId: 'p2' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('joined'));

    emit('lobby:closed', { reason: 'HOST_LEFT' });

    expect(result.current.status).toEqual({ kind: 'closed', reason: 'HOST_LEFT' });
    expect(loadSession()).toBeNull();
  });

  it('US-05: lobby:closed wegen Inaktivität (INACTIVE) wird mit Grund angezeigt', async () => {
    const { result } = renderHook(() => useLobby(CODE));
    emit('lobby:closed', { reason: 'INACTIVE' });
    expect(result.current.status).toEqual({ kind: 'closed', reason: 'INACTIVE' });
  });

  it('US-05: nach lobby:closed führt ein Wiederverbinden nicht zurück in die Lobby (kein rejoin)', async () => {
    saveSession({ code: CODE, token: 'tok-1' });
    apiMock.rejoin.mockResolvedValue({ ok: true, playerId: 'p2' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('joined'));
    apiMock.rejoin.mockClear();

    emit('lobby:closed', { reason: 'HOST_LEFT' });
    act(() => fakeSocket.serverEmit('connect'));
    await flush();

    expect(apiMock.rejoin).not.toHaveBeenCalled();
    expect(result.current.status).toEqual({ kind: 'closed', reason: 'HOST_LEFT' });
  });

  it('US-05: leave löscht die Sitzung und meldet das Verlassen an den Server', async () => {
    saveSession({ code: CODE, token: 'tok-1' });
    apiMock.rejoin.mockResolvedValue({ ok: true, playerId: 'p1' });
    const { result } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('joined'));

    await act(async () => {
      await result.current.leave();
    });

    expect(apiMock.leave).toHaveBeenCalledTimes(1);
    expect(loadSession()).toBeNull();
  });

  it('NFR-04: das Aushängen entfernt alle Socket-Listener, spätere Ereignisse wirken nicht mehr', async () => {
    const { result, unmount } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('needName'));
    expect(fakeSocket.listenerCount()).toBeGreaterThan(0);

    unmount();

    expect(fakeSocket.listenerCount()).toBe(0);
  });

  it('NFR-04: das Aushängen meldet die Person nicht aktiv ab (kein lobby:leave, Sitzung bleibt für Neuladen)', async () => {
    saveSession({ code: CODE, token: 'tok-1' });
    apiMock.rejoin.mockResolvedValue({ ok: true, playerId: 'p1' });
    const { result, unmount } = renderHook(() => useLobby(CODE));
    await waitFor(() => expect(result.current.status.kind).toBe('joined'));

    unmount();

    expect(apiMock.leave).not.toHaveBeenCalled();
    expect(loadSession()).toEqual({ code: CODE, token: 'tok-1' });
  });

  it('US-04: Wechsel auf einen anderen Lobby-Code meldet die Listener der alten Lobby ab', async () => {
    const { result, rerender } = renderHook(({ code }) => useLobby(code), { initialProps: { code: CODE } });
    await waitFor(() => expect(result.current.status.kind).toBe('needName'));
    const before = fakeSocket.listenerCount();

    rerender({ code: OTHER_CODE });
    await flush();

    // Keine doppelten Listener nach dem Wechsel
    expect(fakeSocket.listenerCount()).toBe(before);
    emit('lobby:state', lobbyState(CODE));
    expect(result.current.lobby).toBeNull();
    emit('lobby:state', lobbyState(OTHER_CODE));
    expect(result.current.lobby?.code).toBe(OTHER_CODE);
  });
});
