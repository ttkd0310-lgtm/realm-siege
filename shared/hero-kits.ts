// Each hero's own kit, played like a hero of a MOBA: a passive, three skills on Q, W and E that
// are ranked up with the points of every level and evolve once, and the ultimate of the chosen
// path on R. Pure data and rules, shared with the panels.
import { skill, type FactionId, type Flight, type Rush, type SkillDef, type SkillOp } from './actor-types.ts';
import { HERO_PATHS } from './hero-paths.ts';
import { ally, hit, mend, on, strikes, zone } from './job-schools.ts';
import { scaleSkill } from './sigil-catalog.ts';

export const HERO_SLOTS = 4;
/** The ultimate sits in the last slot. */
export const ULTIMATE = 3;
export const SKILL_MAX_RANK = 5;
/** Hero level needed for each rank of the ultimate. */
export const ULTIMATE_LEVELS = [6, 11, 16];
export const EVOLVE_RANK = 3;
export const HERO_ENERGY = 100;
export const ENERGY_PER_SECOND = 5;
export const ENERGY_PER_STRIKE = 5;
/** Movement speed left while a skill is being drawn. */
export const GATHER_SPEED = 0.55;

const RANK_POWER = 0.3, RANK_COOLDOWN = 0.05;
const ULTIMATE_POWER = [0.6, 0.85, 1.15];
const ULTIMATE_ENERGY = 40;

type Change = Omit<Partial<SkillDef>, 'flight' | 'rush'> & { flight?: Partial<Flight>; rush?: Partial<Rush>; /** Put after the skill's own ops. */ add?: SkillOp[] };
export interface Evolution { name: string; desc: string; change: Change }
export interface HeroSkill { base: SkillDef; evolutions: [Evolution, Evolution, Evolution] }
export interface HeroKit { passive: { name: string; desc: string; art: string }; skills: [HeroSkill, HeroSkill, HeroSkill] }

const self = (status: 'guard' | 'haste' | 'invuln', seconds: number, power = 1): SkillOp => ({ op: 'status', to: 'self', status, seconds, power });
const evo = (name: string, desc: string, change: Change): Evolution => ({ name, desc, change });
/** A skill always cast by hand; `art` names its own picture. */
function own(art: string, name: string, desc: string, cooldown: number, energy: number, fx: string, radius: number, ops: SkillOp[], extra: Partial<SkillDef>, ...evolutions: HeroSkill['evolutions']): HeroSkill {
  const base = skill(name, cooldown, 'manual', fx, radius, ops, { desc });
  return { base: { ...base, art: `hero-${art}`, energy, range: extra.flight?.length ?? extra.rush?.length ?? 0, ...extra }, evolutions };
}

export const HERO_KITS: Record<FactionId, HeroKit> = {
  holy: {
    passive: { name: 'Thánh ấn', desc: 'Cứ 3 đòn thường, thánh quang nổ quanh mục tiêu và hồi máu cho tướng', art: 'hero-holy-p' },
    skills: [
      own('holy-q', 'Trảm thánh', 'Chém một vòng cung trước mặt. Mạnh gấp rưỡi lên quái đang choáng', 4.5, 16, 'slash', 6.5, [hit(185, 'phys')],
        { arc: 130, center: 'self', combo: { on: ['stun'], mult: 1.5 } },
        evo('Sóng kiếm', 'Nhát chém bay thẳng 18 m, xuyên mọi quái trên đường', { arc: undefined, center: 'target', range: 18, ops: [], flight: { speed: 30, length: 18, width: 2.5, amount: 160, dtype: 'magic', pierce: true } }),
        evo('Vòng kiếm', 'Chém trọn một vòng quanh mình và rộng hơn', { arc: 360, radius: 7.5 }),
        evo('Phán xét', 'Mạnh gấp 2,5 lên quái đang choáng, chậm, yếu hay bị ép đánh', { combo: { on: ['stun', 'slow', 'weak', 'taunt'], mult: 2.5 } })),
      own('holy-w', 'Khiên thánh', 'Trong 4 giây tướng giảm 50% sát thương, quân quanh mình giảm 30% và được hồi máu', 14, 28, 'shield', 10, [self('guard', 4, 0.5), ally('guard', 4, 0.3), mend(130)],
        { center: 'self' },
        evo('Khiên nổ', 'Hết 2,5 giây, khiên nổ tung quanh tướng', { add: [strikes(1, 340, 0, 'magic', 2.5)] }),
        evo('Khiêu chiến', 'Ép mọi quái quanh mình quay sang đánh tướng 4 giây', { add: [on('taunt', 4)] }),
        evo('Thần hộ', 'Cả tướng và quân quanh mình không thể bị thương trong 1,2 giây đầu', { add: [ally('invuln', 1.2)] })),
      own('holy-e', 'Xung phong', 'Lao tới theo hướng ngắm, húc mọi quái trên đường và làm choáng ở điểm cuối', 10, 22, 'groundSlam', 4, [on('stun', 1.2)],
        { rush: { speed: 32, length: 12, width: 2.4, amount: 110, dtype: 'phys' } },
        evo('Húc văng', 'Điểm cuối nổ mạnh và hất văng quái', { add: [hit(140, 'phys'), { op: 'push', distance: 8 }] }),
        evo('Đất thánh', 'Để lại vùng đất thánh 5 giây: đốt quái, hồi máu quân ta', { add: [zone(5, 45, { heal: 35 })] }),
        evo('Cắm cờ', 'Quân quanh điểm cuối đánh nhanh và vững hơn trong 6 giây', { radius: 8, add: [ally('haste', 6, 0.3), ally('guard', 6, 0.25)] })),
    ],
  },
  ivory: {
    passive: { name: 'Tích phép', desc: 'Sau mỗi chiêu, đòn thường kế tiếp nổ lan với 2,5 lần sát thương', art: 'hero-ivory-p' },
    skills: [
      own('ivory-q', 'Cầu phép', 'Bắn cầu phép bay thẳng, nổ ở con quái đầu tiên. Đập vỡ quái đang đóng băng, trói hay chậm: mạnh hơn 60%', 4, 15, 'fireImpact', 3.2, [hit(130)],
        { flight: { speed: 34, length: 26, width: 1.4, amount: 50, dtype: 'magic' }, combo: { on: ['stun', 'root', 'slow'], mult: 1.6 } },
        evo('Tam cầu', 'Bắn ba quả xòe ra, mỗi quả yếu hơn một chút', { ops: [hit(95)], flight: { count: 3, fan: 26 } }),
        evo('Cầu xuyên', 'Không nổ nữa mà to ra và xuyên qua tất cả, bay xa 34 m', { ops: [], range: 34, flight: { length: 34, width: 2.2, amount: 190, pierce: true } }),
        evo('Cầu hút', 'Hút quái quanh đó lại rồi nổ thêm lần nữa', { radius: 4.5, ops: [{ op: 'pull' }, hit(130), strikes(1, 130, 0, 'magic', 0.6)] })),
      own('ivory-w', 'Ngục băng', 'Đóng băng quái trong vùng 1,4 giây rồi làm chậm. Bắn Cầu phép vào để đập vỡ', 13, 28, 'frostNova', 5, [hit(90), on('stun', 1.4), on('slow', 4, 0.4)],
        { range: 26 },
        evo('Bão tuyết', 'Bão tuyết ở lại 6 giây, tiếp tục cắt và làm chậm', { add: [zone(6, 55, { status: 'slow', power: 0.6 })] }),
        evo('Thiên thạch', 'Một thiên thạch rơi xuống đám quái đang đóng băng', { add: [strikes(1, 480, 0, 'magic', 0.9)] }),
        evo('Đại hàn', 'Vùng rộng hơn một nửa và đóng băng lâu hơn', { radius: 7.5, ops: [hit(90), on('stun', 2.2), on('slow', 5, 0.5)] })),
      own('ivory-e', 'Dịch chuyển', 'Biến tới chỗ ngắm, sét nổ quanh chỗ hiện ra', 12, 24, 'lightningStrike', 4.5, [hit(120)],
        { rush: { speed: 90, length: 13, width: 0, amount: 0, dtype: 'magic', safe: true }, careful: true },
        evo('Tia chớp', 'Hóa thành tia sét, đánh mọi quái trên đường đi', { rush: { width: 2.6, amount: 190 } }),
        evo('Khiên phép', 'Hiện ra cùng khiên giảm 60% sát thương trong 3 giây', { add: [self('guard', 3, 0.6)] }),
        evo('Bẫy băng', 'Quái quanh chỗ hiện ra bị giữ chân 2 giây', { radius: 6, add: [on('root', 2)] })),
    ],
  },
  fury: {
    passive: { name: 'Cuồng nộ', desc: 'Mỗi đòn thường tăng 7% tốc độ đánh, dồn được 8 lần. Mất khi 4 giây không đánh', art: 'hero-fury-p' },
    skills: [
      own('fury-q', 'Rìu bay', 'Ném rìu xuyên qua quái rồi quay về, trúng cả lượt đi lẫn lượt về', 5, 16, 'slash', 2, [],
        { flight: { speed: 26, length: 17, width: 2, amount: 115, dtype: 'phys', pierce: true, back: true } },
        evo('Song rìu', 'Ném hai rìu tách ra hai bên', { flight: { count: 2, fan: 24 } }),
        evo('Rìu lửa', 'Con quái đầu tiên bùng cháy, lửa lan ra xung quanh', { fx: 'fireExplosion', radius: 4.5, add: [hit(80, 'phys'), on('dot', 4, 45)] }),
        evo('Rìu nặng', 'Rìu to, không quay về, mạnh gấp đôi và làm choáng ở cú chạm đầu', { radius: 3.5, flight: { back: false, width: 3, amount: 270 }, add: [on('stun', 0.8)] })),
      own('fury-w', 'Chiến hống', 'Gầm lên: quân ta đánh nhanh hơn 40%, quái quanh mình yếu đi', 15, 28, 'warCry', 10, [ally('haste', 6, 0.4), on('weak', 5, 0.25), self('guard', 4, 0.3)],
        { center: 'self' },
        evo('Gầm vỡ trận', 'Tiếng gầm gây sát thương và làm choáng', { add: [hit(180, 'phys'), on('stun', 1.5)] }),
        evo('Khát máu', 'Hồi máu và tướng đánh nhanh gần gấp đôi', { add: [mend(200), self('haste', 6, 0.85)] }),
        evo('Thách đấu', 'Ép quái đánh mình, đổi lại giảm 60% sát thương nhận vào', { add: [on('taunt', 4), self('guard', 4, 0.6)] })),
      own('fury-e', 'Nhảy bổ', 'Nhảy tới chỗ ngắm, bổ rìu xuống đất và làm chậm quái', 10, 24, 'groundSlam', 5.5, [hit(230, 'phys'), on('slow', 3, 0.5)],
        { rush: { speed: 34, length: 14, width: 0, amount: 0, dtype: 'phys', safe: true } },
        evo('Địa chấn', 'Rộng hơn nhiều và làm choáng 1 giây', { radius: 8, add: [on('stun', 1)] }),
        evo('Nhảy liên hồi', 'Hồi chiêu và tốn sức chỉ còn một nửa, đòn yếu hơn', { cooldown: 5, energy: 12, ops: [hit(160, 'phys'), on('slow', 2, 0.4)] }),
        evo('Vũng máu', 'Để lại vũng máu 5 giây bào mòn quái', { add: [zone(5, 75, { dtype: 'phys' })] })),
    ],
  },
  wild: {
    passive: { name: 'Mắt diều hâu', desc: 'Cứ đòn thường thứ ba vào cùng một con mồi thì gây thêm 2 lần sát thương', art: 'hero-wild-p' },
    skills: [
      own('wild-q', 'Tên xuyên', 'Giữ nút chiêu để giương cung, thả ra để bắn xuyên mọi quái trên đường. Giương đủ 1 giây thì mạnh gấp 2,4', 5, 16, 'heavyShot', 2, [],
        { flight: { speed: 55, length: 32, width: 1.2, amount: 120, dtype: 'phys', pierce: true }, gather: { seconds: 1, power: 2.4 } },
        evo('Chùm tên', 'Bắn năm mũi xòe ra', { flight: { count: 5, fan: 40, amount: 80 } }),
        evo('Tên nổ', 'Mũi tên nổ rộng ở con quái đầu tiên', { fx: 'fireExplosion', radius: 5, ops: [hit(190, 'phys')], flight: { pierce: false } }),
        evo('Tên truy sát', 'Mạnh gấp đôi lên quái đang bị trói, chậm hay phơi điểm yếu', { combo: { on: ['root', 'slow', 'vuln', 'stun'], mult: 2 } })),
      own('wild-w', 'Bẫy gai', 'Đặt bãi gai 8 giây, giữ chân và cào xước quái bước vào', 13, 26, 'roots', 4.5, [zone(8, 32, { dtype: 'phys', status: 'root', power: 1 })],
        { range: 24 },
        evo('Bẫy nổ', 'Sau 1,5 giây bãi gai nổ tung', { add: [strikes(1, 360, 0, 'phys', 1.5)] }),
        evo('Rừng gai', 'Bãi gai rộng gần gấp đôi, làm chậm quái trong 10 giây', { radius: 8, ops: [on('root', 1.5), zone(10, 32, { dtype: 'phys', status: 'slow', power: 0.5 })] }),
        evo('Gai độc', 'Quái dính bẫy nhận thêm 30% sát thương và yếu đi', { add: [on('vuln', 6, 0.3), on('weak', 6, 0.25)] })),
      own('wild-e', 'Lộn né', 'Lộn một vòng tránh mọi đòn, rồi bắn nhanh hơn 60% trong 4 giây', 8, 20, 'tornado', 4, [self('haste', 4, 0.6)],
        { rush: { speed: 34, length: 9, width: 0, amount: 0, dtype: 'phys', safe: true }, careful: true },
        evo('Lốc lá', 'Lá sắc cuốn quanh chỗ dừng, gây sát thương và làm chậm', { radius: 5.5, add: [hit(170, 'phys'), on('slow', 3, 0.4)] }),
        evo('Tàng hình', 'Không thể bị thương thêm 1,5 giây', { add: [self('invuln', 1.5)] }),
        evo('Rải chông', 'Để lại bãi chông 5 giây làm chậm quái đuổi theo', { add: [zone(5, 45, { dtype: 'phys', status: 'slow', power: 0.5 })] })),
    ],
  },
};

export interface KitState { ranks: ReadonlyArray<number>; evolutions: ReadonlyArray<number>; path: number }

export const maxRank = (slot: number): number => (slot === ULTIMATE ? ULTIMATE_LEVELS.length : SKILL_MAX_RANK);
/** Hero level that opens this rank of a slot. */
export const levelFor = (slot: number, rank: number): number => (slot === ULTIMATE ? ULTIMATE_LEVELS[rank - 1] : rank * 2 - 1);

/** Why a skill cannot be ranked up now, or null. */
export function learnProblem(slot: number, kit: KitState, level: number, points: number): string | null {
  const rank = (kit.ranks[slot] ?? 0) + 1;
  if (points <= 0) return 'Tướng chưa có điểm kỹ năng.';
  if (rank > maxRank(slot)) return 'Chiêu đã đạt bậc cao nhất.';
  if (level < levelFor(slot, rank)) return `Cần tướng cấp ${levelFor(slot, rank)}.`;
  if (slot === ULTIMATE && kit.path < 0) return 'Hãy chọn con đường của tướng để học chiêu cuối.';
  return null;
}
export const canEvolve = (slot: number, kit: KitState): boolean => slot < ULTIMATE && (kit.ranks[slot] ?? 0) >= EVOLVE_RANK && (kit.evolutions[slot] ?? -1) < 0;

function evolve(def: SkillDef, change: Change): SkillDef {
  const { add, flight, rush, ...rest } = change;
  const next: SkillDef = { ...def, ...rest, ops: [...(rest.ops ?? def.ops), ...(add ?? [])] };
  if (flight) next.flight = { ...(def.flight as Flight), ...flight };
  if (rush) next.rush = { ...(def.rush as Rush), ...rush };
  return next;
}

/** The skill in a slot as this hero has built it, or null while there is none; `rank` looks ahead. */
export function heroSkill(faction: FactionId, slot: number, kit: KitState, rank = kit.ranks[slot] ?? 0): SkillDef | null {
  const at = Math.max(1, rank);
  if (slot === ULTIMATE) {
    const def = HERO_PATHS[faction][kit.path]?.ultimate;
    return def ? { ...scaleSkill(def, ULTIMATE_POWER[at - 1]), energy: ULTIMATE_ENERGY } : null;
  }
  const own = HERO_KITS[faction].skills[slot];
  if (!own) return null;
  const change = own.evolutions[kit.evolutions[slot] ?? -1]?.change;
  const def = change ? evolve(own.base, change) : own.base;
  return { ...scaleSkill(def, 1 + RANK_POWER * (at - 1)), cooldown: def.cooldown * (1 - RANK_COOLDOWN * (at - 1)) };
}
