import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
function fake(st){return w=>{const P={biometricStatus:async()=>({available:false}),setSecure:async()=>{},appInfo:async()=>({apkSha256:'a'.repeat(64),certSha256:'AA:BB'}),scheduleReminders:async()=>{},setWidget:async()=>{},drainSms:async()=>({messages:[]}),
  takeLaunchAction:async()=>{const a=st.act||'';st.act='';return{action:a}}};w.Capacitor={isNativePlatform:()=>true,Plugins:{VittaroNative:P}}}}
test('the widget buttons open the Add screen with the right kind, but only after unlock, and nothing is added by them',async()=>{
  const st={},p=boot({storage:memStorage(),pre:fake(st)});await runSetup(p,{});
  p.ev("ACCTS.push({id:'a1',name:'Bank',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1});S.tab='home';render(true)");
  const n=p.ev('S.txns.length');st.act='add_income';await until(()=>p.ev('S.tab')==='add'&&p.ev('S.add.kind')==='income');assert.equal(p.ev('S.txns.length'),n);
  p.ev("S.tab='home';render(true)");st.act='add_expense';await until(()=>p.ev('S.add.kind')==='expense'&&p.ev('S.tab')==='add');
  // locked: the request waits for the unlock
  p.ev("S.tab='home';render(true);lockApp()");await until(()=>p.ev('S.locked')===true);st.act='add_income';await sleep(1800);assert.equal(p.ev('S.locked'),true);assert.notEqual(p.ev('S.tab'),'add');
  for(const k of '1234')p.ev(`A.pk({k:'${k}'})`);await until(()=>p.ev('S.locked')===false,8000);await until(()=>p.ev('S.tab')==='add'&&p.ev('S.add.kind')==='income',4000);
  assert.deepEqual(p.errors,[]);
});
