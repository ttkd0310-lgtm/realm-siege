// The war horn beside the hero's skills: the same as the space bar, and lit while it is calling.
import { h, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import { keyNote } from '../touch.ts';
import type { UiContext } from './ui-context.ts';

export class HornButton {
  readonly root = h('div', { id: 'horn' });
  onBlow: () => void = () => {};
  private ctx: UiContext;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, () => this.onBlow());
  }

  update(): void {
    const { view, me, squads, place } = this.ctx.state;
    this.root.hidden = !me || squads.length === 0 || (view?.phase !== 'day' && view?.phase !== 'night');
    if (this.root.hidden || !me) return;
    const on = !!me.horn, aiming = place.type === 'horn';
    const say = on ? 'Thu quân về giữ thành' : aiming ? 'Bấm xuống đất để chỉ chỗ' : 'Thổi kèn: đội cận chiến và đội bay lao tới chỗ con trỏ';
    setHtml(this.root, `<button class="${on ? 'on' : ''} ${aiming ? 'aiming' : ''}" data-act="blow" title="${say}${keyNote(' (phím Space)')}">${icon(on ? 'recall' : 'sortie')}</button><small>${on ? 'Thu quân' : aiming ? 'Chọn chỗ' : keyNote('Space')}</small>`);
  }
}
