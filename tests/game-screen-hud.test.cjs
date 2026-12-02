const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');

test('the Solo game keeps its timer inside the challenge card', () => {
  const start = html.indexOf('function screen(id){');
  const end = html.indexOf('\nfunction atinaPrepareReloadToHome()', start);
  assert.ok(start >= 0 && end > start, 'screen controller exists');
  const screen = html.slice(start, end);
  assert.match(screen, /gameCard=gameSection\.querySelector\(':scope > \.card'\)/);
  assert.match(screen, /gameCard\.insertBefore\(gameHud,gameCard\.firstChild\)/);
  assert.doesNotMatch(screen, /document\.body\.appendChild\(gameHud\)/,
    'timer must not be detached from the game card');
});

test('opening Solo explicitly restores the challenge card visibility', () => {
  const start = html.indexOf('function screen(id){');
  const end = html.indexOf('\nfunction atinaPrepareReloadToHome()', start);
  const screen = html.slice(start, end);
  assert.match(screen, /gameCard\.hidden=false/);
  assert.match(screen, /gameCard\.classList\.remove\('hidden'\)/);
  assert.match(screen, /gameCard\.style\.setProperty\('display','block','important'\)/);
  assert.match(screen, /gameCard\.style\.setProperty\('visibility','visible','important'\)/);
  assert.match(screen, /gameCard\.style\.setProperty\('opacity','1','important'\)/);
});

test('the complete game header, category and challenge level stay over the page while scrolling', () => {
  assert.match(html, /#game \.atina-game-sticky-header\{[\s\S]*?position:sticky!important/);
  assert.match(html, /stickyHeader\.appendChild\(gameHud\)/);
  assert.match(html, /stickyHeader\.appendChild\(categoryRow\)/);
  assert.match(html, /atinaGameModeLabel/);
  assert.match(html, /modeNames=\{solo:'Jogar sozinho',mix:'Modo Mix'/);
  assert.match(html, /top:env\(safe-area-inset-top,0px\)!important/);
  assert.match(html, /z-index:120!important/);
  assert.match(html, /backdrop-filter:blur\(14px\)/);
});

test('the sticky game header uses a compact single-row layout', () => {
  assert.match(html, /grid-template-columns:minmax\(0,1fr\) auto/);
  assert.match(html, /min-height:34px/);
  assert.match(html, /min-height:38px!important/);
  assert.match(html, /font-size:8px/);
  assert.match(html, /margin:0 0 7px!important/);
});

test('the score, completed challenges and streak use compact category-style pills', () => {
  assert.match(html, /atina-game-stat-pills-20261130/);
  assert.match(html, /\.atina-live-stats span\{[\s\S]*?flex-direction:row!important/);
  assert.match(html, /border-radius:999px!important/);
  assert.match(html, /\.atina-live-stats b\{[\s\S]*?display:inline!important/);
});

test('mode, category, difficulty and round stats share the same pill card', () => {
  assert.match(html, /const liveStats=gameHud\.querySelector\('\.atina-live-stats'\)/);
  assert.match(html, /topLine\.appendChild\(liveStats\)/);
  assert.match(html, /atina-game-hud-single-pill-row-20261130/);
  assert.match(html, /\.atina-game-sticky-header>\.row:has\(#category\)[\s\S]*?border-radius:16px/);
});


test('game feedback assigns distinct visual classes to pass and timeout states', () => {
  const navigation = fs.readFileSync('assets/atina-smart-navigation.js', 'utf8');
  const styles = fs.readFileSync('assets/atina-game-ui-2026.css', 'utf8');
  assert.match(navigation, /classList\.toggle\('is-timeout'/);
  assert.match(navigation, /classList\.toggle\('is-pass'/);
  assert.match(styles, /#game #feedback\.is-pass/);
  assert.match(styles, /#game #feedback\.is-timeout/);
});

test('the final game result has its own visual treatment', () => {
  // Estes estilos estão definidos no próprio index.html, não na folha externa.
  assert.match(html, /#result\s*\{/);
  assert.match(html, /#result #resultText/);
});


test('all four game feedback states share the same fixed height', () => {
  const styles = fs.readFileSync('assets/atina-game-ui-2026.css', 'utf8');
  const block = styles.slice(styles.lastIndexOf('/* ALTURA UNIFORME'));
  for (const state of ['is-correct','is-wrong','is-pass','is-timeout']) {
    assert.match(block, new RegExp('#game #feedback\\.' + state));
  }
  assert.match(block, /height:60px!important/);
  assert.match(block, /min-height:60px!important/);
  assert.match(block, /max-height:60px!important/);
});
