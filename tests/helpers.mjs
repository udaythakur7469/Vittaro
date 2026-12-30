import {JSDOM,VirtualConsole} from 'jsdom';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {webcrypto} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function memStorage(){const m=new Map();return{get:async k=>m.get(k),set:async(k,v)=>{m.set(k,v)},del:async k=>{m.delete(k)},_m:m}}
export function buildHtml(){const html=fs.readFileSync(path.join(root,'www/index.html'),'utf8'),js=fs.readFileSync(path.join(root,'www/app.js'),'utf8');return html.replace('<script src="app.js"></script>',()=>'<script>'+js.replace(/<\/script>/g,'<\\/script>')+'</script>')}
export const OPEN=[];export function closeAll(){for(const d of OPEN.splice(0))try{d.window.close()}catch(e){}}
export function boot({storage,mode='app',url,now,pre}={}){
  const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(String(e.detail&&e.detail.stack||e.message)));vc.on('error',e=>errors.push(String(e)));
  const dom=new JSDOM(buildHtml(),{url:url||('http://localhost/?mode='+mode),runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
    w.matchMedia=()=>({matches:true,addEventListener(){},addListener(){}});Object.defineProperty(w,"crypto",{value:webcrypto,configurable:true});w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
    w.VITTARO_ITER=1000;w.VITTARO_A2={m:256,t:1,p:1};if(pre)pre(w);if(storage)w.VITTARO_STORAGE=storage;w.HTMLElement.prototype.scrollTo=()=>{};
    if(now){const R=w.Date;w.Date=class extends R{constructor(...a){if(a.length)super(...a);else super(now)}static now(){return new R(now).getTime()}}}}});
  OPEN.push(dom);const w=dom.window;return{dom,w,errors,ev:c=>w.eval(c),$:s=>w.document.querySelector(s),$$:s=>[...w.document.querySelectorAll(s)]};
}
export async function until(fn,ms=4000){const t=Date.now();while(Date.now()-t<ms){try{if(fn())return true}catch(e){}await sleep(20)}return false}
/* Walk the whole first-run setup with the given options. */
export async function runSetup(p,{type='pin4',secret='1234',mode='strong',bpw='backup1'}={}){
  await until(()=>p.ev('!!S.setup'));
  p.ev('A.suNext({})');await sleep(5);               // welcome -> lock type
  p.ev(`A.suType({v:'${type}'})`);p.ev('A.suNext({})');await sleep(5);
  if(type==='pw'){p.ev(`IN.suPw('${secret}');IN.suPwc('${secret}')`);p.ev('A.suNext({})');await sleep(5)}
  else{for(let r=0;r<2;r++)for(const k of secret){p.ev(`A.suk({k:'${k}'})`)}await sleep(400)}
  if(p.ev('S.setup.step')===3)p.ev('A.suNext({})');   // quick-unlock screen (only where supported)
  p.ev(`A.suMode({v:'${mode}'})`);p.ev('A.suNext({})');
  await until(()=>p.ev('S.setup.step')===5);
  const rk=p.ev('S._rk');
  if(mode==='strong')p.ev('A.suAck()');else p.ev(`IN.suBp('${bpw}')`);
  p.ev('A.suNext({})');await until(()=>p.ev('S.setup.step')===6);p.ev("A.suNext({skip:'1'})");
  await until(()=>p.ev('!S.setup'));p.ev('S.security.reask=false');return rk;
}
