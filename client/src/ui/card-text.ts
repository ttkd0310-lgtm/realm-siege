// Words and pictures for rewards, shared by the reward table, the squad panel and the card at dawn.
import { findActor, heroOf } from '../../../shared/actor-catalog.ts';
import type { ActorDef, FactionId, SkillDef } from '../../../shared/actor-types.ts';
import { SIDE_NAMES } from '../../../shared/game-constants.ts';
import { relicDef, RELICS, type RelicId } from '../../../shared/hero-relics.ts';
import { findFusion } from '../../../shared/job-fusions.ts';
import { plotDef, type PlotId } from '../../../shared/plots.ts';
import type { BuildingView, NightReport, PlayerView } from '../../../shared/protocol.ts';
import { DOUBLE_POWER, ECHO_POWER, readySkill, sigilDef, type SigilId } from '../../../shared/sigil-catalog.ts';
import { jobName, JOB_TIER_BONUS, schoolOf, slotSkill, squadRules, type Reward, type SquadRef } from '../../../shared/squad-build.ts';
import { strikeDef, type StrikeId } from '../../../shared/strikes.ts';
import { WRATHS } from '../../../shared/wrath.ts';
import { unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { wrathIcon } from './wrath-bar.ts';

/** One number before and after a reward; `good` tells whether the change helps. */
export interface Fact { name: string; from: string; to: string; good: boolean }
/** What one choice on the reward table says. `pic` is markup, the rest is plain text. */
export interface CardText {
  kind: string; pic: string; title: string;
  /** Whom it goes to, with the portrait. */
  who: string; face: string;
  gain: string; loss: string; facts: Fact[]; hint: string; color: number;
  /** A new job or a relic: something that comes only a few times in a match. */
  rare: boolean;
}

export function sigilName(id: SigilId, unit: ActorDef | undefined): string {
  return id === 'own' ? schoolOf(unit?.id)?.own.name ?? 'Thẻ riêng' : sigilDef(id).name;
}

export function sigilText(id: SigilId, unit: ActorDef | undefined): { gain: string; loss: string } {
  if (id !== 'own') return sigilDef(id);
  return { gain: schoolOf(unit?.id)?.own.desc ?? 'Theo nghề của đội', loss: '' };
}

export function squadRef(b: BuildingView, owner: PlayerView): SquadRef | null {
  const unit = findActor(b.unit ?? '');
  return unit && b.build ? { id: b.id, unit, level: b.level, build: b.build, rules: squadRules(owner.faction, owner.tech) } : null;
}

export function squadLabel(b: BuildingView): string {
  const unit = findActor(b.unit ?? '');
  return unit && b.build ? jobName(unit, b.build) : unit?.name ?? '';
}

/** The part of the castle a house stands in. The squad itself may run elsewhere, so its post would not do as a name. */
export const housePart = (b: BuildingView): string => SIDE_NAMES[Math.abs(b.x) > Math.abs(b.z) ? (b.x > 0 ? 1 : 3) : (b.z > 0 ? 2 : 0)];

/** Which house a card goes to: two squads can share a job, so level and wall tell them apart. */
export function squadPlace(b: BuildingView): string {
  return `nhà cấp ${b.level}, phía ${housePart(b)}`;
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

/** What a card changes on the main skill, worked out by the same rules the server casts with. */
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

const percent = (tier: number): string => `+${Math.round(JOB_TIER_BONUS[tier] * 100)}%`;

export function cardText(r: Reward, buildings: ReadonlyArray<BuildingView>, faction: FactionId): CardText {
  const hero = heroOf(faction), none = { face: '', who: '', loss: '', facts: [], hint: '', rare: false };
  if (r.t === 'gold') return { ...none, kind: 'Vàng', pic: icon('gold'), title: `${r.amount} vàng`, gain: 'Dùng ngay được.', color: 0xf2c94c };
  if (r.t === 'relic') {
    const d = relicDef(r.id), [gain, loss = ''] = d.desc.split(', nhưng ');
    return { ...none, kind: 'Cổ vật', pic: icon(`relic-${r.id}`), title: d.name, who: 'Tướng của bạn', face: unitPic(hero.id), gain, loss: loss && loss[0].toUpperCase() + loss.slice(1), hint: 'Giữ đến hết trận', color: 0xe0a83a, rare: true };
  }
  if (r.t === 'sigil' && r.squad < 0) {
    const d = sigilText(r.sigil, undefined);
    return { ...none, kind: 'Đổi chiêu', pic: icon(`sigil-${r.sigil}`), title: sigilName(r.sigil, undefined), who: 'Tướng của bạn', face: unitPic(hero.id), gain: d.gain, loss: d.loss, hint: 'Cho mọi chiêu của tướng', color: hero.color };
  }
  const b = buildings.find(x => x.id === r.squad), unit = findActor(b?.unit ?? ''), build = b?.build;
  const own = { ...none, who: b ? `${squadLabel(b)}, ${squadPlace(b)}` : '', face: unit ? unitPic(unit.id, '', build?.tier) : '', color: unit?.color ?? 0xffffff };
  if (r.t === 'skill') {
    const skill = findActor(r.source)?.skill;
    return { ...own, kind: 'Chiêu mới', pic: icon(skill?.fx ?? 'card'), title: skill?.name ?? r.source, gain: skill?.desc ?? '', hint: `Đội tự dùng, hồi ${skill?.cooldown ?? 0} giây` };
  }
  if (r.t === 'sigil') {
    const { gain, loss } = sigilText(r.sigil, unit), main = build && slotSkill(build.slots[0]);
    const facts = main && r.sigil !== 'own' ? sigilFacts(main, build.sigils, r.sigil).slice(0, 2) : [];
    return { ...own, kind: 'Đổi chiêu', pic: icon(`sigil-${r.sigil}`), title: sigilName(r.sigil, unit), gain, loss, facts, hint: `Cho mọi chiêu của đội${facts.length > 0 ? `. Số trên là của ${main!.name}` : ''}`, rare: r.sigil === 'own' };
  }
  // A new job. Merging costs a whole squad, and the card must say so before anything else.
  const school = schoolOf(unit?.id), evo = build?.slots[0].evo, tier = r.use === 'branch0' || r.use === 'branch1' ? 2 : 3;
  const facts = [{ name: 'Máu, sát thương', from: percent(build?.tier ?? 1), to: percent(tier), good: true }];
  const pic = unit ? unitPic(unit.id, '', tier) : icon('upgrade');
  if (r.use === 'fuse') {
    const partner = buildings.find(x => x.id === r.partner), fusion = findFusion(unit?.id ?? '', partner?.unit ?? '');
    return { ...own, kind: 'Lên nghề', pic, title: fusion?.job ?? '', gain: `Chiêu mới, ${fusion?.skill.name ?? ''}: ${fusion?.skill.desc ?? ''}`, loss: partner ? `Mất hẳn đội ${squadLabel(partner)}, ${squadPlace(partner)}` : '', facts, hint: 'Không đổi lại được', rare: true };
  }
  const job = school?.advanced[r.use === 'branch0' ? 0 : r.use === 'branch1' ? 1 : evo === 0 ? 1 : 0];
  return {
    ...own, kind: 'Lên nghề', pic, title: r.use === 'pure' && b ? `Đại ${squadLabel(b)}` : job?.job ?? '', gain: `${r.use === 'pure' ? 'Thêm chiêu' : 'Chiêu chính thành'} ${job?.skill.name ?? ''}: ${job?.skill.desc ?? ''}`,
    facts, hint: 'Không đổi lại được', rare: true,
  };
}

/** Name and picture of a choice listed in the report of a night. */
export function pickFace(p: NightReport['players'][number]['picks'][number], me: PlayerView, buildings: ReadonlyArray<BuildingView>): { pic: string; name: string } {
  if (p.what === 'trap') return { pic: icon(`plot-${p.ref}`), name: plotDef(p.ref as PlotId).trap.name };
  if (p.what === 'ambush') return { pic: icon(`plot-${p.ref}`), name: `Mai phục ${plotDef(p.ref as PlotId).name}` };
  if (p.what === 'prep') return { pic: icon(`prep-${p.ref}`), name: strikeDef(p.ref as StrikeId).prep.name };
  if (p.what === 'wrath') return { pic: wrathIcon(me.faction), name: WRATHS[me.faction].spell };
  if (p.ref === 'rise') return { pic: icon('upgrade'), name: 'Lên nghề' };
  if (RELICS.some(r => r.id === p.ref)) return { pic: icon(`relic-${p.ref}`), name: relicDef(p.ref as RelicId).name };
  const skill = findActor(p.ref)?.skill;
  if (skill) return { pic: icon(skill.fx), name: skill.name };
  return { pic: icon(`sigil-${p.ref}`), name: sigilName(p.ref as SigilId, findActor(buildings.find(b => b.id === p.squad)?.unit ?? '')) };
}
