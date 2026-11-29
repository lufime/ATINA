const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assets/atina-release-info.js', 'utf8');

function createHarness({ gameActive = false, dialogOpen = false, htmlVersion = 'v0.1.0', href = 'https://lufime.github.io/ATINA/' } = {}) {
  let latestRelease = { version: 'v0.1.0', commit_sha: 'commit-a' };
  let poll;
  let mutation;
  let navigations = [];
  let currentHref = href;
  const label = { textContent: '' };
  const meta = { content: htmlVersion };
  const game = {
    hidden: !gameActive,
    classList: { contains: (name) => name === 'hidden' && !gameActive },
    getAttribute: () => null
  };
  const dialog = {
    hidden: !dialogOpen,
    classList: { contains: (name) => name === 'hidden' && !dialogOpen },
    getAttribute: () => null
  };
  const body = { classList: { contains: (name) => name === 'atina-screen-game' && gameActive } };
  const document = {
    body,
    visibilityState: 'visible',
    activeElement: null,
    getElementById: (id) => id === 'atinaVersionInfo' ? label : null,
    querySelector: (selector) => {
      if (selector === 'meta[name="atina-game-version"]') return meta;
      if (selector === '#game') return game;
      if (selector === '#result' || selector === '#networkLobby') return null;
      if (selector === '[aria-modal="true"], dialog[open], [role="dialog"]:not([hidden])') return dialogOpen ? dialog : null;
      return null;
    },
    addEventListener: () => {}
  };
  class Observer {
    constructor(callback) { mutation = callback; }
    observe() {}
  }
  const window = {
    setInterval: (callback) => { poll = callback; },
    setTimeout: (callback) => callback(),
    addEventListener: () => {},
    getComputedStyle: (element) => ({ display: element.hidden ? 'none' : 'block', visibility: 'visible' })
  };
  const location = {
    get href() { return currentHref; },
    set href(value) { currentHref = value; navigations.push(value); },
    reload: () => { navigations.push('reload'); }
  };
  const context = {
    document,
    window,
    MutationObserver: Observer,
    fetch: async () => ({ ok: true, json: async () => latestRelease }),
    location,
    console,
    Date,
    decodeURIComponent,
    encodeURIComponent
  };
  vm.runInNewContext(source, context);
  return {
    label,
    meta,
    get navigations() { return navigations; },
    async update(release) {
      latestRelease = release;
      await poll();
    },
    endGame() {
      gameActive = false;
      game.hidden = true;
      mutation();
    },
    closeDialog() {
      dialogOpen = false;
      dialog.hidden = true;
      mutation();
    }
  };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

test('forçar HTML atualizado quando a versão no documento está desatualizada', async () => {
  const app = createHarness({ htmlVersion: 'v0.0.9' });
  await tick();
  assert.equal(app.navigations.length, 1);
  assert.match(app.navigations[0], /atina-release=v0\.1\.0/);
});

test('não criar ciclo de navegação se a URL já contém a versão pedida', async () => {
  const app = createHarness({ htmlVersion: 'v0.0.9', href: 'https://lufime.github.io/ATINA/?atina-release=v0.1.0' });
  await tick();
  assert.equal(app.navigations.length, 0);
  assert.match(app.label.textContent, /v0\.1\.0/);
});

test('adiar atualização enquanto decorre uma partida e navegar quando termina', async () => {
  const app = createHarness({ gameActive: true });
  await tick();
  await app.update({ version: 'v0.1.1', commit_sha: 'commit-b' });
  assert.equal(app.navigations.length, 0);
  assert.match(app.label.textContent, /quando terminares a partida/);
  app.endGame();
  assert.equal(app.navigations.length, 1);
  assert.match(app.navigations[0], /atina-release=v0\.1\.1/);
});

test('aplicar imediatamente a atualização quando não existe partida nem diálogo', async () => {
  const app = createHarness();
  await tick();
  await app.update({ version: 'v0.1.1', commit_sha: 'commit-b' });
  assert.equal(app.navigations.length, 1);
});

test('adiar atualização enquanto um diálogo está aberto', async () => {
  const app = createHarness({ dialogOpen: true });
  await tick();
  await app.update({ version: 'v0.1.1', commit_sha: 'commit-b' });
  assert.equal(app.navigations.length, 0);
  app.closeDialog();
  assert.equal(app.navigations.length, 1);
});
