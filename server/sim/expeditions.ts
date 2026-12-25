import { findActor } from '../../shared/actor-catalog.ts';
import { sidePoint } from '../../shared/castle-layout.ts';
import { GHOST_COUNT, newVisit, SITES, siteAt, unavailable, VISIT_SECONDS } from '../../shared/expeditions.ts';
import { SIDE_NAMES, TICK_RATE } from '../../shared/game-constants.ts';
import { explore } from './scouting.ts';
import type { World } from './world.ts';

const HOLD_TICKS = VISIT_SECONDS * TICK_RATE;

/** Retries start on the same morning, so yesterday does not change. */
export function resetVisits(w: World, retry: boolean): void {
  for (const p of w.players) {
    for (const ghost of p.ghosts) ghost.alive = false;
    p.ghosts = [];
    p.visit = { ...newVisit(), previous: retry ? p.visit.previous : p.visit.site };
    p.visitTicks = 0;
  }
  w.compact();
}

/** A map order is only a walk. The server verifies arrival and uninterrupted time at rest. */
export function tickVisits(w: World): void {
  if (w.phase !== 'day') return;
  for (const p of w.players) {
    const v = p.visit, hero = p.hero;
    if (v.site || v.plot !== null) continue;
    const before = v.destination;
    v.destination = null;
    v.progress = 0;
    if (!p.connected || !hero?.alive || p.growth.steerX || p.growth.steerZ || p.growth.dashUntil > w.time) {
      p.visitTicks = 0;
      continue;
    }
    const target = hero.hasOrder ? siteAt(hero.orderX, hero.orderZ) : siteAt(hero.x, hero.z);
    if (target && !unavailable(target, v, w.strikes.length - w.preps.size + w.plots.filter(o => o.stage === 'trace' && !o.trap).length)) v.destination = target;
    if (!v.destination || hero.hasOrder) {
      p.visitTicks = 0;
      continue;
    }
    // A chase or knockback can move an idle hero without a new player order.
    if (!p.visitTicks || before !== v.destination || Math.hypot(hero.x - p.visitX, hero.z - p.visitZ) > 0.1) {
      p.visitX = hero.x;
      p.visitZ = hero.z;
      p.visitTicks = 0;
    }
    v.progress = Math.floor(++p.visitTicks * 100 / HOLD_TICKS);
    if (p.visitTicks < HOLD_TICKS) continue;
    v.site = v.destination;
    v.destination = null;
    v.freePrep = v.site === 'battlefield';
    explore(w);
    const place = SITES.find(s => s.id === v.site)!;
    w.emit(['s', 'resurrect', hero.x, hero.z, 4]);
    w.emit(['a', `${p.name} ghé ${place.name}. ${place.benefit}.`]);
  }
}

/** Only the visiting player's troops benefit. Spread allied patrols among attacked gates. */
export function startPatrols(w: World): void {
  let patrol = 0;
  for (const p of w.players) {
    const v = p.visit;
    v.destination = null;
    v.progress = 0;
    v.freePrep = false;
    if (v.site === 'farm') {
      for (const b of w.buildings) if (b.owner === p.id && b.alive) {
        for (const e of b.members) if (e.alive) w.restat(e, b.level, b.mods);
      }
    }
    if (v.site !== 'graveyard') continue;
    const gates = Math.max(1, w.attackSides.length);
    const gate = w.attackSides[patrol % gates] ?? 0;
    v.gate = gate;
    const row = Math.floor(patrol++ / gates);
    for (let i = 0; i < GHOST_COUNT && w.canSpawn(); i++) {
      const [x, z] = sidePoint(gate, (i - (GHOST_COUNT - 1) / 2) * 1.7, 4 + row * 1.8);
      const ghost = w.spawn(findActor('fury_ancestor')!, p.id, x, z, 1, p.mods);
      p.ghosts.push(ghost);
      w.emit(['s', 'resurrect', x, z, 1.6]);
    }
    w.emit(['a', `Lính ma của ${p.name} gác cổng ${SIDE_NAMES[gate]}. Ca đêm này khỏi trả lương!`]);
  }
}
