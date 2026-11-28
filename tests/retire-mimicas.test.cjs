const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261128150000_retire_mimicas_mode.sql'), 'utf8');
const serverClient = fs.readFileSync(path.join(root, 'atina-server-client.js'), 'utf8');
const roomRuntime = fs.readFileSync(path.join(root, 'assets/network-room-runtime.js'), 'utf8');

test('Mímicas markup, styles, local and online game runtime are removed', () => {
  for (const pattern of [
    /id=["']mimicaGame["']/i,
    /id=["'](?:mimeNext|mimeReveal|mimeCorrect|mimeSkip|mimicaBack|networkStartMimicas)["']/i,
    /#mimicaGame|#mime(?:Timer|Word|Reveal|Next|Correct|Skip|Draw)/i,
    /networkRenderMimeState|networkStartMimicas|networkMime(?:StartClock|Reveal|ResolveRound|Next)/,
    /function mime(?:Stop|StartGame|Advance|RevealClue|RaceStart)/,
    /const mimeCards\s*=/,
    /networkGameState\.mode\s*===?\s*['"]mimicas['"]/,
    /function openConfig\(m,c\)\{if\(m===['"]mime['"]\)return;/,
    /data-category=["']Mímicas["']/i
  ]) assert.doesNotMatch(html, pattern, String(pattern));
  for (const runtime of [serverClient, roomRuntime]) {
    assert.doesNotMatch(runtime, /networkStartMimicas|networkRenderMimeState|networkMimeResolveRound|mimeTimer|mode\s*===?\s*['\"]mimicas['\"]/i);
  }
});

test('server rejects new Mímicas games in legacy and V2 rooms', () => {
  assert.match(migration, /atina_disable_new_mimicas_legacy_insert/);
  assert.match(migration, /atina_disable_new_mimicas_v2_insert/);
  assert.match(migration, /feature_not_supported/);
  assert.match(migration, /OLD\.game_state->>'mode'/);
});
