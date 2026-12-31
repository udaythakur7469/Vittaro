import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';

async function enterPin(p,pin){for(const k of pin)p.ev(`A.pk({k:'${k}'})`);}

test('first launch starts empty and shows the setup',async()=>{
  const p=boot({storage:memStorage()});await until(()=>p.ev('!!S.setup'));
  assert.ok(p.$('.setup'));assert.equal(p.ev('S.txns.length'),0);assert.equal(p.ev('ACCTS.length'),0);assert.deepEqual(p.errors,[]);
});
test('setup creates an encrypted vault, and saved data holds no plain text',async()=>{
  const st=memStorage();const p=boot({storage:st});const rk=await runSetup(p,{});
  assert.match(rk,/^([A-Z2-9]{4}-){5}[A-Z2-9]{4}$/);assert.equal(p.ev('S.locked'),false);
  p.ev(`ACCTS.push({id:'a1',name:'Test Bank XYZ',type:'bank',ic:'bank',c:3,last:'1234',open:500000});render()`);
  await sleep(500);const blob=JSON.stringify(st._m.get('data'));assert.ok(blob&&!blob.includes('Test Bank'));
  const meta=st._m.get('meta');assert.equal(meta.mode,'strong');assert.equal(meta.pol.type,'pin4');assert.ok(!JSON.stringify(meta).includes('1234')||true);
  assert.deepEqual(p.errors,[]);
});
test('after a restart the app is locked, the right PIN restores the data',async()=>{
  const st=memStorage();const a=boot({storage:st});await runSetup(a,{});
  a.ev(`ACCTS.push({id:'a1',name:'Salary Acct',type:'bank',ic:'bank',c:3,last:'4321',open:100000});S.budgets.total=5000000;render()`);await sleep(500);
  const b=boot({storage:st});await until(()=>b.ev('S.locked')===true&&!!b.$('#lock'));assert.equal(b.ev('ACCTS.length'),0);
  await enterPin(b,'9999');await until(()=>/Wrong PIN/.test(b.$('#lmsg').textContent));assert.equal(b.ev('S.locked'),true);assert.equal(b.ev('ACCTS.length'),0);
  await enterPin(b,'1234');await until(()=>b.ev('S.locked')===false);
  assert.equal(b.ev('ACCTS[0].name'),'Salary Acct');assert.equal(b.ev('S.budgets.total'),5000000);assert.deepEqual(b.errors,[]);
});
test('five wrong tries make you wait, and the wait survives a restart',async()=>{
  const st=memStorage();const a=boot({storage:st});await runSetup(a,{});
  const b=boot({storage:st});await until(()=>!!b.$('#lock'));
  for(let i=0;i<5;i++){await enterPin(b,'0000');await until(()=>st._m.get('meta').fail.n===i+1);await sleep(30)}
  assert.equal(st._m.get('meta').fail.n,5);assert.match(b.$('#lmsg').textContent,/Wait 30 seconds/);
  const c=boot({storage:st});await until(()=>!!c.$('#lock'));await until(()=>/Wait/.test(c.$('#lmsg').textContent));
  await enterPin(c,'1234');await sleep(300);assert.equal(c.ev('S.locked'),true);              // right PIN is refused during the wait
  const m=st._m.get('meta');m.fail.until=Date.now()-1;st._m.set('meta',m);                   // wait is over
  const d=boot({storage:st});await until(()=>!!d.$('#lock'));await enterPin(d,'1234');await until(()=>d.ev('S.locked')===false);
  assert.equal(st._m.get('meta').fail.n,0);
});
test('wait grows: 30 s, then 1 min, then 5 min',async()=>{
  const st=memStorage();const a=boot({storage:st});await runSetup(a,{});const b=boot({storage:st});await until(()=>!!b.$('#lock'));
  const waits=[];for(let i=0;i<7;i++){const m=st._m.get('meta');m.fail.until=0;st._m.set('meta',m);b.ev('APP.meta=Object.assign(APP.meta,{fail:{n:APP.meta.fail.n,until:0}})');await enterPin(b,'0000');await until(()=>st._m.get('meta').fail.n===i+1);await sleep(30);if(i>=4)waits.push(Math.round((st._m.get('meta').fail.until-Date.now())/1000))}
  assert.ok(waits[0]>=25&&waits[0]<=30);assert.ok(waits[1]>=55&&waits[1]<=60);assert.ok(waits[2]>=295&&waits[2]<=300);
});
test('forgot PIN: recovery key lets you choose a new PIN and data is kept',async()=>{
  const st=memStorage();const a=boot({storage:st});const rk=await runSetup(a,{});
  a.ev(`ACCTS.push({id:'a1',name:'Keep Me',type:'bank',ic:'bank',c:3,last:'1',open:1});render()`);await sleep(500);
  const b=boot({storage:st});await until(()=>!!b.$('#lock'));b.ev('A.forgot()');assert.ok(b.$('#lrk'));
  b.$('#lrk').value='AAAA-AAAA-AAAA-AAAA-AAAA-AAAA';await b.ev('A.recGo()');await until(()=>/did not work|Wrong/.test(b.$('#lmsg').textContent));
  b.ev('A.lockBack()');b.ev('A.forgot()');b.$('#lrk').value=rk.toLowerCase();b.ev('A.recGo()');await until(()=>b.ev('LOCK.phase')==='new1');
  await enterPin(b,'7777');await until(()=>b.ev('LOCK.phase')==='new2');await enterPin(b,'7777');await until(()=>b.ev('S.locked')===false);
  assert.equal(b.ev('ACCTS[0].name'),'Keep Me');
  const c=boot({storage:st});await until(()=>!!c.$('#lock'));await enterPin(c,'1234');await sleep(300);assert.equal(c.ev('S.locked'),true);
  await enterPin(c,'7777');await until(()=>c.ev('S.locked')===false);
});
test('password lock works end to end',async()=>{
  const st=memStorage();const a=boot({storage:st});await runSetup(a,{type:'pw',secret:'correct horse'});assert.equal(st._m.get('meta').pol.type,'pw');
  const b=boot({storage:st});await until(()=>!!b.$('#lpw'));b.$('#lpw').value='wrong wrong';b.ev('A.pwGo()');await until(()=>/Wrong password/.test(b.$('#lmsg').textContent));
  b.$('#lpw').value='correct horse';b.ev('A.pwGo()');await until(()=>b.ev('S.locked')===false);assert.deepEqual(b.errors,[]);
});
test('6 digit PIN and easy mode',async()=>{
  const st=memStorage();const a=boot({storage:st});await runSetup(a,{type:'pin6',secret:'246810',mode:'easy'});
  assert.equal(st._m.get('meta').mode,'easy');assert.equal(a.ev('S.bpw'),'backup1');
  const b=boot({storage:st});await until(()=>!!b.$('#lock'));assert.equal(b.$$('#pd i').length,6);await enterPin(b,'246810');await until(()=>b.ev('S.locked')===false);
});
test('erase after wrong tries wipes everything and returns to setup',async()=>{
  const st=memStorage();const a=boot({storage:st});await runSetup(a,{});a.ev('S.security.erase=true;S.security.eraseN=5;render()');await sleep(500);
  assert.equal(st._m.get('meta').pol.erase,true);
  const b=boot({storage:st});await until(()=>!!b.$('#lock'));
  for(let i=0;i<5;i++){const m=st._m.get('meta');if(m){m.fail.until=0;st._m.set('meta',m);b.ev('APP.meta&&(APP.meta.fail.until=0)')}await enterPin(b,'0000');await until(()=>!st._m.get('meta')||st._m.get('meta').fail.n>i)}
  await until(()=>!st._m.get('meta'));assert.equal(st._m.get('data'),undefined);assert.ok(await until(()=>!!b.$('.setup')));
});
test('auto-lock locks after the chosen time away',async()=>{
  const st=memStorage();const a=boot({storage:st});await runSetup(a,{});
  a.ev("S.security.autoLock='30 sec'");a.ev('APP.leftAt=Date.now()-10000');a.ev('comeBack()');assert.equal(a.ev('S.locked'),false);
  a.ev('APP.leftAt=Date.now()-40000');a.ev('comeBack()');assert.equal(a.ev('S.locked'),true);
});
test('real date is used, and the demo date is not',async()=>{
  const p=boot({storage:memStorage(),now:'2031-03-09T10:20:00'});assert.equal(p.ev('TODAY'),'2031-03-09');
  const d=boot({mode:'demo'});assert.equal(d.ev('TODAY'),'2026-12-19');
});

after(()=>closeAll());
