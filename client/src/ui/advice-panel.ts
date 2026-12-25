// "Nên làm": the next few things worth a decision. A press only leads to the place where the player decides
// (advice-places.ts); it never sends an order.
import { nextSteps, type Advice, type AdvicePlace } from '../../../shared/advice.ts';
import type { MatchView } from '../../../shared/protocol.ts';
import { glow } from './advice-places.ts';
import { esc, h, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

const SHOWN = 3;
const FOLDED = 'realm-siege-advice-folded';

export class AdvicePanel {
  readonly root = h('div', { id: 'advice', class: 'panel' });
  private ctx: UiContext;
  private steps: Advice[] = [];
  /** What the advice was worked out from; most views change nothing that matters here. */
  private seen = '';
  private folded = localStorage.getItem(FOLDED) === '1';

  constructor(ctx: UiContext, open: (place: AdvicePlace) => void) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      if (act === 'fold') {
        this.folded = !this.folded;
        localStorage.setItem(FOLDED, this.folded ? '1' : '0');
        this.update();
        return;
      }
      if (act === 'night') { glow('.ready-btn'); return; }
      const step = this.steps.find(s => s.id === arg);
      if (step?.place) open(step.place);
    });
  }

  update(): void {
    const { view, me, myId } = this.ctx.state;
    const playing = !!view && !!me && (view.phase === 'day' || view.phase === 'night');
    if (!playing) { this.root.hidden = true; return; }
    const sign = this.signOf(view);
    if (sign !== this.seen) { this.seen = sign; this.steps = nextSteps(view, myId); }
    const day = view.phase === 'day', done = day && this.steps.length === 0;
    this.root.hidden = !day && this.steps.length === 0 || done && me.ready;
    const rows = this.steps.slice(0, SHOWN).map((s, i) => `<button class="step ${i === 0 ? 'first' : ''}" data-act="do" data-arg="${s.id}" title="${esc(s.why)}">
      ${icon(s.icon)}<span><b>${esc(s.title)}</b>${i === 0 ? `<small>${esc(s.why)}</small>` : ''}</span></button>`).join('');
    const ready = `<button class="step first" data-act="night">${icon('moon')}<span><b>Không còn việc gấp</b><small>Khi nào sẵn sàng thì bấm Đón đêm ở góc trên.</small></span></button>`;
    setHtml(this.root, `<div class="fold-head" data-act="fold"><b>Cần bạn quyết</b><span class="arrow ${this.folded ? '' : 'open'}"></span></div>${this.folded ? '' : done ? ready : rows}`);
  }

  private signOf(v: MatchView): string {
    const me = this.ctx.state.me!;
    return JSON.stringify([v.phase, v.night, v.wallLevel, v.attackSides, v.forecast.hidden, v.preps, v.plots.map(p => [p.id, p.stage, p.trap, p.ambush, p.trap && p.there > 0 ? [p.there, p.left, p.progress > 0.6] : 0]), me.visit.freePrep, me.visit.destination, me.wrathBlocked, me.wrathMax > 0 && me.wrath >= me.wrathMax, v.phase === 'day' ? me.gold : 0, me.techPoints, me.tech.length, me.heroPoints, me.heroLevel, me.heroSkills, me.heroPath,
      me.heroMastery, me.heroRanks, me.heroEvolutions, me.heroElements, me.relicOffer.length,
      me.chests, me.offer.length, me.pendingCards, v.buildings.map(b => [b.id, b.level, b.x, b.z, b.unit, b.build?.tier, b.build?.slots[0]?.sigils.length])]);
  }
}
