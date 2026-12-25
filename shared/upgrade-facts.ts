// What raising a building asks for and what it changes. The server refuses with the same words the
// button shows, so a player never meets a lit button that does nothing.
import { findActor } from './actor-catalog.ts';
import { CATAPULT_STATS, CHAPEL_STATS, MAX_BUILDING_LEVEL, supportDef, TOWER_STATS, type BuildingKind } from './building-catalog.ts';
import { WRATH_BOSS, WRATH_TOUGH } from './wrath.ts';
import { TIER_COOLDOWN_MULT, TIER_DMG_MULT, TIER_HP_MULT, UPGRADE_COST_MULT } from './game-constants.ts';

export interface Raisable { kind: BuildingKind; unit?: string; level: number }
/** One line of a comparison; `after` alone is something new. */
export interface Gain { what: string; before?: string; after: string }

export const raiseCost = (b: Raisable): number =>
  Math.round((b.unit ? findActor(b.unit)?.cost ?? 0 : supportDef(b.kind)?.cost ?? 0) * (UPGRADE_COST_MULT[b.level] ?? 0));

/** Every house of troops waits for a forge one level lower than the level it wants. */
export const waitsForForge = (b: Raisable, forgeLevel: number): boolean => b.kind === 'squad' && b.level < MAX_BUILDING_LEVEL && forgeLevel < b.level;

/** Why a building cannot be raised now, or null. */
export function raiseProblem(b: Raisable, gold: number, forgeLevel: number): string | null {
  if (b.level >= MAX_BUILDING_LEVEL) return 'Đã đạt cấp cao nhất.';
  if (waitsForForge(b, forgeLevel)) return forgeLevel === 0 ? 'Cần dựng Lò rèn trước.' : `Cần nâng Lò rèn lên cấp ${b.level} trước.`;
  const cost = raiseCost(b);
  return gold < cost ? `Thiếu ${Math.ceil(cost - gold)} vàng (cần ${cost}).` : null;
}

const towerHit = (level: number): number => Math.round(TOWER_STATS.dmg * (0.6 + 0.4 * level * level));

/** The building now and one level later, before technology and houses nearby. */
export function raiseGains(b: Raisable): Gain[] {
  const now = b.level, next = now + 1;
  if (next > MAX_BUILDING_LEVEL) return [];
  const step = (what: string, f: (level: number) => string | number): Gain => ({ what, before: String(f(now)), after: String(f(next)) });
  const unit = b.unit ? findActor(b.unit) : undefined;
  if (unit) {
    const beast = unit.cls === 'giant';
    const gains = [
      step(beast ? 'Máu' : 'Máu mỗi lính', l => Math.round(unit.hp * TIER_HP_MULT[l - 1])),
      step('Sát thương', l => Math.round(unit.dmg * TIER_DMG_MULT[l - 1])),
    ];
    if (unit.skill) gains.push(step('Hồi chiêu', l => `${Math.round(unit.skill!.cooldown * TIER_COOLDOWN_MULT[l - 1] * 10) / 10}s`));
    if (!beast) gains.push({ what: 'Mở', after: next === 2 ? 'chọn nghề miễn phí, thêm 1 ô chiêu' : 'nghề cao cấp (dùng rương), thêm 1 ô chiêu' });
    return gains;
  }
  switch (b.kind) {
    case 'forge': return [{ what: 'Mở', after: `cấp ${next + 1 > MAX_BUILDING_LEVEL ? MAX_BUILDING_LEVEL : next + 1} cho nhà quân` }, step('Xuyên chặn đòn', l => `${25 * l}%`)].slice(next > 2 ? 1 : 0);
    case 'academy': return [step('Điểm công nghệ mỗi sáng', l => `+${l}`)];
    case 'library': return [step('Lượt đổi thẻ mỗi sáng', l => `+${l}`)];
    case 'sigil_forge': return [step('Ấn chuyển được mỗi ngày', l => l)];
    case 'infirmary': return [step('Bù lính nhanh hơn', l => `${20 * l}%`)];
    case 'tower': return [step('Sát thương', towerHit)];
    case 'catapult': return [step('Sát thương', l => CATAPULT_STATS.dmg * l)];
    case 'holy_chapel': return [step('Hồi máu mỗi giây', l => CHAPEL_STATS.healPerSecond * l)];
    case 'ivory_spire': return [step('Kỹ năng hồi nhanh hơn', l => `${10 * l}%`)];
    case 'fury_arena': return [step('Quân cận chiến mạnh thêm', l => `${10 * l}%`)];
    case 'wild_grove': return [step('Sát thương lên quái trong sân', l => 14 * l)];
    case 'holy_tomb': case 'ivory_orrery': case 'fury_idol': case 'wild_circle': return [
      step('Tinh anh và mũi đánh mất', l => `${Math.round(WRATH_TOUGH[l - 1] * 100)}% máu`), step('Trùm mất', l => `${Math.round(WRATH_BOSS[l - 1] * 100)}% máu`)];
    default: return [step('Máu nhà', l => (supportDef(b.kind)?.hp ?? 0) * l)];
  }
}
