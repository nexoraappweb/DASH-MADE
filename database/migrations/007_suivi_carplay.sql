-- 007 : suivi de commande complet pour l'équipement CarPlay sans fil (colis) + fichier de personnalisation.
-- À exécuter APRÈS 001 à 006. Rejouable. Ajoute : date de livraison estimée, historique daté des statuts, nouvelle version de dm_track_order.
alter table public.shop_shipments add column if not exists estimated_delivery date;

create table if not exists public.shop_order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.shop_orders (id) on delete cascade,
  code text not null,
  at timestamptz not null default now()
);
create index if not exists shop_order_events_order_idx on public.shop_order_events (order_id, at);
alter table public.shop_order_events enable row level security;
revoke all on public.shop_order_events from public, anon, authenticated;
grant select on public.shop_order_events to authenticated;
drop policy if exists shop_order_events_admin_select on public.shop_order_events;
create policy shop_order_events_admin_select on public.shop_order_events for select to authenticated using (public.is_admin());

create or replace function public.dm_log_order_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.shop_order_events (order_id, code) values (new.id, new.status);
  end if;
  return new;
end $$;
revoke all on function public.dm_log_order_status() from public, anon, authenticated;
drop trigger if exists shop_orders_log_status on public.shop_orders;
create trigger shop_orders_log_status after insert or update of status on public.shop_orders for each row execute function public.dm_log_order_status();
-- commandes existantes : un premier point d'historique
insert into public.shop_order_events (order_id, code, at)
select o.id, o.status, o.updated_at from public.shop_orders o where not exists (select 1 from public.shop_order_events e where e.order_id = o.id);

-- Suivi client : même protections que 006 (limitation de débit) + équipement, ville de livraison, dates, fichier. Ni rue, ni téléphone, ni prix fournisseur.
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
    'has_equipment', (o.notes like 'Option B%' or exists (select 1 from shop_order_items i where i.order_id = o.id and i.product_id is not null)),
    'ship_zip', nullif(o.shipping_address->>'zip', ''), 'ship_city', nullif(o.shipping_address->>'city', ''),
    'file_sent_at', o.file_sent_at,
    'items', coalesce((select jsonb_agg(jsonb_build_object('title', i.title_snapshot, 'variant', i.variant_snapshot, 'q', i.quantity, 'unit', i.unit_price_cents) order by i.title_snapshot) from shop_order_items i where i.order_id = o.id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('code', e.code, 'at', e.at) order by e.at) from shop_order_events e where e.order_id = o.id), '[]'::jsonb),
    'shipment', (select jsonb_build_object('carrier', s.carrier, 'tracking_number', s.tracking_number, 'tracking_url', s.tracking_url, 'status', s.status, 'shipped_at', s.shipped_at, 'delivered_at', s.delivered_at, 'estimated_delivery', s.estimated_delivery) from shop_shipments s where s.order_id = o.id order by s.created_at desc limit 1))
  into r from shop_orders o where o.order_number = v_num and lower(o.customer_email) = lower(btrim(p_email)) limit 1;
  return r;
end $$;
revoke all on function public.dm_track_order(text, text) from public;
grant execute on function public.dm_track_order(text, text) to anon, authenticated;
