import { useState } from 'react';
import { ROUND_DURATION_MS, WORDS_PER_TEST, randomWords, summarize, type ResultSummary } from '@keyduel/shared';
import { ResultView } from '../components/ResultView.tsx';
import { TypingTest } from '../components/TypingTest.tsx';

/** Einzelspieler auf der Startseite (US-01–03). Läuft komplett im Browser. */
export function SoloPage() {
  const [testNr, setTestNr] = useState(0);
  const [words, setWords] = useState(() => randomWords(WORDS_PER_TEST));
  const [result, setResult] = useState<ResultSummary | null>(null);

  function restart() {
    setWords(randomWords(WORDS_PER_TEST));
    setResult(null);
    setTestNr((n) => n + 1); // neuer key: TypingTest startet frisch
  }

  if (result) return <ResultView result={result} onRestart={restart} />;

  return (
    <TypingTest
      key={testNr}
      words={words}
      durationMs={ROUND_DURATION_MS}
      onFinish={(stats, elapsedMs) => setResult(summarize(stats, Math.max(elapsedMs, 1)))}
      onEscape={restart}
    />
  );
}
