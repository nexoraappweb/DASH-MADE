# DASHMADE — Rapport d'audit (phase 1, avant toute modification)

> Document d'origine conservé tel quel : il décrit le projet **avant** la refonte v2. Les problèmes listés ici ont été traités (voir `README.md` et `docs/RAPPORT-TESTS.md`).

Audit réalisé le 8 décembre 2026 sur le ZIP fourni `DASH-MADE-main` (20 fichiers, 140 Ko), sans modifier aucun fichier.

## 1. Ce que contient réellement le projet

| Élément | Constat |
|---|---|
| Pages HTML | 11 « coquilles » vides (`index`, `creations`, `realisations`, `realisation`, `personnalisations`, `prestations`, `sur-mesure`, `comment-ca-marche`, `faq`, `contact`, `admin`). Tout le contenu est généré en JavaScript. |
| CSS | `css/style.css` (78 lignes minifiées), `css/admin.css` (16 lignes). Polices Google (Bricolage Grotesque, DM Sans) chargées depuis Google. |
| JavaScript | `js/data.js` (contenus de départ), `js/store.js` (stockage localStorage + fausse connexion), `js/api.js` (envoi des formulaires), `js/app.js` (site public), `js/admin.js` (administration). Code minifié à la main, sans dépendance. |
| Images | **Aucune image.** Les visuels sont des rectangles CSS marqués « Démo ». |
| Dépendances | Aucune (pas de `package.json`). |
| Tests | `tests/test_navigateur.py` (Playwright Python, 45 vérifications). |
| SQL / Supabase | **Aucun fichier SQL, aucune migration, aucun client Supabase, aucune URL ni clé.** |

## 2. Vérification Supabase (priorité)

**Conclusion : le ZIP ne contient aucune connexion Supabase, ni réelle ni partielle.**

- Aucun chargement de la bibliothèque `@supabase/supabase-js`, aucun `createClient`, aucune URL `*.supabase.co`, aucune clé.
- `js/store.js` écrit tout dans `localStorage` (clés `dm:categories`, `dm:offers`, `dm:realisations`, `dm:requests`, `dm:settings`).
- `js/api.js` enregistre les demandes clients dans ce même `localStorage` : **aucune demande n'arrive chez vous**.
- Le README annonce des fonctions `API.configured`, `listCreations`, `createOrder`, `signIn` : **elles n'existent pas dans le code**. Le message d'erreur `NOT_CONNECTED` n'est jamais déclenché.
- Il n'y a donc ni tables, ni colonnes, ni relations, ni buckets Storage, ni politiques RLS, ni fonctions à vérifier côté projet.

**Ce que j'ai pu vérifier sur votre compte Supabase (lecture seule, rien modifié) :**

| Projet | État | Constat |
|---|---|---|
| BIG MARKET 38 | Actif | Projet d'un **autre site** : tables `contenu`, `contenu_historique`, `admins`, bucket `photos`. Aucune table DASHMADE. J'y ai seulement lu la structure (politiques, fonctions `prive.est_admin()`, `prive.limiter_inscriptions()`) pour reproduire le même schéma de connexion, à votre demande. |
| « … 's Project » (projet par défaut de votre compte) | **En pause** | Impossible à inspecter sans le réactiver. Je ne l'ai pas réactivé. Je ne sais pas s'il était destiné à DASHMADE. |

**Non vérifiable** : tout projet Supabase DASHMADE éventuel hors de ce compte, et le contenu du projet en pause.

## 3. Fonctionnalités

### Opérationnelles (dans ce navigateur uniquement)
- Navigation entre les 10 pages publiques, menu mobile (burger), lien actif.
- Catalogue : 8 créations de départ, recherche, filtre par style, tri (nom, prix).
- Fenêtre de détail d'une création (boîte de dialogue, pas de page dédiée).
- Portfolio : filtre par catégorie, page de détail avec galerie.
- FAQ en accordéon ; tableau des compatibilités CarPlay (honnête sur les limites d'Apple).
- Formulaires sur mesure et contact : validation, pré-remplissage depuis une création / formule / réalisation.
- Administration : tableau de bord, CRUD réalisations / catalogue / catégories, ordre (↑↓), publier/dépublier, activer/désactiver, demandes (recherche, filtre, statut, suppression), titre et texte d'accueil, FAQ, paramètres (nom, couleur, logo, favicon, coordonnées, réseaux, mentions).
- Les modifications de l'admin apparaissent sur le site public **du même navigateur**.

### En démonstration seulement
- **Connexion admin** : un bouton « Entrer en mode démonstration », aucune authentification.
- **Données** : `localStorage`, non partagées entre appareils, perdues si l'historique du navigateur est vidé.
- **Demandes clients** : jamais transmises ; seul le visiteur qui les a envoyées les « voit ».
- **Images d'inspiration** : seuls les noms de fichiers sont gardés, les fichiers ne sont jamais envoyés.
- **Visuels** : rectangles CSS « Démo ».
- **Prix** : tous à `null` (« Sur devis » / « Tarif à définir »).

### Incomplètes ou absentes
- Formules (prestations), étapes, tableau de compatibilités, « ce que vous recevez » : **codés en dur**, non modifiables dans l'admin.
- Textes des pages autres que l'accueil : non modifiables. Boutons et destinations : non modifiables. Sections : ni masquables ni réorganisables.
- Catégories : seulement nom et type (pas de description, image, visibilité).
- Pas de page produit (URL partageable), pas de prix barré, pas de promotion structurée.
- Pas de médiathèque, pas de texte alternatif, pas de réutilisation d'image.
- Pas de brouillon/aperçu/publication pour les contenus ; pas d'alerte « modifications non enregistrées ».
- Pas de note interne sur les demandes ; affichage brut des champs (`prenom`, `vehicule`…).
- Pas de page mentions légales ; coordonnées affichées « À renseigner » au public.
- Pas d'export/sauvegarde des données.

## 4. Bugs constatés (reproduits par test automatisé)

1. **Catégorie créée depuis l'admin sans visuel** : son style vaut `--g:undefined` ; la carte catégorie de l'accueil est vide/transparente.
2. **Suppression d'une catégorie utilisée** autorisée sans avertissement : 3 créations deviennent orphelines et s'affichent avec la catégorie « — ».
3. Le README décrit des fonctions inexistantes (voir §2).
4. Les images des réalisations/créations sont stockées en Base64 dans `localStorage` (limite ~5 Mo) : au-delà de quelques photos, l'enregistrement échoue (« stockage plein »).
5. Capture pleine page : les sections animées (`.rv`) restent invisibles tant qu'elles ne sont pas parcourues (dépendance totale à l'animation d'apparition).
6. Le pré-remplissage du formulaire écrase l'information « formule » si une « réalisation » est aussi passée dans l'URL.
7. La catégorie de type « Service » existe dans l'admin mais n'est utilisée nulle part.
8. Les erreurs JS remontées par le test d'origine ne viennent que du chargement des polices Google (aucune erreur de code).

## 5. Problèmes d'architecture
- Code minifié à la main : difficile à maintenir et à relire.
- Données de départ dispersées (`data.js`) et partiellement dupliquées dans `store.js`.
- Toutes les données sont chargées de façon synchrone au démarrage : incompatible tel quel avec une base distante (asynchrone).
- Aucune notion d'ordre (`position`) en base : l'ordre dépend de la position dans un tableau.
- Polices chargées depuis Google (dépendance externe, question RGPD en Europe).

## 6. Problèmes de sécurité
- **Administration ouverte à tous** (aucune authentification, aucune protection serveur). Sans conséquence aujourd'hui car tout reste dans le navigateur du visiteur, mais **bloquant** pour une mise en ligne avec base de données.
- Plusieurs valeurs sont insérées dans la page sans échappement (noms de catégories, mentions légales, titres de formules) : sans risque en localStorage, mais **faille XSS** dès que ces données viendront d'une base.
- Les liens de réseaux sociaux acceptent n'importe quel protocole (ex. `javascript:`).
- Aucune protection anti-spam sur les formulaires (sans objet tant qu'ils n'envoient rien).

## 7. Risques pour les données existantes
- Les seules données existantes sont dans le `localStorage` du ou des navigateurs où l'admin de démo a été utilisé. Elles ne sont sur aucun serveur.
- **Précaution prise dans la nouvelle version** : les anciennes clés `dm:*` ne sont jamais modifiées ni supprimées. Elles sont lues une fois et converties vers le nouveau format (`dm2:*`), et peuvent être exportées puis importées dans Supabase.

## 8. Améliorations nécessaires (traitées dans la refonte)
Voir le README et le rapport final : refonte visuelle boutique, page produit, administration complète des pages/sections/boutons, prestations/FAQ/étapes/compatibilités administrables, médiathèque, brouillons + aperçu + publication, demandes réellement enregistrées, connexion Supabase (code + SQL), protection RLS côté serveur, correction des bugs ci-dessus.

## 9. Tests d'origine exécutés (état de départ)
Le test d'origine a été porté à l'identique en Playwright Node (l'environnement n'autorisait pas l'installation de Playwright Python) et exécuté sur le projet non modifié :
- 43 vérifications réussies sur 45.
- 2 « échecs » (« 0 erreur JS ») dus uniquement au blocage volontaire des polices Google par le test, pas à une erreur de code.
- Aucun débordement horizontal à 390 px sur les 11 pages.
