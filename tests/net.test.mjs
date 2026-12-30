import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
const J=o=>`({ok:true,status:200,json:async()=>(${JSON.stringify(o)})})`;
async function ready(){const st=memStorage(),p=boot({storage:st});await runSetup(p,{});p.ev('window.CALLS=[]');return {st,p}}
test('exchange rates: rupees per foreign unit, applied to the currency table, saved, and not re-fetched within a day',async()=>{
  const {st,p}=await ready();
  p.ev(`NET.fetch=async(u)=>{CALLS.push(u);return ${J({date:'2026-12-20',inr:{usd:0.0125,eur:0.0108,gbp:0.0093,aed:0.0459,jpy:1.8,sgd:0.0158,aud:0.0182,cad:0.0166}})}}`);
  assert.equal(await p.ev('refreshRates(false)'),true);assert.ok(Math.abs(p.ev('CUR.USD.r')-80)<0.01);assert.ok(Math.abs(p.ev('CUR.JPY.r')-0.5556)<0.001);assert.equal(p.ev('CUR.INR.r'),1);
  assert.equal(await p.ev('refreshRates(false)'),false);assert.equal(p.ev('CALLS.length'),1);assert.equal(await p.ev('refreshRates(true)'),true);assert.equal(p.ev('CALLS.length'),2);
  await sleep(500);const b=boot({storage:st});await until(()=>!!b.$('#lock'));for(const k of '1234')b.ev(`A.pk({k:'${k}'})`);await until(()=>b.ev('S.locked')===false);assert.ok(Math.abs(b.ev('CUR.USD.r')-80)<0.01);
});
test('exchange rates: second address is tried; garbage and offline change nothing',async()=>{
  const {p}=await ready();const before=p.ev('CUR.USD.r');
  p.ev(`NET.fetch=async(u)=>{CALLS.push(u);if(CALLS.length===1)throw new Error('offline');return ${J({inr:{usd:0.02}})}}`);assert.equal(await p.ev('refreshRates(true)'),true);assert.equal(p.ev('CALLS.length'),2);assert.equal(p.ev('CUR.USD.r'),50);
  p.ev(`NET.fetch=async()=>(${J({inr:{usd:-3,eur:0}})})`);assert.equal(await p.ev('refreshRates(true)'),false);assert.equal(p.ev('CUR.USD.r'),50);
  p.ev('NET.fetch=async()=>{throw new Error("offline")}');assert.equal(await p.ev('refreshRates(true)'),false);assert.equal(p.ev('CUR.USD.r'),50);assert.notEqual(before,50);
});
test('update check: newer version is announced once; same or older is not; drafts and pre-releases are ignored',async()=>{
  const {p}=await ready();
  p.ev(`NET.fetch=async()=>(${J({tag_name:'v0.6.0'})})`);assert.equal(await p.ev('checkUpdate(true)'),null);
  p.ev(`NET.fetch=async()=>(${J({tag_name:'v0.10.0'})})`);assert.equal(await p.ev('checkUpdate(true)'),'0.10.0');assert.equal(p.ev("S.notifLog.filter(n=>n.k==='update').length"),1);
  assert.equal(await p.ev('checkUpdate(true)'),'0.10.0');assert.equal(p.ev("S.notifLog.filter(n=>n.k==='update').length"),1);
  p.ev(`NET.fetch=async()=>(${J({tag_name:'v9.9.9',prerelease:true})})`);assert.equal(await p.ev('checkUpdate(true)'),null);
  p.ev("S.upd=null;S.notifLog=[]");p.ev(`NET.fetch=async()=>(${J({tag_name:'v0.6.0'})})`);p.ev("S.notifSet.update=0");await p.ev('checkUpdate(true)');assert.equal(p.ev('S.notifLog.length'),0);
  assert.equal(p.ev("newerVersion('1.0.0','0.9.9')&&newerVersion('0.2.1','0.2.0')&&!newerVersion('0.2.0','0.2.0')&&!newerVersion('0.1.9','0.2.0')"),true);
});
test('update check runs at most once a day on its own, and shows on the About page',async()=>{
  const {p}=await ready();p.ev(`NET.fetch=async(u)=>{CALLS.push(u);return ${J({tag_name:'v0.10.0'})}}`);
  await p.ev('checkUpdate(false)');await p.ev('checkUpdate(false)');assert.equal(p.ev('CALLS.length'),1);
  p.ev("goMore('about')");assert.match(p.ev("document.querySelector('#view').textContent"),/Version 0\.10\.0 is available/);assert.ok(!/9f3c1a7e/.test(p.ev("document.querySelector('#view').textContent")));
  p.ev('CALLS.length=0;NET.fetch=async()=>{CALLS.push(1);return '+J({tag_name:'v0.6.0'})+'}');p.ev("A.checkUpd()");await sleep(100);assert.equal(p.ev('CALLS.length'),1);
});
