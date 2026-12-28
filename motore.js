/* Il quarto uomo — motore delle regole. Nessun accesso alla pagina: si prova anche da Node (tests/motore.test.js).
   I giocatori sono indici 0-3, nell'ordine in cui siedono al tavolo. */
'use strict';
const Motore = (() => {
  const ROUND = 4, VOTI_FINALI = 3, PARTENZA = 2;
  const TUTTI = [0, 1, 2, 3];
  const altri = (i) => TUTTI.filter((x) => x !== i);
  const caso = (a, rnd) => a[Math.floor(rnd() * a.length)];
  const mescola = (a, rnd) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  /* Sorteggio dell'infiltrato. «passati» sono i nomi degli ultimi infiltrati, dal più recente.
     Chi lo è appena stato ha 1 probabilità su 10 (gli altri 3 su 10) e mai tre volte di fila.
     Non è zero apposta: altrimenti dalla seconda partita il tavolo saprebbe già che una persona è innocente. */
  function sorteggia(nomi, passati, rnd) {
    const n = nomi.map((x) => x.toLowerCase()), [a, b] = passati.map((x) => x.toLowerCase());
    const pesi = n.map((x) => (x !== a ? 3 : a === b ? 0 : 1));
    let t = rnd() * pesi.reduce((x, y) => x + y);
    return pesi.findIndex((p) => (t -= p) < 0);
  }
  function nuova(nomi, rnd = Math.random, passati = []) {
    const g = { v: 3, nomi, infiltrato: sorteggia(nomi, passati, rnd), turno: 0, fase: 'ruoli', passo: 0,
      fermo: null, mazzette: [0, 0, 0, 0], falsi: 1,
      // il round in cui ciascuno riceve la voce sull'infiltrato: una sola a testa
      voce: TUTTI.map(() => 2 + Math.floor(rnd() * 3)),
      round: [], votiFinali: {}, esito: null, t: null };
    for (const i of altri(g.infiltrato)) g.mazzette[i] = PARTENZA;
    return g;
  }
  const ora = (g) => g.round[g.round.length - 1];

  function nuovoRound(g) {
    g.turno++;
    g.round.push({ fermo: g.fermo, mosse: {}, pedina: {}, sospetti: {}, falsata: null, manca: 0, soffiate: {},
      duello: null, domanda: 0, crede: {}, ombra: null, voti: {}, fermato: null, pagina: null });
    g.fase = 'colpo'; g.passo = 0; g.t = null;
  }
  // al colpo vanno tutti, tranne chi è in fermo
  const inColpo = (r, i) => i !== r.fermo;
  const alColpo = (r) => TUTTI.filter((i) => inColpo(r, i));

  // mossa: 'onesto' o 'tocca' (il ladro intasca, l'infiltrato sabota); solo per chi va al colpo
  function mossa(g, i, { mossa: m, pedina, falsa, sospetto = null }, rnd = Math.random) {
    const r = ora(g);
    if (i !== g.passo) throw Error('non è il suo turno');
    if (inColpo(r, i) && m !== 'onesto' && m !== 'tocca') throw Error('mossa mancante');
    if (pedina === i || !TUTTI.includes(pedina)) throw Error('pedinato non valido');
    if (inColpo(r, i)) r.mosse[i] = m;
    r.pedina[i] = pedina;
    if (i !== g.infiltrato && sospetto !== i) r.sospetti[i] = sospetto;
    if (i === g.infiltrato && falsa != null && falsa !== i && g.falsi > 0) { r.falsata = falsa; g.falsi--; }
    if (++g.passo === 4) chiudiColpo(g, rnd);
  }
  /* Mazzette per chi ruba, secondo quanti rubano (il sabotaggio dell'infiltrato conta come un furto).
     r.manca, cioè quanti hanno rubato, non va mai mostrato al tavolo: pubblico è solo se manca qualcosa. */
  const premio = (quanti) => [0, 4, 2][quanti] || 0;
  function chiudiColpo(g, rnd) {
    const r = ora(g), chi = alColpo(r);
    r.manca = chi.filter((i) => r.mosse[i] === 'tocca').length;
    for (const i of chi) {
      if (i === g.infiltrato) { if (r.mosse[i] === 'tocca') g.falsi++; }
      else if (!r.manca) g.mazzette[i] += 1;
      else if (r.mosse[i] === 'tocca') g.mazzette[i] += premio(r.manca);
    }
    for (const i of TUTTI) r.soffiate[i] = soffiata(g, i, rnd);
    r.duello = sfidanti(g, rnd);
    r.domanda = Math.floor(rnd() * 3);
    g.fase = 'esitoColpo'; g.passo = 0;
  }
  /* Chi si affronta dipende solo da fatti pubblici (chi è in fermo, chi si è già affrontato): non deve tradire niente. */
  function sfidanti(g, rnd) {
    const fatti = g.round.slice(0, -1).map((r) => r.duello), chi = alColpo(ora(g));
    const volte = (i) => fatti.filter((d) => d.includes(i)).length;
    const peso = ([a, b]) => volte(a) + volte(b) + (fatti.some((d) => d.includes(a) && d.includes(b)) ? 10 : 0);
    const coppie = mescola(chi.flatMap((a, k) => chi.slice(k + 1).map((b) => [a, b])), rnd);
    const min = Math.min(...coppie.map(peso));
    return mescola(coppie.find((c) => peso(c) === min), rnd);
  }
  // Chi ha rubato capisce dalle mazzette in quanti erano: se ne ricava che cosa hanno fatto tutti gli altri, la soffiata sulle mani è inutile.
  const saGia = (g, r, i) => r.mosse[i] === 'tocca' && (r.manca === 1 || r.manca === alColpo(r).length && r.manca === 3);

  /* Una soffiata falsa non deve mai essere smentita da ciò che chi la legge sa già (se manca qualcosa,
     il proprio voto, il conteggio dei voti): altrimenti la falsificazione si scoprirebbe da sola. */
  function soffiata(g, chi, rnd) {
    const r = ora(g), falsa = r.falsata === chi, x = r.pedina[chi];
    if (g.voce[chi] === g.turno) {
      const innocenti = altri(chi).filter((i) => i !== g.infiltrato);
      // all'infiltrato la voce arriva come copertura: due nomi da poter raccontare
      if (chi === g.infiltrato) return { tipo: 'copertura', coppia: mescola(innocenti, rnd).slice(0, 2).sort(), falsa: false };
      const coppia = falsa ? innocenti : [g.infiltrato, caso(innocenti, rnd)];
      return { tipo: 'voce', su: x, coppia: coppia.slice().sort(), falsa };
    }
    if (r.manca && inColpo(r, x) && !saGia(g, r, chi)) {
      const sporche = r.mosse[x] === 'tocca';
      return { tipo: 'mani', su: x, sporche: falsa ? !sporche : sporche, falsa };
    }
    const prec = g.round[g.round.length - 2];
    if (prec && rnd() < 0.6) {
      const vero = prec.voti[x];
      if (!falsa) return { tipo: 'voto', su: x, nome: vero, falsa };
      const conta = TUTTI.map((k) => altri(chi).filter((i) => prec.voti[i] === k).length);
      const finti = altri(x).filter((k) => k !== vero && conta[k] > 0);
      if (finti.length) return { tipo: 'voto', su: x, nome: caso(finti, rnd), falsa };
    }
    const vero = r.pedina[x];
    return { tipo: 'pedina', su: x, nome: falsa ? caso(altri(x).filter((k) => k !== vero), rnd) : vero, falsa };
  }

  const giudici = (r) => TUTTI.filter((i) => !r.duello.includes(i));
  function credi(g, giudice, a) { const r = ora(g); if (!giudici(r).includes(giudice) || !r.duello.includes(a)) throw Error('giudizio non valido'); r.crede[giudice] = a; }
  function chiudiDuello(g) {
    const r = ora(g), v = giudici(r).map((j) => r.crede[j]);
    if (v.some((x) => x == null)) throw Error('manca un giudizio');
    r.ombra = v[0] === v[1] ? r.duello.find((i) => i !== v[0]) : null;
    g.fase = 'dibattito'; g.t = null;
  }

  function vota(g, i, su, rnd = Math.random) {
    if (i !== g.passo || su === i || !TUTTI.includes(su)) throw Error('voto non valido');
    const r = ora(g);
    r.voti[i] = su;
    if (++g.passo < 4) return;
    const c = conteggio(r), max = Math.max(...c), primi = TUTTI.filter((k) => c[k] === max);
    r.fermato = primi.length === 1 ? primi[0] : null;
    g.fermo = r.fermato;
    if (r.fermato != null) {
      r.pagina = pagina(g, r.fermato, rnd);
      g.mazzette[r.fermato] = 0;
    }
    g.fase = 'esitoVoto'; g.passo = 0;
  }
  const conteggio = (r) => TUTTI.map((k) => TUTTI.filter((i) => r.voti[i] === k).length + (r.ombra === k ? 1 : 0));
  function pagina(g, i, rnd) {
    const viste = g.round.filter((r) => r.fermato === i && r.pagina && r.pagina.tipo === 'colpo').map((r) => r.pagina.round);
    const colpi = g.round.map((r, k) => k).filter((k) => i in g.round[k].mosse && !viste.includes(k));
    if (colpi.length) { const k = caso(colpi, rnd); return { tipo: 'colpo', round: k, sporche: g.round[k].mosse[i] === 'tocca' }; }
    return { tipo: 'pedina', round: g.round.length - 1, nome: ora(g).pedina[i] };
  }
  function dopoVoto(g) { if (g.turno < ROUND) nuovoRound(g); else { g.fase = 'arringhe'; g.passo = 0; g.t = null; } }

  function votaFinale(g, i, su) {
    if (i !== g.passo || su === i || !TUTTI.includes(su)) throw Error('voto non valido');
    g.votiFinali[i] = su;
    if (++g.passo < 4) return;
    const contro = TUTTI.filter((k) => g.votiFinali[k] === g.infiltrato).length;
    const preso = contro >= VOTI_FINALI, ladri = altri(g.infiltrato);
    const max = Math.max(...ladri.map((k) => g.mazzette[k]));
    g.esito = { preso, contro, vincitori: preso ? ladri.filter((k) => g.mazzette[k] === max) : [g.infiltrato] };
    g.fase = 'esito'; g.passo = 0;
  }
  return { ROUND, VOTI_FINALI, TUTTI, altri, nuova, ora, nuovoRound, inColpo, alColpo, premio, mossa, giudici, credi, chiudiDuello, vota, conteggio, dopoVoto, votaFinale };
})();
if (typeof module !== 'undefined') module.exports = Motore;
