// A match grows through five ages, one every two nights survived, for the whole castle at once.
export interface AgeDef {
  name: string;
  look: string;
  /** Squad houses per player, beasts not counted. */
  squads: number;
  /** Buildings must fit between the keep and this distance from the castle centre lines. */
  yard: number;
}

export const AGES: ReadonlyArray<AgeDef> = [
  { name: 'Tiền đồn', look: 'Rào gỗ, lều vải, đống lửa', squads: 2, yard: 17 },
  { name: 'Làng có rào', look: 'Nhà gỗ và tháp canh', squads: 3, yard: 20 },
  { name: 'Thành đá', look: 'Tường đá và cờ phe', squads: 4, yard: 23 },
  { name: 'Pháo đài', look: 'Tháp cao và đuốc', squads: 5, yard: 26 },
  { name: 'Thánh địa', look: 'Thành phát sáng theo phe', squads: 6, yard: 28 },
];

export const ageOf = (night: number): number => Math.max(0, Math.min(AGES.length - 1, Math.floor((night - 1) / 2)));

/** The first night on which a beast egg can be bought. */
export const BEAST_NIGHT = 5;

/** A beast hatches small, is grown after two nights survived and turns mythic after two more. */
export const BEAST_STAGES: ReadonlyArray<{ name: string; bonus: number; scale: number }> = [
  { name: 'Mới nở', bonus: -0.5, scale: 0.55 },
  { name: 'Trưởng thành', bonus: 0, scale: 1 },
  { name: 'Thần thoại', bonus: 0.7, scale: 1.4 },
];
export const beastStage = (nights: number): number => Math.max(0, Math.min(2, Math.floor(nights / 2)));

/** One byte per entity on the wire: house level in the low half, job tier / beast stage / elite traits in the high half. */
export const packRank = (level: number, rank: number): number => (level & 15) | ((rank & 15) << 4);
export const rankLevel = (byte: number): number => byte & 15;
export const rankOf = (byte: number): number => byte >> 4;

/** How much bigger a unit is drawn for its level and rank. */
export function rankScale(cls: string, byte: number): number {
  const level = 1 + (rankLevel(byte) - 1) * 0.1, rank = rankOf(byte);
  if (cls === 'giant') return level * (BEAST_STAGES[rank]?.scale ?? 1);
  if (cls === 'monster') return rank > 0 ? 1.45 : 1;
  return level * (1 + rank * 0.06);
}
