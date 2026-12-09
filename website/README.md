# DASHMADE — boutique de créations CarPlay (v2)

Site vitrine et boutique de créations CarPlay (fonds d'écran, widgets, mises en page),
avec une **administration complète** : tout se modifie sans toucher au code ni à du JSON.

- Site statique : HTML + CSS + JavaScript, **aucune compilation**, aucune dépendance à installer pour le site.
- Données : **Supabase** (base PostgreSQL + stockage des images + connexion de l'administrateur),
  ou **mode démonstration local** tant que Supabase n'est pas branché.
- Polices hébergées dans le projet (`assets/fonts`) : plus d'appel à Google Fonts.

> **DASHMADE v3** : ce site fait désormais partie d'un ensemble avec l'application iPhone et ses widgets CarPlay
> (voir [`../README.md`](../README.md)). Seul ajout au site : un bloc « Widget CarPlay dans l'app DASHMADE » sur la fiche
> d'une création, **masqué par défaut** (`appIphone.afficherModeles` dans `js/config.js`), alimenté par
> `js/modeles-widgets.js` (généré depuis `shared/modeles-widgets.json`, ne pas modifier à la main).

> Documents joints : [`SUPABASE.md`](SUPABASE.md) (mise en service pas à pas),
> [`docs/RAPPORT-TESTS.md`](docs/RAPPORT-TESTS.md) (résultats des tests),
> [`docs/RAPPORT-AUDIT.md`](docs/RAPPORT-AUDIT.md) (audit du projet d'origine, avant modification).

---

## 1. Lancer le site

Le site doit être servi par un serveur web (les navigateurs bloquent certaines fonctions en `file://`).

**Sur votre ordinateur**, dans le dossier du projet :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000          (site public)
#        et   http://localhost:8000/admin.html (administration)
```

(ou `npx serve .`, ou l'extension « Live Server » de VS Code).

**En ligne** : déposer tout le dossier tel quel sur n'importe quel hébergement statique
(GitHub Pages, Netlify, Vercel, OVH, o2switch…). Aucun réglage serveur n'est nécessaire.
Les dossiers `tests/`, `docs/` et `supabase/` ne sont pas utilisés par le site et peuvent ne pas être mis en ligne.

> Le projet n'a été ni publié, ni poussé sur GitHub : c'est vous qui décidez quand et où le mettre en ligne.

## 2. Les deux modes de fonctionnement

| | Mode démonstration (par défaut) | Mode Supabase |
|---|---|---|
| Activation | `js/config.js` laissé vide | URL + clé publique renseignées dans `js/config.js` |
| Où sont les données | dans **ce navigateur** (localStorage + IndexedDB pour les images) | dans votre base Supabase, partagées par tous les visiteurs |
| Connexion admin | bouton « Entrer en mode démonstration » — **aucune sécurité** | e-mail + mot de passe (Supabase Auth), vérifiés par le serveur |
| Demandes des visiteurs | restent dans le navigateur du visiteur | enregistrées en base, photos dans un espace privé |
| Usage | essayer, préparer le contenu, faire une démonstration | **mise en ligne réelle** |

Le mode démonstration affiche un bandeau d'avertissement dans l'administration.
**Ne mettez pas le site en ligne pour de vrai sans brancher Supabase** : en mode démonstration,
n'importe qui peut ouvrir `admin.html` (mais ne modifie que son propre navigateur).

Brancher Supabase : suivre [`SUPABASE.md`](SUPABASE.md). Le contenu préparé en mode démonstration se
transfère avec **Administration > Données et sauvegarde > Télécharger la sauvegarde**, puis, une fois connecté à Supabase,
**Choisir un fichier .json** sur la même page.

## 3. Pages du site public

| Page | Fichier | Contenu |
|---|---|---|
| Accueil | `index.html` | bannière, catégories, créations à la une, formules, réalisations, fonctionnement, FAQ, appel à l'action (sections réordonnables/masquables) |
| Catalogue | `creations.html` | recherche, filtre par catégorie, tri, filtres conservés dans l'adresse |
| Fiche produit | `creation.html?id=…` | galerie, prix / prix barré / promotion, ce qui est personnalisable, ce qui est inclus, barre d'achat collante sur mobile, créations similaires |
| Réalisations | `realisations.html`, `realisation.html?id=…` | portfolio filtrable, fiche avec visionneuse plein écran |
| Personnalisations | `personnalisations.html` | ce que CarPlay permet réellement (tableau honnête des limites d'Apple) |
| Prestations | `prestations.html` | formules, avantages, inclus, bouton vers le formulaire pré-rempli |
| Sur mesure | `sur-mesure.html` | formulaire de demande avec jusqu'à 5 images d'inspiration |
| Comment ça marche | `comment-ca-marche.html` | étapes |
| FAQ | `faq.html` | recherche instantanée |
| Contact | `contact.html` | formulaire de contact, coordonnées, réseaux |
| Mentions légales | `mentions-legales.html` | texte modifiable dans l'admin |

Toutes les pages sont adaptées à l'iPhone (menu tiroir, champs en 16 px pour éviter le zoom automatique,
aucun débordement horizontal), et les animations sont coupées si l'appareil demande à réduire les animations.

## 4. Utiliser l'administration (`admin.html`)

Menu de gauche (tiroir sur téléphone) :

- **Tableau de bord** : demandes à traiter, brouillons en attente, chiffres clés, raccourcis.
- **Demandes** : liste filtrable (statut, type, recherche). Statuts : *Nouvelle, En cours, En attente du client,
  Terminée, Refusée*. Note interne, images jointes (liens sécurisés temporaires en mode Supabase), suppression.
- **Pages et sections** : chaque page est une liste de sections. Modifier les textes, boutons (destination choisie dans
  la liste des pages), images ; masquer, ajouter, déplacer une section ; référencement (titre d'onglet, description).
  Les sections principales peuvent être masquées mais pas supprimées ; « Contenu d'origine » rétablit la page de départ.
- **Catalogue** (créations), **Catégories**, **Prestations** (formules), **Réalisations**, **FAQ**,
  **Étapes de commande**, **Possibilités CarPlay** : ajout, modification, duplication, ordre (↑ ↓), mise en avant, masquage.
  Une catégorie utilisée ne peut pas être supprimée (proposition de la masquer à la place ; la base le refuse aussi).
- **Informations générales** : nom de la boutique, logo, favicon, couleur, coordonnées, réseaux sociaux,
  bandeau d'annonce, menu, pied de page, mentions légales.
- **Médiathèque** : import d'images (optimisées automatiquement en WebP), texte alternatif, liste des endroits
  où une image est utilisée, remplacement partout, avertissement avant suppression d'une image utilisée.
- **Données et sauvegarde** : « Télécharger la sauvegarde » (contenus + images en un fichier JSON),
  « Choisir un fichier .json » pour importer (**non destructif** : n'efface rien),
  « Installer le contenu de départ manquant ».

**Brouillon, aperçu, publication** (barre d'actions en bas de chaque fiche) :

- *Brouillon* : la modification est enregistrée, mais rien ne change pour les visiteurs.
- *Aperçu* : ouvre le site tel qu'il sera publié (réservé à l'administrateur connecté).
- *Publier* : la version devient publique et le brouillon disparaît. *Abandonner le brouillon* revient à la version en ligne.
- Une alerte prévient si vous quittez une fiche avec des modifications non enregistrées.

## 5. Structure des fichiers

```
*.html                     pages (coquilles : le contenu est généré par js/app.js)
admin.html                 administration
css/style.css              site public (design boutique 2D)
css/admin.css              administration
js/config.js               ⚙ URL Supabase + clé PUBLIQUE (anon/publishable) — vide = mode démonstration
js/data.js                 contenu de départ (catégories, créations, formules, FAQ, étapes, pages…)
js/store.js                couche de données unique : mode local OU Supabase, brouillons, images, sauvegarde
js/ui.js                   petits outils d'interface partagés (échappement, notifications, boîtes de dialogue)
js/app.js                  rendu du site public
js/admin.js                administration
js/vendor/supabase.js      bibliothèque officielle supabase-js 2.120.0 (incluse, pas de CDN)
assets/                    favicon, polices (licences OFL incluses)
supabase/migrations/       migration SQL à exécuter vous-même dans Supabase
supabase/02_contenu_de_depart.sql   contenu de départ (facultatif)
supabase/outils/           script qui régénère 02_contenu_de_depart.sql depuis js/data.js
tests/                     tests automatisés (voir §7)
docs/                      rapports (audit, tests)
```

`js/api.js` (v1) n'existe plus : son rôle (envoi des formulaires) est assuré par `js/store.js`.

## 6. Reprise des données de la version 1

Si l'ancienne administration (v1) a été utilisée dans un navigateur, ses données (clés `dm:*`) sont
**lues et converties automatiquement** au premier chargement de la v2 dans ce même navigateur
(images base64 déplacées vers IndexedDB). Les anciennes clés ne sont **ni modifiées ni supprimées**.

## 7. Tests automatisés

Deux suites, qui ne contactent **aucun** projet Supabase réel :

```bash
cd tests
npm install                    # PGlite (PostgreSQL en WebAssembly) + Playwright
npm run installer-navigateur   # télécharge Chromium pour Playwright (une seule fois)
npm run test:sql               # migration + politiques RLS sur un vrai PostgreSQL 17 (57 tests)
npm run test:site              # site + admin sur ordinateur, iPad Mini, iPhone 13 + Supabase émulé (147 tests)
```

Résultats détaillés : [`docs/RAPPORT-TESTS.md`](docs/RAPPORT-TESTS.md).
`tests/test_navigateur.py` est l'ancien test de la v1, conservé mais obsolète (il vise l'ancienne administration).

## 8. Sécurité — à retenir

- `js/config.js` ne doit contenir que la clé **publique** (anon / publishable). **Jamais** la clé `service_role` ni une clé `secret`.
- La sécurité repose sur le serveur : politiques RLS, fonction `prive.est_admin()`, inscriptions fermées
  par un déclencheur, buckets avec règles d'accès. Masquer un bouton dans l'interface n'est jamais la seule protection.
- Tous les textes saisis sont affichés comme du texte (pas d'exécution de code HTML) ; les liens `javascript:` sont refusés.

## 9. À vérifier avant l'ouverture

- Les informations sur CarPlay (tableau des possibilités, FAQ) décrivent iOS 26 : à revérifier avant le lancement.
- Les visuels de départ sont des illustrations CSS : remplacez-les par vos images depuis l'administration.
- Les prix de départ sont vides (« Sur devis ») : à renseigner dans le catalogue et les formules.
- Mentions légales, coordonnées et réseaux : à compléter dans **Informations générales**.
