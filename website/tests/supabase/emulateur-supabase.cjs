/*
 * ÉMULATEUR SUPABASE POUR LES TESTS (aucun vrai projet n'est contacté)
 * ---------------------------------------------------------------------
 * Intercepte dans Playwright les requêtes du VRAI client supabase-js (js/vendor/supabase.js)
 * vers https://dashmade-test.supabase.co et les exécute sur une vraie base PostgreSQL 17
 * (PGlite) contenant la migration DASHMADE. Chaque requête est jouée avec le rôle
 * PostgreSQL correspondant (anon / authenticated) et les « claims » JWT, comme PostgREST :
 * les politiques RLS de la migration s'appliquent donc réellement.
 *
 * Émulé (sous-ensemble utilisé par DASHMADE) :
 *   - Auth  : connexion e-mail + mot de passe, utilisateur courant, déconnexion, mot de passe oublié.
 *   - REST  : select / insert / upsert / update / delete, filtres eq et in, tri, RPC.
 *   - Storage : dépôt (multipart), suppression, URL publiques, URL signées.
 * Limites : pas de vérification de signature JWT, pas de Realtime, sous-ensemble de PostgREST.
 */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = process.env.DASHMADE_ROOT || path.resolve(__dirname, "..", "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (payload) => `${b64u({ alg: "HS256", typ: "JWT" })}.${b64u(payload)}.${crypto.randomBytes(16).toString("base64url")}`;
const unjwt = (t) => { try { return JSON.parse(Buffer.from(String(t).split(".")[1], "base64url").toString()); } catch (e) { return null; } };
const TABLES = new Set(["categories", "creations", "realisations", "prestations", "faq", "etapes", "compatibilites", "contenu", "brouillons", "medias", "demandes"]);
const ident = (s) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw Object.assign(new Error("identifiant refusé : " + s), { code: "PGRST100" }); return `"${s}"`; };

class SupabaseEmulator {
  constructor({ url = "https://dashmade-test.supabase.co" } = {}) {
    this.url = url;
    this.anonKey = jwt({ iss: "supabase", ref: "dashmade-test", role: "anon", iat: 1700000000, exp: 4100000000 });
    this.users = new Map(); // email -> { id, password }
    this.files = new Map(); // "bucket/name" -> { buf, type }
    this.signed = new Map(); // token -> "bucket/name"
    this.log = []; // journal des requêtes (méthode, chemin, statut)
    this.offline = false; // simulation de coupure réseau
    this.chain = Promise.resolve();
  }
  async init({ seed = true } = {}) {
    const { PGlite } = await import("@electric-sql/pglite");
    this.db = new PGlite();
    await this.db.exec(read("tests/supabase/environnement-supabase-simule.sql"));
    await this.db.exec(read("supabase/migrations/20261208120000_dashmade_schema.sql"));
    if (seed) await this.db.exec(read("supabase/02_contenu_de_depart.sql"));
    return this;
  }
  // Comptes : l'admin doit d'abord figurer dans prive.admins (sinon le déclencheur refuse le compte).
  async addAdminEmail(email) { await this.db.query("insert into prive.admins (email) values (lower($1)) on conflict do nothing", [email]); }
  async createUser(email, password, { bypassTrigger = false } = {}) {
    const id = crypto.randomUUID();
    if (bypassTrigger) await this.db.exec("alter table auth.users disable trigger dashmade_limiter_inscriptions");
    try { await this.db.query("insert into auth.users (id, email) values ($1, $2)", [id, email]); }
    finally { if (bypassTrigger) await this.db.exec("alter table auth.users enable trigger dashmade_limiter_inscriptions"); }
    this.users.set(email.toLowerCase(), { id, password, email });
    return id;
  }
  // Exécution sérialisée (une seule connexion PGlite)
  run(fn) { const p = this.chain.then(fn); this.chain = p.catch(() => {}); return p; }
  sql(text, params) { return this.run(() => this.db.query(text, params)); }
  as(claims, fn) {
    return this.run(async () => {
      await this.db.exec("begin");
      try {
        await this.db.exec(`set local role ${claims.role === "authenticated" ? "authenticated" : "anon"}`);
        await this.db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
        const r = await fn(this.db);
        await this.db.exec("commit");
        return r;
      } catch (e) { await this.db.exec("rollback").catch(() => {}); throw e; }
    });
  }
  session(u) {
    const now = Math.floor(Date.now() / 1000);
    const user = { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: new Date().toISOString(), app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    return { access_token: jwt({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", iat: now, exp: now + 3600, session_id: crypto.randomUUID() }), token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: crypto.randomBytes(12).toString("hex") + ":" + u.id, user };
  }

  // ------------------------------------------------------------------ Playwright
  async attach(context) {
    await context.route(this.url + "/**", (route) => this.handle(route).catch((e) => { console.error("[émulateur]", e); return route.fulfill({ status: 500, body: String(e) }); }));
  }
  async handle(route) {
    const req = route.request(), u = new URL(req.url()), method = req.method();
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS", "access-control-expose-headers": "content-range, x-total-count" };
    if (this.offline) return route.abort("internetdisconnected");
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const h = req.headers(), tok = (h.authorization || "").replace(/^Bearer\s+/i, ""), p = unjwt(tok) || {};
    const claims = p.role === "authenticated" && p.sub ? { sub: p.sub, email: p.email, role: "authenticated", aud: "authenticated" } : { role: "anon" };
    const send = (status, body, extra = {}) => { this.log.push({ method, path: u.pathname, status }); return route.fulfill({ status, headers: { ...cors, "content-type": "application/json", ...extra }, body: body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body) }); };
    const pathname = u.pathname;
    try {
      if (pathname.startsWith("/auth/v1/")) return await this.auth(pathname.slice(9), method, u, req, claims, send);
      if (pathname.startsWith("/rest/v1/")) return await this.rest(pathname.slice(9), method, u, req, claims, send);
      if (pathname.startsWith("/storage/v1/")) return await this.storage(pathname.slice(12), method, u, req, claims, send, route, cors);
      return send(404, { message: "inconnu" });
    } catch (e) {
      const code = e.code || "XX000";
      const status = code === "42501" ? (claims.role === "anon" ? 401 : 403) : ["23505", "23503", "23001"].includes(code) ? 409 : code.startsWith("PGRST") ? 406 : 400;
      return send(status, { code, message: e.message, details: e.detail || null, hint: e.hint || null });
    }
  }

  async auth(p, method, u, req, claims, send) {
    if (p === "token" && method === "POST") {
      const body = JSON.parse(req.postData() || "{}"), g = u.searchParams.get("grant_type");
      if (g === "password") {
        const usr = this.users.get(String(body.email || "").toLowerCase());
        if (!usr || usr.password !== body.password) return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
        return send(200, this.session(usr));
      }
      if (g === "refresh_token") {
        const id = String(body.refresh_token || "").split(":")[1], usr = [...this.users.values()].find((x) => x.id === id);
        return usr ? send(200, this.session(usr)) : send(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
      }
    }
    if (p === "user" && (method === "GET" || method === "PUT")) {
      const usr = [...this.users.values()].find((x) => x.id === claims.sub);
      if (!usr) return send(401, { code: 401, error_code: "no_authorization", msg: "Not authenticated" });
      if (method === "PUT") { const b = JSON.parse(req.postData() || "{}"); if (b.password) usr.password = b.password; }
      return send(200, this.session(usr).user);
    }
    if (p === "logout") return send(204);
    if (p === "recover") { this.lastRecover = JSON.parse(req.postData() || "{}").email; return send(200, {}); }
    return send(404, { code: 404, msg: "route auth non émulée : " + p });
  }

  async rest(p, method, u, req, claims, send) {
    const prefer = req.headers().prefer || "", accept = req.headers().accept || "";
    if (p.startsWith("rpc/")) {
      const fn = p.slice(4); ident(fn);
      const r = await this.as(claims, (db) => db.query(`select to_json(public.${ident(fn)}()) as r`));
      return send(200, r.rows[0].r);
    }
    if (!TABLES.has(p)) return send(404, { code: "PGRST205", message: "Table inconnue : " + p });
    const T = "public." + ident(p), params = [], where = [];
    let select = "*", order = "";
    for (const [k, v] of u.searchParams) {
      if (k === "select") select = v === "*" ? "*" : v.split(",").map((c) => ident(c.trim())).join(", ");
      else if (k === "order") order = " order by " + v.split(",").map((o) => { const [c, dir = "asc", nulls] = o.split("."); return `${ident(c)} ${dir === "desc" ? "desc" : "asc"}${nulls === "nullsfirst" ? " nulls first" : nulls === "nullslast" ? " nulls last" : ""}`; }).join(", ");
      else if (["on_conflict", "columns", "limit", "offset"].includes(k)) continue;
      else {
        const m = /^(eq|neq|in|is)\.(.*)$/s.exec(v); if (!m) throw Object.assign(new Error("filtre non émulé : " + v), { code: "PGRST100" });
        const col = ident(k);
        if (m[1] === "eq") { params.push(m[2]); where.push(`${col}::text = $${params.length}`); }
        if (m[1] === "neq") { params.push(m[2]); where.push(`${col}::text <> $${params.length}`); }
        if (m[1] === "in") { params.push(m[2].replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, ""))); where.push(`${col}::text = any($${params.length}::text[])`); }
        if (m[1] === "is") where.push(`${col} is ${m[2] === "null" ? "null" : m[2] === "true" ? "true" : "false"}`);
      }
    }
    const W = where.length ? " where " + where.join(" and ") : "";
    const single = accept.includes("vnd.pgrst.object");
    const wantRows = /return=representation/.test(prefer) || method === "GET";
    const out = (rows, status) => {
      if (!wantRows) return send(method === "POST" ? 201 : 204);
      if (single) { if (rows.length !== 1) return send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${rows.length} rows` }); return send(status, rows[0]); }
      return send(status, rows);
    };
    if (method === "GET") {
      const r = await this.as(claims, (db) => db.query(`select coalesce(json_agg(t), '[]'::json) as j from (select ${select} from ${T}${W}${order}) t`, params));
      return out(r.rows[0].j, 200);
    }
    if (method === "POST") {
      const body = JSON.parse(req.postData() || "[]"), list = Array.isArray(body) ? body : [body];
      const keys = [...new Set(list.flatMap((o) => Object.keys(o)))].map(ident);
      let conflict = "";
      if (/resolution=(merge|ignore)-duplicates/.test(prefer)) {
        const pk = u.searchParams.get("on_conflict") ? u.searchParams.get("on_conflict").split(",").map(ident) : (await this.sql(`select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indrelid = $1::regclass and i.indisprimary`, [T])).rows.map((r) => ident(r.attname));
        const upd = keys.filter((k) => !pk.includes(k));
        conflict = /ignore-duplicates/.test(prefer) || !upd.length ? ` on conflict (${pk.join(", ")}) do nothing` : ` on conflict (${pk.join(", ")}) do update set ${upd.map((k) => `${k} = excluded.${k}`).join(", ")}`;
      }
      const ins = `insert into ${T} (${keys.join(", ")}) select ${keys.join(", ")} from json_populate_recordset(null::${T}, $1::json)${conflict}`;
      // Comme PostgREST : sans « return=representation », pas de RETURNING (le droit de lecture n'est pas exigé).
      if (!wantRows) { await this.as(claims, (db) => db.query(ins, [JSON.stringify(list)])); return out([], 201); }
      const r = await this.as(claims, (db) => db.query(`with ins as (${ins} returning *) select coalesce(json_agg(ins), '[]'::json) as j from ins`, [JSON.stringify(list)]));
      return out(r.rows[0].j, 201);
    }
    if (method === "PATCH") {
      const body = JSON.parse(req.postData() || "{}"), keys = Object.keys(body).map(ident);
      params.push(JSON.stringify(body));
      const sql = `with up as (update ${T} set (${keys.join(", ")}) = (select ${keys.join(", ")} from json_populate_record(null::${T}, $${params.length}::json))${W} returning *) select coalesce(json_agg(up), '[]'::json) as j from up`;
      const q = keys.length === 1 ? sql.replace(/set \(([^)]+)\) = \(select ([^)]+?) from/, "set $1 = (select $2 from") : sql;
      if (!wantRows) { await this.as(claims, (db) => db.query(q.replace(/^with up as \((.*) returning \*\) select .*$/s, "$1"), params)); return out([], 204); }
      const r = await this.as(claims, (db) => db.query(q, params));
      return out(r.rows[0].j, 200);
    }
    if (method === "DELETE") {
      if (!wantRows) { await this.as(claims, (db) => db.query(`delete from ${T}${W}`, params)); return out([], 204); }
      const r = await this.as(claims, (db) => db.query(`with d as (delete from ${T}${W} returning *) select coalesce(json_agg(d), '[]'::json) as j from d`, params));
      return out(r.rows[0].j, 200);
    }
    return send(405, { message: "méthode non émulée" });
  }

  async storage(p, method, u, req, claims, send, route, cors) {
    const seg = p.split("/").map(decodeURIComponent);
    const serve = (key) => { const f = this.files.get(key); this.log.push({ method, path: u.pathname, status: f ? 200 : 404 }); return f ? route.fulfill({ status: 200, headers: { ...cors, "content-type": f.type, "cache-control": "no-store" }, body: f.buf }) : route.fulfill({ status: 404, headers: cors, body: "{}" }); };
    // URL publique : bucket public uniquement
    if (method === "GET" && seg[0] === "object" && seg[1] === "public") {
      const bucket = seg[2], name = seg.slice(3).join("/");
      const b = await this.sql("select public from storage.buckets where id = $1", [bucket]);
      if (!b.rows[0] || !b.rows[0].public) return send(400, { statusCode: "404", error: "Bucket not found", message: "Bucket not found" });
      return serve(bucket + "/" + name);
    }
    // URL signée
    if (seg[0] === "object" && seg[1] === "sign") {
      const bucket = seg[2], name = seg.slice(3).join("/");
      if (method === "POST") {
        const r = await this.as(claims, (db) => db.query("select 1 from storage.objects where bucket_id = $1 and name = $2", [bucket, name]));
        if (!r.rows.length) return send(400, { statusCode: "404", error: "not_found", message: "Object not found" });
        const t = crypto.randomBytes(16).toString("hex"); this.signed.set(t, bucket + "/" + name);
        return send(200, { signedURL: `/object/sign/${bucket}/${name}?token=${t}` });
      }
      if (method === "GET") { const key = this.signed.get(u.searchParams.get("token")); return key === bucket + "/" + name ? serve(key) : send(400, { statusCode: "400", error: "InvalidJWT", message: "invalid signature" }); }
    }
    // Dépôt
    if (seg[0] === "object" && (method === "POST" || method === "PUT") && seg.length >= 3) {
      const bucket = seg[1], name = seg.slice(2).join("/");
      const { buf, type } = parseUpload(req);
      const b = (await this.sql("select file_size_limit, allowed_mime_types from storage.buckets where id = $1", [bucket])).rows[0];
      if (!b) return send(400, { statusCode: "404", error: "Bucket not found", message: "Bucket not found" });
      if (b.allowed_mime_types && !b.allowed_mime_types.includes(type)) return send(400, { statusCode: "415", error: "invalid_mime_type", message: `mime type ${type} is not supported` });
      if (b.file_size_limit && buf.length > Number(b.file_size_limit)) return send(400, { statusCode: "413", error: "Payload too large", message: "The object exceeded the maximum allowed size" });
      try {
        // Dépôt simple : seul le droit INSERT est exigé (pas de RETURNING, donc pas de droit de lecture),
        // comme l'indique la documentation Supabase Storage (upload = insert ; upsert = select + insert + update).
        const id = crypto.randomUUID();
        await this.as(claims, (db) => db.query("insert into storage.objects (id, bucket_id, name, owner, metadata) values ($1, $2, $3, $4, $5)", [id, bucket, name, claims.sub || null, JSON.stringify({ mimetype: type, size: buf.length })]));
        this.files.set(bucket + "/" + name, { buf, type });
        return send(200, { Key: bucket + "/" + name, Id: id });
      } catch (e) {
        if (e.code === "23505") return send(400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
        if (e.code === "42501") return send(400, { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" });
        throw e;
      }
    }
    // Suppression
    if (seg[0] === "object" && method === "DELETE" && seg.length === 2) {
      const bucket = seg[1], names = (JSON.parse(req.postData() || "{}").prefixes || []).map(String);
      const r = await this.as(claims, (db) => db.query("delete from storage.objects where bucket_id = $1 and name = any($2::text[]) returning name", [bucket, names]));
      r.rows.forEach((x) => this.files.delete(bucket + "/" + x.name));
      return send(200, r.rows.map((x) => ({ name: x.name, bucket_id: bucket })));
    }
    return send(404, { message: "route storage non émulée : " + p });
  }
}

// Extraction du fichier d'un envoi multipart (FormData de storage-js) ou brut
function parseUpload(req) {
  const ct = req.headers()["content-type"] || "", raw = req.postDataBuffer() || Buffer.alloc(0);
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(ct);
  if (!/multipart\/form-data/i.test(ct) || !m) return { buf: raw, type: ct.split(";")[0] || "application/octet-stream" };
  const boundary = Buffer.from("--" + (m[1] || m[2]));
  let pos = raw.indexOf(boundary), file = null;
  while (pos !== -1) {
    const next = raw.indexOf(boundary, pos + boundary.length); if (next === -1) break;
    const part = raw.subarray(pos + boundary.length + 2, next - 2), sep = part.indexOf("\r\n\r\n");
    const head = part.subarray(0, sep).toString(), body = part.subarray(sep + 4);
    if (/filename=/i.test(head) || /name=""/.test(head)) file = { buf: Buffer.from(body), type: (/content-type:\s*([^\r\n]+)/i.exec(head) || [])[1] || "application/octet-stream" };
    pos = next;
  }
  return file || { buf: raw, type: "application/octet-stream" };
}

module.exports = { SupabaseEmulator };
