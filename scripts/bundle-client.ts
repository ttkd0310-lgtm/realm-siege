// Bundles the browser client into client/out.
import { build } from 'esbuild';
import { copyFileSync, cpSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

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
for (const name of ['index.html', 'style.css', 'build-ui.css', 'hero-ui.css', 'touch-ui.css']) copyFileSync(resolve(root, 'client', name), resolve(out, name));
const assets = resolve(root, 'client/assets');
if (existsSync(assets)) cpSync(assets, resolve(out, 'assets'), { recursive: true });
const bytes = Object.values(result.metafile.outputs).find(o => o.entryPoint)?.bytes ?? 0;
console.log(`client bundled: ${(bytes / 1024).toFixed(0)} KiB`);
