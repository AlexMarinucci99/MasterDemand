'use strict';
// Local factory clock in whole minutes. No time zone conversion or DST arithmetic.
const Shifts=(()=>{
  const ops=typeof module==='undefined'?null:require('./operations');
  const math=typeof module==='undefined'?globalThis:require('./core');
  const pad=x=>String(x).padStart(2,'0');
  const clock=m=>pad(Math.floor(m/60))+':'+pad(m%60);
  const names=rows=>[...new Set(rows.flatMap(r=>[r.macchina,r.alt_macchina].filter(Boolean)))].sort();
  const validDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  function minutes(s){
    if(typeof s!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(s))throw Error('HH:MM');
    return +s.slice(0,2)*60+Number(s.slice(3));
  }
  function defaults(rows){
    return {shifts:names(rows).map((line,i)=>({line,days:'12345',start:'08:00',end:'16:00',crew:'OP-'+pad(i+1)})),
      stops:[],tools:[],changes:[],windows:[],skills:[],staff:[],stages:[]};
  }
  function validate(raw){
    const result={};
    const keys={
      shifts:['line','days','start','end','crew'],stops:['type','name','date','start','end'],
      stages:['item','step','label','line','run','setup','wait'],
      staff:['crew','maxWork','rest'],windows:['item','release','due'],skills:['item','crew'],
      tools:['item','tool'],changes:['from','to','minutes']
    };
    for(const [kind,fields] of Object.entries(keys)){
      // Old calendars have no downstream steps or staffing restrictions.
      if((kind==='stages'||kind==='windows'||kind==='skills'||kind==='staff')&&!Object.hasOwn(raw,kind)){result[kind]=[];continue}
      if(!Array.isArray(raw?.[kind])||raw[kind].length>500)throw Error(kind+' · max 500');
      const seen=new Set();
      result[kind]=raw[kind].map((record,i)=>{
        const fail=()=>{throw Error(kind+' · #'+(i+1))};
        const row={};
        for(const k of fields){
          const v=record?.[k];
          if(['minutes','maxWork','rest','step','setup','wait','run'].includes(k)){
            const min=k==='step'?2:k==='run'?1:0,max=k==='step'?9:k==='wait'?44640:1440;
            if(!Number.isInteger(v)||v<min||v>max)fail();
            row[k]=v;
          }else{
            if(typeof v!=='string'||!v.trim()||v.length>125)fail();
            row[k]=v.trim();
          }
        }
        if(row.start&&minutes(row.end)<=minutes(row.start))fail();
        if(kind==='shifts'&&!/^[1-7]{1,7}$/.test(row.days)&&!validDate(row.days))fail();
        if(kind==='stops'&&(!validDate(row.date)||!['all','line','crew','tool'].includes(row.type)))fail();
        if(kind==='windows'&&(!validDate(row.release)||!validDate(row.due)||row.release>row.due))fail();
        const key=kind==='stages'?JSON.stringify([row.item,row.step]):kind==='staff'?row.crew:kind==='tools'||kind==='windows'?row.item:
          kind==='skills'?JSON.stringify([row.item,row.crew]):
          kind==='changes'?JSON.stringify([row.from,row.to]):null;
        if(key!==null&&seen.has(key))fail();
        seen.add(key);
        return row;
      });
    }
    for(const {item,step} of result.stages){
      if(step>2&&!result.stages.some(r=>r.item===item&&r.step===step-1))throw Error('stages · '+item+' · '+(step-1));
    }
    return result;
  }
  function calendar(month,rules){
    if(!validDate(month+'-01'))throw Error('YYYY-MM');
    const inMonth=date=>date.slice(0,7)===month;
    if((rules.windows||[]).some(r=>!inMonth(r.release)||!inMonth(r.due))||
       rules.stops.some(r=>!inMonth(r.date))||rules.shifts.some(r=>r.days.length===10&&!inMonth(r.days)))throw Error(month);
    const slots=new Map();
    for(let d=1;d<=31;d++){
      const date=month+'-'+pad(d);
      if(!validDate(date))break;
      const weekday=String(new Date(date).getUTCDay()||7);
      for(const row of rules.shifts){
        if(row.days.length===10?row.days!==date:!row.days.includes(weekday))continue;
        if(!slots.has(row.line))slots.set(row.line,[]);
        slots.get(row.line).push({date,crew:row.crew,start:(d-1)*1440+minutes(row.start),end:(d-1)*1440+minutes(row.end)});
      }
    }
    for(const [line,list] of slots){
      list.sort((a,b)=>a.start-b.start);
      for(let i=1;i<list.length;i++)if(list[i].start<list[i-1].end)throw Error('Overlap · '+line+' · '+list[i].date);
    }
    return slots;
  }
  function plan(rows,cfg,raw){
    if(!rows.length||rows.length>100||new Set(rows.map(r=>r.mese)).size!==1)throw Error('1–100 · YYYY-MM');
    const rules=validate(raw),slots=calendar(rows[0].mese,rules);
    const context={rules,slots};
    const baseline=dispatch(rows,cfg,context);
    let best=baseline,tried=1;
    const original=context.order;
    // Search on the same initial mix. Compare feasible results, with the
    // normal schedule as incumbent. Never trade service for margin.
    const delta=(a,b)=>Math.abs(a-b)<=8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))?0:a-b;
    const score=(a,b)=>delta(a.missing,b.missing)||delta(b.margin,a.margin)||delta(a.delayed,b.delayed)||a.minutes-b.minutes;
    if(cfg.search&&baseline.delayed){
      const ids=original.filter(j=>j.plannedLots>0).map(j=>j.id);
      const seen=new Set([JSON.stringify([ids,false])]);
      const tryOrder=(order,split=false)=>{
        const key=JSON.stringify([order,split]);
        if(seen.has(key)||!best.delayed)return;
        seen.add(key);
        const next=dispatch(rows,cfg,context,new Map(order.map((id,i)=>[id,i])),split);
        tried++;
        if(score(next,best)<0)best=next;
      };
      const size=[...slots.values()].reduce((sum,list)=>sum+list.length,0);
      if(ids.length<=4&&size<=200){
        function enumerate(prefix,remaining){
          if(!remaining.length){tryOrder(prefix);return}
          for(const id of remaining)enumerate([...prefix,id],remaining.filter(k=>k!==id));
        }
        enumerate([],ids);
      }else{
        const shortage=new Map(baseline.jobs.map(j=>[j.id,j.missing]));
        tryOrder(ids.slice().sort((a,b)=>shortage.get(b)-shortage.get(a)));
        tryOrder(ids.slice().reverse());
        tryOrder(ids.slice().sort((a,b)=>lookupFamily(a).localeCompare(lookupFamily(b))));
        function lookupFamily(id){return String(rows.find(x=>x.articolo===id).famiglia)}
      }
      // A small flow may benefit from overlapping separate transfer lots
      // on successive machines. Keep work bounded for interactive use.
      if(rules.stages.length&&size<=200&&original.reduce((n,j)=>n+j.plannedLots,0)<=60){
        tryOrder(ids,true);
        tryOrder(ids.slice().reverse(),true);
      }
    }
    return {...best,search:{tried,improved:best!==baseline,missing:baseline.missing,margin:baseline.margin},
      meetsBound:context.mix.optimal&&best.delayed===0};
  }
  function dispatch(rows,cfg,context,ranks,split=false){
    const {rules,slots}=context,month=rows[0].mese;
    const busy=new Map(),lookup=new Map(rows.map(r=>[r.articolo,r]));
    const limits=new Map(rules.windows.map(w=>[w.item,w]));
    const certified=new Map();
    for(const {item,crew} of rules.skills){
      if(!certified.has(item))certified.set(item,new Set());
      certified.get(item).add(crew);
    }
    const staff=new Map(rules.staff.map(x=>[x.crew,x])),roster=new Map();
    function workDay(crew,index){
      if(!roster.has(crew))roster.set(crew,new Map());
      const days=roster.get(crew);
      if(!days.has(index))days.set(index,{used:0,first:Infinity,last:-Infinity});
      return days.get(index);
    }
    const tools=new Map(rules.tools.map(x=>[x.item,x.tool]));
    const changes=new Map(rules.changes.map(x=>[JSON.stringify([x.from,x.to]),x.minutes]));
    function grid(type,name){
      const key=type+'/'+name;
      if(!busy.has(key))busy.set(key,new Uint8Array(31*1440));
      return busy.get(key);
    }
    const closed=grid('all','');
    for(const s of rules.stops)if(s.date.slice(0,7)===month){
      const offset=(Number(s.date.slice(8))-1)*1440;
      grid(s.type,s.type==='all'?'':s.name).fill(1,offset+minutes(s.start),offset+minutes(s.end));
    }
    const overrides={...cfg.overrides},lines=new Map();
    const flows=new Map(),resources=new Set(names(rows));
    for(const stage of rules.stages.filter(s=>lookup.has(s.item)).sort((a,b)=>a.step-b.step)){
      resources.add(stage.line);
      if(!flows.has(stage.item))flows.set(stage.item,[]);
      flows.get(stage.item).push(stage);
    }
    for(const name of resources){
      const key=month+' · '+name,limit=Math.floor(math.lotRatio((overrides[key]??cfg.hours??40)*60));
      const machine=grid('line',name),windows=slots.get(name)||[];
      let open=0;
      for(const w of windows){
        const crew=grid('crew',w.crew);
        for(let i=w.start;i<w.end;i++)if(!(machine[i]||closed[i]||crew[i]))open++;
      }
      const capacity=Math.min(limit,open);
      overrides[key]=capacity/60;
      lines.set(name,{name,windows,machine,capacity,open,used:0,last:0,previous:null});
    }
    const mix=context.mix??=(ops??Operations).batches(rows,{...cfg,overrides});
    const tasks=[],totals=new Map(mix.jobs.map(j=>[j.id,{...j,planned:j.qty,qty:0,
      plannedLots:Math.round(j.qty/j.lot),done:0,recovered:0,due:limits.get(j.id)?.due??'',signals:new Set()}]));
    const byItem=new Map();
    for(const route of mix.allocations){
      const row=lookup.get(route.id),p=route.alternative?'alt_':'';
      const rate=row[p+'velocita']*Math.min(1,row[p+'oee']*(cfg.efficiency??1));
      // Inactive routes in the mix have zero charged setup. A first actual
      // run must pay the configured setup even on a previously idle line.
      const setup=row[p+'setup']??row.setup??0;
      if(!byItem.has(route.id))byItem.set(route.id,[]);
      byItem.get(route.id).push({...route,rate,setup});
    }
    // Retain the previous route tie-break, even when the alternative
    // precedes the primary line alphabetically and resources are shared.
    for(const routes of byItem.values())routes.sort((a,b)=>a.name.localeCompare(b.name));
    const jobsInOrder=[...totals.values()].sort((a,b)=>
      Number(b.floor>0)-Number(a.floor>0)||(a.due||'9999-12-31').localeCompare(b.due||'9999-12-31')||
      b.gp-a.gp||a.id.localeCompare(b.id));
    if(ranks)jobsInOrder.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity));
    else context.order=jobsInOrder;
    // A transfer batch moves to the next step only after every lot in it
    // has finished the previous one. Book late operations on the same ledger.
    function reserve(job,route,count,recovery,earliest,step,label,finished,batch,undo){
      const {id,name,lot,rate}=route,row=lookup.get(id),line=lines.get(name);
      const tool=tools.get(id),equipment=tool?grid('tool',tool):null;
      const window=limits.get(id),qualified=certified.get(id),signals=job.signals;
      let left=count;
      if(!line.open)signals.add('closed');
      for(const w of line.windows){
        if(left===0||line.used>=line.capacity)break;
        if(w.end<=earliest)continue;
        if(window&&(w.date<window.release||w.date>window.due)){signals.add('dates');continue}
        if(qualified&&!qualified.has(w.crew)){signals.add('skill');continue}
        const day=Math.floor(w.start/1440),rule=staff.get(w.crew);
        const ledger=workDay(w.crew,day);
        // Routes are not necessarily booked in time order. Protect both
        // neighbouring calendar days when inserting a run on another line.
        const first=rule?Math.max(w.start,workDay(w.crew,day-1).last+rule.rest):w.start;
        const last=rule?Math.min(w.end,workDay(w.crew,day+1).first-rule.rest):w.end;
        if(first>w.start||last<w.end)signals.add('rest');
        const crew=grid('crew',w.crew);
        const blocked=i=>{
          if(closed[i]||line.machine[i]){signals.add('stop');return true}
          if(crew[i]){signals.add('crew');return true}
          if(equipment?.[i]){signals.add('tool');return true}
          return false;
        };
        let t=Math.max(line.last,first,earliest);
        while(t<last&&left>0&&line.used<line.capacity){
          const allowance=rule?rule.maxWork-ledger.used:Infinity;
          if(allowance<=0){signals.add('work');break}
          while(t<last&&blocked(t))t++;
          const begin=t;
          while(t<last&&!blocked(t))t++;
          if(begin===t)break;
          const same=line.previous?.articolo===id&&line.previous.step===step;
          const change=!line.previous||line.previous.articolo===id?0:changes.get(JSON.stringify([line.previous.famiglia,row.famiglia]))??0;
          const setup=same?0:route.setup;
          if(allowance<t-begin)signals.add('work');
          const available=Math.min(t-begin,line.capacity-line.used,allowance);
          const units=Math.min(left,Math.floor(math.lotRatio((available-setup-change)*rate/lot,available*rate/lot)));
          if(units<=0){signals.add('length');continue}
          const qty=units*lot,duration=Math.max(1,Math.ceil(math.lotRatio(setup+change+qty/rate)));
          if(duration>available){signals.add('length');continue}
          const end=begin+duration;
          if(undo){
            const {last,used,previous}=line,prior={...ledger};
            undo.push(()=>{
              crew.fill(0,begin,end);equipment?.fill(0,begin,end);
              Object.assign(ledger,prior);Object.assign(line,{last,used,previous});
              tasks.pop();
            });
          }
          crew.fill(1,begin,end);equipment?.fill(1,begin,end);
          ledger.used+=duration;ledger.first=Math.min(ledger.first,begin);ledger.last=Math.max(ledger.last,end);
          line.last=end;line.used+=duration;line.previous={articolo:id,famiglia:row.famiglia,step};
          left-=units;
          tasks.push({date:w.date,name,id,crew:w.crew,tool:tool||'',start:clock(begin%1440),
            end:clock(end%1440||1440),setup,change,minutes:duration,lots:units,qty,margin:finished?qty*row.gp:0,recovery,step,label,finished,batch});
        }
      }
      if(left&&line.used>=line.capacity)signals.add('capacity');
      return count-left;
    }
    let batchNumber=0;
    function place(job,route,count,recovery){
      const target=Math.min(count,job.plannedLots-job.done);
      if(!target)return;
      if(split&&flows.has(job.id)&&target>1){
        for(let i=0;i<target;i++){
          const prior=job.done;
          place(job,route,1,recovery);
          if(job.done===prior)break;
        }
        return;
      }
      const stages=flows.get(job.id),batch=++batchNumber;
      const complete=n=>{job.done+=n;job.qty=job.done*job.lot};
      if(!stages){
        complete(reserve(job,route,target,recovery,0,1,'',true,batch,null));
        return;
      }
      const chain=[route,...stages.map(s=>({id:job.id,name:s.line,lot:job.lot,rate:job.lot/s.run,setup:s.setup}))];
      // Failed experiments roll back only the ranges they reserved. Keep
      // earlier orders, stops, tool occupancy, changeovers and rest intact.
      function attempt(n,commit){
        const undo=[];
        let earliest=0,ok=true;
        for(let i=0;i<chain.length;i++){
          const op=chain[i],stage=stages[i-1];
          const booked=reserve(job,op,n,recovery,earliest+(stage?.wait??0),
            i+1,stage?.label??'',i===chain.length-1,batch,undo);
          if(booked!==n){
            if(stage){
              job.signals.add('stage');
              job.blockedStep=Math.max(job.blockedStep||0,stage.step);
            }
            ok=false;break;
          }
          earliest=lines.get(op.name).last;
        }
        if(ok&&commit)complete(n);
        else for(let i=undo.length-1;i>=0;i--)undo[i]();
        return ok;
      }
      // Never try more lots than even the fastest downstream schedule
      // could fit. Search smaller complete batches when the full one fails.
      let upper=target;
      for(const s of stages){
        const line=lines.get(s.line),bound=Math.floor((line.capacity-line.used)/s.run);
        if(bound<target){
          job.signals.add('stage');job.signals.add(line.open?'capacity':'closed');
          job.blockedStep=Math.max(job.blockedStep||0,s.step);
        }
        upper=Math.min(upper,bound);
      }
      if(!upper||attempt(upper,true))return;
      let low=0,high=upper;
      while(high-low>1){
        const n=Math.floor((low+high)/2);
        if(attempt(n,false))low=n;
        else high=n;
      }
      if(low)attempt(low,true);
    }
    for(const j of jobsInOrder){
      const routes=byItem.get(j.id);
      for(const route of routes)place(j,route,route.lots,false);
      j.initial=j.qty;
      j.initialLots=j.done;
    }
    // Preserve all first-pass reservations. Use only remaining whole lots.
    // Retry unmet order floors before residual volume, with no displacement.
    if(cfg.recover!==false){
      for(const mandatory of [true,false])for(const j of jobsInOrder){
        if(j.done===j.plannedLots)continue;
        const target=mandatory?Math.min(j.plannedLots,Math.ceil(math.lotRatio(j.floor/j.lot))):j.plannedLots;
        if(j.done>=target)continue;
        const routes=byItem.get(j.id).slice().sort((a,b)=>a.lots-b.lots||b.rate-a.rate);
        for(const route of routes){
          if(j.done>=target)break;
          place(j,route,target-j.done,true);
        }
      }
    }
    tasks.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.name.localeCompare(b.name));
    const jobs=[...totals.values()].map(j=>{
      const missing=math.shortfall(j.floor,j.qty),delayed=(j.plannedLots-j.done)*j.lot;
      const recovered=(j.done-j.initialLots)*j.lot;
      const flags=new Set();
      if(math.shortfall(j.floor,j.cap))flags.add('material');
      if(math.shortfall(Math.min(j.floor,j.cap),j.planned)){
        const available=byItem.get(j.id).map(route=>lines.get(route.name));
        if(available.every(l=>!l.open))flags.add('closed');
        else if(available.every(l=>!l.capacity))flags.add('capacity');
        else flags.add('mix');
      }
      if(delayed)for(const signal of j.signals)flags.add(signal);
      const blocked=delayed?flows.get(j.id)?.find(s=>s.step===j.blockedStep):null;
      return {...j,missing,delayed,recovered,blocked:blocked?blocked.step+' · '+blocked.label+' · '+blocked.line:'',signals:[...flags]};
    });
    const sum=key=>jobs.reduce((s,j)=>s+j[key],0);
    const usage=[...lines.values()].map(({name,open,capacity,used})=>({name,open,capacity,used}));
    const workload=[];
    for(const [crew,days] of roster)for(const [d,record] of days){
      if(!record.used)continue;
      const previous=days.get(d-1);
      workload.push({crew,date:month+'-'+pad(d+1),minutes:record.used,maxWork:staff.get(crew)?.maxWork??null,
        rest:previous?.used?record.first-previous.last:null,required:staff.get(crew)?.rest??null});
    }
    workload.sort((a,b)=>a.date.localeCompare(b.date)||a.crew.localeCompare(b.crew));
    const before={missing:jobs.reduce((s,j)=>s+math.shortfall(j.floor,j.initial),0),produced:sum('initial'),
      margin:jobs.reduce((s,j)=>s+j.initial*j.gp,0),minutes:tasks.reduce((s,t)=>s+(t.recovery?0:t.minutes),0)};
    return {month,tasks,jobs,usage,workload,before,recovered:sum('recovered'),missing:sum('missing'),delayed:sum('delayed'),produced:sum('qty'),
      margin:tasks.reduce((s,t)=>s+t.margin,0),minutes:tasks.reduce((s,t)=>s+t.minutes,0)};
  }
  return {validate,defaults,calendar,plan,names};
})();
if(typeof module!=='undefined')module.exports=Shifts;
