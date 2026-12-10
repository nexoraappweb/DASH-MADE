# Installation et publication

## 1. Décompresser
Décompresse `DASHMADE_FINAL.zip` : tu obtiens le dossier `DASHMADE_FINAL`.

## 2. Fichiers à publier
Tout le contenu du dossier, **sauf** `database/`, `config/`, `README.md`, `INSTALLATION.md`, `CHANGELOG.md` (ils ne servent pas aux visiteurs ; les publier ne présente aucun danger, ils ne contiennent aucun secret). À publier : `index.html`, `css/`, `js/`, `assets/`, `manifest.webmanifest`. Garde la même arborescence.

## 3. Publier le site (GitHub Pages)
1. Ouvre ton dépôt GitHub, bouton **Add file › Upload files**.
2. Glisse les fichiers et dossiers listés ci-dessus à la racine du dépôt (ils remplacent l'ancien `index.html`).
3. **Commit changes**. Après 1 à 2 minutes, le site est à jour. (Tout autre hébergeur statique convient : il suffit de déposer les mêmes fichiers.)

À ce stade le site fonctionne en **mode local**. Pour une administration protégée et des modifications visibles par tous, continue.

## 4. Créer et configurer Supabase (une seule fois)
1. Crée un compte sur supabase.com, puis **New project** (choisis une région en Europe, note le mot de passe de base de données).
2. Dans **Authentication › Sign In / Providers**, désactive **Allow new users to sign up** (personne d'autre ne doit pouvoir créer de compte).
3. Dans **Authentication › Users › Add user**, crée ton compte administrateur (e-mail + mot de passe solide, coche « Auto confirm »).
4. Dans **SQL Editor**, exécute dans cet ordre (copier-coller le contenu, puis Run) :
   1. `database/schema.sql`
   2. `database/policies.sql`
   3. cette ligne, avec ton e-mail : `insert into public.admin_users (user_id) select id from auth.users where email = 'TON@EMAIL';`
5. Boutique : exécute aussi `database/migrations/001_boutique.sql` (même éditeur SQL, après les 3 étapes ci-dessus). Sans cette étape, la boutique affiche le produit de départ en lecture seule et l'admin indique que les tables sont absentes.

## 5. Configurer les variables
Dans Supabase › **Project Settings › API**, copie **Project URL** et la clé **anon / publishable**. Ouvre `js/config.js` et renseigne :
```js
window.DM_SUPABASE = { url: "https://xxxx.supabase.co", anonKey: "ta-clé-anon" };
```
(`config/.env.example` liste ces variables.) Ne copie **jamais** la clé `service_role`. Republie ensuite `js/config.js` (étape 3).

## 6. Vérifier que tout fonctionne
1. Ouvre ton site : les écrans s'affichent, le bouton final indique « Paiement bientôt disponible ».
2. Ouvre `https://ton-site/?admin` : un formulaire de connexion apparaît. Connecte-toi avec le compte de l'étape 4.
3. Réalisations › ajoute une image : elle apparaît dans le carrousel de l'écran « Choisis ton univers ».
4. Recharge la page, ouvre le site depuis un autre appareil : l'image est toujours là.
5. Sur l'écran des styles, glisse vers le haut / le bas : le style change. Un simple clic ne change rien.
6. Teste la déconnexion, puis une connexion avec un autre compte : elle doit être refusée.
Si l'enregistrement échoue, l'espace admin affiche une erreur rouge : rien n'est perdu silencieusement.

## 7. Boutique (phase 1)
- Ouvre le site puis le menu › **Boutique** (ou `https://ton-site/#boutique`).
- Admin : `?admin` › onglet **Gestion de la boutique**. Ajoute tes vraies photos dans la fiche produit (modifier › Photos) : tant qu'il n'y en a pas, des visuels illustratifs sont affichés.
- Le prix fournisseur et le lien fournisseur ne sont jamais lisibles par les visiteurs (tables privées).
- Aucun paiement n'est branché : « Acheter maintenant » et « Valider la commande » ouvrent un message de démonstration.
- À publier en plus : `js/shop.js`, `js/shop-admin.js`, `js/shop-data.js`, `css/shop.css`.

## 8. Commande CarPlay (v1.5)
1. Exécute aussi `database/migrations/002_commande_carplay.sql` dans le SQL Editor.
2. Admin › Gestion de la boutique › Réglages : renseigne le **prix de la personnalisation** (obligatoire), la livraison, puis enregistre.
3. Les commandes arrivent dans la table `shop_orders` (statut `awaiting_payment`). Le paiement en ligne reste à brancher (voir README).
4. À publier en plus : `js/order.js`.

## 9. Suivi de commande (v1.6)
Exécute `database/migrations/003_suivi_commande.sql`, puis publie `css/premium.css`, `js/order.js`, `js/shop-admin.js`, `js/app.js`, `index.html`. Les commandes se gèrent dans l'admin, onglet **Commandes**.

## Ce que je n'ai pas pu faire à ta place
Créer le projet Supabase, exécuter le SQL, renseigner `js/config.js` et publier : ces étapes demandent tes accès.

## Mises à jour 1.8 à 2.0
1. SQL Editor, dans l'ordre : `004` à `010` de `database/migrations/` (rejouables).
2. Fonctions Edge : `send-order-file` et `send-order-shipped` (secrets `RESEND_API_KEY`, `MAIL_FROM` ; `SITE_URL` facultatif).
3. Remplace `https://nexoraappweb.github.io/` par ton domaine dans `index.html`, `carplay-sans-fil.html`, `robots.txt` et `sitemap.xml`.
4. Publie tout le dossier (nouveaux : `carplay-sans-fil.html`, `robots.txt`, `sitemap.xml`, `js/live.js`).
