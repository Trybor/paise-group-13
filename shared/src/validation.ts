// Eingabeprüfung. Der Server prüft damit jede Nachricht (architecture.md §10),
// der Client dieselben Regeln schon im Formular.

import { LOBBY_CODE_ALPHABET, LOBBY_CODE_LENGTH, NAME_MAX_LENGTH } from './constants.ts';
import type { TypingStats } from './types.ts';

/** Steuerzeichen (inkl. Zeilenumbruch) und unsichtbare Formatzeichen. */
const FORBIDDEN_IN_NAME = /[\p{Cc}\p{Cf}]/u;

/**
 * Bereinigt einen Anzeigenamen: Leerraum am Rand weg, mehrere Leerzeichen
 * zu einem. Gültig sind 1–20 Zeichen ohne Steuerzeichen. Sonst null.
 */
export function normalizeName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim().replace(/\s+/g, ' ');
  // Gezählt werden Zeichen (Code Points), nicht UTF-16-Einheiten: "ö" und "😀" zählen je 1.
  const length = [...name].length;
  if (length < 1 || length > NAME_MAX_LENGTH) return null;
  if (FORBIDDEN_IN_NAME.test(name)) return null;
  return name;
}

const CODE_PATTERN = new RegExp(`^[${LOBBY_CODE_ALPHABET}]{${LOBBY_CODE_LENGTH}}$`);

/** Bringt eine Eingabe in Code-Form (Großbuchstaben, ohne Leerraum). Sonst null. */
export function normalizeLobbyCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

function isCount(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
}

/** Mehr Anschläge pro Sekunde schafft niemand (30/s ≈ 360 WPM). */
const MAX_KEYSTROKES_PER_SECOND = 30;

/**
 * Prüft gemeldete Zähler auf Typ und Plausibilität. Das ist kein Schutz gegen
 * Schummeln (architecture.md §11), verhindert aber unsinnige Werte in der Rangliste.
 */
export function isValidStats(value: unknown, durationMs: number): value is TypingStats {
  if (typeof value !== 'object' || value === null) return false;
  const stats = value as Record<string, unknown>;
  const maxKeystrokes = Math.ceil((durationMs / 1000) * MAX_KEYSTROKES_PER_SECOND);
  if (!isCount(stats.keystrokes, maxKeystrokes)) return false;
  const keystrokes = stats.keystrokes;
  if (!isCount(stats.errorKeystrokes, keystrokes)) return false;
  // Jedes richtige Zeichen im Endtext stammt aus einem richtigen Anschlag,
  // jedes falsche aus einem falschen (Regeln der TypingEngine).
  return (
    isCount(stats.correctChars, keystrokes - stats.errorKeystrokes) &&
    isCount(stats.incorrectChars, stats.errorKeystrokes)
  );
}
