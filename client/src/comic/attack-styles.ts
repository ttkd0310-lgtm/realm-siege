// How each fighter's common attack looks: the mark a blow leaves in the air, or what is shot and in which colour.
import type { ActorDef } from '../../../shared/actor-types.ts';

export type Blow = 'slash' | 'cleave' | 'thrust' | 'claw' | 'smash' | 'bite';
export type Missile = 'arrow' | 'bolt' | 'javelin' | 'axe' | 'rock' | 'fire' | 'frost' | 'holy' | 'venom' | 'wind' | 'leaf' | 'void' | 'skull' | 'net' | 'harpoon' | 'magic' | 'spark' | 'crescent' | 'orb' | 'greataxe' | 'lance';
export interface AttackStyle {
  blow?: Blow;
  shot?: Missile;
  color: number;
  /** Missiles thrown one after another for a single attack: a breath, a flurry. */
  volley?: number;
  /** The landing shakes the ground. */
  heavy?: boolean;
}

const STEEL = 0xcfe4ff, GOLD = 0xffcf4a, FIRE = 0xff7a26, FROST = 0x7fdcff, STORM = 0x9cb8ff, VENOM = 0xa6e83a, VOID = 0xa86bff, LEAF = 0x7be05a, WIND = 0xc4fff0;
const BLOOD = 0xff4a4a, BONE = 0xf2e2b8, EARTH = 0xe0a860, GHOST = 0x7ff0dc, ARCANE = 0x6fb4ff, HEX = 0xd46bff;
const blow = (kind: Blow, color: number): AttackStyle => ({ blow: kind, color });
const shot = (kind: Missile, color: number, more: Partial<AttackStyle> = {}): AttackStyle => ({ shot: kind, color, ...more });

const STYLES: Record<string, AttackStyle> = {
  // Holy: gold light and clean steel.
  holy_militia: blow('thrust', STEEL), holy_guard: blow('slash', STEEL), holy_knight: blow('thrust', GOLD), holy_paladin: blow('smash', GOLD), holy_hero: blow('cleave', GOLD),
  holy_guardian_spirit: blow('cleave', GOLD), holy_hunter: shot('arrow', GOLD), holy_crossbow: shot('bolt', GOLD), holy_lightbow: shot('arrow', 0xfff0a0),
  holy_apprentice: shot('magic', GOLD), holy_priest: shot('holy', 0xfff0a0), holy_exorcist: shot('holy', 0xffe27a), holy_lightmage: shot('holy', GOLD),
  holy_seraph: shot('holy', GOLD, { volley: 3 }), holy_griffin: blow('claw', GOLD), holy_unicorn: blow('thrust', 0xffd0f4),
  // Ivory: every element its own missile.
  ivory_militia: blow('thrust', STEEL), ivory_spellblade: blow('slash', ARCANE), ivory_golem: blow('smash', ARCANE), ivory_elemental: blow('smash', EARTH), ivory_stonegod: blow('smash', EARTH),
  ivory_lavafiend: blow('smash', FIRE), ivory_icegolem: blow('smash', FROST), ivory_thrall: blow('slash', VOID),
  ivory_apprentice: shot('magic', ARCANE), ivory_fire: shot('fire', FIRE), ivory_frost: shot('frost', FROST), ivory_storm: shot('spark', STORM), ivory_stormengine: shot('spark', STORM),
  ivory_hexer: shot('skull', HEX), ivory_summoner: shot('magic', EARTH), ivory_void: shot('void', VOID), ivory_hero: shot('fire', 0xff9a3a),
  ivory_dragon: shot('fire', FIRE, { volley: 4 }), ivory_frostwyrm: shot('frost', FROST, { volley: 4 }), ivory_phoenix: shot('fire', 0xffb02e, { volley: 3 }), ivory_shadowdragon: shot('void', VOID, { volley: 4 }),
  // Fury: heavy iron, fire and poison.
  fury_militia: blow('thrust', 0xffb27a), fury_berserker: blow('slash', BLOOD), fury_headsman: blow('cleave', BLOOD), fury_wolfrider: blow('slash', FIRE), fury_bonewall: blow('smash', BONE),
  fury_hero: blow('cleave', FIRE), fury_ancestor: blow('cleave', GHOST), fury_wolf: blow('bite', 0xff8a5a), fury_alphawolf: blow('bite', BLOOD), fury_totem: blow('smash', FIRE),
  fury_behemoth: blow('smash', EARTH), fury_hydra: blow('bite', VENOM), fury_hunter: shot('arrow', FIRE), fury_javelin: shot('javelin', FIRE), fury_fireaxe: shot('axe', FIRE),
  fury_apprentice: shot('magic', FIRE), fury_shaman: shot('fire', 0xffb347), fury_witchdoctor: shot('venom', VENOM), fury_cyclops: shot('rock', EARTH, { heavy: true }),
  // Wild: leaves, wind and claws.
  wild_militia: blow('thrust', LEAF), wild_blade: blow('slash', LEAF), wild_bear: blow('claw', 0xffb27a), wild_greatbear: blow('claw', 0xffb27a), wild_treant: blow('smash', LEAF), wild_forestgod: blow('smash', LEAF),
  ally_ent: blow('smash', LEAF), wild_flytrap: blow('bite', LEAF), wild_chimera: blow('bite', FIRE), wild_hunter: shot('arrow', LEAF), wild_archer: shot('arrow', LEAF), wild_sniper: shot('bolt', 0xd8ff7a),
  wild_hero: shot('arrow', 0x9dff7a), wild_apprentice: shot('magic', LEAF), wild_rootdruid: shot('leaf', LEAF), wild_nymph: shot('leaf', 0xff9ad0), wild_windmage: shot('wind', WIND), wild_thunderbird: shot('spark', STORM),
  // The horde: blood red, bone and sick green.
  m_skeleton: blow('slash', BONE), m_boneknight: blow('cleave', 0x7fe0ff), m_shield: blow('thrust', BONE), m_headless: blow('cleave', 0x6affa8), m_ghoul: blow('claw', BLOOD), m_zombie: blow('claw', VENOM),
  m_leaper: blow('claw', BLOOD), m_pallbearer: blow('smash', BONE), m_bloater: blow('smash', VENOM), m_spider: blow('bite', VENOM), m_burrower: blow('bite', EARTH), m_wraith: blow('claw', GHOST),
  m_bomber: blow('smash', FIRE), m_ogre: blow('smash', EARTH), m_ram: blow('smash', EARTH), m_gargoyle: blow('claw', 0xb8b0d8), m_demon: blow('claw', FIRE), m_imp: blow('claw', FIRE), m_twin: blow('claw', HEX),
  m_raider: blow('cleave', 0xffb27a), m_ladder: blow('thrust', BONE), m_pitlord: blow('cleave', BLOOD), m_giantking: blow('smash', GOLD), m_broodqueen: blow('claw', VENOM),
  m_archer: shot('arrow', BLOOD), m_warlock: shot('skull', HEX), m_necro: shot('skull', 0x6aff9a), m_banshee: shot('skull', GHOST), m_silencer: shot('void', 0xdfe8ff), m_spitter: shot('venom', VENOM),
  m_stonethrower: shot('rock', EARTH, { heavy: true }), m_priest: shot('fire', 0xffd23a), m_netter: shot('harpoon', 0xff6a3a), m_bonedragon: shot('frost', 0x8affd8, { volley: 4 }), m_lichking: shot('frost', FROST, { volley: 2 }),
  // Beasts of the special strikes, and the bosses of the last night.
  m_spore: blow('smash', VENOM), m_sporeling: blow('smash', VENOM), m_crab: blow('claw', FROST), m_moth: blow('claw', FROST), m_mothling: blow('bite', EARTH), m_mimic: blow('bite', BLOOD),
  m_drake: blow('bite', LEAF), m_drake2: blow('bite', LEAF), m_drake3: blow('bite', FIRE), m_drake4: blow('bite', FIRE),
  m_foreman: blow('smash', EARTH), m_lampspore: blow('smash', VENOM), m_spikecrab: blow('claw', FROST), m_hexer: shot('venom', VENOM), m_gunner: shot('rock', FIRE, { heavy: true }),
  m_drummer: blow('smash', BLOOD), m_rockgiant: blow('smash', EARTH), m_broodspider: blow('bite', VENOM),
  m_abyssking: blow('cleave', HEX), m_sporeking: blow('smash', VENOM), m_hellwyrm: blow('bite', FIRE),
  m_lair_ogre: blow('smash', GHOST), m_lair_spider: blow('bite', VENOM), m_lair_wraith: shot('skull', GHOST),
};

const BY_SHAPE: Partial<Record<ActorDef['shape'], AttackStyle>> = {
  brute: blow('cleave', EARTH), giant: blow('smash', EARTH), tree: blow('smash', LEAF), beast: blow('claw', BLOOD), dragon: blow('bite', FIRE), ghoul: blow('claw', BLOOD), zombie: blow('claw', VENOM),
};
const known = new Map<string, AttackStyle>();

/** Never missing: an unknown fighter falls back on its shape and reach. */
export function attackStyle(def: ActorDef): AttackStyle {
  let style = known.get(def.id);
  if (!style) {
    const far = def.range > 6;
    style = STYLES[def.id] ?? BY_SHAPE[def.shape] ?? blow('slash', STEEL);
    // The rules decide who shoots; the picture has to follow them.
    if (far && !style.shot) style = shot(def.dtype === 'magic' ? 'magic' : 'arrow', style.color);
    if (!far && !style.blow) style = blow('claw', style.color);
    known.set(def.id, style);
  }
  return style;
}
export const hasOwnStyle = (id: string): boolean => id in STYLES;
