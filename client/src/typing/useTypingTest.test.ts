// @vitest-environment jsdom
// KI-generierte Tests für useTypingTest. Die Erwartungen sind aus den Anforderungen
// abgeleitet (docs/requirements.md US-01, US-02, US-03, US-05, NFR-05;
// docs/implementation.md "Tipp-Regeln"; architecture.md §8), nicht aus dem Code.

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TypingStats } from '@keyduel/shared';
import { useTypingTest, type TypingKey, type TypingTestOptions } from './useTypingTest.ts';

const WORDS = ['the', 'cat', 'sat'];
const DURATION_30 = 30_000;

type FinishFn = (stats: TypingStats, elapsedMs: number) => void;

function setup(overrides: Omit<Partial<TypingTestOptions>, 'onFinish'> = {}) {
  const onFinish = vi.fn<FinishFn>();
  const options: TypingTestOptions = { words: WORDS, durationMs: DURATION_30, onFinish, ...overrides };
  const hook = renderHook((props: TypingTestOptions) => useTypingTest(props), { initialProps: options });
  return { ...hook, onFinish };
}

/** Wandelt Text in Tastendrücke um: ' ' = Leertaste, '⌫' = Backspace. */
function toKeys(text: string): TypingKey[] {
  return [...text].map((c) =>
    c === ' ' ? { type: 'space' } : c === '⌫' ? { type: 'backspace' } : { type: 'char', char: c },
  );
}

function press(result: { current: ReturnType<typeof useTypingTest> }, text: string) {
  for (const key of toKeys(text)) {
    act(() => result.current.handleKey(key));
  }
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useTypingTest – Einzelspieler (Start mit dem ersten Tastendruck)', () => {
  it('US-01: vor dem ersten Tastendruck ist der Test bereit und die volle Restzeit wird angezeigt', () => {
    const { result } = setup();
    expect(result.current.phase).toBe('ready');
    expect(result.current.remainingMs).toBe(DURATION_30);
    expect(result.current.typing.wordIndex).toBe(0);
  });

  it('US-01: ohne Tastendruck läuft die Zeit nicht ab (kein Timer vor dem Start)', () => {
    const { result, onFinish } = setup();
    advance(DURATION_30 * 2);
    expect(result.current.phase).toBe('ready');
    expect(result.current.remainingMs).toBe(DURATION_30);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('US-01: der erste Tastendruck startet den Timer und die Restzeit zählt herunter', () => {
    const { result } = setup();
    advance(5_000); // Wartezeit vor dem Start darf nicht zählen
    press(result, 't');
    expect(result.current.phase).toBe('running');

    advance(1_000);
    // Die Anzeige wird in Intervallen aktualisiert, daher etwas Toleranz.
    expect(result.current.remainingMs).toBeLessThanOrEqual(29_000);
    expect(result.current.remainingMs).toBeGreaterThanOrEqual(28_800);
  });

  it('US-01: Backspace vor dem Start startet den Timer nicht', () => {
    const { result, onFinish } = setup();
    act(() => result.current.handleKey({ type: 'backspace' }));
    expect(result.current.phase).toBe('ready');

    advance(DURATION_30 + 1_000);
    expect(result.current.phase).toBe('ready');
    expect(result.current.remainingMs).toBe(DURATION_30);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('US-01: nach Ablauf der Zeit endet der Test, Restzeit 0 und onFinish mit der vollen Dauer', () => {
    const { result, onFinish } = setup();
    press(result, 'th');
    advance(DURATION_30 + 200);

    expect(result.current.phase).toBe('finished');
    expect(result.current.remainingMs).toBe(0);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0]![1]).toBe(DURATION_30);
  });

  it('US-01: kurz vor Ablauf der Zeit ist der Test noch nicht beendet (negativ)', () => {
    const { result, onFinish } = setup();
    press(result, 't');
    advance(DURATION_30 - 500);
    expect(result.current.phase).toBe('running');
    expect(onFinish).not.toHaveBeenCalled();
    expect(result.current.remainingMs).toBeGreaterThan(0);
  });

  it('US-01: Eingaben nach Ablauf der Zeit werden ignoriert', () => {
    const { result } = setup();
    press(result, 'the');
    advance(DURATION_30 + 200);
    const before = result.current.typing;

    press(result, ' cat');
    expect(result.current.typing).toEqual(before);
    expect(result.current.typing.keystrokes).toBe(3);
    expect(result.current.phase).toBe('finished');
  });

  it('US-01: onFinish wird genau einmal aufgerufen, auch bei weiteren Tasten und weiterer Zeit', () => {
    const { result, onFinish } = setup();
    press(result, 'the');
    advance(DURATION_30 + 200);
    press(result, 'xyz');
    advance(DURATION_30);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('US-01: Tastendruck genau am Zeitende wird nicht mehr gezählt, auch wenn das Intervall noch nicht feuerte', () => {
    const { result, onFinish } = setup();
    press(result, 't');
    // Zeit vorstellen, ohne dass Timer laufen (Intervall "verspätet" wie im Hintergrund-Tab)
    act(() => {
      vi.setSystemTime(Date.now() + DURATION_30);
    });
    const perfSpy = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + DURATION_30);
    try {
      press(result, 'h');
      expect(result.current.typing.keystrokes).toBe(1);
      expect(result.current.phase).toBe('finished');
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onFinish.mock.calls[0]![1]).toBe(DURATION_30);
    } finally {
      perfSpy.mockRestore();
    }
  });

  it('US-01: Aushängen vor Ablauf ruft onFinish nicht mehr auf', () => {
    const { result, onFinish, unmount } = setup();
    press(result, 't');
    unmount();
    act(() => {
      vi.advanceTimersByTime(DURATION_30 * 2);
    });
    expect(onFinish).not.toHaveBeenCalled();
  });
});

// Entfernt (T-4): AI-Tests zu US-02 und NFR-05 über den Hook wiederholten nur engine.test.ts.
// NFR-05 wird zusätzlich durch die ganze Kette im Integrationstest pages/SoloPage.test.tsx geprüft.

describe('useTypingTest – Ergebnis (US-03)', () => {
  it('US-03: ein angefangenes Wort bei Zeitablauf zählt mit', () => {
    const { result, onFinish } = setup();
    press(result, 'the ca');
    advance(DURATION_30 + 200);
    const [stats] = onFinish.mock.calls[0]!;
    // "the" + Leerzeichen + "ca"
    expect(stats.correctChars).toBe(6);
  });

  it('US-03: ohne einen einzigen Anschlag im Multiplayer endet die Runde mit leeren Zählern', () => {
    const startAt = performance.now() + 3_000;
    const { onFinish } = setup({ startAt });
    // Korrigiert (docs/testing.md, AI-Test-Befund T-1): erst Countdown, dann Runde. In einem einzigen
    // act() rendert React nicht zwischendurch, die Phase bliebe künstlich auf 'countdown'.
    advance(3_100);
    advance(DURATION_30 + 200);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0]![0]).toEqual({ correctChars: 0, incorrectChars: 0, keystrokes: 0, errorKeystrokes: 0 });
  });

  it('US-03: alle Wörter getippt beendet den Test vorzeitig mit der tatsächlich gebrauchten Zeit', () => {
    const { result, onFinish } = setup();
    press(result, 'the ');
    advance(2_000);
    press(result, 'cat sat ');

    expect(result.current.phase).toBe('finished');
    expect(onFinish).toHaveBeenCalledTimes(1);
    const [stats, elapsed] = onFinish.mock.calls[0]!;
    expect(elapsed).toBeGreaterThanOrEqual(2_000);
    expect(elapsed).toBeLessThan(DURATION_30);
    expect(stats.errorKeystrokes).toBe(0);
  });

  it('US-03: nach vorzeitigem Ende ruft der Ablauf der Zeit onFinish nicht noch einmal auf', () => {
    const { result, onFinish } = setup();
    press(result, 'the cat sat ');
    advance(DURATION_30 * 2);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('US-03: ein nach dem Start neu übergebenes onFinish wird verwendet (kein veralteter Callback)', () => {
    const first = vi.fn<FinishFn>();
    const second = vi.fn<FinishFn>();
    const { result, rerender } = renderHook((props: TypingTestOptions) => useTypingTest(props), {
      initialProps: { words: WORDS, durationMs: DURATION_30, onFinish: first },
    });
    press(result, 't');
    rerender({ words: WORDS, durationMs: DURATION_30, onFinish: second });
    advance(DURATION_30 + 200);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('useTypingTest – Multiplayer (gemeinsamer Start, US-05)', () => {
  it('US-05: mit startAt beginnt der Test im Countdown mit der Zeit bis zum Start', () => {
    const startAt = performance.now() + 3_000;
    const { result } = setup({ startAt });
    expect(result.current.phase).toBe('countdown');
    expect(result.current.countdownMs).toBeGreaterThan(2_900);
    expect(result.current.countdownMs).toBeLessThanOrEqual(3_000);
    expect(result.current.remainingMs).toBe(DURATION_30);
  });

  it('US-05: der Countdown zählt herunter (3-2-1)', () => {
    const startAt = performance.now() + 3_000;
    const { result } = setup({ startAt });
    advance(1_000);
    expect(result.current.countdownMs).toBeLessThanOrEqual(2_000);
    expect(result.current.countdownMs).toBeGreaterThan(1_800);
    expect(result.current.phase).toBe('countdown');
  });

  it('US-05: während des Countdowns werden Tasten ignoriert', () => {
    const startAt = performance.now() + 3_000;
    const { result } = setup({ startAt });
    press(result, 'the');
    advance(2_000);
    press(result, 'x');
    expect(result.current.typing.keystrokes).toBe(0);
    expect(result.current.typing.typed).toEqual(['']);
    expect(result.current.phase).toBe('countdown');
  });

  it('US-05: nach dem Countdown startet die Runde automatisch und Tasten werden angenommen', () => {
    const startAt = performance.now() + 3_000;
    const { result } = setup({ startAt });
    advance(3_100);
    expect(result.current.phase).toBe('running');
    press(result, 'th');
    expect(result.current.typing.typed[0]).toBe('th');
  });

  it('US-05: der Timer läuft ab startAt, nicht ab dem ersten Tastendruck', () => {
    const startAt = performance.now() + 3_000;
    const { result, onFinish } = setup({ startAt });
    advance(3_100); // Korrigiert (T-1): Countdown getrennt vorspulen
    advance(9_900); // 10 s nach dem Start ohne Tastendruck
    press(result, 't');
    expect(result.current.remainingMs).toBeLessThanOrEqual(20_000);

    advance(20_000 + 200);
    expect(result.current.phase).toBe('finished');
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0]![1]).toBe(DURATION_30);
  });

  it('US-05: Backspace als erste Taste nach dem Countdown ist erlaubt und der Test läuft weiter', () => {
    const startAt = performance.now() + 3_000;
    const { result } = setup({ startAt });
    advance(3_100);
    act(() => result.current.handleKey({ type: 'backspace' }));
    expect(result.current.phase).toBe('running');
  });

  it('US-05: liegt startAt schon in der Vergangenheit (Latenz), wird die verstrichene Zeit abgezogen', () => {
    const startAt = performance.now() - 1_000;
    const { result } = setup({ startAt });
    advance(100);
    expect(result.current.phase).toBe('running');
    press(result, 't');
    expect(result.current.typing.keystrokes).toBe(1);
    advance(100);
    expect(result.current.remainingMs).toBeLessThanOrEqual(29_000);
  });

  it('US-05: Eingaben nach Ende der Multiplayer-Runde werden ignoriert und onFinish kommt genau einmal', () => {
    const startAt = performance.now() + 3_000;
    const { result, onFinish } = setup({ startAt });
    advance(3_100);
    press(result, 'the');
    advance(DURATION_30);
    press(result, ' cat');
    advance(5_000);
    expect(result.current.typing.keystrokes).toBe(3);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0]![0].correctChars).toBe(3);
  });
});
