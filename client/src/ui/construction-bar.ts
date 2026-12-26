// Bottom bar: squads of the player's faction, shared buildings, towers and wall upgrades.
import { findActor, squadKindsOf } from '../../../shared/actor-catalog.ts';
import { baseJobsOf } from '../../../shared/squad-build.ts';
import { SUPPORT_BUILDINGS, WALL_UPGRADE_COST, type BuildingKind } from '../../../shared/building-catalog.ts';
import { AGES, ageOf, BEAST_NIGHT } from '../../../shared/ages.ts';
import { beastCap, SIDE_NAMES, type Side } from '../../../shared/game-constants.ts';
import { footprintOf } from '../../../shared/placement-rules.ts';
import { BRANCH_NAMES, isUnlocked, techSum, unlockNodeOf, type TechStat } from '../../../shared/tech-catalog.ts';
import { housePic, pips, unitPic } from './art.ts';
import { esc, h, hex, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import { isTouch } from '../touch.ts';
import { unitTooltip, type UiContext } from './ui-context.ts';

export type Tab = 'squad' | 'beast' | 'house' | 'wall';

export class ConstructionBar {
  readonly root = h('div', { id: 'buildbar' });
  private ctx: UiContext;

  /** The player's own choice for the current phase; null means follow the phase (open by day, folded at night). */
  private folded: boolean | null = null;
  private lastPhase = '';
  private tab: Tab = 'squad';

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      const { state } = ctx;
      const place = state.place;
      if (act === 'fold') {
        this.folded = !this.isFolded();
        this.update();
      } else if (act === 'tab') {
        this.tab = arg as Tab;
        this.update();
      } else if (act === 'unit') {
        const unit = findActor(arg);
        if (!unit) return;
        const same = place.type === 'build' && place.unit?.id === arg;
        state.setPlace(same ? { type: 'none' } : { type: 'build', kind: 'squad', unit });
      } else if (act === 'support') {
        const same = place.type === 'build' && place.kind === arg && !place.unit;
        state.setPlace(same ? { type: 'none' } : { type: 'build', kind: arg as BuildingKind });
      } else if (act === 'tower') {
        state.setPlace(place.type === 'tower' ? { type: 'none' } : { type: 'tower' });
      } else if (act === 'wall') {
        ctx.send({ t: 'wall', side: Number(arg) as Side });
      }
    });
    this.root.addEventListener('pointerover', ev => {
      const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-tip]');
      if (!el) return;
      const unit = findActor(el.dataset.tip!);
      const support = SUPPORT_BUILDINGS.find(s => s.kind === el.dataset.tip);
      if (unit) ctx.tooltip(unitTooltip(unit) + this.lockNote(unit.id), el);
      else if (support) ctx.tooltip(`<h5>${esc(support.name)}</h5><div>${esc(support.desc)}</div>${this.lockNote(support.kind)}${
        support.kind === 'tower' ? '' : `<div class="dim">Chiếm ${footprintOf(support.kind, null).join(' × ')} m</div>`}`, el);
      else if (el.dataset.tip === 'wall') {
        ctx.tooltip('<h5>Nâng tường</h5><div>Nâng cả một mặt tường và cổng. Cấp 3 có gai, phản sát thương lên quái đánh gần.</div>', el);
      }
    });
    this.root.addEventListener('pointerout', () => ctx.tooltip(null));
  }

  /** Tooltip line naming the tech node a locked squad kind is waiting for. */
  private lockNote(unitId: string): string {
    const me = this.ctx.state.me;
    const node = me && unlockNodeOf(me.faction, unitId);
    if (!me || !node || me.tech.includes(node.id)) return '';
    return `<div style="color:#ff9d7a;margin-top:4px">Cần học "${esc(node.name)}" ở nhánh ${esc(BRANCH_NAMES[me.faction][node.branch])}${isTouch() ? '' : ' (phím T)'}.</div>`;
  }

  private isFolded(): boolean {
    return this.folded ?? this.ctx.state.view?.phase === 'night';
  }

  /** Opens the bar at one of its tabs. */
  show(tab: Tab): void {
    this.folded = false;
    this.tab = tab;
    this.update();
  }

  update(): void {
    const { view, me, place } = this.ctx.state;
    const playing = !!view && !!me && (view.phase === 'day' || view.phase === 'night');
    this.root.hidden = !playing;
    if (!view || !me || !playing) return;
    if (view.phase !== this.lastPhase) { this.lastPhase = view.phase; this.folded = null; }
    // Folded away at night so the bar does not hide the fight at the south wall.
    this.root.classList.toggle('folded', this.isFolded());
    if (this.isFolded() && place.type !== 'build' && place.type !== 'tower') {
      setHtml(this.root, `<button data-act="fold">${icon('keep')} Xây dựng</button>`);
      return;
    }
    const gold = me.gold;
    const extra = (stat: TechStat) => techSum(me.tech, stat);
    const squadCap = AGES[ageOf(view.night)].squads + extra('squadCap'), giantCap = extra('soleBeast') > 0 ? 1 : beastCap(view.players.length) + extra('giantCap');
    const beastNight = BEAST_NIGHT - extra('eggEarly');
    const mineCount = (beasts: boolean) => view.buildings.filter(b => b.owner === me.id && b.unit && (findActor(b.unit)?.cls === 'giant') === beasts).length;
    const kinds = squadKindsOf(me.faction);
    const owned = new Set(me.tech);
    const card = (act: string, id: string, name: string, cost: number, color: number, pic: string, active: boolean, cls = '') => {
      const locked = !isUnlocked(me.faction, id, owned);
      return `<div class="card ${cls} ${active ? 'active' : ''} ${gold < cost ? 'poor' : ''} ${locked ? 'locked' : ''}" data-act="${act}" data-arg="${id}" data-tip="${id}" style="--accent:${hex(color)}">
        ${pic}${locked ? icon('lock', 'lock') : ''}<span class="name">${esc(name)}</span><span class="cost">${icon('gold')}${cost}</span></div>`;
    };
    const active = (id: string) => place.type === 'build' && (place.unit?.id === id || (!place.unit && place.kind === id));
    let cards = '';
    if (this.tab === 'squad') cards = baseJobsOf(me.faction).map(k => card('unit', k.id, k.name, k.cost, k.color, unitPic(k.id), active(k.id))).join('');
    else if (this.tab === 'beast') {
      cards = view.night < beastNight ? `<div class="empty-note">${icon('egg')}Trứng thánh thú có từ đêm ${beastNight}.</div>`
        : kinds.filter(k => k.cls === 'giant').map(k => card('unit', k.id, k.name, k.cost, k.color, unitPic(k.id), active(k.id), 'giant')).join('');
    } else if (this.tab === 'house') {
      cards = SUPPORT_BUILDINGS.filter(s => !s.faction || s.faction === me.faction).map(s =>
        card(s.kind === 'tower' ? 'tower' : 'support', s.kind, s.name, s.cost, s.color, housePic(s.kind, me.faction), s.kind === 'tower' ? place.type === 'tower' : active(s.kind))).join('');
    } else {
      cards = ([0, 1, 2, 3] as const).map(side => {
        const level = view.wallLevel[side] ?? 1, cost = WALL_UPGRADE_COST[level], full = level >= 3;
        return `<div class="card ${full ? 'done' : gold < cost ? 'poor' : ''} ${!view.forecast.scouted ? 'unknown' : view.attackSides.includes(side) ? 'hot' : ''}" ${full ? '' : `data-act="wall" data-arg="${side}"`} data-tip="wall">
          ${icon('wall')}<span class="name">Mặt ${SIDE_NAMES[side]}</span>${pips(level, 3)}<span class="cost">${full ? 'Tối đa' : `${icon('gold')}${cost}`}</span></div>`;
      }).join('');
    }
    if (this.tab === 'wall' && !view.forecast.scouted) {
      cards += '<div class="unknown">Chưa rõ mặt bị đánh.<br>Dò bầy quái ở bảng Đêm tới.</div>';
    }
    const tab = (id: Tab, art: string, name: string, count = '') =>
      `<button class="tab ${this.tab === id ? 'on' : ''}" data-act="tab" data-arg="${id}">${icon(art)}${name}${count ? ` <b>${count}</b>` : ''}</button>`;
    setHtml(this.root, `<div class="tabs">${tab('squad', 'swords', 'Đội quân', `${mineCount(false)}/${squadCap}`)}${
      tab('beast', 'egg', 'Thánh thú', view.night < beastNight ? '' : `${mineCount(true)}/${giantCap}`)}${tab('house', 'keep', 'Công trình')}${tab('wall', 'wall', 'Tường')}
      <button class="tab fold" data-act="fold" title="Thu gọn bảng xây dựng">✕</button></div><div class="cards panel">${cards}</div>`);
  }
}
