/* Logo 3D : le logo extrudé, la bande démo joue sur sa face avant.
   Il suit la souris, se fait tourner au glisser, change de matière avec l'ambiance.
   Si WebGL n'est pas disponible, le logo 2D (CSS) reste affiché. */
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const viewer = document.getElementById('viewer');
const canvas = document.getElementById('logo3d');
const video = document.getElementById('reel');
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

try {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 10, 6000);
  camera.position.set(0, 0, 2150);

  /* Géométrie : le SVG du logo (628 x 758) extrudé avec un biseau doux */
  const svgText = await (await fetch('assets/logo/logo.svg')).text();
  const shapes = new SVGLoader().parse(svgText).paths.flatMap(p => SVGLoader.createShapes(p));
  const geo = new THREE.ExtrudeGeometry(shapes, { depth: 64, bevelEnabled: true, bevelThickness: 12, bevelSize: 8, bevelSegments: 8, curveSegments: 6 });
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 628, 1 - pos.getY(i) / 758);
  geo.translate(-314, -379, -32);
  geo.rotateX(Math.PI); // SVG (y vers le bas) -> 3D, sans retourner les faces
  geo.computeVertexNormals();

  /* Matières : face = la vidéo, tranche = nacre (Aube) ou métal (Nuit) */
  const tex = new THREE.VideoTexture(video);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshPhysicalMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.4, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 });
  const side = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.1 });
  const looks = {
    aube: { color: 0xfff6ea, metalness: 0.15, roughness: 0.25, iridescence: 1, iridescenceIOR: 1.35, envMapIntensity: 1.1 },
    nuit: { color: 0xbdbdbd, metalness: 1, roughness: 0.28, iridescence: 0, iridescenceIOR: 1.3, envMapIntensity: 1 }
  };
  const applyMode = m => { const { color, ...rest } = looks[m] || looks.aube; Object.assign(side, rest); side.color.set(color); side.needsUpdate = true; };
  applyMode(root.dataset.mode);
  document.addEventListener('ambiance', e => applyMode(e.detail));

  const logo = new THREE.Mesh(geo, [face, side]);
  const pivot = new THREE.Group();
  pivot.add(logo);
  scene.add(pivot);

  /* Lumière qui suit la souris + douce lumière de remplissage */
  const key = new THREE.PointLight(0xfff0d8, 1.6, 0, 0);
  key.position.set(0, 0, 900);
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.35));

  /* Taille du canvas */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  /* Interaction : inclinaison vers la souris, glisser pour faire tourner (avec inertie) */
  let mx = 0, my = 0, rx = 0, ry = 0, spin = 0, spinV = 0, dragX = null, t = 0;
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
    if (dragX !== null) { spinV = (e.clientX - dragX) * 0.012; dragX = e.clientX; }
  }, { passive: true });
  canvas.addEventListener('pointerdown', e => { dragX = e.clientX; spinV = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grabbing'); });
  const release = () => { dragX = null; canvas.classList.remove('grabbing'); };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(viewer);

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    t += 0.016;
    rx += (my - rx) * 0.06; ry += (mx - ry) * 0.06;
    spin += spinV;
    if (dragX === null) {
      spinV *= 0.95;
      if (Math.abs(spinV) < 0.002) spin += (Math.round(spin / (2 * Math.PI)) * 2 * Math.PI - spin) * 0.03;
    }
    const s = Math.min(scrollY / innerHeight, 1);
    const idle = reduce ? 0 : 1;
    pivot.rotation.y = ry * 0.7 + spin + Math.sin(t * 0.5) * 0.06 * idle;
    pivot.rotation.x = rx * 0.5 + Math.cos(t * 0.4) * 0.04 * idle + s * 0.5;
    pivot.position.y = Math.sin(t * 0.8) * 10 * idle;
    pivot.scale.setScalar(1 - s * 0.12);
    key.position.set(mx * 1600, -my * 1600, 900);
    renderer.render(scene, camera);
  }
  frame();
  viewer.classList.add('is3d');
} catch (err) {
  console.warn('Logo 3D indisponible, logo 2D conservé.', err);
}
