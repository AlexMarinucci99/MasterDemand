# MasterDemand · 0.7.0 · Passaggio tecnico

Applicazione statica senza build, pubblicata dalla radice di main. Licenza MIT. Sorgenti e soli esempi sintetici. Il README descrive installazione, formato e limiti.

## Dove intervenire

`index.html` carica gli script classici in ordine. `app.js` gestisce la sessione in memoria. `core.js` contiene il dominio, `shared.js` le utilità di interfaccia e ZIP. `platform.js` gestisce tema, PWA e servizi. `language.js` contiene le traduzioni dei comandi. Mantieni quattro colori per tema in `style.css`, senza bagliori. Non tradurre valori dell'utente o identificatori. `vault.js` gestisce file e versioni cifrate. Conserva la compatibilità con i formati esistenti prima di cambiare schema.

`operations.js` calcola le scorte, accetta OData e alloca il mix continuo. `workspace.js` gestisce le nuove viste, la diagnostica e il ripristino con rivalidazione. `planning.js` mantiene la simulazione discreta separata e verifica l’ultimo mese su dati esclusi dalla scelta. `erp.py` legge gli export. `erp_write.py` gestisce revisione e aggiornamenti facoltativi da terminale. I test usano un trasporto simulato. Non lanciare aggiornamenti su un ERP reale durante i test.

La demo di 12 articoli su dicembre 2026 produce WAPE circa 16,00% con selezione automatica e 12,41% con valore precedente. Non ottimizzare sulla demo. Per validare usa periodi futuri segregati e dati autorizzati. `shifts.js` ricalcola il mix mensile, poi riserva minuti interi su macchina, squadra e attrezzatura. `shift-ui.js` gestisce calendari, grafico e proposta ERP. La simulazione non garantisce l’ottimo globale. Verificare regole reali, turni notturni, competenze e precedenze prima di un uso operativo.

`Shifts.plan` prepara calendario e mix una volta. `dispatch` crea registri separati per ogni sequenza. Le fasi in `stages` sono ordinate per numero e articolo. `reserve` controlla i minuti disponibili e annota le operazioni da annullare in ordine inverso. Solo un gruppo interamente completato incrementa `job.done`. Non sommare `tasks[].qty` senza filtrare `finished`. Il GP della singola lavorazione è zero sulle fasi intermedie. La ricerca di gruppi più piccoli è euristica. Il flag `meetsBound` richiede un mix esaustivo senza quantità fuori turno.

La preferenza `searchOrder` si conserva in snapshot e unioni. Le regole multifase seguono lo stesso criterio atomico per mese dei turni. La demo multifase è facoltativa. Il pulsante modifica solo il calendario in memoria della demo, prima di qualsiasi personalizzazione. `test_integrations.py` sostituisce le connessioni di rete con due fixture sintetiche sul loopback. Non richiede chiavi reali.

`Shifts.validate` normalizza i calendari precedenti con `windows`, `skills`, `staff` e `stages` vuoti. `recoverLots` fa parte dello snapshot e dell’unione tra versioni. Il secondo passaggio preserva i turni iniziali e cerca solo i lotti residui dello stesso mix. I vincoli di riposo sono verificati in entrambe le direzioni perché una linea può essere pianificata prima di una lavorazione cronologicamente precedente su un’altra. I casi in `test.js` coprono i due ordini e il recupero su una linea alternativa con setup, con e senza risorse condivise. `smoke.cjs` verifica l’ambito mensile degli export e la persistenza dell’opzione. Non utilizzare client precedenti per risalvare questi piani.

`Operations.batches` confronta sette regole di assegnazione e completa la ricerca esaustiva nei casi piccoli. `mixExport` mantiene il deficit una sola volta per articolo. Le versioni precedenti del piano sono accettate senza `lotMode` o `mixMonth`. I test confrontano il risultato con un’enumerazione indipendente e verificano l’assenza di sovrapposizioni.

Il servizio di MasterDemand ora differisce da quello di MasterRecall. Verificare i permessi reader/editor e la chiave owner nel servizio locale. `merge.js` confronta tre copie decifrate nel browser, con una sola base attiva in memoria. I calendari sono atomici per mese. Non inviare il risultato senza revisione. Lo storico è disabilitato per ogni nuovo invio salvo scelta esplicita. Il servizio aggiunge la tabella `archive` alla prima richiesta. Le copie precedenti restano leggibili fino alla rotazione. Testare un database della versione 0.3.1 prima di cambiare schema.

## Controlli di rilascio

1. Lavora su un ramo dedicato. Node 24 e Python 3.10+. Esegui i test e il benchmark descritti nel README. I test usano un DOM simulato e un server locale temporaneo. I servizi esterni richiedono una prova separata.
2. Verifica in un profilo pulito la demo, importazione valida e invalida, cambio tema e lingua, schermo stretto, salvataggio, ripristino e file esportati. Verifica anche il primo avvio offline dopo un caricamento online completo. Non inviare dati personali alle issue.
3. Aggiorna versione in HTML, riferimenti agli asset e nome cache in `sw.js`, poi verifica che ogni asset sia presente. Non estendere la cache a richieste API. Il servizio desktop offre solo file statici autorizzati.
4. Dopo la pubblicazione verifica workflow, indirizzo Pages e footer. Per tornare indietro crea un commit di ripristino e una nuova versione della cache. Non cancellare i dati dei profili senza backup.

## Confini di fiducia

`desktop.py` offre una finestra Linux opzionale e un servizio Python su loopback con chiave effimera. Le revisioni condivise in SQLite sono snapshot cifrati, con ruoli temporanei per spazio e unione lato browser. Il servizio locale può accedere ai prompt inviati esplicitamente al modello. Controllare le configurazioni e le dipendenze prima di usare dati riservati. Nessun audit indipendente o certificazione.
