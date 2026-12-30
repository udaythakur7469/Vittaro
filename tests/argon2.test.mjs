import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';import {webcrypto} from 'node:crypto';
const ctx={crypto:webcrypto,TextEncoder,TextDecoder,btoa,atob,Uint8Array,String,Math,Object,JSON,Error,WebAssembly,console,VAULT_ITER:1000,window:{VITTARO_A2:{m:256,t:1,p:1}}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../src/vendor/argon2.js',import.meta.url),'utf8')+';this.hashwasm=(typeof hashwasm!=="undefined"?hashwasm:globalThis.hashwasm)',ctx);
vm.runInContext(fs.readFileSync(new URL('../src/js/05-vault.js',import.meta.url),'utf8')+';this.Vault=Vault',ctx);
const V=ctx.Vault,hex=u=>Buffer.from(u).toString('hex');
test('the bundled Argon2id matches the reference test result',async()=>{
  const r=await ctx.hashwasm.argon2id({password:'password',salt:new TextEncoder().encode('somesalt'),parallelism:1,iterations:2,memorySize:65536,hashLength:32,outputType:'hex'});
  assert.equal(r,'09316115d5cf24ed5a15a31a3ba326e5cf32edc24702987c02b6566f61913cf7');
});
test('new vaults use Argon2id: right PIN opens, wrong PIN and wrong recovery key do not, recovery key works',async()=>{
  const r=await V.create({secret:'4821',mode:'strong'});assert.equal(r.meta.kdf.k,'a2');assert.equal(r.meta.rkdf.k,'a2');assert.ok(!V.needsUpgrade(r.meta));
  assert.ok(await V.unlock(r.meta,'4821'));assert.equal(await V.unlock(r.meta,'4822'),null);
  assert.ok(await V.unlockWithRecovery(r.meta,r.recoveryKey));assert.equal(await V.unlockWithRecovery(r.meta,'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA'),null);
  const e=await V.create({secret:'pass-word-1',mode:'easy',deviceKey:await V.newDeviceKey()});assert.equal(e.meta.kdf.k,'a2');
});
test('an old PBKDF2 vault still opens, and typing the PIN once upgrades it without changing the data key',async()=>{
  const old=await V.create({secret:'4821',mode:'strong',iter:1000});assert.equal(old.meta.kdf.k,'pb');assert.ok(V.needsUpgrade(old.meta));
  const legacy=JSON.parse(JSON.stringify(old.meta));delete legacy.kdf;delete legacy.rkdf;
  const s=await V.unlock(legacy,'4821');assert.ok(s);const blob=await V.encryptJson(s,{x:1});
  const up=await V.setSecret(legacy,s,'4821');assert.equal(up.kdf.k,'a2');assert.equal(up.rkdf.k,'pb');assert.ok(!V.needsUpgrade(up));
  const s2=await V.unlock(up,'4821');assert.deepEqual(JSON.parse(JSON.stringify(await V.decryptJson(s2,blob))),{x:1});assert.equal(await V.unlock(up,'0000'),null);
  assert.ok(await V.unlockWithRecovery(up,old.recoveryKey));
  const rot=await V.rotateRecovery(up,s2);assert.equal(rot.meta.rkdf.k,'a2');assert.ok(await V.unlockWithRecovery(rot.meta,rot.recoveryKey));
});
test('backup passwords use Argon2id, and backups made with PBKDF2 still open',async()=>{
  const o=await V.sealWith('backup-pass-1',{a:1});assert.equal(o.kdf.k,'a2');assert.deepEqual(JSON.parse(JSON.stringify(await V.openWith('backup-pass-1',o))),{a:1});
  await assert.rejects(()=>V.openWith('wrong-pass-1',o));
  // an old-style backup (PBKDF2, "iter" field, no "kdf" field), built the way 0.4.0 did it
  const enc=new TextEncoder(),salt=webcrypto.getRandomValues(new Uint8Array(16)),iv=webcrypto.getRandomValues(new Uint8Array(12));
  const km=await webcrypto.subtle.importKey('raw',enc.encode('old-pass-1'),'PBKDF2',false,['deriveKey']);
  const key=await webcrypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:1000},km,{name:'AES-GCM',length:256},false,['encrypt']);
  const ct=new Uint8Array(await webcrypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('backup')},key,enc.encode('{"z":2}')));
  const b=x=>Buffer.from(x).toString('base64');
  assert.deepEqual(JSON.parse(JSON.stringify(await V.openWith('old-pass-1',{salt:b(salt),iter:1000,iv:b(iv),ct:b(ct)}))),{z:2});
});
