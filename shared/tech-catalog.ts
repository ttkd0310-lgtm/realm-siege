// Looks up nodes of the faction tech trees and answers what may be learned.
// The tree data itself, with the meaning of each tier, lives in tech-trees.ts.
import type { FactionId } from './actor-types.ts';
import { TECH_TREES } from './tech-trees.ts';
import { DOCTRINE_TIER, TECH_TIER_COST, type NodeSpec, type TechNode, type TechStat } from './tech-types.ts';

export * from './tech-types.ts';

export const BRANCH_NAMES = Object.fromEntries(
  (Object.keys(TECH_TREES) as FactionId[]).map(f => [f, TECH_TREES[f].map(b => b.name)]),
) as Record<FactionId, string[]>;

export const TECH_NODES: ReadonlyArray<TechNode> = (Object.keys(TECH_TREES) as FactionId[]).flatMap(faction =>
  TECH_TREES[faction].flatMap((branch, b) => branch.tiers.flatMap((entry, tier): TechNode[] => {
    const make = (spec: NodeSpec, suffix: string, rival?: string): TechNode => ({
      id: `${faction}_${b}_${tier}${suffix}`, faction, branch: b, tier, name: spec.name, desc: spec.desc,
      cost: TECH_TIER_COST[tier], mods: spec.mods ?? [], unlocks: spec.unlocks ?? [], sigils: spec.sigils ?? [], rival,
    });
    if (!Array.isArray(entry)) return [make(entry, '')];
    const base = `${faction}_${b}_${tier}`;
    return [make(entry[0], 'a', `${base}b`), make(entry[1], 'b', `${base}a`)];
  })));

const byId = new Map(TECH_NODES.map(n => [n.id, n]));
export function techNode(id: string): TechNode | undefined {
  return byId.get(id);
}

/** Total of one modifier over the learned nodes, for panels that show a rule. */
export function techSum(owned: Iterable<string>, stat: TechStat): number {
  let sum = 0;
  for (const id of owned) for (const mod of byId.get(id)?.mods ?? []) if (mod.stat === stat) sum += mod.value;
  return sum;
}

/** A node needs any node of the previous tier in its own branch. */
export function techPrerequisiteMet(node: TechNode, owned: ReadonlySet<string>): boolean {
  if (node.tier === 0) return true;
  return TECH_NODES.some(n => n.faction === node.faction && n.branch === node.branch && n.tier === node.tier - 1 && owned.has(n.id));
}

/** Why a node can no longer be learned in this match, or null. */
export function techBarred(node: TechNode, owned: ReadonlySet<string>): string | null {
  if (node.rival && owned.has(node.rival)) return 'đã chọn hướng kia';
  if (node.tier === DOCTRINE_TIER && TECH_NODES.some(n => n.tier === DOCTRINE_TIER && n.id !== node.id && owned.has(n.id))) return 'đã theo đại đạo khác';
  return null;
}

const unlockers = new Map(TECH_NODES.flatMap(n => n.unlocks.map((id): [string, TechNode] => [`${n.faction}:${id}`, n])));
/** The node that opens a school, beast or building for a faction, or undefined when it is there from the start. */
export function unlockNodeOf(faction: FactionId, id: string): TechNode | undefined {
  return unlockers.get(`${faction}:${id}`);
}

export function isUnlocked(faction: FactionId, id: string, owned: ReadonlySet<string>): boolean {
  const node = unlockNodeOf(faction, id);
  return !node || owned.has(node.id);
}
