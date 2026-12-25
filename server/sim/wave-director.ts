// Plans each night's horde during the day, so players can see what is coming and from
// where, and feeds it onto the field over the night.
import { findActor } from '../../shared/actor-catalog.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import { sidePoint } from '../../shared/castle-layout.ts';
import { bossGuide } from '../../shared/boss-guide.ts';
import { SIDE_NAMES, SPAWN_RADIUS, CASTLE_HALF, type Side } from '../../shared/game-constants.ts';
import type { ForecastView } from '../../shared/protocol.ts';
import {
  bossHpScale, ELITE_TRAITS, firstBossScale, elitesFor, eliteTraitCount, frontsFor, HORDE_IDS, hordeScale, NIGHT_EVENTS, teamDmgScale, waveFor, type EliteTrait, type HordeId, type NightEventId,
} from '../../shared/wave-table.ts';
import { strikeDef, strikeUnits } from '../../shared/strikes.ts';
import { makeElite } from './monster-tricks.ts';
import { drawStrikes, marks, type Strike } from './strike-forces.ts';
import type { Entity } from './sim-types.ts';
import type { World } from './world.ts';

const PACK_BASE = 6;
/** An elite is worth this many of its kind in gold and experience. */
export const ELITE_VALUE = 5;
/** The horde itself is thinner when strike forces come with it. */
const THINNER = 0.85;
/** When the forces set out, as shares of the time the horde takes to arrive. */
const STRIKE_FIRST = 0.15, STRIKE_GAP = 0.22;
const IRON_BLOCK = 7;
const BLUE_MOON_RESIST = 0.35;
/** Seconds between two bosses of the same night. */
const BOSS_GAP = 25;

interface Recruit { def: ActorDef; traits: EliteTrait[]; prey: boolean }
interface Force extends Strike { at: number; units: ActorDef[] }

/** Two different armies for the whole match. */
export function drawHordes(world: World): [HordeId, HordeId] {
  const pool = [...HORDE_IDS];
  const main = pool.splice(Math.floor(world.rng() * pool.length), 1)[0];
  return [main, pool[Math.floor(world.rng() * pool.length)]];
}

export class WaveDirector {
  attackSides: Side[] = [];
  forecast: ForecastView = { event: null, kinds: [], bosses: [], elites: 0, strikes: [], scouted: true, hidden: 0 };
  /** Gold value of the whole horde, which pay and experience are measured against. */
  goldValue = 0;
  private queue: Recruit[] = [];
  private bosses: ActorDef[] = [];
  private forces: Force[] = [];
  private seconds = 0;
  private total = 0;
  private interval = 1;
  private timer = 0;
  private bossTimer = 0;
  private lastEvent: NightEventId | null = null;

  get finished(): boolean {
    return this.queue.length === 0 && this.bosses.length === 0 && this.forces.length === 0;
  }

  get remaining(): number {
    return this.queue.length + this.bosses.length + this.forces.reduce((n, f) => n + f.units.length, 0);
  }

  /** `again`: a lost night brings the same strike forces, so what was learned from it counts. */
  plan(world: World, night: number, again = false): void {
    const wave = waveFor(night, world.hordes[0], world.hordes[1]);
    const sides: Side[] = [0, 1, 2, 3];
    shuffle(world, sides);
    if (!again || this.attackSides.length === 0) this.attackSides = sides.slice(0, frontsFor(night, world.players.length)).sort();
    if (!again) world.strikes = drawStrikes(world, night, this.attackSides, world.strikes);
    const event = world.event = this.drawEvent(world, night, wave.bosses.length > 0);
    const scale = hordeScale(world.players.length);
    const counts = new Map<ActorDef, number>();
    const add = (id: string, count: number): void => {
      const def = findActor(id);
      if (def) counts.set(def, (counts.get(def) ?? 0) + Math.max(1, Math.round(count * scale)));
    };
    const thinner = world.strikes.length > 0 ? THINNER : 1;
    for (const [id, count] of wave.groups) add(id, count * thinner);
    this.queue = [];
    for (const [def, count] of counts) {
      for (let i = 0; i < count; i++) {
        this.queue.push({ def, traits: [], prey: false });
      }
    }
    // Shuffle so kinds arrive mixed instead of in blocks.
    shuffle(world, this.queue);
    const elites = this.pickElites(world, night, event === 'hunt');
    this.bosses = wave.bosses.map(id => findActor(id)).filter((d): d is ActorDef => !!d);
    this.seconds = 0;
    this.forces = world.strikes.map((s, i) => ({
      ...s, at: wave.spawnSeconds * (STRIKE_FIRST + STRIKE_GAP * i),
      units: strikeUnits(s.id, night).flatMap(([id, n]) => { const d = findActor(id); return d ? Array.from({ length: Math.max(1, Math.round(n * scale)) }, () => d) : []; }),
    }));
    this.goldValue = this.queue.reduce((sum, r) => sum + r.def.gold * (r.traits.length > 0 ? ELITE_VALUE : 1), 0)
      + this.bosses.reduce((sum, d) => sum + d.gold, 0) + this.forces.reduce((sum, f) => sum + f.units.reduce((n, d) => n + d.gold, 0), 0);
    this.total = this.queue.length;
    this.interval = wave.spawnSeconds / Math.max(1, this.total);
    // The first pack sets out the moment night falls.
    this.timer = this.interval * Math.min(this.total, PACK_BASE + night * 2);
    this.bossTimer = 0;
    this.forecast = {
      scouted: true, hidden: 0,
      event, elites, strikes: this.forces.map(f => ({ id: f.id, side: f.side, count: f.units.length })), bosses: this.bosses.map(d => d.id),
      kinds: [...counts].map(([def, count]): [string, number] => [def.id, count]),
    };
  }

  /** One twist a night from the second on, never the same twice running; boss nights have twist enough. */
  private drawEvent(world: World, night: number, bossNight: boolean): NightEventId | null {
    if (night < 2 || (bossNight && world.difficulty < 3)) return this.lastEvent = null;
    const factions = new Set(world.players.map(p => p.faction));
    const pool = NIGHT_EVENTS.filter(e => e.id !== this.lastEvent
      && !(e.unfairTo && factions.size === 1 && factions.has(e.unfairTo))
      && !(night < 3 && (e.id === 'hunt' || e.id === 'iron')));
    return this.lastEvent = pool[Math.floor(world.rng() * pool.length)].id;
  }

  private pickElites(world: World, night: number, hunt: boolean): number {
    const wanted = elitesFor(night, world.players.length) + (hunt ? 1 : 0) + (night >= 3 && world.difficulty >= 2 ? 1 : 0);
    // Rank and file make poor elites and engines cannot carry traits, so prefer proper fighters.
    const fighters = this.queue.filter(r => ['normal', 'leaper', 'climber'].includes(r.def.behavior) && r.def.hp < 1000);
    const strong = fighters.filter(r => r.def.hp >= 150);
    const pool = strong.length >= wanted ? strong : fighters;
    const count = Math.min(wanted, pool.length);
    for (let i = 0; i < count; i++) {
      const prey = hunt && i === 0;
      pool[i].traits = drawTraits(world, eliteTraitCount(night) + (prey ? 1 : 0));
      pool[i].prey = prey;
    }
    return count;
  }

  tick(world: World, dt: number): void {
    // Monsters arrive in packs, not a trickle: a pack forms at one point of the
    // tree line and charges together, which is what makes a night feel like a siege.
    this.timer += dt;
    this.seconds += dt;
    while (this.forces.length > 0 && this.seconds >= this.forces[0].at) this.launch(world, this.forces.shift()!);
    this.bossTimer -= dt;
    const pack = Math.min(this.queue.length, PACK_BASE + world.night * 2);
    if (pack > 0 && this.timer >= this.interval * pack) {
      this.timer -= this.interval * pack;
      const side = this.pickSide(world);
      const centre = (world.rng() - 0.5) * 80;
      for (let i = 0; i < pack && world.canSpawn(); i++) this.recruit(world, this.queue.pop()!, side, centre);
      if (this.queue.length === 0 && this.total > pack) world.emit(['a', `Đợt cuối đang kéo tới mặt ${SIDE_NAMES[side]}!`]);
    }
    if (this.bosses.length > 0 && this.bossTimer <= 0 && this.queue.length <= this.total * 0.6) {
      const boss = this.bosses.shift()!;
      const side = this.pickSide(world);
      const young = firstBossScale(world.night, boss);
      this.place(world, boss, side, (world.rng() - 0.5) * 30, bossHpScale(world.night, world.players.length) * world.levelHp * young.hp).dmg *= world.levelDmg * teamDmgScale(world.players.length) * young.dmg;
      this.bossTimer = BOSS_GAP;
      world.emit(['arrival', side]);
      world.emit(['a', `${boss.name} xuất hiện ở mặt ${SIDE_NAMES[side]}!`]);
      const weak = bossGuide(boss.id)?.weak;
      if (weak) world.later(6, () => world.emit(['a', `Điểm yếu: ${weak}`]));
    }
  }

  /** A whole force sets out together from one place. */
  private launch(world: World, f: Force): void {
    world.intel.strikes.add(f.id);
    const centre = (world.rng() - 0.5) * 40;
    for (const def of f.units) {
      if (!world.canSpawn()) break;
      const e = this.place(world, def, f.side, centre, world.monsterHp * strikeDef(f.id).tough);
      e.dmg *= world.monsterDmg;
      marks(world, e, f.id);
    }
    world.emit(['a', `${strikeDef(f.id).name} đang tới từ mặt ${SIDE_NAMES[f.side]}! Chống bằng: ${strikeDef(f.id).answer}.`]);
  }

  private pickSide(world: World): Side {
    return this.attackSides[Math.floor(world.rng() * this.attackSides.length)] ?? 0;
  }

  private recruit(world: World, r: Recruit, side: Side, centre: number): void {
    const e = this.place(world, r.def, side, centre, world.monsterHp);
    e.dmg *= world.monsterDmg;
    if (r.traits.length === 0) return;
    makeElite(world, e, r.traits, r.prey ? 1.8 : 1);
    e.prey = r.prey;
    const names = r.traits.map(t => ELITE_TRAITS.find(x => x.id === t)!.name.toLowerCase()).join(', ');
    world.emit(['a', `Tinh anh ${r.def.name} (${names}) đến từ mặt ${SIDE_NAMES[side]}.`]);
  }

  private place(world: World, def: ActorDef, side: Side, centre: number, hpScale: number): Entity {
    const [x, z] = sidePoint(side, centre + (world.rng() - 0.5) * 16, SPAWN_RADIUS - CASTLE_HALF + world.rng() * 14);
    const e = world.spawn(def, -1, x, z, 1, null, hpScale);
    e.facing = Math.atan2(-x, -z);
    if (world.event === 'iron') e.block += IRON_BLOCK;
    if (world.event === 'blue_moon') e.magRes = Math.min(0.85, e.magRes + BLUE_MOON_RESIST);
    return e;
  }
}

function shuffle<T>(world: World, list: T[]): void {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(world.rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

function drawTraits(world: World, count: number): EliteTrait[] {
  const pool = ELITE_TRAITS.map(t => t.id);
  const out: EliteTrait[] = [];
  while (out.length < count && pool.length > 0) {
    const t = pool.splice(Math.floor(world.rng() * pool.length), 1)[0];
    // Resisting both kinds of damage at once would leave no answer.
    if ((t === 'warded' && out.includes('stoneskin')) || (t === 'stoneskin' && out.includes('warded'))) continue;
    out.push(t);
  }
  return out;
}
