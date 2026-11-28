const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assets/atina-release-info.js', 'utf8');

function createHarness({ gameActive = false, dialogOpen = false } = {}) {
  let latestRelease = { version: 'v0.1.0', commit_sha: 'commit-a' };
  let poll;
  let mutation;
  let reloads = 0;
  const label = { textContent: '' };
  const meta = { content: '' };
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
  const context = {
    document,
    window,
    MutationObserver: Observer,
    fetch: async () => ({ ok: true, json: async () => latestRelease }),
    location: { reload: () => { reloads += 1; } },
    console,
    Date
  };
  vm.runInNewContext(source, context);
  return {
    label,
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
    },
    get reloads() { return reloads; }
  };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

test('adiar atualização enquanto decorre uma partida e recarregar quando termina', async () => {
  const app = createHarness({ gameActive: true });
  await tick();
  await app.update({ version: 'v0.1.1', commit_sha: 'commit-b' });
  assert.equal(app.reloads, 0);
  assert.match(app.label.textContent, /quando terminares a partida/);
  app.endGame();
  assert.equal(app.reloads, 1);
});

test('aplicar imediatamente a atualização quando não existe partida nem diálogo', async () => {
  const app = createHarness();
  await tick();
  await app.update({ version: 'v0.1.1', commit_sha: 'commit-b' });
  assert.equal(app.reloads, 1);
});

test('adiar atualização enquanto um diálogo está aberto', async () => {
  const app = createHarness({ dialogOpen: true });
  await tick();
  await app.update({ version: 'v0.1.1', commit_sha: 'commit-b' });
  assert.equal(app.reloads, 0);
  app.closeDialog();
  assert.equal(app.reloads, 1);
});
