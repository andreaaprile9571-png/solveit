/* Gioca migliaia di partite a caso, con ogni numero di giocatori e di infiltrati, e controlla che le regole non si contraddicano mai.
   Uso: node tests/motore.test.js */
'use strict';
const assert = require('assert'), fs = require('fs');
const M = require('../motore.js');
let seme = 1;
const rnd = () => { seme = (seme * 48271) % 2147483647; return seme / 2147483647; };
const caso = (a) => a[Math.floor(rnd() * a.length)];
const OGNI = 3000, NOMI = [...'ABCDEFGHIJ'];
let partite = 0, tavoli = 0;

function partita(p, k, visto) {
  const g = M.nuova(NOMI.slice(0, p), k, rnd), x = M.R(g), T = M.tutti(g), L = M.ladri(g), spia = (i) => M.spia(g, i);
  assert.equal(new Set(g.infiltrati).size, k); assert.equal(L.length, p - k);
  assert.deepEqual(g.mazzette, T.map((i) => (spia(i) ? 0 : 2)));
  assert.equal(new Set(g.ordini.map(String)).size, x.round);
  for (const o of g.ordini) { assert.equal(new Set(o).size, k === 1 ? 2 : 1); assert(g.infiltrati.some((q) => o.some((y) => y !== q)), 'ordine impossibile'); if (o.some(spia)) visto.ordineSuInfiltrato = 1; }
  M.nuovoRound(g);
  for (let t = 1; t <= x.round; t++) {
    const r = M.ora(g), al = M.alColpo(g, r);
    assert.equal(g.turno, t);
    assert.deepEqual(r.fermi, t > 1 ? g.round[t - 2].fermati : []);
    assert.equal(al.length, p - r.fermi.length); assert(r.fermi.length <= x.fermi);
    const prima = g.mazzette.slice(), avidi = rnd();
    for (const i of T) M.mossa(g, i, { mossa: M.inColpo(r, i) ? (rnd() < avidi ? 'tocca' : 'onesto') : undefined, pedina: caso(M.altri(g, i)), falsa: spia(i) && rnd() < .6 ? caso(M.altri(g, i)) : null }, rnd), assert.throws(() => M.mossa(g, i, { mossa: 'onesto', pedina: M.altri(g, i)[0] })), M.letta(g);
    g.passo = 0;
    const rubano = Object.values(r.mosse).filter((m) => m === 'tocca').length;
    assert.equal(r.manca, rubano); assert(g.falsi.every((f) => f >= 0));
    for (const i of T) {
      const m = r.mosse[i], preso = !m || spia(i) ? 0 : rubano === 0 ? 1 : m === 'onesto' || rubano > p / 2 ? 0 : Math.floor(p / rubano);
      assert.equal(g.mazzette[i], prima[i] + preso);
    }
    for (const i of T) {
      const s = r.soffiate[i]; visto[s.tipo + (s.falsa ? '-falsa' : '')] = 1;
      assert.equal(s.falsa, t > 1 && Object.values(g.round[t - 2].falsate).includes(i)); assert(s.round == null || s.round < t - 1, 'soffiata su un colpo in corso'); assert(!(s.falsa && spia(i)));
      if (s.lista) {
        assert.equal(new Set(s.lista).size, x.nomiVoce); assert(!s.lista.includes(i) && s.lista.every((q) => T.includes(q)));
        assert.equal(s.lista.filter(spia).length, s.tipo === 'voce' && !s.falsa ? 1 : 0);
      }
      if (s.tipo === 'mani') {
        const q0 = g.round[s.round], al = M.alColpo(g, q0), rubano = q0.manca;
        assert(!g.round.slice(0, -1).some((y) => y.soffiate[i].round === s.round || Object.values(y.pagine).some((z) => z.tipo === 'colpo' && z.round === s.round)));
        assert.equal(s.sporche === (q0.mosse[s.su] === 'tocca'), !s.falsa); assert(q0.manca && !q0.fermi.includes(s.su)); if (s.round < t - 2) visto.passato = 1;
        // chi legge non deve poterla smentire con ciò che sa: serve almeno una combinazione compatibile
        const io = q0.mosse[i] === 'tocca', liberi = al.filter((q) => q !== i && q !== s.su).length;
        const ok = [...Array(liberi + 1).keys()].some((j) => { const n = j + io + s.sporche; return n > 0 && (!io || M.premio(p, n) === M.premio(p, rubano)); });
        assert(ok || spia(i), 'soffiata impossibile');
      }
      if (s.tipo === 'notte') assert(t === 1 && s.visto === g.visti.includes(s.su)); else assert(t > 1);
      if (s.tipo === 'voto') {
        const v = g.round[t - 2].voti; assert.equal(s.nome === v[s.su], !s.falsa); assert.notEqual(s.nome, s.su);
        assert(s.su === i || M.altri(g, i).some((q) => v[q] === s.nome));
      }
      if (s.tipo === 'pedina') { assert.equal(s.nome === g.round[t - 2].pedina[s.su], !s.falsa); assert.notEqual(s.nome, s.su); }
    }
    const prosciolti = g.round.map((q) => q.scagionato).filter((q) => q != null);
    for (const i of T) M.vota(g, i, caso(M.altri(g, i)), rnd);
    const c = M.conteggio(g, r);
    for (const f of r.fermati) { assert.equal(g.mazzette[f], 0); assert(r.pagine[f]); assert(T.every((q) => r.fermati.includes(q) || c[q] < c[f])); }
    if (T.filter((q) => c[q] === Math.max(...c)).length <= x.fermi) assert(r.fermati.length > 0);
    assert.equal(r.obbedito, T.some((i) => spia(i) && r.ordine.includes(r.voti[i])));
    if (r.obbedito) assert.equal(r.scagionato, null);
    else if (prosciolti.length < x.ladri) assert(L.includes(r.scagionato) && !prosciolti.includes(r.scagionato));
    M.dopoVoto(g);
  }
  assert.equal(g.fase, 'arringhe');
  const voci = T.filter((i) => g.round.filter((r) => ['voce', 'copertura'].includes(r.soffiate[i].tipo)).length === 1);
  assert.equal(voci.length, x.voci + k);
  g.passo = 0;
  const bravi = rnd();
  for (const i of T) {
    const nomi = !spia(i) && rnd() < bravi ? g.infiltrati : M.altri(g, i).sort(() => rnd() - .5).slice(0, k);
    M.votaFinale(g, i, nomi);
  }
  const presi = g.infiltrati.filter((q) => T.filter((i) => g.votiFinali[i].includes(q)).length >= x.voti).length;
  assert.equal(g.esito.preso, presi >= x.daPrendere);
  assert.equal(g.esito.vincitori.every(spia), !g.esito.preso); assert(g.esito.vincitori.length);
  return g.esito.preso;
}
for (let p = M.MIN; p <= M.MAX; p++) for (let k = 1; k <= M.maxInfiltrati(p); k++) {
  const x = M.regole(p, k), visto = {}; let presi = 0;
  assert(x.voti <= x.ladri && M.consigliati(p) <= M.maxInfiltrati(p) && x.nomiVoce < x.ladri);
  for (let n = 0; n < OGNI; n++) presi += partita(p, k, visto);
  for (const s of ['voce', 'voce-falsa', 'mani', 'mani-falsa', 'passato', 'voto', 'voto-falsa', 'notte', 'ordineSuInfiltrato', 'pedina', 'pedina-falsa', 'copertura']) assert(visto[s], `${p}/${k} mai visto: ${s}`);
  assert(presi > 0 && presi < OGNI); partite += OGNI; tavoli++;
}
// in quattro le regole restano quelle scelte al tavolo
assert.deepEqual([1, 2, 3, 4].map((n) => M.premio(4, n)), [4, 2, 0, 0]);
{ const { round, fermi, voti, nomiVoce, voci } = M.regole(4, 1); assert.deepEqual([round, fermi, voti, nomiVoce, voci], [4, 1, 3, 2, 3]); }
assert.throws(() => M.nuova(['A', 'B', 'C'])); assert.throws(() => M.nuova(NOMI.slice(0, 5), 2));

// sorteggio: equo alla prima partita, raramente ripetuto, mai tre volte di fila, legato al nome e non al posto
const conta = (passati, nomi = NOMI.slice(0, 4), k = 1) => { const c = nomi.map(() => 0); for (let i = 0; i < 40000; i++) for (const j of M.nuova(nomi, k, rnd, passati).infiltrati) c[j]++; return c.map((x) => x / 40000); };
const vicino = (c, atteso) => c.forEach((x, i) => assert(Math.abs(x - atteso[i]) < .015, `sorteggio ${c} invece di ${atteso}`));
vicino(conta([]), [.25, .25, .25, .25]);
vicino(conta([['c']]), [.3, .3, .1, .3]);
vicino(conta(['C']), [.3, .3, .1, .3]); // formato salvato fino alla versione 8
vicino(conta([['C']], ['C', 'A', 'B', 'D']), [.1, .3, .3, .3]);
vicino(conta([['C'], ['C']]), [1 / 3, 1 / 3, 0, 1 / 3]);
vicino(conta([], NOMI, 3), NOMI.map(() => .3));
const numero = (f, re) => fs.readFileSync(`${__dirname}/../${f}`, 'utf8').match(re)[1];
assert.equal(numero('sw.js', /solveit-v(\d+)/), numero('gioco.js', /VERSIONE = (\d+)/), 'versione diversa tra sw.js e gioco.js');
console.log(`motore: ${partite} partite a caso su ${tavoli} tavoli diversi, nessuna contraddizione`);
