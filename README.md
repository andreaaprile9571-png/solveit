# SolveIt · Il quarto uomo

Un gioco di accuse, alleanze e bugie per **4-10 giocatori** allo stesso tavolo, con un solo telefono o tablet che passa di mano in mano. Da 35 a 50 minuti, secondo quanti siete (stima).

Siete una banda di ladri e uno o più di voi sono infiltrati della polizia. Nessuno viene eliminato, e anche i ladri hanno i loro motivi per mentire.

- File statici in HTML, CSS e JavaScript: nessun server, nessun build.
- Si installa da Safari (**Condividi → Aggiungi alla schermata Home**) e funziona offline dopo la prima apertura.
- La partita si salva da sola sul dispositivo. Se la pagina si ricarica o il telefono si blocca, le schermate segrete si coprono.

## Le regole

All'inizio si sceglie quanti si è e quanti sono gli infiltrati; le regole si adattano da sole (`regole(p, k)` in `motore.js`). Gli infiltrati si sorteggiano a ogni partita: chi lo è appena stato ha un terzo delle probabilità degli altri, e nessuno lo è tre volte di fila. Se sono più di uno, si conoscono tra loro e vincono insieme.

| Giocatori | Infiltrati (consigliati) | Round | In fermo a ogni voto | Dibattito | Arringa |
|---|---|---|---|---|---|
| 4 | 1 | 4 | 1 | 4 min | 60 s |
| 5 | 1 | 4 | 1 | 4 min | 60 s |
| 6 | 1-2 (1) | 4 | 1 | 5 min | 30 s |
| 7 | 1-2 (2) | 4 | 1 | 5 min | 30 s |
| 8 | 1-2 (2) | 4 | fino a 2 | 5 min | 30 s |
| 9 | 1-3 (2) | 3 | fino a 2 | 6 min | 30 s |
| 10 | 1-3 (3) | 3 | fino a 2 | 6 min | 30 s |

1. **Il colpo.** Ci vanno tutti, tranne chi è in fermo. In segreto ognuno è onesto o ruba (per l'infiltrato, rubare è sabotare). Il tavolo sa solo se manca qualcosa, mai chi o quanti.
2. **La soffiata.** Nello stesso passaggio di telefono ognuno chiede un'informazione su una persona e la legge subito. Parla dei round passati (nel primo, della notte prima). L'infiltrato può falsificare la *prossima* soffiata di un ladro: ha una falsificazione, più una per ogni sabotaggio. Ai ladri il telefono chiede invece di chi sospettano: serve al finale, e a dare a tutti lo stesso numero di tocchi.
3. **Il dibattito.** Prolungabile.
4. **Il voto segreto.** Chi ha più voti va in fermo: salta il colpo successivo, perde le mazzette e scopre una pagina del suo fascicolo. Chi è in parità per l'ultimo posto resta fuori.
5. **L'ordine della questura.** A ogni round gli infiltrati ricevono un nome, che può anche essere uno dei loro: almeno uno deve votarlo. Un infiltrato solo riceve due nomi, di cui uno può essere il suo, e deve votarne uno. Dopo il voto l'ordine si svela a tutti. Se nessun infiltrato ha obbedito, l'app rivela il nome di un ladro sicuro.

Alla fine un'arringa a testa e l'ultimo voto, in cui ognuno accusa tante persone quanti sono gli infiltrati. Un infiltrato è preso con tanti voti quanti ne fa più di metà dei ladri (in quattro giocatori, tutti e tre). Con uno o due infiltrati vanno presi tutti, con tre ne bastano due: se ci si riesce, vince il ladro con più mazzette (a pari merito, insieme); altrimenti vincono gli infiltrati.

### Le mazzette

Ogni ladro parte con 2 mazzette; l'infiltrato non ne ha. A ogni colpo:

| Che cosa succede | Mazzette |
|---|---|
| Nessuno ruba | 1 a testa |
| Ruba al massimo metà del tavolo | Una mazzetta per giocatore, divisa tra chi ha rubato (per difetto) |
| Rubano in di più | Niente per nessuno |

In quattro: 4 a chi ruba da solo, 2 a testa in due, niente in tre o più. In dieci: 10, 5, 3, 2, 2, poi niente.

Il sabotaggio dell'infiltrato conta come un furto. Chi ruba capisce dalle proprie mazzette in quanti erano; chi è onesto sa solo di non essere stato lui.

### Le soffiate

| Tipo | Che cosa dice | Quando |
|---|---|---|
| `voce` | C'è un infiltrato fra questi nomi (da 2 a 5) | Una volta, dal round 2 in poi, a quattro ladri al massimo |
| `notte` | Se una persona è stata vista vicino alla questura (2 volte su 3 se è un infiltrato, 1 su 3 se è un ladro) | Round 1, sempre vera |
| `mani` | Se una persona ha rubato in un colpo passato | Mancava qualcosa e chi legge non lo sa già |
| `voto` | Chi ha votato una persona nell'ultimo voto segreto | Dal round 2 |
| `pedina` | Su chi si è informata una persona nel round scorso | Dal round 2, una volta su cinque o quando non c'è altro |
| `copertura` | Nomi da raccontare, al posto della `voce` | Solo agli infiltrati |

Una soffiata falsa non contraddice mai ciò che chi la legge sa già con certezza.

## Struttura

| File | Che cosa contiene |
|---|---|
| `index.html`, `gioco.js`, `banda.css` | Il gioco: schermate e stile |
| `motore.js` | Le regole, senza grafica |
| `style.css`, `fonts/` | Lo stile Dossier e i caratteri, con le loro licenze |
| `sw.js` | La copia offline |
| `tests/` | Le prove automatiche |
| `archivio.html`, `app.js`, `indagine.js`, `data/indagini.json` | Le 70 indagini precedenti: conservate, non collegate dalla home e non più sviluppate |

La partita è salvata in `localStorage` alla chiave `solveit.banda`: `nomi`, `infiltrati`, `turno`, `fase`, `mazzette`, `falsi`, `ordini` (i nomi da votare, round per round), `visti` (chi è stato visto vicino alla questura) e un elemento per round in `round`. I giocatori sono indici da 0, nell'ordine in cui siedono.

## Prove

Prima di ogni push (tutte tranne la prima richiedono Playwright):

```
node tests/motore.test.js
node tests/partite.js
node tests/archivio.js
node tests/aggiornamento.js
```

`SCHERMO=iphone node tests/partite.js` prova uno schermo solo: i quattro (`iphone-se`, `iphone`, `ipad`, `ipad-orizzontale`) si possono lanciare insieme.

La prima gioca 20.000 partite a caso contro le regole. La seconda gioca partite complete toccando i pulsanti su iPhone e iPad, con ricariche a metà e prova offline. La terza controlla le 70 indagini archiviate. La quarta controlla che un telefono con la versione vecchia si aggiorni da solo.

## Provarlo e pubblicarlo

```
python3 -m http.server 8000
```

Poi apri http://localhost:8000. GitHub Pages pubblica la cartella principale del branch `main`. **A ogni rilascio aumenta il numero in `VERSION` (`sw.js`) e in `VERSIONE` (`gioco.js`)**: i telefoni scaricano i file nuovi e l'app si ricarica da sola. La home mostra la versione installata; se aggiungi un file al gioco, mettilo anche in `SHELL`.
