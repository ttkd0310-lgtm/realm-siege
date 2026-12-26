// Runtime state of the simulation. Plain objects: a couple of thousand of them
// at 20 Hz is comfortable for V8 and keeps the AI code readable.
import type { ActorDef, DamageType, FactionId, StatusId } from '../../shared/actor-types.ts';
import type { VisitView } from '../../shared/expeditions.ts';
import type { BuildingKind } from '../../shared/building-catalog.ts';
import type { ActiveFormation } from '../../shared/formations.ts';
import type { Side } from '../../shared/game-constants.ts';
import type { Rotation } from '../../shared/placement-rules.ts';
import type { Stance } from '../../shared/protocol.ts';
import type { ReadySkill } from '../../shared/sigil-catalog.ts';
import type { Reward, SquadBuild } from '../../shared/squad-build.ts';
import type { PlotId } from '../../shared/plots.ts';
import type { StrikeId } from '../../shared/strikes.ts';
import type { EliteTrait } from '../../shared/wave-table.ts';
import type { BossState } from './boss-moves.ts';
import type { Deed } from './deeds.ts';
import type { HeroGrowth } from './hero-control.ts';
import type { PlayerMods } from './stat-modifiers.ts';

export const STATUS_COUNT = 12;
export const ST = {
  stun: 0, slow: 1, root: 2, vuln: 3, dot: 4, weak: 5, grounded: 6, haste: 7, guard: 8, invuln: 9, taunt: 10, silence: 11,
} as const;

export interface Entity {
  id: number;
  def: ActorDef;
  team: 0 | 1;
  /** Player index, or -1 for monsters. */
  owner: number;
  alive: boolean;
  x: number;
  z: number;
  facing: number;
  hp: number;
  maxHp: number;
  dmg: number;
  range: number;
  interval: number;
  speed: number;
  cooldownMult: number;
  level: number;
  attackTimer: number;
  /** Skills in slot order; squad members share the list of their house. */
  skills: ReadonlyArray<ReadySkill>;
  skillTimers: number[];
  /** Modifiers of the unit's own squad; null falls back to those of its player. */
  mods: PlayerMods | null;
  thinkTimer: number;
  /** Seconds the attack pose stays visible on clients. */
  attackFlash: number;
  target: Entity | null;
  /** Wall or gate being attacked, -1 for none; -2 means the keep. */
  targetStructure: number;
  targetBuilding: Building | null;
  statusTime: Float32Array;
  statusPower: Float32Array;
  tauntBy: Entity | null;
  /** The defender that last struck this monster, and when. */
  hurtBy: Entity | null;
  hurtAt: number;
  /** Seconds a support monster has spent waiting for the front line. */
  waited: number;
  dotSource: Entity | null;
  /** The choice behind the burn on it; see deeds.ts. */
  dotDeed: Deed | null;
  /** For a summons: the choice that brought it, and the house of its caller. */
  deed: Deed | null;
  calledBy: Building | null;
  onWall: boolean;
  home: Building | null;
  /** Where the unit stands when it has nothing to fight. */
  postX: number;
  postZ: number;
  /** Hero move order. */
  hasOrder: boolean;
  orderX: number;
  orderZ: number;
  /** Summons and raised skeletons vanish when this reaches zero; -1 = permanent. */
  lifetime: number;
  radius: number;
  /** Skills cast so far; every second one can carry twin magic. */
  casts: number;
  /** Defences and flight start from the catalog and may change for one monster. */
  block: number;
  physRes: number;
  magRes: number;
  siege: number;
  flying: boolean;
  /** Elite traits; empty for everything else. */
  traits: EliteTrait[];
  /** The big elite of a hunting night, worth a reward of its own. */
  prey: boolean;
  /** The one-time trick of its kind (tunnel, ladder, kneeling) has been spent. */
  trickUsed: boolean;
  lifeUsed: boolean;
  /** Boss phase, 0 to 2; for a thief 1 once it runs for it. */
  phase: number;
  /** When the special trick of its kind is next due, and until when it lasts. */
  trickAt: number;
  trickUntil: number;
  /** World time until which an ordered soldier walks on instead of stopping to fight. */
  marchUntil: number;
  /** World time until which a shooter dragged off the wall cannot climb back. */
  downUntil: number;
  /** World time until which a boss stays on its knees. */
  kneeling: number;
  /** World time until which it cannot be knocked back again. */
  steadyUntil: number;
  /** Lives in the lair outside the castle and is no part of the horde. */
  lair: boolean;
  /** The strike force it came with. */
  strike: StrikeId | null;
  /** The plot it works on, or was built for. */
  plot: PlotId | null;
  /** Gold it carries off, and whose. */
  loot: number;
  lootOf: number;
  /** What the ground under it does, looked up a few times a second; see terrain.ts. */
  pace: number;
  wetUntil: number;
  /** Lies in wait: nobody can make it out, and it strikes nobody. */
  hidden: boolean;
  /** Factor already worked into `range` by the hill. */
  reachK: number;
  /** The blows of a boss; null until its first one and for everything else. */
  boss: BossState | null;
}

export interface Building {
  id: number;
  owner: number;
  kind: BuildingKind;
  unit: ActorDef | null;
  /** Tower slot on the wall, or -1 for a courtyard building. */
  slot: number;
  x: number;
  z: number;
  /** Ground taken after turning, in metres. */
  w: number;
  d: number;
  rot: Rotation;
  formations: ActiveFormation[];
  /** The squad as a character being built; null for beasts and support buildings. */
  build: SquadBuild | null;
  /** Player modifiers plus what this squad earned for itself. */
  mods: PlayerMods;
  skills: ReadonlyArray<ReadySkill>;
  /** World time at which each leader skill is ready again. */
  slotReadyAt: number[];
  /** Night before which it was built or last moved; until then it can be shifted freely. */
  settledOn: number;
  level: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  side: Side;
  /** The player chose the side; otherwise the squad follows the attack each morning. */
  pinned: boolean;
  /** The exact point the player chose, or null for the usual place by the gate. */
  rally: [x: number, z: number] | null;
  /** Ordered in the middle of a night: over at dawn. */
  tonightOnly: boolean;
  stance: Stance;
  members: Entity[];
  /** Seconds until the next dead member walks out again. */
  refillTimer: number;
  /** Tower and catapult reload. */
  attackTimer: number;
  spent: number;
  /** Nights survived, which is what makes a beast grow. */
  nights: number;
  /** Set by a revive skill: every missing member returns at once. */
  reviveNow: boolean;
  /** Night on which the squad last used its rally. */
  ralliedOn: number;
  /** Night on which it was beaten down a level; the horde leaves the ruin alone until morning. */
  razedOn: number;
}

export interface PlayerState {
  id: number;
  name: string;
  faction: FactionId;
  ready: boolean;
  connected: boolean;
  gold: number;
  techPoints: number;
  tech: Set<string>;
  kills: number;
  stars: number;
  autocast: boolean;
  horn: [x: number, z: number] | null;
  mods: PlayerMods;
  hero: Entity | null;
  heroRespawn: number;
  /** The hero as the player steers and raises it; outlives every death. */
  growth: HeroGrowth;
  /** Index into HERO_PATHS, or -1 before the choice. */
  heroPath: number;
  /** Progress to the next reward, 0..1. */
  xp: number;
  cardLevel: number;
  /** Choices still to be made: cards, and artifacts from lairs. */
  cardsDue: number;
  relicsDue: number;
  offer: Reward[];
  /** The night before (or during) which each reward was taken, by "squad:what". */
  taken: Map<string, number>;
  rerolls: number;
  /** Squad that is promised at least two cards of every offer, or -1. */
  pinned: number;
  /** Settled houses that can still be moved today. */
  houseMoves: number;
  /** Rage in store, 0 to WRATH_MAX. */
  wrath: number;
  visit: VisitView;
  visitTicks: number;
  visitX: number;
  visitZ: number;
  ghosts: Entity[];
}

/** A place where the horde can get over an intact wall. */
export interface Climb { side: Side; t: number; until: number; prop: Entity; nextAt: number }

export interface Zone {
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  left: number;
  pulse: number;
  pulses: number;
  dps: number;
  heal: number;
  dtype: DamageType;
  status: StatusId | null;
  power: number;
  source: Entity;
  team: 0 | 1;
  deed: Deed | null;
}

export interface Structure {
  hp: number;
  maxHp: number;
}
