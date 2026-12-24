// Hybrid jobs: two squads of the same player merge into one that keeps both mechanics
// and gains a new skill. Order inside a pair does not matter.
import type { SkillDef } from './actor-types.ts';
import { ally, big, call, hit, mend, on, strikes, zone } from './job-schools.ts';

export interface Fusion { id: string; schools: [string, string]; job: string; skill: SkillDef }

const f = (a: string, b: string, job: string, skill: SkillDef): Fusion => ({ id: `${a}+${b}`, schools: [a, b], job, skill });

export const FUSIONS: ReadonlyArray<Fusion> = [
  f('ivory_fire', 'ivory_frost', 'Hơi nước sư', big('Màn sương bỏng', 26, 'frostBreath', 12, [zone(10, 110, { status: 'weak', power: 0.6 })], 'Sương nóng bào máu, quái bên trong đánh yếu hẳn đi.')),
  f('ivory_fire', 'ivory_storm', 'Plasma sư', big('Tia plasma', 22, 'chainLightning', 6, [{ op: 'damage', amount: 480, dtype: 'magic', area: 'chain', jumps: 10 }, on('dot', 5, 80)], 'Tia điện nhảy qua 10 con, để lại lửa.')),
  f('ivory_fire', 'ivory_void', 'Tinh tú sư', big('Siêu tân tinh', 30, 'meteor', 12, [{ op: 'pull' }, strikes(1, 1500, 0, 'magic', 1.2)], 'Hút cả đám rồi nổ một lần.')),
  f('ivory_fire', 'ivory_hexer', 'Hắc hỏa sư', big('Lửa đen', 26, 'fireExplosion', 9, [on('dot', 16, 95), on('vuln', 8, 0.3)], 'Lửa đen cháy 16 giây không tắt.')),
  f('ivory_fire', 'ivory_summoner', 'Luyện ngục sư', big('Quỷ dung nham', 36, 'summon', 6, [call('ivory_lavafiend', 2, 26), hit(400)], 'Gọi hai quỷ dung nham.')),
  f('ivory_frost', 'ivory_storm', 'Cực quang sư', big('Cực quang', 26, 'frostNova', 11, [on('stun', 2.5), strikes(8, 300, 10, 'magic', 0.25)], 'Đóng băng cả đám rồi cho sét chạy qua.')),
  f('ivory_frost', 'ivory_void', 'Thời gian sư', big('Ngưng thời gian', 34, 'implosion', 13, [on('stun', 6), on('vuln', 6, 0.25)], 'Dừng thời gian trong một vùng 6 giây.')),
  f('ivory_frost', 'ivory_hexer', 'Tử sương sư', big('Tử sương', 26, 'frostNova', 10, [hit(500), on('slow', 8, 0.6), on('vuln', 8, 0.5)], 'Sương chết làm quái chậm lại và giòn như băng.')),
  f('ivory_frost', 'ivory_summoner', 'Người tạc băng', big('Golem băng', 36, 'frostNova', 7, [call('ivory_icegolem', 2, 28), on('stun', 1.5)], 'Hai golem băng chặn trước cổng.')),
  f('ivory_storm', 'ivory_void', 'Thiểm điện sư', big('Thoắt hiện', 22, 'lightningStrike', 8, [{ op: 'pull' }, hit(850), on('stun', 1.5)], 'Hiện ra giữa bầy quái trong tiếng sét.')),
  f('ivory_storm', 'ivory_hexer', 'Phán quan', big('Phán lôi', 24, 'lightningStrike', 12, [on('vuln', 8, 0.35), strikes(10, 280, 12, 'magic', 0.3)], 'Sét tự giáng vào quái đang bị nguyền.')),
  f('ivory_storm', 'ivory_summoner', 'Cơ giới sư', big('Cỗ máy sấm', 36, 'chainLightning', 6, [call('ivory_stormengine', 1, 30)], 'Dựng cỗ máy phóng điện.')),
  f('ivory_void', 'ivory_hexer', 'Vực sâu sư', big('Mắt vực', 32, 'curse', 12, [on('stun', 3), on('vuln', 10, 0.6), on('weak', 10, 0.5)], 'Mắt vực mở ra, cả bầy hoảng loạn.')),
  f('ivory_void', 'ivory_summoner', 'Triệu hoán sư', big('Bóng thánh thú', 42, 'summon', 8, [call('ivory_shadowdragon', 1, 18)], 'Gọi bóng của một con rồng trong 18 giây.')),
  f('ivory_hexer', 'ivory_summoner', 'Chiêu hồn sư', big('Chiêu hồn', 32, 'resurrect', 9, [hit(350), call('ivory_thrall', 8, 20)], 'Xác quái đứng dậy đánh cho ta.')),

  f('holy_knight', 'holy_lightmage', 'Long kỵ', big('Long kích', 24, 'meteor', 7, [{ op: 'dash' }, hit(1200), on('stun', 2)], 'Nhảy lên trời rồi lao xuống.')),
  f('holy_guard', 'holy_priest', 'Hộ giáo', big('Khiên hồi sinh', 28, 'shield', 16, [ally('guard', 10, 0.6), mend(600)], 'Che chở và chữa lành cả nhóm.')),
  f('holy_paladin', 'holy_exorcist', 'Thẩm phán', big('Tuyên án', 26, 'holySmite', 5, [on('vuln', 6, 0.5), strikes(1, 2400, 0, 'magic', 5)], 'Sau 5 giây, bản án được thi hành.')),
  f('holy_crossbow', 'holy_lightmage', 'Pháo thủ ánh sáng', big('Pháo ánh sáng', 26, 'holySmite', 6, [zone(4, 480, { drift: true })], 'Luồng sáng xuyên qua cả đám.')),
  f('holy_lightbow', 'holy_priest', 'Thi sĩ', big('Khúc ca chiến thắng', 28, 'healRain', 20, [mend(400), ally('haste', 10, 0.5), ally('guard', 6, 0.3)], 'Bài hát tiếp sức cả mặt thành.')),

  f('fury_berserker', 'fury_witchdoctor', 'Huyết độc sĩ', big('Máu độc', 24, 'poisonCloud', 9, [hit(450), on('dot', 10, 110), mend(250)], 'Máu mình văng ra thành độc.')),
  f('fury_headsman', 'fury_wolfrider', 'Thợ săn đầu người', big('Săn đầu', 18, 'slash', 5, [{ op: 'dash' }, { op: 'damage', amount: 700, dtype: 'phys', area: 'chain', jumps: 6 }], 'Phóng tới kết liễu từng con.')),
  f('fury_bonewall', 'fury_shaman', 'Vệ binh tổ tiên', big('Tượng tổ tiên', 36, 'summon', 9, [call('fury_totem', 2, 28), ally('guard', 8, 0.4)], 'Dựng tượng tổ tiên chịu đòn thay.')),
  f('fury_javelin', 'fury_wolfrider', 'Kỵ lao', big('Mưa lao', 22, 'arrowRain', 9, [strikes(12, 230, 9, 'phys', 0.18), on('grounded', 8)], 'Vừa chạy vòng vừa ném lao.')),
  f('fury_fireaxe', 'fury_shaman', 'Vũ công lửa', big('Vũ điệu lửa', 28, 'fireExplosion', 11, [zone(10, 140), ally('haste', 10, 0.4)], 'Điệu múa tạo vòng lửa lớn.')),

  f('wild_archer', 'wild_windmage', 'Phong tiễn thủ', big('Tên cuốn lốc', 24, 'tornado', 8, [zone(8, 190, { dtype: 'phys', drift: true }), { op: 'push', distance: 8 }], 'Tên cuốn theo lốc dọc mặt thành.')),
  f('wild_sniper', 'wild_rootdruid', 'Thợ bẫy', big('Trói và bắn', 24, 'roots', 7, [on('root', 5), strikes(3, 780, 3, 'phys', 0.7)], 'Trói mục tiêu rồi bắn vào điểm yếu.')),
  f('wild_blade', 'wild_windmage', 'Kiếm phong', big('Kiếm phong', 20, 'slash', 6, [zone(4, 420, { dtype: 'phys', drift: true })], 'Nhát chém bay dọc chiến trường.')),
  f('wild_bear', 'wild_rootdruid', 'Thần rừng', big('Gấu mọc rễ', 40, 'roots', 10, [call('wild_forestgod', 1, 30), on('root', 4)], 'Gọi thần rừng khổng lồ.')),
  f('wild_archer', 'wild_nymph', 'Nguyệt tiễn thủ', big('Mưa nguyệt tiễn', 26, 'arrowRain', 12, [hit(480, 'phys'), mend(450)], 'Tên trúng quái, máu về với quân mình.')),
];

const byPair = new Map(FUSIONS.flatMap(x => [[x.schools.join('+'), x], [[...x.schools].reverse().join('+'), x]] as Array<[string, Fusion]>));
export const findFusion = (a: string, b: string): Fusion | undefined => byPair.get(`${a}+${b}`);
const byId = new Map(FUSIONS.map(x => [x.id, x]));
export const fusionById = (id: string): Fusion | undefined => byId.get(id);
