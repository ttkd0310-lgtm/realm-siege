// By night: what the gangs out on the land are up to, how far they have come, and what can still be done about it.
import { SIDE_NAMES } from '../../../shared/game-constants.ts';
import { plotDef, plotSpot, type PlotView } from '../../../shared/plots.ts';
import { TERRAIN } from '../../../shared/terrain-sides.ts';
import { esc, h, locked, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

export const plotIcon = (p: PlotView): string => icon(p.id ? `plot-${p.id}` : 'plot-unknown');
export const plotName = (p: PlotView): string => (p.id ? plotDef(p.id).name : 'Dấu vết lạ');

/** Sends the hero to the spot of a plot, with the camera behind it. */
export function heroToPlot(ctx: UiContext, side: number): void {
  const { state, send } = ctx, p = state.view?.plots.find(o => o.side === side);
  if (!p) return;
  const [x, z] = plotSpot(p);
  state.selectedBuilding = -1;
  state.commanding = -1;
  state.followHero = true;
  state.setPlace({ type: 'none' });
  send({ t: 'hero', x, z, attack: state.view?.phase === 'night' });
}

/** How a plot stands, in a few words. */
export function plotWord(p: PlotView): string {
  if (p.stage === 'trace') return 'chưa tới';
  if (p.stage === 'work') return p.there > 0 ? `${p.there}/${p.left} con đang làm` : `${p.left} con đang tới`;
  if (p.stage === 'done') return p.id && plotDef(p.id).work ? 'đang gây hại, phá nó đi' : 'đã xảy ra';
  return p.stage === 'broken' ? 'đã phá được' : 'đã hỏng';
}

export class PlotBar {
  readonly root = h('div', { id: 'plot-bar', class: 'panel', hidden: true });
  private ctx: UiContext;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      if (act === 'pull') ctx.send({ t: 'plot', side: Number(arg) as 0, how: 'pull', id: -1 });
      if (act === 'go') heroToPlot(ctx, Number(arg));
    });
  }

  update(): void {
    const { view, me } = this.ctx.state;
    this.root.hidden = !view || !me || view.phase !== 'night' || view.plots.length === 0 && view.terrain.every(t => t.state === 0);
    if (!view || !me || this.root.hidden) return;
    // Whatever a trap waits for comes first: that button must never end up below the edge.
    const rank = (p: PlotView): number => (p.stage === 'foiled' || p.stage === 'broken' ? 2 : p.trap ? 0 : 1);
    const rows = [...view.plots].sort((a, b) => rank(a) - rank(b)).map(p => {
      const over = p.stage === 'foiled' || p.stage === 'broken', lost = p.stage === 'done', standing = lost && !!p.id && !!plotDef(p.id).work;
      const def = p.id ? plotDef(p.id) : null, dead = me.heroAlive ? null : 'Tướng đang hồi sinh.', go = !over && (p.stage === 'work' || standing);
      const buttons = over ? '' : `<div class="plot-acts">
        ${p.trap ? `<button class="pull ${p.there > 0 && p.there >= p.left / 2 ? 'now' : ''}" data-act="pull" data-arg="${p.side}" title="${esc(def ? `${def.trap.name}. ${def.trap.desc}` : '')}">Giật bẫy</button>` : ''}
        </div>`;
      return `<div class="plot ${over ? 'ours' : lost ? 'lost' : ''}" title="${esc(def ? `${def.harm} ${def.after}` : '')}"><div class="plot-line" ${go ? `data-act="go" data-arg="${p.side}" ${locked(dead)}` : ''}>${plotIcon(p)}
        <span><b>${esc(plotName(p))}</b><small>Mặt ${SIDE_NAMES[p.side]}, ${esc(plotWord(p))}</small>${go ? '<small class="go">Bấm để tướng ra đó</small>' : ''}</span><i>${over ? '✓' : lost ? '!' : p.stage === 'work' ? `${Math.round(p.progress * 100)}%` : ''}</i></div>
        ${p.stage === 'work' ? `<div class="plot-bar"><em style="width:${Math.round(p.progress * 100)}%"></em></div>` : ''}${buttons}</div>`;
    });
    const busy = view.plots.some(p => rank(p) < 2), land = busy ? [] : TERRAIN.filter(t => view.terrain[t.side].state === 1).map(t => `<div class="plot ours"><div class="plot-line">${icon(t.icon)}<span><small>${esc(t.turned)}</small></span></div></div>`);
    setHtml(this.root, `<h4>Âm mưu đêm nay</h4>${rows.join('')}${land.join('')}`);
  }
}
