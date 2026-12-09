/* Dashmade : client Supabase minimal (REST), sans dépendance externe.
   N'utilise que la clé publique (anon). Les droits d'écriture sont imposés côté serveur (RLS, voir database/policies.sql). */
(function () {
  const C = window.DM_SUPABASE || {}, BASE = String(C.url || '').replace(/\/+$/, ''), KEY = String(C.anonKey || '');
  const on = /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(BASE) && KEY.length > 20;
  const BUCKET = 'dashmade-media', SK = 'dm_session';
  let sess = null, stamp = null;
  try { sess = JSON.parse(localStorage.getItem(SK)); } catch (e) {}
  const keep = s => { sess = s; try { s ? localStorage.setItem(SK, JSON.stringify(s)) : localStorage.removeItem(SK); } catch (e) {} };
  const pick = j => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600) });

  async function req(path, o = {}) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000), raw = o.raw;
    try {
      const r = await fetch(BASE + path, {
        method: o.method || 'GET', signal: ctl.signal,
        headers: { apikey: KEY, Authorization: 'Bearer ' + (o.token || KEY), ...(o.body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) },
        body: o.body === undefined ? undefined : raw ? o.body : JSON.stringify(o.body)
      });
      const text = await r.text(); let j = null; try { j = text ? JSON.parse(text) : null; } catch (e) {}
      if (!r.ok) { const e = new Error((j && (j.msg || j.message || j.error_description || j.error)) || 'Erreur ' + r.status); e.status = r.status; throw e; }
      return j;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Délai dépassé');
      if (e instanceof TypeError) throw new Error('Connexion impossible');
      throw e;
    } finally { clearTimeout(t); }
  }
  async function token() {
    if (!sess) throw new Error('Non connecté : reconnecte-toi.');
    if (sess.expires_at * 1000 - Date.now() < 60000) {
      try { keep(pick(await req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: sess.refresh_token } }))); }
      catch (e) { keep(null); throw new Error('Session expirée : reconnecte-toi.'); }
    }
    return sess.access_token;
  }
  async function login(email, pw) {
    if (!email || !pw) throw new Error('E-mail et mot de passe requis.');
    let j; try { j = await req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: pw } }); }
    catch (e) { throw new Error(e.status === 400 ? 'Identifiants incorrects.' : e.message); }
    keep(pick(j));
    let ok = false; try { const a = await req('/rest/v1/admin_users?select=user_id', { token: sess.access_token }); ok = !!(a && a.length); } catch (e) {}
    if (!ok) { logout(); throw new Error('Ce compte n’est pas autorisé comme administrateur.'); }
  }
  function logout() { const t = sess && sess.access_token; keep(null); if (t) req('/auth/v1/logout', { method: 'POST', token: t }).catch(() => {}); }
  async function load() {
    const j = await req('/rest/v1/site_documents?id=eq.main&select=data,updated_at');
    if (j && j.length) { stamp = j[0].updated_at; return j[0].data; }
    stamp = null; return null;
  }
  async function save(doc) {
    const t = await token(), data = { ...doc }; delete data.base;
    const h = { Prefer: 'return=representation' };
    if (stamp) {   // verrou optimiste : refuse d'écraser une version plus récente
      const j = await req('/rest/v1/site_documents?id=eq.main&updated_at=eq.' + encodeURIComponent(stamp), { method: 'PATCH', token: t, headers: h, body: { data } });
      if (!j || !j.length) throw new Error('Les données ont été modifiées ailleurs. Recharge la page avant de continuer.');
      stamp = j[0].updated_at;
    } else {
      const j = await req('/rest/v1/site_documents', { method: 'POST', token: t, headers: h, body: { id: 'main', data } });
      stamp = j && j[0] && j[0].updated_at; window.DM_REMOTE_STATE = 'ok';
    }
  }
  async function upload(blob) {
    const t = await token(), id = crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2), path = 'uploads/' + id + '.jpg';
    await req('/storage/v1/object/' + BUCKET + '/' + path, { method: 'POST', token: t, raw: true, body: blob, headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'false' } });
    return BASE + '/storage/v1/object/public/' + BUCKET + '/' + path;
  }
  async function remove(u) {
    const p = '/storage/v1/object/public/' + BUCKET + '/', i = String(u).indexOf(p); if (i < 0) return;
    await req('/storage/v1/object/' + BUCKET + '/' + String(u).slice(i + p.length), { method: 'DELETE', token: await token() });
  }
  /* Fichier personnalisé d'une commande : bucket PRIVÉ (admin seulement). Renvoie le chemin dans le bucket, jamais une adresse publique. */
  async function uploadPrivate(file, orderNumber) {
    const t = await token(), safe = String(file.name || 'fichier').replace(/[^A-Za-z0-9._-]/g, '_').slice(-80), path = 'orders/' + String(orderNumber).replace(/[^A-Za-z0-9-]/g, '') + '/' + Date.now() + '-' + safe;
    await req('/storage/v1/object/dashmade-files/' + path, { method: 'POST', token: t, raw: true, body: file, headers: { 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' } });
    return path;
  }
  async function fn(name, body) { return req('/functions/v1/' + name, { method: 'POST', token: await token(), body }); }
  /* Boutique : accès générique à l'API REST (tables). auth:true = avec la session admin, sinon clé publique (RLS appliquée côté serveur). */
  async function rest(path, o = {}) { return req('/rest/v1' + path, { ...o, token: o.auth ? await token() : undefined }); }
  window.DMCloud = {
    on, login, logout, save, upload, remove, rest, uploadPrivate, fn,
    signedIn: () => !!(sess && sess.refresh_token),
    canWrite: () => on && !!sess && (window.DM_REMOTE_STATE === 'ok' || window.DM_REMOTE_STATE === 'empty')
  };
  (async function boot() {
    window.DM_REMOTE_STATE = 'off';
    if (on) { try { const d = await load(); window.DM_REMOTE = d; window.DM_REMOTE_STATE = d ? 'ok' : 'empty'; } catch (e) { window.DM_REMOTE_STATE = 'error'; } }
    const add = src => new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = r; document.body.appendChild(s); });
    await add('js/shop.js');
    await add('js/order.js');   // commande unique (personnalisation + équipement CarPlay)   // boutique (si absent ou en erreur, le site fonctionne sans)
    await add('js/app.js');
  })();
})();
