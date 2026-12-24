// The kinds each horde army adds to the older ones in monster-catalog.ts. Every kind asks
// for a different answer; defences stay with block, physical and magic resist.
import { skill, type ActorSpec } from './actor-types.ts';

const M = 'monster' as const;
export const HORDE_UNITS: ActorSpec[] = [
  // ---- Tử linh ----
  { id: 'm_pallbearer', name: 'Người khiêng quan', cls: M, shape: 'zombie', color: 0x6b5a48, scale: 1.35, hp: 380, dmg: 18, speed: 2.6, gold: 12,
    onDeath: { spawn: 'm_skeleton', count: 6 }, counters: 'Chết thì quan tài bung ra 6 bộ xương: hạ từ xa, để dành phép vùng' },
  { id: 'm_headless', name: 'Kỵ sĩ không đầu', cls: M, shape: 'rider', color: 0x2f3a4a, scale: 1.3, hp: 620, dmg: 45, speed: 7, physRes: 0.2, gold: 20,
    counters: 'Phi thẳng vào quân ở ngoài thành: lính khiên chặn, hoặc thu quân',
    skill: skill('Phi ngựa', 9, 'enemyNear', 'groundSlam', 3.5,
      [{ op: 'dash' }, { op: 'damage', amount: 110, dtype: 'phys', area: 'radius' }, { op: 'status', to: 'enemies', status: 'stun', seconds: 1.2 }], { range: 16 }) },
  { id: 'm_banshee', name: 'Nữ yêu than khóc', cls: M, shape: 'wraith', color: 0xd8c8ff, scale: 1.1, hp: 230, dmg: 15, dtype: 'magic', range: 20, interval: 2,
    speed: 3.4, physRes: 0.4, gold: 16, counters: 'Tiếng thét làm chiêu của quân trên tường hồi chậm: bắn tỉa trước tiên',
    skill: skill('Than khóc', 11, 'enemyNear', 'curse', 8, [{ op: 'delay', seconds: 4 }], { range: 24 }) },
  // ---- Vực sâu ----
  { id: 'm_imp', name: 'Tiểu quỷ', cls: M, shape: 'demon', color: 0xd9552f, scale: 0.75, hp: 85, dmg: 10, speed: 4.2, gold: 4, counters: 'Đi theo bầy nhỏ' },
  { id: 'm_leaper', name: 'Quỷ nhảy tường', cls: M, shape: 'ghoul', color: 0xb03a5b, scale: 1.1, hp: 210, dmg: 24, speed: 6.2, interval: 0.9, gold: 11, behavior: 'leaper',
    counters: 'Nhảy qua tường, đánh quân trên tường từ phía sau: giữ một đội cận chiến trong thành' },
  { id: 'm_silencer', name: 'Kẻ câm lặng', cls: M, shape: 'mage', color: 0x20242e, scale: 1.3, hp: 420, dmg: 18, dtype: 'magic', range: 14, speed: 2.8, magRes: 0.5, gold: 18,
    aura: { to: 'enemies', status: 'silence', seconds: 1, power: 1, radius: 13 }, counters: 'Quân ở gần không tung được chiêu: dùng đòn thường, tháp canh' },
  { id: 'm_twin', name: 'Quỷ song sinh', cls: M, shape: 'demon', color: 0x7a2cc0, scale: 1.4, hp: 560, dmg: 38, speed: 3.8, splash: 1.2, physRes: 0.2, gold: 18,
    onDeath: { enrage: 'm_twin' }, counters: 'Một con chết thì con kia nổi điên: hạ cả hai cùng lúc' },
  // ---- Dịch hạch ----
  { id: 'm_bloater', name: 'Xác phình', cls: M, shape: 'zombie', color: 0x93a83a, scale: 1.5, hp: 300, dmg: 14, speed: 2.7, gold: 10,
    onDeath: { acid: 260 }, counters: 'Chết để lại vũng axit ăn mòn tường: hạ trước khi tới tường' },
  { id: 'm_spider', name: 'Nhện leo tường', cls: M, shape: 'ghoul', color: 0x3b3a30, scale: 1.2, hp: 190, dmg: 20, speed: 5, range: 3.4, gold: 9, behavior: 'climber',
    counters: 'Một trong số ít loài đánh được quân trên tường: làm chậm, đẩy lùi, cận chiến ở cổng' },
  { id: 'm_spitter', name: 'Kẻ phun axit', cls: M, shape: 'boneArcher', color: 0x7fb03a, scale: 1.2, hp: 150, dmg: 26, dtype: 'magic', range: 25, interval: 2.2, speed: 3,
    siege: 2.5, gold: 10, behavior: 'siege', counters: 'Đứng xa phun vào tường: cung, máy bắn đá, kỵ binh' },
  { id: 'm_burrower', name: 'Sâu đào hầm', cls: M, shape: 'ghoul', color: 0xa07c52, scale: 1.7, hp: 480, dmg: 34, speed: 3.6, gold: 16, behavior: 'burrower',
    counters: 'Chui lên giữa sân, đất rung báo trước 3 giây: giữ quân cận chiến hoặc tướng trong thành' },
  // ---- Man tộc ----
  { id: 'm_raider', name: 'Lính man tộc', cls: M, shape: 'brute', color: 0x9a7048, scale: 0.85, hp: 100, dmg: 11, speed: 3.6, gold: 4, counters: 'Không kháng gì, đi theo hàng' },
  { id: 'm_ladder', name: 'Lính vác thang', cls: M, shape: 'brute', color: 0xc79a5a, scale: 1.05, hp: 320, dmg: 12, speed: 3.8, block: 4, gold: 12, behavior: 'ladder',
    counters: 'Dựng thang cho bầy quái trèo vào: giết người vác, hoặc phá thang' },
  { id: 'm_ladderprop', name: 'Thang công thành', cls: M, shape: 'tree', color: 0x8b6b3f, scale: 0.8, hp: 420, dmg: 0, speed: 0, gold: 0, behavior: 'prop', counters: 'Phá đi thì quái hết đường trèo' },
  { id: 'm_ram', name: 'Xe phá cổng', cls: M, shape: 'giant', color: 0x5a4530, scale: 1.7, hp: 1500, dmg: 70, speed: 2.4, interval: 2.4, physRes: 0.45, siege: 5, gold: 34, behavior: 'ram',
    aura: { to: 'allies', status: 'guard', seconds: 1, power: 0.35, radius: 6 }, counters: 'Đập cổng, che tên cho quái đi sau: dùng phép, đòn to, lính xông ra' },
  { id: 'm_stonethrower', name: 'Máy bắn đá', cls: M, shape: 'giant', color: 0x7b5b3a, scale: 1.5, hp: 700, dmg: 95, speed: 2.2, range: 46, interval: 5, siege: 2, gold: 30, behavior: 'siege',
    counters: 'Bắn từ ngoài tầm cung: xông ra, dùng tướng hoặc thánh thú' },
  { id: 'm_priest', name: 'Thầy tế', cls: M, shape: 'mage', color: 0xd9a441, scale: 1.15, hp: 260, dmg: 12, dtype: 'magic', range: 18, interval: 2, speed: 3, gold: 16,
    counters: 'Hồi máu cho quái lớn: bắn tỉa, kỵ binh lao hàng sau',
    skill: skill('Tế thần', 8, 'allyHurt', 'heal', 7, [{ op: 'heal', amount: 170 }], { range: 24 }) },
  { id: 'm_netter', name: 'Thợ săn lưới', cls: M, shape: 'boneArcher', color: 0x8a5a35, scale: 1.2, hp: 280, dmg: 16, range: 20, interval: 1.8, speed: 3.6, gold: 14, reachesWall: true,
    counters: 'Lao của nó với tới quân trên tường, lưới giữ chân thánh thú và tướng: hạ trước tiên',
    skill: skill('Quăng lưới', 10, 'bigTarget', 'roots', 3, [{ op: 'status', to: 'target', status: 'root', seconds: 5 }, { op: 'status', to: 'target', status: 'grounded', seconds: 5 }], { range: 26 }) },
  // ---- Chỉ đi theo mũi đánh ----
  { id: 'm_firebat', name: 'Dơi lửa', cls: M, shape: 'gargoyle', color: 0xff7a2f, scale: 0.8, hp: 110, dmg: 22, speed: 8, interval: 1.2, flying: true, gold: 7, behavior: 'burner',
    counters: 'Bay thẳng vào sân đốt nhà: cung, pháp sư, tháp canh, hoặc lưới bắn chim' },
  { id: 'm_thief', name: 'Kẻ cướp vàng', cls: M, shape: 'ghoul', color: 0xd8b13a, scale: 0.9, hp: 170, dmg: 12, speed: 6.4, gold: 9, behavior: 'thief',
    counters: 'Vượt tường lấy vàng rồi chạy: đội cận chiến trong thành, tướng chặn đường ra' },
  // ---- Trùm mới ----
  { id: 'm_broodqueen', name: 'Nữ Hoàng Sâu', cls: M, shape: 'beast', color: 0x8c9a2e, scale: 3.6, hp: 26000, dmg: 190, speed: 3, interval: 1.4, splash: 2.5, range: 3.4,
    physRes: 0.25, block: 8, siege: 2.5, gold: 500, counters: 'Trùm đẻ trứng: dọn sâu con rồi dồn đòn to',
    skill: skill('Đẻ trứng', 12, 'enemyNear', 'poisonCloud', 6,
      [{ op: 'summon', unit: 'm_ghoul', count: 6, seconds: 45 }, { op: 'damage', amount: 160, dtype: 'magic', area: 'radius' }], { range: 40, center: 'self' }) },
  { id: 'm_giantking', name: 'Vua Khổng Lồ', cls: M, shape: 'giant', color: 0x7a6248, scale: 4.2, hp: 34000, dmg: 260, speed: 2.6, interval: 2, splash: 3, range: 3.6,
    physRes: 0.3, block: 12, siege: 3, gold: 600, counters: 'Trùm công thành: kháng vật lý 30%, dùng phép và làm yếu',
    skill: skill('Ném đá tảng', 11, 'enemyNear', 'boulder', 6,
      [{ op: 'damage', amount: 260, dtype: 'phys', area: 'radius' }, { op: 'status', to: 'enemies', status: 'stun', seconds: 1 }], { range: 38 }) },
  { id: 'm_phylactery', name: 'Lọ giấu hồn', cls: M, shape: 'wraith', color: 0x00e5ff, scale: 1.6, hp: 900, dmg: 0, speed: 0, gold: 0, behavior: 'prop', counters: 'Phá đủ ba lọ thì Vua Lich mới bị thương' },
  // ---- Chúa các hang ngoài thành ----
  { id: 'm_lair_ogre', name: 'Chúa Hang', cls: M, shape: 'giant', color: 0x6f7d4a, scale: 2.3, hp: 2600, dmg: 60, speed: 4, interval: 1.6, range: 3, splash: 1.5, gold: 0,
    counters: 'Vòng đỏ hiện dưới chân thì lướt ra: cú nện làm choáng' },
  { id: 'm_lair_spider', name: 'Nhện Mẹ', cls: M, shape: 'beast', color: 0x4a3a52, scale: 2.2, hp: 2600, dmg: 55, dtype: 'magic', speed: 5, interval: 1.4, range: 3, gold: 0,
    counters: 'Nhả bốn bãi độc liên tiếp: chạy liên tục, đừng đứng yên' },
  { id: 'm_lair_wraith', name: 'Nữ Chúa Hồn', cls: M, shape: 'wraith', color: 0x7fe0d0, scale: 2, hp: 2400, dmg: 50, dtype: 'magic', speed: 4.5, interval: 1.6, range: 9, gold: 0,
    counters: 'Gọi xương hầu: dùng chiêu vùng, áp sát để hạ nhanh' },
];
