// Verbindet die TypingEngine mit Zeit und React (US-01).
// Die Engine bleibt rein, hier liegen nur Timer und Phasen.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { randomWords, summarize, WORDS_PER_TEST, type ResultSummary } from '@keyduel/shared';
import { backspace, createTypingState, isComplete, space, toStats, typeChar, type TypingState } from './engine.ts';

export type TestPhase = 'ready' | 'running' | 'finished';

export type TypingKey = { type: 'char'; char: string } | { type: 'space' } | { type: 'backspace' };

/** Wie oft die Restzeit aktualisiert wird. Das Ende bestimmt der Zeitstempel, nicht das Intervall. */
const TICK_MS = 100;

function applyKey(state: TypingState, key: TypingKey): TypingState {
  switch (key.type) {
    case 'char':
      return typeChar(state, key.char);
    case 'space':
      return space(state);
    case 'backspace':
      return backspace(state);
  }
}

export interface TypingTest {
  typing: TypingState;
  phase: TestPhase;
  remainingMs: number;
  result: ResultSummary | null;
  handleKey: (key: TypingKey) => void;
  restart: () => void;
}

export function useTypingTest(durationMs: number): TypingTest {
  const [typing, setTyping] = useState(() => createTypingState(randomWords(WORDS_PER_TEST)));
  const [phase, setPhase] = useState<TestPhase>('ready');
  const [remainingMs, setRemainingMs] = useState(durationMs);
  // Gemessene Dauer bis zum Ende. Normalerweise durationMs, kürzer nur,
  // wenn alle Wörter vor Ablauf der Zeit getippt wurden.
  const [elapsedMs, setElapsedMs] = useState(durationMs);
  const startedAt = useRef<number | null>(null);

  const finish = useCallback(
    (elapsed: number) => {
      setElapsedMs(Math.min(elapsed, durationMs));
      setRemainingMs(0);
      setPhase('finished');
    },
    [durationMs],
  );

  const elapsed = () => (startedAt.current === null ? 0 : performance.now() - startedAt.current);

  // Restzeit anzeigen und die Runde nach Ablauf beenden.
  useEffect(() => {
    if (phase !== 'running') return;
    const id = setInterval(() => {
      const left = durationMs - elapsed();
      if (left <= 0) finish(durationMs);
      else setRemainingMs(left);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [phase, durationMs, finish]);

  const handleKey = useCallback(
    (key: TypingKey) => {
      if (phase === 'finished') return;
      if (phase === 'ready') {
        // Timer startet mit dem ersten Tastendruck (US-01), aber nicht mit Backspace.
        if (key.type === 'backspace') return;
        startedAt.current = performance.now();
        setPhase('running');
      } else if (elapsed() >= durationMs) {
        // Das Intervall kann bis zu TICK_MS zu spät kommen. Eingaben nach
        // Ablauf der Zeit werden deshalb auch hier abgewiesen.
        finish(durationMs);
        return;
      }
      const next = applyKey(typing, key);
      setTyping(next);
      // Alle Wörter geschafft: vorzeitig beenden, mit der tatsächlich gebrauchten Zeit.
      if (isComplete(next)) finish(elapsed());
    },
    [typing, phase, durationMs, finish],
  );

  const restart = useCallback(() => {
    startedAt.current = null;
    setTyping(createTypingState(randomWords(WORDS_PER_TEST)));
    setRemainingMs(durationMs);
    setElapsedMs(durationMs);
    setPhase('ready');
  }, [durationMs]);

  const result = useMemo(
    () => (phase === 'finished' && elapsedMs > 0 ? summarize(toStats(typing), elapsedMs) : null),
    [phase, typing, elapsedMs],
  );

  return { typing, phase, remainingMs, result, handleKey, restart };
}
