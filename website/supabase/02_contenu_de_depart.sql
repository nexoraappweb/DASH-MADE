-- =============================================================================
--  DASHMADE — Contenu de départ (FACULTATIF)
--  Fichier généré depuis js/data.js par supabase/outils/generer-contenu-de-depart.js
--  À exécuter APRÈS la migration 20261208120000_dashmade_schema.sql.
--  N'écrase rien : les éléments déjà présents (même identifiant) sont ignorés.
--  Alternative : Administration > Données et sauvegarde > « Installer le contenu de départ manquant ».
-- =============================================================================

begin;

insert into public.categories (id, type, nom, description, image, style, visible, position) values
  ('minimaliste', 'creation', 'Minimaliste', 'Lignes calmes, peu d''éléments, lisibilité maximale.', null, '{"c1":"#e3e9f4","c2":"#fbfcfe","tuile":"rgba(14,26,51,.07)","acc":"#2F5BFF","clair":true}'::jsonb, true, 0),
  ('dark', 'creation', 'Dark', 'Fonds profonds et contrastes doux, parfaits de nuit.', null, '{"c1":"#0b1020","c2":"#1f2a4d","tuile":"rgba(255,255,255,.08)","acc":"#7CF0C8","clair":false}'::jsonb, true, 1),
  ('elegant', 'creation', 'Élégant', 'Teintes chaudes et matières sobres.', null, '{"c1":"#2b2622","c2":"#6a5844","tuile":"rgba(255,240,220,.11)","acc":"#E8C89A","clair":false}'::jsonb, true, 2),
  ('sport', 'creation', 'Sport', 'Énergie, rouge vif et graphite.', null, '{"c1":"#141b24","c2":"#5a1220","tuile":"rgba(255,255,255,.09)","acc":"#FF3B4E","clair":false}'::jsonb, true, 3),
  ('colore', 'creation', 'Coloré', 'Dégradés vifs et joyeux.', null, '{"c1":"#ff7e5f","c2":"#6a5cff","tuile":"rgba(255,255,255,.2)","acc":"#FFE66D","clair":false}'::jsonb, true, 4),
  ('premium', 'creation', 'Premium', 'Bleus profonds et finitions soignées.', null, '{"c1":"#0e1a33","c2":"#2f5bff","tuile":"rgba(255,255,255,.12)","acc":"#BFD0FF","clair":false}'::jsonb, true, 5),
  ('fonds-ecran', 'realisation', 'Fonds d''écran', '', null, null, true, 6),
  ('widgets', 'realisation', 'Widgets', '', null, null, true, 7),
  ('personnalisations', 'realisation', 'Personnalisations', '', null, null, true, 8),
  ('tableaux-de-bord', 'realisation', 'Tableaux de bord', '', null, null, true, 9),
  ('packs', 'realisation', 'Packs complets', '', null, null, true, 10),
  ('autres', 'realisation', 'Autres créations', '', null, null, true, 11)
on conflict (id) do nothing;

insert into public.creations (id, nom, categorie_id, resume, description, personnalisable, inclus, prix, prix_barre, promo, images, actif, en_avant, position) values
  ('epure', 'Épure', 'minimaliste', 'Un ensemble clair et aéré, pensé pour la lisibilité.', '', '["Couleur d''accent","Choix de la typographie des visuels"]'::jsonb, '[]'::jsonb, null, null, '', '[]'::jsonb, true, false, 0),
  ('nuit-profonde', 'Nuit Profonde', 'dark', 'Bleu nuit et touches menthe, agréable de nuit.', '', '["Couleur d''accent","Intensité du contraste"]'::jsonb, '[]'::jsonb, null, null, '', '[]'::jsonb, true, true, 1),
  ('cuivre-ardoise', 'Cuivre & Ardoise', 'elegant', 'Une palette chaude, sobre et raffinée.', '', '["Teinte principale","Initiales ou monogramme"]'::jsonb, '[]'::jsonb, null, null, '', '[]'::jsonb, true, true, 2),
  ('circuit', 'Circuit', 'sport', 'Rouge vif sur graphite, dynamique et net.', '', '["Couleur d''accent","Motif graphique"]'::jsonb, '[]'::jsonb, null, null, '', '[]'::jsonb, true, false, 3),
  ('prisme', 'Prisme', 'colore', 'Dégradés lumineux pour une ambiance joyeuse.', '', '["Duo de couleurs","Style du dégradé"]'::jsonb, '[]'::jsonb, null, null, '', '[]'::jsonb, true, true, 4),
  ('signature', 'Signature', 'premium', 'Notre ensemble le plus soigné, finitions détaillées.', '', '["Palette complète","Visuels additionnels"]'::jsonb, '[]'::jsonb, null, null, '', '[]'::jsonb, true, true, 5),
  ('brume', 'Brume', 'minimaliste', 'Gris-bleu doux, très discret.', '', '["Couleur d''accent"]'::jsonb, '[]'::jsonb, null, null, '', '[]'::jsonb, true, false, 6),
  ('neon-doux', 'Néon Doux', 'dark', 'Contrastes nets et accents lumineux modérés.', '', '["Couleur néon","Intensité de l''accent"]'::jsonb, '[]'::jsonb, null, null, '', '[]'::jsonb, true, false, 7)
on conflict (id) do nothing;

-- realisations : aucun élément de départ

insert into public.prestations (id, nom, prix, prix_prefixe, prix_barre, promo, description, avantages, inclus, possibilites, livrables, accompagnement, compatibilite, image, en_avant, badge, bouton_texte, bouton_lien, visible, position) values
  ('essentielle', 'Essentielle', null, '', null, '', 'Une création du catalogue, prête à installer.', '["Choix de la couleur d''accent"]'::jsonb, '["1 création du catalogue","Fond d''écran iPhone assorti","Guide d''installation"]'::jsonb, 'Choix de la couleur d''accent', 'Fichiers numériques + guide', 'Aide par e-mail pour l''installation', 'Vérification de votre iPhone et de votre version d''iOS', null, false, '', 'Choisir cette formule', 'sur-mesure.html?formule=essentielle', true, 0),
  ('premium', 'Premium', null, '', null, '', 'La création et ses déclinaisons, avec accompagnement.', '["Palette, accents et visuels additionnels","Accompagnement pour configurer les widgets"]'::jsonb, '["1 création + déclinaisons","Visuels pour widgets compatibles","Guide d''installation","Une série de retouches"]'::jsonb, 'Palette, accents et visuels additionnels', 'Fichiers numériques + guide illustré', 'Accompagnement pour configurer les widgets', 'Vérification iPhone, iOS et véhicule', null, true, 'La plus choisie', 'Choisir cette formule', 'sur-mesure.html?formule=premium', true, 1),
  ('sur-mesure', 'Sur mesure', null, '', null, '', 'Une création conçue avec vous, de A à Z.', '["Style, couleurs et éléments définis ensemble","Accompagnement complet"]'::jsonb, '["Création conçue avec vous","Visuels et widgets compatibles","Validation avant livraison"]'::jsonb, 'Style, couleurs et éléments définis ensemble', 'Fichiers numériques + guide personnalisé', 'Accompagnement complet', 'Étude de faisabilité avant tout devis', null, false, '', 'Choisir cette formule', 'sur-mesure.html?formule=sur-mesure', true, 2)
on conflict (id) do nothing;

insert into public.faq (id, question, reponse, accueil, visible, position) values
  ('faq-1', 'Que peut-on personnaliser dans Apple CarPlay ?', 'Selon votre iPhone et votre véhicule : la disposition des apps, les widgets (iOS 26 ou ultérieur), le fond d''écran parmi les choix d''Apple, la taille du texte et certains modes d''apparence. Nos créations complètent ces réglages sans les contourner.', true, true, 0),
  ('faq-2', 'Peut-on modifier le fond d''écran système ?', 'Pas librement. Apple propose une sélection de fonds ; nous ne pouvons pas y installer une image personnelle. Nous livrons des visuels assortis pour l''iPhone.', true, true, 1),
  ('faq-3', 'Peut-on changer les couleurs de toute l''interface ?', 'Non. Seuls les réglages proposés par Apple sont disponibles, et nous ne promettons aucune recoloration complète.', true, true, 2),
  ('faq-4', 'Comment fonctionnent les widgets ?', 'Avec iOS 26 ou ultérieur, les widgets des apps installées sur l''iPhone peuvent s''afficher dans CarPlay. Ils se règlent dans Réglages > Général > CarPlay > votre véhicule > Widgets.', false, true, 3),
  ('faq-5', 'Quels iPhone sont compatibles ?', 'Les widgets CarPlay demandent iOS 26 ou ultérieur : votre iPhone doit donc être compatible avec cette version. Vérifiez sur le site d''Apple.', false, true, 4),
  ('faq-6', 'Tous les véhicules sont-ils compatibles ?', 'Non, pas forcément. Certaines options dépendent du système CarPlay du véhicule. Nous vérifions votre configuration avant de confirmer.', false, true, 5),
  ('faq-7', 'Comment se passe une commande ?', 'Vous choisissez une création ou une formule, vous envoyez votre demande, nous préparons la personnalisation, puis vous la validez avant livraison.', false, true, 6),
  ('faq-8', 'Comment recevoir sa création ?', 'Les éléments sont livrés sous forme numérique, avec un guide. Les modalités précises vous sont confirmées à la validation de la commande.', false, true, 7),
  ('faq-9', 'Comment utiliser les éléments compatibles ?', 'Notre guide explique chaque étape : réglage du fond d''écran de l''iPhone, ajout des widgets, configuration dans les réglages CarPlay.', false, true, 8)
on conflict (id) do nothing;

insert into public.etapes (id, titre, texte, visible, position) values
  ('etape-1', 'Découvrir les créations', 'Parcourez le catalogue et les styles.', true, 0),
  ('etape-2', 'Choisir', 'Sélectionnez une création ou une formule.', true, 1),
  ('etape-3', 'Envoyer votre demande', 'Indiquez votre véhicule, votre iPhone et vos envies.', true, 2),
  ('etape-4', 'Nous préparons', 'Nous créons une personnalisation compatible avec votre configuration.', true, 3),
  ('etape-5', 'Vous validez', 'Vous vérifiez le résultat avant la livraison.', true, 4),
  ('etape-6', 'Livraison et accompagnement', 'Vous recevez les fichiers et un guide pour les installer.', true, 5)
on conflict (id) do nothing;

insert into public.compatibilites (id, element, apple, offre, niveau, visible, position) values
  ('compat-1', 'Fond d''écran CarPlay', 'Choix parmi les fonds proposés par Apple dans les réglages CarPlay du véhicule.', 'Nous ne pouvons pas le remplacer par une image personnelle', 'non', true, 0),
  ('compat-2', 'Widgets CarPlay', 'Disponibles avec iOS 26 ou ultérieur : widgets des apps de l''iPhone, en piles réglables.', 'Compatible', 'ok', true, 1),
  ('compat-3', 'Disposition des apps', 'Se règle dans Réglages > Général > CarPlay > votre véhicule.', 'Réglage fait par vous, nous vous guidons', 'limite', true, 2),
  ('compat-4', 'Apparence des icônes', 'Modes proposés par Apple (par ex. Défaut, Sombre, Transparent).', 'Réglage Apple, non personnalisable librement', 'limite', true, 3),
  ('compat-5', 'Couleurs de l''interface', 'Aucune recoloration complète n''est possible.', 'Non', 'non', true, 4),
  ('compat-6', 'Fond d''écran et visuels iPhone assortis', 'Créations visuelles livrées pour l''iPhone.', 'Création visuelle', 'ok', true, 5)
on conflict (id) do nothing;

commit;
