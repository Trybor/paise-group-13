import { describe, expect, it } from 'vitest';
import { isValidStats, summarize } from '@keyduel/shared';
import {
  MAX_EXTRA_CHARS,
  backspace,
  createTypingState,
  isComplete,
  markWord,
  space,
  toStats,
  typeChar,
  type TypingState,
} from './engine.ts';

/** Spielt eine Eingabe ab: '⌫' = Backspace, ' ' = Leertaste, sonst Zeichen. */
function play(words: string[], input: string): TypingState {
  let state = createTypingState(words);
  for (const key of input) {
    if (key === '⌫') state = backspace(state);
    else if (key === ' ') state = space(state);
    else state = typeChar(state, key);
  }
  return state;
}

const TARGET = ['the', 'cat', 'sat'];

describe('TypingEngine – NFR-05 (Ziel "the cat sat", 60 s)', () => {
  it('"the cat sat" → 11 korrekte Zeichen, 100 %', () => {
    const stats = toStats(play(TARGET, 'the cat sat'));
    expect(stats).toEqual({ correctChars: 11, incorrectChars: 0, keystrokes: 11, errorKeystrokes: 0 });
    expect(summarize(stats, 60_000).accuracy).toBe(100);
  });

  it('"thx⌫e cat sat" → 11 korrekte Zeichen, 91,7 %', () => {
    const stats = toStats(play(TARGET, 'thx⌫e cat sat'));
    expect(stats).toEqual({ correctChars: 11, incorrectChars: 0, keystrokes: 12, errorKeystrokes: 1 });
    expect(summarize(stats, 60_000).accuracy).toBeCloseTo(91.67, 2);
  });
});

describe('TypingEngine – Sonderfälle', () => {
  it('ein falscher Buchstabe ohne Korrektur zählt als ein Fehler', () => {
    const stats = toStats(play(TARGET, 'thx cat'));
    expect(stats).toEqual({ correctChars: 6, incorrectChars: 1, keystrokes: 7, errorKeystrokes: 1 });
  });

  it('Leertaste im leeren Wort wird ignoriert', () => {
    const state = play(TARGET, '  the');
    expect(state.keystrokes).toBe(3);
    expect(state.wordIndex).toBe(0);
  });

  it('Backspace wirkt nur im aktuellen Wort', () => {
    const state = play(TARGET, 'the ⌫⌫');
    expect(state.wordIndex).toBe(1);
    expect(state.typed).toEqual(['the', '']);
    expect(state.keystrokes).toBe(4);
  });

  it('zu viele Zeichen sind Fehler', () => {
    const stats = toStats(play(TARGET, 'thee'));
    expect(stats).toEqual({ correctChars: 3, incorrectChars: 1, keystrokes: 4, errorKeystrokes: 1 });
  });

  it('übersprungene Zeichen zählen nicht als getippt', () => {
    // "th" + Leertaste: 'e' fehlt, die Leertaste kam an der Stelle von 'e'
    const stats = toStats(play(TARGET, 'th cat'));
    expect(stats.correctChars).toBe(5);
    expect(stats.errorKeystrokes).toBe(1);
  });

  it('das angefangene letzte Wort zählt mit', () => {
    expect(toStats(play(TARGET, 'the ca')).correctChars).toBe(6);
  });

  it('nach dem letzten Wort werden Eingaben ignoriert', () => {
    const done = play(TARGET, 'the cat sat ');
    expect(isComplete(done)).toBe(true);
    expect(play(TARGET, 'the cat sat xyz ')).toEqual(done);
  });

  it('nimmt höchstens MAX_EXTRA_CHARS Zeichen über die Wortlänge an', () => {
    const state = play(['a'], 'a' + 'x'.repeat(MAX_EXTRA_CHARS + 5));
    expect(state.typed[0]).toHaveLength(1 + MAX_EXTRA_CHARS);
    expect(state.keystrokes).toBe(1 + MAX_EXTRA_CHARS);
  });
});

describe('markWord', () => {
  it('markiert richtige, falsche, überzählige und offene Zeichen', () => {
    expect(markWord('cat', 'cx')).toEqual([
      { char: 'c', status: 'correct' },
      { char: 'a', status: 'incorrect' },
      { char: 't', status: 'pending' },
    ]);
    expect(markWord('at', 'att')).toEqual([
      { char: 'a', status: 'correct' },
      { char: 't', status: 'correct' },
      { char: 't', status: 'extra' },
    ]);
  });
});

// Gegenprobe zu B-01: Die strengere Server-Prüfung darf echte Eingaben nicht ablehnen.
describe('toStats und Server-Prüfung', () => {
  it.each(['the cat sat', 'thx⌫e cat sat', 'txx cxt', 'thexxxx cat', 'th c s', 'x⌫⌫⌫t'])(
    '"%s" ergibt Zähler, die isValidStats annimmt',
    (input) => {
      expect(isValidStats(toStats(play(TARGET, input)), 30_000)).toBe(true);
    },
  );
});
