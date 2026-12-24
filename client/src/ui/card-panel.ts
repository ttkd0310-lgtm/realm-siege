// Experience bar, the four-card table and job chests. Cards wait until the player
// has a free hand; a lone player's match pauses while the table is open.
import { LEGEND_NIGHT, fusionChoices, readyBranches, schoolOf, type SquadRef } from '../../../shared/squad-build.ts';
import type { ChestUse } from '../../../shared/protocol.ts';
import { unitPic } from './art.ts';
import { cardText, squadLabel, squadRef } from './card-text.ts';
import { esc, h, hex, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

export class CardPanel {
  readonly root = h('div', { id: 'cards-ui' });
  private ctx: UiContext;
  private bar = h('div', { id: 'xpbar', class: 'panel' });
  private table = h('div', { id: 'card-table', class: 'panel', hidden: true });
  private open: 'cards' | 'chest' | null = null;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    this.root.append(this.bar, this.table);
    onAction(this.root, (act, arg, el) => {
      switch (act) {
        case 'cards': this.toggle('cards'); break;
        case 'chest': this.toggle('chest'); break;
        case 'close': this.close(); break;
        case 'pick': ctx.send({ t: 'card', index: Number(arg) }); break;
        case 'reroll': ctx.send({ t: 'reroll' }); break;
        case 'pin': ctx.send({ t: 'pin', id: Number(arg) }); break;
        case 'use': ctx.send({ t: 'chest', id: Number(el.dataset.squad), use: arg as ChestUse, partner: Number(el.dataset.partner ?? -1) }); break;
        default:
      }
    });
  }

  toggle(which: 'cards' | 'chest' = 'cards'): void {
    const next = this.open === which ? null : which;
    this.setOpen(next);
  }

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
    if (!view || !me || !playing) { this.open = null; return; }
    // The last card or chest was just spent: hand the battlefield back.
    if ((this.open === 'cards' && me.offer.length === 0) || (this.open === 'chest' && me.chests === 0)) { this.setOpen(null); return; }
    setHtml(this.bar, `
      <div class="xp" title="Kinh nghiệm tới thẻ kế tiếp"><div class="fill"  style="width:${Math.round(me.xp * 100)}%"></div><span>Cấp ${me.cardLevel}</span></div>
      <button class="${me.offer.length > 0 ? 'primary ready' : ''}" data-act="cards" ${me.offer.length > 0 ? '' : 'disabled'}>${icon('card')}<span>Thẻ<small>C</small></span>${me.pendingCards > 0 ? ` <b>${me.pendingCards}</b>` : ''}</button>
      <button class="${me.chests > 0 ? 'primary ready' : ''}" data-act="chest" ${me.chests > 0 ? '' : 'disabled'}>${icon('chest')}<span>Rương<small>V</small></span>${me.chests > 0 ? ` <b>${me.chests}</b>` : ''}</button>`);
    this.table.hidden = this.open === null;
    if (this.open === null) return;
    const mine = view.buildings.filter(b => b.owner === myId && b.build);
    const head = (title: string, note: string): string => `<div class="table-head"><div><h2>${title}</h2><div class="dim">${note}${view.paused ? ' Trận đang tạm dừng.' : ''}</div></div>
      <button data-act="close">Để sau (Esc)</button></div>`;
    if (this.open === 'cards') {
      const cards = me.offer.map((c, i) => {
        const t = cardText(c, view.buildings);
        return `<div class="build-card" data-kind="${c.t}" data-act="pick" data-arg="${i}" style="--accent:${hex(t.color)}">
          <div class="kind">${t.kind}</div><div class="glyph">${icon(t.icon)}${this.squadPic(c.t === 'gold' ? -1 : c.squad)}</div>
          <h3>${esc(t.title)}</h3><div class="squad">${esc(t.squad)}</div>
          <div class="gain">${esc(t.gain)}</div>${t.loss ? `<div class="loss">${esc(t.loss)}</div>` : ''}${t.hint ? `<div class="hint">${esc(t.hint)}</div>` : ''}
          <div class="key">${i + 1}</div></div>`;
      }).join('');
      const pins = mine.map(b => `<button class="${me.pinned === b.id ? 'on' : ''}" data-act="pin" data-arg="${b.id}">${esc(squadLabel(b))}</button>`).join('');
      setHtml(this.table, `${head('Chọn 1 trong 4 thẻ', `Còn ${me.pendingCards} lượt chọn.`)}
        <div class="card-row">${cards}</div>
        <div class="table-foot"><span class="dim">Ưu tiên đội (ít nhất 2 thẻ mỗi lượt):</span>${pins}
          <button data-act="reroll" ${me.rerolls > 0 ? '' : 'disabled'}>${icon('reroll')}Đổi thẻ (còn ${me.rerolls})</button></div>`);
      return;
    }
    const refs = mine.map(b => squadRef(b, me)).filter((r): r is SquadRef => !!r);
    const offers = refs.map(r => this.chestOptions(r, refs, view.night)).join('');
    setHtml(this.table, `${head('Rương lên nghề', `Bạn có ${me.chests} rương.`)}
      <div class="chest-list">${offers}</div>
      <div class="table-foot"><button data-act="use" data-arg="cards" data-squad="-1">${icon('card')}Đổi rương lấy 2 lượt chọn thẻ</button></div>`);
  }

  private squadPic(id: number): string {
    const unit = this.ctx.state.view?.buildings.find(b => b.id === id)?.unit;
    return unit ? unitPic(unit) : '';
  }

  /** What one squad could become with a chest, or what it still misses. */
  private chestOptions(r: SquadRef, all: SquadRef[], night: number): string {
    const b = this.ctx.state.view!.buildings.find(x => x.id === r.id)!;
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
    const missing = r.build.tier === 0 ? 'Cần nhà cấp 2 và chọn nghề trước.'
      : r.build.tier === 1 ? `Cần nhà cấp 3 và 3 khắc ấn ở chiêu chính, trong đó có ấn xúc tác.`
        : r.build.tier === 2 ? `Nghề huyền thoại mở từ đêm ${LEGEND_NIGHT}.` : 'Đã là nghề huyền thoại.';
    return `<div class="chest-squad"><h4>${unitPic(r.unit.id)}${esc(squadLabel(b))}</h4>${options.join('') || `<div class="dim">${missing}</div>`}</div>`;
  }

  /** Number keys pick a card while the table is open. */
  key(index: number): boolean {
    if (this.open !== 'cards') return false;
    this.ctx.send({ t: 'card', index });
    return true;
  }
}
