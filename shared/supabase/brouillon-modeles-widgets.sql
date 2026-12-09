-- ════════════════════════════════════════════════════════════════════════════════════════════
-- DASHMADE — BROUILLON DE MIGRATION : catalogue des modèles de widgets de l'application iPhone
--
--   ⚠️  NON EXÉCUTÉ. Ce fichier n'a été lancé sur AUCUN projet Supabase.
--   ⚠️  À n'exécuter que lorsque vous déciderez de gérer le catalogue de l'app depuis Supabase
--       (voir docs/SUPABASE-APP.md). L'application fonctionne sans : elle embarque le catalogue.
--
-- Prérequis : la migration de la boutique 20261208120000_dashmade_schema.sql déjà exécutée
--             (fonctions prive.est_admin() et prive.horodater(), table public.creations).
-- Effet     : crée UNE table (public.modeles_widgets). Ne supprime rien, ne modifie aucune table existante.
-- Sécurité  : lecture publique des modèles visibles (clé « anon/publishable ») ; écriture réservée à
--             l'administrateur de la boutique. Aucune clé secrète n'est nécessaire dans l'app.
-- ════════════════════════════════════════════════════════════════════════════════════════════

begin;

-- Garde-fou : la migration de la boutique doit être présente.
do $verif$
begin
  if to_regprocedure('prive.est_admin()') is null or to_regclass('public.creations') is null then
    raise exception 'DASHMADE : exécutez d''abord la migration de la boutique (20261208120000_dashmade_schema.sql).';
  end if;
end
$verif$;

create table if not exists public.modeles_widgets (
  id                text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  nom               text not null check (char_length(nom) between 1 and 40),
  univers           text not null check (univers ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  resume            text not null default '' check (char_length(resume) <= 300),
  palette           jsonb not null check (
                      jsonb_typeof(palette) = 'object'
                      and palette ?& array['fond_haut', 'fond_bas', 'surface', 'texte', 'accent']
                      and palette->>'fond_haut' ~ '^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$'
                      and palette->>'fond_bas'  ~ '^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$'
                      and palette->>'surface'   ~ '^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$'
                      and palette->>'texte'     ~ '^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$'
                      and palette->>'accent'    ~ '^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$'),
  decor             text not null default 'aucun'
                      check (decor in ('aucun', 'neige', 'guirlande', 'etoiles', 'collines', 'aurore', 'sucre_orge', 'paillettes', 'neon')),
  typo              text not null default 'arrondie' check (typo in ('systeme', 'arrondie', 'serif', 'mono', 'etroite')),
  titre             text not null default '' check (char_length(titre) <= 28),
  sous_titre        text not null default '' check (char_length(sous_titre) <= 40),
  horloge           text not null default 'numerique' check (horloge in ('numerique', 'empilee', 'tuiles', 'cadran')),
  style_photo       text not null default 'pleine' check (style_photo in ('pleine', 'cadre', 'rond')),
  widget_conseille  text not null default 'horloge' check (widget_conseille in ('photo', 'horloge', 'calendrier', 'meteo')),
  photo_conseillee  boolean not null default false,
  -- Lien vers la création de la boutique (facultatif). Si la création est supprimée, le lien est retiré.
  creation_boutique text references public.creations (id) on update cascade on delete set null,
  visible           boolean not null default true,
  position          integer not null default 0,
  cree_le           timestamptz not null default now(),
  maj_le            timestamptz not null default now()
);
comment on table public.modeles_widgets is
  'DASHMADE : modèles de widgets de l''application iPhone (miroir de shared/modeles-widgets.json).';

create index if not exists modeles_widgets_visible_position on public.modeles_widgets (visible, position);
create index if not exists modeles_widgets_creation_boutique on public.modeles_widgets (creation_boutique);

drop trigger if exists dashmade_horodater on public.modeles_widgets;
create trigger dashmade_horodater before update on public.modeles_widgets
  for each row execute function prive.horodater();

-- Droits : lecture pour tous, écriture pour les comptes connectés (filtrée par RLS : admin seulement).
revoke all on public.modeles_widgets from public, anon, authenticated;
grant select on public.modeles_widgets to anon, authenticated;
grant insert, update, delete on public.modeles_widgets to authenticated;

alter table public.modeles_widgets enable row level security;

drop policy if exists "dashmade lecture" on public.modeles_widgets;
create policy "dashmade lecture" on public.modeles_widgets
  for select to anon, authenticated using (visible or (select prive.est_admin()));

drop policy if exists "dashmade ajout admin" on public.modeles_widgets;
create policy "dashmade ajout admin" on public.modeles_widgets
  for insert to authenticated with check ((select prive.est_admin()));

drop policy if exists "dashmade modification admin" on public.modeles_widgets;
create policy "dashmade modification admin" on public.modeles_widgets
  for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));

drop policy if exists "dashmade suppression admin" on public.modeles_widgets;
create policy "dashmade suppression admin" on public.modeles_widgets
  for delete to authenticated using ((select prive.est_admin()));

commit;
