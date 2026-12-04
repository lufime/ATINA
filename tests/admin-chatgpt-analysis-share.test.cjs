const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

test('administração disponibiliza partilha, cópia e exportação do pacote ChatGPT', () => {
  assert.ok(html.includes('id="shareChatGPT"'));
  assert.ok(html.includes('id="copyChatGPTPackage"'));
  assert.ok(html.includes('id="downloadChatGPTPackage"'));
  assert.ok(html.includes('navigator.share'));
  assert.ok(html.includes('navigator.clipboard?.writeText'));
  assert.ok(html.includes("new File([text],'ATINA_analise_completa_ChatGPT.txt'"));
  assert.ok(html.includes('navigator.canShare?.({files})'));
  assert.ok(html.includes("navigator.share({title:'ATINA — Análise completa',text:'Análise e relatórios ATINA em anexo.',files})"));
  assert.ok(html.includes('anexa-o manualmente no ChatGPT'));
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
  for (const term of ['diagReport','codeAuditReport','functionalAuditReport','securityAuditReport','errorsList','redactSecrets','JWT REDACTED','Não inclui cópias de segurança nem credenciais']) {
    assert.ok(html.includes(term), 'Conteúdo em falta: ' + term);
  }
});

test('script principal da ferramenta mantém sintaxe JavaScript válida', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, 'Script inline não encontrado');
  assert.doesNotThrow(() => new Function(scripts[scripts.length - 1][1]));
});
