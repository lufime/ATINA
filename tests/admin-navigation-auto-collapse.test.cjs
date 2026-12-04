const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const admin = fs.readFileSync('administrator.html', 'utf8');

test('menu móvel recolhe após selecionar uma área e pode voltar a abrir', () => {
  assert.match(admin, /id="adminMenuToggle"/);
  assert.match(admin, /aria-controls="adminNavigationLinks"/);
  assert.match(admin, /function setAdminMenuExpanded\(expanded\)/);
  assert.match(admin, /adminNav\.classList\.toggle\("is-collapsed",!expanded\)/);
  assert.match(admin, /window\.matchMedia\("\(max-width: 600px\)"\)\.matches\)setAdminMenuExpanded\(false\)/);
  assert.match(admin, /adminMenuToggle\?\.addEventListener\("click"/);
  assert.match(admin, /admin-nav\.is-collapsed \.submenu\{display:none !important\}/);
});
