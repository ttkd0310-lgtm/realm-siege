// What waits for a decision of the player, most useful first, each with the place where it is decided.
// It names the problem and the facts, never the answer. A pure reading of the match view.
import { ACTORS, findActor } from './actor-catalog.ts';
import { AGES, ageOf, BEAST_NIGHT } from './ages.ts';
import { MAX_BUILDING_LEVEL, SUPPORT_BUILDINGS, supportDef, WALL_UPGRADE_COST, type BuildingKind } from './building-catalog.ts';
import { beastCap, SIDE_NAMES, type Side } from './game-constants.ts';
import { TOWER_SLOTS } from './castle-layout.ts';
import { elementRoom, HERO_ELEMENTS } from './hero-elements.ts';
import { HERO_MAX_RANK, HERO_TRAITS } from './hero-growth.ts';
import { canEvolve, learnProblem, levelFor, ULTIMATE } from './hero-kits.ts';
import { frontOf, placed, placeWorth } from './house-place.ts';
import { placementProblem, snapRect, YARD_HALF } from './placement-rules.ts';
import type { BuildingView, Command, MatchView } from './protocol.ts';
import { baseJobsOf, isBaseJob, readyBranches, schoolsFor, squadRules } from './squad-build.ts';
import { isUnlocked, TECH_NODES, techBarred, techHint, techPrerequisiteMet, techSum, unlockNodeOf } from './tech-catalog.ts';
import type { ActorDef } from './actor-types.ts';
import { ANSWERS, meansOf, prepCost, strikeDef, strikeGuard } from './strikes.ts';
import { plotDef, trapCost } from './plots.ts';
import { scoutCost, type ScoutWhat } from './scouting.ts';
import { raiseCost } from './upgrade-facts.ts';
import { WRATHS } from './wrath.ts';

/** Where a decision is made. */
export type AdvicePlace =
  | { panel: 'build'; tab: 'squad' | 'beast' | 'house' | 'wall' }
  /** One house opens its own panel; of several the player picks one. */
  | { panel: 'houses'; ids: number[] }
  /** `card`: the line to open at once, 'strike:<id>' or 'plot:<side>'. */
  | { panel: 'forecast'; card?: string }
  | { panel: 'tech' | 'hero' | 'cards' | 'chest' | 'wrath' | 'plots' };

export interface Advice {
  id: string;
  icon: string;
  title: string;
  why: string;
  place: AdvicePlace;
}
/** `bot`: what a player made of code does about it, for the tests and the balance runs. The game itself never sends it. */
export interface BotAdvice extends Advice { bot?: Command }

/** For the panel: every open question once, and no answers. */
export function nextSteps(view: MatchView, playerId: number): Advice[] {
  const said = new Set<string>();
  return collect(view, playerId, false).filter(s => !said.has(s.title) && said.add(s.title)).map(({ id, icon, title, why, place }) => ({ id, icon, title, why, place }));
}
export const botSteps = (view: MatchView, playerId: number): BotAdvice[] => collect(view, playerId, true);

const TOWERS_WORTH = 6;
const CATAPULTS_WORTH = 2;
/** Squads at level 2 that hold the wall while a player saves for the first beast. */
const SOLID_SQUADS = 3;
/** From this difficulty on, the walls under attack must be raised before anyone saves. */
const HARD = 3;

interface Spot { x: number; z: number; rot: 0; worth: number }
/** The free place that does the most for the house and its neighbours tonight; see house-place.ts. */
function freeSpot(view: MatchView, playerId: number, kind: BuildingKind, unit: ActorDef | null, id = -1): Spot | null {
  const yard = AGES[ageOf(view.night)].yard, standing = view.buildings.filter(b => b.slot < 0 && b.id !== id);
  const all = standing.map(placed), own = standing.filter(b => b.owner === playerId).map(placed);
  for (const step of [2, 1]) {
    let best: Spot | null = null;
    for (let z = -YARD_HALF; z <= YARD_HALF; z += step) {
      for (let x = -YARD_HALF; x <= YARD_HALF; x += step) {
        const r = snapRect(kind, unit, x, z, 0);
        if (placementProblem(r, all, yard) !== null) continue;
        const worth = placeWorth({ id, kind, unit, ...r }, own, all, view.attackSides);
        if (!best || worth > best.worth) best = { x: r.x, z: r.z, rot: 0, worth };
      }
    }
    if (best) return best;
  }
  return null;
}
const at = (s: Spot): { x: number; z: number; rot: 0 } => ({ x: s.x, z: s.z, rot: s.rot });
/** A move is only worth a word when the house gains about a whole front by it. */
const MOVE_WORTH = 2.5;

const costToUpgrade = (b: BuildingView): number => (b.level < MAX_BUILDING_LEVEL ? raiseCost(b) : Infinity);

function collect(view: MatchView, playerId: number, forBot: boolean): BotAdvice[] {
  const me = view.players[playerId], out: BotAdvice[] = [];
  if (!me || (view.phase !== 'day' && view.phase !== 'night')) return out;
  const day = view.phase === 'day';
  const mine = view.buildings.filter(b => b.owner === playerId);
  const squads = mine.filter(b => b.unit && findActor(b.unit)?.cls !== 'giant');
  const age = AGES[ageOf(view.night)], owned = new Set(me.tech), purse = `Đang có ${Math.floor(me.gold)} vàng.`;

  // Tonight's force the castle is least ready for, unless its measure is already paid.
  const danger = view.forecast.strikes.filter(s => !view.preps.includes(s.id)).map(s => ({ s, g: strikeGuard(s.id, view) }))
    .filter(x => x.g.have < x.g.need).sort((a, b) => a.g.have / a.g.need - b.g.have / b.g.need)[0]?.s;

  // Code that can already pay for its first beast does not spend that gold on measures for one night.
  const egg0 = forBot && view.night >= BEAST_NIGHT && !mine.some(b => b.unit && findActor(b.unit)?.cls === 'giant') && squads.filter(b => b.level >= 2).length >= SOLID_SQUADS
    ? ACTORS.filter(a => a.cls === 'giant' && a.faction === me.faction && isUnlocked(me.faction, a.id, owned)).reduce((n, a) => Math.min(n, a.cost), Infinity) : Infinity;
  const purseForTonight = me.gold >= egg0 ? me.gold - egg0 : me.gold;
  const known = view.forecast.scouted;
  const preparation = me.visit.freePrep ? 0 : prepCost(view.night, view.players.length);
  if (!day && !me.wrathBlocked && me.wrathMax > 0 && me.wrath >= me.wrathMax) {
    out.push({ id: 'wrath', icon: 'swords', title: 'Nộ đã đầy', why: `${WRATHS[me.faction].spell} chỉ trúng quái còn ở ngoài tường. Để dành sang đêm sau cũng được.`, place: { panel: 'wrath' } });
  }
  // A trap is best sprung with the whole gang on it, and is lost once they are done.
  const ripe = day ? undefined : view.plots.find(p => p.trap && p.there > 0 && (p.there >= p.left || p.progress > 0.6));
  if (ripe) out.push({ id: 'pull', icon: 'swords', title: `${ripe.there} con đang đứng trên bẫy`, why: `Mặt ${SIDE_NAMES[ripe.side]}. Để chúng làm xong thì mất bẫy.`, place: { panel: 'plots' }, bot: { t: 'plot', side: ripe.side, how: 'pull', id: -1 } });
  const scout = (what: ScoutWhat, title: string, why: string, spare: number, card?: string): void => {
    const cost = scoutCost(what, view.night, view.players.length), able = cost + spare <= purseForTonight;
    if (able || !forBot) out.push({ id: `scout-${what}`, icon: 'move', title, why: `${why} Cho tướng đi dò, hoặc trả ${cost} vàng. ${purse}`, place: { panel: 'forecast', card }, bot: { t: 'scout', what } });
  };
  // Knowing the sides comes before anything is built towards one of them.
  if (day && !known && !me.visit.destination) scout('horde', 'Chưa rõ đêm nay đánh mặt nào', 'Đêm xuống mới lộ hướng và loại quái.', 0);
  if (day && known && !me.visit.destination && view.forecast.hidden > 0) scout('strike', `Còn ${view.forecast.hidden} mũi đánh chưa rõ`, 'Mỗi mũi nhắm vào một chỗ yếu khác nhau.', preparation);

  const strange = view.plots.find(p => p.stage === 'trace' && !p.id);
  if (day && !me.visit.destination && strange) {
    const cost = scoutCost('plot', view.night, view.players.length);
    // Code pays for one plot a day; a person can also send the hero.
    if (cost <= purseForTonight && !view.plots.some(p => p.trap) || !forBot) out.push({ id: 'scout-plot', icon: 'move', title: `Dấu vết lạ ngoài mặt ${SIDE_NAMES[strange.side]}`, why: `Đêm nay chúng quay lại làm nốt. Dò tốn ${cost} vàng, tướng ra phá thì mất chuyến đi hôm nay.`,
      place: { panel: 'forecast', card: `plot:${strange.side}` }, bot: { t: 'scout', what: 'plot' } });
  }

  if (day && squads.length < age.squads) {
    const fighters = squads.filter(b => findActor(b.unit!)?.cls === 'melee').length;
    const jobs = baseJobsOf(me.faction), melee = jobs.filter(j => j.cls === 'melee'), back = jobs.filter(j => j.cls !== 'melee');
    // One squad that holds the gate for every one that shoots over it.
    const answers = danger ? jobs.filter(j => j.cost <= me.gold && ANSWERS[danger.id].includes(meansOf(j))) : [];
    const pool = answers.length > 0 ? answers : fighters <= squads.length - fighters && melee.length > 0 ? melee : back;
    const job = pool.filter(j => j.cost <= me.gold).sort((a, b) => squads.filter(s => s.unit === a.id).length - squads.filter(s => s.unit === b.id).length)[0];
    const spot = job && freeSpot(view, playerId, 'squad', job);
    if (job && spot) {
      out.push({ id: 'squad', icon: 'swords', title: `Còn chỗ cho ${age.squads - squads.length} đội`, why: `${purse} Hiện có ${fighters} đội giữ cổng, ${squads.length - fighters} đội trên tường.${danger ? ` Chưa đủ sức chống ${strikeDef(danger.id).name}.` : ''}`,
        place: { panel: 'build', tab: 'squad' }, bot: { t: 'build', kind: 'squad', unit: job.id, ...at(spot) } });
    }
  }
  const kit = { ranks: me.heroSkills, evolutions: me.heroEvolutions, path: me.heroPath };
  if (me.heroPoints > 0) {
    const learnable = [0, 1, 2, ULTIMATE].filter(s => learnProblem(s, kit, me.heroLevel, me.heroPoints) === null)
      .sort((a, b) => (a === ULTIMATE ? -1 : b === ULTIMATE ? 1 : (kit.ranks[a] ?? 0) - (kit.ranks[b] ?? 0)));
    if (learnable.length > 0) out.push({ id: 'learn', icon: 'hero', title: `Tướng còn ${me.heroPoints} điểm chiêu`, why: 'Học chiêu mới hay nâng chiêu cũ, bạn chọn.', place: { panel: 'hero' }, bot: { t: 'learn', slot: learnable[0] } });
  }
  if (me.heroPath < 0 && me.heroLevel >= levelFor(ULTIMATE, 1)) out.push({ id: 'path', icon: 'hero', title: 'Chưa chọn chiêu cuối (R)', why: 'Tướng đã đủ cấp 6. Chọn 1 con đường, không tốn điểm và không đổi lại được.', place: { panel: 'hero' }, bot: { t: 'path', index: 0 } });
  // Choices on the hero's sheet wait for ever and cost nothing, so by day they are worth a word.
  if (day && me.relicOffer.length > 0) out.push({ id: 'relic', icon: 'chest', title: 'Có cổ vật chờ chọn', why: 'Phần thưởng của chúa hang cho tướng.', place: { panel: 'hero' }, bot: { t: 'relic', index: 0 } });
  const evolving = day ? [0, 1, 2].find(s => canEvolve(s, kit)) : undefined;
  if (evolving !== undefined) out.push({ id: 'evolve', icon: 'hero', title: `Chiêu ${'QWE'[evolving]} đã tiến hóa được`, why: 'Có 3 hướng, mỗi hướng đổi hẳn cách đánh.', place: { panel: 'hero' }, bot: { t: 'evolve', slot: evolving, index: 0 } });
  const element = HERO_ELEMENTS.find(e => !me.heroElements.includes(e.id));
  if (day && me.heroElements.length < elementRoom(view.night)) out.push({ id: 'element', icon: 'hero', title: 'Tướng còn chỗ cho 1 nguyên tố', why: 'Mọi chiêu của tướng mang nguyên tố đó đến hết trận.', place: { panel: 'hero' }, bot: element && { t: 'element', element: element.id } });
  if (me.offer.length > 0) out.push({ id: 'cards', icon: 'card', title: `${me.pendingCards} lượt thẻ đang chờ`, why: 'Mỗi thẻ đổi cách đánh của đúng đội ghi trên thẻ.', place: { panel: 'cards' }, bot: { t: 'card', index: 0 } });
  const open = TECH_NODES.filter(n => n.faction === me.faction && !owned.has(n.id) && n.cost <= me.techPoints && techPrerequisiteMet(n, owned) && !techBarred(n, owned));
  const node = open[0], hint = techHint(me.faction, owned, me.techPoints), allEggs = ACTORS.filter(a => a.cls === 'giant' && a.faction === me.faction);
  // Nothing else in the game tells a player that beasts wait behind two cheap nodes.
  const door = allEggs.map(a => unlockNodeOf(me.faction, a.id)).filter(n => n !== undefined).sort((a, b) => a.tier - b.tier)[0];
  const nest = view.night >= BEAST_NIGHT - 1 && !allEggs.some(a => isUnlocked(me.faction, a.id, owned)) ? open.find(n => n.branch === door?.branch && n.tier <= door.tier) : undefined;
  // The same open question for a person, whichever node code would take.
  const pick = nest ?? hint ?? node;
  if (pick) out.push({ id: 'tech', icon: 'tech', title: `Còn ${me.techPoints} điểm công nghệ`, why: `Học được ${open.length} ô.${nest ? ` Chưa mở trứng Thánh thú nào, ấp được từ ngày ${BEAST_NIGHT}.` : ' Mỗi nhánh cho một lối chơi khác.'}`, place: { panel: 'tech' }, bot: { t: 'tech', node: pick.id } });
  const rules = squadRules(me.faction, me.tech);
  const ready = me.chests > 0 ? squads.filter(b => b.build && readyBranches({ id: b.id, unit: findActor(b.unit!)!, level: b.level, build: b.build, rules }).length > 0) : [];
  if (ready.length > 0) out.push({ id: 'chest', icon: 'chest', title: `Có ${me.chests} rương chưa mở`, why: `${ready.length} đội đã đủ điều kiện lên nghề cao cấp.`, place: { panel: 'chest' } });
  if (!day) return out;

  if (me.heroMastery > 0 && HERO_TRAITS.some(t => me.heroRanks[t.id] < HERO_MAX_RANK)) {
    out.push({ id: 'trait', icon: 'hero', title: `Tướng còn ${me.heroMastery} điểm tinh thông`, why: 'Tăng máu, sát thương hay tốc độ.', place: { panel: 'hero' } });
  }

  const students = squads.filter(b => b.build && b.level >= 2 && isBaseJob(findActor(b.unit!)!) && schoolsFor(findActor(b.unit!)!).some(u => isUnlocked(me.faction, u.id, owned)));
  if (students.length > 0) out.push({ id: 'school', icon: 'book', title: students.length > 1 ? `${students.length} đội chưa có nghề` : `Đội ${findActor(students[0].unit!)!.name} chưa có nghề`, why: 'Nhà đã cấp 2. Nghề đầu tiên không tốn vàng.', place: { panel: 'houses', ids: students.map(b => b.id) } });

  // Only squads the player placed can stand on the wrong side: the others move by themselves each morning.
  const lying = view.plots.map(p => p.ambush), strays = known ? mine.filter(b => b.unit && b.pinned && !lying.includes(b.id) && !view.attackSides.includes(b.side)) : [], [stray] = strays;
  if (stray) {
    out.push({ id: 'stray', icon: 'move', title: `${strays.length} đội đang giữ mặt không bị đánh`,
      why: `Đội ${findActor(stray.unit!)!.name} giữ mặt ${SIDE_NAMES[stray.side]}. Đêm nay quái đánh mặt ${view.attackSides.map(x => SIDE_NAMES[x]).join(' và ')}.`, place: { panel: 'houses', ids: strays.map(b => b.id) }, bot: { t: 'assign', id: stray.id, side: -1 } });
  }

  // One settled house may move each day; the one facing a quiet side has the most to gain.
  const idle = known && me.houseMoves > 0 ? mine.find(b => b.unit && !b.loose && !frontOf(b.x, b.z).sides.some(s => view.attackSides.includes(s))) : undefined;
  if (idle) {
    const all = view.buildings.filter(b => b.slot < 0), unit = findActor(idle.unit!)!, spot = freeSpot(view, playerId, 'squad', unit, idle.id);
    if (spot && spot.worth - placeWorth(placed(idle), mine.filter(b => b.slot < 0).map(placed), all.map(placed), view.attackSides) >= MOVE_WORTH) {
      out.push({ id: 'moveHouse', icon: 'move', title: `Nhà ${unit.name} không quay về mặt bị đánh`, why: `Đội mạnh hơn 50% khi giữ đúng mặt của nhà mình. Hôm nay còn dời được ${me.houseMoves} nhà.`,
        place: { panel: 'houses', ids: [idle.id] }, bot: { t: 'move', id: idle.id, ...at(spot) } });
    }
  }

  if (danger) {
    const d = strikeDef(danger.id), { have, need } = strikeGuard(danger.id, view), able = preparation <= purseForTonight && (me.visit.freePrep || squads.length >= 2);
    if (able || !forBot) out.push({ id: 'prep', icon: 'shield', title: `Chưa đủ sức chống ${d.name}`, why: `Mặt ${SIDE_NAMES[danger.side]}: mới có ${have}/${need} cấp nhà khắc nó. Mua món chống riêng đêm nay: ${preparation ? `${preparation} vàng` : 'miễn phí'}.`,
      place: { panel: 'forecast', card: `strike:${d.id}` }, bot: { t: 'prep', id: d.id } });
  }

  const plot = view.plots.find(p => p.stage === 'trace' && p.id && !p.trap && p.ambush < 0), laying = me.visit.freePrep ? 0 : trapCost(view.night, view.players.length);
  if (plot && (!forBot || !view.plots.some(p => p.trap) && laying <= purseForTonight && (me.visit.freePrep || squads.length >= 2))) {
    const d = plotDef(plot.id!);
    out.push({ id: 'trap', icon: 'shield', title: `Chưa ai chặn ${d.name}`, why: `Mặt ${SIDE_NAMES[plot.side]}. ${d.harm}`, place: { panel: 'forecast', card: `plot:${plot.side}` }, bot: { t: 'plot', side: plot.side, how: 'trap', id: -1 } });
  }

  const forge = mine.find(b => b.kind === 'forge');
  const build = (kind: BuildingKind, title = 'Đủ vàng dựng thêm công trình', why = `${purse} Đặt gần nhà nào thì giúp nhà đó.`): void => {
    const def = supportDef(kind)!, spot = me.gold >= def.cost ? freeSpot(view, playerId, kind, null) : null;
    if (spot) out.push({ id: kind, icon: 'keep', title, why, place: { panel: 'build', tab: 'house' }, bot: { t: 'build', kind, ...at(spot) } });
  };
  if (!forge) build('forge', 'Chưa nâng được nhà quân', `Thành chưa có Lò rèn. ${purse}`);
  const rage = WRATHS[me.faction];
  if (forge && view.night >= 3 && squads.length >= SOLID_SQUADS && purseForTonight >= supportDef(rage.kind)!.cost && !mine.some(b => b.kind === rage.kind)) build(rage.kind);
  // A beast is the greatest thing gold can buy, and it needs nights to grow, so it comes before the last upgrades.
  const beasts = mine.filter(b => b.unit && findActor(b.unit)?.cls === 'giant');
  const cap = techSum(owned, 'soleBeast') > 0 ? 1 : beastCap(view.players.length);
  if (view.night >= BEAST_NIGHT && beasts.length < cap) {
    const eggs = allEggs.filter(a => isUnlocked(me.faction, a.id, owned)).sort((a, b) => a.cost - b.cost);
    // Cheap things would eat the gold for ever: the first beast is worth one day of saving.
    if (beasts.length === 0 && eggs.length > 0 && eggs[0].cost > me.gold && squads.filter(b => b.level >= 2).length >= SOLID_SQUADS
      && (view.difficulty < HARD || view.attackSides.every(s => view.wallLevel[s] >= 2))) {
      out.push({ id: 'save', icon: 'egg', title: 'Chưa đủ vàng ấp Thánh thú', why: `Trứng rẻ nhất ${eggs[0].cost} vàng. ${purse}`, place: { panel: 'build', tab: 'beast' } });
      if (forBot) return out;
    }
    const egg = eggs.filter(a => a.cost <= me.gold)
      .sort((a, b) => Number(beasts.some(x => x.unit === a.id)) - Number(beasts.some(x => x.unit === b.id)) || b.cost - a.cost)[0];
    const spot = egg && freeSpot(view, playerId, 'squad', egg);
    if (egg && spot) out.push({ id: 'beast', icon: 'egg', title: 'Đủ vàng ấp trứng Thánh thú', why: `${purse} Thánh thú lớn dần sau mỗi đêm sống sót.`, place: { panel: 'build', tab: 'beast' }, bot: { t: 'build', kind: 'squad', unit: egg.id, ...at(spot) } });
  }
  const raisable = mine.filter(b => (b.kind === 'forge' || b.unit && b.level <= (forge?.level ?? 0)) && costToUpgrade(b) <= me.gold);
  const raise = (id: string, house: number): void => {
    out.push({ id, icon: 'upgrade', title: raisable.length > 1 ? `Đủ vàng nâng 1 trong ${raisable.length} nhà` : 'Đủ vàng nâng 1 nhà', why: `${purse} Nhà quân cấp 2 mở nghề, cấp 3 mở nghề cao cấp.`, place: { panel: 'houses', ids: raisable.map(b => b.id) }, bot: { t: 'upgrade', id: house } });
  };
  const deeper = squads.filter(b => b.level < MAX_BUILDING_LEVEL && b.level <= (forge?.level ?? 0)).sort((a, b) => a.level - b.level || costToUpgrade(a) - costToUpgrade(b))[0];
  if (deeper && costToUpgrade(deeper) <= me.gold) raise('upgrade', deeper.id);
  if (forge && forge.level < 2 && squads.length > 0 && squads.every(b => b.level >= 2) && costToUpgrade(forge) <= me.gold) raise('forge2', forge.id);
  if (view.night >= 2 && view.night <= 6 && !mine.some(b => b.kind === 'academy')) build('academy');
  const landmark = SUPPORT_BUILDINGS.find(d => d.faction === me.faction);
  if (landmark && forge && view.night >= 3 && isUnlocked(me.faction, landmark.kind, owned) && !mine.some(b => b.kind === landmark.kind)) build(landmark.kind);
  if (forge && view.night >= 4 && isUnlocked(me.faction, 'catapult', owned) && mine.filter(b => b.kind === 'catapult').length < CATAPULTS_WORTH) build('catapult');
  const thin = view.attackSides.map(s => s as Side).filter(s => view.wallLevel[s] < 3 && WALL_UPGRADE_COST[view.wallLevel[s]] <= me.gold).sort((a, b) => view.wallLevel[a] - view.wallLevel[b])[0];
  if (thin !== undefined) out.push({ id: 'wall', icon: 'wall', title: `Tường ${SIDE_NAMES[thin]} mới cấp ${view.wallLevel[thin]}`, why: `Đêm nay quái đánh mặt này. Nâng tốn ${WALL_UPGRADE_COST[view.wallLevel[thin]]} vàng. ${purse}`, place: { panel: 'build', tab: 'wall' }, bot: { t: 'wall', side: thin } });
  const towers = view.buildings.filter(b => b.slot >= 0), slot = TOWER_SLOTS.find(s => view.attackSides.includes(s.side) && !towers.some(t => t.slot === s.id));
  if (slot && towers.length < TOWERS_WORTH && me.gold >= supportDef('tower')!.cost) out.push({ id: 'tower', icon: 'bow', title: `Mặt ${SIDE_NAMES[slot.side]} còn ụ tháp trống`, why: `Tháp canh ${supportDef('tower')!.cost} vàng, tự bắn, tầm 28 m. ${purse}`, place: { panel: 'build', tab: 'house' }, bot: { t: 'tower', slot: slot.id } });
  const pet = beasts.filter(b => b.level <= (forge?.level ?? 0) && costToUpgrade(b) <= me.gold).sort((a, b) => a.level - b.level)[0];
  if (pet) raise('petUp', pet.id);
  return out;
}
