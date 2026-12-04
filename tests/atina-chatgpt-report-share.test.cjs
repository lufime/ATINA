const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync('supabase/functions/atina-chatgpt-report-share/index.ts', 'utf8');
const migration = fs.readFileSync('supabase/migrations/20261204120000_atina_chatgpt_report_shares.sql', 'utf8');

test('partilha exige origem oficial, sessão válida e conta administrativa', () => {
  assert.ok(source.includes('req.headers.get("origin") !== ADMIN_ORIGIN'));
  assert.ok(source.includes('authClient.auth.getUser(match[1])'));
  assert.ok(source.includes('atina_error_report_admins'));
});

test('token aleatório nunca é guardado em claro e a leitura valida a expiração', () => {
  assert.ok(source.includes('crypto.getRandomValues(new Uint8Array(32))'));
  assert.ok(source.includes('crypto.subtle.digest("SHA-256"'));
  assert.ok(source.includes('.eq("token_hash", tokenHash)'));
  assert.ok(source.includes('.gt("expires_at", new Date().toISOString())'));
  assert.ok(migration.includes('token_hash text not null unique'));
});

test('conteúdo é limitado, respostas não são colocadas em cache e os dados expiram', () => {
  assert.ok(source.includes('MAX_CONTENT_CHARS = 2_000_000'));
  assert.ok(source.includes('Cache-Control": "no-store'));
  assert.ok(migration.includes("interval '24 hours'"));
  assert.ok(migration.includes("cron.schedule("));
  assert.ok(migration.includes("delete from public.atina_chatgpt_report_shares where expires_at <= now()"));
});

test('tabela não permite acesso direto de clientes e tem RLS', () => {
  assert.ok(migration.includes('enable row level security'));
  assert.ok(migration.includes('revoke all on public.atina_chatgpt_report_shares from anon, authenticated'));
  assert.ok(migration.includes('grant select, insert, delete on public.atina_chatgpt_report_shares to service_role'));
});
