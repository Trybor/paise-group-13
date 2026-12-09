// Kennzahlen einer Tipprunde (docs/requirements.md "Begriffe", architecture.md §7).
// Reine Funktionen ohne UI und Netzwerk, damit Client und Server dieselben
// Formeln nutzen und sie per Unit-Test geprüft werden können (NFR-05).
// Die Werte sind ungerundet. Gerundet wird erst in der Anzeige.

import type { ResultSummary, TypingStats } from './types.ts';

/** Durchschnittliche Wortlänge, mit der WPM gerechnet wird (Standarddefinition). */
const CHARS_PER_WORD = 5;

function minutes(durationMs: number): number {
  if (!(durationMs > 0)) throw new RangeError(`Ungültige Dauer: ${durationMs}`);
  return durationMs / 60_000;
}

/** Zeichen pro Minute: korrekte Zeichen ÷ Minuten. */
export function cpm(stats: TypingStats, durationMs: number): number {
  return stats.correctChars / minutes(durationMs);
}

/** Wörter pro Minute: (korrekte Zeichen ÷ 5) ÷ Minuten. */
export function wpm(stats: TypingStats, durationMs: number): number {
  return cpm(stats, durationMs) / CHARS_PER_WORD;
}

/**
 * Genauigkeit in Prozent: korrekte Anschläge ÷ alle Anschläge × 100.
 * Ohne Anschläge gibt es nichts zu bewerten, das Ergebnis ist dann 0.
 */
export function accuracy(stats: TypingStats): number {
  if (stats.keystrokes === 0) return 0;
  return ((stats.keystrokes - stats.errorKeystrokes) / stats.keystrokes) * 100;
}

/** Alle Werte, die nach einer Runde angezeigt werden (US-03). */
export function summarize(stats: TypingStats, durationMs: number): ResultSummary {
  return {
    wpm: wpm(stats, durationMs),
    cpm: cpm(stats, durationMs),
    accuracy: accuracy(stats),
    correctChars: stats.correctChars,
    incorrectChars: stats.incorrectChars,
  };
}
