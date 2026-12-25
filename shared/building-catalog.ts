// Everything a player can place: squad buildings come from the actor catalog,
// the rest are support buildings, towers and wall upgrades.
import type { FactionId } from './actor-types.ts';
import { WRATHS, type WrathKind } from './wrath.ts';

export type BuildingKind =
  | 'squad' | 'forge' | 'academy' | 'catapult' | 'tower' | 'library' | 'drill_yard' | 'infirmary' | 'sigil_forge'
  | 'holy_chapel' | 'ivory_spire' | 'fury_arena' | 'wild_grove' | WrathKind;

export interface SupportBuildingDef {
  kind: Exclude<BuildingKind, 'squad'>;
  name: string;
  desc: string;
  cost: number;
  hp: number;
  faction?: FactionId;
  color: number;
}

const WRATH_COLOR: Record<FactionId, number> = { holy: 0xf2e2a0, ivory: 0x7f8cff, fury: 0xe0562f, wild: 0x4f9a5a };
export const SUPPORT_BUILDINGS: ReadonlyArray<SupportBuildingDef> = [
  { kind: 'forge', name: 'Lò rèn', cost: 180, hp: 700, color: 0x8d6e63,
    desc: 'Cho phép nâng nhà quân: lò rèn cấp 1 mở cấp 2, cấp 2 mở cấp 3. Đội của bạn trong vòng 10 m xuyên 25% chặn đòn mỗi cấp.' },
  { kind: 'academy', name: 'Học viện', cost: 220, hp: 600, color: 0x5c6bc0,
    desc: 'Mỗi sáng cho thêm 1 điểm công nghệ mỗi cấp.' },
  { kind: 'catapult', name: 'Bãi máy bắn đá', cost: 240, hp: 500, color: 0x795548,
    desc: 'Bắn vọng qua tường, sát thương vật lý lan. Tầm 48 m tính từ chỗ đặt.' },
  { kind: 'library', name: 'Thư viện', cost: 140, hp: 500, color: 0x7e57c2,
    desc: 'Mỗi sáng thêm 1 lượt đổi thẻ mỗi cấp.' },
  { kind: 'drill_yard', name: 'Sân tập', cost: 200, hp: 600, color: 0xc0a062,
    desc: 'Đội quân của bạn trong vòng 10 m có thêm 1 lính.' },
  { kind: 'infirmary', name: 'Trạm xá', cost: 140, hp: 500, color: 0xe57373,
    desc: 'Đội quân của bạn trong vòng 10 m bù lính nhanh hơn 20% mỗi cấp.' },
  { kind: 'sigil_forge', name: 'Lò ấn', cost: 200, hp: 600, color: 0x4fb3a5,
    desc: 'Ban ngày chuyển khắc ấn từ đội này sang đội khác, mỗi ngày 1 ấn mỗi cấp.' },
  { kind: 'tower', name: 'Tháp canh', cost: 130, hp: 700, color: 0x9e9e9e,
    desc: 'Gắn lên ụ tường hoặc tháp góc, tự bắn. Tầm 28 m.' },
  { kind: 'holy_chapel', name: 'Nhà thờ', cost: 260, hp: 700, faction: 'holy', color: 0xfff3c4,
    desc: 'Hồi máu liên tục cho quân trong bán kính 18 m.' },
  { kind: 'ivory_spire', name: 'Tháp tinh thể', cost: 260, hp: 600, faction: 'ivory', color: 0x9fa8ff,
    desc: 'Kỹ năng của quân bạn hồi nhanh hơn 10% mỗi cấp.' },
  { kind: 'fury_arena', name: 'Đấu trường', cost: 260, hp: 800, faction: 'fury', color: 0xbf6b4a,
    desc: 'Quân cận chiến của bạn mạnh thêm 10% mỗi cấp.' },
  { kind: 'wild_grove', name: 'Cây Mẹ', cost: 260, hp: 900, faction: 'wild', color: 0x66bb6a,
    desc: 'Quái lọt vào sân bị làm chậm 40% và mất máu dần.' },
  ...(Object.entries(WRATHS) as Array<[FactionId, (typeof WRATHS)[FactionId]]>).map(([faction, w]) => ({
    kind: w.kind, name: w.name, cost: 300, hp: 800, faction, color: WRATH_COLOR[faction],
    desc: `Quái chết ban đêm thì tích nộ. Đầy nộ, bạn chọn một mặt thành và tung phép "${w.spell}". ${w.desc}`,
  })),
];

const byKind = new Map(SUPPORT_BUILDINGS.map(b => [b.kind, b]));
export function supportDef(kind: BuildingKind): SupportBuildingDef | undefined {
  return byKind.get(kind as SupportBuildingDef['kind']);
}

/** Reach of a support building's influence, between house centres. */
export const INFLUENCE_RADIUS = 10;
/** Share of a target's block that squads near a forge ignore, per forge level. */
export const FORGE_SUNDER = 0.25;
export const INFIRMARY_REFILL = -0.2;
export const INFLUENCE_KINDS: ReadonlyArray<BuildingKind> = ['forge', 'drill_yard', 'infirmary'];

export const MAX_BUILDING_LEVEL = 3;
export const SQUAD_BUILDING_HP = 650;

/** Hit points by wall level (index 0 = level 1). */
export const WALL_HP = [1300, 2200, 3600];
export const GATE_HP = [1700, 2800, 4400];
/** Cost to raise one whole side to level 2 and to level 3. */
export const WALL_UPGRADE_COST = [0, 180, 380];
/** Level 3 walls carry spikes: damage dealt back to each melee hit. */
export const WALL_SPIKE_DAMAGE = 8;

export const TOWER_STATS = { dmg: 28, range: 28, interval: 1 };
export const CATAPULT_STATS = { dmg: 90, range: 48, interval: 4, splash: 4.5, minRange: 12 };
export const CHAPEL_STATS = { radius: 18, healPerSecond: 10 };

/** Refund fraction of the gold spent when a building is sold. */
export const SELL_REFUND = 0.6;
