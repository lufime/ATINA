const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

test('centro apresenta uma ação única para executar a análise integral', () => {
  assert.match(html, /class="workspace-shell"/);
  assert.match(html, /class="sidebar"/);
  assert.match(html, /class="overview-strip"/);
  assert.match(html, /id="runFullAudit"[^>]*>▶ Executar análise integral/);
  assert.match(html, /id="fullAuditStages"/);
  assert.match(html, /data-stage="diagnosis"/);
  assert.match(html, /data-stage="code"/);
  assert.match(html, /data-stage="functional"/);
  assert.match(html, /id="fullAuditStatus"/);
});

test('análise integral executa diagnóstico, código e funcional por esta ordem', () => {
  const start = html.indexOf('async function runFullAudit()');
  const end = html.indexOf("$('runFullAudit').addEventListener", start);
  assert.ok(start >= 0 && end > start, 'função e ligação do controlo encontradas');
  const runner = html.slice(start, end);
  const diagnosis = runner.indexOf('await stage.run()');
  assert.ok(diagnosis >= 0);
  assert.match(runner, /id:'diagnosis',label:'Diagnóstico do ambiente',run:runDiagnosis/);
  assert.match(runner, /id:'code',label:'Auditoria profunda de código',run:runCodeAudit/);
  assert.match(runner, /id:'functional',label:'Auditoria funcional do site',run:runFunctionalAudit/);
  assert.ok(runner.indexOf("$('makePlan').click()") > diagnosis, 'o plano é gerado depois das auditorias');
  assert.match(runner, /setFullAuditStage\(stage\.id,'running','Em execução…'\)/);
  assert.match(runner, /setFullAuditStage\(stage\.id,'done','Concluída'\)/);
  assert.match(runner, /setFullAuditStage\(stage\.id,'failed','Execução por concluir'\)/);
  assert.match(runner, /if\(failed\)/, 'resumos com zero falhas não devem ser tratados como interrupção');
  assert.match(runner, /finally\s*\{\s*button\.disabled=false;/);
});

test('a análise integral não executa SQL nem operações de escrita', () => {
  const start = html.indexOf('async function runFullAudit()');
  const end = html.indexOf("$('runFullAudit').addEventListener", start);
  const runner = html.slice(start, end);
  assert.doesNotMatch(runner, /fetch\s*\(|\.insert\s*\(|\.update\s*\(|\.delete\s*\(|runSecurityAudit/);
  assert.match(html, /consulta SQL exclusivamente de leitura\. Não executa SQL, não altera permissões, funções, políticas, configurações Auth ou dados de produção/);
});

test('script principal mantém sintaxe JavaScript válida', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0);
  assert.doesNotThrow(() => new Function(scripts[scripts.length - 1][1]));
});
