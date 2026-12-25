// Data shapes for everything that fights: player units, heroes, summons and monsters.

export type FactionId = 'holy' | 'ivory' | 'fury' | 'wild';
export const FACTION_IDS: ReadonlyArray<FactionId> = ['holy', 'ivory', 'fury', 'wild'];
export type DamageType = 'phys' | 'magic';
export type ActorClass = 'melee' | 'ranged' | 'mage' | 'giant' | 'hero' | 'summon' | 'monster';
export type MonsterShape = 'skeleton' | 'boneArcher' | 'ghoul' | 'zombie' | 'boneKnight' | 'towerShield' | 'wraith' | 'bomber' | 'gargoyle' | 'demon';
export type ActorShape = 'soldier' | 'archer' | 'mage' | 'brute' | 'rider' | 'flyer' | 'giant' | 'tree' | 'dragon' | 'beast' | MonsterShape;

export type StatusId =
  | 'stun' | 'slow' | 'root' | 'vuln' | 'dot' | 'weak' | 'grounded'
  | 'haste' | 'guard' | 'invuln' | 'taunt' | 'silence';
export const STATUS_IDS: ReadonlyArray<StatusId> = [
  'stun', 'slow', 'root', 'vuln', 'dot', 'weak', 'grounded', 'haste', 'guard', 'invuln', 'taunt', 'silence',
];
/** Statuses that help their bearer; dispel removes these from enemies. */
export const BUFF_STATUSES: ReadonlyArray<StatusId> = ['haste', 'guard', 'invuln'];

/** When an automatic skill fires once its cooldown is ready. */
export type SkillTrigger =
  | 'enemyNear'      // any enemy inside skill range
  | 'enemyCluster'   // at least 4 enemies around the target
  | 'bigTarget'      // target has 600+ max HP
  | 'allyHurt'       // an ally in range is below 70% HP
  | 'selfHurt'       // caster below 60% HP
  | 'enemyBuffed'    // an enemy in range carries a buff
  | 'allyDown'       // an allied squad in range is missing members
  | 'manual';        // cast by the player at a chosen point

export type SkillOp =
  | { op: 'damage'; amount: number; dtype: DamageType; area: 'target' | 'radius' | 'chain'; jumps?: number }
  | { op: 'status'; to: 'enemies' | 'allies' | 'self' | 'target'; status: StatusId; seconds: number; power?: number }
  | { op: 'heal'; amount: number }
  /** Hits that fall one after another on random enemies within `spread`; a single one waits `gap` first. */
  | { op: 'strikes'; count: number; amount: number; spread: number; dtype: DamageType; gap: number }
  /** A lasting patch on the ground; `drift` makes it sweep along the wall. */
  | { op: 'zone'; seconds: number; dps: number; dtype?: DamageType; heal?: number; status?: StatusId; power?: number; drift?: boolean }
  | { op: 'summon'; unit: string; count: number; seconds: number }
  | { op: 'push'; distance: number }
  | { op: 'pull' }
  | { op: 'dash' }
  | { op: 'execute'; threshold: number }
  | { op: 'dispel' }
  /** Enemies wait longer for their skills, or allies wait less. */
  | { op: 'delay'; seconds: number }
  | { op: 'refresh'; seconds: number }
  | { op: 'revive' };

/** A shot along the aimed line. Its skill's ops go off at the first body it meets. */
export interface Flight {
  speed: number;
  length: number;
  width: number;
  amount: number;
  dtype: DamageType;
  /** Goes through everyone instead of stopping at the first. */
  pierce?: boolean;
  /** Returns the same way and strikes again. */
  back?: boolean;
  count?: number;
  /** Degrees between the outermost shots. */
  fan?: number;
}
/** The hero itself runs along the aimed line. Its skill's ops go off where it stops. */
export interface Rush { speed: number; length: number; width: number; amount: number; dtype: DamageType; /** Cannot be hurt on the way. */ safe?: boolean }

export interface SkillDef {
  name: string;
  desc: string;
  cooldown: number;
  range: number;
  radius: number;
  trigger: SkillTrigger;
  /** Where area ops are centred. */
  center: 'target' | 'self';
  /** Eteru preset name shown at the centre. */
  fx: string;
  /** Further effects shown with it, one per element of the hero. */
  accents?: string[];
  ops: SkillOp[];
  flight?: Flight;
  rush?: Rush;
  /** Held down to gather strength: seconds until full, and how much stronger it is then. */
  gather?: { seconds: number; power: number };
  /** Enemies are reached only this many degrees around the aimed line. */
  arc?: number;
  /** Hits harder on enemies suffering any of these. */
  combo?: { on: StatusId[]; mult: number };
  /** Hero energy it costs. */
  energy?: number;
  /** Never cast by the hero on its own. */
  careful?: boolean;
  /** Name of its own picture, when it has one. */
  art?: string;
}

/**
 * How a monster deals with the wall: bombers explode on it, leapers and climbers get over it,
 * burrowers come up behind it, ladders let others over, rams go for the gate, siege kinds
 * shoot it from afar, and props just stand there. Burners fly past it to the houses, thieves climb in,
 * rob one and run. Rooters plant themselves outside and weaken the wall, grabbers drag shooters off it,
 * breeders lay their young beside a house, and lures draw every shot.
 */
export type Behavior = 'normal' | 'bomber' | 'leaper' | 'climber' | 'burrower' | 'ladder' | 'ram' | 'siege' | 'prop' | 'burner' | 'thief'
  | 'rooter' | 'grabber' | 'breeder' | 'lure' | 'crew';

export interface DeathEffect {
  spawn?: string;
  count?: number;
  /** Damage to the nearest wall over six seconds. */
  acid?: number;
  /** Drives the nearest living monster of this kind mad. */
  enrage?: string;
}
export interface AuraDef { to: 'allies' | 'enemies'; status: StatusId; seconds: number; power: number; radius: number }

export interface ActorDef {
  id: string;
  /** Position in the actor catalog; sent on the wire as one byte. */
  index: number;
  name: string;
  desc: string;
  team: 0 | 1;
  cls: ActorClass;
  faction?: FactionId;
  shape: ActorShape;
  color: number;
  scale: number;
  hp: number;
  dmg: number;
  dtype: DamageType;
  range: number;
  /** Seconds between attacks. */
  interval: number;
  speed: number;
  flying: boolean;
  /** Splash radius of basic attacks, 0 for single target. */
  splash: number;
  physRes: number;
  magRes: number;
  block: number;
  /** Damage multiplier against walls, gates and buildings. */
  siege: number;
  /** A monster on the ground whose shots reach those on the wall. */
  reachesWall?: boolean;
  skill?: SkillDef;
  /** Player units: members per squad and building cost. */
  squad: number;
  cost: number;
  /** Monsters: gold paid to every player on death. */
  gold: number;
  behavior: Behavior;
  onDeath?: DeathEffect;
  aura?: AuraDef;
  /** What this kind is good against, shown in the build tooltip. */
  counters: string;
}

export type ActorSpec = Partial<ActorDef> & Pick<ActorDef, 'id' | 'name' | 'cls' | 'shape' | 'color' | 'hp' | 'dmg'>;

/** Fills the defaults so catalog entries only state what is special. */
export function makeActor(spec: ActorSpec, team: 0 | 1): Omit<ActorDef, 'index'> {
  const ranged = (spec.range ?? 0) > 4;
  return {
    desc: '', dtype: 'phys', range: 1.7, interval: 1.1, speed: 4.6, flying: false, splash: 0,
    physRes: 0, magRes: 0, block: 0, siege: 1, squad: 1, cost: 0, gold: 0, behavior: 'normal',
    scale: 1, counters: ranged ? 'Bắn từ xa' : 'Cận chiến',
    ...spec, team,
  };
}

/** Short constructor for skill data so catalog files stay readable. */
export function skill(
  name: string, cooldown: number, trigger: SkillTrigger, fx: string, radius: number, ops: SkillOp[],
  extra: { range?: number; center?: 'target' | 'self'; desc?: string } = {},
): SkillDef {
  return {
    name, cooldown, trigger, fx, radius, ops,
    range: extra.range ?? 0, center: extra.center ?? 'target', desc: extra.desc ?? '',
  };
}
