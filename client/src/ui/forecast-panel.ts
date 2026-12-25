// What the coming night brings and what to do about it, one line each: first the strikes, small packs
// that each go for one thing, then every other kind that asks for something special. A press on a line
// opens a card beside the column: the harm, what already answers it, what is missing, what gold buys.
import { AGES, ageOf } from '../../../shared/ages.ts';
import { findActor } from '../../../shared/actor-catalog.ts';
import { supportDef } from '../../../shared/building-catalog.ts';
import { SIDE_NAMES, TOTAL_NIGHTS } from '../../../shared/game-constants.ts';
import type { MatchView } from '../../../shared/protocol.ts';
import { jobName } from '../../../shared/squad-build.ts';
import { prepCost, strikeDef, strikeGuard, type StrikeId } from '../../../shared/strikes.ts';
import { scoutCost, type ScoutWhat } from '../../../shared/scouting.ts';
import { bossGuide } from '../../../shared/boss-guide.ts';
import { TERRAIN } from '../../../shared/terrain-sides.ts';
import { ANSWERS, HARMS, STRIKE_HARM, threatsTonight, type ThreatRow } from '../../../shared/threats.ts';
import { eventDef, HORDES } from '../../../shared/wave-table.ts';
import { unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { esc, h, hex, locked, onAction, setHtml } from './dom-helpers.ts';
import type { UiContext } from './ui-context.ts';

type Strike = MatchView['forecast']['strikes'][number];

/** The houses behind a guard, equal ones counted together. */
function namesOf(view: MatchView, ids: number[]): string {
  const counts = new Map<string, number>();
  for (const b of view.buildings) {
    if (!ids.includes(b.id)) continue;
    const unit = b.unit ? findActor(b.unit) : undefined;
    const name = !unit ? supportDef(b.kind)?.name ?? '' : b.build ? jobName(unit, b.build) : unit.name;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, n]) => (n > 1 ? `${n} ${name}` : name)).join(', ');
}

const sign = (ready: boolean): string => `<i class="${ready ? '' : 'lack'}">${ready ? '✓' : '!'}</i>`;
const line = (ok: boolean, name: string, note: string): string => `<li class="${ok ? '' : 'lack'}">${esc(name)}<small>${esc(note)}</small></li>`;

export class ForecastPanel {
  readonly root = h('div', { id: 'forecast', class: 'panel' });
  onExpedition: () => void = () => {};
  private ctx: UiContext;
  /** The player's own choice for this phase; null follows the phase (open by day, folded at night). */
  private choice: boolean | null = null;
  private phase = '';
  /** The strike, kind, boss or piece of land whose card is shown. */
  private opened = '';

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      if (act === 'expedition') { this.onExpedition(); return; }
      if (act === 'prep') { this.ctx.send({ t: 'prep', id: arg as StrikeId }); return; }
      if (act === 'scout') { this.ctx.send({ t: 'scout', what: arg as ScoutWhat }); return; }
      if (act === 'open') this.opened = this.opened === arg ? '' : arg;
      else { this.choice = !this.folded(); this.opened = ''; }
      this.update();
    });
    // A press anywhere else puts the card away.
    document.addEventListener('pointerdown', ev => {
      if (!this.opened || this.root.contains(ev.target as Node)) return;
      this.opened = '';
      this.update();
    }, true);
  }

  private folded(): boolean {
    return this.choice ?? this.phase === 'night';
  }

  update(): void {
    const view = this.ctx.state.view;
    this.root.hidden = !view || (view.phase !== 'day' && view.phase !== 'night');
    if (!view || this.root.hidden) return;
    if (view.phase !== this.phase) { this.phase = view.phase; this.choice = null; this.opened = ''; }
    const folded = this.folded(), { hordes, forecast: f, night } = view;
    // Folded, the header still says what kinds of harm are on their way.
    const harms = folded ? `<span class="head-harms">${f.strikes.map(s => icon(`harm-${STRIKE_HARM[s.id]}`)).join('')}</span>` : '';
    const head = `<div class="fold-head" data-act="fold">${icon('moon')}<b>${view.phase === 'day' ? 'Đêm tới' : 'Đêm nay'}</b>${harms}${folded && (!f.scouted || f.hidden) ? '<span class="unknown" title="Còn tin chưa dò">?</span>' : ''}<span class="arrow ${folded ? '' : 'open'}"></span></div>`;
    if (folded) { setHtml(this.root, head); return; }

    const age = AGES[ageOf(night)];
    const next = night + 1 <= TOTAL_NIGHTS && ageOf(night + 1) > ageOf(night) ? AGES[ageOf(night + 1)] : null;
    const event = f.event ? eventDef(f.event) : null;
    const kinds = threatsTonight(view, this.ctx.state.myId);
    const bosses = f.bosses.map(id => `<div class="boss" data-act="open" data-arg="boss:${id}">${unitPic(id)}<div><small>Trùm · xem cách đánh</small><b>${esc(findActor(id)?.name ?? '')}</b></div></div>`).join('');
    const strike = f.strikes.find(s => `strike:${s.id}` === this.opened), kind = kinds.find(r => r.def.id === this.opened);
    const boss = f.bosses.find(id => `boss:${id}` === this.opened), land = TERRAIN.find(t => `land:${t.side}` === this.opened);
    setHtml(this.root, `${head}
      ${view.phase === 'day' && !this.ctx.state.me?.visit.site && (!f.scouted || f.hidden) ? `<button class="explore" data-act="expedition">${icon('hero')}${this.ctx.state.me?.visit.destination ? 'Tướng đang đi dò' : 'Tướng đi dò miễn phí'}</button>` : ''}
      ${!f.scouted ? `<div class="unknown">Chưa rõ hướng tấn công.</div>${this.scoutButton(view, 'horde', 'Dò bầy quái')}` : ''}
      ${this.hiddenRow(view)}
      ${f.strikes.length > 0 ? `<h4>Mũi đánh</h4>${f.strikes.map(s => this.strikeRow(view, s)).join('')}` : ''}
      ${bosses}
      ${view.phase === 'day' && view.attackSides.length > 0 ? `<h4>Địa hình</h4>${view.attackSides.map(s => this.landRow(s)).join('')}` : ''}
      ${event ? `<div class="night-event" data-icon="event-${event.id}"><b>${esc(event.name)}</b> ${esc(event.desc)}<div class="dim">${esc(event.advice)}</div></div>` : ''}
      ${f.elites > 0 ? `<div class="elites">${icon('chest')}${f.elites} tinh anh, hạ được thì có rương</div>` : ''}
      <h4>Bầy quái ${hordes.slice(0, night >= 3 ? 2 : 1).map(id => `<span style="color:${hex(HORDES[id].color)}">${esc(HORDES[id].name)}</span>`).join(' và ')}</h4>
      ${f.scouted ? kinds.map(r => this.kindRow(r)).join('') : ''}
      <div class="dim">Thời đại ${esc(age.name)}${next ? `, sáng mai lên ${esc(next.name)}` : ''}</div>
      ${strike ? this.strikeCard(view, strike) : kind ? this.kindCard(kind) : boss ? this.bossCard(boss) : land ? this.landCard(land.side) : ''}`);
  }

  /** What is only known by number: how many forces nobody has seen yet. */
  private hiddenRow(view: MatchView): string {
    const n = view.forecast.hidden;
    if (n === 0) return '';
    return `<div class="unknown">${view.phase === 'day' ? `Còn ${n} mũi đánh chưa dò.` : `Còn ${n} mũi đánh chưa lộ mặt.`}</div>${view.phase === 'day' ? this.scoutButton(view, 'strike', 'Dò một mũi đánh') : ''}`;
  }

  private scoutButton(view: MatchView, what: ScoutWhat, text: string): string {
    const cost = scoutCost(what, view.night, view.players.length), gold = this.ctx.state.me?.gold ?? 0;
    return `<button class="scout" data-act="scout" data-arg="${what}" ${locked(gold < cost ? `Thiếu ${cost - gold} vàng (cần ${cost}).` : null)}>${text}<em>${icon('gold')}${cost}</em></button>`;
  }

  private landRow(side: number): string {
    const def = TERRAIN[side];
    return `<div class="kind ${this.opened === `land:${side}` ? 'on' : ''}" style="--harm:#9fd48a"><div class="kind-row" data-act="open" data-arg="land:${side}">${icon(def.icon)}
      <span>${esc(def.name)}<small>${esc(def.act)}</small><small class="dim">Mặt ${SIDE_NAMES[def.side]}</small></span></div></div>`;
  }

  private landCard(side: number): string {
    const def = TERRAIN[side];
    return `<div class="brief panel" style="--harm:#9fd48a">
      <div class="brief-head">${icon(def.icon)}<span><b>${esc(def.name)}</b><small>Mặt ${SIDE_NAMES[def.side]}</small></span><button data-act="open" data-arg="land:${side}" title="Đóng">✕</button></div>
      <h5>Đầu đêm, đất này giúp quái</h5><p>${esc(def.harm)}</p>
      <h5>${esc(def.act)} để đất giúp ta</h5><p>${esc(def.gain)}</p>
      <small class="dim">Ban đêm bấm "${esc(def.act)}" ở bảng Địa hình. Tướng chạy ra vòng sáng ngoài thành và đứng đó 2 giây. Càng đông quái trên đất đó lúc ấy thì càng lời. Sáng ra đất trở lại như cũ.</small></div>`;
  }

  private bossCard(id: string): string {
    const g = bossGuide(id);
    if (!g) return '';
    return `<div class="brief panel" style="--harm:#ff8a78">
      <div class="brief-head">${unitPic(id)}<span><b>${esc(findActor(id)?.name ?? '')}</b><small>${esc(g.goal)}</small></span><button data-act="open" data-arg="boss:${id}" title="Đóng">✕</button></div>
      <h5>Điểm yếu</h5><p>${esc(g.weak)} Lúc nó hở, mọi đòn đau hơn 50%.</p>
      <h5>Chiêu và cách tránh</h5><ul class="moves">${g.moves.map(([name, answer]) => `<li>${esc(name)}<small>${esc(answer)}</small></li>`).join('')}</ul>
      ${g.land ? `<h5>Với địa hình</h5><p>${esc(g.land)}</p>` : ''}</div>`;
  }

  private strikeRow(view: MatchView, { id, side, count }: Strike): string {
    const harm = STRIKE_HARM[id], { have, need } = strikeGuard(id, view), bought = view.preps.includes(id);
    return `<div class="kind strike ${this.opened === `strike:${id}` ? 'on' : ''}" style="--harm:${hex(HARMS[harm].color)}"><div class="kind-row" data-act="open" data-arg="strike:${id}">${icon(`harm-${harm}`)}
      <span>${esc(strikeDef(id).name)}<small>${esc(HARMS[harm].name)}</small><small class="dim">${SIDE_NAMES[side]}, ${count} con</small></span>${sign(bought || have >= need)}</div></div>`;
  }

  private kindRow({ def, count, threat, ready }: ThreatRow): string {
    const harm = HARMS[threat.harm];
    return `<div class="kind ${this.opened === def.id ? 'on' : ''}" style="--harm:${hex(harm.color)}"><div class="kind-row" data-act="open" data-arg="${def.id}">${unitPic(def.id)}
      <span>${esc(def.name)} <b>${count}</b><small>${esc(harm.name)}</small></span>${sign(ready)}</div></div>`;
  }

  private strikeCard(view: MatchView, { id, side, count }: Strike): string {
    const def = strikeDef(id), harm = STRIKE_HARM[id], { have, need, who } = strikeGuard(id, view);
    const part = Math.min(1, have / Math.max(1, need)), bought = view.preps.includes(id);
    const word = part >= 1 ? 'Đủ sức chống' : part >= 0.5 ? 'Chống được một phần' : 'Chưa chống nổi';
    const cost = this.ctx.state.me?.visit.freePrep ? 0 : prepCost(view.night, view.players.length), gold = this.ctx.state.me?.gold ?? 0;
    const why = view.phase !== 'day' ? 'Chỉ chuẩn bị được vào ban ngày.' : gold < cost ? `Thiếu ${cost - gold} vàng (cần ${cost}).` : null;
    const prep = `${icon(`prep-${id}`)}<span><b>${esc(def.prep.name)}</b><small>${esc(def.prep.desc)}</small></span>`;
    return `<div class="brief panel" style="--harm:${hex(HARMS[harm].color)}">
      <div class="brief-head">${icon(`harm-${harm}`)}<span><b>${esc(def.name)}</b><small>${esc(HARMS[harm].name)}. Mặt ${SIDE_NAMES[side]}, ${count} con</small></span>
        <button data-act="open" data-arg="strike:${id}" title="Đóng">✕</button></div>
      <div class="faces">${def.units.map(u => unitPic(u[0])).join('')}<p>${esc(def.harm)}</p></div>
      <h5>Cách 1: quân và nhà của thành</h5>
      <div class="guard ${part >= 1 ? 'full' : part >= 0.5 ? 'fair' : ''}"><i style="width:${Math.round(part * 100)}%"></i><span>${word} (${have}/${need} cấp nhà)</span></div>
      <ul>${who.length ? line(true, 'Đang có', namesOf(view, who)) : ''}${part < 1 ? line(false, 'Cần thêm', def.answer) : ''}</ul>
      <small class="dim">Tướng và đúng loại trên gây đủ sát thương. Các loại khác chỉ gây khoảng một phần ba.</small>
      <h5>${cost ? 'Cách 2: mua cho riêng đêm nay' : 'Cách 2: dùng quà Chiến trường cũ'}</h5>
      ${bought ? `<div class="bought">${prep}</div><small class="done">Đã mua, cả thành được hưởng</small>` : `<button class="prep" data-act="prep" data-arg="${id}" ${locked(why)}>${prep}<em>${cost ? icon('gold') + cost : 'Miễn phí'}</em></button>`}</div>`;
  }

  private kindCard({ def, count, threat, answers }: ThreatRow): string {
    const harm = HARMS[threat.harm];
    return `<div class="brief panel" style="--harm:${hex(harm.color)}">
      <div class="brief-head">${icon(`harm-${threat.harm}`)}<span><b>${esc(def.name)}</b><small>${esc(harm.name)}. ${count} con</small></span>
        <button data-act="open" data-arg="${def.id}" title="Đóng">✕</button></div>
      <div class="faces">${unitPic(def.id)}<p>${esc(threat.how)}</p></div>
      <h5>Cách chống, tốt nhất ở trên</h5>
      <ul>${answers.map(a => line(!!a.by, ANSWERS[a.id].name, a.by ? `Đang có: ${a.by}` : `Thiếu: ${ANSWERS[a.id].get}`)).join('')}</ul></div>`;
  }
}
