// The big moments: rune circles under every cast, honeycomb wards, and the hero ultimates,
// where something enormous comes down out of the sky.
import { elevation, heightShader, surfaceY } from './terrain.ts';
import {
  AdditiveBlending, BufferAttribute, CanvasTexture, Color, CylinderGeometry, DoubleSide, Euler, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, PlaneGeometry,
  Quaternion, RingGeometry, ShaderMaterial, TorusGeometry, Vector3, type BufferGeometry, type Scene,
} from 'three';
import { ACTORS } from '../../../shared/actor-catalog.ts';
import { HERO_KITS } from '../../../shared/hero-kits.ts';
import { HERO_PATHS } from '../../../shared/hero-paths.ts';
import { FUSIONS } from '../../../shared/job-fusions.ts';
import { SCHOOLS } from '../../../shared/job-schools.ts';
import type { SkillDef } from '../../../shared/actor-types.ts';
import { INK } from './comic-shading.ts';
import { bodyMaterial } from './comic-shading.ts';
import { Figure, fuse, STILL } from './figure.ts';
import { GlowBatch } from './glow-batch.ts';
import { block, bone, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';

type Relic = 'sword' | 'axe' | 'arrow' | 'meteor' | 'totem' | 'banner' | 'wings' | 'staff' | 'hourglass' | 'horn' | 'stag' | 'trap' | 'none';
interface Omen { relic: Relic; color: number; ward: boolean }

/** What each ultimate brings down, by the effect named in its data. */
const OMENS: Record<string, Omen> = {
  holySmite: { relic: 'sword', color: 0xffe08a, ward: false }, resurrect: { relic: 'none', color: 0xffe08a, ward: true },
  meteor: { relic: 'meteor', color: 0xff7a2a, ward: false }, lightningStrike: { relic: 'none', color: 0x86c4ff, ward: false },
  implosion: { relic: 'none', color: 0xa78bff, ward: true }, fireExplosion: { relic: 'axe', color: 0xff5a2a, ward: false },
  warCry: { relic: 'axe', color: 0xff6a3a, ward: false }, summon: { relic: 'totem', color: 0xffa04a, ward: false },
  arrowRain: { relic: 'arrow', color: 0x9dff7a, ward: false }, roots: { relic: 'none', color: 0x7dff6a, ward: false },
};
/** Ultimates that share an effect with another still bring down a thing of their own. */
const OWN_RELIC: Record<string, Relic> = {
  'Thề không lùi': 'banner', 'Hào quang tử đạo': 'wings', 'Hội đồng phép': 'staff', 'Dừng thời gian': 'hourglass',
  'Tổng tấn công': 'horn', 'Cuộc săn lớn': 'stag', 'Đồng bẫy': 'trap',
};
const HANG = 17, HOVER = 0.75, FALL = 0.2, STAY = 1.6, FADE = 0.5;
const MAX_CIRCLES = 14, MAX_WARDS = 6, MAX_COLUMNS = 16;

/** Skill name to its data, so an event that only carries the name can still be drawn in character. */
const SKILLS = new Map<string, SkillDef>(), ULTIMATES = new Set<string>();
for (const actor of ACTORS) if (actor?.skill) SKILLS.set(actor.skill.name, actor.skill);
for (const school of SCHOOLS) for (const job of school.advanced) SKILLS.set(job.skill.name, job.skill);
for (const fusion of FUSIONS) SKILLS.set(fusion.skill.name, fusion.skill);
for (const paths of Object.values(HERO_PATHS)) for (const path of paths) {
  SKILLS.set(path.ultimate.name, path.ultimate);
  ULTIMATES.add(path.ultimate.name);
}

for (const kit of Object.values(HERO_KITS)) for (const { base } of kit.skills) SKILLS.set(base.name, base);

/** A weapon some thirty metres tall, standing on its point. */
function relicFigure(kind: Relic): Figure {
  const fig = new Figure(), gold = 0xf0b93a, pale = 0xe9fdff, glow = 0x4fd6e6;
  if (kind === 'sword') {
    fig.add(plate([[0, 0], [2.1, 4.2], [1.75, 17], [2.3, 19], [-2.3, 19], [-1.75, 17], [-2.1, 4.2]], 1.1, 0.2), glow, STILL, 0.75);
    fig.add(plate([[0, 1.6], [1.1, 4.8], [0.85, 18], [-0.85, 18], [-1.1, 4.8]], 1.5, 0.15), pale, STILL, 0.9);
    fig.add(plate([[0, 5.5], [0.28, 7], [0.2, 16.5], [-0.2, 16.5], [-0.28, 7]], 1.8), gold, STILL, 0.35);
    for (const s of [-1, 1]) {
      fig.add(strand([[s * 0.6, 19.4, 0], [s * 3.4, 20.2, 0], [s * 5.2, 19.2, 0], [s * 5.9, 17.4, 0]], 1, 0.15, 6, 8), gold, STILL, 0.3);
      fig.add(strand([[s * 1.6, 20, 0], [s * 3, 21.6, 0], [s * 4.4, 21.9, 0]], 0.55, 0.1, 5, 6), 0xffdf84, STILL, 0.3);
    }
    fig.add(plate([[0, 17.2], [1.5, 19.6], [0, 22], [-1.5, 19.6]], 2.2, 0.2), gold, STILL, 0.3);
    fig.add(egg(0.85, 1.1, 1.3, 8, 5).translate(0, 19.6, 0), 0x5af4ff, STILL, 1.4);
    fig.add(bone([0, 21, 0], [0, 27, 0], 0.62, 0.5, 8), 0x2f6a78);
    for (const y of [22.4, 24, 25.6]) fig.add(loft([[-0.2, 0.6], [0, 0.78], [0.2, 0.6]], 8).translate(0, y, 0), gold);
    fig.add(egg(1, 1.1, 1, 8, 5).translate(0, 27.8, 0), gold, STILL, 0.3);
  } else if (kind === 'axe') {
    fig.add(bone([0, 1, 0], [0, 25, 0], 0.7, 0.55, 8), 0x6a3a24);
    for (const s of [-1, 1]) {
      fig.add(plate([[s * 0.4, 3], [s * 3.6, 0], [s * 5.6, 3], [s * 5.9, 7], [s * 4.8, 10.6], [s * 2.4, 9], [s * 0.4, 9]], 1.2, 0.3), 0x7c8294);
      fig.add(plate([[s * 3.7, 0], [s * 5.9, 3], [s * 6.3, 7], [s * 4.9, 10.8], [s * 5.2, 7], [s * 4.8, 3.4]], 0.9, 0.1), 0xff7a2a, STILL, 1);
    }
    fig.add(egg(1.3, 1.5, 1.3, 9, 5).translate(0, 6, 0), 0xf0e6cc);
    fig.add(thorn(0.7, 3, 6).rotateX(Math.PI).translate(0, 2.4, 0), 0x7c8294);
    for (const y of [13, 17, 21]) fig.add(loft([[-0.5, 0.7], [0, 0.95], [0.5, 0.7]], 8).translate(0, y, 0), 0xb0392e);
  } else if (kind === 'arrow') {
    fig.add(plate([[0, 0], [2.4, 5.4], [0.8, 4.6], [-0.8, 4.6], [-2.4, 5.4]], 1.1, 0.2), 0xd8ff9a, STILL, 0.9);
    fig.add(bone([0, 4, 0], [0, 25, 0], 0.5, 0.4, 7), 0x7a9a4a, STILL, 0.35);
    for (let i = 0; i < 3; i++) fig.add(plate([[0, 19], [2.4, 22], [2.2, 27], [0, 24.6]], 0.3).rotateY((i / 3) * Math.PI * 2), 0x8dff6a, STILL, 0.6);
    fig.add(strand([[0.6, 6, 0], [0, 8, 0.8], [-0.7, 11, 0], [0, 14, -0.7], [0.6, 17, 0]], 0.3, 0.12, 5, 12), 0x4fae3a);
  } else if (kind === 'meteor') {
    fig.add(egg(4.6, 4.2, 4.6, 8, 5).translate(0, 4, 0), 0x4a3038);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 1.4 + ((i * 0.618) % 1) * 5.6, r = Math.sqrt(Math.max(1, 20 - (y - 4) ** 2));
      fig.add(turned(egg(1.5, 1.2, 0.7, 6, 3), 0, a).translate(Math.sin(a) * r, y, Math.cos(a) * r), i % 3 ? 0xff6a1a : 0xffc04a, STILL, 1.2);
    }
    for (let i = 0; i < 5; i++) fig.add(turned(loft([[0, 2.2], [5, 1.5], [12 + i * 1.5, 0.1]], 7), 0.12 * (i - 2), i * 1.3).translate(0, 6.5, 0), i % 2 ? 0xff8a2a : 0xffd05a, STILL, 1);
  } else if (kind === 'totem') {
    for (let i = 0; i < 3; i++) {
      const y = i * 6.4;
      fig.add(block(5.4 - i * 0.5, 6, 5 - i * 0.5, 0.2).translate(0, y + 3, 0), [0x8a5a34, 0xa8432e, 0x7a4a2c][i]);
      for (const s of [-1, 1]) fig.add(egg(0.7, 0.8, 0.4, 7, 4).translate(s * 1.2, y + 3.8, 2.5 - i * 0.25), 0xffc04a, STILL, 1.2);
      fig.add(block(2.8, 0.9, 0.6, 0.2).translate(0, y + 1.6, 2.5 - i * 0.25), 0xf0e6cc);
    }
    for (const s of [-1, 1]) fig.add(plate([[0, 0], [s * 7, 2.4], [s * 8, 5], [s * 5, 4], [0, 3.6]], 0.8), 0xd8602e, STILL, 0.3).add(strand([[s * 1.8, 18, 0], [s * 3.8, 20, 0], [s * 3.6, 23.5, 0]], 0.8, 0.1, 6, 6), 0xf0e6cc);
  } else if (kind === 'banner') {
    // The war standard: a spear for a pole and a swallow-tailed cloth with the sun on it.
    fig.add(bone([0, 0, 0], [0, 27, 0], 0.6, 0.5, 8), 0x8a5a34);
    fig.add(plate([[0, 25.6], [1.5, 28.4], [0, 32.4], [-1.5, 28.4]], 0.9, 0.2), gold, STILL, 0.35);
    fig.add(bone([-6.4, 24.6, 0], [6.4, 24.6, 0], 0.5, 0.5, 7), gold, STILL, 0.3);
    fig.add(plate([[-6, 24.2], [6, 24.2], [5.7, 7], [2.9, 10.4], [0, 7.6], [-2.9, 10.4], [-5.7, 7]], 0.6, 0.1).translate(0, 0, 0.8), 0x2f56b0);
    fig.add(plate([[-5, 23.2], [5, 23.2], [5, 21.9], [-5, 21.9]], 0.5).translate(0, 0, 1.15), gold, STILL, 0.35);
    for (let i = 0; i < 8; i++) fig.add(plate([[0, 5], [0.75, 2.6], [-0.75, 2.6]], 0.5).rotateZ((i / 8) * Math.PI * 2).translate(0, 16.4, 1.3), 0xffdf84, STILL, 0.6);
    fig.add(egg(2.3, 2.3, 0.7, 10, 5).translate(0, 16.4, 1.3), gold, STILL, 0.6);
  } else if (kind === 'wings') {
    // A shield between two open wings under a halo.
    fig.add(plate([[0, 1], [4.2, 6.5], [4.6, 14], [0, 15.8], [-4.6, 14], [-4.2, 6.5]], 1.6), gold, STILL, 0.3);
    fig.add(plate([[0, 2.8], [3.2, 7], [3.5, 13], [0, 14.3], [-3.5, 13], [-3.2, 7]], 0.8).translate(0, 0, 0.9), 0xd83a34, STILL, 0.3);
    fig.add(plate([[0.7, 13], [-0.7, 13], [-0.7, 4.8], [0.7, 4.8]], 0.6).translate(0, 0, 1.4), 0xfff6e4, STILL, 0.45).add(plate([[2.6, 10.9], [-2.6, 10.9], [-2.6, 9.5], [2.6, 9.5]], 0.6).translate(0, 0, 1.4), 0xfff6e4, STILL, 0.45);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const reach = 13 - i * 1.7, up = 23 - i * 3.9;
      fig.add(plate([[s * 3.6, 12.6 - i * 1.5], [s * reach * 0.62, up - 0.4], [s * reach, up + 1.6], [s * (reach - 1.4), up - 2.6], [s * 3.8, 9.8 - i * 1.3]], 0.7, 0.1).translate(0, 0, -0.5 - i * 0.12), i % 2 ? 0xffe9b0 : 0xfffaf0, STILL, 0.45);
    }
    fig.add(new TorusGeometry(3.4, 0.4, 6, 20).rotateX(Math.PI / 2.5).translate(0, 20.4, 0), 0xffd84a, STILL, 1.2);
  } else if (kind === 'staff') {
    // The council's staff: a crystal held in a claw, with three lesser ones around it.
    fig.add(bone([0, 0, 0], [0, 17, 0], 0.55, 0.8, 8), 0x4a3f8c);
    for (const y of [5, 9.5, 14]) fig.add(loft([[-0.4, 0.8], [0, 1.1], [0.4, 0.8]], 8).translate(0, y, 0), gold, STILL, 0.3);
    for (const s of [-1, 1]) fig.add(strand([[s * 0.5, 16.4, 0], [s * 4, 18.6, 0], [s * 4.4, 23, 0], [s * 2.2, 26.6, 0]], 0.95, 0.15, 6, 9), gold, STILL, 0.3);
    fig.add(loft([[17.4, 0.1], [21, 2.3], [23.4, 2.3], [28.6, 0.1]], 6), 0x6fc4ff, STILL, 1);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      fig.add(loft([[-2.6, 0.05], [0, 1.1], [2.6, 0.05]], 5).translate(Math.sin(a) * 6.4, 17 + i * 1.7, Math.cos(a) * 6.4), 0xd9f1ff, STILL, 0.9);
    }
  } else if (kind === 'hourglass') {
    const dark = 0x4a3a7c;
    for (const y of [0, 23.4]) fig.add(loft([[y, 4.5], [y + 0.4, 5], [y + 1.2, 5], [y + 1.6, 4.4]], 10), gold, STILL, 0.25);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; fig.add(bone([Math.sin(a) * 4.6, 1, Math.cos(a) * 4.6], [Math.sin(a) * 4.6, 23.6, Math.cos(a) * 4.6], 0.4, 0.4, 6), dark); }
    fig.add(loft([[2.2, 4], [5, 4.3], [8.4, 3.1], [12, 0.75], [13.6, 0.75], [17.2, 3.1], [20.6, 4.3], [23.4, 4]], 12), 0xb9a2ff, STILL, 0.8);
    // Sand lies on the glass, or the solid bulb would hide it.
    fig.add(loft([[2.3, 4.15], [5, 4.5], [6.6, 3.95], [6.7, 2]], 12), 0xffd05a, STILL, 1).add(loft([[14.6, 1.4], [17.2, 3.3], [18.4, 3.75], [18.5, 2]], 12), 0xffd05a, STILL, 1);
  } else if (kind === 'horn') {
    // A war horn, bell to the sky, bound in iron and red cord.
    fig.add(strand([[-7, 3, 0], [-3, 1.4, 0], [1.6, 3.4, 0], [4.6, 8.6, 0], [5.4, 15, 0]], 0.75, 3.6, 9, 14), 0xf0e2c0);
    fig.add(loft([[-0.5, 3.5], [0, 4.5], [2.4, 5.5], [2.7, 4.6]], 12).translate(5.5, 15, 0), 0x7c8294);
    fig.add(loft([[0, 4.3], [0.2, 0.1]], 12).translate(5.5, 17.2, 0), 0xff6a2a, STILL, 1);
    for (const [x, y, r, lean] of [[-2.4, 1.6, 1.9, 1.5], [2.7, 4.9, 2.7, 0.7], [4.7, 9.6, 3.2, 0.3]] as const) fig.add(loft([[-0.6, r * 0.9], [0, r], [0.6, r * 0.9]], 9).rotateZ(-lean).translate(x, y, 0), 0xb0392e);
    fig.add(egg(1.1, 1.1, 1.1, 7, 4).translate(-7.2, 3.2, 0), 0x7c8294);
    // The blast itself: three arcs above the bell.
    for (let i = 0; i < 3; i++) fig.add(new TorusGeometry(3.4 + i * 2.5, 0.42, 5, 12, 1.7).rotateZ(Math.PI / 2 - 0.85).translate(5.5, 17.6, 0), i % 2 ? 0xffc04a : 0xff7a2a, STILL, 1.1);
  } else if (kind === 'stag') {
    // The hunt's own sign: a stag's skull with burning eyes and a full crown of antlers.
    fig.add(loft([[0, 1.2, 1], [1.4, 1.9, 1.6], [6, 1.9, 1.7], [9, 3.6, 2.6], [12, 3.7, 2.7], [13.6, 2.2, 1.6]], 9), 0xf0ead2);
    for (const s of [-1, 1]) {
      fig.add(egg(1, 1.2, 0.6, 7, 4).translate(s * 2.1, 9.9, 2.2), 0x8dff6a, STILL, 1.4);
      fig.add(egg(0.4, 0.8, 0.4, 5, 3).translate(s * 0.7, 1.9, 1.6), 0x2a3a24);
      fig.add(strand([[s * 1.8, 13, 0], [s * 5.4, 15.6, -0.4], [s * 8.2, 20, 0], [s * 7.6, 26.5, 0.4]], 1, 0.15, 6, 10), 0xc9b07a);
      for (const [x0, y0, x1, y1] of [[4.6, 14.9, 4.2, 20.6], [6.9, 17.6, 11, 19.6], [8.1, 20.6, 11.6, 24.6], [8, 23, 4.9, 26.6]]) fig.add(bone([s * x0, y0, 0], [s * x1, y1, 0], 0.62, 0.1, 5), 0xc9b07a);
      fig.add(plate([[s * 3.4, 11.4], [s * 7, 12.6], [s * 6.4, 10.8]], 0.6), 0x4fae3a, STILL, 0.3);
    }
  } else if (kind === 'trap') {
    // A hunter's trap, jaws standing open around whatever stepped in it. It sits high: relics sink as they land.
    const iron = 0x7c8294, steel = 0xd6dbe6;
    fig.add(loft([[1.4, 10.6], [1.9, 11.2], [2.8, 11.2], [3, 9.6], [2.2, 9.2]], 16), 0x5a4030);
    for (const s of [-1, 1]) {
      const lean = s * 0.62;
      fig.add(new TorusGeometry(10.6, 0.95, 6, 18, Math.PI).rotateX(lean).translate(0, 2.8, 0), iron);
      for (let i = 1; i < 10; i++) {
        const a = (i / 10) * Math.PI;
        fig.add(thorn(1.15, 4.8, 5).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 10.8, Math.sin(a) * 10.8, 0).rotateX(lean).translate(0, 2.8, 0), steel, STILL, 0.4);
      }
      fig.add(egg(2, 2, 2, 7, 4).translate(s * 10.8, 2.8, 0), 0x5b6070);
    }
    for (let i = 0; i < 6; i++) fig.add(new TorusGeometry(0.95, 0.3, 5, 8).rotateX(i % 2 ? 0 : Math.PI / 2).translate(13.4 + i * 1.5, 2.6, i * 0.4), iron);
  }
  return fig;
}

/**
 * Rings, a star and small strokes, drawn once with three pens over each other: red is the wide
 * ink line, green the colour of the cast inside it, blue the white core.
 */
function runeTexture(): CanvasTexture {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = canvas.height = 512;
  g.translate(256, 256);
  g.lineCap = g.lineJoin = 'round';
  const pens: ReadonlyArray<(width: number) => [string, number]> = [w => ['#f00', w + 11], w => ['#ff0', w], w => ['#fff', w * 0.36]];
  for (const pen of pens) {
    const line = (width: number, draw: () => void): void => {
      [g.strokeStyle, g.lineWidth] = pen(width);
      g.beginPath();
      draw();
      g.stroke();
    };
    for (const [r, w] of [[238, 15], [166, 9], [84, 11]] as const) line(w, () => g.arc(0, 0, r, 0, Math.PI * 2));
    for (const turn of [0, Math.PI / 3]) line(8, () => {
      for (let i = 0; i <= 3; i++) { const a = turn + (i / 3) * Math.PI * 2; g.lineTo(Math.sin(a) * 166, -Math.cos(a) * 166); }
    });
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i / 12) * Math.PI * 2);
      g.translate(0, -202);
      line(8, () => {
        g.moveTo(-10, 14); g.lineTo(i % 3 ? -4 : 9, -13); g.lineTo(11, i % 2 ? 13 : -4);
        if (i % 2) { g.moveTo(-10, 0); g.lineTo(9, -2); }
      });
      g.restore();
    }
  }
  const map = new CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}
/** The circle lies on the ground like a drawing: ink edge, flat colour, white core and a thin wash inside. */
const circleMaterial = (): ShaderMaterial => new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uElevation: { value: elevation }, uRunes: { value: runeTexture() } },
  vertexShader: `${heightShader}
    attribute vec3 tint; attribute float fade; varying vec2 vUv; varying vec3 vTint; varying float vFade;
    void main() {
      vUv = uv; vTint = tint; vFade = fade;
      vec4 p = instanceMatrix * vec4(position, 1.);
      p.y += surface(p.xz);
      gl_Position = projectionMatrix * modelViewMatrix * p;
    }`,
  fragmentShader: `uniform sampler2D uRunes; varying vec2 vUv; varying vec3 vTint; varying float vFade;
void main() {
  vec3 pen = texture2D(uRunes, vUv).rgb;
  float r = length(vUv * 2. - 1.), wash = (r < .33 ? .34 : r < .65 ? .2 : .1) * step(r, .93), a = max(pen.r, wash);
  vec3 col = mix(vec3(.012, .006, .02), vTint, pen.g);
  col = mix(vTint, mix(col, vec3(1.), pen.b * .82), pen.r);
  gl_FragColor = vec4(col, a * vFade);\n#include <colorspace_fragment>\n}`,
});

const UP = new Vector3(0, 1, 0);
const additive = { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide } as const;

/** Honeycomb: every corner of a fine geodesic ball is the middle of one cell. */
function wardGeometry(): BufferGeometry {
  const geo = new IcosahedronGeometry(1, 8), n = geo.attributes.position.count, corner = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) corner[i * 3 + (i % 3)] = 1;
  geo.setAttribute('corner', new BufferAttribute(corner, 3));
  return geo;
}
/** Every ward at once, as flat coloured lines with one ink line around the dome: `wardHit` is where it was last struck and how long ago, `wardGrow` how far up it is built. */
const wardMaterial = (): ShaderMaterial => new ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: `attribute vec3 corner; attribute vec3 tint; attribute vec4 wardHit; attribute float wardGrow; attribute float fade;
varying float vFade; varying vec3 vCorner; varying vec3 vAt; varying float vRim; varying vec3 vTint; varying vec4 vHit; varying float vGrow;
void main() {
  vFade = fade; vCorner = corner; vAt = position; vTint = tint; vHit = wardHit; vGrow = wardGrow;
  mat3 turn = mat3(instanceMatrix);
  vec3 flat3 = position / vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2]));
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.);
  vRim = 1. - abs(dot(normalize(normalMatrix * (turn * flat3)), normalize(mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`,
  fragmentShader: `varying float vFade; varying vec3 vCorner; varying vec3 vAt; varying float vRim; varying vec3 vTint; varying vec4 vHit; varying float vGrow;
void main() {
  if (vAt.y < 0. || vAt.y > vGrow) discard;
  float top = max(vCorner.x, max(vCorner.y, vCorner.z)), low = min(vCorner.x, min(vCorner.y, vCorner.z)), mid = 1. - top - low;
  float line = 1. - smoothstep(.07, .11, top - mid), cell = smoothstep(.2, .9, top - mid);
  float wave = exp(-pow((distance(vAt, vHit.xyz) - vHit.w * 1.6) * 7., 2.)) * max(0., 1. - vHit.w);
  float edge = step(abs(vAt.y - vGrow), .03) * step(vGrow, .999), ink = smoothstep(.86, .9, vRim), rim = smoothstep(.7, .74, vRim);
  float a = max(max(line * (.68 + rim * .3 + wave * .3), .09 + rim * .2 + wave * .3 * cell), max(edge, ink * .8));
  vec3 col = mix(mix(vTint, vec3(1.), max(line * .28, max(edge, wave) * .7)), vec3(.012, .006, .02), ink);
  gl_FragColor = vec4(col, a * vFade);\n#include <colorspace_fragment>\n}`,
});
const columnMaterial = (): ShaderMaterial => new ShaderMaterial({
  ...additive,
  vertexShader: `attribute vec3 tint; varying float vUp; varying float vFace; varying vec3 vTint;
void main() {
  vUp = uv.y; vTint = tint;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.);
  vFace = abs(dot(normalize(normalMatrix * vec3(normal.x, 0., normal.z)), normalize(mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`,
  fragmentShader: 'varying float vUp; varying float vFace; varying vec3 vTint; void main() { float core = smoothstep(.78, .8, vFace), body = smoothstep(.42, .44, vFace); gl_FragColor = vec4(vTint * (.07 + body * .27 + core * .4) * smoothstep(1., .55, vUp) * (.45 + .55 * vUp), 1.); }',
});

interface Circle { x: number; y: number; z: number; color: Color; age: number; life: number; radius: number; turn: number; spin: number }
interface Ward { x: number; z: number; color: Color; age: number; life: number; radius: number; hit: number; at: Vector3 }
interface Column { x: number; z: number; color: Color; age: number; life: number; radius: number; height: number; strength: number }
interface Descent { root: Group; relic: Group | null; column: Column; age: number; x: number; z: number; radius: number; color: number; landed: boolean }
/** Rings around a falling relic: height on it and size. */
const HALOS = [[9, 5.5], [15, 7.5], [22, 6]] as const;

export class EpicEffects {
  private circles: Circle[] = [];
  private wards: Ward[] = [];
  private columns: Column[] = [];
  private descents: Descent[] = [];
  private relics = new Map<Relic, BufferGeometry>();
  private relicBody = bodyMaterial(false);
  // All light of one shape goes out in a single draw call, however many are burning.
  private circleGlow: GlowBatch;
  private wardGlow: GlowBatch;
  private columnGlow: GlowBatch;
  private haloGlow: GlowBatch;
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();
  private e = new Euler();
  /** Set by the owner: called at the moment a relic strikes the ground. */
  onLand: (x: number, z: number, radius: number, color: number) => void = () => {};
  private scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
    this.circleGlow = new GlowBatch(scene, new PlaneGeometry(2, 2, 18, 18).rotateX(-Math.PI / 2), circleMaterial(), MAX_CIRCLES, { fade: 1 });
    this.haloGlow = new GlowBatch(scene, new RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ ...additive, fog: false }), 24);
    this.columnGlow = new GlowBatch(scene, new CylinderGeometry(1, 0.8, 1, 28, 1, true).translate(0, 0.5, 0), columnMaterial(), MAX_COLUMNS, {}, 3);
    this.wardGlow = new GlowBatch(scene, wardGeometry(), wardMaterial(), MAX_WARDS, { wardHit: 4, wardGrow: 1, fade: 1 }, 4);
  }

  /** A skill goes off. Ultimates get the full descent; everything else a rune circle. */
  cast(skill: string, x: number, z: number, radius: number, colorOf: (fx: string) => number): void {
    const def = SKILLS.get(skill), fx = def?.fx ?? '';
    if (ULTIMATES.has(skill)) {
      const omen = OMENS[fx] ?? { relic: 'none', color: colorOf(fx), ward: false };
      this.descend({ ...omen, relic: OWN_RELIC[skill] ?? omen.relic }, x, z, radius);
    } else this.circle(x, z, Math.max(1.6, Math.min(12, radius)), colorOf(fx), 1.1);
  }

  circle(x: number, z: number, radius: number, color: number, life: number, y = 0.18): void {
    if (this.circles.length >= MAX_CIRCLES) return;
    this.circles.push({ x, y, z, color: new Color(color), age: 0, life, radius, turn: 0, spin: Math.random() < 0.5 ? 0.7 : -0.7 });
  }

  /** A shaft of light standing on the ground. */
  column(x: number, z: number, radius: number, height: number, color: number, life: number, strength = 0.6): Column {
    const c: Column = { x, z, color: new Color(color), age: 0, life, radius, height, strength };
    if (this.columns.length < MAX_COLUMNS) this.columns.push(c);
    return c;
  }

  /** A honeycomb ward over a patch of ground, or over the whole castle. */
  ward(x: number, z: number, radius: number, color: number, life: number): void {
    // Overlapping wards would add up to a white glare, so a new one takes the place of the old.
    for (const w of this.wards) if (Math.hypot(w.x - x, w.z - z) < Math.max(radius, w.radius) * 0.8) w.life = Math.min(w.life, w.age + 0.25);
    if (this.wards.length >= MAX_WARDS) return;
    this.wards.push({ x, z, color: new Color(color), age: 0, life, radius, hit: 9, at: new Vector3(0, 0, 1) });
  }

  private descend(omen: Omen, x: number, z: number, radius: number): void {
    const root = new Group();
    root.position.set(x, surfaceY(x, z), z);
    const column = this.column(x, z, radius * 0.62, 95, omen.color, HOVER + FALL + STAY + FADE, 0.5);
    let relic: Group | null = null;
    if (omen.relic !== 'none') {
      let geo = this.relics.get(omen.relic);
      if (!geo) this.relics.set(omen.relic, geo = fuse(relicFigure(omen.relic).parts, 'static'));
      relic = new Group();
      relic.add(new Mesh(geo, this.relicBody), new Mesh(geo, INK));
      relic.rotation.y = 0.25;
      root.add(relic);
    }
    this.scene.add(root);
    this.descents.push({ root, relic, column, age: 0, x, z, radius, color: omen.color, landed: false });
    this.circle(x, z, radius, omen.color, HOVER + STAY + FADE, 0.2);
    if (omen.ward) this.ward(x, z, radius, omen.color, 5);
  }

  update(dt: number): void {
    const alive = <T extends { age: number; life: number }>(list: T[]): T[] => list.filter(o => (o.age += dt) < o.life);
    this.circles = alive(this.circles);
    this.circleGlow.begin();
    for (const c of this.circles) {
      const open = c.radius * (1 - (1 - Math.min(1, c.age * 4)) ** 3);
      c.turn += c.spin * dt;
      const i = this.circleGlow.add(this.p.set(c.x, c.y, c.z), this.q.setFromAxisAngle(UP, c.turn), this.s.setScalar(open), c.color, 1);
      this.circleGlow.set('fade', i, Math.min(1, (c.life - c.age) * 3) * 0.92);
    }
    this.circleGlow.end();

    this.wards = alive(this.wards);
    this.wardGlow.begin();
    for (const w of this.wards) {
      w.hit += dt;
      if (w.hit > 1.1) {
        w.hit = 0;
        const a = Math.random() * Math.PI * 2, y = 0.1 + Math.random() * 0.5, r = Math.sqrt(1 - y * y);
        w.at.set(Math.sin(a) * r, y, Math.cos(a) * r);
      }
      const i = this.wardGlow.add(this.p.set(w.x, surfaceY(w.x, w.z), w.z), this.q.identity(), this.s.set(w.radius, w.radius * 0.72, w.radius), w.color, 1);
      this.wardGlow.set('fade', i, Math.min(1, (w.life - w.age) * 2));
      this.wardGlow.set('wardHit', i, w.at.x, w.at.y, w.at.z, w.hit);
      this.wardGlow.set('wardGrow', i, Math.min(1, w.age * 1.8));
    }
    this.wardGlow.end();

    this.haloGlow.begin();
    for (let i = this.descents.length - 1; i >= 0; i--) {
      const d = this.descents[i], end = HOVER + FALL + STAY;
      d.age += dt;
      if (d.age >= end + FADE) { this.scene.remove(d.root); this.descents.splice(i, 1); continue; }
      if (d.relic) {
        // It hangs in the light long enough to be seen, then drops all at once.
        const fade = Math.min(1, (end + FADE - d.age) / FADE), drop = Math.max(0, Math.min(1, (d.age - HOVER) / FALL));
        const size = Math.min(1, 0.4 + d.age * 1.6) * (0.2 + 0.8 * fade);
        d.relic.position.y = (HANG - d.age * 3) * (1 - drop * drop) - drop * 1.6;
        d.relic.scale.setScalar(size);
        HALOS.forEach(([y, r], k) => {
          this.q.setFromEuler(this.e.set(Math.sin(d.age * 2 + k) * 0.25, 0, Math.cos(d.age * 1.7 + k) * 0.25));
          this.haloGlow.add(this.p.set(d.x, d.root.position.y + d.relic!.position.y + y * size, d.z), this.q, this.s.setScalar(r * size), d.column.color, 1);
        });
      }
      if (!d.landed && d.age >= HOVER + FALL) {
        d.landed = true;
        d.column.strength = 0.75;
        this.onLand(d.x, d.z, d.radius, d.color);
      }
    }
    this.haloGlow.end();

    this.columns = alive(this.columns);
    this.columnGlow.begin();
    for (const c of this.columns) {
      this.columnGlow.add(this.p.set(c.x, surfaceY(c.x, c.z), c.z), this.q.identity(), this.s.set(c.radius, c.height, c.radius), c.color, c.strength * Math.min(1, c.age * 2.5) * Math.min(1, (c.life - c.age) / FADE));
    }
    this.columnGlow.end();
  }

  clear(): void {
    for (const c of this.circles) c.age = 1e3;
    for (const w of this.wards) w.age = 1e3;
    for (const c of this.columns) c.age = 1e3;
    for (const d of this.descents) d.age = 1e3;
  }
}
