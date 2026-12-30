// Runs the built app in a real Chrome with the real security policy and the real (production-strength) Argon2id settings.
// Usage: npm run test:browser   (needs Google Chrome; set CHROME_PATH if it is not on the usual path)
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..','www');
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>fs.existsSync(p));
if(!chrome){console.log('SKIP: Google Chrome not found');process.exit(0)}
let puppeteer;try{puppeteer=(await import('puppeteer-core')).default}catch(e){console.log('SKIP: puppeteer-core not installed');process.exit(0)}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(root,u);
  if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-gpu']});
const problems=[];let page;
async function open(url){page=await browser.newPage();await page.setViewport({width:390,height:844});
  page.on('console',m=>{const t=m.text();if((m.type()==='error'&&!/Failed to load resource/.test(t))||/Content Security Policy|violat/i.test(t))problems.push('console: '+t)});
  page.on('response',r=>{if(r.status()>=400&&!/favicon/i.test(r.url()))problems.push('http '+r.status()+': '+r.url())});
  page.on('pageerror',e=>problems.push('pageerror: '+e.message));page.on('requestfailed',r=>problems.push('requestfailed: '+r.url()));
  await page.goto(url,{waitUntil:'load'});return page}
const ev=(f,...a)=>page.evaluate(f,...a);
const wait=(fn,ms=20000)=>page.waitForFunction(fn,{timeout:ms,polling:50});
try{
  // 1. the approved demo still draws
  await open(base+'?mode=demo');await wait(()=>document.querySelector('.tab')||document.querySelector('#lock'));
  assert.ok(await ev(()=>document.body.textContent.length>200),'demo drew nothing');await page.close();
  // the security policy really is enforced: an inline script added to the page must be refused
  await open(base);assert.equal(await ev(()=>{const x=document.createElement('script');x.textContent='window.__ran=1';document.head.appendChild(x);return window.__ran===1?'ran':'blocked'}),'blocked');problems.length=0;await page.close();
  // 2. real app: first-run setup with the production Argon2id settings
  await open(base);await wait(()=>typeof S!=='undefined'&&!!S.setup);
  const t0=Date.now();
  await ev(()=>{A.suNext({});A.suType({v:'pin4'});A.suNext({});for(let r=0;r<2;r++)for(const k of '1234')A.suk({k})});
  await wait(()=>S.setup&&S.setup.step>=3);if(await ev(()=>S.setup.step===3))await ev(()=>A.suNext({}));
  await ev(()=>{A.suMode({v:'strong'});A.suNext({})});await wait(()=>S.setup&&S.setup.step===5);
  const createMs=Date.now()-t0;
  await ev(()=>{A.suAck();A.suNext({})});await wait(()=>S.setup&&S.setup.step===6);await ev(()=>A.suNext({}));await wait(()=>!S.setup);
  console.log('setup finished (includes Argon2id key creation): '+createMs+' ms');
  assert.equal(await ev(()=>APP.meta.kdf.k+':'+APP.meta.kdf.m+':'+APP.meta.kdf.t),'a2:65536:3');
  // 3. add something, let it save, reload, unlock with the PIN and time the unlock
  await ev(()=>{ACCTS.push({id:'a1',name:'Bank',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1});S.txns.unshift({id:'t1',kind:'expense',date:TODAY,time:'09:00',cat:'food',sub:'x',merchant:'Cafe',amt:12300,cur:'INR',acct:'a1',tags:[],src:'manual',note:''});render()});
  await new Promise(r=>setTimeout(r,1200));await page.reload({waitUntil:'load'});await wait(()=>typeof S!=='undefined'&&S.locked===true&&!!document.querySelector('#lock'));
  const u0=Date.now();await ev(()=>{for(const k of '1234')A.pk({k})});await wait(()=>S.locked===false);const unlockMs=Date.now()-u0;
  console.log('unlock with PIN (Argon2id 64 MB, 3 passes): '+unlockMs+' ms');
  assert.equal(await ev(()=>S.txns.length),1);assert.equal(await ev(()=>S.txns[0].merchant),'Cafe');
  // 4. a CSV export (uses a download link) and a wrong PIN
  await ev(()=>{try{A.exportX({v:'csv'})}catch(e){}});
  await page.close();await open(base);await wait(()=>S.locked===true&&!!document.querySelector('#lock'));
  await ev(()=>{for(const k of '9999')A.pk({k})});await wait(()=>/Wrong PIN/i.test(document.querySelector('#lmsg').textContent));
  assert.ok(await ev(()=>S.locked));
}finally{await browser.close();srv.close()}
const real=problems.filter(p=>!/favicon/i.test(p));
if(real.length){console.error('PROBLEMS:\n'+real.join('\n'));process.exit(1)}
console.log('browser smoke test passed: no console errors, no security-policy violations');
