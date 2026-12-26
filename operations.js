'use strict';
const Operations=(()=>{
  const {validate,groups,metrics,lotRatio,shortfall}=typeof module==='undefined'?globalThis:require('./core');
  function records(json){
    const rows=json?.d?.results??json?.value??json;
    const partial=[json,json?.d].some(x=>x&&['@odata.nextLink','odata.nextLink','__next'].some(k=>Object.hasOwn(x,k)));
    if(!Array.isArray(rows)||!rows.length||rows.length>50000||partial)throw Error('Serve un export completo di 1–50.000 righe');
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
        if(balance!=null&&Math.abs(balance-safety)<=8*Number.EPSILON*Math.max(Math.abs(opening),receipts,demand,safety))balance=safety;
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
    const missing=jobs.reduce((s,x)=>s+shortfall(x.floor,x.qty),0);
    const margin=allocations.reduce((s,x)=>s+x.margin,0);
    return {jobs,allocations,missing,margin,machines};
  }
  // Integer plan. A job can use both lines, with one setup per active route.
  // Search small instances exhaustively. On larger ones compare deterministic
  // feasible dispatch rules, with the continuous allocation as one starting point.
  function batches(rows,settings={},relaxed=optimize(rows,settings)){
    const {efficiency=1}=settings;
    const jobs=relaxed.jobs.map((j,i)=>{
      const r=rows[i],lot=r.lotto||1;
      if(!Number.isSafeInteger(Math.floor(j.cap/lot)))throw Error('Lotto troppo piccolo per la scala dei dati');
      return {...j,lot,qty:0};
    });
    const routes=[];
    rows.forEach((r,i)=>{
      for(const p of r.alt_macchina?['','alt_']:['']){
        const name=r[p+'macchina'],rate=r[p+'velocita']*Math.min(1,r[p+'oee']*efficiency);
        const setup=(p?r.alt_setup:null)??r.setup??0;
        routes.push({index:routes.length,i,name,rate,setup,alternative:!!p,flexible:!!r.alt_macchina});
      }
    });
    const free=new Map(relaxed.machines),lots=routes.map(()=>0);
    const units=(quantity,lot)=>Math.floor(lotRatio(quantity/lot));
    const duration=(v,n)=>n? v.setup+n*jobs[v.i].lot/v.rate:0;
    const remaining=j=>Math.max(0,Math.ceil(lotRatio(j.floor/j.lot))-Math.round(j.qty/j.lot));
    function room(v){
      const job=jobs[v.i],minutes=free.get(v.name)-(lots[v.index]?0:v.setup);
      const byTime=Math.floor(lotRatio(minutes*v.rate/job.lot,relaxed.machines.get(v.name)*v.rate/job.lot));
      const byMaterial=units(job.cap,job.lot)-Math.round(job.qty/job.lot);
      return Math.max(0,Math.min(byMaterial,byTime));
    }
    function add(v,n){
      const old=lots[v.index],next=old+n;
      free.set(v.name,free.get(v.name)+duration(v,old)-duration(v,next));
      lots[v.index]=next;jobs[v.i].qty+=n*jobs[v.i].lot;
    }
    let best=null,optimal=false;
    const compare=(a,b)=>Math.abs(a-b)<=8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))?0:a-b;
    function score(){
      let missing=0,margin=0,minutes=0;
      for(const j of jobs){missing+=shortfall(j.floor,j.qty);margin+=j.qty*j.gp}
      for(const v of routes)minutes+=duration(v,lots[v.index]);
      if(!best||(compare(missing,best.missing)||compare(best.margin,margin)||minutes-best.minutes)<0){
        best={missing,margin,minutes,lots:lots.slice()};
      }
    }
    const value=v=>v.rate*jobs[v.i].gp;
    const priority=[
      (a,b)=>a.flexible-b.flexible||b.rate-a.rate,
      (a,b)=>b.rate-a.rate,
      (a,b)=>value(b)-value(a),
      (a,b)=>a.setup-b.setup||b.rate-a.rate,
      (a,b)=>a.alternative-b.alternative,
      (a,b)=>b.alternative-a.alternative
    ];
    for(let i=0;i<=priority.length;i++){
      const ordered=[...routes].sort(priority[i]||priority[0]);
      // Start from LP quantities when feasible, rounding down to complete lots.
      if(i===priority.length)for(const v of ordered){
        const j=jobs[v.i],q=relaxed.allocations[v.index].qty;
        const max=j.gp<0?remaining(j):Infinity;
        add(v,Math.min(max,room(v),units(q,j.lot)));
      }
      for(const v of ordered){
        const j=jobs[v.i],n=remaining(j);
        add(v,Math.min(room(v),n));
      }
      for(const v of ordered.sort((a,b)=>value(b)-value(a)))if(jobs[v.i].gp>0)add(v,room(v));
      score();
      free.clear();for(const [k,t] of relaxed.machines)free.set(k,t);
      jobs.forEach(j=>j.qty=0);lots.fill(0);
    }
    // A conservative bound keeps the UI responsive even for very fine lots.
    const product=routes.reduce((n,v)=>n*(room(v)+1),1);
    if(routes.length<=20&&product<=60000){
      function visit(index){
        if(index===routes.length){score();return}
        const v=routes[index],max=room(v),t=free.get(v.name),q=jobs[v.i].qty;
        for(let n=max;n>=0;n--){
          lots[index]=n;
          free.set(v.name,t-duration(v,n));jobs[v.i].qty=q+n*jobs[v.i].lot;
          visit(index+1);
        }
      }
      visit(0);optimal=true;
    }
    const allocations=routes.map(v=>{
      const j=jobs[v.i],n=best.lots[v.index],qty=n*j.lot;
      j.qty+=qty;
      return {id:j.id,name:v.name,qty,lots:n,lot:j.lot,setup:n?v.setup:0,minutes:duration(v,n),
        margin:qty*j.gp,alternative:v.alternative,urgent:j.floor>0};
    }).sort((a,b)=>a.name.localeCompare(b.name)||b.urgent-a.urgent||a.id.localeCompare(b.id));
    const used=new Map();
    for(const a of allocations){
      a.start=used.get(a.name)||0;a.end=a.start+a.minutes;
      used.set(a.name,a.end);
      if(!Number.isFinite(a.end)||a.end>relaxed.machines.get(a.name)+1e-7)throw Error('Verifica ore e dimensione lotti');
    }
    if(jobs.some(j=>j.qty>j.cap+1e-7))throw Error('Verifica materiale e dimensione lotti');
    return {jobs,allocations,missing:best.missing,margin:best.margin,machines:relaxed.machines,optimal};
  }
  return {stock,reconcile,records,optimize,batches};
})();
if(typeof module!=='undefined')module.exports=Operations;
