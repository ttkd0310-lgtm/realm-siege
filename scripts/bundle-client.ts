// Bundles the browser client into client/out. The page names every file with its fingerprint, so browsers keep
// the files for good yet fetch new ones after an update (server/static-files.ts).
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'client/out');
mkdirSync(out, { recursive: true });

const result = await build({
  entryPoints: [resolve(root, 'client/src/main.ts')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: resolve(out, 'game.js'),
  minify: !process.argv.includes('--dev'),
  sourcemap: true,
  metafile: true,
  logLevel: 'info',
});
const SHEETS = ['style.css', 'build-ui.css', 'hero-ui.css', 'touch-ui.css'];
for (const name of [...SHEETS, 'manifest.webmanifest']) copyFileSync(resolve(root, 'client', name), resolve(out, name));
cpSync(resolve(root, 'client/icons'), resolve(out, 'icons'), { recursive: true });
const assets = resolve(root, 'client/assets');
if (existsSync(assets)) cpSync(assets, resolve(out, 'assets'), { recursive: true });
// Smaller copies, for phones on a slow line. A development bundle goes without.
if (!process.argv.includes('--dev')) {
  for (const name of ['game.js', ...SHEETS]) {
    const text = readFileSync(resolve(out, name));
    writeFileSync(resolve(out, `${name}.br`), brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_SIZE_HINT]: text.length } }));
    writeFileSync(resolve(out, `${name}.gz`), gzipSync(text, { level: 9 }));
  }
}
// Last of all, so the page never names a file that is not there yet.
const page = readFileSync(resolve(root, 'client/index.html'), 'utf8').replace(/(href|src)="([\w./-]+\.(?:css|js|png|webmanifest))"/g, (_, attr: string, name: string) =>
  `${attr}="${name}?v=${createHash('sha256').update(readFileSync(resolve(out, name))).digest('hex').slice(0, 12)}"`);
writeFileSync(resolve(out, 'index.html'), page);
const bytes = Object.values(result.metafile.outputs).find(o => o.entryPoint)?.bytes ?? 0;
console.log(`client bundled: ${(bytes / 1024).toFixed(0)} KiB`);
