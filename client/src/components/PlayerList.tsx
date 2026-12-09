import { MAX_PLAYERS, type LobbyStateEvent } from '@keyduel/shared';

interface Props {
  lobby: LobbyStateEvent;
  playerId: string | null;
}

/** Mitgliederliste (US-04). Namen rendert React als Text, also kein XSS. */
export function PlayerList({ lobby, playerId }: Props) {
  return (
    <section>
      <h3>
        Dabei ({lobby.players.length}/{MAX_PLAYERS})
      </h3>
      <ul className="players">
        {lobby.players.map((p) => (
          <li key={p.id} className={p.connected ? undefined : 'disconnected'}>
            {p.name}
            {p.id === lobby.hostId && <span className="tag">Host</span>}
            {p.id === playerId && <span className="tag">du</span>}
            {!p.connected && <span className="tag">getrennt</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
