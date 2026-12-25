// The web side of the server: strange addresses are refused and the server keeps running.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, get } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { serveFiles } from '../server/static-files.ts';

test('a malformed address is refused and the server goes on serving', async () => {
  const root = mkdtempSync(join(tmpdir(), 'realm-siege-'));
  writeFileSync(join(root, 'index.html'), 'castle');
  const server = createServer(serveFiles(root));
  await new Promise<void>(done => server.listen(0, done));
  const { port } = server.address() as AddressInfo;
  /** Sends the path exactly as written, which fetch would tidy up first. */
  const ask = (path: string) => new Promise<{ code: number; body: string }>((done, fail) => {
    get({ port, path, agent: false }, res => {
      let body = '';
      res.on('data', part => { body += part; }).on('end', () => done({ code: res.statusCode!, body }));
    }).on('error', fail);
  });
  try {
    for (const path of ['/%', '/%zz', '/%E0%A4%A', '/a%?x=1']) assert.equal((await ask(path)).code, 400, path);
    for (const path of ['/%00', '/..%2f..%2fpackage.json', '/../package.json', '/missing.js', '/.']) assert.equal((await ask(path)).code, 404, path);
    assert.deepEqual(await ask('/?room=%'), { code: 200, body: 'castle' });
  } finally {
    server.close();
    rmSync(root, { recursive: true, force: true });
  }
});
