create extension if not exists pgcrypto;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  merchant text not null check (char_length(trim(merchant)) between 1 and 100),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null check (
    category in (
      'Housing',
      'Food',
      'Transport',
      'Utilities',
      'Health',
      'Shopping',
      'Entertainment',
      'Education',
      'Other'
    )
  ),
  spent_on date not null,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);

create index if not exists expenses_user_date_idx
  on public.expenses (user_id, spent_on desc);

create table if not exists public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  category text not null check (
    category in (
      'Housing',
      'Food',
      'Transport',
      'Utilities',
      'Health',
      'Shopping',
      'Entertainment',
      'Education',
      'Other'
    )
  ),
  limit_amount numeric(12, 2) not null check (limit_amount >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, month, category)
);

create index if not exists monthly_budgets_user_month_idx
  on public.monthly_budgets (user_id, month);

alter table public.expenses enable row level security;
alter table public.monthly_budgets enable row level security;

drop policy if exists "Users manage their own expenses" on public.expenses;
create policy "Users manage their own expenses"
  on public.expenses
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage their own monthly budgets" on public.monthly_budgets;
create policy "Users manage their own monthly budgets"
  on public.monthly_budgets
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.monthly_budgets to authenticated;
