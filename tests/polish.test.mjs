import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,runSetup,memStorage,closeAll} from './helpers.mjs';
after(()=>closeAll());
async function app(){const p=boot({storage:memStorage()});await runSetup(p,{});return p}
const text=p=>p.ev("document.querySelector('#view').textContent");
function addSpend(p){p.ev(`A.sheet({s:'addAcct'})`);p.$('#an').value='Bank';p.ev('A.saveAcct()');p.ev("A.tab({t:'add'});S.add.cat='other';S.add.sub='Miscellaneous';for(const k of '100')A.key({k});A.save()")}
test('one small spend shows no sample statistics or empty sections',async()=>{const p=await app();addSpend(p);const t=text(p);
  assert.ok(!/400 days|Noticed for you|Coming up|Budget watch|Goals|subscription|vs last month|undefined|NaN/.test(t),t);
  p.ev("A.tab({t:'analytics'})");assert.ok(!/Spending forecast|Daily budget|400/.test(text(p)));
  p.ev("A.antab({k:'habits'})");assert.ok(!/Subscription finder|Habits spotted/.test(text(p)));
  p.ev("A.tab({t:'more'})");assert.match(text(p),/Not set/);assert.deepEqual(p.errors,[])});
test('greeting follows the time of day',async()=>{const p=await app();
  assert.deepEqual([4,5,12,17,21].map(h=>p.ev(`greeting(${h})`)),['Good night','Good morning','Good afternoon','Good evening','Good night'])});
test('Back closes a drawer, then returns page by page, then leaves',async()=>{const p=await app();addSpend(p);
  p.ev("A.tab({t:'txns'});A.tab({t:'more'});goMore('budgets');openSheet('notifs')");
  const back=()=>p.ev('vittaroBack()'),at=()=>p.ev('navSnap().k');
  assert.equal(back(),true);assert.equal(p.ev('S.sheets.length'),0);assert.equal(at(),'more/budgets');
  back();assert.equal(at(),'more/');back();assert.equal(at(),'txns/');back();assert.equal(at(),'home/');assert.equal(back(),false)});
test('unlocking always opens Home',async()=>{const p=await app();p.ev("A.tab({t:'txns'});lockApp();unlock()");
  assert.equal(p.ev('navSnap().k'),'home/');assert.equal(p.ev('vittaroBack()'),false)});
