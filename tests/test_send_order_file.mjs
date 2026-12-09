// Test de la fonction Edge avec une base et un service d'e-mail SIMULÉS (aucun appel réseau réel).
// node --experimental-strip-types tests/test_send_order_file.mjs
const envs = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'srv', RESEND_API_KEY: 'rk_test', MAIL_FROM: 'Dashmade <a@b.fr>' };
globalThis.Deno = { env: { get: k => envs[k] }, serve: () => {} };
const { handle } = await import('../supabase/functions/send-order-file/index.ts');
const ID = '11111111-1111-4111-8111-111111111111';
let order, admin = true, mails = [], patches = [], mailStatus = 200, signOk = true;
globalThis.fetch = async (url, o = {}) => {
  const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
  if (url.endsWith('/rpc/is_admin')) return J(admin);
  if (url.includes('/rest/v1/shop_orders?') && (!o.method || o.method === 'GET')) return J(order ? [order] : []);
  if (url.includes('/rest/v1/shop_orders?') && o.method === 'PATCH') { patches.push(JSON.parse(o.body)); if (patches.at(-1).file_sent_at) Object.assign(order, patches.at(-1)); return new Response(null, { status: 204 }); }
  if (url.includes('/storage/v1/object/sign/')) return signOk ? J({ signedURL: '/object/sign/dashmade-files/orders/DM-000042/f.zip?token=abc' }) : J({}, 400);
  if (url === 'https://api.resend.com/emails') { mails.push({ ...JSON.parse(o.body), auth: o.headers.Authorization }); return J({ id: 'm1' }, mailStatus); }
  throw new Error('appel inattendu ' + url);
};
const call = (b, h = { Authorization: 'Bearer user-jwt' }) => handle(new Request('https://f/x', { method: 'POST', headers: h, body: JSON.stringify(b) }));
const fresh = () => ({ id: ID, order_number: 'DM-000042', customer_name: 'Zoé <b>', customer_email: 'zoe@example.com', file_path: 'orders/DM-000042/f.zip', file_sent_at: null, customization: { universes: { mode: 'selection', items: [{ name: 'Luxe et élégance' }] } } });
let ok = 0, n = 0; const t = (name, cond, d = '') => { n++; if (cond) ok++; console.log(cond ? 'OK  ' : 'FAIL', name, d); };
order = fresh();
t('sans connexion : 401', (await call({ order_id: ID }, {})).status === 401);
t('commande invalide : 400', (await call({ order_id: 'x' })).status === 400);
admin = false; t('non-admin : 403 et aucun e-mail', (await call({ order_id: ID })).status === 403 && mails.length === 0); admin = true;
const r1 = await call({ order_id: ID }); const j1 = await r1.json();
t('admin : envoi 200', r1.status === 200 && j1.ok === true, JSON.stringify(j1));
t('1 e-mail, bon destinataire, clé en en-tête uniquement', mails.length === 1 && mails[0].to[0] === 'zoe@example.com' && mails[0].auth === 'Bearer rk_test');
t('e-mail contient le lien signé et la personnalisation', mails[0].html.includes('token=abc') && mails[0].html.includes('Luxe'));
t('nom du client échappé (pas de HTML injecté)', !mails[0].html.includes('Zoé <b>') && mails[0].html.includes('Zoé &lt;b&gt;'));
t('commande marquée envoyée', !!order.file_sent_at && patches.at(-1).file_send_error === null);
t('2e envoi sans « renvoyer » : 409, pas de 2e e-mail', (await call({ order_id: ID })).status === 409 && mails.length === 1);
t('renvoi explicite : 200, 2e e-mail', (await call({ order_id: ID, resend: true })).status === 200 && mails.length === 2);
order = fresh(); order.file_path = null; t('sans fichier : 422', (await call({ order_id: ID })).status === 422);
order = fresh(); signOk = false; t('fichier absent du stockage : 502, pas d’e-mail', (await call({ order_id: ID })).status === 502 && mails.length === 2); signOk = true;
order = fresh(); mailStatus = 403; const r2 = await call({ order_id: ID }); t('échec Resend : 502 + erreur enregistrée + pas marquée envoyée', r2.status === 502 && patches.at(-1).file_send_error === 'Resend 403' && !order.file_sent_at); mailStatus = 200;
order = null; t('commande inconnue : 404', (await call({ order_id: ID })).status === 404);
delete envs.RESEND_API_KEY; order = fresh(); t('clé Resend absente : 500 explicite', (await call({ order_id: ID })).status === 500);
console.log(`\nRésultat : ${ok} / ${n}`); process.exit(ok === n ? 0 : 1);
