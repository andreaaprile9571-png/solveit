/* Il quarto uomo — schermate. Le regole stanno in motore.js. */
'use strict';
const M = Motore;
const VERSIONE = 7; // uguale al numero in sw.js: si legge nella home per sapere che cosa ha il telefono
const KEY = 'solveit.banda', KEY_INF = 'solveit.infiltrati', KEY_NOMI = 'solveit.nomi';
const TEMPI = { duello: 45, dibattito: 240, arringa: 60 };
const $app = document.getElementById('app'), $modal = document.getElementById('modal');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* memoria piena o disattivata */ } };

let G = leggi(KEY, null);
if (G && G.v !== 2) G = null;
let vista = 'home', nomi = [0, 1, 2, 3].map((i) => leggi(KEY_NOMI, [])[i] || ''), errore = '';
/* Solo in memoria, mai salvati: se la pagina si ricarica si torna sempre a «Passa il telefono a…». */
let scoperto = false, bozza = {};

const N = (i) => esc(G.nomi[i]);
const coppia = (c) => `${N(c[0])} e ${N(c[1])}`;
const manca = (n) => (n ? 'Manca qualcosa dal bottino' : 'Il bottino è intero');
const salva = () => scrivi(KEY, G);
const barra = (h) => `<div class="bar"><div class="in">${h}</div></div>`;
const bottone = (act, testo, cls = 'red', extra = '') => `<button class="btn ${cls}" data-act="${act}" ${extra}>${testo}</button>`;
const scelte = (campo, lista, tre) => `<div class="scelte ${tre ? 'tre' : ''}">${lista.map(([v, t]) => `<button class="scelta" data-act="bozza" data-campo="${campo}" data-v="${v}" aria-pressed="${String(bozza[campo]) === String(v)}">${t}</button>`).join('')}</div>`;
const persone = (campo, lista) => scelte(campo, lista.map((i) => [i, N(i)]), lista.length === 3);

const FRECCIA = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 5l-7 7 7 7"/></svg>';
function testata(titolo) {
  return `<div class="top"><button class="iconbtn" data-act="home" aria-label="Torna all'inizio">${FRECCIA}</button>
    <span class="kicker" style="flex:1">${titolo}</span>${G.turno ? '<button class="btn ghost sec" data-act="registro">Registro</button>' : ''}</div>`;
}
const titoloRound = (t) => testata(`Round ${G.turno} di ${M.ROUND} · ${t}`);

// ---------- fuori dalla partita ----------
function vHome() {
  const viva = G && G.fase !== 'esito';
  return `<div class="stack">
    <div class="row" style="justify-content:space-between"><span class="kicker">SolveIt</span><span class="stamp">RISERVATO</span></div>
    <h1>Il quarto uomo</h1>
    <p class="lead">Siete una banda di quattro. Uno di voi lavora per la polizia, e gli basta convincere una persona sola.</p>
    <p class="small">4 giocatori · un solo telefono · circa 40 minuti · versione ${VERSIONE}</p>
    ${viva ? `<div class="sheet stack tight"><span class="kicker red">Partita in corso</span><h2>${G.nomi.map(esc).join(', ')}</h2><p class="small">${G.turno ? `Round ${G.turno} di ${M.ROUND}` : 'Consegna dei ruoli'}</p>${bottone('riprendi', 'Riprendi')}</div>` : ''}
    ${bottone('regole', 'Come si gioca', 'ghost')}
  </div>${barra(bottone('nuova', 'Nuova partita', viva ? '' : 'red'))}`;
}
const REGOLE = `<h2>Come si gioca</h2>
  <p>Tre ladri e un infiltrato. I ladri devono scoprirlo, l'infiltrato deve farla franca. Nessuno viene eliminato.</p>
  <p class="kicker red">Ogni round</p>
  <ol>
    <li><b>Il colpo.</b> Chi comanda sceglie con chi andare. In segreto, ognuno dei due è onesto oppure ruba. Il tavolo sa solo se manca qualcosa: non sa se ha rubato uno, l'altro o tutti e due.</li>
    <li><b>La soffiata.</b> Ognuno legge un'informazione che vede solo lui. Può dirla, tacerla o inventarne un'altra. L'infiltrato può falsificare le soffiate degli altri: ne ha una, più una per ogni sabotaggio.</li>
    <li><b>Il faccia a faccia.</b> Due di voi si affrontano, 45 secondi a testa. Gli altri due dicono a chi credono: se sono d'accordo, chi ha perso parte con un voto contro.</li>
    <li><b>Il dibattito.</b> Quattro minuti liberi per accusare, difendersi, allearsi.</li>
    <li><b>Il voto segreto.</b> Chi riceve più voti va in fermo: salta il colpo successivo, perde le mazzette e scopre una pagina del suo fascicolo. Continua a parlare e a votare. In parità, nessuno.</li>
  </ol>
  <p class="kicker red">Le mazzette di un colpo</p>
  <p>Ogni ladro parte con due mazzette. L'infiltrato non ne ha: quando ruba, sta sabotando.</p>
  <div class="voci">
    <div><span>Nessuno dei due ruba</span><i>1 a testa</i></div>
    <div><span>Ruba uno solo</span><i>2 a lui, 0 all’altro</i></div>
    <div><span>Rubano tutti e due</span><i>perdono tutto</i></div></div>
  <p>Per questo chi ruba rischia grosso, e chi è stato derubato ha un buon motivo per farsi sentire.</p>
  <p class="kicker red">Il finale</p>
  <p>Dopo quattro round, un'arringa a testa e l'ultimo voto. Servono <b>tre voti sull'infiltrato</b>: tutti e tre i ladri. Se lo prendete, vince il ladro con più mazzette. Altrimenti vince l'infiltrato, da solo.</p>
  <p class="small">Potete dire quello che volete di ciò che avete letto, ma non mostrate mai lo schermo.</p>`;
function vNomi() {
  return `<div class="top"><button class="iconbtn" data-act="home" aria-label="Torna all'inizio">${FRECCIA}</button><span class="kicker">Nuova partita</span></div>
  <div class="stack"><h1>Chi c'è al tavolo?</h1><p class="lead">Scrivete i nomi nell'ordine in cui siete seduti.</p>
    <div class="nomi">${nomi.map((n, i) => `<label><span class="kicker">Posto ${i + 1}</span><input class="field" data-nome="${i}" maxlength="12" autocomplete="off" autocapitalize="words" value="${esc(n)}"></label>`).join('')}</div>
    ${errore ? `<p role="alert" style="color:var(--red)">${errore}</p>` : ''}
  </div>${barra(bottone('inizia', 'Distribuisci i fascicoli'))}`;
}

// ---------- passaggio di mano ----------
function passaggio(titolo, contenuto, pronto, testoFine = 'Fatto, nascondi') {
  const i = G.passo;
  if (!scoperto) return `${titolo}<div class="pass"><span class="stamp">SOLO PER ${N(i).toUpperCase()}</span><h1>Passa il telefono<br>a ${N(i)}</h1><p class="lead">Gli altri non guardano.</p></div>${barra(bottone('scopri', `Sono ${N(i)}`))}`;
  return `${titolo}<div class="stack">${contenuto(i)}</div>${barra(bottone('fatto', testoFine, 'red', pronto(i) ? '' : 'disabled'))}`;
}

function vRuolo(i) {
  const inf = i === G.infiltrato;
  return `<div class="sheet stack"><span class="kicker">Fascicolo di ${N(i)}</span><h1>${inf ? 'Sei l’infiltrato' : 'Sei un ladro'}</h1>
    ${inf ? `<p class="lead">Lavori per la polizia. Gli altri tre sono ladri e non sanno chi sei.</p>
      <p><b>Vinci</b> se nel voto finale non sono tutti e tre contro di te. Te ne basta uno dalla tua parte.</p>
      <p><b>Puoi</b> falsificare una soffiata, più una per ogni colpo che saboti. Un sabotaggio sembra il furto di un ladro.</p>`
    : `<p class="lead">Uno degli altri tre è l’infiltrato. Non sai chi.</p>
      <p><b>Vinci</b> se nel voto finale tutti e tre i ladri accusano l’infiltrato e tu hai più mazzette degli altri.</p>
      <p><b>Puoi</b> rubare al tuo compagno di colpo. Se l’altro è onesto guadagni il doppio. Se ruba anche l’altro, o se vai in fermo, perdi tutto.</p>
      <p>Parti con due mazzette.</p>`}
  </div>`;
}
/* Tutti hanno le stesse domande e la stessa lunghezza di pagina: altrimenti l'infiltrato si riconoscerebbe da quanto tocca lo schermo. */
function vMossa(i) {
  const r = M.ora(G), va = M.inColpo(r, i), inf = i === G.infiltrato;
  const altro = i === r.capo ? r.compagno : r.capo;
  return `<h2>${va ? `Sei al colpo con ${N(altro)}` : 'Resti alla base'}</h2>
    <p class="small">${inf ? `Falsificazioni: ${G.falsi}` : `Le tue mazzette: ${G.mazzette[i]}`}</p>
    ${va ? `<div class="stack tight"><span class="kicker">Che cosa fai?</span>${scelte('mossa', [['onesto', 'Sono onesto'], ['tocca', inf ? 'Saboto il colpo' : 'Rubo']])}
      <p class="small">${inf ? 'Se anche l’altro ruba, perde tutte le sue mazzette.' : 'Onesti tutti e due: 1 a testa. Rubi solo tu: 2 a te. Rubate tutti e due: perdi tutto.'}</p></div>` : ''}
    <div class="stack tight"><span class="kicker">Su chi vuoi una soffiata?</span>${persone('pedina', M.altri(i))}</div>
    <div class="stack tight"><span class="kicker">${inf && G.falsi ? 'Falsifichi la soffiata di qualcuno?' : 'Di chi sospetti? Resta segreto fino alla fine'}</span>${scelte('terza', [['', inf && G.falsi ? 'Non ora' : 'Non lo so']])}${persone('terza', M.altri(i))}</div>`;
}
function testoSoffiata(s) {
  if (s.tipo === 'voce') return `Dalla questura arriva una voce: l’infiltrato è uno fra <b>${coppia(s.coppia)}</b>.`;
  if (s.tipo === 'copertura') return `La questura ti passa una copertura. Puoi raccontare che l’infiltrato è uno fra <b>${coppia(s.coppia)}</b>.`;
  if (s.tipo === 'mani') return `In questo colpo <b>${N(s.su)}</b> ${s.sporche ? 'ha rubato.' : 'non ha rubato.'}`;
  if (s.tipo === 'voto') return `Nell’ultimo voto segreto <b>${N(s.su)}</b> ha votato contro <b>${N(s.nome)}</b>.`;
  return `In questo round <b>${N(s.su)}</b> ha chiesto una soffiata su <b>${N(s.nome)}</b>.`;
}
/* Quello che chi è andato al colpo sa con certezza: è la base per accusare, o per mentire, nel faccia a faccia. */
function vColpoVisto(i, r) {
  if (!M.inColpo(r, i) || !r.manca) return '';
  const inf = i === G.infiltrato, altro = N(i === r.capo ? r.compagno : r.capo), io = r.mosse[i] === 'tocca';
  const testo = !io ? `È stato <b>${altro}</b>. ${inf ? 'Tu non hai toccato niente.' : 'Ti ha lasciato senza la tua parte.'}`
    : r.manca === 2 ? `Avete rubato tutti e due. ${inf ? `<b>${altro}</b> ha perso tutte le mazzette.` : 'Hai perso tutte le mazzette.'}`
    : `${inf ? 'Hai sabotato il colpo' : 'Hai rubato due mazzette'} e <b>${altro}</b> sa che sei stato tu.`;
  return `<div class="sheet stack tight"><span class="kicker red">Che cosa sai del colpo</span><p class="soffiata">${testo}</p><p class="small">Il tavolo sa solo che manca qualcosa.</p></div>`;
}
function vSoffiata(i) {
  const r = M.ora(G), s = r.soffiate[i];
  return `${vColpoVisto(i, r)}<div class="sheet stack"><span class="kicker red">Soffiata per ${N(i)}</span><p class="soffiata">${testoSoffiata(s)}</p></div>
    ${i === G.infiltrato && r.falsata != null ? `<div class="dashed stack tight"><span class="kicker">Hai falsificato la soffiata di ${N(r.falsata)}, che legge:</span><p>${testoSoffiata(r.soffiate[r.falsata])}</p></div>` : ''}
    <p class="small">Puoi dirla, tacerla o inventarne un’altra. ${i === G.infiltrato ? 'Le tue soffiate sono sempre vere.' : 'Attenzione: potrebbe essere falsa.'}</p>`;
}
const vVoto = (finale) => (i) => `<h2>${finale ? 'Chi è l’infiltrato?' : 'Chi va in fermo?'}</h2><p class="lead">${finale ? 'È l’ultimo voto. Dopo non si torna indietro.' : 'Il tuo voto resta segreto.'}</p>${scelte('voto', M.altri(i).map((k) => [k, N(k)]))}`;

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
  colpo: ['C’eravate solo voi due. Chi ha rubato?', 'Almeno uno di voi due sta per mentire. Che cosa è successo?', 'Perché la banda dovrebbe fidarsi di te e non di chi era con te?'],
  base: ['Il colpo è andato liscio e voi non c’eravate. Chi dei due ha qualcosa da nascondere?', 'Se l’infiltrato fosse uno di voi due, perché dovrebbe essere l’altro?', 'Chi, tra voi due, ha parlato troppo o troppo poco?']
};
function vSquadra() {
  const r = M.ora(G);
  return `${titoloRound('Il colpo')}<div class="stack"><h1>Comanda ${N(r.capo)}</h1>
    ${r.fermo != null ? `<p class="lead">${N(r.fermo)} è in fermo e salta questo colpo.</p>` : ''}
    <p class="lead">${N(r.capo)}, scegli ad alta voce chi viene con te. Gli altri possono provare a convincerti.</p>${persone('compagno', M.candidati(G))}</div>
    ${barra(bottone('squadra', 'Si parte', 'red', bozza.compagno == null ? 'disabled' : ''))}`;
}
function vEsitoColpo() {
  const r = M.ora(G);
  return `${titoloRound('Il colpo')}<div class="pass"><span class="stamp ${r.manca ? '' : 'green'}">${coppia([r.capo, r.compagno])}</span><h1>${manca(r.manca)}</h1>
    <p class="lead">${r.manca ? `Ha rubato ${N(r.capo)}, ${N(r.compagno)} o tutti e due? E chi ruba è un ladro avido, o l’infiltrato?` : 'Tutto in ordine. Forse troppo.'}</p></div>${barra(bottone('soffiate', 'Leggete le soffiate'))}`;
}
function vDuello() {
  const r = M.ora(G), p = G.passo, [a, b] = r.duello;
  const dom = DOMANDE[r.manca ? 'colpo' : 'base'][r.domanda];
  if (p === 0) return `${titoloRound('Faccia a faccia')}<div class="stack"><div class="contro"><div>${N(a)}</div><span>contro</span><div>${N(b)}</div></div>
      <div class="sheet"><p class="soffiata">${dom}</p></div><p class="lead">Quarantacinque secondi a testa. ${coppia(M.giudici(r))} ascoltano e poi scelgono.${r.manca ? ' Se scoprite chi ha rubato, potete mandarlo in fermo: perde tutto, e forse era l’infiltrato.' : ''}</p></div>${barra(bottone('duelloAvanti', `Comincia ${N(a)}`))}`;
  if (p < 3) return `${titoloRound('Faccia a faccia')}<div class="stack"><h1>Parla ${N(r.duello[p - 1])}</h1><p class="lead">${dom}</p>${tempo(TEMPI.duello)}</div>${barra(bottone('duelloAvanti', p === 1 ? `Tocca a ${N(b)}` : 'Al giudizio'))}`;
  const g = M.giudici(r);
  return `${titoloRound('Faccia a faccia')}<div class="stack"><h1>A chi credete?</h1><p class="lead">Ditelo ad alta voce, uno alla volta. Se siete d’accordo, l’altro parte con un voto contro.</p>
    ${g.map((j) => `<div class="stack tight"><span class="kicker">${N(j)} crede a</span>${scelte('crede' + j, r.duello.map((i) => [i, N(i)]))}</div>`).join('')}</div>
    ${barra(bottone('giudizio', 'Al dibattito', 'red', g.every((j) => bozza['crede' + j] != null) ? '' : 'disabled'))}`;
}
function vDibattito() {
  const r = M.ora(G);
  return `${titoloRound('Dibattito')}<div class="stack"><h1>Tutti contro tutti</h1><p class="lead">${r.ombra != null ? `${N(r.ombra)} parte con un voto contro.` : 'I giudici non sono d’accordo: nessun voto in più.'} Accusate, difendetevi, cercate alleati.</p>${tempo(TEMPI.dibattito, true)}</div>
    ${barra(bottone('alVoto', 'Si vota'))}`;
}
function vPagina(r) {
  const p = r.pagina, n = N(r.fermato);
  return p.tipo === 'colpo' ? `Nel colpo del round ${p.round + 1}, ${n} <b>${p.sporche ? 'ha rubato' : 'non ha rubato'}</b>.` : `Nel round ${p.round + 1}, ${n} ha chiesto una soffiata su <b>${N(p.nome)}</b>.`;
}
function vEsitoVoto() {
  const r = M.ora(G), c = M.conteggio(r), f = r.fermato;
  return `${titoloRound('Il verdetto')}<div class="stack"><h1>${f == null ? 'Parità: nessuno in fermo' : `${N(f)} va in fermo`}</h1>
    <div class="voci">${M.TUTTI.slice().sort((x, y) => c[y] - c[x]).map((i) => `<div><b>${N(i)}</b><i>${c[i]} ${c[i] === 1 ? 'voto' : 'voti'}</i></div>`).join('')}</div>
    ${r.ombra != null ? `<p class="small">Compreso il voto contro ${N(r.ombra)} dal faccia a faccia.</p>` : ''}
    ${f != null ? `<div class="sheet stack tight"><span class="kicker red">Una pagina del fascicolo</span><p class="soffiata">${vPagina(r)}</p></div><p class="small">Se aveva mazzette, le ha perse.${G.turno < M.ROUND ? ' Salta il prossimo colpo, ma continua a parlare e a votare.' : ''}</p>` : ''}</div>
    ${barra(bottone('dopoVoto', G.turno < M.ROUND ? `Round ${G.turno + 1}` : 'Alle arringhe finali'))}`;
}
function vArringhe() {
  const i = G.passo;
  return `${testata('Arringa finale')}<div class="stack"><h1>Parla ${N(i)}</h1><p class="lead">Un minuto per convincere gli altri tre. Nessuno interrompe.</p>${tempo(TEMPI.arringa)}</div>
    ${barra(bottone('arringa', i < 3 ? `Tocca a ${N(i + 1)}` : 'All’ultimo voto'))}`;
}
function vEsito() {
  const e = G.esito, I = G.infiltrato, v = e.vincitori;
  const righe = G.round.map((r, k) => {
    const fatti = [r.capo, r.compagno].map((i) => `${N(i)} ${r.mosse[i] === 'onesto' ? 'ha lasciato tutto' : i === I ? 'ha sabotato' : 'ha rubato'}`).join(', ');
    return `<div class="sheet stack tight"><span class="kicker red">Round ${k + 1}</span><p>${fatti}.</p>
      ${r.falsata != null ? `<p>Soffiata falsa a ${N(r.falsata)}: «${testoSoffiata(r.soffiate[r.falsata])}»</p>` : ''}
      <p class="small">Sospetti: ${M.altri(I).map((i) => `${N(i)} → ${r.sospetti[i] == null ? 'non sa' : N(r.sospetti[i])}`).join(' · ')}</p>
      <p class="small">Voti: ${M.TUTTI.map((i) => `${N(i)} → ${N(r.voti[i])}`).join(' · ')}</p></div>`;
  }).join('');
  return `${testata('Caso chiuso')}<div class="stack"><span class="kicker">L’infiltrato era</span><h1>${N(I)}</h1><div><span class="stamp ${e.preso ? 'green' : ''}">${e.preso ? 'INCASTRATO' : 'FUGA RIUSCITA'}</span></div>
    <p class="lead">${e.preso ? `Tre voti su tre. ${v.length === 1 ? `Vince <b>${N(v[0])}</b>, con più mazzette di tutti.` : `Vincono insieme <b>${v.map(N).join(', ')}</b>, a pari mazzette.`}` : `Contro l’infiltrato ${e.contro === 0 ? 'nessun voto' : e.contro === 1 ? 'un voto solo' : 'due voti'}: ne servivano tre. Vince <b>${N(I)}</b>.`}</p>
    <div class="voci">${M.TUTTI.map((i) => `<div><b>${N(i)}</b><i>${i === I ? 'infiltrato' : `${G.mazzette[i]} ${G.mazzette[i] === 1 ? 'mazzetta' : 'mazzette'}`}</i></div>`).join('')}</div>
    <p class="small">Ultimo voto: ${M.TUTTI.map((i) => `${N(i)} → ${N(G.votiFinali[i])}`).join(' · ')}</p>
    <h2>Che cosa è successo davvero</h2>${righe}</div>${barra(bottone('rivincita', 'Rivincita'))}`;
}

function vPartita() {
  const si = () => true;
  switch (G.fase) {
    case 'ruoli': return passaggio(testata('I fascicoli'), vRuolo, si);
    case 'squadra': return vSquadra();
    case 'colpo': return passaggio(titoloRound('Mosse segrete'), vMossa, (i) => bozza.pedina != null && bozza.terza != null && (!M.inColpo(M.ora(G), i) || bozza.mossa));
    case 'esitoColpo': return vEsitoColpo();
    case 'soffiata': return passaggio(titoloRound('Le soffiate'), vSoffiata, si);
    case 'duello': return vDuello();
    case 'dibattito': return vDibattito();
    case 'voto': return passaggio(titoloRound('Voto segreto'), vVoto(false), () => bozza.voto != null, 'Vota e nascondi');
    case 'esitoVoto': return vEsitoVoto();
    case 'arringhe': return vArringhe();
    case 'votoFinale': return passaggio(testata('L’ultimo voto'), vVoto(true), () => bozza.voto != null, 'Vota e nascondi');
    default: return vEsito();
  }
}
function render(alto = true) {
  $app.innerHTML = vista === 'nomi' ? vNomi() : vista === 'partita' && G ? vPartita() : vHome();
  if (alto) { window.scrollTo(0, 0); chiudi(); }
}
/* Il registro è pubblico: contiene solo ciò che tutto il tavolo ha già visto. */
function registro() {
  const righe = G.round.map((r, k) => {
    const x = [];
    if (r.compagno != null) x.push(`Al colpo: ${coppia([r.capo, r.compagno])}`);
    if (Object.keys(r.soffiate).length) x.push(manca(r.manca));
    if (Object.keys(r.crede).length) x.push(M.giudici(r).map((j) => `${N(j)} ha creduto a ${N(r.crede[j])}`).join(', '));
    if (Object.keys(r.voti).length === 4) { const c = M.conteggio(r); x.push(`Voti: ${M.TUTTI.map((i) => `${N(i)} ${c[i]}`).join(', ')}`); if (r.fermato != null) x.push(vPagina(r)); }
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
  regole() { apri(REGOLE + bottone('chiudi', 'Ho capito', '')); return false; },
  registro() { registro(); return false; },
  chiudi() { chiudi(); return false; },
  nuova() {
    if (G && G.fase !== 'esito') { apri(`<h2>C’è già una partita in corso</h2><p>Se ne cominciate un’altra, quella si perde.</p>${bottone('nomi', 'Nuova partita')}${bottone('chiudi', 'Annulla', 'ghost')}`); return false; }
    vista = 'nomi';
  },
  nomi() { vista = 'nomi'; },
  rivincita() { nomi = G.nomi.slice(); vista = 'nomi'; },
  inizia() {
    const n = nomi.map((x, i) => x.trim() || `Giocatore ${i + 1}`);
    if (new Set(n.map((x) => x.toLowerCase())).size < 4) { errore = 'Due nomi sono uguali: cambiatene uno.'; return; }
    errore = ''; scrivi(KEY_NOMI, nomi); 
    const passati = leggi(KEY_INF, []);
    G = M.nuova(n, casuale, passati); scrivi(KEY_INF, [n[G.infiltrato], ...passati].slice(0, 2)); vista = 'partita';
  },
  bozza(d) { bozza[d.campo] = d.v; render(false); document.querySelector(`[data-campo="${d.campo}"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); return false; },
  scopri() { bozza = {}; scoperto = true; },
  fatto() {
    const i = G.passo;
    if (G.fase === 'ruoli') { if (++G.passo === 4) M.nuovoRound(G); }
    else if (G.fase === 'colpo') M.mossa(G, i, { mossa: bozza.mossa, pedina: +bozza.pedina, ...terza(i) });
    else if (G.fase === 'soffiata') { if (++G.passo === 4) fase('duello'); }
    else if (G.fase === 'voto') M.vota(G, i, +bozza.voto);
    else M.votaFinale(G, i, +bozza.voto);
    copri();
  },
  squadra() { M.scegli(G, +bozza.compagno); copri(); },
  soffiate() { fase('soffiata'); },
  via() { conto(+document.getElementById('tempo').dataset.sec); },
  piu() { G.t.fine = Math.max(G.t.fine, Date.now()) + 60000; },
  duelloAvanti() { G.passo++; G.t = null; bozza = {}; },
  giudizio() { for (const j of M.giudici(M.ora(G))) M.credi(G, j, +bozza['crede' + j]); M.chiudiDuello(G); bozza = {}; },
  alVoto() { fase('voto'); },
  dopoVoto() { M.dopoVoto(G); bozza = {}; },
  arringa() { G.t = null; if (++G.passo === 4) fase('votoFinale'); }
};
const terza = (i) => { const v = bozza.terza === '' ? null : +bozza.terza; return i === G.infiltrato ? { falsa: v } : { sospetto: v }; };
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
