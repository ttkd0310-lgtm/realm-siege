// The four tech trees as data: four branches (squads, houses, walls, beasts) of six tiers.
// Nodes change the rules of the match rather than adding percentages; squads grow by cards.
//   tier 1  a new rule or new sigils      tier 4  unlocks
//   tier 2  unlocks                       tier 5  a choice
//   tier 3  a choice                      tier 6  a grand doctrine, one per match, with a price
import type { FactionId } from './actor-types.ts';
import type { CommonSigil } from './sigil-catalog.ts';
import { m, type BranchSpec, type NodeSpec, type TechMod } from './tech-types.ts';

const rule = (name: string, desc: string, ...mods: TechMod[]): NodeSpec => ({ name, desc, mods });
const deck = (name: string, a: CommonSigil, b: CommonSigil, desc: string): NodeSpec => ({ name, desc, sigils: [a, b] });
const open = (name: string, desc: string, ...unlocks: string[]): NodeSpec => ({ name, desc, unlocks });

// Rules that more than one faction can learn, so the wording stays the same everywhere.
const fourSigils = rule('Thẻ thứ tư', 'Mỗi đội mang được 4 thẻ Đổi chiêu thay vì 3', m('moreSigils', 1));
const tempo = rule('Liên hoàn', 'Tung chiêu phụ thì chiêu chính hồi nhanh thêm 2 giây', m('tempo', 2));
const reaction = rule('Phản ứng', 'Hai đội khác nghề đánh chiêu vào cùng chỗ thì nổ thêm một lần', m('reaction', 0.6));
const freeSchool = rule('Đổi nghề tự do', 'Đổi hệ cho đội không tốn vàng, đổi được cả trong đêm', m('freeSchool', 1));
const nightMove = rule('Nhà di động', 'Dời được nhà cả trong đêm', m('nightMove', 1));
const salvage = rule('Tháo dỡ khéo', 'Bán công trình nhận lại đủ vàng đã bỏ ra', m('salvage', 1));
const library = open('Mở: Thư viện', 'Cho xây Thư viện: mỗi sáng thêm lượt đổi thẻ', 'library');
const quickRise = rule('Học nhanh', 'Đội có nghề chỉ cần nhận 2 thẻ là lên được nghề cao cấp, thay vì 3', m('quickRise', 1));
const wideInfluence = rule('Vòng rộng', 'Vòng ảnh hưởng của Lò rèn, Sân tập, Trạm xá rộng thêm 5 m', m('influence', 5));
const stackInfluence = rule('Vòng chồng', 'Hai nhà cùng loại đứng gần một đội thì cộng dồn tác dụng', m('influenceStack', 1));
const burstTower = rule('Tên nổ', 'Tháp canh bắn tên nổ, trúng cả quái trong 3 m', m('towerBurst', 0.7));
const fireCatapult = rule('Đạn lửa', 'Máy bắn đá để lại lửa cháy 4 giây trên quái trúng đạn', m('catapultFire', 0.25));
const fewElite = rule('Tinh hoa', 'Mỗi đội có thêm 1 ô chiêu. Đổi lại nuôi ít hơn 2 đội', m('extraSlot', 1), m('squadCap', -2));
const wallBlast = rule('Tường nổ', 'Đoạn tường vỡ thì nổ, gây sát thương và làm choáng quái quanh đó 2 giây', m('wallBlast', 350));
const ballista = open('Nỏ thần', 'Tháp canh ưu tiên quái lớn và trùm, sát thương lên chúng gấp ba');
ballista.mods = [m('ballista', 2)];
const mirrorWall = rule('Tường phản đòn', 'Tường trả lại 40% sát thương cho kẻ đánh nó', m('wallReflect', 0.4));
const farWall = rule('Tầm cao', 'Quân trên tường đánh xa hơn 15%', m('range', 0.15, 'ranged'), m('range', 0.15, 'mage'));
const safeWall = rule('Lỗ châu mai', 'Quân trên tường nhận ít hơn 40% sát thương từ những loài đánh tới được họ', m('wallCover', 0.4));
const bulwark = rule('Tử thủ', 'Quân trên tường hồi chiêu nhanh gấp rưỡi. Đổi lại quân bạn không xông ra ngoài được nữa', m('bulwark', 0.5));
const earlyEgg = rule('Trứng sớm', 'Nuôi thánh thú sớm hơn một đêm', m('eggEarly', 1));
const beastWide = rule('Thú: Lan rộng', 'Chiêu của thánh thú rộng hơn 40%, sức giảm 15%', m('beastWide', 1));
const beastEcho = rule('Thú: Dội lại', 'Chiêu của thánh thú nổ lại sau 1 giây với 50% sức, hồi chậm hơn 15%', m('beastEcho', 1));
const moreBeasts = rule('Đàn lớn', 'Nuôi thêm được 1 thánh thú', m('giantCap', 1));
const rebirth = rule('Nở lại', 'Thánh thú chết thì nở lại sau vài giây thay vì gần một phút', m('beastRebirth', 1));
const soleBeast = (name: string): NodeSpec =>
  rule(name, 'Thánh thú mạnh gấp ba. Đổi lại chỉ nuôi được đúng một con', m('soleBeast', 1), m('hp', 2, 'giant'), m('dmg', 2, 'giant'));

export const TECH_TREES: Record<FactionId, BranchSpec[]> = {
  holy: [
    { name: 'Thánh kỵ', tiers: [
      deck('Thánh ấn', 'echo', 'heavy', 'Thêm thẻ Dội lại và Nặng đòn vào bộ thẻ'),
      open('Mở: Thánh kỵ sĩ, Trừ tà sư', 'Hai nghề mới: búa phép diệt quái lớn, và người xóa bùa của quái', 'holy_paladin', 'holy_exorcist'),
      [fourSigils, tempo],
      open('Mở: Quang pháp sư, Quang tiễn', 'Hai nghề mới: cột sáng diện rộng, và cung vừa bắn vừa chữa lành', 'holy_lightmage', 'holy_lightbow'),
      [rule('Phục sinh', 'Lính ngã có 40% cơ hội đứng dậy ngay', m('secondWind', 0.4)),
        rule('Không bỏ rơi', 'Mỗi đêm một lần, đội bị hạ hết thì cả đội trở lại', m('rally', 1))],
      rule('Đại đạo: Bất diệt', 'Quân dưới 35% máu nhận ít hơn 60% sát thương, lính ngã thêm 30% cơ hội đứng dậy. Đổi lại chiêu hồi chậm hơn 25%',
        m('lastStand', 0.6), m('secondWind', 0.3), m('cooldown', 0.25)),
    ] },
    { name: 'Giáo hội', tiers: [
      salvage, library, [wideInfluence, stackInfluence], quickRise,
      [burstTower, rule('Phúc lành', 'Chiêu và Nhà thờ hồi máu mạnh gấp rưỡi', m('healPower', 0.5))],
      { ...fewElite, name: 'Đại đạo: Tinh hoa' },
    ] },
    { name: 'Thành lũy', tiers: [
      wallBlast, rule('Hào thánh', 'Quái đứng sát chân tường bị chậm 30% và bỏng dần', m('moat', 0.3), m('moatDmg', 12)),
      [safeWall, mirrorWall], ballista, [farWall, rule('Đá tảng', 'Tường và cổng thêm 60% máu', m('wallHp', 0.6))],
      { ...bulwark, name: 'Đại đạo: Tử thủ' },
    ] },
    { name: 'Thiên giới', tiers: [
      earlyEgg, open('Mở: Sư Thứu, Kỳ Lân', 'Sư Thứu bổ nhào làm choáng cả vùng; Kỳ Lân hồi máu và tăng tốc đánh', 'holy_griffin', 'holy_unicorn'),
      [beastWide, beastEcho], open('Mở: Thiên Sứ Seraph', 'Gọi lại mọi lính vừa ngã trong vùng', 'holy_seraph'),
      [moreBeasts, rebirth], soleBeast('Đại đạo: Tổng lãnh'),
    ] },
  ],
  ivory: [
    { name: 'Học thuật', tiers: [
      deck('Cổ ngữ', 'chain', 'resonance', 'Thêm thẻ Dây chuyền và Cộng hưởng vào bộ thẻ'),
      open('Mở: Lôi, Hư không', 'Hai nghề mới: tia sét nhảy qua nhiều quái, và lỗ hút dồn quái vào một điểm', 'ivory_storm', 'ivory_void'),
      [fourSigils, tempo],
      open('Mở: Chú thuật, Triệu hồi', 'Hai nghề mới: nguyền quái yếu đi, và gọi nguyên tố đất chắn trước tường', 'ivory_hexer', 'ivory_summoner'),
      [reaction, freeSchool],
      rule('Đại đạo: Cấm thuật', 'Chiêu tiến hóa tung hai lần. Đổi lại pháp sư mất 30% máu', m('evoTwice', 1), m('hp', -0.3, 'mage')),
    ] },
    { name: 'Kiến tạo', tiers: [
      nightMove, library, [wideInfluence, stackInfluence], quickRise, [burstTower, fireCatapult],
      { ...fewElite, name: 'Đại đạo: Tinh hoa' },
    ] },
    { name: 'Thành lũy', tiers: [
      wallBlast, rule('Hào băng', 'Quái đứng sát chân tường bị chậm 45%', m('moat', 0.45)),
      [safeWall, mirrorWall], ballista, [farWall, rule('Trấn phép', 'Quân trên tường dưới 35% máu chỉ nhận nửa sát thương', m('lastStand', 0.5))],
      { ...bulwark, name: 'Đại đạo: Tử thủ' },
    ] },
    { name: 'Long tộc', tiers: [
      earlyEgg, open('Mở: Phượng Hoàng, Rồng Lửa', 'Phượng Hoàng bùng nổ và hồi máu; Rồng Lửa thiêu rụi một vùng rộng', 'ivory_phoenix', 'ivory_dragon'),
      [beastWide, beastEcho], open('Mở: Băng Long', 'Đóng băng mọi thứ trong vùng', 'ivory_frostwyrm'),
      [moreBeasts, rebirth], soleBeast('Đại đạo: Chân long'),
    ] },
  ],
  fury: [
    { name: 'Máu chiến', tiers: [
      deck('Vết xăm máu', 'drain', 'double', 'Thêm thẻ Hút hồn và Nhân đôi vào bộ thẻ'),
      open('Mở: Đao phủ, Vu y độc', 'Hai nghề mới: kết liễu quái sắp chết, và mây độc bào máu', 'fury_headsman', 'fury_witchdoctor'),
      [rule('Đau thành sức', 'Quân càng mất máu đánh càng mạnh, tối đa thêm 60%', m('rage', 0.6)), fourSigils],
      open('Mở: Kỵ sói, Rìu lửa', 'Hai nghề mới: lao vào hàng sau của quái, và rìu cháy ném từ trên tường', 'fury_wolfrider', 'fury_fireaxe'),
      [rule('Hút máu', 'Cận chiến hồi máu bằng 25% sát thương gây ra', m('lifesteal', 0.25, 'melee')),
        rule('Chém quét', 'Đòn cận chiến trúng mọi quái trong 2,5 m với nửa sức', m('cleave', 0.5, 'melee'))],
      rule('Đại đạo: Huyết cuồng', 'Càng mất máu càng mạnh, thêm tối đa 120%. Đổi lại phép hồi máu của bạn mất tác dụng', m('rage', 1.2), m('healPower', -1)),
    ] },
    { name: 'Vu thuật', tiers: [
      salvage, library, [tempo, reaction], quickRise, [stackInfluence, fireCatapult],
      rule('Đại đạo: Bộ lạc đông', 'Nuôi thêm 3 đội. Đổi lại mỗi đội bớt 1 ô chiêu', m('squadCap', 3), m('extraSlot', -1)),
    ] },
    { name: 'Trại chiến', tiers: [
      rule('Xông trận', 'Đội đang xông ra ngoài gây thêm 20% sát thương', m('sortieDmg', 0.2)), wallBlast,
      [rule('Áo gai', 'Quái đánh gần vào cận chiến của bạn chịu lại 35% sát thương', m('thorns', 0.35, 'melee')),
        rule('Gọi quân', 'Lính chết được bù nhanh gấp đôi', m('refill', -0.5))],
      ballista, [rule('Chiến lợi phẩm', 'Mỗi sáng nhận thêm 10% số vàng đang giữ, tối đa 200', m('interest', 0.1)),
        rule('Không lùi', 'Mỗi đêm một lần, đội bị hạ hết thì cả đội trở lại', m('rally', 1))],
      rule('Đại đạo: Phá thành', 'Đội xông ra ngoài gây thêm 60% sát thương. Đổi lại tường của thành mất 40% máu', m('sortieDmg', 0.6), m('wallHp', -0.4)),
    ] },
    { name: 'Thú vương', tiers: [
      earlyEgg, open('Mở: Behemoth, Hydra', 'Behemoth giẫm choáng cả vùng; Hydra phun nọc phủ kín một vùng', 'fury_behemoth', 'fury_hydra'),
      [beastWide, beastEcho], open('Mở: Cự Nhân Một Mắt', 'Ném đá tảng từ trong thành ra', 'fury_cyclops'),
      [moreBeasts, rebirth], soleBeast('Đại đạo: Vua thú'),
    ] },
  ],
  wild: [
    { name: 'Thiện xạ', tiers: [
      deck('Dấu lá', 'trail', 'chain', 'Thêm thẻ Lưu vết và Dây chuyền vào bộ thẻ'),
      open('Mở: Bắn tỉa, Pháp sư gió', 'Hai nghề mới: một phát cực nặng, và gió hất lùi quái khỏi tường', 'wild_sniper', 'wild_windmage'),
      [rule('Bắn xa', 'Đòn đánh vào quái cách hơn 18 m gây thêm 30% sát thương', m('longshot', 0.3)), fourSigils],
      open('Mở: Druid gấu, Tiên nữ suối', 'Hai nghề mới: gấu chắn tuyến đầu, và suối hồi máu', 'wild_bear', 'wild_nymph'),
      [tempo, reaction],
      rule('Đại đạo: Nhất tiễn', 'Đòn vào quái cách hơn 18 m thêm 90% sát thương. Đổi lại xạ thủ và pháp sư đánh chậm hơn 20%',
        m('longshot', 0.9), m('attackSpeed', -0.2, 'ranged'), m('attackSpeed', -0.2, 'mage')),
    ] },
    { name: 'Rừng thiêng', tiers: [
      nightMove, library, [wideInfluence, stackInfluence], quickRise,
      [freeSchool, rule('Mạch rừng', 'Phép hồi máu của bạn mạnh gấp rưỡi', m('healPower', 0.5))],
      { ...fewElite, name: 'Đại đạo: Cổ thụ' },
    ] },
    { name: 'Bẫy rập', tiers: [
      rule('Hàng gai', 'Quái đứng sát chân tường mất máu dần', m('moatDmg', 20)), rule('Dây leo', 'Quái đứng sát chân tường bị chậm 35%', m('moat', 0.35)),
      [burstTower, mirrorWall], ballista, [safeWall, farWall],
      rule('Đại đạo: Rừng nuốt người', 'Hàng gai mạnh thêm rất nhiều. Đổi lại tường của thành mất 40% máu', m('moatDmg', 70), m('wallHp', -0.4)),
    ] },
    { name: 'Thú rừng', tiers: [
      earlyEgg, open('Mở: Chim Sấm, Chimera', 'Chim Sấm giáng sét kéo quái bay xuống; Chimera phun lửa và độc', 'wild_thunderbird', 'wild_chimera'),
      [beastWide, beastEcho], open('Mở: Thụ Nhân Cổ Thụ', 'Miễn thương và trói chân quái quanh mình', 'wild_treant'),
      [moreBeasts, rebirth],
      rule('Đại đạo: Bầy hoang', 'Nuôi thêm 2 thánh thú. Đổi lại mỗi con mất 25% máu', m('giantCap', 2), m('hp', -0.25, 'giant')),
    ] },
  ],
};
