import { useLayoutEffect, useRef } from 'react';
import { markWord, type TypingState } from '../typing/engine.ts';

interface Props {
  typing: TypingState;
}

/**
 * Zeigt die Wörter mit Markierung je Zeichen (US-02). Falsche Zeichen sind
 * rot und unterstrichen, damit man sie auch ohne Farbe erkennt.
 */
export function WordDisplay({ typing }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLSpanElement>(null);

  // Die aktuelle Zeile bleibt sichtbar: eine Zeile davor, der Rest danach.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const current = currentRef.current;
    if (!box || !current) return;
    box.scrollTop = Math.max(0, current.offsetTop - current.offsetHeight);
  }, [typing.wordIndex]);

  return (
    <div className="words" ref={boxRef} aria-hidden="true">
      {typing.words.map((word, i) => {
        const isCurrent = i === typing.wordIndex;
        const marks = markWord(word, typing.typed[i] ?? '');
        return (
          <span key={i} ref={isCurrent ? currentRef : undefined} className={isCurrent ? 'word current' : 'word'}>
            {marks.map((mark, j) => (
              <span key={j} className={`char ${mark.status}`}>
                {mark.char}
              </span>
            ))}
          </span>
        );
      })}
    </div>
  );
}
