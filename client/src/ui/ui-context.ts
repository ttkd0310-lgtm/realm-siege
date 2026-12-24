// What every UI panel needs: the shared state, a way to send commands, and toasts.
import type { ActorDef } from '../../../shared/actor-types.ts';
import { supportDef } from '../../../shared/building-catalog.ts';
import { FORMATIONS } from '../../../shared/formations.ts';
import { footprintOf } from '../../../shared/placement-rules.ts';
import { TIER_DMG_MULT, TIER_HP_MULT, UPGRADE_COST_MULT } from '../../../shared/game-constants.ts';
import type { BuildingView, Command } from '../../../shared/protocol.ts';
import { findActor } from '../../../shared/actor-catalog.ts';
import { isBaseJob, jobName } from '../../../shared/squad-build.ts';
import type { GameState } from '../game-state.ts';
import { esc } from './dom-helpers.ts';

export interface UiContext {
  state: GameState;
  send(cmd: Command): void;
  toast(text: string, error?: boolean): void;
  tooltip(html: string | null, anchor?: HTMLElement): void;
}

export function buildingName(b: BuildingView): string {
  const unit = b.unit ? findActor(b.unit) : undefined;
  if (unit && b.build) return jobName(unit, b.build);
  return b.unit ? (unit?.name ?? b.unit) : (supportDef(b.kind)?.name ?? b.kind);
}

export function baseCost(b: BuildingView): number {
  return b.unit ? (findActor(b.unit)?.cost ?? 0) : (supportDef(b.kind)?.cost ?? 0);
}

/** Mirrors the server's price for the next level of a building. */
export function upgradeCost(b: BuildingView): number {
  return Math.round(baseCost(b) * (UPGRADE_COST_MULT[b.level] ?? 0));
}

const CLASS_NAMES: Record<string, string> = {
  melee: 'Cận chiến, đánh ngoài cổng', ranged: 'Đánh xa, đứng trên tường', mage: 'Pháp sư, đứng trên tường', giant: 'Thánh thú', hero: 'Anh hùng',
};

/** Tooltip body for a unit kind at a given building level. */
export function unitTooltip(def: ActorDef, level = 1): string {
  const hp = Math.round(def.hp * TIER_HP_MULT[level - 1]);
  const dmg = Math.round(def.dmg * TIER_DMG_MULT[level - 1]);
  const where = def.cls === 'giant' ? (def.flying ? 'Thánh thú bay' : 'Thánh thú') : CLASS_NAMES[def.cls] ?? '';
  const resist = [
    def.physRes ? `kháng vật lý ${Math.round(def.physRes * 100)}%` : '',
    def.magRes ? `kháng phép ${Math.round(def.magRes * 100)}%` : '',
    def.block ? `chặn ${def.block}` : '',
  ].filter(Boolean).join(', ');
  const sk = def.skill;
  const [w, d] = footprintOf('squad', def);
  const housed = def.cls === 'giant' || isBaseJob(def);
  const formations = housed ? FORMATIONS.filter(f => f.fits(def))
    .map(f => `<div class="formation"><b>Thế ${f.name}</b> ${esc(f.how)}. ${esc(f.effect)}</div>`).join('') : '';
  return `<h5>${esc(def.name)}${level > 1 ? ` · cấp ${level}` : ''}</h5>
    <div class="dim">${where} · đội ${def.squad} quân${housed ? ` · nhà chiếm ${w} × ${d} m` : ''}</div>
    <div>${esc(def.desc)}</div>
    <div class="dim">Máu ${hp} · Sát thương ${dmg} ${def.dtype === 'magic' ? 'phép' : 'vật lý'}${def.splash ? ' lan' : ''} · Tầm ${def.range} m${resist ? ` · ${resist}` : ''}</div>
    ${sk ? `<div class="skill"><b>${esc(sk.name)}</b> (hồi ${sk.cooldown}s${sk.trigger === 'manual' ? ', bấm để dùng' : ', tự dùng'}): ${esc(sk.desc)}</div>` : ''}
    ${def.counters ? `<div class="counter">Mạnh khi: ${esc(def.counters)}</div>` : ''}${formations}`;
}
