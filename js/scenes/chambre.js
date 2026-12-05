/* Décor 2 : ma chambre, vue comme une maquette. Le bureau avec l'écran de montage, la caméra sur trépied,
   l'étagère de cassettes, la plante, la fenêtre, et l'arbre à chat avec le chat qui remue la queue. */
import * as THREE from 'three';

const FLOOR = -300;
/* La fenêtre (centre de l'ouverture) et le centre de la visionneuse de l'écran de montage, repère de la chambre */
export const WINDOW = { x: -260, y: 260, z: -510 };
export const SCREEN = { x: 250, y: 124, z: -419 };

export function buildChambre(night, logoImg) {
  const g = new THREE.Group();
  const mats = [];
  const M = (aube, nuit, basic) => {
    const m = basic ? new THREE.MeshBasicMaterial({ color: aube }) : new THREE.MeshLambertMaterial({ color: aube });
    mats.push({ m, a: new THREE.Color(aube), n: new THREE.Color(nuit) });
    return m;
  };
  const add = (geo, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 20) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);

  /* Lumières (seulement pour ce décor) */
  const hemi = new THREE.HemisphereLight('#ffffff', '#b9a8e8', 1.6);
  const sun = new THREE.DirectionalLight('#fff4e6', 1.6); sun.position.set(-400, 900, 700);
  g.add(hemi, sun, sun.target);

  /* La pièce, fermée : on y entre par la fenêtre */
  const wallA = M('#d3c9f3', '#151515'), wallB = M('#c3b6ef', '#101010'), floorM = M('#efe3d8', '#1c1c1c'), ceilM = M('#e4ddf6', '#0c0c0c');
  box(1400, 20, 1000, floorM, 0, FLOOR - 10, 0);
  box(1440, 20, 1040, ceilM, 0, FLOOR + 930, 0);
  // mur du fond percé d'une fenêtre (ouverture 360 × 300 centrée sur WINDOW)
  const wx0 = WINDOW.x - 180, wx1 = WINDOW.x + 180, wy0 = WINDOW.y - 150, wy1 = WINDOW.y + 150, top = FLOOR + 920;
  box(wx0 + 720, 920, 20, wallA, (-720 + wx0) / 2, FLOOR + 460, -510);
  box(720 - wx1, 920, 20, wallA, (720 + wx1) / 2, FLOOR + 460, -510);
  box(360, wy0 - FLOOR, 20, wallA, WINDOW.x, (FLOOR + wy0) / 2, -510);
  box(360, top - wy1, 20, wallA, WINDOW.x, (wy1 + top) / 2, -510);
  box(20, 920, 1040, wallB, -710, FLOOR + 460, 0);
  box(20, 920, 1040, wallB, 710, FLOOR + 460, 0);
  box(1440, 920, 20, wallA, 0, FLOOR + 460, 510);
  box(1400, 14, 6, M('#ffffff', '#2a2a2a'), 0, FLOOR + 7, -497);
  cyl(330, 330, 4, M('#f4c9d8', '#232323'), 40, FLOOR + 2, 140, g, 48);

  /* Fenêtre : cadre et rebord ; derrière, le vrai lac */
  const frame = M('#ffffff', '#3a3a3a');
  box(380, 14, 30, frame, WINDOW.x, wy1 + 7, -500); box(380, 14, 30, frame, WINDOW.x, wy0 - 7, -500);
  box(14, 314, 30, frame, wx0 - 7, WINDOW.y, -500); box(14, 314, 30, frame, wx1 + 7, WINDOW.y, -500);
  box(400, 18, 50, frame, WINDOW.x, wy0 - 14, -480);
  // voilage léger sur les côtés
  const curtain = M('#f7f0fb', '#262626');
  [-1, 1].forEach(sd => { const c = box(70, 360, 6, curtain, WINDOW.x + sd * 225, WINDOW.y + 20, -488); c.scale.z = 1; });

  /* Affiche du logo au mur */
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 340;
  const pg = pc.getContext('2d');
  const drawPoster = nv => {
    pg.fillStyle = nv ? '#ededed' : '#212b45'; pg.fillRect(0, 0, 256, 340);
    pg.globalCompositeOperation = 'destination-out'; pg.drawImage(logoImg, 68, 70, 120, 145); pg.globalCompositeOperation = 'source-over';
    pg.fillStyle = nv ? '#ededed' : '#212b45'; pg.font = '500 15px monospace'; pg.textAlign = 'center';
    pg.fillStyle = nv ? '#111' : '#e9e4f0'; pg.fillText('DYLAN BOULAIRE', 128, 280); pg.fillText('HOME VIDEO', 128, 302);
  };
  drawPoster(0);
  const posterTex = new THREE.CanvasTexture(pc); posterTex.colorSpace = THREE.SRGBColorSpace;
  const posterBg = add(new THREE.PlaneGeometry(200, 266), M('#e9e4f0', '#111111', true), 330, FLOOR + 600, -499);
  add(new THREE.PlaneGeometry(200, 266), new THREE.MeshBasicMaterial({ map: posterTex, transparent: true }), 330, FLOOR + 600, -498);
  posterBg.renderOrder = -1;

  /* Bureau, écran de montage, clavier, tour */
  const desk = M('#fbf7fd', '#2b2b2b'), dark = M('#262b45', '#3a3a3a');
  box(560, 22, 250, desk, 250, FLOOR + 230, -360);
  [[-260, -110], [260, -110], [-260, 110], [260, 110]].forEach(([x, z]) => box(16, 230, 16, desk, 250 + x * 0.95, FLOOR + 115, -360 + z * 0.9));
  box(22, 80, 22, dark, 250, FLOOR + 280, -420);
  box(80, 8, 60, dark, 250, FLOOR + 245, -420);
  box(320, 190, 14, dark, 250, FLOOR + 390, -428);
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 300;
  const sg = sc.getContext('2d');
  const cols = ['#e0505f', '#a99bff', '#e2bd62', '#62c2d4', '#86c48f', '#f08a6c'];
  const clips = [];
  for (let tr = 0; tr < 4; tr++) { let x = 20; while (x < 500) { const w = 30 + Math.random() * 90; clips.push([x, 190 + tr * 26, Math.min(w, 500 - x), cols[(tr * 3 + Math.floor(x)) % cols.length]]); x += w + 6; } }
  /* La visionneuse montre le court vu du dessus : c'est par là qu'on y plonge */
  const drawScreen = nv => {
    sg.fillStyle = nv ? '#0a0a0a' : '#14172a'; sg.fillRect(0, 0, 512, 300);
    const vx = 96, vy = 12, vw = 320, vh = 160;
    if (nv) { sg.fillStyle = '#000'; sg.fillRect(vx, vy, vw, vh); }
    else {
      const grd = sg.createLinearGradient(0, vy, 0, vy + vh); grd.addColorStop(0, '#9fc4ef'); grd.addColorStop(0.48, '#c9bdf1'); grd.addColorStop(0.85, '#f4e2ee'); grd.addColorStop(1, '#ebe6f5');
      sg.fillStyle = grd; sg.fillRect(vx, vy, vw, vh);
    }
    const ch = 107, cw = ch * 658 / 1426, cx = vx + vw / 2, cy = vy + vh / 2, sw = cw * 494 / 658, sv = ch * 768 / 1426;
    sg.fillStyle = nv ? 'rgba(255,255,255,.06)' : 'rgba(107,128,219,.32)'; sg.fillRect(cx - cw / 2, cy - ch / 2, cw, ch);
    sg.strokeStyle = nv ? '#ededed' : '#ffffff'; sg.lineWidth = 1.2;
    sg.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch); sg.strokeRect(cx - sw / 2, cy - ch / 2, sw, ch);
    sg.beginPath(); sg.moveTo(cx - sw / 2, cy - sv / 2); sg.lineTo(cx + sw / 2, cy - sv / 2); sg.moveTo(cx - sw / 2, cy + sv / 2); sg.lineTo(cx + sw / 2, cy + sv / 2);
    sg.moveTo(cx, cy - sv / 2); sg.lineTo(cx, cy + sv / 2); sg.stroke();
    sg.strokeStyle = nv ? '#ededed' : '#212b45'; sg.lineWidth = 1.6; sg.beginPath(); sg.moveTo(cx - cw * 0.6, cy); sg.lineTo(cx + cw * 0.6, cy); sg.stroke();
    sg.fillStyle = nv ? '#111' : '#1d2138'; sg.fillRect(0, 176, 512, 124);
    clips.forEach(([x, y, w, c]) => { sg.fillStyle = nv ? '#8a8a8a' : c; sg.globalAlpha = 0.85; sg.fillRect(x, y, w, 18); });
    sg.globalAlpha = 1;
  };
  drawScreen(0);
  const screenTex = new THREE.CanvasTexture(sc); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 4;
  add(new THREE.PlaneGeometry(300, 176), new THREE.MeshBasicMaterial({ map: screenTex }), 250, FLOOR + 390, -420);
  const playhead = add(new THREE.PlaneGeometry(2, 66), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 250, FLOOR + 335, -419);
  box(170, 8, 56, M('#e4dcf3', '#444444'), 240, FLOOR + 245, -300);
  box(34, 8, 50, M('#e4dcf3', '#444444'), 360, FLOOR + 245, -300);
  box(90, 210, 200, dark, 470, FLOOR + 105, -360);
  add(new THREE.PlaneGeometry(4, 160), M('#a99bff', '#ffffff', true), 424, FLOOR + 110, -259);

  /* Lampe de bureau */
  const lampM = M('#e2bd62', '#bdbdbd');
  cyl(30, 34, 8, lampM, 70, FLOOR + 245, -410);
  const arm = cyl(4, 4, 150, lampM, 80, FLOOR + 315, -410); arm.rotation.z = -0.3;
  const shade = cyl(18, 42, 50, lampM, 115, FLOOR + 385, -410); shade.rotation.z = 0.9;
  add(new THREE.SphereGeometry(12, 12, 8), M('#fff3c4', '#ffffff', true), 128, FLOOR + 372, -410);

  /* Caméra sur trépied */
  const camM = M('#1d2033', '#4a4a4a'), legM = M('#3b3f5c', '#5a5a5a');
  const head = new THREE.Vector3(560, FLOOR + 330, 230);
  [0, 2.1, 4.2].forEach(a => {
    const foot = new THREE.Vector3(head.x + Math.cos(a) * 110, FLOOR, head.z + Math.sin(a) * 110);
    const len = head.distanceTo(foot);
    const leg = cyl(4, 5, len, legM, (head.x + foot.x) / 2, (head.y + foot.y) / 2, (head.z + foot.z) / 2);
    leg.lookAt(head); leg.rotateX(Math.PI / 2);
  });
  const camBody = new THREE.Group(); camBody.position.copy(head).add(new THREE.Vector3(0, 40, 0)); camBody.rotation.y = 0.9; g.add(camBody);
  box(120, 74, 62, camM, 0, 0, 0, camBody);
  const lens = cyl(26, 30, 70, camM, 0, 0, 60, camBody); lens.rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(20, 20), M('#7b6cf6', '#9a9a9a', true), 0, 0, 96, camBody);
  box(40, 26, 20, camM, -30, 48, -10, camBody);
  const rec = add(new THREE.SphereGeometry(5, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b5c' }), 45, 30, 32, camBody);

  /* Étagères de cassettes, sur le mur de gauche (c'est devant elles qu'on choisit un projet) */
  const shelfM = M('#fbf7fd', '#2b2b2b');
  const tc = ['#e0505f', '#a99bff', '#e2bd62', '#62c2d4', '#86c48f', '#f08a6c'];
  [FLOOR + 430, FLOOR + 600].forEach((sy, r) => {
    box(44, 10, 440, shelfM, -680, sy, 200);
    for (let i = 0; i < 13; i++) {
      if (r === 1 && (i === 4 || i === 9)) continue;
      const t = box(30, 84 - (i % 3) * 4, 17, M(tc[(i + r * 2) % 6], ['#cfcfcf', '#8a8a8a', '#5a5a5a'][i % 3]), -672, sy + 47 - (i % 3) * 2, 18 + i * 29);
      t.rotation.x = r === 1 && i === 12 ? 0.3 : 0;
    }
  });

  /* Plante */
  cyl(42, 32, 80, M('#f08a6c', '#3c3c3c'), -590, FLOOR + 40, 360);
  const leafM = M('#5d9a6a', '#7a7a7a');
  for (let i = 0; i < 7; i++) {
    const l = add(new THREE.SphereGeometry(40, 10, 8), leafM, -590 + Math.cos(i) * 30, FLOOR + 120 + i * 18, 360 + Math.sin(i) * 30);
    l.scale.set(0.45, 1.4, 0.2); l.rotation.set(Math.sin(i * 2) * 0.6, i, Math.cos(i * 3) * 0.7);
  }

  /* Arbre à chat */
  const sisal = M('#e6d3b3', '#454545'), plat = M('#b9a8ee', '#2e2e2e');
  box(260, 24, 210, plat, -550, FLOOR + 12, -250);
  cyl(22, 22, 260, sisal, -610, FLOOR + 154, -250);
  cyl(22, 22, 460, sisal, -490, FLOOR + 254, -250);
  cyl(95, 95, 16, plat, -610, FLOOR + 290, -250, g, 32);
  cyl(105, 105, 16, plat, -490, FLOOR + 490, -250, g, 32);
  const bed = add(new THREE.TorusGeometry(70, 18, 10, 28), plat, -490, FLOOR + 512, -250); bed.rotation.x = Math.PI / 2;

  /* Le chat */
  const catM = M('#3b3f5c', '#d6d6d6'), eyeM = M('#e2bd62', '#111111', true), noseM = M('#f4a3b8', '#888888', true);
  const cat = new THREE.Group(); cat.position.set(-490, FLOOR + 505, -235); cat.rotation.y = 0.5; g.add(cat);
  const body = add(new THREE.SphereGeometry(50, 20, 14), catM, 0, 48, 0, cat); body.scale.set(1, 1.15, 0.95);
  const headG = new THREE.Group(); headG.position.set(0, 118, 22); cat.add(headG);
  add(new THREE.SphereGeometry(34, 20, 14), catM, 0, 0, 0, headG).scale.set(1.1, 0.95, 1);
  [-1, 1].forEach(s => {
    const ear = add(new THREE.ConeGeometry(12, 26, 4), catM, s * 20, 30, -2, headG); ear.rotation.z = -s * 0.35;
    add(new THREE.SphereGeometry(5.5, 8, 6), eyeM, s * 13, 6, 30, headG).scale.set(1, 1.3, 0.5);
  });
  add(new THREE.SphereGeometry(3.5, 6, 4), noseM, 0, -4, 35, headG);
  [-1, 1].forEach(s => add(new THREE.SphereGeometry(13, 10, 8), catM, s * 22, 8, 40, cat).scale.set(1, 0.6, 1.4));
  const tail = [];
  let parent = new THREE.Group(); parent.position.set(0, 18, -42); cat.add(parent);
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Group(); seg.position.set(0, i ? 13 : 0, i ? 0 : 0); parent.add(seg);
    add(new THREE.SphereGeometry(8 - i * 0.35, 8, 6), catM, 0, 0, 0, seg);
    tail.push(seg); parent = seg;
  }
  tail[0].rotation.x = -1.2;

  let lastN = -1, blink = 0;
  function update(t, nv) {
    if (Math.abs(nv - lastN) > 0.002) {
      lastN = nv;
      mats.forEach(({ m, a, n }) => m.color.copy(a).lerp(n, nv));
      hemi.groundColor.set(nv > 0.5 ? '#222222' : '#b9a8e8');
      hemi.intensity = nv > 0.5 ? 1.1 : 1.6;
      if (Math.abs(nv - 0.5) > 0.49) { drawPoster(nv > 0.5 ? 1 : 0); posterTex.needsUpdate = true; drawScreen(nv > 0.5 ? 1 : 0); screenTex.needsUpdate = true; }
    }
    tail.forEach((s, i) => { if (i) s.rotation.z = Math.sin(t * 2 - i * 0.5) * 0.18; s.rotation.x = i ? 0.12 : -1.2; });
    headG.rotation.y = Math.sin(t * 0.4) * 0.35;
    headG.rotation.z = Math.sin(t * 0.27) * 0.08;
    blink = (t % 4.5) < 0.12 ? 0.1 : 1;
    headG.children.forEach(c => { if (c.material === eyeM) c.scale.y = 1.3 * blink; });
    playhead.position.x = 250 - 140 + ((t * 30) % 280);
    rec.visible = Math.floor(t * 1.5) % 2 === 0;
  }
  return { group: g, update };
}
