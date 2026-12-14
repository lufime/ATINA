const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const history = JSON.parse(fs.readFileSync(path.join(root, 'assets/atina-history.json'), 'utf8'));
const historyClient = fs.readFileSync(path.join(root, 'assets/atina-history.js'), 'utf8');
const serverClient = fs.readFileSync(path.join(root, 'atina-server-client.js'), 'utf8');
const social = fs.readFileSync(path.join(root, 'assets/atina-social.js'), 'utf8');

test('historical entries have valid date keys and original text without source links', () => {
  assert.ok(Object.keys(history).length > 0, 'history dataset must not be empty');
  for (const [date, events] of Object.entries(history)) {
    assert.match(date, /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'invalid month-day key: ' + date);
    assert.ok(Array.isArray(events), 'events must be an array for ' + date);
    assert.ok(events.length <= 2, 'footer supports at most two entries per day');
    for (const event of events) {
      assert.ok(Number.isInteger(event.year) && event.year > 0, 'event year must be a positive integer');
      for (const field of ['title', 'description']) {
        assert.equal(typeof event[field], 'string', field + ' must be text');
        assert.ok(event[field].trim(), field + ' must not be empty');
      }
      assert.ok(!Object.hasOwn(event, 'source'), 'historical entries must not expose source links');
    }
  }
});

test('daily history renders in the footer below the ATINA logo with no external links', () => {
  for (const fragment of [
    "timeZone:'Europe/Lisbon'",
    "getElementById('atinaDailyHistory')",
    "Neste dia na História",
    "document.createElement('article')"
  ]) assert.ok(historyClient.includes(fragment), 'missing history behavior: ' + fragment);
  assert.ok(!historyClient.includes('today-in-history/'), 'history must not link to an external source');
  assert.ok(!historyClient.includes('createElement(' + "'a'" + ')'), 'history must not create links');
  assert.ok(!historyClient.includes('innerHTML='), 'historical content must be inserted as text, not HTML');
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(page.includes('id="atinaFooter"'), 'footer container must exist');
  assert.ok(page.indexOf('atina-footer-logo') < page.indexOf('id="atinaDailyHistory"'), 'history must appear below the footer logo');
});
test('community count is a keyboard-operable button that opens friends and combines friend presence', () => {
  for (const fragment of [
    "createElement('button')",
    "counter.id = 'atinaOnlinePlayerCount'",
    "counter.addEventListener('click'",
    "showHomePage('friends')"
  ]) assert.ok(serverClient.includes(fragment), 'missing community behavior: ' + fragment);
  for (const fragment of [
    "const onlineCount=$('atinaOnlinePlayerCount')",
    'dataset.friendsCount',
    'onlineCount.textContent='
  ]) assert.ok(social.includes(fragment), 'missing friends counter behavior: ' + fragment);
});

test('daily history keeps available events, combines feeds and retries hourly', () => {
  for (const fragment of [
    "HOUR=60*60*1000",
    "fetchFeed(language,'events',today),fetchFeed(language,'all',today)",
    "if(!selection||(!selection.portugal&&!selection.international))return false;",
    ".filter(([,event])=>event)",
    "const majorPT=portugal.filter(e=>e.score>=MIN_MAJOR_SCORE)",
    "const majorWorld=international.filter(e=>e.score>=MIN_MAJOR_SCORE)",
    "nextDifferent(portugal,previousPT)",
    "nextDifferent(international,previousWorld)"
  ]) assert.ok(historyClient.includes(fragment), 'missing daily history fallback: ' + fragment);
  assert.ok(!historyClient.includes('TWO_HOURS'), 'daily history must not be throttled for two hours');
});


test('daily history script cache key changes with the published fix', () => {
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(page.includes('./assets/atina-history.js?v=20261214-1'), 'history client must use a fresh cache key');
  assert.ok(!page.includes('./assets/atina-history.js?v=20261202-2'), 'stale history client cache key must not remain');
});
