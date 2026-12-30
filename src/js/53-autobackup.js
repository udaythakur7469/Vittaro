/* Automatic backups. Android does not let an app run reliably at 03:00 while it is closed, so Vittaro makes the backup
   the next time you open and unlock it after it falls due. The file goes to the folder you chose.
   A backup is also made the first time you open a new version, before anything else changes. */
function autoDueAt(){const mode=S.autoBackup;if(mode==='off')return null;const last=S.backups.find(b=>/^Auto/.test(b.kind));if(!last)return 0;const days=mode==='daily'?1:7;return Date.parse(addDays(last.d,days)+'T00:00:00')}
async function runAutoBackup(reason){
  if(!Native.p||!S.abFolder||A.runAutoBackup.busy)return false;A.runAutoBackup.busy=true;
  try{
    const text=await buildBackup(),name=(reason==='update'?'Vittaro-before-update-'+APP_VERSION+'-':'Vittaro-auto-')+stampName()+'.vittaro';
    await Native.p.writeToFolder({name,text});
    S.backups.unshift({id:'bk'+Date.now(),d:TODAY,t:NOWTIME,size:Math.max(1,Math.round(text.length/1024))+' KB',kind:reason==='update'?'Before update':'Auto, '+S.autoBackup,name});S.backups=S.backups.slice(0,30);
    try{await Native.p.pruneFolder({prefix:'Vittaro-auto-',keep:7})}catch(e){}
    render();return true}
  catch(e){S.abFolder=false;toast('Automatic backup could not save. Choose the folder again.','alert');render();return false}
  finally{A.runAutoBackup.busy=false}}
A.runAutoBackup=()=>runAutoBackup('auto');
async function autoBackupCheck(){
  if(S.locked||S.setup||!APP.session||!Native.p)return;
  if(S.lastVer&&S.lastVer!==APP_VERSION&&S.abFolder){S.lastVer=APP_VERSION;await runAutoBackup('update');return}
  S.lastVer=APP_VERSION;
  const due=autoDueAt();if(due!==null&&S.abFolder&&Date.now()>=due&&(APP.meta.mode==='strong'||S.bpw))await runAutoBackup('auto')}
function installAutoBackup(){
  A.autoB=async d=>{
    if(d.v==='off'){S.autoBackup='off';render();return}
    if(!Native.p){toast('Automatic backup needs the Android app','alert');return}
    if(APP.meta.mode==='easy'&&!S.bpw){toast('Set a backup password first','alert');return}
    if(!S.abFolder){try{const r=await Native.p.pickFolder();if(!r||!r.picked){toast('No folder chosen, so automatic backup stays off','alert');return}S.abFolder=true}catch(e){toast('Could not use that folder','alert');return}}
    S.autoBackup=d.v;render();toast('Automatic backup is '+d.v,'cloud');autoBackupCheck()};
  const ub=unlock;unlock=function(){ub();setTimeout(autoBackupCheck,4000)};
  setInterval(autoBackupCheck,3600000)}
