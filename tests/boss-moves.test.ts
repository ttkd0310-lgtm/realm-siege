import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { BOSS_GUIDE, bossGuide, inMark, type Mark } from '../shared/boss-guide.ts';
import { sidePoint } from '../shared/castle-layout.ts';
import type { Side } from '../shared/game-constants.ts';
import { movesOf, stagger } from '../server/sim/boss-moves.ts';
import { dealDamage, isAirborne } from '../server/sim/damage.ts';
import { turnLand } from '../server/sim/terrain.ts';
import { Match } from '../server/sim/match.ts';
import type { Entity } from '../server/sim/sim-types.ts';

const BOSSES = ['m_bonedragon', 'm_giantking', 'm_lichking', 'm_broodqueen', 'm_hellwyrm', 'm_pitlord', 'm_abyssking', 'm_sporeking'];

function duel(id: string, side: Side = 2, out = 12, seed = 3): { m: Match; boss: Entity; hero: Entity; seen: Set<string>; run: (s: number, each?: () => void) => void } {
  const m = new Match(seed);
  m.addPlayer('A', 'fury');
  m.start();
  const spot = [-12, 12].map(x => m.command(0, { t: 'build', kind: 'squad', unit: 'fury_axe', x, z: 14, rot: 0 }));
  void spot;
  m.command(0, { t: 'skipDay' });
  m.step();
  const w = m.world;
  for (const e of w.entities) if (e.team === 1) e.alive = false;
  w.compact();
  w.monstersAlive = 0;
  w.keepHp = w.keepMax = 1e9;
  w.attackSides = [side];
  const [x, z] = sidePoint(side, 0, out), boss = w.spawn(findActor(id)!, -1, x, z), hero = w.players[0].hero!, seen = new Set<string>();
  hero.maxHp = hero.hp = 1e9;
  [hero.x, hero.z] = sidePoint(side, 3, 4);
  hero.dmg = 0;
  hero.skills = [];
  const run = (s: number, each?: () => void): void => {
    for (let i = 0; i < s * 20; i++) {
      each?.();
      m.step();
      for (const e of m.drainFx()) if (e[0] === 'm' && e[1] === boss.id) seen.add(e[2]);
    }
  };
  return { m, boss, hero, seen, run };
}

test('every boss has a guide, and no two bosses share a set of blows', () => {
  assert.deepEqual(BOSS_GUIDE.map(g => g.id).sort(), [...BOSSES].sort());
  for (const id of BOSSES) { assert.ok(findActor(id)); assert.ok(movesOf(id).length >= 2, id); assert.ok(bossGuide(id)!.weak.length > 20); }
  assert.equal(new Set(BOSSES.map(id => movesOf(id).join())).size, BOSSES.length);
});

test('marks reach exactly as far as they are drawn', () => {
  const m = (shape: Mark['shape'], x2: number, z2: number, size: number): Mark => ({ shape, x: 0, z: 0, x2, z2, size });
  assert.ok(inMark(m(0, 0, 0, 3), 2.9, 0) && !inMark(m(0, 0, 0, 3), 3.1, 0));
  assert.ok(inMark(m(1, 10, 0, 4), 5, 1.9) && !inMark(m(1, 10, 0, 4), 5, 2.1) && !inMark(m(1, 10, 0, 4), -3, 0));
  assert.ok(inMark(m(2, 0, 10, 0.5), 2, 8) && !inMark(m(2, 0, 10, 0.5), 8, 2) && !inMark(m(2, 0, 10, 0.5), 0, -5));
  assert.ok(!inMark(m(3, 5, 0, 14), 4, 0) && inMark(m(3, 5, 0, 14), 6, 0) && !inMark(m(3, 5, 0, 14), 15, 0));
});

test('left to itself, every boss shows at least two of its own blows within half a minute', () => {
  for (const id of BOSSES) {
    const { boss, seen, run } = duel(id);
    // Hurt enough for whatever a boss only does when hurt, but not for the next phase.
    boss.hp = boss.maxHp * 0.8;
    run(35, () => { boss.hp = Math.max(boss.hp, boss.maxHp * 0.72); });
    const kinds = [...seen].filter(x => x !== 'open' && x !== 'broken');
    assert.ok(kinds.length >= 2, `${id}: ${[...seen].join()}`);
  }
});

test('the bone dragon struck hard in its dive falls out of the sky', () => {
  const { m, boss, seen, run } = duel('m_bonedragon');
  run(40, () => { if ((boss.boss?.brace ?? 0) > 0) dealDamage(m.world, boss, boss.maxHp * 0.002, 'magic', null); });
  assert.ok(seen.has('dive') && seen.has('broken'), [...seen].join());
});

test('a broken boss lies open: it does not move, and is hurt half as much again', () => {
  const { m, boss, run } = duel('m_pitlord');
  run(1);
  const before = dealDamage(m.world, boss, 1000, 'phys', null, { ignoreBlock: true });
  stagger(m.world, boss, 5);
  const { x, z } = boss;
  assert.ok(dealDamage(m.world, boss, 1000, 'phys', null, { ignoreBlock: true }) > before * 1.4);
  run(4);
  assert.deepEqual([boss.x, boss.z], [x, z]);
  assert.equal(isAirborne(boss), false);
});

test('only a hero can cut the lich short, and then nobody rises', () => {
  const { m, boss, hero, seen, run } = duel('m_lichking');
  let raised = 0;
  run(60, () => {
    if (boss.boss?.by === 'hero' && boss.boss.brace > 0) {
      dealDamage(m.world, boss, boss.maxHp * 0.001, 'phys', null);
      assert.ok(boss.boss.brace > 0);
      dealDamage(m.world, boss, boss.maxHp * 0.02, 'phys', hero);
    }
    raised += m.world.entities.filter(e => e.alive && e.def.id === 'm_boneknight').length;
    boss.hp = boss.maxHp;
  });
  assert.ok(seen.has('raise') && seen.has('broken'), [...seen].join());
  assert.equal(raised, 0);
});

test('the brood queen comes up in the yard and her eggs hatch unless they are broken', () => {
  const { m, boss, seen, run } = duel('m_broodqueen');
  let eggs = 0, ghouls = 0;
  run(40, () => {
    boss.hp = boss.maxHp;
    eggs = Math.max(eggs, m.world.entities.filter(e => e.alive && e.def.id === 'm_egg').length);
    ghouls = Math.max(ghouls, m.world.entities.filter(e => e.alive && e.def.id === 'm_ghoul').length);
  });
  assert.ok(seen.has('burrow') && seen.has('erupt') && seen.has('lay'), [...seen].join());
  assert.ok(eggs > 0 && eggs <= 8);
  assert.ok(ghouls > 0);
});

test('the lich freezes the stream, and the wyrm sets the wood alight', () => {
  const lich = duel('m_lichking', 1, 14);
  // Only a stream whose bridge a trap has brought down is worth freezing.
  turnLand(lich.m.world, 1, () => {});
  for (let s = 0; s < 240 && lich.m.world.terrain[1].state !== 2; s++) lich.run(1, () => { lich.boss.hp = lich.boss.maxHp; });
  assert.equal(lich.m.world.terrain[1].state, 2);
  const wyrm = duel('m_hellwyrm', 0, 20);
  wyrm.run(1);
  assert.equal(wyrm.m.world.terrain[0].state, 1);
});
