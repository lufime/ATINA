const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

function loadAuditFragmentTarget() {
  const match = html.match(/function auditFragmentTarget\(raw,knownIds\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de validação de âncoras não encontrado');
  return new Function(match[0] + '; return auditFragmentTarget;')();
}

test('auditoria funcional deteta âncoras locais inexistentes', () => {
  const auditFragmentTarget = loadAuditFragmentTarget();
  assert.deepEqual(auditFragmentTarget('#missing-section', new Set(['top'])), {
    id: 'missing-section',
    invalid: false
  });
});

test('auditoria funcional aceita âncoras existentes e descodifica IDs', () => {
  const auditFragmentTarget = loadAuditFragmentTarget();
  assert.equal(auditFragmentTarget('#sobre%20nos', new Set(['sobre nos'])), null);
  assert.equal(auditFragmentTarget('#top', new Set(['top'])), null);
});

test('auditoria funcional identifica codificação inválida sem interromper a análise', () => {
  const auditFragmentTarget = loadAuditFragmentTarget();
  assert.deepEqual(auditFragmentTarget('#secção%', new Set()), {
    id: 'secção%',
    invalid: true
  });
});

test('a auditoria integra a validação de âncoras no percurso das ligações internas', () => {
  assert.ok(html.includes('const knownIds=new Set(ids);'));
  assert.ok(html.includes('auditFragmentTarget(raw,knownIds)'));
  assert.ok(html.includes("'Ligação interna aponta para uma âncora inexistente: '+raw,'ERRO'"));
  assert.ok(html.includes("'Ligação interna contém uma âncora com codificação inválida: '+raw,'ERRO'"));
});
