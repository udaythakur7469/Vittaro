import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
async function ready(){const st=memStorage(),p=boot({storage:st});await runSetup(p,{});
  p.ev("ACCTS.push({id:'h1',name:'HDFC Savings',type:'bank',ic:'bank',c:1,last:'5521',open:0,limit:0,due:10,bill:1},{id:'s1',name:'SBI Salary',type:'bank',ic:'bank',c:2,last:'1234',open:0,limit:0,due:10,bill:1});render()");return {st,p}}
const ing=(p,l)=>JSON.parse(JSON.stringify(p.ev('VittaroSms.ingest('+JSON.stringify(l)+')')));
test('a bank debit message is staged with the right account, amount and merchant',async()=>{
  const {p}=await ready();const r=ing(p,[{sender:'AD-HDFCBK-S',body:'Rs.486.00 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-SWIGGY. Ref 635212908841.'}]);
  assert.deepEqual(r,['staged']);assert.equal(p.ev('S.staged.length'),1);assert.equal(p.ev('S.staged[0].amt'),48600);assert.equal(p.ev('S.staged[0].merchant'),'SWIGGY');assert.equal(p.ev('BANKS.HDFC.acct'),'h1');
  p.ev("startReview(S.staged[0].id)");assert.equal(p.ev('S.review.acct'),'h1');assert.equal(p.ev('S.review.kind'),'expense');
  p.ev("S.review.cat='food';S.review.sub='Food delivery'");p.ev('A.rvConfirm()');
  assert.equal(p.ev('S.staged.length'),0);assert.equal(p.ev('S.txns.length'),1);assert.equal(p.ev('S.txns[0].src'),'sms');assert.equal(p.ev('S.txns[0].ref'),'635212908841');
  assert.equal(p.ev("S.rules.some(r=>r.m==='SWIGGY')"),true);assert.deepEqual(p.errors,[]);
});
test('after confirming once, the same merchant is pre-filled next time',async()=>{
  const {p}=await ready();ing(p,[{sender:'AD-HDFCBK-S',body:'Rs.100.00 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-SWIGGY. Ref 111111111111.'}]);
  p.ev("startReview(S.staged[0].id);S.review.cat='food';S.review.sub='Food delivery';A.rvConfirm()");
  ing(p,[{sender:'AD-HDFCBK-S',body:'Rs.250.00 debited from HDFC Bank A/c XX5521 on 20-12-26 for UPI-SWIGGY. Ref 222222222222.'}]);
  assert.equal(p.ev('S.staged[0].guess.cat'),'food');assert.match(p.ev('S.staged[0].guess.why'),/You filed SWIGGY under Food delivery 1 time/);
});
test('OTP, promos, failed and unknown senders are ignored; unreadable bank text is staged as unknown',async()=>{
  const {p}=await ready();const r=ing(p,[{sender:'AD-HDFCBK-S',body:'123456 is your OTP. Do not share.'},{sender:'AD-ZOMATO-S',body:'Rs.200 debited'},{sender:'AD-HDFCBK-S',body:'Txn of Rs.500 declined'},{sender:'AD-AUBANK-S',body:'Your UPI txn with ZEPTO was successful. Txn id 998877.'}]);
  assert.deepEqual(r,['ignored','staged','ignored','staged']);assert.equal(p.ev('S.staged.length'),2);assert.equal(p.ev('S.staged.every(x=>x.unknown)'),true);
});
test('the same message twice is staged once',async()=>{
  const {p}=await ready();const m={sender:'AD-HDFCBK-S',body:'Rs.486.00 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-SWIGGY. Ref 635212908841.'};
  assert.deepEqual(ing(p,[m,m]),['staged','duplicate']);
});
test('a debit and a matching credit within 10 minutes are suggested as a transfer, and merge into one entry',async()=>{
  const {p}=await ready();
  ing(p,[{sender:'AD-HDFCBK-S',body:'Rs.25,000.00 transferred from HDFC Bank A/c *5521 to SBI A/c XX1234 via IMPS on 19-12-26 10:00. Ref 635299001234.'},{sender:'VK-SBIUPI-S',body:'Your A/c X1234 credited by Rs 25000.00 on 19Dec26 10:02 by IMPS from HDFC BANK. Ref 635299001234. -SBI'}]);
  assert.equal(p.ev('S.staged.length'),2);assert.equal(p.ev('S.staged[0].pair'),p.ev('S.staged[1].id'));assert.equal(p.ev("S.staged[0].guess.kind"),'transfer');
  p.ev("startReview(S.staged[0].id);A.rvMerge();A.rvConfirm()");assert.equal(p.ev('S.staged.length'),0);assert.equal(p.ev('S.txns.length'),1);assert.equal(p.ev('S.txns[0].kind'),'transfer');
  assert.equal(p.ev('S.txns[0].acct'),'h1');assert.equal(p.ev('S.txns[0].to'),'s1');
});
test('a message matching a hand-added entry is flagged as a possible duplicate',async()=>{
  const {p}=await ready();p.ev("S.txns.unshift({id:'m1',kind:'expense',date:TODAY,time:NOWTIME,cat:'food',sub:'Coffee',merchant:'Third Wave',amt:42000,cur:'INR',acct:'h1',tags:[],src:'manual',note:''})");
  const d=p.ev('TODAY').split('-').reverse().join('-');ing(p,[{sender:'AD-HDFCBK-S',body:'Sent Rs.420.00 from HDFC Bank A/c *5521 to THIRD WAVE on '+d+'. UPI Ref 635277889123.'}]);
  assert.equal(p.ev('S.staged[0].dup'),'m1');
});
test('credits: refund, money lent to a person, and unsure',async()=>{
  const {p}=await ready();p.ev("S.txns.unshift({id:'l1',kind:'lend',person:'Rohan Sharma',date:TODAY,time:'09:00',amt:300000,cur:'INR',acct:'h1',tags:[],src:'manual',note:''})");
  ing(p,[{sender:'AD-ICICIB-S',body:'INR 899.00 credited to your ICICI Bank Credit Card XX9082 on 19-Dec-26 towards refund from AMAZON PAY INDIA.'},{sender:'VK-SBIUPI-S',body:'Dear UPI user A/C X1234 credited by Rs 3000.00 on date 19Dec26 trf from ROHAN SHARMA Refno 635298114273. -SBI'},{sender:'VK-SBIUPI-S',body:'Dear UPI user A/C X1234 credited by Rs 1850.00 on date 19Dec26 trf from ANKIT VERMA Refno 635301774092. -SBI'}]);
  assert.deepEqual(JSON.parse(p.ev('JSON.stringify(S.staged.map(x=>x.guess.kind))')),['refund','receive',null]);assert.equal(p.ev('S.staged[1].guess.person'),'Rohan Sharma');
});
test('messages that arrive while the app is locked are not accepted (the Android layer keeps them)',async()=>{
  const {p}=await ready();p.ev('S.locked=true');assert.deepEqual(ing(p,[{sender:'AD-HDFCBK-S',body:'Rs.1.00 debited from A/c XX5521 on 19-12-26. Ref 123456789012'}]),['locked']);assert.equal(p.ev('S.staged.length'),0);
});
test('staged items survive a restart',async()=>{
  const {st,p}=await ready();ing(p,[{sender:'AD-HDFCBK-S',body:'Rs.486.00 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-SWIGGY. Ref 635212908841.'}]);await sleep(500);
  const b=boot({storage:st});await until(()=>!!b.$('#lock'));for(const k of '1234')b.ev(`A.pk({k:'${k}'})`);await until(()=>b.ev('S.locked')===false);assert.equal(b.ev('S.staged.length'),1);assert.equal(b.ev('S.staged[0].merchant'),'SWIGGY');
});
