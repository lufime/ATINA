/* ATINA runtime diagnostics — opt-in via ?atina_runtime_diag=1 */
(function () {
  'use strict';
  const PARAM = 'atina_runtime_diag';
  if (new URLSearchParams(location.search).get(PARAM) !== '1') return;
  const KEY = 'atinaRuntimeDiagnosticV1';
  const entries = [];
  const started = Date.now();
  const $ = (id) => document.getElementById(id);
  const clean = (value, max = 700) => String(value == null ? '' : value)
    .replace(/[\\r\\n]+/g, ' ').replace(/(bearer\\s+)[a-z0-9._~+\\/-]+/ig, '$1[redigido]')
    .replace(/((?:token|apikey|api_key|secret|password|authorization)=)[^&\\s]+/ig, '$1[redigido]').slice(0, max);
  function record(type, label, detail, status) {
    entries.push({ time: new Date().toISOString(), type, label, detail: clean(detail), status });
    render();
  }
  function addRow(parent, item) {
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:minmax(110px, .8fr) 2fr auto;gap:8px;padding:8px 0;border-bottom:1px solid #34485d;font:12px/1.4 system-ui;color:#e8eef5;overflow-wrap:anywhere';
    const name = document.createElement('strong'); name.textContent = item.label;
    const detail = document.createElement('span'); detail.textContent = item.detail || '—';
    const state = document.createElement('b'); state.textContent = item.status;
    state.style.color = item.status === 'OK' ? '#70d6a2' : item.status === 'AVISO' ? '#f0c36b' : '#ff8e8e';
    row.append(name, detail, state); parent.append(row);
  }
  let panel, results, summary;
  function render() {
    if (!results) return;
    results.replaceChildren();
    entries.forEach(item => addRow(results, item));
    const bad = entries.filter(x => x.status === 'ERRO').length;
    const warn = entries.filter(x => x.status === 'AVISO').length;
    summary.textContent = bad ? bad + ' erro(s) · ' + warn + ' aviso(s)' : warn ? warn + ' aviso(s) · sem erros críticos detetados' : 'Verificações concluídas';
    summary.style.color = bad ? '#ff8e8e' : warn ? '#f0c36b' : '#70d6a2';
  }
  function setup() {
    if ($('atinaDiagPanel')) return;
    const style = document.createElement('style');
    style.textContent = '#atinaDiagPanel{position:fixed;z-index:20000;inset:12px;max-width:760px;margin:auto;max-height:calc(100dvh - 24px);overflow:auto;background:#101f30;color:#f4f7fb;border:1px solid #60758a;border-radius:16px;padding:16px;box-shadow:0 16px 60px #000b;font:14px system-ui}#atinaDiagPanel button{border:1px solid #60758a;border-radius:9px;padding:9px 12px;background:#203b55;color:white;font-weight:700}#atinaDiagPanel .diag-actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}#atinaDiagPanel h2{margin:0 0 6px;font-size:20px}#atinaDiagPanel p{font-size:12px;color:#bdcbd8;line-height:1.45}';
    document.head.append(style);
    panel = document.createElement('section'); panel.id = 'atinaDiagPanel';
    panel.innerHTML = '<h2>Diagnóstico do jogo ATINA</h2><p>Verificações locais e ligação de leitura ao servidor. Não altera pontuações, sessões ou dados da conta.</p><div id="atinaDiagSummary" style="font-weight:800;margin:10px 0">A preparar…</div><div class="diag-actions"><button id="atinaDiagRun">Executar novamente</button><button id="atinaDiagCopy">Copiar relatório</button><button id="atinaDiagClose">Fechar</button></div><div id="atinaDiagResults"></div><p id="atinaDiagHint">Se o jogo não carregar, copia o relatório e envia-o. Os tokens e parâmetros privados são ocultados.</p>';
    document.body.append(panel);
    results = $('atinaDiagResults'); summary = $('atinaDiagSummary');
    $('atinaDiagRun').onclick = run;
    $('atinaDiagCopy').onclick = copyReport;
    $('atinaDiagClose').onclick = () => panel.remove();
  }
  function check(label, condition, detail, fail = 'Falha detetada') {
    record('check', label, condition ? detail : (detail || fail), condition ? 'OK' : 'ERRO');
  }
  async function run() {
    entries.length = 0; render();
    record('info', 'Página', location.origin + location.pathname, 'OK');
    record('info', 'Navegador', navigator.userAgent, 'AVISO');
    check('Documento', document.readyState === 'complete' || document.readyState === 'interactive', 'readyState=' + document.readyState);
    check('Biblioteca Supabase', !!window.supabase?.createClient, 'window.supabase.createClient');
    check('Cliente Supabase', !!window.supabaseClient, 'supabaseClient disponível');
    ['screen','showHomePage','start','submit','atinaServerRpc','networkRestoreSession'].forEach(name =>
      check('Função ' + name, typeof window[name] === 'function', typeof window[name]));
    ['home','game','result','networkLobby'].forEach(id => {
      const el = $(id); check('Ecrã ' + id, !!el, el ? 'elemento encontrado' : 'elemento ausente');
    });
    const scripts = Array.from(document.scripts).filter(s => s.src);
    scripts.forEach(s => {
      const url = new URL(s.src, location.href);
      const loaded = performance.getEntriesByName(url.href).length > 0;
      record('resource', url.pathname, loaded ? 'Pedido observado pelo navegador' : 'Sem entrada de desempenho; pode estar em cache ou não ter carregado', loaded ? 'OK' : 'AVISO');
    });
    try {
      const testKey = '__atina_diag_storage_test__';
      localStorage.setItem(testKey, '1'); localStorage.removeItem(testKey);
      check('Armazenamento local', true, 'leitura/escrita permitida');
    } catch (e) { check('Armazenamento local', false, e.message); }
    check('Ligação de rede', navigator.onLine, navigator.onLine ? 'navigator.onLine=true' : 'Navegador indica offline');
    if (window.supabaseClient) {
      try {
        const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Tempo limite de 8 segundos')), 8000));
        const request = window.supabaseClient.rpc('atina_online_player_stats');
        const result = await Promise.race([request, timeout]);
        if (result.error) throw result.error;
        check('Supabase RPC', true, 'atina_online_player_stats respondeu com sucesso');
      } catch (e) { check('Supabase RPC', false, e.message); }
    } else check('Supabase RPC', false, 'Cliente Supabase indisponível');
    const active = ['home','game','result','rankingPage','networkLobby'].filter(id => {
      const el = $(id); return el && !el.hidden && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
    });
    record('state', 'Ecrã visível', active.join(', ') || 'Nenhum ecrã principal visível', active.length ? 'OK' : 'ERRO');
    try {
      const old = JSON.parse(localStorage.getItem(KEY) || '[]');
      const merged = (Array.isArray(old) ? old : []).concat(entries).slice(-40);
      localStorage.setItem(KEY, JSON.stringify(merged));
    } catch (_) {}
    record('info', 'Duração', (Date.now() - started) + ' ms', 'OK');
  }
  function copyReport() {
    const report = {
      generated_at: new Date().toISOString(),
      page: location.origin + location.pathname,
      user_agent: navigator.userAgent,
      checks: entries
    };
    const text = JSON.stringify(report, null, 2);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => {
      $('atinaDiagHint').textContent = 'Relatório copiado. Podes colá-lo na conversa.';
    }).catch(() => fallbackCopy(text));
    else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    const area = document.createElement('textarea'); area.value = text; panel.append(area); area.select();
    try { document.execCommand('copy'); $('atinaDiagHint').textContent = 'Relatório copiado.'; }
    catch (_) { $('atinaDiagHint').textContent = 'Não foi possível copiar automaticamente. Seleciona o texto e copia.'; }
    area.remove();
  }
  window.addEventListener('error', event => {
    const target = event.target;
    if (target && target !== window) record('resource-error', target.tagName || 'Recurso', target.src || target.href || 'Falha ao carregar recurso', 'ERRO');
    else record('javascript-error', 'JavaScript', (event.message || 'Erro sem mensagem') + ' · ' + (event.filename || '') + ':' + (event.lineno || 0), 'ERRO');
  }, true);
  window.addEventListener('unhandledrejection', event => {
    const reason = event.reason;
    record('promise-error', 'Promise rejeitada', reason?.message || reason || 'Sem detalhe', 'ERRO');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setup(); run(); }, { once: true });
  else { setup(); run(); }
})();
