'use strict';
// Restrict translation to interface labels. Never rewrite notes, input values, identifiers or table cells.
const captions=new Map([
[
"Analisi della domanda",
"Demand analysis"
],
[
"Dettaglio articoli",
"Item details"
],
[
"Capacità produttiva",
"Production capacity"
],
[
"Previsioni di consumo",
"Consumption forecasts"
],
[
"Piano al lead time",
"Plan at order date"
],
[
"Riunione S&OP",
"S&OP review"
],
[
"Scorte e costi",
"Inventory and costs"
],
[
"Ottimizzazione del mix",
"Production mix optimization"
],
[
"Modello CSV",
"CSV template"
],
[
"↓ Esporta CSV",
"↓ Export CSV"
],
[
"Stampa",
"Print"
],
[
"Famiglia",
"Family"
],
[
"Macchina",
"Machine"
],
[
"Mese",
"Month"
],
[
"Lag (mesi)",
"Lag (months)"
],
[
"Piano",
"Plan"
],
[
"Riferimento",
"Reference"
],
[
"Azzera",
"Reset"
],
[
"Accuratezza",
"Accuracy"
],
[
"Errore per articolo e mese",
"Error by item and month"
],
[
"Sottostima complessiva",
"Overall underestimate"
],
[
"Sovrastima complessiva",
"Overall overestimate"
],
[
"Riferimento nullo",
"Zero reference"
],
[
"In equilibrio",
"Balanced"
],
[
"Costo ipotetico",
"Estimated cost"
],
[
"Eccessi e urgenze",
"Excess and expedite costs"
],
[
"Volumi mensili",
"Monthly volumes"
],
[
"Valori mensili",
"Monthly data"
],
[
"Costo per versione",
"Cost by version"
],
[
"Prima della variazione simulata",
"Before scenario adjustments"
],
[
"Impatto dello scenario",
"Scenario impact"
],
[
"Esamina articoli →",
"View items →"
],
[
"Eccesso",
"Excess"
],
[
"Costo eccesso",
"Excess cost"
],
[
"Carenza",
"Shortage"
],
[
"Costo urgenze",
"Expedite cost"
],
[
"Ore in eccesso",
"Excess hours"
],
[
"Ordini − consumi",
"Orders − consumption"
],
[
"Stima a costi unitari costanti. Un errore di previsione non dimostra una perdita effettiva.",
"Assumes constant unit costs. Forecast errors alone cannot establish actual losses."
],
[
"Priorità per costo stimato",
"Priority by estimated cost"
],
[
"Articolo",
"Item"
],
[
"Ore piano",
"Planned hours"
],
[
"Costo",
"Cost"
],
[
"Δ ordini − consumi",
"Δ orders − consumption"
],
[
"Vincoli di produzione",
"Production constraints"
],
[
"Ore per linea e mese",
"Hours per line and month"
],
[
"Ore standard / mese",
"Standard hours / month"
],
[
"Minimo su ordini (%)",
"Order floor (%)"
],
[
"Moltiplicatore OEE (%)",
"OEE multiplier (%)"
],
[
"Applica parametri",
"Apply settings"
],
[
"Copertura ordini",
"Order coverage"
],
[
"Quantità coperta sul totale",
"Share of total orders"
],
[
"Minimo scoperto",
"Unmet floor"
],
[
"Unità sotto il vincolo",
"Units below target"
],
[
"GP allocato",
"Allocated GP"
],
[
"GP non allocato",
"Unallocated GP"
],
[
"Potenziale teorico positivo",
"Positive potential"
],
[
"Piano per linea",
"Plan by line"
],
[
"Minimo",
"Floor"
],
[
"Richiesto",
"Requested"
],
[
"Lotto",
"Batch"
],
[
"Max fattibile per materiale e piano",
"Material and plan limit"
],
[
"Prodotto",
"Produced"
],
[
"Minuti",
"Minutes"
],
[
"Disponibilità per macchina",
"Machine availability"
],
[
"Ogni valore modificato sostituisce le ore standard per quella linea e quel mese.",
"Changes override the standard hours for the corresponding line and month."
],
[
"Applica",
"Apply"
],
[
"Rimuovi tutte le eccezioni",
"Clear all overrides"
],
[
"Proiezioni per articolo",
"Item forecasts"
],
[
"Orizzonte in mesi",
"Horizon in months"
],
[
"Storico utile",
"History"
],
[
"Esclusi",
"Excluded"
],
[
"Prove",
"Tests"
],
[
"Metodo",
"Method"
],
[
"WAPE prova",
"Test WAPE"
],
[
"Inizio",
"Start"
],
[
"Confronto dei modelli e fascia per il primo mese",
"Models and first month range"
],
[
"Ultimo",
"Last"
],
[
"Media 3",
"Mean of 3"
],
[
"Livellamento",
"Smoothing"
],
[
"Stagionale",
"Seasonal"
],
[
"Basso",
"Low"
],
[
"Alto",
"High"
],
[
"Decisione",
"Decision"
],
[
"Anticipo",
"Lead time"
],
[
"Piano iniziale",
"Initial plan"
],
[
"Finale",
"Final"
],
[
"Δ costo €",
"Δ cost €"
],
[
"Coppie confrontabili",
"Matched pairs"
],
[
"Tutti i lag presenti",
"All lags available"
],
[
"Al momento dell’acquisto",
"At order time"
],
[
"Piano disponibile al lead time",
"Plan available at lead time"
],
[
"Variazione WAPE",
"Change in WAPE"
],
[
"Baseline meno finale",
"Baseline minus final"
],
[
"Differenza di costo",
"Cost difference"
],
[
"Iniziale meno finale · coppie note",
"Initial minus final · matched pairs"
],
[
"Precisione per anticipo",
"Accuracy by lead time"
],
[
"Versione",
"Version"
],
[
"Disponibili",
"Available"
],
[
"Costo €",
"Cost €"
],
[
"Δ vs finale €",
"Δ vs final €"
],
[
"Cosa si sapeva alla data d’acquisto?",
"What was known at purchase time?"
],
[
"Confronto scenari",
"Scenario comparison"
],
[
"＋ Salva scenario",
"＋ Save scenario"
],
[
"Rapporto S&OP",
"S&OP report"
],
[
"Servizio ordini",
"Order coverage"
],
[
"Scoperto minimo",
"Unmet floor"
],
[
"Ore",
"Hours"
],
[
"GP teorico non allocato €",
"Theoretical unallocated GP €"
],
[
"Costo errore €",
"Error cost €"
],
[
"WAPE superiore a (%)",
"WAPE above (%)"
],
[
"|Bias| superiore a (%)",
"Absolute bias above (%)"
],
[
"OEE medio sotto (%)",
"Mean OEE below (%)"
],
[
"Aggiorna",
"Update"
],
[
"Segnali",
"Flags"
],
[
"OEE medio",
"Mean OEE"
],
[
"Responsabile",
"Owner"
],
[
"Azione",
"Action"
],
[
"Salva le impostazioni",
"Save settings"
],
[
"Nome scenario",
"Scenario name"
],
[
"Salva",
"Save"
],
[
"Rimuovi",
"Remove"
],
[
"Usare MasterDemand",
"Using MasterDemand"
],
[
"Riapri demo sintetica",
"Reload sample data"
],
[
"Piani completi",
"Complete plans"
],
[
"Prestazioni e costi",
"Performance and costs"
],
[
"Le versioni sono confrontate solo sulle stesse coppie articolo-mese. La variazione dello scenario non si applica.",
"Comparable item-month pairs only. Scenario adjustments are excluded."
],
[
"Nessuna coppia coperta da tutti i lag.",
"No pairs have all the required lags."
],
[
"Nessun dato con questi filtri. Usa Azzera per ripartire.",
"No matching data. Reset filters to start over."
]
]);
function translateUI(parent){
  if(!en||!parent?.querySelectorAll)return;
  for(const el of parent.querySelectorAll('h1,h2,h3,button,label,th,small,summary,p,.note,.head p,#mode option')){
    if(el.closest('article,.relation,.selected,[data-project],[data-node],[data-date],#coverage,details.note')||
       el.matches('dialog h2')&&$('toggle')||el.matches('.two section:nth-child(2) h2')&&appName==='MasterRecall')continue;
    for(const node of el.childNodes){
      if(node.nodeType!==3)continue;
      const key=node.data.trim();
      if(captions.has(key))node.data=node.data.replace(key,captions.get(key));
    }
  }
}

for(const pair of [
  [
    "finale",
    "final"
  ],
  [
    "storico",
    "historical"
  ],
  [
    "ordini",
    "orders"
  ],
  [
    "consumi",
    "consumption"
  ],
  [
    "Attuale",
    "Current"
  ],
  [
    "Base nulla",
    "Zero reference"
  ],
  [
    "GP negativo",
    "Negative GP"
  ],
  [
    "Ordini ≠ consumi",
    "Orders ≠ consumption"
  ],
  [
    "Storico assente",
    "Missing history"
  ],
  [
    "Produzione",
    "Production"
  ],
  [
    "Validare GP e unità",
    "Verify GP and units"
  ],
  [
    "Verificare fermi e velocità",
    "Check stoppages and speed"
  ],
  [
    "Recuperare la versione storica",
    "Retrieve historical plan"
  ],
  [
    "Verificare piano, date e movimenti",
    "Review plan, dates and movements"
  ],
  [
    "Lo storico include lag diversi. Filtra un singolo lag per confronti omogenei.",
    "Historical lead times differ. Filter by one lead time for a like-for-like comparison."
  ],
  [
    "Importazione non riuscita",
    "Import failed"
  ],
  [
    "I dati precedenti sono rimasti intatti. Controlla la guida e il modello CSV.",
    "Your previous data is intact. Check the guide and CSV template."
  ],
  [
    "Dati caricati in memoria",
    "Data loaded in memory"
  ],
  [
    "Puoi confrontare fino a 10 scenari",
    "Compare up to 10 scenarios"
  ],
  [
    "Inserisci un nome univoco",
    "Choose a unique name"
  ],
  [
    "Foglio XLSX non supportato",
    "Unsupported XLSX sheet"
  ],
  [
    "XML non valido",
    "Invalid XML"
  ],
  [
    "Usa un foglio con soli valori e massimo 256 colonne",
    "Use values only and up to 256 columns"
  ],
  [
    "Limite file 25 MB",
    "File size limit 25 MB"
  ],
  [
    "Virgolette CSV non chiuse",
    "Unclosed CSV quotes"
  ],
  [
    "Attese da 1 a 50.000 righe dati",
    "Expected 1 to 50,000 data rows"
  ],
  [
    "Colonna assente o ripetuta",
    "Missing or repeated column"
  ],
  [
    "Colonne opzionali duplicate o lag non valido",
    "Duplicate optional columns or invalid lag"
  ],
  [
    "numero colonne",
    "column count"
  ],
  [
    "articolo già presente nel mese",
    "duplicate item for month"
  ],
  [
    "mese YYYY-MM",
    "month YYYY-MM"
  ],
  [
    "lag intero 0–60",
    "integer lag 0–60"
  ],
  [
    "velocità > 0 e OEE in (0,1]",
    "speed > 0 and OEE in (0,1]"
  ],
  [
    "Serve un export completo di 1–50.000 righe",
    "Supply a complete export with 1 to 50,000 rows"
  ],
  [
    "Formato record non valido",
    "Invalid record format"
  ],
  [
    "Massimo 256 colonne",
    "Up to 256 columns"
  ],
  [
    "Scala numerica non supportata",
    "Unsupported numerical scale"
  ],
  [
    "Limite di iterazioni raggiunto",
    "Iteration limit reached"
  ],
  [
    "Seleziona un mese e fino a 100 articoli",
    "Select one month and up to 100 items"
  ],
  [
    "Verifica ore e velocità",
    "Check hours and speed"
  ],
  [
    "Lotto troppo piccolo per la scala dei dati",
    "Lot too small for this scale"
  ],
  [
    "Verifica ore e dimensione lotti",
    "Check hours and lots"
  ],
  [
    "Verifica materiale e dimensione lotti",
    "Check material and lots"
  ],
  [
    "Formato non valido",
    "Invalid format"
  ],
  [
    "Soglie non valide",
    "Invalid thresholds"
  ],
  [
    "Scenario non valido",
    "Invalid scenario"
  ],
  [
    "File non valido",
    "Invalid file"
  ],
  [
    "ZIP non valido",
    "Invalid ZIP"
  ],
  [
    "Archivio troppo grande",
    "Archive too large"
  ],
  [
    "Directory ZIP non valida",
    "Invalid ZIP directory"
  ],
  [
    "Voce ZIP non supportata o limite superato",
    "Unsupported ZIP entry or size limit exceeded"
  ],
  [
    "Dimensione ZIP errata",
    "Wrong ZIP size"
  ],
  [
    "Archivio incompleto",
    "Incomplete archive"
  ],
  [
    "Archivio danneggiato",
    "Damaged archive"
  ],
  [
    "Web Crypto non disponibile. Usa un browser recente su HTTPS o localhost.",
    "Web Crypto unavailable. Use a modern browser on HTTPS or localhost."
  ],
  [
    "Usa una frase di almeno 12 caratteri",
    "Use a passphrase of at least 12 characters"
  ],
  [
    "Archivio troppo grande. Suddividi le fonti.",
    "Archive too large. Split your files."
  ],
  [
    "Formato archivio non valido",
    "Invalid archive format"
  ],
  [
    "Frase errata o archivio danneggiato",
    "Wrong passphrase or damaged archive"
  ],
  [
    "Archivio del browser non disponibile. Puoi usare il file cifrato.",
    "Browser storage unavailable. Use an encrypted file."
  ],
  [
    "Chiudi le altre schede di MasterDemand",
    "Close other MasterDemand tabs"
  ],
  [
    "Operazione annullata. Controlla lo spazio disponibile.",
    "Cancelled. Check storage space."
  ],
  [
    "Dimensione non valida",
    "Invalid size"
  ],
  [
    "Access denied",
    "Access denied"
  ],
  [
    "Versione non disponibile",
    "Version unavailable"
  ],
  [
    "Richiesta o risposta non valida",
    "Invalid request or response"
  ],
  [
    "Verifica servizio, spazio e dipendenze locali",
    "Check service, storage and local dependencies"
  ],
  [
    "Confronto progressivo sugli stessi mesi usando solo dati precedenti. Almeno tre prove per scegliere un modello. La fascia usa l’80° percentile degli errori assoluti a un passo, senza garanzia di copertura.",
    "Rolling tests compare each model over the same months using earlier data only. Selection requires at least three tests. The range uses the 80th percentile of absolute one-step errors. Coverage is not guaranteed."
  ],
  [
    "Prime 500 righe, CSV completo. Proiezioni ricorsive sui consumi. Si usano al massimo gli ultimi 60 mesi consecutivi. I filtri possono accorciare lo storico. Il punteggio serve a scegliere il modello.",
    "First 500 rows. Full CSV available. Recursive consumption projections use the last 60 consecutive months at most. Filters can shorten the series. Model selection uses test scores."
  ],
  [
    "Una differenza positiva indica un costo teorico inferiore nel piano finale. Nessuna sostituzione per versioni mancanti. Prime 100 righe per scarto assoluto, elenco completo nel CSV.",
    "A positive difference indicates a lower theoretical cost for the final plan. Missing versions are excluded. Top 100 absolute differences shown. Full list in CSV."
  ],
  [
    "Stesso perimetro dei filtri per tutte le righe. Le simulazioni rimangono in memoria fino al cambio dati o alla chiusura. Salva il rapporto per conservarne i risultati.",
    "All scenarios use the same filters. Scenarios are held in memory until you change data or close the app. Save a report to keep results."
  ],
  [
    "Controllo settimanale delle eccezioni. In riunione mensile S&OP verifica le cause e confronta i vincoli prima di approvare il piano. I ruoli indicati sono proposte.",
    "Check exceptions weekly. At monthly S&OP meetings review causes and constraints before approving the plan. Roles are suggestions."
  ],
  [
    "Scarica il modello CSV. Su schermi piccoli trovi il modello e la stampa in fondo a questa guida. Accetta anche JSON OData con le stesse colonne. Per il magazzino usa scorta (iniziale), arrivi, scorta_min e costo_reale in euro. Per una linea alternativa compila alt_macchina, alt_velocita e alt_oee. Puoi specificare i minuti di attrezzaggio alternativi con alt_setup. Usa Piani per salvare o ripristinare copie cifrate. Le colonne opzionali storico_N indicano un piano registrato N mesi prima. lead_time, lotto, setup e materiale indicano mesi di anticipo, multiplo produttivo, minuti di attrezzaggio e massimo producibile. Usa una sola unità di misura e una riga per articolo e mese. Per Excel usa il primo foglio standard (sheet1), con valori e mesi testuali AAAA-MM. Le importazioni sostituiscono la sessione, senza salvataggio automatico.",
    "Download the CSV template. On small screens find the template and print button below. You can also use OData JSON with the same fields. For inventory use scorta (opening stock), arrivi, scorta_min and costo_reale in euros. For alternative lines use alt_macchina, alt_velocita, alt_oee and optional alt_setup. Use Plans to save encrypted backups. storico_N is the plan recorded N months earlier. lead_time, lotto, setup and materiale represent lead months, lot size, setup minutes and material cap. Use one unit and one row per item per month. For Excel use sheet1 with values only and YYYY-MM text. Import replaces your session. No autosave."
  ],
  [
    "Baseline, finale e storico sono versioni alternative della domanda complessiva. Definisci a monte come integrare ordini e forecast residuo. Non sommare versioni. Il lag indica l’anticipo dello storico in mesi.",
    "Baseline, final and historical are alternative total demand plans. Decide how acquired orders and residual forecasts should be combined before import. Never add plan versions. Lag is measured in months."
  ],
  [
    "Velocità in unità/minuto, OEE in decimali, GP e costi in €/unità. Ore = volume / (velocità × OEE × 60). Il costo stima eccesso × costo_eccesso più carenza × costo_urgenza per riga.",
    "Use units per minute for speed, decimal OEE and €/unit for GP and costs. Hours = volume / (speed × OEE × 60). Cost = excess × costo_eccesso + shortage × costo_urgenza per row."
  ],
  [
    "WAPE = somma degli errori assoluti / totale di riferimento. Bias = scarto netto / totale di riferimento. Un trattino indica un denominatore nullo. Per esportare in PDF usa Stampa.",
    "WAPE = sum of absolute errors / reference total. Bias = net difference / reference total. A dash indicates a zero denominator. Print to export PDF."
  ]
])captions.set(...pair);
function tr(text){return en?(captions.get(text)??text):text}
function message(text){
  if(!en)return text;
  return String(text).split(' • ').map(v=>tr(v).replace(/^Riga (\d+)/,'Row $1')).join(' • ');
}
