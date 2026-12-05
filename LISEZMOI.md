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
- `js/main.js` : défilement doux, interface, cassettes, profil, fiches projet, curseur, easter egg
- `js/stage.js` : la scène 3D (logo en particules, enchaînement des décors, galerie en globe)
- `js/scenes/` : les trois décors (lac.js, chambre.js, court.js)
- `js/fluid.js` : traînée de fumée lumineuse de la souris
- `js/vendor/lenis.mjs` : bibliothèque de défilement doux (Lenis, licence MIT)

## Déroulé de la page
Accueil (logo en particules) → Projets (cassettes) → Univers : trois décors 3D comme trois chaînes de télé (le lac, ma chambre avec le chat, le court de tennis) → Profil (cassette du portrait + bio) → Galerie (toutes les images en globe autour du logo) → Contact.
La galerie se remplit toute seule avec la couverture et les images de chaque projet.

## Interactions
- Logo en particules : la souris les écarte, un clic les fait exploser. Sans WebGL, le logo 2D et une grille d'images s'affichent.
- Galerie : glisser pour faire tourner le globe, survoler pour voir le projet, cliquer pour l'ouvrir.
- Projets : défiler (ou glisser, ou flèches ← →) fait tourner l'arc de cassettes ; clic sur la cassette du centre pour l'ouvrir.
- Titres : loupe liquide avec décalage de couleurs sous la souris.
- Tout est désactivé ou simplifié sur écran tactile et si « réduire les animations » est activé.

## Easter egg
Trois clics rapides sur le logo, ou taper « ace » au clavier.

## Projets d'alternance (Inu Studio)
Choisis la catégorie « Alternance » quand tu ajoutes un projet : il apparaît en cassette corail, avec un filtre « Alternance » dédié, et ses images rejoignent le globe.
Conseil : un projet par client (EVA Bordeaux-Bègles, Birds Finance…), rôle « Directeur artistique (alternance) », client = le nom de la marque, puis tes visuels et vidéos dans les médias.
