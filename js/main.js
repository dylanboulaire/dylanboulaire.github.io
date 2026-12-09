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
let DIMS = {}, DOCS = {};
const COLORS = { 'Alternance': '#f08a6c', 'Vidéo': '#e0505f', 'Motion': '#a99bff', 'Graphisme': '#e2bd62', 'Communication': '#62c2d4', 'Photo': '#86c48f' };
const BASE_TITLE = document.title, metaDesc = document.querySelector('meta[name=description]'), BASE_DESC = metaDesc?.content;

let projets = [], view = [], filtre = 'Tout', site = {};
let mx = innerWidth / 2, my = innerHeight / 2, pmx = mx, pmy = my;
addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });

/* Défilement doux (molette et pavé tactile) ; natif au doigt et si « réduire les animations » */
const lenis = reduce ? null : new Lenis({ lerp: 0.1, wheelMultiplier: 0.9, smoothWheel: true });
function scrollToY(top, smooth = true) {
  if (lenis) lenis.scrollTo(top, smooth ? { duration: 1.1 } : { immediate: true, force: true });
  else scrollTo({ top, behavior: 'auto' });
}

/* ---------------- Écran de chargement : la bande se charge, puis le moniteur s'allume ----------------
   La progression suit le vrai chargement (polices, données, scène 3D) ; au plus tard après 8 s, on allume quand même. */
(() => {
  const boot = $('.boot');
  if (!boot || reduce) { root.classList.add('booted'); boot?.remove(); document.dispatchEvent(new CustomEvent('boot-done')); return; }
  boot.classList.add('js');
  const pct = $('#bootPct'), tc = $('#bootTc'), num = $('#bootNum'), leader = $('#leader'), t0 = performance.now();
  let again = false; try { again = sessionStorage.getItem('vu') === '1'; sessionStorage.setItem('vu', '1'); } catch (e) {}
  const LEAD = again ? 800 : 2000;  // le décompte dure au moins 2 s (cinq images, une par chiffre), et moins d'1 s si l'on revient pendant la visite
  let lastN = 5;
  let real = 0.08, shown = 0, done = false, fonts = false, ready = false;
  document.fonts?.ready.then(() => { fonts = true; real = Math.max(real, 0.25); });
  document.addEventListener('boot-progress', e => { real = Math.max(real, e.detail); });
  document.addEventListener('stage-ready', () => { ready = true; real = 1; });
  setTimeout(() => { ready = true; fonts = true; real = 1; }, 8000);
  function step() {
    const el = performance.now() - t0;
    const creep = Math.min(0.92, real + (1 - Math.exp(-el / 2500)) * 0.18);
    shown += ((ready && fonts ? 1 : Math.max(real, creep)) - shown) * 0.12;
    const lp = Math.min(shown, el / LEAD);
    boot.style.setProperty('--p', lp.toFixed(3));
    const n = Math.max(1, 5 - Math.floor(lp * 5));
    leader.style.setProperty('--s', (lp * 5 - Math.floor(lp * 5)).toFixed(3));
    if (n !== lastN) { lastN = n; num.textContent = n; }
    pct.textContent = String(Math.round(lp * 100)).padStart(3, '0') + ' %';
    const f = Math.floor(el / 40);
    tc.textContent = `00:00:${p2(Math.floor(f / 25) % 60)}:${p2(f % 25)}`;
    if (!done && ready && fonts && shown > 0.985 && el > LEAD) { done = true; leader.classList.add('end'); setTimeout(finish, 520); return; }
    requestAnimationFrame(step);
  }
  function finish() {
    boot.style.setProperty('--p', 1); pct.textContent = '100 %';
    boot.classList.add('on');
    setTimeout(() => { root.classList.add('booted'); document.dispatchEvent(new CustomEvent('boot-done')); }, 380);
    setTimeout(() => boot.remove(), 1500);
  }
  requestAnimationFrame(step);
})();

/* ---------------- Ambiance Aube / Nuit ---------------- */
function setMode(m) {
  root.dataset.mode = m;
  const b = $('#modeBtn');
  b.querySelector('.sw-l').textContent = m === 'nuit' ? 'Nuit' : 'Aube';
  b.title = m === 'nuit' ? 'Passer en ambiance aube' : 'Passer en ambiance nuit';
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
  fetch('content/projets.json').then(r => r.json()),
  fetch('media/dimensions.json').then(r => r.json()).then(d => { DIMS = d; }).catch(() => {}),
  fetch('media/docs/apercus/index.json').then(r => r.json()).then(d => { DOCS = d; }).catch(() => {})
]).then(([s, data]) => {
  site = s;
  $('#role').textContent = s.metier;
  $('#ville').textContent = s.ville;
  $('#accroche').textContent = s.accroche;
  buildBio(s.bio);
  $('#dispo').textContent = s.disponibilite; $('#cDispo').textContent = s.disponibilite;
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
  seoProjects();
  buildGallery();
  setupLenses();
  setupReveals();
  openFromHash(true);
}).catch(err => {
  console.error(err);
  $('#tiDesc').textContent = 'Les projets n’ont pas pu être chargés. Ouvre le site via un serveur (GitHub Pages ou « npx serve ») plutôt qu’en double-cliquant sur le fichier.';
});

/* Référencement : la liste des projets en texte (lue par les moteurs et les lecteurs d'écran) et en données structurées */
function seoProjects() {
  const abs = u => new URL(u, location.origin + '/').href;
  $('#projList').innerHTML = projets.map(p => `<li><a href="#${esc(p.slug)}" tabindex="-1"><strong>${esc(p.titre)}</strong></a> · ${esc([p.categorie, p.client, p.annee].filter(Boolean).join(' · '))}. ${esc(p.resume || '')}</li>`).join('');
  const ld = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: 'Projets de Dylan Boulaire', url: abs('/projets/'),
    itemListElement: projets.map((p, i) => ({
      '@type': 'ListItem', position: i + 1,
      item: { '@type': 'CreativeWork', name: p.titre, description: p.resume, genre: p.categorie, dateCreated: p.annee, image: abs(p.couverture), url: abs('/projets/' + p.slug + '/'), creator: { '@id': 'https://dylanboulaire.github.io/#dylan' }, ...(p.client ? { sourceOrganization: { '@type': 'Organization', name: p.client } } : {}) }
    }))
  };
  const sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.textContent = JSON.stringify(ld); document.head.appendChild(sc);
}

/* ---------------- Cassettes VHS sur un arc ---------------- */
const tapesSec = $('#projets'), arc = $('#arc');
let tapes = [], pos = 0, target = 0;

function render(fromFilter) {
  view = projets.filter(p => filtre === 'Tout' || p.categorie === filtre);
  $('#pcount').textContent = `(${p2(view.length)})`;
  tapesSec.style.setProperty('--n', Math.max(view.length - 1, 1));
  arc.innerHTML = view.map((p, i) => {
    const c = COLORS[p.categorie] || '#e9e4f0', long = (p.titre || '').length > 11 ? ' long' : '';
    return `<button class="tape" data-i="${i}" style="--c:${c}">
      <span class="sr">${esc(p.titre)}, ${esc(p.categorie)} ${esc(p.annee)}</span>
      <span class="tape-shadow" aria-hidden="true"></span>
      <span class="tape-in" aria-hidden="true">
        <span class="tf tape-face front">
          <span class="tape-top"><b></b><span>Home video</span><span>${esc(p.annee)}</span></span>
          <span class="tape-art"><img class="ta-bg" src="${esc(p.couverture)}" alt="" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async"><img class="ta-img" src="${esc(p.couverture)}" alt="Visuel du projet ${esc(p.titre)}" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async"></span>
          <span class="tape-title${long}">${esc(p.titre)}</span>
          <span class="tape-foot"><span class="vhs">VHS</span><span>${esc(p.categorie)}</span><span>SP</span></span>
          <span class="tape-glare"></span><span class="tape-dim"></span>
        </span>
        <span class="tf tape-back"><span class="tape-top"><b></b><span>${esc(p.client || '')}</span></span><span class="bk-title">${esc(p.titre)}</span><span class="bk-txt">${esc(p.resume || '')}</span><span class="bk-meta">${esc([p.role, p.annee].filter(Boolean).join(' · '))}</span><span class="bk-bar"></span></span>
        <span class="tf spine l"><b></b><span>${esc(p.titre)}</span><i>DB</i></span>
        <span class="tf spine r"><span>Home video · ${esc(p.categorie)}</span></span>
        <span class="tf lid t"></span><span class="tf lid b"></span>
      </span>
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

function range() { return Math.max(1, (L.projets ? L.projets.h : tapesSec.offsetHeight) - innerHeight); }
const tapesTop = () => L.projets ? L.projets.top : tapesSec.offsetTop;
function scrollTarget() {
  const n = view.length; if (n < 2) return 0;
  const p = clamp((scrollY - tapesTop()) / range(), 0, 1);
  return p * (n - 1);
}
let lastSnap = 0;
function goTo(i) {
  const n = view.length; if (!n) return;
  i = clamp(i, 0, n - 1); lastSnap = i;
  const top = tapesTop() + (n < 2 ? 0 : i / (n - 1) * range());
  scrollToY(top);
}

let current = -1, clockT = 0, laidPos = NaN, laidMode = '';
function layoutTapes(force) {
  const n = view.length;
  // à l'arrêt, seule la cassette centrale respire : inutile de recalculer les autres à chaque image
  const still = !force && pos === laidPos && laidMode === root.dataset.mode;
  laidPos = pos; laidMode = root.dataset.mode;
  tapes.forEach(({ el, dim }, i) => {
    const o = i - pos, a = Math.abs(o);
    if (still && (a >= 0.5 || reduce)) return;
    if (a > 5.5) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return; }
    el.style.visibility = '';
    const ang = o * TH;
    const x = Math.sin(ang) * R, y = (1 - Math.cos(ang)) * R * 0.55;
    const z = -Math.min(a, 4) * 70;
    // un léger trois-quarts pour qu'on voie la tranche de chaque boîte, un peu plus marqué loin du centre
    const yaw = 22 + clamp(-o * 16, -45, 45) + (a < 0.5 && !reduce ? Math.sin(clockT * 0.9) * 6 * (1 - a * 2) : 0);
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateZ(${(ang * 57.3 * 0.8).toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg) scale(${(1 - Math.min(a, 3) * 0.05).toFixed(3)})`;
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
$('#tiOpen').onclick = () => { if (view[current]) location.hash = view[current].slug; };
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
    const raw = (scrollY - tapesTop()) / range();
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
/* dimensions connues des images et aperçus des PDF : la mosaïque se construit sans sauter au chargement */
const docName = src => String(src).split('/').pop().replace(/\.pdf$/i, '');
function mediaHTML(m) {
  const t = `<span class="t">${esc(m.titre)}${m.info ? `<small>${esc(m.info)}</small>` : ''}</span>`;
  if (m.type === 'youtube') {
    const id = ytId(m.src), tall = /shorts\//.test(m.src);
    return `<button class="media vid${tall ? ' tall' : ''}" data-yt="${esc(id)}" data-tall="${tall ? 1 : ''}"><span class="fr"><img src="https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg" alt="" loading="lazy" onerror="this.remove()"><span class="play"><i></i>Lire</span></span>${t}</button>`;
  }
  if (m.type === 'image') {
    const d = DIMS[m.src];
    return `<button class="media pic" data-img="${esc(m.src)}"><span class="fr"><img src="${esc(m.src)}" alt="${esc(m.titre || '')}" loading="lazy"${d ? ` width="${d[0]}" height="${d[1]}"` : ''}></span>${t}</button>`;
  }
  if (m.type === 'video') return `<div class="media vid"><span class="fr"><video src="${esc(m.src)}" controls preload="metadata"></video></span>${t}</div>`;
  // PDF : la première page en aperçu, posée sur une petite pile de feuilles
  const n = docName(m.src), d = DOCS[n];
  const prev = d ? `<img src="media/docs/apercus/${esc(n)}.webp" alt="" loading="lazy" width="${d.w}" height="${d.h}">` : `<span class="ph">PDF</span>`;
  const badge = `PDF${d && d.pages > 1 ? ` · ${d.pages} p.` : ''}`;
  return `<a class="media doc" href="${esc(encodeURI(m.src))}" target="_blank" rel="noopener"><span class="fr"><span class="stack">${prev}</span><span class="badge mono">${badge}</span><span class="open mono">Ouvrir ↗</span></span>${t}</a>`;
}
/* Les logiciels du clap : leur icône plutôt que leur nom (les tuiles Adobe sont redessinées en CSS) */
const ADOBE = { 'Photoshop': ['Ps', '#001e36', '#31a8ff'], 'Lightroom': ['Lr', '#001e36', '#31a8ff'], 'Illustrator': ['Ai', '#330000', '#ff9a00'],
  'InDesign': ['Id', '#49021f', '#ff3366'], 'After Effects': ['Ae', '#00005b', '#9999ff'], 'Premiere Pro': ['Pr', '#00005b', '#9999ff'] };
const ICONS = {
  'Figma': '<svg viewBox="-12 -4 62 65" aria-hidden="true"><path fill="#1abcfe" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z"/><path fill="#0acf83" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z"/><path fill="#ff7262" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z"/><path fill="#f24e1e" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z"/><path fill="#a259ff" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z"/></svg>',
  'Blender': '<svg viewBox="-3 -3 30 30" aria-hidden="true"><path fill="#e87d0d" d="M12.51 13.214c.046-.8.438-1.506 1.03-2.006a3.424 3.424 0 0 1 2.212-.79c.85 0 1.631.3 2.211.79.592.5.983 1.206 1.028 2.005.045.823-.285 1.586-.865 2.153a3.389 3.389 0 0 1-2.374.938 3.393 3.393 0 0 1-2.376-.938c-.58-.567-.91-1.33-.865-2.152M7.35 14.831c.006.314.106.922.256 1.398a7.372 7.372 0 0 0 1.593 2.757 8.227 8.227 0 0 0 2.787 2.001 8.947 8.947 0 0 0 3.66.76 8.964 8.964 0 0 0 3.657-.772 8.285 8.285 0 0 0 2.785-2.01 7.428 7.428 0 0 0 1.592-2.762 6.964 6.964 0 0 0 .25-3.074 7.123 7.123 0 0 0-1.016-2.779 7.764 7.764 0 0 0-1.852-2.043h.002L13.566 2.55l-.02-.015c-.492-.378-1.319-.376-1.86.002-.547.382-.609 1.015-.123 1.415l-.001.001 3.126 2.543-9.53.01h-.013c-.788.001-1.545.518-1.695 1.172-.154.665.38 1.217 1.2 1.22V8.9l4.83-.01-8.62 6.617-.034.025c-.813.622-1.075 1.658-.563 2.313.52.667 1.625.668 2.447.004L7.414 14s-.069.52-.063.831zm12.09 1.741c-.97.988-2.326 1.548-3.795 1.55-1.47.004-2.827-.552-3.797-1.538a4.51 4.51 0 0 1-1.036-1.622 4.282 4.282 0 0 1 .282-3.519 4.702 4.702 0 0 1 1.153-1.371c.942-.768 2.141-1.183 3.396-1.185 1.256-.002 2.455.41 3.398 1.175.48.391.87.854 1.152 1.367a4.28 4.28 0 0 1 .522 1.706 4.236 4.236 0 0 1-.239 1.811 4.54 4.54 0 0 1-1.035 1.626"/><circle cx="15.72" cy="13.27" r="3.5" fill="#265787"/></svg>',
  'Canva': '<b class="canva" aria-hidden="true">C</b>'
};
function toolHTML(o) {
  const a = ADOBE[o];
  const ic = a ? `<b class="adobe" style="--bg:${a[1]};--fg:${a[2]}" aria-hidden="true">${a[0]}</b>` : ICONS[o] || `<b class="adobe" style="--bg:#2a2a35;--fg:#fff" aria-hidden="true">${esc(o.slice(0, 2))}</b>`;
  return `<li class="tool" title="${esc(o)}"><span class="ico">${ic}</span><small>${esc(o)}</small></li>`;
}
const nextOf = p => projets[(projets.indexOf(p) + 1) % projets.length];
const prevOf = p => projets[(projets.indexOf(p) - 1 + projets.length) % projets.length];
/* Fiche projet : une petite salle de projection.
   La couverture en grand écran, le clap de tournage (client, rôle, année, outils), puis les chapitres (les groupes de médias)
   avec un sommaire qui suit la lecture et un compteur de bande ; la cassette suivante ferme la séance. */
let sheetIO = null, sheetRaf = 0;
function mediaSpan(m, k, n) {
  const tall = m.type === 'youtube' && /shorts\//.test(m.src);
  if (/\.pdf$/i.test(m.src || '') || tall) return n === 1 ? 'w3' : 'w2';
  if (k === 0) return 'w6';                       // le premier média du chapitre ouvre en grand
  return n - 1 >= 3 ? 'w2' : 'w3';
}
function openProject(p, instant) {
  const groups = {};
  (p.medias || []).forEach(m => (groups[m.groupe || 'Médias'] ??= []).push(m));
  const G = Object.entries(groups), idx = projets.indexOf(p), col = COLORS[p.categorie] || 'var(--ink)', nx = nextOf(p);
  const nb = (p.medias || []).length;
  const dims = src => DIMS[src] ? ` width="${DIMS[src][0]}" height="${DIMS[src][1]}"` : '';
  const fill = () => {
    $('#sTc').textContent = `[ ${p.categorie} · ${p.annee} ]`;
    $('#sBody').innerHTML = `
      <header class="ph-hero" style="--c:${col}">
        <span class="ph-amb" style="background-image:url('${esc(p.couverture)}')" aria-hidden="true"></span>
        <button class="ph-img" data-img="${esc(p.couverture)}" aria-label="Agrandir la couverture"><img src="${esc(p.couverture)}" alt=""${dims(p.couverture)}></button>
        <div class="ph-over">
          <p class="ph-kick mono"><span class="ph-cat">${esc(p.categorie)}</span><span>Cassette ${p2(idx + 1)} / ${p2(projets.length)}</span><span>${esc(p.annee)}</span></p>
          <h2 id="sT">${esc(p.titre)}</h2>
        </div>
        <button class="ph-down mono" type="button">[ Voir le projet ↓ ]</button>
      </header>
      <div class="wrap ph-body">
        <section class="ph-intro rv">
          <div><p class="lead">${esc(p.resume)}</p>
          <p class="ph-share mono"><button type="button" id="shareP" data-url="${location.origin}/projets/${esc(p.slug)}/">[ Copier le lien du projet ]</button><a href="projets/${esc(p.slug)}/">[ Version texte ↗ ]</a></p></div>
          <div class="clap" style="--c:${col}">
            <div class="clap-top" aria-hidden="true"></div>
            <dl class="mono">
              <div><dt>Production</dt><dd>${esc(p.client)}</dd></div>
              <div><dt>Rôle</dt><dd>${esc(p.role)}</dd></div>
              <div><dt>Année</dt><dd>${esc(p.annee)}</dd></div>
              <div><dt>Prises</dt><dd>${nb} média${nb > 1 ? 's' : ''}</dd></div>
              ${(p.outils || []).length ? `<div class="wide"><dt>Outils</dt><dd><ul class="tools">${p.outils.map(toolHTML).join('')}</ul></dd></div>` : ''}
            </dl>
          </div>
        </section>
        <div class="ph-layout${G.length < 2 ? ' solo' : ''}">
          <nav class="ph-toc mono" aria-label="Chapitres du projet">
            <p class="ph-tc" id="phTc">00:00:00:00</p>
            <ol>${G.map(([g, ms], i) => `<li><a href="#pg-${i}" data-pg="${i}"><span>${p2(i + 1)}</span><b>${esc(g)}</b><em>${ms.length}</em></a></li>`).join('')}</ol>
            <span class="ph-prog" aria-hidden="true"><i id="phProg"></i></span>
          </nav>
          <div class="ph-groups">
            ${G.map(([g, ms], i) => `<section class="group" id="pg-${i}" data-pg="${i}"><h3 class="rv"><span class="mono">Chapitre ${p2(i + 1)} · ${ms.length} média${ms.length > 1 ? 's' : ''}</span>${esc(g)}</h3><div class="pg-grid">${ms.map((m, k) => mediaHTML(m).replace(/^<(\w+) class="media/, `<$1 style="--k:${k % 6}" class="rv ${mediaSpan(m, k, ms.length)} media`)).join('')}</div></section>`).join('')}
          </div>
        </div>
      </div>
      <button class="ph-next" id="nextP" style="--c:${COLORS[nx.categorie] || 'var(--ink)'}">
        <span class="ph-next-img" style="background-image:url('${esc(nx.couverture)}')"></span>
        <span class="ph-next-in"><small class="mono">[ Cassette suivante · ${esc(nx.categorie)} ]</small><span class="ph-next-t">${esc(nx.titre)}</span><span class="ph-next-go mono">Lire la cassette →</span></span>
      </button>`;
    document.title = `${p.titre} — Dylan Boulaire`;
    $('#shareP').onclick = async e => {
      const b = e.currentTarget, url = b.dataset.url;
      try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: `${p.titre} — Dylan Boulaire`, url }); return; }
        await navigator.clipboard.writeText(url); b.textContent = '[ Lien copié ✓ ]'; }
      catch (err) { return; }
      clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = '[ Copier le lien du projet ]'; }, 2200);
    };
    if (metaDesc && p.resume) metaDesc.content = p.resume;
    const sh = $('#sheet');
    sh.classList.add('open'); sh.scrollTop = 0;
    document.body.style.overflow = 'hidden'; lenis?.stop();
    $('#close').focus({ preventScroll: true });
    $('#nextP').onclick = () => { location.hash = nx.slug; };
    $('#nextP2').onclick = () => { location.hash = nx.slug; };
    $('#prevP').onclick = () => { location.hash = prevOf(p).slug; };
    $('#channel').textContent = `CH ${p2(idx + 10)} · ${p.titre}`;
    const go = el => el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    $('.ph-down').onclick = () => go($('.ph-intro'));
    $$('.ph-toc a').forEach(a => { a.onclick = e => { e.preventDefault(); go($('#pg-' + a.dataset.pg)); }; });
    /* apparitions au fil de la lecture, et chapitre courant dans le sommaire */
    sheetIO?.disconnect();
    sheetIO = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) $$('.ph-toc a').forEach(a => a.classList.toggle('on', a.dataset.pg === e.target.dataset.pg));
    }), { root: sh, rootMargin: '-40% 0px -55% 0px' });
    $$('#sBody .group').forEach(g => sheetIO.observe(g));
    sheetScroll();
  };
  if (instant) fill(); else { channelSwitch(); setTimeout(fill, reduce ? 0 : 140); }
}
/* au défilement de la fiche : la couverture glisse plus lentement (parallaxe), le compteur de bande avance */
function sheetScroll() {
  cancelAnimationFrame(sheetRaf);
  sheetRaf = requestAnimationFrame(() => {
    const sh = $('#sheet'), hero = $('.ph-hero');
    if (!hero) return;
    const y = sh.scrollTop, max = Math.max(1, sh.scrollHeight - sh.clientHeight), k = y / max;
    if (!reduce) hero.style.setProperty('--py', Math.min(y, innerHeight).toFixed(1));
    const f = Math.floor(k * 25 * 90);   // la fiche entière dure 1 min 30 de bande
    $('#phTc').textContent = `00:${p2(Math.floor(f / 1500))}:${p2(Math.floor(f / 25) % 60)}:${p2(f % 25)}`;
    $('#phProg').style.transform = `scaleY(${k.toFixed(4)})`;
    sh.classList.toggle('scrolled', y > innerHeight * 0.55);
    sh.classList.toggle('end', $('#nextP').getBoundingClientRect().top < innerHeight * 0.75);
    // chaque élément apparaît quand il entre à l'écran, ou s'il a été dépassé d'un coup (sommaire, fin de page)
    const lim = innerHeight * 0.94;
    for (const el of sh.querySelectorAll('.rv:not(.in)')) if (el.getBoundingClientRect().top < lim) el.classList.add('in');
  });
}
$('#sheet').addEventListener('scroll', sheetScroll, { passive: true });
function closeProject(quiet) {
  if (!$('#sheet').classList.contains('open')) return;
  if (!quiet) channelSwitch();
  $('#sheet').classList.remove('open');
  document.body.style.overflow = ''; lenis?.start();
  document.title = BASE_TITLE; if (metaDesc) metaDesc.content = BASE_DESC;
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
  if (y) { y.outerHTML = `<div class="media vid playing${y.dataset.tall ? ' tall' : ''}"><iframe src="https://www.youtube-nocookie.com/embed/${esc(y.dataset.yt)}?autoplay=1&rel=0" allow="autoplay; fullscreen; encrypted-media" allowfullscreen title="Vidéo"></iframe><a class="t mono" href="https://youtu.be/${esc(y.dataset.yt)}" target="_blank" rel="noopener">[ Ouvrir sur YouTube ↗ ]</a></div>`; return; }
  const im = e.target.closest('[data-img]');
  if (im) openLb(im.dataset.img);
});
/* Visionneuse d'images : on passe d'une image à l'autre du projet (flèches, clavier, glisser) */
let lbList = [], lbI = 0;
function openLb(src) {
  lbList = [...new Set([...$('#sBody').querySelectorAll('[data-img]')].map(b => b.dataset.img))];
  lbI = Math.max(0, lbList.indexOf(src)); showLb(); $('#lb').classList.add('open');
}
function showLb() {
  const img = $('#lbImg'); img.classList.remove('in'); img.src = lbList[lbI]; img.decode?.().catch(() => {}).finally(() => img.classList.add('in'));
  $('#lbN').textContent = `${p2(lbI + 1)} / ${p2(lbList.length)}`;
  $('#lb').classList.toggle('solo', lbList.length < 2);
}
const lbGo = d => { if (lbList.length < 2) return; lbI = (lbI + d + lbList.length) % lbList.length; showLb(); };
$('#lbPrev').onclick = e => { e.stopPropagation(); lbGo(-1); };
$('#lbNext').onclick = e => { e.stopPropagation(); lbGo(1); };
$('#lb').onclick = e => { if (!e.target.closest('#lbImg,#lbPrev,#lbNext')) $('#lb').classList.remove('open'); };
{ let sx = null; $('#lb').addEventListener('pointerdown', e => { sx = e.clientX; }); $('#lb').addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 50) lbGo(e.clientX < sx ? 1 : -1); sx = null; }); }
addEventListener('keydown', e => { if (!$('#lb').classList.contains('open')) return; if (e.key === 'ArrowRight') lbGo(1); if (e.key === 'ArrowLeft') lbGo(-1); });

/* Bande démo en plein écran */
/* Bande démo : la caméra va d'abord la chercher sur la télé du ponton (s'il y a la 3D et qu'on est à l'accueil),
   puis elle s'ouvre en grand ; sinon elle s'ouvre tout de suite */
const showReel = () => {
  const v = $('#reelFull'); $('#reelModal').classList.add('open'); v.currentTime = 0; v.play().catch(() => {});
  document.dispatchEvent(new CustomEvent('reel-shown'));
};
let tvTrip = false;
const askReel = () => {
  if (tvTrip || $('#reelModal').classList.contains('open')) return;
  const r = { ok: false };
  document.dispatchEvent(new CustomEvent('reel-request', { detail: r }));
  if (!r.ok) return showReel();
  tvTrip = true; document.body.classList.add('tv'); document.body.style.overflow = 'hidden'; lenis?.stop();
};
$('#playReel').onclick = askReel;
document.addEventListener('reel-ask', askReel);
document.addEventListener('reel-open', () => { if (tvTrip) showReel(); });
const closeReel = () => {
  $('#reelModal').classList.remove('open'); $('#reelFull').pause();
  if (tvTrip) { tvTrip = false; document.body.classList.remove('tv'); document.body.style.overflow = ''; lenis?.start(); document.dispatchEvent(new CustomEvent('reel-closed')); }
};
$('#reelX').onclick = closeReel;
$('#reelModal').onclick = e => { if (e.target.id === 'reelModal') closeReel(); };

addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('#reelModal').classList.contains('open') || tvTrip) closeReel();
  else if ($('#lb').classList.contains('open')) $('#lb').classList.remove('open');
  else if (court.on) endRally();
  else if ($('#sheet').classList.contains('open')) $('#close').click();
  else if ($('#pidx').classList.contains('open')) closeIdx();
});

/* ---------------- Mesures en cache : on ne lit jamais la mise en page pendant l'animation ---------------- */
const L = {};
function measureAll() {
  ['top', 'univers', 'projets', 'terrain', 'apropos', 'galerie'].forEach(id => { const el = document.getElementById(id); if (el) L[id] = { top: el.offsetTop, h: el.offsetHeight }; });
  if (bioEl) { const r = bioEl.getBoundingClientRect(); L.bio = { top: r.top + scrollY, h: r.height }; const b0 = bioEl.offsetTop; words.forEach(w => { w.y = w.el.offsetTop - b0; }); }
  lenses.forEach(measureLens);
}
new ResizeObserver(() => measureAll()).observe(document.body);
document.fonts && document.fonts.ready.then(() => measureAll());

/* ---------------- Curseur, profil, galerie ---------------- */
if (fine) root.classList.add('fx');
const cLabel = $('#cLabel');
let lx = mx, ly = my;
let cMoved = false;
const cText = document.createElement('span'); cLabel.appendChild(cText);
// l'étiquette suit la souris dès l'évènement (pas d'attente de l'image suivante) et disparaît quand on quitte la fenêtre
if (fine) {
  addEventListener('pointermove', e => { cMoved = true; cLabel.style.transform = `translate(${e.clientX + 16}px,${e.clientY + 18}px)`; }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => cLabel.classList.remove('on'));
}

let lastOver = null;
function updateCursor(el) {
  if (!el) return;
  let label = '';
  if (el.closest('.tape.on')) label = '[ Lire la cassette ]';
  else if (el.closest('.tape')) label = '[ Sélectionner ]';
  else if (el.closest('.tapes-pin') && !el.closest('button,a')) label = '[ Glisser / défiler ]';
  else if (el.closest('.gal-pin') && !el.closest('button,a')) label = document.body.dataset.ghover ? '[ Ouvrir ]' : '[ Glisser ]';
  else if (el.closest('.media')) label = '[ Voir ]';
  if (label) cText.textContent = label;
  cLabel.classList.toggle('on', !!label && cMoved);
}
document.addEventListener('pointerover', e => { lastOver = e.target; updateCursor(lastOver); });
let tvOver = false;
document.addEventListener('tv-hover', e => {
  tvOver = e.detail; document.body.classList.toggle('tv-hover', tvOver);
  if (tvOver) { cText.textContent = '[ Lire la bande démo ]'; cLabel.classList.toggle('on', cMoved); } else updateCursor(lastOver);
});

/* Profil : la cassette du portrait tourne avec le défilement et la souris, un clic la retourne ;
   la bio s'allume mot à mot en passant au milieu de l'écran */
const bioEl = $('#bio'), portrait = $('#portrait');
let words = [], flipped = false, flipA = 0;
function buildBio(text) {
  bioEl.innerHTML = `<span class="sr">${esc(text)}</span>` + text.split(/(\s+)/).map(w => /^\s+$/.test(w) ? w : `<span class="w" aria-hidden="true">${esc(w)}</span>`).join('');
  words = [...bioEl.querySelectorAll('.w')].map(el => ({ el, o: -1, y: 0 }));
  measureAll();
}
portrait.addEventListener('click', () => { flipped = !flipped; });
function bioFrame(nx, ny) {
  const A = L.apropos; if (!A || scrollY + innerHeight < A.top || scrollY > A.top + A.h) return;
  const p = clamp((scrollY + innerHeight - A.top) / (innerHeight + A.h), 0, 1);
  flipA += ((flipped ? 180 : 0) - flipA) * 0.1;
  portrait.style.transform = `rotateY(${((p - 0.5) * 60 + nx * 40 + flipA).toFixed(2)}deg) rotateX(${(-ny * 14 + (p - 0.5) * -8).toFixed(2)}deg)`;
  if (!L.bio) return;
  const bt = L.bio.top - scrollY;
  if (bt + L.bio.h < 0 || bt > innerHeight) return;
  const line = innerHeight * 0.72;
  for (const w of words) {
    const o = reduce ? 1 : +clamp(0.3 + (line - (bt + w.y)) / (innerHeight * 0.18), 0.3, 1).toFixed(2);
    if (o !== w.o) { w.o = o; w.el.style.setProperty('--wo', o); }
  }
}

/* Galerie : légende au survol, ouverture d'un projet, grille de secours sans WebGL */
function buildGallery() {
  const pics = [];
  projets.forEach(p => [p.couverture, ...(p.medias || []).filter(m => m.type === 'image').map(m => m.src)].filter(Boolean).forEach(src => pics.push({ src, p })));
  $('#gCount').textContent = `(${p2(pics.length)} images)`;
  $('#galGrid').innerHTML = pics.map(({ src, p }) => `<li><a href="#${esc(p.slug)}"><img src="${esc(src)}" alt="${esc(p.titre)}" loading="lazy" decoding="async"></a></li>`).join('');
  /* au clavier, la galerie 3D devient une bande de vignettes : la légende suit la vignette sélectionnée */
  const gg = $('#galGrid');
  gg.addEventListener('focusin', e => { const a = e.target.closest('a'); if (!a) return; const p = projets.find(q => '#' + q.slug === a.getAttribute('href')); if (p && root.classList.contains('gl')) document.dispatchEvent(new CustomEvent('gallery-hover', { detail: p })); a.scrollIntoView({ block: 'nearest', inline: 'center' }); });
  gg.addEventListener('focusout', e => { if (!gg.contains(e.relatedTarget) && root.classList.contains('gl')) document.dispatchEvent(new CustomEvent('gallery-hover', { detail: null })); });
}
document.addEventListener('gallery-hover', e => {
  const p = e.detail;
  $('#gCap').classList.toggle('on', !!p);
  if (p) { $('#gCapK').textContent = `[ ${p.categorie} · ${p.annee} ]`; $('#gCapT').textContent = p.titre; }
  if (lastOver) updateCursor(lastOver);
});
document.addEventListener('open-project', e => { location.hash = e.detail; });

/* Les décors : une légende par chaîne, et la neige du changement de chaîne quand on plonge dans l'écran */
const caps = $$('.cap').map(el => ({ el, sec: el.closest('section').id, at: +el.dataset.at, span: +(el.dataset.span || 0.3), o: -1 }));
document.addEventListener('scene-cut', () => channelSwitch());
function capsFrame() {
  for (const c of caps) {
    const S = L[c.sec]; if (!S) continue;
    let o;
    if (c.sec === 'top') o = clamp(1 - scrollY / (innerHeight * 0.45), 0, 1);
    else { const raw = (scrollY - S.top) / Math.max(1, S.h - innerHeight); o = clamp((1 - Math.abs(raw - c.at) / c.span) * 2.2, 0, 1); o = o * o * (3 - 2 * o); }   // un palier : la légende reste nette le temps de la lire
    o = +o.toFixed(3);
    if (o !== c.o) { c.o = o; c.el.style.setProperty('--o', o); }
  }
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
  const Ln = { el, letters: [...el.querySelectorAll('.lc')].map(s => ({ s, x: 0, y: 0, k: 0, cx: 0, cy: 0 })), active: false, top: 0, left: 0, w: 0, h: 0 };
  measureLens(Ln); lenses.push(Ln);
}
/* positions des lettres mesurées une fois (au repos), relatives au document */
function measureLens(Ln) {
  Ln.letters.forEach(o => { o.s.style.transform = ''; o.s.style.textShadow = ''; o.x = o.y = o.k = 0; });
  const r = Ln.el.getBoundingClientRect();
  Ln.top = r.top + scrollY; Ln.left = r.left; Ln.w = r.width; Ln.h = r.height;
  Ln.letters.forEach(o => { const q = o.s.getBoundingClientRect(); o.cx = q.left - r.left + q.width / 2; o.cy = q.top - r.top + q.height / 2; });
}
/* Apparitions : les textes montent mot à mot, les blocs glissent doucement en entrant à l'écran */
function setupReveals() {
  if (reduce) return;
  const words = el => { const ws = el.querySelectorAll('.lw'); if (ws.length) ws.forEach((w, i) => w.style.setProperty('--i', i)); };
  const targets = [...$$('#accroche, #t-contact, .section-label, .profile-grid .col, .dispo, #bio, .gal-head, .contact .mail, .portrait-stage')];
  targets.forEach((el, i) => { el.classList.add('rv'); words(el); if (el.matches('.profile-grid .col')) el.style.setProperty('--d', `${[...el.parentNode.children].indexOf(el) * 120}ms`); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); setTimeout(() => { const L = lenses.find(l => l.el === e.target); if (L) measureLens(L); }, 1700); } }), { rootMargin: '0px 0px -12% 0px' });
  targets.forEach(el => io.observe(el));
  // la cassette du portrait : à son arrivée, la bande se lance (PLAY, défilement, image qui se stabilise)
  const ph = $('#portrait .photo');
  if (ph) {
    ph.insertAdjacentHTML('beforeend', '<span class="osd mono" aria-hidden="true"><b>▶ PLAY</b><i>SP 0:00:00</i></span><span class="track" aria-hidden="true"></span>');
    const osdT = ph.querySelector('.osd i'); let t0 = 0, playing = false;
    const tick = now => { if (!playing) return; const s = Math.floor((now - t0) / 1000); osdT.textContent = `SP 0:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; requestAnimationFrame(tick); };
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !playing) { playing = true; ph.classList.remove('vplay'); void ph.offsetWidth; ph.classList.add('vplay'); t0 = performance.now(); requestAnimationFrame(tick); }
      else if (!e.isIntersecting) playing = false;
    }), { threshold: 0.35 }).observe(ph);
  }
}
function setupLenses() {
  if (!fine || reduce) return;
  $$('.fx-lens').forEach(splitLetters);
  $$('.cap h3').forEach(el => { splitLetters(el); lenses[lenses.length - 1].live = el.closest('.cap'); });
}
function lensFrame(vx, vy) {
  if (document.body.classList.contains('racket')) return;
  const sp = Math.min(Math.hypot(vx, vy), 40);
  for (const Ln of lenses) {
    let top = Ln.top - scrollY, left = Ln.left;
    if (Ln.live) {
      // les titres des chaînes glissent avec le défilement : on lit leur position, seulement quand ils sont visibles
      if (+(Ln.live.style.getPropertyValue('--o') || 0) < 0.2 && !Ln.active) continue;   // lu sans recalcul de style
      const r = Ln.el.getBoundingClientRect(); top = r.top; left = r.left;
    }
    const near = mx > left - LR && mx < left + Ln.w + LR && my > top - LR && my < top + Ln.h + LR;
    if (!near && !Ln.active) continue;
    let moving = false;
    for (const o of Ln.letters) {
      const dx = left + o.cx - mx, dy = top + o.cy - my, d = Math.hypot(dx, dy);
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
    Ln.active = moving;
  }
}

let pmx2 = mx, pmy2 = my, cursorTick = 0, pinO = 1;
const tapesPin = $('.tapes-pin');
let frameT = 0;
function frame(time) {
  const fdt = Math.min(0.05, frameT ? (time - frameT) / 1000 : 1 / 60); frameT = time;
  const vx = mx - pmx2, vy = my - pmy2; pmx2 = mx; pmy2 = my;
  lx += (mx - lx) * 0.06; ly += (my - ly) * 0.06;
  const nx = lx / innerWidth - 0.5, ny = ly / innerHeight - 0.5;
  if (fine) {
    lensFrame(vx, vy);
    if (++cursorTick % 12 === 0 && lastOver) updateCursor(document.elementFromPoint(mx, my) || lastOver);
  }
  /* Cassettes (seulement quand elles sont à l'écran) */
  clockT += fdt;
  if (tapes.length && L.projets && scrollY + innerHeight > L.projets.top && scrollY < L.projets.top + L.projets.h) {
    target = scrollTarget();
    // amorti indépendant de la fréquence d'affichage : aussi doux à 60 qu'à 144 images par seconde
    pos += (target - pos) * (reduce ? 1 : 1 - Math.exp(-fdt * 9));
    if (Math.abs(target - pos) < 0.0004) pos = target;
    layoutTapes(false);
  }
  /* les cassettes s'effacent quand on quitte la section, pendant que la caméra file vers l'écran */
  if (L.projets) {
    const o = +clamp(1 - (scrollY - (L.projets.top + L.projets.h - innerHeight)) / (innerHeight * 0.3), 0, 1).toFixed(3);
    if (o !== pinO) { pinO = o; tapesPin.style.opacity = o; tapesPin.style.visibility = o ? '' : 'hidden'; }
  }
  capsFrame();
  bioFrame(nx, ny);
  if (court.on) rally();
}
function loop(time) {
  lenis?.raf(time);
  frame(time);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
updateBars();

/* ---------------- Easter egg : jongler avec une balle de tennis ----------------
   « ace » au clavier, ou trois clics rapides sur le logo. La raquette est vue de trois quarts, on fait rebondir
   la balle le plus longtemps possible ; si elle tombe en bas de l'écran, on clique pour resservir. Record gardé. */
const cv = $('#court'), cx = cv.getContext('2d'), court = { on: false };
let ball, juggles = 0, best = 0, state = 'off', rk = { x: 0, y: 0, vx: 0, vy: 0, tilt: 0, px: 0, py: 0 }, typed = '', flashT = 0, sparks = [];
try { best = +localStorage.getItem('jongles') || 0; } catch (e) {}
addEventListener('keydown', e => { if (e.target.matches('input,textarea')) return; typed = (typed + e.key.toLowerCase()).slice(-3); if (typed === 'ace') startRally(); });
document.addEventListener('logo-triple', startRally);
{ let taps = 0, tapT = 0; $('.lens').addEventListener('click', () => { const n = performance.now(); taps = n - tapT < 900 ? taps + 1 : 1; tapT = n; if (taps >= 3) { taps = 0; startRally(); } }); }
cv.addEventListener('pointerdown', e => { if (state === 'lost' || state === 'ready') serve(); });
$('#rkQuit').onclick = () => endRally();
let DPR = 1;
function startRally() {
  if (court.on) return;
  court.on = true; lastT = 0; acc = 0;
  DPR = Math.min(devicePixelRatio, 2);
  cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  rk.x = rk.px = mx; rk.y = rk.py = my;
  cv.classList.add('on'); document.body.classList.add('racket'); $('#rkHud').classList.add('on'); $('#rkQuit').classList.add('on');
  lenis?.stop(); document.body.style.overflow = 'hidden';
  state = 'ready'; setScore();
  $('#rkMsg').innerHTML = 'Jongle avec la balle : donne un petit coup vers le haut à chaque rebond, sinon elle s’arrête.<br><small>[ Cliquer pour servir · Échap pour quitter ]</small>';
}
function serve() {
  juggles = 0; state = 'play'; flashT = 0; sparks = [];
  ball = { x: clamp(rk.x, 80, innerWidth - 80) + (Math.random() - 0.5) * 40, y: -30, ox: 0, oy: -30, vx: (Math.random() - 0.5) * 1.5, vy: 2, r: 15, spin: 0, a: 0, sq: 0, dead: false };
  ball.ox = ball.x;
  $('#rkMsg').innerHTML = '';
  setScore();
}
function setScore() {
  $('#rkN').textContent = juggles;
  $('#rkBest').textContent = `Record ${best}`;
}
function endRally() {
  court.on = false; state = 'off';
  cv.classList.remove('on'); document.body.classList.remove('racket'); $('#rkHud').classList.remove('on'); $('#rkQuit').classList.remove('on');
  document.body.style.overflow = ''; if (!$('#sheet').classList.contains('open')) lenis?.start();
  cx.clearRect(0, 0, innerWidth, innerHeight);
}
function lose(why) {
  state = 'lost';
  const rec = juggles > best;
  if (rec) { best = juggles; try { localStorage.setItem('jongles', best); } catch (e) {} }
  setScore();
  const msg = why === 'dead' && !rec ? `La balle s’est arrêtée${juggles ? ` après ${juggles} jongle${juggles > 1 ? 's' : ''}` : ''} : donne un petit coup vers le haut à chaque rebond.` : juggles === 0 ? 'Raté ! La balle est tombée.' : rec ? `Nouveau record : ${juggles} jongle${juggles > 1 ? 's' : ''} !` : `Balle perdue après ${juggles} jongle${juggles > 1 ? 's' : ''}.`;
  $('#rkMsg').innerHTML = `${msg}<br><small>[ Cliquer pour resservir · Échap pour quitter ]</small>`;
}
/* la raquette, vue de trois quarts : le tamis est une ellipse aplatie, le manche vient vers nous */
const HEAD_RX = 62, HEAD_RY = 22;
function drawRacket(ink, nightMode) {
  const { x, y, tilt } = rk;
  cx.save(); cx.translate(x, y); cx.rotate(tilt);
  // ombre portée
  cx.fillStyle = 'rgba(0,0,0,.12)'; cx.beginPath(); cx.ellipse(10, 40, HEAD_RX * 0.9, HEAD_RY * 0.7, 0, 0, 7); cx.fill();
  // manche et cœur, qui descendent vers le bas (vers nous), plus larges en approchant
  cx.fillStyle = ink;
  cx.beginPath(); cx.moveTo(-16, HEAD_RY - 4); cx.lineTo(-6, HEAD_RY + 30); cx.lineTo(6, HEAD_RY + 30); cx.lineTo(16, HEAD_RY - 4); cx.lineTo(9, HEAD_RY - 2); cx.lineTo(0, HEAD_RY + 18); cx.lineTo(-9, HEAD_RY - 2); cx.closePath(); cx.fill();
  const g = cx.createLinearGradient(-9, 0, 9, 0); g.addColorStop(0, ink); g.addColorStop(0.5, nightMode ? '#9a9a9a' : '#4b5683'); g.addColorStop(1, ink);
  cx.fillStyle = g; cx.beginPath(); cx.moveTo(-6, HEAD_RY + 28); cx.lineTo(6, HEAD_RY + 28); cx.lineTo(10, HEAD_RY + 112); cx.lineTo(-10, HEAD_RY + 112); cx.closePath(); cx.fill();
  cx.fillStyle = nightMode ? '#ededed' : '#f08a6c'; cx.fillRect(-10.5, HEAD_RY + 78, 21, 6);
  // épaisseur du cadre
  cx.strokeStyle = ink; cx.lineWidth = 7; cx.beginPath(); cx.ellipse(0, 5, HEAD_RX, HEAD_RY, 0, 0, Math.PI); cx.stroke();
  // tamis
  cx.save(); cx.beginPath(); cx.ellipse(0, 0, HEAD_RX - 3, HEAD_RY - 2, 0, 0, 7); cx.clip();
  cx.fillStyle = nightMode ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.35)'; cx.fillRect(-HEAD_RX, -HEAD_RY, HEAD_RX * 2, HEAD_RY * 2);
  const vib = flashT > 0 ? Math.sin(flashT * 60) * flashT * 3 : 0;
  cx.strokeStyle = nightMode ? 'rgba(255,255,255,.55)' : 'rgba(33,43,69,.45)'; cx.lineWidth = 1;
  for (let i = -6; i <= 6; i++) { cx.beginPath(); cx.moveTo(i * 9.5, -HEAD_RY); cx.quadraticCurveTo(i * 9.5 + vib, 0, i * 9.5, HEAD_RY); cx.stroke(); }
  for (let j = -3; j <= 3; j++) { cx.beginPath(); cx.moveTo(-HEAD_RX, j * 6.2); cx.quadraticCurveTo(0, j * 6.2 + vib * 0.5, HEAD_RX, j * 6.2); cx.stroke(); }
  // ombre de la balle sur le tamis : plus elle est proche, plus elle est nette
  if (ball && state === 'play') {
    const h = y - ball.y, k = clamp(1 - h / 420, 0, 1);
    if (h > -10 && Math.abs(ball.x - x) < HEAD_RX + 30) { cx.fillStyle = `rgba(0,0,0,${(0.08 + k * 0.25).toFixed(3)})`; cx.beginPath(); cx.ellipse(ball.x - x, 2, ball.r * (1.6 - k * 0.6), ball.r * 0.45 * (1.6 - k * 0.6), 0, 0, 7); cx.fill(); }
  }
  cx.restore();
  cx.strokeStyle = ink; cx.lineWidth = 5; cx.beginPath(); cx.ellipse(0, 0, HEAD_RX, HEAD_RY, 0, 0, 7); cx.stroke();
  cx.strokeStyle = nightMode ? '#ededed' : '#f08a6c'; cx.lineWidth = 1.5; cx.beginPath(); cx.ellipse(0, 0, HEAD_RX - 1, HEAD_RY - 1, 0, Math.PI * 1.1, Math.PI * 1.9); cx.stroke();
  cx.restore();
}
function drawBall(nightMode) {
  const b = ball;
  // traînée
  cx.fillStyle = nightMode ? 'rgba(255,255,255,.08)' : 'rgba(217,236,63,.18)';
  for (let i = 1; i <= 4; i++) { cx.beginPath(); cx.arc(b.x - b.vx * i * 1.6, b.y - b.vy * i * 1.6, b.r * (1 - i * 0.15), 0, 7); cx.fill(); }
  cx.save(); cx.translate(b.x, b.y);
  const sq = b.sq; cx.scale(1 + sq * 0.25, 1 - sq * 0.25);
  cx.rotate(b.a);
  const g = cx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, 1, 0, 0, b.r);
  if (nightMode) { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#9a9a9a'); } else { g.addColorStop(0, '#f3ff8a'); g.addColorStop(0.7, '#d4e83a'); g.addColorStop(1, '#a9bb1f'); }
  cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, b.r, 0, 7); cx.fill();
  cx.lineWidth = 2; cx.strokeStyle = 'rgba(255,255,255,.9)';
  cx.beginPath(); cx.arc(-b.r * 1.15, 0, b.r * 0.85, -0.85, 0.85); cx.stroke();
  cx.beginPath(); cx.arc(b.r * 1.15, 0, b.r * 0.85, Math.PI - 0.85, Math.PI + 0.85); cx.stroke();
  cx.restore();
}
/* physique à pas fixe (60 par seconde), pour que le jeu ait la même vitesse sur un écran 60 Hz ou 144 Hz */
let acc = 0, lastT = 0;
function physics(W, H) {
  // la raquette suit la souris sans retard ; sa vitesse est mesurée à chaque pas de physique
  rk.px = rk.x; rk.py = rk.y;
  rk.x = mx; rk.y = my;
  rk.vx = rk.vx * 0.4 + (rk.x - rk.px) * 0.6; rk.vy = rk.vy * 0.4 + (rk.y - rk.py) * 0.6;
  // elle penche quand on la déplace de côté : une raquette penchée envoie la balle de travers
  rk.tilt += (clamp(rk.vx * 0.03, -0.6, 0.6) - rk.tilt) * 0.25;
  flashT = Math.max(0, flashT - 1 / 60);
  sparks.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.life -= 0.04; });
  sparks = sparks.filter(p => p.life > 0);
  if (state !== 'play') return;
  ball.ox = ball.x; ball.oy = ball.y;
  const level = Math.min(juggles, 60);
  const grav = 0.62 + level * 0.008;       // une vraie gravité terrestre, et ça tombe un peu plus vite à chaque jongle
  ball.vy += grav; ball.vx *= 0.995;
  ball.vx += ball.spin * 0.04;
  ball.x += ball.vx; ball.y += ball.vy;
  ball.a += ball.vx * 0.05 + ball.spin * 0.1;
  ball.sq *= 0.82;
  if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx) * 0.8; }
  if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx) * 0.8; }
  // contact : la balle descend et traverse le plan du tamis, à l'intérieur de l'ellipse
  const prevY = ball.y - ball.vy;
  const dx = ball.x - rk.x;
  const reach = HEAD_RX + ball.r * 0.4;
  if (ball.vy > rk.vy - 1 && prevY + ball.r <= rk.py + 8 && ball.y + ball.r >= rk.y - 6 && Math.abs(dx) < reach) {
    const off = dx / reach;                               // -1 bord gauche, 0 centre, 1 bord droit
    // comme en vrai : une raquette immobile amortit la balle, il faut donner un petit coup vers le haut
    const hit = Math.min(Math.max(0, -rk.vy), 22);
    const out = ball.vy * 0.68 + hit * 0.8;
    // même un grand coup ne l'envoie pas plus haut que le haut de l'écran : la balle retombe vite, comme sur Terre
    ball.vy = -clamp(out, 0, Math.sqrt(2 * grav * H * 0.78));
    const tilt = rk.tilt + off * 0.25;                    // bord du tamis ou raquette penchée : la balle part de côté
    ball.vx = ball.vx * 0.3 + Math.sin(tilt) * Math.abs(ball.vy) * 0.9 + rk.vx * 0.2 + (Math.random() - 0.5) * (0.4 + level * 0.04);
    ball.spin = (Math.random() - 0.5) * Math.min(level, 30) * 0.02 + rk.vx * 0.01;
    ball.y = rk.y - ball.r - 6; ball.sq = 1; flashT = 0.35;
    // elle ne rebondit quasiment plus : morte
    if (-ball.vy < 4.2) { ball.dead = true; for (let i = 0; i < 4; i++) sparks.push({ x: ball.x, y: rk.y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2, life: 0.6 }); }
    else if (hit > 1.6) {                     // seul un vrai coup de raquette compte comme jongle
      juggles++; setScore();
      $('#rkN').classList.remove('pop'); void $('#rkN').offsetWidth; $('#rkN').classList.add('pop');
      if (juggles % 10 === 0) { $('#rkMsg').textContent = juggles === 10 ? 'Dix ! Ça devient sérieux.' : juggles === 20 ? 'Vingt. Respect.' : `${juggles} jongles !`; setTimeout(() => { if (state === 'play') $('#rkMsg').textContent = ''; }, 1400); }
      for (let i = 0; i < 8; i++) sparks.push({ x: ball.x, y: rk.y, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4, life: 1 });
    }
  }
  // la balle ne rebondit presque plus : elle est morte, c'est perdu
  if (ball.dead && ball.vy > 0) { ball.dead = false; lose('dead'); return; }
  if (ball.y - ball.r > H + 20) lose();
}
function rally() {
  const W = innerWidth, H = innerHeight;
  const now = performance.now();
  acc += Math.min(0.1, lastT ? (now - lastT) / 1000 : 1 / 60); lastT = now;
  while (acc >= 1 / 60) { physics(W, H); acc -= 1 / 60; }
  // entre deux pas de physique, on dessine la balle à sa position interpolée : plus de saccades à 120 ou 144 Hz
  const al = acc * 60, b0 = ball && state === 'play' ? [ball.x, ball.y] : null;
  if (b0) { ball.x = ball.ox + (b0[0] - ball.ox) * al; ball.y = ball.oy + (b0[1] - ball.oy) * al; }
  rk.x = mx; rk.y = my;
  const nightMode = root.dataset.mode === 'nuit';
  const ink = nightMode ? '#ededed' : '#212b45';
  cx.clearRect(0, 0, W, H);
  const play = state === 'play';
  if (play && ball.y < -ball.r) {
    // la balle est sortie par le haut : une flèche montre où elle va retomber
    cx.fillStyle = ink; cx.beginPath(); cx.moveTo(ball.x, 66); cx.lineTo(ball.x - 8, 80); cx.lineTo(ball.x + 8, 80); cx.closePath(); cx.fill();
  }
  const behind = play && ball.y < rk.y;   // la balle au-dessus du tamis est dessinée devant la raquette
  if (behind) drawRacket(ink, nightMode);
  if (play) drawBall(nightMode);
  if (!behind) drawRacket(ink, nightMode);
  sparks.forEach(p => { cx.fillStyle = nightMode ? `rgba(255,255,255,${p.life})` : `rgba(240,138,108,${p.life})`; cx.fillRect(p.x, p.y, 3, 3); });
  if (b0) { ball.x = b0[0]; ball.y = b0[1]; }
}
console.log('%c[ Psst. Tape « ace » sur le site. ]', 'font:13px monospace');

/* Contact : copier l'adresse en un clic (pratique quand aucune messagerie n'est configurée) */
$('#copyMail').addEventListener('click', async e => {
  const b = e.currentTarget, mail = $('#mail').textContent.trim();
  try { await navigator.clipboard.writeText(mail); b.textContent = '[ Adresse copiée ✓ ]'; }
  catch (err) { location.href = 'mailto:' + mail; return; }
  b.classList.add('ok'); clearTimeout(b._t);
  b._t = setTimeout(() => { b.textContent = '[ Copier l’adresse ]'; b.classList.remove('ok'); }, 2200);
});

/* Index des projets : toute la liste d'un coup d'œil ; au survol, la couverture suit la souris */
function buildIdx() {
  $('#idxCount').textContent = `[ Index · ${projets.length} projets ]`;
  $('#idxList').innerHTML = projets.map((p, i) => `<li style="--k:${i}"><a href="#${esc(p.slug)}" data-cover="${esc(p.couverture)}" style="--c:${COLORS[p.categorie] || 'var(--ink)'}"><span class="mono n">${p2(i + 1)}</span><span class="t">${esc(p.titre)}</span><span class="mono c"><i></i>${esc(p.categorie)}</span><span class="mono y">${esc(p.annee)}</span></a></li>`).join('');
}
function openIdx() {
  if (!$('#idxList').children.length) buildIdx();
  $('#pidx').classList.add('open'); lenis?.stop(); document.body.style.overflow = 'hidden';
  $('#idxX').focus({ preventScroll: true });
}
function closeIdx() { $('#pidx').classList.remove('open'); $('#idxPrev').classList.remove('on'); if (!$('#sheet').classList.contains('open')) { lenis?.start(); document.body.style.overflow = ''; } }
$('#idxBtn').onclick = openIdx;
$('#idxX').onclick = closeIdx;
$('#idxList').addEventListener('click', e => { if (e.target.closest('a')) closeIdx(); });
{
  const prev = $('#idxPrev'); let px = 0, py = 0, tx = 0, ty = 0, raf = 0;
  const move = () => { px += (tx - px) * 0.18; py += (ty - py) * 0.18; prev.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-50%)`; if (Math.abs(tx - px) + Math.abs(ty - py) > 0.5) raf = requestAnimationFrame(move); else raf = 0; };
  $('#idxList').addEventListener('pointermove', e => { tx = e.clientX + 150; ty = e.clientY; if (!raf) raf = requestAnimationFrame(move); });
  $('#idxList').addEventListener('pointerover', e => {
    const a = e.target.closest('a'); if (!a || !fine) return;
    if (prev.getAttribute('src') !== a.dataset.cover) prev.src = a.dataset.cover;
    if (!prev.classList.contains('on')) { tx = px = e.clientX + 150; ty = py = e.clientY; prev.style.transform = `translate(${px}px,${py}px) translate(-50%,-50%)`; }   // il apparaît sous la souris, sans traverser l'écran
    prev.classList.add('on');
  });
  $('#idxList').addEventListener('pointerleave', () => prev.classList.remove('on'));
}

/* Fenêtres (fiche, index, image agrandie, bande démo) : le clavier reste à l'intérieur tant qu'elles sont ouvertes,
   et à la fermeture on retrouve l'élément d'où l'on venait */
{
  const DLG = ['#reelModal', '#lb', '#sheet', '#pidx'].map(s => $(s)).filter(Boolean);
  const FOC = 'a[href],button:not([disabled]),input,select,textarea,video[controls],[tabindex]:not([tabindex="-1"])';
  const openers = new Map();
  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const top = () => DLG.find(d => d.classList.contains('open'));
  DLG.forEach(d => {
    let was = d.classList.contains('open');
    new MutationObserver(() => {
      const now = d.classList.contains('open'); if (now === was) return; was = now;
      if (now) {
        const a = document.activeElement;
        if (a && a !== document.body && !d.contains(a)) openers.set(d, a);
        requestAnimationFrame(() => { if (!d.contains(document.activeElement)) ([...d.querySelectorAll(FOC)].find(visible))?.focus({ preventScroll: true }); });
      } else {
        const o = openers.get(d); openers.delete(d);
        if (d.contains(document.activeElement) || document.activeElement === document.body) {
          const next = top();
          if (o && o.isConnected && visible(o) && (!next || next.contains(o))) o.focus({ preventScroll: true });
          else if (next) ([...next.querySelectorAll(FOC)].find(visible))?.focus({ preventScroll: true });
          else document.activeElement?.blur?.();
        }
      }
    }).observe(d, { attributes: true, attributeFilter: ['class'] });
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const d = top(); if (!d) return;
    const f = [...d.querySelectorAll(FOC)].filter(visible); if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
  });
}
