-- Puchito Control de Gastos — Esquema de base de datos Supabase (Postgres 17)
-- Ejecutado en el proyecto: uqlxtebjeotnaznxbynp

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Puchito',
  currency text not null default 'EUR',
  favorite_pokemon_id int not null default 25,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.budget_months (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null,
  pct_fixed numeric(5,2) not null default 50,
  pct_leisure numeric(5,2) not null default 30,
  pct_savings numeric(5,2) not null default 20,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month_key)
);

create table if not exists public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null,
  label text not null,
  amount numeric(12,2) not null default 0 check (amount >= 0),
  day_of_month int check (day_of_month between 1 and 31),
  source_loan_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.incomes add column if not exists source_loan_id uuid;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null,
  title text not null,
  category text not null check (category in ('fixed','leisure','savings','debt')),
  budget_amount numeric(12,2) not null default 0 check (budget_amount >= 0),
  actual_amount numeric(12,2) not null default 0 check (actual_amount >= 0),
  is_paid boolean not null default false,
  is_recurring boolean not null default false,
  due_day int check (due_day between 1 and 31),
  note text,
  pokemon_id int default 25,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cork_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('goal','reminder')),
  title text not null,
  body text default '',
  color text not null default 'butter' check (color in ('butter','lavender','mint','peach','sky')),
  target_amount numeric(12,2) not null default 0 check (target_amount >= 0),
  current_amount numeric(12,2) not null default 0 check (current_amount >= 0),
  pokemon_id int not null default 133,
  pinned_rotation numeric(4,1) not null default 0,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_budget_months_user_month on public.budget_months (user_id, month_key);
create index if not exists idx_incomes_user_month on public.incomes (user_id, month_key);
create index if not exists idx_expenses_user_month on public.expenses (user_id, month_key);
create index if not exists idx_cork_notes_user_sort on public.cork_notes (user_id, sort_order);

create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null,
  person text not null,
  concept text not null default '',
  amount numeric(12,2) not null default 0 check (amount >= 0),
  returned_amount numeric(12,2) not null default 0 check (returned_amount >= 0),
  is_returned boolean not null default false,
  lent_date text not null,
  due_date text,
  note text,
  repayments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_loans_user_returned on public.loans (user_id, is_returned);

alter table public.profiles enable row level security;
alter table public.budget_months enable row level security;
alter table public.incomes enable row level security;
alter table public.expenses enable row level security;
alter table public.cork_notes enable row level security;
alter table public.loans enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.budget_months to authenticated;
grant select, insert, update, delete on public.incomes to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.cork_notes to authenticated;
grant select, insert, update, delete on public.loans to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

drop policy if exists "budget_months_select_own" on public.budget_months;
create policy "budget_months_select_own" on public.budget_months for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "budget_months_insert_own" on public.budget_months;
create policy "budget_months_insert_own" on public.budget_months for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "budget_months_update_own" on public.budget_months;
create policy "budget_months_update_own" on public.budget_months for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "budget_months_delete_own" on public.budget_months;
create policy "budget_months_delete_own" on public.budget_months for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "incomes_select_own" on public.incomes;
create policy "incomes_select_own" on public.incomes for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "incomes_insert_own" on public.incomes;
create policy "incomes_insert_own" on public.incomes for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "incomes_update_own" on public.incomes;
create policy "incomes_update_own" on public.incomes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "incomes_delete_own" on public.incomes;
create policy "incomes_delete_own" on public.incomes for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "expenses_select_own" on public.expenses;
create policy "expenses_select_own" on public.expenses for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own" on public.expenses for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own" on public.expenses for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own" on public.expenses for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "cork_notes_select_own" on public.cork_notes;
create policy "cork_notes_select_own" on public.cork_notes for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "cork_notes_insert_own" on public.cork_notes;
create policy "cork_notes_insert_own" on public.cork_notes for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "cork_notes_update_own" on public.cork_notes;
create policy "cork_notes_update_own" on public.cork_notes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "cork_notes_delete_own" on public.cork_notes;
create policy "cork_notes_delete_own" on public.cork_notes for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "loans_select_own" on public.loans;
create policy "loans_select_own" on public.loans for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "loans_insert_own" on public.loans;
create policy "loans_insert_own" on public.loans for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "loans_update_own" on public.loans;
create policy "loans_update_own" on public.loans for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "loans_delete_own" on public.loans;
create policy "loans_delete_own" on public.loans for delete to authenticated using ((select auth.uid()) = user_id);
