// Places outside the castle that give the hero something to do by day.
export const LAIR_NIGHTS: ReadonlyArray<number> = [3, 6, 9];
export const LAIR_LORDS = ['m_lair_ogre', 'm_lair_spider', 'm_lair_wraith'] as const;
/** North of the castle only: the camera looks from the south, straight into the mouth of the cave. */
export const LAIR_SPOTS: ReadonlyArray<readonly [x: number, z: number]> = [[27, -65], [-27, -65]];
/** Extra daylight on a day with a lair. */
export const LAIR_DAY_SECONDS = 30;

export const STONE_NIGHT = 4;
export const STONE_COUNT = 4;
export const STONE_DISTANCE = 48;
export const STONE_REACH = 3;
export const ALLY_ID = 'ally_ent';

export interface LairView { x: number; z: number; unit: string; cleared: boolean }
