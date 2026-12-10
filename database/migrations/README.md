Aucune migration pour l'instant (première version). Les futures évolutions du schéma seront ajoutées ici
sous la forme `002_description.sql`, `003_...`, à exécuter dans l'ordre après `schema.sql` et `policies.sql`.

- `004_personnalisation_commande.sql` : à exécuter après 001, 002 et 003 (colonne `customization`, nouvelle version de `dm_create_order`).
- `005_fichier_commande.sql` : colonnes fichier + bucket privé `dashmade-files` (après 004).
- `006_securite_anti_abus.sql` : limitation de débit, champ piège (après 005 ; rejouable).
- `007_suivi_carplay.sql` : historique daté des statuts, livraison estimée, nouveau `dm_track_order` (après 006 ; rejouable).
- `008_email_expedition.sql` : colonne `shipped_email_sent_at` (après 007). `009_fiche_produit.sql` : textes complets du produit (après 001 ; rejouable).
- `010_preuve_sociale.sql` : `dm_live_stats` (visiteurs connectés, commandes 24 h ; après 006).
