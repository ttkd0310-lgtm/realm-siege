import type { SkillDef } from './actor-types.ts';

/** Only deliberate attacks. A retreat, heal or trap can be useful with no monster in sight. */
export function risksFriendlyFire(skill: SkillDef): boolean {
  if (skill.rush || skill.ops.some(op => op.op === 'heal' || op.op === 'refresh' || op.op === 'revive'
    || op.op === 'summon' || op.op === 'zone' || op.op === 'dash' || (op.op === 'status' && op.to === 'allies'))) return false;
  return !!skill.flight || skill.ops.some(op => op.op === 'strikes' || (op.op === 'damage' && op.area === 'radius'));
}

export const MISS_WARNING = 'Ban đêm, đánh trượt hết quái có thể làm bị thương quân ta và hỏng tường trong tầm chiêu.';
export const WRATH_WARNING = 'Trượt hết quái sẽ dội ngược vào cổng và quân ta ở mặt này!';
