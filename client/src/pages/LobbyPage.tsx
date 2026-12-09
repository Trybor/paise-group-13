import { useState } from 'react';
import { MIN_PLAYERS, type LobbyStateEvent, type TypingStats } from '@keyduel/shared';
import { InviteLink } from '../components/InviteLink.tsx';
import { NameForm } from '../components/NameForm.tsx';
import { PlayerList } from '../components/PlayerList.tsx';
import { RankingTable } from '../components/RankingTable.tsx';
import { TypingTest } from '../components/TypingTest.tsx';
import { CLOSE_TEXT, errorText } from '../lobby/messages.ts';
import { useLobby } from '../lobby/useLobby.ts';
import { navigate } from '../router.ts';

function BackHome({ label = 'Zur Startseite' }: { label?: string }) {
  return (
    <button type="button" onClick={() => navigate('/')}>
      {label}
    </button>
  );
}

/** Lobby unter /lobby/:code (US-04, US-05). */
export function LobbyPage({ code }: { code: string }) {
  const lobbyState = useLobby(code);
  const { status } = lobbyState;

  switch (status.kind) {
    case 'connecting':
      return <p>Verbinde mit dem Server … Nach längerer Pause kann das bis zu einer Minute dauern.</p>;
    case 'failed':
      return (
        <section>
          <p className="error" role="alert">
            {errorText(status.error)}
          </p>
          <BackHome />
        </section>
      );
    case 'closed':
      return (
        <section>
          <p role="alert">{CLOSE_TEXT[status.reason]}</p>
          <BackHome />
        </section>
      );
    case 'needName':
      return (
        <section>
          <h2>Lobby {code} beitreten</h2>
          <NameForm submitLabel="Beitreten" onSubmit={lobbyState.join} autoFocus />
        </section>
      );
    case 'joined':
      return <LobbyRoom {...lobbyState} />;
  }
}

type RoomProps = ReturnType<typeof useLobby>;

function LobbyRoom({ online, playerId, lobby, round, results, startRound, sendResult, leave }: RoomProps) {
  /** Runde, für die dieser Browser schon ein Ergebnis geschickt hat. */
  const [submittedRound, setSubmittedRound] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!lobby) return <p>Lade Lobby …</p>;

  const isHost = lobby.hostId === playerId;
  const inRound = lobby.phase === 'countdown' || lobby.phase === 'running';
  const playsThisRound = inRound && round !== null && results?.roundNr !== round.roundNr;

  async function start() {
    setError(null);
    const err = await startRound();
    if (err) setError(errorText(err));
  }

  async function finish(roundNr: number, stats: TypingStats) {
    setSubmittedRound(roundNr);
    const err = await sendResult(roundNr, stats);
    if (err) setError(errorText(err));
  }

  async function leaveLobby() {
    if (isHost && !window.confirm('Wenn du als Host gehst, endet die Lobby für alle. Wirklich verlassen?')) return;
    await leave();
    navigate('/');
  }

  let main;
  if (playsThisRound && round && submittedRound !== round.roundNr) {
    main = (
      <TypingTest
        key={round.roundNr}
        words={round.words}
        durationMs={round.durationMs}
        startAt={round.startAt}
        onFinish={(stats) => void finish(round.roundNr, stats)}
      />
    );
  } else if (playsThisRound) {
    main = <p>Fertig! Warte auf die anderen …</p>;
  } else if (inRound) {
    main = <p>Gerade läuft eine Runde. Du spielst ab der nächsten Runde mit.</p>;
  } else {
    main = (
      <>
        {results && lobby.phase === 'results' && <RankingTable results={results} playerId={playerId} />}
        <StartControls lobby={lobby} isHost={isHost} onStart={start} again={lobby.phase === 'results'} />
      </>
    );
  }

  return (
    <section className="lobby">
      <h2>Lobby {lobby.code}</h2>
      {!online && (
        <p className="error" role="status">
          Verbindung unterbrochen. Verbinde neu …
        </p>
      )}
      {main}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!inRound && <InviteLink code={lobby.code} />}
      <PlayerList lobby={lobby} playerId={playerId} />
      <button type="button" className="secondary" onClick={() => void leaveLobby()}>
        Lobby verlassen
      </button>
    </section>
  );
}

function StartControls({
  lobby,
  isHost,
  onStart,
  again,
}: {
  lobby: LobbyStateEvent;
  isHost: boolean;
  onStart: () => void;
  again: boolean;
}) {
  if (!isHost) return <p>Warte, bis der Host die {again ? 'nächste ' : ''}Runde startet …</p>;
  const connected = lobby.players.filter((p) => p.connected).length;
  const enough = connected >= MIN_PLAYERS;
  return (
    <div className="start">
      <button type="button" onClick={onStart} disabled={!enough} autoFocus={enough}>
        {again ? 'Nächste Runde starten' : 'Runde starten'}
      </button>
      {!enough && <p className="hint">Zum Starten braucht es mindestens {MIN_PLAYERS} Personen. Schicke den Link herum.</p>}
    </div>
  );
}
