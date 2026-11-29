(()=> {
 'use strict';
 const endpoint='./atina-release.json';
 const interval=30000;
 const label=document.getElementById('atinaVersionInfo');
 if(!label)return;
 let currentRelease=null;
 let pendingRelease=null;
 let reloading=false;

 async function readRelease(){
  const response=await fetch(endpoint+'?ts='+Date.now(),{cache:'no-store',headers:{'Cache-Control':'no-cache'}});
  if(!response.ok)throw new Error('Informação da versão indisponível');
  return response.json();
 }
 function render(release){
  const version=String(release.version||'—');
  const date=release.updated_at_display||release.updated_at||'Data indisponível';
  label.textContent='Versão '+version+' · Última atualização: '+date;
  const meta=document.querySelector('meta[name="atina-game-version"]');
  if(meta)meta.content=version;
 }
 function requestedRelease(href){
  const match=String(href||'').match(/[?&]atina-release=([^&#]*)/);
  if(!match)return '';
  try{return decodeURIComponent(match[1]);}catch(_){return match[1];}
 }
 function navigateToFreshHtml(identity){
  const currentHref=String(location.href||'');
  if(!currentHref){
   if(typeof location.reload==='function')location.reload();
   return;
  }
  if(requestedRelease(currentHref)===identity)return;
  const hashIndex=currentHref.indexOf('#');
  const hash=hashIndex>=0?currentHref.slice(hashIndex):'';
  let base=hashIndex>=0?currentHref.slice(0,hashIndex):currentHref;
  base=base.replace(/([?&])atina-release=[^&]*/,'$1').replace(/[?&]$/,'');
  const separator=base.includes('?')?'&':'?';
  location.href=base+separator+'atina-release='+encodeURIComponent(identity)+hash;
 }
 function isVisible(element){
  if(!element||element.hidden||(element.classList&&element.classList.contains('hidden'))||element.getAttribute('aria-hidden')==='true')return false;
  const style=window.getComputedStyle?window.getComputedStyle(element):null;
  return !style||(style.display!=='none'&&style.visibility!=='hidden');
 }
 function isGameInProgress(){
  if(document.body&&document.body.classList&&document.body.classList.contains('atina-screen-game'))return true;
  if(['#game','#result','#networkLobby'].some(selector=>isVisible(document.querySelector(selector))))return true;
  if(isVisible(document.querySelector('[aria-modal="true"], dialog[open], [role="dialog"]:not([hidden])')))return true;
  const active=document.activeElement;
  return !!(active&&active.matches&&active.matches('input,textarea,select,[contenteditable="true"]'));
 }
 function applyPendingUpdate(){
  if(!pendingRelease||reloading)return;
  if(document.visibilityState&&document.visibilityState!=='visible')return;
  if(isGameInProgress()){
   label.textContent='Nova atualização disponível. Será aplicada automaticamente quando terminares a partida.';
   return;
  }
  reloading=true;
  label.textContent='Nova atualização confirmada. A atualizar…';
  const identity=String(pendingRelease.version||pendingRelease.commit_sha||pendingRelease.updated_at||'');
  navigateToFreshHtml(identity);
 }
 async function refresh(){
  try{
   const release=await readRelease();
   const identity=String(release.version||release.commit_sha||release.updated_at||'');
   if(currentRelease===null){
    currentRelease=identity;
    const meta=document.querySelector('meta[name="atina-game-version"]');
    const htmlVersion=String(meta?.content||'').trim();
    if(htmlVersion&&release.version&&htmlVersion!==String(release.version)&&requestedRelease(location.href)!==identity){
     pendingRelease=release;
     applyPendingUpdate();
     return;
    }
    render(release);
    return;
   }
   if(identity&&identity!==currentRelease){
    pendingRelease=release;
    applyPendingUpdate();
    return;
   }
   if(pendingRelease)applyPendingUpdate();
   else render(release);
  }catch(error){
   if(!label.textContent||label.textContent.includes('A carregar'))label.textContent='Versão e data de atualização temporariamente indisponíveis.';
   console.warn('ATINA: não foi possível atualizar a informação da versão.',error);
  }
 }
 refresh();
 window.setInterval(refresh,interval);
 document.addEventListener('visibilitychange',applyPendingUpdate);
 window.addEventListener('focus',applyPendingUpdate);
 if(typeof MutationObserver==='function'&&document.body){
  const observer=new MutationObserver(applyPendingUpdate);
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['class','hidden','aria-hidden','open']});
 }
})();