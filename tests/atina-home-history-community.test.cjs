const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const history = JSON.parse(fs.readFileSync(path.join(root, 'assets/atina-history.json'), 'utf8'));
const historyClient = fs.readFileSync(path.join(root, 'assets/atina-history.js'), 'utf8');
const serverClient = fs.readFileSync(path.join(root, 'atina-server-client.js'), 'utf8');
const social = fs.readFileSync(path.join(root, 'assets/atina-social.js'), 'utf8');

test('historical entries have valid date keys, fields and source links', () => {
  assert.ok(Object.keys(history).length > 0, 'history dataset must not be empty');
  for (const [date, events] of Object.entries(history)) {
    assert.match(date, /^(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$/, 'invalid month-day key: ' + date);
    assert.ok(Array.isArray(events), 'events must be an array for ' + date);
    assert.ok(events.length <= 2, 'dashboard supports at most two entries per day');
    for (const event of events) {
      assert.ok(Number.isInteger(event.year) && event.year > 0, 'event year must be a positive integer');
      for (const field of ['title', 'description', 'source']) {
        assert.equal(typeof event[field], 'string', field + ' must be text');
        assert.ok(event[field].trim(), field + ' must not be empty');
      }
      assert.ok(event.source.startsWith('https://'), 'source must use HTTPS');
    }
  }
});

test('daily history provides a date-specific Library of Congress link when no local entry exists', () => {
  for (const fragment of [
    "const MONTHS=['january'",
    "timeZone:'Europe/Lisbon'",
    "today-in-history/",
    'Explorar esta data na Biblioteca do Congresso',
    "rel='noopener noreferrer'"
  ]) assert.ok(historyClient.includes(fragment), 'missing history behavior: ' + fragment);
  assert.ok(!historyClient.includes('innerHTML='), 'historical content must be inserted as text, not HTML');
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
