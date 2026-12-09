/*
 * SITE PUBLIC DASHMADE
 * Chaque page est une liste de sections administrables (admin.html > Pages).
 * Le contenu vient de Store (Supabase ou mode démonstration local).
 */
(async function () {
  "use strict";
  const { $, $$, E, P, price, discount, btn, icon, img, carplay, toast, reveal, safeUrl } = UI;
  const page = document.body.dataset.page || "index";
  const qs = new URLSearchParams(location.search);
  const wantApercu = qs.get("apercu") === "1";
  const app = $("#app");
  const cssv = (v) => String(v || "").replace(/[^#a-z0-9(),.%\s-]/gi, "");

  app.innerHTML = `<div class="w skel" aria-busy="true" aria-label="Chargement"><div class="sk" style="height:56px;width:55%"></div><div class="sk" style="height:22px;width:38%"></div><div class="grid g4" style="margin-top:1rem">${'<div class="sk" style="aspect-ratio:4/4.6"></div>'.repeat(4)}</div></div>`;

  try {
    await Store.init({ apercu: wantApercu });
  } catch (e) {
    app.innerHTML = `<div class="w err-page"><div class="empty"><div class="ic">${icon("refresh")}</div><h1 style="font-size:1.6rem">Le site est momentanément indisponible</h1><p>${E(e.message || "Erreur de connexion.")}</p><button class="btn" onclick="location.reload()">Réessayer</button></div></div>`;
    document.documentElement.dataset.pret = "erreur";
    return;
  }

  const S = Store.settings();
  const brand = S.nom || "Dashmade";

  // ---------- Données ----------
  const allCats = Store.list("categories", { all: true });
  const cats = (type) => Store.list("categories").filter((c) => c.type === type);
  const catOf = (id) => allCats.find((c) => c.id === id) || { id: "", nom: "", style: null };
  const styleOf = (it) => catOf(it.categorie_id).style;
  const creations = Store.list("creations");
  const reals = Store.list("realisations");
  const cvars = (st) => (st ? `--c1:${cssv(st.c1)};--c2:${cssv(st.c2)}` : "");
  const visual = (it, opts) => (it.images && it.images[0] && Store.url(it.images[0]) ? img(it.images[0], { alt: it.nom || it.titre }) : carplay(styleOf(it), it.id, opts));

  // ---------- Thème, favicon, SEO ----------
  if (/^#[0-9a-f]{3,8}$/i.test(S.accent || "")) document.documentElement.style.setProperty("--acc", S.accent);
  const fav = document.createElement("link"); fav.rel = "icon"; fav.href = S.favicon && Store.url(S.favicon) ? Store.url(S.favicon) : "assets/favicon.svg"; document.head.append(fav);
  function seo(title, desc) {
    if (title) document.title = title;
    let m = $('meta[name="description"]'); if (!m) { m = document.createElement("meta"); m.name = "description"; document.head.append(m); }
    if (desc) m.content = desc;
    const og = (p, v) => { if (!v) return; let t = $(`meta[property="${p}"]`); if (!t) { t = document.createElement("meta"); t.setAttribute("property", p); document.head.append(t); } t.content = v; };
    og("og:title", title); og("og:description", desc); og("og:site_name", brand);
  }

  // ---------- En-tête ----------
  const menu = (S.menu || []).filter((m) => m.visible !== false && m.texte && safeUrl(m.lien));
  const isCurrent = (l) => { const f = safeUrl(l).split("?")[0].split("#")[0]; return f === page + ".html" || (page === "index" && f === "index.html") || (page === "creation" && f === "creations.html") || (page === "realisation" && f === "realisations.html"); };
  const logo = S.logo && Store.url(S.logo) ? `<img src="${E(Store.url(S.logo))}" alt="">` : '<span class="mark" aria-hidden="true"></span>';
  const annonce = S.annonce && S.annonce.visible && S.annonce.texte ? `<div class="annonce">${safeUrl(S.annonce.lien) ? `<a href="${E(safeUrl(S.annonce.lien))}">${E(S.annonce.texte)}</a>` : E(S.annonce.texte)}</div>` : "";
  const hdr = $("#hdr");
  hdr.insertAdjacentHTML("beforebegin", annonce);
  hdr.innerHTML = `<div class="w"><a class="brand" href="index.html" aria-label="${E(brand)} – accueil">${logo}<span>${E(brand)}</span></a>
    <nav class="main" aria-label="Navigation principale">${menu.map((m) => `<a href="${E(safeUrl(m.lien))}"${isCurrent(m.lien) ? ' aria-current="page"' : ""}>${E(m.texte)}</a>`).join("")}</nav>
    ${btn(S.bouton_entete, "btn s hdr-cta")}
    <button class="burger" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="sheet">${icon("menu")}</button></div>`;
  document.body.insertAdjacentHTML("beforeend", `<div class="sheet" id="sheet" aria-hidden="true"><div class="scrim" data-close></div><div class="panel" role="dialog" aria-modal="true" aria-label="Menu"><div class="ph-top"><a class="brand" href="index.html">${logo}<span>${E(brand)}</span></a><button class="icon-btn" data-close aria-label="Fermer le menu">${icon("x")}</button></div><nav aria-label="Navigation mobile">${menu.map((m) => `<a href="${E(safeUrl(m.lien))}"${isCurrent(m.lien) ? ' aria-current="page"' : ""}>${E(m.texte)}${icon("right")}</a>`).join("")}</nav>${btn(S.bouton_entete, "btn lg")}</div></div>`);
  const sheet = $("#sheet"), burger = $(".burger");
  const setSheet = (on) => { sheet.classList.toggle("on", on); sheet.setAttribute("aria-hidden", !on); burger.setAttribute("aria-expanded", on); document.body.style.overflow = on ? "hidden" : ""; if (on) $("[data-close].icon-btn", sheet).focus(); };
  burger.onclick = () => setSheet(true);
  sheet.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) setSheet(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && sheet.classList.contains("on")) { setSheet(false); burger.focus(); } });
  const onScroll = () => hdr.classList.toggle("scrolled", scrollY > 8); addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // ---------- Pied de page ----------
  const C = S.contact || {};
  const year = new Date().getFullYear();
  const socials = (S.reseaux || []).filter((s) => s.nom && /^https?:/i.test(s.url || ""));
  $("#ftr").className = "site";
  $("#ftr").innerHTML = `<div class="w"><div class="fgrid">
    <div><a class="brand" href="index.html">${logo}<span>${E(brand)}</span></a><p>${E(S.pied_texte || S.slogan || "")}</p>${socials.length ? `<div class="socials">${socials.map((s) => `<a href="${E(s.url)}" target="_blank" rel="noopener">${E(s.nom)}</a>`).join("")}</div>` : ""}</div>
    <div><h4>Boutique</h4><ul><li><a href="creations.html">Nos créations</a></li><li><a href="realisations.html">Réalisations</a></li><li><a href="prestations.html">Prestations</a></li><li><a href="sur-mesure.html">Sur mesure</a></li></ul></div>
    <div><h4>Aide</h4><ul><li><a href="comment-ca-marche.html">Comment ça marche</a></li><li><a href="personnalisations.html">Personnalisations</a></li><li><a href="faq.html">FAQ</a></li><li><a href="mentions-legales.html">Mentions légales</a></li></ul></div>
    <div><h4>Contact</h4><ul>${C.email ? `<li><a href="mailto:${E(C.email)}">${E(C.email)}</a></li>` : ""}${C.telephone ? `<li><a href="tel:${E(C.telephone.replace(/[^+\d]/g, ""))}">${E(C.telephone)}</a></li>` : ""}${C.horaires ? `<li class="muted">${E(C.horaires)}</li>` : ""}<li><a href="contact.html">Formulaire de contact</a></li></ul></div>
  </div><div class="fbot"><span>© ${year} ${E(brand)}</span><p>${E(S.avertissement || "")}${S.mention_visuels ? " " + E(S.mention_visuels) : ""}</p></div></div>`;

  // ---------- Composants ----------
  const secHead = (s, extra = "") => (s.titre || s.texte || (s.bouton && s.bouton.texte) ? `<div class="sh rv"><div>${s.titre ? `<h2>${E(s.titre)}</h2>` : ""}${s.texte ? `<p class="lead">${E(s.texte)}</p>` : ""}</div>${btn(s.bouton, "link arrow")}${extra}</div>` : "");
  const wrap = (s, inner, cls = "") => `<section class="s ${cls}" data-sec="${E(s.type)}" id="sec-${E(s.id)}"><div class="w">${inner}</div></section>`;

  function productCard(c, opt = {}) {
    const d = discount(c), cat = catOf(c.categorie_id);
    const badges = [d ? `<span class="badge promo">-${d} %</span>` : "", c.promo ? `<span class="badge promo">${E(c.promo)}</span>` : "", c.en_avant && !opt.noFeat ? `<span class="badge dark">${icon("star")}À la une</span>` : ""].join("");
    return `<a class="pc rv" href="creation.html?id=${encodeURIComponent(c.id)}" style="${cvars(cat.style)}"><div class="media">${visual(c, { label: false })}${badges ? `<div class="badges">${badges}</div>` : ""}</div><div class="body">${cat.nom ? `<span class="cat-l">${E(cat.nom)}</span>` : ""}<h3>${E(c.nom)}</h3>${c.resume ? `<p>${E(c.resume)}</p>` : ""}<div class="foot">${price(c)}<span class="arrow" aria-hidden="true">${icon("arrow")}</span></div></div></a>`;
  }
  function realCard(r) {
    const cat = catOf(r.categorie_id), im = r.images && r.images[0] && Store.url(r.images[0]);
    return `<a class="rc rv" href="realisation.html?id=${encodeURIComponent(r.id)}" style="${cvars(styleOf(r))}">${im ? img(r.images[0], { alt: r.titre }) : `<div class="cp-wrap">${carplay(styleOf(r), r.id, { label: false })}</div>`}${r.images && r.images.length > 1 ? `<span class="badge n">${icon("image")}${r.images.length}</span>` : ""}<div class="cap">${cat.nom ? `<small>${E(cat.nom)}</small>` : ""}<b>${E(r.titre)}</b></div></a>`;
  }
  function planCard(p) {
    const d = discount(p);
    const det = [["Possibilités", p.possibilites], ["Éléments livrés", p.livrables], ["Accompagnement", p.accompagnement], ["Compatibilités", p.compatibilite]].filter((x) => x[1]);
    return `<article class="plan rv ${p.en_avant ? "hl" : ""}">${p.badge || d || p.promo ? `<span class="ribbon badge ${p.en_avant ? "acc" : d || p.promo ? "promo" : "dark"}">${E(p.badge || p.promo || "-" + d + " %")}</span>` : ""}${p.image && Store.url(p.image) ? img(p.image, { cls: "img", alt: p.nom }) : ""}
      <div><h3>${E(p.nom)}</h3>${p.description ? `<p class="plan-d">${E(p.description)}</p>` : ""}</div>
      ${p.prix == null ? `<span class="price xl"><b>Sur devis</b></span>` : price(p, { cls: "xl" })}
      ${p.inclus.length ? `<ul class="checks">${p.inclus.map((x) => `<li>${icon("check")}<span>${E(x)}</span></li>`).join("")}</ul>` : ""}
      ${p.avantages.length ? `<div class="pills">${p.avantages.map((x) => `<span class="pill" style="${p.en_avant ? "background:rgba(255,255,255,.1)" : ""}">${E(x)}</span>`).join("")}</div>` : ""}
      ${det.length ? `<details><summary>Détails de la formule<span class="pm">${icon("plus")}</span></summary><dl>${det.map(([t, v]) => `<div><dt>${t}</dt><dd>${E(v)}</dd></div>`).join("")}</dl></details>` : ""}
      ${p.bouton_texte && safeUrl(p.bouton_lien) ? `<a class="btn" href="${E(safeUrl(p.bouton_lien))}">${E(p.bouton_texte)}</a>` : ""}</article>`;
  }
  const faqList = (items) => `<div class="faq">${items.map((f) => `<details class="rv"><summary>${E(f.question)}<span class="pm">${icon("plus")}</span></summary><div class="ans">${P(f.reponse)}</div></details>`).join("")}</div>`;
  const emptyBox = (txt, ic = "search", extra = "", titre = "") => `<div class="empty"><div class="ic">${icon(ic)}</div>${titre ? `<h1 style="font-size:1.6rem">${E(titre)}</h1>` : ""}<p>${E(txt)}</p>${extra}</div>`;

  // ---------- Sections ----------
  const R = {
    hero(s) {
      const c = Store.get("creations", s.creation_visuel) || creations.find((x) => x.en_avant) || creations[0];
      const st = c ? styleOf(c) : null;
      const vis = s.image && Store.url(s.image) ? img(s.image, { alt: s.titre, lazy: false }) : c ? visual(c) : carplay(null, "hero");
      return `<section class="hero" data-sec="hero"><div class="w"><div class="page-in">${s.surtitre ? `<span class="eyebrow">${E(s.surtitre)}</span>` : ""}<h1>${E(s.titre)}</h1>${s.texte ? `<p class="lead">${E(s.texte)}</p>` : ""}<div class="row">${btn(s.bouton1, "btn lg arrow")}${btn(s.bouton2, "btn o lg")}</div>${(s.atouts || []).filter(Boolean).length ? `<ul class="ticks">${s.atouts.filter(Boolean).map((a) => `<li>${icon("check")}${E(a)}</li>`).join("")}</ul>` : ""}</div>
        <div class="stage page-in" style="${cvars(st)}">${vis}${c && !(s.image && Store.url(s.image)) ? `<a class="chip-float c2" href="creation.html?id=${encodeURIComponent(c.id)}">${icon("sparkle")}${E(c.nom)}</a><span class="chip-float c1">${c.prix == null ? "Sur devis" : E(UI.euro(c.prix))}</span>` : ""}</div></div></section>`;
    },
    entete(s) {
      const im = s.image && Store.url(s.image);
      return `<section class="ph-head ${im ? "has-img" : ""}" data-sec="entete"><div class="w"><div class="page-in">${s.surtitre ? `<span class="eyebrow">${E(s.surtitre)}</span>` : ""}<h1>${E(s.titre)}</h1>${s.texte ? `<p class="lead">${E(s.texte)}</p>` : ""}</div>${im ? img(s.image, { alt: s.titre, lazy: false }) : ""}</div></section>`;
    },
    categories(s) {
      let list = cats("creation");
      if (s.selection && s.selection.length) list = s.selection.map((id) => list.find((c) => c.id === id)).filter(Boolean);
      if (!list.length) return "";
      return wrap(s, secHead(s) + `<div class="cats">${list.map((c) => { const n = creations.filter((x) => x.categorie_id === c.id).length; return `<a class="cat rv" href="creations.html?cat=${encodeURIComponent(c.id)}" style="${cvars(c.style)}"><div class="v">${c.image && Store.url(c.image) ? img(c.image, { alt: c.nom }) : carplay(c.style, c.id + "-cat", { label: false })}</div><div class="t"><div><h3>${E(c.nom)}</h3><small>${n ? n + " création" + (n > 1 ? "s" : "") : E(c.description || "")}</small></div><span class="go" aria-hidden="true">${icon("arrow")}</span></div></a>`; }).join("")}</div>`);
    },
    creations(s) {
      let list = creations;
      if (s.mode === "selection" && s.selection && s.selection.length) list = s.selection.map((id) => creations.find((c) => c.id === id)).filter(Boolean);
      else if (s.mode === "en_avant") { const f = creations.filter((c) => c.en_avant); list = f.length ? f : creations; }
      list = list.slice(0, Math.max(1, +s.nombre || 4));
      if (!list.length) return "";
      return wrap(s, secHead(s) + `<div class="grid g4 prod">${list.map((c) => productCard(c, { noFeat: s.mode === "en_avant" })).join("")}</div>`);
    },
    prestations(s) {
      const list = Store.list("prestations");
      if (!list.length) return "";
      return wrap(s, secHead(s) + `<div class="plans">${list.map(planCard).join("")}</div>`);
    },
    realisations(s) {
      let list = reals;
      if (s.mode === "selection" && s.selection && s.selection.length) list = s.selection.map((id) => reals.find((r) => r.id === id)).filter(Boolean);
      else if (s.mode === "en_avant") list = [...reals.filter((r) => r.en_avant), ...reals.filter((r) => !r.en_avant)];
      list = list.slice(0, Math.max(1, +s.nombre || 6));
      if (!list.length) return "";
      return wrap(s, secHead(s) + `<div class="masonry">${list.map(realCard).join("")}</div>`);
    },
    etapes(s) {
      const list = Store.list("etapes");
      if (!list.length) return "";
      return wrap(s, secHead(s) + `<ol class="steps">${list.map((e) => `<li class="rv"><h3>${E(e.titre)}</h3><p>${E(e.texte)}</p></li>`).join("")}</ol>`);
    },
    faq(s) {
      const all = Store.list("faq"), list = s.mode === "accueil" ? all.filter((f) => f.accueil) : all;
      if (!list.length) return "";
      const search = s.mode === "toutes" && list.length > 4 ? `<div class="search faq-search">${icon("search")}<input type="search" id="faq-q" placeholder="Rechercher une question" aria-label="Rechercher dans la FAQ"></div>` : "";
      return wrap(s, secHead(s) + search + faqList(list) + (search ? `<div id="faq-empty" hidden>${emptyBox("Aucune question ne correspond. Écrivez-nous, nous vous répondrons.", "message", '<a class="btn s" href="contact.html">Nous contacter</a>')}</div>` : ""));
    },
    cta(s) {
      const c = creations.find((x) => x.en_avant) || creations[0];
      return wrap(s, `<div class="cta rv"><div><h2>${E(s.titre)}</h2>${s.texte ? `<p class="lead">${E(s.texte)}</p>` : ""}<div class="row">${btn(s.bouton1, "btn light lg arrow")}${btn(s.bouton2, "btn ghost-l lg")}</div></div><div class="vis">${carplay(c ? styleOf(c) : null, "cta", { label: false, layout: 1 })}</div></div>`);
    },
    texte(s) {
      const im = s.image && Store.url(s.image);
      return wrap(s, `<div class="split rv" style="${im ? "" : "grid-template-columns:1fr"}${im && s.image_gauche ? ";direction:rtl" : ""}"><div style="direction:ltr">${s.titre ? `<h2 style="margin-bottom:1rem">${E(s.titre)}</h2>` : ""}<div class="prose">${P(s.texte)}</div>${s.bouton && s.bouton.texte ? `<div class="row" style="margin-top:1.4rem">${btn(s.bouton, "btn arrow")}</div>` : ""}</div>${im ? `<div style="direction:ltr">${img(s.image, { alt: s.titre, cls: "ph" })}</div>` : ""}</div>`);
    },
    atouts(s) {
      const items = (s.items || []).filter((x) => x.titre);
      if (!items.length) return "";
      return wrap(s, secHead(s) + `<div class="feats">${items.map((x) => `<div class="feat rv"><span class="ic">${icon(x.icone || "sparkle")}</span><h3>${E(x.titre)}</h3>${x.texte ? `<p>${E(x.texte)}</p>` : ""}</div>`).join("")}</div>`);
    },
    compat(s) {
      const list = Store.list("compatibilites"), L = { ok: ["check", "Possible"], limite: ["settings", "Réglage Apple"], non: ["x", "Impossible"] };
      if (!list.length) return "";
      return wrap(s, secHead(s) + `<div class="cm-head" aria-hidden="true"><span>Élément</span><span>Ce que permet Apple</span><span>Notre offre</span></div><div class="compat" role="list">${list.map((r) => `<div class="cm rv" role="listitem"><h3>${E(r.element)}</h3><p>${E(r.apple)}</p><span class="lvl ${E(r.niveau)}">${icon((L[r.niveau] || L.ok)[0])}${E(r.offre || (L[r.niveau] || L.ok)[1])}</span></div>`).join("")}</div>${s.note ? `<p class="note" style="margin-top:1.2rem">${icon("clock")}<span>${E(s.note)}</span></p>` : ""}`);
    },
    catalogue(s) {
      return wrap(s, `<div class="toolbar"><div class="line"><div class="search">${icon("search")}<input type="search" id="q" placeholder="Rechercher une création, un style, une couleur…" aria-label="Rechercher une création"></div><select id="sort" aria-label="Trier" style="flex:0 1 230px"><option value="">Recommandé</option><option value="prix-asc">Prix croissant</option><option value="prix-desc">Prix décroissant</option><option value="nom">Nom A → Z</option><option value="promo">Promotions d'abord</option></select></div>
        <div class="line" style="justify-content:space-between"><div class="chips" id="chips" role="group" aria-label="Filtrer par catégorie"></div></div>
        <div class="line" style="justify-content:space-between"><span class="count" id="count" aria-live="polite"></span>${creations.some((c) => c.promo || discount(c)) ? '<label class="toggle"><input type="checkbox" id="promo"> En promotion</label>' : ""}</div></div>
        <div class="grid g4 prod" id="grid"></div>`, "catalogue");
    },
    portfolio(s) {
      return wrap(s, `<div class="toolbar"><div class="chips" id="rchips" role="group" aria-label="Filtrer par catégorie"></div><span class="count" id="rcount" aria-live="polite"></span></div><div class="masonry" id="rgrid"></div>`, "portfolio");
    },
    fiche_creation: (s) => ficheCreation(s),
    fiche_realisation: (s) => ficheRealisation(s),
    formulaire: (s) => formSurMesure(s),
    contact: (s) => contactPage(s),
    legal() { return `<section class="s"><div class="w"><div class="box prose" style="max-width:820px;padding:clamp(1.2rem,4vw,2.4rem)">${P(S.mentions)}<p class="muted" style="margin-top:1.4rem">${E(S.avertissement)}</p></div></div></section>`; }
  };

  // ---------- Modèles de widgets de l'app iPhone (catalogue partagé shared/modeles-widgets.json) ----------
  // Affichés seulement si DASHMADE_CONFIG.appIphone.afficherModeles vaut true (app distribuée).
  function widgetsApp(c) {
    const cfg = (window.DASHMADE_CONFIG && window.DASHMADE_CONFIG.appIphone) || {};
    const cat = window.DASHMADE_MODELES_WIDGETS;
    if (!cfg.afficherModeles || !cat || !Array.isArray(cat.modeles)) return "";
    const types = { photo: "Photo", horloge: "Horloge", calendrier: "Calendrier", meteo: "Météo" };
    const liste = cat.modeles.filter((m) => m.visible !== false && m.creation_boutique === c.id);
    if (!liste.length) return "";
    return `<div class="box" data-widgets-app><h2>Widget CarPlay dans l'app DASHMADE</h2><ul class="checks">${liste.map((m) => `<li>${icon("check")}<span>Modèle « ${E(m.nom)} » · widget ${E(types[m.widget_conseille] || m.widget_conseille || "")}</span></li>`).join("")}</ul></div>`;
  }

  // ---------- Fiche création ----------
  let current = null;
  function ficheCreation(s) {
    const c = Store.get("creations", qs.get("id"));
    if (!c || (!Store.isPublic("creations", c) && !Store.apercu)) return `<section class="s"><div class="w" style="padding-top:2rem">${emptyBox("Cette création est introuvable ou n'est plus disponible.", "search", '<a class="btn" href="creations.html">Voir le catalogue</a>', "Création introuvable")}</div></section>`;
    current = c;
    const cat = catOf(c.categorie_id), d = discount(c);
    const slides = c.images.filter((x) => Store.url(x)).length ? c.images.filter((x) => Store.url(x)).map((x) => ({ img: x })) : [{ cp: 0 }];
    seo(`${c.nom} · ${brand}`, c.resume);
    const livr = [...(c.inclus || []), ...(S.livrables || [])];
    const similar = creations.filter((x) => x.id !== c.id && x.categorie_id === c.categorie_id).concat(creations.filter((x) => x.id !== c.id && x.categorie_id !== c.categorie_id)).slice(0, 4);
    return `<section class="s" style="padding-top:clamp(1rem,3vw,2rem)"><div class="w"><nav class="crumbs" aria-label="Fil d'Ariane"><a href="index.html">Accueil</a><span>/</span><a href="creations.html">Nos créations</a>${cat.nom ? `<span>/</span><a href="creations.html?cat=${encodeURIComponent(cat.id)}">${E(cat.nom)}</a>` : ""}</nav>
      <div class="pdp"><div class="gallery" style="${cvars(cat.style)}" data-gallery><div class="main">${slides.length > 1 ? `<button class="nav-b p" data-gp aria-label="Image précédente">${icon("left")}</button><button class="nav-b n" data-gn aria-label="Image suivante">${icon("right")}</button>` : ""}<div class="track">${slides.map((x, i) => `<div class="slide ${x.img ? "img" : ""}" data-i="${i}">${x.img ? `<img class="ph" src="${E(Store.url(x.img))}" alt="${E(x.img.alt || c.nom)}" data-zoom="${i}"${i ? ' loading="lazy"' : ""}>` : carplay(cat.style, c.id)}</div>`).join("")}</div></div>
        ${slides.length > 1 ? `<div class="thumbs" role="tablist" aria-label="Images">${slides.map((x, i) => `<button role="tab" data-t="${i}" aria-current="${i === 0}" aria-label="Image ${i + 1}">${x.img ? `<img src="${E(Store.url(x.img))}" alt="">` : carplay(cat.style, c.id, { label: false })}</button>`).join("")}</div>` : ""}</div>
      <div class="info">${cat.nom ? `<span class="eyebrow">${E(cat.nom)}</span>` : ""}<h1 style="margin-top:-.4rem">${E(c.nom)}</h1>
        <div class="row">${price(c, { cls: "xl" })}${d ? `<span class="badge promo">-${d} %</span>` : ""}${c.promo ? `<span class="badge promo">${E(c.promo)}</span>` : ""}</div>
        ${c.resume ? `<p class="sum">${E(c.resume)}</p>` : ""}
        ${c.personnalisable.length ? `<div><h2 style="font-size:1rem;margin-bottom:.6rem">Personnalisable</h2><div class="pills">${c.personnalisable.map((x) => `<span class="pill">${E(x)}</span>`).join("")}</div></div>` : ""}
        ${widgetsApp(c)}
        <div class="buy" id="buy"><a class="btn lg acc arrow" href="sur-mesure.html?creation=${encodeURIComponent(c.id)}">${E(s.bouton_principal || "Demander cette création")}${icon("arrow")}</a>${btn(s.bouton_secondaire, "btn o")}</div>
        ${livr.length ? `<div class="box"><h2>${E(s.titre_livrables || "Ce que vous recevez")}</h2><ul class="checks">${livr.map((x) => `<li>${icon("check")}<span>${E(x)}</span></li>`).join("")}</ul></div>` : ""}
        ${s.note ? `<p class="note">${icon("clock")}<span>${E(s.note)}</span></p>` : ""}
      </div></div>
      ${c.description ? `<div style="margin-top:clamp(2rem,5vw,3.5rem);max-width:820px"><h2 style="font-size:1.5rem;margin-bottom:1rem">Description</h2><div class="prose">${P(c.description)}</div></div>` : ""}
      ${similar.length ? `<div style="margin-top:clamp(2.5rem,6vw,4.5rem)"><div class="sh"><h2>${E(s.titre_similaires || "Vous aimerez aussi")}</h2><a class="link" href="creations.html">Tout le catalogue${icon("arrow")}</a></div><div class="grid g4 prod">${similar.map(productCard).join("")}</div></div>` : ""}
      </div></section>
      <div class="buybar" id="buybar">${price(c)}<a class="btn acc" href="sur-mesure.html?creation=${encodeURIComponent(c.id)}">${E(s.bouton_principal || "Demander cette création")}</a></div>`;
  }

  // ---------- Fiche réalisation ----------
  function ficheRealisation(s) {
    const r = Store.get("realisations", qs.get("id"));
    if (!r || (!Store.isPublic("realisations", r) && !Store.apercu)) return `<section class="s"><div class="w" style="padding-top:2rem">${emptyBox("Cette réalisation est introuvable. Elle a peut-être été dépubliée.", "image", '<a class="btn" href="realisations.html">Voir le portfolio</a>', "Réalisation introuvable")}</div></section>`;
    current = r;
    const cat = catOf(r.categorie_id), ims = r.images.filter((x) => Store.url(x));
    seo(`${r.titre} · ${brand}`, r.resume || String(r.description || "").slice(0, 160));
    const others = reals.filter((x) => x.id !== r.id).slice(0, 3);
    const meta = [r.vehicule && ["car", r.vehicule], r.date_realisation && ["clock", new Date(r.date_realisation).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })], cat.nom && ["layers", cat.nom]].filter(Boolean);
    return `<section class="s" style="padding-top:clamp(1rem,3vw,2rem)"><div class="w"><nav class="crumbs" aria-label="Fil d'Ariane"><a href="index.html">Accueil</a><span>/</span><a href="realisations.html">Réalisations</a></nav>
      <div class="sh" style="align-items:flex-end"><div><h1 style="font-size:clamp(2rem,5vw,3.2rem)">${E(r.titre)}</h1>${r.resume ? `<p class="lead">${E(r.resume)}</p>` : ""}</div><a class="btn acc arrow" href="sur-mesure.html?realisation=${encodeURIComponent(r.id)}">${E(s.bouton_principal || "Demander une création similaire")}${icon("arrow")}</a></div>
      ${meta.length || r.etiquettes.length ? `<div class="pills" style="margin-bottom:1.4rem">${meta.map(([i, t]) => `<span class="pill" style="display:inline-flex;gap:.35rem;align-items:center">${icon(i)}${E(t)}</span>`).join("")}${r.etiquettes.map((t) => `<span class="pill">#${E(t)}</span>`).join("")}</div>` : ""}
      ${ims.length ? `<div class="masonry" data-gallery>${ims.map((x, i) => `<a class="rc" href="${E(Store.url(x))}" data-zoom="${i}" style="${i ? "" : "aspect-ratio:16/9"}"><img class="ph" src="${E(Store.url(x))}" alt="${E(x.alt || r.titre)}"${i ? ' loading="lazy"' : ""}></a>`).join("")}</div>` : `<div style="max-width:760px;${cvars(cat.style)}" class="stage">${carplay(cat.style, r.id)}</div>`}
      ${r.description ? `<div class="prose" style="margin-top:2rem;max-width:760px">${P(r.description)}</div>` : ""}
      ${others.length ? `<div style="margin-top:clamp(2.5rem,6vw,4.5rem)"><div class="sh"><h2>${E(s.titre_autres || "Autres réalisations")}</h2><a class="link" href="realisations.html">Tout le portfolio${icon("arrow")}</a></div><div class="grid g3">${others.map(realCard).join("")}</div></div>` : ""}
    </div></section>`;
  }

  // ---------- Formulaire sur mesure ----------
  const plans = Store.list("prestations");
  const fld = (name, label, { type = "text", req = false, full = false, ph = "", help = "", attrs = "" } = {}) => `<label class="f ${full ? "full" : ""}"><span>${E(label)}${req ? "" : ' <span class="opt">(facultatif)</span>'}</span><input name="${name}" type="${type}" ${req ? "required" : ""} placeholder="${E(ph)}" ${attrs}>${help ? `<small class="help">${E(help)}</small>` : ""}</label>`;
  const sel = (name, label, opts, { req = false, full = false } = {}) => `<label class="f ${full ? "full" : ""}"><span>${E(label)}${req ? "" : ' <span class="opt">(facultatif)</span>'}</span><select name="${name}" ${req ? "required" : ""}><option value="">Choisir…</option>${opts.map((o) => (Array.isArray(o) ? `<option value="${E(o[0])}">${E(o[1])}</option>` : `<option>${E(o)}</option>`)).join("")}</select></label>`;
  const area = (name, label, { req = false, ph = "", rows = 4 } = {}) => `<label class="f full"><span>${E(label)}${req ? "" : ' <span class="opt">(facultatif)</span>'}</span><textarea name="${name}" rows="${rows}" ${req ? "required" : ""} placeholder="${E(ph)}"></textarea></label>`;
  const demoNote = Store.mode === "local" ? `<p class="note">${icon("shield")}<span>Mode démonstration : la demande sera enregistrée dans ce navigateur uniquement, sans être transmise.</span></p>` : "";
  const consent = `<label class="consent"><input type="checkbox" name="consentement" value="oui" required><span>J'accepte que ces informations soient utilisées pour répondre à ma demande (<a href="mentions-legales.html">en savoir plus</a>).</span></label><div class="hp" aria-hidden="true"><label>Ne pas remplir<input name="site_web" tabindex="-1" autocomplete="off"></label></div>`;

  function formSurMesure(s) {
    const souhaits = ["Widgets CarPlay", "Fond d'écran iPhone assorti", "Visuels pour widgets", "Aide à la disposition des apps", "Pack complet"];
    return `<section class="s" style="padding-top:0"><div class="w split">
      <form class="form" data-form="sur-mesure" novalidate>
        <div class="fs-card"><h2><span>1</span>Vous</h2>${fld("prenom", "Prénom", { req: true, attrs: 'autocomplete="given-name"' })}${fld("nom", "Nom", { attrs: 'autocomplete="family-name"' })}${fld("email", "Adresse e-mail", { type: "email", req: true, attrs: 'autocomplete="email" inputmode="email"' })}${fld("telephone", "Téléphone", { type: "tel", attrs: 'autocomplete="tel" inputmode="tel"' })}</div>
        <div class="fs-card"><h2><span>2</span>Votre véhicule</h2>${fld("vehicule_marque", "Marque", { req: true, ph: "ex. Peugeot" })}${fld("vehicule_modele", "Modèle", { req: true, ph: "ex. 3008" })}${fld("vehicule_annee", "Année", { type: "number", attrs: 'min="1995" max="2035" inputmode="numeric"' })}${sel("carplay_type", "Type de CarPlay", ["Filaire (câble)", "Sans fil", "Je ne sais pas"])}</div>
        <div class="fs-card"><h2><span>3</span>Votre iPhone</h2><p class="hint">Les widgets CarPlay demandent iOS 26 ou ultérieur. Version visible dans Réglages > Général > Informations.</p>${fld("iphone_modele", "Modèle d'iPhone", { ph: "ex. iPhone 15" })}${sel("ios_version", "Version d'iOS", ["iOS 26 ou ultérieur", "iOS 18 ou antérieur", "Je ne sais pas"])}</div>
        <div class="fs-card"><h2><span>4</span>Votre projet</h2>
          ${sel("formule", "Formule souhaitée", [...plans.map((p) => [p.id, p.nom]), ["indecis", "Je ne sais pas encore"]])}
          ${sel("creation", "Création du catalogue", [...creations.map((c) => [c.id, c.nom]), ["aucune", "Aucune, création sur mesure"]])}
          ${sel("style", "Style recherché", cats("creation").map((c) => [c.id, c.nom]))}
          ${fld("couleurs", "Couleurs préférées", { ph: "ex. bleu nuit et cuivre" })}
          <fieldset class="f full" style="border:0;padding:0"><legend style="margin-bottom:.5rem">Personnalisations souhaitées <span class="opt">(facultatif)</span></legend><div class="opts">${souhaits.map((x) => `<label class="opt-chip"><input type="checkbox" name="souhaits" value="${E(x)}"><span>${E(x)}</span></label>`).join("")}</div></fieldset>
          ${area("description", "Décrivez votre projet", { req: true, ph: "Ambiance, éléments importants, usages (nuit, trajets quotidiens…)" })}
          ${fld("budget", "Budget indicatif (€)", { type: "number", attrs: 'min="0" inputmode="numeric"' })}${sel("delai", "Délai souhaité", ["Pas pressé", "Sous 2 semaines", "Sous une semaine"])}</div>
        <div class="fs-card"><h2><span>5</span>Images d'inspiration</h2><p class="hint">Jusqu'à 5 images (JPEG, PNG ou WebP). Elles sont optimisées avant l'envoi.</p>
          <label class="drop" data-drop><span class="ic">${icon("upload")}</span><b>Ajouter des images</b><small>Glissez-déposez ou touchez pour choisir</small><input type="file" accept="image/jpeg,image/png,image/webp" multiple data-files class="sr"></label><div class="previews" data-previews></div>
          ${area("infos", "Informations supplémentaires", { rows: 3 })}${consent}</div>
        ${demoNote}<div class="submit-row"><button class="btn lg acc" type="submit">${E(s.bouton || "Envoyer ma demande")}${icon("send")}</button><span class="muted" style="font-size:.9rem">Réponse par e-mail.</span></div><div class="status" role="alert"></div>
      </form>
      <aside class="aside"><div class="box"><h2>${E(s.titre_aside || "Comment ça se passe")}</h2><ul class="checks">${(s.items_aside || []).filter(Boolean).map((x) => `<li>${icon("check")}<span>${E(x)}</span></li>`).join("")}</ul></div>${Store.list("etapes").length ? `<div class="box hide-m"><h3>Les étapes</h3><ol style="padding-left:1.1rem;color:var(--mut);display:grid;gap:.35rem;font-size:.93rem">${Store.list("etapes").map((e) => `<li>${E(e.titre)}</li>`).join("")}</ol></div>` : ""}</aside>
    </div></section>`;
  }

  // ---------- Contact ----------
  function contactPage(s) {
    const cards = [C.email && ["mail", "E-mail", C.email, "mailto:" + C.email], C.telephone && ["phone", "Téléphone", C.telephone, "tel:" + C.telephone.replace(/[^+\d]/g, "")], C.whatsapp && ["message", "WhatsApp", C.whatsapp, "https://wa.me/" + C.whatsapp.replace(/[^\d]/g, "")], C.adresse && ["pin", "Adresse", C.adresse, ""], C.horaires && ["clock", "Horaires", C.horaires, ""]].filter(Boolean);
    return `<section class="s" style="padding-top:0"><div class="w split">
      <form class="form" data-form="contact" novalidate><div class="fs-card"><h2>${E(s.titre_formulaire || "Écrivez-nous")}</h2>${fld("prenom", "Prénom", { req: true, attrs: 'autocomplete="given-name"' })}${fld("nom", "Nom", { attrs: 'autocomplete="family-name"' })}${fld("email", "Adresse e-mail", { type: "email", req: true, attrs: 'autocomplete="email" inputmode="email"' })}${fld("telephone", "Téléphone", { type: "tel", attrs: 'autocomplete="tel"' })}${sel("objet", "Objet", ["Demande commerciale", "Question sur une création", "Aide à l'installation", "Autre"], { req: true, full: true })}${area("message", "Message", { req: true, rows: 5 })}${consent}</div>
        ${demoNote}<div class="submit-row"><button class="btn lg acc" type="submit">${E(s.bouton || "Envoyer")}${icon("send")}</button></div><div class="status" role="alert"></div></form>
      <aside class="aside">${cards.length ? `<div class="contact-cards">${cards.map(([i, l, v, h]) => `<${h ? `a href="${E(h)}"${h.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}` : "div"} class="cc"><span class="ic">${icon(i)}</span><span><small>${l}</small><b>${E(v)}</b></span></${h ? "a" : "div"}>`).join("")}</div>` : ""}
        ${socials.length ? `<div class="box"><h3>Réseaux sociaux</h3><div class="socials" style="margin:0">${socials.map((x) => `<a href="${E(x.url)}" target="_blank" rel="noopener">${E(x.nom)}</a>`).join("")}</div></div>` : ""}
        <div class="box"><h3>Une question rapide ?</h3><p class="muted" style="margin-bottom:.8rem">Les réponses aux questions les plus fréquentes sont dans notre FAQ.</p><a class="link" href="faq.html">Voir la FAQ${icon("arrow")}</a></div></aside>
    </div></section>`;
  }

  // ---------- Rendu de la page ----------
  const doc = Store.page(page);
  if (page !== "creation" && page !== "realisation") seo(doc.seo && doc.seo.titre, doc.seo && doc.seo.description);
  let html = "";
  for (const s of doc.sections || []) { if (s.visible === false || !R[s.type]) continue; try { html += R[s.type](s); } catch (e) { console.error("Section", s.type, e); } }
  app.innerHTML = html || `<div class="w">${emptyBox("Cette page n'a aucune section visible.", "file")}</div>`;
  app.classList.add("page-in");

  // Bandeaux : aperçu et données en cache
  if (wantApercu) document.body.insertAdjacentHTML("afterbegin", Store.apercu ? `<div class="banner">${icon("eye")}<span>Aperçu : vous voyez les brouillons. Les visiteurs voient toujours la version publiée.</span><a href="admin.html">Retour à l'administration</a></div>` : `<div class="banner info"><span>Aperçu indisponible : connectez-vous à l'administration dans ce navigateur.</span><a href="admin.html">Se connecter</a></div>`);
  if (Store.fromCache) document.body.insertAdjacentHTML("afterbegin", `<div class="banner info">Connexion au serveur impossible : affichage de la dernière version enregistrée.</div>`);
  if (Store.apercu) $$('a[href]').forEach((a) => { const h = a.getAttribute("href"); if (/^[a-z0-9-]+\.html/i.test(h)) { const u = new URL(h, location.href); u.searchParams.set("apercu", "1"); a.setAttribute("href", u.pathname.split("/").pop() + u.search + u.hash); } });

  // ---------- Interactions : catalogue ----------
  const grid = $("#grid");
  if (grid) {
    const st = { cat: qs.get("cat") || "", q: qs.get("q") || "", sort: qs.get("tri") || "", promo: qs.get("promo") === "1" };
    const q = $("#q"), sort = $("#sort"), chips = $("#chips"), promo = $("#promo"), count = $("#count");
    q.value = st.q; sort.value = st.sort; if (promo) promo.checked = st.promo;
    const cl = cats("creation").filter((c) => creations.some((x) => x.categorie_id === c.id));
    chips.innerHTML = [["", "Toutes", creations.length], ...cl.map((c) => [c.id, c.nom, creations.filter((x) => x.categorie_id === c.id).length])].map(([id, n, k]) => `<button class="chip" data-c="${E(id)}" aria-pressed="false">${E(n)} <small>${k}</small></button>`).join("");
    const norm = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const show = () => {
      const needle = norm(st.q.trim());
      let a = creations.filter((c) => (!st.cat || c.categorie_id === st.cat) && (!st.promo || c.promo || discount(c)) && (!needle || norm([c.nom, c.resume, c.description, catOf(c.categorie_id).nom, ...(c.personnalisable || [])].join(" ")).includes(needle)));
      const pv = (x, d) => (x.prix == null ? d : +x.prix);
      if (st.sort === "prix-asc") a = [...a].sort((x, y) => pv(x, 1e9) - pv(y, 1e9));
      if (st.sort === "prix-desc") a = [...a].sort((x, y) => pv(y, -1) - pv(x, -1));
      if (st.sort === "nom") a = [...a].sort((x, y) => x.nom.localeCompare(y.nom, "fr"));
      if (st.sort === "promo") a = [...a].sort((x, y) => (discount(y) + (y.promo ? 1 : 0)) - (discount(x) + (x.promo ? 1 : 0)));
      grid.innerHTML = a.length ? a.map(productCard).join("") : emptyBox((doc.sections.find((x) => x.type === "catalogue") || {}).texte_vide || "Aucune création ne correspond.", "search", '<button class="btn s o" data-reset>Réinitialiser les filtres</button>');
      count.textContent = a.length + " création" + (a.length > 1 ? "s" : "");
      $$(".chip", chips).forEach((b) => b.setAttribute("aria-pressed", b.dataset.c === st.cat));
      const u = new URLSearchParams(); if (st.cat) u.set("cat", st.cat); if (st.q) u.set("q", st.q); if (st.sort) u.set("tri", st.sort); if (st.promo) u.set("promo", "1"); if (Store.apercu) u.set("apercu", "1");
      history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : ""));
      if (Store.apercu) $$("a[href^='creation.html']", grid).forEach((x) => (x.href += "&apercu=1"));
      reveal(grid);
    };
    chips.onclick = (e) => { const b = e.target.closest(".chip"); if (b) { st.cat = b.dataset.c; show(); } };
    let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { st.q = q.value; show(); }, 120); };
    sort.onchange = () => { st.sort = sort.value; show(); };
    if (promo) promo.onchange = () => { st.promo = promo.checked; show(); };
    grid.addEventListener("click", (e) => { if (e.target.closest("[data-reset]")) { Object.assign(st, { cat: "", q: "", sort: "", promo: false }); q.value = ""; sort.value = ""; if (promo) promo.checked = false; show(); } });
    show();
    const active = $('.chip[aria-pressed="true"]', chips); if (active) active.scrollIntoView({ inline: "center", block: "nearest" });
  }

  // ---------- Interactions : portfolio ----------
  const rgrid = $("#rgrid");
  if (rgrid) {
    let f = qs.get("cat") || "";
    const rc = $("#rchips"), cl = cats("realisation").filter((c) => reals.some((r) => r.categorie_id === c.id));
    rc.innerHTML = [["", "Toutes", reals.length], ...cl.map((c) => [c.id, c.nom, reals.filter((r) => r.categorie_id === c.id).length])].map(([id, n, k]) => `<button class="chip" data-c="${E(id)}" aria-pressed="false">${E(n)} <small>${k}</small></button>`).join("");
    const sec = doc.sections.find((x) => x.type === "portfolio") || {};
    const show = () => {
      const a = reals.filter((r) => !f || r.categorie_id === f);
      rgrid.innerHTML = a.length ? a.map(realCard).join("") : emptyBox(sec.texte_vide || "Aucune réalisation publiée pour l'instant.", "image", '<a class="btn s" href="creations.html">Voir les créations</a>');
      $("#rcount").textContent = a.length ? a.length + " réalisation" + (a.length > 1 ? "s" : "") : "";
      $$(".chip", rc).forEach((b) => b.setAttribute("aria-pressed", b.dataset.c === f));
      if (Store.apercu) $$("a[href^='realisation.html']", rgrid).forEach((x) => (x.href += "&apercu=1"));
      reveal(rgrid);
    };
    rc.onclick = (e) => { const b = e.target.closest(".chip"); if (b) { f = b.dataset.c; show(); } };
    if (!cl.length) rc.hidden = true;
    show();
  }

  // ---------- FAQ : recherche ----------
  const fq = $("#faq-q");
  if (fq) fq.oninput = () => {
    const n = fq.value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); let vis = 0;
    $$(".faq details").forEach((d) => { const ok = !n || d.textContent.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(n); d.hidden = !ok; vis += ok; if (n && ok) d.open = true; });
    $("#faq-empty").hidden = vis > 0;
  };

  // ---------- Galerie produit + visionneuse ----------
  const gal = $(".gallery[data-gallery]");
  if (gal) {
    const track = $(".track", gal), n = $$(".slide", gal).length;
    const go = (i) => { i = (i + n) % n; track.scrollTo({ left: track.clientWidth * i, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
    const cur = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    track.addEventListener("scroll", () => { const i = cur(); $$(".thumbs button", gal).forEach((b, k) => b.setAttribute("aria-current", k === i)); }, { passive: true });
    gal.addEventListener("click", (e) => { const t = e.target.closest("[data-t]"); if (t) go(+t.dataset.t); if (e.target.closest("[data-gp]")) go(cur() - 1); if (e.target.closest("[data-gn]")) go(cur() + 1); });
  }
  const zoomables = $$("[data-zoom]");
  if (zoomables.length && $$("[data-zoom] img, img[data-zoom]").length) {
    const srcs = zoomables.map((z) => ({ src: z.tagName === "IMG" ? z.src : $("img", z).src, alt: z.tagName === "IMG" ? z.alt : $("img", z).alt }));
    const lb = document.createElement("dialog"); lb.className = "lb"; lb.setAttribute("aria-label", "Visionneuse d'images");
    lb.innerHTML = `<div class="in"><img alt=""></div><span class="cnt"></span><button class="ctl x" aria-label="Fermer">${icon("x")}</button>${srcs.length > 1 ? `<button class="ctl p" aria-label="Précédente">${icon("left")}</button><button class="ctl n" aria-label="Suivante">${icon("right")}</button>` : ""}`;
    document.body.append(lb);
    let k = 0; const show = (i) => { k = (i + srcs.length) % srcs.length; const im = $("img", lb); im.src = srcs[k].src; im.alt = srcs[k].alt; $(".cnt", lb).textContent = srcs.length > 1 ? `${k + 1} / ${srcs.length}` : ""; };
    document.addEventListener("click", (e) => { const z = e.target.closest("[data-zoom]"); if (z) { e.preventDefault(); show(+z.dataset.zoom); lb.showModal(); } });
    lb.addEventListener("click", (e) => { if (e.target.closest(".x") || e.target.classList.contains("in")) lb.close(); if (e.target.closest(".p")) show(k - 1); if (e.target.closest(".n")) show(k + 1); });
    lb.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(k - 1); if (e.key === "ArrowRight") show(k + 1); });
    let x0 = null; lb.addEventListener("pointerdown", (e) => (x0 = e.clientX)); lb.addEventListener("pointerup", (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 50) show(k + (e.clientX < x0 ? 1 : -1)); x0 = null; });
  }

  // ---------- Barre d'achat mobile ----------
  const buy = $("#buy"), bar = $("#buybar");
  if (buy && bar && "IntersectionObserver" in window) { document.body.classList.add("has-buybar"); new IntersectionObserver(([en]) => bar.classList.toggle("on", !en.isIntersecting && en.boundingClientRect.top < 0)).observe(buy); }

  // ---------- Formulaires ----------
  const MAXF = 5, MAXB = 15 * 1024 * 1024;
  $$("form[data-form]").forEach((form) => {
    const files = [];
    const input = $("[data-files]", form), prev = $("[data-previews]", form), drop = $("[data-drop]", form);
    const paint = () => { prev.innerHTML = files.map((f, i) => `<figure><img src="${E(URL.createObjectURL(f))}" alt="${E(f.name)}"><button type="button" data-rm="${i}" aria-label="Retirer ${E(f.name)}">${icon("x")}</button></figure>`).join(""); };
    const add = (list) => {
      for (const f of list) {
        if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast(`« ${f.name} » n'est pas une image JPEG, PNG ou WebP.`, "err"); continue; }
        if (f.size > MAXB) { toast(`« ${f.name} » dépasse 15 Mo.`, "err"); continue; }
        if (files.length >= MAXF) { toast(`${MAXF} images maximum.`, "err"); break; }
        files.push(f);
      }
      paint();
    };
    if (input) {
      input.onchange = () => { add([...input.files]); input.value = ""; };
      prev.onclick = (e) => { const b = e.target.closest("[data-rm]"); if (b) { files.splice(+b.dataset.rm, 1); paint(); } };
      ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
      ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
      drop.addEventListener("drop", (e) => add([...e.dataTransfer.files]));
    }
    // Pré-remplissage depuis une création, une formule ou une réalisation
    if (form.dataset.form === "sur-mesure") {
      const c = Store.get("creations", qs.get("creation")), p = plans.find((x) => x.id === qs.get("formule") || x.nom === qs.get("formule")), r = Store.get("realisations", qs.get("realisation"));
      const el = form.elements;
      if (c) { el.creation.value = c.id; if (c.categorie_id && [...el.style.options].some((o) => o.value === c.categorie_id)) el.style.value = c.categorie_id; }
      if (p) el.formule.value = p.id;
      if (r) el.infos.value = "Création similaire à : " + r.titre;
    }
    const status = $(".status", form);
    const setErr = (el, msg) => { const f = el.closest(".f, .consent"); if (!f) return; f.classList.toggle("err", !!msg); let m = $(".err-msg", f); if (msg) { if (!m) { m = document.createElement("span"); m.className = "err-msg"; f.append(m); } m.textContent = msg; } else if (m) m.remove(); };
    form.addEventListener("input", (e) => { if (e.target.closest(".err")) setErr(e.target, ""); });
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); status.className = "status"; status.textContent = "";
      let first = null;
      $$("input,select,textarea", form).forEach((el) => {
        if (!el.name || el.closest(".hp")) return;
        let msg = "";
        if (el.validity.valueMissing) msg = el.type === "checkbox" ? "Merci de cocher cette case." : "Ce champ est obligatoire.";
        else if (el.validity.typeMismatch && el.type === "email") msg = "Adresse e-mail invalide.";
        else if (!el.validity.valid) msg = "Valeur invalide.";
        setErr(el, msg); if (msg && !first) first = el;
      });
      if (first) { first.focus(); status.className = "status ko"; status.textContent = "Merci de compléter les champs indiqués."; return; }
      if (form.elements.site_web && form.elements.site_web.value) return; // robot
      const fd = new FormData(form), data = {};
      for (const [k, v] of fd) { if (typeof v !== "string" || k === "site_web") continue; if (k === "souhaits") (data.souhaits = data.souhaits || []).push(v); else if (v.trim()) data[k] = v.trim(); }
      const b = $("button[type=submit]", form), lbl = b.innerHTML; b.disabled = true; b.innerHTML = "Envoi en cours…";
      try {
        await Store.submitRequest(form.dataset.form, data, files);
        const sec = doc.sections.find((x) => x.type === (form.dataset.form === "contact" ? "contact" : "formulaire")) || {};
        form.outerHTML = `<div class="success" tabindex="-1" id="ok-msg"><span class="ic">${icon("check")}</span><h2 style="font-size:1.6rem">Demande envoyée</h2><p class="lead" style="margin:0 auto">${E(sec.message_succes || "Merci, votre demande a bien été enregistrée.")}</p>${Store.mode === "local" ? '<p class="note" style="text-align:left">Mode démonstration : enregistrée dans ce navigateur uniquement, non transmise.</p>' : ""}<div class="row" style="justify-content:center"><a class="btn" href="creations.html">Continuer la visite</a><a class="btn o" href="index.html">Accueil</a></div></div>`;
        $("#ok-msg").focus(); scrollTo({ top: $("#ok-msg").getBoundingClientRect().top + scrollY - 120, behavior: "smooth" });
      } catch (err) {
        b.disabled = false; b.innerHTML = lbl;
        status.className = "status ko"; status.textContent = (err.code === "RESEAU" ? "Connexion impossible : vérifiez votre réseau puis réessayez. " : "L'envoi a échoué : ") + (err.code === "RESEAU" ? "" : err.message || "") + " Vos informations sont conservées dans le formulaire.";
      }
    });
  });

  reveal();
  document.documentElement.dataset.pret = "1"; // page entièrement rendue (utilisé par les tests)
})();
