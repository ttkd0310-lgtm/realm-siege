import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { WrathShow } from '../client/src/comic/wrath-show.ts';
import { Match } from '../server/sim/match.ts';
import { feedWrath } from '../server/sim/wrath.ts';
import { findActor } from '../shared/actor-catalog.ts';
import { parseCommand } from '../shared/protocol.ts';
import { WRATH_MAX, WRATH_SECONDS } from '../shared/wrath.ts';

test('two players of the same faction aim independently and both effects finish', () => {
  const m = new Match(11), w = m.world;
  for (const name of ['An', 'Binh']) m.addPlayer(name, 'holy');
  m.start();
  for (const id of [0, 1]) {
    w.players[id].gold = 5000;
    assert.equal(m.command(id, { t: 'build', kind: 'holy_tomb', x: id ? 14 : -14, z: 14, rot: 0 }), null);
    m.command(id, { t: 'skipDay' });
  }
  m.step();
  feedWrath(w, w.nightValue * 2);
  assert.deepEqual(w.players.map(p => p.wrath), [WRATH_MAX, WRATH_MAX]);
  const targets = [[0, -52], [52, 0], [-52, 0]].map(([x, z]) => {
    const e = w.spawn(findActor('m_skeleton')!, -1, x, z);
    e.speed = 0;
    return e;
  });
  assert.equal(parseCommand({ t: 'wrath', side: 4 }), null);
  assert.equal(m.command(0, { t: 'wrath', side: 0 }), null);
  assert.equal(w.players[1].wrath, WRATH_MAX);
  assert.ok(m.command(0, { t: 'wrath', side: 3 }));
  assert.equal(m.command(1, { t: 'wrath', side: 1 }), null);
  const spells = m.drainFx().filter(e => e[0] === 'u');
  assert.deepEqual(spells, [['u', 'holy', 0, 0], ['u', 'holy', 1, 1]]);
  const scene = new Scene();
  const show = new WrathShow(scene, { async compileAsync() {} } as unknown as WebGLRenderer,
    new PerspectiveCamera(), { rise() {}, strike() {}, end() {} });
  show.play('holy', 0, 0);
  const first = scene.children.length;
  assert.ok(first > 0);
  show.update(1, 1);
  show.play('holy', 1, 1);
  assert.equal(scene.children.length, first * 2);
  show.update(5.5, 6.5);
  assert.equal(scene.children.length, first);
  show.update(1, 7.5);
  assert.equal(scene.children.length, 0);
  for (let i = 0; i < WRATH_SECONDS * 20; i++) m.step();
  assert.deepEqual(targets.map(e => e.alive), [false, false, true]);
});
