// Tech tree: a map of small tiles on the left and one node explained on the right.
// Pressing a tile only shows it; points are spent by the button beside the explanation.
import { FACTIONS } from '../../../shared/actor-catalog.ts';
import type { PlayerView } from '../../../shared/protocol.ts';
import { BRANCH_NAMES, DOCTRINE_TIER, TECH_NODES, techBarred, techHint, techPrerequisiteMet, type TechNode } from '../../../shared/tech-catalog.ts';
import { nodePic } from './art.ts';
import { esc, h, locked, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import { keyNote } from '../touch.ts';
import { BRANCH_USES, techCloses, techGives, techNext, techUse } from './tech-use.ts';
import type { UiContext } from './ui-context.ts';

const TIERS = DOCTRINE_TIER + 1;
type NodeState = 'owned' | 'barred' | 'open' | 'poor' | 'closed';
const STATE_WORDS: Record<NodeState, string> = { owned: 'Đã học', barred: 'Đã đóng', open: 'Học được ngay', poor: 'Chưa đủ điểm', closed: 'Chưa tới lượt' };
const shortName = (n: TechNode): string => n.name.replace(/^(Mở|Đại đạo): /, '');

export class TechPanel {
  readonly root = h('div', { id: 'tech', class: 'panel', hidden: true });
  private ctx: UiContext;
  private picked: string | null = null;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      if (act === 'close') this.root.hidden = true;
      else if (act === 'learn') ctx.send({ t: 'tech', node: arg });
      else if (act === 'look') { this.picked = arg; this.update(); }
    });
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
    this.picked = null;
    this.update();
  }

  close(): boolean {
    const was = !this.root.hidden;
    this.root.hidden = true;
    return was;
  }

  private stateOf(n: TechNode, owned: ReadonlySet<string>, points: number): NodeState {
    if (owned.has(n.id)) return 'owned';
    if (techBarred(n, owned)) return 'barred';
    if (!techPrerequisiteMet(n, owned)) return 'closed';
    return points >= n.cost ? 'open' : 'poor';
  }

  /** Everything about one node, and the only button that spends points. */
  private detail(n: TechNode, me: PlayerView, owned: ReadonlySet<string>, hinted: boolean): string {
    const { view, myId } = this.ctx.state, state = this.stateOf(n, owned, me.techPoints);
    const use = techUse(n, (view?.buildings ?? []).filter(b => b.owner === myId), view?.night ?? 1, me.tech);
    const before = TECH_NODES.filter(x => x.faction === n.faction && x.branch === n.branch && x.tier === n.tier - 1);
    const names = (all: TechNode[], word: string): string => all.map(x => `<b>${esc(shortName(x))}</b>`).join(` ${word} `);
    const why = state === 'closed' ? `Cần học ${before.map(shortName).join(' hoặc ')} trước.` : state === 'poor' ? `Cần ${n.cost} điểm, bạn có ${me.techPoints}. Sáng mai được thêm điểm.` : null;
    const next = techNext(n), closes = techCloses(n).filter(x => !owned.has(x.id));
    const button = state === 'owned' ? '<div class="learned">✓ Đã học, đang có tác dụng</div>'
      : state === 'barred' ? `<div class="learned shut">Không học được nữa: ${esc(techBarred(n, owned) ?? '')}</div>`
        : `<button class="${why ? '' : 'primary'} spend" data-act="learn" data-arg="${n.id}" ${locked(why)}>${why ? esc(why) : `Học, ${n.cost} điểm`}</button>`;
    return `<div class="tech-detail"><div class="what">${nodePic(n)}<div><small>${BRANCH_USES[n.branch].name} · bậc ${n.tier + 1}</small><h3>${esc(n.name)}</h3>${hinted ? '<i class="hint">Nên học trước</i>' : ''}</div></div>
      <p>${esc(n.desc)}.</p>
      ${techGives(n).map(g => `<div class="gives"><b>${esc(g.name)}</b> ${esc(g.what.replace(/\.$/, ''))}.</div>`).join('')}
      ${state === 'barred' ? '' : `<div class="use ${use.ready ? 'good' : ''}">${use.ready ? '✓' : '○'} ${esc(use.text)}</div>`}
      ${next.length > 0 && state !== 'barred' ? `<div class="leads">Mở đường tới: ${names(next, 'hoặc')}</div>` : ''}
      ${closes.length > 0 && state !== 'barred' && state !== 'owned' ? `<div class="shuts">Học ô này thì đóng: ${names(closes, 'và')}, đến hết trận</div>` : ''}
      ${button}</div>
      <div class="tech-key"><span class="owned">Đã học</span><span class="open">Học được ngay</span><span class="closed">Chưa tới lượt</span><span class="barred">Đã đóng</span></div>`;
  }

  update(): void {
    const me = this.ctx.state.me;
    if (this.root.hidden || !me) return;
    const owned = new Set(me.tech), hint = techHint(me.faction, owned, me.techPoints);
    const mine = TECH_NODES.filter(n => n.faction === me.faction);
    // Something is always explained: the node pressed, or the best next step.
    const shown = mine.find(n => n.id === this.picked) ?? hint ?? mine.find(n => this.stateOf(n, owned, me.techPoints) === 'open')
      ?? mine.find(n => this.stateOf(n, owned, me.techPoints) === 'poor') ?? mine[0];
    this.picked = shown.id;
    const tile = (n: TechNode): string => {
      const state = this.stateOf(n, owned, me.techPoints);
      return `<div class="node ${state} ${n.tier === DOCTRINE_TIER ? 'doctrine' : ''} ${n === shown ? 'picked' : ''}" data-act="look" data-arg="${n.id}" title="${STATE_WORDS[state]}">
        ${nodePic(n)}<b>${esc(shortName(n))}</b><span class="tag">${state === 'owned' ? '✓' : state === 'barred' ? '✕' : n.cost}</span>${n === hint ? '<i class="hint">Nên học</i>' : ''}</div>`;
    };
    // Tiers are rows across all branches, so the same tier lines up everywhere.
    const names = BRANCH_NAMES[me.faction];
    const map = names.map((name, i) => `<h4 title="${esc(name)}">${BRANCH_USES[i].name}<small>${BRANCH_USES[i].use}</small></h4>`).join('') + Array.from({ length: TIERS }, (_, tier) => names.map((_, branch) => {
      const nodes = mine.filter(n => n.branch === branch && n.tier === tier);
      const fed = mine.some(n => n.branch === branch && n.tier === tier - 1 && owned.has(n.id));
      return `<div class="tier ${nodes.length > 1 ? 'choice' : ''} ${tier === 0 ? 'first' : fed ? 'fed' : ''}">${nodes.map(tile).join(nodes.length > 1 ? '<em>hoặc</em>' : '')}</div>`;
    }).join('')).join('');
    setHtml(this.root, `<div class="table-head"><div><h2>Cây công nghệ · ${FACTIONS[me.faction].name}</h2>
        <div class="dim">Bấm một ô để xem. Mỗi nhánh học từ trên xuống. Mỗi sáng được 2 điểm, mỗi cấp Học viện thêm 1.</div></div>
        <div class="points">${icon('tech')}<b>${me.techPoints}</b> điểm</div><button data-act="close">Đóng${keyNote(' (T)')}</button></div>
      <div class="tech-body"><div class="branches">${map}</div><div class="tech-side">${this.detail(shown, me, owned, shown === hint)}</div></div>`);
  }
}
