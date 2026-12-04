-- Temporarily share diagnostic reports with ChatGPT through an opaque bearer token.
-- The token is stored only as a SHA-256 digest; rows expire after at most 24 hours.
create table public.atina_chatgpt_report_shares (
  report_id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  report_content text not null check (char_length(report_content) between 1 and 2000000),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint atina_chatgpt_report_shares_expiry_check
    check (expires_at > created_at and expires_at <= created_at + interval '24 hours')
);
create index atina_chatgpt_report_shares_expires_at_idx
  on public.atina_chatgpt_report_shares (expires_at);
alter table public.atina_chatgpt_report_shares enable row level security;
revoke all on public.atina_chatgpt_report_shares from anon, authenticated;
grant select, insert, delete on public.atina_chatgpt_report_shares to service_role;
select cron.schedule(
  'atina-chatgpt-report-share-cleanup',
  '15 * * * *',
  $job$delete from public.atina_chatgpt_report_shares where expires_at <= now()$job$
);
