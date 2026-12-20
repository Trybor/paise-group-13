import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COUNTDOWN_MS,
  RECONNECT_GRACE_MS,
  RESULT_GRACE_MS,
  ROUND_DURATION_MS,
  type Lobby,
  type Player,
  type TypingStats,
} from '@keyduel/shared';
import { LobbyService } from '../lobby/service.ts';
import { LobbyStore } from '../lobby/store.ts';
import { RecordingNotifier } from '../test/recorder.ts';
import { RoundService } from './service.ts';

let notifier: RecordingNotifier;
let lobbies: LobbyService;
let rounds: RoundService;
let wordCalls = 0;

beforeEach(() => {
  vi.useFakeTimers();
  const store = new LobbyStore();
  notifier = new RecordingNotifier();
  wordCalls = 0;
  rounds = new RoundService(store, notifier, () => [`words${++wordCalls}`]);
  lobbies = new LobbyService(store, notifier, rounds);
});

afterEach(() => {
  rounds.dispose();
  lobbies.dispose();
  vi.useRealTimers();
});

function setup(guests = ['Ben']): { lobby: Lobby; host: Player; others: Player[] } {
  const created = lobbies.create('Anna');
  if (!created.ok) throw new Error(created.error);
  const others = guests.map((name) => {
    const res = lobbies.join(created.lobby.code, name);
    if (!res.ok) throw new Error(res.error);
    return res.player;
  });
  return { lobby: created.lobby, host: created.player, others };
}

const stats = (correctChars: number, keystrokes = correctChars, errorKeystrokes = 0): TypingStats => ({
  correctChars,
  incorrectChars: 0,
  keystrokes,
  errorKeystrokes,
});

/** Countdown und Runde ablaufen lassen, damit Ergebnisse angenommen werden. */
function toRunning() {
  vi.advanceTimersByTime(COUNTDOWN_MS);
}

describe('round:start (US-05)', () => {
  it('nur der Host kann starten', () => {
    const { lobby, others } = setup();
    expect(rounds.start(lobby.code, others[0]!.id)).toEqual({ ok: false, error: 'NOT_HOST' });
  });

  it('erst ab 2 verbundenen Personen', () => {
    const { lobby, host, others } = setup();
    lobbies.disconnect(lobby.code, others[0]!.id);
    expect(rounds.start(lobby.code, host.id)).toEqual({ ok: false, error: 'NOT_ENOUGH_PLAYERS' });
  });

  it('startet Countdown mit denselben Wörtern für alle, dann running', () => {
    const { lobby, host, others } = setup();
    expect(rounds.start(lobby.code, host.id)).toEqual({ ok: true });
    expect(lobby.phase).toBe('countdown');
    expect(lobby.round?.words).toEqual(['words1']);
    expect(lobby.round?.participantIds).toEqual([host.id, others[0]!.id]);
    expect(notifier.ofType('countdown')).toHaveLength(1);
    toRunning();
    expect(lobby.phase).toBe('running');
  });

  it('kein zweiter Start während einer Runde', () => {
    const { lobby, host } = setup();
    rounds.start(lobby.code, host.id);
    expect(rounds.start(lobby.code, host.id)).toEqual({ ok: false, error: 'WRONG_PHASE' });
  });
});

describe('round:result und Rangliste', () => {
  it('sortiert nach WPM, bei Gleichstand nach Genauigkeit', () => {
    const { lobby, host, others } = setup(['Ben', 'Cem']);
    rounds.start(lobby.code, host.id);
    toRunning();
    rounds.submit(lobby.code, host.id, 1, stats(100, 110, 10)); // gleich schnell, ungenauer
    rounds.submit(lobby.code, others[0]!.id, 1, stats(150));
    rounds.submit(lobby.code, others[1]!.id, 1, stats(100));
    const [results] = notifier.ofType('results');
    expect(results?.ranking.map((e) => e.name)).toEqual(['Ben', 'Cem', 'Anna']);
    expect(results?.ranking[0]?.result?.wpm).toBe(60); // 150 / 5 / 0,5 min
    expect(lobby.phase).toBe('results');
  });

  it('wartet auf alle, nach Ablauf der Frist stehen Fehlende ohne Wertung am Ende', () => {
    const { lobby, host, others } = setup();
    rounds.start(lobby.code, host.id);
    toRunning();
    rounds.submit(lobby.code, others[0]!.id, 1, stats(50));
    expect(notifier.ofType('results')).toHaveLength(0);
    vi.advanceTimersByTime(ROUND_DURATION_MS + RESULT_GRACE_MS);
    const ranking = notifier.ofType('results')[0]?.ranking;
    expect(ranking?.map((e) => [e.name, e.result === null])).toEqual([
      ['Ben', false],
      ['Anna', true],
    ]);
  });

  it('nach der Frist kommt TOO_LATE', () => {
    const { lobby, host } = setup();
    rounds.start(lobby.code, host.id);
    vi.advanceTimersByTime(COUNTDOWN_MS + ROUND_DURATION_MS + RESULT_GRACE_MS);
    expect(rounds.submit(lobby.code, host.id, 1, stats(10))).toEqual({ ok: false, error: 'TOO_LATE' });
  });

  it('prüft Runde, Teilnahme und Zähler', () => {
    const { lobby, host } = setup();
    rounds.start(lobby.code, host.id);
    toRunning();
    const late = lobbies.join(lobby.code, 'Dana');
    if (!late.ok) throw new Error(late.error);
    expect(rounds.submit(lobby.code, host.id, 2, stats(10))).toEqual({ ok: false, error: 'WRONG_ROUND' });
    expect(rounds.submit(lobby.code, host.id, '1', stats(10))).toEqual({ ok: false, error: 'WRONG_ROUND' });
    expect(rounds.submit(lobby.code, late.player.id, 1, stats(10))).toEqual({ ok: false, error: 'NOT_PARTICIPANT' });
    expect(rounds.submit(lobby.code, host.id, 1, { correctChars: -1 })).toEqual({ ok: false, error: 'INVALID_INPUT' });
  });

  it('das erste Ergebnis gilt', () => {
    // Ben schickt nichts, damit die Runde nach Annas Ergebnis noch läuft.
    const { lobby, host } = setup();
    rounds.start(lobby.code, host.id);
    toRunning();
    rounds.submit(lobby.code, host.id, 1, stats(10));
    expect(rounds.submit(lobby.code, host.id, 1, stats(500))).toEqual({ ok: true });
    expect(lobby.round?.results.get(host.id)?.correctChars).toBe(10);
  });

  // Bug B-03 (docs/review.md): Zusatzfelder des Clients wurden mitgespeichert (NFR-04).
  it('NFR-04: speichert nur die vier Zähler, keine Zusatzfelder des Clients', () => {
    const { lobby, host } = setup();
    rounds.start(lobby.code, host.id);
    toRunning();
    rounds.submit(lobby.code, host.id, 1, { ...stats(10), extra: 'x'.repeat(5_000) });
    expect(lobby.round?.results.get(host.id)).toEqual(stats(10));
  });
});

describe('Sonderfälle (§9)', () => {
  it('wer die Lobby verlässt, blockiert die Rangliste nicht', () => {
    const { lobby, host, others } = setup();
    rounds.start(lobby.code, host.id);
    toRunning();
    rounds.submit(lobby.code, host.id, 1, stats(50));
    lobbies.leave(lobby.code, others[0]!.id);
    const ranking = notifier.ofType('results')[0]?.ranking;
    expect(ranking?.map((e) => e.name)).toEqual(['Anna']);
  });

  it('Verbindungsabbruch: Runde läuft weiter, Person kann nach Rückkehr noch senden', () => {
    const { lobby, host, others } = setup();
    const ben = others[0]!;
    rounds.start(lobby.code, host.id);
    toRunning();
    lobbies.disconnect(lobby.code, ben.id);
    rounds.submit(lobby.code, host.id, 1, stats(50));
    expect(lobby.phase).toBe('running');
    lobbies.rejoin(lobby.code, ben.token);
    rounds.submit(lobby.code, ben.id, 1, stats(60));
    expect(notifier.ofType('results')[0]?.ranking.map((e) => e.name)).toEqual(['Ben', 'Anna']);
  });

  it('Verbindungsabbruch ohne Rückkehr: Rangliste nach Ablauf der Gnadenfrist', () => {
    const { lobby, host, others } = setup();
    rounds.start(lobby.code, host.id);
    toRunning();
    rounds.submit(lobby.code, host.id, 1, stats(50));
    lobbies.disconnect(lobby.code, others[0]!.id);
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    expect(notifier.ofType('results')[0]?.ranking.map((e) => e.name)).toEqual(['Anna']);
  });

  it('Host verlässt während der Runde: Lobby endet, keine Rangliste mehr', () => {
    const { lobby, host } = setup();
    rounds.start(lobby.code, host.id);
    lobbies.leave(lobby.code, host.id);
    vi.advanceTimersByTime(COUNTDOWN_MS + ROUND_DURATION_MS + RESULT_GRACE_MS);
    expect(notifier.ofType('closed')).toHaveLength(1);
    expect(notifier.ofType('results')).toHaveLength(0);
  });

  it('weitere Runde mit neuen Wörtern', () => {
    const { lobby, host, others } = setup();
    rounds.start(lobby.code, host.id);
    toRunning();
    rounds.submit(lobby.code, host.id, 1, stats(10));
    rounds.submit(lobby.code, others[0]!.id, 1, stats(10));
    expect(rounds.start(lobby.code, host.id)).toEqual({ ok: true });
    expect(lobby.round?.nr).toBe(2);
    expect(lobby.round?.words).toEqual(['words2']);
  });
});
