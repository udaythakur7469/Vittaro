/* ===================== real app (app mode only) =====================
   Everything below replaces demo-only behaviour: empty start, real date, real lock, encrypted saving. */
const APP={meta:null,session:null,q:Promise.resolve(),last:'',lastPol:'',timer:0,leftAt:0,devKey:null};
const LOCK={type:'pin4',len:4,phase:'enter',buf:'',first:'',busy:false,tick:0};
const LADDER=[30,60,300,900,3600];
const AUTO_SECS={'Instantly':0,'30 sec':30,'1 min':60,'5 min':300};
const pinLen=()=>IS_DEMO?4:(LOCK.type==='pin6'?6:4);
function typeFromLabel(l){return /Password/.test(l)?'pw':/6/.test(l)?'pin6':'pin4'}

function zeroCard(icn,title,text,btn,attrs){return `<div class="zero"><span class="ci lg" style="--c:var(--acc)">${ic(icn)}</span><b>${title}</b><p>${text}</p>${btn?`<button class="btn pri" ${attrs}>${btn}</button>`:''}</div>`}
function emptyMock(){
  ACCTS.length=0;BILLS.length=0;for(const k of Object.keys(PEOPLE))delete PEOPLE[k];
  Object.assign(S,{receipts:{},fmtRules:[],bankInfo:{},txns:[],staged:[],goals:[],rules:[],customBanks:[],backups:[],notifLog:[],paid:{},hidCats:{},needOver:{},pin:'',theme:'system',hide:false,autoBackup:'off',widgetAmt:false,bpw:''});
  S.budgets={total:0,cats:{},alert80:true,alert100:true};
  S.pref={startDay:1,lakh:true,week:'Mon',nudge:'21:00',reportW:true,reportM:true};
  S.security={mode:'strong',autoLock:'30 sec',erase:false,eraseN:10,shot:true,reask:true,finger:false,face:false,lockType:'PIN (4 digits)'};
  S.notifSet=Object.assign({},S.notifSet);
}

/* ---------- saving and loading ---------- */
const PERSIST_S=['txns','staged','budgets','goals','hidCats','needOver','rules','customBanks','notifSet','backups','autoBackup','widgetAmt','paid','pref','security','theme','hide','notifLog','bpw','receipts','fmtRules','bankInfo','smsOn','fx','upd','abFolder','lastVer','_tid'];
function dataSnapshot(){const s={};PERSIST_S.forEach(k=>{s[k]=S[k]});s.notifLog=(S.notifLog||[]).slice(0,100);return{v:1,accts:ACCTS,people:PEOPLE,bills:BILLS,cats:CATS,incats:INCATS,s}}
function dataRestore(o){
  if(!o||o.v!==1)throw new Error('Unknown data format');
  ACCTS.splice(0,ACCTS.length,...o.accts);BILLS.splice(0,BILLS.length,...o.bills);CATS.splice(0,CATS.length,...o.cats);INCATS.splice(0,INCATS.length,...o.incats);
  for(const k of Object.keys(PEOPLE))delete PEOPLE[k];Object.assign(PEOPLE,o.people);
  PERSIST_S.forEach(k=>{if(o.s[k]!==undefined)S[k]=o.s[k]});
}
function polFromState(){const c=S.security;return{type:LOCK.type,finger:!!c.finger&&Native.biometric,face:!!c.face&&Native.biometric,erase:!!c.erase,eraseN:c.eraseN,autoLock:c.autoLock}}
function persistNow(){
  APP.q=APP.q.then(async()=>{
    if(!APP.session||!APP.meta)return;
    const snap=dataSnapshot(),json=JSON.stringify(snap),pol=JSON.stringify(polFromState());
    if(json!==APP.last){await Store.setBlob(await Vault.encryptJson(APP.session,snap));APP.last=json}
    if(pol!==APP.lastPol){APP.meta.pol=JSON.parse(pol);await Store.setMeta(APP.meta);APP.lastPol=pol}
  }).catch(e=>{console.error('save failed',e)});
  return APP.q;
}
function persistSoon(){if(!APP.session)return;clearTimeout(APP.timer);APP.timer=setTimeout(persistNow,250)}
async function loadData(){const b=await Store.blob();if(b)dataRestore(await Vault.decryptJson(APP.session,b));Object.assign(BANKS,S.bankInfo||{});applyRates();APP.last=JSON.stringify(dataSnapshot());applyTheme();if(!S._tid)S._tid=5000}

/* ---------- lock screen ---------- */
function lockMsg(){const pw=LOCK.type==='pw';return LOCK.phase==='enter'?(pw?'Enter your password':'Enter your PIN'):LOCK.phase==='rec'?'Enter your recovery key':LOCK.phase==='new1'?(pw?'Choose a new password':'Choose a new PIN'):(pw?'Type it once more':'Enter it once more')}
function lockHtmlApp(){
  const pw=LOCK.type==='pw',L=pinLen(),ph=LOCK.phase,strong=APP.meta&&APP.meta.mode==='strong';
  let body='';
  if(ph==='rec')body=`<input id="lrk" class="pwf rkf" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"><button class="lbtn" data-a="recGo">Continue</button><button class="lnk" data-a="lockBack">Back</button>`;
  else if(pw)body=`<input id="lpw" class="pwf" type="password" autocomplete="off" placeholder="${ph==='enter'?'Password':ph==='new1'?'New password, 8 or more characters':'Repeat password'}"><button class="lbtn" data-a="pwGo">${ph==='enter'?'Unlock':'Continue'}</button>${ph==='enter'&&strong?`<button class="lnk" data-a="forgot">Forgot password?</button>`:ph!=='enter'?`<button class="lnk" data-a="lockBack">Back</button>`:''}`;
  else body=`<div class="pdots" id="pd">${Array.from({length:L},()=>'<i></i>').join('')}</div><div class="kp">${[['1',''],['2','ABC'],['3','DEF'],['4','GHI'],['5','JKL'],['6','MNO'],['7','PQRS'],['8','TUV'],['9','WXYZ']].map(k=>`<button data-a="pk" data-k="${k[0]}" aria-label="${k[0]}">${k[0]}<small>${k[1]}</small></button>`).join('')}${Native.biometric&&APP.meta&&APP.meta.pol&&(APP.meta.pol.finger||APP.meta.pol.face)?`<button class="g" data-a="bio" aria-label="Unlock with fingerprint">${ic('finger')}</button>`:'<span></span>'}<button data-a="pk" data-k="0" aria-label="0">0</button><button class="g" data-a="pk" data-k="bk" aria-label="Delete">${ic('back')}</button></div>${ph==='enter'&&strong?`<button class="lnk" data-a="forgot">Forgot PIN?</button>`:ph!=='enter'?`<button class="lnk" data-a="lockBack">Back</button>`:''}`;
  return `<div class="lock" id="lock"><div class="coin">${mark(84)}</div><h1 class="disp">Vittaro</h1><p id="lmsg">${lockMsg()}</p>${body}</div>`;
}
function renderLock(msg){$('#overlay').innerHTML=lockHtmlApp();if(msg){const m=$('#lmsg');if(m)m.textContent=msg}const f=$('#lpw')||$('#lrk');if(f)setTimeout(()=>{try{f.focus()}catch(e){}},50)}
function shake(){const pd=$('#pd');if(pd){pd.classList.remove('shake');void pd.offsetWidth;pd.classList.add('shake')}}
function waitLeft(){const f=APP.meta&&APP.meta.fail;return f&&f.until?Math.ceil((f.until-Date.now())/1000):0}
function fmtWait(s){return s>=3600?'1 hour':s>=120?Math.ceil(s/60)+' minutes':s>=60?'1 minute':s+' seconds'}
function tickWait(){clearTimeout(LOCK.tick);const m=$('#lmsg');if(!m)return;const s=waitLeft();if(s>0){m.textContent='Too many tries. Wait '+fmtWait(s)+'.';LOCK.tick=setTimeout(tickWait,s>120?5000:500)}else m.textContent=lockMsg()}
async function registerFail(){
  const f=APP.meta.fail||{n:0,until:0};f.n++;const pw=LOCK.type==='pw';
  if(f.n>=5)f.until=Date.now()+LADDER[Math.min(f.n-5,4)]*1000;
  APP.meta.fail=f;await Store.setMeta(APP.meta);
  const pol=APP.meta.pol||{};
  if(pol.erase&&f.n>=pol.eraseN){await wipeAll();return}
  shake();LOCK.buf='';const pd=$$('#pd i');pd.forEach(i=>i.classList.remove('on'));
  const m=$('#lmsg');if(f.n>=5){tickWait()}else if(m)m.textContent='Wrong '+(pw?'password':'PIN')+'. '+(5-f.n)+' tries before a wait.';
  const p=$('#lpw');if(p){p.value='';p.focus()}
}
async function wipeAll(){await Store.wipe();APP.meta=null;APP.session=null;APP.last='';APP.lastPol='';emptyMock();ACCTS.length=0;S.setup=null;S.locked=true;startSetup();render(true);toast('Too many wrong tries. All data on this phone was erased.','trash')}
async function tryUnlock(secret){
  if(LOCK.busy)return;if(waitLeft()>0){tickWait();return}
  LOCK.busy=true;const m=$('#lmsg');if(m)m.textContent='Unlocking…';
  try{
    const dk=APP.meta.mode==='easy'?await Store.deviceKey():null;
    const ses=await Vault.unlock(APP.meta,secret,dk);
    if(!ses){LOCK.busy=false;await registerFail();return}
    APP.session=ses;APP.meta.fail={n:0,until:0};
    if(Vault.needsUpgrade(APP.meta)){try{APP.meta=await Vault.setSecret(APP.meta,ses,secret,null)}catch(e){console.error(e)}}
    await Store.setMeta(APP.meta);
    await loadData();LOCK.busy=false;LOCK.phase='enter';unlock();
  }catch(e){LOCK.busy=false;console.error(e);const mm=$('#lmsg');if(mm)mm.textContent='Could not read your data. It was not changed.'}
}
A.pwGo=()=>{const v=($('#lpw')||{}).value||'';if(!v)return;secretEntered(v)};
async function secretEntered(sec){
  LOCK.buf='';
  if(LOCK.phase==='enter')return tryUnlock(sec);
  if(LOCK.phase==='new1'){if(LOCK.type==='pw'&&sec.length<8){renderLock('Use 8 or more characters');return}LOCK.first=sec;LOCK.phase='new2';renderLock();return}
  if(LOCK.phase==='new2'){if(sec!==LOCK.first){LOCK.phase='new1';LOCK.first='';renderLock('They did not match. Try again');shake();return}
    APP.meta=await Vault.setSecret(APP.meta,APP.session,sec,null);APP.meta.fail={n:0,until:0};await Store.setMeta(APP.meta);
    await loadData();LOCK.phase='enter';LOCK.first='';unlock();toast('New '+(LOCK.type==='pw'?'password':'PIN')+' is set','shield')}
}
A.forgot=()=>{LOCK.phase='rec';LOCK.buf='';renderLock()};
A.lockBack=()=>{LOCK.phase='enter';LOCK.buf='';LOCK.first='';APP.session=APP.pending?null:APP.session;renderLock()};
A.recGo=async()=>{
  const v=(($('#lrk')||{}).value||'');if(Vault.cleanRK(v).length<24){const m=$('#lmsg');if(m)m.textContent='A recovery key has 24 letters and numbers.';return}
  if(waitLeft()>0){tickWait();return}
  const m=$('#lmsg');if(m)m.textContent='Checking…';
  const ses=await Vault.unlockWithRecovery(APP.meta,v);
  if(!ses){await registerFail();const mm=$('#lmsg');if(mm&&waitLeft()<=0)mm.textContent='That recovery key did not work.';return}
  APP.session=ses;LOCK.phase='new1';LOCK.buf='';LOCK.first='';renderLock();
};
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const t=e.target;if(t&&t.id==='lpw')A.pwGo();else if(t&&t.id==='lrk')A.recGo()});

/* ---------- sensitive actions ask for the lock again ---------- */
async function verifySecret(sec){const dk=APP.meta.mode==='easy'?await Store.deviceKey():null;return !!(await Vault.unlock(APP.meta,sec,dk))}
function pwVerifySheet(p){return{title:'Enter your password',body:`<p class="mu" style="margin-bottom:14px">Vittaro asks again before showing anything this sensitive.</p><label class="field">${ic('key')}<input id="vpw" type="password" autocomplete="off" placeholder="Password"></label><div class="btns"><button class="btn pri" data-a="pinvPw">Continue</button></div>`}}
async function afterVerified(){
  S.sheets.pop();renderSheets();
  if(APP.meta.mode!=='strong'){toast('Easy mode has no recovery key. Your phone screen lock can reset it','key');return}
  const r=await Vault.rotateRecovery(APP.meta,APP.session);APP.meta=r.meta;await Store.setMeta(APP.meta);S._rk=r.recoveryKey;openSheet('recovery');
}
A.pinvPw=async()=>{const v=($('#vpw')||{}).value||'';if(!v)return;if(await verifySecret(v))afterVerified();else toast('Wrong password','alert')};

/* ---------- first-run setup ---------- */
async function makeVault(u){
  const secret=u.type==='pw'?u.pw:u.pin;let dk=null;
  if(u.mode==='easy'){dk=await Vault.newDeviceKey();APP.devKey=dk}
  const r=await Vault.create({secret,mode:u.mode,deviceKey:dk});u.made=r;S._rk=r.recoveryKey||'';
}
async function finishSetup(){
  const u=S.setup,r=u.made;if(!r){toast('Go back and choose a protection mode','alert');return}
  S.security.lockType=u.type==='pw'?'Password':u.type==='pin6'?'PIN (6 digits)':'PIN (4 digits)';S.security.mode=u.mode;
  S.security.finger=!!((u.finger||u.face)&&Native.biometric);S.security.face=false;S.security.autoLock='30 sec';S.smsOn=false;S.bpw=u.mode==='easy'?u.bpw:'';
  LOCK.type=u.type;LOCK.len=u.type==='pin6'?6:4;
  if(u.mode==='easy')await Store.setDeviceKey(APP.devKey);
  const meta=Object.assign({},r.meta,{fail:{n:0,until:0},pol:polFromState()});APP.meta=meta;APP.session=r.session;APP.lastPol=JSON.stringify(meta.pol);
  await Store.setMeta(meta);APP.last='';await persistNow();if(S.security.finger||S.security.face){if(!(await bioEnroll())){S.security.finger=false;S.security.face=false}}
  S._rk='';S.setup=null;S.locked=false;applySecure();$('#overlay').innerHTML='';S.tab='home';render(true);confetti();toast('Vittaro is ready','shield');
}

/* ---------- time, auto-lock, housekeeping ---------- */
function updateSbar(){const e=$('.sbar span');if(e)e.textContent=NOWTIME}
function leave(){APP.leftAt=Date.now();persistNow();if(!S.locked&&APP.session&&S.security.autoLock==='Instantly'&&!S.setup)lockApp()}
function comeBack(){setClock();updateSbar();if(S.locked||!APP.session||S.setup)return;const s=AUTO_SECS[S.security.autoLock];if(s!==undefined&&(Date.now()-APP.leftAt)/1000>=s&&APP.leftAt)lockApp();else render()}
document.addEventListener('visibilitychange',()=>{if(IS_DEMO)return;document.hidden?leave():comeBack()});
window.addEventListener('pagehide',()=>{if(!IS_DEMO)persistNow()});

/* ---------- actions that need the Android build ---------- */

/* ---------- start ---------- */
async function appBoot(){
  installApp();document.body.classList.add('app');emptyMock();setClock();resetAdd();
  $('#sicons').innerHTML=ic('signal')+ic('wifi')+ic('battery');updateSbar();
  const _render=render;render=function(f){const r=_render(f);persistSoon();return r};
  setInterval(()=>{const d0=TODAY;setClock();updateSbar();if(d0!==TODAY&&!S.locked&&!S.setup)render()},30000);
  await initNative();APP.meta=await Store.meta();
  if(!APP.meta){S.locked=true;startSetup();render(true);return}
  LOCK.type=(APP.meta.pol&&APP.meta.pol.type)||'pin4';LOCK.len=LOCK.type==='pin6'?6:4;
  if(APP.meta.pol){S.security.autoLock=APP.meta.pol.autoLock||'30 sec'}
  S.locked=true;renderLock();$('#phone').classList.add('lock-on');render(true);
  if(waitLeft()>0)tickWait();
}

SH.goalNew=()=>({title:'New goal',body:`<label class="field">${ic('edit')}<input id="gn" placeholder="Name, for example New phone" maxlength="28" autocomplete="off"></label><label class="field">${ic('rupee')}<input id="gt" inputmode="decimal" placeholder="Target amount" autocomplete="off"></label><label class="field">${ic('cal')}<input id="gb" placeholder="Aiming for, for example Mar 2027" maxlength="20" autocomplete="off"></label>`,foot:`<button class="btn pri" data-a="saveGoal">Save goal</button>`});
function viewApp(orig){return function(){
  const t=S.tab,st=S.nav[t],pg=st&&st.length?st[st.length-1].p:null;
  const plus=(s)=>`<button class="ib" data-a="sheet" data-s="${s}" aria-label="Add">${ic('plus')}</button>`;
  if(pg==='accounts'&&!ACCTS.length)return hdr('Accounts','Everything in one place',plus('addAcct'),true)+zeroCard('bank','No accounts yet','Add your bank accounts, cards, wallets and cash. Vittaro keeps them on this phone only.','Add an account','data-a="sheet" data-s="addAcct"');
  if(pg==='goals'&&!S.goals.length)return hdr('Goals','Small steps, real money',plus('goalNew'),true)+zeroCard('flag','No goals yet','Save towards something you want, such as a trip or a new laptop, and watch it grow.','New goal','data-a="sheet" data-s="goalNew"');
  if(pg==='goals')return orig().replace('<div class="r"></div>','<div class="r">'+plus('goalNew')+'</div>');
  if(pg==='bills'&&!BILLS.length)return hdr('Bills and recurring','Nothing coming up',plus('addBill'),true)+zeroCard('repeat','No recurring entries','Add rent, subscriptions and other bills. Vittaro reminds you before they are due.','Add one','data-a="sheet" data-s="addBill"');
  if(pg==='udhar'&&!Object.keys(PEOPLE).length&&!S.txns.some(x=>['lend','borrow'].includes(x.kind)))return hdr('Lent & Borrowed','Who owes whom','',true)+zeroCard('users','Nobody owes anyone','When you lend money or borrow some, add it from the plus button and it shows up here.','Add an entry','data-a="tab" data-t="add"');
  if(!pg&&t==='home'&&!S.txns.length)return hdrT('Welcome','Your money, kept private on this phone','')+zeroCard('sparkle',ACCTS.length?'Add your first entry':'Start with an account',ACCTS.length?'Tap the plus button below to record spending or income. Everything stays on this phone.':'Add a bank account, card or cash first. Then record your first entry.',ACCTS.length?'Add entry':'Add an account',ACCTS.length?'data-a="tab" data-t="add"':'data-a="sheet" data-s="addAcct"');
  if(!pg&&t==='txns'&&!S.txns.length)return hdrT('Activity','0 entries','')+zeroCard('list','No entries yet','Everything you add shows up here, newest first, with search and filters.',ACCTS.length?'Add entry':'Add an account',ACCTS.length?'data-a="tab" data-t="add"':'data-a="sheet" data-s="addAcct"');
  if(!pg&&t==='analytics'&&!S.txns.length)return hdrT('Insights','Nothing to show yet','')+zeroCard('chart','Insights start with your first entries','Charts, the spending calendar and habits appear once you have added some entries.','');
  return orig()}}
A.saveGoal=()=>{const n=($('#gn').value||'').trim(),a=parseFloat($('#gt').value),by=($('#gb').value||'').trim()||'No date';if(!n||!(a>0)){toast('Add a name and target','alert');return}
  S.goals.push({id:'g'+Date.now(),name:n,ic:'flag',c:S.goals.length%12,target:Math.round(a*100),saved:0,by});closeSheet();render();toast('Goal saved')};
function installApp(){viewHtml=viewApp(viewHtml);
  const rvc=A.rvConfirm;A.rvConfirm=()=>{if(!ACCTS.length){toast('Add an account first','alert');return}if(S.review&&!ACCTS.some(a=>a.id===S.review.acct))S.review.acct=ACCTS[0].id;if(S.review&&S.review.to&&!ACCTS.some(a=>a.id===S.review.to))S.review.to='';rvc()};
  A.saveAcct=()=>{const n=($('#an').value||'').trim(),o=parseFloat($('#ao').value)||0;if(!n){toast('Give it a name','alert');return}const ty=S._nt||'bank';
    const a={id:'a'+Date.now(),name:n,type:ty,ic:ty==='card'?'card':ty==='cash'?'cash':ty==='wallet'?'wallet':'bank',c:ACCTS.length%12,last:'',open:ty==='card'?-Math.round(o*100):Math.round(o*100),limit:10000000,due:10,bill:1};
    ACCTS.push(a);resetAdd(S.add&&S.add.kind);closeSheet();render();toast(n+' added')};
A.pk=d=>{
  if(LOCK.busy||waitLeft()>0&&LOCK.phase==='enter')return;vib();
  if(d.k==='bk')LOCK.buf=LOCK.buf.slice(0,-1);else if(LOCK.buf.length<pinLen())LOCK.buf+=d.k;
  const n=LOCK.buf.length;$$('#pd i').forEach((e,i)=>e.classList.toggle('on',i<n));
  if(n===pinLen())setTimeout(()=>secretEntered(LOCK.buf),140);
};
A.bio=()=>{const m=$('#lmsg');if(m)m.textContent='Fingerprint needs the Android app.'};
installNative();
lockApp=function(){S.locked=true;LOCK.phase='enter';LOCK.buf='';S.sheets=[];renderSheets();renderLock();$('#phone').classList.add('lock-on')}
const _unlockBase=unlock;
unlock=function(){_unlockBase();if(APP.session&&APP.meta&&APP.meta.mode)persistSoon()};
const _pinvSheet=SH.pinv;SH.pinv=p=>(!IS_DEMO&&LOCK.type==='pw')?pwVerifySheet(p):_pinvSheet(p);
A.pinv=d=>{const t=topSheet();t.p.buf=t.p.buf||'';const L=pinLen();if(d.k==='⌫')t.p.buf=t.p.buf.slice(0,-1);else if(t.p.buf.length<L)t.p.buf+=d.k;renderSheets();
  if(t.p.buf.length===L){const b=t.p.buf;verifySecret(b).then(ok=>{if(ok)afterVerified();else{t.p.buf='';renderSheets();toast('Wrong PIN','alert')}})}};
A.suNext=async d=>{
  const u=S.setup;if(!u||u._busy)return;
  if(u.step===5&&u.mode==='easy'&&u.made&&u.bpw&&u.bpw.length<8&&!window.VITTARO_ITER){toast('Use 8 or more characters','alert');return}
  if(u.step<6){
    let to=u.step+1;if(to===3&&!Native.biometric)to=4;
    if(to===5){u._busy=true;try{await makeVault(u)}catch(e){u._busy=false;toast('Could not set up encryption','alert');return}u._busy=false}
    u.step=to;if(to===2&&u.type!=='pw'){u.pin='';u.conf='';u.phase='enter'}renderSetup();return;
  }
  const wantSms=!!Native.p&&!(d&&d.skip);
  await finishSetup();
  if(wantSms)await setSmsOn(true);
};
A.lockNow=()=>{if(IS_DEMO){lockApp();return}persistNow().then(lockApp)};
installBackup();installMode();installNet();installRemind();installAutoBackup();installTeach();installAlertSheet();installFixes();installPolish();
const NEEDS_ANDROID={};
Object.keys(NEEDS_ANDROID).forEach(k=>{A[k]=()=>toast(NEEDS_ANDROID[k]+' is added in the next build','alert')});
}
