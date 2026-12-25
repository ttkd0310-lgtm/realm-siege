import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { sidePoint } from '../shared/castle-layout.ts';
import type { Side } from '../shared/game-constants.ts';
import { aroundCliffs, CLIFFS, FOREST, HILL, MARK_SECONDS, outOfCliffs, STREAM, TERRAIN } from '../shared/terrain-sides.ts';
import { canTarget } from '../server/sim/combat.ts';
import { dealDamage } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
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
function stand(m: Match, hero: Entity, side: Side): void {
  [hero.x, hero.z] = TERRAIN[side].mark;
  m.command(0, { t: 'hero', x: hero.x, z: hero.z });
  run(m, MARK_SECONDS + 0.3);
}

test('every mark lies on its own side, outside the wall, and off the cliffs', () => {
  for (const def of TERRAIN) {
    const [x, z] = def.mark;
    assert.deepEqual(outOfCliffs(x, z), [x, z]);
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) > 34, def.name);
  }
});

test('the wood hides the horde from afar until a hero sets it alight', () => {
  const { m, hero, put } = night();
  const foe = put('m_ogre', 0, (FOREST.near + FOREST.far) / 2, 12);
  foe.speed = foe.attackTimer = 0;
  run(m, 0.4);
  const archer = { ...hero, x: foe.x, z: foe.z + 20, range: 30 } as Entity;
  assert.equal(canTarget(archer, foe), false);
  assert.equal(canTarget({ ...archer, z: foe.z + 5 } as Entity, foe), true);
  stand(m, hero, 0);
  assert.equal(m.world.terrain[0].state, 1);
  run(m, 5.5);
  assert.equal(canTarget(archer, foe), true);
  assert.ok(foe.hp < foe.maxHp * 0.6, `${foe.hp}/${foe.maxHp}`);
});

test('the bridge is fast; once it is down everyone wades, slow and wet', () => {
  const { m, hero, put } = night();
  const a = put('m_zombie', 1, STREAM.out);
  a.speed = 0;
  run(m, 0.4);
  assert.ok(a.pace > 1);
  stand(m, hero, 1);
  assert.equal(m.world.terrain[1].state, 1);
  assert.ok(a.hp < a.maxHp * 0.7);
  run(m, 0.4);
  assert.ok(a.pace < 1 && a.wetUntil > m.world.time);
  const dry = put('m_zombie', 0, 60), wet = dealDamage(m.world, a, 10, 'magic', null);
  assert.ok(wet > dealDamage(m.world, dry, 10, 'magic', null) * 1.2);
});

test('the hill lengthens the reach of whoever holds it, and can be lost again', () => {
  const { m, hero, put } = night();
  const shooter = put('m_archer', 2, HILL.out, HILL.t), plain = shooter.range;
  shooter.speed = 0;
  run(m, 0.4);
  assert.ok(shooter.range > plain * 1.3);
  shooter.alive = false;
  stand(m, hero, 2);
  assert.equal(m.world.terrain[2].holder, 1);
  hero.x = hero.z = 0;
  m.command(0, { t: 'halt' });
  put('m_ogre', 2, HILL.out, HILL.t).speed = 0;
  run(m, 4);
  assert.equal(m.world.terrain[2].holder, 2);
});

test('the gorge shields from arrows and towers until the rocks come down', () => {
  const { m, hero, put } = night();
  const foe = put('m_ogre', 3, 22);
  foe.speed = 0;
  run(m, 0.4);
  const shot = () => dealDamage(m.world, foe, 100, 'phys', null, { by: 'towers', ignoreBlock: true });
  const covered = shot();
  stand(m, hero, 3);
  run(m, 1.6);
  assert.ok(foe.hp < foe.maxHp * 0.4);
  assert.ok(Math.abs(shot() - covered * 2) < 1);
});

test('walking off the mark undoes the work, and dawn restores the land', () => {
  const { m, hero } = night();
  [hero.x, hero.z] = TERRAIN[0].mark;
  m.command(0, { t: 'hero', x: hero.x, z: hero.z });
  run(m, 1);
  assert.ok(m.world.terrain[0].progress > 0.3);
  hero.x = hero.z = 0;
  m.command(0, { t: 'halt' });
  run(m, 1.5);
  assert.equal(m.world.terrain[0].progress, 0);
  stand(m, hero, 0);
  for (const e of m.world.entities) if (e.team === 1) e.alive = false;
  m.world.monstersAlive = 0;
  m.director.plan(m.world, 1);
  m.cheat(0, 0, 2);
  assert.equal(m.world.terrain[0].state, 0);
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

