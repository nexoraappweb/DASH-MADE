# Dashmade — site boutique CarPlay (v1, sans Supabase)
Nom de marque provisoire : modifier `SITE.brand` dans `js/data.js`.
## Lancer
Ouvrir `index.html`, ou : `python3 -m http.server` puis http://localhost:8000. Hébergeable tel quel (GitHub Pages…). Polices Google : connexion requise (repli système sinon).
## Structure
- `*.html` : 8 pages (coquilles) · `css/style.css` · `js/data.js` (contenus, prix, coordonnées) · `js/app.js` (composants et logique) · `js/api.js` (couche données, à brancher)
## Modifier
- Prix : champ `price` (créations, formules) ; `null` = « Sur devis » / « À définir ».
- Coordonnées et réseaux : `SITE.contact`, `SITE.social`. Nouvelle création : ajouter un objet à `CREATIONS`.
## Pour Supabase plus tard
Formulaires (`API.submit`), catalogue (`listCreations`), commandes (`createOrder`), comptes clients (`signIn`), liaison avec l'application pro. Tant que `API.configured=false`, les formulaires affichent honnêtement qu'aucun envoi n'a lieu.
## À vérifier avant ouverture
Les affirmations sur CarPlay (`COMPAT`, `FAQ`) reposent sur iOS 26 ; les revérifier avant lancement. Visuels = illustrations CSS de démonstration.

# Phase 2 — Administration
## Accès
Ouvrir `admin.html` puis « Entrer en mode démonstration ». **Il n'y a aucune vraie authentification** : la page n'est pas sécurisée. Ne pas mettre en ligne tel quel. Prévu : Supabase Auth (remplacer `Auth` dans `js/store.js`).
## Fonctionnement
- `js/store.js` : couche de données centralisée (`Store`, `Auth`). **Temporaire** : localStorage, propre à ce navigateur, non synchronisé entre appareils, limité à quelques Mo (les images sont réduites à 900 px). Pour Supabase : réimplémenter `Store.list/save/upsert/remove/move` et `Auth`.
- `js/admin.js` : tableau de bord, réalisations, catalogue, catégories, demandes, contenu, paramètres.
- Le site public lit le même `Store` : toute modification apparaît au rechargement de la page publique (même navigateur).
- Les demandes envoyées depuis le site sont stockées localement (non transmises à un serveur).
## Tests
`tests/test_navigateur.py` (Playwright) : `python3 -m http.server 8123` puis `python3 tests/test_navigateur.py`.
## Pas encore fait
Édition des boutons/destinations et des visuels de sections, textes des pages de présentation (hors accueil et FAQ), export/import des données.
