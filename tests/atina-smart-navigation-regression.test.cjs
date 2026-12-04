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


test('the game HUD and clock are normal-flow elements, never fixed over controls', () => {
  assert.match(source, /const readingAreaTop=\(\)=>12/);
  assert.match(source, /setProperty\('--atina-game-sticky-height','0px'\)/);
  assert.match(source, /#game \.atina-game-sticky-header\{position:static!important/);
  assert.match(source, /#game \.atina-game-sticky-header \.atina-clock-face,#game \.atina-clock-face\{position:static!important/);
});

test('answer controls have no artificial offset for a fixed panel', () => {
  assert.match(source, /--atina-game-sticky-height/);
  assert.match(source, /#game \.game-operation-controls button/);
});
