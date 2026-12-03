const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const roomUi = fs.readFileSync('assets/atina-room-mode.js', 'utf8');
const roomRuntime = fs.readFileSync('assets/network-room-runtime.js', 'utf8');

test('Solo, Mix e Sala estão disponíveis como modos de jogo', () => {
  assert.match(html, /id="solo"/);
  assert.match(html, /id="mix"/);
  assert.match(roomUi, /roomButton\.id = 'networkMode'/);
  assert.match(roomUi, /lobby\.id = 'networkLobby'/);
  assert.match(roomUi, /gameScreen\.parentElement\.insertBefore\(lobby, gameScreen\)/);
});

test('Modo Sala reutiliza o ecrã de jogo e identifica a modalidade', () => {
  assert.match(html, /mode='room';\s*\n queue=st\.queue;/);
  assert.match(html, /network-room-runtime\.js/);
  assert.match(html, /atina-room-mode\.js/);
});

test('A sala sincroniza jogadores sem ações automatizadas', () => {
  assert.match(roomRuntime, /networkRefreshRoom\(\)/);
  assert.doesNotMatch(roomRuntime, /atina_v2_bot_tick|lastBotTickAt/);
});

test('A sessão da sala não é apagada imediatamente após o arranque', () => {
  assert.doesNotMatch(html, /restoreLastScreen\(\);[\s\S]{0,300}removeItem\(['"]atinaNetworkRoom['"]\)/);
});

test('Modo Sala apresenta e aplica o filtro de desafios com imagens do Solo', () => {
  assert.match(roomUi, /id="networkOnlyWithImages"/);
  assert.match(room2Source, /atinaOnlyWithImages/);
  assert.match(html, /p_only_with_images:\$\('networkOnlyWithImages'\)\?\.checked===true/);
});
