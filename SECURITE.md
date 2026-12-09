# Sécurité : audit et mesures (v1.7)

## Vérifié par lecture du code et du SQL (non exécuté sur ta base)
- Aucune clé `service_role`, aucun secret ni donnée fournisseur dans `js/`, `index.html`, `config.js`. La clé publique Supabase (`sb_publishable_…`) peut être publique.
- RLS activé sur toutes les tables boutique. Le public lit seulement : catégories/produits visibles, variantes des produits visibles, réglages `is_public`. Commandes, lignes, expéditions, données fournisseur : administrateurs uniquement (`is_admin()`).
- Le public ne peut pas écrire dans les tables : la seule porte d'entrée est la fonction `dm_create_order`, qui recalcule les prix côté serveur.

## Ajouté
- **006_securite_anti_abus.sql** : limitation de débit (commande : 5 par e-mail et par heure, 10 par IP et par heure, 200 au total par heure ; suivi : 8 essais par numéro de commande, 40 par IP, 1000 au total, par 15 min), champ piège `hp`, délai minimum 1,5 s, erreurs sous forme `{error: code}`, codes internes jamais exposés.
- **004** : `dm_create_order_core` n'est plus appelable par le public ; entrées numériques/UUID validées.
- **005** : bucket `dashmade-files` privé ; le client reçoit un lien signé temporaire (jamais une adresse publique).
- Fonction Edge `send-order-file` : refuse tout appel qui n'est pas d'un administrateur, secrets uniquement côté Supabase.

## Limites connues
- L'IP vient des en-têtes de la requête : garde-fou, pas garantie. Les limites par e-mail et globales n'en dépendent pas.
- Une limite par numéro de commande peut bloquer 15 min un vrai client après 8 essais ratés (le prix d'une protection contre le devinage).
- Les numéros `DM-000012` sont séquentiels : le suivi exige aussi l'e-mail, mais mieux vaudrait un suffixe aléatoire (non fait).
- Champ piège et délai sont contournables par un attaquant motivé : ils arrêtent les robots simples. Un captcha (Cloudflare Turnstile) serait l'étape suivante.

## À faire de ton côté (Supabase › Authentication)
1. Désactiver les inscriptions publiques (« Allow new users to sign up ») : seuls tes comptes admin doivent exister.
2. Mot de passe admin long et unique ; activer l'authentification à deux facteurs sur ton compte Supabase.
3. Vérifier que `admin_users` ne contient que toi.
