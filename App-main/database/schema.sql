-- Dashmade : schéma de base de données (Supabase / PostgreSQL). Exécuter EN PREMIER.
-- Le site stocke tout son contenu (univers, réalisations, avis, textes, réglages) dans UN document JSON versionné.
-- Les images sont stockées dans Supabase Storage (bucket « dashmade-media », créé par policies.sql).

-- Administrateurs autorisés (liés aux comptes Supabase Auth).
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Document public du site (une seule ligne : id = 'main').
create table if not exists public.site_documents (
  id         text primary key check (id ~ '^[a-z0-9_-]{1,40}$'),
  data       jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default clock_timestamp(),
  updated_by uuid references auth.users (id) on delete set null
);

-- Historique : chaque enregistrement conserve la version précédente (30 dernières), rien n'est perdu silencieusement.
create table if not exists public.site_document_versions (
  id          bigint generated always as identity primary key,
  document_id text not null references public.site_documents (id) on delete cascade,
  data        jsonb not null,
  saved_at    timestamptz not null default now(),
  saved_by    uuid references auth.users (id) on delete set null
);
create index if not exists site_document_versions_doc_idx on public.site_document_versions (document_id, saved_at desc);
create index if not exists site_documents_updated_by_idx  on public.site_documents (updated_by);

create or replace function public.site_documents_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    insert into public.site_document_versions (document_id, data, saved_by) values (old.id, old.data, old.updated_by);
    delete from public.site_document_versions
      where document_id = old.id
        and id not in (select id from public.site_document_versions where document_id = old.id order by saved_at desc, id desc limit 30);
  end if;
  new.updated_at := clock_timestamp();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists site_documents_touch on public.site_documents;
create trigger site_documents_touch before insert or update on public.site_documents
  for each row execute function public.site_documents_touch();
