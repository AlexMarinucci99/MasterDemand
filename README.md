# MasterDemand

**Local-first manufacturing planning · IT/EN controls · MIT · v0.7.0**

[Apri MasterDemand](https://alexmarinucci99.github.io/MasterDemand/) · [Scarica i sorgenti](https://github.com/AlexMarinucci99/MasterDemand/archive/refs/heads/main.zip)

Open `index.html` in a modern browser. No installation, account, API key, server or build step. Explore synthetic data, compare forecast snapshots, estimate deviations and simulate a simple capacity-constrained production mix. This is a decision-support prototype. Validate inputs and assumptions before using results.


## Versione 0.7.0

### Turni di produzione

1. Apri **Turni** e scegli un mese. Per ogni linea il calendario di esempio è lunedì–venerdì 08–16, senza festivi, con una squadra dedicata. Le 40 ore iniziali sono un tetto **mensile** per linea. Cambiale in **Capacità** per simulare la disponibilità reale.
2. In **Modifica calendario**, usa i numeri da 1 (lunedì) a 7 (domenica) oppure una data nel mese. Spezza i turni notturni alle 24:00 e ricrea la parte successiva dalle 00:00 nel giorno corretto. Evita sovrapposizioni sulla stessa linea. Il calendario usa minuti di orologio locale, senza correzioni per l’ora legale. Puoi copiare le regole compatibili di un altro mese. Le eccezioni datate restano escluse dalla copia.
3. Ripeti lo stesso codice operatore o squadra sulle linee che condividono il personale. Ogni codice indica una singola risorsa indivisibile, con corrispondenza esatta. Usa codici anonimi. Imposta chiusure, manutenzione, assenze o indisponibilità indicando l’intervallo. Collega facoltativamente un’attrezzatura esclusiva a ciascun articolo. Per passare da una famiglia a un’altra imposta i minuti aggiuntivi per ciascuna direzione.
4. Applica e verifica il grafico per giorno e la tabella cronologica del mese. **Minimo scoperto** misura la quota degli ordini ancora scoperta. **Fuori turno** misura lo scarto tra mix ricalcolato e produzione inserita in calendario. I due valori possono sovrapporsi. Il CSV in chiaro include anche i codici delle squadre. Salva il piano cifrato per conservare i calendari.
5. Il mix a lotti viene ricalcolato sulle ore aperte, limitate dal tetto mensile. Il programma assegna per primi gli articoli con minimo positivo, poi la scadenza esplicita più vicina e infine il GP unitario decrescente. Riserva setup, cambio e produzione per minuti interi arrotondati in eccesso. Si interrompe solo tra lotti. La ripresa dello stesso articolo sulla stessa linea dopo una pausa conserva l’attrezzaggio. Le linee partono senza famiglia precedente ogni mese. Il piano è euristico. Le ore residue per linea possono essere inutilizzabili per vincoli di personale, attrezzature o durata dei lotti.
6. Simulazione fino a 100 articoli visibili nello stesso mese. I filtri assegnano l’intera capacità alle sole righe visibili. L’editor considera tutto il mese, fino a 500 articoli e linee, 500 righe per tipo e 120 calendari per piano. Un salvataggio precedente senza calendari usa l’esempio.

### Scadenze e recupero

- In **Date per articolo** indica primo e ultimo giorno utile, inclusi, nello stesso mese. La scadenza si applica alla produzione. Non include transito o tempi di spedizione. Una regola per articolo.
- In **Squadre abilitate** inserisci una riga per ciascun abbinamento valido. Un articolo senza regole è aperto a tutte le squadre. Per un singolo operatore usa un codice anonimo dedicato. La copia da un altro mese esclude date e fermi. Ricontrolla i codici squadra dopo la copia.
- In **Limiti per squadra** imposta i minuti massimi giornalieri, inclusi setup e cambi. Zero minuti di lavoro blocca la squadra. Il riposo minimo, in minuti, si misura tra la fine dell’ultima lavorazione e l’inizio della prima del giorno seguente. Zero disattiva il vincolo. Il conteggio vale solo tra giornate consecutive dello stesso mese. Nessuna verifica di pause di legge, settimane o confini tra mesi. Il calendario richiede convalida umana.
- **Recupera lotti sulle linee disponibili** è attivo anche aprendo un piano precedente. Disattivalo per confrontare il primo passaggio. Il secondo cerca lotti interi ancora esclusi dal calendario, prima per i minimi e poi per le quantità residue. Usa la coda libera di ogni linea ammessa, rispettando setup e cambi, senza spostare prenotazioni o superare il mix per articolo. Il recupero non ricalcola il mix né garantisce l’ottimo.
- **Scoperti e recuperi** mostra le quantità e i vincoli incontrati. Più vincoli possono concorrere. **Carico squadre** mostra lavoro e riposo. Le tabelle mostrano al massimo 500 righe, i CSV in chiaro includono tutte le righe del mese filtrato. **Solo giorno scelto** restringe la tabella delle lavorazioni. I KPI, i CSV e la proposta ERP restano mensili.
- Per condividere i nuovi vincoli usa la versione 0.7.0 o successiva su tutti i dispositivi. Le versioni precedenti possono ignorare le nuove regole durante il salvataggio.

### Cicli multifase

Per un esempio apri **Turni → Prova esempio multifase** nella demo con calendario standard. Il primo articolo pianificato passa anche dal controllo e dall’imballaggio. Apri **Gruppi multifase completati** per controllare i tempi. Da **Modifica calendario → Ripristina esempio** puoi tornare al calendario standard del mese.

1. Per i tuoi dati apri **Modifica calendario → Cicli multifase**. Il file di domanda definisce già la fase 1, con eventuale linea alternativa. Aggiungi le fasi da 2 a 9, consecutive e distinte per articolo. Ogni fase ha un nome e una linea. Puoi usare la stessa linea più volte. Per una linea nuova inserisci anche un turno con lo stesso codice e una squadra. **Capacità** permette di personalizzarne il tetto mensile.
2. Specifica i minuti effettivi per lotto (1–1.440), quelli di setup (0–1.440) e l’attesa minima (0–44.640). Il moltiplicatore OEE modifica la fase 1. I tempi successivi sono già effettivi. L’attesa decorre dalla fine del gruppo nella fase precedente e non occupa risorse. Le finestre per articolo, le abilitazioni e l’attrezzatura condivisa valgono per ogni fase.
3. Il mix iniziale calcola solo la prima fase. In **Turni** il programma tenta il gruppo intero, poi gruppi più piccoli. La fase seguente può partire solo dopo il completamento di tutti i lotti del gruppo e l’attesa. Se manca spazio per completare il ciclo, il tentativo libera le prenotazioni provvisorie. Il ritorno a una fase diversa richiede il relativo setup. I cambi famiglia restano aggiuntivi.
4. Il CSV delle lavorazioni collega le righe con **Gruppo**. Il numero identifica un gruppo all’interno del calcolo corrente e può cambiare dopo un ricalcolo. Somma **Unità finite** per ottenere il prodotto finito. **Unità in fase** si ripete lungo il ciclo. Il GP è attribuito solo alla fase finale. Le ore sommano tutte le lavorazioni, anche quando si svolgono in parallelo su linee diverse. **Prepara per ERP** esporta solo i totali finiti per articolo.
5. Il flusso è seriale, senza scarti o variazioni di quantità fra fasi. Non sono modellati semilavorati iniziali, distinta base, rami paralleli da ricongiungere, tempi di spedizione e lavorazioni che si estendono al mese seguente. La vista **Capacità** e **Mix linee** descrivono la fase primaria. Usa **Turni** per valutare il ciclo completo.

### Confronto delle sequenze

**Confronta sequenze e piccoli lotti** è facoltativo e mantiene il mix di partenza. Se restano lotti fuori turno, prova ordini diversi tra articoli. Fino a 4 articoli pianificati e 200 intervalli di turno nel calendario mensile esplora le permutazioni, arrestandosi se tutti i lotti trovano posto. Per gli altri casi prova prima gli scoperti maggiori, l’ordine inverso e il raggruppamento per famiglia. Nei cicli fino a 60 lotti complessivi e 200 intervalli prova anche gruppi da un singolo lotto, così una fase può partire mentre la linea precedente prepara il gruppo successivo.

Il confronto minimizza il minimo scoperto totale, poi massimizza il GP, poi riduce quantità fuori turno e minuti di lavoro. Può cambiare la distribuzione degli scoperti fra articoli. Controlla le singole righe. Le quantità **prima/dopo il recupero** si riferiscono alla sequenza scelta. Il confronto delle sequenze usa invece il piano standard con la stessa impostazione di recupero.

Quando un mix calcolato esaustivamente entra per intero in calendario, il programma segnala il raggiungimento del limite per minimo e GP del mix. Negli altri casi il risultato è euristico. L’esplorazione di ordini diversi non dimostra l’ottimo globale dei calendari o dei tempi di completamento.

**Quick start in English.** Choose EN, then Shifts → Try multi-step example on sample data. In Edit calendar → Multi-step routes add consecutive steps starting at 2, with a staffed line, actual minutes per lot, setup and minimum wait. Finished units and GP count only at the last step. Compare sequences and small batches to test alternative priorities. Use weekdays 1–7 or a date, set crew and shared tool IDs, downtime and directional changeovers. Adjust the monthly cap under Capacity. Optionally set item dates, eligible crews, daily work limits and rest across consecutive days in the month. Compare unmet orders before and after whole-lot recovery. The day filter affects the runs table only. CSV and ERP results cover the filtered month. Save an encrypted plan to keep rules. CSV includes crew IDs. Prepare for ERP exports positive scheduled quantities only. The optional Python writer below requires a trusted configuration, review and manual approval. Shared roles and merge are available through the desktop service only.

Su GitHub Pages apri il sito online e attendi il primo caricamento completo. Dal menu del browser puoi installarlo se supportato. Chiudi le vecchie schede per attivare gli aggiornamenti. La cache include solo i file statici dell'app. L'uso offline dipende dalla disponibilità della cache e dal browser. Dal menu **•••** puoi cambiare tema e lingua. Navigazione e comandi principali sono disponibili in italiano e inglese. Le chiavi dei file di scambio rimangono stabili. Alcuni messaggi tecnici e gli strumenti da terminale usano l’inglese.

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
3. **Sequenza per linea** usa minuti relativi a partire da zero, attrezzaggio incluso, con linee indipendenti e precedenza agli articoli con minimo positivo. Il CSV riporta anche le alternative inutilizzate. Minimo e deficit sono scritti una sola volta per articolo. Per applicare il calendario e le risorse condivise vai in **Turni**.
- **Previsioni** riserva anche l’ultimo mese disponibile per un confronto indipendente della regola di selezione contro l'ultimo consumo conosciuto. Richiede sei mesi consecutivi precedenti. Il modello per le previsioni future considera poi anche il mese riservato. Un singolo mese di prova non dimostra superiorità.

### SAP e altri ERP

Usa un export JSON completo con gli stessi nomi delle colonne del CSV. Sono accettati array, `value` di OData v4 e `d.results` di v2. Le pagine parziali segnalate vengono rifiutate. Per campi diversi crea un file privato di mappatura JSON con coppie come `"articolo": "Material"`, includendo tutte le chiavi obbligatorie. Il convertitore copia solo le colonne indicate. Il servizio a monte deve già fornire dati mensili, unità coerenti e mesi AAAA-MM. Non usare dati aziendali nel repository.

```sh
python3 erp.py --file /percorso/export.json --mapping /percorso/campi.json --out /percorso/piano.json
python3 erp.py --url "https://esempio.invalid/odata/MonthlyPlan" --bearer --mapping /percorso/campi.json --out /percorso/nuovo.json
```

Sostituisci l’indirizzo dimostrativo solo con un endpoint HTTPS autorizzato. Il token si inserisce al prompt. Il comando `erp.py` esegue un'unica lettura GET. Apri il JSON risultante con **Importa** per validarlo. Verifica quantità, duplicati, resi, storni, inclusione degli ordini nel piano, origine del GP e disponibilità del piano al momento dell’acquisto insieme ai referenti prima di usare i risultati.

### Aggiornamento OData facoltativo

**Turni → Prepara per ERP** genera una proposta JSON in chiaro. Contiene quantità positive, mese e articolo. Le linee alternative sono sommate. Nessun aggiornamento dal sito. Gli articoli esclusi o a zero **mantengono il valore remoto**. Una proposta filtrata è parziale. Controlla unità di misura, stabilimento, chiavi, periodo e quantità con il responsabile prima di applicare modifiche.

L’adattatore `erp_write.py` supporta entità esistenti con chiavi testuali, mese AAAA-MM, campo quantità modificabile, HTTPS, Bearer, ETag e token CSRF. È da configurare per il servizio effettivo. Non crea ordini, non cancella righe e non presume che un’API SAP standard esponga questi campi. Provalo prima in un sistema di collaudo autorizzato. Il file di configurazione determina il destinatario delle credenziali. Crealo localmente con un endpoint verificato. L’indirizzo seguente è fittizio.

```json
{"collection":"https://example.invalid/odata/MonthlyPlan","item":"Material","month":"Period","quantity":"PlannedQuantity","fixed":{"Plant":"01"}}
```

```sh
python3 erp_write.py proposta.json
python3 erp_write.py proposta.json --config destinazione.json --preview revisione.json
python3 erp_write.py proposta.json --config destinazione.json --apply revisione.json
```

Il primo comando controlla il file offline. Il secondo legge le entità e scrive un nuovo file di revisione in chiaro. Il terzo ricontrolla la destinazione, le quantità e gli ETag. Richiede `APPLY` al terminale. Esegue poi una nuova lettura e un PATCH condizionato per ogni riga cambiata. Le operazioni sono separate. Una risposta incerta o un’interruzione può lasciare aggiornamenti parziali. Controlla le righe nel gestionale e prepara una nuova revisione prima di riprovare. Nessun rollback automatico. Conserva file e credenziali fuori dal repository. [Documentazione SAP sul token CSRF](https://help.sap.com/docs/SAP_NETWEAVER_740/68bf513362174d54b58cddec28794093/b35c22518bc72214e10000000a44176d.html).

## Computer e collaborazione facoltativa

Per aprire l'app in locale basta estrarre il progetto. Per i servizi aggiuntivi usa Python 3.10+ dalla cartella estratta.

```sh
python3 desktop.py --browser
```

Il comando avvia un server locale su `http://127.0.0.1:8751/` e apre il browser. Con `--serve` apre solo il servizio. Senza argomenti avvia una finestra Linux tramite PyGObject, GTK 3 e WebKit2 4.1 dove disponibili. Su Windows e macOS usa il browser. Tieni il terminale aperto. Arresta il servizio con Ctrl+C. Se cambi porta, profilo o indirizzo, anche i salvataggi del browser cambiano. Fai prima un backup cifrato.

Per sincronizzare tra profili sulla stessa macchina apri la stessa URL in entrambi. Nel menu **••• → Sincronizza versioni** usa la chiave temporanea mostrata nel terminale, un nome di spazio senza dati riservati e una frase condivisa di almeno 12 caratteri. Scegli **Invia versione** sul primo profilo e **Scarica ultima** sul secondo. Tutti i dati della sessione vengono cifrati nel browser. Il servizio mantiene l’ultima copia in `~/.local/share/MasterDemand/versions.sqlite`. Nome dello spazio e revisione restano leggibili. Conserva la chiave amministratore per te. Per distribuire permessi distinti usa per esempio

```sh
python3 desktop.py --browser --member team planner editor --member team review reader
```

Il terminale mostra una chiave temporanea per ciascun partecipante. Il lettore può scaricare la copia corrente e le versioni archiviate dello spazio assegnato. Il pianificatore può anche inviare aggiornamenti. Solo il proprietario usa i modelli locali e ha accesso a tutti gli spazi. Usa **Verifica ruolo** per controllare la chiave. Trasmetti ogni chiave individualmente e conserva la frase condivisa separatamente. Le chiavi sono valide fino al riavvio del servizio. Il controllo riguarda il servizio HTTP, senza protezione contro chi ha accesso diretto ai file del computer o al terminale del proprietario. Un lettore può conservare una copia locale.

Per due dispositivi, se hai già accesso SSH al computer che esegue il servizio, apri dal secondo un tunnel privato con `ssh -N -L 127.0.0.1:8751:127.0.0.1:8751 utente@computer`. Apri lo stesso indirizzo locale sul secondo dispositivo. Evita l’esposizione pubblica del server. In alternativa trasferisci un backup cifrato. Ogni aggiornamento è manuale e richiede la revisione corrente. Se un’altra persona ha aggiornato lo spazio, **Invia versione** confronta la base caricata, il piano locale e il piano condiviso. Le modifiche indipendenti vengono combinate. Scegli quale copia tenere per i conflitti sulla stessa riga articolo-mese, scenario, parametro, eccezione oraria o calendario mensile. Oltre 50 conflitti vengono mostrati i primi 50 e si può scegliere un lato per tutti. Filtri e vista restano locali. Il risultato viene rivalidato prima di sostituire la sessione. Controllalo e invialo separatamente. Un nuovo import o ripristino da file scollega la base precedente. Salva un backup prima di scaricare un altro piano.

**Storico condiviso** è facoltativo. A ogni invio puoi spuntare **Archivia anche questa versione**. Il servizio conserva in SQLite fino a cinque copie cifrate per spazio oltre alla versione corrente. La sesta sostituisce la copia archiviata più vecchia. I normali invii non cancellano le copie archiviate. Data, ora UTC, spazio e numeri di versione rimangono leggibili. Per rivedere una copia apri **Storico condiviso → Cerca versioni** e usa la frase originale. La copia si apre localmente. Una copia storica è una base precedente. Un invio con modifiche attiva il confronto con la versione corrente. Per sostituire singole impostazioni, scarica l’ultima versione e riapplica le modifiche desiderate. Una revisione superata viene respinta dal server.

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

I test di integrazione in `test_integrations.py` usano solo server HTTP temporanei su loopback e valori sintetici. Verificano anteprima, annullamento, aggiornamento condizionato e rifiuto della revisione obsoleta, oltre al percorso dei modelli locali attraverso il servizio desktop. TLS, autorizzazioni SAP reali e inferenza di un modello installato richiedono un ambiente di prova dedicato.\n\nPer i test completi usa `node --test test.js smoke.cjs` e `python3 -B -m unittest discover` nella cartella estratta. Con `node benchmark.cjs` misuri su dati sintetici i calcoli senza layout del browser. Vedi anche [il passaggio di consegne](HANDOFF.md).

`planning.js` contiene simulazioni, previsioni e controlli, `core.js` validazione e KPI, `shared.js` le utility locali, `app.js` l’interfaccia. Con Node 24 esegui `node test.js` e `node smoke.cjs`. Il secondo usa un DOM simulato. Per la verifica manuale importa il CSV, prova un duplicato, controlla il download e apri una stampa anche da mobile. La sessione vive in memoria e si azzera al ricaricamento.

Contributi graditi con dati sintetici, test riproducibili e spiegazione delle ipotesi. Evita dati identificativi, esportazioni ERP e segreti nelle issue. Per proporre modifiche specifica unità e ipotesi e allega un test.

Implementazione autonoma sotto [licenza MIT](LICENSE). Riferimenti funzionali per approfondire il problema includono [frePPLe](https://frepple.com/editions/), [CyberPlan](https://www.cyberplan.it/) e [SAP IBP](https://help.sap.com/docs/SAP_INTEGRATED_BUSINESS_PLANNING). Nessun codice di questi prodotti è incluso.
