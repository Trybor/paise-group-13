// Notifier für Tests: merkt sich alle Ereignisse, statt sie zu verschicken.

import type { CloseReason, Lobby, RankingEntry, Round } from '@keyduel/shared';
import type { Notifier } from '../notifier.ts';

export type Recorded =
  | { type: 'state'; code: string }
  | { type: 'countdown'; code: string; roundNr: number }
  | { type: 'results'; code: string; roundNr: number; ranking: RankingEntry[] }
  | { type: 'closed'; code: string; reason: CloseReason };

export class RecordingNotifier implements Notifier {
  events: Recorded[] = [];

  lobbyState(lobby: Lobby): void {
    this.events.push({ type: 'state', code: lobby.code });
  }

  countdown(lobby: Lobby, round: Round): void {
    this.events.push({ type: 'countdown', code: lobby.code, roundNr: round.nr });
  }

  results(lobby: Lobby, roundNr: number, ranking: RankingEntry[]): void {
    this.events.push({ type: 'results', code: lobby.code, roundNr, ranking });
  }

  closed(code: string, reason: CloseReason): void {
    this.events.push({ type: 'closed', code, reason });
  }

  ofType<T extends Recorded['type']>(type: T): Extract<Recorded, { type: T }>[] {
    return this.events.filter((e): e is Extract<Recorded, { type: T }> => e.type === type);
  }
}
