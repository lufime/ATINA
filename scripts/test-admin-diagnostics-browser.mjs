import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const html = await readFile(resolve(root, 'admin-diagnostico.html'), 'utf8');
const fixturePage = '<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ATINA teste</title></head><body><main><h1>Teste</h1></main></body></html>';
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/admin-diagnostico.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html); return;
  }
  if (path === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(fixturePage); return;
  }
  if (path === '/sw.js') {
    res.writeHead(200, { 'content-type': 'text/javascript' }); res.end('self.addEventListener("install",()=>{});'); return;
  }
  res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found');
});
await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
const address = server.address();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route => route.fulfill({
    status: 200, contentType: 'application/javascript',
    body: `window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:'test-session'}}}),signInWithPassword:async()=>({data:{session:{access_token:'test-session'}},error:null}),signOut:async()=>({error:null})}})};`
  }));
  await page.addInitScript(({ adminHtml, pageHtml }) => {
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
    const tree = { sha: 'fixture-tree', truncated: false, tree: [
      { type: 'blob', path: 'index.html', sha: 'index-sha', size: pageHtml.length },
      { type: 'blob', path: 'admin-diagnostico.html', sha: 'admin-sha', size: adminHtml.length },
      { type: 'blob', path: 'tests/admin-full-audit-runner.test.cjs', sha: 'test-sha', size: 100 },
      { type: 'blob', path: '.github/workflows/test-admin-diagnostics-browser.yml', sha: 'workflow-sha', size: 100 }
    ] };
    window.fetch = async (input, init = {}) => {
      const url = String(input);
      const method = String(init.method || 'GET').toUpperCase();
      if (url.includes('/functions/v1/atina-error-reports-admin') && method === 'GET') return json({ reports: [{
        report_id: 'report-fixture-1', category: 'technical', status: 'new', nickname: 'Teste',
        created_at: '2026-12-05T00:00:00.000Z', description: 'Erro simulado para validação do centro',
        screenshot_url: null, game_version: 'fixture', game_area: 'admin', internal_note: ''
      }] });
      if (url.includes('/functions/v1/atina-error-reports-admin') && method === 'PATCH') return json({ report: { updated_at: '2026-12-05T00:01:00.000Z' } });
      if (url.includes('/functions/v1/atina-error-reports-admin') && method === 'DELETE') return json({ screenshot_cleanup_warning: false });
      if (url.includes('/functions/v1/atina-admin-db-explorer')) return json({ tables: [], checked_at: '2026-12-05T00:00:00.000Z' });
      if (url === 'https://api.github.com/repos/lufime/ATINA') return json({ default_branch: 'main' });
      if (url.includes('/git/trees/')) return json(tree);
      if (url.includes('/actions/runs?')) return json({ workflow_runs: [] });
      if (url.startsWith('https://raw.githubusercontent.com/lufime/ATINA/')) {
        const path = decodeURIComponent(url.split('/main/')[1] || '');
        return new Response(path === 'admin-diagnostico.html' ? adminHtml : pageHtml, { status: 200, headers: { 'content-type': 'text/plain' } });
      }
      if (url.startsWith(location.origin + '/')) {
        const path = new URL(url).pathname;
        if (path === '/index.html') return new Response(pageHtml, { status: 200, headers: { 'content-type': 'text/html' } });
        if (path === '/admin-diagnostico.html') return new Response(pageHtml, { status: 200, headers: { 'content-type': 'text/html' } });
        if (path === '/sw.js') return new Response('self.addEventListener("install",()=>{});', { status: 200, headers: { 'content-type': 'text/javascript' } });
      }
      return json({ ok: true, method });
    };
  }, { adminHtml: html, pageHtml: fixturePage });
  await page.goto(`http://127.0.0.1:${address.port}/admin-diagnostico.html`);
  await page.waitForFunction(() => !document.getElementById('workspace').classList.contains('hidden'));
  assert.equal(await page.locator('#loginPanel').isVisible(), false, 'sessão simulada deve abrir o espaço administrativo');
  await page.getByRole('button', { name: 'Auditoria de código' }).click();
  assert.equal(await page.locator('[data-panel="codeAudit"]').isVisible(), true, 'navegação entre separadores deve funcionar');
  await page.getByRole('button', { name: 'Diagnóstico' }).click();
  await page.getByRole('button', { name: 'Executar análise integral e gerar plano' }).click();
  await page.waitForFunction(() => /Análise integral concluída|Análise integral terminada com|Análise integral foi interrompida/.test(document.getElementById('fullAuditStatus').textContent), { timeout: 60000 });
  const result = await page.locator('#fullAuditStatus').innerText();
  assert.match(result, /Análise integral concluída/, 'as três auditorias devem terminar no ambiente isolado');
  assert.match(await page.locator('#diagStatus').innerText(), /Concluído/);
  assert.match(await page.locator('#codeAuditStatus').innerText(), /Auditoria concluída/);
  assert.match(await page.locator('#functionalAuditStatus').innerText(), /Auditoria concluída/);
  assert.match(await page.locator('#planList').innerText(), /Plano criado/);
  assert.equal(await page.locator('#runFullAudit').isDisabled(), false, 'o botão deve ser reativado no fim');
  await page.getByRole('button', { name: 'Erros', exact: true }).click();
  await page.waitForFunction(() => /1 report\(s\) carregados/.test(document.getElementById('reportsStatus').textContent));
  assert.match(await page.locator('#reportsList').innerText(), /Erro simulado para validação do centro/);
  await page.locator('#reportsList article select').selectOption('resolved');
  await page.getByRole('button', { name: 'Guardar alterações' }).click();
  await page.waitForFunction(() => /Report atualizado/.test(document.getElementById('reportsStatus').textContent));
  assert.match(await page.locator('#reportsList').innerText(), /Resolvido/);
  console.log('PASS: login, auditorias, plano, gestão de reports e atualização simulada sem acesso à produção.');

} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
