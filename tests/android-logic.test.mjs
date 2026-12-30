// Checks that the Android-side Java reader and alert logic give the same answers as the app's own JavaScript, on a plain Java runtime.
import test,{after} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import vm from 'node:vm';
import {boot,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
const have=spawnSync('javac',['-version'],{encoding:'utf8'}).status===0;
const root=new URL('..',import.meta.url).pathname;
function corpus(){const src=['sms.test.mjs','sms-app.test.mjs','teach.test.mjs','empty.test.mjs'].map(f=>fs.readFileSync(path.join(root,'tests',f),'utf8')).join('\n');
  const out=[];const re=/\['([A-Z]{2}-[A-Z0-9]+-[A-Z])','((?:[^'\\]|\\.)*)'/g;let m;while((m=re.exec(src)))out.push({sender:m[1],body:m[2].replace(/\\'/g,"'")});
  const re2=/sender:'([^']+)',body:'((?:[^'\\]|\\.)*)'/g;while((m=re2.exec(src)))out.push({sender:m[1],body:m[2].replace(/\\'/g,"'")});
  out.push({sender:'AX-ZIPBNK-S',body:'ZipBank: Rs 250.00 spent on card ending 4455 at ZEPTO NOW on 12-Dec-26. Ref 123456789012'},{sender:'AX-ZIPBNK-S',body:'ZipBank: Rs 1,499.00 spent on card ending 4455 at Third Wave Coffee on 13-Dec-26. Ref 999888777666'},{sender:'AX-ZIPBNK-S',body:'Your OTP is 123456'},
   {sender:'AD-HDFCBK-S',body:'Rs.1,25,000.50 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-RENT PAYMENT. Ref 635212908841.'},{sender:'AD-HDFCBK-S',body:''},{sender:'',body:'Rs.5 debited'},{sender:'AD-HDFCBK-S',body:'Rs.2,000.00 credited to A/c XX5521 on 19-12-26 by Salary Co. Avl Bal Rs.55,000.00'});return out}
test('the Android reader (Java) matches the app reader (JavaScript) on every sample message, including taught formats',{skip:!have&&'no Java compiler here'},async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});
  const rules=[{sender:'ZIPBNK',bank:'Zip Bank',amtPre:['spent'],merPre:['at'],dirWord:'spent',dir:'debit'}];p.ev('S.fmtRules='+JSON.stringify(rules));
  const msgs=corpus();assert.ok(msgs.length>25,'corpus too small: '+msgs.length);
  const exp=msgs.map(m=>{const r=JSON.parse(p.ev('JSON.stringify(parseAny('+JSON.stringify(m)+',"2026-12-19"))'));if(r.status==='unknown'&&r.bankName)r.status='ignored'; // unknown senders are only staged for teaching inside the app; Android leaves them to the app
    return 'P|'+r.status+'|'+(r.dir||'')+'|'+(r.status==='parsed'?r.amt:0)+'|'+(r.status==='parsed'?r.merchant:'')});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vj-')),j=path.join(root,'android/app/src/main/java/io/github/udaythakur7469/vittaro');
  const c=spawnSync('javac',['-encoding','UTF-8','-d',dir,j+'/SmsParser.java',j+'/AlertLogic.java',path.join(root,'tests/java/io/github/udaythakur7469/vittaro/Harness.java')],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
  fs.writeFileSync(path.join(dir,'in.json'),JSON.stringify({rules,msgs}));
  const r=spawnSync('java',['-cp',dir,'io.github.udaythakur7469.vittaro.Harness',path.join(dir,'in.json')],{encoding:'utf8',env:{...process.env,JAVA_TOOL_OPTIONS:''}});assert.equal(r.status,0,r.stderr);
  const got=r.stdout.split('\n').filter(Boolean);assert.equal(got.length,exp.length);
  const bad=[];got.forEach((g,k)=>{if(g!==exp[k])bad.push(JSON.stringify(msgs[k])+'\n  java: '+g+'\n  js:   '+exp[k])});assert.equal(bad.length,0,bad.join('\n'));
});
test('closed-app alert rules (Java) work from the sheet the app builds',{skip:!have&&'no Java compiler here'},async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});
  p.ev("ACCTS.push({id:'a1',name:'Bank',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1});S.budgets.total=1000000;S.budgets.cats={food:100000};S.budgets.alert80=true;S.budgets.alert100=true;S.rules=[{m:'SWIGGY',cat:'food',sub:'Food delivery',n:3}]");
  p.ev("for(let i=0;i<4;i++)S.txns.unshift({id:'p'+i,kind:'expense',date:addDays(TODAY,-45-i),time:'10:00',cat:'food',sub:'x',merchant:'M',amt:10000,cur:'INR',acct:'a1',tags:[],src:'manual',note:''});S.txns.unshift({id:'cur',kind:'expense',date:TODAY,time:'09:00',cat:'food',sub:'x',merchant:'M',amt:70000,cur:'INR',acct:'a1',tags:[],src:'manual',note:''})");
  const sheet=JSON.parse(p.ev('JSON.stringify(buildAlertSheet())'));
  assert.ok(sheet.startMs<sheet.endMs);assert.equal(sheet.rules.SWIGGY,'food');assert.ok(!JSON.stringify(sheet).includes('Bank'));assert.equal(sheet.cats.food.b,100000);
  const now=p.ev("new Date(TODAY+'T12:00:00').getTime()");
  const mk=lock=>{const s=JSON.parse(JSON.stringify(sheet));s.set.lockAmt=lock;return s};
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vj-')),j=path.join(root,'android/app/src/main/java/io/github/udaythakur7469/vittaro');
  assert.equal(spawnSync('javac',['-encoding','UTF-8','-d',dir,j+'/SmsParser.java',j+'/AlertLogic.java',path.join(root,'tests/java/io/github/udaythakur7469/vittaro/Harness.java')],{encoding:'utf8'}).status,0);
  const run=(s,cases)=>{fs.writeFileSync(path.join(dir,'in.json'),JSON.stringify({rules:[],msgs:[],sheet:s,cases}));const r=spawnSync('java',['-cp',dir,'io.github.udaythakur7469.vittaro.Harness',path.join(dir,'in.json')],{encoding:'utf8',env:{...process.env,JAVA_TOOL_OPTIONS:''}});assert.equal(r.status,0,r.stderr);return r.stdout.split('\n').filter(Boolean)};
  // spent 70,000 of 100,000 food budget: a 15,000 spend crosses 80%; then a 20,000 spend crosses 100%; then nothing new
  let o=run(mk(false),[{amt:15000,merchant:'Swiggy',now},{amt:20000,merchant:'SWIGGY',now},{amt:5000,merchant:'SWIGGY',now},{amt:1000,merchant:'Unknown shop',now}]);
  assert.equal(o[0],'A|budget:Budget alert:Open Vittaro to see which budget.');assert.equal(o[1],'A|budget:Budget alert:Open Vittaro to see which budget.');assert.equal(o[2],'A');assert.equal(o[3],'A');
  o=run(mk(true),[{amt:15000,merchant:'Swiggy',now},{amt:20000,merchant:'SWIGGY',now}]);assert.match(o[0],/Food & drinks budget at 85%|budget at 85%/);assert.match(o[1],/budget is used up:Over by Rs 50/);
  // unusual: food usual is about 14,000 paise; 5,00,000 is more than 3 times that and more than Rs 1,000
  o=run(mk(false),[{amt:500000,merchant:'SWIGGY',now}]);assert.ok(/unusual:Unusual spending:Open Vittaro to take a look\./.test(o[0]));
  // outside the saved month: nothing
  o=run(mk(false),[{amt:500000,merchant:'SWIGGY',now:sheet.endMs+1000}]);assert.equal(o[0],'A');
  // switches off
  const off=mk(false);off.set.budget=false;off.set.unusual=false;o=run(off,[{amt:500000,merchant:'SWIGGY',now}]);assert.equal(o[0],'A');
  // overall budget: 10,00,000 budget, 85,000 spent so far (700 + staged 0 + 150 others): push it over 80%
  const big=mk(false);big.spent=790000;o=run(big,[{amt:20000,merchant:'Nobody',now}]);assert.match(o[0],/budget:Budget alert/);
});
