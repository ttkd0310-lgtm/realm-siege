// Artifacts won in the lairs outside the castle. Every one changes how its hero fights,
// not just a number; a hero owns at most one per lair.
import { m, type TechMod } from './tech-types.ts';

export type RelicId = 'mirror' | 'comet' | 'chalice' | 'crown' | 'thornmail' | 'hourglass' | 'phoenix' | 'fang' | 'bell' | 'horn';
export const RELIC_CHOICES = 3;

export interface RelicDef { id: RelicId; name: string; desc: string; mods: TechMod[] }

export const RELICS: ReadonlyArray<RelicDef> = [
  { id: 'mirror', name: 'Gương song sinh', desc: 'Mọi chiêu của tướng nổ lại sau 1 giây với một nửa sức', mods: [] },
  { id: 'comet', name: 'Giày sao băng', desc: 'Lướt gây nổ ở chỗ đi và chỗ đến, hồi nhanh hơn 1 giây', mods: [] },
  { id: 'chalice', name: 'Chén máu', desc: 'Đòn thường hồi máu bằng 25% sát thương, nhưng máu tối đa giảm 15%', mods: [m('lifesteal', 0.25, 'hero'), m('hp', -0.15, 'hero')] },
  { id: 'crown', name: 'Vương miện chỉ huy', desc: 'Quân đứng gần tướng đánh nhanh hơn 30%', mods: [m('heroAura', 0.3, 'hero')] },
  { id: 'thornmail', name: 'Áo gai rồng', desc: 'Lướt khiến quái quanh đó quay sang đánh tướng 3 giây. Kẻ đánh gần chịu lại 50% sát thương', mods: [m('thorns', 0.5, 'hero')] },
  { id: 'hourglass', name: 'Đồng hồ cát', desc: 'Mỗi quái tướng tự tay hạ làm mọi chiêu hồi nhanh thêm 0,4 giây', mods: [] },
  { id: 'phoenix', name: 'Lông phượng hoàng', desc: 'Mỗi đêm một lần, tướng ngã xuống thì bùng cháy và sống lại với nửa máu', mods: [] },
  { id: 'fang', name: 'Nanh diệt long', desc: 'Đòn thường mạnh hơn 60% lên quái lớn và trùm', mods: [m('giantSlayer', 0.6, 'hero')] },
  { id: 'bell', name: 'Chuông bão', desc: 'Cứ 5 đòn thường lại gọi một tia sét nảy qua 4 con quái', mods: [] },
  { id: 'horn', name: 'Kèn xung trận', desc: 'Tung chiêu thì quân trong 12 m giảm 30% sát thương nhận vào trong 3 giây', mods: [] },
];
const byId = new Map(RELICS.map(r => [r.id, r]));
export const relicDef = (id: RelicId): RelicDef => byId.get(id)!;
export const relicMods = (owned: ReadonlyArray<RelicId>): TechMod[] => owned.flatMap(id => relicDef(id).mods);
