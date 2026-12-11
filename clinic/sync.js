/* Cloud sync with Supabase. Local data is never blocked by the network:
   push what changed here, then pull what changed elsewhere. */
(function(){
'use strict';
const VA = window.VA;
const TABLE = {patients:'patients', visits:'visits', pk:'pk_sessions', kv:'clinic_kv'};
const CONFLICT = {patients:'id', visits:'id', pk:'id', kv:'owner_id,id'};
const LOCAL_ONLY = new Set(['_dirty','server_updated_at','owner_id','reg_no']);
let client = null, inflight = null, again = false, timer = null;

const S = VA.sync = {
  state:'off',   // off | signedout | idle | syncing | offline | error
  pending:0, error:'', email:'',
  cfg(){ let own = null; try{ own = JSON.parse(localStorage.getItem('va-cloud')||'null'); }catch(e){} return own || (!VA.PREVIEW && window.VA_CONFIG) || null; },   // this device's own setting, else the clinic's built-in project
  preset(){ let own = null; try{ own = localStorage.getItem('va-cloud'); }catch(e){} return !own && !!window.VA_CONFIG; },
  setCfg(c){ try{ if(c) localStorage.setItem('va-cloud',JSON.stringify(c)); else localStorage.removeItem('va-cloud'); }catch(e){} client=null; },
  available(){ return !!(window.supabase && window.supabase.createClient) && !VA.PREVIEW; },
  client(){
    const c = S.cfg();
    if(!c || !S.available()) return null;
    if(!client) client = window.supabase.createClient(c.url, c.key,
      {auth:{persistSession:true, autoRefreshToken:true, storageKey:'va-auth'}});
    return client;
  },
  async signIn(email,password){
    const c = S.client(); if(!c) throw new Error('NO_CLOUD');
    const {error} = await c.auth.signInWithPassword({email,password});
    if(error) throw error;
    await S.run();
  },
  /* first use: create the clinic's account, then sign in with it */
  async signUp(email,password){
    const c = S.client(); if(!c) throw new Error('NO_CLOUD');
    const made = await c.auth.signUp({email,password});
    if(made.error) throw made.error;
    const inn = await c.auth.signInWithPassword({email,password});
    if(inn.error) throw inn.error;
    await S.run();
  },
  async signOut(){ const c=S.client(); if(c) await c.auth.signOut(); S.set('signedout'); },
  set(state,error){ S.state=state; S.error=error||''; window.dispatchEvent(new Event('va-sync')); },
  soon(){ clearTimeout(timer); timer=setTimeout(()=>S.run(),1500); },

  toRemote(store,row,uid){
    const data = {};
    for(const k in row) if(!LOCAL_ONLY.has(k) && k!=='id' && k!=='updated_at' && k!=='deleted') data[k]=row[k];
    const out = {id:row.id, owner_id:uid, updated_at:row.updated_at, deleted:!!row.deleted, data};
    if(store==='patients') out.reg_no = row.reg_no==null ? null : row.reg_no;
    if(store==='visits'){ out.patient_id=row.patient_id; out.visit_date=row.visit_date; }
    if(store==='pk'){ out.patient_id=row.patient_id; out.session_date=row.session_date; }
    return out;
  },
  fromRemote(store,r){
    const row = Object.assign({}, r.data||{}, {id:r.id, deleted:!!r.deleted,
      updated_at:new Date(r.updated_at).toISOString(), server_updated_at:r.server_updated_at, _dirty:0});
    if(store==='patients') row.reg_no = r.reg_no;
    if(store==='visits'){ row.patient_id=r.patient_id; row.visit_date=r.visit_date; }
    if(store==='pk'){ row.patient_id=r.patient_id; row.session_date=r.session_date; }
    return row;
  },

  async push(c,store,uid){
    const rows = await VA.db.dirty(store);
    for(let i=0;i<rows.length;i+=100){
      const part = rows.slice(i,i+100), sent = new Map(part.map(r=>[r.id,r.updated_at]));
      const {data,error} = await c.from(TABLE[store]).upsert(part.map(r=>S.toRemote(store,r,uid)),{onConflict:CONFLICT[store]}).select();
      if(error) throw error;
      for(const r of data||[]){
        const local = await VA.db.get(store,r.id);
        if(local && local.updated_at !== sent.get(r.id)){       // edited again while uploading: stays pending
          if(store==='patients' && r.reg_no!=null && local.reg_no==null){ local.reg_no=r.reg_no; await VA.db.putRaw(store,local); }
          continue;
        }
        await VA.db.putRaw(store,S.fromRemote(store,r));        // server copy (carries reg no; newer one if server had it)
      }
    }
  },
  async pull(c,store){
    const cur = await VA.db.meta.get('cur_'+store);
    const since = cur ? new Date(Date.parse(cur)-10000).toISOString() : '1970-01-01T00:00:00Z';
    let from = 0, max = cur||null, got = 0;
    for(;;){
      const {data,error} = await c.from(TABLE[store]).select('*').gt('server_updated_at',since)
        .order('server_updated_at',{ascending:true}).order('id',{ascending:true}).range(from,from+499);
      if(error) throw error;
      for(const r of data){
        const local = await VA.db.get(store,r.id);
        if(!max || Date.parse(r.server_updated_at) > Date.parse(max)) max = r.server_updated_at;
        if(local && local._dirty && Date.parse(local.updated_at) >= Date.parse(r.updated_at)) continue;  // newer here
        if(local && !local._dirty && local.server_updated_at===r.server_updated_at) continue;             // same copy
        await VA.db.putRaw(store,S.fromRemote(store,r)); got++;
      }
      if(data.length<500) break; from += 500;
    }
    if(max) await VA.db.meta.set('cur_'+store,max);
    return got;
  },
  /* One sync at a time. A call made while one is running waits for it and for one more pass after it. */
  run(){
    if(inflight){ again = true; return inflight; }
    inflight = S.pass().finally(()=>{ inflight = null; if(again){ again = false; return S.run(); } });
    return inflight;
  },
  async pass(){
    S.pending = await VA.db.dirtyCount();
    const c = S.client();
    if(!c){ S.set('off'); return; }
    if(!navigator.onLine){ S.set('offline'); return; }
    try{
      const {data:{session}} = await c.auth.getSession();
      if(!session){ S.set('signedout'); return; }
      S.email = session.user.email || ''; S.set('syncing');
      let got = 0;
      for(const store of VA.db.STORES) await S.push(c,store,session.user.id);
      for(const store of VA.db.STORES) got += await S.pull(c,store);
      S.pending = await VA.db.dirtyCount();
      await VA.db.meta.set('last_sync',new Date().toISOString());
      S.set('idle');
      if(got) window.dispatchEvent(new CustomEvent('va-pulled',{detail:{got}}));
    }catch(e){
      S.pending = await VA.db.dirtyCount();
      S.set(navigator.onLine?'error':'offline', String((e&&(e.message||e.code))||e).slice(0,160));
    }
  }
};
window.addEventListener('va-change',()=>{ VA.db.dirtyCount().then(n=>{ S.pending=n; window.dispatchEvent(new Event('va-sync')); }); S.soon(); });
window.addEventListener('online',()=>S.run());
window.addEventListener('offline',()=>S.set(S.client()?'offline':'off'));
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) S.run(); });
setInterval(()=>{ if(!document.hidden) S.run(); },30000);   // keeps reception and doctor screens close to live
})();
