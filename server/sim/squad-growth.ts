// How squads grow during a match: experience and cards, schools, chests, advanced
// jobs and fusions. The rules themselves live in shared/squad-build.ts.
import { findActor } from '../../shared/actor-catalog.ts';
import { BASE_REROLLS, CARD_CHOICES, CHEST_CARDS, GOLD_CARD, SCHOOL_CHANGE_COST } from '../../shared/game-constants.ts';
import {
  cardIsValid, cardsFor, fusionChoices, isBaseJob, jobName, LEGEND_NIGHT, readyBranches, schoolOf, schoolsFor, squadRules, type Card, type SkillSlot, type SquadRef,
} from '../../shared/squad-build.ts';
import { isUnlocked } from '../../shared/tech-catalog.ts';
import { MAX_SIGILS } from '../../shared/sigil-catalog.ts';
import { refreshPlayer } from './buildings.ts';
import type { Building, PlayerState } from './sim-types.ts';
import { modOf } from './stat-modifiers.ts';
import { updatePosts } from './squad-posts.ts';
import type { World } from './world.ts';

export type Result = string | null;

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
      p.pendingCards++;
    }
  }
}

/** Keeps a fresh offer on the table while the player has levels to spend. */
export function refreshOffer(world: World, p: PlayerState): void {
  if (p.pendingCards <= 0) { p.offer = []; return; }
  const squads = squadsOf(world, p);
  if (squads.length === 0) { p.offer = []; return; }
  if (p.offer.length > 0 && p.offer.every(c => cardIsValid(c, squads))) return;
  p.offer = dealOffer(world, p, squads);
}

function dealOffer(world: World, p: PlayerState, squads: SquadRef[]): Card[] {
  const pools = new Map(squads.map(s => [s.id, cardsFor(s)] as const));
  const offer: Card[] = [];
  const take = (id: number): boolean => {
    const pool = pools.get(id);
    if (!pool || pool.length === 0) return false;
    // New skills are few and exciting, so they turn up more often than their share of the pool.
    const skills = pool.filter(c => c.t === 'skill');
    const from = skills.length > 0 && world.rng() < 0.35 ? skills : pool;
    const card = from[Math.floor(world.rng() * from.length)];
    pool.splice(pool.indexOf(card), 1);
    offer.push(card);
    return true;
  };
  // A squad still looking for the mark that opens its advanced job always finds one on the table: it is the card with the clearest goal.
  const seekers = squads.filter(s => s.build.tier === 1 && (p.pinned < 0 || s.id === p.pinned)).map(s => {
    const keys = schoolOf(s.unit.id)?.advanced.map(a => a.catalyst as string) ?? [], main = s.build.slots[0].sigils;
    return main.some(x => keys.includes(x)) ? [] : (pools.get(s.id) ?? []).filter(c => c.t === 'sigil' && c.slot === 0 && keys.includes(c.sigil));
  }).filter(cards => cards.length > 0);
  if (seekers.length > 0) {
    const cards = seekers[Math.floor(world.rng() * seekers.length)], card = cards[Math.floor(world.rng() * cards.length)];
    const pool = pools.get((card as { squad: number }).squad)!;
    pool.splice(pool.indexOf(card), 1);
    offer.push(card);
  }
  if (p.pinned >= 0) { while (offer.length < 2 && take(p.pinned)); }
  while (offer.length < CARD_CHOICES) {
    const open = squads.filter(s => (pools.get(s.id)?.length ?? 0) > 0);
    if (open.length === 0) break;
    take(open[Math.floor(world.rng() * open.length)].id);
  }
  while (offer.length < CARD_CHOICES) offer.push({ t: 'gold', amount: GOLD_CARD + offer.length * 20 });
  return offer;
}

export function takeCard(world: World, p: PlayerState, index: number): Result {
  refreshOffer(world, p);
  const card = p.offer[index];
  if (!card) return 'Chưa có thẻ để chọn.';
  if (card.t === 'gold') {
    p.gold += card.amount;
  } else {
    const b = ownSquad(world, p, card.squad);
    if (!b?.build) return 'Đội này không còn nữa.';
    if (card.t === 'sigil') b.build.slots[card.slot].sigils.push(card.sigil);
    else b.build.slots.push({ source: card.source, sigils: [] });
    refreshPlayer(world, p);
  }
  p.pendingCards--;
  p.offer = [];
  refreshOffer(world, p);
  return null;
}

export function rerollCards(world: World, p: PlayerState): Result {
  if (p.offer.length === 0) return 'Chưa có thẻ để đổi.';
  if (p.rerolls <= 0) return 'Hết lượt đổi thẻ trong đêm nay.';
  p.rerolls--;
  p.offer = dealOffer(world, p, squadsOf(world, p));
  return null;
}

/** Library levels add rerolls to the one everybody gets each morning. */
export function morningRerolls(world: World, p: PlayerState): void {
  let extra = 0;
  for (const b of world.buildings) if (b.alive && b.owner === p.id && b.kind === 'library') extra += b.level;
  p.rerolls = BASE_REROLLS + extra;
  p.sigilMoves = world.buildings.reduce((n, b) => n + (b.alive && b.owner === p.id && b.kind === 'sigil_forge' ? b.level : 0), 0);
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

/** At the sigil forge a sigil can change squads; signature sigils stay with their school. */
export function moveSigil(world: World, p: PlayerState, c: { from: number; slot: number; index: number; to: number; toSlot: number }): Result {
  if (world.phase === 'night') return 'Lò ấn chỉ làm việc ban ngày.';
  if (p.sigilMoves <= 0) return 'Hôm nay Lò ấn đã dùng hết lượt.';
  const a = ownSquad(world, p, c.from)?.build?.slots[c.slot], b = ownSquad(world, p, c.to)?.build?.slots[c.toSlot];
  const sigil = a?.sigils[c.index];
  if (!a || !b || a === b || !sigil) return 'Chọn một ấn và một chiêu khác để chuyển tới.';
  if (sigil === 'own') return 'Ấn riêng của nghề không chuyển được.';
  const room = c.toSlot === 0 ? squadRules(p.faction, p.tech).mainSigils : MAX_SIGILS;
  if (b.sigils.length >= room || b.sigils.includes(sigil)) return 'Chiêu kia đã đủ ấn hoặc đã có ấn này.';
  a.sigils.splice(c.index, 1);
  b.sigils.push(sigil);
  p.sigilMoves--;
  p.offer = [];
  refreshPlayer(world, p);
  refreshOffer(world, p);
  return null;
}

export type ChestUse = 'cards' | 'branch0' | 'branch1' | 'pure' | 'fuse';

export function openChest(world: World, p: PlayerState, id: number, use: ChestUse, partnerId: number): Result {
  if (p.chests <= 0) return 'Bạn chưa có rương lên nghề.';
  if (use === 'cards') {
    p.chests--;
    p.pendingCards += CHEST_CARDS;
    refreshOffer(world, p);
    return null;
  }
  const b = ownSquad(world, p, id);
  if (!b?.unit || !b.build) return 'Không phải đội quân của bạn.';
  const squads = squadsOf(world, p);
  const me = squads.find(s => s.id === id)!;
  const main = b.build.slots[0];
  if (use === 'branch0' || use === 'branch1') {
    const branch = use === 'branch0' ? 0 : 1;
    if (!readyBranches(me).includes(branch)) return 'Đội chưa đủ công thức cho nghề này.';
    main.evo = branch;
    b.build.tier = 2;
  } else {
    if (world.night < LEGEND_NIGHT) return `Nghề huyền thoại mở từ đêm ${LEGEND_NIGHT}.`;
    if (use === 'pure') {
      if (b.build.tier !== 2 || typeof main.evo !== 'number') return 'Cần nghề cao cấp trước khi đi thuần.';
      b.build.slots.push({ source: b.unit.id, sigils: [...main.sigils], evo: main.evo === 0 ? 1 : 0 });
    } else {
      const partner = ownSquad(world, p, partnerId);
      const choice = fusionChoices(me, squads).find(c => c.partner === partnerId);
      if (!partner?.build || !choice) return 'Hai đội này không dung hợp được với nhau.';
      const kept: SkillSlot[] = [main, ...[...b.build.slots.slice(1), ...partner.build.slots]
        .sort((x, y) => y.sigils.length - x.sigils.length).slice(0, 2)];
      b.build.slots = [...kept, { source: b.unit.id, sigils: [], evo: choice.fusion.id }];
      b.build.fusion = choice.fusion.id;
      b.spent += partner.spent;
      partner.alive = false;
      for (const m of partner.members) { m.alive = false; m.home = null; }
      partner.members.length = 0;
      if (p.pinned === partner.id) p.pinned = b.id;
    }
    b.build.tier = 3;
  }
  p.chests--;
  p.offer = [];
  remakeSquad(world, p, b);
  refreshOffer(world, p);
  world.emit(['s', 'resurrect', b.x, b.z, 6]);
  world.emit(['a', `${p.name}: ${jobName(b.unit, b.build)} ra đời!`]);
  return null;
}

/** One chest a night for everyone, from the first elite or boss that falls. */
export function dropChest(world: World, bonus = false): void {
  if (world.night < 3 || (world.chestDropped && !bonus)) return;
  if (!bonus) world.chestDropped = true;
  for (const p of world.players) p.chests++;
  world.emit(['a', 'Rương lên nghề! Mọi người nhận được một rương.']);
}
