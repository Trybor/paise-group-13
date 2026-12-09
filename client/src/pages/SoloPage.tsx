import { useRef, type KeyboardEvent } from 'react';
import { ROUND_DURATION_MS } from '@keyduel/shared';
import { ResultView } from '../components/ResultView.tsx';
import { WordDisplay } from '../components/WordDisplay.tsx';
import { useTypingTest, type TypingKey } from '../typing/useTypingTest.ts';

/** Übersetzt einen Tastendruck in eine Eingabe für die Engine. Alles andere bleibt beim Browser. */
function toTypingKey(event: KeyboardEvent): TypingKey | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === ' ') return { type: 'space' };
  if (event.key === 'Backspace') return { type: 'backspace' };
  // Nur einzelne druckbare Zeichen, keine Tasten wie Shift, Tab oder Dead.
  if (event.key.length === 1) return { type: 'char', char: event.key };
  return null;
}

/** Einzelspieler auf der Startseite (US-01–03). */
export function SoloPage() {
  const { typing, phase, remainingMs, result, handleKey, restart } = useTypingTest(ROUND_DURATION_MS);
  const inputRef = useRef<HTMLInputElement>(null);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      restart();
      return;
    }
    const key = toTypingKey(event);
    if (!key) return;
    event.preventDefault();
    handleKey(key);
  }

  if (result) {
    return <ResultView result={result} onRestart={restart} />;
  }

  return (
    <section className="solo" onClick={() => inputRef.current?.focus()}>
      <p className="timer" aria-live="off">
        {Math.ceil(remainingMs / 1000)} s
      </p>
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
      <p className="hint">{phase === 'ready' ? 'Einfach lostippen. Der Timer startet mit dem ersten Zeichen.' : 'Esc: neuer Test'}</p>
    </section>
  );
}
