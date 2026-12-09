// Feste MVP-Einstellungen (docs/mvp.md: nur Standardeinstellungen).

/** Dauer einer Runde. */
export const ROUND_DURATION_MS = 30_000;

/**
 * Wörter pro Test. 100 Wörter reichen für 200 WPM in 30 s,
 * also mehr, als realistisch getippt wird.
 */
export const WORDS_PER_TEST = 100;

/** Countdown vor dem Start einer Multiplayer-Runde. */
export const COUNTDOWN_MS = 3_000;

/** Maximale Anzahl Personen pro Lobby (FR-06). */
export const MAX_PLAYERS = 8;

/** Mindestanzahl verbundener Personen für einen Rundenstart (US-05). */
export const MIN_PLAYERS = 2;

/** Maximale Länge eines Anzeigenamens (US-04). */
export const NAME_MAX_LENGTH = 20;

/** Länge eines Lobby-Codes (architecture.md §10). */
export const LOBBY_CODE_LENGTH = 6;

/** 32 Zeichen ohne leicht verwechselbare (0/O, 1/I). 32^6 ≈ 1 Mrd. Codes. */
export const LOBBY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Gnadenfrist nach einem Verbindungsabbruch (architecture.md §9). */
export const RECONNECT_GRACE_MS = 10_000;

/** Puffer nach Rundenende, bis alle Ergebnisse da sein müssen (architecture.md §9). */
export const RESULT_GRACE_MS = 5_000;

/** Lobbys ohne Aktivität werden nach dieser Zeit gelöscht (NFR-04). */
export const LOBBY_IDLE_MS = 30 * 60_000;
