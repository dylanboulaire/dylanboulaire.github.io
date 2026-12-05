/* Portfolio de Dylan Boulaire : défilement doux, interface du moniteur, cassettes, profil, galerie, fiches projet, curseur, easter egg.
   Tout le contenu vient de content/site.json et content/projets.json (modifiables depuis Pages CMS). */

import Lenis from './vendor/lenis.mjs';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const COLORS = { 'Alternance': '#f08a6c', 'Vidéo': '#e0505f', 'Motion': '#a99bff', 'Graphisme': '#e2bd62', 'Communication': '#62c2d4', 'Photo': '#86c48f' };
const BASE_TITLE = document.title;

let projets = [], view = [], filtre = 'Tout', site = {};
let mx = innerWidth / 2, my = innerHeight / 2, pmx = mx, pmy = my;
addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });

/* Défilement doux (molette et pavé tactile) ; natif au doigt et si « réduire les animations » */
const lenis = reduce ? null : new Lenis({ lerp: 0.1, wheelMultiplier: 0.9, smoothWheel: true });
function scrollToY(top, smooth = true) {
  if (lenis) lenis.scrollTo(top, smooth ? { duration: 1.1 } : { immediate: true, force: true });
  else scrollTo({ top, behavior: 'auto' });
}

/* ---------------- Ambiance Aube / Nuit ---------------- */
function setMode(m) {
  root.dataset.mode = m;
  const b = $('#modeBtn');
  b.textContent = m === 'nuit' ? 'Nuit [on]' : 'Nuit [off]';
  b.setAttribute('aria-pressed', m === 'nuit');
  $('meta[name=theme-color]').content = m === 'nuit' ? '#000000' : '#ebe6f5';
  try { localStorage.setItem('mode', m); } catch (e) {}
  document.dispatchEvent(new CustomEvent('ambiance', { detail: m }));
}
setMode(root.dataset.mode === 'nuit' ? 'nuit' : 'aube');
$('#modeBtn').onclick = () => setMode(root.dataset.mode === 'nuit' ? 'aube' : 'nuit');

/* ---------------- Interface du moniteur ---------------- */
const t0 = performance.now();
setInterval(() => {
  const f = Math.floor((performance.now() - t0) / 40);
  $('#tc').textContent = `${p2(Math.floor(f / 90000))}:${p2(Math.floor(f / 1500) % 60)}:${p2(Math.floor(f / 25) % 60)}:${p2(f % 25)}`;
}, 40);
const clockFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
const tick = () => { $('#clock').textContent = 'Bordeaux ' + clockFmt.format(new Date()); };
tick(); setInterval(tick, 15000);

const bars = $('#bars');
bars.innerHTML = '<i></i>'.repeat(24);
const barEls = [...bars.children];
function updateBars() {
  const p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const on = Math.round(p * barEls.length);
  barEls.forEach((b, i) => b.classList.toggle('on', i < on));
}

const sections = $$('main [data-ch]');
const chObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const i = sections.indexOf(e.target);
    $('#channel').textContent = `CH ${p2(i + 1)} · ${e.target.dataset.ch}`;
    $$('.hud-nav a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id));
  });
}, { rootMargin: '-45% 0px -45% 0px' });
sections.forEach(s => chObs.observe(s));

/* Défilement doux vers les sections */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href').slice(1);
  const target = id === 'top' ? document.body : document.getElementById(id);
  if (!target || target.closest('.sheet')) return;
  if (projets.some(p => p.slug === id)) return; // fiche projet : géré par le hash
  e.preventDefault();
  if ($('#sheet').classList.contains('open')) closeProject(true);
  scrollToY(id === 'top' ? 0 : target.getBoundingClientRect().top + scrollY);
});

/* ---------------- Données ---------------- */
Promise.all([
  fetch('content/site.json').then(r => r.json()),
  fetch('content/projets.json').then(r => r.json())
]).then(([s, data]) => {
  site = s;
  $('#role').textContent = s.metier;
  $('#ville').textContent = s.ville;
  $('#accroche').textContent = s.accroche;
  buildBio(s.bio);
  $('#dispo').textContent = s.disponibilite;
  $('#mail').textContent = s.email; $('#mail').href = 'mailto:' + s.email; $('#hudMail').href = 'mailto:' + s.email;
  $('#li').href = s.linkedin; $('#cv').href = encodeURI(s.cv);
  $('#gear').innerHTML = (s.materiel || []).map(g => `<li>${esc(g.nom)}<span>${esc(g.detail)}</span></li>`).join('');
  $('#parcours').innerHTML = (s.parcours || []).map(g => `<li>${esc(g.nom)}<span>${esc(g.detail)}</span></li>`).join('');
  $('#soft').innerHTML = (s.logiciels || []).map(x => `<li>${esc(x)}<span>●</span></li>`).join('');
  $('#hudMail').textContent = 'Email';
  $('#liens').innerHTML = `<li><a href="mailto:${esc(s.email)}">Email</a><span>↗</span></li><li><a href="${esc(s.linkedin)}" target="_blank" rel="noopener">LinkedIn</a><span>↗</span></li><li><a href="${esc(encodeURI(s.cv))}" download>CV (PDF)</a><span>↓</span></li>`;
  projets = data.projets || [];
  const cats = ['Tout', ...new Set(projets.map(p => p.categorie).filter(Boolean))];
  $('#filters').innerHTML = cats.map(c => `<button aria-pressed="${c === 'Tout'}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  $('#filters').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    filtre = b.dataset.c;
    $$('#filters button').forEach(x => x.setAttribute('aria-pressed', x === b));
    render(true);
  };
  render(false);
  buildGallery();
  setupLenses();
  openFromHash(true);
}).catch(err => {
  console.error(err);
  $('#tiDesc').textContent = 'Les projets n’ont pas pu être chargés. Ouvre le site via un serveur (GitHub Pages ou « npx serve ») plutôt qu’en double-cliquant sur le fichier.';
});

/* ---------------- Cassettes VHS sur un arc ---------------- */
const tapesSec = $('#projets'), arc = $('#arc');
let tapes = [], pos = 0, target = 0;

function render(fromFilter) {
  view = projets.filter(p => filtre === 'Tout' || p.categorie === filtre);
  $('#pcount').textContent = `(${p2(view.length)})`;
  tapesSec.style.setProperty('--n', Math.max(view.length - 1, 1));
  arc.innerHTML = view.map((p, i) => {
    const c = COLORS[p.categorie] || '#e9e4f0', long = (p.titre || '').length > 11 ? ' long' : '';
    return `<button class="tape" data-i="${i}" style="--c:${c}" aria-label="${esc(p.titre)}, ${esc(p.categorie)} ${esc(p.annee)}">
      <span class="tape-shell"></span>
      <span class="tape-in"><span class="tape-face">
        <span class="tape-top"><b></b><span>Home video</span><span>${esc(p.annee)}</span></span>
        <span class="tape-art"><img src="${esc(p.couverture)}" alt="" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async"></span>
        <span class="tape-title${long}">${esc(p.titre)}</span>
        <span class="tape-foot"><span class="vhs">VHS</span><span>${esc(p.categorie)}</span><span>SP</span></span>
      </span><span class="tape-glare"></span><span class="tape-dim" style="position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;border-radius:3px"></span></span>
      <span class="tape-spine">${esc(p.titre)} · DB</span>
    </button>`;
  }).join('');
  tapes = [...arc.children].map(el => ({ el, dim: el.querySelector('.tape-dim') }));
  pos = target = 0; current = -1; lastSnap = 0;
  sizeArc();
  if (fromFilter) scrollToY(tapesSec.offsetTop, false);
  layoutTapes(true);
}

let tw = 260, R = 1100, TH = 0.3;
function sizeArc() {
  const mob = innerWidth < 760;
  tw = mob ? Math.min(innerWidth * 0.5, 240, innerHeight * 0.27) : clamp(innerWidth * 0.19, 210, 310);
  if (innerHeight < 760 && !mob) tw = Math.min(tw, innerHeight * 0.36);
  R = mob ? innerWidth * 1.25 : clamp(innerWidth * 0.9, 900, 1500);
  TH = (tw * 1.12) / R;
  arc.style.setProperty('--tw', tw + 'px');
}
addEventListener('resize', () => { sizeArc(); layoutTapes(true); });

function range() { return Math.max(1, tapesSec.offsetHeight - innerHeight); }
function scrollTarget() {
  const n = view.length; if (n < 2) return 0;
  const p = clamp((scrollY - tapesSec.offsetTop) / range(), 0, 1);
  return p * (n - 1);
}
let lastSnap = 0;
function goTo(i) {
  const n = view.length; if (!n) return;
  i = clamp(i, 0, n - 1); lastSnap = i;
  const top = tapesSec.offsetTop + (n < 2 ? 0 : i / (n - 1) * range());
  scrollToY(top);
}

let current = -1;
function layoutTapes(force) {
  const n = view.length;
  tapes.forEach(({ el, dim }, i) => {
    const o = i - pos, a = Math.abs(o);
    if (a > 5.5) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return; }
    el.style.visibility = '';
    const ang = o * TH;
    const x = Math.sin(ang) * R, y = (1 - Math.cos(ang)) * R * 0.55;
    const z = -Math.min(a, 4) * 70;
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateZ(${(ang * 57.3 * 0.8).toFixed(2)}deg) rotateY(${clamp(-o * 14, -40, 40).toFixed(2)}deg) scale(${(1 - Math.min(a, 3) * 0.05).toFixed(3)})`;
    el.style.zIndex = String(100 - Math.round(a * 10));
    dim.style.opacity = (Math.min(a, 3) * (root.dataset.mode === 'nuit' ? 0.24 : 0.2)).toFixed(3);
  });
  const c = clamp(Math.round(pos), 0, n - 1);
  if (n && (c !== current || force)) {
    current = c;
    tapes.forEach(({ el }, i) => { el.classList.toggle('on', i === c); el.tabIndex = i === c ? 0 : -1; });
    const p = view[c];
    $('#tiName').textContent = `${p.titre} · ${p.client || p.categorie}`;
    $('#tiDesc').textContent = p.resume || '';
    $('#tiMeta').textContent = [p.role, p.categorie, p.annee].filter(Boolean).join(' · ');
    $('#count').textContent = `${p2(c + 1)} / ${p2(n)}`;
  }
}

/* Clic sur une cassette : la centrer, ou l'ouvrir si elle est déjà au centre */
arc.addEventListener('click', e => {
  const b = e.target.closest('.tape'); if (!b || dragged) return;
  const i = +b.dataset.i;
  if (i === current) location.hash = view[i].slug; else goTo(i);
});
/* Inclinaison et reflet sous la souris */
arc.addEventListener('pointermove', e => {
  const b = e.target.closest('.tape.on'); if (!b) return;
  const r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  b.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(1) + 'deg');
  b.style.setProperty('--rx', ((0.5 - y) * 14).toFixed(1) + 'deg');
  b.style.setProperty('--gx', (x * 100).toFixed(0) + '%');
  b.style.setProperty('--gy', (y * 100).toFixed(0) + '%');
});
$('#prev').onclick = () => goTo(current - 1);
$('#next').onclick = () => goTo(current + 1);
addEventListener('keydown', e => {
  if ($('#sheet').classList.contains('open') || e.target.matches('input,textarea')) return;
  const r = tapesSec.getBoundingClientRect();
  if (r.top > innerHeight * 0.5 || r.bottom < innerHeight * 0.5) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); goTo(current + 1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(current - 1); }
});

/* Glisser l'arc (souris ou doigt à l'horizontale) */
let drag = null, dragged = false;
$('.tapes-pin').addEventListener('pointerdown', e => {
  if (e.button || e.target.closest('.filters,.tape-nav')) return;
  drag = { x: e.clientX, s: scrollY }; dragged = false;
});
addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 6) dragged = true;
  if (!dragged) return;
  const n = view.length; if (n < 2) return;
  const perTape = range() / (n - 1);
  scrollToY(drag.s - dx / (tw * 0.9) * perTape, false);
});
addEventListener('pointerup', () => { if (drag) { drag = null; snapSoon(); setTimeout(() => { dragged = false; }, 0); } });
addEventListener('pointercancel', () => { drag = null; dragged = false; });

/* Aimantation sur la cassette la plus proche quand le défilement s'arrête */
let snapT;
function snapSoon() {
  clearTimeout(snapT);
  snapT = setTimeout(() => {
    if (drag || reduce) return;
    const n = view.length; if (n < 2) return;
    const raw = (scrollY - tapesSec.offsetTop) / range();
    if (raw <= 0.001 || raw >= 0.999) return;
    const t = raw * (n - 1), diff = t - lastSnap;
    const r = diff > 0.08 ? Math.ceil(t - 0.08) : diff < -0.08 ? Math.floor(t + 0.08) : Math.round(t);
    if (Math.abs(t - r) > 0.015) goTo(r); else lastSnap = r;
  }, 220);
}
addEventListener('scroll', () => { snapSoon(); updateBars(); }, { passive: true });

/* ---------------- Fiche projet ---------------- */
const noise = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 220;
  const g = c.getContext('2d'), d = g.createImageData(220, 220);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c.toDataURL();
})();
$('#switch').style.backgroundImage = `url(${noise})`;
function channelSwitch() {
  if (reduce) return;
  const s = $('#switch'); s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
}

function ytId(u) { const m = String(u).match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/); return m ? m[1] : ''; }
function mediaHTML(m) {
  const t = `<span class="t">${esc(m.titre)}<small>${esc(m.info)}</small></span>`;
  if (m.type === 'youtube') { const id = ytId(m.src); return `<button class="media" data-yt="${esc(id)}"><img src="https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg" alt="" loading="lazy" onerror="this.outerHTML='<span class=ph>▶</span>'"><span class="play">▶ Lire</span>${t}</button>`; }
  if (m.type === 'image') return `<button class="media" data-img="${esc(m.src)}"><img src="${esc(m.src)}" alt="${esc(m.titre)}" loading="lazy">${t}</button>`;
  if (m.type === 'video') return `<div class="media"><video src="${esc(m.src)}" controls preload="metadata"></video>${t}</div>`;
  return `<a class="media" href="${esc(encodeURI(m.src))}" target="_blank" rel="noopener"><span class="ph">[ PDF ]</span><span class="t">${esc(m.titre)}<small>${esc(m.info || 'Ouvrir le document')}</small></span></a>`;
}
const nextOf = p => projets[(projets.indexOf(p) + 1) % projets.length];
function openProject(p, instant) {
  const groups = {};
  (p.medias || []).forEach(m => (groups[m.groupe || 'Médias'] ??= []).push(m));
  const fill = () => {
    $('#sTc').textContent = `[ ${p.categorie} · ${p.annee} ]`;
    $('#sBody').innerHTML = `
      <div class="sheet-head"><div><p class="mono" style="margin:0;color:var(--soft)">Cassette ${p2(projets.indexOf(p) + 1)} / ${p2(projets.length)}</p><h2 id="sT">${esc(p.titre)}</h2></div><p class="lead">${esc(p.resume)}</p></div>
      <img class="cover" src="${esc(p.couverture)}" alt="">
      <dl class="meta mono"><div><dt>[ Rôle ]</dt><dd>${esc(p.role)}</dd></div><div><dt>[ Client ]</dt><dd>${esc(p.client)}</dd></div><div><dt>[ Année ]</dt><dd>${esc(p.annee)}</dd></div><div><dt>[ Outils ]</dt><dd>${(p.outils || []).map(esc).join(', ')}</dd></div></dl>
      ${Object.entries(groups).map(([g, ms]) => `<section class="group"><h3 class="mono">[ ${esc(g)} ]</h3><div class="grid">${ms.map(mediaHTML).join('')}</div></section>`).join('')}
      <button class="nextp" id="nextP"><small class="mono">[ Cassette suivante ]</small><span>${esc(nextOf(p).titre)}</span></button>`;
    document.title = `${p.titre} — Dylan Boulaire`;
    $('#sheet').classList.add('open'); $('#sheet').scrollTop = 0;
    document.body.style.overflow = 'hidden'; lenis?.stop();
    $('#close').focus({ preventScroll: true });
    $('#nextP').onclick = () => { location.hash = nextOf(p).slug; };
    $('#channel').textContent = `CH ${p2(projets.indexOf(p) + 10)} · ${p.titre}`;
  };
  if (instant) fill(); else { channelSwitch(); setTimeout(fill, reduce ? 0 : 140); }
}
function closeProject(quiet) {
  if (!$('#sheet').classList.contains('open')) return;
  if (!quiet) channelSwitch();
  $('#sheet').classList.remove('open');
  document.body.style.overflow = ''; lenis?.start();
  document.title = BASE_TITLE;
  $('#channel').textContent = `CH ${p2(sections.indexOf(tapesSec) + 1)} · Projets`;
}
function openFromHash(first) {
  const p = projets.find(p => p.slug === location.hash.slice(1));
  p ? openProject(p, first) : closeProject();
}
addEventListener('hashchange', () => openFromHash(false));
$('#close').onclick = () => { history.pushState('', document.title, location.pathname + location.search); closeProject(); };
$('#sBody').addEventListener('click', e => {
  const y = e.target.closest('[data-yt]');
  if (y) { y.outerHTML = `<div class="media"><iframe src="https://www.youtube-nocookie.com/embed/${esc(y.dataset.yt)}?autoplay=1&rel=0" allow="autoplay; fullscreen; encrypted-media" allowfullscreen title="Vidéo"></iframe><a class="t mono" href="https://youtu.be/${esc(y.dataset.yt)}" target="_blank" rel="noopener">[ Ouvrir sur YouTube ↗ ]</a></div>`; return; }
  const im = e.target.closest('[data-img]');
  if (im) { $('#lbImg').src = im.dataset.img; $('#lb').classList.add('open'); }
});
$('#lb').onclick = e => { if (e.target.id !== 'lbImg') $('#lb').classList.remove('open'); };

/* Bande démo en plein écran */
$('#playReel').onclick = () => { const v = $('#reelFull'); $('#reelModal').classList.add('open'); v.currentTime = 0; v.play().catch(() => {}); };
const closeReel = () => { $('#reelModal').classList.remove('open'); $('#reelFull').pause(); };
$('#reelX').onclick = closeReel;
$('#reelModal').onclick = e => { if (e.target.id === 'reelModal') closeReel(); };

addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('#reelModal').classList.contains('open')) closeReel();
  else if ($('#lb').classList.contains('open')) $('#lb').classList.remove('open');
  else if (court.on) endRally();
  else if ($('#sheet').classList.contains('open')) $('#close').click();
});

/* ---------------- Curseur, profil, galerie, court ---------------- */
if (fine) root.classList.add('fx');
const cRing = $('#cRing'), cLabel = $('#cLabel');
let rx = mx, ry = my, lx = mx, ly = my, t = 0;
const clouds = $$('.cloud');

let lastOver = null;
function updateCursor(el) {
  if (!el) return;
  let label = '', drag = false;
  if (el.closest('.tape.on')) label = '[ Lire la cassette ]';
  else if (el.closest('.tape')) label = '[ Sélectionner ]';
  else if (el.closest('.tapes-pin') && !el.closest('button,a')) label = '[ Glisser / défiler ]';
  else if (el.closest('.gal-pin') && !el.closest('button,a')) { if (document.body.dataset.ghover) label = '[ Ouvrir ]'; else drag = true; }
  else if (el.closest('.media')) label = '[ Voir ]';
  cLabel.textContent = label;
  cLabel.classList.toggle('on', !!label);
  cRing.classList.toggle('link', !label && !drag && !!el.closest('a,button'));
  cRing.classList.toggle('drag', drag);
  cRing.classList.toggle('hide', !!label && !document.body.dataset.ghover);
}
document.addEventListener('pointerover', e => { lastOver = e.target; updateCursor(lastOver); });
setInterval(() => { if (fine && lastOver) updateCursor(document.elementFromPoint(mx, my) || lastOver); }, 150);
document.addEventListener('pointerleave', () => { cRing.style.opacity = '0'; });
document.addEventListener('pointerenter', () => { cRing.style.opacity = ''; });

/* Profil : la bio remonte par-dessus le portrait et s'ouvre autour de lui */
const bioEl = $('#bio'), bioStage = $('.bio-stage'), photo = $('.bio-photo');
let bioLines = [], bioText = '';
function buildBio(text) {
  bioText = text || bioText;
  if (!bioText) return;
  bioEl.setAttribute('aria-label', bioText);
  const max = innerWidth < 600 ? 11 : innerWidth < 1100 ? 22 : 28;
  const lines = [];
  let cur = [];
  bioText.split(/\s+/).forEach(w => {
    if (cur.length && (cur.join(' ') + ' ' + w).length > max) { lines.push(cur); cur = []; }
    cur.push(w);
  });
  if (cur.length) lines.push(cur);
  bioEl.innerHTML = lines.map(ws => {
    const total = ws.join(' ').length;
    let k = 0, n = 0;
    while (k < ws.length - 1 && n + ws[k].length < total / 2) { n += ws[k].length + 1; k++; }
    k = Math.max(1, k);
    return `<span class="bl" aria-hidden="true"><span class="l">${esc(ws.slice(0, k).join(' '))}</span><span class="r">${esc(ws.slice(k).join(' '))}</span></span>`;
  }).join('');
  bioLines = [...bioEl.children].map(el => ({ el, w: el.firstChild.offsetWidth + el.lastChild.offsetWidth, g: -1 }));
}
let bioW = innerWidth;
addEventListener('resize', () => { if (Math.abs(innerWidth - bioW) > 40) { bioW = innerWidth; buildBio(); } });
document.fonts?.ready.then(() => buildBio());
function bioFrame() {
  const sr = bioStage.getBoundingClientRect();
  if (sr.bottom < 0 || sr.top > innerHeight) return;
  const pr = photo.getBoundingClientRect(), pc = pr.top + pr.height / 2;
  photo.style.setProperty('--z', (1.18 - clamp((innerHeight - sr.top) / (sr.height + innerHeight), 0, 1) * 0.2).toFixed(3));
  for (const L of bioLines) {
    const r = L.el.getBoundingClientRect(), cy = r.top + r.height / 2;
    const f = clamp(1 - (Math.abs(cy - pc) - pr.height / 2) / (r.height * 2.2), 0, 1);
    const want = Math.min(pr.width + (innerWidth < 600 ? 22 : 48), innerWidth - 2 * Math.max(L.el.firstChild.offsetWidth, L.el.lastChild.offsetWidth) - 24) * (f * f * (3 - 2 * f));
    const g = Math.max(0, want);
    if (Math.abs(g - L.g) > 0.3) { L.g = g; L.el.style.columnGap = `calc(.26em + ${g.toFixed(1)}px)`; }
  }
}

/* Galerie : légende au survol, ouverture d'un projet, grille de secours sans WebGL */
function buildGallery() {
  const pics = [];
  projets.forEach(p => [p.couverture, ...(p.medias || []).filter(m => m.type === 'image').map(m => m.src)].filter(Boolean).forEach(src => pics.push({ src, p })));
  $('#gCount').textContent = `(${p2(pics.length)} images)`;
  $('#galGrid').innerHTML = pics.map(({ src, p }) => `<li><a href="#${esc(p.slug)}"><img src="${esc(src)}" alt="${esc(p.titre)}" loading="lazy" decoding="async"></a></li>`).join('');
}
document.addEventListener('gallery-hover', e => {
  const p = e.detail;
  $('#gCap').classList.toggle('on', !!p);
  if (p) { $('#gCapK').textContent = `[ ${p.categorie} · ${p.annee} ]`; $('#gCapT').textContent = p.titre; }
  if (lastOver) updateCursor(lastOver);
});
document.addEventListener('open-project', e => { location.hash = e.detail; });

/* Le court : les légendes apparaissent à chaque changement de point de vue */
const jeu = $('#jeu'), caps = $$('.cap'), jeuScore = $('#jeuScore');
let lastBeat = -1;
function jeuFrame() {
  const L = Math.max(1, jeu.offsetHeight - innerHeight), raw = (scrollY - jeu.offsetTop) / L;
  if (raw < -1.2 || raw > 1.4) return;
  caps.forEach((c, i) => { const o = clamp(1 - Math.abs(raw - i * 0.5 - (i === 0 ? 0.04 : 0)) / 0.2, 0, 1); c.style.setProperty('--o', o.toFixed(3)); });
  const beat = clamp(Math.round(raw * 2), 0, 2);
  if (beat !== lastBeat) { lastBeat = beat; jeuScore.textContent = `Jeu ${p2(beat + 1)} / 03 · ${['15 – 0', '30 – 0', '40 – 0'][beat]}`; }
}

/* Loupe liquide : sous la souris, les lettres des grands titres gonflent, s'écartent et se dédoublent en couleurs */
const LR = 200, lenses = [];
function splitLetters(el) {
  const text = el.textContent;
  el.setAttribute('aria-label', text.replace(/\s+/g, ' ').trim());
  const walk = n => [...n.childNodes].forEach(c => {
    if (c.nodeType === 3) {
      const frag = document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
        const word = document.createElement('span'); word.className = 'lw'; word.setAttribute('aria-hidden', 'true');
        [...w].forEach(ch => { const s = document.createElement('span'); s.className = 'lc'; s.textContent = ch; word.appendChild(s); });
        frag.appendChild(word);
      });
      c.replaceWith(frag);
    } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
  });
  walk(el);
  const L = { el, letters: [...el.querySelectorAll('.lc')].map(s => ({ s, x: 0, y: 0, k: 0, cx: 0, cy: 0 })), active: false };
  measure(L); lenses.push(L);
}
function measure(L) {
  const r = L.el.getBoundingClientRect();
  L.letters.forEach(o => { const q = o.s.getBoundingClientRect(); o.cx = q.left - r.left + q.width / 2 - o.x; o.cy = q.top - r.top + q.height / 2 - o.y; });
}
function setupLenses() {
  if (!fine || reduce) return;
  $$('.fx-lens').forEach(splitLetters);
  document.fonts && document.fonts.ready.then(() => lenses.forEach(measure));
}
addEventListener('resize', () => lenses.forEach(L => { L.letters.forEach(o => { o.s.style.transform = ''; o.s.style.textShadow = ''; o.x = o.y = o.k = 0; }); measure(L); }));
function lensFrame(vx, vy) {
  if (document.body.classList.contains('racket')) return;
  const sp = Math.min(Math.hypot(vx, vy), 40);
  for (const L of lenses) {
    const r = L.el.getBoundingClientRect();
    const near = mx > r.left - LR && mx < r.right + LR && my > r.top - LR && my < r.bottom + LR;
    if (!near && !L.active) continue;
    let moving = false;
    for (const o of L.letters) {
      const dx = r.left + o.cx - mx, dy = r.top + o.cy - my, d = Math.hypot(dx, dy);
      const f = near && d < LR ? (1 - d / LR) ** 2 : 0;
      const tx = f ? dx / (d || 1) * f * 24 - vx * f * 0.7 : 0, ty = f ? dy / (d || 1) * f * 20 - vy * f * 0.7 : 0, tk = f * 0.38;
      o.x += (tx - o.x) * 0.16; o.y += (ty - o.y) * 0.16; o.k += (tk - o.k) * 0.16;
      if (Math.abs(o.x) + Math.abs(o.y) + o.k > 0.01) {
        moving = true;
        const s = (1.5 + sp * 0.18) * (o.k / 0.38);
        o.s.style.transform = `translate(${o.x.toFixed(2)}px,${o.y.toFixed(2)}px) scale(${(1 + o.k).toFixed(3)}) skewX(${(-vx * f * 0.5).toFixed(2)}deg)`;
        o.s.style.textShadow = s > 0.3 ? `${(-s).toFixed(1)}px 0 rgba(255,40,110,.55),${s.toFixed(1)}px 0 rgba(40,200,255,.55)` : '';
      } else if (o.s.style.transform) { o.s.style.transform = ''; o.s.style.textShadow = ''; o.x = o.y = o.k = 0; }
    }
    L.active = moving;
  }
}

function frame() {
  t += 0.004;
  const vx = mx - pmx, vy = my - pmy; pmx = mx; pmy = my;
  rx += (mx - rx) * 0.22; ry += (my - ry) * 0.22; lx += (mx - lx) * 0.06; ly += (my - ly) * 0.06;
  const nx = lx / innerWidth - 0.5, ny = ly / innerHeight - 0.5;
  if (fine) {
    cRing.style.transform = `translate(${rx}px,${ry}px)`;
    cLabel.style.transform = `translate(${mx + 14}px,${my + 12}px)`;
    lensFrame(vx, vy);
  }
  if (!reduce) {
    clouds.forEach((c, i) => { const k = (i + 1) * 12; c.style.transform = `translate(${(-nx * k + Math.sin(t + i * 2) * 22).toFixed(1)}px,${(-ny * k + Math.cos(t * 0.8 + i) * 16 - scrollY * 0.04 * (i + 1)).toFixed(1)}px) rotate(${(Math.sin(t * 0.5 + i) * 6).toFixed(2)}deg)`; });
  }
  /* Cassettes (seulement quand elles sont à l'écran) */
  const tr = tapesSec.getBoundingClientRect();
  if (tapes.length && tr.top < innerHeight && tr.bottom > 0) {
    target = scrollTarget();
    pos += (target - pos) * (reduce ? 1 : 0.14);
    layoutTapes(false);
  }
  jeuFrame();
  bioFrame();
}
function loop(time) {
  lenis?.raf(time);
  frame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
updateBars();

/* ---------------- Easter egg tennis : « ace » au clavier, ou 3 touches rapides sur le logo ---------------- */
const cv = $('#court'), cx = cv.getContext('2d'), court = { on: false };
const SC = ['0', '15', '30', '40'];
let ball, pts, last = { x: 0, y: 0, t: 0 }, vel = { x: 0, y: 0 }, typed = '';
addEventListener('keydown', e => { if (e.target.matches('input,textarea')) return; typed = (typed + e.key.toLowerCase()).slice(-3); if (typed === 'ace') startRally(); });
document.addEventListener('logo-triple', startRally);
{ let taps = 0, tapT = 0; $('.lens').addEventListener('click', () => { const n = performance.now(); taps = n - tapT < 900 ? taps + 1 : 1; tapT = n; if (taps >= 3) { taps = 0; startRally(); } }); }
addEventListener('pointermove', e => { const n = performance.now(), dt = Math.max(n - last.t, 8); vel = { x: (e.clientX - last.x) / dt * 16, y: (e.clientY - last.y) / dt * 16 }; last = { x: e.clientX, y: e.clientY, t: n }; });
addEventListener('pointerdown', e => { if (court.on && Math.hypot(e.clientX - ball.x, e.clientY - ball.y) < 70) hit(0, -14 - Math.random() * 4); });
function startRally() {
  if (court.on) return;
  court.on = true; pts = 0;
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; cx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  ball = { x: innerWidth / 2, y: innerHeight * 0.6, vx: (Math.random() - 0.5) * 6, vy: -12, r: 16 };
  cv.classList.add('on'); document.body.classList.add('racket');
  showScore('Service ! Renvoie la balle avec la souris · Échap pour quitter');
  rally();
}
function showScore(s) { $('#score').textContent = s; $('#score').classList.add('on'); }
function hit(vx, vy) {
  ball.vx = vx + (Math.random() - 0.5) * 4; ball.vy = Math.min(vy, -11); pts++;
  if (pts >= 4) { showScore('Jeu, set et match. Merci pour l’échange !'); setTimeout(endRally, 2200); } else showScore(`${SC[pts]} – 0`);
}
function endRally() { court.on = false; cv.classList.remove('on'); document.body.classList.remove('racket'); setTimeout(() => $('#score').classList.remove('on'), 1200); }
function drawRacket() {
  const ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#212b45';
  cx.save(); cx.translate(mx, my); cx.rotate(clamp(vel.x * 0.03, -0.6, 0.6) - 0.35); cx.strokeStyle = ink; cx.fillStyle = ink;
  cx.lineWidth = 1; cx.globalAlpha = 0.55;
  for (let i = -3; i <= 3; i++) { cx.beginPath(); cx.moveTo(i * 5, -25); cx.lineTo(i * 5, 25); cx.stroke(); cx.beginPath(); cx.moveTo(-18, i * 6.5); cx.lineTo(18, i * 6.5); cx.stroke(); }
  cx.globalAlpha = 1; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(0, 0, 20, 28, 0, 0, 7); cx.stroke();
  cx.beginPath(); cx.moveTo(-6, 26); cx.lineTo(0, 40); cx.lineTo(6, 26); cx.stroke(); cx.fillRect(-3.5, 40, 7, 34); cx.restore();
}
function rally() {
  if (!court.on) return;
  const W = innerWidth, H = innerHeight;
  ball.vy += 0.38; ball.x += ball.vx; ball.y += ball.vy;
  if (ball.x < ball.r || ball.x > W - ball.r) { ball.vx *= -0.9; ball.x = clamp(ball.x, ball.r, W - ball.r); }
  if (ball.y < ball.r) ball.vy = Math.abs(ball.vy) * 0.8;
  if (Math.hypot(mx - ball.x, my - ball.y) < ball.r + 24 && ball.vy > -2 && pts < 4) hit(vel.x * 0.6, Math.min(vel.y * 0.6, -12));
  if (ball.y > H + 40) { showScore('Faute ! La balle est sortie.'); setTimeout(endRally, 900); return; }
  cx.clearRect(0, 0, W, H);
  cx.beginPath(); cx.ellipse(ball.x, H - 8, ball.r * (1 - Math.min(1, (H - ball.y) / H) * 0.6), 4, 0, 0, 7); cx.fillStyle = 'rgba(0,0,0,.12)'; cx.fill();
  cx.save(); cx.translate(ball.x, ball.y); cx.rotate((ball.a = (ball.a || 0) + ball.vx * 0.03));
  cx.beginPath(); cx.arc(0, 0, ball.r, 0, 7); cx.fillStyle = '#d9ec3f'; cx.fill();
  cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.beginPath(); cx.arc(-ball.r * 1.1, 0, ball.r * 0.8, -0.9, 0.9); cx.stroke(); cx.beginPath(); cx.arc(ball.r * 1.1, 0, ball.r * 0.8, Math.PI - 0.9, Math.PI + 0.9); cx.stroke(); cx.restore();
  drawRacket();
  requestAnimationFrame(rally);
}
console.log('%c[ Psst. Tape « ace » sur le site. ]', 'font:13px monospace');
