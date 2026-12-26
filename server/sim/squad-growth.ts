// How squads and heroes grow during a match: the one table of rewards, schools, higher jobs and
// fusions. The rules themselves live in shared/squad-build.ts.
import { findActor } from '../../shared/actor-catalog.ts';
import { BASE_REROLLS, CARD_CHOICES, GOLD_CARD, SCHOOL_CHANGE_COST } from '../../shared/game-constants.ts';
import { RELIC_CHOICES, relicDef, RELICS } from '../../shared/hero-relics.ts';
import {
  cardsFor, HERO_SQUAD, heroCards, isBaseJob, jobName, risesFor, fusionChoices, schoolsFor, squadRules, type Reward, type SkillSlot, type SquadRef,
} from '../../shared/squad-build.ts';
import { isUnlocked } from '../../shared/tech-catalog.ts';
import { refreshHeroSkills, refreshPlayer } from './buildings.ts';
import type { Building, PlayerState } from './sim-types.ts';
import { modOf } from './stat-modifiers.ts';
import { updatePosts } from './squad-posts.ts';
import type { World } from './world.ts';

export type Result = string | null;
/** Chance that a squad with a free skill place is offered a new skill: they are few and exciting. */
const SKILL_CHANCE = 0.35;
/** Places on the table for the higher jobs of one squad: both branches side by side. */
const RISES_SHOWN = 2;

export function squadsOf(world: World, p: PlayerState): SquadRef[] {
  const out: SquadRef[] = [];
  const rules = squadRules(p.faction, p.tech);
  for (const b of world.buildings) if (b.alive && b.owner === p.id && b.unit && b.build) out.push({ id: b.id, unit: b.unit, level: b.level, build: b.build, rules });
  return out;
}

function ownSquad(world: World, p: PlayerState, id: number): Building | null {
  return world.buildings.find(b => b.alive && b.id === id && b.owner === p.id && b.unit && b.build) ?? null;
}

export function gainXp(world: World, amount: number): void {
  for (const p of world.players) {
    p.xp += amount;
    while (p.xp >= 1) {
      p.xp -= 1;
      p.cardLevel++;
      p.cardsDue++;
    }
  }
}

/** One more reward for everybody, for a foe that deserves it. */
export function extraReward(world: World, foe: string): void {
  for (const p of world.players) p.cardsDue++;
  world.emit(['a', `Hạ được ${foe}! Mỗi người thêm một lượt thưởng.`]);
}
/** The master of a lair is slain: everybody chooses an artifact. */
export function relicReward(world: World): void {
  for (const p of world.players) p.relicsDue++;
}

const same = (a: Reward, b: Reward): boolean => JSON.stringify(a) === JSON.stringify(b);
const risesOf = (world: World, squads: SquadRef[]): Reward[][] => squads.map(s => risesFor(s, squads, world.night)).filter(r => r.length > 0);

/** Every reward that could lie on the table right now, artifacts aside. */
function openCards(world: World, p: PlayerState, squads: SquadRef[]): Reward[] {
  return [...squads.flatMap(cardsFor), ...heroCards(p.growth.sigils, squadRules(p.faction, p.tech)), ...risesOf(world, squads).flat()];
}

/** Keeps the table laid while the player has choices to make. What lies there stays, so no card changes under a player's hand. */
export function refreshOffer(world: World, p: PlayerState): void {
  if (p.cardsDue + p.relicsDue <= 0) { p.offer = []; return; }
  if (p.offer[0]?.t === 'relic') return;
  const squads = squadsOf(world, p);
  if (p.offer.length > 0) {
    if (p.offer.every(c => c.t === 'gold')) { if (openCards(world, p, squads).length === 0) return; }
    else {
      const open = openCards(world, p, squads);
      if (p.offer.every(c => c.t === 'gold' || open.some(o => same(o, c)))) {
        // A squad that has just earned its higher job is put on the table at once.
        const rises = risesOf(world, squads);
        if (rises.length > 0 && !p.offer.some(c => c.t === 'rise')) { const pick = drawRise(world, p, rises); p.offer.splice(CARD_CHOICES - pick.length, pick.length, ...pick); }
        return;
      }
    }
  }
  if (p.relicsDue > 0) {
    p.offer = dealRelics(world, p);
    if (p.offer.length > 0) return;
    p.relicsDue = 0;
  }
  p.offer = p.cardsDue > 0 ? dealCards(world, p, squads) : [];
}

function dealRelics(world: World, p: PlayerState): Reward[] {
  const pool = RELICS.map(r => r.id).filter(id => !p.growth.relics.includes(id)), out: Reward[] = [];
  while (out.length < RELIC_CHOICES && pool.length > 0) out.push({ t: 'relic', id: pool.splice(Math.floor(world.rng() * pool.length), 1)[0] });
  return out;
}

/** The higher jobs of one squad: the one the player favours, otherwise any. */
function drawRise(world: World, p: PlayerState, rises: Reward[][]): Reward[] {
  const of = rises.find(r => (r[0] as { squad: number }).squad === p.pinned) ?? rises[Math.floor(world.rng() * rises.length)], [first, ...others] = of;
  if (of.length <= RISES_SHOWN) return of;
  return [first, others[Math.floor(world.rng() * others.length)]];
}

function dealCards(world: World, p: PlayerState, squads: SquadRef[]): Reward[] {
  const pools = new Map(squads.map(s => [s.id, cardsFor(s)] as const));
  pools.set(HERO_SQUAD, heroCards(p.growth.sigils, squadRules(p.faction, p.tech)));
  const rises = risesOf(world, squads), offer: Reward[] = rises.length > 0 ? drawRise(world, p, rises) : [];
  const take = (id: number): boolean => {
    const pool = pools.get(id);
    if (!pool || pool.length === 0) return false;
    const skills = pool.filter(c => c.t === 'skill');
    const from = skills.length > 0 && world.rng() < SKILL_CHANCE ? skills : pool;
    const card = from[Math.floor(world.rng() * from.length)];
    pool.splice(pool.indexOf(card), 1);
    offer.push(card);
    return true;
  };
  for (let n = 0; n < 2 && p.pinned >= 0 && offer.length < CARD_CHOICES; n++) if (!take(p.pinned)) break;
  while (offer.length < CARD_CHOICES) {
    const open = [...pools].filter(([, pool]) => pool.length > 0);
    if (open.length === 0) break;
    take(open[Math.floor(world.rng() * open.length)][0]);
  }
  while (offer.length < CARD_CHOICES) offer.push({ t: 'gold', amount: GOLD_CARD + offer.length * 20 });
  return offer;
}

export function takeReward(world: World, p: PlayerState, index: number): Result {
  refreshOffer(world, p);
  const card = p.offer[index];
  if (!card) return 'Chưa có phần thưởng để chọn.';
  const problem = apply(world, p, card);
  if (problem) return problem;
  if (card.t === 'relic') p.relicsDue--; else p.cardsDue--;
  p.offer = [];
  refreshOffer(world, p);
  return null;
}

function apply(world: World, p: PlayerState, card: Reward): Result {
  const remember = (squad: number, ref: string): void => { p.taken.set(`${squad}:${ref}`, world.night); };
  switch (card.t) {
    case 'gold': p.gold += card.amount; return null;
    case 'relic':
      p.growth.relics.push(card.id);
      remember(HERO_SQUAD, card.id);
      refreshPlayer(world, p);
      world.emit(['a', `${p.name} nhận cổ vật: ${relicDef(card.id).name}!`]);
      return null;
    case 'rise': {
      const problem = rise(world, p, card);
      if (!problem) remember(card.squad, 'rise');
      return problem;
    }
    default:
  }
  if (card.squad === HERO_SQUAD) {
    if (card.t !== 'sigil' || card.sigil === 'own') return 'Tướng không dùng được thẻ này.';
    p.growth.sigils.push(card.sigil);
    refreshHeroSkills(world, p);
  } else {
    const b = ownSquad(world, p, card.squad);
    if (!b?.build) return 'Đội này không còn nữa.';
    if (card.t === 'sigil') b.build.sigils.push(card.sigil);
    else b.build.slots.push({ source: card.source });
    refreshPlayer(world, p);
  }
  remember(card.squad, card.t === 'sigil' ? card.sigil : card.source);
  world.emit(['gain', p.id, card.squad]);
  return null;
}

export function rerollCards(world: World, p: PlayerState): Result {
  if (p.offer.length === 0) return 'Chưa có thẻ để đổi.';
  if (p.offer[0].t === 'relic') return 'Cổ vật không đổi được.';
  if (p.rerolls <= 0) return 'Hết lượt đổi thẻ hôm nay.';
  p.rerolls--;
  p.offer = dealCards(world, p, squadsOf(world, p));
  return null;
}

/** Library levels add rerolls to the one everybody gets each morning. */
export function morningRerolls(world: World, p: PlayerState): void {
  let extra = 0;
  for (const b of world.buildings) if (b.alive && b.owner === p.id && b.kind === 'library') extra += b.level;
  p.rerolls = BASE_REROLLS + extra;
}

export function chooseSchool(world: World, p: PlayerState, id: number, unitId: string): Result {
  const b = ownSquad(world, p, id);
  const unit = findActor(unitId);
  if (!b?.unit || !b.build) return 'Không phải đội quân của bạn.';
  if (!unit || !schoolsFor(b.unit).some(u => u.id === unitId)) return 'Đội này không theo được nghề đó.';
  if (b.unit.id === unitId) return 'Đội đang theo nghề này rồi.';
  if (b.level < 2) return 'Cần nhà cấp 2 để chọn nghề.';
  if (b.build.tier > 1) return 'Đội đã lên nghề cao cấp, không đổi hệ được nữa.';
  if (!isUnlocked(p.faction, unitId, p.tech)) return 'Nghề này còn khóa trong cây công nghệ.';
  if (!isBaseJob(b.unit) && modOf(p.mods, 'freeSchool', 'melee') <= 0) {
    if (world.phase === 'night') return 'Chỉ đổi hệ được vào ban ngày.';
    if (p.gold < SCHOOL_CHANGE_COST) return `Cần ${SCHOOL_CHANGE_COST} vàng để đổi hệ.`;
    p.gold -= SCHOOL_CHANGE_COST;
  }
  b.unit = unit;
  b.build.tier = 1;
  b.build.slots[0].source = unitId;
  // A skill learned earlier would now be a copy of the main one.
  b.build.slots = b.build.slots.filter((s, i) => i === 0 || s.source !== unitId);
  remakeSquad(world, p, b);
  return null;
}

/** Sends the old members home and brings out the squad in its new shape. */
function remakeSquad(world: World, p: PlayerState, b: Building): void {
  for (const m of b.members) { m.alive = false; m.home = null; }
  b.members.length = 0;
  b.reviveNow = true;
  b.slotReadyAt = [];
  refreshPlayer(world, p);
  updatePosts(world);
}

/** Gives a squad the higher job it has earned. */
function rise(world: World, p: PlayerState, card: Reward & { t: 'rise' }): Result {
  const squads = squadsOf(world, p), me = squads.find(s => s.id === card.squad), b = ownSquad(world, p, card.squad);
  if (!b?.unit || !b.build || !me) return 'Đội này không còn nữa.';
  if (!risesFor(me, squads, world.night).some(r => same(r, card))) return 'Đội chưa đủ điều kiện lên nghề này.';
  const main = b.build.slots[0];
  if (card.use === 'branch0' || card.use === 'branch1') {
    main.evo = card.use === 'branch0' ? 0 : 1;
    b.build.tier = 2;
  } else if (card.use === 'pure') {
    b.build.slots.push({ source: b.unit.id, evo: main.evo === 0 ? 1 : 0 });
    b.build.tier = 3;
  } else {
    const partner = ownSquad(world, p, card.partner)!, choice = fusionChoices(me, squads).find(c => c.partner === card.partner)!;
    const kept: SkillSlot[] = [main, ...[...b.build.slots.slice(1), ...partner.build!.slots].filter(s => s.source !== main.source).slice(0, 2)];
    b.build.slots = [...kept, { source: b.unit.id, evo: choice.fusion.id }];
    b.build.sigils = [...new Set([...b.build.sigils, ...partner.build!.sigils])].slice(0, me.rules.sigilRoom);
    b.build.fusion = choice.fusion.id;
    b.build.tier = 3;
    b.spent += partner.spent;
    partner.alive = false;
    for (const m of partner.members) { m.alive = false; m.home = null; }
    partner.members.length = 0;
    if (p.pinned === partner.id) p.pinned = b.id;
  }
  remakeSquad(world, p, b);
  world.emit(['s', 'resurrect', b.x, b.z, 6]);
  world.emit(['gain', p.id, b.id]);
  world.emit(['a', `${p.name}: ${jobName(b.unit, b.build)} ra đời!`]);
  return null;
}
