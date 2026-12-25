// The hero's kit on its four letter keys, with ranks, energy and the point waiting to be spent,
// and beside it every aimed skill of beasts and evolved squads on the number keys.
import { findActor, heroOf } from '../../../shared/actor-catalog.ts';
import type { SkillDef } from '../../../shared/actor-types.ts';
import { MISS_WARNING, risksFriendlyFire } from '../../../shared/friendly-fire.ts';
import { canEvolve, HERO_ENERGY, HERO_KITS, HERO_SLOTS, heroSkill, learnProblem, levelFor, maxRank, ULTIMATE, type KitState } from '../../../shared/hero-kits.ts';
import type { PlayerView } from '../../../shared/protocol.ts';
import { slotSkill } from '../../../shared/squad-build.ts';
import { heroKeys } from '../controls.ts';
import { pips, skillIcon, unitPic } from './art.ts';
import { esc, h, hex, locked, onAction, setHtml } from './dom-helpers.ts';
import type { UiContext } from './ui-context.ts';

export interface AimedSkill { id: number; slot: number; skill: SkillDef; cooldown: number; color: number; owner: string; ownerId: string; range: number }
const KEYS = 6;
const warning = (def: SkillDef): string => risksFriendlyFire(def) ? `<div class="misfire-warning">${MISS_WARNING}</div>` : '';

export const kitView = (me: PlayerView): KitState => ({ ranks: me.heroSkills, evolutions: me.heroEvolutions, path: me.heroPath });
/** The level is there for the ultimate, but no path has been chosen yet. Choosing costs no point. */
export const pathWaiting = (me: PlayerView): boolean => me.heroPath < 0 && me.heroLevel >= levelFor(ULTIMATE, 1);

/** Aimed skills of the troops in a stable order, so a key never changes meaning in the middle of a fight. */
export function aimedSkills(ctx: UiContext): AimedSkill[] {
  const { view, me, myId } = ctx.state;
  if (!view || !me) return [];
  const out: AimedSkill[] = [];
  for (const b of view.buildings) {
    if (b.owner !== myId || !b.unit) continue;
    const unit = findActor(b.unit);
    if (!unit) continue;
    b.cooldowns.forEach((cd, slot) => {
      const sk = b.build ? slotSkill(b.build.slots[slot]) : unit.skill;
      if (cd >= 0 && sk) out.push({ id: b.id, slot, skill: sk, cooldown: b.alive > 0 ? cd : 99, color: unit.color, owner: unit.name, ownerId: unit.id, range: sk.range > 0 ? sk.range : Math.max(unit.range, sk.radius) });
    });
  }
  return out;
}

/** The strongest single hit of a skill, before the hero's own strength. */
function hitOf(def: SkillDef): number {
  let hit = Math.max(def.flight?.amount ?? 0, def.rush?.amount ?? 0);
  for (const op of def.ops) if (op.op === 'damage' || op.op === 'strikes') hit = Math.max(hit, op.amount);
  return Math.round(hit);
}

/** Numbers of a skill now and one rank later. */
export function skillFacts(me: PlayerView, slot: number): string {
  const kit = kitView(me), rank = kit.ranks[slot] ?? 0, now = heroSkill(me.faction, slot, kit);
  if (!now) return '';
  const next = rank > 0 && rank < maxRank(slot) ? heroSkill(me.faction, slot, kit, rank + 1) : null;
  const pair = (a: number, b: number | undefined): string => (b === undefined || b === a ? `<b>${a}</b>` : `<b>${a}</b> <span class="good">▸ ${b}</span>`);
  const hit = hitOf(now), short = (v: number): number => Math.round(v * 10) / 10;
  return `<div class="skill-facts">${hit > 0 ? `<span>Sức chiêu ${pair(hit, next ? hitOf(next) : undefined)}</span>` : ''}<span>Hồi ${pair(short(now.cooldown), next ? short(next.cooldown) : undefined)} giây</span><span>Năng lượng <b>${now.energy ?? 0}</b></span></div>`;
}

export class SkillBar {
  readonly root = h('div', { id: 'skillbar' });
  private ctx: UiContext;
  /** Opens the hero sheet, where evolutions and the path are chosen. */
  openSheet: (focus?: string) => void = () => {};
  /** Ranks at the last update, and the rise now being shown. */
  private ranks: number[] = [];
  private risen = { slot: -1, until: 0 };
  /** Told once each time the ultimate has come back during a night. */
  onUltimate: () => void = () => {};
  private charging = false;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      const n = Number(arg);
      if (act === 'aim') this.aim(n);
      else if (act === 'hero') this.aimHero(n);
      else if (act === 'learn') this.learn(n);
      else if (act === 'sheet') this.openSheet('evolve');
    });
    this.root.addEventListener('pointerover', ev => {
      const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-tip]');
      if (el) ctx.tooltip(this.tip(el.dataset.tip!), el);
    });
    this.root.addEventListener('pointerout', () => ctx.tooltip(null));
  }

  private tip(what: string): string | null {
    const { me } = this.ctx.state;
    if (!me) return null;
    const [kind, arg] = what.split(':'), n = Number(arg), kit = HERO_KITS[me.faction];
    if (kind === 'passive') return `<h5>${esc(kit.passive.name)}</h5><div class="dim">Nội tại của ${esc(heroOf(me.faction).name)}</div><div>${esc(kit.passive.desc)}</div>`;
    if (kind === 'hero') {
      const def = heroSkill(me.faction, n, kitView(me));
      if (!def) return `<h5>Chiêu cuối</h5><div>Ở cấp ${levelFor(ULTIMATE, 1)}, chọn một con đường để học chiêu cuối của tướng.</div>`;
      const evolved = kit.skills[n]?.evolutions[me.heroEvolutions[n] ?? -1], why = learnProblem(n, kitView(me), me.heroLevel, 1);
      return `<h5>${esc(def.name)}${evolved ? ` · ${esc(evolved.name)}` : ''}</h5><div class="dim">Bậc ${me.heroSkills[n] ?? 0}/${maxRank(n)}</div><div>${esc(def.desc)}${evolved ? `<br><span class="good">${esc(evolved.desc)}</span>` : ''}</div>${skillFacts(me, n)}
        ${warning(def)}<div class="dim">${why ? esc(why) : `Alt + ${heroKeys()[n].label} để nâng bậc khi có điểm.`}</div>`;
    }
    const s = aimedSkills(this.ctx)[n];
    return s ? `<h5>${esc(s.skill.name)}</h5><div class="dim">${esc(s.owner)} · hồi ${s.skill.cooldown} giây</div><div>${esc(s.skill.desc)}</div>${warning(s.skill)}` : null;
  }

  /** Arms targeting for one skill of the troops. */
  aim(index: number): void {
    const s = aimedSkills(this.ctx)[index];
    if (s && s.cooldown <= 0) this.ctx.state.setPlace({ type: 'cast', id: s.id, slot: s.slot, radius: s.skill.radius, range: s.range });
  }

  /** Arms targeting for a hero skill, for those who prefer to click. */
  private aimHero(slot: number): void {
    const { me } = this.ctx.state;
    if (me && (me.heroSkills[slot] ?? 0) === 0) { this.learn(slot); return; }
    const def = me && (me.heroSkills[slot] ?? 0) > 0 ? heroSkill(me.faction, slot, kitView(me)) : null;
    if (!me || !def || (me.heroCooldowns[slot] ?? 0) > 0) return;
    this.ctx.state.setPlace({ type: 'cast', id: -1, slot, radius: def.radius, range: def.range || def.radius });
  }

  learn(slot: number): void {
    const { me } = this.ctx.state;
    if (!me) return;
    // The ultimate is learned by choosing a path.
    if (slot === ULTIMATE && pathWaiting(me)) this.openSheet('path');
    else this.ctx.send({ t: 'learn', slot });
  }

  /** Number key: casts at the cursor when it is over the ground, otherwise arms targeting. */
  key(index: number): void {
    const s = aimedSkills(this.ctx)[index];
    const at = this.ctx.state.cursor;
    if (!s) return;
    if (at) this.ctx.send({ t: 'cast', id: s.id, slot: s.slot, x: at.x, z: at.z });
    else this.aim(index);
  }

  private kitHtml(me: PlayerView): string {
    const kit = kitView(me), place = this.ctx.state.place, color = hex(heroOf(me.faction).color), passive = HERO_KITS[me.faction].passive;
    const slots = Array.from({ length: HERO_SLOTS }, (_, i) => {
      const def = heroSkill(me.faction, i, kit), rank = kit.ranks[i] ?? 0, cd = me.heroAlive ? me.heroCooldowns[i] ?? 0 : 99;
      const dead = !me.heroAlive || rank === 0, wait = !dead && cd > 0, poor = !dead && !!def && me.heroEnergy < (def.energy ?? 0);
      const path = i === ULTIMATE && me.heroPath < 0, ready = path ? pathWaiting(me) : learnProblem(i, kit, me.heroLevel, me.heroPoints) === null;
      // What an unlearned skill is waiting for; pressing it says the same out loud.
      const need = levelFor(i, rank + 1), why = rank > 0 || ready ? null : me.heroLevel < need ? `Chiêu này mở khi tướng lên cấp ${need}.` : 'Cần 1 điểm chiêu. Tướng lên cấp thì được thêm điểm.';
      const armed = place.type === 'cast' && place.id === -1 && place.slot === i;
      // Both can be open at once: choosing an evolution must never stand in the way of the next rank.
      const star = canEvolve(i, kit) ? '<button class="learn evolve" data-act="sheet" data-arg="evolve" title="Chọn hướng tiến hóa">★</button>' : '';
      const up = ready ? `<button class="learn" data-act="learn" data-arg="${i}" title="${path ? 'Chọn chiêu cuối' : rank === 0 ? 'Học chiêu' : 'Nâng bậc'}">+</button>` : '';
      const soon = !ready && rank < maxRank(i) && me.heroLevel < need && (me.heroPoints > 0 || path) ? `<span class="learn-wait">Cấp ${need}</span>` : '';
      const news = this.risen.slot === i ? `<span class="risen">${rank === 1 ? 'Đã học' : `Bậc ${rank}`}</span>` : '';
      const plus = `${star || up || soon ? `<div class="learn-row">${star}${up}${soon}</div>` : ''}${news}`;
      return `<div class="hero-slot">${plus}<div class="aimed heroic ${i === ULTIMATE ? 'ultimate' : ''} ${rank === 0 ? 'unlearned' : ''} ${dead ? 'dead' : wait ? 'cooling' : poor ? 'poor' : 'ready'} ${armed ? 'armed' : ''}" data-act="hero" data-arg="${i}" data-tip="hero:${i}" ${locked(why)}
        style="--accent:${color};--left:${dead ? 1 : Math.min(1, cd / Math.max(1, def?.cooldown ?? 1)).toFixed(2)}">${skillIcon(def)}${wait ? `<span class="cd">${cd}</span>` : ''}<span class="key">${heroKeys()[i].label}</span></div>${pips(rank, maxRank(i))}</div>`;
    }).join('');
    return `<div class="hero-kit"><div class="kit-row"><div class="aimed passive" data-tip="passive:0" style="--accent:${color}">${skillIcon({ art: passive.art, fx: 'sigil-own' })}</div>${slots}</div>
      <div class="energy" title="Năng lượng tự hồi, đánh thường thì hồi nhanh hơn"><i style="width:${Math.round((me.heroEnergy / HERO_ENERGY) * 100)}%"></i><span>${me.heroEnergy}/${HERO_ENERGY}</span></div></div>`;
  }

  update(): void {
    const { view, me } = this.ctx.state;
    this.root.hidden = !view || !me || (view.phase !== 'day' && view.phase !== 'night');
    if (this.root.hidden || !view || !me) { this.charging = false; return; }
    const now = performance.now(), rose = me.heroSkills.findIndex((r, i) => r > (this.ranks[i] ?? r));
    if (rose >= 0) this.risen = { slot: rose, until: now + 700 };
    else if (now > this.risen.until) this.risen.slot = -1;
    this.ranks = [...me.heroSkills];
    const learned = (me.heroSkills[ULTIMATE] ?? 0) > 0, wait = me.heroCooldowns[ULTIMATE] ?? 0;
    if (this.charging && learned && me.heroAlive && wait <= 0) {
      this.charging = false;
      if (view.phase === 'night') this.onUltimate();
    } else if (learned && wait > 0) this.charging = true;
    const place = this.ctx.state.place;
    const troops = aimedSkills(this.ctx).slice(0, 12).map((s, i) => {
      const dead = s.cooldown >= 99, wait = s.cooldown > 0;
      const armed = place.type === 'cast' && place.id === s.id && place.slot === s.slot;
      return `<div class="aimed ${dead ? 'dead' : wait ? 'cooling' : 'ready'} ${armed ? 'armed' : ''}" data-act="aim" data-arg="${i}" data-tip="aim:${i}"
        style="--accent:${hex(s.color)};--left:${dead ? 1 : Math.min(1, s.cooldown / Math.max(1, s.skill.cooldown)).toFixed(2)}">
        ${skillIcon(s.skill)}${unitPic(s.ownerId)}${wait && !dead ? `<span class="cd">${s.cooldown}</span>` : ''}${i < KEYS ? `<span class="key">${i + 1}</span>` : ''}</div>`;
    }).join('');
    setHtml(this.root, `${this.kitHtml(me)}${troops ? `<div class="troop-skills">${troops}</div>` : ''}`);
  }
}
