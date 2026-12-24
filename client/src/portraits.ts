// Portraits for the interface, photographed from the real 3D models, so a button always shows
// exactly what will stand on the field. A picture is taken the first time it is asked for, one
// at a time while the game is idle, and reaches every element marked for it through a style rule.
import { Box3, Color, DirectionalLight, Group, HemisphereLight, Mesh, NeutralToneMapping, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { findActor } from '../../shared/actor-catalog.ts';
import type { FactionId } from '../../shared/actor-types.ts';
import type { BuildingKind } from '../../shared/building-catalog.ts';
import { supportBuilding } from './comic/building-models.ts';
import { BODY, INK } from './comic/comic-shading.ts';
import { rankGear, troopGeometry } from './comic/troop-catalog.ts';
import { CREATURE_IDS, spawnCreature } from './creatures/creature-renderer.ts';
import { comicMesh } from './model-bake.ts';

const SIZE = 144;
/** The second canvas is let go after this long without work. */
const IDLE_MS = 6000;

const asked = new Set<string>();
const queue: string[] = [];
let studio: { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera } | null = null;
let sheet: CSSStyleSheet | null = null;
let timer = 0;

/** Markup for a picture: `unit:<id>[:<rank>]` or `house:<kind>:<faction>:<level>`. */
export function portrait(key: string, cls = ''): string {
  if (!asked.has(key)) {
    asked.add(key);
    queue.push(key);
    schedule(60);
  }
  return `<span class="pic ${cls}" data-pic="${key}"></span>`;
}

function schedule(ms: number): void {
  clearTimeout(timer);
  timer = window.setTimeout(work, ms);
}

function openStudio(): NonNullable<typeof studio> {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene(), sun = new DirectionalLight(0xfff0d8, 2.9);
  sun.position.set(-3, 5, 6);
  scene.add(sun, new HemisphereLight(0xdfe9ff, 0x7a6a90, 1.35));
  return { renderer, scene, camera: new PerspectiveCamera(26, 1, 0.1, 400) };
}

/** The model to photograph and how much of its height to show, from the top down. */
function subject(key: string): { model: Group; show: number } | null {
  const [type, id, variant, level] = key.split(':'), model = new Group();
  if (type === 'house') {
    model.add(comicMesh(`${id}:${variant}:${level}`, () => supportBuilding(id as BuildingKind, variant as FactionId, Number(level)).parts));
    return { model, show: 1 };
  }
  const def = findActor(id);
  if (!def) return null;
  const rank = Number(variant ?? 0);
  if (CREATURE_IDS.includes(id)) {
    const { rig } = spawnCreature(def, rank);
    for (const animate of rig.animators) animate({ time: 0.6, moving: false, attacking: false, airborne: false });
    model.add(rig.root);
    return { model, show: 0.8 };
  }
  const extra = rankGear(def, rank);
  if (extra) model.add(new Mesh(extra, BODY), new Mesh(extra, INK));
  const geo = troopGeometry(def);
  model.add(new Mesh(geo, BODY), new Mesh(geo, INK));
  return { model, show: def.id.startsWith('m_') || def.scale > 1.4 ? 0.95 : 0.66 };
}

function work(): void {
  const key = queue.shift();
  if (!key) {
    if (studio) { studio.renderer.dispose(); studio.renderer.forceContextLoss(); studio = null; }
    return;
  }
  try {
    studio ??= openStudio();
    const { renderer, scene, camera } = studio, shot = subject(key);
    if (shot) {
      const { model, show } = shot;
      model.rotation.y = -0.42;
      scene.add(model);
      model.updateMatrixWorld(true);
      const box = new Box3().setFromObject(model), size = box.getSize(new Vector3()), mid = box.getCenter(new Vector3());
      // A beast much wider than tall is mostly wings: come close to its body and let them run out.
      const winged = size.x > size.y * 1.6 && !key.startsWith('house');
      if (winged) mid.x = 0;
      // Wings and long weapons may run out of the frame; the body may not.
      const tall = Math.max(size.y * show, Math.min(size.x, size.z * 1.2) * (key.startsWith('house') ? 1.05 : winged ? 0.36 : 0.62));
      mid.y = key.startsWith('house') ? mid.y : box.max.y - (size.y * show) / 2;
      const far = (tall * 0.56) / Math.tan((camera.fov * Math.PI) / 360) + size.z * 0.3, pitch = key.startsWith('house') ? 0.5 : 0.12;
      camera.position.set(mid.x, mid.y + Math.sin(pitch) * far, mid.z + Math.cos(pitch) * far);
      camera.lookAt(mid);
      renderer.setClearColor(new Color(0), 0);
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      scene.remove(model);
      if (!sheet) { sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
      sheet.insertRule(`[data-pic="${CSS.escape(key)}"]{background-image:url(${url})}`);
    }
  } catch (err) {
    console.warn('visual.portrait_failed', { key, error: String(err) });
  }
  schedule(queue.length ? 40 : IDLE_MS);
}
