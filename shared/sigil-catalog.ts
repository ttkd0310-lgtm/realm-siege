// Sigils (cards of the kind "Đổi chiêu"): each one makes skills better in one way and worse in another.
// Most of a sigil is folded into the skill data once; the rest become flags read at cast time.
import type { SkillDef, SkillOp } from './actor-types.ts';

export type CommonSigil = 'double' | 'wide' | 'focus' | 'quick' | 'trail' | 'echo' | 'chain' | 'resonance' | 'drain' | 'heavy';
/** 'own' is the signature sigil of whatever school the squad follows. */
export type SigilId = CommonSigil | 'own';

export interface SigilDef { id: CommonSigil; name: string; gain: string; loss: string }

export const SIGILS: ReadonlyArray<SigilDef> = [
  { id: 'double', name: 'Nhân đôi', gain: 'Tung chiêu hai lần liền', loss: 'Mỗi lần yếu đi 40%' },
  { id: 'wide', name: 'Lan rộng', gain: 'Vùng rộng hơn 40%, đòn một mục tiêu thành đòn lan', loss: 'Sức chiêu giảm 15%' },
  { id: 'focus', name: 'Dồn nén', gain: 'Sức chiêu tăng 70%', loss: 'Vùng hẹp lại 40%' },
  { id: 'quick', name: 'Nhanh tay', gain: 'Hồi chiêu nhanh hơn 25%', loss: 'Sức chiêu giảm 10%' },
  { id: 'trail', name: 'Lưu vết', gain: 'Để lại vùng phép 4 giây', loss: 'Đòn đầu yếu đi 30%' },
  { id: 'echo', name: 'Dội lại', gain: 'Sau 1 giây nổ lại với 50% sức', loss: 'Hồi chiêu chậm hơn 15%' },
  { id: 'chain', name: 'Dây chuyền', gain: 'Quái chết vì chiêu thì nổ nhỏ', loss: 'Không tác dụng lên trùm' },
  { id: 'resonance', name: 'Cộng hưởng', gain: 'Mạnh hơn 50% lên quái đang dính hiệu ứng', loss: 'Yếu hơn 20% lên quái bình thường' },
  { id: 'drain', name: 'Hút hồn', gain: 'Mỗi quái hạ được giảm 1,5 giây hồi chiêu', loss: 'Hồi chiêu gốc chậm hơn 10%' },
  { id: 'heavy', name: 'Nặng đòn', gain: 'Đẩy lùi và làm choáng ngắn', loss: 'Hồi chiêu chậm hơn 20%' },
];
const byId = new Map(SIGILS.map(s => [s.id, s]));
export const sigilDef = (id: CommonSigil): SigilDef => byId.get(id)!;

export const MAX_SIGILS = 3;
export const DOUBLE_POWER = 0.6;
export const DOUBLE_DELAY = 0.25;
export const ECHO_POWER = 0.5;
export const ECHO_DELAY = 1;
export const TRAIL_SECONDS = 4;
/** Damage per second of a trail, as a share of the skill's hit. */
export const TRAIL_SHARE = 0.15;
export const CHAIN_RADIUS = 2.5;
export const CHAIN_SHARE = 0.4;
export const DRAIN_SECONDS = 1.5;
/** How much further skills reach with Lan rộng, and how much of their reach Dồn nén leaves. */
export const WIDE_RADIUS = 1.4;
export const FOCUS_RADIUS = 0.6;
export const FOCUS_POWER = 1.7;
/** Share of the wait that Hút hồn adds. */
export const DRAIN_WAIT = 0.1;
const PULSE_HIT = 40;

/** A skill with its sigils applied, ready to cast. */
export interface ReadySkill {
  def: SkillDef;
  /** Hit used by trails and chain blasts, before the caster's own scaling. */
  hit: number;
  double: boolean;
  echo: boolean;
  trail: boolean;
  chain: boolean;
  resonance: boolean;
  drain: boolean;
  heavy: boolean;
  /** Cast by the squad leader alone, at a point the player may choose. */
  leaderOnly: boolean;
  /** A hero skill that has not been learned: it only keeps its slot. */
  closed?: boolean;
}

function scaleOp(op: SkillOp, power: number, wide: boolean): SkillOp {
  switch (op.op) {
    case 'damage': return { ...op, amount: op.amount * power, area: wide && op.area === 'target' ? 'radius' : op.area };
    case 'heal': return { ...op, amount: op.amount * power };
    case 'strikes': return { ...op, amount: op.amount * power };
    case 'zone': return { ...op, dps: (op.dps ?? 0) * power, heal: (op.heal ?? 0) * power };
    case 'status':
      if (op.status === 'dot') return { ...op, power: (op.power ?? 1) * power };
      // Control and buffs grow in time rather than strength, and only half as fast.
      return { ...op, seconds: op.seconds * Math.sqrt(power) };
    case 'summon': return { ...op, seconds: op.seconds * power };
    default: return op;
  }
}

/** The whole skill made stronger or weaker, shots and charges included. */
export function scaleSkill(def: SkillDef, power: number, wide = false): SkillDef {
  return {
    ...def, ops: def.ops.map(op => scaleOp(op, power, wide)),
    ...(def.flight && { flight: { ...def.flight, amount: def.flight.amount * power } }),
    ...(def.rush && { rush: { ...def.rush, amount: def.rush.amount * power } }),
  };
}

export function readySkill(base: SkillDef, sigils: ReadonlyArray<SigilId>, leaderOnly = false): ReadySkill {
  const has = (id: SigilId) => sigils.includes(id);
  let power = 1, radius = 1, cooldown = 1;
  if (has('double')) power *= DOUBLE_POWER;
  if (has('wide')) { radius *= WIDE_RADIUS; power *= 0.85; }
  if (has('focus')) { power *= FOCUS_POWER; radius *= FOCUS_RADIUS; }
  if (has('quick')) { cooldown *= 0.75; power *= 0.9; }
  if (has('trail')) power *= 0.7;
  if (has('echo')) cooldown *= 1.15;
  if (has('drain')) cooldown *= 1 + DRAIN_WAIT;
  if (has('heavy')) cooldown *= 1.2;
  const scaled = scaleSkill(base, power, has('wide'));
  const { ops, flight, rush } = scaled;
  // Sigils that answer to hits need one: a skill without damage gains a small pulse.
  if ((has('chain') || has('resonance') || has('drain')) && !flight && !rush && !ops.some(op => op.op === 'damage' || op.op === 'strikes')) {
    ops.push({ op: 'damage', amount: PULSE_HIT * power, dtype: 'magic', area: 'radius' });
  }
  if (flight) flight.width *= radius;
  if (rush) rush.width *= radius;
  let hit = Math.max(flight?.amount ?? 0, rush?.amount ?? 0);
  for (const op of ops) {
    if (op.op === 'damage') hit = Math.max(hit, op.amount);
    else if (op.op === 'strikes') hit = Math.max(hit, op.amount);
    else if (op.op === 'status' && op.status === 'dot') hit = Math.max(hit, (op.power ?? 1) * op.seconds);
  }
  return {
    def: { ...scaled, radius: base.radius * radius, cooldown: base.cooldown * cooldown }, hit: hit || PULSE_HIT * power,
    double: has('double'), echo: has('echo'), trail: has('trail'), chain: has('chain'), resonance: has('resonance'), drain: has('drain'),
    heavy: has('heavy'), leaderOnly,
  };
}
