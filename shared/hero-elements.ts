// Elements a hero takes on: each one changes what every skill of that hero does and adds a
// little to its basic attacks. The first is chosen from night 2, a second one from night 6.
import type { SkillDef, SkillOp } from './actor-types.ts';
import { m, type TechMod } from './tech-types.ts';

export type HeroElement = 'fire' | 'frost' | 'storm' | 'venom' | 'life';
export const ELEMENT_NIGHTS = [2, 6];
/** How many elements a hero may carry on a given night. */
export const elementRoom = (night: number): number => ELEMENT_NIGHTS.filter(n => night >= n).length;

export interface ElementDef { id: HeroElement; name: string; skill: string; attack: string; fx: string; mods: TechMod[] }

export const HERO_ELEMENTS: ReadonlyArray<ElementDef> = [
  { id: 'fire', name: 'Lửa', skill: 'Chiêu đốt quái và để lại bãi lửa 4 giây', attack: 'Đòn thường gây bỏng', fx: 'fireExplosion', mods: [m('burn', 0.2, 'hero')] },
  { id: 'frost', name: 'Băng', skill: 'Chiêu làm chậm quái, chiêu hồi lâu còn đóng băng 1 giây. Hiệu ứng đốt đổi thành làm chậm', attack: 'Đòn thường làm chậm 20%', fx: 'frostNova', mods: [m('chill', 0.2, 'hero')] },
  { id: 'storm', name: 'Sét', skill: 'Chiêu phóng sét nảy qua 3 con quái, chiêu hồi lâu nảy qua 5 con', attack: 'Đánh nhanh hơn 12%', fx: 'lightningStrike', mods: [m('attackSpeed', 0.12, 'hero')] },
  { id: 'venom', name: 'Độc', skill: 'Chiêu làm quái yếu đi 25% và ngấm độc 7 giây', attack: 'Quái trúng đòn nhận thêm 10% sát thương', fx: 'poisonCloud', mods: [m('mark', 0.1, 'hero')] },
  { id: 'life', name: 'Sinh mệnh', skill: 'Chiêu chữa quân ta trong vùng, chiêu hồi lâu còn che chắn cho tướng', attack: 'Hồi máu bằng 10% sát thương', fx: 'healRain', mods: [m('lifesteal', 0.1, 'hero')] },
];
const byId = new Map(HERO_ELEMENTS.map(e => [e.id, e]));
export const elementDef = (id: HeroElement): ElementDef => byId.get(id)!;
export const elementMods = (owned: ReadonlyArray<HeroElement>): TechMod[] => owned.flatMap(id => elementDef(id).mods);

/** Hit assumed for skills that deal no damage of their own. */
const QUIET_HIT = 150;

/** Quick skills carry less of an element, or it would never stop. */
const SLOW_COOLDOWN = 9;

function hitOf(def: SkillDef): number {
  let hit = Math.max(def.flight?.amount ?? 0, def.rush?.amount ?? 0);
  for (const op of def.ops) if (op.op === 'damage' || op.op === 'strikes') hit = Math.max(hit, op.amount);
  return hit || QUIET_HIT;
}

const enemies = (status: 'slow' | 'stun' | 'weak' | 'dot', seconds: number, power: number): SkillOp => ({ op: 'status', to: 'enemies', status, seconds, power });

function opsOf(element: HeroElement, hit: number, quick: boolean): SkillOp[] {
  switch (element) {
    case 'fire': return [enemies('dot', 4, hit * 0.08), { op: 'zone', seconds: 4, dps: hit * 0.07 }];
    case 'frost': return quick ? [enemies('slow', 3, 0.4)] : [enemies('stun', 1, 1), enemies('slow', 4, 0.5)];
    case 'storm': return [{ op: 'damage', amount: hit * 0.35, dtype: 'magic', area: 'chain', jumps: quick ? 3 : 5 }];
    case 'venom': return [enemies('weak', 5, 0.25), enemies('dot', 7, hit * 0.07)];
    case 'life': return quick ? [{ op: 'heal', amount: 20 + hit * 0.15 }] : [{ op: 'heal', amount: 60 + hit * 0.3 }, { op: 'status', to: 'self', status: 'guard', seconds: 3, power: 0.25 }];
  }
}

/** The skill as cast by a hero carrying these elements. */
export function infuse(base: SkillDef, owned: ReadonlyArray<HeroElement>): SkillDef {
  if (owned.length === 0) return base;
  const hit = hitOf(base), quick = base.cooldown < SLOW_COOLDOWN;
  const cold = owned.includes('frost');
  const own = base.ops.map(op => (cold && op.op === 'status' && op.status === 'dot' ? { ...op, status: 'slow' as const, power: 0.6 } : op));
  return { ...base, ops: [...own, ...owned.flatMap(id => opsOf(id, hit, quick))], accents: owned.map(id => elementDef(id).fx) };
}
