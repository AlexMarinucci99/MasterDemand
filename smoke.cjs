'use strict';
// Smoke checks for classic browser scripts using a minimal DOM test double.
// They exercise render paths and handlers, not layout or real browser compatibility.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8');
const demand=read('index.html').includes('MasterDemand');
function setup(){
  const nodes=new Map();
  function scan(s){
    for(const [,id] of s.matchAll(/\bid="([^"]+)"/g))nodes.set(id,{
      children:[],value:'',showModal(){this.open=true},close(){this.open=false},focus(){},
      set innerHTML(html){this.html=html;scan(html)},
      get innerHTML(){return this.html},
      insertAdjacentHTML(where,html){this.innerHTML+=html}
    });
  }
  scan(read('index.html'));
  const document={getElementById:id=>nodes.get(id),querySelectorAll:()=>[]};
  const ctx=vm.createContext({document,scrollTo(){},confirm(){return true},setTimeout(){},clearTimeout(){}});
  const run=s=>vm.runInContext(s,ctx);
  for(const [,path] of read('index.html').matchAll(/script defer src="(.+?)"/g))run(read(path.split('?')[0]));
  return run;
}
test('navigation, demo and help',()=>{
  const run=setup();
  for(let page=0;page<(demand?9:5);page++){
    const html=run('page='+page+';render();$("root").innerHTML');
    assert.match(html,/<h1>/);assert.doesNotMatch(html,/NaN|undefined|Infinity/);
  }
  assert.ok(run('$("guide").onclick();$("box").open'));
});
  test('CSV export handles formulas and quotes',()=>{
    const run=setup();
    const s=run('let exported;save=(n,s)=>{exported=s};report([{...data[0],articolo:"=SUM(1)"}]);exported');
    assert.ok(s.includes("'=SUM(1)"));
  });
  test('change plan, reset and import sample',async()=>{
    const run=setup();
    assert.equal(run('$("plan").onchange({target:{value:"baseline"}});plan'),'baseline');
    assert.equal(run('reset();plan'),'finale');
    await run('$("files").onchange({target:{files:[{name:"sample.csv",text:async()=>'+JSON.stringify(read('esempio.csv'))+'}]}})');
    assert.equal(run('source'),'sample.csv');
  });
test('print report escapes filenames and machine labels',()=>{
  const run=setup();
  const result=run("let output;save=(n,s)=>{output=s};source='<script>';downloadBoard([{...data[0],macchina:'<svg>'}]);output");
  assert.doesNotMatch(result,/<script>|<svg>/);assert.match(result,/&lt;script&gt;/);
});

test('all scripts and styles match the displayed release',()=>{
  const html=read('index.html');
  const version=html.match(/v(\d+\.\d+\.\d+) /)[1];
  for(const [,asset] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    assert.equal(asset.split('?v=')[1],version);
    assert.ok(read(asset.split('?')[0]).length);
  }
});
test('plan snapshot restores validated data, overrides and filters atomically',()=>{
  const run=setup();
  assert.equal(run("filters.mese='2026-03';const packet=JSON.parse(JSON.stringify(snapshot()));reset();restoreState(packet);filters.mese"),'2026-03');
  assert.throws(()=>run("packet.cfg.plan='<svg>';restoreState(packet)"));
  assert.equal(run('plan'),'finale');
});
test('dashed plan uses legend accent, filters can be expanded',()=>{
  const run=setup();
  const html=run('chart(data)');
  assert.match(html,/<polyline [^>]+stroke="var\(--accent\)"[^>]+stroke-dasharray/);
  assert.match(run('$("root").innerHTML'),/aria-controls="filterBar" aria-expanded="false"/);
  assert.match(run('filtersExpanded=true;render();$("root").innerHTML'),/aria-expanded="true"/);
});
test('offline cache serves versioned assets and avoids user data, API and neighboring sites',async()=>{
  const scope='https://example.org/project/',events={},urls=new Set();
  const self={registration:{scope},clients:{claim(){}},addEventListener:(name,fn)=>events[name]=fn};
  const cache={addAll:async list=>{
    for(const r of list){const file=r.url.slice(scope.length).split('?')[0];assert.ok(read(file).length);urls.add(r.url)}
  },match:async r=>urls.has(r.url||r)?'cached':null};
  const caches={open:async()=>cache,keys:async()=>['foreign'],delete:()=>assert.fail()};
  const ctx=vm.createContext({self,caches,Request,Response,URL,fetch(){throw Error('offline')}});
  vm.runInContext(read('sw.js'),ctx);
  let wait;
  for(const name of ['install','activate']){events[name]({waitUntil(p){wait=p}});await wait}
  const check=async(url,mode,method='GET')=>{
    let response;events.fetch({request:{url,mode,method},respondWith(p){response=p}});return response;
  };
  assert.equal(await check(scope+'?launch','navigate'),'cached');
  for(const [,asset] of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g))assert.equal(await check(scope+asset,'cors'),'cached');
  for(const asset of JSON.parse(read('manifest.webmanifest')).icons)assert.equal(await check(scope+asset.src,'cors'),'cached');
  assert.equal(await check(scope+'api/push','cors','POST'),undefined);
  assert.equal(await check(scope+'notes.json','cors'),undefined);
  assert.equal(await check('https://example.org/other/','navigate'),undefined);
});
test('lot and LP mode switching changes export without double-counting deficits',()=>{
  const run=setup();
  const csv=run('page=7;render();mixExport()');
  assert.equal(csv[1][1],'euristico');assert.equal(csv.slice(1).filter(row=>row[13]!=null).length,12);
  assert.equal(run('document.getElementById("mixMode").onchange({target:{value:"lp"}});mixExport()[1][1]'),'continuo');
  assert.equal(run('restoreState(snapshot());lotMode'),false);
});
test('model summary follows the period and solver, excluding item names and stale results',()=>{
  const run=setup();
  let ctx=JSON.parse(run("page=7;mixMonth='2026-03';render();modelContext()"));
  assert.equal(ctx.month,'2026-03');assert.equal(ctx.rows,12);
  assert.equal(ctx.simulation.margin,run('mixResult.margin'));
  assert.doesNotMatch(JSON.stringify(ctx),/MX-/);
  assert.equal(run("lotMode=false;render();JSON.parse(modelContext()).simulation.method"),'continuous');
  assert.equal(run("filters.lag='59';render();JSON.parse(modelContext()).simulation"),null);
  assert.equal(run("page=4;render();JSON.parse(modelContext()).rows"),144);
});
test('tiny volumes survive plan snapshots and report export',()=>{
  const run=setup();
  run('data[0].finale=1e-8;restoreState(JSON.parse(JSON.stringify(snapshot())))');
  assert.equal(run("let output;save=(n,s)=>{output=s};report(data);Number(csv(output)[1][6].replace(',','.'))"),1e-8);
});
test('closing the plans dialog cancels an outstanding restore',async()=>{
  const run=setup();
  await run("Vault.run=async()=>['v'];Vault.unseal=async()=>{ $('box').close();return snapshot() };restoreState=()=>{throw Error('closed')};archive()");
  await run("$('status').isConnected=true;$('load').onclick()");
  assert.equal(run("$('status').textContent"),'OK');
});
test('demo inventory carries between months and survives restore unchanged',()=>{
  const run=setup();
  const before=run('const ledger=Operations.stock(data);JSON.stringify(ledger)');
  assert.equal(run('ledger[12].opening'),run('ledger[0].balance'));
  assert.equal(run('restoreState(JSON.parse(JSON.stringify(snapshot())));JSON.stringify(Operations.stock(data))'),before);
});
test('all filter is distinct from a real family named Tutti',()=>{
  const run=setup();
  run("data[0].famiglia='Tutti';render()");
  assert.match(run("$('root').innerHTML"),/<option value="" selected>Tutti/);
  assert.equal(run("$('famiglia').onchange({target:{selectedIndex:1,value:'Tutti'}});visibleRows().length"),1);
});
test('a small genuine shortage is visible in capacity and diagnostics',()=>{
  const run=setup();
  const view=run("data=[{...data[0],ordini:1e-8,finale:1e-8,materiale:0}];page=2;render();$('root').innerHTML");
  assert.match(view,/non soddisfa tutti i minimi/);
  assert.match(run("diagnostics(data);$('box').innerHTML"),/Verifica ore/);
});
test('failed import preserves session and allows retry',async()=>{
  const run=setup(),before=run('JSON.stringify(snapshot())');
  await run('$("files").onchange({target:{files:[{name:"bad.json",text:async()=>"{bad"}]}})');
  assert.equal(run('JSON.stringify(snapshot())'),before);
  assert.equal(run('$("pick").disabled'),false);
});
test('shifts survive snapshot, provide a plain ERP proposal without operators and export CSV',()=>{
  const run=setup();
  const view=run("page=8;render();$('root').innerHTML");
  assert.match(view,/Programma di produzione/);
  assert.equal(run("JSON.parse(modelContext()).simulation.produced===shiftResult.produced"),true);
  const proposal=JSON.parse(run("let output;save=(n,s)=>{output=s};$('erpOut').onclick();$('proposal').onclick();output"));
  assert.equal(proposal.format,'MasterDemand/proposal-1');
  assert.ok(proposal.rows.length>0);assert.doesNotMatch(JSON.stringify(proposal),/OP-|crew/);
  assert.match(run('report(data);output'),/OP-01/);
  run("calendars[mixMonth]=monthRules(mixMonth);calendars[mixMonth].shifts[0].crew='team';const copy=JSON.parse(JSON.stringify(snapshot()));calendars={};restoreState(copy)");
  assert.equal(run('calendars[mixMonth].shifts[0].crew'),'team');
  assert.throws(()=>run('copy.calendars[mixMonth].shifts[0].end="31:00";restoreState(copy)'));
  assert.equal(run('calendars[mixMonth].shifts[0].end'),'16:00');
  assert.equal(run('delete copy.calendars;restoreState(copy);Object.keys(calendars).length'),0);
});
test('restoring local state detaches any old sync base',()=>{
  const run=setup();
  assert.equal(run("rememberSync('Team',3,snapshot());restoreState(snapshot());syncBase"),null);
  assert.equal(run('revisions.size'),0);
});
test('English shift controls and localized warning, no rewriting of item identifiers',()=>{
  const run=setup();
  const view=run('en=true;page=8;data[0].articolo="Costo";render();$("root").innerHTML');
  assert.match(view,/Edit calendar/);assert.match(view,/Daily workload/);
  assert.match(view,/Costo/);
  assert.equal(run("message('Riga 3 • articolo già presente nel mese')"),'Row 3 • duplicate item for month');
});
test('daily scope narrows the visible runs, preserving monthly CSV and crew minutes',()=>{
  const run=setup();
  run("page=8;render();let file,body;save=(n,s)=>{file=n;body=s};const day=shiftResult.tasks[0].date;$('dayChartDate').value=day;$('dayOnly').checked=true;$('dayOnly').onchange()");
  assert.equal(run("($('runTable').innerHTML.match(/<tr>/g)||[]).length"),run("1+shiftResult.tasks.filter(t=>t.date===day).length"));
  assert.equal(run("report(data);body.split('\\r\\n').length"),run("shiftResult.tasks.length+1"));
  assert.match(run('body'),/Recupero/);
  assert.match(run("$('crewCSV').onclick();file"),/-crew.csv$/);
  assert.equal(run("body.split('\\r\\n').length"),run('shiftResult.workload.length+1'));
  run("$('recoverLots').onchange({target:{checked:false}});const backup=JSON.parse(JSON.stringify(snapshot()));recoverLots=true;restoreState(backup)");
  assert.equal(run("recoverLots"),false);
  assert.throws(()=>run('restoreState({...backup,recoverLots:"false"})'));
});
test('blocked crew yields a downloadable item ledger, with no ERP quantities',()=>{
  const run=setup();
  run("page=8;render();const rules=calendars[mixMonth]=monthRules(mixMonth);rules.staff=rules.shifts.map(({crew})=>({crew,maxWork:0,rest:0}));render()");
  assert.equal(run("shiftResult.produced"),0);
  assert.match(run("let exported;save=(n,s)=>{exported=s};$('gapCSV').onclick();exported"),/Limite giornaliero/);
  assert.match(run("$('root').innerHTML"),/id="erpOut" disabled/);
});
test('multi-step CSV traces batches, ERP exports only finished units, search persists',()=>{
  const run=setup();
  run(`data=[{...data[0],articolo:'P',macchina:'M',alt_macchina:undefined,alt_velocita:undefined,alt_oee:undefined,alt_setup:undefined,velocita:1,oee:1,
    ordini:60,finale:60,lotto:5,setup:5,gp:2}];page=8;service=100;render();
    const flow=calendars[mixMonth]=monthRules(mixMonth);
    flow.shifts[0].days=mixMonth+'-05';flow.shifts[0].end='09:00';
    flow.shifts.push({...flow.shifts[0],line:'N',crew:'G'});
    flow.stages=[{item:'P',step:2,label:'<Pack>',line:'N',run:4,wait:2,setup:2}];render();
    $('searchOrder').onchange({target:{checked:true}});let content;save=(n,s)=>{content=s}`);
  assert.match(run("$('root').innerHTML"),/&lt;Pack&gt;/);
  assert.match(run("$('flowCSV').onclick();content"),/Unità finite/);
  assert.equal(run("content.split('\\r\\n').length"),10);
  assert.equal(run("$('erpOut').onclick();$('proposal').onclick();JSON.parse(content).rows[0].quantita"),45);
  assert.doesNotMatch(run('content'),/Pack|crew|step/i);
  assert.equal(run("const backup=JSON.parse(JSON.stringify(snapshot()));searchOrder=false;restoreState(backup);searchOrder"),true);
  assert.equal(run("calendars[mixMonth].stages[0].label"),'<Pack>');
});
test('demo builds a complete three-step route without altering imported quantities',()=>{
  const run=setup();
  const old=run("page=8;render();JSON.stringify(data)");
  assert.match(run("$('tryFlow').onclick();$('root').innerHTML"),/Gruppi multifase completati/);
  assert.equal(run("JSON.stringify(data)"),old);
  assert.equal(run("shiftResult.tasks.some(t=>t.step===3&&t.finished)"),true);
  assert.equal(run("shiftResult.tasks.filter(t=>t.finished).reduce((s,t)=>s+t.qty,0)"),run('shiftResult.produced'));
  assert.equal(run("const c=calendars[mixMonth];exampleFlow();c===calendars[mixMonth]"),true);
  assert.match(run("en=true;render();$('root').innerHTML"),/Completed multi-step groups/);
});
