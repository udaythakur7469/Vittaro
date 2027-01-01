/* App-only: "not a payment" messages, License link, and in-app updates. */

/* ---------- messages you marked as not a payment (NotPay.java does the same while the app is closed) ---------- */
function msgSig(sender,body){
  const head=String(sender||'').toUpperCase().replace(/^[A-Z]{2}-/,'').replace(/-[A-Z]$/,'');
  const text=String(body||'').toLowerCase().replace(/(https?:\/\/|www\.)[^ \t\r\n]+/g,'~').replace(/[0-9]+([.,][0-9]+)*/g,'#')
    .replace(/#[-\/ ]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-\/ ]?#/g,'#').replace(/[ \t\r\n]+/g,' ').trim();
  return head+'|'+text}
const sendIgnored=()=>{if(Native.p&&Native.p.setIgnored)Native.p.setIgnored({sigs:S.notPay.map(x=>x.sig)}).catch(()=>{})};
function installNotPay(){
  const ing=ingestSms;ingestSms=msg=>{
    if(S.locked||S.setup)return ing(msg);
    const sig=msgSig(msg.sender,msg.body);if(S.notPay.some(x=>x.sig===sig))return'ignored';
    const old=new Set(S.staged),r=ing(msg);S.staged.filter(x=>!old.has(x)).forEach(x=>{x.sender=msg.sender});return r};
  const rv=SH.review;SH.review=()=>{const o=rv(),r=S.review,st=r&&S.staged.find(x=>x.id===r.id);
    if(st&&st.raw)o.body+=`<button class="btn" style="margin-top:10px" data-a="notPay">${ic('x')}Not a payment message</button>`;return o};
  A.notPay=()=>{const st=S.staged.find(x=>x.id===S.review.id);if(!st)return;
    const sig=msgSig(st.sender,st.raw);if(!S.notPay.some(x=>x.sig===sig))S.notPay.push({sig,ex:st.raw.slice(0,90)});
    const gone=S.staged.filter(x=>msgSig(x.sender,x.raw)===sig).map(x=>x.id);
    S.staged=S.staged.filter(x=>!gone.includes(x.id));S.staged.forEach(x=>{if(gone.includes(x.pair))x.pair=null});
    closeSheet();sendIgnored();render();toast('Messages like this will be ignored','check')};
  A.notPayUndo=d=>{S.notPay.splice(+d.i,1);sendIgnored();render()};
  const rules=PG.rules;PG.rules=()=>rules()+(S.notPay.length?`<span class="flab">Ignored as not a payment</span><div class="list">${S.notPay.map((x,i)=>`<div class="row"><div class="m"><small>${esc(x.ex)}</small></div><button class="btn sm" data-a="notPayUndo" data-i="${i}">Undo</button></div>`).join('')}</div>`:'');
  const ub=unlock;unlock=function(){ub();sendIgnored()}}

/* ---------- updates ---------- */
const UPD={state:'idle',list:[],log:'',busy:''};
const RAW_LOG='https://raw.githubusercontent.com/udaythakur7469/vittaro/main/CHANGELOG.md';
const updateReady=()=>!!(S.upd&&S.upd.latest&&newerVersion(S.upd.latest,APP_VERSION));
function releaseList(all){
  return (Array.isArray(all)?all:[]).filter(r=>!r.draft&&!r.prerelease&&r.tag_name&&newerVersion(r.tag_name,APP_VERSION)).map(r=>{
    const apk=(r.assets||[]).find(a=>/\.apk$/i.test(a.name));
    return{v:String(r.tag_name).replace(/^v/i,''),url:apk?apk.browser_download_url:'',sha:apk&&/^sha256:/.test(apk.digest||'')?apk.digest.slice(7):'',notes:r.body||''}})
    .sort((a,b)=>newerVersion(a.v,b.v)?-1:newerVersion(b.v,a.v)?1:0)}
function changesFor(log,v){
  const out=[];let on=false;
  for(const line of String(log||'').split('\n')){if(/^## /.test(line)){if(on)break;on=line.slice(3).trim().replace(/^v/i,'').split(' ')[0]===v;continue}if(on&&line.trim())out.push(line.trim().replace(/^[-*] /,''))}
  return out}
async function loadUpdates(){
  UPD.state='loading';
  try{UPD.list=releaseList(await netJson(NET.relUrl.replace('/releases/latest','/releases?per_page=30')));UPD.state='ready'}catch(e){UPD.state='error'}
  try{const r=await NET.fetch(RAW_LOG,{cache:'no-store'});UPD.log=r.ok?await r.text():''}catch(e){UPD.log=''}
  if(topSheet()&&topSheet().n==='updates')renderSheets()}
const closeDialog=()=>{const d=$('#dlg');if(d)d.remove();return!!d};
function installUpdates(){
  SH.updates=()=>({title:'Updates',body:UPD.state==='loading'?'<p class="mu">Checking GitHub…</p>':UPD.state==='error'?'<p class="mu">Could not reach GitHub. Try again later.</p>':!UPD.list.length?'<p class="mu">You have the latest version.</p>':
    `<div class="list">${UPD.list.map((u,i)=>`<div class="row"><button class="cpick" data-a="updNotes" data-i="${i}"><div class="m"><b>v${esc(u.v)} available</b><small>${UPD.busy===u.v?'Downloading…':'Tap to see what changed'}</small></div>${ic('chevd','mu')}</button><button class="ib" data-a="updGet" data-i="${i}" aria-label="Download v${esc(u.v)}">${ic('download')}</button></div>`).join('')}</div>`});
  A.upd=async()=>{await checkUpdate(true);render();if(updateReady()){openSheet('updates');await loadUpdates()}};
  A.updNotes=d=>{const u=UPD.list[+d.i];if(!u)return;closeDialog();
    let lines=changesFor(UPD.log,u.v);if(!lines.length)lines=u.notes.split('\n').map(x=>x.trim().replace(/^[-*] /,'')).filter(Boolean);
    const el=document.createElement('div');el.id='dlg';el.innerHTML=`<div class="dlgbox" role="dialog" aria-modal="true"><h3>v${esc(u.v)}</h3><div class="dlgtx">${lines.length?'<ul>'+lines.map(l=>`<li>${esc(l)}</li>`).join('')+'</ul>':'<p>No notes for this version.</p>'}</div><button class="btn pri" id="dlgok">Close</button></div>`;
    $('#phone').appendChild(el);el.addEventListener('click',e=>{if(e.target===el||e.target.id==='dlgok')el.remove()})};
  A.updGet=async d=>{const u=UPD.list[+d.i];if(!u||UPD.busy)return;
    if(!Native.p||!Native.p.installUpdate||!u.url){A.openUrl({u:'https://github.com/udaythakur7469/vittaro/releases/tag/v'+u.v});return}
    UPD.busy=u.v;renderSheets();toast('Downloading v'+u.v,'download');
    try{const r=await Native.p.installUpdate({url:u.url,sha256:u.sha});if(r&&r.needsPermission)toast('Allow installs for Vittaro, then tap download again','alert')}
    catch(e){toast((e&&e.message)||'Could not download the update','alert')}
    UPD.busy='';if(topSheet()&&topSheet().n==='updates')renderSheets()};
  /* About: green dot when there is something new, and a working License link. */
  const about=PG.about;PG.about=()=>{const d=frag(about());
    d.querySelectorAll('.row').forEach(row=>{const b=row.querySelector('b');if(!b)return;
      if(b.textContent==='License'){row.dataset.a='openUrl';row.dataset.u='https://github.com/udaythakur7469/vittaro/blob/main/LICENSE'}
      if(b.textContent==='Check for updates'){const sm=row.querySelector('small');sm.textContent='Asks GitHub Releases. Nothing personal is sent.';
        if(updateReady())sm.innerHTML='<span class="newdot"></span><span class="up">New update available:</span> Version '+esc(S.upd.latest)+' is available.'}});
    return d.innerHTML}}
function installExtras(){installNotPay();installUpdates()}
