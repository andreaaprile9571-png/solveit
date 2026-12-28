/* Il quarto uomo — motore delle regole. Nessun accesso alla pagina: si prova anche da Node (tests/motore.test.js).
   I giocatori sono indici da 0, nell'ordine in cui siedono al tavolo. */
'use strict';
const Motore = (() => {
  const MIN = 4, MAX = 10, PARTENZA = 2;
  const maxInfiltrati = (p) => Math.floor(p / 3);
  const consigliati = (p) => (p < 7 ? 1 : p < 10 ? 2 : 3);
  /* Tutto ciò che cambia con il numero di giocatori (p) e di infiltrati (k) sta qui. */
  function regole(p, k) {
    const ladri = p - k, r = {
      p, k, ladri,
      round: p < 7 ? 4 : 3,
      fermi: p < 8 ? 1 : 2,                                   // quante persone possono andare in fermo a ogni voto
      meta: Math.floor(p / 2),                                // se rubano in più di così, niente per nessuno
      voti: p === 4 ? 3 : Math.ceil(ladri * 2 / 3),           // voti finali per incastrare un infiltrato
      daPrendere: Math.min(k, 2),
      nomiVoce: Math.max(2, Math.floor(p / (2 * k))),         // quanti nomi ci sono in una «voce»
      voci: Math.min(ladri, 4),                               // quanti ladri ricevono una «voce»
      alzata: p > 5,                                          // al faccia a faccia si contano le mani invece dei nomi
      duello: 45, dibattito: p < 6 ? 240 : p < 9 ? 300 : 360, arringa: p < 7 ? 60 : p < 9 ? 45 : 30
    };
    r.minuti = 5 * Math.round(((p * .75 + 2 + r.dibattito / 60) * r.round + p * (r.arringa / 60 + .25)) / 5);
    return r;
  }
  /* Il bottino vale una mazzetta per giocatore: chi ruba se lo divide, arrotondando per difetto, se sono al massimo metà del tavolo. */
  const premio = (p, quanti) => (quanti >= 1 && quanti <= Math.floor(p / 2) ? Math.floor(p / quanti) : 0);

  const fila = (n) => Array.from({ length: n }, (_, i) => i);
  const tutti = (g) => fila(g.nomi.length);
  const altri = (g, i) => tutti(g).filter((x) => x !== i);
  const R = (g) => regole(g.nomi.length, g.infiltrati.length);
  const spia = (g, i) => g.infiltrati.includes(i);
  const ladri = (g) => tutti(g).filter((i) => !spia(g, i));
  const caso = (a, rnd) => a[Math.floor(rnd() * a.length)];
  const mescola = (a, rnd) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const ordina = (a) => a.slice().sort((x, y) => x - y);

  /* Sorteggio degli infiltrati. «passati» sono i nomi degli infiltrati delle ultime partite, dalla più recente: [[nomi], [nomi]].
     Chi lo è appena stato pesa un terzo degli altri, e nessuno lo è tre volte di fila.
     Non è zero apposta: altrimenti dalla seconda partita il tavolo saprebbe già che una persona è innocente. */
  function sorteggia(nomi, k, passati, rnd) {
    const [a = [], b = []] = passati.map((x) => [].concat(x).map((y) => y.toLowerCase()));
    const pesi = nomi.map((x) => x.toLowerCase()).map((x) => (!a.includes(x) ? 3 : b.includes(x) ? 0 : 1)), presi = [];
    while (presi.length < k) {
      let t = rnd() * pesi.reduce((x, y) => x + y);
      const i = pesi.findIndex((p) => (t -= p) < 0);
      presi.push(i); pesi[i] = 0;
    }
    return ordina(presi);
  }
  function nuova(nomi, k = 1, rnd = Math.random, passati = []) {
    if (nomi.length < MIN || nomi.length > MAX || k < 1 || k > maxInfiltrati(nomi.length)) throw Error('numero di giocatori non valido');
    const g = { v: 4, nomi, infiltrati: sorteggia(nomi, k, passati, rnd), turno: 0, fase: 'ruoli', passo: 0,
      fermi: [], round: [], votiFinali: {}, esito: null, t: null }, x = R(g);
    g.mazzette = tutti(g).map((i) => (spia(g, i) ? 0 : PARTENZA));
    g.falsi = tutti(g).map((i) => (spia(g, i) ? 1 : 0));
    // il round in cui ciascuno riceve la voce sugli infiltrati, dal secondo in poi (0 = mai)
    const conVoce = mescola(ladri(g), rnd).slice(0, x.voci).concat(g.infiltrati);
    g.voce = tutti(g).map((i) => (conVoce.includes(i) ? 2 + Math.floor(rnd() * (x.round - 1)) : 0));
    return g;
  }
  const ora = (g) => g.round[g.round.length - 1];

  function nuovoRound(g) {
    g.turno++;
    g.round.push({ fermi: g.fermi, mosse: {}, pedina: {}, sospetti: {}, falsate: {}, manca: 0, soffiate: {},
      duello: null, domanda: 0, crede: {}, giudizio: null, ombra: null, voti: {}, fermati: [], pagine: {} });
    g.fase = 'colpo'; g.passo = 0; g.t = null;
  }
  // al colpo vanno tutti, tranne chi è in fermo
  const inColpo = (r, i) => !r.fermi.includes(i);
  const alColpo = (g, r) => tutti(g).filter((i) => inColpo(r, i));

  // mossa: 'onesto' o 'tocca' (il ladro intasca, l'infiltrato sabota); solo per chi va al colpo
  function mossa(g, i, { mossa: m, pedina, falsa, sospetto = null }, rnd = Math.random) {
    const r = ora(g), n = g.nomi.length;
    if (i !== g.passo) throw Error('non è il suo turno');
    if (inColpo(r, i) && m !== 'onesto' && m !== 'tocca') throw Error('mossa mancante');
    if (!altri(g, i).includes(pedina)) throw Error('pedinato non valido');
    if (inColpo(r, i)) r.mosse[i] = m;
    r.pedina[i] = pedina;
    if (!spia(g, i)) { if (sospetto !== i) r.sospetti[i] = sospetto; }
    else if (falsa != null && !spia(g, falsa) && g.falsi[i] > 0) {
      // due infiltrati sulla stessa soffiata: se ne spende una sola
      if (!Object.values(r.falsate).includes(falsa)) g.falsi[i]--;
      r.falsate[i] = falsa;
    }
    if (++g.passo === n) chiudiColpo(g, rnd);
  }
  /* Il sabotaggio di un infiltrato conta come un furto.
     r.manca, cioè quanti hanno rubato, non va mai mostrato al tavolo: pubblico è solo se manca qualcosa. */
  function chiudiColpo(g, rnd) {
    const r = ora(g), chi = alColpo(g, r);
    r.manca = chi.filter((i) => r.mosse[i] === 'tocca').length;
    for (const i of chi) {
      if (spia(g, i)) { if (r.mosse[i] === 'tocca') g.falsi[i]++; }
      else if (!r.manca) g.mazzette[i] += 1;
      else if (r.mosse[i] === 'tocca') g.mazzette[i] += premio(g.nomi.length, r.manca);
    }
    for (const i of tutti(g)) r.soffiate[i] = soffiata(g, i, rnd);
    r.duello = sfidanti(g, rnd);
    r.domanda = Math.floor(rnd() * 3);
    g.fase = 'esitoColpo'; g.passo = 0;
  }
  /* Chi si affronta dipende solo da fatti pubblici (chi è in fermo, chi si è già affrontato): non deve tradire niente. */
  function sfidanti(g, rnd) {
    const fatti = g.round.slice(0, -1).map((r) => r.duello), chi = alColpo(g, ora(g));
    const volte = (i) => fatti.filter((d) => d.includes(i)).length;
    const peso = ([a, b]) => volte(a) + volte(b) + (fatti.some((d) => d.includes(a) && d.includes(b)) ? 10 : 0);
    const coppie = mescola(chi.flatMap((a, k) => chi.slice(k + 1).map((b) => [a, b])), rnd);
    const min = Math.min(...coppie.map(peso));
    return mescola(coppie.find((c) => peso(c) === min), rnd);
  }
  // Chi ha rubato capisce dalle proprie mazzette in quanti potevano essere.
  const quantiPossibili = (g, r) => fila(alColpo(g, r).length).map((x) => x + 1).filter((n) => premio(g.nomi.length, n) === premio(g.nomi.length, r.manca));
  // Se da lì ricava già che cosa hanno fatto tutti gli altri, la soffiata sulle mani è inutile.
  function saGia(g, r, i) {
    if (r.mosse[i] !== 'tocca') return false;
    const n = quantiPossibili(g, r);
    return Math.max(...n) === 1 || Math.min(...n) === alColpo(g, r).length;
  }

  /* Una soffiata falsa non deve mai essere smentita da ciò che chi la legge sa già (se manca qualcosa,
     il proprio voto, il conteggio dei voti): altrimenti la falsificazione si scoprirebbe da sola. */
  function soffiata(g, chi, rnd) {
    const r = ora(g), falsa = Object.values(r.falsate).includes(chi), x = r.pedina[chi], quanti = R(g).nomiVoce;
    if (g.voce[chi] === g.turno) {
      const innocenti = mescola(ladri(g).filter((i) => i !== chi), rnd);
      // all'infiltrato la voce arriva come copertura: nomi da poter raccontare
      if (spia(g, chi)) return { tipo: 'copertura', lista: ordina(innocenti.slice(0, quanti)), falsa: false };
      return { tipo: 'voce', lista: ordina(falsa ? innocenti.slice(0, quanti) : [caso(g.infiltrati, rnd), ...innocenti.slice(0, quanti - 1)]), falsa };
    }
    if (r.manca && inColpo(r, x) && !saGia(g, r, chi)) {
      const sporche = r.mosse[x] === 'tocca';
      return { tipo: 'mani', su: x, sporche: falsa ? !sporche : sporche, falsa };
    }
    const prec = g.round[g.round.length - 2];
    if (prec && rnd() < 0.6) {
      const vero = prec.voti[x];
      if (!falsa) return { tipo: 'voto', su: x, nome: vero, falsa };
      const finti = altri(g, x).filter((k) => k !== vero && altri(g, chi).some((i) => prec.voti[i] === k));
      if (finti.length) return { tipo: 'voto', su: x, nome: caso(finti, rnd), falsa };
    }
    const vero = r.pedina[x];
    return { tipo: 'pedina', su: x, nome: falsa ? caso(altri(g, x).filter((k) => k !== vero), rnd) : vero, falsa };
  }

  const giudici = (g, r) => tutti(g).filter((i) => !r.duello.includes(i));
  function credi(g, giudice, a) { const r = ora(g); if (!giudici(g, r).includes(giudice) || !r.duello.includes(a)) throw Error('giudizio non valido'); r.crede[giudice] = a; }
  // mani: con tanti giudici, quanti credono al primo dei due
  function chiudiDuello(g, mani) {
    const r = ora(g), gi = giudici(g, r);
    if (!R(g).alzata) { if (gi.some((j) => r.crede[j] == null)) throw Error('manca un giudizio'); mani = gi.filter((j) => r.crede[j] === r.duello[0]).length; }
    if (!Number.isInteger(mani) || mani < 0 || mani > gi.length) throw Error('giudizio non valido');
    const [a, b] = r.giudizio = [mani, gi.length - mani];
    r.ombra = a === b ? null : r.duello[a > b ? 1 : 0];
    g.fase = 'dibattito'; g.t = null;
  }

  function vota(g, i, su, rnd = Math.random) {
    if (i !== g.passo || !altri(g, i).includes(su)) throw Error('voto non valido');
    const r = ora(g);
    r.voti[i] = su;
    if (++g.passo < g.nomi.length) return;
    // i più votati, finché ci stanno: chi è in parità entra o resta fuori insieme agli altri
    const c = conteggio(g, r);
    for (const soglia of [...new Set(c)].filter((x) => x).sort((x, y) => y - x)) {
      const chi = tutti(g).filter((k) => c[k] >= soglia);
      if (chi.length > R(g).fermi) break;
      r.fermati = chi;
    }
    g.fermi = r.fermati;
    for (const k of r.fermati) { r.pagine[k] = pagina(g, k, rnd); g.mazzette[k] = 0; }
    g.fase = 'esitoVoto'; g.passo = 0;
  }
  const conteggio = (g, r) => tutti(g).map((k) => tutti(g).filter((i) => r.voti[i] === k).length + (r.ombra === k ? 1 : 0));
  function pagina(g, i, rnd) {
    const viste = g.round.map((r) => r.pagine[i]).filter((p) => p && p.tipo === 'colpo').map((p) => p.round);
    const colpi = fila(g.round.length).filter((k) => i in g.round[k].mosse && !viste.includes(k));
    if (colpi.length) { const k = caso(colpi, rnd); return { tipo: 'colpo', round: k, sporche: g.round[k].mosse[i] === 'tocca' }; }
    return { tipo: 'pedina', round: g.round.length - 1, nome: ora(g).pedina[i] };
  }
  function dopoVoto(g) { if (g.turno < R(g).round) nuovoRound(g); else { g.fase = 'arringhe'; g.passo = 0; g.t = null; } }

  // ognuno accusa tante persone quanti sono gli infiltrati
  function votaFinale(g, i, nomi) {
    const x = R(g);
    if (i !== g.passo || nomi.length !== x.k || new Set(nomi).size !== x.k || !nomi.every((k) => altri(g, i).includes(k))) throw Error('voto non valido');
    g.votiFinali[i] = nomi;
    if (++g.passo < x.p) return;
    const contro = tutti(g).map((k) => tutti(g).filter((j) => g.votiFinali[j].includes(k)).length);
    const presi = g.infiltrati.filter((k) => contro[k] >= x.voti), preso = presi.length >= x.daPrendere;
    const max = Math.max(...ladri(g).map((k) => g.mazzette[k]));
    g.esito = { preso, presi, contro, vincitori: preso ? ladri(g).filter((k) => g.mazzette[k] === max) : g.infiltrati };
    g.fase = 'esito'; g.passo = 0;
  }
  return { MIN, MAX, maxInfiltrati, consigliati, regole, premio, R, tutti, altri, spia, ladri, nuova, ora, nuovoRound, inColpo, alColpo, quantiPossibili, mossa, giudici, credi, chiudiDuello, vota, conteggio, dopoVoto, votaFinale };
})();
if (typeof module !== 'undefined') module.exports = Motore;
