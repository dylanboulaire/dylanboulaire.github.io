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

  let pxH = 500;
  function update(t, nv, pixelsH) {
    time.value = t;
    if (pixelsH !== pxH) { pxH = pixelsH; leaves.material.uniforms.uPxH.value = petals.material.uniforms.uPxH.value = pxH; }
    birdMat.color.set(nv > 0.5 ? '#d8d8d8' : '#2b3566');
    bark.color.set(nv > 0.5 ? '#1b1b1b' : '#4a3f63');
    birds.forEach(b => {
      const u = b.userData;
      const x = ((u.x0 + t * u.sp + 2600) % 5600) - 2600;
      b.position.set(x, u.y + Math.sin(t * 0.6 + u.ph) * 30, u.z);
      const flap = Math.sin(t * 7 + u.ph) * 0.7;
      u.l.rotation.z = flap; u.r.rotation.z = -flap;
    });
  }
  return { group: g, update };
}
