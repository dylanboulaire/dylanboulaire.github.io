/* Logo en particules : des milliers de points dessinent le logo, colorés par la bande démo qui joue.
   La souris les écarte et les entraîne, ils reviennent en place ; un clic les fait exploser.
   En défilant, ils se dispersent. Sans WebGL, le logo 2D (CSS) reste affiché. */
import * as THREE from 'three';

const hero = document.getElementById('top');
const canvas = document.getElementById('particles');
const video = document.getElementById('reel');
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const small = matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches;

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000);
  camera.position.z = 1000;
  const visH = 2 * Math.tan(THREE.MathUtils.degToRad(17.5)) * 1000;

  /* Échantillonnage du logo */
  const img = new Image();
  img.src = 'assets/logo/logo.svg';
  await img.decode();
  const SW = 314, SH = 379, step = small ? 3 : 2;
  const c2 = document.createElement('canvas'); c2.width = SW; c2.height = SH;
  const g = c2.getContext('2d'); g.drawImage(img, 0, 0, SW, SH);
  const px = g.getImageData(0, 0, SW, SH).data;
  const pts = [];
  for (let y = 0; y < SH; y += step) for (let x = 0; x < SW; x += step) {
    const jx = x + (Math.random() - 0.5) * step, jy = y + (Math.random() - 0.5) * step;
    if (px[(y * SW + x) * 4 + 3] > 120) pts.push(jx, jy);
  }
  const N = pts.length / 2;
  const home = new Float32Array(N * 3), cur = new Float32Array(N * 3), vel = new Float32Array(N * 3);
  const uv = new Float32Array(N * 2), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = pts[i * 2], y = pts[i * 2 + 1];
    home[i * 3] = (x / SW - 0.5) * 628; home[i * 3 + 1] = -(y / SH - 0.5) * 758; home[i * 3 + 2] = (Math.random() - 0.5) * 30;
    cur[i * 3] = home[i * 3] + (Math.random() - 0.5) * 900; cur[i * 3 + 1] = home[i * 3 + 1] + (Math.random() - 0.5) * 900; cur[i * 3 + 2] = (Math.random() - 0.5) * 600;
    uv[i * 2] = x / SW; uv[i * 2 + 1] = 1 - y / SH; seed[i] = Math.random();
  }
  if (reduce) cur.set(home);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(cur, 3); posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

  /* Couleur : la bande démo (ou son affiche si la vidéo ne peut pas jouer) */
  let tex = new THREE.VideoTexture(video);
  tex.colorSpace = THREE.SRGBColorSpace;
  video.play().catch(() => {});
  setTimeout(() => {
    if (video.paused || video.readyState < 2) {
      tex = new THREE.TextureLoader().load('media/reel-poster.jpg');
      tex.colorSpace = THREE.SRGBColorSpace;
      mat.uniforms.uTex.value = tex;
    }
  }, 2500);

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTex: { value: tex }, uTime: { value: 0 }, uScatter: { value: 0 }, uSize: { value: 3 }, uPx: { value: renderer.getPixelRatio() }, uNight: { value: root.dataset.mode === 'nuit' ? 1 : 0 }, uTint: { value: new THREE.Color('#b9a8ff') } },
    vertexShader: `
      attribute vec2 aUv; attribute float aSeed;
      uniform float uTime, uScatter, uSize, uPx;
      varying vec2 vUv; varying float vSeed, vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime*.8 + aSeed*30. + position.y*.02)*1.4;
        p.y += cos(uTime*.7 + aSeed*20. + position.x*.02)*1.4;
        vec3 dir = normalize(vec3(position.xy*.004 + vec2(aSeed-.5, fract(aSeed*7.)-.5), aSeed-.3));
        p += dir * uScatter * (150. + aSeed*800.);
        p.y += uScatter*uScatter*260.*aSeed;
        vec4 mv = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        float tw = .8 + .2*sin(uTime*3. + aSeed*60.);
        gl_PointSize = uSize * uPx * tw * (1000./-mv.z) * (.65 + aSeed*.7);
        vUv = aUv; vSeed = aSeed; vA = 1. - uScatter*.9;
      }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform float uNight; uniform vec3 uTint;
      varying vec2 vUv; varying float vSeed, vA;
      void main(){
        float d = length(gl_PointCoord - .5);
        if (d > .5) discard;
        float a = smoothstep(.5, .1, d);
        vec3 col = texture2D(uTex, vUv).rgb;
        vec3 aube = mix(col, uTint, .3) * .9;
        aube = mix(aube, vec3(1.), step(.93, vSeed)*.7);
        float l = dot(col, vec3(.299,.587,.114));
        vec3 nuit = vec3(mix(.45, 1., l));
        gl_FragColor = vec4(mix(aube, nuit, uNight), a * vA);
      }`
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  let nightTarget = mat.uniforms.uNight.value;
  document.addEventListener('ambiance', e => { nightTarget = e.detail === 'nuit' ? 1 : 0; });

  /* Taille et placement */
  let scale = 1, W = 1, H = 1;
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const mob = W < 760;
    const logoH = visH * (mob ? 0.34 : 0.6);
    scale = Math.min(logoH / 758, (visH * camera.aspect * (mob ? 0.8 : 0.5)) / 628);
    group.scale.setScalar(scale);
    group.position.y = visH * (mob ? 0.2 : 0.05);
    const spacing = step * (628 / SW) * scale;
    mat.uniforms.uSize.value = spacing * (H / visH) * 1.35;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  /* Souris -> coordonnées du logo */
  let mxN = 0, myN = 0, inside = false, mvx = 0, mvy = 0, lastX = 0, lastY = 0;
  const local = { x: 1e6, y: 1e6 };
  addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    inside = e.clientY > r.top && e.clientY < r.bottom;
    mxN = ((e.clientX - r.left) / r.width) * 2 - 1; myN = -((e.clientY - r.top) / r.height) * 2 + 1;
    mvx = e.clientX - lastX; mvy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
  }, { passive: true });
  function toLocal() {
    const wx = mxN * visH * camera.aspect / 2, wy = myN * visH / 2;
    local.x = (wx - group.position.x) / scale; local.y = (wy - group.position.y) / scale;
  }

  /* Clic : explosion ; trois clics rapides : easter egg */
  let taps = 0, tapT = 0;
  canvas.addEventListener('pointerdown', e => {
    toLocal();
    const near = Math.abs(local.x) < 360 && Math.abs(local.y) < 420;
    if (!near) return;
    for (let i = 0; i < N; i++) {
      const dx = cur[i * 3] - local.x, dy = cur[i * 3 + 1] - local.y, d = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - d / 520) * 28;
      vel[i * 3] += dx / d * f * (0.6 + seed[i]); vel[i * 3 + 1] += dy / d * f * (0.6 + seed[i]); vel[i * 3 + 2] += (seed[i] - 0.5) * f * 3;
    }
    const n = performance.now(); taps = n - tapT < 900 ? taps + 1 : 1; tapT = n;
    if (taps >= 3) { taps = 0; document.dispatchEvent(new CustomEvent('logo-triple')); }
  });

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(hero);

  const clock = new THREE.Clock();
  let rotY = 0, rotX = 0, scat = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    mat.uniforms.uTime.value = reduce ? 0 : time;
    mat.uniforms.uNight.value += (nightTarget - mat.uniforms.uNight.value) * 0.08;
    const sTarget = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight * 0.85)));
    scat += (sTarget - scat) * 0.12;
    mat.uniforms.uScatter.value = scat;
    rotY += ((inside ? mxN : 0) * 0.32 - rotY) * 0.05; rotX += ((inside ? -myN : 0) * 0.18 - rotX) * 0.05;
    group.rotation.set(rotX, rotY, 0);

    if (!reduce) {
      toLocal();
      const RAD = 110, R2 = RAD * RAD, push = 9, k = 0.05 * (dt * 60), damp = 0.86;
      const mvxl = mvx / scale * 0.25, mvyl = -mvy / scale * 0.25;
      for (let i = 0; i < N; i++) {
        const j = i * 3;
        let vx = vel[j], vy = vel[j + 1], vz = vel[j + 2];
        if (inside) {
          const dx = cur[j] - local.x, dy = cur[j + 1] - local.y, d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            const d = Math.sqrt(d2) || 1, f = (1 - d / RAD) ** 2;
            vx += dx / d * f * push + mvxl * f; vy += dy / d * f * push + mvyl * f; vz += (seed[i] - 0.5) * f * 14;
          }
        }
        vx += (home[j] - cur[j]) * k; vy += (home[j + 1] - cur[j + 1]) * k; vz += (home[j + 2] - cur[j + 2]) * k;
        vx *= damp; vy *= damp; vz *= damp;
        cur[j] += vx; cur[j + 1] += vy; cur[j + 2] += vz;
        vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz;
      }
      posAttr.needsUpdate = true;
      mvx *= 0.6; mvy *= 0.6;
    }
    renderer.render(scene, camera);
  }
  frame();
  hero.classList.add('has-particles');
}

start().catch(err => console.warn('Logo en particules indisponible, logo 2D conservé.', err));
