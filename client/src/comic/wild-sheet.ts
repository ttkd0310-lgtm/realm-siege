// A look at the cave and the singing stone on their own. Not part of the game bundle.
import { AmbientLight, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from 'three';
import { comic, installComicBands } from './comic-shading.ts';
import { makeLair, makeSongStone } from './wild-models.ts';

installComicBands();
const renderer = new WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, stencil: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = NeutralToneMapping;
renderer.setClearColor(0x86b2d8);
const scene = new Scene(), camera = new PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 300), sun = new DirectionalLight(0xfff1d6, 2.6);
sun.position.set(-60, 120, 70);
comic.sun.value.copy(sun.position).normalize();
scene.add(sun, new HemisphereLight(0xcfe4ff, 0x6a5a8a, 1.3), new AmbientLight(0xffffff, 0.2), new Mesh(new PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: 0x7ea65a })));
const full = makeLair(), empty = makeLair(), stone = makeSongStone();
empty.setCleared(true);
full.root.position.x = -8;
empty.root.position.x = 8;
stone.position.set(0, 0, 9);
scene.add(full.root, empty.root, stone);
camera.position.set(0, 13, 34);
camera.lookAt(0, 2.5, 0);
renderer.render(scene, camera);
