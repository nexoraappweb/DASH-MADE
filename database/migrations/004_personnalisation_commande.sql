-- 004 : personnalisation réelle dans la commande.
-- À exécuter APRÈS 001, 002 et 003. Ne modifie pas les migrations déjà exécutées : remplace la fonction dm_create_order (logique déplacée dans dm_create_order_core).
-- Ajoute shop_orders.customization = { universes: { mode: 'all' | 'selection', items: [{ id, name }] }, note: '…' }
--   mode 'all'       : tous les univers actifs au moment de la commande (liste figée ici)
--   mode 'selection' : univers choisis par le client, vérifiés ici contre le document public du site (site_documents.main)
-- Les prix restent recalculés côté serveur. Aucune donnée bancaire. Les entrées invalides renvoient des erreurs claires (invalid_items, invalid_customization, price_changed…).

alter table public.shop_orders
  add column if not exists customization jsonb not null default '{}'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'shop_orders_customization_object') then
    alter table public.shop_orders add constraint shop_orders_customization_object check (jsonb_typeof(customization) = 'object');
  end if;
end $$;

create or replace function public.dm_create_order_core(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perso int; v_ship int := 0; v_max int; v_sub int; v_total int; v_in_total int; v_id uuid; v_num text; q int; unit int;
  it jsonb; pr public.shop_products; va public.shop_variants;
  v_name text := btrim(coalesce(p #>> '{customer,name}', '')); v_mail text := btrim(coalesce(p #>> '{customer,email}', ''));
  v_cz jsonb := case when jsonb_typeof(p->'customization') = 'object' then p->'customization' else '{}'::jsonb end;
  v_mode text := coalesce(v_cz->>'mode', ''); v_cats jsonb; v_active jsonb; v_list jsonb := '[]'::jsonb;
  v_note text; v_seen text[] := '{}'; v_tid text; v_found jsonb; v_summary text; v_stored jsonb;
begin
  select trim(both '"' from value::text)::numeric::int into v_perso from shop_settings where key = 'perso_cents';
  if v_perso is null or v_perso <= 0 then raise exception 'perso_price_missing'; end if;
  select coalesce((select trim(both '"' from value::text)::numeric::int from shop_settings where key = 'max_qty'), 10) into v_max;
  if length(v_name) < 2 or v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_customer'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') > 10 then raise exception 'invalid_items'; end if;

  -- Personnalisation : univers actifs lus dans le document public du site.
  select data->'cats' into v_cats from site_documents where id = 'main';
  if v_cats is null or jsonb_typeof(v_cats) <> 'array' then v_cats := '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', c->>'id', 'name', left(coalesce(nullif(c->>'name', ''), c->>'id'), 60))), '[]'::jsonb)
    into v_active from jsonb_array_elements(v_cats) c
    where c->>'id' ~ '^[a-z0-9_-]{1,40}$' and coalesce(c->>'off', 'false') <> 'true';
  if v_mode = 'all' then
    v_list := v_active;
  elsif v_mode = 'selection' then
    if jsonb_typeof(v_cz->'ids') is distinct from 'array' or jsonb_array_length(v_cz->'ids') not between 1 and 12 then raise exception 'invalid_customization'; end if;
    for v_tid in select t.v from jsonb_array_elements_text(v_cz->'ids') with ordinality t(v, n) order by t.n loop
      if v_tid !~ '^[a-z0-9_-]{1,40}$' then raise exception 'invalid_customization'; end if;
      if v_tid = any (v_seen) then continue; end if;
      v_seen := v_seen || v_tid;
      if jsonb_array_length(v_active) > 0 then
        select a into v_found from jsonb_array_elements(v_active) a where a->>'id' = v_tid limit 1;
        if v_found is null then raise exception 'invalid_customization'; end if;
        v_list := v_list || jsonb_build_array(v_found);
      else
        v_list := v_list || jsonb_build_array(jsonb_build_object('id', v_tid, 'name', v_tid));
      end if;
    end loop;
  else
    raise exception 'invalid_customization';
  end if;
  v_note := left(btrim(regexp_replace(coalesce(v_cz->>'note', ''), '[[:cntrl:]]', ' ', 'g')), 300);
  v_stored := jsonb_build_object('universes', jsonb_build_object('mode', v_mode, 'items', v_list), 'note', v_note);
  v_summary := case when v_mode = 'all' then 'Tous les univers'
                    else left((select string_agg(a->>'name', ', ') from jsonb_array_elements(v_list) a), 200) end;

  if jsonb_array_length(p->'items') > 0 then
    if coalesce((select trim(both '"' from value::text) from shop_settings where key = 'carplay_enabled'), 'true') = 'false' then raise exception 'carplay_disabled'; end if;
    select coalesce((select trim(both '"' from value::text)::numeric::int from shop_settings where key = 'shipping_cents'), 0) into v_ship;
  end if;

  insert into shop_orders (status, payment_status, customer_name, customer_email, customer_phone, shipping_address, currency, notes, customization)
  values ('awaiting_payment', 'none', left(v_name, 120), left(v_mail, 160), left(btrim(coalesce(p #>> '{customer,phone}', '')), 30),
    jsonb_build_object('line1', left(coalesce(p #>> '{address,line1}', ''), 160), 'zip', left(coalesce(p #>> '{address,zip}', ''), 10), 'city', left(coalesce(p #>> '{address,city}', ''), 80)),
    'EUR', case when jsonb_array_length(p->'items') > 0 then 'Option B : personnalisation + équipement CarPlay' else 'Option A : personnalisation seule' end, v_stored)
  returning id, order_number into v_id, v_num;
  insert into shop_order_items (order_id, title_snapshot, variant_snapshot, quantity, unit_price_cents)
  values (v_id, 'Personnalisation Dashmade : accès complet', coalesce(v_summary, ''), 1, v_perso);
  v_sub := v_perso;

  for it in select * from jsonb_array_elements(p->'items') loop
    if jsonb_typeof(it) <> 'object' or coalesce(it->>'q', '') !~ '^[0-9]{1,3}$' or coalesce(it->>'pid', '') !~ '^[0-9a-fA-F-]{36}$'
       or (it->>'vid' is not null and it->>'vid' !~ '^[0-9a-fA-F-]{36}$') then raise exception 'invalid_items'; end if;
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
    v_sub := v_sub + unit * q;
  end loop;
  v_total := v_sub + v_ship;
  v_in_total := case when coalesce(p->>'total_cents', '') ~ '^[0-9]{1,9}$' then (p->>'total_cents')::int end;
  if v_in_total is distinct from v_total then raise exception 'price_changed'; end if;  -- annule tout (transaction)
  update shop_orders set subtotal_cents = v_sub, shipping_cents = v_ship, total_cents = v_total where id = v_id;
  return jsonb_build_object('order_number', v_num, 'total_cents', v_total);
end $$;
-- La logique vit dans dm_create_order_core (jamais appelable directement par le public).
revoke all on function public.dm_create_order_core(jsonb) from public, anon, authenticated;
-- dm_create_order (point d'entrée public) : simple passage vers le cœur ; la migration 006 le remplace par la version protégée (anti-abus).
create or replace function public.dm_create_order(p jsonb) returns jsonb
language sql security definer set search_path = public as $$ select public.dm_create_order_core(p); $$;
revoke all on function public.dm_create_order(jsonb) from public;
grant execute on function public.dm_create_order(jsonb) to anon, authenticated;
