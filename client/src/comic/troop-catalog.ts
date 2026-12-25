// Which model each fighter uses. A kind without an entry of its own falls back to a
// recipe for its general shape in its own colour, so new units always have a body.
import { Color, TorusGeometry } from 'three';
import type { BufferGeometry } from 'three';
import type { ActorDef, ActorShape } from '../../../shared/actor-types.ts';
import { shade } from '../creatures/creature-kit.ts';
import { dressSpecialist, makeRankGear } from './rank-details.ts';
import { Figure, STILL } from './figure.ts';
import { holyCommander } from './holy-commander.ts';
import { finishHero } from './hero-details.ts';
import { bomber, demon, firebat, gargoyle, ghoul, wraith, zombie } from './horde-models.ts';
import { horse, wolf } from './mounts.ts';
import { crab, drake, mimic, moth, spore } from './reserve/beasts.ts';
import { reaper } from './reserve/champions.ts';
import { bone, egg } from './sculpt.ts';
import { broodEgg } from './horde-props.ts';
import { PLOT_MODELS } from './plot-models.ts';
import { flytrap, totem, warEngine } from './summon-models.ts';
import { banshee, batteringRam, bloater, burrower, headless, ladderBearer, leaper, pallbearer, phylactery, siegeLadder, spider, spitter, stoneThrower, twin } from './war-models.ts';
import { trooper, type Recipe } from './trooper.ts';

type Maker = ((color: number) => Figure) & { recipe?: Recipe };
const of = (recipe: Recipe): Maker => Object.assign(() => trooper(recipe), { recipe });
/** Soot and grave dust over every member of the horde; whatever glows keeps its light. */
function grim(make: Maker): Maker {
  return def => {
    const fig = make(def);
    for (const p of fig.parts) {
      if (p.glow > 0) continue;
      const grey = p.color.r * 0.3 + p.color.g * 0.59 + p.color.b * 0.11;
      p.color.setRGB((p.color.r * 0.8 + grey * 0.2) * 0.76, (p.color.g * 0.8 + grey * 0.2) * 0.66, (p.color.b * 0.8 + grey * 0.2) * 0.8);
    }
    return fig;
  };
}
const riding = (mount: (fig: Figure) => number, recipe: Recipe): Maker => Object.assign(() => {
  const fig = new Figure();
  return trooper({ ...recipe, seat: mount(fig) }, fig);
}, { recipe });

/** A masked runner under a sack bigger than itself. */
const THIEF: Recipe = { house: 'm', body: 'tunic', cloth: 0x4a3a66, trim: 0xd8a83a, skin: 0xb8a088, head: 'hood', eyes: 0xffe04a, legs: 0x2c2438, right: 'sword', left: 'none', metal: 0xc8d0dc };
function thief(): Figure {
  const fig = trooper(THIEF);
  fig.add(egg(0.42, 0.46, 0.38, 9, 5).translate(0.06, 1.36, -0.5), 0xc08a4a);
  fig.add(egg(0.15, 0.1, 0.13, 7, 3).translate(0.02, 1.84, -0.42), 0x9a6a34);
  fig.add(bone([0.02, 1.8, -0.4], [-0.3, 1.32, 0.2], 0.05, 0.05, 5), 0x7a4a24);
  fig.add(egg(0.2, 0.2, 0.04, 8, 3).translate(0.08, 1.36, -0.88), 0xffcf3a, undefined, 0.6);
  return fig;
}

const NAVY = 0x2f4fa8, CREAM = 0xf4ecd8, GOLD = 0xe6b93f, STEEL = 0xc4cddb, BROWN = 0x6b4530, ORC = 0x86a94e, ELF = 0xf3cfa8;

/** Heroes are built like their troops, only grander, and stand on a ring of light. */
const hero = (r: Recipe, ring: number): Maker => () => {
  const fig = trooper({ ...r, hero: true });
  const torus = new TorusGeometry(0.72, 0.045, 5, 24).rotateX(Math.PI / 2).translate(0, 0.05, 0);
  fig.parts.push({ geo: torus, color: new Color(ring), glow: 1.4, rig: [0, 0, 0, 0], bone: 0, keepDetail: true });
  return fig;
};

const MODELS: Record<string, Maker> = {
  holy_hero: holyCommander,
  ivory_hero: hero({ house: 'ivory', body: 'robe', cloth: 0x6f45c9, trim: 0x2c2166, metal: 0xe6b93f, head: 'crown', beard: 0xeeeaff, eyes: 0xaaf4ff, bulk: 1.16, shoulders: 'big', right: 'staffFrost', left: 'orb', back: 'cape', glow: 0xd4a8ff }, 0xb388ff),
  fury_hero: hero({ house: 'fury', body: 'bare', cloth: BROWN, trim: 0xd83a22, metal: 0x9aa0ac, skin: 0x7da046, head: 'horned', beard: 0x2b2028, eyes: 0xffb03a, shoulders: 'fur', right: 'greataxe', left: 'axe', back: 'totem', bulk: 1.44 }, 0xff6a30),
  wild_hero: hero({ house: 'wild', body: 'tunic', cloth: 0x2f8a56, trim: 0x114332, bulk: 1.12, skin: ELF, head: 'antlers', hair: 0xf0dc8a, eyes: 0x8affb0, shoulders: 'leaves', left: 'longbow', back: 'cape', glow: 0x7dffa8 }, 0x3df08a),
  // Holy: white and gold over polished steel.
  holy_guard: of({ house: 'holy', body: 'mail', cloth: NAVY, trim: NAVY, metal: STEEL, head: 'kettle', shoulders: 'small', right: 'sword', left: 'kite' }),
  holy_knight: riding(fig => horse(fig, 0xe9e2d4, NAVY), { house: 'holy', body: 'plate', cloth: STEEL, trim: NAVY, metal: STEEL, head: 'plumed', shoulders: 'small', right: 'lance', left: 'kite' }),
  holy_paladin: of({ house: 'holy', body: 'plate', cloth: CREAM, trim: 0xb8323a, metal: 0xd9dfea, head: 'plumed', shoulders: 'big', right: 'greatsword', back: 'cape', bulk: 1.12, glow: 0xffedae }),
  holy_crossbow: of({ house: 'holy', body: 'tunic', cloth: 0x3f63b8, trim: GOLD, head: 'kettle', legs: 0x51453a, right: 'none', left: 'crossbow', back: 'pack' }),
  holy_priest: of({ house: 'holy', body: 'robe', cloth: 0xfaf5e8, trim: GOLD, head: 'mitre', beard: 0xe9e6df, right: 'cross', left: 'book', glow: 0xfff0a8 }),
  holy_exorcist: of({ house: 'holy', body: 'robe', cloth: 0x4a3c78, trim: 0xe9e0f8, head: 'hood', eyes: 0xd9b8ff, right: 'mace', left: 'book', glow: 0xd9b8ff }),
  holy_lightmage: of({ house: 'holy', body: 'robe', cloth: 0xf6cf4e, trim: CREAM, head: 'wizard', beard: 0xf5efe0, right: 'staffSun', left: 'none', glow: 0xfff0a0 }),
  // Ivory tower: one strong colour per school of magic.
  ivory_fire: of({ house: 'ivory', body: 'robe', cloth: 0xd43c22, trim: 0xffa52e, head: 'wizard', beard: 0xf06a2a, right: 'staffFire', left: 'none', glow: 0xff8a2a }),
  ivory_frost: of({ house: 'ivory', body: 'robe', cloth: 0x3f9be0, trim: 0xdff4ff, head: 'hood', right: 'staffFrost', left: 'none', eyes: 0xaef0ff, glow: 0x9fe8ff }),
  ivory_storm: of({ house: 'ivory', body: 'robe', cloth: 0x2f3f8f, trim: 0xffdf4a, head: 'wizard', right: 'staffStorm', left: 'none', beard: 0xf0ecdf, glow: 0xfff06a }),
  ivory_hexer: of({ house: 'ivory', body: 'gown', cloth: 0x6a35a0, trim: 0x2b1a44, head: 'wizard', hair: 0x2b1a44, right: 'staffVoid', left: 'book', eyes: 0xe08aff, glow: 0xd86aff }),
  ivory_summoner: of({ house: 'ivory', body: 'robe', cloth: 0x8a5a34, trim: 0x46a06a, head: 'hood', beard: 0x7a4e2a, right: 'staffRoot', left: 'orb', glow: 0x7dffb0 }),
  ivory_void: of({ house: 'ivory', body: 'robe', cloth: 0x2a1f6e, trim: 0x6a5cff, head: 'hood', right: 'staffVoid', left: 'orb', eyes: 0xb0a0ff, glow: 0x8a7bff, shoulders: 'spikes' }),
  ivory_spellblade: of({ house: 'ivory', body: 'plate', cloth: 0x3f6fd8, trim: 0x274a9e, metal: 0xaebdd8, head: 'circlet', hair: 0xdfe8ff, shoulders: 'small', right: 'greatsword', back: 'cape', glow: 0x7fc4ff }),
  ivory_golem: of({ house: 'ivory', body: 'stone', cloth: 0x9298a6, trim: 0x6d7383, head: 'golem', eyes: 0x7fe0ff, glow: 0x7fe0ff, bulk: 1.45, right: 'fists', left: 'fists' }),
  ivory_elemental: of({ house: 'ivory', body: 'stone', cloth: 0x8a6238, trim: 0x5a9a3c, head: 'golem', eyes: 0xffd24a, glow: 0xffb84a, bulk: 1.5, right: 'fists', left: 'fists' }),
  // Fury: green skin, bone, fur and red cloth.
  fury_berserker: of({ house: 'fury', body: 'bare', cloth: BROWN, trim: 0xc23a26, skin: ORC, head: 'mohawk', hair: 0xe04a26, shoulders: 'fur', right: 'axe', left: 'axe', bulk: 1.12 }),
  fury_headsman: of({ house: 'fury', body: 'bare', cloth: BROWN, trim: 0x8a2420, skin: ORC, head: 'executioner', shoulders: 'spikes', metal: 0x8d93a0, right: 'greataxe', bulk: 1.4 }),
  fury_wolfrider: riding(fig => wolf(fig, 0x7f7468), { house: 'fury', body: 'bare', cloth: BROWN, trim: 0xc23a26, skin: ORC, head: 'horned', shoulders: 'fur', right: 'spear', left: 'none' }),
  fury_bonewall: of({ house: 'fury', body: 'mail', cloth: BROWN, trim: 0xb03a28, metal: 0x857a70, skin: ORC, head: 'horned', shoulders: 'spikes', right: 'mace', left: 'round', bulk: 1.15 }),
  fury_javelin: of({ house: 'fury', body: 'tunic', cloth: 0xa35a34, trim: 0xf0d8a8, skin: ORC, head: 'mohawk', hair: 0x2b2028, right: 'javelin', back: 'quiver' }),
  fury_shaman: of({ house: 'fury', body: 'robe', cloth: 0xc9582a, trim: 0xf2d08a, skin: ORC, head: 'mask', eyes: 0xffc23a, right: 'staffSkull', left: 'drum', glow: 0xffa52e, shoulders: 'fur' }),
  fury_witchdoctor: of({ house: 'fury', body: 'gown', cloth: 0x4f7a34, trim: 0x8e4ab0, skin: ORC, head: 'mask', eyes: 0x9aff4a, right: 'staffSkull', left: 'bottle', glow: 0x9aff4a }),
  // Wild: leaf green, bark and antlers.
  wild_archer: of({ house: 'wild', body: 'tunic', cloth: 0x4fa85a, trim: 0x2f6b3a, skin: ELF, head: 'hood', legs: 0x6b4a32, left: 'bow', back: 'quiver' }),
  wild_sniper: of({ house: 'wild', body: 'tunic', cloth: 0x2c5a3a, trim: 0x1f3f2c, skin: ELF, head: 'hood', eyes: 0xa8ffb0, legs: 0x3a3228, left: 'longbow', back: 'cape', glow: 0xa8ff9a }),
  wild_blade: of({ house: 'wild', body: 'tunic', cloth: 0x8cc24a, trim: 0xf0e08a, skin: ELF, head: 'bare', hair: 0xf0dc8a, shoulders: 'leaves', right: 'glaive', legs: 0x4f6b34 }),
  wild_bear: of({ house: 'wild', body: 'stone', cloth: 0x7a5238, trim: 0xb98a5a, head: 'bear', shoulders: 'leaves', right: 'claws', left: 'claws', bulk: 1.4 }),
  wild_rootdruid: of({ house: 'wild', body: 'robe', cloth: 0x7a5a38, trim: 0x5f9a44, skin: ELF, head: 'antlers', beard: 0x8a6a48, right: 'staffRoot', shoulders: 'leaves', glow: 0xb0ff5a }),
  wild_nymph: of({ house: 'wild', body: 'gown', cloth: 0x5fcfd8, trim: 0xe4fff8, skin: 0xcdeee6, head: 'circlet', hair: 0x3f9fb8, right: 'staffFrost', left: 'orb', glow: 0x8affea }),
  wild_windmage: of({ house: 'wild', body: 'robe', cloth: 0xc9d8e4, trim: 0x5a86a8, skin: ELF, head: 'bare', hair: 0xf6f8ff, right: 'staffWind', back: 'cape', glow: 0xe4ffff }),
  // Recruits of the first tier: plain cloth and simple gear, so later jobs look earned.
  holy_militia: of({ house: 'holy', body: 'tunic', cloth: 0x6f8fc8, trim: 0xe9e0c8, head: 'bare', hair: 0x7a4e2a, legs: 0x6b5a48, right: 'spear', left: 'round' }),
  holy_hunter: of({ house: 'holy', body: 'tunic', cloth: 0x8a9cb8, trim: 0x6b4a32, head: 'hood', legs: 0x6b5a48, left: 'bow', back: 'quiver' }),
  holy_apprentice: of({ house: 'holy', body: 'robe', cloth: 0xe4dcc8, trim: 0x8aa4d8, head: 'bare', hair: 0xb88a4a, right: 'mace', left: 'book' }),
  holy_lightbow: of({ house: 'holy', body: 'mail', cloth: CREAM, trim: GOLD, metal: 0xe8d9a0, head: 'circlet', hair: 0xf0dc8a, left: 'longbow', back: 'quiver', glow: 0xfff0a0 }),
  holy_guardian_spirit: of({ house: 'holy', body: 'plate', cloth: 0xfff6d8, trim: 0xffe9a0, metal: 0xfff3c8, skin: 0xfff3c8, head: 'winged', shoulders: 'big', right: 'greatsword', left: 'kite', glow: 0xfff0a0, eyes: 0xffd84a }),
  ivory_militia: of({ house: 'ivory', body: 'tunic', cloth: 0x8a7ac0, trim: 0xe0d8f4, head: 'kettle', metal: 0xa8b0c4, legs: 0x4a4460, right: 'sword', left: 'round' }),
  ivory_apprentice: of({ house: 'ivory', body: 'robe', cloth: 0x7f8fd0, trim: 0xdfe4ff, head: 'bare', hair: 0x4a3a32, right: 'staffFrost', left: 'none', glow: 0xbfe0ff }),
  fury_militia: of({ house: 'fury', body: 'bare', cloth: BROWN, trim: 0xb0713a, skin: ORC, head: 'bare', hair: 0x2b2028, right: 'axe', left: 'round' }),
  fury_hunter: of({ house: 'fury', body: 'bare', cloth: BROWN, trim: 0xc99a5a, skin: ORC, head: 'hood', right: 'javelin', back: 'quiver' }),
  fury_apprentice: of({ house: 'fury', body: 'robe', cloth: 0x9a6a44, trim: 0xe0c08a, skin: ORC, head: 'mask', right: 'staffRoot', left: 'none', glow: 0xffc23a }),
  fury_fireaxe: of({ house: 'fury', body: 'bare', cloth: 0x7a2a1c, trim: 0xff8a2a, skin: ORC, head: 'mohawk', hair: 0xff8a2a, shoulders: 'spikes', right: 'axe', left: 'axe', eyes: 0xffc23a, bulk: 1.1 }),
  fury_ancestor: of({ house: 'fury', body: 'bare', cloth: 0x4f8f9a, trim: 0x8fe6e0, skin: 0x8fd8d0, head: 'horned', metal: 0xa8e8e4, shoulders: 'fur', right: 'greataxe', eyes: 0xe8ffff, bulk: 1.25, glow: 0x8fe6e0 }),
  wild_militia: of({ house: 'wild', body: 'tunic', cloth: 0xa3b86a, trim: 0x6b5a34, skin: ELF, head: 'bare', hair: 0xb07a3a, legs: 0x5a4a34, right: 'spear', left: 'none' }),
  wild_hunter: of({ house: 'wild', body: 'tunic', cloth: 0x8f9a5a, trim: 0x5a4a34, skin: ELF, head: 'hood', legs: 0x5a4a34, left: 'bow', back: 'quiver' }),
  wild_apprentice: of({ house: 'wild', body: 'robe', cloth: 0x9aa864, trim: 0x5f7a34, skin: ELF, head: 'bare', hair: 0x6a4a2a, right: 'staffRoot', glow: 0xb0ff5a }),
  // Things called to the field by a skill.
  ivory_stonegod: of({ house: 'ivory', body: 'stone', cloth: 0xa39a86, trim: 0x6f6a5a, head: 'golem', eyes: 0xffd24a, glow: 0xffd24a, bulk: 1.6, shoulders: 'big', metal: 0xd8b45a, right: 'fists', left: 'fists' }),
  ivory_lavafiend: of({ house: 'ivory', body: 'stone', cloth: 0x5a2a24, trim: 0xff7a1c, head: 'golem', eyes: 0xffe04a, glow: 0xff7a1c, bulk: 1.45, shoulders: 'spikes', metal: 0x3a1c1c, right: 'fists', left: 'fists' }),
  ivory_icegolem: of({ house: 'ivory', body: 'stone', cloth: 0xa8dcf4, trim: 0xe6faff, head: 'golem', eyes: 0x2f7fd8, glow: 0x3f9fff, bulk: 1.45, shoulders: 'spikes', metal: 0xe6faff, right: 'fists', left: 'fists' }),
  ivory_stormengine: warEngine,
  ivory_thrall: of({ house: 'ivory', body: 'bones', cloth: 0x4a3a80, trim: 0x8a7bff, head: 'skullHood', eyes: 0xc0a0ff, right: 'sword', left: 'none' }),
  fury_wolf: () => { const fig = new Figure(); wolf(fig, 0x8a8076, false); return fig; },
  fury_alphawolf: () => { const fig = new Figure(); wolf(fig, 0x4a4450, false, true); return fig; },
  fury_totem: totem,
  wild_flytrap: flytrap,
  wild_greatbear: of({ house: 'wild', body: 'stone', cloth: 0x5a4030, trim: 0xe0c08a, head: 'bear', eyes: 0x9aff7a, shoulders: 'fur', right: 'claws', left: 'claws', bulk: 1.65 }),
  // The horde: bone, rust and sick colours, kept duller than the defenders.
  m_skeleton: of({ house: 'm', body: 'bones', cloth: 0x6a4038, trim: 0x7a4a34, metal: 0x8a7468, head: 'skull', right: 'sword', left: 'round' }),
  m_archer: of({ house: 'm', body: 'bones', cloth: 0x4a4a52, trim: 0x5a4a3a, head: 'skullHood', eyes: 0xff4a3a, left: 'bow', back: 'quiver' }),
  m_boneknight: of({ house: 'm', body: 'plate', cloth: 0x4a5262, trim: 0x5a2a3a, metal: 0x707a8c, skin: 0xe4dcc4, head: 'skullHelm', eyes: 0x7fe0ff, shoulders: 'spikes', right: 'greatsword', back: 'cape', bulk: 1.1 }),
  m_shield: of({ house: 'm', body: 'mail', cloth: 0x3f4654, trim: 0x7a2f34, metal: 0x5d6878, skin: 0xe4dcc4, head: 'skullHelm', shoulders: 'small', right: 'spear', left: 'tower', bulk: 1.1 }),
  m_warlock: of({ house: 'm', body: 'robe', cloth: 0x5a2a78, trim: 0x2a1838, head: 'skullHood', eyes: 0xff6af0, right: 'staffVoid', left: 'orb', glow: 0xff5ae0, shoulders: 'spikes', metal: 0x4a4258 }),
  m_necro: of({ house: 'm', body: 'gown', cloth: 0x2c2440, trim: 0x3f7a5a, head: 'skullHood', eyes: 0x6aff9a, right: 'staffSkull', left: 'book', glow: 0x6aff9a }),
  m_firebat: firebat, m_thief: Object.assign(thief, { recipe: THIEF }),
  m_ghoul: ghoul, m_zombie: zombie, m_wraith: wraith, m_bomber: bomber, m_gargoyle: gargoyle, m_demon: () => demon(),
  m_pallbearer: pallbearer, m_headless: headless, m_banshee: banshee, m_imp: () => demon(true), m_leaper: leaper, m_twin: twin, m_bloater: bloater,
  m_spider: spider, m_spitter: spitter, m_burrower: burrower, m_ladder: ladderBearer, m_ladderprop: siegeLadder, m_ram: batteringRam,
  m_stonethrower: stoneThrower, m_phylactery: phylactery, m_egg: broodEgg,
  m_silencer: of({ house: 'm', body: 'gown', cloth: 0x262a38, trim: 0x8a94b0, head: 'hood', skin: 0xaab4c8, eyes: 0xf4f8ff, shoulders: 'spikes', metal: 0x5a647c, right: 'staffVoid', left: 'orb', glow: 0xe4ecff }),
  // The barbarian tribes: furs, bare arms and iron.
  m_raider: of({ house: 'm', body: 'bare', cloth: 0x6b4a32, trim: 0x8a5a34, skin: 0xd8a070, head: 'horned', metal: 0x7a808e, beard: 0xa85a2a, right: 'axe', left: 'round' }),
  m_priest: of({ house: 'm', body: 'robe', cloth: 0xd9a441, trim: 0x8a2a30, skin: 0xd8a070, head: 'mask', eyes: 0xffe04a, shoulders: 'fur', right: 'staffSun', left: 'drum', glow: 0xffe04a }),
  m_netter: of({ house: 'm', body: 'tunic', cloth: 0x8a5a35, trim: 0xe0c89a, skin: 0xd8a070, head: 'mohawk', hair: 0x8a3a1c, right: 'spear', left: 'none', back: 'pack' }),
};

const SHAPES: Partial<Record<ActorShape, Maker>> = {
  archer: c => trooper({ body: 'tunic', cloth: c, trim: shade(c, 0.6), head: 'hood', left: 'bow', back: 'quiver' }),
  mage: c => trooper({ body: 'robe', cloth: c, trim: shade(c, 0.55), head: 'wizard', right: 'staffVoid', glow: shade(c, 1.4) }),
  brute: c => trooper({ body: 'bare', cloth: BROWN, trim: c, head: 'horned', shoulders: 'fur', right: 'greataxe', bulk: 1.4 }),
  rider: c => riding(fig => horse(fig, 0x8a6244, c), { body: 'mail', cloth: c, trim: c, head: 'kettle', right: 'lance' })(c),
  skeleton: MODELS.m_skeleton, boneArcher: MODELS.m_archer, boneKnight: MODELS.m_boneknight, towerShield: MODELS.m_shield,
  ghoul, zombie, wraith, bomber, gargoyle, demon: () => demon(),
};
const SOLDIER: Maker = c => trooper({ body: 'mail', cloth: c, trim: c, head: 'kettle', shoulders: 'small', right: 'sword', left: 'kite' });

for (const id of Object.keys(MODELS)) if (id.startsWith('m_')) MODELS[id] = grim(MODELS[id]);

/** Seen from above, the caps hide the arms: the whole head of a toadstool nods with the blow. */
function nodding(tier: 1 | 3 | 5): Maker {
  return () => {
    const fig = spore(tier), neck = 0.95 + 0.095 * tier;
    for (const p of fig.parts) {
      p.geo.computeBoundingBox();
      if (p.rig === STILL && p.geo.boundingBox!.min.y > neck - 0.3) p.rig = [neck, 0, 0.05, 0.42];
    }
    return fig;
  };
}
/** The backs of a moth's wings are nearly black, which is lost at night; the camera sees mostly those. */
function paleWings(tier: 1 | 4, back: number): Maker {
  return () => {
    const fig = moth(tier);
    for (const p of fig.parts) if (p.rig[3] > 5 && !p.glow && p.color.getHex() === 0x251c37) p.color.setHex(back);
    return fig;
  };
}

/** Beasts of the special strikes and the bosses of the last night keep their full colours, so they stand out from the horde. */
Object.assign(MODELS, {
  m_sporeling: nodding(1), m_spore: nodding(3), m_sporeking: nodding(5),
  m_crab: () => crab(3), m_mothling: paleWings(1, 0xc79ad8), m_moth: paleWings(4, 0x9d8cff), m_mimic: () => mimic(3),
  m_drake: () => drake(1), m_drake2: () => drake(2), m_drake3: () => drake(3), m_drake4: () => drake(4), m_hellwyrm: () => drake(5),
  m_abyssking: reaper, ...PLOT_MODELS,
} satisfies Record<string, Maker>);

export const TROOP_IDS = Object.keys(MODELS);

export function rankGear(def: ActorDef, rank: number): BufferGeometry | undefined {
  return makeRankGear(def, rank, MODELS[def.id]?.recipe);
}

const baked = new Map<string, BufferGeometry>();
/** The fused model of one fighter, built the first time it is needed. */
export function troopGeometry(def: Pick<ActorDef, 'id' | 'shape' | 'color'>): BufferGeometry {
  let geo = baked.get(def.id);
  if (!geo) {
    const fig = (MODELS[def.id] ?? SHAPES[def.shape] ?? SOLDIER)(def.color);
    if (def.id.endsWith('_hero')) finishHero(fig, def.id);
    else dressSpecialist(fig, def.id);
    geo = fig.bake();
    baked.set(def.id, geo);
  }
  return geo;
}
