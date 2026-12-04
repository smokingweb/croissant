# Linee guida per i contenuti dell'app «Croissant»

Documento di riferimento per Claude (e per chiunque scriva contenuti). L'app è un **motore** che legge file JSON: per arricchirla si aggiungono o modificano solo i file in `content/`. Il codice in `js/` non va toccato per aggiungere lezioni.

Lo studente è **italiano**: ogni spiegazione di grammatica, lessico o falsi amici si confronta **con l'italiano, mai con l'inglese**.

---

## 1. Struttura dei file

```
content/
  indice.json          elenco ordinato dei moduli + versione
  moduli/L0.json …     un file per lezione (tipo "lezione")
  moduli/INT-….json    argomenti aggiunti per colmare lacune (tipo "integrazione")
  verbi.json           tabelle di coniugazione (generate da tools/genera_verbi.py)
  risorse.json         link esterni per livello
tools/valida.mjs       validatore: va eseguito prima di ogni pubblicazione
tools/genera_verbi.py  generatore delle coniugazioni
```

### indice.json
```json
{
  "versione": "2026-12-03.1",
  "aggiornato": "2026-12-03",
  "moduli": [
    { "id": "L0", "file": "moduli/L0.json", "titolo": "Presente, qualità e cibo", "tipo": "lezione", "livello": "A1-A2", "data": "2026-10-12" }
  ],
  "verbi": "verbi.json",
  "risorse": "risorse.json"
}
```
- L'**ordine** dei moduli nell'indice è l'ordine in cui l'app introduce gli elementi nuovi nel ripasso: le lezioni vanno in ordine cronologico, le integrazioni dopo.
- A ogni aggiornamento cambia `versione` (data + numero progressivo) e `aggiornato`.
- Un modulo che non compare nell'indice non viene caricato.

---

## 2. Il file di un modulo

```json
{
  "id": "L10",
  "titolo": "Titolo breve in italiano",
  "tipo": "lezione",
  "livello": "A2",
  "fonte": "A2L10 Paolo.pptx",
  "data": "2026-12-10",
  "temi": ["tema 1", "tema 2"],
  "descrizione": "",
  "teoria": [ … schede … ],
  "lessico": [ … voci … ],
  "esercizi": [ … esercizi … ]
}
```
- `id`: `L` + numero della lezione per le lezioni A2 (`A2Lxx Paolo.pptx`); `B1L` + numero per quelle B1 (`B1Lxx Paolo.pptx`, es. `B1L2`), perché la numerazione riparte; `INT-nome` per le integrazioni; `SP` è il modulo delle parole sparse.
- `tipo`: `"lezione"` oppure `"integrazione"`. Le schede di un modulo di integrazione entrano nel ripasso quotidiano solo dopo che lo studente le ha segnate come lette.
- `livello`: `A1`, `A2`, `B1`… oppure un intervallo come `A1-A2`.

### 2.1 Schede di teoria
```json
{
  "id": "pronomi-dimostrativi",
  "titolo": "Pronomi dimostrativi",
  "sommario": "Una riga che riassume la regola.",
  "livello": "A2",
  "blocchi": [
    { "t": "testo", "md": "Spiegazione. **Grassetto**, *francese in corsivo*." },
    { "t": "tabella", "intestazioni": ["", "Maschile", "Femminile"], "righe": [["singolare", "celui", "celle"]] },
    { "t": "esempi", "voci": [{ "fr": "Je prends celui-ci.", "it": "Prendo questo." }] },
    { "t": "italiano", "md": "Confronto con l'italiano: cosa è uguale, cosa cambia, errori tipici." },
    { "t": "attenzione", "md": "Trappola da ricordare." }
  ],
  "vedi": ["possessivi"]
}
```
- `id`: **univoco in tutta l'app**, minuscolo con trattini, stabile. Non va mai cambiato: esercizi e progressi lo usano come riferimento.
- Ogni scheda deve avere **almeno un blocco `italiano`**.
- Markdown ammesso: `**grassetto**`, `*corsivo*` (si usa per le parole francesi), `~~barrato~~`, elenchi con `- ` a inizio riga, paragrafi separati da una riga vuota.
- Nelle tabelle, ogni riga deve avere lo stesso numero di celle delle intestazioni.
- `vedi`: id di altre schede collegate (devono esistere).
- Prima di creare una scheda, cerca se l'argomento esiste già (anche in un modulo di integrazione). Se esiste, **aggiungi** blocchi o esempi a quella scheda invece di duplicarla.

### 2.2 Lessico
```json
{ "id": "v-la-boulangerie", "fr": "la boulangerie", "it": "la panetteria", "cat": "nome", "genere": "f", "livello": "A1", "nota": "facoltativa" }
```
- `id`: `v-` + francese senza accenti, minuscolo, con trattini. Univoco; se esiste già una voce uguale in un altro modulo, **non duplicarla**.
- `fr`: con l'articolo per i nomi (`le`, `la`, `l'`, `les`, `un`, `une`). Per i nomi con `l'` o `les` aggiungi il genere tra parentesi: `l'orage (m.)`. Maschile e femminile degli aggettivi si scrivono `paresseux / paresseuse`.
- `cat`: `nome`, `verbo`, `espressione`, `parola`.
- `livello`: stima (A1/A2/B1). Per orientarsi si può consultare FLELex (cental.uclouvain.be/flelex), che riporta la frequenza delle parole nei manuali per livello.
- `nota`: falsi amici, registro, plurali irregolari, costruzioni.
- Le parole del lessico diventano automaticamente carte di ripasso (italiano → francese).

### 2.3 Esercizi
Campi comuni:
- `id`: `<id modulo>-<numero a due cifre>` (es. `L10-07`). Si **aggiungono in coda**: mai rinumerare o riusare un id (i progressi dello studente sono legati all'id).
- `tipo`: uno dei tipi qui sotto.
- `tag`: elenco di id di schede di teoria (almeno uno). Servono per aprire la teoria dall'esercizio, per filtrare per argomento e per la padronanza.
- `spiegazione` (facoltativa, markdown): appare dopo la risposta. Va scritta quando l'errore è prevedibile, soprattutto se nasce dal confronto con l'italiano.
- `aiuto` (facoltativo): suggerimento mostrato dopo il primo errore, prima della soluzione. Non deve rivelare la risposta.
- `it` (facoltativo): traduzione italiana della frase, mostrata dopo la risposta.

| tipo | Campi obbligatori | Note |
|---|---|---|
| `completa` | `testo` con **un solo** `___`, `risposte` | L'infinito o il suggerimento tra parentesi nel testo: `Nous ___ (manger)…`. Con `opzioni` diventa a scelta. |
| `scelta` | `testo`, `opzioni`, `risposte` (1 elemento, presente tra le opzioni) | 2–4 opzioni plausibili. |
| `errore` | come `scelta` | «Quale frase è corretta?»: le opzioni sono frasi intere. |
| `trasforma` | `consegna`, `testo`, `risposte` | Frase francese da trasformare (negativa, pronome, altro tempo…). |
| `traduci` | `testo` (italiano), `risposte` | Elenca **tutte** le traduzioni corrette ragionevoli. |
| `ordina` | `risposte` (1 frase), `it` | Le parole si mescolano dividendo la frase sugli spazi. |
| `abbina` | `coppie` (≥ 3), `consegna` | `[["francese", "italiano"], …]`. |
| `ascolta` | `testo`, `risposte`, `it` | Dettato: l'app legge `testo` con una delle tre voci registrate (o con la voce del dispositivo). Correzione graduata: punteggiatura ignorata, «quasi giusto» con pochi errori. |
| `suoni` | `opzioni` (2–3 parole), `significati` (uno per opzione), `spiegazione`, `it` | L'app ne pronuncia una a caso con voci diverse. `spiegazione`: come si distinguono i suoni, con il confronto con l'italiano. |
| `scrivi` | `consegna`, `spunti` (elenco) | Scrittura libera: non è corretta dall'app ma copiata per Claude. Non entra nel ripasso. |

Regole per `risposte`:
- La prima risposta è quella mostrata come soluzione.
- Il confronto ignora maiuscole, spazi doppi, punto finale, apostrofi tipografici e lo spazio prima di `? ! : ;`. Non serve quindi duplicare le varianti per questi aspetti.
- Gli accenti contano: una risposta giusta a parte gli accenti vale «quasi giusta».
- Aggiungi varianti reali: maschile/femminile (`sommes allés`, `sommes allées`), `nous`/`on`, `tu`/`vous` se la consegna non lo specifica, sinonimi comuni.

Esempio:
```json
{ "id": "L10-03", "tipo": "completa", "tag": ["passe-compose"],
  "testo": "Hier, elles ___ (partir) tôt.", "risposte": ["sont parties"],
  "aiuto": "Verbo di movimento.", "spiegazione": "*partir* vuole **être**: il participio si accorda con *elles*.",
  "it": "Ieri sono partite presto." }
```

### 2.4 Verbi
Le coniugazioni non si scrivono a mano: si aggiunge il verbo al dizionario `V` di `tools/genera_verbi.py` (traduzione, ausiliare, participio, presente se irregolare, radice del futuro se irregolare) e a `LESSON` (il modulo in cui compare), poi:
```
python3 tools/genera_verbi.py prova nouveauverbe   # controlla le forme
python3 tools/genera_verbi.py                      # riscrive content/verbi.json
```
Se il generatore non è disponibile, una voce di `verbi.json` ha questa forma (sei persone per tempo, `s` = soggetto mostrato, `f` = forma da scrivere, `alt` = varianti accettate):
```json
"finir": { "it": "finire", "aux": "avoir", "pp": "fini", "lesson": "L1",
  "t": { "pres": [{ "s": "je", "f": "finis", "alt": [] }, …], "imp": […], "pc": [{ "s": "j'", "f": "ai fini", "alt": [] }, …], "fut": […], "cond": […] } }
```

Per ogni verbo l'app crea carte di coniugazione per i tempi la cui scheda di teoria è disponibile. Ogni tempo in `verbi.json` è collegato a una scheda (`presente-er`, `imparfait`, `passe-compose`, `futur-simple`, `condizionale`): per un tempo nuovo (es. il subjonctif) servono la scheda di teoria e la voce in `TEORIA`/`NOMI` del generatore.

### 2.5 Audio (automatico)
L'audio non si scrive a mano. A ogni modifica di `content/` su `main`, la procedura GitHub **Audio** (`.github/workflows/audio.yml`):
1. elenca tutti i testi che l'app pronuncia con `node tools/audio/elenca.mjs` (le regole stanno in `js/testi.js`, usato anche dall'app);
2. genera con Piper solo gli MP3 mancanti in `audio/<voce>/<impronta>.mp3`, elimina quelli non più usati e aggiorna `audio/indice.json`;
3. salva il risultato su `main` con un commit «Audio: aggiornato con Piper».

Voci: **siwis** (principale, per tutto); **siwis, upmc-0 (donna), upmc-1 (uomo)** alternate per dettati (`ascolta`) e coppie di suoni (`suoni`). L'app usa l'MP3 quando esiste e la voce del dispositivo altrimenti.
Conseguenze pratiche per chi scrive i contenuti:
- dopo aver pubblicato un modulo, l'audio arriva da solo in pochi minuti; prima di modificare di nuovo il repository conviene aggiornare la copia locale (`git pull`), perché la procedura aggiunge un commit;
- le frasi vengono lette così come sono scritte: punteggiatura e accenti corretti contano anche per la pronuncia;
- per aggiungere un nuovo tipo di testo da pronunciare si modifica `testiDaLeggere` in `js/testi.js`.

---

## 3. Procedura «nuova lezione»

Quando lo studente scrive «nuova lezione» o aggiunge un file `A2Lxx Paolo.pptx` o `B1Lxx Paolo.pptx` al progetto:

1. **Leggi** la lezione dal progetto e annota: argomenti di grammatica, lessico, testi, attività e compiti.
2. **Confronta con l'esistente**: leggi l'inventario (`docs/INVENTARIO.md` nel repository, copiato nel progetto come `claude/app-inventario.md`), che elenca schede, parole, verbi, ultimo id di esercizio di ogni modulo e l'`indice.json` attuale. Non duplicare: se un argomento esiste, arricchisci la scheda esistente; se una parola esiste, non aggiungerla di nuovo.
3. **Scrivi il modulo** `moduli/Lxx.json`:
   - schede di teoria per gli argomenti nuovi, sempre con il blocco `italiano`;
   - tutto il lessico nuovo della lezione, con traduzione e note;
   - 8–15 esercizi per ogni argomento, di tipi diversi, con frasi **originali** sul tema della lezione (non copiare testi o canzoni delle slide: riscrivi frasi tue);
   - almeno un dettato (`ascolta`) e, se la lezione ha dei compiti scritti, un esercizio `scrivi` che li riprenda;
   - esercizi che **riusano il lessico delle lezioni precedenti** e mescolano argomenti già visti (ripasso misto).
4. **Integrazioni**: se la lezione presuppone argomenti mai spiegati, crea o completa un modulo `INT-…`.
5. **Verbi**: aggiungi a `tools/genera_verbi.py` i verbi nuovi e rigenera `verbi.json`.
6. **Aggiorna `indice.json`**: nuovo modulo nella posizione cronologica giusta, nuova `versione`.
7. **Valida**: `node tools/valida.mjs` deve terminare con `OK`. Poi `python3 tools/inventario.py` per aggiornare l'inventario.
8. **Audio**: non serve fare nulla, la procedura GitHub lo genera dopo la pubblicazione (vedi 2.5).
9. **Consegna** i file nuovi o modificati, ricorda allo studente come pubblicarli (vedi README) e aggiorna nel progetto `claude/app-inventario.md`.

**Dove trovare i file.** Il codice e i contenuti stanno nel repository GitHub **`smokingweb/croissant`** (pubblico), pubblicato con GitHub Pages su https://smokingweb.github.io/croissant/. Decisione dello studente: gli aggiornamenti si pubblicano **direttamente su `main`** (niente pull request), dopo validazione e test; a ogni modifica si aggiorna la `VERSION` in `sw.js` e si mandano allo studente le schermate dei casi cambiati. Se il repository è pubblico (o se GitHub è collegato), clonalo per lavorare sui file reali e lanciare validatore e generatori. Se non è raggiungibile, lavora dall'inventario e da queste linee guida, chiedi allo studente di allegare i file che servono (es. `indice.json`) e consegna i JSON completi.

### Segnalazioni dallo studente
Lo studente può incollare le «segnalazioni» raccolte nell'app (formato `- [ex:L1-07] testo`). Per ognuna: trova l'esercizio per id, correggilo (di solito aggiungendo una risposta accettata o chiarendo la consegna) senza cambiare l'id, rivalida e consegna.

### Correzione della scrittura libera
I testi copiati dall'app con «Copia per la correzione con Claude» vanno corretti così: testo corretto, elenco degli errori con spiegazione in italiano e confronto con l'italiano, argomento di grammatica per ogni errore (usando i titoli delle schede quando esistono).

---

## 4. Qualità dei contenuti

- Francese standard, corretto, con la punteggiatura francese (spazio prima di `? ! : ;` nelle frasi intere).
- Frasi brevi e naturali, adatte al livello; niente parole sopra il livello senza traduzione.
- Le spiegazioni sono in italiano, brevi, con esempi.
- Non inventare dati di fatto: statistiche e informazioni culturali solo se verificate.
- Controlla ogni risposta accettata: un esercizio con una soluzione sbagliata insegna l'errore.
