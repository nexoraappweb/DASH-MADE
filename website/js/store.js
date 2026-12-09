/*
 * COUCHE DE DONNÉES DASHMADE
 * --------------------------
 * Une seule interface (window.Store) utilisée par le site public et l'administration, avec deux moteurs :
 *   - « supabase » : si js/config.js contient l'URL et la clé publique. Données en base, images dans
 *     Supabase Storage, connexion admin par Supabase Auth, sécurité assurée par les politiques RLS.
 *   - « local »    : mode démonstration. Données dans localStorage (texte uniquement), images et fichiers
 *     dans IndexedDB (fichiers binaires, jamais en Base64 dans localStorage). Aucune sécurité.
 *
 * Les noms des collections et des champs sont ceux des tables et colonnes Supabase
 * (voir supabase/migrations/20261208120000_dashmade_schema.sql).
 */
(function () {
  "use strict";
  const CFG = window.DASHMADE_CONFIG || {};
  const SEED = window.DM_SEED;
  const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const nowIso = () => new Date().toISOString();
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); }));
  const slug = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "element";

  // ---------- Schéma des collections (identique aux tables Supabase) ----------
  const COLS = {
    categories: { vis: "visible", on: true, off: false, d: { id: "", type: "creation", nom: "", description: "", image: null, style: null, visible: true, position: 0 } },
    creations: { vis: "actif", on: true, off: false, d: { id: "", nom: "", categorie_id: null, resume: "", description: "", personnalisable: [], inclus: [], prix: null, prix_barre: null, promo: "", images: [], actif: true, en_avant: false, position: 0 } },
    realisations: { vis: "statut", on: "publie", off: "brouillon", d: { id: "", titre: "", categorie_id: null, resume: "", description: "", etiquettes: [], vehicule: "", date_realisation: null, images: [], statut: "brouillon", en_avant: false, position: 0 } },
    prestations: { vis: "visible", on: true, off: false, d: { id: "", nom: "", prix: null, prix_prefixe: "", prix_barre: null, promo: "", description: "", avantages: [], inclus: [], possibilites: "", livrables: "", accompagnement: "", compatibilite: "", image: null, en_avant: false, badge: "", bouton_texte: "Choisir cette formule", bouton_lien: "sur-mesure.html", visible: true, position: 0 } },
    faq: { vis: "visible", on: true, off: false, d: { id: "", question: "", reponse: "", accueil: false, visible: true, position: 0 } },
    etapes: { vis: "visible", on: true, off: false, d: { id: "", titre: "", texte: "", visible: true, position: 0 } },
    compatibilites: { vis: "visible", on: true, off: false, d: { id: "", element: "", apple: "", offre: "", niveau: "ok", visible: true, position: 0 } },
    demandes: { admin: true, d: { id: "", type: "sur-mesure", statut: "nouvelle", prenom: "", nom: "", email: "", telephone: "", donnees: {}, fichiers: [], note_interne: "", cree_le: null } },
    medias: { admin: true, d: { id: "", chemin: "", url: "", nom: "", alt: "", largeur: null, hauteur: null, taille: null, type_mime: "", cree_le: null } }
  };
  const PUBLIC_COLS = ["categories", "creations", "realisations", "prestations", "faq", "etapes", "compatibilites"];
  const STATUTS = { nouvelle: "Nouvelle", en_cours: "En cours", attente_client: "En attente du client", terminee: "Terminée", refusee: "Refusée" };

  function normalize(col, row) {
    const d = COLS[col].d, o = {};
    for (const k in d) {
      let v = row[k];
      if (v === undefined) v = clone(d[k]);
      if (Array.isArray(d[k]) && !Array.isArray(v)) v = v == null ? [] : [v];
      o[k] = v;
    }
    for (const k of ["prix", "prix_barre", "largeur", "hauteur", "taille"]) if (k in o && (o[k] === "" || (o[k] != null && isNaN(+o[k])))) o[k] = null; else if (k in o && o[k] != null) o[k] = +o[k];
    if ("date_realisation" in o && !o.date_realisation) o.date_realisation = null;
    if (row.maj_le) o.maj_le = row.maj_le;
    return o;
  }
  const isPublic = (col, it) => { const c = COLS[col]; return !c.vis || it[c.vis] === c.on; };

  class DMError extends Error { constructor(code, message) { super(message); this.code = code; } }
  const fail = (code, msg) => { throw new DMError(code, msg); };

  // ---------- IndexedDB (fichiers du mode local) ----------
  const IDB = {
    _db: null,
    open() {
      if (this._db) return this._db;
      this._db = new Promise((res, rej) => {
        const r = indexedDB.open("dashmade", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("fichiers");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      return this._db;
    },
    async tx(mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const t = db.transaction("fichiers", mode), s = t.objectStore("fichiers");
        const out = fn(s);
        t.oncomplete = () => res(out && "result" in out ? out.result : undefined);
        t.onerror = () => rej(t.error);
      });
    },
    put(id, blob) { return this.tx("readwrite", (s) => s.put(blob, id)); },
    get(id) { return this.tx("readonly", (s) => s.get(id)); },
    del(id) { return this.tx("readwrite", (s) => s.delete(id)); },
    async keys() { return this.tx("readonly", (s) => s.getAllKeys()); }
  };

  // ---------- Optimisation des images (navigateur) ----------
  async function optimizeImage(file, max = 2000) {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) fail("FORMAT", "Format non pris en charge : utilisez une image JPEG, PNG ou WebP.");
    let bmp;
    try { bmp = await createImageBitmap(file); } catch (e) {
      bmp = await new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => rej(new DMError("FORMAT", "Image illisible.")); im.src = u; });
    }
    const w0 = bmp.width, h0 = bmp.height, k = Math.min(1, max / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    if (file.type === "image/gif" || (k === 1 && file.size < 350000 && file.type === "image/webp")) return { blob: file, w: w0, h: h0, type: file.type, ext: file.type.split("/")[1] };
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(bmp, 0, 0, w, h);
    const toBlob = (t, q) => new Promise((r) => c.toBlob(r, t, q));
    let blob = await toBlob("image/webp", 0.84), type = "image/webp";
    if (!blob || blob.type !== "image/webp") { type = file.type === "image/png" ? "image/png" : "image/jpeg"; blob = await toBlob(type, 0.84); }
    return { blob, w, h, type, ext: type === "image/jpeg" ? "jpg" : type.split("/")[1] };
  }

  // ---------- Moteur LOCAL ----------
  function localBackend() {
    const K = "dm2:";
    const get = (k, d) => { try { const v = localStorage.getItem(K + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
    const set = (k, v) => { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { fail("PLEIN", "Le stockage de ce navigateur est plein."); } };
    const objUrls = {};
    const sorted = (a) => a.slice().sort((x, y) => (x.position ?? 0) - (y.position ?? 0));
    return {
      mode: "local",
      async list(col) {
        const a = get(col, null) ?? clone(SEED[col] || []);
        return col === "demandes" || col === "medias" ? a.slice().sort((x, y) => String(y.cree_le).localeCompare(String(x.cree_le))) : sorted(a);
      },
      async upsert(col, row) {
        const a = await this.list(col), i = a.findIndex((x) => x.id === row.id);
        row = { ...row, maj_le: nowIso() };
        if (i < 0) { row.cree_le = row.cree_le || nowIso(); a.push(row); } else a[i] = row;
        set(col, a); return row;
      },
      async insert(col, row) { return this.upsert(col, row); },
      async remove(col, id) { set(col, (await this.list(col)).filter((x) => x.id !== id)); },
      async reorder(col, ids) { const a = await this.list(col); ids.forEach((id, i) => { const it = a.find((x) => x.id === id); if (it) it.position = i; }); set(col, a); },
      async contents() { return get("contenu", {}); },
      async setContent(cle, valeur) { const m = get("contenu", {}); m[cle] = valeur; set("contenu", m); },
      async drafts() { return Object.values(get("brouillons", {})); },
      async setDraft(entite, entite_id, valeur) { const m = get("brouillons", {}); m[entite + "|" + entite_id] = { entite, entite_id, valeur, maj_le: nowIso() }; set("brouillons", m); },
      async deleteDraft(entite, entite_id) { const m = get("brouillons", {}); delete m[entite + "|" + entite_id]; set("brouillons", m); },
      async putFile(_bucket, path, blob) { await IDB.put(path, blob); objUrls[path] = URL.createObjectURL(blob); return "idb:" + path; },
      async deleteFile(_bucket, path) { await IDB.del(path); if (objUrls[path]) URL.revokeObjectURL(objUrls[path]); delete objUrls[path]; },
      async signedUrl(_bucket, path) { if (!objUrls[path]) { const b = await IDB.get(path); if (b) objUrls[path] = URL.createObjectURL(b); } return objUrls[path] || ""; },
      async preload() { try { for (const k of await IDB.keys()) if (String(k).startsWith("medias/") && !objUrls[k]) { const b = await IDB.get(k); if (b) objUrls[k] = URL.createObjectURL(b); } } catch (e) { /* IndexedDB indisponible (navigation privée) */ } },
      resolve(url) { return url && url.startsWith("idb:") ? objUrls[url.slice(4)] || "" : url; },
      // Connexion de démonstration : aucune sécurité (comme la v1).
      // (localStorage pour que l'aperçu fonctionne aussi dans un nouvel onglet)
      async session() { return localStorage.getItem("dm2:demo-session") === "1" ? { user: { email: "démonstration" } } : null; },
      async isAdmin() { return localStorage.getItem("dm2:demo-session") === "1"; },
      async signIn() { localStorage.setItem("dm2:demo-session", "1"); },
      async signOut() { localStorage.removeItem("dm2:demo-session"); },
      // Données v1 (clés dm:*) : lues une seule fois, jamais modifiées ni supprimées.
      async migrateV1() {
        if (localStorage.getItem(K + "version")) return false;
        const v1 = (k) => { try { return JSON.parse(localStorage.getItem("dm:" + k)); } catch (e) { return null; } };
        const any = ["categories", "offers", "realisations", "requests", "settings"].some((k) => localStorage.getItem("dm:" + k));
        if (any) await migrateFromV1(this, v1);
        localStorage.setItem(K + "version", "2");
        return any;
      }
    };
  }

  async function migrateFromV1(be, v1) {
    const medias = [];
    const toMedia = async (u, alt) => {
      if (!u || typeof u !== "string") return null;
      if (!u.startsWith("data:")) return { url: u, alt: alt || "" };
      try {
        const blob = await (await fetch(u)).blob(), id = uid(), chemin = "medias/" + id;
        const url = await be.putFile("medias", chemin, blob);
        medias.push(normalize("medias", { id, chemin, url, nom: "image-v1-" + id.slice(0, 6), alt: alt || "", taille: blob.size, type_mime: blob.type, cree_le: nowIso() }));
        return { url, chemin, alt: alt || "" };
      } catch (e) { return null; }
    };
    const set = (k, v) => localStorage.setItem("dm2:" + k, JSON.stringify(v));
    const parseStyle = (c) => {
      if (!c.g) return null;
      const cols = String(c.g).match(/#[0-9a-f]{3,8}/gi) || [];
      return { c1: cols[0] || "#ccd5e6", c2: cols[1] || cols[0] || "#eef2fa", tuile: c.t || "rgba(255,255,255,.12)", acc: c.a || "#2F5BFF", clair: !!c.lt };
    };
    const cats = v1("categories");
    if (Array.isArray(cats)) set("categories", cats.map((c, i) => normalize("categories", { id: c.id, type: c.type === "realisation" ? "realisation" : "creation", nom: c.name || c.id, description: c.d || "", style: parseStyle(c), visible: true, position: i })));
    const offers = v1("offers");
    if (Array.isArray(offers)) {
      const out = [];
      for (const [i, o] of offers.entries()) {
        const imgs = []; for (const u of o.images || []) { const m = await toMedia(u, o.name); if (m) imgs.push(m); }
        out.push(normalize("creations", { id: o.id, nom: o.name || "", categorie_id: o.cat || null, resume: o.desc || "", personnalisable: o.custom || [], prix: o.price ?? null, promo: o.promo || "", images: imgs, actif: o.active !== false, en_avant: !!o.featured, position: i }));
      }
      set("creations", out);
    }
    const reals = v1("realisations");
    if (Array.isArray(reals)) {
      const out = [];
      for (const [i, r] of reals.entries()) {
        const imgs = []; for (const u of r.images || []) { const m = await toMedia(u, r.title); if (m) imgs.push(m); }
        out.push(normalize("realisations", { id: r.id, titre: r.title || "", categorie_id: r.cat || null, description: r.desc || "", etiquettes: r.tags || [], date_realisation: r.date || null, images: imgs, statut: r.status === "published" ? "publie" : "brouillon", en_avant: !!r.featured, position: i }));
      }
      set("realisations", out);
    }
    const reqs = v1("requests");
    if (Array.isArray(reqs)) {
      const map = { new: "nouvelle", progress: "en_cours", waiting: "attente_client", done: "terminee", refused: "refusee" };
      set("demandes", reqs.map((r) => {
        const { id, type, files, status, at, prenom, email, ...rest } = r;
        return normalize("demandes", { id: id || uid(), type: type === "contact" ? "contact" : "sur-mesure", statut: map[status] || "nouvelle", prenom: prenom || "", email: email || "", donnees: rest, fichiers: (files || []).map((n) => ({ nom: n, chemin: null })), cree_le: at || nowIso() });
      }));
    }
    const s = v1("settings");
    if (s && typeof s === "object") {
      const p = clone(SEED.parametres);
      if (s.brand) p.nom = s.brand;
      if (s.accent) p.accent = s.accent;
      if (s.contact) p.contact = { ...p.contact, email: s.contact.email || "", telephone: s.contact.phone || "", adresse: s.contact.adresse || "", horaires: s.contact.horaires || "" };
      if (Array.isArray(s.social)) p.reseaux = s.social.map((x) => ({ nom: x.nom || "", url: x.url || "" }));
      if (s.legal) p.avertissement = s.legal;
      if (Array.isArray(s.logo) && s.logo[0]) p.logo = await toMedia(s.logo[0], "Logo");
      if (Array.isArray(s.favicon) && s.favicon[0]) p.favicon = await toMedia(s.favicon[0], "Favicon");
      const contenu = { parametres: p };
      if (s.home && (s.home.title || s.home.sub)) {
        const idx = clone(SEED.pages.index), hero = idx.sections.find((x) => x.type === "hero");
        if (s.home.title) hero.titre = s.home.title;
        if (s.home.sub) hero.texte = s.home.sub;
        contenu["page:index"] = idx;
      }
      set("contenu", contenu);
      if (Array.isArray(s.faq)) set("faq", s.faq.map(([question, reponse], i) => normalize("faq", { id: "faq-" + (i + 1), question, reponse, accueil: i < 3, visible: true, position: i })));
    }
    if (medias.length) set("medias", medias);
  }

  // ---------- Moteur SUPABASE ----------
  function supabaseBackend() {
    const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "dashmade-auth" } });
    const B = { medias: (CFG.buckets && CFG.buckets.medias) || "medias", demandes: (CFG.buckets && CFG.buckets.demandes) || "demandes" };
    const wrap = (error, ctx) => {
      if (!error) return;
      const m = error.message || String(error);
      if (error.code === "23503" || error.code === "23001") { if (/^Suppression/.test(ctx || "")) fail("EN_USAGE", "Suppression refusée par la base : cet élément est encore utilisé ailleurs."); fail("REFERENCE", "Référence invalide : la catégorie choisie n'existe pas (ou plus)."); }
      if (error.code === "23514" || error.code === "22P02" || error.code === "23502") fail("INVALIDE", "Donnée refusée par la base (format ou valeur non autorisée)" + (ctx ? " : " + ctx : "") + ".");
      if (error.code === "P0001") fail("REFUS", m);
      if (error.code === "42501" || /row-level security|permission denied|JWT/i.test(m)) fail("DROITS", "Action refusée par le serveur (droits insuffisants ou session expirée). Reconnectez-vous.");
      if (/Failed to fetch|NetworkError|Load failed/i.test(m)) fail("RESEAU", "Connexion au serveur impossible. Vérifiez votre connexion Internet.");
      fail("SERVEUR", (ctx ? ctx + " : " : "") + m);
    };
    const strip = (col, row) => { const o = normalize(col, row); delete o.maj_le; if (col === "demandes" || col === "medias") { if (!o.cree_le) delete o.cree_le; } return o; };
    return {
      mode: "supabase", client: sb,
      async list(col, opts = {}) {
        let q = sb.from(col).select("*");
        const c = COLS[col];
        if (col === "demandes" || col === "medias") q = q.order("cree_le", { ascending: false });
        else q = q.order("position", { ascending: true });
        if (!opts.all && c.vis) q = q.eq(c.vis, c.on);
        const { data, error } = await q; wrap(error, "Lecture " + col); return data || [];
      },
      async upsert(col, row) { const { data, error } = await sb.from(col).upsert(strip(col, row)).select().single(); wrap(error, "Enregistrement"); return data; },
      async insert(col, row) { const { error } = await sb.from(col).insert(strip(col, row)); wrap(error, "Envoi"); return row; },
      async remove(col, id) { const { error } = await sb.from(col).delete().eq("id", id); wrap(error, "Suppression"); },
      async reorder(col, ids) {
        const res = await Promise.all(ids.map((id, i) => sb.from(col).update({ position: i }).eq("id", id)));
        res.forEach((r) => wrap(r.error, "Réorganisation"));
      },
      async contents() { const { data, error } = await sb.from("contenu").select("cle,valeur"); wrap(error, "Lecture du contenu"); const m = {}; (data || []).forEach((r) => (m[r.cle] = r.valeur)); return m; },
      async setContent(cle, valeur) { const { error } = await sb.from("contenu").upsert({ cle, valeur }); wrap(error, "Enregistrement du contenu"); },
      async drafts() { const { data, error } = await sb.from("brouillons").select("entite,entite_id,valeur,maj_le"); wrap(error, "Lecture des brouillons"); return data || []; },
      async setDraft(entite, entite_id, valeur) { const { error } = await sb.from("brouillons").upsert({ entite, entite_id, valeur }); wrap(error, "Brouillon"); },
      async deleteDraft(entite, entite_id) { const { error } = await sb.from("brouillons").delete().match({ entite, entite_id }); wrap(error, "Brouillon"); },
      async putFile(bucket, path, blob) {
        const { error } = await sb.storage.from(B[bucket]).upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: "31536000" });
        wrap(error, "Envoi du fichier");
        return bucket === "medias" ? sb.storage.from(B.medias).getPublicUrl(path).data.publicUrl : path;
      },
      async deleteFile(bucket, path) { const { error } = await sb.storage.from(B[bucket]).remove([path]); wrap(error, "Suppression du fichier"); },
      async signedUrl(bucket, path) { const { data, error } = await sb.storage.from(B[bucket]).createSignedUrl(path, 3600); if (error) return ""; return data.signedUrl; },
      async preload() {},
      resolve(url) { return url; },
      async session() { const { data } = await sb.auth.getSession(); return data.session; },
      async isAdmin() { const s = await this.session(); if (!s) return false; const { data, error } = await sb.rpc("dashmade_est_admin"); return !error && data === true; },
      async signIn(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) fail("AUTH", /network|fetch/i.test(error.message) ? "Connexion au serveur impossible." : "E-mail ou mot de passe incorrect.");
      },
      async signOut() { await sb.auth.signOut(); },
      async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); wrap(error, "Réinitialisation"); },
      async updatePassword(password) { const { error } = await sb.auth.updateUser({ password }); wrap(error, "Mot de passe"); },
      onAuth(fn) { sb.auth.onAuthStateChange((ev) => fn(ev)); },
      async migrateV1() { return false; }
    };
  }

  // ---------- Façade ----------
  const configured = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  const Store = {
    COLS, PUBLIC_COLS, STATUTS, DMError, uid, slug, normalize, isPublic, optimizeImage,
    configured, mode: configured ? "supabase" : "local",
    be: null, data: {}, contenu: {}, brouillons: [], admin: false, apercu: false, error: null, fromCache: false,

    async init(opts = {}) {
      if (configured && !window.supabase) {
        await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/vendor/supabase.js"; s.onload = res; s.onerror = () => rej(new DMError("CONFIG", "Impossible de charger js/vendor/supabase.js.")); document.head.append(s); });
      }
      this.be = configured && window.supabase ? supabaseBackend() : localBackend();
      this.mode = this.be.mode;
      this.migrated = await this.be.migrateV1().catch(() => false);
      await this.be.preload();
      const wantAdmin = opts.admin || opts.apercu;
      this.admin = wantAdmin ? await this.be.isAdmin().catch(() => false) : false;
      this.apercu = !!(opts.apercu && this.admin);
      if (opts.skipData) return this;
      await this.load({ all: this.admin && (opts.admin || this.apercu) });
      return this;
    },

    async load({ all } = {}) {
      const cols = PUBLIC_COLS;
      try {
        const [lists, contenu, brouillons] = await Promise.all([
          Promise.all(cols.map((c) => this.be.list(c, { all }))),
          this.be.contents(),
          this.admin ? this.be.drafts() : Promise.resolve([])
        ]);
        cols.forEach((c, i) => (this.data[c] = lists[i].map((r) => normalize(c, r))));
        this.contenu = contenu || {}; this.brouillons = brouillons || [];
        if (this.mode === "supabase" && !all) { try { localStorage.setItem("dm2:cache", JSON.stringify({ at: nowIso(), data: this.data, contenu: this.contenu })); } catch (e) {} }
      } catch (e) {
        this.error = e;
        const c = !all && (() => { try { return JSON.parse(localStorage.getItem("dm2:cache")); } catch (x) { return null; } })();
        if (c) { this.data = c.data; this.contenu = c.contenu; this.fromCache = true; } else throw e;
      }
      if (this.apercu) this.applyDrafts();
    },

    // Aperçu : superpose les brouillons aux données publiées.
    applyDrafts() {
      for (const d of this.brouillons) {
        if (d.entite === "contenu") this.contenu[d.entite_id] = d.valeur;
        else if (this.data[d.entite]) {
          const a = this.data[d.entite], i = a.findIndex((x) => x.id === d.entite_id);
          if (i >= 0) a[i] = normalize(d.entite, { ...a[i], ...d.valeur });
        }
      }
    },

    async refresh(col) { this.data[col] = (await this.be.list(col, { all: this.admin })).map((r) => normalize(col, r)); return this.data[col]; },
    async refreshDrafts() { this.brouillons = await this.be.drafts(); return this.brouillons; },

    // Liste publique (ou complète pour l'admin / l'aperçu)
    list(col, { all } = {}) { const a = this.data[col] || []; return all || col === "demandes" || col === "medias" ? a : a.filter((x) => isPublic(col, x)); },
    get(col, id) { return (this.data[col] || []).find((x) => x.id === id) || null; },

    settings() { return { ...clone(SEED.parametres), ...(this.contenu.parametres || {}) }; },
    page(key) {
      const def = SEED.pages[key] || { seo: {}, sections: [] }, p = this.contenu["page:" + key];
      return p && Array.isArray(p.sections) ? p : clone(def);
    },
    defaultPage(key) { return clone(SEED.pages[key]); },

    url(u) { return u ? this.be.resolve(typeof u === "string" ? u : u.url) : ""; },

    draft(entite, id) { return this.brouillons.find((d) => d.entite === entite && d.entite_id === id) || null; },
    async saveDraft(entite, id, valeur) { await this.be.setDraft(entite, id, valeur); await this.refreshDrafts(); },
    async discardDraft(entite, id) { await this.be.deleteDraft(entite, id); await this.refreshDrafts(); },

    // Création/mise à jour d'un élément (publication directe de la ligne)
    async save(col, item) {
      const a = this.data[col] || (this.data[col] = []);
      item = { ...item };
      if (!item.id) {
        if (col === "demandes" || col === "medias") item.id = uid();
        else { const base = slug(item.nom || item.titre || item.question || item.element || col); let id = base, n = 2; while (a.some((x) => x.id === id)) id = base + "-" + n++; item.id = id; }
      }
      if (COLS[col].d.position !== undefined && !a.some((x) => x.id === item.id)) item.position = a.reduce((m, x) => Math.max(m, (x.position ?? 0) + 1), 0);
      const saved = normalize(col, await this.be.upsert(col, normalize(col, item)));
      const i = a.findIndex((x) => x.id === saved.id); i < 0 ? a.push(saved) : (a[i] = saved);
      return saved;
    },

    // Utilisation d'une catégorie (protection contre les suppressions incohérentes)
    categoryUsage(id) {
      return { creations: (this.data.creations || []).filter((x) => x.categorie_id === id), realisations: (this.data.realisations || []).filter((x) => x.categorie_id === id) };
    },
    async remove(col, id) {
      if (col === "categories") {
        const u = this.categoryUsage(id), n = u.creations.length + u.realisations.length;
        if (n) fail("EN_USAGE", `Cette catégorie est utilisée par ${u.creations.length} création(s) et ${u.realisations.length} réalisation(s). Réaffectez-les ou masquez la catégorie au lieu de la supprimer.`);
      }
      await this.be.remove(col, id);
      this.data[col] = (this.data[col] || []).filter((x) => x.id !== id);
      if (this.draft(col, id)) await this.discardDraft(col, id).catch(() => {});
    },
    async reorder(col, ids) { await this.be.reorder(col, ids); ids.forEach((id, i) => { const it = this.get(col, id); if (it) it.position = i; }); this.data[col].sort((a, b) => a.position - b.position); },

    async saveContent(cle, valeur) { await this.be.setContent(cle, valeur); this.contenu[cle] = clone(valeur); },

    // ---------- Médiathèque ----------
    async uploadMedia(file, alt = "") {
      const o = await optimizeImage(file, 2000), id = uid(), d = new Date();
      const chemin = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${id}.${o.ext}`;
      const url = await this.be.putFile("medias", this.mode === "local" ? "medias/" + id : chemin, o.blob);
      const row = normalize("medias", { id, chemin: this.mode === "local" ? "medias/" + id : chemin, url, nom: file.name || "image", alt, largeur: o.w, hauteur: o.h, taille: o.blob.size, type_mime: o.type, cree_le: nowIso() });
      const saved = await this.save("medias", row);
      return { url: saved.url, chemin: saved.chemin, alt: saved.alt };
    },
    // Recherche de toutes les utilisations d'une image (contenus, éléments, brouillons)
    mediaUsages(m) {
      const keys = [m.url, m.chemin].filter(Boolean), hits = [];
      const has = (v) => { const s = JSON.stringify(v || ""); return keys.some((k) => s.includes(JSON.stringify(k).slice(1, -1))); };
      for (const col of PUBLIC_COLS) for (const it of this.data[col] || []) if (has(it)) hits.push({ type: col, id: it.id, label: it.nom || it.titre || it.question || it.element || it.id });
      for (const k in this.contenu) if (has(this.contenu[k])) hits.push({ type: "contenu", id: k, label: k === "parametres" ? "Informations générales" : "Page « " + k.replace("page:", "") + " »" });
      for (const d of this.brouillons) if (has(d.valeur)) hits.push({ type: "brouillon", id: d.entite + "/" + d.entite_id, label: "Brouillon " + d.entite + " / " + d.entite_id });
      return hits;
    },
    async deleteMedia(m) {
      await this.be.deleteFile("medias", m.chemin).catch((e) => { if (this.mode === "supabase") throw e; });
      await this.be.remove("medias", m.id);
      this.data.medias = (this.data.medias || []).filter((x) => x.id !== m.id);
    },

    // ---------- Demandes clients ----------
    async submitRequest(type, champs, files = []) {
      const id = uid(), fichiers = [];
      for (const [i, f] of files.slice(0, 5).entries()) {
        const o = await optimizeImage(f, 1600);
        const path = `${id}/${i + 1}-${slug(f.name.replace(/\.[^.]+$/, ""))}.${o.ext}`;
        await this.be.putFile("demandes", this.mode === "local" ? "demandes/" + path : path, o.blob);
        fichiers.push({ nom: f.name, chemin: this.mode === "local" ? "demandes/" + path : path, taille: o.blob.size, type: o.type });
      }
      const { prenom = "", nom = "", email = "", telephone = "", ...donnees } = champs;
      const row = normalize("demandes", { id, type, statut: "nouvelle", prenom, nom, email, telephone, donnees, fichiers, note_interne: "", cree_le: this.mode === "local" ? nowIso() : null });
      await this.be.insert("demandes", row);
      return row;
    },
    fileUrl(f) { return f && f.chemin ? this.be.signedUrl("demandes", f.chemin) : Promise.resolve(""); },
    async deleteRequest(r) {
      for (const f of r.fichiers || []) if (f.chemin) await this.be.deleteFile("demandes", f.chemin).catch(() => {});
      await this.be.remove("demandes", r.id);
      this.data.demandes = (this.data.demandes || []).filter((x) => x.id !== r.id);
    },

    // ---------- Connexion ----------
    async signIn(email, password) { await this.be.signIn(email, password); this.admin = await this.be.isAdmin(); if (!this.admin && this.mode === "supabase") { await this.be.signOut(); fail("AUTH", "Ce compte n'est pas autorisé à administrer le site."); } return this.admin; },
    async signOut() { await this.be.signOut(); this.admin = false; },
    session() { return this.be.session(); },

    // ---------- Sauvegarde / import ----------
    async exportAll() {
      const out = { format: "dashmade-sauvegarde", version: 2, exporte_le: nowIso(), mode: this.mode, collections: {}, contenu: this.contenu, brouillons: this.brouillons, fichiers: {} };
      for (const c of [...PUBLIC_COLS, "medias"]) out.collections[c] = await this.be.list(c, { all: true });
      if (this.mode === "local") {
        for (const m of out.collections.medias) {
          const b = await IDB.get(m.chemin).catch(() => null);
          if (b) out.fichiers[m.chemin] = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
        }
      }
      return out;
    },
    // Import non destructif : ajoute ou met à jour, ne supprime rien.
    async importAll(json, onProgress = () => {}) {
      if (!json || json.format !== "dashmade-sauvegarde") fail("FORMAT", "Fichier de sauvegarde DASHMADE invalide.");
      const remap = {};
      const files = json.fichiers || {};
      const meds = (json.collections && json.collections.medias) || [];
      for (const m of meds) {
        if (files[m.chemin]) {
          const blob = await (await fetch(files[m.chemin])).blob();
          const f = new File([blob], m.nom || "image", { type: blob.type });
          const r = await this.uploadMedia(f, m.alt || "");
          remap[m.url] = r.url; remap[m.chemin] = r.chemin;
        } else if (/^https?:/.test(m.url)) await this.save("medias", m);
        onProgress("Images : " + m.nom);
      }
      const fix = (v) => { let s = JSON.stringify(v); for (const k in remap) s = s.split(JSON.stringify(k).slice(1, -1)).join(JSON.stringify(remap[k]).slice(1, -1)); return JSON.parse(s); };
      const order = ["categories", "creations", "realisations", "prestations", "faq", "etapes", "compatibilites"];
      for (const c of order) for (const it of (json.collections && json.collections[c]) || []) { await this.be.upsert(c, normalize(c, fix(it))); onProgress(c + " : " + (it.nom || it.titre || it.question || it.element || it.id)); }
      for (const k in json.contenu || {}) await this.be.setContent(k, fix(json.contenu[k]));
      await this.load({ all: true });
    },
    // Installe le contenu de départ sans écraser l'existant
    async installSeed() {
      for (const c of ["categories", "creations", "realisations", "prestations", "faq", "etapes", "compatibilites"]) {
        const have = new Set((await this.be.list(c, { all: true })).map((x) => x.id));
        for (const it of SEED[c]) if (!have.has(it.id)) await this.be.upsert(c, normalize(c, it));
      }
      await this.load({ all: true });
    }
  };
  window.Store = Store;
})();
