// Pictures the panels share: portraits of units and houses, the icon of a skill, a tech node or a level.
import { findActor } from '../../../shared/actor-catalog.ts';
import type { FactionId } from '../../../shared/actor-types.ts';
import type { BuildingKind } from '../../../shared/building-catalog.ts';
import { DOCTRINE_TIER, type TechNode, type TechStat } from '../../../shared/tech-catalog.ts';
import { portrait } from '../portraits.ts';
import { icon, ICON_NAMES } from './icon-set.ts';

export const unitPic = (id: string, cls = '', rank = 0): string => portrait(rank > 1 ? `unit:${id}:${rank}` : `unit:${id}`, cls);
export const housePic = (kind: BuildingKind, faction: FactionId, level = 1, cls = ''): string => portrait(`house:${kind}:${faction}:${level}`, cls);

const drawn = new Set(ICON_NAMES);
/** The skill's own picture when there is one, otherwise that of its effect. */
export const skillIcon = (sk: { art?: string; fx: string } | null, cls = ''): string => icon(!sk ? 'lock' : sk.art && drawn.has(sk.art) ? sk.art : sk.fx, cls);

/** Filled and empty pips, for house and wall levels. */
export const pips = (level: number, max: number): string =>
  `<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < level ? 'full' : ''}"></i>`).join('')}</span>`;

const STAT_ICONS: Partial<Record<TechStat, string>> = {
  moreSigils: 'sigil-own', quickRise: 'upgrade', extraSlot: 'card', tempo: 'sigil-quick', reaction: 'fireExplosion', evoTwice: 'sigil-double', freeSchool: 'book',
  nightMove: 'move', salvage: 'sell', influence: 'sigil-wide', influenceStack: 'keep', towerBurst: 'fireExplosion', ballista: 'arrowRain',
  catapultFire: 'fireImpact', wallBlast: 'wallCrater', wallReflect: 'shield', moat: 'healRain', moatDmg: 'poisonCloud', bulwark: 'wall', eggEarly: 'egg',
  beastWide: 'sigil-wide', beastEcho: 'sigil-echo', beastRebirth: 'resurrect', soleBeast: 'hero', rally: 'warCry', rage: 'fireImpact', sortieDmg: 'sortie',
  longshot: 'bow', range: 'bow', wallCover: 'shield', giantCap: 'egg', squadCap: 'keep', interest: 'gold', heroAura: 'hero', refill: 'heal', squadSize: 'swords',
  dmg: 'swords', hp: 'heal', cooldown: 'sigil-quick', wallHp: 'wall', towerDmg: 'bow', gold: 'gold', healPower: 'heal', lifesteal: 'sigil-drain', burn: 'fireImpact',
  chill: 'frostNova', stunChance: 'lightningStrike', thorns: 'shield', dodge: 'tornado', lastStand: 'shield', secondWind: 'resurrect', skillRadius: 'sigil-wide', skillEcho: 'sigil-echo',
};

/** What a tech node gives, as a picture: the thing it opens, its sigil, or its rule. */
export function nodePic(n: TechNode): string {
  const opens = n.unlocks[0];
  if (opens) return findActor(opens) ? unitPic(opens) : housePic(opens as BuildingKind, n.faction);
  if (n.sigils[0]) return icon(`sigil-${n.sigils[0]}`);
  const known = n.mods.map(mod => STAT_ICONS[mod.stat]).find(Boolean);
  return icon(known ?? (n.tier === DOCTRINE_TIER ? 'hero' : 'tech'));
}
