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
