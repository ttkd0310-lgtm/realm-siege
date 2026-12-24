// A hero left to itself does not waste its ultimate on the first few monsters of the night.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { ULTIMATE } from '../shared/hero-kits.ts';
import { liftHero } from '../server/sim/hero-control.ts';
import { Match } from '../server/sim/match.ts';

/** Seconds of cooldown on the ultimate after a short fight with `count` monsters, each this tough. */
function afterFight(count: number, hp: number, keepHit = false): number {
  const m = new Match(3);
  m.addPlayer('A', 'wild');
  m.start();
  const w = m.world, p = w.players[0], hero = p.hero!;
  liftHero(w, p, 9);
  assert.equal(m.command(0, { t: 'path', index: 1 }), null);
  if (p.growth.skills[ULTIMATE] === 0) assert.equal(m.command(0, { t: 'learn', slot: ULTIMATE }), null);
  p.growth.energy = 100;
  hero.x = 60;
  hero.z = 0;
  // Its orders keep it here; its skills are its own.
  p.growth.handsOnUntil = 1e9;
  p.growth.ownSkillsUntil = 0;
  for (let i = 0; i < count; i++) {
    const e = w.spawn(findActor('m_zombie')!, -1, 66 + (i % 3) * 0.8, (i / 3 | 0) * 0.8, 1, null, 50);
    e.maxHp = e.hp = hp;
    e.speed = e.dmg = 0;
  }
  for (let i = 0; i < 40; i++) {
    if (keepHit) w.keepHitAt = w.time;
    m.step();
  }
  return m.view(0).players[0].heroCooldowns[ULTIMATE] ?? 0;
}

test('three common monsters are not worth the ultimate', () => assert.equal(afterFight(3, 420), 0));
test('a crowd is', () => assert.ok(afterFight(12, 420) > 0));
test('a boss alone is', () => assert.ok(afterFight(1, 20000) > 0));
test('so is any fight while the keep is under attack', () => assert.ok(afterFight(3, 420, true) > 0));
