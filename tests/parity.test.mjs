import test,{after} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {JSDOM,VirtualConsole} from 'jsdom';
import {boot,sleep,closeAll} from './helpers.mjs';
after(()=>closeAll());
function ref(){const vc=new VirtualConsole();const html=fs.readFileSync(new URL('../reference/demo-final.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'http://localhost/',beforeParse(w){w.matchMedia=()=>({matches:true,addEventListener(){},addListener(){}});w.HTMLElement.prototype.scrollTo=()=>{}}});return {w:dom.window,ev:c=>dom.window.eval(c),dom}}
const norm=h=>h.replace(/<div class="rk">[^<]*<\/div>/g,'<div class="rk">KEY</div>').replace(/id="(vg|mk|lg)[^"]*"/g,'').replace(/url\(#[^)]*\)/g,'').replace(/href="#[^"]*"/g,'');
const STEPS=[...['home','txns','analytics','more','add'].map(t=>`A.tab({t:'${t}'})`),
 ...['overview','cats','habits','trends','reports'].map(t=>`S.tab='analytics';A.antab({k:'${t}'})`),
 ...['accounts','budgets','goals','bills','udhar','cats','rules','notifs','security','backup','prefs','widget','demo','about'].map(p=>`S.tab='more';S.nav.more=[];goMore('${p}')`)];
const SHEETS=[['notifs',{}],['txn',{id:'t10'}],['catpick',{from:'add'}],['acctpick',{}],['datepick',{}],['addmore',{}],['cat',{c:'food'}],['day',{d:'2026-12-10'}],['report',{w:'weekly'}],['report',{w:'monthly'}],['addBill',{}],['addAcct',{}],['protect',{}],['pinv',{}],['recovery',{}],['backing',{}],['export',{}],['addBank',{}],['addCat',{}],['shortcut',{}],['goalAdd',{id:'g1'}],['budgetEdit',{c:'food'}],['udhar',{n:'Rohan'}],['acct',{id:'hdfcc'}]];
test('demo mode of the new bundle renders every screen and sheet exactly like the frozen demo',async()=>{
  const r=ref(),a=boot({mode:'demo'});await sleep(300);
  const unlock=w=>{for(const k of '1234')w.ev(`A.pk({k:'${k}'})`)};unlock(r);unlock(a);await sleep(700);
  const diffs=[];const view=w=>norm(w.ev("document.querySelector('#view').innerHTML"));const sheets=w=>norm(w.ev("document.querySelector('#sheets').innerHTML"));
  for(const c of STEPS){r.ev(`S.nav={home:[],txns:[],analytics:[],more:[]};S.sheets=[];${c}`);a.ev(`S.nav={home:[],txns:[],analytics:[],more:[]};S.sheets=[];${c}`);if(view(r)!==view(a))diffs.push('view '+c)}
  for(const [n,p] of SHEETS){const c=`S.nav={home:[],txns:[],analytics:[],more:[]};S.tab='home';S.sheets=[];openSheet('${n}',${JSON.stringify(p)})`;r.ev(c);a.ev(c);if(sheets(r)!==sheets(a))diffs.push('sheet '+n)}
  assert.deepEqual(diffs,[]);assert.deepEqual(a.errors,[]);
});
test('stylesheet: the demo CSS is untouched; only the app block is added',()=>{
  const refHtml=fs.readFileSync(new URL('../reference/demo-final.html',import.meta.url),'utf8');
  const refCss=[...refHtml.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
  const app=fs.readFileSync(new URL('../src/css/app.css',import.meta.url),'utf8');
  assert.ok(app.startsWith(refCss.trim().slice(0,200))||app.includes(refCss.trim().slice(0,2000)),'demo CSS start present');
  const missing=refCss.split('\n').map(l=>l.trim()).filter(l=>l&&!app.includes(l));assert.deepEqual(missing,[]);
});
