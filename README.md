# SolveIt — prototipo

Misteri da risolvere al tavolo, da 1 a 6 giocatori, circa un'ora a partita. Il gioco gira su un solo telefono o tablet, che passa di mano in mano.

- 7 modalità di gioco.
- **14 indagini complete** (2 per modalità, `data/indagini.json`): una giornata d'indagine con l'orologio che avanza, luoghi da perquisire, persone da interrogare, prove che aprono nuove domande e confronti, enigmi d'archivio, e 6-7 domande finali (chi, come, perché, l'alibi, le bugie degli altri). Circa 90 minuti.
- **140 casi brevi** (20 per modalità, `data/storie.json`) per una serata veloce.
- Non serve un server né un build: sono file statici in HTML, CSS e JavaScript.
- Funziona su iPhone, iPad e computer. Una volta caricato si può anche giocare offline.
- La partita in corso, il taccuino e i casi risolti restano salvati sul dispositivo.

## Pubblicarlo su GitHub Pages

1. Crea un nuovo repository su GitHub, per esempio `solveit`.
2. Carica tutto il contenuto di questa cartella nella radice del repository, compresi il file `.nojekyll` e la cartella `data/`. Da browser puoi usare **Add file → Upload files** e trascinare i file.
3. Vai in **Settings → Pages**. Alla voce **Build and deployment** scegli *Deploy from a branch*, poi il branch `main` e la cartella `/ (root)`. Salva.
4. Dopo un minuto il gioco è online su `https://<tuo-utente>.github.io/solveit/`.

Per averlo come app su iPhone o iPad: apri l'indirizzo in Safari, tocca **Condividi → Aggiungi alla schermata Home**.

## Provarlo sul computer

Il gioco carica le storie con `fetch`, quindi va aperto da un piccolo server e non con un doppio clic sul file:

```
cd solveit
python3 -m http.server 8000
```

Poi apri http://localhost:8000.

## Struttura

| File | Cosa contiene |
|---|---|
| `index.html` | La pagina |
| `style.css` | Lo stile Dossier: carta, macchina da scrivere, timbri |
| `app.js` | Schermate, modalità e casi brevi, salvataggi |
| `indagine.js` | Il motore delle indagini complete |
| `data/indagini.json` | Le 14 indagini complete |
| `data/storie.json` | I 140 casi |
| `sw.js` | La cache per giocare offline. Quando aggiorni i file, cambia `VERSION` |
| `manifest.webmanifest`, `icon*` | Icona e dati per installarlo come app |

## Punteggio

Su 100 punti:

| Voce | Punti |
|---|---|
| Colpevole | 50 |
| Movente | 20 |
| Metodo | 20 |
| Chiudere il caso entro il tempo previsto | 10 |
| Ogni aiuto usato | −5 |

Alcune modalità hanno bonus o penalità in più:

- **Rashomon:** domande oltre le 4 gratuite −5 ciascuna; tutti i bugiardi scoperti +10.
- **Il traditore:** traditore smascherato +10.
- **L'assassino colpisce ancora:** se il colpevole è giusto, +5 per ogni atto in cui accusate in anticipo.
- **Il caso irrisolto:** un suggerimento sull'enigma costa 5 punti; farsi mostrare la soluzione ne costa 10.
- **Il processo:** il verdetto vale 50 punti se l'imputato è colpevole. Se è innocente, il verdetto ne vale 25 e trovare il vero colpevole gli altri 25.
