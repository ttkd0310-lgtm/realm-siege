// The tutorial as data: what each step says, which button it points at and when it is over.
// Steps read the match itself, so a player who already knows a thing never has to be told it.
import { findActor, standsOnWall } from './actor-catalog.ts';
import { elementRoom } from './hero-elements.ts';
import { levelFor, ULTIMATE } from './hero-kits.ts';
import { frontOf } from './house-place.ts';
import type { BuildingView, MatchView, PlayerView } from './protocol.ts';
import { cardsTaken, isBaseJob, RISE_CARDS, schoolsFor } from './squad-build.ts';
import { isUnlocked } from './tech-catalog.ts';
import { WRATHS } from './wrath.ts';

/** Things only the player's hands can prove; the client reports them. */
export type Practice = 'move' | 'fight' | 'skill' | 'post' | 'horn' | 'wrath' | 'pull';

export interface TutorialStep {
  id: string;
  title: string;
  /** What to do. */
  text: string;
  /** The same for a player without mouse and keys, where the words differ. */
  touch?: string;
  /** Why it matters: what changes in the match. */
  why: string;
  /** Buttons to point at, the first one on screen wins: a tab comes after the card it hides. */
  target: string[];
  /** The step is worth showing now. */
  when: (view: MatchView, me: PlayerView) => boolean;
  /** Proven by the match. A step without it ends with a press on "Đã hiểu" or with its practice. */
  done?: (view: MatchView, me: PlayerView) => boolean;
  practice?: Practice;
}

const squadsOf = (view: MatchView, me: PlayerView): BuildingView[] => view.buildings.filter(b => b.owner === me.id && !!b.build);
const day = (view: MatchView): boolean => view.phase === 'day';
const always = (): boolean => true;

export const TUTORIAL: ReadonlyArray<TutorialStep> = [
  { id: 'goal', title: 'Mục tiêu', text: 'Giữ Chính điện sống qua 10 đêm.', why: 'Ban ngày xây và nâng cấp. Ban đêm quái kéo tới. Chính điện hết máu là thua.',
    target: ['#keep'], when: always },
  { id: 'melee', title: 'Dựng đội giữ cổng', text: 'Bấm một đội cận chiến ở thanh dưới, rồi bấm vào sân để đặt nhà.',
    touch: 'Chạm một đội cận chiến ở thanh dưới, kéo bóng nhà tới chỗ trống trong sân rồi bấm Đặt.', why: 'Đội này đứng ở cổng và chặn quái không cho vào sân.',
    target: ['#buildbar .card[data-act="unit"]', '#buildbar [data-arg="squad"]', '#buildbar [data-act="fold"]'], when: day,
    done: (v, me) => squadsOf(v, me).some(b => findActor(b.unit!)!.cls === 'melee') },
  { id: 'place', title: 'Đặt nhà đúng mặt', text: 'Đặt nhà về phía mặt thành tô đỏ. Đặt nhầm thì bấm vào nhà, chọn "Dời nhà".', why: 'Mặt đỏ là mặt quái đánh đêm nay. Đội giữ đúng mặt của nhà mình thì đánh mạnh hơn 50% và bù lính nhanh gấp đôi. Mỗi ngày dời được 1 nhà cũ.',
    target: ['#selection [data-act="move"]'], when: (v, me) => day(v) && v.night === 1 && squadsOf(v, me).length > 0,
    done: (v, me) => squadsOf(v, me).some(b => frontOf(b.x, b.z).sides.some(s => v.attackSides.includes(s))) },
  { id: 'wall', title: 'Dựng đội trên tường', text: 'Dựng thêm một đội bắn xa hoặc pháp sư.', why: 'Đội này đứng trên tường, bắn qua đầu đội giữ cổng và tự chạy tới chỗ có quái.',
    target: ['#buildbar .card[data-act="unit"]', '#buildbar [data-arg="squad"]', '#buildbar [data-act="fold"]'], when: day,
    done: (v, me) => squadsOf(v, me).some(b => standsOnWall(findActor(b.unit!)!)) },
  { id: 'learn', title: 'Học chiêu cho tướng', text: 'Bấm dấu + trên một ô chiêu.', why: 'Mỗi cấp tướng được 1 điểm chiêu. Mỗi bậc làm chiêu mạnh hơn và hồi nhanh hơn.',
    target: ['#skillbar .learn[data-act="learn"]'], when: (_, me) => me.heroPoints > 0 || me.heroSkills.some(r => r > 0), done: (_, me) => me.heroSkills.some(r => r > 0) },
  { id: 'move', title: 'Di chuyển tướng', text: 'Cho tướng đi thử một đoạn.',
    touch: 'Chạm xuống đất để tướng đi tới đó. Giữ ngón tay và kéo thì tướng đi theo.', why: 'Tướng đứng gần chỗ quái chết thì lên cấp nhanh hơn.', target: [], when: (_, me) => me.heroAlive, practice: 'move' },
  { id: 'post', title: 'Điều quân', text: 'Nhấn giữ vào một người lính hoặc lá cờ của đội, kéo tới chỗ muốn rồi thả tay.',
    touch: 'Đặt ngón tay lên một người lính hoặc lá cờ của đội, kéo tới chỗ muốn rồi thả.', why: 'Thả ngoài tường thì đội cận chiến xông ra đánh. Không ra lệnh thì quân tự lo.',
    target: ['#squad-flags .flag'], when: (v, me) => squadsOf(v, me).length > 0, practice: 'post' },
  { id: 'tech', title: 'Học công nghệ', text: 'Mở cây công nghệ và học ô có nhãn "Nên học".', why: 'Công nghệ mở nghề, công trình và thánh thú mới. Mỗi sáng có thêm điểm.',
    target: ['#perf .tool.ready'], when: (_, me) => me.techPoints > 0 || me.tech.length > 0, done: (_, me) => me.tech.length > 0 },
  { id: 'night', title: 'Đón đêm', text: 'Xây xong thì bấm "Đón đêm".', why: 'Hình thành nhỏ cạnh nút tô đỏ mặt tường sắp bị đánh.', target: ['.ready-btn'], when: day, done: v => v.phase === 'night' || v.night > 1 },
  { id: 'horn', title: 'Thổi kèn', text: 'Chỉ con trỏ vào chỗ quái đông rồi nhấn Space.',
    touch: 'Chạm nút kèn, rồi chạm vào chỗ quái đông.', why: 'Mọi đội cận chiến và thánh thú lao tới đó. Thổi lần nữa thì chúng về giữ thành.',
    target: ['#horn'], when: (v, me) => v.phase === 'night' && squadsOf(v, me).some(b => !standsOnWall(findActor(b.unit!)!)), practice: 'horn' },
  { id: 'fight', title: 'Tướng đánh quái', text: 'Bấm vào một con quái để tướng xông vào đánh.',
    touch: 'Chạm vào một con quái để tướng xông vào đánh.', why: 'Quái do chính tay tướng hạ cho nhiều kinh nghiệm nhất.', target: [], when: (v, me) => v.phase === 'night' && me.heroAlive, practice: 'fight' },
  { id: 'skill', title: 'Tung chiêu', text: 'Chỉ con trỏ vào bầy quái rồi bấm phím của chiêu đã học.',
    touch: 'Chạm ô chiêu đã học để đánh con quái gần nhất. Muốn ngắm thì giữ ô chiêu, kéo ra rồi thả.', why: 'Chiêu tốn năng lượng. Đánh thường giúp năng lượng hồi nhanh hơn.',
    target: ['#skillbar .heroic.ready'], when: (v, me) => v.phase === 'night' && me.heroAlive && me.heroSkills.some(r => r > 0), practice: 'skill' },
  { id: 'pull', title: 'Giật bẫy', text: 'Toán quái thợ đã tới chỗ đặt bẫy. Đợi chúng đứng đông rồi bấm "Giật bẫy".', why: 'Giật sớm thì hụt, để chúng làm xong thì mất bẫy. Quái khác đang đi trên đất đó cũng dính.',
    target: ['#plot-bar [data-act="pull"]'], when: v => v.phase === 'night' && v.plots.some(p => p.trap && p.there > 0), practice: 'pull' },
  { id: 'boss', title: 'Xem mặt trùm', text: 'Đêm nay có trùm. Bấm vào tên nó ở bảng Đêm tới để xem các chiêu và điểm yếu.', why: 'Vệt đỏ trên đất báo trước đòn của trùm: rời khỏi đó. Đánh trúng điểm yếu thì nó nằm choáng, mọi đòn đau hơn 50%.',
    target: ['#forecast .boss', '#forecast [data-act="fold"]'], when: v => day(v) && v.forecast.bosses.length > 0 },
  { id: 'card', title: 'Nhận thưởng', text: 'Bấm nút Thưởng (phím C) và chọn 1 trong 4 thẻ.',
    touch: 'Bấm nút Thưởng và chọn 1 trong 4 thẻ.', why: `Mỗi thẻ đổi cách đánh của đúng đội ghi trên thẻ, đến hết trận. Đội có nghề và đủ ${RISE_CARDS} thẻ thì được lên nghề cao cấp.`,
    target: ['#xpbar [data-act="cards"]'], when: (v, me) => day(v) && me.offer.length > 0, done: (v, me) => me.heroSigils.length > 0 || squadsOf(v, me).some(b => cardsTaken(b.build!) > 0) },
  { id: 'element', title: 'Chọn nguyên tố', text: 'Mở bảng tướng và chọn một nguyên tố.', why: 'Mọi chiêu và đòn đánh của tướng mang thêm nguyên tố đó đến hết trận.',
    target: ['#hero-plate'], when: (v, me) => day(v) && (me.heroElements.length > 0 || elementRoom(v.night) > 0), done: (_, me) => me.heroElements.length > 0 },
  { id: 'forge', title: 'Dựng Lò rèn', text: 'Mở mục Công trình và dựng Lò rèn.', why: 'Phải có Lò rèn thì mới nâng được nhà quân. Đặt gần nhà quân thì đội đó đánh xuyên giáp.',
    target: ['#buildbar .card[data-arg="forge"]', '#buildbar [data-arg="house"]', '#buildbar [data-act="fold"]'], when: v => day(v) && v.night >= 2,
    done: (v, me) => v.buildings.some(b => b.owner === me.id && b.kind === 'forge') },
  { id: 'scout', title: 'Cử trinh sát', text: 'Bấm M và cử tướng ghé một nơi ngoài thành, hoặc trả vàng ở bảng Đêm tới.',
    touch: 'Bấm Ngoại thành và cử tướng ghé một nơi, hoặc trả vàng ở bảng Đêm tới.', why: 'Tướng đứng yên 2 giây sẽ báo hướng, loại quái và một mũi đánh cho cả đội. Dò thêm bằng vàng để chuẩn bị sớm.',
    target: ['#expedition [data-act="map"]', '#forecast [data-act="scout"]', '#forecast [data-act="fold"]'], when: v => day(v) && v.night >= 2 && (!v.forecast.scouted || v.forecast.hidden > 0), done: v => day(v) && v.night >= 2 && v.forecast.scouted },
  { id: 'plot', title: 'Chặn âm mưu', text: 'Có dấu vết lạ ngoài thành. Bấm vào nó ở bảng Đêm tới, rồi chọn một cách: tướng ra phá, cho một đội mai phục, hoặc đặt bẫy.', why: 'Đêm xuống sẽ có một toán quái thợ tới làm cho xong. Để chúng xong thì hại rất lớn, và đêm nào cũng là trò khác.',
    target: ['#forecast [data-arg^="plot:"]', '#forecast [data-act="fold"]'], when: v => day(v) && v.plots.some(p => p.stage === 'trace'),
    done: v => v.plots.some(p => p.trap || p.ambush >= 0 || p.stage === 'foiled') },
  { id: 'raise', title: 'Nâng nhà quân', text: 'Bấm vào một nhà quân trong sân, rồi bấm "Lên cấp 2".', why: 'Lính nhiều máu hơn, đánh đau hơn, và đội được chọn nghề.',
    target: ['#selection [data-act="upgrade"]'], when: (v, me) => day(v) && v.buildings.some(b => b.owner === me.id && b.kind === 'forge'), done: (v, me) => squadsOf(v, me).some(b => b.level >= 2) },
  { id: 'job', title: 'Chọn nghề cho đội', text: 'Trong bảng của nhà cấp 2, chọn một nghề.', why: 'Lần đầu miễn phí. Nghề quyết định chiêu chính và cách đánh của cả đội.',
    target: ['#selection .school:not([data-why])'], // Without the right technology there is no job to choose yet.
    when: (v, me) => day(v) && squadsOf(v, me).some(b => b.level >= 2 && isBaseJob(findActor(b.unit!)!) && schoolsFor(findActor(b.unit!)!).some(u => isUnlocked(me.faction, u.id, new Set(me.tech)))), done: (v, me) => squadsOf(v, me).some(b => b.build!.tier >= 1) },
  { id: 'ultimate', title: 'Chọn chiêu cuối', text: 'Bấm dấu + trên ô R và chọn một con đường.', why: 'Không tốn điểm, nhưng không đổi lại được trong trận này.',
    target: ['#skillbar .learn[data-arg="3"]'], when: (_, me) => me.heroLevel >= levelFor(ULTIMATE, 1), done: (_, me) => me.heroPath >= 0 },
  { id: 'rise', title: 'Lên nghề cao cấp', text: 'Một đội đã đủ điều kiện. Mở Thưởng và chọn thẻ Lên nghề.', why: 'Chiêu chính của đội đổi thành một chiêu mạnh hơn hẳn. Hai thẻ là hai hướng khác nhau, không đổi lại được.',
    target: ['#xpbar [data-act="cards"]'],
    when: (v, me) => squadsOf(v, me).some(b => b.build!.tier >= 2) || me.offer.some(c => c.t === 'rise'),
    done: (v, me) => squadsOf(v, me).some(b => b.build!.tier >= 2) },
  { id: 'rage', title: 'Dựng nhà tích nộ', text: 'Mở mục Công trình và dựng ngôi nhà tích nộ của phe bạn.', why: 'Quái chết ban đêm làm nộ đầy dần. Nộ chưa dùng thì để dành được sang đêm sau.',
    target: Object.values(WRATHS).map(w => `#buildbar .card[data-arg="${w.kind}"]`).concat('#buildbar [data-arg="house"]', '#buildbar [data-act="fold"]'),
    when: (v, me) => day(v) && v.night >= 3 && me.gold >= 300 && v.buildings.some(b => b.owner === me.id && b.kind === 'forge'), done: (_, me) => me.wrathMax > 0 },
  { id: 'unleash', practice: 'wrath', title: 'Tung phép nộ', text: 'Nộ đã đầy. Nhấn B hoặc bấm nút phép nộ, rồi chọn một mặt thành.',
    touch: 'Nộ đã đầy. Bấm nút phép nộ, rồi chọn một mặt thành.', why: 'Quái thường ở ngoài mặt đó chết sạch, tinh anh và mũi đánh mất nửa máu. Quái đã lọt vào sân thì không trúng. Đây không phải chiêu R của tướng.',
    target: ['#wrath-bar'], when: (v, me) => v.phase === 'night' && !me.wrathBlocked && me.wrathMax > 0 && me.wrath >= me.wrathMax },
];

/** Steps the match proves right now. Whoever has done one keeps it, even if the house it was about burns down later. */
export function provenSteps(view: MatchView, playerId: number): string[] {
  const me = view.players[playerId];
  return me && (view.phase === 'day' || view.phase === 'night') ? TUTORIAL.filter(s => s.done?.(view, me)).map(s => s.id) : [];
}

/** The step to show: the first one that fits this moment and is not over. `seen` holds the steps ended by the player's own hand. */
export function tutorialStep(view: MatchView, playerId: number, seen: ReadonlySet<string>): TutorialStep | null {
  const me = view.players[playerId];
  if (!me || (view.phase !== 'day' && view.phase !== 'night')) return null;
  return TUTORIAL.find(s => !seen.has(s.id) && s.when(view, me) && !s.done?.(view, me)) ?? null;
}
