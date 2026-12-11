/* Vishnu Ayurved OPD — screens. Built for speed: search, tap, type little, save. */
(function(){
'use strict';
const VA = window.VA, db = VA.db, mem = VA.mem;
const ls = {get:k=>{try{return localStorage.getItem(k);}catch(e){return null;}}, set:(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}}, del:k=>{try{localStorage.removeItem(k);}catch(e){}}};
let lang = ls.get('va-lang') || 'mr';
const t = (mr,en)=> lang==='mr' ? mr : en;

/* ---------- small helpers ---------- */
function h(tag, attrs, ...kids){
  const e = document.createElement(tag);
  for(const k in (attrs||{})){
    const v = attrs[k];
    if(v==null || v===false) continue;
    if(k==='class') e.className = v;
    else if(k.slice(0,2)==='on') e.addEventListener(k.slice(2), v);
    else if(k==='value') e.value = v;
    else if(k==='checked') e.checked = !!v;
    else e.setAttribute(k, v===true ? '' : v);
  }
  for(const c of kids.flat(Infinity)){
    if(c==null || c===false || c==='') continue;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return e;
}
const $ = s=>document.querySelector(s);
const todayIST = ()=> new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dmy = d=> d ? String(d).slice(0,10).split('-').reverse().join('-') : '';
const addDays = (d,n)=>{ const x=new Date(d+'T00:00:00Z'); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
const daysBetween = (a,b)=> Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
const money = n=> '₹'+Number(n||0).toLocaleString('en-IN');
const num = v=>{ const n=parseFloat(v); return isFinite(n)?n:0; };
const SEX = {F:['स्त्री','Female'], M:['पुरुष','Male'], O:['इतर','Other']};
const sexLabel = s=> SEX[s] ? t(SEX[s][0],SEX[s][1]) : '';
const ageOf = (p,on)=> p.birth_year ? Math.max(0, parseInt((on||todayIST()).slice(0,4),10) - p.birth_year) : '';
const regLabel = p=> p.reg_no!=null ? 'VA-'+String(p.reg_no).padStart(5,'0') : t('नं. sync नंतर','No. after sync');
const MODES = {cash:['रोख','Cash'], upi:['UPI','UPI'], due:['बाकी','Pending']};

function toast(msg){
  document.querySelectorAll('.toast').forEach(x=>x.remove());
  const e = h('div',{class:'toast',role:'status'},msg); document.body.append(e);
  setTimeout(()=>e.remove(), 2600);
}
function sheet(build){
  const wrap = h('div',{class:'sheet'}), box = h('div',{role:'dialog','aria-modal':'true'});
  const close = ()=>wrap.remove();
  wrap.append(box); wrap.addEventListener('click',e=>{ if(e.target===wrap) close(); });
  build(box, close); document.body.append(wrap);
  const f = box.querySelector('[autofocus]'); if(f) f.focus();   // focus at once: a delayed focus can steal typing from another field
  return close;
}
function ask(message, okLabel, danger){
  return new Promise(res=>{
    sheet((box,close)=>{
      box.append(h('p',{style:'font-size:1.05rem;margin:.2rem 0 1rem'},message),
        h('div',{class:'row'},
          h('button',{class:'btn grow',onclick:()=>{close();res(false);}},t('नको','Cancel')),
          h('button',{class:'btn grow '+(danger?'danger':'primary'),autofocus:true,onclick:()=>{close();res(true);}},okLabel||t('होय','Yes'))));
    });
  });
}
function field(label, input, cls){ return h('label',{class:'f '+(cls||'')}, h('span',null,label), input); }
function datalist(id, name, seeds){
  let d = document.getElementById(id);
  if(!d){ d = h('datalist',{id}); document.body.append(d); }
  const vals = mem.top(name, 200); (seeds||[]).forEach(x=>{ if(!vals.includes(x)) vals.push(x); });
  d.replaceChildren(...vals.map(v=>h('option',{value:v})));
  return id;
}
function chipsOne(options, value, onpick){           // pick one (tap again to clear)
  const box = h('div',{class:'chips'});
  const draw = ()=> box.replaceChildren(...options.map(o=>{
    const [val,label] = Array.isArray(o) ? o : [o,o];
    return h('button',{type:'button',class:'chip','aria-pressed':String(value===val),onclick:()=>{ value = value===val ? '' : val; onpick(value); draw(); }},label);
  }));
  draw(); return box;
}
function download(name, text, mime){
  if(VA.PREVIEW){                                    // the preview frame cannot save files: show the text to copy
    return sheet((box,close)=>{
      const ta = h('textarea',{style:'min-height:40dvh;font-size:.8rem',readonly:true}); ta.value = text;
      box.append(h('h3',null,name), h('p',{class:'muted small'},t('Preview मध्ये फाईल सेव्ह होत नाही. खऱ्या ॲपमध्ये ही फाईल थेट डाउनलोड होते.','The preview cannot save files. In the real app this downloads directly.')), ta,
        h('div',{class:'row',style:'margin-top:.6rem'},
          h('button',{class:'btn grow',onclick:close},t('बंद','Close')),
          h('button',{class:'btn primary grow',onclick:()=>{ ta.select(); navigator.clipboard.writeText(text).then(()=>toast(t('कॉपी झाले','Copied')),()=>toast(t('निवडून कॉपी करा','Select and copy'))); }},t('कॉपी','Copy'))));
    });
  }
  const a = h('a',{href:URL.createObjectURL(new Blob([text],{type:mime||'text/plain'})),download:name});
  document.body.append(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500);
}
const csv = rows=> '﻿'+rows.map(r=>r.map(c=>{ let s = c==null?'':String(c); if(/^[=+\-@]/.test(s)) s="'"+s; return /[",\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s; }).join(',')).join('\r\n');

/* ---------- clinic settings (synced as one record) ---------- */
const CLINIC_DEFAULT = {id:'clinic',
  name:'विष्णु आयुर्वेद क्लिनिक आणि पंचकर्म सेंटर, उदगीर', doctor:'डॉ. विष्णुकांत आर. जाधव',
  quals:'BAMS, MD (Ayurved), Ph.D. Scholar', reg:'I-87907-A',
  address:'डॉल्फिन पुतळा, छत्रपती शाहू महाराज चौक, शेल्हाळ रोड, उदगीर', phone:'95183 55385',
  timings:'सकाळी ७ ते रात्री ९', fee_new:'', fee_follow:'', letterhead:'image'};
const clinic = ()=> Object.assign({}, CLINIC_DEFAULT, mem.kv.get('clinic')||{});

/* ---------- app state ---------- */
const state = {view:'today', entryDate:null, form:null, dirty:false};
try{ state.entryDate = sessionStorage.getItem('va-entry-date'); }catch(e){}
if(!state.entryDate || state.entryDate > todayIST()) state.entryDate = todayIST();
const setEntryDate = d=>{ state.entryDate = d && d<=todayIST() ? d : todayIST(); try{ sessionStorage.setItem('va-entry-date',state.entryDate); }catch(e){} };
const backdated = ()=> state.entryDate !== todayIST();
const main = ()=> $('main');

async function go(view, arg){
  if(state.dirty && view!=='visit'){
    if(!(await ask(t('ही भेट अजून जतन केलेली नाही. तशीच सोडायची?','This visit is not saved yet. Leave it?'), t('सोडा','Leave'), true))) return;
  }
  state.dirty = false; state.view = view;
  document.querySelectorAll('.tabs button').forEach(b=>{ if(b.dataset.v===view) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
  const hash = {today:'today', pk:'panchakarma', accounts:'accounts', reports:'reports', setup:'clinic-setup'}[view];
  if(hash && location.hash!=='#'+hash){ try{ history.replaceState(null,'','#'+hash); }catch(e){} }
  window.scrollTo(0,0);
  const el = main(); el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');      // each screen rises into place
  clearTimeout(go.t); go.t = setTimeout(()=>el.classList.remove('enter'),1100);
  await VA.views[view](arg);
  if(VA.m) VA.m.after();
}

/* ---------- patient search ---------- */
function searchPatients(q){
  const toks = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(!toks.length) return [];
  const out = [];
  for(const p of mem.P.values()){
    const hay = [p.name, p.mobile, p.village, p.old_reg_no, p.reg_no!=null?'va-'+String(p.reg_no).padStart(5,'0')+' '+p.reg_no:''].join(' ').toLowerCase();
    if(toks.every(k=>hay.includes(k))) out.push(p);
  }
  const last = p=> (mem.stat.get(p.id)||{}).last || '';
  return out.sort((a,b)=> last(b).localeCompare(last(a)) || a.name.localeCompare(b.name)).slice(0,40);
}
function patientLine(p){
  const st = mem.stat.get(p.id);
  return [ [ageOf(p)!==''?ageOf(p)+t(' वर्षे',' y'):'', sexLabel(p.sex)].filter(Boolean).join(' / '), p.village, p.mobile,
    st ? t('भेटी ','Visits ')+st.n+', '+t('शेवटची ','last ')+dmy(st.last) : t('नवीन','New') ].filter(Boolean).join(', ');
}

/* ---------- TODAY: search, register, the day's list ---------- */
async function viewToday(){
  const m = main(); m.replaceChildren();
  const today = todayIST();
  if(VA.PREVIEW) m.append(h('div',{class:'banner demo'},t('हा फक्त Preview आहे, काल्पनिक डेमो रुग्णांसह. खरे रुग्ण इथे नोंदवू नका; डेटा cloud ला जात नाही.','Preview only, with made-up demo patients. Do not enter real patients here; nothing goes to the cloud.')));
  const dateIn = h('input',{type:'date',value:state.entryDate,max:today,'aria-label':t('नोंदीची तारीख','Entry date'),onchange:e=>{ setEntryDate(e.target.value); viewToday(); }});
  m.append(h('div',{class:'day'},
    h('h2',{class:'grow'}, backdated() ? t('नोंदीची तारीख','Entry date') : t('आजची ओपीडी','Today’s OPD')),
    dateIn, backdated() && h('button',{class:'btn',onclick:()=>{ setEntryDate(today); viewToday(); }},t('आज','Today'))));
  if(backdated()) m.append(h('div',{class:'banner'},t('मागील तारखेच्या नोंदी चालू: ','Back-dated entry is on: '), h('b',null,dmy(state.entryDate)), t('. सर्व नवीन भेटी याच तारखेला जातील.','. All new visits go to this date.')));
  else if(VA.m){ const slot = h('div'); m.prepend(slot); VA.m.hero().then(e=>slot.replaceWith(e)).catch(()=>slot.remove()); }   // month at a glance; skipped while back-dating

  const results = h('div',{class:'card',hidden:true});
  const search = h('input',{class:'search',type:'search',placeholder:t('नाव, मोबाईल, गाव किंवा रजि. नं.','Name, mobile, village or reg. no.'),autocomplete:'off','aria-label':t('रुग्ण शोधा','Search patient'),
    oninput:()=>{
      const q = search.value, found = searchPatients(q);
      results.hidden = !q.trim();
      results.replaceChildren(
        ...found.map(p=>h('div',{class:'item-row'},h('button',{class:'item',onclick:()=>go('visit',{pid:p.id})},
          h('span',{class:'tok'},(p.name||'?').trim().slice(0,1)),
          h('span',{class:'grow'},h('b',null,p.name),h('span',{class:'muted small'},patientLine(p))),
          h('span',{class:'small muted'},p.reg_no!=null?regLabel(p):'')),
          h('button',{class:'btn q',onclick:async()=>{ if(await VA.x.enqueue(p.id)) viewToday(); }},t('रांगेत','Queue')))),
        !found.length && h('p',{class:'empty'},t('या नावाचा रुग्ण सापडला नाही.','No patient with this name.')),
        h('button',{class:'btn primary block',style:'margin-top:.6rem',onclick:()=>newPatient(q)},'＋ '+t('नवीन रुग्ण नोंदवा','Register new patient')));
    }});
  m.append(h('div',{class:'row',style:'margin-bottom:.8rem'}, h('div',{class:'grow'},search),
    h('button',{class:'btn primary',onclick:()=>newPatient(search.value)},'＋ '+t('नवीन','New'))), results);

  const visits = (await db.byIndex('visits','visit_date',IDBKeyRange.only(state.entryDate))).filter(v=>!v.deleted)
    .sort((a,b)=>(a.created_at||'').localeCompare(b.created_at||''));
  const pk = (await db.byIndex('pk','session_date',IDBKeyRange.only(state.entryDate))).filter(v=>!v.deleted);
  const paid = [...visits,...pk].filter(v=>v.fee_mode!=='due' && v.status!=='waiting').reduce((s,v)=>s+num(v.fee),0);
  const due  = [...visits,...pk].filter(v=>v.fee_mode==='due' && v.status!=='waiting').reduce((s,v)=>s+num(v.fee),0);
  const isNew = v=> (mem.stat.get(v.patient_id)||{}).first === v.visit_date;
  const waiting = visits.filter(v=>v.status==='waiting'), done = visits.filter(v=>v.status!=='waiting');
  m.append(h('div',{class:'tiles'},
    h('div',{class:'tile'},h('b',null,visits.length),h('span',null,t('एकूण रुग्ण','Patients'))),
    h('div',{class:'tile'},h('b',null,visits.filter(isNew).length),h('span',null,t('नवीन','New'))),
    waiting.length>0 && h('div',{class:'tile'},h('b',null,waiting.length),h('span',null,t('रांगेत','Waiting'))),
    h('div',{class:'tile'},h('b',null,pk.length),h('span',null,t('पंचकर्म सत्रे','Panchakarma'))),
    h('div',{class:'tile'},h('b',null,money(paid)),h('span',null,t('जमा','Collected'))),
    due>0 && h('div',{class:'tile'},h('b',{class:'due'},money(due)),h('span',null,t('बाकी','Pending')))));
  const rowOf = v=>{
    const p = mem.P.get(v.patient_id) || {name:'?'}, wait = v.status==='waiting';
    return h('button',{class:'item',onclick:()=>go('visit',{pid:v.patient_id,vid:v.id})},
      h('span',{class:'tok'},visits.indexOf(v)+1),
      h('span',{class:'grow'},h('b',null,p.name),h('span',{class:'muted small'},[isNew(v)?t('नवीन','New'):t('जुना','Follow-up'), wait ? [[ageOf(p)!==''?ageOf(p)+t(' वर्षे',' y'):'',sexLabel(p.sex)].filter(Boolean).join(' / '),p.village].filter(Boolean).join(', ') : v.dx_ayur||v.dx_modern||(v.complaints||[]).join(', ')].filter(Boolean).join(', '))),
      wait ? h('span',{class:'small'},t('तपासा','Open')+' ›') : h('span',{class:'amt '+(v.fee_mode==='due'?'due':'')}, v.fee!==''&&v.fee!=null ? money(v.fee) : ''));
  };
  if(waiting.length) m.append(h('div',{class:'card queue'},h('h3',{style:'margin-bottom:.3rem'},t('रांगेत','Waiting')+' ('+waiting.length+')'),h('div',{class:'list'},waiting.map(rowOf))));
  m.append(h('div',{class:'card'},
    h('h3',{style:'margin-bottom:.3rem'},dmy(state.entryDate)+' '+t('च्या भेटी','visits')+(waiting.length?' ('+done.length+')':'')),
    done.length ? h('div',{class:'list'},done.map(rowOf))
      : h('p',{class:'empty'},waiting.length ? t('रांगेतील रुग्ण उघडून तपासणी नोंदवा.','Open a waiting patient to record the visit.') : t('अजून नोंद नाही. वर रुग्ण शोधा किंवा नवीन नोंदवा.','Nothing yet. Search a patient above or register a new one.'))));

  const dueFollow = await followupsDue(today);
  if(dueFollow.length && !backdated()) m.append(h('div',{class:'card'},
    h('h3',{style:'margin-bottom:.3rem'},t('फॉलो-अप येणे बाकी','Follow-ups due')+' ('+dueFollow.length+')'),
    h('div',{class:'list'},dueFollow.slice(0,12).map(f=>h('div',{class:'item-row'},h('button',{class:'item',onclick:()=>go('visit',{pid:f.p.id})},
      h('span',{class:'grow'},h('b',null,f.p.name),h('span',{class:'muted small'},[f.p.mobile,f.v.dx_ayur||f.v.dx_modern].filter(Boolean).join(', '))),
      h('span',{class:'small '+(f.v.followup_date<today?'due':'muted')},dmy(f.v.followup_date))), VA.x.waReminder(f.p,f.v.followup_date))))));
  if(window.matchMedia('(min-width:900px)').matches) search.focus();
}
/* follow-ups whose date has come and who have not visited since */
async function followupsDue(upto){
  const from = addDays(upto,-60);
  const vs = (await db.byIndex('visits','visit_date',IDBKeyRange.bound(addDays(from,-90),upto))).filter(v=>!v.deleted && v.followup_date && v.followup_date>=from && v.followup_date<=upto);
  const out = [];
  for(const v of vs){
    const p = mem.P.get(v.patient_id), st = mem.stat.get(v.patient_id);
    if(p && st && st.last<=v.visit_date) out.push({p,v});
  }
  return out.sort((a,b)=>a.v.followup_date.localeCompare(b.v.followup_date));
}

/* ---------- register a new patient (five fields, then straight to the visit) ---------- */
function newPatient(prefill, existing, onDone){
  const p = existing ? Object.assign({},existing) : {name:'', sex:'', village:'', mobile:'', old_reg_no:'', research_consent:false};
  const typed = (prefill||'').trim();
  if(!existing){ if(/^\d{6,}$/.test(typed)) p.mobile = typed; else p.name = typed; }
  sheet((box,close)=>{
    const name = h('input',{value:p.name,autofocus:true,autocomplete:'off',maxlength:100});
    const age = h('input',{type:'number',inputmode:'numeric',min:0,max:120,value:existing?ageOf(p,state.entryDate):''});
    const village = h('input',{value:p.village||'',list:datalist('dl-village','village'),autocomplete:'off',maxlength:80});
    const mobile = h('input',{type:'tel',inputmode:'numeric',maxlength:10,value:p.mobile||'',autocomplete:'off'});
    const oldreg = h('input',{value:p.old_reg_no||'',maxlength:30,autocomplete:'off'});
    const nowa = h('input',{type:'checkbox',checked:p.no_wa});
    const allergy = h('input',{value:p.allergies||'',maxlength:200,autocomplete:'off'}), pasthx = h('input',{value:p.history||'',maxlength:300,autocomplete:'off'});
    const dup = h('div');
    const checkDup = ()=>{
      const n = name.value.trim().toLowerCase(), mob = mobile.value.trim(); dup.replaceChildren();
      if(n.length<3 || existing) return;
      const same = [...mem.P.values()].filter(x=> (x.name||'').trim().toLowerCase()===n && ((mob && x.mobile===mob) || (!mob && (x.village||'')===village.value.trim()) || (mob && !x.mobile))).slice(0,3);
      if(same.length) dup.append(h('div',{class:'banner'},t('या नावाचा रुग्ण आधीच आहे. तोच असेल तर निवडा:','A patient with this name exists. Pick it if it is the same person:'),
        same.map(x=>h('button',{class:'item',onclick:()=>{ close(); go('visit',{pid:x.id}); }},h('span',{class:'grow'},h('b',null,x.name),h('span',{class:'muted small'},patientLine(x)))))));
    };
    name.addEventListener('blur',checkDup); mobile.addEventListener('blur',checkDup);
    const save = async (queue)=>{
      const nm = name.value.trim().replace(/\s+/g,' ');
      if(!nm){ name.focus(); return toast(t('नाव लिहा','Enter the name')); }
      if(mobile.value && !/^\d{10}$/.test(mobile.value.trim())){ mobile.focus(); return toast(t('मोबाईल १० अंकी हवा (किंवा रिकामा ठेवा)','Mobile must be 10 digits (or leave it empty)')); }
      p.name = nm; p.village = village.value.trim(); p.mobile = mobile.value.trim(); p.old_reg_no = oldreg.value.trim();
      p.no_wa = nowa.checked; p.allergies = allergy.value.trim(); p.history = pasthx.value.trim();
      const a = parseInt(age.value,10);
      p.birth_year = isFinite(a) ? parseInt(state.entryDate.slice(0,4),10) - a : (p.birth_year||null);
      if(!existing) p.registered_on = state.entryDate;
      const saved = await db.put('patients',p);
      close(); toast(existing ? t('रुग्णाची माहिती बदलली','Patient details updated') : t('रुग्ण नोंदवला','Patient registered'));
      if(onDone) onDone(saved); else if(queue===true){ await VA.x.enqueue(saved.id); VA.views.today(); } else go('visit',{pid:saved.id});
    };
    box.append(h('h2',{style:'margin-bottom:.7rem'},existing?t('रुग्णाची माहिती','Patient details'):t('नवीन रुग्ण','New patient')),
      dup,
      field(t('पूर्ण नाव','Full name')+' *',name),
      h('div',{class:'grid tight'}, field(t('वय (वर्षे)','Age (years)'),age), field(t('गाव','Village'),village), field(t('मोबाईल (ऐच्छिक)','Mobile (optional)'),mobile)),
      h('span',{class:'small muted'},t('लिंग','Sex')), chipsOne(Object.keys(SEX).map(k=>[k,sexLabel(k)]), p.sex, v=>{ p.sex=v; }),
      h('details',{open:!!(p.old_reg_no||p.allergies||p.history)||backdated()}, h('summary',{class:'small muted',style:'cursor:pointer;margin:.3rem 0 .5rem'},t('अधिक: ॲलर्जी, पूर्व व्याधी, जुना नंबर','More: allergies, past illness, old number')),
        field(t('ॲलर्जी / असात्म्य','Allergies'),allergy), field(t('पूर्व व्याधी व चालू औषधे','Past illness and current medicines'),pasthx), field(t('जुन्या रजिस्टरचा नंबर','Old register number'),oldreg),
        h('label',{class:'row',style:'margin:.2rem 0 .6rem;gap:.6rem'},nowa,h('span',{class:'grow small'},t('या रुग्णाला WhatsApp संदेश पाठवू नका','Do not send WhatsApp messages to this patient')))),
      h('div',{class:'row'},
        h('button',{class:'btn grow',onclick:close},t('रद्द','Cancel')),
        !existing && h('button',{class:'btn grow',onclick:()=>save(true)},t('नोंदवा, रांगेत घ्या','Register, add to queue')),
        h('button',{class:'btn primary grow',onclick:()=>save(false)},existing?t('बदल जतन करा','Save changes'):t('नोंदवा आणि तपासणी सुरू करा','Register and start visit'))));
    box.addEventListener('keydown',e=>{ if(e.key==='Enter' && e.target.tagName==='INPUT' && e.target.type!=='checkbox'){ e.preventDefault(); save(false); } });
  });
}
VA.views = {today:viewToday};
VA.ui = {h,t,$,go,toast,sheet,ask,field,datalist,chipsOne,download,csv,clinic,state,todayIST,dmy,addDays,daysBetween,money,num,sexLabel,ageOf,regLabel,MODES,SEX,setEntryDate,backdated,main,newPatient,patientLine,searchPatients,followupsDue,ls,
  get lang(){return lang;}, setLang(l){ lang=l; ls.set('va-lang',l); }};
})();
