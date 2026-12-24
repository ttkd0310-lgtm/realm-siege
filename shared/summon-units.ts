// Creatures called by evolved and hybrid skills. They fade when their time runs out.
import type { ActorSpec, FactionId } from './actor-types.ts';

const s = (id: string, faction: FactionId, name: string, rest: Omit<ActorSpec, 'id' | 'name' | 'cls' | 'faction'>): ActorSpec =>
  ({ id, faction, name, cls: 'summon', ...rest });

export const SUMMON_UNITS: ActorSpec[] = [
  s('ivory_stonegod', 'ivory', 'Thần đá', { shape: 'giant', color: 0x8a7a66, scale: 2.4, hp: 4200, dmg: 130, splash: 2.5, range: 3, block: 8, interval: 1.6 }),
  s('ivory_lavafiend', 'ivory', 'Quỷ dung nham', { shape: 'brute', color: 0xff5a1f, scale: 1.7, hp: 1600, dmg: 80, dtype: 'magic', splash: 2 }),
  s('ivory_icegolem', 'ivory', 'Golem băng', { shape: 'brute', color: 0x9fe0ff, scale: 1.7, hp: 2300, dmg: 50, block: 6 }),
  s('ivory_stormengine', 'ivory', 'Cỗ máy sấm', { shape: 'giant', color: 0xe8e07a, scale: 1.8, hp: 2200, dmg: 95, dtype: 'magic', range: 14, splash: 2.5, interval: 0.9, speed: 3.5 }),
  s('ivory_shadowdragon', 'ivory', 'Bóng rồng', { shape: 'dragon', color: 0x3c2a6e, scale: 2.8, hp: 4000, dmg: 170, dtype: 'magic', range: 11, splash: 3, flying: true, speed: 9 }),
  s('ivory_thrall', 'ivory', 'Vong binh', { shape: 'skeleton', color: 0x9a7fd8, hp: 260, dmg: 26 }),
  s('holy_guardian_spirit', 'holy', 'Linh hồn hộ vệ', { shape: 'soldier', color: 0xfff6cc, scale: 1.5, hp: 1500, dmg: 70, dtype: 'magic', splash: 1.5 }),
  s('fury_ancestor', 'fury', 'Hồn tổ tiên', { shape: 'soldier', color: 0xffb27a, scale: 1.2, hp: 620, dmg: 48 }),
  s('fury_wolf', 'fury', 'Sói', { shape: 'beast', color: 0x7a6a5c, scale: 0.9, hp: 380, dmg: 36, speed: 9 }),
  s('fury_alphawolf', 'fury', 'Sói đầu đàn', { shape: 'beast', color: 0x3f3632, scale: 2.2, hp: 3800, dmg: 140, splash: 2, range: 3, speed: 8 }),
  s('fury_totem', 'fury', 'Tượng tổ tiên', { shape: 'giant', color: 0xd7ccc8, scale: 1.7, hp: 3600, dmg: 45, block: 8, splash: 2, speed: 2.5 }),
  s('wild_flytrap', 'wild', 'Cây ăn thịt', { shape: 'tree', color: 0x7ab648, scale: 1.9, hp: 3200, dmg: 220, range: 4, interval: 1.8, speed: 2 }),
  s('wild_greatbear', 'wild', 'Gấu tổ', { shape: 'beast', color: 0x5d4632, scale: 2.4, hp: 5000, dmg: 150, splash: 2.5, range: 3, speed: 6 }),
  s('wild_forestgod', 'wild', 'Thần rừng', { shape: 'tree', color: 0x3f7a3a, scale: 2.8, hp: 6500, dmg: 160, splash: 3, range: 4, block: 6, speed: 3 }),
  // Belongs to no faction: it wakes when the singing stones are gathered.
  { id: 'ally_ent', name: 'Cổ Thụ', cls: 'summon', shape: 'tree', color: 0x6b8f3a, scale: 2.5, hp: 2600, dmg: 60, splash: 3, range: 4, interval: 1.6, block: 5, speed: 4 },
];
