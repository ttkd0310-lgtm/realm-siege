// Left: army-wide orders and the hero. Right: the selected building and its squad.
import { findActor, standsOnWall } from '../../../shared/actor-catalog.ts';
import { MAX_BUILDING_LEVEL, SELL_REFUND } from '../../../shared/building-catalog.ts';
import { placed, placeNotes } from '../../../shared/house-place.ts';
import { INFLUENCE_RADIUS } from '../../../shared/building-catalog.ts';
import { SIDE_NAMES, type Side } from '../../../shared/game-constants.ts';
import { esc, h, onAction, setHtml } from './dom-helpers.ts';
import { techSum } from '../../../shared/tech-catalog.ts';
import { slotSkill } from '../../../shared/squad-build.ts';
import { housePic, pips, unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { squadBuildHtml, type HeldSigil } from './squad-build-view.ts';
import { raiseCost, raiseGains, raiseProblem, waitsForForge, type Gain } from '../../../shared/upgrade-facts.ts';
import { buildingName, unitTooltip, type UiContext } from './ui-context.ts';

/** How long the panel keeps showing what an upgrade has just changed. */
const RAISED_MS = 7000;
const gainRows = (gains: Gain[]): string => gains.map(g => `<div class="gain-row"><span>${esc(g.what)}</span>${g.before === undefined ? '' : `<i>${esc(g.before)}</i> ▸ `}<b class="good">${esc(g.after)}</b></div>`).join('');

export class OrdersSelection {
  readonly root = h('div', {});
  private ctx: UiContext;
  private held: HeldSigil | null = null;
  /** The upgrade just asked for, shown as done once the level has really changed. */
  private raised: { id: number; level: number; gains: Gain[]; until: number } | null = null;
  /** Lives in the dock at the bottom left, under the skill bar. */
  readonly orders = h('div', { id: 'orders', class: 'panel' });
  private selection = h('div', { id: 'selection', class: 'panel' });

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    this.root.append(this.selection);
    for (const part of [this.orders, this.selection]) this.listen(part);
  }

  private listen(part: HTMLElement): void {
    const { ctx } = this;
    onAction(part, (act, arg) => this.act(act, arg));
    part.addEventListener('pointerover', ev => {
      const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-unit-tip]');
      const unit = el ? findActor(el.dataset.unitTip!) : undefined;
      if (el && unit) ctx.tooltip(unitTooltip(unit, Number(el.dataset.level) || 1), el);
    });
    part.addEventListener('pointerout', () => ctx.tooltip(null));
  }

  /** Arms targeting for a manual skill of a squad or a legendary beast. */
  beginCast(id: number, slot = 0): void {
    const { state } = this.ctx;
    const me = state.me;
    if (!me) return;
    const house = state.view?.buildings.find(b => b.id === id);
    const unit = findActor(house?.unit ?? '');
    const sk = house?.build ? slotSkill(house.build.slots[slot]) : unit?.skill;
    if (!unit || !sk) return;
    state.setPlace({ type: 'cast', id, slot, radius: sk.radius, range: sk.range > 0 ? sk.range : Math.max(unit.range, sk.radius) });
  }

  private act(act: string, arg: string): void {
    const { state, send } = this.ctx;
    const sel = state.selected;
    switch (act) {
      case 'sortie': send({ t: 'stance', id: -1, stance: 'sortie' }); break;
      case 'recall': send({ t: 'stance', id: -1, stance: 'hold' }); break;
      case 'autocast': send({ t: 'autocast', on: !state.me?.autocast }); break;
      case 'side': if (sel) send({ t: 'assign', id: sel.id, side: Number(arg) as Side | -1 }); break;
      case 'stance': if (sel) send({ t: 'stance', id: sel.id, stance: sel.stance === 'hold' ? 'sortie' : 'hold' }); break;
      case 'move':
        if (sel) {
          state.rot = sel.rot;
          state.setPlace(state.place.type === 'move' ? { type: 'none' } : { type: 'move', id: sel.id });
        }
        break;
      case 'upgrade':
        if (!sel) break;
        this.raised = { id: sel.id, level: sel.level + 1, gains: raiseGains(sel), until: performance.now() + RAISED_MS };
        setTimeout(() => this.update(), RAISED_MS + 50);
        send({ t: 'upgrade', id: sel.id });
        break;
      case 'forge': {
        // The way out of the usual dead end: straight to the forge the house is waiting for.
        const forge = state.view?.buildings.find(b => b.owner === state.myId && b.kind === 'forge');
        if (forge) state.select(forge.id);
        else state.setPlace({ type: 'build', kind: 'forge' });
        break;
      }
      case 'sell': if (sel) { send({ t: 'sell', id: sel.id }); state.select(-1); } break;
      case 'sigilFrom': {
        const [slot, index] = arg.split(':').map(Number);
        const same = this.held?.from === sel?.id && this.held?.slot === slot && this.held.index === index;
        this.held = sel && !same ? { from: sel.id, slot, index } : null;
        this.update();
        break;
      }
      case 'sigilTo':
        if (sel && this.held) send({ t: 'sigil', ...this.held, to: sel.id, toSlot: Number(arg) });
        this.held = null;
        break;
      case 'cast': if (sel) this.beginCast(sel.id, Number(arg) || 0); break;
      case 'school': if (sel) send({ t: 'school', id: sel.id, unit: arg }); break;
      default:
    }
  }

  update(): void {
    const { view, me, selected, myId } = this.ctx.state;
    const playing = !!view && !!me && (view.phase === 'day' || view.phase === 'night');
    this.root.hidden = this.orders.hidden = !playing;
    if (!view || !me || !playing) return;
    const melee = view.buildings.filter(b => b.owner === myId && b.unit && findActor(b.unit)?.cls === 'melee');
    const out = melee.filter(b => b.stance === 'sortie').length;
    setHtml(this.orders, `
      <div class="row army" title="Quân cận chiến: ${out}/${melee.length} đội đang ở ngoài thành (phím Space)">
        <button class="big ${out > 0 ? 'on' : 'primary'}" data-act="sortie">${icon('sortie')}<span>Xông ra<small>${out}/${melee.length} đội</small></span></button>
        <button class="big" data-act="recall">${icon('recall')}<span>Thu quân<small>Space</small></span></button>
        <button class="auto ${me.autocast ? 'on' : ''}" data-act="autocast" title="Thánh thú và tướng tự dùng chiêu: ${me.autocast ? 'đang bật' : 'đang tắt'}">${icon('auto')}</button></div>`);

    this.selection.hidden = !selected;
    if (!selected) return;
    const unit = selected.unit ? findActor(selected.unit) : undefined;
    const mine = selected.owner === myId;
    const owner = view.players[selected.owner];
    const cost = raiseCost(selected);
    const forgeLevel = Math.max(0, ...view.buildings.filter(b => b.owner === myId && b.kind === 'forge').map(b => b.level));
    const problem = raiseProblem(selected, me.gold, forgeLevel), noForge = waitsForForge(selected, forgeLevel);
    const maxed = selected.level >= MAX_BUILDING_LEVEL;
    const onWall = !!unit && standsOnWall(unit);
    const sideButtons = ([0, 1, 2, 3] as const).map(s =>
      `<button class="${selected.side === s && (selected.pinned || !onWall) ? 'on' : ''} ${view.attackSides.includes(s) ? 'hot' : ''}" data-act="side" data-arg="${s}">${SIDE_NAMES[s]}${''}</button>`).join('');
    const sides = unit ? `<div class="stat">Giữ mặt:</div><div class="row">${sideButtons}</div>
      <div class="row"><button class="${selected.pinned ? '' : 'on'}" data-act="side" data-arg="-1" title="${onWall ? 'Ban ngày dàn quanh tường, ban đêm tự chạy tới chỗ có quái' : 'Dò ra mặt nào bị đánh thì đội tự sang mặt đó. Chưa dò thì giữ mặt của nhà mình, trời tối mới chạy sang.'}">${selected.pinned ? 'Cho đội tự chọn mặt' : onWall ? 'Tự chạy tới chỗ có quái' : 'Tự sang mặt sắp bị đánh'}</button></div>
      ${view.attackSides.length === 0 || view.attackSides.includes(selected.side) || onWall && !selected.pinned ? '' : '<div class="dim">Đêm này quái không đánh mặt đội đang giữ.</div>'}` : '';
    // Wall-top squads never leave the wall, so they get no sortie toggle.
    const leavesCastle = !!unit && (unit.flying || unit.range <= 6);
    const stance = leavesCastle
      ? `<div class="row"><button class="${selected.stance === 'sortie' ? 'on' : ''}" data-act="stance">${
        selected.stance === 'sortie' ? 'Đang xông ra (bấm để thu về)' : 'Đang giữ cổng (bấm để xông ra)'}</button></div>` : '';
    const wait = selected.build ? -1 : selected.cooldowns[0] ?? -1;
    const cast = wait >= 0
      ? `<div class="row"><button class="primary" data-act="cast" ${wait > 0 || selected.alive === 0 ? 'disabled' : ''}>${
        esc(unit?.skill?.name ?? 'Chiêu')}${wait > 0 ? ` (${wait}s)` : ''}</button></div>` : '';
    const build = squadBuildHtml(selected, view, me, mine, this.held);
    const moving = this.ctx.state.place.type === 'move';
    const fixed = view.phase === 'night' && techSum(me.tech, 'nightMove') <= 0;
    const spent = !fixed && !selected.loose && me.houseMoves <= 0;
    const move = selected.slot < 0
      ? `<div class="row"><button class="${moving ? 'on' : ''}" data-act="move" ${fixed ? 'data-why="Chỉ dời nhà được vào ban ngày."' : spent ? 'data-why="Hôm nay đã dời 1 nhà cũ rồi. Sáng mai dời tiếp được."' : ''}>${
        moving ? 'Bấm vào chỗ mới trong sân' : `${icon('move')}Dời nhà${fixed || me.houseMoves > 9 ? '' : selected.loose ? ' (tùy ý hôm nay)' : ` (còn ${me.houseMoves} lượt)`}`}</button></div>` : '';
    const yard = view.buildings.filter(b => b.slot < 0), place = selected.slot < 0
      ? placeNotes(placed(selected), yard.filter(b => b.owner === selected.owner).map(placed), yard.map(placed), view.attackSides, INFLUENCE_RADIUS + techSum(owner?.tech ?? [], 'influence'))
        .map(n => `<div class="place-note ${n.tone}">${esc(n.text)}</div>`).join('') : '';
    const done = this.raised?.id === selected.id && this.raised.level === selected.level && performance.now() < this.raised.until;
    // Raising and selling come first, so they never hide below the fold of a long panel.
    const trade = mine ? `<div class="row">
          ${maxed ? '<button data-why="Nhà đã đạt cấp cao nhất.">Cấp tối đa</button>'
      : noForge ? `<button class="primary" data-act="forge">${icon('upgrade')}${forgeLevel === 0 ? 'Dựng Lò rèn trước' : `Tới Lò rèn để nâng lên cấp ${selected.level}`}</button>`
        : `<button class="${problem ? '' : 'primary'}" data-act="upgrade" ${problem ? `data-why="${esc(problem)}"` : ''}>${icon('upgrade')}Lên cấp ${selected.level + 1} ${icon('gold')}${cost}</button>`}
          <button data-act="sell" ${view.phase === 'night' ? 'disabled' : ''}>${icon('sell')}Bán +${Math.round(selected.spent * (techSum(me.tech, 'salvage') > 0 ? 1 : SELL_REFUND))}</button>
        </div>${done ? `<div class="raise done"><b class="good">✓ Đã lên cấp ${selected.level}</b>${gainRows(this.raised!.gains)}</div>`
      : maxed ? '' : `<div class="raise"><b>Lên cấp ${selected.level + 1} thì:</b>${gainRows(raiseGains(selected))}${problem ? `<div class="loss">${esc(problem)}</div>` : ''}</div>`}` : '<div class="dim">Công trình của đồng đội.</div>';
    const controls = mine ? cast : '';
    setHtml(this.selection, `
      <div class="sel-head" ${unit ? `data-unit-tip="${unit.id}" data-level="${selected.level}"` : ''}>
        ${unit ? unitPic(unit.id, '', selected.build?.tier) : housePic(selected.kind, owner?.faction ?? me.faction, selected.level)}
        <div><h4>${esc(buildingName(selected))}</h4>${pips(selected.level, MAX_BUILDING_LEVEL)}<span class="dim">${mine ? '' : `của ${esc(owner?.name ?? '?')}`}</span></div></div>
      <div class="meter" title="Máu của nhà">${icon('keep')}<div class="bar"><div class="fill" style="width:${Math.round((selected.hp / Math.max(1, selected.maxHp)) * 100)}%"></div><span>${selected.hp}/${selected.maxHp}</span></div></div>
      ${unit ? `<div class="meter" title="Số quân còn sống">${icon('swords')}<div class="bar"><div class="fill troops" style="width:${Math.round((selected.alive / Math.max(1, selected.size)) * 100)}%"></div><span>${selected.alive}/${selected.size} quân</span></div></div>` : ''}
      ${mine ? `${sides}${stance}` : ''}
      ${trade}
      ${place ? `<div class="place-notes"><b>Chỗ đứng của nhà</b>${place}</div>` : ''}
      ${mine && selected.slot < 0 ? move : ''}
      ${build}
      ${controls}`);
  }
}
