/* Dashmade : commande unique = personnalisation + équipement CarPlay optionnel.
   Prix : jamais codés ici. Personnalisation = réglage perso_cents (Admin › Boutique › Réglages), équipements = produits visibles du catalogue, livraison = shipping_cents.
   Le serveur (dm_create_order) recalcule tout. Aucun paiement n'est simulé : la commande est enregistrée « en attente de paiement ». */
(function () {
  'use strict';
  const LS = 'dm_order_v1', $ = (s, r = document) => r.querySelector(s);
  const A = () => DMShop._api, esc = x => A().esc(x), money = c => A().money(c), S = () => A().S, set = () => S().set || {};
  const normCz = c => ({ mode: c && c.mode === 'selection' ? 'selection' : 'all', ids: c && Array.isArray(c.ids) ? c.ids.map(String).filter(x => /^[a-z0-9_-]{1,40}$/.test(x)).slice(0, 12) : [], note: c && typeof c.note === 'string' ? c.note.slice(0, 300) : '' });
  let opened = Date.now(), tv = false, tres = null, st = { opt: 'A', eq: [], cz: normCz() }, pick = {}, root = null, msg = '', done = null, busy = false, fv = {}, last = 0;
  try { const d = JSON.parse(localStorage.getItem(LS)); if (d && Array.isArray(d.eq)) st = { opt: d.opt === 'B' ? 'B' : 'A', eq: d.eq.filter(l => l && l.pid && l.q > 0).map(l => ({ pid: String(l.pid), vid: l.vid ? String(l.vid) : null, q: Math.min(99, Math.max(1, +l.q | 0)) })), cz: normCz(d.cz) }; } catch (e) {}
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) {} };
  const on = () => set().carplay_enabled !== false && set().carplay_enabled !== 'false';
  const cents = k => Math.max(0, Math.round(+set()[k]) || 0);
  const perso = () => cents('perso_cents');   // jamais lu dans le texte de la page : uniquement le réglage perso_cents
  const maxQ = () => Math.max(1, Math.min(99, +set().max_qty || 10));
  const prods = () => S().prods.filter(p => p.visible !== false).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  const isB = () => st.opt === 'B' && on();
  const lines = () => st.eq.map((l, i) => { const p = S().prods.find(x => x.id === l.pid), v = l.vid ? S().vars.find(x => x.id === l.vid) : null; if (!p) return null; const unit = A().priceOf(p, v); return { i, p, v, q: l.q, unit, total: unit * l.q, ok: p.visible !== false && A().canBuy(p, v) }; }).filter(Boolean);
  const good = () => isB() ? lines().filter(l => l.ok) : [];
  const ship = () => good().length ? cents('shipping_cents') : 0;
  const total = () => perso() + good().reduce((n, l) => n + l.total, 0) + ship();
  /* Personnalisation : univers lus depuis l'application (admin › Univers), jamais codés ici */
  const unis = () => (window.DMUniverses ? window.DMUniverses() : []);
  const czIds = () => { const ok = unis().map(u => u.id); return st.cz.ids.filter(i => ok.includes(i)); };
  const czOk = () => st.cz.mode === 'all' || czIds().length > 0;
  const czLabel = () => st.cz.mode === 'all' ? 'Tous les univers' : czIds().length ? czIds().map(i => (unis().find(u => u.id === i) || {}).name || i).join(', ') : 'Aucun univers choisi';
  const czBody = () => st.cz.mode === 'all' ? { mode: 'all', note: st.cz.note.trim() } : { mode: 'selection', ids: czIds(), note: st.cz.note.trim() };
  function czHtml() {
    const U = unis(), all = st.cz.mode === 'all' || !U.length;
    return `<section class="od-cz" id="odCz"><h3>Ma personnalisation</h3><div class="od-cm" role="group" aria-label="Univers de ma personnalisation"><button type="button" class="od-c${all ? ' on' : ''}" data-cm="all" aria-pressed="${all}"><b>Tous les univers</b><span>Toute la collection dans ton fichier</span></button>`
      + (U.length ? `<button type="button" class="od-c${all ? '' : ' on'}" data-cm="selection" aria-pressed="${!all}"><b>Choisir mes univers</b><span>${U.length} disponibles</span></button>` : '') + `</div>`
      + (!all ? `<div class="od-un" role="group" aria-label="Univers">${U.map(u => `<button type="button" class="od-u" data-cu="${esc(u.id)}" aria-pressed="${st.cz.ids.includes(u.id)}"><span aria-hidden="true">${esc(u.icon || '')}</span>${esc(u.name)}</button>`).join('')}</div>` : '')
      + `<label class="od-nt">Précisions pour ton fichier (facultatif)<textarea name="cznote" maxlength="300" rows="3" placeholder="Ex. : une préférence de couleur, un détail à respecter">${esc(st.cz.note)}</textarea></label></section>`;
  }

  /* Urgence RÉELLE : visible seulement si Admin › Réglages définit une fin d'offre à venir. À l'échéance, le bandeau disparaît (aucun cycle automatique). */
  let tk = 0;
  const promo = () => { const t = Date.parse(set().promo_end || ''); return t > Date.now() ? { t, txt: String(set().promo_text || 'Offre en cours').slice(0, 80) } : null; };
  const cd = ms => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400); return (d ? d + ' j ' : '') + String(Math.floor(s % 86400 / 3600)).padStart(2, '0') + ' h ' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ' min ' + String(s % 60).padStart(2, '0') + ' s'; };
  const promoHtml = () => { const p = promo(); return p ? `<div class="od-urg" role="timer"><i aria-hidden="true"></i><span>${esc(p.txt)} · fin dans <b id="odCd">${cd(p.t - Date.now())}</b></span></div>` : ''; };
  function tick() { const el = $('#odCd', root), p = promo(); if (!el) return; if (p) el.textContent = cd(p.t - Date.now()); else { const b = el.closest('.od-urg'); if (b) b.remove(); } }
  function confetti() {
    if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const w = document.createElement('div'); w.className = 'od-cf'; w.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 28; i++) { const e = document.createElement('i'); e.style.cssText = `left:${Math.random() * 100}%;background:hsl(${Math.random() * 360 | 0} 85% 60%);animation-delay:${(Math.random() * .4).toFixed(2)}s;--dx:${(Math.random() - .5) * 120 | 0}px;--r:${Math.random() * 720 | 0}deg`; w.appendChild(e); }
    root.appendChild(w); setTimeout(() => w.remove(), 2800);
  }
  function card(p) {
    const vs = A().varsOf(p), sel = vs.find(v => v.id === pick[p.id] && v.available) || vs.find(v => v.available) || null, ok = A().canBuy(p, sel), g = A().gallery(p, sel)[0];
    const inC = st.eq.some(l => l.pid === p.id && l.vid === (sel ? sel.id : null)), sp = (p.specs || []).slice(0, 3).map(s => `<li><span>${esc(s.k)}</span>${esc(s.v)}</li>`).join('');
    return `<article class="od-eq${inC ? ' on' : ''}"><div class="od-ph">${A().imgHtml(g)}</div><div class="od-bd"><h4>${esc(p.title)}</h4>${sp ? `<ul>${sp}</ul>` : ''}`
      + (vs.length ? `<div class="od-sw" role="group" aria-label="Coloris">${vs.map(v => `<button type="button" data-v="${esc(p.id)}|${esc(v.id)}" style="--c:${esc(v.color_hex || '#999')}" aria-label="${esc(v.name)}" aria-pressed="${!!sel && sel.id === v.id}"${v.available ? '' : ' disabled'}></button>`).join('')}<small>${sel ? esc(sel.name) : ''}</small></div>` : '')
      + `<div class="od-pr"><b>${money(A().priceOf(p, sel))}</b><button type="button" class="od-b" data-add="${esc(p.id)}"${ok ? '' : ' disabled'}>${!ok ? 'Indisponible' : inC ? 'Retirer' : 'Ajouter'}</button></div></div></article>`;
  }
  function draw() {
    if (!root) return;
    const f = document.activeElement, fk = f && root.contains(f) && [...f.attributes].find(a => /^data-(opt|add|v|q|cm|cu)$/.test(a.name)), F = $('#odF', root);
    [$('#odF', root), $('#odTr', root)].forEach(F => { if (F) [...F.elements].forEach(e => { if (e.name) fv[e.name] = e.value; }); });
    const b = isB(), Ls = b ? lines() : [], gd = good(), ps = prods().filter(p => A().canBuy(p, null)), lo = ps.length ? Math.min(...ps.map(p => A().priceOf(p, A().varsOf(p).find(v => v.available) || null))) : 0, t = total();
    const fld = (n, l, o = '') => `<label>${l}<input name="${n}" value="${esc(fv[n] || '')}" maxlength="160" ${o}></label>`;
    root.innerHTML = `<div class="od-sh" role="dialog" aria-modal="true" aria-labelledby="odT"><button class="od-x" data-x aria-label="Fermer">✕</button><h2 id="odT">Ma commande</h2>` + (tv ? trackHtml() : done
      ? `<div class="od-ok"><h3>Commande ${esc(done.order_number)} enregistrée</h3><p>Personnalisation : ${esc(done.cz || '')}.</p><p>Total : <b>${money(done.total_cents)}</b>. Statut : en attente de paiement.</p><p>Le paiement en ligne n’est pas encore activé : aucun montant n’a été débité. Garde ce numéro de commande.</p><button type="button" class="od-l" data-tr>Suivre ma commande</button><button type="button" class="od-go" data-x>Fermer</button></div>`
      : `${promoHtml()}<button type="button" class="od-l" data-tr>Suivre une commande déjà passée</button><div class="od-ch" role="group" aria-label="Choix de la commande"><button type="button" class="od-c${b ? '' : ' on'}" data-opt="A" aria-pressed="${!b}"><b>Personnalisation seule</b><span>Accès à tous les univers</span><em>${money(perso())}</em></button>`
      + (on() ? `<button type="button" class="od-c${b ? ' on' : ''}" data-opt="B" aria-pressed="${b}"><b>Personnalisation + équipement CarPlay</b><span>Ajoute un adaptateur à ta commande</span><em>${lo ? 'dès ' + money(perso() + lo) : 'Bientôt'}</em></button>` : '') + `</div>`
      + czHtml() + (b ? `<div class="od-list">${ps.length ? ps.map(card).join('') : '<p class="od-m">Aucun équipement disponible pour le moment : tu peux continuer avec la personnalisation seule.</p>'}</div>` : '')
      + `<section class="od-rc" aria-live="polite"><h3>Récapitulatif</h3><ul><li><span>Personnalisation Dashmade<small>Accès complet · ${esc(czLabel())}</small></span><button type="button" class="od-ed" data-cz>Modifier</button><b>${money(perso())}</b></li>`
      + Ls.map(l => `<li class="eq${l.ok ? '' : ' off'}"><span>${esc(l.p.title)}${l.v ? `<small>${esc(l.v.name)}</small>` : ''}${l.ok ? '' : '<small>Indisponible : non compté</small>'}</span><div class="od-q"><button type="button" data-q="${l.i}|-1" aria-label="Moins">−</button><output>${l.q}</output><button type="button" data-q="${l.i}|1" aria-label="Plus">+</button></div><b>${money(l.total)}</b></li>`).join('')
      + `</ul><dl>${gd.length ? `<div><dt>Livraison de l’équipement</dt><dd>${ship() ? money(ship()) : 'Offerte'}</dd></div>` : ''}<div class="tot"><dt>Total</dt><dd id="odTot">${money(t)}</dd></div></dl></section>`
      + `<form class="od-f" id="odF" novalidate><p class="od-hp" aria-hidden="true"><label>Ne pas remplir<input name="website" tabindex="-1" autocomplete="off"></label></p>${fld('name', 'Nom complet', 'autocomplete="name"')}${fld('email', 'E-mail', 'type="email" autocomplete="email"')}${fld('phone', 'Téléphone (facultatif)', 'type="tel" autocomplete="tel"')}`
      + (gd.length ? fld('line1', 'Adresse de livraison', 'autocomplete="address-line1"') + fld('zip', 'Code postal', 'autocomplete="postal-code"') + fld('city', 'Ville', 'autocomplete="address-level2"') : '')
      + `<p class="od-m" role="status">${esc(msg)}</p><button class="od-go" type="submit"${busy ? ' disabled' : ''}>Enregistrer ma commande · ${money(t)}</button><p class="od-fine">Le paiement en ligne n’est pas encore activé : ta commande est enregistrée « en attente de paiement », sans débit. Aucune donnée bancaire n’est saisie ici.</p></form>`) + `</div>`;
    if (fk) { const n = $(`[${fk.name}="${CSS.escape(fk.value)}"]`, root); if (n) n.focus(); }
    if (done && !done.fx) { done.fx = 1; confetti(); }
    if (t !== last) { const el = $('#odTot', root), from = last; last = t; if (el && from && !matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('bump'); const d = document.createElement('span'); d.className = 'od-dl'; d.setAttribute('aria-hidden', 'true'); d.textContent = (t > from ? '+ ' : '− ') + money(Math.abs(t - from)); el.parentNode.appendChild(d); setTimeout(() => d.remove(), 1100); } }
  }
  const say = m => { msg = m; const e = $('.od-m[role=status]', root); if (e) e.textContent = m; };
  function add(pid, vid) { const q = st.eq.find(l => l.pid === pid && l.vid === (vid || null)); if (q) q.q = Math.min(maxQ(), q.q + 1); else st.eq.push({ pid, vid: vid || null, q: 1 }); }
  function open(o, pid, vid) {
    if (!window.DMShop || !S().loaded) return;
    if (o === 'B' && on()) st.opt = 'B'; else if (o === 'A') st.opt = 'A'; if (pid && on()) { st.opt = 'B'; add(pid, vid); }
    save(); done = null; tv = false; tres = null; msg = ''; fv = {}; opened = Date.now();
    if (!root) { root = document.createElement('div'); root.id = 'dmOrder'; root.className = 'od'; document.body.appendChild(root); root.addEventListener('click', click); root.addEventListener('submit', submit); root.addEventListener('input', e => { if (e.target.name === 'cznote') { st.cz.note = e.target.value.slice(0, 300); save(); } }); }
    clearInterval(tk); tk = setInterval(tick, 1000); root.hidden = false; $('#stage').inert = true; document.documentElement.classList.add('od-on'); draw(); const x = $('.od-x', root); if (x) x.focus();
  }
  function close() { if (!root || root.hidden) return; clearInterval(tk); root.hidden = true; $('#stage').inert = false; document.documentElement.classList.remove('od-on'); }
  function click(e) {
    const a = e.target.closest('[data-x],[data-opt],[data-add],[data-v],[data-q],[data-tr],[data-back],[data-cm],[data-cu],[data-cz]'); if (!a) return;
    if (a.hasAttribute('data-x')) return close();
    if (a.hasAttribute('data-tr')) { tv = true; tres = null; msg = ''; return draw(); }
    if (a.hasAttribute('data-back')) { tv = false; msg = ''; return draw(); }
    if (a.hasAttribute('data-cz')) { const z = $('#odCz', root); if (z) { z.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); const f = $('[data-cm][aria-pressed="true"]', z); if (f) f.focus(); } return; }
    if (a.dataset.cm) { st.cz.mode = a.dataset.cm === 'selection' ? 'selection' : 'all'; msg = ''; }
    else if (a.dataset.cu) { const i = st.cz.ids.indexOf(a.dataset.cu); if (i > -1) st.cz.ids.splice(i, 1); else if (st.cz.ids.length < 12) st.cz.ids.push(a.dataset.cu); msg = ''; }
    else if (a.dataset.opt) { st.opt = a.dataset.opt; msg = ''; }
    else if (a.dataset.v) { const [p, v] = a.dataset.v.split('|'); pick[p] = v; }
    else if (a.dataset.add) { const p = S().prods.find(x => x.id === a.dataset.add), vs = A().varsOf(p), v = vs.find(x => x.id === pick[p.id] && x.available) || vs.find(x => x.available) || null, i = st.eq.findIndex(l => l.pid === p.id && l.vid === (v ? v.id : null)); if (i > -1) st.eq.splice(i, 1); else add(p.id, v && v.id); }
    else if (a.dataset.q) { const [i, d] = a.dataset.q.split('|').map(Number), l = st.eq[i]; if (l) { l.q += d; if (l.q < 1) st.eq.splice(i, 1); else l.q = Math.min(maxQ(), l.q); } }
    save(); draw();
  }
  async function submit(e) {
    e.preventDefault(); if (e.target.id === 'odTr') return track(e); if (busy) return; const f = e.target, v = n => (f.elements[n] ? f.elements[n].value.trim() : ''), eq = good();
    const body = { hp: v('website'), ms: Date.now() - opened, total_cents: total(), customization: czBody(), items: eq.map(l => ({ pid: l.p.id, vid: l.v ? l.v.id : null, q: l.q })), customer: { name: v('name'), email: v('email'), phone: v('phone') }, address: eq.length ? { line1: v('line1'), zip: v('zip'), city: v('city') } : {} };
    const bad = !perso() ? 'Le prix de la personnalisation n’est pas encore défini.' : body.customer.name.length < 2 ? 'Indique ton nom.' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.customer.email) ? 'Indique une adresse e-mail valide.' : eq.length && !(body.address.line1 && /^[0-9A-Za-z \-]{3,10}$/.test(body.address.zip) && body.address.city) ? 'Complète l’adresse de livraison.' : '';
    if (!bad && !czOk()) return say('Choisis au moins un univers, ou reviens à « Tous les univers ».');
    if (bad) return say(bad);
    if (!A().cloud() || S().mode !== 'cloud') return say('La base en ligne n’est pas connectée : la commande ne peut pas être enregistrée (voir INSTALLATION.md, étapes 4 à 8).');
    busy = true; say('Enregistrement…'); draw();
    try { const lab = czLabel(); const rr = await DMCloud.rest('/rpc/dm_create_order', { method: 'POST', body: { p: body } }); if (rr && rr.error) throw new Error(rr.error); done = rr; done.cz = lab; st = { opt: 'A', eq: [], cz: normCz() }; save(); try { localStorage.setItem('dm_last_order', done.order_number); } catch (z) {} }
    catch (x) { const m = String(x && x.message || ''); msg = /rate_limited/.test(m) ? 'Trop de tentatives : réessaie dans quelques minutes.' : /bot_check/.test(m) ? 'Vérification de sécurité : recharge la page puis réessaie.' : /price_changed/.test(m) ? 'Les prix ont changé : vérifie le total puis valide à nouveau.' : /carplay_disabled/.test(m) ? 'L’option CarPlay vient d’être désactivée.' : /invalid_customization/.test(m) ? 'Un univers choisi n’est plus proposé : actualise la page et vérifie ton choix.' : /invalid_items/.test(m) ? 'Un équipement n’est plus disponible : vérifie ta sélection.' : /perso_price_missing/.test(m) ? 'Le prix de la personnalisation n’est pas défini (Admin › Boutique › Réglages).' : /dm_create_order|404/.test(m) ? 'Commande indisponible : la migration 002 n’a pas été exécutée.' : 'Commande non enregistrée. Réessaie.'; if (/price_changed|carplay_disabled|invalid_items/.test(m)) await DMShop.reload(); }
    busy = false; draw();
  }
  const CODE = { draft: 'c', awaiting_payment: 'c', paid: 'p', to_order_supplier: 'r', supplier_ordered: 'r', shipped: 's', delivered: 'd' };
  const STEP_EQ = [['c', 'Commande enregistrée'], ['p', 'Paiement reçu'], ['r', 'En préparation'], ['s', 'Expédiée'], ['d', 'Livrée']], STEP_FILE = [['c', 'Commande enregistrée'], ['p', 'Paiement reçu'], ['f', 'Fichier envoyé par e-mail']];
  const fd = x => x ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(x) ? x + 'T12:00:00' : x).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  function trackHtml() {
    const r = tres; let n = ''; try { n = localStorage.getItem('dm_last_order') || ''; } catch (e) {}
    const form = `<button type="button" class="od-l" data-back>← Retour à ma commande</button><h3>Suivre ma commande</h3><form class="od-f" id="odTr" novalidate><label>Numéro de commande<input name="num" value="${esc(fv.num || n)}" placeholder="DM-000001" maxlength="20" autocapitalize="characters"></label><label>E-mail utilisé pour la commande<input name="email" type="email" value="${esc(fv.email || '')}" maxlength="160" autocomplete="email"></label><p class="od-m" role="status">${esc(msg)}</p><button class="od-go" type="submit"${busy ? ' disabled' : ''}>Voir le suivi</button></form>`;
    if (!r) return form;
    const eq = !!r.has_equipment, S = eq ? STEP_EQ : STEP_FILE, c = CODE[r.status], off = r.status === 'cancelled' || r.status === 'refunded', sh = r.shipment || {}, num = sh.tracking_number;
    const i = eq ? S.findIndex(x => x[0] === c) : (r.file_sent_at || c === 'd' ? 2 : c === 'c' ? 0 : 1), fin = i === S.length - 1;
    const when = k => { if (k === 'f') return fd(r.file_sent_at); const e = (r.events || []).find(x => CODE[x.code] === k); return e ? fd(e.at) : ''; };
    const url = /^https:\/\//i.test(sh.tracking_url || '') ? sh.tracking_url : num ? 'https://t.17track.net/fr#nums=' + encodeURIComponent(num) : '';
    const tl = off ? `<p class="od-m">${r.status === 'refunded' ? 'Commande remboursée' : 'Commande annulée'}</p>` : `<ol>${S.map(([k, t], j) => `<li class="${j < i || (fin && j === i) ? 'ok' : j === i ? 'now' : ''}"><i></i><span>${t}${when(k) ? `<small>${esc(when(k))}</small>` : ''}</span></li>`).join('')}</ol>`;
    const pk = eq && !off ? `<div class="od-pk"><b>Ton CarPlay sans fil</b>${r.ship_city ? `<p>Livraison : ${esc([r.ship_zip, r.ship_city].filter(Boolean).join(' '))}</p>` : ''}`
      + (num ? `<p>${esc(sh.carrier || 'Transporteur')} · n° <code>${esc(num)}</code></p>${url ? `<a class="od-go" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Suivre mon colis</a>` : ''}` : `<p>${i >= 3 ? 'Ton colis est en route : le numéro de suivi sera ajouté ici.' : 'Le numéro de suivi apparaîtra ici dès l’expédition.'}</p>`)
      + (sh.estimated_delivery && i < 4 ? `<p>Livraison estimée : <b>${esc(fd(sh.estimated_delivery))}</b></p>` : '') + (i === 4 && sh.delivered_at ? `<p>Livré le <b>${esc(fd(sh.delivered_at))}</b></p>` : '') + `</div>` : '';
    const fl = off ? '' : `<div class="od-pk"><b>Ton fichier de personnalisation</b><p>${r.file_sent_at ? 'Envoyé par e-mail le ' + esc(fd(r.file_sent_at)) + '. Pense à vérifier tes courriers indésirables.' : 'En préparation : tu le recevras par e-mail dès qu’il est prêt.'}</p></div>`;
    return form + `<section class="od-rc od-tl"><h3>${esc(r.order_number)} · ${money(r.total_cents)}</h3>${tl}${pk}${fl}<ul>${(r.items || []).map(x => `<li>${+x.q} × ${esc(x.title)}${x.variant ? ' (' + esc(x.variant) + ')' : ''}</li>`).join('')}</ul></section>`;
  }
  async function track(e) {
    e.preventDefault(); if (busy) return; const f = e.target, num = f.elements.num.value.trim().toUpperCase(), mail = f.elements.email.value.trim(); fv.num = num; fv.email = mail;
    if (!/^DM-\d{4,}$/.test(num) || !mail) return say('Indique ton numéro (ex. DM-000012) et ton e-mail.');
    if (!A().cloud()) return say('Le suivi nécessite la base en ligne.');
    busy = true; say('Recherche…');
    try { tres = await DMCloud.rest('/rpc/dm_track_order', { method: 'POST', body: { p_num: num, p_email: mail } }); if (tres && tres.error) { tres = null; msg = 'Trop de tentatives : réessaie dans quelques minutes.'; } else msg = tres ? '' : 'Aucune commande ne correspond à ces informations.'; }
    catch (x) { tres = null; msg = /dm_track_order|404/.test(String(x && x.message)) ? 'Suivi indisponible : la migration 003 n’a pas été exécutée.' : 'Suivi indisponible. Réessaie.'; }
    busy = false; draw();
  }
  function sync() { const c = cents('perso_cents'), p = $('#price'); if (c && p) p.textContent = money(c); const b = $('#buy'); if (b && b.dataset.o !== '1') { b.dataset.o = '1'; b.textContent = 'Commander'; b.removeAttribute('aria-disabled'); } if (root && !root.hidden) draw(); }
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.DMOrder = { open: o => open(o), add: (pid, vid) => open('B', pid, vid), close, sync };
})();
