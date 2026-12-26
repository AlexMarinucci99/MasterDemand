# MasterDemand

**Local-first manufacturing planning · IT/EN controls · MIT · v0.4.1**

[Apri MasterDemand](https://alexmarinucci99.github.io/MasterDemand/) · [Scarica i sorgenti](https://github.com/AlexMarinucci99/MasterDemand/archive/refs/heads/main.zip)

Open `index.html` in a modern browser. No installation, account, API key, server or build step. Explore synthetic data, compare forecast snapshots, estimate deviations and simulate a simple capacity-constrained production mix. This is a decision-support prototype. Validate inputs and assumptions before using results.


## Versione 0.4.1

La gestione dei lotti decimali e delle scorte distingue gli arrotondamenti dai fabbisogni reali. La demo di magazzino riporta il saldo tra mesi consecutivi. Il ripristino dei piani conserva anche le quantità molto piccole. Il riepilogo per il modello locale segue il mese e il metodo selezionati in Mix linee e rispetta i filtri di Storico.

Su GitHub Pages apri il sito online e attendi il primo caricamento completo. Dal menu del browser puoi installarlo se supportato. Chiudi le vecchie schede per attivare gli aggiornamenti. La cache include solo i file statici dell'app. L'uso offline dipende dalla disponibilità della cache e dal browser. Dal menu **•••** puoi cambiare tema e lingua. Navigazione e comandi principali sono disponibili in italiano e inglese. Alcuni testi tecnici, esportazioni, guide e avvisi rimangono in italiano.

### Salvataggio, diagnosi e magazzino

- **Piani** salva nel browser con IndexedDB oppure scarica una copia `.mdplan`. Per riaprire un file inserisci prima la frase e poi scegli il file. La copia contiene dati, filtri, soglie, impostazioni e scenari. AES-GCM e PBKDF2 tramite Web Crypto. La frase persa non è recuperabile. Prima di chiudere verifica il ripristino di un file. Per dati sensibili preferisci un’origine locale dedicata. L’archiviazione sul sito può essere condivisa con altre pagine della stessa origine.
- **Diagnosi** evidenzia i primi cinque contributi all’errore assoluto e le linee con minimi scoperti. Il modello facoltativo riceve il riepilogo aggregato mostrato in anteprima.
- **Magazzino** calcola apertura + `arrivi` − piano simulato per articolo. `scorta` specifica l’apertura del mese e prevale sul saldo precedente. Un mese mancante interrompe il riporto. Un saldo negativo è arretrato. `scorta_min` e arrivi omessi valgono zero. Il fabbisogno è la differenza positiva tra scorta minima e saldo. Anticipo in mesi da `lead_time` o `lag`. Ogni suggerimento assume che i precedenti siano ancora senza ordine. Non sommare i fabbisogni mensili. Il saldo usa il piano richiesto, senza vincoli di capacità.
- **Costi** confronta il totale delle stime e dei `costo_reale` osservati in euro per articolo e mese, limitandosi alle coppie disponibili. Verifica che il costo copra le stesse componenti della stima, con identici periodo, valuta e perimetro.
- **Mix linee** gestisce un mese e fino a 100 articoli. Per una linea alternativa compila `alt_macchina`, `alt_velocita`, `alt_oee`. Il campo facoltativo `alt_setup` esprime minuti e, se manca, si usa `setup`. Dalla vista **Capacità → Ore per linea e mese** puoi impostare la disponibilità anche delle alternative. Il filtro macchina seleziona la linea primaria.

### Come leggere il piano tra linee

Apri **Mix linee**, scegli il mese e confronta i due metodi. Entrambi applicano il limite di materiale una volta sola per articolo, con lo stesso GP unitario su entrambe le linee. La prima priorità è ridurre la somma delle unità mancanti rispetto ai minimi sugli ordini. A parità di copertura si preferisce il GP maggiore.

1. **Lotti e setup** è il metodo predefinito. Ogni linea usata per un articolo paga un attrezzaggio. Le quantità rispettano il multiplo `lotto`, con valore 1 se assente o zero. I lotti non possono superare il limite di materiale o il maggiore fra piano e minimo ordini. Il programma cerca tutte le combinazioni se le rotte sono al massimo 20 e il prodotto dei conteggi possibili è al massimo 60.000. Altrimenti confronta sette piani euristici. Il metodo usato è indicato nel risultato.
2. **Continuo** usa il simplesso e ammette frazioni senza costi di tempo per setup. È un riferimento ottimistico per le quantità coperte. Se i due piani coprono quantità diverse, non interpretare lo scarto di GP come un costo.
3. **Sequenza per linea** usa minuti relativi a partire da zero, attrezzaggio incluso, con linee indipendenti e precedenza agli articoli con minimo positivo. Il CSV riporta anche le alternative inutilizzate. Minimo e deficit sono scritti una sola volta per articolo. Il piano non include turni, calendari, operatori condivisi, precedenze tecnologiche o setup dipendenti dalla sequenza.
- **Previsioni** riserva anche l’ultimo mese disponibile per un confronto indipendente della regola di selezione contro l'ultimo consumo conosciuto. Richiede sei mesi consecutivi precedenti. Il modello per le previsioni future considera poi anche il mese riservato. Un singolo mese di prova non dimostra superiorità.

### SAP e altri ERP

Usa un export JSON completo con gli stessi nomi delle colonne del CSV. Sono accettati array, `value` di OData v4 e `d.results` di v2. Le pagine parziali segnalate vengono rifiutate. Per campi diversi crea un file privato di mappatura JSON con coppie come `"articolo": "Material"`, includendo tutte le chiavi obbligatorie. Il convertitore copia solo le colonne indicate. Il servizio a monte deve già fornire dati mensili, unità coerenti e mesi AAAA-MM. Non usare dati aziendali nel repository.

```sh
python3 erp.py --file /percorso/export.json --mapping /percorso/campi.json --out /percorso/piano.json
python3 erp.py --url "https://esempio.invalid/odata/MonthlyPlan" --bearer --mapping /percorso/campi.json --out /percorso/nuovo.json
```

Sostituisci l’indirizzo dimostrativo solo con un endpoint HTTPS autorizzato. Il token si inserisce al prompt. Un'unica lettura GET, senza scritture verso SAP. Apri il JSON risultante con **Importa** per validarlo. Verifica quantità, duplicati, resi, storni, inclusione degli ordini nel piano, origine del GP e disponibilità del piano al momento dell’acquisto insieme ai referenti prima di usare i risultati.

## Computer e collaborazione facoltativa

Per aprire l'app in locale basta estrarre il progetto. Per i servizi aggiuntivi usa Python 3.10+ dalla cartella estratta.

```sh
python3 desktop.py --browser
```

Il comando avvia un server locale su `http://127.0.0.1:8751/` e apre il browser. Con `--serve` apre solo il servizio. Senza argomenti avvia una finestra Linux tramite PyGObject, GTK 3 e WebKit2 4.1 dove disponibili. Su Windows e macOS usa il browser. Tieni il terminale aperto. Arresta il servizio con Ctrl+C. Se cambi porta, profilo o indirizzo, anche i salvataggi del browser cambiano. Fai prima un backup cifrato.

Per sincronizzare tra profili sulla stessa macchina apri la stessa URL in entrambi. Nel menu **••• → Sincronizza versioni** usa la chiave temporanea mostrata nel terminale, un nome di spazio senza dati riservati e una frase condivisa di almeno 12 caratteri. Scegli **Invia versione** sul primo profilo e **Scarica ultima** sul secondo. Tutti i dati della sessione vengono cifrati nel browser. Il servizio mantiene l’ultima copia in `~/.local/share/MasterDemand/versions.sqlite`. Nome dello spazio e revisione restano leggibili. La chiave temporanea autorizza l’intero servizio, quindi condividila solo con persone di fiducia e tramite un canale privato. Conserva la frase separatamente.

Per due dispositivi, se hai già accesso SSH al computer che esegue il servizio, apri dal secondo un tunnel privato con `ssh -N -L 127.0.0.1:8751:127.0.0.1:8751 utente@computer`. Apri lo stesso indirizzo locale sul secondo dispositivo. Evita l’esposizione pubblica del server. In alternativa trasferisci un backup cifrato. Ogni aggiornamento è manuale e richiede la revisione corrente. In caso di conflitto, esporta prima una copia locale, poi scarica quella aggiornata e riconcilia le modifiche a mano. Le modifiche concorrenti richiedono una verifica manuale. Chi conosce la chiave temporanea ha accesso al servizio, senza ruoli separati.

**Storico condiviso** è facoltativo. A ogni invio puoi spuntare **Archivia anche questa versione**. Il servizio conserva in SQLite fino a cinque copie cifrate per spazio oltre alla versione corrente. La sesta sostituisce la copia archiviata più vecchia. I normali invii non cancellano le copie archiviate. Data, ora UTC, spazio e numeri di versione rimangono leggibili. Per rivedere una copia apri **Storico condiviso → Cerca versioni** e usa la frase originale. La copia si apre localmente. Prima di pubblicarla come aggiornamento conserva un backup, scarica la versione più recente e poi riapri la copia storica. Una revisione superata viene respinta dal server.

**••• → Modello locale** mostra il testo prima dell’invio. Usa un’istanza locale di Ollama, con cloud disabilitato, e un modello già presente. Premi **Cerca modelli installati** e scegli un modello di generazione. L’elenco esclude le voci contrassegnate come remote e i nomi contenenti “cloud”. Controlla comunque la configurazione di Ollama. Il servizio inoltra la domanda e il testo mostrato a `127.0.0.1:11434` solo su richiesta. Limite di 16.000 caratteri inclusa domanda. Controlla configurazione, riservatezza, provenienza e correttezza dei risultati. Nessun modello incluso.


## Prova in due minuti

1. Scarica lo ZIP del repository, estrai l’intera cartella e apri `index.html`. Il caricamento iniziale usa solo dati sintetici.
2. Nella panoramica confronta bias e WAPE. Nella demo il bias è circa −0,35% e il WAPE circa 17,99%. Gli scarti opposti si compensano solo nel primo indicatore.
3. Passa dal piano finale allo storico, seleziona un lag e prova una variazione del 10%. La scheda con le tre versioni mantiene invariati i piani originali.
4. Scegli **Articoli** per vedere le priorità di costo. In **Capacità** modifica le ore disponibili e apri una riga per esaminare le assegnazioni.
5. In **Previsioni** confronta i metodi disponibili. **Esporta CSV** salva i dati della vista. **Stampa** consente di usare il PDF del browser. Espandi prima le righe che ti interessano.

## Importazione

Su smartphone apri **Filtri e piano** per cambiare i parametri. Trovi il modello e la stampa in **••• → Guida**. Usa [esempio.csv](esempio.csv) o scarica il modello nell’app. CSV UTF-8 con separatore punto e virgola, tabulazione o virgola. Decimali con punto o virgola, senza separatori delle migliaia. Il lettore XLSX accetta il foglio standard `xl/worksheets/sheet1.xml` con soli valori. Incolla come valori e conserva i mesi come testo. Non sono supportati date Excel numeriche, celle con formule, fogli protetti da password o archivi ZIP64. Evita celle unite e colonne accessorie. Usa CSV in caso di incompatibilità.

Una riga per articolo e mese, prime 15 colonne obbligatorie. Per due linee usa le colonne alternative sulla stessa riga. Una sola unità omogenea per file, ad esempio m². Limiti di 50.000 righe, 25 MB di file e 32 MB di contenuti ZIP selezionati. In caso di errore resta la sessione precedente.

| Campo | Valore atteso |
| --- | --- |
| mese | AAAA-MM |
| articolo, famiglia, macchina | Identificativi testuali. Conserva gli zeri iniziali |
| baseline, finale, storico | Tre versioni alternative della domanda totale per il mese |
| lag | Mesi di anticipo della sola versione storica, da 0 a 60 |
| ordini, consumi | Quantità non negative sullo stesso perimetro |
| velocita | Velocità obiettivo in unità al minuto |
| oee | Coefficiente effettivo maggiore di zero e fino a 1 |
| gp | Margine unitario in euro, anche negativo |
| costo_eccesso, costo_urgenza | Ipotesi di costo in euro per unità in eccesso o in difetto |

Un forecast residuo che esclude gli ordini acquisiti richiede una regola esplicita per ricostruire il piano completo alla stessa data. Il programma non somma automaticamente forecast e ordini. Non ricostruisce fotografie storiche mancanti. Una riga a lag 3 per aprile deve riportare la stima di aprile disponibile a gennaio. Per confrontare più lag nello stesso file, aggiungi le colonne seguenti alla stessa riga. I nomi sono minuscoli, gli spazi vuoti indicano dati mancanti. Il modello scaricabile include un esempio. Il CSV nel repository verifica la retrocompatibilità.

| Colonna facoltativa | Significato |
| --- | --- |
| `storico_1` … `storico_60`, anche `storico_0` | Piano disponibile N mesi prima. Per lo stesso lag deve coincidere con `storico` |
| `lead_time` | Anticipo richiesto in mesi interi da 0 a 60. In assenza si usa `lag` |
| `lotto` | Multiplo produttivo per articolo, zero per quantità frazionarie |
| `setup` | Minuti di attrezzaggio conteggiati una volta se la riga viene prodotta |
| `materiale` | Quantità massima producibile per quella riga, anche zero. Nessun limite se assente |

**Storico** usa solo le coppie con tutti i lag disponibili nella tabella comparativa, ignorando il filtro lag. La seconda tabella usa la versione corrispondente al lead time di ogni riga. Il costo iniziale meno quello finale misura la differenza tra due stime. Le revisioni effettuate dopo l’ordine non sono risparmi dimostrati.

**S&OP** confronta fino a dieci configurazioni di piano, fattore, OEE, servizio e ore. Cambiando filtri o riferimento tutte vengono ricalcolate sullo stesso insieme. Le soglie segnalano articoli da rivedere, con responsabili suggeriti. Il rapporto HTML statico è stampabile in PDF. I dati del rapporto rimangono in chiaro.

## Metodo e limiti

Per ogni riga sia F il piano scelto dopo l’eventuale variazione e A il riferimento scelto. L’errore è F − A.

- WAPE = Σ|F − A| / ΣA. Bias = Σ(F − A) / ΣA. Accuratezza = 1 − WAPE, anche negativa. Se ΣA è zero i rapporti sono indefiniti.
- Lo scarto ordini − consumi rimane distinto dall’errore di previsione. Confronta date di consegna, spedizioni e storni prima di interpretarlo.
- Costo stimato = Σ[max(F − A, 0) × costo_eccesso + max(A − F, 0) × costo_urgenza]. Sono ipotesi lineari, senza effetti tra mesi. Non si può dedurre un danno effettivo dallo scostamento.
- Ore equivalenti = F / (velocita × oee × 60). Le ore in eccesso sono teoriche. Non rappresentano ore effettivamente perse.
- GP/min nominale = gp × velocita. Per il mix si usa **GP/min effettivo** = gp × velocita × oee. Verifica prima origine del GP, definizione di OEE e unità. Non applicare due volte l’efficienza a una velocità già effettiva.
- **Capacità** gestisce una macchina per riga. OEE effettivo = minimo fra 1 e OEE × moltiplicatore. Il tetto per riga è il maggiore fra piano e quota minima degli ordini, vincolato dal materiale. Per ogni macchina e mese si riservano prima i minimi, poi l’eventuale capacità residua alle righe con GP positivo. In entrambi i passaggi l’ordine è per GP/min effettivo decrescente. Lotti interi, setup e limiti possono rendere il minimo irrealizzabile. Il metodo è euristico. Non calcola cambi sequenziali o scorte intermensili. Il GP positivo teorico sulle unità escluse non va sommato al costo degli errori.
- **Previsioni** considera fino a 60 mesi consecutivi. Usa l’ultimo dato sotto sei osservazioni, poi include media a tre mesi e livellamento esponenziale (α 0,35). Da 11 mesi include una regressione Ridge sui tre ritardi con penalità 0,15 e da 16 mesi il metodo stagionale a dodici mesi. Il confronto sui medesimi mesi per ciascun articolo usa al massimo dodici origini temporali e minimizza l’errore assoluto. Con meno di tre origini si torna all’ultimo valore. Le proiezioni fino a 12 mesi sono ricorsive. La fascia empirica applica l’80° percentile dell’errore a un passo a tutti gli orizzonti. Non è un intervallo di confidenza. Il punteggio di selezione non è una validazione indipendente.

## Sviluppo

Per i test completi usa `node --test test.js smoke.cjs` e `python3 -B -m unittest discover` nella cartella estratta. Con `node benchmark.cjs` misuri su dati sintetici i calcoli senza layout del browser. Vedi anche [il passaggio di consegne](HANDOFF.md).

`planning.js` contiene simulazioni, previsioni e controlli, `core.js` validazione e KPI, `shared.js` le utility locali, `app.js` l’interfaccia. Con Node 24 esegui `node test.js` e `node smoke.cjs`. Il secondo usa un DOM simulato. Per la verifica manuale importa il CSV, prova un duplicato, controlla il download e apri una stampa anche da mobile. La sessione vive in memoria e si azzera al ricaricamento.

Contributi graditi con dati sintetici, test riproducibili e spiegazione delle ipotesi. Evita dati identificativi, esportazioni ERP e segreti nelle issue. Per proporre modifiche specifica unità e ipotesi e allega un test.

Implementazione autonoma sotto [licenza MIT](LICENSE). Riferimenti funzionali per approfondire il problema includono [frePPLe](https://frepple.com/editions/), [CyberPlan](https://www.cyberplan.it/) e [SAP IBP](https://help.sap.com/docs/SAP_INTEGRATED_BUSINESS_PLANNING). Nessun codice di questi prodotti è incluso.
