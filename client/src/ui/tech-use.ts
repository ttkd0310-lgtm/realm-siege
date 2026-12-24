// Says whether a tech node would help with what the player owns right now, in words that name their own squads and houses.
import { findActor, standsOnWall } from '../../../shared/actor-catalog.ts';
import type { ActorClass } from '../../../shared/actor-types.ts';
import { BEAST_NIGHT } from '../../../shared/ages.ts';
import { INFLUENCE_KINDS, supportDef } from '../../../shared/building-catalog.ts';
import type { BuildingView } from '../../../shared/protocol.ts';
import { sigilDef } from '../../../shared/sigil-catalog.ts';
import { isBaseJob, slotSkill } from '../../../shared/squad-build.ts';
import { DOCTRINE_TIER, TECH_NODES, techSum, type TechNode, type TechStat } from '../../../shared/tech-catalog.ts';
import { buildingName } from './ui-context.ts';

/** What each branch is for; every faction keeps the same order. */
export const BRANCH_USES: ReadonlyArray<{ name: string; use: string }> = [
  { name: 'Đội quân', use: 'Nghề mới, ấn mới cho lính' }, { name: 'Công trình', use: 'Nhà hỗ trợ và tháp mạnh hơn' },
  { name: 'Tường thành', use: 'Giữ tường, quân trên tường' }, { name: 'Thánh thú', use: 'Thú lớn đánh cùng bạn' },
];

/** The new things a node brings, each explained, for those who meet the names for the first time. */
export const techGives = (node: TechNode): Array<{ name: string; what: string }> => [
  ...node.sigils.map(id => ({ name: `Ấn ${sigilDef(id).name}`, what: `${sigilDef(id).gain}. Đổi lại: ${sigilDef(id).loss.toLowerCase()}` })),
  ...node.unlocks.flatMap(id => { const a = findActor(id); return a ? [{ name: a.name, what: a.skill ? `${a.skill.name}: ${a.skill.desc}` : a.desc }] : []; }),
];

export interface TechUse { ready: boolean; text: string }

type Target = 'tower' | 'catapult' | 'support' | 'town' | 'wall' | 'wallTop' | 'outside' | 'beast';
const TARGETS: Partial<Record<TechStat, Target>> = {
  towerDmg: 'tower', towerBurst: 'tower', ballista: 'tower', catapultFire: 'catapult', influence: 'support', influenceStack: 'support', salvage: 'town', nightMove: 'town',
  wallHp: 'wall', wallBlast: 'wall', wallReflect: 'wall', moat: 'wall', moatDmg: 'wall', wallCover: 'wallTop', bulwark: 'wallTop', range: 'wallTop', longshot: 'wallTop',
  sortieDmg: 'outside', beastWide: 'beast', beastEcho: 'beast', beastRebirth: 'beast', soleBeast: 'beast',
};
const CLASS_WORDS: Partial<Record<ActorClass, string>> = { melee: 'cận chiến', ranged: 'bắn xa', mage: 'pháp sư' };

const listed = (all: BuildingView[]): string => [...new Set(all.map(buildingName))].join(', ');
const helps = (all: BuildingView[], missing: string): TechUse => (all.length > 0 ? { ready: true, text: `Có ích ngay cho: ${listed(all)}.` } : { ready: false, text: missing });

export function techUse(node: TechNode, mine: BuildingView[], night: number, learned: Iterable<string> = []): TechUse {
  const from = BEAST_NIGHT - techSum(learned, 'eggEarly');
  const unit = (b: BuildingView) => (b.unit ? findActor(b.unit) : undefined);
  const squads = mine.filter(b => b.build), beasts = mine.filter(b => unit(b)?.cls === 'giant');
  const opened = node.unlocks.map(id => findActor(id)).filter(a => a !== undefined);
  if (opened.some(a => a.cls === 'giant')) return night >= from ? { ready: true, text: 'Nuôi được ngay ở mục Thánh thú.' } : { ready: false, text: `Thánh thú nuôi được từ ngày ${from}, học trước để kịp.` };
  if (opened.length > 0) {
    const classes = new Set(opened.map(a => a.cls)), fits = squads.filter(b => classes.has(unit(b)!.cls));
    return helps(fits, `Cần có đội ${[...classes].map(c => CLASS_WORDS[c] ?? '').filter(Boolean).join(' hoặc ')} để theo nghề này.`);
  }
  if (node.unlocks.length > 0) return { ready: true, text: 'Học xong thì dựng được ở mục Công trình.' };
  if (node.sigils.length > 0) return helps(squads, 'Cần có ít nhất một đội quân để gắn ấn.');
  // The first modifier is what the node is for; a doctrine's price comes after it.
  const gain = node.mods[0], stat = gain?.stat;
  if (!stat) return helps(squads, 'Cần có ít nhất một đội quân.');
  if (stat === 'eggEarly') return night >= BEAST_NIGHT ? { ready: false, text: `Đã sang ngày ${BEAST_NIGHT} nên ô này chỉ còn để mở ô kế tiếp.` } : { ready: true, text: `Nuôi được thánh thú từ ngày ${BEAST_NIGHT - 1}.` };
  if (stat === 'giantCap') return beasts.length > 0 ? { ready: true, text: `Bạn đang có ${beasts.length} thánh thú, nuôi thêm được ${gain.value} con.` } : { ready: false, text: 'Có ích khi bạn đã nuôi hết chỗ thánh thú.' };
  if (stat === 'squadCap') return { ready: true, text: 'Có thêm chỗ dựng đội ngay.' };
  if (stat === 'interest') return { ready: true, text: 'Tính từ sáng mai, trên số vàng bạn chưa tiêu.' };
  if (stat === 'tempo') return helps(squads.filter(b => b.build!.slots.length > 1), 'Cần có đội biết từ 2 chiêu: nâng nhà lên cấp 2 rồi chọn thẻ "Chiêu mới".');
  if (stat === 'reaction') return helps(new Set(squads.map(b => b.unit)).size > 1 ? squads : [], 'Cần có ít nhất hai đội khác nghề.');
  if (stat === 'evoTwice') return helps(squads.filter(b => b.build!.slots.some(s => s.evo !== undefined)), 'Cần có đội đã lên nghề cao cấp bằng rương.');
  if (stat === 'freeSchool') return helps(squads.filter(b => !isBaseJob(unit(b)!)), 'Cần có đội đã chọn nghề.');
  if (stat === 'healPower') {
    return helps(mine.filter(b => b.kind === 'holy_chapel' || (b.build ? b.build.slots.map(slotSkill) : [unit(b)?.skill]).some(s => s?.ops.some(op => op.op === 'heal' || (op.op === 'zone' && (op.heal ?? 0) > 0)))), 'Cần có đội hoặc nhà biết hồi máu.');
  }
  // The faction of mages words this one for the troops on the wall.
  const goal = stat === 'lastStand' && node.branch === 2 ? 'wallTop' : TARGETS[stat];
  if (goal === 'town') return { ready: true, text: 'Áp dụng cho mọi nhà của bạn từ lúc này.' };
  if (goal === 'wall') return { ready: true, text: 'Có ích ngay cho cả bốn mặt tường.' };
  if (goal === 'tower' || goal === 'catapult') return helps(mine.filter(b => b.kind === goal), `Cần dựng ${supportDef(goal)?.name ?? goal} trước.`);
  if (goal === 'support') return helps(mine.filter(b => INFLUENCE_KINDS.includes(b.kind)), `Cần dựng ${INFLUENCE_KINDS.map(k => supportDef(k)?.name).join(' hoặc ')} trước.`);
  if (goal === 'wallTop') return helps(squads.filter(b => standsOnWall(unit(b)!)), 'Cần có đội đứng trên tường: đội bắn xa hoặc pháp sư.');
  if (goal === 'outside') return helps(squads.filter(b => !standsOnWall(unit(b)!)), 'Cần có đội cận chiến để cho xông ra ngoài.');
  if (goal === 'beast' || gain.cls === 'giant') return helps(beasts, 'Cần nuôi thánh thú trước.');
  return gain.cls ? helps(squads.filter(b => unit(b)!.cls === gain.cls), `Cần có đội ${CLASS_WORDS[gain.cls] ?? ''}.`) : helps(squads, 'Cần có ít nhất một đội quân.');
}

/** The nodes that become learnable after this one. */
export const techNext = (node: TechNode): TechNode[] =>
  TECH_NODES.filter(n => n.faction === node.faction && n.branch === node.branch && n.tier === node.tier + 1);

/** The nodes this one closes for the rest of the match. */
export const techCloses = (node: TechNode): TechNode[] =>
  TECH_NODES.filter(n => n.id === node.rival || (node.tier === DOCTRINE_TIER && n.tier === DOCTRINE_TIER && n.faction === node.faction && n.id !== node.id));
