import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const serverClient = await readFile(new URL('../atina-server-client.js', import.meta.url), 'utf8');
const server = createServer((request, response) => {
  const pathname = new URL(request.url || '/', 'http://127.0.0.1').pathname;
  if (pathname === '/' || pathname === '/index.html') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(indexHtml);
  } else if (pathname === '/atina-server-client.js') {
    response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
    response.end(serverClient);
  } else { response.writeHead(404); response.end('Not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const pageErrors = [];
const dialogMessages = [];
page.on('pageerror', error => pageErrors.push(error.message));
await page.route('https://commons.wikimedia.org/**', route => route.fulfill({status:200,contentType:'application/json',body:'{"query":{"pages":{}}}'}));
await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route => route.fulfill({
  status:200, contentType:'application/javascript',
  body:`
    window.__mockRpcCalls = [];
    let profile = {player_id:'00000000-0000-4000-8000-000000000001',nickname:'BrowserTester',xp:0,level:1,total_challenges:0,daily_count:0};
    const sessionToken = 'c'.repeat(64);
    const recoveryKey = 'd'.repeat(48);
    const auth = {
      onAuthStateChange: () => ({data:{subscription:{unsubscribe(){}}}}),
      getSession: async () => ({data:{session:null},error:null}),
      signOut: async () => ({error:null}),
      signInWithPassword: async () => ({error:null}),
      signUp: async () => ({data:{session:null},error:null}),
      resetPasswordForEmail: async () => ({error:null}),
      updateUser: async () => ({error:null})
    };
    window.supabase = {createClient: () => ({auth,
      from: () => ({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:null,error:null})}),
      rpc: async (name,args) => {
        window.__mockRpcCalls.push({name,args});
        if(name==='atina_account_register') return {data:{session_token:sessionToken,recovery_key:recoveryKey,profile},error:null};
        if(name==='atina_account_login') return {data:{ok:true,session_token:sessionToken,profile},error:null};
        if(name==='atina_account_recover') return {data:{ok:true,session_token:sessionToken,recovery_key:'e'.repeat(48),recovered:true},error:null};
        if(name==='atina_account_profile') return {data:profile,error:null};
        if(name==='atina_progress_claim_local') {
          profile={...profile,xp:10,level:1,total_challenges:1,awarded:true,challenge_xp:10,daily_bonus:0};
          return {data:profile,error:null};
        }
        if(name==='atina_progress_leaderboard') return {data:[{nickname:'BrowserTester',xp:10,level:1}],error:null};
        return {data:null,error:null};
      }
    })};
  `
}));
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil:'load'});

  await page.waitForFunction(() => document.querySelector('#networkChallengeCategory')?.options.length > 1, null, {timeout:10000});

  // Regressão multiplayer: o refresh do lobby reconstrói os filtros,
  // mas a seleção feita pelo anfitrião tem de chegar intacta ao RPC.
  const roomFilterResult = await page.evaluate(async () => {
    const category = document.querySelector('#networkChallengeCategory');
    const scope = document.querySelector('#networkGeographicScope');
    const difficulty = document.querySelector('#networkDifficultyMode');
    const duration = document.querySelector('#timerMode');
    const count = document.querySelector('#challengeCount');
    if (!category || !scope || !difficulty || !duration || !count || typeof networkStartGame !== 'function') {
      throw new Error('Controlos ou função de início multiplayer indisponíveis.');
    }
    if (![...category.options].some(option=>option.value==='Gastronomia')) category.add(new Option('Gastronomia','Gastronomia'));
    category.value='Gastronomia';
    if(category.value!=='Gastronomia') throw new Error('Não foi possível selecionar Gastronomia no lobby. Opções: '+JSON.stringify([...category.options].map(option=>option.value)));
    scope.value='Portugal';
    difficulty.value='hard';
    duration.value='60';
    count.value='10';
    window.__roomStartCalls=[];
    networkRoom={room_id:'room-filter-test',token:'r'.repeat(64)};
    networkLobbyData={is_host:true,status:'waiting',game_state:{mode:'pending'}};
    networkCall=async (name,args={})=>{
      window.__roomStartCalls.push({name,args});
      if(name==='atina_v2_start_room') return {ok:true};
      if(name==='atina_v2_start_room_challenges') return {state:{mode:'challenges',category:args.p_category}};
      throw new Error('RPC inesperado: '+name);
    };
    networkRefreshRoom=async ()=>{
      category.value='';
      scope.value='Todos';
      difficulty.value='easy';
      networkLobbyData={is_host:true,status:'playing',game_state:{mode:'pending'}};
    };
    networkReceiveState=()=>{};
    networkStartPolling=()=>{};
    networkRenderGameState=()=>{};
    ensureNetworkClock=()=>{};
    screen=()=>{};
    await networkStartGame();
    return window.__roomStartCalls;
  });
  const roomStartRpc=roomFilterResult.find(call=>call.name==='atina_v2_start_room_challenges');
  assert.ok(roomStartRpc,'O arranque multiplayer deve pedir a criação dos desafios.');
  assert.equal(roomStartRpc.args.p_category,'Gastronomia',
    'A categoria selecionada tem de sobreviver ao refresh do lobby.');
  assert.equal(roomStartRpc.args.p_geographic_scope,'Portugal',
    'O âmbito Portugal tem de sobreviver ao refresh do lobby.');
  assert.equal(roomStartRpc.args.p_difficulty,'hard',
    'A dificuldade selecionada tem de sobreviver ao refresh do lobby.');
  assert.equal(roomStartRpc.args.p_challenge_count,10,
    'A quantidade selecionada deve ser enviada ao servidor.');

  // Verificar estaticamente a ordem no handler real e, em Chromium, confirmar
  // que o clique real continua a atualizar a prontidão. A API de voz é nativa
  // do dispositivo e não é simulada neste E2E.
  const readyHandlerMatch = indexHtml.match(/\$\('networkReady'\)\.onclick\s*=\s*\(\)\s*=>\s*\{([^}]*)\}/);
  assert.ok(readyHandlerMatch, 'O handler do botão Confirmar entrada deve existir.');
  const readyHandlerBody = readyHandlerMatch[1];
  const activationCall = readyHandlerBody.indexOf('atinaEnableRoomAutomaticSpeech');
  const readyCall = readyHandlerBody.indexOf('networkSetReady');
  assert.ok(activationCall >= 0 && readyCall > activationCall,
    'O handler deve pedir a ativação da leitura antes de atualizar a prontidão.');
  await page.evaluate(() => {
    networkLobbyData = { ready: false };
    networkSetReady = ready => { window.__roomReadyValue = ready; };
  });
  await page.locator('#networkReady').evaluate(button => {
    for (let node = button; node; node = node.parentElement) {
      node.classList?.remove('hidden');
      if (node.tagName === 'DETAILS') node.open = true;
      if (node.hidden) node.hidden = false;
      if (node.style?.getPropertyValue('display') === 'none') node.style.setProperty('display', 'block', 'important');
      if (node.style?.getPropertyValue('visibility') === 'hidden') node.style.setProperty('visibility', 'visible', 'important');
    }
    button.scrollIntoView({block:'center'});
  });
  await page.locator('#networkReady').click();
  assert.equal(await page.evaluate(() => window.__roomReadyValue), true,
    'O clique real em Confirmar entrada deve marcar o jogador como pronto.');
  await page.evaluate(() => showHomePage('profile'));
  await page.locator('#atinaAccountRegister').waitFor({state:'visible'});
  // Cumprir o fluxo real de leitura e aceitação dos termos antes de testar o registo.
  await page.locator('#atinaLegalOpenLink').click();
  await page.locator('#atinaLegalText').evaluate(el => { el.scrollTop = el.scrollHeight; el.dispatchEvent(new Event('scroll')); });
  await page.waitForFunction(() => document.querySelector('#atinaLegalAcknowledge')?.disabled === false);
  await page.getByRole('button', {name:'Fechar e voltar', exact:true}).click();
  await page.locator('#atinaLegalAcknowledge').check();
  await page.locator('#atinaCloudNickname').fill('BrowserTester');
  await page.locator('#atinaAccountPassword').evaluate(el => { el.value = 'x'.repeat(73); });
  await page.locator('#atinaAccountRegister').click();
  assert.match(await page.locator('#atinaCloudStatus').textContent(), /72 bytes UTF-8/);
  assert.equal(await page.evaluate(() => window.__mockRpcCalls.filter(call=>call.name==='atina_account_register').length), 0,
    'Palavras-passe acima de 72 bytes não devem chegar ao RPC.');
  await page.locator('#atinaAccountPassword').fill('CorrectHorseBattery1!');
  page.on('dialog', dialog => { dialogMessages.push(dialog.message()); return dialog.accept(); });
  await page.locator('#atinaAccountRegister').click();
  await page.waitForFunction(() => document.querySelector('#atinaCloudStatus')?.textContent.includes('Conta criada.'), null, {timeout:10000}).catch(async () => {
    throw new Error('O registo não terminou. Estado: '+await page.locator('#atinaCloudStatus').textContent()
      +' · RPC: '+JSON.stringify(await page.evaluate(()=>window.__mockRpcCalls||[]))
      +' · erros: '+JSON.stringify(pageErrors));
  });
  assert.equal(await page.evaluate(() => localStorage.getItem('atinaAccountSessionV1')), 'c'.repeat(64));
  assert.equal(await page.locator('#atinaCloudXp').textContent(), '0 XP');

  // Account sign-in survives a fresh browser context through the server-issued session.
  await page.evaluate(() => localStorage.removeItem('atinaAccountSessionV1'));
  await page.reload({waitUntil:'load'});
  await page.evaluate(() => showHomePage('profile'));
  await page.locator('#atinaAccountLogin').waitFor({state:'visible'});
  // A confirmação dos termos é por sessão de página; repetir após reload antes do login.
  await page.locator('#atinaLegalOpenLink').click();
  await page.locator('#atinaLegalText').evaluate(el => { el.scrollTop = el.scrollHeight; el.dispatchEvent(new Event('scroll')); });
  await page.waitForFunction(() => document.querySelector('#atinaLegalAcknowledge')?.disabled === false);
  await page.getByRole('button', {name:'Fechar e voltar', exact:true}).click();
  await page.locator('#atinaLegalAcknowledge').check();
  await page.locator('#atinaCloudNickname').fill('BrowserTester');
  await page.locator('#atinaAccountPassword').fill('CorrectHorseBattery1!');
  await page.locator('#atinaAccountLogin').click();
  // O login pode navegar automaticamente para o dashboard e ocultar a mensagem de estado.
  await page.waitForFunction(() => localStorage.getItem('atinaAccountSessionV1') === 'c'.repeat(64), null, {timeout:10000}).catch(async () => {
    throw new Error('O login não guardou a sessão. Estado: '+await page.locator('#atinaCloudStatus').textContent()
      +' · RPC: '+JSON.stringify(await page.evaluate(()=>window.__mockRpcCalls||[]))
      +' · erros: '+JSON.stringify(pageErrors));
  });
  assert.equal(await page.evaluate(() => window.__mockRpcCalls.filter(call=>call.name==='atina_account_login').length), 1,
    'O login deve chamar o RPC de autenticação exatamente uma vez.');

  // Reabrir o formulário após autenticação para testar recuperação da conta.
  await page.evaluate(() => localStorage.removeItem('atinaAccountSessionV1'));
  await page.reload({waitUntil:'load'});
  await page.evaluate(() => showHomePage('profile'));
  // O formulário de recuperação está dentro de um painel details recolhido.
  await page.locator('#atinaRecoveryArea summary').click();
  await page.locator('#atinaAccountRecover').waitFor({state:'visible'});
  await page.locator('#atinaCloudNickname').fill('BrowserTester');
  // Recovery must return and display a replacement single-use key.
  await page.locator('#atinaRecoveryKey').fill('d'.repeat(48));
  await page.locator('#atinaNewAccountPassword').fill('AnotherCorrectHorse2!');
  await page.locator('#atinaAccountRecover').click();
  await page.waitForFunction(() => document.querySelector('#atinaCloudStatus')?.textContent.includes('Conta recuperada.'), null, {timeout:10000});
  assert.ok(dialogMessages.some(message => message.includes('e'.repeat(48))),
    'A nova chave de recuperação tem de ser apresentada ao utilizador.');
  const recoveryCall = await page.evaluate(() => window.__mockRpcCalls.find(call => call.name==='atina_account_recover'));
  assert.equal(recoveryCall.args.p_recovery_key,'d'.repeat(48));
  assert.equal(await page.evaluate(() => localStorage.getItem('atinaAccountSessionV1')), 'c'.repeat(64));

  await page.evaluate(() => {
    atinaServerSession={session_id:'00000000-0000-4000-8000-000000000123',token:'a'.repeat(64)};
    atinaCloudProfile={player_id:'00000000-0000-4000-8000-000000000001',nickname:'BrowserTester',xp:0,level:1,total_challenges:0};
  });
  const claimState = {mode:'solo',session_id:'00000000-0000-4000-8000-000000000123',position:1,round_locked:true,last_result:{outcome:'wrong',points:0}};
  await page.evaluate(state => atinaProgressClaim(state), claimState);
  // O painel de conta pode estar oculto após a navegação automática; confirmar o estado persistido.
  await page.waitForFunction(() => document.querySelector('#atinaCloudXp')?.textContent.trim() === '10 XP', null, {timeout:10000}).catch(async () => {
    throw new Error('O XP confirmado não foi atualizado. XP: '+await page.locator('#atinaCloudXp').textContent()
      +' · RPC: '+JSON.stringify(await page.evaluate(()=>window.__mockRpcCalls||[]))
      +' · erros: '+JSON.stringify(pageErrors));
  });
  assert.equal(await page.locator('#atinaCloudXp').textContent(), '10 XP');
  await page.evaluate(state => atinaProgressClaim(state), claimState);
  const claims = await page.evaluate(() => window.__mockRpcCalls.filter(call=>call.name==='atina_progress_claim_local'));
  assert.equal(claims.length,1,'O mesmo desafio não deve originar claims repetidos no cliente.');
  assert.deepEqual(Object.keys(claims[0].args).sort(),['p_device_token','p_position','p_session_id','p_session_token'].sort());
  assert.equal(claims[0].args.p_device_token,'c'.repeat(64));

  // A navegação secundária está recolhida por defeito no novo cabeçalho compacto.
  await page.locator('#atinaNavMore').evaluate(menu => { menu.open = true; });
  await page.locator('button.home-nav-btn[data-home-target="ranking"]').click();
  // O ranking de XP ativo é o painel do menu, não a tabela histórica vazia do dashboard.
  await page.evaluate(() => loadXpRanking());
  await page.locator('#menuXpRankingList').getByText(/BrowserTester — 10 XP · nível 1/).waitFor({state:'attached'});
  assert.match(await page.locator('#menuXpRankingList').textContent(), /BrowserTester — 10 XP · nível 1/,
    'O ranking de XP deve incluir o perfil atualizado.');
  assert.deepEqual(pageErrors,[],'A aplicação não deve produzir erros JavaScript.');
  process.stdout.write('Browser E2E passed: criar conta, iniciar sessão, sincronizar XP em resposta errada, impedir claims duplicados e apresentar ranking.\\n');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
