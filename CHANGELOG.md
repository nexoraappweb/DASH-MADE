# Changelog

## 2.1.0 (en cours) : Audit de la boutique
- **Écran produit** (celui que voit le client) : la fiche complète rédigée n'y apparaissait pas. Ajout du bouton « Tout savoir sur ce produit » (description, points forts, caractéristiques, compatibilité, avantages, FAQ) et du lien « Fiche complète » vers `carplay-sans-fil.html`, aussi lisible par Google.
- **Correctif animation** : le total de la commande ne défile plus (valeurs intermédiaires visibles, test `option B : total…` en échec). Le texte du total reste exact ; une puce décorative « + x € » s'affiche à la place.
- `INSTALLATION.md` : étapes 004 à 010, fonctions Edge, domaine.

## 2.0.0 (en cours) : Animations du panier, urgence et preuve sociale réelles
- **Commande/panier** : total qui défile jusqu'au nouveau montant, équipement choisi mis en évidence, bouton principal qui respire, confettis à la validation. Tout est coupé si l'iPhone est réglé sur « Réduire les animations ».
- **Urgence réelle** : bandeau + compte à rebours dans la commande, uniquement si Admin › Boutique › Réglages définit une fin d'offre à venir. Aucun cycle automatique : à l'échéance il disparaît.
- **Preuve sociale réelle** (`js/live.js`, migration `010_preuve_sociale.sql`) : « N personnes sur le site » (visiteurs réellement connectés, affiché dès 2) et « N commandes enregistrées ces dernières 24 h » (dès 1). Chiffres lus en base, jamais inventés.

## 1.9.0 (en cours) : E-mail d’expédition, fiche produit complète, SEO
- **E-mail « commande expédiée »** : fonction Edge `supabase/functions/send-order-shipped` (mêmes secrets que `send-order-file`, + `SITE_URL` facultatif), migration `008_email_expedition.sql`. Admin › Commandes : à l’enregistrement d’une commande « Expédiée » avec n° de suivi, confirmation puis envoi (une seule fois).
- **Fiche produit rédigée** (`009_fiche_produit.sql` + catalogue de départ) : présentation, 8 points forts, 10 caractéristiques, test de compatibilité, 8 avantages, 12 questions fréquentes.
- **SEO** : page statique indexable `carplay-sans-fil.html` (Product, FAQPage, BreadcrumbList en JSON-LD), `robots.txt`, `sitemap.xml`, et sur la fiche dynamique : titre, description et JSON-LD Product/FAQ mis à jour selon le coloris. Les adresses utilisent encore `https://nexoraappweb.github.io/` : à remplacer par ton vrai domaine (recherche/remplacement dans `index.html`, `carplay-sans-fil.html`, `robots.txt`, `sitemap.xml`).

## 1.8.0 (en cours) : Suivi de commande CarPlay sans fil
- **Suivi client** (`js/order.js`) : frise à 5 étapes datées pour une commande avec équipement (Commande enregistrée › Paiement reçu › En préparation › Expédiée › Livrée) ; frise à 3 étapes pour la personnalisation seule. Bloc « Ton CarPlay sans fil » : ville de livraison, transporteur, n° de suivi, bouton « Suivre mon colis » (lien saisi par l’admin, sinon lien universel 17TRACK), livraison estimée. Bloc « Ton fichier de personnalisation » (envoyé par e-mail le…).
- **Admin › Commandes** : champs « Lien de suivi » (https uniquement) et « Livraison estimée » ; dates d’expédition et de livraison enregistrées automatiquement.
- **Base** : migration `007_suivi_carplay.sql` (historique daté des statuts par déclencheur, date estimée, `dm_track_order` mise à jour avec la limitation de débit de la 006). Rue et téléphone ne sont jamais renvoyés au suivi.
- Non testé avec la vraie base Supabase ; contrôle de syntaxe JS uniquement.

## 1.7.0 (en cours) : Personnalisation réelle dans la commande
- **Choix de personnalisation** dans la commande : « Tous les univers » ou « Choisir mes univers » (liste lue depuis Admin › Univers, univers désactivés exclus), précisions facultatives (300 caractères). Modifiable à tout moment dans la commande, bouton « Modifier » du récapitulatif, choix conservé si la page est rechargée.
- **Enregistrement** : migration `004_personnalisation_commande.sql` (colonne `shop_orders.customization`, `dm_create_order` remplacée : univers vérifiés côté serveur, résumé visible dans le suivi client, conversions numériques protégées).
- **Admin › Commandes** : affichage de la personnalisation et des précisions.
- **Prix** : `order.js` ne lit plus jamais le prix dans le texte de la page ; seul le réglage `perso_cents` fait foi.
- **Envoi automatique du fichier** : Admin › Commandes › dépôt du fichier, bouton « Approuver et envoyer le fichier » (confirmation demandée) → fonction Edge `supabase/functions/send-order-file` (e-mail Resend avec lien temporaire, bucket privé, migration 005). Voir `supabase/functions/send-order-file/README.md`.
- **Sécurité** : migration 006 (limitation de débit, champ piège, délai minimum), voir `SECURITE.md`.
- Test : `tests/test_personnalisation.py` (Playwright, base simulée, 18 contrôles). **Pas encore testé avec la vraie base Supabase.**
- **Correctif images transparentes** : un PNG/WebP sans fond importé dans l'admin n'a plus de rectangle blanc. Cause : l'import peignait un fond blanc (`fillRect('#fff')`) puis enregistrait tout en JPEG (`image/jpeg`, extension `.jpg`), ce qui supprimait le canal alpha. Maintenant (`js/cloud.js`, `js/shop-admin.js`, `js/app.js`) : image avec transparence → WebP (alpha conservé), ou PNG si le navigateur ne sait pas encoder le WebP ; image opaque (JPEG, PNG classique) → JPEG avec son fond d'origine, rien n'est ajouté ni retiré ; le vrai type MIME et la bonne extension sont envoyés au stockage ; contrôle de la limite de 3 Mo du bucket. `js/shop.js` + `css/shop.css` : conteneurs d'image transparents, PNG/WebP jamais rognés dans la commande. Aucun changement SQL. Les images déjà importées avant ce correctif (fond blanc intégré) doivent être réimportées. Test : `tests/test_transparence_images.py` (Playwright, 78 contrôles ; PNG transparent, PNG classique, JPEG, WebP transparent ; modes en ligne simulé, local, sans encodage WebP).

## 1.6.0 : Suivi de commande et finitions premium
- **Admin › Gestion de la boutique › Commandes** : liste des commandes (client, adresse, articles, total), changement de statut, transporteur et numéro de suivi.
- **Suivi client** : « Suivre une commande déjà passée » dans la commande (numéro + e-mail), frise En attente de paiement › Payée › Expédiée › Livrée, colis. Migration `database/migrations/003_suivi_commande.sql` (fonction `dm_track_order`, rien d'autre n'est exposé).
- **Finitions** (`css/premium.css`) : survol et appui des boutons, zoom doux des visuels, apparition échelonnée des cartes et du récapitulatif, retour visuel à l'ajout, frise animée ; `prefers-reduced-motion` respecté.

## 1.5.0 : Commande unique (personnalisation + équipement CarPlay)
- **Option A** personnalisation seule, **option B** personnalisation + équipement CarPlay choisi parmi les produits visibles de la boutique (photo, caractéristiques, coloris, prix). Une seule commande : récapitulatif ligne par ligne, quantité modifiable, retrait d'un équipement, total recalculé instantanément, livraison de l'équipement.
- **Prix dynamiques** : personnalisation = réglage `perso_cents`, équipements = fiches produits, livraison = `shipping_cents`. Admin › Gestion de la boutique › Réglages : prix de la personnalisation, livraison, activer/désactiver l'option CarPlay.
- **Commandes** : `database/migrations/002_commande_carplay.sql` (fonction `dm_create_order`, prix recalculés côté serveur, statut `awaiting_payment`). Aucun paiement simulé ni aucune donnée bancaire.
- Fichiers : `js/order.js` (nouveau), `css/shop.css`, `js/app.js`, `js/cloud.js`, `js/shop-admin.js`, `index.html`.

## 1.4.0 : Boutique en une seule page produit
- La boutique devient un écran du parcours (5e écran : après « Tout sur un seul écran », juste avant les avis et « Accès complet » ; bouton « Continuer » vers l'écran suivant). Catalogue, recherche, filtres, panier et commande ne sont plus accessibles : une seule fiche produit (visuels, coloris, prix, compatibilité, bouton Acheter).
- « Découvrir la boutique », le menu et l'icône sac mènent à cet écran ; les anciennes adresses `#boutique…` aussi. Le produit affiché est le premier produit visible de Admin › Gestion de la boutique. Aucun paiement : « Acheter » affiche « Paiement bientôt disponible ».
- Fichiers modifiés : `index.html`, `js/app.js`, `js/shop.js`, `css/shop.css`.

## 1.3.0 : Boutique (phase 1, sans paiement)
- **Rubrique « Boutique »** : accueil boutique, catalogue (recherche, catégories, filtres couleur / disponibilité / prix, tri), fiches produits, panier de démonstration (variante, quantité, suppression, sous-total, total, conservé entre les pages), validation de commande fictive. Accessible depuis le menu, le bouton « Découvrir la boutique » de l'accueil et l'icône panier (avec compteur) en haut à droite. Adresses : `#boutique`, `#boutique/catalogue`, `#boutique/produit/<slug>`, `#boutique/panier`, `#boutique/commande`.
- **Premier produit** : Adaptateur sans fil CarPlay & Android Auto 2-en-1 – Mini Dongle (Gris, Bleu, Orange), 30,38 € (15,19 € x 2).
- **Admin › Gestion de la boutique** : produits (ajout, modification, suppression, photos, descriptions, variantes), catégories, prix fournisseur, coefficient, prix public automatique ou manuel, marge brute théorique, disponibilité, mise en avant, masquage temporaire, réglages, export JSON.
- **Base de données** : `database/migrations/001_boutique.sql` (catégories, produits, variantes, réglages, données fournisseur privées, et structure prête pour commandes / expéditions). Sécurité RLS testée : le public ne lit que les produits visibles ; prix fournisseur et commandes réservés aux admins.
- Aucun paiement, aucune clé, aucune commande fournisseur. Les boutons « Acheter maintenant » et « Valider la commande » affichent un message de démonstration.
- Fichiers ajoutés : `js/shop.js`, `js/shop-admin.js`, `js/shop-data.js`, `css/shop.css`. Modifs minimes : `index.html`, `js/app.js` (menu, onglet admin), `js/cloud.js` (accès REST), `database/README.md`.

## 1.2.0
- **Photos dans les widgets** : nouvel onglet **Widgets** dans l'espace admin. Choisis un univers (ou « Tous les univers »), un widget (horloge, météo, calendrier, compte à rebours, scène), puis une photo depuis ton iPhone ou ton ordinateur. Deux affichages : photo en fond (l'heure, la météo… restent visibles) ou photo seule. L'aperçu montre le vrai widget ; la liste « Photos déjà placées » permet de modifier ou supprimer. Les photos sont recadrées au carré, réduites et envoyées dans Supabase Storage (ou gardées dans le navigateur en mode local). Supprimer un univers supprime aussi ses photos de widgets.
- **Mobile / tablette / ordinateur** : seul le visuel central s'adapte à la hauteur de l'écran, le reste garde sa taille — le bouton « Continuer » reste visible sans défiler (testé de 375 × 667 à 1920 × 1080, portrait et paysage). Tablette et ordinateur passent en plein écran avec une colonne centrale de 600–640 px.
- **Corrections** : bouton « × » du menu qui chevauchait le titre ; libellé « Paiement bientôt disponible » qui débordait du bouton (les boutons s'adaptent maintenant au texte) ; rangée de catégories écrasée sur « Choisis ton univers » (sur tablette et ordinateur, les catégories passent sur plusieurs lignes) ; menu plus compact, sur deux colonnes dès la tablette.
- **Fond et bas de page** : dégradé vert profond constant en bas de l'écran ; sur grand écran, les côtés du décor sont un agrandissement flouté de la même image, centré sur l'écran CarPlay (plus de bandes sans rapport avec l'image).
- Nettoyage : une déclaration CSS invalide retirée.

## 1.1.0
- Défilement : l'image d'accueil et le sol dégradé suivent désormais le contenu quand un écran défile (avant, le bas de page remontait seul).
- Boutons : tous les boutons (principal, univers, menu, fermer, admin) partagent la même finition Chrome et prennent la couleur de l'univers choisi par le client.
- Widgets : entrée animée, flottement, halo lumineux et reflet qui balaie chaque widget ; version sans mouvement si l'iPhone est réglé sur « Réduire les animations ».

## 1.0.0 (final, sans paiement)
- Projet découpé : `index.html`, `css/`, `js/`, `assets/` (image d'accueil de 237 Ko en base64 sortie du code).
- Écran « Choisis ton univers » : le changement de style se fait **uniquement au glissement vertical** (haut = suivant, bas = précédent), sans clic ni défilement automatique ; molette, flèches du clavier et indicateur de position ajoutés.
- Administration : connexion serveur (Supabase Auth) + droits en base (RLS), remplace le code PIN navigateur ; mode local clairement signalé comme non sécurisé.
- Univers : réordonner, activer/désactiver. Avis : modifier, ordre, activer/désactiver, validation de la note. Nouvel onglet Contenus (vision, widgets, comment ça marche, FAQ, conditions, confidentialité, contact). Confirmation avant chaque suppression.
- Images : contrôle du type et de la taille, redimensionnement, envoi dans Supabase Storage (3 Mo max, jpeg/png/webp), suppression des fichiers devenus inutiles.
- Données : base Supabase (document versionné, 30 versions conservées), verrou contre l'écrasement, export JSON, refus d'enregistrer si le chargement a échoué.
- Retirés : lien de paiement Stripe, logo Apple Pay du bouton, faux avis d'exemple, code PIN.
- Bouton d'accès complet : « Paiement bientôt disponible », prix indiqué comme indicatif.
- Ajoutés : panneau « Tout savoir sur les widgets », icônes, image de partage et manifest (références qui renvoyaient une erreur 404).
- Inchangés : identité visuelle, thème vert, boutons Chrome, univers, widgets, illustrations.
