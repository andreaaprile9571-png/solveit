/* Gioca migliaia di partite a caso e controlla che le regole non si contraddicano mai.
   Uso: node tests/motore.test.js */
'use strict';
const assert = require('assert');
const M = require('../motore.js');
let seme = 1;
const rnd = () => { seme = (seme * 48271) % 2147483647; return seme / 2147483647; };
const caso = (a) => a[Math.floor(rnd() * a.length)];
const N = 20000, visto = {};
let presi = 0;
for (let n = 0; n < N; n++) {
  const g = M.nuova(['A', 'B', 'C', 'D'], rnd), I = g.infiltrato;
  M.nuovoRound(g);
  assert.deepEqual(g.mazzette, M.TUTTI.map((i) => (i === I ? 0 : 2)));
  for (let t = 1; t <= M.ROUND; t++) {
    const r = M.ora(g);
    assert.equal(g.turno, t);
    assert.equal(r.fermo, t > 1 ? g.round[t - 2].fermato : null);
    assert.equal(M.alColpo(r).length, r.fermo == null ? 4 : 3);
    const prima = g.mazzette.slice();
    for (const i of M.TUTTI) M.mossa(g, i, { mossa: M.inColpo(r, i) ? caso(['onesto', 'tocca']) : undefined, pedina: caso(M.altri(i)), falsa: i === I && rnd() < .6 ? caso(M.altri(i)) : null }, rnd);
    assert(g.falsi >= 0 && g.mazzette[I] === 0);
    assert.equal(r.manca, Object.values(r.mosse).filter((x) => x === 'tocca').length);
    const rubano = Object.values(r.mosse).filter((x) => x === 'tocca').length;
    for (const i of M.altri(I)) {
      const m = r.mosse[i], preso = !m ? 0 : rubano === 0 ? 1 : m === 'onesto' ? 0 : rubano === 1 ? 4 : rubano === 2 ? 2 : 0;
      assert.equal(g.mazzette[i], prima[i] + preso);
    }
    assert.equal(new Set(r.duello).size, 2); assert(!r.duello.includes(r.fermo));
    for (const i of M.TUTTI) {
      const s = r.soffiate[i]; visto[s.tipo + (s.falsa ? '-falsa' : '')] = 1;
      assert.equal(s.falsa, r.falsata === i);
      if (s.tipo === 'voce') { assert.equal(s.coppia.includes(I), !s.falsa); assert(!s.coppia.includes(i)); assert.equal(new Set(s.coppia).size, 2); }
      if (s.tipo === 'mani') { assert.equal(s.sporche === (r.mosse[s.su] === 'tocca'), !s.falsa); assert(r.manca && s.su !== r.fermo);
        // chi legge non deve poterla smentire con ciò che sa: deve esistere una combinazione di mosse compatibile
        const al = M.alColpo(r), cop = al.filter((k) => k !== i), io = r.mosse[i];
        const ok = [...Array(2 ** cop.length).keys()].some((b) => { const n = cop.filter((_, k) => b >> k & 1).length + (io === 'tocca'); return !!(b >> cop.indexOf(s.su) & 1) === s.sporche && n > 0 && (io !== 'tocca' || M.premio(n) === M.premio(rubano)); });
        assert(ok || i === I, 'soffiata impossibile'); }
      if (s.tipo === 'voto') {
        const p = g.round[t - 2]; assert.equal(s.nome === p.voti[s.su], !s.falsa);
        assert(M.altri(i).some((k) => p.voti[k] === s.nome));
      }
      if (s.tipo === 'pedina') { assert.equal(s.nome === r.pedina[s.su], !s.falsa); assert.notEqual(s.nome, s.su); }
    }
    for (const j of M.giudici(r)) M.credi(g, j, caso(r.duello));
    M.chiudiDuello(g);
    g.passo = 0;
    for (const i of M.TUTTI) M.vota(g, i, caso(M.altri(i)), rnd);
    if (r.fermato != null) { assert.equal(g.mazzette[r.fermato], 0); assert(r.pagina); }
    M.dopoVoto(g);
  }
  assert.equal(g.fase, 'arringhe');
  for (const i of M.TUTTI) assert(g.voce[i] >= 2 && g.round.filter((r) => ['voce', 'copertura'].includes(r.soffiate[i].tipo)).length === 1);
  g.passo = 0;
  for (const i of M.TUTTI) M.votaFinale(g, i, i !== I && rnd() < .7 ? I : caso(M.altri(i)));
  assert.equal(g.esito.preso, M.altri(I).every((i) => g.votiFinali[i] === I));
  assert.equal(g.esito.vincitori.includes(I), !g.esito.preso);
  presi += g.esito.preso;
}
for (const k of ['voce', 'voce-falsa', 'mani', 'mani-falsa', 'voto', 'voto-falsa', 'pedina', 'pedina-falsa', 'copertura']) assert(visto[k], 'mai visto: ' + k);
assert(presi > 0 && presi < N);
// sorteggio: equo alla prima partita, raramente ripetuto, mai tre volte di fila, legato al nome e non al posto
const conta = (passati, nomi = ['A', 'B', 'C', 'D']) => { const c = [0, 0, 0, 0]; for (let i = 0; i < 40000; i++) c[M.nuova(nomi, rnd, passati).infiltrato]++; return c.map((x) => x / 40000); };
const vicino = (c, atteso) => c.forEach((x, i) => assert(Math.abs(x - atteso[i]) < .015, `sorteggio ${c} invece di ${atteso}`));
vicino(conta([]), [.25, .25, .25, .25]);
vicino(conta(['c']), [.3, .3, .1, .3]);
vicino(conta(['C'], ['C', 'A', 'B', 'D']), [.1, .3, .3, .3]);
vicino(conta(['C', 'C']), [1 / 3, 1 / 3, 0, 1 / 3]);
assert.equal(require('fs').readFileSync(__dirname + '/../sw.js', 'utf8').match(/solveit-v(\d+)/)[1], require('fs').readFileSync(__dirname + '/../gioco.js', 'utf8').match(/VERSIONE = (\d+)/)[1], 'versione diversa tra sw.js e gioco.js');
console.log(`motore: ${N} partite a caso, nessuna contraddizione`);
