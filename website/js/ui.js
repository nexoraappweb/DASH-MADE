/*
 * OUTILS D'AFFICHAGE PARTAGÉS (site public + administration)
 * Échappement HTML, prix, liens sûrs, icônes, images et aperçus CarPlay illustratifs en 2D.
 */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Texte multi-paragraphes -> HTML sûr
  const P = (s) => String(s ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${E(p).replace(/\n/g, "<br>")}</p>`).join("");

  const euro = (n) => (n == null || n === "" ? "" : new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(Number(n)));
  // Bloc prix : prix, prix barré, préfixe (« À partir de »), « Sur devis »
  function price(it, { cls = "" } = {}) {
    if (it.prix == null || it.prix === "") return `<span class="price ${cls}"><b>Sur devis</b></span>`;
    const old = it.prix_barre != null && it.prix_barre !== "" && +it.prix_barre > +it.prix ? `<s>${euro(it.prix_barre)}</s>` : "";
    return `<span class="price ${cls}">${it.prix_prefixe ? `<small>${E(it.prix_prefixe)}</small> ` : ""}<b>${euro(it.prix)}</b>${old}</span>`;
  }
  const discount = (it) => (it.prix != null && it.prix_barre != null && +it.prix_barre > +it.prix ? Math.round((1 - it.prix / it.prix_barre) * 100) : 0);

  // Liens : pages internes, ancres, http(s), mailto, tel. Tout le reste est neutralisé.
  function safeUrl(u) {
    u = String(u || "").trim();
    if (!u) return "";
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return "";
    return u.replace(/^\/+/, "");
  }
  const isExternal = (u) => /^https?:/i.test(u) && !u.startsWith(location.origin);
  function btn(l, cls = "btn") {
    if (!l || !l.texte || !safeUrl(l.lien)) return "";
    const u = safeUrl(l.lien), ext = isExternal(u);
    return `<a class="${cls}" href="${E(u)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${E(l.texte)}${cls.includes("arrow") ? icon("arrow") : ""}</a>`;
  }

  const PAGES = [
    ["index.html", "Accueil"], ["creations.html", "Nos créations"], ["realisations.html", "Réalisations"], ["personnalisations.html", "Personnalisations"],
    ["prestations.html", "Prestations"], ["sur-mesure.html", "Sur mesure (formulaire)"], ["comment-ca-marche.html", "Comment ça marche"], ["faq.html", "FAQ"],
    ["contact.html", "Contact"], ["mentions-legales.html", "Mentions légales"]
  ];

  // Icônes (traits 24×24)
  const IC = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z"/>',
    palette: '<path d="M12 3a9 9 0 100 18c1.1 0 1.6-.9 1.2-1.8-.5-1.1.2-2.2 1.4-2.2H17a4 4 0 004-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7.2" r="1.2"/><circle cx="15" cy="7.8" r="1.2"/>',
    car: '<path d="M5 16V12l2-5h10l2 5v4M3.5 16h17v3h-3v-1.5h-11V19h-3z"/><circle cx="7.5" cy="13.5" r=".8"/><circle cx="16.5" cy="13.5" r=".8"/>',
    iphone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    widget: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="17" height="7" rx="2"/>',
    guide: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5zM4 20.5A2.5 2.5 0 006.5 23H20"/><path d="M8 8h8M8 12h6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    message: '<path d="M4 5h16v11H9l-5 4z"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 9"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1.5 1.5 0 001.5 1.5h13A1.5 1.5 0 0020 19v-3"/>', trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
    eye: '<path d="M2.5 12S6 5 12 5s9.5 7 9.5 7S18 19 12 19 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M3 3l18 18M10.6 5.1A9.6 9.6 0 0112 5c6 0 9.5 7 9.5 7a16 16 0 01-2.9 3.7M6.4 6.4C3.9 8.1 2.5 12 2.5 12S6 19 12 19c1.6 0 3-.4 4.2-1.1"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', plus: '<path d="M12 5v14M5 12h14"/>', grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5L12 13l8.5-6.5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>', pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    home: '<path d="M3.5 11L12 4l8.5 7M6 9.5V20h12V9.5"/>', layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>', file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>', logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>', tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', gift: '<rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S9 9 12 9zm0 0c2-4 6-4 6-1.5S15 9 12 9z"/>',
    refresh: '<path d="M20 11a8 8 0 00-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0014.3 4.9L20 16M20 20v-4h-4"/>', send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>', wand: '<path d="M4 20L16 8M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.6 1.4L21 13l-1.4.6L19 15l-.6-1.4L17 13l1.4-.6z"/>'
  };
  const icon = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || IC.sparkle}</svg>`;

  // Image (objet {url, alt} ou chaîne)
  function img(o, { alt = "", cls = "ph", sizes = "", lazy = true } = {}) {
    if (!o) return "";
    const src = window.Store ? Store.url(o) : (o.url || o);
    if (!src) return "";
    return `<img class="${cls}" src="${E(src)}" alt="${E((o && o.alt) || alt)}"${lazy ? ' loading="lazy" decoding="async"' : ""}${sizes ? ` sizes="${sizes}"` : ""}>`;
  }

  // ---------- Aperçu CarPlay illustratif (2D, HTML/CSS) ----------
  const DEFAULT_STYLE = { c1: "#dfe6f2", c2: "#f7f9fd", tuile: "rgba(14,26,51,.07)", acc: "#2F5BFF", clair: true };
  const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
  function cal(seed) {
    const first = seed % 7, len = 30 + (seed % 2), today = 1 + (seed % 27);
    let cells = "";
    for (let i = 0; i < 35; i++) { const d = i - first + 1; cells += `<i${d === today ? ' class="t"' : ""}>${d >= 1 && d <= len ? d : ""}</i>`; }
    return `<div class="wg wg-cal"><b>${MOIS[seed % 12]}</b><div class="cal">${"LMMJVSD".split("").map((x) => `<u>${x}</u>`).join("")}${cells}</div></div>`;
  }
  const W = {
    clock: (s) => `<div class="wg wg-clock"><small>${["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."][s % 7]} ${1 + (s % 28)}</small><b>${8 + (s % 12)}:${String(10 + (s % 49)).padStart(2, "0")}</b></div>`,
    weather: (s) => `<div class="wg wg-wea"><span class="sun"></span><b>${12 + (s % 14)}°</b><small>${["Ensoleillé", "Éclaircies", "Doux", "Dégagé"][s % 4]}</small></div>`,
    music: (s) => `<div class="wg wg-mus"><span class="art"></span><div><b>${["Night Drive", "Coastline", "Golden Hour", "Highway"][s % 4]}</b><small>Lecture en cours</small><em><i style="width:${30 + (s % 50)}%"></i></em></div></div>`,
    battery: (s) => `<div class="wg wg-bat"><small>Autonomie</small><b>${60 + (s % 38)} %</b><em><i style="width:${60 + (s % 38)}%"></i></em></div>`,
    speed: (s) => `<div class="wg wg-spd" style="--p:${40 + (s % 45)}"><span class="ring"><b>${50 + (s % 80)}</b><small>km/h</small></span></div>`,
    nav: (s) => `<div class="wg wg-nav"><svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M8 52 C 30 52, 28 18, 52 22 S 80 40, 92 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg><b>${["Maison", "Bureau", "Plage", "Centre"][s % 4]}</b><small>${8 + (s % 40)} min · ${3 + (s % 30)} km</small></div>`,
    cal
  };
  const LAYOUTS = [["clock", "cal"], ["weather", "music", "battery", "speed"], ["speed", "nav", "clock"], ["music", "clock", "weather"], ["nav", "cal"]];
  function carplay(style, seedKey = "", { label = true, layout = null } = {}) {
    const st = { ...DEFAULT_STYLE, ...(style || {}) }, seed = hash(seedKey || "dm");
    const L = layout != null ? LAYOUTS[layout % LAYOUTS.length] : LAYOUTS[seed % LAYOUTS.length];
    const lid = LAYOUTS.indexOf(L);
    const css = `--c1:${st.c1};--c2:${st.c2};--tu:${st.tuile};--ac:${st.acc};--tx:${st.clair ? "#0e1a33" : "#fff"}`.replace(/[<>"]/g, "");
    return `<div class="cp" style="${css}" role="img" aria-label="Aperçu illustratif d'un écran CarPlay"><div class="cp-bz"><div class="cp-scr"><div class="cp-side"><small>${8 + (seed % 12)}:${String(10 + (seed % 49)).padStart(2, "0")}</small><span class="sig"><i></i><i></i><i></i></span><span class="app a1"></span><span class="app a2"></span><span class="app a3"></span><span class="dots"></span></div><div class="cp-main l${lid}">${L.map((k, i) => W[k](seed + i * 7)).join("")}</div></div></div>${label ? '<span class="cp-tag">Aperçu illustratif</span>' : ""}</div>`;
  }

  function toast(msg, type = "ok") {
    let z = $("#toasts"); if (!z) { z = document.createElement("div"); z.id = "toasts"; z.setAttribute("role", "status"); z.setAttribute("aria-live", "polite"); document.body.append(z); }
    const t = document.createElement("div"); t.className = "toast " + type; t.innerHTML = icon(type === "ok" ? "check" : type === "err" ? "x" : "sparkle") + `<span>${E(msg)}</span>`;
    z.append(t); requestAnimationFrame(() => t.classList.add("on"));
    setTimeout(() => { t.classList.remove("on"); setTimeout(() => t.remove(), 300); }, type === "err" ? 6000 : 3200);
  }

  // Boîte de confirmation accessible (remplace window.confirm)
  function confirmBox({ title, text = "", ok = "Confirmer", danger = false, html = "" }) {
    return new Promise((res) => {
      const d = document.createElement("dialog"); d.className = "confirm";
      d.innerHTML = `<form method="dialog"><h3>${E(title)}</h3>${text ? `<p>${E(text)}</p>` : ""}${html}<div class="row-end"><button class="btn o" value="0">Annuler</button><button class="btn ${danger ? "danger" : ""}" value="1">${E(ok)}</button></div></form>`;
      document.body.append(d); d.showModal();
      d.addEventListener("close", () => { res(d.returnValue === "1"); d.remove(); });
    });
  }

  // Apparition au défilement (désactivée si l'utilisateur réduit les animations)
  function reveal(root = document) {
    const els = $$(".rv:not(.on)", root);
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) { els.forEach((x) => x.classList.add("on")); return; }
    const io = new IntersectionObserver((a) => a.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("on"); io.unobserve(x.target); } }), { threshold: 0.08, rootMargin: "0px 0px -20px 0px" });
    els.forEach((x, i) => { x.style.transitionDelay = Math.min((i % 4) * 60, 180) + "ms"; io.observe(x); });
  }

  window.UI = { $, $$, E, P, euro, price, discount, safeUrl, btn, icon, img, carplay, toast, confirmBox, reveal, PAGES, hash };
})();
