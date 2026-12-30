/* The only two things Vittaro ever fetches from the internet: exchange rates, and the latest release number on GitHub.
   Neither request carries anything about you. Both are skipped quietly when offline. */
const NET={
  rateUrls:['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/inr.json','https://latest.currency-api.pages.dev/v1/currencies/inr.json'],
  relUrl:'https://api.github.com/repos/udaythakur7469/vittaro/releases/latest',
  page:'https://github.com/udaythakur7469/vittaro/releases/latest',
  every:24*3600*1000,
  fetch:(u,o)=>window.fetch(u,o)};
async function netJson(u){const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);try{const r=await NET.fetch(u,{signal:c.signal,cache:'no-store',headers:{Accept:'application/json'}});if(!r.ok)throw new Error('http '+r.status);return await r.json()}finally{clearTimeout(t)}}
/* Rates come back as "1 rupee = x foreign". Vittaro stores rupees per one foreign unit. */
function parseRates(j){
  const t=j&&j.inr;if(!t||typeof t!=='object')throw new Error('bad rates');const out={};
  for(const c of Object.keys(CUR)){if(c==='INR')continue;const v=Number(t[c.toLowerCase()]);if(v>0&&isFinite(v)){const r=1/v;if(r>0.001&&r<100000)out[c]=Math.round(r*10000)/10000}}
  if(!Object.keys(out).length)throw new Error('no rates');return out}
async function refreshRates(force){
  const fx=S.fx||{};if(!force&&fx.at&&Date.now()-fx.at<NET.every)return false;
  for(const u of NET.rateUrls){try{const out=parseRates(await netJson(u));S.fx={at:Date.now(),rates:out};applyRates();return true}catch(e){}}
  return false}
function applyRates(){const r=S.fx&&S.fx.rates;if(!r)return;for(const c of Object.keys(r))if(CUR[c])CUR[c].r=r[c]}
function verParts(v){return String(v).replace(/^v/i,'').split('-')[0].split('.').map(n=>parseInt(n,10)||0)}
function newerVersion(a,b){const x=verParts(a),y=verParts(b);for(let i=0;i<3;i++){if((x[i]||0)>(y[i]||0))return true;if((x[i]||0)<(y[i]||0))return false}return false}
async function checkUpdate(manual){
  const u=S.upd||{};if(!manual&&u.at&&Date.now()-u.at<NET.every)return null;
  let j;try{j=await netJson(NET.relUrl)}catch(e){if(manual)toast('Could not reach GitHub. Try again later','alert');return null}
  const tag=j&&j.tag_name;if(!tag||j.draft||j.prerelease){S.upd={at:Date.now(),latest:u.latest||''};if(manual)toast('You have the latest version','check');return null}
  S.upd={at:Date.now(),latest:String(tag).replace(/^v/i,'')};
  if(newerVersion(tag,APP_VERSION)){
    if(S.notifSet.update&&u.notified!==S.upd.latest){S.upd.notified=S.upd.latest;S.notifLog.unshift({k:'update',ic:'download',c:'var(--info)',t:'Vittaro '+S.upd.latest+' is available',b:'Get it from GitHub Releases.',ago:'now',r:0})}
    else S.upd.notified=u.notified;
    if(manual)toast('Version '+S.upd.latest+' is available','download');return S.upd.latest}
  if(manual)toast('You have the latest version','check');return null}
function installNet(){
  const about=PG.about;
  PG.about=()=>{
    const old=srow('refresh','var(--info)','Check for updates','Asks GitHub Releases. Nothing personal is sent.',ic('chev','mu'),'upd');
    const nv=S.upd&&S.upd.latest&&newerVersion(S.upd.latest,APP_VERSION);
    const row=srow('refresh','var(--info)','Check for updates',nv?'Version '+S.upd.latest+' is available on GitHub Releases.':'Asks GitHub Releases. Nothing personal is sent.',ic('chev','mu'),'upd');
    const srcOld=srow('git','var(--tx2)','Source code','github.com/udaythakur7469/vittaro',ic('chev','mu'),'toast','data-m="Opens GitHub in your browser"');
    const srcNew=srow('git','var(--tx2)','Source code','github.com/udaythakur7469/vittaro',ic('chev','mu'),'openUrl','data-u="https://github.com/udaythakur7469/vittaro"');
    const i=Native.info,vh=`<span class="flab">Verify this download</span><div class="card">`+(i?`<div class="tiny">APK SHA-256</div><div class="raw" style="margin:6px 0 12px;font-size:11px">${esc(i.apkSha256)}</div><div class="tiny">Signing certificate SHA-256</div><div class="raw" style="margin-top:6px;font-size:11px">${esc(i.certSha256)}</div>`:`<div class="tiny">These fingerprints are read from the installed app, so they show in the Android app.</div>`)+`</div>`;
    return about().replace(old,row).replace(srcOld,srcNew).replace(/<span class="flab">Verify this download<\/span><div class="card">[\s\S]*?<\/div><\/div>/,()=>vh)};
  A.upd=()=>A.checkUpd();
  A.openUrl=d=>{if(Native.p)Native.p.openUrl({url:d.u}).catch(()=>toast('Could not open the link','alert'));else window.open(d.u,'_blank','noopener')};
  A.checkUpd=async()=>{const v=await checkUpdate(true);render();return v};
  /* After unlocking, once a day. A failure is silent. */
  const ub=unlock;unlock=function(){ub();setTimeout(()=>{refreshRates(false).then(ch=>{if(ch)render()});checkUpdate(false).then(()=>{})},1500)};
}
