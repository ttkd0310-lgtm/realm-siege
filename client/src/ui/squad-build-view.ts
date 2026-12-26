// The build of the selected squad: job, skills, the cards it has taken, what its next job needs, and the schools it can join.
import { findActor } from '../../../shared/actor-catalog.ts';
import { SCHOOL_CHANGE_COST } from '../../../shared/game-constants.ts';
import { isBaseJob, learnedSlots, LEGEND_NIGHT, riseNeeds, schoolOf, schoolsFor, slotLimit, slotSkill, squadRules } from '../../../shared/squad-build.ts';
import type { BuildingView, MatchView, PlayerView } from '../../../shared/protocol.ts';
import { isUnlocked, techSum, unlockNodeOf } from '../../../shared/tech-catalog.ts';
import { sigilName, sigilText } from './card-text.ts';
import { unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { keyNote } from '../touch.ts';
import { esc, hex } from './dom-helpers.ts';

const TIER_NAMES = ['Đội gốc', 'Bậc 1: nghề', 'Bậc 2: nghề cao cấp', 'Bậc 3: nghề huyền thoại'];

export function squadBuildHtml(b: BuildingView, view: MatchView, me: PlayerView, mine: boolean): string {
  const unit = findActor(b.unit ?? '');
  const build = b.build;
  if (!unit || !build) return '';
  const school = schoolOf(unit.id);
  const owner = view.players[b.owner];
  const rules = squadRules(owner.faction, owner.tech);
  const slots = build.slots.map((slot, i) => {
    const sk = slotSkill(slot);
    const cd = b.cooldowns[i] ?? -1;
    const cast = mine && cd >= 0
      ? `<button class="primary" data-act="cast" data-arg="${i}" ${cd > 0 || b.alive === 0 ? 'disabled' : ''}>${cd > 0 ? `${cd}s` : 'Dùng'}</button>` : '';
    return `<div class="slot ${slot.evo !== undefined ? 'evolved' : ''}">${icon(sk?.fx ?? 'card', 'skill')}<div class="slot-head"><b title="${esc(sk?.desc ?? '')}">${esc(sk?.name ?? '')}</b>${cast}</div></div>`;
  }).join('');
  const free = slotLimit(b.level, rules) - learnedSlots(build).length;
  const empty = build.tier < 3 && free > 0 ? `<div class="slot dim">${free} ô chiêu còn trống, chờ thẻ Chiêu mới</div>` : '';
  const cards = Array.from({ length: Math.max(build.sigils.length, rules.sigilRoom) }, (_, k) => {
    const id = build.sigils[k];
    if (!id) return '<i class="sigil empty" title="Còn chỗ cho một thẻ Đổi chiêu"></i>';
    const t = sigilText(id, unit);
    return `<i class="sigil" data-icon="sigil-${id}" title="${esc(`${sigilName(id, unit)}: ${t.gain}${t.loss ? `. ${t.loss}` : ''}`)}">${icon(`sigil-${id}`)}</i>`;
  }).join('');
  const needs = riseNeeds({ id: b.id, unit, level: b.level, build, rules });
  const tick = (ok: boolean, text: string): string => `<span class="${ok ? 'good' : ''}">${ok ? '✓' : '○'} ${text}</span>`;
  const recipe = needs
    ? `<div class="recipe dim">Để lên nghề cao cấp: ${tick(needs.school, 'có nghề')} · ${tick(needs.cards >= needs.of, `nhận ${needs.cards}/${needs.of} thẻ`)}</div>`
    : build.tier === 2 ? `<div class="recipe dim">Thẻ lên nghề huyền thoại có từ đêm ${LEGEND_NIGHT}.</div>` : '';
  const mechanic = school ? `<div class="mechanic"><b>${esc(school.mechanic.name)}</b> ${esc(school.mechanic.desc)}</div>` : '';
  return `<div class="tier-name">${TIER_NAMES[build.tier]}</div>${mechanic}<div class="slots">${slots}${empty}</div><div class="sigils">${cards}<span class="dim">Thẻ đổi mọi chiêu của đội</span></div>${recipe}${mine ? schoolsHtml(b, view, me) : ''}`;
}

function schoolsHtml(b: BuildingView, view: MatchView, me: PlayerView): string {
  const unit = findActor(b.unit ?? '');
  if (!unit || !b.build || b.build.tier > 1) return '';
  const base = isBaseJob(unit);
  if (b.level < 2) return '';
  const owned = new Set(me.tech);
  const free = techSum(owned, 'freeSchool') > 0;
  const canChange = base || free || (view.phase === 'day' && me.gold >= SCHOOL_CHANGE_COST);
  const why = (id: string, open: boolean): string => {
    const node = unlockNodeOf(me.faction, id);
    return !open ? `Nghề này còn khóa. Học "${node?.name ?? ''}" trong cây công nghệ${keyNote(' (phím T)')}.` : canChange ? ''
      : view.phase !== 'day' ? 'Chỉ đổi hệ được vào ban ngày.' : `Thiếu ${Math.ceil(SCHOOL_CHANGE_COST - me.gold)} vàng để đổi hệ.`;
  };
  const list = schoolsFor(unit).filter(u => u.id !== unit.id).map(u => {
    const open = isUnlocked(me.faction, u.id, owned);
    return `<button class="school" data-act="school" data-arg="${u.id}" data-unit-tip="${u.id}" data-level="${b.level}" style="--accent:${hex(u.color)}" ${why(u.id, open) ? `data-why="${esc(why(u.id, open))}"` : ''}>${unitPic(u.id)}${open ? '' : icon('lock', 'lock')}<span>${esc(u.name)}</span></button>`;
  }).join('');
  const title = base ? '<b class="gold">Chọn nghề (miễn phí)</b>' : free ? '<span class="dim">Đổi hệ miễn phí, giữ nguyên thẻ</span>' : `<span class="dim">Đổi hệ: ${SCHOOL_CHANGE_COST} vàng, ban ngày, giữ nguyên thẻ</span>`;
  return `<div class="schools">${title}<div class="row">${list}</div></div>`;
}
