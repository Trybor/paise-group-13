// TypingEngine (architecture.md §6): wertet Tastendrücke aus und führt die Zähler.
// Reiner Zustand ohne React und ohne Timer, damit jede Regel per Unit-Test
// geprüft werden kann. Jede Funktion gibt einen neuen Zustand zurück.
//
// Regeln (docs/implementation.md "Tipp-Regeln"):
// - Ein Anschlag ist falsch, wenn er nicht zum Zielzeichen an seiner Position passt.
// - Backspace wirkt nur im aktuellen Wort und ist kein Anschlag.
// - Die Leertaste springt zum nächsten Wort und wird im leeren Wort ignoriert.
// - Übersprungene Zeichen eines Wortes zählen weder als richtig noch als falsch.

import type { TypingStats } from '@keyduel/shared';

/** Höchstens so viele Zeichen über die Wortlänge hinaus werden angenommen. */
export const MAX_EXTRA_CHARS = 10;

export interface TypingState {
  readonly words: readonly string[];
  /** Getippter Text je Wort, bis einschließlich des aktuellen Wortes. */
  readonly typed: readonly string[];
  /** Index des aktuellen Wortes. */
  readonly wordIndex: number;
  /** Alle Anschläge ohne Backspace. */
  readonly keystrokes: number;
  /** Falsche Anschläge, auch wenn sie später korrigiert wurden. */
  readonly errorKeystrokes: number;
}

export type CharStatus = 'correct' | 'incorrect' | 'extra' | 'pending';

export interface CharMark {
  char: string;
  status: CharStatus;
}

export function createTypingState(words: readonly string[]): TypingState {
  return { words, typed: [''], wordIndex: 0, keystrokes: 0, errorKeystrokes: 0 };
}

/** Alle Wörter abgeschlossen: weitere Eingaben werden ignoriert. */
export function isComplete(state: TypingState): boolean {
  return state.wordIndex >= state.words.length;
}

/**
 * Stuft jedes Zeichen eines Wortes ein. Grundlage für die Anzeige (US-02)
 * und für die Zähler in toStats, damit beide dieselbe Regel verwenden.
 */
export function markWord(target: string, text: string): CharMark[] {
  const marks: CharMark[] = [];
  const length = Math.max(target.length, text.length);
  for (let i = 0; i < length; i++) {
    const typedChar = text[i];
    const targetChar = target[i];
    if (typedChar === undefined) marks.push({ char: targetChar ?? '', status: 'pending' });
    else if (targetChar === undefined) marks.push({ char: typedChar, status: 'extra' });
    else marks.push({ char: targetChar, status: typedChar === targetChar ? 'correct' : 'incorrect' });
  }
  return marks;
}

/**
 * Ein Leerzeichen ist richtig, wenn im Ziel an dieser Stelle ein Leerzeichen
 * steht, also genau nach dem letzten Buchstaben des Wortes. Gemessen wird die
 * Position, nicht das ganze Wort: Ein falscher Buchstabe wurde schon als Fehler
 * gezählt und soll das Leerzeichen danach nicht noch einmal zum Fehler machen.
 */
function spaceFits(text: string, target: string): boolean {
  return text.length === target.length;
}

function currentTyped(state: TypingState): string {
  return state.typed[state.wordIndex] ?? '';
}

function withCurrent(state: TypingState, text: string): readonly string[] {
  const typed = [...state.typed];
  typed[state.wordIndex] = text;
  return typed;
}

/** Ein Zeichen (außer Leerzeichen) tippen. */
export function typeChar(state: TypingState, char: string): TypingState {
  const target = state.words[state.wordIndex];
  if (target === undefined) return state;
  const text = currentTyped(state);
  if (text.length >= target.length + MAX_EXTRA_CHARS) return state;
  const isError = target[text.length] !== char;
  return {
    ...state,
    typed: withCurrent(state, text + char),
    keystrokes: state.keystrokes + 1,
    errorKeystrokes: state.errorKeystrokes + (isError ? 1 : 0),
  };
}

/** Letztes Zeichen im aktuellen Wort löschen. Zählt nicht als Anschlag. */
export function backspace(state: TypingState): TypingState {
  const text = currentTyped(state);
  if (text.length === 0) return state;
  return { ...state, typed: withCurrent(state, text.slice(0, -1)) };
}

/** Leertaste: zum nächsten Wort springen. */
export function space(state: TypingState): TypingState {
  const target = state.words[state.wordIndex];
  if (target === undefined) return state;
  const text = currentTyped(state);
  if (text.length === 0) return state;
  return {
    ...state,
    typed: [...state.typed, ''],
    wordIndex: state.wordIndex + 1,
    keystrokes: state.keystrokes + 1,
    errorKeystrokes: state.errorKeystrokes + (spaceFits(text, target) ? 0 : 1),
  };
}

/** Zähler für die Kennzahlen (shared/metrics). */
export function toStats(state: TypingState): TypingStats {
  let correctChars = 0;
  let incorrectChars = 0;
  state.typed.forEach((text, i) => {
    const target = state.words[i] ?? '';
    for (const mark of markWord(target, text)) {
      if (mark.status === 'correct') correctChars++;
      else if (mark.status !== 'pending') incorrectChars++;
    }
    // Leerzeichen nach einem abgeschlossenen Wort
    if (i < state.wordIndex) {
      if (spaceFits(text, target)) correctChars++;
      else incorrectChars++;
    }
  });
  return { correctChars, incorrectChars, keystrokes: state.keystrokes, errorKeystrokes: state.errorKeystrokes };
}
