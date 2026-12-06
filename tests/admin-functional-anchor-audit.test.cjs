const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

function loadAuditPageTarget() {
  const match = html.match(/function auditResolvePageTarget\(fromPath,raw,knownPages,siteOrigin,siteBasePath\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de resolução de ligações entre páginas não encontrado');
  return new Function(match[0] + '; return auditResolvePageTarget;')();
}



test('navegação do diagnóstico marca a vista atual com aria-current', () => {
  const buttons = [...html.matchAll(/<button[^>]*data-tab="[^"]+"[^>]*>/g)].map(match => match[0]);
  assert.equal(buttons.length, 7);
  assert.equal(buttons.filter(button => button.includes('aria-selected')).length, 0);
  assert.equal(buttons.filter(button => button.includes('aria-current="page"')).length, 1);
});

function loadAuditPageFragments() {
  const match = html.match(/function auditPageFragments\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de fragmentos HTML e separadores SPA não encontrado');
  return new Function(match[0] + '; return auditPageFragments;')();
}

test('auditoria reconhece separadores SPA apenas quando existe painel correspondente', () => {
  const collect = loadAuditPageFragments();
  const id = Object.assign(mockElement('section', {id: 'contacto'}), {id: 'contacto'});
  const validTab = mockElement('a', {'data-admin-tab': 'images'});
  const orphanTab = mockElement('a', {'data-admin-tab': 'orphan'});
  const validPanel = mockElement('section', {'data-tab-panel': 'images'});
  const homePanel = mockElement('section', {'data-tab-panel': 'home', 'data-tab-aliases': 'players'});
  const orphanAliasPanel = mockElement('section', {'data-tab-aliases': 'orphan-alias'});
  const doc = {
    querySelectorAll(selector) {
      if (selector === '[id]') return [id];
      if (selector === '[data-admin-tab]') return [validTab, orphanTab];
      if (selector === '[data-tab-panel]') return [validPanel, homePanel];
      if (selector === '[data-tab-aliases]') return [homePanel, orphanAliasPanel];
      return [];
    }
  };
  const fragments = collect(doc);
  assert.equal(fragments.has('contacto'), true);
  assert.equal(fragments.has('images'), true);
  assert.equal(fragments.has('players'), true);
  assert.equal(fragments.has('orphan'), false);
  assert.equal(fragments.has('orphan-alias'), false);
});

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
  assert.ok(html.includes('auditPageFragments(result.doc)'));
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


function loadAuditResourceReference() {
  const match = html.match(/function auditResourceReference\(el\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de leitura de referências de recursos não encontrado');
  return new Function(match[0] + '; return auditResourceReference;')();
}

test('auditoria recolhe referências src de scripts, imagens, frames e media', () => {
  const read = loadAuditResourceReference();
  for (const tagName of ['SCRIPT', 'IMG', 'IFRAME', 'AUDIO', 'VIDEO', 'SOURCE', 'EMBED']) {
    const result = read({tagName, getAttribute: name => name === 'src' ? 'assets/recurso.js' : null});
    assert.deepEqual(result, {raw: 'assets/recurso.js', kind: tagName.toLowerCase(), attribute: 'src'});
  }
});

test('auditoria recolhe poster de vídeo e data de object', () => {
  const read = loadAuditResourceReference();
  assert.deepEqual(read({tagName: 'VIDEO', getAttribute: name => name === 'poster' ? 'capa.webp' : null}), {
    raw: 'capa.webp', kind: 'video', attribute: 'poster'
  });
  assert.deepEqual(read({tagName: 'OBJECT', getAttribute: name => name === 'data' ? 'documento.svg' : null}), {
    raw: 'documento.svg', kind: 'object', attribute: 'data'
  });
});

test('auditoria ignora elementos sem referência de recurso', () => {
  const read = loadAuditResourceReference();
  assert.equal(read(null), null);
  assert.equal(read({tagName: 'IMG', getAttribute: () => null}), null);
  assert.equal(read({tagName: 'IMG', getAttribute: () => '  '}), null);
});

test('auditoria inclui manifestos, ícones, preload e recursos multimédia no seletor', () => {
  assert.ok(html.includes('link[rel="manifest"][href]'));
  assert.ok(html.includes('link[rel~="icon"][href]'));
  assert.ok(html.includes('link[rel~="preload"][href]'));
  assert.ok(html.includes('link[rel~="modulepreload"][href]'));
  assert.ok(html.includes('iframe[src]'));
  assert.ok(html.includes('video[poster]'));
  assert.ok(html.includes('object[data]'));
  assert.ok(html.includes('embed[src]'));
});


function loadControlAccessibilityAudit() {
  const helper = html.match(/function auditIsHiddenByLayout\(el\)\{[\s\S]*?\n\}/);
  const match = html.match(/function auditControlAccessibility\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(helper && match, 'helpers de auditoria de nomes acessíveis dos controlos não encontrados');
  return new Function(helper[0] + ';' + match[0] + '; return auditControlAccessibility;')();
}

function mockElement(tagName, attributes = {}, textContent = '', children = []) {
  return {
    tagName: tagName.toUpperCase(),
    textContent,
    children,
    control: null,
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(attributes, name) ? attributes[name] : null; },
    contains(node) { return children.includes(node); },
    querySelector(selector) { return selector === 'legend' ? children.find(child => child.tagName === 'LEGEND') || null : null; }
  };
}

function mockAccessibilityDocument({controls = [], labels = [], fieldsets = [], ids = [], ariaRefs = []} = {}) {
  const byId = new Map(ids);
  return {
    querySelectorAll(selector) {
      if (selector === 'input,select,textarea,button') return controls;
      if (selector === 'label') return labels;
      if (selector === 'fieldset') return fieldsets;
      if (selector.includes('aria-')) return ariaRefs;
      return [];
    },
    getElementById(id) { return byId.get(id) || null; }
  };
}


test('auditoria ignora controlos sem nome quando estão ocultos por CSS', () => {
  const audit = loadControlAccessibilityAudit();
  const hidden = mockElement('section', {class: 'panel hidden'});
  const select = mockElement('select', {id: 'dbTable'});
  select.parentElement = hidden;
  const doc = mockAccessibilityDocument({controls: [select]});
  assert.deepEqual(audit(doc), []);
});

test('auditoria deteta controlos de formulário sem nome acessível', () => {
  const audit = loadControlAccessibilityAudit();
  const input = mockElement('input', {id: 'email', type: 'email'});
  const issues = audit(mockAccessibilityDocument({controls: [input]}));
  assert.equal(issues.length, 1);
  assert.equal(issues[0].status, 'AVISO');
  assert.match(issues[0].detail, /sem nome acessível/);
});

test('auditoria aceita etiqueta associada por for e etiqueta envolvente', () => {
  const audit = loadControlAccessibilityAudit();
  const first = mockElement('input', {id: 'nome'});
  const firstLabel = mockElement('label', {for: 'nome'}, 'Nome');
  firstLabel.control = first;
  const second = mockElement('select', {}, '');
  const secondLabel = mockElement('label', {}, 'País', [second]);
  const issues = audit(mockAccessibilityDocument({controls: [first, second], labels: [firstLabel, secondLabel], ids: [['nome', first]]}));
  assert.equal(issues.length, 0);
});

test('auditoria aceita aria-label e aria-labelledby com destino existente', () => {
  const audit = loadControlAccessibilityAudit();
  const ariaLabel = mockElement('textarea', {'aria-label': 'Mensagem'});
  const labelledBy = mockElement('input', {'aria-labelledby': 'email-label'});
  const labelNode = mockElement('span', {id: 'email-label'}, 'Endereço de email');
  const issues = audit(mockAccessibilityDocument({controls: [ariaLabel, labelledBy], ids: [['email-label', labelNode]]}));
  assert.equal(issues.length, 0);
});

test('auditoria assinala etiquetas for com destino inexistente', () => {
  const audit = loadControlAccessibilityAudit();
  const label = mockElement('label', {for: 'campo-em-falta'}, 'Campo');
  const issues = audit(mockAccessibilityDocument({labels: [label]}));
  assert.equal(issues.length, 1);
  assert.equal(issues[0].status, 'ERRO');
});

test('auditoria ignora inputs hidden e reconhece botões com texto', () => {
  const audit = loadControlAccessibilityAudit();
  const hidden = mockElement('input', {type: 'hidden'});
  const button = mockElement('button', {}, 'Guardar');
  const issues = audit(mockAccessibilityDocument({controls: [hidden, button]}));
  assert.equal(issues.length, 0);
});

test('auditoria reconhece valor acessível de botões submit e texto alternativo de input image', () => {
  const audit = loadControlAccessibilityAudit();
  const submit = mockElement('input', {type: 'submit', value: 'Enviar'});
  const image = mockElement('input', {type: 'image', alt: 'Pesquisar'});
  const issues = audit(mockAccessibilityDocument({controls: [submit, image]}));
  assert.equal(issues.length, 0);
});

test('auditoria avisa quando fieldset não tem legend descritiva', () => {
  const audit = loadControlAccessibilityAudit();
  const fieldset = mockElement('fieldset');
  const issues = audit(mockAccessibilityDocument({fieldsets: [fieldset]}));
  assert.equal(issues.length, 1);
  assert.match(issues[0].detail, /sem legenda/);
});

test('auditoria aceita fieldset com legend preenchida', () => {
  const audit = loadControlAccessibilityAudit();
  const legend = mockElement('legend', {}, 'Preferências');
  const fieldset = mockElement('fieldset', {}, '', [legend]);
  const issues = audit(mockAccessibilityDocument({fieldsets: [fieldset]}));
  assert.equal(issues.length, 0);
});

test('auditoria funcional integra as verificações de nomes acessíveis e fieldsets', () => {
  assert.ok(html.includes('auditControlAccessibility(doc)'));
  assert.ok(html.includes('Controlo sem nome acessível detetável'));
  assert.ok(html.includes('Grupo de campos sem legenda descritiva.'));
});


function loadKeyboardMobileFormAudit() {
  const match = html.match(/function auditKeyboardMobileAndFormConstraints\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de teclado, dispositivos móveis e limites de formulário não encontrado');
  return new Function(match[0] + '; return auditKeyboardMobileAndFormConstraints;')();
}

function mockKeyboardDocument({tabindex = [], roles = [], controls = [], viewport = null} = {}) {
  return {
    querySelectorAll(selector) {
      if (selector === '[tabindex]') return tabindex;
      if (selector === 'input,select,textarea') return controls;
      const roleMatch = selector.match(/^\[role="([^"]+)"\]$/);
      return roleMatch ? roles.filter(el => el.getAttribute('role') === roleMatch[1]) : [];
    },
    querySelector(selector) { return selector === 'meta[name="viewport"]' ? viewport : null; }
  };
}

test('auditoria assinala tabindex positivo que altera a ordem de foco', () => {
  const audit = loadKeyboardMobileFormAudit();
  const element = mockElement('div', {tabindex: '3', id: 'acao'});
  const issues = audit(mockKeyboardDocument({tabindex: [element]}));
  assert.equal(issues.length, 1);
  assert.match(issues[0].detail, /tabindex positivo/);
});

test('auditoria assinala controlos personalizados sem acesso por teclado', () => {
  const audit = loadKeyboardMobileFormAudit();
  const element = mockElement('div', {role: 'button'});
  const issues = audit(mockKeyboardDocument({roles: [element]}));
  assert.equal(issues.length, 1);
  assert.match(issues[0].detail, /navegação por teclado/);
});

test('auditoria aceita controlo personalizado com tabindex zero e botão nativo', () => {
  const audit = loadKeyboardMobileFormAudit();
  const custom = mockElement('div', {role: 'button', tabindex: '0'});
  const native = mockElement('button', {role: 'button'});
  const issues = audit(mockKeyboardDocument({roles: [custom, native]}));
  assert.equal(issues.length, 0);
});

test('auditoria assinala viewport que bloqueia ampliação ou não usa largura do dispositivo', () => {
  const audit = loadKeyboardMobileFormAudit();
  const viewport = mockElement('meta', {content: 'width=500, maximum-scale=1, user-scalable=no'});
  const issues = audit(mockKeyboardDocument({viewport}));
  assert.equal(issues.length, 2);
  assert.ok(issues.some(issue => /ampliação/.test(issue.detail)));
  assert.ok(issues.some(issue => /width=device-width/.test(issue.detail)));
});

test('auditoria aceita viewport móvel que permite ampliação', () => {
  const audit = loadKeyboardMobileFormAudit();
  const viewport = mockElement('meta', {content: 'width=device-width, initial-scale=1'});
  const issues = audit(mockKeyboardDocument({viewport}));
  assert.equal(issues.length, 0);
});

test('auditoria deteta limites numéricos e comprimentos contraditórios', () => {
  const audit = loadKeyboardMobileFormAudit();
  const numeric = mockElement('input', {type: 'number', min: '10', max: '2'});
  const text = mockElement('input', {type: 'text', minlength: '12', maxlength: '4'});
  const issues = audit(mockKeyboardDocument({controls: [numeric, text]}));
  assert.equal(issues.length, 2);
  assert.ok(issues.some(issue => /limite mínimo/.test(issue.detail)));
  assert.ok(issues.some(issue => /minlength/.test(issue.detail)));
});

test('auditoria deteta intervalo de datas invertido e pattern inválido', () => {
  const audit = loadKeyboardMobileFormAudit();
  const date = mockElement('input', {type: 'date', min: '2026-12-31', max: '2026-01-01'});
  const pattern = mockElement('input', {type: 'text', pattern: '['});
  const issues = audit(mockKeyboardDocument({controls: [date, pattern]}));
  assert.equal(issues.length, 2);
  assert.ok(issues.some(issue => /data mínima/.test(issue.detail)));
  assert.ok(issues.some(issue => /pattern/.test(issue.detail)));
});

test('auditoria funcional integra verificações de teclado, viewport e restrições dos campos', () => {
  assert.ok(html.includes('auditKeyboardMobileAndFormConstraints(doc)'));
  assert.ok(html.includes('tabindex positivo'));
  assert.ok(html.includes('width=device-width'));
  assert.ok(html.includes('expressão regular inválida'));
});



function loadHiddenFocusAudit() {
  const helper = html.match(/function auditIsHiddenByLayout\(el\)\{[\s\S]*?\n\}/);
  const match = html.match(/function auditAriaStatesAndHiddenFocus\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(helper && match, 'helpers de foco em regiões aria-hidden não encontrados');
  return new Function(helper[0] + ';' + match[0] + '; return auditAriaStatesAndHiddenFocus;')();
}

test('auditoria não assinala controlos dentro de painéis ocultos pela classe hidden', () => {
  const audit = loadHiddenFocusAudit();
  const hidden = mockElement('section', {'aria-hidden': 'true', class: 'panel hidden'});
  const select = mockElement('select', {});
  select.parentElement = hidden;
  hidden.querySelectorAll = selector => selector === 'a[href],area[href],button,input:not([type="hidden"]),select,textarea,iframe,[tabindex]' ? [select] : [];
  const doc = {
    querySelectorAll(selector) {
      if (selector === '[aria-hidden="true"]') return [hidden];
      return [];
    }
  };
  assert.deepEqual(audit(doc), []);
});

test('auditoria não considera tabindex negativo um ponto de foco por teclado', () => {
  const audit = loadHiddenFocusAudit();
  const region = mockElement('section', {'aria-hidden': 'true'});
  const select = mockElement('select', {tabindex: '-1'});
  select.parentElement = region;
  region.querySelectorAll = selector => selector === 'a[href],area[href],button,input:not([type="hidden"]),select,textarea,iframe,[tabindex]' ? [select] : [];
  const doc = {
    querySelectorAll(selector) {
      if (selector === '[aria-hidden="true"]') return [region];
      return [];
    }
  };
  assert.deepEqual(audit(doc), []);
});

test('auditoria mantém aviso para controlos visíveis e alcançáveis dentro de aria-hidden', () => {
  const audit = loadHiddenFocusAudit();
  const region = mockElement('section', {'aria-hidden': 'true'});
  const button = mockElement('button', {});
  button.parentElement = region;
  region.querySelectorAll = selector => selector === 'a[href],area[href],button,input:not([type="hidden"]),select,textarea,iframe,[tabindex]' ? [button] : [];
  const doc = {
    querySelectorAll(selector) {
      if (selector === '[aria-hidden="true"]') return [region];
      return [];
    }
  };
  const issues = audit(doc);
  assert.equal(issues.length, 1);
  assert.match(issues[0].detail, /potencialmente focável/);
});

function loadAriaIdReferenceAudit() {
  const match = html.match(/function auditAriaIdReferences\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de validação de referências ARIA não encontrado');
  return new Function(match[0] + '; return auditAriaIdReferences;')();
}

test('auditoria deteta referências ARIA para IDs inexistentes', () => {
  const audit = loadAriaIdReferenceAudit();
  const element = mockElement('button', {
    id: 'guardar',
    'aria-controls': 'painel-em-falta',
    'aria-describedby': 'ajuda-em-falta'
  });
  const issues = audit(mockAccessibilityDocument({ariaRefs: [element]}));
  assert.equal(issues.length, 2);
  assert.ok(issues.every(issue => issue.status === 'ERRO'));
  assert.ok(issues.some(issue => /aria-controls/.test(issue.detail)));
  assert.ok(issues.some(issue => /aria-describedby/.test(issue.detail)));
});

test('auditoria aceita referências ARIA com todos os IDs existentes', () => {
  const audit = loadAriaIdReferenceAudit();
  const element = mockElement('button', {'aria-labelledby': 'titulo acao'});
  const title = mockElement('span', {id: 'titulo'}, 'Título');
  const action = mockElement('span', {id: 'acao'}, 'Ação');
  const issues = audit(mockAccessibilityDocument({
    ariaRefs: [element],
    ids: [['titulo', title], ['acao', action]]
  }));
  assert.equal(issues.length, 0);
});

test('auditoria funcional integra a validação de referências ARIA', () => {
  assert.ok(html.includes('auditAriaIdReferences(doc)'));
  assert.ok(html.includes("const attributes=['aria-labelledby','aria-describedby','aria-controls'"));
});


function loadLinkAccessibilityAudit() {
  const match = html.match(/function auditLinkAccessibility\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de acessibilidade das ligações não encontrado');
  return new Function(match[0] + '; return auditLinkAccessibility;')();
}

test('auditoria deteta ligações sem destino nativo e sem nome acessível', () => {
  const audit = loadLinkAccessibilityAudit();
  const noHref = mockElement('a', {}, '');
  const emptyName = mockElement('a', {href: '/ajuda'}, '');
  const placeholder = mockElement('a', {href: '#'}, 'Abrir');
  const doc = {
    querySelectorAll(selector) { return selector === 'a, [role="link"]' ? [noHref, emptyName, placeholder] : []; },
    getElementById() { return null; }
  };
  const issues = audit(doc);
  assert.equal(issues.length, 4);
  assert.ok(issues.some(issue => /sem href/.test(issue.detail)));
  assert.ok(issues.some(issue => /sem nome acessível/.test(issue.detail)));
  assert.ok(issues.some(issue => /sem destino útil/.test(issue.detail)));
});

test('auditoria aceita ligação com nome acessível e destino real', () => {
  const audit = loadLinkAccessibilityAudit();
  const link = mockElement('a', {href: '/ajuda', 'aria-label': 'Abrir ajuda'});
  const doc = {
    querySelectorAll(selector) { return selector === 'a, [role="link"]' ? [link] : []; },
    getElementById() { return null; }
  };
  assert.equal(audit(doc).length, 0);
});

test('auditoria aceita ligação nomeada por texto alternativo da imagem', () => {
  const audit = loadLinkAccessibilityAudit();
  const image = mockElement('img', {alt: 'Página inicial'});
  const link = mockElement('a', {href: '/'}, '', [image]);
  link.querySelector = selector => selector === 'img' ? image : null;
  const doc = {
    querySelectorAll(selector) { return selector === 'a, [role="link"]' ? [link] : []; },
    getElementById() { return null; }
  };
  assert.equal(audit(doc).length, 0);
});

test('auditoria funcional integra as verificações de acessibilidade das ligações', () => {
  assert.ok(html.includes('auditLinkAccessibility(doc)'));
  assert.ok(html.includes('Ligação sem nome acessível detetável'));
});


function loadAccesskeyConflictAudit() {
  const match = html.match(/function auditAccesskeyConflicts\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de conflitos accesskey não encontrado');
  return new Function(match[0] + '; return auditAccesskeyConflicts;')();
}

test('auditoria deteta accesskeys duplicados sem diferenciar maiúsculas', () => {
  const audit = loadAccesskeyConflictAudit();
  const first = mockElement('button', {accesskey: 'S', id: 'guardar'});
  const second = mockElement('a', {accesskey: 's', href: '/sair', id: 'sair'}, 'Sair');
  const doc = {querySelectorAll(selector) { return selector === '[accesskey]' ? [first, second] : []; }};
  const issues = audit(doc);
  assert.equal(issues.length, 2);
  assert.ok(issues.every(issue => issue.status === 'AVISO'));
  assert.ok(issues.every(issue => /está repetida/.test(issue.detail)));
});

test('auditoria aceita accesskeys únicos e ignora valores vazios', () => {
  const audit = loadAccesskeyConflictAudit();
  const first = mockElement('button', {accesskey: 'G'});
  const empty = mockElement('button', {accesskey: ' '});
  const doc = {querySelectorAll(selector) { return selector === '[accesskey]' ? [first, empty] : []; }};
  assert.equal(audit(doc).length, 0);
});

test('auditoria funcional integra as verificações de teclado e conflitos de atalhos', () => {
  assert.ok(html.includes('auditKeyboardMobileAndFormConstraints(doc)'));
  assert.ok(html.includes('auditAccesskeyConflicts(doc)'));
});

test('ligação pode obter o nome acessível através de aria-labelledby', () => {
  const audit = loadLinkAccessibilityAudit();
  const title = mockElement('span', {id: 'titulo'}, 'Ajuda');
  const link = mockElement('a', {href: '/ajuda', 'aria-labelledby': 'titulo'});
  const doc = {
    querySelectorAll(selector) { return selector === 'a, [role="link"]' ? [link] : []; },
    getElementById(id) { return id === 'titulo' ? title : null; }
  };
  assert.equal(audit(doc).length, 0);
});

test('ligação resolve nomes acessíveis com vários IDs em aria-labelledby', () => {
  const audit = loadLinkAccessibilityAudit();
  const title = mockElement('span', {id: 'titulo'}, 'Ajuda');
  const link = mockElement('a', {href: '/ajuda', 'aria-labelledby': 'id-opcional titulo'});
  const doc = {
    querySelectorAll(selector) { return selector === 'a, [role="link"]' ? [link] : []; },
    getElementById(id) { return id === 'titulo' ? title : null; }
  };
  assert.equal(audit(doc).length, 0);
});


function loadAriaStatesAndHiddenFocusAudit() {
  const helper = html.match(/function auditIsHiddenByLayout\(el\)\{[\s\S]*?\n\}/);
  const match = html.match(/function auditAriaStatesAndHiddenFocus\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(helper && match, 'helpers de estados ARIA e foco oculto não encontrados');
  return new Function(helper[0] + ';' + match[0] + '; return auditAriaStatesAndHiddenFocus;')();
}

test('auditoria valida os valores booleanos e mistos dos estados ARIA', () => {
  const audit = loadAriaStatesAndHiddenFocusAudit();
  const valid = mockElement('button', {'aria-expanded': 'false', 'aria-pressed': 'mixed', 'aria-disabled': 'true'});
  const invalid = mockElement('button', {'aria-expanded': 'yes', 'aria-pressed': 'sometimes'});
  const doc = {querySelectorAll(selector) { return selector.includes('aria-expanded') ? [valid, invalid] : []; }};
  const issues = audit(doc);
  assert.equal(issues.length, 2);
  assert.ok(issues.every(issue => issue.status === 'ERRO'));
  assert.ok(issues.some(issue => /aria-expanded/.test(issue.detail)));
  assert.ok(issues.some(issue => /aria-pressed/.test(issue.detail)));
});

test('auditoria deteta controlos focáveis dentro de regiões aria-hidden', () => {
  const audit = loadAriaStatesAndHiddenFocusAudit();
  const button = mockElement('button', {}, 'Abrir');
  const hidden = mockElement('div', {'aria-hidden': 'true'}, '', [button]);
  hidden.querySelectorAll = selector => selector === 'a[href],area[href],button,input:not([type="hidden"]),select,textarea,iframe,[tabindex]' ? [button] : [];
  const doc = {querySelectorAll(selector) { return selector === '[aria-hidden="true"]' ? [hidden] : []; }};
  const issues = audit(doc);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].status, 'AVISO');
  assert.match(issues[0].detail, /focável/);
});

test('auditoria deteta aria-hidden=false aninhado numa região oculta', () => {
  const audit = loadAriaStatesAndHiddenFocusAudit();
  const hidden = mockElement('div', {'aria-hidden': 'true'});
  hidden.querySelectorAll = selector => selector === '[aria-hidden="false"]' ? [mockElement('span', {'aria-hidden': 'false'})] : [];
  const doc = {querySelectorAll(selector) { return selector === '[aria-hidden="true"]' ? [hidden] : []; }};
  const issues = audit(doc);
  assert.equal(issues.length, 1);
  assert.match(issues[0].detail, /não anula a ocultação/);
});

test('auditoria aceita estados ARIA válidos sem regiões ocultas problemáticas', () => {
  const audit = loadAriaStatesAndHiddenFocusAudit();
  const control = mockElement('button', {'aria-expanded': 'true', 'aria-pressed': 'false', 'aria-hidden': 'false'});
  const doc = {querySelectorAll(selector) {
    if (selector.includes('aria-expanded')) return [control];
    return [];
  }};
  assert.equal(audit(doc).length, 0);
});

test('auditoria funcional integra a validação de estados ARIA e foco oculto', () => {
  assert.ok(html.includes('auditAriaStatesAndHiddenFocus(doc)'));
});


function loadInteractiveAriaSemanticsAudit() {
  const match = html.match(/function auditInteractiveAriaSemantics\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de semântica dos estados ARIA interativos não encontrado');
  return new Function(match[0] + '; return auditInteractiveAriaSemantics;')();
}

test('auditoria deteta estados ARIA aplicados a roles incompatíveis', () => {
  const audit = loadInteractiveAriaSemanticsAudit();
  const invalidPressed = mockElement('div', {'aria-pressed': 'true'});
  const invalidChecked = mockElement('div', {'aria-checked': 'true', role: 'button'});
  const invalidSelected = mockElement('button', {'aria-selected': 'true'});
  const doc = {querySelectorAll(selector) { return selector.includes('aria-pressed') ? [invalidPressed, invalidChecked, invalidSelected] : []; }};
  const issues = audit(doc);
  assert.equal(issues.length, 3);
  assert.ok(issues.every(issue => issue.status === 'AVISO'));
  assert.ok(issues.some(issue => /aria-pressed/.test(issue.detail)));
  assert.ok(issues.some(issue => /aria-checked/.test(issue.detail)));
  assert.ok(issues.some(issue => /aria-selected/.test(issue.detail)));
});

test('auditoria reconhece semântica nativa e roles ARIA compatíveis', () => {
  const audit = loadInteractiveAriaSemanticsAudit();
  const button = mockElement('button', {'aria-pressed': 'true'});
  const checkbox = mockElement('div', {role: 'checkbox', 'aria-checked': 'true'});
  const tab = mockElement('div', {role: 'tab', 'aria-selected': 'true'});
  const disclosure = mockElement('button', {'aria-expanded': 'false'});
  const doc = {querySelectorAll(selector) { return selector.includes('aria-pressed') ? [button, checkbox, tab, disclosure] : []; }};
  assert.equal(audit(doc).length, 0);
});

test('auditoria alerta quando aria-disabled não corresponde ao estado nativo', () => {
  const audit = loadInteractiveAriaSemanticsAudit();
  const ariaOnly = mockElement('button', {'aria-disabled': 'true'});
  const contradictory = mockElement('input', {type: 'text', disabled: '', 'aria-disabled': 'false'});
  const doc = {querySelectorAll(selector) { return selector.includes('aria-disabled') ? [ariaOnly, contradictory] : []; }};
  const issues = audit(doc);
  assert.equal(issues.length, 2);
  assert.ok(issues.every(issue => issue.status === 'AVISO'));
  assert.ok(issues.some(issue => /não desativa por si só/.test(issue.detail)));
  assert.ok(issues.some(issue => /continua desativado/.test(issue.detail)));
});

test('auditoria funcional integra a semântica dos estados ARIA interativos', () => {
  assert.ok(html.includes('auditInteractiveAriaSemantics(doc)'));
});


function loadCompositeWidgetRelationshipsAudit() {
  const match = html.match(/function auditCompositeWidgetRelationships\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de relações entre componentes ARIA não encontrado');
  return new Function(match[0] + '; return auditCompositeWidgetRelationships;')();
}

function compositeDoc(elements, ids = []) {
  const byId = new Map(ids);
  return {
    querySelectorAll(selector) {
      return selector === '[role]' ? elements : [];
    },
    getElementById(id) { return byId.get(id) || null; }
  };
}

test('auditoria deteta separadores fora de tablist e relações de painel inválidas', () => {
  const audit = loadCompositeWidgetRelationshipsAudit();
  const orphanTab = mockElement('div', {id: 'orphan', role: 'tab', 'aria-controls': 'not-panel'});
  const wrongTarget = mockElement('div', {id: 'not-panel', role: 'button'});
  const panel = mockElement('div', {id: 'panel', role: 'tabpanel', 'aria-labelledby': 'wrong-label'});
  const wrongLabel = mockElement('span', {id: 'wrong-label', role: 'button'});
  const issues = audit(compositeDoc([orphanTab, wrongTarget, panel, wrongLabel], [
    ['not-panel', wrongTarget], ['wrong-label', wrongLabel]
  ]));
  assert.equal(issues.length, 3);
  assert.ok(issues.some(issue => /tablist/.test(issue.detail)));
  assert.ok(issues.some(issue => /tabpanel/.test(issue.detail)));
  assert.ok(issues.some(issue => /role="tab"/.test(issue.detail)));
});

test('auditoria aceita estrutura de separadores e painéis associada', () => {
  const audit = loadCompositeWidgetRelationshipsAudit();
  const tab = mockElement('button', {id: 'tab-a', role: 'tab', 'aria-controls': 'panel-a'});
  const panel = mockElement('div', {id: 'panel-a', role: 'tabpanel', 'aria-labelledby': 'tab-a'});
  const tablist = mockElement('div', {role: 'tablist'});
  tab.parentElement = tablist;
  tablist.querySelectorAll = selector => selector === '[role="tab"]' ? [tab] : [];
  const doc = compositeDoc([tablist, tab, panel], [['panel-a', panel], ['tab-a', tab]]);
  assert.equal(audit(doc).length, 0);
});

test('auditoria separa listas de IDs em aria-controls e aria-labelledby', () => {
  const audit = loadCompositeWidgetRelationshipsAudit();
  const tab = mockElement('button', {id: 'tab-a', role: 'tab', 'aria-controls': 'id-extra panel-a'});
  const panel = mockElement('div', {id: 'panel-a', role: 'tabpanel', 'aria-labelledby': 'id-extra tab-a'});
  const tablist = mockElement('div', {role: 'tablist'});
  tab.parentElement = tablist;
  tablist.querySelectorAll = selector => selector === '[role="tab"]' ? [tab] : [];
  const doc = compositeDoc([tablist, tab, panel], [['panel-a', panel], ['tab-a', tab]]);
  assert.equal(audit(doc).length, 0);
});

test('auditoria deteta opções e itens de menu sem contentor semântico', () => {
  const audit = loadCompositeWidgetRelationshipsAudit();
  const option = mockElement('div', {role: 'option'});
  const menuItem = mockElement('div', {role: 'menuitem'});
  const issues = audit(compositeDoc([option, menuItem]));
  assert.equal(issues.length, 2);
  assert.ok(issues.some(issue => /role="option"/.test(issue.detail)));
  assert.ok(issues.some(issue => /Item de menu/.test(issue.detail)));
});

test('auditoria aceita opções e itens de menu dentro dos contentores corretos', () => {
  const audit = loadCompositeWidgetRelationshipsAudit();
  const listbox = mockElement('div', {role: 'listbox'});
  const option = mockElement('div', {role: 'option'});
  option.parentElement = listbox;
  const menu = mockElement('div', {role: 'menu'});
  const item = mockElement('div', {role: 'menuitem'});
  item.parentElement = menu;
  assert.equal(audit(compositeDoc([listbox, option, menu, item])).length, 0);
});

test('auditoria funcional integra a verificação de relações entre componentes', () => {
  assert.ok(html.includes('auditCompositeWidgetRelationships(doc)'));
});


function loadCompositeWidgetKeyboardFocusAudit() {
  const match = html.match(/function auditCompositeWidgetKeyboardFocus\(doc\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'helper de teclado e foco dos componentes compostos não encontrado');
  return new Function(match[0] + '; return auditCompositeWidgetKeyboardFocus;')();
}

test('auditoria deteta separadores sem ponto de entrada único e estado selecionado coerente', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const tablist = mockElement('div', {role: 'tablist'});
  const first = mockElement('button', {role: 'tab', 'aria-selected': 'true'});
  const second = mockElement('button', {role: 'tab', 'aria-selected': 'false'});
  first.parentElement = tablist;
  second.parentElement = tablist;
  const issues = audit(compositeDoc([tablist, first, second]));
  assert.ok(issues.some(issue => /exatamente um ponto de entrada/.test(issue.detail)));
});

test('auditoria aceita separadores com foco roving e seleção sincronizada', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const tablist = mockElement('div', {role: 'tablist'});
  const first = mockElement('button', {role: 'tab', tabindex: '0', 'aria-selected': 'true'});
  const second = mockElement('button', {role: 'tab', tabindex: '-1', 'aria-selected': 'false'});
  first.parentElement = tablist;
  second.parentElement = tablist;
  assert.equal(audit(compositeDoc([tablist, first, second])).length, 0);
});

test('auditoria deteta listbox com aria-activedescendant sem foco no contentor', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const listbox = mockElement('div', {id: 'lista', role: 'listbox', 'aria-activedescendant': 'opcao'});
  const option = mockElement('div', {id: 'opcao', role: 'option'});
  option.parentElement = listbox;
  const issues = audit(compositeDoc([listbox, option], [['opcao', option]]));
  assert.ok(issues.some(issue => /contentor não é alcançável/.test(issue.detail)));
});

test('auditoria aceita listbox com foco roving numa única opção', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const listbox = mockElement('div', {role: 'listbox'});
  const first = mockElement('div', {role: 'option', tabindex: '0'});
  const second = mockElement('div', {role: 'option', tabindex: '-1'});
  first.parentElement = listbox;
  second.parentElement = listbox;
  assert.equal(audit(compositeDoc([listbox, first, second])).length, 0);
});

test('auditoria aceita menu com foco programático nos itens', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const menu = mockElement('div', {role: 'menu'});
  const item = mockElement('div', {role: 'menuitem', tabindex: '-1'});
  item.parentElement = menu;
  assert.equal(audit(compositeDoc([menu, item])).length, 0);
});

test('auditoria deteta vários pontos de Tab num menu', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const menu = mockElement('div', {role: 'menu'});
  const first = mockElement('div', {role: 'menuitem', tabindex: '0'});
  const second = mockElement('div', {role: 'menuitem', tabindex: '0'});
  first.parentElement = menu;
  second.parentElement = menu;
  assert.ok(audit(compositeDoc([menu, first, second])).some(issue => /vários pontos de entrada/.test(issue.detail)));
});

test('auditoria exige um ponto de Tab na barra de menus', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const menubar = mockElement('div', {role: 'menubar'});
  const item = mockElement('div', {role: 'menuitem', tabindex: '-1'});
  item.parentElement = menubar;
  assert.ok(audit(compositeDoc([menubar, item])).some(issue => /barra de menus deve manter exatamente um item/.test(issue.detail)));
});

test('auditoria deteta grupos de opções com vários pontos de Tab', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const group = mockElement('div', {role: 'radiogroup'});
  const first = mockElement('div', {role: 'radio', tabindex: '0'});
  const second = mockElement('div', {role: 'radio', tabindex: '0'});
  first.parentElement = group;
  second.parentElement = group;
  const issues = audit(compositeDoc([group, first, second]));
  assert.ok(issues.some(issue => /grupo de opções deve ter exatamente uma opção/.test(issue.detail)));
});

test('auditoria deteta diálogo modal sem descendentes alcançáveis por teclado', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const dialog = mockElement('section', {role: 'dialog', 'aria-modal': 'true'});
  const issues = audit(compositeDoc([dialog]));
  assert.ok(issues.some(issue => /diálogo modal não apresenta nenhum descendente/.test(issue.detail)));
});

test('auditoria aceita diálogo modal com ação focável', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const dialog = mockElement('section', {role: 'dialog', 'aria-modal': 'true'});
  const close = mockElement('button', {role: 'button'}, 'Fechar');
  close.parentElement = dialog;
  assert.equal(audit(compositeDoc([dialog, close])).length, 0);
});

test('auditoria valida aria-activedescendant e a pertença do alvo ao componente', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const listbox = mockElement('div', {id: 'lista', role: 'listbox', tabindex: '0', 'aria-activedescendant': 'externa'});
  const internal = mockElement('div', {id: 'interna', role: 'option'});
  const external = mockElement('div', {id: 'externa', role: 'option'});
  internal.parentElement = listbox;
  const issues = audit(compositeDoc([listbox, internal, external], [['interna', internal], ['externa', external]]));
  assert.ok(issues.some(issue => /não identifica uma opção pertencente/.test(issue.detail)));
});

test('auditoria separa corretamente tablists aninhados', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const outer = mockElement('div', {role: 'tablist'});
  const outerTab = mockElement('button', {role: 'tab', tabindex: '0', 'aria-selected': 'true'});
  const inner = mockElement('div', {role: 'tablist'});
  const innerTab = mockElement('button', {role: 'tab', tabindex: '0', 'aria-selected': 'true'});
  outerTab.parentElement = outer;
  inner.parentElement = outer;
  innerTab.parentElement = inner;
  assert.equal(audit(compositeDoc([outer, outerTab, inner, innerTab])).length, 0);
});

test('auditoria não conta contentor dentro de ancestral inert como alcançável por Tab', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const inert = mockElement('div', {inert: ''});
  const listbox = mockElement('div', {role: 'listbox', tabindex: '0', 'aria-activedescendant': 'opcao'});
  const option = mockElement('div', {id: 'opcao', role: 'option'});
  listbox.parentElement = inert;
  option.parentElement = listbox;
  const issues = audit(compositeDoc([listbox, option], [['opcao', option]]));
  assert.ok(issues.some(issue => /contentor não é alcançável/.test(issue.detail)));
});

test('auditoria não conta contentor dentro de ancestral hidden como alcançável por Tab', () => {
  const audit = loadCompositeWidgetKeyboardFocusAudit();
  const hidden = mockElement('div', {hidden: ''});
  const listbox = mockElement('div', {role: 'listbox', tabindex: '0', 'aria-activedescendant': 'opcao'});
  const option = mockElement('div', {id: 'opcao', role: 'option'});
  listbox.parentElement = hidden;
  option.parentElement = listbox;
  const issues = audit(compositeDoc([listbox, option], [['opcao', option]]));
  assert.ok(issues.some(issue => /contentor não é alcançável/.test(issue.detail)));
});


test('a página administrativa declara a rota players como alias do painel home', () => {
  const page = fs.readFileSync('administrator.html', 'utf8');
  assert.match(page, /data-tab-panel="home"[^>]*data-tab-aliases="players"/);
  assert.match(page, /const tabNames = \[[^\]]*"players"/);
  assert.match(page, /tab === "players" && panel\.dataset\.tabPanel === "home"/);
});
