'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fields,csv,validate,demo,metrics,allocate,forecast}=require('./core');
const base={...demo()[0],finale:100,ordini:80,consumi:100,velocita:2,oee:.5,gp:2,costo_eccesso:.5,costo_urgenza:3};
const parse=r=>validate([fields,fields.map(k=>r[k])]);
test('synthetic CSV represents the entire demo',()=>{
  assert.deepEqual(validate(csv(require('fs').readFileSync(__dirname+'/esempio.csv','utf8'))),demo());
});
test('quoted CSV, BOM and decimal comma',()=>{
  assert.deepEqual(csv('\uFEFFid;test\r\n"a;""b";1,3'),[['id','test'],['a;"b','1,3']]);
  assert.equal(parse({...base,gp:'-1,5'})[0].gp,-1.5);
  assert.throws(()=>csv('"unfinished'));
});
test('reject invalid OEE, month, lag, missing values and duplicate item-months',()=>{
  for(const p of [{oee:0},{oee:2},{mese:'2026-13'},{lag:1.5},{ordini:''},{gp:'NaN'},{velocita:0},{consumi:-1}])assert.throws(()=>parse({...base,...p}));
  assert.throws(()=>validate([fields,Object.values(base),Object.values(base)]));
});
test('cancellation never hides item errors',()=>{
  const a=metrics([{...base,finale:120},{...base,finale:80}]);
  assert.equal(a.bias,0);assert.equal(a.wape,.2);assert.equal(a.accuracy,.8);
  assert.equal(a.cost,70);assert.equal(a.extraHours,1/3);assert.equal(a.delta,-40);
});
test('undefined rates and negative accuracy',()=>{
  assert.equal(metrics([{...base,consumi:0}]).wape,null);
  assert.equal(metrics([base],'finale','consumi',3).accuracy,-1);
});
test('no double counting of orders or snapshots',()=>{
  assert.equal(metrics([base],'finale','ordini').volume,100);
  assert.equal(metrics([base],'storico','ordini').volume,base.storico);
});
test('capacity binds on effective GP, negative profit excluded',()=>{
  const [mix]=allocate([base,{...base,articolo:'B',gp:1.5,velocita:4},{...base,articolo:'C',gp:-1}],'finale',1,1);
  assert.equal(mix.detail[0].id,'B');assert.equal(mix.used,1);assert.equal(mix.margin,170);assert.equal(mix.skip,190);
  assert.equal(allocate([base],'finale',1,0)[0].produced,0);
});
test('month and machine constraints are independent',()=>{
  assert.equal(allocate(demo(),'finale',1,20).length,24);
});
test('moving windows are causal and months must be consecutive',()=>{
  const a=[10,20,10,20,10,20].map((consumi,i)=>({...base,consumi,mese:'2026-'+String(7+i).padStart(2,'0')}));
  const [f]=forecast(a.reverse());assert.equal(f.when,'2027-01');assert.equal(f.n,3);assert.equal(f.count,3);assert.equal(f.value,50/3);
  assert.equal(forecast([a[0],a[2],a[4],a[5]])[0].n,1);
});
const {unzip}=require('./shared');
const archive=b=>Uint8Array.from(Buffer.from(b,'base64')).buffer;
const plain=archive('UEsDBBQAAAAAANSKml1umQqoFAAAABQAAAASAAAAY29udmVyc2F0aW9ucy5qc29uW3sibmFtZSI6IkV4YW1wbGUifV1QSwECFAMUAAAAAADUippdbpkKqBQAAAAUAAAAEgAAAAAAAAAAAAAAgAEAAAAAY29udmVyc2F0aW9ucy5qc29uUEsFBgAAAAABAAEAQAAAAEQAAAAAAA==');
test('uncompressed ZIP, size limits and checksum',async()=>{
  const files=await unzip(plain,()=>true);
  assert.equal(files.get('conversations.json'),'[{"name":"Example"}]');
  await assert.rejects(unzip(plain,()=>true,2));
  const corrupted=plain.slice(0);new Uint8Array(corrupted)[51]^=1;
  await assert.rejects(unzip(corrupted,()=>true));
});
test('compressed ZIP with native deflate-raw',{skip:parseInt(process.versions.node)<24},async()=>{
  const zip=archive('UEsDBBQAAAAIANSKml1umQqoFgAAABQAAAASAAAAY29udmVyc2F0aW9ucy5qc29ui65WykvMTVWyUnKtSMwtyElVqo0FAFBLAQIUAxQAAAAIANSKml1umQqoFgAAABQAAAASAAAAAAAAAAAAAACAAQAAAABjb252ZXJzYXRpb25zLmpzb25QSwUGAAAAAAEAAQBAAAAARgAAAAAA');
  assert.equal((await unzip(zip,()=>true)).get('conversations.json'),'[{"name":"Example"}]');
});
const P=require('./planning');
test('snapshots use intersection, never double-count demand',()=>{
  const results=P.compare([{...base,storico_1:0},base],'consumi');
  assert.equal(results.count,1);
  assert.equal(results.versions[0].a.wape,1);
  assert.equal(results.versions[1].available,2);
  assert.equal(results.final.ref,100);
});
test('lead time crosses year and never imputes a missing decision',()=>{
  const [a]=P.exposure([{...base,lead_time:4}],'consumi');
  assert.equal(a.decision,'2025-09');assert.equal(a.impact,null);
  assert.equal(P.exposure([{...base,lead_time:1,storico_1:90}],'consumi')[0].impact,30);
});
test('optional fields preserve zero and reject inconsistent lag, negative setup or invalid columns',()=>{
  const read=(k,v)=>validate([[...fields,k],[...fields.map(f=>base[f]),v]])[0];
  assert.equal(read('materiale',0).materiale,0);
  assert.throws(()=>read('storico_3',-1));
  assert.throws(()=>read('storico_3',10));
  assert.throws(()=>read('storico_61',1));
  assert.throws(()=>read('setup',-5));
  assert.throws(()=>read('lead_time',1.25));
});
test('prioritize service even with negative GP, accounting for setup once',()=>{
  const [p]=P.schedule([{...base,gp:-2,lotto:10,setup:5}],{service:.5,hours:1});
  assert.equal(p.produced,40);assert.equal(p.margin,-80);assert.equal(p.used,.75);
  const [q]=P.schedule([{...base,lotto:10,setup:5}],{service:.5,hours:1});
  assert.equal(q.produced,50);assert.equal(q.detail[0].minutes,55);
});
test('material and capacity overrides expose unserved quantity',()=>{
  const [m]=P.schedule([{...base,materiale:20}],{service:.8,hours:1});
  assert.equal(m.missing,44);
  assert.equal(P.schedule([base],{overrides:{[m.name]:0}})[0].produced,0);
  assert.equal(P.scenario([base],{service:1,hours:1}).service,.75);
  assert.throws(()=>P.schedule([base],{service:1.5}));
});
test('simulation invariants over 200 deterministic parameter combinations',()=>{
  for(let i=0;i<200;i++){
    const rows=Array.from({length:6},(_,k)=>({...base,articolo:String(k),setup:k,lotto:(i+k)%7,
      velocita:1+(k+2)/7,gp:k-1.5,materiale:(13*i+17*k)%160}));
    const hours=i%23/4;
    const [p]=P.schedule(rows,{hours,service:(i%11)/10,efficiency:.84});
    assert.ok(p.used<=hours+1e-8);
    for(const d of p.detail){
      assert.ok(d.qty>=0&&d.qty<=d.max+1e-8);
      if(d.lot)assert.equal(d.qty%d.lot,0);
      assert.ok(Math.abs(d.minutes-(d.qty?d.qty/d.rate+d.setup:0))<1e-8);
    }
  }
});
test('rolling-origin scoring uses past months only',()=>{
  const r=Array.from({length:24},(_,i)=>({...base,mese:P.date(2024*12+i),consumi:10+i%12}));
  const [a]=P.project(r,12);assert.equal(a.model,'Stagionale');assert.equal(a.wape,0);
  assert.equal(a.future[11].when,'2026-12');assert.equal(a.future[0].q,10);
  r.at(-1).consumi=100000;
  const [b]=P.project(r);
  for(const [i,s] of a.scores.entries())assert.deepEqual(s.errors.slice(0,-1),b.scores[i].errors.slice(0,-1));
});
test('forecast handles gaps, single observation and zero volume',()=>{
  const [f]=P.project([{...base,mese:'2025-04'},base]);
  assert.equal(f.n,1);assert.equal(f.future[0].low,null);
  const [g]=P.project(Array.from({length:20},(_,i)=>({...base,mese:P.date(24000+i),consumi:0})));
  assert.equal(g.wape,null);assert.equal(g.future[0].q,0);
});
test('warnings suggest review with owner and action',()=>{
  const [r]=P.warnings([{...base,gp:-1}],'finale','consumi',1,{wape:.2,bias:.1,oee:.75});
  assert.equal(r.owner,'Controller');assert.ok(r.flags.includes('GP negativo'));
});
const Ops=require('./operations');
test('OData v2 and v4 reject incomplete pages and partial alternatives',()=>{
  assert.deepEqual(Ops.records({value:[base]}),Ops.records({d:{results:[base]}}));
  assert.throws(()=>Ops.records({value:[base],'@odata.nextLink':'elsewhere'}));
  assert.throws(()=>Ops.records([{...base,alt_macchina:'Y'}]));
  assert.throws(()=>Ops.records([{...base,alt_macchina:base.macchina,alt_velocita:2,alt_oee:1}]));
});
test('stock carries backlog without inventing receipts and breaks on gaps',()=>{
  const jan={...base,mese:'2026-01',lead_time:2,scorta:105,scorta_min:10};
  const b=Ops.stock([{...base,mese:'2026-02',arrivi:4},jan,{...base,mese:'2026-04'}]);
  assert.deepEqual(b.map(x=>x.balance),[5,-91,null]);assert.equal(b[0].need,5);assert.equal(b[0].order,'2025-11');
  assert.equal(Ops.stock([base])[0].need,null);
});
test('recorded zero counts, missing costs do not',()=>{
  assert.deepEqual(Ops.reconcile([base,{...base,costo_reale:0,finale:110}],{}),{count:1,actual:0,estimated:5,gap:5});
});
test('LP moves flexible item onto the second line',()=>{
  const a={...base,macchina:'X',alt_macchina:'Y',alt_velocita:1,alt_oee:1,finale:60,ordini:60};
  const b={...base,macchina:'X',articolo:'B',finale:60,ordini:60};
  const p=Ops.optimize([a,b],{hours:1,service:1});
  assert.equal(p.missing,0);assert.equal(p.margin,240);
  assert.deepEqual(p.allocations.map(x=>x.qty),[0,60,60]);
});
test('service wins over GP, material and zero hours bind',()=>{
  const a={...base,gp:-2,ordini:20,materiale:14},b={...base,articolo:'B',gp:1000,ordini:0};
  assert.deepEqual(Ops.optimize([a,b],{hours:1,service:1}).jobs.map(x=>x.qty),[14,46]);
  assert.equal(Ops.optimize([a,b],{hours:0}).margin,0);
  assert.throws(()=>Ops.optimize([...demo()],{}));
});
test('small continuous LP matches exhaustive integer oracle for unit rates',()=>{
  for(let i=0;i<32;i++){
    const a={...base,macchina:'X',alt_macchina:'Y',alt_velocita:1,alt_oee:1,finale:4,ordini:i%4,gp:(i%5)-2};
    const b={...base,macchina:'X',articolo:'B',finale:5,ordini:1+i%3,gp:4-i%7};
    const p=Ops.optimize([a,b],{hours:3/60,service:1});
    let best=[Infinity,-Infinity];
    for(let x=0;x<=3;x++)for(let y=0;y<=3&&x+y<=4;y++)for(let z=0;z<=3-x;z++){
      const missing=Math.max(0,a.ordini-x-y)+Math.max(0,b.ordini-z),gp=(x+y)*a.gp+z*b.gp;
      if(missing<best[0]||missing===best[0]&&gp>best[1])best=[missing,gp];
    }
    assert.deepEqual([p.missing,p.margin],best);
  }
});
test('holdout comparison fits on previous months and excludes gaps',()=>{
  const proj=require('./planning');
  const valid=demo().filter(r=>r.articolo==='MX-101').map(x=>({...x,consumi:100}));
  valid.at(-1).consumi=200;
  const h=proj.holdout(valid);
  assert.equal(h.count,1);assert.equal(h.naive,.5);assert.equal(h.selected,.5);
  assert.equal(proj.holdout(valid.filter(x=>x.mese!=='2026-11')).count,0);
});
test('portable encrypted plan roundtrip and invalid passphrase',async()=>{
  const vault=require('./vault');
  const example={data:[base]},pass='Synthetic test only';
  const packet=await vault.seal(example,pass);
  assert.equal(packet.format,'MasterDemand/secure-v1');
  assert.deepEqual(await vault.unseal(packet,pass),example);
  await assert.rejects(vault.unseal(packet,'invalid test only'));
});
const dual={...base,macchina:'X',alt_macchina:'Y',alt_velocita:1,alt_oee:1,lotto:10,setup:10,alt_setup:20,ordini:100};
test('lot schedule pays distinct setup once per route, and honors material across routes',()=>{
  const plan=Ops.batches([dual],{hours:1,service:1});
  assert.equal(plan.optimal,true);
  assert.deepEqual(plan.allocations.map(a=>[a.qty,a.setup,a.start,a.end]),[[50,10,0,60],[40,20,0,60]]);
  assert.equal(plan.missing,10);
  const limited=Ops.batches([{...dual,materiale:74}],{hours:1,service:1});
  assert.equal(limited.jobs[0].qty,70);
  assert.equal(limited.missing,30);
});
test('inactive setup and a closed primary line',()=>{
  const p=Ops.batches([dual],{hours:1,overrides:{[dual.mese+' · X']:0}});
  assert.deepEqual(p.allocations.map(a=>[a.qty,a.minutes,a.setup]),[[0,0,0],[40,60,20]]);
  assert.throws(()=>Ops.records([{...base,alt_setup:3}]));
});
test('negative margin and indivisible order floors',()=>{
  const p=Ops.batches([{...dual,ordini:13,gp:-3}],{hours:1,service:1});
  assert.equal(p.jobs[0].qty,20);assert.equal(p.margin,-60);
  assert.equal(Ops.batches([{...dual,ordini:13,gp:-3}],{hours:1,service:0}).jobs[0].qty,0);
});
test('small lot search matches independent enumeration including competing routes',()=>{
  for(let i=0;i<60;i++){
    const a={...dual,ordini:i%6,gp:i%5-2,lotto:2,setup:1,alt_setup:2,finale:6};
    const b={...base,articolo:'B',macchina:'X',lotto:1,ordini:i%4,finale:5,setup:i%3,gp:3-i%6};
    const p=Ops.batches([a,b],{hours:6/60,service:1});
    let min=Infinity,margin=-Infinity;
    for(let x=0;x<=6;x+=2)for(let y=0;y<=6-x;y+=2)for(let z=0;z<=5;z++){
      if(x+Number(x>0)+z+(z?b.setup:0)>6||y+(y?2:0)>6)continue;
      const miss=Math.max(0,a.ordini-x-y)+Math.max(0,b.ordini-z);
      const gp=(x+y)*a.gp+z*b.gp;
      if(miss<min||miss===min&&gp>margin){min=miss;margin=gp}
    }
    assert.equal(p.optimal,true);assert.equal(p.missing,min);assert.equal(p.margin,margin);
  }
});
test('large schedule respects machine time, lots, materials and non-overlap across many inputs',()=>{
  for(let trial=0;trial<20;trial++){
    const rows=demo().slice(0,12).map((r,i)=>({...r,lotto:i+1,setup:trial,materiale:3000+i*700,alt_macchina:'Z',alt_velocita:20,alt_oee:.8,alt_setup:i*2}));
    const p=Ops.batches(rows,{hours:2+trial,service:.95}),ends=new Map();
    assert.equal(p.optimal,false);
    for(const a of p.allocations){
      assert.equal(a.start,ends.get(a.name)||0);
      assert.ok(a.end<=p.machines.get(a.name)+1e-7);
      assert.equal(a.qty%a.lot,0);ends.set(a.name,a.end);
    }
    for(const j of p.jobs){
      assert.ok(j.qty<=j.cap);
      assert.equal(j.qty,p.allocations.filter(a=>a.id===j.id).reduce((s,a)=>s+a.qty,0));
    }
  }
});
test('decimal lots agree across capacity and mix without rounding a real shortage up',()=>{
  const row={...base,ordini:.3,finale:.3,lotto:.1};
  for(const service of [0,.5,1]){
    const [cell]=P.schedule([row],{service});
    assert.equal(cell.produced,.3);assert.equal(cell.skip,0);
    assert.equal(Ops.batches([row],{service}).allocations[0].lots,3);
  }
  const short={...row,materiale:.3-5e-12};
  assert.equal(Ops.batches([short]).allocations[0].lots,2);
  assert.equal(P.schedule([short],{service:1})[0].produced,.2);
});
test('stock ignores binary round-off but retains a real reorder',()=>{
  const row={...base,scorta:.3,finale:.1,scorta_min:.2};
  assert.equal(Ops.stock([row])[0].order,null);
  assert.equal(Ops.stock([row])[0].need,0);
  assert.ok(Ops.stock([{...row,finale:.10000000001}])[0].need>0);
});
test('small quantities survive JSON and only scalar fields are accepted',()=>{
  const row={...base,consumi:1e-8,costo_reale:1e-9,gp:-1e-9};
  assert.deepEqual(Ops.records(JSON.parse(JSON.stringify([row]))),[row]);
  for(const bad of [{articolo:{}},{ordini:[100]},{scorta:[]},{scorta:-1e-8},{gp:Infinity},{lag:false}]){
    assert.throws(()=>Ops.records([{...row,...bad}]));
  }
  assert.throws(()=>Ops.records({value:[row],__next:'more'}));
  assert.throws(()=>Ops.records({d:{results:[row],'@odata.nextLink':'more'}}));
});
test('integer search respects service on very small lots',()=>{
  const r={...base,ordini:1e-8,finale:1e-8,lotto:1e-8,gp:-1};
  const plan=Ops.batches([r],{service:1});
  assert.equal(plan.missing,0);assert.equal(plan.allocations[0].lots,1);
});
test('a second allocation can complete the last decimal lot under a tight time limit',()=>{
  const row={...base,ordini:.15,finale:.15,lotto:.01};
  const [cell]=P.schedule([row],{service:.9,hours:.15/60});
  assert.equal(cell.produced,.15);assert.equal(cell.skip,0);
});
test('a short run after setup fits exactly but cannot exceed material or time',()=>{
  const row={...base,ordini:.01,finale:.01,lotto:.01,setup:15};
  for(const [materiale,minutes,expected] of [[.01,15.01,.01],[.01,15.009999,0],[.009999,15.01,0]]){
    const rows=[{...row,materiale}],cfg={hours:minutes/60,service:1};
    assert.equal(P.schedule(rows,cfg)[0].produced,expected);
    assert.equal(Ops.batches(rows,cfg).jobs[0].qty,expected);
  }
});
const Shifts=require('./shifts');
const {mergePlans}=require('./merge');
const part=(id,line,qty=40)=>({...base,articolo:id,famiglia:id,macchina:line,lotto:5,ordini:qty,finale:qty});
const oneDay=rows=>{
  const rules=Shifts.defaults(rows);
  for(const s of rules.shifts){s.days='2026-01-05';s.end='09:00'}
  return rules;
};
test('crew and shared tool constraints never book two lines at once',()=>{
  const rows=[part('A','M'),part('B','N')],rules=oneDay(rows);
  const plan=()=>Shifts.plan(rows,{service:1},rules);
  assert.equal(plan().produced,80);
  rules.shifts[1].crew=rules.shifts[0].crew;
  const r=plan();
  assert.equal(r.produced,60);assert.equal(r.missing,20);assert.equal(r.delayed,20);
  assert.equal(r.tasks[1].start,r.tasks[0].end);
  rules.shifts[1].crew='Other';
  rules.tools=rows.map(x=>({item:x.articolo,tool:'Press'}));
  assert.equal(plan().produced,60);
  rules.stops.push({type:'tool',name:'Press',date:'2026-01-05',start:'08:15',end:'08:25'});
  assert.equal(plan().produced,50);
});
test('directional changeover is added to setup and can leave an uncovered order',()=>{
  const rows=[part('A','M',20),{...part('B','M',30),setup:5}],rules=oneDay(rows);
  rules.changes=[{from:'A',to:'B',minutes:12}];
  const r=Shifts.plan(rows,{service:1},rules);
  assert.equal(r.tasks[1].setup,5);assert.equal(r.tasks[1].change,12);
  assert.equal(r.produced,40);assert.equal(r.missing,10);
  rules.changes[0]={from:'B',to:'A',minutes:12};
  assert.equal(Shifts.plan(rows,{},rules).produced,50);
});
test('closure, absence and maintenance split work on whole lots, preserving setup',()=>{
  const rows=[{...part('A','M',100),setup:5}],rules=oneDay(rows);
  rules.stops=[{type:'crew',name:'OP-01',date:'2026-01-05',start:'08:15',end:'08:24'},
    {type:'line',name:'M',date:'2026-01-05',start:'08:40',end:'08:50'}];
  const r=Shifts.plan(rows,{},rules);
  assert.deepEqual(r.tasks.map(t=>[t.start,t.end,t.setup]),[['08:00','08:15',5],['08:24','08:39',0],['08:50','09:00',0]]);
  assert.equal(r.produced,35);
  rules.stops.push({type:'all',name:'*',date:'2026-01-05',start:'00:00',end:'24:00'});
  assert.equal(Shifts.plan(rows,{},rules).tasks.length,0);
});
test('line limits, material, alternative routing, weekend and leap day',()=>{
  const rows=[{...part('A','M',60),alt_macchina:'N',alt_velocita:1,alt_oee:1,materiale:45,mese:'2028-02'}],rules=oneDay(rows);
  rules.shifts.forEach(r=>r.days='2028-02-29');
  const r=Shifts.plan(rows,{overrides:{'2028-02 · M':0,'2028-02 · N':.5}},rules);
  assert.equal(r.tasks[0].date,'2028-02-29');assert.equal(r.tasks[0].name,'N');assert.equal(r.produced,30);
  assert.equal(Shifts.plan(rows,{},rules).produced,45);
  rules.shifts.forEach(r=>r.days='7');
  assert.equal(Shifts.plan(rows,{},rules).tasks[0].date,'2028-02-06');
});
test('invalid intervals, overlapping shifts and inconsistent rules are rejected',()=>{
  const rows=[part('A','M')],rules=oneDay(rows);
  rules.shifts.push({...rules.shifts[0],days:'1'});
  assert.throws(()=>Shifts.plan(rows,{},rules),/Overlap/);
  rules.shifts.pop();rules.shifts[0].start='12:99';
  assert.throws(()=>Shifts.plan(rows,{},rules));
  rules.shifts[0].start='10:00';assert.throws(()=>Shifts.plan(rows,{},rules));
  rules.shifts[0].start='08:00';rules.shifts[0].days='2026-02-29';
  assert.throws(()=>Shifts.plan(rows,{},rules));
});
function sampleState(){
  return {format:'MasterDemand/session-1',data:demo().slice(0,2),cfg:{hours:40,overrides:{}},
    scenarios:[],thresholds:{wape:.2,bias:.1},calendars:{}};
}
test('three-way merge preserves independent edits, including overrides and calendars',()=>{
  const a=sampleState(),b=structuredClone(a),c=structuredClone(a);
  b.cfg.overrides.M=9;c.cfg.overrides.N=4;
  b.data[0].gp=7;c.data[1].finale=57;
  b.scenarios.push({name:'one'});c.scenarios.push({name:'two'});
  b.calendars['2026-01']=oneDay(b.data);c.thresholds.wape=.3;
  const {result,conflicts}=mergePlans(a,b,c);
  assert.equal(conflicts.length,0);assert.deepEqual(result.cfg.overrides,{M:9,N:4});
  assert.equal(result.scenarios.length,2);assert.equal(result.data[0].gp,7);assert.equal(result.data[1].finale,57);
  assert.equal(result.thresholds.wape,.3);assert.deepEqual(result.calendars,b.calendars);
});
test('merge detects delete vs edit, divergent hours and identical concurrent edits',()=>{
  const a=sampleState(),b=structuredClone(a),c=structuredClone(a);
  b.data.pop();c.data[1].gp=5;b.cfg.hours=10;c.cfg.hours=20;
  c.thresholds.bias=b.thresholds.bias=.25;
  const {conflicts}=mergePlans(a,b,c);
  assert.equal(conflicts.length,2);
  const remote=mergePlans(a,b,c,Object.fromEntries(conflicts.map(x=>[x.label,'remote'])));
  assert.equal(remote.conflicts.length,0);assert.deepEqual(remote.result.data,c.data);
  assert.equal(remote.result.cfg.hours,20);
});
test('seeded schedules respect exclusive resources, remaining lots, caps and intervals',()=>{
  let seed=125;
  const roll=n=>(seed=seed*16807%2147483647)%n;
  const mins=x=>+x.slice(0,2)*60+Number(x.slice(3));
  for(let trial=0;trial<100;trial++){
    const rows=Array.from({length:8},(_,i)=>({...part(String(i),'L'+(i%4),20+roll(100)),
      setup:roll(10),velocita:1+roll(3),oee:.5,lotto:1+roll(8)}));
    const rules=oneDay(rows);
    rules.shifts.forEach(s=>s.crew='OP'+roll(3));
    rules.tools=rows.map(r=>({item:r.articolo,tool:'T'+roll(4)}));
    rules.stops.push({type:'all',name:'*',date:'2026-01-05',start:'08:26',end:'08:34'});
    const r=Shifts.plan(rows,{hours:1,service:.7},rules),until=new Map();
    for(const t of r.tasks){
      const start=mins(t.start),end=mins(t.end);
      assert.ok(start>=480&&end<=540&&end-start===t.minutes);
      assert.ok(end<=506||start>=514);
      for(const key of [t.name,t.crew,t.tool]){
        assert.ok(start>=(until.get(key)||0));until.set(key,end);
      }
      assert.equal(t.qty,t.lots*rows[+t.id].lotto);
    }
    for(const j of r.jobs)assert.ok(j.qty<=j.planned&&j.planned<=j.cap);
    assert.ok(r.usage.every(x=>x.used<=x.capacity&&x.capacity<=52));
  }
});
function disrupted(){
  const rows=[{...part('A','M',80),oee:1,lotto:20,setup:5,gp:1,
    alt_macchina:'N',alt_velocita:1,alt_oee:1,alt_setup:5}];
  const rules=oneDay(rows);
  rules.stops=['08:12','08:29'].map((start,i)=>({type:'line',name:'M',date:'2026-01-05',start,end:i?'08:34':'08:17'}));
  return {rows,rules,run:(recover=true)=>Shifts.plan(rows,{service:1,recover},rules)};
}
test('recover whole lots on an idle alternative without moving the first pass',()=>{
  const {run,rows}=disrupted(),old=run(false),r=run();
  assert.equal(old.produced,40);assert.equal(r.recovered,40);assert.equal(r.produced,80);
  assert.deepEqual(r.tasks.filter(t=>!t.recovery),old.tasks);
  assert.deepEqual(r.before,{produced:40,missing:40,margin:40,minutes:25});
  assert.equal(r.minutes,70);assert.equal(r.missing,0);assert.equal(r.delayed,0);
  assert.equal(r.tasks.find(t=>t.recovery).name,'N');
  rows[0].alt_setup=26;
  assert.equal(run().recovered,20);
  rows[0].alt_setup=41;
  assert.equal(run().recovered,0);
});
test('recovery cannot reuse a tool or crew, exceed material or bypass qualifications',()=>{
  const {run,rules,rows}=disrupted();
  rules.tools=[{item:'A',tool:'Q'}];assert.equal(run().recovered,20);assert.equal(run().tasks.find(t=>t.recovery).end,'08:25');
  rules.tools=[];rules.shifts[1].crew='OP-01';assert.equal(run().recovered,20);assert.equal(run().tasks.find(t=>t.recovery).end,'08:25');
  rules.shifts[1].crew='OP-02';rules.skills=[{item:'A',crew:'OP-01'}];
  assert.ok(run().jobs[0].signals.includes('skill'));assert.equal(run().recovered,0);
  rules.skills.push({item:'A',crew:'OP-02'});rows[0].materiale=63;
  assert.equal(run().produced,60);assert.ok(run().jobs[0].signals.includes('material'));
  rules.staff=[{crew:'OP-02',maxWork:24,rest:0}];assert.equal(run().recovered,0);
});
test('inclusive date windows and earlier due dates on a shared crew',()=>{
  const rows=[{...part('A','M',60),gp:20},part('B','N',60)],rules=oneDay(rows);
  const day='2026-01-05',run=()=>Shifts.plan(rows,{service:1},rules);
  rules.shifts[1].crew='OP-01';
  assert.equal(run().tasks[0].id,'A');
  rules.windows=[{item:'B',release:day,due:day}];
  assert.equal(run().tasks[0].id,'B');
  rules.windows[0].release=rules.windows[0].due='2026-01-06';
  assert.equal(run().tasks[0].id,'A');assert.ok(run().jobs.find(j=>j.id==='B').signals.includes('dates'));
  rules.windows[0].release=rules.windows[0].due='2026-01-04';
  assert.equal(run().tasks[0].id,'A');
});
test('crew allowance counts setup and changeover across lines',()=>{
  const rows=[{...part('A','M',20),setup:5},part('B','M',20),part('C','N',30)],rules=oneDay(rows);
  rules.shifts[1].crew='OP-01';
  rules.changes=[{from:'A',to:'B',minutes:5}];
  rules.staff=[{crew:'OP-01',maxWork:54,rest:0}];
  const r=Shifts.plan(rows,{service:1},rules);
  assert.equal(r.produced,40);assert.equal(r.workload.length,1);assert.equal(r.workload[0].minutes,50);
  assert.ok(r.jobs[2].signals.includes('work'));
  rules.staff[0].maxWork=0;assert.equal(Shifts.plan(rows,{},rules).produced,0);
});
test('rest protects earlier and later bookings in either insertion order',()=>{
  const rows=[part('A','M',60),part('B','N',60)],rules=oneDay(rows);
  rules.staff=[{crew:'OP-01',maxWork:60,rest:510}];
  Object.assign(rules.shifts[0],{start:'23:00',end:'24:00'});
  Object.assign(rules.shifts[1],{days:'2026-01-06',crew:'OP-01'});
  const run=()=>Shifts.plan(rows,{service:1},rules);
  let r=run();assert.equal(r.tasks[1].start,'08:30');assert.equal(r.workload[1].rest,510);
  assert.equal(r.produced,90);assert.equal(r.workload[0].rest,null);
  rows[1].gp=7;r=run();assert.equal(r.tasks[0].end,'23:30');assert.equal(r.workload[1].rest,510);
  assert.equal(r.produced,90);
  rules.shifts[1].days='2026-01-07';assert.equal(run().produced,120);
});
test('legacy calendars, invalid windows, duplicate skill and invalid crew limits',()=>{
  const rows=[part('A','M')],rules=oneDay(rows),{shifts,stops,tools,changes}=rules;
  assert.deepEqual(Shifts.validate({shifts,stops,tools,changes}),rules);
  assert.doesNotThrow(()=>Shifts.calendar('2026-01',{shifts,stops,tools,changes}));
  const bad=patch=>assert.throws(()=>Shifts.plan(rows,{}, {...rules,...patch}));
  for(const due of ['2026-01-04','2026-01-32','2026-02-01'])bad({windows:[{item:'A',release:'2026-01-05',due}]});
  bad({skills:Array(2).fill({item:'B',crew:'OP-01'})});
  for(const rest of [-1,1441,1.1,null])bad({staff:[{crew:'OP-01',maxWork:120,rest}]});
  const state=sampleState();assert.equal(mergePlans(state,state,{...state,recoverLots:false}).result.recoverLots,false);
});
test('calendar closures and zero monthly caps are distinguished before dispatch',()=>{
  const rows=[part('A','M')],rules=oneDay(rows);
  assert.deepEqual(Shifts.plan(rows,{hours:0},rules).jobs[0].signals,['capacity']);
  rules.shifts=[];
  assert.deepEqual(Shifts.plan(rows,{},rules).jobs[0].signals,['closed']);
});
const packing=(overrides={})=>({item:'A',step:2,label:'Pack',line:'N',run:4,setup:2,wait:2,...overrides});
function flowFixture(qty=60){
  const rows=[{...part('A','M',qty),setup:5}],rules=oneDay(rows);
  rules.shifts.push({...rules.shifts[0],line:'N',crew:'OP-02'});
  rules.stages=[packing()];
  return {rows,rules,run:(cfg={})=>Shifts.plan(rows,{service:1,...cfg},rules)};
}
test('multi-step groups wait, charge setup, and only count finished units once',()=>{
  const {run}=flowFixture(20),r=run();
  assert.equal(r.produced,20);assert.equal(r.margin,40);assert.equal(r.minutes,43);
  assert.deepEqual(r.tasks.map(t=>[t.step,t.start,t.end,t.margin,t.finished]),[
    [1,'08:00','08:25',0,false],[2,'08:27','08:45',40,true]]);
  assert.equal(r.tasks[0].batch,r.tasks[1].batch);assert.equal(r.meetsBound,true);
  assert.equal(r.workload.reduce((s,d)=>s+d.minutes,0),43);
});
test('pipeline comparison improves completed output and never overstates GP',()=>{
  const {run}=flowFixture(),baseline=run(),r=run({search:true});
  assert.equal(baseline.produced,30);assert.equal(baseline.meetsBound,false);
  assert.equal(r.produced,45);assert.equal(r.margin,90);assert.equal(r.tasks.length,18);
  assert.equal(r.search.missing,30);assert.equal(r.search.improved,true);
  for(const t of r.tasks.filter(t=>t.finished)){
    const first=r.tasks.find(u=>u.batch===t.batch&&!u.finished);
    assert.ok(first.end<t.start);assert.equal(first.qty,t.qty);
  }
  assert.equal(r.tasks.reduce((n,t)=>n+t.margin,0),r.margin);
});
test('downstream rejection restores first-step setup, crew, tools and line for other jobs',()=>{
  const {rows,rules,run}=flowFixture(20);
  rows.push({...part('B','M',25),setup:10});
  rules.stages=[packing({wait:100})];
  rules.tools=rows.map(r=>({item:r.articolo,tool:'shared'}));
  rules.staff=[{crew:'OP-01',maxWork:35,rest:0}];
  const r=run();assert.equal(r.tasks.length,1);assert.equal(r.tasks[0].id,'B');
  assert.equal(r.tasks[0].start,'08:00');assert.equal(r.minutes,35);assert.equal(r.produced,25);
  assert.deepEqual(r.workload.map(d=>d.minutes),[35]);
  assert.match(r.jobs[0].blocked,/Pack/);assert.ok(r.jobs[0].signals.includes('stage'));
});
test('third step may return to a previous line with a fresh setup',()=>{
  const {rules,run}=flowFixture(10);
  rules.stages.unshift(packing({step:3,line:'M',label:'Inspect',run:3,setup:4}));
  const r=run();
  assert.deepEqual(r.tasks.map(t=>[t.step,t.name,t.setup,t.margin]),[[1,'M',5,0],[2,'N',2,0],[3,'M',4,20]]);
  rules.stages[0].line='N';assert.equal(run().tasks[2].setup,4);
  rules.stages[0].wait=100;assert.equal(run().tasks.length,0);
});
test('downstream line obeys deadlines, capacity overrides, crew skills, stops and rest',()=>{
  const {rules,run}=flowFixture(20);
  rules.shifts[1].days='2026-01-06';
  rules.windows=[{item:'A',release:'2026-01-05',due:'2026-01-05'}];
  assert.equal(run().produced,0);
  rules.windows=[];assert.equal(run().produced,20);
  assert.equal(run({overrides:{'2026-01 · N':.1}}).produced,5);
  rules.skills=[{item:'A',crew:'OP-01'}];assert.equal(run().produced,0);
  rules.shifts[1].crew='OP-01';rules.staff=[{crew:'OP-01',maxWork:60,rest:1440}];
  assert.equal(run().tasks[1].start,'08:25');
  rules.stops=[{type:'line',name:'N',date:'2026-01-06',start:'08:25',end:'09:00'}];
  assert.equal(run().produced,10);
});
test('downstream slots spanning midnight are counted only at completion',()=>{
  const {rules,run}=flowFixture(10);
  Object.assign(rules.shifts[0],{start:'23:45',end:'24:00'});
  Object.assign(rules.shifts[1],{days:'2026-01-06',start:'00:00',end:'00:30'});
  const r=run();assert.equal(r.tasks[0].end,'24:00');assert.equal(r.tasks[1].start,'00:02');
  assert.equal(r.produced,10);assert.equal(r.tasks[1].date,'2026-01-06');
});
test('stage schema disallows gaps, duplicates, zero processing time and invalid wait',()=>{
  const {rules}=flowFixture();
  const invalid=stages=>assert.throws(()=>Shifts.validate({...rules,stages}),/stages/);
  invalid([packing(),packing()]);
  for(const row of [{step:3},{run:0},{step:1},{label:''},{wait:-1},{setup:1.2},{wait:44641}]){
    invalid([packing(row)]);
  }
  delete rules.stages;assert.deepEqual(Shifts.validate(rules).stages,[]);
});
test('optional sequence search compares real changeovers on the same initial mix',()=>{
  const rows=[part('A','M',30),part('B','M',30)],rules=oneDay(rows);
  rules.changes=[{from:'A',to:'B',minutes:15}];
  const plan=Shifts.plan(rows,{search:true,service:1},rules);
  assert.equal(plan.search.tried,2);assert.equal(plan.search.missing,15);
  assert.equal(plan.missing,0);assert.equal(plan.tasks[0].id,'B');assert.equal(plan.meetsBound,true);
});
