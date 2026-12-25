// Entry point: serves the bundled client and hosts the game room on one port.
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { WebSocketServer } from 'ws';
import { GameRoom } from './game-room.ts';
import { log } from './log.ts';
import { serveFiles } from './static-files.ts';

const PORT = Number(process.env.PORT) || 2600;
const ROOT = resolve(import.meta.dirname, '../client/out');

const server = createServer(serveFiles(ROOT));
const room = new GameRoom();
const wss = new WebSocketServer({ server, maxPayload: 4096 });
wss.on('connection', socket => room.connect(socket));

server.listen(PORT, () => {
  log('server.listening', { port: PORT });
  console.log(`\n  Realm Siege đang chạy.\n  Máy này:      http://localhost:${PORT}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) if (net.family === 'IPv4' && !net.internal) console.log(`  Bạn bè (LAN): http://${net.address}:${PORT}`);
  }
  console.log('');
});
