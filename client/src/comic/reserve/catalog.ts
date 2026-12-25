// Standalone art library. Import individual makers when promoting a design into the live roster.
import type { Figure } from '../figure.ts';
import { crab, drake, mimic, moth, spore, type Tier } from './beasts.ts';
import { fighter, reaper, type House } from './champions.ts';

export interface ReserveModel {
  id: string;
  name: string;
  kind: 'monster' | 'soldier' | 'hero' | 'boss';
  family: House | 'spore' | 'crab' | 'moth' | 'drake' | 'mimic' | 'abyss';
  tier: Tier;
  make: () => Figure;
}

const tiers = [1, 2, 3, 4, 5] as const;
function line(family: ReserveModel['family'], sculpt: (tier: Tier) => Figure, names: [string, string, string, string, string]): ReserveModel[] {
  return tiers.map(tier => ({
    family, id: 'reserve_' + family + '_' + tier, tier, kind: tier === 5 ? 'boss' : 'monster',
    name: names[tier - 1], make: () => sculpt(tier),
  }));
}

function recruit(family: House, tier: Tier, id: string, name: string, outfit: Parameters<typeof fighter>[3], hero = false): ReserveModel {
  return { family, tier, id: 'reserve_' + id, name, kind: hero ? 'hero' : 'soldier', make: () => fighter(family, tier, hero, outfit) };
}

const orc = 0x85ab50, elf = 0xf5cca2, steel = 0xbacbe2, wine = 0x9b2144, sky = 0x63dfff, amber = 0xffb32b;

export const RESERVE: readonly ReserveModel[] = [
  ...line('spore', spore, ['Nấm Nút', 'Nấm Đấm', 'Nấm Ba Mũ', 'Nấm Đèn Độc', 'Chúa Rừng Bào Tử']),
  ...line('crab', crab, ['Cua Bùn', 'Cua Kìm Sắt', 'Cua Thạch Anh', 'Cua Gai Biển', 'Hải Vương Giáp Ngọc']),
  ...line('moth', moth, ['Ngài Than', 'Ngài Cánh Kép', 'Ngài Sáu Mắt', 'Ngài Sương Đêm', 'Nữ Hoàng Nguyệt Thực']),
  ...line('drake', drake, ['Rồng Đất Con', 'Rồng Gai', 'Rồng Giáp Đỏ', 'Rồng Cánh Lửa', 'Bạo Long Hỏa Ngục']),
  ...line('mimic', mimic, ['Hòm Đói', 'Rương Nanh', 'Rương Xích', 'Rương Sừng Quỷ', 'Vua Kho Báu Bị Nguyền']),
  { id: 'reserve_reaper', family: 'abyss', name: 'Đế Vương Vực Thẳm', tier: 5, kind: 'boss', make: reaper },

  recruit('holy', 1, 'road_warden', 'Lính Gác Đường',
    { body: 'tunic', cloth: 0x657cb9, trim: 0xf0dbb5, head: 'bare', hair: 0xab6534, right: 'mace' }),
  recruit('holy', 2, 'pikewall', 'Giáo Binh Khiên Dài',
    { body: 'mail', cloth: 0x3457a1, trim: 0x456bbe, head: 'kettle', right: 'spear', left: 'tower', metal: steel }),
  recruit('holy', 3, 'vicar', 'Giám Quân',
    { body: 'robe', cloth: 0xf4eed5, trim: wine, head: 'mitre', beard: 0xfff9ce, right: 'staffSun', left: 'kite', shoulders: 'big', back: 'cape', glow: amber }),
  recruit('holy', 4, 'dawn_rider', 'Kỵ Sĩ Bình Minh',
    { body: 'plate', cloth: 0x4268b3, trim: 0x1a4889, head: 'winged', metal: 0xffdf97, shoulders: 'big', relic: 'maul', left: 'kite', mount: 'horse', back: 'cape', glow: amber }),

  recruit('ivory', 1, 'scribe', 'Thư Lại',
    { body: 'tunic', cloth: 0x9377ba, trim: 0xe4d1ff, head: 'hood', left: 'book' }),
  recruit('ivory', 2, 'cinder', 'Thợ Lửa',
    { body: 'robe', cloth: 0xab3241, trim: 0xff9635, head: 'bare', hair: 0xeb7b41, right: 'staffFire', left: 'bottle', glow: amber }),
  recruit('ivory', 3, 'tide', 'Thuật Sĩ Thủy Triều',
    { body: 'gown', cloth: 0x14778d, trim: 0x453195, head: 'circlet', hair: 0xbceaff, shoulders: 'small', relic: 'prism', left: 'orb', glow: sky }),
  recruit('ivory', 4, 'nightwatch', 'Vệ Binh Tinh Tú',
    { body: 'plate', cloth: 0x533bb5, trim: 0x5936af, head: 'greathelm', shoulders: 'big', metal: 0x7584c9, right: 'greatsword', left: 'book', mantle: 'codex', back: 'cape', glow: sky }),

  recruit('fury', 1, 'pit_fist', 'Đấu Sĩ Hầm Mỏ',
    { body: 'bare', cloth: 0x6f4332, trim: 0xde6739, skin: orc, head: 'bare', hair: 0x4c3233, right: 'fists', left: 'fists' }),
  recruit('fury', 2, 'drummer', 'Lính Trống',
    { body: 'tunic', cloth: 0x884432, trim: 0xe6a046, skin: orc, head: 'mohawk', hair: 0xffb937, left: 'drum', right: 'mace' }),
  recruit('fury', 3, 'tusk', 'Đao Thủ Nanh Trắng',
    { body: 'mail', cloth: 0x653131, trim: 0xbe3432, metal: 0x6c6570, skin: orc, head: 'horned', bulk: 1.22, shoulders: 'fur', left: 'round', relic: 'cleaver' }),
  recruit('fury', 4, 'blood_hunt', 'Kỵ Binh Huyết Lang',
    { body: 'bare', cloth: 0x4e3043, trim: 0xdf3923, metal: 0x634e56, skin: orc, head: 'mask', bulk: 1.19, shoulders: 'spikes', right: 'axe', left: 'axe', mount: 'wolf', back: 'totem', glow: amber }),

  recruit('wild', 1, 'trapper', 'Thợ Bẫy',
    { body: 'tunic', cloth: 0x779951, trim: 0x70502a, head: 'bare', hair: 0xe3ab54, skin: elf, right: 'javelin' }),
  recruit('wild', 2, 'thornbow', 'Nỏ Gai',
    { body: 'tunic', cloth: 0x338669, trim: 0x8cb752, head: 'hood', skin: elf, left: 'crossbow', back: 'quiver' }),
  recruit('wild', 3, 'beekeeper', 'Người Gọi Ong',
    { body: 'robe', cloth: 0xc28823, trim: 0x446139, head: 'wizard', skin: elf, shoulders: 'leaves', right: 'staffRoot', left: 'bottle', eyes: amber, glow: amber }),
  recruit('wild', 4, 'lotus', 'Thương Thủ Liên Hoa',
    { body: 'mail', cloth: 0x34966b, trim: 0xac3261, head: 'circlet', hair: 0xf79099, skin: elf, shoulders: 'leaves', right: 'spear', left: 'round', mantle: 'reeds', glow: 0xffccdf }),

  recruit('holy', 4, 'aldren', 'Aldren · Người Giữ Cờ',
    { body: 'plate', cloth: 0xe1e7ff, trim: 0x234dad, metal: steel, head: 'plumed', shoulders: 'big', bulk: 1.18, right: 'sword', left: 'tower', back: 'cape', mantle: 'standards', glow: 0xffec8a }, true),
  recruit('holy', 5, 'solenne', 'Solenne · Búa Thái Dương',
    { body: 'plate', cloth: 0xffe2b1, trim: wine, metal: 0xf5bd58, head: 'winged', shoulders: 'big', bulk: 1.22, relic: 'maul', left: 'kite', back: 'cape', mantle: 'pinions', glow: 0xffeb7b }, true),
  recruit('ivory', 4, 'iseri', 'Iseri · Sao Băng',
    { body: 'gown', cloth: 0x287bba, trim: 0x3d3483, head: 'circlet', hair: 0xc6f6ff, relic: 'prism', left: 'book', shoulders: 'big', back: 'cape', mantle: 'comet', glow: sky }, true),
  recruit('ivory', 5, 'vael', 'Vael · Chúa Thiên Cầu',
    { body: 'robe', cloth: 0x301e66, trim: 0x9942b2, head: 'wizard', beard: 0xfbe5ff, metal: 0xebaf46, shoulders: 'big', bulk: 1.15, relic: 'eclipse', left: 'orb', back: 'cape', mantle: 'orbit', glow: 0xff8df7 }, true),
  recruit('fury', 4, 'gorran', 'Gorran · Nanh Sắt',
    { body: 'bare', cloth: 0x5b3420, trim: 0xc32922, head: 'mohawk', hair: 0xe7522a, skin: orc, shoulders: 'fur', bulk: 1.43, relic: 'cleaver', left: 'claws', back: 'totem', mantle: 'fang', glow: amber }, true),
  recruit('fury', 5, 'kravos', 'Kravos · Lò Lửa Sống',
    { body: 'plate', cloth: 0x74301b, trim: 0xc33222, metal: 0x514354, head: 'horned', beard: 0x401c20, skin: orc, shoulders: 'spikes', bulk: 1.47, relic: 'forge', left: 'greataxe', mantle: 'flame', glow: 0xff9525 }, true),
  recruit('wild', 4, 'liora', 'Liora · Kiếm Đào',
    { body: 'tunic', cloth: 0x327860, trim: 0xcb3963, head: 'antlers', hair: 0xffde9b, skin: elf, shoulders: 'leaves', relic: 'petal', left: 'orb', back: 'cape', mantle: 'lotus', glow: 0xffb0dd }, true),
  recruit('wild', 5, 'theron', 'Theron · Sừng Ngọc',
    { body: 'mail', cloth: 0x146855, trim: 0x21523d, head: 'crown', hair: 0xf1efc6, metal: 0xe8b65c, skin: elf, shoulders: 'leaves', right: 'staffRoot', left: 'kite', mount: 'wolf', mantle: 'antler', glow: 0x70ffc5 }, true),
];
