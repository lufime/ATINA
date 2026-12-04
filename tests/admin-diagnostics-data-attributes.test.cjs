const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const diagnostics = fs.readFileSync('admin-diagnostico.html', 'utf8');
const game = fs.readFileSync('index.html', 'utf8');

test('auditoria reconhece atributos data-* definidos dinamicamente', () => {
  assert.match(diagnostics, /dynamicDataAttrs\s*=\s*new Set\(\)/);
  assert.match(diagnostics, /kind:'dataset assignment'/);
  assert.match(diagnostics, /kind:'setAttribute'/);
  assert.match(diagnostics, /!dynamicDataAttrs\.has\(x\.attr\)/);
});

test('data-clues-hidden é reconhecido a partir da criação dinâmica do painel de pistas', () => {
  const assignment = /\.dataset\.([A-Za-z_$][\w$]*)\s*=(?!=|>)/g;
  const attributes = new Set(
    [...game.matchAll(assignment)].map(match =>
      'data-' + match[1].replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())
    )
  );

  assert.ok(attributes.has('data-clues-hidden'));
  assert.match(game, /panel\.dataset\.cluesHidden\s*=/);
});
