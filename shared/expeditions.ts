// Site order matches the scenery in war-scenery.ts. Both sides use the same map.
import type { Side } from './game-constants.ts';
import type { MatchView } from './protocol.ts';

export const REGIONS = [[-56, -50], [56, -50], [-55, 47], [56, 47]] as const;
// Walk to the open patch in front of the bones instead of underneath them.
export const visitPoint = (i: number): [number, number] => {
  const [x, z] = REGIONS[i];
  return [x, z + (SITES[i].id === 'battlefield' ? 5 : 0)];
};
export const VISIT_RADIUS = 8;
export const VISIT_SECONDS = 2;
export const FARM_HP = 1.25, VILLAGE_DAMAGE = 0.6, GHOST_COUNT = 5;
export const SITES = [
  { id: 'graveyard', name: 'Nghĩa địa', compass: 'Tây Bắc', icon: 'skull', color: 0xb8a5ff, benefit: '5 lính ma giữ cổng' },
  { id: 'village', name: 'Làng cháy', compass: 'Đông Bắc', icon: 'shield', color: 0xff975c, benefit: 'Nhà chịu ít hơn 40% sát thương' },
  { id: 'battlefield', name: 'Chiến trường cũ', compass: 'Tây Nam', icon: 'swords', color: 0xffda70, benefit: 'Miễn phí 1 món chuẩn bị hoặc 1 bẫy' },
  { id: 'farm', name: 'Nông trại', compass: 'Đông Nam', icon: 'element-life', color: 0x8fe893, benefit: 'Quân trong đội thêm 25% máu' },
] as const;
export type Site = (typeof SITES)[number]['id'];
export interface VisitView {
  previous: Site | null;
  site: Site | null;
  destination: Site | null;
  progress: number;
  freePrep: boolean;
  gate: Side | null;
  /** The day went into tearing up the plot before this side instead. */
  plot: Side | null;
}
export const newVisit = (): VisitView => ({ previous: null, site: null, destination: null, progress: 0, freePrep: false, gate: null, plot: null });

export function siteAt(x: number, z: number): Site | null {
  const i = REGIONS.findIndex(([a, b]) => Math.hypot(x - a, z - b) <= VISIT_RADIUS);
  return SITES[i]?.id ?? null;
}

/** What a free measure could still be used for. */
export const unprepared = (v: Pick<MatchView, 'forecast' | 'preps' | 'plots'>): number =>
  v.forecast.hidden + v.forecast.strikes.length - v.preps.length + v.plots.filter(p => p.stage === 'trace' && !p.trap).length;

/** A visit cannot be spent on a benefit which has no use tonight. */
export function unavailable(id: Site, visit: VisitView, unprepared: number): string | null {
  if (visit.plot !== null) return 'Hôm nay đã đi phá âm mưu';
  if (visit.site) return 'Đã ghé một nơi hôm nay';
  if (visit.previous === id) return 'Hôm qua đã ghé';
  if (id === 'battlefield' && unprepared === 0) return 'Không còn món cần chuẩn bị';
  return null;
}
