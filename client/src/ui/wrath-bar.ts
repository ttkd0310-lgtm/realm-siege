// The gauge of wrath beside the hero's skills. Full, it opens a small compass: one press on a side
// of the castle sends the faction's great spell over the field before it.
import { ACTORS } from '../../../shared/actor-catalog.ts';
import { WRATH_WARNING } from '../../../shared/friendly-fire.ts';
import type { FactionId } from '../../../shared/actor-types.ts';
import { SIDE_NAMES, type Side } from '../../../shared/game-constants.ts';
import { inWrathArea, WRATHS } from '../../../shared/wrath.ts';
import { WRATH_LIGHT } from '../comic/wrath-houses.ts';
import { outwardOf, tangentOf } from '../../../shared/castle-layout.ts';
import { esc, h, hex, onAction, setHtml } from './dom-helpers.ts';
import { keyNote } from '../touch.ts';
import type { UiContext } from './ui-context.ts';

const KEY = 'KeyB', LABEL = 'B';
const INK = '#1d1226';
/** One picture for each spell, in the thick line of the other icons. */
const ART: Record<FactionId, string> = {
  holy: `<path d="M9 21l5-10 6 7 4-13 4 13 6-7 5 10-3 9H12z" fill="#ffe9a3"/><path d="M13 30h22v6c0 5-6 8-11 8s-11-3-11-8z" fill="#fff8dc"/><path d="M18 35h4M26 35h4" stroke-width="4"/>`,
  ivory: `<path d="M31 25l11-15-15 11z" fill="#8fb4ff"/><path d="M20 20l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#eef4ff"/><path d="M36 30l6-8M22 14l4-9" />`,
  fury: `<path d="M13 21C5 19 3 12 6 5c3 6 6 7 10 8M35 21c8-2 10-9 7-16-3 6-6 7-10 8" fill="#f0e6cc"/><path d="M12 18c0-6 6-8 12-8s12 2 12 8v10c0 8-6 15-12 15s-12-7-12-15z" fill="#e2502c"/><path d="M16 23l6 3M32 23l-6 3" stroke-width="4"/><path d="M18 35h12" />`,
  wild: `<path d="M21 27h6v16h-6z" fill="#8a5a36"/><path d="M24 4c8 0 11 6 10 10 6 2 7 13-2 15H16C7 27 8 16 14 14 13 10 16 4 24 4z" fill="#6fd04e"/><path d="M19 18h1M28 18h1" stroke-width="4"/><path d="M20 24c2 2 6 2 8 0" />`,
};
export const wrathIcon = (faction: FactionId): string => `<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${ART[faction]}</svg>`;

export class WrathBar {
  readonly root = h('div', { id: 'wrath-bar' });
  private ctx: UiContext;
  private open = false;
  private wasFull = false;
  /** The side to light on the ground while the player is choosing; null for none. */
  onAim: (side: Side | null) => void = () => {};
  onReady: () => void = () => {};
  /** The last side pointed at, kept while the panel is redrawn. */
  private aimed: Side | null = null;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, (act, arg) => {
      if (act === 'open') this.press();
      else if (act === 'side') this.cast(Number(arg) as Side);
    });
    this.root.addEventListener('pointerover', ev => {
      const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act="side"]');
      if (el) this.aim(Number(el.dataset.arg) as Side);
      const gauge = (ev.target as HTMLElement).closest<HTMLElement>('.gauge');
      if (gauge && !this.open) ctx.tooltip(this.tip(), gauge);
    });
    this.root.addEventListener('pointerout', () => ctx.tooltip(null));
    document.addEventListener('pointerdown', ev => {
      if (this.open && !this.root.contains(ev.target as Node)) this.close();
    }, true);
    addEventListener('keydown', ev => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target instanceof HTMLInputElement || this.root.hidden) return;
      if (ev.code === KEY && document.querySelector('#card-table:not([hidden]), #tech:not([hidden]), #hero-sheet:not([hidden]), #notebook:not([hidden])')) return;
      if (ev.code === KEY) this.press(true);
      else if (ev.code === 'Escape' && this.open) { ev.stopImmediatePropagation(); this.close(); }
    }, true);
  }

  private get full(): boolean {
    const { me } = this.ctx.state;
    return !!me && !me.wrathBlocked && me.wrathMax > 0 && me.wrath >= me.wrathMax;
  }

  private tip(): string {
    const { me } = this.ctx.state;
    if (!me) return '';
    const w = WRATHS[me.faction];
    return `<h5>${esc(w.spell)}</h5><div>${esc(w.desc)}</div><div class="dim">Nộ ${Math.floor(me.wrath)}/${me.wrathMax}. Quái chết ban đêm khi ${esc(w.name)} còn đứng thì nộ tăng. Đầy nộ, bấm ${LABEL} rồi chọn một mặt thành.</div>`;
  }

  /** Monsters before each side, to say where the spell does most. */
  private counts(): number[] {
    const out = [0, 0, 0, 0];
    for (const t of this.ctx.state.tracks.values()) {
      if (ACTORS[t.cur.def]?.team !== 1) continue;
      for (const s of [0, 1, 2, 3] as const) {
        if (inWrathArea(outwardOf(s, t.x, t.z), tangentOf(s, t.x, t.z))) out[s]++;
      }
    }
    return out;
  }

  private busiest(): Side {
    const n = this.counts();
    return n.indexOf(Math.max(...n)) as Side;
  }

  /** The key opens the compass, and pressed again casts at the side that is lit. */
  press(key = false): void {
    const { view, me } = this.ctx.state;
    if (!view || !me) return;
    if (this.open) { if (key && this.aimed !== null) this.cast(this.aimed); else this.close(); return; }
    if (me.wrathBlocked) { this.ctx.toast('Nhà tích nộ vừa bị phá. Đợi đến sáng để sửa lại!', true); return; }
    if (!this.full) { this.ctx.toast(`Nộ mới được ${Math.floor(me.wrath)}/${me.wrathMax}. Hạ thêm quái đi đã!`, true); return; }
    if (view.phase !== 'night') { this.ctx.toast('Để dành cho ban đêm, giờ có con quái nào đâu.', true); return; }
    this.open = true;
    this.ctx.tooltip(null);
    this.aim(this.busiest());
  }

  private aim(side: Side | null): void {
    if (this.aimed === side) return;
    this.aimed = side;
    this.onAim(side);
    if (side !== null) this.update();
  }

  private close(): void {
    this.open = false;
    this.aim(null);
    this.update();
  }

  private cast(side: Side): void {
    this.ctx.send({ t: 'wrath', side });
    this.close();
  }

  update(): void {
    const { view, me } = this.ctx.state;
    const show = !!view && !!me && me.wrathMax > 0 && (view.phase === 'day' || view.phase === 'night');
    this.root.hidden = !show;
    if (!show || !me || !view) { this.open = false; this.wasFull = false; this.aim(null); return; }
    const full = this.full;
    if (full && !this.wasFull) this.onReady();
    this.wasFull = full;
    if (this.open && (!full || view.phase !== 'night')) { this.close(); return; }
    const w = WRATHS[me.faction], share = Math.min(1, me.wrath / me.wrathMax), n = this.open ? this.counts() : [], most = Math.max(1, ...n);
    const compass = this.open ? `<div class="compass panel"><b>${esc(w.spell)}</b><div class="rose">${SIDE_NAMES.map((name, i) =>
      `<button data-act="side" data-arg="${i}" class="s${i} ${i === this.aimed ? 'on' : ''}"><b>${name}</b><small>${n[i] ? `${n[i]} quái` : 'trống'}</small>${n[i] === most ? '<em>đông nhất</em>' : ''}</button>`).join('')}<span class="fort">${wrathIcon(me.faction)}</span></div>
      <div class="misfire-warning">${WRATH_WARNING}</div>
      <small class="dim">Bấm một mặt${keyNote(`, hoặc ${LABEL} lần nữa để đánh mặt đang sáng`)}</small></div>` : '';
    setHtml(this.root, `${compass}<div class="gauge ${full ? 'full' : ''} ${this.open ? 'armed' : ''}" role="button" data-act="open" style="--light:${hex(WRATH_LIGHT[me.faction])};--fill:${(share * 100).toFixed(0)}%">
      <i></i>${wrathIcon(me.faction)}<span class="key">${LABEL}</span><b>${me.wrathBlocked ? 'Đã bị phá' : full ? 'Phép nộ!' : `${Math.floor(me.wrath)}/${me.wrathMax}`}</b></div>`);
  }
}

/** The frame round a great spell: the night closes in and its name stands over the field. */
export class WrathVeil {
  readonly root = h('div', { id: 'wrath-veil', hidden: true });

  show(faction: FactionId, who: string): void {
    this.root.style.setProperty('--light', hex(WRATH_LIGHT[faction]));
    this.root.innerHTML = `<div class="title"><b>${esc(WRATHS[faction].spell)}</b><span>${esc(who)}</span></div>`;
    this.root.className = '';
    this.root.hidden = false;
  }

  end(): void { this.root.classList.add('leaving'); setTimeout(() => { if (this.root.classList.contains('leaving')) this.root.hidden = true; }, 500); }
}
