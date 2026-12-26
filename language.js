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
