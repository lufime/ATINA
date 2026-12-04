/* ATINA — Navegação Inteligente da partida
 * Mantém a pista ativa por baixo do relógio e orienta a página entre
 * resultado, solução e continuação, preservando o controlo manual.
 */
(function(){
 'use strict';
 if(window.__atinaSmartGameNavigationV1)return;
 window.__atinaSmartGameNavigationV1=true;

 const game=document.getElementById('game');
 if(!game)return;
 const $=id=>document.getElementById(id);
 const reduceMotion=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const shown=el=>!!el&&!el.hidden&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden';

 function ensureCarousel(){
  const stack=game.querySelector('.atina-timer-stack');
  if(!stack)return null;
  // Este é o painel real no HTML: relógio, estatísticas e carrossel de pistas.
  // A classe é aplicada aqui para que a medição acompanhe o elemento existente.
  stack.classList.add('atina-game-sticky-header');
  const clock=stack.querySelector('.atina-clock-face');
  const panels=Array.from(game.querySelectorAll('#atinaClueCarousel'));
  let panel=panels.find(node=>stack.contains(node))||panels[0]||null;
  panels.forEach(node=>{if(node!==panel)node.remove();});
  if(!panel)return null;
  if(clock&&panel.parentElement!==stack)clock.insertAdjacentElement('afterend',panel);
  else if(clock&&clock.nextElementSibling!==panel)clock.insertAdjacentElement('afterend',panel);
  panel.setAttribute('aria-label','Carrossel de pistas reveladas');
  panel.style.setProperty('flex-basis','100%');
  panel.style.setProperty('width','100%');
  panel.style.setProperty('min-width','0');
  return panel;
 }

 function updateSelectedCard(reel,index,focus,immediate=false){
  const cards=Array.from(reel.children);
  if(!cards.length)return;
  const target=Math.max(0,Math.min(cards.length-1,index));
  const card=cards[target];
  reel.dataset.selectedIndex=String(target);
  cards.forEach((item,i)=>{
   item.tabIndex=i===target?0:-1;
   if(i===target)item.setAttribute('aria-current','true');
   else item.removeAttribute('aria-current');
  });
  const left=card.getBoundingClientRect().left-reel.getBoundingClientRect().left+reel.scrollLeft;
  if(Math.abs(reel.scrollLeft-left)>2){
   if(immediate){
    const selectionToken=String(target);
    reel.dataset.smartNavigationProgrammaticIndex=selectionToken;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(reel.dataset.smartNavigationProgrammaticIndex===selectionToken)delete reel.dataset.smartNavigationProgrammaticIndex;
    }));
   }
   reel.scrollTo({left,behavior:immediate||reduceMotion()?'auto':'smooth'});
  }
  const status=reel.parentElement?.querySelector('.atina-clue-reel-status');
  if(status)status.textContent='Pista '+(target+1)+' de '+cards.length;
  const previous=reel.parentElement?.querySelector('.atina-clue-reel-arrow[aria-label="Pista anterior"]');
  const next=reel.parentElement?.querySelector('.atina-clue-reel-arrow[aria-label="Pista seguinte"]');
  if(previous)previous.disabled=target===0;
  if(next)next.disabled=target===cards.length-1;
  if(focus)card.focus({preventScroll:true});
 }

 function syncCarousel(){
  const panel=ensureCarousel();
  const reel=panel?.querySelector('.atina-clue-reel');
  if(!panel||!reel)return;
  const cards=Array.from(reel.children);
  const previousCount=Number(panel.dataset.smartNavigationCount||0);
  const count=cards.length;
  if(count>0){
   cards.forEach((card,index)=>{
    card.tabIndex=-1;
    card.setAttribute('role','group');
    card.setAttribute('aria-label','Pista '+(index+1)+' de '+count);
   });
   const newClue=count>previousCount;
   const selected=newClue?count-1:Math.max(0,Math.min(count-1,Number(reel.dataset.selectedIndex)||0));
   if(newClue){
    reel.dataset.forceSelectedIndex=String(selected);
    panel._atinaSyncReelNav?.();
    // A nova pista deve ficar selecionada e visível imediatamente, sem depender
    // do fim de uma animação de scroll nem da medição intermédia do browser.
    updateSelectedCard(reel,selected,false,true);
   }else{
    updateSelectedCard(reel,selected,false);
   }
  }
  if(count===0){
   // Um novo desafio começa sempre com o carrossel no início, sem índices
   // nem deslocamentos herdados do desafio anterior.
   reel.scrollLeft=0;
   reel.dataset.selectedIndex='0';
   delete reel.dataset.forceSelectedIndex;
   delete reel.dataset.smartNavigationProgrammaticIndex;
  }
  panel.dataset.smartNavigationCount=String(count);
  panel.hidden=count===0;
  panel.style.display=count?'block':'none';
 }

 // Mede o painel completo (relógio, pistas e identificação) para descontar
 // a sua altura da área útil de leitura e do alinhamento dos controlos.
 const stickyHeader=()=>game.querySelector('.atina-timer-stack');
 const readingAreaTop=()=>{
  const header=stickyHeader();
  if(shown(header))return Math.max(0,header.getBoundingClientRect().bottom)+12;
  const cluePanel=game.querySelector('#atinaClueCarousel');
  const clueRect=cluePanel&&shown(cluePanel)?cluePanel.getBoundingClientRect():null;
  return clueRect?Math.max(0,clueRect.bottom)+12:12;
 };
 const syncStickyPanelClearance=()=>{
  const header=stickyHeader();
  const height=shown(header)?Math.ceil(header.getBoundingClientRect().height):0;
  document.documentElement.style.setProperty('--atina-game-sticky-height',height+'px');
 };
 function syncContextualControls(){
  const continueButton=$('continue');
  if(!shown(game)){
   ['nextClue','submit','pass','continue','voice','listenAnswer'].forEach(id=>$(id)?.classList.add('hidden'));
   return;
  }
  const finished=continueButton&&!continueButton.classList.contains('hidden');
  const answer=$('answer');
  const submit=$('submit');
  const next=$('nextClue');
  const pass=$('pass');
  if(next)next.classList.toggle('hidden',finished||next.disabled);
  if(pass)pass.classList.toggle('hidden',finished);
  if(submit)submit.classList.toggle('hidden',finished||!String(answer?.value||'').trim());
  if(continueButton)continueButton.classList.toggle('hidden',!finished);
  const voice=$('voice');
  if(voice&&finished)voice.classList.add('hidden');
 }

 const responsiveStyle=document.createElement('style');
 responsiveStyle.id='atina-smart-navigation-responsive';
 responsiveStyle.textContent=[
 '#game .atina-game-sticky-header{width:100%;min-width:0;scroll-margin-top:8px}',
 'html{scroll-padding-top:calc(var(--atina-game-sticky-height,0px) + 16px)!important}',
 '#game{scroll-padding-top:calc(var(--atina-game-sticky-height,0px) + 16px)!important}',
 '#game label[for="answer"],#game #answer,#game .game-operation-controls,#game .game-operation-controls>div,#game .game-operation-controls button,#game #feedback,#game #solutionImage{scroll-margin-top:calc(var(--atina-game-sticky-height,0px) + 16px)!important}',
 '#game .atina-game-sticky-header,#game .card>.row:has(#timerDisplay),#game .card>.row:has(#clueProgress){position:relative!important;top:auto!important;z-index:1!important;isolation:auto!important}',
 '#game .atina-game-sticky-header .atina-clock-face,#game .atina-clock-face{position:relative!important;top:auto!important;z-index:1!important}',
 '#game .atina-timer-stack,#game #atinaClueCarousel{position:static!important;top:auto!important;z-index:auto!important}',
 '#game .game-operation-controls,#game .game-operation-controls>div,#game .game-operation-controls button{position:relative!important;z-index:1!important;isolation:auto!important}',
 '#game .atina-game-sticky-header{position:relative!important;top:auto!important;z-index:1!important;overflow:visible!important}',
 '#game .atina-game-sticky-header .atina-clock-face,#game .atina-clock-face{position:relative!important;top:auto!important;z-index:1!important}',
 '#game .atina-timer-stack{position:relative!important;z-index:1!important;overflow:visible!important}',
 '#game .game-operation-controls{position:relative!important;z-index:2!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;clear:both!important;overflow:visible!important;scroll-margin-top:16px}',
 '#game .game-operation-controls>div{position:relative!important;z-index:2!important;min-width:0!important}',
 '#game .game-operation-controls button{position:relative!important;z-index:2!important;visibility:visible!important}',
 '#game .atina-timer-stack{width:100%;min-width:0;flex-wrap:wrap;align-items:stretch}',
 '#game #atinaClueCarousel{box-sizing:border-box;flex:0 0 100%;width:100%;min-width:0;clear:both}',
 '#game .atina-clue-reel-nav{align-items:center;gap:8px}',
 '#game .atina-clue-visibility-toggle{flex:0 0 auto!important;width:auto!important;min-width:0!important;max-width:min(190px,42vw)!important;min-height:42px!important;padding:8px 10px!important;font-size:clamp(11px,2.8vw,14px)!important;line-height:1.2!important;white-space:nowrap!important}',
 '#game .atina-clue-reel-arrow{min-width:44px;min-height:44px;touch-action:manipulation}',
 '#game .atina-clue-reel{min-width:0;max-width:100%;touch-action:pan-x;overscroll-behavior-x:contain}',
 '#game .atina-clue-reel-card{flex:0 0 100%;width:100%;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere}',
 '#game .clue-controls,#game .answer-controls{display:flex;flex-wrap:wrap;align-items:stretch;gap:8px;min-width:0}',
 '#game .clue-controls>.btn,#game .answer-controls>.btn{flex:1 1 180px;min-width:0;min-height:44px}',
 '#game #answer{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box}',
 '@media(max-width:600px){#game .atina-game-sticky-header{padding:8px!important;gap:7px!important}#game #atinaClueCarousel{margin-top:6px!important;padding:7px!important}#game .atina-clue-reel-card{min-height:72px;padding:9px!important}#game .clue-controls>.btn,#game .answer-controls>.btn{flex:1 1 100%;width:100%}#game .game-control-row{flex-wrap:wrap;gap:7px}#game .game-control-row>.btn{flex:1 1 140px;min-width:0}}',
 '@media(orientation:landscape) and (max-height:600px){#game .atina-game-sticky-header{gap:4px!important;padding:5px!important}#game .atina-timer-stack{margin:0!important}#game #atinaClueCarousel{margin-top:3px!important;padding:5px!important}#game .atina-clue-reel-card{min-height:48px;padding:6px 8px!important}#game .atina-clue-reel-card p{font-size:13px!important;line-height:1.25!important}#game .clue-controls,#game .answer-controls{gap:5px!important;margin:4px 0!important}#game .clue-controls>.btn,#game .answer-controls>.btn{min-height:36px;padding:5px 8px}}',
 '@media(min-width:900px){#game>.card{max-width:1120px;margin-inline:auto}#game #atinaClueCarousel{max-width:100%}}'
 ].join('\n');
 document.head.appendChild(responsiveStyle);

 const stickyHeaderObserver=typeof ResizeObserver==='function'?new ResizeObserver(syncStickyPanelClearance):null;
 let observedStickyHeader=null;
 let observedHeaderContent=null;
 const bindStickyHeader=()=>{
  const header=stickyHeader();
  if(header&&header!==observedStickyHeader){
   observedStickyHeader=header;
   stickyHeaderObserver?.observe(header);
   if(observedHeaderContent)observedHeaderContent.disconnect();
   observedHeaderContent=new MutationObserver(syncStickyPanelClearance);
   // As pistas podem mudar de texto/linhas sem substituir o painel.
   // Observar o conteúdo garante nova medição mesmo em alterações internas.
   observedHeaderContent.observe(header,{childList:true,subtree:true,characterData:true,attributes:true});
  }
  syncStickyPanelClearance();
 };
 const stickyHeaderBinder=new MutationObserver(bindStickyHeader);
 const stickyHeaderHost=game.querySelector(':scope > .card')||game;
 stickyHeaderBinder.observe(stickyHeaderHost,{childList:true,subtree:true});
 bindStickyHeader();

 let challengeLayoutFrame=0;
 let resetAnswerSmartFlow=()=>{};
 const syncChallengeLayout=()=>{
  if(challengeLayoutFrame)cancelAnimationFrame(challengeLayoutFrame);
  challengeLayoutFrame=requestAnimationFrame(()=>requestAnimationFrame(()=>{
   challengeLayoutFrame=0;
   bindStickyHeader();
   syncCarousel();
   syncContextualControls();
   syncStickyPanelClearance();
  }));
 };
 // A transição de desafio limpa também o estado privado da sequência automática.
 window.atinaResetSmartNavigationForChallenge=()=>{
  resetAnswerSmartFlow();
  syncChallengeLayout();
 };

 const originalClueSync=window.atinaSyncClueVisibility;
 if(typeof originalClueSync==='function'){
  window.atinaSyncClueVisibility=function(){
   const result=originalClueSync.apply(this,arguments);
   syncCarousel();
   return result;
  };
 }
 const originalControlSync=window.atinaSyncContextualGameControls;
 if(typeof originalControlSync==='function'){
  window.atinaSyncContextualGameControls=function(){
   const result=originalControlSync.apply(this,arguments);
   syncContextualControls();
   return result;
  };
 }

 const reel=()=>game.querySelector('.atina-clue-reel');
 let clueScrollFrame=0;
 let pendingClueReel=null;
 game.addEventListener('scroll',event=>{
  const currentReel=event.target;
  if(!currentReel?.classList?.contains('atina-clue-reel'))return;
  pendingClueReel=currentReel;
  if(clueScrollFrame)return;
  clueScrollFrame=requestAnimationFrame(()=>{
   clueScrollFrame=0;
   const reel=pendingClueReel;
   pendingClueReel=null;
   if(!reel?.isConnected)return;
   const cards=Array.from(reel.children);
   if(!cards.length)return;
   const forced=Number(reel.dataset.smartNavigationProgrammaticIndex);
   let selected;
   if(Number.isInteger(forced)&&forced>=0&&forced<cards.length){
    selected=forced;
    delete reel.dataset.smartNavigationProgrammaticIndex;
   }else{
    const left=reel.getBoundingClientRect().left;
    selected=0;let best=Infinity;
    cards.forEach((card,index)=>{
     const distance=Math.abs(card.getBoundingClientRect().left-left);
     if(distance<best){best=distance;selected=index;}
    });
   }
   reel.dataset.selectedIndex=String(selected);
   cards.forEach((card,index)=>{
    if(index===selected)card.setAttribute('aria-current','true');
    else card.removeAttribute('aria-current');
   });
   const status=reel.parentElement?.querySelector('.atina-clue-reel-status');
   if(status)status.textContent='Pista '+(selected+1)+' de '+cards.length;
   const previous=reel.parentElement?.querySelector('.atina-clue-reel-arrow[aria-label="Pista anterior"]');
   const next=reel.parentElement?.querySelector('.atina-clue-reel-arrow[aria-label="Pista seguinte"]');
   if(previous)previous.disabled=selected===0;
   if(next)next.disabled=selected===cards.length-1;
  });
 },{capture:true,passive:true});
 game.addEventListener('keydown',event=>{
  const active=event.target.closest('.atina-clue-reel-card');
  if(!active||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const currentReel=active.closest('.atina-clue-reel');
  if(!currentReel)return;
  const cards=Array.from(currentReel.children);
  const current=cards.indexOf(active);
  const target=event.key==='Home'?0:event.key==='End'?cards.length-1:current+(event.key==='ArrowRight'?1:-1);
  if(target<0||target>=cards.length)return;
  event.preventDefault();
  updateSelectedCard(currentReel,target,true);
 });

 game.addEventListener('input',event=>{
  if(event.target?.id==='answer')syncContextualControls();
 });
 game.addEventListener('click',event=>{
  if(event.target.closest('#nextClue,#pass,#continue,#submit'))queueMicrotask(syncContextualControls);
 });

 // A sincronização do carrossel já é chamada diretamente quando uma pista muda.
 // Observar todo o DOM da partida provocava trabalho repetido durante atualizações
 // de feedback, imagem e controlos; aqui só precisamos de detetar a entrada/saída
 // da página de jogo para atualizar a visibilidade dos controlos.
 const observer=new MutationObserver(()=>syncContextualControls());
 observer.observe(game,{attributes:true,attributeFilter:['class']});
 const clueSource=$('clues');
 if(clueSource){
  const clueObserver=new MutationObserver(()=>syncCarousel());
  clueObserver.observe(clueSource,{childList:true,subtree:true,characterData:true});
 }

 // Executa após o carregamento e em cada apresentação/retoma da partida.
 syncCarousel();
 syncContextualControls();
 window.addEventListener('pageshow',()=>{bindStickyHeader();syncCarousel();syncContextualControls();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){bindStickyHeader();syncCarousel();syncContextualControls();}});
 window.addEventListener('resize',()=>{bindStickyHeader();const current=reel();if(current){const index=Math.max(0,Number(current.dataset.selectedIndex)||0);updateSelectedCard(current,index,false);}},{passive:true});

/* Sequência automática após a validação: só desloca a página quando a
   etapa seguinte ainda não está visível. Qualquer interação manual interrompe-a. */
(function(){
 'use strict';
 const game=document.getElementById('game');
 if(!game||window.__atinaAnswerSmartFlowV2)return;
 window.__atinaAnswerSmartFlowV2=true;
 const byId=id=>document.getElementById(id);
 const feedback=byId('feedback'),solution=byId('solutionImage'),continueButton=byId('continue');
 if(!feedback||!solution||!continueButton)return;
 let active=false,sequence=0,lastResultKey='',timers=[],scrollFrame=0;
 const visible=el=>{
  if(!el||!el.isConnected)return false;
  for(let node=el;node&&node!==document;node=node.parentElement){
   if(node.hidden||node.classList?.contains('hidden'))return false;
   const style=getComputedStyle(node);
   if(style.display==='none'||style.visibility==='hidden')return false;
  }
  return true;
 };
 const wait=(fn,ms)=>{const id=setTimeout(fn,ms);timers.push(id);};
 const clearTimers=()=>{timers.forEach(clearTimeout);timers=[];if(scrollFrame){cancelAnimationFrame(scrollFrame);scrollFrame=0;}};
 const handlePointer=()=>cancel();
 const handleTouch=()=>cancel();
 const handleWheel=()=>cancel();
 const removeCancelListeners=()=>{
  document.removeEventListener('pointerdown',handlePointer,true);
  document.removeEventListener('touchstart',handleTouch,true);
  document.removeEventListener('wheel',handleWheel,true);
  document.removeEventListener('keydown',cancel,true);
 };
 const destinationFor=el=>{
  const targetRect=el.getBoundingClientRect();
  // O painel completo (relógio, pistas e identificação) reserva a área superior.
  // Usar apenas o fundo do carrossel colocava controlos por baixo do cabeçalho.
  const visibleTop=readingAreaTop();
  syncStickyPanelClearance();
  return Math.max(0,window.scrollY+targetRect.top-visibleTop);
 };
 const isInReadingArea=el=>{
  if(!visible(el))return false;
  const rect=el.getBoundingClientRect();
  const visibleTop=readingAreaTop();
  // Basta que o início da etapa esteja visível abaixo do painel completo; não voltar
  // a alinhar o mesmo elemento em cada atualização do DOM.
  return rect.top>=visibleTop&&rect.top<=window.innerHeight-48;
 };
 const scrollTo=el=>{
  if(!visible(el))return false;
  if(isInReadingArea(el))return true;
  const destination=destinationFor(el);
  window.scrollTo({
   top:destination,
   behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'
  });
  return true;
 };
 const scrollSlowlyTo=(el,current,done)=>{
  if(!visible(el)){done();return;}
  if(isInReadingArea(el)){done();return;}
  if(reduceMotion()){scrollTo(el);done();return;}
  const start=window.scrollY,target=destinationFor(el),distance=target-start,duration=460,started=performance.now();
  const frame=now=>{
   if(!active||current!==sequence){scrollFrame=0;return;}
   const progress=Math.min(1,(now-started)/duration);
   const eased=1-Math.pow(1-progress,3);
   window.scrollTo(0,start+distance*eased);
   if(progress<1)scrollFrame=requestAnimationFrame(frame);
   else{scrollFrame=0;done();}
  };
  scrollFrame=requestAnimationFrame(frame);
 };
 function finish(){
  active=false;clearTimers();removeCancelListeners();
 }
 function cancel(){
  if(!active)return;
  sequence++;
  finish();
 }
 resetAnswerSmartFlow=()=>{
  if(active)cancel();
  else{sequence++;clearTimers();removeCancelListeners();}
  lastResultKey='';
 };
 function waitUntilVisible(el,fn,remaining){
  if(!active)return;
  if(visible(el)){fn();return;}
  if(remaining<=0){finish();return;}
  wait(()=>waitUntilVisible(el,fn,remaining-200),200);
 }
 function start(){
  if(active||!visible(game))return;
  const feedbackText=String(feedback.textContent||'').toLocaleLowerCase('pt-PT');
  const normalizedFeedback=feedbackText.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const timedOut=/tempo esgotado|tempo terminou|tempo expirou|tempo acabou/.test(normalizedFeedback);
  const passed=feedback.classList.contains('is-pass')||/\bpass(?:o|ou|aste|ar)?\b|\bdesistiu\b|\bsaltou\b|\bnao respondeu\b/.test(normalizedFeedback);
  const resultClass=timedOut?'fim-tempo':passed?'passo':feedback.classList.contains('is-correct')?'certa':feedback.classList.contains('is-wrong')?'errada':'';
  if(!resultClass)return;
  const resultKey=[resultClass,feedback.textContent.trim(),solution.dataset.solutionKey||'',byId('question')?.textContent||''].join('|');
  if(resultKey===lastResultKey)return;
  lastResultKey=resultKey;
  active=true;
  const current=++sequence;
  clearTimers();
  // Qualquer interação manual interrompe imediatamente a sequência automática.
  // Pointerdown cobre rato, caneta, toque e arrasto da barra de deslocamento.
  // Touchstart é a alternativa para navegadores sem Pointer Events.
  if('PointerEvent' in window)document.addEventListener('pointerdown',handlePointer,true);
  else document.addEventListener('touchstart',handleTouch,{capture:true,passive:true});
  // A roda e o trackpad também devolvem imediatamente o controlo ao jogador.
  document.addEventListener('wheel',handleWheel,{capture:true,passive:true});
  document.addEventListener('keydown',cancel,true);
  scrollTo(feedback);
  if(resultClass==='errada'){
   wait(()=>{
    if(!active||current!==sequence)return;
    const retryTarget=game.querySelector('.game-operation-controls')||byId('answer')||byId('submit');
    if(retryTarget)scrollTo(retryTarget);
    finish();
   },2000);
   return;
  }
  wait(()=>{
   if(!active||current!==sequence)return;
   waitUntilVisible(solution,()=>{
    if(!active||current!==sequence)return;
    scrollTo(solution);
    wait(()=>{
     if(!active||current!==sequence)return;
     waitUntilVisible(continueButton,()=>{
      if(!active||current!==sequence)return;
      scrollSlowlyTo(continueButton,current,finish);
     },15000);
    },3000);
   },10000);
  },2000);
 }
 const observer=new MutationObserver(()=>{
  const normalizedFeedback=String(feedback.textContent||'').toLocaleLowerCase('pt-PT').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const timeoutState=/tempo esgotado|tempo terminou|tempo expirou|tempo acabou/.test(normalizedFeedback)||feedback.classList.contains('is-timeout');
  const passState=feedback.classList.contains('is-pass')||/\bpass(?:o|ou|aste|ar)?\b|\bdesistiu\b|\bsaltou\b|\bnao respondeu\b/.test(normalizedFeedback);
  if(!feedback.classList.contains('is-correct')&&!feedback.classList.contains('is-wrong')&&!passState&&!timeoutState){
   lastResultKey='';
   if(active)cancel();
   return;
  }
  start();
 });
 observer.observe(feedback,{attributes:true,childList:true,subtree:true,characterData:true});
 observer.observe(solution,{attributes:true,childList:true,subtree:true});
 observer.observe(continueButton,{attributes:true,childList:true,subtree:true});
 const question=byId('question');
 if(question){
  const challengeObserver=new MutationObserver(()=>{
   if(active)cancel();
   lastResultKey='';
   wait(()=>{
    if(!visible(game))return;
    const answer=byId('answer');
    const label=game.querySelector('label[for="answer"]');
    scrollTo(label||answer);
   },180);
  });
  challengeObserver.observe(question,{childList:true,subtree:true,characterData:true});
 }
 continueButton.addEventListener('click',()=>{
  setTimeout(()=>{
   if(!visible(game))return;
   const answer=byId('answer');
   if(answer&&!answer.disabled&&String(answer.value||'').trim()===''){
    const label=game.querySelector('label[for="answer"]');
    scrollTo(label||answer);
   }
  },180);
 });
})();
})();

/* Estados visuais exclusivos de PASSO e fim de tempo. */
(function(){
 'use strict';
 const feedback=document.getElementById('feedback');
 const passButton=document.getElementById('pass');
 if(!feedback)return;
 let passRequested=false;
 const classify=()=>{
  const text=String(feedback.textContent||'').toLocaleLowerCase('pt-PT');
  const timeout=/tempo esgotado|tempo terminou|tempo expirou|tempo acabou/.test(text);
  if(!text.trim()){passRequested=false;feedback.classList.remove('is-pass','is-timeout');return;}
  feedback.classList.toggle('is-timeout',timeout);
  feedback.classList.toggle('is-pass',!timeout&&passRequested);
 };
 passButton?.addEventListener('click',()=>{passRequested=true;feedback.classList.remove('is-timeout');feedback.classList.add('is-pass');},true);
 new MutationObserver(classify).observe(feedback,{subtree:true,childList:true,characterData:true});
 classify();
})();;
