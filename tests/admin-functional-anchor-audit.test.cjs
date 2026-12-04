const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

function loadAuditPageTarget() {
  const match = html.match(/function auditResolvePageTarget\(fromPath,raw,knownPages,siteOrigin,siteBasePath\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de resolução de ligações entre páginas não encontrado');
  return new Function(match[0] + '; return auditResolvePageTarget;')();
}

test('auditoria resolve âncoras da própria página', () => {
  const resolve = loadAuditPageTarget();
  const result = resolve('pages/inicio.html', '#contacto', new Set(['pages/inicio.html']));
  assert.equal(result.target, 'pages/inicio.html');
  assert.equal(result.fragment, 'contacto');
  assert.equal(result.missingPage, false);
});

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
  const result = resolve('index.html', '/ATINA/ajuda.html#contacto', new Set(['ajuda.html']), 'https://site.example', '/ATINA/');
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
  const sameOrigin = resolve('index.html', 'https://site.example/ATINA/ajuda.html#topo', new Set(['ajuda.html']), 'https://site.example', '/ATINA/');
  assert.equal(sameOrigin.target, 'ajuda.html');
  assert.equal(sameOrigin.fragment, 'topo');
});

test('auditoria deteta codificação inválida na âncora de destino', () => {
  const resolve = loadAuditPageTarget();
  const result = resolve('index.html', 'ajuda.html#secção%', new Set(['ajuda.html']));
  assert.equal(result.invalidFragment, true);
});

test('a auditoria funcional integra a resolução de páginas e validação de âncoras cruzadas', () => {
  assert.ok(html.includes('auditResolvePageTarget(page.file.path,raw,knownPages,location.origin,location.pathname.slice'));
  assert.ok(html.includes('Ligação interna aponta para uma página inexistente: '));
  assert.ok(html.includes('Ligação interna aponta para uma âncora inexistente em '));
  assert.ok(html.includes('Não foi possível validar a âncora porque a página de destino não foi analisada nesta execução: '));
});


test('auditoria ignora recursos não HTML ligados pela página', () => {
  const resolve = loadAuditPageTarget();
  assert.equal(resolve('index.html', 'ficheiros/manual.pdf', new Set(['index.html'])).skip, true);
  assert.equal(resolve('index.html', 'imagens/foto.webp', new Set(['index.html'])).skip, true);
});

test('auditoria sinaliza ligações internas que saem da base do projeto', () => {
  const resolve = loadAuditPageTarget();
  const result = resolve('index.html', '/outra-pagina.html', new Set(['index.html']), 'https://site.example', '/ATINA/');
  assert.equal(result.skip, true);
  assert.equal(result.outsideBase, true);
});

test('auditoria resolve ligações para diretórios através do index.html', () => {
  const resolve = loadAuditPageTarget();
  const result = resolve('index.html', 'ajuda/', new Set(['ajuda/index.html']));
  assert.equal(result.target, 'ajuda/index.html');
  assert.equal(result.missingPage, false);
});
