// At night, red signs at the edge of the screen name every side under attack that the camera
// does not show. One button sends the hero there to fight, the other a squad.
import type { PerspectiveCamera } from 'three';
import { ACTORS } from '../../shared/actor-catalog.ts';
import { SIDE_NAMES, type Side } from '../../shared/game-constants.ts';
import type { Command } from '../../shared/protocol.ts';
import type { EntityTrack } from './game-state.ts';
import { edgeSpot } from './wild-sites.ts';
import { h, onAction, setHtml } from './ui/dom-helpers.ts';
import { icon } from './ui/icon-set.ts';

const REGROUP_SECONDS = 0.4;
/** Monsters farther out than this are still on the march. */
const NEAR = 80;

const TOOLS = { width: 270, height: 200 }, HALF_SIGN = 124;

export interface Threat { side: number; count: number; x: number; z: number }

/** Counts the monsters on each side; the sign stands at the one closest to the castle. */
export function threatsOf(monsters: Iterable<{ x: number; z: number }>): Threat[] {
  const sides: Array<(Threat & { d: number }) | undefined> = [];
  for (const { x, z } of monsters) {
    const d = Math.max(Math.abs(x), Math.abs(z));
    if (d > NEAR) continue;
    const side = Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : z > 0 ? 2 : 0;
    const t = sides[side] ??= { side, count: 0, x, z, d };
    t.count++;
    if (d < t.d) { t.x = x; t.z = z; t.d = d; }
  }
  return sides.filter(t => t !== undefined).map(({ side, count, x, z }) => ({ side, count, x, z }));
}

export class ThreatSigns {
  readonly root = h('div', { id: 'threats' });
  private signs = SIDE_NAMES.map((name, side) => {
    const el = h('div', { class: 'threat panel', hidden: true, title: `Mặt ${name} đang bị đánh` });
    el.addEventListener('pointerdown', ev => ev.stopPropagation());
    onAction(el, act => {
      const t = this.threats.find(x => x.side === side);
      if (act === 'call') this.send({ t: 'call', side: side as Side });
      else if (t) this.send({ t: 'hero', x: t.x, z: t.z, attack: true });
    });
    return el;
  });
  private threats: Threat[] = [];
  private clock = 0;
  private send: (cmd: Command) => void;

  constructor(send: (cmd: Command) => void) {
    this.send = send;
    this.root.append(...this.signs);
  }

  update(dt: number, night: boolean, tracks: ReadonlyMap<number, EntityTrack>, camera: PerspectiveCamera): void {
    this.clock -= dt;
    if (!night) this.threats = [];
    else if (this.clock <= 0) {
      this.clock = REGROUP_SECONDS;
      this.threats = threatsOf([...tracks.values()].filter(t => ACTORS[t.cur.def]?.team === 1));
    }
    this.signs.forEach((el, side) => {
      const t = this.threats.find(x => x.side === side), at = t ? edgeSpot(t.x, t.z, camera) : null;
      el.hidden = !at;
      if (!t || !at) return;
      // The buttons in the top right corner stay free.
      const x = Math.min(at.x, innerWidth - (at.y < TOOLS.height ? TOOLS.width : HALF_SIGN));
      // The sign follows the horde, but never slides away from under the cursor.
      if (!el.matches(':hover')) el.style.transform = `translate(${x}px, ${at.y}px) translate(-50%, -50%)`;
      setHtml(el, `<div>${icon('swords')}Mặt ${SIDE_NAMES[side]} <b>${t.count}</b> quái</div><button data-act="hero">Tướng tới</button><button class="primary" data-act="call" title="Mỗi lần bấm gọi một đội đang rảnh nhất">Quân tới</button>`);
    });
  }
}