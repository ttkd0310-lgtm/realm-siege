// Entry point: serves the bundled client and hosts the game room on one port.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { WebSocketServer } from 'ws';
import { GameRoom } from './game-room.ts';
import { log } from './log.ts';

const PORT = Number(process.env.PORT) || 2600;
const ROOT = resolve(import.meta.dirname, '../client/out');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(existsSync(ROOT) ? 'Không tìm thấy.' : 'Chưa đóng gói client. Hãy chạy: npm run bundle');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  createReadStream(file).pipe(res);
});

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
