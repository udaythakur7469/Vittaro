import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,runSetup,memStorage,until,closeAll} from './helpers.mjs';
after(()=>closeAll());
async function app(storage=memStorage()){const p=boot({storage});await runSetup(p,{});p.ev("ACCTS.push({id:'a',name:'Bank',type:'bank',ic:'bank',c:1,last:'',open:0});S.maxSave=true;S.pref.startDay=1;TODAY='2027-03-20'");return p}
/* k months ago, on the first day of that budget month, so every date is inside its period */
const add=(p,kind,rupees,k=0,extra='')=>p.ev(`S.txns.push({id:'t'+Math.random(),kind:'${kind}',amt:${rupees}*100,cat:'other',sub:'Miscellaneous',acct:'a',date:periodAt(${k}).start,time:'10:00',merchant:'',tags:[],note:'',${extra}})`);
const m=p=>p.ev('(()=>{const x=savingsNow();return{known:x.known,has:x.has,inc:x.inc,spent:x.spent,saved:x.saved,expected:x.expected,bills:x.bills,further:x.further,rate:x.rate,last:x.last&&x.last.saved,best:x.best&&x.best.saved}})()');
const view=p=>p.ev("document.querySelector('#view').textContent");
const bad=/undefined|NaN|Infinity|\[object/;
test('no income: asks for it and invents nothing',async()=>{const p=await app();add(p,'expense',500);const x=m(p);assert.equal(x.has,false);assert.equal(x.expected,0);
  p.ev("A.tab({t:'home'});render()");assert.match(view(p),/Add this month.s income/);p.ev("A.tab({t:'more'});goMore('goals')");assert.match(view(p),/No income yet/);assert.ok(!bad.test(view(p)));assert.deepEqual(p.errors,[])});
test('saved and expected add up; refunds count, loans and transfers do not',async()=>{const p=await app();
  add(p,'income',50000);add(p,'expense',13000,0,'recurring:true');add(p,'refund',1000);add(p,'lend',7000,0,"person:'A'");add(p,'transfer',9000,0,"to:'a'");
  const x=m(p);assert.equal(x.inc,5000000);assert.equal(x.spent,1200000);assert.equal(x.saved,3800000);assert.equal(x.rate,76);
  assert.equal(x.expected,Math.round((x.inc-x.spent-x.bills-x.further)/100)*100);assert.ok(x.expected<=x.saved)});
test('bills still due lower the expected figure but not what is saved so far',async()=>{const p=await app();add(p,'income',50000);add(p,'expense',1000,0,'recurring:true');
  const before=m(p);p.ev("BILLS.push({id:'b1',name:'Rent',amt:800000,day:D(periodAt(0).end).getDate(),cat:'home',sub:'Rent',ic:'home',on:true,acct:'a'})");const x=m(p);
  assert.equal(x.bills,800000);assert.equal(x.saved,before.saved);assert.equal(x.expected,before.expected-800000)});
test('last month and best month come from months with income',async()=>{const p=await app();add(p,'income',50000);
  add(p,'income',40000,1);add(p,'expense',30000,1);add(p,'income',40000,3);add(p,'expense',5000,3);add(p,'expense',999,4);
  const x=m(p);assert.equal(x.last,1000000);assert.equal(x.best,3500000);p.ev("A.tab({t:'more'});goMore('goals')");assert.match(view(p),/Best month₹35,000/);assert.ok(!bad.test(view(p)))});
test('overspending is said plainly, and hidden amounts stay hidden',async()=>{const p=await app();add(p,'income',1000);add(p,'expense',5000,0,'recurring:true');
  p.ev("A.tab({t:'home'});render()");assert.match(view(p),/Over by ₹4,000/);assert.match(view(p),/spend more than you earn/);
  p.ev('S.hide=true;render()');const card=p.ev("document.querySelector('#view .msave').textContent");assert.ok(!/4,000|5,000/.test(card),card)});
test('a new expense reports the new expected savings',async()=>{const p=await app();add(p,'income',50000);const before=m(p).expected;
  p.ev("A.tab({t:'add'});S.add.cat='other';S.add.sub='Miscellaneous';S.add.date=TODAY;for(const k of '500')A.key({k});A.save()");
  assert.ok(m(p).expected<before);assert.match(p.$('#layer').textContent,/Expected savings now/);assert.deepEqual(p.errors,[])});
test('off by default, turns on from Home, survives a restart and turns off again',async()=>{const st=memStorage(),p=boot({storage:st});await runSetup(p,{});
  assert.equal(p.ev('S.maxSave'),false);p.ev("A.tab({t:'home'});render()");assert.match(view(p),/Turn on/);
  p.$('#view .msave [data-a="maxT"]').click();assert.equal(p.ev('S.maxSave'),true);await p.ev('persistNow()');
  const q=boot({storage:st});await until(()=>!!q.$('#lock'));for(const k of '1234')q.ev(`A.pk({k:'${k}'})`);
  await until(()=>!q.ev('S.locked'));assert.equal(q.ev('S.maxSave'),true);
  q.ev("A.tab({t:'more'});goMore('goals')");q.$('#view [data-a="maxT"]').click();assert.equal(q.ev('S.maxSave'),false);assert.deepEqual(q.errors,[])});
test('confirming a bank debit also reports the new expected savings',async()=>{const p=await app();add(p,'income',50000);
  assert.equal(p.ev("ingestSms({sender:'AD-HDFCBK-S',body:'Rs.486.00 debited from HDFC Bank A/c XX5521 on 19-12-26',ts:5})"),'staged');
  p.ev("startReview(S.staged[0].id);S.review.cat='other';S.review.sub='Miscellaneous';S.staged[0].date=TODAY;A.rvConfirm()");
  assert.equal(p.ev('S.staged.length'),0);assert.match(p.$('#layer').textContent,/Expected savings now/);assert.deepEqual(p.errors,[])});
test('one large payment on day 1 is not repeated for the rest of the month',async()=>{const p=await app();p.ev("TODAY='2027-03-01'");
  add(p,'income',50000);add(p,'expense',12000);let x=m(p);assert.equal(x.known,false);assert.equal(x.saved,3800000);
  p.ev("A.tab({t:'home'});render()");assert.match(view(p),/starts on day 7/);assert.ok(!/Over by/.test(view(p)));
  add(p,'income',50000,1);add(p,'expense',31000,1);x=m(p);assert.equal(x.known,true);assert.equal(x.further,0);assert.equal(x.expected,3800000)});
test('everyday spending is projected, steadied by earlier months',async()=>{const p=await app();add(p,'income',50000);add(p,'expense',2000);
  assert.equal(m(p).further,200000/20*11);   /* no history: 20 days in, 11 to go */
  for(let i=0;i<31;i++)add(p,'expense',100,1);const x=m(p),usual=100*100;   /* February: 31 entries over 28 days */
  assert.ok(Math.abs(x.further-(200000+310000/28*7)/27*11)<1,String(x.further)+' '+usual);assert.equal(x.expected,Math.round((x.inc-x.spent-x.further)/100)*100)});
