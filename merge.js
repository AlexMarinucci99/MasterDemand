'use strict';
let syncBase=null;
function forgetSync(){syncBase=null;revisions.clear()}
// Three-way merge of decrypted snapshots. Arrays of rules are atomic per
// month so a combination cannot silently change crew or transition semantics.
function mergePlans(base,local,remote,choices={}){
  const format='MasterDemand/session-1';
  if(![base,local,remote].every(x=>x?.format===format))throw Error('MasterDemand/session-1');
  const conflicts=[];
  function same(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  }
  function join(label,old,a,b){
    if(same(a,b)||same(b,old))return a;
    if(same(a,old))return b;
    if(choices[label]==='remote')return b;
    if(choices[label]!=='local')conflicts.push({label,local:a,remote:b});
    return a;
  }
  const sources=[base,local,remote];
  function mapFields(label,records){
    const keys=new Set(records.flatMap(r=>Object.keys(r||{})));
    return Object.fromEntries([...keys].map(k=>[k,join(label+' / '+k,...records.map(r=>Object.hasOwn(r||{},k)?r[k]:undefined))]).filter(([,v])=>v!==undefined));
  }
  function byId(key,id){
    const maps=sources.map(s=>{
      const list=s[key],map=new Map(list.map(row=>[id(row),row]));
      if(list.length!==map.size)throw Error(key+' · duplicate');
      return map;
    });
    const keys=new Set(maps.flatMap(m=>[...m.keys()]));
    return [...keys].map(k=>{
      const entries=maps.map(m=>m.get(k));
      return join(key+' / '+k,...entries);
    }).filter(Boolean);
  }
  const data=byId('data',r=>JSON.stringify([r.mese,r.articolo]));
  const scenarios=byId('scenarios',s=>s.name);
  const cfg=mapFields('cfg',sources.map(({cfg:{overrides,...rest}})=>rest));
  cfg.overrides=mapFields('hours',sources.map(s=>s.cfg.overrides));
  const result={...local,data,scenarios,cfg,calendars:mapFields('calendar',sources.map(s=>s.calendars)),
    searchOrder:join('searchOrder',...sources.map(s=>s.searchOrder===true)),
    recoverLots:join('recoverLots',...sources.map(s=>s.recoverLots!==false)),
    thresholds:mapFields('thresholds',sources.map(s=>s.thresholds))};
  return {result,conflicts};
}
if(typeof module!=='undefined')module.exports={mergePlans};

function rememberSync(room,rev,state){
  revisions.clear();revisions.set(room,rev);
  syncBase={room,rev,state:JSON.parse(JSON.stringify(state))};
}
function reconcileSync(room,rev,remote){
  if(syncBase?.room!==room||rev<=syncBase.rev)throw Error(L('Scarica prima una versione di base','Pull a base revision first'));
  const local=JSON.parse(JSON.stringify(snapshot())),base=syncBase.state;
  const {conflicts}=mergePlans(base,local,remote);
  const preview=v=>esc(JSON.stringify(v??null,null,1).slice(0,2000));
  const body=conflicts.slice(0,50).map(({label,local,remote},i)=>`<details><summary>${esc(label)}</summary>
    <div class="grid half"><div>${L('Locale','Local')}<pre>${preview(local)}</pre></div><div>${L('Condivisa','Shared')}<pre>${preview(remote)}</pre></div></div>
    <label>${L('Mantieni','Keep')}<select id="side${i}"><option value="">—</option><option value="local">${L('Locale','Local')}</option><option value="remote">${L('Condivisa','Shared')}</option></select></label></details>`).join('');
  modal(L('Unisci versioni','Merge revisions'),`<p>${esc(room)} · v${syncBase.rev} → v${rev}</p>
    <p>${L('Le modifiche indipendenti vengono unite nella copia locale. Controlla il risultato e invialo separatamente. Filtri e vista restano locali.','Independent edits are combined locally. Review and push separately. Filters and view stay local.')}</p>
    <h3>${L('Conflitti','Conflicts')} · ${conflicts.length}</h3>${body}
    <p role="alert" id="mergeError"></p><div class="actions">
    ${conflicts.length?`<button id="allLocal">${L('Tutti locali','All local')}</button><button id="allRemote">${L('Tutti condivisi','All shared')}</button>`:''}
    ${conflicts.length<=50?`<button id="mergeNow" class="primary">${L('Applica unione','Apply merge')}</button>`:L('Mostrati i primi 50. Salva un backup prima di proseguire.','First 50 shown. Save a backup first.')}</div>`);
  const apply=side=>{
    try{
      const choices=Object.fromEntries(conflicts.map(({label},i)=>[label,side||$('side'+i).value]));
      const merged=mergePlans(base,local,remote,choices);
      if(merged.conflicts.length)throw Error(L('Scegli una versione per ogni conflitto','Choose each conflicting value'));
      if(merged.result.scenarios.length>10)throw Error(L('Massimo 10 scenari. Riduci e riprova.','Limit of 10 scenarios. Reduce and retry.'));
      if(restoreState(merged.result)){
        rememberSync(room,rev,remote);$('box').close();render();
        tell(L('Unione locale completata. Verifica prima di inviare.','Merged locally. Review before pushing.'));
      }
    }catch(e){$('mergeError').textContent=message(e.message)}
  };
  if(conflicts.length){
    $('allLocal').onclick=()=>apply('local');$('allRemote').onclick=()=>apply('remote');
  }
  if(conflicts.length<=50)$('mergeNow').onclick=()=>apply('');
}
