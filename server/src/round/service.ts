// RoundService (architecture.md §6): Runde starten, Countdown, Ergebnisse
// sammeln, Rangliste bilden. Regeln aus US-05 und architecture.md §9.

import {
  COUNTDOWN_MS,
  MIN_PLAYERS,
  RESULT_GRACE_MS,
  ROUND_DURATION_MS,
  WORDS_PER_TEST,
  isValidStats,
  randomWords,
  summarize,
  type Ack,
  type Lobby,
  type RankingEntry,
  type Round,
} from '@keyduel/shared';
import type { LobbyHooks } from '../lobby/service.ts';
import type { LobbyStore } from '../lobby/store.ts';
import type { Notifier } from '../notifier.ts';

type Timer = ReturnType<typeof setTimeout>;

export class RoundService implements LobbyHooks {
  /** Timer der laufenden Runde je Lobby. */
  private readonly timers = new Map<string, Timer[]>();

  constructor(
    private readonly store: LobbyStore,
    private readonly notifier: Notifier,
    private readonly nextWords: () => string[] = () => randomWords(WORDS_PER_TEST),
  ) {}

  /** Nur der Host, nur ab 2 verbundenen Personen, nicht während einer Runde. */
  start(code: string, playerId: string): Ack {
    const lobby = this.store.get(code);
    if (!lobby?.players.has(playerId)) return { ok: false, error: 'NOT_IN_LOBBY' };
    if (lobby.hostId !== playerId) return { ok: false, error: 'NOT_HOST' };
    if (lobby.phase !== 'waiting' && lobby.phase !== 'results') return { ok: false, error: 'WRONG_PHASE' };
    const participants = [...lobby.players.values()].filter((p) => p.connected);
    if (participants.length < MIN_PLAYERS) return { ok: false, error: 'NOT_ENOUGH_PLAYERS' };

    const round: Round = {
      nr: (lobby.round?.nr ?? 0) + 1,
      words: this.nextWords(),
      participantIds: participants.map((p) => p.id),
      startAt: Date.now() + COUNTDOWN_MS,
      durationMs: ROUND_DURATION_MS,
      results: new Map(),
    };
    lobby.round = round;
    lobby.phase = 'countdown';
    this.notifier.countdown(lobby, round);
    this.changed(lobby);

    this.timers.set(code, [
      setTimeout(() => {
        lobby.phase = 'running';
        this.changed(lobby);
      }, COUNTDOWN_MS),
      // Wer bis Start + 30 s + 5 s nichts geschickt hat, steht ohne Wertung am Ende.
      setTimeout(() => this.finish(lobby), COUNTDOWN_MS + ROUND_DURATION_MS + RESULT_GRACE_MS),
    ]);
    return { ok: true };
  }

  submit(code: string, playerId: string, rawRoundNr: unknown, rawStats: unknown): Ack {
    const lobby = this.store.get(code);
    if (!lobby?.players.has(playerId)) return { ok: false, error: 'NOT_IN_LOBBY' };
    const round = lobby.round;
    if (!round || rawRoundNr !== round.nr) return { ok: false, error: 'WRONG_ROUND' };
    if (!round.participantIds.includes(playerId)) return { ok: false, error: 'NOT_PARTICIPANT' };
    if (lobby.phase === 'results') return { ok: false, error: 'TOO_LATE' };
    if (lobby.phase !== 'running') return { ok: false, error: 'WRONG_PHASE' };
    if (!isValidStats(rawStats, round.durationMs)) return { ok: false, error: 'INVALID_INPUT' };
    // Das erste Ergebnis gilt. Ein zweites wird ignoriert, nicht überschrieben.
    // Nur die vier Zähler übernehmen, keine Zusatzfelder des Clients (NFR-04).
    const { correctChars, incorrectChars, keystrokes, errorKeystrokes } = rawStats;
    if (!round.results.has(playerId)) round.results.set(playerId, { correctChars, incorrectChars, keystrokes, errorKeystrokes });
    this.finishIfComplete(lobby);
    return { ok: true };
  }

  /** Jemand hat die Lobby verlassen: vielleicht fehlt jetzt kein Ergebnis mehr. */
  playersChanged(lobby: Lobby): void {
    this.finishIfComplete(lobby);
  }

  closed(code: string): void {
    this.clearTimers(code);
  }

  dispose(): void {
    for (const code of [...this.timers.keys()]) this.clearTimers(code);
  }

  /**
   * Fertig, sobald alle Teilnehmenden, die noch in der Lobby sind, ein Ergebnis
   * geschickt haben. Getrennte Personen in der Gnadenfrist zählen mit: Sie
   * können nach dem Wiederverbinden noch senden.
   */
  private finishIfComplete(lobby: Lobby): void {
    const round = lobby.round;
    if (!round || (lobby.phase !== 'countdown' && lobby.phase !== 'running')) return;
    const waitingFor = round.participantIds.filter((id) => lobby.players.has(id) && !round.results.has(id));
    if (waitingFor.length === 0) this.finish(lobby);
  }

  private finish(lobby: Lobby): void {
    const round = lobby.round;
    if (!round || lobby.phase === 'results' || this.store.get(lobby.code) !== lobby) return;
    this.clearTimers(lobby.code);
    lobby.phase = 'results';
    this.notifier.results(lobby, round.nr, rank(lobby, round));
    this.changed(lobby);
  }

  private changed(lobby: Lobby): void {
    lobby.lastActivityAt = Date.now();
    this.notifier.lobbyState(lobby);
  }

  private clearTimers(code: string): void {
    for (const timer of this.timers.get(code) ?? []) clearTimeout(timer);
    this.timers.delete(code);
  }
}

/**
 * Rangliste nach WPM, bei Gleichstand nach Genauigkeit (architecture.md §9).
 * Personen ohne Ergebnis stehen ohne Wertung am Ende. Wer die Lobby schon
 * verlassen hat, erscheint nicht.
 */
export function rank(lobby: Lobby, round: Round): RankingEntry[] {
  const entries: RankingEntry[] = [];
  for (const id of round.participantIds) {
    const player = lobby.players.get(id);
    if (!player) continue;
    const stats = round.results.get(id);
    entries.push({ playerId: id, name: player.name, result: stats ? summarize(stats, round.durationMs) : null });
  }
  return entries.sort((a, b) => {
    if (!a.result || !b.result) return (a.result ? 0 : 1) - (b.result ? 0 : 1);
    return b.result.wpm - a.result.wpm || b.result.accuracy - a.result.accuracy;
  });
}
