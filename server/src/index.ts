import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { MAX_PLAYERS } from '@keyduel/shared';
import { config } from './config.ts';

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

const io = new Server(httpServer, {
  cors: { origin: config.clientOrigin },
  maxHttpBufferSize: 10_000, // Nachrichten sind klein; schützt vor großen Payloads
});

io.on('connection', (socket) => {
  // Keine Namen loggen (NFR-04).
  console.log(`Verbindung ${socket.id}`);
});

httpServer.listen(config.port, () => {
  console.log(`KeyDuel-Server auf Port ${config.port} (max. ${MAX_PLAYERS} pro Lobby)`);
});
