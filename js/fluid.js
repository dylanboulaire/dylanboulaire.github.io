/* Traînée fluide : la souris laisse derrière elle une fumée lumineuse qui dérive puis s'efface.
   Simulation simple en deux textures (ping-pong) à demi-résolution. Désactivée sur écran tactile
   et si « réduire les animations » est activé. */
import * as THREE from 'three';

const canvas = document.getElementById('fluid');
const root = document.documentElement;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.PlaneGeometry(2, 2);
  const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

  let rtA, rtB, w, h;
  const makeRT = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    w = Math.max(2, Math.round(innerWidth / 2)); h = Math.max(2, Math.round(innerHeight / 2));
    rtA?.dispose(); rtB?.dispose();
    rtA = makeRT(); rtB = makeRT();
    sim.uniforms.uTexel.value.set(1 / w, 1 / h);
    sim.uniforms.uAspect.value = innerWidth / innerHeight;
  }

  const sim = new THREE.ShaderMaterial({
    uniforms: { uPrev: { value: null }, uM0: { value: new THREE.Vector2(-1, -1) }, uM1: { value: new THREE.Vector2(-1, -1) }, uTexel: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uRad: { value: 0.055 }, uStr: { value: 0 }, uTime: { value: 0 }, uDiss: { value: 0.975 } },
    vertexShader: vert,
    fragmentShader: `
      uniform sampler2D uPrev; uniform vec2 uM0, uM1, uTexel; uniform float uAspect, uRad, uStr, uTime, uDiss;
      varying vec2 vUv;
      float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.); return length(pa-ba*h); }
      void main(){
        vec2 uv = vUv;
        vec2 flow = vec2(sin(uv.y*9.+uTime*.6) + .5*sin(uv.y*23.-uTime*.9), cos(uv.x*8.-uTime*.5) + .5*cos(uv.x*19.+uTime*.8)) * uTexel * 1.4 + vec2(0., uTexel.y*.7);
        vec2 s = uv - flow;
        float c = texture2D(uPrev, s).r;
        float n = (texture2D(uPrev, s+vec2(uTexel.x,0.)).r + texture2D(uPrev, s-vec2(uTexel.x,0.)).r + texture2D(uPrev, s+vec2(0.,uTexel.y)).r + texture2D(uPrev, s-vec2(0.,uTexel.y)).r) * .25;
        float v = mix(c, n, .55) * uDiss;
        vec2 p = uv; p.x *= uAspect; vec2 a = uM0; a.x *= uAspect; vec2 b = uM1; b.x *= uAspect;
        float d = seg(p, a, b);
        v += uStr * exp(-d*d/(uRad*uRad));
        gl_FragColor = vec4(min(v, 2.), 0., 0., 1.);
      }`
  });
  const show = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.NoBlending,
    uniforms: { uTex: { value: null }, uColor: { value: new THREE.Color('#fffaf4') }, uAlpha: { value: 0.8 } },
    vertexShader: vert,
    fragmentShader: `
      uniform sampler2D uTex; uniform vec3 uColor; uniform float uAlpha; varying vec2 vUv;
      void main(){ float v = texture2D(uTex, vUv).r; float a = smoothstep(0., 1.1, v) * uAlpha; gl_FragColor = vec4(uColor * a, a); }`
  });
  const simMesh = new THREE.Mesh(quad, sim), showMesh = new THREE.Mesh(quad, show);
  const simScene = new THREE.Scene(); simScene.add(simMesh);
  const showScene = new THREE.Scene(); showScene.add(showMesh);
  resize();
  addEventListener('resize', resize);

  const applyMode = m => { show.uniforms.uAlpha.value = m === 'nuit' ? 0.3 : 0.8; };
  applyMode(root.dataset.mode);
  document.addEventListener('ambiance', e => applyMode(e.detail));

  let mx = -1, my = -1, px = -1, py = -1, energy = 0, idle = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth; my = 1 - e.clientY / innerHeight; }, { passive: true });

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const sp = px < 0 ? 0 : Math.hypot((mx - px) * innerWidth, (my - py) * innerHeight);
    const str = Math.min(sp * 0.012, 0.55);
    energy = Math.max(energy * 0.985, str);
    if (energy < 0.002) { px = mx; py = my; if (++idle === 1) renderer.clear(); return; }
    idle = 0;
    sim.uniforms.uM0.value.set(px < 0 ? mx : px, px < 0 ? my : py);
    sim.uniforms.uM1.value.set(mx, my);
    sim.uniforms.uStr.value = document.body.classList.contains('racket') ? 0 : str;
    sim.uniforms.uTime.value = clock.getElapsedTime();
    sim.uniforms.uPrev.value = rtA.texture;
    renderer.setRenderTarget(rtB); renderer.render(simScene, cam);
    [rtA, rtB] = [rtB, rtA];
    show.uniforms.uTex.value = rtA.texture;
    renderer.setRenderTarget(null); renderer.render(showScene, cam);
    px = mx; py = my;
  }
  frame();
}

if (fine && !reduce) { try { start(); } catch (err) { console.warn('Traînée fluide indisponible.', err); } }
