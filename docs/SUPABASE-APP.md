# DASHMADE — Supabase et l'application iPhone : ce qui est prêt, ce qu'il faudra plus tard

> **Rien n'a été fait sur votre compte Supabase.**
> - Aucun projet créé.
> - Aucun SQL exécuté.
> - Aucune clé lue ni publiée.
> - Aucun autre projet touché.
>
> Les fichiers ci-dessous sont des **brouillons**, testés uniquement en local sur une base PostgreSQL simulée (PGlite).
> C'est vous qui les exécuterez, quand vous le déciderez.

---

## 1. Aujourd'hui : l'app n'a pas besoin de Supabase

- L'application et ses widgets **fonctionnent entièrement sans Supabase**. Le catalogue (8 univers, 30 modèles) est
  **embarqué** dans l'app (`ios/DashmadeKit/Sources/DashmadeKit/Resources/modeles-widgets.json`).
- Les **créations** de l'utilisateur restent **sur l'iPhone**, dans l'App Group partagé avec les widgets :
  - les photos ;
  - les textes ;
  - les couleurs ;
  - le lieu météo.

  Rien n'est envoyé sur Internet.
- Seuls appels réseau de l'app :
  - **WeatherKit** (Apple), pour la météo du lieu choisi ;
  - les services de plans d'Apple (MapKit, CoreLocation), quand vous cherchez une ville ou enregistrez votre position (nom du lieu).

> **Ne pas confondre site web et app native.**
> - La boutique web lit Supabase depuis le navigateur.
> - L'app iPhone est un programme installé : elle embarque son catalogue et ses données, et fonctionne hors connexion.
>   Une connexion Supabase ne servirait qu'à **mettre à jour le catalogue de modèles** sans publier une nouvelle version de l'app.

## 2. La source unique du catalogue

`shared/modeles-widgets.json` est la **seule source** des modèles. Le script `node shared/outils/verifier-catalogue.cjs` fait trois choses :

1. **Il vérifie le catalogue** :
   - identifiants ;
   - univers ;
   - valeurs autorisées ;
   - couleurs ;
   - contraste du texte ≥ 3:1 ;
   - liens vers les créations de la boutique ;
   - positions.
2. **Il recopie le catalogue** :
   - pour l'app : `ios/DashmadeKit/Sources/DashmadeKit/Resources/modeles-widgets.json` ;
   - pour la boutique : `website/js/modeles-widgets.js`.
3. **Avec `--verifier`**, il vérifie seulement, sans rien écrire.

Après toute modification du catalogue, lancez ce script, puis recompilez l'app.

Côté boutique, la fiche d'une création peut afficher « Widget CarPlay dans l'app DASHMADE ». Ce bloc est **masqué par défaut** :
pour l'afficher, mettez `appIphone: { afficherModeles: true }` dans `website/js/config.js`, et seulement une fois l'app disponible.

## 3. Fichiers préparés (non exécutés)

| Fichier | Rôle |
|---|---|
| `shared/supabase/brouillon-modeles-widgets.sql` | Crée **une** table `public.modeles_widgets`. Elle a des contraintes sur chaque colonne, un lien facultatif vers `public.creations` de la boutique (retiré si la création est supprimée), des index et une date de mise à jour automatique. **RLS** : tout le monde lit les modèles visibles ; seul l'administrateur de la boutique lit les modèles masqués et écrit. Le fichier ne supprime rien et ne modifie aucune table existante. Un garde-fou refuse de s'exécuter si la migration de la boutique est absente. |
| `shared/supabase/brouillon-modeles-widgets-contenu.sql` | Insère ou met à jour les 30 modèles du catalogue. Il est généré par `node shared/outils/generer-sql-modeles.cjs`. |
| `shared/supabase/test-brouillon.cjs` | Test **local** de ces brouillons sur PGlite, avec l'environnement Supabase de la boutique **simulé**. Résultat : 13/13 réussis. Il ne se connecte à aucun projet. |
| `ios/DashmadeKit/Sources/DashmadeKit/SourceCatalogue.swift` | `ConfigurationSupabase`. Il lit l'URL et la clé publique dans l'Info.plist et **refuse toute clé secrète** (`sb_secret_…` ou JWT `service_role`). Il prépare la requête de lecture des modèles visibles et fusionne le résultat avec le catalogue embarqué. **Il n'est pas encore appelé par l'app** (voir § 5). |
| `ios/Config/DashmadeApp-Info.plist` | Clés `DashmadeSupabaseURL` et `DashmadeSupabaseAnonKey`, **vides**. |

## 4. Ce qu'il vous faudra, dans l'ordre, le jour venu

1. **Le projet Supabase de la boutique.** C'est vous qui le créez, si ce n'est pas déjà fait, en suivant `website/SUPABASE.md`.
   Exécutez-y d'abord la migration de la boutique : `website/supabase/migrations/20261208120000_dashmade_schema.sql`.
2. **Dans Supabase > SQL Editor**, exécutez vous-même, dans cet ordre :
   1. `shared/supabase/brouillon-modeles-widgets.sql` ;
   2. `shared/supabase/brouillon-modeles-widgets-contenu.sql`.
3. **Récupérez l'URL du projet et la clé publique** : *Project Settings > API Keys*. La clé publique commence par
   `sb_publishable_…`, ou c'est l'ancienne clé `anon`.
   - **Jamais** la clé secrète (`sb_secret_…`).
   - **Jamais** la clé `service_role`.

   L'app les refuse de toute façon.
4. **Renseignez-les** dans `ios/Config/DashmadeApp-Info.plist` (`DashmadeSupabaseURL`, `DashmadeSupabaseAnonKey`).
   La clé publique peut figurer dans une app : la sécurité repose sur les règles RLS du point 2.
5. **Branchez la lecture dans l'app**. C'est un petit développement, **non fait aujourd'hui** :
   - au démarrage de l'app, appeler `ConfigurationSupabase.depuis(bundle: .main)` ;
   - envoyer `requeteModeles()` ;
   - fusionner le résultat avec `SourceCatalogue.fusionner(integre:lignesDistantes:)` ;
   - garder le résultat en cache dans l'App Group, pour que les widgets l'utilisent **sans réseau** ;
   - en cas d'échec, garder le catalogue embarqué.
6. **Gérez les modèles depuis Supabase**, par le Table Editor ou une future page de l'administration de la boutique.

## 5. Ce qui n'est pas prévu, et pourquoi

| Idée | État | Ce qu'elle exigerait |
|---|---|---|
| Lecture du catalogue depuis Supabase | Préparée, **non branchée** | Le § 4 ci-dessus. |
| Comptes utilisateurs dans l'app | Non prévus | Supabase Auth côté app, une politique de confidentialité mise à jour, et l'étiquette « Confidentialité » de l'App Store. |
| Sauvegarde ou synchronisation des créations dans le cloud | Non prévue | Comptes, tables par utilisateur avec RLS (`auth.uid()`), stockage privé des photos, et l'accord explicite de l'utilisateur. |
| Images de modèles hébergées | Non nécessaire | Les décors sont dessinés par l'app. Aucune image de tiers n'est utilisée. |
| Personnages protégés (films, dessins animés, marques) | Volontairement absents | Une licence des ayants droit. L'univers « Personnages » repose sur **vos** photos. |

## 6. Règles de sécurité appliquées

- Aucune clé secrète dans le code, ni dans l'app, ni dans le site. Garde-fou testé : `WidgetsLogiqueTests.testClesSecretesRefusees`.
- La table est protégée par RLS ; l'écriture est réservée à l'administrateur (`prive.est_admin()`).
- Brouillons **non exécutés**. Aucun projet Supabase créé ni modifié.
