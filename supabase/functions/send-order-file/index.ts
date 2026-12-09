// Dashmade : envoi du fichier personnalisé au client, APRÈS accord de l'administrateur (clic « Approuver et envoyer » dans l'admin).
// Secrets (jamais dans le code public) : RESEND_API_KEY, MAIL_FROM ; SUPABASE_URL, SUPABASE_ANON_KEY et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.
// Variables facultatives : ALLOWED_ORIGIN (adresse du site), LINK_DAYS (validité du lien, 1 à 7 jours, 7 par défaut).
const env = (k: string): string => Deno.env.get(k) ?? '';
const esc = (s: string): string => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cors(): Record<string, string> {
  return { 'Access-Control-Allow-Origin': env('ALLOWED_ORIGIN') || '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
}
function out(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(), 'Content-Type': 'application/json' } });
}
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

  // 1. Seul un administrateur (table admin_users) peut déclencher l'envoi.
  const chk = await fetch(base + '/rest/v1/rpc/is_admin', { method: 'POST', headers: { apikey: env('SUPABASE_ANON_KEY'), Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (!chk.ok || (await chk.json()) !== true) return out(403, { error: 'forbidden', message: 'Réservé aux administrateurs.' });

  // 2. Commande.
  const r = await fetch(base + '/rest/v1/shop_orders?id=eq.' + body.order_id + '&select=id,order_number,customer_name,customer_email,file_path,file_name,file_sent_at,customization', { headers: svc() });
  const rows = r.ok ? await r.json() : null;
  const o = Array.isArray(rows) ? rows[0] : null;
  if (!o) return out(404, { error: 'not_found', message: 'Commande introuvable.' });
  if (!o.file_path) return out(422, { error: 'no_file', message: 'Dépose d’abord le fichier de cette commande.' });
  if (!o.customer_email) return out(422, { error: 'no_email', message: 'Cette commande n’a pas d’adresse e-mail.' });
  if (o.file_sent_at && !body.resend) return out(409, { error: 'already_sent', message: 'Le fichier a déjà été envoyé. Utilise « Renvoyer » pour le renvoyer.' });

  // 3. Lien temporaire (le bucket reste privé).
  const days = Math.min(7, Math.max(1, Number(env('LINK_DAYS')) || 7));
  const s = await fetch(base + '/storage/v1/object/sign/dashmade-files/' + o.file_path.split('/').map(encodeURIComponent).join('/'), { method: 'POST', headers: svc(), body: JSON.stringify({ expiresIn: days * 86400 }) });
  const sj = s.ok ? await s.json() : null;
  if (!sj || !sj.signedURL) return out(502, { error: 'sign_failed', message: 'Impossible de créer le lien du fichier (fichier absent du stockage ?).' });
  const link = base + '/storage/v1' + sj.signedURL;

  // 4. E-mail (Resend). Aucune donnée bancaire.
  const z = (o.customization && o.customization.universes) || {};
  const univ = z.mode === 'all' ? 'Tous les univers' : Array.isArray(z.items) ? z.items.map((i: { name?: string }) => i.name).join(', ') : '';
  const name = esc(o.customer_name || '');
  const html = `<p>Bonjour ${name},</p><p>Ton fichier Dashmade personnalisé pour la commande <b>${esc(o.order_number)}</b> est prêt.${univ ? '<br>Personnalisation : ' + esc(univ) + '.' : ''}</p>`
    + `<p><a href="${esc(link)}">Télécharger mon fichier</a></p><p>Ce lien est valable ${days} jour${days > 1 ? 's' : ''}. Si besoin, réponds à cet e-mail et nous t’en enverrons un nouveau.</p><p>Dashmade</p>`;
  const text = `Bonjour ${o.customer_name || ''},\n\nTon fichier Dashmade personnalisé pour la commande ${o.order_number} est prêt.\nTélécharger : ${link}\n\nCe lien est valable ${days} jour(s).\n\nDashmade`;
  const m = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env('RESEND_API_KEY'), 'Content-Type': 'application/json', 'Idempotency-Key': 'dm-file-' + o.id + '-' + (body.resend ? Date.now() : '1') },
    body: JSON.stringify({ from: env('MAIL_FROM'), to: [o.customer_email], subject: 'Ton fichier Dashmade – commande ' + o.order_number, html, text }) });
  const patch = (b: Record<string, unknown>) => fetch(base + '/rest/v1/shop_orders?id=eq.' + o.id, { method: 'PATCH', headers: { ...svc(), Prefer: 'return=minimal' }, body: JSON.stringify(b) });
  if (!m.ok) {
    await patch({ file_send_error: ('Resend ' + m.status).slice(0, 200) });
    return out(502, { error: 'mail_failed', message: 'L’e-mail n’a pas pu être envoyé (' + m.status + '). Vérifie la clé et le domaine d’envoi Resend.' });
  }
  const now = new Date().toISOString();
  const u = await patch({ file_approved_at: o.file_sent_at ? undefined : now, file_sent_at: now, file_send_error: null });
  return out(200, { ok: true, sent_at: now, ...(u.ok ? {} : { warning: 'E-mail envoyé mais statut non enregistré.' }) });
}
Deno.serve(handle);
