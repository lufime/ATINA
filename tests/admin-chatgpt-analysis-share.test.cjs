const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

test('partilha ChatGPT cria uma ligação temporária em vez de exigir anexos manuais', () => {
  assert.ok(html.includes("'/functions/v1/atina-chatgpt-report-share'"));
  assert.ok(html.includes('createChatGPTReportShare(text)'));
  assert.ok(html.includes("navigator.clipboard.writeText(prompt)"));
  assert.ok(html.includes("window.open('about:blank'"));
  assert.ok(html.includes("https://chatgpt.com/?q='"));
  assert.ok(html.includes('não é necessário anexar ficheiros'));
  assert.ok(html.includes('share.expires_at'));
  assert.ok(html.includes('id="copyChatGPTPackage"'));
  assert.ok(html.includes('id="downloadChatGPTPackage"'));
});

test('botão de partilha fica imediatamente abaixo de descarregar relatório', () => {
  const download = html.indexOf('id="downloadDiagReport"');
  const share = html.indexOf('id="shareChatGPT"');
  const status = html.indexOf('id="chatgptShareStatus"');
  assert.ok(download >= 0 && share > download && status > share);
  assert.ok(!html.includes('id="chatgptSharePanel"'));
  assert.ok(html.indexOf('id="shareChatGPT"') < html.indexOf('id="diagStatus"'));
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
