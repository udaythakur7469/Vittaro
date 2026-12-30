/* Fixes for the real app. Demo mode never calls installFixes(), so the frozen demo stays the same. */
function lastBackupText(){const b=S.backups[0];return b?'last backup '+(b.d===TODAY?'today':fdate(b.d))+' '+b.t:'no backup yet'}
const val=id=>(($('#'+id)||{}).value||'').trim();
const day28=v=>Math.min(28,Math.max(1,parseInt(v,10)||1));
const firstPay=()=>(ACCTS.find(a=>a.type==='bank')||ACCTS.find(a=>a.type!=='card')||ACCTS[0]||{}).id||'';
const payId=id=>ACCTS.some(a=>a.id===id)?id:firstPay();
const fld=(icn,id,ph,v,extra)=>`<label class="field">${ic(icn)}<input id="${id}" placeholder="${ph}" value="${esc(v==null?'':v)}" autocomplete="off" ${extra||''}></label>`;
const lab=(t,h)=>`<span class="flab">${t}</span>${h}`;
const pick=(id,cur,list)=>`<label class="field">${ic('bank')}<select id="${id}" style="flex:1;background:transparent;color:inherit;border:0;font:inherit">${list.map(a=>`<option value="${esc(a[0])}" ${a[0]===cur?'selected':''}>${esc(a[1])}</option>`).join('')}</select></label>`;
const acctPick=(id,cur,noCard)=>pick(id,cur,ACCTS.filter(a=>!noCard||a.type!=='card').map(a=>[a.id,a.name]));
const saveBtn=(a,data,t)=>`<button class="btn pri" data-a="${a}" ${data||''}>${t||'Save'}</button>`;
const delBtn=(a,data)=>`<button class="btn dng" data-a="${a}" ${data||''}>${ic('trash')}Delete</button>`;

/* ---------- recurring entries are added on their day ---------- */
function postRecurring(){
  if(S.locked||S.setup)return 0;const made=[];
  BILLS.forEach(b=>{
    if(!b.since)b.since=addDays(TODAY,1);            /* bills made by older versions: never backfill */
    const acc=payId(b.acct);if(!b.on||!b.auto||!acc)return;
    const s=D(b.since);
    for(let i=0;i<36;i++){
      const ds=iso(new Date(s.getFullYear(),s.getMonth()+i,b.day));
      if(ds>TODAY)break;if(ds<b.since||S.paid[b.id+ds])continue;
      S.paid[b.id+ds]=1;
      const t={id:newTid(),kind:'expense',date:ds,time:'09:00',cat:b.cat,sub:b.sub,merchant:b.name.split(' · ')[0],amt:b.amt,cur:'INR',acct:acc,tags:[],src:'manual',recurring:true,nw:catOf(b.cat).need?'need':'want',note:''};
      S.txns.unshift(t);made.push(t);
    }
  });
  if(made.length){sortTx();render();
    if(S.notifSet.recur)notify({k:'recur',ic:'repeat',c:'var(--info)',t:made.length===1?made[0].merchant+' added':made.length+' recurring entries added',b:'Added to your ledger. You can edit them in Activity.'});
    made.forEach(checkAlerts)}
  return made.length}

const askNotify=async()=>!Native.p||!Native.p.requestNotifications?true:(await Native.p.requestNotifications()).granted;
function installFixes(){
/* ---------- bills ---------- */
const billBody=b=>fld('edit','bn','Name, for example Water bill',b.name,'maxlength="28"')+fld('rupee','ba','Amount',b.amt?b.amt/100:'','inputmode="decimal"')+lab('Day of month (1 to 28)',fld('cal','bd','Day',b.day||10,'inputmode="numeric"'))+lab('Pays from',acctPick('bc',payId(b.acct)))+lab('Category',pick('bk',b.cat||'bills',CATS.map(c=>[c.id,c.name])));
SH.addBill=()=>({title:'New recurring entry',body:billBody({}),foot:saveBtn('saveBill')});
SH.billEdit=p=>{const b=BILLS.find(x=>x.id===p.id);return{title:'Edit recurring entry',body:billBody(b),foot:`<div class="btns">${delBtn('billDel',`data-id="${b.id}"`)}${saveBtn('saveBill',`data-id="${b.id}"`)}</div>`}};
A.saveBill=d=>{const n=val('bn'),a=parseFloat(val('ba'));if(!n||!(a>0)){toast('Add a name and amount','alert');return}
  if(!ACCTS.length){toast('Add an account first','alert');return}
  let b=d&&d.id&&BILLS.find(x=>x.id===d.id);const day=day28(val('bd')),cat=val('bk'),c=catOf(cat);
  if(!b){b={id:'b'+Date.now(),ic:'repeat',auto:true,on:true,since:TODAY};BILLS.push(b)}
  else if(b.day!==day)b.since=addDays(TODAY,1);
  Object.assign(b,{name:n,amt:Math.round(a*100),day,acct:val('bc'),cat,sub:b.cat===cat&&b.sub?b.sub:c.subs[0]});
  closeSheet();render();toast('Recurring entry saved');postRecurring()};
A.billDel=d=>confirmDo('Delete this recurring entry?','Entries already added stay in Activity.',()=>{const i=BILLS.findIndex(x=>x.id===d.id);if(i>=0)BILLS.splice(i,1)});
A.billOn=d=>{const b=BILLS.find(x=>x.id===d.id);b.on=!b.on;if(b.on)b.since=TODAY;render();postRecurring()};
const pbills=PG.bills;PG.bills=()=>{let h=pbills().replace('are added for you on the day.','are added on their day, or the next time you open Vittaro after it.');
  if(BILLS.length)h+=`<span class="flab">Edit</span><div class="list">${BILLS.map(b=>srow('edit','var(--acc)',esc(b.name),'',ic('chev','mu'),'sheet',`data-s="billEdit" data-id="${b.id}"`)).join('')}</div>`;return h};
const sbill=SH.bill;SH.bill=p=>{const r=sbill(p),u=upcoming(60).find(x=>x.key===p.k);if(!u)return r;
  const from=payId(u.card?'':u.acct);if(!from)return r;
  if(u.card){r.body=r.body.replace(/<div class="kv"><span>Pays from<\/span><b>[\s\S]*?<\/b><\/div>/,'')+lab('Pay from',acctPick('pf',from,true));r.foot=r.foot.replace('Pay full bill from HDFC Savings','Pay full bill')}
  return r};
A.payBill=d=>{const u=upcoming(60).find(x=>x.key===d.k);if(!u)return;const from=u.card?val('pf'):payId(u.acct);
  if(!from||from===u.acct){toast('Add a bank or cash account to pay from','alert');return}
  S.paid[u.key]=1;const b=u.bill,base={id:newTid(),date:TODAY,time:NOWTIME,acct:from,amt:u.amt,cur:'INR',tags:[],src:'manual'};
  S.txns.unshift(u.card?Object.assign(base,{kind:'transfer',to:u.acct,note:'Credit card bill'}):Object.assign(base,{kind:'expense',cat:b.cat,sub:b.sub,merchant:b.name.split(' · ')[0],recurring:true,nw:catOf(b.cat).need?'need':'want',note:''}));
  sortTx();closeSheet();render();toast(u.card?'Card bill paid':'Added '+u.name.split(' · ')[0])};

/* ---------- add screen: person required, repeat creates a bill ---------- */
const isU=k=>['lend','borrow','receive','repay'].includes(k);
const av=addView;addView=()=>{const h=av();return S.add&&isU(S.add.kind)&&!S.add.person?h.replace(/(data-s="personpick">[\s\S]*?<span>)<\/span>/,'$1Choose person</span>'):h};
const save=A.save;A.save=()=>{const a=S.add,k=a.kind;
  if(evalExpr(a.expr)&&isU(k)&&!a.person){toast('Choose a person','alert');openSheet('personpick',{from:'add'});return}
  const rec=a.recur&&k==='expense',file=a.receipt,n=S.txns.length,ids=new Set(S.txns.map(t=>t.id));save();
  if(S.txns.length===n)return;const t=S.txns.find(x=>!ids.has(x.id));
  if(k!=='expense')t.recurring=false;
  if(file){S.receipts[t.id]=file}
  if(rec){const day=Math.min(28,D(t.date).getDate()),id='b'+Date.now();
    BILLS.push({id,name:t.note||t.sub||catOf(t.cat).name,amt:t.amt,day,acct:t.acct,cat:t.cat,sub:t.sub||catOf(t.cat).subs[0],ic:'repeat',auto:true,on:true,since:addDays(t.date>TODAY?t.date:TODAY,1)});
    S.paid[id+t.date.slice(0,8)+String(day).padStart(2,'0')]=1}
  render()};
const rvc=A.rvConfirm;A.rvConfirm=()=>{const r=S.review;if(r&&isU(r.kind)&&!r.person){toast('Choose a person','alert');openSheet('personpick',{from:'review'});return}rvc()};

/* ---------- receipts: a photo, shrunk, saved inside the encrypted data ---------- */
const more=SH.addmore;SH.addmore=()=>{const r=more(),a=S.add;
  r.body=r.body.replace(/<div class="list" style="margin-top:16px">[\s\S]*$/,
    (a.kind==='expense'?`<div class="list" style="margin-top:16px">${srow('repeat','var(--acc)','Repeat every month','Adds it under Bills and recurring',toggle(a.recur,'aRecur'))}</div>`:'')+
    lab('Receipt photo',`<label class="field">${ic('clip')}<input id="rcp" type="file" accept="image/*" data-in="rcp"></label>`)+(a.receipt?`<p class="tiny">Photo attached.</p><button class="btn" data-a="rcpDel">Remove photo</button>`:''));return r};
IN.rcp=()=>{const f=$('#rcp').files[0];if(!f)return;const url=URL.createObjectURL(f),img=new Image();
  img.onload=()=>{const k=Math.min(1,1280/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
    S.add.receipt=c.toDataURL('image/jpeg',.7);S.add.attach=true;renderSheets();render()};
  img.onerror=()=>{URL.revokeObjectURL(url);toast('Could not read that photo','alert')};img.src=url};
A.rcpDel=()=>{S.add.receipt='';S.add.attach=false;renderSheets();render()};

/* ---------- entry details: edit, delete with confirmation ---------- */
const stx=SH.txn;SH.txn=p=>{const r=stx(p),t=S.txns.find(x=>x.id===p.id);if(!t)return r;
  r.body=r.body.replace(/<div class="fx" style="margin-top:4px;color:var\(--tx2\)">[\s\S]*?<\/span><\/div>$/,'')+
    (S.receipts[t.id]?lab('Receipt',`<img src="${esc(S.receipts[t.id])}" alt="Receipt" style="width:100%;border-radius:14px">`):'')+
    `<button class="btn" style="margin-top:10px" data-a="sheet" data-s="txnEdit" data-id="${t.id}">${ic('edit')}Edit entry</button>`;return r};
SH.txnEdit=p=>{const t=S.txns.find(x=>x.id===p.id);return{title:'Edit entry',body:
  lab('Amount (₹)',fld('rupee','ea','Amount',t.amt/100,'inputmode="decimal"'))+lab('Date',fld('cal','ed','Date',t.date,`type="date" max="${TODAY}"`))+lab('Time',fld('clock','et','Time',t.time,'type="time"'))+
  lab(t.kind==='transfer'?'From':'Account',acctPick('ec',t.acct))+(t.kind==='transfer'?lab('To',acctPick('eo',t.to)):'')+
  (t.person!==undefined&&isU(t.kind)?lab('Person',pick('ep',t.person,Object.keys(PEOPLE).map(n=>[n,n]))):'')+lab('Note',fld('edit','en','Note',t.note)),
  foot:saveBtn('txnSave',`data-id="${t.id}"`)}};
A.txnSave=d=>{const t=S.txns.find(x=>x.id===d.id),a=Math.round(parseFloat(val('ea'))*100),date=val('ed');
  if(!(a>0)){toast('Enter an amount','alert');return}if(!date||date>TODAY){toast('Pick a date up to today','alert');return}
  if(t.kind==='transfer'&&val('ec')===val('eo')){toast('Choose two different accounts','alert');return}
  if(a!==t.amt){t.cur='INR';delete t.orig}
  Object.assign(t,{amt:a,date,time:val('et')||t.time,acct:val('ec'),note:val('en')});if(t.kind==='transfer')t.to=val('eo');if(isU(t.kind)&&val('ep'))t.person=val('ep');
  sortTx();closeSheet();render();toast('Entry updated')};
A.delTxn=d=>confirmDo('Delete this entry?','This cannot be undone.',()=>{const i=S.txns.findIndex(x=>x.id===d.id);if(i>=0)S.txns.splice(i,1);delete S.receipts[d.id];S.sheets=S.sheets.filter(x=>x.n!=='txn')});

/* ---------- accounts ---------- */
const cardFields=a=>lab('Credit limit (₹)',fld('rupee','al','Limit',a.limit?a.limit/100:'','inputmode="decimal"'))+lab('Bill day (1 to 28)',fld('cal','ab','Bill day',a.bill||1,'inputmode="numeric"'))+lab('Due day (1 to 28)',fld('cal','au','Due day',a.due||10,'inputmode="numeric"'));
const sadd=SH.addAcct;SH.addAcct=()=>{const r=sadd();if(S._nt==='card')r.body+=cardFields({});return r};
const ntype=A.ntype;A.ntype=d=>{const n=val('an'),o=val('ao');ntype(d);if($('#an'))$('#an').value=n;if($('#ao'))$('#ao').value=o};
const sav=A.saveAcct;A.saveAcct=()=>{const card=S._nt==='card',lim=parseFloat(val('al')),b=val('ab'),u=val('au');
  if(card&&!(lim>0)){toast('Enter the card limit','alert');return}const n=ACCTS.length;sav();
  if(card&&ACCTS.length>n){Object.assign(ACCTS[n],{limit:Math.round(lim*100),bill:day28(b),due:day28(u)});render()}};
const sacct=SH.acct;SH.acct=p=>{const r=sacct(p);r.body+=`<button class="btn" style="margin-top:10px" data-a="sheet" data-s="acctEdit" data-id="${p.id}">${ic('edit')}Edit account</button>`;return r};
SH.acctEdit=p=>{const a=acct(p.id),b=bal(a.id);return{title:'Edit account',body:lab('Name',fld('edit','an','Name',a.name,'maxlength="26"'))+lab(a.type==='card'?'Outstanding now (₹)':'Balance now (₹)',fld('rupee','ao','Balance',(a.type==='card'?-b:b)/100,'inputmode="decimal"'))+(a.type==='card'?cardFields(a):''),
  foot:`<div class="btns">${delBtn('acctDel',`data-id="${a.id}"`)}${saveBtn('acctSave',`data-id="${a.id}"`)}</div>`}};
A.acctSave=d=>{const a=acct(d.id),n=val('an'),v=parseFloat(val('ao'));if(!n||!isFinite(v)){toast('Enter a name and balance','alert');return}
  if(a.type==='card'){const l=parseFloat(val('al'));if(!(l>0)){toast('Enter the card limit','alert');return}Object.assign(a,{limit:Math.round(l*100),bill:day28(val('ab')),due:day28(val('au'))})}
  const want=Math.round(v*100)*(a.type==='card'?-1:1);a.open+=want-bal(a.id);a.name=n;closeSheet();render();toast('Account updated')};
A.acctDel=d=>{if(S.txns.some(t=>t.acct===d.id||t.to===d.id)||BILLS.some(b=>b.acct===d.id)){toast('Move or delete its entries and bills first','alert');return}
  confirmDo('Delete this account?','It has no entries or bills.',()=>{const i=ACCTS.findIndex(a=>a.id===d.id);if(i>=0)ACCTS.splice(i,1);S.sheets=[];resetAdd()})};

/* ---------- goals ---------- */
const pg=PG.goals;PG.goals=()=>pg()+(S.goals.length?`<span class="flab">Edit</span><div class="list">${S.goals.map(g=>srow('edit','var(--inc)',esc(g.name),'',ic('chev','mu'),'sheet',`data-s="goalEdit" data-id="${g.id}"`)).join('')}</div>`:'');
SH.goalEdit=p=>{const g=S.goals.find(x=>x.id===p.id);return{title:'Edit goal',body:lab('Name',fld('edit','gn','Name',g.name,'maxlength="28"'))+lab('Target (₹)',fld('rupee','gt','Target',g.target/100,'inputmode="decimal"'))+lab('Saved so far (₹)',fld('rupee','gs','Saved',g.saved/100,'inputmode="decimal"'))+lab('Aiming for',fld('cal','gb','For example Mar 2027',g.by,'maxlength="20"')),
  foot:`<div class="btns">${delBtn('goalDel',`data-id="${g.id}"`)}${saveBtn('goalSave',`data-id="${g.id}"`)}</div>`}};
A.goalSave=d=>{const g=S.goals.find(x=>x.id===d.id),n=val('gn'),t=parseFloat(val('gt')),s=parseFloat(val('gs'));if(!n||!(t>0)||!(s>=0)){toast('Check the name and amounts','alert');return}
  Object.assign(g,{name:n,target:Math.round(t*100),saved:Math.min(Math.round(s*100),Math.round(t*100)),by:val('gb')||'No date'});closeSheet();render();toast('Goal updated')};
A.goalDel=d=>confirmDo('Delete this goal?','Your account balances do not change.',()=>{S.goals=S.goals.filter(x=>x.id!==d.id)});

/* ---------- lent and borrowed ---------- */
const su=SH.udhar;SH.udhar=p=>{const r=su(p),u=udharList().find(x=>x.n===p.n);if(!u)return r;
  if(u.get)r.body+=lab('Amount to settle (₹)',fld('rupee','sa','Amount',Math.abs(u.get)/100,'inputmode="decimal"'))+lab(u.get<0?'Pay from':'Receive into',acctPick('sc',firstPay()));
  r.body+=`<button class="btn" style="margin-top:10px" data-a="sheet" data-s="person" data-n="${esc(u.n)}">${ic('edit')}Edit person</button>`;
  if(u.get)r.foot=`<div class="btns"><button class="btn" data-a="udharRemind" data-n="${esc(u.n)}">${ic('bell')}Remind</button><button class="btn pri" data-a="udharSettle" data-n="${esc(u.n)}">Record</button></div>`;return r};
A.udharSettle=d=>{const u=udharList().find(x=>x.n===d.n),due=Math.abs(u.get),v=Math.round(parseFloat(val('sa'))*100),acc=val('sc');
  if(!acc){toast('Add an account first','alert');return}if(!(v>0)||v>due){toast('Enter up to '+mt(due),'alert');return}
  S.txns.unshift({id:newTid(),kind:u.get<0?'repay':'receive',date:TODAY,time:NOWTIME,person:d.n,amt:v,cur:'INR',acct:acc,tags:[],src:'manual',note:v===due?'Settled':'Part payment'});sortTx();closeSheet();render();
  if(v===due){confetti();toast(d.n+' is all settled')}else toast(mt(v)+' recorded')};
A.udharRemind=d=>{const u=udharList().find(x=>x.n===d.n),text=u.get>0?`Hi ${d.n}, a gentle reminder about ${mt(u.get)}. Thank you!`:`Hi ${d.n}, I still owe you ${mt(-u.get)} and have not forgotten.`;
  const no=()=>openSheet('msg',{text});try{navigator.clipboard.writeText(text).then(()=>toast('Message copied'),no)}catch(e){no()}};
SH.msg=p=>({title:'Copy this message',body:`<div class="raw" style="user-select:text">${esc(p.text)}</div>`});
SH.person=p=>({title:'Edit person',body:fld('user','pn','Name',p.n,'maxlength="20"'),foot:`<div class="btns">${delBtn('personDel',`data-n="${esc(p.n)}"`)}${saveBtn('personSave',`data-n="${esc(p.n)}"`)}</div>`});
A.personSave=d=>{const n=val('pn');if(!n)return;if(n!==d.n&&PEOPLE[n]){toast('That name is already used','alert');return}
  PEOPLE[n]=PEOPLE[d.n]||{c:0};if(n!==d.n){delete PEOPLE[d.n];S.txns.forEach(t=>{if(t.person===d.n)t.person=n})}S.sheets=[];resetAdd();render();toast('Saved')};
A.personDel=d=>{if(S.txns.some(t=>t.person===d.n)){toast('Delete their entries first','alert');return}confirmDo('Delete this person?','They have no entries.',()=>{delete PEOPLE[d.n];S.sheets=[];resetAdd()})};
const np=A.newPerson;A.newPerson=d=>{const n=val('newp'),same=Object.keys(PEOPLE).find(x=>x.toLowerCase()===n.toLowerCase());if(same){A.setPerson({n:same,from:d.from});return}np(d)};

/* ---------- home with no budget, and no made-up insights ---------- */
const hv=homeView;homeView=()=>{let h=hv();if(!S.budgets.total)h=h.replace(/<div class="hero">[\s\S]*?<div class="mini">/,`<div class="hero"><div class="lbl">No budget set</div><div class="mut">Set a monthly budget to see what is safe to spend each day.</div><button class="btn pri" style="margin-top:14px" data-a="goMore" data-p="budgets">Set a budget</button><div class="mini">`);
  if(!leaks(snapshot().P).n&&!subsFound().length)h=h.replace(/<div class="sec"><h3>Noticed for you[\s\S]*?(?=<div class="sec"><h3>Goals)/,'');return h};

/* ---------- ask for the lock again before backups and exports ---------- */
const guard=fn=>d=>{if(!S.security.reask||!APP.meta){fn(d);return}const w=topSheet();openSheet('auth');A.authGo=async()=>{const v=val('au2');if(!v)return;
  if(!(await verifySecret(v))){toast('Wrong '+(LOCK.type==='pw'?'password':'PIN'),'alert');return}closeSheet();fn(d)}};
SH.auth=()=>({title:'Confirm it is you',body:fld('key','au2',LOCK.type==='pw'?'Password':'PIN','',`type="password" ${LOCK.type==='pw'?'':'inputmode="numeric"'}`),foot:saveBtn('authGo','','Continue')});
A.backupNow=guard(A.backupNow);
const ex=A.exportX;A.exportX=guard(d=>{if(d.f==='CSV'){S.sheets=[];renderSheets();FileIO.save('Vittaro-entries-'+stampName()+'.csv',buildCsv(),'text/csv').then(()=>toast('Saved the CSV file','download'),()=>toast('The CSV was not saved','alert'));return}ex(d)});

/* ---------- change PIN or password ---------- */
SH.changeLock=()=>{const t=S._ct||LOCK.type;const num=t==='pw'?'':'inputmode="numeric"';return{title:'Change your lock',body:
  `<div class="seg">${[['pin4','4 digits'],['pin6','6 digits'],['pw','Password']].map(x=>`<button class="${t===x[0]?'on':''}" data-a="lockType" data-t="${x[0]}">${x[1]}</button>`).join('')}</div>`+
  lab('Current',fld('key','c0','Current PIN or password','','type="password"'))+lab('New',fld('lock','c1','New','',`type="password" ${num}`))+lab('Repeat new',fld('lock','c2','Repeat','',`type="password" ${num}`)),foot:saveBtn('lockSave','','Change')}};
A.lockType=d=>{S._ct=d.t;renderSheets()};
A.lockSave=async()=>{const t=S._ct||LOCK.type,o=val('c0'),n=(($('#c1')||{}).value||''),r=(($('#c2')||{}).value||'');
  const ok=t==='pw'?n.length>=8:new RegExp('^\\d{'+(t==='pin6'?6:4)+'}$').test(n);
  if(!ok){toast(t==='pw'?'Use 8 or more characters':'Use exactly '+(t==='pin6'?6:4)+' digits','alert');return}
  if(n!==r){toast('They do not match','alert');return}
  if(!(await verifySecret(o))){toast('The current one is wrong','alert');return}
  APP.meta=await Vault.setSecret(APP.meta,APP.session,n,null);LOCK.type=t;LOCK.len=t==='pin6'?6:4;S._ct='';
  S.security.lockType=t==='pw'?'Password':t==='pin6'?'PIN (6 digits)':'PIN (4 digits)';APP.meta.pol=polFromState();await Store.setMeta(APP.meta);
  closeSheet();render();toast('Your lock is changed','shield')};
const sec=PG.security;PG.security=()=>sec().replace('data-a="toast" data-m="In the real app this asks for your current PIN first"','data-a="sheet" data-s="changeLock"').replace(/<button class="btn" data-a="demo" data-k="setup">[\s\S]*?<\/button>/,'');

/* ---------- teach rules: export and import ---------- */
const exs=SH.export;SH.export=()=>{const r=exs();r.foot=r.foot.replace('data-a="toast" data-m="Saved vittaro-rules.json"','data-a="rulesSave"');return r};
A.rulesSave=()=>{const j=JSON.stringify({version:1,banks:S.customBanks,merchants:S.rules.map(r=>({match:r.m,category:r.cat,sub:r.sub}))},null,2);
  closeSheet();FileIO.save('vittaro-rules.json',j,'application/json').then(()=>toast('Saved the rules file','download'),()=>toast('The file was not saved','alert'))};
const rules=PG.rules;PG.rules=()=>rules().replace('data-a="toast" data-m="Pick a rules file to import"','data-a="sheet" data-s="rulesIn"');
SH.rulesIn=()=>({title:'Import rules',body:`<label class="field">${ic('file')}<input id="rif" type="file" accept=".json,application/json"></label>`,foot:saveBtn('rulesLoad','','Import')});
A.rulesLoad=async()=>{const f=$('#rif').files[0];if(!f){toast('Choose a file','alert');return}
  try{const j=JSON.parse(await f.text());if(j.version!==1||!Array.isArray(j.merchants)||!Array.isArray(j.banks))throw 0;let n=0;
    j.merchants.forEach(m=>{const k=String(m.match||'').toUpperCase().slice(0,60);if(!k||!CATS.some(c=>c.id===m.category)||S.rules.some(r=>r.m===k))return;S.rules.push({m:k,cat:m.category,sub:String(m.sub||''),n:0});n++});
    j.banks.forEach(b=>{b=String(b).slice(0,30);if(b&&!S.customBanks.includes(b))S.customBanks.push(b)});closeSheet();render();toast(n+' merchant rules imported')}
  catch(e){toast('That is not a Vittaro rules file','alert')}};

/* ---------- test notification ---------- */
A.testNotif=()=>{const t='Test notification',b='Notifications from Vittaro are working.';notify({k:'test',ic:'bell',c:'var(--acc)',t,b});
  if(!Native.p||!Native.p.notifyNow)return;
  const blocked=()=>toast('Allow notifications for Vittaro in Android settings','alert');
  askNotify().then(ok=>ok?Native.p.notifyNow({id:remHash('test'+Date.now()),title:t,body:b}):blocked()).catch(blocked)};

let asked=false;
const ub=unlock;unlock=function(){ub();setTimeout(postRecurring,600)};
let seen='';setInterval(()=>{if(!S.locked&&!S.setup&&!asked){asked=true;askNotify().catch(()=>{})}
  if(!S.locked&&!S.setup&&seen!==TODAY){seen=TODAY;postRecurring()}},15000);
}
function confirmDo(title,text,fn){A.confirmYes=()=>{closeSheet();fn();
  S.sheets=S.sheets.filter(x=>!['txn','txnEdit','billEdit','goalEdit','acctEdit','person'].includes(x.n));renderSheets();render();toast('Deleted','trash')};openSheet('confirm',{title,text})}
SH.confirm=p=>({title:p.title,body:`<p class="mu">${p.text}</p>`,foot:`<div class="btns"><button class="btn" data-a="closeSheet">Cancel</button><button class="btn dng" data-a="confirmYes">Delete</button></div>`});
