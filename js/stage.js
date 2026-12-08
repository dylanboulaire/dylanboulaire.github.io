/* La scène 3D du site : un seul monde continu, dans une toile fixe derrière le contenu.
   Le logo en particules nous accompagne tout du long, il change de place, de taille et de perspective avec la caméra.
   Le chemin : le lac (accueil) → on recule à travers la fenêtre de ma chambre → la chambre (univers, puis les cassettes)
   → on plonge dans l'écran de montage, qui montre le court vu du dessus → le court → on s'envole dans le ciel
   → la galerie en globe → le logo revient pour le contact.
   La caméra suit le défilement. Sans WebGL, le logo 2D et la grille d'images (HTML) restent affichés. */
import * as THREE from 'three';
import { buildCourt } from './scenes/court.js';
import { buildLac, WATER } from './scenes/lac.js';
import { buildChambre, WINDOW, SCREEN } from './scenes/chambre.js';
import { createStyle, STYLES } from './style.js';

/* Les couleurs sont données telles qu'on veut les voir à l'écran : pas de conversion de couleurs automatique */
THREE.ColorManagement.enabled = false;

const root = document.documentElement;
const canvas = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const small = matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TRAIL = 10;
const progress = p => document.dispatchEvent(new CustomEvent('boot-progress', { detail: p }));

/* Le monde : la chambre au centre ; le lac derrière le mur du fond, vu par la fenêtre ;
   le court ailleurs (on y arrive par l'écran) ; la galerie dans le ciel au-dessus du court. */
const ROOM = V(0, 0, 0);
const LAKE = V(WINDOW.x, WINDOW.y - 120, WINDOW.z - 1750);   // la caméra d'accueil est à (0, 120, 1500) dans le repère du lac
const COURT = V(14000, 0, 0);
const GAL = V(14000, 3400, 0);

async function start() {
  progress(0.35);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !small, powerPreference: 'high-performance' });
  const maxPR = Math.min(devicePixelRatio, small ? 1.5 : 1.25);
  let pr = maxPR;
  renderer.setPixelRatio(pr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  /* ombres douces dans la chambre : calculées une seule fois, le décor ne bouge pas */
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  /* style des décors : ?style=anime | aquarelle | pixel | brut dans l'adresse pour comparer */
  const look = createStyle(renderer, small);
  const qs = new URLSearchParams(location.search).get('style');
  look.style = STYLES.includes(qs) ? STYLES.indexOf(qs) : 4;   // par défaut : rêve (lumière douce, brume, halo)
  root.dataset.look = STYLES[look.style];
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 8, 16000);
  const night = { value: root.dataset.mode === 'nuit' ? 1 : 0 };
  let nightTarget = night.value;
  document.addEventListener('ambiance', e => { nightTarget = e.detail === 'nuit' ? 1 : 0; });

  /* ---------- Logo en particules, avec de l'épaisseur ---------- */
  const img = new Image();
  img.src = 'assets/logo/logo.svg';
  await img.decode();
  const SW = 314, SH = 379, step = small ? 3 : 2, DEPTH = 90;
  const c2 = document.createElement('canvas'); c2.width = SW; c2.height = SH;
  const g2 = c2.getContext('2d'); g2.drawImage(img, 0, 0, SW, SH);
  const px = g2.getImageData(0, 0, SW, SH).data;
  const alphaAt = (x, y) => (x < 0 || y < 0 || x >= SW || y >= SH) ? 0 : px[(y * SW + x) * 4 + 3];
  const home = [], uvs = [], seeds = [];
  /* le logo est rempli dans toute son épaisseur (un vrai volume de particules), un peu plus dense sur les bords */
  for (let y = 0; y < SH; y += step) for (let x = 0; x < SW; x += step) {
    if (alphaAt(x, y) < 120) continue;
    const edge = alphaAt(x - 4, y) < 120 || alphaAt(x + 4, y) < 120 || alphaAt(x, y - 4) < 120 || alphaAt(x, y + 4) < 120;
    const layers = edge ? 4 : 2;
    for (let k = 0; k < layers; k++) {
      const jx = x + (Math.random() - 0.5) * step * 1.4, jy = y + (Math.random() - 0.5) * step * 1.4;
      const z = (Math.random() - 0.5) * DEPTH * (edge ? 1 : 0.92);
      home.push(jx - SW / 2, SH / 2 - jy, z);
      uvs.push(jx / SW, 1 - jy / SH); seeds.push(Math.random());
    }
  }
  /* Les autres formes que prend le logo au fil du parcours, avec le même nombre de particules :
     1 un nuage (on passe la fenêtre) · 2 une cassette VHS (les projets) · 3 une balle de tennis (le court)
     4 un anneau d'objectif (la galerie) · puis le logo revient (contact) */
  const N = seeds.length, R = Math.random;
  const S1 = new Float32Array(N * 3), S2 = new Float32Array(N * 3), S3 = new Float32Array(N * 3), S4 = new Float32Array(N * 3), seam = new Float32Array(N);
  const put = (A, i, x, y, z) => { A[i * 3] = x; A[i * 3 + 1] = y; A[i * 3 + 2] = z; };
  const gauss = () => (R() + R() + R() - 1.5) / 1.5;
  for (let i = 0; i < N; i++) {
    /* nuage : une boule pleine et duveteuse, plus dense au cœur */
    { const u = R(), th = R() * Math.PI * 2, ph = Math.acos(2 * R() - 1), r = 185 * Math.pow(u, 0.42) * (0.92 + 0.08 * Math.sin(th * 5 + ph * 3));
      put(S1, i, r * Math.sin(ph) * Math.cos(th) * 1.08, r * Math.cos(ph) * 0.96, r * Math.sin(ph) * Math.sin(th)); }
    /* cassette VHS : la boîte, sa fenêtre et ses deux bobines */
    { const W = 330, H = 200, D = 52; let x, y, z, ok = false, guard = 0;
      while (!ok && guard++ < 30) {
        const f = R();
        if (f < 0.62) {   // faces avant et arrière, percées des deux bobines
          x = (R() - 0.5) * W; y = (R() - 0.5) * H; z = (R() < 0.5 ? -1 : 1) * D / 2 + gauss() * 2;
          const h1 = Math.hypot(x + 78, y - 8), h2 = Math.hypot(x - 78, y - 8);
          ok = h1 > 36 && h2 > 36 || h1 < 14 || h2 < 14;
        } else if (f < 0.86) {   // tranches
          const t = R() * 2 * (W + H); z = (R() - 0.5) * D;
          if (t < W) { x = t - W / 2; y = H / 2; } else if (t < 2 * W) { x = t - 1.5 * W; y = -H / 2; } else if (t < 2 * W + H) { x = -W / 2; y = t - 2 * W - H / 2; } else { x = W / 2; y = t - 2 * W - 1.5 * H; }
          ok = true;
        } else {   // anneaux des bobines
          const side = R() < 0.5 ? -78 : 78, a = R() * Math.PI * 2, rr = 36 + gauss() * 3;
          x = side + Math.cos(a) * rr; y = 8 + Math.sin(a) * rr; z = (R() - 0.5) * D; ok = true;
        }
      }
      put(S2, i, x, y, z); }
    /* balle de tennis : une sphère, et sa couture qui fait le tour */
    { const onSeam = R() < 0.2; let x, y, z;
      if (onSeam) {
        const t = R() * Math.PI * 2, a = 0.75, b = 0.25;
        x = a * Math.cos(t) + b * Math.cos(3 * t); y = a * Math.sin(t) - b * Math.sin(3 * t); z = 2 * Math.sqrt(a * b) * Math.sin(2 * t);
        const l = Math.hypot(x, y, z), r = 155 + gauss() * 2; x = x / l * r; y = y / l * r; z = z / l * r; seam[i] = 1;
      } else {
        const th = R() * Math.PI * 2, ph = Math.acos(2 * R() - 1), r = 150 + gauss() * 7;
        x = r * Math.sin(ph) * Math.cos(th); y = r * Math.cos(ph); z = r * Math.sin(ph) * Math.sin(th);
      }
      put(S3, i, x, y, z); }
    /* anneau d'objectif : un tore épais et une fine bague intérieure */
    { const a = R() * Math.PI * 2; let r, t;
      if (R() < 0.82) { const b = R() * Math.PI * 2, rr = 44 * Math.sqrt(R()); r = 190 + Math.cos(b) * rr; t = Math.sin(b) * rr * 0.8; }
      else { r = 128 + gauss() * 4; t = gauss() * 5; }
      put(S4, i, Math.cos(a) * r, Math.sin(a) * r, t); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(home, 3));
  geo.setAttribute('aUv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geo.setAttribute('aS1', new THREE.BufferAttribute(S1, 3)); geo.setAttribute('aS2', new THREE.BufferAttribute(S2, 3));
  geo.setAttribute('aS3', new THREE.BufferAttribute(S3, 3)); geo.setAttribute('aS4', new THREE.BufferAttribute(S4, 3));
  geo.setAttribute('aSeam', new THREE.BufferAttribute(seam, 1));
  const trail = Array.from({ length: TRAIL }, () => V(1e5, 1e5, 0));
  const pU = {
    uTime: { value: 0 }, uAssemble: { value: reduce ? 1 : 0 }, uScatter: { value: 0 }, uSize: { value: step * 1.15 }, uPxH: { value: 500 },
    uTrail: { value: trail }, uBurst: { value: new THREE.Vector2() }, uBurstT: { value: 99 }, uPulseT: { value: 99 }, uNight: night, uAlpha: { value: 1 }, uScale: { value: 1 }, uShape: { value: 0 }
  };
  const vertexShader = `
      attribute vec2 aUv; attribute float aSeed, aSeam; attribute vec3 aS1, aS2, aS3, aS4;
      uniform float uTime, uAssemble, uScatter, uSize, uPxH, uBurstT, uPulseT, uScale, uShape;
      uniform vec2 uBurst; uniform vec3 uTrail[${TRAIL}];
      varying vec2 vUv; varying float vSeed, vA, vZ, vHeat, vSeam, vCore, vHalo, vBall, vLit;
      vec3 shapeAt(float k){
        if (k < .5) return position;
        if (k < 1.5) return aS1;
        if (k < 2.5) return aS2;
        if (k < 3.5) {
          // la balle se balance doucement au lieu de tourner : sa couture en « sourire » reste toujours lisible
          float a = .55 + sin(uTime*.42)*.38, b = -.35 + sin(uTime*.31)*.12;
          vec3 q = vec3(aS3.x*cos(a) + aS3.z*sin(a), aS3.y, -aS3.x*sin(a) + aS3.z*cos(a));
          return vec3(q.x, q.y*cos(b) - q.z*sin(b), q.y*sin(b) + q.z*cos(b));
        }
        if (k < 4.5) return aS4;
        return position;
      }
      /* un champ de tourbillons doux : les particules s'enroulent en changeant de forme */
      vec3 flow(vec3 p, float t){
        return vec3(sin(p.y*.011 + t*1.3) + sin(p.z*.017 - t),
                    sin(p.z*.013 + t*1.1) + sin(p.x*.015 + t*.7),
                    sin(p.x*.012 - t*.9) + sin(p.y*.016 + t*1.2));
      }
      void main(){
        float ka = floor(uShape), tt = uShape - ka;
        float st = clamp(tt*1.6 - aSeed*.6, 0., 1.); st = st*st*(3. - 2.*st);
        vec3 p = mix(shapeAt(ka), shapeAt(ka + 1.), st);
        float mid = sin(3.14159*st);
        // la balle de tennis prend sa couleur et son relief (éclairée d'en haut à gauche)
        vBall = ka == 2. ? st : ka == 3. ? 1. - st : 0.;
        vLit = dot(normalize(shapeAt(3.) + .001), normalize(vec3(-.45, .62, .65)));
        // en transition, chaque particule part dans le tourbillon puis se pose dans sa nouvelle forme
        p += flow(p, uTime*.6 + aSeed*6.) * mid * (70. + 90.*aSeed);
        float ra = mid * (aSeed - .5) * 1.6, cr = cos(ra), sr = sin(ra);
        p.xz = mat2(cr, -sr, sr, cr) * p.xz;
        vec3 rnd = (vec3(fract(aSeed*91.7), fract(aSeed*53.3), fract(aSeed*17.1)) - .5) * vec3(1400., 1400., 1000.);
        float as = clamp(uAssemble*1.6 - aSeed*.6, 0., 1.);
        float ae = as*as*(3.-2.*as);
        p += rnd * (1. - ae) + flow(p + rnd, uTime) * 120. * (1. - ae) * as;
        // la vie au repos : un frémissement lent, comme une poussière en suspension
        p += flow(p*.6 + aSeed*40., uTime*.5) * (2.2 + 3.*step(.8, aSeed));
        // quelques particules s'échappent et flottent autour de la forme, comme une poussière lumineuse
        float stray = step(.93, fract(aSeed*5.17));
        p += stray * (flow(p*.4 + aSeed*90., uTime*.25 + aSeed*9.) * 26. + normalize(p + .001) * (14. + 30.*fract(aSeed*3.3)));
        // de temps en temps le logo « respire » : une onde part du cœur, la forme gonfle et s'éclaire, puis se repose
        float pt = uPulseT - length(p.xy)*.0011 - aSeed*.07;
        float pe = pt <= 0. ? 0. : pt < .2 ? smoothstep(0., .2, pt) : exp(-(pt - .2)*3.4);
        p += normalize(p + .001) * pe * (14. + 26.*aSeed) + flow(p*.5 + aSeed*20., uTime) * pe * 9.;
        float n = .65 + .7*fract(aSeed*13.7 + sin(p.x*.05 + p.y*.07)*.5);
        vec3 disp = vec3(0.); float heat = 0.;
        for (int i = 0; i < ${TRAIL}; i++) {
          vec3 tr = uTrail[i];
          if (tr.z < .01) continue;
          vec2 d = p.xy - tr.xy; float dl = length(d);
          float rad = (60. + 55.*tr.z) * n;
          float f = pow(max(0., 1. - dl/rad), 2.2) * tr.z;
          vec2 dir = d / max(dl, .001);
          // la souris souffle et fait tourner les particules : un remous, pas une explosion
          disp.xy += dir * f * 20. + vec2(-dir.y, dir.x) * f * 34.;
          disp.z += f * 40. + (aSeed - .5) * f * 60.;
          heat += f;
        }
        p += disp;
        float bt = uBurstT / .2, amp = bt * exp(1. - bt);
        vec2 bd = p.xy - uBurst; float bl = length(bd);
        float bf = max(0., 1. - bl/330.) * amp;
        p.xy += bd/max(bl, .001) * bf * (60. + aSeed*190.);
        p.z += (aSeed - .5) * bf * 340.;
        vec3 dir = normalize(vec3(p.xy*.006 + vec2(aSeed-.5, fract(aSeed*7.)-.5), aSeed-.3));
        p += dir * uScatter * (80. + aSeed*420.);
        p.y += uScatter*uScatter*160.*aSeed;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float big = step(.94, fract(aSeed*7.13)) * .9;
        // un petit nombre de particules sont des halos : larges, très transparents, ils font la lueur du cœur
        vHalo = step(fract(aSeed*3.71), .045);
        gl_PointSize = clamp(uSize * uScale * uPxH / -mv.z * (.55 + aSeed*.75 + big) * (1. + mid*.25 + pe*.3) * (1. + vHalo*7.), 1., 26. + vHalo*90.);
        vUv = aUv; vSeed = aSeed; vZ = p.z / ${DEPTH}.; vHeat = clamp(heat*1.4 + mid*.35 + bf + pe*(.55 + .4*aSeed), 0., 1.);
        vSeam = aSeam * vBall;
        vCore = 1. - clamp(length(p) / 210., 0., 1.);
        vA = (1. - uScatter*.85) * (.25 + .75*as);
        // la moitié arrière de la balle s'efface : on ne voit pas la couture de derrière à travers
        float cz = (modelViewMatrix * vec4(0., 0., 0., 1.)).z;
        vA *= mix(1., .12, vBall * smoothstep(-10., -90., (mv.z - cz) / uScale));
      }`;
  const fragmentShader = `
      uniform float uNight, uTime, uAlpha;
      varying vec2 vUv; varying float vSeed, vA, vZ, vHeat, vSeam, vCore, vHalo, vBall, vLit;
      void main(){
        float d = length(gl_PointCoord - .5);
        if (d > .5) discard;
        if (vHalo > .5) {
          float h = exp(-d*d*16.) * (.05 + .16*smoothstep(.2, .9, vCore) + .12*vHeat);
          gl_FragColor = vec4(mix(vec3(1., .72, .98), vec3(1.), .4) * mix(1., .5, uNight), h * vA * uAlpha * mix(1., .5, uNight));
          return;
        }
        float a = smoothstep(.5, .36, d);
        /* violet profond, magenta, rose, éclats blancs : la matière lumineuse du logo */
        vec3 deep = vec3(.50,.10,.84), vio = vec3(.70,.22,.96), mag = vec3(.90,.33,.93), pink = vec3(1.,.64,.95);
        float k = fract(vSeed*7.31);
        vec3 c = k < .34 ? deep : k < .66 ? vio : k < .9 ? mag : pink;
        c = mix(c, pink, smoothstep(.35, .95, vCore) * .55);
        c *= .86 + .22*(vZ + .5);
        // le cœur du logo et les remous de la souris s'illuminent, jusqu'au blanc
        c = mix(c, vec3(1., .93, 1.), clamp(vHeat*.85 + smoothstep(.55, 1., vCore)*.3, 0., 1.) * mix(1., .55, uNight));
        // la balle : jaune fluo, avec son ombre propre, et la couture blanche
        vec3 ball = mix(vec3(.55,.66,.12), vec3(.86,.96,.3), smoothstep(-.6, .5, vLit)) + vec3(.14,.12,.06) * smoothstep(.55, .95, vLit);
        ball *= .9 + .2*fract(vSeed*5.3);
        c = mix(c, ball, vBall * .92);
        float tw = step(.955, vSeed) * (.5 + .5*sin(uTime*4. + vSeed*80.)) * (1. - vBall);
        c = mix(c, vec3(1.), max(tw, vSeam));
        float alpha = a * vA * uAlpha;
        // la nuit, les particules s'additionnent : le logo brille sur le ciel noir
        gl_FragColor = vec4(c * mix(1., .62, uNight), alpha * mix(1., .42, uNight));
      }`;
  // le logo respecte la profondeur des décors : il passe derrière les murs et par la fenêtre, comme un vrai objet
  const pMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, uniforms: pU, vertexShader, fragmentShader });
  const logo = new THREE.Points(geo, pMat);
  logo.frustumCulled = false; logo.renderOrder = 10; logo.layers.set(1);
  logo.scale.setScalar(0.5);
  const logoPivot = new THREE.Group();
  logoPivot.rotation.order = 'YXZ';
  logoPivot.add(logo);
  scene.add(logoPivot);
  // Reflet du logo dans le lac
  const rU = { ...pU, uAlpha: { value: 0 } };
  const rMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: rU, vertexShader, fragmentShader });
  const mirror = new THREE.Group(); mirror.rotation.order = 'YXZ';
  const reflLogo = new THREE.Points(geo, rMat); reflLogo.frustumCulled = false; reflLogo.renderOrder = 3; reflLogo.scale.set(0.5, 0.5, 0.5);
  mirror.add(reflLogo); scene.add(mirror);
  progress(0.55);

  /* ---------- Décors ---------- */
  const lac = buildLac(night, small); lac.group.position.copy(LAKE); scene.add(lac.group);
  const chambre = buildChambre(night, img); chambre.group.position.copy(ROOM); scene.add(chambre.group);
  const court = buildCourt(night); const courtG = new THREE.Group(); courtG.position.copy(COURT); courtG.add(court.group); scene.add(courtG);
  /* Les lumières de chaque décor n'éclairent que lui : on les sort des groupes (leur nombre ne change jamais,
     donc pas de recompilation des matériaux) et on règle leur intensité à chaque rendu. */
  scene.updateMatrixWorld(true);
  const lightsOf = grp => { const ls = []; grp.traverse(o => { if (o.isLight) ls.push(o); }); return ls; };
  const roomLights = lightsOf(chambre.group), courtLights = lightsOf(courtG);
  [...roomLights, ...courtLights].forEach(l => { scene.attach(l); if (l.target) { scene.attach(l.target); } });
  const base = new Map();
  [...roomLights, ...courtLights].forEach(l => base.set(l, l.intensity));
  // en début d'image on rend aux lumières leur intensité réelle (les décors la font varier jour/nuit), puis on la relève
  const restoreLights = () => base.forEach((v, l) => { l.intensity = v; });
  const captureLights = () => base.forEach((v, l) => base.set(l, l.intensity));
  function lightPass(room, courtOn) {
    roomLights.forEach(l => { l.intensity = room ? base.get(l) : 0; });
    courtLights.forEach(l => { l.intensity = courtOn ? base.get(l) : 0; });
  }
  progress(0.7);

  /* ---------- L'écran du bureau est une fenêtre ouverte sur le court ----------
     La visionneuse du logiciel de montage montre, en direct, le court filmé par la caméra du plan suivant.
     Elle est projetée « à l'écran » : quand on s'en approche jusqu'à ce qu'elle remplisse tout le cadre,
     l'image est exactement celle du court, et la coupe ne se voit plus. */
  const portalCam = new THREE.PerspectiveCamera(35, 1, 8, 16000);
  portalCam.layers.enableAll();
  const portalRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  const portalMat = new THREE.ShaderMaterial({
    uniforms: { tP: { value: portalRT.texture }, uNight: night },
    vertexShader: 'varying vec4 vC; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); vC = gl_Position; }',
    fragmentShader: 'uniform sampler2D tP; uniform float uNight; varying vec4 vC; void main(){ vec2 uv = vC.xy / vC.w * .5 + .5; vec4 c = texture2D(tP, uv); vec3 bg = uv.y < .5 ? mix(vec3(.87,.9,.9), vec3(.59,.7,.845), uv.y * 2.) : mix(vec3(.59,.7,.845), vec3(.44,.6,.89), uv.y * 2. - 1.); bg = mix(bg, vec3(.03), uNight); gl_FragColor = vec4(c.rgb + bg * (1. - c.a), 1.); }'
  });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(187.5, 94), portalMat);
  portal.position.copy(ROOM).add(V(SCREEN.x, SCREEN.y, SCREEN.z - 0.4));
  portal.visible = false; scene.add(portal);
  const rtSize = new THREE.Vector2();

  /* ---------- Galerie en globe : les images restent droites, face à nous ---------- */
  const globe = new THREE.Group();
  globe.position.copy(GAL);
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
      p.z -= dot(q, q) / (2. * uR);          // chaque image épouse la courbe de la sphère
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
      float face = smoothstep(-.15, .45, vF);
      c = mix(mix(vec3(.93,.9,.98), vec3(.35), uNight), c, .35 + .65*face);
      gl_FragColor = vec4(c, uAlpha * mix(.12, 1., face));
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
    const m = new THREE.Mesh(tileGeo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: tileVert, fragmentShader: tileFrag, transparent: true, depthWrite: false }));
    m.userData = { dest, pic, u, w: 200, h: 150, hover: 0, delay: (i % 12) / 12 * 0.35, front: 0 };
    m.visible = false; m.layers.set(1);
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
        t.anisotropy = maxA; t.minFilter = THREE.LinearMipmapLinearFilter;
        tiles.forEach(m => { if (m.userData.pic.src === src) { m.userData.u.uTex.value = t; m.userData.u.uHas.value = 1; sizeTile(m, im.naturalWidth / im.naturalHeight); } });
      }).catch(() => {});
    });
  }

  /* ---------- Taille ---------- */
  let W = 1, H = 1, pxH = 500;
  const secs = {};
  let K = null;
  function measure() {
    ['top', 'univers', 'projets', 'terrain', 'apropos', 'galerie', 'contact'].forEach(id => {
      const el = document.getElementById(id);
      if (el) secs[id] = { top: el.offsetTop, h: el.offsetHeight };
    });
    K = keys();
  }
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // sur un écran en hauteur on élargit le champ plutôt que de reculer (on reste dans la chambre)
    const minA = 0.95;
    camera.fov = camera.aspect < minA ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17.5)) * minA / camera.aspect)) : 35;
    camera.updateProjectionMatrix();
    pxH = pU.uPxH.value = (H * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    measure();
  }
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(measure).observe(document.body);

  /* ---------- Le scénario : une image clé par moment de la page ----------
     pos/tgt : caméra ; lg/ls/la : position, taille et opacité du logo ; par : amplitude du suivi de la souris ;
     cut : coupe franche avec la clé précédente (changement de chaîne). */
  const at = (base, x, y, z) => base.clone().add(V(x, y, z));
  const W0 = V(WINDOW.x, WINDOW.y, WINDOW.z);
  const SC = V(SCREEN.x, SCREEN.y, SCREEN.z);
  function keys() {
    const S = secs;
    if (!S.univers || !S.projets || !S.terrain || !S.apropos || !S.galerie || !S.contact) return null;
    const vh = innerHeight;
    const U = S.univers, P = S.projets, C = S.terrain, A = S.apropos, G = S.galerie;
    const UL = Math.max(1, U.h - vh), PL = Math.max(1, P.h - vh), CL = Math.max(1, C.h - vh), GL = Math.max(1, G.h - vh);
    const end = Math.max(G.top + GL + vh, document.documentElement.scrollHeight - vh);
    const wideX = innerWidth / vh > 1.25 ? 330 * Math.min(1, innerWidth / vh / 1.67) : 0;
    const k = (y, z, pos, tgt, o = {}) => ({ y, z, pos, tgt, op: 1, draw: 1, scat: 0, gal: 0, lg: pos, ls: 1, la: 1, par: 1, refl: 0, portal: 0, bill: 0, sh: 0, cut: false, ...o });
    const lakeFar = at(LAKE, 0, 60, -2000);
    const lakeLogo = at(LAKE, 0, camera.aspect < 0.6 ? 192 : camera.aspect < 0.95 ? 172 : 135, 0);   // sur téléphone, le logo monte un peu pour laisser la place au nom
    const roomLogo = V(100, 205, 0);
    const shelf = V(-700, 220, 200);
    const courtTop = at(COURT, 0, 320, 0);
    const LS_TOP = 1.1, DV = 80, LS_DIVE = LS_TOP * DV / (2350 - 320);   // même taille apparente des deux côtés de la coupe
    const tall = camera.aspect < 0.95;
    return [
      /* 1. Accueil : le lac, le logo posé au-dessus de l'eau */
      k(0, 'lac', at(LAKE, 0, 120, 1500), at(LAKE, 0, 70, -500), { lg: lakeLogo, ls: tall ? 1.15 : 1.45, refl: 1, sh: 0 }),
      k(vh * 0.35, 'lac', at(LAKE, 0, 120, 1560), at(LAKE, 0, 70, -500), { lg: lakeLogo, ls: tall ? 1.15 : 1.45, refl: 1, sh: 0 }),
      /* 2. On recule : on passe la fenêtre, on est dans la chambre et on regarde encore dehors */
      k(U.top + UL * 0.12, 'chambre', at(W0, 0, 0, 330), lakeFar, { lg: at(W0, 0, -10, -900), ls: 0.75, refl: 0.4, par: 0.3, sh: 0.45 }),
      /* le logo entre par la fenêtre ouverte, derrière nous */
      k(U.top + UL * 0.3, 'chambre', at(W0, 230, -40, 360), V(-160, 160, -470), { lg: at(W0, 0, -15, 70), ls: 0.26, par: 0.3, sh: 1 }),
      /* 3. La chambre : on se retourne doucement, le logo est entré avec nous */
      k(U.top + UL * 0.55, 'chambre', V(470, 150, 390), V(-260, 120, -420), { lg: roomLogo, ls: 0.42, sh: 1 }),
      k(U.top + UL * 0.95, 'chambre', V(430, 120, 330), V(-300, 130, -360), { lg: roomLogo, ls: 0.42, sh: 1 }),
      /* 4. Les cassettes : face à l'étagère */
      k(P.top, 'chambre', V(420, 240, 200), shelf, { lg: V(-380, 340, 330), ls: 0.42, la: 1, par: 0.6, sh: 2 }),
      k(P.top + PL, 'chambre', V(380, 230, 180), shelf, { lg: V(-380, 340, 330), ls: 0.42, la: 1, par: 0.6, sh: 2 }),
      /* 5. On plonge dans l'écran de montage, qui montre le court en direct. Le logo nous accompagne, toujours
         au même endroit du cadre : quand on passe sur le vrai court, il est exactement là où il était. */
      k(C.top - vh * 0.25, 'chambre', at(SC, 0, 10, 330), SC, { lg: at(SC, 0, 10 - DV * 10 / 330, 330 - DV), ls: LS_DIVE, par: 0, bill: 1, portal: 1, sh: 2 }),
      k(C.top + CL * 0.06, 'chambre', at(SC, 0, 0, 118), SC, { lg: at(SC, 0, 0, 118 - DV), ls: LS_DIVE, par: 0, bill: 1, portal: 1, sh: 3 }),
      /* 6. On est passé de l'autre côté de l'écran : le même plan, mais en vrai. On descend sur le terrain */
      k(C.top + CL * 0.06 + 1, 'court', at(COURT, 0, 2350, 1), at(COURT, 0, -300, 0), { lg: courtTop, ls: LS_TOP, par: 0, bill: 1, cut: true, sh: 3 }),
      k(C.top + CL * 0.3, 'court', at(COURT, 0, 1000, 1500), at(COURT, 0, -200, 0), { lg: at(COURT, 0, 170, 60), ls: 0.55, sh: 3 }),
      k(C.top + CL * 0.65, 'court', at(COURT, 0, -90, 920), at(COURT, 0, -230, -250), { lg: at(COURT, 0, -60, -120), ls: 0.5, sh: 3 }),
      k(C.top + CL, 'court', at(COURT, 0, 2050, 760), at(COURT, 0, -260, -40), { lg: at(COURT, 0, 160, 0), ls: 0.6, sh: 3 }),
      /* 7. Profil : on prend de la hauteur, le court reste en fond, le logo s'efface */
      k(A.top + vh * 0.4, 'court', at(COURT, 0, 2700, 2300), at(COURT, 0, 400, 0), { op: 0.2, lg: at(COURT, 0, 700, 0), ls: 0.6, la: 0.12, scat: 0.6, sh: 3 }),
      /* 8. On s'envole vers la galerie : le logo reste au cœur du globe, les images tournent autour */
      k(G.top - vh * 0.7, 'gal', at(GAL, 0, -900, 3800), GAL, { op: 0.8, lg: GAL, ls: 1.2, sh: 3.55 }),
      k(G.top, 'gal', at(GAL, 0, 150, 2500), GAL, { gal: 1, lg: at(GAL, 0, -20, 0), ls: 2.4, par: 0, sh: 4 }),
      k(G.top + GL, 'gal', at(GAL, 0, -60, 2250), GAL, { gal: 1, lg: at(GAL, 0, -20, 0), ls: 2.4, par: 0, sh: 4 }),
      /* 9. Contact : les images se rangent, le logo revient */
      // sur écran large, le logo se pose à droite du titre ; sur téléphone, il reste centré sous le texte
      k(G.top + GL + vh * 0.75, 'gal', at(GAL, 0, 320, 1500), at(GAL, 0, 220, 0), { lg: at(GAL, wideX, wideX ? 150 : -40, 0), ls: wideX ? 1.25 : 1, sh: 5 }),
      k(end + 1, 'gal', at(GAL, 0, 320, 1450), at(GAL, 0, 220, 0), { lg: at(GAL, wideX, wideX ? 160 : -40, 0), ls: wideX ? 1.3 : 1, sh: 5 })
    ];
  }
  const cam = { snap: false, portal: 0, bill: 0, pos: V(), tgt: V(), lg: V(), ls: 1, la: 1, op: 1, draw: 1, scat: 0, gal: 0, par: 1, refl: 0, zones: new Set(['lac']), zone: 'lac', galScroll: 0, sh: 0 };
  let lastZone = 'lac';
  /* Courbe de Catmull-Rom entre les images clés : la caméra et le logo glissent sans s'arrêter à chaque clé.
     Les coupes franches et la plongée dans l'écran (où le logo doit rester collé au cadre) restent en ligne droite. */
  const cr = (out, p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    for (const ax of ['x', 'y', 'z']) out[ax] = 0.5 * (2 * p1[ax] + (-p0[ax] + p2[ax]) * t + (2 * p0[ax] - 5 * p1[ax] + 4 * p2[ax] - p3[ax]) * t2 + (-p0[ax] + 3 * p1[ax] - 3 * p2[ax] + p3[ax]) * t3);
    return out;
  };
  function story(y) {
    if (!K) return;
    let i = 0;
    while (i < K.length - 2 && y > K[i + 1].y) i++;
    const a = K[i], b = K[i + 1];
    const raw = clamp((y - a.y) / Math.max(1, b.y - a.y), 0, 1);
    const straight = b.cut || (a.bill > 0 && b.bill > 0);
    const t = b.cut ? (y >= b.y ? 1 : 0) : straight ? ease(raw) : raw * raw * (3 - 2 * raw) * 0.35 + raw * 0.65;
    const mix = f => a[f] + (b[f] - a[f]) * t;
    cam.op = mix('op'); cam.draw = mix('draw'); cam.scat = mix('scat'); cam.gal = mix('gal');
    cam.ls = mix('ls'); cam.la = mix('la'); cam.sh = mix('sh'); cam.par = mix('par'); cam.refl = mix('refl');
    if (straight) {
      cam.tgt.lerpVectors(a.tgt, b.tgt, t); cam.lg.lerpVectors(a.lg, b.lg, t); cam.pos.lerpVectors(a.pos, b.pos, t);
    } else {
      // voisins : pas à travers une coupe
      const p = K[i - 1] && !a.cut ? K[i - 1] : a, n = K[i + 2] && !K[i + 2].cut ? K[i + 2] : b;
      cr(cam.pos, p.pos, a.pos, b.pos, n.pos, t); cr(cam.tgt, p.tgt, a.tgt, b.tgt, n.tgt, t); cr(cam.lg, p.lg, a.lg, b.lg, n.lg, t);
    }
    cam.portal = Math.max(a.portal, b.portal);
    cam.bill = mix('bill');
    cam.snap = b.cut || straight;
    cam.zones.clear(); cam.zones.add(a.z); cam.zones.add(b.z);
    cam.zone = t < 0.5 ? a.z : b.z;
    lastZone = cam.zone;
    cam.galScroll = clamp((y - secs.galerie.top) / Math.max(1, secs.galerie.h - innerHeight), 0, 1);
    if (y > secs.apropos.top - innerHeight * 1.5) loadTextures();
  }

  /* ---------- Souris ---------- */
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(), hit = V(), tmpQ = new THREE.Quaternion(), tmpV = V(), tmpN = V();
  const local2 = new THREE.Vector2();
  ray.layers.enableAll();   // le logo et les images sont sur le calque 1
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
    plane.setFromNormalAndCoplanarPoint(tmpN.set(0, 0, 1).applyQuaternion(logo.getWorldQuaternion(tmpQ)), logo.getWorldPosition(tmpV));
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    const l = logo.worldToLocal(hit);
    return local2.set(l.x, l.y);
  }
  let taps = 0, tapT = 0;
  addEventListener('pointerdown', e => {
    if (e.button || cam.la < 0.5 || cam.zone === 'gal' && cam.gal > 0.1 || e.target.closest('a,button,input,.hud,.sheet,.lb,.reel-modal,#court,.tape,.gal-pin')) return;
    const l = logoLocal();
    if (!l || Math.abs(l.x) > 230 || Math.abs(l.y) > 260) return;
    pU.uBurst.value.copy(l); pU.uBurstT.value = 0;
    const n = performance.now(); taps = n - tapT < 900 ? taps + 1 : 1; tapT = n;
    if (taps >= 3) { taps = 0; document.dispatchEvent(new CustomEvent('logo-triple')); }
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
    const h = ray.intersectObjects(tiles.filter(m => m.visible && m.userData.front > 0.25), false).find(h => h.object.userData.u.uAlpha.value > 0.5);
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
    galDrag.x = e.clientX; galDrag.y = e.clientY; galDrag.lt = performance.now();
    if (Math.hypot(e.clientX - galDrag.sx, e.clientY - galDrag.sy) > 6) galDrag.moved = true;
    // environ un demi-tour pour un glisser d'un bord à l'autre de l'écran : précis, sans s'emballer
    const kk = Math.PI / Math.max(900, innerWidth) * (galDrag.touch ? 1.1 : 0.85);
    spin(dy * kk, dx * kk);
    avx = clamp(avx * 0.6 + dy * kk * 0.4, -0.018, 0.018); avy = clamp(avy * 0.6 + dx * kk * 0.4, -0.018, 0.018);
  }
  addEventListener('pointerup', () => {
    if (!galDrag) return;
    const was = galDrag; galDrag = null;
    if (performance.now() - (was.lt || 0) > 90) avx = avy = 0;   // on a lâché sans élan : le globe ne repart pas
    if (!was.moved) { hoverTile(); if (hovered) document.dispatchEvent(new CustomEvent('open-project', { detail: hovered.userData.pic.p.slug })); avx = avy = 0; }
  });
  addEventListener('pointercancel', () => { galDrag = null; });

  /* ---------- La bande démo passe sur la télé du ponton ----------
     Le bouton de l'accueil (ou un clic sur la télé) tourne la caméra vers elle ; arrivée devant l'écran, la bande démo s'ouvre en grand. */
  const tv = lac.tv, tvHit = tv.hit;
  tvHit.forEach(m => m.layers.enable(0));
  let tvGlowS = 0, tvGo = 0, tvK = 0, tvSent = false, tvHover = false, tvArrive = 0, tvPlaying = false, reelShown = false;
  const tvScreen = V(), tvFront = V(), tvPos = V(), tvTgt = V();
  function tvRequest(r) {
    if (!started || reduce || scrollY > innerHeight * 0.6 || cam.zone !== 'lac') return false;
    if (r) r.ok = true;
    tvGo = 1; tvSent = false; tvArrive = 0; tv.play();
    return true;
  }
  document.addEventListener('reel-request', e => tvRequest(e.detail));
  document.addEventListener('reel-closed', () => { tvGo = 0; tvSent = false; reelShown = false; });
  document.addEventListener('reel-shown', () => { reelShown = true; });
  function tvPick() {
    if (cam.zone !== 'lac' || tvGo || !lac.group.visible) return false;
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(tvHit, false).length > 0;
  }
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const h = !e.target.closest('a,button,input,.hud,.sheet,.lb,.reel-modal') && tvPick();
    if (h !== tvHover) { tvHover = h; document.dispatchEvent(new CustomEvent('tv-hover', { detail: h })); }
  }, { passive: true });
  addEventListener('click', e => {
    if (e.button || e.target.closest('a,button,input,.hud,.sheet,.lb,.reel-modal')) return;
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (tvPick()) document.dispatchEvent(new CustomEvent('reel-ask'));
  });

  /* L'assemblage du logo attend la fin de l'écran de chargement */
  let assembling = reduce;
  let asmT0 = 0;
  const go = () => { assembling = true; asmT0 = performance.now(); };
  if (root.classList.contains('booted')) go(); else document.addEventListener('boot-done', go, { once: true });

  /* ---------- Boucle ---------- */
  const clock = new THREE.Clock();
  let lastOp = -1, slow = 0, frames = 0;
  const mouseL = new THREE.Vector2(1e5, 1e5);
  const toCam = V(), wp = V(), outV = V(), tmpT = V(), eul = new THREE.Euler(), logoPos = V();
  let logoS = 1, logoReady = false, shapeS = 0, shapeV = 0, pulseNext = 3;
  resize();
  const sheetEl = document.getElementById('sheet'), lbEl = document.getElementById('lb'), reelEl = document.getElementById('reelModal');
  function frame() {
    requestAnimationFrame(frame);
    const raw = clock.getDelta(), dt = Math.min(raw, 0.05), rdt = Math.min(raw, 0.25), time = clock.elapsedTime;
    restoreLights();
    if (sheetEl?.classList.contains('open') || lbEl?.classList.contains('open') || reelEl?.classList.contains('open')) { clock.getDelta(); return; }   // une fiche couvre l'écran : le décor se repose
    story(scrollY);   // le défilement est déjà adouci par Lenis : pas de second lissage
    if (Math.abs(cam.op - lastOp) > 0.002) { lastOp = cam.op; canvas.style.opacity = cam.op.toFixed(3); }
    if (started && cam.op < 0.003 && lastOp < 0.003) return;   // décor invisible (profil, contact) : rien à dessiner

    /* qualité adaptative : si la machine peine, on baisse la résolution de rendu */
    if (++frames > 90) {
      slow = dt > 1 / 42 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 45 && pr > 0.75) { pr = Math.max(0.75, pr - 0.25); renderer.setPixelRatio(pr); resize(); slow = 0; }
    }

    night.value += (nightTarget - night.value) * 0.08;
    pU.uTime.value = reduce ? 0 : time;
    // l'assemblage suit l'horloge réelle : même sur une machine lente, le logo est formé en 2,4 s
    if (assembling && pU.uAssemble.value < 1) pU.uAssemble.value = Math.min(1, (performance.now() - asmT0) / 2400);
    pU.uBurstT.value += dt;
    /* la pulsation : toutes les 6 à 10 secondes, quand le logo est posé dans une forme */
    pU.uPulseT.value += dt;
    if (!reduce && pU.uAssemble.value >= 1 && Math.abs(shapeS - Math.round(shapeS)) < 0.02 && pU.uPulseT.value > pulseNext) { pU.uPulseT.value = 0; pulseNext = 6 + Math.random() * 4; }
    pU.uScatter.value = cam.scat;
    // la forme suit le défilement avec un léger amorti ; la nuit, les particules s'additionnent et brillent
    /* la métamorphose vise toujours une forme entière (jamais une forme à moitié défaite quand on s'arrête de défiler)
       et y va avec un ressort amorti : elle démarre et s'arrête en douceur, sur l'horloge réelle, même si l'image saccade */
    { const tgtSh = Math.round(cam.sh), w = 4.2; let left = rdt;
      while (left > 1e-4) { const h = Math.min(left, 1 / 120); shapeV += (w * w * (tgtSh - shapeS) - 2 * w * shapeV) * h; shapeS += shapeV * h; left -= h; }
      if (Math.abs(tgtSh - shapeS) < 1e-3 && Math.abs(shapeV) < 1e-3) { shapeS = tgtSh; shapeV = 0; }
      pU.uShape.value = clamp(shapeS, 0, 5); }
    const blend = night.value > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (pMat.blending !== blend) { pMat.blending = blend; rMat.blending = blend; }

    camera.position.copy(cam.pos);
    if (!reduce && pointerIn && cam.par > 0) { camera.position.x += ndc.x * 40 * cam.par; camera.position.y += ndc.y * 26 * cam.par; }
    camera.lookAt(cam.tgt);
    /* la caméra se tourne vers la télé du ponton, puis s'en approche */
    const tvStep = rdt / (tvGo ? 1.5 : 1.2);
    tvK = clamp(tvK + (tvGo ? tvStep : -tvStep), 0, 1);
    if (tvK > 0) {
      tv.screenWorld(tvScreen); tv.frontWorld(tvFront);
      const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
      const d = 125 / (0.5 * 2 * tanH);
      tvPos.copy(tvScreen).addScaledVector(tvFront, d); tvPos.y += d * 0.06;
      const eT = ease(clamp(tvK * 1.45, 0, 1)), eP = ease(clamp(tvK * 1.15 - 0.15, 0, 1));
      tvTgt.copy(cam.tgt).lerp(tvScreen, eT);
      camera.position.lerp(tvPos, eP);
      camera.lookAt(tvTgt);
    }
    tvGlowS += ((tvHover ? 1 : 0) - tvGlowS) * (1 - Math.exp(-rdt * 6));
    tv.u.uGlow.value = Math.max(tvK, tvGlowS * 0.8);
    /* la bande démo tourne en boucle sur la télé tant que le lac est à l'écran, et se met en pause ailleurs */
    const tvWant = started && !reduce && !reelShown && lac.group.visible && cam.zone === 'lac' && !document.hidden;
    if (tvWant !== tvPlaying) { tvPlaying = tvWant; tvWant ? tv.play() : tv.pause(); }
    tv.u.uMix.value = clamp(tv.u.uMix.value + (tv.u.uHas.value > 0.5 ? rdt * 1.2 : -rdt * 1.2), 0, 1);
    if (tvGo && tvK >= 1 && !tvSent) {
      tvArrive += rdt;
      if (tvArrive > (tv.u.uMix.value >= 1 ? 0.7 : 2)) { tvSent = true; document.dispatchEvent(new CustomEvent('reel-open')); }
    }

    /* le logo : il se tourne en partie vers la caméra et suit la souris, pour qu'on voie son épaisseur */
    logoPivot.visible = cam.la > 0.01;
    // le logo suit sa trajectoire avec un léger amorti : ses mouvements restent souples même quand on défile vite
    const dmp = 1 - Math.exp(-rdt * 9), kL = cam.snap || !logoReady ? 1 : dmp + (1 - dmp) * cam.bill;
    logoPos.lerp(cam.lg, kL); logoS += (cam.ls - logoS) * kL; logoReady = true;
    logoPivot.position.copy(logoPos);
    logoPivot.position.y += reduce || cam.bill > 0.5 ? 0 : Math.sin(time * 0.9) * 8 * logoS;
    logoPivot.scale.setScalar(logoS);
    const pk = K?.find(q => q.cut);
    if (pk) { portalCam.position.copy(pk.pos); portalCam.lookAt(pk.tgt); }
    toCam.copy(camera.position).sub(logoPivot.position);
    const yaw = Math.atan2(toCam.x, toCam.z), pitch = Math.atan2(toCam.y, Math.hypot(toCam.x, toCam.z));
    const mx = pointerIn && !reduce ? ndc.x : 0, my = pointerIn && !reduce ? ndc.y : 0;
    const idle = reduce ? 0 : Math.sin(time * 0.45) * 0.18;
    logoPivot.rotation.set(-pitch * 0.85 - my * 0.3, yaw * 0.85 + mx * 0.55 + idle, 0);
    if (cam.bill > 0.001) {
      // pendant la plongée, le logo fait face à l'objectif (comme un titre incrusté) : il est identique avant et après la coupe
      tmpQ.copy(camera.quaternion).multiply(qa.setFromEuler(eul.set(-my * 0.3, mx * 0.55 + idle, 0)));
      logoPivot.quaternion.slerp(tmpQ, cam.bill);
    }
    pU.uScale.value = logoS / 1.45;
    pU.uAlpha.value = cam.la;

    /* traînée de la souris dans le repère du logo */
    const l = !reduce && pointerIn && logoPivot.visible ? logoLocal() : null;
    for (const tr of trail) tr.z *= 0.9;
    if (l) {
      if (mouseL.x > 1e4) mouseL.copy(l);
      const sp = l.distanceTo(mouseL);
      mouseL.lerp(l, 0.5);
      if (sp > 1.5) { const tr = trail.pop(); tr.set(mouseL.x, mouseL.y, clamp(0.35 + sp / 40, 0, 1)); trail.unshift(tr); }
      else { trail[0].set(mouseL.x, mouseL.y, Math.max(trail[0].z, 0.35)); }
    }

    /* décors */
    const inLac = cam.zones.has('lac') || cam.zones.has('chambre');
    lac.group.visible = inLac;
    if (inLac) lac.update(reduce ? 0 : time, night.value, pxH);
    chambre.group.visible = cam.zones.has('chambre') || cam.zones.has('lac');
    if (chambre.group.visible) chambre.update(reduce ? 0 : time, night.value);
    courtG.visible = cam.zones.has('court') || cam.zones.has('gal') && cam.gal < 0.5 || cam.portal > 0;
    if (courtG.visible) court.update(dt, cam.draw, night.value, reduce);

    /* reflet du logo dans le lac */
    mirror.visible = inLac && cam.refl > 0.01 && logoPivot.visible;
    if (mirror.visible) {
      mirror.position.set(logoPivot.position.x, 2 * (LAKE.y + WATER) - logoPivot.position.y, logoPivot.position.z);
      mirror.rotation.set(-logoPivot.rotation.x, logoPivot.rotation.y, 0);
      mirror.scale.set(cam.ls, -cam.ls, cam.ls);
      rU.uAlpha.value = 0.3 * cam.refl * cam.la;
    }

    /* galerie */
    galleryLive = cam.zone === 'gal' && cam.gal > 0.98 && cam.op > 0.5;
    globe.visible = cam.zones.has('gal') && cam.gal > 0.001;
    if (globe.visible) {
      if (!galDrag) { const f = Math.exp(-rdt * 3.2), g = 60 * rdt; avx *= f; avy *= f; spin(avx * g, (avy + (reduce ? 0 : 0.0012)) * g); }
      spin(0, (cam.galScroll - lastGS) * Math.PI * 0.8);
      tiles.forEach(m => {
        const ud = m.userData;
        const e = ease(clamp((cam.gal - ud.delay) / (1 - ud.delay), 0, 1));
        m.visible = e > 0.001;
        if (!m.visible) return;
        m.position.copy(ud.dest).applyQuaternion(gq);
        outV.copy(m.position).normalize();
        m.position.multiplyScalar(0.15 + 0.85 * e);
        wp.copy(m.position).add(GAL);
        ud.front = outV.dot(toCam.copy(camera.position).sub(wp).normalize());
        // posée sur la sphère et tournée vers l'extérieur, mais toujours droite : le haut de l'image reste en haut
        m.lookAt(tmpT.copy(outV).multiplyScalar(GR * 2).add(GAL));
        ud.hover += ((m === hovered ? 1 : 0) - ud.hover) * 0.15;
        const s = e * (1 + ud.hover * 0.12);
        m.scale.set(ud.w * s, ud.h * s, 1);
        ud.u.uHover.value = ud.hover; ud.u.uAlpha.value = e;
        m.renderOrder = ud.front > 0 ? 20 : 5;     // les images de devant passent devant le logo, celles de derrière derrière
      });
    }
    lastGS = cam.galScroll || 0;
    if (!galleryLive && hovered) { hovered = null; document.body.dataset.ghover = ''; document.dispatchEvent(new CustomEvent('gallery-hover', { detail: null })); }

    captureLights();
    /* la visionneuse : on filme le court avec la caméra du plan suivant, dans une texture */
    portal.visible = cam.portal > 0 && cam.zone === 'chambre';
    if (portal.visible && pk) {
      look.size(rtSize);
      if (portalRT.width !== rtSize.x || portalRT.height !== rtSize.y) portalRT.setSize(rtSize.x, rtSize.y);
      portalCam.fov = camera.fov; portalCam.aspect = camera.aspect; portalCam.near = camera.near; portalCam.far = camera.far; portalCam.updateProjectionMatrix();
      const lv = lac.group.visible, cv = chambre.group.visible, mv = mirror.visible;
      lac.group.visible = chambre.group.visible = mirror.visible = portal.visible = false;
      const lgv = logoPivot.visible; logoPivot.visible = false;
      lightPass(false, true);
      renderer.setRenderTarget(portalRT); renderer.setClearColor(0, 0); renderer.clear();
      renderer.render(scene, portalCam);
      renderer.setRenderTarget(null);
      lac.group.visible = lv; chambre.group.visible = cv; mirror.visible = mv; portal.visible = true; logoPivot.visible = lgv;
    }
    lightPass(cam.zone !== 'court' && cam.zone !== 'gal', cam.zone === 'court' || cam.zone === 'gal');
    /* pendant le mini-jeu, le décor derrière tourne au ralenti pour laisser toute la place à la balle */
    if (document.body.classList.contains('racket') && (frames & 3)) return;
    look.render(scene, camera, night.value);
    if (!started) { started = true; root.classList.add('gl'); progress(1); document.dispatchEvent(new CustomEvent('stage-ready')); }
  }
  let started = false;
  progress(0.9);
  frame();
}

if (canvas) start().catch(err => {
  console.warn('Scène 3D indisponible, version 2D conservée.', err);
  document.dispatchEvent(new CustomEvent('stage-ready'));
});
