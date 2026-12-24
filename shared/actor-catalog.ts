// One indexed list of every actor kind; the index is what travels on the wire.
import { makeActor, type ActorDef, type FactionId } from './actor-types.ts';
import { HOLY_UNITS } from './faction-holy-units.ts';
import { IVORY_UNITS } from './faction-ivory-units.ts';
import { FURY_UNITS } from './faction-fury-units.ts';
import { WILD_UNITS } from './faction-wild-units.ts';
import { BASE_JOB_UNITS } from './base-job-units.ts';
import { MONSTERS } from './monster-catalog.ts';
import { HORDE_UNITS } from './horde-units.ts';
import { SUMMON_UNITS } from './summon-units.ts';

const playerSpecs = [...HOLY_UNITS, ...IVORY_UNITS, ...FURY_UNITS, ...WILD_UNITS, ...BASE_JOB_UNITS, ...SUMMON_UNITS];
export const ACTORS: ReadonlyArray<ActorDef> = [
  ...playerSpecs.map(s => makeActor(s, 0)),
  ...[...MONSTERS, ...HORDE_UNITS].map(s => makeActor(s, 1)),
].map((a, index) => ({ ...a, index }));

const byId = new Map(ACTORS.map(a => [a.id, a]));

export function actorById(id: string): ActorDef {
  const def = byId.get(id);
  if (!def) throw new Error(`Unknown actor kind ${id}`);
  return def;
}

export function findActor(id: string): ActorDef | undefined {
  return byId.get(id);
}

/** Every kind a faction can field from a house, giants last; schools are reached from a base job. */
export function squadKindsOf(faction: FactionId): ActorDef[] {
  return ACTORS.filter(a => a.faction === faction && (a.cls === 'melee' || a.cls === 'ranged' || a.cls === 'mage' || a.cls === 'giant'));
}

export function heroOf(faction: FactionId): ActorDef {
  return actorById(`${faction}_hero`);
}

export const isBossKind = (def: ActorDef): boolean => def.team === 1 && def.hp >= 10000;

/** Units that fight from the top of a wall instead of the ground. */
export function standsOnWall(def: ActorDef): boolean {
  return def.team === 0 && !def.flying && def.range > 6 && def.cls !== 'hero';
}

export interface FactionInfo {
  id: FactionId;
  name: string;
  tagline: string;
  color: number;
  goldBonus: string;
}

export const FACTIONS: Record<FactionId, FactionInfo> = {
  holy: { id: 'holy', name: 'Thánh Quang', tagline: 'Kỵ sĩ và giáo sĩ. Trụ vững, hồi máu, thánh thú ánh sáng.', color: 0xf2c94c,
    goldBonus: 'Cuối mỗi đêm: +25 vàng cho mỗi mặt tường không vỡ.' },
  ivory: { id: 'ivory', name: 'Tháp Ngà', tagline: 'Hội pháp sư. Sát thương phép cao nhất, rồng và phượng hoàng.', color: 0x7f9cff,
    goldBonus: '+30% vàng từ quái bị hạ bằng phép của bạn.' },
  fury: { id: 'fury', name: 'Chiến Cuồng', tagline: 'Bộ lạc cận chiến. Đánh ngoài cổng, quái thú khổng lồ.', color: 0xe5533d,
    goldBonus: '+40% vàng từ quái bị quân cận chiến của bạn hạ ngoài thành.' },
  wild: { id: 'wild', name: 'Rừng Thẳm', tagline: 'Xạ thủ tiên và druid. Bắn xa nhất, khống chế tốt nhất.', color: 0x4caf50,
    goldBonus: '+30% vàng từ quái bị hạ khi còn cách tường hơn 15 m.' },
};
