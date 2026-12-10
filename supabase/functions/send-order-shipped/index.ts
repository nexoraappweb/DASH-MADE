// Dashmade : e-mail « Ta commande est expédiée » (transporteur, n° de suivi, bouton de suivi), déclenché par l'administrateur depuis Admin › Commandes.
// Secrets : RESEND_API_KEY, MAIL_FROM (comme send-order-file). Facultatif : ALLOWED_ORIGIN, SITE_URL (adresse du site, pour le lien « suivre sur le site »).
const env = (k: string): string => Deno.env.get(k) ?? '';
const esc = (s: string): string => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cors = (): Record<string, string> => ({ 'Access-Control-Allow-Origin': env('ALLOWED_ORIGIN') || '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' });
const out = (status: number, body: Record<string, unknown>): Response => new Response(JSON.stringify(body), { status, headers: { ...cors(), 'Content-Type': 'application/json' } });
const svc = (): Record<string, string> => ({ apikey: env('SUPABASE_SERVICE_ROLE_KEY'), Authorization: 'Bearer ' + env('SUPABASE_SERVICE_ROLE_KEY'), 'Content-Type': 'application/json' });

export async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() });
  if (req.method !== 'POST') return out(405, { error: 'method_not_allowed', message: 'Méthode non autorisée.' });
  const auth = req.headers.get('Authorization') ?? '';
  if (!/^Bearer\s+\S+/.test(auth)) return out(401, { error: 'unauthorized', message: 'Connexion administrateur requise.' });
  let body: { order_id?: string; resend?: boolean } = {};
  try { body = await req.json(); } catch { /* corps invalide */ }
  if (!body.order_id || !UUID.test(body.order_id)) return out(400, { error: 'invalid_order', message: 'Commande invalide.' });
  const base = env('SUPABASE_URL');
  if (!base || !env('SUPABASE_SERVICE_ROLE_KEY') || !env('RESEND_API_KEY') || !env('MAIL_FROM')) return out(500, { error: 'not_configured', message: 'Envoi d’e-mail non configuré (RESEND_API_KEY, MAIL_FROM).' });

  const chk = await fetch(base + '/rest/v1/rpc/is_admin', { method: 'POST', headers: { apikey: env('SUPABASE_ANON_KEY'), Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (!chk.ok || (await chk.json()) !== true) return out(403, { error: 'forbidden', message: 'Réservé aux administrateurs.' });

  const r = await fetch(base + '/rest/v1/shop_orders?id=eq.' + body.order_id + '&select=id,order_number,customer_name,customer_email,status,shipped_email_sent_at,shop_shipments(carrier,tracking_number,tracking_url,estimated_delivery)&shop_shipments.order=created_at.desc&shop_shipments.limit=1', { headers: svc() });
  const rows = r.ok ? await r.json() : null;
  const o = Array.isArray(rows) ? rows[0] : null;
  if (!o) return out(404, { error: 'not_found', message: 'Commande introuvable.' });
  const sh = (o.shop_shipments || [])[0] || {};
  if (o.status !== 'shipped') return out(422, { error: 'not_shipped', message: 'Passe d’abord la commande au statut « Expédiée ».' });
  if (!sh.tracking_number) return out(422, { error: 'no_tracking', message: 'Ajoute le numéro de suivi avant d’envoyer l’e-mail.' });
  if (!o.customer_email) return out(422, { error: 'no_email', message: 'Cette commande n’a pas d’adresse e-mail.' });
  if (o.shipped_email_sent_at && !body.resend) return out(409, { error: 'already_sent', message: 'L’e-mail d’expédition a déjà été envoyé.' });

  const url = /^https:\/\//i.test(sh.tracking_url || '') ? sh.tracking_url : 'https://t.17track.net/fr#nums=' + encodeURIComponent(sh.tracking_number);
  const eta = sh.estimated_delivery ? new Date(sh.estimated_delivery + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const site = env('SITE_URL');
  const html = `<p>Bonjour ${esc(o.customer_name || '')},</p><p>Bonne nouvelle : ton adaptateur CarPlay sans fil (commande <b>${esc(o.order_number)}</b>) vient d’être expédié.</p>`
    + `<p>Transporteur : <b>${esc(sh.carrier || 'voir lien de suivi')}</b><br>N° de suivi : <b>${esc(sh.tracking_number)}</b>${eta ? '<br>Livraison estimée : <b>' + esc(eta) + '</b>' : ''}</p>`
    + `<p><a href="${esc(url)}">Suivre mon colis</a></p>`
    + (site ? `<p>Tu peux aussi suivre ta commande sur <a href="${esc(site)}">${esc(site)}</a> avec ton numéro de commande et ton e-mail.</p>` : '') + `<p>Dashmade</p>`;
  const text = `Bonjour ${o.customer_name || ''},\n\nTon adaptateur CarPlay sans fil (commande ${o.order_number}) vient d'être expédié.\nTransporteur : ${sh.carrier || '-'}\nN° de suivi : ${sh.tracking_number}${eta ? '\nLivraison estimée : ' + eta : ''}\nSuivre mon colis : ${url}\n\nDashmade`;
  const m = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env('RESEND_API_KEY'), 'Content-Type': 'application/json', 'Idempotency-Key': 'dm-ship-' + o.id + '-' + (body.resend ? Date.now() : '1') },
    body: JSON.stringify({ from: env('MAIL_FROM'), to: [o.customer_email], subject: 'Ta commande Dashmade ' + o.order_number + ' est expédiée', html, text }) });
  if (!m.ok) return out(502, { error: 'mail_failed', message: 'L’e-mail n’a pas pu être envoyé (' + m.status + '). Vérifie la clé et le domaine d’envoi Resend.' });
  const now = new Date().toISOString();
  const u = await fetch(base + '/rest/v1/shop_orders?id=eq.' + o.id, { method: 'PATCH', headers: { ...svc(), Prefer: 'return=minimal' }, body: JSON.stringify({ shipped_email_sent_at: now }) });
  return out(200, { ok: true, sent_at: now, ...(u.ok ? {} : { warning: 'E-mail envoyé mais statut non enregistré (migration 008 ?).' }) });
}
Deno.serve(handle);
