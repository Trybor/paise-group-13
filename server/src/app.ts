// Baut den Server zusammen: HTTP (/health), Socket.IO, Services, Gateway.
// Getrennt von index.ts, damit Tests einen Server auf einem freien Port starten können.

import { createServer, type IncomingMessage } from 'node:http';
import { Server } from 'socket.io';
import { registerGateway } from './gateway.ts';
import { LobbyService } from './lobby/service.ts';
import { LobbyStore } from './lobby/store.ts';
import { RoundService } from './round/service.ts';
import { SocketNotifier } from './socketNotifier.ts';
import type { KeyDuelIo } from './types.ts';

/** Wie oft nach inaktiven Lobbys gesucht wird (NFR-04). */
const CLEANUP_INTERVAL_MS = 60_000;

export interface AppConfig {
  clientOrigin: string;
}

export interface KeyDuelServer {
  httpServer: ReturnType<typeof createServer>;
  io: KeyDuelIo;
  close(): Promise<void>;
}

/**
 * Browser schicken bei WebSockets immer einen Origin-Header, CORS greift dort
 * aber nicht. Deshalb prüfen wir die Origin selbst. Ohne Origin (z. B. Tests,
 * curl) gibt es keine fremde Webseite, die die Verbindung missbrauchen könnte.
 */
export function isAllowedOrigin(req: IncomingMessage, clientOrigin: string): boolean {
  const origin = req.headers.origin;
  return origin === undefined || origin === clientOrigin;
}

export function createKeyDuelServer(config: AppConfig): KeyDuelServer {
  // HTTP liefert nur /health (Aufwecken + Health-Check bei Render), siehe architecture.md §8.
  const httpServer = createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': config.clientOrigin,
      });
      res.end(JSON.stringify({ status: 'ok' }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_FOUND' }));
  });

  const io: KeyDuelIo = new Server(httpServer, {
    cors: { origin: config.clientOrigin },
    allowRequest: (req, callback) => callback(null, isAllowedOrigin(req, config.clientOrigin)),
    maxHttpBufferSize: 10_000, // Nachrichten sind klein; schützt vor großen Payloads
  });

  const store = new LobbyStore();
  const notifier = new SocketNotifier(io);
  const rounds = new RoundService(store, notifier);
  const lobbies = new LobbyService(store, notifier, rounds);
  registerGateway(io, lobbies, rounds);

  const cleanup = setInterval(() => lobbies.sweepInactive(), CLEANUP_INTERVAL_MS);
  cleanup.unref();

  return {
    httpServer,
    io,
    async close() {
      clearInterval(cleanup);
      rounds.dispose();
      lobbies.dispose();
      await io.close(); // schließt auch den HTTP-Server
    },
  };
}
