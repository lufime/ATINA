const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('admin-diagnostico.html', 'utf8');

test('partilha envia o relatório ao Supabase antes de descarregar o pacote', () => {
  assert.ok(html.includes('async function createChatGPTReportShare(content)'));
  assert.ok(html.includes('const shareData=await createChatGPTReportShare(reportContent)'));
  assert.ok(html.includes('function createChatGPTPackageFile(shareData)'));
  assert.ok(html.includes('const content=buildChatGPTPackage(shareData)'));
  const upload = html.indexOf('const shareData=await createChatGPTReportShare(reportContent)');
  const download = html.indexOf('downloadTextFile(content,file.name,file.type)', upload);
  assert.ok(upload >= 0 && download > upload, 'o envio para o Supabase deve ocorrer antes do download');
  assert.ok(html.includes("'Ligação temporária: '+shareData.url"));
  assert.ok(html.includes("'Válida até: '+shareData.expires_at"));
  assert.ok(html.includes('Relatório enviado para o Supabase.'));
});

test('partilha nativa ocorre num segundo gesto, depois de o pacote estar pronto', () => {
  assert.ok(html.includes('let pendingChatGPTShareFile=null'));
  assert.ok(html.includes('id="shareChatGPTNative"'));
  assert.ok(html.includes("$('shareChatGPTNative').addEventListener('click'"));
  assert.ok(html.includes('navigator.canShare({files})'));
  assert.ok(html.includes('await navigator.share({'));
  const upload = html.indexOf('const shareData=await createChatGPTReportShare(reportContent)');
  const nativeButton = html.indexOf("$('shareChatGPTNative').addEventListener('click'");
  assert.ok(upload >= 0 && nativeButton > upload, 'a partilha nativa só deve ser disponibilizada depois do envio');
  assert.ok(html.includes('O relatório continua guardado no Supabase'));
  assert.ok(html.includes("].join('\\n\\n');"), 'a instrução deve usar quebras de linha reais');
});

test('botão de partilha fica imediatamente abaixo de descarregar relatório', () => {
  const download = html.indexOf('id="downloadDiagReport"');
  const share = html.indexOf('id="shareChatGPT"');
  const native = html.indexOf('id="shareChatGPTNative"');
  const status = html.indexOf('id="chatgptShareStatus"');
  assert.ok(download >= 0 && share > download && native > share && status > native);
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
