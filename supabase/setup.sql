-- Execute in the Supabase SQL editor. Use only the public anon key in Vercel.
create table if not exists public.star_rush_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  snapshot jsonb,
  profile jsonb not null default '{"collection":[],"best":0}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.star_rush_saves enable row level security;
revoke all on public.star_rush_saves from anon;
grant select, insert, update, delete on public.star_rush_saves to authenticated;
create policy "read own game" on public.star_rush_saves for select to authenticated using (auth.uid() = user_id);
create policy "insert own game" on public.star_rush_saves for insert to authenticated with check (auth.uid() = user_id);
create policy "update own game" on public.star_rush_saves for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own game" on public.star_rush_saves for delete to authenticated using (auth.uid() = user_id);
