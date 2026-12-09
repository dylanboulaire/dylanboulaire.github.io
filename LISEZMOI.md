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
- `media/reel.mp4` : la bande démo. La télé du ponton passe une copie légère, `media/reel-tv.mp4` ; si la bande démo change, refaire cette copie avec :
  `ffmpeg -i media/reel.mp4 -an -vf "scale=384:216,fps=24" -c:v libx264 -crf 31 -pix_fmt yuv420p -movflags +faststart media/reel-tv.mp4`
- `favicon.ico`, `assets/logo/favicon.svg` et les `icon-*.png` : les icônes du site (onglet, écran d’accueil du téléphone), déclarées dans `site.webmanifest`.
- `404.html` : la page « Pas de signal » affichée pour toute adresse inexistante.
- `projets/` : une page par projet, lisible par Google (sans 3D), plus la liste de tous les projets, et `sitemap.xml`. **Ces fichiers sont générés : après chaque modification de `content/projets.json`, lance `python3 outils/pages-projets.py`**, puis publie. Le script crée aussi les images d’aperçu de partage (`media/og/`) ; il a besoin de Pillow (`pip install pillow`, une seule fois).
- `media/` : images en WebP (garde-les sous ~300 Ko), PDF dans `media/docs/`, portrait dans `media/portrait.webp`
- `assets/logo/` : logo vectorisé (logo.svg) + ses deux formes (dome.png, tri.png)
- `css/site.css` : tout le style ; couleurs des ambiances en haut du fichier
- `js/main.js` : écran de chargement, défilement doux, interface, cassettes, profil, fiches projet, curseur, mini-jeu
- `js/stage.js` : le monde 3D (logo en particules, chemin de la caméra, galerie en globe)
- `js/scenes/` : les trois décors (lac.js, chambre.js, court.js)
- `js/fluid.js` : traînée de fumée lumineuse de la souris
- `js/vendor/lenis.mjs` : bibliothèque de défilement doux (Lenis, licence MIT)

## Déroulé de la page : un seul monde, le logo toujours avec nous
1. Accueil : le lac, le logo posé au-dessus de l'eau (chaîne 01).
2. En défilant, on recule : on regardait le lac par la fenêtre de ma chambre, on repasse la fenêtre (chaîne 02).
3. Projets : devant les étagères de la chambre, chaque projet est une boîte de cassette en volume.
4. On plonge dans l'écran de montage, qui montre le court vu du dessus, et on arrive sur le court (chaîne 03).
5. Profil : on prend de la hauteur au-dessus du court.
6. Galerie : on s'envole, toutes les images en globe (elles restent droites, face à nous).
7. Contact : le logo revient.

## Interactions
- Logo en particules : la souris les écarte, un clic les fait exploser. Sans WebGL, le logo 2D et une grille d'images s'affichent.
- Galerie : glisser pour faire tourner le globe, survoler pour voir le projet, cliquer pour l'ouvrir.
- Projets : défiler (ou glisser, ou flèches ← →) fait tourner l'arc de cassettes ; clic sur la cassette du centre pour l'ouvrir.
- Titres : loupe liquide avec décalage de couleurs sous la souris.
- Fluidité : si la machine peine, la résolution du rendu 3D baisse toute seule.
- Tout est désactivé ou simplifié sur écran tactile et si « réduire les animations » est activé.

## Easter egg : les jongles
Trois clics rapides sur le logo, ou taper « ace » au clavier. Une raquette vue de trois quarts remplace le curseur :
il faut garder la balle en l'air le plus longtemps possible (ça accélère un peu à chaque jongle).
Si elle tombe, un clic pour resservir ; le record est gardé dans le navigateur. Échap pour quitter.

## Projets d'alternance (Inu Studio)
Choisis la catégorie « Alternance » quand tu ajoutes un projet : il apparaît en cassette corail, avec un filtre « Alternance » dédié, et ses images rejoignent le globe.
Conseil : un projet par client (EVA Bordeaux-Bègles, Birds Finance…), rôle « Directeur artistique (alternance) », client = le nom de la marque, puis tes visuels et vidéos dans les médias.

## Style graphique des décors (à choisir)

Les décors 3D passent par un filtre de style (`js/style.js`). Le logo et les images de la galerie restent nets par-dessus.
Pour essayer un style, ajouter à l'adresse : `?style=anime`, `?style=aquarelle`, `?style=pixel` ou `?style=brut` (sans filtre).
Le style par défaut se règle dans `js/stage.js` (aujourd'hui : pixel, rendu comme sur un téléviseur cathodique : faisceau, lignes de balayage, phosphores RVB).

## Écran de chargement

Amorce de film : décompte 5 → 1 avec balayage circulaire (au moins 2 s), puis le logo apparaît et le moniteur s'allume.

## Transitions

- Lac → chambre : la caméra recule par la fenêtre, le logo entre derrière nous. Le logo respecte la profondeur : il passe derrière les murs.
- Chambre → court : l'écran du bureau montre le court en direct (même caméra que le plan suivant). On plonge dedans jusqu'à ce qu'il remplisse le cadre, puis on bascule sur le vrai court : la coupe ne se voit pas. Le logo file dans l'écran et réapparaît sur le court.
- Galerie : le logo reste au centre du globe.

## Mini-jeu (« ace » ou trois clics sur le logo)

La raquette amortit la balle : il faut donner un petit coup vers le haut à chaque rebond, sinon la balle s'arrête et c'est perdu. La raquette penche quand on la déplace de côté et envoie la balle de travers.
