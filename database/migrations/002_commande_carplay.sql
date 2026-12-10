-- 002 : commande unique Dashmade (personnalisation + équipement CarPlay optionnel).
-- Les prix sont RECALCULÉS ici depuis shop_products / shop_variants / shop_settings : le navigateur n'est jamais cru sur parole.
-- Réglages lus (shop_settings) : perso_cents (obligatoire), shipping_cents, carplay_enabled, max_qty.
create or replace function public.dm_create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perso int; v_ship int := 0; v_max int; v_sub int; v_total int; v_id uuid; v_num text; n_eq int := 0; q int; unit int;
  it jsonb; pr public.shop_products; va public.shop_variants;
  v_name text := btrim(coalesce(p #>> '{customer,name}', '')); v_mail text := btrim(coalesce(p #>> '{customer,email}', ''));
begin
  select trim(both '"' from value::text)::numeric::int into v_perso from shop_settings where key = 'perso_cents';
  if v_perso is null or v_perso <= 0 then raise exception 'perso_price_missing'; end if;
  select coalesce((select trim(both '"' from value::text)::numeric::int from shop_settings where key = 'max_qty'), 10) into v_max;
  if length(v_name) < 2 or v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_customer'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') > 10 then raise exception 'invalid_items'; end if;
  if jsonb_array_length(p->'items') > 0 then
    if coalesce((select trim(both '"' from value::text) from shop_settings where key = 'carplay_enabled'), 'true') = 'false' then raise exception 'carplay_disabled'; end if;
    select coalesce((select trim(both '"' from value::text)::numeric::int from shop_settings where key = 'shipping_cents'), 0) into v_ship;
  end if;
  insert into shop_orders (status, payment_status, customer_name, customer_email, customer_phone, shipping_address, currency, notes)
  values ('awaiting_payment', 'none', left(v_name, 120), left(v_mail, 160), left(btrim(coalesce(p #>> '{customer,phone}', '')), 30),
    jsonb_build_object('line1', left(coalesce(p #>> '{address,line1}', ''), 160), 'zip', left(coalesce(p #>> '{address,zip}', ''), 10), 'city', left(coalesce(p #>> '{address,city}', ''), 80)),
    'EUR', case when jsonb_array_length(p->'items') > 0 then 'Option B : personnalisation + équipement CarPlay' else 'Option A : personnalisation seule' end)
  returning id, order_number into v_id, v_num;
  insert into shop_order_items (order_id, title_snapshot, quantity, unit_price_cents) values (v_id, 'Personnalisation Dashmade : accès complet', 1, v_perso);
  v_sub := v_perso;
  for it in select * from jsonb_array_elements(p->'items') loop
    q := (it->>'q')::int;
    select * into pr from shop_products where id = (it->>'pid')::uuid and visible and availability = 'in_stock';
    if not found or q not between 1 and v_max then raise exception 'invalid_items'; end if;
    va := null;
    if it->>'vid' is not null then
      select * into va from shop_variants where id = (it->>'vid')::uuid and product_id = pr.id and available;
      if not found then raise exception 'invalid_items'; end if;
    end if;
    unit := pr.price_cents + coalesce(va.price_delta_cents, 0);
    insert into shop_order_items (order_id, product_id, variant_id, title_snapshot, variant_snapshot, sku, quantity, unit_price_cents)
    values (v_id, pr.id, va.id, pr.title, coalesce(va.name, ''), coalesce(va.sku, pr.sku), q, unit);
    v_sub := v_sub + unit * q; n_eq := n_eq + 1;
  end loop;
  v_total := v_sub + v_ship;
  if (p->>'total_cents')::int is distinct from v_total then raise exception 'price_changed'; end if;  -- annule tout (transaction)
  update shop_orders set subtotal_cents = v_sub, shipping_cents = v_ship, total_cents = v_total where id = v_id;
  return jsonb_build_object('order_number', v_num, 'total_cents', v_total);
end $$;
revoke all on function public.dm_create_order(jsonb) from public;
grant execute on function public.dm_create_order(jsonb) to anon, authenticated;
