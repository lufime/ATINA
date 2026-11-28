(()=> {
 'use strict';
 async function loadUpdateNotice(){
  const notice=document.getElementById('atinaUpdateNotice');
  const message=document.getElementById('atinaUpdateNoticeMessage');
  if(!notice||!message)return;
  try{
   const response=await fetch('./atina-update-status.json?ts='+Date.now(),{cache:'no-store'});
   if(!response.ok)throw new Error('Estado do aviso indisponível');
   const status=await response.json();
   if(status.active===true){
    message.textContent=status.message||'O ATINA está a ser atualizado. Poderão ocorrer interrupções temporárias.';
    notice.classList.remove('hidden');
   }else{
    notice.classList.add('hidden');
    message.textContent='';
   }
  }catch(error){
   console.warn('ATINA: não foi possível consultar o aviso de atualização.',error);
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',loadUpdateNotice,{once:true});
 else loadUpdateNotice();
 window.setInterval(loadUpdateNotice,15000);
})();