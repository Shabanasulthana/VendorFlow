create extension if not exists pgcrypto;

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Other',
  email text,
  contract_value numeric(14,2) not null default 0,
  currency text not null default 'INR',
  renewal_date date,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.vendors enable row level security;

-- Assignment demo only: permits public dashboard reads/writes.
-- Replace with authenticated, tenant-scoped policies before real use.
drop policy if exists "demo read vendors" on public.vendors;
create policy "demo read vendors" on public.vendors
for select to anon, authenticated using (true);

drop policy if exists "demo insert vendors" on public.vendors;
create policy "demo insert vendors" on public.vendors
for insert to anon, authenticated with check (true);

drop policy if exists "demo update vendors" on public.vendors;
create policy "demo update vendors" on public.vendors
for update to anon, authenticated using (true) with check (true);

drop policy if exists "demo delete vendors" on public.vendors;
create policy "demo delete vendors" on public.vendors
for delete to anon, authenticated using (true);

insert into public.vendors (name, category, email, contract_value, currency, renewal_date, status, notes)
values
('Northstar Cloud', 'Software', 'billing@northstar.example', 180000, 'INR', current_date + 24, 'approved', 'Cloud infrastructure provider'),
('Apex Office Supplies', 'Office Supplies', 'hello@apex.example', 54000, 'INR', current_date + 75, 'pending', 'Quarterly office supplies'),
('Brightline Consulting', 'Professional Services', 'finance@brightline.example', 320000, 'INR', current_date - 12, 'rejected', 'Renewal date has passed')
on conflict do nothing;
