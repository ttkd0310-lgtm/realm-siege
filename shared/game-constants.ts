// World scale and match pacing shared by the server simulation and the client.

export const TICK_RATE = 20;
export const TICK_SECONDS = 1 / TICK_RATE;
/** Entity snapshots are sent every Nth tick. */
export const SNAPSHOT_EVERY_TICKS = 2;
/** The JSON match view (gold, buildings, walls) is sent every Nth tick. */
export const VIEW_EVERY_TICKS = 5;

export const MAX_PLAYERS = 4;
export const TOTAL_NIGHTS = 10;
export const FIRST_DAY_SECONDS = 75;
export const DAY_SECONDS = 60;
/** Day length by difficulty. A learner has no clock: a day ends when the players say so. */
export const daySeconds = (difficulty: number, night: number): number =>
  (difficulty === 0 ? Infinity : difficulty === 1 ? 100 : night === 1 ? FIRST_DAY_SECONDS : DAY_SECONDS);
/** Enough for one squad, one support house and a little over. */
export const START_GOLD = 300;

/** Rewards every player earns from one night's horde, first night first; a boss or a great prey brings one more. Few enough that each one is a choice, not a chore. */
export const REWARDS_PER_NIGHT = [2, 2, 2, 2, 2, 2, 2, 2, 2, 2];
export const CARD_CHOICES = 4;
/** Offered when no squad can use another card. */
export const GOLD_CARD = 60;
export const BASE_REROLLS = 1;
/** The first school is free; moving to another one is not. */
export const SCHOOL_CHANGE_COST = 150;

/** Inner half-size of the castle: the walls stand on x = ±30 and z = ±30. */
export const CASTLE_HALF = 30;
export const GATE_HALF_WIDTH = 3;
export const WALL_SEGMENTS_PER_HALF = 3;
/** Only for drawing: the rules know the wall as a line on the ground. */
export const WALL_HEIGHT = 7.5;
export const SPAWN_RADIUS = 110;
export const WORLD_HALF = 140;

export const ROAD_WIDTH = 6;

export const KEEP_MAX_HP = 8000;
export const KEEP_RADIUS = 4;

export const MAX_ENTITIES = 2600;
/** Beasts per player: three alone, two each once three or more share the yard. */
export const beastCap = (players: number): number => (players >= 3 ? 2 : 3);

/** Seconds for one dead squad member to walk back out of its building. */
export const SQUAD_REFILL_SECONDS = 9;
export const HERO_RESPAWN_SECONDS = 25;

/** Stat multipliers by building level (index 0 = level 1). */
export const TIER_HP_MULT = [1, 1.5, 2.2];
export const TIER_DMG_MULT = [1, 1.45, 2.1];
export const TIER_COOLDOWN_MULT = [1, 0.9, 0.75];
export const UPGRADE_COST_MULT = [1, 1.6, 3.2];

export type Side = 0 | 1 | 2 | 3;
/** Side 0 is north (z = -30), then east, south, west. */
export const SIDE_NAMES = ['Bắc', 'Đông', 'Nam', 'Tây'] as const;
/** Outward normal of each side. */
export const SIDE_NORMAL: ReadonlyArray<readonly [number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];
