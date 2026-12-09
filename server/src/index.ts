import { MAX_PLAYERS } from '@keyduel/shared';
import { createKeyDuelServer } from './app.ts';
import { config } from './config.ts';

const server = createKeyDuelServer({ clientOrigin: config.clientOrigin });

server.httpServer.listen(config.port, () => {
  // Keine Namen loggen (NFR-04).
  console.log(`KeyDuel-Server auf Port ${config.port} (max. ${MAX_PLAYERS} pro Lobby)`);
});
