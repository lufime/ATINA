const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const migration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261204130000_atina_secure_public_ranking_and_image_credit_rpcs.sql'),
  'utf8'
);
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const imageAdmin = fs.readFileSync(path.join(root, 'comparar-imagens.html'), 'utf8');
const securityDoc = fs.readFileSync(path.join(root, 'SECURITY-DESIGN.md'), 'utf8');

test('ranking match details permissions are restricted when the legacy RPC exists', () => {
  assert.match(migration, /to_regprocedure\('public\.atina_points_ranking_match_details\(bigint\)'\) IS NOT NULL/i);
  assert.match(migration, /EXECUTE 'REVOKE ALL ON FUNCTION public\.atina_points_ranking_match_details\(bigint\) FROM PUBLIC, anon, authenticated'/i);
  assert.match(migration, /EXECUTE 'GRANT EXECUTE ON FUNCTION public\.atina_points_ranking_match_details\(bigint\) TO service_role'/i);
  assert.doesNotMatch(migration, /GRANT EXECUTE ON FUNCTION public\.atina_points_ranking_match_details\(bigint\)[\s\S]{0,120}TO[^;]*\b(anon|authenticated)\b/i);
});

test('public image credits are hardened only when the optional assets table exists', () => {
  assert.match(migration, /to_regclass\('private\.atina_image_assets'\) IS NOT NULL/i);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.atina_image_credit\(p_challenge_id integer\)/i);
  assert.match(migration, /SET search_path TO ''/i);
  assert.match(migration, /a\.status IN \('approved', 'published'\)/i);
  assert.doesNotMatch(migration, /a\.status IN \([^)]*'pending'/i);
  assert.match(migration, /EXECUTE 'GRANT EXECUTE ON FUNCTION public\.atina_image_credit\(integer\) TO anon, authenticated, service_role'/i);
});

test('game settings selects have accessible names associated with their headings', () => {
  assert.match(index, /id="timerModeLabel"[^>]*>[\s\S]*?<select id="timerMode"[^>]*aria-labelledby="timerModeLabel"/);
  assert.match(index, /id="difficultyModeLabel"[^>]*>[\s\S]*?<select id="difficultyMode"[^>]*aria-labelledby="difficultyModeLabel"/);
});

test('image administration login inputs have explicit labels', () => {
  assert.match(imageAdmin, /<label for="email">Email<\/label>\s*<input id="email"/);
  assert.match(imageAdmin, /<label for="password">Palavra-passe<\/label>\s*<input id="password"/);
});

test('security documentation describes the restricted RPC contracts', () => {
  assert.match(securityDoc, /atina_points_ranking_match_details\(bigint\)[\s\S]*?service_role/);
  assert.match(securityDoc, /atina_image_credit\(integer\)[\s\S]*?approved[\s\S]*?published/);
});


const authMigration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261206150000_atina_harden_account_auth_and_qi_acl.sql'),
  'utf8'
);

test('valid account credentials bypass failed-attempt cooldowns without exposing lock state', () => {
  const login = authMigration.match(/CREATE OR REPLACE FUNCTION public\.atina_account_login[\s\S]*?\$function\$;/i)?.[0] || '';
  const recover = authMigration.match(/CREATE OR REPLACE FUNCTION public\.atina_account_recover[\s\S]*?\$function\$;/i)?.[0] || '';
  assert.ok(login, 'login replacement is present');
  assert.ok(recover, 'recovery replacement is present');
  assert.match(login, /IF NOT FOUND THEN[\s\S]*?PERFORM extensions\.crypt\(p_password,extensions\.gen_salt\('bf',12\)\)/i);
  const loginCredentialCheck = login.indexOf('v_account.password_hash <> extensions.crypt');
  const loginCooldownCheck = login.indexOf('coalesce(v_failure.locked_until > v_now,false)');
  const recoveryCredentialCheck = recover.indexOf('v_account.recovery_key_hash <>');
  const recoveryCooldownCheck = recover.indexOf('coalesce(v_failure.locked_until > v_now,false)');
  assert.ok(loginCredentialCheck >= 0 && loginCooldownCheck > loginCredentialCheck);
  assert.ok(recoveryCredentialCheck >= 0 && recoveryCooldownCheck > recoveryCredentialCheck);
  assert.doesNotMatch(login, /aguarda 15 minutos/i);
  assert.doesNotMatch(recover, /aguarda 15 minutos/i);
});

test('QI leaderboard permissions are explicit for client roles and service role', () => {
  assert.match(authMigration, /REVOKE ALL ON FUNCTION public\.atina_qi_leaderboard\(integer\) FROM PUBLIC,anon,authenticated/i);
  assert.match(authMigration, /GRANT EXECUTE ON FUNCTION public\.atina_qi_leaderboard\(integer\) TO anon,authenticated,service_role/i);
});
