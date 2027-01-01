/* ============ toasts, banners, confetti ============ */
function toast(m,icn){const n=document.createElement('div');n.className='toast';n.setAttribute('role','status');n.innerHTML=ic(icn||'check')+'<span>'+esc(m)+'</span>';$('#layer').appendChild(n);setTimeout(()=>n.remove(),2900)}
function notify(o){const old=$('.banner');if(old)old.remove();const n=document.createElement('button');n.className='banner';n.innerHTML=`<span class="ci" style="--c:${o.c||'var(--acc)'}">${ic(o.ic||'bell')}</span><div style="flex:1;min-width:0"><div class="bt"><b>${esc(o.t)}</b><span class="now">Vittaro · now</span></div><small>${esc(o.b)}</small></div>`;
  n.onclick=()=>{n.remove();o.tap&&o.tap()};$('#layer').appendChild(n);setTimeout(()=>{n.classList.add('out');setTimeout(()=>n.remove(),400)},5200);
  S.notifLog.unshift({k:o.k||'sms',ic:o.ic||'bell',c:o.c||'var(--acc)',t:o.t,b:o.b,ago:'now',r:0})}
function confetti(){const w=document.createElement('div');w.className='cf';let h='';for(let i=0;i<34;i++){const a=Math.random()*Math.PI*2,r=90+Math.random()*190;h+=`<i style="--c:${COLORS[i%COLORS.length]};--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r+120}px;--r:${Math.random()*720-360}deg;animation-delay:${Math.random()*.12}s"></i>`}w.innerHTML=h;$('#phone').appendChild(w);setTimeout(()=>w.remove(),1800)}
function vib(){try{navigator.vibrate&&navigator.vibrate(8)}catch(_){}}

/* ============ rendering ============ */
function viewHtml(){const t=S.tab,st=S.nav[t];if(st&&st.length)return PG[st[st.length-1].p]();return t==='home'?homeView():t==='txns'?txnsView():t==='add'?addView():t==='analytics'?analyticsView():moreView()}
function render(fresh){const host=$('#view'),old=$('.view',host),st=old&&!fresh?old.scrollTop:0;
  host.innerHTML=`<div class="view ${fresh?'':'noanim'}">${viewHtml()}</div>`;const v=$('.view',host);if(st)v.scrollTop=st;
  $('#tabbar').innerHTML=['home','txns'].map(t=>tabBtn(t)).join('')+`<div><button class="fab ${S.tab==='add'?'on':''}" data-a="tab" data-t="add" aria-label="Add entry">${ic('plus')}</button></div>`+['analytics','more'].map(t=>tabBtn(t)).join('');
  renderSheets()}
function tabBtn(t){const m={home:['home','Home'],txns:['list','Activity'],analytics:['chart','Insights'],more:['grid','More']}[t];return `<button class="tab ${S.tab===t?'on':''}" data-a="tab" data-t="${t}" aria-label="${m[1]}">${ic(m[0])}<span>${m[1]}</span></button>`}
function applyTheme(){if(S.theme==='system')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=S.theme}
function sortTx(){S.txns.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))}
function newTid(){S._tid=(S._tid||5000)+1;return 'n'+S._tid}
function checkAlerts(t){if(t.kind!=='expense')return;const b=S.budgets.cats[t.cat],c=catOf(t.cat);
  if(b){const v=snapshot().cat[t.cat]||0,pb=(v-t.amt)/b,pa=v/b;
    if(pb<1&&pa>=1&&S.budgets.alert100&&S.notifSet.budget)return notify({k:'budget',ic:'target',c:'var(--exp)',t:c.name+' budget is used up',b:mt(v)+' of '+mt(b)+'. Over by '+mt(v-b)+'.',tap:()=>goMore('budgets')});
    if(pb<.8&&pa>=.8&&S.budgets.alert80&&S.notifSet.budget)return notify({k:'budget',ic:'target',c:'var(--warn)',t:c.name+' budget at '+Math.round(pa*100)+'%',b:mt(b-v)+' left for '+snapshot().daysLeft+' days.',tap:()=>goMore('budgets')})}
  const prior=S.txns.filter(x=>x.cat===t.cat&&x.kind==='expense'&&!x.recurring&&x.id!==t.id&&x.date>=addDays(TODAY,-90)),avg=prior.length?sum(prior,x=>x.amt)/prior.length:0;
  if(avg&&t.amt>avg*3&&t.amt>100000&&S.notifSet.unusual)notify({k:'unusual',ic:'alert',c:'var(--exp)',t:'Unusual spending',b:mt(t.amt)+' on '+c.name+' is '+(t.amt/avg).toFixed(1)+'× your usual.'})}

/* ============ actions ============ */
const A={},IN={};
const goMore=p=>{if(HUBP.includes(p)){goHub(p);return}S.sheets=[];S.tab='more';S.nav.more=[{p}];render(true);renderSheets()};
A.closeSheet=()=>closeSheet();
A.sheet=d=>openSheet(d.s,Object.assign({},d));
A.tab=d=>{S.sheets=[];if(S.nav[d.t])S.nav[d.t]=[];S.tab=d.t;if(d.t==='add'&&!S.add)resetAdd();render(true);renderSheets();$('#view').firstChild.scrollTop=0};
A.back=()=>{S.nav[S.tab].pop();render(true)};
A.goMore=d=>goMore(d.p);A.hub=()=>goHub('hub');
A.hide=()=>{S.hide=!S.hide;render();toast(S.hide?'Amounts hidden':'Amounts visible',S.hide?'eyeoff':'eye')};
A.toast=d=>toast(d.m);
A.txn=d=>openSheet('txn',{id:d.id});
A.billSheet=d=>openSheet('bill',{k:d.k});
A.toggleF=()=>{S.f.open=!S.f.open;render()};
A.fkind=d=>{S.f.kind=d.k;render()};A.facct=d=>{S.f.acct=d.k;render()};
A.day=d=>openSheet('day',{d:d.d});
A.antab=d=>{S.an.tab=d.k;render(true)};
A.prefT=d=>{S.pref[d.k]=!S.pref[d.k];render()};
A.exportX=d=>{const f=d.f;S.sheets=[];renderSheets();toast(f==='PDF'?'Saved vittaro-report.pdf':'Saved vittaro-entries.csv','download')};
IN.q=v=>{S.f.q=v;const l=filteredTxns();const n=$('#txlist');if(n)n.innerHTML=txnListHtml(l);const s=$('.hdr .s');if(s)s.textContent=l.length+' of '+S.txns.length+' entries'};
A.akind=d=>{S.add.kind=d.k;if(['income','refund'].includes(d.k)||d.k==='expense'){S.add.cat=null;S.add.sub=null}render()};
A.key=d=>{vib();const k=d.k,a=S.add,ops='+−×÷';
  if(k==='bk')a.expr=a.expr.slice(0,-1);
  else if(ops.includes(k)){if(!a.expr)return;if(ops.includes(a.expr.slice(-1)))a.expr=a.expr.slice(0,-1);a.expr+=k}
  else if(k==='.'){const last=a.expr.split(/[+−×÷]/).pop();if(last.includes('.'))return;a.expr+=last===''?'0.':'.'}
  else{if(a.expr.length>=12)return;a.expr+=k}
  render()};
A.save=()=>{const a=S.add,val=evalExpr(a.expr),k=a.kind,isU=['lend','borrow','receive','repay'].includes(k),needCat=['expense','income','refund'].includes(k);
  if(!val){toast('Enter an amount first','alert');return}
  if(needCat&&!a.cat){toast('Pick a category','alert');openSheet('catpick',{from:'add'});return}
  if(k==='transfer'&&a.acct===a.to){toast('Choose two different accounts','alert');return}
  const rate=a.cur==='INR'?1:CUR[a.cur].r,t={id:newTid(),kind:k,date:a.date,time:a.time,amt:Math.round(val*100*rate),cur:a.cur,acct:a.acct,note:a.note,tags:a.tags.slice(),src:'manual',merchant:'',recurring:a.recur};
  if(a.cur!=='INR')t.orig={amt:Math.round(val*100),rate:CUR[a.cur].r};
  if(needCat){t.cat=a.cat;t.sub=a.sub}if(k==='expense')t.nw=a.nw||(catOf(a.cat).need?'need':'want');if(k==='transfer')t.to=a.to;if(isU)t.person=a.person;
  S.txns.unshift(t);sortTx();resetAdd();S.tab='home';render(true);
  toast((needCat?'Added to '+catOf(t.cat).name:KINDS[k].p+' saved')+' · '+mt(t.amt),'check');checkAlerts(t)};
A.catOpen=d=>{topSheet().p.open=topSheet().p.open===d.c?null:d.c;renderSheets()};
A.setCat=d=>{const sub=d.sub||null;
  if(d.from==='add'){S.add.cat=d.c;S.add.sub=sub}
  else if(d.from==='review'){S.review.cat=d.c;S.review.sub=sub}
  else{const t=S.txns.find(x=>x.id===d.id);if(t){t.cat=d.c;t.sub=sub}}
  closeSheet();render();if(d.from==='txn')toast('Category changed')};
A.setAcct=d=>{if(d.from==='review'){if(d.w==='to')S.review.to=d.id;else S.review.acct=d.id}else{if(d.w==='to')S.add.to=d.id;else S.add.acct=d.id}closeSheet();render()};
A.setPerson=d=>{if(d.from==='review')S.review.person=d.n;else S.add.person=d.n;closeSheet();render()};
A.newPerson=d=>{const n=($('#newp').value||'').trim();if(!n)return;PEOPLE[n]={c:Math.floor(Math.random()*12)};A.setPerson({n,from:d.from})};
A.setDate=d=>{S.add.date=d.d;renderSheets();render()};
IN.dt=v=>{if(v){S.add.date=v;render()}};IN.tm=v=>{if(v){S.add.time=v;render()}};IN.note=v=>{S.add.note=v};
A.setCur=d=>{S.add.cur=d.c;renderSheets();render()};
A.setANW=d=>{S.add.nw=d.v||null;renderSheets();render()};
A.aTag=d=>{const t=S.add.tags,i=t.indexOf(d.t);i<0?t.push(d.t):t.splice(i,1);renderSheets();render()};
A.aRecur=()=>{S.add.recur=!S.add.recur;renderSheets();render()};A.aAttach=()=>{S.add.attach=!S.add.attach;renderSheets();render()};
A.notifTap=d=>{const n=S.notifLog[+d.i];n.r=1;if(n.k==='sms'&&S.staged.length){S.sheets=[];renderSheets();A.reviewNext()}else{renderSheets();render()}};
A.readAll=()=>{S.notifLog.forEach(n=>n.r=1);renderSheets();render();toast('All caught up')};
A.setNW=d=>{const t=S.txns.find(x=>x.id===d.id);t.nw=d.v;renderSheets();render()};
A.delTxn=d=>{const i=S.txns.findIndex(x=>x.id===d.id);if(i>=0)S.txns.splice(i,1);closeSheet();render();toast('Entry deleted','trash')};
A.dupTxn=d=>{const t=S.txns.find(x=>x.id===d.id),c=Object.assign({},t,{id:newTid(),date:TODAY,time:NOWTIME,src:'manual'});S.txns.unshift(c);sortTx();closeSheet();render();toast('Duplicated for today')};
A.payBill=d=>{const u=upcoming(60).find(x=>x.key===d.k);if(!u)return;S.paid[u.key]=1;let t;
  if(u.card)t={id:newTid(),kind:'transfer',date:TODAY,time:NOWTIME,acct:'hdfc',to:u.acct,amt:u.amt,cur:'INR',note:'Credit card bill',tags:[],src:'manual'};
  else{const b=u.bill;t={id:newTid(),kind:'expense',date:TODAY,time:NOWTIME,cat:b.cat,sub:b.sub,merchant:b.name.split(' · ')[0],amt:b.amt,cur:'INR',acct:b.acct,tags:[],src:'manual',recurring:true,nw:'need',note:''}}
  S.txns.unshift(t);sortTx();closeSheet();render();toast(u.card?'Bill paid. Card balance cleared':'Added '+u.name.split(' · ')[0])};
A.billOn=d=>{const b=BILLS.find(x=>x.id===d.id);b.on=!b.on;render()};
A.billDay=d=>{S._bd=Math.min(28,Math.max(1,(S._bd||10)+(+d.d)));renderSheets()};
A.saveBill=()=>{const n=($('#bn').value||'').trim(),a=parseFloat($('#ba').value);if(!n||!(a>0)){toast('Add a name and amount','alert');return}
  BILLS.push({id:'b'+(BILLS.length+1),name:n,amt:Math.round(a*100),day:S._bd||10,acct:'hdfc',cat:'bills',sub:'Subscriptions',ic:'repeat',auto:true,on:true});closeSheet();render();toast('Recurring entry saved')};
A.goalPlus=d=>{const g=S.goals.find(x=>x.id===d.id);let v=d.v==='custom'?parseFloat($('#ga').value):+d.v;if(!(v>0)){toast('Enter an amount','alert');return}
  const before=g.saved/g.target;g.saved=Math.min(g.target,g.saved+Math.round(v*100));const after=g.saved/g.target;closeSheet();render();
  const ms=[.25,.5,.75,1].find(m=>before<m&&after>=m);if(ms){confetti();notify({k:'goal',ic:'flag',c:'var(--inc)',t:ms===1?g.name+' is fully funded':g.name+' reached '+ms*100+'%',b:ms===1?'You did it. Time to enjoy it.':mt(g.saved)+' of '+mt(g.target)+' saved.'})}else toast('Added '+mt(Math.round(v*100))+' to '+g.name)};
A.budgetStep=d=>{S.budgets.cats[d.c]=Math.max(50000,(S.budgets.cats[d.c]||0)+(+d.d)*50000);renderSheets();render()};
A.budgetRemove=d=>{delete S.budgets.cats[d.c];closeSheet();render();toast('Budget removed')};
A.budgetAdd=d=>{S.budgets.cats[d.c]=Math.max(100000,Math.round((snapshot().cat[d.c]||200000)*1.2/50000)*50000);render();openSheet('budgetEdit',{c:d.c})};
A.totalBudget=d=>{S.budgets.total=Math.max(500000,S.budgets.total+(+d.d)*250000);render()};
A.budT=d=>{S.budgets[d.k]=!S.budgets[d.k];render()};
A.udharRemind=d=>{closeSheet();notify({k:'udhar',ic:'coins',c:'var(--warn)',t:'Reminder ready for '+d.n,b:'A gentle message is copied. Paste it in WhatsApp or SMS.'})};
A.udharSettle=d=>{const u=udharList().find(x=>x.n===d.n),amt=Math.abs(u.get),owe=u.get<0,v=d.v==='all'?amt:Math.min(amt,Math.max(100000,Math.round(amt/2/100000)*100000));
  S.txns.unshift({id:newTid(),kind:owe?'repay':'receive',date:TODAY,time:NOWTIME,person:d.n,amt:v,cur:'INR',acct:owe?'hdfc':'sbi',tags:[],src:'manual',note:v===amt?'Settled':'Part payment'});sortTx();closeSheet();render();
  if(v===amt){confetti();toast(d.n+' is all settled')}else toast(mt(v)+' recorded')};
A.udharNew=()=>{S.tab='add';resetAdd('lend');render(true)};
A.ntype=d=>{S._nt=d.t;renderSheets()};
A.saveAcct=()=>{const n=($('#an').value||'').trim(),o=parseFloat($('#ao').value)||0;if(!n){toast('Give it a name','alert');return}const ty=S._nt||'bank';
  const a={id:'a'+(ACCTS.length+1),name:n,type:ty,ic:ty==='card'?'card':ty==='cash'?'cash':ty==='wallet'?'wallet':'bank',c:Math.floor(Math.random()*12),last:'0000',open:ty==='card'?-Math.round(o*100):Math.round(o*100),limit:10000000,due:10,bill:1};ACCTS.push(a);closeSheet();render();toast(n+' added')};
A.switchMode=()=>{S.security.mode=S.security.mode==='strong'?'easy':'strong';closeSheet();render();toast('Switched. Key re-wrapped after a safety backup','shield')};
let _rk='';function genRK(){const c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let o=[];for(let i=0;i<6;i++){let s='';for(let j=0;j<4;j++)s+=c[Math.floor(Math.random()*c.length)];o.push(s)}_rk=o.join('-');S._rk=_rk;return _rk}
A.pinv=d=>{const t=topSheet();t.p.buf=t.p.buf||'';if(d.k==='⌫')t.p.buf=t.p.buf.slice(0,-1);else if(t.p.buf.length<4)t.p.buf+=d.k;renderSheets();
  if(t.p.buf.length===4){if(t.p.buf===S.pin){S.sheets.pop();genRK();openSheet('recovery')}else{t.p.buf='';renderSheets();toast('Wrong PIN','alert')}}};
A.copyRK=()=>{try{navigator.clipboard.writeText(S._rk).then(()=>toast('Copied'),()=>toast('Copy blocked here. Write it down instead','alert'))}catch(_){toast('Copy blocked here. Write it down instead','alert')}};
A.doRestore=d=>{closeSheet();toast('Restored. Safety copy of current data saved','cloud')};
A.saveBank=()=>{const n=($('#bk').value||'').trim();if(!n)return;S.customBanks.push(n);closeSheet();render();toast(n+' added. Teach it from its first message')};
A.saveCat=d=>{const n=($('#cn').value||'').trim();if(!n)return;if(d.c){catOf(d.c).subs.push(n)}else{const inc=S._ci;(inc?INCATS:CATS).push({id:'u'+Date.now(),name:n,ic:'tag',c:Math.floor(Math.random()*12),need:false,subs:['General']})}closeSheet();render();toast(n+' added')};
A.catsKind=d=>{S._ci=d.v==='1';S._cx=null;render()};
A.catX=d=>{S._cx=S._cx===d.c?null:d.c;render()};
A.catNeed=d=>{S.needOver[d.c]=d.v==='1';render()};
A.catHide=d=>{S.hidCats[d.k]=!S.hidCats[d.k];render()};
A.notT=d=>{S.notifSet[d.k]=S.notifSet[d.k]?0:1;render()};
A.lead=d=>{S.notifSet.lead=Math.min(7,Math.max(1,S.notifSet.lead+(+d.d)));render()};
A.testNotif=()=>notify({k:'bill',ic:'bell',c:'var(--acc)',t:'Netflix is due in 2 days',b:'Amounts stay hidden on your lock screen.'});
A.secT=d=>{S.security[d.k]=!S.security[d.k];render()};
A.autoLock=d=>{S.security.autoLock=d.v;render()};
A.eraseN=d=>{S.security.eraseN=Math.min(20,Math.max(5,S.security.eraseN+(+d.d)));render()};
A.startDay=d=>{S.pref.startDay=Math.min(28,Math.max(1,S.pref.startDay+(+d.d)));render();toast('Month now runs from day '+S.pref.startDay,'cal')};
A.nudgeH=d=>{const h=((+S.pref.nudge.slice(0,2))+(+d.d)+24)%24;S.pref.nudge=String(h).padStart(2,'0')+':00';render()};
A.theme=d=>{S.theme=d.v;applyTheme();render()};
A.numfmt=d=>{S.pref.lakh=d.v==='1';render()};
A.widgetT=()=>{S.widgetAmt=!S.widgetAmt;render()};
A.autoB=d=>{S.autoBackup=d.v;render()};
A.backupNow=()=>{openSheet('backing');setTimeout(()=>{if(topSheet()&&topSheet().n==='backing'){S.sheets.pop();S.backups.unshift({id:'bk'+Date.now(),d:TODAY,t:NOWTIME,size:'415 KB',kind:'Manual'});renderSheets();render();toast('Backup saved and encrypted','cloud')}},1600)};
A.upd=()=>{toast('Checking GitHub Releases…','refresh');setTimeout(()=>toast('You have the latest version, 1.0.0'),1500)};
A.lockNow=()=>lockApp();

/* ============ SMS staging ============ */
const BANKS={HDFC:{n:'HDFC Bank',acct:'hdfc',c:9,last:'5521'},SBI:{n:'State Bank of India',acct:'sbi',c:3,last:'1234'},ICICI:{n:'ICICI Bank card',acct:'iciccc',c:8,last:'9082'},AU:{n:'AU Small Finance Bank',acct:'hdfc',c:5,last:'7710'}};
function mkStaged(o){S._sid=(S._sid||10)+1;return Object.assign({id:'s'+S._sid,date:TODAY,time:NOWTIME,ago:'just now',unknown:false,guess:{}},o)}
function seedStaged(){S.staged=[
 mkStaged({id:'s1',bank:'HDFC',dir:'debit',amt:48600,merchant:'SWIGGY',time:'08:52',ago:'23 min ago',raw:'Rs.486.00 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-SWIGGY. Ref 635212908841. Not you? Call 18002586161.',guess:{kind:'expense',cat:'food',sub:'Food delivery',why:'You filed SWIGGY under Food delivery 14 times.'}}),
 mkStaged({id:'s2',bank:'SBI',dir:'credit',amt:300000,merchant:'ROHAN SHARMA',time:'08:31',ago:'44 min ago',raw:'Dear UPI user A/C X1234 credited by Rs 3000.00 on date 19Dec26 trf from ROHAN SHARMA Refno 635298114273. -SBI',guess:{kind:'receive',person:'Rohan',why:'Matches the ₹3,000 you lent Rohan on 3 Dec.'}})];S._sid=11}
function sendSMS(st,tapId){S.staged.push(st);if(!S.locked)notify({fresh:!st.unknown&&isPayment(st.raw),k:'sms',ic:'sms',c:'var(--info)',t:'New transaction to review',b:(st.unknown?BANKS[st.bank].n+' · message not understood':BANKS[st.bank].n.split(' ')[0]+' · '+(st.dir==='debit'?'−':'+')+mt(st.amt)+(st.merchant?' · '+st.merchant:'')),tap:()=>startReview(tapId||st.id)});render()}
const SIMS={
 debit:()=>sendSMS(mkStaged({bank:'HDFC',dir:'debit',amt:64000,merchant:'ZOMATO',raw:'Sent Rs.640.00 from HDFC Bank A/c *5521 to ZOMATO on 19-12-26. UPI Ref 635277103365. If not you, call 18002586161.',guess:{kind:'expense',cat:'food',sub:'Food delivery',why:'You filed ZOMATO under Food delivery 9 times.'}})),
 credit:()=>sendSMS(mkStaged({bank:'SBI',dir:'credit',amt:185000,merchant:'ANKIT VERMA',raw:'Dear UPI user A/C X1234 credited by Rs 1850.00 on date 19Dec26 trf from ANKIT VERMA Refno 635301774092. -SBI',guess:{kind:null,why:'Not sure. Credits from a person are often shared costs, gifts or repayments.'}})),
 refund:()=>sendSMS(mkStaged({bank:'ICICI',dir:'credit',amt:89900,merchant:'AMAZON',raw:'INR 899.00 credited to your ICICI Bank Credit Card XX9082 on 19-Dec-26 towards refund from AMAZON PAY INDIA.',guess:{kind:'refund',cat:'shop',sub:'Online shopping',why:'Looks like a refund from AMAZON, a merchant you buy from often.'}})),
 dup:()=>{let t=S.txns.find(x=>x.merchant==='Third Wave Coffee'&&x.date===TODAY&&x.src==='manual');if(!t){t={id:newTid(),kind:'expense',date:TODAY,time:'08:40',cat:'food',sub:'Coffee & snacks',merchant:'Third Wave Coffee',amt:42000,cur:'INR',acct:'hdfc',tags:[],src:'manual',note:'',nw:'need'};S.txns.unshift(t);sortTx();toast('Added Third Wave Coffee ₹420 by hand a minute ago','edit')}
   setTimeout(()=>sendSMS(mkStaged({bank:'HDFC',dir:'debit',amt:42000,merchant:'THIRD WAVE COFFEE',time:'08:41',raw:'Sent Rs.420.00 from HDFC Bank A/c *5521 to THIRD WAVE COFFEE on 19-12-26. UPI Ref 635277889123.',dup:t.id,guess:{kind:'expense',cat:'food',sub:'Coffee & snacks',why:'You filed THIRD WAVE COFFEE under Coffee & snacks 11 times.'}})),900)},
 pair:()=>{const a=mkStaged({bank:'HDFC',dir:'debit',amt:2500000,merchant:'SBI A/c XX1234',raw:'Rs.25,000.00 transferred from HDFC Bank A/c *5521 to SBI A/c XX1234 via IMPS on 19-12-26. Ref 635299001234.',guess:{kind:'transfer',why:'Money left HDFC and a matching amount reached SBI.'}});
   const b=mkStaged({bank:'SBI',dir:'credit',amt:2500000,merchant:'HDFC IMPS',time:NOWTIME,raw:'Your A/c X1234 credited by Rs 25000.00 on 19Dec26 by IMPS from HDFC BANK. Ref 635299001234. -SBI',guess:{kind:'transfer',why:'Money left HDFC and a matching amount reached SBI.'}});
   a.pair=b.id;b.pair=a.id;sendSMS(a);S.staged.push(b);render()},
 unknown:()=>sendSMS(mkStaged({bank:'AU',dir:'debit',amt:0,merchant:'',unknown:true,raw:'AU SFB: INR 2,340.00 paid at ZEPTO on 19-12-2026 12:10. Bal INR 12,044.12. Not you? 1800 1200 1200'}))
};
A.sim=d=>{S.sheets=[];renderSheets();if(S.locked)toast('Unlock first','lock');else{if(S.tab!=='home'){S.tab='home';render(true)}SIMS[d.k]()}};
A.reviewNext=()=>{if(S.staged.length)startReview(S.staged[0].id)};
function startReview(id){const st=S.staged.find(x=>x.id===id);if(!st)return;const g=st.guess||{};
  S.review={id,kind:st.unknown?null:(g.kind===undefined?(st.dir==='debit'?'expense':'income'):g.kind),cat:g.cat||null,sub:g.sub||null,acct:BANKS[st.bank].acct,merchant:cleanM(st.merchant),note:'',person:g.person||'Rohan',to:null,showRaw:false,merge:false,keepDup:false};
  S.sheets=[];openSheet('review',{})}
function cleanM(m){return m?m.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()):''}
SH.review=()=>{const r=S.review,st=r&&S.staged.find(x=>x.id===r.id);if(!st)return{title:'Review',body:'<div class="empty">Nothing left to review.</div>'};const B=BANKS[st.bank],g=st.guess||{};
  const head=`<div class="fx" style="margin-bottom:14px"><span class="av" style="--c:${COLORS[B.c]}">${st.bank[0]}</span><div class="fx1"><b>${B.n} · ••${B.last}</b><div class="mu xs">SMS · ${st.ago} · stays on this phone</div></div></div>`;
  if(st.unknown)return{title:'Message not understood',body:head+`<div class="raw">${esc(st.raw)}</div><div class="note" style="--c:var(--acc);margin-top:14px">${ic('sparkle')}<div>Vittaro does not know this bank's format yet. Show it where the amount and merchant are, once, and it will read every message like it.</div></div>`,foot:`<div class="btns"><button class="btn" data-a="rvDismiss">Dismiss</button><button class="btn pri" data-a="teachStart" data-id="${st.id}">${ic('sparkle')}Teach Vittaro</button></div>`};
  const sg=st.dir==='debit'?'−':'+';let b=head+`<div class="big-amt ${st.dir==='credit'?'up':''}" style="margin-bottom:4px">${mh(st.amt).replace(/^/,S.hide?'':sg)}</div><div class="mu" style="text-align:center;margin-bottom:16px">${fdate(st.date)}, ${st.time}</div>`;
  if(g.why)b+=`<div class="note" style="--c:${g.kind===null?'var(--warn)':'var(--info)'};align-items:flex-start">${ic(g.kind===null?'help':'sparkle')}<div>${esc(g.why)}</div></div>`;
  if(st.dup&&!r.keepDup){const t=S.txns.find(x=>x.id===st.dup);b+=`<div class="note" style="--c:var(--warn);display:block"><div class="fx" style="align-items:flex-start">${ic('copy')}<div><b>Looks like a duplicate</b><div class="mu" style="margin-top:2px">You already added ${esc(t?t.merchant:'this')} for ${mt(st.amt)} at ${t?t.time:''} today.</div></div></div><div class="btns" style="margin-top:10px"><button class="btn sm" data-a="rvDismiss">Yes, drop it</button><button class="btn sm ghost" data-a="rvKeep">Keep both</button></div></div>`}
  if(st.pair&&!r.merge){const o=S.staged.find(x=>x.id===st.pair);if(o)b+=`<div class="note" style="--c:var(--info);display:block"><div class="fx" style="align-items:flex-start">${ic('swap')}<div><b>This pairs with another message</b><div class="mu" style="margin-top:2px">${mt(o.amt)} ${o.dir==='credit'?'arrived in':'left'} ${BANKS[o.bank].n.split(' ')[0]} within 10 minutes. It is probably one move between your own accounts.</div></div></div><button class="btn sm" style="margin-top:10px;width:auto" data-a="rvMerge">Record as one transfer</button></div>`}
  if(r.merge)b+=`<div class="note" style="--c:var(--inc)">${ic('check')}<div><b>One transfer</b>, ${BANKS[st.bank].n.split(' ')[0]} to ${BANKS[S.staged.find(x=>x.id===st.pair).bank].n.split(' ')[0]}. The other message is merged in.</div></div>`;
  if(st.dir==='credit')b+=`<span class="flab">What is this money?</span><div class="grid4" style="grid-template-columns:repeat(2,1fr)">${[['income','Income','down'],['refund','Refund or cashback','refresh'],['receive','From someone I lent to','coins'],['transfer','Between my accounts','swap']].map(o=>`<button class="gc ${r.kind===o[0]?'on':''}" style="flex-direction:row;justify-content:flex-start;padding:12px;text-align:left" data-a="rvKind" data-k="${o[0]}"><span class="ci sm" style="--c:var(--inc)">${ic(o[2])}</span>${o[1]}${g.kind===o[0]?'<span class="badge" style="--c:var(--acc);margin-left:auto">BEST GUESS</span>':''}</button>`).join('')}</div>`;
  else b+=`<span class="flab">What happened?</span><div class="seg">${[['expense','Expense'],['transfer','Transfer'],['repay','Repay a loan']].map(o=>`<button class="${r.kind===o[0]?'on':''}" data-a="rvKind" data-k="${o[0]}">${o[1]}</button>`).join('')}</div>`;
  b+=`<span class="flab">Details, tap to change</span><label class="field">${ic('tag')}<input id="rvm" data-in="rvMerchant" value="${esc(r.merchant)}" placeholder="Merchant or person" autocomplete="off"></label><div class="pills">`;
  if(['expense','income','refund'].includes(r.kind)){const c=r.cat?catOf(r.cat):null;b+=`<button class="pillb ${r.cat?'':'req'}" data-a="sheet" data-s="catpick" data-from="review">${ic(c?c.ic:'tag')}<span>${c?esc(c.name)+(r.sub?' › '+esc(r.sub):''):'Choose category'}</span></button>`}
  if(['receive','repay'].includes(r.kind))b+=`<button class="pillb" data-a="sheet" data-s="personpick" data-from="review">${ic('user')}<span>${esc(r.person)}</span></button>`;
  b+=`<button class="pillb" data-a="sheet" data-s="acctpick" data-from="review" data-w="from">${ic(acct(r.acct).ic)}<span>${esc(acct(r.acct).name)}</span></button>`;
  if(r.kind==='transfer'&&!r.merge)b+=`<button class="pillb" data-a="sheet" data-s="acctpick" data-from="review" data-w="to">${ic('chev')}<span>${esc(acct(r.to||(r.acct==='hdfc'?'sbi':'hdfc')).name)}</span></button>`;
  b+=`</div><label class="field">${ic('edit')}<input id="rvn" data-in="rvNote" value="${esc(r.note)}" placeholder="Add a note (optional)" autocomplete="off"></label><button class="fx mu xs" style="margin:2px 0 8px" data-a="rvRaw">${ic(r.showRaw?'chevd':'chev')} ${r.showRaw?'Hide':'Show'} the original message</button>`;
  if(r.showRaw)b+=`<div class="raw">${esc(st.raw)}</div><p class="tiny" style="margin-top:8px">This text is deleted from Vittaro when you confirm or dismiss.</p>`;
  return{title:'Review entry',body:b,foot:`<div class="btns"><button class="btn" data-a="rvDismiss">Dismiss</button><button class="btn pri" data-a="rvConfirm">${ic('check')}Add entry</button></div>`}};
IN.rvMerchant=v=>{S.review.merchant=v};IN.rvNote=v=>{S.review.note=v};
A.rvRaw=()=>{S.review.showRaw=!S.review.showRaw;renderSheets()};
A.rvKind=d=>{S.review.kind=d.k;if(d.k==='receive'){S.review.person=S.review.person||'Rohan'}renderSheets()};
A.rvKeep=()=>{S.review.keepDup=true;renderSheets()};
A.rvMerge=()=>{const st=S.staged.find(x=>x.id===S.review.id),o=S.staged.find(x=>x.id===st.pair);S.review.merge=true;S.review.kind='transfer';S.review.acct=st.dir==='debit'?BANKS[st.bank].acct:BANKS[o.bank].acct;S.review.to=st.dir==='debit'?BANKS[o.bank].acct:BANKS[st.bank].acct;S.review.merchant='';renderSheets()};
A.rvDismiss=()=>{const r=S.review;S.staged=S.staged.filter(x=>x.id!==r.id);S.review=null;S.sheets=[];renderSheets();render();toast('Dismissed. Message text deleted','trash')};
A.rvConfirm=()=>{const r=S.review,st=S.staged.find(x=>x.id===r.id),k=r.kind;
  if(!k){toast('Tell Vittaro what this money is','alert');return}
  if(['expense','income','refund'].includes(k)&&!r.cat){toast('Pick a category','alert');openSheet('catpick',{from:'review'});return}
  const t={id:newTid(),kind:k,date:st.date,time:st.time,amt:st.amt,cur:'INR',acct:r.acct,merchant:r.merchant,note:r.note,tags:[],src:'sms',ref:st.ref};
  if(['expense','income','refund'].includes(k)){t.cat=r.cat;t.sub=r.sub;if(k==='expense')t.nw=catOf(r.cat).need?'need':'want'}
  if(['receive','repay'].includes(k)){t.person=r.person;t.merchant=''}
  if(k==='transfer'){const other=r.to||(IS_DEMO?(r.acct==='hdfc'?'sbi':'hdfc'):((ACCTS.find(a=>a.id!==r.acct)||{}).id||r.acct));if(st.dir==='credit'&&!r.merge){t.acct=other;t.to=BANKS[st.bank].acct}else{t.acct=r.acct;t.to=other}t.merchant='';t.note=r.note||'Between your accounts'}
  let learned='';if(k==='expense'&&r.merchant){const key=st.merchant.toUpperCase();const ex=S.rules.find(x=>x.m===key);if(ex)ex.n++;else if(key){S.rules.push({m:key,cat:r.cat,sub:r.sub||catOf(r.cat).subs[0],n:1});learned=' · Learned '+r.merchant}}
  S.staged=S.staged.filter(x=>x.id!==st.id&&!(r.merge&&x.id===st.pair));S.txns.unshift(t);sortTx();S.review=null;S.sheets=[];renderSheets();render();
  toast('Added · message text deleted'+learned,'check');checkAlerts(t);if(S.staged.length)setTimeout(()=>{if(!S.locked)notify({k:'sms',ic:'sms',c:'var(--info)',t:S.staged.length+' more to review',b:'Tap to go through them.',tap:()=>A.reviewNext()})},1400)};
/* teach */
SH.teach=()=>{const T=S.teach,st=S.staged.find(x=>x.id===T.id),toks=st.raw.split(' '),steps=['Tap the amount','Tap the merchant or person','Tap the word that shows money went out or came in'],cols=['var(--acc)','var(--inc)','var(--info)'];
  const used={};Object.keys(T.picks).forEach((k,i)=>{used[T.picks[k].i]=cols[i]});
  let b=`<div class="dots">${[0,1,2].map(i=>`<i class="${i<=T.step?'on':''}"></i>`).join('')}</div>`;
  b+=T.step<3?`<h3 style="font-size:19px;margin-bottom:12px">${steps[T.step]}</h3>`:`<h3 style="font-size:19px;margin-bottom:12px">Does this look right?</h3>`;
  b+=`<div class="raw" style="line-height:2.1">${toks.map((w,i)=>`<button class="${used[i]?'pk':''}" ${used[i]?`style="--c:${used[i]}"`:''} data-a="tk" data-i="${i}">${esc(w)}</button>`).join(' ')}</div>`;
  if(T.step>=3){const p=T.picks;b+=`<div class="card" style="margin-top:14px;padding:4px 16px"><div class="kv"><span>Amount</span><b>${mt(p.amt.v)}</b></div><div class="kv"><span>Merchant</span><b>${esc(p.mer.v)}</b></div><div class="kv"><span>Direction</span><b>${p.dir.v==='debit'?'Money out':'Money in'}</b></div></div><span class="flab">Bank name</span><label class="field">${ic('bank')}<input id="tbn" value="AU Small Finance Bank" autocomplete="off"></label>`}
  return{title:'Teach Vittaro',body:b,foot:T.step>=3?`<div class="btns"><button class="btn" data-a="teachReset">Start over</button><button class="btn pri" data-a="teachSave">Save rule</button></div>`:`<p class="tiny" style="text-align:center">Step ${T.step+1} of 3. Your message stays on this phone.</p>`}};
A.teachStart=d=>{S.teach={id:d.id,step:0,picks:{}};openSheet('teach')};
A.teachReset=()=>{S.teach.step=0;S.teach.picks={};renderSheets()};
A.tk=d=>{const T=S.teach,st=S.staged.find(x=>x.id===T.id),w=st.raw.split(' ')[+d.i],i=+d.i;
  if(T.step===0){const n=parseFloat(w.replace(/[^0-9.]/g,''));if(!(n>0)){toast('That does not look like an amount','alert');return}T.picks.amt={i,v:Math.round(n*100)}}
  else if(T.step===1){T.picks.mer={i,v:w.replace(/[^A-Za-z0-9 &]/g,'')}}
  else if(T.step===2){T.picks.dir={i,v:/credit|received|deposit|refund/i.test(w)?'credit':'debit'}}
  T.step++;renderSheets()};
A.teachSave=()=>{const T=S.teach,st=S.staged.find(x=>x.id===T.id),nm=($('#tbn').value||'AU Small Finance Bank').trim();
  st.amt=T.picks.amt.v;st.merchant=T.picks.mer.v.toUpperCase();st.dir=T.picks.dir.v;st.unknown=false;st.ago='just now';
  const known=S.rules.find(x=>x.m===st.merchant);st.guess=known?{kind:'expense',cat:known.cat,sub:known.sub,why:'You filed '+st.merchant+' under '+known.sub+' before.'}:{kind:'expense',cat:'food',sub:'Groceries',why:'ZEPTO is usually groceries. Change it if not, and Vittaro will remember.'};
  if(!S.customBanks.includes(nm))S.customBanks.push(nm);S.teach=null;S.sheets=[];toast('Rule saved. AU messages will be read automatically','sparkle');startReview(st.id)};

/* ============ lock ============ */
function lockHtml(){return IS_DEMO?lockHtmlDemo():lockHtmlApp()}
function lockHtmlDemo(){return `<div class="lock" id="lock"><div class="coin">${mark(84)}</div><h1 class="disp">Vittaro</h1><p id="lmsg">Enter your PIN</p><div class="pdots" id="pd">${[0,1,2,3].map(()=>'<i></i>').join('')}</div><div class="kp">${[['1',''],['2','ABC'],['3','DEF'],['4','GHI'],['5','JKL'],['6','MNO'],['7','PQRS'],['8','TUV'],['9','WXYZ']].map(k=>`<button data-a="pk" data-k="${k[0]}" aria-label="${k[0]}">${k[0]}<small>${k[1]}</small></button>`).join('')}<button class="g" data-a="bio" aria-label="Unlock with fingerprint">${ic('finger')}</button><button data-a="pk" data-k="0" aria-label="0">0</button><button class="g" data-a="pk" data-k="bk" aria-label="Delete">${ic('back')}</button></div><div class="hint">Demo PIN is 1234, or tap the fingerprint</div></div>`}
function lockApp(){S.locked=true;S.pinBuf='';S.sheets=[];renderSheets();$('#overlay').innerHTML=lockHtml();$('#phone').classList.add('lock-on')}
function dots(){const n=S.pinBuf.length;$$('#pd i').forEach((e,i)=>e.classList.toggle('on',i<n))}
A.pk=d=>{if(S.lockUntil>Date.now())return;vib();if(d.k==='bk')S.pinBuf=S.pinBuf.slice(0,-1);else if(S.pinBuf.length<4)S.pinBuf+=d.k;dots();if(S.pinBuf.length===4)setTimeout(checkPin,140)};
function checkPin(){const m=$('#lmsg'),pd=$('#pd');if(!m)return;if(S.pinBuf===S.pin){unlock();return}
  S.tries++;S.pinBuf='';pd.classList.remove('shake');void pd.offsetWidth;pd.classList.add('shake');dots();
  if(S.tries>=5){S.lockUntil=Date.now()+8000;S.tries=0;const tick=()=>{const s=Math.ceil((S.lockUntil-Date.now())/1000);if(s>0&&$('#lmsg')){$('#lmsg').textContent='Too many tries. Wait '+s+' seconds.';setTimeout(tick,250)}else if($('#lmsg'))$('#lmsg').textContent='Enter your PIN'};tick()}
  else m.textContent='Wrong PIN. '+(5-S.tries)+' tries before a wait.'}
A.bio=()=>{if(S.lockUntil>Date.now())return;const m=$('#lmsg');if(!S.security.finger){m.textContent='Fingerprint is off. Use your PIN.';return}
  const s=document.createElement('div');s.className='scan';s.innerHTML=`<div style="text-align:center"><div class="fp">${ic('finger')}</div><p style="margin-top:18px;color:#EAF6F5">Touch the sensor</p></div>`;$('#lock').appendChild(s);setTimeout(unlock,1300)};
function unlock(){S.locked=false;S.tries=0;const l=$('#lock');if(l)l.classList.add('out');$('#phone').classList.remove('lock-on');setTimeout(()=>{$('#overlay').innerHTML=''},500);render(true);if(IS_DEMO&&!S._hinted){S._hinted=1;setTimeout(()=>{if(!S.locked)toast('Tip: tap the V for accounts and settings','sliders')},1800)}
  setTimeout(()=>{if(!S.locked&&S.staged.length&&S.tab==='home')notify({k:'sms',ic:'sms',c:'var(--info)',t:S.staged.length+' bank messages to review',b:'Nothing is added until you confirm.',tap:()=>A.reviewNext()})},900)}
A.demo=d=>{const k=d.k;S.sheets=[];renderSheets();
  if(k==='lock')lockApp();
  else if(k==='setup')startSetup();
  else if(k==='wrong'){lockApp();let i=0;const go=()=>{if(i<5&&S.locked){S.pinBuf='9999'.slice(0,4);dots();checkPin();i++;setTimeout(go,520)}};setTimeout(go,500)}
  else if(k==='theme'){S.theme=(S.theme==='dark'||(S.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))?'light':'dark';applyTheme();render()}
  else if(k==='hide')A.hide();
  else if(k==='budget'){const b=S.budgets.cats.food,v=snapshot().cat.food||0,need=Math.max(80000,Math.round((b*1.03-v)/100)*100);const t={id:newTid(),kind:'expense',date:TODAY,time:NOWTIME,cat:'food',sub:'Restaurants',merchant:'Barbeque Nation',amt:need,cur:'INR',acct:'hdfcc',tags:[],src:'sms',nw:'need',note:''};S.txns.unshift(t);sortTx();S.tab='home';render(true);checkAlerts(t)}
  else if(k==='goal'){const g=S.goals[1];const need=g.target-g.saved;g.saved=g.target-Math.min(need,100000);S.tab='more';S.nav.more=[{p:'goals'}];render(true);setTimeout(()=>openSheet('goalAdd',{id:g.id}),350)}
  else if(k==='reset')location.reload()};
A.jump=d=>{S.sheets=[];S.locked&&0;const k=d.k;if(S.locked){toast('Unlock first','lock');return}
  const map={home:()=>{S.tab='home'},add:()=>{S.tab='add';if(!S.add)resetAdd()},analytics:()=>{S.tab='analytics';S.an.tab='overview'},heat:()=>{S.tab='analytics';S.an.tab='habits'},trends:()=>{S.tab='analytics';S.an.tab='trends'},txns:()=>{S.tab='txns'}};
  if(map[k]){S.nav.more=[];map[k]();render(true);renderSheets()}else goMore(k)};

/* ============ setup ============ */
function startSetup(){S.setup={step:0,type:'pin4',pin:'',conf:'',phase:'enter',pw:'',pwc:'',mode:'strong',finger:true,face:false,ack:false,bpw:''};S.locked=true;$('#phone').classList.remove('lock-on');renderSetup()}
function renderSetup(){const u=S.setup;if(!u){$('#overlay').innerHTML='';return}const st=u.step,N=7;
  let b='',cta='Continue',dis=false,back=st>0;
  const bul=(i,t,s)=>`<div class="fx" style="align-items:flex-start;margin-bottom:14px"><span class="ci sm" style="--c:var(--acc)">${ic(i)}</span><div><b>${t}</b><div class="mu" style="font-size:13.5px;margin-top:1px">${s}</div></div></div>`;
  if(st===0){b=`<div style="margin:6px 0 20px">${mark(64)}</div><h2>Your money.<br>Only yours.</h2><p class="l">Vittaro keeps a private ledger on this phone. Set it up in about a minute.</p>${bul('cloud','Offline by design','No account, no server, no ads.')}${bul('shield','Encrypted on this phone','AES-256, with a key only you can unlock.')}${bul('bank','No bank logins, ever','It never moves money or asks for card details.')}`;cta='Get started';back=false}
  if(st===1){b=`<h2>Choose your main lock</h2><p class="l">You will use this every time you open Vittaro.</p>${[['pin4','PIN, 4 digits','Quick and easy to enter.'],['pin6','PIN, 6 digits','A little harder to guess.'],['pw','Password','8 characters or more. Strongest.']].map(o=>`<button class="opt ${u.type===o[0]?'on':''}" data-a="suType" data-v="${o[0]}"><span class="rd"></span><div><b>${o[1]}</b><small>${o[2]}</small></div></button>`).join('')}`}
  if(st===2){if(u.type==='pw'){b=`<h2>Create your password</h2><p class="l">At least 8 characters. A short phrase works well.</p><label class="field">${ic('key')}<input id="pw1" type="password" data-in="suPw" placeholder="Password" autocomplete="new-password"></label><label class="field">${ic('check')}<input id="pw2" type="password" data-in="suPwc" placeholder="Repeat password" autocomplete="new-password"></label><div id="pwm" class="tiny"></div>`;dis=!(u.pw.length>=8&&u.pw===u.pwc)}
    else{const L=u.type==='pin4'?4:6,cur=u.phase==='enter'?u.pin:u.conf;b=`<h2>${u.phase==='enter'?'Set your PIN':'Enter it once more'}</h2><p class="l">${u.phase==='enter'?'Pick '+L+' digits you will remember.':'Just to be sure.'}</p><div class="pdots" style="justify-content:center;margin:18px 0 22px">${Array.from({length:L},(_,i)=>`<i style="border-color:var(--tx3);${i<cur.length?'background:var(--acc);border-color:var(--acc)':''}"></i>`).join('')}</div><div class="kp" style="margin:0 auto;width:fit-content">${['1','2','3','4','5','6','7','8','9','','0','⌫'].map(k=>k===''?'<span></span>':`<button data-a="suk" data-k="${k}">${k}</button>`).join('')}</div>`;dis=true;cta='Continue'}}
  if(st===3){b=`<h2>Add a quick unlock?</h2><p class="l">Optional. Your PIN stays as the main lock, so a quick unlock can never be the only way in.</p><div class="list">${IS_DEMO?srow('finger','var(--acc)','Fingerprint','Open with a touch',toggle(u.finger,'suT','data-k="finger"'))+srow('face','var(--info)','Face unlock','Uses your phone\'s face unlock',toggle(u.face,'suT','data-k="face"')):srow('finger','var(--acc)','Fingerprint or face unlock','Face works only if your phone lets apps use it securely',toggle(u.finger,'suT','data-k="finger"'))}</div>`}
  if(st===4){b=`<h2>How should Vittaro protect your data?</h2><p class="l">You can switch later in settings.</p><button class="opt ${u.mode==='strong'?'on':''}" data-a="suMode" data-v="strong"><span class="rd"></span><div><b>Strong <span class="badge" style="--c:var(--acc)">RECOMMENDED</span></b><small>Your ${u.type==='pw'?'password':'PIN'} is part of the key. If you forget it, only your recovery key can help.</small></div></button><button class="opt ${u.mode==='easy'?'on':''}" data-a="suMode" data-v="easy"><span class="rd"></span><div><b>Easy</b><small>The key lives in the phone's secure chip. Forget your PIN and your phone's screen lock can reset it.</small></div></button>`}
  if(st===5){if(u.mode==='strong'){b=`<h2>Save your recovery key</h2><p class="l">This is shown once. Write it on paper and keep it away from this phone.</p><div class="rk">${S._rk||genRK()}</div><button class="opt ${u.ack?'on':''}" style="margin-top:16px;align-items:center" data-a="suAck"><span class="rd"></span><div><b style="margin:0">I have saved it somewhere safe</b></div></button>`;dis=!u.ack}
    else{b=`<h2>Choose a backup password</h2><p class="l">Backups are encrypted with it, so you can open them on a new phone.</p><label class="field">${ic('key')}<input id="bp" type="password" data-in="suBp" placeholder="${IS_DEMO?'Backup password':'Backup password, 8 or more characters'}" autocomplete="new-password"></label>`;dis=u.bpw.length<(IS_DEMO?4:8)}}
  if(st===6){b=`<h2>Read bank messages?</h2><p class="l">Vittaro can spot transaction messages and offer them for review. Nothing is added until you confirm, and the text is deleted after.</p>${bul('sms','Only bank messages','Everything else is ignored.')}<div class="note" style="--c:var(--warn);display:block"><b>Android 13 and newer</b><div class="mu" style="margin-top:4px">Because Vittaro is installed from GitHub, Android asks for one extra step: open <b>App info</b>, tap the <b>⋮ menu</b>, then choose <b>Allow restricted settings</b>.</div></div>`;cta='Allow and finish'}
  let el=$('#overlay .setup');if(!el){$('#overlay').innerHTML='<div class="setup"></div>';el=$('#overlay .setup')}
  const keep=el.dataset.step===String(st)?el.querySelector('.bd').scrollTop:0;
  el.innerHTML=`<div class="dots">${Array.from({length:N},(_,i)=>`<i class="${i<=st?'on':''}"></i>`).join('')}</div><div class="bd">${b}</div><div class="btns" style="padding-top:14px">${back?`<button class="btn" style="width:80px" data-a="suBack" aria-label="Back">${ic('back')}</button>`:''}${st===2&&u.type!=='pw'?'':`<button class="btn pri" data-a="suNext" ${dis?'disabled':''}>${cta}</button>`}${st===6?`<button class="btn ghost" style="width:auto;white-space:nowrap" data-a="suNext" data-skip="1">Skip</button>`:''}</div>`;el.dataset.step=st;el.querySelector('.bd').scrollTop=keep}
A.suType=d=>{S.setup.type=d.v;S.setup.pin='';S.setup.conf='';S.setup.phase='enter';renderSetup()};
A.suk=d=>{const u=S.setup,L=u.type==='pin4'?4:6;vib();const key=u.phase==='enter'?'pin':'conf';if(d.k==='⌫')u[key]=u[key].slice(0,-1);else if(u[key].length<L)u[key]+=d.k;
  if(u[key].length===L){if(u.phase==='enter'){u.phase='confirm';setTimeout(renderSetup,160)}else if(u.conf===u.pin){setTimeout(()=>{u.step=(IS_DEMO||Native.biometric)?3:4;renderSetup()},200)}else{u.conf='';u.phase='enter';u.pin='';toast('They did not match. Try again','alert')}}
  renderSetup()};
IN.suPw=v=>{S.setup.pw=v;sfx()};IN.suPwc=v=>{S.setup.pwc=v;sfx()};IN.suBp=v=>{S.setup.bpw=v;const b=$('.setup .btn.pri');if(b)b.disabled=v.length<(IS_DEMO?4:8)};
function sfx(){const u=S.setup,b=$('.setup .btn.pri'),m=$('#pwm');if(b)b.disabled=!(u.pw.length>=8&&u.pw===u.pwc);if(m)m.textContent=u.pw.length<8?(u.pw.length?'Keep going, '+(8-u.pw.length)+' more characters':''):u.pw!==u.pwc?(u.pwc?'They do not match yet':''):'Looks good'}
A.suT=d=>{S.setup[d.k]=!S.setup[d.k];renderSetup()};
A.suMode=d=>{S.setup.mode=d.v;renderSetup()};A.suAck=()=>{S.setup.ack=!S.setup.ack;renderSetup()};
A.suBack=()=>{const u=S.setup;let to=u.step-1;if(to===3&&!(IS_DEMO||Native.biometric))to=2;if(to===2&&u.type!=='pw'){u.phase='enter';u.pin='';u.conf=''}u.step=to;renderSetup()};
A.suNext=d=>{const u=S.setup;if(u.step<6){u.step++;if(u.step===2&&u.type!=='pw'){u.pin='';u.conf='';u.phase='enter'}renderSetup();return}
  if(u.type!=='pw')S.pin=u.pin;S.security.lockType=u.type==='pw'?'Password':u.type==='pin6'?'PIN (6 digits)':'PIN (4 digits)';S.security.mode=u.mode;S.security.finger=u.finger;S.security.face=u.face;
  S.setup=null;S.locked=false;$('#overlay').innerHTML='';S.tab='home';render(true);confetti();toast('Vittaro is ready','shield')};

/* ============ demo panel ============ */
const DEMO=[
['Bank messages',[['msg','var(--info)','Bank SMS arrives','HDFC debit at Zomato','sim','debit'],['down','var(--inc)','Unknown sender credit','Asks what this money is','sim','credit'],['refresh','var(--inc)','Refund credit','Matched to a merchant','sim','refund'],['copy','var(--warn)','Duplicate message','Warns before double counting','sim','dup'],['swap','var(--info)','Transfer between accounts','Two messages, one entry','sim','pair'],['help','var(--exp)','Unknown bank format','Teach Vittaro to read it','sim','unknown']]],
['Security',[['lock','var(--inc)','Lock the app','Back to the PIN screen','demo','lock'],['sparkle','var(--acc)','First-launch setup','Lock, mode and recovery key','demo','setup'],['alert','var(--exp)','Try five wrong PINs','See the wait that follows','demo','wrong']]],
['Moments',[['target','var(--warn)','Blow the food budget','Triggers a budget alert','demo','budget'],['flag','var(--inc)','Finish a goal','Confetti, then a milestone','demo','goal'],['moon','var(--info)','Switch light or dark','Both themes are designed','demo','theme'],['eyeoff','var(--tx3)','Hide amounts','The privacy eye','demo','hide'],['refresh','var(--acc)','Reset demo','Back to the lock screen','demo','reset']]]];
const JUMPS=[['home','Home','home'],['add','Add entry','plus'],['analytics','Insights','chart'],['heat','Spending calendar','cal'],['trends','Trends','trend'],['accounts','Accounts','bank'],['udhar','Lent & Borrowed','coins'],['bills','Bills','repeat'],['security','Security','lock'],['backup','Backup','cloud'],['widget','Widget','app']];
function demoList(compact){return DEMO.map(g=>`<span class="flab">${g[0]}</span><div class="list">${g[1].map(x=>`<button class="row" data-a="${x[4]}" data-k="${x[5]}"><span class="ci sm" style="--c:${x[1]}">${ic(x[0])}</span><div class="m"><b>${x[2]}</b><small>${x[3]}</small></div></button>`).join('')}</div>`).join('')}
function renderPanel(){$('#panel').innerHTML=`<div class="fx">${mark(44)}<span class="tiny" style="letter-spacing:.14em;text-transform:uppercase;font-weight:700">Interactive demo</span></div><h1 class="disp">Vittaro</h1><p class="lead">A private ledger for your phone. Everything here works with sample rupees: tap around, add entries, break a budget. The real app will look and behave exactly like this.</p>`+DEMO.map(g=>`<h4>${g[0]}</h4>`+g[1].map(x=>`<button class="pbtn" data-a="${x[4]}" data-k="${x[5]}"><span class="ci" style="--c:${x[1]}">${ic(x[0])}</span><span><b>${x[2]}</b><small>${x[3]}</small></span></button>`).join('')).join('')+`<h4>Jump to</h4><div class="chips" style="flex-wrap:wrap;overflow:visible;margin:0">${JUMPS.map(j=>`<button class="chip" data-a="jump" data-k="${j[0]}">${ic(j[2])}${j[1]}</button>`).join('')}</div><p class="tiny" style="margin-top:22px;line-height:1.5">PIN for the lock screen is 1234. Sample data runs from September to 19 December 2026.</p>`}

/* ============ boot ============ */
function txnListHtml(list){const shown=list.slice(0,80);if(!shown.length)return `<div class="empty"><span class="ci lg" style="--c:var(--tx3)">${ic('search')}</span><b>Nothing matches</b><p class="mu" style="margin-top:4px">Try another word, or clear the filters.</p></div>`;
  const g={};shown.forEach(t=>(g[t.date]=g[t.date]||[]).push(t));let h='';
  Object.keys(g).sort().reverse().forEach(d=>{const day=g[d],net=sum(day,t=>t.kind==='expense'?t.amt:t.kind==='refund'?-t.amt:0);h+=`<div class="dayh"><span>${dayLabel(d)}</span><span>${net?mh(net):''}</span></div><div class="list" style="margin-bottom:0">${day.map(txnRow).join('')}</div>`});
  if(list.length>80)h+=`<p class="tiny" style="text-align:center;margin:18px 0">Showing the latest 80. Search or filter to find older entries.</p>`;return h}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const f=A[el.dataset.a];if(f){e.preventDefault();f(Object.assign({},el.dataset),el,e)}});
document.addEventListener('input',e=>{const el=e.target.closest('[data-in]');if(!el)return;const f=IN[el.dataset.in];if(f)f(el.value,el)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.sheets.length)closeSheet()});
function boot(){S.txns=genTxns();seedStaged();seedNotifs();resetAdd();
  $('#sicons').innerHTML=ic('signal')+ic('wifi')+ic('battery');
  renderPanel();$('#overlay').innerHTML=lockHtml();$('#phone').classList.add('lock-on');render(true)}
