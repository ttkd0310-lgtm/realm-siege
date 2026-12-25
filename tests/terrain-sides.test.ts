import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { sidePoint } from '../shared/castle-layout.ts';
import type { Side } from '../shared/game-constants.ts';
import { aroundCliffs, CLIFFS, FOREST, HILL, STREAM } from '../shared/terrain-sides.ts';
import { canTarget } from '../server/sim/combat.ts';
import { dealDamage } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
import { turnLand } from '../server/sim/terrain.ts';
import type { Entity } from '../server/sim/sim-types.ts';

/** A night with an empty field and a hero who cannot be hurt. */
function night(seed = 5): { m: Match; hero: Entity; put: (id: string, side: Side, out: number, t?: number) => Entity } {
  const m = new Match(seed);
  m.addPlayer('A', 'fury');
  m.start();
  m.command(0, { t: 'skipDay' });
  m.step();
  for (const e of m.world.entities) if (e.team === 1) e.alive = false;
  m.world.compact();
  m.world.monstersAlive = 0;
  // Keeps the night from ending.
  m.world.spawn(findActor('m_ladderprop')!, -1, 118, 118).maxHp = 1e9;
  const hero = m.world.players[0].hero!;
  hero.maxHp = hero.hp = 1e9;
  return { m, hero, put: (id, side, out, t = 0) => { const [x, z] = sidePoint(side, t, out); return m.world.spawn(findActor(id)!, -1, x, z); } };
}
const run = (m: Match, seconds: number): void => { for (let i = 0; i < seconds * 20; i++) m.step(); };
const turn = (m: Match, side: Side): void => { turnLand(m.world, side, () => {}); run(m, 0.4); };

test('untouched land takes no side: nobody is hidden, faster or shoots further', () => {
  const { m, hero, put } = night();
  const foes = ([0, 1, 2, 3] as Side[]).map(side => put('m_archer', side, side === 1 ? STREAM.out : side === 2 ? HILL.out : 22, side === 2 ? HILL.t : 0)), reach = foes.map(e => e.range);
  for (const e of foes) e.speed = 0;
  run(m, 0.4);
  foes.forEach((e, i) => {
    assert.deepEqual([e.pace, e.range, e.hidden], [1, reach[i], false]);
    assert.equal(canTarget({ ...hero, x: e.x, z: e.z + 20, range: 30 } as Entity, e), true);
  });
});

test('the burning wood hurts whoever is in it', () => {
  const { m, put } = night(), foe = put('m_ogre', 0, (FOREST.near + FOREST.far) / 2, 12);
  foe.speed = 0;
  turn(m, 0);
  run(m, 5.5);
  assert.ok(foe.hp < foe.maxHp * 0.7, `${foe.hp}/${foe.maxHp}`);
});

test('without the bridge everyone wades, slow and wet', () => {
  const { m, put } = night(), a = put('m_zombie', 1, STREAM.out);
  a.speed = 0;
  a.maxHp = a.hp = 1e5;
  turn(m, 1);
  assert.ok(a.pace < 1 && a.wetUntil > m.world.time);
  const dry = put('m_zombie', 0, 60), wet = dealDamage(m.world, a, 10, 'magic', null);
  assert.ok(wet > dealDamage(m.world, dry, 10, 'magic', null) * 1.2);
});

test('dawn restores the land', () => {
  const { m } = night();
  for (const side of [0, 1, 2, 3] as Side[]) turn(m, side);
  assert.ok(m.world.terrain.every(t => t.state === 1));
  m.cheat(0, 0, 2);
  assert.ok(m.world.terrain.every(t => t.state === 0));
  assert.ok(m.world.entities.every(e => e.pace === 1 && e.reachK === 1));
});

test('nobody on foot walks through the cliffs, and the way round is found', () => {
  for (const [x, z, tx, tz] of [[-70, 18, -33, 18], [-53, 30, -53, -30], [-70, -18, -33, 10], [-40, 20, -70, 14]]) {
    let px = x, pz = z;
    for (let i = 0; i < 400 && Math.hypot(tx - px, tz - pz) > 0.5; i++) {
      const [wx, wz] = aroundCliffs(px, pz, tx, tz), d = Math.hypot(wx - px, wz - pz), k = Math.min(1, 0.5 / d);
      px += (wx - px) * k;
      pz += (wz - pz) * k;
      assert.ok(!CLIFFS.some(r => px > r.x0 + 0.01 && px < r.x1 - 0.01 && pz > r.z0 + 0.01 && pz < r.z1 - 0.01), `inside at ${px}, ${pz}`);
    }
    assert.ok(Math.hypot(tx - px, tz - pz) <= 0.5, `stuck at ${px}, ${pz}`);
  }
});

test('the horde on foot gets past every side of the land to the wall', () => {
  for (const side of [0, 1, 2, 3] as Side[]) {
    const { m, put } = night(7 + side);
    const all = [-24, -12, 0, 12, 24].flatMap(t => ['m_skeleton', 'm_archer'].map(id => put(id, side, 60, t)));
    for (const e of all) e.maxHp = e.hp = 1e9;
    run(m, 45);
    for (const e of all) assert.ok(Math.max(Math.abs(e.x), Math.abs(e.z)) < 30 + 30, `${e.def.id} on side ${side} at ${e.x}, ${e.z}`);
  }
});

