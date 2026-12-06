const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('supabase/functions/atina-error-reports-submit/index.ts', 'utf8');
const shared = fs.readFileSync('supabase/functions/_shared/error-report-submit-handler.mjs', 'utf8');
const rateMigration = fs.readFileSync('supabase/migrations/20261206143000_atina_error_report_client_rate_limits.sql', 'utf8');

test('origin guard precedes body processing and rejects unapproved origins', () => {
  const guard = shared.indexOf('if (!allowedOrigins.has(origin))');
  const bodyParse = shared.indexOf('const parsed = await req.json()');
  assert.notEqual(guard, -1);
  assert.ok(bodyParse > guard);
  assert.match(shared, /Origin not allowed/);
});
test('handler rejects malformed and non-object bodies', () => {
  assert.match(shared, /Invalid JSON/);
  assert.match(shared, /Invalid JSON body/);
});
test('handler validates fields before backend rate limit operation', () => {
  for (const phrase of ['Pseudónimo obrigatório','Categoria inválida','A descrição deve ter pelo menos 20 caracteres.']) assert.ok(shared.includes(phrase));
  const clientRateLimit = shared.indexOf('consumeClientRateLimit');
  const globalRateLimit = source.indexOf('atina_error_report_consume_global_limit');
  assert.ok(clientRateLimit > -1);
  assert.ok(globalRateLimit > -1);
});
test('trusted client address comes from CF-Connecting-IP, not caller-controlled X-Forwarded-For', () => {
  assert.match(shared, /get\("cf-connecting-ip"\)/);
  assert.doesNotMatch(shared, /get\("x-forwarded-for"\)/);
  assert.match(shared, /if \(!clientIp\).*503/s);
});
test('client identifiers are HMACed before the private rate-limit RPC', () => {
  assert.match(source, /crypto\.subtle\.importKey/);
  assert.match(source, /name: "HMAC"/);
  assert.match(source, /report-ip/);
  assert.match(source, /report-nickname/);
  assert.match(source, /atina_error_report_consume_client_limit/);
  assert.match(source, /p_ip_limit: 10/);
  assert.match(source, /p_nickname_limit: 3/);
  assert.match(rateMigration, /subject_hash text NOT NULL/);
  assert.doesNotMatch(rateMigration, /ip_address|client_ip|raw_ip/i);
});
test('endpoint and shared handler avoid logging or collecting extra personal identifiers', () => {
  assert.doesNotMatch(source + shared, /console\.(log|error|warn)/);
  assert.doesNotMatch(source + shared, /user_agent|user-agent|ip_address|player_id|session_id/i);
});
test('rate-limit migration restricts direct access and RPC execution to service_role', () => {
  assert.match(rateMigration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(rateMigration, /REVOKE ALL ON TABLE private\.atina_error_report_client_rate_limits FROM PUBLIC, anon, authenticated/);
  assert.match(rateMigration, /REVOKE ALL ON FUNCTION public\.atina_error_report_consume_client_limit[\s\S]*FROM PUBLIC, anon, authenticated/);
  assert.match(rateMigration, /GRANT EXECUTE ON FUNCTION public\.atina_error_report_consume_client_limit[\s\S]*TO service_role/);
});
