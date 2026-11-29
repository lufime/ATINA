/* ATINA — diagnóstico móvel e de arranque.
 * Ativar com ?atina_runtime_diag=1. Só leitura: não inicia partidas nem altera dados.
 */
(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  if (params.get('atina_runtime_diag') !== '1') return;

  const KEY = 'atinaRuntimeDiagnosticReportV2';
  const EARLY_ERROR_KEY = 'atinaRuntimeDiagnosticV1';
  const entries = [];
  const startedAt = performance.now();
  let panel, results, summary, hint;
  const $ = id => document.getElementById(id);
  const clean = (value, max = 900) => String(value == null ? '' : value)
    .replace(/[\\r\\n]+/g, ' ')
    .replace(/(bearer\\s+)[a-z0-9._~+\\/-]+/ig, '$1[redigido]')
    .replace(/((?:token|apikey|api_key|secret|password|authorization)=)[^&\\s]+/ig, '$1[redigido]')
    .slice(0, max);

  function record(type, label, detail, status = 'INFO') {
    entries.push({ time: new Date().toISOString(), type, label, detail: clean(detail), status });
    try { localStorage.setItem(KEY, JSON.stringify(entries.slice(-80))); } catch (_) {}
    render();
  }
  function addRow(item) {
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:minmax(105px,.8fr) minmax(0,2fr) auto;gap:8px;padding:8px 0;border-bottom:1px solid #34485d;font:12px/1.45 system-ui;color:#e8eef5;overflow-wrap:anywhere';
    const name = document.createElement('strong');
    const detail = document.createElement('span');
    const state = document.createElement('b');
    name.textContent = item.label;
    detail.textContent = item.detail || '—';
    state.textContent = item.status;
    state.style.color = item.status === 'OK' ? '#70d6a2' : item.status === 'AVISO' ? '#f0c36b' : item.status === 'ERRO' ? '#ff8e8e' : '#aebfd1';
    row.append(name, detail, state);
    return row;
  }
  function render() {
    if (!results) return;
    results.replaceChildren(...entries.map(addRow));
    const bad = entries.filter(x => x.status === 'ERRO').length;
    const warn = entries.filter(x => x.status === 'AVISO').length;
    summary.textContent = bad ? bad + ' erro(s) · ' + warn + ' aviso(s)' : warn ? warn + ' aviso(s) · sem erros críticos detetados' : 'Verificações concluídas';
    summary.style.color = bad ? '#ff8e8e' : warn ? '#f0c36b' : '#70d6a2';
  }
  function setup() {
    if ($('atinaDiagPanel')) return;
    const style = document.createElement('style');
    style.textContent = '#atinaDiagPanel{position:fixed;z-index:2147483000;inset:10px;max-width:780px;margin:auto;max-height:calc(100dvh - 20px);overflow:auto;background:#101f30;color:#f4f7fb;border:1px solid #60758a;border-radius:16px;padding:15px;box-shadow:0 16px 60px #000b;font:14px system-ui}#atinaDiagPanel button{border:1px solid #60758a;border-radius:9px;padding:10px 12px;background:#203b55;color:white;font-weight:700}#atinaDiagPanel .diag-actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}#atinaDiagPanel h2{margin:0 0 6px;font-size:20px}#atinaDiagPanel p{font-size:12px;color:#bdcbd8;line-height:1.45}#atinaDiagPanel .diag-actions button{min-height:42px}';
    document.head.append(style);
    panel = document.createElement('section');
    panel.id = 'atinaDiagPanel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Diagnóstico do ATINA');
    const title = document.createElement('h2');
    title.textContent = 'Diagnóstico do ATINA';
    const intro = document.createElement('p');
    intro.textContent = 'Diagnóstico da própria página do jogo: ecrã, scripts, erros e eventos reais do arranque. Inicia uma partida Solo para registar a chamada ao servidor e a apresentação do primeiro desafio. Não altera dados, sessões ou pontuações.';
    summary = document.createElement('div');
    summary.style.cssText = 'font-weight:800;margin:10px 0';
    const actions = document.createElement('div');
    actions.className = 'diag-actions';
    const runButton = document.createElement('button');
    runButton.textContent = 'Executar novamente';
    runButton.onclick = run;
    const copyButton = document.createElement('button');
    copyButton.textContent = 'Copiar relatório';
    copyButton.onclick = copyReport;
    const closeButton = document.createElement('button');
    closeButton.textContent = 'Fechar';
    closeButton.onclick = () => panel.remove();
    actions.append(runButton, copyButton, closeButton);
    results = document.createElement('div');
    hint = document.createElement('p');
    hint.textContent = 'Envia o relatório copiado para analisar o problema. Valores de tokens e palavras-passe são ocultados.';
    panel.append(title, intro, summary, actions, results, hint);
    document.body.append(panel);
  }
  function check(label, condition, detail, warning = false) {
    record('check', label, detail, condition ? 'OK' : warning ? 'AVISO' : 'ERRO');
  }
  function inspectElement(id) {
    const el = $(id);
    if (!el) {
      check('Elemento #' + id, false, 'Não existe no documento');
      return;
    }
    const css = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const visible = !el.hidden && !el.classList.contains('hidden') && css.display !== 'none' && css.visibility !== 'hidden' && Number(css.opacity) > 0 && rect.width > 0 && rect.height > 0;
    check('Visibilidade #' + id, visible,
      'hidden=' + el.hidden + '; display=' + css.display + '; visibility=' + css.visibility +
      '; opacity=' + css.opacity + '; área=' + Math.round(rect.width) + '×' + Math.round(rect.height) +
      '; posição=' + Math.round(rect.left) + ',' + Math.round(rect.top) +
      '; texto=' + clean(el.innerText || el.textContent || '', 180), true);
    if (id === 'home' || id === 'game') {
      const children = Array.from(el.children);
      const shown = children.filter(child => {
        const c = getComputedStyle(child), r = child.getBoundingClientRect();
        return !child.hidden && !child.classList.contains('hidden') && c.display !== 'none' && c.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      }).length;
      record('layout', 'Filhos visíveis de #' + id, shown + '/' + children.length + '; scrollHeight=' + el.scrollHeight + '; clientHeight=' + el.clientHeight, shown ? 'OK' : 'AVISO');
    }
  }
  function run() {
    entries.length = 0;
    record('info', 'URL analisado', location.href);
    record('info', 'Navegador', navigator.userAgent);
    record('info', 'Viewport', innerWidth + '×' + innerHeight + '; DPR=' + devicePixelRatio + '; orientação=' + (innerWidth > innerHeight ? 'horizontal' : 'vertical'));
    record('info', 'Estado do documento', document.readyState + '; tempo desde início do diagnóstico=' + Math.round(performance.now() - startedAt) + ' ms');
    record('info', 'Hash pedido', location.hash || '(sem hash)');
    record('info', 'Release pedida', params.get('atina-release') || '(não indicada)');
    check('Biblioteca Supabase', !!window.supabase?.createClient, 'window.supabase.createClient carregada', true);
    ['screen','showHomePage','start','submit','atinaServerRpc','networkRestoreSession'].forEach(name =>
      check('Função ' + name, typeof window[name] === 'function', 'typeof window.' + name + '=' + typeof window[name], true));
    ['home','game','result','rankingPage'].forEach(inspectElement);
    const root = document.querySelector('body > .wrap');
    if (root) {
      const c = getComputedStyle(root), r = root.getBoundingClientRect();
      check('Contentor principal .wrap', c.visibility === 'visible' && c.display !== 'none' && r.width > 0 && r.height > 0,
        'visibility=' + c.visibility + '; display=' + c.display + '; dimensão=' + Math.round(r.width) + '×' + Math.round(r.height) +
        '; html classes=' + document.documentElement.className, true);
    } else check('Contentor principal .wrap', false, 'body > .wrap não encontrado');
    check('Transição de arranque', document.documentElement.classList.contains('atina-ready') && !document.documentElement.classList.contains('atina-booting'),
      'html.class=' + document.documentElement.className, true);
    const active = ['home','game','result','rankingPage'].filter(id => {
      const el = $(id); return el && !el.hidden && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
    });
    record('state', 'Ecrãs ativos', active.join(', ') || 'Nenhum', active.length ? 'OK' : 'ERRO');
    const scripts = Array.from(document.scripts).filter(s => s.src);
    scripts.forEach(s => {
      const url = new URL(s.src, location.href);
      const resource = performance.getEntriesByName(url.href).at(-1);
      record('resource', url.pathname, resource ? 'transferido=' + (resource.transferSize || 0) + ' bytes; duração=' + Math.round(resource.duration) + ' ms' : 'Sem entrada de desempenho (cache ou recurso não observado)', resource ? 'OK' : 'AVISO');
    });
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
      record('storage', 'Armazenamento local', 'Acesso permitido; ' + keys.length + ' chaves. Valores não são recolhidos.', 'OK');
    } catch (e) { record('storage', 'Armazenamento local', e.message, 'ERRO'); }
    try {
      const early = JSON.parse(localStorage.getItem(EARLY_ERROR_KEY) || '[]');
      const captured = Array.isArray(early) ? early.filter(x => x && (x.type === 'javascript-error' || x.type === 'unhandled-rejection' || x.type === 'resource-error')) : [];
      if (captured.length) captured.forEach(x => record('early-error', x.type, [x.message, x.file, x.line, x.stack].filter(Boolean).join(' · '), 'ERRO'));
      else record('early-error', 'Erros antes do diagnóstico', 'Nenhum erro registado pelo monitor inicial do documento', 'OK');
    } catch (_) {}
    const runtime = readRuntimeEvents();
    if (runtime.length) {
      runtime.forEach((event, index) => {
        const detail = Object.keys(event).filter(key => key !== 'time' && key !== 'type')
          .map(key => key + '=' + clean(event[key], 500)).join('; ');
        record('runtime', 'Execução ' + (index + 1) + ': ' + (event.type || 'evento') + (event.stage ? ' / ' + event.stage : ''),
          (event.time || '') + (detail ? ' · ' + detail : ''), event.type === 'failure' || event.type === 'javascript-error' || event.type === 'unhandled-rejection' ? 'ERRO' : 'INFO');
      });
    } else {
      record('runtime', 'Eventos da partida', 'Ainda não há eventos. Inicia uma partida Solo e executa novamente o diagnóstico nesta página.', 'AVISO');
    }
    record('info', 'Duração da análise', Math.round(performance.now() - startedAt) + ' ms');
  }
  function readRuntimeEvents() {
    try {
      const stored = JSON.parse(localStorage.getItem(EARLY_ERROR_KEY) || '[]');
      if (!Array.isArray(stored)) return [];
      return stored.slice(-30).map(event => {
        const safe = {};
        Object.keys(event || {}).forEach(key => {
          const value = event[key];
          safe[key] = typeof value === 'string' ? clean(value, 1600) :
            value && typeof value === 'object' ? clean(JSON.stringify(value), 1600) : value;
        });
        return safe;
      });
    } catch (_) { return []; }
  }
  function reportObject() {
    return {
      generated_at: new Date().toISOString(),
      page: location.href,
      user_agent: navigator.userAgent,
      viewport: { width: innerWidth, height: innerHeight, device_pixel_ratio: devicePixelRatio },
      checks: entries,
      runtime_events: readRuntimeEvents()
    };
  }
  async function copyReport() {
    const text = JSON.stringify(reportObject(), null, 2);
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else throw new Error('Clipboard API indisponível');
      hint.textContent = 'Relatório copiado. Cola-o na conversa.';
    } catch (_) {
      const area = document.createElement('textarea');
      area.value = text; panel.append(area); area.select();
      try { document.execCommand('copy'); hint.textContent = 'Relatório copiado. Cola-o na conversa.'; }
      catch (e) { hint.textContent = 'Não foi possível copiar automaticamente. Seleciona o texto e copia.'; }
      area.remove();
    }
  }
  // O listener é instalado assim que este script começa; o monitor inline do head
  // também guarda os erros ocorridos antes de os scripts deferidos serem executados.
  window.addEventListener('error', event => {
    const target = event.target;
    if (target && target !== window) record('resource-error', target.tagName || 'Recurso', target.src || target.href || 'Falha ao carregar recurso', 'ERRO');
    else record('javascript-error', 'JavaScript', (event.message || event.error?.message || 'Erro sem detalhe') + ' · ' + (event.filename || '') + ':' + (event.lineno || 0) + ':' + (event.colno || 0) + ' · ' + (event.error?.stack || ''), 'ERRO');
  }, true);
  window.addEventListener('unhandledrejection', event => {
    const reason = event.reason;
    record('unhandled-rejection', 'Promise rejeitada', reason?.stack || reason?.message || reason || 'Sem detalhe', 'ERRO');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setup(); run(); }, { once: true });
  else { setup(); run(); }
})();
