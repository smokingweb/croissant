# Croissant — Mon cours de français

Web app installabile (PWA) per studiare il francese: teoria con confronto con l'italiano, esercizi di molti tipi, lessico con ricerca, coniugatore e ripasso programmato. Funziona offline e non dipende da servizi esterni.

Indirizzo dell'app: **https://smokingweb.github.io/croissant/**

## Pubblicarla su GitHub Pages (gratis)

1. Crea un account su github.com, se non ce l'hai.
2. Crea un repository nuovo, per esempio `francese` (va bene anche privato con un piano a pagamento; con l'account gratuito il repository deve essere pubblico perché Pages funzioni).
3. Carica **il contenuto di questa cartella** (index.html, css, js, content, icons, sw.js, manifest.webmanifest…): pulsante «Add file» → «Upload files», trascina tutto e conferma con «Commit changes».
4. Vai in **Settings → Pages**: in «Build and deployment» scegli *Deploy from a branch*, ramo `main`, cartella `/ (root)`, poi «Save».
5. Dopo un minuto l'app è online all'indirizzo `https://<tuo-utente>.github.io/francese/`.

### Installarla sul telefono
- **iPhone/iPad (Safari)**: apri l'indirizzo → pulsante Condividi → «Aggiungi alla schermata Home».
- **Android (Chrome)**: menu ⋮ → «Installa app».
- **Computer (Chrome/Edge)**: icona di installazione nella barra degli indirizzi.

### Aggiornare i contenuti
Di solito è Claude a pubblicare direttamente su `main` (vedi `docs/LINEE-GUIDA.md`). Se invece ti consegna dei file da caricare a mano, ognuno va nella sua cartella dentro `content/` (`teoria/`, `lezioni/`, oppure direttamente `content/` per `indice.json`, `lessico.json` e `verbi.json`): «Add file» → «Upload files».

L'app scarica i contenuti nuovi alla prima apertura con connessione e mostra le lezioni nuove nella schermata Oggi.

## Progressi e dispositivi
I progressi restano sul dispositivo. Per passare a un altro dispositivo: Progressi → Impostazioni e backup → «Esporta i progressi», poi «Importa i progressi…» sull'altro.

## Per chi scrive i contenuti
Vedi `docs/LINEE-GUIDA.md`. Prima di pubblicare: `node tools/valida.mjs`.

## Struttura
- `index.html`, `css/app.css`: interfaccia (stile Apple HIG)
- `js/`: motore (ripasso FSRS, player degli esercizi, schermate, ricerca)
- `content/`: tutti i contenuti in JSON — `teoria/` (grammatica per argomento, con esercizi), `lezioni/` (percorsi delle lezioni), `lessico.json`, `verbi.json`
- `sw.js`, `manifest.webmanifest`, `icons/`: funzionamento offline e installazione
