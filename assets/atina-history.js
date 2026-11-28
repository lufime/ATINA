(()=> {
 'use strict';
 function localDate(){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get=type=>parts.find(part=>part.type===type).value;
  return {key:get('month')+'-'+get('day'),label:new Intl.DateTimeFormat('pt-PT',{timeZone:'Europe/Lisbon',day:'numeric',month:'long'}).format(new Date())};
 }
 async function init(){
  const card=document.getElementById('atinaDailyHistory');
  if(!card||card.dataset.loaded==='true')return;
  card.dataset.loaded='true';
  try{
   const response=await fetch('./assets/atina-history.json',{cache:'no-cache'});
   if(!response.ok)throw new Error('Histórico diário indisponível');
   const history=await response.json();
   const today=localDate();
   const events=Array.isArray(history[today.key])?history[today.key]:[];
   card.replaceChildren();
   const heading=document.createElement('h3');
   heading.textContent='📜 Neste dia na História · '+today.label;
   card.append(heading);
   if(!events.length){
    const empty=document.createElement('p');
    empty.textContent='Estamos a preparar mais episódios da História para esta data. Volta amanhã para descobrires um novo capítulo.';
    card.append(empty);
    return;
   }
   events.slice(0,2).forEach(event=>{
    const item=document.createElement('article');item.className='atina-history-event';
    const title=document.createElement('strong');title.textContent=event.year+' · '+event.title;
    const description=document.createElement('p');description.textContent=event.description;
    item.append(title,description);card.append(item);
   });
  }catch(error){
   // Mantém o conteúdo HTML de fallback visível se o ficheiro de dados não carregar.
   console.warn('ATINA: não foi possível atualizar a história diária; mantém-se o conteúdo de fallback.',error);
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();