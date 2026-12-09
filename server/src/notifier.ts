// Über dieses Interface melden die Services Änderungen nach außen.
// Das Gateway verschickt sie per Socket.IO, Tests sammeln sie einfach ein.
// So kennen die Services kein Netzwerk (Schichten: Gateway -> Services -> Store).

import type { CloseReason, Lobby, RankingEntry, Round } from '@keyduel/shared';

export interface Notifier {
  lobbyState(lobby: Lobby): void;
  countdown(lobby: Lobby, round: Round): void;
  results(lobby: Lobby, roundNr: number, ranking: RankingEntry[]): void;
  closed(code: string, reason: CloseReason): void;
}
