# Linee guida per i contenuti dell'app «Croissant»

Documento di riferimento per Claude (e per chiunque scriva contenuti). L'app è un **motore** che legge file JSON: per arricchirla si aggiungono o modificano solo i file in `content/`. Il codice in `js/` non va toccato per aggiungere lezioni.

Lo studente è **italiano**: ogni spiegazione di grammatica, lessico o falsi amici si confronta **con l'italiano, mai con l'inglese**.

---

## 1. Principio: grammatica, lessico e lezioni sono separati

- La **teoria** è un catalogo **per argomento** (aree: verbi, pronomi, nomi, avverbi, frase, comunicare, pronuncia, falsi amici). Ogni argomento ha **una sola scheda**, che si arricchisce nel tempo, con i suoi esercizi.
- Il **lessico** è unico: ogni parola ha un **tema** (cibo, emozioni, diritti…) e ricorda da quale lezione viene.
- Le **lezioni** sono **percorsi**: metadati più i collegamenti alla grammatica *spiegata* e *usata* in classe. Esercizi e parole indicano la lezione da cui vengono con il campo `lezione`.

Così grammatica, esercizi e lessico restano validi anche quando il ciclo di lezioni sarà finito: le lezioni si possono ignorare o usare come spunti.

## 2. Struttura dei file

```
content/
  indice.json            versione, elenco delle aree e delle lezioni (in ordine)
  teoria/<area>.json     schede ed esercizi di un'area (verbi, pronomi, nomi, avverbi, frase, comunicare, pronuncia, falsi-amici)
  lezioni/<id>.json      una lezione: metadati + grammatica spiegata / usata
  lessico.json           temi + tutte le voci di lessico
  verbi.json             coniugazioni (generate da tools/genera_verbi.py)
  risorse.json           link esterni per livello
tools/valida.mjs         validatore: va eseguito prima di ogni pubblicazione
tools/genera_verbi.py    generatore delle coniugazioni
tools/inventario.py      genera docs/INVENTARIO.md
```

### indice.json
```json
{
  "versione": "2026-12-04.1", "aggiornato": "2026-12-04",
  "aree": [ { "id": "verbi", "titolo": "Verbi e tempi", "file": "teoria/verbi.json" } ],
  "lezioni": [ { "id": "L10", "file": "lezioni/L10.json", "titolo": "…", "livello": "A2", "data": "2026-12-04" } ],
  "lessico": "lessico.json", "verbi": "verbi.json", "risorse": "risorse.json"
}
```
- L'**ordine delle lezioni** è cronologico ed è l'ordine in cui l'app introduce gli elementi nuovi nel ripasso. Gli esercizi senza lezione entrano dopo.
- A ogni aggiornamento cambiano `versione` (data + numero progressivo) e `aggiornato`.

### Una lezione (`lezioni/L10.json`)
```json
{ "id": "L10", "titolo": "Avverbi e L'Étranger di Camus", "livello": "A2", "fonte": "A2L10 Paolo.pptx", "data": "2026-12-04",
  "temi": ["avverbi di modo", "letteratura"], "descrizione": "Una o due frasi.",
  "grammatica": {
    "spiegata": ["avverbi-tempo", "avverbi-maniera"],
    "usata": [ { "id": "futur-simple", "esempio": "Je prendrai l'autobus à deux heures" } ] } }
```
- `id`: `L` + numero per le lezioni A2 (`A2Lxx Paolo.pptx`); `B1L` + numero per quelle B1 (`B1Lxx Paolo.pptx`), perché la numerazione riparte; `SP` = parole sparse.
- `spiegata`: schede che la lezione **spiega esplicitamente** (slide di grammatica). Queste schede sono «aperte»: i loro esercizi entrano subito nel ripasso.
- `usata`: schede che compaiono **nei testi** della lezione senza essere spiegate, con un breve esempio tratto dalla lezione (massimo una riga; mai testi di canzoni). Se la scheda non è spiegata altrove, l'app la mostra «da leggere» e ne aggiunge gli esercizi al ripasso dopo la lettura.
- Una scheda è aperta se è `spiegata` in almeno una lezione, se lo studente l'ha letta o se ne ha già iniziato gli esercizi.

### Un'area (`teoria/<area>.json`)
```json
{ "id": "verbi", "titolo": "Verbi e tempi", "descrizione": "…", "schede": [ … ], "esercizi": [ … ] }
```
Le schede sono in **ordine didattico** (non per lezione). Ogni esercizio sta nel file dell'area del suo **primo tag**.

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
- `vedi`: id di altre schede collegate (devono esistere). Basta scrivere i rimandi principali: l'app aggiunge da sola in «Vedi anche» i rimandi inversi (le schede che rimandano a questa) e le schede che compaiono insieme negli stessi esercizi. Il validatore avvisa se una scheda non ha nessun collegamento.
- Prima di creare una scheda, cerca se l'argomento esiste già (inventario o `teoria/*.json`). Se esiste, **aggiungi** blocchi o esempi a quella scheda invece di duplicarla.
- Una scheda nuova va nell'area giusta, nella posizione didattica giusta.

### 2.2 Lessico (`lessico.json`)
```json
{ "id": "v-la-boulangerie", "fr": "la boulangerie", "it": "la panetteria", "cat": "nome", "genere": "f", "livello": "A1",
  "nota": "facoltativa", "tema": "lavoro", "lezione": "L5", "cerca": "facoltativo" }
```
- `id`: `v-` + francese senza accenti, minuscolo, con trattini. Univoco: se la parola esiste già, **non duplicarla**.
- `fr`: con l'articolo per i nomi (`le`, `la`, `l'`, `les`, `un`, `une`). Per i nomi con `l'` o `les` aggiungi il genere tra parentesi: `l'orage (m.)`. Maschile e femminile degli aggettivi: `paresseux / paresseuse`.
- `cat`: `nome`, `verbo`, `parola` (aggettivi, avverbi, parole grammaticali), `espressione`.
- `tema`: uno dei temi elencati in `temi` all'inizio del file. Se nessuno va bene se ne può aggiungere uno nuovo, ma con parsimonia.
- `lezione`: la lezione da cui viene la parola (facoltativo).
- `livello`: stima (A1/A2/B1). Per orientarsi: FLELex (cental.uclouvain.be/flelex).
- `nota`: solo quando serve **a un italiano**: falsi amici, preposizione diversa, genere diverso, registro, plurale irregolare.
- `cerca`: la parola da cercare nei dizionari quando la voce è un'espressione (`avoir peur de` → `peur`). Per le parole semplici non serve: l'app toglie articoli, note e femminile.
- Nella scheda della parola l'app mostra in automatico: le frasi dell'app che la contengono, il ripasso dello studente e due link fissi al **Larousse** (francese-italiano e francese). Non si scrivono definizioni o esempi in più nel lessico: per approfondire ci sono i dizionari.
- Le parole del lessico diventano automaticamente carte di ripasso (italiano → francese).

### 2.2.1 Banca lessicale (`dati/`)
Una banca lessicale locale, ricavata da fonti aperte, serve a **consultare** e **controllare** le parole senza cercarle in internet:
- `dati/lessico-base.json` (CC BY-SA 4.0): circa 16.600 lemmi frequenti e 14.600 espressioni con categoria, genere, forme, frequenza (Lexique 3.83), pronuncia IPA, traduzioni italiane, sinonimi e contrari (Wiktionnaire tramite Wiktextract), più l'elenco di tutte le forme scritte di Lexique;
- `dati/livelli-flelex.json` (CC BY-NC-SA 4.0, file separato per la licenza): livello del Quadro europeo secondo FLELex. Indica in quale livello di manuale compare una parola, non quanto è utile: va usato come indizio, non come verità;
- `dati/RAPPORTO.md`: numeri ed esempi dell'ultima costruzione.

Uso:
- prima di aggiungere parole al lessico: `python3 tools/lessico/cerca.py parola1 parola2…` (genere, forme, traduzioni, sinonimi, livello);
- il validatore confronta in automatico il lessico dell'app con la banca: genere dei nomi diverso da Lexique, parole che Lexique non conosce (refuso o parola rara). Sono avvisi: vanno letti e decisi caso per caso;
- i sinonimi vengono dal Wiktionnaire e sono filtrati (solo significato principale, registro neutro, frequenti), ma alcuni familiari non sono etichettati (es. *faucher* per *voler*): controllarli prima di usarli negli esercizi.

La banca si ricostruisce da sola il primo del mese (procedura GitHub **Lessico**, script `tools/lessico/costruisci.py`), o a mano da GitHub → Actions → Lessico → Run workflow.

### 2.3 Esercizi
Campi comuni:
- `id`: per gli esercizi di una lezione `<id lezione>-<numero>` (es. `L10-07`); per quelli di sola grammatica `G-<argomento>-<numero>` (es. `G-gerondif-03`). Mai rinumerare o riusare un id (i progressi dello studente sono legati all'id). Gli id esistenti con prefisso `INT-…` restano così.
- `lezione` (facoltativo): la lezione da cui viene l'esercizio. Serve per «Esercizi della lezione».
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
| `suoni` | `opzioni` (2–3 parole), `significati` (uno per opzione), `spiegazione`, `it` | L'app ne pronuncia una a caso, sempre con la voce principale. `spiegazione`: come si distinguono i suoni, con il confronto con l'italiano. |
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
Le coniugazioni non si scrivono a mano: si aggiunge il verbo al dizionario `V` di `tools/genera_verbi.py` (traduzione, ausiliare, participio, presente se irregolare, radice del futuro se irregolare) e a `LESSON` (la lezione in cui compare), poi:
```
python3 tools/genera_verbi.py prova nouveauverbe   # controlla le forme
python3 tools/genera_verbi.py                      # riscrive content/verbi.json
```
Se il generatore non è disponibile, una voce di `verbi.json` ha questa forma (sei persone per tempo, `s` = soggetto mostrato, `f` = forma da scrivere, `alt` = varianti accettate):
```json
"finir": { "it": "finire", "aux": "avoir", "pp": "fini", "lesson": "L1",
  "t": { "pres": [{ "s": "je", "f": "finis", "alt": [] }, …], "imp": […], "pc": [{ "s": "j'", "f": "ai fini", "alt": [] }, …], "fut": […], "cond": […] } }
```

Per ogni verbo l'app crea carte di coniugazione per i tempi la cui scheda di teoria è aperta. Ogni tempo in `verbi.json` è collegato a una scheda (`presente-er`, `imparfait`, `passe-compose`, `futur-simple`, `condizionale`): per un tempo nuovo (es. il subjonctif) servono la scheda di teoria e la voce in `TEORIA`/`NOMI` del generatore.

### 2.5 Audio (automatico)
L'audio non si scrive a mano. A ogni modifica di `content/` su `main`, la procedura GitHub **Audio** (`.github/workflows/audio.yml`):
1. elenca tutti i testi che l'app pronuncia con `node tools/audio/elenca.mjs` (le regole stanno in `js/testi.js`, usato anche dall'app);
2. genera con Piper solo gli MP3 mancanti in `audio/<voce>/<impronta>.mp3`, elimina quelli non più usati e aggiorna `audio/indice.json`;
3. salva il risultato su `main` con un commit «Audio: aggiornato con Piper».

Voci: **siwis** (principale, per tutto, anche per le coppie di suoni `suoni`); **siwis, upmc-0 (donna), upmc-1 (uomo)** alternate solo nei dettati (`ascolta`). Le voci UPMC distinguono male alcune vocali nasali (*on / an*): per questo non si usano negli esercizi sui suoni. L'app usa l'MP3 quando esiste e la voce del dispositivo altrimenti.
Conseguenze pratiche per chi scrive i contenuti:
- dopo aver pubblicato una lezione, l'audio arriva da solo in pochi minuti; prima di modificare di nuovo il repository conviene aggiornare la copia locale (`git pull`), perché la procedura aggiunge un commit;
- le frasi vengono lette così come sono scritte: punteggiatura e accenti corretti contano anche per la pronuncia;
- per aggiungere un nuovo tipo di testo da pronunciare si modifica `testiDaLeggere` in `js/testi.js`.

---

## 3. Procedura «nuova lezione»

Quando lo studente scrive «nuova lezione» o aggiunge un file `A2Lxx Paolo.pptx` o `B1Lxx Paolo.pptx` al progetto:

1. **Leggi** la lezione e annota: grammatica spiegata nelle slide, grammatica **usata** nei testi ma non spiegata, lessico, testi, attività e compiti. Anche una lezione «senza grammatica» ne usa sempre: cercala (domande con inversione, gérondif, pronomi, tempi…).
2. **Confronta con l'esistente** con l'inventario (`docs/INVENTARIO.md`, copiato nel progetto come `claude/app-inventario.md`): schede per area, lezioni, lessico per tema, verbi, ultimo numero di esercizio per prefisso.
3. **Grammatica**:
   - argomento già presente → arricchisci la scheda esistente (blocchi, esempi) e aggiungi esercizi;
   - argomento nuovo → nuova scheda nell'area giusta, sempre con il blocco `italiano`, più 8–10 esercizi `G-…` o `Lxx-…`;
   - argomento solo usato e non ancora presente → crea comunque la scheda: lo studente la troverà «da leggere».
4. **Lezione** `lezioni/Lxx.json`: metadati, `spiegata`, `usata` con un esempio breve per ciascuna.
5. **Lessico**: tutte le parole nuove in `lessico.json`, con `tema`, `lezione` e, per le espressioni, `cerca`. Note solo dove servono a un italiano. Consulta prima la banca lessicale (`tools/lessico/cerca.py`, vedi 2.2.1) per genere, forme e traduzioni.
6. **Esercizi sul tema** della lezione (con `lezione`): frasi **originali** (non copiare testi o canzoni delle slide), almeno un dettato (`ascolta`), un esercizio `scrivi` se la lezione ha compiti scritti, e qualche esercizio che riusa lessico e grammatica delle lezioni precedenti.
7. **Verbi**: aggiungi a `tools/genera_verbi.py` i verbi nuovi (con la lezione) e rigenera `verbi.json`.
8. **Indice**: lezione nella posizione cronologica giusta, nuova `versione`.
9. **Valida** con `node tools/valida.mjs` (deve dire `OK`) e, se possibile, prova l'app con `python3 tools/prova_app.py` (serve Playwright); poi `python3 tools/inventario.py`. Dopo la pubblicazione GitHub ripete entrambi i controlli (procedura **Controlli**): se il commit risulta con una croce rossa, leggere il log e correggere.
10. **Audio**: automatico dopo la pubblicazione (vedi 2.5).
11. **Pubblica** e aggiorna nel progetto `claude/app-inventario.md` (e queste linee guida, se cambiano).

**Dove trovare i file.** Il codice e i contenuti stanno nel repository GitHub **`smokingweb/croissant`** (pubblico), pubblicato con GitHub Pages su https://smokingweb.github.io/croissant/. Decisione dello studente: gli aggiornamenti si pubblicano **direttamente su `main`** (niente pull request), dopo validazione e test; a ogni modifica si aggiorna la `VERSION` in `sw.js` e si mandano allo studente le schermate dei casi cambiati. Clona il repository per lavorare sui file reali e lanciare validatore e generatori. Se non è raggiungibile, lavora dall'inventario e da queste linee guida, chiedi allo studente di allegare i file che servono e consegna i JSON completi.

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
