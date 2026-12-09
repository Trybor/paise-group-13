import { useRef, type KeyboardEvent } from 'react';
import type { TypingStats } from '@keyduel/shared';
import { useTypingTest, type TypingKey } from '../typing/useTypingTest.ts';
import { WordDisplay } from './WordDisplay.tsx';

/** Übersetzt einen Tastendruck in eine Eingabe für die Engine. Alles andere bleibt beim Browser. */
function toTypingKey(event: KeyboardEvent): TypingKey | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === ' ') return { type: 'space' };
  if (event.key === 'Backspace') return { type: 'backspace' };
  // Nur einzelne druckbare Zeichen, keine Tasten wie Shift, Tab oder Dead.
  if (event.key.length === 1) return { type: 'char', char: event.key };
  return null;
}

interface Props {
  words: readonly string[];
  durationMs: number;
  /** performance.now()-Zeitpunkt des gemeinsamen Starts (Multiplayer). */
  startAt?: number;
  onFinish: (stats: TypingStats, elapsedMs: number) => void;
  /** Esc während des Tests (Einzelspieler: neuer Test). */
  onEscape?: () => void;
}

/**
 * Ein Tipptest: Restzeit, Wörter mit Markierung und ein unsichtbares
 * Eingabefeld, das den Fokus hält. Genutzt im Einzelspieler und im Multiplayer.
 * Für einen neuen Test wird die Komponente mit neuem `key` neu erzeugt.
 */
export function TypingTest({ words, durationMs, startAt, onFinish, onEscape }: Props) {
  const { typing, phase, remainingMs, countdownMs, handleKey } = useTypingTest({ words, durationMs, startAt, onFinish });
  const inputRef = useRef<HTMLInputElement>(null);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && onEscape) {
      event.preventDefault();
      onEscape();
      return;
    }
    const key = toTypingKey(event);
    if (!key) return;
    event.preventDefault();
    handleKey(key);
  }

  return (
    <section className="typing-test" onClick={() => inputRef.current?.focus()}>
      {phase === 'countdown' ? (
        <p className="countdown" aria-live="assertive">
          {Math.max(1, Math.ceil(countdownMs / 1000))}
        </p>
      ) : (
        <p className="timer" aria-live="off">
          {Math.ceil(remainingMs / 1000)} s
        </p>
      )}
      <WordDisplay typing={typing} />
      {/* Unsichtbares Eingabefeld: hält den Fokus und empfängt die Tasten. */}
      <input
        ref={inputRef}
        className="capture"
        aria-label="Tippeingabe"
        autoFocus
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value=""
        onChange={() => {}}
        onKeyDown={onKeyDown}
      />
      <p className="hint">
        {phase === 'ready' && 'Einfach lostippen. Der Timer startet mit dem ersten Zeichen.'}
        {phase === 'countdown' && 'Gleich geht es los …'}
        {phase === 'running' && onEscape && 'Esc: neuer Test'}
        {phase === 'finished' && 'Zeit abgelaufen.'}
      </p>
    </section>
  );
}
