// Shows a new player how to steer the hero: three small lessons, one at a time, so that the yard stays in view.
import type { Command, MatchView } from '../../../shared/protocol.ts';
import { esc, h, setHtml } from './dom-helpers.ts';
import { controls, heroKeys } from '../controls.ts';

const KEY = 'realm-siege-coach';
/** After this night a player who ignored the lessons is left in peace. */
const LAST_NIGHT = 3;
type Lesson = 'move' | 'fight' | 'skill';
const ALL: Lesson[] = ['move', 'fight', 'skill'];

/** The lesson a command proves, if any. */
export function lessonOf(cmd: Command): Lesson | null {
  if (cmd.t === 'steer') return cmd.x !== 0 || cmd.z !== 0 ? 'move' : null;
  if (cmd.t === 'hero') return cmd.attack ? 'fight' : 'move';
  if (cmd.t === 'focus') return 'fight';
  return cmd.t === 'cast' && cmd.id === -1 ? 'skill' : null;
}

export class HeroCoach {
  readonly root = h('div', { id: 'coach', class: 'panel', hidden: true });
  private done = new Set<string>((localStorage.getItem(KEY) ?? '').split(',').filter(Boolean));

  watch(cmd: Command): void {
    const lesson = lessonOf(cmd);
    if (!lesson || this.done.has(lesson)) return;
    this.done.add(lesson);
    localStorage.setItem(KEY, [...this.done].join(','));
  }

  update(view: MatchView | null): void {
    const playing = !!view && (view.phase === 'day' || view.phase === 'night') && view.night <= LAST_NIGHT;
    // By day there is nobody to fight.
    const next = ALL.find(l => !this.done.has(l) && (l !== 'fight' || view?.phase === 'night'));
    this.root.hidden = !playing || !next;
    if (this.root.hidden || !next) return;
    const text: Record<Lesson, string> = {
      move: controls() === 'moba' ? '<b>Chuột phải</b> xuống đất: tướng đi' : '<b>W A S D</b>: tướng đi',
      fight: '<b>Bấm vào quái</b>: tướng đánh',
      skill: `<b>${esc(heroKeys()[0].label)}</b>: tung chiêu về phía con trỏ`,
    };
    setHtml(this.root, `<b>Điều khiển tướng ${this.done.size + 1}/${ALL.length}</b><span>${text[next]}</span>`);
  }
}
