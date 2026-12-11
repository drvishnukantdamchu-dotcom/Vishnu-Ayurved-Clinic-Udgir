/* Panchakarma, reports, setup, and start-up. */
(function(){
'use strict';
const VA = window.VA, db = VA.db, mem = VA.mem, U = VA.ui, S = VA.sync;
const {h,t,go,toast,sheet,ask,field,datalist,chipsOne,download,csv,clinic,state,dmy,addDays,daysBetween,money,num,sexLabel,ageOf,regLabel,MODES,ls} = U;
const modeChips = (obj,touch)=> chipsOne(Object.keys(MODES).map(k=>[k,t(MODES[k][0],MODES[k][1])]), obj.fee_mode||'cash', x=>{ obj.fee_mode = x||'cash'; if(touch) touch(); });
const pname = id=> (mem.P.get(id)||{name:'?'}).name;

/* ---------- PANCHAKARMA ---------- */
function pkSheet(s, done){
  const isNew = !s.id; s = Object.assign({session_date:state.entryDate, procedure:'', session_no:1, total:'', notes:'', fee:'', fee_mode:'cash'}, s);
  sheet((box,close)=>{
    const picked = h('div'), results = h('div',{class:'list'});
    const find = h('input',{class:'search',type:'search',placeholder:t('रुग्ण शोधा','Search patient'),autofocus:!s.patient_id,autocomplete:'off',
      oninput:()=>results.replaceChildren(...U.searchPatients(find.value).slice(0,6).map(p=>h('button',{class:'item',onclick:()=>{ s.patient_id=p.id; drawPicked(); }},h('span',{class:'grow'},h('b',null,p.name),h('span',{class:'muted small'},U.patientLine(p))))))});
    const drawPicked = ()=>{ find.hidden = results.hidden = !!s.patient_id;
      picked.replaceChildren(s.patient_id ? h('div',{class:'row',style:'margin-bottom:.6rem'},h('b',{class:'grow',style:'font-size:1.1rem'},pname(s.patient_id)), isNew && h('button',{class:'btn ghost',onclick:()=>{ s.patient_id=null; drawPicked(); find.focus(); }},t('बदला','Change'))) : ''); };
    drawPicked();
    const proc = h('input',{value:s.procedure,list:datalist('dl-proc','proc',VA.SEED.proc),placeholder:t('कर्म निवडा किंवा लिहा','Pick or type the procedure'),autocomplete:'off',oninput:e=>{ s.procedure=e.target.value; }});
    const pool = mem.top('proc',6); VA.SEED.proc.forEach(x=>{ if(!pool.includes(x)) pool.push(x); });
    const inp = (key,attrs)=> h('input',Object.assign({value:s[key]==null?'':s[key],autocomplete:'off',oninput:e=>{ s[key]=e.target.value; }},attrs||{}));
    const save = async ()=>{
      if(!s.patient_id) return toast(t('रुग्ण निवडा','Pick a patient'));
      s.procedure = (s.procedure||'').trim(); if(!s.procedure) return toast(t('कर्म निवडा','Pick the procedure'));
      s.session_no = parseInt(s.session_no,10)||1; s.total = parseInt(s.total,10)||''; s.fee = String(s.fee==null?'':s.fee).trim();
      if(s.fee && !/^\d+(\.\d{1,2})?$/.test(s.fee)) return toast(t('फी फक्त आकड्यात लिहा','Enter the fee as a number'));
      if(!s.course_id) s.course_id = db.uuid();
      await db.put('pk',s); close(); toast(t('सत्र जतन झाले','Session saved')); done();
    };
    box.append(h('h2',{style:'margin-bottom:.6rem'},isNew?t('पंचकर्म सत्र','Panchakarma session'):t('सत्र बदला','Edit session')), picked, find, results,
      field(t('कर्म','Procedure'),proc),
      h('div',{class:'chips'},pool.slice(0,14).map(x=>h('button',{type:'button',class:'chip',onclick:()=>{ s.procedure = proc.value = x; }},x))),
      h('div',{class:'grid tight'},
        field(t('दिनांक','Date'),inp('session_date',{type:'date',max:U.todayIST()})),
        field(t('सत्र क्र.','Session no.'),inp('session_no',{inputmode:'numeric'})),
        field(t('एकूण सत्रे','Total sessions'),inp('total',{inputmode:'numeric'})),
        field(t('फी','Fee'),inp('fee',{inputmode:'decimal',placeholder:'₹'}))),
      modeChips(s),
      field(t('द्रव्य / निरीक्षण','Dravya / observations'),inp('notes',{maxlength:400})),
      h('div',{class:'row'},
        s.patient_id && h('button',{class:'btn',onclick:()=>{ close(); VA.m.consentSheet(mem.P.get(s.patient_id),{proc:VA.m.procKey(s.procedure)}); }},t('संमतीपत्र','Consent form')),
        !isNew && h('button',{class:'btn danger',onclick:async()=>{ if(await ask(t('हे सत्र हटवायचे?','Delete this session?'),t('हटवा','Delete'),true)){ await db.put('pk',Object.assign({},s,{deleted:true})); close(); done(); } }},t('हटवा','Delete')),
        h('button',{class:'btn grow',onclick:close},t('रद्द','Cancel')),
        h('button',{class:'btn primary grow',onclick:save},t('जतन करा','Save'))));
  });
}
async function viewPk(){
  const m = U.main(); m.replaceChildren();
  const all = (await db.all('pk')).filter(s=>!s.deleted), day = state.entryDate, today = U.todayIST();
  m.append(h('div',{class:'day'},h('h2',{class:'grow'},t('पंचकर्म','Panchakarma')),
    h('input',{type:'date',value:day,max:today,'aria-label':t('नोंदीची तारीख','Entry date'),onchange:e=>{ U.setEntryDate(e.target.value); viewPk(); }}),
    h('button',{class:'btn',onclick:()=>VA.m.consentSheet(null,{})},t('संमतीपत्रे','Consent forms')),
    h('button',{class:'btn primary',onclick:()=>pkSheet({},viewPk)},'＋ '+t('नवीन','New'))));
  if(U.backdated()) m.append(h('div',{class:'banner'},t('मागील तारखेच्या नोंदी चालू: ','Back-dated entry is on: '),h('b',null,dmy(day))));
  /* running courses: last session done is below the planned total */
  const courses = new Map();
  for(const s of all){ const k = s.course_id||s.id, c = courses.get(k); if(!c || s.session_no>c.session_no || (s.session_no===c.session_no && s.session_date>c.session_date)) courses.set(k,s); }
  const running = [...courses.values()].filter(s=>s.total && s.session_no<s.total && daysBetween(s.session_date,today)<=45 && mem.P.has(s.patient_id))
    .sort((a,b)=>b.session_date.localeCompare(a.session_date));
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.3rem'},t('चालू कोर्स','Running courses')),
    running.length ? h('div',{class:'list'},running.map(s=>{
      const doneToday = all.some(x=>(x.course_id||x.id)===(s.course_id||s.id) && x.session_date===day);
      return h('div',{class:'item',style:'cursor:default'},
        h('span',{class:'grow'},h('b',null,pname(s.patient_id)),h('span',{class:'muted small'},s.procedure+', '+s.session_no+'/'+s.total+t(' झाली, शेवटचे ',' done, last ')+dmy(s.session_date))),
        doneToday ? h('span',{class:'small muted'},'✓ '+dmy(day)) :
        h('button',{class:'btn primary',onclick:async()=>{
          await db.put('pk',{course_id:s.course_id||s.id, patient_id:s.patient_id, procedure:s.procedure, session_no:s.session_no+1, total:s.total, session_date:day, notes:'', fee:s.fee||'', fee_mode:s.fee_mode||'cash'});
          toast(pname(s.patient_id)+': '+t('सत्र ','session ')+(s.session_no+1)+'/'+s.total+t(' नोंदवले',' recorded')); viewPk(); }},t('सत्र ','Session ')+(s.session_no+1)+' ✓'));
    })) : h('p',{class:'empty'},t('चालू कोर्स नाही. "नवीन" दाबून पहिले सत्र नोंदवा; एकूण सत्रे लिहिल्यास पुढची सत्रे एका टॅपमध्ये नोंदतील.','No running course. Tap "New" for the first session; with a total set, later sessions take one tap.'))));
  const todays = all.filter(s=>s.session_date===day).sort((a,b)=>(a.created_at||'').localeCompare(b.created_at||''));
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.3rem'},dmy(day)+' '+t('ची सत्रे','sessions')+' ('+todays.length+')'),
    todays.length ? h('div',{class:'list'},todays.map(s=>h('button',{class:'item',onclick:()=>pkSheet(Object.assign({},s),viewPk)},
      h('span',{class:'grow'},h('b',null,pname(s.patient_id)),h('span',{class:'muted small'},s.procedure+(s.session_no?', '+s.session_no+(s.total?'/'+s.total:''):'')+(s.notes?', '+s.notes:''))),
      h('span',{class:'amt '+(s.fee_mode==='due'?'due':'')},s.fee?money(s.fee):'')))) : h('p',{class:'empty'},t('या तारखेला सत्र नाही.','No session on this date.'))));
}

/* ---------- REPORTS ---------- */
let range = null;
async function viewReports(){
  const m = U.main(); m.replaceChildren();
  const today = U.todayIST(), mStart = today.slice(0,8)+'01';
  if(!range) range = {from:mStart, to:today, key:'month'};
  const presets = [['today',t('आज','Today'),today,today],['7',t('७ दिवस','7 days'),addDays(today,-6),today],['month',t('हा महिना','This month'),mStart,today],
    ['last',t('मागचा महिना','Last month'),addDays(mStart,-1).slice(0,8)+'01',addDays(mStart,-1)],['year',t('हे वर्ष','This year'),today.slice(0,5)+'01-01',today],['all',t('सर्व काळ','All time'),'2000-01-01',today]];
  const fromIn = h('input',{type:'date',value:range.from,max:today,'aria-label':t('पासून','From'),onchange:e=>{ range={from:e.target.value||range.from,to:range.to,key:''}; viewReports(); }});
  const toIn = h('input',{type:'date',value:range.to,max:today,'aria-label':t('पर्यंत','To'),onchange:e=>{ range={from:range.from,to:e.target.value||range.to,key:''}; viewReports(); }});
  m.append(h('h2',{style:'margin-bottom:.5rem'},t('रिपोर्ट्स','Reports')),
    h('div',{class:'chips noprint'},presets.map(p=>h('button',{class:'chip','aria-pressed':String(range.key===p[0]),onclick:()=>{ range={from:p[2],to:p[3],key:p[0]}; viewReports(); }},p[1]))),
    h('div',{class:'row noprint',style:'margin-bottom:.8rem'},h('div',{class:'grow'},fromIn),h('span',null,t('ते','to')),h('div',{class:'grow'},toIn)),
    VA.m.filterBar(viewReports));
  if(range.from>range.to){ m.append(h('div',{class:'banner'},t('सुरुवातीची तारीख शेवटच्या तारखेआधी हवी.','The start date must be before the end date.'))); return; }
  const visits = VA.m.applyFilter((await db.byIndex('visits','visit_date',IDBKeyRange.bound(range.from,range.to))).filter(v=>!v.deleted && v.status!=='waiting' && mem.P.has(v.patient_id))
    .sort((a,b)=>a.visit_date.localeCompare(b.visit_date)||(a.created_at||'').localeCompare(b.created_at||'')));
  const seen = new Set(visits.map(v=>v.patient_id));       // with a filter on, Panchakarma figures follow the same patients
  const pk = (await db.byIndex('pk','session_date',IDBKeyRange.bound(range.from,range.to))).filter(s=>!s.deleted && mem.P.has(s.patient_id) && (!VA.m.filterOn() || seen.has(s.patient_id)));
  const isNew = v=> (mem.stat.get(v.patient_id)||{}).first===v.visit_date;
  const sum = (rows,f)=> rows.filter(f).reduce((s,r)=>s+num(r.fee),0);
  const nNew = visits.filter(isNew).length;
  m.append(h('p',{class:'muted'},dmy(range.from)+' '+t('ते','to')+' '+dmy(range.to)),
    h('div',{class:'tiles'},
      h('div',{class:'tile'},h('b',null,visits.length),h('span',null,t('ओपीडी भेटी','OPD visits'))),
      h('div',{class:'tile'},h('b',null,nNew),h('span',null,t('नवीन रुग्ण','New patients'))),
      h('div',{class:'tile'},h('b',null,visits.length-nNew),h('span',null,t('फॉलो-अप','Follow-ups'))),
      h('div',{class:'tile'},h('b',null,pk.length),h('span',null,t('पंचकर्म सत्रे','Panchakarma sessions'))),
      h('div',{class:'tile'},h('b',null,money(sum(visits,v=>v.fee_mode!=='due'))),h('span',null,t('ओपीडी जमा','OPD collected'))),
      h('div',{class:'tile'},h('b',null,money(sum(pk,v=>v.fee_mode!=='due'))),h('span',null,t('पंचकर्म जमा','Panchakarma collected'))),
      h('div',{class:'tile'},h('b',{class:'due'},money(sum(visits.concat(pk),v=>v.fee_mode==='due'))),h('span',null,t('बाकी','Pending')))),
    h('p',{class:'small muted'},t('रोख: ','Cash: ')+money(sum(visits.concat(pk),v=>(v.fee_mode||'cash')==='cash'))+',  UPI: '+money(sum(visits.concat(pk),v=>v.fee_mode==='upi'))));
  const dx = new Map(); visits.forEach(v=>{ const k=(v.dx_ayur||v.dx_modern||'').trim(); if(k) dx.set(k,(dx.get(k)||0)+1); });
  const topDx = [...dx.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8);
  if(topDx.length) m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.3rem'},t('जास्त आढळलेली निदाने','Most recorded diagnoses')),
    topDx.map(([k,n])=>h('button',{class:'item',title:t('या निदानाचे रुग्ण पहा','See patients with this diagnosis'),onclick:()=>{ VA.m.F.q = k; viewReports(); }},h('span',{class:'grow'},k),h('b',null,n)))));

  const head = [t('क्र.','No.'),t('दिनांक','Date'),t('रजि. नं.','Reg. no.'),t('नाव','Name'),t('वय/लिंग','Age/sex'),t('गाव','Village'),t('प्रकार','Type'),t('निदान','Diagnosis'),t('फी','Fee'),t('पद्धत','Mode')];
  const rows = visits.map((v,i)=>{ const p = mem.P.get(v.patient_id);
    return [i+1,dmy(v.visit_date),p.reg_no!=null?regLabel(p):(p.old_reg_no||''),p.name,[ageOf(p,v.visit_date),sexLabel(p.sex)].filter(x=>x!=='').join('/'),p.village||'',
      isNew(v)?t('नवीन','New'):t('जुना','Follow-up'),[v.dx_ayur,v.dx_modern].filter(Boolean).join(' / '),v.fee||'',t(...(MODES[v.fee_mode||'cash']))]; });
  m.append(h('div',{class:'card'},
    h('div',{class:'row',style:'margin-bottom:.5rem'},h('h3',{class:'grow'},t('ओपीडी रजिस्टर','OPD register')+' ('+rows.length+')'),
      h('button',{class:'btn noprint',disabled:!rows.length,onclick:()=>download('opd-register-'+range.from+'_'+range.to+'.csv',csv([head].concat(rows)),'text/csv')},t('Excel फाईल','Excel file')),
      h('button',{class:'btn noprint',disabled:!rows.length,onclick:()=>{ if(VA.PREVIEW) return toast(t('Preview मध्ये प्रिंट होत नाही.','Printing is off in the preview.')); document.body.classList.add('print-report'); try{ window.print(); }catch(e){} }},t('प्रिंट','Print'))),
    rows.length ? h('div',{class:'tablewrap'},h('table',{class:'t'},h('thead',null,h('tr',null,head.map(x=>h('th',null,x)))),
      h('tbody',null,rows.map(r=>h('tr',null,r.map(c=>h('td',null,c))))))) : h('p',{class:'empty'},t('या कालावधीत नोंद नाही.','No records in this period.'))));
  if(pk.length) m.append(h('div',{class:'card noprint'},h('div',{class:'row'},h('h3',{class:'grow'},t('पंचकर्म सत्रे','Panchakarma sessions')+' ('+pk.length+')'),
    h('button',{class:'btn',onclick:()=>download('panchakarma-'+range.from+'_'+range.to+'.csv',csv([[t('दिनांक','Date'),t('नाव','Name'),t('कर्म','Procedure'),t('सत्र','Session'),t('एकूण','Total'),t('टीप','Notes'),t('फी','Fee'),t('पद्धत','Mode')]]
      .concat(pk.sort((a,b)=>a.session_date.localeCompare(b.session_date)).map(s=>[dmy(s.session_date),pname(s.patient_id),s.procedure,s.session_no||'',s.total||'',s.notes||'',s.fee||'',t(...(MODES[s.fee_mode||'cash']))]))),'text/csv')},t('Excel फाईल','Excel file')))));

  await VA.x.reportsExtra(m, visits, viewReports);

  VA.m.reportsMore(m, visits);
}
async function sha(text){
  try{ const b = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
  catch(e){ let x=0; for(const c of text) x=(x*31+c.charCodeAt(0))>>>0; return x.toString(16).padStart(8,'0')+text.length.toString(16); }
}
async function researchExport(){
  let r = mem.kv.get('research');
  if(!r || !r.salt) r = await db.put('kv',{id:'research',salt:db.uuid()+db.uuid()});     // keeps study ids the same across exports and devices
  const byP = new Map();
  for(const v of await db.all('visits')) if(!v.deleted && v.status!=='waiting'){ if(!byP.has(v.patient_id)) byP.set(v.patient_id,[]); byP.get(v.patient_id).push(v); }
  const head = ['study_id','sex','age_band','prakriti','visit_no','visit_month','days_from_first_visit','complaints','dosha','agni','koshtha','jihva','nadi','weight_kg','bp','dx_ayurvedic','dx_modern','treatment','panchakarma_advised','result_of_previous_treatment','lab_values','investigations_advised'];
  const rows = []; let n = 0;
  for(const p of mem.P.values()){
    if(!p.research_consent || p.demo) continue;
    const vs = (byP.get(p.id)||[]).sort((a,b)=>a.visit_date.localeCompare(b.visit_date)); if(!vs.length) continue;
    const sid = 'VA-R-'+(await sha(r.salt+p.id)).slice(0,10); n++;
    vs.forEach((v,i)=>{ const a = ageOf(p,v.visit_date), ex = v.exam||{}, vt = v.vitals||{};
      rows.push([sid,p.sex||'',a===''?'':(a>=90?'90+':(Math.floor(a/5)*5)+'-'+(Math.floor(a/5)*5+4)),ex.prakriti||p.prakriti||'',i+1,v.visit_date.slice(0,7),daysBetween(vs[0].visit_date,v.visit_date),
        (v.complaints||[]).join('; '),(ex.dosha||[]).join('+'),ex.agni||'',ex.koshtha||'',ex.jihva||'',ex.nadi||'',vt.weight||'',vt.bp||'',v.dx_ayur||'',v.dx_modern||'',
        (v.rx||[]).map(x=>[x.name,x.dose,x.kala,x.anupana,x.days?x.days+'d':''].filter(Boolean).join(' | ')).join(' ;; '),v.pk_advice||'',v.outcome||'',(v.labs||[]).map(l=>l.name+'='+l.value+(l.unit?' '+l.unit:'')).join('; '),v.inv_advised||'']); });
  }
  download('va-research-'+U.todayIST()+'.csv',csv([head].concat(rows)),'text/csv');
  toast(n+t(' रुग्ण, ',' patients, ')+rows.length+t(' भेटी',' visits'));
}

/* ---------- SETUP ---------- */
async function viewSetup(){
  const m = U.main(); m.replaceChildren(); const C = clinic(), cfg = S.cfg() || {};
  m.append(h('h2',{style:'margin-bottom:.6rem'},t('सेटअप','Setup')));

  /* cloud */
  const cloud = h('div',{class:'card'}); m.append(cloud);
  const last = await db.meta.get('last_sync');
  cloud.append(h('h3',{style:'margin-bottom:.4rem'},t('Cloud जतन (Supabase)','Cloud backup (Supabase)')));
  if(!S.available()){
    cloud.append(h('p',{class:'muted'},VA.PREVIEW ? t('Preview मध्ये cloud बंद आहे. खऱ्या ॲपमध्ये इथे Supabase जोडून सर्व डिव्हाइसवर डेटा sync होतो.','Cloud is off in the preview. In the real app you connect Supabase here and data syncs across devices.') : t('Cloud library लोड झाली नाही. एकदा इंटरनेट सुरू करून ॲप पुन्हा उघडा.','The cloud library did not load. Go online once and reopen the app.')));
  } else {
    const url = h('input',{value:cfg.url||'',placeholder:'https://xxxxxxxx.supabase.co',autocomplete:'off',inputmode:'url'});
    const key = h('input',{value:cfg.key||'',placeholder:'sb_publishable_…',autocomplete:'off'});
    const email = h('input',{type:'email',value:S.email||'',autocomplete:'username'}), pass = h('input',{type:'password',autocomplete:'current-password'});
    const stateLine = {off:t('अजून जोडलेले नाही','Not connected yet'),signedout:t('जोडले आहे, लॉगिन बाकी','Connected, sign-in needed'),idle:t('सर्व जतन आहे','Everything is saved'),syncing:t('sync सुरू…','Syncing…'),offline:t('ऑफलाइन; नेट आल्यावर आपोआप sync होईल','Offline; will sync when the connection returns'),error:/schema cache|does not exist|PGRST205|42P01/i.test(S.error) ? t('Database अजून तयार झालेला नाही. तो तयार झाल्यावर sync आपोआप सुरू होईल.','The database is not set up yet. Sync starts by itself once it is.') : t('sync अडले: ','Sync stopped: ')+S.error}[S.state==='off' && cfg.url ? 'signedout' : S.state];
    cloud.append(h('p',null,h('b',null,stateLine), (S.pending && S.state!=='off')?h('span',{class:'due'},'  '+t('पाठवायच्या नोंदी: ','To upload: ')+S.pending):'', last?h('span',{class:'muted small'},'  '+t('शेवटचे sync: ','Last sync: ')+new Date(last).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})):''));
    const signedIn = S.state==='idle'||S.state==='syncing'||(S.email && S.state!=='signedout' && S.state!=='off');
    if(!cfg.url){
      cloud.append(field('Project URL',url), field('Publishable key',key),
        h('button',{class:'btn primary',onclick:()=>{ const u=url.value.trim().replace(/\/+$/,''), k=key.value.trim();
          if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(u)) return toast(t('URL असा हवा: https://….supabase.co','The URL should look like https://….supabase.co'));
          if(/secret|service_role/i.test(k) || k.length<20) return toast(t('इथे फक्त Publishable key टाका, Secret key कधीच नाही.','Use only the Publishable key here, never the Secret key.'));
          S.setCfg({url:u,key:k}); S.run().then(viewSetup); }},t('जोडा','Connect')));
    } else if(!signedIn){
      const fail = err=>{ const m = String((err && err.message) || err);
        return /closed|Database error/i.test(m) ? t('या क्लिनिकचे खाते आधीच तयार आहे. त्याच ईमेल-पासवर्डने लॉगिन करा.','This clinic already has its account. Sign in with that email and password.')
          : /not confirmed/i.test(m) ? t('खाते तयार झाले. ईमेलमध्ये आलेली लिंक दाबा आणि मग इथे लॉगिन करा.','Account created. Open the link sent to your email, then sign in here.')
          : /already registered/i.test(m) ? t('हा ईमेल आधीच नोंदलेला आहे. लॉगिन करा.','This email is already registered. Sign in.')
          : /Invalid login/i.test(m) ? t('ईमेल किंवा पासवर्ड चुकीचा आहे.','Wrong email or password.') : m; };
      const act = (fn,okMsg)=> async e=>{ const em = email.value.trim();
        if(!/^\S+@\S+\.\S+$/.test(em)){ email.focus(); return toast(t('ईमेल नीट लिहा','Enter a valid email')); }
        if(fn===S.signUp && pass.value.length<8){ pass.focus(); return toast(t('पासवर्ड किमान ८ अक्षरी ठेवा','Use a password of at least 8 characters')); }
        e.target.disabled = true;
        try{ await fn(em,pass.value); toast(okMsg); }catch(err){ toast(fail(err)); }
        pass.value=''; viewSetup(); };
      cloud.append(field(t('ईमेल','Email'),email), field(t('पासवर्ड','Password'),pass),
        h('div',{class:'row'},h('button',{class:'btn primary grow',onclick:act(S.signIn,t('लॉगिन झाले','Signed in'))},t('लॉगिन','Sign in')),
          h('button',{class:'btn grow',onclick:act(S.signUp,t('खाते तयार झाले, लॉगिन झाले','Account created and signed in'))},t('पहिल्यांदा: खाते तयार करा','First time: create account'))),
        h('p',{class:'small muted'},t('क्लिनिकसाठी एकच खाते असते. ते एकदा तयार करा आणि तोच ईमेल-पासवर्ड सर्व डिव्हाइसवर वापरा. पासवर्ड फक्त तुम्हालाच माहीत असतो.','The clinic has one account. Create it once and use the same email and password on every device. Only you know the password.')),
        !S.preset() && h('button',{class:'btn',onclick:async()=>{ if(await ask(t('या डिव्हाइसवरून cloud जोडणी काढायची? डेटा इथे तसाच राहील.','Remove the cloud connection from this device? Data stays here.'),t('काढा','Remove'),true)){ S.setCfg(null); S.set('off'); viewSetup(); } }},t('जोडणी काढा','Disconnect')));
    } else {
      cloud.append(h('p',{class:'muted small'},S.email), h('div',{class:'row'},
        h('button',{class:'btn primary',onclick:()=>S.run().then(viewSetup)},t('आत्ता sync करा','Sync now')),
        h('button',{class:'btn',onclick:async()=>{ await S.signOut(); viewSetup(); }},t('लॉगआउट','Sign out'))));
    }
  }

  /* install on this computer or phone */
  if(VA.install && !VA.PREVIEW){ const I = VA.install, done = I.installed();
    m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('ॲप म्हणून install करा','Install as an app')),
      done ? h('p',{class:'small'},'✓ '+t('हे ॲप या डिव्हाइसवर install झालेले आहे आणि वेगळ्या खिडकीत उघडले आहे.','This app is installed on this device and running in its own window.'))
      : I.can() ? [h('p',{class:'small muted',style:'margin:.1rem 0 .6rem'},t('Install केल्यावर ॲप Desktop, Start menu / Dock मध्ये येते, वेगळ्या खिडकीत उघडते आणि इंटरनेटशिवायही चालते.','Once installed the app sits on the Desktop and in the Start menu or Dock, opens in its own window and works without internet.')),
          h('button',{class:'btn primary',onclick:async()=>{ if(await I.prompt()) toast(t('ॲप install झाले','App installed')); viewSetup(); }},'⤓ '+t('या कम्प्युटरवर install करा','Install on this computer'))]
      : h('p',{class:'small'},I.steps(t)),
      !done && h('p',{class:'small muted',style:'margin:.5rem 0 0'},t('Install केलेल्या ॲपमध्ये पहिल्यांदा सेटअपमधून एकदा लॉगिन करा; त्यानंतर नोंदी cloud मधून येतात.','In the installed app, sign in once from Setup; your records then come from the cloud.'))));
  }

  /* clinic details */
  const f = {}; const inp = (k,attrs)=> (f[k] = h('input',Object.assign({value:C[k]||'',autocomplete:'off'},attrs||{})));
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('क्लिनिकची माहिती (प्रिस्क्रिप्शनवर छापली जाते)','Clinic details (printed on the prescription)')),
    field(t('क्लिनिकचे नाव','Clinic name'),inp('name')),
    h('div',{class:'grid'},field(t('डॉक्टर','Doctor'),inp('doctor')),field(t('पदवी','Qualifications'),inp('quals')),field(t('नोंदणी क्र.','Registration no.'),inp('reg')),field(t('मोबाईल','Phone'),inp('phone'))),
    field(t('पत्ता','Address'),inp('address')), field(t('वेळ','Hours'),inp('timings')),
    h('div',{class:'grid tight'},field(t('नवीन रुग्ण फी','New patient fee'),inp('fee_new',{inputmode:'decimal',placeholder:'₹'})),field(t('फॉलो-अप फी','Follow-up fee'),inp('fee_follow',{inputmode:'decimal',placeholder:'₹'}))),
    h('button',{class:'btn primary',onclick:async()=>{ const o = Object.assign(clinic()); for(const k in f) o[k]=f[k].value.trim(); await db.put('kv',o); toast(t('माहिती जतन झाली','Details saved')); }},t('जतन करा','Save'))));

  /* preferences */
  const root = document.documentElement;
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('दिसणे','Display')),
    h('span',{class:'small muted'},t('भाषा','Language')), chipsOne([['mr','मराठी'],['en','English']],U.lang,x=>{ if(x){ U.setLang(x); VA.shell(); viewSetup(); } }),
    h('span',{class:'small muted'},t('अक्षर आकार','Text size')), chipsOne([['normal',t('नेहमीचा','Normal')],['large',t('मोठा','Large')]],ls.get('va-size')||'normal',x=>{ x=x||'normal'; ls.set('va-size',x); root.dataset.size=x; }),
    h('span',{class:'small muted'},t('रंग','Theme')), chipsOne([['auto',t('आपोआप','Auto')],['light',t('उजळ','Light')],['dark',t('गडद','Dark')]],ls.get('va-theme')||'auto',x=>{ x=x||'auto'; ls.set('va-theme',x); if(x==='auto') delete root.dataset.theme; else root.dataset.theme=x; })));

  /* backup */
  const file = h('input',{type:'file',accept:'application/json,.json',hidden:true,onchange:async e=>{ const fl = e.target.files[0]; if(!fl) return;
    try{ const n = await db.importAll(JSON.parse(await fl.text())); toast(n+t(' नोंदी आणल्या',' records restored')); viewSetup(); }catch(err){ toast(t('ही backup फाईल वाचता आली नाही','This backup file could not be read')); } e.target.value=''; }});
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('Backup फाईल','Backup file')),
    h('p',{class:'small muted',style:'margin:.1rem 0 .6rem'},t('महिन्यातून एकदा backup फाईल काढून सुरक्षित ठेवा. फाईलमध्ये रुग्णांची पूर्ण माहिती असते, ती कोणाला पाठवू नका.','Take a backup file once a month and keep it safe. It holds full patient details; do not send it to anyone.')),
    h('div',{class:'row'},h('button',{class:'btn',onclick:async()=>download('va-clinic-backup-'+U.todayIST()+'.json',JSON.stringify(await db.exportAll()),'application/json')},t('Backup काढा','Download backup')),
      h('button',{class:'btn',onclick:()=>file.click()},t('Backup मधून आणा','Restore from backup')), file)));

  VA.x.setupExtra(m, viewSetup); VA.m.setupExtra(m);

  /* demo data */
  const demos = [...mem.P.values()].filter(p=>p.demo).length;
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('डेमो रुग्ण','Demo patients')),
    h('p',{class:'small muted',style:'margin:.1rem 0 .6rem'},t('ॲप कसे चालते ते पाहण्यासाठी काल्पनिक रुग्ण. खरे काम सुरू करण्याआधी काढून टाका.','Made-up patients for trying the app. Remove them before real work.')),
    demos ? h('button',{class:'btn danger',onclick:async()=>{ await removeDemo(); toast(t('डेमो रुग्ण काढले','Demo patients removed')); viewSetup(); }},t('डेमो रुग्ण काढा','Remove demo patients')+' ('+demos+')')
          : h('button',{class:'btn',onclick:async()=>{ await seedDemo(); toast(t('डेमो रुग्ण भरले','Demo patients added')); viewSetup(); }},t('डेमो रुग्ण भरा','Add demo patients'))));
  m.append(h('p',{class:'small muted'},t('नोंदी आधी या डिव्हाइसवर जतन होतात आणि लॉगिन असल्यास cloud ला जातात. डिव्हाइसला screen lock ठेवा.','Records are saved on this device first and go to the cloud when signed in. Keep a screen lock on the device.')));
}

/* ---------- demo data (clearly made up) ---------- */
async function seedDemo(){
  const today = U.todayIST(), yr = parseInt(today.slice(0,4),10);
  const P = [['डेमो रुग्ण एक','F',42,'डेमोगाव','वातपित्त'],['डेमो रुग्ण दोन','M',55,'नमुनापूर','कफ'],['डेमो रुग्ण तीन','F',31,'डेमोगाव','पित्त'],['डेमो रुग्ण चार','M',63,'उदाहरणवाडी','वात'],['डेमो रुग्ण पाच','F',27,'नमुनापूर','पित्तकफ']];
  const C = [['अम्लपित्त','आध्मान'],['संधिशूल','कटिशूल'],['त्वचाविकार','कंडू'],['मलावष्टंभ','अनिद्रा'],['केशपतन','दौर्बल्य']];
  const DX = [['अम्लपित्त','GERD'],['संधिवात','Osteoarthritis'],['विचर्चिका','Eczema'],['विबंध','Constipation'],['केशपात','Hair fall']];
  for(let i=0;i<P.length;i++){
    const p = await db.put('patients',{demo:true,name:P[i][0],sex:P[i][1],birth_year:yr-P[i][2],village:P[i][3],mobile:'',prakriti:P[i][4],research_consent:false,registered_on:addDays(today,-30)});
    const days = i<3 ? [-28,-14,0] : [-21,-7];
    for(let k=0;k<days.length;k++){
      if(days[k]===0 && i>1) continue;
      await db.put('visits',{demo:true,patient_id:p.id,visit_date:addDays(today,days[k]),complaints:C[i],complaint_note:'',exam:{prakriti:P[i][4],dosha:[P[i][4].slice(0,2)==='वा'?'वात':'पित्त'],agni:'मंद',koshtha:'मध्य'},vitals:{weight:String(62+i*4-k)},labs:i===0?[{name:'TSH',value:['8.4','6.1','4.2'][k],unit:'mIU/L'}]:[],status:'done',
        dx_ayur:DX[i][0],dx_modern:DX[i][1],rx:[{name:'डेमो चूर्ण मिश्रण '+(i+1),dose:'1-0-1',kala:'जेवणानंतर',anupana:'कोमट पाणी',days:'14'},{name:'डेमो वटी '+(i+1),dose:'1-1-1',kala:'जेवणानंतर',anupana:'पाणी',days:'14'}],
        pk_advice:i===1?'कटी बस्ति':'',advice:'डेमो पथ्य: हलका आहार, वेळेवर जेवण.',outcome:k?['बराच आराम','थोडा आराम','पूर्ण आराम'][(i+k)%3]:'',followup_date:addDays(today,days[k]+14),fee:k?'200':'300',fee_mode:i===3&&k===1?'due':(i%2?'upi':'cash')});
    }
    if(i===4) await db.put('visits',Object.assign(VA.blankVisit(p.id,today,true),{demo:true,status:'waiting'}));
    if(i===1){ const cid = db.uuid();
      for(let n=1;n<=3;n++) await db.put('pk',{demo:true,course_id:cid,patient_id:p.id,procedure:'कटी बस्ति',session_no:n,total:7,session_date:addDays(today,n-4),notes:'',fee:'400',fee_mode:'cash'}); }
  }
}
async function removeDemo(){
  for(const s of ['pk','visits','patients']) for(const r of await db.all(s)) if(r.demo && !r.deleted) await db.put(s,Object.assign({},r,{deleted:true}));
}

/* ---------- shell and start-up ---------- */
const ICON = {
  today:'<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>', pk:'<path d="M12 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9zM5 21h14"/>',
  reports:'<path d="M5 20V10M12 20V4M19 20v-7"/>', accounts:'<path d="M7 5h10M7 9h10M9.5 5c5 0 5 8 0 8H7l7 7"/>', setup:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'};
function shell(){
  const C = clinic();
  $('.top .name').replaceChildren(t('विष्णु आयुर्वेद ओपीडी','Vishnu Ayurved OPD'), h('small',null,C.doctor));
  const tabs = $('.tabs'); tabs.replaceChildren();
  [['today',t('ओपीडी','OPD')],['pk',t('पंचकर्म','Panchakarma')],['accounts',t('हिशोब','Accounts')],['reports',t('रिपोर्ट्स','Reports')],['setup',t('सेटअप','Setup')]].forEach(([v,label])=>{
    const b = h('button',{'data-v':v,'aria-current':state.view===v?'page':null,onclick:()=>go(v)}); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[v]+'</svg>'; b.append(h('span',null,label)); tabs.append(b); });
  document.documentElement.lang = U.lang;
  pill();
}
const $ = U.$;
function pill(){
  const e = $('#sync'); if(!e) return;
  const n = S.pending, label = {off:t('फक्त या डिव्हाइसवर','This device only'), signedout:t('लॉगिन करा','Sign in'), syncing:t('sync…','Syncing…'),
    idle: n ? '↑ '+n+t(' बाकी',' to upload') : '✓ '+t('cloud जतन','Saved to cloud'), offline:t('ऑफलाइन','Offline')+(n?' ('+n+')':''), error:t('sync अडले','Sync stopped')}[S.state];
  e.textContent = label; e.dataset.s = S.state;
}
VA.shell = shell;
VA.views.pk = viewPk; VA.views.reports = viewReports; VA.views.setup = viewSetup;

async function boot(){
  const root = document.documentElement, th = ls.get('va-theme'), sz = ls.get('va-size');
  if(th && th!=='auto') root.dataset.theme = th; if(sz) root.dataset.size = sz;
  try{ await mem.load(); }
  catch(e){ U.main().replaceChildren(h('div',{class:'banner'},t('या browser मध्ये डेटा साठवता येत नाही. Private/Incognito मोड बंद करून पुन्हा उघडा.','This browser cannot store data. Turn off private mode and reopen.'))); return; }
  if(VA.PREVIEW && ls.get('va-demo-v')!=='2'){        // preview: refresh the made-up patients when the demo set changes
    await removeDemo(); await seedDemo(); ls.set('va-demo-v','2');
    if(!VA.x.templates().length) await db.put('kv',{id:'templates',list:[{id:db.uuid(),name:'डेमो साचा',dx_ayur:'अम्लपित्त',dx_modern:'GERD',rx:[{name:'डेमो चूर्ण मिश्रण 1',dose:'1-0-1',kala:'जेवणानंतर',anupana:'कोमट पाणी',days:'14'},{name:'डेमो वटी 1',dose:'1-1-1',kala:'जेवणानंतर',anupana:'पाणी',days:'14'}],advice:'डेमो पथ्य: हलका आहार, वेळेवर जेवण.',pk_advice:'',inv_advised:'',followup_days:14}]});
  }
  shell(); VA.x.boot();
  $('#sync').addEventListener('click',()=>go('setup'));
  const ib = $('#install'), showInstall = ()=>{ ib.hidden = !(VA.install && VA.install.can() && !VA.install.installed()); ib.textContent = '⤓ '+t('Install करा','Install'); };
  ib.addEventListener('click',async()=>{ if(await VA.install.prompt()) toast(t('ॲप install झाले','App installed')); showInstall(); });
  window.addEventListener('va-install',()=>{ showInstall(); if(state.view==='setup' && !document.querySelector('.sheet')) viewSetup(); }); showInstall();
  window.addEventListener('va-sync',()=>{ pill(); });
  window.addEventListener('va-pulled',()=>{ shell(); if(state.view!=='visit' && !document.querySelector('.sheet')) VA.views[state.view](); });
  const start = {'#panchakarma':'pk','#accounts':'accounts','#reports':'reports','#clinic-setup':'setup'}[location.hash] || 'today';
  await go(start);
  window.addEventListener('hashchange',()=>{ const v = {'#today':'today','#panchakarma':'pk','#accounts':'accounts','#reports':'reports','#clinic-setup':'setup'}[location.hash]; if(v && v!==state.view) go(v); });
  window.addEventListener('beforeunload',e=>{ if(state.dirty){ e.preventDefault(); e.returnValue=''; } });
  S.run();
  if(!VA.PREVIEW && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
boot();
})();
