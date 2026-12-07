/* Décor 1 : le lac. Collines en couches, eau qui ondule, rive d'herbe qui ondoie au vent,
   un arbre en fleurs dont les pétales s'envolent, quelques oiseaux. Tout est calculé sur la carte graphique. */
import * as THREE from 'three';

export const WATER = -200;

export function buildLac(night, small) {
  const g = new THREE.Group();
  const time = { value: 0 };

  /* Collines lointaines (et leur reflet dans l'eau) */
  const hillMat = (layer, mirror) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNight: night, uLayer: { value: layer }, uMirror: { value: mirror ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      uniform float uNight, uLayer, uMirror; varying vec2 vUv;
      void main(){
        float x = vUv.x * 6.2832;
        float ridge = .42 + .16*sin(x*1.3 + uLayer*2.1) + .08*sin(x*3.7 + uLayer*5.) + .03*sin(x*11. + uLayer);
        ridge -= uLayer * .1;
        if (vUv.y > ridge) discard;
        vec3 aube = mix(vec3(.55,.52,.86), vec3(.78,.74,.95), uLayer*.5);
        aube = mix(aube, vec3(.62,.72,.92), (1.-vUv.y)*.25);
        vec3 nuit = vec3(.05 + uLayer*.035);
        float a = mix(.95, .75, uLayer*.5) * smoothstep(0., .25, vUv.y + .02) * (1. - uMirror*.72);
        gl_FragColor = vec4(mix(aube, nuit, uNight), a);
      }`
  });
  [0, 1, 2].forEach(i => {
    const z = -2600 + i * 420, h = 900 - i * 160;
    const hill = new THREE.Mesh(new THREE.PlaneGeometry(9000, h), hillMat(i, false));
    hill.position.set((i - 1) * 600, WATER + h / 2 - 4, z); hill.renderOrder = 3 + (2 - i);
    const refl = new THREE.Mesh(hill.geometry, hillMat(i, true));
    refl.position.set(hill.position.x, WATER - h / 2 + 4, z); refl.scale.y = -1; refl.renderOrder = 2.5;
    g.add(hill, refl);
  });

  /* L'eau */
  // l'eau et la rive s'arrêtent avant le mur de la chambre (z = 1740 dans ce repère)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 4740).translate(0, 630, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNight: night, uTime: time },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      uniform float uNight, uTime; varying vec2 vP;
      void main(){
        float far = smoothstep(800., -2600., vP.y * -1.);
        vec3 aube = mix(vec3(.93,.84,.93), vec3(.62,.74,.95), smoothstep(-1200., 2400., -vP.y));
        float w1 = sin(vP.x*.013 + uTime*.5 + sin(vP.y*.02 - uTime*.3)*1.6);
        float w2 = sin(vP.y*.09 + uTime*1.4 + sin(vP.x*.004)*3.);
        float rip = w1*.5 + w2*.5;
        float lines = smoothstep(.92, 1., w2) * smoothstep(-1400., 900., vP.y);
        vec3 nuit = vec3(.02) + lines*.14;
        vec3 col = mix(aube + rip*.025 + lines*.22, nuit, uNight);
        float spark = pow(max(0., w1*w2), 24.) * .8;
        col += spark;
        float edge = smoothstep(4400., 2600., abs(vP.x)) * smoothstep(-3000., -2400., -vP.y*-1.);
        gl_FragColor = vec4(col, mix(.82, .96, uNight) * edge);
      }`
  }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER; water.renderOrder = 2;
  g.add(water);

  /* La rive : une bande d'herbe au premier plan */
  const SHORE = 380;
  const bank = new THREE.Mesh(new THREE.PlaneGeometry(9000, 2940).translate(0, -270, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNight: night },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      uniform float uNight; varying vec2 vP;
      void main(){
        float z = -vP.y;
        float shore = ${SHORE}. + 60.*sin(vP.x*.003) + 30.*sin(vP.x*.011);
        if (z < shore) discard;
        vec3 aube = mix(vec3(.47,.68,.6), vec3(.7,.83,.66), smoothstep(shore, shore + 900., z));
        vec3 nuit = vec3(.06);
        gl_FragColor = vec4(mix(aube, nuit, uNight), smoothstep(shore, shore + 20., z) * smoothstep(4400., 3000., abs(vP.x)));
      }`
  }));
  bank.rotation.x = -Math.PI / 2; bank.position.set(0, WATER + 3, 0); bank.renderOrder = 4;
  g.add(bank);

  /* Brins d'herbe instanciés qui ondulent */
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-3, 0, 0, 3, 0, 0, 0, 1, 0], 3));
  const N = small ? 3500 : 9000;
  const grass = new THREE.InstancedMesh(blade, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNight: night, uTime: time },
    vertexShader: `
      uniform float uTime; varying float vH; varying float vR;
      void main(){
        vec3 p = position;
        vec4 base = instanceMatrix * vec4(0., 0., 0., 1.);
        float h = instanceMatrix[1][1];
        p.y *= h;
        float wind = sin(uTime*1.3 + base.x*.004 + base.z*.006) + .5*sin(uTime*2.7 + base.x*.013);
        float gust = .5 + .5*sin(uTime*.35 - base.x*.0015);
        p.x += position.y * position.y * (wind*14. + gust*22.);
        p.z += position.y * position.y * wind * 6.;
        vH = position.y; vR = fract(base.x*.137 + base.z*.071);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(base.xyz + vec3(p.x*instanceMatrix[0][0], p.y, p.z), 1.);
      }`,
    fragmentShader: `
      uniform float uNight; varying float vH; varying float vR;
      void main(){
        vec3 aube = mix(vec3(.3,.52,.48), mix(vec3(.75,.88,.62), vec3(.93,.86,.6), step(.85, vR)), vH);
        vec3 nuit = mix(vec3(.08), vec3(.55 + vR*.3), vH);
        gl_FragColor = vec4(mix(aube, nuit, uNight), 1.);
      }`
  }), N);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    const x = (Math.random() - 0.5) * 5200, z = SHORE + 60 + Math.pow(Math.random(), 1.3) * 1150;
    const h = (26 + Math.random() * 46) * (1 - Math.abs(x) / 3400) * (1 - (z - SHORE) / 2600);
    m4.makeScale(0.8 + Math.random() * 0.8, h, 1); m4.setPosition(x, WATER + 3, z);
    grass.setMatrixAt(i, m4);
  }
  grass.frustumCulled = false; grass.renderOrder = 6;
  g.add(grass);

  /* L'arbre : tronc, branches et feuillage en fleurs fait de particules */
  const TREE = new THREE.Vector3(-760, WATER, 520);
  const bark = new THREE.MeshBasicMaterial({ color: '#4a3f63' });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(14, 30, 520, 8), bark);
  trunk.position.set(TREE.x, WATER + 260, TREE.z); trunk.rotation.z = 0.08;
  g.add(trunk);
  [[-0.9, 340, 200], [0.8, 400, 170], [-0.4, 470, 140], [1.1, 300, 150]].forEach(([a, y, l]) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(5, 10, l, 6), bark);
    b.position.set(TREE.x + Math.sin(a) * l * 0.45, WATER + y + Math.cos(a) * l * 0.35, TREE.z);
    b.rotation.z = -a; g.add(b);
  });
  const leafN = small ? 1800 : 3600, lp = [], ls = [];
  const blobs = [[0, 560, 0, 260], [-200, 470, 40, 190], [210, 500, -20, 200], [-60, 650, -40, 170], [120, 420, 80, 160]];
  for (let i = 0; i < leafN; i++) {
    const [bx, by, bz, r] = blobs[i % blobs.length];
    const u = Math.random(), v = Math.random(), th = u * 6.283, ph = Math.acos(2 * v - 1), rr = r * Math.cbrt(Math.random());
    lp.push(TREE.x + bx + rr * Math.sin(ph) * Math.cos(th), WATER + by + rr * 0.7 * Math.cos(ph), TREE.z + bz + rr * Math.sin(ph) * Math.sin(th));
    ls.push(Math.random());
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  leafGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(ls, 1));
  const pointMat = (size, fall) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNight: night, uTime: time, uPxH: { value: 500 } },
    vertexShader: `
      attribute float aSeed; uniform float uTime, uPxH; varying float vS;
      void main(){
        vec3 p = position;
        ${fall ? `
        float t = fract(uTime*.05 + aSeed);
        p.y -= t * 620.; p.x += t * 900. + sin(uTime + aSeed*30.)*40.; p.z += sin(uTime*.7 + aSeed*20.)*60.;` : `
        float sway = sin(uTime*1.1 + p.x*.004 + aSeed*.6) * (p.y - ${WATER + 300}.) * .02;
        p.x += sway; p.z += sway*.4;`}
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(${size}. * uPxH / -mv.z * (.6 + aSeed*.8), 24.);
        vS = aSeed;
      }`,
    fragmentShader: `
      uniform float uNight; varying float vS;
      void main(){
        float d = length(gl_PointCoord - .5); if (d > .5) discard;
        vec3 aube = mix(vec3(.96,.7,.82), vec3(.78,.7,.98), step(.55, vS));
        aube = mix(aube, vec3(1.), step(.9, vS));
        vec3 nuit = vec3(.55 + vS*.45);
        gl_FragColor = vec4(mix(aube, nuit, uNight), smoothstep(.5, .1, d) * .9);
      }`
  });
  const leaves = new THREE.Points(leafGeo, pointMat(9, false));
  leaves.frustumCulled = false; leaves.renderOrder = 7;
  g.add(leaves);
  const petalGeo = new THREE.BufferGeometry();
  const pp = [], ps = [];
  for (let i = 0; i < 140; i++) { pp.push(TREE.x + (Math.random() - 0.5) * 500, WATER + 650 + Math.random() * 120, TREE.z + (Math.random() - 0.5) * 400); ps.push(Math.random()); }
  petalGeo.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
  petalGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(ps, 1));
  const petals = new THREE.Points(petalGeo, pointMat(7, true));
  petals.frustumCulled = false; petals.renderOrder = 8;
  g.add(petals);

  /* Oiseaux */
  const birdMat = new THREE.MeshBasicMaterial({ color: '#2b3566', side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -4, 0, 0, 6, 26, 2, 0], 3));
  const birds = [];
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Group(), l = new THREE.Mesh(wing, birdMat), r = new THREE.Mesh(wing, birdMat);
    r.scale.x = -1; b.add(l, r);
    b.userData = { l, r, ph: Math.random() * 6, y: 380 + Math.random() * 300, z: -900 - Math.random() * 600, sp: 70 + Math.random() * 40, x0: -2600 + i * 180 + Math.random() * 120 };
    b.scale.setScalar(0.9 + Math.random() * 0.5);
    g.add(b); birds.push(b);
  }


  /* ---------- Ciel : soleil bas (lune la nuit), nuages peints, montagnes enneigées, brume ---------- */
  const vtx = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
  const NOISE = `
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a*n2(p); p *= 2.07; a *= .5; } return v; }`;
  /* dôme de ciel : le ciel ne dépend plus du fond de page, il se voit aussi depuis la chambre */
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(5200, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uNight: night },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uNight; varying vec3 vP;
      void main(){
        float h = clamp((normalize(vP).y + .02) * 2.4, 0., 1.);
        vec3 aube = mix(vec3(.95, .89, .97), vec3(.6, .74, .93), pow(h, .7));
        vec3 nuit = mix(vec3(.11), vec3(.0), pow(h, .6));
        gl_FragColor = vec4(mix(aube, nuit, uNight), 1.);
      }`
  }));
  skyDome.renderOrder = -10; skyDome.frustumCulled = false; g.add(skyDome);
  const SUN = new THREE.Vector3(-700, WATER + 330, -3300);
  const sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNight: night },
    vertexShader: vtx,
    fragmentShader: `uniform float uNight; varying vec2 vUv;
      void main(){
        float d = length(vUv - .5) * 2.;
        float disc = smoothstep(.15, .14, d), glow = pow(max(0., 1. - d), 3.);
        vec3 aube = mix(vec3(1., .78, .62), vec3(1., .97, .9), disc);
        vec3 nuit = vec3(.92);
        float a = mix(disc + glow * .55, disc * .95 + glow * .12, uNight);
        gl_FragColor = vec4(mix(aube, nuit, uNight), a);
      }`
  }));
  sunMesh.position.copy(SUN); sunMesh.renderOrder = 0.5; g.add(sunMesh);

  const cloudMat = seed => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNight: night, uTime: time, uSeed: { value: seed } },
    vertexShader: vtx,
    fragmentShader: `uniform float uNight, uTime, uSeed; varying vec2 vUv;${NOISE}
      void main(){
        vec2 p = vUv * vec2(3., 1.2) + vec2(uSeed * 13. + uTime * .006, uSeed * 7.);
        float shape = fbm(p) - .38 - pow(abs(vUv.x - .5) * 2., 2.) * .45 - pow(abs(vUv.y - .45) * 2., 2.) * .55;
        float a = smoothstep(0., .12, shape);
        float lit = smoothstep(.0, .3, fbm(p + vec2(.0, .25)) - .3 + vUv.y * .3);
        vec3 aube = mix(vec3(.78, .74, .95), vec3(1., .95, .97), lit);
        aube = mix(aube, vec3(1., .86, .8), smoothstep(.6, 1., vUv.y) * .4);
        vec3 nuit = mix(vec3(.08), vec3(.2), lit);
        gl_FragColor = vec4(mix(aube, nuit, uNight), a * mix(.9, .5, uNight));
      }`
  });
  const clouds = [];
  [[-2200, 980, -3150, 2600, 0.1], [900, 820, -3050, 2300, 0.47], [2600, 1150, -3200, 2000, 0.83], [-500, 1350, -3250, 1800, 0.29]].forEach(([x, y, z, w, sd]) => {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.36), cloudMat(sd));
    c.position.set(x, WATER + y, z); c.renderOrder = 0.6; c.userData.x0 = x; g.add(c); clouds.push(c);
  });

  const peaks = new THREE.Mesh(new THREE.PlaneGeometry(10000, 1500), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNight: night },
    vertexShader: vtx,
    fragmentShader: `uniform float uNight; varying vec2 vUv;${NOISE}
      void main(){
        float x = vUv.x * 9.;
        float ridge = .38 + .3 * (1. - abs(fract(x * .5) * 2. - 1.)) * (.6 + .4 * n2(vec2(floor(x * .5), 1.))) + .05 * fbm(vec2(x * 3., 0.));
        if (vUv.y > ridge) discard;
        float snow = smoothstep(ridge - .09, ridge - .05, vUv.y + fbm(vec2(x * 6., vUv.y * 9.)) * .05);
        vec3 aube = mix(vec3(.66, .66, .9), vec3(.97, .95, 1.), snow);
        aube = mix(aube, vec3(.82, .82, .96), (1. - vUv.y) * .7);
        vec3 nuit = mix(vec3(.06), vec3(.3), snow);
        gl_FragColor = vec4(mix(aube, nuit, uNight), smoothstep(0., .3, vUv.y) * .9);
      }`
  }));
  peaks.position.set(0, WATER + 640, -3000); peaks.renderOrder = 1; g.add(peaks);

  const mist = new THREE.Mesh(new THREE.PlaneGeometry(10000, 420), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNight: night, uTime: time },
    vertexShader: vtx,
    fragmentShader: `uniform float uNight, uTime; varying vec2 vUv;${NOISE}
      void main(){
        float a = smoothstep(0., .35, vUv.y) * smoothstep(1., .3, vUv.y) * (.55 + .45 * fbm(vec2(vUv.x * 14. + uTime * .02, vUv.y * 3.)));
        gl_FragColor = vec4(mix(vec3(.96, .9, .98), vec3(.12), uNight), a * mix(.75, .35, uNight));
      }`
  }));
  mist.position.set(0, WATER + 90, -1700); mist.renderOrder = 5.5; g.add(mist);

  /* reflet du soleil sur l'eau : une traînée de paillettes qui vient vers nous */
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(700, 4000), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNight: night, uTime: time },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uNight, uTime; varying vec2 vUv; varying vec3 vP;${NOISE}
      void main(){
        float w = 1. - abs(vUv.x - .5) * 2.;
        w *= mix(.25, 1., vUv.y);
        float spark = smoothstep(.62, .9, n2(vec2(vP.x * .05, vP.y * .02 + uTime * 1.2)) * n2(vec2(vP.x * .013 - uTime * .3, vP.y * .07)) * 2.2);
        float a = pow(max(w, 0.), 1.6) * (spark * .9 + .08) * smoothstep(0., .25, vUv.y);
        gl_FragColor = vec4(mix(vec3(1., .93, .8), vec3(.95), uNight), a * mix(1., .6, uNight));
      }`
  }));
  glint.rotation.x = -Math.PI / 2; glint.position.set(SUN.x * 0.5, WATER + 1, -1300); glint.rotation.z = 0.16; glint.renderOrder = 2.6; g.add(glint);

  /* ---------- Le ponton en bois, avec sa lanterne ---------- */
  const woodA = new THREE.MeshLambertMaterial({ color: '#b48a6e' }), woodB = new THREE.MeshLambertMaterial({ color: '#8b6a5a' });
  const pier = new THREE.Group(); pier.position.set(1050, WATER, -760); pier.rotation.y = 0.55; g.add(pier);
  for (let z = 980; z > -320; z -= 34) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(150 + Math.random() * 8, 8, 28), Math.random() < 0.5 ? woodA : woodB);
    pl.position.set((Math.random() - 0.5) * 4, 26, z); pl.rotation.y = (Math.random() - 0.5) * 0.03; pier.add(pl);
  }
  for (let z = 940; z > -330; z -= 180) [-70, 70].forEach(x => {
    const po = new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 110, 8), woodB); po.position.set(x, -20, z); pier.add(po);
  });
  [-72, 72].forEach(x => { const r = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 1300), woodB); r.position.set(x, 18, 330); pier.add(r); });
  const lPost = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 160, 8), woodB); lPost.position.set(62, 105, -300); pier.add(lPost);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(13, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffe0a8' })); lantern.position.set(62, 192, -300); pier.add(lantern);
  const lanternGlow = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: night },
    vertexShader: vtx,
    fragmentShader: `uniform float uNight; varying vec2 vUv; void main(){ float d = length(vUv - .5) * 2.; float a = pow(max(0., 1. - d), 2.5) * mix(.25, .9, uNight); gl_FragColor = vec4(vec3(1., .82, .55) * a, 1.); }`
  }));
  lanternGlow.position.set(62, 192, -300); pier.add(lanternGlow);
  // un petit bateau amarré
  const hullShape = new THREE.Shape(); hullShape.moveTo(-110, 0); hullShape.quadraticCurveTo(0, -60, 110, 0); hullShape.lineTo(-110, 0);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 70, bevelEnabled: true, bevelSize: 6, bevelThickness: 6, bevelSegments: 2 }), new THREE.MeshLambertMaterial({ color: '#f1ecfb' }));
  hull.rotation.y = Math.PI / 2; hull.position.set(-150, 16, -60); pier.add(hull);
  const hullBand = new THREE.Mesh(new THREE.BoxGeometry(70, 6, 220), new THREE.MeshLambertMaterial({ color: '#e0505f' })); hullBand.position.set(-185, 12, -60); pier.add(hullBand);
  const lakeMats = [woodA, woodB, hull.material, hullBand.material];
  const lakeCols = lakeMats.map(m => m.color.clone());

  /* ---------- La vieille télé posée sur le ponton : elle passe la bande démo ----------
     Au bout du ponton, près de la lanterne : le bouton « Bande démo » (ou un clic sur elle) y emmène la caméra. */
  const tvG = new THREE.Group();
  const TVL = [-10, -150], TVX = 1050 + TVL[0] * Math.cos(0.55) + TVL[1] * Math.sin(0.55), TVZ = -760 - TVL[0] * Math.sin(0.55) + TVL[1] * Math.cos(0.55);
  tvG.position.set(TVX, WATER + 30, TVZ);
  tvG.rotation.y = Math.atan2(-TVX, 1500 - TVZ);          // elle regarde vers la rive
  tvG.scale.setScalar(0.8);
  g.add(tvG);
  const tvShell = new THREE.MeshLambertMaterial({ color: '#efe3cf' }), tvDark = new THREE.MeshLambertMaterial({ color: '#2e2a35' }), tvWood = new THREE.MeshLambertMaterial({ color: '#9a6f55' });
  [tvShell, tvDark, tvWood].forEach(m => { lakeMats.push(m); lakeCols.push(m.color.clone()); });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(150, 46, 86), tvWood); crate.position.y = 23; tvG.add(crate);
  [-1, 1].forEach(sx => { const sl = new THREE.Mesh(new THREE.BoxGeometry(152, 6, 88), woodB); sl.position.set(0, 12 + (sx + 1) * 11, 0); tvG.add(sl); });
  const body = new THREE.Group(); body.position.y = 46; tvG.add(body);
  [[-58, -28], [58, -28], [-58, 28], [58, 28]].forEach(([x, z]) => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 4, 16, 6), tvDark); lg.position.set(x, 8, z); body.add(lg); });
  const box = new THREE.Mesh(new THREE.BoxGeometry(150, 104, 84), tvShell); box.position.set(0, 68, 0); body.add(box);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(104, 82, 6), tvDark); bezel.position.set(-17, 68, 42); body.add(bezel);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(28, 82, 3), new THREE.MeshLambertMaterial({ color: '#d9cbb3' })); panel.position.set(54, 68, 42.5); body.add(panel);
  lakeMats.push(panel.material); lakeCols.push(panel.material.color.clone());
  [92, 66].forEach(y => { const kn = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 6, 14), tvDark); kn.rotation.x = Math.PI / 2; kn.position.set(54, y, 46); body.add(kn); });
  for (let i = 0; i < 5; i++) { const gr = new THREE.Mesh(new THREE.BoxGeometry(18, 2, 1), tvDark); gr.position.set(54, 44 - i * 5, 44.5); body.add(gr); }
  [-1, 1].forEach(sx => {
    const an = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 76, 5), tvDark);
    an.position.set(sx * 16, 120 + 32, -6); an.rotation.z = -sx * 0.45; body.add(an);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(3, 6, 5), tvDark); tip.position.set(sx * (16 + Math.sin(0.45) * 38), 120 + 32 + Math.cos(0.45) * 38, -6); body.add(tip);
  });
  const ant = new THREE.Mesh(new THREE.SphereGeometry(10, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), tvDark); ant.position.set(0, 120, -6); body.add(ant);
  // l'écran : une mire en attendant, puis la bande démo, avec ses lignes, son bombé et un souffle de neige au changement
  const tvU = { uTex: { value: null }, uHas: { value: 0 }, uMix: { value: 0 }, uTime: time, uNight: night, uGlow: { value: 0 } };
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(92, 70), new THREE.ShaderMaterial({
    uniforms: tvU, vertexShader: vtx,
    fragmentShader: `uniform sampler2D uTex; uniform float uHas, uMix, uTime, uNight, uGlow; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 c = vUv - .5; vec2 uv = .5 + c * (1. + dot(c, c) * .22);
        vec3 bars[7]; bars[0]=vec3(.85); bars[1]=vec3(.85,.82,.2); bars[2]=vec3(.2,.8,.82); bars[3]=vec3(.2,.78,.25); bars[4]=vec3(.78,.22,.8); bars[5]=vec3(.8,.2,.22); bars[6]=vec3(.2,.25,.82);
        int bi = int(clamp(uv.x * 7., 0., 6.));
        vec3 mire = uv.y > .3 ? bars[bi] : (uv.y > .22 ? vec3(.1) : vec3(fract(uv.x * 4.) < .5 ? .15 : .9));
        vec3 vid = uHas > .5 ? texture2D(uTex, clamp(uv, 0., 1.)).rgb : mire;
        float snow = h(floor(uv * vec2(180., 140.)) + floor(uTime * 24.));
        float m = smoothstep(0., 1., uMix), burst = sin(3.14159 * clamp(uMix, 0., 1.));
        vec3 col = mix(mire, vid, m);
        col = mix(col, vec3(snow), burst * .85);
        col *= .86 + .14 * sin(uv.y * 420. - uTime * 6.);
        col *= 1. - smoothstep(.36, .62, length(c * vec2(1., 1.1)));
        if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) col = vec3(.04);
        col *= mix(1., 1.25, uNight) * (1. + uGlow * .25);
        gl_FragColor = vec4(col, 1.);
      }`
  }));
  screen.position.set(-17, 68, 45.2); body.add(screen);
  // la lueur de l'écran sur les planches, surtout la nuit
  const tvGlow = new THREE.Mesh(new THREE.PlaneGeometry(420, 320), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: tvU, vertexShader: vtx,
    fragmentShader: `uniform float uNight, uGlow; varying vec2 vUv; void main(){ float d = length((vUv - .5) * vec2(1., 1.3)) * 2.; float a = pow(max(0., 1. - d), 2.2) * (mix(.12, .55, uNight) + uGlow * .25); gl_FragColor = vec4(vec3(.65, .8, 1.) * a, 1.); }`
  }));
  tvGlow.position.set(-17, 68, 52); body.add(tvGlow);
  let tvVideo = null;
  const tv = {
    group: tvG, hit: [box, screen, bezel, panel, crate],
    screenWorld: target => screen.getWorldPosition(target),
    frontWorld: target => target.set(0, 0, 1).applyQuaternion(tvG.quaternion),
    load() {
      if (tvVideo) return tvVideo;
      tvVideo = document.createElement('video');
      Object.assign(tvVideo, { src: 'media/reel-tv.mp4', muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', preload: 'auto' });
      tvVideo.setAttribute('muted', ''); tvVideo.setAttribute('playsinline', '');
      const t = new THREE.VideoTexture(tvVideo); t.minFilter = THREE.LinearFilter;
      tvVideo.addEventListener('playing', () => { tvU.uTex.value = t; tvU.uHas.value = 1; }, { once: true });
      return tvVideo;
    },
    play() { const v = tv.load(); v.play().catch(() => {}); },
    pause() { tvVideo?.pause(); },
    u: tvU
  };

  /* ---------- Rochers, nénuphars, roseaux ---------- */
  const rockM = new THREE.MeshLambertMaterial({ color: '#9a93c4', flatShading: true }); lakeMats.push(rockM); lakeCols.push(rockM.color.clone());
  [[-260, 400, 70], [-180, 430, 40], [180, 395, 55], [1300, 420, 90], [-1500, 410, 80], [-1420, 440, 45]].forEach(([x, z, r]) => {
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockM); rk.position.set(x, WATER + r * 0.2, z); rk.scale.set(1.3, 0.55, 1); rk.rotation.y = x; g.add(rk);
  });
  const padM = new THREE.MeshLambertMaterial({ color: '#7fb38a', side: THREE.DoubleSide }); lakeMats.push(padM); lakeCols.push(padM.color.clone());
  for (let i = 0; i < 14; i++) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(16 + Math.random() * 14, 18, 0.3, 5.9), padM);
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.random() * 6; pad.position.set(-600 + Math.random() * 700, WATER + 2, 150 + Math.random() * 200); pad.renderOrder = 3; g.add(pad);
  }
  const reed = new THREE.BufferGeometry();
  reed.setAttribute('position', new THREE.Float32BufferAttribute([-1.6, 0, 0, 1.6, 0, 0, 0, 1, 0], 3));
  const RN = small ? 260 : 600;
  const reeds = new THREE.InstancedMesh(reed, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNight: night, uTime: time },
    vertexShader: `uniform float uTime; varying float vH;
      void main(){
        vec4 base = instanceMatrix * vec4(0., 0., 0., 1.);
        float h = instanceMatrix[1][1];
        vec3 p = position; p.y *= h;
        float sway = sin(uTime * .9 + base.x * .01) * .6 + sin(uTime * 2.1 + base.z * .03) * .25;
        p.x += position.y * position.y * sway * 18.;
        vH = position.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(base.xyz + p, 1.);
      }`,
    fragmentShader: `uniform float uNight; varying float vH;
      void main(){ vec3 aube = mix(vec3(.33, .45, .42), vec3(.7, .76, .55), vH); vec3 nuit = mix(vec3(.05), vec3(.4), vH);
        gl_FragColor = vec4(mix(aube, nuit, uNight), 1.); }`
  }), RN);
  const headsP = [];
  const m4r = new THREE.Matrix4();
  for (let i = 0; i < RN; i++) {
    const clump = i % 3 === 0 ? -1050 : i % 3 === 1 ? 1250 : 1750;
    const x = clump + (Math.random() - 0.5) * 380, z = 330 + Math.random() * 120, h = 90 + Math.random() * 120;
    m4r.makeScale(1, h, 1); m4r.setPosition(x, WATER, z); reeds.setMatrixAt(i, m4r);
    if (i % 4 === 0) headsP.push(x, WATER + h * 0.85, z);
  }
  reeds.frustumCulled = false; reeds.renderOrder = 6.5; g.add(reeds);
  const heads = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(headsP, 3)), new THREE.PointsMaterial({ color: '#6b4f45', size: 9, sizeAttenuation: true }));
  heads.renderOrder = 6.6; g.add(heads);

  /* ---------- Lucioles, la nuit ---------- */
  const FF = 90, ffp = [], ffs = [];
  for (let i = 0; i < FF; i++) { ffp.push((Math.random() - 0.5) * 2600, WATER + 40 + Math.random() * 260, 300 + Math.random() * 1000); ffs.push(Math.random()); }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.Float32BufferAttribute(ffp, 3)); ffGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(ffs, 1));
  const flies = new THREE.Points(ffGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: night, uTime: time },
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
      void main(){ vec3 p = position; p.x += sin(uTime * .4 + aSeed * 50.) * 60.; p.y += sin(uTime * .7 + aSeed * 20.) * 30.; p.z += cos(uTime * .3 + aSeed * 9.) * 40.;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(1500. / -mv.z, 1., 5.);
        vA = pow(.5 + .5 * sin(uTime * 2. + aSeed * 40.), 3.); }`,
    fragmentShader: `uniform float uNight; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; float a = pow(1. - d * 2., 2.) * vA * uNight;
        gl_FragColor = vec4(vec3(1., .95, .7) * a, 1.); }`
  }));
  flies.frustumCulled = false; flies.renderOrder = 9; g.add(flies);

  /* ---------- Un renard traverse parfois l'herbe au premier plan ---------- */
  const foxM = new THREE.MeshLambertMaterial({ color: '#e0773d', flatShading: true }), foxW = new THREE.MeshLambertMaterial({ color: '#f6ece2', flatShading: true }), foxD = new THREE.MeshLambertMaterial({ color: '#3a2a35', flatShading: true });
  [foxM, foxW, foxD].forEach(m => { lakeMats.push(m); lakeCols.push(m.color.clone()); });
  const fox = new THREE.Group(); fox.visible = false; g.add(fox);
  const fBody = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), foxM); fBody.scale.set(34, 15, 14); fBody.position.y = 34; fox.add(fBody);
  const fBelly = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), foxW); fBelly.scale.set(24, 9, 11); fBelly.position.set(4, 28, 0); fox.add(fBelly);
  const fHead = new THREE.Group(); fHead.position.set(32, 48, 0); fox.add(fHead);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(11, 10, 8), foxM); hd.scale.set(1.05, 0.9, 0.95); fHead.add(hd);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(6, 18, 8), foxW); snout.rotation.z = -Math.PI / 2; snout.position.set(14, -3, 0); fHead.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2.4, 6, 5), foxD); nose.position.set(23, -3, 0); fHead.add(nose);
  [-1, 1].forEach(sd => { const e = new THREE.Mesh(new THREE.ConeGeometry(4.5, 12, 6), foxM); e.position.set(-2, 12, sd * 6); e.rotation.x = sd * -0.2; fHead.add(e); const tip = new THREE.Mesh(new THREE.ConeGeometry(2, 4, 5), foxD); tip.position.set(-2, 18, sd * 6.6); fHead.add(tip); });
  const fTail = new THREE.Group(); fTail.position.set(-32, 38, 0); fox.add(fTail);
  const tl = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), foxM); tl.scale.set(22, 8, 8); tl.position.x = -18; fTail.add(tl);
  const tt = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), foxW); tt.scale.set(8, 6, 6); tt.position.x = -38; fTail.add(tt);
  fTail.rotation.z = 0.35;
  const legs = [[18, 7], [18, -7], [-18, 7], [-18, -7]].map(([x, z]) => { const lg = new THREE.Group(); lg.position.set(x, 30, z); const m = new THREE.Mesh(new THREE.BoxGeometry(5, 30, 5), foxD); m.position.y = -15; lg.add(m); fox.add(lg); return lg; });
  const foxS = { next: 4, dir: 1, z: SHORE + 640 };

  /* ---------- Un voilier passe au loin ---------- */
  const boatG = new THREE.Group(); g.add(boatG);
  const sailM = new THREE.MeshLambertMaterial({ color: '#fbf6ff', side: THREE.DoubleSide }), boatHull = new THREE.MeshLambertMaterial({ color: '#4b4f7a' });
  [sailM, boatHull].forEach(m => { lakeMats.push(m); lakeCols.push(m.color.clone()); });
  const bh = new THREE.Mesh(new THREE.BoxGeometry(150, 22, 40), boatHull); bh.position.y = 8; boatG.add(bh);
  const sailShape = new THREE.Shape().moveTo(0, 0).lineTo(0, 190).lineTo(95, 10).lineTo(0, 0);
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailM); sail.position.set(-20, 24, 0); boatG.add(sail);
  const jib = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape().moveTo(0, 0).lineTo(0, 150).lineTo(-60, 10).lineTo(0, 0)), sailM); jib.position.set(-26, 24, 0); boatG.add(jib);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 200, 5), boatHull); mast.position.set(-20, 120, 0); boatG.add(mast);
  boatG.scale.setScalar(0.8);

  let pxH = 500;
  let lastNv = -1; const grayC = new THREE.Color();
  function update(t, nv, pixelsH) {
    time.value = t;
    if (pixelsH !== pxH) { pxH = pixelsH; leaves.material.uniforms.uPxH.value = petals.material.uniforms.uPxH.value = pxH; }
    birdMat.color.set(nv > 0.5 ? '#d8d8d8' : '#2b3566');
    if (nv !== lastNv) { lastNv = nv; lakeMats.forEach((m, i) => { const gr = (lakeCols[i].r * .3 + lakeCols[i].g * .59 + lakeCols[i].b * .11) * .25; m.color.copy(lakeCols[i]).lerp(grayC.setRGB(gr, gr, gr), nv); }); }
    // le voilier traverse le fond du lac, très lentement
    const bx = ((t * 38 + 1800) % 7200) - 3600;
    boatG.position.set(bx, WATER, -1500); boatG.rotation.z = Math.sin(t * 0.9) * 0.03; boatG.rotation.x = Math.sin(t * 0.7) * 0.02;
    // le renard : il traverse, s'arrête au milieu pour regarder vers nous, puis repart
    if (t > foxS.next) {
      const u = t - foxS.next, walk = 34, half = walk / 2;
      const stop = u > half && u < half + 2.6, tw = u < half ? u : stop ? half : u - 2.6;
      if (tw > walk) { fox.visible = false; foxS.next = t + 20 + Math.random() * 25; foxS.dir *= -1; }
      else {
        fox.visible = true;
        const x = -1250 * foxS.dir + foxS.dir * 2500 * (tw / walk);
        fox.position.set(x, WATER + 3, foxS.z);
        fox.rotation.y = foxS.dir > 0 ? 0 : Math.PI;
        const ph = stop ? 0 : t * 9;
        legs.forEach((l, i) => { l.rotation.z = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.5; });
        fBody.position.y = 34 + (stop ? 0 : Math.abs(Math.sin(ph)) * 2);
        fHead.rotation.y = stop ? Math.sin(Math.min(1, (u - half) / 0.5) * Math.PI / 2) * 1.1 * -foxS.dir : 0;
        fTail.rotation.y = Math.sin(t * 3) * 0.25;
      }
    } else fox.visible = false;
    clouds.forEach(c => { c.position.x = c.userData.x0 + Math.sin(t * .02 + c.userData.x0) * 120; });
    heads.material.color.set(nv > 0.5 ? '#555555' : '#6b4f45');
    bark.color.set(nv > 0.5 ? '#1b1b1b' : '#4a3f63');
    birds.forEach(b => {
      const u = b.userData;
      const x = ((u.x0 + t * u.sp + 2600) % 5600) - 2600;
      b.position.set(x, u.y + Math.sin(t * 0.6 + u.ph) * 30, u.z);
      const flap = Math.sin(t * 7 + u.ph) * 0.7;
      u.l.rotation.z = flap; u.r.rotation.z = -flap;
    });
  }
  return { group: g, update, tv };
}
