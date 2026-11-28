(()=>{
 'use strict';
 async function init(){
  const dashboard=document.querySelector('#home [data-home-page="dashboard"]');
  if(!dashboard||document.getElementById('atinaDailyHistory'))return;
  try{
   const response=await fetch('./assets/atina-history.json',{cache:'no-cache'});
   if(!response.ok)throw new Error('Histórico diário indisponível');
   const history=await response.json();
   const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Lisbon',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
   const date=parts.find(part=>part.type==='month').value+'-'+parts.find(part=>part.type==='day').value;
   const events=Array.isArray(history[date])?history[date]:[];
   if(!events.length)return;
   const card=document.createElement('section');card.id='atinaDailyHistory';card.className='atina-history-card';
   const heading=document.createElement('h3');heading.textContent='📜 Neste dia na História · '+new Intl.DateTimeFormat('pt-PT',{timeZone:'Europe/Lisbon',day:'numeric',month:'long'}).format(new Date());card.append(heading);
   events.slice(0,2).forEach(event=>{
    const item=document.createElement('article');item.className='atina-history-event';
    const title=document.createElement('strong');title.textContent=event.year+' · '+event.title;
    const description=document.createElement('p');description.textContent=event.description;
    const source=document.createElement('a');source.href=event.source;source.target='_blank';source.rel='noopener noreferrer';source.textContent='Consultar fonte histórica';
    item.append(title,description,source);card.append(item);
   });
   dashboard.append(card);
  }catch(error){console.warn('ATINA: não foi possível carregar a história diária.',error);}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
