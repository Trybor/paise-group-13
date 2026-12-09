// Notifier per Socket.IO: jede Lobby ist ein Room mit ihrem Code als Namen.

import { COUNTDOWN_MS, type CloseReason, type Lobby, type RankingEntry, type Round } from '@keyduel/shared';
import { toLobbyState } from './lobby/view.ts';
import type { Notifier } from './notifier.ts';
import type { KeyDuelIo } from './types.ts';

export class SocketNotifier implements Notifier {
  constructor(private readonly io: KeyDuelIo) {}

  lobbyState(lobby: Lobby): void {
    this.io.to(lobby.code).emit('lobby:state', toLobbyState(lobby));
  }

  countdown(lobby: Lobby, round: Round): void {
    this.io.to(lobby.code).emit('round:countdown', {
      roundNr: round.nr,
      words: round.words,
      countdownMs: COUNTDOWN_MS,
      durationMs: round.durationMs,
    });
  }

  results(lobby: Lobby, roundNr: number, ranking: RankingEntry[]): void {
    this.io.to(lobby.code).emit('round:results', { roundNr, ranking });
  }

  closed(code: string, reason: CloseReason): void {
    this.io.to(code).emit('lobby:closed', { reason });
    this.io.in(code).socketsLeave(code);
  }
}
