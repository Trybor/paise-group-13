import { describe, expect, it } from 'vitest';
import { ENGLISH_200, randomWords } from './wordlist.ts';

describe('ENGLISH_200', () => {
  it('enthält 200 verschiedene Wörter aus Kleinbuchstaben', () => {
    expect(ENGLISH_200).toHaveLength(200);
    expect(new Set(ENGLISH_200).size).toBe(200);
    for (const word of ENGLISH_200) expect(word).toMatch(/^[a-z]+$/);
  });
});

describe('randomWords', () => {
  it('liefert die gewünschte Anzahl Wörter aus der Liste', () => {
    const words = randomWords(100);
    expect(words).toHaveLength(100);
    for (const word of words) expect(ENGLISH_200).toContain(word);
  });

  it('ist mit festem Zufall reproduzierbar', () => {
    const list = ['a', 'b', 'c', 'd'];
    const values = [0, 0.3, 0.6, 0.99];
    let i = 0;
    const fixed = () => values[i++ % values.length]!;
    expect(randomWords(4, list, fixed)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('bleibt in der Liste, auch wenn der Zufall genau 1 liefert', () => {
    expect(randomWords(1, ['a', 'b'], () => 1)).toEqual(['b']);
  });

  it('lehnt ungültige Anzahl und leere Liste ab', () => {
    expect(() => randomWords(-1)).toThrow(RangeError);
    expect(() => randomWords(1.5)).toThrow(RangeError);
    expect(() => randomWords(1, [])).toThrow(RangeError);
    expect(randomWords(0)).toEqual([]);
  });
});
