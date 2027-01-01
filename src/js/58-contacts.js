/* App-only: your own contacts (no sample names), and one notification state everywhere.
   PEOPLE[name]={c:colour,g:'family'|'friend'|'merchant'|'other'}. S.alias remembers which contact a bank's name means. */
const GROUPS=[['family','Family','user'],['friend','Friends','users'],['merchant','Merchants','bag'],['other','Other','tag']];
const SORTS=[['recent','Recent'],['az','A–Z'],['za','Z–A'],['used','Most used'],['amount','Highest amount']];
const groupName=g=>(GROUPS.find(x=>x[0]===g)||GROUPS[3])[1];
const nameOf=t=>t.person||t.merchant||'';
const aliasKey=m=>String(m||'').trim().toUpperCase();
/* Saved contacts, plus names already used in your entries. */
function contacts(){
  const m=new Map();
  const get=(n,g)=>{let x=m.get(n);if(!x)m.set(n,x={n,g,c:(PEOPLE[n]||{c:n.length%12}).c,used:0,amt:0,last:''});return x};
  Object.keys(PEOPLE).forEach(n=>get(n,PEOPLE[n].g||'other'));
  S.txns.forEach(t=>{const n=nameOf(t);if(!n)return;const x=get(n,t.person?'other':'merchant');x.used++;x.amt+=t.amt;const at=t.date+' '+t.time;if(at>x.last)x.last=at});
  return [...m.values()].filter(x=>!S.gone.includes(x.n))}
function sortContacts(l,by){const az=(a,b)=>a.n.localeCompare(b.n);
  return l.sort(by==='az'?az:by==='za'?(a,b)=>az(b,a):by==='used'?(a,b)=>b.used-a.used||az(a,b):by==='amount'?(a,b)=>b.amt-a.amt||az(a,b):(a,b)=>b.last.localeCompare(a.last)||az(a,b))}
function saveContact(n,g){S.gone=S.gone.filter(x=>x!==n);PEOPLE[n]=Object.assign({c:Math.floor(Math.random()*12)},PEOPLE[n],g?{g}:{})}

function pickContact(n,p){
  if(p.from==='review'){const r=S.review,st=r&&S.staged.find(x=>x.id===r.id);r.person=n;r.merchant=n;if(st&&st.merchant)S.alias[aliasKey(st.merchant)]=n}
  else if(p.from==='add'){S.add.person=n;S.add.who=n}
  else{const t=S.txns.find(x=>x.id===p.id);if(t){if(['lend','borrow','receive','repay'].includes(t.kind))t.person=n;else t.merchant=n}}
  S.sheets=S.sheets.filter(s=>!['who','contacts','contactNew','contactEdit','personpick'].includes(s.n));renderSheets();render()}
const groupChips=(from,id,current)=>`<div class="who">${GROUPS.map(([g,label,icon])=>`<button class="chip ${current===g?'on':''}" data-a="whoGroup" data-g="${g}" data-from="${from}" data-id="${id||''}">${ic(icon)}${g==='friend'?'Friend':g==='merchant'?'Merchant':label}</button>`).join('')}</div>`;
const whoLabel=n=>n?`${esc(n)}${PEOPLE[n]&&PEOPLE[n].g?' · '+groupName(PEOPLE[n].g):''}`:'Choose who';

function installContactSheets(){
  const who=p=>({title:'Who is it?',body:`<p class="mu" style="margin-bottom:12px">Pick a group.</p>`+groupChips(p.from||'add',p.id)});
  SH.who=who;SH.personpick=who;
  const suggestion=p=>{if(p.from!=='review')return'';const st=S.staged.find(x=>x.id===S.review.id);return st&&st.merchant&&!S.alias[aliasKey(st.merchant)]?cleanM(st.merchant):''};
  A.whoGroup=d=>openSheet('contacts',{g:d.g,from:d.from,id:d.id,q:'',sort:'recent',menu:false});
  SH.contacts=p=>{const q=(p.q||'').trim().toLowerCase(),list=sortContacts(contacts().filter(x=>x.g===p.g),p.sort);
    return{title:groupName(p.g),body:`<div class="fx" style="gap:8px"><label class="field fx1" style="margin:0">${ic('search')}<input id="cq" data-in="cq" value="${esc(p.q)}" placeholder="Search" maxlength="40" autocomplete="off"></label><button class="ib" data-a="cSortMenu" aria-label="Sort">${ic('list')}</button></div>`
      +(p.menu?`<div class="who">${SORTS.map(([k,l])=>`<button class="chip ${p.sort===k?'on':''}" data-a="cSort" data-k="${k}">${l}</button>`).join('')}</div>`:'')
      +`<div class="list" style="margin-top:12px">${list.map(x=>`<div class="row crow" data-n="${esc(x.n.toLowerCase())}" ${q&&!x.n.toLowerCase().includes(q)?'hidden':''}><button class="cpick" data-a="cPick" data-n="${esc(x.n)}"><span class="av" style="--c:${COLORS[x.c]}">${esc(x.n[0].toUpperCase())}</span><div class="m"><b>${esc(x.n)}</b><small>${x.used?x.used+(x.used===1?' entry':' entries')+' · '+mt(x.amt):'No entries yet'}</small></div></button><button class="ib" data-a="cEdit" data-n="${esc(x.n)}" aria-label="Edit ${esc(x.n)}">${ic('edit')}</button></div>`).join('')}`
      +`<button class="row" data-a="cAdd"><span class="ci" style="--c:var(--acc)">${ic('plus')}</span><div class="m"><b>Add new</b></div></button></div>`}};
  IN.cq=v=>{const p=topSheet().p,q=v.trim().toLowerCase();p.q=v;document.querySelectorAll('#sheets .crow').forEach(r=>{r.hidden=!!q&&!r.dataset.n.includes(q)})};
  A.cSortMenu=()=>{const p=topSheet().p;p.menu=!p.menu;renderSheets()};
  A.cSort=d=>{const p=topSheet().p;p.sort=d.k;p.menu=false;renderSheets()};
  A.cPick=d=>{const p=topSheet().p,x=contacts().find(c=>c.n===d.n);saveContact(d.n,x&&x.g);pickContact(d.n,p)};
  A.cAdd=()=>{const p=topSheet().p;openSheet('contactNew',{g:p.g,from:p.from,id:p.id,name:(p.q||'').trim()||suggestion(p)})};
  SH.contactNew=p=>({title:'New contact',body:`<label class="field">${ic('user')}<input id="cn" data-in="cn" value="${esc(p.name)}" placeholder="Name" maxlength="40" autocomplete="off"></label><span class="flab">Group</span><div class="who">${GROUPS.map(([g,l])=>`<button class="chip ${p.g===g?'on':''}" data-a="cGroup" data-g="${g}">${l}</button>`).join('')}</div>`,foot:`<button class="btn pri" data-a="cNewSave">Save</button>`});
  A.cNewSave=()=>{const p=topSheet().p;let n=(p.name||'').trim();if(!n){toast('Type a name','alert');return}
    n=contacts().map(c=>c.name||c.n).find(x=>x.toLowerCase()===n.toLowerCase())||n;saveContact(n,p.g);pickContact(n,p)};
  A.cEdit=d=>openSheet('contactEdit',{n:d.n,g:(contacts().find(c=>c.n===d.n)||{}).g||'other',name:d.n});
  SH.contactEdit=p=>({title:'Edit contact',body:`<label class="field">${ic('user')}<input id="cn" data-in="cn" value="${esc(p.name)}" maxlength="40" autocomplete="off"></label><span class="flab">Group</span><div class="who">${GROUPS.map(([g,l])=>`<button class="chip ${p.g===g?'on':''}" data-a="cGroup" data-g="${g}">${l}</button>`).join('')}</div>`,foot:`<div class="btns"><button class="btn" data-a="cDel" style="color:var(--exp)">${ic('trash')}${p.sure?'Tap again to delete':'Delete'}</button><button class="btn pri" data-a="cSave">Save</button></div>`});
  A.cDel=()=>{const p=topSheet().p;if(!p.sure){p.sure=true;renderSheets();return}
    const n=p.n;delete PEOPLE[n];if(!S.gone.includes(n))S.gone.push(n);Object.keys(S.alias).forEach(k=>{if(S.alias[k]===n)delete S.alias[k]});
    if(S.review&&S.review.person===n)S.review.person='';if(S.add){if(S.add.person===n)S.add.person='';if(S.add.who===n)S.add.who=''}
    closeSheet();render();toast('Contact deleted')};
  IN.cn=v=>{topSheet().p.name=v};
  A.cGroup=d=>{topSheet().p.g=d.g;renderSheets()};
  A.cSave=()=>{const p=topSheet().p,n=(p.name||'').trim();if(!n){toast('Type a name','alert');return}
    if(n!==p.n&&contacts().some(c=>c.n===n)){toast('That name is already used','alert');return}
    S.gone=S.gone.filter(x=>x!==n);PEOPLE[n]=Object.assign({c:n.length%12},PEOPLE[p.n],{g:p.g});
    if(n!==p.n){delete PEOPLE[p.n];S.txns.forEach(t=>{if(t.person===p.n)t.person=n;if(t.merchant===p.n)t.merchant=n});Object.keys(S.alias).forEach(k=>{if(S.alias[k]===p.n)S.alias[k]=n});
      if(S.review){if(S.review.person===p.n)S.review.person=n;if(S.review.merchant===p.n)S.review.merchant=n}if(S.add){if(S.add.person===p.n)S.add.person=n;if(S.add.who===p.n)S.add.who=n}}
    closeSheet();render()};

  /* ---------- no sample names anywhere ---------- */
  const ra=resetAdd;resetAdd=k=>{ra(k);S.add.person='';S.add.who=''};
  if(S.add)S.add.person='';
  const sr=startReview;startReview=id=>{sr(id);const st=S.staged.find(x=>x.id===id);if(!st||!S.review)return;
    const known=st.merchant&&S.alias[aliasKey(st.merchant)],g=st.guess||{};S.review.person=known||g.person||'';if(known)S.review.merchant=known;renderSheets()};
  const rk=A.rvKind;A.rvKind=d=>{const p=S.review.person;rk(d);S.review.person=p;renderSheets()};
  const rv=SH.review;SH.review=()=>{const o=rv(),r=S.review,st=r&&S.staged.find(x=>x.id===r.id);if(!st||st.unknown)return o;
    if(r.kind!=='transfer'){const n=r.person||r.merchant;
      o.body=o.body.replace('<span class="flab">Details, tap to change</span>',()=>`<span class="flab">Who is it?${n?' '+whoLabel(n):''}</span>`+groupChips('review','',n&&PEOPLE[n]?PEOPLE[n].g:'')+'<span class="flab">Details, tap to change</span>')}
    o.body=o.body.replace(/(data-s="personpick" data-from="review">[\s\S]*?<span>)[^<]*(<\/span>)/,(m,a,b)=>a+(r.person?esc(r.person):'Choose who')+b);return o};
  const rc=A.rvConfirm;A.rvConfirm=()=>{const r=S.review;if(['receive','repay'].includes(r.kind)&&!r.person){toast('Choose who it is','alert');return}rc()};
  const av=addView;addView=()=>{const d=frag(av()),a=S.add,debt=['lend','borrow','receive','repay'].includes(a.kind);
    const pb=d.querySelector('[data-s="personpick"] span');if(pb&&!a.person)pb.textContent='Choose who';
    const cat=d.querySelector('[data-s="catpick"]');
    if(!debt&&a.kind!=='transfer'&&cat)cat.insertAdjacentHTML('afterend',`<button class="pillb" data-a="sheet" data-s="who" data-from="add">${ic('user')}<span>${a.who?esc(a.who):'Who (optional)'}</span></button>`);
    return d.innerHTML};
  const sv=A.save;A.save=()=>{const a=S.add,debt=['lend','borrow','receive','repay'].includes(a.kind);
    if(debt&&!a.person&&evalExpr(a.expr)){toast('Choose who it is','alert');openSheet('who',{from:'add'});return}
    const who=a.who,old=new Set(S.txns);sv();const t=S.txns.find(x=>!old.has(x));if(t&&who&&!debt){t.merchant=who;render()}};
  const tx=SH.txn;SH.txn=p=>{const o=tx(p),t=S.txns.find(x=>x.id===p.id);
    if(t&&t.kind!=='transfer')o.body+=`<button class="btn" style="margin-top:10px" data-a="sheet" data-s="who" data-from="txn" data-id="${t.id}">${ic('user')}${nameOf(t)?'Change name':'Add a name'}</button>`;return o}}

/* ---------- notifications follow what has actually been dealt with ---------- */
let hadStaged=false;
function syncNotifs(){
  const pending=S.staged.filter(x=>!S.smsSeen.includes(x.id)).length,i=S.notifLog.findIndex(n=>n.k==='sms');
  const one=i>=0?S.notifLog[i]:{k:'sms',ic:'sms',c:'var(--info)',ago:'now',r:0};
  S.notifLog=S.notifLog.filter(n=>n.k!=='sms');
  if(pending){one.t=pending+(pending===1?' bank message':' bank messages')+' to review';one.b='Nothing is added until you confirm.';S.notifLog.splice(Math.max(0,i),0,one)}
  if(!S.staged.length&&hadStaged){const b=$('.banner');if(b&&/review/i.test(b.textContent))b.remove();
    if(Native.p&&Native.p.clearNotifications)Native.p.clearNotifications().catch(()=>{})}
  hadStaged=S.staged.length>0}
function installNotifState(){
  const nt=notify;notify=o=>{o.k=o.k||'info';if(o.k==='sms')S.smsSeen=[];nt(o);syncNotifs()};
  const rd=render;render=f=>{if(!S.locked)syncNotifs();return rd(f)};
  const sh=SH.notifs;SH.notifs=()=>{syncNotifs();return sh()};
  const tap=A.notifTap;A.notifTap=d=>{const n=S.notifLog[+d.i];if(!n)return;
    /* Looking at a bank message is not dealing with it: the notification stays until you add or dismiss. */
    if(n.k==='sms'){S.sheets=[];renderSheets();if(S.staged.length&&!S.locked)A.reviewNext();return}
    const page={budget:'budgets',udhar:'udhar',goal:'goals',bill:'bills'}[n.k];tap(d);if(page){S.sheets=[];renderSheets();goMore(page)}}}

function installContacts(){installContactSheets();installNotifState()}
