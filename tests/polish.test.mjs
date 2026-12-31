import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,runSetup,until,memStorage,closeAll} from './helpers.mjs';
after(()=>closeAll());
async function app(){const p=boot({storage:memStorage()});await runSetup(p,{});return p}
const text=p=>p.ev("document.querySelector('#view').textContent");
function addSpend(p){p.ev(`A.sheet({s:'addAcct'})`);p.$('#an').value='Bank';p.ev('A.saveAcct()');p.ev("A.tab({t:'add'});S.add.cat='other';S.add.sub='Miscellaneous';for(const k of '100')A.key({k});A.save()")}
test('one small spend shows no sample statistics',async()=>{const p=await app();addSpend(p);const t=text(p);
  assert.ok(!/400 days|0 subscriptions|vs last month|undefined|NaN/.test(t),t);
  p.ev("A.tab({t:'analytics'})");assert.ok(!/400/.test(text(p)));
  p.ev("A.antab({k:'habits'})");assert.match(text(p),/Still learning/);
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
const bad=/undefined|NaN|Infinity|\[object/;
test('a brand new user sees every card and section',async()=>{const p=await app();p.ev("A.tab({t:'home'})");const h=text(p);
  for(const w of ['Safe to spend today','Savings rate','No-spend streak','Coming up','Budget watch','Noticed for you','Goals','Recent','Start with an account'])assert.ok(h.includes(w),w);
  assert.ok(!bad.test(p.$('#view').innerHTML));
  const want={overview:['Spending calendar','report card','Spending forecast','Daily spending','Needs vs wants','streak'],cats:['No spending yet'],habits:['Which days','When you spend','Leak finder','Subscription finder','Habits spotted'],trends:['Income and spending'],reports:['Weekly summary']};
  for(const [k,w] of Object.entries(want)){p.ev(`A.tab({t:'analytics'});A.antab({k:'${k}'})`);for(const x of w)assert.ok(text(p).includes(x),k+' '+x);assert.ok(!bad.test(p.$('#view').innerHTML),k)}
  p.ev("A.tab({t:'analytics'});A.antab({k:'overview'})");assert.equal(p.$$('#view .heat button.ns').length,0);
  p.ev("A.tab({t:'txns'})");assert.match(text(p),/No entries yet/);assert.ok(p.$('#q'));assert.deepEqual(p.errors,[])});
test('filters drawer narrows Activity and clears again',async()=>{const p=await app();addSpend(p);p.ev("A.tab({t:'txns'});A.toggleF()");
  p.ev("A.fdraft({k:'cat',v:'food'});A.fapply()");assert.match(text(p),/0 of 1/);p.ev('A.toggleF();A.fclear()');assert.match(text(p),/1 of 1/);assert.deepEqual(p.errors,[])});
test('new category and sub-category can be made while adding an entry',async()=>{const p=await app();addSpend(p);p.ev("A.tab({t:'add'});openSheet('catpick',{from:'add'});A.catNew({from:'add'})");
  p.$('#nn').value='Pets';p.ev('A.catSave()');assert.equal(p.ev('catOf(S.add.cat).name'),'Pets');assert.equal(p.ev('S.sheets.length'),0);
  p.ev("openSheet('catpick',{from:'add'});A.catOpen({c:'food'})");assert.equal(p.ev('vittaroBack()'),true);assert.equal(p.ev('S.sheets.length'),1);
  p.ev("A.catOpen({c:'food'});A.subNew({from:'add',c:'food'})");p.$('#nn').value='Tiffin';p.ev('A.subSave()');assert.equal(p.ev('S.add.sub'),'Tiffin');assert.deepEqual(p.errors,[])});
test('a week runs from Monday to Sunday',async()=>{const p=await app();
  assert.deepEqual(['2026-12-28','2026-12-31','2027-01-03'].map(d=>p.ev(`weekStart('${d}')`)),['2026-12-28','2026-12-28','2026-12-28']);
  addSpend(p);p.ev("openSheet('report',{w:'weekly'})");const t=p.$('#sheets').textContent;
  assert.ok(t.includes(p.ev("fdate(weekStart(TODAY))"))&&t.includes(p.ev("fdate(addDays(weekStart(TODAY),6))")),t);
  p.ev("S.sheets=[];renderSheets();A.tab({t:'analytics'})");assert.deepEqual(p.$$('#view .dgrid .wd').map(x=>x.textContent).slice(0,7),['M','T','W','T','F','S','S']);assert.deepEqual(p.errors,[])});
test('a manual backup goes to the chosen folder and keeps two',async()=>{const p=await app();const log={files:[]};
  p.w.__log=log;p.ev("Native.p={pickFolder:async()=>({picked:true}),writeToFolder:async o=>{__log.files.push(o.name)},pruneFolder:async o=>{__log.prune=o}}");
  for(let i=1;i<=3;i++){p.ev('A.backupNow()');await until(()=>log.files.length===i&&!p.ev("S.sheets.length"))}
  assert.equal(log.files.length,3);assert.equal(log.prune.keep,2);assert.equal(log.prune.prefix,'Vittaro-');assert.equal(p.ev('S.backups.length'),2)});
test('no-spend days are outlined again, and the counts agree',async()=>{const p=await app();addSpend(p);p.ev("A.tab({t:'analytics'});A.antab({k:'overview'})");
  const past=p.ev('snapshot().elapsed-1');assert.equal(p.$$('#view .heat button.ns').length,past);assert.equal(p.ev('snapshot().nsDays'),past);assert.equal(p.ev('streak()'),past);assert.equal(p.ev('COLORS[7]'),p.ev('COLORS[0]'));assert.deepEqual(p.errors,[])});
