// The build notebook: every advanced and legendary job of a faction, with the recipe,
// and the skill once the player has raised that job in some match.
import { FACTIONS, findActor } from '../../../shared/actor-catalog.ts';
import { FACTION_IDS, type FactionId } from '../../../shared/actor-types.ts';
import { FUSIONS } from '../../../shared/job-fusions.ts';
import { SCHOOLS } from '../../../shared/job-schools.ts';
import { LEGEND_NIGHT, RISE_CARDS } from '../../../shared/squad-build.ts';
import { knownJobs } from '../progress-store.ts';
import { unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { keyNote } from '../touch.ts';
import { esc, h, hex, onAction, setHtml } from './dom-helpers.ts';

export class NotebookPanel {
  readonly root = h('div', { id: 'notebook', class: 'panel', hidden: true });
  private faction: FactionId = 'holy';

  constructor() {
    onAction(this.root, (act, arg) => {
      if (act === 'close') this.root.hidden = true;
      else if (act === 'faction') { this.faction = arg as FactionId; this.render(); }
    });
  }

  toggle(faction?: FactionId): void {
    if (faction) this.faction = faction;
    this.root.hidden = !this.root.hidden;
    this.render();
  }

  close(): boolean {
    const was = !this.root.hidden;
    this.root.hidden = true;
    return was;
  }

  private render(): void {
    if (this.root.hidden) return;
    const known = knownJobs();
    const entry = (id: string, job: string, recipe: string, skill: { name: string; desc: string; fx: string }, from: ReadonlyArray<string>): string => {
      const has = known.has(id);
      return `<div class="entry ${has ? 'known' : ''}"><div class="pics">${from.map(id => unitPic(id)).join('')}${icon(has ? skill.fx : 'lock')}</div><div><b>${esc(job)}</b><div class="dim">${esc(recipe)}</div>${has ? `<div>${esc(skill.name)}: ${esc(skill.desc)}</div>` : ''}</div></div>`;
    };
    const mine = SCHOOLS.filter(s => findActor(s.id)?.faction === this.faction);
    const ids = new Set(mine.map(s => s.id));
    const name = (id: string) => findActor(id)?.name ?? id;
    const advanced = mine.flatMap(s => s.advanced.map((a, i) => entry(`${s.id}:${i}`, a.job, name(s.id), a.skill, [s.id]))).join('');
    const fused = FUSIONS.filter(f => f.schools.every(id => ids.has(id)))
      .map(f => entry(f.id, f.job, f.schools.map(name).join(' và '), f.skill, f.schools)).join('');
    const total = SCHOOLS.length * 2 + FUSIONS.length;
    const tabs = FACTION_IDS.map(id => `<button class="${id === this.faction ? 'on' : ''}" data-act="faction" data-arg="${id}" style="--accent:${hex(FACTIONS[id].color)}">${esc(FACTIONS[id].name)}</button>`).join('');
    setHtml(this.root, `<div class="notebook-head"><div><h2>Sổ tay nghề</h2><div class="dim">Lên một nghề trong trận bất kỳ để mở khóa và xem chiêu của nghề đó.</div>
      <div class="bar count"><div class="fill" style="width:${(known.size / total) * 100}%"></div><span>${known.size}/${total}</span></div></div><button data-act="close">Đóng${keyNote(' (N)')}</button></div>
      <div class="row">${tabs}</div>
      <h4>Nghề cao cấp (đội có nghề và đã nhận ${RISE_CARDS} thẻ)</h4><div class="entries" style="--accent:${hex(FACTIONS[this.faction].color)}">${advanced}</div>
      <h4>Nghề huyền thoại do hai đội nghề cao cấp dung hợp (từ đêm ${LEGEND_NIGHT})</h4><div class="entries" style="--accent:${hex(FACTIONS[this.faction].color)}">${fused}</div>`);
  }
}
