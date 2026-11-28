(()=> {
 'use strict';
 const endpoint='./atina-release.json';
 const interval=60000;
 const label=document.getElementById('atinaVersionInfo');
 if(!label)return;
 let currentRelease=null;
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
 async function refresh(initial){
  try{
   const release=await readRelease();
   render(release);
   const identity=String(release.commit_sha||release.updated_at||release.version||'');
   if(currentRelease===null){currentRelease=identity;return;}
   if(!initial&&identity&&identity!==currentRelease&&!reloading){
    reloading=true;
    label.textContent='Nova atualização disponível. A atualizar…';
    location.reload();
   }
  }catch(error){
   if(!label.textContent||label.textContent.includes('A carregar'))label.textContent='Versão e data de atualização temporariamente indisponíveis.';
   console.warn('ATINA: não foi possível atualizar a informação da versão.',error);
  }
 }
 refresh(true);
 window.setInterval(()=>refresh(false),interval);
})();
