/* Dashmade : preuve sociale RÉELLE. Visiteurs connectés et commandes des dernières 24 h lus en base (migration 010).
   Rien n'est inventé ni arrondi : sous le seuil (2 visiteurs / 1 commande) le message n'apparaît pas. Visible seulement dans la boutique et la commande. */
(function () {
  'use strict';
  let sid = ''; try { sid = sessionStorage.getItem('dm_sid') || ''; } catch (e) {}
  if (!/^[a-z0-9]{12,32}$/.test(sid)) { sid = Array.from(crypto.getRandomValues(new Uint8Array(14)), b => (b % 36).toString(36)).join(''); try { sessionStorage.setItem('dm_sid', sid); } catch (e) {} }
  let box, txt, msgs = [], mi = 0, hidden = false;
  const ready = () => window.DMCloud && window.DMShop && DMShop._api && DMShop._api.cloud && DMShop._api.cloud();
  const inShop = () => document.documentElement.classList.contains('shop-on') || document.documentElement.classList.contains('od-on');
  async function ping() {
    if (document.hidden || !ready()) return;
    try {
      const r = await DMCloud.rest('/rpc/dm_live_stats', { method: 'POST', body: { p_sid: sid } });
      if (!r || r.error) return; msgs = [];
      if (r.visitors >= 2) msgs.push(`<b>${+r.visitors}</b> personnes sur le site en ce moment`);
      if (r.orders_24h >= 1) msgs.push(`<b>${+r.orders_24h}</b> commande${r.orders_24h > 1 ? 's' : ''} enregistrée${r.orders_24h > 1 ? 's' : ''} ces dernières 24 h`);
    } catch (e) {}
  }
  function show() {
    if (hidden || !msgs.length || !inShop()) { if (box) box.classList.remove('on'); return; }
    if (!box) { box = document.createElement('div'); box.id = 'dmLive'; box.innerHTML = '<i aria-hidden="true"></i><span></span><button type="button" aria-label="Masquer ce message">✕</button>'; txt = box.querySelector('span'); box.querySelector('button').onclick = () => { hidden = true; box.classList.remove('on'); }; document.body.appendChild(box); }
    txt.classList.add('sw');
    setTimeout(() => { txt.innerHTML = msgs[mi++ % msgs.length]; txt.classList.remove('sw'); box.classList.add('on'); }, box.classList.contains('on') ? 300 : 0);
  }
  setTimeout(ping, 3000); setInterval(ping, 45000); setInterval(show, 6000); setTimeout(show, 3600);
})();
