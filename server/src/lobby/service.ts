// LobbyService (architecture.md §6): Lobbys erstellen, beitreten, verlassen,
// Gnadenfrist bei Verbindungsabbruch, Löschen nach Inaktivität (§9, NFR-04).
// Kennt kein Socket.IO. Eingaben kommen ungeprüft an und werden hier geprüft.

import {
  LOBBY_IDLE_MS,
  MAX_PLAYERS,
  RECONNECT_GRACE_MS,
  normalizeLobbyCode,
  normalizeName,
  type Ack,
  type CloseReason,
  type Lobby,
  type Player,
} from '@keyduel/shared';
import type { Notifier } from '../notifier.ts';
import { generateLobbyCode, generatePlayerId, generateToken } from './ids.ts';
import type { LobbyStore } from './store.ts';

export type Membership = Ack<{ lobby: Lobby; player: Player }>;

/** Wird bei Änderungen aufgerufen, die eine laufende Runde betreffen (RoundService). */
export interface LobbyHooks {
  /** Jemand wurde aus der Lobby entfernt. */
  playersChanged(lobby: Lobby): void;
  /** Die Lobby wurde aufgelöst. */
  closed(code: string): void;
}

const NO_HOOKS: LobbyHooks = { playersChanged() {}, closed() {} };

export class LobbyService {
  /** Laufende Gnadenfristen je Person. */
  private readonly graceTimers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(
    private readonly store: LobbyStore,
    private readonly notifier: Notifier,
    private readonly hooks: LobbyHooks = NO_HOOKS,
  ) {}

  get(code: string): Lobby | undefined {
    return this.store.get(code);
  }

  create(rawName: unknown): Membership {
    const name = normalizeName(rawName);
    if (name === null) return { ok: false, error: 'INVALID_NAME' };
    const player = newPlayer(name);
    const lobby: Lobby = {
      code: generateLobbyCode((code) => this.store.has(code)),
      hostId: player.id,
      players: new Map([[player.id, player]]),
      phase: 'waiting',
      lastActivityAt: Date.now(),
    };
    this.store.add(lobby);
    this.notifier.lobbyState(lobby);
    return { ok: true, lobby, player };
  }

  join(rawCode: unknown, rawName: unknown): Membership {
    const lobby = this.find(rawCode);
    if (!lobby) return { ok: false, error: 'NOT_FOUND' };
    const name = normalizeName(rawName);
    if (name === null) return { ok: false, error: 'INVALID_NAME' };
    // Getrennte Personen in der Gnadenfrist belegen ihren Platz weiter.
    if (lobby.players.size >= MAX_PLAYERS) return { ok: false, error: 'FULL' };
    const player = newPlayer(name);
    lobby.players.set(player.id, player);
    this.changed(lobby);
    return { ok: true, lobby, player };
  }

  rejoin(rawCode: unknown, rawToken: unknown): Membership {
    const lobby = this.find(rawCode);
    if (!lobby) return { ok: false, error: 'NOT_FOUND' };
    const player =
      typeof rawToken === 'string' && rawToken !== ''
        ? [...lobby.players.values()].find((p) => p.token === rawToken)
        : undefined;
    if (!player) return { ok: false, error: 'INVALID_TOKEN' };
    this.clearGrace(player.id);
    player.connected = true;
    delete player.disconnectedAt;
    this.changed(lobby);
    return { ok: true, lobby, player };
  }

  /** Person verlässt die Lobby aktiv. Verlässt der Host, endet die Lobby sofort. */
  leave(code: string, playerId: string): void {
    const lobby = this.store.get(code);
    if (!lobby?.players.has(playerId)) return;
    this.removePlayer(lobby, playerId);
  }

  /** Verbindung abgebrochen: 10 s Gnadenfrist, danach wie leave. */
  disconnect(code: string, playerId: string): void {
    const lobby = this.store.get(code);
    const player = lobby?.players.get(playerId);
    if (!lobby || !player || !player.connected) return;
    player.connected = false;
    player.disconnectedAt = Date.now();
    this.notifier.lobbyState(lobby);
    this.clearGrace(playerId);
    this.graceTimers.set(
      playerId,
      setTimeout(() => {
        this.graceTimers.delete(playerId);
        const current = this.store.get(code);
        if (current?.players.get(playerId)?.connected === false) this.removePlayer(current, playerId);
      }, RECONNECT_GRACE_MS),
    );
  }

  /** Löscht Lobbys ohne Aktivität seit 30 min (NFR-04). */
  sweepInactive(now = Date.now()): void {
    for (const lobby of this.store.all()) {
      if (now - lobby.lastActivityAt >= LOBBY_IDLE_MS) this.close(lobby, 'INACTIVE');
    }
  }

  /** Aktivität vermerken (auch für Runden-Ereignisse) und alle informieren. */
  changed(lobby: Lobby): void {
    lobby.lastActivityAt = Date.now();
    this.notifier.lobbyState(lobby);
  }

  /** Alle Timer stoppen (Server-Ende, Tests). */
  dispose(): void {
    for (const timer of this.graceTimers.values()) clearTimeout(timer);
    this.graceTimers.clear();
  }

  private find(rawCode: unknown): Lobby | undefined {
    const code = normalizeLobbyCode(rawCode);
    return code === null ? undefined : this.store.get(code);
  }

  private removePlayer(lobby: Lobby, playerId: string): void {
    this.clearGrace(playerId);
    if (playerId === lobby.hostId) {
      this.close(lobby, 'HOST_LEFT');
      return;
    }
    lobby.players.delete(playerId);
    this.changed(lobby);
    this.hooks.playersChanged(lobby);
  }

  private close(lobby: Lobby, reason: CloseReason): void {
    for (const id of lobby.players.keys()) this.clearGrace(id);
    this.store.delete(lobby.code);
    this.hooks.closed(lobby.code);
    this.notifier.closed(lobby.code, reason);
  }

  private clearGrace(playerId: string): void {
    const timer = this.graceTimers.get(playerId);
    if (timer !== undefined) clearTimeout(timer);
    this.graceTimers.delete(playerId);
  }
}

function newPlayer(name: string): Player {
  return { id: generatePlayerId(), name, token: generateToken(), connected: true };
}
