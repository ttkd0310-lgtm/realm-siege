// Why it matters where a house stands. Three things: the side it faces, who lives next door
// (formations.ts and the support houses), and how close the neighbours are when one is hit.
import { findActor } from './actor-catalog.ts';
import { INFLUENCE_KINDS, INFLUENCE_RADIUS, supportDef } from './building-catalog.ts';
import { FORMATION_RADIUS, formationDef, formationFor, formationsOf, type House } from './formations.ts';
import { SIDE_NAMES, type Side } from './game-constants.ts';
import type { Rect } from './placement-rules.ts';
import type { BuildingView } from './protocol.ts';

/** Extra damage of a squad fighting on the side its house faces. */
export const FRONT_POWER = 0.5;
/** A house in a corner faces two sides, each for half. */
export const CORNER_POWER = 0.25;
/** Past this slant between the two axes a house stands in a corner. */
export const CORNER_SLANT = 0.6;

/** The fallen of a squad on its own side come back this much faster: twice as fast, or half as much again from a corner. */
export const homeRefill = (power: number): number => 1 / (1 + power * 2);

export interface Front { sides: Side[]; power: number }

export function frontOf(x: number, z: number): Front {
  const ax = Math.abs(x), az = Math.abs(z), ew: Side = x > 0 ? 1 : 3, ns: Side = z > 0 ? 2 : 0;
  if (Math.min(ax, az) >= CORNER_SLANT * Math.max(ax, az)) return { sides: [ns, ew], power: CORNER_POWER };
  return { sides: [ax > az ? ew : ns], power: FRONT_POWER };
}

/** Houses with no more open ground than this between their walls share the harm. */
export const BURN_GAP = 2.5;
export const BURN_SHARE = 0.4;
export function burnsWith(a: Rect, b: Rect): boolean {
  const dx = Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2), dz = Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2);
  return Math.hypot(dx, dz) < BURN_GAP;
}

export interface PlacedHouse extends House, Rect {}
export const placed = (b: BuildingView): PlacedHouse => ({ id: b.id, kind: b.kind, unit: b.unit ? findActor(b.unit) ?? null : null, x: b.x, z: b.z, w: b.w, d: b.d });
const helps = (o: House): boolean => INFLUENCE_KINDS.includes(o.kind);
const within = (a: House, b: House, reach: number): boolean => Math.hypot(a.x - b.x, a.z - b.z) <= reach;
const nameOf = (o: House): string => o.unit?.name ?? supportDef(o.kind)?.name ?? '';
const names = (list: ReadonlyArray<House>): string => [...new Set(list.map(nameOf))].join(', ');

const HELP: Partial<Record<House['kind'], string>> = { forge: 'đánh xuyên giáp', drill_yard: 'thêm 1 lính', infirmary: 'bù lính nhanh hơn' };

export interface PlaceNote { about: 'front' | 'formation' | 'help' | 'burn'; tone: 'good' | 'bad' | 'plain'; text: string }

/**
 * What a house gains and risks on its ground. `own` are the other courtyard houses of the same
 * player, `all` those of everybody, `tonight` the sides under attack.
 */
export function placeNotes(house: PlacedHouse, own: ReadonlyArray<PlacedHouse>, all: ReadonlyArray<PlacedHouse>, tonight: ReadonlyArray<number>, reach = INFLUENCE_RADIUS): PlaceNote[] {
  const out: PlaceNote[] = [], others = own.filter(o => o.id !== house.id), unit = house.unit;
  if (unit) {
    const f = frontOf(house.x, house.z), hot = f.sides.some(s => tonight.includes(s)), pct = Math.round(f.power * 100);
    out.push({ about: 'front', tone: hot ? 'good' : 'plain',
      text: `${f.sides.length > 1 ? 'Góc' : 'Mặt'} ${f.sides.map(s => SIDE_NAMES[s]).join(' và ')}: đội đánh mạnh hơn ${pct}% và bù lính nhanh gấp ${f.sides.length > 1 ? 'rưỡi' : 'đôi'} khi giữ ${f.sides.length > 1 ? 'hai mặt này' : 'mặt này'}.${tonight.length === 0 ? ' Chưa dò ra đêm nay quái đánh mặt nào.' : hot ? ' Đêm nay quái đánh tới đây.' : ' Đêm nay quái không đánh tới đây.'}` });
    const def = formationFor(unit), on = formationsOf(house, others).length > 0;
    if (def) out.push({ about: 'formation', tone: on ? 'good' : 'plain', text: on ? `Thế ${def.name}: ${def.effect}` : `Chưa thành thế ${def.name}, cần ${def.how}.` });
    for (const kind of INFLUENCE_KINDS) {
      if (others.some(o => o.kind === kind && within(o, house, reach))) out.push({ about: 'help', tone: 'good', text: `Gần ${supportDef(kind)!.name}: ${HELP[kind]}.` });
    }
  } else if (helps(house)) {
    const fed = others.filter(o => o.unit && within(o, house, reach));
    out.push(fed.length > 0 ? { about: 'help', tone: 'good', text: `Giúp ${fed.length} đội ở gần (${names(fed)}): ${HELP[house.kind]}.` }
      : { about: 'help', tone: 'bad', text: `Không có đội nào trong ${reach} m để giúp.` });
  }
  const close = all.filter(o => o.id !== house.id && burnsWith(o, house));
  if (close.length > 0) out.push({ about: 'burn', tone: 'bad', text: `Sát nhà ${names(close)}: một nhà bị đánh thì nhà kia dính ${Math.round(BURN_SHARE * 100)}% đòn.` });
  return out;
}

/** Formations other houses win or lose when `house` comes to stand here. */
export function neighbourNotes(house: PlacedHouse, own: ReadonlyArray<PlacedHouse>): PlaceNote[] {
  const after = [...own.filter(o => o.id !== house.id), house], out: PlaceNote[] = [];
  for (const o of own) {
    if (o.id === house.id) continue;
    const had = formationsOf(o, own).length > 0, has = formationsOf(o, after).length > 0;
    if (had !== has) out.push({ about: 'formation', tone: has ? 'good' : 'bad', text: `${nameOf(o)} ${has ? 'được' : 'mất'} thế ${formationDef((has ? formationsOf(o, after) : formationsOf(o, own))[0].id).name}.` });
  }
  return out;
}

const HELP_WORTH: Partial<Record<House['kind'], number>> = { forge: 1.5, drill_yard: 2, infirmary: 0.7 };
/** How good a spot is, for the advice panel: about 3 for a front under attack, 2 for a formation. */
export function placeWorth(house: PlacedHouse, own: ReadonlyArray<PlacedHouse>, all: ReadonlyArray<PlacedHouse>, tonight: ReadonlyArray<number>): number {
  const others = own.filter(o => o.id !== house.id);
  let worth = -0.01 * Math.hypot(house.x, house.z);
  if (house.unit) {
    const f = frontOf(house.x, house.z);
    worth += f.sides.filter(s => tonight.includes(s)).length * f.power * 6;
    // Two houses under two attacks do better on one side each.
    worth -= 0.6 * others.filter(o => o.unit?.cls === house.unit!.cls && frontOf(o.x, o.z).sides.some(s => f.sides.includes(s))).length * Number(tonight.length > 1);
  }
  const after = [...others, house];
  for (const o of after) {
    if (o !== house && !within(o, house, FORMATION_RADIUS)) continue;
    if (formationsOf(o, after).length > 0) worth += 2;
    else if (o !== house && formationsOf(o, others).length > 0) worth -= 2;
  }
  for (const o of others) {
    if (!within(o, house, INFLUENCE_RADIUS)) continue;
    if (house.unit) worth += HELP_WORTH[o.kind] ?? 0;
    else if (o.unit) worth += HELP_WORTH[house.kind] ?? 0;
  }
  return worth - 1.2 * all.filter(o => o.id !== house.id && burnsWith(o, house)).length;
}
