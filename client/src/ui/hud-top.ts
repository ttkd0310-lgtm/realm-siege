// Top bar, player list, toasts, the big banner and the end-of-match screen.
import { FACTIONS, heroOf } from '../../../shared/actor-catalog.ts';
import { SIDE_NAMES, TOTAL_NIGHTS, type Side } from '../../../shared/game-constants.ts';
import { DIFFICULTIES } from '../../../shared/wave-table.ts';
import { unitPic } from './art.ts';
import { esc, h, hex, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

export class HudTop {
  readonly root = h('div', {});
  private ctx: UiContext;
  private top = h('div', { id: 'top', class: 'panel' });
  /** Sits in the left column, above the forecast. */
  readonly players = h('div', { id: 'players', class: 'panel' });
  /** News goes to the left column; refused orders show up right above the bars they came from. */
  readonly toasts = h('div', { id: 'toasts' });
  readonly errors = h('div', { id: 'errors' });
  private banner = h('div', { id: 'banner' });
  private end = h('div', { id: 'end', hidden: true });

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    this.root.append(this.top, this.banner, this.end);
    onAction(this.root, act => {
      if (act === 'night') ctx.send({ t: 'skipDay' });
      else if (act === 'restart') ctx.send({ t: 'restart' });
      else if (act === 'retry') ctx.send({ t: 'retry' });
    });
  }

  toast(text: string, error = false): void {
    const el = h('div', { class: error ? 'toast error' : 'toast', text });
    const list = error ? this.errors : this.toasts;
    list.append(el);
    while (list.childElementCount > (error ? 2 : 5)) list.firstElementChild!.remove();
    setTimeout(() => el.remove(), 4000);
  }

  showBanner(text: string): void {
    this.banner.textContent = text;
    this.banner.classList.remove('show');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
  }

  update(): void {
    const { view, me, myId } = this.ctx.state;
    const playing = !!view && view.phase !== 'lobby';
    this.root.hidden = this.players.hidden = !playing;
    if (!view || !playing) return;
    const night = view.phase === 'night';
    const keepPct = Math.max(0, Math.round((view.keepHp / view.keepMax) * 100));
    const waiting = view.players.filter(p => p.connected && !p.ready).length;
    const ended = view.phase === 'won' || view.phase === 'lost';
    const clock = ended ? 'Trận đã kết thúc' : night ? `Còn <b>${view.enemiesLeft}</b> quái` : `Trời tối sau <b>${view.timer}</b>s`;
    const readyButton = night || ended ? '' : `<button class="ready-btn ${me?.ready ? 'on' : 'primary'}" data-act="night">${
      me?.ready ? `Đã sẵn sàng<small>chờ ${waiting} người</small>` : 'Đón đêm<small>gọi quái ngay</small>'}</button>`;
    // A small plan of the castle; the sides under attack burn red.
    const wall: Record<string, string> = { 'Bắc': 'M7 7h34v6H7z', 'Nam': 'M7 35h34v6H7z', 'Tây': 'M7 7h6v34H7z', 'Đông': 'M35 7h6v34h-6z' };
    const plan = SIDE_NAMES.map((n, i) => `<path class="${view.attackSides.includes(i as Side) ? 'hot' : ''}" d="${wall[n]}"/>`).join('');
    const sides = view.attackSides.map(s => SIDE_NAMES[s]).join(', ');
    setHtml(this.top, `
      <div id="phase" class="${night ? 'night' : ''}">${icon(night ? 'moon' : 'sun')}<div><strong>Đêm ${view.night}<small>/${TOTAL_NIGHTS}</small></strong><span>${clock}</span></div></div>
      <div id="keep" class="${keepPct < 35 ? 'danger' : ''}" title="Máu Chính điện">${icon('keep')}<div class="bar"><div class="fill" style="width:${keepPct}%"></div><span>${view.keepHp}/${view.keepMax}</span></div></div>
      <div class="purse"><span title="Vàng">${icon('gold')}<b>${me?.gold ?? 0}</b></span><span title="Điểm công nghệ">${icon('tech')}<b>${me?.techPoints ?? 0}</b></span></div>
      <div id="sides" title="Quái ${night ? 'đang đánh' : 'sẽ đánh'} mặt ${sides}"><svg viewBox="0 0 48 48">${plan}<circle cx="24" cy="24" r="5"/></svg><span>${night ? 'Đang đánh' : 'Sẽ đánh'}<b>${sides}</b></span></div>
      ${readyButton}`);
    setHtml(this.players, view.players.map(p => `<div class="row ${p.connected ? '' : 'away'}" style="--accent:${hex(FACTIONS[p.faction].color)}">
      ${unitPic(heroOf(p.faction).id)}<span class="who"><b>${esc(p.name)}</b>${p.connected ? p.id === myId ? 'bạn' : esc(FACTIONS[p.faction].name) : '<span class="bad">mất kết nối</span>'}</span>
      <span class="kills" title="Số quái đã hạ">${icon('skull')}${p.kills}</span></div>`).join(''));
    this.end.hidden = !ended;
    if (ended) {
      const won = view.phase === 'won';
      const best = Math.max(...view.players.map(p => p.kills));
      setHtml(this.end, `<div class="box panel ${won ? 'won' : 'lost'}">${icon(won ? 'hero' : 'skull', 'crest')}<h1>${won ? 'Giữ được thành!' : 'Thành thất thủ'}</h1>
        <p>${won ? 'Bình minh thứ mười đã lên. Bầy quái tan rã.' : `Chính điện sụp đổ ở đêm ${view.night}.`}</p>
        ${won && view.difficulty + 1 < DIFFICULTIES.length ? `<p class="gold">Đã mở độ khó ${esc(DIFFICULTIES[view.difficulty + 1].name)}: ${esc(DIFFICULTIES[view.difficulty + 1].desc)}</p>` : ''}
        <div class="score">${view.players.map(p => `<div class="${p.kills === best && best > 0 ? 'best' : ''}" style="--accent:${hex(FACTIONS[p.faction].color)}">${unitPic(heroOf(p.faction).id)}<b>${esc(p.name)}</b><span>${icon('skull')} ${p.kills}</span> <span class="gold" title="Sao giành được qua các đêm">★ ${p.stars}/${TOTAL_NIGHTS * 3}</span></div>`).join('')}</div>
        ${!won && view.retries > 0 ? `<p>Nhà, vàng và cấp vẫn còn nguyên, quái đêm đó sẽ yếu hơn. Còn ${view.retries} lần đánh lại.</p><button class="primary big" data-act="retry">Đánh lại đêm ${view.night}</button> ` : ''}
        <button class="${!won && view.retries > 0 ? '' : 'primary'} big" data-act="restart">Về phòng chờ</button></div>`);
    }
  }
}
