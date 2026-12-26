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
      stops:[],tools:[],changes:[]};
  }
  function validate(raw){
    const result={};
    const keys={
      shifts:['line','days','start','end','crew'],stops:['type','name','date','start','end'],
      tools:['item','tool'],changes:['from','to','minutes']
    };
    for(const [kind,fields] of Object.entries(keys)){
      if(!Array.isArray(raw?.[kind])||raw[kind].length>500)throw Error(kind+' · max 500');
      const seen=new Set();
      result[kind]=raw[kind].map((record,i)=>{
        const fail=()=>{throw Error(kind+' · #'+(i+1))};
        const row={};
        for(const k of fields){
          const v=record?.[k];
          if(k==='minutes'){
            if(!Number.isInteger(v)||v<0||v>1440)fail();
            row[k]=v;
          }else{
            if(typeof v!=='string'||!v.trim()||v.length>125)fail();
            row[k]=v.trim();
          }
        }
        if(row.start&&minutes(row.end)<=minutes(row.start))fail();
        if(kind==='shifts'&&!/^[1-7]{1,7}$/.test(row.days)&&!validDate(row.days))fail();
        if(kind==='stops'&&(!validDate(row.date)||!['all','line','crew','tool'].includes(row.type)))fail();
        const key=kind==='tools'?row.item:kind==='changes'?JSON.stringify([row.from,row.to]):null;
        if(key!==null&&seen.has(key))fail();
        seen.add(key);
        return row;
      });
    }
    return result;
  }
  function calendar(month,rules){
    if(!validDate(month+'-01'))throw Error('YYYY-MM');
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
    const rules=validate(raw),month=rows[0].mese,slots=calendar(month,rules);
    const busy=new Map(),lookup=new Map(rows.map(r=>[r.articolo,r]));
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
    for(const name of names(rows)){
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
    const mix=(ops??Operations).batches(rows,{...cfg,overrides});
    const tasks=[],totals=new Map(mix.jobs.map(j=>[j.id,{...j,planned:j.qty,qty:0}]));
    // Dispatch mandatory work first across lines. An identifier denotes one
    // exclusive crew or tool. Reserve the entire run, including changeover.
    const routes=mix.allocations.filter(a=>a.lots).sort((a,b)=>Number(b.urgent)-Number(a.urgent)||
      lookup.get(b.id).gp-lookup.get(a.id).gp||a.id.localeCompare(b.id)||a.name.localeCompare(b.name));
    for(const route of routes){
      const {id,name,lot,alternative}=route,row=lookup.get(id),line=lines.get(name);
      const p=alternative?'alt_':'',rate=row[p+'velocita']*Math.min(1,row[p+'oee']*(cfg.efficiency??1));
      const tool=tools.get(id),equipment=tool?grid('tool',tool):null;
      let left=route.lots;
      for(const w of line.windows){
        if(left===0||line.used>=line.capacity)break;
        const crew=grid('crew',w.crew);
        const blocked=i=>closed[i]||line.machine[i]||crew[i]||equipment?.[i];
        let t=Math.max(line.last,w.start);
        while(t<w.end&&left>0&&line.used<line.capacity){
          while(t<w.end&&blocked(t))t++;
          const begin=t;
          while(t<w.end&&!blocked(t))t++;
          const same=line.previous?.articolo===id;
          const change=!line.previous||same?0:changes.get(JSON.stringify([line.previous.famiglia,row.famiglia]))??0;
          const setup=same?0:route.setup;
          const available=Math.min(t-begin,line.capacity-line.used);
          const units=Math.min(left,Math.floor(math.lotRatio((available-setup-change)*rate/lot,available*rate/lot)));
          if(units<=0)continue;
          const qty=units*lot,duration=Math.max(1,Math.ceil(math.lotRatio(setup+change+qty/rate)));
          if(duration>available)continue;
          const end=begin+duration;
          crew.fill(1,begin,end);equipment?.fill(1,begin,end);
          line.last=end;line.used+=duration;line.previous=row;
          left-=units;totals.get(id).qty+=qty;
          tasks.push({date:w.date,name,id,crew:w.crew,tool:tool||'',start:clock(begin%1440),
            end:clock(end%1440||1440),setup,change,minutes:duration,lots:units,qty,margin:qty*row.gp});
        }
      }
    }
    tasks.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.name.localeCompare(b.name));
    const jobs=[...totals.values()].map(j=>({...j,missing:math.shortfall(j.floor,j.qty),delayed:math.shortfall(j.planned,j.qty)}));
    const sum=key=>jobs.reduce((s,j)=>s+j[key],0);
    const usage=[...lines.values()].map(({name,open,capacity,used})=>({name,open,capacity,used}));
    return {month,tasks,jobs,usage,missing:sum('missing'),delayed:sum('delayed'),produced:sum('qty'),
      margin:tasks.reduce((s,t)=>s+t.margin,0),minutes:tasks.reduce((s,t)=>s+t.minutes,0)};
  }
  return {validate,defaults,calendar,plan,names};
})();
if(typeof module!=='undefined')module.exports=Shifts;
