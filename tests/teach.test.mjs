import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
async function ready(st){st=st||memStorage();const p=boot({storage:st});await runSetup(p,{});
  p.ev("ACCTS.push({id:'h1',name:'HDFC Savings',type:'bank',ic:'bank',c:1,last:'5521',open:0,limit:0,due:10,bill:1});render()");return {st,p}}
const ing=(p,l)=>JSON.parse(JSON.stringify(p.ev('VittaroSms.ingest('+JSON.stringify(l)+')')));
const M1={sender:'AX-ZIPBNK-S',body:'ZipBank: Rs 250.00 spent on card ending 4455 at ZEPTO NOW on 12-Dec-26. Ref 123456789012'};
const M2={sender:'AX-ZIPBNK-S',body:'ZipBank: Rs 1,499.00 spent on card ending 4455 at Third Wave Coffee on 13-Dec-26. Ref 999888777666'};
const idx=(p,w)=>p.ev("S.staged[0].raw.split(' ').findIndex(x=>x.replace(/[^A-Za-z0-9.]/g,'').startsWith("+JSON.stringify(w)+"))");
test('a message from a bank Vittaro has never heard of is staged as unknown, then taught once and later messages are read',async()=>{
  const {p}=await ready();assert.deepEqual(ing(p,[M1]),['staged']);assert.equal(p.ev('S.staged[0].unknown'),true);assert.match(p.ev('BANKS.ZIPBNK.n'),/Zipbnk/i);
  p.ev("A.teachStart({id:S.staged[0].id})");
  p.ev(`A.tk({i:${idx(p,'250')}})`);p.ev(`A.tk({i:${idx(p,'ZEPTO')}})`);p.ev(`A.tk({i:${idx(p,'spent')}})`);assert.equal(p.ev('S.teach.step'),3);
  p.ev("document.querySelector('#tbn').value='Zip Bank'");p.ev('A.teachSave()');
  assert.equal(p.ev('S.staged[0].unknown'),false);assert.equal(p.ev('S.staged[0].amt'),25000);assert.equal(p.ev('S.staged[0].dir'),'debit');assert.equal(p.ev('S.staged[0].merchant'),'ZEPTO NOW');assert.equal(p.ev('S.staged[0].ref'),'123456789012');assert.equal(p.ev('S.fmtRules.length'),1);
  assert.deepEqual(ing(p,[M2]),['staged']);assert.equal(p.ev('S.staged[1].unknown'),false);assert.equal(p.ev('S.staged[1].amt'),149900);assert.equal(p.ev('S.staged[1].merchant'),'Third Wave Coffee');assert.equal(p.ev('S.staged[1].date'),'2026-12-13');assert.equal(p.ev('BANKS.ZIPBNK.n'),'Zip Bank');
  assert.equal(p.ev('S.fmtRules[0].n'),2);
  assert.deepEqual(ing(p,[{sender:'AX-ZIPBNK-S',body:'Your OTP is 123456. Do not share it.'}]),['ignored']);
});
test('taught formats and staged messages survive a restart and a backup restore; a format can be removed',async()=>{
  const st=memStorage(),a=await ready(st);ing(a.p,[M1]);
  a.p.ev("A.teachStart({id:S.staged[0].id})");a.p.ev(`A.tk({i:${idx(a.p,'250')}})`);a.p.ev(`A.tk({i:${idx(a.p,'ZEPTO')}})`);a.p.ev(`A.tk({i:${idx(a.p,'spent')}})`);a.p.ev('A.teachSave()');
  ing(a.p,[{sender:'AX-NEWBNK-S',body:'Rs 99.00 debited from A/c 1111 to SOMEONE on 12-Dec-26. Ref 111222333444'}]);
  await sleep(600);a.p.ev('S.sheets=[];renderSheets()');
  const b=boot({storage:st});await until(()=>b.ev('S.locked')===true&&!!b.$('#lock'));for(const d of '1234'){b.ev(`A.pk({k:'${d}'})`);await sleep(5)}await until(()=>b.ev('S.locked')===false,8000);
  assert.equal(b.ev('S.fmtRules.length'),1);assert.equal(b.ev('S.staged.length'),2);assert.equal(b.ev('BANKS.NEWBNK.n'),'Newbnk (new bank)');b.ev('startReview(S.staged[1].id)');assert.deepEqual(b.errors,[]);
  const snap=a.p.ev('JSON.stringify(dataSnapshot().s.fmtRules)');assert.equal(JSON.parse(snap).length,1);
  assert.ok(JSON.parse(a.p.ev('JSON.stringify(dataSnapshot().s.bankInfo)')).NEWBNK);
  a.p.ev('goMore("rules")');assert.match(a.p.ev("document.querySelector('#view').textContent"),/Formats you taught/);
  a.p.ev("A.fmtDel({id:S.fmtRules[0].id})");assert.equal(a.p.ev('S.fmtRules.length'),0);
});
test('promos from unknown senders and plain texts are not staged',async()=>{
  const {p}=await ready();
  assert.deepEqual(ing(p,[{sender:'AX-SHOPPY-S',body:'Big sale! Get 50% off. Apply now. Offer ends soon.'},{sender:'+919876543210',body:'Rs 500 debited from your account'}]),['ignored','ignored']);
});
