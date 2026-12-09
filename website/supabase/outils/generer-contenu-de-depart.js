// Génère supabase/02_contenu_de_depart.sql à partir de js/data.js (contenu de départ du site).
// Usage : node supabase/outils/generer-contenu-de-depart.js
// Le SQL produit n'écrase jamais l'existant (on conflict do nothing).
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.resolve(__dirname, "..", "..");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "js/data.js"), "utf8"), ctx);
const SEED = ctx.window.DM_SEED;
const COLS = {
  categories: ["id", "type", "nom", "description", "image", "style", "visible", "position"],
  creations: ["id", "nom", "categorie_id", "resume", "description", "personnalisable", "inclus", "prix", "prix_barre", "promo", "images", "actif", "en_avant", "position"],
  realisations: ["id", "titre", "categorie_id", "resume", "description", "etiquettes", "vehicule", "date_realisation", "images", "statut", "en_avant", "position"],
  prestations: ["id", "nom", "prix", "prix_prefixe", "prix_barre", "promo", "description", "avantages", "inclus", "possibilites", "livrables", "accompagnement", "compatibilite", "image", "en_avant", "badge", "bouton_texte", "bouton_lien", "visible", "position"],
  faq: ["id", "question", "reponse", "accueil", "visible", "position"],
  etapes: ["id", "titre", "texte", "visible", "position"],
  compatibilites: ["id", "element", "apple", "offre", "niveau", "visible", "position"]
};
const JSONB = new Set(["image", "style", "personnalisable", "inclus", "images", "etiquettes", "avantages"]);
const DEF = { personnalisable: [], inclus: [], images: [], etiquettes: [], avantages: [], visible: true, actif: true, en_avant: false, accueil: false, description: "", resume: "", promo: "", prix_prefixe: "", badge: "", possibilites: "", livrables: "", accompagnement: "", compatibilite: "", vehicule: "", statut: "brouillon", niveau: "ok", apple: "", offre: "", texte: "", reponse: "" };
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const val = (k, v) => {
  if (v === undefined) v = k in DEF ? DEF[k] : null;
  if (v === null) return "null";
  if (JSONB.has(k)) return q(JSON.stringify(v)) + "::jsonb";
  if (typeof v === "boolean" || typeof v === "number") return String(v);
  return q(v);
};
let out = `-- =============================================================================
--  DASHMADE — Contenu de départ (FACULTATIF)
--  Fichier généré depuis js/data.js par supabase/outils/generer-contenu-de-depart.js
--  À exécuter APRÈS la migration 20261208120000_dashmade_schema.sql.
--  N'écrase rien : les éléments déjà présents (même identifiant) sont ignorés.
--  Alternative : Administration > Données et sauvegarde > « Installer le contenu de départ manquant ».
-- =============================================================================

begin;
`;
for (const [col, cols] of Object.entries(COLS)) {
  const rows = SEED[col] || [];
  if (!rows.length) { out += `\n-- ${col} : aucun élément de départ\n`; continue; }
  out += `\ninsert into public.${col} (${cols.join(", ")}) values\n` +
    rows.map((r, i) => "  (" + cols.map((k) => val(k, k === "position" ? (r.position ?? i) : r[k])).join(", ") + ")").join(",\n") +
    `\non conflict (id) do nothing;\n`;
}
out += "\ncommit;\n";
fs.writeFileSync(path.join(root, "supabase/02_contenu_de_depart.sql"), out);
console.log("supabase/02_contenu_de_depart.sql écrit :", Object.entries(COLS).map(([c]) => `${c}=${(SEED[c] || []).length}`).join(" "));
