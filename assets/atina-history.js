(()=> {
 'use strict';
 const PORTUGAL_TERMS=/\bportugal\b|\blisboa\b|\bporto\b(?!\s+alegre)|\bcoimbra\b|\balentejo\b|\balgarve\b|\ba[cç]ores\b|\bmadeira\b|aljubarrota|restaura[cç][aã]o da independ[eê]ncia|d\.?\s?jo[aã]o|egas moniz|magalh[aã]es|vasco da gama|afonso henriques|fernando pessoa|revolu[cç][aã]o dos cravos/i;
 const BRAZIL_TERMS=/\bbrasil\b|\bbrazil\b|\bbrasileir[oa]s?\b|porto alegre|flamengo|gr[eê]mio|palmeiras|libertadores|rio de janeiro|s[aã]o paulo|bras[ií]lia/i;
 const SPORTS_TERMS=/\b(futebol|football|soccer|club(e)?|clube|equipa|team|campeonato|championship|league|liga|taça|cup|libertadores|champions league|mundial de clubes|world cup|olimp[ií]ad(as|os)|olympic(s)?|corrida|race|grand prix|formula 1|f[oó]rmula 1|tenis|t[eê]nis|basquetebol|basketball|andebol|handball|rugby|cricket|baseball|h[oó]quei|hockey|golfe|golf|boxe|boxing|atleta|athlete|jogador|player|treinador|coach|golo|goal|partida|match|torneio|tournament|campe[aã]o|champion|vice-campe[aã]o)\b/i;
 // Só aceitar acontecimentos de grande relevância histórica ou cultural.
 const MAJOR_EVENT_PATTERNS=[
  /\b(independ[eê]ncia|independence|revolu[cç][aã]o|revolution|golpe de estado|coup d.?[eé]tat|unifica[cç][aã]o|unification|queda do|fall of|fim da|end of|in[ií]cio da|outbreak of|invas[aã]o|invasion|guerra|war|batalha|battle|tratado|treaty|armist[ií]cio|armistice|constitui[cç][aã]o|constitution|proclama[cç][aã]o|proclamation|aboli[cç][aã]o|abolition|fund[aã]o|founding|fundation|cria[cç][aã]o da onu|united nations|nato|uni[aã]o europeia|european union|imp[eé]rio|empire|dinastia|dynasty|monarquia|monarchy|rep[uú]blica|republic)\b/i,
  /\b(descoberta|discovery|inven[cç][aã]o|invention|primeiro|first|primeira|first ever|lan[cç]amento|launch|publica[cç][aã]o|publication|teoria|theory|vacina|vaccine|penicilina|penicillin|transplante|transplant|explora[cç][aã]o espacial|space exploration|lua|moon landing|sat[eé]lite|satellite|internet|world wide web|computador|computer|eletricidade|electricity|relatividade|relativity|pr[eé]mio nobel|nobel prize)\b/i,
  /\b(museu|museum|patrim[oó]nio mundial|world heritage|unesco|catedral|cathedral|monumento|monument|obra-prima|masterpiece|sinfonia|symphony|[oó]pera|opera|romance|novel|publicou|published|estreia|premiere|estreou|premiered|movimento art[ií]stico|art movement|renascimento|renaissance|impressionismo|impressionism|modernismo|modernism)\b/i,
  /\b(massacre|genoc[ií]dio|holocausto|holocaust|cat[aá]strofe|disaster|terramoto|earthquake|tsunami|erup[cç][aã]o|eruption|acidente nuclear|nuclear accident|crise mundial|world crisis|pandemia|pandemic|epidemia|epidemic)\b/i
 ];
 function majorScore(event){
  const text=(event.title+' '+event.text+' '+(event.searchable||'')).toLocaleLowerCase('pt-PT');
  let score=0;
  for(let i=0;i<MAJOR_EVENT_PATTERNS.length;i++)if(MAJOR_EVENT_PATTERNS[i].test(text))score+=([4,4,2,4][i]);
  if(/\b(world war|segunda guerra mundial|primeira guerra mundial|guerra fria|cold war|revolu[cç][aã]o francesa|revolu[cç][aã]o industrial|queda do muro de berlim|berlin wall|9\/11|11 de setembro|descobrimentos portugueses|abolition of slavery|direitos humanos|human rights)\b/i.test(text))score+=5;
  if(String(event.text).length>180)score+=1;
  return score;
 }
 const MIN_MAJOR_SCORE=5;
 const STORAGE_KEY='atina-history-major-last-good-pt-v3',HOUR=60*60*1000;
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
  if(!selection||(!selection.portugal&&!selection.international))return false;
  card.replaceChildren();
  const h=document.createElement('h3');h.textContent='📜 Neste dia na História · '+today.label;card.appendChild(h);
  [['🇵🇹 Portugal',selection.portugal],['🌍 Internacional',selection.international]].filter(([,event])=>event).forEach(([label,event])=>{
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
  const [events,all]=await Promise.all([fetchFeed(language,'events',today),fetchFeed(language,'all',today)]);
  const seen=new Set();
  return [...events,...all].filter(event=>{
   const key=String(event.year)+'|'+String(event.text||'');
   if(seen.has(key))return false;
   seen.add(key);return true;
  });
 }
 function readLast(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');}catch(_){return null;}}
 function writeLast(value){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(value));}catch(_){}}
 function nextDifferent(items,previous){
  return items.find(item=>!previous||item.year!==previous.year||item.title!==previous.title||item.text!==previous.text)||null;
 }
 let refreshing=false,lastRefresh=0,lastRefreshDate='';
 async function refresh(card,force){
  const today=localDate();
  if(refreshing||(!force&&today.key===lastRefreshDate&&Date.now()-lastRefresh<HOUR))return;
  refreshing=true;lastRefresh=Date.now();lastRefreshDate=today.key;
  const stored=readLast(),last=stored&&stored.date===today.key&&stored.selection?stored:null;
  try{
   // A secção é integralmente em português de Portugal: não misturar resultados do feed inglês.
   const pt=await fetchLanguage('pt',today);
   const all=prepare(pt);
   const portugal=all.filter(e=>e.portugal).map(e=>({...e,score:majorScore(e)})).sort((a,b)=>b.score-a.score);
   const international=all.filter(e=>!e.portugal).map(e=>({...e,score:majorScore(e)})).sort((a,b)=>b.score-a.score);
   const majorPT=portugal.filter(e=>e.score>=MIN_MAJOR_SCORE);
   const majorWorld=international.filter(e=>e.score>=MIN_MAJOR_SCORE);
   const previousPT=last&&last.selection&&last.selection.portugal;
   const previousWorld=last&&last.selection&&last.selection.international;
   const nextPT=nextDifferent(majorPT,previousPT)||nextDifferent(portugal,previousPT);
   const nextWorld=nextDifferent(majorWorld,previousWorld)||nextDifferent(international,previousWorld);
   if(nextPT||nextWorld){
    const selection={portugal:nextPT||previousPT||null,international:nextWorld||previousWorld||null};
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
  const today=localDate(),stored=readLast(),last=stored&&stored.date===today.key&&stored.selection?stored:null;
  if(last)render(card,last.selection,today);
  else{
   const h=document.createElement('h3');h.textContent='📜 Neste dia na História · '+today.label;
   const p=document.createElement('p');p.textContent='A pesquisar acontecimentos históricos…';
   card.replaceChildren(h,p);
  }
  refresh(card,true);
  setInterval(()=>refresh(card,false),60*1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(card,false);});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();