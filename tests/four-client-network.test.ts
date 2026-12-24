// Four real WebSocket clients against a real room: lobby, start, commands,
// snapshot delivery to everyone, and getting a seat back after a dropped connection.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { WebSocket, WebSocketServer } from 'ws';
import { GameRoom } from '../server/game-room.ts';
import type { MatchView, ServerMessage } from '../shared/protocol.ts';
import { decodeSnapshot } from '../shared/snapshot-codec.ts';

const FACTIONS = ['holy', 'ivory', 'fury', 'wild'] as const;
const FIRST_UNIT = { holy: 'holy_militia', ivory: 'ivory_apprentice', fury: 'fury_militia', wild: 'wild_hunter' } as const;

interface Client {
  socket: WebSocket;
  id: number;
  view: MatchView | null;
  snapshots: number;
  lastTick: number;
  lastEntities: number;
  errors: string[];
}

function connect(url: string, name: string, key?: string): Promise<Client> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const client: Client = { socket, id: -1, view: null, snapshots: 0, lastTick: -1, lastEntities: 0, errors: [] };
    socket.binaryType = 'arraybuffer';
    socket.on('error', reject);
    socket.on('open', () => socket.send(JSON.stringify({ t: 'join', name, key })));
    socket.on('message', (data, isBinary) => {
      if (isBinary) {
        const snap = decodeSnapshot(data as ArrayBuffer);
        assert.ok(snap, 'snapshot decodes');
        client.snapshots++;
        client.lastTick = snap.tick;
        client.lastEntities = snap.entities.length;
        return;
      }
      const msg = JSON.parse(String(data)) as ServerMessage;
      if (msg.t === 'welcome') { client.id = msg.id; resolve(client); }
      else if (msg.t === 'view') client.view = msg.v;
      else if (msg.t === 'error') client.errors.push(msg.msg);
    });
  });
}

const send = (c: Client, cmd: object): void => c.socket.send(JSON.stringify(cmd));

async function until(what: string, check: () => boolean, ms = 8000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) assert.fail(`timed out waiting for: ${what}`);
    await new Promise(r => setTimeout(r, 25));
  }
}

test('four clients share one match over the network', async () => {
  const http = createServer();
  const wss = new WebSocketServer({ server: http, maxPayload: 4096 });
  const room = new GameRoom();
  wss.on('connection', s => room.connect(s));
  await new Promise<void>(r => http.listen(0, '127.0.0.1', r));
  const url = `ws://127.0.0.1:${(http.address() as AddressInfo).port}`;

  const clients: Client[] = [];
  try {
    for (let i = 0; i < 4; i++) clients.push(await connect(url, `Bot${i}`));
    assert.deepEqual(clients.map(c => c.id), [0, 1, 2, 3]);

    const fifth = new WebSocket(url);
    const refused = new Promise<string>(r => fifth.on('message', d => r(String(d))));
    fifth.on('open', () => fifth.send(JSON.stringify({ t: 'join', name: 'Late' })));
    assert.match(await refused, /"error"/, 'a fifth player is refused');
    fifth.close();

    clients.forEach((c, i) => send(c, { t: 'faction', faction: FACTIONS[i] }));
    await until('factions in lobby', () => clients[3].view?.players.map(p => p.faction).join() === FACTIONS.join());

    send(clients[1], { t: 'start' });
    await until('day phase for all', () => clients.every(c => c.view?.phase === 'day'));

    // Everyone builds on a different spot; a build overlapping a teammate's house is refused.
    clients.forEach((c, i) => send(c, { t: 'build', kind: 'squad', unit: FIRST_UNIT[FACTIONS[i]], x: [-15, -10, 10, 15][i], z: -14, rot: 0 }));
    await until('four buildings seen by all', () => clients.every(c => c.view?.buildings.length === 4));
    send(clients[2], { t: 'build', kind: 'squad', unit: FIRST_UNIT.fury, x: -14, z: -13, rot: 1 });
    await until('overlap refused', () => clients[2].errors.length === 1);
    assert.equal(clients[0].view?.buildings.filter(b => b.owner === 1).length, 1, 'ownership is per player');

    // A player may not order someone else's building around.
    const foreign = clients[0].view!.buildings.find(b => b.owner === 0)!;
    send(clients[3], { t: 'sell', id: foreign.id });
    await until('foreign sell refused', () => clients[3].errors.length === 1);

    clients.forEach(c => send(c, { t: 'skipDay' }));
    await until('night for all', () => clients.every(c => c.view?.phase === 'night'));
    await until('monsters in snapshots', () => clients.every(c => c.lastEntities > 20), 15000);
    const ticks = clients.map(c => c.lastTick);
    assert.ok(Math.max(...ticks) - Math.min(...ticks) <= 4, `clients stay in step: ${ticks}`);

    // Drop one client mid-night and come back under the same name.
    clients[2].socket.close();
    await until('others see the drop', () => clients[0].view?.players[2].connected === false);
    const back = await connect(url, 'Bot2');
    assert.equal(back.id, 2, 'seat restored by name');
    await until('rejoined client is fed again', () => back.view?.phase === 'night' && back.snapshots > 3 && back.view.players[2].connected);
    assert.equal(back.view?.buildings.filter(b => b.owner === 2).length, 1, 'their building is still there');
    clients[2] = back;

    // The host ends the match; everyone returns to the lobby together.
    send(clients[0], { t: 'restart' });
    await until('lobby for all', () => clients.every(c => c.view?.phase === 'lobby'));
  } finally {
    for (const c of clients) c.socket.close();
    await new Promise(r => setTimeout(r, 100));
    wss.close();
    http.close();
  }
});

test('a newer tab of the same browser takes the seat over, in the lobby and mid-match', async () => {
  const http = createServer();
  const wss = new WebSocketServer({ server: http, maxPayload: 4096 });
  const room = new GameRoom();
  wss.on('connection', s => room.connect(s));
  await new Promise<void>(r => http.listen(0, '127.0.0.1', r));
  const url = `ws://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const key = 'samebrowser01';
  let tab = await connect(url, 'Solo', key);
  const friend = await connect(url, 'Solo', 'otherbrowser2');
  try {
    assert.equal(friend.id, 1, 'the same name from another browser is another player');
    for (const phase of ['lobby', 'day']) {
      const old = tab;
      tab = await connect(url, 'Solo', key);
      assert.equal(tab.id, 0, `seat kept in ${phase}`);
      await until('old tab closed', () => old.socket.readyState === WebSocket.CLOSED);
      await until('two players, both here', () => tab.view?.phase === phase && tab.view.players.length === 2 && tab.view.players.every(p => p.connected));
      assert.equal(tab.view!.hostId, 0);
      if (phase === 'lobby') { send(tab, { t: 'start' }); await until('day', () => tab.view?.phase === 'day'); }
    }
    // With the first player gone, the one still here may end the match.
    tab.socket.close();
    await until('host passes on', () => friend.view?.hostId === 1);
    send(friend, { t: 'restart' });
    await until('lobby', () => friend.view?.phase === 'lobby');
  } finally {
    tab.socket.close();
    friend.socket.close();
    await new Promise(r => setTimeout(r, 100));
    wss.close();
    http.close();
  }
});

test('a match waits for a lone player who dropped out', async () => {
  const http = createServer();
  const wss = new WebSocketServer({ server: http, maxPayload: 4096 });
  const room = new GameRoom();
  wss.on('connection', s => room.connect(s));
  await new Promise<void>(r => http.listen(0, '127.0.0.1', r));
  const url = `ws://127.0.0.1:${(http.address() as AddressInfo).port}`;
  let me = await connect(url, 'Solo');
  try {
    send(me, { t: 'start' });
    await until('day', () => me.view?.phase === 'day' && me.snapshots > 2);
    me.socket.close();
    await new Promise(r => setTimeout(r, 150));
    const left = me.lastTick;
    await new Promise(r => setTimeout(r, 1000));
    me = await connect(url, 'Solo');
    await until('same match', () => me.view?.phase === 'day' && me.snapshots > 0);
    assert.ok(me.lastTick >= left && me.lastTick - left < 15, `the clock stood still: ${left} to ${me.lastTick}`);
  } finally {
    send(me, { t: 'restart' });
    await new Promise(r => setTimeout(r, 100));
    me.socket.close();
    wss.close();
    http.close();
  }
});
