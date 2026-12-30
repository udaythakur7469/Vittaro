/* Vault: key wrapping and encryption with the browser's WebCrypto (AES-256-GCM). Passwords and PINs are stretched with Argon2id (hash-wasm, bundled offline);
   vaults made before 0.5.0 used PBKDF2-SHA-256 and are upgraded the next time the PIN or password is typed.
   One random data key encrypts all data. That key is stored only in wrapped form:
   Strong mode: wrapped twice, once by a key from the PIN/password and once by a key from the recovery key.
   Easy mode:   wrapped by a non-extractable device key, and the PIN/password is checked with a separate verifier. */
const Vault=(function(){
  const enc=new TextEncoder(),dec=new TextDecoder();
  const rand=n=>crypto.getRandomValues(new Uint8Array(n));
  function b64(u){let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)}
  function unb64(s){const r=atob(s),u=new Uint8Array(r.length);for(let i=0;i<r.length;i++)u[i]=r.charCodeAt(i);return u}
  const norm=s=>String(s).normalize('NFKC');
  /* A "K" describes how a secret is stretched: {k:'a2',m,t,p} = Argon2id, {k:'pb',iter} = PBKDF2-SHA-256 (old vaults). */
  const A2=()=>(typeof window!=='undefined'&&window.VITTARO_A2)||{m:65536,t:3,p:1};
  function curK(){if(typeof hashwasm!=='undefined'&&hashwasm.argon2id){const a=A2();return{k:'a2',m:a.m,t:a.t,p:a.p}}throw new Error('Argon2id is missing from this build')}
  const legacyK=iter=>({k:'pb',iter:iter||VAULT_ITER});
  const metaK=(meta,f)=>meta[f]||legacyK(meta.iter);
  async function kdfRaw(secret,salt,K){
    if(K.k==='a2')return new Uint8Array(await hashwasm.argon2id({password:norm(secret),salt,parallelism:K.p,iterations:K.t,memorySize:K.m,hashLength:32,outputType:'binary'}));
    const k=await crypto.subtle.importKey('raw',enc.encode(norm(secret)),'PBKDF2',false,['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:K.iter},k,256))}
  async function kdfKey(secret,salt,K){return crypto.subtle.importKey('raw',await kdfRaw(secret,salt,K),'AES-GCM',false,['encrypt','decrypt'])}
  const kdfBits=kdfRaw;
  async function seal(key,bytes,aad){const iv=rand(12);const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(aad)},key,bytes));return{iv:b64(iv),ct:b64(ct)}}
  async function open(key,o,aad){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(o.iv),additionalData:enc.encode(aad)},key,unb64(o.ct)))}
  const dataKey=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
  const RK_ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function genRecoveryKey(){const b=rand(15);let bits='',out='';for(const x of b)bits+=x.toString(2).padStart(8,'0');for(let i=0;i<120;i+=5)out+=RK_ALPHA[parseInt(bits.slice(i,i+5),2)];return out.match(/.{4}/g).join('-')}
  const cleanRK=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'');
  const eq=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0};
  async function newDeviceKey(){return crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
  /* mode: 'strong' | 'easy'. deviceKey: required for easy mode (a non-extractable CryptoKey kept by the platform). */
  async function create({secret,mode,iter,deviceKey}){
    const K=iter?legacyK(iter):curK(),raw=rand(32),meta={v:1,mode,iter:K.iter||0,kdf:K,rkdf:K};let recoveryKey=null;
    meta.salt=b64(rand(16));
    if(mode==='strong'){
      meta.wrap=await seal(await kdfKey(secret,unb64(meta.salt),K),raw,'pin');
      recoveryKey=genRecoveryKey();meta.rsalt=b64(rand(16));
      meta.rwrap=await seal(await kdfKey(cleanRK(recoveryKey),unb64(meta.rsalt),K),raw,'rec');
    }else{
      if(!deviceKey)throw new Error('Easy mode needs a device key');
      meta.wrap=await seal(deviceKey,raw,'dev');
      meta.vsalt=b64(rand(16));meta.verifier=b64(await kdfBits(secret,unb64(meta.vsalt),K));
    }
    return{meta,session:{raw,key:await dataKey(raw)},recoveryKey};
  }
  async function unlock(meta,secret,deviceKey){
    try{
      if(meta.mode==='strong'){const raw=await open(await kdfKey(secret,unb64(meta.salt),metaK(meta,'kdf')),meta.wrap,'pin');return{raw,key:await dataKey(raw)}}
      const v=await kdfBits(secret,unb64(meta.vsalt),metaK(meta,'kdf'));if(!eq(v,unb64(meta.verifier)))return null;
      const raw=await open(deviceKey,meta.wrap,'dev');return{raw,key:await dataKey(raw)};
    }catch(e){return null}
  }
  async function unlockWithRecovery(meta,recoveryKey){
    if(meta.mode!=='strong')return null;
    try{const raw=await open(await kdfKey(cleanRK(recoveryKey),unb64(meta.rsalt),metaK(meta,'rkdf')),meta.rwrap,'rec');return{raw,key:await dataKey(raw)}}catch(e){return null}
  }
  /* Set a new PIN or password. Needs an open session. Returns the new meta (the data key stays the same). */
  async function setSecret(meta,session,secret,deviceKey){
    const K=curK(),m=Object.assign({},meta);m.salt=b64(rand(16));m.kdf=K;if(!m.rkdf)m.rkdf=legacyK(meta.iter);
    if(meta.mode==='strong')m.wrap=await seal(await kdfKey(secret,unb64(m.salt),K),session.raw,'pin');
    else{m.vsalt=b64(rand(16));m.verifier=b64(await kdfBits(secret,unb64(m.vsalt),K))}
    return m;
  }
  /* Make a new recovery key. The old one stops working. Needs an open session. */
  async function rotateRecovery(meta,session){
    if(meta.mode!=='strong')return null;
    const K=curK(),m=Object.assign({},meta),rk=genRecoveryKey();m.rsalt=b64(rand(16));m.rkdf=K;
    m.rwrap=await seal(await kdfKey(cleanRK(rk),unb64(m.rsalt),K),session.raw,'rec');
    return{meta:m,recoveryKey:rk};
  }
  /* Encrypt with a key made from a typed secret (used for Easy-mode backups). */
  async function sealWith(secret,obj){const salt=rand(16),K=curK();return Object.assign({salt:b64(salt),kdf:K},await seal(await kdfKey(secret,salt,K),enc.encode(JSON.stringify(obj)),'backup'))}
  async function openWith(secret,o){return JSON.parse(dec.decode(await open(await kdfKey(secret,unb64(o.salt),o.kdf||legacyK(o.iter)),o,'backup')))}
  /* Change protection mode. Needs an open session and the current PIN or password. The data key stays the same. */
  async function toEasy(meta,session,secret,deviceKey){
    const K=curK(),m={v:1,mode:'easy',iter:meta.iter||0,kdf:K,rkdf:meta.rkdf||legacyK(meta.iter),salt:b64(rand(16))};
    m.wrap=await seal(deviceKey,session.raw,'dev');m.vsalt=b64(rand(16));m.verifier=b64(await kdfBits(secret,unb64(m.vsalt),K));
    return keepExtras(meta,m)}
  async function toStrong(meta,session,secret){
    const K=curK(),m={v:1,mode:'strong',iter:meta.iter||0,kdf:K,rkdf:K,salt:b64(rand(16))},rk=genRecoveryKey();
    m.wrap=await seal(await kdfKey(secret,unb64(m.salt),K),session.raw,'pin');
    m.rsalt=b64(rand(16));m.rwrap=await seal(await kdfKey(cleanRK(rk),unb64(m.rsalt),K),session.raw,'rec');
    return{meta:keepExtras(meta,m),recoveryKey:rk}}
  function keepExtras(old,m){for(const k of ['fail','pol','bio'])if(old[k]!==undefined)m[k]=old[k];return m}
  async function sessionFromRaw(raw){return{raw,key:await dataKey(raw)}}
  async function encryptJson(session,obj){return seal(session.key,enc.encode(JSON.stringify(obj)),'data')}
  async function decryptJson(session,blob){return JSON.parse(dec.decode(await open(session.key,blob,'data')))}
  const needsUpgrade=meta=>!meta.kdf||meta.kdf.k!=='a2';
  return{needsUpgrade,toEasy,toStrong,sessionFromRaw,sealWith,openWith,rotateRecovery,create,unlock,unlockWithRecovery,setSecret,encryptJson,decryptJson,genRecoveryKey,cleanRK,newDeviceKey,b64,unb64};
})();
