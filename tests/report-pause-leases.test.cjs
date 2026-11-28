const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const migration = fs.readFileSync('supabase/migrations/20261128160000_atina_report_pause_leases.sql', 'utf8');
const client = fs.readFileSync('assets/atina-global-error-report.js', 'utf8');
const serverClient = fs.readFileSync('atina-server-client.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('local report pause is token-authenticated and preserves server deadline/pre-reveal remainder', () => {
  assert.match(migration, /atina_v2_local_report_pause\(p_session_id uuid,p_token text,p_action text\)/);
  assert.match(migration, /report_remaining_ms/);
  assert.match(migration, /report_was_prepare/);
  assert.match(migration, /challenge_started_at=CASE WHEN report_was_prepare/);
  assert.match(migration, /v_session\.report_paused_at is null/);
  assert.match(migration, /atina_v2_local_report_pause_guard/);
  assert.match(serverClient, /atinaServerState\?\.report_paused/);
  assert.match(serverClient, /challenge_started_at\) \+ 10000/);
});

test('room pause uses one lease per player and resumes only after the last lease is released', () => {
  assert.match(migration, /PRIMARY KEY\(room_id,player_id\)/);
  assert.match(migration, /expires_at timestamptz NOT NULL/);
  assert.match(migration, /p_action IN \('pause','heartbeat'\)/);
  assert.match(migration, /DELETE FROM private\.atina_v2_room_report_pause_leases WHERE room_id=p_room_id AND player_id=p\.id/);
  assert.match(migration, /IF NOT EXISTS\(SELECT 1 FROM private\.atina_v2_room_report_pause_leases WHERE room_id=p_room_id\) THEN/);
  assert.match(migration, /atina_v2_room_report_pause_reconcile/);
  assert.match(migration, /atina_v2_room_report_pause_guard/);
  assert.match(migration, /atina_v2_room_json_report_pause_guard/);
  assert.match(html, /p_action:'heartbeat'/);
  assert.match(html, /p_action:'resume'/);
  assert.match(html, /PAUSA · REPORTE/);
});

test('report modal does not open until pause succeeds and keeps room lease alive', () => {
  assert.match(client, /await bridge\?\.pauseReportGame\?\.\(\)/);
  assert.match(client, /pauseHeartbeat=setInterval/);
  assert.match(client, /await bridge\?\.resumeReportGame\?\.\(pauseKind\)/);
  assert.match(client, /Não foi possível confirmar a pausa da partida/);
  assert.doesNotThrow(() => new vm.Script(client, {filename:'atina-global-error-report.js'}));
  assert.doesNotThrow(() => new vm.Script(serverClient, {filename:'atina-server-client.js'}));
  assert.doesNotThrow(() => new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)?.[1] || ''));
});
