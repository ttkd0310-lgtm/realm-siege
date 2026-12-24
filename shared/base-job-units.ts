// The three humble squads every faction starts from, before they choose a school,
// plus the two bow schools that exist only as schools. Weak on purpose.
import { skill, type ActorSpec, type FactionId } from './actor-types.ts';

const militia = (f: FactionId, name: string, color: number, hp = 170): ActorSpec => ({
  id: `${f}_militia`, name, faction: f, cls: 'melee', shape: 'soldier', color, scale: 0.9, hp, dmg: 12, squad: 5, cost: 90,
  desc: 'Dân thường cầm chĩa. Lên nhà cấp 2 thì chọn nghề cận chiến.', counters: 'Cầm chân bộ xương ở cổng',
  skill: skill('Đâm loạn', 9, 'enemyNear', 'slash', 2.5, [{ op: 'damage', amount: 34, dtype: 'phys', area: 'radius' }],
    { range: 3, desc: 'Đâm chĩa vào đám quái trước mặt.' }),
});
const hunter = (f: FactionId, name: string, color: number): ActorSpec => ({
  id: `${f}_hunter`, name, faction: f, cls: 'ranged', shape: 'archer', color, scale: 0.9, hp: 80, dmg: 13, range: 23, interval: 1.4, squad: 4, cost: 100,
  desc: 'Thợ săn với cung gỗ. Lên nhà cấp 2 thì chọn nghề bắn xa.', counters: 'Bắn tỉa quái lẻ',
  skill: skill('Bắn chụm', 9, 'enemyNear', 'arrowRain', 3, [{ op: 'damage', amount: 40, dtype: 'phys', area: 'radius' }],
    { range: 24, desc: 'Cả nhóm bắn dồn vào một chỗ.' }),
});
const apprentice = (f: FactionId, name: string, color: number): ActorSpec => ({
  id: `${f}_apprentice`, name, faction: f, cls: 'mage', shape: 'mage', color, scale: 0.9, hp: 70, dmg: 15, dtype: 'magic', range: 21, interval: 1.9,
  squad: 3, cost: 100, desc: 'Mới học được một tia phép. Lên nhà cấp 2 thì chọn hệ phép.', counters: 'Quái kháng vật lý',
  skill: skill('Tia phép', 8, 'enemyNear', 'fireImpact', 2.5, [{ op: 'damage', amount: 52, dtype: 'magic', area: 'radius' }],
    { range: 22, desc: 'Một tia phép lẹt đẹt.' }),
});

export const BASE_JOB_UNITS: ActorSpec[] = [
  militia('holy', 'Dân binh', 0xb9a36a, 220), hunter('holy', 'Thợ săn', 0x9c8a58), apprentice('holy', 'Tu sinh', 0xd8d2c0),
  militia('ivory', 'Dân binh', 0x7f8fb5), apprentice('ivory', 'Học đồ phép', 0x8f8fc8),
  militia('fury', 'Trai làng', 0x9a5a48), hunter('fury', 'Thợ săn', 0x8a7060), apprentice('fury', 'Học trò vu thuật', 0xa8743c),
  militia('wild', 'Dân làng tiên', 0x86a065), hunter('wild', 'Thợ săn', 0x5f8f5f), apprentice('wild', 'Tập sự druid', 0x8f8468),
  { id: 'holy_lightbow', name: 'Cung ánh sáng', faction: 'holy', cls: 'ranged', shape: 'archer', color: 0xfff0a0, hp: 105, dmg: 26, dtype: 'magic',
    range: 27, interval: 1.4, squad: 5, cost: 150, counters: 'Quái kháng vật lý, giữ quân sống',
    skill: skill('Tên cứu rỗi', 11, 'enemyNear', 'holySmite', 4,
      [{ op: 'damage', amount: 90, dtype: 'magic', area: 'radius' }, { op: 'heal', amount: 60 }], { range: 28, desc: 'Tên sáng làm hại quái và hồi máu cho quân đứng gần.' }) },
  { id: 'fury_fireaxe', name: 'Ném rìu lửa', faction: 'fury', cls: 'ranged', shape: 'archer', color: 0xff8a3c, hp: 130, dmg: 34,
    range: 20, interval: 1.7, squad: 5, cost: 140, counters: 'Bầy đông',
    skill: skill('Rìu vòng', 11, 'enemyCluster', 'fireImpact', 4.5,
      [{ op: 'damage', amount: 85, dtype: 'phys', area: 'radius' }, { op: 'status', to: 'enemies', status: 'dot', seconds: 4, power: 14 }],
      { range: 22, desc: 'Rìu lửa quét qua đám quái và để lại lửa cháy.' }) },
];
