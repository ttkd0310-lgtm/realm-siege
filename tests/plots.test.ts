// What the horde is up to on the land: drawn anew each night, found out for a price, and stopped in more than one way.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { gateIdOf, outwardOf, sideFacing } from '../shared/castle-layout.ts';
import { TICK_RATE, type Side } from '../shared/game-constants.ts';
import { plotDef, PLOTS, plotSpot, trapCost, type PlotId } from '../shared/plots.ts';
import { parseCommand } from '../shared/protocol.ts';
import { scoutCost } from '../shared/scouting.ts';
import { outOfCliffs } from '../shared/terrain-sides.ts';
import { Match } from '../server/sim/match.ts';
import { kill } from '../server/sim/damage.ts';
import type { Plot } from '../server/sim/plots.ts';

/** Nobody in the field but the gangs and what they build. */
function clear(m: Match): void {
  const w = m.world;
  if (w.phase !== 'night') return;
  for (const e of w.entities) if (e.alive && e.team === 1 && !w.plots.some(p => p.crew.includes(e) || p.work === e)) { e.alive = false; w.monstersAlive--; }
}
const run = (m: Match, seconds: number, until?: () => boolean): void => {
  for (let i = 0; i < seconds * TICK_RATE && !until?.(); i++) { clear(m); m.world.keepHp = m.world.keepMax; m.step(); }
};
const events = (m: Match, seconds: number): string[] => { const out: string[] = []; for (let i = 0; i < seconds * TICK_RATE; i++) { m.step(); for (const e of m.drainFx()) out.push(String(e[0])); } return out; };

/** Day 4 with exactly this plot before the castle, already found out. */
function day(id: PlotId, players = 1): { m: Match; plot: Plot; side: Side } {
  const m = new Match(11), side = plotDef(id).side;
  for (let i = 0; i < players; i++) m.addPlayer('P' + i, 'holy');
  m.start();
  m.cheat(0, 0, 4);
  const w = m.world;
  for (const p of w.players) p.gold = 5000;
  w.plannedSides = [side];
  m.director.attackSides = [side];
  w.plots = [{ id, side, stage: 'trace', progress: 0, seen: true, trap: null, ambush: null, hero: 0, at: Infinity, crew: [], size: 0, there: 0, warned: false, work: null, nextAt: 0 }];
  return { m, plot: w.plots[0], side };
}
/** Dusk with nobody in the field but the gang. The hero stays out of it. */
function night(s: { m: Match; plot: Plot }): void {
  const w = s.m.world;
  w.strikes = [];
  s.m.command(0, { t: 'skipDay' });
  s.m.step();
  w.players[0].hero!.dmg = 0;
  run(s.m, 60, () => s.plot.stage === 'work');
  assert.equal(s.plot.stage, 'work');
}
const finish = (s: { m: Match; plot: Plot }): void => run(s.m, 120, () => s.plot.stage !== 'work');

test('every plot lies on its own side, outside the wall and off the cliffs, and has its people', () => {
  assert.equal(new Set(PLOTS.map(p => p.id)).size, 8);
  for (const p of PLOTS) {
    for (const [x, z] of [p.mark, p.ambush, plotSpot({ id: null, side: p.side })]) {
      assert.equal(sideFacing(x, z), p.side, p.id);
      assert.ok(outwardOf(p.side, x, z) > 5, p.id);
      assert.deepEqual(outOfCliffs(x, z), [x, z], p.id);
    }
    assert.equal(findActor(p.crew)?.behavior, 'crew');
    if (p.work) assert.equal(findActor(p.work)?.behavior, 'prop');
  }
});

test('ten nights bring many different plots, never the same one twice running, and none on the first', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const m = new Match(seed), seen = new Set<string>();
    m.addPlayer('A', 'holy');
    m.start();
    assert.equal(m.world.plots.length, 0);
    let last: string[] = [];
    for (let n = 2; n <= 10; n++) {
      m.cheat(0, 0, n);
      const now = m.world.plots.map(p => p.id);
      assert.ok(now.length <= 2 && now.every(id => !last.includes(id)), `${last} then ${now}`);
      assert.equal(new Set(m.world.plots.map(p => p.side)).size, now.length);
      assert.ok(m.world.plots.every(p => m.director.attackSides.includes(p.side)));
      now.forEach(id => seen.add(id));
      last = now;
    }
    assert.ok(seen.size >= 5, `seed ${seed}: only ${[...seen]}`);
  }
});

test('by day the tracks show where, and only paid scouts tell what', () => {
  const { m, plot, side } = day('tower');
  plot.seen = false;
  assert.deepEqual([m.view(0).plots[0].id, m.view(0).plots[0].side], [null, side]);
  assert.notEqual(m.command(0, { t: 'plot', side, how: 'trap', id: -1 }), null);
  assert.equal(m.command(0, { t: 'scout', what: 'plot' }), null);
  assert.equal(m.world.players[0].gold, 5000 - scoutCost('plot', 4, 1));
  assert.equal(m.view(0).plots[0].id, 'tower');
  assert.notEqual(m.command(0, { t: 'scout', what: 'plot' }), null);
  assert.equal(parseCommand({ t: 'plot', side: 1, how: 'burn', id: 1 }), null);
});

test('a hero tears it up unscouted, spends the day on it and gets the trap money back', () => {
  const s = day('webs'), { m, plot } = s, p = m.world.players[0];
  assert.equal(m.command(0, { t: 'plot', side: plot.side, how: 'trap', id: -1 }), null);
  assert.equal(p.gold, 5000 - trapCost(4, 1));
  plot.seen = false;
  const [x, z] = plotSpot({ id: null, side: plot.side });
  Object.assign(p.hero!, { x, z });
  m.command(0, { t: 'halt' });
  run(m, 5, () => plot.stage === 'foiled');
  assert.equal(plot.stage, 'foiled');
  assert.deepEqual([p.gold, p.visit.plot, p.visit.site], [5000, plot.side, null]);
});

test('left alone, the gang finishes; its work does harm until it is torn down', () => {
  const s = day('poison');
  assert.equal(s.m.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x: 12, z: 0, rot: 0 }), null);
  night(s);
  finish(s);
  assert.equal(s.plot.stage, 'done');
  const [soldier] = s.m.world.buildings[0].members, before = soldier.hp;
  run(s.m, 5);
  assert.ok(soldier.hp < before);
  kill(s.m.world, s.plot.work!, null);
  assert.equal(s.plot.stage, 'broken');
});

test('the flood breaks the gate and the rocks break the wall, after a warning', () => {
  for (const id of ['flood', 'rockfall'] as const) {
    const s = day(id), w = s.m.world;
    night(s);
    finish(s);
    assert.equal(s.plot.stage, 'done', id);
    const gate = w.structures[gateIdOf(s.side)], walls = w.structures.slice(s.side * 7, s.side * 7 + 6);
    assert.ok(gate.hp > 0 && walls.every(o => o.hp > 0), 'not at once');
    run(s.m, 3.5);
    if (id === 'flood') assert.ok(gate.hp <= 0); else assert.equal(walls.filter(o => o.hp <= 0).length, 2);
  }
});

test('a trap waits for the hand of a player, takes the gang with it, and is lost once they are done', () => {
  const s = day('tower'), { m, side } = s;
  assert.equal(m.command(0, { t: 'plot', side, how: 'trap', id: -1 }), null);
  assert.notEqual(m.command(0, { t: 'plot', side, how: 'pull', id: -1 }), null, 'not by day');
  night(s);
  run(m, 40, () => s.plot.there >= s.plot.size);
  const gold = m.world.players[0].gold;
  assert.equal(m.command(0, { t: 'plot', side, how: 'pull', id: -1 }), null);
  run(m, 8, () => s.plot.stage === 'foiled');
  assert.equal(s.plot.stage, 'foiled');
  assert.ok(m.world.players[0].gold > gold, 'a bounty for everyone');
  assert.equal(m.world.terrain[side].state, 1);

  const late = day('battery');
  late.m.command(0, { t: 'plot', side: late.side, how: 'trap', id: -1 });
  night(late);
  finish(late);
  assert.equal(late.plot.stage, 'done');
  assert.notEqual(late.m.command(0, { t: 'plot', side: late.side, how: 'pull', id: -1 }), null);
});

test('a squad in ambush lies unseen, springs on the gang at work and goes home after', () => {
  const s = day('spores'), { m, side } = s;
  m.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x: 0, z: -14, rot: 0 });
  m.command(0, { t: 'build', kind: 'squad', unit: 'holy_hunter', x: 12, z: -14, rot: 0 });
  const [melee, archers] = m.world.buildings;
  assert.notEqual(m.command(0, { t: 'plot', side, how: 'ambush', id: archers.id }), null);
  assert.equal(m.command(0, { t: 'plot', side, how: 'ambush', id: melee.id }), null);
  assert.equal(m.view(0).plots[0].ambush, melee.id);
  night(s);
  run(m, 3);
  assert.ok(melee.members.length > 0 && melee.members.every(e => e.hidden));
  run(m, 40, () => melee.members.some(e => !e.hidden));
  assert.ok(s.plot.crew.some(e => e.statusTime[0] > 0), 'the gang is stunned');
  run(m, 60, () => s.plot.stage !== 'work');
  assert.equal(s.plot.stage, 'foiled');
  run(m, 1);
  assert.equal(melee.stance, 'hold');
  assert.equal(s.plot.ambush, null);
});

test('the night waits for the gang, and the next morning clears what it built', () => {
  const s = day('drum'), w = s.m.world;
  night(s);
  finish(s);
  assert.ok(s.plot.work?.alive);
  run(s.m, 2);
  assert.equal(w.drumming, true);
  s.m.cheat(0, 0, 5);
  assert.equal(w.drumming, false);
  assert.ok(!w.entities.some(e => e.alive && e.plot));
});

test('the end of a plot is told to the eye', () => {
  const s = day('battery');
  s.m.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x: 12, z: 0, rot: 0 });
  night(s);
  finish(s);
  s.m.drainFx();
  assert.ok(events(s.m, 9).includes('k'));
});
