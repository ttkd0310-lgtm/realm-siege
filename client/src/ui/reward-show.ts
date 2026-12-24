// The moment a reward lands: a sunburst, the picture and its name. It never takes a click.
import { h } from './dom-helpers.ts';

/** A new job (`grand`) fills the middle of the screen; a card stays below the table. */
export interface Reward { pic: string; title: string; note: string; grand: boolean }

export class RewardShow {
  readonly root = h('div', { id: 'reward', hidden: true });
  /** Rings the sound; set once the audio is there. */
  onShow: (grand: boolean) => void = () => undefined;
  private timer = 0;

  /** `pic` is markup from the icon or portrait helpers; the words are set as text. */
  show(r: Reward): void {
    // A card must not cut short the show of a new job.
    if (!r.grand && !this.root.hidden && this.root.classList.contains('grand')) return;
    const pic = h('div', { class: 'reward-pic' });
    pic.innerHTML = `<i></i>${r.pic}`;
    this.root.replaceChildren(pic, h('b', { text: r.title }), h('span', { text: r.note }));
    this.root.className = r.grand ? 'grand' : '';
    this.root.hidden = false;
    this.onShow(r.grand);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => { this.root.hidden = true; }, r.grand ? 2600 : 2400);
  }
}
