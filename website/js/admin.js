/*
 * ADMINISTRATION DASHMADE — centre de contrôle
 * Tout se règle ici, sans toucher au code. Les modifications alimentent le site public via Store.
 *   - Mode Supabase : connexion Supabase Auth (une seule adresse autorisée), protections RLS côté serveur.
 *   - Mode démonstration : accès libre, données dans ce navigateur uniquement.
 * Brouillons : « Enregistrer le brouillon » ne modifie pas la version publique ; « Publier » la met en ligne.
 */
(async function () {
  "use strict";
  const { $, $$, E, icon, img, carplay, toast, confirmBox, euro, PAGES } = UI;
  const A = $("#adm");
  const clone = (o) => JSON.parse(JSON.stringify(o ?? null));
  const getP = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
  const setP = (o, p, v) => { const ks = p.split("."), last = ks.pop(); let a = o; for (const k of ks) { if (a[k] == null) a[k] = /^\d+$/.test(k) ? [] : {}; a = a[k]; } a[last] = v; };
  const fmtDate = (d, time) => (d ? new Date(d).toLocaleString("fr-FR", time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }) : "");
  const STAT = Store.STATUTS;
  const STAT_CLS = { nouvelle: "b-new", en_cours: "b-prog", attente_client: "b-wait", terminee: "b-done", refusee: "b-ref" };

  // ---------- Démarrage et connexion (lancé en fin de fichier) ----------
  async function boot() {
    A.innerHTML = `<div class="adm-loading">${icon("refresh")} Chargement des données…</div>`;
    try {
      await Store.load({ all: true });
      await Promise.all([Store.refresh("demandes"), Store.refresh("medias")]);
    } catch (e) { A.innerHTML = `<div class="login"><h1>Connexion au serveur impossible</h1><p class="status ko">${E(e.message)}</p><button class="btn" onclick="location.reload()">Réessayer</button></div>`; return; }
    shell(); route();
  }

  function loginScreen(msg = "") {
    const sb = Store.mode === "supabase";
    A.innerHTML = `<div class="login"><div class="login-card"><a class="brand" href="index.html"><span class="mark"></span><span>Dashmade</span></a><h1>Administration</h1>
      ${sb ? `<form id="lf" class="login-form" novalidate><label class="f"><span>Adresse e-mail</span><input type="email" name="email" autocomplete="username" required></label><label class="f"><span>Mot de passe</span><input type="password" name="password" autocomplete="current-password" required></label><button class="btn lg" type="submit">Se connecter</button><button class="link-btn" type="button" id="forgot">Mot de passe oublié ?</button><p class="status ${msg ? "ko" : ""}" role="alert">${E(msg)}</p></form><p class="small muted">Accès réservé à l'adresse autorisée dans la table <code>admins</code>. Les droits sont vérifiés par le serveur (RLS).</p>`
      : `<p class="demo">${icon("shield")}<span><b>Mode démonstration.</b> Aucune base de données n'est configurée (js/config.js). L'accès est libre et les données restent dans ce navigateur. Ne mettez pas ce mode en ligne pour gérer un vrai site : configurez Supabase (voir SUPABASE.md).</span></p><button class="btn lg" id="li">Entrer en mode démonstration</button>`}
      <a class="link" href="index.html">${icon("left")} Retour à la boutique</a></div></div>`;
    if (!sb) { $("#li").onclick = async () => { await Store.signIn(); await boot(); }; return; }
    const f = $("#lf");
    f.onsubmit = async (e) => {
      e.preventDefault(); const st = $(".status", f), b = $("button[type=submit]", f);
      if (!f.email.value || !f.password.value) { st.className = "status ko"; st.textContent = "Saisissez votre e-mail et votre mot de passe."; return; }
      b.disabled = true; b.textContent = "Connexion…";
      try { await Store.signIn(f.email.value.trim(), f.password.value); await boot(); }
      catch (err) { b.disabled = false; b.textContent = "Se connecter"; st.className = "status ko"; st.textContent = err.message; }
    };
    $("#forgot").onclick = async () => {
      const email = f.email.value.trim(), st = $(".status", f);
      if (!email) { st.className = "status ko"; st.textContent = "Saisissez d'abord votre adresse e-mail."; return; }
      try { await Store.be.resetPassword(email); st.className = "status ok"; st.textContent = "Si cette adresse est autorisée, un e-mail de réinitialisation vient d'être envoyé."; } catch (err) { st.className = "status ko"; st.textContent = err.message; }
    };
  }
  function newPasswordScreen() {
    A.innerHTML = `<div class="login"><div class="login-card"><h1>Nouveau mot de passe</h1><form id="np" class="login-form"><label class="f"><span>Nouveau mot de passe (10 caractères minimum)</span><input type="password" name="p" minlength="10" autocomplete="new-password" required></label><button class="btn lg">Enregistrer</button><p class="status" role="alert"></p></form></div></div>`;
    $("#np").onsubmit = async (e) => { e.preventDefault(); const v = e.target.p.value, st = $(".status", e.target); if (v.length < 10) { st.className = "status ko"; st.textContent = "10 caractères minimum."; return; } try { await Store.be.updatePassword(v); st.className = "status ok"; st.textContent = "Mot de passe modifié."; setTimeout(() => location.replace("admin.html"), 1200); } catch (err) { st.className = "status ko"; st.textContent = err.message; } };
  }

  // ---------- Structure ----------
  const NAV = [
    ["Pilotage", [["", "Tableau de bord", "home"], ["demandes", "Demandes", "inbox"]]],
    ["Site", [["pages", "Pages et sections", "file"], ["parametres", "Informations générales", "settings"]]],
    ["Boutique", [["creations", "Catalogue", "grid"], ["categories", "Catégories", "tag"], ["prestations", "Prestations", "gift"]]],
    ["Vitrine", [["realisations", "Réalisations", "image"], ["faq", "FAQ", "message"], ["etapes", "Étapes de commande", "list"], ["compatibilites", "Possibilités CarPlay", "check"]]],
    ["Ressources", [["medias", "Médiathèque", "layers"], ["donnees", "Données et sauvegarde", "download"]]]
  ];
  function shell() {
    const mode = Store.mode === "supabase" ? `<span class="mode sb">${icon("shield")}Supabase</span>` : `<span class="mode demo">${icon("sparkle")}Démonstration</span>`;
    A.innerHTML = `<div class="ad"><header class="ad-top"><button class="icon-btn" id="nav-open" aria-label="Ouvrir le menu" aria-controls="ad-side" aria-expanded="false">${icon("menu")}</button><a class="brand" href="#/"><span class="mark"></span><span>Admin</span></a><a class="icon-btn" href="index.html" target="_blank" rel="noopener" aria-label="Voir le site">${icon("ext")}</a></header>
      <aside class="ad-side" id="ad-side"><div class="ad-brand"><a class="brand" href="#/"><span class="mark"></span><span>${E(Store.settings().nom || "Dashmade")}</span></a>${mode}</div>
      <nav aria-label="Administration">${NAV.map(([g, items]) => `<div class="ng"><small>${g}</small>${items.map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}">${icon(i)}<span>${l}</span>${k === "demandes" ? '<b class="cnt" id="req-cnt"></b>' : ""}</a>`).join("")}</div>`).join("")}</nav>
      <div class="ad-foot"><a href="index.html" target="_blank" rel="noopener">${icon("ext")}<span>Voir le site</span></a><button id="logout">${icon("logout")}<span>${Store.mode === "supabase" ? "Se déconnecter" : "Quitter la démo"}</span></button></div></aside>
      <div class="ad-scrim" id="ad-scrim"></div><main class="ad-main" id="view" tabindex="-1"></main></div>`;
    $("#logout").onclick = async () => { if (F && F.dirty && !(await confirmBox({ title: "Quitter sans enregistrer ?", text: "Vos modifications non enregistrées seront perdues.", ok: "Quitter", danger: true }))) return; F = null; await Store.signOut(); location.hash = ""; loginScreen(); };
    const side = $("#ad-side"), scrim = $("#ad-scrim"), ob = $("#nav-open");
    const setNav = (on) => { side.classList.toggle("on", on); scrim.classList.toggle("on", on); ob.setAttribute("aria-expanded", on); };
    ob.onclick = () => setNav(true); scrim.onclick = () => setNav(false);
    side.addEventListener("click", (e) => { if (e.target.closest("a")) setNav(false); });
    updateReqCount();
  }
  function updateReqCount() { const n = (Store.data.demandes || []).filter((r) => r.statut === "nouvelle").length, el = $("#req-cnt"); if (el) { el.textContent = n || ""; el.hidden = !n; } }

  // ---------- Routeur (avec protection des modifications non enregistrées) ----------
  let F = null, lastHash = location.hash;
  addEventListener("hashchange", async () => {
    if (location.hash && !location.hash.startsWith("#/")) return; // jetons Supabase dans l'URL : ignorés
    if (F && F.dirty) {
      const target = location.hash; history.replaceState(null, "", lastHash || "#/");
      if (!(await confirmBox({ title: "Modifications non enregistrées", text: "Quitter cette page sans enregistrer ? Vos modifications seront perdues.", ok: "Quitter sans enregistrer", danger: true }))) return;
      F.dirty = false; location.hash = target; return;
    }
    route();
  });
  addEventListener("beforeunload", (e) => { if (F && F.dirty) { e.preventDefault(); e.returnValue = ""; } });

  function route() {
    if (!$("#view")) return;
    lastHash = location.hash;
    const [sec = "", id, sub] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
    $$("[data-nav]").forEach((a) => a.classList.toggle("on", a.dataset.nav === sec));
    F = null;
    const v = $("#view"); v.innerHTML = ""; v.scrollTop = 0; scrollTo(0, 0);
    try {
      if (!sec) dashboard(v);
      else if (sec === "demandes") id ? requestView(v, id) : requestsList(v);
      else if (sec === "pages") id ? pageEditor(v, id) : pagesList(v);
      else if (sec === "parametres") settingsEditor(v);
      else if (sec === "medias") mediaLibrary(v);
      else if (sec === "donnees") dataView(v);
      else if (COL[sec]) id ? itemEditor(v, sec, id, sub) : itemList(v, sec);
      else dashboard(v);
    } catch (e) { console.error(e); v.innerHTML = `<p class="status ko">Erreur d'affichage : ${E(e.message)}</p>`; }
    v.focus({ preventScroll: true });
    A.dataset.rendu = (+A.dataset.rendu || 0) + 1; // compteur d'affichage (utilisé par les tests)
  }
  const fail = (e) => { console.error(e); toast(e.message || "Erreur inattendue.", "err"); if (e.code === "DROITS") setTimeout(() => loginScreen("Session expirée ou droits insuffisants : reconnectez-vous."), 1500); };

  // =====================================================================
  //  CHAMPS DE FORMULAIRE (sans JSON) — liés à un modèle par chemins « a.b.0.c »
  // =====================================================================
  const ST = {}; // état des champs complexes (listes, images, liens…)
  const pageOpts = () => [...PAGES, ...Store.list("creations", { all: true }).map((c) => ["creation.html?id=" + c.id, "Création : " + c.nom])];
  const ICONS = [["sparkle", "Étoile"], ["widget", "Widgets"], ["iphone", "iPhone"], ["car", "Voiture"], ["guide", "Guide"], ["palette", "Palette"], ["clock", "Horloge"], ["shield", "Bouclier"], ["check", "Validé"], ["message", "Message"], ["gift", "Cadeau"], ["star", "Favori"]];
  const WIDE = new Set(["textarea", "list", "tags", "images", "image", "rows", "multi", "style", "link"]);
  const fid = (p) => "f_" + p.replace(/[^a-z0-9]/gi, "_");
  const q = (sel) => $("#view").querySelector(sel);
  const dp = (p) => `[data-p="${CSS.escape(p)}"]`;

  function field(f, path, v) {
    const id = fid(path), req = f.req ? ' <b class="req" aria-hidden="true">*</b>' : "";
    const lab = `<label class="fl" for="${id}">${E(f.l)}${req}</label>`;
    const help = f.help ? `<small class="help">${E(f.help)}</small>` : "";
    let h;
    switch (f.type) {
      case "textarea": h = lab + `<textarea id="${id}" data-p="${path}" rows="${f.rows || 4}" placeholder="${E(f.ph || "")}">${E(v ?? "")}</textarea>`; break;
      case "number": h = lab + `<input id="${id}" data-p="${path}" type="number" inputmode="decimal" step="${f.step || "any"}" min="${f.min ?? ""}" value="${v ?? ""}" placeholder="${E(f.ph || "")}">`; break;
      case "color": h = lab + `<div class="colorf"><input type="color" id="${id}" data-p="${path}" value="${E(/^#[0-9a-f]{6}$/i.test(v || "") ? v : "#2f5bff")}"><input type="text" data-pc="${path}" value="${E(v || "")}" maxlength="7" aria-label="Code couleur"></div>`; break;
      case "select": h = lab + `<select id="${id}" data-p="${path}">${f.empty !== false ? `<option value="">${E(f.empty || "—")}</option>` : ""}${f.opts().map(([a, b]) => `<option value="${E(a)}" ${String(a) === String(v ?? "") ? "selected" : ""}>${E(b)}</option>`).join("")}</select>`; break;
      case "toggle": h = `<label class="tg"><input type="checkbox" id="${id}" data-p="${path}" ${v ? "checked" : ""}><span class="sw"></span><span>${E(f.l)}</span></label>`; break;
      case "multi": { const sel = v || []; const o = f.opts(); h = `<span class="fl">${E(f.l)}</span>` + (o.length ? `<div class="multi">${o.map(([a, b]) => `<label class="mc"><input type="checkbox" data-pm="${path}" value="${E(a)}" ${sel.includes(a) ? "checked" : ""}><span>${E(b)}</span></label>`).join("")}</div>` : '<p class="muted small">Aucun élément disponible.</p>'); break; }
      case "link": { const l = v || {}; h = `<span class="fl">${E(f.l)}</span><div class="linkf"><input data-p="${path}.texte" value="${E(l.texte || "")}" placeholder="Texte du bouton" aria-label="Texte du bouton"><div class="lk"><input data-p="${path}.lien" value="${E(l.lien || "")}" placeholder="Destination (page ou https://…)" aria-label="Destination du bouton" list="dl-pages"><select data-lsel="${path}" aria-label="Choisir une page"><option value="">Choisir une page…</option>${pageOpts().map(([a, b]) => `<option value="${E(a)}">${E(b)}</option>`).join("")}</select></div></div>`; break; }
      default: if (["list", "tags", "image", "images", "rows", "style"].includes(f.type)) { ST[path] = clone(v ?? (f.type === "image" ? null : f.type === "style" ? null : [])); h = (f.type === "image" || f.type === "images" || f.type === "rows" || f.type === "list" || f.type === "tags" || f.type === "style" ? `<span class="fl">${E(f.l)}</span>` : "") + `<div class="cx" data-cx="${path}">${cx(f, path)}</div>`; }
        else h = lab + `<input id="${id}" data-p="${path}" type="${f.type || "text"}" value="${E(v ?? "")}" placeholder="${E(f.ph || "")}" ${f.max ? `maxlength="${f.max}"` : ""}>`;
    }
    return `<div class="fld ${f.full || WIDE.has(f.type) ? "full" : ""}" data-fw="${path}" data-ft="${f.type || "text"}">${h}${help}</div>`;
  }

  // Champs complexes : rendu interne à partir de ST[path]
  function cx(f, path) {
    const v = ST[path];
    if (f.type === "list") return `${(v || []).map((x, i) => `<div class="li"><input data-li="${path}" data-i="${i}" value="${E(x)}" aria-label="${E(f.l)} ${i + 1}"><button type="button" class="ib" data-mv="${path}" data-i="${i}" data-d="-1" aria-label="Monter">${icon("up")}</button><button type="button" class="ib" data-mv="${path}" data-i="${i}" data-d="1" aria-label="Descendre">${icon("down")}</button><button type="button" class="ib dg" data-rm="${path}" data-i="${i}" aria-label="Retirer">${icon("x")}</button></div>`).join("")}<button type="button" class="btn s o" data-add="${path}">${icon("plus")}${E(f.add || "Ajouter une ligne")}</button>`;
    if (f.type === "tags") return `<div class="tags">${(v || []).map((x, i) => `<span class="tagc">${E(x)}<button type="button" data-rm="${path}" data-i="${i}" aria-label="Retirer ${E(x)}">${icon("x")}</button></span>`).join("")}<input data-tagin="${path}" placeholder="Ajouter puis Entrée" aria-label="Ajouter une étiquette"></div>`;
    if (f.type === "image") return v && v.url ? `<div class="img1"><img src="${E(Store.url(v))}" alt=""><div><input data-alt="${path}" value="${E(v.alt || "")}" placeholder="Texte alternatif (description de l'image)" aria-label="Texte alternatif"><div class="row"><button type="button" class="btn s o" data-pick="${path}" data-one>${icon("layers")}Remplacer</button><button type="button" class="btn s o dg" data-clear="${path}">${icon("trash")}Retirer</button></div></div></div>` : `<div class="row"><label class="btn s o">${icon("upload")}Importer<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" data-up="${path}" data-one class="sr"></label><button type="button" class="btn s o" data-pick="${path}" data-one>${icon("layers")}Médiathèque</button></div>`;
    if (f.type === "images") return `<div class="gal" data-gal="${path}">${(v || []).map((x, i) => `<figure class="gi" draggable="true" data-gi="${i}"><div class="gimg"><img src="${E(Store.url(x))}" alt="">${i === 0 ? '<span class="gmain">Principale</span>' : ""}</div><input data-alt="${path}" data-i="${i}" value="${E(x.alt || "")}" placeholder="Texte alternatif" aria-label="Texte alternatif image ${i + 1}"><div class="gbtn"><button type="button" class="ib" data-mv="${path}" data-i="${i}" data-d="-1" aria-label="Avancer">${icon("left")}</button>${i ? `<button type="button" class="ib" data-main="${path}" data-i="${i}" aria-label="Définir comme image principale" title="Définir comme principale">${icon("star")}</button>` : ""}<button type="button" class="ib" data-mv="${path}" data-i="${i}" data-d="1" aria-label="Reculer">${icon("right")}</button><button type="button" class="ib dg" data-rm="${path}" data-i="${i}" aria-label="Retirer de la galerie">${icon("x")}</button></div></figure>`).join("")}</div>
      <div class="row"><label class="btn s o">${icon("upload")}Importer des images<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple data-up="${path}" class="sr"></label><button type="button" class="btn s o" data-pick="${path}">${icon("layers")}Choisir dans la médiathèque</button>${(v || []).length > 1 ? '<small class="muted">Glissez les vignettes ou utilisez les flèches pour réorganiser.</small>' : ""}</div>`;
    if (f.type === "style") {
      const s = v || { c1: "#e3e9f4", c2: "#fbfcfe", tuile: "rgba(14,26,51,.07)", acc: "#2F5BFF", clair: true };
      const c = (k, l) => `<label class="mini-c"><input type="color" data-st="${path}" data-k="${k}" value="${E(/^#[0-9a-f]{6}$/i.test(s[k] || "") ? s[k] : "#888888")}"><span>${l}</span></label>`;
      return `<div class="stylef"><div class="stc">${c("c1", "Fond 1")}${c("c2", "Fond 2")}${c("acc", "Accent")}<label class="mini-c"><select data-st="${path}" data-k="tuile"><option value="rgba(255,255,255,.12)" ${s.tuile !== "rgba(14,26,51,.07)" ? "selected" : ""}>Widgets clairs</option><option value="rgba(14,26,51,.07)" ${s.tuile === "rgba(14,26,51,.07)" ? "selected" : ""}>Widgets foncés</option></select></label><label class="tg"><input type="checkbox" data-st="${path}" data-k="clair" ${s.clair ? "checked" : ""}><span class="sw"></span><span>Texte foncé</span></label></div><div class="stp">${carplay(s, path, { label: false })}</div></div>`;
    }
    if (f.type === "rows") return `${(v || []).map((row, i) => `<div class="rw"><div class="rw-f">${f.sub.map((sf) => subField(sf, path, i, row[sf.k])).join("")}</div><div class="rw-b"><button type="button" class="ib" data-mv="${path}" data-i="${i}" data-d="-1" aria-label="Monter">${icon("up")}</button><button type="button" class="ib" data-mv="${path}" data-i="${i}" data-d="1" aria-label="Descendre">${icon("down")}</button><button type="button" class="ib dg" data-rm="${path}" data-i="${i}" aria-label="Supprimer la ligne">${icon("trash")}</button></div></div>`).join("")}<button type="button" class="btn s o" data-add="${path}">${icon("plus")}${E(f.add || "Ajouter")}</button>`;
    return "";
  }
  function subField(sf, path, i, v) {
    const a = `data-rw="${path}" data-i="${i}" data-k="${sf.k}"`, lab = `<span class="fl">${E(sf.l)}</span>`;
    if (sf.type === "toggle") return `<label class="tg"><input type="checkbox" ${a} ${v !== false ? "checked" : ""}><span class="sw"></span><span>${E(sf.l)}</span></label>`;
    if (sf.type === "select") return `<label class="sf">${lab}<select ${a}>${sf.opts().map(([x, y]) => `<option value="${E(x)}" ${x === v ? "selected" : ""}>${E(y)}</option>`).join("")}</select></label>`;
    if (sf.type === "textarea") return `<label class="sf w2">${lab}<textarea ${a} rows="2">${E(v || "")}</textarea></label>`;
    if (sf.type === "page") return `<label class="sf">${lab}<input ${a} value="${E(v || "")}" list="dl-pages" placeholder="page.html ou https://…"></label>`;
    return `<label class="sf">${lab}<input ${a} value="${E(v || "")}" placeholder="${E(sf.ph || "")}"></label>`;
  }
  const rerender = (path) => { const el = q(`[data-cx="${CSS.escape(path)}"]`); if (el) el.innerHTML = cx(F.defs.find((d) => d.path === path).f, path); };
  const emptyRow = (f) => (f.type === "rows" ? Object.fromEntries(f.sub.map((s) => [s.k, s.type === "toggle" ? true : s.type === "select" ? s.opts()[0][0] : ""])) : "");

  function readField(f, path) {
    if (["list", "tags", "images", "rows", "style", "image"].includes(f.type)) {
      const v = ST[path];
      if (f.type === "list") return (v || []).map((x) => String(x).trim()).filter(Boolean);
      return clone(v);
    }
    if (f.type === "link") return { texte: (q(dp(path + ".texte")) || {}).value || "", lien: ((q(dp(path + ".lien")) || {}).value || "").trim() };
    if (f.type === "multi") return f.opts().map(([a]) => a).filter((a) => $$(`[data-pm="${CSS.escape(path)}"]`, $("#view")).some((c) => c.value === a && c.checked));
    const el = q(dp(path)); if (!el) return getP(F.model, path);
    if (f.type === "toggle") return el.checked;
    if (f.type === "number") return el.value === "" ? null : Number(el.value);
    return el.value;
  }
  function collect() { const m = clone(F.model); for (const d of F.defs) setP(m, d.path, readField(d.f, d.path)); return m; }
  const markDirty = () => { if (!F) return; F.dirty = true; const b = q(".dirty"); if (b) b.hidden = false; };
  const clean = () => { if (!F) return; F.dirty = false; const b = q(".dirty"); if (b) b.hidden = true; };
  const dl = () => `<datalist id="dl-pages">${pageOpts().map(([a, b]) => `<option value="${E(a)}">${E(b)}</option>`).join("")}</datalist>`;

  // Délégation d'événements pour tous les champs
  document.addEventListener("input", (e) => {
    const t = e.target; if (!F || !t.closest("#view")) return;
    if (t.dataset.li) ST[t.dataset.li][+t.dataset.i] = t.value;
    if (t.dataset.alt) { const v = ST[t.dataset.alt]; if (Array.isArray(v)) v[+t.dataset.i].alt = t.value; else if (v) v.alt = t.value; }
    if (t.dataset.rw) ST[t.dataset.rw][+t.dataset.i][t.dataset.k] = t.type === "checkbox" ? t.checked : t.value;
    if (t.dataset.st) { const s = ST[t.dataset.st] || (ST[t.dataset.st] = {}); s[t.dataset.k] = t.type === "checkbox" ? t.checked : t.value; const pv = t.closest(".stylef").querySelector(".stp"); pv.innerHTML = carplay(s, t.dataset.st, { label: false }); }
    if (t.dataset.pc && /^#[0-9a-f]{6}$/i.test(t.value)) q(dp(t.dataset.pc)).value = t.value;
    if (t.type === "color" && t.dataset.p) { const o = q(`[data-pc="${CSS.escape(t.dataset.p)}"]`); if (o) o.value = t.value; }
    if (!t.matches("[data-tagin], .nodirty, .nodirty *")) markDirty();
  });
  document.addEventListener("change", async (e) => {
    const t = e.target; if (!F || !t.closest("#view")) return;
    if (t.dataset.lsel && t.value) { q(dp(t.dataset.lsel + ".lien")).value = t.value; t.value = ""; markDirty(); }
    if (t.dataset.rw || t.dataset.st || t.dataset.pm || t.type === "checkbox" || t.tagName === "SELECT") { t.dispatchEvent(new Event("input", { bubbles: true })); }
    if (t.dataset.up) {
      const path = t.dataset.up, files = [...t.files]; t.value = "";
      const box = t.closest(".cx"); box.classList.add("busy");
      try {
        for (const [i, f] of files.entries()) { toast(`Envoi de l'image ${i + 1}/${files.length}…`, "info"); const ref = await Store.uploadMedia(f, ""); addImage(path, ref, t.dataset.one !== undefined); }
        if (files.length) toast(files.length > 1 ? `${files.length} images ajoutées` : "Image ajoutée");
      } catch (err) { fail(err); }
      box.classList.remove("busy");
    }
  });
  function addImage(path, ref, one) { const d = F.defs.find((x) => x.path === path); if (one || d.f.type === "image") ST[path] = { ...ref }; else (ST[path] = ST[path] || []).push({ ...ref }); rerender(path); markDirty(); }
  document.addEventListener("keydown", (e) => {
    const t = e.target; if (!t.dataset || !t.dataset.tagin) return;
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); const v = t.value.trim().replace(/,$/, ""), p = t.dataset.tagin; t.value = ""; if (v && !ST[p].includes(v)) { ST[p].push(v); rerender(p); markDirty(); q(`[data-tagin="${CSS.escape(p)}"]`).focus(); } }
  });
  document.addEventListener("focusout", (e) => {
    const t = e.target; if (!F || !t.dataset || !t.dataset.tagin || !t.isConnected) return;
    const v = t.value.trim(), p = t.dataset.tagin; t.value = "";
    if (v && !ST[p].includes(v)) { ST[p].push(v); setTimeout(() => { rerender(p); markDirty(); }); }
  });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b || !F || !b.closest("#view")) return;
    const d = b.dataset;
    if (d.add) { const f = F.defs.find((x) => x.path === d.add).f; (ST[d.add] = ST[d.add] || []).push(emptyRow(f)); rerender(d.add); markDirty(); const ins = $$(`[data-cx="${CSS.escape(d.add)}"] input`, $("#view")); if (ins.length) ins[ins.length - (f.type === "rows" ? f.sub.length : 1)].focus(); }
    if (d.rm) { ST[d.rm].splice(+d.i, 1); rerender(d.rm); markDirty(); }
    if (d.mv) { const a = ST[d.mv], i = +d.i, j = i + +d.d; if (j >= 0 && j < a.length) { [a[i], a[j]] = [a[j], a[i]]; rerender(d.mv); markDirty(); } }
    if (d.main) { const a = ST[d.main], [x] = a.splice(+d.i, 1); a.unshift(x); rerender(d.main); markDirty(); toast("Image principale modifiée"); }
    if (d.clear) { ST[d.clear] = null; rerender(d.clear); markDirty(); }
    if (d.pick) { const one = d.one !== undefined; const refs = await pickMedia(!one); if (refs && refs.length) { if (one) addImage(d.pick, refs[0], true); else refs.forEach((r) => addImage(d.pick, r, false)); } }
  });
  // Glisser-déposer des vignettes de galerie
  let dragI = null;
  document.addEventListener("dragstart", (e) => { const g = e.target.closest && e.target.closest(".gi"); if (g) { dragI = +g.dataset.gi; e.dataTransfer.effectAllowed = "move"; g.classList.add("drag"); } });
  document.addEventListener("dragover", (e) => { if (dragI != null && e.target.closest(".gi")) e.preventDefault(); });
  document.addEventListener("drop", (e) => { const g = e.target.closest && e.target.closest(".gi"); if (dragI == null || !g) return; e.preventDefault(); const path = g.closest("[data-gal]").dataset.gal, a = ST[path], to = +g.dataset.gi; const [x] = a.splice(dragI, 1); a.splice(to, 0, x); dragI = null; rerender(path); markDirty(); });
  document.addEventListener("dragend", () => { dragI = null; $$(".gi.drag").forEach((x) => x.classList.remove("drag")); });

  // Barre d'actions fixe
  const actbar = (btns) => `<div class="actbar"><span class="dirty" hidden>${icon("edit")}Modifications non enregistrées</span><div class="acts">${btns}</div></div>`;
  const draftBanner = (d, what) => (d ? `<div class="draftb">${icon("edit")}<span><b>Brouillon en cours</b> (enregistré le ${fmtDate(d.maj_le, true)}). ${what} publiée reste inchangée tant que vous ne publiez pas.</span><button type="button" class="btn s o" data-discard>Abandonner le brouillon</button></div>` : "");
  const busy = async (btn, fn) => { const h = btn.innerHTML; btn.disabled = true; btn.classList.add("loading"); try { return await fn(); } catch (e) { fail(e); } finally { btn.disabled = false; btn.classList.remove("loading"); btn.innerHTML = h; } };

  // =====================================================================
  //  COLLECTIONS
  // =====================================================================
  const catOpts = (type) => () => Store.list("categories", { all: true }).filter((c) => c.type === type).map((c) => [c.id, c.nom + (c.visible ? "" : " (masquée)")]);
  const priceTxt = (it) => (it.prix == null ? "Sur devis" : (it.prix_prefixe ? it.prix_prefixe + " " : "") + euro(it.prix)) + (it.prix_barre ? ` (au lieu de ${euro(it.prix_barre)})` : "");
  const COL = {
    creations: {
      t: "Catalogue", one: "création", add: "Ajouter une création", vis: ["En ligne", "Hors ligne"], feat: true, title: (x) => x.nom, preview: (x) => "creation.html?id=" + encodeURIComponent(x.id),
      sub: (x) => [Store.get("categories", x.categorie_id)?.nom, priceTxt(x), x.promo].filter(Boolean).join(" · "), thumb: (x) => x.images[0] || { cp: Store.get("categories", x.categorie_id)?.style },
      filter: catOpts("creation"),
      groups: [["Informations", [{ k: "nom", l: "Nom", req: true, max: 80 }, { k: "categorie_id", l: "Catégorie", type: "select", opts: catOpts("creation"), empty: "Sans catégorie" }, { k: "resume", l: "Résumé (affiché sur les cartes)", type: "textarea", rows: 2, max: 200 }, { k: "description", l: "Description détaillée (fiche produit)", type: "textarea", rows: 6, help: "Laissez une ligne vide entre deux paragraphes." }]],
        ["Prix et promotion", [{ k: "prix", l: "Prix (€)", type: "number", min: 0, help: "Vide = « Sur devis »." }, { k: "prix_barre", l: "Ancien prix barré (€)", type: "number", min: 0, help: "Affiche le prix barré et le pourcentage de remise." }, { k: "promo", l: "Mention promotionnelle", ph: "ex. Offre de lancement", max: 40 }]],
        ["Images", [{ k: "images", l: "Galerie (la première image est l'image principale)", type: "images", help: "Sans image, un aperçu CarPlay illustratif aux couleurs de la catégorie est affiché." }]],
        ["Contenu", [{ k: "personnalisable", l: "Éléments personnalisables", type: "list", add: "Ajouter un élément" }, { k: "inclus", l: "Éléments inclus en plus des éléments communs", type: "list", add: "Ajouter un élément", help: "Les éléments communs se règlent dans Informations générales > Ce que vous recevez." }]],
        ["Visibilité", [{ k: "en_avant", l: "Mettre en avant (accueil, badge « À la une »)", type: "toggle" }]]]
    },
    categories: {
      t: "Catégories", one: "catégorie", add: "Ajouter une catégorie", vis: ["Visible", "Masquée"], title: (x) => x.nom, preview: (x) => (x.type === "creation" ? "creations.html?cat=" + encodeURIComponent(x.id) : "realisations.html"),
      sub: (x) => { const u = Store.categoryUsage(x.id); return (x.type === "creation" ? "Catalogue" : "Portfolio") + ` · ${u.creations.length + u.realisations.length} élément(s)`; }, thumb: (x) => x.image || { cp: x.style },
      filter: () => [["creation", "Catalogue"], ["realisation", "Portfolio"]], filterKey: "type",
      groups: [["Informations", [{ k: "nom", l: "Nom", req: true, max: 60 }, { k: "type", l: "Utilisée pour", type: "select", empty: false, opts: () => [["creation", "Le catalogue (créations)"], ["realisation", "Le portfolio (réalisations)"]] }, { k: "description", l: "Description", type: "textarea", rows: 2 }]],
        ["Visuel", [{ k: "image", l: "Image de la catégorie (facultatif)", type: "image" }, { k: "style", l: "Couleurs de l'aperçu CarPlay illustratif", type: "style" }]]]
    },
    prestations: {
      t: "Prestations", one: "formule", add: "Ajouter une formule", vis: ["Visible", "Masquée"], feat: true, featLabel: "Mise en avant", title: (x) => x.nom, preview: () => "prestations.html",
      sub: (x) => [priceTxt(x), x.badge].filter(Boolean).join(" · "), thumb: (x) => x.image || { icon: "gift" },
      groups: [["Informations", [{ k: "nom", l: "Nom de la formule", req: true }, { k: "description", l: "Description courte", type: "textarea", rows: 2 }, { k: "badge", l: "Badge (ex. « La plus choisie »)", max: 30 }]],
        ["Prix", [{ k: "prix", l: "Prix (€)", type: "number", min: 0, help: "Vide = « Sur devis »." }, { k: "prix_prefixe", l: "Préfixe du prix", ph: "ex. À partir de" }, { k: "prix_barre", l: "Ancien prix barré (€)", type: "number", min: 0 }, { k: "promo", l: "Mention promotionnelle", max: 40 }]],
        ["Contenu", [{ k: "inclus", l: "Éléments inclus (liste à puces)", type: "list" }, { k: "avantages", l: "Avantages (pastilles)", type: "list" }, { k: "possibilites", l: "Possibilités", type: "textarea", rows: 2 }, { k: "livrables", l: "Éléments livrés", type: "textarea", rows: 2 }, { k: "accompagnement", l: "Accompagnement", type: "textarea", rows: 2 }, { k: "compatibilite", l: "Compatibilités", type: "textarea", rows: 2 }]],
        ["Image et bouton", [{ k: "image", l: "Image (facultatif)", type: "image" }, { k: "bouton_texte", l: "Texte du bouton" }, { k: "bouton_lien", l: "Destination du bouton", type: "text", ph: "sur-mesure.html?formule=…", help: "Page interne (ex. sur-mesure.html) ou adresse https://." }, { k: "en_avant", l: "Mettre en avant (carte foncée)", type: "toggle" }]]]
    },
    realisations: {
      t: "Réalisations", one: "réalisation", add: "Ajouter une réalisation", vis: ["Publiée", "Brouillon"], feat: true, title: (x) => x.titre, preview: (x) => "realisation.html?id=" + encodeURIComponent(x.id),
      sub: (x) => [Store.get("categories", x.categorie_id)?.nom, x.vehicule, x.images.length + " photo(s)"].filter(Boolean).join(" · "), thumb: (x) => x.images[0] || { cp: Store.get("categories", x.categorie_id)?.style },
      filter: catOpts("realisation"),
      groups: [["Informations", [{ k: "titre", l: "Titre", req: true, max: 90 }, { k: "categorie_id", l: "Catégorie", type: "select", opts: catOpts("realisation"), empty: "Sans catégorie" }, { k: "resume", l: "Résumé", type: "textarea", rows: 2 }, { k: "description", l: "Description", type: "textarea", rows: 6 }, { k: "vehicule", l: "Véhicule", ph: "ex. Peugeot 3008 (2022)" }, { k: "date_realisation", l: "Date de réalisation", type: "date" }, { k: "etiquettes", l: "Étiquettes", type: "tags" }]],
        ["Photos", [{ k: "images", l: "Galerie (la première photo est la photo principale)", type: "images" }]],
        ["Visibilité", [{ k: "en_avant", l: "Mettre en avant sur l'accueil", type: "toggle" }]]]
    },
    faq: {
      t: "FAQ", one: "question", add: "Ajouter une question", vis: ["Publiée", "Masquée"], feat: true, featKey: "accueil", featLabel: "Sur l'accueil", title: (x) => x.question, preview: () => "faq.html", sub: (x) => (x.accueil ? "Affichée sur l'accueil" : ""), thumb: () => ({ icon: "message" }),
      groups: [["Question", [{ k: "question", l: "Question", req: true }, { k: "reponse", l: "Réponse", type: "textarea", rows: 6, req: true }, { k: "accueil", l: "Afficher aussi dans les FAQ courtes (accueil, prestations…)", type: "toggle" }]]]
    },
    etapes: {
      t: "Étapes de commande", one: "étape", add: "Ajouter une étape", vis: ["Visible", "Masquée"], title: (x) => x.titre, preview: () => "comment-ca-marche.html", sub: (x) => x.texte, thumb: (x, i) => ({ num: i + 1 }),
      groups: [["Étape", [{ k: "titre", l: "Titre", req: true }, { k: "texte", l: "Texte", type: "textarea", rows: 3 }]]]
    },
    compatibilites: {
      t: "Possibilités CarPlay", one: "ligne", add: "Ajouter une ligne", vis: ["Visible", "Masquée"], title: (x) => x.element, preview: () => "personnalisations.html", sub: (x) => ({ ok: "Possible", limite: "Réglage Apple", non: "Impossible" }[x.niveau] || "") + " · " + x.offre, thumb: (x) => ({ icon: x.niveau === "ok" ? "check" : x.niveau === "non" ? "x" : "settings" }),
      groups: [["Ligne du tableau", [{ k: "element", l: "Élément", req: true }, { k: "apple", l: "Ce que permet Apple", type: "textarea", rows: 2 }, { k: "niveau", l: "Niveau", type: "select", empty: false, opts: () => [["ok", "Possible (vert)"], ["limite", "Réglage Apple / guidé (orange)"], ["non", "Impossible (rouge)"]] }, { k: "offre", l: "Notre offre", help: "Restez exact : ne promettez jamais une fonction qu'Apple ne permet pas." }]]]
    }
  };
  const visKey = (col) => Store.COLS[col].vis;
  const visOn = (col) => Store.COLS[col].on;
  const visOff = (col) => Store.COLS[col].off;

  function thumbHtml(t) {
    if (!t) return '<span class="th0"></span>';
    if (t.url) return `<img class="th" src="${E(Store.url(t))}" alt="">`;
    if (t.cp !== undefined) return `<span class="th thcp">${carplay(t.cp, "t", { label: false })}</span>`;
    if (t.num) return `<span class="th0 num">${t.num}</span>`;
    return `<span class="th0">${icon(t.icon || "file")}</span>`;
  }
  const statusBadges = (col, x) => {
    const c = COL[col], pub = Store.isPublic(col, x), d = Store.draft(col, x.id);
    return `<span class="b ${pub ? "b-on" : "b-off"}">${pub ? c.vis[0] : c.vis[1]}</span>${d ? '<span class="b b-draft">Modifications en attente</span>' : ""}${c.feat && x[c.featKey || "en_avant"] ? `<span class="b b-feat">${icon("star")}${E(c.featLabel || "À la une")}</span>` : ""}`;
  };

  function itemList(v, col) {
    const c = COL[col], st = (itemList.st[col] = itemList.st[col] || { q: "", f: "", s: "" });
    v.innerHTML = `<div class="vh"><div><h1>${E(c.t)}</h1><p class="muted">${Store.list(col, { all: true }).length} élément(s)</p></div><a class="btn" href="#/${col}/nouveau">${icon("plus")}${E(c.add)}</a></div>
      <div class="lbar"><div class="search">${icon("search")}<input type="search" id="lq" placeholder="Rechercher" value="${E(st.q)}" aria-label="Rechercher"></div>${c.filter ? `<select id="lf" aria-label="Filtrer"><option value="">${c.filterKey ? "Tous les types" : "Toutes les catégories"}</option>${c.filter().map(([a, b]) => `<option value="${E(a)}" ${a === st.f ? "selected" : ""}>${E(b)}</option>`).join("")}</select>` : ""}<select id="ls" aria-label="Filtrer par état"><option value="">Tous les états</option><option value="on" ${st.s === "on" ? "selected" : ""}>${E(c.vis[0])}</option><option value="off" ${st.s === "off" ? "selected" : ""}>${E(c.vis[1])}</option><option value="draft" ${st.s === "draft" ? "selected" : ""}>Modifications en attente</option></select></div>
      <div id="ll" class="list"></div><p class="muted small" id="lhint"></p>`;
    const paint = () => {
      if (!$("#ll")) return; // l'utilisateur a changé d'écran entre-temps
      const all = Store.list(col, { all: true }), n = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      const L = all.filter((x) => (!st.q || n(JSON.stringify(x)).includes(n(st.q))) && (!st.f || x[c.filterKey || "categorie_id"] === st.f) && (!st.s || (st.s === "on" ? Store.isPublic(col, x) : st.s === "off" ? !Store.isPublic(col, x) : !!Store.draft(col, x.id))));
      const canMove = !st.q && !st.f && !st.s;
      $("#ll").innerHTML = L.length ? L.map((x) => { const i = all.indexOf(x); return `<div class="ar ${Store.isPublic(col, x) ? "" : "is-off"}" data-id="${E(x.id)}">
        ${canMove ? `<div class="mv"><button class="ib" data-act="up" aria-label="Monter" ${i === 0 ? "disabled" : ""}>${icon("up")}</button><button class="ib" data-act="down" aria-label="Descendre" ${i === all.length - 1 ? "disabled" : ""}>${icon("down")}</button></div>` : ""}
        <a class="ar-main" href="#/${col}/${encodeURIComponent(x.id)}">${thumbHtml(c.thumb(x, i))}<span class="ar-t"><b>${E(c.title(x) || "(sans titre)")}</b><small>${E(c.sub(x) || "")}</small><span class="bs">${statusBadges(col, x)}</span></span></a>
        <div class="ar-a">${c.feat ? `<button class="ib ${x[c.featKey || "en_avant"] ? "on" : ""}" data-act="feat" aria-label="${E(c.featLabel || "Mettre en avant")}" title="${E(c.featLabel || "Mettre en avant")}" aria-pressed="${!!x[c.featKey || "en_avant"]}">${icon("star")}</button>` : ""}<button class="ib" data-act="vis" aria-label="${Store.isPublic(col, x) ? "Masquer / dépublier" : "Publier / afficher"}" title="${Store.isPublic(col, x) ? "Masquer / dépublier" : "Publier / afficher"}">${icon(Store.isPublic(col, x) ? "eye" : "eyeoff")}</button><a class="ib" href="${E(c.preview(x))}${c.preview(x).includes("?") ? "&" : "?"}apercu=1" target="_blank" rel="noopener" aria-label="Aperçu" title="Aperçu">${icon("ext")}</a><button class="ib" data-act="dup" aria-label="Dupliquer" title="Dupliquer">${icon("copy")}</button><button class="ib dg" data-act="del" aria-label="Supprimer" title="Supprimer">${icon("trash")}</button></div></div>`; }).join("")
        : `<div class="emptyb">${icon("search")}<p>${all.length ? "Aucun élément ne correspond à ces filtres." : "Rien pour l'instant."}</p>${all.length ? "" : `<a class="btn s" href="#/${col}/nouveau">${E(c.add)}</a>`}</div>`;
      $("#lhint").textContent = canMove || !L.length ? "" : "Retirez la recherche et les filtres pour réorganiser l'ordre d'affichage.";
    };
    $("#lq").oninput = (e) => { st.q = e.target.value; paint(); };
    if ($("#lf")) $("#lf").onchange = (e) => { st.f = e.target.value; paint(); };
    $("#ls").onchange = (e) => { st.s = e.target.value; paint(); };
    $("#ll").onclick = async (e) => {
      const b = e.target.closest("button[data-act]"); if (!b) return;
      const id = b.closest(".ar").dataset.id, x = Store.get(col, id), a = b.dataset.act, all = Store.list(col, { all: true });
      await busy(b, async () => {
        if (a === "up" || a === "down") { const ids = all.map((y) => y.id), i = ids.indexOf(id), j = i + (a === "up" ? -1 : 1); [ids[i], ids[j]] = [ids[j], ids[i]]; await Store.reorder(col, ids); toast("Ordre mis à jour"); }
        if (a === "feat") { const k = c.featKey || "en_avant"; await Store.save(col, { ...x, [k]: !x[k] }); toast(!x[k] ? "Mis en avant" : "N'est plus mis en avant"); }
        if (a === "vis") { const pub = Store.isPublic(col, x); if (!pub && Store.draft(col, id) && !(await confirmBox({ title: "Publier ?", text: "Un brouillon existe pour cet élément. La version enregistrée (sans le brouillon) va être publiée. Pour publier le brouillon, ouvrez l'élément et cliquez sur « Publier ».", ok: "Publier la version enregistrée" }))) return; await Store.save(col, { ...x, [visKey(col)]: pub ? visOff(col) : visOn(col) }); toast(pub ? `${c.vis[1]} : n'apparaît plus sur le site` : `${c.vis[0]} : visible sur le site`); }
        if (a === "dup") { const y = clone(x); delete y.id; const tk = ["nom", "titre", "question", "element"].find((k) => k in y); y[tk] = (y[tk] || "") + " (copie)"; y[visKey(col)] = visOff(col); if ("en_avant" in y) y.en_avant = false; const s = await Store.save(col, y); toast("Copie créée (non publiée)"); location.hash = `#/${col}/${encodeURIComponent(s.id)}`; return; }
        if (a === "del") await deleteItem(col, x);
      });
      if (!location.hash.includes("/" + col + "/")) paint();
    };
    paint();
  }
  itemList.st = {};

  async function deleteItem(col, x) {
    const c = COL[col];
    if (col === "categories") {
      const u = Store.categoryUsage(x.id), n = u.creations.length + u.realisations.length;
      if (n) {
        const list = [...u.creations.map((y) => "Création : " + y.nom), ...u.realisations.map((y) => "Réalisation : " + y.titre)].slice(0, 8);
        const hide = await confirmBox({ title: "Catégorie utilisée", text: `« ${x.nom} » est utilisée par ${n} élément(s). Pour éviter des données incohérentes, elle ne peut pas être supprimée. Réaffectez d'abord ces éléments, ou masquez la catégorie.`, html: `<ul>${list.map((l) => `<li>${E(l)}</li>`).join("")}${n > 8 ? "<li>…</li>" : ""}</ul>`, ok: x.visible ? "Masquer la catégorie" : "Compris" });
        if (hide && x.visible) { await Store.save(col, { ...x, visible: false }); toast("Catégorie masquée"); }
        return false;
      }
    }
    const imgs = (x.images || []).length;
    if (!(await confirmBox({ title: `Supprimer définitivement ?`, text: `« ${c.title(x) || "sans titre"} » sera supprimé(e) définitivement.${imgs ? " Les images restent disponibles dans la médiathèque." : ""}`, ok: "Supprimer", danger: true }))) return false;
    await Store.remove(col, x.id); toast("Supprimé"); return true;
  }

  // ---------- Édition d'un élément ----------
  function itemEditor(v, col, id) {
    const c = COL[col], isNew = id === "nouveau";
    const orig = isNew ? null : Store.get(col, id);
    if (!isNew && !orig) { v.innerHTML = `<div class="emptyb">${icon("search")}<p>Élément introuvable.</p><a class="btn s" href="#/${col}">Retour</a></div>`; return; }
    const draft = isNew ? null : Store.draft(col, id);
    const base = isNew ? Store.normalize(col, { [visKey(col)]: visOff(col), type: "creation" }) : Store.normalize(col, { ...orig, ...(draft ? draft.valeur : {}) });
    if (isNew && col === "creations") base.categorie_id = (Store.list("categories", { all: true }).find((x) => x.type === "creation") || {}).id || null;
    if (isNew && col === "realisations") { base.categorie_id = (Store.list("categories", { all: true }).find((x) => x.type === "realisation") || {}).id || null; base.date_realisation = new Date().toISOString().slice(0, 10); }
    if (isNew && col === "categories") base.style = { c1: "#e3e9f4", c2: "#fbfcfe", tuile: "rgba(14,26,51,.07)", acc: "#2F5BFF", clair: true };
    const pub = orig && Store.isPublic(col, orig);
    F = { model: base, defs: [], dirty: false };
    for (const k in ST) delete ST[k];
    const groups = c.groups.map(([g, fs]) => `<section class="card"><h2>${E(g)}</h2><div class="fg">${fs.map((f) => { F.defs.push({ f, path: f.k }); return field(f, f.k, base[f.k]); }).join("")}</div></section>`).join("");
    v.innerHTML = `${dl()}<div class="vh"><div><a class="back" href="#/${col}">${icon("left")}${E(c.t)}</a><h1>${isNew ? E(c.add) : E(c.title(base) || "Sans titre")}</h1>${isNew ? "" : `<div class="bs">${statusBadges(col, orig)}</div>`}</div>${isNew ? "" : `<a class="btn s o" href="${E(c.preview(orig))}${c.preview(orig).includes("?") ? "&" : "?"}apercu=1" target="_blank" rel="noopener">${icon("ext")}Voir l'aperçu</a>`}</div>
      ${draftBanner(draft, "La version")}${!isNew && !pub ? `<div class="infob">${icon("eyeoff")}<span>Cet élément n'est pas visible sur le site (${E(c.vis[1].toLowerCase())}).</span></div>` : ""}
      <form id="ef" class="eform" novalidate>${groups}</form>
      ${actbar(`${!isNew ? `<button type="button" class="btn o dg" data-del>${icon("trash")}<span class="hm">Supprimer</span></button>` : ""}<span class="sp"></span>${pub ? `<button type="button" class="btn o" data-unpub>${icon("eyeoff")}<span class="hm">${c.vis[1] === "Brouillon" ? "Dépublier" : "Masquer"}</span></button>` : ""}<button type="button" class="btn o" data-draft>${icon("edit")}Brouillon</button><button type="button" class="btn o" data-preview>${icon("eye")}<span class="hm">Aperçu</span></button><button type="button" class="btn acc" data-publish>${icon("check")}${pub ? "Publier" : "Publier"}</button>`)}`;
    const validate = (m) => { for (const d of F.defs) if (d.f.req && !String(m[d.path] ?? "").trim()) { const el = q(dp(d.path)); toast(`« ${d.f.l} » est obligatoire.`, "err"); if (el) { el.focus(); el.closest(".fld").classList.add("err"); } return false; } return true; };
    const after = (saved) => { clean(); if (isNew || saved.id !== id) { history.replaceState(null, "", `#/${col}/${encodeURIComponent(saved.id)}`); } route(); };
    async function saveDraft() {
      const m = collect(); if (!validate(m)) return null;
      if (pub) { await Store.saveDraft(col, orig.id, m); toast("Brouillon enregistré : le site public n'a pas changé"); clean(); route(); return orig; }
      const s = await Store.save(col, { ...m, [visKey(col)]: visOff(col) }); toast(`Enregistré (${c.vis[1].toLowerCase()}, non visible sur le site)`); after(s); return s;
    }
    v.querySelector(".actbar").onclick = async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.draft !== undefined) await busy(b, saveDraft);
      if (b.dataset.preview !== undefined) { const w = window.open("about:blank", "_blank"); await busy(b, async () => { const s = F.dirty || isNew ? await saveDraft() : orig; if (!s) { if (w) w.close(); return; } const u = c.preview(s); if (w) w.location = u + (u.includes("?") ? "&" : "?") + "apercu=1"; }); }
      if (b.dataset.publish !== undefined) await busy(b, async () => { const m = collect(); if (!validate(m)) return; const s = await Store.save(col, { ...m, [visKey(col)]: visOn(col) }); if (Store.draft(col, s.id)) await Store.discardDraft(col, s.id); toast("Publié : visible sur le site"); after(s); });
      if (b.dataset.unpub !== undefined) await busy(b, async () => { await Store.save(col, { ...orig, [visKey(col)]: visOff(col) }); toast(`${c.vis[1]} : n'apparaît plus sur le site`); clean(); route(); });
      if (b.dataset.del !== undefined) await busy(b, async () => { if (await deleteItem(col, orig)) { clean(); location.hash = "#/" + col; } });
    };
    const db = v.querySelector("[data-discard]");
    if (db) db.onclick = () => busy(db, async () => { if (!(await confirmBox({ title: "Abandonner le brouillon ?", text: "Les modifications non publiées seront perdues. La version en ligne est conservée.", ok: "Abandonner", danger: true }))) return; await Store.discardDraft(col, id); clean(); toast("Brouillon abandonné"); route(); });
    $("#ef").onsubmit = (e) => e.preventDefault();
  }

  // =====================================================================
  //  PAGES ET SECTIONS
  // =====================================================================
  const PAGE_INFO = {
    index: ["Accueil", "Bannière, catégories, créations à la une, formules, réalisations, étapes, FAQ."], creations: ["Nos créations", "Catalogue avec recherche, filtres et tri."], creation: ["Fiche création", "Modèle commun à toutes les fiches produit."],
    realisations: ["Réalisations", "Portfolio filtrable."], realisation: ["Fiche réalisation", "Modèle commun à toutes les réalisations."], personnalisations: ["Personnalisations", "Possibilités réelles de CarPlay."],
    prestations: ["Prestations", "Les formules."], "sur-mesure": ["Sur mesure", "Formulaire de demande."], "comment-ca-marche": ["Comment ça marche", "Étapes de commande."], faq: ["FAQ", "Questions fréquentes."], contact: ["Contact", "Coordonnées et formulaire."], "mentions-legales": ["Mentions légales", "Texte légal."]
  };
  const L = (k, l, o = {}) => ({ k, l, ...o });
  const creaOpts = () => Store.list("creations", { all: true }).map((c) => [c.id, c.nom]);
  const SECT = {
    hero: { l: "Bannière principale", f: [L("surtitre", "Surtitre", { max: 40 }), L("titre", "Titre principal", { req: true, full: true }), L("texte", "Texte court", { type: "textarea", rows: 2 }), L("bouton1", "Bouton principal", { type: "link" }), L("bouton2", "Bouton secondaire", { type: "link" }), L("atouts", "Atouts (coches sous les boutons)", { type: "list", add: "Ajouter un atout" }), L("creation_visuel", "Création affichée dans le visuel", { type: "select", opts: creaOpts, empty: "Première création mise en avant" }), L("image", "Image du visuel (remplace l'aperçu illustratif)", { type: "image" })] },
    entete: { l: "En-tête de page", f: [L("surtitre", "Surtitre"), L("titre", "Titre", { req: true }), L("texte", "Texte d'introduction", { type: "textarea", rows: 2 }), L("image", "Image (facultatif)", { type: "image" })] },
    categories: { l: "Catégories", f: [L("titre", "Titre"), L("texte", "Texte", { type: "textarea", rows: 2 }), L("selection", "Catégories affichées", { type: "multi", opts: catOpts("creation"), help: "Aucune case cochée = toutes les catégories visibles." }), L("bouton", "Lien", { type: "link" })] },
    creations: { l: "Créations", f: [L("titre", "Titre"), L("texte", "Texte", { type: "textarea", rows: 2 }), L("mode", "Créations affichées", { type: "select", empty: false, opts: () => [["en_avant", "Les créations mises en avant"], ["toutes", "Toutes (ordre du catalogue)"], ["selection", "Sélection manuelle ci-dessous"]] }), L("nombre", "Nombre maximum", { type: "number", min: 1 }), L("selection", "Sélection manuelle", { type: "multi", opts: creaOpts }), L("bouton", "Lien", { type: "link" })] },
    prestations: { l: "Formules", f: [L("titre", "Titre"), L("texte", "Texte", { type: "textarea", rows: 2 }), L("bouton", "Lien", { type: "link" })], help: "Les formules se gèrent dans Boutique > Prestations." },
    realisations: { l: "Réalisations", f: [L("titre", "Titre"), L("texte", "Texte", { type: "textarea", rows: 2 }), L("mode", "Réalisations affichées", { type: "select", empty: false, opts: () => [["en_avant", "Mises en avant d'abord"], ["toutes", "Les plus récentes (ordre du portfolio)"], ["selection", "Sélection manuelle"]] }), L("nombre", "Nombre maximum", { type: "number", min: 1 }), L("selection", "Sélection manuelle", { type: "multi", opts: () => Store.list("realisations", { all: true }).map((r) => [r.id, r.titre]) }), L("bouton", "Lien", { type: "link" })], help: "La section est masquée automatiquement tant qu'aucune réalisation n'est publiée." },
    etapes: { l: "Étapes", f: [L("titre", "Titre"), L("texte", "Texte", { type: "textarea", rows: 2 }), L("bouton", "Lien", { type: "link" })], help: "Les étapes se gèrent dans Vitrine > Étapes de commande." },
    faq: { l: "FAQ", f: [L("titre", "Titre"), L("texte", "Texte", { type: "textarea", rows: 2 }), L("mode", "Questions affichées", { type: "select", empty: false, opts: () => [["accueil", "Questions marquées « accueil »"], ["toutes", "Toutes, avec recherche"]] }), L("bouton", "Lien", { type: "link" })], help: "Les questions se gèrent dans Vitrine > FAQ." },
    cta: { l: "Appel à l'action", f: [L("titre", "Titre", { req: true }), L("texte", "Texte", { type: "textarea", rows: 2 }), L("bouton1", "Bouton principal", { type: "link" }), L("bouton2", "Bouton secondaire", { type: "link" })] },
    texte: { l: "Texte et image", f: [L("titre", "Titre"), L("texte", "Texte", { type: "textarea", rows: 5, help: "Ligne vide = nouveau paragraphe." }), L("image", "Image", { type: "image" }), L("image_gauche", "Image à gauche", { type: "toggle" }), L("bouton", "Bouton", { type: "link" })] },
    atouts: { l: "Atouts (tuiles)", f: [L("titre", "Titre"), L("items", "Tuiles", { type: "rows", add: "Ajouter une tuile", sub: [{ k: "icone", l: "Icône", type: "select", opts: () => ICONS }, { k: "titre", l: "Titre" }, { k: "texte", l: "Texte", type: "textarea" }] })] },
    compat: { l: "Tableau des possibilités", f: [L("titre", "Titre"), L("texte", "Texte", { type: "textarea", rows: 2 }), L("note", "Note sous le tableau", { type: "textarea", rows: 2 })], help: "Les lignes se gèrent dans Vitrine > Possibilités CarPlay." },
    catalogue: { l: "Catalogue (grille, recherche, filtres, tri)", f: [L("texte_vide", "Message si aucun résultat")], help: "Les créations se gèrent dans Boutique > Catalogue." },
    portfolio: { l: "Portfolio (grille filtrable)", f: [L("texte_vide", "Message si aucune réalisation")] },
    fiche_creation: { l: "Fiche création", f: [L("bouton_principal", "Texte du bouton principal"), L("bouton_secondaire", "Bouton secondaire", { type: "link" }), L("titre_livrables", "Titre « Ce que vous recevez »"), L("note", "Note de compatibilité", { type: "textarea", rows: 2 }), L("titre_similaires", "Titre des créations similaires")] },
    fiche_realisation: { l: "Fiche réalisation", f: [L("bouton_principal", "Texte du bouton"), L("titre_autres", "Titre « Autres réalisations »")] },
    formulaire: { l: "Formulaire sur mesure", f: [L("titre_aside", "Titre de l'encadré"), L("items_aside", "Points de l'encadré", { type: "list" }), L("bouton", "Texte du bouton d'envoi"), L("message_succes", "Message après envoi", { type: "textarea", rows: 2 })] },
    contact: { l: "Contact", f: [L("titre_formulaire", "Titre du formulaire"), L("bouton", "Texte du bouton"), L("message_succes", "Message après envoi", { type: "textarea", rows: 2 })], help: "Les coordonnées se modifient dans Informations générales." },
    legal: { l: "Texte des mentions légales", f: [], help: "Le texte se modifie dans Informations générales > Pied de page et mentions." }
  };
  const ADDABLE = ["texte", "atouts", "cta", "creations", "realisations", "categories", "prestations", "etapes", "faq", "compat"];

  function pagesList(v) {
    v.innerHTML = `<div class="vh"><div><h1>Pages et sections</h1><p class="muted">Textes, images, boutons, sections visibles et ordre de chaque page.</p></div></div><div class="pgrid">${Object.entries(PAGE_INFO).map(([k, [n, d]]) => { const dr = Store.draft("contenu", "page:" + k), custom = !!Store.contenu["page:" + k]; return `<a class="pcard" href="#/pages/${k}"><span class="pc-ic">${icon(k === "index" ? "home" : "file")}</span><span><b>${E(n)}</b><small>${E(d)}</small><span class="bs">${dr ? '<span class="b b-draft">Brouillon en attente</span>' : ""}${custom ? '<span class="b b-on">Personnalisée</span>' : '<span class="b">Contenu d\'origine</span>'}</span></span>${icon("right")}</a>`; }).join("")}</div>`;
  }

  function pageEditor(v, key) {
    if (!PAGE_INFO[key]) return pagesList(v);
    const ck = "page:" + key, draft = Store.draft("contenu", ck);
    const doc = clone(draft ? draft.valeur : Store.page(key)), def = Store.defaultPage(key);
    const coreIds = new Set(def.sections.map((s) => s.id));
    F = { model: doc, defs: [], dirty: false, open: new Set() };
    const paint = (keepOpen) => {
      for (const k in ST) delete ST[k];
      F.defs = [];
      const sf = [L("seo.titre", "Titre de l'onglet (référencement)", { full: true }), L("seo.description", "Description (référencement)", { type: "textarea", rows: 2 })];
      const seoHtml = sf.map((f) => { F.defs.push({ f, path: f.k }); return field(f, f.k, getP(F.model, f.k)); }).join("");
      const secs = F.model.sections.map((s, i) => {
        const T = SECT[s.type] || { l: s.type, f: [] }, open = F.open.has(s.id);
        const body = T.f.map((f) => { const p = `sections.${i}.${f.k}`; F.defs.push({ f, path: p }); return field(f, p, s[f.k]); }).join("");
        return `<section class="sec card ${s.visible === false ? "is-off" : ""}" data-sid="${E(s.id)}"><div class="sec-h"><button type="button" class="sec-tg" data-open="${E(s.id)}" aria-expanded="${open}"><span class="sec-n">${i + 1}</span><span><b>${E(T.l)}</b><small>${E(s.titre || (coreIds.has(s.id) ? "Section principale" : "Section ajoutée"))}</small></span>${icon(open ? "up" : "down")}</button>
          <div class="sec-a"><label class="tg sm" title="Afficher la section"><input type="checkbox" data-svis="${i}" ${s.visible !== false ? "checked" : ""}><span class="sw"></span><span class="hm">${s.visible !== false ? "Visible" : "Masquée"}</span></label><button type="button" class="ib" data-smv="${i}" data-d="-1" aria-label="Monter la section" ${i === 0 ? "disabled" : ""}>${icon("up")}</button><button type="button" class="ib" data-smv="${i}" data-d="1" aria-label="Descendre la section" ${i === F.model.sections.length - 1 ? "disabled" : ""}>${icon("down")}</button>${coreIds.has(s.id) ? "" : `<button type="button" class="ib dg" data-sdel="${i}" aria-label="Supprimer la section">${icon("trash")}</button>`}</div></div>
          <div class="sec-b" ${open ? "" : "hidden"}>${T.help ? `<p class="infob">${icon("sparkle")}<span>${E(T.help)}</span></p>` : ""}<div class="fg">${body || '<p class="muted">Aucun réglage pour cette section.</p>'}</div></div></section>`;
      }).join("");
      v.innerHTML = `${dl()}<div class="vh"><div><a class="back" href="#/pages">${icon("left")}Pages</a><h1>${E(PAGE_INFO[key][0])}</h1></div><a class="btn s o" href="${key === "creation" ? "creation.html?id=" + encodeURIComponent((Store.list("creations")[0] || {}).id || "") : key === "realisation" ? "realisation.html?id=" + encodeURIComponent((Store.list("realisations")[0] || {}).id || "") : key + ".html"}${key === "creation" || key === "realisation" ? "&" : "?"}apercu=1" target="_blank" rel="noopener">${icon("ext")}Voir l'aperçu</a></div>
        ${draftBanner(draft, "La page")}
        <form id="ef" class="eform" novalidate><details class="card seo"><summary><b>Référencement</b><small class="muted">Titre et description pour Google et le partage</small></summary><div class="fg">${seoHtml}</div></details>
        <div class="secs">${secs}</div>
        <div class="addsec"><label for="addsec">Ajouter une section</label><div class="row"><select id="addsec" class="nodirty">${ADDABLE.map((t) => `<option value="${t}">${E(SECT[t].l)}</option>`).join("")}</select><button type="button" class="btn s" id="addsec-b">${icon("plus")}Ajouter</button></div></div></form>
        ${actbar(`<button type="button" class="btn o" data-reset>${icon("refresh")}<span class="hm">Contenu d'origine</span></button><span class="sp"></span><button type="button" class="btn o" data-draft>${icon("edit")}Brouillon</button><button type="button" class="btn o" data-preview>${icon("eye")}<span class="hm">Aperçu</span></button><button type="button" class="btn acc" data-publish>${icon("check")}Publier</button>`)}`;
      if (keepOpen) markDirty();
      bindPage();
    };
    const sync = () => { F.model = collect(); };
    function bindPage() {
      $("#ef").onsubmit = (e) => e.preventDefault();
      $("#ef").onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.open) { const id = b.dataset.open, body = b.closest(".sec").querySelector(".sec-b"), on = body.hidden; body.hidden = !on; on ? F.open.add(id) : F.open.delete(id); b.setAttribute("aria-expanded", on); b.querySelector("svg:last-child").outerHTML = icon(on ? "up" : "down"); }
        if (b.dataset.smv) { sync(); const a = F.model.sections, i = +b.dataset.smv, j = i + +b.dataset.d; [a[i], a[j]] = [a[j], a[i]]; paint(true); }
        if (b.dataset.sdel) { const i = +b.dataset.sdel; confirmBox({ title: "Supprimer cette section ?", text: "Elle disparaîtra de la page après publication.", ok: "Supprimer", danger: true }).then((ok) => { if (!ok) return; sync(); F.model.sections.splice(i, 1); paint(true); }); }
        if (b.id === "addsec-b") { sync(); const t = $("#addsec").value, s = { id: t + "-" + Math.random().toString(36).slice(2, 7), type: t, visible: true }; SECT[t].f.forEach((f) => (s[f.k] = f.type === "link" ? { texte: "", lien: "" } : f.type === "list" || f.type === "multi" || f.type === "rows" ? [] : f.type === "toggle" ? false : f.type === "image" ? null : "")); if (t === "creations" || t === "realisations") { s.mode = "en_avant"; s.nombre = 4; } if (t === "faq") s.mode = "accueil"; if (t === "cta") s.titre = "Une question ?"; F.model.sections.push(s); F.open.add(s.id); paint(true); setTimeout(() => $(`[data-sid="${CSS.escape(s.id)}"]`).scrollIntoView({ behavior: "smooth", block: "center" }), 50); }
      };
      $("#ef").onchange = (e) => { const t = e.target; if (t.dataset.svis !== undefined) { const s = t.closest(".sec"); s.classList.toggle("is-off", !t.checked); s.querySelector(".tg .hm").textContent = t.checked ? "Visible" : "Masquée"; F.model.sections[+t.dataset.svis].visible = t.checked; markDirty(); } };
      v.querySelector(".actbar").onclick = async (e) => {
        const b = e.target.closest("button"); if (!b) return;
        const read = () => { const m = collect(); m.sections.forEach((s, i) => (s.visible = q(`[data-svis="${i}"]`).checked)); return m; };
        if (b.dataset.draft !== undefined) await busy(b, async () => { await Store.saveDraft("contenu", ck, read()); clean(); toast("Brouillon enregistré : le site public n'a pas changé"); route(); });
        if (b.dataset.preview !== undefined) { const w = window.open("about:blank", "_blank"); await busy(b, async () => { await Store.saveDraft("contenu", ck, read()); clean(); const href = v.querySelector(".vh a.btn").getAttribute("href"); if (w) w.location = href; route(); }); }
        if (b.dataset.publish !== undefined) await busy(b, async () => { await Store.saveContent(ck, read()); if (Store.draft("contenu", ck)) await Store.discardDraft("contenu", ck); clean(); toast("Page publiée"); route(); });
        if (b.dataset.reset !== undefined) { if (await confirmBox({ title: "Revenir au contenu d'origine ?", text: "Le formulaire est rempli avec le contenu d'origine de la page. Rien n'est enregistré tant que vous ne cliquez pas sur Brouillon ou Publier.", ok: "Charger le contenu d'origine" })) { F.model = clone(def); paint(true); } }
      };
      const db = v.querySelector("[data-discard]");
      if (db) db.onclick = () => busy(db, async () => { if (!(await confirmBox({ title: "Abandonner le brouillon ?", text: "La page publiée est conservée.", ok: "Abandonner", danger: true }))) return; await Store.discardDraft("contenu", ck); F.dirty = false; toast("Brouillon abandonné"); route(); });
    }
    paint(false);
  }

  // =====================================================================
  //  INFORMATIONS GÉNÉRALES
  // =====================================================================
  function settingsEditor(v) {
    const draft = Store.draft("contenu", "parametres");
    const model = { ...Store.settings(), ...(draft ? draft.valeur : {}) };
    F = { model, defs: [], dirty: false };
    for (const k in ST) delete ST[k];
    const G = [
      ["Identité", [L("nom", "Nom de la boutique", { req: true }), L("slogan", "Slogan"), L("accent", "Couleur principale", { type: "color" }), L("logo", "Logo (remplace le logo par défaut)", { type: "image" }), L("favicon", "Favicon (icône d'onglet, image carrée)", { type: "image" })]],
      ["Coordonnées", [L("contact.email", "E-mail", { type: "email" }), L("contact.telephone", "Téléphone", { type: "tel" }), L("contact.whatsapp", "WhatsApp (numéro)", { type: "tel" }), L("contact.horaires", "Horaires"), L("contact.adresse", "Adresse", { type: "textarea", rows: 2 })]],
      ["Réseaux sociaux", [L("reseaux", "Liens", { type: "rows", add: "Ajouter un réseau", sub: [{ k: "nom", l: "Nom", ph: "Instagram" }, { k: "url", l: "Adresse", ph: "https://…" }] })]],
      ["Navigation", [L("menu", "Menu principal", { type: "rows", add: "Ajouter un lien", sub: [{ k: "texte", l: "Texte" }, { k: "lien", l: "Destination", type: "page" }, { k: "visible", l: "Visible", type: "toggle" }] }), L("bouton_entete", "Bouton de l'en-tête", { type: "link" })]],
      ["Bandeau d'annonce", [L("annonce.visible", "Afficher le bandeau en haut du site", { type: "toggle" }), L("annonce.texte", "Texte du bandeau"), L("annonce.lien", "Lien du bandeau", { ph: "creations.html" })]],
      ["Fiches créations", [L("livrables", "« Ce que vous recevez » (commun à toutes les créations)", { type: "list" })]],
      ["Pied de page et mentions", [L("pied_texte", "Texte du pied de page", { type: "textarea", rows: 2 }), L("avertissement", "Avertissement marques", { type: "textarea", rows: 2 }), L("mention_visuels", "Mention sur les visuels illustratifs", { type: "textarea", rows: 2 }), L("mentions", "Mentions légales (page dédiée)", { type: "textarea", rows: 10 })]]
    ];
    v.innerHTML = `${dl()}<div class="vh"><div><h1>Informations générales</h1><p class="muted">Nom, logo, coordonnées, menu, pied de page et mentions légales.</p></div><a class="btn s o" href="index.html?apercu=1" target="_blank" rel="noopener">${icon("ext")}Voir l'aperçu</a></div>${draftBanner(draft, "La version")}
      <form id="ef" class="eform" novalidate>${G.map(([g, fs]) => `<section class="card"><h2>${E(g)}</h2><div class="fg">${fs.map((f) => { F.defs.push({ f, path: f.k }); return field(f, f.k, getP(model, f.k)); }).join("")}</div></section>`).join("")}</form>
      ${actbar(`<span class="sp"></span><button type="button" class="btn o" data-draft>${icon("edit")}Brouillon</button><button type="button" class="btn o" data-preview>${icon("eye")}<span class="hm">Aperçu</span></button><button type="button" class="btn acc" data-publish>${icon("check")}Publier</button>`)}`;
    $("#ef").onsubmit = (e) => e.preventDefault();
    const read = () => { const m = collect(); if (m.accent && !/^#[0-9a-f]{6}$/i.test(m.accent)) m.accent = "#2F5BFF"; m.reseaux = (m.reseaux || []).filter((r) => r.nom || r.url); const bad = m.reseaux.find((r) => r.url && !/^https?:\/\//i.test(r.url)); if (bad) { toast(`L'adresse du réseau « ${bad.nom} » doit commencer par https://`, "err"); return null; } if (!String(m.nom || "").trim()) { toast("Le nom de la boutique est obligatoire.", "err"); return null; } return m; };
    v.querySelector(".actbar").onclick = async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.draft !== undefined) await busy(b, async () => { const m = read(); if (!m) return; await Store.saveDraft("contenu", "parametres", m); clean(); toast("Brouillon enregistré"); route(); });
      if (b.dataset.preview !== undefined) { const w = window.open("about:blank", "_blank"); await busy(b, async () => { const m = read(); if (!m) { if (w) w.close(); return; } await Store.saveDraft("contenu", "parametres", m); clean(); if (w) w.location = "index.html?apercu=1"; route(); }); }
      if (b.dataset.publish !== undefined) await busy(b, async () => { const m = read(); if (!m) return; await Store.saveContent("parametres", m); if (Store.draft("contenu", "parametres")) await Store.discardDraft("contenu", "parametres"); clean(); toast("Informations publiées : le site est à jour"); route(); });
    };
    const db = v.querySelector("[data-discard]");
    if (db) db.onclick = () => busy(db, async () => { if (!(await confirmBox({ title: "Abandonner le brouillon ?", ok: "Abandonner", danger: true }))) return; await Store.discardDraft("contenu", "parametres"); F.dirty = false; route(); });
  }

  // =====================================================================
  //  TABLEAU DE BORD
  // =====================================================================
  function dashboard(v) {
    const D = Store.data, R = D.realisations || [], C = D.creations || [], Q = D.demandes || [];
    const n = (s) => Q.filter((r) => r.statut === s).length, todo = n("nouvelle") + n("en_cours") + n("attente_client");
    const unpub = [...C.filter((x) => !x.actif).map((x) => ["creations", x.id, x.nom, "Création hors ligne"]), ...R.filter((x) => x.statut !== "publie").map((x) => ["realisations", x.id, x.titre, "Réalisation en brouillon"])];
    const drafts = Store.brouillons.map((d) => d.entite === "contenu" ? [d.entite_id === "parametres" ? "#/parametres" : "#/pages/" + d.entite_id.replace("page:", ""), d.entite_id === "parametres" ? "Informations générales" : "Page « " + (PAGE_INFO[d.entite_id.replace("page:", "")] || [d.entite_id])[0] + " »", d.maj_le] : ["#/" + d.entite + "/" + encodeURIComponent(d.entite_id), ((COL[d.entite] && Store.get(d.entite, d.entite_id) && COL[d.entite].title(Store.get(d.entite, d.entite_id))) || d.entite_id) + " (" + ((COL[d.entite] || {}).one || d.entite) + ")", d.maj_le]);
    const kpi = (l, x, h, sub = "", ic = "sparkle") => `<a class="kpi" href="${h}"><span class="kpi-ic">${icon(ic)}</span><b>${x}</b><span>${E(l)}</span>${sub ? `<small>${E(sub)}</small>` : ""}</a>`;
    const max = Math.max(1, ...Object.keys(STAT).map(n));
    v.innerHTML = `<div class="vh"><div><h1>Tableau de bord</h1><p class="muted">${new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p></div><a class="btn" href="#/creations/nouveau">${icon("plus")}Nouvelle création</a></div>
      ${Store.mode === "local" ? `<div class="infob warn">${icon("shield")}<span><b>Mode démonstration</b> : données enregistrées dans ce navigateur uniquement, aucune sécurité. Pour gérer le vrai site, branchez Supabase (SUPABASE.md).</span></div>` : ""}
      <div class="kpis">${kpi("Demandes à traiter", todo, "#/demandes", `${n("nouvelle")} nouvelle(s)`, "inbox")}${kpi("Créations en ligne", C.filter((x) => x.actif).length, "#/creations", `${C.length} au total`, "grid")}${kpi("Réalisations publiées", R.filter((x) => x.statut === "publie").length, "#/realisations", `${R.filter((x) => x.statut !== "publie").length} brouillon(s)`, "image")}${kpi("Brouillons en attente", drafts.length + unpub.length, "#/", `${drafts.length} modification(s) non publiée(s)`, "edit")}${kpi("Demandes reçues", Q.length, "#/demandes", "", "message")}${kpi("Images", (D.medias || []).length, "#/medias", "dans la médiathèque", "layers")}</div>
      <div class="dgrid"><section class="card"><div class="ch"><h2>Demandes à traiter</h2><a class="link" href="#/demandes">Toutes${icon("arrow")}</a></div>${Q.filter((r) => ["nouvelle", "en_cours", "attente_client"].includes(r.statut)).slice(0, 6).map((r) => `<a class="mini-row" href="#/demandes/${r.id}"><span><b>${E([r.prenom, r.nom].filter(Boolean).join(" ") || "Sans nom")}</b><small>${r.type === "contact" ? "Contact" : "Sur mesure"} · ${fmtDate(r.cree_le)}</small></span><span class="b ${STAT_CLS[r.statut]}">${STAT[r.statut]}</span></a>`).join("") || '<p class="muted">Aucune demande en attente.</p>'}</section>
      <section class="card"><div class="ch"><h2>Demandes par statut</h2></div><div class="bars">${Object.entries(STAT).map(([k, l]) => `<a href="#/demandes" data-st="${k}" class="bar-r"><span>${l}</span><i><em class="${STAT_CLS[k]}" style="width:${(n(k) / max) * 100}%"></em></i><b>${n(k)}</b></a>`).join("")}</div></section>
      <section class="card"><div class="ch"><h2>Brouillons et éléments non publiés</h2></div>${[...drafts.map(([h, l, d]) => `<a class="mini-row" href="${h}"><span><b>${E(l)}</b><small>Modifications non publiées · ${fmtDate(d, true)}</small></span><span class="b b-draft">Brouillon</span></a>`), ...unpub.slice(0, 8).map(([c, id, l, s]) => `<a class="mini-row" href="#/${c}/${encodeURIComponent(id)}"><span><b>${E(l)}</b><small>${s}</small></span><span class="b b-off">Non publié</span></a>`)].join("") || '<p class="muted">Tout est publié.</p>'}</section>
      <section class="card"><div class="ch"><h2>Accès rapides</h2></div><div class="quick">${[["#/pages/index", "Modifier l'accueil", "home"], ["#/realisations/nouveau", "Ajouter une réalisation", "image"], ["#/prestations", "Gérer les formules", "gift"], ["#/faq", "Gérer la FAQ", "message"], ["#/medias", "Médiathèque", "layers"], ["#/parametres", "Coordonnées et menu", "settings"]].map(([h, l, i]) => `<a href="${h}">${icon(i)}<span>${l}</span></a>`).join("")}</div></section></div>`;
    $$(".bar-r", v).forEach((a) => (a.onclick = () => { requestsList.st.s = a.dataset.st; }));
  }

  // =====================================================================
  //  DEMANDES CLIENTS
  // =====================================================================
  const LABELS = { vehicule_marque: "Marque du véhicule", vehicule_modele: "Modèle", vehicule_annee: "Année", carplay_type: "Type de CarPlay", iphone_modele: "iPhone", ios_version: "Version d'iOS", formule: "Formule", creation: "Création", style: "Style", couleurs: "Couleurs", souhaits: "Personnalisations souhaitées", description: "Projet", budget: "Budget indicatif (€)", delai: "Délai souhaité", infos: "Informations supplémentaires", objet: "Objet", message: "Message", consentement: "Consentement", vehicule: "Véhicule", annee: "Année", carplay: "Configuration CarPlay", perso: "Personnalisations" };
  const valueTxt = (k, x) => { if (Array.isArray(x)) return x.join(", "); if (k === "formule") return (Store.get("prestations", x) || {}).nom || x; if (k === "creation") return (Store.get("creations", x) || {}).nom || x; if (k === "style") return (Store.get("categories", x) || {}).nom || x; return x; };
  function requestsList(v) {
    const st = requestsList.st;
    v.innerHTML = `<div class="vh"><div><h1>Demandes clients</h1><p class="muted">${(Store.data.demandes || []).length} demande(s) enregistrée(s)${Store.mode === "local" ? " dans ce navigateur" : ""}</p></div><button class="btn s o" id="rr">${icon("refresh")}Actualiser</button></div>
      <div class="chips" id="rch" role="group" aria-label="Filtrer par statut"></div>
      <div class="lbar"><div class="search">${icon("search")}<input type="search" id="rq" placeholder="Nom, e-mail, véhicule…" value="${E(st.q)}" aria-label="Rechercher une demande"></div><select id="rt" aria-label="Type"><option value="">Tous les types</option><option value="sur-mesure" ${st.t === "sur-mesure" ? "selected" : ""}>Sur mesure</option><option value="contact" ${st.t === "contact" ? "selected" : ""}>Contact</option></select></div><div id="rl" class="list"></div>`;
    const paint = () => {
      if (!$("#rl")) return;
      const Q = Store.data.demandes || [], n = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      $("#rch").innerHTML = [["", "Toutes", Q.length], ...Object.entries(STAT).map(([k, l]) => [k, l, Q.filter((r) => r.statut === k).length])].map(([k, l, c]) => `<button class="chip" data-s="${k}" aria-pressed="${st.s === k}">${E(l)} <small>${c}</small></button>`).join("");
      const L = Q.filter((r) => (!st.s || r.statut === st.s) && (!st.t || r.type === st.t) && (!st.q || n(JSON.stringify(r)).includes(n(st.q))));
      $("#rl").innerHTML = L.length ? L.map((r) => `<a class="ar req ${r.statut === "nouvelle" ? "is-new" : ""}" href="#/demandes/${r.id}"><span class="th0">${icon(r.type === "contact" ? "mail" : "wand")}</span><span class="ar-t"><b>${E([r.prenom, r.nom].filter(Boolean).join(" ") || "Sans nom")}</b><small>${E(r.email)} · ${r.type === "contact" ? "Contact" : "Sur mesure"} · ${fmtDate(r.cree_le, true)}</small><small class="ell">${E(r.donnees.description || r.donnees.message || [r.donnees.vehicule_marque, r.donnees.vehicule_modele].filter(Boolean).join(" ") || "")}</small></span><span class="b ${STAT_CLS[r.statut]}">${STAT[r.statut] || r.statut}</span>${r.fichiers && r.fichiers.length ? `<span class="b">${icon("image")}${r.fichiers.length}</span>` : ""}</a>`).join("") : `<div class="emptyb">${icon("inbox")}<p>${Q.length ? "Aucune demande ne correspond." : "Aucune demande pour l'instant. Elles apparaîtront ici dès qu'un visiteur enverra un formulaire."}</p></div>`;
    };
    $("#rch").onclick = (e) => { const b = e.target.closest(".chip"); if (b) { st.s = b.dataset.s; paint(); } };
    $("#rq").oninput = (e) => { st.q = e.target.value; paint(); };
    $("#rt").onchange = (e) => { st.t = e.target.value; paint(); };
    $("#rr").onclick = (e) => busy(e.currentTarget, async () => { await Store.refresh("demandes"); updateReqCount(); paint(); toast("Demandes actualisées"); });
    paint();
  }
  requestsList.st = { q: "", s: "", t: "" };

  async function requestView(v, id) {
    const r = (Store.data.demandes || []).find((x) => x.id === id);
    if (!r) { v.innerHTML = `<div class="emptyb">${icon("inbox")}<p>Demande introuvable.</p><a class="btn s" href="#/demandes">Retour</a></div>`; return; }
    const Q = Store.data.demandes, i = Q.indexOf(r), prev = Q[i - 1], next = Q[i + 1];
    const entries = Object.entries(r.donnees || {}).filter(([k, x]) => k !== "consentement" && x !== "" && x != null);
    v.innerHTML = `<div class="vh"><div><a class="back" href="#/demandes">${icon("left")}Demandes</a><h1>${E([r.prenom, r.nom].filter(Boolean).join(" ") || "Sans nom")}</h1><p class="muted">${r.type === "contact" ? "Message de contact" : "Demande sur mesure"} · reçue le ${fmtDate(r.cree_le, true)}</p></div><div class="row">${prev ? `<a class="ib" href="#/demandes/${prev.id}" aria-label="Demande précédente">${icon("left")}</a>` : ""}${next ? `<a class="ib" href="#/demandes/${next.id}" aria-label="Demande suivante">${icon("right")}</a>` : ""}</div></div>
      <div class="dgrid r2"><div><section class="card"><h2>Détails</h2><dl class="dl">${entries.map(([k, x]) => `<div><dt>${E(LABELS[k] || k)}</dt><dd>${E(valueTxt(k, x)).replace(/\n/g, "<br>")}</dd></div>`).join("") || '<p class="muted">Aucun détail.</p>'}</dl></section>
        <section class="card"><h2>Fichiers transmis</h2><div class="files" id="files">${(r.fichiers || []).length ? r.fichiers.map((f, k) => `<div class="file" data-k="${k}">${f.chemin ? '<span class="sk"></span>' : `<span class="th0">${icon("file")}</span>`}<small>${E(f.nom)}${f.chemin ? "" : " (non transmis, ancienne version)"}</small></div>`).join("") : '<p class="muted">Aucun fichier.</p>'}</div></section></div>
        <div><section class="card"><h2>Contact</h2><div class="contact-cards">${r.email ? `<a class="cc" href="mailto:${E(r.email)}?subject=${encodeURIComponent("Votre demande " + (Store.settings().nom || "Dashmade"))}"><span class="ic">${icon("mail")}</span><span><small>E-mail</small><b>${E(r.email)}</b></span></a>` : ""}${r.telephone ? `<a class="cc" href="tel:${E(r.telephone.replace(/[^+\d]/g, ""))}"><span class="ic">${icon("phone")}</span><span><small>Téléphone</small><b>${E(r.telephone)}</b></span></a>` : ""}</div></section>
        <section class="card"><h2>Suivi</h2><div class="fg"><div class="fld full"><label class="fl" for="rs">Statut</label><select id="rs">${Object.entries(STAT).map(([a, b]) => `<option value="${a}" ${a === r.statut ? "selected" : ""}>${b}</option>`).join("")}</select></div><div class="fld full"><label class="fl" for="rn">Note interne (jamais visible par le client)</label><textarea id="rn" rows="5">${E(r.note_interne || "")}</textarea></div><div class="row full"><button class="btn s" id="rns">${icon("check")}Enregistrer la note</button><span class="muted small" id="rnm"></span></div></div></section>
        <section class="card danger-z"><h2>Supprimer</h2><p class="muted small">La demande et ses fichiers seront supprimés définitivement.</p><button class="btn s o dg" id="rdel">${icon("trash")}Supprimer la demande</button></section></div></div>`;
    $("#rs").onchange = async (e) => { const s = e.target.value; try { const saved = await Store.save("demandes", { ...r, statut: s }); Object.assign(r, saved); updateReqCount(); toast("Statut : " + STAT[s]); } catch (err) { fail(err); e.target.value = r.statut; } };
    $("#rn").oninput = () => ($("#rnm").textContent = "Note modifiée, non enregistrée");
    $("#rns").onclick = (e) => busy(e.currentTarget, async () => { const saved = await Store.save("demandes", { ...r, note_interne: $("#rn").value }); Object.assign(r, saved); $("#rnm").textContent = "Note enregistrée"; toast("Note enregistrée"); });
    $("#rdel").onclick = (e) => busy(e.currentTarget, async () => { if (!(await confirmBox({ title: "Supprimer cette demande ?", text: `La demande de ${r.prenom || "ce client"} et ses ${(r.fichiers || []).length} fichier(s) seront supprimés définitivement.`, ok: "Supprimer", danger: true }))) return; await Store.deleteRequest(r); updateReqCount(); toast("Demande supprimée"); location.hash = "#/demandes"; });
    for (const [k, f] of (r.fichiers || []).entries()) {
      if (!f.chemin) continue;
      const url = await Store.fileUrl(f), el = $(`#files [data-k="${k}"]`);
      if (el) el.innerHTML = url ? `<a href="${E(url)}" target="_blank" rel="noopener"><img src="${E(url)}" alt="${E(f.nom)}"></a><small>${E(f.nom)}</small>` : `<span class="th0">${icon("file")}</span><small>${E(f.nom)} (indisponible)</small>`;
    }
  }

  // =====================================================================
  //  MÉDIATHÈQUE
  // =====================================================================
  const fmtSize = (b) => (b ? (b > 1048576 ? (b / 1048576).toFixed(1) + " Mo" : Math.round(b / 1024) + " Ko") : "");
  function mediaLibrary(v) {
    const st = mediaLibrary.st;
    v.innerHTML = `<div class="vh"><div><h1>Médiathèque</h1><p class="muted">Images optimisées pour le web (WebP, 2000 px max).${Store.mode === "supabase" ? " Stockées dans Supabase Storage." : " Mode démonstration : stockées dans ce navigateur (IndexedDB)."}</p></div><label class="btn">${icon("upload")}Importer<input type="file" id="mup" accept="image/jpeg,image/png,image/webp,image/gif" multiple class="sr"></label></div>
      <div class="lbar"><div class="search">${icon("search")}<input type="search" id="mq" placeholder="Rechercher par nom ou texte alternatif" value="${E(st.q)}" aria-label="Rechercher une image"></div><select id="mf" aria-label="Filtrer"><option value="">Toutes les images</option><option value="used" ${st.f === "used" ? "selected" : ""}>Utilisées</option><option value="unused" ${st.f === "unused" ? "selected" : ""}>Non utilisées</option></select></div>
      <div class="mgrid" id="mg"></div>`;
    const paint = () => {
      if (!$("#mg")) return;
      const n = (t) => String(t || "").toLowerCase();
      const M = (Store.data.medias || []).filter((m) => (!st.q || n(m.nom + " " + m.alt).includes(n(st.q))) && (!st.f || (st.f === "used") === Store.mediaUsages(m).length > 0));
      $("#mg").innerHTML = M.length ? M.map((m) => { const u = Store.mediaUsages(m).length; return `<button class="mi" data-m="${m.id}"><span class="mimg"><img src="${E(Store.url(m.url))}" alt="${E(m.alt)}" loading="lazy"></span><span class="mt"><b>${E(m.nom)}</b><small>${m.largeur ? m.largeur + "×" + m.hauteur + " · " : ""}${fmtSize(m.taille)}</small><span class="b ${u ? "b-on" : ""}">${u ? `Utilisée ${u}×` : "Non utilisée"}</span></span></button>`; }).join("") : `<div class="emptyb">${icon("layers")}<p>${(Store.data.medias || []).length ? "Aucune image ne correspond." : "Aucune image. Importez vos visuels pour les réutiliser partout."}</p></div>`;
    };
    $("#mq").oninput = (e) => { st.q = e.target.value; paint(); };
    $("#mf").onchange = (e) => { st.f = e.target.value; paint(); };
    $("#mup").onchange = async (e) => { const files = [...e.target.files]; e.target.value = ""; for (const [i, f] of files.entries()) { try { toast(`Envoi ${i + 1}/${files.length} : ${f.name}`, "info"); await Store.uploadMedia(f, ""); } catch (err) { fail(err); } } paint(); if (files.length) toast("Import terminé"); };
    $("#mg").onclick = (e) => { const b = e.target.closest("[data-m]"); if (b) mediaDetail((Store.data.medias || []).find((m) => m.id === b.dataset.m), paint); };
    paint();
  }
  mediaLibrary.st = { q: "", f: "" };

  function mediaDetail(m, repaint) {
    const uses = Store.mediaUsages(m);
    const d = document.createElement("dialog"); d.className = "md";
    d.innerHTML = `<div class="md-in"><button class="ib md-x" data-x aria-label="Fermer">${icon("x")}</button><div class="md-img"><img src="${E(Store.url(m.url))}" alt="${E(m.alt)}"></div><div class="md-side"><h3>${E(m.nom)}</h3><p class="muted small">${m.largeur ? m.largeur + " × " + m.hauteur + " px · " : ""}${fmtSize(m.taille)} · ${E(m.type_mime)} · ${fmtDate(m.cree_le)}</p>
      <label class="f"><span>Texte alternatif par défaut</span><textarea id="malt" rows="2" placeholder="Décrivez l'image pour l'accessibilité">${E(m.alt)}</textarea></label><button class="btn s" data-alt>${icon("check")}Enregistrer</button>
      <div><b class="small">Utilisations (${uses.length})</b>${uses.length ? `<ul class="uses">${uses.map((u) => `<li>${E(u.label)}</li>`).join("")}</ul>` : '<p class="muted small">Cette image n\'est utilisée nulle part.</p>'}</div>
      ${Store.mode === "supabase" ? `<button class="btn s o" data-copy>${icon("copy")}Copier l'adresse</button>` : ""}
      <label class="btn s o">${icon("refresh")}Remplacer partout<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" data-rep class="sr"></label>
      <button class="btn s o dg" data-del>${icon("trash")}Supprimer</button></div></div>`;
    document.body.append(d); d.showModal();
    d.addEventListener("close", () => d.remove());
    d.onclick = async (e) => {
      if (e.target === d || e.target.closest("[data-x]")) return d.close();
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.alt !== undefined) await busy(b, async () => { const s = await Store.save("medias", { ...m, alt: $("#malt", d).value }); Object.assign(m, s); toast("Texte alternatif enregistré"); repaint(); });
      if (b.dataset.copy !== undefined) { try { await navigator.clipboard.writeText(m.url); toast("Adresse copiée"); } catch (x) { toast(m.url, "info"); } }
      if (b.dataset.del !== undefined) await busy(b, async () => {
        const ok = await confirmBox(uses.length ? { title: "Image utilisée : supprimer quand même ?", text: `Cette image est utilisée à ${uses.length} endroit(s). Ces emplacements n'afficheront plus d'image (ou afficheront l'aperçu illustratif).`, html: `<ul>${uses.map((u) => `<li>${E(u.label)}</li>`).join("")}</ul>`, ok: "Supprimer définitivement", danger: true } : { title: "Supprimer cette image ?", text: "Elle n'est utilisée nulle part. Le fichier sera supprimé définitivement.", ok: "Supprimer", danger: true });
        if (!ok) return; await Store.deleteMedia(m); toast("Image supprimée"); d.close(); repaint();
      });
    };
    d.onchange = async (e) => {
      if (!e.target.dataset || e.target.dataset.rep === undefined) return;
      const file = e.target.files[0]; e.target.value = ""; if (!file) return;
      if (!(await confirmBox({ title: "Remplacer partout ?", text: `La nouvelle image remplacera celle-ci à ${uses.length} endroit(s), directement dans les contenus publiés et les brouillons. L'ancienne image reste dans la médiathèque.`, ok: "Remplacer" }))) return;
      try { const ref = await Store.uploadMedia(file, m.alt); const n = await replaceEverywhere(m, ref); toast(`Image remplacée à ${n} endroit(s)`); d.close(); repaint(); } catch (err) { fail(err); }
    };
  }
  async function replaceEverywhere(m, ref) {
    const swap = (val) => { const s = JSON.stringify(val), keys = [[m.url, ref.url], [m.chemin, ref.chemin]].filter((x) => x[0]); let out = s; for (const [a, b] of keys) out = out.split(JSON.stringify(a).slice(1, -1)).join(JSON.stringify(b).slice(1, -1)); return out === s ? null : JSON.parse(out); };
    let n = 0;
    for (const col of Store.PUBLIC_COLS) for (const it of Store.list(col, { all: true })) { const x = swap(it); if (x) { await Store.save(col, x); n++; } }
    for (const k of Object.keys(Store.contenu)) { const x = swap(Store.contenu[k]); if (x) { await Store.saveContent(k, x); n++; } }
    for (const d of Store.brouillons) { const x = swap(d.valeur); if (x) { await Store.saveDraft(d.entite, d.entite_id, x); n++; } }
    return n;
  }

  // Sélecteur de médias (réutilisation)
  function pickMedia(multiple) {
    return new Promise((res) => {
      const d = document.createElement("dialog"); d.className = "md pick"; let sel = [];
      const grid = () => { const M = Store.data.medias || []; return M.length ? M.map((m) => `<button type="button" class="mi ${sel.includes(m.id) ? "on" : ""}" data-m="${m.id}" aria-pressed="${sel.includes(m.id)}"><span class="mimg"><img src="${E(Store.url(m.url))}" alt="${E(m.alt)}" loading="lazy"></span><span class="mt"><b>${E(m.nom)}</b></span></button>`).join("") : `<div class="emptyb">${icon("layers")}<p>Médiathèque vide : importez une image.</p></div>`; };
      d.innerHTML = `<div class="pick-in"><div class="vh"><h2>Choisir ${multiple ? "des images" : "une image"}</h2><button class="ib" data-x aria-label="Fermer">${icon("x")}</button></div><div class="row"><label class="btn s o">${icon("upload")}Importer<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple class="sr" data-pup></label></div><div class="mgrid sm" id="pg">${grid()}</div><div class="row-end"><button class="btn o" data-x>Annuler</button><button class="btn acc" data-ok disabled>Utiliser</button></div></div>`;
      document.body.append(d); d.showModal();
      const done = (v) => { d.close(); d.remove(); res(v); };
      d.onclick = (e) => {
        if (e.target === d || e.target.closest("[data-x]")) return done(null);
        const b = e.target.closest("[data-m]");
        if (b) { const id = b.dataset.m; sel = multiple ? (sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]) : [id]; $("#pg", d).innerHTML = grid(); $("[data-ok]", d).disabled = !sel.length; }
        if (e.target.closest("[data-ok]")) done(sel.map((id) => { const m = Store.data.medias.find((x) => x.id === id); return { url: m.url, chemin: m.chemin, alt: m.alt }; }));
      };
      d.onchange = async (e) => { if (e.target.dataset.pup === undefined) return; for (const f of [...e.target.files]) { try { const r = await Store.uploadMedia(f, ""); const m = Store.data.medias.find((x) => x.url === r.url); if (m) sel = multiple ? [...sel, m.id] : [m.id]; } catch (err) { fail(err); } } e.target.value = ""; $("#pg", d).innerHTML = grid(); $("[data-ok]", d).disabled = !sel.length; };
      d.addEventListener("cancel", (e) => { e.preventDefault(); done(null); });
    });
  }

  // =====================================================================
  //  DONNÉES ET SAUVEGARDE
  // =====================================================================
  async function dataView(v) {
    const sb = Store.mode === "supabase", ses = await Store.session().catch(() => null);
    const host = sb ? (window.DASHMADE_CONFIG.supabaseUrl || "").replace(/^https?:\/\//, "") : "";
    v.innerHTML = `<div class="vh"><div><h1>Données et sauvegarde</h1></div></div>
      <section class="card"><h2>Connexion</h2><dl class="dl"><div><dt>Mode</dt><dd>${sb ? "Supabase (base de données en ligne)" : "Démonstration locale (ce navigateur uniquement)"}</dd></div>${sb ? `<div><dt>Projet</dt><dd>${E(host)}</dd></div><div><dt>Connecté en tant que</dt><dd>${E(ses && ses.user ? ses.user.email : "—")}</dd></div>` : ""}<div><dt>Contenu</dt><dd>${[["categories", "catégorie(s)"], ["creations", "création(s)"], ["realisations", "réalisation(s)"], ["prestations", "formule(s)"], ["faq", "question(s)"], ["etapes", "étape(s)"], ["compatibilites", "possibilité(s)"]].map(([c, l]) => `${(Store.data[c] || []).length} ${l}`).join(" · ")}</dd></div></dl>
        ${!sb ? `<p class="infob">${icon("shield")}<span>Pour passer en ligne : créez le projet Supabase, exécutez le SQL fourni, renseignez js/config.js, puis importez ici la sauvegarde exportée depuis ce mode démonstration (voir SUPABASE.md).</span></p>` : ""}${Store.migrated ? `<p class="infob">${icon("check")}<span>Les données de l'ancienne version ont été converties. Les données d'origine (clés dm:*) sont conservées intactes dans ce navigateur.</span></p>` : ""}</section>
      <section class="card"><h2>Exporter une sauvegarde</h2><p class="muted">Fichier JSON contenant le catalogue, les catégories, les réalisations, la FAQ, les pages et les paramètres${sb ? "" : ", images comprises"}. Les demandes clients ne sont pas incluses.</p><button class="btn" id="exp">${icon("download")}Télécharger la sauvegarde</button></section>
      <section class="card"><h2>Importer une sauvegarde</h2><p class="muted">Ajoute ou met à jour les éléments du fichier. <b>Rien n'est supprimé.</b> Utile pour transférer le contenu du mode démonstration vers Supabase.</p><label class="btn o">${icon("upload")}Choisir un fichier .json<input type="file" id="imp" accept="application/json,.json" class="sr"></label><p class="small muted" id="impm" aria-live="polite"></p></section>
      <section class="card"><h2>Contenu de départ</h2><p class="muted">Ajoute les catégories, créations, formules, FAQ, étapes et possibilités d'origine qui manquent. Les éléments existants ne sont jamais modifiés.</p><button class="btn o" id="seed">${icon("sparkle")}Installer le contenu de départ manquant</button></section>`;
    $("#exp").onclick = (e) => busy(e.currentTarget, async () => { const data = await Store.exportAll(); const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `dashmade-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); toast("Sauvegarde téléchargée"); });
    $("#imp").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; let json; try { json = JSON.parse(await f.text()); } catch (x) { return toast("Fichier illisible.", "err"); } if (!(await confirmBox({ title: "Importer cette sauvegarde ?", text: `Exportée le ${fmtDate(json.exporte_le, true)}. Les éléments seront ajoutés ou mis à jour ; rien ne sera supprimé.`, ok: "Importer" }))) return; try { const say = (m) => { const el = $("#impm"); if (el) el.textContent = m; }; await Store.importAll(json, say); say("Import terminé."); toast("Import terminé"); } catch (err) { fail(err); } };
    $("#seed").onclick = (e) => busy(e.currentTarget, async () => { await Store.installSeed(); toast("Contenu de départ installé"); });
  }

  // =====================================================================
  //  DÉMARRAGE (en dernier : toutes les déclarations ci-dessus sont prêtes)
  // =====================================================================
  const recovery = /type=recovery/.test(location.hash); // lien « mot de passe oublié » reçu par e-mail
  try { await Store.init({ admin: true, skipData: true }); } catch (e) { A.innerHTML = `<div class="login"><h1>Administration</h1><p class="status ko">${E(e.message)}</p></div>`; return; }
  if (Store.be.onAuth) Store.be.onAuth((ev) => { if (ev === "PASSWORD_RECOVERY") newPasswordScreen(); });
  if (recovery && Store.mode === "supabase" && (await Store.session().catch(() => null))) newPasswordScreen();
  else if (Store.admin) await boot(); else loginScreen();

})();
