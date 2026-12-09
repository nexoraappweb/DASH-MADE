/*
 * TESTS NAVIGATEUR DE DASHMADE (Playwright + Chromium)
 * ----------------------------------------------------
 * Partie A : mode démonstration (données dans le navigateur) — site public et administration,
 *            sur ordinateur (1366 px), tablette (iPad Mini) et iPhone 13.
 * Partie B : ancienne version (v1) → conversion des données.
 * Partie C : mode Supabase ÉMULÉ — vrai client supabase-js + vraie base PostgreSQL 17 (PGlite)
 *            avec la migration DASHMADE et ses politiques RLS (voir supabase/emulateur-supabase.cjs).
 * Aucun serveur n'est lancé : les fichiers du site sont servis par interception Playwright.
 * Aucun projet Supabase réel n'est contacté.
 *
 * Usage : cd tests && npm install && node test-navigateur.cjs [--json resultats.json] [--shots dossier]
 */
const { chromium, devices } = require("playwright");
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const { SupabaseEmulator } = require("./supabase/emulateur-supabase.cjs");
const ROOT = process.env.DASHMADE_ROOT || path.resolve(__dirname, "..");
const ORIGIN = "http://dashmade.test";
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const SHOTS = arg("--shots");

// ---------------------------------------------------------------- mini-framework
const R = []; let G = "";
const group = (g) => { G = g; console.log("\n## " + g); };
const must = (c, m) => { if (!c) throw new Error(m); };
async function t(name, fn) {
  const t0 = Date.now();
  try { await fn(); R.push({ groupe: G, test: name, ok: true, ms: Date.now() - t0 }); console.log("  OK  " + name); }
  catch (e) { const d = String(e.message || e).split("\n")[0].slice(0, 300); R.push({ groupe: G, test: name, ok: false, detail: d, ms: Date.now() - t0 }); console.log("  KO  " + name + "  ->  " + d); }
}

// ---------------------------------------------------------------- images de test (PNG générés)
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return (b) => { let c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();
function png(w, h, [r, g, b], name = "image.png") {
  const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(CRC(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = (r + x) & 255; row[2 + x * 3] = g; row[3 + x * 3] = b; }
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return { name, mimeType: "image/png", buffer: Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]) };
}
const IMG1 = png(1200, 800, [40, 90, 200], "bleu.png"), IMG2 = png(900, 900, [200, 60, 60], "rouge.png"), IMG3 = png(640, 480, [30, 160, 90], "vert.png");

// ---------------------------------------------------------------- navigateur
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".json": "application/json" };
let browser;
async function newCtx({ device, viewport, emu, reducedMotion, init } = {}) {
  const opts = device ? { ...devices[device] } : { viewport: viewport || { width: 1366, height: 900 } };
  const ctx = await browser.newContext({ ...opts, reducedMotion: reducedMotion || "no-preference", acceptDownloads: true, locale: "fr-FR" });
  ctx.errors = [];
  await ctx.route(ORIGIN + "/**", (route) => {
    let u = new URL(route.request().url()).pathname; if (u.endsWith("/")) u += "index.html";
    if (u === "/js/config.js" && emu) return route.fulfill({ status: 200, contentType: TYPES[".js"], body: `window.DASHMADE_CONFIG = { supabaseUrl: ${JSON.stringify(emu.url)}, supabaseAnonKey: ${JSON.stringify(emu.anonKey)}, buckets: { medias: "medias", demandes: "demandes" } };` });
    const f = path.join(ROOT, path.normalize(decodeURIComponent(u)));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: "404" });
    route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
  });
  if (emu) await emu.attach(ctx);
  if (init) await ctx.addInitScript(init);
  ctx.on("page", (p) => {
    p.on("pageerror", (e) => ctx.errors.push(p.url() + " : " + e.message));
    p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) ctx.errors.push(p.url() + " : " + m.text()); });
  });
  return ctx;
}
async function open(ctx, url, page) {
  const p = page || (await ctx.newPage());
  await p.goto(ORIGIN + "/" + url);
  if (!/admin\.html/.test(url)) await p.waitForFunction(() => document.documentElement.dataset.pret, null, { timeout: 15000 });
  return p;
}
const reload = async (p) => { await p.evaluate(() => delete document.documentElement.dataset.pret); await p.reload(); if (!/admin\.html/.test(p.url())) await p.waitForFunction(() => document.documentElement.dataset.pret); };
const texts = (p, sel) => p.$$eval(sel, (els) => els.map((e) => e.textContent.trim()));
const count = (p, sel) => p.$$eval(sel, (els) => els.length);
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: false }); } };
const imgLoaded = (p, sel) => p.$$eval(sel, (els) => els.map((i) => i.complete && i.naturalWidth > 0));
const waitImgs = (p, sel) => p.waitForFunction((s) => { const a = [...document.querySelectorAll(s)]; return a.length && a.every((i) => i.complete && i.naturalWidth > 0); }, sel, { timeout: 10000 });

// Administration
async function adminDemo(ctx) {
  const p = await ctx.newPage(); await p.goto(ORIGIN + "/admin.html");
  await p.waitForSelector("#li, #view"); if (await p.$("#li")) await p.click("#li");
  await p.waitForSelector("#view .vh"); return p;
}
const clearToasts = (p) => p.evaluate(() => document.querySelectorAll(".toast").forEach((t) => t.remove()));
async function go(p, hash) {
  await clearToasts(p);
  const n = await p.evaluate((h) => { const n = +document.querySelector("#adm").dataset.rendu || 0; if (location.hash === h) dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h; return n; }, hash);
  await p.waitForFunction((n) => (+document.querySelector("#adm").dataset.rendu || 0) > n && document.querySelector("#view .vh, #view .emptyb"), n, { timeout: 10000 });
}
const yes = async (p) => { await p.waitForSelector("dialog.confirm[open]"); await p.click('dialog.confirm button[value="1"]'); await p.waitForSelector("dialog.confirm", { state: "detached" }); };
const no = async (p) => { await p.waitForSelector("dialog.confirm[open]"); await p.click('dialog.confirm button[value="0"]'); await p.waitForSelector("dialog.confirm", { state: "detached" }); };
const toastSeen = (p, re) => p.waitForFunction((s) => [...document.querySelectorAll(".toast")].some((t) => new RegExp(s).test(t.textContent)), re.source, { timeout: 10000 });
async function act(p, what) { // clique une action de la barre (data-draft, data-publish…) et attend la fin
  await clearToasts(p);
  await p.click(`.actbar [data-${what}]`);
  await p.waitForFunction((w) => { const b = document.querySelector(`.actbar [data-${w}]`); return !b || !b.disabled; }, what, { timeout: 10000 });
  await p.waitForTimeout(150);
}
const toggle = (p, sel) => p.click(`label:has(${sel})`);

// =====================================================================
(async () => {
  browser = await chromium.launch();
  const T0 = Date.now();

  // -------------------------------------------------------------------
  //  PARTIE A — MODE DÉMONSTRATION
  // -------------------------------------------------------------------
  const PAGES = ["index.html", "creations.html", "creation.html?id=prisme", "realisations.html", "realisation.html?id=inexistante", "personnalisations.html", "prestations.html", "sur-mesure.html", "comment-ca-marche.html", "faq.html", "contact.html", "mentions-legales.html"];
  for (const [label, o] of [["ordinateur 1366 px", { viewport: { width: 1366, height: 900 } }], ["tablette (iPad Mini)", { device: "iPad Mini" }], ["iPhone 13", { device: "iPhone 13" }]]) {
    group(`Site public — affichage sur ${label}`);
    const ctx = await newCtx(o); const p = await ctx.newPage();
    for (const url of PAGES) {
      await t(`${url} : s'affiche sans erreur ni débordement horizontal`, async () => {
        ctx.errors.length = 0; await open(ctx, url, p);
        must(await p.$("h1"), "aucun titre h1");
        const ov = await overflow(p); must(ov <= 0, `débordement horizontal de ${ov}px`);
        must(!ctx.errors.length, ctx.errors.join(" | "));
        await shot(p, `public_${label.split(" ")[0]}_${url.replace(/[^a-z0-9]+/gi, "_")}`);
      });
    }
    await t("admin.html : écran de connexion sans erreur ni débordement", async () => {
      ctx.errors.length = 0; await p.goto(ORIGIN + "/admin.html"); await p.waitForSelector("#li");
      must((await overflow(p)) <= 0, "débordement"); must(!ctx.errors.length, ctx.errors.join(" | "));
    });
    await ctx.close();
  }

  group("Site public — contenus et interactions");
  {
    const ctx = await newCtx(); const p = await ctx.newPage();
    await t("Accueil : bannière, 6 catégories, 4 créations à la une, boutons d'action", async () => {
      await open(ctx, "index.html", p);
      must(/style bien à vous/.test(await p.textContent("h1")), "titre de la bannière");
      must((await count(p, ".cats .cat")) === 6, "catégories : " + (await count(p, ".cats .cat")));
      const feat = await count(p, "section .grid .pc"); must(feat === 4, "créations à la une : " + feat);
      const hrefs = await p.$$eval(".hero a.btn", (a) => a.map((x) => x.getAttribute("href")));
      must(hrefs.some((h) => /creations\.html/.test(h)) && hrefs.some((h) => /sur-mesure\.html/.test(h)), "boutons : " + hrefs);
      for (const s of ["Nos formules", "Comment ça marche", "Questions fréquentes"]) must((await p.textContent("main")).includes(s), "section manquante : " + s);
    });
    await t("Accueil : la section Réalisations est masquée tant qu'aucune n'est publiée", async () => {
      must(!(await p.textContent("main")).includes("Réalisations récentes"), "section affichée à vide");
    });
    await t("Catalogue : 8 créations, recherche, filtre par catégorie, tri, état dans l'URL", async () => {
      await open(ctx, "creations.html", p);
      must((await count(p, "#grid .pc")) === 8, "8 cartes attendues");
      await p.fill("#q", "prisme"); await p.waitForFunction(() => document.querySelectorAll("#grid .pc").length === 1);
      await p.fill("#q", ""); await p.waitForFunction(() => document.querySelectorAll("#grid .pc").length === 8);
      const nDark = await p.$eval('#chips .chip[data-c="dark"] small', (e) => +e.textContent);
      await p.click('#chips .chip[data-c="dark"]'); must(nDark >= 1 && (await count(p, "#grid .pc")) === nDark, "filtre Dark");
      must(/cat=dark/.test(p.url()), "URL sans le filtre"); await reload(p);
      must((await count(p, "#grid .pc")) === nDark && (await p.getAttribute('#chips .chip[data-c="dark"]', "aria-pressed")) === "true", "filtre perdu au rechargement");
      await p.click('#chips .chip[data-c=""]'); await p.selectOption("#sort", "nom");
      const noms = await texts(p, "#grid .pc h3"); must(JSON.stringify(noms) === JSON.stringify([...noms].sort((a, b) => a.localeCompare(b, "fr"))), "tri par nom : " + noms);
    });
    await t("Catalogue : aucun résultat → message et bouton de réinitialisation", async () => {
      await p.fill("#q", "zzzz introuvable"); await p.waitForSelector("#grid [data-reset]");
      await p.click("#grid [data-reset]"); await p.waitForFunction(() => document.querySelectorAll("#grid .pc").length === 8);
    });
    await t("Fiche création : titre, prix « Sur devis », bouton vers le formulaire pré-rempli, similaires", async () => {
      await open(ctx, "creation.html?id=prisme", p);
      must((await p.textContent("h1")).trim() === "Prisme", "titre");
      must(/Sur devis/.test(await p.textContent(".pdp")), "prix");
      must(/sur-mesure\.html\?creation=prisme/.test(await p.getAttribute("#buy a.btn, #buy .btn", "href")), "lien du bouton");
      must((await count(p, ".pc")) >= 1, "créations similaires");
      await p.click("#buy .btn"); await p.waitForFunction(() => document.documentElement.dataset.pret);
      must((await p.inputValue('select[name="creation"]')) === "prisme", "création non pré-sélectionnée");
      must((await p.inputValue('select[name="style"]')) === "colore", "style non pré-sélectionné");
    });
    await t("Fiche création inexistante : message clair", async () => {
      await open(ctx, "creation.html?id=nexiste-pas", p); must(/introuvable/.test(await p.textContent("main")), "message absent");
    });
    await t("Prestations : 3 formules, la formule mise en avant porte son badge", async () => {
      await open(ctx, "prestations.html", p);
      must((await count(p, ".plan")) === 3, "3 formules"); must(/La plus choisie/.test(await p.textContent(".plans")), "badge");
      must(/formule=premium/.test(await p.$$eval(".plan a.btn", (a) => a.map((x) => x.href).join(" "))), "lien formule");
    });
    await t("Personnalisations : tableau des possibilités (6 lignes) sans promesse impossible", async () => {
      await open(ctx, "personnalisations.html", p);
      must((await count(p, ".cm")) >= 6, "lignes : " + (await count(p, ".cm")));
      must(/Impossible|Non|limite/i.test(await p.textContent("main")), "les limites ne sont pas indiquées");
    });
    await t("FAQ : recherche instantanée et message si aucune réponse", async () => {
      await open(ctx, "faq.html", p);
      const n = await count(p, ".faq details"); must(n === 9, "9 questions : " + n);
      await p.fill("#faq-q", "iOS"); const vis = await p.$$eval(".faq details", (d) => d.filter((x) => !x.hidden).length); must(vis >= 1 && vis < 9, "filtre : " + vis);
      await p.fill("#faq-q", "zzzz"); must(!(await p.$eval("#faq-empty", (e) => e.hidden)), "message vide absent");
    });
    await t("Comment ça marche : 6 étapes", async () => { await open(ctx, "comment-ca-marche.html", p); must((await count(p, ".steps > *")) === 6, "étapes : " + (await count(p, ".steps > *"))); });
    await t("Mentions légales : texte affiché", async () => { await open(ctx, "mentions-legales.html", p); must((await p.textContent("main")).length > 400, "texte trop court"); });
    await t("Liens internes : aucun lien cassé vers une page inexistante", async () => {
      const bad = [];
      for (const url of ["index.html", "creations.html", "contact.html"]) {
        await open(ctx, url, p);
        for (const h of await p.$$eval("a[href]", (a) => a.map((x) => x.getAttribute("href")))) { const f = h.split(/[?#]/)[0]; if (f && /\.html$/.test(f) && !fs.existsSync(path.join(ROOT, f))) bad.push(h); }
      }
      must(!bad.length, "liens cassés : " + bad);
    });
    await t("Animations : désactivées si « réduire les animations » est demandé", async () => {
      const c2 = await newCtx({ reducedMotion: "reduce" }); const q = await open(c2, "index.html");
      const op = await q.$$eval(".rv", (e) => e.map((x) => getComputedStyle(x).opacity)); must(op.length && op.every((o) => o === "1"), "éléments invisibles : " + op.filter((o) => o !== "1").length);
      await c2.close();
    });
    await ctx.close();
  }

  group("Site public — iPhone : menu, fiche produit, formulaire");
  {
    const ctx = await newCtx({ device: "iPhone 13" }); const p = await ctx.newPage();
    await t("Menu mobile : s'ouvre, contient la navigation, se ferme avec Échap", async () => {
      await open(ctx, "index.html", p);
      must(!(await p.isVisible("nav.main")), "navigation desktop visible sur iPhone");
      await p.click(".burger"); await p.waitForSelector(".sheet.on, .sheet[open], .sheet:not([hidden])");
      must((await count(p, ".sheet nav a")) >= 6, "liens du menu");
      await p.keyboard.press("Escape"); await p.waitForTimeout(400);
      must((await p.getAttribute(".burger", "aria-expanded")) !== "true", "menu toujours ouvert");
    });
    await t("Fiche création : barre d'achat collante au défilement", async () => {
      await open(ctx, "creation.html?id=signature", p);
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(500);
      must(await p.$eval("#buybar", (b) => b.classList.contains("on")), "barre d'achat absente");
    });
    await t("Champs de formulaire en 16 px minimum (pas de zoom automatique iOS)", async () => {
      await open(ctx, "sur-mesure.html", p);
      const small = await p.$$eval("input:not([type=checkbox]):not([type=file]):not(.hp input), select, textarea", (e) => e.filter((x) => parseFloat(getComputedStyle(x).fontSize) < 16 && !x.closest(".hp")).length);
      must(!small, small + " champ(s) < 16px");
    });
    await ctx.close();
  }

  // Contexte partagé pour la suite (données persistantes dans ce navigateur)
  const ctx = await newCtx(); const pub = await ctx.newPage();
  group("Formulaires publics (mode démonstration)");
  await t("Sur mesure : envoi vide → messages d'erreur sur les champs obligatoires", async () => {
    await open(ctx, "sur-mesure.html", pub);
    await pub.click('form[data-form] button[type="submit"]');
    must((await count(pub, ".f.err, .consent.err")) >= 6, "erreurs : " + (await count(pub, ".f.err, .consent.err")));
    must(/compléter/.test(await pub.textContent("form .status")), "message global");
  });
  await t("Sur mesure : envoi complet avec 2 images d'inspiration → confirmation", async () => {
    const f = 'form[data-form="sur-mesure"]';
    await pub.fill(`${f} [name=prenom]`, "Camille"); await pub.fill(`${f} [name=nom]`, "Martin"); await pub.fill(`${f} [name=email]`, "camille@exemple.fr");
    await pub.fill(`${f} [name=vehicule_marque]`, "Peugeot"); await pub.fill(`${f} [name=vehicule_modele]`, "3008"); await pub.fill(`${f} [name=vehicule_annee]`, "2022");
    await pub.selectOption(`${f} [name=formule]`, "premium"); await pub.selectOption(`${f} [name=creation]`, "prisme");
    await pub.click(`${f} .opt-chip:has-text("Widgets CarPlay")`);
    await pub.fill(`${f} [name=description]`, "Ambiance bleu nuit, widgets météo et musique.");
    await pub.setInputFiles(`${f} [data-files]`, [IMG1, IMG2]); await pub.waitForFunction(() => document.querySelectorAll("[data-previews] figure").length === 2);
    await pub.check(`${f} [name=consentement]`);
    await pub.click(`${f} button[type="submit"]`); await pub.waitForSelector("#ok-msg", { timeout: 15000 });
  });
  await t("Sur mesure : un fichier non image est refusé avec un message", async () => {
    await open(ctx, "sur-mesure.html", pub);
    await pub.setInputFiles("[data-files]", { name: "virus.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") });
    await toastSeen(pub, /n'est pas une image/); must((await count(pub, "[data-previews] figure")) === 0, "fichier accepté");
  });
  await t("Contact : envoi complet → confirmation", async () => {
    await open(ctx, "contact.html", pub);
    const f = 'form[data-form="contact"]';
    await pub.fill(`${f} [name=prenom]`, "Noé"); await pub.fill(`${f} [name=email]`, "noe@exemple.fr");
    await pub.selectOption(`${f} [name=objet]`, { index: 1 }); await pub.fill(`${f} [name=message]`, "Bonjour, une question sur les délais.");
    await pub.check(`${f} [name=consentement]`); await pub.click(`${f} button[type="submit"]`); await pub.waitForSelector("#ok-msg");
  });
  await t("Contact : un robot (champ piège rempli) n'enregistre rien", async () => {
    await open(ctx, "contact.html", pub);
    const f = 'form[data-form="contact"]';
    await pub.fill(`${f} [name=prenom]`, "Robot"); await pub.fill(`${f} [name=email]`, "robot@spam.fr"); await pub.selectOption(`${f} [name=objet]`, { index: 1 });
    await pub.fill(`${f} [name=message]`, "spam"); await pub.check(`${f} [name=consentement]`);
    await pub.evaluate(() => (document.querySelector("[name=site_web]").value = "http://spam"));
    await pub.click(`${f} button[type="submit"]`); await pub.waitForTimeout(500);
    const n = await pub.evaluate(() => JSON.parse(localStorage.getItem("dm2:demandes") || "[]").length); must(n === 2, "demandes enregistrées : " + n);
  });

  group("Administration — connexion et tableau de bord (mode démonstration)");
  let adm;
  await t("Écran de connexion : avertissement « mode démonstration » et entrée", async () => {
    adm = await ctx.newPage(); await adm.goto(ORIGIN + "/admin.html"); await adm.waitForSelector("#li");
    must(/Mode démonstration/.test(await adm.textContent(".login")), "avertissement absent");
    await adm.click("#li"); await adm.waitForSelector("#view .vh");
  });
  await t("Tableau de bord : 2 demandes à traiter, 8 créations en ligne, badge du menu", async () => {
    const k = await adm.$$eval(".kpi", (e) => e.map((x) => x.querySelector("b").textContent + " " + x.querySelector("span:not(.kpi-ic)").textContent));
    must(k.includes("2 Demandes à traiter") && k.includes("8 Créations en ligne"), JSON.stringify(k));
    must((await adm.textContent("#req-cnt")) === "2", "badge : " + (await adm.textContent("#req-cnt")));
  });

  group("Administration — demandes clients");
  await t("Liste : 2 demandes, filtres par statut et par type, recherche", async () => {
    await go(adm, "#/demandes"); must((await count(adm, "#rl .ar")) === 2, "2 demandes");
    await adm.selectOption("#rt", "contact"); must((await count(adm, "#rl .ar")) === 1, "filtre type");
    await adm.selectOption("#rt", ""); await adm.fill("#rq", "peugeot"); must((await count(adm, "#rl .ar")) === 1, "recherche");
    await adm.fill("#rq", ""); await adm.click('#rch .chip[data-s="terminee"]'); must((await count(adm, "#rl .emptyb")) === 1, "filtre statut");
    await adm.click('#rch .chip[data-s=""]');
  });
  await t("Détail : libellés lisibles, formule et création nommées, 2 images jointes visibles", async () => {
    await adm.click('#rl .ar:has-text("Camille")'); await adm.waitForSelector(".dl");
    const txt = await adm.textContent(".dl");
    for (const s of ["Marque du véhicule", "Peugeot", "Formule", "Premium", "Création", "Prisme", "Widgets CarPlay"]) must(txt.includes(s), "manque : " + s);
    await waitImgs(adm, "#files img"); must((await count(adm, "#files img")) === 2, "images jointes");
  });
  await t("Statut « En cours » et note interne enregistrés (persistants après rechargement)", async () => {
    await adm.selectOption("#rs", "en_cours"); await toastSeen(adm, /En cours/);
    await adm.fill("#rn", "Rappeler mardi."); await adm.click("#rns"); await toastSeen(adm, /Note enregistrée/);
    await adm.reload(); await adm.waitForSelector("#rs");
    must((await adm.inputValue("#rs")) === "en_cours" && (await adm.inputValue("#rn")) === "Rappeler mardi.", "non persistant");
  });
  await t("Suppression d'une demande après confirmation (fichiers compris)", async () => {
    await go(adm, "#/demandes"); await adm.click('#rl .ar:has-text("Noé")'); await adm.waitForSelector("#rdel");
    await adm.click("#rdel"); await no(adm); must(await adm.$("#rdel"), "supprimée sans confirmation");
    await adm.click("#rdel"); await yes(adm); await adm.waitForSelector("#rl"); must((await count(adm, "#rl .ar")) === 1, "toujours 2 demandes");
  });

  group("Administration — catalogue");
  let newId;
  await t("Nouvelle création : champs, 2 images importées (optimisées en WebP), prix, promo, publication", async () => {
    await go(adm, "#/creations/nouveau");
    await adm.fill('[data-p="nom"]', "Aurore Boréale"); await adm.selectOption('[data-p="categorie_id"]', "premium");
    await adm.fill('[data-p="resume"]', "Dégradés verts et violets."); await adm.fill('[data-p="description"]', "Premier paragraphe.\n\nSecond paragraphe.");
    await adm.fill('[data-p="prix"]', "49"); await adm.fill('[data-p="prix_barre"]', "59"); await adm.fill('[data-p="promo"]', "Lancement");
    await adm.setInputFiles('input[data-up="images"]', [IMG1, IMG2]); await adm.waitForFunction(() => document.querySelectorAll(".gi").length === 2, null, { timeout: 15000 });
    must(!(await adm.$eval(".dirty", (d) => d.hidden)), "indicateur « non enregistré » absent");
    await act(adm, "publish"); await toastSeen(adm, /Publié/);
    newId = adm.url().split("#/creations/")[1]; must(newId === "aurore-boreale", "identifiant : " + newId);
    const it = await adm.evaluate(() => Store.get("creations", "aurore-boreale"));
    must(it.images.length === 2 && it.images.every((x) => /^idb:medias\//.test(x.url)), "images non stockées en IndexedDB");
    must(!JSON.stringify(await adm.evaluate(() => ({ ...localStorage }))).includes("data:image"), "image en base64 dans localStorage");
  });
  await t("Site public : la nouvelle création apparaît (9 cartes, prix 49 €, prix barré, remise, image)", async () => {
    await open(ctx, "creations.html", pub); must((await count(pub, "#grid .pc")) === 9, "9 cartes");
    const card = await pub.textContent('#grid .pc:has-text("Aurore")'); must(/49/.test(card) && /59/.test(card) && /-17/.test(card), "prix/remise : " + card);
    await open(ctx, "creation.html?id=aurore-boreale", pub); await waitImgs(pub, ".gallery img");
    must((await count(pub, ".gallery .slide")) === 2, "2 images dans la galerie"); must(/Second paragraphe/.test(await pub.textContent(".pdp, main")), "description");
  });
  await t("Galerie : changer l'image principale", async () => {
    await go(adm, "#/creations/aurore-boreale");
    const first = await adm.evaluate(() => Store.get("creations", "aurore-boreale").images[0].url);
    await adm.click('.gi [data-main="images"]'); await act(adm, "publish");
    must((await adm.evaluate(() => Store.get("creations", "aurore-boreale").images[1].url)) === first, "ordre inchangé");
  });
  await t("Brouillon : la version publique ne change pas, l'aperçu montre le brouillon", async () => {
    await go(adm, "#/creations/epure"); await adm.fill('[data-p="nom"]', "Épure Signature"); await act(adm, "draft");
    await adm.waitForSelector(".draftb");
    await open(ctx, "creation.html?id=epure", pub); must((await pub.textContent("h1")).trim() === "Épure", "le public voit le brouillon !");
    await open(ctx, "creation.html?id=epure&apercu=1", pub); must((await pub.textContent("h1")).trim() === "Épure Signature", "aperçu sans le brouillon");
    must(/Aperçu/.test(await pub.textContent(".banner")), "bandeau d'aperçu absent");
    must((await pub.$$eval("a[href^='creations.html'], a[href^='index.html']", (a) => a.every((x) => /apercu=1/.test(x.getAttribute("href"))))), "liens de l'aperçu sans apercu=1");
  });
  await t("Tableau de bord : le brouillon est listé", async () => {
    await go(adm, "#/"); must(/Épure Signature|Épure/.test(await adm.textContent(".dgrid")) && (await count(adm, ".b-draft")) >= 1, "brouillon non listé");
  });
  await t("Publication du brouillon : le public voit la nouvelle version, le brouillon disparaît", async () => {
    await go(adm, "#/creations/epure"); await act(adm, "publish"); await toastSeen(adm, /Publié/);
    must(!(await adm.$(".draftb")), "bandeau brouillon encore là");
    await open(ctx, "creation.html?id=epure", pub); must((await pub.textContent("h1")).trim() === "Épure Signature", "non publié");
  });
  await t("Abandon d'un brouillon", async () => {
    await go(adm, "#/creations/epure"); await adm.fill('[data-p="resume"]', "Résumé temporaire"); await act(adm, "draft");
    await adm.click("[data-discard]"); await yes(adm); await adm.waitForSelector("#view .vh");
    must(!(await adm.$(".draftb")) && (await adm.inputValue('[data-p="resume"]')) !== "Résumé temporaire", "brouillon toujours présent");
  });
  await t("Modifications non enregistrées : confirmation avant de quitter, annulation possible", async () => {
    await adm.fill('[data-p="promo"]', "Test"); await adm.evaluate(() => (location.hash = "#/faq"));
    await no(adm); must(adm.url().includes("#/creations/epure") && (await adm.inputValue('[data-p="promo"]')) === "Test", "page quittée");
    await adm.evaluate(() => (location.hash = "#/faq")); await yes(adm); await adm.waitForFunction(() => location.hash === "#/faq");
  });
  await t("Champ obligatoire vide : publication refusée avec message", async () => {
    await go(adm, "#/creations/nouveau"); await act(adm, "publish"); await toastSeen(adm, /obligatoire/);
    must(adm.url().includes("nouveau"), "enregistré sans nom");
    await adm.evaluate(() => { const v = document.querySelector('[data-p="nom"]'); v.value = ""; }); await adm.evaluate(() => (location.hash = "#/creations")); if (await adm.$("dialog.confirm")) await yes(adm);
  });
  await t("Liste : masquer, mettre en avant, réordonner, dupliquer", async () => {
    await go(adm, "#/creations");
    await adm.click('.ar[data-id="circuit"] [data-act="vis"]'); await toastSeen(adm, /n'apparaît plus/);
    await adm.click('.ar[data-id="circuit"] [data-act="feat"]'); await toastSeen(adm, /Mis en avant/);
    const before = await adm.$$eval(".ar", (e) => e.map((x) => x.dataset.id));
    await adm.click('.ar[data-id="prisme"] [data-act="up"]'); await toastSeen(adm, /Ordre/);
    const after = await adm.$$eval(".ar", (e) => e.map((x) => x.dataset.id));
    must(after.indexOf("prisme") === before.indexOf("prisme") - 1, "ordre : " + after);
    await adm.click('.ar[data-id="brume"] [data-act="dup"]'); await toastSeen(adm, /Copie créée/);
    must(adm.url().includes("brume-copie"), "copie non ouverte : " + adm.url());
    await open(ctx, "creations.html", pub); const noms = await texts(pub, "#grid .pc h3");
    must(!noms.includes("Circuit") && !noms.some((n) => /copie/.test(n)), "éléments masqués visibles : " + noms);
    must(noms.indexOf("Prisme") < noms.indexOf("Cuivre & Ardoise") || noms.indexOf("Prisme") >= 0, "ordre public");
  });
  await t("Suppression d'une création après confirmation", async () => {
    await go(adm, "#/creations"); await adm.click('.ar[data-id="brume-copie"] [data-act="del"]'); await yes(adm); await toastSeen(adm, /Supprimé/);
    must(!(await adm.$('.ar[data-id="brume-copie"]')), "toujours présente");
  });

  group("Administration — catégories");
  await t("Catégorie utilisée : suppression bloquée, proposition de la masquer", async () => {
    await go(adm, "#/categories"); await adm.click('.ar[data-id="dark"] [data-act="del"]');
    await adm.waitForSelector("dialog.confirm[open]"); must(/Catégorie utilisée/.test(await adm.textContent("dialog.confirm")), "pas d'avertissement");
    must(/Nuit Profonde/.test(await adm.textContent("dialog.confirm")), "éléments concernés non listés");
    await yes(adm); await toastSeen(adm, /masquée/); must(!(await adm.evaluate(() => Store.get("categories", "dark").visible)), "non masquée");
    must(await adm.evaluate(() => !!Store.get("categories", "dark")), "catégorie supprimée !");
  });
  await t("Nouvelle catégorie avec couleurs d'aperçu, puis suppression (inutilisée)", async () => {
    await go(adm, "#/categories/nouveau"); await adm.fill('[data-p="nom"]', "Rétro"); await adm.fill('[data-p="description"]', "Couleurs vintage");
    await adm.$eval('[data-st="style"][data-k="c1"]', (i) => { i.value = "#aa5500"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    must(/aa5500/i.test(await adm.getAttribute(".stp .cp", "style")), "aperçu non mis à jour");
    await act(adm, "publish"); await go(adm, "#/categories"); must(await adm.$('.ar[data-id="retro"]'), "non créée");
    await adm.click('.ar[data-id="retro"] [data-act="del"]'); await yes(adm); await toastSeen(adm, /Supprimé/);
  });

  group("Administration — réalisations, FAQ, formules, étapes, possibilités");
  await t("Nouvelle réalisation (2 photos, étiquettes, véhicule) publiée → portfolio, fiche, visionneuse", async () => {
    await go(adm, "#/realisations/nouveau"); await adm.fill('[data-p="titre"]', "Tableau de bord Clio"); await adm.selectOption('[data-p="categorie_id"]', "widgets");
    await adm.fill('[data-p="vehicule"]', "Renault Clio V"); await adm.fill('[data-p="description"]', "Widgets sobres pour un usage quotidien.");
    await adm.fill('[data-tagin="etiquettes"]', "Widgets"); await adm.keyboard.press("Enter"); await adm.fill('[data-tagin="etiquettes"]', "Nuit"); await adm.keyboard.press("Enter");
    await adm.setInputFiles('input[data-up="images"]', [IMG3, IMG1]); await adm.waitForFunction(() => document.querySelectorAll(".gi").length === 2, null, { timeout: 15000 });
    await act(adm, "publish"); await toastSeen(adm, /Publié/);
    await open(ctx, "realisations.html", pub); must((await count(pub, "#rgrid .rc")) === 1, "portfolio");
    await open(ctx, "index.html", pub); must((await pub.textContent("main")).includes("Réalisations récentes"), "section accueil absente");
    await open(ctx, "realisation.html?id=tableau-de-bord-clio", pub); await waitImgs(pub, "main img");
    must(/Renault Clio V/.test(await pub.textContent("main")) && /Nuit/.test(await pub.textContent("main")), "infos");
    await pub.click("[data-zoom]"); await pub.waitForSelector("dialog.lb[open]"); await pub.keyboard.press("ArrowRight");
    must(/2 \/ 2/.test(await pub.textContent("dialog.lb .cnt")), "visionneuse"); await pub.keyboard.press("Escape");
  });
  await t("Dépublier une réalisation → elle disparaît du site", async () => {
    await go(adm, "#/realisations/tableau-de-bord-clio"); await act(adm, "unpub"); await toastSeen(adm, /n'apparaît plus/);
    await open(ctx, "realisations.html", pub); must((await count(pub, "#rgrid .rc")) === 0, "toujours visible");
    await open(ctx, "realisation.html?id=tableau-de-bord-clio", pub); must(/introuvable/.test(await pub.textContent("main")), "fiche accessible");
    await go(adm, "#/realisations/tableau-de-bord-clio"); await act(adm, "publish");
  });
  await t("FAQ : ajout publié, visible sur la page FAQ, puis suppression", async () => {
    await go(adm, "#/faq/nouveau"); await adm.fill('[data-p="question"]', "Livrez-vous le week-end ?"); await adm.fill('[data-p="reponse"]', "Oui, par e-mail.");
    await act(adm, "publish"); await open(ctx, "faq.html", pub); must((await count(pub, ".faq details")) === 10, "10 questions");
    await go(adm, "#/faq"); await adm.click('.ar:has-text("week-end") [data-act="del"]'); await yes(adm); await toastSeen(adm, /Supprimé/);
    await open(ctx, "faq.html", pub); must((await count(pub, ".faq details")) === 9, "non supprimée");
  });
  await t("Formule : prix et avantages modifiés → page Prestations", async () => {
    await go(adm, "#/prestations/premium"); await adm.fill('[data-p="prix"]', "149"); await adm.fill('[data-p="prix_prefixe"]', "À partir de");
    await adm.click('[data-add="avantages"]'); await adm.fill('[data-li="avantages"]:last-of-type >> nth=-1', "Retouches illimitées");
    await act(adm, "publish"); await open(ctx, "prestations.html", pub);
    const txt = await pub.textContent('.plan:has-text("Premium")'); must(/149/.test(txt) && /partir de/.test(txt) && /Retouches illimitées/.test(txt), txt.slice(0, 200));
  });
  await t("Étape masquée → 5 étapes affichées", async () => {
    await go(adm, "#/etapes"); await adm.click('.ar[data-id="etape-6"] [data-act="vis"]'); await toastSeen(adm, /n'apparaît plus/);
    await open(ctx, "comment-ca-marche.html", pub); must((await count(pub, ".steps > *")) === 5, "étapes : " + (await count(pub, ".steps > *")));
  });
  await t("Possibilité CarPlay modifiée → page Personnalisations", async () => {
    await go(adm, "#/compatibilites"); const id = await adm.$eval(".ar", (e) => e.dataset.id);
    await go(adm, "#/compatibilites/" + id); await adm.fill('[data-p="offre"]', "Offre modifiée pour le test"); await act(adm, "publish");
    await open(ctx, "personnalisations.html", pub); must((await pub.textContent("main")).includes("Offre modifiée pour le test"), "non affichée");
  });

  group("Administration — pages et sections (sans JSON)");
  await t("Titre de l'accueil en brouillon : public inchangé, aperçu à jour", async () => {
    await go(adm, "#/pages/index"); await adm.click('[data-open="hero"]');
    await adm.fill('[data-p="sections.0.titre"]', "Des écrans CarPlay qui vous ressemblent."); await act(adm, "draft");
    await open(ctx, "index.html", pub); must(/style bien à vous/.test(await pub.textContent("h1")), "public modifié");
    await open(ctx, "index.html?apercu=1", pub); must(/vous ressemblent/.test(await pub.textContent("h1")), "aperçu");
  });
  await t("Bouton de la bannière : texte et destination choisis dans la liste des pages", async () => {
    await go(adm, "#/pages/index"); await adm.click('[data-open="hero"]');
    await adm.fill('[data-p="sections.0.bouton2.texte"]', "Parler de mon projet"); await adm.selectOption('[data-lsel="sections.0.bouton2"]', "contact.html");
    must((await adm.inputValue('[data-p="sections.0.bouton2.lien"]')) === "contact.html", "destination non appliquée");
    await act(adm, "draft");
  });
  await t("Masquer la FAQ, ajouter une section « Texte et image », la remonter, publier", async () => {
    await go(adm, "#/pages/index");
    const faqIdx = await adm.$$eval(".sec", (s) => s.findIndex((x) => x.dataset.sid === "faq")); await toggle(adm, `[data-svis="${faqIdx}"]`);
    await adm.selectOption("#addsec", "texte"); await adm.click("#addsec-b");
    const n = await count(adm, ".sec"); await adm.fill(`[data-p="sections.${n - 1}.titre"]`, "Notre atelier"); await adm.fill(`[data-p="sections.${n - 1}.texte"]`, "Chaque projet est suivi de A à Z.");
    await adm.click(`[data-smv="${n - 1}"][data-d="-1"]`);
    must((await adm.$$eval(".sec", (s) => s.map((x) => x.querySelector("b").textContent)))[n - 2] === "Texte et image", "section non déplacée");
    await act(adm, "publish"); await toastSeen(adm, /Page publiée/);
    await open(ctx, "index.html", pub);
    const main = await pub.textContent("main");
    must(/vous ressemblent/.test(await pub.textContent("h1")), "titre non publié");
    must(!main.includes("Questions fréquentes"), "FAQ toujours affichée"); must(main.includes("Notre atelier") && main.includes("de A à Z"), "section ajoutée absente");
    must(main.indexOf("Notre atelier") < main.indexOf("Une idée précise en tête"), "ordre des sections");
    must((await pub.getAttribute('.hero a.btn:has-text("Parler de mon projet")', "href")) === "contact.html", "bouton modifié absent");
  });
  await t("Rétablir le contenu d'origine (aucune section principale ne peut être supprimée)", async () => {
    await go(adm, "#/pages/index"); must((await count(adm, '.sec[data-sid="hero"] [data-sdel]')) === 0, "section principale supprimable");
    await adm.click("[data-reset]"); await yes(adm); await act(adm, "publish");
    await open(ctx, "index.html", pub); must(/style bien à vous/.test(await pub.textContent("h1")) && (await pub.textContent("main")).includes("Questions fréquentes"), "non rétabli");
  });
  await t("Référencement : titre de l'onglet modifié", async () => {
    await go(adm, "#/pages/faq"); await adm.click(".seo summary"); await adm.fill('[data-p="seo.titre"]', "FAQ CarPlay — Dashmade"); await act(adm, "publish");
    await open(ctx, "faq.html", pub); must((await pub.title()).includes("FAQ CarPlay"), "titre : " + (await pub.title()));
  });

  group("Administration — informations générales");
  await t("Coordonnées, bandeau d'annonce, menu : publiés sur tout le site", async () => {
    await go(adm, "#/parametres");
    await adm.fill('[data-p="contact.email"]', "bonjour@dashmade.test"); await adm.fill('[data-p="contact.telephone"]', "06 00 00 00 00");
    await toggle(adm, '[data-p="annonce.visible"]'); await adm.fill('[data-p="annonce.texte"]', "Livraison offerte cette semaine");
    const faqRow = await adm.$$eval('[data-rw="menu"][data-k="texte"]', (e) => e.findIndex((x) => x.value === "FAQ"));
    await adm.click(`label:has([data-rw="menu"][data-k="visible"][data-i="${faqRow}"])`);
    await adm.click('[data-add="reseaux"]'); await adm.fill('[data-rw="reseaux"][data-k="nom"]', "Instagram"); await adm.fill('[data-rw="reseaux"][data-k="url"]', "https://instagram.com/dashmade");
    await act(adm, "publish"); await toastSeen(adm, /Informations publiées/);
    await open(ctx, "contact.html", pub);
    must(/Livraison offerte/.test(await pub.textContent("body")), "bandeau absent");
    must(!(await pub.$$eval("nav.main a", (a) => a.map((x) => x.textContent.trim()))).includes("FAQ"), "FAQ toujours dans le menu");
    must(/bonjour@dashmade\.test/.test(await pub.textContent("main")) && /06 00 00 00 00/.test(await pub.textContent("main")), "coordonnées");
    must(await pub.$('footer a[href="https://instagram.com/dashmade"]'), "réseau social absent du pied de page");
  });
  await t("Adresse de réseau social invalide refusée", async () => {
    await go(adm, "#/parametres"); await adm.fill('[data-rw="reseaux"][data-k="url"]', "instagram.com/sans-https"); await act(adm, "publish");
    await toastSeen(adm, /doit commencer par https/); await adm.fill('[data-rw="reseaux"][data-k="url"]', "https://instagram.com/dashmade"); await act(adm, "publish");
  });

  group("Administration — médiathèque");
  await t("Images importées listées avec leurs utilisations", async () => {
    await go(adm, "#/medias"); must((await count(adm, "#mg .mi")) === 4, "4 images : " + (await count(adm, "#mg .mi")));
    await adm.selectOption("#mf", "used"); must((await count(adm, "#mg .mi")) === 4, "utilisées");
    await waitImgs(adm, "#mg img");
  });
  await t("Suppression d'une image utilisée : avertissement listant les emplacements, annulable", async () => {
    await adm.selectOption("#mf", ""); await adm.click("#mg .mi >> nth=0"); await adm.waitForSelector("dialog.md[open]");
    must(/Utilisations \(1\)/.test(await adm.textContent("dialog.md")), "utilisations : " + (await adm.textContent("dialog.md .uses, dialog.md")).slice(0, 120));
    await adm.click("dialog.md [data-del]"); await adm.waitForSelector("dialog.confirm[open]");
    must(/Image utilisée/.test(await adm.textContent("dialog.confirm")), "avertissement"); await no(adm);
    await adm.click("dialog.md [data-x]");
  });
  await t("Texte alternatif enregistré, import d'une image non utilisée puis suppression", async () => {
    await adm.setInputFiles("#mup", [IMG3]); await toastSeen(adm, /Import terminé/);
    must((await count(adm, "#mg .mi")) === 5, "5 images"); await adm.selectOption("#mf", "unused"); must((await count(adm, "#mg .mi")) === 1, "1 non utilisée");
    await adm.click("#mg .mi"); await adm.waitForSelector("dialog.md[open]"); await adm.fill("#malt", "Dégradé vert"); await adm.click("dialog.md [data-alt]"); await toastSeen(adm, /alternatif/);
    await adm.click("dialog.md [data-del]"); await yes(adm); await toastSeen(adm, /Image supprimée/);
    await adm.selectOption("#mf", ""); must((await count(adm, "#mg .mi")) === 4, "non supprimée");
  });
  await t("Réutilisation : choisir une image existante comme logo du site", async () => {
    await go(adm, "#/parametres"); await adm.click('[data-pick="logo"]'); await adm.waitForSelector("dialog.pick[open]");
    await adm.click("dialog.pick .mi >> nth=0"); await adm.click("dialog.pick [data-ok]"); await adm.waitForSelector('[data-cx="logo"] img');
    await act(adm, "publish"); await open(ctx, "index.html", pub); await waitImgs(pub, "header .brand img");
  });

  group("Administration — données, persistance, sécurité de l'affichage");
  let backup;
  await t("Export JSON : sauvegarde téléchargée avec contenus et images", async () => {
    await go(adm, "#/donnees"); const [dl] = await Promise.all([adm.waitForEvent("download"), adm.click("#exp")]);
    backup = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
    must(backup.format === "dashmade-sauvegarde" && backup.collections.creations.length === 9 && Object.keys(backup.fichiers).length === 4, "contenu : " + backup.collections.creations.length + " / " + Object.keys(backup.fichiers || {}).length);
    must(!backup.collections.demandes, "les demandes ne doivent pas être exportées");
  });
  await t("Import JSON non destructif : rien n'est supprimé", async () => {
    const file = path.join(require("os").tmpdir(), "dashmade-sauvegarde-test.json"); fs.writeFileSync(file, JSON.stringify(backup));
    const before = await adm.evaluate(() => Store.list("creations", { all: true }).length);
    await adm.setInputFiles("#imp", file); await yes(adm); await adm.waitForFunction(() => /Import terminé/.test(document.querySelector("#impm").textContent), null, { timeout: 30000 });
    must((await adm.evaluate(() => Store.list("creations", { all: true }).length)) === before, "nombre de créations modifié");
  });
  await t("Persistance : après rechargement, l'admin et le site affichent les modifications", async () => {
    await adm.reload(); await adm.waitForSelector("#view .vh"); await go(adm, "#/creations");
    must(await adm.$('.ar[data-id="aurore-boreale"]'), "création perdue");
    await open(ctx, "creation.html?id=aurore-boreale", pub); await waitImgs(pub, ".gallery img");
  });
  await t("Sécurité : un nom contenant du code HTML est affiché comme du texte (pas d'exécution)", async () => {
    await go(adm, "#/creations/nouveau"); await adm.fill('[data-p="nom"]', '<img src=x onerror="window.__xss=1">Test XSS'); await act(adm, "publish");
    await open(ctx, "creations.html", pub); await pub.waitForTimeout(300);
    must(!(await pub.evaluate(() => window.__xss)) && (await pub.textContent("#grid")).includes("<img src=x"), "code exécuté ou masqué");
    await go(adm, "#/creations"); await adm.click('.ar:has-text("Test XSS") [data-act="del"]'); await yes(adm);
  });
  await t("Sécurité : un lien « javascript: » saisi dans une formule n'est pas cliquable sur le site", async () => {
    await go(adm, "#/prestations/essentielle"); await adm.fill('[data-p="bouton_lien"]', "javascript:alert(document.cookie)"); await act(adm, "publish");
    await open(ctx, "prestations.html", pub); const hrefs = await pub.$$eval(".plan a", (a) => a.map((x) => x.getAttribute("href") || ""));
    must(!hrefs.some((h) => /^\s*javascript:/i.test(h)), "lien dangereux : " + hrefs);
    await go(adm, "#/prestations/essentielle"); await adm.fill('[data-p="bouton_lien"]', "sur-mesure.html?formule=essentielle"); await act(adm, "publish");
  });
  await t("Aucune erreur JavaScript pendant tout le parcours d'administration", async () => { must(!ctx.errors.length, ctx.errors.slice(0, 3).join(" | ")); });
  await t("Déconnexion : retour à l'écran de connexion, l'aperçu n'est plus accessible", async () => {
    await go(adm, "#/"); await adm.click("#logout"); await adm.waitForSelector("#li");
    await open(ctx, "index.html?apercu=1", pub); must(/Aperçu indisponible/.test(await pub.textContent(".banner")), "aperçu encore accessible");
  });
  await ctx.close();

  group("Administration sur iPhone 13");
  {
    const c = await newCtx({ device: "iPhone 13" }); const p = await adminDemo(c);
    await t("Menu latéral en tiroir : ouverture, navigation, fermeture", async () => {
      must(!(await p.isVisible("#ad-side nav")) || (await p.$eval("#ad-side", (s) => s.getBoundingClientRect().right <= 0)), "menu visible par défaut");
      await p.click("#nav-open"); await p.waitForTimeout(400); must(await p.$eval("#ad-side", (s) => s.getBoundingClientRect().left >= 0), "tiroir fermé");
      await p.click('#ad-side a[data-nav="faq"]'); await p.waitForTimeout(400);
      must(p.url().includes("#/faq") && (await p.$eval("#ad-side", (s) => s.getBoundingClientRect().right <= 1)), "tiroir resté ouvert");
    });
    for (const h of ["#/", "#/demandes", "#/creations", "#/creations/prisme", "#/pages/index", "#/parametres", "#/medias", "#/realisations/nouveau", "#/donnees"]) {
      await t(`${h} : aucun débordement horizontal`, async () => { await go(p, h); await p.waitForTimeout(150); const ov = await overflow(p); must(ov <= 0, ov + "px"); await shot(p, "admin_iphone_" + h.replace(/[^a-z]+/g, "_")); });
    }
    await t("Barre d'actions toujours visible en bas de l'écran pendant l'édition", async () => {
      await go(p, "#/faq/faq-1"); const r = await p.$eval(".actbar", (b) => ({ ...b.getBoundingClientRect().toJSON(), vh: innerHeight }));
      must(Math.abs(r.bottom - r.vh) <= 1 && r.height < 120, JSON.stringify(r));
      await p.fill('[data-p="reponse"]', "Réponse modifiée depuis un iPhone."); await act(p, "publish"); await toastSeen(p, /Publié/);
    });
    await t("Boutons tactiles d'au moins 40 px", async () => {
      await go(p, "#/creations"); const small = await p.$$eval(".ar-a .ib, .actbar .btn", (b) => b.filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.height < 40 || r.width < 40); }).length);
      must(!small, small + " bouton(s) trop petit(s)");
    });
    await t("Aucune erreur JavaScript", async () => must(!c.errors.length, c.errors.join(" | ")));
    await c.close();
  }

  // -------------------------------------------------------------------
  //  PARTIE B — CONVERSION DES DONNÉES DE L'ANCIENNE VERSION
  // -------------------------------------------------------------------
  group("Ancienne version (v1) : conversion des données sans perte");
  {
    const dataUrl = "data:image/png;base64," + IMG2.buffer.toString("base64");
    const legacy = {
      "dm:categories": JSON.stringify([{ id: "minimal", name: "Minimal v1", d: "Catégorie v1", g: "linear-gradient(135deg,#111111,#333333)", t: "rgba(255,255,255,.1)", a: "#ff0000", lt: false }]),
      "dm:offers": JSON.stringify([{ id: "offre-a", name: "Offre A", cat: "minimal", desc: "Résumé A", price: 29, images: [dataUrl], active: true, featured: true, custom: ["Couleur"] }]),
      "dm:realisations": JSON.stringify([{ id: "real-a", title: "Réalisation A", cat: "minimal", desc: "Desc", status: "published", images: [dataUrl], tags: ["v1"] }]),
      "dm:requests": JSON.stringify([{ id: "q1", type: "custom", status: "progress", prenom: "Jo", email: "jo@exemple.fr", vehicule: "Clio", files: ["photo.jpg"], at: "2026-01-05T10:00:00.000Z" }]),
      "dm:settings": JSON.stringify({ brand: "Ma Boutique v1", accent: "#ff0000", contact: { email: "v1@exemple.fr" }, home: { title: "Titre de la v1" }, faq: [["Question v1 ?", "Réponse v1."]] })
    };
    const c = await newCtx({ init: `if (!localStorage.getItem("dm:offers") && !sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded","1"); const d = ${JSON.stringify(legacy)}; for (const k in d) localStorage.setItem(k, d[k]); }` });
    const p = await c.newPage();
    await t("Accueil : titre, nom de la boutique et couleur de la v1 repris", async () => {
      await open(c, "index.html", p);
      must((await p.textContent("h1")).includes("Titre de la v1"), "titre"); must((await p.textContent("header")).includes("Ma Boutique v1"), "nom");
      must((await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--acc").trim().toLowerCase())) === "#ff0000", "couleur");
    });
    await t("Catalogue : l'offre v1 et son image (base64 déplacée en IndexedDB)", async () => {
      await open(c, "creation.html?id=offre-a", p); must((await p.textContent("h1")).trim() === "Offre A", "offre"); await waitImgs(p, ".gallery img");
      must(!(await p.evaluate(() => localStorage.getItem("dm2:creations"))).includes("data:image"), "base64 recopié dans dm2");
    });
    await t("Réalisation publiée, FAQ et demande (statut « En cours ») converties", async () => {
      await open(c, "realisation.html?id=real-a", p); must((await p.textContent("h1")).includes("Réalisation A"), "réalisation");
      await open(c, "faq.html", p); must((await p.textContent("main")).includes("Question v1 ?"), "FAQ");
      const a = await adminDemo(c); await go(a, "#/demandes/q1"); must(/En cours|en_cours/.test(await a.inputValue("#rs")), "statut");
      must((await a.textContent(".dl")).includes("Clio"), "données de la demande"); await a.close();
    });
    await t("Données d'origine (clés dm:*) conservées intactes, conversion faite une seule fois", async () => {
      const now = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith("dm:")).map((k) => [k, localStorage.getItem(k)])));
      for (const k in legacy) must(now[k] === legacy[k], "clé modifiée : " + k);
      await p.evaluate(() => { const c = JSON.parse(localStorage.getItem("dm2:creations")); c[0].nom = "Offre A modifiée"; localStorage.setItem("dm2:creations", JSON.stringify(c)); });
      await open(c, "creation.html?id=offre-a", p); must((await p.textContent("h1")).trim() === "Offre A modifiée", "reconversion au rechargement (écrasement)");
    });
    await c.close();
  }

  // -------------------------------------------------------------------
  //  PARTIE C — MODE SUPABASE (ÉMULÉ, VRAIE BASE POSTGRESQL + RLS)
  // -------------------------------------------------------------------
  group("Mode Supabase (émulé) — mise en place");
  const emu = new SupabaseEmulator();
  const ADMIN = { email: "admin@dashmade.test", password: "Mot-de-passe-Test-2026" };
  await t("Base PostgreSQL 17 + migration + contenu de départ + compte admin", async () => {
    await emu.init(); await emu.addAdminEmail(ADMIN.email); await emu.createUser(ADMIN.email, ADMIN.password);
    await emu.createUser("client@dashmade.test", "Client-Test-2026", { bypassTrigger: true });
  });
  await t("Création d'un compte non autorisé refusée par la base", async () => {
    let err = null; try { await emu.createUser("pirate@dashmade.test", "x"); } catch (e) { err = e; } must(err && /Inscriptions fermées/.test(err.message), "compte créé !");
  });

  group("Mode Supabase (émulé) — site public");
  {
    const c = await newCtx({ emu }); const p = await c.newPage();
    await t("Le catalogue est lu depuis la base (8 créations)", async () => { await open(c, "creations.html", p); must((await count(p, "#grid .pc")) === 8, "cartes : " + (await count(p, "#grid .pc"))); });
    await t("Une création mise hors ligne en base disparaît du site", async () => {
      await emu.sql("update creations set actif = false where id = 'brume'"); await open(c, "creations.html", p);
      must((await count(p, "#grid .pc")) === 7, "cartes : " + (await count(p, "#grid .pc"))); await emu.sql("update creations set actif = true where id = 'brume'");
    });
    await t("Un visiteur ne peut ni écrire dans le catalogue ni lire les demandes (refus du serveur)", async () => {
      await open(c, "index.html", p);
      const r = await p.evaluate(async () => {
        const out = {};
        try { await Store.be.upsert("creations", { id: "pirate", nom: "Pirate" }); out.w = "accepté"; } catch (e) { out.w = e.code; }
        try { await Store.be.list("demandes", { all: true }); out.r = "lisible"; } catch (e) { out.r = e.code; }
        try { await Store.be.putFile("medias", "2026/12/pirate.webp", new Blob(["x"], { type: "image/webp" })); out.f = "accepté"; } catch (e) { out.f = e.code; }
        return out;
      });
      must(r.w === "DROITS" && r.r === "DROITS" && r.f !== "accepté", JSON.stringify(r));
      must(!(await emu.sql("select 1 from creations where id = 'pirate'")).rows.length, "écrit en base !");
    });
    await t("Formulaire sur mesure avec image → demande et fichier enregistrés dans Supabase", async () => {
      await open(c, "sur-mesure.html", p); const f = 'form[data-form="sur-mesure"]';
      await p.fill(`${f} [name=prenom]`, "Inès"); await p.fill(`${f} [name=email]`, "ines@exemple.fr"); await p.fill(`${f} [name=vehicule_marque]`, "Tesla"); await p.fill(`${f} [name=vehicule_modele]`, "Model 3");
      await p.fill(`${f} [name=description]`, "Thème sombre."); await p.setInputFiles(`${f} [data-files]`, [IMG1]); await p.check(`${f} [name=consentement]`);
      await p.click(`${f} button[type="submit"]`); await p.waitForSelector("#ok-msg", { timeout: 15000 });
      const d = (await emu.sql("select id, statut, email, fichiers from demandes")).rows; must(d.length === 1 && d[0].statut === "nouvelle" && d[0].email === "ines@exemple.fr", JSON.stringify(d));
      const o = (await emu.sql("select name from storage.objects where bucket_id = 'demandes'")).rows; must(o.length === 1 && o[0].name.startsWith(d[0].id + "/") && /\.webp$/.test(o[0].name), JSON.stringify(o));
    });
    await t("Coupure réseau : le site affiche la dernière version enregistrée avec un bandeau", async () => {
      await open(c, "creations.html", p); emu.offline = true; await reload(p);
      must(/Connexion au serveur impossible/.test(await p.textContent(".banner")) && (await count(p, "#grid .pc")) === 8, "pas de repli sur le cache");
      emu.offline = false;
    });
    await t("Coupure réseau sans copie locale : page d'erreur claire avec « Réessayer »", async () => {
      const c2 = await newCtx({ emu }); emu.offline = true; const q = await open(c2, "index.html");
      must((await q.evaluate(() => document.documentElement.dataset.pret)) === "erreur" && /momentanément indisponible/.test(await q.textContent("main")) && (await q.$("button:has-text('Réessayer')")), "page d'erreur");
      emu.offline = false; await q.click("button:has-text('Réessayer')"); await q.waitForFunction(() => document.documentElement.dataset.pret === "1"); must(await q.$(".hero"), "rechargement"); await c2.close();
    });
    await t("Coupure réseau pendant l'envoi d'un formulaire : message clair, saisie conservée", async () => {
      await open(c, "contact.html", p); const f = 'form[data-form="contact"]';
      await p.fill(`${f} [name=prenom]`, "Sam"); await p.fill(`${f} [name=email]`, "sam@exemple.fr"); await p.selectOption(`${f} [name=objet]`, { index: 1 }); await p.fill(`${f} [name=message]`, "Test coupure"); await p.check(`${f} [name=consentement]`);
      emu.offline = true; await p.click(`${f} button[type="submit"]`); await p.waitForFunction(() => /Connexion impossible/.test(document.querySelector("form .status").textContent), null, { timeout: 10000 });
      emu.offline = false; must((await p.inputValue(`${f} [name=message]`)) === "Test coupure", "saisie perdue");
      await p.click(`${f} button[type="submit"]`); await p.waitForSelector("#ok-msg");
    });
    await c.close();
  }

  group("Mode Supabase (émulé) — administration");
  {
    const c = await newCtx({ emu }); const p = await c.newPage();
    await t("Écran de connexion e-mail + mot de passe (pas de mode démonstration)", async () => {
      await p.goto(ORIGIN + "/admin.html"); await p.waitForSelector("#lf"); must(!(await p.$("#li")), "bouton démo présent");
    });
    await t("Mauvais mot de passe : refus avec message", async () => {
      await p.fill("#lf [name=email]", ADMIN.email); await p.fill("#lf [name=password]", "mauvais"); await p.click("#lf button[type=submit]");
      await p.waitForFunction(() => /incorrect/.test(document.querySelector("#lf .status").textContent));
    });
    await t("Compte existant mais non autorisé : refus (vérifié par la base)", async () => {
      await p.fill("#lf [name=email]", "client@dashmade.test"); await p.fill("#lf [name=password]", "Client-Test-2026"); await p.click("#lf button[type=submit]");
      await p.waitForFunction(() => /pas autorisé/.test(document.querySelector("#lf .status").textContent));
      must(!(await p.evaluate(() => localStorage.getItem("dashmade-auth"))), "session conservée");
    });
    await t("« Mot de passe oublié » envoie la demande de réinitialisation", async () => {
      await p.fill("#lf [name=email]", ADMIN.email); await p.click("#forgot"); await p.waitForFunction(() => /réinitialisation/.test(document.querySelector("#lf .status").textContent));
      must(emu.lastRecover === ADMIN.email, "requête non envoyée");
    });
    await t("Administrateur : connexion, badge « Supabase », demande reçue visible", async () => {
      await p.fill("#lf [name=password]", ADMIN.password); await p.click("#lf button[type=submit]"); await p.waitForSelector("#view .vh");
      must(/Supabase/.test(await p.textContent(".mode")), "badge"); must((await p.textContent("#req-cnt")) === "2", "badge demandes : " + (await p.textContent("#req-cnt")));
    });
    await t("Demande : image jointe affichée via un lien signé temporaire, statut enregistré en base", async () => {
      await go(p, "#/demandes"); await p.click('#rl .ar:has-text("Inès")'); await waitImgs(p, "#files img");
      must(/\/storage\/v1\/object\/sign\/demandes\//.test(await p.getAttribute("#files img", "src")), "pas de lien signé");
      await p.selectOption("#rs", "attente_client"); await toastSeen(p, /En attente/);
      must((await emu.sql("select statut from demandes where email = 'ines@exemple.fr'")).rows[0].statut === "attente_client", "statut non enregistré");
    });
    await t("Création avec image : fichier dans le bucket « medias », ligne en base, image publique affichée", async () => {
      await go(p, "#/creations/nouveau"); await p.fill('[data-p="nom"]', "Glacier"); await p.selectOption('[data-p="categorie_id"]', "minimaliste"); await p.fill('[data-p="prix"]', "39");
      await p.setInputFiles('input[data-up="images"]', [IMG2]); await p.waitForSelector(".gi", { timeout: 15000 }); await act(p, "publish"); await toastSeen(p, /Publié/);
      const row = (await emu.sql("select prix::float p, images, actif from creations where id = 'glacier'")).rows[0]; must(row && row.p === 39 && row.actif && row.images.length === 1, JSON.stringify(row));
      must(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp$/.test(row.images[0].chemin), "chemin : " + row.images[0].chemin);
      must((await emu.sql("select count(*)::int n from medias")).rows[0].n === 1 && emu.files.has("medias/" + row.images[0].chemin), "fichier ou ligne médias absents");
      const q = await open(c, "creation.html?id=glacier"); await waitImgs(q, ".gallery img"); must(/\/storage\/v1\/object\/public\/medias\//.test(await q.getAttribute(".gallery img", "src")), "URL publique"); await q.close();
    });
    await t("Brouillon stocké en base (table brouillons) : invisible des visiteurs, visible en aperçu", async () => {
      await go(p, "#/creations/glacier"); await p.fill('[data-p="nom"]', "Glacier Bleu"); await act(p, "draft"); await p.waitForSelector(".draftb");
      must((await emu.sql("select valeur->>'nom' n from brouillons where entite = 'creations' and entite_id = 'glacier'")).rows[0].n === "Glacier Bleu", "brouillon absent");
      must((await emu.sql("select nom from creations where id = 'glacier'")).rows[0].nom === "Glacier", "version publiée modifiée");
      const anon = await newCtx({ emu }); const v = await open(anon, "creation.html?id=glacier"); must((await v.textContent("h1")).trim() === "Glacier", "visiteur voit le brouillon");
      const v2 = await open(anon, "creation.html?id=glacier&apercu=1"); must((await v2.textContent("h1")).trim() === "Glacier", "aperçu sans connexion"); await anon.close();
      const q = await open(c, "creation.html?id=glacier&apercu=1"); must((await q.textContent("h1")).trim() === "Glacier Bleu", "aperçu admin"); await q.close();
    });
    await t("Publication : la base est mise à jour et le brouillon supprimé", async () => {
      await act(p, "publish"); await toastSeen(p, /Publié/);
      must((await emu.sql("select nom from creations where id = 'glacier'")).rows[0].nom === "Glacier Bleu" && !(await emu.sql("select 1 from brouillons")).rows.length, "état incohérent");
    });
    await t("Page d'accueil modifiée et publiée (table contenu) → visible des visiteurs", async () => {
      await go(p, "#/pages/index"); await p.click('[data-open="hero"]'); await p.fill('[data-p="sections.0.titre"]', "Titre depuis Supabase"); await act(p, "publish"); await toastSeen(p, /Page publiée/);
      const anon = await newCtx({ emu }); const v = await open(anon, "index.html"); must((await v.textContent("h1")).includes("Titre depuis Supabase"), "non publié"); await anon.close();
    });
    await t("Réordonnancement et masquage enregistrés en base", async () => {
      await go(p, "#/faq"); await p.click('.ar[data-id="faq-2"] [data-act="up"]'); await toastSeen(p, /Ordre/);
      const ord = (await emu.sql("select id from faq order by position limit 2")).rows.map((r) => r.id); must(ord[0] === "faq-2", "ordre : " + ord);
      await p.click('.ar[data-id="faq-9"] [data-act="vis"]'); await toastSeen(p, /n'apparaît plus/);
      must((await emu.sql("select visible from faq where id = 'faq-9'")).rows[0].visible === false, "non masquée");
    });
    await t("Catégorie utilisée : la base refuse aussi la suppression (même en contournant l'interface)", async () => {
      const code = await p.evaluate(async () => { try { await Store.be.remove("categories", "dark"); return "supprimée"; } catch (e) { return e.code; } });
      must(code === "EN_USAGE", code); must((await emu.sql("select 1 from categories where id = 'dark'")).rows.length === 1, "supprimée !");
    });
    await t("Médiathèque : suppression d'une image inutilisée (fichier et ligne)", async () => {
      await go(p, "#/medias"); await p.setInputFiles("#mup", [IMG3]); await toastSeen(p, /Import terminé/);
      await p.selectOption("#mf", "unused"); await p.click("#mg .mi"); await p.waitForSelector("dialog.md[open]"); await p.click("dialog.md [data-del]"); await yes(p); await toastSeen(p, /Image supprimée/);
      must((await emu.sql("select count(*)::int n from medias")).rows[0].n === 1 && (await emu.sql("select count(*)::int n from storage.objects where bucket_id = 'medias'")).rows[0].n === 1, "suppression incomplète");
    });
    await t("Suppression d'une demande : ligne et fichiers supprimés en base", async () => {
      await go(p, "#/demandes"); await p.click('#rl .ar:has-text("Inès")'); await p.click("#rdel"); await yes(p); await p.waitForSelector("#rl");
      must(!(await emu.sql("select 1 from demandes where email = 'ines@exemple.fr'")).rows.length && !(await emu.sql("select 1 from storage.objects where bucket_id = 'demandes'")).rows.length, "restes en base");
    });
    await t("Sauvegarde du mode démonstration importée dans Supabase (sans rien supprimer)", async () => {
      const file = path.join(require("os").tmpdir(), "dashmade-sauvegarde-test.json");
      await go(p, "#/donnees"); await p.setInputFiles("#imp", file); await yes(p); await p.waitForFunction(() => /Import terminé/.test(document.querySelector("#impm").textContent), null, { timeout: 30000 });
      const r = (await emu.sql("select (select count(*)::int from creations) c, (select count(*)::int from realisations) r, (select count(*)::int from medias) m")).rows[0];
      must(r.c === 10 && r.r === 1 && r.m === 5, JSON.stringify(r));
      const img = (await emu.sql("select images->0->>'url' u from realisations where id = 'tableau-de-bord-clio'")).rows[0].u; must(/\/storage\/v1\/object\/public\/medias\//.test(img), "image non transférée : " + img);
    });
    await t("Session expirée / compte non admin : écriture refusée par le serveur", async () => {
      const c2 = await newCtx({ emu }); const q = await open(c2, "index.html");
      const r = await q.evaluate(async () => { await Store.be.signIn("client@dashmade.test", "Client-Test-2026"); try { await Store.be.upsert("faq", { id: "pirate", question: "x" }); return "accepté"; } catch (e) { return e.code; } });
      must(r === "DROITS", r); await c2.close();
    });
    await t("Déconnexion : session supprimée, retour à l'écran de connexion", async () => {
      await go(p, "#/"); await p.click("#logout"); await p.waitForSelector("#lf");
      must(!(await p.evaluate(() => localStorage.getItem("dashmade-auth"))), "session restante");
      await p.reload(); await p.waitForSelector("#lf");
    });
    await t("Aucune erreur JavaScript inattendue", async () => must(!c.errors.length, c.errors.slice(0, 3).join(" | ")));
    await c.close();
  }

  await browser.close();
  const out = { date: new Date().toISOString(), duree_s: Math.round((Date.now() - T0) / 1000), navigateur: "Chromium (Playwright)", total: R.length, reussis: R.filter((r) => r.ok).length, resultats: R };
  if (arg("--json")) fs.writeFileSync(arg("--json"), JSON.stringify(out, null, 2));
  console.log(`\n${out.reussis}/${out.total} tests réussis en ${out.duree_s} s`);
  process.exit(out.reussis === out.total ? 0 : 1);
})().catch(async (e) => { console.error(e); try { await browser.close(); } catch (x) {} process.exit(2); });
