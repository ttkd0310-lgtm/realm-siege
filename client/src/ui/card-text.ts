// Words for cards, sigils and skills, shared by the card table and the squad panel.
import { findActor } from '../../../shared/actor-catalog.ts';
import type { ActorDef } from '../../../shared/actor-types.ts';
import { schoolOf, slotSkill, jobName, squadRules, type Card, type SkillSlot, type SquadRef } from '../../../shared/squad-build.ts';
import { sigilDef, type SigilId } from '../../../shared/sigil-catalog.ts';
import type { BuildingView, PlayerView } from '../../../shared/protocol.ts';

export interface CardText { kind: string; /** Name of the drawing in the icon set. */ icon: string; title: string; squad: string; gain: string; loss: string; hint: string; color: number; /** Opens a job or belongs to one job only. */ rare?: boolean }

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

export function cardText(card: Card, buildings: ReadonlyArray<BuildingView>): CardText {
  if (card.t === 'gold') {
    return { kind: 'Kho báu', icon: 'gold', title: `${card.amount} vàng`, squad: '', gain: 'Mọi đội đã đầy thẻ, nhận vàng thay thế.', loss: '', hint: '', color: 0xf2c94c };
  }
  const b = buildings.find(x => x.id === card.squad);
  const unit = findActor(b?.unit ?? ''), build = b?.build;
  const squad = b ? squadLabel(b) : '';
  if (card.t === 'skill') {
    const source = findActor(card.source);
    return {
      kind: 'Chiêu mới', icon: source?.skill?.fx ?? 'card', title: source?.skill?.name ?? card.source, squad, gain: source?.skill?.desc ?? '',
      loss: '', hint: `Chiêu của ${source?.name ?? ''}, hồi ${source?.skill?.cooldown ?? 0} giây`, color: source?.color ?? 0xffffff,
    };
  }
  const slot = build?.slots[card.slot];
  const branch = card.slot === 0 && build?.tier === 1 ? schoolOf(unit?.id)?.advanced.find(a => a.catalyst === card.sigil) : undefined;
  const { gain, loss } = sigilText(card.sigil, unit);
  return {
    kind: card.sigil === 'own' ? 'Ấn riêng của nghề' : 'Khắc ấn', icon: `sigil-${card.sigil}`, title: sigilName(card.sigil, unit),
    squad: `${squad} · ${slot ? slotName(slot) : ''}`, gain, loss, hint: branch ? `Ấn xúc tác: mở đường tới ${branch.job}` : '', color: unit?.color ?? 0xffffff, rare: !!branch || card.sigil === 'own',
  };
}
