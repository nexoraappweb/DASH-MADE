# send-order-file

Envoie au client, par e-mail (Resend), un lien temporaire vers le fichier personnalisé de sa commande, **après accord de l'administrateur** (bouton « Approuver et envoyer le fichier », Admin › Commandes).

## À créer de ton côté
1. Compte Resend (resend.com), domaine d'envoi vérifié (enregistrements DNS SPF/DKIM), clé API.
2. Secrets Supabase (Dashboard › Edge Functions › Secrets, ou `supabase secrets set`) : `RESEND_API_KEY`, `MAIL_FROM` (ex. `Dashmade <commande@ton-domaine.fr>`), facultatifs : `ALLOWED_ORIGIN` (adresse du site), `LINK_DAYS` (1 à 7).
3. Exécuter la migration `005_fichier_commande.sql`.
4. Déployer : `supabase functions deploy send-order-file` (vérification JWT laissée active).

Ne jamais mettre `RESEND_API_KEY` ni la clé `service_role` dans `js/` : elles ne vivent que dans les secrets Supabase.
