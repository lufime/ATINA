const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const source = fs.readFileSync('assets/atina-global-error-report.js', 'utf8');

test('transversal report component is mounted in the game entry page', () => {
  assert.match(html, /assets\/atina-global-error-report\.js/);
  assert.match(source, /atinaGlobalReportButton/);
  assert.match(source, /role="dialog"/);
  assert.match(source, /gameContext\(\)/);
  assert.match(source, /contextText\(ctx\)/);
  assert.match(source, /c\.question/);
  assert.match(source, /c\.clues/);
  assert.match(source, /ctx\.question\?'Desafio: '\+ctx\.question/);
  assert.match(source, /ctx\.clues\?'Pistas visíveis: '\+ctx\.clues/);
  assert.match(source, /game_area:ctx\.screen\+' · '\+ctx\.mode/);
});

test('report is available globally and offers screenshot upload/capture', () => {
  assert.match(source, /position:fixed/);
  assert.match(source, /image\/png,image\/jpeg,image\/webp/);
  assert.match(source, /getDisplayMedia/);
  assert.match(source, /3\*1024\*1024/);
  assert.match(source, /stream\?\.getTracks\(\)\.forEach\(t=>t\.stop\(\)\)/);
  assert.match(source, /screenshot\s*\}\)/);
});

test('visual reports require an attached screenshot before submission', () => {
  assert.ok(source.includes("$('atinaGlobalReportCategory').value==='visual'&&!screenshot"));
  assert.match(source, /Para reportar um problema Visual, anexa uma screenshot antes de enviar/);
});

test('report modal waits for the authoritative pause and releases only its own lease', () => {
  assert.match(source, /await bridge\?\.pauseReportGame\?\.\(\)/);
  assert.match(source, /await bridge\?\.resumeReportGame\?\.\(pauseKind,reportSubmitted\)/);
  assert.match(source, /pauseHeartbeat=setInterval/);
  assert.match(source, /heartbeatReportGame/);
  assert.match(source, /Mantém o reporte aberto e tenta novamente/);
  assert.match(source, /setTimeout\(\(\)=>close\(true\),500\)/);\n  assert.match(source, /close\(false\)/);\n  assert.match(source, /reportWasSubmitted=true/);
});

test('submission preserves text on failure and uses the existing report endpoint', () => {
  assert.match(source, /atina-error-reports-submit/);
  assert.match(source, /description,game_area:ctx\.screen/);
  assert.match(source, /catch\(err\).*Falha no envio/s);
  assert.match(source, /user.length<20/);
});

test('component script parses and HTML closes the style/body/html tags', () => {
  assert.doesNotThrow(() => new vm.Script(source, {filename:'atina-global-error-report.js'}));
  assert.match(html, /<\/style>[\s\S]*<script src="\.\/assets\/atina-global-error-report\.js(?:\?[^"]*)?"><\/script>[\s\S]*<\/body>\s*<\/html>/);
});
