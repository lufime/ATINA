import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const challengeImageBank = indexHtml.match(/const games=\[[\s\S]*?\];/);
assert.ok(challengeImageBank, 'Banco de desafios deve existir no HTML.');
const gameCategories = new Set([...challengeImageBank[0].matchAll(/\[\s*\"([^\"]+)\"\s*,\s*\"[^\"]+\"\s*,/g)].map(match => match[1]));
assert.ok(gameCategories.size > 0, 'Banco local deve ter categorias reconhecíveis.');
assert.doesNotMatch(challengeImageBank[0], /https?:\/\//, 'Banco de desafios não deve conter imagens externas.');
const solutionImageCatalog = JSON.parse(await readFile(new URL('../solution-images.json', import.meta.url), 'utf8'));
assert.ok(Array.isArray(solutionImageCatalog.images), 'Catálogo de imagens deve ter uma lista válida.');
assert.ok(!solutionImageCatalog.images.some(item => String(item.image || '').includes('http://') || String(item.image || '').includes('https://')), 'Catálogo de soluções não deve conter imagens externas.');
const serverClient = await readFile(new URL('../atina-server-client.js', import.meta.url), 'utf8');
const roomRuntime = await readFile(new URL('../assets/network-room-runtime.js', import.meta.url), 'utf8');
const smartNavigation = await readFile(new URL('../assets/atina-smart-navigation.js', import.meta.url), 'utf8');
const server = createServer((request, response) => {
  const pathname = new URL(request.url || '/', 'http://127.0.0.1').pathname;
  if (pathname === '/' || pathname === '/index.html') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(indexHtml);
  } else if (pathname === '/atina-server-client.js') {
    response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
    response.end(serverClient);
  } else if (pathname === '/assets/network-room-runtime.js') {
    response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
    response.end(roomRuntime);
  } else if (pathname === '/assets/atina-smart-navigation.js') {
    response.writeHead(200, { 'content-type': 'text/javascript' });
    response.end(smartNavigation);
  } else { response.writeHead(404); response.end('Not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.addInitScript(() => {
  localStorage.setItem('atinaAccountSessionV1', 's'.repeat(64));
  localStorage.setItem('atinaLegalAcknowledgedV2', '1');
  localStorage.setItem('atinaClueSpeechConsent', 'false');
  localStorage.setItem('atinaClueSpeechEnabled', 'false');
  // Headless CI has no guaranteed system voice; disable the browser TTS API deterministically.
  try { Object.defineProperty(window, 'speechSynthesis', {value: undefined, configurable: true}); } catch {}
  try { Object.defineProperty(window, 'SpeechSynthesisUtterance', {value: undefined, configurable: true}); } catch {}
});
const pageErrors = [];
const pageDialogs = [];
page.on('pageerror', error => pageErrors.push(error.message));
page.on('dialog', async dialog => { pageDialogs.push(dialog.message()); await dialog.dismiss(); });
await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route => route.fulfill({
  status: 200,
  contentType: 'application/javascript',
  body: `
    window.__rpcCalls = [];
    let session = null;
    const state = () => ({
      session_id: session.id, mode: session.mode, position: session.position,
      queue_size: 3, status: 'playing', scores: session.scores, current_player: 1,
      answered_count: session.answered, round_locked: session.locked,
      difficulty: 'medium', last_result: session.result,
      challenge: {
        id: 1000 + session.position, category: session.category || 'Cultura geral',
        emoji: '🎯', clues: session.clues, total_clues: 5,
        answer: 'Resposta ATINA', tags: [], image_url: null
      }
    });
    const auth = {
      onAuthStateChange: () => ({data:{subscription:{unsubscribe(){}}}}),
      getSession: async () => ({data:{session:null},error:null}),
      signOut: async () => ({error:null}), signInWithPassword: async () => ({error:null}),
      signUp: async () => ({data:{session:null},error:null}),
      resetPasswordForEmail: async () => ({error:null}), updateUser: async () => ({error:null})
    };
    window.supabase = {createClient: () => ({
      auth,
      from: () => ({select(){return this;},eq(){return this;},order(){return this;},limit(){return this;},
        maybeSingle:async()=>({data:null,error:null}),insert:async()=>({data:null,error:null})}),
      rpc: async (name,args={}) => {
        window.__rpcCalls.push({name,args});
        if (name === 'atina_v2_start_local_game') {
          session = {id:'00000000-0000-4000-8000-000000000001',mode:args.p_game_mode,
            category:args.p_category || 'Cultura geral',position:1,clues:[],scores:[0,0],answered:0,locked:false,result:null};
          return {data:{token:'t'.repeat(64),state:state()},error:null};
        }
        if (name === 'atina_v2_local_reveal_clue') {
          session.clues.push('Pista de teste número '+(session.clues.length+1));
          return {data:state(),error:null};
        }
        if (name === 'atina_v2_local_submit_answer') {
          if (String(args.p_answer).trim().toLocaleLowerCase('pt-PT') === 'resposta atina') {
            session.locked=true; session.answered++; session.scores[0]+=20;
            session.result={outcome:'correct',points:20};
          } else {
            session.result={outcome:'wrong',penalty:10};
          }
          return {data:state(),error:null};
        }
        if (name === 'atina_v2_local_pass_challenge') {
          session.locked=true; session.answered++; session.result={outcome:'pass'};
          return {data:state(),error:null};
        }
        if (name === 'atina_v2_local_next_challenge') {
          session.position++; session.clues=[]; session.locked=false; session.result=null;
          return {data:state(),error:null};
        }
        if (name === 'atina_v2_available_challenge_count') return {data:args.p_difficulty === 'easy' ? 0 : 1823,error:null};
        if (name === 'atina_v2_available_challenge_count') return {data:args.p_only_with_images ? 245 : 1823,error:null};
        if (name === 'atina_account_profile') return {data:{player_id:'00000000-0000-4000-8000-000000000002',nickname:'BrowserTester',xp:0,level:1,total_challenges:0},error:null};
        if (name === 'atina_progress_claim_local') return {data:{nickname:'BrowserTester',xp:10,level:1,total_challenges:1,awarded:true,challenge_xp:10},error:null};
        if (name === 'atina_points_leaderboard') return {data:[],error:null};
        if (name === 'atina_progress_leaderboard') return {data:[],error:null};
        if (name === 'atina_image_credit') return {data:null,error:null};
        return {data:null,error:null};
      }
    })};
  `
}));
await page.route('https://commons.wikimedia.org/**', route => route.fulfill({
  status: 200, contentType: 'application/json', body: '{"query":{"pages":{}}}'
}));
await page.route('https://images.unsplash.com/**', route => route.abort());
await page.route('**/rest/v1/rpc/atina_public_challenge_selection_count', async route => {
  let args = {};
  try { args = route.request().postDataJSON() || {}; } catch {}
  const count = args.p_difficulty === 'easy' ? 0 : 1823;
  await route.fulfill({status: 200, contentType: 'application/json', body: String(count)});
});

try {
  async function confirmPregame(){
    await page.locator('#atinaPregameOverlay.open').waitFor({state:'visible',timeout:5000});
    await page.locator('#atinaOnlyWithImages').check();
    await page.waitForFunction(() => window.__rpcCalls.some(call => call.name === 'atina_v2_available_challenge_count' && call.args.p_only_with_images === true), null, {timeout:5000});
    const categoryPicker = page.locator('#atinaSoloCategoryPicker');
    if (await categoryPicker.isVisible()) {
      const options = await page.locator('#atinaSoloCategory option').evaluateAll(nodes => nodes.map(n => n.value).filter(Boolean));
      if (options.length) await page.locator('#atinaSoloCategory').selectOption(options[0]);
    }
    await page.locator('#atinaPregameStart').waitFor({state:'visible',timeout:5000});
    await page.waitForFunction(() => {
      const button=document.querySelector('#atinaPregameStart');
      return button && !button.disabled;
    }, null, {timeout:5000});
    await page.locator('#atinaPregameStart').click();
  }
    await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil:'load'});
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(() => window.__atinaSmartGameNavigationV1), true,
    'O módulo real de navegação inteligente deve ser carregado no teste de browser.');
  const catalogVisibility = await page.evaluate(() => {
    const catalogGamePanel = document.createElement('section');
    catalogGamePanel.className = 'card';
    catalogGamePanel.innerHTML = '<h3>Progresso do catálogo</h3><p>Por categoria</p><p>Por dificuldade</p>';
    document.querySelector('#game > .card').appendChild(catalogGamePanel);
    const catalogProfilePanel = document.createElement('section');
    catalogProfilePanel.className = 'card';
    catalogProfilePanel.innerHTML = '<h3>Progresso do catálogo</h3><p>Por categoria</p><p>Por dificuldade</p>';
    document.querySelector('#home [data-home-page="profile"]')?.appendChild(catalogProfilePanel);
    window.atinaHideCatalogProgressOnlyInGame();
    return {
      gameProgress: getComputedStyle(catalogGamePanel).display,
      profileProgress: getComputedStyle(catalogProfilePanel).display,
      mainGameCard: getComputedStyle(document.querySelector('#game > .card')).display
    };
  });
  assert.equal(catalogVisibility.gameProgress, 'none',
    'O progresso detalhado do catálogo não deve aparecer durante a partida.');
  assert.notEqual(catalogVisibility.profileProgress, 'none',
    'O progresso detalhado do catálogo deve continuar visível no Perfil.');
  assert.notEqual(catalogVisibility.mainGameCard, 'none',
    'O cartão principal da partida deve permanecer visível.');
  assert.equal(await page.locator('#game .atina-live-stats').evaluate(el => getComputedStyle(el).display), 'contents',
    'As etiquetas das estatísticas devem integrar a mesma linha do cartão de categoria no telemóvel.');
  assert.equal(await page.locator('#game .game-operation-controls').evaluate(el => getComputedStyle(el).display), 'grid',
    'Os controlos de resposta devem estar organizados em grelha no telemóvel.');
  const retiredRoomPanels = ['#networkGameMetadata','#networkTimeoutPanel','#teamVotePanel','#networkScoreboard'];
  for (const selector of retiredRoomPanels) {
    const panel = page.locator(selector);
    if (await panel.count()) {
      await panel.evaluate(element => element.classList.remove('hidden'));
      assert.equal(await panel.evaluate(element => getComputedStyle(element).display), 'none',
        selector+' não deve aparecer nos modos Solo/Mix.');
    }
  }
  assert.equal(await page.locator('#game').evaluate(el => el.parentElement === document.querySelector('main.wrap')), true,
    'O ecrã de jogo deve ser irmão do ecrã inicial, não seu descendente.');

  async function waitForGame(label){
    try {
      await page.locator('#game').waitFor({state:'visible',timeout:5000});
    } catch (error) {
      const state = await page.evaluate(() => {
        const game=document.getElementById('game');
        const card=game?.querySelector(':scope > .card');
        const describe=element=>{
          if(!element)return null;
          const style=getComputedStyle(element),rect=element.getBoundingClientRect();
          return {tag:element.tagName,id:element.id,className:element.className,hidden:element.hidden,
            display:style.display,visibility:style.visibility,opacity:style.opacity,
            position:style.position,width:Math.round(rect.width),height:Math.round(rect.height)};
        };
        const ancestors=[];
        for(let node=game;node&&ancestors.length<6;node=node.parentElement)ancestors.push(describe(node));
        return {bodyClass:document.body.className,game:describe(game),card:describe(card),ancestors,
          feedback:document.getElementById('feedback')?.textContent,
          question:document.getElementById('question')?.textContent,
          category:document.getElementById('category')?.textContent,
          screen:localStorage.getItem('atinaLastScreen'),
          rpcCalls:window.__rpcCalls};
      });
      throw new Error(label+' não apresentou o ecrã de jogo. Estado: '+JSON.stringify({state,pageErrors,pageDialogs,error:error.message}));
    }
  }
  // Regressão crítica: iniciar uma partida Solo a partir da seleção de categorias.
  const navigationDomSnapshot = await page.evaluate(() => {
    const game = document.getElementById('game');
    const card = game?.querySelector(':scope > .card');
    const hud = document.querySelector('body > .atina-timer-stack') || game?.querySelector('.atina-timer-stack');
    const header = card?.querySelector(':scope > .atina-game-sticky-header:not(.atina-timer-stack)');
    const describe = element => element ? {
      tag: element.tagName,
      id: element.id || null,
      className: typeof element.className === 'string' ? element.className : '',
      parentId: element.parentElement?.id || null,
      parentClass: typeof element.parentElement?.className === 'string' ? element.parentElement.className : '',
      containsHud: !!hud && element.contains(hud),
      containsHeader: !!header && element.contains(header)
    } : null;
    const ancestry = element => {
      const result = [];
      for (let node = element; node && result.length < 12; node = node.parentElement) result.push(describe(node));
      return result;
    };
    return {game:describe(game),card:describe(card),hud:describe(hud),header:describe(header),hudAncestry:ancestry(hud),headerAncestry:ancestry(header)};
  });
  process.stdout.write('DOM before repeated home navigation: '+JSON.stringify(navigationDomSnapshot)+'\\n');
  const navigationResult = await page.evaluate(() => {
    try {
      showHomePage('categories');
      showHomePage('categories');
      const game = document.getElementById('game');
      const card = game?.querySelector(':scope > .card');
      const hud = document.querySelector('body > .atina-timer-stack') || game?.querySelector('.atina-timer-stack');
      const header = card?.querySelector(':scope > .atina-game-sticky-header:not(.atina-timer-stack)');
      return {ok:true,headerIsHud:header===hud,headerContainsHud:!!header&&!!hud&&header.contains(hud),
        hudParentIsHeader:!!hud&&hud.parentElement===header,headerParentIsCard:!!header&&header.parentElement===card};
    } catch (error) {
      const game = document.getElementById('game');
      const card = game?.querySelector(':scope > .card');
      const hud = document.querySelector('body > .atina-timer-stack') || game?.querySelector('.atina-timer-stack');
      const header = card?.querySelector(':scope > .atina-game-sticky-header:not(.atina-timer-stack)');
      const ancestry = element => {
        const result = [];
        for (let node = element; node && result.length < 12; node = node.parentElement) result.push({
          tag:node.tagName,id:node.id||null,className:typeof node.className==='string'?node.className:'',
          parentId:node.parentElement?.id||null,parentClass:typeof node.parentElement?.className==='string'?node.parentElement.className:''
        });
        return result;
      };
      return {ok:false,error:error.name+': '+error.message,hudAncestry:ancestry(hud),headerAncestry:ancestry(header),
        hudContainsHeader:!!hud&&!!header&&hud.contains(header),headerContainsHud:!!hud&&!!header&&header.contains(hud)};
    }
  });
  process.stdout.write('Repeated home navigation result: '+JSON.stringify(navigationResult)+'\\n');
  assert.equal(navigationResult.ok, true, 'A navegação repetida não deve criar uma hierarquia DOM inválida: '+JSON.stringify(navigationResult));
  assert.equal(navigationResult.headerIsHud, false, 'O contentor fixo deve ser diferente do HUD.');
  assert.equal(navigationResult.headerContainsHud, true, 'O contentor fixo deve conter o HUD após navegações repetidas.');
  assert.equal(navigationResult.hudParentIsHeader, true, 'O HUD deve permanecer dentro do contentor fixo.');
  assert.equal(navigationResult.headerParentIsCard, true, 'O contentor fixo deve permanecer diretamente no cartão da partida.');
  await page.locator('#categories [data-category]').first().click();
  await confirmPregame();
  await waitForGame('Solo');
  await page.waitForFunction(() =>
    document.querySelector('#category')?.textContent.trim().length > 0 &&
    document.querySelectorAll('#clues .clue').length === 5
  , null, {timeout:5000});
  assert.equal(await page.locator('#answer').isEnabled(), true,
    'A partida Solo deve abrir com os controlos de resposta ativos.');
  assert.equal(await page.evaluate(() =>
    window.__rpcCalls.filter(call => call.name === 'atina_v2_start_local_game').length
  ), 1, 'Solo deve criar exatamente uma sessão no servidor.');
  assert.equal(await page.evaluate(() => window.__rpcCalls.find(call => call.name === 'atina_v2_start_local_game')?.args.p_only_with_images), true,
    'A partida Solo deve aplicar o filtro de desafios com imagens.');

  // Regressão: as pistas reveladas pelo servidor são percorridas num rolo horizontal.
  for(let i=1;i<=3;i++) {
    await page.locator('#nextClue').click();
    await page.waitForFunction(expected => document.querySelectorAll('#atinaClueCarousel .atina-clue-reel-card').length === expected, i, {timeout:5000});
  }
  assert.equal(await page.locator('#atinaClueCarousel .atina-clue-reel-card').count(), 3,
    'O rolo deve conter apenas as três pistas já reveladas pelo servidor.');
  await page.waitForFunction(() => document.querySelector('#atinaClueCarousel .atina-clue-reel')?.dataset.selectedIndex === '2', null, {timeout:2000});
  assert.equal(await page.locator('#atinaClueCarousel .atina-clue-reel').getAttribute('data-selected-index'), '2',
    'A navegação inteligente deve selecionar a pista mais recente depois da revelação.');
  assert.equal(await page.locator('#atinaClueCarousel .atina-clue-reel-card').nth(2).textContent(), 'PISTA 3Pista de teste número 3',
    'A última pista revelada deve ser a posição inicial do rolo.');
  assert.equal(await page.locator('#atinaClueCarousel').evaluate(el => el.closest('.atina-timer-stack')!==null), true,
    'O rolo deve ficar no painel do relógio.');
  assert.equal(await page.locator('#clues').evaluate(el => getComputedStyle(el).display), 'none',
    'A lista antiga deve permanecer oculta.');
  const reelArrows=page.locator('#atinaClueCarousel .atina-clue-reel-arrow');
  assert.equal(await reelArrows.nth(0).isEnabled(), true,
    'Deve ser possível voltar às pistas anteriores.');
  assert.equal(await reelArrows.nth(1).isEnabled(), false,
    'A última pista deve começar selecionada.');
  await reelArrows.nth(0).click();
  await page.waitForFunction(() => { const reel=document.querySelector('#atinaClueCarousel .atina-clue-reel'); return reel && Math.round(reel.scrollLeft/reel.clientWidth) === 1; }, null, {timeout:2000});
  assert.equal(await page.locator('#atinaClueCarousel .atina-clue-reel').evaluate(el => Math.round(el.scrollLeft/el.clientWidth)), 1,
    'A seta anterior deve deslocar o rolo uma pista para trás.');
  await reelArrows.nth(1).click();
  await page.waitForFunction(() => { const reel=document.querySelector('#atinaClueCarousel .atina-clue-reel'); return reel && Math.round(reel.scrollLeft/reel.clientWidth) === 2; }, null, {timeout:2000});
  assert.equal(await page.locator('#atinaClueCarousel .atina-clue-reel').evaluate(el => Math.round(el.scrollLeft/el.clientWidth)), 2,
    'A seta seguinte deve voltar à pista mais recente.');
  await page.locator('#nextClue').click();
  await page.waitForFunction(() => document.querySelectorAll('#atinaClueCarousel .atina-clue-reel-card').length === 4, null, {timeout:5000});
  assert.equal(await page.locator('#atinaClueCarousel .atina-clue-reel-card').count(), 4,
    'Uma nova pista do servidor deve ser acrescentada ao rolo.');
  assert.equal(await page.locator('#atinaClueCarousel .atina-clue-reel-card').nth(3).textContent(), 'PISTA 4Pista de teste número 4',
    'A nova pista revelada deve ficar selecionada automaticamente.');
  assert.equal(await page.locator('#clues').evaluate(el => getComputedStyle(el).display), 'none',
    'A lista vertical deve continuar oculta após nova revelação.');
  // Percurso funcional: resposta errada mantém a ronda aberta e permite nova tentativa.
  await page.locator('#answer').fill('Resposta errada');
  await page.locator('#submit').click();
  await page.waitForFunction(() => window.__rpcCalls.filter(call => call.name === 'atina_v2_local_submit_answer').length === 1, null, {timeout:5000});
  await page.waitForFunction(() => document.querySelector('#feedback')?.textContent.includes('Resposta errada'), null, {timeout:5000});
  assert.equal(await page.locator('#answer').isEnabled(), true,
    'Uma resposta incorreta não deve bloquear a ronda nem impedir nova tentativa.');
  assert.equal(await page.evaluate(() => window.__rpcCalls.find(call => call.name === 'atina_v2_local_submit_answer')?.args.p_answer), 'Resposta errada',
    'A resposta escrita deve ser enviada ao servidor de jogo.');

  // Percurso funcional: resposta correta bloqueia a ronda e apresenta a continuação.
  await page.locator('#answer').fill('Resposta ATINA');
  await page.locator('#submit').click();
  await page.waitForFunction(() => window.__rpcCalls.filter(call => call.name === 'atina_v2_local_submit_answer').length === 2, null, {timeout:5000});
  await page.waitForFunction(() => document.querySelector('#feedback')?.textContent.includes('Certo!'), null, {timeout:5000});
  assert.equal(await page.locator('#answer').isDisabled(), true,
    'Uma resposta correta deve bloquear novas respostas na mesma ronda.');
  assert.equal(await page.locator('#continue').isVisible(), true,
    'Uma resposta correta deve disponibilizar a continuação da partida.');
  assert.equal(await page.evaluate(() => window.__rpcCalls.filter(call => call.name === 'atina_v2_local_submit_answer').length), 2,
    'A resposta correta deve originar exatamente duas submissões, incluindo a tentativa incorreta anterior.');

  // Regressão crítica: Mix também tem de abrir uma partida renderizada.
  await page.evaluate(() => showHomePage('play'));
  await page.locator('#mix').click();
  await confirmPregame();
  await waitForGame('Mix');
  await page.waitForFunction(() =>
    document.querySelector('#category')?.textContent.trim().length > 0 &&
    document.querySelectorAll('#clues .clue').length === 5
  , null, {timeout:5000});
  assert.equal(await page.evaluate(() => mode), 'mix',
    'O início Mix deve preservar o modo selecionado.');
  assert.equal(await page.evaluate(() =>
    window.__rpcCalls.filter(call => call.name === 'atina_v2_start_local_game').length
  ), 2, 'Mix deve criar uma sessão própria no servidor.');
  // Percurso funcional: PASSO fecha a ronda e apresenta feedback e continuação.
  await page.locator('#pass').click();
  await page.waitForFunction(() => window.__rpcCalls.filter(call => call.name === 'atina_v2_local_pass_challenge').length === 1, null, {timeout:5000});
  await page.waitForFunction(() => document.querySelector('#feedback')?.textContent.includes('Desafio passado'), null, {timeout:5000});
  assert.equal(await page.locator('#answer').isDisabled(), true,
    'Passar um desafio deve bloquear novas respostas nessa ronda.');
  assert.equal(await page.locator('#continue').isVisible(), true,
    'Passar um desafio deve disponibilizar a continuação.');
  assert.equal(await page.evaluate(() => window.__rpcCalls.find(call => call.name === 'atina_v2_local_pass_challenge')?.args.p_session_id), '00000000-0000-4000-8000-000000000001',
    'A ação PASSO deve ser enviada para a sessão ativa do servidor.');

  // A modalidade removida não pode reaparecer nem iniciar uma partida.
  await page.evaluate(() => showHomePage('categories'));
  await page.waitForFunction(() => {
    const panel = document.querySelector('#categories');
    return panel && !panel.querySelector('[data-category="Mímicas"]');
  }, null, {timeout:5000});
  assert.equal(await page.locator('#categories [data-category="Mímicas"]').count(), 0,
    'A modalidade Mímicas não deve estar disponível no seletor.');

  // Navegação principal, definições e páginas de perfil/classificação sem erros JS.
  for (const target of ['howto','profile','ranking','settings','dashboard']) {
    await page.evaluate(name => showHomePage(name), target);
    await page.locator(`[data-home-page="${target}"]`).first().waitFor({state:'visible'});
  }

  const starts = await page.evaluate(() => window.__rpcCalls.filter(call => call.name === 'atina_v2_start_local_game').length);
  assert.equal(starts, 2, 'A navegação de páginas não deve criar partidas além dos dois arranques explícitos Solo e Mix.');
  assert.deepEqual(pageErrors, [], 'A aplicação não deve produzir erros JavaScript durante os fluxos principais.');
  process.stdout.write(`Game browser smoke test passed: catálogo de modalidades, navegação principal e ausência de arranques involuntários.\\n`);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
