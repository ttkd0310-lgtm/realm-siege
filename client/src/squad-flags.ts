// A small flag over each of the player's squads, on the field itself: a picture with its health round it.
// It replaces the row of squad cards. Held and dragged it moves the squad; the cursor over it tells the rest.
import { Vector3, type PerspectiveCamera } from 'three';
import { frontOf } from '../../shared/house-place.ts';
import type { BuildingView, SquadDoing } from '../../shared/protocol.ts';
import type { GameState } from './game-state.ts';
import { unitPic } from './ui/art.ts';
import { esc, h, setHtml } from './ui/dom-helpers.ts';
import { byFinger } from './touch.ts';
import { buildingName } from './ui/ui-context.ts';

/** Metres over the ground, and pixels between two flags that would cover each other. */
const TALL = 3.4, APART = 26;
/** Half the height of a flag in pixels, as in hero-ui.css. */
const HALF = 14;
const DOING: Record<SquadDoing, string> = { guard: 'đang giữ', move: 'đang tới', fight: 'đang đánh', out: 'ở ngoài thành', dead: 'đã ngã' };

/** Whether a squad fights on the side its own house looks to, which makes it stronger. */
export const atHome = (b: BuildingView): boolean => frontOf(b.x, b.z).sides.includes(b.side);

interface Flag { el: HTMLElement; x: number; y: number }

export class SquadFlags {
  readonly root = h('div', { id: 'squad-flags' });
  /** The left button went down on the flag of this squad. */
  onGrab: (id: number) => void = () => {};
  private flags = new Map<number, Flag>();
  private at = new Vector3();

  /** One beat, to say that the news on the field is about this squad. */
  beat(id: number, good: boolean): void {
    const light = good ? '#ffcf4a' : '#ff6a55';
    this.flags.get(id)?.el.animate([{ scale: 1, boxShadow: `0 0 0 2px ${light}` }, { scale: 1.45, boxShadow: `0 0 16px 7px ${light}` }, { scale: 1 }], { duration: 520, easing: 'ease-out' });
  }

  /** The flag nearest to a point of the screen, measured to its middle. */
  near(x: number, y: number): { id: number; far: number } {
    let id = -1, far = Infinity;
    for (const [k, f] of this.flags) {
      const d = f.el.hidden ? Infinity : Math.hypot(f.x - x, f.y - HALF - y);
      if (d < far) { id = k; far = d; }
    }
    return { id, far };
  }

  private make(id: number): Flag {
    const f: Flag = { el: h('div', {}), x: NaN, y: 0 };
    f.el.addEventListener('pointerdown', ev => { if (ev.button === 0 && !byFinger(ev)) { ev.preventDefault(); this.onGrab(id); } });
    this.flags.set(id, f);
    this.root.append(f.el);
    return f;
  }

  update(state: GameState, camera: PerspectiveCamera): void {
    const playing = state.view?.phase === 'day' || state.view?.phase === 'night', squads = playing ? state.squads : [];
    for (const [id, f] of this.flags) if (!squads.some(b => b.id === id)) { f.el.remove(); this.flags.delete(id); }
    const taken: Array<[number, number]> = [];
    for (const b of squads) {
      const f = this.flags.get(b.id) ?? this.make(b.id);
      // One man carries it: the middle of a squad spread over the walls would lie in the empty yard.
      const man = b.members.map(id => state.tracks.get(id)).find(t => !!t), p = man && this.at.set(man.x, man.y + TALL, man.z).project(camera);
      f.el.hidden = !p || p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      if (f.el.hidden || !p) { f.x = NaN; continue; }
      const x = (p.x * 0.5 + 0.5) * innerWidth;
      let y = (0.5 - p.y * 0.5) * innerHeight;
      while (taken.some(([ox, oy]) => Math.abs(ox - x) < APART && Math.abs(oy - y) < APART)) y -= APART;
      taken.push([x, y]);
      // The bearer changes when a man falls; the flag glides over to the next one.
      const jump = Number.isNaN(f.x) || Math.hypot(f.x - x, f.y - y) > 260;
      f.x = jump ? x : f.x + (x - f.x) * 0.25;
      f.y = jump ? y : f.y + (y - f.y) * 0.25;
      f.el.style.transform = `translate(${f.x.toFixed(1)}px, ${f.y.toFixed(1)}px) translate(-50%, -100%)`;
      const share = b.alive / Math.max(1, b.size), home = atHome(b);
      const cls = `flag is-${b.doing} ${b.id === state.commanding ? 'on' : ''} ${home ? 'home' : ''} ${share <= 0.4 ? 'weak' : ''}`;
      if (f.el.className !== cls) f.el.className = cls;
      f.el.style.setProperty('--life', `${Math.round(share * 100)}%`);
      setHtml(f.el, `${unitPic(b.unit!, '', b.build?.tier)}<span class="tip"><b>${esc(buildingName(b))}</b> ${b.alive}/${b.size}, ${DOING[b.doing]}${home ? `<em>đúng mặt nhà, mạnh hơn ${Math.round(frontOf(b.x, b.z).power * 100)}%</em>` : ''}</span>`);
    }
  }
}
