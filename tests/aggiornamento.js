/* Un telefono con la versione vecchia deve aggiornarsi da solo, senza chiudere e riaprire, e conservare la partita.
   Uso: node tests/aggiornamento.js [cartella-con-una-versione-precedente]   (serve Playwright) */
'use strict';
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const NUOVA = path.join(__dirname, '..'), VECCHIA = process.argv[2];
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let vecchia = true;
const server = http.createServer((q, r) => {
  const nome = new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html');
  fs.readFile(path.join(vecchia && VECCHIA ? VECCHIA : NUOVA, nome), (e, b) => {
    if (!e && vecchia && !VECCHIA) b = nome === '/sw.js' ? String(b).replace(/solveit-v\d+/, 'solveit-v0') : nome === '/gioco.js' ? String(b).replace(/VERSIONE = \d+/, 'VERSIONE = 0') : b;
    r.writeHead(e ? 404 : 200, { 'content-type': TIPI[path.extname(nome)] || 'text/plain', 'cache-control': 'max-age=600' }); r.end(b);
  });
});
(async () => {
  await new Promise((ok) => server.listen(0, ok));
  const url = `http://localhost:${server.address().port}/`, b = await chromium.launch(), p = await (await b.newContext()).newPage();
  p.setDefaultTimeout(10000);
  const attesa = 'versione ' + fs.readFileSync(path.join(NUOVA, 'gioco.js'), 'utf8').match(/VERSIONE = (\d+)/)[1];
  await p.goto(url); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload();
  await p.click('[data-act="nuova"]'); if (await p.locator('[data-act="nomi"]').count()) await p.click('[data-act="nomi"]'); await p.click('[data-act="inizia"]');
  const prima = await p.evaluate(() => localStorage.getItem('solveit.banda'));
  assert(!(await p.content()).includes(attesa));
  vecchia = false;
  // dalla versione vecchia: basta riaprire una volta. Dalla nuova in poi: basta tornare sull'app.
  if (VECCHIA) await p.goto(url); else await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForFunction((t) => document.body.textContent.includes(t), attesa);
  assert.equal(await p.evaluate(() => localStorage.getItem('solveit.banda')), prima, 'partita persa');
  if (!VECCHIA) await p.click('[data-act="riprendi"]'); // una versione precedente può avere partite con regole diverse
  assert.deepEqual((await p.evaluate(() => caches.keys())).length, 1);
  await b.close(); server.close(); console.log('aggiornamento: la versione nuova arriva da sola, partita conservata');
})().catch((e) => { console.error(e); process.exit(1); });
