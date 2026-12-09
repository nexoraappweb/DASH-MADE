# DASHMADE v2 — Rapport de tests

Date : 8 décembre 2026. Tous les tests ont été exécutés réellement dans l'environnement de développement,
sur la version livrée. **Aucun projet Supabase réel n'a été utilisé** : ni le vôtre, ni un autre.

## Synthèse

| Suite | Résultat | Moteur |
|---|---|---|
| SQL et sécurité RLS (`tests/supabase/test-sql-rls.cjs`) | **57 / 57 réussis** | PostgreSQL 17.5 (PGlite 0.3.15) ; vérifié aussi sur PostgreSQL 19.0 (PGlite 0.6.2) et 16.4 (PGlite 0.2.17) |
| Navigateur (`tests/test-navigateur.cjs`) | **147 / 147 réussis** en 63 s | Chromium 158 (Playwright 1.63), Node.js 22 |
| Test de mutation (failles injectées volontairement) | **3 failles sur 3 détectées** | voir plus bas |
| Requêtes de vérification de `SUPABASE.md` | exécutées, résultats conformes au guide | PostgreSQL 17.5 |

- **Échecs : aucun** sur la version livrée.
- Les réglages d'affichage : ordinateur 1366 × 900, tablette **iPad Mini** (768 × 1024), **iPhone 13** (390 × 664, écran tactile, Safari mobile simulé par Chromium).

## Comment sont faits ces tests

- **SQL / RLS** : la migration est exécutée sur un vrai moteur PostgreSQL (PGlite, PostgreSQL compilé en WebAssembly),
  précédée d'une imitation minimale de l'environnement Supabase (`tests/supabase/environnement-supabase-simule.sql` :
  rôles `anon` / `authenticated`, schémas `auth` et `storage`, fonction `auth.uid()`). Chaque test se connecte
  **avec le rôle réel** (visiteur, compte non autorisé, administrateur) : les politiques RLS s'appliquent vraiment.
  Ce fichier d'imitation sert uniquement aux tests : **il ne doit jamais être exécuté dans Supabase**.
- **Navigateur** : Playwright pilote Chromium sur les pages réelles du projet.
  - Partie A : mode démonstration (site public + administration complète).
  - Partie B : reprise des données de la v1.
  - Partie C : **mode Supabase émulé** — le vrai client `supabase-js` du site parle à un émulateur
    (`tests/supabase/emulateur-supabase.cjs`) qui exécute chaque requête sur PostgreSQL avec la migration DASHMADE,
    sous le rôle du visiteur ou de l'administrateur. Les refus de sécurité viennent donc de la base, pas de l'interface.

## Détail — SQL et sécurité (57 tests)

| Groupe | Résultat | Ce qui est vérifié |
|---|---|---|
| Garde-fou | 2/2 | La migration refuse un projet contenant une table du même nom avec une autre structure, et n'y crée rien. |
| Installation | 7/7 | Base vierge ; migration relancée 2 fois (idempotente, sans doublon de règles) ; contenu de départ exécuté 2 fois (12 catégories, 8 créations, 3 formules, 9 FAQ, 6 étapes, 6 possibilités) ; RLS active sur les 11 tables ; buckets `medias` public / `demandes` privé. |
| Comptes et inscriptions | 7/7 | Seule l'adresse autorisée peut créer un compte (casse ignorée) ; `dashmade_est_admin()` faux pour visiteur et compte non autorisé, vrai pour l'admin ; `prive.admins` illisible par tous via l'API. |
| Lecture publique | 9/9 | Créations hors ligne, réalisations en brouillon, catégories masquées invisibles ; brouillons, médiathèque et demandes illisibles par un visiteur ; un compte non autorisé n'a pas plus de droits qu'un visiteur ; l'admin voit tout. |
| Écriture du contenu | 12/12 | Visiteur et compte non autorisé : ajout, modification, suppression refusés ; admin : ajout, mise à jour, ordre, pages, brouillons, suppression ; catégorie utilisée non supprimable ; lien `javascript:` refusé ; valeurs invalides refusées ; date de modification automatique. |
| Demandes clients | 11/11 | Envoi visiteur avec fichier ; statut, note interne et date imposés par le serveur ; fichier hors du dossier de la demande refusé ; plus de 5 fichiers refusé ; e-mail invalide refusé ; 4ᵉ demande en 10 min avec la même adresse refusée ; visiteur incapable de relire ou modifier une demande ; admin : lecture, statut, note, suppression. |
| Stockage des fichiers | 9/9 | Dépôt d'image visiteur dans le dossier d'une demande ; 6ᵉ fichier refusé ; dossier invalide refusé ; fichier non image refusé ; médiathèque interdite au visiteur et au compte non autorisé ; fichiers des demandes non listables ; admin : ajout, lecture, suppression. |

### Test de mutation (les tests détectent-ils vraiment une faille ?)

Sur une **copie** de la migration (le fichier livré n'a pas été modifié), trois failles ont été injectées :

1. créations hors ligne rendues lisibles par tout le monde ;
2. suppression du forçage du statut et de la note interne des demandes ;
3. suppression de la limite de 5 fichiers par demande.

Résultat : **52/57**, les 5 tests concernés échouent. Les 3 failles sont détectées. Pour la faille 2, la politique RLS
bloque encore le statut falsifié : c'est la double protection prévue. Le fichier livré, testé juste après, passe **57/57**.

## Détail — Navigateur (147 tests)

| Groupe | Résultat |
|---|---|
| Site public — ordinateur 1366 px (12 pages + admin) : affichage sans erreur JS ni débordement horizontal | 13/13 |
| Site public — iPad Mini (mêmes pages) | 13/13 |
| Site public — iPhone 13 (mêmes pages) | 13/13 |
| Site public — contenus et interactions : accueil, catalogue (recherche, filtre, tri, état dans l'URL, aucun résultat), fiche produit, prestations, personnalisations, FAQ (recherche), étapes, mentions, liens internes, **animations désactivées en « réduire les animations »** | 13/13 |
| iPhone : menu tiroir (fermeture Échap), barre d'achat collante, champs en 16 px (pas de zoom iOS) | 3/3 |
| Formulaires publics : erreurs sur champs obligatoires, envoi avec 2 images, fichier non image refusé, contact, piège anti-robot | 5/5 |
| Admin — connexion démo et tableau de bord | 2/2 |
| Admin — demandes : filtres, recherche, détail lisible, images jointes, statut et note persistants, suppression | 4/4 |
| Admin — catalogue : création avec 2 images (WebP), prix/promo, image principale, **brouillon / aperçu / publication / abandon**, alerte modifications non enregistrées, champ obligatoire, masquer / mettre en avant / réordonner / dupliquer / supprimer | 11/11 |
| Admin — catégories : catégorie utilisée non supprimable (proposition de la masquer), création/suppression | 2/2 |
| Admin — réalisations (photos, étiquettes, visionneuse, dépublication), FAQ, formules, étapes, possibilités | 6/6 |
| Admin — pages et sections sans JSON : brouillon, bouton et destination, masquer / ajouter / déplacer une section, contenu d'origine, référencement | 5/5 |
| Admin — informations générales : coordonnées, bandeau, menu ; réseau social invalide refusé | 2/2 |
| Admin — médiathèque : utilisations, avertissement avant suppression, texte alternatif, réutilisation comme logo | 4/4 |
| Admin — sauvegarde : export, import non destructif, persistance, **code HTML affiché comme texte**, lien `javascript:` non cliquable, aucune erreur JS, déconnexion | 7/7 |
| Admin sur iPhone 13 : tiroir, aucun débordement sur 9 écrans, barre d'actions visible, boutons tactiles ≥ 40 px, aucune erreur JS | 13/13 |
| Reprise des données v1 : textes, offre et image base64, réalisation/FAQ/demande converties ; **clés `dm:*` d'origine intactes**, conversion unique | 4/4 |
| Supabase émulé — mise en place : base + migration + compte admin ; compte non autorisé refusé par la base | 2/2 |
| Supabase émulé — site public : lecture en base, élément hors ligne invisible, écriture visiteur refusée par le serveur, formulaire avec image (table `demandes` + bucket privé), coupure réseau (dernière version + bandeau, page d'erreur avec « Réessayer », saisie conservée) | 7/7 |
| Supabase émulé — administration : connexion e-mail/mot de passe, mauvais mot de passe, compte non autorisé, mot de passe oublié, lien signé pour les images des demandes, création avec image dans `medias`, brouillon en base, publication, page d'accueil, ordre/masquage, catégorie protégée par la base, suppression image et demande, import d'une sauvegarde démo, écriture refusée hors admin, déconnexion | 18/18 |

## Défauts trouvés par les tests puis corrigés

| Défaut | Correction |
|---|---|
| Administration : erreur au rechargement avec une session ouverte (« Cannot access 'NAV' before initialization ») | Démarrage déplacé après toutes les déclarations |
| Saisie d'étiquettes : ajout en double et erreur d'affichage | Gestion du clavier et de la perte de focus corrigée |
| Liste réaffichée après avoir quitté l'écran (erreur JS) | Vérification de présence avant réaffichage |
| Aperçu ouvert dans un nouvel onglet : session démo perdue | Session démo conservée dans le stockage local du navigateur |
| Fiches introuvables sans titre principal (accessibilité) | Titre ajouté |
| iPhone : texte des boutons secondaires invisible après un toucher | Effet de survol neutralisé sur écrans tactiles |
| Conflits de styles entre site et admin (grilles, boutons, badges) ; icône de recherche sur le texte ; espace vide en haut de l'admin mobile | Classes renommées, marges corrigées |
| SQL : boucle de création des règles invalide | Corrigée |
| PostgreSQL récent : code d'erreur de clé étrangère différent (23001 au lieu de 23503) | Les deux codes sont reconnus, message clair conservé |
| Page « Données » : noms techniques des tables affichés | Libellés en français |

## Non réalisable dans cet environnement

- **Exécution sur votre vrai projet Supabase** : aucun projet DASHMADE n'existe, et vous avez demandé à exécuter le SQL vous-même.
- **Vrai iPhone / Safari (WebKit)** : simulé par Chromium avec le profil iPhone 13 (taille, écran tactile, densité). Firefox et WebKit n'ont pas été lancés.
- **Réception réelle de l'e-mail** « mot de passe oublié » : seule la demande d'envoi est vérifiée.
- **Mise en ligne** sur un hébergeur : non faite (aucune publication, aucun commit, aucun push).
- **Performance réseau réelle** (temps de chargement depuis Supabase, images distantes).

## À vérifier sur votre projet Supabase après installation

1. La migration s'exécute dans **SQL Editor** sans erreur, en particulier la création du déclencheur sur `auth.users`
   et l'insertion des buckets dans `storage.buckets` (droits du rôle `postgres` de Supabase ; la même fonction
   `prive.limiter_inscriptions()` existe déjà sur votre projet BIG MARKET 38, constaté en lecture seule).
2. **Envoi d'une image depuis le formulaire public** : la règle de dépôt suppose, comme l'indique la documentation Supabase,
   qu'un dépôt sans remplacement n'exige que le droit d'ajout (INSERT). À confirmer avec une vraie demande de test.
3. La création d'un compte avec une autre adresse est bien refusée.
4. Le lien de réinitialisation du mot de passe ramène sur `admin.html` (réglage **Redirect URLs**).
5. Les limites de taille des buckets (10 Mo / 8 Mo) ne dépassent pas la limite globale de votre offre (Storage > Settings).
6. Les requêtes de vérification de `SUPABASE.md` donnent les résultats attendus.

## Relancer les tests

```bash
cd tests
npm install
npm run installer-navigateur          # Chromium pour Playwright, une seule fois
npm run test:sql                      # 57 tests SQL/RLS
npm run test:site                     # 147 tests navigateur
node test-navigateur.cjs --json resultats.json --shots captures   # options : résultats JSON, captures d'écran
```

L'ancien test Python de la v1 (`tests/test_navigateur.py`) est conservé tel quel, mais il vise l'ancienne
administration, qui n'existe plus : il échouera sur la v2. Ce qu'il vérifiait est repris et étendu par
`tests/test-navigateur.cjs`. Vous pouvez le supprimer si vous le souhaitez.
