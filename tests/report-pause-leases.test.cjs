const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const migration = fs.readFileSync('supabase/migrations/20261128160000_atina_report_pause_leases.sql', 'utf8');
const timerPolicyMigration = fs.readFileSync('supabase/migrations/20261128170000_atina_report_submit_timer_policy.sql', 'utf8');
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
  for (const rpc of ['atina_v2_reveal_room_clue','atina_v2_pass_room_challenge','atina_v2_submit_room_answer','atina_v2_next_room_challenge','atina_v2_submit_team_proposal','atina_v2_vote_team_proposal']) assert.ok(migration.includes(`public.${rpc}`), `server guard covers ${rpc}`);
  assert.match(migration, /A sala está pausada enquanto existe um reporte aberto/);
  assert.match(html, /p_action:'heartbeat'/);
  assert.match(html, /p_action:action/);
  assert.match(html, /PAUSA · REPORTE/);
});

test('report modal does not open until pause succeeds and keeps room lease alive', () => {
  assert.match(client, /await bridge\?\.pauseReportGame\?\.\(\)/);
  assert.match(client, /pauseHeartbeat=setInterval/);
  assert.match(client, /await bridge\?\.resumeReportGame\?\.\(pauseKind,reportSubmitted\)/);
  assert.match(client, /Não foi possível confirmar a pausa da partida/);
  assert.doesNotThrow(() => new vm.Script(client, {filename:'atina-global-error-report.js'}));
  assert.doesNotThrow(() => new vm.Script(serverClient, {filename:'atina-server-client.js'}));
  assert.doesNotThrow(() => new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)?.[1] || ''));
});

test('only a confirmed report submission restores saved time; cancellation consumes elapsed time', () => {
  assert.match(timerPolicyMigration, /p_action NOT IN \('pause','resume','discard'\)/);
  assert.match(timerPolicyMigration, /p_action='resume' THEN v\.report_remaining_ms/);
  assert.match(timerPolicyMigration, /v\.report_remaining_ms-v_elapsed_ms/);
  assert.match(timerPolicyMigration, /discarded_ms integer NOT NULL DEFAULT 0/);
  assert.match(timerPolicyMigration, /opened_at timestamptz NOT NULL/);
  assert.match(timerPolicyMigration, /p_action='discard'/);
  assert.match(timerPolicyMigration, /v_pause\.remaining_ms-v_pause\.discarded_ms/);
  assert.match(html, /const action=reportSubmitted\?'resume':'discard'/);
  assert.match(html, /atinaSoloReportResume\(false\)/);
  assert.match(html, /atinaSoloReportResume\(true\)/);
});

test('room report recovery avoids PL/pgSQL record and SQL alias name collisions', () => {
  const recoveryFix = fs.readFileSync('supabase/migrations/20261128180000_fix_report_pause_recovery_alias_ambiguity.sql', 'utf8');
  for (const source of [timerPolicyMigration, recoveryFix]) {
    assert.match(source, /CREATE OR REPLACE FUNCTION private\.atina_v2_room_report_pause_reconcile/);
    assert.match(source, /CREATE OR REPLACE FUNCTION public\.atina_v2_room_report_pause\\(/);
    assert.match(source, /v_pause private\.atina_v2_room_report_pause_state%rowtype/);
    assert.match(source, /UPDATE private\.atina_v2_room_report_pause_state AS pause_state/);
    assert.doesNotMatch(source, /UPDATE private\.atina_v2_room_report_pause_state s[\s\S]{0,500}WHERE s\.room_id/);
  }
  assert.match(recoveryFix, /pause_state\.discarded_ms\\+coalesce/);
  assert.match(recoveryFix, /v_pause\.remaining_ms-v_pause\.discarded_ms/);
  assert.match(recoveryFix, /WHERE pause_state\.room_id=p_room_id/);
});
