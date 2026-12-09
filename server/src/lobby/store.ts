// LobbyStore (architecture.md §6): alle Lobbys im Arbeitsspeicher (ADR 0002).

import type { Lobby } from '@keyduel/shared';

export class LobbyStore {
  private readonly lobbies = new Map<string, Lobby>();

  get(code: string): Lobby | undefined {
    return this.lobbies.get(code);
  }

  has(code: string): boolean {
    return this.lobbies.has(code);
  }

  add(lobby: Lobby): void {
    this.lobbies.set(lobby.code, lobby);
  }

  delete(code: string): void {
    this.lobbies.delete(code);
  }

  all(): Lobby[] {
    return [...this.lobbies.values()];
  }
}
