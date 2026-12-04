const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

test('centro de análise contém um único documento sem código residual', () => {
  assert.equal((html.match(/<!doctype html/gi) || []).length, 1);
  assert.equal((html.match(/<\/html>/gi) || []).length, 1);
  const end = html.toLowerCase().lastIndexOf('</html>');
  assert.ok(end >= 0);
  assert.equal(html.slice(end + 7).trim(), '');
  assert.equal((html.match(/async function runCodeAudit\s*\(/g) || []).length, 1);
});

test('auditoria apresenta sugestões concretas com ficheiro, evidência e excerto', () => {
  for (const id of [
    'correctionSuggestions',
    'correctionPrompt',
    'prepareAllCorrections',
    'copyCorrectionPrompt',
    'downloadCorrectionPrompt'
  ]) assert.ok(html.includes('id="' + id + '"'), 'Elemento em falta: ' + id);
  for (const term of [
    'function correctionAdvice',
    'function buildCorrectionPrompt',
    "correctionPromptText=redactSecrets(String(value||''));",
    'function renderCorrectionSuggestions',
    "correctionSuggestions=[];",
    'hasLine?\'Excerto junto à linha identificada:\':\'Excerto inicial (sem linha determinada):\'',
    'renderCorrectionSuggestions(correctionSuggestions,contents)',
    'SUGESTÕES DE CORREÇÃO BASEADAS EM EVIDÊNCIAS',
    'source.text.split',
    'Não tratar heurísticas como erros confirmados'
  ]) assert.ok(html.includes(term), 'Funcionalidade em falta: ' + term);
});

test('propostas de correção protegem produção e não iniciam publicação', () => {
  for (const term of [
    'Supabase atina-development é PRODUÇÃO',
    'Não utilizar Render.',
    'Não fazer merge, publicar ou iniciar deploy.',
    'Não alterar index.html sem autorização explícita específica.',
    'patch completo e testes de regressão'
  ]) assert.ok(html.includes(term), 'Regra em falta: ' + term);
});

test('o pacote de partilha inclui a proposta de correção preparada', () => {
  assert.ok(html.includes("['Proposta concreta de correção', $('correctionPrompt')?.value]"));
});

test('script principal mantém sintaxe JavaScript válida', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new Function(scripts[0][1]));
});
