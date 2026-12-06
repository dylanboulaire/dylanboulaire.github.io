/* Le style graphique des décors, appliqué en un seul passage sur l'image rendue.
   Les décors (calque 0) sont dessinés dans une texture, stylisés, puis le logo et les images de la galerie (calque 1)
   sont dessinés nets par-dessus.
   Styles : 0 brut · 1 anime (aplats et contours encrés) · 2 aquarelle (pinceau, pigment, papier) · 3 pixel (gros pixels sur écran cathodique)
   · 4 rêve (lumière douce : brume de profondeur, halo, teintes violettes, grain fin). */
import * as THREE from 'three';

export const STYLES = ['brut', 'anime', 'aquarelle', 'pixel', 'reve'];

export function createStyle(renderer, small) {
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    tColor: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uStyle: { value: 1 },
    uNight: { value: 0 }, uNear: { value: 8 }, uFar: { value: 16000 }, uPx: { value: 1 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tColor, tDepth; uniform vec2 uRes; uniform float uStyle, uNight, uNear, uFar, uPx;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a*noise(p); p *= 2.03; a *= .5; } return v; }
      float lin(float d){ float z = d*2. - 1.; return (2.*uNear*uFar) / (uFar + uNear - z*(uFar - uNear)); }
      vec4 px(vec2 uv){ return texture2D(tColor, uv); }
      vec3 un(vec4 c){ return c.rgb / max(c.a, .001); }
      float lum(vec4 c){ return dot(c.rgb, vec3(.299, .587, .114)) + c.a*.2; }
      /* contours : ruptures de profondeur (objets pleins) et de luminance/opacité (tout le reste) */
      float edges(vec2 uv, float w){
        vec2 e = w / uRes;
        float d0 = lin(texture2D(tDepth, uv).x);
        float dl = lin(texture2D(tDepth, uv - vec2(e.x, 0.)).x), dr = lin(texture2D(tDepth, uv + vec2(e.x, 0.)).x);
        float dd = lin(texture2D(tDepth, uv - vec2(0., e.y)).x), du = lin(texture2D(tDepth, uv + vec2(0., e.y)).x);
        float dz = (abs(dl + dr - 2.*d0) + abs(dd + du - 2.*d0)) / max(d0, 1.);
        float de = smoothstep(.02, .07, dz) * step(d0, uFar*.9);
        float tl = lum(px(uv + vec2(-e.x, e.y))), t = lum(px(uv + vec2(0., e.y))), tr = lum(px(uv + e));
        float l = lum(px(uv - vec2(e.x, 0.))), r = lum(px(uv + vec2(e.x, 0.)));
        float bl = lum(px(uv - e)), b = lum(px(uv - vec2(0., e.y))), br = lum(px(uv + vec2(e.x, -e.y)));
        float gx = -tl - 2.*l - bl + tr + 2.*r + br, gy = -tl - 2.*t - tr + bl + 2.*b + br;
        float le = smoothstep(1.1, 2.2, length(vec2(gx, gy)));  // seuls les vrais contrastes, pas chaque particule
        return max(de, le);
      }
      void main(){
        if (uStyle > 3.5) {
          /* RÊVE : une image douce et lumineuse. La profondeur se noie dans une brume lavande (perspective aérienne),
             les zones claires rayonnent un halo rose, la végétation glisse vers le violet, un grain très fin unit le tout. */
          vec4 c0 = px(vUv);
          gl_FragDepth = texture2D(tDepth, vUv).x;
          if (c0.a < .002) { gl_FragColor = vec4(0.); return; }
          vec3 col = un(c0);
          float dl = lin(gl_FragDepth);
          // halo : les tons clairs autour du point bavent doucement
          vec3 glow = vec3(0.); float gw = 0.;
          for (int i = 0; i < 12; i++) {
            float an = float(i) * 2.399, r = (3. + float(i) * 1.6) * uPx;
            vec4 sm = px(vUv + vec2(cos(an), sin(an)) * r / uRes);
            vec3 sc = un(sm); float br = max(max(sc.r, sc.g), sc.b);
            glow += sc * smoothstep(.8, 1., br) * sm.a; gw += 1.;
          }
          glow /= gw;
          // la végétation verte prend des reflets violets
          float gdom = clamp((col.g - max(col.r, col.b)) * 9., 0., 1.);
          vec3 vio = vec3(col.g * .62 + col.r * .3, col.g * .38 + col.b * .2, col.g * .95 + col.b * .2);
          col = mix(col, vio, gdom * .9);
          // étalonnage : ombres violettes, hautes lumières rosées, un peu plus de saturation
          float L = dot(col, vec3(.299, .587, .114));
          col = mix(vec3(L), col, 1.12);
          col += vec3(.035, .0, .075) * (1. - L);
          col = mix(col, col * vec3(1.04, .95, 1.06), .6);
          // brume : plus c'est loin, plus ça se fond dans le ciel
          vec3 fogC = mix(vec3(.76, .69, .96), vec3(.09, .05, .18), uNight);
          float fog = smoothstep(1400., 11000., dl) * .42;
          col = mix(col, fogC, fog);
          col += glow * mix(vec3(1., .78, .98), vec3(.75, .55, 1.), uNight) * .32;
          // les blancs purs se teintent légèrement : rien ne brûle
          col = min(col, vec3(.97, .95, 1.));
          col *= .985 + .03 * hash(floor(vUv * uRes / uPx));
          float a = c0.a;
          gl_FragColor = vec4(col * a, a);
          return;
        }
        /* l'écran est légèrement bombé, comme un vieux téléviseur : l'image se courbe doucement vers les bords */
        vec2 cc = vUv - .5;
        vec2 uv = .5 + cc * (1. - .04 + .08 * dot(cc, cc));
        if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) { gl_FragDepth = 1.; gl_FragColor = vec4(0.); return; }
        vec4 c = px(uv);
        gl_FragDepth = texture2D(tDepth, uv).x;      // la profondeur des décors : le logo peut passer derrière un mur
        vec3 ink = mix(vec3(.17, .16, .33), vec3(.88), uNight);
        if (uStyle < .5) { gl_FragColor = c; return; }

        if (uStyle < 1.5) {
          /* ANIME : aplats de couleur en 4 valeurs, ombres lavande, contours encrés, grain de cellulo */
          vec3 col = un(c);
          float v = max(max(col.r, col.g), col.b);
          float f = fract(v * 4.), q = (floor(v * 4.) + smoothstep(.42, .58, f)) / 4.;
          col *= q / max(v, .001);
          col = mix(col, col * vec3(.86, .84, 1.12), (1. - q) * .55 * (1. - uNight));
          col = mix(col, col + vec3(.06, .04, 0.), smoothstep(.75, 1., q) * (1. - uNight));
          float e = edges(uv, 1.25 * uPx);
          float a = max(c.a, e * .85);
          col = mix(col, ink, e * .85);
          col *= .975 + .05 * hash(floor(uv * uRes / (2. * uPx)));
          gl_FragColor = vec4(col * a, a);
          return;
        }

        if (uStyle < 2.5) {
          /* AQUARELLE : coups de pinceau (filtre de Kuwahara), pigment qui s'accumule sur les bords, papier */
          vec2 w = (vec2(fbm(uv * 9.), fbm(uv * 9. + 7.3)) - .5) * 5. / uRes * uPx;
          uv += w;
          vec2 st = 2. * uPx / uRes;
          vec3 m[4]; vec3 s[4]; float am[4];
          for (int k = 0; k < 4; k++) { m[k] = vec3(0.); s[k] = vec3(0.); am[k] = 0.; }
          for (int j = 0; j <= 2; j++) for (int i = 0; i <= 2; i++) {
            vec2 o = vec2(float(i), float(j)) * st;
            vec4 a0 = px(uv + vec2(-o.x, -o.y)), a1 = px(uv + vec2(o.x, -o.y)), a2 = px(uv + vec2(-o.x, o.y)), a3 = px(uv + o);
            m[0] += a0.rgb; s[0] += a0.rgb*a0.rgb; am[0] += a0.a;
            m[1] += a1.rgb; s[1] += a1.rgb*a1.rgb; am[1] += a1.a;
            m[2] += a2.rgb; s[2] += a2.rgb*a2.rgb; am[2] += a2.a;
            m[3] += a3.rgb; s[3] += a3.rgb*a3.rgb; am[3] += a3.a;
          }
          vec3 best = m[0] / 9.; float ba = am[0] / 9., bv = 1e5;
          for (int k = 0; k < 4; k++) {
            vec3 mu = m[k] / 9., sg = abs(s[k] / 9. - mu*mu);
            float vv = sg.r + sg.g + sg.b;
            if (vv < bv) { bv = vv; best = mu; ba = am[k] / 9.; }
          }
          float a = ba;
          vec3 col = best / max(a, .001);
          col = mix(col, vec3(1., .98, 1.), .07 * (1. - uNight));
          float e = edges(uv, 1.6 * uPx);
          col *= 1. - e * .28;
          float paper = fbm(vUv * uRes / (160. * uPx));
          float gran = fbm(vUv * uRes / (14. * uPx));
          col *= .94 + .08 * paper - .05 * gran * (1. - dot(col, vec3(.33)));
          a = smoothstep(.02, .9, a) * (.9 + .1 * paper);
          gl_FragColor = vec4(col * a, a);
          return;
        }

        /* PIXEL CRT : gros pixels vus sur un téléviseur cathodique. Chaque ligne de l'image est un faisceau
           (plus épais quand c'est clair), les pixels bavent un peu à l'horizontale, et la grille de phosphores
           rouge-vert-bleu se devine. Pas de trame de points : couleurs simplement réduites. */
        vec2 lr = uRes / uPx;                       // résolution basse (celle de la texture)
        vec2 p = uv * lr;
        vec2 cell = floor(p);
        vec2 f = fract(vUv * lr);                  // le faisceau reste droit à l'écran (pas de moiré avec la courbure)
        vec4 acc = vec4(0.); float aRow = 0.;
        for (int j = -1; j <= 1; j++) {
          vec4 row = vec4(0.); float wsum = 0.;
          for (int i = -1; i <= 1; i++) {
            float dxp = float(i) + .5 - f.x;
            float w = exp(-dxp*dxp / .32);
            row += px((cell + vec2(float(i), float(j)) + .5) / lr) * w; wsum += w;
          }
          row /= wsum;
          float L = max(max(row.r, row.g), row.b);
          float dyp = float(j) + .5 - f.y;
          float sg = mix(.26, .42, L);              // le faisceau s'épaissit sur les zones claires
          float beam = exp(-dyp*dyp / (2.*sg*sg)) / (sg * 2.2);
          acc += row * beam;
          if (j == 0) aRow = row.a;
        }
        vec3 col = acc.rgb;
        col = floor(col * 14. + .5) / 14.;           // palette réduite, sans tramage
        float m = mod(gl_FragCoord.x, 3.);
        vec3 mask = m < 1. ? vec3(1., .72, .72) : m < 2. ? vec3(.72, 1., .72) : vec3(.72, .72, 1.);
        mask = mix(mask, vec3(1.), .25);
        col *= mask * 1.18;
        vec3 glow = (px(uv + vec2(2., 0.) / lr) + px(uv - vec2(2., 0.) / lr) + px(uv + vec2(0., 2.) / lr) + px(uv - vec2(0., 2.) / lr)).rgb * .25;
        col += glow * .1;
        col = mix(col, vec3(dot(col, vec3(.3, .59, .11))), uNight);
        float a = clamp(aRow, 0., 1.);
        gl_FragColor = vec4(min(col, vec3(a * 1.15)), a);
      }`
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const qScene = new THREE.Scene(); qScene.add(quad);

  let rt = null, rw = 0, rh = 0;
  let style = 1;
  function target(w, h, pixel) {
    if (rt && rw === w && rh === h) return rt;
    rt?.dispose(); rt?.depthTexture?.dispose();
    rw = w; rh = h;
    rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: pixel ? THREE.NearestFilter : THREE.LinearFilter, magFilter: pixel ? THREE.NearestFilter : THREE.LinearFilter,
      depthBuffer: true, samples: pixel || small ? 0 : 4
    });
    rt.depthTexture = new THREE.DepthTexture(w, h);
    return rt;
  }
  const size = new THREE.Vector2();

  return {
    get style() { return style; },
    size(v) { return v.set(rw || 2, rh || 2); },
    set style(s) { style = s; rw = 0; },
    render(scene, camera, night) {
      renderer.getDrawingBufferSize(size);
      const pixel = style === 3;
      const k = pixel ? Math.max(3, Math.round(4 * renderer.getPixelRatio())) : 1;  // un « pixel » = 4 points d'écran
      const w = Math.max(2, Math.round(size.x / k)), h = Math.max(2, Math.round(size.y / k));
      const t = target(w, h, pixel);
      uniforms.tColor.value = t.texture; uniforms.tDepth.value = t.depthTexture;
      uniforms.uRes.value.set(pixel ? w * k : w, pixel ? h * k : h);
      uniforms.uPx.value = pixel ? k : renderer.getPixelRatio();
      uniforms.uStyle.value = style; uniforms.uNight.value = night;
      uniforms.uNear.value = camera.near; uniforms.uFar.value = camera.far;
      // 1. les décors, dans la texture
      camera.layers.set(0);
      renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(true, true, true);
      renderer.render(scene, camera);
      // 2. le style, à l'écran
      renderer.setRenderTarget(null); renderer.clear(true, true, true);
      renderer.render(qScene, quadCam);
      // 3. le logo et la galerie, nets par-dessus
      camera.layers.set(1);
      const ac = renderer.autoClear; renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = ac;
      camera.layers.set(0);
    }
  };
}
