// What the coming night brings, so squads and houses can be prepared by day: the two
// armies of the match, the night's twist, special kinds, elites and bosses.
import { AGES, ageOf } from '../../../shared/ages.ts';
import { findActor } from '../../../shared/actor-catalog.ts';
import { TOTAL_NIGHTS } from '../../../shared/game-constants.ts';
import { eventDef, HORDES } from '../../../shared/wave-table.ts';
import { unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { esc, h, hex, onAction, setHtml } from './dom-helpers.ts';
import type { UiContext } from './ui-context.ts';

export class ForecastPanel {
  readonly root = h('div', { id: 'forecast', class: 'panel' });
  private ctx: UiContext;
  /** The player's own choice for this phase; null follows the phase (open by day, folded at night). */
  private choice: boolean | null = null;
  private phase = '';

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, () => { this.choice = !this.folded(); this.update(); });
  }

  private folded(): boolean {
    return this.choice ?? this.phase === 'night';
  }

  update(): void {
    const view = this.ctx.state.view;
    this.root.hidden = !view || (view.phase !== 'day' && view.phase !== 'night');
    if (!view || this.root.hidden) return;
    if (view.phase !== this.phase) { this.phase = view.phase; this.choice = null; }
    const folded = this.folded();
    const { hordes, forecast: f, night } = view;
    const age = AGES[ageOf(night)];
    const next = night + 1 <= TOTAL_NIGHTS && ageOf(night + 1) > ageOf(night) ? AGES[ageOf(night + 1)] : null;
    const head = `<div class="fold-head" data-act="fold">${icon('moon')}<b>${view.phase === 'day' ? 'Đêm tới' : 'Đêm nay'}</b><span class="arrow ${folded ? '' : 'open'}"></span></div>`;
    if (folded) { setHtml(this.root, head); return; }
    const event = f.event ? eventDef(f.event) : null;
    // The first kind of each army is rank and file and needs no warning.
    const common = new Set(hordes.map(id => HORDES[id].kinds[0].id));
    const special = f.kinds.filter(([id]) => !common.has(id)).map(([id, count]) => {
      const def = findActor(id);
      return def ? `<span class="kind-chip" data-icon="${id}" style="--accent:${hex(def.color)}" title="${esc(`${def.name}. ${def.counters}`)}">${unitPic(id)}<b>${count}</b><small>${esc(def.name)}</small></span>` : '';
    }).join('');
    const bosses = f.bosses.map(id => `<div class="boss">${unitPic(id)}<div><small>Trùm</small><b>${esc(findActor(id)?.name ?? '')}</b></div></div>`).join('');
    setHtml(this.root, `${head}
      <div class="dim">Thời đại ${esc(age.name)}${next ? `, sáng mai lên ${esc(next.name)}` : ''}</div>
      <div>${hordes.slice(0, night >= 3 ? 2 : 1).map(id => `<b style="color:${hex(HORDES[id].color)}">${esc(HORDES[id].name)}</b>`).join(' và ')}</div>
      ${event ? `<div class="night-event" data-icon="event-${event.id}"><b>${esc(event.name)}</b> ${esc(event.desc)}<div class="dim">${esc(event.advice)}</div></div>` : ''}
      ${bosses}
      ${f.elites > 0 ? `<div class="elites">${icon('chest')}${f.elites} tinh anh, hạ được thì có rương</div>` : ''}
      <div class="kind-chips">${special}</div>`);
  }
}
