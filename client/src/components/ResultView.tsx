import type { ResultSummary } from '@keyduel/shared';

interface Props {
  result: ResultSummary;
  onRestart: () => void;
}

const oneDecimal = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

/** Ergebnis eines Tests (US-03). Die Werte werden erst hier gerundet. */
export function ResultView({ result, onRestart }: Props) {
  return (
    <section className="result" aria-live="polite">
      <h2>Ergebnis</h2>
      <dl>
        <dt>WPM</dt>
        <dd>{integer.format(result.wpm)}</dd>
        <dt>CPM</dt>
        <dd>{integer.format(result.cpm)}</dd>
        <dt>Genauigkeit</dt>
        <dd>{oneDecimal.format(result.accuracy)} %</dd>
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
