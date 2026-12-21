-- GenZ Work OS — App-managed single-use password reset tokens
-- Mirrors organization_invitations token hashing (SHA-256 hex digest only).
-- Works without custom SMTP, bypasses Supabase's email rate limit, 60s cooldown,
-- recovery_token overwrites, PKCE browser mismatch, and chat/email link scanners.

create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_password_reset_tokens_user_active
  on public.password_reset_tokens (user_id, expires_at)
  where used_at is null and revoked_at is null;

create index if not exists idx_password_reset_tokens_org_created
  on public.password_reset_tokens (org_id, created_at desc);

alter table public.password_reset_tokens enable row level security;

-- Intentionally zero policies for anon/authenticated: strictly server-only via service_role.
revoke all on public.password_reset_tokens from anon, authenticated;
