-- 008 : e-mail « commande expédiée » (fonction Edge send-order-shipped). À exécuter après 007. Rejouable.
alter table public.shop_orders add column if not exists shipped_email_sent_at timestamptz;
