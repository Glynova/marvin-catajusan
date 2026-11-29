-- Social Inbox & AI Agent Backend Tables

create table if not exists public.platform_connections (
  id uuid default gen_random_uuid() primary key,
  platform text not null check (platform in ('facebook', 'instagram', 'whatsapp', 'tiktok', 'linkedin')),
  page_id text,
  display_name text,
  status text not null default 'not_connected' check (status in ('not_connected', 'pending', 'verified', 'error')),
  last_verified_at timestamp with time zone,
  last_error text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.platform_secrets (
  id uuid default gen_random_uuid() primary key,
  connection_id uuid references public.platform_connections(id) on delete cascade,
  key_name text not null,
  encrypted_value text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.webhook_logs (
  id uuid default gen_random_uuid() primary key,
  platform text not null,
  received_at timestamp with time zone default timezone('utc'::text, now()) not null,
  signature_valid boolean default false,
  payload jsonb,
  error text
);

-- Ensure RLS is enabled on all tables
alter table public.platform_connections enable row level security;
alter table public.platform_secrets enable row level security;
alter table public.webhook_logs enable row level security;

-- Policies for platform_connections (admin only)
create policy "Allow admin read platform_connections"
  on public.platform_connections for select
  using (public.has_role('admin', auth.uid()));

create policy "Allow admin insert platform_connections"
  on public.platform_connections for insert
  with check (public.has_role('admin', auth.uid()));

create policy "Allow admin update platform_connections"
  on public.platform_connections for update
  using (public.has_role('admin', auth.uid()));

create policy "Allow admin delete platform_connections"
  on public.platform_connections for delete
  using (public.has_role('admin', auth.uid()));

-- Policies for platform_secrets (never readable via standard frontend without service role)
create policy "No frontend select platform_secrets"
  on public.platform_secrets for select
  using (false);

create policy "Allow admin modify platform_secrets"
  on public.platform_secrets for all
  using (public.has_role('admin', auth.uid()));

-- Policies for webhook_logs
create policy "Allow admin read webhook_logs"
  on public.webhook_logs for select
  using (public.has_role('admin', auth.uid()));
