# SolveIt · Il quarto uomo

Un gioco di accuse, alleanze e bugie per **quattro giocatori** allo stesso tavolo, con un solo telefono o tablet che passa di mano in mano. Circa 40 minuti.

Siete una banda di ladri e uno di voi è un infiltrato della polizia. Nessuno viene eliminato, e anche i ladri hanno i loro motivi per mentire.

- File statici in HTML, CSS e JavaScript: nessun server, nessun build.
- Si installa da Safari (**Condividi → Aggiungi alla schermata Home**) e funziona offline dopo la prima apertura.
- La partita si salva da sola sul dispositivo. Se la pagina si ricarica o il telefono si blocca, le schermate segrete si coprono.

## Le regole

Tre ladri, un infiltrato, quattro round. L'infiltrato si sorteggia a ogni partita: chi lo è appena stato ha 1 probabilità su 10, gli altri 3 su 10, e nessuno lo è tre volte di fila.

1. **Il colpo.** Chi comanda, a turno, sceglie con chi andare. In segreto ognuno dei due è onesto o ruba (per l'infiltrato, rubare è sabotare). Il tavolo sa solo se manca qualcosa, mai chi o quanti.
2. **La soffiata.** Ognuno sceglie su chi informarsi e legge qualcosa che vede solo lui. L'infiltrato può falsificare la soffiata di un altro: ha una falsificazione, più una per ogni sabotaggio. Ai ladri il telefono chiede invece di chi sospettano: serve al finale, e a dare a tutti lo stesso numero di tocchi.
3. **Il faccia a faccia.** Se manca qualcosa si affrontano i due del colpo, altrimenti i due rimasti alla base. 45 secondi a testa. Se gli altri due credono alla stessa persona, l'altra parte con un voto contro.
4. **Il dibattito.** Quattro minuti, prolungabili.
5. **Il voto segreto.** Chi ha più voti va in fermo: salta il colpo successivo, perde le mazzette e scopre una pagina del suo fascicolo. In parità, nessuno.

Alla fine un'arringa di un minuto a testa e l'ultimo voto. Servono tre voti sull'infiltrato: se arrivano, vince il ladro con più mazzette (a pari merito, insieme); altrimenti vince l'infiltrato.

### Le mazzette

Ogni ladro parte con 2 mazzette; l'infiltrato non ne ha. A ogni colpo:

| Che cosa succede | Mazzette |
|---|---|
| Nessuno dei due ruba | 1 a testa |
| Ruba uno solo | 2 a lui, 0 all'altro |
| Rubano tutti e due | Chi ha rubato perde tutto |

Rubare conviene solo se ci si fida dell'onestà dell'altro. Chi è andato al colpo capisce in privato che cosa è successo; il resto del tavolo deve decidere a chi credere.

### Le soffiate

| Tipo | Che cosa dice | Quando |
|---|---|---|
| `voce` | L'infiltrato è uno fra due nomi | Una volta a testa, in un round a caso dal 2 al 4 |
| `mani` | Se una persona ha rubato | Manca qualcosa e chi legge era alla base |
| `voto` | Per chi ha votato una persona nell'ultimo voto segreto | Dal round 2 |
| `pedina` | Su chi si è informata una persona | Negli altri casi |
| `copertura` | Due nomi da raccontare, al posto della `voce` | Solo all'infiltrato |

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

La partita è salvata in `localStorage` alla chiave `solveit.banda`: `nomi`, `infiltrato`, `turno`, `fase`, `mazzette`, `falsi` e un elemento per round in `round`. I giocatori sono indici da 0 a 3, nell'ordine in cui siedono.

## Prove

Prima di ogni push (tutte tranne la prima richiedono Playwright):

```
node tests/motore.test.js
node tests/partite.js
node tests/archivio.js
node tests/aggiornamento.js
```

La prima gioca 20.000 partite a caso contro le regole. La seconda gioca partite complete toccando i pulsanti su iPhone e iPad, con ricariche a metà e prova offline. La terza controlla le 70 indagini archiviate. La quarta controlla che un telefono con la versione vecchia si aggiorni da solo.

## Provarlo e pubblicarlo

```
python3 -m http.server 8000
```

Poi apri http://localhost:8000. GitHub Pages pubblica la cartella principale del branch `main`. **A ogni rilascio aumenta il numero in `VERSION` (`sw.js`) e in `VERSIONE` (`gioco.js`)**: i telefoni scaricano i file nuovi e l'app si ricarica da sola. La home mostra la versione installata; se aggiungi un file al gioco, mettilo anche in `SHELL`.
