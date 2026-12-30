import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';import {webcrypto} from 'node:crypto';
const ctx={crypto:webcrypto,TextEncoder,TextDecoder,btoa,atob,Uint8Array,String,Math,Object,JSON,Error,WebAssembly,VAULT_ITER:1000,window:{VITTARO_A2:{m:256,t:1,p:1}}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../src/vendor/argon2.js',import.meta.url),'utf8')+';this.hashwasm=(typeof hashwasm!=="undefined"?hashwasm:globalThis.hashwasm)',ctx);
vm.runInContext(fs.readFileSync(new URL('../src/js/05-vault.js',import.meta.url),'utf8')+';this.Vault=Vault',ctx);
const V=ctx.Vault,IT=1000;
test('strong mode: right PIN opens, wrong PIN does not',async()=>{
  const r=await V.create({secret:'4821',mode:'strong',iter:IT});
  assert.ok(await V.unlock(r.meta,'4821'));assert.equal(await V.unlock(r.meta,'4822'),null);
});
test('recovery key has 6 groups of 4 and unlocks the same data',async()=>{
  const r=await V.create({secret:'4821',mode:'strong',iter:IT});
  assert.match(r.recoveryKey,/^([A-Z2-9]{4}-){5}[A-Z2-9]{4}$/);
  const blob=await V.encryptJson(r.session,{hello:'wörld ₹'});
  const s=await V.unlockWithRecovery(r.meta,r.recoveryKey.toLowerCase().replace(/-/g,' '));
  assert.deepEqual(await V.decryptJson(s,blob),{hello:'wörld ₹'});
  assert.equal(await V.unlockWithRecovery(r.meta,'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA'),null);
});
test('data is not readable without the key and tampering is detected',async()=>{
  const r=await V.create({secret:'x'.repeat(8),mode:'strong',iter:IT});const b=await V.encryptJson(r.session,{secret:'SALARY-123456'});
  assert.ok(!JSON.stringify(b).includes('SALARY'));
  const bad=Object.assign({},b,{ct:b.ct.slice(0,-4)+(b.ct.slice(-4)==='AAAA'?'BBBB':'AAAA')});
  await assert.rejects(()=>V.decryptJson(r.session,bad));
});
test('changing the PIN keeps the data readable and the old PIN stops working',async()=>{
  const r=await V.create({secret:'1111',mode:'strong',iter:IT});const blob=await V.encryptJson(r.session,{n:1});
  const m2=await V.setSecret(r.meta,r.session,'2222');
  assert.equal(await V.unlock(m2,'1111'),null);const s=await V.unlock(m2,'2222');assert.deepEqual(await V.decryptJson(s,blob),{n:1});
  assert.ok(await V.unlockWithRecovery(m2,r.recoveryKey));
});
test('new recovery key replaces the old one',async()=>{
  const r=await V.create({secret:'1111',mode:'strong',iter:IT});const x=await V.rotateRecovery(r.meta,r.session);
  assert.notEqual(x.recoveryKey,r.recoveryKey);assert.ok(await V.unlockWithRecovery(x.meta,x.recoveryKey));assert.equal(await V.unlockWithRecovery(x.meta,r.recoveryKey),null);
});
test('easy mode: PIN is checked, device key opens the data, no recovery key',async()=>{
  const dk=await V.newDeviceKey();const r=await V.create({secret:'5555',mode:'easy',iter:IT,deviceKey:dk});
  assert.equal(r.recoveryKey,null);assert.ok(await V.unlock(r.meta,'5555',dk));assert.equal(await V.unlock(r.meta,'5556',dk),null);
  assert.equal(await V.unlock(r.meta,'5555',await V.newDeviceKey()),null);
  await assert.rejects(()=>V.create({secret:'1',mode:'easy',iter:IT}));
});
test('every vault gets different salts and ciphertext',async()=>{
  const a=await V.create({secret:'1234',mode:'strong',iter:IT}),b=await V.create({secret:'1234',mode:'strong',iter:IT});
  assert.notEqual(a.meta.salt,b.meta.salt);assert.notEqual(a.meta.wrap.ct,b.meta.wrap.ct);
});
