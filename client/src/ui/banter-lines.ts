// What fighters and monsters shout at each other. Every line stands on its own, short enough to read
// in a glance, and is only said in a moment it fits. The first line of a group is said first.

export type Mood =
  | 'unguarded' | 'miss' | 'dying' | 'arrival' | 'friendlyHit' | 'wallHit' | 'bothHit'
  | 'shield' | 'sword' | 'axe' | 'bow' | 'magic' | 'streak' | 'wall' | 'hurt' | 'quiet' | 'hero' | 'heroHurt' | 'heroDown' | 'beast' | 'broke' | 'dawn' | 'wrath'
  | 'soul' | 'foeSoul' | 'foeFly' | 'foeFlat'
  | 'foe' | 'foeHurt' | 'foeBroke' | 'boss' | 'skeleton' | 'zombie' | 'bomber' | 'bloater' | 'thief' | 'ladder' | 'ram' | 'foeShield' | 'headless' | 'banshee' | 'silencer' | 'climber' | 'burrower' | 'pallbearer' | 'crab' | 'mimic' | 'drake' | 'spitter' | 'flyer';

export const LINES: Record<Mood, ReadonlyArray<string>> = {
  unguarded: ['Ơ... khiên bố mày đâu?'],
  miss: ['Bố mày bắn cảnh cáo thôi!'],
  friendlyHit: ['Quái bên kia, bố mày bên này!', 'Mày nhận lương bên nào đấy?', 'Đau! Tao mặc giáp cùng màu mày mà!', 'Mày nhắm bằng đầu gối à?'],
  wallHit: ['Tường nhà mình, thằng giời đánh!', 'Giỏi! Quái đỡ phải mang xe phá thành!', 'Đứa nào bắn thì tự trộn vữa đi!', 'Cái cổng có cắn mày đâu?'],
  bothHit: ['Trúng tao, trúng thành, trượt mỗi quái!', 'Mày công thành hay thủ thành đấy?', 'Đập cả tao lẫn tường! Gián điệp à?', 'Quái vỗ tay kìa, đồ báo hại!'],
  dying: ['Bố mày... nghỉ tí đã.'],
  arrival: ['Thằng kia to thế, đứa nào ra trước đi!'],
  shield: ['Bố mày có khiên', 'Gõ cửa à? Bố mày không có nhà', 'Đánh nữa đi, bố mày đang ngứa lưng', 'Khiên này bố mày mua trả góp đấy', 'Trầy sơn là đền nhé con', 'Khiên bố mày còn cứng hơn đời mày'],
  sword: ['Ăn kiếm của bố mày', 'Lại đây bố mày cạo râu cho', 'Nhát này bố mày tặng', 'Chém xéo cho nó nghệ thuật', 'Đứng im bố mày chém cho đẹp', 'Mài cả buổi chiều chỉ để đợi mày'],
  axe: ['Ăn rìu của bố mày', 'Bố mày bổ củi từ bé', 'Bổ đôi, chia đều, khỏi cãi', 'Đầu cứng đấy, để bố mày thử lại', 'Mùa đông này đủ củi rồi'],
  bow: ['Bố mày bắn không cần nhìn', 'Trượt là do gió', 'Tên này có ghi tên mày', 'Né đi, bố mày thách', 'Bố mày đứng xa cho lành', 'Trúng rồi! Ơ, không phải con đó'],
  magic: ['Bố mày học phép tám năm vì hôm nay', 'Úm ba la, biến!', 'Câu thần chú đoạn sau là gì nhỉ?', 'Cháy nhà ai thì cháy, miễn không phải nhà mình', 'Khoa học không giải thích được bố mày'],
  streak: ['Bố mày là nhất', 'Đếm hộ bố mày với, hết ngón tay rồi', 'Còn đứa nào nữa không?', 'Bố mày mới khởi động thôi', 'Xếp hàng vào, ai cũng có phần', 'Hôm nay bố mày đẹp trai quá'],
  wall: ['Lương tháng này đâu sếp?', 'Trên này mát phết', 'Có giỏi thì trèo lên đây', 'Bố mày đứng đây từ chiều', 'Đông thế này chắc có khuyến mãi', 'Ai mang mì lên chưa?'],
  hurt: ['Xước tí thôi, bố mày ổn', 'Đau đấy nhé, không đùa đâu', 'Ơ kìa, đánh thật à?', 'Bố mày chảy máu cho mày sợ thôi', 'Hồi máu đâu? Alo?'],
  quiet: ['Bình yên thế này là sắp có biến', 'Tối nay ăn gì anh em?', 'Ai mượn giáo của bố mày chưa trả?', 'Đứng gác mà buồn ngủ quá', 'Sếp ơi, tăng lương đi sếp', 'Bố mày ngáp cái nữa là ngủ luôn', 'Nhà mới xây mà dột rồi'],
  hero: ['Tránh ra cho bố mày diễn', 'Theo bố mày, lạc thì tự về', 'Bố mày xuống núi rồi đây', 'Để đó bố mày lo', 'Quay phim chưa? Bố mày vào vai đây'],
  heroHurt: ['Bố mày lùi để lấy đà thôi', 'Máu bố mày hơi bị hiếm đấy', 'Từ từ, cho bố mày thở đã', 'Ai buff cho bố mày phát đi!'],
  heroDown: ['Bố mày nằm nghỉ tí', 'Lag! Lag! Không tính!', 'Bố mày sẽ quay lại, đợi đấy'],
  beast: ['Bố mày to thế này mà mày không thấy à?', 'Gầm một phát cho tỉnh ngủ', 'Đừng gọi bố mày là thú cưng', 'Món này dai quá'],
  broke: ['Tường bố mày mới sơn mà!', 'Ai trả tiền cái tường này?', 'Thôi xong, gió lùa rồi'],
  dawn: ['Sáng rồi, bố mày đi ngủ', 'Bố mày sống rồi! Tăng lương đi!', 'Dọn xác thì đừng gọi bố mày', 'Đêm qua bố mày hơi bị đỉnh'],
  wrath: ['Chạy đi, sếp nổi điên rồi!', 'Ủa, ai chọc sếp vậy?', 'Đứng sau lưng bố mày mà xem', 'Quả này đẹp, quay lại đi!'],
  soul: ['Bố mày để quên cái khiên dưới đó', 'Nói vợ tôi nồi cơm còn trên bếp', 'Lương tháng này gửi mẹ tôi nhé', 'Trên này không có quái, khoẻ'],
  foeSoul: ['Tao nhớ mặt mày rồi đấy', 'Chết lần hai vẫn đau như lần đầu', 'Ăn gian! Đấu lại!', 'Tao mới vào ca được năm phút', 'Mai tao lại đến'],
  foeFly: ['Áááá...', 'Tao biết baaay...', 'Mẹ ơiii...', 'Hẹn gặp lại...'],
  foeFlat: ['Bẹp.', 'Tao vẫn ổn, hơi mỏng thôi', 'Cuộn tao mang về giùm'],
  foe: ['Mở cửa, giao hàng đây!', 'Trong thành có gì ăn không?', 'Đi đêm mỏi chân quá', 'Ai cầm bản đồ? Lạc rồi à?', 'Tối nào cũng tăng ca', 'Sếp tao bảo cứ đi thẳng', 'Đừng bắn, tao chỉ đi ngang thôi', 'Tường gì mà cao thế'],
  foeHurt: ['Đau! Tao mách sếp tao!', 'Từ từ, nói chuyện đã', 'Ơ, tưởng thành này dễ', 'Biết thế ở nhà'],
  foeBroke: ['Tao mới dựa nhẹ thôi mà', 'Hàng dễ vỡ mà không dán nhãn', 'Vào đi anh em, khỏi gõ cửa'],
  boss: ['Dọn đường cho tao', 'Đứa nào to mồm nhất đâu?', 'Cái thành bé tí này á?', 'Tao đến lấy lại cái ghế'],
  skeleton: ['Tao gầy nhưng tao cứng', 'Ai thấy cái xương sườn của tao không?', 'Gió lùa lạnh cả xương', 'Bắn đi, toàn trúng chỗ trống', 'Hết mỡ để mà giảm rồi'],
  zombie: ['Não... à thôi, có phở không?', 'Đi nhanh làm gì, chết rồi còn vội', 'Rơi mất tay, ai nhặt hộ với', 'Tao ngửi thấy mùi não, hơi nhạt'],
  bomber: ['Ủa, ai châm ngòi vậy?', 'Cầm hộ tao cái này tí', 'Bom này bấm nút nào nhỉ?', 'Đừng xô, nổ cả lũ bây giờ'],
  bloater: ['Ăn no quá, tránh ra', 'Đừng chọc bụng tao, xin đấy', 'Tao xì một cái là xong hết'],
  thief: ['Vàng này tao mượn, mai trả', 'Không phải tao, tao đi ngang thôi', 'Ví ai rơi, tao giữ hộ cho'],
  ladder: ['Thang này leo từng đứa một thôi', 'Ai giữ chân thang chưa?', 'Vác nặng gãy lưng mà không ai khen'],
  ram: ['Cốc cốc, có ai ở nhà không?', 'Mở cửa không là tao tự mở', 'Đẩy đi, đứa nào ngồi trên đấy?'],
  foeShield: ['Tao cũng có khiên nhé', 'Bắn trúng khiên không tính'],
  headless: ['Ai thấy đầu tao ở đâu không?', 'Tao mất đầu chứ không mất dạy', 'Đi thẳng hay rẽ? Tao có thấy gì đâu'],
  banshee: ['Tao hát hay mà ai cũng bịt tai', 'ÁÁÁ... thử giọng thôi', 'Một bài nữa nhé?'],
  silencer: ['Suỵt.', 'Ồn quá, cho người ta ngủ', '...'],
  climber: ['Cửa làm gì, tao đi lối tường', 'Đừng nhìn xuống, đừng nhìn xuống', 'Thang bộ là cho kẻ yếu'],
  burrower: ['Ủa, đây có phải nhà bếp không?', 'Đào nhầm hai lần rồi', 'Hàng xóm tầng hầm đây'],
  pallbearer: ['Còn một chỗ trống, ai vào không?', 'Nhạc đâu? Lên nhạc!', 'Đo giúp chiều cao cái nào'],
  crab: ['Tao đi ngang là do phong cách', 'Kẹp cho phát giờ', 'Đừng nhắc tới me'],
  mimic: ['Mở tao ra đi, có quà đấy', 'Tao là rương thật, thề', 'Ai lại đi tin cái rương biết đi'],
  drake: ['Tao đang tuổi ăn tuổi lớn', 'Đói quá, xác này ai ăn chưa?', 'Lớn lên tao làm trùm'],
  spitter: ['Xin lỗi, tao bị cảm', 'Khạc... phụt!', 'Né đi, tao không nhắm đâu'],
  flyer: ['Trên này nhìn rõ hói đấy', 'Tường cao để làm gì nhỉ?', 'Bay mỏi cánh, đậu nhờ tí'],
};

/** Titles handed out at the end, so that a loss hurts a little less, or a little more. */
export interface Record0 { id: number; kills: number; gold: number; pendingCards: number; techPoints: number; heroPoints: number }
export function awards(players: ReadonlyArray<Record0>, won: boolean): Map<number, string> {
  const out = new Map<number, string>(), left = [...players];
  const give = (value: (p: Record0) => number, least: number, title: string): void => {
    const best = left.reduce<Record0 | null>((a, p) => (value(p) >= least && (!a || value(p) > value(a)) ? p : a), null);
    if (best) { out.set(best.id, title); left.splice(left.indexOf(best), 1); }
  };
  if (players.length > 1) {
    give(p => p.kills, 1, won ? 'Gánh còng cả lưng' : 'Gánh team nhưng gãy lưng');
    const fewest = Math.min(...players.map(p => p.kills));
    give(p => (p.kills === fewest ? 1 : 0), 1, won ? 'Khán giả VIP' : 'Người đứng nhìn thành cháy');
  }
  give(p => p.gold, 300, won ? 'Thắng rồi vẫn giữ quỹ đen' : 'Đại gia ôm vàng chết chung với thành');
  give(p => p.pendingCards, 1, 'Có thẻ mà quên bốc');
  give(p => p.heroPoints, 2, 'Có chiêu mà giấu nghề');
  give(p => p.techPoints, 3, 'Học giả để dành chữ');
  const rest = won ? ['Bố mày là nhất', 'Về nhì nhưng về được nhà', 'Sống sót nhờ đứng gần cửa'] : ['Thua nhưng thua đẹp', 'Đổ tại mạng lag', 'Đang thắng thì hết đêm'];
  left.forEach((p, i) => out.set(p.id, rest[i % rest.length]));
  return out;
}
