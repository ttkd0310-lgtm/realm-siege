// Answers requests for the bundled client. A malformed address must never take the match down with it.
import { createReadStream, existsSync, statSync } from 'node:fs';
import type { RequestListener, ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8',
};

function refuse(res: ServerResponse, code: number, text: string): void {
  res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(text);
}

/** The path a request asks for; null when its escapes do not decode, as in "/%". */
function pathOf(url: string): string | null {
  try {
    return decodeURIComponent(url.split('?')[0]);
  } catch {
    return null;
  }
}

export function serveFiles(root: string): RequestListener {
  return (req, res) => {
    const path = pathOf(req.url ?? '/');
    if (path === null) { refuse(res, 400, 'Địa chỉ không hợp lệ.'); return; }
    const file = normalize(join(root, path === '/' ? 'index.html' : path));
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
      refuse(res, 404, existsSync(root) ? 'Không tìm thấy.' : 'Chưa đóng gói client. Hãy chạy: npm run bundle');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    // A file that goes away while it is read cuts this answer short, nothing more.
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  };
}
