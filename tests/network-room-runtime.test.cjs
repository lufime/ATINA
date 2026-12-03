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
  assert.match(roomUi, /atinaOnlyWithImages/);
  assert.match(html, /p_only_with_images:\$\('networkOnlyWithImages'\)\?\.checked===true/);
});


test('a procura rápida mantém matchmaking exclusivamente entre jogadores reais', () => {
  assert.match(html, /supabaseClient\.rpc\('atina_v2_matchmake'/);
  assert.match(html, /quickMatchPoll=setInterval\(quickMatchCheck,1800\)/);
  assert.match(html, /supabaseClient\.rpc\('atina_v2_cancel_matchmake'/);
  assert.doesNotMatch(html, /quickMatchFallbackToAutomatic|quickMatchFallbackTimer|atina_v2_create_bot_match/);
});

test('as classificações públicas usam apenas progressão e desempenho de contas reais', () => {
  const migration = fs.readFileSync(
    'supabase/migrations/20261203213514_atina_real_players_only_leaderboards.sql',
    'utf8'
  );
  for (const fn of [
    'atina_progress_leaderboard',
    'atina_points_leaderboard',
    'atina_qi_leaderboard'
  ]) assert.match(migration, new RegExp('function public\\.' + fn + '\\('));
  assert.match(migration, /from private\.atina_players/);
  assert.match(migration, /from private\.atina_v2_players/);
  assert.match(migration, /from private\.atina_performance_events/);
  assert.doesNotMatch(migration, /atina_v2_bot_competition_(?:stats|events)/i);
});
