# Brancher DASHMADE sur Supabase — guide pas à pas

Ce guide est à suivre **vous-même**, dans votre tableau de bord Supabase.
Rien n'a été exécuté sur votre compte : la migration a seulement été testée sur une base PostgreSQL
locale de test (voir `docs/RAPPORT-TESTS.md`).

Durée : environ 15 minutes.

---

## Ce qui existe, ce qui reste à faire

| Élément | État |
|---|---|
| Code du site prêt pour Supabase (`js/store.js`, bibliothèque `js/vendor/supabase.js`) | ✅ fourni |
| Migration SQL (tables, sécurité RLS, stockage, connexion admin) | ✅ fournie : `supabase/migrations/20261208120000_dashmade_schema.sql` |
| Contenu de départ (facultatif) | ✅ fourni : `supabase/02_contenu_de_depart.sql` |
| Projet Supabase DASHMADE | ❌ **à créer par vous** (aucun n'existe sur votre compte) |
| Exécution du SQL | ❌ **à faire par vous** |
| Compte administrateur (e-mail + mot de passe) | ❌ **à créer par vous** |
| URL et clé publique dans `js/config.js` | ❌ **à renseigner par vous** |

---

## Étape 1 — Créer un projet dédié

Supabase > **New project**. Nom conseillé : `dashmade`. Choisissez une région en Europe (ex. Paris / Francfort).

⚠️ **Utilisez un projet réservé à DASHMADE.**
- N'utilisez **pas** le projet BIG MARKET 38 : il contient déjà des tables `contenu` et `admins` d'un autre site.
  La migration le détecterait et s'arrêterait sans rien modifier, mais il est plus sûr de ne pas essayer.
- La migration **ferme les inscriptions de tout le projet** (seule l'adresse administrateur pourra avoir un compte) :
  elle ne doit donc pas être installée dans un projet qui sert à d'autres applications avec des comptes utilisateurs.
- Sur l'offre gratuite, Supabase met en pause les projets inactifs pendant un certain temps (c'est le cas de votre
  projet actuellement en pause) : le site afficherait alors sa page d'erreur. Vérifiez les conditions de votre offre.

## Étape 2 — Exécuter la migration

1. Supabase > **SQL Editor** > **New query**.
2. Ouvrez `supabase/migrations/20261208120000_dashmade_schema.sql`, copiez **tout** le contenu, collez-le, cliquez **Run**.
3. Résultat attendu : `Success. No rows returned`.

Supabase peut afficher un avertissement « opérations destructrices » : il vient des lignes
`drop policy if exists "dashmade …"` et `drop trigger if exists dashmade_…`, qui ne suppriment que les règles
et déclencheurs **de DASHMADE**, pour pouvoir les recréer à l'identique. Aucune table et aucune donnée ne sont supprimées.
Vous pouvez confirmer.

La migration est **idempotente** : la relancer plus tard ne perd aucune donnée.

## Étape 3 — (Facultatif) Contenu de départ

Pour retrouver les catégories, créations, formules, FAQ, étapes et possibilités de démonstration :
SQL Editor > New query > coller `supabase/02_contenu_de_depart.sql` > **Run**.
Rien n'est écrasé (les éléments déjà présents sont ignorés).

Vous pouvez aussi le faire plus tard depuis l'administration (**Données et sauvegarde > Installer le contenu de départ manquant**),
ou importer une sauvegarde faite en mode démonstration (étape 8).

## Étape 4 — Autoriser votre adresse administrateur

**Avant** de créer le compte (sinon la base le refuse), dans SQL Editor :

```sql
insert into prive.admins (email) values ('votre-adresse@exemple.fr');
```

Remplacez par votre adresse, **en minuscules**. Une seule adresse est prévue.

## Étape 5 — Créer le compte administrateur

Supabase > **Authentication** > **Users** > **Add user** > **Create new user** :
- la **même adresse** qu'à l'étape 4 ;
- un mot de passe solide (12 caractères ou plus) ;
- cochez **Auto Confirm User**.

Si Supabase répond par une erreur « Database error … new user », l'adresse ne correspond pas à celle de l'étape 4
(c'est le déclencheur `dashmade_limiter_inscriptions` qui bloque toute autre adresse).

## Étape 6 — Fermer les inscriptions et régler les adresses

1. **Authentication > Sign In / Providers** (selon la version : *Providers* ou *Settings*) :
   désactivez **Allow new users to sign up**. (La base les bloque déjà ; c'est une seconde protection.)
2. **Authentication > URL Configuration** :
   - **Site URL** : l'adresse de votre site en ligne, ex. `https://www.votre-domaine.fr`
   - **Redirect URLs** : ajoutez l'adresse exacte de l'administration, ex. `https://www.votre-domaine.fr/admin.html`
     (et `http://localhost:8000/admin.html` si vous testez sur votre ordinateur).
   Sans cela, le lien « Mot de passe oublié » reçu par e-mail ne ramènera pas vers l'écran de nouveau mot de passe.
3. L'envoi d'e-mails intégré de Supabase est limité (quelques messages par heure) et peut arriver en indésirables.
   Pour un usage régulier, configurez votre propre serveur d'e-mails dans **Authentication > Emails > SMTP Settings**.

## Étape 7 — Renseigner `js/config.js`

Dans Supabase, bouton **Connect** (en haut), ou **Project Settings > API Keys** et **Data API** :
copiez l'**URL du projet** et la clé **publique** (`sb_publishable_…`, ou l'ancienne clé `anon` qui commence par `eyJ…`).

```js
window.DASHMADE_CONFIG = {
  supabaseUrl: "https://VOTRE-PROJET.supabase.co",
  supabaseAnonKey: "sb_publishable_…",
  buckets: { medias: "medias", demandes: "demandes" }
};
```

🚫 **Jamais** la clé `service_role` ni une clé `sb_secret_…` : ce fichier est lu par tous les visiteurs.
La clé publique est faite pour être visible : la sécurité repose sur les règles RLS installées à l'étape 2.

## Étape 8 — Vérifier et transférer votre contenu

1. Ouvrez `admin.html` : l'écran demande maintenant e-mail + mot de passe (le mode démonstration disparaît).
   Connectez-vous : le badge **Supabase** s'affiche dans le menu.
2. Si vous aviez préparé du contenu en mode démonstration : **avant** de modifier `js/config.js`, dans ce navigateur,
   **Données et sauvegarde > Télécharger la sauvegarde** ; puis, une fois connecté à Supabase,
   **Choisir un fichier .json** sur la même page. Les images sont envoyées dans le bucket `medias`. Rien n'est supprimé.
3. Envoyez une demande de test depuis `sur-mesure.html` (avec une image) et vérifiez qu'elle apparaît dans **Demandes**.
4. Dans une fenêtre de navigation privée (non connectée), vérifiez que le site public s'affiche et
   qu'un élément masqué ou en brouillon n'apparaît pas.

### Requêtes de vérification (lecture seule)

```sql
-- RLS activée sur les 11 tables (rowsecurity = true partout)
select tablename, rowsecurity from pg_tables
where schemaname = 'public'
  and tablename in ('categories','creations','realisations','prestations','faq','etapes',
                    'compatibilites','contenu','brouillons','medias','demandes')
order by 1;

-- Politiques DASHMADE : 46 attendues (39 sur public, 7 sur storage)
select schemaname, count(*) from pg_policies where policyname like 'dashmade%' group by 1;

-- Buckets : medias public (10 Mo), demandes privé (8 Mo)
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id in ('medias','demandes');

-- Déclencheur qui ferme les inscriptions
select tgname from pg_trigger where tgname = 'dashmade_limiter_inscriptions';

-- Adresse administrateur
select * from prive.admins;

-- Contenu (après l'étape 3 : 12 / 8 / 3 / 9 / 6 / 6)
select (select count(*) from categories) categories, (select count(*) from creations) creations,
       (select count(*) from prestations) prestations, (select count(*) from faq) faq,
       (select count(*) from etapes) etapes, (select count(*) from compatibilites) compatibilites;
```

---

## Ce que protège le serveur (et pas seulement l'interface)

| Qui | Peut | Ne peut pas |
|---|---|---|
| Visiteur (clé publique) | lire le contenu **publié** ; envoyer une demande ; déposer jusqu'à 5 images dans le dossier de **sa** demande | lire les demandes (même la sienne), les brouillons, la médiathèque ; écrire dans le catalogue ou les pages ; choisir le statut ou la note d'une demande |
| Compte connecté mais **non** administrateur | la même chose qu'un visiteur | rien de plus (la création d'un tel compte est de toute façon bloquée) |
| Administrateur (`prive.est_admin()` = adresse de `prive.admins`) | tout lire et modifier, gérer les fichiers, lire les images des demandes par liens signés valables 1 h | supprimer une catégorie encore utilisée (clé étrangère) |

Autres protections : statut, note interne et date d'une demande imposés par le serveur ; 3 demandes maximum
par adresse e-mail et 40 au total par tranche de 10 minutes ; types et tailles d'images limités par bucket ;
liens `javascript:` refusés dans les boutons ; table `prive.admins` inaccessible depuis l'API.

## En cas de problème

| Message | Cause / solution |
|---|---|
| « La table public.… existe déjà avec une autre structure » | Mauvais projet : la migration s'est arrêtée sans rien modifier. Utilisez un projet dédié. |
| « Database error … new user » (étape 5) | L'adresse n'est pas dans `prive.admins` (étape 4) ou diffère d'une lettre. |
| Connexion refusée : « Ce compte n'est pas autorisé à administrer le site. » | Même cause : `select * from prive.admins;` doit afficher exactement votre adresse, en minuscules. |
| Le site affiche « Le site est momentanément indisponible » (ou l'admin « Connexion au serveur impossible ») | URL ou clé erronée dans `js/config.js`, ou projet en pause. Si le visiteur a déjà consulté le site, la dernière version enregistrée s'affiche avec un bandeau. |
| Lien de réinitialisation qui ouvre la page d'accueil | Ajouter l'adresse exacte de `admin.html` dans **Redirect URLs** (étape 6). |
| Image refusée à l'import | Format autre que JPEG/PNG/WebP/GIF, ou plus de 10 Mo (médiathèque) / 8 Mo (demandes). |

## Changer d'adresse administrateur plus tard

```sql
insert into prive.admins (email) values ('nouvelle-adresse@exemple.fr');
-- créer le compte de la nouvelle adresse (étape 5), vérifier la connexion, puis seulement :
delete from prive.admins where email = 'ancienne-adresse@exemple.fr';
```
