/* ATINA — diagnóstico global da aplicação.
 * Ativar com ?atina_diagnostico=1 (ou ?atina_runtime_diag=1).
 * Apenas leitura: nunca clica em controlos, envia formulários, inicia jogos ou altera dados.
 */
(function () {
  'use strict';
  const qs = new URLSearchParams(location.search);
  if (qs.get('atina_diagnostico') !== '1' && qs.get('atina_runtime_diag') !== '1') return;
  const findings = [];
  const now = () => new Date().toISOString();
  const safe = (v, n = 700) => String(v == null ? '' : v)
    .replace(/(bearer\\s+)[a-z0-9._~+\\/-]+/ig, '$1[oculto]')
    .replace(/((?:token|apikey|api_key|secret|password|authorization)=)[^&\\s]+/ig, '$1[oculto]')
    .replace(/[\\r\\n]+/g, ' ').slice(0, n);
  const add = (area, item, status, detail, severity) => findings.push({
    time: now(), area, item, status, severity: severity || status, detail: safe(detail)
  });
  const isVisible = el => {
    if (!el || el.hidden || el.getAttribute('aria-hidden') === 'true') return false;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 && r.width > 0 && r.height > 0;
  };
  const panel = document.createElement('aside');
  panel.id = 'atina-global-diagnostic';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Diagnóstico global ATINA');
  panel.innerHTML = '<header><div><strong>ATINA · Diagnóstico global</strong><small id="atina-diag-subtitle">A verificar páginas, código, ligações e serviços…</small></div><button type="button" data-action="close" aria-label="Fechar">×</button></header><nav><button type="button" data-action="all">Diagnóstico completo</button><button type="button" data-action="links">Ligações</button><button type="button" data-action="pages">Páginas e controlos</button><button type="button" data-action="export">Copiar relatório</button></nav><div class="atina-diag-summary" id="atina-diag-summary"></div><div class="atina-diag-filters"><button type="button" data-filter="ALL">Tudo</button><button type="button" data-filter="ERRO">Erros</button><button type="button" data-filter="AVISO">Avisos</button><button type="button" data-filter="OK">OK</button></div><main id="atina-diag-results" aria-live="polite"></main><footer>Modo só de leitura. Controlos e formulários nunca são acionados automaticamente. Alguns testes exigem validação manual.</footer>';
  const style = document.createElement('style');
  style.textContent = '#atina-global-diagnostic{position:fixed;z-index:2147483647;inset:8px;max-width:900px;margin:auto;max-height:calc(100dvh - 16px);overflow:hidden;display:flex;flex-direction:column;background:#0c1928;color:#f2f6fa;border:1px solid #68809a;border-radius:16px;box-shadow:0 20px 70px #000c;font:14px system-ui}#atina-global-diagnostic header{display:flex;justify-content:space-between;align-items:center;padding:14px;border-bottom:1px solid #344a60}#atina-global-diagnostic header strong{display:block;font-size:18px}#atina-global-diagnostic small,#atina-global-diagnostic footer{display:block;color:#b6c5d5;font-size:11px;line-height:1.45}#atina-global-diagnostic button{border:1px solid #526b84;background:#1a344d;color:#fff;border-radius:8px;padding:9px 11px;font-weight:700;cursor:pointer}#atina-global-diagnostic nav,#atina-global-diagnostic .atina-diag-filters{display:flex;gap:7px;flex-wrap:wrap;padding:10px 12px}#atina-global-diagnostic nav button{font-size:12px}#atina-global-diagnostic .atina-diag-summary{padding:4px 13px 9px;font-weight:800}#atina-global-diagnostic main{overflow:auto;padding:0 12px 12px;min-height:0}#atina-global-diagnostic .diag-row{padding:9px 2px;border-bottom:1px solid #293e52;display:grid;grid-template-columns:78px minmax(0,1fr) auto;gap:8px;align-items:start;font-size:12px;line-height:1.4;overflow-wrap:anywhere}#atina-global-diagnostic .diag-row b{color:#dce8f3}#atina-global-diagnostic .diag-row em{font-style:normal;font-weight:800}#atina-global-diagnostic .diag-row[data-status="OK"] em{color:#78d6a5}#atina-global-diagnostic .diag-row[data-status="AVISO"] em{color:#f3c66d}#atina-global-diagnostic .diag-row[data-status="ERRO"] em{color:#ff8888}#atina-global-diagnostic footer{padding:10px 13px;border-top:1px solid #344a60}#atina-global-diagnostic [data-action="close"]{font-size:22px;padding:2px 10px}';
  document.head.append(style);
  (document.body || document.documentElement).append(panel);
  const results = panel.querySelector('#atina-diag-results');
  const summary = panel.querySelector('#atina-diag-summary');
  let activeFilter = 'ALL';
  function draw() {
    const counts = { OK: 0, AVISO: 0, ERRO: 0, INFO: 0 };
    findings.forEach(x => counts[x.status] = (counts[x.status] || 0) + 1);
    summary.textContent = counts.ERRO + ' erros · ' + counts.AVISO + ' avisos · ' + counts.OK + ' verificações OK · ' + counts.INFO + ' informativos';
    results.replaceChildren();
    findings.filter(x => activeFilter === 'ALL' || x.status === activeFilter).forEach(x => {
      const row = document.createElement('div'); row.className = 'diag-row'; row.dataset.status = x.status;
      const area = document.createElement('b'); area.textContent = x.area;
      const detail = document.createElement('span'); detail.textContent = x.item + ' — ' + x.detail;
      const status = document.createElement('em'); status.textContent = x.status;
      row.append(area, detail, status); results.append(row);
    });
  }
  function clear() { findings.length = 0; }
  function testLinks() {
    clear();
    const anchors = Array.from(document.querySelectorAll('a[href]'));
    let invalid = 0;
    anchors.forEach((a, i) => {
      const raw = a.getAttribute('href') || '';
      let u;
      try { u = new URL(raw, location.href); } catch (_) { invalid++; add('Ligações', 'Link ' + (i + 1), 'ERRO', 'URL inválido: ' + raw); return; }
      const ok = ['http:', 'https:', 'mailto:', 'tel:', 'sms:'].includes(u.protocol) || raw.startsWith('#');
      if (!ok || (u.origin === location.origin && !raw.startsWith('#') && !u.pathname)) {
        invalid++; add('Ligações', 'Link ' + (i + 1), 'ERRO', raw + ' — protocolo ou destino inválido');
      } else add('Ligações', 'Link ' + (i + 1), 'OK', (a.innerText || a.getAttribute('aria-label') || 'Sem texto') + ' → ' + u.origin + u.pathname + u.hash);
    });
    add('Ligações', 'Resumo de links', invalid ? 'AVISO' : 'OK', anchors.length + ' links analisados; ' + invalid + ' com formato inválido. Destinos externos não foram visitados.');
    const resources = performance.getEntriesByType('resource');
    resources.filter(r => r.responseStatus >= 400).forEach(r => add('Rede', 'Recurso HTTP ' + r.responseStatus, 'ERRO', r.name));
    if (!resources.some(r => r.responseStatus >= 400)) add('Rede', 'Erros HTTP observáveis', 'INFO', 'Nenhuma resposta HTTP >= 400 exposta pela Performance API. Isto não prova que todos os destinos funcionam.');
    draw();
  }
  function testPages() {
    clear();
    const ids = new Map();
    document.querySelectorAll('[id]').forEach(el => ids.set(el.id, (ids.get(el.id) || 0) + 1));
    let dup = 0;
    ids.forEach((n, id) => { if (n > 1) { dup++; add('HTML', 'ID duplicado', 'ERRO', '#' + id + ' aparece ' + n + ' vezes'); } });
    add('HTML', 'IDs duplicados', dup ? 'ERRO' : 'OK', dup ? dup + ' identificadores repetidos' : ids.size + ' IDs únicos');
    const sections = Array.from(document.querySelectorAll('main, [role="main"], section[id], [data-page], .page'));
    add('Páginas', 'Estruturas de página', 'INFO', sections.length + ' regiões candidatas encontradas');
    sections.forEach((el, i) => {
      const id = el.id || el.getAttribute('data-page') || el.tagName.toLowerCase() + '-' + (i + 1);
      const vis = isVisible(el);
      add('Páginas', id, vis ? 'OK' : 'INFO', (vis ? 'Visível' : 'Oculta/inativa') + '; dimensão ' + Math.round(el.getBoundingClientRect().width) + '×' + Math.round(el.getBoundingClientRect().height));
    });
    const controls = Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"], [role="button"]'));
    let unnamed = 0, disabled = 0;
    controls.forEach((el, i) => {
      const name = (el.innerText || el.value || el.getAttribute('aria-label') || el.title || '').trim();
      if (!name) { unnamed++; add('Controlos', 'Controlo sem nome', 'AVISO', el.tagName + ' #' + (el.id || (i + 1))); }
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') disabled++;
    });
    add('Controlos', 'Resumo de botões', unnamed ? 'AVISO' : 'OK', controls.length + ' controlos; ' + disabled + ' desativados; ' + unnamed + ' sem nome acessível. Não foram clicados.');
    const forms = Array.from(document.forms);
    forms.forEach((f, i) => add('Formulários', f.id || 'Formulário ' + (i + 1), 'INFO', f.method.toUpperCase() + ' ' + (f.action || location.href) + '; ' + f.elements.length + ' campos. Não submetido.'));
    draw();
  }
  function scanModeFlows() {
    const candidates = Array.from(document.querySelectorAll(
      '.tile,[data-mode],[data-game-mode],[data-action*="game" i],button[id*="solo" i],button[id*="online" i],button[id*="network" i],button[id*="team" i]'
    ));
    const seen = new Set();
    let count = 0;
    candidates.forEach((el, i) => {
      const label = (el.innerText || el.getAttribute('aria-label') || el.title || el.id || '').trim().replace(/\\s+/g, ' ').slice(0, 140);
      const key = (el.id || '') + '|' + label;
      if (seen.has(key)) return;
      seen.add(key); count++;
      const attrs = ['data-mode','data-game-mode','data-action','aria-controls','onclick','href']
        .map(name => {
          const value = el.getAttribute(name);
          return value ? name + '=' + safe(value, 180) : '';
        }).filter(Boolean).join('; ');
      const status = el.disabled ? 'AVISO' : (attrs || el.id) ? 'INFO' : 'AVISO';
      add('Modos de jogo', label || 'Entrada ' + (i + 1), status,
        'elemento=' + el.tagName.toLowerCase() + '; id=' + (el.id || '(sem id)') +
        '; visível=' + isVisible(el) + '; ligação/ação declarada=' + (attrs || 'não identificada') +
        '; classe=' + safe(el.className || '', 180));
    });
    add('Modos de jogo', 'Inventário de entradas', count ? 'OK' : 'AVISO',
      count + ' elementos candidatos encontrados. A presença de um botão não confirma que o fluxo completo funciona.');
    const actions = Array.from(document.querySelectorAll('[onclick], [data-action], [data-target], [aria-controls]'));
    add('Fluxos', 'Controlos com destino declarado', actions.length ? 'INFO' : 'AVISO',
      actions.length + ' elementos declaram onclick/data-action/data-target/aria-controls. Listeners adicionados por JavaScript não são inspecionáveis com fiabilidade.');
    const pages = Array.from(document.querySelectorAll('[id]'))
      .filter(el => /page|screen|lobby|game|result|ranking|profile|friend|setting|category/i.test(el.id));
    add('Fluxos', 'Regiões com nomes de página', pages.length ? 'INFO' : 'AVISO',
      pages.map(el => '#' + el.id + (isVisible(el) ? ' (visível)' : ' (oculta)')).slice(0, 80).join(', ') || 'Nenhuma região identificada');
  }
  function testAll() {
    clear();
    add('Ambiente', 'Página', 'INFO', location.origin + location.pathname + location.hash);
    add('Ambiente', 'Browser / ecrã', 'INFO', navigator.userAgent + ' · ' + innerWidth + '×' + innerHeight + ' · DPR ' + devicePixelRatio);
    add('Ambiente', 'Ligação', navigator.onLine ? 'OK' : 'AVISO', navigator.onLine ? 'Browser indica ligação online' : 'Browser indica offline; pode ser falso positivo');
    add('HTML', 'Documento', document.readyState === 'complete' ? 'OK' : 'AVISO', 'readyState=' + document.readyState);
    const scripts = Array.from(document.scripts);
    const brokenScript = scripts.filter(s => s.src && !performance.getEntriesByName(s.src).length);
    add('Código', 'Scripts', brokenScript.length ? 'AVISO' : 'OK', scripts.length + ' scripts; ' + brokenScript.length + ' sem entrada na Performance API (cache pode explicar)');
    scripts.forEach(s => { if (s.src) add('Código', 'Script', 'INFO', new URL(s.src, location.href).pathname + (s.async ? ' · async' : '') + (s.defer ? ' · defer' : '')); });
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'));
    add('Código', 'CSS', 'INFO', styles.length + ' folhas/blocos de estilo encontrados');
    const imgs = Array.from(document.images);
    const badImgs = imgs.filter(img => img.complete && img.naturalWidth === 0 && img.src);
    add('Media', 'Imagens', badImgs.length ? 'ERRO' : 'OK', imgs.length + ' imagens; ' + badImgs.length + ' carregamentos falhados detetáveis');
    badImgs.forEach(img => add('Media', 'Imagem não carregada', 'ERRO', img.currentSrc || img.src));
    const ids = new Map();
    document.querySelectorAll('[id]').forEach(el => ids.set(el.id, (ids.get(el.id) || 0) + 1));
    const duplicates = [...ids].filter(([,n]) => n > 1);
    duplicates.forEach(([id,n]) => add('HTML', 'ID duplicado', 'ERRO', '#' + id + ' × ' + n));
    add('HTML', 'IDs', duplicates.length ? 'ERRO' : 'OK', ids.size + ' IDs; ' + duplicates.length + ' duplicados');
    const links = Array.from(document.querySelectorAll('a[href]'));
    let badLinks = 0;
    links.forEach(a => { try { const u = new URL(a.getAttribute('href'), location.href); if (!['http:','https:','mailto:','tel:','sms:'].includes(u.protocol) && !a.getAttribute('href').startsWith('#')) throw Error('protocolo'); } catch (_) { badLinks++; add('Ligações', 'Link inválido', 'ERRO', a.getAttribute('href')); } });
    add('Ligações', 'Links', badLinks ? 'ERRO' : 'OK', links.length + ' destinos analisados; ' + badLinks + ' URLs inválidos. Não foi feita navegação externa.');
    const buttons = Array.from(document.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"]'));
    const noName = buttons.filter(b => !(b.innerText || b.value || b.getAttribute('aria-label') || b.title || '').trim());
    add('Controlos', 'Botões e ações', noName.length ? 'AVISO' : 'OK', buttons.length + ' controlos; ' + noName.length + ' sem nome acessível. Não é possível confirmar listeners addEventListener sem acionar o controlo.');
    const forms = Array.from(document.forms);
    add('Formulários', 'Formulários', 'INFO', forms.length + ' formulários encontrados; nenhum foi submetido.');
    const resources = performance.getEntriesByType('resource');
    const failed = resources.filter(r => r.responseStatus >= 400);
    add('Rede', 'Recursos HTTP', failed.length ? 'ERRO' : 'INFO', failed.length ? failed.length + ' respostas HTTP >= 400' : resources.length + ' recursos observados; códigos nem sempre são expostos pelo browser');
    failed.forEach(r => add('Rede', 'HTTP ' + r.responseStatus, 'ERRO', r.name));
    add('Serviços', 'Supabase', window.supabase?.createClient ? 'OK' : 'AVISO', window.supabase?.createClient ? 'Biblioteca cliente presente; não foram feitas operações nem testadas credenciais.' : 'Biblioteca cliente não detetada nesta página.');
    const runtime = (() => { try { return JSON.parse(localStorage.getItem('atinaRuntimeDiagnosticV1') || '[]'); } catch (_) { return []; } })();
    const errs = Array.isArray(runtime) ? runtime.filter(x => /error|failure|rejection/i.test(x.type || '')) : [];
    add('Execução', 'Erros registados', errs.length ? 'ERRO' : 'OK', errs.length + ' eventos de erro guardados no registo ATINA; ' + (Array.isArray(runtime) ? runtime.length : 0) + ' eventos no total');
    errs.slice(-12).forEach(e => add('Execução', e.type || 'Erro', 'ERRO', [e.message,e.file,e.line].filter(Boolean).join(' · ')));
    scanModeFlows();
    add('Limites', 'Testes que exigem interação', 'AVISO', 'Não foram testados logins, compras, submissões, criação de salas, partidas, permissões nem APIs que alterem dados. Esses fluxos exigem testes manuais controlados.');
    draw();
  }
  function report() {
    return {
      tool: 'ATINA Global Diagnostics', version: '1.0.0', generated_at: now(),
      page: location.href.split('?')[0] + (location.hash || ''),
      environment: { user_agent: navigator.userAgent, viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio }, online: navigator.onLine },
      safety: 'No controls clicked; no forms submitted; no writes or authentication requests made.',
      findings
    };
  }
  async function copy() {
    const txt = JSON.stringify(report(), null, 2);
    try { await navigator.clipboard.writeText(txt); }
    catch (_) {
      const ta = document.createElement('textarea'); ta.value = txt; panel.append(ta); ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }
    panel.querySelector('#atina-diag-subtitle').textContent = 'Relatório preparado — cola-o no suporte.';
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.action;
    if (a === 'close') panel.remove();
    if (a === 'all') testAll();
    if (a === 'links') testLinks();
    if (a === 'pages') testPages();
    if (a === 'export') copy();
    if (b.dataset.filter) { activeFilter = b.dataset.filter; draw(); }
  });
  window.addEventListener('error', e => add('Execução', 'Erro JavaScript', 'ERRO', (e.message || 'Erro') + ' · ' + (e.filename || '') + ':' + (e.lineno || 0)));
  window.addEventListener('unhandledrejection', e => add('Execução', 'Promise rejeitada', 'ERRO', e.reason?.message || e.reason || 'Sem detalhe'));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', testAll, { once: true });
  else testAll();
  window.ATINADiagnostics = { run: testAll, links: testLinks, pages: testPages, report };
})();