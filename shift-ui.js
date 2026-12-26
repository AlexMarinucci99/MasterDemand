'use strict';
let calendars={},shiftResult=null,recoverLots=true,searchOrder=false;
function checkedCalendars(value={}){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>120)throw Error('Calendar · max 120');
  return Object.fromEntries(Object.entries(value).map(([m,c])=>{
    const checked=Shifts.validate(c);
    Shifts.calendar(m,checked);
    return [m,checked];
  }));
}
function monthRules(month){
  return calendars[month]??Shifts.defaults(data.filter(x=>x.mese===month));
}
const shiftLabels=()=>L(['Data','Inizio','Fine','Linea','Articolo','Gruppo','Fase','Squadra','Attrezzatura','Lotti','Unità in fase','Unità finite','Setup min','Cambio min','Minuti','GP €','Recupero'],
  ['Date','Start','End','Line','Item','Group','Step','Crew','Tool','Lots','Step units','Finished units','Setup min','Change min','Minutes','GP €','Recovery']);
const shiftRow=t=>[t.date,t.start,t.end,t.name,t.id,t.batch,t.label?t.step+' · '+t.label:t.step,
  t.crew,t.tool,t.lots,t.qty,t.finished?t.qty:0,t.setup,t.change,t.minutes,t.margin,t.recovery?L('Sì','Yes'):'—'];
function gapRows(r){
  const flags={
    stage:L('Fase successiva','Downstream step'),material:L('Materiale o lotto','Material or lot'),mix:L('Mix iniziale','Initial mix'),
    closed:L('Linea chiusa','Closed line'),dates:L('Date','Dates'),skill:L('Abilitazione','Qualification'),
    rest:L('Riposo','Rest'),work:L('Limite giornaliero','Daily limit'),stop:L('Fermo','Stop'),
    crew:L('Squadra occupata o assente','Crew busy or absent'),tool:L('Attrezzatura','Tool'),
    length:L('Intervallo breve','Short slot'),capacity:L('Ore esaurite','Hours exhausted')
  };
  return [L(['Articolo','Entro','Minimo','Mix','In turno','Recuperate','Minimo scoperto','Fuori turno','Vincoli osservati','Fase da verificare'],
    ['Item','Due by','Floor','Mix','Scheduled','Recovered','Unmet floor','Unscheduled','Observed constraints','Step to review']),
    ...r.jobs.filter(j=>j.missing||j.delayed||j.recovered).map(j=>[j.id,j.due,j.floor,j.planned,j.qty,j.recovered,j.missing,j.delayed,j.signals.map(k=>flags[k]).join(' / '),j.blocked])];
}
function crewRows(r){
  return [L(['Data','Squadra','Lavoro min','Limite min','Riposo min','Minimo riposo min'],
    ['Date','Crew','Work min','Limit min','Rest min','Min rest min']),
    ...r.workload.map(d=>[d.date,d.crew,d.minutes,d.maxWork,d.rest,d.required])];
}
function shiftTable([head,...rows]){
  return table(head,rows.slice(0,500).map(row=>row.map(x=>typeof x==='number'?num(x,3):x||'—')));
}
function runsTable(tasks){
  return shiftTable([shiftLabels(),...tasks.slice(0,500).map(shiftRow)]);
}
function refreshDay(){
  const date=$('dayChartDate').value,tasks=shiftResult.tasks;
  $('dayChart').innerHTML=dayChart(tasks,date);
  $('runTable').innerHTML=runsTable($('dayOnly').checked?tasks.filter(t=>t.date===date):tasks);
}
function comparison(r){
  if(!recoverLots)return '';
  return `<details><summary>${L('Unità recuperate','Units recovered')} · ${num(r.recovered,3)}</summary>
    ${table(L(['Fase','In turno','Minimo scoperto','Ore','GP €'],['Stage','Scheduled','Unmet floor','Hours','GP €']),
      [r.before,r].map((x,i)=>[i?L('Dopo','After'):L('Prima','Before'),num(x.produced,3),num(x.missing,3),num(x.minutes/60,2),num(x.margin,2)]))}
    <p>${L('Il recupero cerca spazio per lotti interi sulle linee ammesse, senza spostare le lavorazioni già fissate. Prima prova a coprire i minimi.','Recovery tries whole lots on eligible lines without moving existing runs. Unmet order floors take priority.')}</p></details>`;
}
function methodNote(r){
  const summary=searchOrder?
    L('Sequenze provate','Schedules tried')+' · '+r.search.tried+' · '+
      L('Minimo scoperto','Unmet floor')+' '+num(r.search.missing,3)+' → '+num(r.missing,3)+
      ' · GP '+eur(r.search.margin)+' → '+eur(r.margin)+' · ':'';
  const status=r.meetsBound?L('Raggiunto il limite del mix esaustivo per minimo e GP.','Matches the exhaustive mix bound for order floors and GP.'):
    L('Piano euristico. Ottimo globale non dimostrato.','Heuristic plan. Global optimum not proven.');
  return `<small>${summary}${status}</small>`;
}
function flowRows(r){
  const groups=new Map();
  for(const t of r.tasks){
    if(!groups.has(t.batch))groups.set(t.batch,{steps:1,id:t.id,units:0,start:t.date+' '+t.start,minutes:0});
    const group=groups.get(t.batch);
    group.steps=Math.max(group.steps,t.step);
    group.minutes+=t.minutes;
    if(t.finished){group.units+=t.qty;group.end=t.date+' '+t.end}
  }
  return [L(['Gruppo','Articolo','Fasi','Inizio','Completamento','Unità finite','Minuti lavoro'],
    ['Group','Item','Steps','Start','Completion','Finished units','Work minutes']),
    ...[...groups].filter(([,g])=>g.steps>1).map(([id,g])=>[id,g.id,g.steps,g.start,g.end,g.units,g.minutes])];
}
function exampleFlow(){
  const item=shiftResult.jobs.find(j=>j.qty>0)?.id;
  if(!item||source!=='Demo sintetica'||calendars[mixMonth])return;
  const rules=monthRules(mixMonth);
  for(const [step,line,crew,label,run,wait] of [
    [2,'QC-01','OP-Q',L('Controllo','Inspection'),1,10],
    [3,'PK-01','OP-P',L('Imballo','Packing'),2,5]
  ]){
    rules.shifts.push({line,crew,days:'12345',start:'08:00',end:'16:00'});
    rules.stages.push({item,step,label,line,run,setup:5,wait});
  }
  calendars=checkedCalendars({...calendars,[mixMonth]:rules});
  render();
  tell(L('Esempio con controllo e imballo','Inspection and packing example')+' · '+item);
}
function shiftsPane(rows){
  const months=[...new Set(rows.map(r=>r.mese))].sort();
  if(!months.includes(mixMonth))mixMonth=months[0];
  const top=`<section class="panel stack"><div class="row"><div>${select('period',L('Mese','Month'),months,mixMonth)}</div>
    <div class="actions"><button id="limits">${L('Ore per linea','Line hours')}</button>
    <button class="primary" id="editShifts">${L('Modifica calendario','Edit calendar')}</button></div></div>
    <label class="actions"><input id="recoverLots" type="checkbox" ${recoverLots?'checked':''}>${L('Recupera lotti sulle linee disponibili','Recover lots on available lines')}</label>
    <label class="actions"><input id="searchOrder" type="checkbox" ${searchOrder?'checked':''}>${L('Confronta sequenze e piccoli lotti','Compare sequences and small batches')}</label>
    <small>${calendars[mixMonth]?L('Calendario personalizzato','Custom calendar'):L('Esempio · lun–ven 08–16, una squadra per linea, nessuna festività','Example · Mon–Fri 08–16, one crew per line, no holidays')} · ${L('Limite standard','Standard cap')} ${hours} h · ${L('Minimo ordini','Order floor')} ${service}%</small></section>`;
  shiftResult=null;
  try{
    const period=rows.filter(x=>x.mese===mixMonth);
    const r=shiftResult=Shifts.plan(period,{...config(),recover:recoverLots,search:searchOrder},monthRules(mixMonth));
    const days=[...new Set(r.tasks.map(t=>t.date))];
    const gaps=gapRows(r),flow=flowRows(r);
    return top+`<div class="grid four">
      ${card(L('Unità previste','Scheduled units'),num(r.produced,2),r.tasks.length+L(' lavorazioni',' runs'))}
      ${card(L('Minimo scoperto','Unmet floor'),num(r.missing,2),L('Rispetto agli ordini','Against order floor'))}
      ${card(L('Fuori turno','Unscheduled'),num(r.delayed,2),L('Rispetto al mix ricalcolato','Against revised mix'))}
      ${card(L('GP previsto','Planned GP'),eur(r.margin),num(r.minutes/60,2)+' h')}</div>
      <section class="panel stack">
      <div class="row"><h2>${L('Programma di produzione','Production schedule')}</h2><button id="erpOut" ${r.tasks.length?'':'disabled'}>${L('Prepara per ERP','Prepare for ERP')}</button></div>
      ${source==='Demo sintetica'&&!calendars[mixMonth]&&r.produced>0?
        `<div class="actions"><button id="tryFlow" class="link">${L('Prova esempio multifase','Try multi-step example')}</button></div>`:''}
      ${methodNote(r)}
      ${comparison(r)}
      ${flow.length>1?`<details><summary>${L('Gruppi multifase completati','Completed multi-step groups')} · ${flow.length-1}</summary>
        <p>${L('Ogni gruppo attraversa tutte le fasi. Quantità finite e GP si contano una volta sola.','Each group passes through all steps. Finished quantities and GP count once.')}</p>
        ${shiftTable(flow)}<button id="flowCSV">${L('Esporta gruppi CSV','Export groups CSV')}</button></details>`:''}
      ${gaps.length>1?`<details><summary>${L('Scoperti e recuperi','Gaps and recoveries')} · ${gaps.length-1}</summary>
        <p>${L('I vincoli incontrati possono sovrapporsi. Un vincolo da solo può non spiegare lo scoperto.','Constraints can overlap. A single constraint may only explain part of a gap.')}</p>
        ${shiftTable(gaps)}<button id="gapCSV">${L('Esporta articoli CSV','Export items CSV')}</button></details>`:''}
      ${days.length?`<details><summary>${L('Carico squadre','Crew workload')}</summary>
        <p>${L('Riposo tra due giornate consecutive del mese. Il trattino indica un dato assente o un limite non impostato.','Rest between consecutive days of the month. A dash means no record or no limit set.')}</p>
        ${shiftTable(crewRows(r))}<button id="crewCSV">${L('Esporta squadre CSV','Export crews CSV')}</button></details>
        <div class="row"><small>${L('Occupazione giornaliera · setup incluso','Daily workload · including setup')}</small>
        ${select('dayChartDate',L('Giorno','Day'),days,days[0])}</div><div id="dayChart">${dayChart(r.tasks,days[0])}</div>
        <label class="actions"><input id="dayOnly" type="checkbox">${L('Solo giorno scelto','Selected day only')}</label>
        <div id="runTable">${runsTable(r.tasks)}</div>`:
        `<p class="note">${L('Nessun lotto inserito. Controlla turni, fermi, ore e materiale.','No lots fit. Check shifts, stops, hours and material.')}</p>`}
      <small>${L('Fino a 500 righe per tabella. CSV e proposta ERP includono tutto il mese filtrato.','Up to 500 rows per table. CSV and ERP proposal cover the whole filtered month.')}</small>
      <h3>${L('Ore per linea','Hours by line')}</h3>
      ${table(L(['Linea','Aperte','Disponibili','Usate','Residue'],['Line','Open','Available','Used','Remaining']),
        r.usage.map(x=>[x.name,...[x.open,x.capacity,x.used,x.capacity-x.used].map(m=>num(m/60,2))]))}
      <details><summary>${L('Come leggere il programma','How to read the schedule')}</summary>
      <p>${L('Il mix a lotti viene ricalcolato sulle ore aperte, entro i limiti di Capacità. I filtri assegnano tutte le risorse agli articoli visibili. Prima gli articoli con minimo, poi la scadenza più vicina e infine il GP unitario. Si prenotano minuti interi e lotti completi. Il setup si conserva nelle pause per lo stesso articolo e la stessa fase. Il cambio di famiglia si aggiunge al setup.','The lot mix is recomputed using open hours capped by Capacity. Filters reserve all resources for visible items. Items with a floor come first, then earlier due dates, then unit GP. Runs use whole minutes and complete lots. Pauses preserve setup for the same item and step. Family changes add time to setup.')}</p>
      <p>${L('In Modifica calendario puoi aggiungere fasi dopo la prima. Il confronto prova sequenze diverse sullo stesso mix quando restano lotti fuori turno. Valuta prima il minimo scoperto e poi il GP. Può cambiare la priorità tra articoli, rispettando le date imposte.','Edit calendar lets you add steps after the first. Comparison tries different sequences on the same mix when lots remain unscheduled. It ranks unmet floors before GP. It may change item priorities while respecting date windows.')}</p>
      <p>${L('Minimo scoperto e fuori turno possono sovrapporsi. Verifica prima di usare il piano in reparto.','Unmet floor and unscheduled quantities can overlap. Review before shop-floor use.')}</p></details></section>`;
  }catch(e){shiftResult=null;return top+`<p class="note">${L('Controlla il calendario e seleziona fino a 100 articoli.','Check calendar and select up to 100 items.')} ${esc(message(e.message))}</p>`}
}
function editShifts(){
  const period=data.filter(x=>x.mese===mixMonth);
  if(period.length>500||Shifts.names(period).length>500){
    tell(L('Per modificare il calendario importa fino a 500 articoli e linee per mese.','Import up to 500 items and lines per month to edit the calendar.'));return;
  }
  const draft=JSON.parse(JSON.stringify(monthRules(mixMonth)));
  const lines=Shifts.names(period),families=[...new Set(period.map(r=>r.famiglia))].sort(),items=period.map(x=>x.articolo).sort();
  const monthEnd=mixMonth+'-'+new Date(Date.UTC(+mixMonth.slice(0,4),+mixMonth.slice(-2),0)).getUTCDate();
  const schema={
    shifts:[L('Turni','Shifts'),L('Giorni da 1 (lun) a 7 (dom), ad esempio 12345, oppure una data AAAA-MM-GG. Per la notte usa due righe divise a mezzanotte. Riusa lo stesso codice squadra o operatore per evitare sovrapposizioni.','Days from 1 (Mon) to 7 (Sun), e.g. 12345, or a date YYYY-MM-DD. Split overnight runs at midnight. Reuse a crew or operator ID to prevent overlap.'),
      {line:[L('Linea','Line'),lines[0]],days:[L('Giorni o data','Days or date'),'12345'],start:[L('Inizio','Start'),'08:00'],end:[L('Fine','End'),'16:00'],crew:[L('Operatore / squadra','Operator / crew'),'']}],
    stops:[L('Fermi e assenze','Stops and absences'),L('Usa il codice esatto della linea, squadra o attrezzatura. Per chiudere tutto scegli Stabilimento.','Use the exact line, crew or tool ID. Choose Plant for a full closure.'),
      {type:[L('Tipo','Type'),['all','line','crew','tool']],name:[L('Codice','ID'),'*'],date:[L('Data','Date'),mixMonth+'-01'],start:[L('Inizio','Start'),'00:00'],end:[L('Fine','End'),'24:00']}],
    stages:[L('Cicli multifase','Multi-step routes'),L('La fase 1 usa i dati del file. Aggiungi le fasi da 2 a 9 in ordine per articolo. Usa una linea con turni o aggiungila in Turni. Indica minuti per lotto, setup e attesa minima dalla fine della fase precedente.','Step 1 uses imported data. Add consecutive steps 2 to 9 per item. Use a staffed line or add it in Shifts. Enter minutes per lot, setup and minimum wait after the previous step.'),
      {item:[L('Articolo','Item'),items],step:[L('Fase','Step'),2],label:[L('Nome fase','Step name'),L('Imballo','Packing')],line:[L('Linea','Line'),lines[0]],
        run:[L('Min/lotto','Min/lot'),1],setup:['Setup min',0],wait:[L('Attesa min','Wait min'),0]}],
    windows:[L('Date per articolo','Item dates'),L('Indica la prima data di produzione e l’ultimo giorno utile, inclusi. Una regola per articolo. I lotti fuori intervallo restano esclusi.','Set the first production day and last permitted day, both inclusive. One rule per item. Lots outside this window are excluded.'),
      {item:[L('Articolo','Item'),items],release:[L('Dal','From'),mixMonth+'-01'],due:[L('Entro','Due by'),monthEnd]}],
    skills:[L('Squadre abilitate','Qualified crews'),L('Senza regole sono ammesse tutte le squadre. Per limitare un articolo aggiungi una riga per ciascun codice abilitato.','By default all crews are eligible. To restrict an item add a row for each qualified crew ID.'),
      {item:[L('Articolo','Item'),items],crew:[L('Squadra','Crew'),'']}],
    staff:[L('Limiti per squadra','Crew limits'),L('Minuti di lavoro al giorno, inclusi setup e cambi. Il riposo minimo si applica tra giornate consecutive dello stesso mese. Lo zero disattiva il riposo.','Work minutes per day include setup and changeover. Minimum rest applies across consecutive days of the same month. Zero disables rest.'),
      {crew:[L('Squadra','Crew'),''],maxWork:[L('Max min/giorno','Max min/day'),480],rest:[L('Riposo min','Rest min'),0]}],
    tools:[L('Attrezzature condivise','Shared tools'),L('Associa lo stesso codice agli articoli che usano una risorsa esclusiva.','Use the same ID for items sharing an exclusive resource.'),
      {item:[L('Articolo','Item'),items],tool:[L('Codice attrezzatura','Tool ID'),'']}],
    changes:[L('Cambi di famiglia','Family changes'),L('Minuti aggiuntivi per passaggio. Per la direzione inversa aggiungi una seconda regola.','Extra minutes for a transition. Add a second rule for the reverse direction.'),
      {from:[L('Da','From'),families],to:[L('A','To'),families],minutes:[L('Minuti','Minutes'),0]}]
  };
  const types=L(['Stabilimento','Linea','Squadra','Attrezzatura'],['Plant','Line','Crew','Tool']);
  modal(L('Calendario','Calendar')+' · '+mixMonth,`<p>${L('Le modifiche valgono per tutto il mese. Salva il piano per conservarle.','Changes apply to the entire month. Save the plan to keep them.')}</p>
    <div class="actions"><select id="copyMonth" aria-label="${L('Copia da','Copy from')}">
    <option value="">${L('Copia da un altro mese','Copy from another month')}</option>${Object.keys(calendars).filter(m=>m!==mixMonth).sort().map(m=>`<option>${esc(m)}</option>`).join('')}</select></div>
    <datalist id="lineList"></datalist><datalist id="crewList"></datalist><div id="rules"></div><p role="alert" id="invalid"></p><div class="actions"><button id="applyRules" class="primary">${L('Applica e ricalcola','Apply and recalculate')}</button>
    <button id="defaultRules">${L('Ripristina esempio','Reset to example')}</button></div>`);
  function paint(open){
    const crewOptions=()=>{$('crewList').innerHTML=[...new Set(draft.shifts.map(s=>s.crew).filter(Boolean))].map(c=>`<option value="${esc(c)}"></option>`).join('')};
    const lineOptions=()=>{$('lineList').innerHTML=[...new Set([...lines,...draft.shifts.map(s=>s.line),...draft.stages.map(s=>s.line)].filter(Boolean))].map(l=>`<option value="${esc(l)}"></option>`).join('')};
    crewOptions();lineOptions();
    $('rules').innerHTML=Object.entries(schema).map(([kind,[label,hint,fields]])=>`<details ${kind===open?'open':''}>
      <summary>${label} · ${draft[kind].length}</summary><p>${hint}</p>
      ${draft[kind].map((r,i)=>`<div class="rule">
        ${Object.entries(fields).map(([k,[title,initial]])=>{
          let def=initial;
          const attr=`data-field="${kind}:${i}:${k}"`;
          if(Array.isArray(def)&&!def.includes(r[k]))def=[r[k],...def];
          if(Array.isArray(def))return `<label>${title}<select ${attr}>${def.map((v,j)=>`<option value="${esc(v)}" ${v===r[k]?'selected':''}>${esc(k==='type'?types[j]:v)}</option>`).join('')}</select></label>`;
          const type=['date','release','due'].includes(k)?'date':typeof def==='number'?'number':'text';
          const props=type==='date'?`min="${mixMonth}-01" max="${monthEnd}"`:type==='number'?
            `min="${k==='step'?2:k==='run'?1:0}" max="${k==='step'?9:k==='wait'?44640:1440}" step="1"`:
            k==='line'?'list="lineList"':k==='crew'?'list="crewList"':'';
          return `<label>${title}<input ${attr} type="${type}" ${props} maxlength="125" value="${esc(r[k])}"></label>`;
        }).join('')}
        <button data-remove-rule="${kind}:${i}" aria-label="${L('Rimuovi','Remove')} ${label} ${i+1}">×</button></div>`).join('')}
      <button class="link" data-add-rule="${kind}">＋ ${L('Aggiungi','Add')} · ${label}</button></details>`).join('');
    for(const input of $('rules').querySelectorAll('[data-field]'))input.oninput=()=>{
      const [kind,i,k]=input.dataset.field.split(':');
      draft[kind][i][k]=input.type==='number'?input.valueAsNumber:input.value;
      if(k==='crew'&&kind==='shifts')crewOptions();
      if(k==='line')lineOptions();
    };
    for(const b of $('rules').querySelectorAll('[data-remove-rule]'))b.onclick=()=>{
      const [kind,i]=b.dataset.removeRule.split(':');draft[kind].splice(+i,1);paint(kind);
    };
    for(const b of $('rules').querySelectorAll('[data-add-rule]'))b.onclick=()=>{
      const kind=b.dataset.addRule,fields=schema[kind][2];
      if(draft[kind].length>=500)return;
      const row=Object.fromEntries(Object.entries(fields).map(([k,[,v]])=>[k,Array.isArray(v)?v[0]:v]));
      if(kind==='skills'||kind==='staff')row.crew=draft.shifts.find(s=>s.crew)?.crew||'';
      if(kind==='stages'){
        row.item=draft.stages.at(-1)?.item||items[0];
        row.step=2+draft.stages.filter(s=>s.item===row.item).length;
        if(row.step>9){row.item=items.find(id=>draft.stages.filter(s=>s.item===id).length<8)||items[0];row.step=2+draft.stages.filter(s=>s.item===row.item).length}
        row.line=lines.find(l=>l!==period.find(x=>x.articolo===row.item)?.macchina)||lines[0];
      }
      if(kind==='changes')row.to=families[1]||families[0];
      draft[kind].push(row);paint(kind);
      $('rules').querySelector(`[data-add-rule="${kind}"]`).scrollIntoView({block:'nearest'});
    };
  }
  $('copyMonth').onchange=e=>{
    const other=calendars[e.target.value];e.target.value='';
    if(!other||!confirm(L('Sostituire le regole con quelle compatibili? Fermi e date specifiche sono esclusi.','Replace rules with compatible ones? Stops and specific dates are excluded.')))return;
    draft.stages=other.stages.filter(r=>items.includes(r.item)).map(r=>({...r}));
    const allowed=new Set([...lines,...draft.stages.map(r=>r.line)]);
    draft.shifts=other.shifts.filter(r=>allowed.has(r.line)&&r.days.length<10).map(r=>({...r}));
    draft.tools=other.tools.filter(r=>items.includes(r.item)).map(r=>({...r}));
    draft.changes=other.changes.filter(r=>families.includes(r.from)&&families.includes(r.to)).map(r=>({...r}));
    draft.stops=[];draft.windows=[];
    draft.skills=other.skills.filter(r=>items.includes(r.item)).map(r=>({...r}));
    draft.staff=other.staff.map(r=>({...r}));
    paint('shifts');
  };
  paint('shifts');
  function ruleError(text){
    const [key,...info]=text.split(' · ');
    const title=Object.hasOwn(schema,key)?schema[key][0]:key==='Overlap'?L('Sovrapposizione','Overlap'):key;
    return [title,...info].join(' · ');
  }
  $('applyRules').onclick=()=>{
    try{
      const normalized=Shifts.validate(draft);
      for(const row of [...normalized.stages,...normalized.windows,...normalized.skills,...normalized.tools]){
        if(!items.includes(row.item))throw Error(L('Articolo assente nel mese','Item not in this month')+' · '+row.item);
      }
      const allowed=new Set([...lines,...normalized.stages.map(r=>r.line)]);
      for(const row of normalized.shifts)if(!allowed.has(row.line))throw Error(L('Linea assente nei dati e nelle fasi','Line missing from data and steps')+' · '+row.line);
      for(const row of normalized.stages)if(!normalized.shifts.some(s=>s.line===row.line))throw Error(L('Aggiungi un turno sulla linea','Add a shift on line')+' · '+row.line);
      const crews=new Set(normalized.shifts.map(s=>s.crew));
      if([...normalized.staff,...normalized.skills].some(x=>!crews.has(x.crew)))throw Error(L('Codice squadra assente nei turni','Crew ID not in shifts'));
      for(const s of normalized.stops){
        const valid={all:['*'],line:[...allowed],crew:normalized.shifts.map(x=>x.crew),tool:normalized.tools.map(x=>x.tool)};
        if(s.type==='all')s.name='*';
        if(!s.date.startsWith(mixMonth)||!valid[s.type].includes(s.name))throw Error(L('Fermo · controlla codice e data','Stop · check ID and date'));
      }
      if(normalized.shifts.some(s=>s.days.length===10&&!s.days.startsWith(mixMonth)))throw Error(mixMonth);
      calendars=checkedCalendars({...calendars,[mixMonth]:normalized});
      $('box').close();render();
    }catch(e){$('invalid').textContent=L('Controlla i valori e i turni sovrapposti','Check values and overlapping shifts')+' · '+ruleError(e.message)}
  };
  $('defaultRules').onclick=()=>{
    if(confirm(L('Ripristinare il calendario di esempio per questo mese?','Reset this month to the example calendar?'))){
      delete calendars[mixMonth];$('box').close();render();
    }
  };
}
function prepareERP(){
  const rows=shiftResult.jobs.filter(j=>j.qty>0).map(j=>({mese:shiftResult.month,articolo:j.id,quantita:+j.qty.toPrecision(15)}));
  modal(L('Proposta ERP','ERP proposal'),`<p>${L('Solo quantità positive programmate, sommate per articolo. Il file è in chiaro e non contiene gli operatori. Nessun invio dal browser.','Positive scheduled quantities only, summed by item. The file is unencrypted and excludes crews. No submission from the browser.')}</p>
    ${table(L(['Mese','Articolo','Quantità'],['Month','Item','Quantity']),rows.map(r=>[r.mese,r.articolo,r.quantita]))}
    <p>${L('Per verificare le modifiche usa il comando descritto nel README.','Use the command in the README to preview the changes.')}</p>
    <div class="actions"><button id="proposal" class="primary">${L('Scarica proposta JSON','Download proposal JSON')}</button></div>`);
  $('proposal').onclick=()=>save('MasterDemand-'+shiftResult.month+'.json',JSON.stringify({format:'MasterDemand/proposal-1',rows},null,2),'application/json');
}
function dayChart(tasks,date){
  const minute=s=>+s.slice(0,2)*60+Number(s.slice(3));
  const groups=new Map();
  for(const t of tasks)if(t.date===date){
    if(!groups.has(t.name))groups.set(t.name,[]);
    groups.get(t.name).push(t);
  }
  return `<div class="dayScale"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`+
    [...groups].map(([name,items])=>`<div class="dayLine"><strong>${esc(name)}</strong>
      <div class="dayTrack">${items.map(t=>{
        const label=esc(`${t.id} · ${t.step} ${t.label} · ${t.start}–${t.end} · ${t.crew} · ${num(t.qty,3)}`);
        return `<span title="${label}" role="img" aria-label="${label}" style="left:${minute(t.start)/14.4}%;width:${t.minutes/14.4}%"></span>`;
      }).join('')}</div></div>`).join('');
}
