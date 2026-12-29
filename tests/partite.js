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
const NOMI = ['Massimiliano', 'Anna', '<b>Lu</b>', "D'Angelo", 'Mariafranca', 'Bo', 'Mariavittori', 'Gió', 'Ermenegildo', 'WWWWWWWWWWWW'];
// giocatori, infiltrati, presi o no: ogni schermo comincia con la partita in quattro
const TAVOLI = { 'iphone-se': [[4, 1, true], [10, 3, false], [6, 2, true]], iphone: [[4, 1, true], [4, 1, false], [9, 3, true], [7, 2, false]],
  ipad: [[4, 1, true], [5, 1, false], [10, 1, true]], 'ipad-orizzontale': [[4, 1, true], [8, 2, false], [6, 1, true]] };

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
        fuori: [...document.querySelectorAll('button, .voci > div')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent) }));
      const spezzati = await p.evaluate(() => [...document.querySelectorAll('.scelta')].filter((el) => {
        const r = document.createRange(); r.selectNodeContents(el); return !/\s/.test(el.textContent.trim()) && new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1; }).map((el) => el.textContent));
      assert.deepEqual(spezzati, [], `${nome} ${dove}: nomi spezzati su due righe`);
      assert(k.largo <= 0, `${nome} ${dove}: la pagina esce dallo schermo di ${k.largo}px`);
      assert.deepEqual([...k.piccoli, ...k.fuori], [], `${nome} ${dove}: pulsanti piccoli o tagliati`);
      if (FOTO && !viste.has(dove)) { viste.add(dove); await p.screenshot({ path: path.join(FOTO, `${nome}-${dove}.png`), fullPage: false }); }
    };
    let P = 4, K = 1, coda = '';
    const T = () => Array.from({ length: P }, (_, i) => i);
    // «Passa il telefono»: sulla schermata pubblica non deve esserci niente di segreto
    const passa = async (dove, fai) => {
      for (let i = 0; i < P; i++) {
        assert.equal(await p.locator('#app [data-act="fatto"]').count(), 0);
        await controlla('passa' + coda);
        await act('scopri'); if (fai) await fai(i);
        await controlla(`${dove}${(await stato()).infiltrati.includes(i) ? '-infiltrato' : ''}${coda}`);
        await act('fatto');
      }
    };
    await p.goto(url); await controlla('home');
    await act('regole'); await controlla('regole'); await tocca('.modal [data-act="chiudi"]');

    for (const [n, [giocatori, spie, catturato]] of TAVOLI[nome].entries()) {
      P = giocatori; K = spie; coda = P === 4 ? '' : `-${P}-${K}`;
      if (n) { // la rivincita propone lo stesso tavolo, ma si può cambiare
        const prima = (await stato()).nomi.length;
        await act('rivincita'); assert.equal(await p.locator('[data-nome]').count(), prima); await act('quanti');
      } else await act('nuova');
      await campo('p', P); await campo('k', K); await controlla('tavolo' + coda);
      await act('nomi'); assert.equal(await p.locator('[data-nome]').count(), P);
      if (n) for (const i of T()) await p.fill(`[data-nome="${i}"]`, NOMI[i]);
      else {
        for (let i = 0; i < 4; i++) await p.fill(`[data-nome="${i}"]`, i ? NOMI[i] : NOMI[1].toUpperCase());
        await act('inizia'); assert.equal(await p.locator('[role=alert]').count(), 1, 'nomi doppi accettati');
        await p.fill('[data-nome="0"]', NOMI[0]);
      }
      await controlla('nomi' + coda); await act('inizia');
      // ricaricare mentre si legge un segreto deve coprirlo
      await act('scopri'); assert.equal(await p.locator('#app [data-act="fatto"]').count(), 1);
      await p.reload(); await act('riprendi'); assert.equal(await p.locator('#app [data-act="fatto"]').count(), 0, 'segreto visibile dopo la ricarica');
      await passa('ruolo');
      const giri = P < 9 ? 4 : 3;
      for (let t = 1; t <= giri; t++) {
        let g = await stato(); const spia = (i) => g.infiltrati.includes(i);
        const r = g.round[t - 1], domande = new Set();
        await passa('soffiata', async (i) => {
          assert.equal(/deve votare|Devi votare/.test(await p.textContent('#app')), spia(i), 'l’ordine lo vedono solo gli infiltrati');
          assert(await p.locator('#app [data-act="chiedi"]').isDisabled(), 'si può proseguire senza scegliere');
          if (!r.fermi.includes(i)) await campo('mossa', i < (t - 1) * P / 4 ? 'tocca' : 'onesto');
          await campo('pedina', (i + t % 3 + 1) % P);
          assert(await p.locator('#app [data-act="chiedi"]').isDisabled());
          domande.add((await p.locator('#app [data-campo]').count()) - (r.fermi.includes(i) ? 0 : 2));
          const bersaglio = T().map((x) => (i + 1 + x) % P).find((x) => x !== i && !(spia(i) && spia(x)));
          await campo('terza', bersaglio);
          await controlla(`mossa${spia(i) ? '-infiltrato' : ''}${coda}`);
          await act('chiedi'); assert.equal(await p.locator('#app .soffiata').count(), 1);
          if (!i) { // a metà: la soffiata si copre e si rilegge, la mossa non si rifà
            const letta = await p.textContent('#app .soffiata');
            await p.reload(); await act('riprendi'); assert.equal(await p.locator('#app .soffiata').count(), 0);
            await act('scopri'); assert.equal(await p.textContent('#app .soffiata'), letta); assert.equal(await p.locator('[data-campo]').count(), 0);
          }
        });
        assert.equal(domande.size, 1, 'l’infiltrato ha un numero di scelte diverso dai ladri');
        await controlla('esito-colpo' + coda);
        g = await stato(); const pubblico = await p.textContent('#app');
        assert(pubblico.includes(g.round[t - 1].manca ? 'Manca qualcosa' : 'Il bottino è intero') && !/votare/.test(pubblico) && !/\b(uno solo|in due|in tre|due|quattro|cinque)\b/i.test(pubblico), pubblico);
        await act('soffiate'); await act('via');
        await act('piu'); await controlla('dibattito');
        const [m, s] = (await p.textContent('#tempo')).split(':').map(Number); assert(m * 60 + s > (P < 6 ? 290 : P < 9 ? 350 : 410), 'il minuto in più non si è aggiunto');
        // una partita interrotta riprende allo stesso punto, con il tempo che continua
        await p.reload(); await act('riprendi'); assert.equal((await stato()).fase, 'dibattito');
        await act('alVoto');
        await passa('voto', async (i) => {
          const x = g.round[t - 1], va = !x.fermi.includes(i), testo = await p.textContent('#app');
          assert.equal(testo.includes('Che cosa sai del colpo'), va && x.manca > 0); assert.equal(testo.includes('L’ordine della questura'), spia(i));
          await campo('voto', t === 1 ? (i + 1) % P : P > 7 && i % 2 ? (i === 1 ? 0 : 1) : i === 0 ? 1 : 0);
        });
        await controlla('esito-voto' + coda);
        const dopo = (await stato()).round[t - 1], svelato = await p.textContent('#app');
        assert.equal(dopo.fermati.length, t === 1 ? 0 : P > 7 ? 2 : 1);
        assert(svelato.includes('L’ordine era votare')); assert.equal(svelato.includes('è di sicuro un ladro'), dopo.scagionato != null);
        await tocca('#app [data-act="registro"]'); await controlla('registro' + coda); await tocca('.modal [data-act="chiudi"]');
        await act('dopoVoto');
      }
      for (const i of T()) { if (!i) await controlla('arringa' + coda); await act('arringa'); }
      const inf = (await stato()).infiltrati;
      await passa('voto-finale', async (i) => {
        const altri = T().filter((x) => x !== i), innocenti = altri.filter((x) => !inf.includes(x));
        const scelti = catturato && !inf.includes(i) ? inf : [...innocenti, ...altri.filter((x) => inf.includes(x))].slice(0, K);
        for (const x of scelti) { assert(await p.locator('#app [data-act="fatto"]').isDisabled()); await tocca(`[data-act="segna"][data-v="${x}"]`); }
      });
      const g = await stato();
      assert.equal(g.fase, 'esito', nome + coda); assert.equal(g.esito.preso, catturato);
      assert(await p.locator('.stamp', { hasText: catturato ? /INCASTRAT[OI]/ : 'FUGA RIUSCITA' }).count());
      assert.equal(await p.locator('#app h1 b').count(), 0, 'un nome è stato letto come HTML');
      await controlla((catturato ? 'esito-preso' : 'esito-fuga') + coda); partite++;
    }
    // offline: pagina, caratteri e gioco devono aprirsi senza rete
    await p.evaluate(() => navigator.serviceWorker.ready); await p.reload();
    await ctx.setOffline(true); await p.goto(url + '?offline');
    await act('nuova');
    assert(await p.evaluate(() => document.fonts.load('20px "Special Elite"').then((f) => f.length > 0)), 'caratteri non disponibili offline');
    assert.deepEqual(errori, [], nome); await ctx.close();
  }));
  await browser.close(); server.close();
  console.log(`browser: ${partite} partite complete su ${solo || Object.keys(SCHERMI).length + ' schermi'}, offline compreso, nessun errore in console`);
})().catch((e) => { console.error(e); process.exit(1); });
