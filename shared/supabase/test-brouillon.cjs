/*
 * Test LOCAL du brouillon public.modeles_widgets sur PGlite (PostgreSQL en WebAssembly, sans serveur),
 * avec l'environnement Supabase SIMULÉ de la boutique. Ne se connecte à AUCUN projet Supabase.
 *
 * Usage : (cd website/tests && npm install) puis  node shared/supabase/test-brouillon.cjs
 */
"use strict";
const fs = require("fs");
const path = require("path");
const RACINE = path.resolve(__dirname, "..", "..");
const lire = (p) => fs.readFileSync(path.join(RACINE, p), "utf8");
const pglite = require.resolve("@electric-sql/pglite", { paths: [path.join(RACINE, "website", "tests")] });

const ADMIN = "11111111-1111-4111-8111-111111111111";
const resultats = [];
const ok = (nom, cond, detail = "") => resultats.push({ test: nom, ok: !!cond, detail: cond ? "" : String(detail) });

async function en(db, role, uid, fn) {
  await db.exec("begin");
  try {
    await db.exec(`set local role ${role}`);
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(uid ? { sub: uid, role } : { role })]);
    const r = await fn(db);
    await db.exec("rollback");
    return { ok: true, r };
  } catch (e) {
    await db.exec("rollback").catch(() => {});
    return { ok: false, msg: e.message };
  }
}

(async () => {
  const { PGlite } = await import(pglite.startsWith("/") ? "file://" + pglite : pglite);
  const db = new PGlite();
  await db.exec(lire("website/tests/supabase/environnement-supabase-simule.sql"));

  let refus = null;
  try { await db.exec(lire("shared/supabase/brouillon-modeles-widgets.sql")); } catch (e) { refus = e; }
  ok("Refus si la migration de la boutique est absente", refus && /migration de la boutique/.test(refus.message), refus && refus.message);
  await db.exec("rollback").catch(() => {});

  await db.exec(lire("website/supabase/migrations/20261208120000_dashmade_schema.sql"));
  await db.exec(lire("website/supabase/02_contenu_de_depart.sql"));
  const tablesAvant = (await db.query("select count(*)::int n from pg_tables where schemaname = 'public'")).rows[0].n;
  await db.exec(lire("shared/supabase/brouillon-modeles-widgets.sql"));
  await db.exec(lire("shared/supabase/brouillon-modeles-widgets.sql"));
  const tablesApres = (await db.query("select count(*)::int n from pg_tables where schemaname = 'public'")).rows[0].n;
  ok("Ajoute une seule table, rejouable sans erreur", tablesApres === tablesAvant + 1, `${tablesAvant} → ${tablesApres}`);

  await db.exec(lire("shared/supabase/brouillon-modeles-widgets-contenu.sql"));
  await db.exec(lire("shared/supabase/brouillon-modeles-widgets-contenu.sql"));
  const n = (await db.query("select count(*)::int n from public.modeles_widgets")).rows[0].n;
  ok("Contenu chargé (30 modèles), rejouable", n === 30, n);
  const liens = (await db.query("select count(*)::int n from public.modeles_widgets where creation_boutique is not null")).rows[0].n;
  ok("Liens vers les créations de la boutique conservés (clé étrangère)", liens === 8, liens);

  await db.exec("update public.modeles_widgets set visible = false where id = 'noel-nuit'");
  const lecture = await en(db, "anon", null, (d) => d.query("select * from public.modeles_widgets where visible = true order by position asc"));
  ok("Visiteur : lit les modèles visibles (requête de l'app)", lecture.ok && lecture.r.rows.length === 29, lecture.msg || lecture.r.rows.length);
  const cache = await en(db, "anon", null, (d) => d.query("select id from public.modeles_widgets where id = 'noel-nuit'"));
  ok("Visiteur : ne voit pas un modèle masqué", cache.ok && cache.r.rows.length === 0, cache.msg);
  const ecrit = await en(db, "anon", null, (d) => d.query("insert into public.modeles_widgets (id, nom, univers, palette) values ('x', 'X', 'noel', '{}')"));
  ok("Visiteur : écriture refusée", !ecrit.ok, "écriture acceptée");
  const modif = await en(db, "authenticated", "22222222-2222-4222-8222-222222222222",
    (d) => d.query("update public.modeles_widgets set nom = 'piraté' where id = 'noel-sapin-dore' returning id"));
  ok("Compte non administrateur : aucune modification", modif.ok && modif.r.rows.length === 0, modif.msg);

  await db.exec("insert into prive.admins (email) values ('admin@exemple.fr')");
  await db.query("insert into auth.users (id, email) values ($1, 'admin@exemple.fr')", [ADMIN]);
  const palette = JSON.stringify({ fond_haut: "#000000", fond_bas: "#111111", surface: "#FFFFFF22", texte: "#FFFFFF", accent: "#F2C14E" });
  const ajout = await en(db, "authenticated", ADMIN, (d) => d.query("insert into public.modeles_widgets (id, nom, univers, palette) values ('essai', 'Essai', 'noel', $1::jsonb) returning id", [palette]));
  ok("Administrateur : ajout autorisé", ajout.ok, ajout.msg);
  const voitMasque = await en(db, "authenticated", ADMIN, (d) => d.query("select id from public.modeles_widgets where id = 'noel-nuit'"));
  ok("Administrateur : voit les modèles masqués", voitMasque.ok && voitMasque.r.rows.length === 1, voitMasque.msg);

  const mauvais = [
    ["couleur invalide", `{"fond_haut":"rouge","fond_bas":"#000000","surface":"#000000","texte":"#FFFFFF","accent":"#FFFFFF"}`, "neige"],
    ["décor inconnu", palette, "licorne"],
  ];
  for (const [nom, pal, decor] of mauvais) {
    const r = await en(db, "authenticated", ADMIN, (d) => d.query("insert into public.modeles_widgets (id, nom, univers, palette, decor) values ('y', 'Y', 'noel', $1::jsonb, $2)", [pal, decor]));
    ok(`Contrainte : ${nom} refusé`, !r.ok, "valeur acceptée");
  }

  await db.exec("delete from public.creations where id = 'prisme'").catch(() => {});
  const lien = (await db.query("select creation_boutique from public.modeles_widgets where id = 'boutique-prisme'")).rows[0];
  ok("Création de la boutique supprimée : le lien est retiré, le modèle reste", lien && lien.creation_boutique === null, JSON.stringify(lien));

  let echecs = 0;
  for (const r of resultats) { console.log(`${r.ok ? "OK   " : "ÉCHEC"} ${r.test}${r.detail ? " — " + r.detail : ""}`); if (!r.ok) echecs++; }
  console.log(`\n${resultats.length - echecs}/${resultats.length} tests réussis (PGlite local, Supabase simulé).`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
