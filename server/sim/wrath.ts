// The rage houses in play: filling them from the slain, and letting the store loose on one side.
import { isBossKind } from '../../shared/actor-catalog.ts';
import { outwardOf, tangentOf } from '../../shared/castle-layout.ts';
import type { Side } from '../../shared/game-constants.ts';
import { WRATH_BOSS, WRATH_MAX, WRATH_SECONDS, WRATH_TOUGH, WRATHS, wrathReaches, wrathShare } from '../../shared/wrath.ts';
import { applyStatus, kill } from './damage.ts';
import { credit } from './deeds.ts';
import { HERO_SQUAD } from '../../shared/squad-build.ts';
import { wrathBacklash } from './friendly-fire.ts';
import { isElite } from './monster-tricks.ts';
import { ST, type Building, type Entity, type PlayerState } from './sim-types.ts';
import type { World } from './world.ts';

/** One spell under way. */
export interface Wrath { owner: number; side: Side; level: number; at: number; hit: Set<Entity>; slain: number }

export const wrathHouse = (world: World, p: PlayerState): Building | undefined =>
  world.buildings.find(b => b.alive && b.owner === p.id && b.kind === WRATHS[p.faction].kind);
const working = (world: World, b: Building | undefined): b is Building => !!b && b.razedOn !== world.night;

/** Everybody's house feeds on every kill of the night, but never on what a spell like it has slain. */
export function feedWrath(world: World, value: number): void {
  if (world.phase !== 'night' || world.wrathStriking) return;
  for (const p of world.players) {
    if (working(world, wrathHouse(world, p))) p.wrath = Math.min(WRATH_MAX, p.wrath + (value / world.nightValue) * WRATH_MAX * wrathShare(world.players.length));
  }
}

export function castWrath(world: World, p: PlayerState, side: Side): string | null {
  const { name, spell } = WRATHS[p.faction], house = wrathHouse(world, p);
  if (!house) return `Cần dựng ${name} trước.`;
  if (world.phase !== 'night') return 'Phép nộ chỉ dùng được ban đêm.';
  if (!working(world, house)) return `${name} vừa bị phá, đêm nay không dùng được.`;
  if (p.wrath < WRATH_MAX) return `Chưa đủ nộ (${Math.floor(p.wrath)}/${WRATH_MAX}). Quái chết thì nộ đầy thêm.`;
  p.wrath = 0;
  credit(world, p.id, 'wrath', HERO_SQUAD, p.faction, 0);
  world.wraths.push({ owner: p.id, side, level: house.level, at: world.time, hit: new Set(), slain: 0 });
  world.emit(['u', p.faction, side, p.id]);
  world.emit(['a', `${p.name}: ${spell}!`]);
  return null;
}

export function tickWrath(world: World): void {
  for (const p of world.players) if (p.wrath > 0 && !wrathHouse(world, p)) p.wrath = 0;
  if (world.wraths.length === 0) return;
  world.wrathStriking = true;
  for (const w of world.wraths) {
    const p = world.players[w.owner], t = world.time - w.at;
    // Those a dying monster lets out join the list behind the end and are met on the next tick.
    for (let i = 0, n = world.entities.length; i < n; i++) {
      const e = world.entities[i];
      if (e.team !== 1 || !e.alive || e.lair || w.hit.has(e)) continue;
      if (!wrathReaches(p.faction, w.side, t, outwardOf(w.side, e.x, e.z), tangentOf(w.side, e.x, e.z))) continue;
      if (e.statusTime[ST.invuln] > 0) continue;
      w.hit.add(e);
      strike(world, e, w.level);
      if (!e.alive) { w.slain++; p.kills++; credit(world, w.owner, 'wrath', HERO_SQUAD, p.faction, 1); }
    }
  }
  world.wrathStriking = false;
  for (const w of world.wraths) {
    if (world.time - w.at < WRATH_SECONDS) continue;
    const { spell } = WRATHS[world.players[w.owner].faction];
    if (!w.hit.size) wrathBacklash(world, w.owner, spell, w.side);
    else if (w.slain > 0) world.emit(['a', `${spell} quét sạch ${w.slain} quái!`]);
  }
  world.wraths = world.wraths.filter(w => world.time - w.at < WRATH_SECONDS);
}

function strike(world: World, e: Entity, level: number): void {
  const boss = isBossKind(e.def), tough = !boss && (isElite(e) || e.strike !== null);
  if (!boss && !tough) { kill(world, e, null); return; }
  e.hp -= e.maxHp * (boss ? WRATH_BOSS : WRATH_TOUGH)[level - 1];
  if (e.hp <= 0) kill(world, e, null);
  else applyStatus(e, 'stun', 2);
}
