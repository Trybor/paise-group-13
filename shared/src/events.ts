// Nachrichten zwischen Client und Server (architecture.md §8).
// Socket.IO nutzt diese Typen auf beiden Seiten, deshalb meldet der Compiler
// Abweichungen. Zur Laufzeit prüft der Server trotzdem jede Eingabe
// (validation.ts), denn ein Client kann beliebige Daten schicken.
//
// Die Typen sind flach (Arrays statt Maps), weil Socket.IO JSON verschickt.
// Tokens kommen in keiner Nachricht an alle vor.

import type { Phase, ResultSummary, TypingStats } from './types.ts';

export type ErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_NAME'
  | 'NOT_FOUND'
  | 'FULL'
  | 'INVALID_TOKEN'
  | 'NOT_IN_LOBBY'
  | 'NOT_HOST'
  | 'NOT_ENOUGH_PLAYERS'
  | 'WRONG_PHASE'
  | 'WRONG_ROUND'
  | 'NOT_PARTICIPANT'
  | 'TOO_LATE';

/** Antwort auf jede Anfrage: { ok: true, ...daten } oder { ok: false, error }. */
export type Ack<T extends object = object> = ({ ok: true } & T) | { ok: false; error: ErrorCode };

export interface PlayerView {
  id: string;
  name: string;
  connected: boolean;
}

export interface LobbyStateEvent {
  code: string;
  phase: Phase;
  hostId: string;
  players: PlayerView[];
}

export interface RoundCountdownEvent {
  roundNr: number;
  words: string[];
  /** Zeit bis zum Start. Nach dem Neuladen (lobby:rejoin) die Restzeit, negativ, wenn die Runde schon läuft. */
  countdownMs: number;
  durationMs: number;
}

export interface RankingEntry {
  playerId: string;
  name: string;
  /** null: kein Ergebnis bis zur Frist, steht ohne Wertung am Ende. */
  result: ResultSummary | null;
}

export interface RoundResultsEvent {
  roundNr: number;
  ranking: RankingEntry[];
}

export type CloseReason = 'HOST_LEFT' | 'INACTIVE';

export interface LobbyClosedEvent {
  reason: CloseReason;
}

export interface ClientToServerEvents {
  'lobby:create': (payload: { name: string }, ack: (res: Ack<{ code: string; playerId: string; token: string }>) => void) => void;
  'lobby:join': (payload: { code: string; name: string }, ack: (res: Ack<{ playerId: string; token: string }>) => void) => void;
  'lobby:rejoin': (payload: { code: string; token: string }, ack: (res: Ack<{ playerId: string }>) => void) => void;
  'lobby:leave': (payload: Record<string, never>, ack: (res: Ack) => void) => void;
  'round:start': (payload: Record<string, never>, ack: (res: Ack) => void) => void;
  'round:result': (payload: { roundNr: number; stats: TypingStats }, ack: (res: Ack) => void) => void;
}

export interface ServerToClientEvents {
  'lobby:state': (state: LobbyStateEvent) => void;
  'round:countdown': (event: RoundCountdownEvent) => void;
  'round:results': (event: RoundResultsEvent) => void;
  'lobby:closed': (event: LobbyClosedEvent) => void;
}
