(()=> {
 'use strict';
 const PORTUGAL_TERMS=/\bportugal\b|\blisboa\b|\bporto\b(?!\s+alegre)|\bcoimbra\b|\balentejo\b|\balgarve\b|\ba[cç]ores\b|\bmadeira\b|aljubarrota|restaura[cç][aã]o da independ[eê]ncia|d\.?\s?jo[aã]o|egas moniz|magalh[aã]es|vasco da gama|afonso henriques|fernando pessoa|revolu[cç][aã]o dos cravos/i;
 const BRAZIL_TERMS=/\bbrasil\b|\bbrazil\b|\bbrasileir[oa]s?\b|porto alegre|flamengo|gr[eê]mio|palmeiras|libertadores|rio de janeiro|s[aã]o paulo|bras[ií]lia/i;
 const SPORTS_TERMS=/\b(futebol|football|soccer|club(e)?|clube|equipa|team|campeonato|championship|league|liga|taça|cup|libertadores|champions league|mundial de clubes|world cup|olimp[ií]ad(as|os)|olympic(s)?|corrida|race|grand prix|formula 1|f[oó]rmula 1|tenis|t[eê]nis|basquetebol|basketball|andebol|handball|rugby|cricket|baseball|h[oó]quei|hockey|golfe|golf|boxe|boxing|atleta|athlete|jogador|player|treinador|coach|golo|goal|partida|match|torneio|tournament|campe[aã]o|champion|vice-campe[aã]o)\b/i;
 const STORAGE_KEY='atina-history-last-good-v1',HOUR=60*60*1000;
 const localDate=()=>{
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get=t=>parts.find(p=>p.type===t).value;
  return {month:get('month'),day:get('day'),key:get('month')+'-'+get('day'),label:new Intl.DateTimeFormat('pt-PT',{timeZone:'Europe/Lisbon',day:'numeric',month:'long'}).format(new Date())};
 };
 const prepare=events=>(Array.isArray(events)?events:[]).map(event=>{
  const page=(Array.isArray(event.pages)?event.pages:[]).find(p=>p&&p.content_urls&&p.content_urls.desktop&&p.content_urls.desktop.page)||((event.pages||[])[0])||{};
  const text=String(event.text||'').trim(),rawTitle=String(page.title||page.displaytitle||'').replace(/_/g,' ');
  const title=rawTitle.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  const searchable=text+' '+title+' '+String(page.description||'');
  return {year:event.year,title,text,portugal:PORTUGAL_TERMS.test(searchable)&&!BRAZIL_TERMS.test(searchable),sports:SPORTS_TERMS.test(searchable)};
 }).filter(e=>e.text&&Number.isInteger(Number(e.year))&&!e.sports);
 function render(card,selection,today){
  if(!selection||!selection.portugal||!selection.international)return false;
  card.replaceChildren();
  const h=document.createElement('h3');h.textContent='📜 Neste dia na História · '+today.label;card.appendChild(h);
  [['🇵🇹 Portugal',selection.portugal],['🌍 Internacional',selection.international]].forEach(([label,event])=>{
   const article=document.createElement('article');article.className='atina-history-event';
   const category=document.createElement('strong');category.textContent=label;article.appendChild(category);
   const title=document.createElement('p');title.style.fontWeight='700';title.textContent=event.year+' · '+(event.title||event.text);article.appendChild(title);
   const description=document.createElement('p');description.textContent=event.text;article.appendChild(description);card.appendChild(article);
  });
  return true;
 }
 async function fetchFeed(language,type,today){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),7000);
  try{
   const response=await fetch('https://'+language+'.wikipedia.org/api/rest_v1/feed/onthisday/'+type+'/'+today.month+'/'+today.day,{headers:{Accept:'application/json'},signal:controller.signal,cache:'no-store'});
   if(!response.ok)return [];
   const data=await response.json();return Array.isArray(data.events)?data.events:[];
  }catch(_){return [];}finally{clearTimeout(timeout);}
 }
 async function fetchLanguage(language,today){
  const events=await fetchFeed(language,'events',today);
  return events.length?events:fetchFeed(language,'all',today);
 }
 function readLast(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');}catch(_){return null;}}
 function writeLast(value){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(value));}catch(_){}}
 function nextDifferent(items,previous){
  return items.find(item=>!previous||item.year!==previous.year||item.title!==previous.title||item.text!==previous.text)||null;
 }
 let refreshing=false,lastRefresh=0;
 async function refresh(card,force){
  if(refreshing||(!force&&Date.now()-lastRefresh<HOUR))return;
  refreshing=true;lastRefresh=Date.now();
  const today=localDate(),last=readLast();
  try{
   const [pt,en]=await Promise.all([fetchLanguage('pt',today),fetchLanguage('en',today)]);
   const all=[...prepare(pt),...prepare(en)];
   const portugal=all.filter(e=>e.portugal),international=all.filter(e=>!e.portugal);
   const nextPT=nextDifferent(portugal,last&&last.selection&&last.selection.portugal);
   const nextWorld=nextDifferent(international,last&&last.selection&&last.selection.international);
   if(nextPT&&nextWorld){
    const selection={portugal:nextPT,international:nextWorld};
    render(card,selection,today);
    writeLast({selection,savedAt:Date.now(),date:today.key});
   }else if(last&&last.selection){
    render(card,last.selection,today);
   }else{
    card.replaceChildren();
    const h=document.createElement('h3');h.textContent='📜 Neste dia na História · '+today.label;card.appendChild(h);
    const p=document.createElement('p');p.textContent='Ainda não há novos acontecimentos disponíveis. Voltaremos a tentar dentro de uma hora.';card.appendChild(p);
   }
  }catch(_){
   if(last&&last.selection)render(card,last.selection,today);
  }finally{refreshing=false;}
 }
 function start(){
  const card=document.getElementById('atinaDailyHistory');if(!card)return;
  const last=readLast();
  if(last&&last.selection)render(card,last.selection,localDate());
  else{
   const h=document.createElement('h3');h.textContent='📜 Neste dia na História · '+localDate().label;
   const p=document.createElement('p');p.textContent='A pesquisar acontecimentos históricos…';
   card.replaceChildren(h,p);
  }
  refresh(card,true);
  setInterval(()=>refresh(card,false),60*1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(card,false);});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();