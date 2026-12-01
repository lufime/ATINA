'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const html = readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const serverClient = readFileSync(path.join(__dirname, '../atina-server-client.js'), 'utf8');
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




test('a resposta final reconhecida pelo microfone é enviada automaticamente após uma breve pausa', async () => {
  const micStart = html.indexOf('let atinaMicEnabled=');
  const micEnd = html.indexOf('let atinaSpeechQueue=', micStart);
  assert.ok(micStart >= 0 && micEnd > micStart, 'Bloco do microfone encontrado');
  const source = html.slice(micStart, micEnd);
  const timers = new Map();
  const nodes = {
    game: {classList:{contains:()=>false}},
    answer: {value:'',disabled:false},
    voiceTranscript: {classList:{add(){},remove(){}}},
    voiceTranscriptText: {textContent:''},
    feedback: {textContent:''},
    voice: {textContent:'',setAttribute(){}},
    micSettingToggle: {textContent:'',setAttribute(){}}
  };
  let nextTimer = 1, submissions = 0;
  class FakeRecognition {
    start() { this.started = true; }
    stop() { this.stopped = true; }
  }
  const context = {
    window:{SpeechRecognition:FakeRecognition},
    localStorage:{getItem:()=>null,setItem(){}},
    $:id=>nodes[id]||null,
    setTimeout:(fn,delay)=>{const id=nextTimer++;timers.set(id,{fn,delay});return id;},
    clearTimeout:id=>timers.delete(id),
    saveLocalProgress(){},
    pos:0,locked:false,networkGameActive:false,networkGameState:null,networkRoom:null,
    atinaServerSession:{session_id:'session-1'},
    submit:()=>{submissions++;return Promise.resolve();},
    Promise,String,Number,Math,console
  };
  vm.createContext(context);
  vm.runInContext(source,context,{filename:'atina-microphone-runtime.js'});
  context.atinaMicStart();
  const recognition=vm.runInContext('atinaMicRecognition',context);
  const finalResult=Object.assign([{transcript:'Azulejo',confidence:0.99}],{isFinal:true,length:1});
  recognition.onresult({resultIndex:0,results:[finalResult]});
  assert.equal(nodes.answer.value,'Azulejo','A transcrição final deve preencher a resposta');
  assert.match(nodes.feedback.textContent,/validar automaticamente/i);
  assert.equal(submissions,0,'A resposta não deve ser enviada antes da breve pausa');
  assert.equal(timers.size,1,'Deve existir apenas um envio automático agendado');
  const [timerId,timer]=[...timers.entries()][0];
  assert.equal(timer.delay,1200,'A pausa deve permitir terminar a frase');
  timers.delete(timerId);
  timer.fn();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(submissions,1,'A resposta deve ser enviada sem clique manual');
});

test('mudar de desafio ou parar o microfone cancela um envio automático pendente', () => {
  const micStart = html.indexOf('let atinaMicEnabled=');
  const micEnd = html.indexOf('let atinaSpeechQueue=', micStart);
  const source = html.slice(micStart, micEnd);
  const timers = new Map();
  const nodes = {
    game:{classList:{contains:()=>false}},
    answer:{value:'Lisboa',disabled:false},
    voiceTranscript:{classList:{add(){},remove(){}}},
    voiceTranscriptText:{textContent:''},
    feedback:{textContent:''},voice:{setAttribute(){},textContent:''},
    micSettingToggle:{setAttribute(){},textContent:''}
  };
  let id=0,submissions=0;
  class FakeRecognition {start(){} stop(){this.stopped=true;}}
  const context={
    window:{SpeechRecognition:FakeRecognition},localStorage:{getItem:()=>null,setItem(){}},
    $:key=>nodes[key]||null,setTimeout:(fn,delay)=>{const n=++id;timers.set(n,{fn,delay});return n;},
    clearTimeout:n=>timers.delete(n),saveLocalProgress(){},pos:0,locked:false,
    networkGameActive:false,networkGameState:null,networkRoom:null,atinaServerSession:{session_id:'s1'},
    submit:()=>{submissions++;},Promise,String,Number,Math,console
  };
  vm.createContext(context);vm.runInContext(source,context);
  context.atinaMicStart();
  const finalResult=Object.assign([{transcript:'Lisboa',confidence:1}],{isFinal:true,length:1});
  vm.runInContext('atinaMicRecognition',context).onresult({resultIndex:0,results:[finalResult]});
  assert.equal(timers.size,1);
  vm.runInContext('atinaMicStop()',context);
  assert.equal(timers.size,0,'Parar o microfone deve cancelar o envio pendente');
  assert.equal(submissions,0);
});


test('cada tentativa validada limpa o campo e a transcrição acumulada sem desligar o microfone', () => {
  const micStart = html.indexOf('let atinaMicEnabled=');
  const micEnd = html.indexOf('let atinaSpeechQueue=', micStart);
  assert.ok(micStart >= 0 && micEnd > micStart, 'Bloco do microfone encontrado');
  const source = html.slice(micStart, micEnd);
  const nodes = {
    answer: {value:'resposta anterior'},
    voiceTranscript: {classList:{hidden:false,add(){this.hidden=true;}}},
    voiceTranscriptText: {textContent:'resposta anterior'}
  };
  const context = {
    window:{},localStorage:{getItem:()=>null,setItem(){}},
    $:id=>nodes[id]||null,clearTimeout(){},setTimeout(){return 1;},
    console,Promise,String,Number,Math
  };
  vm.createContext(context);
  vm.runInContext(source,context,{filename:'atina-microphone-runtime.js'});
  vm.runInContext("atinaMicRoundTranscript='primeira tentativa';atinaMicInterimTranscript='segunda tentativa';atinaMicClearAttemptText();",context);
  assert.equal(nodes.answer.value,'','O campo de resposta deve ficar vazio');
  assert.equal(nodes.voiceTranscript.classList.hidden,true,'O painel da transcrição deve ficar oculto');
  assert.equal(nodes.voiceTranscriptText.textContent,'','O texto reconhecido deve ser apagado');
  assert.equal(vm.runInContext('atinaMicRoundTranscript',context),'','O acumulador final deve ser reiniciado');
  assert.equal(vm.runInContext('atinaMicInterimTranscript',context),'','O acumulador provisório deve ser reiniciado');
});

test('os fluxos individual e de sala limpam a transcrição após cada resposta validada', () => {
  const localStart=serverClient.indexOf('submit = async function() {');
  const localEnd=serverClient.indexOf('reveal = async function()',localStart);
  const local=serverClient.slice(localStart,localEnd);
  assert.ok(local.includes('atinaMicClearAttemptText()'),'A validação individual deve limpar a tentativa anterior');
  const roomStart=serverClient.indexOf('networkSubmitAnswer = async function() {');
  const roomEnd=serverClient.indexOf('networkHostReveal = async function()',roomStart);
  const room=serverClient.slice(roomStart,roomEnd);
  assert.ok(room.includes('atinaMicClearAttemptText()'),'A validação em sala deve limpar a tentativa anterior');
});
