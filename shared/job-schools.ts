// Every school a squad can follow: its own mechanic, its signature sigil and its two
// advanced jobs. A school's id is the actor id of the unit it turns the squad into.
import { skill, type SkillDef, type SkillOp, type StatusId } from './actor-types.ts';
import type { CommonSigil } from './sigil-catalog.ts';
import { m, type TechMod } from './tech-types.ts';

export interface Trait { name: string; desc: string; mods: TechMod[] }
export interface AdvancedJob { job: string; catalyst: CommonSigil; skill: SkillDef }
export interface School { id: string; mechanic: Trait; own: Trait; advanced: [AdvancedJob, AdvancedJob] }

export const EVOLVED_RANGE = 42;

export const hit = (amount: number, dtype: 'phys' | 'magic' = 'magic'): SkillOp => ({ op: 'damage', amount, dtype, area: 'radius' });
export const on = (status: StatusId, seconds: number, power?: number): SkillOp => ({ op: 'status', to: 'enemies', status, seconds, power });
export const ally = (status: StatusId, seconds: number, power?: number): SkillOp => ({ op: 'status', to: 'allies', status, seconds, power });
export const mend = (amount: number): SkillOp => ({ op: 'heal', amount });
export const zone = (seconds: number, dps: number, extra: Partial<Extract<SkillOp, { op: 'zone' }>> = {}): SkillOp => ({ op: 'zone', seconds, dps, ...extra });
export const strikes = (count: number, amount: number, spread: number, dtype: 'phys' | 'magic' = 'magic', gap = 0.25): SkillOp =>
  ({ op: 'strikes', count, amount, spread, dtype, gap });
export const call = (unit: string, count: number, seconds: number): SkillOp => ({ op: 'summon', unit, count, seconds });

/** An evolved skill: big, slow, aimed by the player or cast by itself when auto-cast is on. */
export const big = (name: string, cooldown: number, fx: string, radius: number, ops: SkillOp[], desc: string, self = false): SkillDef =>
  skill(name, cooldown, 'manual', fx, radius, ops, { range: EVOLVED_RANGE, center: self ? 'self' : 'target', desc });

const t = (name: string, desc: string, ...mods: TechMod[]): Trait => ({ name, desc, mods });
const job = (name: string, catalyst: CommonSigil, def: SkillDef): AdvancedJob => ({ job: name, catalyst, skill: def });

export const SCHOOLS: ReadonlyArray<School> = [
  // ---- Tháp Ngà ----
  { id: 'ivory_fire', mechanic: t('Thiêu đốt', 'Đòn đánh để lại lửa cháy 3 giây', m('burn', 0.45)),
    own: t('Lửa lan', 'Lửa cháy mạnh thêm và chiêu rộng hơn 15%', m('burn', 0.35), m('skillRadius', 0.15)),
    advanced: [
      job('Thiên thạch sư', 'wide', big('Thiên thạch', 24, 'meteor', 8, [hit(900), on('stun', 1), zone(6, 90)], 'Thiên thạch rơi xuống và để lại hồ dung nham.')),
      job('Long hỏa sư', 'trail', big('Hỏa long', 26, 'fireExplosion', 6, [zone(8, 210, { drift: true }), on('dot', 5, 60)], 'Rồng lửa bay dọc mặt thành, đốt mọi thứ bên dưới.'))] },
  { id: 'ivory_frost', mechanic: t('Buốt giá', 'Đòn đánh làm chậm 35% trong 2 giây', m('chill', 0.35)),
    own: t('Băng vỡ', 'Gây thêm 50% sát thương lên quái dưới 35% máu', m('executioner', 0.5)),
    advanced: [
      job('Bão tuyết sư', 'echo', big('Kỷ băng hà', 28, 'frostNova', 9, [hit(420), on('stun', 2), zone(8, 70, { drift: true, status: 'slow', power: 0.6 })], 'Bão tuyết quét dọc một mặt thành.')),
      job('Ngục băng sư', 'focus', big('Ngục băng', 22, 'frostNova', 4, [hit(1300), on('stun', 5), on('vuln', 6, 0.3)], 'Khóa cứng một nhóm nhỏ hoặc một quái lớn.'))] },
  { id: 'ivory_storm', mechanic: t('Tích điện', '18% cơ hội đánh gấp đôi, đòn giật sang con thứ hai', m('crit', 0.18), m('pierce', 0.4)),
    own: t('Sét ngược', 'Tia sét giật sang con thứ hai mạnh thêm 40%', m('pierce', 0.4)),
    advanced: [
      job('Lôi vân sư', 'double', big('Thiên lôi', 26, 'lightningStrike', 9, [strikes(12, 260, 9, 'magic', 0.7)], 'Mây giông treo trên đầu quái, giật sét liên tục.')),
      job('Lôi thần sứ', 'drain', big('Lôi thần nhập', 26, 'lightningStrike', 10, [hit(520), ally('haste', 10, 0.6), on('stun', 1)], 'Sét giáng xuống, quân trong vùng đánh nhanh hơn 60%.'))] },
  { id: 'ivory_void', mechanic: t('Dấu hư không', 'Quái trúng đòn nhận thêm 15% sát thương', m('mark', 0.15)),
    own: t('Vùng xoáy', 'Chiêu rộng hơn 30%', m('skillRadius', 0.3)),
    advanced: [
      job('Hắc động sư', 'focus', big('Hố đen', 28, 'implosion', 11, [{ op: 'pull' }, zone(5, 120, { status: 'slow', power: 0.8 }), strikes(1, 900, 0, 'magic', 5)], 'Hút 5 giây rồi sụp đổ.')),
      job('Người mở cổng', 'double', big('Cổng không gian', 24, 'implosion', 9, [hit(300), { op: 'push', distance: 40 }, on('slow', 5, 0.5)], 'Ném cả đám quái ra xa thành.'))] },
  { id: 'ivory_hexer', mechanic: t('Nguyền rủa', 'Quái trúng đòn nhận thêm 20% sát thương', m('mark', 0.2)),
    own: t('Loạn trí', 'Đòn đánh có 10% cơ hội làm choáng', m('stunChance', 0.1)),
    advanced: [
      job('Dịch sư', 'chain', big('Đại dịch', 26, 'poisonCloud', 9, [on('vuln', 8, 0.4), on('dot', 10, 75), on('weak', 8, 0.3)], 'Dịch bệnh bào máu cả bầy và làm chúng yếu đi.')),
      job('Khế ước sư', 'resonance', big('Khế ước', 24, 'curse', 4, [on('vuln', 12, 0.8), on('weak', 12, 0.5), hit(500)], 'Nguyền nặng một quái lớn: nhận thêm 80% sát thương.'))] },
  { id: 'ivory_summoner', mechanic: t('Dạy dỗ', 'Chiêu hồi nhanh hơn 15%', m('cooldown', -0.15)),
    own: t('Mượn phép', 'Đòn đánh để lại lửa cháy và gây thêm 20% sát thương', m('burn', 0.3), m('dmg', 0.2)),
    advanced: [
      job('Thạch thần sư', 'trail', big('Thần đá', 40, 'summon', 6, [call('ivory_stonegod', 1, 30)], 'Các nguyên tố nhập thành một người khổng lồ đá.')),
      job('Chỉ huy nguyên tố', 'double', big('Quân đoàn đá', 32, 'summon', 7, [call('ivory_elemental', 6, 18)], 'Gọi 6 nguyên tố đất ra trước tường.'))] },
  { id: 'ivory_spellblade', mechanic: t('Lưỡi phép', 'Đòn đánh cháy thêm và hồi máu 12%', m('burn', 0.25), m('lifesteal', 0.12)),
    own: t('Dịch chuyển', '20% cơ hội né hoàn toàn một đòn', m('dodge', 0.2)),
    advanced: [
      job('Vạn kiếm sư', 'resonance', big('Vạn kiếm', 24, 'slash', 7, [strikes(10, 240, 7, 'magic', 0.2)], 'Mưa kiếm phép cắm xuống cả đám.')),
      job('Ảnh kiếm sĩ', 'trail', big('Phân thân', 28, 'slash', 6, [zone(8, 160), ally('haste', 8, 0.5)], 'Bóng kiếm ở lại chém tiếp 8 giây.'))] },
  { id: 'ivory_golem', mechanic: t('Đá tảng', 'Quái đánh gần chịu lại 25% sát thương', m('thorns', 0.25)),
    own: t('Nhặt đá', 'Dưới 35% máu chỉ nhận một nửa sát thương', m('lastStand', 0.5)),
    advanced: [
      job('Pháo đài đá', 'trail', big('Pháo đài di động', 30, 'shield', 10, [ally('guard', 10, 0.6), on('taunt', 6), mend(400)], 'Cả nhóm thành lũy đá, ép quái đánh vào mình.', true)),
      job('Địa chấn thạch', 'heavy', big('Địa chấn', 26, 'groundSlam', 12, [hit(480, 'phys'), on('stun', 3)], 'Đập đất làm choáng cả một mặt thành.'))] },

  // ---- Thánh Quang ----
  { id: 'holy_priest', mechanic: t('Ân điển', 'Hồi máu mạnh hơn 30%', m('healPower', 0.3)),
    own: t('Phúc lành lan', 'Chiêu rộng hơn 30%', m('skillRadius', 0.3)),
    advanced: [
      job('Giám mục', 'wide', big('Thánh ca', 36, 'resurrect', 20, [ally('invuln', 4), mend(400)], 'Quân cả mặt thành không thể bị thương trong 4 giây.')),
      job('Thiên phạt sư', 'chain', big('Thiên khiển', 24, 'holySmite', 9, [hit(700), mend(300)], 'Ánh sáng thiêu quái và chữa lành quân ta.'))] },
  { id: 'holy_exorcist', mechanic: t('Khu trừ', 'Quái trúng đòn nhận thêm 18% sát thương', m('mark', 0.18)),
    own: t('Giữ bùa', 'Chiêu hồi nhanh hơn 20%', m('cooldown', -0.2)),
    advanced: [
      job('Thẩm tra viên', 'resonance', big('Phán xét cuối', 26, 'holySmite', 14, [{ op: 'dispel' }, hit(560), on('weak', 8, 0.4)], 'Xóa mọi bùa của quái và trừng phạt cả vùng.')),
      job('Người cải tà', 'focus', big('Cải tà', 34, 'resurrect', 4, [hit(900), call('holy_guardian_spirit', 2, 25)], 'Đánh gục quái và gọi linh hồn hộ vệ ra chiến đấu.'))] },
  { id: 'holy_lightmage', mechanic: t('Tụ sáng', 'Gây thêm 30% sát thương lên quái lớn', m('giantSlayer', 0.3)),
    own: t('Khúc xạ', 'Tia sáng trúng thêm con thứ hai', m('pierce', 0.6)),
    advanced: [
      job('Nhật quang sư', 'focus', big('Mặt trời', 28, 'holySmite', 7, [hit(500), zone(8, 190, { drift: true })], 'Tia sáng khổng lồ quét dọc mặt thành.')),
      job('Lăng kính sư', 'double', big('Lăng kính', 24, 'holySmite', 10, [strikes(8, 330, 10, 'magic', 0.2)], 'Tia sáng tách ra nhiều hướng.'))] },
  { id: 'holy_crossbow', mechanic: t('Xuyên giáp', 'Tên xuyên sang con thứ hai với 40% sức', m('pierce', 0.4)),
    own: t('Tên cắm', 'Đòn đánh làm chậm 30% trong 2 giây', m('chill', 0.3)),
    advanced: [
      job('Nỏ công thành', 'heavy', big('Nỏ công thành', 22, 'boulder', 4, [hit(1200, 'phys'), on('root', 5), on('grounded', 8)], 'Ghim quái lớn xuống đất.')),
      job('Nỏ nổ', 'echo', big('Mưa tên nổ', 24, 'arrowRain', 8, [hit(300, 'phys'), strikes(8, 220, 8, 'phys', 0.15)], 'Tên cắm vào rồi nổ hàng loạt.'))] },
  { id: 'holy_lightbow', mechanic: t('Tên lành', 'Hồi máu cho mình bằng 20% sát thương gây ra', m('lifesteal', 0.2)),
    own: t('Tên truyền sáng', 'Tầm bắn xa thêm 12%, sát thương thêm 15%', m('range', 0.12), m('dmg', 0.15)),
    advanced: [
      job('Tinh tiễn thủ', 'echo', big('Mưa sao', 24, 'arrowRain', 10, [strikes(10, 260, 10, 'magic', 0.25), mend(200)], 'Sao rơi xuống quái, ánh sáng chữa lành quân ta.')),
      job('Cung cứu thế', 'drain', big('Cung giáng sinh', 45, 'resurrect', 14, [{ op: 'revive' }, mend(500)], 'Gọi lính vừa ngã đứng dậy.'))] },
  { id: 'holy_guard', mechanic: t('Khiên vững', 'Quái đánh gần chịu lại 20% sát thương', m('thorns', 0.2)),
    own: t('Đỡ đòn', '18% cơ hội đỡ trọn một đòn', m('dodge', 0.18)),
    advanced: [
      job('Thành vệ', 'heavy', big('Bức tường sống', 28, 'shield', 14, [ally('guard', 10, 0.7), on('taunt', 5)], 'Đồng đội quanh mình giảm 70% sát thương nhận vào.', true)),
      job('Khiên bay', 'chain', big('Khiên bay', 20, 'slash', 5, [{ op: 'damage', amount: 480, dtype: 'phys', area: 'chain', jumps: 9 }], 'Ném khiên nảy qua cả đám.'))] },
  { id: 'holy_knight', mechanic: t('Đà xung phong', 'Hạ được quái thì đánh nhanh hơn 40% trong 4 giây', m('bloodlust', 0.4)),
    own: t('Húc lại', 'Chiêu có 30% cơ hội hồi lại gần như ngay', m('skillEcho', 0.3)),
    advanced: [
      job('Thiên kỵ', 'double', big('Thiên kỵ', 26, 'groundSlam', 6, [zone(6, 260, { dtype: 'phys', drift: true }), on('stun', 1.5)], 'Đoàn kỵ binh ánh sáng quét ngang mặt thành.')),
      job('Thương kỵ', 'focus', big('Thương thánh', 22, 'holySmite', 3, [{ op: 'dash' }, hit(1500, 'phys'), on('stun', 2)], 'Lao tới đâm xuyên một quái lớn.'))] },
  { id: 'holy_paladin', mechanic: t('Lời thề diệt ác', 'Gây thêm 35% sát thương lên quái lớn', m('giantSlayer', 0.35)),
    own: t('Càng ít càng mạnh', 'Dưới 35% máu chỉ nhận 40% sát thương', m('lastStand', 0.6)),
    advanced: [
      job('Chiến búa', 'focus', big('Búa trời', 24, 'holySmite', 6, [hit(1100), on('stun', 2.5)], 'Búa ánh sáng giáng từ trời xuống.')),
      job('Người thề', 'heavy', big('Lời thề', 26, 'shield', 8, [on('taunt', 8), ally('guard', 8, 0.6), on('vuln', 8, 0.3)], 'Buộc quái đánh vào mình và phơi điểm yếu của chúng.', true))] },

  // ---- Chiến Cuồng ----
  { id: 'fury_shaman', mechanic: t('Nhịp trống', 'Chiêu hồi nhanh hơn 20%', m('cooldown', -0.2)),
    own: t('Đúng nhịp', 'Chiêu có 25% cơ hội hồi lại gần như ngay', m('skillEcho', 0.25)),
    advanced: [
      job('Địa chấn sư', 'echo', big('Trống tận thế', 28, 'groundSlam', 11, [strikes(6, 260, 6, 'phys', 0.8), on('stun', 1), ally('haste', 8, 0.4)], 'Mỗi nhịp trống là một chấn động.')),
      job('Người gọi hồn', 'drain', big('Hồn tổ tiên', 36, 'summon', 8, [call('fury_ancestor', 5, 22)], 'Hồn tổ tiên trở về chiến đấu.'))] },
  { id: 'fury_witchdoctor', mechanic: t('Tẩm độc', 'Đòn đánh tẩm độc, bào máu 3 giây', m('burn', 0.55)),
    own: t('Độc mục giáp', 'Quái trúng đòn nhận thêm 15% sát thương', m('mark', 0.15)),
    advanced: [
      job('Đầm lầy sư', 'trail', big('Đầm lầy chết', 26, 'poisonCloud', 10, [zone(12, 95, { status: 'slow', power: 0.4 }), on('weak', 8, 0.3)], 'Vùng độc ở lại 12 giây.')),
      job('Cổ độc sư', 'focus', big('Cổ độc', 24, 'poisonCloud', 4, [on('dot', 12, 190), on('vuln', 6, 0.3)], 'Nuôi độc cực mạnh trong một quái lớn.'))] },
  { id: 'fury_javelin', mechanic: t('Lao nặng', 'Gây thêm 25% sát thương lên quái lớn', m('giantSlayer', 0.25)),
    own: t('Nhặt lao', 'Ném nhanh hơn 25%', m('attackSpeed', 0.25)),
    advanced: [
      job('Thợ săn trời', 'drain', big('Lao xích', 22, 'arrowRain', 12, [hit(420, 'phys'), on('grounded', 10), on('slow', 5, 0.5)], 'Kéo cả đàn quái bay xuống đất.')),
      job('Người dựng rào lao', 'trail', big('Rừng lao', 26, 'arrowRain', 8, [hit(360, 'phys'), zone(10, 60, { dtype: 'phys', status: 'root', power: 1 })], 'Lao cắm thành hàng rào giữ chân quái.'))] },
  { id: 'fury_fireaxe', mechanic: t('Rìu nóng', 'Đòn đánh để lại lửa cháy', m('burn', 0.4)),
    own: t('Rìu quay về', 'Rìu trúng thêm con thứ hai', m('pierce', 0.6)),
    advanced: [
      job('Vũ công rìu', 'trail', big('Vòng rìu', 26, 'fireExplosion', 7, [zone(10, 150, { dtype: 'phys' }), on('dot', 5, 40)], 'Rìu lửa xoay quanh một chỗ trong 10 giây.')),
      job('Cự phủ thủ', 'focus', big('Rìu khổng lồ', 24, 'fireExplosion', 5, [zone(5, 420, { dtype: 'phys', drift: true })], 'Một chiếc rìu khổng lồ cắt dọc chiến trường.'))] },
  { id: 'fury_berserker', mechanic: t('Say máu', 'Hạ được quái thì đánh nhanh hơn 45%', m('bloodlust', 0.45)),
    own: t('Máu thành giáp', 'Hồi máu bằng 25% sát thương gây ra', m('lifesteal', 0.25)),
    advanced: [
      job('Bất tử cuồng', 'drain', big('Bất tử cuồng', 34, 'warCry', 9, [ally('invuln', 6), ally('haste', 6, 0.7)], 'Không thể chết trong 6 giây.', true)),
      job('Huyết tế sĩ', 'wide', big('Huyết tế', 20, 'slash', 9, [hit(620, 'phys'), on('weak', 5, 0.3)], 'Đốt máu thành sóng máu quét ra xung quanh.', true))] },
  { id: 'fury_headsman', mechanic: t('Lưỡi đao phủ', 'Gây thêm 50% sát thương lên quái dưới 35% máu', m('executioner', 0.5)),
    own: t('Đầu lâu', 'Sát thương thêm 25%', m('dmg', 0.25)),
    advanced: [
      job('Đồ tể', 'chain', big('Máy chém', 20, 'slash', 5, [{ op: 'damage', amount: 620, dtype: 'phys', area: 'chain', jumps: 8 }], 'Chém từ con này sang con khác.')),
      job('Người đếm ngược', 'focus', big('Án tử', 26, 'curse', 3, [on('vuln', 10, 0.4), strikes(1, 2600, 0, 'phys', 8)], 'Sau 8 giây, lưỡi đao giáng xuống chỗ đã chọn.'))] },
  { id: 'fury_wolfrider', mechanic: t('Bầy đàn', 'Hạ được quái thì đánh nhanh hơn 35%', m('bloodlust', 0.35)),
    own: t('Mùi máu', '15% cơ hội né và hồi máu 15%', m('dodge', 0.15), m('lifesteal', 0.15)),
    advanced: [
      job('Thủ lĩnh bầy', 'double', big('Bầy săn đêm', 32, 'warCry', 8, [call('fury_wolf', 6, 20)], 'Gọi 6 sói ra săn cùng.')),
      job('Lang vương', 'focus', big('Sói đầu đàn', 36, 'warCry', 6, [call('fury_alphawolf', 1, 30)], 'Cả bầy nhập thành một con sói khổng lồ.'))] },
  { id: 'fury_bonewall', mechanic: t('Áo xương', 'Quái đánh gần chịu lại 30% sát thương', m('thorns', 0.3)),
    own: t('Mảnh xương', 'Đòn đánh trúng cả quái bên cạnh', m('cleave', 0.5)),
    advanced: [
      job('Kiến trúc xương', 'wide', big('Thành xương', 30, 'boneDust', 9, [zone(10, 40, { dtype: 'phys', status: 'root', power: 1 }), on('taunt', 4)], 'Hàng rào xương mọc lên giữ chân quái.')),
      job('Giáp cốt sư', 'resonance', big('Áo giáp xương', 28, 'shield', 18, [ally('guard', 12, 0.5)], 'Khoác giáp xương lên mọi đội gần đó.'))] },

  // ---- Rừng Thẳm ----
  { id: 'wild_rootdruid', mechanic: t('Gai rễ', 'Đòn đánh làm chậm 30% trong 2 giây', m('chill', 0.3)),
    own: t('Cây gai', 'Đòn đánh để lại độc bào máu', m('burn', 0.45)),
    advanced: [
      job('Lâm chủ', 'wide', big('Rừng nuốt chửng', 28, 'roots', 13, [on('root', 5), zone(8, 75)], 'Cả khu rừng mọc lên trước tường.')),
      job('Người nuôi cây ăn thịt', 'focus', big('Cây ăn thịt', 34, 'summon', 5, [call('wild_flytrap', 1, 28), hit(400)], 'Mọc một cây lớn cắn từng con quái.'))] },
  { id: 'wild_nymph', mechanic: t('Suối trong', 'Hồi máu mạnh hơn 35%', m('healPower', 0.35)),
    own: t('Nước dẫn phép', 'Chiêu rộng hơn 25% và hồi nhanh hơn 10%', m('skillRadius', 0.25), m('cooldown', -0.1)),
    advanced: [
      job('Hải triều nữ', 'trail', big('Sóng thần', 28, 'healRain', 13, [{ op: 'push', distance: 18 }, hit(420), mend(350)], 'Cuốn quái ra xa và hồi máu quân mình.')),
      job('Tiên hồ', 'quick', big('Suối vĩnh cửu', 40, 'healRain', 12, [zone(30, 0, { heal: 45, status: 'slow', power: 0.4 })], 'Vũng nước ở lại 30 giây, hồi máu và làm chậm quái.'))] },
  { id: 'wild_windmage', mechanic: t('Gió giật', 'Tầm đánh xa thêm 12%', m('range', 0.12)),
    own: t('Rơi đau', 'Gây thêm 35% sát thương lên quái lớn', m('giantSlayer', 0.35)),
    advanced: [
      job('Song phong sư', 'double', big('Song long quyển', 28, 'tornado', 7, [zone(8, 150, { drift: true, status: 'slow', power: 0.5 }), { op: 'push', distance: 10 }], 'Lốc xoáy đi dọc tường.')),
      job('Người giữ mắt bão', 'wide', big('Mắt bão', 32, 'tornado', 18, [ally('guard', 9, 0.6), { op: 'push', distance: 8 }], 'Vùng lặng quanh tường che chở quân ta.'))] },
  { id: 'wild_archer', mechanic: t('Tên tách', 'Tên trúng thêm con thứ hai với 50% sức', m('pierce', 0.5)),
    own: t('Bắn dồn', 'Bắn nhanh hơn 25%', m('attackSpeed', 0.25)),
    advanced: [
      job('Vũ tiễn thủ', 'double', big('Trời tên', 24, 'arrowRain', 14, [hit(300, 'phys'), zone(5, 110, { dtype: 'phys' })], 'Tên phủ kín cả mặt thành.')),
      job('Truy hồn tiễn', 'drain', big('Tên truy hồn', 20, 'arrowRain', 6, [{ op: 'damage', amount: 420, dtype: 'phys', area: 'chain', jumps: 12 }], 'Mũi tên tự đuổi qua 12 mục tiêu.'))] },
  { id: 'wild_sniper', mechanic: t('Ngắm kỹ', '20% cơ hội bắn gấp đôi sát thương', m('crit', 0.2)),
    own: t('Phát đầu', 'Gây thêm 45% sát thương lên quái lớn', m('giantSlayer', 0.45)),
    advanced: [
      job('Diệt thần xạ thủ', 'focus', big('Mũi tên diệt thần', 26, 'heavyShot', 3, [hit(2300, 'phys')], 'Một phát bắn đủ hạ quái khổng lồ.')),
      job('Thợ săn tiền thưởng', 'chain', big('Danh sách đen', 22, 'curse', 7, [on('vuln', 10, 0.5), strikes(3, 640, 4, 'phys', 0.6)], 'Đánh dấu cả nhóm rồi bắn ba phát.'))] },
  { id: 'wild_blade', mechanic: t('Bước lá', '22% cơ hội né hoàn toàn một đòn', m('dodge', 0.22)),
    own: t('Phản kiếm', 'Quái đánh gần chịu lại 40% sát thương', m('thorns', 0.4)),
    advanced: [
      job('Lạc diệp kiếm', 'quick', big('Điệu múa lá', 24, 'tornado', 7, [zone(6, 230, { dtype: 'phys' }), ally('haste', 6, 0.4)], 'Hóa thành cơn lốc kiếm.', true)),
      job('Nhất kiếm sư', 'focus', big('Nhất kiếm', 22, 'slash', 4, [{ op: 'dash' }, hit(1500, 'phys')], 'Dồn lực chém đúng một nhát.'))] },
  { id: 'wild_bear', mechanic: t('Da gấu', 'Dưới 35% máu nhận ít hơn 40% sát thương', m('lastStand', 0.4)),
    own: t('Ngủ đông', 'Thêm 30% máu', m('hp', 0.3)),
    advanced: [
      job('Gấu tổ', 'wide', big('Gấu tổ', 38, 'warCry', 8, [call('wild_greatbear', 1, 30), on('taunt', 4)], 'Gọi một con gấu khổng lồ.')),
      job('Bầy trưởng', 'double', big('Bầy gấu', 30, 'heal', 10, [mend(500), ally('guard', 8, 0.5), ally('haste', 8, 0.4)], 'Cả bầy hóa gấu, hồi máu và hăng hơn.', true))] },
];
