'use strict';
let lotMode=true,mixMonth='',mixResult;
function inventory(rows){
  const list=Operations.stock(rows,config()),c=Operations.reconcile(rows,config());
  const first=new Map();
  for(const x of list)if(x.need>0&&!first.has(x.id))first.set(x.id,x);
  return `<div class="grid four">
    ${card(L('Sotto scorta','Below target'),first.size,L('Articoli distinti','Distinct items'))}
    ${card(L('Saldi ignoti','Unknown balances'),list.filter(x=>x.opening==null).length,L('Righe senza apertura','Rows without opening stock'))}
    ${card(L('Costi rilevati','Recorded costs'),c.count?eur(c.actual):'—',c.count+' / '+rows.length)}
    ${card(L('Stima − rilevato','Estimate − recorded'),c.count?eur(c.gap):'—',L('Solo coppie disponibili','Matched rows only'))}</div>
    <section class="panel stack"><h2>${L('Primo fabbisogno per articolo','First shortage per item')}</h2>
    <p>${L('Il saldo prosegue tra mesi consecutivi. Una scorta esplicita sostituisce il saldo precedente. I suggerimenti non entrano negli arrivi. I filtri possono interrompere la serie.','Balances carry across consecutive months. Explicit stock resets the balance. Suggestions do not create receipts. Filters may interrupt the series.')}</p>
    ${table(['Articolo','Mese',L('Ordinare entro','Order by'),L('Quantità','Quantity')],[...first.values()].slice(0,200).map(x=>[x.id,x.when,x.order,num(x.need,2)]))}
    <h2>${L('Movimenti mensili','Monthly movements')}</h2>
    ${table(stockColumns(),list.slice(0,500).map(x=>stockRow(x).map(v=>typeof v==='number'?num(v,2):v??'—')))}
    <small>${L('Prime 200 priorità e 500 righe. CSV completo. Confronta solo costi rilevati con lo stesso perimetro e unità della stima.','First 200 priorities and 500 rows. Complete CSV available. Only compare actual costs with matching scope and units.')}</small></section>`;
}
const stockColumns=()=>['Articolo','Mese',...L(['Apertura','Arrivi','Domanda','Saldo','Minimo','Fabbisogno','Ordine'],['Opening','Receipts','Demand','Balance','Minimum','Shortage','Order by'])];
const stockRow=x=>[x.id,x.when,x.opening,x.receipts,x.demand,x.balance,x.safety,x.need,x.order];
function optimizePane(rows){
  const months=[...new Set(rows.map(r=>r.mese))].sort();
  if(!months.includes(mixMonth))mixMonth=months[0];
  const prefix=`<section class="panel stack">
    <div class="row"><h2>${L('Allocazione tra linee','Allocation across lines')}</h2><div class="actions">
    ${select('period','Mese',months,mixMonth)}
    <label>${L('Metodo','Method')}<select id="mixMode">
      <option value="lots" ${lotMode?'selected':''}>${L('Lotti e setup','Lots and setup')}</option>
      <option value="lp" ${lotMode?'':'selected'}>${L('Continuo','Continuous')}</option></select></label></div></div>
    <div class="row"><small>${hours} h · ${L('Minimo','Floor')} ${service}% · OEE × ${efficiency/100}</small><button id="limits">${L('Modifica capacità','Edit capacity')}</button></div>`;
  mixResult=null;
  try{
    const period=rows.filter(x=>x.mese===mixMonth),cfg=config(),lp=Operations.optimize(period,cfg);
    const r=mixResult=lotMode?Operations.batches(period,cfg,lp):lp;
    const active=r.allocations.filter(x=>x.qty>0);
    const status=lotMode?(r.optimal?L('Ricerca esaustiva','Exhaustive search'):L('Piano euristico','Heuristic plan')):L('Ottimo continuo','Continuous optimum');
    return prefix+`<div class="note"><strong>${status}</strong> · GP ${eur(r.margin)} · ${L('Minimo scoperto','Unmet floor')} ${num(r.missing,2)}
      ${lotMode?`<br><small>${L('Senza lotti e setup','Without lots and setups')} · GP ${eur(lp.margin)} · ${L('Minimo scoperto','Unmet floor')} ${num(lp.missing,2)}</small>`:''}</div>
      ${table(['Macchina','Ore',L('Disponibili','Available'),L('Utilizzo','Utilization')],[...r.machines].map(([name,t])=>{
        const used=Planning.sum(active.filter(x=>x.name===name),x=>x.minutes);
        return [name,num(used/60,2),num(t/60,2),pct(t?used/t:null)];
      }))}
      <h3>${L('Sequenza per linea','Line sequence')}</h3>
      ${active.length?table(['Macchina','Articolo',L('Unità','Units'),...(lotMode?L(['Lotti','Setup min','Inizio min','Fine min'],['Lots','Setup min','Start min','End min']):[]),'Minuti','GP €'],
        active.map(x=>[x.name,x.id,num(x.qty,3),...(lotMode?[x.lots,num(x.setup,2),num(x.start,2),num(x.end,2)]:[]),num(x.minutes,2),num(x.margin,2)])):
        `<p>${L('Nessuna quantità assegnata. Verifica capacità, lotti e materiale.','Nothing assigned. Check capacity, lots and material.')}</p>`}
      <small>${lotMode?L('Minuti dal primo minuto disponibile su ogni macchina, setup incluso. La sequenza presuppone che le linee possano lavorare in parallelo.','Minutes from each machine’s first available minute, including setup. Lines can operate concurrently.'):L('Quantità frazionabili senza setup o lotti.','Fractional quantities without setups or lots.')}</small>
      <details ${r.missing>0?'open':''}><summary>${L('Copertura per articolo','Coverage by item')}</summary>
      ${table(['Articolo','Minimo',L('Limite','Limit'),L('Prodotto','Output'),'Deficit'],r.jobs.map(x=>[x.id,num(x.floor,2),num(x.cap,2),num(x.qty,2),num(shortfall(x.floor,x.qty),2)]))}</details>
      <details><summary>${L('Ipotesi di calcolo','Assumptions')}</summary>
      <p>${L('Prima si riducono le unità mancanti sui minimi, poi si massimizza il GP. Il materiale è condiviso tra le due linee dello stesso articolo. Il filtro macchina seleziona la linea primaria.','Minimize unmet units first, then maximize GP. Material is shared across both routes for each item. Machine filters use the primary line.')}</p>
      <p>${L('In modalità lotti il multiplo predefinito è 1. Ogni articolo paga un setup su ogni linea usata. Sui casi più grandi si confrontano sette piani senza garanzia di ottimalità. Sono esclusi turni, calendari e cambi dipendenti dalla sequenza.','Default lot size is 1. Each item incurs one setup on each line used. Larger instances compare seven candidates without guaranteeing optimality. Shifts, calendars and sequence-dependent changeovers are excluded.')}</p></details></section>`;
  }catch(e){mixResult=null;return prefix+'<p class="note">'+esc(message(e.message))+'</p></section>'}
}
function mixExport(){
  const columns=['mese','metodo','articolo','macchina','qta','minuti','gp','lotto','n_lotti','setup_min','inizio_min','fine_min','minimo_articolo','deficit_articolo'];
  const jobs=new Map(mixResult.jobs.map(j=>[j.id,j])),seen=new Set();
  return [columns,...mixResult.allocations.map(x=>{
    const j=jobs.get(x.id),first=!seen.has(x.id);
    seen.add(x.id);
    return [mixMonth,lotMode?(mixResult.optimal?'esaustivo':'euristico'):'continuo',x.id,x.name,x.qty,x.minutes,x.margin,
      x.lot,x.lots,x.setup,x.qty?x.start:null,x.qty?x.end:null,first?j.floor:null,first?shortfall(j.floor,j.qty):null];
  })];
}
function snapshot(){
  return {format:'MasterDemand/session-1',data,source,cfg:config(),scenarios,thresholds,horizon,filters,lotMode,mixMonth,calendars,recoverLots,searchOrder};
}
function restoreState(state){
  if(state?.format!=='MasterDemand/session-1')throw Error('Formato non valido');
  if(Object.hasOwn(state,'searchOrder')&&typeof state.searchOrder!=='boolean')throw Error('searchOrder');
  if(Object.hasOwn(state,'recoverLots')&&typeof state.recoverLots!=='boolean')throw Error('recoverLots');
  const next=Operations.records(state.data),calendar=checkedCalendars(state.calendars);
  function clean(x){
    const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
    if(!['baseline','storico','finale'].includes(x.plan)||!['consumi','ordini'].includes(x.reference)||
      !between(x.factor,.6,1.4)||!between(x.hours,0,744)||!between(x.efficiency,.1,1.5)||!between(x.service,0,1)||
      !Object.values(x.overrides).every(v=>between(v,0,744)))throw Error('Scenario non valido');
    const {plan,reference,factor,hours,service,efficiency,overrides}=x;
    return {plan,reference,factor,hours,service,efficiency,overrides};
  }
  const cfg=clean(state.cfg),saved=state.scenarios.slice(0,10).map(x=>({name:String(x.name).slice(0,60),cfg:clean(x.cfg)}));
  if(!Object.keys(thresholds).every(k=>Number.isFinite(state.thresholds[k])&&state.thresholds[k]>=0&&state.thresholds[k]<=(k==='oee'?1:5)))throw Error('Soglie non valide');
  const currentFilters=Object.fromEntries(Object.keys(filters).map(k=>[k,String(state.filters[k]??'')]));
  if(!confirm(L('Sostituire il piano in memoria?','Replace current plan?')))return false;
  forgetSync();calendars=calendar;recoverLots=state.recoverLots!==false;searchOrder=state.searchOrder===true;data=next;source=String(state.source);scenarios=saved;
  ({plan,reference,factor,hours,overrides}=cfg);service=Math.round(cfg.service*100);efficiency=Math.round(cfg.efficiency*100);
  horizon=[1,3,6,12].includes(state.horizon)?state.horizon:3;
  for(const k of Object.keys(thresholds))thresholds[k]=state.thresholds[k];
  Object.assign(filters,currentFilters);page=0;lotMode=state.lotMode!==false;mixMonth=String(state.mixMonth||'');
  return true;
}
async function archive(){
  const keys=await Vault.run('keys').catch(()=>[]);
  modal(L('Piani cifrati','Encrypted plans'),`<p>${L('Salva dati, filtri e scenari. Conserva una copia su file e la frase separatamente. La frase non è recuperabile.','Save data, filters and scenarios. Keep a file backup and the passphrase separately. Lost passphrases cannot be recovered.')}</p>
    <label>${L('Frase segreta · minimo 12 caratteri','Passphrase · 12 characters minimum')}<input type="password" autocomplete="off" id="secret"></label>
    <div class="actions"><button id="keep" class="primary">${L('Salva nel browser','Save in browser')}</button><button id="backup">${L('Scarica file','Download file')}</button></div>
    <select id="versions" aria-label="Versions">${options(keys.reverse(),keys[0])}</select>
    <div class="actions"><button id="load" ${keys.length?'':'disabled'}>${L('Ripristina','Restore')}</button><button id="drop" ${keys.length?'':'disabled'}>${L('Elimina','Delete')}</button></div>
    <label>${L('Apri file cifrato','Open encrypted file')}<input type="file" id="packet" accept=".mdplan"></label><p role="status" id="status"></p>`);
  const status=$('status'),active=()=>status.isConnected&&$('box').open;
  let busy=false;
  const act=fn=>async()=>{
    if(busy||!active())return;
    busy=true;status.textContent='…';
    try{await fn($('secret').value);status.textContent='OK'}catch(e){status.textContent=message(e.message)}
    finally{busy=false}
  };
  $('keep').onclick=act(async p=>{await Vault.run('save',new Date().toISOString(),await Vault.seal(snapshot(),p));if(!active())return;await archive();$('status').textContent=L('Piano salvato','Plan saved')});
  $('backup').onclick=act(async p=>save('MasterDemand.mdplan',JSON.stringify(await Vault.seal(snapshot(),p))));
  const open=async(packet,p)=>{const state=await Vault.unseal(packet,p);if(active()&&restoreState(state)){$('box').close();render()}};
  $('load').onclick=act(async p=>open((await Vault.run('get',$('versions').value)).packet,p));
  $('drop').onclick=act(async()=>{if(confirm(L('Eliminare questa versione?','Delete this version?'))){await Vault.run('delete',$('versions').value);if(active())await archive()}});
  $('packet').onchange=act(async p=>{const f=$('packet').files[0];$('packet').value='';if(!f||f.size>129000000)throw Error('File non valido');await open(JSON.parse(await f.text()),p)});
}
function modelContext(){
  const rows=visibleRows().filter(r=>page<7||r.mese===mixMonth);
  const context={rows:rows.length,plan,reference,factor,kpi:metrics(rows,plan,reference,factor)};
  if(page===8){
    context.month=mixMonth;
    if(rows.length&&shiftResult){
      const {minutes,missing,margin,delayed,produced,recovered}=shiftResult;
      context.simulation={method:'shifts',minutes,missing,margin,delayed,produced,recovered};
    }else context.simulation=null;
  }else if(page===7){
    context.month=mixMonth;
    context.simulation=rows.length&&mixResult?{
      method:lotMode?(mixResult.optimal?'exhaustive':'heuristic'):'continuous',
      margin:mixResult.margin,missing:mixResult.missing,
      hours:Planning.sum(mixResult.allocations,x=>x.minutes)/60,
      produced:Planning.sum(mixResult.jobs,x=>x.qty)
    }:null;
  }else context.simulation=Planning.scenario(rows,config());
  return JSON.stringify(context,null,2);
}
function diagnostics(rows){
  const a=metrics(rows,plan,reference,factor),cfg=config();
  const top=groups(rows,r=>r.articolo).map(([id,items])=>({id,a:metrics(items,plan,reference,factor)})).sort((x,y)=>y.a.abs-x.a.abs).slice(0,5);
  const production=Planning.schedule(rows,cfg).filter(x=>x.missing>0).sort((a,b)=>b.missing-a.missing);
  const explain=L('Gli errori che si compensano riducono il bias. Il WAPE conserva gli errori assoluti.','Offsetting errors reduce bias. WAPE keeps absolute errors.');
  modal(L('Diagnosi del piano','Plan diagnostics'),`<p>${L('Regole locali · dati filtrati · ipotesi da verificare','Local rules · filtered data · verify assumptions')}</p>
    <h3>${L('Dove si concentra l’errore?','Where is the error concentrated?')}</h3>
    <p>WAPE ${pct(a.wape)} · Bias ${pct(a.bias)}. ${explain}</p>
    ${table(['Articolo',L('Errore assoluto','Absolute error'),L('Quota','Share')],top.map(x=>[x.id,num(x.a.abs,2),pct(a.abs?x.a.abs/a.abs:null)]))}
    <h3>${L('Quali linee controllare?','Which lines need review?')}</h3>
    <p>${production.length?L('Verifica ore disponibili, materiale, lotti e setup sulle linee con minimi scoperti.','Check hours, material, lots and setups on lines with unmet floors.'):L('I minimi sono rispettati nella simulazione di capacità.','The capacity simulation meets all floors.')}</p>
    ${production.length?table([L('Periodo e linea','Period and line'),'Deficit'],production.slice(0,5).map(x=>[x.name,num(x.missing,2)])):''}
    <div class="actions"><button id="review">${L('Esamina eccezioni','Review exceptions')}</button><button id="ask">${L('Chiedi al modello locale','Ask local model')}</button></div>`);
  $('review').onclick=()=>{$('box').close();page=5;render()};
  $('ask').onclick=()=>servicePane(true);
}
