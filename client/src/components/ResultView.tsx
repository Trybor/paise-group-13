import type { ResultSummary } from '@keyduel/shared';
import { formatAccuracy, formatSpeed } from '../format.ts';

interface Props {
  result: ResultSummary;
  onRestart: () => void;
}

/** Ergebnis eines Tests (US-03). */
export function ResultView({ result, onRestart }: Props) {
  return (
    <section className="result" aria-live="polite">
      <h2>Ergebnis</h2>
      <dl>
        <dt>WPM</dt>
        <dd>{formatSpeed(result.wpm)}</dd>
        <dt>CPM</dt>
        <dd>{formatSpeed(result.cpm)}</dd>
        <dt>Genauigkeit</dt>
        <dd>{formatAccuracy(result.accuracy)}</dd>
        <dt>Richtige Zeichen</dt>
        <dd>{result.correctChars}</dd>
        <dt>Falsche Zeichen</dt>
        <dd>{result.incorrectChars}</dd>
      </dl>
      <button type="button" onClick={onRestart} autoFocus>
        Neuer Test
      </button>
    </section>
  );
}
