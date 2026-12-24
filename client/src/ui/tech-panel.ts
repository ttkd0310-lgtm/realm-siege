// Tech tree: four branches of six tiers for the player's faction. A tier holds
// either one node or a choice of two, of which only one can be learned.
import { FACTIONS } from '../../../shared/actor-catalog.ts';
import { BRANCH_NAMES, DOCTRINE_TIER, TECH_NODES, techBarred, techHint, techPrerequisiteMet, type TechNode } from '../../../shared/tech-catalog.ts';
import { nodePic } from './art.ts';
import { esc, h, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

const TIER_LABELS = ['Khởi đầu', 'Mở rộng', 'Chọn 1 trong 2', 'Mở rộng', 'Chọn 1 trong 2', 'Đại đạo'];

export class TechPanel {
  readonly root = h('div', { id: 'tech', class: 'panel', hidden: true });
  private ctx: UiContext;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      if (act === 'close') this.root.hidden = true;
      else if (act === 'learn') ctx.send({ t: 'tech', node: arg });
    });
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
    this.update();
  }

  close(): boolean {
    const was = !this.root.hidden;
    this.root.hidden = true;
    return was;
  }

  update(): void {
    const me = this.ctx.state.me;
    if (this.root.hidden || !me) return;
    const owned = new Set(me.tech);
    const hint = techHint(me.faction, owned, me.techPoints);
    const nodeHtml = (n: TechNode): string => {
      const has = owned.has(n.id);
      const barred = has ? null : techBarred(n, owned);
      const reachable = !has && !barred && techPrerequisiteMet(n, owned);
      const state = has ? 'owned' : barred ? 'barred' : reachable && me.techPoints >= n.cost ? 'open' : 'closed';
      const tag = has ? '✓' : barred ? barred : `${icon('tech')}${n.cost}`;
      return `<div class="node ${state} ${n.unlocks.length > 0 ? 'unlock' : ''} ${n.tier === DOCTRINE_TIER ? 'doctrine' : ''}" ${state === 'open' ? `data-act="learn" data-arg="${n.id}"` : ''}>
        ${nodePic(n)}<div><b>${esc(n.name)}</b>${esc(n.desc)}</div><span class="tag">${tag}</span>${n === hint ? '<i class="hint">Nên học</i>' : ''}</div>`;
    };
    // Tiers are rows across all branches, so the same tier lines up everywhere and is named once.
    const mine = TECH_NODES.filter(n => n.faction === me.faction);
    const names = BRANCH_NAMES[me.faction];
    const branches = names.map(name => `<h4>${esc(name)}</h4>`).join('') + TIER_LABELS.map((label, tier) =>
      `<div class="tier-label">${tier + 1}. ${label}</div>${names.map((_, branch) => {
        const nodes = mine.filter(n => n.branch === branch && n.tier === tier);
        const fed = mine.some(n => n.branch === branch && n.tier === tier - 1 && owned.has(n.id));
        return `<div class="tier ${nodes.length > 1 ? 'choice' : ''} ${tier === 0 ? 'first' : fed ? 'fed' : ''}">${nodes.map(nodeHtml).join('')}</div>`;
      }).join('')}`).join('');
    setHtml(this.root, `<div class="table-head"><div><h2>Cây công nghệ · ${FACTIONS[me.faction].name}</h2>
        <div class="dim">Mỗi sáng nhận 2 điểm, thêm 1 điểm cho mỗi cấp Học viện. Học từ trên xuống. Bậc "Chọn 1 trong 2" và Đại đạo: chọn một thì hướng kia đóng lại đến hết trận.</div></div>
        <div class="points">${icon('tech')}<b>${me.techPoints}</b> điểm</div><button data-act="close">Đóng (T)</button></div>
      <div class="branches">${branches}</div>`);
  }
}
