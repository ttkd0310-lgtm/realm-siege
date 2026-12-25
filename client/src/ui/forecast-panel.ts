// What the coming night brings and what to do about it, one line each: first the strikes, small packs
// that each go for one thing, then every other kind that asks for something special. A press on a line
// opens a card beside the column: the harm, what already answers it, what is missing, what gold buys.
import { AGES, ageOf } from '../../../shared/ages.ts';
import { findActor } from '../../../shared/actor-catalog.ts';
import { supportDef } from '../../../shared/building-catalog.ts';
import { SIDE_NAMES, TOTAL_NIGHTS, type Side } from '../../../shared/game-constants.ts';
import type { MatchView } from '../../../shared/protocol.ts';
import { jobName } from '../../../shared/squad-build.ts';
import { prepCost, strikeDef, strikeGuard, type StrikeId } from '../../../shared/strikes.ts';
import { scoutCost, type ScoutWhat } from '../../../shared/scouting.ts';
import { bossGuide } from '../../../shared/boss-guide.ts';
import { FOIL_SECONDS, plotBounty, plotDef, trapCost, type PlotView } from '../../../shared/plots.ts';
import { ANSWERS, HARMS, STRIKE_HARM, threatsTonight, type ThreatRow } from '../../../shared/threats.ts';
import { eventDef, HORDES } from '../../../shared/wave-table.ts';
import { unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { esc, h, hex, locked, onAction, setHtml } from './dom-helpers.ts';
import { heroToPlot, plotIcon, plotName, plotWord } from './plot-bar.ts';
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
  /** The strike, kind, boss or plot whose card is shown. */
  private opened = '';

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      if (act === 'expedition') { this.onExpedition(); return; }
      if (act === 'prep') { this.ctx.send({ t: 'prep', id: arg as StrikeId }); return; }
      if (act === 'scout') { this.ctx.send({ t: 'scout', what: arg as ScoutWhat }); return; }
      if (act === 'plot-hero') { heroToPlot(this.ctx, Number(arg)); this.opened = ''; this.update(); return; }
      if (act === 'trap') { this.ctx.send({ t: 'plot', side: Number(arg) as Side, how: 'trap', id: -1 }); return; }
      if (act === 'ambush') { const [side, id] = arg.split(':').map(Number); this.ctx.send({ t: 'plot', side: side as Side, how: 'ambush', id }); return; }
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

  /** Unfolds and opens one card: 'strike:<id>', 'plot:<side>'. */
  show(card = ''): void {
    this.choice = false;
    this.opened = card;
    this.update();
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
    const harms = folded ? `<span class="head-harms">${f.strikes.map(s => icon(`harm-${STRIKE_HARM[s.id]}`)).join('')}${view.plots.filter(p => p.stage !== 'foiled').map(plotIcon).join('')}</span>` : '';
    const head = `<div class="fold-head" data-act="fold">${icon('moon')}<b>${view.phase === 'day' ? 'Đêm tới' : 'Đêm nay'}</b>${harms}${folded && (!f.scouted || f.hidden) ? '<span class="unknown" title="Còn tin chưa dò">?</span>' : ''}<span class="arrow ${folded ? '' : 'open'}"></span></div>`;
    if (folded) { setHtml(this.root, head); return; }

    const age = AGES[ageOf(night)];
    const next = night + 1 <= TOTAL_NIGHTS && ageOf(night + 1) > ageOf(night) ? AGES[ageOf(night + 1)] : null;
    const event = f.event ? eventDef(f.event) : null;
    const kinds = threatsTonight(view, this.ctx.state.myId);
    const bosses = f.bosses.map(id => `<div class="boss" data-act="open" data-arg="boss:${id}">${unitPic(id)}<div><small>Trùm · xem cách đánh</small><b>${esc(findActor(id)?.name ?? '')}</b></div></div>`).join('');
    const strike = f.strikes.find(s => `strike:${s.id}` === this.opened), kind = kinds.find(r => r.def.id === this.opened);
    const boss = f.bosses.find(id => `boss:${id}` === this.opened), plot = view.plots.find(p => `plot:${p.side}` === this.opened);
    // The plots come first: they can only be stopped by day, and a low window shows no more than the top of this panel.
    setHtml(this.root, `${head}
      ${view.plots.length > 0 ? `<h4>Âm mưu ngoài thành</h4>${view.plots.map(p => this.plotRow(p)).join('')}` : ''}
      ${view.phase === 'day' && !this.ctx.state.me?.visit.site && this.ctx.state.me?.visit.plot === null && (!f.scouted || f.hidden) ? `<button class="explore" data-act="expedition">${icon('hero')}${this.ctx.state.me?.visit.destination ? 'Tướng đang đi dò' : 'Tướng đi dò miễn phí'}</button>` : ''}
      ${!f.scouted ? `<div class="unknown">Chưa rõ hướng tấn công.</div>${this.scoutButton(view, 'horde', 'Dò bầy quái')}` : ''}
      ${this.hiddenRow(view)}
      ${f.strikes.length > 0 ? `<h4>Mũi đánh</h4>${f.strikes.map(s => this.strikeRow(view, s)).join('')}` : ''}
      ${bosses}
      ${event ? `<div class="night-event" data-icon="event-${event.id}"><b>${esc(event.name)}</b> ${esc(event.desc)}<div class="dim">${esc(event.advice)}</div></div>` : ''}
      ${f.elites > 0 ? `<div class="elites">${icon('skull')}${f.elites} tinh anh, mỗi con một kiểu khó chịu</div>` : ''}
      <h4>Bầy quái ${hordes.slice(0, night >= 3 ? 2 : 1).map(id => `<span style="color:${hex(HORDES[id].color)}">${esc(HORDES[id].name)}</span>`).join(' và ')}</h4>
      ${f.scouted ? kinds.map(r => this.kindRow(r)).join('') : ''}
      <div class="dim">Thời đại ${esc(age.name)}${next ? `, sáng mai lên ${esc(next.name)}` : ''}</div>
      ${strike ? this.strikeCard(view, strike) : kind ? this.kindCard(kind) : boss ? this.bossCard(boss) : plot ? this.plotCard(view, plot) : ''}`);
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

  private plotRow(p: PlotView): string {
    const ready = p.trap || p.ambush >= 0 || p.stage === 'foiled' || p.stage === 'broken';
    const word = p.stage !== 'trace' ? plotWord(p) : p.trap && p.ambush >= 0 ? 'đã có bẫy và mai phục' : p.trap ? 'đã đặt bẫy' : p.ambush >= 0 ? 'có đội mai phục' : p.id ? 'chưa ai chặn' : 'chưa rõ là gì';
    return `<div class="kind strike ${this.opened === `plot:${p.side}` ? 'on' : ''}" style="--harm:#ffb74a"><div class="kind-row" data-act="open" data-arg="plot:${p.side}">${plotIcon(p)}
      <span>${esc(plotName(p))}<small>${esc(word)}, mặt ${SIDE_NAMES[p.side]}</small></span>${sign(ready)}</div></div>`;
  }

  private plotCard(view: MatchView, p: PlotView): string {
    const me = this.ctx.state.me!, def = p.id ? plotDef(p.id) : null, day = view.phase === 'day' && p.stage === 'trace';
    const head = `<div class="brief panel" style="--harm:#ffb74a">
      <div class="brief-head">${plotIcon(p)}<span><b>${esc(plotName(p))}</b><small>Mặt ${SIDE_NAMES[p.side]}${day ? '' : `, ${esc(plotWord(p))}`}</small></span><button data-act="open" data-arg="plot:${p.side}" title="Đóng">✕</button></div>`;
    const busy = !me.heroAlive ? 'Tướng đang hồi sinh.' : me.visit.site !== null || me.visit.plot !== null ? 'Hôm nay tướng đã đi một chuyến rồi.' : null;
    const hero = `<button class="prep" data-act="plot-hero" data-arg="${p.side}" ${locked(busy)}>${icon('hero')}<span><b>Tướng ra phá tận gốc</b><small>Đứng ở đó ${FOIL_SECONDS} giây là xong. Mất chuyến đi ngoại thành hôm nay.</small></span></button>`;
    if (!def) {
      return `${head}<p>Có kẻ lảng vảng ngoài đó cả buổi sáng. Đêm nay chúng sẽ quay lại làm cho xong, mà chưa biết là làm gì.</p>
        <h5>Trả vàng để biết là gì</h5>${this.scoutButton(view, 'plot', 'Dò dấu vết')}<small class="dim">Biết rồi mới đặt bẫy hay mai phục được.</small>
        <h5>Hoặc khỏi cần biết</h5>${hero}</div>`;
    }
    const harm = `<p>${esc(def.trace)}</p><h5>Nếu để chúng làm xong</h5><p>${esc(def.harm)} ${esc(def.after)}</p>`;
    if (!day) return `${head}${harm}</div>`;
    const cost = me.visit.freePrep ? 0 : trapCost(view.night, view.players.length);
    const trap = `${icon('prep-sappers')}<span><b>${esc(def.trap.name)}</b><small>${esc(def.trap.desc)}</small></span>`;
    const squads = view.buildings.filter(b => b.owner === me.id && b.unit && b.size > 0).flatMap(b => {
      const unit = findActor(b.unit!)!;
      if (unit.cls !== 'melee' || unit.flying) return [];
      const on = p.ambush === b.id;
      return [`<button class="${on ? 'on' : ''}" data-act="ambush" data-arg="${p.side}:${on ? -1 : b.id}">${on ? '✓ ' : ''}${esc(b.build ? jobName(unit, b.build) : unit.name)} <small>cấp ${b.level}</small></button>`];
    });
    const other = p.ambush >= 0 && !view.buildings.some(b => b.id === p.ambush && b.owner === me.id);
    return `${head}${harm}
      <h5>Cách 1: mất chuyến đi</h5>${hero}
      <h5>Cách 2: cho một đội mai phục</h5>
      ${other ? '<small class="done">Đội của đồng đội đang nấp ở đó</small>' : squads.length > 0 ? `<div class="lurk">${squads.join('')}</div>` : '<small class="dim">Cần có đội cận chiến.</small>'}
      <small class="dim">Đội nấp sẵn ở đó, đợi chúng tới thì nhảy ra: chúng choáng và ăn đòn đau hơn 60%. Xong việc đội mới về giữ cổng.</small>
      <h5>${cost ? 'Cách 3: đặt bẫy' : 'Cách 3: đặt bẫy bằng quà Chiến trường cũ'}</h5>
      ${p.trap ? `<div class="bought">${trap}</div><small class="done">Đã đặt. Đêm xuống, đợi chúng đứng đông rồi bấm Giật bẫy.</small>` : `<button class="prep" data-act="trap" data-arg="${p.side}" ${locked(me.gold < cost ? `Thiếu ${cost - me.gold} vàng (cần ${cost}).` : null)}>${trap}<em>${cost ? icon('gold') + cost : 'Miễn phí'}</em></button>`}
      <small class="dim">Không chuẩn bị gì thì đêm phải xông ra đánh toán thợ. Diệt hết trước khi chúng xong, mỗi người được ${plotBounty(view.night)} vàng.</small></div>`;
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
