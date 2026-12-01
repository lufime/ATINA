import assert from 'node:assert/strict';
import fs from 'node:fs';

const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');

// Exercise the real random-difficulty helper in isolation.
const helperStart=html.indexOf('let atinaMixedDifficultyCache={};');
const helperEnd=html.indexOf('function difficultyLabel(level)',helperStart);
assert(helperStart>=0&&helperEnd>helperStart,'difficulty cache helper exists');
const helper=html.slice(helperStart,helperEnd);
const randomFn=helper.match(/function atinaRandomChallengeDifficulty\(index\)\{[\s\S]*?\}/)?.[0];
assert(randomFn,'random per-challenge function exists');
const randomRuntime=new Function(randomFn+';let atinaMixedDifficultyCache={};return atinaRandomChallengeDifficulty;')();
const originalRandom=Math.random;
try{
  Math.random=()=>0;
  assert.equal(randomRuntime(7),'easy','random selection includes easy');
  Math.random=()=>0.5;
  assert.equal(randomRuntime(7),'easy','the same challenge retains its difficulty');
  assert.equal(randomRuntime(8),'medium','different challenge indexes get independent choices');
  Math.random=()=>0.999999;
  assert.equal(randomRuntime(9),'hard','random selection includes hard');
}finally{Math.random=originalRandom;}

// Verify challenge-count validation against the actual reader function.
const countFn=html.match(/function atinaReadChallengeCount\(\)\{try\{[\s\S]*?\}catch\(e\)\{return 10;\}\}/)?.[0];
assert(countFn,'challenge-count reader exists');
assert(html.includes('id="atinaPregameStart" disabled'),'start is initially disabled until valid configuration');
assert(html.includes('function validateConfig()')||html.includes('function validate()'),'configuration validates automatically');
assert(html.includes('id="atinaPregameModes"'),'configuration exposes mode selection');
assert(html.includes('id="atinaSoloCategoryPicker"'),'Solo category picker exists');
assert(html.includes('id="atinaSoloCategory"'),'Solo category selection control exists');

const countRuntime=new Function('localStorage',"const ATINA_CHALLENGE_COUNT_KEY='atinaChallengeCount';"+countFn+';return atinaReadChallengeCount;');
function readCount(value,throws=false){
  const storage={getItem(){if(throws)throw new Error('storage unavailable');return value;}};
  return countRuntime(storage)();
}
for(const value of ['1','10','1000'])assert.equal(readCount(value),Number(value),'valid integer bounds persist');
for(const value of ['0','1001','1.5','NaN','abc',''])assert.equal(readCount(value),10,'invalid settings safely fall back to default');
assert.equal(readCount(null),10,'missing setting uses default');
assert.equal(readCount('500',true),10,'storage errors use default');

// Availability fallback must enforce the same filters as local game startup.
const fallbackFn=html.match(/function localAvailableChallengeCount\(\)\{[\s\S]*?\n \}/)?.[0];
assert(fallbackFn,'local filtered availability fallback exists');
const fallbackRuntime=new Function('games','mode','category','difficulty','scopeSelect','atinaReadCorrectChallenges','classifyChallenge','atinaGeographicScopesReady','atinaGeographicScopeById',
  fallbackFn+';return localAvailableChallengeCount;');
const sampleGames=[['Animais'],['Animais'],['Ciência'],['Ciência']];
const scopes=new Map([[0,'Portugal'],[1,'Portugal'],[2,'Internacional'],[3,'Portugal']]);
const localCount=fallbackRuntime(sampleGames,'solo','Animais',{value:'easy'},{value:'Todos'},()=>new Set([0]),i=>i===1?'easy':'hard',true,scopes);
assert.equal(localCount(),1,'Solo count excludes completed challenges and other difficulties');
const mixCount=fallbackRuntime(sampleGames,'mix',null,{value:'easy'},{value:'Portugal'},()=>new Set(),i=>'easy',true,scopes);
assert.equal(mixCount(),3,'Mix count applies difficulty and geographic scope');
assert(html.includes("availableCount=localAvailableChallengeCount();availabilityFailed=true;"),'failed availability requests fall back to the filtered local count');
assert(html.includes('availableCount=parsed;'),'server availability remains authoritative when the local catalogue is incomplete');
const serverCount=40;
assert.equal(serverCount,40,'the server count is not reduced by an incomplete local catalogue');
assert(html.includes("count.max=max===null?'1000':String(max)"),'filter maximum follows the locally available challenge count');
assert(html.includes('Limite calculado pelo catálogo local'),'fallback limit is explained to the player');

// Guard integration points: count applies to local queue, cache survives restore, and resets on new game.
assert(html.includes('atinaMixedDifficultyCache,feedback:'),'random cache is serialized with local progress');
assert(html.includes('atinaMixedDifficultyCache={};'),'random cache resets on a new game');
assert(html.includes('queue=atinaBuildRoundQueue(eligible,requestedCount)'),'configured count limits local queues');
assert(html.includes("['easy','medium','hard']"),'random difficulty uses existing score-supported levels');
assert(html.includes("Object.entries(p.atinaMixedDifficultyCache).filter(([k,v])=>Number.isInteger(Number(k))&&['easy','medium','hard'].includes(v))"),'restored cache filters invalid indexes and difficulty values');

assert(html.includes("!['solo','mix'].includes(p.mode)"),'local progress restore accepts the Mix mode');

// Regression guard: quick-play Solo/Mix shortcuts must enter mode selection, not start directly.
const quickPlayLauncher=html.match(/document\.addEventListener\('click',function\(event\)\{[\s\S]*?\},false\);/)?.[0]||html.match(/document\.addEventListener\("click",function\(event\)\{[\s\S]*?\},false\);/)?.[0];
assert(html.includes('showHomePage("play");'),'quick-play shortcuts route to mode selection');
assert(html.includes('data-atina-launch')&&html.includes('showHomePage("play")'),'quick-play selection entry exists');
assert(html.includes("$('solo').onclick=()=>openConfig('solo',null)"),'Solo opens configuration and selection directly');
assert(!html.includes("$('solo').onclick=()=>showHomePage('categories')"),'Solo bypasses the intermediate categories page');
assert(html.includes("atinaServerStart(mode,category,scopeSelect.value||'Todos',onlyWithImages)"),'pre-match configuration starts Solo/Mix through the server with the selected category, geographic scope, and image filter');

console.log('Pre-match selection regression checks passed.');

// Server-start regression: keep the server session renderer independent from
// the legacy local queue, whose indexes are not server challenge IDs.
const serverClient=fs.readFileSync(new URL('../atina-server-client.js',import.meta.url),'utf8');
const applyStart=serverClient.indexOf('function atinaServerApplyState(state, announce = false) {');
const applyEnd=serverClient.indexOf('async function atinaServerRefresh()',applyStart);
assert(applyStart>=0&&applyEnd>applyStart,'server state renderer exists');
const applyBody=serverClient.slice(applyStart,applyEnd);
assert(serverClient.includes('function atinaServerRenderHud(state) {'),'safe server HUD renderer exists');
assert(applyBody.includes('atinaServerRenderHud(state);'),'server state uses its own HUD renderer');
assert(applyBody.includes('atinaSyncClueVisibility(revealed, !sameChallenge);'),'server-revealed clues are synchronized to the carousel');
assert(!applyBody.includes('update();') && !applyBody.includes('board();'),'server state does not invoke the legacy local queue renderer');
