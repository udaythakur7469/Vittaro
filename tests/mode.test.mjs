import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
const key=(p,k)=>{for(const c of k)p.ev(`A.pk({k:'${c}'})`)};
async function ready(o){const st=memStorage(),p=boot({storage:st});const rk=await runSetup(p,o||{});
  p.ev("ACCTS.push({id:'a1',name:'Keep This',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1});render()");p.ev('window.SAVED=[];FileIO.save=async(n,t)=>{SAVED.push({n,t});return true}');return {st,p,rk}}
const fill=(p,sec,bpw)=>{p.ev("openSheet('modeSwitch',{})");p.w.document.querySelector('#ms').value=sec;const b=p.w.document.querySelector('#mb');if(b&&bpw)b.value=bpw};
test('Strong to Easy: safety backup, same data, PIN still works, recovery key no longer does',async()=>{
  const {st,p,rk}=await ready();fill(p,'1234','long backup pw');p.ev('A.modeGo()');await until(()=>p.ev("S.security.mode")==='easy');await sleep(600);
  assert.equal(p.ev('SAVED.length'),1);assert.match(p.ev('SAVED[0].n'),/before-switch/);assert.equal(st._m.get('meta').mode,'easy');assert.equal(p.ev('S.bpw'),'long backup pw');
  const b=boot({storage:st});await until(()=>!!b.$('#lock'));assert.ok(!b.$('[data-a=forgot]'));key(b,'0000');await sleep(300);assert.equal(b.ev('S.locked'),true);key(b,'1234');await until(()=>b.ev('S.locked')===false);assert.equal(b.ev('ACCTS[0].name'),'Keep This');
  const bk=await (async()=>{b.ev('S.security.reask=false;window.SAVED=[];FileIO.save=async(n,t)=>{SAVED.push({n,t});return true}');b.ev('A.backupNow()');await until(()=>b.ev('SAVED.length')>0);return JSON.parse(b.ev('SAVED[0].t'))})();assert.equal(bk.mode,'easy');
});
test('Easy to Strong: new recovery key is shown and works; PIN works',async()=>{
  const {st,p}=await ready({type:'pin4',secret:'1234',mode:'easy',bpw:'my backup pw'});fill(p,'1234');p.ev('A.modeGo()');await until(()=>p.ev("S.security.mode")==='strong');await sleep(600);
  const rk=p.ev('S._rk');assert.match(rk,/^([A-Z2-9]{4}-){5}[A-Z2-9]{4}$/);assert.equal(st._m.get('meta').mode,'strong');assert.equal(p.ev('S.bpw'),'');assert.equal(p.ev("topSheet().n"),'recovery');
  const b=boot({storage:st});await until(()=>!!b.$('#lock'));assert.ok(b.$('[data-a=forgot]'));key(b,'1234');await until(()=>b.ev('S.locked')===false);assert.equal(b.ev('ACCTS[0].name'),'Keep This');
  const c=boot({storage:st});await until(()=>!!c.$('#lock'));c.ev('A.forgot()');c.$('#lrk').value=rk;c.ev('A.recGo()');await until(()=>c.ev('LOCK.phase')==='new1');
});
test('wrong PIN, short backup password, or a failed safety backup change nothing',async()=>{
  const {st,p}=await ready();fill(p,'9999','long backup pw');p.ev('A.modeGo()');await sleep(500);assert.equal(p.ev('S.security.mode'),'strong');
  fill(p,'1234','short');p.ev('A.modeGo()');await sleep(300);assert.equal(p.ev('S.security.mode'),'strong');
  p.ev('FileIO.save=async()=>{throw new Error("cancelled")}');fill(p,'1234','long backup pw');p.ev('A.modeGo()');await sleep(600);assert.equal(p.ev('S.security.mode'),'strong');assert.equal(st._m.get('meta').mode,'strong');assert.equal(p.ev('S.backups.length'),0);
});
test('password lock can switch too',async()=>{
  const {st,p}=await ready({type:'pw',secret:'correct horse'});fill(p,'correct horse','long backup pw');p.ev('A.modeGo()');await until(()=>p.ev("S.security.mode")==='easy');await sleep(500);
  const b=boot({storage:st});await until(()=>!!b.$('#lpw'));b.$('#lpw').value='correct horse';b.ev('A.pwGo()');await until(()=>b.ev('S.locked')===false);
});
