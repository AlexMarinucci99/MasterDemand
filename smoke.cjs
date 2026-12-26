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
  for(let page=0;page<(demand?8:5);page++){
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
