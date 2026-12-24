// Experience bar, the four-card table and job chests. Cards wait until the player
// has a free hand; a lone player's match pauses while the table is open.
import { LEGEND_NIGHT, fusionChoices, readyBranches, schoolOf, slotSkill, type SquadRef } from '../../../shared/squad-build.ts';
import { supportDef } from '../../../shared/building-catalog.ts';
import type { AdvancedJob } from '../../../shared/job-schools.ts';
import { sigilDef } from '../../../shared/sigil-catalog.ts';
import type { BuildingView, ChestUse, MatchView, PlayerView } from '../../../shared/protocol.ts';
import { unitPic } from './art.ts';
import { cardText, squadLabel, squadPlace, squadRef, type CardText } from './card-text.ts';
import { esc, h, hex, locked, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import { RewardShow } from './reward-show.ts';
import type { UiContext } from './ui-context.ts';

/** New cards take no press for this long, so a double click cannot also take one nobody has read. */
const SETTLE_MS = 450;

export class CardPanel {
  readonly root = h('div', { id: 'cards-ui' });
  private ctx: UiContext;
  private bar = h('div', { id: 'xpbar', class: 'panel' });
  private table = h('div', { id: 'card-table', class: 'panel', hidden: true });
  private open: 'cards' | 'chest' | null = null;
  readonly reward = new RewardShow();
  /** The card just taken, until the server confirms it by lowering the count. */
  private taken: { text: CardText; left: number } | null = null;
  private settled = 0;
  /** Job tier of each of my squads at the last update. */
  private tiers = new Map<number, number>();

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    this.root.append(this.bar, this.table, this.reward.root);
    onAction(this.root, (act, arg, el) => {
      switch (act) {
        case 'cards': this.toggle('cards'); break;
        case 'chest': this.toggle('chest'); break;
        case 'close': this.close(); break;
        case 'pick': this.pick(Number(arg)); break;
        case 'reroll': ctx.send({ t: 'reroll' }); break;
        case 'show': this.close(); ctx.state.select(Number(arg)); break;
        case 'pin': ctx.send({ t: 'pin', id: Number(arg) }); break;
        case 'use': ctx.send({ t: 'chest', id: Number(el.dataset.squad), use: arg as ChestUse, partner: Number(el.dataset.partner ?? -1) }); break;
        default:
      }
    });
  }

  private pick(index: number): void {
    const { view, me } = this.ctx.state, card = me?.offer[index], now = performance.now();
    if (!card || now < this.settled) return;
    this.settled = now + SETTLE_MS;
    if (view && me && card) this.taken = { text: cardText(card, view.buildings), left: me.pendingCards };
    this.ctx.send({ t: 'card', index });
  }

  /** Celebrates a card once it is really spent, and a squad that has risen to a new job. */
  private celebrate(view: MatchView, me: PlayerView, myId: number): void {
    if (this.taken && me.pendingCards < this.taken.left) {
      const t = this.taken.text, changes = t.facts.map(f => `${f.name} ${f.from} ▸ ${f.to}`).join(', ');
      this.reward.show({ pic: icon(t.icon), title: t.title, note: [t.squad || t.kind, changes || t.gain].filter(Boolean).join(': '), grand: false });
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
        pic: unitPic(b.unit, '', b.build.tier), title: squadLabel(b), note: skill ? `Lên nghề! Chiêu mới: ${skill.name}` : 'Lên nghề!',
        grand: true,
      });
    }
    this.tiers = now;
  }

  toggle(which: 'cards' | 'chest' = 'cards'): void {
    const next = this.open === which ? null : which;
    this.setOpen(next);
  }

  get isOpen(): boolean { return this.open !== null; }

  close(): boolean {
    const was = this.open !== null;
    if (was) this.setOpen(null);
    return was;
  }

  private setOpen(which: 'cards' | 'chest' | null): void {
    if ((this.open === null) !== (which === null)) this.ctx.send({ t: 'pause', on: which !== null });
    this.open = which;
    this.update();
  }

  update(): void {
    const { view, me, myId } = this.ctx.state;
    const playing = !!view && !!me && (view.phase === 'day' || view.phase === 'night');
    this.root.hidden = !playing;
    if (!view || !me || !playing) { this.open = null; this.taken = null; this.tiers.clear(); return; }
    this.celebrate(view, me, myId);
    // The last card or chest was just spent: hand the battlefield back.
    if ((this.open === 'cards' && me.offer.length === 0) || (this.open === 'chest' && me.chests === 0)) { this.setOpen(null); return; }
    const mine = view.buildings.filter(b => b.owner === myId && b.build);
    const refs = mine.map(b => squadRef(b, me)).filter((r): r is SquadRef => !!r);
    // A chest only calls for attention when some squad can really use it.
    const useful = me.chests > 0 && refs.some(r => this.jobOptions(r, refs, view.night).length > 0);
    setHtml(this.bar, `
      <div class="xp" title="Kinh nghiệm tới thẻ kế tiếp"><div class="fill"  style="width:${Math.round(me.xp * 100)}%"></div><span>Cấp ${me.cardLevel}</span></div>
      <button class="${me.offer.length > 0 ? 'primary ready' : ''}" data-act="cards" ${me.offer.length > 0 ? '' : locked('Chưa có lượt chọn thẻ. Hạ quái để thanh kinh nghiệm đầy thì được 1 lượt.')}>${icon('card')}<span>Thẻ<small>C</small></span>${me.pendingCards > 0 ? ` <b>${me.pendingCards}</b>` : ''}</button>
      <button class="${useful ? 'primary ready' : ''}" data-act="chest" title="${useful ? 'Có đội lên nghề được' : 'Chưa đội nào đủ điều kiện, rương cứ để dành'}" ${me.chests > 0 ? '' : locked('Chưa có rương. Hạ quái tinh anh thì được rương.')}>${icon('chest')}<span>Rương<small>V</small></span>${me.chests > 0 ? ` <b>${me.chests}</b>` : ''}</button>`);
    this.table.hidden = this.open === null;
    if (this.open === null) return;
    const head = (title: string, note: string, pic: string): string => `<div class="table-head">${icon(pic, 'head-pic')}<div><h2>${title}</h2><div class="dim">${note}${view.paused ? ' Trận đang tạm dừng.' : ''}</div></div>
      <button data-act="close">Để sau (Esc)</button></div>`;
    if (this.open === 'cards') {
      const cards = me.offer.map((c, i) => {
        const t = cardText(c, view.buildings);
        return `<div class="build-card ${t.rare ? 'rare' : ''}" data-kind="${c.t}" data-act="pick" data-arg="${i}" style="--accent:${hex(t.color)}">
          <div class="kind">${t.kind}</div><div class="glyph">${icon(t.icon)}${this.squadPic(c.t === 'gold' ? -1 : c.squad)}</div>
          <h3>${esc(t.title)}</h3><div class="squad">${esc(t.squad)}</div>
          ${t.about ? `<div class="about">${esc(t.about)}</div>` : ''}<div class="gain">${esc(t.gain)}</div>${t.loss ? `<div class="loss">${esc(t.loss)}</div>` : ''}
          ${t.facts.length > 0 ? `<div class="facts">${t.facts.map(f => `<div><span>${f.name}</span><i>${esc(f.from)}</i> ▸ <b class="${f.good ? 'good' : 'bad'}">${esc(f.to)}</b></div>`).join('')}</div>` : ''}${t.hint ? `<div class="hint">${esc(t.hint)}</div>` : ''}
          <div class="key">${i + 1}</div></div>`;
      }).join('');
      const pins = mine.map(b => `<button class="${me.pinned === b.id ? 'on' : ''}" data-act="pin" data-arg="${b.id}">${esc(squadLabel(b))}</button>`).join('');
      setHtml(this.table, `${head('Chọn 1 trong 4 thẻ', `Mỗi thẻ làm chiêu của một đội khác đi. Còn ${me.pendingCards} lượt chọn.`, 'card')}
        <div class="card-row">${cards}</div>
        <div class="table-foot"><span class="dim">Ưu tiên đội (ít nhất 2 thẻ mỗi lượt):</span>${pins}
          <button data-act="reroll" ${me.rerolls > 0 ? '' : locked('Hết lượt đổi thẻ.')}>${icon('reroll')}Đổi thẻ (còn ${me.rerolls})</button></div>`);
      return;
    }
    const offers = refs.map(r => this.chestOptions(r, refs, view.night)).join('');
    setHtml(this.table, `${head('Rương lên nghề', `${useful ? 'Chọn đội để lên nghề, mỗi lần tốn 1 rương.' : 'Chưa đội nào đủ điều kiện. Rương không mất, cứ để dành.'} Bạn có ${me.chests} rương.`, 'chest')}
      <div class="chest-list">${offers}</div>
      <div class="table-foot"><button data-act="use" data-arg="cards" data-squad="-1">${icon('card')}Đổi 1 rương lấy 2 lượt chọn thẻ</button></div>`);
  }

  private squadPic(id: number): string {
    const unit = this.ctx.state.view?.buildings.find(b => b.id === id)?.unit;
    return unit ? unitPic(unit) : '';
  }

  /** The jobs one squad could rise to with a chest right now. */
  private jobOptions(r: SquadRef, all: SquadRef[], night: number): string[] {
    const school = schoolOf(r.unit.id);
    const button = (use: ChestUse, name: string, desc: string, fx: string, partner = -1): string =>
      `<div class="job-option" data-act="use" data-arg="${use}" data-squad="${r.id}" data-partner="${partner}">${icon(fx)}<div><b>${esc(name)}</b><span>${esc(desc)}</span></div></div>`;
    const options: string[] = [];
    if (school) {
      for (const i of readyBranches(r)) options.push(button(i === 0 ? 'branch0' : 'branch1', school.advanced[i].job, `${school.advanced[i].skill.name}: ${school.advanced[i].skill.desc}`, school.advanced[i].skill.fx));
      const evo = r.build.slots[0].evo;
      if (night >= LEGEND_NIGHT && r.build.tier === 2 && typeof evo === 'number') {
        const other = school.advanced[evo === 0 ? 1 : 0];
        options.push(button('pure', 'Đi thuần', `Học thêm ${other.skill.name}: ${other.skill.desc}`, other.skill.fx));
      }
      if (night >= LEGEND_NIGHT) {
        for (const c of fusionChoices(r, all)) {
          const partner = this.ctx.state.view!.buildings.find(x => x.id === c.partner);
          options.push(button('fuse', `Dung hợp: ${c.fusion.job}`, `Nhập với ${partner ? squadLabel(partner) : ''}. ${c.fusion.skill.name}: ${c.fusion.skill.desc}`, c.fusion.skill.fx, c.partner));
        }
      }
    }
    return options;
  }

  /** What one squad could become with a chest, or what it still misses. */
  private chestOptions(r: SquadRef, all: SquadRef[], night: number): string {
    const b = this.ctx.state.view!.buildings.find(x => x.id === r.id)!;
    const school = schoolOf(r.unit.id), options = this.jobOptions(r, all, night);
    const missing = r.build.tier === 0 ? `<div class="${b.level >= 2 ? 'good' : ''}">${b.level >= 2 ? '✓' : '○'} Nâng nhà lên cấp 2 (đang cấp ${b.level})</div><div>○ Chọn nghề cho đội</div>`
      : r.build.tier === 1 && school ? this.stepsToRise(b, r, school.advanced)
        : r.build.tier === 2 ? `Nghề huyền thoại mở từ đêm ${LEGEND_NIGHT}.` : 'Đã là nghề huyền thoại.';
    return `<div class="chest-squad"><h4>${unitPic(r.unit.id, '', r.build.tier)}<span>${esc(squadLabel(b))}<small>${esc(squadPlace(b))}</small></span><button data-act="show" data-arg="${b.id}">Mở nhà</button></h4>${options.join('') || `<div class="dim">${missing}</div>`}</div>`;
  }

  /** The three things an advanced job asks for, ticked off one by one. */
  private stepsToRise(b: BuildingView, r: SquadRef, jobs: ReadonlyArray<AdvancedJob>): string {
    const cut = r.build.slots[0].sigils, line = (ok: boolean, text: string): string => `<div class="${ok ? 'good' : ''}">${ok ? '✓' : '○'} ${text}</div>`;
    return line(b.level >= 3, `Nhà cấp 3 (đang cấp ${b.level})`) + line(cut.length >= 3, `3 khắc ấn ở chiêu chính (đang có ${Math.min(3, cut.length)})`)
      + line(jobs.some(j => cut.includes(j.catalyst)), jobs.map(j => `ấn <b>${esc(sigilDef(j.catalyst).name)}</b> để thành ${esc(j.job)}`).join(', hoặc '))
      // Three marks are all a skill can hold, so the wrong three need the forge that trades them.
      + (cut.length >= 3 && !jobs.some(j => cut.includes(j.catalyst)) ? `<div class="gold">Đã đầy ấn: xây ${esc(supportDef('sigil_forge')?.name ?? '')} để chuyển bớt một ấn sang đội khác.</div>` : '');
  }

  /** Number keys pick a card while the table is open. */
  key(index: number): boolean {
    if (this.open !== 'cards') return false;
    this.pick(index);
    return true;
  }
}
