#!/usr/bin/env node
/**
 * ATINA — análise estática profunda para CI.
 * Apenas lê ficheiros versionados; não executa a aplicação nem contacta serviços externos.
 * Sinais heurísticos exigem revisão humana e não confirmam, por si só, uma falha.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

const root = process.cwd();
const outputDir = path.join(root, 'artifacts', 'atina-ci-analysis');
const maxTextBytes = 1_500_000;
const findings = [];
const inventory = [];
const hashes = new Map();
const extensions = new Map();

const relative = file => path.relative(root, file).split(path.sep).join('/');
const lineAt = (text, index) => text.slice(0, index).split('\n').length;
function add(category, severity, file, line, title, evidence, confidence = 'heurístico') {
  findings.push({ category, severity, file: relative(file), line: line || null, title, evidence, confidence });
}
function trackedFiles() {
  return execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    .split('\0').filter(Boolean).map(p => path.resolve(root, p))
    .filter(p => p.startsWith(root + path.sep));
}
function resolveLocal(from, raw) {
  const clean = raw.split(/[?#]/, 1)[0].trim();
  if (!clean || /^(?:[a-z]+:|\/\/|#)/i.test(clean)) return true;
  const candidate = path.normalize(clean.startsWith('/') ? path.join(root, clean.slice(1)) : path.resolve(path.dirname(from), clean));
  if (!candidate.startsWith(root + path.sep)) return true;
  const options = [candidate, candidate + '.html', candidate + '.js', candidate + '.mjs', candidate + '.css', path.join(candidate, 'index.html'), path.join(candidate, 'index.js')];
  return options.some(p => { try { return fs.statSync(p).isFile(); } catch { return false; } });
}
function inspectHtmlSinks(file, text) {
  if (relative(file) === 'scripts/atina-ci-analysis.mjs') return;
  const pattern = /\b([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\.(innerHTML|outerHTML)\s*(?:\+=|=(?!=|>))\s*/g;
  for (const match of text.matchAll(pattern)) {
    const start = match.index + match[0].length;
    const expression = (text.slice(start, start + 500).split(/[;\n]/, 1)[0] || '').trim();
    const staticLiteral = /^(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')$/.test(expression);
    const sanitizer = /^(?:window\.)?(?:DOMPurify\.sanitize|sanitizeHTML|sanitizeHtml|escapeHTML|escapeHtml)\s*\(/.test(expression);
    const severity = staticLiteral || sanitizer ? 'low' : 'medium';
    const title = staticLiteral ? 'HTML estático atribuído ao DOM' : sanitizer ? 'Sanitizador explícito antes da atribuição HTML' : 'Atribuição HTML com conteúdo dinâmico';
    const evidence = staticLiteral ? 'O valor parece ser uma literal sem interpolação; confirmar que não incorpora dados externos.' : sanitizer ? 'Foi reconhecida uma chamada de sanitização; rever a implementação e a configuração do sanitizador.' : 'O valor não foi reconhecido como literal estática nem como sanitização explícita; verificar a origem e a codificação do conteúdo.';
    add('Segurança', severity, file, lineAt(text, match.index), title, match[2] + ' — ' + evidence, staticLiteral ? 'forte' : 'heurístico');
  }
  const insertion = /\b([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\.insertAdjacentHTML\s*\(\s*(['"])(?:beforebegin|afterbegin|beforeend|afterend)\2\s*,/g;
  for (const match of text.matchAll(insertion)) {
    const start = match.index + match[0].length;
    const expression = (text.slice(start, start + 500).split(/[;\n]/, 1)[0] || '').trim();
    const staticLiteral = /^(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')$/.test(expression);
    add('Segurança', staticLiteral ? 'low' : 'medium', file, lineAt(text, match.index), staticLiteral ? 'HTML estático em insertAdjacentHTML' : 'Conteúdo dinâmico em insertAdjacentHTML', staticLiteral ? 'O valor parece literal; confirmar que não incorpora dados externos.' : 'Verificar a origem e a sanitização do HTML inserido.');
  }
}
function scan(file, text, allFiles, textFiles) {
  inspectHtmlSinks(file, text);
  const rules = [
    ['Segurança','high',/\beval\s*\(/g,'Uso de eval()','Rever execução dinâmica de código.'],
    ['Segurança','medium',/\bnew\s+Function\s*\(/g,'Construção dinâmica de funções','Rever a origem e a necessidade do código compilado.'],
    ['Segurança','medium',/\bdocument\.write\s*\(/g,'document.write()','Pode substituir o documento e introduzir riscos de injeção.'],
    ['Segurança','high',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,'Possível chave privada embutida','Verificar sem expor o conteúdo detetado.'],
    ['Segurança','high',/\b(?:ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|sk_live_[A-Za-z0-9]{16,})\b/g,'Possível credencial embutida','Verificar a ocorrência sem incluir o valor no relatório.'],
    ['Manutenção','low',/\bTODO\b|\bFIXME\b|\bHACK\b|\bXXX\b/g,'Marcador de trabalho pendente','Confirmar se continua válido.'],
    ['Manutenção','low',/\bdebugger\s*;/g,'Instrução debugger','Remover código de depuração esquecido.'],
    ['Manutenção','low',/\bconsole\.(?:log|debug|info)\s*\(/g,'Registo de consola','Avaliar se deve permanecer em produção.'],
    ['Manutenção','medium',/\son(?:click|load|error|submit|change|input)\s*=/gi,'Evento inline','Preferir listeners centralizados quando adequado.']
  ];
  for (const [category,severity,regex,title,advice] of rules) {
    if (title === 'Uso de eval()' && relative(file) === 'scripts/atina-ci-analysis.mjs') continue;
    regex.lastIndex = 0;
    for (const match of text.matchAll(regex)) add(category,severity,file,lineAt(text,match.index),title,advice);
  }
  if (/\.html?$/i.test(file)) {
    const markup = text.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, match => match.replace(/[^\n]/g, ' ')).replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, match => match.replace(/[^\n]/g, ' '));
    const ids = new Set();
    for (const match of markup.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
      if (ids.has(match[1])) add('Interface','medium',file,lineAt(text,match.index),'Identificador HTML duplicado','id="' + match[1] + '" repetido.','forte');
      ids.add(match[1]);
    }
    if (!/<html\b[^>]*\blang\s*=/i.test(markup)) add('Acessibilidade','medium',file,1,'Documento sem idioma','Adicionar lang ao elemento html.','forte');
    if (!/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(markup)) add('Interface','low',file,1,'Meta viewport ausente','Confirmar adaptação móvel.');
    for (const m of markup.matchAll(/<img\b[^>]*>/gi)) if (!/\balt\s*=/i.test(m[0])) add('Acessibilidade','low',file,lineAt(text,m.index),'Imagem sem alt','Adicionar texto alternativo ou alt vazio se decorativa.');
    for (const m of markup.matchAll(/<a\b[^>]*target\s*=\s*["']_blank["'][^>]*>/gi)) if (!/\brel\s*=\s*["'][^"']*(?:noopener|noreferrer)/i.test(m[0])) add('Segurança','low',file,lineAt(text,m.index),'Ligação _blank sem noopener','Adicionar rel="noopener".');
  }
  if (/\.sql$/i.test(file) && !relative(file).startsWith('supabase/archive/')) {
    const sqlText = text.replace(/--[^\n]*/g, match => ' '.repeat(match.length)).replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' '));
    for (const m of sqlText.matchAll(/alter\s+table[\s\S]{0,240}?disable\s+row\s+level\s+security/gi)) add('Base de dados','high',file,lineAt(text,m.index),'RLS desativado','Rever necessidade e exposição da tabela.');
    for (const m of sqlText.matchAll(/using\s*\(\s*true\s*\)/gi)) {
      const policyStart = sqlText.lastIndexOf('create policy', m.index);
      const policyContext = sqlText.slice(policyStart >= 0 ? policyStart : Math.max(0, m.index - 500), m.index);
      const publicRead = /for\s+select\b/i.test(policyContext);
      add('Base de dados', publicRead ? 'low' : 'high', file, lineAt(text, m.index), publicRead ? 'Política de leitura pública' : 'Política SQL permissiva', publicRead ? 'A leitura pública pode ser intencional; confirmar que a tabela não contém dados privados.' : 'Rever papéis e âmbito de acesso.');
    }
    for (const m of sqlText.matchAll(/with\s+check\s*\(\s*true\s*\)/gi)) add('Base de dados','high',file,lineAt(text,m.index),'Política de escrita permissiva','Rever papéis e âmbito de acesso.');
    for (const m of sqlText.matchAll(/security\s+definer/gi)) if (!/set\s+search_path\s*(?:=|to)\s*/i.test(sqlText.slice(m.index,m.index+1000))) add('Base de dados','medium',file,lineAt(text,m.index),'SECURITY DEFINER sem search_path próximo','Definir search_path explícito.');
    for (const m of sqlText.matchAll(/grant\s+all[\s\S]{0,160}?\bto\s+(?:anon|public)\b/gi)) add('Base de dados','high',file,lineAt(text,m.index),'GRANT ALL para anon/public','Rever privilégios.');
  }
  const refs = [];
  if (/\.html?$/i.test(file)) for (const m of text.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) refs.push(m);
  if (/\.css$/i.test(file)) for (const m of text.matchAll(/@import\s+(?:url\()?["']([^"']+)["']|url\(\s*["']?([^"')]+)["']?\s*\)/gi)) refs.push({0:m[0],index:m.index,1:m[1]||m[2]});
  if (/\.(?:mjs|cjs|js|jsx|ts|tsx)$/i.test(file)) for (const m of text.matchAll(/\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["'](\.[^"']+)["']|\brequire\s*\(\s*["'](\.[^"']+)["']\s*\)/g)) refs.push({0:m[0],index:m.index,1:m[1]||m[2]});
  for (const m of refs) if (!resolveLocal(file,m[1])) add('Arquitetura','medium',file,lineAt(text,m.index),'Referência local não resolvida',m[1],'heurístico');

  if (/\.(?:mjs|cjs|js|css|html?)$/i.test(file)) {
    const base = path.basename(file).replace(/\.[^.]+$/,'');
    if (base.length > 5 && !/^(index|main|app|config|vite|next|eslint|prettier)$/i.test(base) && !/^(test|validate|generate|prepare)-/i.test(base)) {
      const used = allFiles.some(other => other !== file && path.basename(other).includes(base)) || textFiles.some(other => other.file !== file && other.text.includes(base));
      if (!used) add('Arquitetura','low',file,null,'Possível ficheiro sem referência pelo nome','Pode ser usado por carregamento dinâmico ou rotas; não prova obsolescência.');
    }
  }
}

const files = trackedFiles();
const textFiles = [];
for (const file of files) {
  let stat;
  try { stat = fs.statSync(file); } catch { continue; }
  const ext = path.extname(file).toLowerCase() || '[sem extensão]';
  extensions.set(ext,(extensions.get(ext)||0)+1);
  inventory.push({file:relative(file),bytes:stat.size,extension:ext});
  if (stat.size > 1_000_000) add('Inventário','low',file,null,'Ficheiro superior a 1 MB',stat.size + ' bytes; conteúdo não analisado.');
  try {
    const bytes = fs.readFileSync(file);
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    const group = hashes.get(hash) || [];
    group.push(relative(file)); hashes.set(hash,group);
    if (stat.size <= maxTextBytes && /\.(?:html?|css|mjs|cjs|js|jsx|ts|tsx|json|ya?ml|sql|md|txt|xml|svg|toml|sh)$/i.test(file) && !bytes.includes(0)) textFiles.push({file,text:bytes.toString('utf8')});
  } catch (error) { add('Inventário','low',file,null,'Falha ao ler ficheiro',error.message); }
}
for (const item of textFiles) {
  scan(item.file,item.text,files,textFiles);
  if (/\.(?:mjs|cjs)$/i.test(item.file)) {
    const result = spawnSync(process.execPath,['--check',item.file],{cwd:root,encoding:'utf8'});
    if (result.status !== 0) add('Sintaxe','high',item.file,null,'Erro de sintaxe JavaScript',(result.stderr||result.stdout||'Sem detalhe.').trim().split('\n').slice(0,4).join(' '),'forte');
  }
}
for (const group of hashes.values()) if (group.length > 1) add('Manutenção','low',path.join(root,group[0]),null,'Ficheiros com conteúdo idêntico',group.join(' · '),'forte');

let previousReport = null;
try { previousReport = JSON.parse(fs.readFileSync(path.join(outputDir,'previous-report.json'),'utf8')); } catch {}
const fingerprint = f => [f.category,f.severity,f.file,f.title,f.evidence].join('|');
const previousSet = new Set((previousReport?.findings || []).map(fingerprint));
const currentSet = new Set(findings.map(fingerprint));
const comparison = previousReport ? {
  available:true,
  previousGeneratedAt:previousReport.generatedAt || null,
  previousFindings:(previousReport.findings || []).length,
  newFindings:findings.filter(f => !previousSet.has(fingerprint(f))),
  resolvedFindings:(previousReport.findings || []).filter(f => !currentSet.has(fingerprint(f)))
} : { available:false, reason:'Ainda não existe uma execução anterior guardada para esta branch.' };
const bySeverity = Object.fromEntries(['high','medium','low'].map(s => [s,findings.filter(f => f.severity===s).length]));
const byCategory = Object.fromEntries([...new Set(findings.map(f => f.category))].sort().map(category => [category,findings.filter(f => f.category===category).length]));
const report = {
  generatedAt:new Date().toISOString(),
  branch:process.env.GITHUB_REF_NAME||'local',
  commit:process.env.GITHUB_SHA||'local',
  files:files.length,
  textFilesAnalyzed:textFiles.length,
  findings:findings.length,
  bySeverity,
  byCategory,
  comparison,
  extensions:Object.fromEntries([...extensions.entries()].sort((a,b)=>b[1]-a[1])),
  inventory,
  findings
};
const markdown = [
  '# ATINA — Relatório de análise CI',
  '',
  '- Data: ' + report.generatedAt,
  '- Branch: ' + report.branch,
  '- Commit: ' + report.commit,
  '- Ficheiros versionados: ' + report.files,
  '- Ficheiros de texto analisados: ' + report.textFilesAnalyzed,
  '- Sinais: ' + report.findings.length + ' (alta: ' + bySeverity.high + ', média: ' + bySeverity.medium + ', baixa: ' + bySeverity.low + ')',
  '',
  '> Análise estática e heurística. Os sinais requerem revisão humana. A execução é apenas de leitura e não contacta serviços externos.',
  '',
  '## Inventário por extensão',
  ...Object.entries(report.extensions).map(([ext,count])=>'- ' + ext + ': ' + count),
  '',
  '## Resumo por categoria',
  ...Object.entries(byCategory).map(([category,count]) => '- ' + category + ': ' + count),
  '',
  '## Resultados',
  ...(findings.length ? findings.map((f,i)=>(i+1)+'. ['+f.severity.toUpperCase()+'] '+f.category+' — '+f.title+' | '+f.file+(f.line?':'+f.line:'')+' — '+f.evidence) : ['Sem sinais detetados pelas regras ativas.']),
  '',
  '## Comparação com a execução anterior',
  ...(comparison.available ? [
    '- Execução anterior: ' + comparison.previousGeneratedAt,
    '- Sinais anteriores: ' + comparison.previousFindings,
    '- Novos sinais: ' + comparison.newFindings.length,
    '- Sinais resolvidos: ' + comparison.resolvedFindings.length,
    ...(comparison.newFindings.length ? comparison.newFindings.map(f => '- NOVO: ' + f.category + ' — ' + f.title + ' (' + f.file + ')') : ['- Sem novos sinais.']),
    ...(comparison.resolvedFindings.length ? comparison.resolvedFindings.map(f => '- RESOLVIDO: ' + f.category + ' — ' + f.title + ' (' + f.file + ')') : ['- Sem sinais resolvidos.'])
  ] : ['- ' + comparison.reason]),
  '',
  '## Limitações',
  '- Referências dinâmicas e rotas condicionais podem não ser detetadas.',
  '- Não mede cobertura real nem confirma vulnerabilidades.',
  '- Ficheiros acima de 1 MB são inventariados, mas não analisados em conteúdo.',
  '- Não altera ficheiros/dados, não publica e não acede ao Supabase.'
].join('\n');

fs.mkdirSync(outputDir,{recursive:true});
fs.writeFileSync(path.join(outputDir,'report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(outputDir,'report.md'),markdown+'\n');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,markdown+'\n');
process.stdout.write('ATINA CI: ' + report.files + ' ficheiros inventariados, ' + report.textFilesAnalyzed + ' analisados, ' + report.findings.length + ' sinais. Relatórios em artifacts/atina-ci-analysis/.\n');
const syntaxFindings = findings.filter(f => f.category === 'Sintaxe' && f.severity === 'high');
if (syntaxFindings.length) {
  process.stdout.write('Falhas de sintaxe: ' + syntaxFindings.map(f => f.file + ' — ' + f.evidence).join(' | ') + '\n');
}
