// Clicks through the real app in real Chrome, with the real security policy.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..','www');
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
if(!chrome){console.log('SKIP: Google Chrome not found');process.exit(0)}
const puppeteer=(await import('puppeteer-core')).default;
const srv=http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u==='/')u='/index.html';const f=path.join(root,u);if(!fs.existsSync(f)){r.writeHead(404);r.end();return}
  r.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'text/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-gpu']});
const page=await browser.newPage(),problems=[];await page.setViewport({width:390,height:844});
page.on('pageerror',e=>problems.push(e.message));page.on('console',m=>{if(/Content Security Policy|Uncaught/i.test(m.text()))problems.push(m.text())});
const ev=(f,...a)=>page.evaluate(f,...a),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tap=async s=>{const ok=await ev(s=>{const e=[...document.querySelectorAll(s)].pop();if(e)e.click();return !!e},s);assert.ok(ok,'no button '+s);await sleep(60)};
const type=async(s,v)=>{await ev((s,v)=>{const e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},s,v)};
const keys=async str=>{for(const k of str)await tap(`[data-a=key][data-k="${k}"]`)};
try{
  await page.goto('http://127.0.0.1:'+srv.address().port+'/');await page.waitForFunction(()=>typeof S!=='undefined'&&!!S.setup);
  await ev(()=>{A.suNext({});A.suType({v:'pin4'});A.suNext({});for(let r=0;r<2;r++)for(const k of '1234')A.suk({k})});
  await page.waitForFunction(()=>S.setup.step>=3);await ev(()=>{if(S.setup.step===3)A.suNext({});A.suMode({v:'strong'});A.suNext({})});
  await page.waitForFunction(()=>S.setup.step===5);await ev(()=>{A.suAck();A.suNext({})});await page.waitForFunction(()=>S.setup&&S.setup.step===6);
  await ev(()=>A.suNext({skip:'1'}));await page.waitForFunction(()=>!S.setup);
  for(const [name,ty,open] of [['Yes bank','bank','1000'],['Cash','cash','0'],['Card','card','0']]){
    await ev(()=>A.sheet({s:'addAcct'}));if(ty!=='bank')await tap(`[data-a=ntype][data-t=${ty}]`);await type('#an',name);await type('#ao',open);
    if(ty==='card'){await type('#al','50000')}await tap('[data-a=saveAcct]')}
  assert.equal(await ev(()=>ACCTS.length),3);
  const add=async(kind,amount)=>{await tap('[data-a=tab][data-t=add]');await tap(`[data-a=akind][data-k=${kind}]`);await keys(amount);
    if(['expense','income','refund'].includes(kind)){await tap('[data-a=sheet][data-s=catpick]');await tap('[data-a=catOpen]');await tap('[data-a=setCat]')}
    if(['lend','borrow','receive','repay'].includes(kind)){await tap('[data-a=sheet][data-s=personpick]');await tap('[data-a=whoGroup][data-g=friend]');await type('#cq','Asha');await tap('[data-a=cAdd]');await tap('[data-a=cNewSave]')}
    const n=await ev(()=>S.txns.length);await tap('[data-a=save]');assert.equal(await ev(()=>S.txns.length),n+1,kind+' was not saved: '+JSON.stringify(await ev(()=>({add:S.add,sheets:S.sheets.map(x=>x.n),toast:(document.querySelector('.toast')||{}).textContent}))))};
  for(const k of ['expense','income','refund','transfer','lend','borrow','receive','repay'])await add(k,'100');
  await add('expense','100+50×2');assert.equal(await ev(()=>Math.max(...S.txns.map(t=>t.amt).filter(a=>a===20000))),20000,'calculator');
  // every page and every sheet that a button opens
  for(const t of ['home','txns','analytics','more']){await tap(`[data-a=tab][data-t=${t}]`)}
  for(const t of ['overview','cats','habits','trends','reports']){await ev(t=>{A.tab({t:'analytics'});A.antab({k:t})},t)}
  for(const p of ['accounts','budgets','goals','bills','udhar','cats','rules','notifs','security','backup','prefs','widget','about']){
    await ev(p=>{S.sheets=[];renderSheets();goMore(p)},p);await sleep(30);
    const list=await ev(()=>[...document.querySelectorAll('#view [data-a=sheet]')].map(e=>e.dataset.s));
    for(const s of new Set(list)){await ev(p=>{S.sheets=[];renderSheets();goMore(p)},p);await tap(`#view [data-a=sheet][data-s="${s}"]`);assert.ok(await ev(()=>S.sheets.length),p+': sheet '+s+' did not open')}
    const dead=await ev(()=>[...document.querySelectorAll('#view [data-a]')].filter(e=>!A[e.dataset.a]).map(e=>e.dataset.a));assert.deepEqual(dead,[],p+' has buttons with no action')}
  const reset=()=>ev(()=>{S.sheets=[];renderSheets()});
  // change the category of a saved entry
  await reset();await ev(()=>{A.tab({t:'txns'});A.sheet({s:'txn',id:S.txns.find(t=>t.kind==='expense').id})});
  await tap('.sheet [data-s=catpick]');await tap('[data-a=catOpen][data-c=shop]');await tap('[data-a=setCat]');
  assert.ok(await ev(()=>S.txns.some(t=>t.cat==='shop')),'category change on a saved entry');
  // bank message: stage, review, choose category, confirm
  await reset();await ev(()=>{ACCTS[0].last='5521';VittaroSms.ingest([{sender:'AD-HDFCBK-S',body:'Rs.486.00 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-NEWSHOP. Ref 635212908841.'}]);A.reviewNext()});
  if(await ev(()=>!!document.querySelector('.sheet [data-s=catpick]'))){await tap('.sheet [data-s=catpick]');await tap('[data-a=catOpen][data-c=food]');await tap('[data-a=setCat]')}
  const before=await ev(()=>S.txns.length);await tap('[data-a=rvConfirm]');assert.equal(await ev(()=>S.txns.length),before+1,'bank message was not confirmed');
  // custom category
  await reset();await ev(()=>{goMore('cats');A.sheet({s:'addCat'})});await type('.sheet input','Pets');await tap('[data-a=saveCat]');assert.ok(await ev(()=>CATS.some(c=>c.name==='Pets')),'new category');
  // backup, then CSV and PDF
  await ev(()=>{window.SAVED=[];FileIO.save=async(n,t)=>{SAVED.push(n);return true};S.security.reask=false;S.sheets=[];renderSheets();A.backupNow()});await page.waitForFunction(()=>SAVED.length===1);
  await ev(()=>{S.sheets=[];A.exportX({f:'CSV'});A.exportX({f:'PDF'})});await sleep(200);assert.equal(await ev(()=>SAVED.length),3,'exports');
}catch(e){problems.push(e.message)}
await browser.close();srv.close();
if(problems.length){console.error('PROBLEMS:\n'+[...new Set(problems)].join('\n'));process.exit(1)}
console.log('flow test passed');
