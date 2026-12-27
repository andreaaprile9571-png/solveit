/* Le 70 indagini archiviate (archivio.html) devono restare giocabili: soluzione giusta, 100/100, console pulita.
   Uso: node tests/archivio.js   (serve Playwright) */
'use strict';
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const RADICE = path.join(__dirname, '..');
const casi = JSON.parse(fs.readFileSync(path.join(RADICE, 'data/indagini.json')));
const server = http.createServer((q, r) => fs.readFile(path.join(RADICE, new URL(q.url, 'http://x').pathname), (e, b) => {
  const t = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
  r.writeHead(e ? 404 : 200, { 'content-type': t[path.extname(q.url.split('?')[0])] || 'text/plain' }); r.end(b);
}));
(async () => {
  await new Promise((ok) => server.listen(0, ok));
  const url = `http://localhost:${server.address().port}/archivio.html`, browser = await chromium.launch();
  let n = 0;
  await Promise.all([{ width: 390, height: 844 }, { width: 820, height: 1180 }].flatMap((viewport) => [0, 1].map(async (resto) => {
    const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' }), p = await ctx.newPage(), errori = [];
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errori.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
    await p.goto(url); await p.waitForSelector('.modes');
    for (const d of casi.filter((_, i) => i % 2 === resto)) {
      await p.evaluate((id) => { S.game = null; go('#/caso/' + id); }, d.id);
      await p.click(`[data-act="start"][data-id="${d.id}"]`);
      await p.waitForSelector('[data-act="reveal"],[data-act="toPrologue"]');
      while (await p.$('[data-act="reveal"]')) { await p.click('[data-act="reveal"]'); await p.click('[data-act="nextPass"]'); }
      if (await p.$('[data-act="toPrologue"]')) await p.click('[data-act="toPrologue"]');
      await p.click('[data-act="begin"]'); await p.click('[data-act="toAccuse"]');
      for (const x of d.deduzioni) await p.click(`[data-act="igPick"][data-d="${x.id}"][data-v="0"]`);
      await p.click('[data-act="igConfirm"]');
      assert.equal(await p.textContent('.score'), '100/100', d.id); n++;
    }
    assert.deepEqual(errori, []); await ctx.close();
  })));
  await browser.close(); server.close(); console.log(`archivio: ${n} partite da 100/100 (${casi.length} indagini su iPhone e iPad)`);
})().catch((e) => { console.error(e); process.exit(1); });
