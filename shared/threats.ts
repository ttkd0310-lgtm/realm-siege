// What each monster kind does to the defenders and what stops it, in words and as data, and
// whether a player already owns such an answer. A new kind needs one line in THREATS.
import { findActor } from './actor-catalog.ts';
import type { ActorDef, SkillDef } from './actor-types.ts';
import type { BuildingView, MatchView } from './protocol.ts';
import { jobName, readySlots } from './squad-build.ts';
import type { StrikeId } from './strikes.ts';

export type HarmId =
  | 'blast' | 'breach' | 'siege' | 'acid' | 'fly' | 'burn' | 'climb' | 'steal' | 'dig' | 'snipe' | 'hush' | 'support' | 'armor' | 'charge' | 'swarm'
  | 'weaken' | 'grab' | 'brood' | 'grow' | 'lure';
/** `urgent` kinds do their harm within seconds of arriving, so they are marked on the field too. */
export const HARMS: Record<HarmId, { name: string; color: number; urgent: boolean }> = {
  blast: { name: 'Nổ tường', color: 0xff6a1f, urgent: true },
  breach: { name: 'Phá cổng, tường', color: 0xe5533d, urgent: true },
  siege: { name: 'Bắn tường từ xa', color: 0xe08a3a, urgent: true },
  acid: { name: 'Ăn mòn tường', color: 0x9be33a, urgent: true },
  fly: { name: 'Bay qua tường', color: 0x7fd0ff, urgent: true },
  burn: { name: 'Đốt nhà', color: 0xff8a2a, urgent: true },
  steal: { name: 'Trộm vàng', color: 0xffc93a, urgent: true },
  climb: { name: 'Vượt tường', color: 0xff9ad0, urgent: true },
  dig: { name: 'Chui lên trong sân', color: 0xc98a4a, urgent: true },
  snipe: { name: 'Đánh quân trên tường', color: 0xffd84a, urgent: true },
  hush: { name: 'Khoá chiêu', color: 0xb78bff, urgent: true },
  support: { name: 'Giúp quái khác', color: 0x5fe08a, urgent: true },
  weaken: { name: 'Làm yếu quân', color: 0xa77bff, urgent: true },
  grab: { name: 'Lôi quân khỏi tường', color: 0x4fc6e8, urgent: true },
  brood: { name: 'Đẻ trong sân', color: 0x8f86ff, urgent: true },
  grow: { name: 'Càng để càng lớn', color: 0xa6cf4a, urgent: true },
  lure: { name: 'Dụ quân bắn', color: 0xf0b04a, urgent: true },
  armor: { name: 'Khó bị thương', color: 0xaeb9c9, urgent: false },
  charge: { name: 'Lao vào quân ngoài thành', color: 0xff8a5a, urgent: false },
  swarm: { name: 'Đi theo bầy', color: 0xd8d0c0, urgent: false },
};

/** The harm each strike of a night stands for. */
export const STRIKE_HARM: Record<StrikeId, HarmId> = {
  sappers: 'blast', firebats: 'burn', moles: 'dig', shellers: 'siege', leapers: 'climb', thieves: 'steal', ironclads: 'breach', hushers: 'hush', zealots: 'support',
  fungi: 'weaken', crabs: 'grab', moths: 'brood', drakes: 'grow', mimics: 'lure',
};

export type AnswerId = 'ranged' | 'magic' | 'heavy' | 'area' | 'control' | 'inside' | 'sortie' | 'tower' | 'catapult' | 'hero' | 'beast' | 'wall';
/** What the answer is called, and how a player gets it. */
export const ANSWERS: Record<AnswerId, { name: string; get: string }> = {
  ranged: { name: 'Bắn từ xa', get: 'dựng đội bắn xa hoặc đội phép' },
  magic: { name: 'Sát thương phép', get: 'dựng đội phép' },
  heavy: { name: 'Đòn to', get: 'dựng Bãi máy bắn đá hoặc chọn nghề có đòn từ 30 sát thương' },
  area: { name: 'Chiêu vùng rộng', get: 'chọn thẻ Lan rộng, hoặc dựng Bãi máy bắn đá' },
  control: { name: 'Làm chậm, choáng, đẩy lùi', get: 'chọn nghề hoặc chiêu có làm chậm, choáng' },
  inside: { name: 'Đội cận chiến giữ sân', get: 'dựng đội cận chiến và để nó giữ cổng' },
  sortie: { name: 'Cho quân xông ra', get: 'dựng đội cận chiến rồi bấm Xông ra' },
  tower: { name: 'Tháp canh', get: 'đặt Tháp canh lên tường' },
  catapult: { name: 'Bãi máy bắn đá', get: 'dựng Bãi máy bắn đá' },
  hero: { name: 'Tướng', get: 'chờ tướng hồi sinh' },
  beast: { name: 'Thánh thú', get: 'ấp một Thánh thú' },
  wall: { name: 'Nâng tường', get: 'nâng tường mặt sắp bị đánh lên cấp 2' },
};

export interface Threat {
  harm: HarmId;
  /** What it does, in one sentence. */
  how: string;
  /** Best first. */
  answers: AnswerId[];
}
const t = (harm: HarmId, how: string, ...answers: AnswerId[]): Threat => ({ harm, how, answers });

export const THREATS: Readonly<Record<string, Threat>> = {
  // ---- Tử linh ----
  m_skeleton: t('swarm', 'Không kháng gì, chỉ đông.', 'area', 'inside'),
  m_archer: t('charge', 'Bắn quân ở ngoài thành, không có ai thì bắn tường.', 'ranged', 'tower'),
  m_shield: t('armor', 'Khiên chặn 14 sát thương mỗi đòn, đòn nhỏ gần như vô hại.', 'heavy', 'hero'),
  m_boneknight: t('armor', 'Kháng 60% sát thương vật lý.', 'magic'),
  m_pallbearer: t('support', 'Chết thì quan tài bung ra 6 bộ xương.', 'area', 'ranged'),
  m_banshee: t('hush', 'Thét lên làm chiêu của quân hồi chậm 4 giây.', 'magic', 'tower'),
  m_wraith: t('armor', 'Kháng 80% sát thương vật lý, chạy nhanh.', 'magic'),
  m_necro: t('support', 'Cứ 12 giây gọi thêm 4 bộ xương.', 'ranged', 'hero'),
  m_headless: t('charge', 'Phi ngựa vào quân, làm choáng cả đám.', 'control', 'heavy'),
  // ---- Chỉ đi theo mũi đánh ----
  m_firebat: t('burn', 'Bay thẳng vào sân đốt nhà, không để ý tới quân.', 'ranged', 'inside', 'tower'),
  m_thief: t('steal', 'Vượt tường, lấy vàng rồi chạy ra. Hạ được thì lấy lại.', 'inside', 'control', 'ranged'),
  m_spore: t('weaken', 'Cắm rễ ngoài tường, quân đứng gần đánh yếu đi 45%, mọc thêm nấm con.', 'magic', 'sortie', 'hero'),
  m_crab: t('grab', 'Bám chân tường, cứ 6 giây lôi một quân trên tường xuống đất.', 'tower', 'magic', 'hero'),
  m_moth: t('brood', 'Đậu cạnh nhà, 4 giây sau đẻ 4 ngài con.', 'ranged', 'inside', 'hero'),
  m_drake: t('grow', 'Ăn 3 xác quái thì lớn một bậc, đủ ba bậc thì mọc cánh.', 'ranged', 'catapult', 'hero'),
  m_drake2: t('grow', 'Đã lớn một bậc, còn ăn tiếp.', 'ranged', 'catapult', 'hero'),
  m_drake3: t('grow', 'Thêm một lần ăn no là mọc cánh.', 'ranged', 'catapult', 'hero'),
  m_drake4: t('burn', 'Đã mọc cánh, bay vào sân đốt nhà.', 'ranged', 'catapult', 'hero'),
  m_mimic: t('lure', 'Quân bắn xa chỉ bắn vào nó. Vỡ thì rơi vàng cho cả thành.', 'tower', 'sortie', 'hero'),
  // ---- Toán thợ của các âm mưu ----
  m_foreman: t('breach', 'Dựng tháp cho cả bầy trèo qua tường Bắc.', 'sortie', 'hero', 'ranged'),
  m_lampspore: t('weaken', 'Gieo ổ nấm, khói độc phủ tường Bắc.', 'sortie', 'hero', 'magic'),
  m_spikecrab: t('breach', 'Đắp đập rồi xả lũ cuốn bay cổng Đông.', 'sortie', 'hero', 'heavy'),
  m_hexer: t('weaken', 'Bỏ độc vào suối, quân cả thành mất máu dần.', 'sortie', 'hero', 'ranged'),
  m_gunner: t('siege', 'Kéo pháo lên đồi Nam bắn vào nhà.', 'sortie', 'hero', 'catapult'),
  m_drummer: t('support', 'Gõ trống trên đồi Nam, cả bầy hăng lên.', 'sortie', 'hero', 'catapult'),
  m_rockgiant: t('breach', 'Làm đá lở, thủng hai đoạn tường Tây.', 'sortie', 'hero', 'magic'),
  m_broodspider: t('climb', 'Dệt tổ nở ra nhện trèo tường Tây.', 'sortie', 'hero', 'area'),
  // ---- Vực sâu ----
  m_imp: t('swarm', 'Không kháng gì, chỉ đông.', 'area', 'inside'),
  m_bomber: t('blast', 'Chạy rất nhanh rồi tự nổ, mất một mảng máu tường.', 'ranged', 'control', 'wall'),
  m_gargoyle: t('fly', 'Bay qua tường, đánh cung thủ và pháp sư.', 'ranged', 'tower'),
  m_leaper: t('climb', 'Nhảy qua tường, đánh quân trên tường từ phía sau.', 'inside', 'control'),
  m_warlock: t('support', 'Bùa cho quái quanh mình nhanh hơn và lì hơn. Kháng 60% phép.', 'ranged', 'hero'),
  m_demon: t('armor', 'Kháng cả hai loại đòn 30%, chặn 6 mỗi đòn.', 'heavy', 'beast'),
  m_silencer: t('hush', 'Quân đứng gần nó không tung được chiêu.', 'tower', 'ranged'),
  m_twin: t('armor', 'Đi cặp: một con chết thì con kia nổi điên.', 'area', 'heavy'),
  // ---- Dịch hạch ----
  m_ghoul: t('swarm', 'Chạy nhanh, máu ít, đi theo bầy.', 'area', 'inside'),
  m_bloater: t('acid', 'Chết ở đâu để lại axit ở đó, ăn mòn tường 6 giây.', 'ranged', 'sortie'),
  m_zombie: t('armor', 'Rất nhiều máu, kháng 30% phép.', 'heavy', 'area'),
  m_spider: t('climb', 'Trèo tường, cắn được quân trên tường.', 'inside', 'control'),
  m_spitter: t('siege', 'Đứng xa phun axit, đau gấp 2,5 lần vào tường.', 'ranged', 'catapult', 'sortie'),
  m_burrower: t('dig', 'Chui lên giữa sân, bỏ qua tường. Đất rung trước 3 giây.', 'inside', 'hero'),
  // ---- Man tộc ----
  m_raider: t('swarm', 'Không kháng gì, đi theo hàng.', 'area', 'inside'),
  m_ladder: t('climb', 'Dựng thang cho cả bầy trèo vào trong 30 giây.', 'ranged', 'sortie', 'inside'),
  m_priest: t('support', 'Hồi máu cho quái quanh mình, cứ 8 giây một lần.', 'ranged', 'hero'),
  m_ram: t('breach', 'Đập cổng, đau gấp 5 lần. Che tên cho quái đi sau.', 'magic', 'sortie', 'heavy'),
  m_ogre: t('breach', 'Đập tường đau gấp 4 lần, chặn 8 mỗi đòn.', 'heavy', 'hero', 'wall'),
  m_stonethrower: t('siege', 'Bắn đá từ ngoài tầm cung.', 'sortie', 'hero', 'beast'),
  m_netter: t('snipe', 'Phóng lao tới quân trên tường, quăng lưới giữ chân tướng và thú.', 'ranged', 'tower'),
};

const MANY = 30;
const WIDE = 4.5;
const HOLDS = new Set(['stun', 'slow', 'root']);

export interface Answered {
  id: AnswerId;
  /** Who gives it, or null when nobody does. */
  by: string | null;
  /** It belongs to a friend. */
  friend: boolean;
}

const skillsOf = (b: BuildingView, unit: ActorDef): SkillDef[] => (b.build ? readySlots(b.build).map(s => s.def) : unit.skill ? [unit.skill] : []);
const hurts = (s: SkillDef): boolean => s.ops.some(o => o.op === 'damage' || o.op === 'strikes' || o.op === 'zone');
const holds = (s: SkillDef): boolean => s.ops.some(o => o.op === 'push' || ((o.op === 'status' || o.op === 'zone') && !!o.status && HOLDS.has(o.status)));

function squadGives(id: AnswerId, b: BuildingView, unit: ActorDef): boolean {
  switch (id) {
    case 'ranged': return unit.range > 6;
    case 'magic': return unit.dtype === 'magic' && unit.dmg > 0;
    case 'heavy': return unit.dmg >= MANY;
    case 'area': return unit.splash >= 2 || skillsOf(b, unit).some(s => s.radius >= WIDE && hurts(s));
    case 'control': return skillsOf(b, unit).some(holds);
    case 'inside': return unit.cls === 'melee' && b.stance !== 'sortie';
    case 'sortie': return unit.cls === 'melee';
    case 'beast': return unit.cls === 'giant';
    default: return false;
  }
}

/** Who among one player's own things gives this answer. */
function providerOf(id: AnswerId, view: MatchView, playerId: number): string | null {
  const me = view.players[playerId];
  if (id === 'hero') return me?.heroAlive ? findActor(`${me.faction}_hero`)?.name ?? 'Tướng' : null;
  for (const b of view.buildings) {
    if (b.owner !== playerId) continue;
    const unit = b.unit ? findActor(b.unit) : undefined;
    if (unit) { if (squadGives(id, b, unit)) return b.build ? jobName(unit, b.build) : unit.name; continue; }
    if (b.kind === 'catapult' && (id === 'catapult' || id === 'heavy' || id === 'area')) return ANSWERS.catapult.name;
    if (b.kind === 'tower' && id === 'tower') return ANSWERS.tower.name;
  }
  return null;
}

/** Whether a player, or failing that a friend, can already give this answer. */
export function answerReady(id: AnswerId, view: MatchView, playerId: number): Answered {
  if (id === 'wall') {
    const strong = view.attackSides.length > 0 && view.attackSides.every(s => view.wallLevel[s] >= 2);
    return { id, by: strong ? 'Tường cấp 2 trở lên' : null, friend: false };
  }
  const own = providerOf(id, view, playerId);
  if (own) return { id, by: own, friend: false };
  for (const p of view.players) {
    const by = p.id === playerId ? null : providerOf(id, view, p.id);
    if (by) return { id, by: `${by} của ${p.name}`, friend: true };
  }
  return { id, by: null, friend: false };
}

export interface ThreatRow { def: ActorDef; count: number; threat: Threat; answers: Answered[]; ready: boolean }

/** Tonight's kinds that ask for something special; those without an answer come first, then the costliest. */
export function threatsTonight(view: MatchView, playerId: number): ThreatRow[] {
  const rows: ThreatRow[] = [];
  for (const [id, count] of view.forecast.kinds) {
    const def = findActor(id), threat = THREATS[id];
    if (!def || !threat || threat.harm === 'swarm') continue;
    const answers = threat.answers.map(a => answerReady(a, view, playerId));
    rows.push({ def, count, threat, answers, ready: answers.some(a => a.by !== null) });
  }
  return rows.sort((a, b) => Number(a.ready) - Number(b.ready) || b.def.gold * b.count - a.def.gold * a.count);
}
