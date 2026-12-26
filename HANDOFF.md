# MasterDemand · 0.4.1 · Passaggio tecnico

Applicazione statica senza build, pubblicata dalla radice di main. Licenza MIT. Sorgenti e soli esempi sintetici. Il README descrive installazione, formato e limiti.

## Dove intervenire

`index.html` carica gli script classici in ordine. `app.js` gestisce la sessione in memoria. `core.js` contiene il dominio, `shared.js` le utilità di interfaccia e ZIP. `platform.js` gestisce tema, PWA e servizi. `language.js` contiene le traduzioni dei comandi. Mantieni quattro colori per tema in `style.css`, senza bagliori. Non tradurre valori dell'utente o identificatori. `vault.js` gestisce file e versioni cifrate. Conserva la compatibilità con i formati esistenti prima di cambiare schema.

`operations.js` calcola le scorte, accetta OData e alloca il mix continuo. `workspace.js` gestisce le nuove viste, la diagnostica e il ripristino con rivalidazione. `planning.js` mantiene la simulazione discreta separata e verifica l’ultimo mese su dati esclusi dalla scelta. `erp.py` offre una sola lettura facoltativa.

La demo di 12 articoli su dicembre 2026 produce WAPE circa 16,00% con selezione automatica e 12,41% con valore precedente. Non ottimizzare sulla demo. Per validare usa periodi futuri segregati e dati autorizzati. Per una schedulazione esecutiva servono ancora calendari, vincoli su operatori e risorse condivise, cambi sequenziali e approvazione dei parametri reali.

`Operations.batches` confronta sette regole di assegnazione e completa la ricerca esaustiva nei casi piccoli. `mixExport` mantiene il deficit una sola volta per articolo. Le versioni precedenti del piano sono accettate senza `lotMode` o `mixMonth`. I test confrontano il risultato con un’enumerazione indipendente e verificano l’assenza di sovrapposizioni.

Le due app condividono lo stesso codice base del servizio locale. Lo storico è disabilitato per ogni nuovo invio salvo scelta esplicita. Il servizio aggiunge la tabella `archive` alla prima richiesta. Le copie precedenti restano leggibili fino alla rotazione. Testare un database della versione 0.3.1 prima di cambiare schema.

## Controlli di rilascio

1. Lavora su un ramo dedicato. Node 24 e Python 3.10+. Esegui i test e il benchmark descritti nel README. I test usano un DOM simulato e un server locale temporaneo. I servizi esterni richiedono una prova separata.
2. Verifica in un profilo pulito la demo, importazione valida e invalida, cambio tema e lingua, schermo stretto, salvataggio, ripristino e file esportati. Verifica anche il primo avvio offline dopo un caricamento online completo. Non inviare dati personali alle issue.
3. Aggiorna versione in HTML, riferimenti agli asset e nome cache in `sw.js`, poi verifica che ogni asset sia presente. Non estendere la cache a richieste API. Il servizio desktop offre solo file statici autorizzati.
4. Dopo la pubblicazione verifica workflow, indirizzo Pages e footer. Per tornare indietro crea un commit di ripristino e una nuova versione della cache. Non cancellare i dati dei profili senza backup.

## Confini di fiducia

`desktop.py` offre una finestra Linux opzionale e un servizio Python su loopback con chiave effimera. Le revisioni condivise in SQLite sono snapshot cifrati, senza merge né permessi per singolo utente. Il servizio locale può accedere ai prompt inviati esplicitamente al modello. Controllare le configurazioni e le dipendenze prima di usare dati riservati. Nessun audit indipendente o certificazione.
