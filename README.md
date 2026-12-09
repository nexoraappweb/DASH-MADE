# Dashmade : site de vente de personnalisation CarPlay / iPhone

Partie 1 à 3 du cahier des charges, à partir de ton `index.html` d'origine (identité, illustrations, univers, boutons Chrome verts conservés).
**Les paiements ne sont pas intégrés** (étape 4) : le bouton de l'écran « Accès complet » affiche « Paiement bientôt disponible ».

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure des écrans et SEO |
| `css/style.css` | Tous les styles (ceux de ton fichier + les ajouts en fin de fichier) |
| `js/app.js` | Application : écrans, univers, widgets, geste vertical, espace admin |
| `js/cloud.js` | Client Supabase minimal (sans dépendance) : connexion admin, lecture/écriture, images |
| `js/config.js` | **À remplir** : URL et clé publique Supabase (vide = mode local) |
| `js/shop.js`, `js/shop-admin.js`, `js/shop-data.js`, `css/shop.css` | Boutique (publique, administration, catalogue de départ, styles). Phase 1 : aucun paiement |
| `js/site-data.js` | Données publiées en mode local (vide par défaut) |
| `assets/` | Image d'accueil, icônes, image de partage |
| `database/` | `schema.sql`, `policies.sql`, `README.md` (ordre d'exécution), `migrations/` |
| `config/.env.example` | Liste des variables à renseigner |
| `manifest.webmanifest` | Métadonnées d'installation |

## Technologies
HTML, CSS, JavaScript sans framework ni bibliothèque. Service externe optionnel : Supabase (base PostgreSQL, authentification, stockage d'images). Polices : Google Fonts (déjà présentes dans ton fichier).

## Deux modes de fonctionnement
- **Mode local** (`js/config.js` vide) : le site fonctionne, l'espace admin (`?admin` dans l'adresse) enregistre sur l'appareil seulement. Il n'est **pas protégé** et ne change rien pour le public. Pour publier : bouton « Télécharger site-data.js », puis remplacer `js/site-data.js` en ligne.
- **Mode en ligne** (Supabase configuré) : connexion e-mail + mot de passe côté serveur, droits d'écriture réservés aux comptes listés dans `admin_users` (règles RLS), modifications visibles immédiatement par tous, historique des 30 dernières versions, images optimisées puis envoyées dans Supabase Storage.

## Espace admin (adresse du site + `?admin`)
Réalisations, Visuels (fonds, vignettes, décor d'accueil), **Widgets (photos dans l'horloge, la météo, le calendrier, le compte à rebours et la scène, pour tous les univers ou un seul ; photo en fond ou photo seule)**, Univers (ajouter, modifier, réordonner, activer/désactiver, supprimer), Avis (ajouter, modifier, ordre, activer/désactiver, note globale réelle uniquement), Contenus (présentation, vision, widgets, comment ça marche, FAQ, conditions, confidentialité, contact), Réglages (prix indicatif, e-mail). Suppressions confirmées. « Exporter mes données » télécharge un JSON.

## Variables
`DM_SUPABASE_URL` et `DM_SUPABASE_ANON_KEY` (publiques) : à recopier dans `js/config.js`. Ne jamais publier la clé `service_role`.

## À compléter par le propriétaire
Conditions d'utilisation, confidentialité, contact (Admin › Contenus), e-mail (Réglages), avis réels (Admin › Avis). Tant qu'ils sont vides, les visiteurs voient « sera publié prochainement ». L'adresse du site dans `index.html` (`canonical`, `og:url`, `og:image`, données structurées) pointe vers `https://nexoraappweb.github.io/` : remplace-la par ta vraie adresse.
