const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const admin = fs.readFileSync('administrator.html', 'utf8');
const diagnostic = fs.readFileSync('admin-diagnostico.html', 'utf8');

test('reports deixam de existir como separador administrativo independente', () => {
  assert.doesNotMatch(admin, /data-admin-tab="reports"|id="reportsPanel"|loadReports|shareReportsWithChatGPT/);
  assert.match(admin, /data-admin-tab="diagnostics"/);
});

test('centro de diagnóstico concentra consulta, filtros, seleção e partilha de reports', () => {
  for (const id of ['reportStats', 'reportNicknameFilter', 'reportStatusFilter', 'reportCategoryFilter', 'reportsSelectVisible', 'shareSelectedReports', 'loadErrors', 'reportsList']) {
    assert.match(diagnostic, new RegExp('id="' + id + '"'));
  }
  assert.match(diagnostic, /id="errors" data-panel="errors"/);
  assert.match(diagnostic, /function loadReports\(\)/);
  assert.match(diagnostic, /function renderReports\(\)/);
  assert.match(diagnostic, /shareReportsWithChatGPT\(reports\)/);
});

test('auditoria de código renderiza o grafo depois de construir nós e ligações', () => {
  const built = diagnostic.indexOf('dependencyGraphData={nodes:[...graphNodes.values()],edges:graphEdges};');
  const adjacency = diagnostic.indexOf('const adjacency=new Map();', built);
  const rendered = diagnostic.indexOf('renderDependencyGraph();', built);
  assert.ok(built >= 0 && rendered > built && adjacency > rendered, 'o grafo deve ser desenhado com os dados recém-construídos');
});

test('gestão de reports preserva atualização de estado/notas e remoção confirmada', () => {
  assert.match(diagnostic, /method:"PATCH"/);
  assert.match(diagnostic, /method:"DELETE"/);
  assert.match(diagnostic, /Apagar este report e a screenshot associada\?/);
});

test('scripts inline das duas páginas mantêm sintaxe JavaScript válida', () => {
  for (const html of [admin, diagnostic]) {
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length > 0);
    for (const script of scripts) assert.doesNotThrow(() => new Function(script[1]));
  }
});
