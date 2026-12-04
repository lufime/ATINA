const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const admin = fs.readFileSync('administrator.html', 'utf8');

test('menu móvel recolhe após a navegação aceite e pode voltar a abrir', () => {
  assert.match(admin, /id="adminMenuToggle"/);
  assert.match(admin, /aria-controls="adminNavigationLinks"/);
  assert.match(admin, /function setAdminMenuExpanded\(expanded\)/);
  assert.match(admin, /adminNav\.classList\.toggle\("is-collapsed",!expanded\)/);
  assert.match(admin, /window\.addEventListener\("hashchange",\(\)=>\{/);
  assert.match(admin, /setAdminMenuExpanded\(false\)/);
  assert.match(admin, /adminMenuToggle\?\.addEventListener\("click"/);
});

test('área de diagnóstico fica visível após autenticação administrativa', () => {
  assert.match(admin, /<section class="panel hidden tab-panel" id="diagnosticsPanel"/);
  assert.match(admin, /\$\("diagnosticsPanel"\)\.classList\.toggle\("hidden", !session\)/);
});

test('estado recolhido prevalece sobre a grelha móvel com seletor de ID', () => {
  assert.match(admin, /#adminNavigation\.admin-nav\.is-collapsed \.submenu\{display:none !important;\}/);
  assert.ok(admin.indexOf('#adminNavigation.admin-nav.is-collapsed .submenu') > admin.indexOf('#adminNavigation .submenu{grid-template-columns:1fr !important}'));
});

test('menu móvel permanece compacto e responsivo', () => {
  assert.match(admin, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\) !important/);
  assert.match(admin, /@media\(max-width:360px\)[\s\S]*?grid-template-columns:1fr !important/);
});
