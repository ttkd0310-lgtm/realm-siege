// Words for cards, sigils and skills, shared by the card table and the squad panel.
import { findActor } from '../../../shared/actor-catalog.ts';
import type { ActorDef } from '../../../shared/actor-types.ts';
import { schoolOf, slotSkill, jobName, squadRules, type Card, type SkillSlot, type SquadRef } from '../../../shared/squad-build.ts';
import type { SkillDef } from '../../../shared/actor-types.ts';
import { SIDE_NAMES } from '../../../shared/game-constants.ts';
import { DOUBLE_POWER, ECHO_POWER, MAX_SIGILS, readySkill, sigilDef, type SigilId } from '../../../shared/sigil-catalog.ts';
import type { BuildingView, PlayerView } from '../../../shared/protocol.ts';

/** One number of a skill before and after a card; `good` tells whether the change helps. */
export interface Fact { name: string; from: string; to: string; good: boolean }
export interface CardText { /** What the skill concerned does, for those who do not know it by name. */ about: string; facts: Fact[]; kind: string; /** Name of the drawing in the icon set. */ icon: string; title: string; squad: string; gain: string; loss: string; hint: string; color: number; /** Opens a job or belongs to one job only. */ rare?: boolean }

export function sigilName(id: SigilId, unit: ActorDef | undefined): string {
  return id === 'own' ? schoolOf(unit?.id)?.own.name ?? 'Ấn riêng' : sigilDef(id).name;
}

export function sigilText(id: SigilId, unit: ActorDef | undefined): { gain: string; loss: string } {
  if (id !== 'own') return sigilDef(id);
  return { gain: schoolOf(unit?.id)?.own.desc ?? 'Theo nghề của đội', loss: '' };
}

export const slotName = (slot: SkillSlot): string => slotSkill(slot)?.name ?? 'Chiêu';

export function squadRef(b: BuildingView, owner: PlayerView): SquadRef | null {
  const unit = findActor(b.unit ?? '');
  return unit && b.build ? { id: b.id, unit, level: b.level, build: b.build, rules: squadRules(owner.faction, owner.tech) } : null;
}

/** Two squads can hold the same job, so the wall they guard tells them apart. */
export function squadLabel(b: BuildingView): string {
  const unit = findActor(b.unit ?? '');
  return unit && b.build ? jobName(unit, b.build) : unit?.name ?? '';
}

/** The strongest single hit or heal of a skill, or 0 when it has neither. */
function strength(def: SkillDef): { name: string; value: number } {
  let hit = Math.max(def.flight?.amount ?? 0, def.rush?.amount ?? 0), heal = 0;
  for (const op of def.ops) {
    if (op.op === 'damage' || op.op === 'strikes') hit = Math.max(hit, op.amount);
    else if (op.op === 'heal') heal = Math.max(heal, op.amount);
  }
  return hit > 0 ? { name: 'Sức chiêu', value: hit } : { name: 'Hồi máu', value: heal };
}

/** What a mark changes, worked out by the same rules the server casts with. */
function sigilFacts(base: SkillDef, owned: ReadonlyArray<SigilId>, added: SigilId): Fact[] {
  const a = readySkill(base, owned), b = readySkill(base, [...owned, added]), out: Fact[] = [];
  const add = (name: string, x: number, y: number, unit: string, more: boolean): void => {
    const [p, q] = [x, y].map(v => Math.round(v * 10) / 10);
    if (p !== q) out.push({ name, from: `${p}`.replace('.', ','), to: `${q}${unit}`.replace('.', ','), good: q > p === more });
  };
  const was = strength(a.def), is = strength(b.def);
  // Casting twice and bursting again are part of what one cast deals.
  const total = (r: typeof a, v: number): number => Math.round(v * (r.double ? 2 : 1) * (r.echo ? 1 + ECHO_POWER : 1));
  if (was.value > 0 && was.name === is.name) add(is.name, total(a, was.value), total(b, is.value), added === 'double' ? ` (2 lần ${Math.round(was.value * DOUBLE_POWER)})` : '', true);
  add('Hồi chiêu', a.def.cooldown, b.def.cooldown, ' giây', false);
  if (base.radius > 0) add('Bán kính', a.def.radius, b.def.radius, ' m', true);
  return out;
}

/** Which house a card goes to: two squads can share a job, so level and wall tell them apart. */
export function squadPlace(b: BuildingView): string {
  return `nhà cấp ${b.level}${b.side >= 0 ? `, mặt ${SIDE_NAMES[b.side as 0 | 1 | 2 | 3]}` : ''}`;
}

export function cardText(card: Card, buildings: ReadonlyArray<BuildingView>): CardText {
  if (card.t === 'gold') {
    return { about: '', facts: [], kind: 'Kho báu', icon: 'gold', title: `${card.amount} vàng`, squad: '', gain: 'Mọi đội đã đầy thẻ, nhận vàng thay thế.', loss: '', hint: '', color: 0xf2c94c };
  }
  const b = buildings.find(x => x.id === card.squad);
  const unit = findActor(b?.unit ?? ''), build = b?.build;
  const squad = b ? squadLabel(b) : '';
  if (card.t === 'skill') {
    const source = findActor(card.source);
    return {
      about: 'Đội có thêm một chiêu nữa, tự dùng trong trận.', facts: [],
      kind: 'Chiêu mới', icon: source?.skill?.fx ?? 'card', title: source?.skill?.name ?? card.source, squad: b ? `${squad} · ${squadPlace(b)}` : squad, gain: source?.skill?.desc ?? '',
      loss: '', hint: `Chiêu của ${source?.name ?? ''}, hồi ${source?.skill?.cooldown ?? 0} giây`, color: source?.color ?? 0xffffff,
    };
  }
  const slot = build?.slots[card.slot];
  const branch = card.slot === 0 && build?.tier === 1 ? schoolOf(unit?.id)?.advanced.find(a => a.catalyst === card.sigil) : undefined;
  const { gain, loss } = sigilText(card.sigil, unit);
  const skill = slot && slotSkill(slot), owned = slot?.sigils ?? [];
  return {
    about: skill ? `${skill.name}: ${skill.desc}` : '', facts: skill ? sigilFacts(skill, owned, card.sigil) : [],
    kind: card.sigil === 'own' ? 'Ấn riêng của nghề' : 'Khắc ấn', icon: `sigil-${card.sigil}`, title: sigilName(card.sigil, unit),
    squad: b ? `${squad} · ${squadPlace(b)}` : squad, gain, loss,
    hint: `${branch ? `Mở đường lên nghề ${branch.job}. ` : ''}${card.slot === 0 ? `Ấn thứ ${owned.length + 1}/${MAX_SIGILS} để lên nghề` : `Ấn thứ ${owned.length + 1} của chiêu phụ`}`, color: unit?.color ?? 0xffffff, rare: !!branch || card.sigil === 'own',
  };
}
