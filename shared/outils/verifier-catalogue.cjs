#!/usr/bin/env node
/*
 * Catalogue partagé DASHMADE — vérification et diffusion.
 *
 *   node shared/outils/verifier-catalogue.cjs            vérifie puis recopie le catalogue
 *   node shared/outils/verifier-catalogue.cjs --verifier vérifie seulement (aucun fichier écrit ; code 1 si différence)
 *
 * Source unique : shared/modeles-widgets.json
 * Copies produites :
 *   - ios/DashmadeKit/Sources/DashmadeKit/Resources/modeles-widgets.json  (intégré à l'app et aux widgets)
 *   - website/js/modeles-widgets.js                                        (lu par la boutique)
 * Aucun accès réseau, aucune base de données.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const RACINE = path.resolve(__dirname, "..", "..");
const SOURCE = path.join(RACINE, "shared", "modeles-widgets.json");
const COPIE_IOS = path.join(RACINE, "ios", "DashmadeKit", "Sources", "DashmadeKit", "Resources", "modeles-widgets.json");
const COPIE_WEB = path.join(RACINE, "website", "js", "modeles-widgets.js");
const DONNEES_BOUTIQUE = path.join(RACINE, "website", "js", "data.js");

// Valeurs acceptées : identiques aux énumérations Swift de DashmadeKit (Reglages.swift).
const VALEURS = {
  decor: ["aucun", "neige", "guirlande", "etoiles", "collines", "aurore", "sucre_orge", "paillettes", "neon"],
  typo: ["systeme", "arrondie", "serif", "mono", "etroite"],
  horloge: ["numerique", "empilee", "tuiles", "cadran"],
  style_photo: ["pleine", "cadre", "rond"],
  widget_conseille: ["photo", "horloge", "calendrier", "meteo"],
};
const CLES_PALETTE = ["fond_haut", "fond_bas", "surface", "texte", "accent"];

function hexVersRvb(h) {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(h || "");
  if (!m) return null;
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
}
function luminance(rvb) {
  const [r, v, b] = rvb.map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}
function contraste(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function creationsBoutique() {
  const code = fs.readFileSync(DONNEES_BOUTIQUE, "utf8");
  const bac = { window: {} };
  vm.runInNewContext(code, bac, { filename: "data.js", timeout: 2000 });
  return new Set(((bac.window.DM_SEED && bac.window.DM_SEED.creations) || []).map((c) => c.id));
}

function verifier(cat) {
  const erreurs = [];
  const err = (m) => erreurs.push(m);
  if (cat.format !== "dashmade-modeles-widgets") err(`format inattendu : ${cat.format}`);
  if (cat.version !== 1) err(`version non prise en charge : ${cat.version}`);
  if (!Array.isArray(cat.univers) || !Array.isArray(cat.modeles)) { err("univers et modeles doivent être des listes"); return erreurs; }
  const univers = new Set();
  for (const u of cat.univers) {
    if (!u.id || !/^[a-z0-9-]+$/.test(u.id)) err(`univers : identifiant invalide ${JSON.stringify(u.id)}`);
    if (univers.has(u.id)) err(`univers en double : ${u.id}`);
    univers.add(u.id);
    if (!u.nom) err(`univers ${u.id} : nom manquant`);
  }
  const boutique = creationsBoutique();
  const ids = new Set();
  const positions = new Set();
  for (const m of cat.modeles) {
    const ici = `modèle ${m.id}`;
    if (!m.id || !/^[a-z0-9-]+$/.test(m.id)) err(`${ici} : identifiant invalide`);
    if (ids.has(m.id)) err(`modèle en double : ${m.id}`);
    ids.add(m.id);
    if (!m.nom || m.nom.length > 40) err(`${ici} : nom manquant ou trop long (40 max)`);
    if (!univers.has(m.univers)) err(`${ici} : univers inconnu ${m.univers}`);
    if (m.titre && m.titre.length > 28) err(`${ici} : titre trop long (28 max)`);
    if (m.sous_titre && m.sous_titre.length > 40) err(`${ici} : sous-titre trop long (40 max)`);
    for (const [cle, valeurs] of Object.entries(VALEURS)) {
      if (m[cle] !== undefined && !valeurs.includes(m[cle])) err(`${ici} : ${cle} inconnu « ${m[cle]} »`);
    }
    const p = m.palette || {};
    for (const c of CLES_PALETTE) if (!hexVersRvb(p[c])) err(`${ici} : couleur ${c} invalide (${p[c]})`);
    if (hexVersRvb(p.texte) && hexVersRvb(p.fond_haut) && hexVersRvb(p.fond_bas)) {
      for (const f of ["fond_haut", "fond_bas"]) {
        const r = contraste(hexVersRvb(p.texte), hexVersRvb(p[f]));
        if (r < 3) err(`${ici} : texte peu lisible sur ${f} (contraste ${r.toFixed(2)} < 3)`);
      }
    }
    if (m.creation_boutique != null && !boutique.has(m.creation_boutique)) err(`${ici} : création de la boutique inconnue « ${m.creation_boutique} »`);
    if (Number.isInteger(m.position)) { if (positions.has(m.position)) err(`${ici} : position ${m.position} en double`); positions.add(m.position); }
  }
  for (const w of VALEURS.widget_conseille) {
    if (!cat.modeles.some((m) => m.visible !== false && m.widget_conseille === w)) err(`aucun modèle visible conseillé pour le widget ${w}`);
  }
  return erreurs;
}

function contenuWeb(cat) {
  return `/* Fichier généré par shared/outils/verifier-catalogue.cjs — ne pas modifier à la main.
 * Catalogue des modèles de widgets de l'application iPhone DASHMADE, lu par la boutique
 * (lien « creation_boutique » entre une création du site et ses modèles de widgets). */
window.DASHMADE_MODELES_WIDGETS = ${JSON.stringify(cat, null, 2)};
`;
}

function principal() {
  const verifSeule = process.argv.includes("--verifier");
  const texte = fs.readFileSync(SOURCE, "utf8");
  let cat;
  try { cat = JSON.parse(texte); } catch (e) { console.error(`JSON invalide : ${e.message}`); process.exit(1); }
  const erreurs = verifier(cat);
  if (erreurs.length) {
    console.error(`Catalogue refusé (${erreurs.length} problème(s)) :`);
    for (const e of erreurs) console.error("  - " + e);
    process.exit(1);
  }
  const liens = cat.modeles.filter((m) => m.creation_boutique).length;
  console.log(`Catalogue valide : ${cat.univers.length} univers, ${cat.modeles.length} modèles, ${liens} liés à la boutique.`);
  const attendus = [[COPIE_IOS, texte], [COPIE_WEB, contenuWeb(cat)]];
  let differences = 0;
  for (const [fichier, contenu] of attendus) {
    const actuel = fs.existsSync(fichier) ? fs.readFileSync(fichier, "utf8") : null;
    const relatif = path.relative(RACINE, fichier);
    if (actuel === contenu) { console.log(`  à jour : ${relatif}`); continue; }
    if (verifSeule) { differences++; console.error(`  différent : ${relatif} (relancez sans --verifier)`); continue; }
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.writeFileSync(fichier, contenu);
    console.log(`  écrit : ${relatif}`);
  }
  process.exit(differences ? 1 : 0);
}

if (require.main === module) principal();
module.exports = { verifier, contraste, hexVersRvb };
