# Base de données Dashmade (Supabase)

Ordre d'exécution dans Supabase › SQL Editor :

1. `schema.sql` : tables, relations, index, historique.
2. `policies.sql` : sécurité (RLS), droits, bucket d'images.
3. Créer ton compte admin (Authentication › Users › Add user), puis exécuter, en remplaçant l'e-mail :
   `insert into public.admin_users (user_id) select id from auth.users where email = 'TON@EMAIL';`
4. `migrations/` : à exécuter dans l'ordre des numéros.
   - `001_boutique.sql` : boutique (catégories, produits, variantes, réglages, données fournisseur privées, structure commandes/expéditions pour la phase 2) + le premier produit. À lancer après les étapes 1 à 3.

Tous les scripts peuvent être relancés sans danger.
   - `002_commande_carplay.sql` : fonction `dm_create_order` (commande unique, prix recalculés côté serveur). À lancer après `001`.
   - `003_suivi_commande.sql` : fonction `dm_track_order` (suivi client par numéro + e-mail). À lancer après `002`.
