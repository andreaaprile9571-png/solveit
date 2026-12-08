/* SolveIt — motore delle indagini lunghe: luoghi da esplorare, persone da interrogare,
   prove che sbloccano nuove domande, orologio di gioco, deduzioni finali. */
'use strict';

const IG_COST = { punto: 30, domanda: 15 };
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
const isLong = (s) => s && s.formato === 'indagine';

function igPrepare(s) {
  s.personaggi = s.persone.filter((p) => p.sospettato !== false);
  s._idx = {};
  for (const l of s.luoghi) for (const x of l.punti) s._idx[x.id] = { kind: 'punto', obj: x, luogo: l };
  for (const p of s.persone) for (const q of p.domande) s._idx[q.id] = { kind: 'domanda', obj: q, persona: p };
  for (const e of s.enigmi || []) s._idx[e.id] = { kind: 'enigma', obj: e };
}
function igInit(g, s) {
  Object.assign(g, { long: true, used: 0, found: [], stars: [], events: [], sub: null, ans: {}, wrongE: {}, hintE: [], gaveE: [] });
}

// ---------- stato derivato ----------
const igStart = (s) => toMin(s.orologio.inizio);
const igEnd = (s) => toMin(s.orologio.fine);
const igNow = (g, s) => igStart(s) + g.used;
const igLeft = (g, s) => Math.max(0, igEnd(s) - igNow(g, s));
const igHas = (g, id) => g.found.some((f) => f.id === id);
const igMet = (g, o) => (o.serve || []).every((r) => igHas(g, r));
const igTimeOk = (g, s, o) => !o.dalle || igNow(g, s) >= toMin(o.dalle);
const igCost = (kind, o) => o.costo || IG_COST[kind];
const igLuogoOpen = (g, s, l) => igMet(g, l) && igTimeOk(g, s, l);
const igDead = (g, s, p) => p.morto_dalle && igNow(g, s) >= toMin(p.morto_dalle);
function igAvailable(g, s, kind, o) { return !igHas(g, o.id) && igMet(g, o) && igTimeOk(g, s, o); }

function igProgress(g, s) { return `ore ${hhmm(igNow(g, s))} · restano ${dur(igLeft(g, s))}`; }

// ---------- vista principale ----------
function igViewGame(g, s) {
  const m = s.modalita;
  const tabs = [['luoghi', m === 7 ? 'Atti e luoghi' : m === 6 ? 'Archivio' : 'Luoghi'], ['persone', m === 7 ? 'Testimoni' : 'Persone']];
  if (s.enigmi) tabs.push(['enigmi', 'Enigmi']);
  tabs.push(['fascicolo', `Fascicolo (${g.found.length})`], ['note', 'Taccuino']);
  const tab = S.tab && tabs.some((t) => t[0] === S.tab) ? S.tab : 'luoghi';
  let body = '';
  if (tab === 'luoghi') body = g.sub && g.sub.luogo ? igRoom(g, s, s.luoghi.find((l) => l.id === g.sub.luogo)) : igPlaces(g, s);
  else if (tab === 'persone') body = g.sub && g.sub.persona ? igPerson(g, s, s.persone.find((p) => p.id === g.sub.persona)) : igPeople(g, s);
  else if (tab === 'enigmi') body = igEnigmi(g, s);
  else if (tab === 'fascicolo') body = igDossier(g, s);
  else body = tabNotes(g);
  const left = igLeft(g, s);
  const clock = `<span class="clock${left <= 60 ? ' over' : ''}" title="Orologio dell'indagine">${ICON.clock}<span>${hhmm(igNow(g, s))}</span></span>`;
  return `${topBar('#/', `Fasc. ${code(s.id)} · ${esc(MODES[m].nome)}`, clock)}
  <h2 style="font-size:clamp(24px,5vw,32px)">${esc(s.titolo)}</h2>
  <p class="small" style="margin-top:4px">${esc(s.luogo)} · ${esc(s.epoca)} · <a href="#" data-act="prologue">rileggi il prologo</a></p>
  <div class="timebar mt" aria-label="Tempo d'indagine">
    <div class="row"><span class="kicker" style="flex:1">Tempo d'indagine</span><span class="small">${left ? `restano ${dur(left)} · fino alle ${s.orologio.fine}` : 'la giornata è finita'}</span></div>
    <div class="track"><span style="width:${Math.min(100, (g.used / (igEnd(s) - igStart(s))) * 100)}%"></span></div>
  </div>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-act="tab" data-tab="${k}">${l}</button>`).join('')}</div>
  ${body}
  ${bar(`<button class="btn ghost" data-act="hint">Aiuto (${s.aiuti.length - g.hints})</button><button class="btn red" data-act="toAccuse">${m === 7 ? 'Verdetto' : 'Conclusioni'}</button>`, true)}`;
}

function igPlaces(g, s) {
  const head = s.processo ? `<div class="sheet stack tight" style="margin-bottom:16px"><span class="stamp r" style="position:absolute;top:14px;right:14px">IMPUTATO</span>
    <span class="kicker muted">Sul banco degli imputati</span><h2>${esc(s.persone.find((p) => p.id === s.processo.imputato).nome)}</h2>
    <span class="kicker red" style="margin-top:6px">Capo d'accusa</span><p>${esc(s.processo.capo_accusa)}</p>
    <p class="small">Accusa: ${esc(playerOf(g, 'accusa') || playerOf(g, 'entrambe'))} · Difesa: ${esc(playerOf(g, 'difesa') || playerOf(g, 'entrambe'))}</p></div>` : '';
  const brief = `<div class="dashed stack tight" style="margin-bottom:16px"><span class="kicker">L'incarico</span><p style="font-size:15px">${esc(s.incarico)}</p>
    <p class="small">Esaminare un dettaglio costa ${IG_COST.punto} minuti, una domanda ${IG_COST.domanda}. Non avrete tempo per tutto: scegliete.</p></div>`;
  const cards = s.luoghi.map((l) => {
    const open = igLuogoOpen(g, s, l);
    const vis = l.punti.filter((x) => igHas(g, x.id)).length;
    if (!open) {
      if (l.dalle && !igTimeOk(g, s, l) && igMet(g, l)) return `<div class="card locked"><span>${ICON.lock}</span><span class="body"><span class="t">${esc(l.nome)}</span><span class="m">Accessibile dalle ${l.dalle}</span></span></div>`;
      return `<div class="card locked"><span>${ICON.lock}</span><span class="body"><span class="t">${esc(l.nome)}</span><span class="m">${esc(l.chiuso || 'Per ora non potete entrare.')}</span></span></div>`;
    }
    const avail = l.punti.filter((x) => igAvailable(g, s, 'punto', x)).length;
    return `<button class="card" data-act="igOpenLuogo" data-id="${l.id}"><span class="body"><span class="t">${esc(l.nome)}</span><span class="m">${vis} esaminati${avail ? ` · ${avail} da esaminare` : ' · niente di nuovo, per ora'}</span></span><span aria-hidden="true">›</span></button>`;
  }).join('');
  return `${head}${brief}<div class="cols">${cards}</div>`;
}

function igRoom(g, s, l) {
  const left = igLeft(g, s);
  const items = l.punti.map((x) => {
    if (igHas(g, x.id)) return igFoundCard(g, s, x.id);
    if (!igMet(g, x) || !igTimeOk(g, s, x)) return '';
    const c = igCost('punto', x);
    const who = x.ruolo ? `${ROLE_LABEL[x.ruolo]}${playerOf(g, x.ruolo) ? ' · ' + esc(playerOf(g, x.ruolo)) : ''}` : '';
    return `<div class="card"><span class="body"><span class="t">${esc(x.nome)}</span><span class="m">${who ? `Specialità: ${who} · ` : ''}${c} min</span></span>
      <button class="btn small ghost" data-act="igExam" data-id="${x.id}" ${c > left ? 'disabled' : ''}>Esamina</button></div>`;
  }).join('');
  const hidden = l.punti.some((x) => !igHas(g, x.id) && (!igMet(g, x) || !igTimeOk(g, s, x)));
  return `<div class="stack">
    <button class="btn small ghost" style="align-self:flex-start" data-act="igBack">${ICON.back} Tutti i luoghi</button>
    <div class="sheet stack tight"><span class="kicker muted">Luogo</span><h2>${esc(l.nome)}</h2><p>${esc(l.descrizione)}</p></div>
    <div class="stack tight">${items}</div>
    ${hidden ? '<p class="small">Qualcosa, qui, potrebbe acquistare senso più avanti.</p>' : ''}
  </div>`;
}

function igPeople(g, s) {
  return `<div class="cols">${s.persone.map((p) => {
    if (p.dalle && !igTimeOk(g, s, p)) return '';
    const asked = p.domande.filter((q) => igHas(g, q.id)).length;
    const avail = igDead(g, s, p) ? 0 : p.domande.filter((q) => igAvailable(g, s, 'domanda', q)).length;
    const pl = s.modalita === 1 ? g.players.find((x) => x.pg === p.id) : null;
    return `<button class="card" data-act="igOpenPersona" data-id="${p.id}"><span class="body"><span class="t">${esc(p.nome)}${igDead(g, s, p) ? ' <span class="tag red">MORTO</span>' : ''}${pl ? ` <span class="tag ink">${esc(pl.name)}</span>` : ''}</span><span class="m">${esc(p.chi)}</span><span class="m">${asked} risposte${avail ? ` · ${avail} domande possibili` : ''}</span></span><span aria-hidden="true">›</span></button>`;
  }).join('')}</div>`;
}

function igPerson(g, s, p) {
  const left = igLeft(g, s), dead = igDead(g, s, p);
  const pl = s.modalita === 1 ? g.players.find((x) => x.pg === p.id) : null;
  const test = p.testimonianza ? `<div class="sheet stack tight"><span class="kicker">La sua versione${playerOf(g, p.id) ? ' · letta da ' + esc(playerOf(g, p.id)) : ''}</span><ul class="tl">${p.testimonianza.map((t) => { const k = t.indexOf(' — '); return k > 0 ? `<li><b>${esc(t.slice(0, k))}</b> ${esc(t.slice(k + 3))}</li>` : `<li>${esc(t)}</li>`; }).join('')}</ul></div>` : '';
  const qs = p.domande.map((q) => {
    if (igHas(g, q.id)) return `<div class="sheet stack tight"><p style="font-weight:600">${esc(q.testo)}</p><p style="font-style:italic">«${esc(q.risposta)}»</p>${igStarBtn(g, q.id)}</div>`;
    if (dead || !igMet(g, q) || !igTimeOk(g, s, q)) return '';
    const c = igCost('domanda', q), conf = (q.serve || []).length > 0;
    return `<div class="card">${conf ? '<span class="tag red">PROVA</span>' : ''}<span class="body"><span class="t" style="font-weight:500">${esc(q.testo)}</span><span class="m">${c} min</span></span>
      <button class="btn small ghost" data-act="igAsk" data-id="${q.id}" ${c > left ? 'disabled' : ''}>Chiedi</button></div>`;
  }).join('');
  const locked = !dead && p.domande.some((q) => !igHas(g, q.id) && (!igMet(g, q) || !igTimeOk(g, s, q)));
  return `<div class="stack">
    <button class="btn small ghost" style="align-self:flex-start" data-act="igBack">${ICON.back} Tutte le persone</button>
    <div class="sheet stack tight"><div class="row"><h2 style="flex:1">${esc(p.nome)}</h2>${pl ? `<span class="tag ink">interpretato da ${esc(pl.name)}</span>` : ''}</div><p class="small">${esc(p.chi)}</p><p>${esc(p.ritratto)}</p>
      ${pl ? '<p class="small">Il giocatore può rispondere a voce, a modo suo: le risposte qui sotto sono quelle del verbale.</p>' : ''}</div>
    ${test}
    ${dead ? '<p class="small" style="color:var(--red)">Non può più rispondere.</p>' : ''}
    <div class="stack tight">${qs}</div>
    ${locked ? '<p class="small">Con le prove giuste in mano, potreste chiedergli altro.</p>' : ''}
  </div>`;
}

function igStarBtn(g, id) { const on = g.stars.includes(id); return `<div><button class="btn small ${on ? '' : 'ghost'}" data-act="igStar" data-id="${id}" aria-pressed="${on}">${on ? 'Segnato come importante' : 'Segna come importante'}</button></div>`; }

function igFoundCard(g, s, id) {
  const ref = s._idx[id];
  if (!ref) return '';
  if (ref.kind === 'punto') {
    const x = ref.obj;
    return `<div class="sheet stack tight"><span class="kicker ${x.ruolo ? 'red' : 'muted'}">${x.ruolo ? ROLE_LABEL[x.ruolo] + ' · ' : ''}${esc(ref.luogo.nome)}</span><h3>${esc(x.nome)}</h3><p style="font-size:15.5px">${esc(x.testo)}</p>${igStarBtn(g, id)}</div>`;
  }
  if (ref.kind === 'domanda') return `<div class="sheet stack tight"><span class="kicker muted">${esc(ref.persona.nome)}</span><p style="font-weight:600">${esc(ref.obj.testo)}</p><p style="font-style:italic">«${esc(ref.obj.risposta)}»</p>${igStarBtn(g, id)}</div>`;
  if (ref.kind === 'enigma') return `<div class="sheet stack tight"><span class="kicker red">Enigma risolto</span><p>${esc(ref.obj.domanda)}</p><p style="font-family:var(--mono)">${esc(ref.obj.soluzione)}</p>${igStarBtn(g, id)}</div>`;
  return '';
}

function igDossier(g, s) {
  const only = S.filter === 'stars';
  const list = g.found.slice().reverse().filter((f) => !only || g.stars.includes(f.id));
  const ev = (g.events || []).map((i) => s.eventi[i]);
  return `<div class="stack">
    <div class="row"><span class="kicker" style="flex:1">${g.found.length} elementi raccolti</span>
      <div class="counts" style="width:auto"><button aria-pressed="${!only}" data-act="igFilter" data-f="all" style="padding:0 12px;font-size:13px">Tutto</button><button aria-pressed="${only}" data-act="igFilter" data-f="stars" style="padding:0 12px;font-size:13px">Importanti (${g.stars.length})</button></div></div>
    ${ev.map((e) => `<div class="sheet" style="background:var(--ink);color:var(--paper)"><span class="kicker" style="color:#E8B4AC">Ore ${esc(e.alle)} · ${esc(e.titolo)}</span><p style="margin-top:6px">${esc(e.testo)}</p></div>`).join('')}
    ${list.length ? list.map((f) => `<div class="stack tight"><span class="small">Ore ${hhmm(f.at)}</span>${igFoundCard(g, s, f.id)}</div>`).join('') : `<p class="empty">${only ? 'Non avete ancora segnato niente come importante.' : 'Il fascicolo è vuoto: cominciate a esplorare i luoghi e a fare domande.'}</p>`}
  </div>`;
}

function igEnigmi(g, s) {
  return `<div class="stack">${s.enigmi.map((e, i) => {
    const done = igHas(g, e.id);
    if (!done && !igMet(g, e)) return `<div class="dashed locked stack tight"><div class="row">${ICON.lock}<span class="kicker" style="color:inherit">Enigma ${i + 1}</span></div><p style="font-size:14.5px">Vi mancano ancora i documenti per affrontarlo.</p></div>`;
    return `<div class="${done ? 'sheet' : 'dashed'} stack tight">
      <div class="row"><span class="kicker" style="flex:1">Enigma ${i + 1}</span>${done ? `<span class="stamp green">${g.gaveE.includes(e.id) ? 'SVELATO' : 'RISOLTO'}</span>` : ''}</div>
      <p style="font-size:15.5px">${esc(e.domanda)}</p>
      ${done ? `<p style="font-family:var(--mono)">${esc(e.soluzione)}</p>` : `
        <div class="row"><input class="field" data-ig-answer="${e.id}" placeholder="La vostra risposta" aria-label="Risposta all'enigma ${i + 1}" autocomplete="off"><button class="btn small red" data-act="igSolve" data-id="${e.id}">Verifica</button></div>
        ${g.wrongE[e.id] ? `<p class="small" style="color:var(--red)">Non è giusto (${g.wrongE[e.id]} ${g.wrongE[e.id] === 1 ? 'tentativo' : 'tentativi'}).</p>` : ''}
        <div class="row" style="flex-wrap:wrap">
          ${g.hintE.includes(e.id) ? `<p class="small" style="flex:1"><b>Suggerimento:</b> ${esc(e.aiuto)}</p>` : `<button class="btn small ghost" data-act="igEHint" data-id="${e.id}">Suggerimento (−5)</button>`}
          ${(g.wrongE[e.id] || 0) >= 3 ? `<button class="btn small ghost" data-act="igGiveUp" data-id="${e.id}">Mostra la soluzione (−10)</button>` : ''}
        </div>`}
    </div>`;
  }).join('')}</div>`;
}

// ---------- ruoli segreti (modalità 1 e 4) ----------
function igSecretCard(g, s, p, idx) {
  if (s.modalita === 1 && !p.pg) {
    return `<div class="sheet stack">
      <span class="stamp green r" style="position:absolute;top:14px;right:14px">INVESTIGATORE</span>
      <span class="kicker muted">Il tuo ruolo</span><h2>Investigatore</h2>
      <p>Non interpreti nessun personaggio: sei l'unico al tavolo che non ha niente da nascondere. Gli altri hanno tutti un segreto, e uno di loro ha ucciso. Fai le domande giuste e non fidarti di nessuno.</p>
    </div>`;
  }
  if (s.modalita === 1) {
    const c = s.persone.find((x) => x.id === p.pg);
    const killer = c.id === s.soluzione.colpevole;
    return `<div class="sheet stack">
      <span class="stamp r" style="position:absolute;top:14px;right:14px">${killer ? 'ASSASSINO' : 'SOSPETTATO'}</span>
      <span class="kicker muted">Il tuo personaggio</span><h2>${esc(c.nome)}</h2><p class="small">${esc(c.chi)}</p>
      <div class="stack tight"><span class="kicker">Che cosa sai</span><p>${esc(c.carta.sai)}</p></div>
      <div class="stack tight"><span class="kicker red">Il tuo segreto</span><p>${esc(c.carta.segreto)}</p></div>
      <div class="stack tight"><span class="kicker red">Il tuo obiettivo</span><p>${esc(c.carta.obiettivo)}</p></div>
    </div>`;
  }
  return secretCard(g, s, p, idx);
}

// ---------- conclusioni ----------
function igOptions(s, d) { return shuffle(d.opzioni.map((t, i) => ({ t, i })), seeded(s.id + d.id)); }
function igViewAccuse(g, s) {
  const m = s.modalita;
  const extra = m === 4 ? `<div class="stack tight"><span class="kicker">Bonus · Chi era il traditore?</span><div class="opts grid">${g.players.map((p, i) => optBtn('traditore', String(i), p.name, '', g.acc.traditore === String(i))).join('')}</div></div>` : '';
  const ready = s.deduzioni.every((d) => g.ans[d.id] != null);
  return `${topBar('#/partita', `Fasc. ${code(s.id)} · Conclusioni`)}
  <h1>${m === 7 ? 'Il verdetto' : 'Le vostre conclusioni'}</h1>
  <p class="lead" style="margin-top:8px">Una risposta per tutto il tavolo. Ogni domanda vale punti diversi: il colpevole da solo non basta.</p>
  <div class="stack mt2" style="gap:28px">
    ${s.deduzioni.map((d, n) => `<div class="stack tight"><div class="row"><span class="kicker" style="flex:1">${n + 1} · ${esc(d.domanda)}</span><span class="small">${d.punti} punti</span></div>
      <div class="opts">${igOptions(s, d).map((o) => `<button class="opt" aria-pressed="${g.ans[d.id] === String(o.i)}" data-act="igPick" data-d="${d.id}" data-v="${o.i}"><span class="box"></span><span class="l"><span>${esc(o.t)}</span></span></button>`).join('')}</div></div>`).join('')}
    ${extra}
  </div>
  ${bar(`<a class="btn ghost" href="#" data-act="backToGame">Indaga ancora</a><button class="btn red" data-act="igConfirm" ${ready ? '' : 'disabled'}>Svela la verità</button>`)}`;
}
function igScore(g, s) {
  const rows = []; let pts = 0;
  for (const d of s.deduzioni) { const ok = g.ans[d.id] === '0'; if (ok) pts += d.punti; rows.push({ d, ok }); }
  const left = igLeft(g, s); const tb = left >= 120 ? 10 : left >= 60 ? 5 : 0;
  pts += tb;
  let extra = [];
  extra.push(['Tempo d\'indagine', left ? `chiusa alle ${hhmm(igNow(g, s))}, ${dur(left)} di anticipo` : 'avete usato tutta la giornata', tb]);
  if (s.modalita === 4 && g.acc.traditore != null) { const p = +g.acc.traditore === g.traitor ? 10 : 0; pts += p; extra.push(['Traditore', p ? 'Smascherato' : 'Vi è sfuggito', p]); }
  if (g.hints) { pts -= g.hints * 5; extra.push(['Aiuti usati', String(g.hints), -g.hints * 5]); }
  if (g.penalty) { pts -= g.penalty; extra.push(['Suggerimenti e soluzioni degli enigmi', '', -g.penalty]); }
  return { pts: Math.max(0, Math.min(100, pts)), rows, extra };
}
function igViewResult(g, s) {
  const r = g.result, sol = s.soluzione, m = s.modalita;
  const culprit = s.persone.find((p) => p.id === sol.colpevole);
  const okCulprit = r.rows[0].ok;
  let sub = '';
  if (m === 1 && g.players.some((p) => p.pg)) { const k = g.players.find((p) => p.pg === sol.colpevole); sub = okCulprit ? `Avete smascherato ${k.name}.` : `Ha vinto ${k.name}, che interpretava il colpevole.`; }
  if (m === 4) {
    const t = g.players[g.traitor], pf = s.persone.find((p) => p.id === s.traditore.pista_falsa);
    const chosen = s.deduzioni[0].opzioni[+g.ans[s.deduzioni[0].id]] || '';
    sub = chosen.includes(pf.nome.split(' ').pop()) ? `Ha vinto ${t.name}, il traditore: avete accusato proprio l'innocente che voleva.` : okCulprit ? `Il traditore era ${t.name}, ma non vi ha fermati.` : `Il traditore era ${t.name}.`;
  }
  const keyName = (id) => { const ref = s._idx[id]; if (!ref) return id; return ref.kind === 'punto' ? ref.obj.nome : ref.kind === 'domanda' ? `${ref.persona.nome}: «${ref.obj.testo}»` : 'Enigma'; };
  return `${topBar('#/', `Fasc. ${code(s.id)} · Soluzione`)}
  <div class="sheet stack">
    <span class="stamp ${okCulprit ? 'green' : ''} r" style="position:absolute;top:14px;right:14px">${okCulprit ? 'RISOLTO' : 'ARCHIVIATO'}</span>
    <span class="kicker muted" style="padding-right:96px">${esc(s.titolo)}</span>
    <h1>${okCulprit ? 'Caso chiuso.' : 'Il colpevole l’ha fatta franca.'}</h1>
    ${sub ? `<p class="lead">${esc(sub)}</p>` : ''}
    <p style="font-size:17px">${m === 7 && sol.colpevole === s.processo.imputato ? 'L’imputato era colpevole: ' : 'È stato '}<b>${esc(culprit.nome)}</b>.</p>
  </div>
  <div class="cols mt2">
    <div class="stack tight"><span class="kicker">Com'è andata davvero</span>${sol.racconto.map((p) => `<p style="font-size:15.5px">${esc(p)}</p>`).join('')}
      <span class="kicker mt">Le piste false</span>${sol.piste_false.map((x) => `<p style="font-size:15px">— ${esc(x)}</p>`).join('')}</div>
    <div class="sheet stack tight">
      <span class="kicker">Punteggio del tavolo</span>
      <span class="score">${r.pts}<span style="font-size:26px;color:var(--muted)">/100</span></span>
      ${r.rows.map(({ d, ok }) => `<div class="check"><span class="ic ${ok ? 'ok' : 'ko'}">${ok ? ICON.ok : ICON.ko}</span><span style="flex:1;display:flex;flex-direction:column;gap:3px"><span class="small">${esc(d.domanda)}</span><span>${esc(d.opzioni[0])}</span>
        ${!ok ? `<span class="small" style="color:var(--red)">Avete risposto: ${esc(d.opzioni[+g.ans[d.id]])}</span>` : ''}
        <span class="small">Prove chiave: ${d.chiavi.map((c) => `${igHas(g, c) ? '✓' : '✗'} ${esc(keyName(c))}`).join(' · ')}</span></span><span style="font-family:var(--mono)">${ok ? '+' + d.punti : 0}</span></div>`).join('')}
      ${r.extra.map(([k, v, p]) => `<div class="check"><span class="ic ${p > 0 ? 'ok' : 'ko'}">${p > 0 ? ICON.ok : ICON.ko}</span><span style="flex:1;display:flex;flex-direction:column"><span class="small">${esc(k)}</span><span>${esc(v)}</span></span><span style="font-family:var(--mono)">${p > 0 ? '+' : ''}${p}</span></div>`).join('')}
      <p class="small">Avete raccolto ${g.found.length} elementi su ${Object.keys(s._idx).length}.</p>
    </div>
  </div>
  ${bar(`<a class="btn ghost" href="#/modalita/${m}">Altri casi</a><button class="btn red" data-act="random">${ICON.dice} Nuovo caso</button>`, true)}`;
}

// ---------- azioni ----------
function igSpend(g, s, minutes) {
  const before = igNow(g, s);
  g.used += minutes;
  const after = igNow(g, s);
  const fired = [];
  (s.eventi || []).forEach((e, i) => { const t = toMin(e.alle); if (!g.events.includes(i) && t <= after && t > before - 1) { g.events.push(i); fired.push(e); } });
  return fired;
}
function igAfter(fired) {
  save(); const y = window.scrollY; render(); window.scrollTo(0, y);
  if (fired.length) openModal(fired.map((e) => `<span class="kicker red">Ore ${esc(e.alle)}</span><h2>${esc(e.titolo)}</h2><p>${esc(e.testo)}</p>`).join('') + '<div class="row"><button class="btn red" data-act="close">Continua l’indagine</button></div>');
  else if (igLeft(S.game, story()) === 0) openModal('<span class="kicker red">Fine della giornata</span><h2>Il tempo è finito</h2><p>Non potete più esaminare né interrogare. Rileggete il fascicolo e tirate le conclusioni.</p><div class="row"><button class="btn red" data-act="toAccuse">Alle conclusioni</button><button class="btn ghost" data-act="close">Rileggi il fascicolo</button></div>');
}
Object.assign(A, {
  igOpenLuogo(d) { S.game.sub = { luogo: d.id }; save(); render(); window.scrollTo(0, 0); },
  igOpenPersona(d) { S.game.sub = { persona: d.id }; save(); render(); window.scrollTo(0, 0); },
  igBack() { S.game.sub = null; save(); render(); window.scrollTo(0, 0); },
  igExam(d) {
    const g = S.game, s = story(), ref = s._idx[d.id];
    if (!ref || igHas(g, d.id) || !igAvailable(g, s, 'punto', ref.obj)) return;
    const c = igCost('punto', ref.obj); if (c > igLeft(g, s)) return;
    g.found.push({ id: d.id, at: igNow(g, s) + c });
    igAfter(igSpend(g, s, c));
  },
  igAsk(d) {
    const g = S.game, s = story(), ref = s._idx[d.id];
    if (!ref || igHas(g, d.id) || !igAvailable(g, s, 'domanda', ref.obj)) return;
    const c = igCost('domanda', ref.obj); if (c > igLeft(g, s)) return;
    g.found.push({ id: d.id, at: igNow(g, s) + c });
    igAfter(igSpend(g, s, c));
  },
  igStar(d) { const l = S.game.stars, i = l.indexOf(d.id); if (i >= 0) l.splice(i, 1); else l.push(d.id); save(); const y = window.scrollY; render(); window.scrollTo(0, y); },
  igFilter(d) { S.filter = d.f; render(); },
  igSolve(d) {
    const g = S.game, s = story(), e = s._idx[d.id].obj;
    const val = document.querySelector(`[data-ig-answer="${d.id}"]`)?.value || '';
    if (!norm(val)) return;
    const ok = String(e.soluzione).split('|').some((v) => norm(v) === norm(val));
    if (ok) { g.found.push({ id: e.id, at: igNow(g, s) }); save(); render(); openModal(`<span class="stamp green">RISOLTO</span><h2>${esc(e.soluzione.split('|')[0])}</h2><p>${esc(e.sblocca || 'Avete aperto qualcosa di nuovo nell’archivio.')}</p><div class="row"><button class="btn red" data-act="tab" data-tab="luoghi">Torna all'archivio</button><button class="btn ghost" data-act="close">Resta qui</button></div>`); }
    else { g.wrongE[e.id] = (g.wrongE[e.id] || 0) + 1; save(); render(); }
  },
  igEHint(d) { const g = S.game; if (!g.hintE.includes(d.id)) { g.hintE.push(d.id); g.penalty += 5; } save(); render(); },
  igGiveUp(d) { const g = S.game, s = story(); if (!igHas(g, d.id)) { g.found.push({ id: d.id, at: igNow(g, s) }); g.gaveE.push(d.id); g.penalty += 10; } save(); render(); },
  igPick(d) { S.game.ans[d.d] = d.v; save(); const y = window.scrollY; render(); window.scrollTo(0, y); },
  igConfirm() {
    const g = S.game, s = story();
    g.end = Date.now(); g.result = igScore(g, s); g.phase = 'esito';
    S.done[s.id] = Math.max(S.done[s.id] || 0, g.result.pts); store(KEY_DONE, S.done);
    save(); render(); window.scrollTo(0, 0);
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-ig-answer]')) A.igSolve({ id: e.target.dataset.igAnswer }); });
