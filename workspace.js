'use strict';
let mixMonth='',mixResult;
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
  const prefix=`<section class="panel stack"><div class="row"><h2>${L('Allocazione tra linee','Allocation across lines')}</h2>${select('period','Mese',months,mixMonth)}</div>
  <p>${L('Programmazione lineare continua. Massimizza prima le unità coperte entro i minimi sugli ordini, poi il GP. Include materiali e ore. Esclude setup e arrotondamento ai lotti. Per questi vincoli usa Capacità. Il filtro macchina seleziona la linea primaria.','Continuous LP. Maximizes units covered up to order floors, then GP. Includes material and hours. Use Capacity for setups and lot sizes. Machine filters select primary lines.')}</p>
  <div class="row"><small>${hours} h · ${service}% · OEE × ${efficiency/100}</small><button id="limits">${L('Modifica capacità','Edit capacity')}</button></div>`;
  mixResult=null;
  try{
    const r=mixResult=Operations.optimize(rows.filter(x=>x.mese===mixMonth),config());
    return prefix+`<div class="note">GP ${eur(r.margin)} · ${L('Minimo scoperto','Unmet floor')} ${num(r.missing,2)}</div>
      ${table(['Macchina','Ore',L('Disponibili','Available')],[...r.machines].map(([name,t])=>[name,num(Planning.sum(r.allocations.filter(x=>x.name===name),x=>x.minutes)/60,2),num(t/60,2)]))}
      ${table(['Articolo','Macchina',L('Unità','Units'),'Minuti','GP €'],r.allocations.map(x=>[x.id,x.name,num(x.qty,2),num(x.minutes,1),num(x.margin,2)]))}
      ${table(['Articolo','Minimo','Deficit'],r.jobs.map(x=>[x.id,num(x.floor,2),num(Math.max(0,x.floor-x.qty),2)]))}</section>`;
  }catch(e){return prefix+'<p class="note">'+esc(e.message)+'</p></section>'}
}
function snapshot(){
  return {format:'MasterDemand/session-1',data,source,cfg:config(),scenarios,thresholds,horizon,filters};
}
function restoreState(state){
  if(state?.format!=='MasterDemand/session-1')throw Error('Formato non valido');
  const next=Operations.records(state.data);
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
  data=next;source=String(state.source);scenarios=saved;
  ({plan,reference,factor,hours,overrides}=cfg);service=Math.round(cfg.service*100);efficiency=Math.round(cfg.efficiency*100);
  horizon=[1,3,6,12].includes(state.horizon)?state.horizon:3;
  for(const k of Object.keys(thresholds))thresholds[k]=state.thresholds[k];
  Object.assign(filters,currentFilters);page=0;mixMonth='';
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
  const act=fn=>async()=>{
    const status=$('status');status.textContent='…';
    try{await fn($('secret').value);status.textContent='OK'}catch(e){status.textContent=e.message}
  };
  $('keep').onclick=act(async p=>{await Vault.run('save',new Date().toISOString(),await Vault.seal(snapshot(),p));await archive();$('status').textContent=L('Piano salvato','Plan saved')});
  $('backup').onclick=act(async p=>save('MasterDemand.mdplan',JSON.stringify(await Vault.seal(snapshot(),p))));
  const open=async(packet,p)=>{if(restoreState(await Vault.unseal(packet,p))){$('box').close();render()}};
  $('load').onclick=act(async p=>open((await Vault.run('get',$('versions').value)).packet,p));
  $('drop').onclick=act(async()=>{if(confirm(L('Eliminare questa versione?','Delete this version?'))){await Vault.run('delete',$('versions').value);await archive()}});
  $('packet').onchange=act(async p=>{const f=$('packet').files[0];$('packet').value='';if(!f||f.size>129000000)throw Error('File non valido');await open(JSON.parse(await f.text()),p)});
}
function modelContext(){
  const rows=data.filter(r=>Object.entries(filters).every(([k,v])=>!v||String(r[k])===v));
  return JSON.stringify({rows:rows.length,plan,reference,factor,kpi:metrics(rows,plan,reference,factor),simulation:Planning.scenario(rows,config())},null,2);
}
function diagnostics(rows){
  const a=metrics(rows,plan,reference,factor),cfg=config();
  const top=groups(rows,r=>r.articolo).map(([id,items])=>({id,a:metrics(items,plan,reference,factor)})).sort((x,y)=>y.a.abs-x.a.abs).slice(0,5);
  const production=Planning.schedule(rows,cfg).filter(x=>x.missing>1e-6).sort((a,b)=>b.missing-a.missing);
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
