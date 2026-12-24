// The card at dawn: three stars for a night without mistakes, the harvest and the best squad.
import { findActor } from '../../../shared/actor-catalog.ts';
import { unitPic } from './art.ts';
import { esc, h, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

const SHOWN_MS = 11000;
const GOALS = ['Chính điện vẹn nguyên', 'Tường không vỡ', 'Tướng không gục'];

export class DawnReport {
  readonly root = h('div', { id: 'dawn', class: 'panel', hidden: true });
  private ctx: UiContext;
  /** Night whose card was shown last; -1 until the first view, so that a reload brings no old card back. */
  private shown = -1;
  private timer = 0;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    this.root.addEventListener('pointerdown', () => { this.root.hidden = true; });
  }

  update(): void {
    const { view, myId } = this.ctx.state;
    if (!view) return;
    const night = view.report?.night ?? 0, first = this.shown < 0;
    if (view.phase !== 'day') this.root.hidden = true;
    if (night === this.shown) return;
    this.shown = night;
    const mine = view.report?.players[myId];
    if (first || !mine || view.phase !== 'day') return;
    const won = mine.stars.filter(Boolean).length, best = mine.best && findActor(mine.best.unit);
    setHtml(this.root, `<h3>Qua đêm ${night}!</h3>
      <div class="stars">${GOALS.map((g, i) => `<div class="${mine.stars[i] ? 'won' : ''}" style="--n:${i}"><i>★</i><span>${g}</span></div>`).join('')}</div>
      <div class="haul"><span>${icon('skull')}<b>${mine.kills}</b> quái</span><span>${icon('gold')}<b>+${mine.gold}</b> vàng</span><span>${icon('hero')}Tướng hạ <b>${mine.heroKills}</b></span></div>
      ${best ? `<div class="best">${unitPic(best.id)}<span>Đội giỏi nhất: <b>${esc(best.name)}</b>, hạ ${mine.best!.kills} quái</span></div>` : ''}
      ${won === GOALS.length ? '<p class="gold">Đêm hoàn hảo: thêm 1 lượt đổi thẻ hôm nay.</p>' : ''}`);
    this.root.hidden = false;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => { this.root.hidden = true; }, SHOWN_MS);
  }
}
