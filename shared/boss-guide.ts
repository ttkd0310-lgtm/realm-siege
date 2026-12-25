// How each boss fights, in words for the forecast and in shapes for the marks on the ground.

/** Kinds of mark: 0 circle, 1 strip, 2 fan, 3 ring with a safe middle, 4 none. */
export type MarkShape = 0 | 1 | 2 | 3 | 4;
export type BossMove =
  | 'circle' | 'dive' | 'swat' | 'hurl' | 'uproot' | 'toss' | 'blink' | 'raise' | 'lance' | 'nova' | 'freeze' | 'burrow' | 'erupt' | 'lay'
  | 'charge' | 'breath' | 'torch' | 'leap' | 'quake' | 'rift' | 'reap' | 'pull' | 'shade' | 'rain' | 'snare' | 'bloom'
  /** Its stance is broken; it lies open to blows. */
  | 'broken' | 'open';

/**
 * A mark as it is sent: a circle round (x, z) of radius `size`; a strip from (x, z) to (x2, z2) `size` wide;
 * a fan from (x, z) out to (x2, z2) that opens `size` radians to each side; a ring round (x, z) out to `size`, safe
 * within the distance to (x2, z2).
 */
export interface Mark { shape: MarkShape; x: number; z: number; x2: number; z2: number; size: number }

export function inMark(m: Mark, x: number, z: number): boolean {
  const dx = x - m.x, dz = z - m.z, ax = m.x2 - m.x, az = m.z2 - m.z, d = Math.hypot(dx, dz), length = Math.hypot(ax, az);
  switch (m.shape) {
    case 0: return d <= m.size;
    case 1: {
      const k = length > 0 ? Math.max(0, Math.min(1, (dx * ax + dz * az) / (length * length))) : 0;
      return Math.hypot(dx - ax * k, dz - az * k) <= m.size / 2;
    }
    case 2: {
      if (d > length) return false;
      const turn = Math.atan2(dx, dz) - Math.atan2(ax, az);
      return d < 1.5 || Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= m.size;
    }
    case 3: return d <= m.size && d >= length;
    default: return false;
  }
}

export interface BossGuide {
  id: string;
  /** What it is after. */
  goal: string;
  /** Its blows, each with the way out of it. */
  moves: ReadonlyArray<readonly [name: string, answer: string]>;
  weak: string;
  /** What it does with the land, if anything. */
  land?: string;
}

export const BOSS_GUIDE: ReadonlyArray<BossGuide> = [
  { id: 'm_bonedragon', goal: 'Quét sạch quân trên tường',
    moves: [['Lượn vòng', 'Bay ngoài tầm bắn. Tranh thủ dọn bầy quái.'], ['Bổ nhào', 'Dải đỏ dọc mặt tường: dời quân trên tường đi, hoặc dồn bắn cho nó rơi.'], ['Quét đuôi', 'Khi đã đáp đất: hình quạt đỏ trước mặt, chạy ra sau lưng nó.']],
    weak: 'Bắn đủ mạnh lúc nó bổ xuống thì nó rơi, nằm choáng 6 giây.' },
  { id: 'm_giantking', goal: 'Đập tường và đưa lính của nó vào sân',
    moves: [['Quét cây', 'Hình quạt đỏ trước mặt: chạy ra sau lưng nó.'], ['Ném đá', 'Vòng tròn đỏ trên tường: quân đứng đó bị choáng, tường vỡ dần.'], ['Ném lính', 'Lính nhỏ bay qua tường. Dọn bầy quanh nó thì nó hết thứ để ném.']],
    weak: 'Cho cận chiến và tướng đánh vào chân: đủ đòn thì nó ngã sấp 5 giây.', land: 'Đánh mặt Bắc thì nhổ cả cây rừng để ném, trúng rộng hơn.' },
  { id: 'm_lichking', goal: 'Đứng xa, gọi quân đã chết của bạn dậy đánh bạn',
    moves: [['Dịch chuyển', 'Nó đổi mặt thành liên tục, tướng phải bám theo.'], ['Gọi hồn', 'Nó đứng yên 4 giây. Tướng tới đánh thì cắt ngang được.'], ['Tia băng', 'Dải đỏ thẳng: bước sang bên.'], ['Nổ băng', 'Vòng đỏ quanh nó: lùi ra.']],
    weak: 'Tướng đánh trúng lúc nó gọi hồn: nó choáng 5 giây và mất lượt gọi.', land: 'Ở mặt Đông, nếu bẫy của ta đã phá cầu thì nó đóng băng suối cho bầy quái đi như trên đất.' },
  { id: 'm_broodqueen', goal: 'Đẻ trứng giữa sân',
    moves: [['Đào hầm', 'Vòng đỏ trong sân là chỗ nó trồi lên: tránh ra rồi quay lại đánh.'], ['Đẻ trứng', 'Trứng nở sau 8 giây. Đập trứng trước đã.']],
    weak: 'Vừa trồi lên nó mệt lử 4 giây, đó là lúc dồn hết chiêu.' },
  { id: 'm_hellwyrm', goal: 'Đốt từng nhà',
    moves: [['Húc tường', 'Dải đỏ thẳng: tránh ra. Đoạn tường bị húc mất một phần ba máu.'], ['Phun lửa', 'Hình quạt đỏ trước mặt: vòng ra sau.'], ['Đốt nhà', 'Vòng đỏ quanh nhà sắp cháy: đánh nó đủ mạnh trong 3 giây thì nhà thoát.']],
    weak: 'Húc xong nó kẹt sừng vào tường 4 giây. Cuối trận nó bay: để dành đòn kéo xuống đất.', land: 'Đi vào rừng là rừng bốc cháy, thiêu luôn bầy quái của nó.' },
  { id: 'm_pitlord', goal: 'Nhảy bổ vào chỗ đông quân nhất',
    moves: [['Nhảy bổ', 'Vòng đỏ to: rời khỏi đó.'], ['Địa chấn', 'Ba vòng lan ra lần lượt: chạy vào vòng vừa nổ xong.'], ['Khe nứt', 'Dải đỏ thẳng, quỷ chui lên từ đó.']],
    weak: 'Nhảy xong kiếm cắm ngập đất, nó hở 3,5 giây.' },
  { id: 'm_abyssking', goal: 'Săn tướng của bạn',
    moves: [['Lưỡi hái', 'Vành đỏ rộng: áp sát người nó thì không trúng.'], ['Hút', 'Kéo mọi người lại gần nó.'], ['Chớp bóng', 'Hiện ra sau lưng tướng rồi chém: lướt đi ngay.']],
    weak: 'Đánh đủ mạnh lúc nó giơ lưỡi hái thì nó khựng 4 giây. Chém hụt sau Chớp bóng nó cũng hở.' },
  { id: 'm_sporeking', goal: 'Đứng lì ngoài tường, tự hồi máu',
    moves: [['Mưa bào tử', 'Nhiều vòng nhỏ: đi liên tục. Ai trúng thì đánh yếu đi.'], ['Rễ trói', 'Vòng nhỏ dưới chân tướng: bước ra trước khi rễ mọc.'], ['Nở hoa', 'Nó cắm rễ và hồi máu trong 5 giây.']],
    weak: 'Dồn đòn lúc nó nở hoa: ngắt được hồi máu và nó choáng 4 giây.' },
];
export const bossGuide = (id: string): BossGuide | undefined => BOSS_GUIDE.find(g => g.id === id);
