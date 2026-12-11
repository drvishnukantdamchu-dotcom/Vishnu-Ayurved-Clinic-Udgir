/* Second layer of features: templates, queue helpers, lab values and trends, WhatsApp,
   pending fees, charts, certificates, import of old registers, PIN lock, voice typing, shortcuts. */
(function(){
'use strict';
const VA = window.VA, db = VA.db, mem = VA.mem, U = VA.ui;
const {h,t,go,toast,sheet,ask,field,datalist,chipsOne,download,csv,clinic,state,dmy,addDays,daysBetween,money,num,sexLabel,ageOf,regLabel,MODES,ls} = U;
const X = VA.x = {};
const pname = id=> (mem.P.get(id)||{name:'?'}).name;

function askText(title, value, okLabel){
  return new Promise(res=>{
    let done = false;
    sheet((box,close)=>{
      const inp = h('input',{value:value||'',autofocus:true,autocomplete:'off',maxlength:80});
      const ok = ()=>{ done = true; close(); res(inp.value.trim()||null); };
      inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); ok(); } });
      box.append(field(title,inp), h('div',{class:'row'},
        h('button',{class:'btn grow',onclick:()=>{ done = true; close(); res(null); }},t('रद्द','Cancel')),
        h('button',{class:'btn primary grow',onclick:ok},okLabel||t('जतन करा','Save'))));
    });
  });
}
async function sha(text){
  try{ const b = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
  catch(e){ let x = 5381; for(const c of text) x = ((x*33)^c.charCodeAt(0))>>>0; return 'f'+x.toString(16); }
}

/* ---------- queue: reception adds the patient, the doctor opens it ---------- */
X.enqueue = async function(pid){
  const day = state.entryDate;
  const has = (await db.byIndex('visits','patient_id',IDBKeyRange.only(pid))).some(v=>!v.deleted && v.visit_date===day);
  if(has){ toast(t('या रुग्णाची या तारखेची नोंद आधीच आहे','This patient already has an entry on this date')); return false; }
  await db.put('visits',Object.assign(VA.blankVisit(pid,day,mem.stat.has(pid)),{status:'waiting'}));
  toast(pname(pid)+': '+t('रांगेत घेतले','added to the queue')); return true;
};

/* ---------- templates: your own prescription saved under a name ---------- */
const tplRow = ()=> mem.kv.get('templates') || {id:'templates',list:[]};
X.templates = ()=> tplRow().list || [];
X.applyTemplate = function(v, tp){
  v.rx = v.rx.filter(r=>(r.name||'').trim()).concat(JSON.parse(JSON.stringify(tp.rx||[])));
  if(!v.dx_ayur) v.dx_ayur = tp.dx_ayur||''; if(!v.dx_modern) v.dx_modern = tp.dx_modern||'';
  if(tp.advice && !(v.advice||'').includes(tp.advice)) v.advice = (v.advice?v.advice+'\n':'')+tp.advice;
  if(!v.pk_advice) v.pk_advice = tp.pk_advice||''; if(!v.inv_advised) v.inv_advised = tp.inv_advised||'';
  if(!v.followup_date && tp.followup_days) v.followup_date = addDays(v.visit_date,parseInt(tp.followup_days,10));
};
X.templateBar = function(v, onApply){
  const box = h('div');
  const draw = ()=>{ const list = X.templates();
    box.replaceChildren(list.length ? h('div',{class:'chips'},h('span',{class:'small muted',style:'align-self:center'},t('साचे:','Templates:')),
      list.slice(0,14).map(tp=>h('button',{type:'button',class:'chip',onclick:()=>{ X.applyTemplate(v,tp); onApply(); toast(tp.name+': '+t('साचा लावला. हवे ते बदला.','template applied. Change what you need.')); }},tp.name))) : ''); };
  draw(); return {el:box,draw};
};
X.saveTemplate = async function(v){
  const rx = (v.rx||[]).filter(r=>(r.name||'').trim());
  if(!rx.length){ toast(t('आधी चिकित्सा लिहा','Write the prescription first')); return false; }
  const name = await askText(t('साच्याचे नाव','Template name'), v.dx_ayur||v.dx_modern||'');
  if(!name) return false;
  const row = tplRow(), list = (row.list||[]).filter(x=>x.name!==name);
  list.unshift({id:db.uuid(),name,dx_ayur:v.dx_ayur||'',dx_modern:v.dx_modern||'',rx:JSON.parse(JSON.stringify(rx)),advice:v.advice||'',pk_advice:v.pk_advice||'',inv_advised:v.inv_advised||'',
    followup_days:v.followup_date?daysBetween(v.visit_date,v.followup_date):''});
  await db.put('kv',Object.assign({},row,{list})); toast(name+': '+t('साचा जतन झाला','template saved')); return true;
};

/* ---------- lab values ---------- */
X.LABS = ['Hb','FBS','PPBS','HbA1c','TSH','T3','T4','S. Creatinine','Blood Urea','SGPT','SGOT','Total Cholesterol','Triglycerides','HDL','LDL','Uric Acid','Vitamin D','Vitamin B12','ESR','CRP','RA Factor'];
const lastLab = (history,name)=>{ for(const v of history) for(const l of (v.labs||[])) if(l.name===name && l.value) return {value:l.value,unit:l.unit||'',date:v.visit_date}; return null; };
X.labsEditor = function(v, history, touch){
  v.labs = v.labs||[]; const box = h('div');
  datalist('dl-lab','lab',X.LABS);
  const draw = (focus)=>{
    box.replaceChildren(...v.labs.map((l,i)=>{
      const prev = h('div',{class:'small muted labprev'});
      const showPrev = ()=>{ const p = lastLab(history,(l.name||'').trim()); prev.textContent = p ? t('मागील: ','Previous: ')+p.value+(p.unit?' '+p.unit:'')+' ('+dmy(p.date)+')' : ''; if(p && !l.unit){ l.unit = p.unit; unit.value = p.unit; } };
      const mk = (key,attrs)=> h('input',Object.assign({value:l[key]||'',autocomplete:'off',oninput:e=>{ l[key]=e.target.value; }},attrs));
      const name = mk('name',{list:'dl-lab',placeholder:t('तपासणी','Test'),'aria-label':t('तपासणीचे नाव','Test name'),onchange:showPrev});
      const unit = mk('unit',{placeholder:t('एकक','Unit'),'aria-label':t('एकक','Unit')});
      showPrev();
      return h('div',{class:'labrow'},name,mk('value',{placeholder:t('मूल्य','Value'),inputmode:'decimal','aria-label':t('मूल्य','Value')}),unit,
        h('button',{type:'button',class:'del','aria-label':t('ही ओळ काढा','Remove this line'),onclick:()=>{ v.labs.splice(i,1); touch(); draw(); }},'✕'),prev);
    }), h('button',{type:'button',class:'btn',onclick:()=>{ v.labs.push({name:'',value:'',unit:''}); draw(true); }},'＋ '+t('तपासणीचा रिपोर्ट जोडा','Add a lab value')));
    if(focus){ const f = box.querySelectorAll('.labrow input:first-child'); f[f.length-1].focus(); }
  };
  draw(); return box;
};
/* weight line and lab values over time, for the history panel */
X.trends = function(visits){
  const asc = visits.slice().sort((a,b)=>a.visit_date.localeCompare(b.visit_date)), out = [];
  const w = asc.map(v=>({d:v.visit_date,y:parseFloat((v.vitals||{}).weight)})).filter(x=>isFinite(x.y));
  if(w.length>=2){
    const min = Math.min(...w.map(x=>x.y)), max = Math.max(...w.map(x=>x.y)), span = (max-min)||1;
    const pts = w.map((x,i)=>[(6+i*(188/(w.length-1))).toFixed(1),(34-((x.y-min)/span)*28).toFixed(1)]);
    const box = h('div',{class:'spark'});
    box.innerHTML = '<svg viewBox="0 0 200 40" role="img" aria-label="weight trend"><polyline points="'+pts.map(p=>p.join(',')).join(' ')+'"/>'+pts.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="2.6"/>').join('')+'</svg>';
    out.push(h('div',{class:'hist'},h('p',null,h('b',null,t('वजन','Weight')),' '+w[0].y+' kg ('+dmy(w[0].d)+') → '+w[w.length-1].y+' kg ('+dmy(w[w.length-1].d)+')'),box));
  }
  const labs = new Map();
  asc.forEach(v=>(v.labs||[]).forEach(l=>{ if(l.name && l.value){ if(!labs.has(l.name)) labs.set(l.name,[]); labs.get(l.name).push(l.value+(l.unit?' '+l.unit:'')+' ('+dmy(v.visit_date).slice(0,5)+')'); } }));
  const bp = asc.filter(v=>(v.vitals||{}).bp).slice(-4).map(v=>v.vitals.bp+' ('+dmy(v.visit_date).slice(0,5)+')');
  if(labs.size || bp.length>1) out.push(h('div',{class:'hist'},h('p',null,h('b',null,t('तपासण्यांचा कल','Lab trend'))),
    bp.length>1 && h('p',null,'BP: '+bp.join(' → ')),
    [...labs.entries()].map(([k,a])=>h('p',null,k+': '+a.slice(-4).join(' → ')))));
  return out;
};

/* ---------- WhatsApp: opens WhatsApp with the text ready; you press send ---------- */
X.reminderText = function(date){
  const C = clinic();
  const tpl = C.wa_reminder || 'नमस्कार, विष्णु आयुर्वेद क्लिनिककडून आपल्या नियोजित फॉलो-अपची आठवण करून देत आहोत. तारीख: {date}. वेळ: {hours}. संपर्क: {phone}';
  return tpl.replace('{date}',dmy(date)).replace('{hours}',C.timings||'').replace('{phone}',C.phone||'');
};
X.waReminder = function(p, date){            // the message carries no name and no diagnosis
  if(!/^\d{10}$/.test(p.mobile||'')) return null;
  return h('a',{class:'btn wa',href:'https://wa.me/91'+p.mobile+'?text='+encodeURIComponent(X.reminderText(date)),target:'_blank',rel:'noopener','aria-label':t('WhatsApp आठवण','WhatsApp reminder')},'WhatsApp');
};
X.rxText = function(p, v){
  const C = clinic(), rx = (v.rx||[]).filter(r=>r.name);
  return [C.name, C.doctor, '', t('नाव: ','Name: ')+p.name, t('दिनांक: ','Date: ')+dmy(v.visit_date), '',
    rx.length ? '℞' : null, ...rx.map((r,i)=>(i+1)+'. '+[r.name,r.dose,r.kala,r.anupana,r.days?r.days+t(' दिवस',' days'):''].filter(Boolean).join(', ')),
    v.advice ? '\n'+t('पथ्यापथ्य: ','Advice: ')+v.advice : null, v.inv_advised ? t('तपासण्या: ','Investigations: ')+v.inv_advised : null,
    v.followup_date ? t('पुढील भेट: ','Next visit: ')+dmy(v.followup_date) : null, C.phone ? t('संपर्क: ','Contact: ')+C.phone : null].filter(x=>x!==null).join('\n');
};
/* prescription text goes through the phone's share sheet or the clipboard, never inside a web address */
X.shareRx = async function(p, v){
  const text = X.rxText(p,v);
  if(navigator.share && !VA.PREVIEW){ try{ await navigator.share({text}); return; }catch(e){ if(e && e.name==='AbortError') return; } }
  try{ await navigator.clipboard.writeText(text); toast(t('मजकूर कॉपी झाला. WhatsApp मध्ये पेस्ट करा.','Text copied. Paste it in WhatsApp.')); }
  catch(e){ sheet((box,close)=>{ const ta = h('textarea',{style:'min-height:40dvh',readonly:true}); ta.value = text; box.append(ta,h('button',{class:'btn block',style:'margin-top:.6rem',onclick:close},t('बंद','Close'))); }); }
};

/* ---------- pending fees ---------- */
X.duesCard = async function(redraw){
  const rows = [];
  for(const v of await db.all('visits')) if(!v.deleted && v.fee_mode==='due' && num(v.fee)>0 && mem.P.has(v.patient_id)) rows.push({s:'visits',r:v,date:v.visit_date,what:t('ओपीडी','OPD')});
  for(const v of await db.all('pk')) if(!v.deleted && v.fee_mode==='due' && num(v.fee)>0 && mem.P.has(v.patient_id)) rows.push({s:'pk',r:v,date:v.session_date,what:v.procedure});
  if(!rows.length) return null;
  rows.sort((a,b)=>b.date.localeCompare(a.date));
  const collect = x=> sheet((box,close)=>{
    const pay = async mode=>{ await db.put(x.s,Object.assign({},x.r,{fee_mode:mode,paid_on:U.todayIST()})); close(); toast(pname(x.r.patient_id)+': '+money(x.r.fee)+' '+t('जमा झाले','collected')); redraw(); };
    box.append(h('p',{style:'font-size:1.05rem;margin:.2rem 0 1rem'},pname(x.r.patient_id)+', '+dmy(x.date)+', '+money(x.r.fee)+'. '+t('कसे मिळाले?','How was it paid?')),
      h('div',{class:'row'},h('button',{class:'btn grow',onclick:close},t('रद्द','Cancel')),h('button',{class:'btn primary grow',onclick:()=>pay('cash')},t('रोख','Cash')),h('button',{class:'btn primary grow',onclick:()=>pay('upi')},'UPI')));
  });
  return h('div',{class:'card noprint'},h('h3',{style:'margin-bottom:.3rem'},t('बाकी फी','Pending fees')+': '+money(rows.reduce((s,x)=>s+num(x.r.fee),0))+' ('+rows.length+')'),
    h('div',{class:'list'},rows.slice(0,40).map(x=>h('div',{class:'item'},
      h('span',{class:'grow'},h('b',null,pname(x.r.patient_id)),h('span',{class:'muted small'},dmy(x.date)+', '+x.what+((mem.P.get(x.r.patient_id)||{}).mobile?', '+mem.P.get(x.r.patient_id).mobile:''))),
      h('span',{class:'amt due'},money(x.r.fee)), h('button',{class:'btn',onclick:()=>collect(x)},t('जमा','Collect'))))));
};

/* ---------- charts: one measure per chart, values readable without colour ---------- */
const MON = ['जाने','फेब्रु','मार्च','एप्रि','मे','जून','जुलै','ऑग','सप्टें','ऑक्टो','नोव्हें','डिसें'], MON_EN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function colChart(title, items, fmt){                       // change over time: columns from one baseline
  const max = Math.max(1,...items.map(x=>x.value)), info = h('p',{class:'small chart-info','aria-live':'polite'});
  const say = x=>{ info.textContent = x.full+': '+fmt(x.value)+(x.note?' ('+x.note+')':''); };
  const peak = items.reduce((a,b)=>b.value>a.value?b:a,items[0]);
  say(items[items.length-1]);
  return h('div',{class:'card chart'},h('h3',null,title),info,
    h('div',{class:'cols'},items.map(x=>h('button',{type:'button',class:'col','aria-label':x.full+': '+fmt(x.value),onclick:()=>say(x),onmouseenter:()=>say(x),onfocus:()=>say(x)},
      h('span',{class:'val'},(x===peak || (x===items[items.length-1] && items.indexOf(peak)<items.length-2)) && x.value ? fmt(x.value) : ''),
      h('span',{class:'plot'},h('span',{class:'bar',style:'height:'+Math.round(x.value/max*100)+'%'})),h('span',{class:'lab'},x.label)))),
    h('details',null,h('summary',{class:'small muted'},t('तक्ता','Table')),h('table',{class:'t'},h('tbody',null,items.map(x=>h('tr',null,h('td',null,x.full),h('td',{class:'right'},fmt(x.value)),h('td',{class:'muted'},x.note||'')))))));
}
function barList(title, items, fmt){                       // comparing categories: bars with the value written beside each
  if(!items.length) return null;
  const max = Math.max(1,...items.map(x=>x.value)), total = items.reduce((s,x)=>s+x.value,0);
  return h('div',{class:'card chart'},h('h3',null,title),items.map(x=>h('div',{class:'hbar',title:x.label+': '+(fmt?fmt(x.value):x.value)},
    h('span',{class:'lab'},x.label),h('span',{class:'track'},h('span',{class:'bar',style:'width:'+Math.max(1.5,x.value/max*100)+'%'})),
    h('span',{class:'val'},(fmt?fmt(x.value):x.value)+(fmt?'':' ('+Math.round(x.value/total*100)+'%)')))));
}
const tally = (rows,key)=>{ const m = new Map(); rows.forEach(r=>{ const k = key(r); if(k) m.set(k,(m.get(k)||0)+1); }); return [...m.entries()].sort((a,b)=>b[1]-a[1]).map(([label,value])=>({label,value})); };
X.colChart = colChart; X.barList = barList; X.tally = tally;
X.reportsExtra = async function(m, visits, redraw){
  const today = U.todayIST(), y = parseInt(today.slice(0,4),10), mo = parseInt(today.slice(5,7),10), months = [];
  for(let i=11;i>=0;i--){ let mm = mo-i, yy = y; while(mm<1){ mm+=12; yy--; } months.push({key:yy+'-'+String(mm).padStart(2,'0'),label:U.lang==='mr'?MON[mm-1]:MON_EN[mm-1],full:(U.lang==='mr'?MON[mm-1]:MON_EN[mm-1])+' '+yy,n:0,nw:0,fee:0}); }
  const idx = new Map(months.map(x=>[x.key,x]));
  for(const v of await db.byIndex('visits','visit_date',IDBKeyRange.bound(months[0].key+'-01',today))){
    const b = idx.get(v.visit_date.slice(0,7)); if(!b || v.deleted || v.status==='waiting' || !mem.P.has(v.patient_id)) continue;
    b.n++; if((mem.stat.get(v.patient_id)||{}).first===v.visit_date) b.nw++; if(v.fee_mode!=='due') b.fee += num(v.fee);
  }
  for(const s of await db.byIndex('pk','session_date',IDBKeyRange.bound(months[0].key+'-01',today))){ const b = idx.get(s.session_date.slice(0,7)); if(b && !s.deleted && s.fee_mode!=='due') b.fee += num(s.fee); }
  const dues = await X.duesCard(redraw); if(dues) m.append(dues);
  if(months.some(x=>x.n)) m.append(h('div',{class:'noprint'},
    colChart(t('१२ महिन्यांतील ओपीडी भेटी','OPD visits over 12 months'),months.map(x=>({label:x.label,full:x.full,value:x.n,note:t('नवीन ','new ')+x.nw})),v=>String(v)),
    colChart(t('१२ महिन्यांतील जमा (ओपीडी + पंचकर्म)','Collections over 12 months (OPD + Panchakarma)'),months.map(x=>({label:x.label,full:x.full,value:x.fee})),money)));
  if(visits.length>=3){
    const ageBand = v=>{ const a = ageOf(mem.P.get(v.patient_id),v.visit_date); return a===''?'':(a<15?'0-14':a<30?'15-29':a<45?'30-44':a<60?'45-59':'60+'); };
    const order = ['0-14','15-29','30-44','45-59','60+'];
    m.append(h('div',{class:'noprint'},
      barList(t('वयोगट (निवडलेला कालावधी)','Age groups (selected period)'),tally(visits,ageBand).sort((a,b)=>order.indexOf(a.label)-order.indexOf(b.label))),
      barList(t('गावानुसार','By village'),tally(visits,v=>(mem.P.get(v.patient_id)||{}).village).slice(0,8)),
      barList(t('उपशय (मागील उपचाराचा परिणाम)','Result of previous treatment'),tally(visits,v=>v.outcome)),
      barList(t('प्रकृतीनुसार','By prakriti'),tally(visits,v=>(v.exam||{}).prakriti||(mem.P.get(v.patient_id)||{}).prakriti))));
  }
};

/* ---------- certificates and referral letter (the doctor edits the text, then prints) ---------- */
X.certSheet = function(p, v, onIssue){
  const C = clinic(), today = U.todayIST(), st = {type:'rest', lang:U.lang, from:v.visit_date, to:addDays(v.visit_date,2), ref:''};
  const dx = [v.dx_ayur,v.dx_modern].filter(Boolean).join(' / '), age = ageOf(p,v.visit_date), rx = (v.rx||[]).filter(r=>r.name).map(r=>r.name).join(', ');
  const TITLE = {rest:['वैद्यकीय प्रमाणपत्र','Medical Certificate'],fit:['फिटनेस प्रमाणपत्र','Fitness Certificate'],ref:['संदर्भ पत्र','Referral Letter']};
  const text = ()=>{ const mr = st.lang==='mr', n = daysBetween(st.from,st.to)+1, who = p.name+(age!==''?(mr?', वय '+age+' वर्षे':', aged '+age+' years'):'')+(p.village?(mr?', रा. '+p.village:', resident of '+p.village):'');
    if(st.type==='rest') return mr ? 'प्रमाणित करण्यात येते की '+who+' यांची दि. '+dmy(v.visit_date)+' रोजी या क्लिनिकमध्ये तपासणी करण्यात आली'+(dx?' व ते/त्या '+dx+' या व्याधीसाठी माझ्या उपचाराखाली आहेत':'')+'.\n\nत्यांना दि. '+dmy(st.from)+' ते '+dmy(st.to)+' ('+n+' दिवस) विश्रांतीचा सल्ला देण्यात येत आहे.'
      : 'This is to certify that '+who+', was examined at this clinic on '+dmy(v.visit_date)+(dx?' and is under my treatment for '+dx:'')+'.\n\nRest is advised from '+dmy(st.from)+' to '+dmy(st.to)+' ('+n+' days).';
    if(st.type==='fit') return mr ? 'प्रमाणित करण्यात येते की '+who+' यांची दि. '+dmy(v.visit_date)+' रोजी या क्लिनिकमध्ये तपासणी करण्यात आली.\n\nतपासणीअंती ते/त्या दि. '+dmy(st.from)+' पासून नियमित काम सुरू करण्यास वैद्यकीयदृष्ट्या सक्षम आढळले.'
      : 'This is to certify that '+who+', was examined at this clinic on '+dmy(v.visit_date)+'.\n\nOn clinical examination the patient is found fit to resume regular duties from '+dmy(st.from)+'.';
    return (mr?'प्रति,\n':'To,\n')+(st.ref||'____________________')+'\n\n'+(mr ? who+' यांना आपल्या तज्ज्ञ मतासाठी व पुढील उपचारासाठी पाठवत आहे.' : 'Referring '+who+', for your expert opinion and further management.')
      +'\n\n'+(mr?'तक्रारी: ':'Complaints: ')+((v.complaints||[]).join(', ')||'-')+'\n'+(mr?'निदान: ':'Diagnosis: ')+(dx||'-')+'\n'+(mr?'चालू चिकित्सा: ':'Current treatment: ')+(rx||'-')+'\n\n'+(mr?'कृपया योग्य ती कार्यवाही करावी.':'Kindly do the needful.'); };
  sheet((box,close)=>{
    const ta = h('textarea',{style:'min-height:30dvh','aria-label':t('प्रमाणपत्राचा मजकूर','Certificate text')}); const fields = h('div');
    const fill = ()=>{ ta.value = text(); };
    const drawFields = ()=>{ const d = (key,label)=> field(label,h('input',{type:'date',value:st[key],onchange:e=>{ st[key]=e.target.value||st[key]; fill(); }}));
      fields.replaceChildren(st.type==='rest' ? h('div',{class:'grid tight'},d('from',t('पासून','From')),d('to',t('पर्यंत','To'))) : st.type==='fit' ? d('from',t('कामावर रुजू दिनांक','Fit from')) :
        field(t('कोणाकडे (डॉक्टर / रुग्णालय)','Refer to (doctor / hospital)'),h('input',{value:st.ref,maxlength:120,oninput:e=>{ st.ref=e.target.value; fill(); }}))); };
    drawFields(); fill();
    box.append(h('h2',{style:'margin-bottom:.5rem'},t('प्रमाणपत्र / पत्र','Certificate / letter')),
      chipsOne([['rest',t('विश्रांती','Rest')],['fit',t('फिटनेस','Fitness')],['ref',t('संदर्भ पत्र','Referral')]],st.type,x=>{ st.type=x||'rest'; drawFields(); fill(); }),
      chipsOne([['mr','मराठी'],['en','English']],st.lang,x=>{ st.lang=x||'en'; fill(); }), fields, ta,
      h('p',{class:'small muted'},t('मजकूर तपासा आणि हवा तसा बदला; तुमच्या मान्यतेनंतरच प्रिंट करा.','Check and edit the text; print only after you approve it.')),
      h('div',{class:'row'},h('button',{class:'btn grow',onclick:close},t('रद्द','Cancel')),
        h('button',{class:'btn primary grow',onclick:()=>{ const body = ta.value.trim(); if(!body) return; const title = TITLE[st.type][st.lang==='mr'?0:1];
          close(); if(onIssue) onIssue({type:st.type,date:today,text:body});
          VA.openRx(p,v,null,()=>h('div',{class:'a4'}, C.letterhead==='blank'?h('div',{class:'blank'}):C.letterhead==='text'?h('div',{class:'lhtext'},h('h1',null,C.name),h('p',null,h('b',null,C.doctor),', ',C.quals),h('p',null,C.address)):h('img',{class:'lh',src:'assets/header.webp',alt:C.name}),
            h('p',{style:'text-align:right;margin-top:6mm'},(st.lang==='mr'?'दिनांक: ':'Date: ')+dmy(today)), h('h2',{style:'text-align:center;margin:8mm 0 8mm;font-size:16pt;color:#0d3b2a'},title),
            h('p',{style:'font-size:12.5pt;line-height:1.9'},body),
            h('div',{class:'sign'},h('div',null),h('div',{class:'dr'},h('b',null,C.doctor),h('div',null,C.quals),C.reg && h('div',null,'Reg. No. '+C.reg))))); }},t('A4 पूर्वावलोकन','A4 preview'))));
  });
};

/* ---------- import an old register kept in Excel (saved as CSV) ---------- */
function parseCSV(text){
  const rows = []; let row = [], cur = '', q = false; text = text.replace(/^﻿/,'');
  for(let i=0;i<text.length;i++){ const c = text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=c; }
    else if(c==='"') q=true; else if(c===','||c==='\t'||c===';'){ row.push(cur); cur=''; }
    else if(c==='\n'){ row.push(cur); rows.push(row); row=[]; cur=''; } else if(c!=='\r') cur+=c; }
  if(cur!==''||row.length){ row.push(cur); rows.push(row); }
  return rows.filter(r=>r.some(c=>c.trim()!==''));
}
const COLS = {name:['name','नाव','patient','patient name','रुग्ण','रुग्णाचे नाव'],age:['age','वय'],sex:['sex','gender','लिंग'],mobile:['mobile','phone','मोबाईल','मोबाइल','फोन','contact'],village:['village','गाव','address','पत्ता'],
  date:['date','दिनांक','तारीख','visit date'],old:['old no','reg no','opd no','नं.','क्र.','रजि. नं.','no','sr no','अ.क्र.'],complaints:['complaints','तक्रारी','तक्रार','complaint'],dx:['diagnosis','निदान','dx'],rx:['treatment','चिकित्सा','औषध','medicine','rx'],fee:['fee','फी','fees','amount','रक्कम']};
function parseDate(s){ s=(s||'').trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if(m) return m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})$/); if(!m) return null; const y = m[3].length===2?'20'+m[3]:m[3];
  const d = y+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'); return isNaN(Date.parse(d+'T00:00:00Z')) || +m[2]>12 || +m[1]>31 ? null : d; }
X.planImport = function(text){
  const rows = parseCSV(text); if(rows.length<2) return {error:t('फाईलमध्ये नोंदी नाहीत','The file has no records')};
  const head = rows[0].map(x=>x.trim().toLowerCase()), col = {};
  for(const k in COLS){ const i = head.findIndex(x=>COLS[k].includes(x)); if(i>=0) col[k]=i; }
  if(col.name==null) return {error:t('"नाव" किंवा "name" हा स्तंभ सापडला नाही','No "name" column found')};
  const today = U.todayIST(), existing = new Map(); const key = (n,mob,vil)=> n.trim().toLowerCase().replace(/\s+/g,' ')+'|'+(mob||vil||'').trim().toLowerCase();
  for(const p of mem.P.values()) existing.set(key(p.name||'',p.mobile,p.village),p.id);
  const patients = new Map(), visits = [], errors = []; let matched = 0;
  rows.slice(1).forEach((r,ri)=>{ const g = k=> col[k]==null ? '' : (r[col[k]]||'').trim(); const name = g('name');
    if(!name){ errors.push((ri+2)+': '+t('नाव नाही','no name')); return; }
    const dRow = col.date!=null && g('date') ? parseDate(g('date')) : '';
    if(dRow===null || dRow>today){ errors.push((ri+2)+': '+t('तारीख वाचता आली नाही: ','date not understood: ')+g('date')); return; }
    const mob = g('mobile').replace(/\D/g,'').slice(-10), k = key(name,mob.length===10?mob:'',g('village'));
    let pid = existing.get(k);
    if(pid){ if(!patients.has(k)){ matched++; patients.set(k,{id:pid,old:true}); } }
    else if(patients.has(k)) pid = patients.get(k).id;
    else { pid = db.uuid(); const a = parseInt(g('age'),10), d0 = parseDate(g('date')), sx = g('sex').toLowerCase();
      patients.set(k,{id:pid,row:{id:pid,name:name.replace(/\s+/g,' '),mobile:mob.length===10?mob:'',village:g('village'),old_reg_no:g('old'),research_consent:false,
        sex:/^(f|female|स्त्री|महिला)/.test(sx)?'F':/^(m|male|पुरुष|पु)/.test(sx)?'M':'',birth_year:isFinite(a)?parseInt((d0||today).slice(0,4),10)-a:null,registered_on:d0||today}}); }
    if(dRow){ const d = dRow;
      const fee = g('fee').replace(/[^\d.]/g,'');
      visits.push({patient_id:pid,visit_date:d,status:'done',complaints:g('complaints')?g('complaints').split(/[,;]/).map(x=>x.trim()).filter(Boolean):[],complaint_note:'',exam:{dosha:[]},vitals:{},dx_ayur:g('dx'),dx_modern:'',
        rx:g('rx')?[{name:g('rx').slice(0,300),dose:'',kala:'',anupana:'',days:''}]:[],pk_advice:'',advice:'',outcome:'',followup_date:'',fee:fee,fee_mode:'cash'}); }
  });
  return {cols:Object.keys(col),patients:[...patients.values()].filter(x=>!x.old).map(x=>x.row),matched,visits,errors};
};
X.runImport = async function(plan){
  const batch = 'imp-'+Date.now();
  for(const p of plan.patients) await db.put('patients',Object.assign(p,{import_id:batch}));
  for(const v of plan.visits) await db.put('visits',Object.assign(v,{import_id:batch}));
  ls.set('va-last-import',batch); return batch;
};
X.undoImport = async function(batch){
  let n = 0; for(const s of ['visits','patients']) for(const r of await db.all(s)) if(r.import_id===batch && !r.deleted){ await db.put(s,Object.assign({},r,{deleted:true})); n++; }
  ls.del('va-last-import'); return n;
};

/* ---------- PIN lock: a privacy screen for a shared desk, not encryption ---------- */
const pinCfg = ()=>{ try{ return JSON.parse(ls.get('va-pin')||'null'); }catch(e){ return null; } };
let idleTimer = null;
X.lock = function(){
  const cfg = pinCfg(); if(!cfg || document.getElementById('lock')) return;
  const inp = h('input',{type:'password',inputmode:'numeric',maxlength:6,autocomplete:'off','aria-label':'PIN',autofocus:true}), msg = h('p',{class:'small','aria-live':'polite'});
  const forgot = h('div');
  const tryPin = async ()=>{ if((await sha(cfg.salt+inp.value))===cfg.hash){ el.remove(); arm(); } else { msg.textContent = t('PIN चुकीचा आहे','Wrong PIN'); inp.value=''; inp.focus(); } };
  inp.addEventListener('input',()=>{ msg.textContent=''; if(inp.value.length>=cfg.len) tryPin(); });
  const el = h('div',{id:'lock'},h('div',{class:'lockbox'},h('span',{class:'coin big'}),h('h2',null,t('विष्णु आयुर्वेद ओपीडी','Vishnu Ayurved OPD')),h('p',{class:'muted'},t('PIN टाका','Enter PIN')),inp,msg,
    h('button',{class:'btn ghost',onclick:()=>{ const em = h('input',{type:'email',placeholder:t('लॉगिन ईमेल','Sign-in email'),autocomplete:'username'}), pw = h('input',{type:'password',placeholder:t('Cloud पासवर्ड','Cloud password'),autocomplete:'current-password'});
      forgot.replaceChildren(em,pw,h('button',{class:'btn primary block',onclick:async()=>{ const c = VA.sync.client(); if(!c) return void (msg.textContent = t('Cloud जोडलेले नाही','Cloud is not connected'));
        const r = await c.auth.signInWithPassword({email:em.value.trim(),password:pw.value}); if(r.error){ msg.textContent = t('लॉगिन झाले नाही','Sign-in failed'); return; }
        ls.del('va-pin'); el.remove(); toast(t('PIN काढला. सेटअपमधून नवीन लावा.','PIN removed. Set a new one in Setup.')); }},t('Cloud पासवर्डने उघडा','Open with cloud password'))); }},t('PIN विसरलात?','Forgot PIN?')),forgot));
  document.body.append(el); inp.focus();
};
function arm(){ clearTimeout(idleTimer); if(pinCfg()) idleTimer = setTimeout(X.lock,10*60*1000); }
X.setPin = async function(pin){ const salt = db.uuid(); ls.set('va-pin',JSON.stringify({salt,hash:await sha(salt+pin),len:pin.length})); arm(); };

/* ---------- voice typing (where the browser offers it) ---------- */
X.mic = function(onText){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR || VA.PREVIEW) return null;
  let rec = null;
  const btn = h('button',{type:'button',class:'btn mic','aria-label':t('बोलून लिहा','Speak to type'),title:t('बोलून लिहा','Speak to type'),onclick:()=>{
    if(rec){ rec.stop(); return; }
    try{ rec = new SR(); rec.lang = U.lang==='mr'?'mr-IN':'en-IN'; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onresult = e=>{ const s = e.results[0][0].transcript.trim(); if(s) onText(s); };
      rec.onerror = e=>{ toast(e.error==='not-allowed'?t('Microphone ची परवानगी द्या','Allow the microphone'):t('आवाज ओळखता आला नाही','Could not recognise speech')); };
      rec.onend = ()=>{ rec = null; btn.classList.remove('on'); };
      rec.start(); btn.classList.add('on'); }catch(e){ rec = null; toast(t('या browser मध्ये आवाजाने टायपिंग चालत नाही','Voice typing is not available in this browser')); } }});
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  return btn;
};

/* ---------- setup cards for the features above ---------- */
X.setupExtra = function(m, redraw){
  const C = clinic(), list = X.templates();
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('चिकित्सा साचे','Prescription templates')+' ('+list.length+')'),
    list.length ? h('div',{class:'list'},list.map(tp=>h('div',{class:'item'},h('span',{class:'grow'},h('b',null,tp.name),h('span',{class:'muted small'},(tp.rx||[]).map(r=>r.name).join(', ').slice(0,90))),
      h('button',{class:'btn danger',onclick:async()=>{ if(!(await ask(tp.name+': '+t('हा साचा काढायचा?','remove this template?'),t('काढा','Remove'),true))) return;
        await db.put('kv',Object.assign({},tplRow(),{list:X.templates().filter(x=>x.id!==tp.id)})); redraw(); }},t('काढा','Remove')))))
      : h('p',{class:'small muted'},t('भेटीच्या पानावर चिकित्सा लिहून "साचा म्हणून जतन करा" दाबा. पुढच्या वेळी एका टॅपमध्ये पूर्ण चिकित्सा येईल.','Write a prescription on the visit page and tap "Save as template". Next time the whole prescription comes in one tap.'))));
  const wa = h('textarea',{rows:3,maxlength:400}); wa.value = C.wa_reminder || X.reminderText('{date}').replace(C.timings||'\u0000','{hours}').replace(C.phone||'\u0000','{phone}');
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('WhatsApp फॉलो-अप आठवण','WhatsApp follow-up reminder')),wa,
    h('p',{class:'small muted'},t('{date}, {hours}, {phone} आपोआप भरले जातात. संदेशात रुग्णाचे नाव किंवा आजार लिहू नका. संदेश तुम्ही Send दाबल्यावरच जातो.','{date}, {hours}, {phone} are filled in automatically. Do not put the patient’s name or illness in the message. It is sent only when you press Send.')),
    h('button',{class:'btn',onclick:async()=>{ await db.put('kv',Object.assign(clinic(),{wa_reminder:wa.value.trim()})); toast(t('संदेश जतन झाला','Message saved')); }},t('जतन करा','Save'))));
  /* import */
  const last = ls.get('va-last-import'), out = h('div');
  const file = h('input',{type:'file',accept:'.csv,text/csv',hidden:true,onchange:async e=>{ const f = e.target.files[0]; e.target.value=''; if(!f) return;
    if(/\.xlsx?$/i.test(f.name)){ out.replaceChildren(h('div',{class:'banner'},t('Excel मध्ये File → Save As → "CSV UTF-8" निवडून ती फाईल इथे द्या.','In Excel choose File → Save As → "CSV UTF-8" and give that file here.'))); return; }
    const plan = X.planImport(await f.text());
    if(plan.error){ out.replaceChildren(h('div',{class:'banner'},plan.error)); return; }
    out.replaceChildren(h('div',{class:'banner'},h('p',{style:'margin:0 0 .4rem'},t('नवीन रुग्ण: ','New patients: ')+plan.patients.length+', '+t('आधीच असलेले: ','already present: ')+plan.matched+', '+t('भेटी: ','visits: ')+plan.visits.length+', '+t('वगळलेल्या ओळी: ','skipped lines: ')+plan.errors.length),
      plan.errors.length>0 && h('details',null,h('summary',{class:'small'},t('वगळलेल्या ओळी पहा','See skipped lines')),plan.errors.slice(0,30).map(x=>h('div',{class:'small'},x))),
      h('button',{class:'btn primary',disabled:!(plan.patients.length+plan.visits.length),onclick:async e2=>{ e2.target.disabled = true; await X.runImport(plan); toast(t('जुन्या नोंदी आल्या','Old records imported')); redraw(); }},t('या नोंदी आणा','Import these records')))); }});
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('जुने रजिस्टर आणा (Excel / CSV)','Import an old register (Excel / CSV)')),
    h('p',{class:'small muted',style:'margin:.1rem 0 .6rem'},t('स्तंभांची नावे: नाव, वय, लिंग, मोबाईल, गाव, दिनांक, निदान, तक्रारी, चिकित्सा, फी, रजि. नं. फक्त "नाव" आवश्यक. आणण्याआधी मोजणी दाखवली जाते.','Column names: name, age, sex, mobile, village, date, diagnosis, complaints, treatment, fee, reg no. Only "name" is required. A count is shown before anything is imported.')),
    h('div',{class:'row'},h('button',{class:'btn',onclick:()=>file.click()},t('CSV फाईल निवडा','Choose CSV file')),
      h('button',{class:'btn ghost',onclick:()=>download('old-register-sample.csv',csv([['नाव','वय','लिंग','मोबाईल','गाव','दिनांक','निदान','तक्रारी','चिकित्सा','फी','रजि. नं.'],['नमुना रुग्ण','45','स्त्री','','नमुनागाव','05-01-2026','अम्लपित्त','छातीत जळजळ, आध्मान','','200','125']]),'text/csv')},t('नमुना फाईल','Sample file')),
      last && h('button',{class:'btn danger',onclick:async()=>{ if(!(await ask(t('शेवटचा import पूर्ण काढायचा?','Remove the whole last import?'),t('काढा','Remove'),true))) return; const n = await X.undoImport(last); toast(n+t(' नोंदी काढल्या',' records removed')); redraw(); }},t('शेवटचा import काढा','Undo last import')), file), out));
  /* PIN */
  const has = !!pinCfg(), cloudOk = !!VA.sync.cfg() && ['idle','syncing','offline','error'].includes(VA.sync.state);
  m.append(h('div',{class:'card'},h('h3',{style:'margin-bottom:.4rem'},t('PIN कुलूप','PIN lock')),
    h('p',{class:'small muted',style:'margin:.1rem 0 .6rem'},t('ॲप उघडताना आणि १० मिनिटे वापर नसल्यास PIN विचारला जातो. PIN विसरल्यास cloud पासवर्डने उघडता येते, म्हणून cloud लॉगिन झाल्यावरच PIN लावता येतो.','The PIN is asked on opening and after 10 idle minutes. A forgotten PIN is reset with the cloud password, so a PIN can be set only after cloud sign-in.')),
    has ? h('button',{class:'btn danger',onclick:()=>{ ls.del('va-pin'); clearTimeout(idleTimer); toast(t('PIN काढला','PIN removed')); redraw(); }},t('PIN काढा','Remove PIN'))
    : h('button',{class:'btn',disabled:!cloudOk,onclick:async()=>{ const pin = await askText(t('नवीन PIN (४ ते ६ अंक)','New PIN (4 to 6 digits)'),'',t('PIN लावा','Set PIN'));
        if(pin==null) return; if(!/^\d{4,6}$/.test(pin)) return toast(t('PIN ४ ते ६ अंकी हवा','The PIN must be 4 to 6 digits')); await X.setPin(pin); toast(t('PIN लावला','PIN set')); redraw(); }},t('PIN लावा','Set PIN'))));
};

/* ---------- start-up: opening moment, shortcuts, lock ---------- */
X.boot = function(){
  let seen = false; try{ seen = !!sessionStorage.getItem('va-splash'); sessionStorage.setItem('va-splash','1'); }catch(e){}
  if(!seen && !window.matchMedia('(prefers-reduced-motion:reduce)').matches && !pinCfg()){     // once per session, under a second
    const s = h('div',{class:'splash','aria-hidden':'true'},h('span',{class:'coin big'})); document.body.append(s); setTimeout(()=>s.remove(),950);
  }
  X.lock(); arm();
  ['pointerdown','keydown'].forEach(ev=>document.addEventListener(ev,()=>{ if(!document.getElementById('lock')) arm(); },{passive:true}));
  document.addEventListener('keydown',e=>{
    if(document.getElementById('lock')) return;
    const open = document.querySelector('.sheet');
    if(e.key==='Escape' && open && !document.getElementById('print-root')){ open.click(); return; }
    if(open || document.getElementById('print-root')) return;
    if(e.key==='F2'){ e.preventDefault(); if(state.view==='today') U.newPatient(''); else go('today'); }
    else if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k'){ e.preventDefault(); const f = ()=>{ const s = document.querySelector('.search'); if(s) s.focus(); }; if(state.view==='today') f(); else Promise.resolve(go('today')).then(f); }
  });
};
})();
