// House formations: bonuses a squad earns from how its owner arranged the houses.
// Only a player's own houses count, so a teammate can never spoil a layout.
import type { ActorDef, SkillOp } from './actor-types.ts';
import type { BuildingKind } from './building-catalog.ts';
import { sidePoint } from './castle-layout.ts';
import type { Side } from './game-constants.ts';

export type FormationId = 'lone_bow' | 'barracks_row' | 'hundred_crafts' | 'twin_magic' | 'cavalry_yard' | 'beast_nest';

/** Reach of a formation, measured between house centres. */
export const FORMATION_RADIUS = 10;
export const CAVALRY_GATE_DISTANCE = 14;
const ROW_NEIGHBOURS = 2;
const CRAFT_KINDS = 4;

export const LONE_BOW_RANGE = 0.15;
export const CRAFTS_COOLDOWN = -0.15;
export const NEST_HP = 0.15;
/** Effects of the first clash after a sortie order. */
export const ROW_GUARD = { seconds: 8, power: 0.35 };
export const CAVALRY_HASTE = { seconds: 8, power: 0.4 };
export const CLASH_REARM_SECONDS = 30;
/** Twin magic borrows a status for at most this long. */
export const TWIN_MAX_SECONDS = 4;

export interface FormationDef { id: FormationId; name: string; how: string; effect: string; fits(unit: ActorDef): boolean }

export const FORMATIONS: ReadonlyArray<FormationDef> = [
  { id: 'lone_bow', name: 'Độc cung', how: `không có nhà cung nào khác của bạn trong ${FORMATION_RADIUS} m`, effect: 'Tầm bắn xa thêm 15%.',
    fits: u => u.cls === 'ranged' },
  { id: 'barracks_row', name: 'Dãy doanh', how: `có 2 nhà cận chiến khác trong ${FORMATION_RADIUS} m`,
    effect: 'Lần chạm trán đầu sau khi xông ra: giảm 35% sát thương nhận vào trong 8 giây.', fits: u => u.cls === 'melee' },
  { id: 'cavalry_yard', name: 'Trại kỵ', how: `cách một cổng không quá ${CAVALRY_GATE_DISTANCE} m`,
    effect: 'Lần chạm trán đầu sau khi xông ra: đánh nhanh hơn 40% trong 8 giây.', fits: u => u.cls === 'melee' && u.shape === 'rider' },
  { id: 'hundred_crafts', name: 'Bách nghệ', how: `có 4 loại nhà khác nhau trong ${FORMATION_RADIUS} m`, effect: 'Chiêu hồi nhanh hơn 15%.',
    fits: u => u.cls === 'mage' },
  { id: 'twin_magic', name: 'Song pháp', how: `có nhà pháp sư khác hệ trong ${FORMATION_RADIUS} m`,
    effect: 'Cứ hai chiêu thì một chiêu mang thêm hiệu ứng của hệ kia.', fits: u => u.cls === 'mage' },
  { id: 'beast_nest', name: 'Tổ thú', how: `không có nhà nào khác của bạn trong ${FORMATION_RADIUS} m`, effect: 'Thánh thú thêm 15% máu.',
    fits: u => u.cls === 'giant' },
];

const byId = new Map(FORMATIONS.map(f => [f.id, f]));
export function formationDef(id: FormationId): FormationDef {
  return byId.get(id)!;
}

export interface House { id: number; kind: BuildingKind; unit: ActorDef | null; x: number; z: number }
/** An active formation and the houses that complete it, nearest first. */
export interface ActiveFormation { id: FormationId; partners: number[] }

/** Formations active for one house among all courtyard houses of the same owner. */
export function formationsOf(house: House, own: ReadonlyArray<House>): ActiveFormation[] {
  const unit = house.unit;
  if (!unit) return [];
  const near = own
    .filter(o => o.id !== house.id)
    .map(o => ({ o, d: Math.hypot(o.x - house.x, o.z - house.z) }))
    .filter(e => e.d <= FORMATION_RADIUS)
    .sort((a, b) => a.d - b.d || a.o.id - b.o.id)
    .map(e => e.o);
  const out: ActiveFormation[] = [];
  const add = (id: FormationId, partners: House[]) => out.push({ id, partners: partners.map(p => p.id) });
  switch (unit.cls) {
    case 'ranged':
      if (!near.some(o => o.unit?.cls === 'ranged')) add('lone_bow', []);
      break;
    case 'melee': {
      const row = near.filter(o => o.unit?.cls === 'melee');
      if (row.length >= ROW_NEIGHBOURS) add('barracks_row', row);
      if (unit.shape === 'rider' && nearGate(house)) add('cavalry_yard', []);
      break;
    }
    case 'mage': {
      const kinds = new Map<string, House>();
      for (const o of near) {
        const key = o.unit?.id ?? o.kind;
        if (key !== unit.id && !kinds.has(key)) kinds.set(key, o);
      }
      if (kinds.size >= CRAFT_KINDS) add('hundred_crafts', [...kinds.values()]);
      const twin = near.find(o => o.unit?.cls === 'mage' && o.unit.id !== unit.id);
      if (twin) add('twin_magic', [twin]);
      break;
    }
    case 'giant':
      if (near.length === 0) add('beast_nest', []);
      break;
    default:
  }
  return out;
}

function nearGate(h: House): boolean {
  for (let s = 0; s < 4; s++) {
    const [x, z] = sidePoint(s as Side, 0);
    if (Math.hypot(h.x - x, h.z - z) <= CAVALRY_GATE_DISTANCE) return true;
  }
  return false;
}

type StatusOp = Extract<SkillOp, { op: 'status' }>;

/** The enemy statuses a school lends its twin; schools without one lend a short stun. */
export function lentStatuses(unit: ActorDef): StatusOp[] {
  const ops = (unit.skill?.ops ?? []).filter((op): op is StatusOp => op.op === 'status' && op.to === 'enemies');
  return ops.length > 0 ? ops : [{ op: 'status', to: 'enemies', status: 'stun', seconds: 0.8 }];
}
