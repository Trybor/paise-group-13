import { describe, expect, it } from 'vitest';
import { isValidStats, normalizeLobbyCode, normalizeName } from './validation.ts';

describe('normalizeName', () => {
  it('nimmt 1–20 Zeichen an und bereinigt Leerraum', () => {
    expect(normalizeName('Anna')).toBe('Anna');
    expect(normalizeName('  Ben   der  Große ')).toBe('Ben der Große');
    expect(normalizeName('x'.repeat(20))).toBe('x'.repeat(20));
  });

  it('zählt Zeichen, nicht UTF-16-Einheiten', () => {
    expect(normalizeName('😀'.repeat(20))).toBe('😀'.repeat(20));
  });

  it('lehnt leere, zu lange und ungültige Namen ab', () => {
    expect(normalizeName('')).toBeNull();
    expect(normalizeName('   ')).toBeNull();
    expect(normalizeName('x'.repeat(21))).toBeNull();
    expect(normalizeName('a\u0000b')).toBeNull();
    expect(normalizeName('a​b')).toBeNull(); // unsichtbares Leerzeichen
    expect(normalizeName(42)).toBeNull();
    expect(normalizeName(undefined)).toBeNull();
  });
});

describe('normalizeLobbyCode', () => {
  it('akzeptiert Codes aus dem Alphabet, auch kleingeschrieben', () => {
    expect(normalizeLobbyCode('AB23CD')).toBe('AB23CD');
    expect(normalizeLobbyCode(' ab23cd ')).toBe('AB23CD');
  });

  it('lehnt falsche Länge, verwechselbare Zeichen und Nicht-Strings ab', () => {
    expect(normalizeLobbyCode('AB23C')).toBeNull();
    expect(normalizeLobbyCode('AB23CD7')).toBeNull();
    expect(normalizeLobbyCode('AB0OCD')).toBeNull();
    expect(normalizeLobbyCode({})).toBeNull();
  });
});

describe('isValidStats', () => {
  const ok = { correctChars: 100, incorrectChars: 3, keystrokes: 110, errorKeystrokes: 8 };

  it('akzeptiert plausible Zähler', () => {
    expect(isValidStats(ok, 30_000)).toBe(true);
    expect(isValidStats({ correctChars: 0, incorrectChars: 0, keystrokes: 0, errorKeystrokes: 0 }, 30_000)).toBe(true);
  });

  it('lehnt falsche Typen, negative und unplausible Werte ab', () => {
    expect(isValidStats(null, 30_000)).toBe(false);
    expect(isValidStats({ ...ok, keystrokes: '110' }, 30_000)).toBe(false);
    expect(isValidStats({ ...ok, errorKeystrokes: -1 }, 30_000)).toBe(false);
    expect(isValidStats({ ...ok, correctChars: 1.5 }, 30_000)).toBe(false);
    expect(isValidStats({ ...ok, correctChars: 111 }, 30_000)).toBe(false); // mehr Zeichen als Anschläge
    expect(isValidStats({ ...ok, keystrokes: 901, correctChars: 0 }, 30_000)).toBe(false); // > 30 Anschläge/s
  });

  // Bug B-01 (docs/review.md): Zähler waren nur einzeln begrenzt. So kamen 360 WPM bei 0 % Genauigkeit durch.
  it('lehnt Zähler ab, die sich widersprechen', () => {
    const all = { correctChars: 900, incorrectChars: 900, keystrokes: 900, errorKeystrokes: 900 };
    expect(isValidStats(all, 30_000)).toBe(false);
    // Richtige Zeichen brauchen richtige Anschläge: 105 + 8 Fehler > 110
    expect(isValidStats({ ...ok, correctChars: 105 }, 30_000)).toBe(false);
    // Jedes falsche Zeichen im Endtext war ein falscher Anschlag: 9 > 8
    expect(isValidStats({ ...ok, incorrectChars: 9 }, 30_000)).toBe(false);
    // Grenze: genau ausgeschöpft ist noch gültig
    expect(isValidStats({ ...ok, correctChars: 102, incorrectChars: 8 }, 30_000)).toBe(true);
  });
});
