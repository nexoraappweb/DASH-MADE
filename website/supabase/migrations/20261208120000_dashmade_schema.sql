-- =============================================================================
--  DASHMADE — Migration 1 : schéma complet, sécurité (RLS) et stockage
--  Fichier : supabase/migrations/20261208120000_dashmade_schema.sql
--
--  À exécuter vous-même dans Supabase > SQL Editor, sur un projet DÉDIÉ à DASHMADE.
--  - Idempotente : peut être relancée sans perte de données
--    (create ... if not exists, create or replace, policies recréées par leur nom).
--  - Ne supprime aucune table et aucune donnée.
--  - S'arrête sans rien modifier si une table du même nom existe déjà avec une
--    autre structure (projet d'un autre site).
--  - Aucune clé, aucun mot de passe, aucune adresse e-mail dans ce fichier.
--
--  Après exécution (voir SUPABASE.md) :
--    1. insert into prive.admins (email) values ('votre-adresse@exemple.fr');
--    2. Authentication > Users > Add user (même adresse, « Auto Confirm User »).
--    3. Authentication > Sign In / Providers : désactiver « Allow new users to sign up ».
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 0. Garde-fou : ne jamais greffer DASHMADE sur les tables d'un autre projet
-- -----------------------------------------------------------------------------
do $garde$
declare
  t record;
begin
  for t in
    select * from (values
      ('categories', 'type'), ('creations', 'personnalisable'), ('realisations', 'etiquettes'),
      ('prestations', 'bouton_lien'), ('faq', 'reponse'), ('etapes', 'texte'),
      ('compatibilites', 'niveau'), ('contenu', 'cle'), ('brouillons', 'entite_id'),
      ('medias', 'chemin'), ('demandes', 'note_interne')
    ) as v(nom_table, colonne_dashmade)
  loop
    if to_regclass('public.' || t.nom_table) is not null
       and not exists (
         select 1 from information_schema.columns
         where table_schema = 'public' and table_name = t.nom_table and column_name = t.colonne_dashmade
       ) then
      raise exception 'La table public.% existe déjà avec une autre structure : ce projet Supabase ne semble pas être celui de DASHMADE. Rien n''a été modifié.', t.nom_table;
    end if;
  end loop;
end
$garde$;

-- -----------------------------------------------------------------------------
-- 1. Schéma privé (jamais exposé par l'API) : administrateurs et fonctions internes
-- -----------------------------------------------------------------------------
create schema if not exists prive;
revoke all on schema prive from public;
grant usage on schema prive to anon, authenticated;  -- nécessaire pour évaluer les politiques RLS

create table if not exists prive.admins (
  email     text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  ajoute_le timestamptz not null default now()
);
comment on table prive.admins is 'DASHMADE : adresse(s) autorisée(s) à administrer le site (une seule prévue).';
alter table prive.admins enable row level security;  -- aucune politique : inaccessible depuis l'API
revoke all on prive.admins from public, anon, authenticated;

-- L'utilisateur connecté est-il l'administrateur ? (vérifié par le serveur)
create or replace function prive.est_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join prive.admins a on a.email = lower(u.email)
    where u.id = auth.uid()
  );
$$;
revoke all on function prive.est_admin() from public;
grant execute on function prive.est_admin() to anon, authenticated;

-- Version appelable par le site (RPC) : renvoie seulement vrai/faux pour l'appelant
create or replace function public.dashmade_est_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$ select prive.est_admin(); $$;
revoke all on function public.dashmade_est_admin() from public;
grant execute on function public.dashmade_est_admin() to anon, authenticated;

-- Horodatage automatique des modifications
create or replace function prive.horodater()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.maj_le := now();
  return new;
end;
$$;

-- Inscriptions fermées : seul un e-mail présent dans prive.admins peut obtenir un compte
create or replace function prive.limiter_inscriptions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from prive.admins a where a.email = lower(new.email)) then
    raise exception 'Inscriptions fermées : ce site n''accepte que le compte administrateur.';
  end if;
  return new;
end;
$$;
revoke all on function prive.limiter_inscriptions() from public, anon, authenticated;

drop trigger if exists dashmade_limiter_inscriptions on auth.users;
create trigger dashmade_limiter_inscriptions
  before insert on auth.users
  for each row execute function prive.limiter_inscriptions();

-- -----------------------------------------------------------------------------
-- 2. Tables du contenu public
-- -----------------------------------------------------------------------------
create table if not exists public.categories (
  id          text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$'),
  type        text not null default 'creation' check (type in ('creation', 'realisation')),
  nom         text not null check (char_length(nom) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  image       jsonb check (image is null or jsonb_typeof(image) = 'object'),
  style       jsonb check (style is null or jsonb_typeof(style) = 'object'),
  visible     boolean not null default true,
  position    integer not null default 0,
  cree_le     timestamptz not null default now(),
  maj_le      timestamptz not null default now()
);

create table if not exists public.creations (
  id              text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$'),
  nom             text not null check (char_length(nom) between 1 and 160),
  categorie_id    text references public.categories (id) on update cascade on delete restrict,
  resume          text not null default '' check (char_length(resume) <= 600),
  description     text not null default '' check (char_length(description) <= 20000),
  personnalisable jsonb not null default '[]' check (jsonb_typeof(personnalisable) = 'array'),
  inclus          jsonb not null default '[]' check (jsonb_typeof(inclus) = 'array'),
  prix            numeric(10, 2) check (prix is null or prix >= 0),
  prix_barre      numeric(10, 2) check (prix_barre is null or prix_barre >= 0),
  promo           text not null default '' check (char_length(promo) <= 80),
  images          jsonb not null default '[]' check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 30),
  actif           boolean not null default true,
  en_avant        boolean not null default false,
  position        integer not null default 0,
  cree_le         timestamptz not null default now(),
  maj_le          timestamptz not null default now()
);

create table if not exists public.realisations (
  id               text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$'),
  titre            text not null check (char_length(titre) between 1 and 160),
  categorie_id     text references public.categories (id) on update cascade on delete restrict,
  resume           text not null default '' check (char_length(resume) <= 600),
  description      text not null default '' check (char_length(description) <= 20000),
  etiquettes       jsonb not null default '[]' check (jsonb_typeof(etiquettes) = 'array'),
  vehicule         text not null default '' check (char_length(vehicule) <= 160),
  date_realisation date,
  images           jsonb not null default '[]' check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 60),
  statut           text not null default 'brouillon' check (statut in ('brouillon', 'publie')),
  en_avant         boolean not null default false,
  position         integer not null default 0,
  cree_le          timestamptz not null default now(),
  maj_le           timestamptz not null default now()
);

create table if not exists public.prestations (
  id             text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$'),
  nom            text not null check (char_length(nom) between 1 and 120),
  prix           numeric(10, 2) check (prix is null or prix >= 0),
  prix_prefixe   text not null default '' check (char_length(prix_prefixe) <= 40),
  prix_barre     numeric(10, 2) check (prix_barre is null or prix_barre >= 0),
  promo          text not null default '' check (char_length(promo) <= 80),
  description    text not null default '' check (char_length(description) <= 4000),
  avantages      jsonb not null default '[]' check (jsonb_typeof(avantages) = 'array'),
  inclus         jsonb not null default '[]' check (jsonb_typeof(inclus) = 'array'),
  possibilites   text not null default '',
  livrables      text not null default '',
  accompagnement text not null default '',
  compatibilite  text not null default '',
  image          jsonb check (image is null or jsonb_typeof(image) = 'object'),
  en_avant       boolean not null default false,
  badge          text not null default '' check (char_length(badge) <= 40),
  bouton_texte   text not null default 'Choisir cette formule' check (char_length(bouton_texte) <= 60),
  bouton_lien    text not null default 'sur-mesure.html' check (char_length(bouton_lien) <= 500 and bouton_lien !~* '^\s*(javascript|data|vbscript):'),
  visible        boolean not null default true,
  position       integer not null default 0,
  cree_le        timestamptz not null default now(),
  maj_le         timestamptz not null default now()
);

create table if not exists public.faq (
  id       text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$'),
  question text not null check (char_length(question) between 1 and 400),
  reponse  text not null default '' check (char_length(reponse) <= 6000),
  accueil  boolean not null default false,
  visible  boolean not null default true,
  position integer not null default 0,
  cree_le  timestamptz not null default now(),
  maj_le   timestamptz not null default now()
);

create table if not exists public.etapes (
  id       text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$'),
  titre    text not null check (char_length(titre) between 1 and 160),
  texte    text not null default '' check (char_length(texte) <= 2000),
  visible  boolean not null default true,
  position integer not null default 0,
  cree_le  timestamptz not null default now(),
  maj_le   timestamptz not null default now()
);

create table if not exists public.compatibilites (
  id       text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$'),
  element  text not null check (char_length(element) between 1 and 160),
  apple    text not null default '' check (char_length(apple) <= 2000),
  offre    text not null default '' check (char_length(offre) <= 2000),
  niveau   text not null default 'ok' check (niveau in ('ok', 'limite', 'non')),
  visible  boolean not null default true,
  position integer not null default 0,
  cree_le  timestamptz not null default now(),
  maj_le   timestamptz not null default now()
);

-- Contenus éditables : 'parametres' (informations générales) et 'page:<nom>' (sections d'une page)
create table if not exists public.contenu (
  cle     text primary key check (cle ~ '^(parametres|page:[a-z0-9-]{1,60})$'),
  valeur  jsonb not null check (jsonb_typeof(valeur) = 'object'),
  cree_le timestamptz not null default now(),
  maj_le  timestamptz not null default now()
);

-- Brouillons : modifications enregistrées mais pas encore publiées (visibles par l'admin seulement)
create table if not exists public.brouillons (
  entite    text not null check (entite in ('categories', 'creations', 'realisations', 'prestations', 'faq', 'etapes', 'compatibilites', 'contenu')),
  entite_id text not null check (char_length(entite_id) between 1 and 120),
  valeur    jsonb not null check (jsonb_typeof(valeur) = 'object'),
  cree_le   timestamptz not null default now(),
  maj_le    timestamptz not null default now(),
  primary key (entite, entite_id)
);

-- Médiathèque (fichiers dans le bucket « medias »)
create table if not exists public.medias (
  id        uuid primary key default gen_random_uuid(),
  chemin    text not null unique check (char_length(chemin) between 1 and 300),
  url       text not null check (char_length(url) <= 1000),
  nom       text not null default '' check (char_length(nom) <= 255),
  alt       text not null default '' check (char_length(alt) <= 500),
  largeur   integer check (largeur is null or largeur > 0),
  hauteur   integer check (hauteur is null or hauteur > 0),
  taille    integer check (taille is null or taille >= 0),
  type_mime text not null default '' check (char_length(type_mime) <= 100),
  cree_le   timestamptz not null default now(),
  maj_le    timestamptz not null default now()
);

-- Demandes des visiteurs (formulaires sur mesure et contact)
create table if not exists public.demandes (
  id           uuid primary key default gen_random_uuid(),
  type         text not null default 'sur-mesure' check (type in ('sur-mesure', 'contact')),
  statut       text not null default 'nouvelle' check (statut in ('nouvelle', 'en_cours', 'attente_client', 'terminee', 'refusee')),
  prenom       text not null default '' check (char_length(prenom) <= 120),
  nom          text not null default '' check (char_length(nom) <= 120),
  email        text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  telephone    text not null default '' check (char_length(telephone) <= 40),
  donnees      jsonb not null default '{}' check (jsonb_typeof(donnees) = 'object' and pg_column_size(donnees) <= 30000),
  fichiers     jsonb not null default '[]' check (jsonb_typeof(fichiers) = 'array' and jsonb_array_length(fichiers) <= 5),
  note_interne text not null default '' check (char_length(note_interne) <= 10000),
  cree_le      timestamptz not null default now(),
  maj_le       timestamptz not null default now()
);

comment on table public.categories is 'DASHMADE : catégories du catalogue et du portfolio.';
comment on table public.creations is 'DASHMADE : créations du catalogue.';
comment on table public.realisations is 'DASHMADE : réalisations (portfolio).';
comment on table public.prestations is 'DASHMADE : formules / prestations.';
comment on table public.faq is 'DASHMADE : questions fréquentes.';
comment on table public.etapes is 'DASHMADE : étapes « comment ça marche ».';
comment on table public.compatibilites is 'DASHMADE : tableau des possibilités CarPlay.';
comment on table public.contenu is 'DASHMADE : paramètres et pages (sections) publiés.';
comment on table public.brouillons is 'DASHMADE : brouillons non publiés (admin uniquement).';
comment on table public.medias is 'DASHMADE : médiathèque (admin uniquement).';
comment on table public.demandes is 'DASHMADE : demandes clients (lecture admin uniquement).';

-- -----------------------------------------------------------------------------
-- 3. Index
-- -----------------------------------------------------------------------------
create index if not exists categories_type_position_idx   on public.categories (type, position);
create index if not exists creations_categorie_idx        on public.creations (categorie_id);
create index if not exists creations_actif_position_idx   on public.creations (actif, position);
create index if not exists realisations_categorie_idx     on public.realisations (categorie_id);
create index if not exists realisations_statut_pos_idx    on public.realisations (statut, position);
create index if not exists prestations_position_idx       on public.prestations (position);
create index if not exists faq_position_idx               on public.faq (position);
create index if not exists etapes_position_idx            on public.etapes (position);
create index if not exists compatibilites_position_idx    on public.compatibilites (position);
create index if not exists medias_cree_le_idx             on public.medias (cree_le desc);
create index if not exists demandes_statut_cree_le_idx    on public.demandes (statut, cree_le desc);
create index if not exists demandes_email_cree_le_idx     on public.demandes (email, cree_le desc);
create index if not exists demandes_cree_le_idx           on public.demandes (cree_le desc);

-- -----------------------------------------------------------------------------
-- 4. Déclencheurs
-- -----------------------------------------------------------------------------
do $trig$
declare
  t text;
begin
  foreach t in array array['categories', 'creations', 'realisations', 'prestations', 'faq', 'etapes', 'compatibilites', 'contenu', 'brouillons', 'medias', 'demandes']
  loop
    execute format('drop trigger if exists dashmade_horodater on public.%I', t);
    execute format('create trigger dashmade_horodater before update on public.%I for each row execute function prive.horodater()', t);
  end loop;
end
$trig$;

-- Demandes envoyées par les visiteurs : valeurs imposées par le serveur + limitation simple anti-abus
create or replace function prive.controler_demande()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  f jsonb;
begin
  if not prive.est_admin() then
    new.statut       := 'nouvelle';
    new.note_interne := '';
    new.cree_le      := now();
    new.maj_le       := now();
    new.email        := lower(trim(new.email));
    if (select count(*) from public.demandes d where d.email = new.email and d.cree_le > now() - interval '10 minutes') >= 3 then
      raise exception 'Trop de demandes envoyées avec cette adresse. Réessayez dans quelques minutes.';
    end if;
    if (select count(*) from public.demandes d where d.cree_le > now() - interval '10 minutes') >= 40 then
      raise exception 'Le service reçoit trop de demandes en ce moment. Réessayez un peu plus tard.';
    end if;
  end if;
  -- Les fichiers joints doivent être rangés dans le dossier de la demande
  for f in select * from jsonb_array_elements(new.fichiers)
  loop
    if jsonb_typeof(f) <> 'object'
       or (f ->> 'chemin' is not null and position(new.id::text || '/' in (f ->> 'chemin')) <> 1) then
      raise exception 'Fichier joint invalide.';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function prive.controler_demande() from public, anon, authenticated;

drop trigger if exists dashmade_controler_demande on public.demandes;
create trigger dashmade_controler_demande
  before insert on public.demandes
  for each row execute function prive.controler_demande();

-- -----------------------------------------------------------------------------
-- 5. Droits d'accès (en plus des politiques RLS)
-- -----------------------------------------------------------------------------
revoke all on public.categories, public.creations, public.realisations, public.prestations, public.faq,
              public.etapes, public.compatibilites, public.contenu, public.brouillons, public.medias,
              public.demandes from anon, authenticated;

grant select on public.categories, public.creations, public.realisations, public.prestations, public.faq,
                public.etapes, public.compatibilites, public.contenu to anon, authenticated;
grant insert, update, delete on public.categories, public.creations, public.realisations, public.prestations,
                public.faq, public.etapes, public.compatibilites, public.contenu to authenticated;
grant select, insert, update, delete on public.brouillons, public.medias to authenticated;
grant insert on public.demandes to anon, authenticated;
grant select, update, delete on public.demandes to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Sécurité au niveau des lignes (RLS)
--    Visiteurs : lecture du contenu publié uniquement + envoi de demandes.
--    Administrateur (prive.est_admin()) : tout.
-- -----------------------------------------------------------------------------
alter table public.categories     enable row level security;
alter table public.creations      enable row level security;
alter table public.realisations   enable row level security;
alter table public.prestations    enable row level security;
alter table public.faq            enable row level security;
alter table public.etapes         enable row level security;
alter table public.compatibilites enable row level security;
alter table public.contenu        enable row level security;
alter table public.brouillons     enable row level security;
alter table public.medias         enable row level security;
alter table public.demandes       enable row level security;

do $pol$
declare
  r record;
  t text;
begin
  -- Tables de contenu : lecture publique des éléments visibles, écriture réservée à l'admin
  for r in
    select * from (values
      ('categories', 'visible'), ('creations', 'actif'), ('realisations', 'statut = ''publie'''),
      ('prestations', 'visible'), ('faq', 'visible'), ('etapes', 'visible'), ('compatibilites', 'visible'),
      ('contenu', 'true')
    ) as v(t, condition)
  loop
    execute format('drop policy if exists "dashmade lecture" on public.%I', r.t);
    execute format('create policy "dashmade lecture" on public.%I for select to anon, authenticated using ((%s) or (select prive.est_admin()))', r.t, r.condition);
    execute format('drop policy if exists "dashmade ajout admin" on public.%I', r.t);
    execute format('create policy "dashmade ajout admin" on public.%I for insert to authenticated with check ((select prive.est_admin()))', r.t);
    execute format('drop policy if exists "dashmade modification admin" on public.%I', r.t);
    execute format('create policy "dashmade modification admin" on public.%I for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()))', r.t);
    execute format('drop policy if exists "dashmade suppression admin" on public.%I', r.t);
    execute format('create policy "dashmade suppression admin" on public.%I for delete to authenticated using ((select prive.est_admin()))', r.t);
  end loop;

  -- Brouillons et médiathèque : administrateur uniquement
  foreach t in array array['brouillons', 'medias']
  loop
    execute format('drop policy if exists "dashmade admin" on public.%I', t);
    execute format('create policy "dashmade admin" on public.%I for all to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()))', t);
  end loop;
end
$pol$;

-- Demandes : tout visiteur peut en envoyer une ; seul l'admin peut les lire, modifier, supprimer
drop policy if exists "dashmade envoi public" on public.demandes;
create policy "dashmade envoi public" on public.demandes
  for insert to anon, authenticated
  with check (statut = 'nouvelle' and note_interne = '');
drop policy if exists "dashmade envoi admin" on public.demandes;
create policy "dashmade envoi admin" on public.demandes
  for insert to authenticated
  with check ((select prive.est_admin()));
drop policy if exists "dashmade lecture admin" on public.demandes;
create policy "dashmade lecture admin" on public.demandes
  for select to authenticated using ((select prive.est_admin()));
drop policy if exists "dashmade modification admin" on public.demandes;
create policy "dashmade modification admin" on public.demandes
  for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));
drop policy if exists "dashmade suppression admin" on public.demandes;
create policy "dashmade suppression admin" on public.demandes
  for delete to authenticated using ((select prive.est_admin()));

-- -----------------------------------------------------------------------------
-- 7. Stockage des fichiers (Supabase Storage)
--    medias   : public en lecture (images du site), écriture admin uniquement.
--    demandes : PRIVÉ ; les visiteurs peuvent seulement déposer des images
--               (5 max par demande), l'admin les lit via des liens signés temporaires.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('medias',   'medias',   true,  10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('demandes', 'demandes', false,  8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function prive.nb_fichiers_dossier(dossier text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from storage.objects o
  where o.bucket_id = 'demandes' and split_part(o.name, '/', 1) = dossier;
$$;
revoke all on function prive.nb_fichiers_dossier(text) from public;
grant execute on function prive.nb_fichiers_dossier(text) to anon, authenticated;

drop policy if exists "dashmade medias ajout admin" on storage.objects;
create policy "dashmade medias ajout admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'medias' and (select prive.est_admin()));
drop policy if exists "dashmade medias lecture admin" on storage.objects;
create policy "dashmade medias lecture admin" on storage.objects
  for select to authenticated using (bucket_id = 'medias' and (select prive.est_admin()));
drop policy if exists "dashmade medias modification admin" on storage.objects;
create policy "dashmade medias modification admin" on storage.objects
  for update to authenticated using (bucket_id = 'medias' and (select prive.est_admin())) with check (bucket_id = 'medias' and (select prive.est_admin()));
drop policy if exists "dashmade medias suppression admin" on storage.objects;
create policy "dashmade medias suppression admin" on storage.objects
  for delete to authenticated using (bucket_id = 'medias' and (select prive.est_admin()));

drop policy if exists "dashmade demandes depot public" on storage.objects;
create policy "dashmade demandes depot public" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'demandes'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and array_length(string_to_array(name, '/'), 1) = 2
    and lower(name) ~ '\.(webp|jpe?g|png|gif)$'
    and prive.nb_fichiers_dossier(split_part(name, '/', 1)) < 5
  );
drop policy if exists "dashmade demandes lecture admin" on storage.objects;
create policy "dashmade demandes lecture admin" on storage.objects
  for select to authenticated using (bucket_id = 'demandes' and (select prive.est_admin()));
drop policy if exists "dashmade demandes suppression admin" on storage.objects;
create policy "dashmade demandes suppression admin" on storage.objects
  for delete to authenticated using (bucket_id = 'demandes' and (select prive.est_admin()));

commit;

-- =============================================================================
--  Vérifications conseillées après exécution (lecture seule) :
--    select tablename, rowsecurity from pg_tables where schemaname = 'public' order by 1;
--    select tablename, policyname, cmd, roles from pg_policies where schemaname in ('public', 'storage') and policyname like 'dashmade%' order by 1, 2;
--    select id, public, file_size_limit from storage.buckets where id in ('medias', 'demandes');
--    select * from prive.admins;
-- =============================================================================
