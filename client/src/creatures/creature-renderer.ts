// Animates mythical beasts and bosses. Each has its own joints and moves on its own, but
// all of one kind are drawn together, so dozens of them stay cheap.
import type { Scene, SkinnedMesh } from 'three';
import type { ActorDef } from '../../../shared/actor-types.ts';
import { strikePose } from '../attack-poses.ts';
import { pickLod } from '../geometry-lod.ts';
import { bakeJointed, jointedGeometry, lighterJointed } from '../model-bake.ts';
import { BeastCrowd, jointTable, syncBeastPasses } from './beast-crowd.ts';
import { behemoth, chimera, griffin, unicorn } from './creature-beasts.ts';
import { boneDragon, fireDragon, hydra } from './creature-dragons.ts';
import { elderWillow, forestGod } from './creature-forest.ts';
import { cyclops, lichKing, ogre, pitLord, treant } from './creature-giants.ts';
import { lairOgre, lairSpider, lairWraith } from './creature-lairs.ts';
import type { CreatureRig, Pose } from './creature-kit.ts';
import type { Carriage } from '../body-motion.ts';
import { broodQueen, giantKing } from './creature-tyrants.ts';
import { phoenix, seraph, thunderbird } from './creature-winged.ts';
import { frostWyrm, shadowDragon } from './creature-wyrms.ts';

const BUILDERS: Record<string, (color: number, stage: number) => CreatureRig> = {
  holy_seraph: seraph, holy_griffin: griffin, holy_unicorn: unicorn,
  ivory_dragon: fireDragon, ivory_frostwyrm: frostWyrm, ivory_phoenix: phoenix,
  fury_behemoth: behemoth, fury_cyclops: cyclops, fury_hydra: hydra,
  wild_treant: (color, stage) => treant(color, 'ancient', stage), wild_thunderbird: thunderbird, wild_chimera: chimera,
  ivory_shadowdragon: shadowDragon, wild_forestgod: forestGod,
  m_ogre: ogre, m_bonedragon: boneDragon, m_pitlord: pitLord, m_lichking: lichKing,
  m_broodqueen: broodQueen, m_giantking: giantKing,
  m_lair_ogre: lairOgre, m_lair_spider: lairSpider, m_lair_wraith: lairWraith, ally_ent: elderWillow,
};

export const CREATURE_IDS = Object.keys(BUILDERS);

function variant(def: Pick<ActorDef, 'id' | 'cls'>, stage: number): string {
  return def.cls === 'giant' && stage > 0 ? def.id + ':' + stage : def.id;
}

/** Builds one creature as a model of its own, for showing it outside a battle. */
export function spawnCreature(def: Pick<ActorDef, 'id' | 'color' | 'cls'>, stage = 0): { rig: CreatureRig; mesh: SkinnedMesh } {
  const rig = BUILDERS[def.id](def.color, stage);
  const mesh = bakeJointed(variant(def, stage), rig.parts, rig.joints);
  rig.root.add(mesh);
  return { rig, mesh };
}

interface Live {
  rig: CreatureRig;
  actor: string;
  /** Detail level drawn last frame; 0 is the full model. */
  level: number;
  seen: number;
}

export class CreatureRenderer {
  private live = new Map<number, Live>();
  private frame = 0;
  private pose: Pose = { time: 0, moving: false, attacking: false, airborne: false };
  private scene: Scene;
  /** Per kind, one crowd for each detail level, full first. The lighter ones arrive in the lobby. */
  private crowds = new Map<string, BeastCrowd[]>();

  constructor(scene: Scene) {
    this.scene = scene;
    // One crowd up front, so its shaders are compiled with the rest of the scene.
    this.crowdsOf('m_ogre', ogre(0xffffff));
  }

  private crowdsOf(kind: string, rig: CreatureRig): BeastCrowd[] {
    let crowds = this.crowds.get(kind);
    if (!crowds) this.crowds.set(kind, crowds = [new BeastCrowd(this.scene, jointedGeometry(kind, rig.parts))]);
    return crowds;
  }

  handles(def: ActorDef): boolean {
    return def.id in BUILDERS;
  }

  /** Makes the lighter copies of one kind ahead of the battle. */
  prepare(def: ActorDef, stage = 0): void {
    const rig = BUILDERS[def.id](def.color, stage), crowds = this.crowdsOf(variant(def, stage), rig);
    if (crowds.length > 1) return;
    const lighter = lighterJointed(rig.parts);
    for (const geo of lighter) crowds.push(new BeastCrowd(this.scene, geo));
    for (const crowd of crowds) crowd.castFrom(lighter[lighter.length - 1]);
  }

  beginFrame(): void {
    this.frame++;
    jointTable.begin();
    for (const crowds of this.crowds.values()) for (const crowd of crowds) crowd.begin();
  }

  /**
   * Places and animates the model of one entity; returns the model height at scale 1.
   * `pixels` is how tall one metre of the unscaled model is on screen.
   */
  place(id: number, def: ActorDef, x: number, y: number, z: number, facing: number, scale: number, time: number,
    moving: boolean, attacking: boolean, airborne: boolean, pixels: number, foe: boolean, stage = 0, carried?: Readonly<Carriage>, roll = 0, wide = 1, tall = 1): number {
    const key = variant(def, stage);
    let entry = this.live.get(id);
    // The server reuses ids, so the same id can come back as a different creature.
    if (!entry || entry.actor !== key) {
      entry = { rig: BUILDERS[def.id](def.color, stage), actor: key, level: 0, seen: this.frame };
      this.live.set(id, entry);
      console.info('visual.creature_spawned', { actor: def.id, live: this.live.size });
    }
    entry.seen = this.frame;
    const { rig } = entry;
    entry.level = pickLod(rig.height * pixels, entry.level);
    // Turned first, then tipped: back from a hit, or over on one side in death.
    rig.root.rotation.set((carried?.flinch ?? 0) * -0.1, facing, roll, 'YXZ');
    rig.root.scale.set(scale * wide, scale * tall, scale * wide);
    const pose = this.pose;
    pose.time = time + id * 1.37;
    pose.moving = moving;
    pose.attacking = attacking;
    const blow = strikePose(id);
    pose.beat = blow?.beat;
    pose.weight = blow ? blow.weight : attacking ? 1 : 0;
    pose.airborne = airborne;
    pose.stride = carried ? carried.walked / scale : undefined;
    pose.gait = carried?.gait;
    for (const animate of rig.animators) animate(pose);
    rig.root.updateMatrixWorld(true);
    const crowds = this.crowdsOf(key, rig);
    crowds[Math.min(entry.level, crowds.length - 1)].add(rig.joints, x, y, z, foe);
    return rig.height;
  }

  /** Hands a model over to another id: the server may give the old one away while the body still lies there. */
  rename(id: number, to: number): void {
    const entry = this.live.get(id);
    if (!entry) return;
    this.live.delete(id);
    this.live.set(to, entry);
  }

  /** Forgets entities that were not placed this frame and hands the rest to the GPU. */
  endFrame(): void {
    for (const [id, entry] of this.live) if (entry.seen !== this.frame) this.live.delete(id);
    syncBeastPasses();
    jointTable.upload();
    for (const crowds of this.crowds.values()) for (const crowd of crowds) crowd.upload();
  }
}
