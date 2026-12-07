/* SolveIt — prototipo. Nessuna dipendenza, nessun build: apri index.html da un server statico. */
'use strict';

// ---------- costanti ----------
const MODES = {
  1: { nome: 'Il colpevole è tra noi', breve: 'Ognuno è un sospettato. Uno di voi è l’assassino e lo sa.', min: 1, durata: 60,
       come: ['Con 3 o più giocatori ognuno riceve in segreto un personaggio, con alibi, segreto e obiettivo. L’assassino è sempre uno di voi.', 'Con 1 o 2 giocatori siete solo investigatori: i sei sospettati li muove il gioco.', 'Tre round di prove, tre prove per round. Discutete, mentite se serve, poi accusate.'] },
  2: { nome: 'La squadra investigativa', breve: 'Ognuno ha una specialità: medico legale, scientifica, archivio, informatori. Il tempo non basta per tutto.', min: 1, durata: 60,
       come: ['Ognuno ha una o più specialità: detective, medico legale, scientifica, archivista, profiler, informatore.', 'Ogni indizio costa da 1 a 3 ore. Ne avete 14: non potete aprirli tutti.', 'Scegliete bene cosa indagare, poi accusate colpevole, movente e metodo.'] },
  3: { nome: 'Rashomon', breve: 'Sei testimoni, sei versioni. Qualcuno mente.', min: 1, durata: 55,
       come: ['Ognuno presta la voce a uno o più testimoni e legge la sua versione degli orari.', 'Le prove arrivano una alla volta. Avete 4 domande gratuite, le altre costano punti.', 'Trovate il colpevole e, per un bonus, chi ha mentito.'] },
  4: { nome: 'Il traditore', breve: 'Come la squadra, ma uno di voi lavora per l’assassino.', min: 4, durata: 60,
       come: ['Si gioca in 4–6. Ognuno ha le sue specialità; uno riceve in segreto la verità e il compito di depistare.', 'Il traditore deve far accusare un innocente preciso, con tre argomenti pronti.', 'Alla fine accusate il colpevole e provate a smascherare il traditore.'] },
  5: { nome: 'L’assassino colpisce ancora', breve: 'Il tempo passa, e mentre indagate l’assassino colpisce di nuovo.', min: 1, durata: 50,
       come: ['Il caso si apre un atto alla volta, circa 12 minuti l’uno. Ogni atto ha tre indizi, uno per specialità.', 'Prima del terzo atto l’assassino colpisce di nuovo.', 'Potete accusare in qualsiasi momento: prima lo fate, più punti prendete, se avete ragione.'] },
  6: { nome: 'Il caso irrisolto', breve: 'Un fascicolo d’epoca, documenti sigillati, cifrari ed enigmi da risolvere.', min: 1, durata: 60,
       come: ['Leggete i documenti d’archivio. Tre sono sigillati.', 'Ogni enigma risolto (cifrari, date, calligrafie, mappe) apre un documento.', 'Quando avete letto abbastanza, riaprite il caso: chi fu, perché e come.'] },
  7: { nome: 'Il processo', breve: 'Accusa contro difesa. L’imputato è davvero colpevole?', min: 1, durata: 65,
       come: ['Il tavolo si divide in accusa e difesa. Ognuno ha le sue prove.', 'Quattro testimoni, due domande ciascuno: decidete quali fare.', 'Il verdetto: colpevole o innocente? E se innocente, chi è stato?'] }
};
const ROLES = {
  2: ['detective', 'medico', 'scientifica', 'archivista', 'profiler', 'informatore'],
  4: ['detective', 'medico', 'scientifica', 'archivista', 'profiler', 'informatore'],
  5: ['detective', 'medico', 'scientifica', 'testimone', 'cronista', 'custode'],
  6: ['crittografo', 'storico', 'archivista', 'grafologo', 'cartografo', 'cronista']
};
const ROLE_LABEL = { detective: 'Detective', medico: 'Medico legale', scientifica: 'Scientifica', archivista: 'Archivista', profiler: 'Profiler', informatore: 'Informatore',
  testimone: 'Testimone', cronista: 'Cronista', custode: 'Custode', crittografo: 'Crittografo', storico: 'Storico', grafologo: 'Grafologo', cartografo: 'Cartografo' };
const ROMAN = ['I', 'II', 'III', 'IV'];
const BUDGET = 14, FREE_QUESTIONS = 4;
const KEY_GAME = 'solveit.partita', KEY_DONE = 'solveit.risolti', KEY_NAMES = 'solveit.nomi';

// ---------- utilità ----------
const $app = document.getElementById('app');
const $modal = document.getElementById('modal');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* memoria piena o disattivata */ } };
const code = (id) => id.replace(/^M/, '');
const diff = (n) => '■'.repeat(n) + '□'.repeat(5 - n);
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function seeded(seedStr) { let h = 2166136261; for (const c of seedStr) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
function shuffle(arr, rnd = Math.random) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const ICON = {
  back: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 5l-7 7 7 7"/></svg>',
  clock: '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 3h4"/></svg>',
  lock: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  ok: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>',
  ko: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  dice: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/></svg>'
};

// ---------- stato ----------
const S = { stories: [], long: [], byId: {}, filter: 'all', game: load(KEY_GAME, null), done: load(KEY_DONE, {}), tab: null, setup: { n: 4, names: load(KEY_NAMES, []) } };
const save = () => store(KEY_GAME, S.game);
const story = () => S.game && S.byId[S.game.id];

// ---------- avvio ----------
Promise.all([fetch('data/storie.json').then((r) => r.json()), fetch('data/indagini.json').then((r) => r.json()).catch(() => [])]).then(([list, long]) => {
  S.stories = list; S.long = long;
  for (const s of list) S.byId[s.id] = s;
  for (const s of long) { igPrepare(s); S.byId[s.id] = s; }
  if (S.game && !S.byId[S.game.id]) S.game = null;
  render();
}).catch(() => { $app.innerHTML = '<p class="loading">Non riesco ad aprire l’archivio delle storie. Se hai aperto il file direttamente, avvialo da un server (vedi README).</p>'; });
window.addEventListener('hashchange', () => { S.tab = null; render(); window.scrollTo(0, 0); });
setInterval(tick, 1000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

// ---------- router ----------
function render() {
  closeModal();
  const h = location.hash.replace(/^#\/?/, '').split('/');
  let html = '';
  let wide = false;
  if (h[0] === 'modalita' && MODES[h[1]]) html = viewMode(+h[1]);
  else if (h[0] === 'caso' && S.byId[h[1]]) html = viewCase(S.byId[h[1]]);
  else if (h[0] === 'partita' && S.game) { html = viewGame(); wide = true; }
  else html = viewHome();
  $app.classList.toggle('wide', wide);
  $app.innerHTML = html;
  tick();
}

function topBar(backHash, middle = '', right = '') {
  return `<div class="top">${backHash ? `<a class="iconbtn" href="${backHash}" aria-label="Indietro">${ICON.back}</a>` : ''}<span class="kicker" style="flex:1">${middle}</span>${right}</div>`;
}
function bar(inner, wide) { return `<div class="bar${wide ? ' wide' : ''}"><div class="in">${inner}</div></div>`; }

// ---------- home ----------
function viewHome() {
  const g = S.game, s = story();
  const resume = g && s && g.phase !== 'esito' ? `
    <a class="folder" href="#/partita">
      <span class="tab">IN CORSO</span>
      <span class="inner">
        <span class="kicker">Fasc. ${code(s.id)} · ${esc(s.luogo)}, ${esc(s.epoca)}</span>
        <span style="font-family:var(--type);font-size:22px">${esc(s.titolo)}</span>
        <span class="small" style="color:var(--ink2)">${esc(MODES[s.modalita].nome)} · ${progressLabel(g, s)}</span>
      </span>
    </a>` : '';
  const solved = Object.keys(S.done).length;
  const modes = Object.entries(MODES).map(([n, m]) => {
    const tot = S.stories.filter((x) => x.modalita === +n).length;
    const lg = S.long.filter((x) => x.modalita === +n).length;
    const ok = [...S.stories, ...S.long].filter((x) => x.modalita === +n && S.done[x.id] != null).length;
    return `<a class="mode" href="#/modalita/${n}">
      <span class="n">MODALITÀ ${n}</span>
      <span class="t">${esc(m.nome)}</span>
      <span class="d">${esc(m.breve)}</span>
      <span class="meta">${m.min > 1 ? m.min + '–6' : '1–6'} GIOCATORI · ${lg ? `${lg} INDAGINI · ` : ''}${tot} CASI BREVI${ok ? ` · ${ok} RISOLTI` : ''}</span>
    </a>`;
  }).join('');
  const longs = S.long.map((x) => caseCard(x, true)).join('');
  return `
  <div class="row" style="justify-content:space-between;margin-bottom:14px"><span class="kicker">Archivio casi · vol. II</span><span class="stamp">RISERVATO</span></div>
  <h1>SolveIt</h1>
  <p class="lead mt" style="margin-top:10px">Sette modi di indagare. ${S.long.length} indagini complete, da un'ora e mezza, con luoghi da perquisire e persone da mettere alle strette. E ${S.stories.length} casi brevi per una sera veloce.</p>
  ${resume}

  <div class="row mt2" style="margin-bottom:10px"><span class="kicker">Sette modi di indagare</span><span class="spacer"></span>${solved ? `<span class="small">${solved} casi chiusi</span>` : ''}</div>
  <div class="modes">${modes}</div>
  ${longs ? `<div class="row mt2" style="margin-bottom:10px"><span class="kicker">Le indagini complete</span></div><div class="stack tight">${longs}</div>` : ''}
  ${bar(`<button class="btn" data-act="random">${ICON.dice} Caso a sorpresa</button>`)}`;
}
function caseCard(s, showMode) {
  return `<a class="card" href="#/caso/${s.id}">
      <span class="code">${code(s.id)}</span>
      <span class="body"><span class="t">${esc(s.titolo)}</span><span class="m">${showMode ? esc(MODES[s.modalita].nome) + ' · ' : ''}${esc(s.luogo)} · ${esc(s.epoca)}</span></span>
      ${S.done[s.id] != null ? `<span class="stamp green r">CHIUSO · ${S.done[s.id]}</span>` : `<span class="diff" aria-label="difficoltà ${s.difficolta} su 5">${diff(s.difficolta)}</span>`}
    </a>`;
}
function progressLabel(g, s) {
  const m = s.modalita;
  if (g.long && g.phase === 'gioco') return igProgress(g, s);
  if (g.phase === 'ruoli' || g.phase === 'prologo') return 'ruoli distribuiti';
  if (g.phase === 'accusa') return 'all’accusa';
  if (m === 1) return `round ${g.round} di 3`;
  if (m === 2 || m === 4) return `${BUDGET - spent(g, s)} ore rimaste`;
  if (m === 3) return `${g.prove} prove su 4`;
  if (m === 5) return `atto ${ROMAN[g.atto - 1]}`;
  if (m === 6) return `${Object.keys(g.solved).length} enigmi su ${s.enigmi.length}`;
  return 'in aula';
}

// ---------- elenco casi di una modalità ----------
function viewMode(n) {
  const m = MODES[n];
  const list = S.stories.filter((x) => x.modalita === n).sort((a, b) => a.difficolta - b.difficolta || a.id.localeCompare(b.id));
  const longs = S.long.filter((x) => x.modalita === n);
  return `${topBar('#/', `Modalità ${n} di 7`)}
  <h1>${esc(m.nome)}</h1>
  <p class="lead" style="margin-top:10px">${esc(m.breve)}</p>
  <div class="dashed stack tight mt"><span class="kicker">Come si gioca</span>${m.come.map((c) => `<p style="font-size:14.5px">— ${esc(c)}</p>`).join('')}</div>
  ${longs.length ? `<div class="row mt2" style="margin-bottom:10px"><span class="kicker">Indagini complete · circa 90 minuti</span></div>
  <div class="stack tight">${longs.map((s) => caseCard(s)).join('')}</div>` : ''}
  <div class="row mt2" style="margin-bottom:10px"><span class="kicker">Casi brevi · ${list.length} fascicoli</span></div>
  <div class="stack tight">${list.map((s) => caseCard(s)).join('')}</div>`;
}

// ---------- scheda del caso + preparazione ----------
function viewCase(s) {
  const m = MODES[s.modalita];
  const st = S.setup;
  st.n = Math.max(st.n, m.min);
  const counts = [1, 2, 3, 4, 5, 6].map((k) => `<button aria-pressed="${k === st.n}" data-act="count" data-n="${k}" ${k < m.min ? 'disabled style="opacity:.3"' : ''}>${k}</button>`).join('');
  const names = Array.from({ length: st.n }, (_, i) => `<input class="field" data-name="${i}" maxlength="18" placeholder="Giocatore ${i + 1}" value="${esc(st.names[i] || '')}" aria-label="Nome del giocatore ${i + 1}">`).join('');
  const replacing = S.game && S.game.phase !== 'esito' && S.game.id !== s.id;
  return `${topBar(`#/modalita/${s.modalita}`, `Fasc. ${code(s.id)} · ${esc(m.nome)}`)}
  <div class="sheet stack">
    ${S.done[s.id] != null ? `<span class="stamp green r" style="position:absolute;top:14px;right:14px">CHIUSO · ${S.done[s.id]}</span>` : ''}
    <span class="kicker muted">${esc(s.luogo)} · ${esc(s.epoca)}</span>
    <h1 style="font-size:clamp(28px,6vw,38px)">${esc(s.titolo)}</h1>
    <span class="diff" aria-label="difficoltà ${s.difficolta} su 5">Difficoltà ${diff(s.difficolta)}</span>
    <p class="lead">Vittima: <b>${esc(s.vittima.nome)}</b>, ${esc(s.vittima.chi.charAt(0).toLowerCase() + s.vittima.chi.slice(1))}.</p>
    ${isLong(s) ? `<p class="small">Indagine completa · ${s.luoghi.length} luoghi · ${s.persone.length} persone · circa ${s.durata} minuti di gioco</p>` : '<p class="small">Caso breve · circa un\u2019ora</p>'}
  </div>
  ${isLong(s) ? `<div class="dashed stack tight mt"><span class="kicker">Come si gioca un'indagine</span>
    <p style="font-size:14.5px">— Avete una giornata d'indagine, dalle ${s.orologio.inizio} alle ${s.orologio.fine}. Esaminare un dettaglio costa mezz'ora, una domanda un quarto d'ora: il tempo non basta per tutto.</p>
    <p style="font-size:14.5px">— Entrate nei luoghi, interrogate le persone. Quando trovate una prova, nuove domande si aprono: mettete i testimoni davanti alle loro bugie.</p>
    <p style="font-size:14.5px">— Alla fine rispondete a ${s.deduzioni.length} domande: chi, come, perché, e i dettagli che lo dimostrano.</p></div>` : ''}
  <div class="stack mt2">
    <span class="kicker">Quanti siete al tavolo?</span>
    <div class="counts" role="group" aria-label="Numero di giocatori">${counts}</div>
    ${m.min > 1 ? `<p class="small">Questa modalità si gioca in almeno ${m.min}.</p>` : ''}
    ${s.modalita === 1 ? `<p class="small">${st.n >= 3 ? 'Ognuno riceverà in segreto un personaggio: l’assassino è uno di voi.' : 'In 1 o 2 sarete solo investigatori: i sospettati li muove il gioco.'}</p>` : ''}
    <div class="stack tight">${names}</div>
    ${replacing ? `<p class="small" style="color:var(--red)">C’è già una partita in corso (${esc(story().titolo)}): iniziando questa, quella si chiude.</p>` : ''}
  </div>
  ${bar(`<button class="btn red" data-act="start" data-id="${s.id}">Distribuisci i ruoli</button>`)}`;
}

function startGame(id) {
  const s = S.byId[id], m = s.modalita;
  const n = Math.max(S.setup.n, MODES[m].min);
  const names = Array.from({ length: n }, (_, i) => (S.setup.names[i] || '').trim() || `Giocatore ${i + 1}`);
  store(KEY_NAMES, S.setup.names);
  const players = names.map((name) => ({ name, ruoli: [], pg: null }));
  const g = { id, mode: m, players, phase: 'ruoli', pass: 0, show: false, start: null, hints: 0, penalty: 0, notes: '',
    long: false, round: 1, open: [], prove: 1, asked: [], atto: 1, revealed: [], solved: {}, wrong: {}, gaveUp: {}, wq: [], traitor: null,
    acc: { colpevole: null, movente: null, metodo: null, verdetto: null, bugiardi: [], traditore: null }, result: null };
  const order = shuffle(players.map((_, i) => i));
  if (ROLES[m]) ROLES[m].forEach((r, i) => players[order[i % n]].ruoli.push(r));
  if (m === 3) s.personaggi.forEach((p, i) => players[order[i % n]].ruoli.push(p.id));
  if (m === 7) players.forEach((p, i) => p.ruoli.push(n === 1 ? 'entrambe' : (order.indexOf(i) % 2 === 0 ? 'accusa' : 'difesa')));
  if (m === 1 && n >= 3) {
    const culprit = s.soluzione.colpevole;
    const others = shuffle(s.personaggi.map((p) => p.id).filter((x) => x !== culprit)).slice(0, n - 1);
    shuffle([culprit, ...others]).forEach((pid, i) => { players[i].pg = pid; });
  }
  if (m === 4) g.traitor = Math.floor(Math.random() * n);
  if (isLong(s)) igInit(g, s);
  S.game = g; S.tab = null; save(); go('#/partita');
}

// ---------- partita ----------
function viewGame() {
  const g = S.game, s = story(), m = s.modalita;
  if (g.phase === 'ruoli') return viewRoles(g, s);
  if (g.phase === 'prologo') return viewPrologue(g, s);
  if (g.phase === 'accusa') return g.long ? igViewAccuse(g, s) : viewAccuse(g, s);
  if (g.phase === 'esito') return g.long ? igViewResult(g, s) : viewResult(g, s);
  if (g.long) return igViewGame(g, s);
  const tabs = {
    1: [['prove', 'Prove'], ['pers', 'Personaggi'], ['note', 'Taccuino']],
    2: [['indizi', 'Indizi'], ['pers', 'Sospettati'], ['note', 'Taccuino']],
    3: [['test', 'Testimonianze'], ['prove', 'Prove'], ['dom', 'Domande'], ['note', 'Taccuino']],
    4: [['indizi', 'Indizi'], ['pers', 'Sospettati'], ['note', 'Taccuino']],
    5: [['atti', 'Atti'], ['pers', 'Personaggi'], ['note', 'Taccuino']],
    6: [['docs', 'Documenti'], ['enigmi', 'Enigmi'], ['pers', 'Persone'], ['note', 'Taccuino']],
    7: [['aula', 'Aula'], ['prove', 'Prove'], ['test', 'Testimoni'], ['note', 'Taccuino']]
  }[m];
  const tab = S.tab && tabs.some((t) => t[0] === S.tab) ? S.tab : tabs[0][0];
  let body = '';
  if (tab === 'note') body = tabNotes(g);
  else if (tab === 'pers') body = tabPeople(g, s);
  else body = ({ 1: tabM1, 2: tabClues, 3: tabM3, 4: tabClues, 5: tabM5, 6: tabM6, 7: tabM7 })[m](g, s, tab);
  return `${topBar('#/', `Fasc. ${code(s.id)} · ${esc(MODES[m].nome)}`, `<span class="clock js-clock">${ICON.clock}<span>--:--</span></span>`)}
  <h2 style="font-size:clamp(24px,5vw,32px)">${esc(s.titolo)}</h2>
  <p class="small" style="margin-top:4px">${esc(s.luogo)} · ${esc(s.epoca)} · <a href="#" data-act="prologue">rileggi il prologo</a></p>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-act="tab" data-tab="${k}">${l}</button>`).join('')}</div>
  ${body}
  ${bar(`<button class="btn ghost" data-act="hint">Aiuto (${s.aiuti.length - g.hints})</button><button class="btn red" data-act="toAccuse">${m === 7 ? 'Verdetto' : 'Accusa'}</button>`, true)}`;
}

function playerOf(g, key) { return g.players.filter((p) => p.ruoli.includes(key)).map((p) => p.name).join(', '); }

// --- ruoli (pubblici o a passaggio di telefono) ---
function viewRoles(g, s) {
  const m = s.modalita;
  const secret = (m === 1 && g.players.some((p) => p.pg)) || m === 4;
  if (secret) {
    if (g.pass >= g.players.length) { g.phase = 'prologo'; save(); return viewPrologue(g, s); }
    const p = g.players[g.pass];
    if (!g.show) return `${topBar('#/', `Ruoli segreti · ${g.pass + 1} di ${g.players.length}`)}
      <div class="pass">
        <span class="stamp">SOLO PER ${esc(p.name.toUpperCase())}</span>
        <h1>Passa il telefono<br>a ${esc(p.name)}</h1>
        <p class="lead">Gli altri non guardano.</p>
        <button class="btn red" data-act="reveal">Sono ${esc(p.name)}, mostra</button>
      </div>`;
    return `${topBar('#/', `Ruoli segreti · ${g.pass + 1} di ${g.players.length}`)}
      <div class="pass">${isLong(s) ? igSecretCard(g, s, p, g.pass) : secretCard(g, s, p, g.pass)}
        <p class="small">Memorizza, poi nascondi e passa il telefono.</p>
        <button class="btn" data-act="nextPass">Nascondi e passa</button>
      </div>`;
  }
  const rows = g.players.map((p) => {
    let what = '';
    if (ROLES[m]) what = p.ruoli.map((r) => ROLE_LABEL[r]).join(' · ');
    if (m === 3) what = 'Voce di ' + p.ruoli.map((id) => s.personaggi.find((x) => x.id === id).nome).join(', ');
    if (m === 7) what = p.ruoli[0] === 'entrambe' ? 'Accusa e difesa' : (p.ruoli[0] === 'accusa' ? 'Pubblica accusa' : 'Difesa');
    if (m === 1) what = 'Investigatore';
    return `<div class="card"><span class="body"><span class="t">${esc(p.name)}</span><span class="m">${esc(what)}</span></span></div>`;
  }).join('');
  const note = { 1: 'Siete investigatori esterni: i sei sospettati li muove il gioco.', 2: 'Ogni specialista legge ad alta voce i propri indizi.', 3: 'Ognuno legge ad alta voce le testimonianze dei suoi personaggi.',
    5: 'Ogni specialista legge ad alta voce i propri indizi, atto per atto.', 6: 'Ogni specialista guida l’enigma della sua materia, ma pensate tutti insieme.',
    7: 'L’accusa espone le sue prove, la difesa le sue. Poi i testimoni.' }[m];
  return `${topBar('#/', 'Ruoli')}
  <h1>Chi fa cosa</h1>
  <p class="lead" style="margin-top:10px">${esc(note)}</p>
  <div class="stack tight mt">${rows}</div>
  ${bar(`<button class="btn red" data-act="toPrologue">Leggi il prologo</button>`)}`;
}
function secretCard(g, s, p, idx) {
  if (s.modalita === 1) {
    const c = s.personaggi.find((x) => x.id === p.pg);
    const killer = c.id === s.soluzione.colpevole;
    return `<div class="sheet stack">
      <span class="stamp r" style="position:absolute;top:14px;right:14px">${killer ? 'ASSASSINO' : 'SOSPETTATO'}</span>
      <span class="kicker muted">Il tuo personaggio</span>
      <h2>${esc(c.nome)}</h2><p class="small">${esc(c.chi)}</p>
      <div class="stack tight"><span class="kicker">Cosa dici a tutti</span><p>${esc(c.dichiarazione)}</p></div>
      <div class="stack tight"><span class="kicker">Il tuo alibi</span><p>${esc(c.alibi)}</p></div>
      <div class="stack tight"><span class="kicker red">Il tuo segreto</span><p>${esc(c.segreto)}</p></div>
      <div class="stack tight"><span class="kicker red">Il tuo obiettivo</span><p>${esc(c.obiettivo)}</p></div>
    </div>`;
  }
  const roles = p.ruoli.map((r) => ROLE_LABEL[r]).join(' · ');
  if (idx === g.traitor) {
    const name = (id) => s.personaggi.find((x) => x.id === id).nome;
    return `<div class="sheet stack">
      <span class="stamp r" style="position:absolute;top:14px;right:14px">TRADITORE</span>
      <span class="kicker muted">Il tuo ruolo</span><h2>Sei il traditore</h2>
      <p class="small">Specialità: ${esc(roles)}</p>
      <p>Lavori per l’assassino: <b>${esc(name(s.soluzione.colpevole))}</b>. Non deve essere accusato.</p>
      <div class="stack tight"><span class="kicker red">La tua missione</span><p>Porta la squadra ad accusare <b>${esc(name(s.traditore.pista_falsa))}</b>, che è innocente.</p></div>
      <div class="stack tight"><span class="kicker">I tuoi argomenti</span>${s.traditore.argomenti.map((a) => `<p style="font-size:15px">— ${esc(a)}</p>`).join('')}</div>
      <p class="small">Vinci se la squadra accusa la persona sbagliata.</p>
    </div>`;
  }
  return `<div class="sheet stack">
    <span class="stamp green r" style="position:absolute;top:14px;right:14px">LEALE</span>
    <span class="kicker muted">Il tuo ruolo</span><h2>Investigatore</h2>
    <p class="small">Specialità: ${esc(roles)}</p>
    <p>Sei leale. Ma uno di voi lavora per l’assassino e cercherà di portarvi fuori strada. Diffidate di chi insiste troppo su un nome.</p>
  </div>`;
}
function viewPrologue(g, s) {
  return `${topBar('#/', 'Prologo')}
  <div class="sheet stack">
    <span class="kicker muted">${esc(s.luogo)} · ${esc(s.epoca)}</span>
    <h1 style="font-size:clamp(28px,6vw,40px)">${esc(s.titolo)}</h1>
    ${s.prologo.split('\n\n').map((t) => `<p style="font-size:17px;line-height:1.65">${esc(t)}</p>`).join('')}
    <p class="small">Vittima: ${esc(s.vittima.nome)} — ${esc(s.vittima.chi)}</p>
  </div>
  <p class="small mt">${isLong(s) ? `Leggetelo ad alta voce. L'indagine comincia alle ${s.orologio.inizio} e finisce alle ${s.orologio.fine}: ogni azione fa avanzare l'orologio.` : `Leggetelo ad alta voce. Il tempo parte quando aprite il fascicolo: ${MODES[s.modalita].durata} minuti circa.`}</p>
  ${bar(`<button class="btn red" data-act="begin">${g.start ? 'Torna all’indagine' : 'Apri il fascicolo'}</button>`)}`;
}

// --- schede comuni ---
function tabNotes(g) {
  return `<div class="stack"><span class="kicker">Appunti del tavolo</span>
  <textarea class="field" data-notes placeholder="Orari, contraddizioni, sospetti…" aria-label="Taccuino">${esc(g.notes)}</textarea>
  <p class="small">Si salvano da soli su questo dispositivo.</p></div>`;
}
function tabPeople(g, s) {
  const second = s.secondo_delitto && g.atto >= 3 ? s.secondo_delitto.vittima : null;
  return `<div class="cols">${s.personaggi.map((p) => {
    const by = s.modalita === 1 ? g.players.find((x) => x.pg === p.id) : null;
    return `<div class="sheet stack tight">
      <div class="row"><h3 style="flex:1">${esc(p.nome)}</h3>${by ? `<span class="tag ink">${esc(by.name)}</span>` : ''}${second === p.id ? '<span class="tag red">MORTO</span>' : ''}</div>
      <p class="small">${esc(p.chi)}</p>
      ${p.dichiarazione ? `<p style="font-style:italic">«${esc(p.dichiarazione)}»</p>` : ''}
      ${p.alibi ? `<p style="font-size:14.5px"><b style="font-family:var(--mono);font-size:12px">ALIBI</b> ${esc(p.alibi)}</p>` : ''}
    </div>`;
  }).join('')}</div>`;
}

// --- modalità 1 ---
function tabM1(g, s) {
  const rounds = s.round.slice(0, g.round).map((r, i) => `
    <div class="stack tight">
      <span class="kicker ${i === g.round - 1 ? 'red' : 'muted'}">Round ${i + 1} di 3 · ${esc(r.titolo)}</span>
      ${r.prove.map((p, j) => `<div class="sheet"><span class="kicker muted">Prova ${i * 3 + j + 1}</span><p style="margin-top:6px">${esc(p)}</p></div>`).join('')}
    </div>`).reverse().join('<div class="mt"></div>');
  return `<div class="stack">
    ${g.round < 3 ? `<div class="dashed row"><span style="flex:1;font-size:14.5px">Quando avete discusso queste prove, aprite il round successivo.</span><button class="btn small" data-act="nextRound">Round ${g.round + 1}</button></div>` : `<div class="dashed"><p style="font-size:14.5px">Avete tutte le prove. Ultimo giro di domande, poi l’accusa.</p></div>`}
    ${rounds}</div>`;
}

// --- modalità 2 e 4 ---
function spent(g, s) { return g.open.reduce((t, id) => t + (s.indizi.find((x) => x.id === id)?.costo || 0), 0); }
function tabClues(g, s) {
  const used = spent(g, s), left = BUDGET - used;
  const groups = ROLES[s.modalita].map((r) => {
    const items = s.indizi.filter((x) => x.ruolo === r);
    if (!items.length) return '';
    return `<div class="stack tight">
      <div class="row"><span class="kicker" style="flex:1">${ROLE_LABEL[r]}</span><span class="small">${esc(playerOf(g, r))}</span></div>
      ${items.map((c) => g.open.includes(c.id) ? `
        <div class="sheet stack tight"><span class="kicker red">${ROLE_LABEL[r]} · ${c.costo} h · letto</span><h3>${esc(c.titolo)}</h3><p style="font-size:15px">${esc(c.testo)}</p></div>` : `
        <div class="card"><span style="color:var(--muted)">${ICON.lock}</span><span class="body"><span class="t">${esc(c.titolo)}</span><span class="m">${c.costo} ${c.costo === 1 ? 'ora' : 'ore'} di indagine</span></span>
          <button class="btn small ghost" data-act="openClue" data-id="${c.id}" ${c.costo > left ? 'disabled' : ''}>Indaga</button></div>`).join('')}
    </div>`;
  }).join('');
  return `<div class="stack">
    <div class="row" style="flex-wrap:wrap"><span class="kicker" style="flex:1">Ore di indagine · ${left} su ${BUDGET}</span>
      <div class="hours" aria-hidden="true">${Array.from({ length: BUDGET }, (_, i) => `<span class="${i < used ? 'used' : ''}"></span>`).join('')}</div></div>
    ${left === 0 ? '<p class="small" style="color:var(--red)">Le ore sono finite: ora tocca a voi ragionare.</p>' : ''}
    <div class="cols three">${groups}</div></div>`;
}

// --- modalità 3 ---
function tabM3(g, s, tab) {
  if (tab === 'test') return `<div class="cols three">${s.personaggi.map((p) => `
    <div class="sheet stack tight"><div class="row"><h3 style="flex:1">${esc(p.nome)}</h3><span class="tag">${esc(playerOf(g, p.id))}</span></div>
    <p class="small">${esc(p.chi)}</p>
    <ul class="tl">${p.testimonianza.map((t) => { const k = t.indexOf(' — '); return k > 0 ? `<li><b>${esc(t.slice(0, k))}</b> ${esc(t.slice(k + 3))}</li>` : `<li>${esc(t)}</li>`; }).join('')}</ul></div>`).join('')}</div>`;
  if (tab === 'prove') return `<div class="stack">
    ${s.prove.slice(0, g.prove).map((p, i) => `<div class="sheet"><span class="kicker red">Prova ${i + 1} di ${s.prove.length}</span><p style="margin-top:6px">${esc(p)}</p></div>`).join('')}
    ${g.prove < s.prove.length ? `<button class="btn ghost block" data-act="nextProof">Scopri la prova ${g.prove + 1}</button>` : ''}</div>`;
  const freeLeft = Math.max(0, FREE_QUESTIONS - g.asked.length);
  return `<div class="stack">
    <p class="small">${freeLeft ? `Domande gratuite rimaste: ${freeLeft}.` : 'Le domande gratuite sono finite: ogni altra costa 5 punti.'}</p>
    ${s.domande.map((q, i) => {
      const who = s.personaggi.find((p) => p.id === q.a);
      const asked = g.asked.includes(i);
      return `<div class="${asked ? 'sheet' : 'card'} stack tight" style="${asked ? '' : 'align-items:stretch'}">
        <span class="kicker muted">A ${esc(who.nome)}</span>
        <p style="font-weight:600">${esc(q.domanda)}</p>
        ${asked ? `<p style="font-style:italic">«${esc(q.risposta)}»</p>` : `<div><button class="btn small ${freeLeft ? '' : 'red'}" data-act="ask" data-i="${i}">${freeLeft ? 'Fai la domanda' : 'Fai la domanda (−5)'}</button></div>`}
      </div>`;
    }).join('')}</div>`;
}

// --- modalità 5 ---
function tabM5(g, s) {
  const acts = s.atti.slice(0, g.atto).map((a, i) => {
    const second = i === 2 ? `<div class="sheet" style="background:var(--ink);color:var(--paper)"><span class="kicker" style="color:#E8B4AC">Il secondo delitto</span><p style="margin-top:6px">${esc(s.secondo_delitto.testo)}</p></div>` : '';
    return `<div class="stack tight">
      ${second}
      <span class="kicker ${i === g.atto - 1 ? 'red' : 'muted'}">Atto ${ROMAN[i]} · ${esc(a.titolo)}</span>
      <div class="sheet"><p>${esc(a.testo)}</p></div>
      <div class="cols three">${a.indizi.map((c, j) => {
        const k = `${i}-${j}`, open = g.revealed.includes(k);
        return open ? `<div class="sheet stack tight"><span class="kicker red">${ROLE_LABEL[c.ruolo]} · ${esc(playerOf(g, c.ruolo))}</span><p style="font-size:15px">${esc(c.testo)}</p></div>`
          : `<button class="card" data-act="revealClue" data-k="${k}"><span style="color:var(--muted)">${ICON.lock}</span><span class="body"><span class="t">${ROLE_LABEL[c.ruolo]}</span><span class="m">${esc(playerOf(g, c.ruolo))} · tocca per leggere</span></span></button>`;
      }).join('')}</div>
    </div>`;
  }).reverse().join('<div class="mt2"></div>');
  const next = g.atto < s.atti.length ? `<div class="dashed row"><span style="flex:1;font-size:14.5px">${g.atto === 2 ? 'Attenzione: alla fine di questo atto l’assassino colpisce ancora.' : 'Circa 12 minuti per atto. Potete accusare anche prima.'}</span><button class="btn small" data-act="nextAct">Atto ${ROMAN[g.atto]}</button></div>`
    : '<div class="dashed"><p style="font-size:14.5px">È l’ultimo atto. Tutto quello che serve è sul tavolo.</p></div>';
  return `<div class="stack">${next}${acts}</div>`;
}

// --- modalità 6 ---
function locked(g, d) { return d.sbloccato_da && !g.solved[d.sbloccato_da]; }
function tabM6(g, s, tab) {
  if (tab === 'docs') return `<div class="stack">
    <div class="row" style="gap:6px;flex-wrap:wrap">${s.documenti.map((d, i) => `<span class="pill ${locked(g, d) ? 'closed' : 'open'}">${i + 1}</span>`).join('')}</div>
    <div class="cols">${s.documenti.map((d, i) => locked(g, d) ? `
      <div class="dashed stack tight locked"><div class="row">${ICON.lock}<span class="kicker" style="color:inherit">Doc. ${i + 1} · ${esc(d.tipo)} · sigillato</span></div>
      <p style="font-size:14.5px">Si apre risolvendo l’enigma ${s.enigmi.findIndex((e) => e.id === d.sbloccato_da) + 1}.</p></div>` : `
      <div class="sheet stack tight">${d.sbloccato_da ? '<span class="stamp green r" style="position:absolute;top:12px;right:12px">APERTO</span>' : ''}
        <span class="kicker muted">Doc. ${i + 1} · ${esc(d.tipo)}</span><h3>${esc(d.titolo)}</h3><p class="doc">${esc(d.testo)}</p></div>`).join('')}</div></div>`;
  if (tab === 'enigmi') return `<div class="stack">${s.enigmi.map((e, i) => {
    const doc = s.documenti.findIndex((d) => d.sbloccato_da === e.id);
    const done = g.solved[e.id];
    return `<div class="${done ? 'sheet' : 'dashed'} stack tight">
      <div class="row"><span class="kicker" style="flex:1">Enigma ${i + 1} · ${ROLE_LABEL[e.ruolo] || esc(e.ruolo)} · ${esc(playerOf(g, e.ruolo) || 'tutti')}</span>${done ? `<span class="stamp green">${g.gaveUp[e.id] ? 'SVELATO' : 'RISOLTO'}</span>` : ''}</div>
      <p style="font-size:15.5px">${esc(e.domanda)}</p>
      ${done ? `<p style="font-family:var(--mono)">${esc(e.soluzione)}</p><p class="small">Ha aperto il documento ${doc + 1}.</p>` : `
        <div class="row"><input class="field" data-answer="${e.id}" placeholder="La vostra risposta" aria-label="Risposta all'enigma ${i + 1}" autocomplete="off" autocapitalize="characters"><button class="btn small red" data-act="solve" data-id="${e.id}">Verifica</button></div>
        ${g.wrong[e.id] ? `<p class="small" style="color:var(--red)">Non è giusto (${g.wrong[e.id]} ${g.wrong[e.id] === 1 ? 'tentativo' : 'tentativi'}).</p>` : ''}
        <div class="row" style="flex-wrap:wrap">
          ${g.wq.includes(e.id) ? `<p class="small" style="flex:1"><b>Suggerimento:</b> ${esc(e.aiuto)}</p>` : `<button class="btn small ghost" data-act="enigmaHint" data-id="${e.id}">Suggerimento (−5)</button>`}
          ${(g.wrong[e.id] || 0) >= 2 ? `<button class="btn small ghost" data-act="giveUp" data-id="${e.id}">Mostra la soluzione (−10)</button>` : ''}
        </div>`}
    </div>`;
  }).join('')}</div>`;
  return '';
}

// --- modalità 7 ---
function tabM7(g, s, tab) {
  const imp = s.personaggi.find((p) => p.id === s.imputato);
  if (tab === 'aula') return `<div class="stack">
    <div class="sheet stack tight"><span class="stamp r" style="position:absolute;top:14px;right:14px">IMPUTATO</span>
      <span class="kicker muted">Sul banco degli imputati</span><h2>${esc(imp.nome)}</h2><p class="small">${esc(imp.chi)}</p>
      <span class="kicker red" style="margin-top:8px">Capo d’accusa</span><p>${esc(s.capo_accusa)}</p></div>
    <div class="cols"><div class="card"><span class="body"><span class="m">PUBBLICA ACCUSA</span><span class="t">${esc(playerOf(g, 'accusa') || playerOf(g, 'entrambe'))}</span></span></div>
    <div class="card"><span class="body"><span class="m">DIFESA</span><span class="t">${esc(playerOf(g, 'difesa') || playerOf(g, 'entrambe'))}</span></span></div></div>
    <span class="kicker mt">Le persone del processo</span>${tabPeople(g, s)}</div>`;
  if (tab === 'prove') return `<div class="cols">
    <div class="stack tight"><span class="kicker red">Prove dell’accusa</span>${s.prove_accusa.map((p, i) => `<div class="sheet"><span class="kicker muted">A${i + 1}</span><p style="margin-top:6px">${esc(p)}</p></div>`).join('')}</div>
    <div class="stack tight"><span class="kicker" style="color:var(--green)">Prove della difesa</span>${s.prove_difesa.map((p, i) => `<div class="sheet"><span class="kicker muted">D${i + 1}</span><p style="margin-top:6px">${esc(p)}</p></div>`).join('')}</div></div>`;
  return `<div class="stack">${s.testimoni.map((t, i) => {
    const p = s.personaggi.find((x) => x.id === t.id);
    return `<div class="sheet stack tight"><span class="kicker muted">Testimone ${i + 1} di ${s.testimoni.length}</span><h3>${esc(p.nome)}</h3><p class="small">${esc(p.chi)}</p>
      <p style="font-style:italic">«${esc(t.deposizione)}»</p>
      ${t.domande.map((q, j) => { const k = `${i}-${j}`, open = g.revealed.includes(k); return `<div class="dashed stack tight" style="padding:10px 12px"><p style="font-weight:600;font-size:15px">${esc(q.domanda)}</p>${open ? `<p style="font-style:italic;font-size:15px">«${esc(q.risposta)}»</p>` : `<div><button class="btn small ghost" data-act="revealClue" data-k="${k}">Fai la domanda</button></div>`}</div>`; }).join('')}
    </div>`;
  }).join('')}</div>`;
}

// ---------- accusa ----------
function options(s) {
  const rnd = seeded(s.id);
  return { moventi: shuffle(s.soluzione.moventi.map((t, i) => ({ t, i })), rnd), metodi: shuffle(s.soluzione.metodi.map((t, i) => ({ t, i })), rnd) };
}
function suspects(s) { return s.personaggi.filter((p) => !(s.secondo_delitto && p.id === s.secondo_delitto.vittima)); }
function optBtn(field, value, label, sub, pressed, multi) {
  return `<button class="opt" aria-pressed="${pressed}" data-act="${multi ? 'toggle' : 'pick'}" data-f="${field}" data-v="${esc(value)}"><span class="box"></span><span class="l"><span>${esc(label)}</span>${sub ? `<span class="small">${esc(sub)}</span>` : ''}</span></button>`;
}
function viewAccuse(g, s) {
  const a = g.acc, m = s.modalita, o = options(s);
  let who = '';
  if (m === 7) {
    const imp = s.personaggi.find((p) => p.id === s.imputato);
    who = `<div class="stack tight"><span class="kicker">1 · Il verdetto su ${esc(imp.nome)}</span><div class="opts grid">
      ${optBtn('verdetto', 'colpevole', 'Colpevole', 'L’imputato ha commesso il delitto', a.verdetto === 'colpevole')}
      ${optBtn('verdetto', 'innocente', 'Innocente', 'È stato qualcun altro', a.verdetto === 'innocente')}</div></div>
      ${a.verdetto === 'innocente' ? `<div class="stack tight"><span class="kicker">2 · Allora chi è stato?</span><div class="opts grid">${s.personaggi.filter((p) => p.id !== s.imputato).map((p) => optBtn('colpevole', p.id, p.nome, p.chi, a.colpevole === p.id)).join('')}</div></div>` : ''}`;
  } else {
    who = `<div class="stack tight"><span class="kicker">1 · Chi è il colpevole?</span><div class="opts grid">${suspects(s).map((p) => optBtn('colpevole', p.id, p.nome, p.chi, a.colpevole === p.id)).join('')}</div></div>`;
  }
  const n0 = m === 7 && a.verdetto === 'innocente' ? 3 : 2;
  let extra = '';
  if (m === 3) extra = `<div class="stack tight"><span class="kicker">${n0 + 2} · Bonus: chi ha mentito? (anche più di uno)</span><div class="opts grid">${s.personaggi.map((p) => optBtn('bugiardi', p.id, p.nome, '', a.bugiardi.includes(p.id), true)).join('')}</div></div>`;
  if (m === 4) extra = `<div class="stack tight"><span class="kicker">${n0 + 2} · Bonus: chi era il traditore?</span><div class="opts grid">${g.players.map((p, i) => optBtn('traditore', String(i), p.name, '', a.traditore === String(i))).join('')}</div></div>`;
  const ready = (m === 7 ? a.verdetto && (a.verdetto === 'colpevole' || a.colpevole) : a.colpevole) && a.movente != null && a.metodo != null;
  return `${topBar('#/partita', `Fasc. ${code(s.id)} · ${m === 7 ? 'Il verdetto' : 'L’accusa'}`, '<span class="clock js-clock">' + ICON.clock + '<span>--:--</span></span>')}
  <h1>${m === 7 ? 'Il verdetto' : 'L’accusa'}</h1>
  <p class="lead" style="margin-top:8px">Mettetevi d’accordo: la risposta è una sola per tutto il tavolo.</p>
  <div class="stack mt2" style="gap:28px">
    ${who}
    <div class="stack tight"><span class="kicker">${n0} · Il movente</span><div class="opts">${o.moventi.map((x) => optBtn('movente', String(x.i), x.t, '', a.movente === String(x.i))).join('')}</div></div>
    <div class="stack tight"><span class="kicker">${n0 + 1} · Il metodo</span><div class="opts">${o.metodi.map((x) => optBtn('metodo', String(x.i), x.t, '', a.metodo === String(x.i))).join('')}</div></div>
    ${extra}
  </div>
  ${bar(`<a class="btn ghost" href="#" data-act="backToGame">Indaga ancora</a><button class="btn red" data-act="confirm" ${ready ? '' : 'disabled'}>Svela la verità</button>`)}`;
}

// ---------- esito ----------
function score(g, s) {
  const a = g.acc, m = s.modalita, sol = s.soluzione;
  const rows = [];
  let pts = 0;
  const culpritName = s.personaggi.find((p) => p.id === sol.colpevole).nome;
  if (m === 7) {
    const guilty = sol.colpevole === s.imputato;
    const verdictOk = (a.verdetto === 'colpevole') === guilty;
    if (guilty) { const p = verdictOk ? 50 : 0; pts += p; rows.push(['Verdetto', verdictOk ? 'Colpevole: giusto' : `Avete detto innocente, ma era colpevole`, p]); }
    else {
      const p1 = verdictOk ? 25 : 0; pts += p1; rows.push(['Verdetto', verdictOk ? 'Innocente: giusto' : 'Avete condannato un innocente', p1]);
      const ok = verdictOk && a.colpevole === sol.colpevole; const p2 = ok ? 25 : 0; pts += p2;
      rows.push(['Vero colpevole', ok ? culpritName : `Era ${culpritName}`, p2]);
    }
  } else {
    const ok = a.colpevole === sol.colpevole; const p = ok ? 50 : 0; pts += p;
    rows.push(['Colpevole', ok ? culpritName : `Era ${culpritName}`, p]);
  }
  const mv = a.movente === '0', mt = a.metodo === '0';
  pts += mv ? 20 : 0; rows.push(['Movente', mv ? 'Giusto' : 'Sbagliato', mv ? 20 : 0]);
  pts += mt ? 20 : 0; rows.push(['Metodo', mt ? 'Giusto' : 'Sbagliato', mt ? 20 : 0]);
  const mins = (g.end - g.start) / 60000;
  if (mins <= MODES[m].durata) { pts += 10; rows.push(['Tempo', `${Math.round(mins)} minuti`, 10]); } else rows.push(['Tempo', `${Math.round(mins)} minuti, oltre il limite`, 0]);
  if (m === 3) {
    const truth = sol.bugiardi.map((b) => b.id).sort().join(), got = a.bugiardi.slice().sort().join();
    const p = got && truth === got ? 10 : 0; pts += p; rows.push(['Bugiardi', p ? 'Tutti scoperti' : 'Non del tutto', p]);
  }
  if (m === 4 && a.traditore != null) { const p = +a.traditore === g.traitor ? 10 : 0; pts += p; rows.push(['Traditore', p ? 'Smascherato' : 'Vi è sfuggito', p]); }
  if (m === 5 && a.colpevole === sol.colpevole) { const p = (s.atti.length - g.atto) * 5; if (p) { pts += p; rows.push(['Accusa anticipata', `${s.atti.length - g.atto} atti in anticipo`, p]); } }
  if (g.hints) { pts -= g.hints * 5; rows.push(['Aiuti usati', String(g.hints), -g.hints * 5]); }
  if (g.penalty) { pts -= g.penalty; rows.push(['Domande extra e soluzioni svelate', '', -g.penalty]); }
  return { pts: Math.max(0, Math.min(100, pts)), rows, culpritName };
}
function viewResult(g, s) {
  const r = g.result, m = s.modalita, sol = s.soluzione;
  const culpritOk = m === 7 ? r.rows[0][2] > 0 && (r.rows[1]?.[0] !== 'Vero colpevole' || r.rows[1][2] > 0) : g.acc.colpevole === sol.colpevole;
  let headline = culpritOk ? 'Caso chiuso.' : 'Il colpevole l’ha fatta franca.';
  let sub = '';
  if (m === 1 && g.players.some((p) => p.pg)) {
    const killer = g.players.find((p) => p.pg === sol.colpevole);
    sub = culpritOk ? `Avete smascherato ${killer.name}.` : `Ha vinto ${killer.name}, che giocava l’assassino.`;
  }
  if (m === 4) {
    const t = g.players[g.traitor];
    sub = g.acc.colpevole === s.traditore.pista_falsa ? `Ha vinto ${t.name}, il traditore: avete accusato proprio l’innocente che voleva.` : culpritOk ? `Il traditore era ${t.name}, ma non vi ha fermati.` : `Il traditore era ${t.name}.`;
  }
  const name = (id) => s.personaggi.find((p) => p.id === id)?.nome || id;
  return `${topBar('#/', `Fasc. ${code(s.id)} · Soluzione`)}
  <div class="sheet stack">
    <span class="stamp ${culpritOk ? 'green' : ''} r" style="position:absolute;top:14px;right:14px">${culpritOk ? 'RISOLTO' : 'ARCHIVIATO'}</span>
    <span class="kicker muted">${esc(s.titolo)}</span>
    <h1>${headline}</h1>
    ${sub ? `<p class="lead">${esc(sub)}</p>` : ''}
    <p style="font-size:17px">${m === 7 && sol.colpevole === s.imputato ? 'L’imputato era colpevole: ' : 'È stato '}<b>${esc(r.culpritName)}</b>.</p>
    <div class="stack tight"><span class="kicker">Perché</span><p>${esc(sol.moventi[0])}.</p></div>
    <div class="stack tight"><span class="kicker">Come</span><p>${esc(sol.metodi[0])}.</p></div>
  </div>
  <div class="cols mt2">
    <div class="stack tight"><span class="kicker">Come si arrivava alla verità</span>
      ${sol.spiegazione.map((x, i) => `<div class="row" style="align-items:flex-start"><span class="tag red">${i + 1}</span><p style="font-size:15px">${esc(x)}</p></div>`).join('')}
      ${sol.piste_false?.length ? `<span class="kicker mt">Le piste false</span>${sol.piste_false.map((x) => `<p style="font-size:15px">— ${esc(x)}</p>`).join('')}` : ''}
      ${m === 3 ? `<span class="kicker mt">Chi mentiva</span>${sol.bugiardi.map((b) => `<p style="font-size:15px"><b>${esc(name(b.id))}</b> — ${esc(b.perche)}</p>`).join('')}` : ''}
    </div>
    <div class="sheet stack tight">
      <span class="kicker">Punteggio del tavolo</span>
      <span class="score">${r.pts}<span style="font-size:26px;color:var(--muted)">/100</span></span>
      ${r.rows.map(([k, v, p]) => `<div class="check"><span class="ic ${p > 0 ? 'ok' : 'ko'}">${p > 0 ? ICON.ok : ICON.ko}</span><span style="flex:1;display:flex;flex-direction:column"><span class="small">${esc(k)}</span><span>${esc(v)}</span></span><span style="font-family:var(--mono)">${p > 0 ? '+' : ''}${p}</span></div>`).join('')}
    </div>
  </div>
  ${bar(`<a class="btn ghost" href="#/modalita/${m}">Altri casi</a><button class="btn red" data-act="random">${ICON.dice} Nuovo caso</button>`, true)}`;
}

// ---------- modale ----------
function openModal(html) { $modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; $modal.hidden = false; $modal.querySelector('button')?.focus(); }
function closeModal() { $modal.hidden = true; $modal.innerHTML = ''; }
$modal.addEventListener('click', (e) => { if (e.target === $modal) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$modal.hidden) closeModal(); });
function hintModal() {
  const g = S.game, s = story();
  const shown = s.aiuti.slice(0, g.hints).map((h, i) => `<div class="row" style="align-items:flex-start"><span class="tag red">${i + 1}</span><p>${esc(h)}</p></div>`).join('');
  openModal(`<span class="kicker">Aiuti · ${g.hints} di ${s.aiuti.length} usati</span>
    ${shown || '<p>Ogni aiuto vi orienta un po’ di più, ma costa 5 punti.</p>'}
    <div class="row">${g.hints < s.aiuti.length ? `<button class="btn red" data-act="takeHint">Rivela un aiuto (−5)</button>` : ''}<button class="btn ghost" data-act="close">Chiudi</button></div>`);
}

// ---------- timer ----------
function tick() {
  const g = S.game;
  document.querySelectorAll('.js-clock').forEach((el) => {
    if (!g || !g.start) return;
    const s = story(), lim = MODES[s.modalita].durata * 60;
    const el2 = Math.floor(((g.end || Date.now()) - g.start) / 1000);
    const left = lim - el2, a = Math.abs(left);
    el.querySelector('span').textContent = `${left < 0 ? '+' : ''}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
    el.classList.toggle('over', left < 0);
  });
}

// ---------- azioni ----------
const A = {
  random() { const lp = S.long.filter((x) => S.done[x.id] == null); const pool = lp.length ? lp : S.stories.filter((x) => S.done[x.id] == null); const list = pool.length ? pool : S.stories; go('#/caso/' + list[Math.floor(Math.random() * list.length)].id); },
  count(d) { S.setup.n = +d.n; render(); },
  start(d) {
    if (S.game && S.game.phase !== 'esito' && S.game.id !== d.id) {
      openModal(`<span class="kicker">Partita in corso</span><h2>Chiudere «${esc(story().titolo)}»?</h2><p>Se iniziate questo caso, la partita in corso si perde.</p><div class="row"><button class="btn red" data-act="forceStart" data-id="${esc(d.id)}">Inizia il nuovo caso</button><button class="btn ghost" data-act="close">Annulla</button></div>`);
      return;
    }
    startGame(d.id);
  },
  forceStart(d) { startGame(d.id); },
  reveal() { S.game.show = true; save(); render(); },
  nextPass() { S.game.show = false; S.game.pass++; save(); render(); window.scrollTo(0, 0); },
  toPrologue() { S.game.phase = 'prologo'; save(); render(); },
  prologue() { S.game.phase = 'prologo'; save(); render(); window.scrollTo(0, 0); },
  begin() { if (!S.game.start) S.game.start = Date.now(); S.game.phase = 'gioco'; save(); render(); window.scrollTo(0, 0); },
  tab(d) { S.tab = d.tab; render(); },
  hint() { hintModal(); },
  takeHint() { S.game.hints++; save(); hintModal(); },
  close() { closeModal(); },
  nextRound() { S.game.round = Math.min(3, S.game.round + 1); save(); render(); window.scrollTo(0, 0); },
  openClue(d) {
    const g = S.game, s = story(), c = s.indizi.find((x) => x.id === d.id);
    if (g.open.includes(c.id) || c.costo > BUDGET - spent(g, s)) return;
    openModal(`<span class="kicker">${ROLE_LABEL[c.ruolo]} · ${esc(playerOf(g, c.ruolo))}</span><h2>${esc(c.titolo)}</h2>
      <p>Indagare costa <b>${c.costo} ${c.costo === 1 ? 'ora' : 'ore'}</b>. Ve ne restano ${BUDGET - spent(g, s)}.</p>
      <div class="row"><button class="btn red" data-act="spend" data-id="${c.id}">Indaga</button><button class="btn ghost" data-act="close">Non ora</button></div>`);
  },
  spend(d) { S.game.open.push(d.id); save(); render(); },
  nextProof() { S.game.prove++; save(); render(); },
  ask(d) { const g = S.game; if (g.asked.length >= FREE_QUESTIONS) g.penalty += 5; g.asked.push(+d.i); save(); render(); },
  revealClue(d) { if (!S.game.revealed.includes(d.k)) S.game.revealed.push(d.k); save(); render(); },
  nextAct() { S.game.atto = Math.min(story().atti.length, S.game.atto + 1); save(); render(); window.scrollTo(0, 0); },
  solve(d) {
    const g = S.game, e = story().enigmi.find((x) => x.id === d.id);
    const val = document.querySelector(`[data-answer="${d.id}"]`)?.value || '';
    if (!norm(val)) return;
    if (norm(val) === norm(e.soluzione)) g.solved[e.id] = true; else g.wrong[e.id] = (g.wrong[e.id] || 0) + 1;
    save(); render();
    if (g.solved[e.id]) { const doc = story().documenti.find((x) => x.sbloccato_da === e.id); openModal(`<span class="stamp green">RISOLTO</span><h2>${esc(e.soluzione)}</h2><p>Si apre il documento «${esc(doc.titolo)}».</p><div class="row"><button class="btn red" data-act="tab" data-tab="docs">Leggi il documento</button><button class="btn ghost" data-act="close">Dopo</button></div>`); }
  },
  enigmaHint(d) { const g = S.game; if (!g.wq.includes(d.id)) { g.wq.push(d.id); g.penalty += 5; } save(); render(); },
  giveUp(d) { const g = S.game; g.solved[d.id] = true; g.gaveUp[d.id] = true; g.penalty += 10; save(); render(); },
  toAccuse() { S.game.phase = 'accusa'; save(); render(); window.scrollTo(0, 0); },
  backToGame() { S.game.phase = 'gioco'; save(); render(); },
  pick(d) { const a = S.game.acc; a[d.f] = d.v; if (d.f === 'verdetto' && d.v === 'colpevole') a.colpevole = story().imputato; if (d.f === 'verdetto' && d.v === 'innocente' && a.colpevole === story().imputato) a.colpevole = null; save(); const y = window.scrollY; render(); window.scrollTo(0, y); },
  toggle(d) { const l = S.game.acc[d.f]; const i = l.indexOf(d.v); if (i >= 0) l.splice(i, 1); else l.push(d.v); save(); const y = window.scrollY; render(); window.scrollTo(0, y); },
  confirm() {
    const g = S.game, s = story();
    g.end = Date.now(); g.result = score(g, s); g.phase = 'esito';
    S.done[s.id] = Math.max(S.done[s.id] || 0, g.result.pts); store(KEY_DONE, S.done);
    save(); render(); window.scrollTo(0, 0);
  }
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  e.preventDefault();
  const f = A[el.dataset.act];
  if (f) f(el.dataset);
});
document.addEventListener('input', (e) => {
  if (e.target.matches('[data-name]')) S.setup.names[+e.target.dataset.name] = e.target.value;
  if (e.target.matches('[data-notes]') && S.game) { S.game.notes = e.target.value; save(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('[data-answer]')) A.solve({ id: e.target.dataset.answer });
});
