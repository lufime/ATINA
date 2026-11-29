const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');

test('the game exposes only Solo and Mix as playable modes', () => {
  assert.match(html, /id="solo"/);
  assert.match(html, /id="mix"/);
  for (const id of ['duel', 'party', 'networkLobby', 'quickMatchStart', 'createNetworkRoom']) {
    assert.doesNotMatch(html, new RegExp('id="' + id + '"'),
      'removed game entry point must not be present: ' + id);
  }
});

test('local progress restore accepts only Solo and Mix', () => {
  const start = html.indexOf('function restoreLocalProgress(){');
  const end = html.indexOf('\n', start);
  assert.ok(start >= 0 && end > start, 'local progress restore function exists');
  const restore = html.slice(start, end);
  assert.ok(restore.includes("!['solo','mix'].includes(p.mode)"),
    'legacy network modes must not be restored as playable sessions');
});

test('the game startup does not bind handlers to removed mode controls', () => {
  assert.doesNotMatch(html,
    /getElementById\(['"](?:duel|party|networkLobby|quickMatchStart|createNetworkRoom)['"]\)\.onclick/,
    'startup must not attach handlers to removed controls');
});
