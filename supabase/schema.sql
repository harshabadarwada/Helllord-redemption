-- Run this once in your Supabase Dashboard → SQL Editor
-- Creates a single private state table per authenticated user with strict Row Level Security (RLS).

create table if not exists public.redemption_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.redemption_state enable row level security;

-- Drop old policies if re-running safely
drop policy if exists "Users read own state" on public.redemption_state;
drop policy if exists "Users insert own state" on public.redemption_state;
drop policy if exists "Users update own state" on public.redemption_state;
drop policy if exists "Users delete own state" on public.redemption_state;

create policy "Users read own state"
  on public.redemption_state
  for select
  using (auth.uid() = user_id);

create policy "Users insert own state"
  on public.redemption_state
  for insert
  with check (auth.uid() = user_id);

create policy "Users update own state"
  on public.redemption_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users delete own state"
  on public.redemption_state
  for delete
  using (auth.uid() = user_id);
