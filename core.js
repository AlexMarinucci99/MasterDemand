'use strict';
// Each row is a single item in a target month. Plan versions never get summed together.
const fields=['mese','articolo','famiglia','macchina','baseline','finale','storico','lag','ordini','consumi','velocita','oee','gp','costo_eccesso','costo_urgenza'];
function csv(text){
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const first=text.split('\n',1)[0],sep=first.includes(';')?';':first.includes('\t')?'\t':',';
  const lines=[];let row=[],s='',quoted=false;
  for(let i=0;i<=text.length;i++){
    const c=text[i]??'\n';
    if(c==='"'){
      if(quoted&&text[i+1]==='"'){s+='"';i++}else quoted=!quoted;
    }else if(!quoted&&(c===sep||c==='\n')){
      row.push(s.trim());s='';
      if(c==='\n'){if(row.some(Boolean))lines.push(row);row=[]}
    }else s+=c;
  }
  if(quoted)throw Error('Virgolette CSV non chiuse');
  return lines;
}
// Correct binary round-off near whole lots without rounding a real shortage up.
function lotRatio(value,scale=value){
  const n=Math.round(value);
  return Math.abs(value-n)<=Math.min(1e-7,8*Number.EPSILON*Math.abs(scale))?n:value;
}
function shortfall(target,actual){
  const gap=target-actual;
  return gap>8*Number.EPSILON*Math.max(target,actual)?gap:0;
}
function validate(lines){
  if(lines.length<2||lines.length>50001)throw Error('Attese da 1 a 50.000 righe dati');
  const header=lines[0].map(x=>String(x).trim().toLowerCase()),seen=new Set();
  for(const field of fields)if(header.filter(x=>x===field).length!==1)throw Error('Colonna assente o ripetuta • '+field);
  const extras=header.filter(k=>/^(storico_([0-9]|[1-5][0-9]|60)|lotto|setup|materiale|lead_time|scorta|scorta_min|arrivi|costo_reale|alt_setup|alt_macchina|alt_velocita|alt_oee)$/.test(k));
  if(new Set(extras).size!==extras.length||header.some(k=>k?.startsWith('storico_')&&!extras.includes(k)))throw Error('Colonne opzionali duplicate o lag non valido');
  const pos=fields.map(k=>header.indexOf(k));
  return lines.slice(1).map((cells,i)=>{
    const fail=k=>{throw Error('Riga '+(i+2)+' • '+k)};
    if(cells.length>header.length||cells.length<Math.max(...pos)+1)fail('numero colonne');
    const r={};
    fields.forEach((k,j)=>{
      const cell=cells[pos[j]];
      if(typeof cell!=='string'&&!Number.isFinite(cell))fail(k);
      const s=String(cell).trim();
      if(!s||s.length>125)fail(k);
      if(j<4){r[k]=s;return}
      if(typeof cell!=='number'&&!/^-?\d+(?:[.,]\d+)?$/.test(s))fail(k);
      const n=Number(s.replace(',','.'));
      if(Math.abs(n)>1e12||(n<0&&k!=='gp'))fail(k);
      r[k]=n;
    });
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.mese))fail('mese YYYY-MM');
    if(r.velocita<=0||r.oee<=0||r.oee>1)fail('velocità > 0 e OEE in (0,1]');
    if(!Number.isInteger(r.lag)||r.lag>60)fail('lag intero 0–60');
    for(const k of extras){
      const cell=cells[header.indexOf(k)]??'';
      if(typeof cell!=='string'&&!Number.isFinite(cell))fail(k);
      const raw=String(cell).trim();
      if(!raw)continue;
      if(k==='alt_macchina'){if(raw.length>125||raw===r.macchina)fail(k);r[k]=raw;continue}
      const v=Number(raw.replace(',','.'));
      if((typeof cell!=='number'&&!/^\d+(?:[.,]\d+)?$/.test(raw))||v<0||v>1e12||
         (k==='lead_time'&&(!Number.isInteger(v)||v>60))||
         (k==='storico_'+r.lag&&r.storico!==v))fail(k);
      r[k]=v;
    }
    if([r.alt_macchina,r.alt_velocita,r.alt_oee,r.alt_setup].some(x=>x!=null)&&
      !(r.alt_macchina&&r.alt_velocita>0&&r.alt_oee>0&&r.alt_oee<=1))fail('alt_macchina / alt_velocita / alt_oee');
    const key=JSON.stringify([r.mese,r.articolo]);
    if(seen.has(key))fail('articolo già presente nel mese');
    seen.add(key);return r;
  });
}
function demo(){
  const rows=[fields];
  for(let m=1;m<=12;m++)for(let i=0;i<12;i++){
    const base=3200+730*i+Math.round(1150*Math.sin(m*1.1+i));
    const q=Math.round(base*(1+.19*Math.cos(m/2)+.18*Math.cos(m+i*3))*(m===8?.54:1));
    const plan=Math.round(base*(.98+.15*Math.sin(i+m/2))*(m===8?.67:1));
    rows.push(['2026-'+String(m).padStart(2,'0'),'MX-'+(101+i),'ABC'[i%3],i%2?'Linea 2':'Linea 1',base,plan,Math.round(base*(1+.27*Math.cos(m+i))),3,Math.round(q*(1+.18*Math.cos(m+i))),q,15+i,+(.65+i*.024).toFixed(3),i===3?-.15:+(.24+i*.07).toFixed(2),.24,.65]);
  }
  return validate(rows);
}
function metrics(rows,plan='finale',reference='consumi',factor=1){
  const a={volume:0,ref:0,abs:0,excess:0,short:0,hours:0,extraHours:0,delta:0,hold:0,rush:0};
  for(const r of rows){
    const q=r[plan]*factor,d=q-r[reference],rate=r.velocita*r.oee*60;
    a.volume+=q;a.ref+=r[reference];a.abs+=Math.abs(d);
    a.excess+=Math.max(d,0);a.short+=Math.max(-d,0);a.hours+=q/rate;
    a.extraHours+=Math.max(0,d)/rate;a.delta+=r.ordini-r.consumi;
    a.hold+=Math.max(0,d)*r.costo_eccesso;a.rush+=Math.max(0,-d)*r.costo_urgenza;
  }
  a.cost=a.hold+a.rush;
  a.wape=a.ref?a.abs/a.ref:null;
  a.bias=a.ref?(a.volume-a.ref)/a.ref:null;
  a.accuracy=a.ref?1-a.wape:null;
  return a;
}
function groups(rows,key){
  const out=new Map();
  for(const r of rows){const k=key(r);if(!out.has(k))out.set(k,[]);out.get(k).push(r)}
  return [...out].sort(([a],[b])=>a.localeCompare(b));
}
// Continuous, single-resource fractional knapsack, per machine and month.
function allocate(rows,plan,factor,hours){
  return groups(rows,r=>r.mese+' · '+r.macchina).map(([name,items])=>{
    let free=hours*60,margin=0,skip=0,produced=0;
    const rate=r=>r.velocita*r.oee;
    const ranking=[...items].sort((a,b)=>b.gp*rate(b)-a.gp*rate(a));
    const detail=ranking.map(r=>{
      const requested=r[plan]*factor,qty=r.gp>0?Math.min(requested,free*rate(r)):0;
      free=Math.max(0,free-qty/rate(r));margin+=qty*r.gp;skip+=requested-qty;produced+=qty;
      return {id:r.articolo,requested,qty,minutes:qty/rate(r),gpMin:r.gp*rate(r),margin:qty*r.gp};
    });
    return {name,used:hours-free/60,margin,skip,produced,detail};
  });
}
function forecast(rows){
  return groups(rows,r=>r.articolo).map(([id,a])=>{
    a.sort((x,y)=>x.mese.localeCompare(y.mese));const last=a.at(-1),month=s=>Number(s.slice(0,4))*12+Number(s.slice(5))-1;
    const t=month(last.mese)+1,when=Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0');
    const values=new Map(a.map(r=>[month(r.mese),r.consumi]));
    const predict=(at,n)=>{
      let sum=0;
      for(let j=1;j<=n;j++){if(!values.has(at-j))return null;sum+=values.get(at-j)}
      return sum/n;
    };
    let err1=0,err3=0,count=0,actual=0;
    for(const [m,q] of values){
      if(predict(m,3)===null)continue;
      err1+=Math.abs(q-predict(m,1));err3+=Math.abs(q-predict(m,3));count++;actual+=q;
    }
    const n=count>=3&&err3<err1&&predict(t,3)!==null?3:1;
    return {id,when,n,count,value:predict(t,n),w1:actual?err1/actual:null,w3:actual?err3/actual:null};
  });
}
if(typeof module!=='undefined')module.exports={shortfall,lotRatio,fields,csv,validate,demo,metrics,groups,allocate,forecast};
