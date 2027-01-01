/* App-only: new currencies, Save for budgets, drafts that survive leaving the app, and smooth update screens. */

/* ---------- your own currencies ---------- */
function applyCurs(){Object.entries(S.curs||{}).forEach(([k,v])=>{CUR[k]=Object.assign({},v)})}
function installCurrencies(){
  const dr=dataRestore;dataRestore=o=>{dr(o);applyCurs();if(typeof applyRates==='function')applyRates()};
  const pg=PG.prefs;PG.prefs=()=>{const d=frag(pg()),chips=[...d.querySelectorAll('span.chip')][0];
    if(chips){const box=chips.parentElement;box.removeAttribute('style');box.className='curgrid';box.insertAdjacentHTML('beforeend',`<button class="chip" data-a="sheet" data-s="curNew">${ic('plus')}New</button>`)}
    return d.innerHTML};
  const field=(id,ph,extra)=>`<label class="field">${ic('coins')}<input id="${id}" placeholder="${ph}" autocomplete="off" ${extra}></label>`;
  SH.curNew=()=>({title:'New currency',body:field('cur_code','Code, for example CHF','maxlength="3"')+field('cur_sym','Symbol, for example Fr','maxlength="4"')+field('cur_rate','Rupees for 1 unit','inputmode="decimal" maxlength="12"'),foot:`<button class="btn pri" data-a="curSave">Save</button>`});
  A.curSave=()=>{const v=id=>(($('#'+id)||{}).value||'').trim(),code=v('cur_code').toUpperCase(),sym=v('cur_sym'),rate=Number(v('cur_rate'));
    if(!/^[A-Z]{3}$/.test(code)){toast('The code is 3 letters','alert');return}
    if(CUR[code]){toast(code+' is already there','alert');return}
    if(!sym){toast('Type a symbol','alert');return}
    if(!(rate>0&&rate<100000)){toast('Type how many rupees 1 unit is','alert');return}
    S.curs=Object.assign({},S.curs,{[code]:{s:esc(sym),n:code,r:rate}});applyCurs();closeSheet();render();toast(code+' added','check')}}

/* ---------- budgets change only when you press Save ---------- */
const cloneB=b=>JSON.parse(JSON.stringify(b));
/* REAL_BUDGETS holds the real budgets while a screen or button works on the draft. Calls can nest. */
let REAL_BUDGETS=null;
function onDraft(fn){
  if(REAL_BUDGETS)return fn();
  if(!S.bdraft)S.bdraft=cloneB(S.budgets);
  REAL_BUDGETS=S.budgets;S.budgets=S.bdraft;
  try{return fn()}finally{S.budgets=REAL_BUDGETS;REAL_BUDGETS=null}}
const budgetsDirty=()=>!!S.bdraft&&JSON.stringify(S.bdraft)!==JSON.stringify(REAL_BUDGETS||S.budgets);
const onBudgets=()=>{const n=S.nav[S.tab]||[];return n.length>0&&n[n.length-1].p==='budgets'};
function installBudgetSave(){
  ['budgetStep','budgetRemove','budgetAdd','totalBudget','amountSave','budgetCatSave'].forEach(k=>{const f=A[k];if(f)A[k]=d=>onDraft(()=>f(d))});
  ['budgetEdit','amount'].forEach(k=>{const f=SH[k];SH[k]=p=>onDraft(()=>f(p))});
  const pg=PG.budgets;PG.budgets=()=>{const h=onDraft(pg),d=frag(h);
    d.querySelector('.hdr').insertAdjacentHTML('afterend',budgetsDirty()?'<div class="bsave"><span>Changes not saved</span><button class="btn pri sm" data-a="budgetSave">Save</button></div>':'<div class="bsave"><span class="mu">No changes to save</span><button class="btn sm" data-a="budgetSave" disabled>Save</button></div>');
    return d.innerHTML};
  A.budgetSave=()=>{if(!budgetsDirty())return;S.budgets=S.bdraft;S.bdraft=null;render();toast('Budgets saved','check')};
  const rd=render;render=f=>{if(!S.locked&&!S.setup&&S.bdraft&&!onBudgets())S.bdraft=null;return rd(f)}}

/* ---------- drafts: what you were typing is still there when you come back ---------- */
const SECRET_SHEETS=['auth','pinv','recovery','backing','restore','backupPw','lockType','changePin'];
const secretInput=el=>el.type==='password'||/pin|pass|pw|secret|recover/i.test(el.id||'');
const fields=()=>[...document.querySelectorAll('#sheets input[id],#sheets textarea[id],#view input[id],#view textarea[id]')].filter(el=>el.type!=='file'&&!secretInput(el));
function captureDraft(){
  if(S.locked||S.setup)return;
  const sheets=[];
  for(const s of S.sheets){if(SECRET_SHEETS.includes(s.n)||[...document.querySelectorAll('#sheets input')].some(secretInput))break;sheets.push({n:s.n,p:Object.assign({},s.p)})}
  const vals={};fields().forEach(el=>{if(el.value)vals[el.id]=el.value});
  const adding=S.tab==='add'&&S.add&&!!(S.add.expr||S.add.note||S.add.who||S.add.person||S.add.cat);
  const active=document.activeElement,typing=active&&/^(INPUT|TEXTAREA)$/.test(active.tagName)&&active.id&&!secretInput(active);
  const filling=sheets.some(s=>s.n==='review')||adding||budgetsDirty()||Object.keys(vals).some(k=>k!=='q')||typing||(sheets.length&&fields().some(el=>el.closest('#sheets')));
  S.ui=filling?{tab:S.tab,nav:(S.nav[S.tab]||[]).slice(),sheets,add:S.tab==='add'?S.add:null,review:S.review||null,vals,focus:typing?active.id:''}:null}
function restoreDraft(){
  const u=S.ui;if(!u||S.locked||S.setup)return;
  try{
    S.tab=u.tab;if(S.nav[u.tab])S.nav[u.tab]=(u.nav||[]).slice();if(u.add)S.add=u.add;if(u.review)S.review=u.review;
    S.sheets=[];render(true);
    (u.sheets||[]).forEach(s=>{if(SH[s.n]&&!(s.n==='review'&&!S.staged.some(x=>x.id===(u.review||{}).id))){S.sheets.push({n:s.n,p:s.p});S._anim=true;renderSheets()}});
    Object.entries(u.vals||{}).forEach(([id,v])=>{const el=document.getElementById(id);if(el&&!secretInput(el)){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}});
    const f=u.focus&&document.getElementById(u.focus);if(f)setTimeout(()=>{f.focus();try{f.setSelectionRange(f.value.length,f.value.length)}catch(e){}},250)
  }catch(e){console.error('draft not restored',e);S.sheets=[];renderSheets()}}
function installDrafts(){
  let t;const save=()=>{if(S.locked||S.setup)return;captureDraft();persistSoon()};
  ['input','focusin'].forEach(ev=>document.addEventListener(ev,()=>{clearTimeout(t);t=setTimeout(save,300)}));
  /* Runs before the app's own "leaving" handler locks the screen. */
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(t);captureDraft()}},true);
  const cs=closeSheet;closeSheet=function(){cs();clearTimeout(t);t=setTimeout(save,300)};
  const la=lockApp;lockApp=function(){captureDraft();la()};
  const ub=unlock;unlock=function(){ub();restoreDraft()}}

/* ---------- smooth update screens ---------- */
const spinner=text=>`<div class="loading"><i class="spin"></i><span class="mu">${text}</span></div>`;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function installSmoothUpdates(){
  const sheet=SH.updates;SH.updates=p=>{const o=sheet(p);
    if(UPD.state==='loading'||UPD.state==='idle')o.body=spinner('Checking GitHub…');
    else if(UPD.busy)o.body+=`<div class="prog"><div class="pbar"><i style="width:${UPD.pct||0}%"></i></div><span class="mu xs" id="ptx">Downloading ${UPD.pct||0}%</span></div>`;
    return o};
  A.upd=async()=>{if(UPD.checking)return;UPD.checking=true;UPD.state='loading';openSheet('updates');
    const began=Date.now();
    try{await checkUpdate(true);if(updateReady())await loadUpdates();else{UPD.list=[];UPD.state='ready'}
      await wait(Math.max(0,500-(Date.now()-began)))}
    finally{UPD.checking=false}
    render();if(topSheet()&&topSheet().n==='updates')renderSheets()};
  const get=A.updGet;A.updGet=d=>{UPD.pct=0;return get(d)};
  if(Native.p&&Native.p.addListener)Native.p.addListener('updateProgress',e=>{UPD.pct=Math.max(0,Math.min(100,e.pct|0));
    const bar=document.querySelector('#sheets .pbar i'),tx=$('#ptx');if(bar)bar.style.width=UPD.pct+'%';if(tx)tx.textContent='Downloading '+UPD.pct+'%'});
  /* The update check is automatic and has no switch. */
  const dr=dataRestore;dataRestore=o=>{dr(o);if(S.notifSet)S.notifSet.update=true};
  if(S.notifSet)S.notifSet.update=true;
  const pg=PG.notifs;PG.notifs=()=>{const d=frag(pg()),sw=d.querySelector('[data-k="update"]');if(sw)sw.closest('.row').remove();return d.innerHTML}}

/* ---------- the logo covers the screen while the app is away, when it locks instantly ---------- */
function syncCover(){if(Native.p&&Native.p.setCover)Native.p.setCover({enabled:S.security.autoLock==='Instantly'}).catch(()=>{})}
function installCover(){
  const rd=render;render=f=>{const r=rd(f);if(!S.locked&&!S.setup&&S.security.autoLock!==installCover.last){installCover.last=S.security.autoLock;syncCover()}return r}}

function installPolish2(){installCurrencies();installBudgetSave();installDrafts();installSmoothUpdates();installCover()}
