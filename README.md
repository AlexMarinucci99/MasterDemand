# MasterDemand

**Local-first manufacturing planning · Italian interface · MIT · v0.2.0**

[Apri MasterDemand](https://alexmarinucci99.github.io/MasterDemand/) · [Scarica i sorgenti](https://github.com/AlexMarinucci99/MasterDemand/archive/refs/heads/main.zip)

Open `index.html` in a modern browser. No installation, account, API key, server or build step. Explore synthetic data, compare forecast snapshots, estimate deviations and simulate a simple capacity-constrained production mix. This is a decision-support prototype. Validate inputs and assumptions before using results.

## Prova in due minuti

1. Scarica lo ZIP del repository, estrai l’intera cartella e apri `index.html`. Il caricamento iniziale usa solo dati sintetici.
2. Nella panoramica confronta bias e WAPE. Nella demo il bias è circa −0,35% e il WAPE circa 17,99%. Gli scarti opposti si compensano solo nel primo indicatore.
3. Passa dal piano finale allo storico, seleziona un lag e prova una variazione del 10%. La scheda con le tre versioni mantiene invariati i piani originali.
4. Scegli **Articoli** per vedere le priorità di costo. In **Capacità** modifica le ore disponibili e apri una riga per esaminare le assegnazioni.
5. In **Previsioni** confronta i metodi disponibili. **Esporta CSV** salva i dati della vista. **Stampa** consente di usare il PDF del browser. Espandi prima le righe che ti interessano.

## Importazione

Usa [esempio.csv](esempio.csv) o scarica il modello nell’app. CSV UTF-8 con separatore punto e virgola, tabulazione o virgola. Decimali con punto o virgola, senza separatori delle migliaia. Il lettore XLSX accetta il foglio standard `xl/worksheets/sheet1.xml` con soli valori. Incolla come valori e conserva i mesi come testo. Non sono supportati date Excel numeriche, celle con formule, fogli protetti da password o archivi ZIP64. Evita celle unite e colonne accessorie. Usa CSV in caso di incompatibilità.

Una riga per articolo e mese, prime 15 colonne obbligatorie. Se un articolo passa su più macchine serve una regola di allocazione a monte. Una sola unità omogenea per file, ad esempio m². Limiti di 50.000 righe, 25 MB di file e 32 MB di contenuti ZIP selezionati. In caso di errore resta la sessione precedente.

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

`planning.js` contiene simulazioni, previsioni e controlli, `core.js` validazione e KPI, `shared.js` le utility locali, `app.js` l’interfaccia. Con Node 24 esegui `node test.js` e `node smoke.cjs`. Il secondo usa un DOM simulato. Per la verifica manuale importa il CSV, prova un duplicato, controlla il download e apri una stampa anche da mobile. La sessione vive in memoria e si azzera al ricaricamento.

Contributi graditi con dati sintetici, test riproducibili e spiegazione delle ipotesi. Evita dati identificativi, esportazioni ERP e segreti nelle issue. Per proporre modifiche specifica unità e ipotesi e allega un test.

Implementazione autonoma sotto [licenza MIT](LICENSE). Riferimenti funzionali per approfondire il problema includono [frePPLe](https://frepple.com/editions/), [CyberPlan](https://www.cyberplan.it/) e [SAP IBP](https://help.sap.com/docs/SAP_INTEGRATED_BUSINESS_PLANNING). Nessun codice di questi prodotti è incluso.
