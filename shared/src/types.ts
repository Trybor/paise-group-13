// Datenmodell aus docs/architecture.md §7.

export type Phase = 'waiting' | 'countdown' | 'running' | 'results';

/** Zähler einer Tipprunde. Grundlage für alle Kennzahlen. */
export interface TypingStats {
  correctChars: number; // richtige Zeichen im Endtext (inkl. Leerzeichen)
  incorrectChars: number; // falsche Zeichen im Endtext
  keystrokes: number; // alle Anschläge ohne Backspace
  errorKeystrokes: number; // falsche Anschläge, auch wenn später korrigiert
}

/** Aus TypingStats berechnete Werte für die Ergebnisanzeige (US-03). */
export interface ResultSummary {
  wpm: number;
  cpm: number;
  accuracy: number; // in Prozent, 0–100
  correctChars: number;
  incorrectChars: number;
}

export interface Player {
  id: string;
  name: string;
  token: string; // verlässt den Server nur einmal: an den eigenen Client
  connected: boolean;
  disconnectedAt?: number; // für die Gnadenfrist von 10 s
}

export interface Round {
  nr: number;
  words: string[];
  participantIds: string[]; // wer beim Start dabei war
  startAt: number; // Server-Zeit, zu der das Tippen beginnt
  durationMs: number;
  results: Map<string, TypingStats>;
}

export interface Lobby {
  code: string;
  hostId: string;
  players: Map<string, Player>;
  phase: Phase;
  round?: Round; // nur die aktuelle Runde (Gesamtwertung US-10 ist Should)
  lastActivityAt: number;
}
