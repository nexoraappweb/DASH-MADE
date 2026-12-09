-- Dashmade : sécurité (RLS), permissions et stockage d'images. Exécuter APRÈS schema.sql.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.admin_users           enable row level security;
alter table public.site_documents        enable row level security;
alter table public.site_document_versions enable row level security;

-- Droits de base : on retire tout, puis on rouvre le strict nécessaire.
revoke all on public.admin_users, public.site_documents, public.site_document_versions from anon, authenticated;
grant select on public.site_documents to anon, authenticated;          -- le site est public en lecture
grant insert (id, data), update (data) on public.site_documents to authenticated;  -- écriture réservée aux admins (policies ci-dessous)
grant select on public.admin_users, public.site_document_versions to authenticated;

drop policy if exists admin_users_self_read on public.admin_users;
create policy admin_users_self_read on public.admin_users for select to authenticated using (user_id = auth.uid());

drop policy if exists site_documents_public_read on public.site_documents;
create policy site_documents_public_read on public.site_documents for select to anon, authenticated using (true);
drop policy if exists site_documents_admin_insert on public.site_documents;
create policy site_documents_admin_insert on public.site_documents for insert to authenticated with check (public.is_admin());
drop policy if exists site_documents_admin_update on public.site_documents;
create policy site_documents_admin_update on public.site_documents for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- Aucune policy DELETE : personne ne peut supprimer le document depuis l'API.

drop policy if exists site_versions_admin_read on public.site_document_versions;
create policy site_versions_admin_read on public.site_document_versions for select to authenticated using (public.is_admin());

-- Images : bucket public en lecture, 3 Mo max, formats image uniquement, écriture réservée aux admins.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dashmade-media', 'dashmade-media', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists dashmade_media_admin_insert on storage.objects;
create policy dashmade_media_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'dashmade-media' and public.is_admin());
drop policy if exists dashmade_media_admin_update on storage.objects;
create policy dashmade_media_admin_update on storage.objects for update to authenticated using (bucket_id = 'dashmade-media' and public.is_admin()) with check (bucket_id = 'dashmade-media' and public.is_admin());
drop policy if exists dashmade_media_admin_delete on storage.objects;
create policy dashmade_media_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'dashmade-media' and public.is_admin());
