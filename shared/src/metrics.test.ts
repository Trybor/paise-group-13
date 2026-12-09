import { describe, expect, it } from 'vitest';
import { accuracy, cpm, summarize, wpm } from './metrics.ts';
import type { TypingStats } from './types.ts';

const ONE_MINUTE = 60_000;

// NFR-05, Ziel "the cat sat", 60 s
const perfect: TypingStats = { correctChars: 11, incorrectChars: 0, keystrokes: 11, errorKeystrokes: 0 };
// "thx⌫e cat sat": 12 Anschläge (Backspace zählt nicht), davon 1 Fehler (x)
const corrected: TypingStats = { correctChars: 11, incorrectChars: 0, keystrokes: 12, errorKeystrokes: 1 };

describe('metrics (NFR-05)', () => {
  it('"the cat sat" → 11 korrekte Zeichen, 100 %', () => {
    expect(summarize(perfect, ONE_MINUTE)).toEqual({
      wpm: 2.2,
      cpm: 11,
      accuracy: 100,
      correctChars: 11,
      incorrectChars: 0,
    });
  });

  it('"thx⌫e cat sat" → 11 korrekte Zeichen, 91,7 %', () => {
    const result = summarize(corrected, ONE_MINUTE);
    expect(result.correctChars).toBe(11);
    expect(result.accuracy).toBeCloseTo(91.67, 2);
    expect(result.wpm).toBeCloseTo(2.2);
  });
});

describe('metrics', () => {
  it('rechnet bei 30 s auf eine Minute hoch', () => {
    const stats: TypingStats = { correctChars: 150, incorrectChars: 3, keystrokes: 160, errorKeystrokes: 8 };
    expect(cpm(stats, 30_000)).toBe(300);
    expect(wpm(stats, 30_000)).toBe(60);
    expect(accuracy(stats)).toBe(95);
  });

  it('ohne Anschläge ist die Genauigkeit 0 statt NaN', () => {
    const empty: TypingStats = { correctChars: 0, incorrectChars: 0, keystrokes: 0, errorKeystrokes: 0 };
    expect(summarize(empty, 30_000)).toEqual({ wpm: 0, cpm: 0, accuracy: 0, correctChars: 0, incorrectChars: 0 });
  });

  it('lehnt eine Dauer von 0 oder weniger ab', () => {
    expect(() => wpm(perfect, 0)).toThrow(RangeError);
    expect(() => cpm(perfect, -1)).toThrow(RangeError);
  });
});
