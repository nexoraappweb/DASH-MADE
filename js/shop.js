/* Dashmade Boutique : partie PUBLIQUE (catalogue, fiches produits, panier de démonstration).
   AUCUN paiement : le panier est un panier de démonstration, rien n'est envoyé nulle part.
   Données : tables Supabase shop_* (voir database/migrations/001_boutique.sql) ; à défaut, catalogue de départ js/shop-data.js.
   Les données fournisseur (prix d'achat, liens) ne sont jamais chargées ici : elles vivent dans js/shop-admin.js, après connexion admin. */
(function () {
  'use strict';
  const SEED = window.DM_SHOP_SEED || { categories: [], products: [], variants: [], settings: {} };
  const LS_DATA = 'dm_shop_local_v1', LS_CART = 'dm_cart_v1';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const okImg = u => /^(data:image\/(jpeg|png|webp|gif);base64,|https:\/\/|assets\/)/i.test(String(u || '')) ? String(u).replace(/["\\\n\r]/g, '') : '';
  const cloud = () => !!(window.DMCloud && DMCloud.on);
  const money = c => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format((c || 0) / 100);
  const paras = t => String(t || '').trim().split(/\n{2,}/).filter(Boolean).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('');
  const AV = { in_stock: 'En stock', out_of_stock: 'Indisponible', coming_soon: 'Bientôt disponible' };

  /* ---------- icônes ---------- */
  const IC = {
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l1 12H5z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5v.1"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    filter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>'
  };

  /* ---------- illustrations générées (visuels illustratifs, remplacés par les vraies photos depuis l'admin) ---------- */
  const mix = (h, t, a) => { const n = parseInt(h.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(v + (t - v) * a)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  const lt = (h, a) => mix(h, 255, a), dk = (h, a) => mix(h, 0, a);
  let gid = 0;
  function dongle(c, x, y, s) {
    const id = 'g' + (++gid);
    return `<g transform="translate(${x} ${y}) scale(${s})"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lt(c, .35)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${dk(c, .3)}"/></linearGradient><linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d99a3"/><stop offset=".45" stop-color="#f2f5f7"/><stop offset="1" stop-color="#9aa6b0"/></linearGradient></defs>
      <ellipse cx="0" cy="118" rx="112" ry="13" fill="#000" opacity=".28"/>
      <rect x="-30" y="48" width="60" height="62" rx="5" fill="url(#${id}m)" stroke="#6f7b86" stroke-width="2"/><rect x="-20" y="62" width="40" height="10" rx="2" fill="#2b323a"/><rect x="-20" y="80" width="40" height="10" rx="2" fill="#2b323a"/>
      <rect x="-104" y="-70" width="208" height="130" rx="30" fill="url(#${id})" stroke="${dk(c, .45)}" stroke-width="2"/>
      <rect x="-96" y="-63" width="192" height="58" rx="24" fill="#fff" opacity=".2"/>
      <circle cx="68" cy="-34" r="6" fill="#d9ff7a"/><circle cx="68" cy="-34" r="11" fill="#d9ff7a" opacity=".25"/>
      <path d="M-56 -8c18-22 46-22 64 0M-42 6c12-14 30-14 42 0" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="7" stroke-linecap="round" transform="translate(-6 8) scale(.9)"/><circle cx="-14" cy="28" r="5" fill="#fff" fill-opacity=".8"/></g>`;
  }
  function art(kind, c) {
    c = /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#8e98a6';
    let b = '';
    if (kind === 'front') b = dongle(c, 200, 170, 1.15);
    else if (kind === 'side') b = `<g transform="translate(200 175)"><ellipse cx="0" cy="124" rx="120" ry="12" fill="#000" opacity=".28"/><rect x="-118" y="-48" width="236" height="82" rx="26" fill="${c}" stroke="${dk(c, .45)}" stroke-width="2"/><rect x="-108" y="-42" width="216" height="32" rx="16" fill="#fff" opacity=".22"/><rect x="118" y="-20" width="46" height="38" rx="4" fill="#cfd6dc" stroke="#6f7b86" stroke-width="2"/><rect x="128" y="-12" width="30" height="7" rx="2" fill="#2b323a"/><rect x="128" y="2" width="30" height="7" rx="2" fill="#2b323a"/><circle cx="-84" cy="-8" r="5" fill="#d9ff7a"/></g>`;
    else if (kind === 'install') b = `<g font-family="Plus Jakarta Sans,sans-serif" font-weight="700" font-size="15" fill="#e6eeff" text-anchor="middle"><rect x="40" y="40" width="190" height="120" rx="14" fill="#0b1240" stroke="#8fa5ff" stroke-opacity=".6" stroke-width="3"/><rect x="54" y="54" width="38" height="38" rx="9" fill="#34c759"/><rect x="100" y="54" width="38" height="38" rx="9" fill="#f0426a"/><rect x="146" y="54" width="38" height="38" rx="9" fill="#3f77d6"/><rect x="54" y="100" width="130" height="10" rx="5" fill="#fff" opacity=".18"/><rect x="54" y="120" width="90" height="10" rx="5" fill="#fff" opacity=".12"/><text x="135" y="188">Écran de la voiture</text>
      <path d="M135 162v40" stroke="#b8f02a" stroke-width="4" stroke-dasharray="2 8" stroke-linecap="round"/>${dongle(c, 135, 262, .42)}<text x="135" y="372">Adaptateur branché</text>
      <g transform="translate(300 230)"><rect x="-34" y="-62" width="68" height="124" rx="14" fill="#161d4d" stroke="#cfd8ff" stroke-width="3"/><rect x="-27" y="-50" width="54" height="94" rx="6" fill="#2a3a8c"/><circle cx="0" cy="52" r="3.5" fill="#cfd8ff"/></g><text x="300" y="320">Téléphone</text>
      <path d="M172 262c24-12 60-12 84 0M178 276c20-8 48-8 68 0" fill="none" stroke="#b8f02a" stroke-width="5" stroke-linecap="round" opacity=".9" transform="translate(0 -14)"/></g>`;
    else b = `<g font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="17" fill="#e6eeff" text-anchor="middle">${dongle('#8e98a6', 90, 190, .42)}${dongle('#2f6df0', 200, 190, .42)}${dongle('#ff7a1a', 310, 190, .42)}<text x="90" y="300">Gris</text><text x="200" y="300">Bleu</text><text x="310" y="300">Orange</text></g>`;
    const lab = { front: 'Vue de face', side: 'Vue de profil', install: 'Schéma de branchement', colors: 'Les trois coloris' }[kind] || '';
    return `<svg viewBox="0 0 400 400" role="img" aria-label="Visuel illustratif : mini dongle, ${lab}">${b}</svg>`;
  }
  const ART_KINDS = ['front', 'side', 'install', 'colors'];

  /* ---------- données ---------- */
  const S = { mode: 'seed', setup: false, error: null, loaded: false, cats: [], prods: [], vars: [], set: {}, priv: {}, vpriv: {} };
  const norm = () => {
    S.prods.forEach(p => { ['features', 'specs', 'advantages', 'faq', 'images'].forEach(k => { if (!Array.isArray(p[k])) p[k] = []; }); p.price_cents = +p.price_cents || 0; });
    S.vars.forEach(v => { v.price_delta_cents = +v.price_delta_cents || 0; v.available = v.available !== false; });
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  function fromSeed() { S.cats = clone(SEED.categories); S.prods = clone(SEED.products); S.vars = clone(SEED.variants); S.set = clone(SEED.settings || {}); S.priv = {}; S.vpriv = {}; }
  function localLoad() {
    let d = null; try { d = JSON.parse(localStorage.getItem(LS_DATA)); } catch (e) {}
    if (d && Array.isArray(d.prods)) { Object.assign(S, { cats: d.cats || [], prods: d.prods, vars: d.vars || [], set: d.set || {}, priv: d.priv || {}, vpriv: d.vpriv || {} }); } else fromSeed();
  }
  function localSave() { try { localStorage.setItem(LS_DATA, JSON.stringify({ cats: S.cats, prods: S.prods, vars: S.vars, set: S.set, priv: S.priv, vpriv: S.vpriv })); return true; } catch (e) { return false; } }
  async function load() {
    S.error = null; S.setup = false;
    if (cloud()) {
      try {
        const [c, p, v, st] = await Promise.all([
          DMCloud.rest('/shop_categories?select=*&order=sort_order.asc,name.asc'),
          DMCloud.rest('/shop_products?select=*&order=sort_order.asc,created_at.asc'),
          DMCloud.rest('/shop_variants?select=*&order=sort_order.asc'),
          DMCloud.rest('/shop_settings?select=key,value')]);
        S.cats = c || []; S.prods = p || []; S.vars = v || []; S.set = {}; (st || []).forEach(r => { S.set[r.key] = r.value; });
        S.mode = 'cloud';
      } catch (e) {
        S.setup = e.status === 404 || /schema cache|relation|does not exist/i.test(e.message || '');
        S.error = e.message; S.mode = 'seed'; fromSeed();
      }
    } else { S.mode = 'local'; localLoad(); }
    norm(); S.loaded = true;
  }
  const vis = () => S.prods.filter(p => p.visible !== false);
  const catOf = p => S.cats.find(c => c.id === p.category_id);
  const varsOf = p => S.vars.filter(v => v.product_id === p.id).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  const priceOf = (p, v) => p.price_cents + (v ? v.price_delta_cents : 0);
  const maxQty = () => Math.max(1, Math.min(99, +S.set.max_qty || 10));
  const canBuy = (p, v) => p.availability === 'in_stock' && (!v || v.available);

  /* ---------- visuels d'un produit ---------- */
  function gallery(p, v) {
    const real = (p.images || []).filter(i => okImg(i.url));
    if (real.length) return real.map(i => ({ url: okImg(i.url), alt: i.alt || p.title, vid: i.variant_id || null }));
    const col = v && v.color_hex || (varsOf(p)[0] || {}).color_hex || '#8e98a6';
    return ART_KINDS.map(k => ({ art: k, color: col, alt: 'Visuel illustratif' }));
  }
  const alphaCls = u => /^data:image\/(png|webp)|\.(png|webp)([?#]|$)/i.test(String(u || '')) ? ' class="alpha"' : '';   // formats pouvant être transparents : jamais rognés
  const imgHtml = (im, eager) => im.art ? `<div class="sh-art">${art(im.art, im.color)}<i class="sh-ill">Visuel illustratif</i></div>` : `<img${alphaCls(im.url)} src="${esc(im.url)}" alt="${esc(im.alt)}" ${eager ? '' : 'loading="lazy" '}decoding="async" draggable="false">`;
  const cardImg = p => { const g = gallery(p, varsOf(p)[0]); const v0 = varsOf(p)[0]; const im = (v0 && v0.image_url && okImg(v0.image_url)) ? { url: okImg(v0.image_url), alt: p.title } : g[0]; return imgHtml(im); };

  /* ---------- panier (démonstration, conservé dans le navigateur) ---------- */
  let cart = [];
  try { cart = (JSON.parse(localStorage.getItem(LS_CART)) || []).filter(l => l && l.pid && l.q > 0).map(l => ({ pid: String(l.pid), vid: l.vid ? String(l.vid) : null, q: Math.min(99, Math.max(1, Math.floor(+l.q) || 1)) })); } catch (e) { cart = []; }
  const cartSave = () => { try { localStorage.setItem(LS_CART, JSON.stringify(cart)); } catch (e) {} badge(); };
  const count = () => cart.reduce((n, l) => n + l.q, 0);
  function lines() {
    return cart.map((l, i) => { const p = S.prods.find(x => x.id === l.pid), v = p && l.vid ? S.vars.find(x => x.id === l.vid) : null; if (!p) return null; const unit = priceOf(p, v), ok = p.visible !== false && canBuy(p, v); return { i, p, v, q: l.q, unit, total: unit * l.q, ok }; }).filter(Boolean);
  }
  const subtotal = () => lines().filter(l => l.ok).reduce((n, l) => n + l.total, 0);
  function addLine(pid, vid, q) {
    const l = cart.find(x => x.pid === pid && x.vid === (vid || null));
    if (l) l.q = Math.min(maxQty(), l.q + q); else cart.push({ pid, vid: vid || null, q: Math.min(maxQty(), q) });
    cartSave();
  }
  function badge() { return; const n = count(); $$('.sh-badge,.shopbag .sh-badge').forEach(b => { b.textContent = n > 99 ? '99+' : n; b.hidden = !n; }); const sb = $('.shopbag'); if (sb) sb.setAttribute('aria-label', n ? `Panier : ${n} article${n > 1 ? 's' : ''}` : 'Boutique'); }
  addEventListener('storage', e => { if (e.key === LS_CART) { try { cart = JSON.parse(e.newValue) || []; } catch (x) { cart = []; } badge(); if (isOpen() && /panier|commande/.test(location.hash)) route(); } });

  /* ---------- structure de la page ---------- */
  const layer = document.createElement('div');
  layer.id = 'shop'; layer.className = 'shop'; layer.hidden = true; layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', 'Boutique Dashmade');
  layer.innerHTML = `<header class="sh-top"><div class="sh-bar">
      <button class="sh-icon" data-act="exit" aria-label="Retour au site Dashmade">${IC.back}</button>
      <a class="sh-brand" href="#boutique">Dashmade<b>Boutique</b></a>
      <nav class="sh-nav" aria-label="Boutique"><a href="#boutique" data-nav="accueil">Accueil</a><a href="#boutique/catalogue" data-nav="catalogue">Catalogue</a></nav>
      <button class="sh-icon" data-act="search" aria-label="Rechercher">${IC.search}</button>
      <button class="sh-icon sh-cartbtn" data-act="cart" aria-label="Panier">${IC.bag}<span class="sh-badge" hidden>0</span></button>
    </div></header><main class="sh-main" id="shMain" tabindex="-1"></main><div class="sh-toast" id="shToast" role="status" aria-live="polite"></div><div id="shModal"></div>`;
  document.body.appendChild(layer);
  const main = $('#shMain', layer);
  const stage = $('#stage');
  if (stage) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'shopbag'; b.setAttribute('aria-label', 'Boutique');
    b.innerHTML = IC.bag + '<span class="sh-badge" hidden>0</span>'; stage.appendChild(b);
    b.addEventListener('click', () => open(count() ? '#boutique/panier' : '#boutique'));
  }
  badge();

  /* ---------- routeur (hash : #boutique, #boutique/catalogue, #boutique/produit/<slug>, #boutique/panier, #boutique/commande) ---------- */
  let siteHash = '', cur = null;
  const isOpen = () => !layer.hidden;
  const parse = () => { return null; /* catalogue retiré : une seule fiche produit dans l'app */ const h = location.hash.replace(/^#/, ''); if (!/^boutique(\/|\?|$)/.test(h)) return null; const [path, qs] = h.split('?'); const seg = path.split('/'); return { view: seg[1] || 'accueil', arg: decodeURIComponent(seg[2] || ''), q: new URLSearchParams(qs || '') }; };
  function open(hash) { if (window.DMGoShop) return window.DMGoShop();
    if (!isOpen()) { siteHash = /^#etape-/.test(location.hash) ? location.hash : ''; }
    layer.hidden = false; document.documentElement.classList.add('shop-on');
    hash = hash || '#boutique';
    if (location.hash === hash) route(); else location.hash = hash;
    if (!S.loaded) load().then(() => { if (isOpen()) route(); });
  }
  function close() {
    if (!isOpen()) return; layer.hidden = true; document.documentElement.classList.remove('shop-on'); $('#shModal').innerHTML = '';
    try { history.replaceState(null, '', siteHash || location.pathname + location.search); } catch (e) {}
  }
  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
  addEventListener('hashchange', () => { const r = parse(); if (r) { if (!isOpen()) { layer.hidden = false; document.documentElement.classList.add('shop-on'); if (!S.loaded) load().then(() => route()); } route(); } else if (isOpen()) { layer.hidden = true; document.documentElement.classList.remove('shop-on'); } });

  function route() {
    const r = parse() || { view: 'accueil', arg: '', q: new URLSearchParams() }; cur = r;
    $$('.sh-nav a', layer).forEach(a => a.setAttribute('aria-current', a.dataset.nav === r.view || (r.view === 'produit' && a.dataset.nav === 'catalogue') ? 'page' : 'false'));
    if (!S.loaded) { main.innerHTML = '<div class="sh-wrap"><div class="sh-skel"></div><div class="sh-skel"></div></div>'; return; }
    unobserve();
    const V = { accueil: vHome, catalogue: vCatalog, produit: vProduct, panier: vCart, commande: vCheckout }[r.view] || vHome;
    V(r); badge(); layer.scrollTop = 0; main.scrollTop = 0;
    if (r.view !== 'produit') { const L = document.getElementById('dmLdProduct'); if (L) L.remove(); const md = document.querySelector('meta[name=description]'); if (md && md.dataset.o) md.content = md.dataset.o; }
    if (r.view !== 'produit') document.title = ({ accueil: 'Boutique', catalogue: 'Catalogue', produit: 'Produit', panier: 'Panier', commande: 'Validation' }[r.view] || 'Boutique') + ' — Dashmade';
  }

  const notice = () => S.mode === 'seed' && S.setup ? '' : '';
  const demoBar = '<p class="sh-demo">Boutique en mode démonstration : la commande en ligne sera prochainement disponible. Aucun paiement n\'est possible pour le moment.</p>';

  /* ---------- cartes produit ---------- */
  function card(p) {
    const vs = varsOf(p), v0 = vs[0], pr = priceOf(p, null), cat = catOf(p);
    const badges = [p.featured ? '<i class="sh-tag">En avant</i>' : '', p.availability !== 'in_stock' ? `<i class="sh-tag off">${AV[p.availability]}</i>` : ''].join('');
    return `<a class="sh-card" href="#boutique/produit/${encodeURIComponent(p.slug)}" aria-label="${esc(p.title)}, ${money(pr)}">
      <span class="sh-cimg">${cardImg(p)}${badges ? `<span class="sh-tags">${badges}</span>` : ''}</span>
      <span class="sh-cbody">${cat ? `<small>${esc(cat.name)}</small>` : ''}<b>${esc(p.title)}</b>
      <span class="sh-cfoot"><span class="sh-price">${vs.length > 1 && vs.some(v => v.price_delta_cents) ? 'dès ' : ''}${money(pr)}${p.compare_at_cents > pr ? `<s>${money(p.compare_at_cents)}</s>` : ''}</span>
      <span class="sh-dots" aria-label="${vs.length} coloris">${vs.slice(0, 5).map(v => `<i style="--c:${esc(v.color_hex || '#999')}" title="${esc(v.name)}"></i>`).join('')}</span></span></span></a>`;
  }

  /* ---------- accueil ---------- */
  function vHome() {
    const ps = vis(), feat = ps.filter(p => p.featured), list = (feat.length ? feat : ps).slice(0, 4);
    const hero = ps.find(p => p.featured) || ps[0];
    const cats = S.cats.filter(c => c.visible !== false && ps.some(p => p.category_id === c.id));
    main.innerHTML = `<div class="sh-wrap">
      <section class="sh-hero"><div class="sh-hero-t"><span class="sh-eyebrow">Dashmade Boutique</span>
        <h1><span>${esc((S.set.hero_title || 'Accessoires pour CarPlay').split(' ').slice(0, -1).join(' ') || 'Accessoires')}</span> <em>${esc((S.set.hero_title || 'Accessoires pour CarPlay').split(' ').slice(-1)[0])}</em></h1>
        <p>${esc(S.set.hero_text || 'Une sélection ciblée pour le tableau de bord connecté.')}</p>
        <div class="sh-cta"><a class="sh-btn" href="#boutique/catalogue">Voir le catalogue</a>${hero ? `<a class="sh-btn ghost" href="#boutique/produit/${encodeURIComponent(hero.slug)}">Découvrir ${esc(hero.title.length > 30 ? 'le produit vedette' : hero.title)}</a>` : ''}</div></div>
        <a class="sh-hero-v" ${hero ? `href="#boutique/produit/${encodeURIComponent(hero.slug)}"` : ''} aria-label="Produit en avant">${hero ? `<span class="sh-art-hero">${art('front', (varsOf(hero)[0] || {}).color_hex)}</span><i class="sh-ill">Visuel illustratif</i>` : ''}</a></section>
      ${ps.length ? `<section class="sh-sec"><div class="sh-sh"><h2>${feat.length ? 'En avant' : 'Nos produits'}</h2><a href="#boutique/catalogue">Tout voir ${IC.chev}</a></div><div class="sh-grid">${list.map(card).join('')}</div></section>` : `<section class="sh-sec"><p class="sh-empty">Le catalogue est vide pour le moment.</p></section>`}
      ${cats.length ? `<section class="sh-sec"><div class="sh-sh"><h2>Catégories</h2></div><div class="sh-cats">${cats.map(c => `<a class="sh-cat" href="#boutique/catalogue?cat=${encodeURIComponent(c.slug)}"><b>${esc(c.name)}</b><small>${esc(c.description || '')}</small><span>${ps.filter(p => p.category_id === c.id).length} produit${ps.filter(p => p.category_id === c.id).length > 1 ? 's' : ''} ${IC.chev}</span></a>`).join('')}</div></section>` : ''}
      <section class="sh-sec sh-why"><div><b>Sélection ciblée</b><p>Des accessoires choisis pour l'habitacle connecté, pas un catalogue sans fin.</p></div><div><b>Compatibilité claire</b><p>Les conditions de compatibilité sont indiquées sur chaque fiche, avant l'achat.</p></div><div><b>Pensé avec Dashmade</b><p>La boutique prolonge la personnalisation de votre CarPlay et de votre iPhone.</p></div></section>
      ${demoBar}${legal()}</div>`;
  }
  const legal = () => '<p class="sh-legal">CarPlay est une marque d\'Apple Inc. Android Auto est une marque de Google LLC. Visuels illustratifs : les photos réelles du produit seront ajoutées par la boutique.</p>';

  /* ---------- catalogue ---------- */
  function vCatalog(r) {
    const ps = vis(), q = r.q;
    const st = { cat: q.get('cat') || '', q: q.get('q') || '', sort: q.get('sort') || 'featured', color: q.get('color') || '', stock: q.get('stock') === '1', max: +q.get('max') || 0 };
    const colors = [...new Map(S.vars.filter(v => ps.some(p => p.id === v.product_id)).map(v => [v.name, v.color_hex])).entries()];
    const prices = ps.map(p => priceOf(p, null)), pmax = Math.max(0, ...prices), pmin = Math.min(...(prices.length ? prices : [0]));
    const cats = S.cats.filter(c => c.visible !== false && ps.some(p => p.category_id === c.id));
    main.innerHTML = `<div class="sh-wrap"><div class="sh-sh"><h1 class="sh-h1">Catalogue</h1><span class="sh-count" id="shCount" aria-live="polite"></span></div>
      <div class="sh-tools"><label class="sh-search">${IC.search}<span class="sr">Rechercher un produit</span><input id="shQ" type="search" placeholder="Rechercher un produit, une couleur…" value="${esc(st.q)}" autocomplete="off"></label>
        <label class="sh-sort"><span class="sr">Trier par</span><select id="shSort"><option value="featured">Pertinence</option><option value="price-asc">Prix croissant</option><option value="price-desc">Prix décroissant</option><option value="new">Nouveautés</option></select></label></div>
      <div class="sh-chips" id="shChips"><button type="button" data-cat="" aria-pressed="${!st.cat}">Tout</button>${cats.map(c => `<button type="button" data-cat="${esc(c.slug)}" aria-pressed="${st.cat === c.slug}">${esc(c.name)}</button>`).join('')}</div>
      <details class="sh-filters" ${st.color || st.stock || st.max ? 'open' : ''}><summary>${IC.filter} Filtres</summary><div class="sh-fbody">
        ${colors.length ? `<fieldset><legend>Couleur</legend><div class="sh-sw">${colors.map(([n, h]) => `<button type="button" class="sh-swb" data-color="${esc(n)}" aria-pressed="${st.color === n}" title="${esc(n)}"><i style="--c:${esc(h || '#999')}"></i>${esc(n)}</button>`).join('')}</div></fieldset>` : ''}
        <fieldset><legend>Disponibilité</legend><label class="sh-check"><input type="checkbox" id="shStock" ${st.stock ? 'checked' : ''}> En stock uniquement</label></fieldset>
        ${pmax > pmin ? `<fieldset><legend>Prix maximum : <b id="shMaxV">${money(st.max || pmax)}</b></legend><input type="range" id="shMax" min="${pmin}" max="${pmax}" step="100" value="${st.max || pmax}"></fieldset>` : ''}
        <button type="button" class="sh-link" id="shReset">Réinitialiser les filtres</button></div></details>
      <div class="sh-grid" id="shGrid"></div>${demoBar}${legal()}</div>`;
    $('#shSort').value = st.sort;
    const apply = (push) => {
      let l = ps.filter(p => { const c = catOf(p); if (st.cat && !(c && c.slug === st.cat)) return false; if (st.stock && p.availability !== 'in_stock') return false; if (st.max && priceOf(p, null) > st.max) return false;
        if (st.color && !varsOf(p).some(v => v.name === st.color)) return false;
        if (st.q) { const hay = [p.title, p.subtitle, p.description, (p.features || []).join(' '), varsOf(p).map(v => v.name).join(' '), c ? c.name : ''].join(' ').toLowerCase(); if (!st.q.toLowerCase().split(/\s+/).every(w => hay.includes(w))) return false; }
        return true; });
      const cmp = { 'price-asc': (a, b) => priceOf(a, null) - priceOf(b, null), 'price-desc': (a, b) => priceOf(b, null) - priceOf(a, null), new: (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')), featured: (a, b) => (b.featured - a.featured) || ((a.sort_order || 0) - (b.sort_order || 0)) }[st.sort] || (() => 0);
      l.sort(cmp);
      $('#shGrid').innerHTML = l.length ? l.map(card).join('') : `<div class="sh-empty"><b>Aucun produit ne correspond.</b><p>Modifiez la recherche ou réinitialisez les filtres.</p></div>`;
      $('#shCount').textContent = l.length + ' produit' + (l.length > 1 ? 's' : '');
      $$('#shChips button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === st.cat)); $$('[data-color]').forEach(b => b.setAttribute('aria-pressed', b.dataset.color === st.color));
      const u = new URLSearchParams(); if (st.cat) u.set('cat', st.cat); if (st.q) u.set('q', st.q); if (st.sort !== 'featured') u.set('sort', st.sort); if (st.color) u.set('color', st.color); if (st.stock) u.set('stock', '1'); if (st.max && st.max < pmax) u.set('max', st.max);
      try { history.replaceState(null, '', '#boutique/catalogue' + (u.toString() ? '?' + u : '')); } catch (e) {}
    };
    let t = null;
    $('#shQ').addEventListener('input', e => { st.q = e.target.value.trim(); clearTimeout(t); t = setTimeout(apply, 160); });
    $('#shSort').addEventListener('change', e => { st.sort = e.target.value; apply(); });
    $('#shChips').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (b) { st.cat = b.dataset.cat; apply(); } });
    $$('[data-color]').forEach(b => b.addEventListener('click', () => { st.color = st.color === b.dataset.color ? '' : b.dataset.color; apply(); }));
    const sk = $('#shStock'); if (sk) sk.addEventListener('change', () => { st.stock = sk.checked; apply(); });
    const mx = $('#shMax'); if (mx) mx.addEventListener('input', () => { st.max = +mx.value >= pmax ? 0 : +mx.value; $('#shMaxV').textContent = money(+mx.value); apply(); });
    $('#shReset').addEventListener('click', () => { Object.assign(st, { cat: '', q: '', color: '', stock: false, max: 0, sort: 'featured' }); $('#shQ').value = ''; $('#shSort').value = 'featured'; if (sk) sk.checked = false; if (mx) { mx.value = pmax; $('#shMaxV').textContent = money(pmax); } apply(); });
    apply();
    if (r.q.get('focus')) $('#shQ').focus();
  }

  /* ---------- fiche produit ---------- */
  let io = null; const unobserve = () => { if (io) { io.disconnect(); io = null; } };
  let PS = { vid: null, qty: 1, i: 0 };
  function vProduct(r) {
    const p = vis().find(x => x.slug === r.arg);
    if (!p) { main.innerHTML = `<div class="sh-wrap"><div class="sh-empty"><b>Produit introuvable.</b><p>Il a peut-être été retiré ou masqué.</p><a class="sh-btn" href="#boutique/catalogue">Retour au catalogue</a></div></div>`; return; }
    const vs = varsOf(p); if (!PS.pid || PS.pid !== p.id) PS = { pid: p.id, vid: (vs.find(v => v.available) || vs[0] || {}).id || null, qty: 1, i: 0 };
    drawProduct(p);
  }
  /* SEO de la fiche : titre, description, données structurées Product + FAQ (prix et disponibilité du coloris choisi) */
  function seo(p, v, pr) {
    const img = (gallery(p, v).find(i => i.url) || {}).url, desc = ((p.subtitle ? p.subtitle + '. ' : '') + String(p.description || '').split(/\n{2,}/)[0]).slice(0, 300), md = document.querySelector('meta[name=description]');
    document.title = p.title + ' | Dashmade'; if (md) { md.dataset.o = md.dataset.o || md.content; md.content = desc; }
    const ld = [{ '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: desc, sku: p.sku || undefined, brand: { '@type': 'Brand', name: 'Dashmade' }, image: img ? [new URL(img, location.href).href] : undefined, offers: { '@type': 'Offer', url: location.href, priceCurrency: p.currency || 'EUR', price: (pr / 100).toFixed(2), availability: 'https://schema.org/' + (canBuy(p, v) ? 'InStock' : 'OutOfStock'), itemCondition: 'https://schema.org/NewCondition' } }];
    if (p.faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
    let sc = document.getElementById('dmLdProduct'); if (!sc) { sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.id = 'dmLdProduct'; document.head.appendChild(sc); } sc.textContent = JSON.stringify(ld);
  }
  function drawProduct(p) {
    const vs = varsOf(p), v = vs.find(x => x.id === PS.vid) || null, g = gallery(p, v), cat = catOf(p), buyable = canBuy(p, v), pr = priceOf(p, v);
    PS.i = Math.min(PS.i, g.length - 1); seo(p, v, pr);
    const label = p.availability !== 'in_stock' ? AV[p.availability] : (v && !v.available ? 'Coloris indisponible' : null);
    main.innerHTML = `<div class="sh-wrap sh-pdp">
      <nav class="sh-crumb" aria-label="Fil d'Ariane"><a href="#boutique">Boutique</a> ${IC.chev} <a href="#boutique/catalogue${cat ? '?cat=' + encodeURIComponent(cat.slug) : ''}">${esc(cat ? cat.name : 'Catalogue')}</a></nav>
      <div class="sh-pgrid"><section class="sh-gal" aria-label="Galerie"><div class="sh-gmain" id="shG" tabindex="0" aria-roledescription="carrousel">${imgHtml(g[PS.i], true)}${g.length > 1 ? `<button class="sh-gnav l" data-act="gprev" aria-label="Image précédente">${IC.back}</button><button class="sh-gnav r" data-act="gnext" aria-label="Image suivante">${IC.chev}</button>` : ''}<span class="sh-gpos">${PS.i + 1} / ${g.length}</span></div>
        ${g.length > 1 ? `<div class="sh-thumbs">${g.map((im, i) => `<button type="button" data-i="${i}" aria-label="Image ${i + 1}" aria-pressed="${i === PS.i}">${im.art ? art(im.art, im.color) : `<img src="${esc(im.url)}" alt="" loading="lazy">`}</button>`).join('')}</div>` : ''}</section>
      <section class="sh-info"><h1 class="sh-pt">${esc(p.title)}</h1>${p.subtitle ? `<p class="sh-sub">${esc(p.subtitle)}</p>` : ''}
        <div class="sh-prow"><span class="sh-price big" id="shP">${money(pr)}${p.compare_at_cents > pr ? `<s>${money(p.compare_at_cents)}</s>` : ''}</span><span class="sh-av ${p.availability === 'in_stock' && (!v || v.available) ? 'ok' : 'off'}">${esc(label || AV.in_stock)}</span></div>
        ${vs.length ? `<fieldset class="sh-var"><legend>Couleur : <b>${esc(v ? v.name : '')}</b></legend><div class="sh-vs" role="radiogroup" aria-label="Couleur">${vs.map(x => `<button type="button" class="sh-vb${x.available ? '' : ' na'}" role="radio" aria-checked="${x.id === PS.vid}" data-vid="${esc(x.id)}" aria-label="${esc(x.name)}${x.available ? '' : ' (indisponible)'}"><i style="--c:${esc(x.color_hex || '#999')}"></i><span>${esc(x.name)}</span></button>`).join('')}</div></fieldset>` : ''}
        <div class="sh-buy" id="shBuy"><div class="sh-qty" aria-label="Quantité"><button type="button" data-act="qminus" aria-label="Moins">${IC.minus}</button><output id="shQty" aria-live="polite">${PS.qty}</output><button type="button" data-act="qplus" aria-label="Plus">${IC.plus}</button></div>
          <button type="button" class="sh-btn" data-act="add" ${buyable ? '' : 'disabled'}>${buyable ? 'Ajouter au panier' : esc(label || 'Indisponible')}</button></div>
        <button type="button" class="sh-btn dark" data-act="buynow" ${buyable ? '' : 'disabled'}>Acheter maintenant</button>
        <p class="sh-note">${IC.lock} Commande en ligne prochainement disponible : le panier est une démonstration, aucun paiement n'est déclenché.</p>
        ${p.compatibility ? `<div class="sh-compat"><span>${IC.warn}</span><div><b>Compatibilité importante</b>${paras(p.compatibility.split(/\n{2,}/)[0])}<a href="#" data-act="tocompat">Voir les détails</a></div></div>` : ''}
      </section></div>
      <div class="sh-blocks">
        <section class="sh-blk"><h2>Présentation</h2>${paras(p.description)}${p.features.length ? `<ul class="sh-feat">${p.features.map(f => `<li>${IC.check}${esc(f)}</li>`).join('')}</ul>` : ''}</section>
        ${p.specs.length ? `<section class="sh-blk"><h2>Caractéristiques techniques</h2><dl class="sh-specs">${p.specs.map(s => `<div><dt>${esc(s.k)}</dt><dd>${esc(s.v)}</dd></div>`).join('')}</dl></section>` : ''}
        ${p.compatibility ? `<section class="sh-blk sh-cblk" id="shCompat"><h2>Compatibilité</h2><div class="sh-compat static"><span>${IC.warn}</span><div>${paras(p.compatibility)}</div></div></section>` : ''}
        ${p.advantages.length ? `<section class="sh-blk wide"><h2>Les avantages</h2><div class="sh-adv">${p.advantages.map(a => `<div><b>${esc(a.t)}</b><p>${esc(a.d)}</p></div>`).join('')}</div></section>` : ''}
        ${p.faq.length ? `<section class="sh-blk wide"><h2>Questions fréquentes</h2><div class="sh-faq">${p.faq.map(f => `<details><summary>${esc(f.q)}${IC.chev}</summary><p>${esc(f.a)}</p></details>`).join('')}</div></section>` : ''}
      </div>${legal()}</div>
      <div class="sh-sticky" id="shSticky" hidden><div><b>${esc(p.title.length > 34 ? p.title.slice(0, 33) + '…' : p.title)}</b><span class="sh-price" id="shSP">${money(pr)}</span></div><button type="button" class="sh-btn" data-act="add" ${buyable ? '' : 'disabled'}>${buyable ? 'Ajouter au panier' : 'Indisponible'}</button></div>`;
    unobserve();
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(es => { $('#shSticky').hidden = es[0].isIntersecting || !buyable; }, { threshold: 0 }); io.observe($('#shBuy')); }
    swipe($('#shG'), d => stepImg(p, d));
  }
  function stepImg(p, d) { const v = varsOf(p).find(x => x.id === PS.vid), g = gallery(p, v); PS.i = (PS.i + d + g.length) % g.length; drawProduct(p); }
  function swipe(el, fn) { let x0 = null, y0 = 0; el.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; }); el.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) fn(dx < 0 ? 1 : -1); }); el.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') fn(-1); else if (e.key === 'ArrowRight') fn(1); }); }
  function pickVariant(p, vid) {
    PS.vid = vid; const v = varsOf(p).find(x => x.id === vid), g = gallery(p, v);
    let i = v ? g.findIndex(im => im.vid === vid) : -1;
    if (i < 0 && v && v.image_url) { i = (p.images || []).findIndex(im => im.url === v.image_url); }
    if (i >= 0) PS.i = i; else if (g[0] && g[0].art) PS.i = Math.min(PS.i, g.length - 1);
    drawProduct(p); const b = $(`[data-vid="${CSS.escape(vid)}"]`); if (b) b.focus();
  }

  /* ---------- panier ---------- */
  const lineThumb = l => { const g = gallery(l.p, l.v), im = (l.v && l.v.image_url && okImg(l.v.image_url)) ? { url: okImg(l.v.image_url), alt: '' } : g[0]; return im.art ? art(im.art, im.color) : `<img src="${esc(im.url)}" alt="">`; };
  function vCart() {
    const L = lines(), sub = subtotal(), n = count();
    if (!L.length) { main.innerHTML = `<div class="sh-wrap"><div class="sh-empty big"><span class="sh-bigic">${IC.bag}</span><b>Votre panier est vide</b><p>Ajoutez un produit depuis le catalogue pour le retrouver ici.</p><a class="sh-btn" href="#boutique/catalogue">Découvrir le catalogue</a></div></div>`; return; }
    main.innerHTML = `<div class="sh-wrap"><div class="sh-sh"><h1 class="sh-h1">Panier</h1><span class="sh-count">${n} article${n > 1 ? 's' : ''}</span></div>${demoBar}
      <div class="sh-cgrid"><ul class="sh-lines">${L.map(l => `<li class="sh-line${l.ok ? '' : ' off'}" data-i="${l.i}"><a class="sh-lth" href="#boutique/produit/${encodeURIComponent(l.p.slug)}">${lineThumb(l)}</a>
        <div class="sh-lb"><a class="sh-lt" href="#boutique/produit/${encodeURIComponent(l.p.slug)}">${esc(l.p.title)}</a>${l.v ? `<span class="sh-lv"><i style="--c:${esc(l.v.color_hex || '#999')}"></i>${esc(l.v.name)}</span>` : ''}${l.ok ? '' : '<span class="sh-lw">Indisponible : non compté dans le total</span>'}<span class="sh-lu">${money(l.unit)}</span></div>
        <div class="sh-lq"><div class="sh-qty sm"><button type="button" data-act="lminus" aria-label="Diminuer la quantité de ${esc(l.p.title)}">${IC.minus}</button><output>${l.q}</output><button type="button" data-act="lplus" aria-label="Augmenter la quantité de ${esc(l.p.title)}">${IC.plus}</button></div><b class="sh-lt2">${money(l.total)}</b><button type="button" class="sh-rm" data-act="lrm" aria-label="Supprimer ${esc(l.p.title)} du panier">${IC.trash}</button></div></li>`).join('')}</ul>
        <aside class="sh-sum"><h2>Récapitulatif</h2><dl><div><dt>Sous-total</dt><dd id="shSub">${money(sub)}</dd></div><div><dt>Livraison</dt><dd class="mut">Calculée à l'ouverture des commandes</dd></div><div class="tot"><dt>Total</dt><dd id="shTot">${money(sub)}</dd></div></dl>
        <a class="sh-btn" href="#boutique/commande">Valider la commande</a><a class="sh-link" href="#boutique/catalogue">Continuer mes achats</a><button type="button" class="sh-link dng" data-act="lclear">Vider le panier</button></aside></div></div>`;
  }
  function vCheckout() {
    const L = lines().filter(l => l.ok), sub = subtotal();
    if (!L.length) { go('#boutique/panier'); return; }
    main.innerHTML = `<div class="sh-wrap sh-co"><div class="sh-sh"><h1 class="sh-h1">Validation de la commande</h1></div>
      <ol class="sh-steps" aria-label="Étapes"><li class="done">Panier</li><li class="now">Récapitulatif</li><li>Livraison</li><li>Paiement</li><li>Confirmation</li></ol>
      <div class="sh-demo strong">${IC.lock}<div><b>Interface de démonstration.</b> La commande en ligne sera prochainement disponible. Aucun paiement n'est demandé, aucune donnée n'est saisie ni enregistrée.</div></div>
      <div class="sh-cgrid"><div><section class="sh-blk"><h2>Votre sélection</h2><ul class="sh-mini">${L.map(l => `<li><span class="sh-lth">${lineThumb(l)}</span><span><b>${esc(l.p.title)}</b>${l.v ? `<small>${esc(l.v.name)} · quantité ${l.q}</small>` : `<small>Quantité ${l.q}</small>`}</span><b>${money(l.total)}</b></li>`).join('')}</ul></section>
        <section class="sh-blk dim"><h2>Livraison</h2><p>Bientôt disponible.</p></section><section class="sh-blk dim"><h2>Paiement sécurisé</h2><p>Bientôt disponible.</p></section></div>
        <aside class="sh-sum"><h2>Total</h2><dl><div><dt>Sous-total</dt><dd>${money(sub)}</dd></div><div><dt>Livraison</dt><dd class="mut">À définir</dd></div><div class="tot"><dt>Total</dt><dd>${money(sub)}</dd></div></dl><button type="button" class="sh-btn" data-act="validate">Valider la commande</button><a class="sh-link" href="#boutique/panier">Retour au panier</a></aside></div></div>`;
  }

  /* ---------- fenêtres et messages ---------- */
  function modal(title, html, foot) {
    const m = $('#shModal'); m.innerHTML = `<div class="sh-ov" data-act="mclose"><div class="sh-md" role="alertdialog" aria-modal="true" aria-labelledby="shMT"><h2 id="shMT">${esc(title)}</h2>${html}<div class="sh-mf">${foot || '<button type="button" class="sh-btn" data-act="mclose">Compris</button>'}</div></div></div>`;
    const b = $('.sh-mf .sh-btn', m); if (b) b.focus();
  }
  const mclose = () => { $('#shModal').innerHTML = ''; };
  function demoModal(p, v, q) {
    modal('Commande en ligne bientôt disponible', `${p ? `<div class="sh-mp"><span class="sh-lth">${lineThumb({ p, v })}</span><span><b>${esc(p.title)}</b><small>${v ? esc(v.name) + ' · ' : ''}quantité ${q}</small></span><b>${money(priceOf(p, v) * q)}</b></div>` : ''}<p>La boutique est en mode démonstration : la commande en ligne sera prochainement disponible.</p><p><b>Aucun paiement n'a été déclenché</b> et aucune commande n'a été enregistrée.</p>`);
  }
  let tt = null;
  function toast(msg, href, label) { const t = $('#shToast'); t.innerHTML = `<span>${IC.check}${esc(msg)}</span>${href ? `<a href="${href}">${esc(label)}</a>` : ''}`; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600); }

  /* ---------- actions ---------- */
  layer.addEventListener('click', e => {
    const a = e.target.closest('[data-act],[data-i],[data-vid]'); if (!a) return;
    if (a.dataset.act === 'mclose') { if (e.target === a || a.classList.contains('sh-btn')) mclose(); return; }
    const r = cur || {}, p = r.view === 'produit' ? vis().find(x => x.slug === r.arg) : null;
    if (a.dataset.vid && p) { pickVariant(p, a.dataset.vid); return; }
    if (a.dataset.i !== undefined && p && a.closest('.sh-thumbs')) { PS.i = +a.dataset.i; drawProduct(p); return; }
    const act = a.dataset.act, li = a.closest('.sh-line'), idx = li ? +li.dataset.i : -1;
    switch (act) {
      case 'exit': close(); break;
      case 'cart': go('#boutique/panier'); break;
      case 'search': go('#boutique/catalogue?focus=1'); setTimeout(() => { const q = $('#shQ'); if (q) q.focus(); }, 30); break;
      case 'gprev': if (p) stepImg(p, -1); break;
      case 'gnext': if (p) stepImg(p, 1); break;
      case 'qminus': PS.qty = Math.max(1, PS.qty - 1); $('#shQty').textContent = PS.qty; break;
      case 'qplus': PS.qty = Math.min(maxQty(), PS.qty + 1); $('#shQty').textContent = PS.qty; break;
      case 'add': { if (!p) break; const v = varsOf(p).find(x => x.id === PS.vid) || null; if (!canBuy(p, v)) break; addLine(p.id, v && v.id, PS.qty); toast('Ajouté au panier', '#boutique/panier', 'Voir le panier'); $$('.sh-cartbtn', layer).forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); $$('[data-act="add"]').forEach(b => { const t = b.textContent; b.textContent = 'Ajouté ✓'; setTimeout(() => { if (b.isConnected) b.textContent = t; }, 1400); }); break; }
      case 'buynow': { if (!p) break; const v = varsOf(p).find(x => x.id === PS.vid) || null; if (canBuy(p, v)) demoModal(p, v, PS.qty); break; }
      case 'tocompat': e.preventDefault(); { const c = $('#shCompat'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1600); } } break;
      case 'lplus': if (idx >= 0) { cart[idx].q = Math.min(maxQty(), cart[idx].q + 1); cartSave(); vCart(); const b = $(`.sh-line[data-i="${idx}"] [data-act="lplus"]`); if (b) b.focus(); } break;
      case 'lminus': if (idx >= 0) { cart[idx].q = Math.max(1, cart[idx].q - 1); cartSave(); vCart(); const b = $(`.sh-line[data-i="${idx}"] [data-act="lminus"]`); if (b) b.focus(); } break;
      case 'lrm': if (idx >= 0) { cart.splice(idx, 1); cartSave(); vCart(); } break;
      case 'lclear': if (confirm('Vider le panier ?')) { cart = []; cartSave(); vCart(); } break;
      case 'validate': demoModal(null); break;
    }
  });
  layer.addEventListener('click', e => { const a = e.target.closest('a[data-act="tocompat"]'); if (a) e.preventDefault(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen() && $('#shModal').innerHTML) { mclose(); e.stopPropagation(); } }, true);

  /* ---------- API ---------- */
  function admin(body, ctx) {
    body.innerHTML = '<p class="mini">Chargement de la gestion de la boutique…</p>';
    const mount = () => window.DMShopAdmin ? DMShopAdmin.mount(body, ctx, api) : (body.innerHTML = '<p class="todo">js/shop-admin.js introuvable.</p>');
    if (window.DMShopAdmin) return mount();
    const s = document.createElement('script'); s.src = 'js/shop-admin.js'; s.onload = mount; s.onerror = () => { body.innerHTML = '<p class="todo">Impossible de charger js/shop-admin.js.</p>'; }; document.head.appendChild(s);
  }
  const api = { gallery, imgHtml, canBuy, S, load, localSave, money, esc, okImg, art, priceOf, varsOf, cloud, clone, norm, LS_DATA, refresh() { badge(); if (isOpen()) route(); window.DMShopRedraw && DMShopRedraw(); }, seed: () => clone(SEED), openShop: open, closeShop: close };
  window.DMShop = { open, close, isOpen, admin, count, reload: async () => { await load(); badge(); if (isOpen()) route(); window.DMShopRedraw && DMShopRedraw(); }, _api: api };
  const r0 = parse(); if (r0) open(location.hash);
})();
