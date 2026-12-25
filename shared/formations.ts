// House formations: each kind of squad has exactly one, earned by who lives next door.
// Only a player's own houses count, so a teammate can never spoil a layout.
import type { ActorDef } from './actor-types.ts';
import type { BuildingKind } from './building-catalog.ts';

export type FormationId = 'lone_bow' | 'barracks_row' | 'twin_magic' | 'beast_nest';

/** Reach of a formation, measured between house centres. */
export const FORMATION_RADIUS = 10;

export const LONE_BOW_RANGE = 0.2;
/** Share of every blow the soldiers of a barracks row shrug off. */
export const ROW_GUARD = 0.2;
export const TWIN_COOLDOWN = -0.2;
export const NEST_HP = 0.3;

export interface FormationDef { id: FormationId; name: string; how: string; effect: string; fits(unit: ActorDef): boolean }

export const FORMATIONS: ReadonlyArray<FormationDef> = [
  { id: 'lone_bow', name: 'Độc cung', how: `không có nhà cung nào khác của bạn trong ${FORMATION_RADIUS} m`, effect: 'Tầm bắn xa thêm 20%.',
    fits: u => u.cls === 'ranged' },
  { id: 'barracks_row', name: 'Dãy doanh', how: `có nhà cận chiến khác của bạn trong ${FORMATION_RADIUS} m`, effect: 'Lính nhận ít hơn 20% sát thương.',
    fits: u => u.cls === 'melee' },
  { id: 'twin_magic', name: 'Song pháp', how: `có nhà pháp sư khác của bạn trong ${FORMATION_RADIUS} m`, effect: 'Chiêu hồi nhanh hơn 20%.',
    fits: u => u.cls === 'mage' },
  { id: 'beast_nest', name: 'Tổ thú', how: `không có nhà nào khác của bạn trong ${FORMATION_RADIUS} m`, effect: 'Thánh thú thêm 30% máu.',
    fits: u => u.cls === 'giant' },
];

const byId = new Map(FORMATIONS.map(f => [f.id, f]));
export function formationDef(id: FormationId): FormationDef {
  return byId.get(id)!;
}
/** The one formation a kind of squad can have. */
export const formationFor = (unit: ActorDef): FormationDef | undefined => FORMATIONS.find(f => f.fits(unit));

export interface House { id: number; kind: BuildingKind; unit: ActorDef | null; x: number; z: number }
/** An active formation and the houses that complete it, nearest first. */
export interface ActiveFormation { id: FormationId; partners: number[] }

/** The formation active for one house among all courtyard houses of the same owner, if any. */
export function formationsOf(house: House, own: ReadonlyArray<House>): ActiveFormation[] {
  const def = house.unit && formationFor(house.unit);
  if (!def) return [];
  const cls = house.unit!.cls;
  const near = own
    .filter(o => o.id !== house.id && (cls === 'giant' || o.unit?.cls === cls))
    .map(o => ({ id: o.id, d: Math.hypot(o.x - house.x, o.z - house.z) }))
    .filter(e => e.d <= FORMATION_RADIUS)
    .sort((a, b) => a.d - b.d || a.id - b.id);
  const alone = def.id === 'lone_bow' || def.id === 'beast_nest';
  return alone === (near.length === 0) ? [{ id: def.id, partners: near.map(e => e.id) }] : [];
}
