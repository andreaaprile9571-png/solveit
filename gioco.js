/* Il quarto uomo — schermate. Le regole stanno in motore.js. */
'use strict';
const M = Motore;
const VERSIONE = 9; // uguale al numero in sw.js: si legge nella home per sapere che cosa ha il telefono
const KEY = 'solveit.banda', KEY_INF = 'solveit.infiltrati', KEY_NOMI = 'solveit.nomi', KEY_TAVOLO = 'solveit.tavolo';
const $app = document.getElementById('app'), $modal = document.getElementById('modal');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* memoria piena o disattivata */ } };

let G = leggi(KEY, null);
if (G && G.v !== 4) G = null;
let vista = 'home', nomi = Array.from({ length: M.MAX }, (_, i) => leggi(KEY_NOMI, [])[i] || ''), errore = '';
let tavolo = leggi(KEY_TAVOLO, null); // quanti giocatori (p) e quanti infiltrati (k), come l'ultima volta
if (!tavolo || !(tavolo.p >= M.MIN && tavolo.p <= M.MAX && tavolo.k >= 1 && tavolo.k <= M.maxInfiltrati(tavolo.p))) tavolo = { p: 4, k: 1 };
/* Solo in memoria, mai salvati: se la pagina si ricarica si torna sempre a «Passa il telefono a…». */
let scoperto = false, bozza = {};

const N = (i) => esc(G.nomi[i]);
const NUM = ['nessuno', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci'];
const lista = (a, e = 'e') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${e} ${a[a.length - 1]}`);
const elenco = (c, e) => lista(c.map(N), e);
const minuti = (s) => (s % 60 ? `${s} secondi` : s === 60 ? 'un minuto' : `${NUM[s / 60]} minuti`);
const Maiu = (t) => t[0].toUpperCase() + t.slice(1);
const infiltrati = (k) => (k === 1 ? 'un infiltrato' : `${NUM[k]} infiltrati`);
/* Quanto prende chi ruba, raggruppando i casi uguali: [[1], 10], [[2], 5], [[3], 3], [[4, 5], 2] */
function premi(p) {
  const x = [];
  for (let n = 1; n <= p / 2; n++) { const v = M.premio(p, n), u = x[x.length - 1]; if (u && u[1] === v) u[0].push(n); else x.push([[n], v]); }
  return x;
}
const troppi = (p) => `in ${NUM[Math.floor(p / 2) + 1]} o più`;
const tabellaPremi = (p) => `<div class="voci"><div><span>Nessuno ruba</span><i>1 a testa</i></div>
  ${premi(p).map(([n, v]) => `<div><span>${n[0] === 1 ? 'Ruba uno solo' : `Rubano in ${lista(n.map((q) => NUM[q]), 'o')}`}</span><i>${v} ${n[0] === 1 ? 'a lui' : 'a testa'}</i></div>`).join('')}
  <div><span>Rubano ${troppi(p)}</span><i>niente</i></div></div>`;
const manca = (n) => (n ? 'Manca qualcosa dal bottino' : 'Il bottino è intero');
const salva = () => scrivi(KEY, G);
const barra = (h) => `<div class="bar"><div class="in">${h}</div></div>`;
const bottone = (act, testo, cls = 'red', extra = '') => `<button class="btn ${cls}" data-act="${act}" ${extra}>${testo}</button>`;
const scelte = (campo, lista, forma = '') => `<div class="scelte ${forma}">${lista.map(([v, t, no]) => `<button class="scelta" ${no ? 'disabled' : ''} data-act="bozza" data-campo="${campo}" data-v="${v}" aria-pressed="${String(bozza[campo]) === String(v)}">${t}</button>`).join('')}</div>`;
const persone = (campo, lista, no = []) => scelte(campo, lista.map((i) => [i, N(i), no.includes(i)]), lista.length > 3 ? 'due' : 'tre');

const FRECCIA = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 5l-7 7 7 7"/></svg>';
function testata(titolo) {
  return `<div class="top"><button class="iconbtn" data-act="home" aria-label="Torna all'inizio">${FRECCIA}</button>
    <span class="kicker" style="flex:1">${titolo}</span>${G.turno ? '<button class="btn ghost sec" data-act="registro">Registro</button>' : ''}</div>`;
}
const titoloRound = (t) => testata(`Round ${G.turno} di ${M.R(G).round} · ${t}`);

// ---------- fuori dalla partita ----------
function vHome() {
  const viva = G && G.fase !== 'esito';
  return `<div class="stack">
    <div class="row" style="justify-content:space-between"><span class="kicker">SolveIt</span><span class="stamp">RISERVATO</span></div>
    <h1>Il quarto uomo</h1>
    <p class="lead">Siete una banda di ladri, ma qualcuno di voi lavora per la polizia. Scopritelo, prima che vi convinca tutti.</p>
    <p class="small">Da 4 a 10 giocatori · un solo telefono · 40-55 minuti · versione ${VERSIONE}</p>
    ${viva ? `<div class="sheet stack tight"><span class="kicker red">Partita in corso</span><h2>${G.nomi.map(esc).join(', ')}</h2><p class="small">${G.turno ? `Round ${G.turno} di ${M.R(G).round}` : 'Consegna dei ruoli'}</p>${bottone('riprendi', 'Riprendi')}</div>` : ''}
    ${bottone('regole', 'Come si gioca', 'ghost')}
  </div>${barra(bottone('nuova', 'Nuova partita', viva ? '' : 'red'))}`;
}
function vRegole(p, k) {
  const r = M.regole(p, k), piu = k > 1;
  return `<h2>Come si gioca</h2>
  <p class="small">Regole per ${p} giocatori con ${infiltrati(k)}.</p>
  <p>${Maiu(NUM[r.ladri])} ladri e ${infiltrati(k)}. I ladri devono ${piu ? 'scoprirli, gli infiltrati devono' : 'scoprirlo, l’infiltrato deve'} farla franca. ${piu ? 'Gli infiltrati si conoscono tra loro. ' : ''}Nessuno viene eliminato.</p>
  <p class="kicker red">Ogni round</p>
  <ol>
    <li><b>Il colpo.</b> Ci andate tutti, tranne chi è in fermo. In segreto, ognuno è onesto oppure ruba. Il tavolo sa solo se manca qualcosa: non sa chi ha rubato, né in quanti.</li>
    <li><b>La soffiata.</b> Ognuno legge un'informazione che vede solo lui. Può dirla, tacerla o inventarne un'altra. ${piu ? 'Ogni infiltrato' : 'L’infiltrato'} può falsificare le soffiate dei ladri: ne ha una, più una per ogni sabotaggio.</li>
    <li><b>Il faccia a faccia.</b> Due di voi si affrontano, ${minuti(r.duello)} a testa. ${p === 4 ? 'Gli altri due dicono a chi credono: se sono d’accordo, chi ha perso parte con un voto contro.' : `Gli altri dicono a chi credono${r.alzata ? ', per alzata di mano' : ''}: chi convince meno persone parte con un voto contro.`}</li>
    <li><b>Il dibattito.</b> ${Maiu(minuti(r.dibattito))} liberi per accusare, difendersi, allearsi.</li>
    <li><b>Il voto segreto.</b> ${r.fermi === 1 ? 'Chi riceve più voti va in fermo' : 'I due più votati vanno in fermo'}: ${r.fermi === 1 ? 'salta il colpo successivo, perde le mazzette e scopre una pagina del suo fascicolo. Continua a parlare e a votare. In parità, nessuno.' : 'saltano il colpo successivo, perdono le mazzette e scoprono una pagina del loro fascicolo. Continuano a parlare e a votare. Se una parità non permette di scegliere, resta fuori chi è in parità.'}</li>
  </ol>
  <p class="kicker red">Le mazzette di un colpo</p>
  <p>Ogni ladro parte con due mazzette. ${piu ? 'Gli infiltrati non ne hanno: quando rubano stanno sabotando, e contano come chi ruba.' : 'L’infiltrato non ne ha: quando ruba sta sabotando, e conta come uno che ruba.'}</p>
  ${tabellaPremi(p)}
  <p>Quando qualcuno ruba, chi è onesto resta a mani vuote: ha un buon motivo per farsi sentire.</p>
  <p class="kicker red">Il finale</p>
  <p>Dopo ${NUM[r.round]} round, un'arringa a testa e l'ultimo voto${piu ? `: ognuno accusa ${NUM[k]} persone` : ''}. ${finale(r)} Se ci riuscite, vince il ladro con più mazzette. Altrimenti ${piu ? 'vincono insieme gli infiltrati' : 'vince l’infiltrato, da solo'}.</p>
  <p class="kicker red">Perché un ladro dovrebbe mentire</p>
  <p>«Sono un ladro» lo diranno tutti, anche ${piu ? 'gli infiltrati' : 'l’infiltrato'}: da solo non prova niente. Quello che conviene nascondere è <b>avere rubato</b>. Chi confessa rischia il fermo e perde tutte le mazzette, e alla fine vince un ladro solo: per gli altri ladri sei un rivale da svuotare.</p>
  <p class="small">Potete dire quello che volete di ciò che avete letto, ma non mostrate mai lo schermo.</p>`;
}
const finale = (r) => `${r.k === 1 ? `Servono <b>${NUM[r.voti]} voti sull’infiltrato</b>${r.voti === r.ladri ? ': tutti i ladri' : ''}.` : `Un infiltrato è preso con <b>${NUM[r.voti]} voti</b>. Dovete prenderne <b>${r.daPrendere === r.k ? NUM[r.k] : `almeno ${NUM[r.daPrendere]}`}</b>.`}`;
const inCima = (titolo) => `<div class="top"><button class="iconbtn" data-act="home" aria-label="Torna all'inizio">${FRECCIA}</button><span class="kicker">${titolo}</span></div>`;
function vTavolo() {
  const { p, k } = tavolo, r = M.regole(p, k), max = M.maxInfiltrati(p);
  const tasti = (campo, da, a, v) => `<div class="scelte numeri">${Array.from({ length: a - da + 1 }, (_, i) => da + i).map((n) => `<button class="scelta" data-act="tavolo" data-campo="${campo}" data-v="${n}" aria-pressed="${n === v}">${n}</button>`).join('')}</div>`;
  return `${inCima('Nuova partita')}
  <div class="stack"><div class="stack tight"><h1>Quanti siete?</h1>${tasti('p', M.MIN, M.MAX, p)}</div>
    <div class="stack tight"><h2>Quanti infiltrati?</h2>${tasti('k', 1, max, k)}
      <p class="small">${max === 1 ? `In ${NUM[p]} ce n’è sempre uno solo.` : `Consigliato: ${NUM[M.consigliati(p)]}. ${k < M.consigliati(p) ? 'Con meno, è più facile per i ladri.' : k > M.consigliati(p) ? 'Con di più, è più difficile per i ladri.' : ''}`}</p></div>
    <div class="sheet stack tight"><span class="kicker red">Le regole per voi</span>
      <div class="voci regolette">
        <div><span>Ladri e infiltrati</span><i>${r.ladri} e ${k}</i></div>
        <div><span>Round</span><i>${r.round}</i></div>
        <div><span>Durata indicativa</span><i>${r.minuti} min</i></div>
        <div><span>Dibattito</span><i>${r.dibattito / 60} min</i></div>
        <div><span>In fermo a ogni voto</span><i>${r.fermi === 1 ? '1' : 'fino a 2'}</i></div>
        ${premi(p).map(([n, v]) => `<div><span>${n[0] === 1 ? 'Ruba uno solo' : `Rubano in ${n.join(' o ')}`}</span><i>${v} ${n[0] === 1 ? 'a lui' : 'a testa'}</i></div>`).join('')}
        <div><span>Rubano in ${r.meta + 1} o più</span><i>niente</i></div>
        <div><span>Voti per prendere un infiltrato</span><i>${r.voti}</i></div>
        ${k > 1 ? `<div><span>Infiltrati da prendere</span><i>${r.daPrendere === k ? `tutti e ${k}` : `${r.daPrendere} su ${k}`}</i></div>` : ''}
      </div></div>
  </div>${barra(bottone('nomi', 'Avanti: i nomi'))}`;
}
function vNomi() {
  return `${inCima('Nuova partita')}
  <div class="stack"><h1>Chi c'è al tavolo?</h1><p class="lead">Scrivete i nomi nell'ordine in cui siete seduti.</p>
    <p class="small">${tavolo.p} giocatori, ${infiltrati(tavolo.k)}.</p>
    ${bottone('quanti', 'Cambia i numeri', 'ghost sec')}
    <div class="nomi">${nomi.slice(0, tavolo.p).map((n, i) => `<label><span class="kicker">Posto ${i + 1}</span><input class="field" data-nome="${i}" maxlength="12" autocomplete="off" autocapitalize="words" value="${esc(n)}"></label>`).join('')}</div>
    ${errore ? `<p role="alert" style="color:var(--red)">${errore}</p>` : ''}
  </div>${barra(bottone('inizia', 'Distribuisci i fascicoli'))}`;
}

// ---------- passaggio di mano ----------
function passaggio(titolo, contenuto, pronto, testoFine = 'Fatto, nascondi') {
  const i = G.passo;
  if (!scoperto) return `${titolo}<div class="pass"><span class="stamp">SOLO PER ${N(i).toUpperCase()}</span><h1>Passa il telefono<br>a ${N(i)}</h1><p class="lead">Gli altri non guardano.</p>${G.fase === 'colpo' && M.ora(G).fermi.length ? `<p class="small">${elenco(M.ora(G).fermi)} ${M.ora(G).fermi.length > 1 ? 'sono in fermo e saltano' : 'è in fermo e salta'} questo colpo.</p>` : ''}</div>${barra(bottone('scopri', `Sono ${N(i)}`))}`;
  return `${titolo}<div class="stack">${contenuto(i)}</div>${barra(bottone('fatto', testoFine, 'red', pronto(i) ? '' : 'disabled'))}`;
}

function vRuolo(i) {
  const inf = M.spia(G, i), r = M.R(G), soci = G.infiltrati.filter((x) => x !== i), piu = r.k > 1;
  return `<div class="sheet stack"><span class="kicker">Fascicolo di ${N(i)}</span><h1>${inf ? (piu ? 'Sei un infiltrato' : 'Sei l’infiltrato') : 'Sei un ladro'}</h1>
    ${inf ? `<p class="lead">Lavori per la polizia${piu ? ` insieme a <b>${elenco(soci)}</b>` : ''}. ${piu ? 'I ladri non sanno chi siete.' : `Gli altri ${NUM[r.ladri]} sono ladri e non sanno chi sei.`}</p>
      <p><b>${piu ? 'Vincete insieme' : 'Vinci'}</b> ${piu ? `se nel voto finale i ladri non riescono a prendere ${r.daPrendere === r.k ? `tutti e ${NUM[r.k]}` : `almeno ${NUM[r.daPrendere]} di voi`}. Per prendere una persona servono ${NUM[r.voti]} voti.` : `se nel voto finale hai meno di ${NUM[r.voti]} voti contro.`}</p>
      <p><b>Puoi</b> falsificare una soffiata, più una per ogni colpo che saboti. Un sabotaggio sembra il furto di un ladro.</p>`
    : `<p class="lead">${piu ? `Tra gli altri ci sono ${infiltrati(r.k)}. Loro si conoscono, tu non sai chi sono.` : `Uno degli altri ${NUM[r.ladri]} è l’infiltrato. Non sai chi.`}</p>
      <p><b>Vinci</b> se nel voto finale ${piu ? `prendete ${r.daPrendere === r.k ? `tutti e ${NUM[r.k]} gli infiltrati` : `almeno ${NUM[r.daPrendere]} infiltrati`}` : `l’infiltrato riceve almeno ${NUM[r.voti]} voti`} e tu hai più mazzette degli altri ladri.</p>
      <p><b>Puoi</b> rubare al colpo: meno siete a rubare, più prendi. Se rubate ${troppi(r.p)}, niente. E se vai in fermo perdi tutto.</p>
      <p>Parti con due mazzette. Che hai rubato, dillo solo se ti conviene.</p>`}
  </div>`;
}
/* Tutti hanno le stesse domande e la stessa lunghezza di pagina: altrimenti l'infiltrato si riconoscerebbe da quanto tocca lo schermo. */
function vMossa(i) {
  const r = M.ora(G), va = M.inColpo(r, i), inf = M.spia(G, i), falsi = inf && G.falsi[i] > 0, p = G.nomi.length;
  const soci = inf ? G.infiltrati.filter((x) => x !== i) : [];
  return `<h2>${va ? 'Che cosa fai al colpo?' : 'Sei in fermo: salti il colpo'}</h2>
    <p class="small">${inf ? `Falsificazioni: ${G.falsi[i]}${soci.length ? ` · Con te: ${elenco(soci)}` : ''}` : `Le tue mazzette: ${G.mazzette[i]}`}</p>
    ${va ? `<div class="stack tight">${scelte('mossa', [['onesto', 'Sono onesto'], ['tocca', inf ? 'Saboto il colpo' : 'Rubo']])}
      <p class="small">${inf ? 'Per gli altri sarà un furto come un altro.' : `Nessuno ruba: 1 a testa. ${premi(p).map(([n, v]) => (n[0] === 1 ? `Rubi solo tu: ${v}` : `In ${lista(n.map((q) => NUM[q]), 'o')}: ${v}`)).join('. ')}. ${Maiu(troppi(p))}: niente.`}</p></div>` : ''}
    <div class="stack tight"><span class="kicker">Su chi vuoi una soffiata?</span>${persone('pedina', M.altri(G, i))}</div>
    <div class="stack tight"><span class="kicker">${falsi ? 'Falsifichi la soffiata di qualcuno?' : 'Di chi sospetti? Resta segreto fino alla fine'}</span>${scelte('terza', [['', falsi ? 'Non ora' : 'Non lo so']])}${persone('terza', M.altri(G, i), falsi ? soci : [])}</div>`;
}
function testoSoffiata(s) {
  if (s.tipo === 'voce') return `Dalla questura arriva una voce: ${G.infiltrati.length > 1 ? 'c’è un infiltrato' : 'l’infiltrato è uno'} fra <b>${elenco(s.lista)}</b>.`;
  if (s.tipo === 'copertura') return `La questura ti passa una copertura. Puoi raccontare che ${G.infiltrati.length > 1 ? 'c’è un infiltrato' : 'l’infiltrato è uno'} fra <b>${elenco(s.lista)}</b>.`;
  if (s.tipo === 'mani') return `In questo colpo <b>${N(s.su)}</b> ${s.sporche ? 'ha rubato.' : 'non ha rubato.'}`;
  if (s.tipo === 'voto') return `Nell’ultimo voto segreto <b>${N(s.su)}</b> ha votato contro <b>${N(s.nome)}</b>.`;
  return `In questo round <b>${N(s.su)}</b> ha chiesto una soffiata su <b>${N(s.nome)}</b>.`;
}
/* Quello che ognuno sa con certezza del colpo. Chi ha rubato sa di più, ma per usarlo deve scoprirsi. */
function vColpoVisto(i, r) {
  if (!M.inColpo(r, i) || !r.manca) return '';
  const io = r.mosse[i] === 'tocca', q = M.quantiPossibili(G, r), v = M.premio(G.nomi.length, r.manca);
  const testo = M.spia(G, i) ? `${io ? 'Hai sabotato il colpo.' : 'Tu non hai toccato niente.'} ${r.manca === 1 ? (io ? 'Nessun altro ha rubato.' : 'Ha rubato una persona sola.') : `Hanno rubato in ${NUM[r.manca]}${io ? ', te compreso' : ''}.`}`
    : !io ? 'Qualcuno ha rubato, e non sei stato tu. Per te niente mazzette.'
    : !v ? 'Avete rubato in troppi: <b>niente mazzette</b> per nessuno.'
    : r.manca === 1 ? `Hai rubato solo tu: <b>${v} mazzette</b>.` : `Avete rubato in ${lista(q.map((n) => NUM[n]), 'o')}: <b>${v} mazzette</b> per te. Non sai chi altro è stato.`;
  return `<div class="sheet stack tight"><span class="kicker red">Che cosa sai del colpo</span><p class="soffiata">${testo}</p><p class="small">Il tavolo sa solo che manca qualcosa.</p></div>`;
}
function vSoffiata(i) {
  const r = M.ora(G), s = r.soffiate[i], inf = M.spia(G, i), f = r.falsate[i];
  return `${vColpoVisto(i, r)}<div class="sheet stack"><span class="kicker red">Soffiata per ${N(i)}</span><p class="soffiata">${testoSoffiata(s)}</p></div>
    ${f != null ? `<div class="dashed stack tight"><span class="kicker">Hai falsificato la soffiata di ${N(f)}, che legge:</span><p>${testoSoffiata(r.soffiate[f])}</p></div>` : ''}
    <p class="small">Puoi dirla, tacerla o inventarne un’altra. ${inf ? 'Le tue soffiate sono sempre vere.' : 'Attenzione: potrebbe essere falsa.'}</p>`;
}
const vVoto = (i) => `<h2>Chi va in fermo?</h2><p class="lead">Il tuo voto resta segreto.${M.R(G).fermi > 1 ? ' Ci vanno i due più votati.' : ''}</p>${persone('voto', M.altri(G, i))}`;
function vVotoFinale(i) {
  const k = M.R(G).k, scelti = bozza.nomi || [];
  return `<h2>${k === 1 ? 'Chi è l’infiltrato?' : `Chi sono i ${NUM[k]} infiltrati?`}</h2><p class="lead">${k > 1 ? `Scegli ${NUM[k]} nomi: ne hai segnati ${scelti.length}. Tocca di nuovo un nome per toglierlo. ` : ''}È l’ultimo voto. Dopo non si torna indietro.</p>
    <div class="scelte ${G.nomi.length > 4 ? 'due' : 'tre'}">${M.altri(G, i).map((x) => `<button class="scelta" data-act="segna" data-campo="nomi" data-v="${x}" aria-pressed="${scelti.includes(x)}" ${k > 1 && scelti.length === k && !scelti.includes(x) ? 'disabled' : ''}>${N(x)}</button>`).join('')}</div>`;
}

// ---------- fasi pubbliche ----------
function tempo(sec, piu) {
  const via = G.t && G.t.fine;
  return `<div class="tempo" id="tempo" role="timer" data-sec="${sec}">${formato(resta(sec))}</div>
    ${via ? (piu ? bottone('piu', 'Ancora un minuto', 'ghost sec') : '') : bottone('via', 'Fate partire il tempo', '')}`;
}
const resta = (sec) => (G && G.t && G.t.fine ? Math.max(0, Math.ceil((G.t.fine - Date.now()) / 1000)) : sec);
const formato = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
setInterval(() => { const el = document.getElementById('tempo'); if (!el || !G) return; const s = resta(+el.dataset.sec); el.textContent = formato(s); el.classList.toggle('fine', s === 0); }, 250);

const DOMANDE = {
  colpo: ['Hai rubato tu? E se non sei stato tu, chi è stato?', 'Chi di voi due ha più da nascondere su questo colpo?', 'Perché la banda dovrebbe fidarsi di te e non di chi hai davanti?'],
  base: ['Stavolta nessuno ha rubato. Chi di voi due sta solo aspettando il momento giusto?', 'Se l’infiltrato fosse uno di voi due, perché dovrebbe essere l’altro?', 'Chi, tra voi due, ha parlato troppo o troppo poco?']
};
const alColpo = (r) => (r.fermi.length ? `Al colpo: tutti tranne ${elenco(r.fermi)}` : 'Al colpo: tutti');
function vEsitoColpo() {
  const r = M.ora(G);
  return `${titoloRound('Il colpo')}<div class="pass"><span class="stamp ${r.manca ? '' : 'green'}">${alColpo(r)}</span><h1>${manca(r.manca)}</h1>
    <p class="lead">${r.manca ? `Almeno uno di voi ha rubato. Forse più di uno. E chi ruba può essere ${G.infiltrati.length > 1 ? 'un infiltrato' : 'l’infiltrato'}.` : 'Nessuno ha rubato: una mazzetta a ogni ladro andato al colpo. Tutto in ordine. Forse troppo.'}</p></div>${barra(bottone('soffiate', 'Leggete le soffiate'))}`;
}
function vDuello() {
  const r = M.ora(G), p = G.passo, [a, b] = r.duello, x = M.R(G), g = M.giudici(G, r);
  const dom = DOMANDE[r.manca ? 'colpo' : 'base'][r.domanda];
  if (p === 0) return `${titoloRound('Faccia a faccia')}<div class="stack"><div class="contro"><div>${N(a)}</div><span>contro</span><div>${N(b)}</div></div>
      <div class="sheet"><p class="soffiata">${dom}</p></div><p class="lead">${Maiu(minuti(x.duello))} a testa. ${x.alzata ? 'Tutti gli altri' : elenco(g)} ascoltano e poi scelgono.${r.manca ? ` Se scoprite chi ha rubato, potete mandarlo in fermo: perde tutto, e forse era ${x.k > 1 ? 'un infiltrato' : 'l’infiltrato'}.` : ''}</p></div>${barra(bottone('duelloAvanti', `Comincia ${N(a)}`))}`;
  if (p < 3) return `${titoloRound('Faccia a faccia')}<div class="stack"><h1>Parla ${N(r.duello[p - 1])}</h1><p class="lead">${dom}</p>${tempo(x.duello)}</div>${barra(bottone('duelloAvanti', p === 1 ? `Tocca a ${N(b)}` : 'Al giudizio'))}`;
  if (x.alzata) return `${titoloRound('Faccia a faccia')}<div class="stack"><h1>A chi credete?</h1><p class="lead">Votano per alzata di mano ${NUM[g.length]} persone: tutte tranne i due sfidanti. Contate le mani di chi crede a ${N(a)}: le altre valgono per ${N(b)}.</p>
    <div class="stack tight"><span class="kicker">Mani per ${N(a)}</span>${scelte('mani', Array.from({ length: g.length + 1 }, (_, n) => [n, n]), 'numeri')}</div>
    <p class="lead">${bozza.mani == null ? 'Chi convince meno persone parte con un voto contro.' : `${N(a)} ${bozza.mani}, ${N(b)} ${g.length - bozza.mani}. ${+bozza.mani * 2 === g.length ? 'Parità: nessun voto in più.' : `${N(+bozza.mani * 2 > g.length ? b : a)} parte con un voto contro.`}`}</p></div>
    ${barra(bottone('giudizio', 'Al dibattito', 'red', bozza.mani == null ? 'disabled' : ''))}`;
  return `${titoloRound('Faccia a faccia')}<div class="stack"><h1>A chi credete?</h1><p class="lead">Ditelo ad alta voce, uno alla volta. ${g.length === 2 ? 'Se siete d’accordo, l’altro' : 'Chi convince meno persone'} parte con un voto contro.</p>
    ${g.map((j) => `<div class="stack tight"><span class="kicker">${N(j)} crede a</span>${scelte('crede' + j, r.duello.map((i) => [i, N(i)]))}</div>`).join('')}</div>
    ${barra(bottone('giudizio', 'Al dibattito', 'red', g.every((j) => bozza['crede' + j] != null) ? '' : 'disabled'))}`;
}
function vDibattito() {
  const r = M.ora(G);
  return `${titoloRound('Dibattito')}<div class="stack"><h1>Tutti contro tutti</h1><p class="lead">${r.ombra != null ? `${N(r.ombra)} parte con un voto contro.` : 'Giudizio in parità: nessun voto in più.'} Accusate, difendetevi, cercate alleati.</p>${tempo(M.R(G).dibattito, true)}</div>
    ${barra(bottone('alVoto', 'Si vota'))}`;
}
function vPagina(r, i) {
  const p = r.pagine[i], n = N(i);
  return p.tipo === 'colpo' ? `Nel colpo del round ${p.round + 1}, ${n} <b>${p.sporche ? 'ha rubato' : 'non ha rubato'}</b>.` : `Nel round ${p.round + 1}, ${n} ha chiesto una soffiata su <b>${N(p.nome)}</b>.`;
}
function vEsitoVoto() {
  const r = M.ora(G), c = M.conteggio(G, r), f = r.fermati, due = f.length > 1, ancora = G.turno < M.R(G).round;
  return `${titoloRound('Il verdetto')}<div class="stack"><h1>${!f.length ? 'Parità: nessuno in fermo' : `${elenco(f)} ${due ? 'vanno' : 'va'} in fermo`}</h1>
    <div class="voci">${M.tutti(G).sort((x, y) => c[y] - c[x]).map((i) => `<div><b>${N(i)}</b><i>${c[i]} ${c[i] === 1 ? 'voto' : 'voti'}</i></div>`).join('')}</div>
    ${r.ombra != null ? `<p class="small">Compreso il voto contro ${N(r.ombra)} dal faccia a faccia.</p>` : ''}
    ${f.length ? `<div class="sheet stack tight"><span class="kicker red">${due ? 'Due pagine dei fascicoli' : 'Una pagina del fascicolo'}</span>${f.map((i) => `<p class="soffiata">${vPagina(r, i)}</p>`).join('')}</div><p class="small">${due ? 'Se avevano mazzette, le hanno perse.' : 'Se aveva mazzette, le ha perse.'}${ancora ? (due ? ' Saltano il prossimo colpo, ma continuano a parlare e a votare.' : ' Salta il prossimo colpo, ma continua a parlare e a votare.') : ''}</p>` : ''}</div>
    ${barra(bottone('dopoVoto', ancora ? `Round ${G.turno + 1}` : 'Alle arringhe finali'))}`;
}
function vArringhe() {
  const i = G.passo, r = M.R(G);
  return `${testata(`Arringa ${i + 1} di ${r.p}`)}<div class="stack"><h1>Parla ${N(i)}</h1><p class="lead">${Maiu(minuti(r.arringa))} per convincere gli altri. Nessuno interrompe.</p>${tempo(r.arringa)}</div>
    ${barra(bottone('arringa', i < r.p - 1 ? `Tocca a ${N(i + 1)}` : 'All’ultimo voto'))}`;
}
function vEsito() {
  const e = G.esito, I = G.infiltrati, v = e.vincitori, r = M.R(G), piu = r.k > 1;
  const contro = I.map((i) => `${N(i)} ${e.contro[i]}`).join(', ');
  const righe = G.round.map((r, k) => {
    const fatti = M.alColpo(G, r).map((i) => `${N(i)} ${r.mosse[i] === 'onesto' ? 'non ha rubato' : M.spia(G, i) ? 'ha sabotato' : 'ha rubato'}`).join(', ');
    return `<div class="sheet stack tight"><span class="kicker red">Round ${k + 1}</span><p>${fatti}.</p>
      ${[...new Set(Object.values(r.falsate))].map((i) => `<p>Soffiata falsa a ${N(i)}: «${testoSoffiata(r.soffiate[i])}»</p>`).join('')}
      <p class="small">Sospetti: ${M.ladri(G).map((i) => `${N(i)} → ${r.sospetti[i] == null ? 'non sa' : N(r.sospetti[i])}`).join(' · ')}</p>
      <p class="small">Voti: ${M.tutti(G).map((i) => `${N(i)} → ${N(r.voti[i])}`).join(' · ')}</p></div>`;
  }).join('');
  return `${testata('Caso chiuso')}<div class="stack"><span class="kicker">${piu ? 'Gli infiltrati erano' : 'L’infiltrato era'}</span><h1>${elenco(I)}</h1><div><span class="stamp ${e.preso ? 'green' : ''}">${e.preso ? (piu ? 'INCASTRATI' : 'INCASTRATO') : 'FUGA RIUSCITA'}</span></div>
    <p class="lead">Voti contro: ${contro}. ${piu ? `Ne servivano ${NUM[r.voti]} a testa per ${r.daPrendere === r.k ? `tutti e ${NUM[r.k]}` : `almeno ${NUM[r.daPrendere]} di loro`}.` : `Ne servivano ${NUM[r.voti]}.`}</p>
    <p class="lead">${!e.preso ? `${v.length > 1 ? 'Vincono' : 'Vince'} <b>${elenco(v)}</b>.` : v.length === 1 ? `Vince <b>${N(v[0])}</b>, con più mazzette di tutti.` : `Vincono insieme <b>${elenco(v)}</b>, a pari mazzette.`}</p>
    <div class="voci">${M.tutti(G).map((i) => `<div><b>${N(i)}</b><i>${M.spia(G, i) ? 'infiltrato' : `${G.mazzette[i]} ${G.mazzette[i] === 1 ? 'mazzetta' : 'mazzette'}`}</i></div>`).join('')}</div>
    <p class="small">Ultimo voto: ${M.tutti(G).map((i) => `${N(i)} → ${elenco(G.votiFinali[i])}`).join(' · ')}</p>
    <h2>Che cosa è successo davvero</h2>${righe}</div>${barra(bottone('rivincita', 'Rivincita'))}`;
}

function vPartita() {
  const si = () => true;
  switch (G.fase) {
    case 'ruoli': return passaggio(testata('I fascicoli'), vRuolo, si);
    case 'colpo': return passaggio(titoloRound('Mosse segrete'), vMossa, (i) => bozza.pedina != null && bozza.terza != null && (!M.inColpo(M.ora(G), i) || bozza.mossa));
    case 'esitoColpo': return vEsitoColpo();
    case 'soffiata': return passaggio(titoloRound('Le soffiate'), vSoffiata, si);
    case 'duello': return vDuello();
    case 'dibattito': return vDibattito();
    case 'voto': return passaggio(titoloRound('Voto segreto'), vVoto, () => bozza.voto != null, 'Vota e nascondi');
    case 'esitoVoto': return vEsitoVoto();
    case 'arringhe': return vArringhe();
    case 'votoFinale': return passaggio(testata('L’ultimo voto'), vVotoFinale, () => (bozza.nomi || []).length === M.R(G).k, 'Vota e nascondi');
    default: return vEsito();
  }
}
function render(alto = true) {
  $app.innerHTML = vista === 'tavolo' ? vTavolo() : vista === 'nomi' ? vNomi() : vista === 'partita' && G ? vPartita() : vHome();
  if (alto) { window.scrollTo(0, 0); chiudi(); }
}
/* Il registro è pubblico: contiene solo ciò che tutto il tavolo ha già visto. */
function registro() {
  const righe = G.round.map((r, k) => {
    const x = [];
    x.push(alColpo(r));
    if (Object.keys(r.soffiate).length) x.push(manca(r.manca));
    if (r.giudizio) x.push(M.R(G).alzata ? `Faccia a faccia: ${r.duello.map((i, n) => `${N(i)} ${r.giudizio[n]}`).join(', ')}` : M.giudici(G, r).map((j) => `${N(j)} ha creduto a ${N(r.crede[j])}`).join(', '));
    if (Object.keys(r.voti).length === G.nomi.length) { const c = M.conteggio(G, r); x.push(`Voti: ${M.tutti(G).map((i) => `${N(i)} ${c[i]}`).join(', ')}`, ...r.fermati.map((i) => vPagina(r, i))); }
    return `<div class="stack tight"><span class="kicker red">Round ${k + 1}</span>${x.map((t) => `<p>${t}.</p>`.replace('..', '.')).join('') || '<p>Appena cominciato.</p>'}</div>`;
  }).reverse().join('');
  apri(`<h2>Registro della banda</h2>${righe}${bottone('chiudi', 'Chiudi', '')}`);
}
let primaDelModale = null;
function apri(h) { primaDelModale = document.activeElement; $modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" tabindex="-1">${h}</div>`; $modal.hidden = false; $modal.firstChild.focus(); }
function chiudi() { if ($modal.hidden) return; $modal.hidden = true; $modal.innerHTML = ''; if (primaDelModale?.isConnected) primaDelModale.focus(); }

// ---------- azioni ----------
const casuale = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const conto = (sec) => { G.t = { fine: Date.now() + sec * 1000 }; };
function fase(f) { G.fase = f; G.passo = 0; G.t = null; }
const A = {
  home() { copri(); vista = 'home'; },
  riprendi() { vista = 'partita'; },
  regole() { const viva = G && G.fase !== 'esito'; apri((viva ? vRegole(G.nomi.length, G.infiltrati.length) : vRegole(tavolo.p, tavolo.k)) + bottone('chiudi', 'Ho capito', '')); return false; },
  registro() { registro(); return false; },
  chiudi() { chiudi(); return false; },
  nuova() {
    if (G && G.fase !== 'esito') { apri(`<h2>C’è già una partita in corso</h2><p>Se ne cominciate un’altra, quella si perde.</p>${bottone('quanti', 'Nuova partita')}${bottone('chiudi', 'Annulla', 'ghost')}`); return false; }
    vista = 'tavolo';
  },
  quanti() { errore = ''; vista = 'tavolo'; },
  tavolo(d) {
    const v = +d.v;
    tavolo = d.campo === 'p' ? { p: v, k: M.consigliati(v) } : { p: tavolo.p, k: v };
    scrivi(KEY_TAVOLO, tavolo); render(false); document.querySelector(`[data-campo="${d.campo}"][data-v="${v}"]`)?.focus({ preventScroll: true }); return false;
  },
  nomi() { vista = 'nomi'; },
  rivincita() { nomi.splice(0, G.nomi.length, ...G.nomi); tavolo = { p: G.nomi.length, k: G.infiltrati.length }; vista = 'nomi'; },
  inizia() {
    const n = nomi.slice(0, tavolo.p).map((x, i) => x.trim() || `Giocatore ${i + 1}`);
    if (new Set(n.map((x) => x.toLowerCase())).size < n.length) { errore = 'Due nomi sono uguali: cambiatene uno.'; return; }
    errore = ''; scrivi(KEY_NOMI, nomi);
    const passati = leggi(KEY_INF, []);
    G = M.nuova(n, tavolo.k, casuale, passati); scrivi(KEY_INF, [G.infiltrati.map((i) => n[i]), ...passati].slice(0, 2)); vista = 'partita';
  },
  bozza(d) { bozza[d.campo] = d.v; render(false); document.querySelector(`[data-campo="${d.campo}"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); return false; },
  segna(d) {
    const v = +d.v, k = M.R(G).k, s = bozza.nomi || [];
    bozza.nomi = k === 1 ? [v] : s.includes(v) ? s.filter((x) => x !== v) : s.length < k ? [...s, v] : s;
    render(false); document.querySelector(`[data-act="segna"][data-v="${v}"]`)?.focus({ preventScroll: true }); return false;
  },
  scopri() { bozza = {}; scoperto = true; },
  fatto() {
    const i = G.passo;
    if (G.fase === 'ruoli') { if (++G.passo === G.nomi.length) M.nuovoRound(G); }
    else if (G.fase === 'colpo') M.mossa(G, i, { mossa: bozza.mossa, pedina: +bozza.pedina, ...terza(i) });
    else if (G.fase === 'soffiata') { if (++G.passo === G.nomi.length) fase('duello'); }
    else if (G.fase === 'voto') M.vota(G, i, +bozza.voto);
    else M.votaFinale(G, i, bozza.nomi);
    copri();
  },
  soffiate() { fase('soffiata'); },
  via() { conto(+document.getElementById('tempo').dataset.sec); },
  piu() { G.t.fine = Math.max(G.t.fine, Date.now()) + 60000; },
  duelloAvanti() { G.passo++; G.t = null; bozza = {}; },
  giudizio() { if (!M.R(G).alzata) for (const j of M.giudici(G, M.ora(G))) M.credi(G, j, +bozza['crede' + j]); M.chiudiDuello(G, +bozza.mani); bozza = {}; },
  alVoto() { fase('voto'); },
  dopoVoto() { M.dopoVoto(G); bozza = {}; },
  arringa() { G.t = null; if (++G.passo === G.nomi.length) fase('votoFinale'); }
};
const terza = (i) => { const v = bozza.terza === '' ? null : +bozza.terza; return M.spia(G, i) ? { falsa: v } : { sospetto: v }; };
function copri() { scoperto = false; bozza = {}; }
document.addEventListener('click', (e) => {
  if (e.target === $modal) return chiudi();
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (A[el.dataset.act](el.dataset) !== false) { if (G) salva(); render(); }
});
document.addEventListener('input', (e) => { if (e.target.dataset.nome) nomi[+e.target.dataset.nome] = e.target.value; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') chiudi(); });
// Telefono bloccato o app cambiata mentre qualcuno legge: il segreto si copre da solo.
document.addEventListener('visibilitychange', () => { if (document.hidden && scoperto) { copri(); render(); } });
window.addEventListener('pagehide', () => { if (scoperto) { copri(); render(); } });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // Un'app sulla schermata Home può restare aperta per giorni: cerca aggiornamenti ogni volta che torna in primo piano.
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
}
render();
