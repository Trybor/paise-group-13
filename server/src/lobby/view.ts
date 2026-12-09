// Öffentliche Sicht auf eine Lobby für `lobby:state`.
// Bewusst Feld für Feld kopiert, damit das Token nie mitgeschickt wird.

import type { Lobby, LobbyStateEvent } from '@keyduel/shared';

export function toLobbyState(lobby: Lobby): LobbyStateEvent {
  return {
    code: lobby.code,
    phase: lobby.phase,
    hostId: lobby.hostId,
    players: [...lobby.players.values()].map((p) => ({ id: p.id, name: p.name, connected: p.connected })),
  };
}
