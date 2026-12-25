// Plots: the land is neutral until a gang of special monsters sets out to use it. Something is to be seen
// by day, the gang comes to finish the work by night, and what they finish does great harm. The rules
// (server/sim/plots.ts), the panels and the drawing all read this list.
import { sidePoint } from './castle-layout.ts';
import type { Side } from './game-constants.ts';
import { HILL, STREAM } from './terrain-sides.ts';
import { GOLD_PER_NIGHT } from './wave-table.ts';

export type PlotId = 'tower' | 'spores' | 'flood' | 'poison' | 'battery' | 'drum' | 'rockfall' | 'webs';
type Point = readonly [x: number, z: number];

export interface PlotDef {
  id: PlotId;
  side: Side;
  name: string;
  /** What scouts find by day. */
  trace: string;
  /** What comes of it once the gang is done. */
  harm: string;
  /** What is still left to do then. */
  after: string;
  /** The special kind that does the work, and what it leaves standing; null when the harm is done at one blow. */
  crew: string;
  work: string | null;
  trap: { name: string; desc: string };
  /** Where the work is done, where a squad lies in wait, and where the harm lands. */
  mark: Point;
  ambush: Point;
  goal: Point;
}

export const PLOTS: ReadonlyArray<PlotDef> = [
  { id: 'tower', side: 0, name: 'Tháp công thành', crew: 'm_foreman', work: 'm_siegetower', mark: sidePoint(0, 0, 27), ambush: sidePoint(0, -10, 22), goal: sidePoint(0, 12, 2.2),
    trace: 'Cây bị đốn trụi, có giàn gỗ dựng dở và một bãi phân rất to.',
    harm: 'Tháp gỗ áp vào tường Bắc, đổ từng tốp quái vào sân, cả bầy trèo theo sau.', after: 'Đập đổ tháp thì quái hết đường trèo.',
    trap: { name: 'Tẩm dầu cánh rừng', desc: 'Rừng cháy 30 giây: thiêu toán thợ và mọi con đi qua.' } },
  { id: 'spores', side: 0, name: 'Ổ nấm độc', crew: 'm_lampspore', work: 'm_sporenest', mark: sidePoint(0, 13, 22), ambush: sidePoint(0, 4, 19), goal: sidePoint(0, 0, 0),
    trace: 'Nấm phát sáng mọc quanh gốc cây, ngửi như tất ba tuần chưa giặt.',
    harm: 'Khói độc phủ mặt Bắc: quân ở tường mất máu và yếu đi 40%, nhà phía Bắc mục dần.', after: 'Phá ổ nấm thì khói tan.',
    trap: { name: 'Tẩm dầu cánh rừng', desc: 'Rừng cháy 30 giây: thiêu toán thợ lẫn đám nấm vừa gieo, và mọi con đi qua.' } },
  { id: 'flood', side: 1, name: 'Đắp đập xả lũ', crew: 'm_spikecrab', work: null, mark: sidePoint(1, -20, STREAM.out), ambush: sidePoint(1, -12, 21), goal: sidePoint(1, 0, 0),
    trace: 'Suối cạn trơ đáy, cá nằm giãy, thượng nguồn có đập gỗ.',
    harm: 'Lũ cuốn bay cổng Đông và cả nhà ở gần đó, rồi để lại một bầy cua trong sân.', after: 'Lũ đã qua thì chỉ còn cách dồn quân bịt cổng.',
    trap: { name: 'Cưa sẵn chân đập', desc: 'Đập và cầu sập lên đầu chúng. Sau đó quái phải lội suối, đi chậm một nửa.' } },
  { id: 'poison', side: 1, name: 'Vạc độc đầu nguồn', crew: 'm_hexer', work: 'm_cauldron', mark: sidePoint(1, 16, 31), ambush: sidePoint(1, 8, 22), goal: sidePoint(1, 0, 0),
    trace: 'Nước suối ngả tím. Con trâu uống xong đi giật lùi.',
    harm: 'Giếng nhiễm độc: quân ở mọi mặt mất máu dần, yếu đi 25%, lính chết không được bù.', after: 'Đập vỡ vạc thì nước sạch lại.',
    trap: { name: 'Giật sập bờ suối', desc: 'Bờ và cầu sập, cuốn cả nồi lẫn đầu bếp. Sau đó quái phải lội suối, đi chậm một nửa.' } },
  { id: 'battery', side: 2, name: 'Pháo trên đồi', crew: 'm_gunner', work: 'm_cannon', mark: sidePoint(2, HILL.t, HILL.out), ambush: sidePoint(2, 9, 21), goal: sidePoint(2, 0, -14),
    trace: 'Đỉnh đồi có nền đất mới đắp và đống đạn đá xếp ngay ngắn.',
    harm: 'Cứ 5 giây một quả đạn rơi trúng một nhà, nhà đó mất 40% máu.', after: 'Phá khẩu pháo thì hết bắn.',
    trap: { name: 'Chôn thuốc nổ dưới đồi', desc: 'Nổ tung đỉnh đồi. Ta cắm cờ lên đó: quân mặt Nam bắn xa và đau hơn 25% cả đêm.' } },
  { id: 'drum', side: 2, name: 'Trống trận', crew: 'm_drummer', work: 'm_wardrum', mark: sidePoint(2, HILL.t, HILL.out), ambush: sidePoint(2, 9, 21), goal: sidePoint(2, 0, 0),
    trace: 'Đỉnh đồi có cái trống to bằng nhà, bọc da của con gì đó còn mặc quần.',
    harm: 'Trống giục cả bầy, ở mọi mặt: chạy nhanh hơn 40% và đánh nhanh hơn 80%.', after: 'Đập thủng trống thì chúng nguội ngay.',
    trap: { name: 'Chôn thuốc nổ dưới đồi', desc: 'Nổ tung đỉnh đồi. Ta cắm cờ lên đó: quân mặt Nam bắn xa và đau hơn 25% cả đêm.' } },
  { id: 'rockfall', side: 3, name: 'Đá lở', crew: 'm_rockgiant', work: null, mark: sidePoint(3, 0, 27), ambush: sidePoint(3, 3, 12), goal: sidePoint(3, 0, 0),
    trace: 'Vách hẻm nứt toác, có nêm gỗ và dây kéo buộc sẵn.',
    harm: 'Đá tảng phá thủng tường Tây hai bên cổng và đè bẹp nhà ở gần đó.', after: 'Tường thủng thì chỉ còn cách dồn quân bịt lỗ.',
    trap: { name: 'Tháo nêm trước', desc: 'Đá lăn đúng lúc bạn giật dây, đè cả đám trong hẻm. Sau đó lối đi ngổn ngang, quái chậm một nửa.' } },
  { id: 'webs', side: 3, name: 'Tổ nhện', crew: 'm_broodspider', work: 'm_webnest', mark: sidePoint(3, 0, 22), ambush: sidePoint(3, 3, 12), goal: sidePoint(3, 0, 0),
    trace: 'Tơ giăng kín hẻm, kén treo lủng lẳng, một cái kén đang ngáy.',
    harm: 'Cứ 8 giây tổ nở thêm một lứa nhện to, bò thẳng qua tường cắn quân bắn xa.', after: 'Đốt được tổ thì hết nở.',
    trap: { name: 'Tháo nêm vách đá', desc: 'Đá lăn xuống đè bẹp cả đám đang giăng tơ. Sau đó lối đi ngổn ngang, quái chậm một nửa.' } },
];
const byId = new Map(PLOTS.map(p => [p.id, p]));
export const plotDef = (id: PlotId): PlotDef => byId.get(id)!;

/**
 * trace: seen by day, the gang is still to come. work: the gang is out and at it. foiled: nothing comes of it.
 * done: the harm is here. broken: what they built has been torn down again.
 */
export type PlotStage = 'trace' | 'work' | 'foiled' | 'done' | 'broken';
export interface PlotView {
  /** Null until scouts have been there or the gang shows itself. */
  id: PlotId | null;
  side: Side;
  stage: PlotStage;
  /** How far the gang has come, 0 to 1. */
  progress: number;
  /** A trap is laid and not yet sprung. */
  trap: boolean;
  /** The house whose squad lies in wait, or -1. */
  ambush: number;
  /** How far a hero has come in tearing it up by day, 0 to 1. */
  hero: number;
  /** How many of the gang are at work on the spot, and how many are alive. */
  there: number;
  left: number;
}

export const FIRST_PLOT_NIGHT = 2;
/** Seconds a hero stands there by day. It costs the day's one trip. */
export const FOIL_SECONDS = 3;
export const PLOT_RADIUS = 4;
/** Where the strange tracks are seen while nobody knows what they mean. */
export const TRACES: ReadonlyArray<Point> = [sidePoint(0, 6, 25), sidePoint(1, 0, 23), sidePoint(2, HILL.t, HILL.out), sidePoint(3, 0, 25)];
/** The spot of a plot as far as the players know it; a hero stands there to tear it up. */
export const plotSpot = (v: Pick<PlotView, 'id' | 'side'>): Point => (v.id ? plotDef(v.id).mark : TRACES[v.side]);

/** Seconds a whole gang needs. */
export const workSeconds = (night: number): number => 45 - 1.5 * Math.max(0, night - 2);
export const gangSize = (night: number, players: number): number => Math.round((3 + (night - 2) * 0.5) * (0.5 + 0.5 * Math.max(1, players)));

const earned = (night: number): number => GOLD_PER_NIGHT[Math.max(0, Math.min(GOLD_PER_NIGHT.length, night - 1) - 1)] ?? 0;
const share = (night: number, players: number, part: number): number => Math.round((earned(night) * part * (0.5 + 0.5 * Math.max(1, players))) / 5) * 5;
/** One player pays, the whole castle is helped. */
export const trapCost = (night: number, players: number): number => share(night, players, 0.14);
/** What every player gets when the gang falls before it is done. */
export const plotBounty = (night: number): number => Math.round((earned(night) * 0.08) / 5) * 5;
