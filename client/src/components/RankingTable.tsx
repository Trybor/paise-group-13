import type { RoundResultsEvent } from '@keyduel/shared';
import { formatAccuracy, formatSpeed } from '../format.ts';

interface Props {
  results: RoundResultsEvent;
  playerId: string | null;
}

/** Rangliste nach einer Runde, sortiert vom Server nach WPM (US-05). */
export function RankingTable({ results, playerId }: Props) {
  return (
    <section className="ranking" aria-live="polite">
      <h2>Rangliste – Runde {results.roundNr}</h2>
      <table>
        <thead>
          <tr>
            <th>Platz</th>
            <th>Name</th>
            <th>WPM</th>
            <th>CPM</th>
            <th>Genauigkeit</th>
            <th>Richtig / Falsch</th>
          </tr>
        </thead>
        <tbody>
          {results.ranking.map((entry, i) => (
            <tr key={entry.playerId} className={entry.playerId === playerId ? 'me' : undefined}>
              <td>{entry.result ? i + 1 : '–'}</td>
              <td>{entry.name}</td>
              {entry.result ? (
                <>
                  <td>{formatSpeed(entry.result.wpm)}</td>
                  <td>{formatSpeed(entry.result.cpm)}</td>
                  <td>{formatAccuracy(entry.result.accuracy)}</td>
                  <td>
                    {entry.result.correctChars} / {entry.result.incorrectChars}
                  </td>
                </>
              ) : (
                <td colSpan={4}>kein Ergebnis</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
