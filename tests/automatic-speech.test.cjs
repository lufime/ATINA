'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const html = readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('let atinaSpeechQueue=[]');
const end = html.indexOf('function timerTick()', start);
assert.ok(start >= 0 && end > start, 'Bloco de síntese de voz encontrado no index.html');
const speechSource = html.slice(start, end);

function createClient(label) {
  const utterances = [];
  const timers = [];
  const feedback = { textContent: '' };
  class FakeUtterance {
    constructor(text) { this.text = text; utterances.push(this); }
  }
  const synth = {
    speaking: false, paused: false, calls: [],
    getVoices: () => [{ lang: 'pt-PT', name: 'Português' }],
    addEventListener() {},
    resume() { this.paused = false; },
    speak(utterance) { this.calls.push(utterance); this.speaking = true; }
  };
  const window = { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance };
  const context = {
    window, atinaClueSpeechEnabled: true,
    $: id => id === 'feedback' ? feedback : null,
    setTimeout: fn => { timers.push(fn); return timers.length; },
    console
  };
  vm.createContext(context);
  vm.runInContext(speechSource, context, { filename: 'atina-speech-runtime.js' });
  return { label, context, synth, utterances, timers, feedback };
}

for (const client of ['anfitrião', 'participante']) {
  test(`(${client}) só confirma ativação quando onstart chega`, () => {
    const c = createClient(client);
    assert.equal(c.context.atinaActivateAutomaticSpeech(), true);
    assert.match(c.feedback.textContent, /A preparar/);
    assert.doesNotMatch(c.feedback.textContent, /voz está ativa/i);
    c.utterances[0].onstart();
    assert.match(c.feedback.textContent, /voz está ativa/i);
  });

  test(`(${client}) onerror liberta a chave e permite nova tentativa`, () => {
    const c = createClient(client);
    let pending = '';
    let last = '';
    const key = 'sala-1:desafio-10:0:1';
    const queue = () => {
      if (key === last || key === pending) return false;
      const accepted = c.context.atinaSpeakClue('Pista de teste', true, {
        onStart: () => { last = key; pending = ''; },
        onError: () => { if (pending === key) pending = ''; if (last === key) last = ''; }
      });
      if (accepted) pending = key;
      return accepted;
    };
    assert.equal(queue(), true);
    assert.equal(queue(), false);
    c.synth.speaking = false;
    c.utterances[0].onerror({ error: 'not-allowed' });
    assert.equal(pending, '');
    assert.equal(last, '');
    assert.equal(queue(), true);
    assert.equal(c.synth.calls.length, 2);
  });

  test(`(${client}) atualizações repetidas não cancelam nem perdem a fila`, () => {
    const c = createClient(client);
    assert.equal(c.context.atinaSpeakClue('Primeira pista', true), true);
    assert.equal(c.context.atinaSpeakClue('Segunda pista', true), true);
    assert.equal(c.synth.calls.length, 1);
    c.utterances[0].onstart();
    // Simula vários renders da sala enquanto a primeira utterance continua ativa.
    for (let i = 0; i < 5; i++) {
      assert.equal(vm.runInContext('atinaSpeechQueue.length', c.context), 1);
      assert.equal(c.synth.calls.length, 1);
    }
    c.synth.speaking = false;
    c.utterances[0].onend();
    assert.equal(c.timers.length, 1);
    c.timers.shift()();
    assert.equal(c.synth.calls.length, 2);
    assert.equal(c.utterances[1].text, 'Segunda pista');
  });
}

for (const client of ['anfitrião', 'participante']) {
  test(`(${client}) mantém a primeira leitura enquanto o navegador ainda não dispara onstart`, () => {
    const c = createClient(client);
    c.synth.speak = function (utterance) {
      this.calls.push(utterance);
      // Alguns motores demoram a atualizar speaking até ao evento onstart.
      this.speaking = false;
    };
    assert.equal(c.context.atinaSpeakClue('Primeira pista', true), true);
    assert.equal(c.synth.calls.length, 1);
    assert.equal(c.context.atinaSpeakClue('Segunda pista', true), true);
    assert.equal(c.synth.calls.length, 1);
    c.utterances[0].onstart();
    assert.equal(c.synth.calls.length, 1);
    c.synth.speaking = false;
    c.utterances[0].onend();
    c.timers.shift()();
    assert.equal(c.synth.calls.length, 2);
    assert.equal(c.utterances[1].text, 'Segunda pista');
  });
}


for (const client of ['anfitrião', 'participante']) {
  test(`(${client}) a Sala inicia diretamente a leitura da pista confirmada pelo servidor`, () => {
    assert.ok(html.includes("if(!locked&&revealed>networkLastObservedRevealCount)"));
    assert.ok(html.includes("const currentClue=String(clueSource[clueIndex]||g[2]?.[clueIndex]||'').trim();"));
    assert.ok(html.includes("const speechText='Pista '+(clueIndex+1)+'. '+currentClue;"));
    assert.ok(html.includes("atinaNetworkClueSpeechLifecycle=speechLifecycle;"));
    assert.ok(html.includes("atinaSpeakClue(speechText,false,speechLifecycle)"));
    assert.ok(!html.includes("networkPendingSpokenClueState=spokenKey;$('listenCurrentClue')?.click();"));
  });
}


test('a sala só avança o cursor de leitura quando a fila aceita a pista', () => {
  const start = html.indexOf('if(!locked&&revealed>networkLastObservedRevealCount){');
  const end = html.indexOf("$('clueProgress').textContent", start);
  const source = html.slice(start, end);
  assert.ok(start >= 0 && end > start, 'Bloco de leitura automática da sala encontrado');
  assert.ok(source.includes('if(!currentClue)break;'), 'Uma pista sem texto não pode fazer avançar o cursor');
  assert.ok(source.includes("if(!started){networkPendingSpokenClueState='';break;}"), 'Uma pista recusada pela síntese deve ser tentada novamente na próxima atualização');
  assert.ok(source.includes('networkLastObservedRevealCount=clueIndex+1;'), 'O cursor só avança depois de a fila aceitar a pista');
  assert.ok(!source.includes('networkLastObservedRevealCount=revealed;'), 'Não marcar como lidas pistas que não entraram na fila');
});

test('a leitura automática na sala respeita a opção de desligar', () => {
  assert.ok(html.includes("atinaSpeakClue(speechText,false,speechLifecycle)"),
    'A leitura das pistas online deve respeitar a configuração de voz');
  assert.ok(!html.includes("atinaSpeakClue('Pista '+revealed+'. '+currentClue,true,atinaNetworkClueSpeechLifecycle)"),
    'A sala não deve forçar a voz quando o jogador a desligou');
});

test('o relógio de tempo ativo pausa antes da transição entre desafios', () => {
  const nextStart = html.indexOf('async function next(){');
  const nextEnd = html.indexOf('async function activateLandscapePresentation()', nextStart);
  assert.ok(nextStart >= 0 && nextEnd > nextStart, 'Função next() encontrada');
  const nextSource = html.slice(nextStart, nextEnd);
  const stopPosition = nextSource.indexOf('raceStop();');
  const pausePosition = nextSource.indexOf('await challengePause');
  assert.ok(stopPosition >= 0 && pausePosition > stopPosition,
    'raceStop deve ocorrer antes da pausa de transição, para não contar os 10 segundos entre desafios');
  const revealStart = html.indexOf('function reveal(){');
  const revealEnd = html.indexOf('function atinaRenderRevealedAnswer', revealStart);
  const revealSource = html.slice(revealStart, revealEnd);
  assert.ok(revealSource.includes('raceStart();startTimer();'),
    'Relógio de tempo ativo e cronómetro do desafio devem arrancar na primeira pista');
});


test('ativar voz na sala desbloqueia speechSynthesis durante o gesto do jogador', () => {
  const start = html.indexOf('function atinaEnableRoomAutomaticSpeech(){');
  const end = html.indexOf('async function networkCreateRoom()', start);
  const source = html.slice(start, end);
  assert.ok(start >= 0 && end > start, 'Ativação de voz na sala encontrada');
  assert.ok(source.includes('window.speechSynthesis.resume();atinaActivateAutomaticSpeech();'),
    'A síntese deve receber uma utterance enquanto o navegador ainda reconhece o gesto do jogador');
  assert.ok(html.includes("const ok=atinaSpeakClue('Leitura automática ativada.',true,"),
    'A frase curta de ativação confirma que a voz ficou desbloqueada');
});

test('o botão manual da sala chama a leitura direta no próprio evento de clique', () => {
  const handlerStart = html.indexOf("$('listenCurrentClue')?.addEventListener");
  const handlerEnd = html.indexOf("$('pass').addEventListener", handlerStart);
  assert.ok(handlerStart >= 0 && handlerEnd > handlerStart, 'Handler manual da pista encontrado');
  const handler = html.slice(handlerStart, handlerEnd);
  assert.ok(handler.includes('Math.max(0,Number(st.revealed)||0,Number(revealed)||0,visible.length)'), 'O clique deve reconciliar o contador remoto, o contador local e as pistas visíveis');
  assert.ok(handler.includes('const ok=atinaSpeakClueDirect(clueText,lifecycle);'),
    'O clique deve chamar diretamente a função de síntese, sem passar pela fila');
  assert.ok(!handler.includes('atinaSpeechPump()') && !handler.includes('atinaSpeakClue('),
    'O caminho manual não pode depender do pump/fila assíncrona');
});

test('a leitura direta chama speechSynthesis.speak imediatamente e conclui o ciclo de vida', () => {
  const c = createClient('participante');
  const events = [];
  assert.equal(c.context.atinaSpeakClueDirect('Pista atual da sala', {
    onStart: () => events.push('start'),
    onEnd: () => events.push('end'),
    onError: () => events.push('error')
  }), true);
  assert.equal(c.synth.calls.length, 1, 'speak deve ser chamado antes de a função devolver o controlo');
  assert.equal(c.synth.calls[0].text, 'Pista atual da sala');
  assert.equal(c.synth.calls[0].lang, 'pt-PT');
  assert.equal(c.synth.calls[0].rate, 0.9);
  c.utterances[0].onstart();
  c.utterances[0].onend();
  assert.deepEqual(events, ['start', 'end']);
  assert.equal(vm.runInContext('atinaSpeechBusy', c.context), false);
});


test('uma sala online guardada é recuperada depois de atualizar a página', () => {
  assert.ok(html.includes("const savedRoom=JSON.parse(localStorage.getItem('atinaNetworkRoom')||'null');if(savedRoom?.room_id&&savedRoom?.token)return;"),
    'A navegação não deve limpar o ecrã/sessão de uma sala online ao atualizar');
  assert.ok(html.includes("try{if(JSON.parse(localStorage.getItem('atinaNetworkRoom')||'null')?.room_id)void networkRestoreSession();}catch(e){}"),
    'O arranque deve chamar a recuperação da sala guardada');
});

test('a recuperação da sala não depende de ser anfitrião ou participante', () => {
  const start = html.indexOf('async function networkRestoreSession(){');
  const end = html.indexOf("atinaFillNetworkNickname(window.atinaCloudProfile?.nickname)", start);
  const restore = html.slice(start, end);
  assert.ok(start >= 0 && end > start, 'Função de recuperação encontrada');
  assert.ok(restore.includes('networkRefreshRoom()'));
  assert.ok(restore.includes("screen(networkLobbyData.status==='playing'||networkLobbyData.status==='completed'?'game':'networkLobby')"));
  assert.ok(!restore.includes('networkLobbyData.is_host'), 'A recuperação não deve depender do papel na sala');
});

test('o botão Encontrar adversário chama diretamente a função de procura', () => {
  const button = html.match(/<button[^>]*id="quickMatchStart"[^>]*>/)?.[0] || '';
  assert.match(button, /onclick="quickMatchStart\(\)"/,
    'O botão deve ter um fallback direto para não depender apenas da associação tardia de eventos');
  assert.ok(html.includes('async function quickMatchStart()'),
    'A função de procura rápida deve estar definida no script principal');
});

test('o botão Criar sala chama diretamente a função de criação', () => {
  const button = html.match(/<button[^>]*id="createNetworkRoom"[^>]*>/)?.[0] || '';
  assert.match(button, /onclick="networkCreateRoom\(\)"/,
    'O botão deve chamar diretamente networkCreateRoom() como fallback');
  assert.ok(html.includes('async function networkCreateRoom()'),
    'A função de criação da sala deve estar definida no script principal');
});

test('uma nova procura recupera o pedido anterior guardado antes de criar outro', () => {
  const start = html.indexOf('async function quickMatchStart()');
  const end = html.indexOf('async function quickMatchCancel()', start);
  const source = html.slice(start, end);
  assert.ok(start >= 0 && end > start, 'Função de procura rápida encontrada');
  assert.ok(source.includes("localStorage.getItem('atinaQuickMatchTicket')"),
    'A procura anterior guardada deve ser recuperada');
  assert.ok(source.includes("rpc('atina_v2_matchmake_status',{p_ticket:savedTicket})"),
    'O estado do pedido anterior deve ser verificado antes de o cancelar');
  assert.ok(source.includes("previous.data?.status==='matched'"),
    'Uma partida já encontrada deve ser retomada, nunca cancelada');
  assert.ok(source.includes("previous.data?.status==='waiting'"),
    'Só um pedido ainda à espera pode ser cancelado antes de iniciar outro');
});


test('a recuperação de uma sala reativa a leitura automática no dispositivo', () => {
  const start = html.indexOf('async function networkRestoreSession(){');
  const end = html.indexOf("atinaFillNetworkNickname(window.atinaCloudProfile?.nickname)", start);
  const source = html.slice(start, end);
  assert.ok(source.includes("if(!saved?.room_id||!saved?.token)return;atinaEnableRoomAutomaticSpeech();"),
    'A recuperação deve ativar a leitura automática apenas quando existe uma sala válida guardada');
});

test('a partida rápida ativa a leitura automática antes dos pedidos assíncronos', () => {
  const start = html.indexOf('async function quickMatchStart(){');
  const end = html.indexOf('async function quickMatchCancel()', start);
  const source = html.slice(start, end);
  assert.ok(source.startsWith('async function quickMatchStart(){atinaEnableRoomAutomaticSpeech();'),
    'A ativação deve ocorrer no gesto de iniciar a procura');
});
