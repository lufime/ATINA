const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];

test('centro de análise preserva o documento completo e não contém código residual', () => {
  assert.equal((html.match(/<!doctype html/gi) || []).length, 1);
  assert.equal((html.match(/<\/html>/gi) || []).length, 1);
  const end = html.toLowerCase().lastIndexOf('</html>');
  assert.ok(end >= 0);
  assert.equal(html.slice(end + 7).trim(), '');
  assert.equal((html.match(/async function runCodeAudit\s*\(/g) || []).length, 1);
  assert.equal((html.match(/async function runFunctionalAudit\s*\(/g) || []).length, 1);
});

test('auditoria apresenta sugestões concretas com ficheiro, evidência e excerto', () => {
  for (const id of [
    'correctionSuggestions',
    'correctionPrompt',
    'prepareAllCorrections',
    'prepareSelectedCorrections',
    'copyCorrectionPrompt',
    'downloadCorrectionPrompt'
  ]) assert.ok(html.includes('id="' + id + '"'), 'Elemento em falta: ' + id);
  for (const term of [
    'function correctionAdvice',
    'function buildCorrectionPrompt',
    "correctionPromptText=redactSecrets(String(value||''));",
    'function renderCorrectionSuggestions',
    'renderCorrectionSuggestions(correctionSuggestions,contents)',
    'SUGESTÕES DE CORREÇÃO BASEADAS EM EVIDÊNCIAS',
    'source.text.split',
    'Não tratar heurísticas como erros confirmados'
  ]) assert.ok(html.includes(term), 'Funcionalidade em falta: ' + term);
});

test('fluxo de revisão permite classificar, selecionar, exportar e retomar', () => {
  for (const id of [
    'correctionReviewSummary',
    'exportCorrectionReview',
    'importCorrectionReview',
    'correctionReviewFile'
  ]) assert.ok(html.includes('id="' + id + '"'), 'Elemento em falta: ' + id);
  for (const term of [
    'Erro confirmado',
    'Falso positivo',
    'Aguardar evidência',
    'Proposta preparada',
    'data-correction-select',
    'selectItem.dataset.correctionKey=key;',
    'function exportCorrectionReview',
    'function importCorrectionReviewFile',
    'atina-correction-review-v1',
    'file.size>2*1024*1024',
    'payload.items.length>5000',
    'selectedItems.length>40',
    "item=>correctionStatus(item)==='Erro confirmado'"
  ]) assert.ok(html.includes(term), 'Etapa de revisão em falta: ' + term);
});

test('propostas de correção protegem produção e não iniciam publicação', () => {
  for (const term of [
    'Supabase atina-development é PRODUÇÃO',
    'Não utilizar Render.',
    'Não fazer merge, publicar ou iniciar deploy sem a autorização aplicável.',
    'Não alterar index.html sem autorização explícita específica.',
    'patch completo e testes de regressão'
  ]) assert.ok(html.includes(term), 'Regra em falta: ' + term);
});

test('o pacote de partilha inclui a proposta e o registo de revisão', () => {
  assert.ok(html.includes("['Proposta concreta de correção',$('correctionPrompt')?.value]"));
  assert.ok(html.includes("['Registo de revisão das sugestões',JSON.stringify(correctionReviewState,null,2)]"));
});

test('script principal mantém sintaxe JavaScript válida', () => {
  assert.equal(inlineScripts.length, 1);
  assert.doesNotThrow(() => new Function(inlineScripts[0][1]));
});
