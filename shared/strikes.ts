// Strike forces: from the second night on, a few packs of one kind come beside the horde, each
// out to hurt the castle in its own way. They are named by day. A player answers with the right
// squads, which last, or pays for a measure that serves one night only; there is never gold for all.
import { findActor } from './actor-catalog.ts';
import type { ActorDef } from './actor-types.ts';
import type { BuildingView, MatchView } from './protocol.ts';
import { BOSS_NIGHTS, extraTrouble, GOLD_PER_NIGHT } from './wave-table.ts';

export type StrikeId = 'sappers' | 'firebats' | 'moles' | 'shellers' | 'leapers' | 'thieves' | 'ironclads' | 'hushers' | 'zealots'
  | 'fungi' | 'crabs' | 'moths' | 'drakes' | 'mimics';

export interface StrikeDef {
  id: StrikeId;
  name: string;
  /** First night it may come. */
  from: number;
  /** Kinds and how many of each for a lone player on the first and on the last night. */
  units: Array<[monsterId: string, first: number, last: number]>;
  /** What it does to the castle if nobody stops it. */
  harm: string;
  /** Which of the player's own means answer it. */
  answer: string;
  prep: { name: string; desc: string };
  /** Health compared with others of the same kind. */
  tough: number;
}

export const STRIKES: ReadonlyArray<StrikeDef> = [
  { id: 'sappers', tough: 2.1, name: 'Đội cảm tử', from: 2, units: [['m_bomber', 6, 26]],
    harm: 'Lao vào chân tường rồi nổ. Tường vỡ, quân đứng trên đoạn đó bị choáng.', answer: 'Đội cung nỏ hoặc tháp canh hạ chúng trước khi tới tường',
    prep: { name: 'Cọc gỗ ngoài thành', desc: 'Hai phần ba số quỷ ôm bom nổ ngay ở hàng cọc, không tới được tường.' } },
  { id: 'firebats', tough: 2.1, name: 'Dơi lửa', from: 2, units: [['m_firebat', 5, 24]],
    harm: 'Bay qua tường, vào thẳng sân đốt nhà. Nhà sập thì tụt một cấp.', answer: 'Đội cung nỏ hoặc pháp sư',
    prep: { name: 'Lưới bắn chim', desc: 'Dơi lửa qua tường thì vướng lưới, rơi xuống sân và nằm yên 6 giây.' } },
  { id: 'leapers', tough: 2.1, name: 'Toán nhảy tường', from: 2, units: [['m_leaper', 4, 18]],
    harm: 'Nhảy qua tường, giết quân bắn xa từ sau lưng.', answer: 'Đội cận chiến giữ trong thành',
    prep: { name: 'Dầu sôi', desc: 'Kẻ nào vượt tường mất 60% máu và bị chậm.' } },
  { id: 'thieves', tough: 2.1, name: 'Băng cướp vàng', from: 3, units: [['m_thief', 4, 14]],
    harm: 'Vượt tường, vơ vàng của bạn rồi chạy. Hạ được trước khi nó thoát thì lấy lại đủ.', answer: 'Đội cận chiến giữ trong thành',
    prep: { name: 'Hầm vàng', desc: 'Đêm nay không ai lấy được vàng của cả thành.' } },
  { id: 'ironclads', tough: 2.1, name: 'Đoàn giáp sắt', from: 3, units: [['m_shield', 6, 30], ['m_ram', 1, 4]],
    harm: 'Xe húc che cho lính khiên đi tới phá cổng. Đòn nhỏ gần như không ăn thua.', answer: 'Pháp sư hoặc máy bắn đá',
    prep: { name: 'Bình axit', desc: 'Quái tới gần tường mất hết chặn đòn và phép che chở.' } },
  { id: 'moles', tough: 2.1, name: 'Sâu đào hầm', from: 4, units: [['m_burrower', 3, 14]],
    harm: 'Chui lên ngay cạnh nhà rồi phá nhà từ bên trong.', answer: 'Đội cận chiến giữ trong thành',
    prep: { name: 'Trống nghe đất', desc: 'Sâu chui lên thì bị choáng 6 giây và mất 40% máu.' } },
  { id: 'zealots', tough: 2.1, name: 'Đoàn tế thần', from: 4, units: [['m_ogre', 1, 6], ['m_priest', 3, 12]],
    harm: 'Quỷ khổng lồ đập tường, thầy tế đứng sau hồi máu liên tục.', answer: 'Pháp sư hoặc máy bắn đá',
    prep: { name: 'Treo thưởng', desc: 'Thầy tế và quỷ khổng lồ của đoàn này nhận gấp đôi sát thương.' } },
  { id: 'shellers', tough: 2.1, name: 'Dàn máy bắn đá', from: 5, units: [['m_stonethrower', 2, 8]],
    harm: 'Đứng ngoài tầm cung, ném đá qua tường vào nhà.', answer: 'Máy bắn đá, hoặc đội cận chiến cho xông ra',
    prep: { name: 'Đạn phản pháo', desc: 'Cứ 6 giây thành bắn trả một máy, mất nửa máu mỗi phát.' } },
  { id: 'hushers', tough: 2.1, name: 'Kẻ câm lặng', from: 6, units: [['m_silencer', 3, 9], ['m_banshee', 2, 8]],
    harm: 'Khóa chiêu của quân đứng gần và làm chiêu hồi chậm hẳn.', answer: 'Máy bắn đá hoặc tháp canh, vì chúng không cần chiêu',
    prep: { name: 'Chuông đồng', desc: 'Đêm nay quân ta không bị khóa chiêu và không bị làm chậm hồi chiêu.' } },
  { id: 'fungi', tough: 1.8, name: 'Vườn nấm độc', from: 3, units: [['m_spore', 3, 11]],
    harm: 'Cắm rễ ngoài tường. Quân đứng gần đánh yếu đi 45%, và cứ 11 giây mỗi cây mọc thêm một nấm con.', answer: 'Pháp sư, hoặc đội cận chiến cho xông ra',
    prep: { name: 'Vôi bột', desc: 'Nấm không làm yếu được quân và không mọc nấm con.' } },
  { id: 'drakes', tough: 1.8, name: 'Bầy rồng đói', from: 3, units: [['m_drake', 2, 7]],
    harm: 'Ăn xác quái chết quanh nó. Ăn đủ 3 xác thì lớn một bậc, đủ ba bậc thì mọc cánh bay vào đốt nhà.', answer: 'Đội cung nỏ hoặc máy bắn đá',
    prep: { name: 'Đốt xác', desc: 'Không còn xác để ăn, rồng không lớn được.' } },
  { id: 'crabs', tough: 1.8, name: 'Cua thạch anh', from: 4, units: [['m_crab', 3, 12]],
    harm: 'Bám chân tường, cứ 6 giây lôi một quân trên tường xuống giữa bầy quái.', answer: 'Tháp canh hoặc pháp sư',
    prep: { name: 'Mỡ trơn', desc: 'Cua trượt chân, không lôi được ai khỏi tường.' } },
  { id: 'moths', tough: 1.8, name: 'Ngài sương đêm', from: 5, units: [['m_moth', 3, 10]],
    harm: 'Bay vào đậu cạnh nhà. Sau 4 giây mỗi con đẻ 4 ngài con, rồi bay sang nhà khác đẻ thêm lần nữa.', answer: 'Đội cung nỏ, hoặc đội cận chiến giữ trong thành',
    prep: { name: 'Khói hun', desc: 'Ngài đậu xuống là choáng 6 giây và không đẻ được.' } },
  { id: 'mimics', tough: 1.8, name: 'Rương quỷ', from: 5, units: [['m_mimic', 1, 4]],
    harm: 'Quân bắn xa thấy vàng thì chỉ bắn vào rương, bỏ mặc bầy quái. Đập vỡ thì cả thành nhặt được vàng.', answer: 'Tháp canh, hoặc đội cận chiến cho xông ra',
    prep: { name: 'Kỷ luật thép', desc: 'Quân ta không bị rương dụ, vẫn bắn con gần nhất.' } },
];
const byId = new Map(STRIKES.map(s => [s.id, s]));
export const strikeDef = (id: StrikeId): StrikeDef => byId.get(id)!;
export const isStrikeId = (id: unknown): id is StrikeId => typeof id === 'string' && byId.has(id as StrikeId);

const MAX_STRIKES = 4;
/** How many strike forces come: more than gold can answer. A boss leaves less room for them. */
export function strikesFor(night: number, difficulty: number, players = 1): number {
  if (night < 2) return 0;
  const base = night < 4 ? 2 : night < 8 ? 3 : 4;
  return Math.max(1, Math.min(night < 6 ? MAX_STRIKES - 1 : MAX_STRIKES, base + (difficulty >= 3 && night >= 4 ? 1 : 0)) - (BOSS_NIGHTS.includes(night) ? 1 : 0)) + extraTrouble(night, players);
}

/** Head count for a lone player. */
export function strikeUnits(id: StrikeId, night: number): Array<[monsterId: string, count: number]> {
  const share = Math.max(0, Math.min(1, (night - 2) / 8));
  return strikeDef(id).units.map(([unit, first, last]): [string, number] => [unit, first + (last - first) * share]);
}

/** About a fifth of what one player earned the night before: one measure hurts, three cost most of a new squad level. */
const PREP_SHARE = 0.2;
/** One player pays, everybody is covered; with friends there is more to cover. */
export function prepCost(night: number, players: number): number {
  const earned = GOLD_PER_NIGHT[Math.max(0, Math.min(GOLD_PER_NIGHT.length, night - 1) - 1)] ?? 0;
  return Math.round((earned * PREP_SHARE * (0.5 + 0.5 * Math.max(1, players))) / 10) * 10;
}

export type Means = 'shooters' | 'casters' | 'yard' | 'towers' | 'catapults';
/** Who hurts a strike force in full. Everybody else, heroes aside, does only this share of the damage. */
export const POOR_MATCH = 0.35;
export const ANSWERS: Record<StrikeId, readonly Means[]> = {
  sappers: ['shooters', 'towers'], firebats: ['shooters', 'casters'], leapers: ['yard'], thieves: ['yard'], moles: ['yard'],
  ironclads: ['casters', 'catapults'], zealots: ['casters', 'catapults'], shellers: ['catapults', 'yard'], hushers: ['catapults', 'towers'],
  fungi: ['casters', 'yard'], drakes: ['shooters', 'catapults'], crabs: ['towers', 'casters'], moths: ['shooters', 'yard'], mimics: ['towers', 'yard'],
};
/** How a unit fights, as far as strike forces care; beasts and summons count like squads. */
export const meansOf = (u: ActorDef): Means => (u.range <= 6 ? 'yard' : u.dtype === 'magic' ? 'casters' : 'shooters');
/** The share of its damage a unit, tower or catapult does to a member of a strike force. */
export const matchUp = (id: StrikeId, means: Means): number => (ANSWERS[id].includes(means) ? 1 : POOR_MATCH);
const meansOfHouse = (b: BuildingView): Means | null => {
  const unit = b.unit ? findActor(b.unit) : undefined;
  return unit ? meansOf(unit) : b.kind === 'tower' ? 'towers' : b.kind === 'catapult' ? 'catapults' : null;
};

export interface StrikeGuard { have: number; need: number; /** Houses that count, by id. */ who: number[] }
/** How well the castle can answer with what it has: house levels that fit, against what the night asks for. */
export function strikeGuard(id: StrikeId, view: Pick<MatchView, 'buildings' | 'night' | 'players'>): StrikeGuard {
  const fit = view.buildings.filter(b => {
    const means = meansOfHouse(b);
    return means !== null && ANSWERS[id].includes(means);
  });
  return { have: fit.reduce((sum, b) => sum + b.level, 0), need: Math.ceil((1 + view.night * 0.5) * (0.5 + 0.5 * view.players.length)), who: fit.map(b => b.id) };
}
