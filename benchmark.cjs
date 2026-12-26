'use strict';
const {demo,metrics,groups}=require('./core');
const {stock,optimize}=require('./operations');
const {project}=require('./planning');
const sample=demo();
const large=Array.from({length:50000},(_,i)=>({...sample[i%144],articolo:sample[i%144].articolo+'-'+Math.floor(i/144),scorta:100}));
function timed(action){
  const t=performance.now();action();return +(performance.now()-t).toFixed(1);
}
const holdout=sample.filter(x=>x.mese==='2026-12');
const train=sample.filter(x=>x.mese<'2026-12');
const predicted=project(train,1);
const abs=(r,p)=>Math.abs(r.consumi-p);
const error=fn=>holdout.reduce((s,r)=>s+abs(r,fn(r)),0)/holdout.reduce((s,r)=>s+r.consumi,0);
console.log({
  rows:large.length,
  kpi_ms:timed(()=>metrics(large)),inventory_ms:timed(()=>stock(large)),
  lp100_ms:timed(()=>optimize(large.filter(r=>r.mese==='2026-01').slice(0,100))),
  holdout:'2026-12',items:groups(sample,x=>x.articolo).length,
  selected_wape:error(r=>predicted.find(f=>f.id===r.articolo).future[0].q),
  last_wape:error(r=>train.filter(x=>x.articolo===r.articolo).at(-1).consumi)
});
