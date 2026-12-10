-- =====================================================================
-- Dashmade : BOUTIQUE (phase 1) - migration 001
-- A exécuter dans Supabase > SQL Editor, APRÈS schema.sql, policies.sql et la création du compte admin.
-- Réexécutable sans danger. Aucun paiement, aucune clé : uniquement des tables.
--
-- Principe de sécurité :
--   * Tables PUBLIQUES (lecture seule pour les visiteurs) : catégories, produits, variantes, réglages publics.
--     Un produit masqué (visible = false) n'est lisible que par un administrateur.
--   * Tables PRIVÉES (administrateurs uniquement) : prix fournisseur, coefficient, liens fournisseur,
--     commandes, articles de commande, expéditions. Aucun accès anonyme.
--   * Écriture réservée aux comptes listés dans admin_users (fonction public.is_admin()).
-- =====================================================================

do $$ begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'Exécute d''abord database/schema.sql puis database/policies.sql (fonction is_admin() absente).';
  end if;
end $$;

create or replace function public.shop_touch_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;

-- 1. CATÉGORIES (public)
create table if not exists public.shop_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  name        text not null check (length(name) between 1 and 80),
  description text not null default '' check (length(description) <= 400),
  sort_order  integer not null default 0,
  visible     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2. PRODUITS (public). Prix en centimes. Le prix public est calculé par l'admin (fournisseur x coefficient) ou saisi à la main.
create table if not exists public.shop_products (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  category_id     uuid references public.shop_categories (id) on delete set null,
  sku             text check (sku is null or length(sku) <= 60),          -- référence interne
  title           text not null check (length(title) between 1 and 200),
  subtitle        text not null default '' check (length(subtitle) <= 240),
  description     text not null default '' check (length(description) <= 6000),
  features        jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),     -- ["CarPlay sans fil", ...]
  specs           jsonb not null default '[]'::jsonb check (jsonb_typeof(specs) = 'array'),        -- [{"k":"Format","v":"Mini"}]
  compatibility   text not null default '' check (length(compatibility) <= 3000),
  advantages      jsonb not null default '[]'::jsonb check (jsonb_typeof(advantages) = 'array'),   -- [{"t":"...","d":"..."}]
  faq             jsonb not null default '[]'::jsonb check (jsonb_typeof(faq) = 'array'),          -- [{"q":"...","a":"..."}]
  images          jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array'),       -- [{"url":"https://...","alt":"","variant_id":null}]
  price_cents     integer not null check (price_cents between 0 and 10000000),
  compare_at_cents integer check (compare_at_cents is null or compare_at_cents between 0 and 10000000),
  currency        text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  availability    text not null default 'in_stock' check (availability in ('in_stock', 'out_of_stock', 'coming_soon')),
  featured        boolean not null default false,   -- mis en avant
  visible         boolean not null default true,    -- false = masqué temporairement
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists shop_products_category_idx on public.shop_products (category_id);
create index if not exists shop_products_list_idx     on public.shop_products (visible, featured desc, sort_order);

-- 3. VARIANTES (public) : couleurs, etc.
create table if not exists public.shop_variants (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references public.shop_products (id) on delete cascade,
  name              text not null check (length(name) between 1 and 60),
  color_hex         text check (color_hex is null or color_hex ~ '^#[0-9a-fA-F]{6}$'),
  sku               text check (sku is null or length(sku) <= 60),
  price_delta_cents integer not null default 0 check (price_delta_cents between -1000000 and 1000000),
  image_url         text,
  available         boolean not null default true,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists shop_variants_product_idx on public.shop_variants (product_id, sort_order);

-- 4. RÉGLAGES (key/value). is_public = false : réservé à l'admin (ex. coefficient par défaut).
create table if not exists public.shop_settings (
  key        text primary key check (key ~ '^[a-z0-9_]{1,40}$'),
  value      jsonb not null,
  is_public  boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 5. DONNÉES FOURNISSEUR (PRIVÉES) : prêtes pour le dropshipping (phase 2). Aucune commande fournisseur n'est passée.
create table if not exists public.shop_product_private (
  product_id            uuid primary key references public.shop_products (id) on delete cascade,
  supplier_name         text not null default '',
  supplier_product_id   text not null default '',     -- identifiant du produit chez le fournisseur
  supplier_url          text not null default '' check (supplier_url = '' or supplier_url ~* '^https://'),
  supplier_cost_cents   integer check (supplier_cost_cents is null or supplier_cost_cents between 0 and 10000000),
  coefficient           numeric(7,3) not null default 2 check (coefficient > 0 and coefficient <= 100),
  price_mode            text not null default 'auto' check (price_mode in ('auto', 'manual')),  -- auto = coût x coefficient
  supplier_shipping_info text not null default '',    -- délais / transporteur annoncés par le fournisseur
  notes                 text not null default '',
  updated_at            timestamptz not null default now()
);
create table if not exists public.shop_variant_private (
  variant_id             uuid primary key references public.shop_variants (id) on delete cascade,
  supplier_variant_id    text not null default '',    -- identifiant de la variante (SKU) chez le fournisseur
  supplier_sku           text not null default '',
  supplier_variant_label text not null default '',
  cost_delta_cents       integer not null default 0,
  updated_at             timestamptz not null default now()
);

-- 6. COMMANDES / EXPÉDITIONS (PRIVÉES) : structure préparée pour la phase 2. Aucune écriture publique n'existe :
--    les commandes seront créées plus tard par une fonction serveur sécurisée, pas depuis le navigateur.
create sequence if not exists public.shop_order_number_seq;
create table if not exists public.shop_orders (
  id                 uuid primary key default gen_random_uuid(),
  order_number       text not null unique default ('DM-' || lpad(nextval('public.shop_order_number_seq')::text, 6, '0')),
  status             text not null default 'draft' check (status in ('draft','awaiting_payment','paid','to_order_supplier','supplier_ordered','shipped','delivered','cancelled','refunded')),
  payment_status     text not null default 'none' check (payment_status in ('none','pending','paid','failed','refunded')),
  payment_provider   text,
  payment_reference  text,
  customer_name      text,
  customer_email     text,
  customer_phone     text,
  shipping_address   jsonb not null default '{}'::jsonb check (jsonb_typeof(shipping_address) = 'object'),
  shipping_method    text,
  currency           text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  subtotal_cents     integer not null default 0 check (subtotal_cents >= 0),
  shipping_cents     integer not null default 0 check (shipping_cents >= 0),
  total_cents        integer not null default 0 check (total_cents >= 0),
  supplier_order_ref text,
  notes              text not null default '',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create table if not exists public.shop_order_items (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null references public.shop_orders (id) on delete cascade,
  product_id           uuid references public.shop_products (id) on delete set null,
  variant_id           uuid references public.shop_variants (id) on delete set null,
  title_snapshot       text not null,
  variant_snapshot     text not null default '',
  sku                  text,
  quantity             integer not null check (quantity between 1 and 100),
  unit_price_cents     integer not null check (unit_price_cents >= 0),
  supplier_product_id  text,
  supplier_variant_id  text,
  supplier_url         text,
  unit_cost_cents      integer check (unit_cost_cents is null or unit_cost_cents >= 0),
  supplier_status      text not null default 'not_ordered' check (supplier_status in ('not_ordered','ordered','shipped','delivered','cancelled'))
);
create table if not exists public.shop_shipments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.shop_orders (id) on delete cascade,
  carrier         text,
  tracking_number text,
  tracking_url    text check (tracking_url is null or tracking_url ~* '^https://'),
  status          text not null default 'pending' check (status in ('pending','in_transit','delivered','problem')),
  shipped_at      timestamptz,
  delivered_at    timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists shop_orders_status_idx     on public.shop_orders (status, created_at desc);
create index if not exists shop_order_items_order_idx on public.shop_order_items (order_id);
create index if not exists shop_shipments_order_idx   on public.shop_shipments (order_id);

-- 7. Dates de modification automatiques
drop trigger if exists shop_categories_touch on public.shop_categories;
create trigger shop_categories_touch before update on public.shop_categories for each row execute function public.shop_touch_updated_at();
drop trigger if exists shop_products_touch on public.shop_products;
create trigger shop_products_touch before update on public.shop_products for each row execute function public.shop_touch_updated_at();
drop trigger if exists shop_variants_touch on public.shop_variants;
create trigger shop_variants_touch before update on public.shop_variants for each row execute function public.shop_touch_updated_at();
drop trigger if exists shop_settings_touch on public.shop_settings;
create trigger shop_settings_touch before update on public.shop_settings for each row execute function public.shop_touch_updated_at();
drop trigger if exists shop_product_private_touch on public.shop_product_private;
create trigger shop_product_private_touch before update on public.shop_product_private for each row execute function public.shop_touch_updated_at();
drop trigger if exists shop_variant_private_touch on public.shop_variant_private;
create trigger shop_variant_private_touch before update on public.shop_variant_private for each row execute function public.shop_touch_updated_at();
drop trigger if exists shop_orders_touch on public.shop_orders;
create trigger shop_orders_touch before update on public.shop_orders for each row execute function public.shop_touch_updated_at();

-- 8. SÉCURITÉ (RLS) : on retire tout, puis on rouvre le strict nécessaire
alter table public.shop_categories      enable row level security;
alter table public.shop_products        enable row level security;
alter table public.shop_variants        enable row level security;
alter table public.shop_settings        enable row level security;
alter table public.shop_product_private enable row level security;
alter table public.shop_variant_private enable row level security;
alter table public.shop_orders          enable row level security;
alter table public.shop_order_items     enable row level security;
alter table public.shop_shipments       enable row level security;

revoke all on public.shop_categories, public.shop_products, public.shop_variants, public.shop_settings,
              public.shop_product_private, public.shop_variant_private,
              public.shop_orders, public.shop_order_items, public.shop_shipments from anon, authenticated;
revoke all on sequence public.shop_order_number_seq from anon, authenticated;

-- lecture publique (filtrée par les policies ci-dessous) ; écriture seulement pour 'authenticated' (= admins via policies)
grant select on public.shop_categories, public.shop_products, public.shop_variants, public.shop_settings to anon, authenticated;
grant insert, update, delete on public.shop_categories, public.shop_products, public.shop_variants, public.shop_settings to authenticated;
grant select, insert, update, delete on public.shop_product_private, public.shop_variant_private,
      public.shop_orders, public.shop_order_items, public.shop_shipments to authenticated;
grant usage, select on sequence public.shop_order_number_seq to authenticated;

drop policy if exists shop_categories_public_read on public.shop_categories;
create policy shop_categories_public_read on public.shop_categories for select to anon, authenticated using (visible);
drop policy if exists shop_categories_admin_all on public.shop_categories;
create policy shop_categories_admin_all on public.shop_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists shop_products_public_read on public.shop_products;
create policy shop_products_public_read on public.shop_products for select to anon, authenticated using (visible);
drop policy if exists shop_products_admin_all on public.shop_products;
create policy shop_products_admin_all on public.shop_products for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists shop_variants_public_read on public.shop_variants;
create policy shop_variants_public_read on public.shop_variants for select to anon, authenticated
  using (exists (select 1 from public.shop_products p where p.id = product_id and p.visible));
drop policy if exists shop_variants_admin_all on public.shop_variants;
create policy shop_variants_admin_all on public.shop_variants for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists shop_settings_public_read on public.shop_settings;
create policy shop_settings_public_read on public.shop_settings for select to anon, authenticated using (is_public);
drop policy if exists shop_settings_admin_all on public.shop_settings;
create policy shop_settings_admin_all on public.shop_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists shop_product_private_admin_all on public.shop_product_private;
create policy shop_product_private_admin_all on public.shop_product_private for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists shop_variant_private_admin_all on public.shop_variant_private;
create policy shop_variant_private_admin_all on public.shop_variant_private for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists shop_orders_admin_all on public.shop_orders;
create policy shop_orders_admin_all on public.shop_orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists shop_order_items_admin_all on public.shop_order_items;
create policy shop_order_items_admin_all on public.shop_order_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists shop_shipments_admin_all on public.shop_shipments;
create policy shop_shipments_admin_all on public.shop_shipments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 9. Données de départ : le premier produit (ne remplace rien si déjà présent)
insert into public.shop_categories (id, slug, name, description, sort_order, visible) values ('5a1e0000-0000-4000-8000-000000000001','adaptateurs-sans-fil','Adaptateurs sans fil','CarPlay et Android Auto sans fil, sans brancher le téléphone à chaque trajet.',1,true) on conflict (id) do nothing;
insert into public.shop_products (id, slug, category_id, sku, title, subtitle, description, features, specs, compatibility, advantages, faq, images, price_cents, availability, featured, visible, sort_order) values ('5a1e0000-0000-4000-8000-0000000000a1','adaptateur-sans-fil-carplay-android-auto-mini-dongle','5a1e0000-0000-4000-8000-000000000001','DM-CPA-MINI','Adaptateur sans fil CarPlay & Android Auto 2-en-1 – Mini Dongle','CarPlay et Android Auto sans fil, dans un format mini et discret','Transformez votre expérience de conduite grâce à cet adaptateur sans fil CarPlay et Android Auto 2-en-1.

Profitez de vos fonctionnalités CarPlay ou Android Auto sans avoir à brancher votre téléphone à chaque trajet.

Son format mini et discret permet une installation simple et pratique.','["CarPlay sans fil", "Android Auto sans fil", "Format mini", "Installation Plug & Play", "Trois coloris disponibles"]'::jsonb,'[{"k": "Type", "v": "Adaptateur sans fil 2-en-1"}, {"k": "Modes pris en charge", "v": "CarPlay sans fil · Android Auto sans fil"}, {"k": "Format", "v": "Mini dongle"}, {"k": "Installation", "v": "Plug & Play"}, {"k": "Coloris", "v": "Gris · Bleu · Orange"}, {"k": "Prérequis véhicule", "v": "CarPlay ou Android Auto filaire d''origine"}]'::jsonb,'Le véhicule doit déjà disposer d''un système CarPlay ou Android Auto filaire d''origine compatible.

Cet adaptateur ne fonctionne pas avec tous les véhicules : vérifiez que votre voiture propose bien CarPlay ou Android Auto en filaire avant de commander.','[{"t": "Sans fil au quotidien", "d": "Plus besoin de brancher votre téléphone à chaque trajet."}, {"t": "2-en-1", "d": "CarPlay et Android Auto réunis dans un seul adaptateur."}, {"t": "Mini et discret", "d": "Un format compact pour une installation simple et pratique."}, {"t": "Plug & Play", "d": "Une installation simple, sans configuration compliquée."}, {"t": "3 coloris", "d": "Gris, bleu ou orange : le choix de la couleur vous appartient."}]'::jsonb,'[{"q": "Mon véhicule est-il compatible ?", "a": "Le véhicule doit déjà disposer d''un système CarPlay ou Android Auto filaire d''origine compatible. L''adaptateur ne fonctionne pas avec tous les véhicules."}, {"q": "Faut-il brancher mon téléphone à chaque trajet ?", "a": "Non : l''adaptateur sert justement à profiter de CarPlay ou d''Android Auto sans brancher votre téléphone à chaque trajet."}, {"q": "iPhone ou Android : quelle différence ?", "a": "L''adaptateur est un 2-en-1 : il prend en charge CarPlay sans fil et Android Auto sans fil."}, {"q": "Quels coloris sont disponibles ?", "a": "Trois coloris : gris, bleu et orange."}, {"q": "Comment l''installer ?", "a": "L''installation est de type Plug & Play : simple et pratique. Les instructions détaillées seront précisées sur cette fiche avant l''ouverture des commandes."}, {"q": "Quand pourrai-je commander ?", "a": "La commande en ligne sera prochainement disponible. Le panier de cette boutique est pour l''instant une démonstration : aucun paiement n''est possible."}]'::jsonb,'[]'::jsonb,3038,'in_stock',true,true,1) on conflict (id) do nothing;
insert into public.shop_variants (id, product_id, name, color_hex, sku, price_delta_cents, available, sort_order) values ('5a1e0000-0000-4000-8000-0000000000b1','5a1e0000-0000-4000-8000-0000000000a1','Gris','#8e98a6','DM-CPA-MINI-GRY',0,true,1) on conflict (id) do nothing;
insert into public.shop_variants (id, product_id, name, color_hex, sku, price_delta_cents, available, sort_order) values ('5a1e0000-0000-4000-8000-0000000000b2','5a1e0000-0000-4000-8000-0000000000a1','Bleu','#2f6df0','DM-CPA-MINI-BLU',0,true,2) on conflict (id) do nothing;
insert into public.shop_variants (id, product_id, name, color_hex, sku, price_delta_cents, available, sort_order) values ('5a1e0000-0000-4000-8000-0000000000b3','5a1e0000-0000-4000-8000-0000000000a1','Orange','#ff7a1a','DM-CPA-MINI-ORA',0,true,3) on conflict (id) do nothing;
-- Données fournisseur (PRIVÉES : jamais lisibles par le public). Prix fournisseur constaté 15,19 € x coefficient 2 = 30,38 €.
insert into public.shop_product_private (product_id, supplier_name, supplier_cost_cents, coefficient, price_mode) values ('5a1e0000-0000-4000-8000-0000000000a1','AliExpress',1519,2,'auto') on conflict (product_id) do nothing;
insert into public.shop_settings (key, value, is_public) values ('hero_title','"Accessoires pour CarPlay"'::jsonb,true) on conflict (key) do nothing;
insert into public.shop_settings (key, value, is_public) values ('hero_text','"Une sélection ciblée pour le tableau de bord connecté."'::jsonb,true) on conflict (key) do nothing;
insert into public.shop_settings (key, value, is_public) values ('max_qty','10'::jsonb,true) on conflict (key) do nothing;
insert into public.shop_settings (key, value, is_public) values ('default_coefficient','2'::jsonb,false) on conflict (key) do nothing;

-- Fin. Les images de la boutique réutilisent le bucket « dashmade-media » (déjà créé par policies.sql).
