/* Store: where the encrypted files live. In the browser this is IndexedDB. The Android build swaps in its own adapter. */
const Store=(function(){
  function idbAdapter(){
    let dbp=null;const open=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open('vittaro',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
    const tx=async(mode,fn)=>{const db=await open();return new Promise((res,rej)=>{const t=db.transaction('kv',mode),s=t.objectStore('kv'),r=fn(s);t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})};
    return{get:k=>tx('readonly',s=>s.get(k)),set:(k,v)=>tx('readwrite',s=>s.put(v,k)),del:k=>tx('readwrite',s=>s.delete(k))};
  }
  function memAdapter(){const m=new Map();return{get:async k=>m.get(k),set:async(k,v)=>{m.set(k,v)},del:async k=>{m.delete(k)}}}
  let ad=(typeof window!=='undefined'&&window.VITTARO_STORAGE)||((typeof indexedDB!=='undefined')?idbAdapter():memAdapter());
  return{
    use(a){ad=a},memory:memAdapter,
    meta:()=>ad.get('meta'),setMeta:m=>ad.set('meta',m),
    blob:()=>ad.get('data'),setBlob:b=>ad.set('data',b),
    deviceKey:()=>ad.get('devkey'),setDeviceKey:k=>ad.set('devkey',k),
    async wipe(){await ad.del('meta');await ad.del('data');await ad.del('devkey')}
  };
})();
