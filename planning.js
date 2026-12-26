'use strict';
// Namespaced so that the same module also works from file://, without a bundler.
const Planning=(()=>{
  const {metrics,groups,lotRatio,shortfall}=typeof module==='undefined'?globalThis:require('./core');
  const sum=(list,fn)=>list.reduce((s,x)=>s+fn(x),0);
  const ratio=(n,d)=>d?n/d:null;
  const month=s=>Number(s.slice(0,4))*12+Number(s.slice(5))-1;
  const date=t=>String(Math.floor(t/12)).padStart(4,'0')+'-'+String(t%12+1).padStart(2,'0');
  const snap=(r,lag)=>lag===r.lag?r.storico:r['storico_'+lag];
  const lags=rows=>[...new Set(rows.flatMap(r=>[r.lag,...Object.keys(r)
    .filter(k=>/^storico_\d+$/.test(k)).map(k=>Number(k.slice(8)))]))].sort((a,b)=>a-b);

  // Compare only like-for-like item/month pairs. Missing history is never backfilled.
  function compare(rows,ref){
    const all=lags(rows);
    const common=rows.filter(r=>all.every(n=>snap(r,n)!=null));
    const versions=all.map(n=>({
      n, available:rows.filter(r=>snap(r,n)!=null).length,
      a:metrics(common.map(r=>({...r,storico:snap(r,n)})),'storico',ref)
    }));
    return {versions,count:common.length,final:metrics(common,'finale',ref),baseline:metrics(common,'baseline',ref)};
  }
  function exposure(rows,ref){
    const out=[];
    for(const r of rows){
      const lead=r.lead_time??r.lag,early=snap(r,lead);
      const then=early==null?null:metrics([{...r,storico:early}],'storico',ref);
      const final=metrics([r],'finale',ref);
      out.push({id:r.articolo,target:r.mese,decision:date(month(r.mese)-lead),lead,early,
        final:r.finale,actual:r[ref],initialCost:then?.cost,finalCost:final.cost,
        impact:then?then.cost-final.cost:null});
    }
    return out.sort((a,b)=>Math.abs(b.impact??0)-Math.abs(a.impact??0));
  }
  // One independent cell per (month, machine). Service floors outrank GP.
  function schedule(rows,settings){
    const {plan='finale',factor=1,hours=40,service=0,efficiency=1,overrides={}}=settings;
    if(![factor,hours,service,efficiency].every(Number.isFinite)||hours<0||hours>744||
      service<0||service>1||factor<0||efficiency<=0)throw Error('Parametri non validi');
    return groups(rows,r=>r.mese+' · '+r.macchina).map(([name,items])=>{
      const capacity=Object.hasOwn(overrides,name)?overrides[name]:hours;
      if(!Number.isFinite(capacity)||capacity<0||capacity>744)throw Error('Ore non valide');
      let free=capacity*60;
      const detail=items.map(r=>{
        const rate=r.velocita*Math.min(1,r.oee*efficiency);
        const floor=r.ordini*service;
        const requested=Math.max(r[plan]*factor,floor);
        const max=Math.min(requested,r.materiale??Infinity);
        return {id:r.articolo,requested,floor,orders:r.ordini,rate,max,
          lot:r.lotto??0,setup:r.setup??0,gp:r.gp,gpMin:r.gp*rate,qty:0,minutes:0};
      }).sort((a,b)=>b.gpMin-a.gpMin||a.id.localeCompare(b.id));
      function assign(d,target,mandatory){
        const charge=d.qty===0?d.setup:0;
        // Round cumulative targets. Subtracting the service allocation first
        // amplifies cancellation when only one more lot remains.
        const byTime=d.qty+Math.max(0,free-charge)*d.rate;
        let total=Math.min(d.max,byTime,target);
        if(d.lot){
          const needed=(mandatory?Math.ceil:Math.floor)(lotRatio(target/d.lot));
          const timed=Math.floor(lotRatio(byTime/d.lot,capacity*60*d.rate/d.lot));
          const allowed=Math.floor(lotRatio(d.max/d.lot));
          total=Math.min(d.max,Math.min(needed,timed,allowed)*d.lot);
        }
        const qty=total-d.qty;
        if(qty<=0)return;
        const used=charge+qty/d.rate;
        d.qty=total;d.minutes+=used;free=Math.max(0,free-used);
      }
      for(const d of detail)assign(d,d.floor,true);
      for(const d of detail)if(d.gp>0)assign(d,d.requested,false);
      for(const d of detail){
        d.margin=d.qty*d.gp;
        d.missing=shortfall(d.floor,d.qty);
        d.unserved=shortfall(d.orders,d.qty);
        d.lostGP=Math.max(0,d.gp)*shortfall(d.requested,d.qty);
      }
      return {name,capacity,used:capacity-free/60,margin:sum(detail,d=>d.margin),
        missing:sum(detail,d=>d.missing),skip:sum(detail,d=>shortfall(d.requested,d.qty)),
        produced:sum(detail,d=>d.qty),orders:sum(detail,d=>d.orders),unserved:sum(detail,d=>d.unserved),
        lostGP:sum(detail,d=>d.lostGP),detail};
    });
  }
  function scenario(rows,settings){
    const mix=schedule(rows,settings);
    const cost=metrics(rows,settings.plan,settings.reference,settings.factor).cost;
    const orders=sum(mix,p=>p.orders);
    return {cost,service:orders?1-sum(mix,p=>p.unserved)/orders:null,
      margin:sum(mix,p=>p.margin),missing:sum(mix,p=>p.missing),hours:sum(mix,p=>p.used),
      lostGP:sum(mix,p=>p.lostGP),produced:sum(mix,p=>p.produced)};
  }
  // Fit a small regularized linear model on lagged monthly demand.
  // Normalized 4x4 normal equations, with a bias term and three regressors.
  function ridge(a){
    const scale=Math.max(1,...a);
    const z=a.map(v=>v/scale);
    const mat=Array.from({length:4},()=>Array(5).fill(0));
    for(let i=3;i<z.length;i++){
      const row=[1,z[i-1],z[i-2],z[i-3],z[i]];
      for(let j=0;j<4;j++)for(let k=0;k<5;k++)mat[j][k]+=row[j]*row[k];
    }
    for(let j=1;j<4;j++)mat[j][j]+=.15;
    for(let j=0;j<4;j++){
      const pivot=mat[j][j];
      for(let k=j;k<=4;k++)mat[j][k]/=pivot;
      for(let i=0;i<4;i++)if(i!==j){
        const m=mat[i][j];
        for(let k=j;k<=4;k++)mat[i][k]-=m*mat[j][k];
      }
    }
    return Math.max(0,
      scale*(mat[0][4]+z.at(-1)*mat[1][4]+z.at(-2)*mat[2][4]+z.at(-3)*mat[3][4]));
  }
  const models={
    Ultimo:a=>a.at(-1),
    'Media 3':a=>sum(a.slice(-3),x=>x)/3,
    'Livellamento':a=>a.reduce((s,x)=>.35*x+.65*s),
    'Ridge':ridge,
    'Stagionale':a=>a.at(-12)
  };
  function project(rows,horizon=3){
    return groups(rows,r=>r.articolo).map(([id,list])=>{
      const map=new Map(list.map(r=>[month(r.mese),r.consumi]));
      const last=Math.max(...map.keys()),history=[];
      for(let i=last;map.has(i)&&history.length<60;i--)history.push(map.get(i));
      history.reverse();
      const n=history.length;
      const start=n>=16?12:n>=11?7:3;
      const keys=Object.keys(models).slice(0,start===12?5:start===7?4:n>=6?3:1);
      const first=Math.max(start,n-12);
      const scores=keys.map(key=>{
        const errors=[];
        for(let i=first;i<n;i++)errors.push(models[key](history.slice(0,i))-history[i]);
        const absolute=sum(errors,Math.abs);
        return {key,errors,absolute,wape:ratio(absolute,sum(history.slice(first),x=>x))};
      });
      const best=scores.reduce((top,v)=>v.absolute<top.absolute?v:top);
      const model=best.errors.length>=3?best.key:'Ultimo';
      const residuals=best.errors.map(Math.abs).sort((a,b)=>a-b);
      const spread=residuals.length>=3?residuals[Math.ceil(residuals.length*.8)-1]:null;
      const future=[];
      for(let j=1;j<=horizon;j++){
        const q=models[model](history);
        future.push({when:date(last+j),q,low:spread==null?null:Math.max(0,q-spread),high:spread==null?null:q+spread});
        history.push(q);
      }
      return {id,n,ignored:list.length-n,model,count:best.errors.length,wape:best.wape,scores,future};
    });
  }
  // Evaluate the model selection rule on one month never seen in training.
  function holdout(rows){
    if(!rows.length)return null;
    const target=rows.reduce((t,r)=>r.mese>t?r.mese:t,'');
    const actual=new Map(rows.filter(r=>r.mese===target).map(r=>[r.articolo,r.consumi]));
    const train=rows.filter(r=>r.mese<target),last=new Map();
    for(const r of train)if(month(r.mese)===month(target)-1)last.set(r.articolo,r.consumi);
    const pairs=project(train,1).filter(p=>actual.has(p.id)&&last.has(p.id)&&p.n>=6);
    const total=sum(pairs,p=>actual.get(p.id));
    return {target,count:pairs.length,available:actual.size,
      selected:ratio(sum(pairs,p=>Math.abs(p.future[0].q-actual.get(p.id))),total),
      naive:ratio(sum(pairs,p=>Math.abs(last.get(p.id)-actual.get(p.id))),total)};
  }
  function warnings(rows,plan,ref,factor,thresholds){
    return groups(rows,r=>r.articolo).map(([id,g])=>{
      const a=metrics(g,plan,ref,factor),flags=[];
      const gaps=g.filter(r=>r.ordini!==r.consumi).length;
      const oee=sum(g,r=>r.oee)/g.length;
      if(a.wape==null)flags.push('Base nulla');
      else if(a.wape>thresholds.wape)flags.push('WAPE');
      if(Math.abs(a.bias??0)>thresholds.bias)flags.push('Bias');
      if(oee<thresholds.oee)flags.push('OEE');
      if(g.some(r=>r.gp<0))flags.push('GP negativo');
      if(gaps>=3)flags.push('Ordini ≠ consumi');
      if(g.some(r=>snap(r,r.lead_time??r.lag)==null))flags.push('Storico assente');
      const owner=flags.includes('GP negativo')?'Controller':flags.includes('OEE')?'Produzione':'Demand planner';
      const action=owner==='Controller'?'Validare GP e unità':owner==='Produzione'?'Verificare fermi e velocità':
        flags.includes('Storico assente')?'Recuperare la versione storica':'Verificare piano, date e movimenti';
      return {id,flags,a,owner,action,gaps,oee};
    }).filter(x=>x.flags.length).sort((a,b)=>b.a.cost-a.a.cost);
  }
  return {holdout,compare,exposure,schedule,scenario,project,warnings,month,date,lags,snap,sum};
})();
if(typeof module!=='undefined')module.exports=Planning;
