/* La scène 3D du site, dans une seule toile fixe derrière le contenu.
   Le logo en particules (en volume, calculé sur la carte graphique) sert de guide :
   accueil → (projets) → trois décors, comme trois chaînes de télé : le lac, ma chambre, le court
   → (profil) → la galerie en globe autour du logo.
   La caméra suit le défilement. Sans WebGL, le logo 2D et la grille d'images (HTML) restent affichés. */
import * as THREE from 'three';
import { buildCourt } from './scenes/court.js';
import { buildLac, WATER } from './scenes/lac.js';
import { buildChambre } from './scenes/chambre.js';

const root = document.documentElement;
const canvas = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const small = matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LAKE = V(-9000, 0, 0), ROOM = V(9000, 0, 0);
const TRAIL = 10;

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 10, 14000);
  const isNight = () => root.dataset.mode === 'nuit' ? 1 : 0;
  const night = { value: isNight() };
  let nightTarget = night.value;
  document.addEventListener('ambiance', e => { nightTarget = e.detail === 'nuit' ? 1 : 0; });

  /* ---------- Logo en particules, avec de l'épaisseur ---------- */
  const img = new Image();
  img.src = 'assets/logo/logo.svg';
  await img.decode();
  const SW = 314, SH = 379, step = small ? 3 : 2, DEPTH = 70;
  const c2 = document.createElement('canvas'); c2.width = SW; c2.height = SH;
  const g2 = c2.getContext('2d'); g2.drawImage(img, 0, 0, SW, SH);
  const px = g2.getImageData(0, 0, SW, SH).data;
  const alphaAt = (x, y) => (x < 0 || y < 0 || x >= SW || y >= SH) ? 0 : px[(y * SW + x) * 4 + 3];
  const home = [], uvs = [], seeds = [];
  for (let y = 0; y < SH; y += step) for (let x = 0; x < SW; x += step) {
    if (alphaAt(x, y) < 120) continue;
    const edge = alphaAt(x - 4, y) < 120 || alphaAt(x + 4, y) < 120 || alphaAt(x, y - 4) < 120 || alphaAt(x, y + 4) < 120;
    const layers = edge ? 5 : 2; // bords plus denses : on lit la tranche quand le logo tourne
    for (let k = 0; k < layers; k++) {
      const jx = x + (Math.random() - 0.5) * step, jy = y + (Math.random() - 0.5) * step;
      const z = edge ? (k / (layers - 1) - 0.5) * DEPTH : (k ? 0.5 : -0.5) * DEPTH * (0.9 + Math.random() * 0.1);
      home.push(jx - SW / 2, SH / 2 - jy, z + (Math.random() - 0.5) * 4);
      uvs.push(jx / SW, 1 - jy / SH); seeds.push(Math.random());
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(home, 3));
  geo.setAttribute('aUv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  const trail = Array.from({ length: TRAIL }, () => V(1e5, 1e5, 0));
  const pU = {
    uTime: { value: 0 }, uAssemble: { value: reduce ? 1 : 0 }, uScatter: { value: 0 }, uSize: { value: step * 1.15 }, uPxH: { value: 500 },
    uTrail: { value: trail }, uBurst: { value: new THREE.Vector2() }, uBurstT: { value: 99 }, uNight: night, uAlpha: { value: 1 }
  };
  const vertexShader = `
      attribute vec2 aUv; attribute float aSeed;
      uniform float uTime, uAssemble, uScatter, uSize, uPxH, uBurstT;
      uniform vec2 uBurst; uniform vec3 uTrail[${TRAIL}];
      varying vec2 vUv; varying float vSeed, vA, vZ;
      void main(){
        vec3 p = position;
        vec3 rnd = (vec3(fract(aSeed*91.7), fract(aSeed*53.3), fract(aSeed*17.1)) - .5) * vec3(1400., 1400., 1000.);
        float as = clamp(uAssemble*1.6 - aSeed*.6, 0., 1.);
        p += rnd * (1. - as*as*(3.-2.*as));
        p.x += sin(uTime*.8 + aSeed*30. + position.y*.03)*1.1;
        p.y += cos(uTime*.7 + aSeed*20. + position.x*.03)*1.1;
        /* traînée de la souris : les points sont poussés, enroulés et soulevés le long du chemin, bord irrégulier */
        float n = .65 + .7*fract(aSeed*13.7 + sin(position.x*.05 + position.y*.07)*.5);
        vec3 disp = vec3(0.);
        for (int i = 0; i < ${TRAIL}; i++) {
          vec3 tr = uTrail[i];
          if (tr.z < .01) continue;
          vec2 d = p.xy - tr.xy; float dl = length(d);
          float rad = (36. + 46.*tr.z) * n;
          float f = pow(max(0., 1. - dl/rad), 2.) * tr.z;
          vec2 dir = d / max(dl, .001);
          disp.xy += dir * f * 22. + vec2(-dir.y, dir.x) * f * 16.;
          disp.z += (aSeed - .5) * f * 150. + f * 30.;
        }
        p += disp;
        float bt = uBurstT / .2, amp = bt * exp(1. - bt);
        vec2 bd = p.xy - uBurst; float bl = length(bd);
        float bf = max(0., 1. - bl/330.) * amp;
        p.xy += bd/max(bl, .001) * bf * (60. + aSeed*190.);
        p.z += (aSeed - .5) * bf * 340.;
        vec3 dir = normalize(vec3(position.xy*.006 + vec2(aSeed-.5, fract(aSeed*7.)-.5), aSeed-.3));
        p += dir * uScatter * (80. + aSeed*420.);
        p.y += uScatter*uScatter*160.*aSeed;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float tw = .82 + .18*sin(uTime*3. + aSeed*60.);
        gl_PointSize = min(uSize * uPxH / -mv.z * tw * (.7 + aSeed*.6), 26.);
        vUv = aUv; vSeed = aSeed; vZ = position.z / ${DEPTH}.;
        vA = (1. - uScatter*.85) * (.25 + .75*as);
      }`;
  const fragmentShader = `
      uniform float uNight, uTime, uAlpha;
      varying vec2 vUv; varying float vSeed, vA, vZ;
      void main(){
        float d = length(gl_PointCoord - .5);
        if (d > .5) discard;
        float a = smoothstep(.5, .12, d);
        vec3 navy = vec3(.16,.2,.4), lav = vec3(.5,.43,.97), gold = vec3(.9,.75,.4), teal = vec3(.27,.55,.62);
        float g = vUv.y + .12*sin(uTime*.5 + vUv.x*5.);
        vec3 aube = mix(navy, lav, smoothstep(.05, .95, g));
        aube = mix(aube, teal, smoothstep(.55, 1., vUv.x - vUv.y*.4) * .55);
        aube *= .78 + .3*(vZ + .5);   /* l'avant plus clair que l'arrière : on sent le volume */
        aube = mix(aube, gold, step(.9, vSeed));
        float sweep = smoothstep(.07, 0., abs(vUv.x*.6 + vUv.y*.4 - mod(uTime*.12, 1.6) + .2));
        aube += sweep * .45;
        aube = mix(aube, vec3(1.), step(.965, vSeed)*.85);
        vec3 nuit = vec3(mix(.45, 1., vSeed) * (.75 + .3*(vZ + .5))) + sweep*.3;
        gl_FragColor = vec4(mix(aube, nuit, uNight), a * vA * uAlpha);
      }`;
  const pMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: pU, vertexShader, fragmentShader });
  const logo = new THREE.Points(geo, pMat);
  logo.frustumCulled = false; logo.renderOrder = 10;
  logo.scale.setScalar(0.5);
  const logoPivot = new THREE.Group();
  logoPivot.rotation.order = 'YXZ';
  logoPivot.add(logo);
  scene.add(logoPivot);
  // Reflet du logo dans le lac
  const rMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...pU, uAlpha: { value: 0 } }, vertexShader, fragmentShader });
  const mirror = new THREE.Group(); mirror.rotation.order = 'YXZ';
  const reflLogo = new THREE.Points(geo, rMat); reflLogo.frustumCulled = false; reflLogo.renderOrder = 3; reflLogo.scale.set(0.5, 0.5, 0.5);
  mirror.add(reflLogo); scene.add(mirror);

  /* ---------- Décors ---------- */
  const court = buildCourt(night); scene.add(court.group);
  const lac = buildLac(night, small); lac.group.position.copy(LAKE); scene.add(lac.group);
  const chambre = buildChambre(night, img); chambre.group.position.copy(ROOM); scene.add(chambre.group);

  /* ---------- Galerie en globe ---------- */
  const globe = new THREE.Group();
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
      vec3 c = uHas > .5 ? texture2D(uTex, uv).rgb : mix(uTint, vec3(.2), uNight);
      c *= mix(.94, 1.1, uHover);
      float face = smoothstep(-.1, .5, vF);
      vec3 back = mix(vec3(1.), vec3(.5), uNight);
      if (!gl_FrontFacing) { c = back; face = 0.; }
      gl_FragColor = vec4(c, uAlpha * mix(gl_FrontFacing ? .14 : .1, 1., face));
    }`;
  let projets = [];
  try { projets = (await (await fetch('content/projets.json')).json()).projets || []; } catch (e) {}
  const pics = [];
  projets.forEach(p => [p.couverture, ...(p.medias || []).filter(m => m.type === 'image').map(m => m.src)].filter(Boolean).forEach(src => pics.push({ src, p })));
  const COUNT = pics.length ? Math.max(pics.length, small ? 40 : 60) : 0;
  for (let i = 0; i < COUNT; i++) {
    const pic = pics[i % pics.length];
    const yy = 1 - (i + 0.5) / COUNT * 2, rr = Math.sqrt(1 - yy * yy), th = 2.399963 * i;
    const dest = V(Math.cos(th) * rr * GR, yy * GR * 0.92, Math.sin(th) * rr * GR);
    const u = {
      uTex: { value: null }, uHas: { value: 0 }, uNight: night, uHover: { value: 0 }, uAlpha: { value: 1 },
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
    [...new Set(pics.map(p => p.src))].forEach(src => {
      const im = new Image(); im.decoding = 'async'; im.src = src;
      im.decode().then(() => {
        const s = Math.min(1, 512 / Math.max(im.naturalWidth, im.naturalHeight));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxA; t.minFilter = THREE.LinearMipmapLinearFilter;
        tiles.forEach(m => { if (m.userData.pic.src === src) { m.userData.u.uTex.value = t; m.userData.u.uHas.value = 1; sizeTile(m, im.naturalWidth / im.naturalHeight); } });
      }).catch(() => {});
    });
  }

  /* ---------- Taille ---------- */
  let W = 1, H = 1, fit = 1, pxH = 500;
  const secs = {};
  function measure() {
    ['top', 'projets', 'univers', 'apropos', 'galerie'].forEach(id => {
      const el = document.getElementById(id);
      if (el) secs[id] = { top: el.offsetTop, h: el.offsetHeight };
    });
  }
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    fit = Math.max(1, 0.78 / camera.aspect);
    pxH = pU.uPxH.value = (H * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(17.5)));
    measure();
  }
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(measure).observe(document.body);
  resize();

  /* ---------- Le scénario : une image clé par moment de la page ---------- */
  const O = V(0, 0, 0);
  const at = (base, x, y, z) => base.clone().add(V(x, y, z));
  function keys() {
    const vh = innerHeight, P = secs.projets, U = secs.univers, A = secs.apropos, G = secs.galerie;
    const UL = Math.max(1, U.h - vh), GL = Math.max(1, G.h - vh), u = f => U.top + UL * f;
    const heroY = camera.aspect < 0.9 ? -150 * fit : -20;
    const k = (y, z, pos, tgt, o = {}) => ({ y, z, pos, tgt, op: 1, draw: 0, scat: 0, gal: 0, lg: O, ls: 1, ...o });
    const lakeLogo = at(LAKE, 0, 250, -520), roomLogo = at(ROOM, 90, 380, 40);
    return [
      k(0, 'hero', V(0, 0, 1000), V(0, heroY, 0)),
      k(P.top - vh * 0.15, 'hero', V(0, 260, 1500), V(0, 100, 0), { op: 0, scat: 1 }),
      k(U.top - vh * 0.8, 'lac', at(LAKE, 0, 460, 3000), at(LAKE, 0, 120, -600), { op: 0, scat: 0.7, lg: lakeLogo, ls: 0.9 }),
      k(u(0.02), 'lac', at(LAKE, 0, 170, 2300), at(LAKE, 0, 70, -500), { lg: lakeLogo, ls: 0.9 }),
      k(u(0.24), 'lac', at(LAKE, -430, -80, 1500), at(LAKE, 160, 90, -320), { lg: lakeLogo, ls: 0.9 }),
      k(u(0.3), 'lac', at(LAKE, -520, -110, 1300), at(LAKE, 160, 90, -320), { op: 0, lg: lakeLogo, ls: 0.9 }),
      k(u(0.3) + 1, 'chambre', at(ROOM, 1500, 760, 2000), at(ROOM, -300, 0, -150), { op: 0, lg: roomLogo, ls: 0.55 }),
      k(u(0.37), 'chambre', at(ROOM, 1000, 460, 1500), at(ROOM, -330, 40, -150), { lg: roomLogo, ls: 0.55 }),
      k(u(0.58), 'chambre', at(ROOM, -60, 190, 560), at(ROOM, -470, 230, -240), { lg: roomLogo, ls: 0.55 }),
      k(u(0.64), 'chambre', at(ROOM, -120, 210, 420), at(ROOM, -470, 230, -240), { op: 0, lg: roomLogo, ls: 0.55 }),
      k(u(0.64) + 1, 'court', V(0, 900, 2400), V(0, -170, 0), { op: 0, draw: 0.3 }),
      k(u(0.71), 'court', V(0, 560, 1700), V(0, -170, 0), { draw: 1 }),
      k(u(0.86), 'court', V(-1250, -170, 420), V(0, -110, 0), { draw: 1 }),
      k(u(1), 'court', V(0, 2050, 760), V(0, -260, -40), { draw: 1 }),
      k(A.top + vh * 0.5, 'court', V(0, 2600, 2400), V(0, 500, 0), { op: 0, draw: 1, scat: 1 }),
      k(G.top - vh * 0.75, 'gal', V(0, -400, 3600), O, { op: 0, scat: 1 }),
      k(G.top, 'gal', V(0, 150, 2500), O, { gal: 1 }),
      k(G.top + GL, 'gal', V(0, -60, 2250), O, { gal: 1 }),
      k(G.top + GL + vh, 'gal', V(0, -260, 2700), V(0, 120, 0), { op: 0.55, gal: 1 })
    ];
  }
  const cam = { pos: V(0, 0, 1000), tgt: V(), lg: V(), ls: 1, op: 1, draw: 0, scat: 0, gal: 0, zones: new Set(['hero']), zone: 'hero' };
  function story(y) {
    if (!secs.univers || !secs.galerie || !secs.projets || !secs.apropos) return;
    const K = keys();
    let i = 0;
    while (i < K.length - 2 && y > K[i + 1].y) i++;
    const a = K[i], b = K[i + 1];
    const t = ease(clamp((y - a.y) / Math.max(1, b.y - a.y), 0, 1));
    const mix = f => a[f] + (b[f] - a[f]) * t;
    cam.op = mix('op'); cam.draw = mix('draw'); cam.scat = mix('scat'); cam.gal = mix('gal'); cam.ls = mix('ls');
    cam.tgt.lerpVectors(a.tgt, b.tgt, t);
    cam.lg.lerpVectors(a.lg, b.lg, t);
    const fitG = Math.max(1, 1.2 / camera.aspect), f = fit + (Math.max(fit, fitG) - fit) * cam.gal;
    cam.pos.lerpVectors(a.pos, b.pos, t).sub(cam.tgt).multiplyScalar(f).add(cam.tgt);
    cam.zones = new Set([a.z, b.z]);
    cam.zone = t < 0.5 ? a.z : b.z;
    cam.galScroll = clamp((y - secs.galerie.top) / Math.max(1, secs.galerie.h - innerHeight), 0, 1);
    if (y > secs.apropos.top - innerHeight * 1.5) loadTextures();
  }

  /* ---------- Souris ---------- */
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(), hit = V();
  let pointerIn = false;
  addEventListener('pointermove', e => {
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    pointerIn = true;
    if (galDrag) dragMove(e);
    else if (galleryLive) hoverTile();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointerIn = false; });
  function logoLocal() {
    ray.setFromCamera(ndc, camera);
    plane.setFromNormalAndCoplanarPoint(V(0, 0, 1).applyQuaternion(logo.getWorldQuaternion(new THREE.Quaternion())), logo.getWorldPosition(V()));
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    const l = logo.worldToLocal(hit.clone());
    return new THREE.Vector2(l.x, l.y);
  }
  let taps = 0, tapT = 0;
  addEventListener('pointerdown', e => {
    if (e.button || cam.op < 0.5 || cam.zone === 'gal' || e.target.closest('a,button,input,.hud,.sheet,.lb,.reel-modal,#court')) return;
    const l = logoLocal();
    if (!l || Math.abs(l.x) > 230 || Math.abs(l.y) > 260) return;
    pU.uBurst.value.copy(l); pU.uBurstT.value = 0;
    const n = performance.now(); taps = n - tapT < 900 ? taps + 1 : 1; tapT = n;
    if (taps >= 3 && cam.zone === 'hero') { taps = 0; document.dispatchEvent(new CustomEvent('logo-triple')); }
  });

  /* Galerie : on fait tourner le globe dans le sens du geste, dans toutes les directions */
  const galPin = document.querySelector('#galerie .gal-pin');
  const gq = new THREE.Quaternion(), qa = new THREE.Quaternion(), AX = V(1, 0, 0), AY = V(0, 1, 0);
  let galleryLive = false, galDrag = null, avx = 0, avy = 0, hovered = null, lastGS = 0;
  function spin(ax, ay) {
    if (ay) gq.premultiply(qa.setFromAxisAngle(AY, ay));
    if (ax) gq.premultiply(qa.setFromAxisAngle(AX, ax));
  }
  spin(0.12, 0);
  function hoverTile() {
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(tiles.filter(m => m.visible), false).find(h => h.object.userData.u.uAlpha.value > 0.5 && h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(ray.ray.direction) < 0);
    const m = h ? h.object : null;
    if (m === hovered) return;
    hovered = m;
    document.body.dataset.ghover = m ? '1' : '';
    document.dispatchEvent(new CustomEvent('gallery-hover', { detail: m ? m.userData.pic.p : null }));
  }
  galPin?.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('a,button')) return;
    galDrag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, touch: e.pointerType !== 'mouse', t: performance.now() };
    avx = avy = 0;
  });
  function dragMove(e) {
    const dx = e.clientX - galDrag.x, dy = galDrag.touch ? 0 : e.clientY - galDrag.y;
    galDrag.x = e.clientX; galDrag.y = e.clientY;
    if (Math.hypot(e.clientX - galDrag.sx, e.clientY - galDrag.sy) > 6) galDrag.moved = true;
    const k = 0.0045;
    spin(dy * k, dx * k);
    avx = avx * 0.5 + dy * k * 0.5; avy = avy * 0.5 + dx * k * 0.5;
  }
  addEventListener('pointerup', () => {
    if (!galDrag) return;
    const was = galDrag; galDrag = null;
    if (!was.moved) { hoverTile(); if (hovered) document.dispatchEvent(new CustomEvent('open-project', { detail: hovered.userData.pic.p.slug })); avx = avy = 0; }
  });
  addEventListener('pointercancel', () => { galDrag = null; });

  /* ---------- Boucle ---------- */
  const clock = new THREE.Clock();
  let smY = scrollY, wasDrawn = true, lastCl = -1;
  const mouseL = new THREE.Vector2(1e5, 1e5);
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    smY += (scrollY - smY) * (reduce ? 1 : 0.2);
    story(smY);
    canvas.style.opacity = cam.op.toFixed(3);
    /* les formes du fond s'effacent quand un décor occupe l'écran */
    const cl = cam.zone === 'hero' ? 1 : +(1 - cam.op).toFixed(2);
    if (cl !== lastCl) { lastCl = cl; root.style.setProperty('--cl', cl); }
    if (cam.op < 0.01) { if (wasDrawn) { renderer.clear(); wasDrawn = false; } return; }
    wasDrawn = true;

    night.value += (nightTarget - night.value) * 0.08;
    pU.uTime.value = reduce ? 0 : time;
    if (pU.uAssemble.value < 1) pU.uAssemble.value = Math.min(1, pU.uAssemble.value + dt / 2.4);
    pU.uBurstT.value += dt;
    pU.uScatter.value = cam.scat;

    camera.position.copy(cam.pos);
    if (!reduce && cam.zone !== 'gal' && pointerIn) { camera.position.x += ndc.x * 40 * fit; camera.position.y += ndc.y * 26 * fit; }
    camera.lookAt(cam.tgt);

    /* le logo : il se tourne en partie vers la caméra et suit franchement la souris, pour qu'on voie son épaisseur */
    logoPivot.position.copy(cam.lg);
    logoPivot.position.y += reduce ? 0 : Math.sin(time * 0.9) * 8;
    logoPivot.scale.setScalar(cam.ls);
    const d = camera.position.clone().sub(logoPivot.position);
    const yaw = Math.atan2(d.x, d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    const mx = pointerIn && !reduce ? ndc.x : 0, my = pointerIn && !reduce ? ndc.y : 0;
    const idle = reduce ? 0 : Math.sin(time * 0.45) * 0.18;
    logoPivot.rotation.set(-pitch * 0.85 - my * 0.3, yaw * 0.8 + mx * 0.55 + idle, 0);

    /* traînée de la souris dans le repère du logo */
    const l = !reduce && pointerIn && cam.zone !== 'gal' ? logoLocal() : null;
    for (const tr of trail) tr.z *= 0.9;
    if (l) {
      if (mouseL.x > 1e4) mouseL.copy(l);
      const sp = l.distanceTo(mouseL);
      mouseL.lerp(l, 0.5);
      if (sp > 1.5) { const tr = trail.pop(); tr.set(mouseL.x, mouseL.y, clamp(0.35 + sp / 40, 0, 1)); trail.unshift(tr); }
      else { trail[0].set(mouseL.x, mouseL.y, Math.max(trail[0].z, 0.35)); }
    }

    /* reflet dans le lac */
    const inLac = cam.zones.has('lac');
    mirror.visible = inLac;
    if (inLac) {
      mirror.position.set(logoPivot.position.x, 2 * (LAKE.y + WATER) - logoPivot.position.y, logoPivot.position.z);
      mirror.rotation.set(-logoPivot.rotation.x, logoPivot.rotation.y, 0);
      mirror.scale.set(cam.ls, -cam.ls, cam.ls);
      rMat.uniforms.uAlpha.value = 0.28;
    }

    /* décors */
    court.group.visible = cam.zones.has('court') && cam.draw > 0.001;
    if (court.group.visible) court.update(dt, cam.draw, night.value, reduce);
    lac.group.visible = inLac;
    if (inLac) lac.update(reduce ? 0 : time, night.value, pxH);
    chambre.group.visible = cam.zones.has('chambre');
    if (chambre.group.visible) chambre.update(reduce ? 0 : time, night.value);

    /* galerie */
    galleryLive = cam.zone === 'gal' && cam.gal > 0.98 && cam.op > 0.5;
    globe.visible = cam.zones.has('gal') && cam.gal > 0.001;
    if (globe.visible) {
      if (!galDrag) { avx *= 0.95; avy *= 0.95; spin(avx, avy + (reduce ? 0 : 0.0012)); }
      spin(0, (cam.galScroll - lastGS) * Math.PI * 0.8);
      globe.quaternion.copy(gq);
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
    lastGS = cam.galScroll || 0;
    if (!galleryLive && hovered) { hovered = null; document.body.dataset.ghover = ''; document.dispatchEvent(new CustomEvent('gallery-hover', { detail: null })); }
    pU.uAlpha.value = cam.zone === 'gal' ? 0.9 : 1;

    renderer.render(scene, camera);
  }
  frame();
  root.classList.add('gl');
}

if (canvas) start().catch(err => console.warn('Scène 3D indisponible, version 2D conservée.', err));
