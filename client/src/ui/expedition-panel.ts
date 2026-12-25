import { SITES, unavailable, unprepared, visitPoint, VISIT_SECONDS } from '../../../shared/expeditions.ts';
import { CASTLE_HALF, SIDE_NAMES } from '../../../shared/game-constants.ts';
import { h, hex, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

/** The player orders the hero to walk. Only the server can confirm arrival or award a visit. */
export class ExpeditionPanel {
  readonly root = h('div', { id: 'expedition', hidden: true });
  private ctx: UiContext;
  private open = false;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      if (act === 'map') this.toggle();
      if (act === 'home') this.walk(0, 8);
      if (act === 'visit') {
        const index = Number(arg);
        if (SITES[index]) this.walk(...visitPoint(index));
      }
    });
    document.addEventListener('pointerdown', ev => {
      if (this.open && !this.root.contains(ev.target as Node)) this.close();
    }, true);
  }

  private walk(x: number, z: number): void {
    const { state, send } = this.ctx;
    this.open = false;
    state.selectedBuilding = -1;
    state.commanding = -1;
    state.followHero = true;
    state.setPlace({ type: 'none' });
    send({ t: 'hero', x, z });
  }

  toggle(): void {
    const { state } = this.ctx;
    if (state.view?.phase !== 'day' || document.querySelector('#card-table:not([hidden]), #tech:not([hidden]), #hero-sheet:not([hidden]), #notebook:not([hidden])')) return;
    this.open = !this.open;
    if (this.open) {
      state.selectedBuilding = -1;
      state.commanding = -1;
      state.setPlace({ type: 'none' });
    }
    this.update();
  }

  close(): boolean {
    if (!this.open) return false;
    this.open = false;
    this.update();
    return true;
  }

  update(): void {
    const { view, me, tracks } = this.ctx.state;
    const day = view?.phase === 'day', v = me?.visit, hero = me && tracks.get(me.heroId);
    const outside = hero && Math.max(Math.abs(hero.x), Math.abs(hero.z)) > CASTLE_HALF;
    if (!day) this.open = false;
    this.root.hidden = !view || !me || !v || !(day || view.phase === 'night' && (v.site || outside));
    if (!view || !me || !v || this.root.hidden) return;
    const stop = SITES.find(s => s.id === (v.site ?? v.destination));
    const home = (outside || v.destination) && me.heroAlive ? '<button data-act="home" title="Gọi tướng về sân thành">Về thành</button>' : '';
    const name = v.plot !== null ? '✓ Đã phá âm mưu' : v.site && stop ? '✓ ' + stop.name : v.progress ? `Đang ghé · ${v.progress}%` : stop ? 'Đi ' + stop.name : 'Ngoại thành';
    const benefit = v.site === 'battlefield' ? v.freePrep ? 'Miễn phí lượt chuẩn bị tiếp theo' : 'Đã dùng lượt chuẩn bị miễn phí'
      : v.gate !== null ? `Lính ma giữ cổng ${SIDE_NAMES[v.gate]}` : stop?.benefit;
    const note = v.site ? benefit : v.destination ? v.progress ? 'Đứng yên thêm ' + ((100 - v.progress) * VISIT_SECONDS / 100).toFixed(1) + ' giây' : 'Đang trên đường' : '';
    const summary = `<div class="trip-row">${day || v.site ? `<button data-act="map" aria-expanded="${this.open}" ${day ? '' : 'disabled'}>${icon(stop?.icon ?? 'hero')}${name}${day ? '<kbd>M</kbd>' : ''}</button>` : ''}${home}</div>
      ${note ? `<div class="trip-note">${note}${v.progress && !v.site ? `<i style="width:${v.progress}%"></i>` : ''}</div>` : ''}`;
    if (!this.open) { setHtml(this.root, summary); return; }

    const remaining = unprepared(view);
    const places = SITES.map((s, i) => {
      const won = v.site === s.id;
      const reason = unavailable(s.id, v, remaining) ?? (!me.heroAlive ? 'Tướng đang hồi sinh' : null);
      const status = won ? '✓ Đã ghé' : v.destination === s.id ? 'Đang đi' : reason ?? s.compass;
      return `<button class="site ${won ? 'visited' : ''}" style="--site:${hex(s.color)}" data-act="visit" data-arg="${i}" ${reason ? 'disabled' : ''}>
        <span>${icon(s.icon)}${status}</span><b>${s.name}</b><small>${s.benefit}</small></button>`;
    }).join('');
    const free = [!view.forecast.scouted ? 'hướng và loại quái' : '', view.forecast.hidden ? '1 mũi đánh' : ''].filter(Boolean).join(' và ');
    const info = v.plot !== null ? 'Hôm nay tướng đã đi phá âm mưu. Ngày mai lại đi được.' : v.site && stop ? 'Hôm nay đã ghé ' + stop.name + '. Ngày mai hãy chọn nơi khác.'
      : `Chọn nơi để tướng đi tới. Đứng yên ${VISIT_SECONDS} giây để nhận thưởng cho đêm nay.`;
    setHtml(this.root, summary + `<div class="trip-map panel">
      <header><h4>Ngoại thành</h4><button data-act="map" aria-label="Đóng">×</button></header>
      <p>${info}</p><div class="places">${places}</div>
      ${!v.site && v.plot === null && free ? `<p class="trip-intel">Cả đội biết thêm ${free} miễn phí.</p>` : ''}
      <small>Mỗi ngày một nơi · Không ghé hai ngày liên tiếp cùng một nơi</small></div>`);
  }
}
