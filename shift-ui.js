'use strict';
let calendars={},shiftResult=null;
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
const shiftLabels=()=>L(['Data','Inizio','Fine','Linea','Articolo','Squadra','Attrezzatura','Lotti','Unità','Setup min','Cambio min','Minuti','GP €'],
  ['Date','Start','End','Line','Item','Crew','Tool','Lots','Units','Setup min','Change min','Minutes','GP €']);
const shiftRow=t=>[t.date,t.start,t.end,t.name,t.id,t.crew,t.tool,t.lots,t.qty,t.setup,t.change,t.minutes,t.margin];
function shiftsPane(rows){
  const months=[...new Set(rows.map(r=>r.mese))].sort();
  if(!months.includes(mixMonth))mixMonth=months[0];
  const top=`<section class="panel stack"><div class="row"><div>${select('period',L('Mese','Month'),months,mixMonth)}</div>
    <div class="actions"><button id="limits">${L('Ore per linea','Line hours')}</button>
    <button class="primary" id="editShifts">${L('Modifica calendario','Edit calendar')}</button></div></div>
    <small>${calendars[mixMonth]?L('Calendario personalizzato','Custom calendar'):L('Esempio · lun–ven 08–16, una squadra per linea, nessuna festività','Example · Mon–Fri 08–16, one crew per line, no holidays')} · ${L('Limite standard','Standard cap')} ${hours} h · ${L('Minimo ordini','Order floor')} ${service}%</small></section>`;
  shiftResult=null;
  try{
    const period=rows.filter(x=>x.mese===mixMonth);
    const r=shiftResult=Shifts.plan(period,config(),monthRules(mixMonth));
    const days=[...new Set(r.tasks.map(t=>t.date))];
    const gaps=r.jobs.filter(j=>j.missing||j.delayed);
    return top+`<div class="grid four">
      ${card(L('Unità previste','Scheduled units'),num(r.produced,2),r.tasks.length+L(' lavorazioni',' runs'))}
      ${card(L('Minimo scoperto','Unmet floor'),num(r.missing,2),L('Rispetto agli ordini','Against order floor'))}
      ${card(L('Fuori turno','Unscheduled'),num(r.delayed,2),L('Rispetto al mix ricalcolato','Against revised mix'))}
      ${card(L('GP previsto','Planned GP'),eur(r.margin),num(r.minutes/60,2)+' h')}</div>
      <section class="panel stack">
      <div class="row"><h2>${L('Programma di produzione','Production schedule')}</h2><button id="erpOut" ${r.tasks.length?'':'disabled'}>${L('Prepara per ERP','Prepare for ERP')}</button></div>
      ${days.length?`<div class="row"><small>${L('Occupazione giornaliera · setup incluso','Daily workload · including setup')}</small>
      ${select('dayChartDate',L('Giorno','Day'),days,days[0])}</div><div id="dayChart">${dayChart(r.tasks,days[0])}</div>`:''}
      ${gaps.length?`<details><summary>${L('Articoli da verificare','Items to review')} · ${gaps.length}</summary>
      ${table(L(['Articolo','Minimo','Mix','In turno','Minimo scoperto','Fuori turno'],['Item','Floor','Mix','Scheduled','Unmet floor','Unscheduled']),
        gaps.map(j=>[j.id,...[j.floor,j.planned,j.qty,j.missing,j.delayed].map(v=>num(v,3))]))}</details>`:''}
      ${r.tasks.length?table(shiftLabels(),r.tasks.slice(0,500).map(t=>shiftRow(t).map(x=>typeof x==='number'?num(x,3):x))):
        `<p class="note">${L('Nessun lotto inserito. Controlla turni, fermi, ore e materiale.','No lots fit. Check shifts, stops, hours and material.')}</p>`}
      <small>${L('Prime 500 lavorazioni. Esporta il CSV per il programma completo.','First 500 runs. Export CSV for the complete schedule.')}</small>
      <h3>${L('Ore per linea','Hours by line')}</h3>
      ${table(L(['Linea','Aperte','Disponibili','Usate','Residue'],['Line','Open','Available','Used','Remaining']),
        r.usage.map(x=>[x.name,...[x.open,x.capacity,x.used,x.capacity-x.used].map(m=>num(m/60,2))]))}
      <details><summary>${L('Come leggere il programma','How to read the schedule')}</summary>
      <p>${L('Il mix a lotti viene ricalcolato sulle ore aperte, entro i limiti di Capacità. I filtri assegnano tutte le risorse agli articoli visibili. Prima gli articoli con minimo, poi il GP unitario. Si prenotano minuti interi e lotti completi. Il setup si conserva nelle pause per lo stesso articolo. Il cambio di famiglia si aggiunge al setup.','The lot mix is recomputed using open hours capped by Capacity. Filters reserve all resources for visible items. Items with a floor come first, then unit GP. Runs use whole minutes and complete lots. Pauses preserve setup for the same item. Family changes add time to setup.')}</p>
      <p>${L('Simulazione euristica. Minimo scoperto e fuori turno possono sovrapporsi. Verifica prima di usare il piano in reparto.','Heuristic simulation. Unmet floor and unscheduled quantities can overlap. Review before shop-floor use.')}</p></details></section>`;
  }catch(e){shiftResult=null;return top+`<p class="note">${L('Controlla il calendario e seleziona fino a 100 articoli.','Check calendar and select up to 100 items.')} ${esc(message(e.message))}</p>`}
}
function editShifts(){
  const period=data.filter(x=>x.mese===mixMonth);
  if(period.length>500||Shifts.names(period).length>500){
    tell(L('Per modificare il calendario importa fino a 500 articoli e linee per mese.','Import up to 500 items and lines per month to edit the calendar.'));return;
  }
  const draft=JSON.parse(JSON.stringify(monthRules(mixMonth)));
  const lines=Shifts.names(period),families=[...new Set(period.map(r=>r.famiglia))].sort(),items=period.map(x=>x.articolo).sort();
  const schema={
    shifts:[L('Turni','Shifts'),L('Giorni da 1 (lun) a 7 (dom), ad esempio 12345, oppure una data AAAA-MM-GG. Per la notte usa due righe divise a mezzanotte. Riusa lo stesso codice squadra o operatore per evitare sovrapposizioni.','Days from 1 (Mon) to 7 (Sun), e.g. 12345, or a date YYYY-MM-DD. Split overnight runs at midnight. Reuse a crew or operator ID to prevent overlap.'),
      {line:[L('Linea','Line'),lines],days:[L('Giorni o data','Days or date'),'12345'],start:[L('Inizio','Start'),'08:00'],end:[L('Fine','End'),'16:00'],crew:[L('Operatore / squadra','Operator / crew'),'']}],
    stops:[L('Fermi e assenze','Stops and absences'),L('Usa il codice esatto della linea, squadra o attrezzatura. Per chiudere tutto scegli Stabilimento.','Use the exact line, crew or tool ID. Choose Plant for a full closure.'),
      {type:[L('Tipo','Type'),['all','line','crew','tool']],name:[L('Codice','ID'),'*'],date:[L('Data','Date'),mixMonth+'-01'],start:[L('Inizio','Start'),'00:00'],end:[L('Fine','End'),'24:00']}],
    tools:[L('Attrezzature condivise','Shared tools'),L('Associa lo stesso codice agli articoli che usano una risorsa esclusiva.','Use the same ID for items sharing an exclusive resource.'),
      {item:[L('Articolo','Item'),items],tool:[L('Codice attrezzatura','Tool ID'),'']}],
    changes:[L('Cambi di famiglia','Family changes'),L('Minuti aggiuntivi per passaggio. Per la direzione inversa aggiungi una seconda regola.','Extra minutes for a transition. Add a second rule for the reverse direction.'),
      {from:[L('Da','From'),families],to:[L('A','To'),families],minutes:[L('Minuti','Minutes'),0]}]
  };
  const types=L(['Stabilimento','Linea','Squadra','Attrezzatura'],['Plant','Line','Crew','Tool']);
  modal(L('Calendario','Calendar')+' · '+mixMonth,`<p>${L('Le modifiche valgono per tutto il mese. Salva il piano per conservarle.','Changes apply to the entire month. Save the plan to keep them.')}</p>
    <div class="actions"><select id="copyMonth" aria-label="${L('Copia da','Copy from')}">
    <option value="">${L('Copia da un altro mese','Copy from another month')}</option>${Object.keys(calendars).filter(m=>m!==mixMonth).sort().map(m=>`<option>${esc(m)}</option>`).join('')}</select></div>
    <div id="rules"></div><p role="alert" id="invalid"></p><div class="actions"><button id="applyRules" class="primary">${L('Applica e ricalcola','Apply and recalculate')}</button>
    <button id="defaultRules">${L('Ripristina esempio','Reset to example')}</button></div>`);
  function paint(open){
    $('rules').innerHTML=Object.entries(schema).map(([kind,[label,hint,fields]])=>`<details ${kind===open?'open':''}>
      <summary>${label} · ${draft[kind].length}</summary><p>${hint}</p>
      ${draft[kind].map((r,i)=>`<div class="rule">
        ${Object.entries(fields).map(([k,[title,def]])=>{
          const attr=`data-field="${kind}:${i}:${k}"`;
          if(Array.isArray(def))return `<label>${title}<select ${attr}>${def.map((v,j)=>`<option value="${esc(v)}" ${v===r[k]?'selected':''}>${esc(k==='type'?types[j]:v)}</option>`).join('')}</select></label>`;
          return `<label>${title}<input ${attr} type="${k==='date'?'date':k==='minutes'?'number':'text'}" maxlength="125" value="${esc(r[k])}"></label>`;
        }).join('')}
        <button data-remove-rule="${kind}:${i}" aria-label="${L('Rimuovi','Remove')} ${label} ${i+1}">×</button></div>`).join('')}
      <button class="link" data-add-rule="${kind}">＋ ${L('Aggiungi','Add')} · ${label}</button></details>`).join('');
    for(const input of $('rules').querySelectorAll('[data-field]'))input.oninput=()=>{
      const [kind,i,k]=input.dataset.field.split(':');
      draft[kind][i][k]=k==='minutes'?input.valueAsNumber:input.value;
    };
    for(const b of $('rules').querySelectorAll('[data-remove-rule]'))b.onclick=()=>{
      const [kind,i]=b.dataset.removeRule.split(':');draft[kind].splice(+i,1);paint(kind);
    };
    for(const b of $('rules').querySelectorAll('[data-add-rule]'))b.onclick=()=>{
      const kind=b.dataset.addRule,fields=schema[kind][2];
      if(draft[kind].length>=500)return;
      const row=Object.fromEntries(Object.entries(fields).map(([k,[,v]])=>[k,Array.isArray(v)?v[0]:v]));
      if(kind==='changes')row.to=families[1]||families[0];
      draft[kind].push(row);paint(kind);
      $('rules').querySelector(`[data-add-rule="${kind}"]`).scrollIntoView({block:'nearest'});
    };
  }
  $('copyMonth').onchange=e=>{
    const other=calendars[e.target.value];e.target.value='';
    if(!other||!confirm(L('Sostituire le regole con quelle compatibili? Fermi e date specifiche sono esclusi.','Replace rules with compatible ones? Stops and specific dates are excluded.')))return;
    draft.shifts=other.shifts.filter(r=>lines.includes(r.line)&&r.days.length<10).map(r=>({...r}));
    draft.tools=other.tools.filter(r=>items.includes(r.item)).map(r=>({...r}));
    draft.changes=other.changes.filter(r=>families.includes(r.from)&&families.includes(r.to)).map(r=>({...r}));
    draft.stops=[];paint('shifts');
  };
  paint('shifts');
  $('applyRules').onclick=()=>{
    try{
      const normalized=Shifts.validate(draft);
      for(const s of normalized.stops){
        const valid={all:['*'],line:lines,crew:normalized.shifts.map(x=>x.crew),tool:normalized.tools.map(x=>x.tool)};
        if(s.type==='all')s.name='*';
        if(!s.date.startsWith(mixMonth)||!valid[s.type].includes(s.name))throw Error(L('Fermo · controlla codice e data','Stop · check ID and date'));
      }
      if(normalized.shifts.some(s=>s.days.length===10&&!s.days.startsWith(mixMonth)))throw Error(mixMonth);
      calendars=checkedCalendars({...calendars,[mixMonth]:normalized});
      $('box').close();render();
    }catch(e){$('invalid').textContent=L('Controlla i valori e i turni sovrapposti','Check values and overlapping shifts')+' · '+e.message}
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
        const label=esc(`${t.id} · ${t.start}–${t.end} · ${t.crew} · ${num(t.qty,3)}`);
        return `<span title="${label}" role="img" aria-label="${label}" style="left:${minute(t.start)/14.4}%;width:${t.minutes/14.4}%"></span>`;
      }).join('')}</div></div>`).join('');
}
