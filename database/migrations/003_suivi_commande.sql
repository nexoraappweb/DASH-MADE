-- 003 : suivi de commande côté client. Il faut le numéro ET l'e-mail de la commande ; rien d'autre n'est exposé (pas de prix fournisseur, pas d'adresse).
create or replace function public.dm_track_order(p_num text, p_email text) returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'order_number', o.order_number, 'status', o.status, 'total_cents', o.total_cents, 'created_at', o.created_at,
    'items', coalesce((select jsonb_agg(jsonb_build_object('title', i.title_snapshot, 'variant', i.variant_snapshot, 'q', i.quantity, 'unit', i.unit_price_cents) order by i.title_snapshot) from shop_order_items i where i.order_id = o.id), '[]'::jsonb),
    'shipment', (select jsonb_build_object('carrier', s.carrier, 'tracking_number', s.tracking_number, 'tracking_url', s.tracking_url, 'status', s.status) from shop_shipments s where s.order_id = o.id order by s.created_at desc limit 1))
  from shop_orders o where o.order_number = upper(btrim(p_num)) and lower(o.customer_email) = lower(btrim(p_email)) limit 1;
$$;
revoke all on function public.dm_track_order(text, text) from public;
grant execute on function public.dm_track_order(text, text) to anon, authenticated;
