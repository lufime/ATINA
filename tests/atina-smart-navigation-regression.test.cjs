const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'assets', 'atina-smart-navigation.js'),
  'utf8'
);

test('manual pointer interaction cancels the automatic result sequence', () => {
  assert.match(source, /const handlePointer\s*=\s*\(\)\s*=>\s*cancel\(\)/);
  assert.match(source, /addEventListener\('pointerdown',\s*handlePointer,\s*true\)/);
});

test('touch browsers without Pointer Events still cancel on first touch', () => {
  assert.match(source, /const handleTouch\s*=\s*\(\)\s*=>\s*cancel\(\)/);
  assert.match(source, /addEventListener\('touchstart',\s*handleTouch,\s*\{capture:true,passive:true\}\)/);
});

test('wheel and trackpad input cancel the automatic result sequence', () => {
  assert.match(source, /const handleWheel\s*=\s*\(\)\s*=>\s*cancel\(\)/);
  assert.match(source, /addEventListener\('wheel',\s*handleWheel,\s*\{capture:true,passive:true\}\)/);
});

test('keyboard input cancels the automatic result sequence', () => {
  assert.match(source, /addEventListener\('keydown',\s*cancel,\s*true\)/);
});

test('all cancellation listeners are removed when the sequence finishes', () => {
  for (const event of ['pointerdown', 'touchstart', 'wheel', 'keydown']) {
    assert.ok(
      source.includes("removeEventListener('" + event + "'"),
      'missing listener cleanup for ' + event
    );
  }
});

test('the previous double-touch-only cancellation logic is absent', () => {
  assert.doesNotMatch(source, /lastTouchAt|<=\s*450/);
});


test('automatic page navigation does not move when the next stage is already visible', () => {
  assert.match(source, /const isInReadingArea=el=>/);
  assert.match(source, /return rect\.top>=visibleTop&&rect\.top<=window\.innerHeight-48/);
  assert.match(source, /if\(isInReadingArea\(el\)\)return true;/);
  assert.match(source, /if\(isInReadingArea\(el\)\)\{done\(\);return;\}/);
});

test('automatic navigation documents stable scrolling instead of repeated alignment', () => {
  assert.match(source, /só desloca a página quando a/);
  assert.match(source, /etapa seguinte ainda não está visível/);
});


test('the complete clue panel height is measured and reserved in the reading area', () => {
  assert.match(source, /header\.getBoundingClientRect\(\)\.bottom\)\+12/);
  assert.match(source, /const height=shown\(header\)\?Math\.ceil\(header\.getBoundingClientRect\(\)\.height\):0/);
  assert.match(source, /setProperty\('--atina-game-sticky-height',height\+'px'\)/);
  assert.match(source, /const visibleTop=readingAreaTop\(\)/);
});

test('the measured panel clearance is refreshed after resize and panel mutations', () => {
  assert.match(source, /new ResizeObserver\(syncStickyPanelClearance\)/);
  assert.match(source, /stickyHeaderBinder\.observe\(stickyHeaderHost,\{childList:true,subtree:true\}\)/);
  assert.match(source, /observedHeaderContent\.observe\(header,\{childList:true,subtree:true,characterData:true,attributes:true\}\)/);
  assert.match(source, /scroll-padding-top:calc\(var\(--atina-game-sticky-height,0px\) \+ 16px\)/);
  assert.match(source, /#game \.game-operation-controls button/);
});

test('a new challenge clears carousel indices and horizontal scroll from the previous round', () => {
  assert.match(source, /if\(count===0\)\{[\s\S]*?reel\.scrollLeft=0/);
  assert.match(source, /delete reel\.dataset\.forceSelectedIndex/);
  assert.match(source, /delete reel\.dataset\.smartNavigationProgrammaticIndex/);
});

test('each challenge transition resets the automatic sequence and remeasures the complete panel after layout', () => {
  assert.match(source, /window\.atinaResetSmartNavigationForChallenge=\(\)=>\{/);
  assert.match(source, /resetAnswerSmartFlow=\(\)=>\{[\s\S]*?lastResultKey='';\s*\};/);
  assert.match(source, /bindStickyHeader\(\);\s*syncCarousel\(\);\s*syncContextualControls\(\);\s*syncStickyPanelClearance\(\)/);
});

test('sticky panel measurement targets the real timer stack present in the game HTML', () => {
  assert.match(source, /const stickyHeader=\(\)=>game\.querySelector\('\.atina-timer-stack'\)/);
  assert.match(source, /stack\.classList\.add\('atina-game-sticky-header'\)/);
});
