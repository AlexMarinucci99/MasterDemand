'use strict';
let data=industrialDemo(),source='Demo sintetica',page=0,plan='finale',reference='consumi',factor=1,hours=40;
let filtersExpanded=false;
const filters={famiglia:'',macchina:'',mese:'',lag:''};
const labels=['Panoramica','Articoli','Capacità','Previsioni','Storico','S&OP','Magazzino','Mix linee','Turni'];
const num=(n,d=0)=>n==null?'—':n.toLocaleString(en?'en-GB':'it-IT',
  n&&Math.abs(n)<.5*10**(-d)?{maximumSignificantDigits:3}:{maximumFractionDigits:d});
const pct=x=>x==null?'—':num(x*100,2)+'%',eur=n=>num(n)+' €';
const select=(id,label,list,v)=>`<label>${label}<select id="${id}">${list.map((k,i)=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(en?(i===0&&k===''?'All':['plan','ref'].includes(id)?({finale:'final',storico:'historical',ordini:'orders',consumi:'consumption'}[k]||k):k):k||'Tutti')}</option>`).join('')}</select></label>`;
const card=(label,x,sub)=>`<div class="panel"><small>${label}</small><div class="kpi">${x}</div><small>${sub}</small></div>`;
function table(headers,rows){
  return `<div class="table"><table><thead><tr>${headers.map(x=>`<th>${esc(tr(x))}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
}
function chart(rows){
  const all=groups(rows,r=>r.mese).map(([m,g])=>[m,metrics(g,plan,reference,factor)]);
  const series=all.slice(-60);
  const w=Math.max(625,series.length*47+76),max=Math.max(1,...series.flatMap(([,a])=>[a.volume,a.ref]))*1.12;
  const x=i=>65+(w-90)*(i+.5)/series.length,y=v=>225-196*v/max;
  const grid=[0,1,2,3,4].map(i=>`<path stroke="var(--line)" d="M58 ${y(i*max/4)}H${w-10}"/><text x="52" y="${y(i*max/4)+4}" text-anchor="end">${Intl.NumberFormat(en?'en':'it',{notation:'compact'}).format(i*max/4)}</text>`).join('');
  const plots=['volume','ref'].map((k,j)=>{
    const color=j?'var(--ink)':'var(--accent)',points=series.map(([,a],i)=>x(i)+','+y(a[k])).join(' ');
    return `<polyline points="${points}" stroke="${color}" fill="none" stroke-width="3" stroke-linejoin="round" ${j?'':'stroke-dasharray="7 4"'}/>`+series.map(([m,a],i)=>`<circle cx="${x(i)}" cy="${y(a[k])}" r="4.6" stroke="var(--paper)" stroke-width="2" fill="${color}"><title>${m} · ${tr(j?reference:plan)} · ${num(a[k],2)}</title></circle>`).join('');
  }).join('');
  return `${all.length>60?"<small>Grafico limitato agli ultimi 60 mesi</small>":""}<div class="table"><svg viewBox="0 0 ${w} 264" width="100%" style="min-width:${w}px;display:block" role="img" aria-label="${L('Volumi mensili, dati disponibili nella tabella sottostante','Monthly volumes, values in table below')}" font-size="12" fill="var(--ink)">${grid}${plots}${series.map(([m],i)=>`<text x="${x(i)}" y="250" text-anchor="middle">${m.slice(5)}/${m.slice(2,4)}</text>`).join('')}</svg></div>
  <details><summary>Valori mensili</summary>${table(['Mese',plan,reference,'WAPE'],all.map(([m,a])=>[m,num(a.volume,2),num(a.ref,2),pct(a.wape)]))}</details>`;
}
function summary(rows,a){
  const versions=['baseline','storico','finale'].map(k=>[k,metrics(rows,k,reference)]);
  const scale=Math.max(...versions.map(([,b])=>b.cost),1);
  return `<div class="grid four">
    ${card('Accuratezza',pct(a.accuracy),'1 − WAPE')}
    ${card('WAPE',pct(a.wape),'Errore per articolo e mese')}
    ${card('Bias',pct(a.bias),a.bias==null?'Riferimento nullo':a.bias<0?'Sottostima complessiva':a.bias>0?'Sovrastima complessiva':'In equilibrio')}
    ${card('Costo ipotetico',eur(a.cost),'Eccessi e urgenze')}</div>
    <div class="grid two"><section class="panel"><div class="row"><h2>Volumi mensili</h2><div class="actions"><span class="chip">┄ ${L('Piano','Plan')} ${en?({finale:'final',storico:'historical',baseline:'baseline'})[plan]:plan}</span><span class="tag">● ${en?(reference==='ordini'?'orders':'consumption'):reference}</span></div></div>${chart(rows)}</section>
    <section class="panel stack"><h2>Costo per versione</h2><small>Prima della variazione simulata</small>
    ${versions.map(([k,b])=>`<div><div class="row"><b style="text-transform:capitalize">${tr(k)}</b><strong>${eur(b.cost)}</strong></div><div class="track"><div style="width:${100*b.cost/scale}%;background:${plan===k?'var(--accent)':'var(--ink)'}"></div></div><small>WAPE ${pct(b.wape)}</small></div>`).join('')}
    <div class="note">${new Set(rows.map(r=>r.lag)).size>1?'Lo storico include lag diversi. Filtra un singolo lag per confronti omogenei.':L('Piano storico rilevato '+rows[0].lag+' mesi prima del mese di riferimento.','Historical plan captured '+rows[0].lag+' months before the target month.')}</div></section></div>
    <section class="panel"><div class="row"><h2>Impatto dello scenario</h2><button class="link" id="more">Esamina articoli →</button></div>
    ${table(['Eccesso','Costo eccesso','Carenza','Costo urgenze','Ore in eccesso','Ordini − consumi'],[[num(a.excess),eur(a.hold),num(a.short),eur(a.rush),num(a.extraHours,1),num(a.delta)]])}
    <p style="margin-top:12px">Stima a costi unitari costanti. Un errore di previsione non dimostra una perdita effettiva.</p></section>`;
}
function items(rows){
  const list=groups(rows,r=>r.articolo).map(([id,g])=>[id,metrics(g,plan,reference,factor)]).sort((a,b)=>b[1].cost-a[1].cost);
  return `<section class="panel"><h2>Priorità per costo stimato</h2><p>${list.length} ${L('articoli · Prime 500 righe · Errori assoluti calcolati prima dell’aggregazione.','items · First 500 rows · Absolute errors computed before aggregation.')}</p>${table(['Articolo','Piano',reference,'Δ ordini − consumi','WAPE','Bias','Ore piano','Costo'],list.slice(0,500).map(([id,a])=>[id,num(a.volume),num(a.ref),num(a.delta),pct(a.wape),pct(a.bias),num(a.hours,1),eur(a.cost)]))}</section>`;
}
let service=80,efficiency=100,horizon=3,overrides={},scenarios=[];
const thresholds={wape:.2,bias:.1,oee:.75};
const config=()=>({plan,reference,factor,hours,service:service/100,efficiency:efficiency/100,overrides:{...overrides}});
const numeric=(id,label,v,min,max,step=1)=>`<label>${label}<input type="number" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}" required></label>`;
const headers=['Scenario','Servizio ordini','Scoperto minimo','Ore','GP €','GP teorico non allocato €','Costo errore €'];
const line=(name,v)=>[name,pct(v.service),num(v.missing),num(v.hours,1),num(v.margin,2),num(v.lostGP,2),num(v.cost,2)];
function industrialDemo(){
  return demo().map((r,i)=>({...r,storico_1:Math.round((r.finale*2+r.storico)/3),
    storico_2:Math.round((r.finale+r.storico*2)/3),lead_time:1+i%3,lotto:i%2?25:10,setup:15+i%3*5,
    scorta:i<12?850:undefined,arrivi:Math.round(r.finale*.96),scorta_min:500,
    costo_reale:Math.round(metrics([r]).cost*.94),alt_setup:20+i%3*5,alt_macchina:i%2?'Linea 1':'Linea 2',alt_velocita:17+i%8,alt_oee:.8,
    materiale:Math.round(r.finale*(i%4?1.2:.88))}));
}
function capacity(rows){
  const cfg=config(),mix=Planning.schedule(rows,cfg),s=Planning.scenario(rows,cfg);
  return `<section class="panel stack">
    <div class="row"><h2>Vincoli di produzione</h2><button id="custom">Ore per linea e mese</button></div>
    <div class="actions">${numeric('hours','Ore standard / mese',hours,0,744,.25)}
    ${numeric('service','Minimo su ordini (%)',service,0,100)}
    ${numeric('efficiency','Moltiplicatore OEE (%)',efficiency,10,150)}
    <button id="apply" class="primary">Applica parametri</button></div>
    <small>${Object.keys(overrides).length} ${L('eccezioni sulle ore. Prima il minimo sugli ordini, poi il GP positivo per minuto. Il minimo può superare il piano. I filtri assegnano l’intera capacità alle sole righe visibili.','hour overrides. Order floors come first, then positive GP per minute. Floors can exceed plan. Filters allocate all capacity to visible rows.')}</small>
    </section>
    <div class="grid four">${card('Copertura ordini',pct(s.service),'Quantità coperta sul totale')+card('Minimo scoperto',num(s.missing,1),'Unità sotto il vincolo')+card('GP allocato',eur(s.margin),num(s.hours,1) +L(' ore impegnate',' hours used'))+card('GP non allocato',eur(s.lostGP),'Potenziale teorico positivo')}</div>
    <section class="panel stack"><h2>Piano per linea</h2>
    <div class="note">${s.missing>0?L('Il piano non soddisfa tutti i minimi. Verifica prima le righe con deficit.','Some floors are unmet. Review deficits first.'):L('Minimi rispettati nella simulazione.','All floors met in the simulation.')} ${L('Il calcolo è euristico con lotti, materiale e setup. Il GP non allocato non è una perdita certa.','Heuristic plan with lots, material and setup. Unallocated GP is not a confirmed loss.')}</div>
    ${mix.sort((a,b)=>b.missing-a.missing).map(p=>`<details><summary class="${p.missing>0?'negative':''}">${esc(p.name)} · ${num(p.used,1)} / ${num(p.capacity,2)} h · GP ${eur(p.margin)} · ${tr('Minimo scoperto')} ${num(p.missing,1)}</summary>${table(['Articolo','GP €/min','Minimo','Richiesto','Lotto','Max fattibile per materiale e piano','Setup min','Prodotto','Deficit','Minuti','GP €'],p.detail.map(d=>[d.id,num(d.gpMin,3),num(d.floor,2),num(d.requested,2),d.lot,num(d.max,2),d.setup,num(d.qty,2),num(d.missing,2),num(d.minutes,1),num(d.margin,2)]))}</details>`).join('')}</section>`;
}
function forecasts(rows){
  const list=Planning.project(rows,horizon),check=Planning.holdout(rows);
  return `<section class="panel stack"><div class="row"><h2>Proiezioni per articolo</h2>${select('horizon','Orizzonte in mesi',['1','3','6','12'],String(horizon))}</div>
    <div class="note">${L('Prova indipendente','Independent check')} · ${check.target} · ${check.count}/${check.available} ${L('articoli con almeno 6 mesi precedenti','items with 6+ previous months')}<br>
    WAPE ${L('modello selezionato','selected model')} ${pct(check.selected)} · ${L('ultimo valore','last value')} ${pct(check.naive)}
    ${check.selected!=null&&check.selected>check.naive?L(' · In questo mese l’ultimo valore ha un errore minore.',' · Last value performed better this month.'):''}</div>
    <p>Confronto progressivo sugli stessi mesi usando solo dati precedenti. Almeno tre prove per scegliere un modello. La fascia usa l’80° percentile degli errori assoluti a un passo, senza garanzia di copertura.</p>
    ${table(['Articolo','Storico utile','Esclusi','Prove','Metodo','WAPE prova','Inizio',...Array.from({length:horizon},(_,i)=>'M+'+(i+1))],list.slice(0,500).map(f=>[f.id,f.n,f.ignored,f.count,tr(f.model),pct(f.wape),f.future[0].when,...f.future.map(p=>num(p.q,1))]))}
    <details><summary>Confronto dei modelli e fascia per il primo mese</summary>
    ${table(['Articolo','Ultimo','Media 3','Livellamento','Ridge','Stagionale','Basso','Alto'],list.slice(0,500).map(f=>[f.id,...Array.from({length:5},(_,i)=>pct(f.scores[i]?.wape)),num(f.future[0].low),num(f.future[0].high)]))}</details>
    <small>Prime 500 righe, CSV completo. Proiezioni ricorsive sui consumi. Si usano al massimo gli ultimi 60 mesi consecutivi. I filtri possono accorciare lo storico. Il punteggio serve a scegliere il modello.</small></section>`;
}
const auditColumns=['Articolo','Mese','Decisione','Anticipo','Piano iniziale','Finale','Riferimento','Δ costo €'];
function audit(rows){
  const c=Planning.compare(rows,reference),list=Planning.exposure(rows,reference);
  const known=list.filter(x=>x.impact!=null);
  const diff=c.baseline.wape==null?null:100*(c.baseline.wape-c.final.wape);
  return `<div class="grid four">${card('Coppie confrontabili',c.count+' / '+rows.length,'Tutti i lag presenti')+card('Al momento dell’acquisto',known.length+' / '+list.length,'Piano disponibile al lead time')+card('Variazione WAPE',diff==null?'—':num(diff,2)+' pp','Baseline meno finale')+card('Differenza di costo',known.length?eur(Planning.sum(known,x=>x.impact)):'—','Iniziale meno finale · coppie note')}</div>
    <section class="panel stack"><h2>Precisione per anticipo</h2><p>Le versioni sono confrontate solo sulle stesse coppie articolo-mese. La variazione dello scenario non si applica.</p>
    ${c.count?table(['Versione','Disponibili','WAPE','Bias','Costo €','Δ vs finale €'],[...c.versions.map(v=>['M−'+v.n,v.available,v.a]),['Baseline',rows.length,c.baseline],[tr('Finale'),rows.length,c.final]].map(([k,n,a])=>[k,n,pct(a.wape),pct(a.bias),num(a.cost,2),num(a.cost-c.final.cost,2)])):'<div class="note">Nessuna coppia coperta da tutti i lag.</div>'}
    <h2>Cosa si sapeva alla data d’acquisto?</h2><p>Una differenza positiva indica un costo teorico inferiore nel piano finale. Nessuna sostituzione per versioni mancanti. Prime 100 righe per scarto assoluto, elenco completo nel CSV.</p>
    ${table(auditColumns,list.slice(0,100).map(d=>[d.id,d.target,d.decision,d.lead,num(d.early),num(d.final),num(d.actual),num(d.impact,2)]))}</section>`;
}
function steering(rows){
  const risks=Planning.warnings(rows,plan,reference,factor,thresholds);
  const s=Planning.scenario(rows,config());
  return `<section class="panel stack"><div class="row"><h2>Confronto scenari</h2><div class="actions"><button id="saveScenario" class="primary">＋ Salva scenario</button><button id="report">${L('Rapporto S&amp;OP','S&amp;OP report')}</button></div></div>
    <p>Stesso perimetro dei filtri per tutte le righe. Le simulazioni rimangono in memoria fino al cambio dati o alla chiusura. Salva il rapporto per conservarne i risultati.</p>
    ${table(headers,[line(tr('Attuale'),s),...scenarios.map(x=>line(x.name,Planning.scenario(rows,{...x.cfg,reference})))])}
    ${scenarios.map((x,i)=>`<div class="row"><small>${esc(x.name)} · ${tr(x.cfg.plan)} × ${num(x.cfg.factor,2)} · ${x.cfg.hours} h · ${L('minimo','floor')} ${pct(x.cfg.service)} · OEE × ${num(x.cfg.efficiency,2)}</small><div class="actions"><button data-recall="${i}">Applica</button><button data-forget="${i}">Rimuovi</button></div></div>`).join('')}</section>
    <section class="panel stack" style="margin-top:16px"><h2>${L('Eccezioni da discutere','Exceptions to review')} · ${risks.length}</h2>
    <div class="actions">${numeric('wape','WAPE superiore a (%)',Math.round(thresholds.wape*100),0,500)+numeric('bias','|Bias| superiore a (%)',Math.round(thresholds.bias*100),0,500)+numeric('oee','OEE medio sotto (%)',Math.round(thresholds.oee*100),0,100)}<button id="risk">Aggiorna</button></div>
    ${riskTable(risks.slice(0,500))}<small>${L("Prime 500 eccezioni · CSV e rapporto completi.","First 500 exceptions · Full CSV and report.")}</small><small>Controllo settimanale delle eccezioni. In riunione mensile S&amp;OP verifica le cause e confronta i vincoli prima di approvare il piano. I ruoli indicati sono proposte.</small></section>`;
}
function riskTable(risks){
  return table(['Articolo','Segnali','WAPE','Bias','OEE medio','Costo €','Responsabile','Azione'],risks.map(x=>[x.id,x.flags.map(tr).join(' · '),pct(x.a.wape),pct(x.a.bias),pct(x.oee),num(x.a.cost,2),tr(x.owner),tr(x.action)]));
}
function downloadBoard(rows){
  const cfg=config(),a=metrics(rows,plan,reference,factor),s=Planning.scenario(rows,cfg);
  const html=`<!DOCTYPE html><html lang="${en?'en':'it'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${L('Rapporto S&amp;OP','S&amp;OP report')}</title>
  <style>body{font:15px/1.5 system-ui;color:#17243c;margin:5%}h1,h2{color:#2849ac}table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:7px;border-bottom:1px solid #dfe4ee}th{background:#edf1fa}tr{break-inside:avoid}.table{overflow:auto}p,td{overflow-wrap:anywhere}@page{size:A4 landscape;margin:10mm}@media print{body{margin:0}.table{overflow:visible}table{font-size:10px}}</style>
  <h1>MasterDemand · ${L('Rapporto S&amp;OP','S&amp;OP report')}</h1><p>${esc(source)} · ${new Date().toLocaleDateString(en?'en-GB':'it-IT')} · ${rows.length} ${L('osservazioni ·','rows ·')} ${esc(JSON.stringify(filters))}</p>
  <p>${tr('Piano')} ${tr(plan)} × ${num(factor,2)} ${L('· riferimento','· reference')} ${tr(reference)} · WAPE ${pct(a.wape)} · bias ${pct(a.bias)} · ${L('minimo','floor')} ${service}% ${L('· ore base','· base hours')} ${hours} · OEE × ${efficiency/100}.</p>
  <h2>${L('Scenari sullo stesso perimetro','Scenarios with common filters')}</h2>${table(headers,[line(tr('Attuale'),s),...scenarios.map(x=>line(x.name,Planning.scenario(rows,{...x.cfg,reference})))])}
  <h2>${L('Assunzioni','Assumptions')}</h2>${[{name:tr('Attuale'),cfg},...scenarios].map(x=>`<p>${esc(x.name)} · ${esc(JSON.stringify({...x.cfg,reference}))}</p>`).join('')}
  <h2>${L('Vincoli per macchina','Machine constraints')}</h2>${table(['Periodo e linea','Ore','Disponibili','Minimo scoperto','GP €'],Planning.schedule(rows,cfg).map(p=>[p.name,num(p.used,2),p.capacity,num(p.missing),num(p.margin,2)]))}
  <h2>${L('Eccezioni e responsabilità suggerite','Exceptions and suggested owners')}</h2><p>WAPE &gt; ${pct(thresholds.wape)} · |Bias| &gt; ${pct(thresholds.bias)} · OEE &lt; ${pct(thresholds.oee)}</p>${riskTable(Planning.warnings(rows,plan,reference,factor,thresholds))}
  <p>${L('Stime lineari per eccesso e urgenza. GP teorico non allocato e costo degli errori non sono sommabili. Validare con pianificazione e controllo di gestione. Allocazione euristica.','Linear estimates for excess and rush costs. Do not add unallocated GP to error costs. Validate with planning and controlling. Allocation is heuristic.')}</p></html>`;
  save('MasterDemand-SOP.html',html,'text/html;charset=utf-8');
}
function wire(rows){
  function values(keys){
    for(const k of keys)if(!$(k).reportValidity())return false;
    return true;
  }
  if(page===8){
    $('period').onchange=e=>{mixMonth=e.target.value;render()};
    $('limits').onclick=()=>{page=2;render()};
    $('editShifts').onclick=editShifts;
    $('recoverLots').onchange=e=>{recoverLots=e.target.checked;render()};
    $('searchOrder').onchange=e=>{searchOrder=e.target.checked;render()};
    if($('tryFlow'))$('tryFlow').onclick=exampleFlow;
    if($('flowCSV'))$('flowCSV').onclick=()=>saveTable('MasterDemand-'+mixMonth+'-groups',flowRows(shiftResult));
    if($('dayChartDate'))$('dayChartDate').onchange=refreshDay;
    if($('dayOnly'))$('dayOnly').onchange=refreshDay;
    if($('gapCSV'))$('gapCSV').onclick=()=>saveTable('MasterDemand-'+mixMonth+'-gaps',gapRows(shiftResult));
    if($('crewCSV'))$('crewCSV').onclick=()=>saveTable('MasterDemand-'+mixMonth+'-crew',crewRows(shiftResult));
    $('export').disabled=!shiftResult;
    if($('erpOut'))$('erpOut').onclick=prepareERP;
  }
  if(page===7){
    $('mixMode').onchange=e=>{lotMode=e.target.value==='lots';render()};
    $('period').onchange=e=>{mixMonth=e.target.value;render()};
    $('limits').onclick=()=>{page=2;render()};
    $('export').disabled=!mixResult;
  }
  if(page===2){
    for(const id of ['hours','service','efficiency'])$(id).oninput=()=>{
      $('apply').textContent=L('Applica modifiche','Apply changes');
      $('export').disabled=true;$('print').disabled=true;
      $('custom').disabled=true;
    };
    $('apply').onclick=()=>{
      if(!values(['hours','service','efficiency']))return;
      hours=+$('hours').value;service=+$('service').value;efficiency=+$('efficiency').value;render();
    };
    $('custom').onclick=()=>{
      const names=new Set(rows.flatMap(r=>[r.macchina,r.alt_macchina].filter(Boolean).map(n=>r.mese+' · '+n)));
      const visible=new Set(rows.map(r=>JSON.stringify([r.mese,r.articolo])));
      for(const [month,rules] of Object.entries(calendars))for(const s of rules.stages){
        if(visible.has(JSON.stringify([month,s.item])))names.add(month+' · '+s.line);
      }
      const mix=[...names].sort().map(name=>({name,capacity:overrides[name]??hours}));
      modal('Disponibilità per macchina',`<p>Ogni valore modificato sostituisce le ore standard per quella linea e quel mese.</p>
        <div class="grid half">${mix.map((m,i)=>numeric('slot'+i,esc(m.name),m.capacity,0,744,.25)).join('')}</div>
        <div class="actions"><button class="primary" id="setSlots">Applica</button><button id="resetSlots">Rimuovi tutte le eccezioni</button></div>`);
      $('setSlots').onclick=()=>{
        if(!values(mix.map((_,i)=>'slot'+i)))return;
        mix.forEach((m,i)=>{const v=+$('slot'+i).value;if(v===hours)delete overrides[m.name];else overrides[m.name]=v});
        $('box').close();render();
      };
      $('resetSlots').onclick=()=>{overrides={};$('box').close();render()};
    };
  }
  if(page===3)$('horizon').onchange=e=>{horizon=+e.target.value;render()};
  if(page===5){
    $('report').onclick=()=>downloadBoard(rows);
    $('risk').onclick=()=>{
      if(!values(Object.keys(thresholds)))return;
      for(const k in thresholds)thresholds[k]=+$(k).value/100;
      render();
    };
    $('saveScenario').onclick=()=>{
      if(scenarios.length>=10)return tell(tr('Puoi confrontare fino a 10 scenari'));
      modal('Salva le impostazioni',`<label>Nome scenario<input id="scenarioName" maxlength="60" value="Scenario ${scenarios.length+1}"></label><p>${tr('Piano')} ${tr(plan)} × ${num(factor,2)} · ${hours} h · ${L('minimo','floor')} ${service}% · OEE × ${efficiency/100}</p><div class="actions"><button id="addScenario" class="primary">Salva</button></div>`);
      $('addScenario').onclick=()=>{
        const name=$('scenarioName').value.trim();
        if(!name||scenarios.some(x=>x.name===name)){ $('scenarioName').setCustomValidity(tr('Inserisci un nome univoco'));$('scenarioName').reportValidity();$('scenarioName').setCustomValidity('');return}
        scenarios.push({name,cfg:config()});$('box').close();render();
      };
    };
    document.querySelectorAll('[data-forget]').forEach(b=>b.onclick=()=>{scenarios.splice(+b.dataset.forget,1);render()});
    document.querySelectorAll('[data-recall]').forEach(b=>b.onclick=()=>{
      const x=scenarios[+b.dataset.recall].cfg;plan=x.plan;hours=x.hours;factor=x.factor;service=Math.round(x.service*100);efficiency=Math.round(x.efficiency*100);overrides={...x.overrides};render();
    });
  }
}

function report(rows){
  const result=page===8?[shiftLabels(),...shiftResult.tasks.map(shiftRow)]:page===6?[stockColumns(),...Operations.stock(rows,config()).map(stockRow)]:
    page===7?mixExport():
    page===5?[['articolo','segnali','wape','bias','oee','costo','responsabile','azione'],...Planning.warnings(rows,plan,reference,factor,thresholds).map(x=>[x.id,x.flags.join(' / '),x.a.wape,x.a.bias,x.oee,x.a.cost,tr(x.owner),tr(x.action)])]:
    page===4?[auditColumns,...Planning.exposure(rows,reference).map(d=>[d.id,d.target,d.decision,d.lead,d.early,d.final,d.actual,d.impact])]:
    page===3?[['articolo','mese','metodo','previsione','basso','alto','confronti','wape'],...Planning.project(rows,horizon).flatMap(r=>r.future.map(f=>[r.id,f.when,r.model,f.q,f.low,f.high,r.count,r.wape]))]:
    page===2?[['mese_macchina','articolo','ore_disponibili','piano','fattore','minimo','richiesto','allocato','deficit','minuti','gp_min_eff','gp'],...Planning.schedule(rows,config()).flatMap(p=>p.detail.map(d=>[p.name,d.id,p.capacity,plan,factor,d.floor,d.requested,d.qty,d.missing,d.minutes,d.gpMin,d.margin]))]:
    [['mese','articolo','lag','piano','fattore','riferimento','volume','consuntivo','assoluto','eccesso','carenza','costo','ore','ordini_meno_consumi'],...rows.map(r=>{const a=metrics([r],plan,reference,factor);return [r.mese,r.articolo,r.lag,plan,factor,reference,a.volume,a.ref,a.abs,a.excess,a.short,a.cost,a.hours,a.delta]})];
  saveTable('MasterDemand-'+labels[page],result);
}
function saveTable(name,result){
  save(name+'.csv','\uFEFF'+result.map(row=>row.map(x=>typeof x==='number'?String(+x.toPrecision(15)).replace('.',','):'"'+String(x??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n'),'text/csv');
}
function render(){draw();translateUI($('root'))}
function visibleRows(){return data.filter(r=>Object.entries(filters).every(([k,v])=>(page===4&&k==='lag')||!v||String(r[k])===v))}
function draw(){
  tabs(en?['Overview','Items','Capacity','Forecasts','History','S&OP','Inventory','Line mix','Shifts']:labels,page,i=>{page=i;render()});
  const rows=visibleRows();
  $('root').innerHTML=`<div class="head"><div><h1>${['Analisi della domanda','Dettaglio articoli','Capacità produttiva','Previsioni di consumo','Piano al lead time','Riunione S&OP','Scorte e costi','Ottimizzazione del mix',L('Turni di produzione','Production shifts')][page]}</h1><p>${esc(en&&source==='Demo sintetica'?'Sample data':source)} &nbsp; · &nbsp; ${rows.length} ${L('osservazioni','rows')} &nbsp; · &nbsp; ${new Set(rows.map(r=>r.articolo)).size} ${L('articoli','items')}</p></div>
    <div class="actions">${page===0?`<button id="diagnose" ${rows.length?'':'disabled'}>${L('Diagnosi','Diagnostics')}</button>`:''}<button id="archive">${L("Piani","Plans")}</button><button id="template">Modello CSV</button><button id="export" ${rows.length?'':'disabled'}>↓ Esporta CSV</button><button id="print">Stampa</button></div></div>
    <button class="filtersToggle" id="toggleFilters" aria-controls="filterBar" aria-expanded="${filtersExpanded}">
      <span>${L('Filtri e piano','Filters and plan')} (${Object.entries(filters).filter(([k,v])=>v&&!(page===4&&k==='lag')).length})</span>
      <span aria-hidden="true">${filtersExpanded?'−':'+'}</span></button>
    <section class="panel controls" id="filterBar">
    ${Object.keys(filters).filter(k=>!(page===4&&k==='lag')).map((k,i)=>select(k,['Famiglia','Macchina','Mese','Lag (mesi)'][i],['',...new Set(data.map(r=>String(r[k])).sort(k==='lag'?(a,b)=>a-b:undefined))],filters[k])).join('')}
    ${page!==3&&page!==4?select('plan','Piano',['finale','baseline','storico'],plan):''}${page<2||(page>=4&&page<7)?select('ref','Riferimento',['consumi','ordini'],reference):''}
    ${page!==3&&page!==4?`<label>${L('Variazione','Change')} ${num((factor-1)*100)}%<input id="factor" type="range" min="-40" max="40" value="${Math.round((factor-1)*100)}"></label>`:''}<button id="reset" class="link">Azzera</button></section>
    <div style="margin-top:17px">${rows.length?[summary,items,capacity,forecasts,audit,steering,inventory,optimizePane,shiftsPane][page](rows,metrics(rows,plan,reference,factor)):'<div class="note">Nessun dato con questi filtri. Usa Azzera per ripartire.</div>'}</div>`;
  $('toggleFilters').onclick=()=>{
    filtersExpanded=!filtersExpanded;
    $('toggleFilters').setAttribute('aria-expanded',String(filtersExpanded));
    $('toggleFilters').lastElementChild.textContent=filtersExpanded?'−':'+';
  };
  for(const k in filters)if($(k))$(k).onchange=e=>{filters[k]=e.target.selectedIndex?e.target.value:'';render()};
  if($('plan'))$('plan').onchange=e=>{plan=e.target.value;render()};
  if($('ref'))$('ref').onchange=e=>{reference=e.target.value;render()};
  if($('factor'))$('factor').onchange=e=>{factor=1+Number(e.target.value)/100;render();$('factor').focus()};
  if(rows.length)wire(rows);
  if($('more'))$('more').onclick=()=>{page=1;render();scrollTo(0,0)};
  if(page===0)$('diagnose').onclick=()=>diagnostics(rows);
  $('archive').onclick=archive;
  $('export').onclick=()=>report(rows);
  $('reset').onclick=reset;
  $('template').onclick=()=>save('modello.csv',[Object.keys(industrialDemo()[0]),...industrialDemo().slice(0,2).map(r=>Object.values(r))].map(x=>x.join(';')).join('\n'),'text/csv');
  $('print').onclick=()=>print();
}
function reset(){recoverLots=true;searchOrder=false;mixMonth="";lotMode=true;for(const k in filters)filters[k]='';factor=1;hours=40;service=80;efficiency=100;overrides={};horizon=3;Object.assign(thresholds,{wape:.2,bias:.1,oee:.75});reference='consumi';plan='finale';render()}
async function excel(file){
  const z=await unzip(await file.arrayBuffer(),n=>/^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(n));
  function xml(key){
    const text=z.get(key);
    if(!text||/<!DOCTYPE/i.test(text))throw Error('Foglio XLSX non supportato');
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror'))throw Error('XML non valido');return doc;
  }
  const dict=z.has('xl/sharedStrings.xml')?[...xml('xl/sharedStrings.xml').querySelectorAll('si')].map(e=>e.textContent):[];
  return [...xml('xl/worksheets/sheet1.xml').querySelectorAll('sheetData row')].map(row=>{
    const a=[];
    for(const c of row.querySelectorAll('c')){
      const col=c.getAttribute('r').match(/^[A-Z]+/)[0],idx=[...col].reduce((n,l)=>n*26+l.charCodeAt(0)-64,0)-1;
      if(idx>255||c.querySelector('f'))throw Error('Usa un foglio con soli valori e massimo 256 colonne');
      const s=c.querySelector('v')?.textContent??c.querySelector('is')?.textContent??'';
      if(s)a[idx]=c.getAttribute('t')==='s'?dict[+s]:s;
    }
    return a;
  }).filter(a=>a.length);
}
$('files').accept='.xlsx,.csv,.tsv,.json';$('pick').onclick=()=>$('files').click();
$('files').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  if($('pick').disabled)return;
  $('pick').disabled=true;
  try{
    if(file.size>25000000)throw Error('Limite file 25 MB');
    const next=/\.json$/i.test(file.name)?Operations.records(JSON.parse(await file.text())):validate(/\.xlsx$/i.test(file.name)?await excel(file):csv(await file.text()));
    if((Object.keys(calendars).length||scenarios.length)&&!confirm(L('Sostituire il piano, inclusi calendari e scenari?','Replace plan, including calendars and scenarios?')))return;
    calendars={};forgetSync();scenarios=[];data=next;source=file.name;page=0;reset();tell(tr('Dati caricati in memoria'));
  }catch(err){modal('Importazione non riuscita','<p>'+esc(message(err.message))+'</p><p>I dati precedenti sono rimasti intatti. Controlla la guida e il modello CSV.</p>')}
  finally{$('pick').disabled=false}
};
$('guide').onclick=()=>{
  modal('Usare MasterDemand',`<p>Scarica il modello CSV. Su schermi piccoli trovi il modello e la stampa in fondo a questa guida. Accetta anche JSON OData con le stesse colonne. Per il magazzino usa scorta (iniziale), arrivi, scorta_min e costo_reale in euro. Per una linea alternativa compila alt_macchina, alt_velocita e alt_oee. Puoi specificare i minuti di attrezzaggio alternativi con alt_setup. Usa Piani per salvare o ripristinare copie cifrate. Le colonne opzionali storico_N indicano un piano registrato N mesi prima. lead_time, lotto, setup e materiale indicano mesi di anticipo, multiplo produttivo, minuti di attrezzaggio e massimo producibile. Usa una sola unità di misura e una riga per articolo e mese. Per Excel usa il primo foglio standard (sheet1), con valori e mesi testuali AAAA-MM. Le importazioni sostituiscono la sessione, senza salvataggio automatico.</p>
  <h3>${L('Turni','Shifts')}</h3><p>${L('Apri Turni e modifica il calendario di esempio. Aggiungi le lavorazioni successive in Cicli multifase. Imposta fermi, date, attrezzature, abilitazioni e riposi. Confronta il minimo scoperto prima e dopo il recupero. Il CSV include le squadre. Prepara per ERP scarica solo articolo, mese e quantità.','Open Shifts and edit the example calendar. Add downstream steps in Multi-step routes. Set downtime, dates, tools, qualifications and rest. Compare unmet demand before and after recovery. CSV includes crew IDs. Prepare for ERP exports only item, month and quantity.')}</p>
  <h3>Piani completi</h3><p>Baseline, finale e storico sono versioni alternative della domanda complessiva. Definisci a monte come integrare ordini e forecast residuo. Non sommare versioni. Il lag indica l’anticipo dello storico in mesi.</p>
  <h3>Prestazioni e costi</h3><p>Velocità in unità/minuto, OEE in decimali, GP e costi in €/unità. Ore = volume / (velocità × OEE × 60). Il costo stima eccesso × costo_eccesso più carenza × costo_urgenza per riga.</p>
  <p>WAPE = somma degli errori assoluti / totale di riferimento. Bias = scarto netto / totale di riferimento. Un trattino indica un denominatore nullo. Per esportare in PDF usa Stampa.</p>
  <div class="actions"><button id="demo">Riapri demo sintetica</button><button class="guideMobile" id="getTemplate">Modello CSV</button><button class="guideMobile" id="printMobile">Stampa</button></div>`);
  $('getTemplate').onclick=()=>$('template').click();
  $('printMobile').onclick=()=>{$('box').close();print()};
  $('demo').onclick=()=>{if(!confirm(L('Sostituire il piano con la demo?','Replace plan with sample?')))return;calendars={};forgetSync();scenarios=[];data=industrialDemo();source='Demo sintetica';page=0;$('box').close();reset()};
};
boot();render();
