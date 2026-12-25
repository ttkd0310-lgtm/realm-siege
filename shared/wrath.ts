// "Phép nộ": one house per faction stores the rage of every monster slain at night. Once full, its
// player lets it loose over the ground before one side of the castle. Not to be mixed up with the
// hero's own ultimate (R), which costs energy and reaches as far as the hero does.
// The server deals the harm and the client draws the show from the same functions here.
import type { FactionId } from './actor-types.ts';
import type { BuildingKind } from './building-catalog.ts';
import { CASTLE_HALF, type Side } from './game-constants.ts';

export type WrathKind = 'holy_tomb' | 'ivory_orrery' | 'fury_idol' | 'wild_circle';
export interface WrathDef { kind: WrathKind; name: string; spell: string; desc: string }

const ALL = 'Quái thường ngoài mặt đó chết sạch.';
export const WRATHS: Readonly<Record<FactionId, WrathDef>> = {
  holy: { kind: 'holy_tomb', name: 'Lăng Tiên Vương', spell: 'Quân đoàn Tiên Vương', desc: `Vua đời trước dẫn cả quân đoàn ma tràn ra. ${ALL}` },
  ivory: { kind: 'ivory_orrery', name: 'Đài Thiên Văn', spell: 'Trời sao sụp đổ', desc: `Kéo cả bầu trời sao rơi xuống đầu quái. ${ALL}` },
  fury: { kind: 'fury_idol', name: 'Bệ Thần Chiến Tranh', spell: 'Thần chiến giáng thế', desc: `Thần khổng lồ vung rìu ba nhát, trái, giữa rồi phải. ${ALL}` },
  wild: { kind: 'wild_circle', name: 'Vòng Đá Cổ', spell: 'Rừng xanh nổi giận', desc: `Cả khu rừng trồi lên giẫm qua bãi chiến. ${ALL}` },
};
export const isWrathHouse = (kind: BuildingKind): boolean => Object.values(WRATHS).some(w => w.kind === kind);

export const WRATH_MAX = 100;
/** How much of the store one whole night's horde fills for a lone player. */
export const WRATH_PER_NIGHT = 1.2;
/** Friends face a bigger horde with more of these houses, so each house fills slower. */
export const wrathShare = (players: number): number => WRATH_PER_NIGHT / (0.5 + 0.5 * Math.max(1, players));

/** Share of their health that elites and strike forces lose, and bosses, by level of the house. */
export const WRATH_TOUGH = [0.5, 0.65, 0.8];
export const WRATH_BOSS = [0.1, 0.14, 0.18];

/** Seconds between the press and the first harm. */
export const WIND_UP = 1.5;
/** Seconds the wave takes to run out to its full depth. */
export const SWEEP = 3;
/** Metres outside the wall that it reaches. */
export const DEPTH = 45;
/** Half its width along the wall: a little past both corners. */
export const HALF_WIDTH = CASTLE_HALF + 5;
/** The war god strikes three thirds of the side, one after the other. */
export const FURY_BLOWS: ReadonlyArray<number> = [1.5, 2.5, 3.5];
const BLOW_LASTS = 0.3;
export const WRATH_SECONDS = WIND_UP + SWEEP + 0.5;

/** How far outside the wall the wave stands, so many seconds after the press. */
export const frontAt = (t: number): number => (t < WIND_UP ? 0 : DEPTH * Math.min(1, (t - WIND_UP) / SWEEP));

/** The third of a side a point lies in, 0 left to 2 right, as seen from the castle looking out. */
export function thirdOf(side: Side, tangent: number): number {
  const right = side < 2 ? tangent : -tangent;
  return Math.max(0, Math.min(2, Math.floor(((right + HALF_WIDTH) / (2 * HALF_WIDTH)) * 3)));
}

/** All spells cover the same strip. The compass counts targets in it before the cast. */
export const inWrathArea = (out: number, tangent: number): boolean =>
  out >= -1 && out <= DEPTH && Math.abs(tangent) <= HALF_WIDTH;

/** Whether the spell reaches a point `out` metres outside the wall and `tangent` along it at that moment. */
export function wrathReaches(faction: FactionId, side: Side, t: number, out: number, tangent: number): boolean {
  if (t < WIND_UP || !inWrathArea(out, tangent)) return false;
  if (faction !== 'fury') return out <= frontAt(t);
  const blow = FURY_BLOWS[thirdOf(side, tangent)];
  return t >= blow && t < blow + BLOW_LASTS;
}
