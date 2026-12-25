// The card at dawn answers three questions in pictures: who carried the night, what became of the walls,
// and what the player's choices were worth. Put away, it waits as a small tab until the next night.
import { findActor, heroOf } from '../../../shared/actor-catalog.ts';
import { SIDE_NAMES, type Side } from '../../../shared/game-constants.ts';
import { plotDef, type PlotId } from '../../../shared/plots.ts';
import { HERO_SQUAD } from '../../../shared/squad-build.ts';
import type { BuildingView, NightReport, PlayerView } from '../../../shared/protocol.ts';
import { unitPic } from './art.ts';
import { pickFace, squadLabel } from './card-text.ts';
import { esc, h, onAction, setHtml } from './dom-helpers.ts';
import { icon } from './icon-set.ts';
import type { UiContext } from './ui-context.ts';

type Mine = NightReport['players'][number];
type Choice = Mine['picks'][number];

const GOALS = ['Chính điện vẹn nguyên', 'Tường không vỡ', 'Tướng không gục'];
const CARRIES = 3, CHOICES = 5;
/** What a choice was worth, in the words of a player. */
const WORTH: Record<Choice['unit'], (n: string) => string> = {
  kills: n => `hạ ${n} quái`, damage: n => `thêm ${n} sát thương`, stopped: n => `cản ${n} quái`, healed: n => `hồi ${n} máu`,
  seconds: n => `bớt ${n} giây hồi chiêu`, gold: n => `giữ được ${n} vàng`, times: n => `có tác dụng ${n} lần`,
};
const FOILED_BY: Record<string, string> = { trap: 'nhờ bẫy', ambush: 'nhờ mai phục', hero: 'nhờ tướng ra phá', fight: 'nhờ đánh chặn' };

const short = (n: number): string => (n >= 10000 ? `${Math.round(n / 1000)} nghìn` : `${Math.round(n)}`);

export class DawnReport {
  readonly root = h('div', { id: 'dawn', class: 'panel', hidden: true });
  private ctx: UiContext;
  /** The report shown last; null until the first view, so that a reload brings no old card back. */
  private shown: string | null = null;
  private folded = false;
  /** Opens the reward table; set by whoever owns it. */
  onRewards: () => void = () => undefined;

  constructor(ctx: UiContext) {
    this.ctx = ctx;
    onAction(this.root, act => {
      this.fold(act !== 'open');
      if (act === 'rewards') this.onRewards();
    });
  }

  private fold(on: boolean): void {
    this.folded = on;
    this.update();
  }

  /** Puts the open card away; false when there was none. */
  close(): boolean {
    if (this.root.hidden || this.folded) return false;
    this.fold(true);
    return true;
  }

  update(): void {
    const { view, me, myId } = this.ctx.state;
    if (!view) { this.root.hidden = true; return; }
    const report = view.report, key = report ? `${report.night}:${report.lost}:${report.seconds}` : '';
    if (key !== this.shown) {
      this.folded = this.shown === null;
      this.shown = key;
    }
    const mine = report?.players[myId];
    this.root.hidden = !report || !mine || !me || view.phase !== 'day';
    if (!report || !mine || !me || this.root.hidden) return;
    this.root.classList.toggle('folded', this.folded);
    this.root.classList.toggle('lost', report.lost);
    if (this.folded) {
      setHtml(this.root, `<button data-act="open">${icon(report.lost ? 'skull' : 'sun')}Tổng kết đêm ${report.night}</button>`);
      return;
    }
    setHtml(this.root, `<div class="dawn-head"><h3>${report.lost ? `Thua đêm ${report.night}, vì sao?` : `Qua đêm ${report.night}!`}</h3>
        ${report.lost ? '' : `<div class="stars">${GOALS.map((g, i) => `<div class="${mine.stars[i] ? 'won' : ''}" style="--n:${i}"><i>★</i><span>${g}</span></div>`).join('')}</div>`}</div>
      <div class="dawn-body">
        <section><h4>Ai gánh trận</h4>${this.carries(mine, me)}</section>
        <section><h4>Tường thành</h4>${this.walls(report)}</section>
        <section><h4>Lựa chọn của bạn</h4>${this.choices(mine, me, view.buildings)}</section>
      </div>
      <div class="dawn-foot"><span title="Quái hạ được">${icon('skull')}<b>${mine.kills}</b></span><span title="Vàng kiếm được">${icon('gold')}<b>+${mine.gold}</b></span>
        ${!report.lost && mine.stars.every(Boolean) ? '<em>Đêm hoàn hảo: thêm 1 lượt đổi thẻ</em>' : ''}
        <button data-act="fold">Cất đi</button>${me.rewards > 0 ? `<button class="primary" data-act="rewards">${icon('card')}Chọn thưởng${me.rewards > 1 ? ` (${me.rewards})` : ''}</button>` : ''}</div>`);
  }

  /** The strongest first and large, the hero counted with the squads; the bars compare them at a glance. */
  private carries(mine: Mine, me: PlayerView): string {
    const hero = heroOf(me.faction);
    const all = [
      ...mine.squads.map(s => ({ pic: unitPic(s.unit, '', s.tier), name: findActor(s.unit)?.name ?? '', share: s.share, kills: s.kills, fallen: s.fallen })),
      { pic: unitPic(hero.id), name: 'Tướng của bạn', share: mine.heroShare, kills: mine.heroKills, fallen: 0 },
    ].filter(c => c.share > 0).sort((a, b) => b.share - a.share).slice(0, CARRIES);
    if (all.length === 0) return '<p class="none">Chưa ai đánh được gì.</p>';
    return all.map((c, i) => `<div class="carry ${i === 0 ? 'top' : ''}">${c.pic}<div><b>${esc(c.name)}</b>
      <div class="share"><em style="width:${Math.round((c.share / all[0].share) * 100)}%"></em></div><small>${c.share}% sát thương, hạ ${c.kills}${c.fallen > 0 ? `, ngã ${c.fallen}` : ''}</small></div></div>`).join('');
  }

  private walls(report: NightReport): string {
    const broken = report.breaches.map(b => {
      const plot = b.by.startsWith('plot:') ? plotDef(b.by.slice(5) as PlotId) : null, unit = plot ? undefined : findActor(b.by);
      return `<div class="broke">${plot ? icon(`plot-${plot.id}`) : unit ? unitPic(unit.id) : icon('harm-breach')}<div><b>Vỡ tường ${SIDE_NAMES[b.side as Side]}${b.count > 1 ? `, ${b.count} đoạn` : ''}</b>
        <small>${plot ? `vì ${esc(plot.name)}` : unit ? `${esc(unit.name)} gây ${b.percent}%` : 'không rõ con nào'}</small></div></div>`;
    }).join('') || `<div class="held">${icon('wall')}<div><b>Không mặt nào vỡ</b></div></div>`;
    // A plot that brought a wall down is already told by that wall.
    const plots = report.plots.filter(p => !report.breaches.some(b => b.by === `plot:${p.id}`)).map(p => {
      const good = p.end === 'foiled' || p.end === 'broken', how = p.by ? FOILED_BY[p.by] ?? '' : '';
      const word = p.end === 'foiled' ? `chặn được ${how}` : p.end === 'broken' ? `đã gây hại, rồi bị phá ${how}` : p.end === 'done' ? 'không chặn kịp, đã gây hại' : 'chưa kịp làm xong';
      return `<div class="${good ? 'held' : p.end === 'done' ? 'broke' : ''}">${icon(`plot-${p.id}`)}<div><b>${esc(plotDef(p.id).name)}</b><small>${word.trim()}</small></div></div>`;
    }).join('');
    return broken + plots;
  }

  /** A squad whose house did not last the night. */
  private fallenName(mine: Mine, id: number): string {
    const name = findActor(mine.squads.find(s => s.id === id)?.unit ?? '')?.name;
    return name ? `${name}, nhà đã sập` : 'Đội có nhà đã sập';
  }

  /** In the order of the report, fresh and harmful ones first. One that did nothing, or did harm, says so: that is as useful as one that saved the night. */
  private choices(mine: Mine, me: PlayerView, buildings: ReadonlyArray<BuildingView>): string {
    if (mine.picks.length === 0) return '<p class="none">Chưa có lựa chọn nào đo được. Thẻ, bẫy và mai phục sẽ được tính ở đây.</p>';
    const all = mine.picks;
    const rows = all.slice(0, CHOICES).map(p => {
      const face = pickFace(p, me, buildings), home = buildings.find(b => b.id === p.squad), whose = p.what !== 'reward' || p.squad === HERO_SQUAD ? '' : home ? `${squadLabel(home)}: ` : `${this.fallenName(mine, p.squad)}: `;
      const word = p.amount > 0 ? WORTH[p.unit](short(p.amount)) : p.amount < 0 ? 'đang làm yếu đi' : 'chưa giúp được gì';
      return `<div class="worth ${p.amount > 0 ? '' : p.amount < 0 ? 'harm' : 'idle'}">${face.pic}<div><b>${esc(face.name)}${p.fresh ? '<i>mới</i>' : ''}</b><small>${esc(whose + word)}</small></div></div>`;
    }).join('');
    return rows + (all.length > CHOICES ? `<p class="none">và ${all.length - CHOICES} lựa chọn khác</p>` : '');
  }
}
