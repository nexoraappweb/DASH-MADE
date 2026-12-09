-- 005 : livraison du fichier personnalisé (envoi automatique après accord de l'administrateur).
-- À exécuter APRÈS 001 à 004. Le fichier est stocké dans un bucket PRIVÉ ; le client le reçoit par un lien temporaire envoyé par e-mail
-- (fonction Edge « send-order-file », voir supabase/functions/send-order-file/README.md).
alter table public.shop_orders
  add column if not exists file_path text,
  add column if not exists file_name text,
  add column if not exists file_approved_at timestamptz,
  add column if not exists file_sent_at timestamptz,
  add column if not exists file_send_error text;

-- Bucket privé : 50 Mo max, jamais public. Seuls les administrateurs lisent / écrivent ; le client passe par un lien signé temporaire.
insert into storage.buckets (id, name, public, file_size_limit)
values ('dashmade-files', 'dashmade-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists dashmade_files_admin_select on storage.objects;
create policy dashmade_files_admin_select on storage.objects for select to authenticated using (bucket_id = 'dashmade-files' and public.is_admin());
drop policy if exists dashmade_files_admin_insert on storage.objects;
create policy dashmade_files_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'dashmade-files' and public.is_admin());
drop policy if exists dashmade_files_admin_update on storage.objects;
create policy dashmade_files_admin_update on storage.objects for update to authenticated using (bucket_id = 'dashmade-files' and public.is_admin()) with check (bucket_id = 'dashmade-files' and public.is_admin());
drop policy if exists dashmade_files_admin_delete on storage.objects;
create policy dashmade_files_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'dashmade-files' and public.is_admin());
