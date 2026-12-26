// Answers requests for the bundled client. A malformed address must never take the match down with it.
// The page itself is asked for anew every time; what it names carries its fingerprint (?v=, from bundle-client.ts),
// so a phone keeps the game for good and still never plays an old one.
import { createReadStream, existsSync, statSync, type Stats } from 'node:fs';
import type { RequestListener, ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8',
};
/** Smaller copies the bundler leaves next to a file, best first. */
const PACKED: ReadonlyArray<[name: string, ending: string]> = [['br', '.br'], ['gzip', '.gz']];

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

/** The packed copy this browser can read, unless it is older than the file itself. */
function packedCopy(file: string, stat: Stats, accepts: string): { name: string; file: string } | null {
  for (const [name, ending] of PACKED) {
    if (!new RegExp(`\\b${name}\\b`).test(accepts)) continue;
    const copy = statSync(file + ending, { throwIfNoEntry: false });
    if (copy?.isFile() && copy.mtimeMs >= stat.mtimeMs) return { name, file: file + ending };
  }
  return null;
}

export function serveFiles(root: string): RequestListener {
  return (req, res) => {
    const url = req.url ?? '/', path = pathOf(url);
    if (path === null) { refuse(res, 400, 'Địa chỉ không hợp lệ.'); return; }
    const file = normalize(join(root, path === '/' ? 'index.html' : path));
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
      refuse(res, 404, existsSync(root) ? 'Không tìm thấy.' : 'Chưa đóng gói client. Hãy chạy: npm run bundle');
      return;
    }
    const stat = statSync(file), packed = packedCopy(file, stat, String(req.headers['accept-encoding'] ?? ''));
    const tag = `W/"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`;
    const headers: Record<string, string> = {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream', vary: 'accept-encoding', etag: tag,
      'cache-control': /[?&]v=\w/.test(url) ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, headers); res.end(); return; }
    if (packed) headers['content-encoding'] = packed.name;
    res.writeHead(200, headers);
    // A file that goes away while it is read cuts this answer short, nothing more.
    createReadStream(packed?.file ?? file).on('error', () => res.destroy()).pipe(res);
  };
}
