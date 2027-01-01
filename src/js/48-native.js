/* The bridge to the Android layer (plugin "VittaroNative"). On a computer there is no plugin,
   so every feature here quietly stays off and the rest of the app works as before. */
async function initNative(){
  const cap=window.Capacitor;if(!cap||!cap.isNativePlatform||!cap.isNativePlatform())return;
  const P=cap.Plugins&&cap.Plugins.VittaroNative;if(!P)return;
  Native.p=P;Native.platform='android';
  try{Native.biometric=!!(await P.biometricStatus()).available}catch(e){Native.biometric=false}
  try{Native.info=await P.appInfo()}catch(e){Native.info=null}
  window.VittaroNative={saveFile:async(name,text,mime)=>{const r=await P.saveFile({name,text,mime});if(!r||!r.saved)throw new Error('cancelled');return true}};
}
function applySecure(){if(Native.p)Native.p.setSecure({enabled:!!S.security.shot}).catch(()=>{})}
async function bioEnroll(){
  if(!Native.p||!Native.biometric||!APP.session||!APP.meta)return false;
  try{const r=await Native.p.bioEnroll({key:Vault.b64(APP.session.raw),title:'Turn on quick unlock'});APP.meta.bio=r.blob;await Store.setMeta(APP.meta);return true}catch(e){return false}}
async function bioDisable(){if(Native.p)try{await Native.p.bioClear()}catch(e){}if(APP.meta&&APP.meta.bio){delete APP.meta.bio;await Store.setMeta(APP.meta)}}
async function bioUnlockNow(){
  if(LOCK.busy||!Native.p||!APP.meta)return;if(waitLeft()>0){tickWait();return}
  const m=$('#lmsg');if(!APP.meta.bio){if(m)m.textContent='Quick unlock is not set up. Use your '+(LOCK.type==='pw'?'password':'PIN')+'.';return}
  LOCK.busy=true;
  try{
    const r=await Native.p.bioUnlock({blob:APP.meta.bio,title:'Unlock Vittaro'});
    const ses=await Vault.sessionFromRaw(Vault.unb64(r.key));APP.session=ses;
    try{await loadData()}catch(e){APP.session=null;throw Object.assign(new Error('bad key'),{code:'KEY_INVALIDATED'})}
    LOCK.busy=false;LOCK.phase='enter';unlock();
  }catch(e){
    LOCK.busy=false;APP.session=null;const mm=$('#lmsg');
    if(e&&e.code==='KEY_INVALIDATED'){await bioDisable();S.security.finger=false;S.security.face=false;if(mm)mm.textContent='Your fingerprints or face data changed, so quick unlock was turned off. Use your '+(LOCK.type==='pw'?'password':'PIN')+'.'}
    else if(mm&&!(e&&e.code==='CANCELLED'))mm.textContent='Quick unlock did not work. Use your '+(LOCK.type==='pw'?'password':'PIN')+'.'}}
async function drainSms(){
  if(!Native.p||!S.smsOn||S.locked||S.setup||!APP.session)return;
  try{const r=await Native.p.drainSms();if(r&&r.messages&&r.messages.length)VittaroSms.ingest(r.messages)}catch(e){}}
async function setSmsOn(on){
  if(!on){S.smsOn=false;if(Native.p)try{await Native.p.smsEnable({enabled:false})}catch(e){}render();return}
  if(!Native.p){toast('Bank message detection needs the Android app','alert');return}
  try{const r=await Native.p.smsEnable({enabled:true});if(!r.granted){S.smsOn=false;toast('Allow SMS and notifications in the Android prompt to turn this on','alert');render();return}S.smsOn=true;render();toast('Bank message detection is on','sms')}
  catch(e){S.smsOn=false;toast('Could not turn on message detection','alert');render()}}
function installNative(){
  A.bio=()=>bioUnlockNow();
  A.smsT=()=>setSmsOn(!S.smsOn);
  const secT=A.secT;
  A.secT=async d=>{
    if(d.k==='finger'||d.k==='face'){
      if(!S.security[d.k]){
        if(!Native.biometric){toast('Quick unlock needs the Android app and a saved fingerprint or face','alert');return}
        if(!APP.meta||!APP.meta.bio){const ok=await bioEnroll();if(!ok){toast('Quick unlock was not turned on','alert');return}}
        S.security[d.k]=true;render();return}
      S.security[d.k]=false;if(!S.security.finger&&!S.security.face)await bioDisable();render();return}
    secT(d);if(d.k==='shot')applySecure()};
  const rules=PG.rules;
  PG.rules=()=>{const h=rules();const row=`<div class="list" style="margin-bottom:12px">${srow('sms','var(--acc)','Read bank messages','Finds new transactions and asks you to confirm each one',toggle(S.smsOn,'smsT'))}</div><p class="tiny" style="margin:-4px 2px 14px">Only messages that look like bank alerts are used. The text is deleted once you confirm or dismiss it. Nothing leaves this phone.</p>`;
    const pre=hdr('Teach Vittaro','How it reads your bank messages','',true);return h.startsWith(pre)?pre+row+h.slice(pre.length):h};
  const ub=unlock;unlock=function(){ub();applySecure();drainSms()};
  setInterval(drainSms,5000);
  /* The widget's "+ Expense" and "+ Income" buttons only open Vittaro. After you unlock, it goes to the Add screen. */
  let QA='';
  async function quickAction(){
    try{if(Native.p&&Native.p.takeLaunchAction){const r=await Native.p.takeLaunchAction();if(r&&r.action)QA=r.action}}catch(e){}
    if(!QA||S.locked||S.setup)return;const q=QA;QA='';S.sheets=[];renderSheets();
    if(q==='updates'){S.tab='more';S.nav.more=[{p:'about'}];render(true);A.upd();return}
    if(q==='review'){S.tab='home';S.nav.home=[];render(true);await drainSms();if(S.staged.length)A.reviewNext();else toast('No bank messages to review','sms');return}
    S.tab='add';resetAdd(q==='add_income'?'income':'expense');render(true)}
  const ub2=unlock;unlock=function(){ub2();setTimeout(quickAction,300)};
  setInterval(quickAction,1500);document.addEventListener('visibilitychange',()=>{if(!document.hidden)quickAction()});
}
