'use strict';
const Operations=(()=>{
  const {validate,groups,metrics}=typeof module==='undefined'?globalThis:require('./core');
  function records(json){
    const rows=json?.d?.results??json?.value??json;
    if(!Array.isArray(rows)||!rows.length||rows.length>50000||json?.['@odata.nextLink']||json?.d?.__next||json?.['odata.nextLink'])throw Error('Serve un export completo di 1–50.000 righe');
    const keys=new Set();
    for(const row of rows){
      if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Formato record non valido');
      for(const k of Object.keys(row))keys.add(k);
      if(keys.size>256)throw Error('Massimo 256 colonne');
    }
    const header=[...keys];
    return validate([header,...rows.map(row=>header.map(k=>Object.hasOwn(row,k)?row[k]:''))]);
  }
  const month=s=>Number(s.slice(0,4))*12+Number(s.slice(5))-1;
  const date=t=>String(Math.floor(t/12)).padStart(4,'0')+'-'+String(t%12+1).padStart(2,'0');
  // No phantom receipts. Suggested orders are not added to the balance.
  function stock(rows,{plan='finale',factor=1}={}){
    const out=[];
    for(const [id,list] of groups(rows,r=>r.articolo)){
      let balance=null,last=null;
      for(const r of list.sort((a,b)=>a.mese.localeCompare(b.mese))){
        const t=month(r.mese);
        const opening=r.scorta??(last===t-1?balance:null);
        const demand=r[plan]*factor,receipts=r.arrivi??0,safety=r.scorta_min??0;
        balance=opening==null?null:opening+receipts-demand;
        const need=balance==null?null:Math.max(0,safety-balance);
        out.push({id,when:r.mese,opening,receipts,demand,balance,safety,need,order:need>0?date(t-(r.lead_time??r.lag)):null});
        last=t;
      }
    }
    return out.sort((a,b)=>a.when.localeCompare(b.when)||a.id.localeCompare(b.id));
  }
  function reconcile(rows,settings){
    const known=rows.filter(r=>r.costo_reale!=null);
    const estimated=metrics(known,settings.plan,settings.reference,settings.factor).cost;
    const actual=known.reduce((n,r)=>n+r.costo_reale,0);
    return {count:known.length,estimated,actual,gap:estimated-actual};
  }
  // Primal simplex with a slack basis and Bland's rule. Two reduced-cost
  // rows avoid combining service units and currency with an arbitrary weight.
  function solve(A,b,primary,secondary){
    const n=primary.length,m=b.length,end=n+m,eps=1e-9;
    const tab=[...A,primary,secondary].map((row,i)=>{
      const line=new Float64Array(end+1);
      row.forEach((v,j)=>line[j]=i<m?v:-v);
      if(i<m){line[n+i]=1;line[end]=b[i]}
      return line;
    });
    const base=b.map((_,i)=>n+i);
    for(let iter=0;iter<5000;iter++){
      let j=0;
      while(j<end&&!(tab[m][j]<-eps||(Math.abs(tab[m][j])<=eps&&tab[m+1][j]<-eps)))j++;
      if(j===end){
        const x=Array(n).fill(0);
        base.forEach((k,i)=>{if(k<n)x[k]=Math.max(0,tab[i][end])});
        if(x.some(v=>!Number.isFinite(v))||A.some((row,i)=>row.reduce((s,v,k)=>s+v*x[k],0)>b[i]+1e-6*Math.max(1,b[i])))throw Error('Scala numerica non supportata');
        return x;
      }
      let pivot=-1,min=Infinity;
      for(let i=0;i<m;i++)if(tab[i][j]>eps){
        const ratio=tab[i][end]/tab[i][j];
        if(ratio<min-eps||(Math.abs(ratio-min)<=eps&&base[i]<base[pivot])){pivot=i;min=ratio}
      }
      if(pivot<0)throw Error('Scala numerica non supportata');
      const p=tab[pivot],coef=p[j];base[pivot]=j;
      for(let k=0;k<=end;k++)p[k]/=coef;
      tab.forEach((row,i)=>{
        if(i===pivot||!row[j])return;
        const mult=row[j];
        for(let k=0;k<=end;k++)row[k]-=mult*p[k];
      });
    }
    throw Error('Limite di iterazioni raggiunto');
  }
  function optimize(rows,{plan='finale',factor=1,service=.8,hours=40,efficiency=1,overrides={}}={}){
    if(!rows.length||rows.length>100||new Set(rows.map(r=>r.mese)).size!==1)throw Error('Seleziona un mese e fino a 100 articoli');
    const jobs=rows.map(r=>{
      const floor=service*r.ordini,cap=Math.min(Math.max(floor,r[plan]*factor),r.materiale??Infinity);
      return {id:r.articolo,floor,cap,qty:0,gp:r.gp};
    });
    const vars=[],machines=new Map();
    rows.forEach((r,i)=>{
      for(const prefix of r.alt_macchina?['','alt_']:['']){
        const name=r[prefix+'macchina'],rate=r[prefix+'velocita']*Math.min(1,r[prefix+'oee']*efficiency);
        const time=60*(overrides[r.mese+' · '+name]??hours);
        if(!Number.isFinite(time)||time<0||time>44640||rate<1e-6||rate>1e7)throw Error('Verifica ore e velocità');
        machines.set(name,time);
        for(const required of [1,0])vars.push({i,name,rate,required});
      }
    });
    const A=[],b=[],add=(fn,v)=>{A.push(vars.map(fn));b.push(v)};
    for(const [name,time] of machines)add(v=>v.name===name?1/v.rate:0,time);
    jobs.forEach((job,i)=>{
      add(v=>Number(v.i===i),job.cap);
      add(v=>v.i===i?v.required:0,job.floor);
    });
    const solution=solve(A,b,vars.map(v=>v.required),vars.map(v=>jobs[v.i].gp));
    const allocations=[];
    for(let j=0;j<vars.length;j+=2){
      const {i,name,rate}=vars[j],job=jobs[i],qty=solution[j]+solution[j+1];
      job.qty+=qty;
      allocations.push({id:job.id,name,qty,minutes:qty/rate,margin:qty*job.gp});
    }
    const missing=jobs.reduce((s,x)=>s+Math.max(0,x.floor-x.qty),0);
    const margin=allocations.reduce((s,x)=>s+x.margin,0);
    return {jobs,allocations,missing,margin,machines};
  }
  return {stock,reconcile,records,optimize};
})();
if(typeof module!=='undefined')module.exports=Operations;
