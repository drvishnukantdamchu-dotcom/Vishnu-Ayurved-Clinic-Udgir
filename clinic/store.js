/* Local-first storage. Everything is written to this device first (IndexedDB),
   then sync.js copies it to the cloud when a connection and login exist. */
(function(){
'use strict';
const VA = window.VA = window.VA || {};
const DB_NAME = 'va-clinic-v1';
const STORES = ['patients','visits','pk','kv'];
let dbp = null;

function open(){
  if(dbp) return dbp;
  dbp = new Promise((res,rej)=>{
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = ()=>{
      const d = r.result;
      d.createObjectStore('patients',{keyPath:'id'});
      const v = d.createObjectStore('visits',{keyPath:'id'});
      v.createIndex('patient_id','patient_id'); v.createIndex('visit_date','visit_date');
      const k = d.createObjectStore('pk',{keyPath:'id'});
      k.createIndex('patient_id','patient_id'); k.createIndex('session_date','session_date');
      d.createObjectStore('kv',{keyPath:'id'});
      d.createObjectStore('meta',{keyPath:'k'});
    };
    r.onsuccess = ()=>res(r.result);
    r.onerror = ()=>rej(r.error);
  });
  return dbp;
}
function req(store, mode, fn){
  return open().then(d=>new Promise((res,rej)=>{
    const tx = d.transaction(store, mode); let out;
    const q = fn(tx.objectStore(store));
    if(q) q.onsuccess = ()=>{ out = q.result; };
    tx.oncomplete = ()=>res(out);
    tx.onerror = tx.onabort = ()=>rej(tx.error || new Error('storage'));
  }));
}
const uuid = ()=> (crypto.randomUUID ? crypto.randomUUID() :
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16);}));

const db = VA.db = {
  STORES, uuid,
  get:(s,id)=>req(s,'readonly',o=>o.get(id)),
  all:(s)=>req(s,'readonly',o=>o.getAll()),
  byIndex:(s,idx,range)=>req(s,'readonly',o=>o.index(idx).getAll(range)),
  /* save a change made on this device */
  async put(s,row){
    if(!row.id) row.id = uuid();
    const now = new Date().toISOString();
    if(!row.created_at) row.created_at = now;
    row.updated_at = now; row._dirty = 1; if(row.deleted==null) row.deleted = false;
    await req(s,'readwrite',o=>o.put(row));
    VA.mem.apply(s,row);
    window.dispatchEvent(new CustomEvent('va-change',{detail:{store:s,row}}));
    return row;
  },
  /* write a row that came from the cloud or a backup (no dirty flag change by caller) */
  async putRaw(s,row){ await req(s,'readwrite',o=>o.put(row)); VA.mem.apply(s,row); return row; },
  async dirty(s){ return (await db.all(s)).filter(r=>r._dirty); },
  async dirtyCount(){ let n=0; for(const s of STORES) n += (await db.dirty(s)).length; return n; },
  meta:{
    get:async k=>((await req('meta','readonly',o=>o.get(k)))||{}).v,
    set:(k,v)=>req('meta','readwrite',o=>o.put({k,v}))
  },
  async exportAll(){
    const out = {format:'va-clinic-backup', version:1, exported_at:new Date().toISOString()};
    for(const s of STORES) out[s] = await db.all(s);
    return out;
  },
  /* merge a backup: a row replaces the local one only when it is newer */
  async importAll(b){
    if(!b || b.format!=='va-clinic-backup') throw new Error('BAD_FILE');
    let n = 0;
    for(const s of STORES) for(const row of (b[s]||[])){
      if(!row || !row.id) continue;
      const cur = await db.get(s,row.id);
      if(cur && Date.parse(cur.updated_at) >= Date.parse(row.updated_at)) continue;
      row._dirty = 1; await db.putRaw(s,row); n++;
    }
    window.dispatchEvent(new CustomEvent('va-change',{detail:{}}));
    return n;
  }
};

/* In-memory picture for instant search and suggestions. */
const mem = VA.mem = {
  P:new Map(),            // patients by id
  stat:new Map(),         // patient id -> {n, first, last}
  lex:{complaints:new Map(), dx_ayur:new Map(), dx_modern:new Map(), rx:new Map(), dose:new Map(),
       kala:new Map(), anupana:new Map(), advice:new Map(), lab:new Map(), inv:new Map(), village:new Map(), nadi:new Map(), proc:new Map()},
  kv:new Map(),
  rxLast:new Map(),       // medicine text -> dose, kala, anupana, days used last time
  seen:new Map(),         // visit id -> {pid,date} so edits don't double count
  bump(map,val,by){ val=(val||'').trim(); if(!val) return; map.set(val,(map.get(val)||0)+(by||1)); },
  top(name,n,q){
    q=(q||'').trim().toLowerCase();
    return [...mem.lex[name].entries()].filter(([k])=>!q||k.toLowerCase().includes(q))
      .sort((a,b)=>b[1]-a[1]).slice(0,n||12).map(e=>e[0]);
  },
  learnVisit(v){
    (v.complaints||[]).forEach(c=>mem.bump(mem.lex.complaints,c));
    mem.bump(mem.lex.dx_ayur,v.dx_ayur); mem.bump(mem.lex.dx_modern,v.dx_modern);
    mem.bump(mem.lex.nadi,(v.exam||{}).nadi);
    if(v.advice && v.advice.length<=240) mem.bump(mem.lex.advice,v.advice);
    mem.bump(mem.lex.proc,v.pk_advice,0.5); mem.bump(mem.lex.inv,v.inv_advised);
    (v.labs||[]).forEach(l=>mem.bump(mem.lex.lab,l.name));
    (v.rx||[]).forEach(r=>{ mem.bump(mem.lex.rx,r.name); mem.bump(mem.lex.dose,r.dose);
      mem.bump(mem.lex.kala,r.kala); mem.bump(mem.lex.anupana,r.anupana);
      const nm=(r.name||'').trim(), was=mem.rxLast.get(nm);       // how this medicine was last written
      if(nm && (!was || was.date<=v.visit_date)) mem.rxLast.set(nm,{date:v.visit_date,dose:r.dose||'',kala:r.kala||'',anupana:r.anupana||'',days:r.days||''});
    });
  },
  recount(pid){
    let n=0, first=null, last=null;
    for(const s of mem.seen.values()) if(s.pid===pid){ n++; if(!first||s.date<first) first=s.date; if(!last||s.date>last) last=s.date; }
    if(n) mem.stat.set(pid,{n,first,last}); else mem.stat.delete(pid);
  },
  apply(s,row){
    if(s==='patients'){
      if(row.deleted) mem.P.delete(row.id); else { mem.P.set(row.id,row); mem.bump(mem.lex.village,row.village,0.2); }
    } else if(s==='visits'){
      const had = mem.seen.has(row.id), prev = mem.seen.get(row.id), waiting = row.status==='waiting';
      if(row.deleted) mem.seen.delete(row.id); else mem.seen.set(row.id,{pid:row.patient_id,date:row.visit_date,w:waiting});
      if(!row.deleted && !waiting && (!prev || prev.w)) mem.learnVisit(row);   // learn words once, when the visit is first completed
      if(!had && !row.deleted){            // new visit: cheap running totals
        const st = mem.stat.get(row.patient_id) || {n:0,first:null,last:null}, d = row.visit_date;
        st.n++; if(!st.first||d<st.first) st.first=d; if(!st.last||d>st.last) st.last=d;
        mem.stat.set(row.patient_id,st);
      } else mem.recount(row.patient_id);  // edit or delete: recount this patient only
    } else if(s==='pk'){ if(!row.deleted) mem.bump(mem.lex.proc,row.procedure,0.5); }
    else if(s==='kv'){ if(row.deleted) mem.kv.delete(row.id); else mem.kv.set(row.id,row); }
  },
  async load(){
    for(const s of ['kv','patients','visits','pk']) for(const r of await db.all(s)) mem.apply(s,r);
  }
};
})();
