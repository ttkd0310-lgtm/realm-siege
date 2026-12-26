// Messages between browser and server. Commands are validated here so the
// simulation only ever sees well-formed input.
import { FACTION_IDS, type FactionId } from './actor-types.ts';
import type { BuildingKind } from './building-catalog.ts';
import type { ActiveFormation } from './formations.ts';
import type { Side } from './game-constants.ts';
import type { Rotation } from './placement-rules.ts';
import { HERO_ELEMENTS, type HeroElement } from './hero-elements.ts';
import { HERO_SLOTS } from './hero-kits.ts';
import type { RelicId } from './hero-relics.ts';
import type { VisitView } from './expeditions.ts';
import type { LairView } from './wilds.ts';
import { HERO_TRAITS, type HeroRanks, type HeroTrait } from './hero-growth.ts';
import type { CommonSigil } from './sigil-catalog.ts';
import type { Reward, SquadBuild } from './squad-build.ts';
import { SCOUT_WHAT, type ScoutWhat } from './scouting.ts';
import type { PlotId, PlotView } from './plots.ts';
import { isStrikeId, type StrikeId } from './strikes.ts';
import type { BossMove, MarkShape } from './boss-guide.ts';
import type { TerrainView } from './terrain-sides.ts';
import type { HordeId, NightEventId } from './wave-table.ts';

export type Phase = 'lobby' | 'day' | 'night' | 'won' | 'lost';
export type Stance = 'hold' | 'sortie';
/** What a squad is about right now. */
export type SquadDoing = 'guard' | 'move' | 'fight' | 'out' | 'dead';

export type Command =
  | { t: 'join'; name: string; key?: string }   // key: which browser this is, so its newest tab gets the seat
  | { t: 'faction'; faction: FactionId }
  | { t: 'ready'; ready: boolean }
  | { t: 'start' }
  | { t: 'build'; kind: BuildingKind; unit?: string; x: number; z: number; rot: Rotation }
  | { t: 'move'; id: number; x: number; z: number; rot: Rotation }
  | { t: 'tower'; slot: number }
  | { t: 'upgrade'; id: number }
  | { t: 'sell'; id: number }
  | { t: 'assign'; id: number; side: Side | -1 }   // side -1 = go wherever the next attack comes
  | { t: 'post'; id: number; x: number; z: number } // a squad goes to this point: inside it guards, outside it sallies
  | { t: 'horn'; on: boolean; x: number; z: number } // every ground squad and flyer rushes to this point, or home again
  | { t: 'stance'; id: number; stance: Stance }   // id -1 = every melee squad of the player
  | { t: 'wall'; side: Side }
  /** Pays for tonight's measure against one strike force. */
  | { t: 'prep'; id: StrikeId }
  /** Pays scouts to find out more about tonight. */
  | { t: 'scout'; what: ScoutWhat }
  /** The plot before one side: lay a trap, pull it, or send squad `id` to lie in wait (-1 calls it back). */
  | { t: 'plot'; side: Side; how: 'trap' | 'pull' | 'ambush'; id: number }
  /** Lets the full rage house loose on the ground before one side. */
  | { t: 'wrath'; side: Side }
  /** Sends the hero to a place; with `attack` it fights whatever it meets on the way. */
  | { t: 'hero'; x: number; z: number; attack?: boolean }
  /** The enemy the hero should go after. */
  | { t: 'focus'; id: number }
  | { t: 'halt' }
  | { t: 'learn'; slot: number }
  | { t: 'evolve'; slot: number; index: number }
  /** Starts drawing a skill that gathers strength; the cast lets it go. */
  | { t: 'gather'; slot: number }
  /** Direction the hero is held in, -1 to 1 on each axis; 0, 0 lets go. */
  | { t: 'steer'; x: number; z: number }
  | { t: 'dash'; x: number; z: number }
  | { t: 'trait'; trait: HeroTrait }
  | { t: 'element'; element: HeroElement }
  | { t: 'cast'; id: number; slot: number; x: number; z: number } // id -1 = the hero
  /** Takes one of the rewards on the table, whatever its kind. */
  | { t: 'card'; index: number }
  | { t: 'reroll' }
  | { t: 'pin'; id: number }
  | { t: 'school'; id: number; unit: string }
  | { t: 'path'; index: number }
  | { t: 'difficulty'; level: number }
  | { t: 'pause'; on: boolean }
  | { t: 'autocast'; on: boolean }
  | { t: 'tech'; node: string }
  | { t: 'skipDay' }
  | { t: 'restart' }
  /** Fights a lost night again from its morning. */
  | { t: 'retry' }
  /** Test aid, accepted only when the server runs with REALM_SIEGE_CHEATS=1. */
  | { t: 'cheat'; gold: number; night: number };

const BUILDING_KINDS: ReadonlyArray<string> = [
  'squad', 'forge', 'academy', 'catapult', 'tower', 'library', 'drill_yard', 'infirmary', 'holy_chapel', 'ivory_spire', 'fury_arena', 'wild_grove',
  'holy_tomb', 'ivory_orrery', 'fury_idol', 'wild_circle',
];

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isCoord = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 200;

const isSpot = (c: Record<string, unknown>): c is Record<string, unknown> & { x: number; z: number; rot: Rotation } =>
  isCoord(c.x) && isCoord(c.z) && isInt(c.rot, 0, 3);

/** Returns a clean command or null when the payload is not one. */
export function parseCommand(raw: unknown): Command | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  switch (c.t) {
    case 'join':
      return typeof c.name === 'string' ? { t: 'join', name: c.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16) || 'Khách',
        ...(typeof c.key === 'string' && /^[a-z0-9]{8,40}$/.test(c.key) ? { key: c.key } : {}) } : null;
    case 'faction':
      return FACTION_IDS.includes(c.faction as FactionId) ? { t: 'faction', faction: c.faction as FactionId } : null;
    case 'ready': return typeof c.ready === 'boolean' ? { t: 'ready', ready: c.ready } : null;
    case 'start': return { t: 'start' };
    case 'skipDay': return { t: 'skipDay' };
    case 'retry': return { t: 'retry' };
    case 'restart': return { t: 'restart' };
    case 'cheat': return isInt(c.gold, 0, 100000) && isInt(c.night, 0, 10) ? { t: 'cheat', gold: c.gold, night: c.night } : null;
    case 'build':
      if (typeof c.kind !== 'string' || !BUILDING_KINDS.includes(c.kind) || c.kind === 'tower' || !isSpot(c)) return null;
      if (c.kind === 'squad' && (typeof c.unit !== 'string' || c.unit.length > 32)) return null;
      return { t: 'build', kind: c.kind as BuildingKind, unit: c.kind === 'squad' ? c.unit as string : undefined, x: c.x, z: c.z, rot: c.rot };
    case 'move': return isInt(c.id, 0, 65535) && isSpot(c) ? { t: 'move', id: c.id, x: c.x, z: c.z, rot: c.rot } : null;
    case 'tower': return isInt(c.slot, 0, 11) ? { t: 'tower', slot: c.slot } : null;
    case 'upgrade': return isInt(c.id, 0, 65535) ? { t: 'upgrade', id: c.id } : null;
    case 'sell': return isInt(c.id, 0, 65535) ? { t: 'sell', id: c.id } : null;
    case 'assign': return isInt(c.id, 0, 65535) && isInt(c.side, -1, 3) ? { t: 'assign', id: c.id, side: c.side as Side | -1 } : null;
    case 'stance':
      return isInt(c.id, -1, 65535) && (c.stance === 'hold' || c.stance === 'sortie') ? { t: 'stance', id: c.id, stance: c.stance } : null;
    case 'post': return isInt(c.id, 0, 65535) && isCoord(c.x) && isCoord(c.z) ? { t: 'post', id: c.id, x: c.x, z: c.z } : null;
    case 'horn': return typeof c.on === 'boolean' && isCoord(c.x) && isCoord(c.z) ? { t: 'horn', on: c.on, x: c.x, z: c.z } : null;
    case 'wall': return isInt(c.side, 0, 3) ? { t: 'wall', side: c.side as Side } : null;
    case 'prep': return isStrikeId(c.id) ? { t: 'prep', id: c.id } : null;
    case 'scout': return SCOUT_WHAT.includes(c.what as ScoutWhat) ? { t: 'scout', what: c.what as ScoutWhat } : null;
    case 'plot': return isInt(c.side, 0, 3) && isInt(c.id, -1, 65535) && (c.how === 'trap' || c.how === 'pull' || c.how === 'ambush')
      ? { t: 'plot', side: c.side as Side, how: c.how, id: c.id } : null;
    case 'wrath': return isInt(c.side, 0, 3) ? { t: 'wrath', side: c.side as Side } : null;
    case 'hero': return isCoord(c.x) && isCoord(c.z) ? { t: 'hero', x: c.x, z: c.z, attack: c.attack === true } : null;
    case 'focus': return isInt(c.id, 0, 65535) ? { t: 'focus', id: c.id } : null;
    case 'halt': return { t: 'halt' };
    case 'learn': case 'gather': return isInt(c.slot, 0, HERO_SLOTS - 1) ? { t: c.t, slot: c.slot } : null;
    case 'evolve': return isInt(c.slot, 0, HERO_SLOTS - 2) && isInt(c.index, 0, 2) ? { t: 'evolve', slot: c.slot, index: c.index } : null;
    case 'steer': case 'dash':
      return isCoord(c.x) && isCoord(c.z) && Math.abs(c.x) <= 1 && Math.abs(c.z) <= 1 ? { t: c.t, x: c.x, z: c.z } : null;
    case 'trait': { const trait = HERO_TRAITS.find(x => x.id === c.trait); return trait ? { t: 'trait', trait: trait.id } : null; }
    case 'element': { const e = HERO_ELEMENTS.find(x => x.id === c.element); return e ? { t: 'element', element: e.id } : null; }
    case 'cast':
      return isInt(c.id, -1, 65535) && isInt(c.slot, 0, 7) && isCoord(c.x) && isCoord(c.z) ? { t: 'cast', id: c.id, slot: c.slot, x: c.x, z: c.z } : null;
    case 'card': return isInt(c.index, 0, 3) ? { t: 'card', index: c.index } : null;
    case 'reroll': return { t: 'reroll' };
    case 'pin': return isInt(c.id, -1, 65535) ? { t: 'pin', id: c.id } : null;
    case 'school': return isInt(c.id, 0, 65535) && typeof c.unit === 'string' && c.unit.length <= 32 ? { t: 'school', id: c.id, unit: c.unit } : null;
    case 'path': return isInt(c.index, 0, 2) ? { t: 'path', index: c.index } : null;
    case 'difficulty': return isInt(c.level, 0, 5) ? { t: 'difficulty', level: c.level } : null;
    case 'pause': return typeof c.on === 'boolean' ? { t: 'pause', on: c.on } : null;
    case 'autocast': return typeof c.on === 'boolean' ? { t: 'autocast', on: c.on } : null;
    case 'tech': return typeof c.node === 'string' && c.node.length <= 24 ? { t: 'tech', node: c.node } : null;
    default: return null;
  }
}

export interface PlayerView {
  id: number;
  name: string;
  faction: FactionId;
  ready: boolean;
  connected: boolean;
  gold: number;
  techPoints: number;
  tech: string[];
  kills: number;
  /** Stars won over all nights, up to three a night. */
  stars: number;
  autocast: boolean;
  /** Where the horn has called the squads to, or null while they mind themselves. */
  horn: [x: number, z: number] | null;
  heroAlive: boolean;
  /** Seconds until each hero skill is ready; a dead hero lists only the seconds until respawn. */
  heroCooldowns: number[];
  /** Chosen hero path, or -1. */
  heroPath: number;
  /** Entity id of the hero, or -1 while it is dead. */
  heroId: number;
  heroHp: number;
  heroMaxHp: number;
  heroLevel: number;
  /** Progress to the hero's next level, 0..1. */
  heroXp: number;
  heroPoints: number;
  /** Points for traits. */
  heroMastery: number;
  /** Rank of each skill slot; 0 is not learned. */
  heroSkills: number[];
  /** Chosen evolution of each skill, or -1. */
  heroEvolutions: number[];
  heroEnergy: number;
  heroRanks: HeroRanks;
  /** Cards the hero has taken; they bend all of its skills. */
  heroSigils: CommonSigil[];
  heroElements: HeroElement[];
  relics: RelicId[];
  /** Seconds until the hero can dash again. */
  dashIn: number;
  /** Progress to the next reward, 0..1. */
  xp: number;
  cardLevel: number;
  /** Choices still to be made, the one on the table included. */
  rewards: number;
  /** The table: four cards, or three artifacts. */
  offer: Reward[];
  rerolls: number;
  pinned: number;
  /** Settled houses that can still be moved today. */
  houseMoves: number;
  /** Rage stored for the great spell and how much a full store holds; 0 without the house. */
  wrath: number;
  wrathMax: number;
  wrathBlocked: boolean;
  visit: VisitView;
}

export interface BuildingView {
  id: number;
  /** The player chose this squad's side; otherwise it follows the attack. */
  pinned: boolean;
  owner: number;
  kind: BuildingKind;
  /** Actor id housed by a squad building. */
  unit?: string;
  x: number;
  z: number;
  /** Ground taken after turning; 0 for towers on the wall. */
  w: number;
  d: number;
  rot: Rotation;
  /** Tower slot on the wall, or -1 for a courtyard building. */
  slot: number;
  level: number;
  hp: number;
  maxHp: number;
  side: Side;
  stance: Stance;
  /** The exact point the player gave the squad, if any. */
  rally: [x: number, z: number] | null;
  doing: SquadDoing;
  /** Entity ids of the squad, so a click on a soldier finds it. */
  members: number[];
  alive: number;
  size: number;
  /** The squad's jobs, skills and sigils; absent for beasts and support buildings. */
  build?: SquadBuild;
  /** Per skill slot: seconds until a manual skill is ready, -1 for one that casts itself. */
  cooldowns: number[];
  spent: number;
  formations: ActiveFormation[];
  /** Built or moved today already: until night it can be shifted about as often as the player likes. */
  loose: boolean;
}

/** What the next (or current) night brings. */
export interface ForecastView {
  event: NightEventId | null;
  kinds: Array<[unit: string, count: number]>;
  bosses: string[];
  elites: number;
  /** Whether the sides under attack, the kinds and the elites are known; until then those are empty. */
  scouted: boolean;
  /** Strike forces that nobody has found out about yet. */
  hidden: number;
  /** Known packs of one kind that come beside the horde, in order of arrival. */
  strikes: Array<{ id: StrikeId; side: Side; count: number }>;
}

export interface SquadDeed {
  id: number;
  unit: string;
  tier: number;
  kills: number;
  /** Percent of everything this player's hero and squads dealt. */
  share: number;
  /** Members lost. */
  fallen: number;
}
/** What one choice of a player did that night. Counted, never guessed; what cannot be counted is not listed. */
export interface PickDeed {
  what: 'reward' | 'trap' | 'ambush' | 'prep' | 'wrath';
  /** Sigil, artifact, plot or strike force; the actor a skill came from; 'rise' for a higher job; the faction for the wrath. */
  ref: string;
  /** House it belongs to, -1 for the hero or the castle. */
  squad: number;
  /** What it won, less what it cost: below 0 the player would have been better off without it. */
  amount: number;
  /** 'seconds' of waiting saved on skills, 'times' it took effect, 'stopped' monsters whose trick failed. */
  unit: 'damage' | 'kills' | 'stopped' | 'healed' | 'seconds' | 'gold' | 'times';
  /** Chosen since the dawn before. */
  fresh: boolean;
}
/** What a sign in battle speaks of: a counted choice, the ground of a house, squad against strike force, or a learned trait. */
export type SignKind = PickDeed['what'] | 'place' | 'match' | 'perk';
export type SignUnit = PickDeed['unit'] | 'blocked';
export interface BreachDeed { side: Side; /** Pieces of wall and gate broken. */ count: number; /** Actor id, 'plot:<PlotId>', or '' when nobody in particular. */ by: string; /** Its share of the harm to those pieces. */ percent: number }
/** How a plot ended: kept from its end, finished, finished and then torn down, or still going at dawn. */
export interface PlotDeed { id: PlotId; side: Side; end: 'foiled' | 'done' | 'broken' | 'loose'; by: 'trap' | 'ambush' | 'hero' | 'fight' | null }

/** How the night that just ended went; a lost one is told as well, and stays until the next. */
export interface NightReport {
  night: number;
  seconds: number;
  lost: boolean;
  breaches: BreachDeed[];
  plots: PlotDeed[];
  /** By player id. */
  players: Array<{
    /** Keep unhurt, no wall broken, own hero never fell. */
    stars: [boolean, boolean, boolean];
    kills: number;
    heroKills: number;
    gold: number;
    best: { unit: string; kills: number } | null;
    /** The hero's percent of what this player dealt. */
    heroShare: number;
    /** The three that did most, best first. */
    squads: SquadDeed[];
    /** Fresh ones first, then by size. */
    picks: PickDeed[];
  }>;
}

export interface MatchView {
  /** The last night fought, or null before the first is over. */
  report: NightReport | null;
  phase: Phase;
  night: number;
  /** Seconds left of the day, 0 at night, -1 on a day without a clock. */
  timer: number;
  enemiesLeft: number;
  keepHp: number;
  keepMax: number;
  structureHp: number[];
  structureMax: number[];
  wallLevel: number[];
  /** Sides the next (or current) wave comes from; empty by day until scouts have been out. */
  attackSides: number[];
  /** Main and second army of this match. */
  hordes: [HordeId, HordeId];
  forecast: ForecastView;
  /** Measures paid for tonight. */
  preps: StrikeId[];
  players: PlayerView[];
  buildings: BuildingView[];
  /** Today's lair outside the castle. */
  lair: LairView | null;
  /** Singing stones still lying around. */
  stones: Array<[x: number, z: number]>;
  /** The land before each side, by side. */
  terrain: TerrainView[];
  /** What the horde is up to out there tonight, one at most before each side. */
  plots: PlotView[];
  hostId: number;
  difficulty: number;
  /** After a defeat: the monsters that brought the keep down and their share of the damage in percent. */
  breakers: Array<[unit: string, percent: number]>;
  /** Lost nights that may still be fought again. */
  retries: number;
  paused: boolean;
}

/** Visual-only events; tuples keep the 10 Hz stream small. */
export type FxEvent =
  | ['s', fx: string, x: number, z: number, radius: number]
  | ['p', fromId: number, toId: number, kind: number]
  | ['t', x1: number, z1: number, x2: number, z2: number, kind: number]
  /** A lasting zone: its first position, radius, seconds and drift per second. */
  | ['z', fx: string, x: number, z: number, radius: number, seconds: number, vx: number, vz: number]
  /** Warning ring on the ground before something lands there. */
  | ['g', x: number, z: number, radius: number, seconds: number]
  /** A shot flies off: fx, start, direction, length, speed, width, and 1 when it comes back the same way. */
  | ['b', id: number, fx: string, x: number, z: number, dx: number, dz: number, length: number, speed: number, width: number, back: number]
  /** That shot has hit something and is gone. */
  | ['x', id: number]
  /** A skill goes off: who casts it, its name as in the data files, and where it lands. */
  | ['c', casterId: number, skill: string, x: number, z: number, radius: number]
  /** A hero's own blow landed: whose hero, on whom, where, how much, and 0 plain, 1 heavy, 2 deadly. */
  | ['h', owner: number, targetId: number, x: number, z: number, amount: number, kind: number]
  | ['d', x: number, z: number, scale: number]
  /** A choice of a player is at work: whose, which squad (-1 the hero), what, how much since it was last told, and where. Below 0: a squad on the wrong foe. */
  | ['q', owner: number, squad: number, what: SignKind, ref: string, unit: SignUnit, amount: number, x: number, z: number]
  /** A squad (or the hero, -1) has just grown by a card or a level. */
  | ['gain', owner: number, squad: number]
  /** A rage house lets loose: whose kind, on which side; see wrath.ts. */
  | ['u', faction: FactionId, side: Side, owner: number]
  /** A plot comes to its end, or its gun fires: which, its side, from where to where, and the seconds until it gets there. */
  | ['k', plot: PlotId, side: Side, x: number, z: number, x2: number, z2: number, seconds: number]
  /** The land before that side has just been turned. */
  | ['e', side: Side]
  /** A boss winds up a blow: which, its mark (see boss-guide.ts), seconds until it lands and seconds it lasts. */
  | ['m', bossId: number, move: BossMove, shape: MarkShape, x: number, z: number, x2: number, z2: number, size: number, wind: number, act: number]
  | ['quip', cue: 'unguarded' | 'miss', entity: number]
  | ['misfire', owner: number, skill: string, speaker: number, wounded: number, structure: number, loss: number]
  | ['arrival', side: Side]
  | ['w', structureId: number]
  | ['a', text: string];

export type ServerMessage =
  | { t: 'welcome'; id: number; version: string }
  | { t: 'view'; v: MatchView }
  | { t: 'fx'; e: FxEvent[] }
  | { t: 'replaced' }   // the same browser opened the game in a newer tab
  | { t: 'error'; msg: string };

export const PROTOCOL_VERSION = '35';
