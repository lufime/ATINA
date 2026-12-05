const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const game = fs.readFileSync('index.html', 'utf8');
const admin = fs.readFileSync('administrator.html', 'utf8');
const diagnostics = fs.readFileSync('admin-diagnostico.html', 'utf8');
const globalReport = fs.readFileSync('assets/atina-global-error-report.js', 'utf8');

test('game report supports optional uploaded or directly captured screenshots', () => {
  assert.match(game, /atina-error-reports-submit/);
  assert.match(game, /nickname:getNickname\(\),category:/);
  assert.match(game, /description,screenshot:screenshotPayload/);
  assert.match(game, /atinaSoloReportScreenshot/);
  assert.match(game, /atinaSoloReportCapture/);
  assert.match(game, /getDisplayMedia/);
  assert.match(game, /Capturar screenshot do jogo/);
  assert.match(game, /3\s*\*\s*1024\s*\*\s*1024/);
  assert.match(game, /readAsDataURL\(file\)/);
  assert.match(game, /screenshotPayload\s*=\s*\{content_type:file\.type,base64:/);
  assert.doesNotMatch(game.slice(game.indexOf('setupSoloReportSubmission'), game.indexOf('const ATINA_PROGRESS_KEY')), /player_id|session_id|room_id|email|ip_address/i);
});

test('successful Solo report automatically resumes the paused clock', () => {
  assert.match(game, /Report enviado com sucesso\. O relógio foi retomado automaticamente/);
  assert.match(game, /atinaSoloReportResume\(true\)/);
  assert.match(game, /atinaSoloReportRemaining/);
});

test('admin report UI previews screenshots and provides guarded deletion', () => {
  assert.match(diagnostics, /data-tab="errors"/);
  assert.match(diagnostics, /id="errors" data-panel="errors"/);
  assert.match(diagnostics, /atina-error-reports-admin/);
  assert.match(diagnostics, /reportNicknameFilter/);
  assert.match(diagnostics, /Guardar alterações/);
  assert.match(diagnostics, /Abrir screenshot em tamanho completo/);
  assert.match(diagnostics, /Apagar report/);
  assert.match(diagnostics, /method:"DELETE"/);
  assert.match(diagnostics, /report\.screenshot_url/);
});

test('admin renders screenshots from signed URLs without requiring the hidden storage path', () => {
  const start = diagnostics.indexOf('function renderReports()');
  const end = diagnostics.indexOf('function messageStatus', start);
  assert.ok(start >= 0 && end > start);
  const render = diagnostics.slice(start, end);
  assert.match(render, /if\(report\.screenshot_url\)/);
  assert.match(render, /else if\(report\.screenshot_error\)/);
  assert.doesNotMatch(render, /report\.screenshot_path/);
  assert.match(render, /Ilustração de screenshot em falta/);
});

test('report contents are rendered through textContent and DOM nodes', () => {
  const start = diagnostics.indexOf('function renderReports()');
  const end = diagnostics.indexOf('function messageStatus', start);
  assert.ok(start >= 0 && end > start);
  const render = diagnostics.slice(start, end);
  assert.match(render, /desc\.textContent=report\.description/);
  assert.match(render, /title\.textContent=/);
  assert.match(render, /image\.src=report\.screenshot_url/);
  assert.doesNotMatch(render, /innerHTML.*report\.(nickname|description|internal_note)/);
});

test('screenshot capture handles unsupported browsers, enforces size, and stops media tracks', () => {
  const capture = game.slice(game.indexOf('const captureButton=$("atinaSoloReportCapture")'), game.indexOf('remove?.addEventListener', game.indexOf('const captureButton=$("atinaSoloReportCapture")')));
  assert.match(capture, /getDisplayMedia/);
  assert.match(capture, /track/);
  assert.match(capture, /blob\.size>ATINA_REPORT_SCREENSHOT_MAX_BYTES/);
  assert.match(capture, /stream\?\.getTracks\(\)\.forEach\(track=>track\.stop\(\)\)/);
  assert.match(capture, /canvas\.toBlob/);
  assert.match(capture, /catch\(error\)/);
});
test('clock resumes only after successful report and failed submission keeps description', () => {
  const start=game.indexOf('form.addEventListener(\'submit\',async event=>');
  const end=game.indexOf('});\n})();',start);
  assert.ok(start>=0&&end>start);
  const submitFlow=game.slice(start,end);
  assert.match(submitFlow,/if\(!response\.ok\|\|!data\.success\)throw/);
  assert.match(submitFlow,/atinaSoloReportResume\(true\)/);
  assert.match(submitFlow,/catch\(error\)/);
  assert.doesNotMatch(submitFlow,/catch\(error\)[\s\S]*atinaSoloReportResume\(true\)/);
  assert.match(submitFlow,/finally\{submit\.disabled=false;/);
});
test('embedded JavaScript scripts parse without syntax errors', () => {
  for (const [html, filename] of [[admin, 'administrator-inline.js'], [diagnostics, 'diagnostics-inline.js']]) {
    let cursor = 0;
    let parsed = 0;
    while (true) {
      const opening = html.indexOf('<script', cursor);
      if (opening < 0) break;
      const tagEnd = html.indexOf('>', opening);
      const closing = html.indexOf('</script>', tagEnd + 1);
      assert.ok(tagEnd >= 0 && closing > tagEnd, 'script tags should be well formed');
      const attributes = html.slice(opening, tagEnd + 1).toLowerCase();
      const source = html.slice(tagEnd + 1, closing);
      cursor = closing + 9;
      if (attributes.includes(' src=') || attributes.includes(' type="application/json"') || attributes.includes(" type='application/json'")) continue;
      if (!source.trim()) continue;
      assert.doesNotThrow(() => new vm.Script(source, { filename }), 'inline script should parse');
      parsed++;
    }
    assert.ok(parsed > 0, 'expected inline JavaScript in ' + filename);
  }
});


test('global report screenshot remove action is hidden until a valid preview loads', () => {
  assert.match(globalReport, /id="atinaGlobalReportRemoveScreenshot" hidden/);
  assert.match(globalReport, /function clearImage\(\)[\s\S]*atinaGlobalReportRemoveScreenshot'\)\.hidden=true/);
  assert.match(globalReport, /preview\.onload=\(\)=>\{preview\.hidden=false;\$\('atinaGlobalReportRemoveScreenshot'\)\.hidden=false/);
  assert.match(globalReport, /preview\.onerror=\(\)=>\{preview\.hidden=true;\$\('atinaGlobalReportRemoveScreenshot'\)\.hidden=true/);
});


test('global report preview CSS respects the hidden attribute', () => {
  assert.match(globalReport, /#atinaGlobalReportPreview:not\(\[hidden\]\)\{display:block/);
  assert.doesNotMatch(globalReport, /#atinaGlobalReportPreview\{display:block/);
});


test('global report explains native screenshot attachment on mobile browsers', () => {
  assert.match(globalReport, /captura direta do ecrã não é suportada neste navegador móvel/i);
  assert.match(globalReport, /screenshot com os botões do iPhone\/Android/i);
  assert.match(globalReport, /anexa-a através de Escolher ficheiro/i);
});

test('ChatGPT report sharing performs preliminary analysis before sharing analysis and source files', () => {
  assert.doesNotMatch(globalReport, /atinaGlobalReportShare|Partilhar com o ChatGPT|navigator\\.share|shareData\\.files/);
  const start = diagnostics.indexOf('function renderReports()');
  const end = diagnostics.indexOf('function messageStatus', start);
  assert.ok(start >= 0 && end > start);
  const render = diagnostics.slice(start, end);
  const shareStart = diagnostics.indexOf('async function shareReportsWithChatGPT');
  const shareEnd = diagnostics.indexOf('function updateReportSelectionUI', shareStart);
  assert.ok(shareStart >= 0 && shareEnd > shareStart);
  const share = diagnostics.slice(shareStart, shareEnd);
  assert.match(render, /Partilhar com ChatGPT/);
  for (const expected of [
    'ATINA-analise-preliminar-reports.txt',
    'Resumo por categoria',
    'Triagem individual',
    'Esta é uma triagem automática',
    'A análise preliminar já foi realizada',
    'navigator.canShare({ files })',
    'new File([analysisText]',
    'new File([reportText]',
    'type: "text/plain"',
    'navigator.share({',
    'text: context,',
    'files',
    'Stage 2: invoke native file sharing synchronously',
    'files.forEach(file =>',
    'anexa primeiro ATINA-analise-preliminar-reports.txt'
  ]) assert.ok(share.includes(expected), 'missing share behavior: ' + expected);
  assert.doesNotMatch(share, /await\\s+fetch/);
  assert.match(diagnostics, /id="reportsSelectVisible"/);
  assert.match(diagnostics, /id="shareSelectedReports"/);
  assert.match(diagnostics, /Selecionar este report/);
  assert.match(render, /Apagar report/);
  assert.ok(render.includes("card.appendChild(desc)"));
});
