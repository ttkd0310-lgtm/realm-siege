// The beasts that get worse the longer they are left alone, the measures against them, and the
// three bosses that only come on the last night.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { isInsideCastle } from '../shared/castle-layout.ts';
import { ANSWERS, STRIKES, type StrikeId } from '../shared/strikes.ts';
import { HORDE_IDS, waveFor } from '../shared/wave-table.ts';
import { dealDamage, kill } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
import { ST, type Entity } from '../server/sim/sim-types.ts';
import { mimicGold } from '../server/sim/strike-beasts.ts';
import { marks } from '../server/sim/strike-forces.ts';

/** One squad of archers on the wall, no hero, and only the monsters the test puts there. */
function stage(id: StrikeId, prepared = false) {
  const m = new Match(4), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  w.players[0].gold = 1000;
  assert.equal(m.command(0, { t: 'build', kind: 'squad', unit: 'holy_hunter', x: 0, z: 12, rot: 0 }), null);
  m.director.tick = () => undefined;
  Object.defineProperty(m.director, 'finished', { value: false });
  m.command(0, { t: 'skipDay' });
  m.step();
  w.players[0].hero!.alive = false;
  w.players[0].hero = null;
  w.players[0].heroRespawn = 999;
  w.event = null;
  w.strikes = [{ id, side: 2 }];
  if (prepared) w.preps.set(id, 0);
  const house = w.buildings[0];
  const put = (kind: string, x: number, z: number): Entity => {
    const e = w.spawn(findActor(kind)!, -1, x, z);
    e.maxHp = e.hp = 1e6; // Lives long enough to show what it does.
    marks(w, e, id);
    return e;
  };
  const run = (seconds: number, until: () => boolean = () => false) => {
    for (let i = 0; i < seconds * 20 && !until(); i++) { m.step(); m.drainFx(); }
  };
  const count = (kind: string): number => w.entities.filter(e => e.alive && e.def.id === kind).length;
  return { m, w, house, put, run, count };
}

test('every pair of means is the answer to some force, so no single build is safe', () => {
  const pairs = new Set(STRIKES.filter(s => ANSWERS[s.id].length === 2).map(s => [...ANSWERS[s.id]].sort().join('+')));
  assert.equal(pairs.size, 10);
});

test('toadstools take root outside, weaken the wall and sprout; lime stops both', () => {
  for (const prepared of [false, true]) {
    const s = stage('fungi', prepared);
    const spore = s.put('m_spore', 0, 60);
    s.run(30, () => spore.phase === 1);
    assert.equal(spore.phase, 1);
    assert.ok(!isInsideCastle(spore.x, spore.z));
    const { x, z } = spore;
    let sprouts = 0;
    s.run(15, () => { sprouts = Math.max(sprouts, s.count('m_sporeling')); return false; });
    assert.deepEqual([spore.x, spore.z], [x, z], 'rooted');
    assert.equal(s.house.members.some(e => e.statusTime[ST.weak] > 0), !prepared);
    assert.equal(sprouts > 0, !prepared);
  }
});

test('a rooted toadstool pulls itself out in the end, so a night cannot stall on it', () => {
  const s = stage('fungi');
  const spore = s.put('m_spore', 0, 50);
  s.run(70, () => spore.phase === 2);
  assert.equal(spore.phase, 2);
});

test('crabs drag shooters off the wall for a while; grease stops them', () => {
  const s = stage('crabs');
  s.put('m_crab', 0, 40);
  s.run(30, () => s.house.members.some(e => !e.onWall));
  const down = s.house.members.find(e => !e.onWall)!;
  assert.ok(down);
  assert.ok(!isInsideCastle(down.x, down.z), 'among the horde');
  for (const e of s.w.entities) if (e.team === 1) e.alive = false;
  s.run(12);
  assert.ok(down.alive && down.onWall, 'back at its post');
  const g = stage('crabs', true);
  g.put('m_crab', 0, 40);
  g.run(30);
  assert.ok(g.house.members.every(e => e.onWall));
});

test('moths settle by a house and breed; smoke leaves them barren', () => {
  for (const prepared of [false, true]) {
    const s = stage('moths', prepared);
    const moth = s.put('m_moth', 0, 60);
    s.run(30, () => moth.phase === 1);
    assert.ok(!moth.flying && isInsideCastle(moth.x, moth.z), 'within reach of the yard');
    s.run(10, () => s.count('m_mothling') > 0);
    assert.equal(s.count('m_mothling'), prepared ? 0 : 4);
  }
});

test('a drake grows on the fallen until it flies; burnt bodies feed nobody', () => {
  for (const prepared of [false, true]) {
    const s = stage('drakes', prepared);
    const drake = s.put('m_drake', 0, 80);
    s.run(0.2);
    for (let i = 0; i < 12; i++) {
      const e = s.w.spawn(findActor('m_skeleton')!, -1, drake.x + 2, drake.z);
      s.run(0.1);
      kill(s.w, e, null);
    }
    assert.equal(drake.def.id, prepared ? 'm_drake' : 'm_drake4');
    assert.equal(drake.flying, !prepared);
  }
  const s = stage('drakes'), drake = s.put('m_drake', 0, 80);
  s.run(0.2);
  for (let i = 0; i < 6; i++) { const e = s.w.spawn(findActor('m_skeleton')!, -1, 2, 80); e.lifetime = 30; s.run(0.1); kill(s.w, e, null); }
  assert.equal(drake.def.id, 'm_drake', 'summons are no food');
});

test('a chest draws every archer, pays when broken, and drilled archers ignore it', () => {
  for (const prepared of [false, true]) {
    const s = stage('mimics', prepared);
    const chest = s.put('m_mimic', 0, 48), foe = s.put('m_shield', 3, 38);
    foe.speed = 0; chest.speed = 0;
    s.run(15);
    const on = (e: Entity) => s.house.members.filter(a => a.target === e).length;
    if (prepared) assert.ok(on(foe) > 0); else { assert.ok(on(chest) > 0); assert.equal(on(foe), 0); }
    const gold = s.w.players[0].gold;
    chest.lifetime = 5; // Pays no bounty, so only the spill counts.
    dealDamage(s.w, chest, 1e9, 'phys', null);
    assert.equal(s.w.players[0].gold, gold + mimicGold(s.w.night));
  }
});

test('the last night brings the greatest of both armies, and nobody is met twice', () => {
  for (const a of HORDE_IDS) for (const b of HORDE_IDS) {
    if (a === b) continue;
    const met = [5, 8, 10].flatMap(n => waveFor(n, a, b).bosses);
    assert.equal(met.length, 4);
    assert.equal(new Set(met).size, 4, `${a}+${b}`);
  }
});

test('the abyss king leans on his horde, the grove heals its king, the wyrm burns houses from the air', () => {
  const boss = (id: string, share: number, z: number) => {
    const s = stage('sappers'), e = s.put(id, 0, z);
    for (const m of s.house.members) m.dmg = 0;
    e.strike = null;
    e.hp = e.maxHp * share;
    return { ...s, e };
  };
  const k = boss('m_abyssking', 0.6, 70);
  k.run(1);
  assert.ok(k.e.statusTime[ST.guard] > 0);
  for (const o of k.w.entities) if (o.def.id === 'm_imp') o.alive = false;
  k.run(2);
  assert.equal(k.e.statusTime[ST.guard], 0);
  const g = boss('m_sporeking', 0.6, 70);
  g.run(1);
  // Its own healing blow is tried in boss-moves.test.ts.
  g.e.boss!.nextAt = Infinity;
  const hp = g.e.hp;
  g.run(3);
  assert.ok(g.e.hp > hp);
  for (const o of g.w.entities) if (o.def.id === 'm_spore') o.alive = false;
  g.run(1);
  const bare = g.e.hp;
  g.run(3);
  assert.ok(g.e.hp <= bare);
  const w = boss('m_hellwyrm', 0.6, 90);
  w.run(0.6);
  w.e.hp = w.e.maxHp * 0.3;
  w.run(14, () => w.house.hp < w.house.maxHp);
  assert.ok(w.e.flying && w.house.hp < w.house.maxHp);
});
