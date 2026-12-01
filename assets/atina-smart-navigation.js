/* ATINA — Navegação Inteligente da partida
 * Mantém a pista ativa no carrossel por baixo do relógio, sem deslocar
 * verticalmente a página nem retirar ao jogador o controlo do scroll.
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

 function updateSelectedCard(reel,index,focus){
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
   reel.scrollTo({left,behavior:reduceMotion()?'auto':'smooth'});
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
   updateSelectedCard(reel,selected,false);
  }
  panel.dataset.smartNavigationCount=String(count);
  panel.hidden=count===0;
  panel.style.display=count?'block':'none';
 }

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

 const observer=new MutationObserver(records=>{
  let refreshCarousel=false,refreshControls=false;
  for(const record of records){
   if(record.type==='childList')refreshCarousel=true;
   if(record.type==='attributes'&&record.target===game)refreshControls=true;
  }
  if(refreshCarousel)syncCarousel();
  if(refreshControls)syncContextualControls();
 });
 observer.observe(game,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});

 // Executa após o carregamento e em cada apresentação/retoma da partida.
 syncCarousel();
 syncContextualControls();
 window.addEventListener('pageshow',()=>{syncCarousel();syncContextualControls();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){syncCarousel();syncContextualControls();}});
 window.addEventListener('resize',()=>{const current=reel();if(current){const index=Math.max(0,Number(current.dataset.selectedIndex)||0);updateSelectedCard(current,index,false);}},{passive:true});
})();