import { handPose } from './trooper-arms.ts';
// Permanent equipment belongs to the body. Promotions and elite marks are small
// separate meshes so mixed ranks can share one copy of the much heavier body.
import type { Recipe } from './trooper.ts';
import { isBaseJob } from '../../../shared/squad-build.ts';
import { TorusGeometry } from 'three';
import type { BufferGeometry } from 'three';
import type { ActorDef } from '../../../shared/actor-types.ts';
import { HORDES } from '../../../shared/wave-table.ts';
import { Figure, type Rig } from './figure.ts';
import { gold, iron, jewel, leaf, pearl } from './regalia.ts';
import { bone, cloth, plate, strand, thorn, turned } from './sculpt.ts';

const hordeTier = new Map<string, number>();
for (const horde of Object.values(HORDES)) {
  horde.kinds.forEach(({ id }, i) => hordeTier.set(id, i < 3 ? 0 : i < 6 ? 1 : 2));
}

const lights: Record<string, number> = {
  m_boneknight: 0x77ceff, m_pallbearer: 0xf09252, m_wraith: 0x87edff, m_necro: 0x68ff9b,
  m_headless: 0x51ffb2, m_banshee: 0xe2aeff, m_silencer: 0xb4ccff, m_warlock: 0xff63d1,
  m_twin: 0xc770ff, m_demon: 0xff4137, m_leaper: 0xff5774, m_spider: 0xff5535,
  m_spitter: 0xd4ff48, m_burrower: 0xffb93b,
};

// Shoulder or carapace centre, half width, and the nearest rig pivot.
type Socket = [y: number, z: number, w: number, rig?: Rig];
const sockets: Record<string, Socket> = {
  m_ghoul: [1.04, 0.23, 0.23], m_leaper: [1.04, 0.23, 0.23],
  m_spider: [0.96, -0.57, 0.39], m_spitter: [1.21, 0.33, 0.36, [0.9, 0.2, 0, 0.35]],
  m_burrower: [1.29, 0.3, 0.36, [0.6, 0, 0, 0.5]], m_headless: [1.94, 0, 0.36],
  m_pallbearer: [1.33, 0, 0.46], m_gargoyle: [1.14, 0.1, 0.3],
  m_imp: [1.41, 0, 0.38], m_demon: [1.4, 0, 0.43], m_twin: [1.4, 0, 0.43],
  m_bloater: [1.23, 0, 0.4], m_zombie: [1.23, 0, 0.34],
  m_sporeling: [0.9, -0.1, 0.3], m_mothling: [1.38, -0.1, 0.24],
  m_drake: [1.04, -0.2, 0.3], m_drake2: [1.04, -0.2, 0.32], m_drake3: [1.04, -0.2, 0.34],
};
const humanoid: Socket = [1.3, 0, 0.32];

function hordeArmour(f: Figure, id: string, tier: number): void {
  const [y, z, w, rig] = sockets[id] ?? humanoid;
  const fire = lights[id] ?? 0xff9d3e, dark = 0x2a2236;
  const ghost = ['m_wraith', 'm_necro', 'm_banshee', 'm_silencer', 'm_warlock'].includes(id);
  const shell = ['m_spider', 'm_spitter', 'm_burrower', 'm_leaper'].includes(id);
  for (const s of [-1, 1]) {
    if (id === 'm_ram' || id === 'm_stonethrower') {
      const ram = id === 'm_ram';
      for (const a of [-0.75, 0.75]) {
        f.add(plate([[-0.22, 0], [0, 0.25], [0.22, 0], [0, -0.25]], 0.085)
          .rotateY(s * 1.57).translate(s * (ram ? 0.87 : 0.84), 0.34, a), iron);
        f.add(thorn(0.127, 0.31).rotateZ(-s * 1.57).translate(s * 0.85, 0.34, a), pearl);
      }
      continue;
    }
    const x = s * w;
    for (let i = 0; i < (tier === 2 ? 3 : 2); i++) {
      const angle = -s * (0.65 + 0.45 * i), length = (tier === 2 ? 0.66 : 0.48) - i * 0.095;
      const vane = (width: number, h: number, dz: number) => leaf(width, h).rotateX(shell ? -0.83 : -0.32)
        .rotateZ(angle).translate(x * 0.82, y - 0.055 * i, z + dz);
      f.add(vane(0.134, length, 0.04), i === 1 ? 0x51455e : dark, rig);
      f.add(vane(0.064, length * 0.81, 0.092), i === 0 || ghost ? fire : pearl, rig, i === 0 || ghost ? 0.82 : 0);
    }
    if (ghost) {
      f.add(cloth(0.155, 0.09, 0.84, 2, 0.05, 0.38).rotateZ(s * 0.36).translate(x, y, -0.09), dark, [y, -0.09, 0.14, -0.1]);
    }
    if (tier === 2) {
      f.add(strand([[x, y, z], [x * 1.8, y + 0.33, z - 0.25], [x * 1.95, y + 0.78, z - 0.16]], 0.107, 0.009, 5, 5), ghost ? 0x765d93 : pearl, rig);
      f.add(jewel(0.094, 0.156).translate(x * 1.22, y, z + 0.224), fire, rig, 1.1);
    }
  }
}

const summons: Record<string, number> = {
  ivory_stonegod: 0xffda55, ivory_lavafiend: 0xff6726, ivory_icegolem: 0x52caff,
  ivory_stormengine: 0x82eaff, holy_guardian_spirit: 0xffef88, fury_ancestor: 0x73eade,
  fury_alphawolf: 0xff512c, fury_totem: 0xffab32, wild_greatbear: 0x97ff6e, wild_flytrap: 0xff797f,
};

export function dressSpecialist(f: Figure, id: string): void {
  const tier = hordeTier.get(id);
  if (tier) hordeArmour(f, id, tier);
  const light = summons[id];
  if (!light) return;
  const wolf = id === 'fury_alphawolf', flower = id === 'wild_flytrap';
  const w = wolf ? 0.22 : flower ? 0.33 : 0.41, y = wolf ? 0.93 : flower ? 1.58 : 1.3;
  const z = wolf ? 0.53 : flower ? 0.25 : 0, rig: Rig | undefined = flower ? [0.3, 0, 0, 0.8] : undefined;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = -s * (0.51 + i * 0.45), h = (wolf ? 0.54 : 0.82) - 0.11 * i;
    const plume = (width: number, k: number, dz: number) => leaf(width, h * k).rotateX(-0.52).rotateZ(a).translate(w * s, y - i * 0.046, z + dz);
    f.add(plume(0.15, 1, 0), flower ? 0x863568 : id.startsWith('wild') ? 0x146145 : iron, rig);
    f.add(plume(0.094, 0.82, 0.062), i === 1 ? pearl : light, rig, i === 1 ? 0 : 0.77);
  }
}

function elite(f: Figure, id: string, rank: number): void {
  const [y, z, w, rig] = sockets[id] ?? humanoid;
  const light = lights[id] ?? 0xff6241;
  // Hooked horns with a new luminous barb at each trait. Leave the face unobstructed.
  for (const s of [-1, 1]) {
    const x = s * w, k = 0.68 + rank * 0.125;
    const root = x * 1.06, tip = root + s * 0.43 * k;
    f.add(strand([[x * 0.39, y, z], [root, y + 0.09, z - 0.16], [tip, y + 0.47 * k, z - 0.32],
      [tip - s * 0.13, y + 0.91 * k, z - 0.18]], 0.141, 0.011, 6, 8), 0x382334, rig);
    for (let i = 0; i < rank; i++) {
      const a = i * 0.34, dx = root + s * (0.096 + 0.27 * Math.sin(a * 1.45)) * k;
      f.add(thorn(0.081, 0.31 - i * 0.021, 5).rotateZ(-s * (1.09 - a * 0.57))
        .translate(dx, y + (0.135 + a * 0.43) * k, z - 0.223), i % 2 ? 0xffc479 : light, rig, 1);
    }
    f.add(jewel(0.107, 0.163).rotateZ(-s * 0.41).translate(root, y + 0.06, z + 0.12), 0xab7341, rig);
    f.add(jewel(0.061, 0.104).rotateZ(-s * 0.41).translate(root, y + 0.06, z + 0.156), light, rig, 1.2);
    if (rank > 1) f.add(strand([[root, y + 0.08, z - 0.08], [tip, y + 0.48 * k, z - 0.253],
      [tip - s * 0.13, y + 0.91 * k, z - 0.18]], 0.041, 0.009, 4, 6), light, rig, 1.22);
  }
}

/** Details use the hand and strike pivot of the actual weapon, including the seated pose. */
function embellish(f: Figure, r: Recipe, seat: number, light: number, rim: number): void {
  const w = r.bulk ?? 1;
  const sx = (r.body === 'robe' || r.body === 'gown' ? 0.27 : 0.34) * w;
  for (const s of [-1, 1] as const) {
    const { item, rig, hand } = handPose(r, sx, 1.24, s);
    if (seat) { rig[0] += seat; rig[2] *= 0.3; }
    const at = (g: BufferGeometry, color: number, glow = 0) => f.add(g.translate(hand[0], hand[1] + seat, hand[2]), color, rig, glow);
    if (item.startsWith('staff') || item === 'cross') {
      at(new TorusGeometry(0.276, 0.024, 5, 20).translate(0, 1.273, -0.052), rim);
      for (const d of [-1, 1]) {
        at(leaf(0.066, 0.37).rotateZ(-d * 0.54).translate(0, 0.885, 0.048), rim);
        at(jewel(0.055, 0.117).translate(d * 0.26, 1.279, 0), light, 1.1);
      }
    } else if (item === 'kite') {
      for (const d of [-1, 1]) {
        const border = (g: BufferGeometry) => g.rotateY(-0.35).translate(-0.11, 0.069, 0.302);
        at(border(leaf(0.068, 0.32).rotateZ(-d * 0.72).translate(0, -0.07, 0.028)), rim);
        at(border(jewel(0.048, 0.092).translate(d * 0.215, 0.286, -0.04)), light, 0.92);
      }
      at(jewel(0.072, 0.093).translate(-0.111, 0.084, 0.37), r.trim);
    } else if (item === 'axe' || item === 'greataxe') {
      const y = item === 'axe' ? 0.72 : 1.02;
      const haft = (g: BufferGeometry) => turned(g, 0.36, -s * 0.14, -s * 0.39);
      for (const d of item === 'axe' ? [s] : [-1, 1]) {
        at(haft(plate([[0, 0], [d * 0.286, 0.166], [d * 0.208, 0], [d * 0.286, -0.166]], 0.047).translate(0, y, 0.086)), light, 0.98);
      }
      at(haft(thorn(0.093, 0.36).translate(0, y + 0.086, 0)), pearl);
    } else if (item === 'longbow' || item === 'bow') {
      const k = item === 'bow' ? 0.72 : 1.02;
      for (const d of [-1, 1]) {
        at(strand([[0, 0, 0.11], [-0.217, d * k * 0.57, 0.08], [0.053, d * k, -0.26]], 0.042, 0.012, 5, 6), light, 0.91);
        at(leaf(0.093, 0.34).rotateZ(d * 0.6).rotateX(d < 0 ? Math.PI : 0).translate(-0.14, d * k * 0.54, 0), rim);
      }
    } else if (item === 'claws' || item === 'fists') {
      at(jewel(0.126, 0.189).translate(0, 0.012, 0.26), rim);
      at(jewel(0.077, 0.127).translate(0, 0.012, 0.301), light, 1.07);
    }
  }
}

function promotion(f: Figure, def: ActorDef, r: Recipe, legendary: boolean): void {
  const { id, faction, cls, color } = def;
  const holy = faction === 'holy', fury = faction === 'fury', wild = faction === 'wild';
  const seat = id === 'holy_knight' ? 0.62 : id === 'fury_wolfrider' ? 0.38 : 0;
  const y = 1.32 + seat, w = (cls === 'mage' ? 0.306 : 0.36) * (r.bulk ?? 1);
  const base = holy ? 0x233677 : fury ? 0x522032 : wild ? 0x104332 : 0x29204b;
  const light = holy ? 0xffec8e : fury ? 0xff6124 : wild ? 0x9bff84 : r.glow ?? color;
  const rim = fury ? pearl : wild ? 0xb5d94e : gold;
  const metal = (g: BufferGeometry, c: number) => {
    f.add(g, c);
    f.parts[f.parts.length - 1].finish = c === gold ? 'gold' : 'steel';
  };
  for (const s of [-1, 1]) {
    const x = s * w;
    const cap = (k: number, dz: number) => plate([[-0.22, 0.05], [0, 0.194], [0.22, 0.05], [0.177, -0.12], [0, -0.215], [-0.177, -0.12]], 0.082)
      .scale(k, k, 1).rotateZ(-s * 0.26).translate(x, y, dz);
    metal(cap(1, 0.192), rim);
    f.add(cap(0.78, 0.23), base);
    f.add(jewel(0.068, 0.114).translate(x, y, 0.29), light, undefined, legendary ? 1.2 : 0.4);
    if (fury) {
      metal(strand([[x, y, 0], [x + s * 0.245, y + 0.21, -0.035], [x + s * 0.31, y + 0.52, 0.1]], 0.105, 0.007, 6, 5), pearl);
    } else {
      metal(leaf(0.104, 0.46).rotateZ(-s * 0.89).translate(x, y + 0.03, 0.02), holy ? pearl : wild ? 0x39b95f : color);
    }
    if (holy && (r.head === 'kettle' || r.head === 'plumed')) {
      metal(leaf(0.072, legendary ? 0.433 : 0.245).rotateX(-0.52).rotateZ(-s * 0.48)
        .translate(s * 0.207, 1.721 + seat, -0.013), gold);
      if (legendary) metal(leaf(0.071, 0.346).rotateZ(-s * 0.83).translate(s * 0.219, 1.723 + seat, 0.038), pearl);
    }
    if (!legendary) continue;
    if (r.head === 'wizard') {
      metal(leaf(0.069, 0.302).rotateZ(-s * 0.56).translate(s * 0.131, 1.92, 0.095), gold);
      f.add(jewel(0.052, 0.096).translate(s * 0.135, 1.938, 0.215), light, undefined, 1.22);
    }
    if (fury && r.head === 'mohawk') {
      metal(strand([[s * 0.186, 1.74, 0], [s * 0.366, 1.916, -0.065], [s * 0.32, 2.19, 0.05]], 0.085, 0.009, 6, 5), pearl);
    }
    // Split mantle, with the same pivot and flutter as the troop's own cloak.
    const cloak: Rig = [y, -0.26, seat ? 0.027 : 0.09, -0.08];
    for (const [width, c, dz] of [[0.25, rim, 0], [0.165, base, -0.042]] as const) {
      f.add(cloth(width, width * 1.23, seat ? 0.7 : 1.06, 1, 0.033, 0.41)
        .rotateZ(s * 0.34).translate(x * 0.75, y, -0.26 + dz), c, cloak);
    }
    for (let i = 0; i < (fury ? 1 : 3); i++) {
      const angle = -s * (fury ? 1.08 : 0.39 + 0.37 * i), len = (cls === 'mage' ? 0.94 : 0.81) - i * 0.131;
      const vane = (k: number, dz: number) => (holy || wild ? leaf(0.136 * k, len * k) : thorn(0.143 * k, len * k, 5))
        .rotateX(-0.32).rotateZ(angle).translate(x, y + 0.064 - i * 0.042, -0.11 + dz);
      metal(vane(1, 0), fury ? iron : holy ? gold : base);
      for (const dz of [-0.073, 0.073]) f.add(vane(0.79, dz), holy ? pearl : i === 1 ? rim : light, undefined, 0.56);
    }
    if (wild) {
      f.add(strand([[x, y, -0.2], [x * 1.77, y + 0.55, -0.29], [x * 1.62, y + 0.98, -0.22]], 0.06, 0.006, 5, 5), pearl);
      f.add(thorn(0.047, 0.39).rotateZ(-s * 0.67).translate(x * 1.7, y + 0.51, -0.273), pearl);
    }
  }
  if (legendary) embellish(f, r, seat, light, rim);
  if (legendary && !seat) {
    metal(jewel(0.116, 0.177).translate(0, 0.79, 0.293), rim);
    f.add(jewel(0.064, 0.113).translate(0, 0.79, 0.338), light, undefined, 0.94);
  }
}

const gear = new Map<string, BufferGeometry>();
export function makeRankGear(def: ActorDef, rank: number, recipe?: Recipe): BufferGeometry | undefined {
  const monster = def.cls === 'monster';
  if (monster) {
    if (rank < 1 || rank > 4 || !['normal', 'leaper', 'climber'].includes(def.behavior) || def.hp >= 1000) return;
  } else if (rank < 2 || rank > 3 || !['mage', 'melee', 'ranged'].includes(def.cls) || isBaseJob(def) || !recipe) return;
  const key = def.id + ':' + rank;
  let geo = gear.get(key);
  if (!geo) {
    const f = new Figure();
    if (monster) elite(f, def.id, rank);
    else promotion(f, def, recipe!, rank === 3);
    geo = f.bake();
    gear.set(key, geo);
  }
  return geo;
}
