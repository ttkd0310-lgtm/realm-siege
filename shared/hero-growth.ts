// The hero a player steers in person: levels earned in battle, mastery spent on four traits
// and on engraving sigils into the hero's own skills. Skill ranks live in hero-kits.ts. Pure rules shared with the hero panel.
import { MAX_SIGILS, SIGILS, type CommonSigil } from './sigil-catalog.ts';
import type { TechMod } from './tech-types.ts';

export const HERO_MAX_LEVEL = 20;
/** Skill points at level 1; every level brings one more. */
export const HERO_START_POINTS = 1;
/** Every so many levels also bring one point of mastery, for traits and sigils. */
export const MASTERY_EVERY = 2;
export const HERO_MAX_RANK = 5;
/** Levels every hero gains in a night just for taking part; standing in the fight brings more. */
export const HERO_LEVELS_PER_NIGHT = 1.1;
/** Kills this close to the hero teach it more, and its own kills teach it most. */
export const HERO_NEAR = 30;
export const HERO_NEAR_XP = 1.7;
export const HERO_KILL_XP = 2.5;

export const DASH_SPEED = 32;
export const DASH_SECONDS = 0.28;
export const DASH_COOLDOWN = 4;
/** After the player lets go of the keys the hero holds its ground this long before minding itself. */
export const HANDS_ON_SECONDS = 4;

/** Automatic skills stay off this long after the player last steered, dashed or cast. */
export const OWN_SKILLS_SECONDS = 30;

export type HeroTrait = 'power' | 'vigor' | 'haste' | 'focus';
export const HERO_TRAITS: ReadonlyArray<{ id: HeroTrait; name: string; desc: string }> = [
  { id: 'power', name: 'Sức mạnh', desc: 'Sát thương và chiêu +12% mỗi bậc' },
  { id: 'vigor', name: 'Sinh lực', desc: 'Máu +15% mỗi bậc' },
  { id: 'haste', name: 'Nhanh nhẹn', desc: 'Đánh nhanh hơn 10%, chạy nhanh hơn 6% mỗi bậc' },
  { id: 'focus', name: 'Tập trung', desc: 'Chiêu hồi nhanh hơn 6%, năng lượng hồi nhanh hơn 8% mỗi bậc' },
];
export type HeroRanks = Record<HeroTrait, number>;
export const noRanks = (): HeroRanks => ({ power: 0, vigor: 0, haste: 0, focus: 0 });
export const heroMoveSpeed = (ranks: HeroRanks): number => 1 + 0.06 * ranks.haste;

/** Stature 1 to 3: the hero grows visibly at levels 8 and 15. */
export const heroStature = (level: number): number => (level >= 15 ? 3 : level >= 8 ? 2 : 1);

export function heroMods(level: number, ranks: HeroRanks): TechMod[] {
  const own = (stat: TechMod['stat'], value: number): TechMod => ({ stat, cls: 'hero', value });
  return [
    own('dmg', 0.03 * (level - 1) + 0.12 * ranks.power), own('hp', 0.04 * (level - 1) + 0.15 * ranks.vigor),
    own('attackSpeed', 0.1 * ranks.haste), own('cooldown', -0.06 * ranks.focus),
  ];
}

/** Sigils that still fit on one hero skill, given what the tech tree has opened. */
export function heroSigilChoices(owned: ReadonlyArray<CommonSigil>, open: ReadonlySet<CommonSigil>): CommonSigil[] {
  return owned.length >= MAX_SIGILS ? [] : SIGILS.map(s => s.id).filter(id => open.has(id) && !owned.includes(id));
}
