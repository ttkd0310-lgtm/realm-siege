// A scripted builder used by tests and balance runs: it spends gold the way a
// sensible player would, without any hidden information.
import { squadKindsOf, standsOnWall } from '../shared/actor-catalog.ts';
import { baseJobsOf, fusionChoices, isBaseJob, LEGEND_NIGHT, readyBranches, schoolOf, schoolsFor } from '../shared/squad-build.ts';
import { elementRoom } from '../shared/hero-elements.ts';
import { squadsOf } from '../server/sim/squad-growth.ts';
import type { ActorDef, FactionId } from '../shared/actor-types.ts';
import type { BuildingKind } from '../shared/building-catalog.ts';
import { placementProblem, snapRect, YARD_HALF } from '../shared/placement-rules.ts';
import { AGES, ageOf } from '../shared/ages.ts';
import { beastCap, type Side } from '../shared/game-constants.ts';
import { isUnlocked, TECH_NODES } from '../shared/tech-catalog.ts';
import type { Match } from '../server/sim/match.ts';

export function botSpend(match: Match, playerId: number): void {
  const w = match.world;
  const p = w.players[playerId];
  const faction: FactionId = p.faction;
  // Tech first, so newly unlocked squads can be bought in the same morning.
  // Squads first, then beasts; a point left over goes wherever it still fits.
  for (const node of [...TECH_NODES].sort((a, b) => a.tier + (a.branch % 3) * 6 - b.tier - (b.branch % 3) * 6)) {
    if (node.faction === faction && (node.branch === 0 || node.branch === 3 || w.night >= 7)) match.command(playerId, { t: 'tech', node: node.id });
  }
  const kinds = [...baseJobsOf(faction), ...squadKindsOf(faction).filter(k => k.cls === 'giant' && isUnlocked(faction, k.id, p.tech))];
  for (const trait of ['power', 'vigor', 'haste', 'focus', 'power', 'vigor'] as const) if (p.growth.mastery > 0) match.command(playerId, { t: 'trait', trait });
  if (p.heroPath < 0) match.command(playerId, { t: 'path', index: 0 });
  for (let guard = 0; guard < 20 && p.growth.points > 0; guard++) if (![3, 0, 1, 2].some(slot => match.command(playerId, { t: 'learn', slot }) === null)) break;
  for (const slot of [0, 1, 2]) match.command(playerId, { t: 'evolve', slot, index: 0 });
  for (const element of ['fire', 'frost'] as const) if (p.growth.elements.length < elementRoom(w.night)) match.command(playerId, { t: 'element', element });
  const cap = AGES[ageOf(w.night)].squads;
  const mine = () => w.buildings.filter(b => b.alive && b.owner === playerId);
  const freeSpot = (kind: BuildingKind, unit: ActorDef | null = null) => {
    const taken = w.buildings.filter(b => b.alive && b.slot < 0);
    for (let z = -YARD_HALF + 3; z < YARD_HALF; z += 1) {
      for (let x = -YARD_HALF + 2; x < YARD_HALF; x += 1) {
        const r = snapRect(kind, unit, x, z, 0);
        if (!placementProblem(r, taken, AGES[ageOf(w.night)].yard)) return { x: r.x, z: r.z, rot: 0 as const };
      }
    }
    return null;
  };
  const buildSupport = (kind: BuildingKind) => {
    const spot = freeSpot(kind);
    if (spot) match.command(playerId, { t: 'build', kind, ...spot });
  };
  if (!mine().some(b => b.kind === 'academy') && w.night >= 2) buildSupport('academy');
  const academy = mine().find(b => b.kind === 'academy');
  if (academy && w.night >= 6) match.command(playerId, { t: 'upgrade', id: academy.id });
  if (!mine().some(b => b.kind === 'forge') && w.night >= 2) buildSupport('forge');
  for (let guard = 0; guard < 40; guard++) {
    const squads = mine().filter(b => b.unit);
    const giants = kinds.filter(k => k.cls === 'giant');
    // Interleave melee with ranged and mages so the bot always has a front line.
    const melee = kinds.filter(k => k.cls === 'melee');
    const back = kinds.filter(k => k.cls === 'ranged' || k.cls === 'mage');
    const normal = Array.from({ length: Math.max(melee.length, back.length) * 2 }, (_, i) =>
      (i % 2 === 0 ? melee[(i / 2) % melee.length] : back[((i - 1) / 2) % back.length]));
    const wantGiant = giants.length > 0 && squads.filter(b => b.unit!.cls === 'giant').length < Math.min(beastCap(w.players.length), w.night - 4);
    const pick = wantGiant ? giants[squads.length % giants.length] : normal[squads.length % normal.length];
    const upgradable = squads.find(b => b.level < 3);
    // Alternate between widening the army and deepening it.
    if (!wantGiant && upgradable && squads.filter(b => b.unit!.cls !== 'giant').length >= cap && match.command(playerId, { t: 'upgrade', id: upgradable.id }) === null) continue;
    const spot = freeSpot('squad', pick);
    const full = !wantGiant && squads.filter(b => b.unit!.cls !== 'giant').length >= cap;
    if (!spot || full || p.gold < pick.cost) {
      if (upgradable && match.command(playerId, { t: 'upgrade', id: upgradable.id }) === null) continue;
      if (mine().some(b => b.kind === 'forge' && b.level < 3)) {
        const forge = mine().find(b => b.kind === 'forge')!;
        if (match.command(playerId, { t: 'upgrade', id: forge.id }) === null) continue;
      }
      // Left-over gold goes into walls and towers.
      let spent = false;
      for (const side of match.director.attackSides) if (match.command(playerId, { t: 'wall', side: side as Side }) === null) spent = true;
      for (let slot = 0; slot < 12 && !spent; slot++) if (full && match.command(playerId, { t: 'tower', slot }) === null) spent = true;
      for (const b of mine().filter(x => x.kind === 'tower')) if (full && match.command(playerId, { t: 'upgrade', id: b.id }) === null) spent = true;
      if (spent) continue;
      break;
    }
    if (match.command(playerId, { t: 'build', kind: 'squad', unit: pick.id, ...spot }) !== null) break;
  }
  growSquads(match, playerId);
  // Spread fighters and beasts over the sides under attack and send melee out; shooters run by themselves.
  const sides = match.director.attackSides;
  mine().filter(b => b.unit && !standsOnWall(b.unit)).forEach((b, i) => {
    match.command(playerId, { t: 'assign', id: b.id, side: sides[i % sides.length] as Side });
  });
  match.command(playerId, { t: 'stance', id: -1, stance: 'sortie' });
  match.command(playerId, { t: 'skipDay' });
}

/** Joins schools, spends cards (wanting catalysts first) and opens chests. */
export function growSquads(match: Match, playerId: number): void {
  const w = match.world;
  const p = w.players[playerId];
  let i = 0;
  for (const b of w.buildings) {
    if (!b.alive || b.owner !== playerId || !b.unit || !b.build || !isBaseJob(b.unit) || b.level < 2) continue;
    const open = schoolsFor(b.unit).filter(u => isUnlocked(p.faction, u.id, p.tech));
    if (open.length > 0) match.command(playerId, { t: 'school', id: b.id, unit: open[i++ % open.length].id });
  }
  for (let guard = 0; guard < 60 && p.offer.length > 0; guard++) {
    const worth = (index: number): number => {
      const c = p.offer[index];
      if (c.t === 'gold') return 0;
      const b = w.buildings.find(x => x.id === c.squad);
      if (c.t === 'skill') return 5;
      const wants = schoolOf(b?.unit?.id)?.advanced.some(a => a.catalyst === c.sigil);
      return c.slot === 0 ? (wants ? 9 : 4) : 2;
    };
    const best = p.offer.map((_, k) => k).sort((a, b) => worth(b) - worth(a))[0];
    if (match.command(playerId, { t: 'card', index: best }) !== null) break;
  }
  for (let guard = 0; guard < 12 && p.chests > 0; guard++) {
    const squads = squadsOf(w, p);
    const ready = squads.find(s => readyBranches(s).length > 0);
    if (ready) { match.command(playerId, { t: 'chest', id: ready.id, use: readyBranches(ready)[0] === 0 ? 'branch0' : 'branch1', partner: -1 }); continue; }
    const late = w.night >= LEGEND_NIGHT;
    const pure = late ? squads.find(s => s.build.tier === 2) : undefined;
    const fuse = late ? squads.find(s => fusionChoices(s, squads).length > 0) : undefined;
    if (pure) match.command(playerId, { t: 'chest', id: pure.id, use: 'pure', partner: -1 });
    else if (fuse) match.command(playerId, { t: 'chest', id: fuse.id, use: 'fuse', partner: fusionChoices(fuse, squads)[0].partner });
    else if (w.night >= 6) match.command(playerId, { t: 'chest', id: -1, use: 'cards', partner: -1 });
    else break;
  }
}

export interface NightReport { night: number; seconds: number; keep: number; breaches: number; gold: number; squads: number; peak: number }

/** Plays a whole match with bots; returns one report per night and the final phase. */
export function playMatch(match: Match, maxTicks = 20 * 60 * 60): { reports: NightReport[]; phase: string } {
  const w = match.world;
  const reports: NightReport[] = [];
  let lastPhase = w.phase, nightStart = 0, peak = 0;
  for (let i = 0; i < maxTicks && (w.phase === 'day' || w.phase === 'night'); i++) {
    if (w.phase === 'day') for (const p of w.players) botSpend(match, p.id);
    const before = { night: w.night, breaches: w.structures.filter(s => s.hp <= 0).length };
    match.step();
    match.drainFx();
    peak = Math.max(peak, w.monstersAlive);
    if (lastPhase === 'day' && w.phase === 'night') { nightStart = w.time; peak = 0; }
    if (lastPhase === 'night' && w.phase !== 'night') {
      reports.push({
        night: before.night, seconds: Math.round(w.time - nightStart), keep: Math.round(w.keepHp), breaches: before.breaches,
        gold: Math.round(w.players[0].gold), squads: w.buildings.filter(b => b.unit).length, peak,
      });
    }
    lastPhase = w.phase;
  }
  return { reports, phase: w.phase };
}
