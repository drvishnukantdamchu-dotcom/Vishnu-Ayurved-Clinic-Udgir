/* The visit screen: one page from complaints to fee, and the A4 prescription. */
(function(){
'use strict';
const VA = window.VA, db = VA.db, mem = VA.mem, U = VA.ui;
const {h,t,go,toast,ask,field,datalist,chipsOne,clinic,state,dmy,addDays,money,sexLabel,ageOf,regLabel,MODES,ls} = U;

const SEED = {
  complaints:['अम्लपित्त','मलावष्टंभ','अग्निमांद्य','आध्मान','संधिशूल','कटिशूल','शिरःशूल','कास','श्वास','प्रतिश्याय','ज्वर','त्वचाविकार','कंडू','केशपतन','अनिद्रा','दौर्बल्य','स्थौल्य'],
  dose:['1-0-1','1-1-1','0-0-1','1-0-0','2-0-2','2-2-2'],
  kala:['जेवणानंतर','जेवणापूर्वी','सकाळी उपाशीपोटी','रात्री झोपताना','जेवणाच्या मध्ये'],
  anupana:['कोमट पाणी','पाणी','मध','दूध','तूप','ताक'],
  proc:['अभ्यंग','स्वेदन','शिरोधारा','नस्य','वमन','विरेचन','बस्ति','कटी बस्ति','जानु बस्ति','ग्रीवा बस्ति','पत्रपिंड स्वेद','षष्टिकशाली पिंडस्वेद','उद्वर्तन','रक्तमोक्षण']
};
VA.SEED = SEED;
const OUTCOME = ['पूर्ण आराम','बराच आराम','थोडा आराम','तसेच आहे','वाढले'];
const PRAKRITI = ['वात','पित्त','कफ','वातपित्त','पित्तकफ','वातकफ','सम'];

function blankVisit(pid, date, isFollow){
  const C = clinic();
  return {patient_id:pid, visit_date:date, complaints:[], complaint_note:'', exam:{dosha:[]}, vitals:{}, dx_ayur:'', dx_modern:'',
    rx:[], pk_advice:'', advice:'', outcome:'', followup_date:'', fee:isFollow?C.fee_follow:C.fee_new, fee_mode:'cash'};
}
function summary(v){                                        // short read-only view of a past visit
  const rx = (v.rx||[]).filter(r=>r.name);
  return h('div',{class:'hist'},
    h('p',null,h('b',null,dmy(v.visit_date)), v.outcome ? ', '+v.outcome : ''),
    (v.complaints||[]).length>0 && h('p',null,t('तक्रारी: ','Complaints: '),v.complaints.join(', '), v.complaint_note?' ('+v.complaint_note+')':''),
    (v.dx_ayur||v.dx_modern) && h('p',null,t('निदान: ','Diagnosis: '),[v.dx_ayur,v.dx_modern].filter(Boolean).join(' / ')),
    rx.map(r=>h('p',null,'• '+[r.name,r.dose,r.kala,r.anupana,r.days?r.days+t(' दिवस',' days'):''].filter(Boolean).join(', '))),
    v.pk_advice && h('p',null,t('पंचकर्म: ','Panchakarma: '),v.pk_advice),
    v.advice && h('p',{class:'muted'},v.advice));
}

async function viewVisit(arg){
  const p = mem.P.get(arg.pid);
  if(!p) return go('today');
  const m = U.main(); m.replaceChildren();
  const all = (await db.byIndex('visits','patient_id',IDBKeyRange.only(p.id))).filter(v=>!v.deleted)
    .sort((a,b)=> b.visit_date.localeCompare(a.visit_date) || (b.created_at||'').localeCompare(a.created_at||''));
  const pks = (await db.byIndex('pk','patient_id',IDBKeyRange.only(p.id))).filter(v=>!v.deleted).sort((a,b)=>b.session_date.localeCompare(a.session_date));
  let v = arg.vid ? all.find(x=>x.id===arg.vid) : all.find(x=>x.visit_date===state.entryDate);
  const existing = !!v, editing = existing && v.status!=='waiting';   // a waiting entry is still being written for the first time
  const history = all.filter(x=>!v || x.id!==v.id);
  if(!v){
    v = blankVisit(p.id, state.entryDate, history.length>0);
    try{ const d = JSON.parse(ls.get('va-draft')||'null');
      if(d && d.pid===p.id && d.date===state.entryDate && !d.vid){ v = Object.assign(v,d.v); state.dirty = true; toast(t('अपूर्ण नोंद परत आणली','Unsaved entry restored')); } }catch(e){}
  } else { v = JSON.parse(JSON.stringify(v));
    if(!editing){ try{ const d = JSON.parse(ls.get('va-draft')||'null');
      if(d && d.vid===v.id){ Object.assign(v,d.v); state.dirty = true; toast(t('अपूर्ण नोंद परत आणली','Unsaved entry restored')); } }catch(e){} }
  }
  v.complaints = v.complaints||[]; v.exam = v.exam||{}; v.exam.dosha = v.exam.dosha||[]; v.vitals = v.vitals||{}; v.rx = v.rx||[];
  if(!v.exam.prakriti && p.prakriti) v.exam.prakriti = p.prakriti;
  state.form = {vid:v.id};
  let draftTimer;
  const touch = ()=>{ state.dirty = true; clearTimeout(draftTimer);
    draftTimer = setTimeout(()=>{ if(!editing && state.dirty) ls.set('va-draft',JSON.stringify({pid:p.id,date:state.entryDate,vid:v.id||null,v})); },600); };
  const bind = (obj,key,attrs)=> h('input',Object.assign({value:obj[key]==null?'':obj[key],autocomplete:'off',oninput:e=>{ obj[key]=e.target.value; }},attrs||{}));

  /* patient header */
  const visitDate = h('input',{type:'date',value:v.visit_date,max:U.todayIST(),style:'width:auto;min-height:40px;background:rgba(255,255,255,.1);color:#fff;border-color:rgba(240,213,138,.5)','aria-label':t('भेटीची तारीख','Visit date'),
    onchange:e=>{ if(e.target.value){ v.visit_date = e.target.value; touch(); } }});
  const phead = h('div',{class:'phead'}); m.append(phead);
  const drawHead = ()=>{ const q = mem.P.get(p.id) || p; phead.replaceChildren(
    h('div',{class:'row'},
      h('div',{class:'grow'},h('h2',null,q.name),
        h('div',{class:'muted small'},[[ageOf(q,v.visit_date)!==''?ageOf(q,v.visit_date)+t(' वर्षे',' y'):'',sexLabel(q.sex)].filter(Boolean).join(' / '),q.village,q.mobile,regLabel(q),q.old_reg_no?t('जुना नं. ','Old no. ')+q.old_reg_no:''].filter(Boolean).join(', '))),
      h('button',{class:'btn',onclick:()=>U.newPatient('',q,drawHead)},t('माहिती बदला','Edit details'))),
    h('div',{class:'row',style:'margin-top:.5rem'},
      h('span',{class:'small'},history.length ? t('फॉलो-अप, आधीच्या भेटी: ','Follow-up, earlier visits: ')+history.length : t('पहिली भेट','First visit')),
      h('span',{class:'grow'}), visitDate),
    /^\d{10}$/.test(q.mobile||'') && h('div',{class:'row',style:'margin-top:.5rem'},h('a',{class:'btn',href:'https://wa.me/91'+q.mobile,target:'_blank',rel:'noopener'},'WhatsApp'),h('a',{class:'btn',href:'tel:+91'+q.mobile},t('फोन करा','Call')+' '+q.mobile)),
    (q.allergies||q.history) && h('div',{class:'alert'}, q.allergies && [h('b',null,t('ॲलर्जी: ','Allergy: ')),q.allergies,'  '], q.history && [h('b',null,t('पूर्व व्याधी: ','Past illness: ')),q.history])); };
  drawHead();

  const left = h('div'), right = h('div');
  m.append(h('div',{class:'two'},left,right));

  /* history: beside the form on wide screens, folded above it on phones */
  if(history.length || pks.length || (p.consents||[]).length){
    const body = [history.slice(0,4).map(summary),
      history.length>4 && h('details',null,h('summary',{class:'small muted',style:'cursor:pointer'},t('आणखी ','More: ')+(history.length-4)),history.slice(4).map(summary)),
      pks.length>0 && h('div',{class:'hist'},h('p',null,h('b',null,t('पंचकर्म सत्रे','Panchakarma sessions'))),
        pks.slice(0,12).map(s=>h('p',null,'• '+dmy(s.session_date)+', '+s.procedure+(s.session_no?' '+s.session_no+(s.total?'/'+s.total:''):'')))),
      VA.x.trends(all), VA.m.consentHist(p)];
    const wide = window.matchMedia('(min-width:900px)').matches;
    (wide?right:left).append(h('details',{class:'card',open:wide},h('summary',null,t('मागील भेटी','Earlier visits')+' ('+history.length+')'),body));
  }

  /* how the last treatment worked + copy last prescription */
  if(history.length){
    const last = history[0];
    left.append(h('div',{class:'card sec'},
      h('h3',null,t('मागील उपचाराचा परिणाम (उपशय)','Result of last treatment')),
      chipsOne(OUTCOME, v.outcome, x=>{ v.outcome=x; touch(); }),
      (last.rx||[]).length>0 && h('button',{class:'btn',onclick:()=>{
        v.rx = JSON.parse(JSON.stringify(last.rx)); if(!v.dx_ayur) v.dx_ayur = last.dx_ayur||''; if(!v.dx_modern) v.dx_modern = last.dx_modern||'';
        if(!v.advice) v.advice = last.advice||''; if(!v.complaints.length) v.complaints = (last.complaints||[]).slice();
        touch(); drawRx(); drawComplaints(); dxA.value = v.dx_ayur; dxM.value = v.dx_modern; advice.value = v.advice;
        toast(t('मागील चिकित्सा कॉपी झाली. हवे ते बदला.','Last prescription copied. Change what you need.'));
      }},'⟲ '+t('मागील चिकित्सा कॉपी करा','Copy last prescription')+' ('+dmy(last.visit_date)+')')));
  }

  /* complaints */
  const cSel = h('div',{class:'chips'}), cSug = h('div',{class:'chips'});
  const cIn = h('input',{placeholder:t('तक्रार लिहा, Enter दाबा','Type a complaint, press Enter'),autocomplete:'off',enterkeyhint:'done',
    oninput:()=>drawComplaints(), onkeydown:e=>{ if(e.key==='Enter' || e.key===','){ e.preventDefault(); addC(cIn.value); } }});
  const addC = x=>{ x=(x||'').trim().replace(/,$/,''); if(x && !v.complaints.includes(x)){ v.complaints.push(x); touch(); } cIn.value=''; drawComplaints(); };
  function drawComplaints(){
    cSel.replaceChildren(...v.complaints.map(c=>h('button',{type:'button',class:'chip sel',title:t('काढा','Remove'),onclick:()=>{ v.complaints = v.complaints.filter(x=>x!==c); touch(); drawComplaints(); }},c)));
    const q = cIn.value.trim().toLowerCase(), pool = mem.top('complaints',40); SEED.complaints.forEach(x=>{ if(!pool.includes(x)) pool.push(x); });
    cSug.replaceChildren(...pool.filter(x=>!v.complaints.includes(x) && (!q || x.toLowerCase().includes(q))).slice(0,14)
      .map(c=>h('button',{type:'button',class:'chip',onclick:()=>addC(c)},c)));
  }
  drawComplaints();
  left.append(h('div',{class:'card sec'},h('h3',null,t('तक्रारी','Complaints')),cSel,h('div',{class:'row'},h('div',{class:'grow'},cIn),VA.x.mic(s=>s.split(/,| आणि | and /).forEach(addC))),cSug,
    field(t('कालावधी / टीप','Duration / note'),bind(v,'complaint_note',{maxlength:200}))));

  /* Ayurvedic examination: folded unless it has data */
  const ex = v.exam, vt = v.vitals;
  const hasExam = Object.keys(ex).some(k=>k!=='prakriti' && k!=='dosha' && ex[k]) || ex.dosha.length || Object.values(vt).some(Boolean) || (v.labs||[]).length>0;
  const doshaBox = h('div',{class:'chips'});
  const drawDosha = ()=> doshaBox.replaceChildren(...['वात','पित्त','कफ'].map(d=>h('button',{type:'button',class:'chip','aria-pressed':String(ex.dosha.includes(d)),
    onclick:()=>{ ex.dosha = ex.dosha.includes(d) ? ex.dosha.filter(x=>x!==d) : ex.dosha.concat(d); touch(); drawDosha(); }},d)));
  drawDosha();
  const lab = x=>h('span',{class:'small muted'},x);
  left.append(h('details',{class:'card',open:hasExam},h('summary',null,t('आयुर्वेदीय परीक्षण व vitals','Ayurvedic examination and vitals')),
    lab(t('प्रकृती','Prakriti')), chipsOne(PRAKRITI, ex.prakriti||'', x=>{ ex.prakriti=x; touch(); }),
    lab(t('दोष दुष्टी','Dosha involved')), doshaBox,
    lab(t('अग्नि','Agni')), chipsOne(['सम','मंद','तीक्ष्ण','विषम'], ex.agni||'', x=>{ ex.agni=x; touch(); }),
    lab(t('कोष्ठ','Koshtha')), chipsOne(['मृदु','मध्य','क्रूर'], ex.koshtha||'', x=>{ ex.koshtha=x; touch(); }),
    lab(t('जिव्हा','Jihva')), chipsOne(['निराम','साम'], ex.jihva||'', x=>{ ex.jihva=x; touch(); }),
    h('div',{class:'grid tight'},
      field(t('नाडी','Nadi'),bind(ex,'nadi',{list:datalist('dl-nadi','nadi')})),
      field(t('मल','Mala'),bind(ex,'mala')), field(t('मूत्र','Mutra'),bind(ex,'mutra')), field(t('निद्रा','Nidra'),bind(ex,'nidra')),
      field(t('वजन (kg)','Weight (kg)'),bind(vt,'weight',{inputmode:'decimal'})), field('BP',bind(vt,'bp',{placeholder:'120/80'})),
      field(t('नाडी गती','Pulse'),bind(vt,'pulse',{inputmode:'numeric'})), field(t('शर्करा / इतर','Sugar / other'),bind(vt,'other'))),
    lab(t('तपासण्यांचे रिपोर्ट (Lab)','Lab values')), VA.x.labsEditor(v,history,touch)));

  /* diagnosis */
  const dxA = bind(v,'dx_ayur',{list:datalist('dl-dxa','dx_ayur'),maxlength:160});
  const dxM = bind(v,'dx_modern',{list:datalist('dl-dxm','dx_modern'),maxlength:160});
  left.append(h('div',{class:'card sec'},h('h3',null,t('निदान','Diagnosis')),
    h('div',{class:'grid'},field(t('आयुर्वेदीय निदान','Ayurvedic diagnosis'),dxA),field(t('आधुनिक निदान','Modern diagnosis'),dxM))));

  /* prescription: free text, with your own past entries offered as you type */
  datalist('dl-rx','rx'); datalist('dl-dose','dose',SEED.dose); datalist('dl-kala','kala',SEED.kala); datalist('dl-anupana','anupana',SEED.anupana);
  const rxBox = h('div');
  function drawRx(focusLast){
    if(!v.rx.length) v.rx.push({name:'',dose:'',kala:'',anupana:'',days:''});
    rxBox.replaceChildren(...v.rx.map((r,i)=>{
      const dose = bind(r,'dose',{list:'dl-dose',placeholder:t('मात्रा','Dose'),'aria-label':t('मात्रा','Dose')});
      const kala = bind(r,'kala',{list:'dl-kala',placeholder:t('काल','When'),'aria-label':t('काल','When')});
      const anu = bind(r,'anupana',{list:'dl-anupana',placeholder:t('अनुपान','Anupana'),'aria-label':t('अनुपान','Anupana')});
      const days = bind(r,'days',{inputmode:'numeric',placeholder:t('दिवस','Days'),'aria-label':t('दिवस','Days'),
        onkeydown:e=>{ if(e.key==='Enter'){ e.preventDefault(); if(i===v.rx.length-1){ v.rx.push({name:'',dose:'',kala:'',anupana:'',days:''}); drawRx(true); } } }});
      const name = bind(r,'name',{class:'nm',list:'dl-rx',placeholder:(i+1)+'. '+t('औषध किंवा मिश्रण','Medicine or mixture'),'aria-label':t('औषध','Medicine'),maxlength:300,
        onchange:()=>{ const was = mem.rxLast.get(r.name.trim());         // same medicine as before: fill it the way you wrote it last time
          if(was && !r.dose && !r.kala && !r.anupana && !r.days){ Object.assign(r,{dose:was.dose,kala:was.kala,anupana:was.anupana,days:was.days}); dose.value=r.dose; kala.value=r.kala; anu.value=r.anupana; days.value=r.days; } }});
      return h('div',{class:'rx'},name,dose,kala,anu,days,
        h('button',{type:'button',class:'del','aria-label':t('ही ओळ काढा','Remove this line'),onclick:()=>{ v.rx.splice(i,1); touch(); drawRx(); }},'✕'));
    }));
    if(focusLast){ const f = rxBox.querySelectorAll('.nm'); f[f.length-1].focus(); }
  }
  drawRx();
  const tpl = VA.x.templateBar(v,()=>{ touch(); drawRx(); dxA.value = v.dx_ayur; dxM.value = v.dx_modern; advice.value = v.advice||''; pkIn.value = v.pk_advice||''; invIn.value = v.inv_advised||''; fDate.value = v.followup_date||''; });
  left.append(h('div',{class:'card sec'},h('h3',null,t('चिकित्सा','Prescription')),tpl.el,rxBox,
    h('div',{class:'row'},
      h('button',{class:'btn',onclick:()=>{ v.rx.push({name:'',dose:'',kala:'',anupana:'',days:''}); touch(); drawRx(true); }},'＋ '+t('औषध जोडा','Add medicine')),
      h('button',{class:'btn ghost',onclick:async()=>{ if(await VA.x.saveTemplate(v)) tpl.draw(); }},t('साचा म्हणून जतन करा','Save as template')))));

  /* panchakarma advice, pathya, follow-up */
  const advice = h('textarea',{rows:2,maxlength:1500,oninput:e=>{ v.advice=e.target.value; }}); advice.value = v.advice||'';
  const adviceChips = mem.top('advice',5).filter(a=>a!==v.advice);
  const fDate = h('input',{type:'date',value:v.followup_date||'',min:v.visit_date,onchange:e=>{ v.followup_date=e.target.value; touch(); }});
  const pkIn = bind(v,'pk_advice',{list:datalist('dl-proc','proc',SEED.proc),maxlength:200}), invIn = bind(v,'inv_advised',{list:datalist('dl-inv','inv'),maxlength:240});
  left.append(h('div',{class:'card sec'},
    field(t('पंचकर्म सल्ला','Panchakarma advised'),pkIn),
    field(t('सुचवलेल्या तपासण्या','Investigations advised'),invIn),
    h('div',{class:'row',style:'align-items:flex-end'},h('div',{class:'grow'},field(t('पथ्यापथ्य / सल्ला','Pathya-apathya / advice'),advice)),VA.x.mic(s=>{ v.advice = advice.value = (advice.value?advice.value+' ':'')+s; touch(); })),
    adviceChips.length>0 && h('div',{class:'chips'},adviceChips.map(a=>h('button',{type:'button',class:'chip',title:a,onclick:()=>{ v.advice = advice.value = (advice.value?advice.value+'\n':'')+a; touch(); }},a.length>34?a.slice(0,34)+'…':a))),
    h('span',{class:'small muted'},t('पुढील भेट','Next visit')),
    h('div',{class:'chips'},[5,7,10,15,30].map(n=>h('button',{type:'button',class:'chip',onclick:()=>{ v.followup_date = fDate.value = addDays(v.visit_date,n); touch(); }},n+t(' दिवस',' days')))),
    fDate));

  /* fee */
  left.append(h('div',{class:'card sec'},h('h3',null,t('फी','Fee')),
    h('div',{class:'row'},h('div',{style:'width:140px'},bind(v,'fee',{inputmode:'decimal',placeholder:'₹','aria-label':t('फी रक्कम','Fee amount')})),
      h('div',{class:'grow'},chipsOne(Object.keys(MODES).map(k=>[k,t(MODES[k][0],MODES[k][1])]), v.fee_mode||'cash', x=>{ v.fee_mode=x||'cash'; touch(); })))));

  /* save */
  const save = async (print)=>{
    v.rx = v.rx.map(r=>({name:(r.name||'').trim(),dose:(r.dose||'').trim(),kala:(r.kala||'').trim(),anupana:(r.anupana||'').trim(),days:String(r.days||'').trim()})).filter(r=>r.name);
    if(cIn.value.trim()) addC(cIn.value);
    if(v.fee!=='' && v.fee!=null && !/^\d+(\.\d{1,2})?$/.test(String(v.fee).trim())){ toast(t('फी फक्त आकड्यात लिहा','Enter the fee as a number')); return; }
    v.fee = String(v.fee==null?'':v.fee).trim(); v.status = 'done';
    v.labs = (v.labs||[]).map(l=>({name:(l.name||'').trim(),value:String(l.value||'').trim(),unit:(l.unit||'').trim()})).filter(l=>l.name && l.value);
    const saved = await db.put('visits',v);
    const pNow = mem.P.get(p.id) || p;
    if(ex.prakriti && ex.prakriti!==pNow.prakriti) await db.put('patients',Object.assign({},pNow,{prakriti:ex.prakriti}));
    ls.del('va-draft'); state.dirty = false; state.form = null;
    toast(t('भेट जतन झाली','Visit saved')); if(VA.m) VA.m.burst();
    if(print) openRx(mem.P.get(p.id), saved, ()=>go('today')); else go('today');
  };
  state.form.save = save;
  left.append(h('p',null,h('button',{class:'btn',onclick:()=>VA.x.certSheet(mem.P.get(p.id)||p,v,c=>{ v.certs = (v.certs||[]).concat(c); touch(); })},t('प्रमाणपत्र / संदर्भ पत्र','Certificate / referral letter')),' ',
    h('button',{class:'btn',onclick:()=>VA.m.consentSheet(mem.P.get(p.id)||p,{proc:VA.m.procKey(v.pk_advice)})},t('संमतीपत्र','Consent form'))));
  left.append(h('div',{class:'savebar'},
    h('button',{class:'btn',onclick:()=>go('today')},t('मागे','Back')),
    h('button',{class:'btn primary',onclick:()=>save(false)},t('जतन करा','Save')),
    h('button',{class:'btn primary',onclick:()=>save(true)},t('जतन + A4 प्रिंट','Save + A4 print'))));
  if(existing) left.append(h('p',{class:'right'},h('button',{class:'btn ghost danger',style:'border:0',onclick:async()=>{
    if(!(await ask(t('ही भेट हटवायची? हे परत आणता येणार नाही.','Delete this visit? This cannot be undone.'),t('हटवा','Delete'),true))) return;
    await db.put('visits',Object.assign({},v,{deleted:true})); state.dirty=false; toast(t('भेट हटवली','Visit deleted')); go('today');
  }},t('ही भेट हटवा','Delete this visit'))));
  left.addEventListener('input',touch);
}

/* ---------- A4 prescription ---------- */
function rxSheet(p, v, C){
  const rx = (v.rx||[]).filter(r=>r.name), vt = v.vitals||{};
  const cell = (label,val)=> h('div',null,h('span',{class:'lbl'},label+': '),val||'');
  const head = C.letterhead==='blank' ? h('div',{class:'blank'}) :
    C.letterhead==='text' ? h('div',{class:'lhtext'},h('h1',null,C.name),h('p',null,h('b',null,C.doctor),', ',C.quals),h('p',null,C.address,C.phone?', मो. '+C.phone:''))
    : h('img',{class:'lh',src:'assets/header.webp',alt:C.name});
  return h('div',{class:'a4'}, head,
    h('div',{class:'pid'},
      cell(t('नाव','Name'),p.name), cell(t('वय / लिंग','Age / sex'),[ageOf(p,v.visit_date),sexLabel(p.sex)].filter(x=>x!=='').join(' / ')), cell(t('दिनांक','Date'),dmy(v.visit_date)),
      cell(t('गाव','Village'),p.village), cell(t('रजि. नं.','Reg. no.'),p.reg_no!=null?regLabel(p):(p.old_reg_no||'')),
      cell(t('वजन / BP','Wt / BP'),[vt.weight?vt.weight+' kg':'',vt.bp].filter(Boolean).join(', '))),
    (v.complaints||[]).length>0 && [h('h4',null,t('तक्रारी','Complaints')),h('p',null,v.complaints.join(', ')+(v.complaint_note?' ('+v.complaint_note+')':''))],
    (v.dx_ayur||v.dx_modern) && [h('h4',null,t('निदान','Diagnosis')),h('p',null,[v.dx_ayur,v.dx_modern].filter(Boolean).join(' / '))],
    rx.length>0 && [h('div',{class:'rxmark'},'℞'),
      h('table',null,h('thead',null,h('tr',null,['',t('औषध','Medicine'),t('मात्रा','Dose'),t('काल','When'),t('अनुपान','Anupana'),t('दिवस','Days')].map(x=>h('th',null,x)))),
        h('tbody',null,rx.map((r,i)=>h('tr',null,h('td',null,i+1),h('td',null,r.name),h('td',null,r.dose),h('td',null,r.kala),h('td',null,r.anupana),h('td',null,r.days)))))],
    v.pk_advice && [h('h4',null,t('पंचकर्म','Panchakarma')),h('p',null,v.pk_advice)],
    v.inv_advised && [h('h4',null,t('तपासण्या','Investigations')),h('p',null,v.inv_advised)],
    v.advice && [h('h4',null,t('पथ्यापथ्य / सल्ला','Pathya-apathya / advice')),h('p',null,v.advice)],
    v.followup_date && h('p',{style:'margin-top:4mm'},h('b',null,t('पुढील भेट: ','Next visit: ')),dmy(v.followup_date)),
    h('div',{class:'sign'},h('div',null),h('div',{class:'dr'},h('b',null,C.doctor),h('div',null,C.quals),C.reg && h('div',null,'Reg. No. '+C.reg))),
    C.letterhead!=='blank' && h('div',{class:'foot'},[C.address,C.phone?'मो. '+C.phone:'',C.timings?t('वेळ: ','Hours: ')+C.timings:''].filter(Boolean).join('  |  ')));
}
function openRx(p, v, onclose, builder){
  let root = document.getElementById('print-root'); if(root) root.remove();
  root = h('div',{id:'print-root'}); const wrap = h('div',{class:'a4wrap'});
  const draw = ()=>{ const s = builder ? builder() : rxSheet(p,v,clinic()); s.style.zoom = Math.min(1,(window.innerWidth-24)/794); wrap.replaceChildren(s); };
  const close = ()=>{ root.remove(); document.body.classList.remove('print-rx'); if(onclose) onclose(); };
  const sel = h('select',{'aria-label':t('लेटरहेड','Letterhead'),onchange:async e=>{ await db.put('kv',Object.assign(clinic(),{letterhead:e.target.value})); draw(); }},
    [['image',t('क्लिनिकचे लेटरहेड','Clinic letterhead')],['text',t('साधे शीर्षक','Plain heading')],['blank',t('छापील पॅडसाठी कोरी जागा','Blank top for printed pad')]].map(o=>h('option',{value:o[0],selected:clinic().letterhead===o[0]},o[1])));
  root.append(h('div',{class:'pbar'},
    h('button',{class:'btn',onclick:close},t('बंद','Close')), sel, h('span',{class:'grow'}),
    !builder && h('button',{class:'btn',onclick:()=>VA.x.shareRx(p,v)},t('WhatsApp / शेअर','WhatsApp / share')),
    h('button',{class:'btn primary',onclick:()=>{
      if(VA.PREVIEW) return toast(t('Preview मध्ये प्रिंट होत नाही. खऱ्या ॲपमध्ये इथून A4 प्रिंट किंवा PDF मिळते.','Printing is off in the preview. The real app prints A4 or saves a PDF from here.'));
      document.body.classList.add('print-rx'); try{ window.print(); }catch(e){} }},t('A4 प्रिंट','Print A4'))), wrap);
  document.body.append(root); draw();
}
window.addEventListener('afterprint',()=>document.body.classList.remove('print-rx','print-report'));
document.addEventListener('keydown',e=>{
  if(state.view==='visit' && state.form && state.form.save && (e.ctrlKey||e.metaKey) && !document.getElementById('print-root')){
    const k = e.key.toLowerCase();
    if(k==='s'){ e.preventDefault(); state.form.save(false); } else if(k==='p'){ e.preventDefault(); state.form.save(true); }
  }
});
VA.views.visit = viewVisit; VA.openRx = openRx; VA.blankVisit = blankVisit;
})();
