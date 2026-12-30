import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
test('every tab, page and sheet opens with no data and no errors',async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});const bad=[];
  const step=(n,c)=>{try{p.ev(c)}catch(e){bad.push(n+': '+String(e.stack).split('\n').slice(0,2).join(' | '))}};
  for(const t of ['home','txns','analytics','more','add'])step('tab '+t,`A.tab({t:'${t}'})`);
  for(const t of ['overview','cats','habits','trends','reports'])step('an '+t,`S.tab='analytics';A.antab({k:'${t}'})`);
  for(const g of ['home','txns','analytics','more'])for(const pg of ['accounts','budgets','goals','bills','udhar','cats','rules','notifs','security','backup','prefs','widget','about'])step(g+' page '+pg,`S.tab='${g}';goMore('${pg}');S.tab='${g}'`);
  for(const [n,a] of [['notifs',{}],['catpick',{from:'add'}],['acctpick',{}],['personpick',{}],['datepick',{}],['addmore',{}],['cat',{c:'food'}],['day',{d:'2026-12-10'}],['report',{w:'weekly'}],['report',{w:'monthly'}],['addBill',{}],['addAcct',{}],['protect',{}],['pinv',{}],['recovery',{}],['backing',{}],['export',{}],['addBank',{}],['addCat',{}],['shortcut',{}],['budgetEdit',{c:'food'}]])
    step('sheet '+n,`S.sheets=[];openSheet(${JSON.stringify(n)},${JSON.stringify(a)});closeSheet()`);
  const html=p.ev('document.body.innerHTML');
  assert.ok(!/undefined|NaN|Infinity|\[object/.test(p.ev("(A.tab({t:'home'}),document.querySelector('#view').innerHTML)")),'home shows undefined/NaN');
  assert.deepEqual(bad,[]);assert.deepEqual(p.errors,[]);
});
test('screens show no undefined or NaN text with no data',async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});const hits=[];
  for(const t of ['home','txns','analytics','more'])for(const sub of (t==='analytics'?['overview','cats','habits','trends','reports']:[''])){
    p.ev(`A.tab({t:'${t}'});`+(sub?`A.antab({k:'${sub}'})`:''));const tx=p.ev("document.querySelector('#view').textContent");if(/undefined|NaN|Infinity|\[object/.test(tx))hits.push(t+sub)}
  for(const pg of ['accounts','budgets','goals','bills','udhar','cats','rules','notifs','security','backup','prefs','widget','about']){p.ev(`goMore('${pg}')`);const tx=p.ev("document.querySelector('#view').textContent");if(/undefined|NaN|Infinity|\[object/.test(tx))hits.push('page '+pg)}
  assert.deepEqual(hits,[]);
});
test('demo-only tools are hidden in the app',async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});
  p.ev("goHub&&goHub()");const t=p.ev("document.querySelector('#view').textContent");
  assert.ok(!/Demo tools|Replay setup/i.test(t));assert.ok(p.ev("document.body.classList.contains('app')"));p.ev("goMore('about')");assert.ok(p.ev("document.querySelector('#view').textContent").includes('Version '+p.ev('APP_VERSION')));
});
test('first-use flow: add account, goal and an entry, then see them',async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});
  p.ev("A.tab({t:'home'})");assert.match(p.ev("document.querySelector('#view').textContent"),/Start with an account/);
  p.ev("openSheet('addAcct',{})");p.w.document.querySelector('#an').value='Main Bank';p.w.document.querySelector('#ao').value='5000';p.ev('A.saveAcct()');
  assert.equal(p.ev('ACCTS.length'),1);assert.equal(p.ev('S.add.acct'),p.ev('ACCTS[0].id'));
  p.ev("A.tab({t:'add'})");assert.ok(!/Add an account first/.test(p.ev("document.querySelector('#view').textContent")));
  p.ev("openSheet('goalNew',{})");p.w.document.querySelector('#gn').value='Trip';p.w.document.querySelector('#gt').value='20000';p.ev('A.saveGoal()');
  p.ev("goMore('goals')");assert.match(p.ev("document.querySelector('#view').textContent"),/Trip/);
  p.ev("goMore('accounts')");const t=p.ev("document.querySelector('#view').textContent");assert.match(t,/Main Bank/);assert.ok(!/••0000|undefined|NaN/.test(t));
  assert.deepEqual(p.errors,[]);
});
