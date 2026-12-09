/*
 * Tests de la migration SQL et des politiques RLS de DASHMADE.
 * Moteur : PGlite (PostgreSQL 17 compilé en WebAssembly, exécuté localement, sans serveur).
 * Environnement Supabase SIMULÉ (rôles, auth.users, storage.objects) : voir environnement-supabase-simule.sql.
 * Ce test ne se connecte à AUCUN projet Supabase réel.
 *
 * Usage : cd tests && npm install && node supabase/test-sql-rls.cjs [--json resultats.json]
 */
const fs = require("fs"), path = require("path");
const ROOT = process.env.DASHMADE_ROOT || path.resolve(__dirname, "..", "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const MIGRATION = read("supabase/migrations/20261208120000_dashmade_schema.sql");
const CONTENU = read("supabase/02_contenu_de_depart.sql");
const SIMU = read("tests/supabase/environnement-supabase-simule.sql");

const results = [];
let current = "";
const ok = (name, cond, detail = "") => { results.push({ groupe: current, test: name, ok: !!cond, detail: cond ? "" : String(detail) }); };
const group = (g) => (current = g);

const ADMIN = "11111111-1111-4111-8111-111111111111";
const AUTRE = "22222222-2222-4222-8222-222222222222";
const DEMANDE = "33333333-3333-4333-8333-333333333333";

async function fresh() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(SIMU);
  return db;
}
// Exécute fn en tant que rôle donné (comme PostgREST : set local role + jwt claims), puis annule ou valide.
async function as(db, role, uid, fn, { commit = false } = {}) {
  const claims = JSON.stringify(uid ? { sub: uid, role } : { role });
  await db.exec("begin");
  try {
    await db.exec(`set local role ${role}`);
    await db.query("select set_config('request.jwt.claims', $1, true)", [claims]);
    const r = await fn(db);
    await db.exec(commit ? "commit" : "rollback");
    return { ok: true, r };
  } catch (e) {
    await db.exec("rollback").catch(() => {});
    return { ok: false, e, code: e.code, msg: e.message };
  }
}
const rows = async (db, sql, p) => (await db.query(sql, p)).rows;

(async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const version = (await new PGlite().query("select version() v")).rows[0].v;

  // ------------------------------------------------------------------
  group("Garde-fou");
  {
    const db = await fresh();
    await db.exec("create table public.contenu (id int primary key, texte text)");
    let err = null;
    try { await db.exec(MIGRATION); } catch (e) { err = e; }
    ok("La migration refuse un projet contenant une table « contenu » étrangère", err && /ne semble pas être celui de DASHMADE/.test(err.message), err ? err.message : "aucune erreur");
    await db.exec("rollback").catch(() => {});
    const r = await rows(db, "select to_regclass('public.categories') c, to_regnamespace('prive') p");
    ok("… et ne crée rien (transaction annulée)", r[0].c === null && r[0].p === null, JSON.stringify(r));
  }

  // ------------------------------------------------------------------
  group("Installation");
  const db = await fresh();
  try { await db.exec(MIGRATION); ok("Migration exécutée sur une base vierge", true); } catch (e) { ok("Migration exécutée sur une base vierge", false, e.message); throw e; }
  try { await db.exec(MIGRATION); ok("Migration relancée une 2e fois (idempotente)", true); } catch (e) { ok("Migration relancée une 2e fois (idempotente)", false, e.message); }
  try { await db.exec(CONTENU); await db.exec(CONTENU); ok("Contenu de départ exécuté deux fois sans erreur", true); } catch (e) { ok("Contenu de départ exécuté deux fois sans erreur", false, e.message); }
  const counts = await rows(db, "select (select count(*) from categories)::int c, (select count(*) from creations)::int cr, (select count(*) from prestations)::int p, (select count(*) from faq)::int f, (select count(*) from etapes)::int e, (select count(*) from compatibilites)::int k");
  ok("Contenu de départ : 12 catégories, 8 créations, 3 formules, 9 FAQ, 6 étapes, 6 possibilités (sans doublon)", JSON.stringify(counts[0]) === JSON.stringify({ c: 12, cr: 8, p: 3, f: 9, e: 6, k: 6 }), JSON.stringify(counts[0]));
  const rls = await rows(db, "select tablename, rowsecurity from pg_tables where schemaname='public' order by 1");
  ok("RLS activée sur les 11 tables publiques", rls.length === 11 && rls.every((r) => r.rowsecurity), JSON.stringify(rls));
  const pols = await rows(db, "select count(*)::int n from pg_policies where policyname like 'dashmade%'");
  ok("Politiques créées (sans doublon après 2 exécutions)", pols[0].n === 8 * 4 + 2 + 5 + 7, "nombre : " + pols[0].n);
  const b = await rows(db, "select id, public from storage.buckets order by id");
  ok("Buckets : demandes privé, medias public", JSON.stringify(b) === JSON.stringify([{ id: "demandes", public: false }, { id: "medias", public: true }]), JSON.stringify(b));

  // ------------------------------------------------------------------
  group("Comptes et inscriptions");
  await db.exec("insert into prive.admins (email) values ('admin@exemple.fr')");
  try { await db.query("insert into auth.users (id, email) values ($1, 'Admin@Exemple.fr')", [ADMIN]); ok("Création du compte dont l'e-mail est autorisé (casse ignorée)", true); } catch (e) { ok("Création du compte dont l'e-mail est autorisé (casse ignorée)", false, e.message); }
  let blocked = null; try { await db.query("insert into auth.users (email) values ('intrus@exemple.fr')"); } catch (e) { blocked = e; }
  ok("Inscription d'une adresse non autorisée bloquée", blocked && /Inscriptions fermées/.test(blocked.message), blocked ? blocked.message : "inscription acceptée !");
  // Compte non administrateur préexistant (créé avant la migration) : on contourne le déclencheur pour le test
  await db.exec("alter table auth.users disable trigger dashmade_limiter_inscriptions");
  await db.query("insert into auth.users (id, email) values ($1, 'client@exemple.fr')", [AUTRE]);
  await db.exec("alter table auth.users enable trigger dashmade_limiter_inscriptions");
  for (const [role, uid, exp, label] of [["anon", null, false, "visiteur"], ["authenticated", AUTRE, false, "compte non autorisé"], ["authenticated", ADMIN, true, "administrateur"]]) {
    const r = await as(db, role, uid, (d) => rows(d, "select public.dashmade_est_admin() a"));
    ok(`RPC dashmade_est_admin() = ${exp} pour ${label}`, r.ok && r.r[0].a === exp, r.ok ? JSON.stringify(r.r) : r.msg);
  }
  for (const [role, uid] of [["anon", null], ["authenticated", ADMIN]]) {
    const r = await as(db, role, uid, (d) => rows(d, "select * from prive.admins"));
    ok(`prive.admins illisible par ${role}${uid ? " (même admin)" : ""}`, !r.ok && r.code === "42501", r.ok ? "lisible !" : r.code);
  }

  // ------------------------------------------------------------------
  group("Lecture publique (visiteur)");
  await db.exec("update creations set actif = false where id = 'brume'");
  await db.exec("insert into realisations (id, titre, statut) values ('r-pub', 'Publiée', 'publie'), ('r-brou', 'Brouillon', 'brouillon')");
  await db.exec("update categories set visible = false where id = 'autres'");
  await db.exec(`insert into contenu (cle, valeur) values ('parametres', '{"nom":"Dashmade"}')`);
  {
    const r = await as(db, "anon", null, async (d) => ({
      cr: (await rows(d, "select id from creations")).map((x) => x.id),
      re: (await rows(d, "select id from realisations")).map((x) => x.id),
      ca: (await rows(d, "select id from categories")).map((x) => x.id),
      co: (await rows(d, "select cle from contenu")).map((x) => x.cle)
    }));
    ok("Créations hors ligne invisibles", r.ok && r.r.cr.length === 7 && !r.r.cr.includes("brume"), JSON.stringify(r.r || r.msg));
    ok("Réalisations en brouillon invisibles", r.ok && JSON.stringify(r.r.re) === '["r-pub"]', JSON.stringify(r.r || r.msg));
    ok("Catégories masquées invisibles", r.ok && r.r.ca.length === 11 && !r.r.ca.includes("autres"), JSON.stringify(r.r || r.msg));
    ok("Contenu (paramètres, pages) lisible", r.ok && r.r.co.includes("parametres"), JSON.stringify(r.r || r.msg));
  }
  for (const t of ["brouillons", "medias", "demandes"]) {
    const r = await as(db, "anon", null, (d) => rows(d, `select * from ${t}`));
    ok(`Table ${t} illisible par un visiteur`, !r.ok && r.code === "42501", r.ok ? "lisible !" : r.code);
  }
  {
    const r = await as(db, "authenticated", AUTRE, async (d) => ({ cr: (await rows(d, "select id from creations")).length, de: (await rows(d, "select id from demandes")).length, br: (await rows(d, "select * from brouillons")).length }));
    ok("Compte non autorisé : mêmes droits qu'un visiteur (7 créations, 0 demande, 0 brouillon)", r.ok && r.r.cr === 7 && r.r.de === 0 && r.r.br === 0, JSON.stringify(r.r || r.msg));
  }
  {
    const r = await as(db, "authenticated", ADMIN, async (d) => ({ cr: (await rows(d, "select id from creations")).length, re: (await rows(d, "select id from realisations")).length, ca: (await rows(d, "select id from categories")).length }));
    ok("Administrateur : voit aussi les éléments non publiés", r.ok && r.r.cr === 8 && r.r.re === 2 && r.r.ca === 12, JSON.stringify(r.r || r.msg));
  }

  // ------------------------------------------------------------------
  group("Écriture du contenu");
  {
    const r = await as(db, "anon", null, (d) => d.query("insert into creations (id, nom) values ('pirate', 'X')"));
    ok("Visiteur : ajout de création refusé", !r.ok && r.code === "42501", r.ok ? "accepté !" : r.code);
    const r2 = await as(db, "anon", null, (d) => d.query("update creations set nom = 'Piraté'"));
    ok("Visiteur : modification refusée", !r2.ok && r2.code === "42501", r2.ok ? "acceptée !" : r2.code);
    const r3 = await as(db, "authenticated", AUTRE, (d) => d.query("insert into creations (id, nom) values ('pirate', 'X')"));
    ok("Compte non autorisé : ajout refusé (RLS)", !r3.ok && r3.code === "42501", r3.ok ? "accepté !" : r3.code + " " + r3.msg);
    const r4 = await as(db, "authenticated", AUTRE, async (d) => { await d.query("update creations set nom = 'Piraté' where id = 'epure'"); await d.query("delete from faq"); return rows(d, "select (select nom from creations where id='epure') n, (select count(*)::int from faq) f"); });
    ok("Compte non autorisé : modification et suppression sans effet", r4.ok && r4.r[0].n === "Épure" && r4.r[0].f === 9, JSON.stringify(r4.r || r4.msg));
    const r5 = await as(db, "authenticated", AUTRE, (d) => d.query(`insert into contenu (cle, valeur) values ('page:index', '{}')`));
    ok("Compte non autorisé : modification des pages refusée", !r5.ok, r5.ok ? "acceptée !" : "");
    const r6 = await as(db, "authenticated", ADMIN, async (d) => {
      await d.query("insert into creations (id, nom, categorie_id, prix, images) values ('test-admin', 'Test', 'dark', 19.9, $1::jsonb)", [JSON.stringify([{ url: "https://x/y.webp", chemin: "2026/12/a.webp", alt: "" }])]);
      await d.query("insert into creations (id, nom) values ('test-admin', 'Test 2') on conflict (id) do update set nom = excluded.nom");
      await d.query("update creations set position = 99 where id = 'test-admin'");
      await d.query(`insert into contenu (cle, valeur) values ('page:index', '{"sections":[]}') on conflict (cle) do update set valeur = excluded.valeur`);
      await d.query(`insert into brouillons (entite, entite_id, valeur) values ('creations', 'epure', '{"nom":"Épure v2"}')`);
      const x = await rows(d, "select nom, prix::float p, position, maj_le > cree_le - interval '1 second' m from creations where id = 'test-admin'");
      await d.query("delete from creations where id = 'test-admin'");
      return x;
    });
    ok("Administrateur : ajout, mise à jour (upsert), réordonnancement, pages, brouillons, suppression", r6.ok && r6.r[0].nom === "Test 2" && r6.r[0].p === 19.9 && r6.r[0].position === 99, JSON.stringify(r6.r || r6.msg));
    const r7 = await as(db, "authenticated", ADMIN, (d) => d.query("delete from categories where id = 'dark'"));
    ok("Suppression d'une catégorie utilisée refusée par la base (clé étrangère)", !r7.ok && ["23503", "23001"].includes(r7.code), r7.ok ? "supprimée !" : r7.code);
    const r8 = await as(db, "authenticated", ADMIN, (d) => d.query("delete from categories where id = 'autres'"));
    ok("Suppression d'une catégorie inutilisée acceptée", r8.ok, r8.msg);
    const r9 = await as(db, "authenticated", ADMIN, (d) => d.query("update prestations set bouton_lien = 'javascript:alert(1)' where id = 'premium'"));
    ok("Lien de bouton « javascript: » refusé (contrainte)", !r9.ok && r9.code === "23514", r9.ok ? "accepté !" : r9.code);
    const r10 = await as(db, "authenticated", ADMIN, (d) => d.query("update realisations set statut = 'en_ligne' where id = 'r-pub'"));
    ok("Statut de réalisation inconnu refusé (contrainte)", !r10.ok && r10.code === "23514", r10.ok ? "accepté !" : r10.code);
    const r11 = await as(db, "authenticated", ADMIN, (d) => d.query("insert into creations (id, nom, categorie_id) values ('orpheline', 'X', 'inexistante')"));
    ok("Création avec catégorie inexistante refusée (clé étrangère)", !r11.ok && r11.code === "23503", r11.ok ? "acceptée !" : r11.code);
  }
  {
    const before = await rows(db, "select maj_le from faq where id = 'faq-1'");
    await new Promise((r) => setTimeout(r, 20));
    await db.exec("update faq set question = question || ' ?' where id = 'faq-1'");
    const after = await rows(db, "select maj_le from faq where id = 'faq-1'");
    ok("Horodatage maj_le mis à jour automatiquement", new Date(after[0].maj_le) > new Date(before[0].maj_le), JSON.stringify([before, after]));
  }

  // ------------------------------------------------------------------
  group("Demandes clients");
  {
    const ins = (d, id, email, extra = {}) => d.query("insert into demandes (id, type, statut, prenom, email, donnees, fichiers, note_interne) values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8)", [id, extra.type || "sur-mesure", extra.statut || "nouvelle", "Léa", email, JSON.stringify(extra.donnees || { description: "Test" }), JSON.stringify(extra.fichiers || []), extra.note || ""]);
    const r = await as(db, "anon", null, (d) => ins(d, DEMANDE, "Lea@Exemple.fr", { fichiers: [{ nom: "a.jpg", chemin: DEMANDE + "/1-a.webp" }] }), { commit: true });
    ok("Visiteur : envoi d'une demande avec fichier accepté", r.ok, r.msg);
    const r2 = await as(db, "anon", null, (d) => d.query("insert into demandes (email, statut, note_interne, cree_le) values ('x@exemple.fr', 'terminee', 'piège', '2000-01-01')"), { commit: true });
    const forced = await rows(db, "select statut, note_interne, cree_le > now() - interval '1 minute' recent from demandes where email = 'x@exemple.fr'");
    ok("Statut, note interne et date imposés par le serveur (impossible de les falsifier)", r2.ok && forced[0] && forced[0].statut === "nouvelle" && forced[0].note_interne === "" && forced[0].recent, JSON.stringify(forced) + (r2.msg || ""));
    const r3 = await as(db, "anon", null, (d) => ins(d, "44444444-4444-4444-8444-444444444444", "y@exemple.fr", { fichiers: [{ nom: "a.jpg", chemin: "autre-dossier/a.webp" }] }));
    ok("Fichier joint hors du dossier de la demande refusé", !r3.ok && /Fichier joint invalide/.test(r3.msg), r3.ok ? "accepté !" : r3.msg);
    const six = Array.from({ length: 6 }, (_, i) => ({ nom: i + ".jpg", chemin: "55555555-5555-4555-8555-555555555555/" + i + ".webp" }));
    const r4 = await as(db, "anon", null, (d) => ins(d, "55555555-5555-4555-8555-555555555555", "z@exemple.fr", { fichiers: six }));
    ok("Plus de 5 fichiers refusé", !r4.ok && r4.code === "23514", r4.ok ? "accepté !" : r4.code);
    const r5 = await as(db, "anon", null, (d) => d.query("insert into demandes (email) values ('pas-un-email')"));
    ok("Adresse e-mail invalide refusée", !r5.ok && r5.code === "23514", r5.ok ? "acceptée !" : r5.code);
    for (let i = 0; i < 2; i++) await as(db, "anon", null, (d) => d.query("insert into demandes (email) values ('flood@exemple.fr')"), { commit: true });
    const r6 = await as(db, "anon", null, (d) => d.query("insert into demandes (email) values ('flood@exemple.fr')"), { commit: true });
    const r7 = await as(db, "anon", null, (d) => d.query("insert into demandes (email) values ('FLOOD@exemple.fr')"));
    ok("Limitation anti-abus : 4e demande en 10 min avec la même adresse refusée", r6.ok && !r7.ok && /Trop de demandes/.test(r7.msg), (r6.msg || "") + " / " + (r7.ok ? "acceptée !" : r7.msg));
    const r8 = await as(db, "anon", null, (d) => rows(d, "select * from demandes"));
    ok("Visiteur : impossible de relire les demandes (même la sienne)", !r8.ok && r8.code === "42501", r8.ok ? "lisible !" : r8.code);
    const r9 = await as(db, "anon", null, (d) => d.query("update demandes set statut = 'terminee'"));
    ok("Visiteur : impossible de modifier une demande", !r9.ok, r9.ok ? "modifiée !" : "");
    const r10 = await as(db, "authenticated", ADMIN, async (d) => {
      const l = await rows(d, "select id, email, statut from demandes order by cree_le");
      await d.query("update demandes set statut = 'en_cours', note_interne = 'Rappeler lundi' where id = $1", [DEMANDE]);
      const u = await rows(d, "select statut, note_interne from demandes where id = $1", [DEMANDE]);
      await d.query("delete from demandes where email = 'x@exemple.fr'");
      return { n: l.length, email: l.find((x) => x.id === DEMANDE).email, u: u[0] };
    }, { commit: true });
    ok("Administrateur : lit, change le statut, ajoute une note, supprime", r10.ok && r10.r.n === 5 && r10.r.u.statut === "en_cours" && r10.r.u.note_interne === "Rappeler lundi", JSON.stringify(r10.r || r10.msg));
    ok("Adresse e-mail normalisée en minuscules", r10.ok && r10.r.email === "lea@exemple.fr", JSON.stringify(r10.r || r10.msg));
    const r11 = await as(db, "authenticated", ADMIN, (d) => d.query("update demandes set statut = 'archivee' where id = $1", [DEMANDE]));
    ok("Statut de demande inconnu refusé", !r11.ok && r11.code === "23514", r11.ok ? "accepté !" : r11.code);
  }

  // ------------------------------------------------------------------
  group("Stockage des fichiers (storage.objects)");
  {
    const put = (d, bucket, name) => d.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]);
    const r = await as(db, "anon", null, (d) => put(d, "demandes", DEMANDE + "/1-photo.webp"), { commit: true });
    ok("Visiteur : dépôt d'une image dans le dossier d'une demande", r.ok, r.msg);
    for (let i = 2; i <= 5; i++) await as(db, "anon", null, (d) => put(d, "demandes", `${DEMANDE}/${i}-photo.webp`), { commit: true });
    const r2 = await as(db, "anon", null, (d) => put(d, "demandes", DEMANDE + "/6-photo.webp"));
    ok("6e fichier dans le même dossier refusé", !r2.ok && r2.code === "42501", r2.ok ? "accepté !" : r2.code);
    const r3 = await as(db, "anon", null, (d) => put(d, "demandes", "pas-un-uuid/photo.webp"));
    ok("Dossier qui n'est pas un identifiant de demande refusé", !r3.ok, r3.ok ? "accepté !" : "");
    const r4 = await as(db, "anon", null, (d) => put(d, "demandes", "66666666-6666-4666-8666-666666666666/script.html"));
    ok("Fichier non image refusé", !r4.ok, r4.ok ? "accepté !" : "");
    const r5 = await as(db, "anon", null, (d) => put(d, "medias", "2026/12/pirate.webp"));
    ok("Visiteur : dépôt dans la médiathèque refusé", !r5.ok, r5.ok ? "accepté !" : "");
    const r6 = await as(db, "authenticated", AUTRE, (d) => put(d, "medias", "2026/12/pirate.webp"));
    ok("Compte non autorisé : dépôt dans la médiathèque refusé", !r6.ok, r6.ok ? "accepté !" : "");
    const r7 = await as(db, "anon", null, (d) => rows(d, "select name from storage.objects"));
    ok("Visiteur : fichiers des demandes non listables", r7.ok && r7.r.length === 0, JSON.stringify(r7.r || r7.msg));
    const r8 = await as(db, "authenticated", AUTRE, async (d) => { await d.query("delete from storage.objects"); return rows(d, "select count(*)::int n from storage.objects"); });
    const still = await rows(db, "select count(*)::int n from storage.objects");
    ok("Compte non autorisé : suppression sans effet", r8.ok && still[0].n === 5, JSON.stringify(still));
    const r9 = await as(db, "authenticated", ADMIN, async (d) => {
      await put(d, "medias", "2026/12/logo.webp");
      const n = (await rows(d, "select count(*)::int n from storage.objects where bucket_id = 'demandes'"))[0].n;
      await d.query("delete from storage.objects where name = $1", [DEMANDE + "/5-photo.webp"]);
      return n;
    });
    ok("Administrateur : ajoute dans la médiathèque, lit et supprime les fichiers des demandes", r9.ok && r9.r === 5, JSON.stringify(r9.r || r9.msg));
  }

  // ------------------------------------------------------------------
  const out = { moteur: version, date: new Date().toISOString(), total: results.length, reussis: results.filter((r) => r.ok).length, resultats: results };
  const i = process.argv.indexOf("--json"); if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(out, null, 2));
  let g = "";
  for (const r of results) { if (r.groupe !== g) { g = r.groupe; console.log("\n## " + g); } console.log(`${r.ok ? "  OK " : "  KO "} ${r.test}${r.ok ? "" : "  ->  " + r.detail}`); }
  console.log(`\n${out.reussis}/${out.total} tests réussis — ${version.split(" on ")[0]}`);
  process.exit(out.reussis === out.total ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
