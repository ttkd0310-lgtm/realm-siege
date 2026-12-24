// The player's own hero: a plate with health, level and dash, and the sheet where points are spent.
import { heroOf } from '../../../shared/actor-catalog.ts';
import { HERO_MAX_LEVEL, HERO_MAX_RANK, HERO_TRAITS, heroSigilChoices, type HeroTrait } from '../../../shared/hero-growth.ts';
import { ELEMENT_NIGHTS, elementDef, elementRoom, HERO_ELEMENTS, type HeroElement } from '../../../shared/hero-elements.ts';
import { relicDef } from '../../../shared/hero-relics.ts';
import { canEvolve, EVOLVE_RANK, HERO_KITS, HERO_SLOTS, heroSkill, learnProblem, levelFor, maxRank, ULTIMATE } from '../../../shared/hero-kits.ts';
import { HERO_PATHS } from '../../../shared/hero-paths.ts';
import { heroKeys } from '../controls.ts';
import { MAX_SIGILS, sigilDef, type CommonSigil } from '../../../shared/sigil-catalog.ts';
import { squadRules } from '../../../shared/squad-build.ts';
import { esc, h, locked, onAction, setHtml } from './dom-helpers.ts';
import { pips, skillIcon, unitPic } from './art.ts';
import { kitView, pathWaiting, skillFacts } from './skill-bar.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

const TRAIT_ICONS: Record<HeroTrait, string> = { power: 'swords', vigor: 'heal', haste: 'sigil-quick', focus: 'sigil-focus' };

export class HeroPanel {
  /** Always on screen, meant for the dock above the skill bar. */
  readonly plate = h('div', { id: 'hero-plate', class: 'panel' });
  /** The upgrade sheet, opened with H. */
  readonly sheet = h('div', { id: 'hero-sheet', class: 'panel', hidden: true });
  private ctx: UiContext;
  /** Skill whose sigil list is open, or -1. */
  private slot = -1;
  /** The one choice the sheet was opened for, as the `data-act` of its buttons; making it closes the sheet. */
  private focus = '';

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.plate, () => this.toggle());
    onAction(this.sheet, (act, arg) => {
      // Points for traits are spent one by one, so the sheet stays until the last.
      const settled = act === this.focus && (act !== 'trait' || (ctx.state.me?.heroMastery ?? 0) <= 1);
      if (act === 'close') this.close();
      else if (act === 'trait') ctx.send({ t: 'trait', trait: arg as HeroTrait });
      else if (act === 'learn') ctx.send({ t: 'learn', slot: Number(arg) });
      else if (act === 'evolve') { const [slot, index] = arg.split(':').map(Number); ctx.send({ t: 'evolve', slot, index }); }
      else if (act === 'path') ctx.send({ t: 'path', index: Number(arg) });
      else if (act === 'element') ctx.send({ t: 'element', element: arg as HeroElement });
      else if (act === 'relic') ctx.send({ t: 'relic', index: Number(arg) });
      else if (act === 'slot') { this.slot = this.slot === Number(arg) ? -1 : Number(arg); this.update(); }
      else if (act === 'sigil') { ctx.send({ t: 'engrave', slot: this.slot, sigil: arg as CommonSigil }); this.slot = -1; }
      if (settled) this.close();
    });
  }

  /** With a focus, the sheet opens at that choice. */
  open(focus = ''): void {
    if (this.sheet.hidden) this.toggle();
    this.focus = focus;
    if (focus) this.sheet.querySelector(`button[data-act="${focus}"]:not([disabled])`)?.scrollIntoView({ block: 'center' });
  }

  toggle(): void {
    this.sheet.hidden = !this.sheet.hidden;
    this.slot = -1;
    this.focus = '';
    this.update();
  }

  /** Returns true when the sheet was open. */
  close(): boolean {
    const was = !this.sheet.hidden;
    this.sheet.hidden = true;
    return was;
  }

  update(): void {
    const { view, me } = this.ctx.state;
    const playing = !!view && !!me && (view.phase === 'day' || view.phase === 'night');
    this.plate.hidden = !playing;
    if (!playing) { this.sheet.hidden = true; return; }
    const hero = heroOf(me.faction);
    const life = me.heroMaxHp > 0 ? Math.round((me.heroHp / me.heroMaxHp) * 100) : 0;
    const xp = me.heroLevel >= HERO_MAX_LEVEL ? 100 : Math.round(me.heroXp * 100);
    const path = HERO_PATHS[me.faction][me.heroPath];
    const evolving = [0, 1, 2].some(i => canEvolve(i, kitView(me)));
    const call = me.relicOffer.length > 0 ? 'Chọn cổ vật!' : me.heroElements.length < elementRoom(view.night) ? 'Chọn nguyên tố!' : pathWaiting(me) ? 'Chọn chiêu cuối!' : evolving ? 'Chiêu tiến hóa được!' : '';
    setHtml(this.plate, `<div class="hero-line ${me.heroAlive ? '' : 'fallen'}" data-act="open" title="Mở bảng tướng (H)">
      <div class="hero-face">${unitPic(hero.id)}<span class="hero-level">${me.heroLevel}</span></div>
      <div class="hero-bars"><b>${esc(hero.name)}</b><small class="dim">${call ? `<span class="gold">${call}</span>` : path ? esc(path.name) : 'Tướng của bạn'}</small>
        <div class="bar"><div class="fill ${life < 35 ? 'low' : ''}" style="width:${life}%"></div><span>${me.heroAlive ? `${me.heroHp}/${me.heroMaxHp}` : `Hồi sinh sau ${me.heroCooldowns[0] ?? 0}s`}</span></div>
        <div class="xpline"><i style="width:${xp}%"></i></div></div>
      <div class="hero-side"><span class="dash ${me.dashIn > 0 ? 'wait' : ''}" title="Lướt">${icon('tornado')}<small>${me.dashIn > 0 ? `${me.dashIn}s` : 'Shift'}</small></span>
        <span class="up ${me.heroPoints + me.heroMastery > 0 || call ? 'ready' : ''}" title="${me.heroPoints} điểm chiêu, ${me.heroMastery} điểm tinh thông">${icon('upgrade')}<small>${me.heroPoints > 0 ? `${me.heroPoints} chiêu` : me.heroMastery > 0 ? `${me.heroMastery} chỉ số` : 'H'}</small></span></div></div>`);
    if (!this.sheet.hidden) this.renderSheet();
  }

  private renderSheet(): void {
    const { view, me } = this.ctx.state;
    if (!view || !me) return;
    const hero = heroOf(me.faction), paths = HERO_PATHS[me.faction], path = paths[me.heroPath];
    const can = me.heroMastery > 0 ? '' : locked('Hết điểm tinh thông. Cứ 2 cấp tướng được thêm 1 điểm.'), kit = kitView(me), own = HERO_KITS[me.faction];
    const traits = HERO_TRAITS.map(t => {
      const rank = me.heroRanks[t.id];
      const full = rank >= HERO_MAX_RANK;
      return `<div class="hero-trait">${icon(TRAIT_ICONS[t.id])}<b>${esc(t.name)}</b>${pips(rank, HERO_MAX_RANK)}
        <div class="dim">${esc(t.desc)}</div><button class="${full || can ? '' : 'primary'}" data-act="trait" data-arg="${t.id}" ${full ? locked('Chỉ số này đã tối đa.') : can}>${full ? 'Tối đa' : 'Nâng, 1 điểm'}</button></div>`;
    }).join('');
    const open = squadRules(me.faction, me.tech).sigils;
    const skills = Array.from({ length: HERO_SLOTS }, (_, i) => {
      const sk = heroSkill(me.faction, i, kit), rank = kit.ranks[i] ?? 0, evolutions = own.skills[i]?.evolutions, picked = kit.evolutions[i] ?? -1;
      const problem = learnProblem(i, kit, me.heroLevel, me.heroPoints), top = rank >= maxRank(i);
      const wait = sk ? '' : pathWaiting(me) ? 'Chọn một con đường ở phần trên để có chiêu cuối' : `Tướng cấp ${levelFor(ULTIMATE, 1)} thì chọn một con đường, mỗi con đường có một chiêu cuối riêng`;
      const learn = !sk || top ? '' : `<button class="learn-rank ${problem ? '' : 'primary'}" data-act="learn" data-arg="${i}" ${locked(problem)}>${problem ? esc(problem.replace(/\.$/, '')) : rank === 0 ? 'Học, 1 điểm' : 'Nâng bậc, 1 điểm'}</button>`;
      const evolve = !evolutions ? '' : `<div class="evolutions">${evolutions.map((e, k) => {
        const state = picked === k ? 'picked' : picked >= 0 ? 'lost' : canEvolve(i, kit) ? 'open' : '';
        return `<button class="${state}" data-act="evolve" data-arg="${i}:${k}" ${state === 'open' ? '' : 'disabled'}><b>${esc(e.name)}</b><span>${esc(e.desc)}</span></button>`;
      }).join('')}</div>${picked < 0 && rank < EVOLVE_RANK ? `<div class="dim">Bậc ${EVOLVE_RANK} thì chọn 1 trong 3 hướng tiến hóa.</div>` : ''}`;
      const owned = me.heroSigils[i] ?? [];
      const dots = Array.from({ length: MAX_SIGILS }, (_, k) => `<span class="hero-sigil ${owned[k] ? '' : 'empty'}" ${owned[k] ? `title="${esc(`${sigilDef(owned[k]).name}: ${sigilDef(owned[k]).gain}`)}"` : ''}>${owned[k] ? icon(`sigil-${owned[k]}`) : ''}</span>`).join('');
      const choices = this.slot === i ? `<div class="hero-choices">${heroSigilChoices(owned, open).map(id => { const s = sigilDef(id);
        return `<button data-act="sigil" data-arg="${id}" ${can}>${icon(`sigil-${id}`)}<b>${esc(s.name)}</b><span class="good">${esc(s.gain)}</span><span class="bad">${esc(s.loss)}</span></button>`; }).join('')}</div>` : '';
      return `<div class="hero-skill ${wait ? 'closed' : ''}">${skillIcon(sk, 'big')}<span class="slot-key">${heroKeys()[i].label}</span><b>${esc(sk?.name ?? 'Chiêu cuối')}</b> ${pips(rank, maxRank(i))}${learn}<div class="dim">${esc(wait || (sk?.desc ?? ''))}</div>${skillFacts(me, i)}${evolve}
        <div class="hero-sigils">${dots}${wait || rank === 0 || owned.length >= MAX_SIGILS ? '' : `<button data-act="slot" data-arg="${i}">${this.slot === i ? 'Thôi' : 'Khắc ấn'}</button>`}</div>${choices}</div>`;
    }).join('');
    const choose = pathWaiting(me) ? `<h4>Chọn một con đường để có chiêu cuối, không tốn điểm, không đổi lại được</h4><div class="hero-traits paths">${paths.map((p, i) =>
      `<div class="hero-trait">${skillIcon(p.ultimate)}<b>${esc(p.name)}</b><div class="dim">${esc(p.desc)}</div><div>Chiêu cuối, ${esc(p.ultimate.name)}: ${esc(p.ultimate.desc)}</div>
        <button class="primary" data-act="path" data-arg="${i}">Đi đường này</button></div>`).join('')}</div>` : '';
    const relics = me.relicOffer.length === 0 ? '' : `<h4>Chọn một cổ vật</h4><div class="hero-traits paths">${me.relicOffer.map((id, i) =>
      `<div class="hero-trait">${icon(`relic-${id}`)}<b>${esc(relicDef(id).name)}</b><div class="dim">${esc(relicDef(id).desc)}</div>
        <button class="primary" data-act="relic" data-arg="${i}">Lấy cổ vật này</button></div>`).join('')}</div>`;
    const elements = me.heroElements.length >= elementRoom(view.night) ? '' : `<h4>Chọn một nguyên tố cho mọi chiêu của tướng, không đổi lại được</h4><div class="hero-traits paths">${HERO_ELEMENTS.filter(e => !me.heroElements.includes(e.id)).map(e =>
      `<div class="hero-trait">${icon(`element-${e.id}`)}<b>${esc(e.name)}</b><div class="dim">${esc(e.skill)}</div><div>${esc(e.attack)}</div>
        <button class="primary" data-act="element" data-arg="${e.id}">Mang nguyên tố này</button></div>`).join('')}</div>`;
    const gear = [
      ...me.heroElements.map(id => ({ art: `element-${id}`, name: elementDef(id).name, desc: `${elementDef(id).skill}. ${elementDef(id).attack}` })),
      ...me.relics.map(id => ({ art: `relic-${id}`, name: relicDef(id).name, desc: relicDef(id).desc })),
    ].map(g => `<div class="hero-skill">${icon(g.art, 'big')}<b>${esc(g.name)}</b><div class="dim">${esc(g.desc)}</div></div>`).join('');
    const nextElement = ELEMENT_NIGHTS[me.heroElements.length];
    const hint = nextElement && view.night < nextElement ? `<div class="dim">Chọn nguyên tố ${me.heroElements.length > 0 ? 'thứ hai' : 'đầu tiên'} từ đêm ${nextElement}. Hạ chúa hang ngoài thành để lấy cổ vật.</div>` : '';
    setHtml(this.sheet, `<div class="table-head">${unitPic(hero.id, 'hero-big')}<div class="grow"><h2>${esc(hero.name)} · cấp ${me.heroLevel}${path ? ` · ${esc(path.name)}` : ''}</h2>
      <div class="dim"><b class="gold">${me.heroPoints}</b> điểm kỹ năng, <b class="gold">${me.heroMastery}</b> điểm tinh thông. Mỗi cấp được 1 điểm kỹ năng, mỗi 2 cấp thêm 1 điểm tinh thông. Tướng lên cấp khi quái chết, nhanh hơn khi tướng đứng gần và nhanh nhất khi tự tay hạ.</div></div><button data-act="close">Đóng (H)</button></div>
      ${choose}${relics}${elements}<h4>Chiêu</h4><div class="hero-skill">${skillIcon({ art: own.passive.art, fx: 'sigil-own' }, 'big')}<b>${esc(own.passive.name)}</b> <span class="dim">nội tại</span><div>${esc(own.passive.desc)}</div></div>${skills}<h4>Chỉ số, dùng điểm tinh thông</h4><div class="hero-traits">${traits}</div><h4>Nguyên tố và cổ vật</h4>${gear}${hint}`);
  }
}
