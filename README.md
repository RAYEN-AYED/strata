# Strata — Dessiner l'espace, avant de le bâtir.

Projet vitrine du 7 décembre 2026 : le site d'un studio d'architecture et d'intérieur, avec ses réalisations, un planificateur de pièce, une estimation de budget en direct et une prise de rendez-vous (studio, projets, lieux et chiffres fictifs).

## Ouvrir
Double-cliquez sur `index.html`. Aucun serveur, aucune connexion ni clé API n'est nécessaire : les polices sont dans `fonts.css`, le moteur 3D (Three.js, licence MIT) dans `vendor/` et les rendus des projets dans `img/`.

## Fonctions
- **Maquette 3D interactive** : la Maison Atlas se construit sous vos yeux (terrain, socle, murs, vitrages, étage, toiture, bassin, jardin) avec soleil, ombres douces et reflets ; on la fait tourner au glisser (souris ou doigt) ou aux flèches du clavier, et le bouton « Reconstruire » relance le chantier.
- **Accueil** : compteurs animés, bandeau défilant.
- **Réalisations** : 9 projets en rendu 3D réaliste (maquettes modélisées dans `house3d.js` : béton, bois, brique, verre, eau, végétation), filtres par catégorie, recherche instantanée insensible aux accents avec surlignage, tri (récent, surface, nom), état vide avec réinitialisation, raccourci `/`.
- **Fiche projet** : modale avec comparateur **plan au trait ↔ rendu 3D** pris du même point de vue (glisser, toucher ou clavier), fiche technique, projet précédent / suivant (flèches), Échap et focus piégé.
- **Planificateur 3D** : une vraie pièce en 3D (sol, murs, fenêtre, porte, lumière du jour, ombres). Catalogue de 37 objets en 6 catégories (salon, cuisine & repas, chambre, bureau, salle de bain, déco & lumière) avec vignettes 3D, recherche et ajout au clic ou par glisser-déposer dans la vue. Chaque partie d'un meuble a sa matière (tissus, velours, cuirs, bois, métaux, pierres et marbres, laques, céramiques, verres, linge, tapis…) et le prix suit. Déplacement à la souris, au doigt, au clavier ou avec les flèches ; rotation par 45°, duplication, suppression, collisions évitées, objets muraux qui glissent le long des murs avec hauteur de pose réglable. Pièce réglable (largeur, profondeur, hauteur, sol, murs), 5 modèles prêts (salon, chambre, cuisine & repas, bureau, salle de bain), liste des objets avec budget mobilier, grille de 50 cm, capture PNG et sauvegarde automatique. Vues 3D, dessus, face et **360° immersif** (on se tient dans la pièce et on regarde tout autour), rotation libre sur toute la sphère, zoom et rotation automatique.
- **Estimation** : type de projet, surface, gamme et options ; budget animé, fourchette, durée, prix au m² et anneau de répartition. Le bouton « Recevoir ce devis » pré-remplit le formulaire de rendez-vous.
- **Méthode** : 5 étapes en onglets accessibles (flèches, Début, Fin) avec barre de progression.
- **Rendez-vous** : formulaire validé (nom, e-mail, téléphone facultatif, date à partir de demain hors dimanche, message de 20 caractères minimum), récapitulatif en modale.
- **Thème clair / sombre** mémorisé, menu mobile, lien d'évitement, animations réduites si le système le demande.

## Tests
```
pip install playwright
python -m playwright install chromium
python tests/test_e2e.py
```
23 scénarios lancés en desktop (1440×900) et en mobile (390×844). Résultats : `tests/RESULTATS.md`.
