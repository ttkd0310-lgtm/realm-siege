// Fighters stand on the side about to be attacked; shooters are spread round the wall and run to
// where the monsters are. Either stays where its player put it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FactionId } from '../shared/actor-types.ts';
import { parseCommand } from '../shared/protocol.ts';
import { baseJobsOf } from '../shared/squad-build.ts';
import { findActor } from '../shared/actor-catalog.ts';
import { sideFacing, sidePoint, structureAt } from '../shared/castle-layout.ts';
import type { Side } from '../shared/game-constants.ts';
import { Match } from '../server/sim/match.ts';
import type { Entity } from '../server/sim/sim-types.ts';

function solo(seed: number, faction: FactionId = 'holy'): Match {
  const m = new Match(seed);
  m.addPlayer('A', faction);
  m.start();
  return m;
}
const build = (m: Match, unit: string, x: number, z: number) => assert.equal(m.command(0, { t: 'build', kind: 'squad', unit, x, z, rot: 0 }), null);
const run = (m: Match, seconds: number) => { for (let i = 0; i < seconds * 20; i++) { m.step(); m.drainFx(); } };

test('every shooting squad of every faction fights from the wall on night 1, wherever its house stands', () => {
  const corners = [[10, 10], [-10, 10], [10, -8], [-10, -8]];
  for (const faction of ['holy', 'ivory', 'fury', 'wild'] as const) {
    for (const job of baseJobsOf(faction).filter(u => u.cls === 'ranged' || u.cls === 'mage')) {
      corners.forEach(([x, z], seed) => {
        const m = solo(seed + 1, faction);
        build(m, job.id, x, z);
        const b = m.world.buildings[0];
        m.command(0, { t: 'skipDay' });
        run(m, 1);
        assert.ok(b.members.length > 0 && b.members.every(o => o.onWall), `${job.id} is up on the wall`);
        let shot = false;
        for (let i = 0; i < 60 && !shot; i++) { run(m, 1); shot = b.members.some(o => o.target); }
        assert.ok(shot, `${job.id} finds something to shoot`);
      });
    }
  }
});

test('squads follow the attack each morning, but a chosen side is kept until released', () => {
  const m = solo(3);
  build(m, 'holy_militia', 10, 10);
  build(m, 'holy_hunter', -10, 10);
  const [free, held] = m.world.buildings;
  const away = [0, 1, 2, 3].find(s => !m.director.attackSides.includes(s as 0))! as 0 | 1 | 2 | 3;
  assert.equal(m.command(0, { t: 'assign', id: held.id, side: away }), null);
  for (let night = 2; night <= 9; night++) {
    m.cheat(0, 1000, night);
    assert.equal(m.command(0, { t: 'scout', what: 'horde' }), null);
    assert.ok(m.director.attackSides.includes(free.side), `night ${night}`);
    assert.equal(held.side, away, `night ${night} keeps the choice`);
  }
  run(m, 25);
  assert.ok(held.members.every(o => side(o) === away), 'and its people are there');
  assert.equal(m.command(0, { t: 'assign', id: held.id, side: -1 }), null);
  assert.equal(held.pinned, false);
});

const side = (e: Entity): Side => sideFacing(e.x, e.z);
/** Four hunter squads and a night whose monsters are put down by hand and never move. */
function watch() {
  const m = solo(5);
  m.cheat(0, 9000, 9);
  for (const [x, z] of [[10, 10], [-10, 10], [10, -8], [-10, -8]]) build(m, 'holy_hunter', x, z);
  run(m, 1);
  const w = m.world, all = () => w.buildings.flatMap(b => b.members), on = (s: Side) => all().filter(o => o.onWall && side(o) === s).length;
  const night = () => { w.phase = 'night'; m.director.tick = () => undefined; w.monstersAlive = 1; };
  const horde = (s: Side, n: number, t = 0) => Array.from({ length: n }, (_, i) => {
    const [x, z] = sidePoint(s, t + (i % 5) - 2, 45 + i / 5);
    const e = w.spawn(findActor('m_skeleton')!, -1, x, z, 1, null, 9999);
    e.speed = 0;
    return e;
  });
  return { m, w, all, on, night, horde };
}

test('by day shooters stand spread round the whole wall', () => {
  const { m, on, all } = watch();
  run(m, 25);
  for (const s of [0, 1, 2, 3] as const) assert.ok(on(s) >= 3 && on(s) <= all().length / 2, `side ${s} has ${on(s)}`);
});

test('at night they run along the wall to the monsters, and to another side when those come from there', () => {
  const { m, w, on, all, night, horde } = watch();
  night();
  const first = horde(1, 20);
  let last = all().map(o => [o.x, o.z]);
  for (let i = 0; i < 25 * 20; i++) {
    m.step(); m.drainFx();
    const now = all().map(o => [o.x, o.z]);
    assert.ok(now.every(([x, z], k) => Math.hypot(x - last[k][0], z - last[k][1]) < 1), 'nobody jumps');
    assert.ok(now.every(([x, z]) => Math.abs(Math.max(Math.abs(x), Math.abs(z)) - 29.4) < 0.1), 'nobody leaves the wall');
    last = now;
  }
  assert.equal(on(1), all().length, 'all on the only side under attack');
  horde(3, 20);
  run(m, 30);
  assert.ok(on(1) >= 5 && on(3) >= 5, `shared out: ${on(1)} and ${on(3)}`);
  const settled = all().map(o => [o.postX, o.postZ].join());
  run(m, 10);
  assert.deepEqual(all().map(o => [o.postX, o.postZ].join()), settled, 'they stand still while nothing changes');
  for (const e of first) e.alive = false;
  w.compact();
  run(m, 30);
  assert.equal(on(3), all().length);
});

test('a gap in the wall is walked round, and those on it come down', () => {
  const { m, w, on, all, night, horde } = watch();
  night();
  horde(0, 20);
  run(m, 25);
  assert.equal(on(0), all().length);
  // North to west is the short way; with a piece missing there they must go east and south about.
  w.structures[structureAt(3, -20).id].hp = 0;
  for (const e of w.entities) if (e.team === 1) e.alive = false;
  w.compact();
  horde(3, 20, 15);
  run(m, 60);
  assert.equal(on(3), all().length);
  assert.ok(all().every(o => o.z > -11), 'beyond the gap');
});

test('several fighter squads spread over the attacked sides', () => {
  const m = solo(2);
  m.cheat(0, 9000, 9);
  m.command(0, { t: 'scout', what: 'horde' });
  build(m, 'holy_militia', -10, 10);
  build(m, 'holy_militia', -10, -8);
  const sides = m.director.attackSides;
  assert.ok(sides.length >= 2);
  const [x, y] = m.world.buildings;
  assert.notEqual(x.side, y.side);
});

test('on the north wall nobody hides behind the keep, and everybody still fits', () => {
  const m = solo(1);
  m.cheat(0, 9000, 9);
  for (const [x, z] of [[10, 10], [-10, 10], [10, -8], [-10, -8]]) build(m, 'holy_hunter', x, z);
  for (const b of m.world.buildings) m.command(0, { t: 'assign', id: b.id, side: 0 });
  run(m, 25);
  const all = m.world.buildings.flatMap(b => b.members);
  assert.ok(all.length >= 16);
  assert.ok(all.every(o => o.onWall && Math.abs(o.x) >= 7 && Math.abs(o.x) <= 25.5 && o.z < -28));
});

test('a side command only accepts a real side or -1', () => {
  assert.deepEqual(parseCommand({ t: 'assign', id: 4, side: -1 }), { t: 'assign', id: 4, side: -1 });
  for (const side of [-2, 4, 1.5, '1']) assert.equal(parseCommand({ t: 'assign', id: 4, side }), null);
});
