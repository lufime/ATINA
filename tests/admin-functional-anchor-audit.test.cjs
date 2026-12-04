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
  assert.ok(html.includes('Ligação interna aponta para uma âncora inexistente: '));
  assert.ok(html.includes('Ligação interna contém uma âncora com codificação inválida: '));
});

function loadAuditPageTarget() {
  const match = html.match(/function auditResolvePageTarget\\(fromPath,raw,knownPages,siteOrigin\\)\\{[\\s\\S]*?\\n\\}/);
  assert.ok(match, 'helper de resolução de ligações entre páginas não encontrado');
  return new Function(match[0] + '; return auditResolvePageTarget;')();
}

test('auditoria resolve ligações relativas para outras páginas e respetivas âncoras', () => {
  const resolve = loadAuditPageTarget();
  assert.deepEqual(resolve('pages/inicio.html', '../ajuda.html#contacto', new Set(['ajuda.html'])), {
    skip: false,
    target: 'ajuda.html',
    missingPage: false,
    fragment: 'contacto',
    invalidFragment: false
  });
});

test('auditoria resolve rotas GitHub Pages com prefixo do projeto', () => {
  const resolve = loadAuditPageTarget();
  const result = resolve('index.html', '/ATINA/ajuda.html#contacto', new Set(['ajuda.html']));
  assert.equal(result.target, 'ajuda.html');
  assert.equal(result.fragment, 'contacto');
  assert.equal(result.missingPage, false);
});

test('auditoria identifica páginas de destino inexistentes', () => {
  const resolve = loadAuditPageTarget();
  const result = resolve('index.html', 'nao-existe.html#topo', new Set(['index.html']));
  assert.equal(result.missingPage, true);
  assert.equal(result.target, 'nao-existe.html');
});

test('auditoria ignora ligações externas e aceita URLs absolutas da mesma origem', () => {
  const resolve = loadAuditPageTarget();
  assert.equal(resolve('index.html', 'https://outro.example/pagina.html', new Set(['index.html'])).skip, true);
  const sameOrigin = resolve('index.html', 'https://site.example/ATINA/ajuda.html#topo', new Set(['ajuda.html']), 'https://site.example');
  assert.equal(sameOrigin.target, 'ajuda.html');
  assert.equal(sameOrigin.fragment, 'topo');
});

test('auditoria deteta codificação inválida na âncora de destino', () => {
  const resolve = loadAuditPageTarget();
  const result = resolve('index.html', 'ajuda.html#secção%', new Set(['ajuda.html']));
  assert.equal(result.invalidFragment, true);
});
