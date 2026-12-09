/*
 * CONFIGURATION DASHMADE
 * ----------------------
 * Laisser vide = MODE DÉMONSTRATION LOCAL (données dans ce navigateur uniquement, aucune sécurité).
 *
 * Pour brancher Supabase (voir SUPABASE.md) :
 *   1. Supabase > Project Settings > API (ou « Connect ») : copier « Project URL » et la clé publique
 *      « anon / publishable ».
 *   2. Les coller ci-dessous.
 *
 * NE JAMAIS mettre ici la clé « service_role » ni la clé « secret » : ce fichier est public.
 * La clé « anon/publishable » est faite pour être publique : la sécurité repose sur les politiques RLS.
 */
window.DASHMADE_CONFIG = {
  supabaseUrl: "",       // ex. "https://abcdefghijklmnop.supabase.co"
  supabaseAnonKey: "",   // ex. "sb_publishable_..." ou "eyJhbGciOi..." (clé anon)
  buckets: { medias: "medias", demandes: "demandes" },
  // Application iPhone DASHMADE (widgets CarPlay). Passer à true quand l'app est réellement distribuée,
  // pour afficher sur la fiche d'une création les modèles de widgets associés (js/modeles-widgets.js).
  appIphone: { afficherModeles: false }
};
