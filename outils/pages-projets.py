#!/usr/bin/env python3
"""Génère une vraie page par projet (projets/<slug>/index.html), la page « Tous les projets »
(projets/index.html) et le plan du site (sitemap.xml), à partir de content/projets.json et content/site.json.

Ces pages sont lisibles par Google sans 3D ni JavaScript : chaque projet peut ainsi ressortir
dans les recherches. Le portfolio interactif reste l'expérience principale (bouton « Voir dans le portfolio »).

À relancer après chaque modification de content/projets.json :
    python3 outils/pages-projets.py
"""
import html, json, os, re, shutil, datetime
from PIL import Image, ImageFilter
from urllib.parse import urlparse, parse_qs

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://dylanboulaire.github.io'
os.chdir(RACINE)
projets = json.load(open('content/projets.json', encoding='utf-8'))['projets']
site = json.load(open('content/site.json', encoding='utf-8'))
dims = json.load(open('media/dimensions.json', encoding='utf-8'))
e = lambda s: html.escape(str(s or ''), quote=True)
aujourdhui = datetime.date.today().isoformat()
NOM, VILLE = site['nom'], site.get('ville', 'Bordeaux')


def yt_id(url):
    u = urlparse(url)
    if 'youtu.be' in u.netloc:
        return u.path.strip('/')
    if '/shorts/' in u.path or '/embed/' in u.path:
        return u.path.rstrip('/').split('/')[-1]
    return parse_qs(u.query).get('v', [''])[0]


def wh(src):
    d = dims.get(src)
    return f' width="{d[0]}" height="{d[1]}"' if d else ''


def entete(titre, description, url, image, ld, profondeur):
    r = '../' * profondeur
    return f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(titre)}</title>
<meta name="description" content="{e(description)}">
<link rel="canonical" href="{e(url)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="author" content="{e(NOM)}">
<meta name="theme-color" content="#ebe6f5">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="{e(NOM)}">
<meta property="og:url" content="{e(url)}">
<meta property="og:title" content="{e(titre)}">
<meta property="og:description" content="{e(description)}">
<meta property="og:image" content="{e(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:image" content="{e(image)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{r}favicon.ico?v=2" sizes="48x48">
<link rel="icon" href="{r}assets/logo/favicon.svg?v=2" type="image/svg+xml">
<link rel="icon" href="{r}assets/logo/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="{r}assets/logo/apple-touch-icon.png?v=2">
<link rel="stylesheet" href="{r}css/fiche.css">
<script>try{{var m=localStorage.getItem('mode');if(m)document.documentElement.dataset.mode=m}}catch(e){{}}</script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body>
<header class="top mono"><a href="{r}" class="brand"><i aria-hidden="true"></i>{e(NOM)}</a><nav aria-label="Principale"><a href="{r}projets/">Projets</a><a href="{r}#apropos">Profil</a><a href="{r}#contact">Contact</a></nav></header>
'''


PIED = lambda r: f'''<footer class="foot mono"><span>{e(NOM)} · Portfolio audiovisuel · {e(VILLE)}</span><span><a href="mailto:{e(site['email'])}">Email</a> · <a href="{e(site['linkedin'])}" rel="noopener">LinkedIn</a> · <a href="{r}{e(site['cv'])}">CV</a></span></footer>
</body>
</html>
'''

personne = {'@type': 'Person', '@id': SITE + '/#dylan', 'name': NOM, 'url': SITE + '/'}

def apercu(p):
    """Image de partage 1200×630 en JPG (LinkedIn lit mal le WebP) : la couverture entière sur un fond flou tiré d'elle."""
    os.makedirs('media/og', exist_ok=True)
    out = f'media/og/{p["slug"]}.jpg'
    im = Image.open(p['couverture']).convert('RGB')
    W, H = 1200, 630
    bg = im.copy(); r = max(W / bg.width, H / bg.height) * 1.15
    bg = bg.resize((int(bg.width * r), int(bg.height * r)), Image.LANCZOS)
    bg = bg.crop(((bg.width - W) // 2, (bg.height - H) // 2, (bg.width - W) // 2 + W, (bg.height - H) // 2 + H))
    bg = bg.filter(ImageFilter.GaussianBlur(28)).point(lambda v: int(v * .55))
    r = min((W - 120) / im.width, (H - 90) / im.height)
    fg = im.resize((int(im.width * r), int(im.height * r)), Image.LANCZOS)
    bg.paste(fg, ((W - fg.width) // 2, (H - fg.height) // 2))
    bg.save(out, quality=84, optimize=True, progressive=True)
    return out


# ---------- une page par projet ----------
if os.path.isdir('projets'):
    shutil.rmtree('projets')
for i, p in enumerate(projets):
    url = f'{SITE}/projets/{p["slug"]}/'
    titre = f'{p["titre"]} · {p["categorie"]} — Portfolio de {NOM}'
    desc = f'{p.get("resume", "")} {p.get("role", "")}, {p.get("annee", "")}. Portfolio audiovisuel de {NOM}, {VILLE}.'.strip()
    img = SITE + '/' + apercu(p)
    nx, pv = projets[(i + 1) % len(projets)], projets[i - 1]
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'CreativeWork', '@id': url + '#projet', 'name': p['titre'], 'headline': p['titre'], 'description': p.get('resume'),
         'genre': p['categorie'], 'dateCreated': p.get('annee'), 'image': img, 'url': url, 'inLanguage': 'fr-FR',
         'creator': personne, 'keywords': ', '.join([p['categorie'], *p.get('outils', [])]),
         **({'sourceOrganization': {'@type': 'Organization', 'name': p['client']}} if p.get('client') else {})},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Portfolio', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Projets', 'item': SITE + '/projets/'},
            {'@type': 'ListItem', 'position': 3, 'name': p['titre'], 'item': url}]}]}
    groupes = {}
    for m in p.get('medias', []):
        groupes.setdefault(m.get('groupe') or 'Médias', []).append(m)
    corps = []
    for g, ms in groupes.items():
        items = []
        for m in ms:
            leg = ' · '.join(x for x in [m.get('titre'), m.get('info')] if x)
            if m['type'] == 'image':
                items.append(f'<figure><img src="../../{e(m["src"])}" alt="{e(leg or p["titre"])}, {e(p["titre"])}"{wh(m["src"])} loading="lazy" decoding="async"><figcaption class="mono">{e(leg)}</figcaption></figure>')
            elif m['type'] == 'youtube':
                v = yt_id(m['src'])
                items.append(f'<figure class="yt"><a href="{e(m["src"])}" rel="noopener"><img src="https://i.ytimg.com/vi/{e(v)}/hqdefault.jpg" alt="Vidéo : {e(leg or p["titre"])}" width="480" height="360" loading="lazy" decoding="async"><span class="play" aria-hidden="true">▶</span></a><figcaption class="mono">{e(leg)} · YouTube ↗</figcaption></figure>')
            elif m['type'] == 'pdf':
                items.append(f'<figure class="doc"><a href="../../{e(m["src"])}"><span class="mono">PDF</span><strong>{e(m.get("titre") or "Document")}</strong>{(" <em>" + e(m["info"]) + "</em>") if m.get("info") else ""}</a></figure>')
        corps.append(f'<section><h2 class="mono">[ {e(g)} ]</h2><div class="grid">{"".join(items)}</div></section>')
    outils = ''.join(f'<li>{e(o)}</li>' for o in p.get('outils', []))
    page = entete(titre, desc, url, img, ld, 2) + f'''<main class="wrap">
<nav class="crumbs mono" aria-label="Fil d’Ariane"><a href="../../">Portfolio</a> / <a href="../">Projets</a> / <span aria-current="page">{e(p["titre"])}</span></nav>
<p class="kicker mono">[ {e(p["categorie"])} · {e(p.get("annee"))} ]</p>
<h1>{e(p["titre"])}</h1>
<p class="lede">{e(p.get("resume"))}</p>
<dl class="clap mono"><div><dt>Client</dt><dd>{e(p.get("client"))}</dd></div><div><dt>Rôle</dt><dd>{e(p.get("role"))}</dd></div><div><dt>Année</dt><dd>{e(p.get("annee"))}</dd></div><div><dt>Discipline</dt><dd>{e(p["categorie"])}</dd></div></dl>
{f'<ul class="tools mono" aria-label="Logiciels">{outils}</ul>' if outils else ''}
<a class="cta mono" href="../../#{e(p["slug"])}">▶ Voir le projet dans le portfolio</a>
<img class="cover" src="../../{e(p["couverture"])}" alt="Visuel du projet {e(p["titre"])}"{wh(p["couverture"])}>
{"".join(corps)}
<nav class="pn mono" aria-label="Autres projets"><a href="../{e(pv["slug"])}/">← {e(pv["titre"])}</a><a href="../{e(nx["slug"])}/">{e(nx["titre"])} →</a></nav>
</main>
''' + PIED('../../')
    os.makedirs(f'projets/{p["slug"]}', exist_ok=True)
    open(f'projets/{p["slug"]}/index.html', 'w', encoding='utf-8').write(page)

# ---------- la page « Tous les projets » ----------
url = SITE + '/projets/'
titre = f'Projets · Portfolio audiovisuel de {NOM} — montage vidéo, motion design, graphisme'
desc = f'Tous les projets de {NOM}, monteur vidéo, motion designer et directeur artistique à {VILLE} : reportages, motion design, identités visuelles, affiches et photographie.'
ld = {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': titre, 'url': url, 'description': desc, 'author': personne,
      'mainEntity': {'@type': 'ItemList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': f'{SITE}/projets/{p["slug"]}/', 'name': p['titre']} for i, p in enumerate(projets)]}}
cartes = ''.join(f'''<li><a href="{e(p["slug"])}/"><img src="../{e(p["couverture"])}" alt=""{wh(p["couverture"])} loading="lazy" decoding="async"><span class="mono">[ {e(p["categorie"])} · {e(p.get("annee"))} ]</span><strong>{e(p["titre"])}</strong><em>{e(p.get("resume"))}</em></a></li>''' for p in projets)
page = entete(titre, desc, url, SITE + '/media/og.jpg', ld, 1) + f'''<main class="wrap">
<nav class="crumbs mono" aria-label="Fil d’Ariane"><a href="../">Portfolio</a> / <span aria-current="page">Projets</span></nav>
<p class="kicker mono">[ Portfolio audiovisuel · {len(projets)} projets ]</p>
<h1>Projets de <em>{e(NOM)}</em></h1>
<p class="lede">{e(site.get("metier"))}, à {e(VILLE)}. Reportages vidéo, motion design, identités visuelles, affiches et photographie.</p>
<a class="cta mono" href="../">▶ Entrer dans le portfolio interactif</a>
<ul class="cards">{cartes}</ul>
</main>
''' + PIED('../')
open('projets/index.html', 'w', encoding='utf-8').write(page)

# ---------- le plan du site ----------
urls = [(SITE + '/', '1.0'), (SITE + '/projets/', '0.8')] + [(f'{SITE}/projets/{p["slug"]}/', '0.7') for p in projets]
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(
    f'  <url>\n    <loc>{u}</loc>\n    <lastmod>{aujourdhui}</lastmod>\n    <priority>{pr}</priority>\n  </url>\n' for u, pr in urls) + '</urlset>\n'
open('sitemap.xml', 'w', encoding='utf-8').write(sm)
print(f'{len(projets)} pages projets, projets/index.html et sitemap.xml générés.')
