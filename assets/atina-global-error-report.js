/* ATINA — reporte transversal de erros. Sem dependências externas. */
(function(){
 'use strict';
 if(document.getElementById('atinaGlobalReportRoot'))return;
 const css=`
 #atinaGlobalReportButton{position:fixed;z-index:12000;right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));border:1px solid #d3ad68;border-radius:999px;background:rgba(24,44,67,.94);color:#fff;padding:9px 11px;font:800 12px system-ui;line-height:1.1;max-width:calc(50vw - 18px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 5px 16px #0005;backdrop-filter:blur(10px)}
 #atinaGlobalReportOverlay{position:fixed;z-index:12001;inset:0;background:#06101bd9;display:none;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));}
 #atinaGlobalReportOverlay.open{display:flex}
 #atinaGlobalReportDialog{width:min(100%,600px);max-height:calc(100dvh - 24px);overflow:auto;border:2px solid #d3ad68;border-radius:18px;background:#152b42;color:#f3f0e8;padding:16px;box-shadow:0 18px 48px #0009}
 #atinaGlobalReportDialog h2{margin:4px 0 12px;font-size:22px}
 #atinaGlobalReportDialog label{display:block;font-weight:750;margin:12px 0 6px}
 #atinaGlobalReportDialog select,#atinaGlobalReportDialog textarea,#atinaGlobalReportDialog input[type=file]{display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box;border:1px solid #52657b;border-radius:11px;background:#0d1a2a;color:#fff;padding:12px;font:inherit}
 #atinaGlobalReportDialog textarea{resize:vertical;min-height:110px}
 #atinaGlobalReportDialog button{width:100%;min-height:46px;border:1px solid #3e536b;border-radius:11px;padding:10px;background:#20374f;color:#fff;font:750 14px system-ui;margin-top:8px}
 #atinaGlobalReportDialog button.primary{background:#d3ad68;color:#18212c;border-color:#d3ad68}
 #atinaGlobalReportDialog button:disabled{opacity:.6}
 #atinaGlobalReportContext{font-size:12px;line-height:1.45;color:#d6dfeb;border:1px solid #425b74;background:#102238;border-radius:10px;padding:10px;white-space:pre-wrap;overflow-wrap:anywhere}
 #atinaGlobalReportPreview:not([hidden]){display:block;width:100%;max-height:240px;object-fit:contain;margin-top:8px;border-radius:10px}
 #atinaGlobalReportStatus{min-height:24px;margin:8px 0;font-size:13px;font-weight:750}
 #atinaSoloReportOpen,#atinaSoloReportPanel{display:none!important}
 @media(max-width:600px){#atinaGlobalReportButton{right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));min-height:38px;padding:8px 10px;font-size:11px;max-width:calc(50vw - 18px)}}@media(max-width:420px){#atinaGlobalReportDialog{padding:12px;border-radius:14px}#atinaGlobalReportDialog h2{font-size:19px}}
 `;
 const style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
 const root=document.createElement('div');root.id='atinaGlobalReportRoot';
 root.innerHTML=`
 <button id="atinaGlobalReportButton" type="button" aria-haspopup="dialog" aria-label="Reportar erro" title="Reportar erro">🐞 Reportar erro</button>
 <div id="atinaGlobalReportOverlay" role="presentation">
  <section id="atinaGlobalReportDialog" role="dialog" aria-modal="true" aria-labelledby="atinaGlobalReportTitle">
   <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
    <h2 id="atinaGlobalReportTitle">🐞 Reportar erro</h2>
    <button type="button" id="atinaGlobalReportClose" aria-label="Fechar reporte" style="width:auto;min-width:44px;margin:0">✕</button>
   </div>
   <p style="font-size:13px;color:#bac8d7;margin:4px 0 12px">O contexto do jogo é anexado automaticamente. Não incluas dados pessoais.</p>
   <div id="atinaGlobalReportContext"></div>
   <form id="atinaGlobalReportForm">
    <label for="atinaGlobalReportCategory">Categoria</label>
    <select id="atinaGlobalReportCategory">
     <option value="visual">Visual</option><option value="game">Jogo</option><option value="points_xp">Pontuação/XP</option><option value="technical">Técnico</option><option value="other">Outro</option>
    </select>
    <label for="atinaGlobalReportDescription">Descrição (mínimo 20 caracteres)</label>
    <textarea id="atinaGlobalReportDescription" maxlength="2000" required placeholder="Descreve o problema e o que esperavas que acontecesse."></textarea>
    <label for="atinaGlobalReportScreenshot">Screenshot (opcional, até 3 MB)</label>
    <input id="atinaGlobalReportScreenshot" type="file" accept="image/png,image/jpeg,image/webp">
    <button type="button" id="atinaGlobalReportCapture">📷 Capturar screenshot</button><p id="atinaGlobalReportCaptureHint" hidden style="font-size:13px;color:#d6dfeb">Neste iPhone ou Android, tira primeiro uma screenshot com os botões do dispositivo e depois escolhe-a aqui na galeria/Ficheiros.</p>
    <img id="atinaGlobalReportPreview" alt="Pré-visualização da screenshot" hidden>
    <button type="button" id="atinaGlobalReportRemoveScreenshot" hidden>Remover screenshot</button>
    <button type="submit" id="atinaGlobalReportSubmit" class="primary">Enviar reporte</button>
    <p id="atinaGlobalReportStatus" role="status" aria-live="polite"></p>
   </form>
   <button type="button" id="atinaGlobalReportResume">Fechar e voltar ao jogo</button>
  </section>
 </div>`;
 document.body.appendChild(root);
 const $=id=>document.getElementById(id);
 const overlay=$('atinaGlobalReportOverlay'),form=$('atinaGlobalReportForm'),status=$('atinaGlobalReportStatus'),submit=$('atinaGlobalReportSubmit');
 const MAX=3*1024*1024;let screenshot=null,pauseKind=null,pauseHeartbeat=null,opening=false,previewDataUrl=null,sending=false,reportWasSubmitted=false;const capture=$('atinaGlobalReportCapture'),captureHint=$('atinaGlobalReportCaptureHint');if(!navigator.mediaDevices?.getDisplayMedia){capture.hidden=true;captureHint.hidden=false;captureHint.textContent='A captura direta do ecrã não é suportada neste navegador móvel. Tira uma screenshot com os botões do iPhone/Android e anexa-a através de Escolher ficheiro.';}
 const safe=(v,max=120)=>String(v??'').replace(/[\r\n]+/g,' ').trim().slice(0,max);
 function visibleScreen(){const ids=['home','game','mimicaGame','result','rankingPage','networkLobby'];return ids.find(id=>{const el=document.getElementById(id);return el&&!el.hidden&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none'})||'unknown';}
 function gameContext(){
  const bridge=window.atinaReportBridge,c=bridge?.getContext?.()||{};
  return {screen:safe(c.screen||visibleScreen(),30),mode:safe(c.mode||'unknown',40),room:safe(c.room,80)||undefined,round:safe(c.round,40)||undefined,category:safe(c.category,100)||undefined,timer:safe(c.timer,30)||undefined,question:safe(c.question,220)||undefined,clues:safe(c.clues,480)||undefined,score:safe(c.score,40)||undefined,streak:safe(c.streak,30)||undefined,version:safe(c.version,40)||undefined,paused:Boolean(c.paused)};
 }
 function contextText(ctx){return ['Contexto automático do jogo:', 'Ecrã: '+ctx.screen,'Modo: '+ctx.mode,ctx.room?'Sala: '+ctx.room:'',ctx.round?'Ronda: '+ctx.round:'',ctx.category?'Categoria: '+ctx.category:'',ctx.timer?'Tempo visível: '+ctx.timer:'',ctx.question?'Desafio: '+ctx.question:'',ctx.clues?'Pistas visíveis: '+ctx.clues:'',ctx.score?'Pontuação: '+ctx.score:'',ctx.streak?'Sequência: '+ctx.streak:'',ctx.version?'Versão: '+ctx.version:''].filter(Boolean).join('\n');}
 async function open(){
  if(opening||overlay.classList.contains('open'))return;reportWasSubmitted=false;opening=true;status.textContent='A confirmar a pausa da partida…';
  try{
   const bridge=window.atinaReportBridge,ctx=gameContext();
   const result=await bridge?.pauseReportGame?.();
   if(ctx.screen==='game'&&(!result||(!result.paused&&result.kind!=='none')))throw new Error('Não foi possível confirmar a pausa da partida. O reporte não foi aberto para não alterar o tempo do jogo.');
   if(ctx.screen==='game'&&result?.kind==='none')throw new Error('Esta partida ainda não suporta pausa segura de reporte.');
   pauseKind=result?.kind||null;
   if(pauseKind==='room')pauseHeartbeat=setInterval(()=>bridge.heartbeatReportGame?.().catch(err=>{status.textContent='Falha ao renovar a pausa da sala: '+(err?.message||'erro');}),10000);
   $('atinaGlobalReportContext').textContent=contextText(gameContext());overlay.classList.add('open');$('atinaGlobalReportDescription').focus();
   status.textContent=result?.paused?'Partida pausada para este reporte.':'Contexto anexado ao reporte.';
  }catch(err){status.textContent=err?.message||'Não foi possível pausar a partida.';}
  finally{opening=false;}
 }
 async function close(reportSubmitted=false){
  if(sending)return;
  reportSubmitted=reportSubmitted||reportWasSubmitted;
  const bridge=window.atinaReportBridge;
  try{
   if(pauseHeartbeat){clearInterval(pauseHeartbeat);pauseHeartbeat=null;}
   if(pauseKind)await bridge?.resumeReportGame?.(pauseKind,reportSubmitted);
   pauseKind=null;reportWasSubmitted=false;overlay.classList.remove('open');
  }catch(err){if(pauseKind==='room')pauseHeartbeat=setInterval(()=>bridge.heartbeatReportGame?.().catch(()=>{}),10000);status.textContent='Não foi possível retomar a partida com segurança: '+(err?.message||'erro')+'. Mantém o reporte aberto e tenta novamente.';}
 }
 function clearImage(){screenshot=null;previewDataUrl=null;$('atinaGlobalReportScreenshot').value='';$('atinaGlobalReportPreview').removeAttribute('src');$('atinaGlobalReportPreview').hidden=true;$('atinaGlobalReportRemoveScreenshot').hidden=true;}
 function attach(file){if(!file){clearImage();return}if(!['image/png','image/jpeg','image/webp'].includes(file.type)){clearImage();status.textContent='Formato inválido. Usa PNG, JPG ou WebP.';return}if(file.size>MAX){clearImage();status.textContent='Screenshot excede 3 MB.';return}const reader=new FileReader();reader.onload=()=>{const data=String(reader.result||''),comma=data.indexOf(',');if(comma<0){clearImage();status.textContent='Screenshot inválida.';return}screenshot={content_type:file.type,base64:data.slice(comma+1)};previewDataUrl=data;const preview=$('atinaGlobalReportPreview');preview.onload=()=>{preview.hidden=false;$('atinaGlobalReportRemoveScreenshot').hidden=false;status.textContent='Screenshot anexada.'};preview.onerror=()=>{preview.hidden=true;$('atinaGlobalReportRemoveScreenshot').hidden=true;status.textContent='Imagem anexada, mas não foi possível mostrar a pré-visualização.'};preview.src=data};reader.onerror=()=>{clearImage();status.textContent='Não foi possível ler a imagem.'};reader.readAsDataURL(file)}
 $('atinaGlobalReportScreenshot').addEventListener('change',e=>attach(e.target.files?.[0]));
 $('atinaGlobalReportRemoveScreenshot').addEventListener('click',clearImage);
 $('atinaGlobalReportCapture').addEventListener('click',async()=>{const button=$('atinaGlobalReportCapture');if(!navigator.mediaDevices?.getDisplayMedia){status.textContent='Captura de ecrã não suportada neste navegador.';return}button.disabled=true;status.textContent='Escolhe o ecrã ou separador do ATINA…';let stream=null;try{stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:1},audio:false});const video=document.createElement('video');video.srcObject=stream;video.muted=true;video.playsInline=true;await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=reject});await video.play();const w=video.videoWidth||1280,h=video.videoHeight||720,scale=Math.min(1,1280/w,720/h),canvas=document.createElement('canvas');canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);canvas.getContext('2d')?.drawImage(video,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));if(!blob)throw new Error('Não foi possível gerar a captura.');if(blob.size>MAX)throw new Error('Screenshot excede 3 MB.');const reader=new FileReader();await new Promise((resolve,reject)=>{reader.onload=resolve;reader.onerror=reject;reader.readAsDataURL(blob)});const data=String(reader.result||''),comma=data.indexOf(',');screenshot={content_type:'image/jpeg',base64:data.slice(comma+1)};previewDataUrl=data;const preview=$('atinaGlobalReportPreview');preview.onload=()=>{preview.hidden=false;$('atinaGlobalReportRemoveScreenshot').hidden=false};preview.onerror=()=>{if(previewDataUrl&&preview.src!==previewDataUrl){preview.onerror=()=>{preview.hidden=true;$('atinaGlobalReportRemoveScreenshot').hidden=true;status.textContent='Screenshot anexada, mas não foi possível mostrar a pré-visualização.'};preview.src=previewDataUrl;return}preview.hidden=true;$('atinaGlobalReportRemoveScreenshot').hidden=true;status.textContent='Screenshot anexada, mas não foi possível mostrar a pré-visualização.'};preview.src=data;status.textContent='Screenshot anexada.'}catch(err){const unsupported=/not supported|não suport|unsupported/i.test(String(err?.message||''));status.textContent=unsupported?'Captura indisponível neste navegador. Anexa uma imagem manualmente.':(err?.message||'Captura cancelada ou falhou.')}finally{stream?.getTracks().forEach(t=>t.stop());button.disabled=false}});
 
 $('atinaGlobalReportButton').addEventListener('click',()=>{open();});$('atinaGlobalReportClose').addEventListener('click',()=>{close(false);});$('atinaGlobalReportResume').addEventListener('click',()=>{close(false);});
 overlay.addEventListener('click',e=>{if(e.target===overlay)close(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay.classList.contains('open'))close(false)});
 form.addEventListener('submit',async e=>{e.preventDefault();const user=$('atinaGlobalReportDescription').value.trim();if(user.length<20){status.textContent='A descrição deve ter pelo menos 20 caracteres.';return}if($('atinaGlobalReportCategory').value==='visual'&&!screenshot){status.textContent='Para reportar um problema Visual, anexa uma screenshot antes de enviar.';$('atinaGlobalReportScreenshot').focus();return}submit.disabled=true;sending=true;status.textContent='A enviar reporte…';try{const ctx=gameContext(),details=contextText(ctx),description=(user.slice(0,1450)+'\n\n'+details).slice(0,2000);const endpoint=typeof ATINA_GAME_SUPABASE_URL!=='undefined'?ATINA_GAME_SUPABASE_URL+'/functions/v1/atina-error-reports-submit':'';const key=typeof ATINA_GAME_SUPABASE_KEY!=='undefined'?ATINA_GAME_SUPABASE_KEY:'';if(!endpoint||!key)throw new Error('Serviço de reporte indisponível.');const response=await fetch(endpoint,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({nickname:(localStorage.getItem('atinaProgressNicknameV1')||'Visitante').trim().slice(0,40)||'Visitante',category:$('atinaGlobalReportCategory').value,description,game_area:ctx.screen+' · '+ctx.mode,game_version:ctx.version||null,screenshot})});const result=await response.json().catch(()=>({}));if(!response.ok||!result.success)throw new Error(result.error||'Não foi possível enviar o reporte.');reportWasSubmitted=true;status.textContent='Reporte enviado com sucesso. Obrigado!';$('atinaGlobalReportDescription').value='';clearImage();setTimeout(()=>close(true),500)}catch(err){sending=false;status.textContent=(err?.message||'Falha no envio.')+' A descrição foi mantida. O tempo decorrido será contabilizado.';await close(false)}finally{submit.disabled=false;sending=false}});
})();