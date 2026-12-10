-- 006 : protection anti-abus des deux fonctions publiques (dm_create_order, dm_track_order).
-- À exécuter APRÈS 001 à 005 (004 doit avoir créé dm_create_order_core). Rejouable sans risque.
-- Principes : limitation de débit par e-mail / adresse IP / commande / global, champ piège (hp) et délai minimum (ms) envoyés par le formulaire,
-- erreurs renvoyées sous la forme { "error": "code" } (et non par exception) pour que les compteurs soient bien conservés.
-- Limites connues : l'adresse IP est lue dans les en-têtes de la requête (cf-connecting-ip / x-forwarded-for) : c'est un garde-fou, pas une garantie.
--   Les limites par e-mail et globales ne dépendent pas de l'IP. Une limite par numéro de commande peut bloquer 15 min un client légitime après 8 essais ratés.

create table if not exists public.dm_rate_limit (
  key          text primary key,
  window_start timestamptz not null default now(),
  hits         integer not null default 0
);
alter table public.dm_rate_limit enable row level security;
revoke all on public.dm_rate_limit from public, anon, authenticated;   -- aucune policy : invisible depuis l'API

create or replace function public.dm_rl_hit(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into public.dm_rate_limit as r (key, window_start, hits) values (left(p_key, 200), now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - p_window then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - p_window then now() else r.window_start end
  returning hits into v;
  if random() < 0.01 then delete from public.dm_rate_limit where window_start < now() - interval '1 day'; end if;   -- ménage
  return v <= p_max;
end $$;
revoke all on function public.dm_rl_hit(text, int, interval) from public, anon, authenticated;

create or replace function public.dm_client_ip() returns text
language plpgsql stable as $$
declare h json;
begin
  h := nullif(current_setting('request.headers', true), '')::json;
  return coalesce(nullif(btrim(h->>'cf-connecting-ip'), ''), nullif(btrim(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1)), ''), 'unknown');
exception when others then return 'unknown';
end $$;
revoke all on function public.dm_client_ip() from public, anon, authenticated;

-- Création de commande protégée.
create or replace function public.dm_create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_ip text := public.dm_client_ip(); v_mail text; v_ms int; v_msg text;
begin
  if jsonb_typeof(p) is distinct from 'object' then return jsonb_build_object('error', 'invalid_items'); end if;
  v_mail := lower(btrim(coalesce(p #>> '{customer,email}', '')));
  -- champ piège : un humain ne le remplit jamais. Réponse neutre, rien n'est enregistré.
  if btrim(coalesce(p->>'hp', '')) <> '' then return jsonb_build_object('order_number', 'DM-000000', 'total_cents', 0); end if;
  -- délai minimum entre l'ouverture du formulaire et l'envoi (1,5 s) : exigé, absent = refusé.
  if coalesce(p->>'ms', '') !~ '^[0-9]{1,9}$' then return jsonb_build_object('error', 'bot_check'); end if;
  v_ms := (p->>'ms')::int;
  if v_ms < 1500 then return jsonb_build_object('error', 'bot_check'); end if;
  -- limitation de débit (les compteurs sont validés même si la commande est ensuite refusée)
  if not public.dm_rl_hit('ord:mail:' || v_mail, 5, interval '1 hour')
     or (v_ip <> 'unknown' and not public.dm_rl_hit('ord:ip:' || v_ip, 10, interval '1 hour'))
     or not public.dm_rl_hit('ord:all', 200, interval '1 hour') then
    return jsonb_build_object('error', 'rate_limited');
  end if;
  begin
    return public.dm_create_order_core(p);
  exception when others then
    v_msg := sqlerrm;
    -- seuls les codes prévus sont renvoyés ; toute autre erreur reste interne.
    if v_msg in ('perso_price_missing', 'invalid_customer', 'invalid_items', 'invalid_customization', 'carplay_disabled', 'price_changed') then
      return jsonb_build_object('error', v_msg);
    end if;
    return jsonb_build_object('error', 'server_error');
  end;
end $$;
revoke all on function public.dm_create_order(jsonb) from public;
grant execute on function public.dm_create_order(jsonb) to anon, authenticated;

-- Suivi protégé : même résultat que la migration 003, avec limitation de débit (essais par commande, par IP, global).
create or replace function public.dm_track_order(p_num text, p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_ip text := public.dm_client_ip(); v_num text := upper(btrim(coalesce(p_num, ''))); r jsonb;
begin
  if length(v_num) > 20 or length(coalesce(p_email, '')) > 160 then return null; end if;
  if not public.dm_rl_hit('trk:num:' || v_num, 8, interval '15 minutes')
     or (v_ip <> 'unknown' and not public.dm_rl_hit('trk:ip:' || v_ip, 40, interval '15 minutes'))
     or not public.dm_rl_hit('trk:all', 1000, interval '15 minutes') then
    return jsonb_build_object('error', 'rate_limited');
  end if;
  select jsonb_build_object(
    'order_number', o.order_number, 'status', o.status, 'total_cents', o.total_cents, 'created_at', o.created_at,
    'items', coalesce((select jsonb_agg(jsonb_build_object('title', i.title_snapshot, 'variant', i.variant_snapshot, 'q', i.quantity, 'unit', i.unit_price_cents) order by i.title_snapshot) from shop_order_items i where i.order_id = o.id), '[]'::jsonb),
    'shipment', (select jsonb_build_object('carrier', s.carrier, 'tracking_number', s.tracking_number, 'tracking_url', s.tracking_url, 'status', s.status) from shop_shipments s where s.order_id = o.id order by s.created_at desc limit 1))
  into r from shop_orders o where o.order_number = v_num and lower(o.customer_email) = lower(btrim(p_email)) limit 1;
  return r;
end $$;
revoke all on function public.dm_track_order(text, text) from public;
grant execute on function public.dm_track_order(text, text) to anon, authenticated;
