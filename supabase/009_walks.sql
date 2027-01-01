-- Vouch database update 9. Paste all of this into Supabase > SQL Editor and press Run, once.
-- Adds walks and runs: ones you've done (recorded, drawn or imported from a GPX file)
-- and ones you're saving for later. They follow the same privacy rules as reviews.

create table if not exists public.walks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  kind text not null default 'walk' check (kind in ('walk', 'run')),
  status text not null default 'done' check (status in ('done', 'planned')),
  difficulty int check (difficulty between 1 and 4),
  notes text not null default '' check (char_length(notes) <= 2000),
  -- The full route: a list of [lat, lng] points. A point with a third value is a waypoint: [lat, lng, 1, "name"].
  points jsonb not null default '[]'::jsonb check (jsonb_typeof(points) = 'array' and jsonb_array_length(points) <= 2000),
  -- A simplified copy (up to about 120 points) for drawing on the map, so the map loads little data.
  line jsonb not null default '[]'::jsonb check (jsonb_typeof(line) = 'array' and jsonb_array_length(line) <= 200),
  distance_mi numeric(7, 2) not null default 0 check (distance_mi >= 0),
  source text not null default 'drawn' check (source in ('recorded', 'drawn', 'gpx', 'copied')),
  visibility text not null default 'circle' check (visibility in ('circle', 'private')),
  walked_on date,
  duration_min int check (duration_min between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists walks_user_idx on public.walks (user_id);

alter table public.walks enable row level security;
drop policy if exists "read visible walks" on public.walks;
drop policy if exists "write own walks" on public.walks;
drop policy if exists "edit own walks" on public.walks;
drop policy if exists "delete own walks" on public.walks;
create policy "read visible walks" on public.walks for select to authenticated
  using (user_id = auth.uid() or (visibility = 'circle' and public.can_see(user_id)));
create policy "write own walks" on public.walks for insert to authenticated with check (user_id = auth.uid());
create policy "edit own walks" on public.walks for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own walks" on public.walks for delete to authenticated using (user_id = auth.uid());

revoke all on public.walks from anon;
grant select, insert, update, delete on public.walks to authenticated;
