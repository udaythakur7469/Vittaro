import test,{after} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync,spawnSync} from 'node:child_process';import os from 'node:os';import path from 'node:path';
import {boot,until,sleep,memStorage,runSetup,closeAll} from './helpers.mjs';
after(()=>closeAll());
test('weekly PDF export is a valid PDF with the right numbers and no raw rupee sign',async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});
  p.ev("ACCTS.push({id:'a1',name:'Bank',type:'bank',ic:'bank',c:1,last:'',open:0,limit:0,due:10,bill:1})");
  p.ev("S.txns.unshift({id:'t1',kind:'expense',date:TODAY,time:'10:00',cat:'food',sub:'Coffee',merchant:'Cafe (Main) \\\\ Road',amt:123400,cur:'INR',acct:'a1',tags:[],src:'manual',note:''},{id:'t2',kind:'income',date:TODAY,time:'09:00',cat:'salary',merchant:'Acme',amt:5000000,cur:'INR',acct:'a1',tags:[],src:'manual',note:''})");
  p.ev('window.SAVED=[];FileIO.save=async(n,t,m)=>{SAVED.push({n,t,m});return true}');p.ev("openSheet('report',{w:'weekly'});A.exportX({f:'PDF'})");await until(()=>p.ev('SAVED.length')>0);
  const f=JSON.parse(p.ev('JSON.stringify(SAVED[0])'));assert.match(f.n,/^Vittaro-weekly-summary-.*\.pdf$/);assert.equal(f.m,'application/pdf');assert.ok(f.t.startsWith('%PDF-1.4')&&f.t.trimEnd().endsWith('%%EOF'));assert.ok(/^[\x00-\x7f]*$/.test(f.t));
  const m=f.t.match(/startxref\n(\d+)/);assert.ok(f.t.slice(+m[1]).startsWith('xref'));
  const offs=[...f.t.slice(+m[1]).matchAll(/(\d{10}) 00000 n/g)].map(x=>+x[1]);offs.forEach((o,i)=>assert.ok(f.t.slice(o).startsWith((i+1)+' 0 obj'),'object '+(i+1)));
  // Reading the text back needs the free 'pdftotext' program (poppler). Without it the file structure above is still checked and this step is skipped.
  if(spawnSync('pdftotext',['-v']).error){console.log('note: pdftotext not installed, skipping the text read-back');return}
  const tmp=path.join(os.tmpdir(),'vittaro-test-'+process.pid+'.pdf');fs.writeFileSync(tmp,f.t,'latin1');const txt=execFileSync('pdftotext',['-layout',tmp,'-']).toString();fs.unlinkSync(tmp);
  assert.match(txt,/Weekly summary/);assert.match(txt,/Spent\s+Rs 1,234\b/);assert.match(txt,/Income\s+Rs 50,000\b/);assert.match(txt,/Cafe \(Main\) \\ Road/);
});
test('a long list runs onto more pages and an empty period still makes a valid PDF',async()=>{
  const p=boot({storage:memStorage()});await runSetup(p,{});
  const s=p.ev('makePdf("t",Array.from({length:200},(_,i)=>({t:"line "+i,s:10})))');assert.match(s,/\/Count [3-9]/);
  const e=p.ev('reportPdf(true)');assert.ok(e.includes('No spending in this period.'));assert.ok(e.startsWith('%PDF-1.4'));
});
