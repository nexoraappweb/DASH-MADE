-- 010 : preuve sociale RÉELLE (aucun chiffre inventé). À exécuter après 006. Rejouable.
-- dm_live_stats : visiteurs réellement connectés (battement de cœur toutes les ~45 s, fenêtre de 2 min) + commandes enregistrées sur 24 h.
-- Quand le paiement en ligne sera actif, remplace le filtre de statut par ('paid','to_order_supplier','supplier_ordered','shipped','delivered').
create table if not exists public.dm_presence (sid text primary key, seen_at timestamptz not null default now());
alter table public.dm_presence enable row level security;
revoke all on public.dm_presence from public, anon, authenticated;

create or replace function public.dm_live_stats(p_sid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_ip text := public.dm_client_ip(); v_v int; v_o int;
begin
  if coalesce(p_sid, '') !~ '^[a-z0-9]{12,32}$' then return jsonb_build_object('error', 'invalid'); end if;
  if not public.dm_rl_hit('live:sid:' || p_sid, 12, interval '5 minutes')
     or (v_ip <> 'unknown' and not public.dm_rl_hit('live:ip:' || v_ip, 60, interval '5 minutes'))
     or not public.dm_rl_hit('live:all', 5000, interval '5 minutes') then
    return jsonb_build_object('error', 'rate_limited');
  end if;
  insert into public.dm_presence (sid, seen_at) values (p_sid, now()) on conflict (sid) do update set seen_at = now();
  if random() < 0.02 then delete from public.dm_presence where seen_at < now() - interval '1 day'; end if;
  select count(*) into v_v from public.dm_presence where seen_at > now() - interval '2 minutes';
  select count(*) into v_o from public.shop_orders where created_at > now() - interval '24 hours' and status in ('awaiting_payment', 'paid', 'to_order_supplier', 'supplier_ordered', 'shipped', 'delivered');
  return jsonb_build_object('visitors', v_v, 'orders_24h', v_o);
end $$;
revoke all on function public.dm_live_stats(text) from public;
grant execute on function public.dm_live_stats(text) to anon, authenticated;
