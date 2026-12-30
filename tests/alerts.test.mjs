import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
function fake(st){return w=>{const P={biometricStatus:async()=>({available:false}),setSecure:async()=>{},appInfo:async()=>({apkSha256:'a'.repeat(64),certSha256:'AA:BB'}),scheduleReminders:async()=>{},setWidget:async()=>{},
  smsEnable:async o=>({granted:!!o.enabled}),drainSms:async()=>({messages:[]}),
  setAlertSheet:async o=>{st.sheet=JSON.parse(o.json);st.sets=(st.sets||0)+1},clearAlertSheet:async()=>{st.sheet=null;st.clears=(st.clears||0)+1}};
  w.Capacitor={isNativePlatform:()=>true,Plugins:{VittaroNative:P}}}}
async function ready(){const st={},p=boot({storage:memStorage(),pre:fake(st)});await runSetup(p,{});
  p.ev("ACCTS.push({id:'a1',name:'Bank',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1});S.budgets.total=1000000;S.budgets.cats={food:100000};render()");return {st,p}}
test('the alert sheet is sent to Android only when bank messages are on and the switch is on, and is removed when either is off',async()=>{
  const {st,p}=await ready();p.ev('syncNative()');await sleep(50);assert.ok(!st.sheet);
  p.ev('S.smsOn=true;syncNative()');await sleep(50);assert.ok(st.sheet);assert.equal(st.sheet.budget,1000000);assert.equal(st.sheet.cats.food.b,100000);
  const n=st.sets;p.ev('syncNative()');await sleep(30);assert.equal(st.sets,n);
  p.ev("A.notT({k:'closed'})");assert.equal(p.ev('S.notifSet.closed'),0);p.ev('syncNative()');await sleep(50);assert.equal(st.sheet,null);
  p.ev("A.notT({k:'closed'})");p.ev('syncNative()');await sleep(50);assert.ok(st.sheet);
  p.ev('S.smsOn=false;syncNative()');await sleep(50);assert.equal(st.sheet,null);
});
test('messages waiting for review count towards the sheet, and the sheet holds no transactions or names',async()=>{
  const {st,p}=await ready();p.ev("S.smsOn=true;S.txns.unshift({id:'t1',kind:'expense',date:TODAY,time:'09:00',cat:'food',sub:'x',merchant:'Secret Cafe',amt:50000,cur:'INR',acct:'a1',tags:[],src:'manual',note:'private note'})");
  p.ev("S.staged.push({id:'s1',bank:'HDFC',dir:'debit',amt:20000,merchant:'SWIGGY',date:TODAY,time:'10:00',raw:'SECRET RAW TEXT',guess:{kind:'expense',cat:'food'},unknown:false})");
  p.ev('syncNative()');await sleep(50);assert.equal(st.sheet.spent,70000);assert.equal(st.sheet.cats.food.v,70000);
  const j=JSON.stringify(st.sheet);assert.ok(!/Secret Cafe|private note|SECRET RAW TEXT|Bank/.test(j));
});
test('erasing everything also clears the alert sheet; the Notifications page explains the switch',async()=>{
  const {st,p}=await ready();p.ev("S.smsOn=true;syncNative()");await sleep(50);assert.ok(st.sheet);
  p.ev("goMore('notifs')");assert.match(p.ev("document.querySelector('#view').textContent"),/While Vittaro is closed/);assert.match(p.ev("document.querySelector('#view').textContent"),/does not need your PIN/);
  const c=st.clears||0;await p.ev('wipeAll()');assert.ok((st.clears||0)>c);
});
