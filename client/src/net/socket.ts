// SocketClient (architecture.md §6): eine Verbindung für die ganze App.
// Sie wird erst aufgebaut, wenn jemand den Multiplayer nutzt. Der
// Einzelspieler braucht keinen Server.

import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServerEvents, ErrorCode, ServerToClientEvents, TypingStats } from '@keyduel/shared';
import { SERVER_URL } from './config.ts';

export type KeyDuelSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Fehler aus Sicht des Clients: Fehlercodes des Servers oder keine Antwort. */
export type ClientError = ErrorCode | 'TIMEOUT';
export type Result<T extends object = object> = ({ ok: true } & T) | { ok: false; error: ClientError };

/** Nach dieser Zeit ohne Antwort gilt eine Anfrage als gescheitert. */
const REQUEST_TIMEOUT_MS = 5_000;

let socket: KeyDuelSocket | null = null;

/** Gemeinsame Verbindung. Socket.IO verbindet nach Abbrüchen selbst neu. */
export function getSocket(): KeyDuelSocket {
  if (!socket) socket = io(SERVER_URL, { autoConnect: false, transports: ['websocket', 'polling'] });
  if (socket.disconnected) socket.connect();
  return socket;
}

/** Schickt eine Anfrage und wartet auf das Ack. Wirft nie. */
async function request<T extends object>(
  send: (s: ReturnType<KeyDuelSocket['timeout']>) => Promise<Ack<T>>,
): Promise<Result<T>> {
  try {
    // Mit timeout() lehnt emitWithAck das Promise ab, wenn keine Antwort kommt.
    return await send(getSocket().timeout(REQUEST_TIMEOUT_MS));
  } catch {
    return { ok: false, error: 'TIMEOUT' };
  }
}

export const api = {
  create: (name: string) => request((s) => s.emitWithAck('lobby:create', { name })),
  join: (code: string, name: string) => request((s) => s.emitWithAck('lobby:join', { code, name })),
  rejoin: (code: string, token: string) => request((s) => s.emitWithAck('lobby:rejoin', { code, token })),
  leave: () => request((s) => s.emitWithAck('lobby:leave', {})),
  startRound: () => request((s) => s.emitWithAck('round:start', {})),
  sendResult: (roundNr: number, stats: TypingStats) => request((s) => s.emitWithAck('round:result', { roundNr, stats })),
};
