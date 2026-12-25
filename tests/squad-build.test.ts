// Squads as characters: cards, sigils, schools, advanced jobs, legendary jobs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTORS, findActor } from '../shared/actor-catalog.ts';
import { FACTION_IDS, type FactionId } from '../shared/actor-types.ts';
import { FUSIONS } from '../shared/job-fusions.ts';
import { SCHOOLS } from '../shared/job-schools.ts';
import { readySkill } from '../shared/sigil-catalog.ts';
import { baseJobsOf, cardsFor, HERO_SQUAD, risesFor, schoolsFor, squadRules, type Reward, type SquadRef } from '../shared/squad-build.ts';
import { parseCommand } from '../shared/protocol.ts';
import { TECH_NODES } from '../shared/tech-catalog.ts';
import { castSkill } from '../server/sim/skill-casting.ts';
import { Match } from '../server/sim/match.ts';
import type { Building } from '../server/sim/sim-types.ts';
import { MAX_ZONES } from '../server/sim/zones.ts';

function solo(faction: FactionId): Match {
  const m = new Match(9);
  m.addPlayer('A', faction);
  m.start();
  m.world.night = 9;
  const p = m.world.players[0];
  p.gold = 99999;
  for (const n of TECH_NODES) if (n.faction === faction && (n.unlocks.length > 0 || n.sigils.length > 0)) p.tech.add(n.id);
  return m;
}
/** Puts one reward on the table and takes it. */
function pick(m: Match, reward: Reward): void {
  const p = m.world.players[0];
  p.cardsDue = 1;
  p.offer = [reward];
  assert.equal(m.command(0, { t: 'card', index: 0 }), null);
}
function squad(m: Match, unit: string, x: number, school?: string): Building {
  assert.equal(m.command(0, { t: 'build', kind: 'squad', unit, x, z: 14, rot: 0 }), null);
  const b = m.world.buildings.at(-1)!;
  if (school) {
    b.level = 3;
    assert.equal(m.command(0, { t: 'school', id: b.id, unit: school }), null);
  }
  m.step();
  return b;
}

test('every school, fusion and summon points at things that exist', () => {
  for (const s of SCHOOLS) {
    const unit = findActor(s.id);
    assert.ok(unit?.skill, s.id);
    assert.notEqual(s.advanced[0].job, s.advanced[1].job, `${s.id} has two real branches`);
  }
  for (const f of FACTION_IDS) for (const base of baseJobsOf(f)) assert.ok(schoolsFor(base).length >= 2, `${base.id} has a real choice`);
  for (const f of FUSIONS) assert.ok(f.schools.every(id => SCHOOLS.some(s => s.id === id)), f.id);
  const skills = [...SCHOOLS.flatMap(s => s.advanced.map(a => a.skill)), ...FUSIONS.map(f => f.skill), ...ACTORS.flatMap(a => (a.skill ? [a.skill] : []))];
  for (const sk of skills) for (const op of sk.ops) if (op.op === 'summon') assert.ok(findActor(op.unit), `${sk.name} calls ${op.unit}`);
});

test('a house raises only base jobs, and a school waits for level 2', () => {
  const m = solo('ivory');
  assert.notEqual(m.command(0, { t: 'build', kind: 'squad', unit: 'ivory_fire', x: -20, z: 14, rot: 0 }), null);
  const b = squad(m, 'ivory_apprentice', -20);
  assert.notEqual(m.command(0, { t: 'school', id: b.id, unit: 'ivory_fire' }), null);
  b.level = 2;
  assert.notEqual(m.command(0, { t: 'school', id: b.id, unit: 'ivory_golem' }), null, 'a mage cannot become a golem');
  const gold = m.world.players[0].gold;
  assert.equal(m.command(0, { t: 'school', id: b.id, unit: 'ivory_fire' }), null);
  assert.equal(m.world.players[0].gold, gold, 'the first school is free');
  m.step();
  assert.ok(b.members.length > 0 && b.members.every(e => e.def.id === 'ivory_fire'));
  b.build!.sigils.push('double');
  assert.equal(m.command(0, { t: 'school', id: b.id, unit: 'ivory_void' }), null);
  assert.ok(m.world.players[0].gold < gold);
  assert.deepEqual([b.build!.slots, b.build!.sigils], [[{ source: 'ivory_void' }], ['double']], 'sigils follow the squad into its new school');
});

test('kills fill the bar, four different cards are offered, picking one changes the squad', () => {
  const m = solo('holy');
  const b = squad(m, 'holy_apprentice', -20, 'holy_lightmage');
  const p = m.world.players[0];
  p.xp = 1.2 - 0.2;
  p.cardsDue = 2;
  p.pinned = b.id;
  m.step();
  assert.equal(p.offer.length, 4);
  assert.equal(new Set(p.offer.map(c => JSON.stringify(c))).size, 4);
  const before = JSON.stringify(b.build);
  assert.equal(m.command(0, { t: 'card', index: 0 }), null);
  assert.notEqual(JSON.stringify(b.build), before);
  assert.equal(p.cardsDue, 1);
  assert.equal(p.offer.length, 4, 'the next offer is ready at once');
  p.rerolls = 1;
  assert.equal(m.command(0, { t: 'reroll' }), null);
  assert.notEqual(m.command(0, { t: 'reroll' }), null, 'rerolls run out');
});

test('a full squad takes 3 sigils and 2 skills and then no more', () => {
  const m = solo('fury');
  const b = squad(m, 'fury_militia', -20, 'fury_berserker');
  const ref = (): SquadRef => ({ id: b.id, unit: b.unit!, level: b.level, build: b.build!, rules: squadRules('fury', m.world.players[0].tech) });
  const p = m.world.players[0];
  let taken = 0;
  while (cardsFor(ref()).length > 0 && taken < 50) {
    pick(m, cardsFor(ref())[0]);
    taken++;
  }
  assert.equal(taken, 5);
  // Nothing is left for the hero either, and the last job is reached.
  p.growth.sigils = ['wide', 'focus', 'quick'];
  b.build!.tier = 3;
  p.cardsDue = 1;
  m.step();
  assert.ok(p.offer.length === 4 && p.offer.every(c => c.t === 'gold'));
});

test('sigils bend a skill both ways', () => {
  const fire = findActor('ivory_fire')!.skill!;
  const hit = (r: ReturnType<typeof readySkill>) => r.hit;
  const plain = readySkill(fire, []);
  assert.ok(hit(readySkill(fire, ['focus'])) > hit(plain) && readySkill(fire, ['focus']).def.radius < fire.radius);
  assert.ok(readySkill(fire, ['wide']).def.radius > fire.radius && hit(readySkill(fire, ['wide'])) < hit(plain));
  assert.ok(readySkill(fire, ['quick']).def.cooldown < fire.cooldown);
  assert.equal(fire.radius, 5, 'the catalog itself is never touched');
});

test('a squad that has earned it finds both advanced jobs on the table, and a legendary one from night 8', () => {
  const m = solo('ivory');
  const b = squad(m, 'ivory_apprentice', -20, 'ivory_fire'), p = m.world.players[0];
  p.cardsDue = 1;
  m.step();
  assert.ok(p.offer.length === 4 && !p.offer.some(c => c.t === 'rise'));
  p.offer = (['wide', 'focus', 'quick', 'double'] as const).map((sigil): Reward => ({ t: 'sigil', squad: HERO_SQUAD, sigil }));
  const kept = p.offer.slice(0, 2);
  b.build!.sigils = ['double', 'quick', 'wide'];
  m.step();
  assert.deepEqual(p.offer.slice(0, 2), kept);
  assert.deepEqual(p.offer.slice(2).map(c => c.t === 'rise' && c.use), ['branch0', 'branch1'], 'side by side, the other two places stay');
  assert.equal(m.command(0, { t: 'card', index: 2 }), null);
  assert.equal(b.build!.tier, 2);
  assert.equal(b.skills[0].def.name, 'Thiên thạch');
  const ref: SquadRef = { id: b.id, unit: b.unit!, level: b.level, build: b.build!, rules: squadRules('ivory', p.tech) };
  assert.deepEqual(risesFor(ref, [ref], 7), [], 'legendary jobs wait for night 8');
  m.world.night = 8;
  pick(m, { t: 'rise', squad: b.id, use: 'pure', partner: -1 });
  assert.equal(b.build!.tier, 3);
  assert.equal(b.skills[1].def.name, 'Hỏa long');
});

test('a fusion takes two advanced squads, frees one house and keeps at most three old skills', () => {
  const m = solo('ivory');
  const a = squad(m, 'ivory_apprentice', -20, 'ivory_fire');
  const c = squad(m, 'ivory_apprentice', -14, 'ivory_frost');
  a.build!.slots.push({ source: 'ivory_void' });
  a.build!.sigils = ['wide'];
  c.build!.sigils = ['echo', 'focus', 'quick'];
  a.build!.tier = c.build!.tier = 2;
  m.world.night = 8;
  pick(m, { t: 'rise', squad: a.id, use: 'fuse', partner: c.id });
  m.step();
  assert.ok(!m.world.buildings.includes(c));
  assert.equal(a.build!.fusion, 'ivory_fire+ivory_frost');
  assert.ok(a.build!.slots.length <= 4);
  assert.deepEqual(a.build!.sigils, ['wide', 'echo', 'focus'], 'and as many cards as a squad can carry');
  assert.equal(a.skills.at(-1)!.def.name, 'Màn sương bỏng');
  assert.equal(m.world.entities.filter(e => e.alive && e.home === c).length, 0);
});

test('every evolved and hybrid skill can be cast with every sigil', () => {
  const m = solo('ivory');
  const b = squad(m, 'ivory_apprentice', -20, 'ivory_fire');
  m.world.phase = 'night';
  const lead = b.members[0];
  const skills = [...SCHOOLS.flatMap(s => [findActor(s.id)!.skill!, ...s.advanced.map(a => a.skill)]), ...FUSIONS.map(f => f.skill)];
  for (const sk of skills) {
    for (const sigils of [['double', 'echo', 'trail'], ['chain', 'resonance', 'drain'], ['heavy', 'wide', 'own']] as const) {
      const foe = m.world.spawn(findActor('m_ogre')!, -1, 0, -45);
      m.world.hash.rebuild(m.world.entities);
      lead.skills = [readySkill(sk, sigils, true)];
      castSkill(m.world, lead, 0, foe.x, foe.z, foe);
      for (let i = 0; i < 30; i++) m.world.time += 0.05, m.world.runDelayed();
    }
  }
  assert.ok(m.world.zones.length <= MAX_ZONES);
  for (const e of m.world.entities) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x), e.def.id);
});

test('only a lone player can stop the clock', () => {
  const m = solo('wild');
  m.command(0, { t: 'pause', on: true });
  const t = m.world.time;
  m.step();
  assert.equal(m.world.time, t);
  m.addPlayer('B', 'holy');
  m.step();
  assert.ok(m.world.time > t);
});

test('malformed build commands are dropped', () => {
  for (const bad of [{ t: 'card', index: 4 }, { t: 'school', id: 1 }, { t: 'card', index: -1 }, { t: 'cast', id: 1, x: 0, z: 0 }]) {
    assert.equal(parseCommand(bad), null, JSON.stringify(bad));
  }
});
