#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outArg = process.argv.indexOf('--output');
const out = path.resolve(outArg >= 0 ? process.argv[outArg + 1] : 'ci-audit');
const ignored = new Set(['.git', 'node_modules', 'coverage', 'dist', 'build', '.jekyll-cache']);
const sourceExt = new Set(['.html', '.htm', '.js', '.mjs', '.cjs', '.css', '.json', '.yml', '.yaml', '.sql', '.md']);
const codeExt = new Set(['.js', '.mjs', '.cjs']);
const files = [];
const index = new Map();
const findings = [];
const refs = [];
const operations = [];
const syntax = [];
const incoming = new Map();

function add(level, area, file, message, evidence = '') {
  findings.push({ level, area, file, message, evidence });
}
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) {
      const rel = path.relative(root, full).split(path.sep).join('/');
      const row = { full, rel, ext: path.extname(rel).toLowerCase(), size: fs.statSync(full).size };
      files.push(row);
      index.set(rel, row);
    }
  }
}
function content(row) {
  try { return fs.readFileSync(row.full, 'utf8'); } catch { return ''; }
}
function localTarget(from, raw) {
  let value = String(raw || '').trim();
  if (!value || value.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) return null;
  if (/[{}<>]/.test(value)) return null;
  value = value.split('#')[0].split('?')[0];
  if (!value) return null;
  const candidate = value.startsWith('/') ? value.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(from), value));
  if (candidate.startsWith('../')) return null;
  const candidates = [candidate, candidate + '/index.html'];
  if (!path.posix.extname(candidate)) candidates.push(candidate + '.html', candidate + '.js', candidate + '.css', candidate + '.json');
  return candidates.find(item => index.has(item)) || null;
}
function count(text, regex) { return [...text.matchAll(regex)].length; }

walk(root);
files.sort((a, b) => a.rel.localeCompare(b.rel));
const source = files.filter(f => sourceExt.has(f.ext));
const code = files.filter(f => codeExt.has(f.ext));
const html = files.filter(f => f.ext === '.html' || f.ext === '.htm');
const tests = files.filter(f => /(^|\/)(test|tests|__tests__)(\/|$)|(^|\/)test-[^/]+\.(mjs|cjs|js)$/.test(f.rel));

for (const file of source) {
  const text = content(file);
  if (!text) continue;
  if (file.ext === '.html' || file.ext === '.htm') {
    const ids = new Set();
    for (const match of text.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
      if (ids.has(match[1])) add('medium', 'interface', file.rel, 'ID HTML duplicado: ' + match[1]);
      ids.add(match[1]);
    }
    for (const match of text.matchAll(/<img\\b[^>]*>/gi)) {
      if (!/\\balt\\s*=/.test(match[0])) add('medium', 'accessibility', file.rel, 'Imagem sem atributo alt', match[0].slice(0, 180));
    }
    for (const match of text.matchAll(/<button\\b([^>]*)>([\\s\\S]*?)<\\/button\\s*>/gi)) {
      const label = match[2].replace(/<[^>]*>/g, '').trim();
      if (!label && !/\\b(?:aria-label|title)\\s*=/.test(match[1])) add('low', 'accessibility', file.rel, 'Botão sem texto acessível estático', 'Pode receber nome acessível por JavaScript.');
    }
    if (!/name=["']viewport["']/i.test(text)) add('medium', 'responsive', file.rel, 'Meta viewport não encontrada');
    for (const match of text.matchAll(/\b(?:href|src|poster|action)\s*=\s*["']([^"']+)["']/gi)) {
      const raw = match[1];
      const target = localTarget(file.rel, raw);
      if (target) {
        incoming.set(target, (incoming.get(target) || 0) + 1);
        refs.push({ from: file.rel, to: target, raw });
      } else if (raw && !/^(#|https?:|mailto:|tel:|data:|blob:|javascript:|\/\/)/i.test(raw) && !/[{}<>]/.test(raw)) {
        const cleaned = raw.split('#')[0].split('?')[0];
        if (cleaned && !cleaned.endsWith('/')) add('medium', 'references', file.rel, 'Referência local não resolvida: ' + raw, 'Confirmar se o recurso é gerado ou carregado dinamicamente.');
      }
    }
    for (const match of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      const tag = match[0].slice(0, match[0].indexOf('>'));
      const typeMatch = tag.match(/\btype\s*=\s*["']([^"']+)["']/i);
      if (/\bsrc\s*=/.test(tag) || !match[1].trim() || (typeMatch && !/^(?:module|text\/(?:java|ecma)script|application\/(?:java|ecma)script)$/i.test(typeMatch[1])) || /\bimport\s|^\s*export\s/m.test(match[1])) continue;
      const result = spawnSync(process.execPath, ['--check'], { input: match[1], encoding: 'utf8' });
      if (result.status !== 0) syntax.push({ file: file.rel, detail: (result.stderr || result.stdout || 'Sintaxe inválida').trim().slice(0, 400) });
    }
  }
  if (file.ext === '.css') {
    for (const match of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
      const raw = match[1].trim();
      if (/^(data:|https?:|\/\/|#)/i.test(raw)) continue;
      const target = localTarget(file.rel, raw);
      if (target) { incoming.set(target, (incoming.get(target) || 0) + 1); refs.push({ from: file.rel, to: target, raw }); }
      else if (!/[{}<>]/.test(raw)) add('low', 'references', file.rel, 'Recurso CSS não resolvido: ' + raw);
    }
  }
  if (codeExt.has(file.ext)) {
    const importPatterns = [
      /\\bimport\\s*(?:[^'";]*?\\sfrom\\s*)?["']([^"']+)["']/g,
      /\\bexport\\s+[^'";]*?\\sfrom\\s*["']([^"']+)["']/g,
      /\\bimport\\s*\\(\\s*["']([^"']+)["']\\s*\\)/g,
      /\\brequire\\s*\\(\\s*["']([^"']+)["']\\s*\\)/g
    ];
    for (const regex of importPatterns) for (const match of text.matchAll(regex)) {
      const raw = match[1];
      if (!raw.startsWith('.') && !raw.startsWith('/')) continue;
      const target = localTarget(file.rel, raw);
      if (target) { incoming.set(target, (incoming.get(target) || 0) + 1); refs.push({ from: file.rel, to: target, raw, kind: 'javascript-import' }); }
      else add('medium', 'dependencies', file.rel, 'Importação local não resolvida: ' + raw, 'Confirmar alias, extensão ou carregamento gerado.');
    }
    const result = spawnSync(process.execPath, ['--check', file.full], { encoding: 'utf8' });
    if (result.status !== 0) syntax.push({ file: file.rel, detail: (result.stderr || result.stdout || 'Sintaxe inválida').trim().slice(0, 400) });
    const checks = [
      ['high', 'Possível credencial literal', /\b(?:service_role|secret[_-]?key|private[_-]?key)\b\s*[:=]\s*["'][^"']{12,}["']/gi],
      ['medium', 'Uso de eval ou new Function', /\beval\s*\(|\bnew\s+Function\s*\(/g],
      ['medium', 'Atribuição a innerHTML', /\.innerHTML\s*=/g],
      ['low', 'Uso de document.write', /\bdocument\.write\s*\(/g]
    ];
    for (const [level, label, regex] of checks) {
      const matches = count(text, regex);
      if (matches) add(level, 'security', file.rel, label + ' (' + matches + ' ocorrência(s))', 'Padrão estático para revisão, não prova automática de vulnerabilidade.');
    }
    const patterns = [
      ['http', /\bfetch\s*\(/g],
      ['data', /\.from\s*\(|\.rpc\s*\(|functions\.invoke\s*\(/g],
      ['auth', /\b(?:signInWithPassword|signOut|getSession|onAuthStateChange|refreshSession)\s*\(/g],
      ['storage', /\b(?:localStorage|sessionStorage|indexedDB)\b/g],
      ['navigation', /\b(?:location\.(?:href|assign|replace)|history\.pushState)\b/g],
      ['realtime', /\b(?:WebSocket|BroadcastChannel)\b|\.channel\s*\(/g],
      ['forms', /\brequestSubmit\s*\(|\.submit\s*\(/g]
    ];
    for (const [kind, regex] of patterns) {
      const matches = count(text, regex);
      if (matches) operations.push({ file: file.rel, kind, count: matches });
    }
  }
  if (file.size > 600000 && sourceExt.has(file.ext)) add('medium', 'performance', file.rel, 'Ficheiro de fonte com ' + Math.round(file.size / 1024) + ' KB', 'Rever oportunidade de divisão; dimensão elevada não é erro por si só.');
}
for (const file of html) {
  const text = content(file);
  for (const match of text.matchAll(/\btarget\s*=\s*["']_blank["']/gi)) {
    const tag = text.slice(match.index, text.indexOf('>', match.index) + 1);
    if (!/\brel\s*=\s*["'][^"']*(noopener|noreferrer)/i.test(tag)) add('medium', 'security', file.rel, 'target=_blank sem noopener/noreferrer na mesma tag');
  }
}
for (const item of syntax) add('high', 'syntax', item.file, 'Falha de sintaxe JavaScript', item.detail);

const hashes = new Map();
for (const file of files) {
  if (!sourceExt.has(file.ext) || file.size < 80 || file.size > 8000000) continue;
  const hash = crypto.createHash('sha256').update(fs.readFileSync(file.full)).digest('hex');
  if (hashes.has(hash)) add('low', 'duplicates', file.rel, 'Conteúdo idêntico a ' + hashes.get(hash), 'SHA-256 ' + hash);
  else hashes.set(hash, file.rel);
}
const entries = new Set(['index.html', 'administrator.html', 'admin-diagnostico.html']);
for (const file of files) {
  if (!['.js', '.mjs', '.cjs', '.css', '.html'].includes(file.ext) || file.size < 80) continue;
  if (entries.has(file.rel) || incoming.has(file.rel) || /(^|\/)(tests?|docs|\.github)(\/|$)/.test(file.rel)) continue;
  add('low', 'legacy-candidates', file.rel, 'Sem referência HTML/CSS estática detetada; candidato a revisão, não prova de código abandonado', 'Pode ter entrada dinâmica, convenção ou consumidor externo.');
}
const testPaths = tests.map(f => f.rel);
for (const file of code) {
  const base = path.basename(file.rel).replace(/\.(js|mjs|cjs)$/i, '').toLowerCase();
  const related = testPaths.some(t => t.toLowerCase().includes(base));
  if (!related && !file.rel.startsWith('.github/')) add('low', 'test-coverage', file.rel, 'Sem teste com correspondência nominal', 'A cobertura real requer instrumentação e execução dos percursos.');
}
const opCounts = {};
for (const op of operations) opCounts[op.kind] = (opCounts[op.kind] || 0) + op.count;
const summary = {
  files: files.length, sourceFiles: source.length, codeFiles: code.length, htmlFiles: html.length,
  testFiles: tests.length, resolvedReferences: refs.length, detectedOperations: operations.reduce((n, x) => n + x.count, 0),
  findings: findings.length, high: findings.filter(x => x.level === 'high').length,
  medium: findings.filter(x => x.level === 'medium').length, low: findings.filter(x => x.level === 'low').length
};
const report = {
  generatedAt: new Date().toISOString(), commit: process.env.GITHUB_SHA || 'local',
  branch: process.env.GITHUB_REF_NAME || 'local', mode: 'read-only-static-analysis',
  summary, operationCounts: opCounts, findings, references: refs, syntaxFailures: syntax,
  testFiles: testPaths,
  limitations: [
    'Análise estática por padrões; não substitui execução nem análise AST completa.',
    'Candidatos a código legado não são prova de código abandonado e nunca são removidos automaticamente.',
    'Correspondência nominal de testes não prova cobertura funcional real.',
    'Achados de segurança exigem revisão contextual.',
    'Nenhuma consulta ou alteração é feita ao Supabase.'
  ]
};
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'audit-report.json'), JSON.stringify(report, null, 2) + '\n');
const lines = ['# ATINA — auditoria profunda CI', '', '- Data: ' + report.generatedAt, '- Commit: ' + report.commit, '- Branch: ' + report.branch, '- Modo: análise estática apenas de leitura', '', '## Resumo', '', '| Métrica | Valor |', '|---|---:|'];
for (const [key, value] of Object.entries(summary)) lines.push('| ' + key + ' | ' + value + ' |');
lines.push('', '## Operações identificadas', '');
for (const [key, value] of Object.entries(opCounts)) lines.push('- ' + key + ': ' + value);
lines.push('', '## Achados', '');
for (const item of findings) lines.push('- **' + item.level.toUpperCase() + ' · ' + item.area + ' · ' + item.file + '** — ' + item.message + (item.evidence ? ' (' + item.evidence + ')' : ''));
if (!findings.length) lines.push('Nenhum padrão sinalizado nesta execução.');
lines.push('', '## Limitações', '');
for (const item of report.limitations) lines.push('- ' + item);
lines.push('', 'O relatório não remove, altera nem corrige ficheiros automaticamente.', '');
fs.writeFileSync(path.join(out, 'audit-report.md'), lines.join('\n'));
console.log('ATINA CI deep audit');
console.log(JSON.stringify(summary, null, 2));
console.log('Relatórios gerados em ' + out);
console.log('Achados de prioridade alta:', JSON.stringify(findings.filter(item => item.level === 'high')));
