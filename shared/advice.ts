// What a player should do next, most useful first. A pure reading of the match view, so the
// panel that shows it and the test that plays by it always agree.
import { ACTORS, findActor } from './actor-catalog.ts';
import { AGES, ageOf, BEAST_NIGHT } from './ages.ts';
import { MAX_BUILDING_LEVEL, SUPPORT_BUILDINGS, supportDef, WALL_UPGRADE_COST, type BuildingKind } from './building-catalog.ts';
import { beastCap, SIDE_NAMES, type Side } from './game-constants.ts';
import { TOWER_SLOTS } from './castle-layout.ts';
import { elementRoom } from './hero-elements.ts';
import { HERO_MAX_RANK, HERO_TRAITS } from './hero-growth.ts';
import { canEvolve, learnProblem, levelFor, ULTIMATE } from './hero-kits.ts';
import { frontOf, placed, placeWorth } from './house-place.ts';
import { placementProblem, snapRect, YARD_HALF } from './placement-rules.ts';
import type { BuildingView, Command, MatchView } from './protocol.ts';
import { baseJobsOf, isBaseJob, readyBranches, schoolsFor, squadRules } from './squad-build.ts';
import { isUnlocked, TECH_NODES, techBarred, techHint, techPrerequisiteMet, techReason, techSum, techTitle, unlockNodeOf } from './tech-catalog.ts';
import type { ActorDef } from './actor-types.ts';
import { ANSWERS, meansOf, prepCost, strikeDef, strikeGuard } from './strikes.ts';
import { scoutCost, type ScoutWhat } from './scouting.ts';
import { raiseCost } from './upgrade-facts.ts';
import { WRATHS } from './wrath.ts';

/** `run` does it at once; `open` leads to the panel where the player has a choice to make. */
export interface Advice {
  id: string;
  icon: string;
  title: string;
  why: string;
  run?: Command;
  open?: 'cards' | 'chest' | 'tech' | 'hero' | 'squad';
  /** The squad to select, for `open: 'squad'`. */
  squad?: number;
}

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

export function nextSteps(view: MatchView, playerId: number): Advice[] {
  const me = view.players[playerId], out: Advice[] = [];
  if (!me || (view.phase !== 'day' && view.phase !== 'night')) return out;
  const day = view.phase === 'day';
  const mine = view.buildings.filter(b => b.owner === playerId);
  const squads = mine.filter(b => b.unit && findActor(b.unit)?.cls !== 'giant');
  const age = AGES[ageOf(view.night)], owned = new Set(me.tech);

  // Tonight's force the castle is least ready for, unless its measure is already paid.
  const danger = view.forecast.strikes.filter(s => !view.preps.includes(s.id)).map(s => ({ s, g: strikeGuard(s.id, view) }))
    .filter(x => x.g.have < x.g.need).sort((a, b) => a.g.have / a.g.need - b.g.have / b.g.need)[0]?.s;

  const known = view.forecast.scouted;
  const preparation = me.visit.freePrep ? 0 : prepCost(view.night, view.players.length);
  if (!day && !me.wrathBlocked && me.wrathMax > 0 && me.wrath >= me.wrathMax) {
    out.push({ id: 'wrath', icon: 'swords', title: `Tung ${WRATHS[me.faction].spell}`, why: 'Nộ đã đầy. Nhấn B rồi chọn mặt đông quái nhất, chúng phải còn ở ngoài tường.' });
  }
  const scout = (what: ScoutWhat, title: string, why: string, spare: number): void => {
    if (scoutCost(what, view.night, view.players.length) + spare <= me.gold) out.push({ id: `scout-${what}`, icon: 'move', title, why, run: { t: 'scout', what } });
  };
  // Knowing the sides comes before anything is built towards one of them.
  if (day && !known && !me.visit.destination) scout('horde', 'Cử trinh sát dò bầy quái', `Tốn ${scoutCost('horde', view.night, view.players.length)} vàng để cả đội biết hướng đánh và loại quái.`, 0);
  if (day && known && !me.visit.destination && view.forecast.hidden > 0) {
    scout('strike', 'Dò một mũi đánh', `Còn ${view.forecast.hidden} mũi chưa rõ. Dò một mũi tốn ${scoutCost('strike', view.night, view.players.length)} vàng.`, preparation);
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
      out.push({ id: 'squad', icon: 'swords', title: `Dựng đội ${job.name}`, why: `Còn chỗ cho ${age.squads - squads.length} đội. ${danger && answers.length > 0 ? `Đội này khắc ${strikeDef(danger.id).name} đêm nay.` : job.cls === 'melee' ? 'Đội này chặn quái ở cổng.' : 'Đội này bắn từ trên tường.'}`,
        run: { t: 'build', kind: 'squad', unit: job.id, ...at(spot) } });
    }
  }
  const kit = { ranks: me.heroSkills, evolutions: me.heroEvolutions, path: me.heroPath };
  if (me.heroPoints > 0) {
    const learnable = [0, 1, 2, ULTIMATE].filter(s => learnProblem(s, kit, me.heroLevel, me.heroPoints) === null)
      .sort((a, b) => (a === ULTIMATE ? -1 : b === ULTIMATE ? 1 : (kit.ranks[a] ?? 0) - (kit.ranks[b] ?? 0)));
    if (learnable.length > 0) out.push({ id: 'learn', icon: 'hero', title: `Nâng chiêu ${'QWER'[learnable[0]]} cho tướng`, why: `Đang có ${me.heroPoints} điểm chiêu chưa dùng.`, run: { t: 'learn', slot: learnable[0] } });
  }
  if (me.heroPath < 0 && me.heroLevel >= levelFor(ULTIMATE, 1)) out.push({ id: 'path', icon: 'hero', title: 'Chọn chiêu cuối (R) cho tướng', why: 'Tướng đã đủ cấp 6. Chọn 1 trong các con đường, không tốn điểm.', open: 'hero' });
  // Choices on the hero's sheet wait for ever and cost nothing, so by day they are worth a word.
  if (day && me.relicOffer.length > 0) out.push({ id: 'relic', icon: 'chest', title: 'Chọn cổ vật cho tướng', why: 'Phần thưởng của chúa hang đang chờ.', open: 'hero' });
  const evolving = day ? [0, 1, 2].find(s => canEvolve(s, kit)) : undefined;
  if (evolving !== undefined) out.push({ id: 'evolve', icon: 'hero', title: `Tiến hóa chiêu ${'QWE'[evolving]} của tướng`, why: 'Chọn 1 trong 3 hướng, chiêu sẽ đổi hẳn cách đánh.', open: 'hero' });
  if (day && me.heroElements.length < elementRoom(view.night)) out.push({ id: 'element', icon: 'hero', title: 'Chọn nguyên tố cho tướng', why: 'Mọi chiêu của tướng mang thêm lửa, băng hay thứ khác bạn chọn.', open: 'hero' });
  if (me.offer.length > 0) out.push({ id: 'cards', icon: 'card', title: 'Chọn thẻ cho đội quân', why: `${me.pendingCards} lượt thẻ đang chờ. Mỗi thẻ cho một đội mạnh lên hẳn.`, open: 'cards' });
  const open = TECH_NODES.filter(n => n.faction === me.faction && !owned.has(n.id) && n.cost <= me.techPoints && techPrerequisiteMet(n, owned) && !techBarred(n, owned));
  const node = open[0], hint = techHint(me.faction, owned, me.techPoints), allEggs = ACTORS.filter(a => a.cls === 'giant' && a.faction === me.faction);
  // Nothing else in the game tells a player that beasts wait behind two cheap nodes.
  const door = allEggs.map(a => unlockNodeOf(me.faction, a.id)).filter(n => n !== undefined).sort((a, b) => a.tier - b.tier)[0];
  const nest = view.night >= BEAST_NIGHT - 1 && !allEggs.some(a => isUnlocked(me.faction, a.id, owned)) ? open.find(n => n.branch === door?.branch && n.tier <= door.tier) : undefined;
  if (nest) out.push({ id: 'nest', icon: 'egg', title: techTitle(nest), why: `${nest === door ? 'Mở' : 'Bước đầu để mở'} trứng Thánh thú, ấp được từ ngày ${BEAST_NIGHT}.`, run: { t: 'tech', node: nest.id } });
  else if (hint) out.push({ id: 'tech', icon: 'tech', title: techTitle(hint), why: techReason(hint), run: { t: 'tech', node: hint.id } });
  else if (node) out.push({ id: 'tech', icon: 'tech', title: 'Chọn hướng công nghệ', why: `Đang có ${me.techPoints} điểm. Mỗi hướng cho đội quân một lối chơi khác.`, open: 'tech' });
  const rules = squadRules(me.faction, me.tech);
  if (me.chests > 0 && squads.some(b => b.build && readyBranches({ id: b.id, unit: findActor(b.unit!)!, level: b.level, build: b.build, rules }).length > 0)) {
    out.push({ id: 'chest', icon: 'chest', title: 'Dùng rương cho đội lên nghề', why: 'Có đội đã đủ điều kiện lên nghề cao cấp.', open: 'chest' });
  }
  if (!day) return out;

  if (me.heroMastery > 0 && HERO_TRAITS.some(t => me.heroRanks[t.id] < HERO_MAX_RANK)) {
    out.push({ id: 'trait', icon: 'hero', title: 'Dùng điểm tinh thông của tướng', why: `Đang có ${me.heroMastery} điểm để tăng máu, sát thương hay tốc độ.`, open: 'hero' });
  }

  const student = squads.find(b => b.build && b.level >= 2 && isBaseJob(findActor(b.unit!)!) && schoolsFor(findActor(b.unit!)!).some(u => isUnlocked(me.faction, u.id, owned)));
  if (student) out.push({ id: 'school', icon: 'book', title: `Chọn nghề cho đội ${findActor(student.unit!)!.name}`, why: 'Nhà đã cấp 2, học nghề không tốn vàng.', open: 'squad', squad: student.id });

  // Only squads the player placed can stand on the wrong side: the others move by themselves each morning.
  const stray = known && mine.find(b => b.unit && b.pinned && !view.attackSides.includes(b.side));
  if (stray) {
    out.push({ id: 'stray', icon: 'move', title: `Đưa đội ${findActor(stray.unit!)!.name} về mặt ${view.attackSides.map(x => SIDE_NAMES[x]).join(' hoặc ')}`,
      why: `Đội đang giữ mặt ${SIDE_NAMES[stray.side]}, đêm nay quái không đánh mặt đó. Bấm để đội tự chọn chỗ.`, run: { t: 'assign', id: stray.id, side: -1 } });
  }

  // One settled house may move each day; the one facing a quiet side has the most to gain.
  const idle = known && me.houseMoves > 0 ? mine.find(b => b.unit && !b.loose && !frontOf(b.x, b.z).sides.some(s => view.attackSides.includes(s))) : undefined;
  if (idle) {
    const all = view.buildings.filter(b => b.slot < 0), unit = findActor(idle.unit!)!, spot = freeSpot(view, playerId, 'squad', unit, idle.id);
    if (spot && spot.worth - placeWorth(placed(idle), mine.filter(b => b.slot < 0).map(placed), all.map(placed), view.attackSides) >= MOVE_WORTH) {
      const sides = frontOf(spot.x, spot.z).sides.map(s => SIDE_NAMES[s]).join(' và ');
      out.push({ id: 'moveHouse', icon: 'move', title: `Dời nhà ${unit.name} sang mặt ${sides}`, why: 'Đêm nay quái đánh mặt đó. Đội đánh mạnh hơn khi giữ đúng mặt của nhà mình. Mỗi ngày dời được 1 nhà cũ.',
        run: { t: 'move', id: idle.id, ...at(spot) } });
    }
  }

  if (day && danger && preparation <= me.gold && (me.visit.freePrep || squads.length >= 2)) {
    const d = strikeDef(danger.id);
    out.push({ id: 'prep', icon: 'shield', title: `Chuẩn bị ${d.prep.name}${me.visit.freePrep ? ' miễn phí' : ''}`, why: `${d.name} đánh mặt ${SIDE_NAMES[danger.side]} đêm nay. ${d.prep.desc}`, run: { t: 'prep', id: d.id } });
  }

  const forge = mine.find(b => b.kind === 'forge');
  const build = (kind: BuildingKind, why: string): void => {
    const def = supportDef(kind)!, spot = me.gold >= def.cost ? freeSpot(view, playerId, kind, null) : null;
    if (spot) out.push({ id: kind, icon: 'keep', title: `Dựng ${def.name}`, why, run: { t: 'build', kind, ...at(spot) } });
  };
  if (!forge) build('forge', 'Có Lò rèn thì mới nâng được nhà quân lên cấp 2.');
  const rage = WRATHS[me.faction];
  if (forge && view.night >= 3 && squads.length >= SOLID_SQUADS && !mine.some(b => b.kind === rage.kind)) build(rage.kind, `Quái chết thì tích nộ, đầy nộ thì tung ${rage.spell} quét sạch một mặt thành.`);
  // A beast is the greatest thing gold can buy, and it needs nights to grow, so it comes before the last upgrades.
  const beasts = mine.filter(b => b.unit && findActor(b.unit)?.cls === 'giant');
  const cap = techSum(owned, 'soleBeast') > 0 ? 1 : beastCap(view.players.length);
  if (view.night >= BEAST_NIGHT && beasts.length < cap) {
    const eggs = allEggs.filter(a => isUnlocked(me.faction, a.id, owned)).sort((a, b) => a.cost - b.cost);
    // Cheap things would eat the gold for ever: the first beast is worth one day of saving.
    if (beasts.length === 0 && eggs.length > 0 && eggs[0].cost > me.gold && squads.filter(b => b.level >= 2).length >= SOLID_SQUADS
      && (view.difficulty < HARD || view.attackSides.every(s => view.wallLevel[s] >= 2))) {
      out.push({ id: 'save', icon: 'egg', title: `Để dành vàng ấp ${eggs[0].name}`, why: `Còn thiếu ${eggs[0].cost - Math.floor(me.gold)} vàng. Thánh thú đầu tiên đáng chờ.` });
      return out;
    }
    const egg = eggs.filter(a => a.cost <= me.gold)
      .sort((a, b) => Number(beasts.some(x => x.unit === a.id)) - Number(beasts.some(x => x.unit === b.id)) || b.cost - a.cost)[0];
    const spot = egg && freeSpot(view, playerId, 'squad', egg);
    if (egg && spot) out.push({ id: 'beast', icon: 'egg', title: `Ấp trứng ${egg.name}`, why: 'Thánh thú lớn dần sau mỗi đêm sống sót. Ấp sớm thì lớn sớm.', run: { t: 'build', kind: 'squad', unit: egg.id, ...at(spot) } });
  }
  const deeper = squads.filter(b => b.level < MAX_BUILDING_LEVEL && b.level <= (forge?.level ?? 0)).sort((a, b) => a.level - b.level || costToUpgrade(a) - costToUpgrade(b))[0];
  if (deeper && costToUpgrade(deeper) <= me.gold) {
    out.push({ id: 'upgrade', icon: 'upgrade', title: `Nâng nhà ${findActor(deeper.unit!)!.name} lên cấp ${deeper.level + 1}`, why: deeper.level === 1 ? 'Lính khỏe hơn gần một nửa và mở lựa chọn nghề.' : 'Lính mạnh gấp đôi lúc đầu và mở nghề cao cấp.',
      run: { t: 'upgrade', id: deeper.id } });
  }
  if (forge && forge.level < 2 && squads.length > 0 && squads.every(b => b.level >= 2) && costToUpgrade(forge) <= me.gold) {
    out.push({ id: 'forge2', icon: 'upgrade', title: 'Nâng Lò rèn lên cấp 2', why: 'Mở cấp 3 cho nhà quân.', run: { t: 'upgrade', id: forge.id } });
  }
  if (view.night >= 2 && view.night <= 6 && !mine.some(b => b.kind === 'academy')) build('academy', 'Mỗi sáng cho thêm điểm công nghệ.');
  const landmark = SUPPORT_BUILDINGS.find(d => d.faction === me.faction);
  if (landmark && forge && view.night >= 3 && isUnlocked(me.faction, landmark.kind, owned) && !mine.some(b => b.kind === landmark.kind)) build(landmark.kind, landmark.desc);
  if (forge && view.night >= 4 && isUnlocked(me.faction, 'catapult', owned) && mine.filter(b => b.kind === 'catapult').length < CATAPULTS_WORTH) build('catapult', 'Bắn đá qua tường vào giữa bầy quái.');
  const thin = view.attackSides.map(s => s as Side).filter(s => view.wallLevel[s] < 3 && WALL_UPGRADE_COST[view.wallLevel[s]] <= me.gold).sort((a, b) => view.wallLevel[a] - view.wallLevel[b])[0];
  if (thin !== undefined) out.push({ id: 'wall', icon: 'wall', title: `Nâng tường mặt ${SIDE_NAMES[thin]}`, why: 'Đêm nay quái đánh mặt này.', run: { t: 'wall', side: thin } });
  const towers = view.buildings.filter(b => b.slot >= 0), slot = TOWER_SLOTS.find(s => view.attackSides.includes(s.side) && !towers.some(t => t.slot === s.id));
  if (slot && towers.length < TOWERS_WORTH && me.gold >= supportDef('tower')!.cost) out.push({ id: 'tower', icon: 'bow', title: `Đặt tháp canh ở mặt ${SIDE_NAMES[slot.side]}`, why: 'Tháp tự bắn, tầm 28 m.', run: { t: 'tower', slot: slot.id } });
  const pet = beasts.filter(b => b.level <= (forge?.level ?? 0) && costToUpgrade(b) <= me.gold).sort((a, b) => a.level - b.level)[0];
  if (pet) out.push({ id: 'petUp', icon: 'upgrade', title: `Nâng ${findActor(pet.unit!)!.name} lên cấp ${pet.level + 1}`, why: 'Vàng đang dư. Thánh thú trâu hơn và đánh đau hơn.', run: { t: 'upgrade', id: pet.id } });
  return out;
}
