/* Switching between Strong and Easy protection. A safety backup is saved first; the data key stays the same,
   so every entry is kept. Needs the current PIN or password. */
SH.modeSwitch=()=>{const toEasy=S.security.mode==='strong',pw=LOCK.type==='pw';
  return{title:'Switch to '+(toEasy?'Easy':'Strong')+' mode',body:`<div class="note" style="--c:var(--acc)">${ic('info')}<div>${toEasy?'Your recovery key stops working. Your phone\'s own screen lock can reset Vittaro instead. Backups will open with a backup password you choose now.':'You get a new recovery key, shown once. Your PIN or password becomes part of the key. Write the key down.'}</div></div><span class="flab">${pw?'Your password':'Your PIN'}</span><label class="field">${ic('key')}<input id="ms" type="password" ${pw?'':'inputmode="numeric"'} autocomplete="off" placeholder="${pw?'Password':'PIN'}"></label>${toEasy?`<span class="flab">Backup password</span><label class="field">${ic('lock')}<input id="mb" type="password" autocomplete="off" placeholder="8 or more characters"></label>`:''}<p class="tiny">A safety backup is saved first, so you can go back.</p>`,foot:`<div class="btns"><button class="btn" data-a="closeSheet">Cancel</button><button class="btn pri" data-a="modeGo">Switch</button></div>`}};
function installMode(){
A.switchMode=()=>openSheet('modeSwitch');
A.modeGo=async()=>{
  if(A.modeGo.busy)return;const sec=($('#ms')||{}).value||'',toEasy=S.security.mode==='strong',bpw=($('#mb')||{}).value||'';
  if(!sec){toast('Type your '+(LOCK.type==='pw'?'password':'PIN'),'alert');return}
  if(toEasy&&bpw.length<8){toast('The backup password needs 8 or more characters','alert');return}
  A.modeGo.busy=true;
  try{
    if(!(await verifySecret(sec))){toast('Wrong '+(LOCK.type==='pw'?'password':'PIN'),'alert');return}
    try{const safety=await buildBackup();await FileIO.save('Vittaro-before-switch-'+stampName()+'.vittaro',safety);S.backups.unshift({id:'bk'+Date.now(),d:TODAY,t:NOWTIME,size:Math.max(1,Math.round(safety.length/1024))+' KB',kind:'Safety copy'})}
    catch(e){toast('The safety backup was not saved, so nothing was changed','alert');return}
    if(toEasy){const dk=await Vault.newDeviceKey(),m=await Vault.toEasy(APP.meta,APP.session,sec,dk);
      await Store.setDeviceKey(dk);APP.devKey=dk;APP.meta=m;S.security.mode='easy';S.bpw=bpw;await Store.setMeta(m);
      S.sheets=[];persistNow();render();toast('Switched to Easy mode','shield')}
    else{const r=await Vault.toStrong(APP.meta,APP.session,sec);
      APP.meta=r.meta;S.security.mode='strong';S.bpw='';await Store.setMeta(APP.meta);await Store.setDeviceKey(null);APP.devKey=null;S._rk=r.recoveryKey;
      S.sheets=[];persistNow();render();openSheet('recovery');toast('Switched to Strong mode','shield')}
  }finally{A.modeGo.busy=false}};
}
