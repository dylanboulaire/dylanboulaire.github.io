# Portfolio v2 — Dylan Boulaire

## Ajouter un projet sans toucher au code
1. Va sur https://app.pagescms.org et connecte-toi avec GitHub.
2. Ouvre le dépôt `dylanboulaire.github.io` : le menu « Projets » apparaît (grâce à `.pages.yml`).
3. « Ajouter » un projet, glisse ton image de couverture, colle tes liens YouTube, enregistre.
4. Pages CMS fait le commit à ta place ; GitHub Pages met le site à jour en ~1 minute.

## Où est quoi
- `content/projets.json` : tous les projets (titre, rôle, client, médias...)
- `content/site.json` : bio, email, matériel, logiciels, bande démo
- `media/` : images compressées en WebP (garde-les sous ~300 Ko)
- `assets/logo/` : logo vectorisé (logo.svg) + ses deux formes (dome.png, tri.png)

## Interactions
- Logo 3D (js/logo3d.js) : la bande démo joue sur sa face ; il suit la souris et tourne quand on le fait glisser. Sans WebGL, le logo 2D s'affiche à la place.
- Galerie : mur infini de colonnes à faire glisser (souris, doigt, trackpad). Chaque projet y apparaît avec sa couverture et jusqu'à 2 images de ses médias.
- Curseur : anneau, point et lueur ; les grands titres se déforment comme sous une loupe. Désactivé sur écran tactile et si « réduire les animations » est activé.

## Easter egg
Triple-clic sur le triangle du logo, ou taper « ace » au clavier.
