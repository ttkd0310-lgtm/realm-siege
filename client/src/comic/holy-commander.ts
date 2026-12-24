// One silhouette for the Holy commander, using the same walk and strike pivots as the troops.
import { Color, TorusGeometry } from 'three';
import { Figure, STILL, type Rig } from './figure.ts';
import { bone, cloth, egg, loft, plate, strand, turned, type V3 } from './sculpt.ts';

const GOLD = 0xf3ae32, LIGHT = 0xffdf80, BRONZE = 0x945024, IVORY = 0xfff5d8;
const MAIL = 0x273451, DARK = 0x141a32, RED = 0xc8253a, WINE = 0x731d38;
const gem = (w: number, h: number) => plate([[0, h], [w, 0], [0, -h], [-w, 0]], 0.045);

function helm(f: Figure): void {
  // The eye slit is a single dark shape that stays visible when the eyes are tiny.
  f.add(loft([[1.43, 0.21, 0.22], [1.56, 0.28, 0.285], [1.82, 0.29, 0.28], [1.94, 0.22, 0.22]], 10, 0.62), DARK);
  f.add(loft([[1.77, 0.3, 0.32], [1.84, 0.32, 0.31], [1.98, 0.26, 0.25], [2.06, 0.1, 0.13]], 10), GOLD);
  // A swept horsehair crest, built around a dark underside.
  for (const s of [-1, 0, 1]) {
    const spread = s * 0.111;
    f.add(strand([[spread * 0.38, 2.028, 0.045], [spread * 0.91, 2.277, -0.072],
      [spread, s ? 2.339 : 2.411, -0.351], [spread * 1.28, 2.296, -0.648],
      [spread * 1.70, s ? 1.978 : 2.094, -0.946]], 0.135, 0.017, 7, 9), s ? RED : 0xff5342);
  }
  f.add(loft([[1.93, 0.09, 0.29], [2.03, 0.08, 0.19], [2.12, 0.04, 0.07]], 6), LIGHT);
  for (const s of [-1, 1]) {
    f.add(plate([[0, 0], [s * 0.26, 0.075], [s * 0.24, 0.16], [s * 0.06, 0.12]], 0.055).translate(0, 1.72, 0.32), LIGHT);
    f.add(plate([[s * 0.045, 0], [s * 0.21, 0.045], [s * 0.15, -0.018], [s * 0.06, -0.04]], 0.016).translate(0, 1.694, 0.303), 0xffef90, undefined, 1.8);
    f.add(plate([[0, 0], [s * 0.25, 0.09], [s * 0.25, -0.08], [s * 0.11, -0.19], [0, -0.22]], 0.12)
      .rotateY(s * 0.37).translate(0, 1.635, 0.32), GOLD);
    f.add(egg(0.082, 0.16, 0.16, 8, 4).translate(s * 0.285, 1.73, 0), BRONZE);
    // Three swept feathers with a gold socket on either side.
    for (let i = 0; i < 3; i++) {
      const x = s * (0.18 + i * 0.054), y = 0.52 - i * 0.141;
      f.add(plate([[0, 0], [s * 0.035, 0.23], [x, y], [x - s * 0.023, y - 0.17], [s * 0.09, -0.016]], 0.064)
        .rotateY(s * 0.54).translate(s * 0.302, 1.77 - i * 0.026, 0.035 + i * 0.026), i === 1 ? 0xebd6a6 : IVORY);
    }
    f.add(egg(0.085, 0.112, 0.066, 7, 3).translate(s * 0.345, 1.75, 0.13), LIGHT);
    f.add(gem(0.062, 0.074).translate(s * 0.345, 1.75, 0.204), BRONZE);
    f.add(gem(0.039, 0.051).translate(s * 0.345, 1.75, 0.229), RED);
    for (let i = 0; i < 3; i++) {
      f.add(gem(0.014, 0.055 - i * 0.007).rotateZ(-s * 0.21).rotateY(s * 0.4)
        .translate(s * (0.094 + i * 0.049), 1.531 + i * 0.026, 0.352 - i * 0.02), DARK);
    }
  }
  f.add(plate([[0, 0.32], [0.09, 0.11], [0, -0.21], [-0.09, 0.11]], 0.1).translate(0, 1.71, 0.355), GOLD);
  f.add(gem(0.05, 0.087).translate(0, 1.844, 0.405), RED);
}

function shield(f: Figure, rig: Rig): void {
  const face = (g: ReturnType<typeof plate>, z: number, color: number) =>
    f.add(g.translate(0, 0, z).rotateY(-0.31).translate(-0.53, 0.88, 0.495), color, rig);
  const kite = (k: number) => plate([[0, 0.52], [0.36, 0.38], [0.32, -0.1], [0.19, -0.36], [0, -0.55], [-0.19, -0.36], [-0.32, -0.1], [-0.36, 0.38]], 0.12, 0.045).scale(k, k, 1);
  face(kite(1), 0, LIGHT);
  face(kite(0.85), 0.047, WINE);
  face(kite(0.787), 0.07, GOLD);
  face(kite(0.724), 0.093, RED);
  for (const s of [-1, 1]) {
    for (const [x, y] of [[0.302, 0.35], [0.28, -0.063], [0.161, -0.316]]) {
      face(egg(0.023, 0.023, 0.022, 6, 3).translate(s * x, y, 0), 0.044, BRONZE);
    }
    for (let i = 0; i < 3; i++) {
      face(plate([[0, 0], [s * 0.208, 0.112], [s * 0.167, 0.033], [0, -0.044]], 0.026)
        .translate(0, 0.036 - i * 0.054, 0), 0.189, LIGHT);
    }
  }
  // The long ray points down along the shield's keel.
  face(plate([[0, 0.34], [0.073, 0.12], [0.236, 0.07], [0.07, 0.005], [0, -0.335], [-0.07, 0.005], [-0.236, 0.07], [-0.073, 0.12]], 0.045), 0.19, IVORY);
  face(gem(0.097, 0.125).translate(0, 0.067, 0), 0.222, GOLD);
  face(gem(0.044, 0.068).translate(0, 0.067, 0), 0.25, MAIL);
}

function sword(f: Figure, rig: Rig): void {
  const grip = (g: ReturnType<typeof plate>, color: number, glow = 0) =>
    f.add(turned(g, 0.4, -0.12, -0.28).translate(0.55, 0.81, 0.35), color, rig, glow);
  grip(bone([0, -0.26, 0], [0, 0.24, 0], 0.048), WINE);
  grip(gem(0.09, 0.12).translate(0, -0.275, 0), LIGHT);
  grip(plate([[-0.11, 0.16], [-0.148, 1.32], [0, 1.7], [0.148, 1.32], [0.11, 0.16]], 0.11), 0xc7e2ff, 0.24);
  for (const s of [-1, 1]) {
    grip(plate([[0, 0.263], [s * 0.094, 0.42], [s * 0.116, 1.282], [0, 1.665]], 0.031)
      .translate(0, 0, 0.056), s < 0 ? 0xfffdf3 : 0x94c3ec, 0.53);
    grip(plate([[0, 0.203], [s * 0.363, 0.49], [s * 0.282, 0.251], [0, 0.114]], 0.068).translate(0, 0, 0.046), LIGHT);
  }
  grip(plate([[0, 0.23], [0.057, 0.46], [0, 1.47], [-0.057, 0.46]], 0.025).translate(0, 0, 0.082), 0x37568e);
  for (const y of [0.47, 0.636, 0.768]) grip(gem(0.029, 0.068).translate(0, y, 0.098), LIGHT, 1.25);
  grip(plate([[-0.31, 0.36], [-0.12, 0.25], [0, 0.29], [0.12, 0.25], [0.31, 0.36], [0.24, 0.16], [0, 0.1], [-0.24, 0.16]], 0.15), GOLD);
  grip(gem(0.092, 0.14).translate(0, 0.24, 0.085), LIGHT);
  grip(gem(0.05, 0.08).translate(0, 0.24, 0.115), RED);
}

export function holyCommander(): Figure {
  const f = new Figure();
  const cape: Rig = [1.38, -0.32, 0.08, -0.06];
  f.add(cloth(0.76, 1.24, 1.23, 4, 0.055, 0.41).translate(0, 1.38, -0.32), RED, cape);
  f.add(plate([[0, 0.21], [0.06, 0.04], [0.21, 0], [0.06, -0.06], [0, -0.35], [-0.06, -0.06], [-0.21, 0], [-0.06, 0.04]], 0.035)
    .rotateX(0.27).translate(0, 1.025, -0.423), LIGHT, cape);
  f.add(loft([[0.62, 0.29, 0.21], [0.83, 0.28, 0.2], [1.18, 0.405, 0.25], [1.39, 0.24, 0.19]], 10), MAIL);
  f.add(loft([[0.91, 0.24, 0.23], [1.12, 0.405, 0.29], [1.31, 0.36, 0.24], [1.4, 0.2, 0.2]], 10, 0.75), IVORY);
  f.add(loft([[0.74, 0.3, 0.24], [0.86, 0.3, 0.24]], 8, 0.6), BRONZE);
  f.add(plate([[-0.15, 0], [0.15, 0], [0.16, -0.34], [0, -0.5], [-0.16, -0.34]], 0.06).translate(0, 0.8, 0.275), RED);
  f.add(gem(0.115, 0.105).translate(0, 0.805, 0.305), GOLD);
  f.add(loft([[1.28, 0.265, 0.29, 0, -0.04], [1.34, 0.36, 0.34, 0, -0.06], [1.47, 0.29, 0.26]], 9), RED);
  for (const s of [-1, 1]) {
    const x = s * 0.225, z = -s * 0.075, step: Rig = [0.72, 0, s * 0.62, 0];
    f.add(bone([s * 0.18, 0.71, 0], [x, 0.34, z], 0.15, 0.124), MAIL, step);
    f.add(loft([[0, 0.145, 0.22], [0.1, 0.151, 0.24], [0.19, 0.123, 0.14, 0, -0.076]], 8, 0.63).translate(x, 0, z + 0.08), BRONZE, step);
    f.add(loft([[0.1, 0.12, 0.13], [0.35, 0.146, 0.15], [0.44, 0.13, 0.14]], 7).translate(x, 0, z), IVORY, step);
    f.add(gem(0.144, 0.155).translate(x, 0.408, z + 0.16), GOLD, step);
    f.add(plate([[0, 0], [s * 0.32, 0.25], [s * 0.29, 0.12], [0, -0.09]], 0.07).translate(0, 1.05, 0.305), GOLD);
    const swing: Rig = [1.26, 0, -s * 0.42, s > 0 ? 1 : 0.12];
    const elbow: V3 = [s * 0.53, 0.93, 0], hand: V3 = [s * 0.55, 0.81, 0.35];
    f.add(bone([s * 0.39, 1.26, 0], elbow, 0.15, 0.12), MAIL, swing);
    f.add(bone(elbow, hand, 0.145, 0.096, 7), GOLD, swing);
    f.add(egg(0.13, 0.13, 0.14, 7, 4).translate(...hand), MAIL, swing);
    for (const layer of [0, 1]) {
      const pauldron = loft([[-0.075, 0.23, 0.25], [-0.02, 0.253, 0.277], [0.13, 0.165, 0.18], [0.18, 0.06, 0.08]], 8);
      f.add(pauldron.rotateZ(-s * 0.35).translate(s * (0.49 - layer * 0.052), 1.21 + layer * 0.118, 0), layer ? GOLD : IVORY);
    }
    f.add(gem(0.081, 0.108).translate(s * 0.44, 1.32, 0.277), LIGHT);
    if (s > 0) sword(f, swing);
    else shield(f, swing);
  }
  f.add(gem(0.109, 0.142).translate(0, 1.226, 0.357), GOLD);
  f.add(gem(0.065, 0.095).translate(0, 1.226, 0.385), RED);
  helm(f);
  // Keep the top of the halo above the projected ground shadow.
  const halo = new TorusGeometry(0.72, 0.045, 4, 24).rotateX(Math.PI / 2).translate(0, 0.055, 0);
  f.parts.push({ geo: halo, color: new Color(0xffd84a), glow: 1.4, rig: STILL, bone: 0, keepDetail: true });
  return f;
}
