// Integrationstest: echter Server auf freiem Port, echte Socket.IO-Clients.
// Prüft die Demo aus docs/mvp.md über das Netzwerk (ohne Browser).

import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  LobbyClosedEvent,
  LobbyStateEvent,
  RoundCountdownEvent,
  RoundResultsEvent,
  ServerToClientEvents,
} from '@keyduel/shared';
import { createKeyDuelServer, type KeyDuelServer } from './app.ts';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const ORIGIN = 'http://localhost:5173';
let server: KeyDuelServer;
let url: string;
const clients: Client[] = [];

beforeEach(async () => {
  server = createKeyDuelServer({ clientOrigin: ORIGIN });
  await new Promise<void>((resolve) => server.httpServer.listen(0, resolve));
  url = `http://localhost:${(server.httpServer.address() as AddressInfo).port}`;
});

afterEach(async () => {
  for (const c of clients.splice(0)) c.disconnect();
  await server.close();
});

async function client(origin?: string): Promise<Client> {
  const socket: Client = connect(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    extraHeaders: origin ? { origin } : {},
  });
  clients.push(socket);
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  return socket;
}

/** Wartet auf das nächste Event, das `match` erfüllt. */
function next<E extends keyof ServerToClientEvents>(
  socket: Client,
  event: E,
  match: (payload: Parameters<ServerToClientEvents[E]>[0]) => boolean = () => true,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve) => {
    const listener = (payload: Parameters<ServerToClientEvents[E]>[0]) => {
      if (!match(payload)) return;
      socket.off(event, listener as never);
      resolve(payload);
    };
    socket.on(event, listener as never);
  });
}

describe('Gateway', () => {
  it('Demo: Lobby erstellen, beitreten, Runde spielen, Rangliste, zweite Runde', async () => {
    const anna = await client();
    const ben = await client();

    const created = await anna.emitWithAck('lobby:create', { name: 'Anna' });
    if (!created.ok) throw new Error(created.error);
    expect(created.code).toMatch(/^[A-Z2-9]{6}$/);

    const annaSeesBen = next(anna, 'lobby:state', (s: LobbyStateEvent) => s.players.length === 2);
    const joined = await ben.emitWithAck('lobby:join', { code: created.code, name: 'Ben' });
    expect(joined.ok).toBe(true);
    const state = await annaSeesBen;
    expect(state.players.map((p) => p.name)).toEqual(['Anna', 'Ben']);
    expect(JSON.stringify(state)).not.toContain(created.token);

    // Nur der Host darf starten
    expect(await ben.emitWithAck('round:start', {})).toEqual({ ok: false, error: 'NOT_HOST' });

    const annaCountdown = next(anna, 'round:countdown');
    const benCountdown = next(ben, 'round:countdown');
    expect(await anna.emitWithAck('round:start', {})).toEqual({ ok: true });
    const [c1, c2] = (await Promise.all([annaCountdown, benCountdown])) as RoundCountdownEvent[];
    expect(c1?.words).toEqual(c2?.words);
    expect(c1?.words.length).toBeGreaterThan(0);

    // Ergebnisse werden erst nach dem Countdown angenommen
    await next(anna, 'lobby:state', (s: LobbyStateEvent) => s.phase === 'running');
    const results = next(ben, 'round:results') as Promise<RoundResultsEvent>;
    const stats = (correctChars: number) => ({ correctChars, incorrectChars: 0, keystrokes: correctChars, errorKeystrokes: 0 });
    expect(await anna.emitWithAck('round:result', { roundNr: 1, stats: stats(100) })).toEqual({ ok: true });
    expect(await ben.emitWithAck('round:result', { roundNr: 1, stats: stats(150) })).toEqual({ ok: true });
    const { ranking } = await results;
    expect(ranking.map((e) => [e.name, e.result?.wpm])).toEqual([
      ['Ben', 60],
      ['Anna', 40],
    ]);

    // Zweite Runde
    expect(await anna.emitWithAck('round:start', {})).toEqual({ ok: true });
  }, 15_000);

  it('Host verlässt die Lobby: alle bekommen lobby:closed', async () => {
    const anna = await client();
    const ben = await client();
    const created = await anna.emitWithAck('lobby:create', { name: 'Anna' });
    if (!created.ok) throw new Error(created.error);
    await ben.emitWithAck('lobby:join', { code: created.code, name: 'Ben' });
    const closed = next(ben, 'lobby:closed') as Promise<LobbyClosedEvent>;
    await anna.emitWithAck('lobby:leave', {});
    expect(await closed).toEqual({ reason: 'HOST_LEFT' });
    expect(await ben.emitWithAck('round:start', {})).toEqual({ ok: false, error: 'NOT_IN_LOBBY' });
  });

  it('Neu laden: mit Token zurück in die Lobby, weiterhin Host', async () => {
    const first = await client();
    const created = await first.emitWithAck('lobby:create', { name: 'Anna' });
    if (!created.ok) throw new Error(created.error);
    first.disconnect();
    const second = await client();
    const rejoined = await second.emitWithAck('lobby:rejoin', { code: created.code, token: created.token });
    expect(rejoined).toEqual({ ok: true, playerId: created.playerId });
    expect(await second.emitWithAck('lobby:rejoin', { code: created.code, token: 'falsch' })).toEqual({
      ok: false,
      error: 'INVALID_TOKEN',
    });
  });

  // Bug B-02 (docs/review.md): Nach dem Neuladen fehlte im Client die laufende Runde.
  it('US-05: Neu laden während der Runde: Teilnehmende bekommen die Runde erneut und können werten', async () => {
    const anna = await client();
    const ben = await client();
    const created = await anna.emitWithAck('lobby:create', { name: 'Anna' });
    if (!created.ok) throw new Error(created.error);
    const joined = await ben.emitWithAck('lobby:join', { code: created.code, name: 'Ben' });
    if (!joined.ok) throw new Error(joined.error);
    const first = next(ben, 'round:countdown') as Promise<RoundCountdownEvent>;
    await anna.emitWithAck('round:start', {});
    const { words } = await first;

    ben.disconnect(); // Ben lädt die Seite neu
    const benAgain = await client();
    const again = next(benAgain, 'round:countdown') as Promise<RoundCountdownEvent>;
    expect(await benAgain.emitWithAck('lobby:rejoin', { code: created.code, token: joined.token })).toEqual({
      ok: true,
      playerId: joined.playerId,
    });
    const resent = await again;
    expect(resent.roundNr).toBe(1);
    expect(resent.words).toEqual(words);
    expect(resent.countdownMs).toBeLessThanOrEqual(3_000); // Restzeit bis zum Start, nicht wieder volle 3 s
  });

  it('ungültige Payloads führen zu Fehlercodes statt Absturz', async () => {
    const socket = await client();
    expect(await socket.emitWithAck('lobby:create', null as never)).toEqual({ ok: false, error: 'INVALID_NAME' });
    expect(await socket.emitWithAck('lobby:join', { code: 42, name: {} } as never)).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await socket.emitWithAck('round:result', 'x' as never)).toEqual({ ok: false, error: 'NOT_IN_LOBBY' });
  });

  it('Verbindungen von fremden Webseiten werden abgelehnt', async () => {
    await expect(client('https://evil.example')).rejects.toThrow();
    await expect(client(ORIGIN)).resolves.toBeDefined();
  });
});
