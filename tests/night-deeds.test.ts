// What the dawn report says about each choice: every number is checked against the harm it is about.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import type { PickDeed } from '../shared/protocol.ts';
import { readySkill, type SigilId } from '../shared/sigil-catalog.ts';
import { damageBuilding, damageStructure, dealDamage } from '../server/sim/damage.ts';
import { credited } from '../server/sim/deeds.ts';
import { Match } from '../server/sim/match.ts';
import type { Entity } from '../server/sim/sim-types.ts';
import { castSkill } from '../server/sim/skill-casting.ts';

/** A night with one squad of fire mages and nobody else about. */
function night(sigils: SigilId[] = []) {
  const m = new Match(7), w = m.world;
  m.addPlayer('A', 'ivory');
  m.start();
  const p = w.players[0];
  p.gold = 9999;
  assert.equal(m.command(0, { t: 'build', kind: 'squad', unit: 'ivory_apprentice', x: -14, z: 14, rot: 0 }), null);
  m.step();
  const b = w.buildings.at(-1)!;
  b.build!.sigils = [...sigils];
  for (const s of sigils) p.taken.set(`${b.id}:${s}`, 1);
  let over = false;
  m.director.tick = () => undefined;
  Object.defineProperty(m.director, 'finished', { get: () => over });
  m.command(0, { t: 'skipDay' });
  m.step();
  assert.equal(w.phase, 'night');
  const mage = b.members[0];
  const foe = (x: number, z: number, hp = 1e6): Entity => { const e = w.spawn(findActor('m_ogre')!, -1, x, z); e.maxHp = e.hp = hp; e.speed = 0; e.block = 0; return e; };
  const cast = (x: number, z: number): void => { w.hash.rebuild(w.entities); mage.skills = [readySkill(findActor('ivory_fire')!.skill!, b.build!.sigils)]; castSkill(w, mage, 0, x, z, null); };
  const wait = (seconds: number): void => { for (let i = 0; i < seconds * 20; i++) { w.time += 0.05; w.runDelayed(); } };
  const got = (ref: string, squad = b.id): number => credited(w.nightLog!.picks, 0, 'reward', squad, ref) ?? 0;
  const end = () => { over = true; for (const e of w.entities) if (e.team === 1) e.alive = false; w.monstersAlive = 0; m.step(); assert.equal(w.phase, 'day'); return m.view(0).report!; };
  return { m, w, p, b, mage, foe, cast, wait, got, end };
}
const near = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= Math.abs(b) * 0.02 + 1, `${what}: ${a}, not ${b}`);

test('one blow can never count for more than the life it took', () => {
  const { w, mage, b, foe } = night(), e = foe(0, 60, 50);
  dealDamage(w, e, 1e6, 'magic', mage, { ignoreBlock: true });
  assert.equal(w.nightLog!.harm[0], 50);
  assert.equal(w.nightLog!.squadHarm.get(b.id), 50);
});

test('a second cast counts as won, the weaker first one as lost', () => {
  const plain = night(), a = plain.foe(0, 60);
  plain.cast(0, 60); plain.wait(4);
  const once = 1e6 - a.hp;
  assert.ok(once > 0);
  const twin = night(['double']), c = twin.foe(0, 60);
  twin.cast(0, 60); twin.wait(4);
  near(twin.got('double'), 1e6 - c.hp - once, 'double');
});

test('squeezed reach is charged with everyone it no longer finds', () => {
  const s = night(['focus']), r = findActor('ivory_fire')!.skill!.radius;
  s.foe(r * 0.85, 60);
  s.cast(0, 60); s.wait(4);
  assert.ok(s.got('focus') < 0, `${s.got('focus')}`);
  const t = night(['focus']);
  t.foe(0, 60);
  t.cast(0, 60); t.wait(4);
  assert.ok(t.got('focus') > 0);
});

test('wide reach earns whom only it finds and pays for the weaker blow', () => {
  const r = findActor('ivory_fire')!.skill!.radius, far = night(['wide']);
  far.foe(r * 1.2, 60);
  far.cast(0, 60); far.wait(4);
  assert.ok(far.got('wide') > 0);
  const middle = night(['wide']);
  middle.foe(0, 60);
  middle.cast(0, 60); middle.wait(4);
  assert.ok(middle.got('wide') < 0);
});

test('the report tells the choices of the day before, who carried the night and who broke the wall', () => {
  const { w, p, b, mage, foe, cast, wait, end } = night(['double']);
  const e = foe(0, 60);
  cast(0, 60); wait(4);
  dealDamage(w, e, 100, 'phys', p.hero, { ignoreBlock: true });
  damageStructure(w, 0, 10, null, 'plot:flood');
  damageStructure(w, 0, 1e9, e);
  assert.ok(mage.alive);
  const report = end(), [mine] = report.players;
  assert.equal(report.lost, false);
  assert.equal(report.breaches.length, 1);
  assert.equal(report.breaches[0].by, 'm_ogre');
  assert.ok(report.breaches[0].percent > 90);
  assert.equal(mine.squads[0].id, b.id);
  assert.ok(mine.squads[0].share + mine.heroShare >= 99 && mine.heroShare > 0);
  const pick = mine.picks.find((d: PickDeed) => d.ref === 'double')!;
  assert.ok(pick.fresh && pick.what === 'reward' && pick.unit === 'damage' && pick.amount !== 0);
});

test('a squad whose house is lost keeps its line, and its cards come back as rewards', () => {
  const { w, p, b, foe, cast, wait, end } = night(['double', 'wide']), due = p.cardsDue;
  foe(0, 60);
  cast(0, 60); wait(4);
  damageBuilding(w, b, 1e9);
  assert.ok(!b.alive);
  assert.equal(p.cardsDue, due + 2);
  const [mine] = end().players;
  assert.equal(mine.squads[0].id, b.id);
  assert.ok(mine.picks.some(d => d.ref === 'double' && d.squad === b.id));
});

test('a lost night is told as well, and the report stays for the second try', () => {
  const { m, w } = night();
  w.keepHp = 0;
  m.step();
  assert.equal(w.phase, 'lost');
  assert.ok(m.view(0).report!.lost);
  assert.equal(w.players[0].stars, 0);
  assert.equal(m.retry(), true);
  assert.ok(m.view(0).report!.lost);
});
