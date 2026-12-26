// Container for everything alive in a match plus the helpers every system shares.
import { FARM_HP } from '../../shared/expeditions.ts';
import type { Side } from '../../shared/game-constants.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import { standsOnWall } from '../../shared/actor-catalog.ts';
import { newWallWatch } from './wall-watch.ts';
import { STRUCTURE_COUNT, STRUCTURE_SPOTS } from '../../shared/castle-layout.ts';
import { GATE_HP, WALL_HP } from '../../shared/building-catalog.ts';
import { KEEP_MAX_HP, MAX_ENTITIES } from '../../shared/game-constants.ts';
import type { FxEvent, NightReport, Phase } from '../../shared/protocol.ts';
import type { NightLog } from './night-report.ts';
import { during, type Deed } from './deeds.ts';
import { newSignBook } from './live-signs.ts';
import { formationBonus } from './formation-effects.ts';
import { SpatialHash } from './spatial-hash.ts';
import { STATUS_COUNT, type Building, type Climb, type Entity, type PlayerState, type Structure, type Zone } from './sim-types.ts';
import { readySkill, type ReadySkill } from '../../shared/sigil-catalog.ts';
import { difficultyDmg, difficultyHp, monsterDmgScale, monsterHpScale, teamDmgScale, teamHpScale, type HordeId, type NightEventId } from '../../shared/wave-table.ts';
import type { StrikeId } from '../../shared/strikes.ts';
import type { Strike } from './strike-forces.ts';
import { freshTerrain, type TerrainView } from '../../shared/terrain-sides.ts';
import { newIntel, type Intel } from './scouting.ts';
import type { PlotId } from '../../shared/plots.ts';
import type { Plot } from './plots.ts';
import type { Wrath } from './wrath.ts';
import type { Lair } from './wilds.ts';
import type { Bolt } from './bolts.ts';
import { modOf, unitStats, type PlayerMods } from './stat-modifiers.ts';

const FOG_SIGHT = 0.7;

const plain = new Map<string, ReadonlyArray<ReadySkill>>();
/** The unmodified skill of a kind, as a one-slot list. */
export function plainSkills(def: ActorDef): ReadonlyArray<ReadySkill> {
  let list = plain.get(def.id);
  if (!list) plain.set(def.id, list = def.skill ? [readySkill(def.skill, [])] : []);
  return list;
}

/** Small seeded generator so a match can be replayed in tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HERO_HITS_TOLD = 8;

export class World {
  readonly entities: Entity[] = [];
  readonly hash = new SpatialHash();
  readonly structures: Structure[] = [];
  readonly wallLevel = [1, 1, 1, 1];
  readonly buildings: Building[] = [];
  readonly players: PlayerState[] = [];
  readonly fx: FxEvent[] = [];
  readonly rng: () => number;
  keepHp = KEEP_MAX_HP;
  /** What the keep can still lose at this moment, and when that was reckoned; see damageKeep. */
  keepRoom = 0;
  keepRoomAt = 0;
  keepMax = KEEP_MAX_HP;
  phase: Phase = 'lobby';
  night = 0;
  time = 0;
  monstersAlive = 0;
  /** Late in a long night the horde stops fighting units and rushes the keep. */
  frenzy = false;
  /** Stopped by a lone player who is reading cards. */
  paused = false;
  zones: Zone[] = [];
  bolts: Bolt[] = [];
  /** How many monsters are after each defender and each piece of wall. */
  readonly tally = { at: -1, foes: new Map<Entity, number>(), walls: new Map<number, number>() };
  climbs: Climb[] = [];
  /** The land before each side; what changes it is in terrain.ts. */
  terrain: TerrainView[] = freshTerrain();
  burning = 0;
  nextLook = 0;
  /** What the horde is up to on that land tonight, and how often each has come before; see plots.ts. */
  plots: Plot[] = [];
  readonly plotsSeen = new Map<PlotId, number>();
  /** The war drum is beating. */
  drumming = false;
  /** Until then nobody in the castle dares to drink, and no fallen soldier is replaced. */
  poisonedUntil = 0;
  hordes: [HordeId, HordeId] = ['undead', 'abyss'];
  /** Step chosen in the lobby, 0 to 5. */
  difficulty = 0;
  /** Where each player's last skill landed, for the reaction rule. */
  readonly reactions = new Map<number, { x: number; z: number; house: number; unit: string; time: number; restUntil: number }>();
  lair: Lair | null = null;
  stones: Array<[x: number, z: number]> = [];
  /** The tree woken by the stones; null until then. */
  ally: Entity | null = null;
  /** Strike forces of the coming (or current) night, and the measures paid for against them. */
  strikes: readonly Strike[] = [];
  /** By whom each was paid. */
  readonly preps = new Map<StrikeId, number>();
  /** The choice behind whatever is dealing harm at this moment; see deeds.ts. */
  deed: Deed | null = null;
  nextCounter = 0;
  robbedAt = -99;
  /** Gold carried off for good over the whole match. */
  stolen = 0;
  /** A house has lost a level, so its squad has to be worked out again. */
  housesChanged = false;
  /** Tonight's twist. */
  event: NightEventId | null = null;
  /** Gold handed to every player per point of monster gold value tonight. */
  goldPerValue = 0;
  /** Experience handed to every player per point of monster gold value tonight. */
  xpPerValue = 0;
  /** Gold value of tonight's whole horde. */
  nightValue = 1;
  private delayed: Array<{ at: number; run: () => void }> = [];
  private nextEntityId = 1;
  private readonly freeIds: number[] = [];
  private nextBuildingId = 1;

  constructor(seed: number) {
    this.rng = mulberry32(seed);
    for (let i = 0; i < STRUCTURE_COUNT; i++) {
      const hp = STRUCTURE_SPOTS[i].isGate ? GATE_HP[0] : WALL_HP[0];
      this.structures.push({ hp, maxHp: hp });
    }
  }

  /** When the keep was last struck, and when its alarm last rang. */
  keepHitAt = -99;
  keepAlarmAt = -99;
  /** Damage to the keep this night, per kind of monster. */
  keepWounds = new Map<string, number>();
  /** Below 1 while a lost night is being fought again. */
  retryEase = 1;
  get monsterHp(): number { return monsterHpScale(this.night) * this.levelHp * teamHpScale(this.players.length); }
  get monsterDmg(): number { return monsterDmgScale(this.night) * this.levelDmg * teamDmgScale(this.players.length); }
  /** What the difficulty and earlier defeats make of any monster, bosses included. */
  get levelHp(): number { return difficultyHp(this.difficulty, this.night) * this.retryEase; }
  get levelDmg(): number { return difficultyDmg(this.difficulty, this.night) * this.retryEase; }
  /** Fog shortens the reach of everyone on the walls, but only while the night lasts. */
  /** Sides the coming (or current) night attacks, as far as the players know. */
  attackSides: readonly Side[] = [];
  /** The same, whether known or not. */
  plannedSides: readonly Side[] = [];
  intel: Intel = newIntel();
  /** Rage spells under way, and whether one is dealing its harm at this moment. */
  wraths: Wrath[] = [];
  wrathStriking = false;
  readonly wallWatch = newWallWatch();
  /** Counts of the running night, and the outcome of the last one. */
  nightLog: NightLog | null = null;
  signBook = newSignBook();
  report: NightReport | null = null;
  /** Blows the heroes landed this tick, for the feedback their players get. */
  readonly heroHits: Array<{ owner: number; id: number; x: number; z: number; amount: number; kind: number }> = [];

  get wallSight(): number { return this.event === 'fog' && this.phase === 'night' ? FOG_SIGHT : 1; }

  /** Walls are shared: the best bonus applies, and so does the worst price anyone paid. */
  wallHpBonus(): number {
    let best = 0, worst = 0;
    for (const p of this.players) {
      const v = modOf(p.mods, 'wallHp', 'melee');
      best = Math.max(best, v);
      worst = Math.min(worst, v);
    }
    return best + worst;
  }

  /** Recomputes structure maximums; `restore` also rebuilds everything to full. */
  refreshStructures(restore: boolean): void {
    const bonus = 1 + this.wallHpBonus();
    for (let i = 0; i < STRUCTURE_COUNT; i++) {
      const spot = STRUCTURE_SPOTS[i];
      const level = this.wallLevel[spot.side] - 1;
      const max = Math.round((spot.isGate ? GATE_HP[level] : WALL_HP[level]) * bonus);
      const s = this.structures[i];
      const ratio = s.maxHp > 0 ? s.hp / s.maxHp : 1;
      s.maxHp = max;
      s.hp = restore ? max : Math.round(max * ratio);
    }
  }

  isBreached(structureId: number): boolean {
    return this.structures[structureId].hp <= 0;
  }

  allocBuildingId(): number {
    return this.nextBuildingId++;
  }

  /** Runs something a little later in simulation time. */
  later(seconds: number, run: () => void): void {
    const deed = this.deed;
    this.delayed.push({ at: this.time + seconds, run: deed ? () => during(this, deed, run) : run });
  }

  runDelayed(): void {
    if (this.delayed.length === 0) return;
    const due = this.delayed.filter(d => d.at <= this.time);
    if (due.length === 0) return;
    this.delayed = this.delayed.filter(d => d.at > this.time);
    for (const d of due) d.run();
  }

  canSpawn(): boolean {
    return this.entities.length < MAX_ENTITIES;
  }

  spawn(def: ActorDef, owner: number, x: number, z: number, level = 1, mods: PlayerMods | null = null, hpScale = 1): Entity {
    const stats = unitStats(def, level, mods);
    const maxHp = Math.round(stats.maxHp * hpScale);
    const e: Entity = {
      id: this.freeIds.pop() ?? this.nextEntityId++,
      def, team: def.team, owner, alive: true, x, z, facing: 0,
      hp: maxHp, maxHp, dmg: stats.dmg, range: stats.range, interval: stats.interval, speed: def.speed,
      cooldownMult: stats.cooldownMult, level,
      attackTimer: this.rng() * stats.interval, skills: plainSkills(def), skillTimers: [2 + this.rng() * 4], mods, thinkTimer: this.rng() * 0.4,
      attackFlash: 0, target: null, targetStructure: -1, targetBuilding: null,
      statusTime: new Float32Array(STATUS_COUNT), statusPower: new Float32Array(STATUS_COUNT),
      tauntBy: null, hurtBy: null, hurtAt: -99, waited: 0, dotSource: null, dotDeed: null, deed: null, calledBy: null, onWall: standsOnWall(def), home: null, postX: x, postZ: z,
      hasOrder: false, orderX: x, orderZ: z, lifetime: -1, radius: 0.45 * def.scale, casts: 0,
      block: def.block, physRes: def.physRes, magRes: def.magRes, siege: def.siege, flying: def.flying,
      traits: [], prey: false, trickUsed: false, lifeUsed: false, phase: 0, trickAt: 0, trickUntil: 0, marchUntil: 0, downUntil: 0, kneeling: 0, steadyUntil: 0, lair: false, strike: null, plot: null, loot: 0, lootOf: -1,
      pace: 1, hidden: false, wetUntil: 0, reachK: 1, boss: null,
    };
    this.entities.push(e);
    if (e.team === 1) this.monstersAlive++;
    return e;
  }

  /** Applies fresh stats to a living unit, keeping its health fraction. */
  restat(e: Entity, level: number, mods: PlayerMods | null): void {
    const stats = unitStats(e.def, level, mods, formationBonus(e.home));
    e.mods = mods;
    const ratio = e.hp / e.maxHp;
    e.level = level;
    const fed = this.phase === 'night' && e.home && this.players[e.owner]?.visit.site === 'farm';
    e.maxHp = fed ? Math.round(stats.maxHp * FARM_HP) : stats.maxHp;
    e.hp = Math.max(1, Math.round(e.maxHp * ratio));
    e.dmg = stats.dmg;
    e.range = (e.onWall ? stats.range * this.wallSight : stats.range) * e.reachK;
    e.interval = stats.interval;
    e.cooldownMult = stats.cooldownMult;
  }

  /** Drops dead entities and recycles their ids. Called once per tick. */
  compact(): void {
    const list = this.entities;
    let w = 0;
    for (let r = 0; r < list.length; r++) {
      const e = list[r];
      if (e.alive) list[w++] = e;
      else this.freeIds.unshift(e.id);
    }
    list.length = w;
  }

  /** Passes on the heaviest blows of the tick; a wide skill on a crowd would flood the players otherwise. */
  tellHeroHits(): void {
    if (this.heroHits.length === 0) return;
    for (const p of this.players) {
      const mine = this.heroHits.filter(o => o.owner === p.id).sort((a, b) => b.kind - a.kind || b.amount - a.amount);
      for (const o of mine.slice(0, HERO_HITS_TOLD)) this.emit(['h', o.owner, o.id, Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10, Math.round(o.amount), o.kind]);
    }
    this.heroHits.length = 0;
  }

  emit(event: FxEvent): void {
    if (this.fx.length < 400) this.fx.push(event);
  }
}
