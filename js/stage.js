/* La scène 3D du site, dans une seule toile fixe derrière le contenu :
   - le logo en milliers de particules (calculées sur la carte graphique, donc fluides) ;
   - un court de tennis qui se dessine sous le logo, la caméra change de point de vue en défilant ;
   - la galerie en globe : toutes les images des projets tournent autour du logo.
   La caméra suit le défilement de la page. Sans WebGL, le logo 2D et la grille d'images (HTML) restent affichés. */
import * as THREE from 'three';

const root = document.documentElement;
const canvas = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const small = matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * t * (t * (t * 6 - 15) + 10); // smootherstep
const $ = s => document.querySelector(s);

/* Dimensions du monde (1 m = 60 unités) */
const GROUND = -300, COURT_W = 329, SINGLES = 247, COURT_L = 713, SERVICE = 384, NET_W = 384, NET_H = 55;

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 10, 9000);
  const night = { v: root.dataset.mode === 'nuit' ? 1 : 0, target: root.dataset.mode === 'nuit' ? 1 : 0 };
  document.addEventListener('ambiance', e => { night.target = e.detail === 'nuit' ? 1 : 0; });

  /* ---------- Logo en particules ---------- */
  const img = new Image();
  img.src = 'assets/logo/logo.svg';
  await img.decode();
  const SW = 314, SH = 379, step = small ? 3 : 2;
  const c2 = document.createElement('canvas'); c2.width = SW; c2.height = SH;
  const g2 = c2.getContext('2d'); g2.drawImage(img, 0, 0, SW, SH);
  const px = g2.getImageData(0, 0, SW, SH).data;
  const home = [], uvs = [], seeds = [];
  for (let y = 0; y < SH; y += step) for (let x = 0; x < SW; x += step) {
    if (px[(y * SW + x) * 4 + 3] < 120) continue;
    const jx = x + (Math.random() - 0.5) * step, jy = y + (Math.random() - 0.5) * step;
    home.push(jx - SW / 2, SH / 2 - jy, (Math.random() - 0.5) * 26);
    uvs.push(jx / SW, 1 - jy / SH); seeds.push(Math.random());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(home, 3));
  geo.setAttribute('aUv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  const pU = {
    uTime: { value: 0 }, uAssemble: { value: reduce ? 1 : 0 }, uScatter: { value: 0 }, uSize: { value: step * 1.3 }, uPxH: { value: 500 },
    uMouse: { value: new THREE.Vector2(1e5, 1e5) }, uMouseStr: { value: 0 }, uVel: { value: new THREE.Vector2() },
    uBurst: { value: new THREE.Vector2() }, uBurstT: { value: 99 }, uNight: night.u = { value: night.v }, uAlpha: { value: 1 }
  };
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: pU,
    vertexShader: `
      attribute vec2 aUv; attribute float aSeed;
      uniform float uTime, uAssemble, uScatter, uSize, uPxH, uMouseStr, uBurstT;
      uniform vec2 uMouse, uVel, uBurst;
      varying vec2 vUv; varying float vSeed, vA;
      void main(){
        vec3 p = position;
        /* arrivée : les points convergent depuis le vide */
        vec3 rnd = (vec3(fract(aSeed*91.7), fract(aSeed*53.3), fract(aSeed*17.1)) - .5) * vec3(1400., 1400., 1000.);
        float as = clamp(uAssemble*1.6 - aSeed*.6, 0., 1.);
        p += rnd * (1. - as*as*(3.-2.*as));
        /* respiration */
        p.x += sin(uTime*.8 + aSeed*30. + position.y*.03)*1.1;
        p.y += cos(uTime*.7 + aSeed*20. + position.x*.03)*1.1;
        /* la souris écarte les points */
        vec2 d = p.xy - uMouse; float dl = length(d);
        float f = pow(max(0., 1. - dl/70.), 2.) * uMouseStr;
        p.xy += d/max(dl, .001) * f * 34. + uVel * f * .5;
        p.z += (aSeed - .5) * f * 90.;
        /* clic : explosion puis retour */
        float bt = uBurstT / .2, amp = bt * exp(1. - bt);
        vec2 bd = p.xy - uBurst; float bl = length(bd);
        float bf = max(0., 1. - bl/330.) * amp;
        p.xy += bd/max(bl, .001) * bf * (60. + aSeed*190.);
        p.z += (aSeed - .5) * bf * 340.;
        /* défilement : le logo se disperse */
        vec3 dir = normalize(vec3(position.xy*.006 + vec2(aSeed-.5, fract(aSeed*7.)-.5), aSeed-.3));
        p += dir * uScatter * (80. + aSeed*420.);
        p.y += uScatter*uScatter*160.*aSeed;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float tw = .82 + .18*sin(uTime*3. + aSeed*60.);
        gl_PointSize = min(uSize * uPxH / -mv.z * tw * (.7 + aSeed*.6), 28.);
        vUv = aUv; vSeed = aSeed; vA = (1. - uScatter*.85) * (.25 + .75*as);
      }`,
    fragmentShader: `
      uniform float uNight, uTime, uAlpha;
      varying vec2 vUv; varying float vSeed, vA;
      void main(){
        float d = length(gl_PointCoord - .5);
        if (d > .5) discard;
        float a = smoothstep(.5, .12, d);
        vec3 navy = vec3(.16,.2,.4), lav = vec3(.5,.43,.97), gold = vec3(.9,.75,.4), teal = vec3(.27,.55,.62);
        float g = vUv.y + .12*sin(uTime*.5 + vUv.x*5.);
        vec3 aube = mix(navy, lav, smoothstep(.05, .95, g));
        aube = mix(aube, teal, smoothstep(.55, 1., vUv.x - vUv.y*.4) * .55);
        aube = mix(aube, gold, step(.9, vSeed));
        float sweep = smoothstep(.07, 0., abs(vUv.x*.6 + vUv.y*.4 - mod(uTime*.12, 1.6) + .2));
        aube += sweep * .45;
        aube = mix(aube, vec3(1.), step(.965, vSeed)*.85);
        vec3 nuit = vec3(mix(.5, 1., vSeed)) + sweep*.3;
        gl_FragColor = vec4(mix(aube, nuit, uNight), a * vA * uAlpha);
      }`
  });
  const logo = new THREE.Points(geo, pMat);
  logo.frustumCulled = false;
  logo.scale.setScalar(0.5);
  const logoPivot = new THREE.Group();
  logoPivot.rotation.order = 'YXZ';
  logoPivot.add(logo);
  scene.add(logoPivot);

  /* ---------- Court de tennis ---------- */
  const court = new THREE.Group();
  court.position.y = GROUND;
  scene.add(court);
  const cU = { uDraw: { value: 0 }, uNight: night.u, uAlpha: { value: 1 } };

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

  /* ---------- Galerie en globe ---------- */
  const globe = new THREE.Group();
  globe.rotation.order = 'YXZ';
  scene.add(globe);
  const tiles = [];
  const GR = 820;
  const tileGeo = new THREE.PlaneGeometry(1, 1, 10, 10);
  const tileVert = `
    uniform vec2 uSize; uniform float uR;
    varying vec2 vUv; varying float vF;
    void main(){
      vec3 p = position;
      vec2 q = p.xy * uSize;
      p.z -= dot(q, q) / (2. * uR);
      vec4 wp = modelMatrix * vec4(p, 1.);
      vec3 wn = normalize(mat3(modelMatrix) * vec3(0., 0., 1.));
      vF = dot(wn, normalize(cameraPosition - wp.xyz));
      vUv = uv;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const tileFrag = `
    uniform sampler2D uTex; uniform float uHas, uNight, uHover, uAlpha, uImgA, uPlA;
    uniform vec3 uTint;
    varying vec2 vUv; varying float vF;
    void main(){
      vec2 uv = vUv;
      float r = uPlA / uImgA;
      if (r > 1.) uv.y = (uv.y - .5) / r + .5; else uv.x = (uv.x - .5) * r + .5;
      vec3 c = uHas > .5 ? texture2D(uTex, uv).rgb : uTint;
      float l = dot(c, vec3(.299, .587, .114));
      c = mix(c, vec3(l) * 1.05, uNight);
      c *= mix(.94, 1.1, uHover);
      float face = smoothstep(-.1, .5, vF);
      vec3 back = mix(vec3(1.), vec3(.5), uNight);
      if (!gl_FrontFacing) { c = back; face = 0.; }
      gl_FragColor = vec4(c, uAlpha * mix(gl_FrontFacing ? .14 : .1, 1., face));
    }`;

  let projets = [];
  try { projets = (await (await fetch('content/projets.json')).json()).projets || []; } catch (e) {}
  const pics = [];
  projets.forEach(p => {
    const list = [p.couverture, ...(p.medias || []).filter(m => m.type === 'image').map(m => m.src)].filter(Boolean);
    list.forEach(src => pics.push({ src, p }));
  });
  const COUNT = pics.length ? Math.max(pics.length, small ? 40 : 60) : 0;
  const gold = 2.399963;
  const texCache = new Map();
  for (let i = 0; i < COUNT; i++) {
    const pic = pics[i % pics.length];
    const yy = 1 - (i + 0.5) / COUNT * 2, rr = Math.sqrt(1 - yy * yy), th = gold * i;
    const dest = new THREE.Vector3(Math.cos(th) * rr * GR, yy * GR * 0.92, Math.sin(th) * rr * GR);
    const u = {
      uTex: { value: null }, uHas: { value: 0 }, uNight: night.u, uHover: { value: 0 }, uAlpha: { value: 1 },
      uImgA: { value: 1.33 }, uPlA: { value: 1.33 }, uSize: { value: new THREE.Vector2(200, 150) }, uR: { value: GR },
      uTint: { value: new THREE.Color().setHSL(0.68 + Math.random() * 0.08, 0.5, 0.75) }
    };
    const m = new THREE.Mesh(tileGeo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: tileVert, fragmentShader: tileFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(dest);
    m.lookAt(dest.clone().multiplyScalar(2));
    m.userData = { dest, pic, u, w: 200, h: 150, hover: 0, delay: (i % 12) / 12 * 0.35 };
    m.visible = false;
    globe.add(m); tiles.push(m);
  }
  function sizeTile(m, aspect) {
    const a = clamp(aspect, 0.62, 1.8), area = small ? 34000 : 40000;
    const w = Math.sqrt(area * a), h = w / a;
    Object.assign(m.userData, { w, h });
    m.userData.u.uSize.value.set(w, h); m.userData.u.uPlA.value = a; m.userData.u.uImgA.value = aspect;
  }
  tiles.forEach(m => sizeTile(m, 1.33));
  let texturesAsked = false;
  function loadTextures() {
    if (texturesAsked) return; texturesAsked = true;
    const maxA = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    pics.forEach(({ src }) => {
      if (texCache.has(src)) return;
      const im = new Image(); im.decoding = 'async'; im.src = src;
      const entry = { tex: null, aspect: 1.33 }; texCache.set(src, entry);
      im.decode().then(() => {
        const s = Math.min(1, 512 / Math.max(im.naturalWidth, im.naturalHeight));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxA; t.minFilter = THREE.LinearMipmapLinearFilter;
        entry.tex = t; entry.aspect = im.naturalWidth / im.naturalHeight;
        tiles.forEach(m => { if (m.userData.pic.src === src) { m.userData.u.uTex.value = t; m.userData.u.uHas.value = 1; sizeTile(m, entry.aspect); } });
      }).catch(() => {});
    });
  }

  /* ---------- Taille ---------- */
  let W = 1, H = 1, fit = 1;
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    fit = Math.max(1, 0.78 / camera.aspect);
    pU.uPxH.value = (H * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(17.5)));
    measure();
  }

  /* ---------- Le scénario de la caméra, réglé sur les sections ---------- */
  const secs = {};
  function measure() {
    ['top', 'jeu', 'projets', 'apropos', 'galerie', 'contact'].forEach(id => {
      const el = document.getElementById(id);
      if (el) secs[id] = { top: el.offsetTop, h: el.offsetHeight };
    });
  }
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(measure).observe(document.body);
  resize();

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function keys() {
    const vh = innerHeight, J = secs.jeu, P = secs.projets, G = secs.galerie;
    const JL = Math.max(1, J.h - vh), GL = Math.max(1, G.h - vh);
    const mob = camera.aspect < 0.9;
    const heroY = mob ? -150 * fit : -20;
    return [
      { y: 0, pos: V(0, 0, 1000), tgt: V(0, heroY, 0), op: 1, draw: 0, scat: 0, gal: 0 },
      { y: J.top, pos: V(0, 560, 1700), tgt: V(0, -170, 0), op: 1, draw: 1, scat: 0, gal: 0 },
      { y: J.top + JL * 0.5, pos: V(-1250, -170, 420), tgt: V(0, -110, 0), op: 1, draw: 1, scat: 0, gal: 0 },
      { y: J.top + JL, pos: V(0, 2050, 760), tgt: V(0, -260, -40), op: 1, draw: 1, scat: 0, gal: 0 },
      { y: P.top + vh * 0.55, pos: V(0, 2600, 2400), tgt: V(0, 500, 0), op: 0, draw: 1, scat: 1, gal: 0 },
      { y: G.top - vh * 0.75, pos: V(0, -400, 3600), tgt: V(0, 0, 0), op: 0, draw: 0, scat: 1, gal: 0 },
      { y: G.top, pos: V(0, 150, 2500), tgt: V(0, 0, 0), op: 1, draw: 0, scat: 0, gal: 1 },
      { y: G.top + GL, pos: V(0, -60, 2250), tgt: V(0, 0, 0), op: 1, draw: 0, scat: 0, gal: 1 },
      { y: G.top + GL + vh, pos: V(0, -260, 2700), tgt: V(0, 120, 0), op: 0.55, draw: 0, scat: 0, gal: 1 }
    ];
  }
  const cam = { pos: V(0, 0, 1000), tgt: V(0, 0, 0), op: 1, draw: 0, scat: 0, gal: 0, galK: 0 };
  function story(y) {
    if (!secs.jeu || !secs.galerie || !secs.projets) return;
    const K = keys();
    let i = 0;
    while (i < K.length - 2 && y > K[i + 1].y) i++;
    const a = K[i], b = K[i + 1];
    const t = ease(clamp((y - a.y) / Math.max(1, b.y - a.y), 0, 1));
    const gal = a.gal + (b.gal - a.gal) * t, fitG = Math.max(1, 1.2 / camera.aspect), f = fit + (Math.max(fit, fitG) - fit) * gal;
    cam.pos.lerpVectors(a.pos, b.pos, t).sub(V(0, a.tgt.y + (b.tgt.y - a.tgt.y) * t, 0)).multiplyScalar(f).add(V(0, a.tgt.y + (b.tgt.y - a.tgt.y) * t, 0));
    cam.tgt.lerpVectors(a.tgt, b.tgt, t);
    cam.op = a.op + (b.op - a.op) * t;
    cam.draw = a.draw + (b.draw - a.draw) * t;
    cam.scat = a.scat + (b.scat - a.scat) * t;
    cam.gal = a.gal + (b.gal - a.gal) * t;
    cam.inGallery = y > secs.projets.top + secs.projets.h; // la galerie se forme après les projets
    cam.galScroll = clamp((y - secs.galerie.top) / Math.max(1, secs.galerie.h - innerHeight), 0, 1);
    if (y > secs.apropos.top - innerHeight * 1.5) loadTextures();
  }

  /* ---------- Souris ---------- */
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(), hit = new THREE.Vector3();
  let pointerIn = false, lastLocal = null, mvx = 0, mvy = 0;
  addEventListener('pointermove', e => {
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    pointerIn = true;
    if (galDrag) dragMove(e);
    else if (galleryLive) hoverTile();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointerIn = false; });

  function logoLocal() {
    ray.setFromCamera(ndc, camera);
    plane.setFromNormalAndCoplanarPoint(V(0, 0, 1).applyQuaternion(logo.getWorldQuaternion(new THREE.Quaternion())), logo.getWorldPosition(new THREE.Vector3()));
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    const l = logo.worldToLocal(hit.clone());
    return new THREE.Vector2(l.x, l.y);
  }

  /* Clic sur le logo : explosion ; trois clics rapides : easter egg */
  let taps = 0, tapT = 0;
  addEventListener('pointerdown', e => {
    if (e.button || cam.op < 0.5 || cam.inGallery || e.target.closest('a,button,input,.hud,.sheet,.lb,.reel-modal,#court')) return;
    const l = logoLocal();
    if (!l || Math.abs(l.x) > 230 || Math.abs(l.y) > 260) return;
    pU.uBurst.value.copy(l); pU.uBurstT.value = 0;
    const n = performance.now(); taps = n - tapT < 900 ? taps + 1 : 1; tapT = n;
    if (taps >= 3) { taps = 0; document.dispatchEvent(new CustomEvent('logo-triple')); }
  });

  /* Galerie : glisser pour tourner, survol, clic pour ouvrir */
  const galPin = $('#galerie .gal-pin');
  let galleryLive = false, galDrag = null, rotY = 0, rotX = 0, velY = 0, hovered = null;
  function hoverTile() {
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(tiles.filter(m => m.visible), false)[0];
    const m = h && h.object.userData.u.uAlpha.value > 0.5 ? h.object : null;
    if (m === hovered) return;
    hovered = m;
    document.body.dataset.ghover = m ? '1' : '';
    document.dispatchEvent(new CustomEvent('gallery-hover', { detail: m ? m.userData.pic.p : null }));
  }
  galPin?.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('a,button')) return;
    galDrag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, touch: e.pointerType !== 'mouse' };
  });
  function dragMove(e) {
    const dx = e.clientX - galDrag.x, dy = e.clientY - galDrag.y;
    galDrag.x = e.clientX; galDrag.y = e.clientY;
    if (Math.hypot(e.clientX - galDrag.sx, e.clientY - galDrag.sy) > 6) galDrag.moved = true;
    rotY += dx * 0.005; velY = dx * 0.005;
    if (!galDrag.touch) rotX = clamp(rotX + dy * 0.003, -0.5, 0.5);
  }
  addEventListener('pointerup', () => {
    if (!galDrag) return;
    const was = galDrag; galDrag = null;
    if (!was.moved) { hoverTile(); if (hovered) document.dispatchEvent(new CustomEvent('open-project', { detail: hovered.userData.pic.p.slug })); }
  });
  addEventListener('pointercancel', () => { galDrag = null; });

  /* ---------- Boucle ---------- */
  const clock = new THREE.Clock();
  let smY = scrollY, mStr = 0, ballT = 0, ballFrom = V(-120, 0, -600), ballTo = V(140, 0, 600), wasDrawn = true;
  const mouseL = new THREE.Vector2(1e5, 1e5);
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    smY += (scrollY - smY) * (reduce ? 1 : 0.18);
    story(smY);
    canvas.style.opacity = cam.op.toFixed(3);
    if (cam.op < 0.01) { if (wasDrawn) { renderer.clear(); wasDrawn = false; } return; }
    wasDrawn = true;

    night.v += (night.target - night.v) * 0.08; night.u.value = night.v;
    pU.uTime.value = reduce ? 0 : time;
    if (pU.uAssemble.value < 1) pU.uAssemble.value = Math.min(1, pU.uAssemble.value + dt / 2.4);
    pU.uBurstT.value += dt;
    pU.uScatter.value = cam.scat;

    /* caméra */
    camera.position.copy(cam.pos);
    if (!reduce && !cam.inGallery && pointerIn) camera.position.x += ndc.x * 40 * fit, camera.position.y += ndc.y * 26 * fit;
    camera.lookAt(cam.tgt);

    /* le logo fait face à la caméra, avec une légère inclinaison vers la souris */
    const d = camera.position.clone().sub(logoPivot.position);
    const yaw = Math.atan2(d.x, d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    logoPivot.rotation.set(-pitch * 0.9 + (pointerIn ? -ndc.y * 0.08 : 0), yaw + (pointerIn ? ndc.x * 0.12 : 0), 0);
    logoPivot.position.y = reduce ? 0 : Math.sin(time * 0.9) * 6 * cam.draw;

    /* souris -> repère du logo */
    const l = !reduce && pointerIn && !cam.inGallery ? logoLocal() : null;
    if (l) {
      if (mouseL.x > 1e4) mouseL.copy(l);
      const vx = l.x - mouseL.x, vy = l.y - mouseL.y;
      mvx = mvx * 0.8 + vx * 0.2; mvy = mvy * 0.8 + vy * 0.2;
      mouseL.lerp(l, 0.35);
    }
    mStr += ((l ? 1 : 0) - mStr) * 0.1;
    pU.uMouse.value.copy(mouseL); pU.uMouseStr.value = mStr;
    pU.uVel.value.set(clamp(mvx, -40, 40), clamp(mvy, -40, 40));

    /* court */
    court.visible = cam.draw > 0.001 && !cam.inGallery;
    cU.uDraw.value = cam.draw;
    if (court.visible) {
      ballT += dt / 1.5;
      if (ballT >= 1) { ballT = 0; ballFrom.copy(ballTo); ballTo.set((Math.random() - 0.5) * 420, 0, ballFrom.z > 0 ? -600 : 600); }
      const t = reduce ? 0.5 : ballT, land = 0.76;
      let h;
      if (t < land) { const u = t / land; h = 55 * (1 - u) + 230 * 4 * u * (1 - u); }
      else { const u = (t - land) / (1 - land); h = 55 * u + 70 * 4 * u * (1 - u); }
      ball.position.set(ballFrom.x + (ballTo.x - ballFrom.x) * t, 8 + h, ballFrom.z + (ballTo.z - ballFrom.z) * t);
      shadow.position.set(ball.position.x, 2, ball.position.z);
      shadow.scale.setScalar(1 + h / 160);
      const bv = clamp((cam.draw - 0.7) / 0.3, 0, 1);
      ball.material.opacity = bv; shadow.material.opacity = 0.22 * bv * (1 - night.v * 0.5);
      ball.material.color.set(night.v > 0.5 ? '#ededed' : '#d9ec3f');
      shadow.material.color.set(night.v > 0.5 ? '#ffffff' : '#1c2140');
    }

    /* galerie */
    galleryLive = cam.inGallery && cam.gal > 0.98 && cam.op > 0.5;
    globe.visible = cam.inGallery && cam.gal > 0.001;
    if (globe.visible) {
      if (!galDrag) { velY *= 0.94; rotY += velY + (reduce ? 0 : 0.0012); rotX *= 0.97; }
      globe.rotation.set(rotX + 0.12, rotY + cam.galScroll * Math.PI * 0.8, 0);
      tiles.forEach(m => {
        const ud = m.userData;
        const e = ease(clamp((cam.gal - ud.delay) / (1 - ud.delay), 0, 1));
        m.visible = e > 0.001;
        if (!m.visible) return;
        m.position.copy(ud.dest).multiplyScalar(0.15 + 0.85 * e);
        ud.hover += ((m === hovered ? 1 : 0) - ud.hover) * 0.15;
        const s = e * (1 + ud.hover * 0.12);
        m.scale.set(ud.w * s, ud.h * s, 1);
        ud.u.uHover.value = ud.hover; ud.u.uAlpha.value = e;
      });
    }
    if (!galleryLive && hovered) { hovered = null; document.body.dataset.ghover = ''; document.dispatchEvent(new CustomEvent('gallery-hover', { detail: null })); }
    pU.uAlpha.value = cam.inGallery ? 0.9 : 1;

    renderer.render(scene, camera);
  }
  frame();
  root.classList.add('gl');
}

if (canvas) start().catch(err => console.warn('Scène 3D indisponible, version 2D conservée.', err));
