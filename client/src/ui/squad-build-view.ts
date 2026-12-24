// The build of the selected squad: job, skill slots with their sigils, and the schools it can join.
import { findActor } from '../../../shared/actor-catalog.ts';
import { SCHOOL_CHANGE_COST } from '../../../shared/game-constants.ts';
import { MAX_SIGILS, type SigilId } from '../../../shared/sigil-catalog.ts';
import { isBaseJob, learnedSlots, schoolOf, schoolsFor, slotLimit, slotSkill, squadRules } from '../../../shared/squad-build.ts';
import type { BuildingView, MatchView, PlayerView } from '../../../shared/protocol.ts';
import { isUnlocked, techSum, unlockNodeOf } from '../../../shared/tech-catalog.ts';
import { sigilName, sigilText } from './card-text.ts';
import { unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { esc, hex } from './dom-helpers.ts';

const TIER_NAMES = ['Đội gốc', 'Bậc 1: nghề', 'Bậc 2: nghề cao cấp', 'Bậc 3: nghề huyền thoại'];

/** A sigil picked up at the sigil forge, waiting for its new place. */
export interface HeldSigil { from: number; slot: number; index: number }

export function squadBuildHtml(b: BuildingView, view: MatchView, me: PlayerView, mine: boolean, held: HeldSigil | null): string {
  const unit = findActor(b.unit ?? '');
  const build = b.build;
  if (!unit || !build) return '';
  const school = schoolOf(unit.id);
  const owner = view.players[b.owner];
  const rules = squadRules(owner.faction, owner.tech);
  const forge = mine && view.phase === 'day' && me.sigilMoves > 0;
  const slots = build.slots.map((slot, i) => {
    const sk = slotSkill(slot);
    const sigils = Array.from({ length: Math.max(slot.sigils.length, i === 0 ? rules.mainSigils : MAX_SIGILS) }, (_, k) => {
      const id: SigilId | undefined = slot.sigils[k];
      if (!id) return forge ? `<i class="sigil empty" data-act="sigilTo" data-arg="${i}" title="Đặt ấn đang cầm vào đây"></i>` : '<i class="sigil empty"></i>';
      const t = sigilText(id, unit);
      return `<i class="sigil ${forge && id !== 'own' ? 'loose' : ''} ${held?.from === b.id && held.slot === i && held.index === k ? 'held' : ''}" ${forge && id !== 'own' ? `data-act="sigilFrom" data-arg="${i}:${k}"` : ''} data-icon="sigil-${id}" title="${esc(`${sigilName(id, unit)}: ${t.gain}${t.loss ? `. ${t.loss}` : ''}`)}">${icon(`sigil-${id}`)}</i>`;
    }).join('');
    const cd = b.cooldowns[i] ?? -1;
    const cast = mine && cd >= 0
      ? `<button class="primary" data-act="cast" data-arg="${i}" ${cd > 0 || b.alive === 0 ? 'disabled' : ''}>${cd > 0 ? `${cd}s` : 'Dùng'}</button>` : '';
    return `<div class="slot ${slot.evo !== undefined ? 'evolved' : ''}">${icon(sk?.fx ?? 'card', 'skill')}<div class="slot-head"><b title="${esc(sk?.desc ?? '')}">${esc(sk?.name ?? '')}</b>${cast}</div><div class="sigils">${sigils}</div></div>`;
  }).join('');
  const free = slotLimit(b.level, rules) - learnedSlots(build).length;
  const empty = build.tier < 3 && free > 0 ? `<div class="slot dim">${free} ô chiêu còn trống, chờ thẻ Chiêu mới</div>` : '';
  const recipe = school && build.tier === 1
    ? `<div class="recipe dim">Lên nghề cao cấp: ${school.advanced.map(a => `<b>${esc(a.job)}</b> cần ấn ${esc(sigilName(a.catalyst, unit))}`).join(' · ')}</div>` : '';
  const mechanic = school ? `<div class="mechanic"><b>${esc(school.mechanic.name)}</b> ${esc(school.mechanic.desc)}</div>` : '';
  return `<div class="tier-name">${TIER_NAMES[build.tier]}</div>${mechanic}<div class="slots">${slots}${empty}</div>${forge ? `<div class="dim">Lò ấn: còn ${me.sigilMoves} lượt. ${held ? 'Chọn đội và bấm một ô ấn trống để đặt.' : 'Bấm một ấn để nhấc lên.'}</div>` : ''}${recipe}${mine ? schoolsHtml(b, view, me) : ''}`;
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
    return !open ? `Nghề này còn khóa. Học "${node?.name ?? ''}" trong cây công nghệ (phím T).` : canChange ? ''
      : view.phase !== 'day' ? 'Chỉ đổi hệ được vào ban ngày.' : `Thiếu ${Math.ceil(SCHOOL_CHANGE_COST - me.gold)} vàng để đổi hệ.`;
  };
  const list = schoolsFor(unit).filter(u => u.id !== unit.id).map(u => {
    const open = isUnlocked(me.faction, u.id, owned);
    return `<button class="school" data-act="school" data-arg="${u.id}" data-unit-tip="${u.id}" data-level="${b.level}" style="--accent:${hex(u.color)}" ${why(u.id, open) ? `data-why="${esc(why(u.id, open))}"` : ''}>${unitPic(u.id)}${open ? '' : icon('lock', 'lock')}<span>${esc(u.name)}</span></button>`;
  }).join('');
  const title = base ? '<b class="gold">Chọn nghề (miễn phí)</b>' : free ? '<span class="dim">Đổi hệ miễn phí, giữ nguyên khắc ấn</span>' : `<span class="dim">Đổi hệ: ${SCHOOL_CHANGE_COST} vàng, ban ngày, giữ nguyên khắc ấn</span>`;
  return `<div class="schools">${title}<div class="row">${list}</div></div>`;
}
