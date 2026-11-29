const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const client = fs.readFileSync('atina-server-client.js', 'utf8');

test('Solo startup failures remain visible on the game screen', () => {
  const start = client.indexOf('async function atinaServerStart(');
  const end = client.indexOf('\nstart = function(gameMode', start);
  assert.ok(start >= 0 && end > start, 'Solo startup handler exists');
  const handler = client.slice(start, end);
  const catchStart = handler.indexOf('} catch (error) {');
  const finallyStart = handler.indexOf('} finally {', catchStart);
  assert.ok(catchStart >= 0 && finallyStart > catchStart, 'startup catch exists');
  const onError = handler.slice(catchStart, finallyStart);
  assert.match(onError, /screen\('game'\)/);
  assert.match(onError, /Não foi possível carregar o desafio\./);
  assert.match(onError, /atinaServerMessage\(error\?\.message/);
  assert.doesNotMatch(onError, /screen\('home'\)/,
    'must not hide the error by navigating away from the game screen');
  assert.match(onError, /clues\.replaceChildren\(\)/);
  assert.match(onError, /control\.disabled = true/);
});
