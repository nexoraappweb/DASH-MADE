#!/usr/bin/env node
/*
 * Produit shared/supabase/brouillon-modeles-widgets-contenu.sql à partir de shared/modeles-widgets.json.
 * Le fichier produit n'est exécuté nulle part : il sert le jour où la table public.modeles_widgets existera.
 *   node shared/outils/generer-sql-modeles.cjs
 */
"use strict";
const fs = require("fs");
const path = require("path");
const RACINE = path.resolve(__dirname, "..", "..");
const cat = JSON.parse(fs.readFileSync(path.join(RACINE, "shared", "modeles-widgets.json"), "utf8"));
const lit = (v) => (v === null || v === undefined ? "null" : typeof v === "boolean" || typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const colonnes = ["id", "nom", "univers", "resume", "palette", "decor", "typo", "titre", "sous_titre", "horloge",
  "style_photo", "widget_conseille", "photo_conseillee", "creation_boutique", "visible", "position"];
const lignes = cat.modeles.map((m) => "  (" + colonnes.map((c) => (c === "palette" ? `${lit(JSON.stringify(m.palette))}::jsonb` : lit(m[c]))).join(", ") + ")");
const sql = `-- DASHMADE — BROUILLON : contenu de public.modeles_widgets (généré depuis shared/modeles-widgets.json).
-- ⚠️  NON EXÉCUTÉ. À lancer seulement après brouillon-modeles-widgets.sql, dans le SQL Editor de VOTRE projet.
-- Rejouable : un modèle existant est mis à jour, aucun n'est supprimé.
begin;
insert into public.modeles_widgets (${colonnes.join(", ")}) values
${lignes.join(",\n")}
on conflict (id) do update set
${colonnes.filter((c) => c !== "id").map((c) => `  ${c} = excluded.${c}`).join(",\n")};
commit;
`;
const sortie = path.join(RACINE, "shared", "supabase", "brouillon-modeles-widgets-contenu.sql");
fs.writeFileSync(sortie, sql);
console.log(`écrit : ${path.relative(RACINE, sortie)} (${cat.modeles.length} modèles)`);
