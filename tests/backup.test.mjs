import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
async function ready(o){const st=memStorage(),p=boot({storage:st});const rk=await runSetup(p,o||{});
  p.ev("ACCTS.push({id:'h1',name:'My Secret Bank',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1});S.txns.unshift({id:'t1',kind:'expense',date:'2026-12-18',time:'10:00',cat:'food',sub:'Coffee',merchant:'Unique Cafe Name',amt:12345,cur:'INR',acct:'h1',tags:['x'],src:'manual',note:'=cmd|calc'});render()");
  p.ev('window.SAVED=[];FileIO.save=async(n,t)=>{SAVED.push({n,t});return true}');return {st,p,rk}}
const saved=p=>JSON.parse(p.ev('JSON.stringify(SAVED)'));
async function doBackup(p){p.ev('A.backupNow()');await until(()=>p.ev('SAVED.length')>0);await sleep(50);return saved(p).pop()}
async function restoreInto(p,file,secret){
  p.ev("openSheet('restoreFile',{})");const w=p.w;const f=new w.File([file.t],file.n);const fi=w.document.querySelector('#rf');Object.defineProperty(fi,'files',{value:[f],configurable:true});
  w.document.querySelector('#rs').value=secret;p.ev('A.restoreGo()');await sleep(600)}
test('strong backup is encrypted, named, and listed',async()=>{
  const {p}=await ready();const b=await doBackup(p);assert.match(b.n,/^Vittaro-backup-\d{4}-\d\d-\d\d-\d{4}\.vittaro$/);
  assert.ok(!b.t.includes('Unique Cafe')&&!b.t.includes('My Secret Bank')&&!b.t.includes('12345'));const f=JSON.parse(b.t);assert.equal(f.app,'vittaro');assert.equal(f.mode,'strong');
  assert.equal(p.ev('S.backups.length'),1);assert.equal(p.ev("S.backups[0].kind"),'Manual');assert.deepEqual(p.errors,[]);
});
test('restore on a brand new install with a different PIN, using the old PIN',async()=>{
  const {p}=await ready();const b=await doBackup(p);
  const n=boot({storage:memStorage()});await runSetup(n,{secret:'9999'});n.ev('window.SAVED=[];FileIO.save=async(a,t)=>{SAVED.push({n:a,t});return true}');
  await restoreInto(n,b,'1234');assert.equal(n.ev('S.txns.length'),1);assert.equal(n.ev('S.txns[0].merchant'),'Unique Cafe Name');assert.equal(n.ev('ACCTS[0].name'),'My Secret Bank');
  assert.equal(n.ev('S.security.lockType'),p.ev('S.security.lockType'));assert.ok(n.ev('SAVED.some(x=>/safety-copy/.test(x.n))'));assert.equal(n.ev("S.backups[0].kind"),'Safety copy');
  await sleep(500);assert.deepEqual(n.errors,[]);
});
test('restore also works with the recovery key, and the restored data is saved under the new lock',async()=>{
  const {p,rk}=await ready();const b=await doBackup(p);const st=memStorage();const n=boot({storage:st});await runSetup(n,{secret:'9999'});n.ev('FileIO.save=async()=>true');
  await restoreInto(n,b,rk);assert.equal(n.ev('S.txns.length'),1);await sleep(600);
  const r=boot({storage:st});await until(()=>!!r.$('#lock'));for(const k of '9999')r.ev(`A.pk({k:'${k}'})`);await until(()=>r.ev('S.locked')===false);assert.equal(r.ev('S.txns.length'),1);
});
test('wrong secret, a non-backup file and a damaged file change nothing',async()=>{
  const {p}=await ready();const b=await doBackup(p);const n=boot({storage:memStorage()});await runSetup(n,{secret:'9999'});n.ev('FileIO.save=async()=>true');
  await restoreInto(n,b,'0000');assert.equal(n.ev('S.txns.length'),0);
  await restoreInto(n,{n:'x.vittaro',t:'hello'},'1234');assert.equal(n.ev('S.txns.length'),0);
  const f=JSON.parse(b.t);f.data.ct=f.data.ct.slice(0,-8)+'AAAAAAAA';await restoreInto(n,{n:'y.vittaro',t:JSON.stringify(f)},'1234');assert.equal(n.ev('S.txns.length'),0);assert.equal(n.ev('S.backups.length'),0);
});
test('easy mode: backup opens with the backup password only',async()=>{
  const {p}=await ready({type:'pin4',secret:'1234',mode:'easy',bpw:'my backup pw'});const b=await doBackup(p);assert.equal(JSON.parse(b.t).mode,'easy');assert.ok(!b.t.includes('Unique Cafe'));
  const n=boot({storage:memStorage()});await runSetup(n,{secret:'9999'});n.ev('FileIO.save=async()=>true');
  await restoreInto(n,b,'1234');assert.equal(n.ev('S.txns.length'),0);await restoreInto(n,b,'my backup pw');assert.equal(n.ev('S.txns.length'),1);
});
test('CSV export has every entry, readable names, and guards against spreadsheet formulas',async()=>{
  const {p}=await ready();p.ev("A.exportX({f:'CSV'})");await until(()=>p.ev('SAVED.length')>0);const c=saved(p)[0];assert.match(c.n,/\.csv$/);
  const lines=c.t.replace('\ufeff','').trim().split('\r\n');assert.equal(lines.length,2);assert.match(lines[0],/^Date,Time,Type,Amount/);assert.match(lines[1],/2026-12-18,10:00,Expense,123\.45,INR,My Secret Bank,,Food/);assert.ok(lines[1].includes("'=cmd|calc"));
});
