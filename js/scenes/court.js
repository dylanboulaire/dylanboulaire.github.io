/* Décor 3 : le court de tennis. Les lignes se tracent, le filet se tend, une balle rebondit d'un côté à l'autre. */
import * as THREE from 'three';

export const GROUND = -300;
const COURT_W = 329, SINGLES = 247, COURT_L = 713, SERVICE = 384, NET_W = 384, NET_H = 55;

export function buildCourt(night) {
  const court = new THREE.Group();
  court.position.y = GROUND;
  const cU = { uDraw: { value: 0 }, uNight: night, uAlpha: { value: 1 } };

  // Sol : surface du court, quadrillage de plateau qui s'estompe
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3400), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: cU,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      uniform float uDraw, uNight, uAlpha; varying vec2 vP;
      void main(){
        float inC = step(abs(vP.x), ${COURT_W}.) * step(abs(vP.y), ${COURT_L}.);
        float r = length(vP / vec2(1300., 1500.));
        vec2 gr = abs(fract(vP/120. + .5) - .5) * 120.;
        float grid = (1. - smoothstep(0., 2.2, min(gr.x, gr.y))) * smoothstep(1., .25, r) * (1. - inC);
        vec3 fillA = vec3(.42,.5,.86), fillN = vec3(1.);
        vec3 col = mix(mix(vec3(.62,.58,.92), fillA, inC), fillN, uNight);
        float a = inC * mix(.3, .05, uNight) + grid * mix(.35, .14, uNight) + (1.-inC) * smoothstep(1., .2, r) * mix(.12, 0., uNight);
        float reveal = smoothstep(r*1.4 - .2, r*1.4 + .2, uDraw*1.6);
        gl_FragColor = vec4(mix(col, vec3(1.), grid*(1.-uNight)*.6), a * reveal * uAlpha);
      }`
  }));
  ground.rotation.x = -Math.PI / 2;
  court.add(ground);

  // Lignes : chaque ligne se trace en suivant son sens
  const segs = [
    [-COURT_W, -COURT_L, COURT_W, -COURT_L, 0], [-COURT_W, COURT_L, COURT_W, COURT_L, 0],
    [-COURT_W, -COURT_L, -COURT_W, COURT_L, .1], [COURT_W, COURT_L, COURT_W, -COURT_L, .1],
    [-SINGLES, -COURT_L, -SINGLES, COURT_L, .25], [SINGLES, COURT_L, SINGLES, -COURT_L, .25],
    [-SINGLES, -SERVICE, SINGLES, -SERVICE, .4], [SINGLES, SERVICE, -SINGLES, SERVICE, .4],
    [0, -SERVICE, 0, SERVICE, .5], [0, -COURT_L, 0, -COURT_L + 20, .55], [0, COURT_L, 0, COURT_L - 20, .55]
  ];
  const lp = [], lt = [], ld = [], li = [];
  const LW = 3;
  segs.forEach(([x1, z1, x2, z2, del], k) => {
    const len = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / len, dz = (z2 - z1) / len, nx = -dz * LW, nz = dx * LW;
    const ax = x1 - dx * LW, az = z1 - dz * LW, bx = x2 + dx * LW, bz = z2 + dz * LW;
    lp.push(ax + nx, 1, az + nz, ax - nx, 1, az - nz, bx + nx, 1, bz + nz, bx - nx, 1, bz - nz);
    lt.push(0, 0, 1, 1); ld.push(del, del, del, del);
    const o = k * 4; li.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  });
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lGeo.setAttribute('aT', new THREE.Float32BufferAttribute(lt, 1));
  lGeo.setAttribute('aD', new THREE.Float32BufferAttribute(ld, 1));
  lGeo.setIndex(li);
  const lines = new THREE.Mesh(lGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: cU,
    vertexShader: 'attribute float aT, aD; varying float vT, vD; void main(){ vT = aT; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      uniform float uDraw, uNight, uAlpha; varying float vT, vD;
      void main(){
        float k = clamp(uDraw*1.6 - vD, 0., 1.);
        if (vT > k) discard;
        gl_FragColor = vec4(mix(vec3(1.), vec3(.93), uNight), mix(.95, .75, uNight) * uAlpha);
      }`
  }));
  court.add(lines);

  // Filet : maillage, bande blanche et poteaux
  const net = new THREE.Mesh(new THREE.PlaneGeometry(NET_W * 2, NET_H), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: cU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      uniform float uDraw, uNight, uAlpha; varying vec2 vUv;
      void main(){
        float k = smoothstep(.55, 1., uDraw);
        if (abs(vUv.x - .5)*2. > k) discard;
        vec2 f = fract(vec2(vUv.x * ${(NET_W * 2 / 7).toFixed(2)}, vUv.y * ${(NET_H / 7).toFixed(2)}));
        float mesh = max(step(f.x, .16), step(f.y, .16));
        float band = step(.88, vUv.y);
        float post = step(.985, abs(vUv.x - .5)*2.);
        vec3 ink = mix(vec3(.13,.17,.27), vec3(.93), uNight);
        vec3 col = mix(ink, vec3(1.), max(band, post) * (1. - uNight*.2));
        float a = max(mesh * mix(.45, .35, uNight), max(band, post) * .95);
        gl_FragColor = vec4(col, a * uAlpha);
      }`
  }));
  net.position.y = NET_H / 2 + 1;
  court.add(net);

  // Balle et son ombre
  const ball = new THREE.Mesh(new THREE.SphereGeometry(8, 18, 12), new THREE.MeshBasicMaterial({ color: '#d9ec3f', transparent: true }));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(9, 20), new THREE.MeshBasicMaterial({ color: '#1c2140', transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 2;
  court.add(ball, shadow);



  /* ---------- Autour du court : grillage, arbres, chaise d'arbitre, bancs, projecteurs ---------- */
  const deco = new THREE.Group(); court.add(deco);
  /* le court a sa propre lumière : celle de la chambre est éteinte quand on n'y est pas */
  const cHemi = new THREE.HemisphereLight('#e9e3ff', '#7c74a8', 1.6); deco.add(cHemi);
  const cSun = new THREE.DirectionalLight('#fff4e6', 1.4); cSun.position.set(-900, 1600, 700); deco.add(cSun); deco.add(cSun.target);
  const decoMats = [];
  const L = (aube, nuit, o = {}) => { const m = new THREE.MeshLambertMaterial({ color: aube, transparent: true, ...o }); decoMats.push({ m, a: new THREE.Color(aube), n: new THREE.Color(nuit) }); return m; };
  const FX = COURT_W + 200, FZ = COURT_L + 260, FH = 300;
  const postM = L('#4b4f7a', '#9a9a9a'), whiteM = L('#f6f2fb', '#cfcfcf'), treeA = L('#7fb38a', '#4a4a4a', { flatShading: true }), treeB = L('#a99bd9', '#5e5e5e', { flatShading: true }), trunkM = L('#6b5a74', '#3a3a3a');
  const fenceMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: cU,
    vertexShader: 'varying vec2 vP; varying float vY; void main(){ vP = position.xy; vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uNight, uAlpha, uDraw; varying vec2 vP; varying float vY;
      void main(){
        vec2 q = vec2(vP.x + vP.y, vP.x - vP.y) / 22.;
        vec2 f = abs(fract(q) - .5);
        float wire = smoothstep(.06, .0, min(f.x, f.y));
        float screen = step(vY, .42);
        vec3 c = mix(mix(vec3(.3, .33, .55), vec3(.85), uNight), mix(vec3(.55, .5, .85), vec3(.25), uNight), screen);
        float a = max(wire * .55, screen * .82) * uAlpha * smoothstep(.7, 1., uDraw);
        gl_FragColor = vec4(c, a);
      }`
  });
  const fenceSide = (len, x, z, ry) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(len, FH), fenceMat); f.position.set(x, FH / 2, z); f.rotation.y = ry; f.renderOrder = 2; deco.add(f);
    for (let k = -len / 2; k <= len / 2 + 1; k += 260) { const po = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, FH + 10, 8), postM); po.position.set(x + Math.cos(ry) * k, FH / 2, z - Math.sin(ry) * k); deco.add(po); }
  };
  fenceSide(FX * 2, 0, -FZ, 0); fenceSide(FX * 2, 0, FZ, 0); fenceSide(FZ * 2, -FX, 0, Math.PI / 2); fenceSide(FZ * 2, FX, 0, Math.PI / 2);
  // le terrain autour : une pelouse, pour que le court ne flotte plus dans le vide
  const lawnS = new THREE.Shape().absarc(0, 0, 2600, 0, Math.PI * 2);
  lawnS.holes.push(new THREE.Path().moveTo(-FX, -FZ).lineTo(FX, -FZ).lineTo(FX, FZ).lineTo(-FX, FZ).lineTo(-FX, -FZ));
  const lawn = new THREE.Mesh(new THREE.ShapeGeometry(lawnS, 48), L('#a6d99a', '#2a2a2a'));
  lawn.rotation.x = -Math.PI / 2; lawn.position.y = -4; deco.add(lawn);
  // chaise d'arbitre
  const chair = new THREE.Group(); chair.position.set(NET_W + 70, 0, 0); deco.add(chair);
  [[-22, -22], [22, -22], [-22, 22], [22, 22]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 170, 6), whiteM); l.position.set(x, 85, z); chair.add(l); });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(56, 8, 56), postM); seat.position.y = 172; chair.add(seat);
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(8, 50, 56), postM); sBack.position.set(26, 200, 0); chair.add(sBack);
  // bancs
  [-1, 1].forEach(sd => { const b = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 160), whiteM); b.position.set(-(NET_W + 80), 40, sd * 140); deco.add(b);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(6, 40, 160), whiteM); bb.position.set(-(NET_W + 98), 64, sd * 140); deco.add(bb);
    [-60, 60].forEach(z => { const l = new THREE.Mesh(new THREE.BoxGeometry(24, 36, 6), postM); l.position.set(-(NET_W + 80), 18, sd * 140 + z); deco.add(l); }); });
  // projecteurs aux quatre coins
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(6, 9, 620, 8), postM); p.position.set(sx * (FX + 40), 310, sz * (FZ + 40)); deco.add(p);
    const h = new THREE.Mesh(new THREE.BoxGeometry(70, 40, 30), whiteM); h.position.set(sx * (FX + 30), 625, sz * (FZ + 30)); h.lookAt(0, 0, 0); deco.add(h);
  });
  // arbres en boules, autour
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * 6.283 + Math.random() * 0.15, rx = FX + 220 + Math.random() * 380, rz = FZ + 200 + Math.random() * 380;
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz, s = 0.7 + Math.random() * 0.7;
    if (x < -FX && Math.abs(z) < 700) continue;   // la place de la tribune
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(9 * s, 13 * s, 160 * s, 6), trunkM); tr.position.set(x, 80 * s, z); deco.add(tr);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(95 * s, 1), i % 3 ? treeA : treeB); c.position.set(x, 210 * s, z); c.scale.y = 1.15; deco.add(c);
    if (i % 2) { const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(65 * s, 1), i % 3 ? treeA : treeB); c2.position.set(x + 50 * s, 160 * s, z + 20 * s); deco.add(c2); }
  }
  /* ---------- Tribune et public : ils sautent quand un point est marqué ---------- */
  const standM = L('#d9d3f0', '#4a4a4a'), standM2 = L('#b9b0e0', '#3a3a3a');
  const ROWS = 4, PER = 15, SX = -FX - 70;
  for (let r = 0; r < ROWS; r++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(70, 30 + r * 40, 980), r % 2 ? standM : standM2);
    step.position.set(SX - r * 70, (30 + r * 40) / 2, 0); deco.add(step);
  }
  const NP = ROWS * PER;
  const bodyI = new THREE.InstancedMesh(new THREE.CylinderGeometry(12, 15, 44, 7), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true }), NP);
  const headI = new THREE.InstancedMesh(new THREE.SphereGeometry(11, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true }), NP);
  const fans = [], pal = ['#e0505f', '#62c2d4', '#e2bd62', '#a99bff', '#86c48f', '#f08a6c', '#4b5683', '#f4f0fa'], skin = ['#f1c9a5', '#d9a47c', '#9c6b4e', '#f6dcc4'];
  const cA = new THREE.Color(), cG = new THREE.Color();
  for (let r = 0; r < ROWS; r++) for (let k = 0; k < PER; k++) {
    if (Math.random() < 0.18) continue;
    const i = fans.length;
    fans.push({ x: SX - r * 70, y: 30 + r * 40, z: -440 + k * (880 / (PER - 1)) + (Math.random() - 0.5) * 20, ph: Math.random() * 6.28, col: new THREE.Color(pal[(Math.random() * pal.length) | 0]), sk: new THREE.Color(skin[(Math.random() * skin.length) | 0]) });
  }
  bodyI.count = headI.count = fans.length;
  bodyI.frustumCulled = headI.frustumCulled = false;
  deco.add(bodyI, headI);
  decoMats.push({ m: bodyI.material, a: new THREE.Color('#ffffff'), n: new THREE.Color('#ffffff') }, { m: headI.material, a: new THREE.Color('#ffffff'), n: new THREE.Color('#ffffff') });
  const fm = new THREE.Matrix4(), fq = new THREE.Quaternion(), fs = new THREE.Vector3(1, 1, 1), fp = new THREE.Vector3();
  let cheer = 0, fansN = -1;

  /* ---------- Tableau des scores, derrière le fond du court ---------- */
  const sbC = document.createElement('canvas'); sbC.width = 512; sbC.height = 256;
  const sbG = sbC.getContext('2d'), sbT = new THREE.CanvasTexture(sbC);
  const score = { pts: [0, 0], games: [3, 2] }, PTS = ['0', '15', '30', '40', 'AV'];
  function drawBoard(nv) {
    const fg = nv > 0.5 ? '#f2f2f2' : '#fff3c4', dim = nv > 0.5 ? '#8a8a8a' : '#a99bff';
    sbG.fillStyle = nv > 0.5 ? '#050505' : '#1d2138'; sbG.fillRect(0, 0, 512, 256);
    sbG.strokeStyle = dim; sbG.lineWidth = 4; sbG.strokeRect(8, 8, 496, 240);
    sbG.font = '600 22px monospace'; sbG.fillStyle = dim; sbG.fillText('JEUX', 300, 50); sbG.fillText('POINTS', 384, 50);
    ['DYLAN', 'INVITÉ'].forEach((n, i) => {
      const y = 110 + i * 80;
      sbG.font = '600 36px monospace'; sbG.fillStyle = fg; sbG.fillText(n, 30, y);
      sbG.fillText(String(score.games[i]), 312, y);
      sbG.fillStyle = nv > 0.5 ? '#ffffff' : '#e2bd62'; sbG.fillText(PTS[score.pts[i]], 392, y);
    });
    sbT.needsUpdate = true;
  }
  const board = new THREE.Group(); board.position.set(0, 0, -FZ - 140); deco.add(board);
  [-150, 150].forEach(x => { const po = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 330, 8), postM); po.position.set(x, 165, 0); board.add(po); });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(340, 180, 14), postM); frame.position.y = 400; board.add(frame);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(320, 160), new THREE.MeshBasicMaterial({ map: sbT, transparent: true })); screen.position.set(0, 400, 8); board.add(screen);
  decoMats.push({ m: screen.material, a: new THREE.Color('#ffffff'), n: new THREE.Color('#ffffff') });
  let shots = 0, nextPoint = 3 + ((Math.random() * 4) | 0), boardN = -1;
  function point() {
    const w = Math.random() < 0.55 ? 0 : 1, o = 1 - w;
    if (score.pts[w] === 3 && score.pts[o] < 3 || score.pts[w] === 4) { score.games[w]++; score.pts = [0, 0]; if (score.games[w] > 6) score.games = [0, 0]; }
    else if (score.pts[w] === 3 && score.pts[o] === 4) score.pts[o] = 3;
    else score.pts[w]++;
    drawBoard(decoN); cheer = 1;
  }
  let decoN = -1;

  let ballT = 0;
  const ballFrom = new THREE.Vector3(-120, 0, -600), ballTo = new THREE.Vector3(140, 0, 600);
  function update(dt, draw, nv, reduce) {
    cU.uDraw.value = draw;
    const dv = Math.max(0, Math.min(1, (draw - 0.6) / 0.4));
    if (Math.abs(nv - decoN) > 0.002 || dv < 1) { decoN = nv; decoMats.forEach(({ m, a, n }) => { m.color.copy(a).lerp(n, nv); m.opacity = dv; }); }
    ballT += dt / 1.5;
    if (ballT >= 1) { ballT = 0; ballFrom.copy(ballTo); ballTo.set((Math.random() - 0.5) * 420, 0, ballFrom.z > 0 ? -600 : 600); if (++shots >= nextPoint) { shots = 0; nextPoint = 3 + ((Math.random() * 5) | 0); point(); } }
    if (Math.abs(nv - boardN) > 0.3) { boardN = nv > 0.5 ? 1 : 0; drawBoard(boardN); }
    // le public : un léger balancement, et un bond collectif (en vague) quand un point tombe
    const tt = performance.now() / 1000;
    cheer = Math.max(0, cheer - dt * 0.6);
    const nvR = Math.round(nv * 20) / 20;
    fans.forEach((f, i) => {
      const wave = cheer > 0 ? Math.max(0, Math.sin(Math.min(Math.PI, (1 - cheer) * 7 - (f.z + 440) / 300))) : 0;
      fp.set(f.x, f.y + 22 + wave * 26 + Math.sin(tt * 1.3 + f.ph) * 1.5, f.z); fm.compose(fp, fq, fs); bodyI.setMatrixAt(i, fm);
      fp.y += 34; fm.compose(fp, fq, fs); headI.setMatrixAt(i, fm);
      if (nvR !== fansN) { const gb = f.col.r * .3 + f.col.g * .59 + f.col.b * .11, gs = f.sk.r * .3 + f.sk.g * .59 + f.sk.b * .11; bodyI.setColorAt(i, cA.copy(f.col).lerp(cG.setRGB(gb, gb, gb), nvR)); headI.setColorAt(i, cA.copy(f.sk).lerp(cG.setRGB(gs, gs, gs), nvR)); }
    });
    if (nvR !== fansN) { fansN = nvR; bodyI.instanceColor.needsUpdate = headI.instanceColor.needsUpdate = true; }
    bodyI.instanceMatrix.needsUpdate = headI.instanceMatrix.needsUpdate = true;
    const t = reduce ? 0.5 : ballT, land = 0.76;
    let h;
    if (t < land) { const u = t / land; h = 55 * (1 - u) + 230 * 4 * u * (1 - u); }
    else { const u = (t - land) / (1 - land); h = 55 * u + 70 * 4 * u * (1 - u); }
    ball.position.set(ballFrom.x + (ballTo.x - ballFrom.x) * t, 8 + h, ballFrom.z + (ballTo.z - ballFrom.z) * t);
    shadow.position.set(ball.position.x, 2, ball.position.z);
    shadow.scale.setScalar(1 + h / 160);
    const bv = Math.max(0, Math.min(1, (draw - 0.7) / 0.3));
    ball.material.opacity = bv; shadow.material.opacity = 0.22 * bv * (1 - nv * 0.5);
    ball.material.color.set(nv > 0.5 ? '#ededed' : '#d9ec3f');
    shadow.material.color.set(nv > 0.5 ? '#ffffff' : '#1c2140');
  }
  return { group: court, update };
}
