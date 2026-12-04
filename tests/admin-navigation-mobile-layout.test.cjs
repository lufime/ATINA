const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const admin = fs.readFileSync('administrator.html', 'utf8');

test('navegação administrativa móvel apresenta as opções em grelha sem corte horizontal', () => {
  assert.match(admin, /@media\s*\(max-width:\s*600px\)[\s\S]*?#adminNavigation\s+\.submenu\s*\{[^}]*display:\s*grid/);
  assert.match(admin, /#adminNavigation\s+\.submenu\s*\{[^}]*overflow:\s*visible/);
  assert.match(admin, /#adminNavigation\s+\.submenu\s+a\s*\{[^}]*white-space:\s*normal/);
  assert.match(admin, /#adminNavigation\s+\.submenu\s+a\s*\{[^}]*overflow-wrap:\s*anywhere/);
});

test('navegação administrativa usa uma coluna em ecrãs muito estreitos', () => {
  assert.match(admin, /@media\s*\(max-width:\s*360px\)[\s\S]*?#adminNavigation\s+\.submenu\s*\{\s*grid-template-columns:\s*1fr/);
});
