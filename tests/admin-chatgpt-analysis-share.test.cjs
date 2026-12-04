const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

test('administração disponibiliza partilha, cópia e exportação do pacote ChatGPT', () => {
  assert.match(html, /id="shareChatGPT"/);
  assert.match(html, /id="copyChatGPTPackage"/);
  assert.match(html, /id="downloadChatGPTPackage"/);
  assert.match(html, /navigator\.share/);
  assert.match(html, /new File\\(\\[text\\],['"]ATINA_analise_completa_ChatGPT\\.txt['"]/);
  assert.match(html, /navigator\\.canShare\\?\\.\\(\\{files\\}\\)/);
  assert.match(html, /navigator\\.share\\(\\{title:.*files\\}\\)/);
  assert.match(html, /anexa-o manualmente no ChatGPT/);
  assert.match(html, /navigator\.clipboard\?\.writeText/);
});

test('pacote inclui ligações oficiais do GitHub, Supabase, jogo, administração e regras', () => {
  for (const url of [
    'https://github.com/lufime/ATINA',
    'https://supabase.com/dashboard/project/qvvlqrgbtjujsejvenld',
    'https://lufime.github.io/ATINA/index.html#dashboard',
    'https://lufime.github.io/ATINA/administrator.html',
    'https://github.com/lufime/ATINA/blob/9da8ff7fb96cacb886433b41caef42721261ccc6/.atina-interno/instrucoes-imagens.md'
  ]) assert.ok(html.includes(url), 'URL em falta: ' + url);
});

test('pacote reúne os relatórios disponíveis e protege credenciais comuns', () => {
  assert.match(html, /diagReport/);
  assert.match(html, /codeAuditReport/);
  assert.match(html, /functionalAuditReport/);
  assert.match(html, /securityAuditReport/);
  assert.match(html, /errorsList/);
  assert.match(html, /redactSecrets/);
  assert.match(html, /JWT REDACTED/);
  assert.match(html, /Não inclui cópias de segurança nem credenciais/);
});

test('script principal da ferramenta mantém sintaxe JavaScript válida', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, 'Script inline não encontrado');
  assert.doesNotThrow(() => new Function(scripts[scripts.length - 1][1]));
});
