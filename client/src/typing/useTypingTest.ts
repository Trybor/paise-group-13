// Verbindet die TypingEngine mit Zeit und React.
// Zwei Startarten:
// - Einzelspieler: Timer startet mit dem ersten Tastendruck (US-01).
// - Multiplayer: Timer startet für alle zum Zeitpunkt `startAt` nach dem Countdown (US-05).
// Die Engine bleibt rein, hier liegen nur Timer und Phasen.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TypingStats } from '@keyduel/shared';
import { backspace, createTypingState, isComplete, space, toStats, typeChar, type TypingState } from './engine.ts';

export type TestPhase = 'countdown' | 'ready' | 'running' | 'finished';

export type TypingKey = { type: 'char'; char: string } | { type: 'space' } | { type: 'backspace' };

export interface TypingTestOptions {
  words: readonly string[];
  durationMs: number;
  /** Startzeit als performance.now()-Wert. Ohne: Start mit dem ersten Tastendruck. */
  startAt?: number;
  /** Wird genau einmal aufgerufen, wenn die Zeit um ist oder alle Wörter getippt sind. */
  onFinish: (stats: TypingStats, elapsedMs: number) => void;
}

/** Wie oft Restzeit und Countdown aktualisiert werden. Das Ende bestimmt der Zeitstempel, nicht das Intervall. */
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
  /** Zeit bis zum Start (nur in der Phase countdown). */
  countdownMs: number;
  handleKey: (key: TypingKey) => void;
}

export function useTypingTest({ words, durationMs, startAt, onFinish }: TypingTestOptions): TypingTest {
  const [typing, setTyping] = useState(() => createTypingState(words));
  const [phase, setPhase] = useState<TestPhase>(startAt === undefined ? 'ready' : 'countdown');
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [countdownMs, setCountdownMs] = useState(() => (startAt === undefined ? 0 : startAt - performance.now()));

  // Refs für Werte, die Timer und Tastendrücke immer aktuell brauchen.
  const typingRef = useRef(typing);
  const startedAt = useRef<number | null>(startAt ?? null);
  const finished = useRef(false);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const finish = useCallback(
    (elapsedMs: number) => {
      if (finished.current) return;
      finished.current = true;
      setRemainingMs(0);
      setPhase('finished');
      onFinishRef.current(toStats(typingRef.current), Math.min(elapsedMs, durationMs));
    },
    [durationMs],
  );

  const elapsed = useCallback(() => (startedAt.current === null ? 0 : performance.now() - startedAt.current), []);

  // Countdown und Restzeit anzeigen, Runde nach Ablauf beenden.
  useEffect(() => {
    if (phase !== 'countdown' && phase !== 'running') return;
    const id = setInterval(() => {
      const now = performance.now();
      if (phase === 'countdown') {
        const left = (startedAt.current ?? now) - now;
        if (left <= 0) setPhase('running');
        else setCountdownMs(left);
        return;
      }
      const left = durationMs - elapsed();
      if (left <= 0) finish(durationMs);
      else setRemainingMs(left);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [phase, durationMs, elapsed, finish]);

  const handleKey = useCallback(
    (key: TypingKey) => {
      if (finished.current) return;
      const now = performance.now();
      if (startedAt.current === null) {
        // Einzelspieler: Timer startet mit dem ersten Zeichen, nicht mit Backspace.
        if (key.type === 'backspace') return;
        startedAt.current = now;
        setPhase('running');
      } else if (now < startedAt.current) {
        return; // Multiplayer: noch im Countdown
      } else if (now - startedAt.current >= durationMs) {
        // Das Intervall kann bis zu TICK_MS zu spät kommen. Eingaben nach
        // Ablauf der Zeit werden deshalb auch hier abgewiesen.
        finish(durationMs);
        return;
      }
      const next = applyKey(typingRef.current, key);
      typingRef.current = next;
      setTyping(next);
      // Alle Wörter geschafft: vorzeitig beenden, mit der tatsächlich gebrauchten Zeit.
      if (isComplete(next)) finish(elapsed());
    },
    [durationMs, elapsed, finish],
  );

  return { typing, phase, remainingMs, countdownMs, handleKey };
}
