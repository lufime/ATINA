const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const navigation = fs.readFileSync('assets/atina-smart-navigation.js', 'utf8');

test('the smart navigation module is loaded by the game page', () => {
  assert.match(html, /assets\/atina-smart-navigation\.js\?v=/);
  assert.match(html, /Como funciona a navegação durante a partida/);
  assert.match(html, /Após uma resposta, passagem ou fim do tempo, a página desliza automaticamente para o resultado/);
});

test('passing a challenge follows the same result, solution and continue flow as a correct answer', () => {
  assert.match(navigation, /const resultClass=timedOut\?'fim-tempo':passed\?'passo'/);
  assert.match(navigation, /if\(resultClass==='errada'\)\{/);
  assert.doesNotMatch(navigation, /if\(resultClass==='errada'\|\|resultClass==='passo'\)/);
  assert.match(navigation, /waitUntilVisible\(solution/);
  assert.match(navigation, /waitUntilVisible\(continueButton/);
  assert.match(navigation, /scrollSlowlyTo\(continueButton,current,finish\)/);
  assert.match(navigation, /duration=460/);
  assert.match(navigation, /const eased=1-Math\.pow\(1-progress,3\)/);
  assert.match(navigation, /cancelAnimationFrame\(scrollFrame\)/);
  assert.match(navigation, /const passed=feedback\.classList\.contains\('is-pass'\)\|\|/);
});
test('clue scroll work is coalesced to one animation frame', () => {
  assert.match(navigation, /let clueScrollFrame=0/);
  assert.match(navigation, /if\(clueScrollFrame\)return/);
  assert.match(navigation, /clueScrollFrame=requestAnimationFrame\(\(\)=>\{/);
  assert.match(navigation, /\{capture:true,passive:true\}/);
});

test('the active clue carousel stays directly below the game clock', () => {
  assert.match(navigation, /const stack=game\.querySelector\('\.atina-timer-stack'\)/);
  assert.match(navigation, /clock\.insertAdjacentElement\('afterend',panel\)/);
  assert.match(navigation, /panels\.forEach\(node=>\{if\(node!==panel\)node\.remove\(\);\}\)/);
  assert.match(navigation, /const newClue=count>previousCount/);
  assert.match(navigation, /updateSelectedCard\(reel,selected,false\)/);
});

test('clue carousel stays horizontal and answer flow scrolls smoothly between stages', () => {
  assert.match(navigation, /reel\.scrollTo\(\{left,behavior:/);
  assert.match(navigation, /const cluePanel=game\.querySelector\('#atinaClueCarousel'\)/);
  assert.match(navigation, /const visibleTop=clueRect\?Math\.max\(0,clueRect\.bottom\)\+12:12/);
  assert.doesNotMatch(navigation, /const clock=game\.querySelector\('\.atina-clock-face'\)/);
  assert.match(navigation, /if\(active\|\|!visible\(game\)\)return/);
  assert.match(navigation, /scrollTo\(feedback\)/);
  assert.match(navigation, /waitUntilVisible\(solution/);
  assert.match(navigation, /waitUntilVisible\(continueButton/);
  assert.doesNotMatch(navigation, /!visible\(continueButton\)\)return/);
  assert.match(navigation, /\},2000\);/);
  assert.match(navigation, /\},3000\);/);
  assert.match(navigation, /const timedOut=\/tempo esgotado\|tempo terminou\|tempo expirou\|tempo acabou\//);
  assert.match(navigation, /const timeoutState=\/tempo esgotado\|tempo terminou\|tempo expirou\|tempo acabou\//);
  assert.match(navigation, /const passed=feedback\.classList\.contains\('is-pass'\)\|\|/);
  assert.match(navigation, /const passState=feedback\.classList\.contains\('is-pass'\)\|\|/);
  assert.match(navigation, /normalizedFeedback=feedbackText\.normalize\('NFD'\)/);
  assert.match(navigation, /function handlePointer\(event\)/);
  assert.match(navigation, /event\.pointerType==='touch'/);
  assert.match(navigation, /now-lastTouchAt<=450/);
  assert.match(navigation, /document\.addEventListener\('pointerdown',handlePointer,true\)/);
  assert.match(navigation, /document\.addEventListener\('touchstart',handleTouch/);
  assert.match(navigation, /document\.addEventListener\('keydown',cancel,true\)/);
  assert.doesNotMatch(navigation, /document\.addEventListener\('click',cancel,true\)/);
  assert.match(navigation, /ArrowLeft/);
  assert.match(navigation, /ArrowRight/);
  assert.match(navigation, /Pista '\+\(selected\+1\)\+' de '\+cards\.length/);
});

test('only the controls relevant to the current game phase are visible', () => {
  assert.match(navigation, /function syncContextualControls\(\)/);
  assert.match(navigation, /next\.classList\.toggle\('hidden',finished\|\|next\.disabled\)/);
  assert.match(navigation, /pass\.classList\.toggle\('hidden',finished\)/);
  assert.match(navigation, /submit\.classList\.toggle\('hidden',finished\|\|!String\(answer\?\.value\|\|''\)\.trim\(\)\)/);
  assert.match(navigation, /continueButton\.classList\.toggle\('hidden',!finished\)/);
});

test('the observer only watches game visibility, not every DOM update during clue reveal', () => {
  assert.match(navigation, /observer\.observe\(game,\{attributes:true,attributeFilter:\['class'\]\}\)/);
  assert.match(navigation, /clueObserver\.observe\(clueSource,\{childList:true,subtree:true,characterData:true\}\)/);
  assert.doesNotMatch(navigation, /observer\.observe\(game,\{subtree:true,childList:true/);
  assert.match(navigation, /window\.atinaSyncClueVisibility=function\(\)[\s\S]*?syncCarousel\(\)/);
});

test('mobile, landscape and desktop layouts are included', () => {
  assert.match(navigation, /@media\(max-width:600px\)/);
  assert.match(navigation, /orientation:landscape/);
  assert.match(navigation, /@media\(min-width:900px\)/);
  assert.match(navigation, /min-height:44px/);
});

test('the player keeps manual page scrolling and the game copy stays within project rules', () => {
  assert.doesNotMatch(navigation, /\bbots?\b/i);
  assert.match(html, /devolve-te o controlo manual/);
});

test('timer expiry uses the same result and manual continue flow without auto-advancing', () => {
  const timerTick = html.match(/function timerTick\(\)\{([\s\S]*?)function startTimer/);
  assert.ok(timerTick, 'timerTick function should exist');
  assert.match(timerTick[1], /end\('⏰ Tempo esgotado!/);
  assert.match(timerTick[1], /Carrega em Continuar para avançar/);
  assert.doesNotMatch(timerTick[1], /autoNextTimeout\s*=\s*setTimeout/);
  assert.match(html, /Após uma resposta, passagem ou fim do tempo/);
});

test('an incorrect answer returns to the answer controls for another attempt', () => {
  assert.match(navigation, /if\(resultClass==='errada'\)\{/);
  assert.match(navigation, /const retryTarget=game\.querySelector\('\.game-operation-controls'\)\|\|byId\('answer'\)\|\|byId\('submit'\)/);
  assert.match(navigation, /if\(retryTarget\)scrollTo\(retryTarget\)/);
  assert.match(navigation, /\},2000\);\s*return;/);
});

test('a new challenge resets the interrupted smart navigation flow', () => {
  assert.match(navigation, /const question=byId\('question'\)/);
  assert.match(navigation, /const challengeObserver=new MutationObserver\(\(\)=>\{\s*if\(active\)cancel\(\);\s*lastResultKey='';\s*wait\(\(\)=>\{/);
  assert.match(navigation, /const answer=byId\('answer'\)/);
  assert.match(navigation, /scrollTo\(label\|\|answer\)/);
  assert.match(navigation, /challengeObserver\.observe\(question,\{childList:true,subtree:true,characterData:true\}\)/);
});

test('touch cancels smart navigation only after a double tap', () => {
  assert.match(navigation, /let lastTouchAt=0/);
  assert.match(navigation, /if\(now-lastTouchAt<=450\)\{lastTouchAt=0;cancel\(\);return;\}/);
  assert.match(navigation, /if\('PointerEvent' in window\)document\.addEventListener\('pointerdown',handlePointer,true\)/);
});

test('network game pass and timeout results enter the shared smart navigation flow', () => {
  assert.match(navigation, /const passed=feedback\.classList\.contains\('is-pass'\)\|\|/);
    assert.ok(navigation.includes(String.raw`\bpass(?:o|ou|aste|ar)?\b`));
  assert.match(navigation, /const passState=feedback\.classList\.contains\('is-pass'\)\|\|/);
  assert.match(navigation, /!passState&&!timeoutState/);
  assert.match(navigation, /const resultClass=timedOut\?'fim-tempo':passed\?'passo'/);
});


test('mobile game content and automatic scroll reserve space above fixed bottom controls', () => {
  assert.match(navigation, /scroll-padding-bottom:calc\\(104px \\+ env\\(safe-area-inset-bottom\\)\\)/);
  assert.match(navigation, /padding-bottom:calc\\(104px \\+ env\\(safe-area-inset-bottom\\)\\)!important/);
  assert.match(navigation, /const bottomInset=Math\\.min\\(120,Math\\.max\\(88,Math\\.round\\(window\\.innerHeight\\*\\.16\\)\\)\\)/);
  assert.match(navigation, /const visibleBottom=window\\.innerHeight-bottomInset/);
  assert.match(navigation, /targetRect\\.bottom>visibleBottom/);
});
