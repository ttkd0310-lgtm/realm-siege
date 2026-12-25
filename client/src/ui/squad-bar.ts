// Who the right button commands: the hero first, then every squad with its place and what it is doing.
// A press on a card takes command of it; the button on the map then sends it (see input-controller.ts).
import { findActor, heroOf, standsOnWall } from '../../../shared/actor-catalog.ts';
import { SIDE_NAMES } from '../../../shared/game-constants.ts';
import { frontOf } from '../../../shared/house-place.ts';
import type { BuildingView, SquadDoing } from '../../../shared/protocol.ts';
import { unitPic } from './art.ts';
import { esc, h, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import { buildingName, type UiContext } from './ui-context.ts';

export const DOING: Record<SquadDoing, string> = { guard: 'Đang giữ', move: 'Đang tới', fight: 'Đang đánh', out: 'Ở ngoài', dead: 'Đã ngã' };

/** Where a squad stands, in one or two words. One that minds itself on the wall belongs to no side. */
export function placeOf(b: BuildingView): string {
  const unit = findActor(b.unit ?? '');
  return !b.pinned && unit && standsOnWall(unit) ? 'Tự chạy' : `Mặt ${SIDE_NAMES[b.side]}`;
}

export class SquadBar {
  readonly root = h('div', { id: 'squad-bar' });
  private ctx: UiContext;
  /** The cards of this night in their order. A lost squad leaves its place empty until dawn, so no card slides under the cursor. */
  private places: number[] = [];

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      const id = Number(arg);
      if (act === 'free') ctx.send({ t: 'assign', id, side: -1 });
      // A second press on the same card gives the button back to the hero.
      else ctx.state.command(id === ctx.state.commanding ? -1 : id);
    });
    // A right press meant for the ground lands here easily, so the card says where it belongs.
    this.root.addEventListener('pointerdown', ev => {
      const card = ev.button === 2 ? (ev.target as HTMLElement).closest<HTMLElement>('.squad[data-arg]') : null;
      if (card) ctx.toast(card.dataset.arg === '-1' || Number(card.dataset.arg) === ctx.state.commanding ? 'Bấm chuột phải xuống đất, không phải vào ô này.' : 'Bấm chuột trái để chọn đội, rồi chuột phải xuống đất.');
    });
  }

  update(): void {
    const { view, me, squads, commanded } = this.ctx.state;
    const playing = !!view && !!me && (view.phase === 'day' || view.phase === 'night');
    this.root.hidden = !playing || squads.length === 0;
    if (!playing || squads.length === 0) { this.places = []; return; }
    const ids = squads.map(b => b.id);
    this.places = view.phase === 'day' ? ids : [...this.places, ...ids.filter(id => !this.places.includes(id))];
    const hero = heroOf(me.faction), life = me.heroMaxHp > 0 ? Math.round((me.heroHp / me.heroMaxHp) * 100) : 0;
    const card = (id: number, on: boolean, cls: string, title: string, inside: string): string =>
      `<div class="squad ${on ? 'on' : ''} ${cls}" role="button" data-act="command" data-arg="${id}" title="${esc(title)}">${inside}</div>`;
    const cards = this.places.map(id => {
      const b = squads.find(s => s.id === id);
      if (!b) return '<div class="squad is-lost"><b>Mất nhà</b></div>';
      const front = frontOf(b.x, b.z), home = front.sides.includes(b.side), more = Math.round(front.power * 100);
      const share = Math.round((b.alive / Math.max(1, b.size)) * 100), place = placeOf(b);
      return card(b.id, b === commanded, 'is-' + b.doing, `${buildingName(b)}: ${b.alive}/${b.size} quân, ${place.toLowerCase()}, ${DOING[b.doing].toLowerCase()}${home ? `, đúng mặt nhà nên đánh mạnh hơn ${more}%` : ''}. Bấm để điều đội này.`,
        `${unitPic(b.unit!, '', b.build?.tier)}<i class="count">${b.alive}/${b.size}</i><div class="life"><i style="width:${share}%"></i></div><b>${place}</b><small>${DOING[b.doing]}</small>${home ? `<em class="front">${icon('keep')}+${more}%</em>` : ''}
        ${b.pinned ? `<span class="free" data-act="free" data-arg="${b.id}" title="Bỏ lệnh, để đội tự lo">${icon('auto')}</span>` : ''}`);
    }).join('');
    const unit = findActor(commanded?.unit ?? ''), onWall = !!unit && standsOnWall(unit);
    const hint = commanded ? `<div class="hint panel"><b>Đang điều ${esc(buildingName(commanded))}.</b> Bấm <b>chuột phải</b> vào ${onWall ? 'đoạn tường muốn đội tới' : 'chỗ muốn đội tới, ngoài tường là xông ra'}. <span class="dim">Esc: về tướng</span></div>` : '';
    setHtml(this.root, `${hint}<div class="line">${card(-1, !commanded, me.heroAlive ? '' : 'is-dead', commanded ? 'Bấm để điều tướng.' : 'Đang điều tướng: bấm chuột phải xuống đất để tướng đi tới. Phím Tab để đổi sang đội quân.', `${unitPic(hero.id)}<div class="life hero"><i style="width:${life}%"></i></div><b>Tướng</b><small>${me.heroAlive ? commanded ? 'Chờ lệnh' : 'Đang điều' : `Còn ${me.heroCooldowns[0] ?? 0}s`}</small>`)}${cards}</div>`);
  }
}
