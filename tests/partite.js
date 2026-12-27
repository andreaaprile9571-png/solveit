/* Gioca partite complete nel browser, toccando i pulsanti, su iPhone e iPad.
   Uso: node tests/partite.js [cartella-per-le-schermate]   (serve Playwright) */
'use strict';
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const RADICE = path.join(__dirname, '..'), FOTO = process.argv[2];
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const f = path.join(RADICE, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPI[path.extname(f)] || 'text/plain' }); r.end(b); });
});
const SCHERMI = { 'iphone-se': [320, 568], iphone: [390, 844], ipad: [820, 1180], 'ipad-orizzontale': [1180, 820] };
const NOMI = ['Massimiliano', 'Anna', '<b>Lu</b>', "D'Angelo"];

(async () => {
  await new Promise((ok) => server.listen(0, ok));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  let partite = 0;
  const solo = process.env.SCHERMO;
  await Promise.all(Object.entries(SCHERMI).filter(([k]) => !solo || k === solo).map(async ([nome, [width, height]]) => {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true });
    const p = await ctx.newPage(), errori = [], viste = new Set();
    p.on('pageerror', (e) => errori.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
    const tocca = (sel) => p.click(sel, { timeout: 5000 });
    const act = (a) => tocca(`#app [data-act="${a}"]`);
    const stato = () => p.evaluate(() => JSON.parse(localStorage.getItem('solveit.banda')));
    const campo = (c, v) => tocca(`[data-campo="${c}"][data-v="${v}"]`);
    const controlla = async (dove) => {
      const k = await p.evaluate(() => ({ largo: document.documentElement.scrollWidth - innerWidth,
        piccoli: [...document.querySelectorAll('button')].filter((b) => b.offsetHeight && b.offsetHeight < 48).map((b) => b.textContent),
        fuori: [...document.querySelectorAll('button')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent) }));
      const spezzati = await p.evaluate(() => [...document.querySelectorAll('.scelta, .contro > div')].filter((el) => {
        const r = document.createRange(); r.selectNodeContents(el); return !/\s/.test(el.textContent.trim()) && new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1; }).map((el) => el.textContent));
      assert.deepEqual(spezzati, [], `${nome} ${dove}: nomi spezzati su due righe`);
      assert(k.largo <= 0, `${nome} ${dove}: la pagina esce dallo schermo di ${k.largo}px`);
      assert.deepEqual([...k.piccoli, ...k.fuori], [], `${nome} ${dove}: pulsanti piccoli o tagliati`);
      if (FOTO && !viste.has(dove)) { viste.add(dove); await p.screenshot({ path: path.join(FOTO, `${nome}-${dove}.png`), fullPage: false }); }
    };
    // «Passa il telefono»: sulla schermata pubblica non deve esserci niente di segreto
    const passa = async (dove, fai) => {
      for (let i = 0; i < 4; i++) {
        assert.equal(await p.locator('#app [data-act="fatto"]').count(), 0);
        await controlla('passa');
        await act('scopri'); if (fai) await fai(i);
        await controlla(`${dove}${(await stato()).infiltrato === i ? '-infiltrato' : ''}`);
        await act('fatto');
      }
    };
    await p.goto(url); await controlla('home');
    await act('regole'); await controlla('regole'); await tocca('.modal [data-act="chiudi"]');

    for (const catturato of [true, false]) {
      await act(catturato ? 'nuova' : 'rivincita');
      if (catturato) {
        for (let i = 0; i < 4; i++) await p.fill(`[data-nome="${i}"]`, i ? NOMI[i] : NOMI[1].toUpperCase());
        await act('inizia'); assert.equal(await p.locator('[role=alert]').count(), 1, 'nomi doppi accettati');
        await p.fill('[data-nome="0"]', NOMI[0]);
      }
      await controlla('nomi'); await act('inizia');
      // ricaricare mentre si legge un segreto deve coprirlo
      await act('scopri'); assert.equal(await p.locator('#app [data-act="fatto"]').count(), 1);
      await p.reload(); await act('riprendi'); assert.equal(await p.locator('#app [data-act="fatto"]').count(), 0, 'segreto visibile dopo la ricarica');
      await passa('ruolo');
      for (let t = 1; t <= 4; t++) {
        let g = await stato(); const I = g.infiltrato;
        await tocca('#app [data-campo="compagno"]'); await controlla('squadra'); await act('squadra');
        g = await stato(); const r = g.round[t - 1], domande = new Set();
        await passa('mossa', async (i) => {
          assert(await p.locator('#app [data-act="fatto"]').isDisabled(), 'si può proseguire senza scegliere');
          if (i === r.capo || i === r.compagno) await campo('mossa', (i + t) % 2 ? 'tocca' : 'onesto');
          await campo('pedina', (i + t % 3 + 1) % 4);
          assert(await p.locator('#app [data-act="fatto"]').isDisabled());
          domande.add((await p.locator('#app [data-campo]').count()) - (i === r.capo || i === r.compagno ? 2 : 0));
          await campo('terza', (i + 1) % 4);
        });
        assert.equal(domande.size, 1, 'l’infiltrato ha un numero di scelte diverso dai ladri');
        await controlla('esito-colpo');
        g = await stato(); const pubblico = await p.textContent('#app');
        assert(pubblico.includes(g.round[t - 1].manca ? 'Manca qualcosa' : 'Il bottino è intero') && !/due parti|una parte/.test(pubblico));
        await act('soffiate');
        await passa('soffiata', async (i) => {
          const x = g.round[t - 1], va = i === x.capo || i === x.compagno;
          assert.equal((await p.textContent('#app')).includes('Che cosa sai del colpo'), va && x.manca > 0);
          if (va && x.manca && i !== I) await controlla(`colpo-visto-${x.mosse[i]}-${x.manca}`);
        });
        await controlla('duello'); await act('duelloAvanti'); await act('via'); await controlla('duello-tempo');
        await act('duelloAvanti'); await act('duelloAvanti');
        g = await stato(); const d = g.round[t - 1].duello;
        for (const j of [0, 1, 2, 3].filter((i) => !d.includes(i))) await campo('crede' + j, d[t % 2]);
        await controlla('giudizio'); await act('giudizio');
        await act('via'); await act('piu'); await controlla('dibattito');
        const [m, s] = (await p.textContent('#tempo')).split(':').map(Number); assert(m * 60 + s > 290, 'il minuto in più non si è aggiunto');
        // una partita interrotta riprende allo stesso punto, con il tempo che continua
        await p.reload(); await act('riprendi'); assert.equal((await stato()).fase, 'dibattito');
        await act('alVoto');
        await passa('voto', (i) => campo('voto', t === 1 ? (i + 1) % 4 : i === 0 ? 1 : 0));
        await controlla('esito-voto');
        await tocca('#app [data-act="registro"]'); await controlla('registro'); await tocca('.modal [data-act="chiudi"]');
        await act('dopoVoto');
      }
      for (let i = 0; i < 4; i++) { if (!i) await controlla('arringa'); await act('arringa'); }
      const I = (await stato()).infiltrato;
      await passa('voto-finale', (i) => campo('voto', i !== I && (catturato || i !== (I + 1) % 4) ? I : (I + 2) % 4 === i ? (I + 3) % 4 : (I + 2) % 4));
      const g = await stato();
      assert.equal(g.fase, 'esito'); assert.equal(g.esito.preso, catturato);
      assert(await p.locator('.stamp', { hasText: catturato ? 'INCASTRATO' : 'FUGA RIUSCITA' }).count());
      assert.equal(await p.locator('#app h1 b').count(), 0, 'un nome è stato letto come HTML');
      await controlla(catturato ? 'esito-preso' : 'esito-fuga'); partite++;
    }
    // offline: pagina, caratteri e gioco devono aprirsi senza rete
    await p.evaluate(() => navigator.serviceWorker.ready); await p.reload();
    await ctx.setOffline(true); await p.goto(url + '?offline');
    await act('nuova');
    assert(await p.evaluate(() => document.fonts.load('20px "Special Elite"').then((f) => f.length > 0)), 'caratteri non disponibili offline');
    assert.deepEqual(errori, [], nome); await ctx.close();
  }));
  await browser.close(); server.close();
  console.log(`browser: ${partite} partite complete su ${Object.keys(SCHERMI).length} schermi, offline compreso, nessun errore in console`);
})().catch((e) => { console.error(e); process.exit(1); });
