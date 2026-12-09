import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@keyduel/shared';

/** Zu welcher Lobby und Person eine Verbindung gehört. Nur auf dem Server. */
export interface SocketData {
  code?: string;
  playerId?: string;
}

export type KeyDuelIo = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
export type KeyDuelSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
