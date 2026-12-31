/* Real-app backup, restore and export. Files are encrypted before they leave the app.
   Strong mode:  the backup holds the wrapped data key (same PIN/password or recovery key opens it) plus the data.
   Easy mode:    the backup is encrypted with the backup password chosen at setup. */
const FileIO={async save(name,text,mime){
  if(window.VittaroNative&&window.VittaroNative.saveFile)return window.VittaroNative.saveFile(name,text,mime||'application/octet-stream');
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:mime||'application/octet-stream'}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);return true}};
const KEEP_BACKUPS=2;
/* On the phone every backup goes to one folder you choose. Older ones are removed only after the new one is written. */
async function saveBackup(name,text){
  if(!Native.p||!Native.p.writeToFolder)return FileIO.save(name,text);
  if(!S.abFolder){const r=await Native.p.pickFolder();if(!r||!r.picked)throw new Error('no folder');S.abFolder=true}
  try{await Native.p.writeToFolder({name,text})}catch(e){S.abFolder=false;throw e}
  try{await Native.p.pruneFolder({prefix:'Vittaro-',keep:KEEP_BACKUPS})}catch(e){}
  return true}
function logBackup(kind,name,text){S.backups.unshift({id:'bk'+Date.now(),d:TODAY,t:NOWTIME,size:Math.max(1,Math.round(text.length/1024))+' KB',kind,name});S.backups=S.backups.slice(0,Native.p?KEEP_BACKUPS:30)}
function stampName(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes())}
async function buildBackup(){
  if(!APP.session||!APP.meta)throw new Error('locked');
  const snap=dataSnapshot(),f={app:'vittaro',kind:'backup',v:1,created:new Date().toISOString(),mode:APP.meta.mode,count:S.txns.length};
  if(APP.meta.mode==='strong'){const m=APP.meta;f.meta={v:m.v,mode:m.mode,iter:m.iter,kdf:m.kdf,rkdf:m.rkdf,salt:m.salt,wrap:m.wrap,rsalt:m.rsalt,rwrap:m.rwrap};f.data=await Vault.encryptJson(APP.session,snap)}
  else{if(!S.bpw)throw new Error('no backup password');f.data=await Vault.sealWith(S.bpw,snap)}
  return JSON.stringify(f)}
async function readBackup(text,secret){
  let f;try{f=JSON.parse(text)}catch(e){throw new Error('notbackup')}
  if(!f||f.app!=='vittaro'||f.kind!=='backup'||f.v!==1||!f.data)throw new Error('notbackup');
  try{
    if(f.mode==='strong'){let ses=await Vault.unlock(f.meta,secret);if(!ses&&/^[A-Za-z0-9\- ]{20,}$/.test(secret))ses=await Vault.unlockWithRecovery(f.meta,secret);if(!ses)throw new Error('wrong');return await Vault.decryptJson(ses,f.data)}
    return await Vault.openWith(secret,f.data)
  }catch(e){throw new Error('wrong')}}
function csvCell(v){let s=v==null?'':String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function buildCsv(){
  const head=['Date','Time','Type','Amount','Currency','Account','To account','Category','Sub-category','Merchant or person','Note','Tags','Source'];
  const nm=id=>{const a=ACCTS.find(x=>x.id===id);return a?a.name:''};
  const rows=S.txns.map(t=>[t.date,t.time||'',KINDS[t.kind]?KINDS[t.kind].n:t.kind,(t.amt/100).toFixed(2),t.cur||'INR',nm(t.acct),t.to?nm(t.to):'',t.cat?catOf(t.cat).name:'',t.sub||'',t.person||t.merchant||'',t.note||'',(t.tags||[]).join(' '),t.src||'']);
  return '\ufeff'+[head].concat(rows).map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'}
SH.restoreFile=()=>({title:'Restore from a file',body:`<div class="note" style="--c:var(--warn)">${ic('alert')}<div>Restoring replaces everything on this phone with what is in the file. Vittaro saves a copy of your current data first.</div></div><span class="flab">Backup file</span><label class="field">${ic('file')}<input id="rf" type="file" accept=".vittaro,application/json"></label><span class="flab">To open it</span><label class="field">${ic('key')}<input id="rs" type="password" autocomplete="off" placeholder="PIN, password or recovery key"></label><p class="tiny">If it was made in Easy mode, type the backup password you chose at setup.</p>`,foot:`<div class="btns"><button class="btn" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="restoreGo">Restore</button></div>`});
function installBackup(){
  SH.restore=()=>SH.restoreFile();
  const pb=PG.backup;PG.backup=()=>pb().replace('every night at 03:00','once a day, the next time you open Vittaro').replace('every Sunday at 03:00','once a week, the next time you open Vittaro').replace('data-m="Backup password is set"','data-m="'+(APP.meta&&APP.meta.mode==='easy'?(S.bpw?'Backup password is set':'No backup password yet'):'Backups open with your PIN, password or recovery key')+'"')+`<div class="list" style="margin-top:12px">${srow('upload','var(--inc)','Restore from a file','Choose a Vittaro backup file',ic('chev','mu'),'sheet','data-s="restoreFile"')}</div>`;
  A.backupNow=async()=>{
    if(APP.meta&&APP.meta.mode==='easy'&&!S.bpw){toast('Set a backup password first','alert');return}
    openSheet('backing');
    try{const text=await buildBackup(),name='Vittaro-backup-'+stampName()+'.vittaro';await saveBackup(name,text);logBackup('Manual',name,text);
      S.sheets=S.sheets.filter(x=>x.n!=='backing');renderSheets();render();toast('Backup saved and encrypted','cloud')}
    catch(e){S.sheets=S.sheets.filter(x=>x.n!=='backing');renderSheets();toast('Backup failed. Nothing was changed','alert')}};
  A.restoreGo=async()=>{
    const fi=$('#rf'),sec=($('#rs')||{}).value||'',file=fi&&fi.files&&fi.files[0];
    if(!file){toast('Choose a backup file','alert');return}if(!sec){toast('Type the PIN, password or recovery key','alert');return}
    let snap;try{snap=await readBackup(await file.text(),sec)}catch(e){toast(e.message==='notbackup'?'That is not a Vittaro backup':'Wrong PIN, password or key for this backup','alert');return}
    try{const safety=await buildBackup(),sn='Vittaro-safety-copy-'+stampName()+'.vittaro';await saveBackup(sn,safety);logBackup('Safety copy',sn,safety)}
    catch(e){toast('Could not save a safety copy, so nothing was changed','alert');return}
    const keep={abFolder:S.abFolder,security:S.security,bpw:S.bpw,backups:S.backups,autoBackup:S.autoBackup};
    dataRestore(snap);Object.assign(S,keep);S.staged=S.staged||[];resetAdd();S.sheets=[];S.nav={home:[],txns:[],analytics:[],more:[]};
    await persistNow();renderSheets();render(true);toast('Restored. A safety copy of your old data was saved','cloud')};
  A.exportX=d=>{if(d.f==='PDF'){const t=topSheet(),w=!!(t&&t.n==='report'&&t.p&&t.p.w==='weekly');let pdf;try{pdf=reportPdf(w)}catch(e){toast('Could not make the PDF','alert');return}
    S.sheets=[];renderSheets();FileIO.save('Vittaro-'+(w?'weekly':'monthly')+'-summary-'+stampName()+'.pdf',pdf,'application/pdf').then(()=>toast('Saved the PDF','download'),()=>toast('The PDF was not saved','alert'));return}
    S.sheets=[];renderSheets();FileIO.save('Vittaro-entries-'+stampName()+'.csv',buildCsv(),'text/csv');toast('Saved the CSV file','download')};
}
