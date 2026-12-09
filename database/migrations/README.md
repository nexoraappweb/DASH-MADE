Aucune migration pour l'instant (première version). Les futures évolutions du schéma seront ajoutées ici
sous la forme `002_description.sql`, `003_...`, à exécuter dans l'ordre après `schema.sql` et `policies.sql`.

- `004_personnalisation_commande.sql` : à exécuter après 001, 002 et 003 (colonne `customization`, nouvelle version de `dm_create_order`).
- `005_fichier_commande.sql` : colonnes fichier + bucket privé `dashmade-files` (après 004).
- `006_securite_anti_abus.sql` : limitation de débit, champ piège (après 005 ; rejouable).
