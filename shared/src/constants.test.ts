import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS, MAX_PLAYERS, ROUND_DURATION_MS } from './index.ts';

// Smoke-Test: prüft, dass Vitest läuft und der Paket-Einstieg funktioniert.
describe('constants', () => {
  it('entsprechen den MVP-Standardwerten', () => {
    expect(ROUND_DURATION_MS).toBe(30_000);
    expect(COUNTDOWN_MS).toBe(3_000);
    expect(MAX_PLAYERS).toBe(8);
  });
});
