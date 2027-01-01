import test,{after} from 'node:test';import assert from 'node:assert/strict';import {execFileSync,spawnSync} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {boot,memStorage,closeAll} from './helpers.mjs';
after(()=>closeAll());
const skip=spawnSync('javac',['-version']).status!==0;
test('the Java "not a payment" signature matches the app signature',{skip},()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'np-'));
  fs.writeFileSync(path.join(dir,'T.java'),'public class T{public static void main(String[] a)throws Exception{java.lang.reflect.Method m=Class.forName("io.github.udaythakur7469.vittaro.NotPay").getDeclaredMethod("signature",String.class,String.class);m.setAccessible(true);System.out.write(((String)m.invoke(null,a[0],new String(System.in.readAllBytes(),"UTF-8"))).getBytes("UTF-8"));System.out.flush();}}');
  execFileSync('javac',['-d',dir,'android/app/src/main/java/io/github/udaythakur7469/vittaro/NotPay.java',path.join(dir,'T.java')]);
  const p=boot({storage:memStorage()});
  for(const [s,b] of [['AD-HDFCBK-S','Limit of Rs 5,000.50 revised on 01-Jan-27. See https://x.in/a1'],['VM-SBIINB','Your  OTP\n is 12345, valid 10/12/26 ₹'],['HDFCBK','Offer ends 5 Feb 2027 www.bank.com/x']])
    assert.equal(execFileSync('java',['-cp',dir,'T',s],{input:b,encoding:'utf8'}),p.ev(`msgSig(${JSON.stringify(s)},${JSON.stringify(b)})`),b)});
