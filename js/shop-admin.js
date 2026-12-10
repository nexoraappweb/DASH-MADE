/* Dashmade Boutique : GESTION (espace admin). Chargé uniquement quand l'onglet « Gestion de la boutique » est ouvert.
   En ligne : lecture/écriture des tables shop_* avec la session admin (droits imposés par RLS, voir database/migrations/001_boutique.sql).
   Local : catalogue enregistré dans ce navigateur seulement (non protégé).
   Aucun paiement, aucune commande fournisseur : les champs fournisseur ne servent qu'à préparer la phase 2. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let api, body, ctx, view = 'list', draft = null, busy = false;
  const A = { cats: [], prods: [], vars: [], set: {}, priv: {}, vpriv: {}, setup: false, err: null };
  let uploaded = [], removed = [], orig = null;
  const esc = x => api.esc(x), money = c => api.money(c);
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/[x]/g, () => (Math.random() * 16 | 0).toString(16)));
  const cents = s => { const n = parseFloat(String(s == null ? '' : s).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? Math.round(n * 100) : null; };
  const euros = c => c == null ? '' : (c / 100).toFixed(2).replace('.', ',');
  const slugify = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  const autoPrice = (cost, coef) => cost == null || !(coef > 0) ? null : Math.round(cost * coef);
  const cloud = () => api.cloud();
  const rest = (p, o = {}) => DMCloud.rest(p, { auth: true, ...o });
  const up = (table, rows, conflict) => rest(`/${table}?on_conflict=${conflict}`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: rows });
  const PCOL = ['id', 'slug', 'category_id', 'sku', 'title', 'subtitle', 'description', 'features', 'specs', 'compatibility', 'advantages', 'faq', 'images', 'price_cents', 'compare_at_cents', 'currency', 'availability', 'featured', 'visible', 'sort_order'];
  const VCOL = ['id', 'product_id', 'name', 'color_hex', 'sku', 'price_delta_cents', 'image_url', 'available', 'sort_order'];
  const pick = (o, cols) => { const r = {}; cols.forEach(c => { r[c] = o[c] === undefined ? null : o[c]; }); return r; };

  /* ---------- chargement ---------- */
  async function loadAll() {
    A.err = null; A.setup = false;
    if (cloud()) {
      try {
        const [c, p, v, s, pp, vp] = await Promise.all(['shop_categories?select=*&order=sort_order.asc,name.asc', 'shop_products?select=*&order=sort_order.asc,created_at.asc', 'shop_variants?select=*&order=sort_order.asc', 'shop_settings?select=*', 'shop_product_private?select=*', 'shop_variant_private?select=*'].map(q => rest('/' + q)));
        A.cats = c || []; A.prods = p || []; A.vars = v || []; A.set = {}; (s || []).forEach(r => { A.set[r.key] = r.value; });
        A.priv = {}; (pp || []).forEach(r => { A.priv[r.product_id] = r; }); A.vpriv = {}; (vp || []).forEach(r => { A.vpriv[r.variant_id] = r; });
      } catch (e) { A.setup = e.status === 404 || /schema cache|relation|does not exist/i.test(e.message || ''); A.err = e.message; }
    } else { const S = api.S; A.cats = S.cats; A.prods = S.prods; A.vars = S.vars; A.set = S.set; A.priv = S.priv; A.vpriv = S.vpriv; }
    A.prods.forEach(p => { ['features', 'specs', 'advantages', 'faq', 'images'].forEach(k => { if (!Array.isArray(p[k])) p[k] = []; }); });
  }
  const refreshPublic = () => window.DMShop && DMShop.reload();
  const flush = () => { if (!cloud()) { if (!api.localSave()) alert("Stockage de l'appareil plein : supprime des photos puis réessaie."); } };
  const gc = urls => urls.forEach(u => { if (cloud() && u) DMCloud.remove(u).catch(() => {}); });
  const setBusy = (b, msg) => { busy = b; const s = $('#shAdmSt'); if (s) s.textContent = msg || ''; $$('button', body).forEach(x => { if (b) x.dataset.wasd = x.disabled ? '1' : '', x.disabled = true; else if (x.dataset.wasd !== undefined) { x.disabled = x.dataset.wasd === '1'; delete x.dataset.wasd; } }); };
  const fail = e => { setBusy(false); alert('Enregistrement impossible : ' + (e && e.message || e)); };

  /* ---------- écran principal ---------- */
  async function mount(b, c, a) {
    body = b; ctx = c || {}; api = a; view = 'list'; draft = null;
    body.innerHTML = '<p class="mini">Chargement…</p>';
    if (!cloud() && !api.S.loaded) await api.load();
    await loadAll(); draw();
  }
  const head = () => `<div class="row" style="margin-top:0">${[['list', 'Produits'], ['orders', 'Commandes'], ['cats', 'Catégories'], ['set', 'Réglages']].map(([k, n]) => `<button type="button" class="${view === k || (view === 'edit' && k === 'list') ? '' : 'g'}" data-v="${k}">${n}</button>`).join('')}</div>`;
  function banner() {
    let h = '';
    if (!cloud()) h += '<p class="todo"><b>Mode local, non sécurisé.</b> Le catalogue est enregistré dans ce navigateur seulement. Connecte Supabase pour une boutique partagée et protégée.</p>';
    if (A.setup) h += '<p class="todo"><b>Tables de la boutique absentes.</b> Dans Supabase › SQL Editor, exécute <code>database/migrations/001_boutique.sql</code> puis recharge cette page. En attendant, la boutique affiche le produit de départ.</p>';
    else if (A.err) h += `<p class="todo">Chargement impossible : ${esc(A.err)}</p>`;
    return h;
  }
  function draw() {
    if (A.setup || (A.err && cloud())) { body.innerHTML = banner(); return; }
    body.innerHTML = banner() + head() + '<div id="shAdmV"></div><p class="mini" id="shAdmSt" role="status"></p>';
    ({ list: drawList, orders: drawOrders, cats: drawCats, set: drawSet, edit: drawEdit }[view] || drawList)();
    $$('[data-v]', body).forEach(b => b.onclick = () => { if (busy) return; if (view === 'edit' && !confirmLeave()) return; cleanupDraft(); view = b.dataset.v; draw(); });
  }
  const V = () => $('#shAdmV');

  /* ---------- liste des produits ---------- */
  const thumb = p => { const im = (p.images || []).find(i => api.okImg(i.url)); return im ? `<img src="${esc(api.okImg(im.url))}" alt="">` : '<span class="shA-ph" aria-hidden="true">▣</span>'; };
  function drawList() {
    const ps = A.prods.slice().sort((a, b) => (b.featured - a.featured) || ((a.sort_order || 0) - (b.sort_order || 0)));
    V().innerHTML = `<div class="row"><button type="button" id="aNew">＋ Ajouter un produit</button><button type="button" class="g" id="aSee">Voir la boutique</button><button type="button" class="g" id="aExp">Exporter (JSON)</button></div>
      <ul class="cl">${ps.map(p => { const pr = A.priv[p.id], ma = pr && pr.supplier_cost_cents != null ? p.price_cents - pr.supplier_cost_cents : null; return `<li data-id="${esc(p.id)}"><span class="th">${thumb(p)}<b>${esc(p.title)}<small>${money(p.price_cents)}${ma != null ? ' · marge ' + money(ma) : ''} · ${A.vars.filter(v => v.product_id === p.id).length} coloris${p.visible === false ? ' · <i>masqué</i>' : ''}${p.availability !== 'in_stock' ? ' · ' + ({ out_of_stock: 'rupture', coming_soon: 'bientôt' })[p.availability] : ''}</small></b></span>
        <span class="ab"><button type="button" data-a="feat" aria-label="${p.featured ? 'Retirer de la mise en avant' : 'Mettre en avant'} ${esc(p.title)}" title="Mettre en avant">${p.featured ? '★' : '☆'}</button><button type="button" data-a="vis" aria-label="${p.visible === false ? 'Afficher' : 'Masquer'} ${esc(p.title)}" title="Masquer / afficher">${p.visible === false ? '○' : '●'}</button><button type="button" data-a="edit" aria-label="Modifier ${esc(p.title)}">✎</button><button type="button" data-a="del" aria-label="Supprimer ${esc(p.title)}">✕</button></span></li>`; }).join('') || '<li>Aucun produit.</li>'}</ul>
      <p class="mini">★ mis en avant · ● visible / ○ masqué temporairement (invisible pour les visiteurs). La marge affichée est la marge brute théorique (prix public − prix fournisseur).</p>`;
    $('#aNew').onclick = () => startEdit(null);
    $('#aSee').onclick = () => { (ctx.close || (() => {}))(); DMShop.open(); };
    $('#aExp').onclick = () => { const d = { exporte_le: new Date().toISOString(), categories: A.cats, produits: A.prods, variantes: A.vars, fournisseur_produits: A.priv, fournisseur_variantes: A.vpriv, reglages: A.set }; const bl = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'dashmade-boutique-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    $$('[data-a]', V()).forEach(b => b.onclick = async () => {
      if (busy) return; const p = A.prods.find(x => x.id === b.closest('li').dataset.id); if (!p) return;
      if (b.dataset.a === 'edit') return startEdit(p);
      if (b.dataset.a === 'del') return delProduct(p);
      const k = b.dataset.a === 'feat' ? 'featured' : 'visible', nv = k === 'featured' ? !p.featured : p.visible === false;
      setBusy(true, 'Enregistrement…');
      try { if (cloud()) await rest('/shop_products?id=eq.' + encodeURIComponent(p.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { [k]: nv } }); p[k] = nv; flush(); setBusy(false); await refreshPublic(); drawList(); } catch (e) { fail(e); }
    });
  }
  async function delProduct(p) {
    if (!confirm('Supprimer « ' + p.title + ' » et ses variantes ? Cette action est définitive.')) return;
    setBusy(true, 'Suppression…');
    try {
      if (cloud()) await rest('/shop_products?id=eq.' + encodeURIComponent(p.id), { method: 'DELETE' });
      const urls = (p.images || []).map(i => i.url); const vids = A.vars.filter(v => v.product_id === p.id).map(v => v.id);
      A.prods.splice(A.prods.indexOf(p), 1); for (let i = A.vars.length - 1; i >= 0; i--) if (A.vars[i].product_id === p.id) A.vars.splice(i, 1); delete A.priv[p.id]; vids.forEach(id => delete A.vpriv[id]);
      flush(); gc(urls); setBusy(false); await refreshPublic(); drawList();
    } catch (e) { fail(e); }
  }

  /* ---------- éditeur de produit ---------- */
  const blank = () => ({ id: uuid(), slug: '', category_id: (A.cats[0] || {}).id || null, sku: '', title: '', subtitle: '', description: '', features: [], specs: [], compatibility: '', advantages: [], faq: [], images: [], price_cents: 0, compare_at_cents: null, currency: 'EUR', availability: 'in_stock', featured: false, visible: true, sort_order: A.prods.length + 1, _new: true });
  const blankPriv = () => ({ supplier_name: '', supplier_product_id: '', supplier_url: '', supplier_cost_cents: null, coefficient: +A.set.default_coefficient || 2, price_mode: 'auto', supplier_shipping_info: '', notes: '' });
  function startEdit(p) {
    uploaded = []; removed = [];
    const base = p ? api.clone(p) : blank();
    draft = { p: base, priv: Object.assign(blankPriv(), p ? A.priv[p.id] || {} : {}), vars: (p ? A.vars.filter(v => v.product_id === p.id) : []).map(v => ({ ...api.clone(v), priv: Object.assign({ supplier_variant_id: '', supplier_sku: '', supplier_variant_label: '' }, A.vpriv[v.id] || {}) })), isNew: !p };
    if (!p) { draft.vars = [['Gris', '#8e98a6'], ['Bleu', '#2f6df0'], ['Orange', '#ff7a1a']].slice(0, 0); }
    orig = JSON.stringify(readSafe()); view = 'edit'; draw();
  }
  const readSafe = () => draft ? { p: draft.p, priv: draft.priv, vars: draft.vars } : null;
  const dirty = () => view === 'edit' && draft && (collect(), JSON.stringify(readSafe()) !== orig);
  const confirmLeave = () => !dirty() || confirm('Abandonner les modifications non enregistrées ?');
  function cleanupDraft() { if (draft && uploaded.length) gc(uploaded); uploaded = []; removed = []; draft = null; }
  const lines = t => String(t || '').split('\n').map(s => s.trim()).filter(Boolean);
  const block = t => String(t || '').trim().split(/\n{2,}/).filter(Boolean);
  function drawEdit() {
    const d = draft, p = d.p, pr = d.priv, auto = pr.price_mode !== 'manual';
    V().innerHTML = `<form id="shF" novalidate autocomplete="off">
      <p class="mini"><b>${d.isNew ? 'Nouveau produit' : 'Modification'}</b></p>
      <label>Titre commercial<input id="fT" maxlength="200" value="${esc(p.title)}" required></label>
      <label>Sous-titre<input id="fS" maxlength="240" value="${esc(p.subtitle)}"></label>
      <label>Adresse (slug)<input id="fSl" maxlength="120" value="${esc(p.slug)}" placeholder="auto d'après le titre"></label>
      <label>Catégorie<select id="fC"><option value="">Aucune</option>${A.cats.map(c => `<option value="${esc(c.id)}"${c.id === p.category_id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Référence interne<input id="fK" maxlength="60" value="${esc(p.sku || '')}"></label>
      <label>Description commerciale<textarea id="fD" rows="6" maxlength="6000">${esc(p.description)}</textarea></label>
      <p class="mini">Sépare les paragraphes par une ligne vide.</p>
      <label>Caractéristiques (une par ligne)<textarea id="fF" rows="5">${esc(p.features.join('\n'))}</textarea></label>
      <label>Fiche technique (une ligne = « Nom : valeur »)<textarea id="fSp" rows="5">${esc(p.specs.map(s => s.k + ' : ' + s.v).join('\n'))}</textarea></label>
      <label>Compatibilité<textarea id="fCo" rows="4" maxlength="3000">${esc(p.compatibility)}</textarea></label>
      <label>Avantages (une ligne = « Titre | détail »)<textarea id="fA" rows="5">${esc(p.advantages.map(a => a.t + ' | ' + a.d).join('\n'))}</textarea></label>
      <label>Questions fréquentes (question, puis réponse ; ligne vide entre deux questions)<textarea id="fQ" rows="8">${esc(p.faq.map(f => f.q + '\n' + f.a).join('\n\n'))}</textarea></label>
      <p class="mini"><b>Photos</b> (la première est l'image principale). Sans photo, des visuels illustratifs sont affichés.</p>
      <ul class="cl" id="fImgs">${p.images.map((im, i) => `<li><span class="th"><img src="${esc(api.okImg(im.url))}" alt=""><select data-ivar="${i}" aria-label="Coloris associé"><option value="">Tous coloris</option>${d.vars.map(v => `<option value="${esc(v.id)}"${im.variant_id === v.id ? ' selected' : ''}>${esc(v.name || 'Variante')}</option>`).join('')}</select></span><span class="ab"><button type="button" data-iu="${i}" aria-label="Monter">↑</button><button type="button" data-id="${i}" aria-label="Descendre">↓</button><button type="button" data-ix="${i}" aria-label="Supprimer la photo">✕</button></span></li>`).join('') || '<li>Aucune photo.</li>'}</ul>
      <label>Ajouter des photos<input id="fFiles" type="file" accept="image/*" multiple></label>
      <p class="mini"><b>Prix et marge</b></p>
      <label>Prix fournisseur (€)<input id="fCost" inputmode="decimal" value="${esc(euros(pr.supplier_cost_cents))}" placeholder="15,19"></label>
      <label>Coefficient<input id="fCoef" inputmode="decimal" value="${esc(String(pr.coefficient).replace('.', ','))}" placeholder="2"></label>
      <label class="shA-chk"><input type="checkbox" id="fMan" ${auto ? '' : 'checked'}> Fixer le prix public à la main</label>
      <label>Prix public (€)<input id="fPrice" inputmode="decimal" value="${esc(euros(p.price_cents))}" ${auto ? 'readonly' : ''}></label>
      <label>Prix barré (€, facultatif)<input id="fCmp" inputmode="decimal" value="${esc(euros(p.compare_at_cents))}"></label>
      <div class="shA-calc" id="fCalc" aria-live="polite"></div>
      <p class="mini"><b>Variantes (coloris)</b></p>
      <div id="fVars">${d.vars.map((v, i) => varRow(v, i)).join('') || '<p class="mini">Aucune variante : le produit s\'achète sans choix de couleur.</p>'}</div>
      <div class="row"><button type="button" class="g" id="fAddV">＋ Ajouter un coloris</button></div>
      <p class="mini"><b>Fournisseur</b> (privé, jamais affiché aux visiteurs ; prépare le dropshipping, aucune commande automatique)</p>
      <label>Fournisseur<input id="fSn" maxlength="80" value="${esc(pr.supplier_name)}" placeholder="AliExpress"></label>
      <label>Identifiant du produit chez le fournisseur<input id="fSi" maxlength="120" value="${esc(pr.supplier_product_id)}"></label>
      <label>Lien fournisseur (https://…)<input id="fSu" type="url" maxlength="500" value="${esc(pr.supplier_url)}"></label>
      <label>Informations de livraison fournisseur<textarea id="fSh" rows="2" maxlength="600">${esc(pr.supplier_shipping_info)}</textarea></label>
      <label>Notes internes<textarea id="fNo" rows="2" maxlength="1000">${esc(pr.notes)}</textarea></label>
      <p class="mini"><b>Statut</b></p>
      <label>Disponibilité<select id="fAv">${[['in_stock', 'En stock'], ['out_of_stock', 'Indisponible (rupture)'], ['coming_soon', 'Bientôt disponible']].map(([k, n]) => `<option value="${k}"${p.availability === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="shA-chk"><input type="checkbox" id="fFe" ${p.featured ? 'checked' : ''}> Mettre en avant</label>
      <label class="shA-chk"><input type="checkbox" id="fVi" ${p.visible !== false ? 'checked' : ''}> Visible dans la boutique (décocher = masquer temporairement)</label>
      <div class="row"><button type="submit" id="fSave">Enregistrer</button><button type="button" class="g" id="fCancel">Annuler</button></div></form>`;
    const calc = () => {
      collect(true); const c = draft.priv.supplier_cost_cents, a = autoPrice(c, draft.priv.coefficient), pub = draft.priv.price_mode === 'manual' ? draft.p.price_cents : a;
      if (draft.priv.price_mode !== 'manual') { $('#fPrice').value = a == null ? '' : euros(a); }
      $('#fCalc').innerHTML = `<div><span>Prix de vente calculé</span><b>${a == null ? '—' : money(a)}</b></div><div><span>Prix public affiché</span><b>${pub == null || (draft.priv.price_mode !== 'manual' && a == null) ? '—' : money(pub)}</b></div><div><span>Marge brute théorique</span><b>${c != null && pub != null ? money(pub - c) : '—'}</b></div>`;
    };
    ['fCost', 'fCoef', 'fPrice', 'fMan'].forEach(id => $('#' + id).addEventListener('input', () => { if (id === 'fMan') $('#fPrice').readOnly = !$('#fMan').checked; calc(); }));
    calc();
    $('#fCancel').onclick = () => { if (!confirmLeave()) return; cleanupDraft(); view = 'list'; draw(); };
    $('#fAddV').onclick = () => { collect(); draft.vars.push({ id: uuid(), product_id: p.id, name: '', color_hex: '#8e98a6', sku: '', price_delta_cents: 0, image_url: null, available: true, sort_order: draft.vars.length + 1, priv: { supplier_variant_id: '', supplier_sku: '', supplier_variant_label: '' } }); drawEdit(); };
    $$('[data-vx]', V()).forEach(b => b.onclick = () => { collect(); const v = draft.vars.splice(+b.dataset.vx, 1)[0]; draft.p.images.forEach(im => { if (im.variant_id === v.id) im.variant_id = null; }); drawEdit(); });
    $$('[data-iu],[data-id],[data-ix]', V()).forEach(b => b.onclick = () => { collect(); const k = b.dataset.iu !== undefined ? 'iu' : b.dataset.id !== undefined ? 'id' : 'ix', i = +b.dataset[k], L = draft.p.images;
      if (k === 'ix') { if (!confirm('Retirer cette photo ?')) return; removed.push(L.splice(i, 1)[0].url); } else { const j = k === 'iu' ? i - 1 : i + 1; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; } drawEdit(); });
    $('#fFiles').onchange = async e => { collect(); const fs = [...e.target.files]; if (!fs.length) return; setBusy(true, 'Envoi des photos…'); for (const f of fs) { try { const u = await shrinkImg(f); if (cloud()) uploaded.push(u); draft.p.images.push({ url: u, alt: draft.p.title, variant_id: null }); } catch (er) { alert(er.message || 'Image illisible.'); } } setBusy(false); drawEdit(); };
    $('#shF').onsubmit = ev => { ev.preventDefault(); save(); };
  }
  const varRow = (v, i) => `<fieldset class="shA-var" data-r="${i}"><legend>Coloris ${i + 1}</legend>
      <label>Nom<input data-f="name" maxlength="60" value="${esc(v.name)}" placeholder="Gris"></label>
      <label>Couleur<input data-f="color" type="color" value="${esc(v.color_hex || '#8e98a6')}"></label>
      <label>Référence (SKU)<input data-f="sku" maxlength="60" value="${esc(v.sku || '')}"></label>
      <label>Supplément de prix (€)<input data-f="delta" inputmode="decimal" value="${esc(euros(v.price_delta_cents || 0))}"></label>
      <label>Identifiant variante fournisseur<input data-f="svid" maxlength="120" value="${esc(v.priv.supplier_variant_id)}"></label>
      <label>SKU fournisseur<input data-f="ssku" maxlength="120" value="${esc(v.priv.supplier_sku)}"></label>
      <label class="shA-chk"><input data-f="av" type="checkbox" ${v.available !== false ? 'checked' : ''}> Disponible</label>
      <div class="row"><button type="button" class="g" data-vx="${i}">Supprimer ce coloris</button></div></fieldset>`;
  function collect(light) {
    if (!draft || !$('#shF')) return; const d = draft, p = d.p, g = id => $('#' + id);
    p.title = g('fT').value.trim(); p.subtitle = g('fS').value.trim(); p.slug = g('fSl').value.trim(); p.category_id = g('fC').value || null; p.sku = g('fK').value.trim() || null;
    d.priv.supplier_cost_cents = cents(g('fCost').value); const co = parseFloat(g('fCoef').value.replace(',', '.')); d.priv.coefficient = co > 0 ? co : 2; d.priv.price_mode = g('fMan').checked ? 'manual' : 'auto';
    const a = autoPrice(d.priv.supplier_cost_cents, d.priv.coefficient); p.price_cents = d.priv.price_mode === 'manual' ? (cents(g('fPrice').value) || 0) : (a == null ? 0 : a);
    p.compare_at_cents = cents(g('fCmp').value);
    if (light) return;
    p.description = g('fD').value.trim(); p.features = lines(g('fF').value);
    p.specs = lines(g('fSp').value).map(l => { const i = l.indexOf(':'); return i > 0 ? { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() } : { k: l, v: '' }; }).filter(s => s.k);
    p.compatibility = g('fCo').value.trim();
    p.advantages = lines(g('fA').value).map(l => { const i = l.indexOf('|'); return i > 0 ? { t: l.slice(0, i).trim(), d: l.slice(i + 1).trim() } : { t: l, d: '' }; });
    p.faq = block(g('fQ').value).map(b => { const l = b.split('\n'); return { q: l[0].trim(), a: l.slice(1).join(' ').trim() }; }).filter(f => f.q);
    p.availability = g('fAv').value; p.featured = g('fFe').checked; p.visible = g('fVi').checked;
    Object.assign(d.priv, { supplier_name: g('fSn').value.trim(), supplier_product_id: g('fSi').value.trim(), supplier_url: g('fSu').value.trim(), supplier_shipping_info: g('fSh').value.trim(), notes: g('fNo').value.trim() });
    $$('[data-ivar]', V()).forEach(s => { if (p.images[+s.dataset.ivar]) p.images[+s.dataset.ivar].variant_id = s.value || null; });
    $$('.shA-var', V()).forEach((f, i) => { const v = d.vars[i]; if (!v) return; const q = k => $(`[data-f="${k}"]`, f); v.name = q('name').value.trim(); v.color_hex = q('color').value; v.sku = q('sku').value.trim() || null; v.price_delta_cents = cents(q('delta').value) || 0; v.available = q('av').checked; v.priv.supplier_variant_id = q('svid').value.trim(); v.priv.supplier_sku = q('ssku').value.trim(); v.sort_order = i + 1; });
  }
  async function save() {
    if (busy) return; collect(); const d = draft, p = d.p;
    if (!p.title) { alert('Le titre est obligatoire.'); $('#fT').focus(); return; }
    if (d.vars.some(v => !v.name)) { alert('Chaque coloris doit avoir un nom.'); return; }
    if (d.priv.price_mode === 'auto' && d.priv.supplier_cost_cents == null) { alert('Renseigne le prix fournisseur, ou fixe le prix public à la main.'); $('#fCost').focus(); return; }
    if (!(p.price_cents > 0) && !confirm('Le prix public est à 0 €. Enregistrer quand même ?')) return;
    if (d.priv.supplier_url && !/^https:\/\//i.test(d.priv.supplier_url)) { alert('Le lien fournisseur doit commencer par https://'); return; }
    p.slug = slugify(p.slug || p.title) || 'produit'; let base = p.slug, n = 2; while (A.prods.some(x => x.slug === p.slug && x.id !== p.id)) p.slug = base + '-' + n++;
    d.vars.forEach(v => { v.product_id = p.id; }); p.images.forEach(i => { if (i.variant_id && !d.vars.some(v => v.id === i.variant_id)) i.variant_id = null; });
    setBusy(true, 'Enregistrement…');
    try {
      const oldVars = A.vars.filter(v => v.product_id === p.id).map(v => v.id), keep = d.vars.map(v => v.id), gone = oldVars.filter(id => !keep.includes(id));
      if (cloud()) {
        await up('shop_products', pick(p, PCOL), 'id');
        for (const id of gone) await rest('/shop_variants?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
        if (d.vars.length) await up('shop_variants', d.vars.map(v => pick(v, VCOL)), 'id');
        await up('shop_product_private', { product_id: p.id, ...d.priv, supplier_cost_cents: d.priv.supplier_cost_cents }, 'product_id');
        if (d.vars.length) await up('shop_variant_private', d.vars.map(v => ({ variant_id: v.id, supplier_variant_id: v.priv.supplier_variant_id, supplier_sku: v.priv.supplier_sku, supplier_variant_label: v.name, cost_delta_cents: 0 })), 'variant_id');
      }
      const clean = { ...p }; delete clean._new; const i = A.prods.findIndex(x => x.id === p.id); if (i < 0) A.prods.push(clean); else A.prods[i] = clean;
      A.vars.splice(0, A.vars.length, ...A.vars.filter(v => v.product_id !== p.id), ...d.vars.map(v => { const c = { ...v }; delete c.priv; return c; }));
      A.priv[p.id] = { product_id: p.id, ...d.priv }; gone.forEach(id => delete A.vpriv[id]); d.vars.forEach(v => { A.vpriv[v.id] = { variant_id: v.id, ...v.priv }; });
      flush(); gc(removed); uploaded = []; removed = []; draft = null; view = 'list'; setBusy(false);
      await refreshPublic(); draw();
    } catch (e) { fail(e); }
  }
  function shrinkImg(file) {
    return new Promise((ok, ko) => {
      if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(file.type || '') || file.size > 20e6) return ko(new Error('Fichier refusé : choisis une image (20 Mo maximum).'));
      const im = new Image(), u = URL.createObjectURL(file);
      im.onload = () => { const max = cloud() ? 1400 : 900, k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);   // aucun fond ajouté : la transparence est conservée
        DMCloud.encode(c, !/jpe?g/i.test(file.type), cloud() ? .82 : .76).then(b => cloud() ? DMCloud.upload(b) : DMCloud.dataUrl(b)).then(ok, ko); };
      im.onerror = () => ko(new Error('Image illisible.')); im.src = u;
    });
  }

  /* ---------- catégories ---------- */
  let catEdit = null;
  function drawCats() {
    const E = catEdit != null ? A.cats.find(c => c.id === catEdit) : null;
    V().innerHTML = `<ul class="cl">${A.cats.map((c, i) => `<li data-id="${esc(c.id)}"><span>${esc(c.name)} <small>· ${A.prods.filter(p => p.category_id === c.id).length} produit(s)${c.visible === false ? ' · masquée' : ''}</small></span><span class="ab"><button type="button" data-a="up" aria-label="Monter">↑</button><button type="button" data-a="dn" aria-label="Descendre">↓</button><button type="button" data-a="vis" aria-label="${c.visible === false ? 'Afficher' : 'Masquer'} ${esc(c.name)}">${c.visible === false ? '○' : '●'}</button><button type="button" data-a="edit" aria-label="Modifier ${esc(c.name)}">✎</button><button type="button" data-a="del" aria-label="Supprimer ${esc(c.name)}">✕</button></span></li>`).join('') || '<li>Aucune catégorie.</li>'}</ul>
      <p class="mini"><b>${E ? 'Modification de « ' + esc(E.name) + ' »' : 'Nouvelle catégorie'}</b></p>
      <label>Nom<input id="cN" maxlength="80" value="${esc(E ? E.name : '')}"></label><label>Adresse (slug)<input id="cSl" maxlength="80" value="${esc(E ? E.slug : '')}" placeholder="auto"></label>
      <label>Description<input id="cDe" maxlength="400" value="${esc(E ? E.description : '')}"></label>
      <div class="row"><button type="button" id="cSave">${E ? 'Enregistrer' : 'Ajouter la catégorie'}</button>${E ? '<button type="button" class="g" id="cNo">Annuler</button>' : ''}</div>`;
    const saveCat = async (c, quiet) => { setBusy(true, 'Enregistrement…'); try { if (cloud()) await up('shop_categories', pick(c, ['id', 'slug', 'name', 'description', 'sort_order', 'visible']), 'id'); flush(); setBusy(false); await refreshPublic(); if (!quiet) drawCats(); } catch (e) { fail(e); } };
    $('#cSave').onclick = async () => {
      if (busy) return; const name = $('#cN').value.trim(); if (!name) { $('#cN').focus(); return; }
      let slug = slugify($('#cSl').value || name), b = slug, n = 2; const id = E ? E.id : uuid(); while (A.cats.some(x => x.slug === slug && x.id !== id)) slug = b + '-' + n++;
      const c = E || { id, sort_order: A.cats.length + 1, visible: true }; Object.assign(c, { name, slug, description: $('#cDe').value.trim() }); if (!E) A.cats.push(c); catEdit = null; await saveCat(c);
    };
    const cn = $('#cNo'); if (cn) cn.onclick = () => { catEdit = null; drawCats(); };
    $$('[data-a]', V()).forEach(b => b.onclick = async () => {
      if (busy) return; const i = A.cats.findIndex(c => c.id === b.closest('li').dataset.id), c = A.cats[i], a = b.dataset.a;
      if (a === 'edit') { catEdit = c.id; return drawCats(); }
      if (a === 'vis') { c.visible = c.visible === false; return saveCat(c); }
      if (a === 'del') { if (!confirm('Supprimer la catégorie « ' + c.name + ' » ? Ses produits restent dans la boutique, sans catégorie.')) return; setBusy(true, 'Suppression…'); try { if (cloud()) await rest('/shop_categories?id=eq.' + encodeURIComponent(c.id), { method: 'DELETE' }); A.cats.splice(i, 1); A.prods.forEach(p => { if (p.category_id === c.id) p.category_id = null; }); flush(); setBusy(false); await refreshPublic(); drawCats(); } catch (e) { fail(e); } return; }
      const j = a === 'up' ? i - 1 : i + 1; if (j < 0 || j >= A.cats.length) return; [A.cats[i], A.cats[j]] = [A.cats[j], A.cats[i]]; A.cats.forEach((x, k) => { x.sort_order = k + 1; });
      setBusy(true, 'Enregistrement…'); try { if (cloud()) await up('shop_categories', A.cats.map(x => pick(x, ['id', 'slug', 'name', 'description', 'sort_order', 'visible'])), 'id'); flush(); setBusy(false); await refreshPublic(); drawCats(); } catch (e) { fail(e); }
    });
  }

  /* ---------- commandes (suivi) ---------- */
  const ST = { awaiting_payment: 'En attente de paiement', paid: 'Payée', to_order_supplier: 'À commander', supplier_ordered: 'Commandée chez le fournisseur', shipped: 'Expédiée', delivered: 'Livrée', cancelled: 'Annulée', refunded: 'Remboursée', draft: 'Brouillon' };
  async function drawOrders() {
    if (!cloud()) { V().innerHTML = '<p class="todo">Les commandes sont enregistrées en ligne : connecte Supabase et exécute les migrations 002 et 003 pour les suivre ici.</p>'; return; }
    V().innerHTML = '<p class="mini">Chargement des commandes…</p>'; let os = [];
    try { os = await rest('/shop_orders?select=*,shop_order_items(*),shop_shipments(*)&order=created_at.desc&limit=100') || []; } catch (e) { V().innerHTML = `<p class="todo">Commandes illisibles : ${esc(e.message)}. La migration 001 est-elle exécutée ?</p>`; return; }
    V().innerHTML = os.length ? `<ul class="cl od-adm">${os.map(o => { const s = (o.shop_shipments || [])[0] || {}, ad = o.shipping_address || {}; return `<li><details><summary><b>${esc(o.order_number)} · ${money(o.total_cents)} · ${esc(ST[o.status] || o.status)}</b><small>${esc(o.customer_name)} · ${new Date(o.created_at).toLocaleDateString('fr-FR')}</small></summary>
      <p>${esc(o.customer_email)}${o.customer_phone ? ' · ' + esc(o.customer_phone) : ''}${ad.line1 ? '<br>' + esc([ad.line1, ad.zip, ad.city].join(' ')) : ''}<br><em>${esc(o.notes)}</em></p>
      ${(() => { const z = o.customization || {}, u = z.universes || {}, names = u.mode === 'all' ? 'Tous les univers' : (u.items || []).map(x => x.name).join(', '); return names || z.note ? `<p class="od-cza"><b>Personnalisation :</b> ${esc(names || '—')}${z.note ? `<br><b>Précisions :</b> ${esc(z.note)}` : ''}</p>` : ''; })()}
      <ul>${(o.shop_order_items || []).map(i => `<li>${i.quantity} × ${esc(i.title_snapshot)}${i.variant_snapshot ? ' (' + esc(i.variant_snapshot) + ')' : ''} : ${money(i.unit_price_cents * i.quantity)}</li>`).join('')}<li>Livraison : ${money(o.shipping_cents)}</li></ul>
      <label>Statut<select data-f="status">${Object.keys(ST).map(k => `<option value="${k}"${k === o.status ? ' selected' : ''}>${ST[k]}</option>`).join('')}</select></label>
      <label>Transporteur<input data-f="carrier" value="${esc(s.carrier || '')}" maxlength="60"></label><label>N° de suivi<input data-f="num" value="${esc(s.tracking_number || '')}" maxlength="60"></label><label>Lien de suivi (facultatif, https://)<input data-f="url" type="url" value="${esc(s.tracking_url || '')}" maxlength="300" placeholder="Vide = lien automatique"></label><label>Livraison estimée<input data-f="eta" type="date" value="${esc(s.estimated_delivery || '')}"></label>
      <div class="row"><button type="button" data-save="${esc(o.id)}">Enregistrer</button></div>
      <div class="od-file"><b>Fichier personnalisé</b>${o.file_path ? `<p class="mini">${esc(o.file_name || o.file_path)} · ${o.file_sent_at ? 'envoyé le ' + new Date(o.file_sent_at).toLocaleString('fr-FR') : 'non envoyé'}${o.file_send_error ? ' · dernière erreur : ' + esc(o.file_send_error) : ''}</p>` : '<p class="mini">Aucun fichier déposé.</p>'}
      <label>${o.file_path ? 'Remplacer le fichier' : 'Déposer le fichier'}<input type="file" data-file="${esc(o.id)}"></label>
      <div class="row"><button type="button" data-send="${esc(o.id)}"${o.file_path ? '' : ' disabled'}>${o.file_sent_at ? 'Renvoyer le fichier' : 'Approuver et envoyer le fichier'}</button></div><p class="mini" data-fmsg role="status"></p></div></details></li>`; }).join('')}</ul>` : '<p class="mini">Aucune commande pour le moment.</p>';
    const FERR = e => { const m = String(e && e.message || ''); return /not.?found|does not exist|column|file_path/i.test(m) ? 'Migration 005 non exécutée (ou bucket « dashmade-files » absent).' : /not_configured|configur/i.test(m) ? m : /Failed to fetch|Connexion/i.test(m) ? 'Fonction « send-order-file » injoignable : est-elle déployée ?' : m || 'Erreur.'; };
    $$('[data-file]', V()).forEach(inp => inp.onchange = async () => {
      const f = inp.files[0], li = inp.closest('li'), msg = li.querySelector('[data-fmsg]'), o = os.find(x => x.id === inp.dataset.file); if (!f || busy) return;
      if (f.size > 52428800) { msg.textContent = 'Fichier trop lourd (50 Mo maximum).'; inp.value = ''; return; }
      setBusy(true, 'Envoi du fichier…');
      try { const path = await DMCloud.uploadPrivate(f, o.order_number); await rest('/shop_orders?id=eq.' + encodeURIComponent(o.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { file_path: path, file_name: f.name.slice(0, 120), file_sent_at: null, file_approved_at: null, file_send_error: null } }); setBusy(false, 'Fichier déposé ✓'); await drawOrders(); }
      catch (e) { setBusy(false, ''); msg.textContent = FERR(e); }
    });
    $$('[data-send]', V()).forEach(b => b.onclick = async () => {
      if (busy) return; const o = os.find(x => x.id === b.dataset.send), msg = b.closest('li').querySelector('[data-fmsg]');
      if (!confirm('Autoriser l’envoi automatique du fichier à ' + o.customer_email + ' ?' + (o.status === 'awaiting_payment' ? '\n\nAttention : cette commande est encore « en attente de paiement ».' : ''))) return;
      setBusy(true, 'Envoi en cours…');
      try { await DMCloud.fn('send-order-file', { order_id: o.id, resend: !!o.file_sent_at }); setBusy(false, 'Fichier envoyé ✓'); await drawOrders(); }
      catch (e) { setBusy(false, ''); msg.textContent = FERR(e); }
    });
    $$('[data-save]', V()).forEach(b => b.onclick = async () => {
      if (busy) return; const li = b.closest('li'), g = f => li.querySelector(`[data-f="${f}"]`).value.trim(), id = b.dataset.save, o = os.find(x => x.id === id), st = g('status');
      const pay = ['paid', 'to_order_supplier', 'supplier_ordered', 'shipped', 'delivered'].includes(st) ? 'paid' : st === 'refunded' ? 'refunded' : st === 'awaiting_payment' ? 'none' : o.payment_status, H = { Prefer: 'return=minimal' };
      if (g('url') && !/^https:\/\//i.test(g('url'))) { setBusy(false, 'Le lien de suivi doit commencer par https://'); return; }
      setBusy(true, 'Enregistrement…');
      try {
        await rest('/shop_orders?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: H, body: { status: st, payment_status: pay } });
        if (g('num') || g('carrier') || g('url') || g('eta')) { const sh = (o.shop_shipments || [])[0], now = new Date().toISOString(), row = { carrier: g('carrier') || null, tracking_number: g('num') || null, tracking_url: g('url') || null, estimated_delivery: g('eta') || null, status: st === 'delivered' ? 'delivered' : st === 'shipped' ? 'in_transit' : 'pending' };
          if ((st === 'shipped' || st === 'delivered') && !(sh && sh.shipped_at)) row.shipped_at = now; if (st === 'delivered' && !(sh && sh.delivered_at)) row.delivered_at = now;
          if (sh) await rest('/shop_shipments?id=eq.' + encodeURIComponent(sh.id), { method: 'PATCH', headers: H, body: row }); else await rest('/shop_shipments', { method: 'POST', headers: H, body: { order_id: id, ...row } }); }
        if (st === 'shipped' && g('num') && o.customer_email && !o.shipped_email_sent_at && confirm('Envoyer l’e-mail d’expédition (avec le suivi) à ' + o.customer_email + ' ?')) { try { await DMCloud.fn('send-order-shipped', { order_id: id }); setBusy(false, 'Enregistré · e-mail d’expédition envoyé ✓'); } catch (e) { setBusy(false, 'Enregistré, mais e-mail non envoyé : ' + (e.message || 'erreur')); } await drawOrders(); return; }
        setBusy(false, 'Enregistré ✓'); await drawOrders();
      } catch (e) { fail(e); }
    });
  }

  /* ---------- réglages ---------- */
  function drawSet() {
    V().innerHTML = `<label>Coefficient par défaut (prix public = prix fournisseur × coefficient)<input id="sCo" inputmode="decimal" value="${esc(String(A.set.default_coefficient || 2).replace('.', ','))}"></label>
      <label>Titre de l'accueil boutique<input id="sHt" maxlength="60" value="${esc(A.set.hero_title || '')}" placeholder="Accessoires pour CarPlay"></label>
      <label>Texte d'accueil<input id="sHx" maxlength="160" value="${esc(A.set.hero_text || '')}"></label>
      <label>Quantité maximale par article<input id="sMq" inputmode="numeric" value="${esc(A.set.max_qty || 10)}"></label>
      <label>Prix de la personnalisation (€) : source unique, utilisée partout et recalculée côté serveur<input id="sPp" inputmode="decimal" value="${A.set.perso_cents > 0 ? (A.set.perso_cents / 100).toFixed(2).replace('.', ',') : ''}" placeholder="6,99"></label>
      <label>Frais de livraison de l'équipement (€, 0 = offerte)<input id="sSh" inputmode="decimal" value="${((A.set.shipping_cents || 0) / 100).toFixed(2).replace('.', ',')}"></label>
      <label>Fin d'offre (compte à rebours dans la commande ; vide = aucun). À n'utiliser que pour une vraie offre : à l'échéance, le prix doit réellement changer<input id="sPe" type="datetime-local" value="${(() => { const d = A.set.promo_end ? new Date(A.set.promo_end) : null; return d && !isNaN(d) ? new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''; })()}"></label>
      <label>Texte de l'offre<input id="sPt" maxlength="80" value="${esc(A.set.promo_text || '')}" placeholder="Ex. : Offre de Noël"></label>
      <label><input type="checkbox" id="sCp" ${A.set.carplay_enabled === false || A.set.carplay_enabled === 'false' ? '' : 'checked'}> Proposer l'option « Personnalisation + équipement CarPlay » (les équipements sont les produits visibles ci-dessus)</label>
      <div class="row"><button type="button" id="sSave">Enregistrer</button></div>
      <p class="mini"><b>Phase 2 (non activée)</b> : paiements, commandes fournisseur et suivi de colis. Les tables <code>shop_orders</code>, <code>shop_order_items</code> et <code>shop_shipments</code> sont déjà prêtes (statuts de commande, numéros de suivi, références fournisseur), mais rien n'est branché : aucun paiement ni commande automatique.</p>`;
    $('#sSave').onclick = async () => {
      if (busy) return; const co = parseFloat($('#sCo').value.replace(',', '.')), mq = parseInt($('#sMq').value, 10), pc = Math.round(parseFloat(String($('#sPp').value).replace(',', '.')) * 100) || 0, sc = Math.round(parseFloat(String($('#sSh').value || '0').replace(',', '.')) * 100) || 0;
      if (!(co > 0 && co <= 100)) { alert('Coefficient invalide (ex. 2).'); return; } if (!(mq >= 1 && mq <= 99)) { alert('Quantité maximale : de 1 à 99.'); return; } if ($('#sPp').value.trim() && !(pc > 0)) { alert('Prix de la personnalisation invalide (ex. 6,99).'); return; }
      const rows = [['default_coefficient', co, false], ['hero_title', $('#sHt').value.trim(), true], ['hero_text', $('#sHx').value.trim(), true], ['max_qty', mq, true], ['carplay_enabled', $('#sCp').checked, true], ['shipping_cents', sc, true], ['promo_end', $('#sPe').value ? new Date($('#sPe').value).toISOString() : '', true], ['promo_text', $('#sPt').value.trim(), true], ...(pc > 0 ? [['perso_cents', pc, true]] : [])].filter(r => r[1] !== '');
      setBusy(true, 'Enregistrement…');
      try { if (cloud()) await up('shop_settings', rows.map(([key, value, is_public]) => ({ key, value, is_public })), 'key'); rows.forEach(r => { A.set[r[0]] = r[1]; }); ['hero_title', 'hero_text'].forEach(k => { if (!$('#' + (k === 'hero_title' ? 'sHt' : 'sHx')).value.trim()) delete A.set[k]; }); flush(); setBusy(false); $('#shAdmSt').textContent = 'Enregistré ✓'; await refreshPublic(); } catch (e) { fail(e); }
    };
  }
  window.DMShopAdmin = { mount, _calc: autoPrice, _cents: cents };
})();
