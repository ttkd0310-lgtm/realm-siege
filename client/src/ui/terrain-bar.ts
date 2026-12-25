// By night: the land before every attacked side, whom it helps right now, and a button that sends the hero to turn it.
import { SIDE_NAMES, type Side } from '../../../shared/game-constants.ts';
import { canTurn, MARK_RADIUS, TERRAIN, type TerrainDef, type TerrainView } from '../../../shared/terrain-sides.ts';
import { esc, h, locked, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

/** Whom the land serves at the moment, in a few words. */
export function landWord(def: TerrainDef, land: TerrainView): string {
  if (def.kind === 'hill') return land.holder === 1 ? 'Ta đang giữ' : land.holder === 2 ? 'Quái đang giữ' : 'Chưa ai giữ';
  if (land.state === 2) return 'Suối đóng băng';
  return land.state === 1 ? { forest: 'Rừng đã cháy', stream: 'Cầu đã sập', gorge: 'Đá đã lấp lối' }[def.kind] : 'Giúp quái';
}

export class TerrainBar {
  readonly root = h('div', { id: 'terrain-bar', class: 'panel', hidden: true });
  private ctx: UiContext;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (_, arg) => {
      const { state, send } = ctx, [x, z] = TERRAIN[Number(arg)].mark;
      state.selectedBuilding = -1;
      state.commanding = -1;
      state.setPlace({ type: 'none' });
      send({ t: 'hero', x, z });
    });
  }

  update(): void {
    const { view, me, tracks } = this.ctx.state;
    this.root.hidden = !view || !me || view.phase !== 'night' || view.attackSides.length === 0;
    if (!view || !me || this.root.hidden) return;
    const hero = tracks.get(me.heroId)?.cur;
    const rows = view.attackSides.map(s => {
      const def = TERRAIN[s], land = view.terrain[s], open = canTurn(def, land);
      const there = hero && Math.hypot(hero.x - def.mark[0], hero.z - def.mark[1]) <= MARK_RADIUS;
      const side = SIDE_NAMES[s as Side];
      return `<div class="land ${open ? '' : 'ours'}" ${open ? `role="button" data-act="go" data-arg="${s}" ${locked(me.heroAlive ? null : 'Tướng đang hồi sinh.')}` : ''} title="${esc(open ? `${def.harm} ${def.act}: ${def.gain}` : def.gain)}">${icon(def.icon)}
        <span><b>${open ? (there ? 'Đứng yên...' : esc(def.act)) : esc(landWord(def, land))}</b><small>Mặt ${side}${open ? ` · ${esc(landWord(def, land).toLowerCase())}` : ''}</small></span><i>${open ? '›' : '✓'}</i>
        ${land.progress > 0 && open ? `<em style="width:${Math.round(land.progress * 100)}%"></em>` : ''}</div>`;
    });
    setHtml(this.root, `<h4>Địa hình</h4>${rows.join('')}`);
  }
}
