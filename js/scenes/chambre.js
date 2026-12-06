/* Décor 2 : ma chambre. On y entre par la fenêtre, qui donne sur le lac.
   Le bureau et l'écran de montage, mes photos d'oiseaux au mur, la guirlande lumineuse, les étagères de cassettes,
   l'arbre à chat avec le chat, la raquette et les balles, la plante, le tapis, et un rayon de soleil
   qui entre par la fenêtre avec la poussière qui danse dedans. Les ombres sont calculées une seule fois. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const FLOOR = -300, CEIL = FLOOR + 920;
/* La fenêtre (centre de l'ouverture) et le centre de la visionneuse de l'écran de montage, repère de la chambre */
export const WINDOW = { x: -260, y: 260, z: -510 };
export const SCREEN = { x: 250, y: 124, z: -419 };

/* petites textures dessinées en niveaux de gris : la couleur vient du matériau (et passe au gris la nuit) */
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

export function buildChambre(night, logoImg) {
  const g = new THREE.Group();
  const mats = [];
  const M = (aube, nuit, o = {}) => {
    const m = o.basic ? new THREE.MeshBasicMaterial({ color: aube, map: o.map || null, transparent: !!o.transparent, side: o.side || THREE.FrontSide })
      : new THREE.MeshLambertMaterial({ color: aube, map: o.map || null, side: o.side || THREE.FrontSide, transparent: !!o.transparent, alphaTest: o.alphaTest || 0 });
    mats.push({ m, a: new THREE.Color(aube), n: new THREE.Color(nuit) });
    return m;
  };
  const meshes = [];
  const add = (geo, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); meshes.push(o); return o; };
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const rbox = (w, h, d, r, mat, x, y, z, parent) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.1, h / 2 - 0.1, d / 2 - 0.1)), mat, x, y, z, parent);
  const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 24) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);
  const sph = (r, mat, x, y, z, parent, ws = 20, hs = 14) => add(new THREE.SphereGeometry(r, ws, hs), mat, x, y, z, parent);

  /* ---------- Lumières ---------- */
  const hemi = new THREE.HemisphereLight('#ffffff', '#b9a8e8', 1.25);
  // le soleil entre par la fenêtre : c'est lui qui porte les ombres
  const sunDir = new THREE.Vector3(0.22, -1, 0.85).normalize();
  const sunTarget = new THREE.Vector3(-200, FLOOR, -40);
  const sun = new THREE.DirectionalLight('#ffe3c8', 2.4);
  sun.position.copy(sunTarget).addScaledVector(sunDir, -2200);
  sun.target.position.copy(sunTarget);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -950, right: 950, top: 950, bottom: -950, near: 10, far: 4200 });
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 1.5; sun.shadow.radius = 4;
  const fill = new THREE.DirectionalLight('#f1e9ff', 0.55); fill.position.set(500, 500, 900);
  const lampLight = new THREE.PointLight('#ffd59a', 1.6, 700, 0);   // la lampe de bureau
  lampLight.position.set(50, FLOOR + 360, -360);
  const pendLight = new THREE.PointLight('#ffe7c2', 0.6, 900, 0);    // la suspension
  pendLight.position.set(60, CEIL - 260, 80);
  g.add(hemi, sun, sun.target, fill, lampLight, pendLight);

  /* ---------- Textures ---------- */
  const woodTex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    const pw = 64;
    for (let x = 0; x < w; x += pw) {
      let y = -rnd(0, 200);
      while (y < h) {
        const len = rnd(180, 340), v = rnd(225, 250) | 0;
        c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x + 1, y + 1, pw - 2, len - 2);
        c.strokeStyle = 'rgba(0,0,0,.06)'; c.lineWidth = 1;
        for (let k = 0; k < 5; k++) { c.beginPath(); const gx = x + rnd(6, pw - 6); c.moveTo(gx, y); c.bezierCurveTo(gx + rnd(-4, 4), y + len * 0.3, gx + rnd(-4, 4), y + len * 0.6, gx + rnd(-3, 3), y + len); c.stroke(); }
        y += len;
      }
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, 0, 1.5, h);
    }
  }, 3, 2);
  const wallTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { c.fillStyle = 'rgba(0,0,0,.025)'; c.fillRect(x, 0, 12, h); }
    for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(0,0,0,${rnd(0, 0.03)})`; c.fillRect(rnd(0, w), rnd(0, h), 1.5, 1.5); }
  }, 6, 3);
  const rugTex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    const cx = w / 2;
    [[250, 235], [222, 255], [200, 215], [150, 255], [126, 200], [70, 255], [46, 225]].forEach(([r, v]) => { c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.arc(cx, cx, r, 0, 7); c.fill(); });
    c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 2;
    for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; c.beginPath(); c.moveTo(cx + Math.cos(a) * 160, cx + Math.sin(a) * 160); c.lineTo(cx + Math.cos(a) * 195, cx + Math.sin(a) * 195); c.stroke(); }
    for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(0,0,0,${rnd(0, 0.04)})`; c.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
  });

  /* ---------- La pièce, fermée : on y entre par la fenêtre ---------- */
  const wallA = M('#cdc2f1', '#161616', { map: wallTex }), wallB = M('#c2b5ee', '#121212', { map: wallTex });
  const panel = M('#f1ecfb', '#1d1d1d'), trim = M('#ffffff', '#2c2c2c');
  const floorM = M('#e8cfb6', '#1e1e1e', { map: woodTex }), ceilM = M('#ece6fa', '#0c0c0c');
  box(1400, 20, 1000, floorM, 0, FLOOR - 10, 0);
  box(1440, 20, 1040, ceilM, 0, CEIL + 10, 0);
  const wx0 = WINDOW.x - 180, wx1 = WINDOW.x + 180, wy0 = WINDOW.y - 150, wy1 = WINDOW.y + 150;
  box(wx0 + 720, 920, 20, wallA, (-720 + wx0) / 2, FLOOR + 460, -510);
  box(720 - wx1, 920, 20, wallA, (720 + wx1) / 2, FLOOR + 460, -510);
  box(360, wy0 - FLOOR, 20, wallA, WINDOW.x, (FLOOR + wy0) / 2, -510);
  box(360, CEIL - wy1, 20, wallA, WINDOW.x, (wy1 + CEIL) / 2, -510);
  box(20, 920, 1040, wallB, -710, FLOOR + 460, 0);
  box(20, 920, 1040, wallB, 710, FLOOR + 460, 0);
  box(1440, 920, 20, wallA, 0, FLOOR + 460, 510);
  // soubassement en panneaux, cimaise et plinthes
  const WH = 250;
  box(1396, WH, 6, panel, 0, FLOOR + WH / 2, -497);
  box(6, WH, 996, panel, -697, FLOOR + WH / 2, 0);
  box(6, WH, 996, panel, 697, FLOOR + WH / 2, 0);
  for (let x = -640; x < 700; x += 160) rbox(120, WH - 70, 4, 2, trim, x, FLOOR + WH / 2, -493);
  for (let z = -440; z < 500; z += 160) rbox(4, WH - 70, 120, 2, trim, -693, FLOOR + WH / 2, z);
  box(1400, 10, 14, trim, 0, FLOOR + WH + 4, -494); box(14, 10, 1000, trim, -694, FLOOR + WH + 4, 0);
  box(1400, 22, 10, trim, 0, FLOOR + 11, -492); box(10, 22, 1000, trim, -692, FLOOR + 11, 0);
  box(1400, 16, 16, trim, 0, CEIL - 8, -494); box(16, 16, 1000, trim, -694, CEIL - 8, 0);

  /* Tapis rond */
  const rug = add(new THREE.CircleGeometry(300, 64), M('#f2b9cf', '#2a2a2a', { map: rugTex }), 20, FLOOR + 1, 150);
  rug.rotation.x = -Math.PI / 2;

  /* ---------- Fenêtre : cadre, rebord, rideaux ; derrière, le vrai lac ---------- */
  const frame = M('#ffffff', '#3a3a3a');
  rbox(392, 18, 34, 4, frame, WINDOW.x, wy1 + 9, -500); rbox(392, 18, 34, 4, frame, WINDOW.x, wy0 - 9, -500);
  rbox(18, 318, 34, 4, frame, wx0 - 9, WINDOW.y, -500); rbox(18, 318, 34, 4, frame, wx1 + 9, WINDOW.y, -500);
  rbox(420, 16, 70, 5, frame, WINDOW.x, wy0 - 16, -470);
  // un petit cactus et une pile de livres sur le rebord
  const potM = M('#e98e72', '#454545'), green = M('#6aa57a', '#7a7a7a');
  cyl(16, 12, 26, potM, WINDOW.x - 140, wy0 + 5, -462); const cac = sph(14, green, WINDOW.x - 140, wy0 + 30, -462); cac.scale.y = 1.6;
  rbox(70, 12, 50, 2, M('#a99bff', '#777777'), WINDOW.x + 130, wy0 - 2, -462); rbox(62, 10, 46, 2, M('#62c2d4', '#999999'), WINDOW.x + 132, wy0 + 9, -462);
  // tringle et rideaux ondulés
  cyl(4, 4, 620, trim, WINDOW.x, wy1 + 70, -480).rotation.z = Math.PI / 2;
  const curtainM = M('#fbf3fb', '#2a2a2a', { side: THREE.DoubleSide });
  [-1, 1].forEach(sd => {
    const geo = new THREE.PlaneGeometry(120, 470, 24, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 0.16 + sd) * 9 * (0.6 + 0.4 * (y + 235) / 470)); p.setX(i, x * (0.75 + 0.25 * (y + 235) / 470)); }
    geo.computeVertexNormals();
    const c = add(geo, curtainM, WINDOW.x + sd * 250, wy1 + 70 - 235, -478);
    c.castShadow = c.receiveShadow = false;
  });

  /* ---------- Rayon de soleil et poussière ---------- */
  const wc = [[wx0, wy0], [wx1, wy0], [wx1, wy1], [wx0, wy1]].map(([x, y]) => new THREE.Vector3(x, y, -500));
  const fc = wc.map(v => v.clone().addScaledVector(sunDir, (v.y - FLOOR) / -sunDir.y));
  const bp = [], buv = [], bi = [];
  for (let i = 0; i < 4; i++) {
    const a = wc[i], b = wc[(i + 1) % 4], c = fc[(i + 1) % 4], d = fc[i], o = i * 4;
    bp.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
    buv.push(0, 0, 1, 0, 1, 1, 0, 1);
    bi.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  beamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(buv, 2));
  beamGeo.setIndex(bi);
  const beamU = { uNight: night, uTime: { value: 0 } };
  const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uNight, uTime; varying vec2 vUv;
      void main(){
        float edge = sin(vUv.x * 3.1416);
        float flick = .85 + .15 * sin(uTime * .7 + vUv.x * 4.);
        float a = (1. - vUv.y * .55) * edge * edge * .085 * flick;
        vec3 c = mix(vec3(1., .86, .66), vec3(.75, .8, 1.), uNight);
        gl_FragColor = vec4(c * a, 1.);
      }`
  }));
  beam.renderOrder = 20; g.add(beam);
  const dustN = 260, dp = [], ds = [];
  for (let i = 0; i < dustN; i++) {
    const t = Math.random(), u = Math.random(), v = Math.random();
    const a = wc[0].clone().lerp(wc[1], u).lerp(wc[3].clone().lerp(wc[2], u), v);
    const p = a.addScaledVector(sunDir, t * (a.y - FLOOR) / -sunDir.y);
    dp.push(p.x, p.y, p.z); ds.push(Math.random());
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
  dustGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(ds, 1));
  const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * .3 + aSeed * 40.) * 14.; p.y += sin(uTime * .21 + aSeed * 17.) * 18.; p.z += cos(uTime * .25 + aSeed * 23.) * 12.;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(900. / -mv.z * (.6 + aSeed), 1., 6.);
        vA = .35 + .65 * fract(aSeed * 7.3 + uTime * .1);
      }`,
    fragmentShader: `uniform float uNight; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; float a = smoothstep(.5, 0., d) * vA * .55;
        gl_FragColor = vec4(mix(vec3(1., .92, .78), vec3(.85, .9, 1.), uNight) * a, 1.); }`
  }));
  dust.frustumCulled = false; dust.renderOrder = 21; g.add(dust);

  /* ---------- Guirlande lumineuse le long du mur du fond et du mur de gauche ---------- */
  const bulbs = [];
  const garland = (a, b, sag, n) => {
    for (let i = 0; i <= n; i++) { const t = i / n; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; bulbs.push(p); }
  };
  garland(new THREE.Vector3(-690, CEIL - 40, -488), new THREE.Vector3(-60, CEIL - 40, -488), 70, 16);
  garland(new THREE.Vector3(-60, CEIL - 40, -488), new THREE.Vector3(690, CEIL - 40, -488), 80, 18);
  garland(new THREE.Vector3(-688, CEIL - 40, -480), new THREE.Vector3(-688, CEIL - 40, 480), 90, 22);
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(bulbs), new THREE.LineBasicMaterial({ color: '#4b4f6e', transparent: true, opacity: 0.5 }));
  g.add(wire);
  const bulbGeo = new THREE.BufferGeometry().setFromPoints(bulbs);
  bulbGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(bulbs.map(() => Math.random()), 1));
  const bulbPts = new THREE.Points(bulbGeo, new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA, vS;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(5200. / -mv.z, 3., 40.); vA = .7 + .3 * sin(uTime * 1.6 + aSeed * 30.); vS = aSeed; }`,
    fragmentShader: `uniform float uNight; varying float vA, vS;
      void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard;
        float core = smoothstep(.16, .05, d), halo = smoothstep(.5, 0., d) * mix(.35, .75, uNight);
        vec3 warm = mix(vec3(1., .82, .55), vec3(1., .7, .8), step(.6, vS));
        vec3 c = mix(warm, vec3(1.), uNight);
        float a = (core + halo * halo) * vA;
        gl_FragColor = vec4(c * a, 1.); }`
  }));
  bulbPts.frustumCulled = false; bulbPts.renderOrder = 22; g.add(bulbPts);

  /* ---------- Suspension au plafond ---------- */
  const lampM = M('#e2bd62', '#bdbdbd');
  cyl(1.5, 1.5, 200, M('#3b3f5c', '#555555'), 60, CEIL - 100, 80);
  const pend = cyl(30, 80, 70, lampM, 60, CEIL - 230, 80, g, 32); pend.material = lampM;
  const bulbM = M('#fff3c4', '#ffffff', { basic: true }); sph(16, bulbM, 60, CEIL - 262, 80);

  /* ---------- Bureau, écran de montage, clavier, tour ---------- */
  const desk = M('#fbf7fd', '#2b2b2b'), wood = M('#e7c9a6', '#3a3a3a', { map: woodTex }), dark = M('#262b45', '#3a3a3a');
  rbox(570, 24, 260, 6, wood, 250, FLOOR + 230, -360);
  [[-260, -110], [260, -110], [-260, 110], [260, 110]].forEach(([x, z]) => rbox(18, 220, 18, 4, desk, 250 + x * 0.95, FLOOR + 110, -360 + z * 0.9));
  rbox(150, 150, 220, 6, desk, 60, FLOOR + 140, -360);        // caisson à tiroirs
  [0, 1, 2].forEach(i => { rbox(130, 40, 4, 3, panel, 60, FLOOR + 100 + i * 46, -248); rbox(40, 6, 6, 2, lampM, 60, FLOOR + 100 + i * 46, -244); });
  rbox(26, 80, 26, 6, dark, 250, FLOOR + 280, -425);
  rbox(110, 10, 70, 4, dark, 250, FLOOR + 246, -420);
  rbox(322, 192, 16, 6, dark, 250, FLOOR + 390, -429);
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 300;
  const sg = sc.getContext('2d');
  const cols = ['#e0505f', '#a99bff', '#e2bd62', '#62c2d4', '#86c48f', '#f08a6c'];
  const clips = [];
  for (let tr = 0; tr < 4; tr++) { let x = 20; while (x < 500) { const w = 30 + Math.random() * 90; clips.push([x, 190 + tr * 26, Math.min(w, 500 - x), cols[(tr * 3 + Math.floor(x)) % cols.length]]); x += w + 6; } }
  /* La visionneuse montre le court vu du dessus : c'est par là qu'on y plonge */
  const drawScreen = nv => {
    sg.fillStyle = nv ? '#0a0a0a' : '#14172a'; sg.fillRect(0, 0, 512, 300);
    const vx = 96, vy = 12, vw = 320, vh = 160;
    if (nv) { sg.fillStyle = '#000'; sg.fillRect(vx, vy, vw, vh); }
    else {
      const grd = sg.createLinearGradient(0, vy, 0, vy + vh); grd.addColorStop(0, '#9fc4ef'); grd.addColorStop(0.48, '#c9bdf1'); grd.addColorStop(0.85, '#f4e2ee'); grd.addColorStop(1, '#ebe6f5');
      sg.fillStyle = grd; sg.fillRect(vx, vy, vw, vh);
    }
    const ch = 107, cw = ch * 658 / 1426, cx = vx + vw / 2, cy = vy + vh / 2, sw = cw * 494 / 658, sv = ch * 768 / 1426;
    sg.fillStyle = nv ? 'rgba(255,255,255,.06)' : 'rgba(107,128,219,.32)'; sg.fillRect(cx - cw / 2, cy - ch / 2, cw, ch);
    sg.strokeStyle = nv ? '#ededed' : '#ffffff'; sg.lineWidth = 1.2;
    sg.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch); sg.strokeRect(cx - sw / 2, cy - ch / 2, sw, ch);
    sg.beginPath(); sg.moveTo(cx - sw / 2, cy - sv / 2); sg.lineTo(cx + sw / 2, cy - sv / 2); sg.moveTo(cx - sw / 2, cy + sv / 2); sg.lineTo(cx + sw / 2, cy + sv / 2);
    sg.moveTo(cx, cy - sv / 2); sg.lineTo(cx, cy + sv / 2); sg.stroke();
    sg.strokeStyle = nv ? '#ededed' : '#212b45'; sg.lineWidth = 1.6; sg.beginPath(); sg.moveTo(cx - cw * 0.6, cy); sg.lineTo(cx + cw * 0.6, cy); sg.stroke();
    sg.fillStyle = nv ? '#111' : '#1d2138'; sg.fillRect(0, 176, 512, 124);
    clips.forEach(([x, y, w, c]) => { sg.fillStyle = nv ? '#8a8a8a' : c; sg.globalAlpha = 0.85; sg.fillRect(x, y, w, 18); });
    sg.globalAlpha = 1;
  };
  drawScreen(0);
  const screenTex = new THREE.CanvasTexture(sc); screenTex.anisotropy = 4;
  add(new THREE.PlaneGeometry(300, 176), new THREE.MeshBasicMaterial({ map: screenTex }), 250, FLOOR + 390, -420);
  const playhead = add(new THREE.PlaneGeometry(2, 66), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 250, FLOOR + 335, -419);
  const keyM = M('#efeaf9', '#444444');
  rbox(176, 10, 60, 4, keyM, 230, FLOOR + 247, -290);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 13; k++) rbox(10, 4, 9, 1.5, M('#ffffff', '#5a5a5a'), 230 - 78 + k * 13, FLOOR + 254, -312 + r * 13);
  const mouse = sph(14, keyM, 360, FLOOR + 246, -290); mouse.scale.set(1, 0.45, 1.5);
  // tasse, enceinte, pile de livres
  const mugM = M('#f08a6c', '#8a8a8a');
  cyl(17, 15, 38, mugM, 430, FLOOR + 262, -300); const handle = add(new THREE.TorusGeometry(10, 3.5, 8, 16), mugM, 449, FLOOR + 264, -300); handle.rotation.y = Math.PI / 2;
  rbox(56, 110, 56, 10, dark, 460, FLOOR + 298, -430); cyl(18, 18, 3, M('#4b5683', '#666666'), 460, FLOOR + 315, -401, g, 20).rotation.x = Math.PI / 2;
  [['#a99bff', 0], ['#62c2d4', 1], ['#e2bd62', 2]].forEach(([c, i]) => rbox(100 - i * 6, 16, 70, 2, M(c, ['#777777', '#999999', '#bbbbbb'][i]), 120, FLOOR + 250 + i * 16, -300 + i * 3).rotation.y = i * 0.12);
  // tour
  rbox(92, 210, 210, 6, dark, 470, FLOOR + 105, -360);
  add(new THREE.PlaneGeometry(4, 160), M('#a99bff', '#ffffff', { basic: true }), 424, FLOOR + 110, -254);

  /* Lampe de bureau articulée */
  // posée à gauche de l'écran, l'abat-jour tourné vers le clavier (sans toucher le moniteur)
  cyl(30, 34, 10, lampM, -25, FLOOR + 247, -400);
  const arm = cyl(4, 4, 150, lampM, -10, FLOOR + 315, -400); arm.rotation.z = -0.3;
  const shade = cyl(18, 44, 52, lampM, 24, FLOOR + 385, -385); shade.rotation.z = 0.9;
  sph(12, M('#fff3c4', '#ffffff', { basic: true }), 37, FLOOR + 372, -385);

  /* Chaise de bureau, rangée de côté pour laisser voir l'écran */
  const chairM = M('#4b4f7a', '#3d3d3d'), metal = M('#c9c9d6', '#6a6a6a');
  const chairG = new THREE.Group(); chairG.position.set(470, 0, -250); chairG.rotation.y = -0.9; g.add(chairG);
  rbox(160, 26, 150, 12, chairM, 0, FLOOR + 165, 0, chairG);
  const back = rbox(150, 190, 24, 12, chairM, 0, FLOOR + 290, 75, chairG); back.rotation.x = -0.12;
  cyl(6, 6, 120, metal, 0, FLOOR + 95, 0, chairG);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, leg = rbox(80, 8, 12, 3, metal, Math.cos(a) * 38, FLOOR + 22, Math.sin(a) * 38, chairG); leg.rotation.y = -a; sph(8, dark, Math.cos(a) * 76, FLOOR + 9, Math.sin(a) * 76, chairG, 10, 8); }

  /* ---------- Mes photos d'oiseaux au mur, et l'affiche du logo ---------- */
  const loader = new THREE.TextureLoader();
  const frameM = M('#2a2e48', '#d8d8d8');
  [['mesange', 165, 300], ['corbeau', 335, 300], ['ecureuil', 165, 415], ['mouette', 335, 415]].forEach(([f, x, y]) => {
    rbox(146, 102, 8, 3, frameM, x, y, -496);
    add(new THREE.PlaneGeometry(132, 88), new THREE.MeshBasicMaterial({ color: '#ffffff' }), x, y, -491.5);
    const ph = add(new THREE.PlaneGeometry(120, 80), new THREE.MeshBasicMaterial({ color: '#d9d2ef' }), x, y, -491);
    loader.load(`media/${f}.webp`, t => { ph.material.map = t; ph.material.color.set('#ffffff'); ph.material.needsUpdate = true; });
  });
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 340;
  const pg = pc.getContext('2d');
  const drawPoster = nv => {
    pg.fillStyle = nv ? '#ededed' : '#212b45'; pg.fillRect(0, 0, 256, 340);
    pg.globalCompositeOperation = 'destination-out'; pg.drawImage(logoImg, 68, 70, 120, 145); pg.globalCompositeOperation = 'source-over';
    pg.font = '500 15px monospace'; pg.textAlign = 'center';
    pg.fillStyle = nv ? '#111' : '#e9e4f0'; pg.fillText('DYLAN BOULAIRE', 128, 280); pg.fillText('HOME VIDEO', 128, 302);
  };
  drawPoster(0);
  const posterTex = new THREE.CanvasTexture(pc);
  const posterG = new THREE.Group(); posterG.position.set(560, 360, -497); g.add(posterG);
  rbox(176, 230, 8, 3, frameM, 0, 0, 0, posterG);
  const posterBg = add(new THREE.PlaneGeometry(160, 212), M('#e9e4f0', '#111111', { basic: true }), 0, 0, 4.5, posterG);
  add(new THREE.PlaneGeometry(160, 212), new THREE.MeshBasicMaterial({ map: posterTex, transparent: true }), 0, 0, 5, posterG);
  posterBg.renderOrder = -1;

  /* ---------- La raquette et les balles, contre le mur ---------- */
  const racket = new THREE.Group(); racket.position.set(640, FLOOR, -455); racket.rotation.set(-0.18, -0.4, 0.06); g.add(racket);
  const rkM = M('#212b45', '#cfcfcf');
  const head = add(new THREE.TorusGeometry(52, 5, 8, 40), rkM, 0, 230, 0, racket); head.scale.set(0.82, 1.1, 1);
  const strTex = canvasTex(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 2; for (let i = 4; i < w; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }, 3, 3);
  const strings = add(new THREE.CircleGeometry(50, 32), M('#f4f0fa', '#8a8a8a', { map: strTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }), 0, 230, 0, racket); strings.scale.set(0.82, 1.1, 1);
  cyl(5, 5, 60, rkM, -10, 150, 0, racket).rotation.z = 0.3; cyl(5, 5, 60, rkM, 10, 150, 0, racket).rotation.z = -0.3;
  cyl(8, 9, 130, M('#f08a6c', '#9a9a9a'), 0, 60, 0, racket, 12);
  const ballM = M('#d9ec3f', '#e6e6e6');
  [[575, -400], [600, -350], [545, -330]].forEach(([x, z]) => sph(10, ballM, x, FLOOR + 10, z, g, 14, 10));
  cyl(14, 14, 90, M('#e2bd62', '#777777'), 520, FLOOR + 45, -460);

  /* ---------- Caméra sur trépied ---------- */
  const camM = M('#1d2033', '#4a4a4a'), legM = M('#3b3f5c', '#5a5a5a');
  const headP = new THREE.Vector3(600, FLOOR + 330, -40);
  [0.4, 2.5, 4.6].forEach(a => {
    const foot = new THREE.Vector3(headP.x + Math.cos(a) * 100, FLOOR, headP.z + Math.sin(a) * 100);
    const len = headP.distanceTo(foot);
    const leg = cyl(4, 5, len, legM, (headP.x + foot.x) / 2, (headP.y + foot.y) / 2, (headP.z + foot.z) / 2, g, 8);
    leg.lookAt(headP); leg.rotateX(Math.PI / 2);
  });
  const camBody = new THREE.Group(); camBody.position.copy(headP).add(new THREE.Vector3(0, 40, 0)); camBody.rotation.y = -2.2; g.add(camBody);
  rbox(120, 74, 62, 10, camM, 0, 0, 0, camBody);
  const lens = cyl(26, 30, 70, camM, 0, 0, 60, camBody); lens.rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(20, 20), M('#7b6cf6', '#9a9a9a', { basic: true }), 0, 0, 96, camBody);
  rbox(40, 26, 20, 4, camM, -30, 48, -10, camBody);
  const rec = add(new THREE.SphereGeometry(5, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b5c' }), 45, 30, 32, camBody);

  /* ---------- Étagères de cassettes, sur le mur de gauche (c'est devant elles qu'on choisit un projet) ---------- */
  const shelfM = M('#e7c9a6', '#2b2b2b', { map: woodTex });
  const tc = ['#e0505f', '#a99bff', '#e2bd62', '#62c2d4', '#86c48f', '#f08a6c'];
  [FLOOR + 430, FLOOR + 600].forEach((sy, r) => {
    rbox(50, 12, 450, 3, shelfM, -675, sy, 200);
    [-1, 1].forEach(s => rbox(40, 30, 8, 2, trim, -680, sy - 18, 200 + s * 180));
    for (let i = 0; i < 13; i++) {
      if (r === 1 && (i === 4 || i === 9)) continue;
      const t = rbox(30, 84 - (i % 3) * 4, 17, 2, M(tc[(i + r * 2) % 6], ['#cfcfcf', '#8a8a8a', '#5a5a5a'][i % 3]), -672, sy + 48 - (i % 3) * 2, 18 + i * 29);
      t.rotation.x = r === 1 && i === 12 ? 0.3 : 0;
      add(new THREE.PlaneGeometry(14, 50), M('#ffffff', '#dddddd', { basic: true }), -656.5, sy + 48 - (i % 3) * 2, 18 + i * 29).rotation.y = Math.PI / 2;
    }
  });

  /* ---------- Plante (feuilles découpées) ---------- */
  cyl(46, 34, 90, potM, -590, FLOOR + 45, 380, g, 28);
  cyl(44, 44, 6, M('#5b4636', '#2a2a2a'), -590, FLOOR + 88, 380);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0); leafShape.bezierCurveTo(36, 22, 40, 78, 0, 110); leafShape.bezierCurveTo(-40, 78, -36, 22, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 10);
  const leafM = M('#5d9a6a', '#7a7a7a', { side: THREE.DoubleSide }), stemM = M('#4f7f5b', '#666666');
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, h = 120 + (i % 4) * 45, r = 30 + (i % 3) * 18;
    const tip = new THREE.Vector3(-590 + Math.cos(a) * r, FLOOR + 90 + h, 380 + Math.sin(a) * r);
    const st = cyl(2.5, 3, h, stemM, (-590 + tip.x) / 2, FLOOR + 90 + h / 2, (380 + tip.z) / 2, g, 6);
    st.lookAt(tip); st.rotateX(Math.PI / 2);
    const lf = add(leafGeo, leafM, tip.x, tip.y, tip.z);
    lf.rotation.set(-0.5 - (i % 3) * 0.25, a + Math.PI / 2, 0); lf.scale.setScalar(0.75 + (i % 3) * 0.18);
  }

  /* ---------- Pouf sur le tapis ---------- */
  const pouf = sph(80, M('#f08a6c', '#3a3a3a'), -170, FLOOR + 48, 240, g, 32, 20); pouf.scale.set(1, 0.6, 1);

  /* ---------- Arbre à chat ---------- */
  const sisal = M('#e6d3b3', '#454545'), plat = M('#b9a8ee', '#2e2e2e');
  rbox(260, 24, 210, 8, plat, -550, FLOOR + 12, -250);
  cyl(22, 22, 260, sisal, -610, FLOOR + 154, -250);
  cyl(22, 22, 460, sisal, -490, FLOOR + 254, -250);
  cyl(95, 95, 16, plat, -610, FLOOR + 290, -250, g, 40);
  cyl(105, 105, 16, plat, -490, FLOOR + 490, -250, g, 40);
  const bed = add(new THREE.TorusGeometry(70, 18, 12, 32), plat, -490, FLOOR + 512, -250); bed.rotation.x = Math.PI / 2;
  const toy = sph(10, M('#f4a3b8', '#999999'), -560, FLOOR + 210, -230, g, 10, 8);

  /* ---------- Le chat ---------- */
  const catM = M('#3b3f5c', '#d6d6d6'), eyeM = M('#e2bd62', '#111111', { basic: true }), noseM = M('#f4a3b8', '#888888', { basic: true });
  const cat = new THREE.Group(); cat.position.set(-490, FLOOR + 505, -235); cat.rotation.y = 0.5; g.add(cat);
  const body = sph(50, catM, 0, 48, 0, cat); body.scale.set(1, 1.15, 0.95);
  const headG = new THREE.Group(); headG.position.set(0, 118, 22); cat.add(headG);
  sph(34, catM, 0, 0, 0, headG).scale.set(1.1, 0.95, 1);
  const eyes = [];
  [-1, 1].forEach(s => {
    const ear = add(new THREE.ConeGeometry(12, 26, 4), catM, s * 20, 30, -2, headG); ear.rotation.z = -s * 0.35;
    const e = sph(5.5, eyeM, s * 13, 6, 30, headG, 8, 6); e.scale.set(1, 1.3, 0.5); eyes.push(e);
  });
  sph(3.5, noseM, 0, -4, 35, headG, 6, 4);
  [-1, 1].forEach(s => sph(13, catM, s * 22, 8, 40, cat, 10, 8).scale.set(1, 0.6, 1.4));
  const tail = [];
  let parent = new THREE.Group(); parent.position.set(0, 18, -42); cat.add(parent);
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Group(); seg.position.set(0, i ? 13 : 0, 0); parent.add(seg);
    sph(8 - i * 0.35, catM, 0, 0, 0, seg, 8, 6);
    tail.push(seg); parent = seg;
  }
  tail[0].rotation.x = -1.2;

  /* ombres : tout ce qui est solide en porte et en reçoit */
  meshes.forEach(o => { if (o.material.isMeshLambertMaterial) { o.castShadow = true; o.receiveShadow = true; } });

  let lastN = -1;
  /* l'écran du PC vit : vumètres, timecode et barre d'export, redessinés quelques fois par seconde */
  let liveT = -1, exportP = Math.random();
  function drawLive(t, nv) {
    const ink = nv > 0.5 ? '#bdbdbd' : '#c9bdf1', bg = nv > 0.5 ? '#0a0a0a' : '#14172a';
    sg.fillStyle = bg; sg.fillRect(0, 12, 94, 160); sg.fillRect(418, 12, 94, 160);
    // à gauche : timecode et export
    const f = Math.floor(t * 25);
    sg.fillStyle = ink; sg.font = '11px monospace';
    sg.fillText(`${String(Math.floor(f / 1500) % 60).padStart(2, '0')}:${String(Math.floor(f / 25) % 60).padStart(2, '0')}:${String(f % 25).padStart(2, '0')}`, 10, 34);
    sg.fillText('EXPORT', 10, 120);
    exportP = (exportP + 0.006) % 1;
    sg.strokeStyle = ink; sg.strokeRect(10, 128, 74, 8);
    sg.fillStyle = nv > 0.5 ? '#ededed' : '#86c48f'; sg.fillRect(11, 129, 72 * exportP, 6);
    sg.fillStyle = ink; sg.fillText(`${Math.floor(exportP * 100)} %`, 10, 154);
    // à droite : deux vumètres
    [0, 1].forEach(ch => {
      const lvl = Math.max(0.08, 0.55 + 0.35 * Math.sin(t * 7.3 + ch * 1.7) * Math.sin(t * 3.1 + ch) + 0.1 * Math.sin(t * 21 + ch * 4));
      for (let k = 0; k < 14; k++) {
        const on = k / 14 < lvl;
        sg.fillStyle = !on ? (nv > 0.5 ? '#1e1e1e' : '#262b45') : nv > 0.5 ? '#d8d8d8' : k > 11 ? '#e0505f' : k > 8 ? '#e2bd62' : '#86c48f';
        sg.fillRect(440 + ch * 30, 160 - k * 10, 20, 7);
      }
    });
    screenTex.needsUpdate = true;
  }
  const hop = { next: 6 + Math.random() * 6 }, flick = { next: 12 + Math.random() * 10 };
  const catY = cat.position.y, bulbE = mats.find(o => o.m === bulbM);
  function update(t, nv) {
    beamU.uTime.value = t;
    if (t - liveT > 0.16 || t < liveT) { liveT = t; drawLive(t, nv); }
    // le chat fait un petit bond sur place de temps en temps
    let hy = 0, sq = 1;
    if (t > hop.next) { const u = (t - hop.next) / 0.75; if (u >= 1) hop.next = t + 9 + Math.random() * 9; else { hy = Math.sin(u * Math.PI) * 46; sq = u < 0.15 ? 1 - u * 1.2 : u > 0.85 ? 1 - (1 - u) * 1.2 : 1.05; } }
    cat.position.y = catY + hy; cat.scale.set(2 - sq, sq, 2 - sq);
    // la suspension grésille parfois, comme une vieille ampoule
    let fl = 1;
    if (t > flick.next) { const u = t - flick.next; if (u > 0.9) flick.next = t + 14 + Math.random() * 16; else fl = Math.sin(t * 90) * Math.sin(t * 37) > 0.1 ? 0.15 : 1; }
    pendLight.intensity = (0.6 - nv * 0.3) * fl;
    if (fl < 1 || bulbE.f !== 1 || bulbE.nv !== nv) { bulbM.color.copy(bulbE.a).lerp(bulbE.n, nv).multiplyScalar(0.35 + 0.65 * fl); bulbE.f = fl; bulbE.nv = nv; }
    if (Math.abs(nv - lastN) > 0.002) {
      lastN = nv;
      mats.forEach(({ m, a, n }) => m.color.copy(a).lerp(n, nv));
      hemi.color.set(nv > 0.5 ? '#8a8fa8' : '#ffffff');
      hemi.groundColor.set(nv > 0.5 ? '#222222' : '#b9a8e8');
      hemi.intensity = 1.25 - nv * 0.45;
      sun.color.set(nv > 0.5 ? '#c9d4ff' : '#ffe3c8'); sun.intensity = 2.4 - nv * 1.2;
      lampLight.intensity = 1.6 + nv * 0.8;
      if (Math.abs(nv - 0.5) > 0.49) { drawPoster(nv > 0.5 ? 1 : 0); posterTex.needsUpdate = true; drawScreen(nv > 0.5 ? 1 : 0); screenTex.needsUpdate = true; }
    }
    tail.forEach((s, i) => { if (i) s.rotation.z = Math.sin(t * 2 - i * 0.5) * 0.18; s.rotation.x = i ? 0.12 : -1.2; });
    headG.rotation.y = Math.sin(t * 0.4) * 0.35;
    headG.rotation.z = Math.sin(t * 0.27) * 0.08;
    const blink = (t % 4.5) < 0.12 ? 0.1 : 1;
    eyes.forEach(e => { e.scale.y = 1.3 * blink; });
    playhead.position.x = 250 - 140 + ((t * 30) % 280);
    rec.visible = Math.floor(t * 1.5) % 2 === 0;
  }
  return { group: g, update };
}
