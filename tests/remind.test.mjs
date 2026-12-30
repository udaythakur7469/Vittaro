import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
function fake(st){return w=>{const P={biometricStatus:async()=>({available:false}),setSecure:async()=>{},appInfo:async()=>({apkSha256:'a'.repeat(64),certSha256:'AA:BB'}),
  scheduleReminders:async o=>{st.rem=o.items;st.remCalls=(st.remCalls||0)+1},setWidget:async o=>{st.widget=o;st.wCalls=(st.wCalls||0)+1},
  pickFolder:async()=>({picked:st.pick!==false}),writeToFolder:async o=>{if(st.fail)throw new Error('x');(st.files=st.files||[]).push(o)},pruneFolder:async o=>{st.pruned=o}};
  w.Capacitor={isNativePlatform:()=>true,Plugins:{VittaroNative:P}}}}
async function ready(opts={}){const st={},p=boot({storage:memStorage(),pre:fake(st),now:opts.now});await runSetup(p,{});
  p.ev("ACCTS.push({id:'a1',name:'Bank',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1});render()");return {st,p}}
const J=(p,e)=>JSON.parse(p.ev('JSON.stringify('+e+')'));
test('reminders: daily nudge, generic bill text, weekly summary; nothing in the past; quiet hours respected',async()=>{
  const {p}=await ready();const now=p.ev("new Date(TODAY+'T12:00:00').getTime()");
  p.ev("BILLS.push({id:'b1',name:'Secret Landlord',amt:2000000,day:+addDays(TODAY,6).slice(8),on:true,cat:'bills',ic:'home',acct:'a1',auto:false})");
  const r=J(p,`buildReminders(${now})`);assert.ok(r.length>5);assert.ok(r.every(x=>x.at>now));assert.ok(r.every(x=>Number.isInteger(x.id)));
  assert.ok(r.some(x=>x.title==='Anything to add from today?'));assert.ok(r.some(x=>x.title==='A bill is due soon'));assert.ok(r.some(x=>/weekly summary/.test(x.title)));
  assert.ok(!JSON.stringify(r).includes('Secret Landlord')&&!JSON.stringify(r).includes('20,00,000'));
  p.ev("S.notifSet.lockAmt=1");assert.ok(JSON.stringify(J(p,`buildReminders(${now})`)).includes('Secret Landlord'));p.ev("S.notifSet.lockAmt=0");
  p.ev("S.pref.nudge='23:30'");const q=J(p,`buildReminders(${now})`).filter(x=>x.title==='Anything to add from today?');assert.ok(q.every(x=>new Date(x.at).getHours()===7&&new Date(x.at).getMinutes()===0));
  p.ev("S.notifSet.nudge=0;S.notifSet.bill=0;S.notifSet.summary=0");assert.equal(J(p,`buildReminders(${now})`).length,0);
});
test('reminders: no nudge for today if you already logged something; backup reminder only when auto-backup is off and switched on',async()=>{
  const {p}=await ready();const now=p.ev("new Date(TODAY+'T08:00:00').getTime()");
  p.ev("S.txns.unshift({id:'x',kind:'expense',date:TODAY,time:'07:00',cat:'food',sub:'Coffee',merchant:'a',amt:100,cur:'INR',acct:'a1',tags:[],src:'manual',note:''})");
  const n=J(p,`buildReminders(${now})`).filter(x=>x.title==='Anything to add from today?');assert.ok(n.every(x=>new Date(x.at).toDateString()!==new Date(now).toDateString()));
  assert.ok(!J(p,`buildReminders(${now})`).some(x=>x.title==='Time for a backup'));p.ev("S.notifSet.backup=1");assert.ok(J(p,`buildReminders(${now})`).some(x=>x.title==='Time for a backup'));p.ev("S.autoBackup='daily'");assert.ok(!J(p,`buildReminders(${now})`).some(x=>x.title==='Time for a backup'));
});
test('the app sends reminders and the widget to Android, and the widget hides the amount by default',async()=>{
  const {st,p}=await ready();p.ev('syncNative()');await sleep(50);assert.ok(Array.isArray(st.rem)&&st.rem.length>0);assert.equal(st.widget.amount,'Rs ••••');
  p.ev('S.widgetAmt=true;syncNative()');await sleep(50);assert.ok(/^₹/.test(st.widget.amount)||/\d/.test(st.widget.amount));assert.ok(!/•/.test(st.widget.amount));
  const c=st.remCalls;p.ev('syncNative()');await sleep(30);assert.equal(st.remCalls,c);
  p.ev('lockApp()');await sleep(50);assert.equal(st.widget.amount,'Rs ••••');
});
test('automatic backup: needs a folder, runs when due, keeps seven, and says so when the folder fails',async()=>{
  const {st,p}=await ready();p.ev("A.autoB({v:'daily'})");await until(()=>p.ev('S.autoBackup')==='daily');await until(()=>(st.files||[]).length===1);
  assert.match(st.files[0].name,/^Vittaro-auto-.*\.vittaro$/);assert.ok(!st.files[0].text.includes('Bank'));assert.equal(st.pruned.keep,7);assert.equal(st.pruned.prefix,'Vittaro-auto-');assert.equal(p.ev("S.backups[0].kind"),'Auto, daily');
  await p.ev('autoBackupCheck()');assert.equal(st.files.length,1);
  p.ev("S.backups[0].d=addDays(TODAY,-2)");await p.ev('autoBackupCheck()');assert.equal(st.files.length,2);
  st.fail=true;p.ev("S.backups[0].d=addDays(TODAY,-2)");await p.ev('autoBackupCheck()');assert.equal(p.ev('S.abFolder'),false);
  st.pick=false;p.ev("A.autoB({v:'weekly'})");await sleep(100);assert.equal(p.ev('S.autoBackup'),'daily');
  p.ev("A.autoB({v:'off'})");assert.equal(p.ev('S.autoBackup'),'off');
});
test('a backup is made before the first run of a new version',async()=>{
  const {st,p}=await ready();p.ev("S.abFolder=true;S.autoBackup='weekly';S.lastVer='0.2.0';S.backups.unshift({id:'z',d:TODAY,t:'01:00',size:'1 KB',kind:'Auto, weekly'})");await p.ev('autoBackupCheck()');
  assert.equal(st.files.length,1);assert.ok(st.files[0].name.startsWith('Vittaro-before-update-'+p.ev('APP_VERSION')+'-'));assert.equal(p.ev('S.lastVer'),p.ev('APP_VERSION'));
});
test('sitting 4: lent reminders, goal dates and budget pace are scheduled, generic by default, and respect their switches',async()=>{
  const {p}=await ready();const now=p.ev("new Date(TODAY+'T08:00:00').getTime()");
  p.ev("S.notifSet.nudge=0;S.notifSet.bill=0;S.notifSet.summary=0");
  p.ev("S.txns.unshift({id:'l1',kind:'lend',date:addDays(TODAY,-13),time:'10:00',person:'Secret Rohan',amt:300000,cur:'INR',acct:'a1',tags:[],src:'manual',note:''})");
  let r=J(p,`buildReminders(${now},14)`);assert.ok(r.some(x=>x.title==='Someone still owes you money'));assert.ok(!JSON.stringify(r).includes('Secret Rohan'));
  p.ev("S.notifSet.lockAmt=1");assert.ok(JSON.stringify(J(p,`buildReminders(${now},14)`)).includes('Secret Rohan still owes you'));p.ev("S.notifSet.lockAmt=0");
  p.ev("S.txns.unshift({id:'l2',kind:'receive',date:TODAY,time:'10:00',person:'Secret Rohan',amt:300000,cur:'INR',acct:'a1',tags:[],src:'manual',note:''})");
  assert.ok(!J(p,`buildReminders(${now},14)`).some(x=>x.title==='Someone still owes you money'));
  p.ev("S.txns.shift();S.notifSet.udhar=0");assert.ok(!J(p,`buildReminders(${now},14)`).some(x=>x.title==='Someone still owes you money'));
  const mo=p.ev("(()=>{const d=D(addDays(TODAY,20));return MONTHS[d.getMonth()]+' '+d.getFullYear()})()");
  p.ev(`S.goals.push({id:'gq',name:'Secret Goal',ic:'flag',c:1,target:100000,saved:100,by:'${mo}'})`);
  const g=J(p,`buildReminders(${now},60)`).filter(x=>x.title==='A goal date is coming up');assert.ok(g.length>=1);assert.ok(!JSON.stringify(g).includes('Secret Goal'));
  p.ev("S.goals.find(x=>x.id==='gq').saved=100000");assert.ok(!J(p,`buildReminders(${now},60)`).some(x=>x.title==='A goal date is coming up'));
  p.ev("S.budgets.total=100000;S.notifSet.goal=0");p.ev("S.txns.unshift({id:'e1',kind:'expense',date:TODAY,time:'07:00',cat:'food',sub:'x',merchant:'a',amt:90000,cur:'INR',acct:'a1',tags:[],src:'manual',note:''})");
  const dl=p.ev("snapshot().daysLeft");if(dl>3)assert.ok(J(p,`buildReminders(${now},14)`).some(x=>x.title==='Your budget needs a look'));
  p.ev("S.notifSet.budget=0");assert.ok(!J(p,`buildReminders(${now},14)`).some(x=>x.title==='Your budget needs a look'));
});
test('sitting 4: in-app alerts are mirrored to the phone only while the app is in the background, with generic text',async()=>{
  const st={},p=boot({storage:memStorage(),pre:w=>{fake(st)(w);w.Capacitor.Plugins.VittaroNative.notifyNow=async o=>{(st.now=st.now||[]).push(o)}}});await runSetup(p,{});
  p.ev("notify({k:'budget',t:'Food budget is used up',b:'Rs 99 of 100'})");await sleep(20);assert.equal((st.now||[]).length,0);
  p.ev("Object.defineProperty(document,'hidden',{value:true,configurable:true})");
  p.ev("notify({k:'budget',t:'Food budget is used up',b:'Rs 99 of 100'})");await sleep(20);assert.equal(st.now.length,1);assert.equal(st.now[0].title,'Budget alert');assert.ok(!JSON.stringify(st.now).includes('Food'));
  p.ev("S.notifSet.budget=0;notify({k:'budget',t:'x',b:'y'})");await sleep(20);assert.equal(st.now.length,1);
  p.ev("S.notifSet.budget=1;S.notifSet.lockAmt=1;notify({k:'budget',t:'Food budget is used up',b:'Rs 99 of 100'})");await sleep(20);assert.equal(st.now[1].title,'Food budget is used up');
});
