import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
/* A stand-in for the Android plugin. "Keystore" here is a map; the real one is in VittaroNativePlugin.java. */
function fake(state){return w=>{const P={
  biometricStatus:async()=>({available:true}),
  setSecure:async o=>{state.secure=o.enabled},
  bioEnroll:async o=>{state.bioKey=o.key;return{blob:'blob-'+o.key.length}},
  bioUnlock:async o=>{if(state.invalid)throw Object.assign(new Error('x'),{code:'KEY_INVALIDATED'});if(state.cancel)throw Object.assign(new Error('x'),{code:'CANCELLED'});return{key:state.bioKey}},
  bioClear:async()=>{state.cleared=true;state.bioKey=null},
  smsEnable:async o=>({granted:state.grant!==false}),
  drainSms:async()=>{const m=state.queue||[];state.queue=[];return{messages:m}},
  saveFile:async o=>{state.saved=o;return{saved:true}}};
  w.Capacitor={isNativePlatform:()=>true,Plugins:{VittaroNative:P}}}}
const key=(p,k)=>{for(const c of k)p.ev(`A.pk({k:'${c}'})`)};
test('with the Android plugin present, biometrics and file saving are switched on',async()=>{
  const s={};const p=boot({storage:memStorage(),pre:fake(s)});await until(()=>!!p.ev('S.setup'));assert.equal(p.ev('Native.biometric'),true);assert.equal(p.ev('Native.platform'),'android');
  assert.equal(p.ev('typeof window.VittaroNative.saveFile'),'function');
});
test('setup with quick unlock enrols it; the lock screen then unlocks without the PIN',async()=>{
  const s={},st=memStorage();const a=boot({storage:st,pre:fake(s)});await runSetup(a,{});
  await until(()=>!!s.bioKey);assert.ok(st._m.get('meta').bio);assert.equal(a.ev('S.security.finger'),true);assert.equal(s.secure,true);
  a.ev("ACCTS.push({id:'q1',name:'Quick',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1});render()");await sleep(500);
  const b=boot({storage:st,pre:fake(s)});await until(()=>!!b.$('#lock'));assert.ok(b.$('[data-a=bio]'));b.ev('A.bio()');await until(()=>b.ev('S.locked')===false);assert.equal(b.ev('ACCTS[0].name'),'Quick');
  assert.deepEqual(b.errors,[]);
});
test('quick unlock does not count as a wrong try, and a cancelled prompt leaves the PIN pad usable',async()=>{
  const s={},st=memStorage();const a=boot({storage:st,pre:fake(s)});await runSetup(a,{});await until(()=>!!s.bioKey);
  const b=boot({storage:st,pre:fake(s)});await until(()=>!!b.$('#lock'));s.cancel=true;b.ev('A.bio()');await sleep(200);assert.equal(b.ev('S.locked'),true);assert.equal(st._m.get('meta').fail.n,0);
  key(b,'1234');await until(()=>b.ev('S.locked')===false);
});
test('when the phone says the fingerprints changed, quick unlock is turned off and the PIN still works',async()=>{
  const s={},st=memStorage();const a=boot({storage:st,pre:fake(s)});await runSetup(a,{});await until(()=>!!s.bioKey);
  const b=boot({storage:st,pre:fake(s)});await until(()=>!!b.$('#lock'));s.invalid=true;b.ev('A.bio()');await until(()=>/changed/.test(b.$('#lmsg').textContent));
  assert.equal(st._m.get('meta').bio,undefined);assert.equal(s.cleared,true);key(b,'1234');await until(()=>b.ev('S.locked')===false);
});
test('turning the screenshot block off and on reaches the plugin',async()=>{
  const s={};const p=boot({storage:memStorage(),pre:fake(s)});await runSetup(p,{});p.ev("A.secT({k:'shot'})");await until(()=>s.secure===false);p.ev("A.secT({k:'shot'})");await until(()=>s.secure===true);
});
test('message detection: permission refused keeps it off; granted drains the queue into staged entries',async()=>{
  const s={grant:false};const p=boot({storage:memStorage(),pre:fake(s)});await runSetup(p,{});
  p.ev("ACCTS.push({id:'h1',name:'HDFC Savings',type:'bank',ic:'bank',c:1,last:'5521',open:0,limit:0,due:10,bill:1});render()");
  p.ev('A.smsT()');await sleep(100);assert.equal(p.ev('S.smsOn'),false);
  s.grant=true;p.ev('A.smsT()');await until(()=>p.ev('S.smsOn')===true);
  s.queue=[{sender:'AD-HDFCBK-S',body:'Rs.486.00 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-SWIGGY. Ref 635212908841.'}];
  await p.ev('drainSms()');await sleep(100);assert.equal(p.ev('S.staged.length'),1);assert.equal(s.queue.length,0);
});
test('with message detection off, nothing is read from the queue',async()=>{
  const s={queue:[{sender:'AD-HDFCBK-S',body:'Rs.1.00 debited from A/c XX5521 on 19-12-26. Ref 123456789012'}]};const p=boot({storage:memStorage(),pre:fake(s)});await runSetup(p,{});
  await p.ev('drainSms()');assert.equal(s.queue.length,1);assert.equal(p.ev('S.staged.length'),0);
});
test('the Teach Vittaro page shows the message switch',async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});p.ev("goMore('rules')");assert.match(p.ev("document.querySelector('#view').textContent"),/Read bank messages/);
});
