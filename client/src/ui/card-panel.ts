// Experience bar and the reward table: four cards, or three relics, and one is taken. Rewards wait until
// the player has a free hand; a lone player's match pauses while the table is open.
import type { MatchView, PlayerView } from '../../../shared/protocol.ts';
import { slotSkill, type Reward } from '../../../shared/squad-build.ts';
import { unitPic } from './art.ts';
import { cardText, housePart, squadLabel, type CardText } from './card-text.ts';
import { esc, h, hex, locked, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import { keyNote } from '../touch.ts';
import { RewardShow } from './reward-show.ts';
import type { UiContext } from './ui-context.ts';

/** New cards take no press for this long, so a double click cannot also take one nobody has read. */
const SETTLE_MS = 450;

export class CardPanel {
  readonly root = h('div', { id: 'cards-ui' });
  private ctx: UiContext;
  private bar = h('div', { id: 'xpbar', class: 'panel' });
  private table = h('div', { id: 'card-table', class: 'panel', hidden: true });
  private open = false;
  readonly reward = new RewardShow();
  /** The reward just taken, until the server confirms it by lowering the count. */
  private taken: { text: CardText; left: number } | null = null;
  private settled = 0;
  /** Job tier of each of my squads at the last update. */
  private tiers = new Map<number, number>();

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    this.root.append(this.bar, this.table, this.reward.root);
    onAction(this.root, (act, arg) => {
      switch (act) {
        case 'cards': this.toggle(); break;
        case 'close': this.close(); break;
        case 'pick': this.pick(Number(arg)); break;
        case 'reroll': ctx.send({ t: 'reroll' }); break;
        case 'pin': ctx.send({ t: 'pin', id: Number(arg) }); break;
        default:
      }
    });
  }

  private pick(index: number): void {
    const { view, me } = this.ctx.state, reward = me?.offer[index], now = performance.now();
    if (!view || !me || !reward || now < this.settled) return;
    this.settled = now + SETTLE_MS;
    this.taken = { text: cardText(reward, view.buildings, me.faction), left: me.rewards };
    this.ctx.send({ t: 'card', index });
  }

  /** Celebrates a reward once it is really spent, and a squad that has risen to a new job. */
  private celebrate(view: MatchView, me: PlayerView, myId: number): void {
    if (this.taken && me.rewards < this.taken.left) {
      const t = this.taken.text, changes = t.facts.map(f => `${f.name} ${f.from} ▸ ${f.to}`).join(', ');
      this.reward.show({ pic: t.pic, title: t.title, note: [t.who, changes || t.gain].filter(Boolean).join(': '), grand: false });
      this.settled = performance.now() + SETTLE_MS;
      this.taken = null;
    }
    const now = new Map<number, number>();
    for (const b of view.buildings) {
      if (b.owner !== myId || !b.build || !b.unit) continue;
      now.set(b.id, b.build.tier);
      // A squad not seen before has nothing to compare with, and picking the first job is no promotion.
      if (b.build.tier <= Math.max(1, this.tiers.get(b.id) ?? 9)) continue;
      const skill = slotSkill(b.build.slots[0]);
      this.reward.show({
        pic: unitPic(b.unit, '', b.build.tier), title: squadLabel(b), note: skill ? `Lên nghề! Chiêu chính: ${skill.name}` : 'Lên nghề!',
        grand: true,
      });
    }
    this.tiers = now;
  }

  toggle(): void { this.setOpen(!this.open); }

  get isOpen(): boolean { return this.open; }

  close(): boolean {
    const was = this.open;
    if (was) this.setOpen(false);
    return was;
  }

  private setOpen(on: boolean): void {
    // With nothing to choose the table would close at once, and only make the match stutter.
    if (on === this.open || (on && !this.ctx.state.me?.offer.length)) return;
    this.ctx.send({ t: 'pause', on });
    this.open = on;
    this.update();
  }

  update(): void {
    const { view, me, myId } = this.ctx.state;
    const playing = !!view && !!me && (view.phase === 'day' || view.phase === 'night');
    this.root.hidden = !playing;
    if (!view || !me || !playing) { this.open = false; this.table.hidden = true; this.taken = null; this.tiers.clear(); return; }
    this.celebrate(view, me, myId);
    // The last reward was just spent: hand the battlefield back.
    if (this.open && me.offer.length === 0) { this.setOpen(false); return; }
    const ready = me.offer.length > 0;
    setHtml(this.bar, `
      <div class="xp" title="Hạ quái để đầy thanh này, đầy thì được 1 lượt chọn thưởng"><div class="fill" style="width:${Math.round(me.xp * 100)}%"></div><span>${Math.round(me.xp * 100)}%</span></div>
      <button class="${ready ? 'primary ready' : ''}" data-act="cards" ${ready ? '' : locked(me.rewards > 0 ? 'Dựng một đội quân trước, rồi mới chọn thưởng được.' : 'Chưa có thưởng. Hạ quái để đầy thanh bên cạnh, hoặc hạ trùm.')}>${icon('card')}<span>Thưởng${keyNote('<small>C</small>')}</span>${me.rewards > 0 ? ` <b>${me.rewards}</b>` : ''}</button>`);
    this.table.hidden = !this.open;
    if (this.open) this.render(view, me, myId);
  }

  private render(view: MatchView, me: PlayerView, myId: number): void {
    const relics = me.offer[0].t === 'relic';
    const more = me.rewards > 1 ? ` Còn ${me.rewards - 1} lượt nữa sau lượt này.` : '';
    const mine = view.buildings.filter(b => b.owner === myId && b.build);
    const pins = mine.length < 2 ? '' : `<span class="dim">Ưu tiên đội:</span>${mine.map(b => `<button class="${me.pinned === b.id ? 'on' : ''}" data-act="pin" data-arg="${b.id}" title="${esc(squadLabel(b))}: có ít nhất 2 thẻ mỗi lượt">${unitPic(b.unit ?? '')}${esc(squadLabel(b))} <small>${housePart(b)}</small></button>`).join('')}`;
    setHtml(this.table, `<div class="table-head">${icon(relics ? 'chest' : 'card', 'head-pic')}<div><h2>${relics ? 'Chọn 1 cổ vật cho tướng' : 'Chọn 1 thẻ'}</h2><div class="dim">${more.trim()}${view.paused ? ' Trận đang tạm dừng.' : ''}</div></div>
        <button data-act="close">Để sau${keyNote(' (Esc)')}</button></div>
      <div class="card-row n${me.offer.length}">${me.offer.map((r, i) => this.card(r, i, view, me)).join('')}</div>
      ${relics ? '' : `<div class="table-foot">${pins}<button class="reroll" data-act="reroll" ${me.rerolls > 0 ? '' : locked('Hết lượt đổi thẻ hôm nay.')}>${icon('reroll')}Đổi thẻ khác (còn ${me.rerolls})</button></div>`}`);
  }

  /** Read from top to bottom: what kind, what it is, who gets it, what is won and what is lost. */
  private card(r: Reward, i: number, view: MatchView, me: PlayerView): string {
    const t = cardText(r, view.buildings, me.faction);
    return `<div class="build-card ${t.rare ? 'rare' : ''}" data-kind="${r.t}" data-act="pick" data-arg="${i}" style="--accent:${hex(t.color)}">
      <div class="kind">${t.kind}</div><div class="glyph">${t.pic}</div><h3>${esc(t.title)}</h3>
      ${t.who ? `<div class="whom">${r.t === 'rise' ? '' : t.face}<span>${esc(t.who)}</span></div>` : ''}
      <div class="gain">${esc(t.gain)}</div>${t.loss ? `<div class="loss">${esc(t.loss)}</div>` : ''}
      ${t.facts.length > 0 ? `<div class="facts">${t.facts.map(f => `<div><span>${f.name}</span><i>${esc(f.from)}</i> ▸ <b class="${f.good ? 'good' : 'bad'}">${esc(f.to)}</b></div>`).join('')}</div>` : ''}
      ${t.hint ? `<div class="hint">${esc(t.hint)}</div>` : ''}<div class="key">${i + 1}</div></div>`;
  }

  /** Number keys take a reward while the table is open. */
  key(index: number): boolean {
    if (!this.open) return false;
    this.pick(index);
    return true;
  }
}
