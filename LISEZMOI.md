# Portfolio — Dylan Boulaire

Concept : le portfolio vu à travers un moniteur de tournage. Deux ambiances : **Aube** (ciel lavande, esprit Frieren) et **Nuit** (noir, blanc, gris). Le bouton « Nuit [on/off] » est en bas de l'écran.

## Ajouter un projet sans toucher au code
1. Va sur https://app.pagescms.org et connecte-toi avec GitHub.
2. Ouvre le dépôt `dylanboulaire.github.io` : les menus « Projets » et « Infos du site » apparaissent (grâce à `.pages.yml`).
3. « Ajouter » un projet, glisse ton image de couverture, colle tes liens YouTube, enregistre.
4. Pages CMS fait le commit à ta place ; GitHub Pages met le site à jour en ~1 minute.
Chaque projet devient automatiquement une cassette VHS dans l'arc, avec la couleur de sa catégorie.

## Où est quoi
- `content/projets.json` : tous les projets (titre, rôle, client, médias...)
- `content/site.json` : accroche, bio, email, matériel, parcours, logiciels, CV, bande démo
- `media/` : images en WebP (garde-les sous ~300 Ko), PDF dans `media/docs/`, portrait dans `media/portrait.webp`
- `assets/logo/` : logo vectorisé (logo.svg) + ses deux formes (dome.png, tri.png)
- `css/site.css` : tout le style ; couleurs des ambiances en haut du fichier
- `js/main.js` : interface, cassettes, fiches projet, curseur, easter egg
- `js/particles.js` : logo en particules colorées par la bande démo
- `js/fluid.js` : traînée lumineuse de la souris

## Interactions
- Logo en particules : la souris les écarte, un clic les fait exploser, le défilement les disperse. Sans WebGL, le logo 2D avec la vidéo s'affiche.
- Projets : défiler (ou glisser, ou flèches ← →) fait tourner l'arc de cassettes ; clic sur la cassette du centre pour l'ouvrir.
- Titres : loupe liquide avec décalage de couleurs sous la souris.
- Tout est désactivé ou simplifié sur écran tactile et si « réduire les animations » est activé.

## Easter egg
Trois clics rapides sur le logo, ou taper « ace » au clavier.
