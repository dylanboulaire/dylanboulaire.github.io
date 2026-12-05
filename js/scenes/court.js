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


  let ballT = 0;
  const ballFrom = new THREE.Vector3(-120, 0, -600), ballTo = new THREE.Vector3(140, 0, 600);
  function update(dt, draw, nv, reduce) {
    cU.uDraw.value = draw;
    ballT += dt / 1.5;
    if (ballT >= 1) { ballT = 0; ballFrom.copy(ballTo); ballTo.set((Math.random() - 0.5) * 420, 0, ballFrom.z > 0 ? -600 : 600); }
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
