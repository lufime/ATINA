const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const admin = fs.readFileSync('administrator.html', 'utf8');

test('menu administrativo móvel usa duas colunas compactas', () => {
  assert.match(admin, /#adminNavigation \.submenu\s*\{[^}]*display:grid\s*!important/);
  assert.match(admin, /#adminNavigation \.submenu\s*\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\s*!important/);
  assert.match(admin, /#adminNavigation \.submenu a\s*\{[^}]*min-height:36px\s*!important/);
  assert.match(admin, /#adminNavigation \.submenu a\s*\{[^}]*font-size:12px\s*!important/);
});

test('menu mantém os nomes legíveis e evita quebra de largura', () => {
  assert.match(admin, /white-space:normal\s*!important/);
  assert.match(admin, /overflow-wrap:anywhere/);
  assert.match(admin, /min-width:0/);
});
