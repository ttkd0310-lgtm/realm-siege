// What attacks each night. Two of the four horde armies come in a match: the main one from
// the first night, the second one a night behind, so no night shows more than two new kinds.
import type { FactionId } from './actor-types.ts';

export type HordeId = 'undead' | 'abyss' | 'plague' | 'savage';
export interface HordeKind { id: string; weight: number }
export interface HordeDef {
  id: HordeId;
  name: string;
  style: string;
  color: number;
  /** In order of appearance: the first is the rank and file, one more joins every night. */
  kinds: HordeKind[];
  bosses: string[];
}

const k = (id: string, weight: number): HordeKind => ({ id, weight });
export const HORDES: Record<HordeId, HordeDef> = {
  undead: { id: 'undead', name: 'Tử linh', style: 'Đông, chết rồi vẫn gây phiền', color: 0xa9b7c6, bosses: ['m_bonedragon', 'm_lichking'],
    kinds: [k('m_skeleton', 1), k('m_archer', 1), k('m_shield', 0.8), k('m_boneknight', 0.8), k('m_pallbearer', 0.45), k('m_banshee', 0.35),
      k('m_wraith', 0.8), k('m_necro', 0.25), k('m_headless', 0.35)] },
  abyss: { id: 'abyss', name: 'Vực sâu', style: 'Ít mà mạnh, phá đội hình và kỹ năng', color: 0xd1432f, bosses: ['m_pitlord', 'm_abyssking'],
    kinds: [k('m_imp', 1), k('m_bomber', 0.6), k('m_gargoyle', 0.7), k('m_leaper', 0.6), k('m_warlock', 0.3), k('m_demon', 0.35), k('m_silencer', 0.25), k('m_twin', 0.5)] },
  plague: { id: 'plague', name: 'Dịch hạch', style: 'Vượt tường, tràn vào nhà trong thành', color: 0x93a83a, bosses: ['m_broodqueen', 'm_sporeking'],
    kinds: [k('m_ghoul', 1), k('m_bloater', 0.6), k('m_zombie', 0.6), k('m_spider', 0.8), k('m_spitter', 0.5), k('m_burrower', 0.35)] },
  savage: { id: 'savage', name: 'Man tộc', style: 'Công thành có tổ chức, có máy móc', color: 0xc79a5a, bosses: ['m_giantking', 'm_hellwyrm'],
    kinds: [k('m_raider', 1), k('m_ladder', 0.3), k('m_priest', 0.35), k('m_ram', 0.15), k('m_ogre', 0.18), k('m_stonethrower', 0.15), k('m_netter', 0.3)] },
};
export const HORDE_IDS = Object.keys(HORDES) as HordeId[];

/** Monsters for a lone player, first night first. Later nights grow in kind more than in number. */
const TOTALS = [30, 50, 74, 100, 120, 155, 190, 225, 270, 310];
/** Share of the horde that is not rank and file. */
const SPECIAL_SHARE = [0, 0.14, 0.18, 0.22, 0.24, 0.27, 0.3, 0.32, 0.36, 0.4];
/** The second army's share of the whole. */
const SECOND_SHARE = [0, 0, 0.2, 0.28, 0.3, 0.35, 0.38, 0.4, 0.42, 0.45];
const SIDES = [1, 1, 2, 2, 2, 3, 3, 4, 4, 4];
const SPAWN_SECONDS = [35, 45, 55, 60, 65, 72, 80, 85, 95, 105];

export const BOSS_NIGHTS: ReadonlyArray<number> = [5, 8, 10];
export const isBossNight = (night: number): boolean => BOSS_NIGHTS.includes(night);

export interface WaveSpec {
  spawnSeconds: number;
  /** Counts for one player; the director scales them. */
  groups: Array<[monsterId: string, count: number]>;
  bosses: string[];
}

function shareOut(total: number, horde: HordeDef, known: number, special: number): Array<[string, number]> {
  const kinds = horde.kinds.slice(0, Math.max(1, known));
  const rare = kinds.slice(1);
  const weight = rare.reduce((s, x) => s + x.weight, 0);
  const specials = rare.length > 0 ? total * special : 0;
  const out: Array<[string, number]> = [[kinds[0].id, total - specials]];
  for (const x of rare) out.push([x.id, Math.max(1, (specials * x.weight) / weight)]);
  return out;
}

export function waveFor(night: number, main: HordeId, second: HordeId): WaveSpec {
  const i = Math.max(0, Math.min(TOTALS.length, night) - 1);
  const a = HORDES[main], b = HORDES[second];
  const total = TOTALS[i];
  const groups = shareOut(total * (1 - SECOND_SHARE[i]), a, night, SPECIAL_SHARE[i]);
  if (SECOND_SHARE[i] > 0) groups.push(...shareOut(total * SECOND_SHARE[i], b, night - 1, SPECIAL_SHARE[i]));
  // Every army keeps its greatest for the last night, so no boss is met twice.
  const bosses = night === 5 ? [a.bosses[0]] : night === 8 ? [b.bosses[0]] : night >= 10 ? [a.bosses.at(-1)!, b.bosses.at(-1)!] : [];
  return { spawnSeconds: SPAWN_SECONDS[i], groups, bosses };
}

// ---- How dangerous every night is, on all difficulties alike ----
// More bodies, each a little tougher and hitting harder: together about twice the force the pay was
// first measured against, and one more strike force a night (strikes.ts). The gold does not grow with it.
const MORE_BODIES = 1.2, TOUGHER = 1.15, HARDER_BLOWS = 1.1;

/** Horde size multiplier for the number of players. */
export function hordeScale(players: number): number {
  return MORE_BODIES * (0.15 + 0.85 * Math.max(1, players));
}

/** Monsters grow tougher every night, faster towards the end when builds multiply. */
const HP_BY_NIGHT = [1, 1.1, 1.25, 1.4, 1.7, 2.05, 2.4, 2.8, 3.3, 4];
// ---- What a team meets that a lone player does not ----
// Four friends in one place beat a horde four times the size, so a team is stretched rather than only
// outnumbered: more walls under attack at once, more strike forces and plots, more elites.
const friends = (players: number): number => Math.max(1, players) - 1;
const forTeam = (table: number[], players: number): number => table[Math.min(table.length - 1, friends(players))];
/** Friends cover for each other, so monsters are a little tougher against a team. The fourth friend adds little: the four sides are all under attack by then. */
export const teamHpScale = (players: number): number => forTeam([1, 1.3, 1.6, 1.7], players);
/** Everybody strikes at the one boss, however many sides there are. */
const teamBossScale = (players: number): number => forTeam([1, 1.7, 2.3, 2.8], players);
/** A team heals and shields each other, so blows land a little harder on it. Bosses included. */
export const teamDmgScale = (players: number): number => 1 + 0.07 * friends(players);
/** Walls attacked in one night. The first night stays on one side for everybody, and a fourth friend is felt once the castle has had time to grow. */
export const frontsFor = (night: number, players: number): number =>
  Math.min(4, SIDES[Math.max(0, Math.min(SIDES.length, night) - 1)] + (night < 2 ? 0 : Math.min(night < 5 ? 1 : 2, Math.floor(Math.max(1, players) / 2))));
/** Strike forces and plots that come on top for a team. */
export const extraTrouble = (night: number, players: number): number => (night > 5 && players >= 2 ? 1 : 0);
export function monsterHpScale(night: number): number {
  return HP_BY_NIGHT[Math.max(0, Math.min(HP_BY_NIGHT.length, night) - 1)];
}
const DMG_BY_NIGHT = [1, 1.05, 1.1, 1.15, 1.2, 1.3, 1.4, 1.5, 1.6, 1.75];
export function monsterDmgScale(night: number): number {
  return DMG_BY_NIGHT[Math.max(0, Math.min(DMG_BY_NIGHT.length, night) - 1)];
}
/** The first boss is drawn by lot, so whichever comes must be about as strong as the others. */
const FIRST_BOSS = { hp: 36000, dmg: 180 };
/** Long enough on their feet to show what they can do. */
const BOSS_STAMINA = 1.7;
export const firstBossScale = (night: number, boss: { hp: number; dmg: number }): { hp: number; dmg: number } =>
  (night === BOSS_NIGHTS[0] ? { hp: Math.min(1, FIRST_BOSS.hp / boss.hp), dmg: Math.min(1, FIRST_BOSS.dmg / boss.dmg) } : { hp: 1, dmg: 1 });
/** Bosses met early are younger. */
export function bossHpScale(night: number, players: number): number {
  return BOSS_STAMINA * (night <= 5 ? 0.45 : night <= 8 ? 0.8 : 1) * teamBossScale(players);
}

/** Gold every player earns from killing the whole horde of a night. */
export const GOLD_PER_NIGHT = [260, 340, 440, 560, 700, 840, 980, 1120, 1280, 1400];
/** Friends share walls, towers and measures, so each of them needs less: the part of the pay that everyone still gets. */
const TEAM_GOLD = [1, 0.86, 0.76, 0.7];
export const teamGold = (players: number): number => TEAM_GOLD[Math.max(0, Math.min(TEAM_GOLD.length, players) - 1)];

// ---- Difficulty: every step keeps the ones before it ----
export const DIFFICULTIES: ReadonlyArray<{ name: string; desc: string }> = [
  { name: 'Tập sự', desc: 'Ban ngày không giới hạn giờ. Quái yếu, nhất là mấy đêm đầu. Thua đêm nào được đánh lại đêm đó với quái yếu hơn, tối đa 3 lần.' },
  { name: 'Dũng sĩ', desc: 'Quái nhiều máu hơn 25% ngay từ đêm đầu. Chỉ được đánh lại 1 đêm.' },
  { name: 'Kỳ cựu', desc: 'Quái nhiều máu hơn 55%. Mỗi đêm từ đêm 3 thêm một tinh anh.' },
  { name: 'Anh hùng', desc: 'Quái nhiều máu gấp 1,8 lần, càng về cuối càng lì. Đêm có trùm cũng có biến cố.' },
  { name: 'Huyền thoại', desc: 'Quái nhiều máu gấp 2,1 lần, đêm cuối gấp ba. Chính điện không tự sửa mỗi sáng.' },
  { name: 'Ác mộng', desc: 'Quái nhiều máu gấp 2,6 lần, đêm cuối hơn gấp bốn, và đánh đau gần gấp đôi.' },
];
/** How often a lost night may be fought again, so that one bad night does not end an evening. */
export const retriesFor = (level: number): number => (level === 0 ? 3 : level === 1 ? 1 : 0);
const LEVEL_HP = [1, 1.25, 1.55, 1.8, 2.1, 2.6], LEVEL_DMG = [1, 1.1, 1.3, 1.45, 1.6, 1.8];
/** The first difficulty is gentle all the way, most of all on the first three nights. It must not catch up with the others late: that made seven empty nights and then a cliff. */
const GENTLE = [0.5, 0.5, 0.52, 0.74, 0.82, 0.82, 0.8, 0.74, 0.74, 0.74];
const gentle = (level: number, night: number): number => (level === 0 ? GENTLE[Math.max(0, Math.min(GENTLE.length, night) - 1)] : 1);
/** On the upper levels the horde outgrows the defenders bit by bit: extra health on the last night, less on those before. */
const LATE_HP = [0, 0, 0, 0.35, 0.45, 0.6];
export const difficultyHp = (level: number, night: number): number => TOUGHER * LEVEL_HP[level] * gentle(level, night) * (1 + (LATE_HP[level] * (Math.min(10, night) - 1)) / 9);
export const difficultyDmg = (level: number, night: number): number => HARDER_BLOWS * LEVEL_DMG[level] * gentle(level, night);
/** Each further try at the same night meets a horde this much weaker. */
export const RETRY_EASE = 0.8;

// ---- Night events ----
export type NightEventId = 'iron' | 'blue_moon' | 'fog' | 'hunt';
export interface NightEventDef { id: NightEventId; name: string; desc: string; advice: string; /** A team made only of this faction never meets it. */ unfairTo?: FactionId }
export const NIGHT_EVENTS: ReadonlyArray<NightEventDef> = [
  { id: 'iron', name: 'Đêm giáp sắt', desc: 'Mọi quái chặn thêm 7 sát thương mỗi đòn.', advice: 'Đòn nhỏ và nhanh mất tác dụng, cần đòn to.' },
  { id: 'blue_moon', name: 'Trăng xanh', desc: 'Mọi quái kháng thêm 35% phép.', advice: 'Dựa vào lính, cung và tháp canh.', unfairTo: 'ivory' },
  { id: 'fog', name: 'Sương mù', desc: 'Tầm đánh của quân trên tường giảm 30%.', advice: 'Xông ra ngoài hoặc đánh sát tường.', unfairTo: 'wild' },
  { id: 'hunt', name: 'Đêm săn', desc: 'Một tinh anh rất mạnh xuất hiện, hạ được thì cả đội thêm một lượt thưởng.', advice: 'Dồn đòn to vào nó.' },
];
export const eventDef = (id: NightEventId): NightEventDef => NIGHT_EVENTS.find(e => e.id === id)!;

// ---- Elites ----
export type EliteTrait = 'plated' | 'warded' | 'stoneskin' | 'splitting' | 'undying' | 'leeching' | 'chieftain' | 'reflecting' | 'blazing' | 'sheltering';
export const ELITE_TRAITS: ReadonlyArray<{ id: EliteTrait; name: string; desc: string }> = [
  { id: 'plated', name: 'Bọc thép', desc: 'Chặn đòn rất nặng' },
  { id: 'warded', name: 'Bùa hộ', desc: 'Kháng phép cao' },
  { id: 'stoneskin', name: 'Da đá', desc: 'Kháng vật lý cao' },
  { id: 'splitting', name: 'Phân thân', desc: 'Chết tách thành hai con nhỏ' },
  { id: 'undying', name: 'Bất diệt', desc: 'Đứng dậy một lần với nửa máu' },
  { id: 'leeching', name: 'Hút máu', desc: 'Đánh trúng thì hồi máu' },
  { id: 'chieftain', name: 'Thủ lĩnh', desc: 'Quái quanh nó đánh nhanh hơn' },
  { id: 'reflecting', name: 'Phản đòn', desc: 'Trả lại một phần sát thương cận chiến' },
  { id: 'blazing', name: 'Bốc hỏa', desc: 'Để lại vệt cháy khi đi' },
  { id: 'sheltering', name: 'Che chở', desc: 'Quái quanh nó nhận ít sát thương hơn' },
];
export const ELITE_HP = 6;
export const elitesFor = (night: number, players: number): number => (night < 3 ? 0 : (night < 6 ? 1 : night < 9 ? 2 : 3) + friends(players));
export const eliteTraitCount = (night: number): number => (night < 6 ? 1 : night < 9 ? 2 : 3);
