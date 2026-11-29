-- YEDIJA ANINDYA KEVIN PORTFOLIO - SUPABASE SETUP
-- Jalankan setelah membuat project di Supabase SQL Editor.
-- GANTI UUID_ADMIN_DI_SINI dengan Auth user UUID akun admin kamu.

create extension if not exists pgcrypto;

create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'Dokumentasi Lainnya',
  title text not null,
  date date,
  location text default '',
  description text default '',
  image_path text,
  image_url text,
  files jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.item_engagement (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.portfolio_items(id) on delete cascade,
  visitor_id text not null,
  liked boolean not null default false,
  reaction text,
  rating smallint check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(item_id, visitor_id),
  check (reaction is null or reaction in ('🔥','❤️','👏','😍','🚀'))
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.portfolio_items enable row level security;
alter table public.item_engagement enable row level security;
alter table public.site_settings enable row level security;

-- Public can view portfolio and settings. Only the configured admin can mutate them.
create policy "portfolio public read" on public.portfolio_items for select to anon, authenticated using (true);
create policy "portfolio admin insert" on public.portfolio_items for insert to authenticated
  with check (auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);
create policy "portfolio admin update" on public.portfolio_items for update to authenticated
  using (auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid) with check (auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);
create policy "portfolio admin delete" on public.portfolio_items for delete to authenticated
  using (auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);

-- Visitors can submit reactions using a browser-generated visitor id; public reads allow totals to be calculated.
-- This lightweight design is suitable for a personal portfolio, not high-abuse public voting.
create policy "engagement public read" on public.item_engagement for select to anon, authenticated using (true);
create policy "engagement visitor insert" on public.item_engagement for insert to anon, authenticated
  with check (visitor_id is not null and length(visitor_id) between 10 and 80);
create policy "engagement visitor update" on public.item_engagement for update to anon, authenticated
  using (visitor_id is not null and length(visitor_id) between 10 and 80)
  with check (visitor_id is not null and length(visitor_id) between 10 and 80);

create policy "settings public read" on public.site_settings for select to anon, authenticated using (true);
create policy "settings admin insert" on public.site_settings for insert to authenticated
  with check (auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);
create policy "settings admin update" on public.site_settings for update to authenticated
  using (auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid) with check (auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);
create policy "settings admin delete" on public.site_settings for delete to authenticated
  using (auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);

-- Public bucket for portfolio photos, attachments and background music.
insert into storage.buckets (id, name, public, file_size_limit)
values ('portfolio-media', 'portfolio-media', true, 15728640)
on conflict (id) do update set public = true, file_size_limit = 15728640;

create policy "portfolio media public read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'portfolio-media');
create policy "portfolio media admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'portfolio-media' and auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);
create policy "portfolio media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'portfolio-media' and auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid)
  with check (bucket_id = 'portfolio-media' and auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);
create policy "portfolio media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'portfolio-media' and auth.uid() = '9268e77b-2e6d-4fc2-a151-2e840202f631'::uuid);
