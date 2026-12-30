import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
async function ready(){const st=memStorage(),p=boot({storage:st});await runSetup(p,{});
  p.ev(`ACCTS.push({id:'b1',name:'My Bank',type:'bank',ic:'bank',c:1,last:'',open:1000000,limit:0,due:10,bill:1},{id:'c1',name:'My Card',type:'card',ic:'card',c:2,last:'',open:-50000,limit:5000000,due:28,bill:1});resetAdd();render()`);return{st,p}}
const set=(p,id,v)=>{p.$('#'+id).value=v};
test('card bill, recurring bill and settlement move a real account balance',async()=>{
  const {p}=await ready();
  p.ev("openSheet('bill',{k:upcoming(60).find(u=>u.card).key})");p.ev("A.payBill({k:upcoming(60).find(u=>u.card).key})");
  assert.equal(p.ev("bal('b1')"),950000);assert.equal(p.ev("bal('c1')"),0);
  p.ev("BILLS.push({id:'x',name:'Water',amt:10000,day:D(TODAY).getDate()>28?28:D(TODAY).getDate(),acct:'hdfc',cat:'home',sub:'Water & gas',ic:'repeat',auto:true,on:true,since:addDays(TODAY,-31)})");
  const n=p.ev('postRecurring()');assert.ok(n>=1);assert.equal(p.ev("bal('b1')"),950000-10000*n);assert.equal(p.ev('postRecurring()'),0);
  p.ev("PEOPLE.Asha={c:1};S.txns.unshift({id:'l',kind:'lend',person:'Asha',date:TODAY,time:'09:00',amt:30000,cur:'INR',acct:'b1',tags:[]})");
  const b=p.ev("bal('b1')");p.ev("openSheet('udhar',{n:'Asha'})");set(p,'sa','100');p.ev("A.udharSettle({n:'Asha'})");assert.equal(p.ev("bal('b1')"),b+10000);
  assert.deepEqual(p.errors,[]);
});
test('lend needs a person; repeat every month makes one bill and no double entry',async()=>{
  const {p}=await ready();
  p.ev("S.add.kind='lend';S.add.expr='10';A.save()");assert.equal(p.ev('S.txns.length'),0);
  p.ev("S.sheets=[];resetAdd('expense');Object.assign(S.add,{expr:'10',cat:'food',sub:'Groceries',recur:true});A.save()");
  assert.equal(p.ev('BILLS.length'),1);assert.equal(p.ev('postRecurring()'),0);assert.equal(p.ev('S.txns.length'),1);
});
test('edit entry, account, bill, goal and person; delete asks first',async()=>{
  const {p}=await ready();
  p.ev("S.txns.unshift({id:'e',kind:'expense',cat:'food',date:TODAY,time:'09:00',amt:100,cur:'INR',acct:'b1',tags:[],note:''});openSheet('txnEdit',{id:'e'})");
  set(p,'ea','25');p.ev("A.txnSave({id:'e'})");assert.equal(p.ev('S.txns[0].amt'),2500);
  p.ev("A.delTxn({id:'e'})");assert.equal(p.ev('S.txns.length'),1);p.ev('A.confirmYes()');assert.equal(p.ev('S.txns.length'),0);
  p.ev("S.sheets=[];openSheet('acctEdit',{id:'c1'})");set(p,'al','75000');p.ev("A.acctSave({id:'c1'})");assert.equal(p.ev("acct('c1').limit"),7500000);
  p.ev("S.goals.push({id:'g',name:'G',target:1000,saved:0,by:'No date',c:0,ic:'flag'});openSheet('goalEdit',{id:'g'})");set(p,'gn','New');p.ev("A.goalSave({id:'g'})");assert.equal(p.ev('S.goals[0].name'),'New');
  p.ev("openSheet('addBill',{})");set(p,'bn','Rent');set(p,'ba','500');p.ev('A.saveBill({})');assert.equal(p.ev('BILLS[0].acct'),'b1');
  p.ev("PEOPLE.Asha={c:1};openSheet('person',{n:'Asha'})");set(p,'pn',"D'Souza");p.ev("A.personSave({n:'Asha'})");assert.ok(p.ev(`!!PEOPLE["D'Souza"]`));
  assert.deepEqual(p.errors,[]);
});
test('security page, lock change, ask-again prompt, honest text, receipts persist',async()=>{
  const {st,p}=await ready();
  p.ev("goMore('security')");const h=p.$('#view').innerHTML;assert.ok(!/SQLCipher|data-k="setup"/.test(h));assert.ok(h.includes('data-s="changeLock"'));
  p.ev("openSheet('changeLock',{})");set(p,'c0','1234');set(p,'c1','5678');set(p,'c2','5678');await p.ev('A.lockSave()');assert.equal(await p.ev("verifySecret('5678')"),true);
  p.ev('S.sheets=[];S.security.reask=true;A.backupNow()');assert.equal(p.ev('topSheet().n'),'auth');
  p.ev("S.sheets=[];S.receipts.r1='data:image/jpeg;base64,AA'");await p.ev('persistNow()');assert.equal(p.ev('dataSnapshot().s.receipts.r1'),'data:image/jpeg;base64,AA');
  p.ev("goMore('widget')");assert.ok(!p.$('#view').textContent.includes('19 Dec')||p.ev("TODAY.endsWith('12-19')"));
  assert.deepEqual(p.errors,[]);
});
test('keypad maths works without eval, and the Add screen category picker sets the category',async()=>{
  const {p}=await ready();
  assert.equal(p.ev("evalExpr('100+50×2')"),200);assert.equal(p.ev("evalExpr('10−20')"),0);assert.equal(p.ev("evalExpr('12.5×2+')"),25);
  assert.ok(!/Function\(|\beval\(/.test(p.ev('evalExpr.toString()')));
  p.ev("A.sheet({s:'catpick'});A.catOpen({c:'food'})");p.$('[data-a=setCat]').click();assert.equal(p.ev('S.add.cat'),'food');
});
