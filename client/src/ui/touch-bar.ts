// Buttons that only a player without mouse and keyboard needs: put the house down, turn it, call it off,
// dash, and bring the view back to the hero.
import { h, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import { isTouch } from '../touch.ts';
import type { UiContext } from './ui-context.ts';

const WHAT: Partial<Record<string, string>> = {
  build: 'Kéo để dời nhà, rồi bấm Đặt', move: 'Kéo để dời nhà, rồi bấm Đặt', tower: 'Chạm một ụ trên tường', horn: 'Chạm nơi muốn gọi quân tới', cast: 'Kéo về nút chiêu để hủy',
};

export class TouchBar {
  /** Stands in the middle while something is in hand. */
  readonly hand = h('div', { id: 'touch-hand', class: 'panel', hidden: true });
  readonly dash = h('div', { id: 'touch-dash', hidden: true });
  readonly back = h('div', { id: 'touch-back', hidden: true });
  readonly turn = h('div', { id: 'turn-phone' }, h('b', { text: 'Xoay ngang điện thoại để chơi' }), h('span', { text: 'Nếu màn hình không xoay, hãy tắt khóa xoay trong máy.' }));
  onPlace: () => void = () => {};
  onTurn: () => void = () => {};
  onDash: () => void = () => {};
  private ctx: UiContext;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.hand, act => {
      if (act === 'put') this.onPlace();
      else if (act === 'turn') this.onTurn();
      else ctx.state.setPlace({ type: 'none' });
    });
    onAction(this.dash, () => this.onDash());
    onAction(this.back, () => { ctx.state.followHero = true; ctx.state.notify(); });
  }

  update(): void {
    const { view, me, place, followHero } = this.ctx.state, playing = isTouch() && !!me && (view?.phase === 'day' || view?.phase === 'night');
    const house = place.type === 'build' || place.type === 'move';
    this.hand.hidden = !playing || place.type === 'none';
    this.dash.hidden = !playing || !me?.heroAlive;
    this.back.hidden = !playing || followHero;
    document.getElementById('ui')?.classList.toggle('in-hand', !this.hand.hidden && place.type !== 'cast');
    if (!this.hand.hidden) {
      setHtml(this.hand, `<span>${WHAT[place.type] ?? ''}</span>${house ? '<button class="primary" data-act="put">Đặt</button><button data-act="turn">Xoay</button>' : ''}${
        place.type === 'cast' ? '' : '<button data-act="off">Hủy</button>'}`);
    }
    if (me && !this.dash.hidden) setHtml(this.dash, `<button class="${me.dashIn > 0 ? 'wait' : ''}" data-act="dash" aria-label="Lướt">${icon('tornado')}</button><small>${me.dashIn > 0 ? `${me.dashIn}s` : 'Lướt'}</small>`);
    if (!this.back.hidden) setHtml(this.back, `<button data-act="back">${icon('hero')} Về tướng</button>`);
  }
}
