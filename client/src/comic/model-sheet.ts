// A contact sheet of every model, for checking shapes while sculpting. Not part of the game bundle.
import {
  AmbientLight, Color, DirectionalLight, HemisphereLight, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, NeutralToneMapping,
  PerspectiveCamera, PlaneGeometry, Quaternion, Scene, Vector3, WebGLRenderer,
} from 'three';
import { ACTORS } from '../../../shared/actor-catalog.ts';
import { suppleness } from '../body-motion.ts';
import { bodyMaterial, comic, inkMaterial, installComicBands, shadeMaterial } from './comic-shading.ts';
import { rankGear, TROOP_IDS, troopGeometry } from './troop-catalog.ts';
import { CREATURE_IDS, spawnCreature } from '../creatures/creature-renderer.ts';

installComicBands();
const query = new URLSearchParams(location.search);
const ids = (query.get('ids')?.split(',') ?? [...TROOP_IDS, ...CREATURE_IDS]).flatMap(k => [...TROOP_IDS, ...CREATURE_IDS].filter(id => id.startsWith(k)))
  // A strip shows every model once per column, at successive moments of a walk or a blow.
  .flatMap(id => query.has('strip') ? Array<string>(Number(query.get('cols') ?? 8)).fill(id) : [id]);
const rank = Number(query.get('rank') ?? 0);
const cols = Number(query.get('cols') ?? 8), pitch = Number(query.get('pitch') ?? 0.28), turn = Number(query.get('turn') ?? 0.5), act = Number(query.get('act') ?? 0), move = Number(query.get('move') ?? 0);
const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = NeutralToneMapping;
renderer.setClearColor(0x86b2d8);
renderer.autoClear = false;
renderer.clear();
const rows = Math.ceil(ids.length / cols), cw = innerWidth / cols, ch = innerHeight / rows;
const sun = new DirectionalLight(0xfff1d6, 2.6);
sun.position.set(-60, 120, 70);
const body = bodyMaterial(true), ink = inkMaterial(true), shade = shadeMaterial(true), ground = new MeshLambertMaterial({ color: 0x7ea65a });
const out: string[] = [];
const strip = query.get('strip');
ids.forEach((id, i) => {
  const k = (i % cols) / cols, phase = strip === 'walk' ? k * Math.PI * 2 : Number(query.get('phase') ?? 1.6);
  // Rest, weapon highest, weapon lowest, rest.
  const beat = strip === 'blow' ? (k < 0.4 ? -k / 0.4 : k < 0.6 ? -1 + (k - 0.4) * 10 : 1 - (k - 0.6) / 0.4) : Number(query.get('beat') ?? 1);
  const blow = strip === 'blow' ? (k < 0.4 ? 2.43 + (4.71 - 2.43) * k / 0.4 : k < 0.6 ? 4.71 + 3.14 * (k - 0.4) / 0.2 : 7.85 + 0.86 * (k - 0.6) / 0.4) / 0.8 : Number(query.get('blow') ?? 1.6);
  const def = Object.values(ACTORS).find(a => a?.id === id) ?? { ...Object.values(ACTORS)[0], id };
  const scene = new Scene(), camera = new PerspectiveCamera(24, cw / ch, 0.1, 100);
  const floor = new Mesh(new PlaneGeometry(30, 30).rotateX(-Math.PI / 2), ground);
  scene.add(sun, new HemisphereLight(0xcfe4ff, 0x6a5a8a, 1.3), new AmbientLight(0xffffff, 0.2), floor);
  let tall = 2.2, tris = 0;
  if (TROOP_IDS.includes(id)) {
    for (const geo of [troopGeometry(def), rankGear(def, rank)]) {
      if (!geo) continue;
      geo.setAttribute('act', new InstancedBufferAttribute(new Float32Array([phase, move, act]), 3));
      geo.setAttribute('mood', new InstancedBufferAttribute(new Float32Array([blow, Number(query.get('hurt') ?? 0), suppleness(id), 0]), 4));
      for (const m of [body, ink, shade]) {
        const mesh = new InstancedMesh(geo, m, 1);
        mesh.setMatrixAt(0, new Matrix4().compose(new Vector3(), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn), new Vector3(1, 1, 1)));
        if (m === body) mesh.setColorAt(0, new Color(1, 1, 1));
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      geo.computeBoundingBox();
      tall = Math.max(tall, geo.boundingBox!.max.y);
      tris += geo.index!.count / 3;
    }
  } else {
    const c = spawnCreature(def, Math.min(2, rank));
    for (const a of c.rig.animators) a({ time: 1.2, moving: move > 0, gait: move, stride: phase / 3, attacking: act > 0, beat, airborne: !!def.flying && !query.has('land') });
    c.rig.root.rotation.y = turn;
    scene.add(c.rig.root);
    tall = c.rig.height * 1.75;
    tris = c.mesh.geometry.index!.count / 3;
  }
  const d = tall * 2.75;
  camera.position.set(0, tall * 0.5 + Math.sin(pitch) * d, Math.cos(pitch) * d);
  camera.lookAt(0, tall * 0.47, 0);
  comic.sun.value.copy(sun.position).normalize();
  const x = (i % cols) * cw, y = innerHeight - (Math.floor(i / cols) + 1) * ch;
  renderer.setViewport(x, y, cw, ch);
  renderer.setScissor(x, y, cw, ch);
  renderer.setScissorTest(true);
  renderer.clear();
  renderer.render(scene, camera);
  out.push(`${id} ${tris}`);
  const label = document.createElement('span');
  label.textContent = `${id} ${tris}`;
  label.style.cssText = `position:absolute;left:${x + 4}px;top:${Math.floor(i / cols) * ch + 2}px;font:11px sans-serif`;
  document.body.append(label);
});
Object.assign(window, { sheet: out });
