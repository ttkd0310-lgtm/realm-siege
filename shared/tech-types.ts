// Shapes of the tech tree data, shared by the tree tables and the catalog built from them.
import type { ActorClass, FactionId } from './actor-types.ts';
import type { CommonSigil } from './sigil-catalog.ts';

/** Bonuses that scale a unit's numbers. */
export type TechStat =
  | 'dmg' | 'hp' | 'cooldown' | 'range' | 'attackSpeed' | 'squadSize'
  | 'refill' | 'wallHp' | 'towerDmg' | 'gold' | 'healPower' | TechPerk | TechRule;

/** Bonuses that change how a unit fights; the simulation reads them where they apply. */
export type TechPerk =
  | 'lifesteal'    // heals the attacker for this share of basic-attack damage
  | 'burn'         // basic attacks leave a 3 s burn worth this share of the hit per second
  | 'chill'        // basic attacks slow by this much for 2 s
  | 'pierce'       // basic attacks also strike a second enemy behind the first for this share
  | 'cleave'       // melee attacks strike everything within 2.5 m for this share
  | 'giantSlayer'  // extra damage against large targets
  | 'executioner'  // extra damage against targets below 35% health
  | 'crit'         // chance to deal double damage
  | 'stunChance'   // chance to stun for 1 s
  | 'mark'         // basic attacks make the target take this much more damage for 3 s
  | 'thorns'       // melee attackers take this share of their hit back
  | 'dodge'        // chance to avoid a hit entirely
  | 'lastStand'    // damage reduction while below 35% health
  | 'wallCover'    // damage reduction for units standing on the walls
  | 'bloodlust'    // attack-speed burst for 4 s after a kill
  | 'secondWind'   // chance that a fallen squad member returns at once
  | 'sunder'       // hits ignore this share of the target's block
  | 'skillRadius'  // larger skill areas
  | 'skillEcho'    // chance that a skill is ready again almost immediately
  | 'giantCap'     // extra mythical beasts allowed
  | 'squadCap'     // extra squads allowed
  | 'interest'     // share of unspent gold paid out every morning
  | 'heroAura';    // allies near the hero attack this much faster

/** Changes to the rules of the match, most of them simple switches. */
export type TechRule =
  | 'moreSigils'     // sigils more than a squad can usually carry
  | 'quickRise'      // cards fewer before a squad may take an advanced job
  | 'extraSlot'      // skill slots more (or fewer) than the house level gives
  | 'tempo'          // seconds the main skill gains when another one is cast
  | 'reaction'       // blast share when two jobs strike the same spot
  | 'evoTwice'       // evolved skills go off twice
  | 'freeSchool'     // changing schools is free, at any hour
  | 'nightMove'      // houses may be moved at night
  | 'salvage'        // selling pays back everything
  | 'influence'      // metres added to the reach of support buildings
  | 'influenceStack' // several support buildings of a kind add up
  | 'towerBurst'     // tower shots hurt everything within 3 m for this share
  | 'ballista'       // extra tower damage against large targets, which it prefers
  | 'catapultFire'   // catapult hits burn for this share per second
  | 'wallBlast'      // damage of the blast when a wall segment falls
  | 'wallReflect'    // share of a blow against the wall that is returned
  | 'moat'           // slow at the foot of the wall
  | 'moatDmg'        // damage per second there
  | 'bulwark'        // wall-top units reload skills faster, squads can no longer sortie
  | 'eggEarly'       // nights earlier that beasts can be raised
  | 'beastWide' | 'beastEcho' // beasts carry this sigil
  | 'beastRebirth'   // fallen beasts return within seconds
  | 'soleBeast'      // only one beast may be kept
  | 'rally'          // once a night a wiped-out squad returns
  | 'rage'           // damage gained as health is lost
  | 'sortieDmg'      // damage of squads fighting outside
  | 'longshot';      // damage against targets far away

export interface TechMod {
  stat: TechStat;
  /** Unit class the modifier applies to; omitted = every unit of the player. */
  cls?: ActorClass;
  /** Additive fraction (0.2 = +20%), or a whole number for squadSize and the caps. */
  value: number;
}

export interface TechNode {
  id: string;
  faction: FactionId;
  branch: number;
  tier: number;
  name: string;
  desc: string;
  cost: number;
  mods: TechMod[];
  /** Schools, beasts and buildings this node opens. */
  unlocks: string[];
  /** Sigils that join the deck. */
  sigils: CommonSigil[];
  /** The other half of a choice; learning one closes the other for the match. */
  rival?: string;
}

/** Index of the last tier; only one node of it can be learned in a whole match. */
export const DOCTRINE_TIER = 5;
export const TECH_TIER_COST = [1, 1, 2, 2, 2, 3];
export const TECH_START_POINTS = 3;
/** Points every player receives each morning; an Academy adds one more per level. */
export const TECH_POINTS_PER_MORNING = 2;

export const m = (stat: TechStat, value: number, cls?: ActorClass): TechMod => ({ stat, value, cls });

export type NodeSpec = { name: string; desc: string; mods?: TechMod[]; unlocks?: string[]; sigils?: CommonSigil[] };
/** One entry per tier; a pair is a choice. */
export type BranchSpec = { name: string; tiers: Array<NodeSpec | [NodeSpec, NodeSpec]> };
