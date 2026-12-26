'use strict';
let data=demo(),source='Demo sintetica',page=0,plan='finale',reference='consumi',factor=1,hours=40;
const filters={famiglia:'',macchina:'',mese:'',lag:''};
const labels=['Panoramica','Articoli','Capacità','Previsioni'];
const num=(n,d=0)=>n==null?'—':n.toLocaleString('it-IT',{maximumFractionDigits:d});
const pct=x=>x==null?'—':num(x*100,2)+'%',eur=n=>num(n)+' €';
const select=(id,label,list,v)=>`<label>${label}<select id="${id}">${options(list,v)}</select></label>`;
const card=(label,x,sub)=>`<div class="panel"><small>${label}</small><div class="kpi">${x}</div><small>${sub}</small></div>`;
function table(headers,rows){
  return `<div class="table"><table><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
}
function chart(rows){
  const all=groups(rows,r=>r.mese).map(([m,g])=>[m,metrics(g,plan,reference,factor)]);
  const series=all.slice(-60);
  const w=Math.max(625,series.length*47+76),max=Math.max(1,...series.flatMap(([,a])=>[a.volume,a.ref]))*1.12;
  const x=i=>65+(w-90)*(i+.5)/series.length,y=v=>225-196*v/max;
  const grid=[0,1,2,3,4].map(i=>`<path stroke="#e5e9f1" d="M58 ${y(i*max/4)}H${w-10}"/><text x="52" y="${y(i*max/4)+4}" text-anchor="end">${Intl.NumberFormat('it',{notation:'compact'}).format(i*max/4)}</text>`).join('');
  const plots=['volume','ref'].map((k,j)=>{
    const color=j?'#078679':'#3459d4',points=series.map(([,a],i)=>x(i)+','+y(a[k])).join(' ');
    return `<polyline points="${points}" stroke="${color}" fill="none" stroke-width="3" stroke-linejoin="round" ${j?'':'stroke-dasharray="7 4"'}/>`+series.map(([m,a],i)=>`<circle cx="${x(i)}" cy="${y(a[k])}" r="4.6" stroke="white" stroke-width="2" fill="${color}"><title>${m} · ${j?reference:plan} · ${num(a[k],2)}</title></circle>`).join('');
  }).join('');
  return `${all.length>60?"<small>Grafico limitato agli ultimi 60 mesi</small>":""}<div class="table"><svg viewBox="0 0 ${w} 264" width="100%" style="min-width:${w}px;display:block" role="img" aria-label="Volumi mensili, dati disponibili nella tabella sottostante" font-size="12" fill="#62708a">${grid}${plots}${series.map(([m],i)=>`<text x="${x(i)}" y="250" text-anchor="middle">${m.slice(5)}/${m.slice(2,4)}</text>`).join('')}</svg></div>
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
    <div class="grid two"><section class="panel"><div class="row"><h2>Volumi mensili</h2><div class="actions"><span class="chip">┄ Piano ${plan}</span><span class="tag">● ${reference}</span></div></div>${chart(rows)}</section>
    <section class="panel stack"><h2>Costo per versione</h2><small>Prima della variazione simulata</small>
    ${versions.map(([k,b])=>`<div><div class="row"><b style="text-transform:capitalize">${k}</b><strong>${eur(b.cost)}</strong></div><div class="track"><div style="width:${100*b.cost/scale}%;background:${plan===k?'var(--accent)':'#b5c5fc'}"></div></div><small>WAPE ${pct(b.wape)}</small></div>`).join('')}
    <div class="note">${new Set(rows.map(r=>r.lag)).size>1?'Lo storico include lag diversi. Filtra un singolo lag per confronti omogenei.':'Piano storico rilevato '+rows[0].lag+' mesi prima del mese di riferimento.'}</div></section></div>
    <section class="panel"><div class="row"><h2>Impatto dello scenario</h2><button class="link" id="more">Esamina articoli →</button></div>
    ${table(['Eccesso','Costo eccesso','Carenza','Costo urgenze','Ore in eccesso','Ordini − consumi'],[[num(a.excess),eur(a.hold),num(a.short),eur(a.rush),num(a.extraHours,1),num(a.delta)]])}
    <p style="margin-top:12px">Stima a costi unitari costanti. Un errore di previsione non dimostra una perdita effettiva.</p></section>`;
}
function items(rows){
  const list=groups(rows,r=>r.articolo).map(([id,g])=>[id,metrics(g,plan,reference,factor)]).sort((a,b)=>b[1].cost-a[1].cost);
  return `<section class="panel"><h2>Priorità per costo stimato</h2><p>${list.length} articoli · Errori assoluti calcolati prima dell’aggregazione.</p>${table(['Articolo','Piano',reference,'Δ ordini − consumi','WAPE','Bias','Ore piano','Costo'],list.map(([id,a])=>[id,num(a.volume),num(a.ref),num(a.delta),pct(a.wape),pct(a.bias),num(a.hours,1),eur(a.cost)]))}</section>`;
}
function capacity(rows){
  const parts=allocate(rows,plan,factor,hours);
  return `<section class="panel stack"><div class="row"><h2>Mix produttivo per margine</h2><label>Ore per macchina e mese<input id="hours" type="number" min="0" max="744" value="${hours}"></label></div>
    <p>Allocazione frazionaria sul piano selezionato. Priorità al GP positivo per minuto effettivo. Espandi una riga per vedere le quantità.</p>
    <div class="note">Ipotesi di una sola macchina per articolo, senza lotti minimi, impegni obbligatori, attrezzaggi, scorte o vincoli materiali. I filtri assegnano l’intera capacità alle sole righe visibili.</div>
    ${parts.map(p=>`<details><summary>${esc(p.name)} &nbsp; · &nbsp; ${num(p.used,1)} h &nbsp; · &nbsp; GP ${eur(p.margin)} &nbsp; · &nbsp; ${num(p.skip)} unità escluse</summary>${table(['Articolo','GP €/min eff.','Piano','Allocato','Minuti','GP €'],p.detail.map(d=>[d.id,num(d.gpMin,3),num(d.requested),num(d.qty,2),num(d.minutes,1),num(d.margin,2)]))}</details>`).join('')}</section>`;
}
function forecasts(rows){
  return `<section class="panel stack"><h2>Prossimo mese per articolo</h2><p>Confronto sui mesi per cui sono disponibili i tre consumi precedenti consecutivi. Ogni previsione usa solo il passato. Sotto tre confronti, in caso di parità o di lacune recenti, si usa l’ultimo consumo.</p>
  ${table(['Articolo','Mese','Confronti','WAPE ultimo','WAPE media 3','Metodo','Previsione'],forecast(rows).map(r=>[r.id,r.when,r.count,pct(r.w1),pct(r.w3),r.n===3?'Media di 3':'Ultimo dato',num(r.value,2)]))}
  <small>Il WAPE sullo storico orienta la scelta del metodo e non garantisce il risultato futuro. Non si applica la variazione dello scenario.</small></section>`;
}
function report(rows){
  const result=page===3?[['articolo','mese','metodo_mesi','previsione','confronti','wape1','wape3'],...forecast(rows).map(r=>[r.id,r.when,r.n,r.value,r.count,r.w1,r.w3])]:
    page===2?[['mese_macchina','articolo','ore_disponibili','piano','fattore','richiesto','allocato','minuti','gp_min_eff','gp'],...allocate(rows,plan,factor,hours).flatMap(p=>p.detail.map(d=>[p.name,d.id,hours,plan,factor,d.requested,d.qty,d.minutes,d.gpMin,d.margin]))]:
    [['mese','articolo','lag','piano','fattore','riferimento','volume','consuntivo','assoluto','eccesso','carenza','costo','ore','ordini_meno_consumi'],...rows.map(r=>{const a=metrics([r],plan,reference,factor);return [r.mese,r.articolo,r.lag,plan,factor,reference,a.volume,a.ref,a.abs,a.excess,a.short,a.cost,a.hours,a.delta]})];
  save('MasterDemand-'+labels[page]+'.csv','\uFEFF'+result.map(row=>row.map(x=>typeof x==='number'?String(+x.toFixed(7)).replace('.',','):'"'+String(x??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n'),'text/csv');
}
function render(){
  tabs(labels,page,i=>{page=i;render()});
  const rows=data.filter(r=>Object.entries(filters).every(([k,v])=>!v||String(r[k])===v));
  $('root').innerHTML=`<div class="head"><div><h1>${['Analisi della domanda','Dettaglio articoli','Capacità produttiva','Previsioni di consumo'][page]}</h1><p>${esc(source)} &nbsp; · &nbsp; ${rows.length} osservazioni &nbsp; · &nbsp; ${new Set(rows.map(r=>r.articolo)).size} articoli</p></div>
    <div class="actions"><button id="template">Modello CSV</button><button id="export" ${rows.length?'':'disabled'}>↓ Esporta CSV</button><button id="print">Stampa</button></div></div>
    <section class="panel controls">
    ${Object.keys(filters).map((k,i)=>select(k,['Famiglia','Macchina','Mese','Lag (mesi)'][i],['Tutti',...new Set(data.map(r=>String(r[k])).sort())],filters[k]||'Tutti')).join('')}
    ${page!==3?select('plan','Piano',['finale','baseline','storico'],plan):''}${page<2?select('ref','Riferimento',['consumi','ordini'],reference):''}
    ${page!==3?`<label>Variazione ${num((factor-1)*100)}%<input id="factor" type="range" min="-40" max="40" value="${Math.round((factor-1)*100)}"></label>`:''}<button id="reset" class="link">Azzera</button></section>
    <div style="margin-top:17px">${rows.length?[summary,items,capacity,forecasts][page](rows,metrics(rows,plan,reference,factor)):'<div class="note">Nessun dato con questi filtri. Usa Azzera per ripartire.</div>'}</div>`;
  for(const k in filters)$(k).onchange=e=>{filters[k]=e.target.selectedIndex?e.target.value:'';render()};
  if($('plan'))$('plan').onchange=e=>{plan=e.target.value;render()};
  if($('ref'))$('ref').onchange=e=>{reference=e.target.value;render()};
  if($('factor'))$('factor').onchange=e=>{factor=1+Number(e.target.value)/100;render();$('factor').focus()};
  if($('hours'))$('hours').onchange=e=>{if(e.target.value&&e.target.checkValidity())hours=+e.target.value;else tell('Inserisci da 0 a 744 ore intere');render()};
  if($('more'))$('more').onclick=()=>{page=1;render();scrollTo(0,0)};
  $('export').onclick=()=>report(rows);
  $('reset').onclick=reset;
  $('template').onclick=()=>save('modello.csv',[fields,...demo().slice(0,2).map(r=>Object.values(r))].map(x=>x.join(';')).join('\n'),'text/csv');
  $('print').onclick=()=>print();
}
function reset(){for(const k in filters)filters[k]='';factor=1;hours=40;reference='consumi';plan='finale';render()}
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
$('files').accept='.xlsx,.csv,.tsv';$('pick').onclick=()=>$('files').click();
$('files').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  try{
    if(file.size>25000000)throw Error('Limite file 25 MB');
    const next=validate(/\.xlsx$/i.test(file.name)?await excel(file):csv(await file.text()));
    data=next;source=file.name;page=0;reset();tell('Dati caricati in memoria');
  }catch(err){modal('Importazione non riuscita','<p>'+esc(err.message)+'</p><p>I dati precedenti sono rimasti intatti. Controlla la guida e il modello CSV.</p>')}
};
$('guide').onclick=()=>{
  modal('Usare MasterDemand',`<p>Scarica il modello CSV. Usa una sola unità di misura e una riga per articolo e mese. Per Excel usa il primo foglio standard (sheet1), con valori e mesi testuali AAAA-MM. Le importazioni sostituiscono la sessione, senza salvataggio automatico.</p>
  <h3>Piani completi</h3><p>Baseline, finale e storico sono versioni alternative della domanda complessiva. Definisci a monte come integrare ordini e forecast residuo. Non sommare versioni. Il lag indica l’anticipo dello storico in mesi.</p>
  <h3>Prestazioni e costi</h3><p>Velocità in unità/minuto, OEE in decimali, GP e costi in €/unità. Ore = volume / (velocità × OEE × 60). Il costo stima eccesso × costo_eccesso più carenza × costo_urgenza per riga.</p>
  <p>WAPE = somma degli errori assoluti / totale di riferimento. Bias = scarto netto / totale di riferimento. Un trattino indica un denominatore nullo. Per esportare in PDF usa Stampa.</p>
  <div class="actions"><button id="demo">Riapri demo sintetica</button></div>`);
  $('demo').onclick=()=>{data=demo();source='Demo sintetica';page=0;$('box').close();reset()};
};
render();
