// What a player should do next, most useful first. A pure reading of the match view, so the
// panel that shows it and the test that plays by it always agree.
import { findActor } from './actor-catalog.ts';
import { AGES, ageOf } from './ages.ts';
import { MAX_BUILDING_LEVEL, supportDef, WALL_UPGRADE_COST, type BuildingKind } from './building-catalog.ts';
import { SIDE_NAMES, UPGRADE_COST_MULT, type Side } from './game-constants.ts';
import { TOWER_SLOTS } from './castle-layout.ts';
import { learnProblem, ULTIMATE } from './hero-kits.ts';
import { placementProblem, snapRect, YARD_HALF } from './placement-rules.ts';
import type { BuildingView, Command, MatchView } from './protocol.ts';
import { baseJobsOf, isBaseJob, readyBranches, schoolsFor, squadRules } from './squad-build.ts';
import { isUnlocked, TECH_NODES, techBarred, techPrerequisiteMet } from './tech-catalog.ts';
import type { ActorDef } from './actor-types.ts';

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

/** A free place near the middle of the yard, front rows first, so houses end up close together. */
function freeSpot(view: MatchView, kind: BuildingKind, unit: ActorDef | null): { x: number; z: number; rot: 0 } | null {
  const taken = view.buildings.filter(b => b.slot < 0), yard = AGES[ageOf(view.night)].yard;
  let best: { x: number; z: number; rot: 0 } | null = null, bestD = Infinity;
  for (let z = -YARD_HALF; z <= YARD_HALF; z++) {
    for (let x = -YARD_HALF; x <= YARD_HALF; x++) {
      const r = snapRect(kind, unit, x, z, 0), d = Math.hypot(r.x, r.z - 6);
      if (d < bestD && placementProblem(r, taken, yard) === null) { best = { x: r.x, z: r.z, rot: 0 }; bestD = d; }
    }
  }
  return best;
}

const costToUpgrade = (b: BuildingView): number =>
  Math.round((b.unit ? findActor(b.unit)?.cost ?? 0 : supportDef(b.kind)?.cost ?? 0) * (UPGRADE_COST_MULT[b.level] ?? Infinity));

export function nextSteps(view: MatchView, playerId: number): Advice[] {
  const me = view.players[playerId], out: Advice[] = [];
  if (!me || (view.phase !== 'day' && view.phase !== 'night')) return out;
  const day = view.phase === 'day';
  const mine = view.buildings.filter(b => b.owner === playerId);
  const squads = mine.filter(b => b.unit && findActor(b.unit)?.cls !== 'giant');
  const age = AGES[ageOf(view.night)], owned = new Set(me.tech);

  if (day && squads.length < age.squads) {
    const fighters = squads.filter(b => findActor(b.unit!)?.cls === 'melee').length;
    const jobs = baseJobsOf(me.faction), melee = jobs.filter(j => j.cls === 'melee'), back = jobs.filter(j => j.cls !== 'melee');
    // One squad that holds the gate for every one that shoots over it.
    const pool = fighters <= squads.length - fighters && melee.length > 0 ? melee : back;
    const job = pool.filter(j => j.cost <= me.gold).sort((a, b) => squads.filter(s => s.unit === a.id).length - squads.filter(s => s.unit === b.id).length)[0];
    const spot = job && freeSpot(view, 'squad', job);
    if (job && spot) {
      out.push({ id: 'squad', icon: 'swords', title: `Dựng đội ${job.name}`, why: `Còn chỗ cho ${age.squads - squads.length} đội. ${job.cls === 'melee' ? 'Đội này chặn quái ở cổng.' : 'Đội này bắn từ trên tường.'}`,
        run: { t: 'build', kind: 'squad', unit: job.id, ...spot } });
    }
  }
  if (me.heroPoints > 0) {
    const kit = { ranks: me.heroSkills, evolutions: me.heroEvolutions, path: me.heroPath };
    const learnable = [0, 1, 2, ULTIMATE].filter(s => learnProblem(s, kit, me.heroLevel, me.heroPoints) === null)
      .sort((a, b) => (a === ULTIMATE ? -1 : b === ULTIMATE ? 1 : (kit.ranks[a] ?? 0) - (kit.ranks[b] ?? 0)));
    if (learnable.length > 0) out.push({ id: 'learn', icon: 'hero', title: `Nâng chiêu ${'QWER'[learnable[0]]} cho tướng`, why: `Đang có ${me.heroPoints} điểm chiêu chưa dùng.`, run: { t: 'learn', slot: learnable[0] } });
    else if (me.heroPath < 0 && me.heroLevel >= 6) out.push({ id: 'path', icon: 'hero', title: 'Chọn chiêu cuối cho tướng', why: 'Tướng đã đủ cấp 6.', open: 'hero' });
  }
  if (me.offer.length > 0) out.push({ id: 'cards', icon: 'card', title: 'Chọn thẻ cho đội quân', why: `${me.pendingCards} lượt thẻ đang chờ. Mỗi thẻ cho một đội mạnh lên hẳn.`, open: 'cards' });
  const node = TECH_NODES.find(n => n.faction === me.faction && !owned.has(n.id) && n.cost <= me.techPoints && techPrerequisiteMet(n, owned) && !techBarred(n, owned));
  if (node) out.push({ id: 'tech', icon: 'tech', title: 'Mở một ô công nghệ', why: `Đang có ${me.techPoints} điểm công nghệ.`, open: 'tech' });
  const rules = squadRules(me.faction, me.tech);
  if (me.chests > 0 && squads.some(b => b.build && readyBranches({ id: b.id, unit: findActor(b.unit!)!, level: b.level, build: b.build, rules }).length > 0)) {
    out.push({ id: 'chest', icon: 'chest', title: 'Dùng rương cho đội lên nghề', why: 'Có đội đã đủ điều kiện lên nghề cao cấp.', open: 'chest' });
  }
  if (!day) return out;

  const student = squads.find(b => b.build && b.level >= 2 && isBaseJob(findActor(b.unit!)!) && schoolsFor(findActor(b.unit!)!).some(u => isUnlocked(me.faction, u.id, owned)));
  if (student) out.push({ id: 'school', icon: 'book', title: `Chọn nghề cho đội ${findActor(student.unit!)!.name}`, why: 'Nhà đã cấp 2, học nghề không tốn vàng.', open: 'squad', squad: student.id });

  const forge = mine.find(b => b.kind === 'forge');
  const build = (kind: BuildingKind, why: string): void => {
    const def = supportDef(kind)!, spot = me.gold >= def.cost ? freeSpot(view, kind, null) : null;
    if (spot) out.push({ id: kind, icon: 'keep', title: `Dựng ${def.name}`, why, run: { t: 'build', kind, ...spot } });
  };
  if (!forge) build('forge', 'Có Lò rèn thì mới nâng được nhà quân lên cấp 2.');
  const deeper = squads.filter(b => b.level < MAX_BUILDING_LEVEL && b.level <= (forge?.level ?? 0)).sort((a, b) => a.level - b.level || costToUpgrade(a) - costToUpgrade(b))[0];
  if (deeper && costToUpgrade(deeper) <= me.gold) {
    out.push({ id: 'upgrade', icon: 'upgrade', title: `Nâng nhà ${findActor(deeper.unit!)!.name} lên cấp ${deeper.level + 1}`, why: deeper.level === 1 ? 'Lính khỏe hơn gần một nửa và mở lựa chọn nghề.' : 'Lính mạnh gấp đôi lúc đầu và mở nghề cao cấp.',
      run: { t: 'upgrade', id: deeper.id } });
  }
  if (forge && forge.level < 2 && squads.length > 0 && squads.every(b => b.level >= 2) && costToUpgrade(forge) <= me.gold) {
    out.push({ id: 'forge2', icon: 'upgrade', title: 'Nâng Lò rèn lên cấp 2', why: 'Mở cấp 3 cho nhà quân.', run: { t: 'upgrade', id: forge.id } });
  }
  if (view.night >= 2 && view.night <= 6 && !mine.some(b => b.kind === 'academy')) build('academy', 'Mỗi sáng cho thêm điểm công nghệ.');
  const thin = view.attackSides.map(s => s as Side).filter(s => view.wallLevel[s] < 3 && WALL_UPGRADE_COST[view.wallLevel[s]] <= me.gold).sort((a, b) => view.wallLevel[a] - view.wallLevel[b])[0];
  if (thin !== undefined) out.push({ id: 'wall', icon: 'wall', title: `Nâng tường mặt ${SIDE_NAMES[thin]}`, why: 'Đêm nay quái đánh mặt này.', run: { t: 'wall', side: thin } });
  const towers = view.buildings.filter(b => b.slot >= 0), slot = TOWER_SLOTS.find(s => view.attackSides.includes(s.side) && !towers.some(t => t.slot === s.id));
  if (slot && towers.length < TOWERS_WORTH && me.gold >= supportDef('tower')!.cost) out.push({ id: 'tower', icon: 'bow', title: `Đặt tháp canh ở mặt ${SIDE_NAMES[slot.side]}`, why: 'Tháp tự bắn, tầm 28 m.', run: { t: 'tower', slot: slot.id } });
  return out;
}
