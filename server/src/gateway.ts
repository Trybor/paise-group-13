// Gateway (architecture.md §6): nimmt Socket.IO-Events an, ordnet die
// Verbindung einer Person zu und ruft die Services auf. Enthält selbst keine
// Spielregeln. Wer eine Person ist, steht in socket.data und wird nie aus
// Angaben des Clients übernommen (architecture.md §10).

import type { Ack, Lobby, Player } from '@keyduel/shared';
import type { LobbyService } from './lobby/service.ts';
import { toLobbyState } from './lobby/view.ts';
import type { RoundService } from './round/service.ts';
import type { KeyDuelIo, KeyDuelSocket } from './types.ts';

/** Payload als Objekt, sonst leer. Felder werden in den Services geprüft. */
function fields(payload: unknown): Record<string, unknown> {
  return typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
}

export function registerGateway(io: KeyDuelIo, lobbies: LobbyService, rounds: RoundService): void {
  /** Aktuelle Verbindung je Person. Verhindert, dass eine alte Verbindung beim Trennen die neue überschreibt. */
  const activeSocket = new Map<string, string>();

  function detach(socket: KeyDuelSocket): void {
    const { code, playerId } = socket.data;
    if (code) socket.leave(code);
    if (playerId && activeSocket.get(playerId) === socket.id) activeSocket.delete(playerId);
    socket.data = {};
  }

  function attach(socket: KeyDuelSocket, lobby: Lobby, player: Player): void {
    // Eine Verbindung gehört immer nur zu einer Lobby.
    if (socket.data.playerId && socket.data.playerId !== player.id) {
      lobbies.leave(socket.data.code ?? '', socket.data.playerId);
      detach(socket);
    }
    // Gleiche Person mit neuer Verbindung (z. B. zweiter Tab): die alte verliert die Zuordnung.
    const previous = activeSocket.get(player.id);
    if (previous && previous !== socket.id) {
      const old = io.sockets.sockets.get(previous);
      if (old) detach(old);
    }
    socket.join(lobby.code);
    socket.data = { code: lobby.code, playerId: player.id };
    activeSocket.set(player.id, socket.id);
    // Der Service hat den Room schon informiert, bevor diese Verbindung drin war.
    socket.emit('lobby:state', toLobbyState(lobby));
  }

  /**
   * Nach dem Neuladen kennt der Client die laufende Runde nicht mehr. Wer teilnimmt
   * und noch kein Ergebnis geschickt hat, bekommt sie erneut, mit der Restzeit bis
   * zum Start (negativ, wenn die Runde schon läuft).
   */
  function resendRound(socket: KeyDuelSocket, lobby: Lobby, playerId: string): void {
    const round = lobby.round;
    if (!round || (lobby.phase !== 'countdown' && lobby.phase !== 'running')) return;
    if (!round.participantIds.includes(playerId) || round.results.has(playerId)) return;
    socket.emit('round:countdown', {
      roundNr: round.nr,
      words: round.words,
      countdownMs: round.startAt - Date.now(),
      durationMs: round.durationMs,
    });
  }

  io.on('connection', (socket) => {
    /** Registriert einen Handler, der garantiert genau einmal antwortet. */
    function handle(event: string, handler: (payload: Record<string, unknown>) => Ack): void {
      socket.on(event as 'lobby:leave', (payload: unknown, ack: unknown) => {
        if (typeof ack !== 'function') return; // Ohne Ack-Funktion ist es kein gültiger Aufruf.
        let response: Ack;
        try {
          response = handler(fields(payload));
        } catch (error) {
          console.error(`Fehler bei ${event}:`, error instanceof Error ? error.message : error);
          response = { ok: false, error: 'INVALID_INPUT' };
        }
        ack(response);
      });
    }

    function current(): { code: string; playerId: string } | null {
      const { code, playerId } = socket.data;
      return code && playerId ? { code, playerId } : null;
    }

    handle('lobby:create', ({ name }) => {
      const res = lobbies.create(name);
      if (!res.ok) return res;
      attach(socket, res.lobby, res.player);
      return { ok: true, code: res.lobby.code, playerId: res.player.id, token: res.player.token };
    });

    handle('lobby:join', ({ code, name }) => {
      const res = lobbies.join(code, name);
      if (!res.ok) return res;
      attach(socket, res.lobby, res.player);
      return { ok: true, playerId: res.player.id, token: res.player.token };
    });

    handle('lobby:rejoin', ({ code, token }) => {
      const res = lobbies.rejoin(code, token);
      if (!res.ok) return res;
      attach(socket, res.lobby, res.player);
      resendRound(socket, res.lobby, res.player.id);
      return { ok: true, playerId: res.player.id };
    });

    handle('lobby:leave', () => {
      const me = current();
      if (me) {
        detach(socket);
        lobbies.leave(me.code, me.playerId);
      }
      return { ok: true };
    });

    handle('round:start', () => {
      const me = current();
      return me ? rounds.start(me.code, me.playerId) : { ok: false, error: 'NOT_IN_LOBBY' };
    });

    handle('round:result', ({ roundNr, stats }) => {
      const me = current();
      return me ? rounds.submit(me.code, me.playerId, roundNr, stats) : { ok: false, error: 'NOT_IN_LOBBY' };
    });

    socket.on('disconnect', () => {
      const me = current();
      if (!me || activeSocket.get(me.playerId) !== socket.id) return;
      activeSocket.delete(me.playerId);
      lobbies.disconnect(me.code, me.playerId);
    });
  });
}
