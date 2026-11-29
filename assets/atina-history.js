(()=> {
 'use strict';
 const PORTUGAL_TERMS=/\\bportugal\\b|\\blisboa\\b|\\bporto\\b(?!\\s+alegre)|\\bcoimbra\\b|\\balentejo\\b|\\balgarve\\b|\\ba[cç]ores\\b|\\bmadeira\\b|aljubarrota|restaura[cç][aã]o da independ[eê]ncia|d\\.?\\s?jo[aã]o|egas moniz|magalh[aã]es|vasco da gama|afonso henriques|fernando pessoa|revolu[cç][aã]o dos cravos/i;
 const BRAZIL_TERMS=/\\bbrasil\\b|\\bbrazil\\b|\\bbrasileir[oa]s?\\b|porto alegre|flamengo|gr[eê]mio|palmeiras|libertadores|rio de janeiro|s[aã]o paulo|bras[ií]lia/i;
 function localDate(){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get=type=>parts.find(part=>part.type===type).value;
  return {month:get('month'),day:get('day'),key:get('month')+'-'+get('day'),label:new Intl.DateTimeFormat('pt-PT',{timeZone:'Europe/Lisbon',day:'numeric',month:'long'}).format(new Date())};
 }
 function prepare(events){
  return (Array.isArray(events)?events:[]).map(event=>{
   const page=(Array.isArray(event.pages)?event.pages:[]).find(p=>p&&p.content_urls?.desktop?.page)||event.pages?.[0]||{};
   const text=String(event.text||'').trim();
   const rawTitle=String(page.title||page.displaytitle||'').replace(/_/g,' ');\n   const title=rawTitle.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'\"').replace(/&#39;/g,\"'\").replace(/&lt;/g,'<').replace(/&gt;/g,'>');\n   const searchable=text+' '+title+' '+String(page.description||'');\n   return {year:event.year,title,text,portugal:PORTUGAL_TERMS.test(searchable)&&!BRAZIL_TERMS.test(searchable)};
  }).filter(item=>item.text&&Number.isInteger(Number(item.year)));
 }
 function choose(ptEvents,enEvents){
  const pt=prepare(ptEvents),en=prepare(enEvents),all=[...pt,...en];
  const portugal=all.find(item=>item.portugal)||null;
  const international=all.find(item=>!item.portugal&&item!==portugal)||null;
  return {portugal,international};
 }
 function render(card,selection,today){
  if(!selection?.portugal||!selection?.international)return false;
  card.replaceChildren();
  const heading=document.createElement('h3');heading.textContent='📜 Neste dia na História · '+today.label;card.appendChild(heading);
  [['🇵🇹 Portugal',selection.portugal],['🌍 Internacional',selection.international]].forEach(([label,event])=>{
   const article=document.createElement('article');article.className='atina-history-event';
   const category=document.createElement('strong');category.textContent=label;article.appendChild(category);
   const title=document.createElement('p');title.style.fontWeight='700';title.textContent=event.year+' · '+(event.title||event.text);article.appendChild(title);
   const description=document.createElement('p');description.textContent=event.text;article.appendChild(description);card.appendChild(article);
  });
  return true;
 }
 async function fetchFeed(language,type,today){
  const url='https://'+language+'.wikipedia.org/api/rest_v1/feed/onthisday/'+type+'/'+today.month+'/'+today.day;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
  try{
   const response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal,cache:'no-store'});
   if(!response.ok)return [];
   const data=await response.json();
   return Array.isArray(data.events)?data.events:[];
  }catch(_){return [];}finally{clearTimeout(timeout);}
 }
 async function fetchLanguage(language,today){
  const primary=await fetchFeed(language,'events',today);
  if(primary.length)return primary;
  return fetchFeed(language,'all',today);
 }
 async function init(){
  const card=document.getElementById('atinaDailyHistory');
  if(!card||card.dataset.loaded==='true')return;
  card.dataset.loaded='true';
  const today=localDate(),cacheKey='atina-daily-history-v6:'+today.key;
  const heading=()=>{const h=document.createElement('h3');h.textContent='📜 Neste dia na História · '+today.label;return h;};
  try{
   const cached=JSON.parse(localStorage.getItem(cacheKey)||'null');
   if(cached?.selection&&Date.now()-cached.savedAt<6*60*60*1000&&render(card,cached.selection,today))return;
  }catch(_){}
  card.replaceChildren(heading());
  const loading=document.createElement('p');loading.textContent='A pesquisar acontecimentos históricos…';card.appendChild(loading);
  const [ptEvents,enEvents]=await Promise.all([fetchLanguage('pt',today),fetchLanguage('en',today)]);
  const selection=choose(ptEvents,enEvents);
  if(render(card,selection,today)){
   try{localStorage.setItem(cacheKey,JSON.stringify({savedAt:Date.now(),selection}));}catch(_){}
   return;
  }
  // Último recurso: conteúdo editorial local, caso exista para esta data.
  try{
   const response=await fetch('./assets/atina-history.json',{cache:'no-cache'});
   if(response.ok){
    const history=await response.json(),events=history[today.key];
    if(Array.isArray(events)&&events.length>=2){
     const local={portugal:{year:events[0].year,title:events[0].title,text:events[0].description},international:{year:events[1].year,title:events[1].title,text:events[1].description}};
     if(render(card,local,today))return;
    }
   }
  }catch(_){}
  card.replaceChildren(heading());
  const empty=document.createElement('p');empty.textContent='Não foi possível obter acontecimentos históricos neste momento. Vamos tentar novamente quando regressares à página.';card.appendChild(empty);
 }
 function start(){init();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
