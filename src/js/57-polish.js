/* App-only polish: honest empty states, greeting, automatic quick unlock, Back button, typing layout.
   Demo mode never calls installPolish(), so the frozen design reference stays the same. */
const NAV={hist:[],cur:null,going:false};
const navSnap=()=>({tab:S.tab,nav:(S.nav[S.tab]||[]).slice(),k:S.tab+'/'+(S.nav[S.tab]||[]).map(x=>x.p).join('/')});
function navReset(){closeDialog();CAL.k=0;S.tab='home';S.nav={home:[],txns:[],analytics:[],more:[]};S.sheets=[];S.f={q:'',kind:'all',acct:'all',cat:'',sub:'',open:false};S.an.tab='overview';NAV.hist=[];NAV.cur=null}
function goBack(){
  const prev=NAV.hist.pop();
  if(prev){S.tab=prev.tab;if(S.nav[prev.tab])S.nav[prev.tab]=prev.nav.slice()}
  else if(navSnap().k!=='home/'){S.tab='home';S.nav.home=[]}
  else return false;
  NAV.going=true;S.sheets=[];render(true);NAV.going=false;return true}
/* The Android Back button calls this. false means "nothing left to go back to". */
function vittaroBack(){
  if(closeDialog())return true;
  if(S.setup){if(S.setup.step>0&&S.setup.step<6){A.suBack();return true}return false}
  if(S.locked){if(LOCK.phase!=='enter'){A.lockBack();return true}return false}
  if(S.sheets.length){const t=topSheet();if(t.n==='catpick'&&t.p.open){t.p.open=null;renderSheets()}else closeSheet();return true}
  return goBack()}

function greeting(h){return h>=5&&h<12?'Good morning':h>=12&&h<17?'Good afternoon':h>=17&&h<21?'Good evening':'Good night'}
const spendCount=()=>S.txns.filter(t=>t.kind==='expense').length;
const foodDeliveries=()=>S.txns.filter(t=>t.kind==='expense'&&t.sub==='Food delivery'&&t.date>=addDays(TODAY,-90)).length;
const firstDay=()=>S.txns.reduce((a,t)=>t.date<a?t.date:a,TODAY);
/* No-spend days count from the start of this budget month (or your first entry, if earlier). Nothing before any entry. */
const countFrom=()=>{const f=firstDay(),m=periodAt(0).start;return !S.txns.length?TODAY:f<m?f:m};
function frag(h){const d=document.createElement('div');d.innerHTML=h;return d}
function dropSection(d,title){const s=[...d.querySelectorAll('.sec')].find(x=>x.querySelector('h3').textContent===title);if(!s)return;const n=s.nextElementSibling;if(n)n.remove();s.remove()}
function insightCards(){
  const card=(c,i,t,p)=>`<div class="ins" style="--c:${c}"><span class="ci" style="--c:${c}">${ic(i)}</span><h4>${t}</h4><p>${p}</p></div>`;
  const lk=leaks(snapshot().P),sb=subsFound(),m=sum(sb,x=>x.a);
  return card('var(--acc)','search','Small things, big total',lk.n>=3?`${lk.n} spends of ₹300 or less added up to <b>${mh(lk.total)}</b> this month.${lk.top[0]&&lk.top[0][0]?' Most of it went to '+esc(lk.top[0][0])+'.':''}`:'Add a few small spends to see where they go.')
   +card('var(--info)','repeat',sb.length?sb.length+(sb.length===1?' subscription':' subscriptions')+' found':'Subscriptions',sb.length?`<b>${mh(m)}</b> a month, or ${mh(m*12)} a year.`:'Monthly subscriptions you record show up here.')
   +card('var(--exp)','flame','Weekend food habit',foodDeliveries()>=3?weekendDelivery()+'% of your food delivery spending happens Friday to Sunday.':'Needs at least 3 food delivery entries.')}
const hint=(title,text,btn,attrs)=>`<div class="card none"><b>${title}</b><div class="mu">${text}</div>${btn?`<button class="btn sm" ${attrs}>${btn}</button>`:''}</div>`;
function fillSection(d,title,html){const s=[...d.querySelectorAll('.sec')].find(x=>x.querySelector('h3').textContent===title);if(!s)return;const n=s.nextElementSibling;if(n)n.remove();s.insertAdjacentHTML('afterend',html)}
function polishHome(html){
  const d=frag(html),s=snapshot();
  const t=d.querySelector('.hdr .t'),sub=d.querySelector('.hdr .s');
  if(t)t.textContent=greeting(new Date().getHours());
  /* A budget month that does not start on the 1st is shown by its real dates. */
  if(sub&&s.budget&&S.pref.startDay>1)sub.textContent=DAYS[D(TODAY).getDay()]+', '+fdate(TODAY)+' · '+fdate(s.P.start)+' – '+fdate(addDays(s.P.start,s.P.days-1))+' budget';
  if(!s.budget){
    if(sub)sub.textContent=DAYS[D(TODAY).getDay()]+', '+fdate(TODAY);
    const hero=d.querySelector('.hero');
    hero.querySelector('.big').textContent='—';
    hero.querySelector('.mut').textContent='Set a monthly budget to see what is safe to spend each day.';
    const row=hero.querySelector('.row2'),info=row.lastElementChild;
    info.innerHTML=`<div class="mut" style="font-size:12.5px;margin-bottom:8px">No budget set · day ${s.elapsed} of ${s.P.days}</div><button class="btn pri sm" data-a="goMore" data-p="budgets">Set a budget</button>`}
  const st=d.querySelectorAll('.stat span');
  if(st.length===4){
    const prev=spendNet(inR(periodAt(1)).filter(x=>x.date<=addDays(periodAt(1).start,s.elapsed-1)));
    if(!prev){st[1].textContent='This month';st[1].className='mu'}
    if(!s.inc){st[2].textContent='Add income to see this';st[2].className='mu';d.querySelectorAll('.stat b')[2].textContent='—';const mini=d.querySelectorAll('.mini b')[2];if(mini)mini.textContent='—'}
    const n=streak();d.querySelectorAll('.stat b')[3].textContent=n+(n===1?' day':' days');if(!n)st[3].textContent='Days without spending'}
  if(!ACCTS.length)d.querySelector('.hero').insertAdjacentHTML('beforebegin',hint('Start with an account','Add a bank account, card or cash. Then record your first entry.','Add an account','data-a="sheet" data-s="addAcct"'));
  if(!s.ups.length)fillSection(d,'Coming up',hint('Nothing coming up','Bills and card dues appear here before they are due.','Add a bill','data-a="sheet" data-s="addBill"'));
  if(!Object.keys(S.budgets.cats).length)fillSection(d,'Budget watch',hint('No category budgets yet','Set limits to see how much of each is left.','Set budgets','data-a="goMore" data-p="budgets"'));
  if(!S.goals.length)fillSection(d,'Goals',hint('No goals yet','Save towards something and watch it grow.','Add a goal','data-a="sheet" data-s="goalNew"'));
  if(!S.txns.length)fillSection(d,'Recent',hint('No entries yet','Your latest spending and income appear here.','Add an entry','data-a="tab" data-t="add"'));
  fillSection(d,'Noticed for you',`<div class="hs">${insightCards()}</div>`);
  oneHeader(d);tapTiles(d,s);
  return d.innerHTML}

/* The greeting keeps one line: the eye and the bell share one menu button. */
function oneHeader(d){
  const h=d.querySelector('.hdr'),unread=S.notifLog.filter(n=>!n.r).length;h.classList.add('home');
  h.querySelector('.r').innerHTML=`<button class="ib" data-a="sheet" data-s="homeMenu" aria-label="Menu">${ic('list')}${unread?`<span class="dot">${unread}</span>`:''}</button>`}
/* Every tile is a shortcut: to where its data is added when empty, to the details once it has some. */
function tapTiles(d,s){
  const set=(el,a,data)=>{if(!el)return;el.dataset.a=a;Object.assign(el.dataset,data||{});el.setAttribute('role','button');el.classList.add('tap')};
  const add=(el,kind)=>set(el,'addKind',{k:kind}),list=(el,kind)=>set(el,'seeKind',{k:kind}),see=(el,k)=>set(el,'seeInsight',{k});
  set(d.querySelector('.hero'),'goMore',{p:'budgets'});
  const mini=d.querySelectorAll('.mini>div'),st=d.querySelectorAll('.stat');
  [mini[0],st[0]].forEach(el=>s.inc?list(el,'income'):add(el,'income'));
  [mini[1],st[1]].forEach(el=>s.spent?list(el,'expense'):add(el,'expense'));
  [mini[2],st[2]].forEach(el=>s.inc?see(el,'trends'):add(el,'income'));
  S.txns.length?see(st[3],'overview'):add(st[3],'expense');
  const ins=d.querySelectorAll('.ins');
  leaks(s.P).n>=3?see(ins[0],'habits'):add(ins[0],'expense');
  subsFound().length?see(ins[1],'habits'):set(ins[1],'sheet',{s:'addBill'});
  foodDeliveries()>=3?see(ins[2],'habits'):add(ins[2],'expense');
  d.querySelectorAll('.card.none').forEach(c=>{const b=c.querySelector('button[data-a]');if(!b)return;
    if(b.dataset.a==='tab')add(c,'expense'),add(b,'expense');else set(c,b.dataset.a,Object.assign({},b.dataset))})}
function installTiles(){
  A.addKind=d=>{if(!ACCTS.length){openSheet('addAcct');return}S.sheets=[];renderSheets();S.tab='add';resetAdd(d.k);render(true)};
  A.seeKind=d=>{S.f={q:'',kind:d.k,acct:'all',cat:'',sub:'',open:false};A.tab({t:'txns'})};
  A.seeInsight=d=>{S.an.tab=d.k;A.tab({t:'analytics'})};
  SH.homeMenu=()=>{const unread=S.notifLog.filter(n=>!n.r).length;
    const row=(a,icon,title,sub)=>`<button class="row" data-a="${a}"><span class="ci" style="--c:var(--acc)">${ic(icon)}</span><div class="m"><b>${title}</b><small>${sub}</small></div></button>`;
    return{title:'Menu',body:`<div class="list">${row('menuNotifs','bell','Notifications',unread?unread+' new':'Nothing new')}${row('menuHide',S.hide?'eyeoff':'eye',S.hide?'Show amounts':'Hide amounts',S.hide?'Amounts are hidden now':'Keeps numbers private on screen')}</div>`}};
  A.menuNotifs=()=>{S.sheets=[];openSheet('notifs')};
  A.menuHide=()=>{closeSheet();A.hide()}}

/* ---------- quick unlock opens by itself ---------- */
function wantsBio(){const p=APP.meta&&APP.meta.pol;return !!(Native.p&&Native.biometric&&APP.meta&&APP.meta.bio&&p&&(p.finger||p.face))}
function autoBio(){
  clearTimeout(LOCK.auto);
  LOCK.auto=setTimeout(()=>{
    if(LOCK.autoTried||document.hidden||!S.locked||S.setup||LOCK.busy||LOCK.phase!=='enter'||waitLeft()>0||!wantsBio())return;
    LOCK.autoTried=true;bioUnlockNow()},350)}

/* ---------- while the keyboard is open, the number pad and tab bar step aside ---------- */
function watchKeyboard(){
  let full=0,width=0;
  const check=()=>{const v=window.visualViewport,h=v?v.height:window.innerHeight,w=window.innerWidth,el=document.activeElement;
    if(w!==width){width=w;full=0}full=Math.max(full,h);
    const typing=!!el&&/^(INPUT|TEXTAREA)$/.test(el.tagName)&&h<full-140;
    const was=document.body.classList.contains('typing');document.body.classList.toggle('typing',typing);
    if(typing&&!was)setTimeout(()=>{try{el.scrollIntoView({block:'center'})}catch(e){}},60)};
  window.addEventListener('resize',check);if(window.visualViewport)window.visualViewport.addEventListener('resize',check);
  document.addEventListener('focusin',check);document.addEventListener('focusout',()=>setTimeout(check,50));check()}

/* ---------- Activity filters in a drawer ---------- */
const allCats=()=>CATS.concat(INCATS);
function installFilters(){
  const ft=filteredTxns;filteredTxns=()=>ft().filter(t=>(!S.f.cat||t.cat===S.f.cat)&&(!S.f.sub||t.sub===S.f.sub));
  A.toggleF=()=>{S.f.open=false;openSheet('filters',{acct:S.f.acct,cat:S.f.cat||'',sub:S.f.sub||''})};
  const chip=(k,v,label,on)=>`<button class="chip ${on?'on':''}" data-a="fdraft" data-k="${k}" data-v="${esc(v)}">${esc(label)}</button>`;
  const wrap=h=>`<div class="chips" style="flex-wrap:wrap;margin:0 0 6px;overflow:visible">${h}</div>`;
  SH.filters=p=>{const c=p.cat&&catOf(p.cat);return{title:'Filters',
    body:`<span class="flab">Account</span>`+wrap(chip('acct','all','All accounts',p.acct==='all')+ACCTS.map(a=>chip('acct',a.id,a.name,p.acct===a.id)).join(''))
      +`<span class="flab">Category</span>`+wrap(chip('cat','','All categories',!p.cat)+allCats().map(x=>chip('cat',x.id,x.name,p.cat===x.id)).join(''))
      +(c?`<span class="flab">Sub-category</span>`+wrap(chip('sub','','All',!p.sub)+c.subs.map(x=>chip('sub',x,x,p.sub===x)).join('')):''),
    foot:`<div class="btns"><button class="btn" data-a="fclear">Clear</button><button class="btn pri" data-a="fapply">Apply</button></div>`}};
  A.fdraft=d=>{const p=topSheet().p;p[d.k]=d.v;if(d.k==='cat')p.sub='';renderSheets()};
  A.fapply=()=>{const p=topSheet().p;Object.assign(S.f,{acct:p.acct,cat:p.cat,sub:p.sub});closeSheet();render()};
  A.fclear=()=>{Object.assign(S.f,{acct:'all',cat:'',sub:''});closeSheet();render()};
  const tv=txnsView;txnsView=()=>{const h=tv(),on=[];
    if(S.f.acct!=='all')on.push(acct(S.f.acct).name);if(S.f.cat)on.push(catOf(S.f.cat).name);if(S.f.sub)on.push(S.f.sub);
    return on.length?h.replace('<div id="txlist">',()=>`<div class="chips"><button class="chip on" data-a="fclear" aria-label="Clear filters">${esc(on.join(' · '))} ✕</button></div><div id="txlist">`):h}}

/* ---------- category drawer: a grid, then its own sub-category list ---------- */
function installCategories(){
  const row=(a,attrs,icn,color,label)=>`<button class="row" data-a="${a}" ${attrs}><span class="ci sm" style="--c:${color}">${ic(icn)}</span><div class="m"><b>${label}</b></div></button>`;
  const incomeFor=p=>p.from==='add'?S.add.kind==='income':p.from==='review'?!!(S.review&&S.review.kind==='income'):!!(S.txns.find(x=>x.id===p.id)||{kind:''}).kind.match(/^income$/);
  SH.catpick=p=>{p.from=p.from||'add';
    const inc=incomeFor(p),open=p.open?catOf(p.open):null,who=`data-from="${p.from}" data-id="${p.id||''}"`;
    if(open){const col=COLORS[open.c],set=s=>`${who} data-c="${open.id}" data-sub="${esc(s)}"`;
      return{title:esc(open.name),body:`<button class="btn sm ghost" data-a="catOpen" data-c="${open.id}" style="width:auto;margin-bottom:10px">${ic('back')}All categories</button><div class="list">`
        +row('setCat',set(''),open.ic,col,'Just '+esc(open.name))
        +open.subs.filter(s=>!S.hidCats[open.id+'/'+s]).map(s=>row('setCat',set(s),open.ic,col,esc(s))).join('')
        +row('subNew',`${who} data-c="${open.id}"`,'plus','var(--acc)','Add sub-category')+`</div>`}}
    const list=(inc?INCATS:CATS).filter(c=>!S.hidCats[c.id]);
    return{title:'Category',body:`<div class="grid4">${list.map(c=>`<button class="gc" data-a="catOpen" data-c="${c.id}"><span class="ci" style="--c:${COLORS[c.c]}">${ic(c.ic)}</span>${esc(c.name)}</button>`).join('')}<button class="gc" data-a="catNew" ${who} data-inc="${inc?1:''}"><span class="ci" style="--c:var(--acc)">${ic('plus')}</span>New</button></div>`}};
  const nameSheet=(title,ph,a)=>({title,body:`<label class="field">${ic('tag')}<input id="nn" placeholder="${ph}" maxlength="24" autocomplete="off"></label>`,foot:`<button class="btn pri" data-a="${a}">Add</button>`});
  A.catNew=d=>openSheet('newCat',{from:d.from,id:d.id,inc:d.inc});
  A.subNew=d=>openSheet('newSub',{from:d.from,id:d.id,c:d.c});
  SH.newCat=()=>nameSheet('New category','Category name','catSave');
  SH.newSub=()=>nameSheet('New sub-category','Sub-category name','subSave');
  const typed=()=>{const n=(($('#nn')||{}).value||'').trim();if(!n)toast('Type a name','alert');return n};
  const same=(a,b)=>a.toLowerCase()===b.toLowerCase();
  A.catSave=()=>{const n=typed();if(!n)return;const p=topSheet().p,list=p.inc?INCATS:CATS;
    let c=list.find(x=>same(x.name,n));
    if(!c){c={id:'u'+Date.now(),name:n,ic:'tag',c:list.length%12,need:false,subs:['General']};list.push(c)}
    delete S.hidCats[c.id];S.sheets.pop();A.setCat({c:c.id,sub:'',from:p.from,id:p.id})};
  A.subSave=()=>{const n=typed();if(!n)return;const p=topSheet().p,c=catOf(p.c);
    let s=c.subs.find(x=>same(x,n));if(!s){s=n;c.subs.push(n)}
    delete S.hidCats[c.id+'/'+s];S.sheets.pop();A.setCat({c:c.id,sub:s,from:p.from,id:p.id})}}

/* ---------- notifications: slide in from the right, leave to the right once read ---------- */
function installNotifications(){
  document.body.classList.add('vapp');
  const pg=PG.notifs;PG.notifs=()=>{const d=frag(pg()),b=d.querySelector('[data-a="testNotif"]');if(b)b.remove();return d.innerHTML};
  const sh=SH.notifs;SH.notifs=()=>{const r=sh(),d=frag(r.body),list=d.querySelector('.list');
    if(!S.notifLog.length){list.outerHTML='<div class="empty">You are all caught up.</div>';r.foot=''}
    else if(S._anim)list.querySelectorAll('.row').forEach((x,i)=>{x.classList.add('nin');x.style.animationDelay=Math.min(i,6)*60+'ms'});
    r.body=d.innerHTML;return r};
  const leave=(items,then)=>{
    const rows=document.querySelectorAll('#sheets [data-a="notifTap"]');
    items.forEach((n,k)=>{n.r=1;const row=rows[S.notifLog.indexOf(n)];if(row){row.classList.remove('nin');row.style.animationDelay=Math.min(k,6)*50+'ms';row.classList.add('nout')}});
    if(items.some(n=>n.k==='sms'))S.smsSeen=S.staged.map(x=>x.id);
    setTimeout(()=>{S.notifLog=S.notifLog.filter(n=>!items.includes(n));then()},Math.min(items.length,7)*50+320)};
  const redraw=()=>{if(S.locked)return;renderSheets();render()};
  A.readAll=()=>{const items=S.notifLog.filter(n=>!n.r);if(items.length)leave(items,()=>{redraw();toast('All caught up')})};
  A.notifTap=d=>{const n=S.notifLog[+d.i];if(!n||n.r)return;
    leave([n],()=>{if(n.k==='sms'&&S.staged.length&&!S.locked){S.sheets=[];renderSheets();A.reviewNext()}else redraw()})}}

function installPolish(){
  installTiles();installFilters();installCategories();
  /* A switch cannot sit inside a button: the browser splits the card and breaks the page. Make them neighbours. */
  const rp=anReports;anReports=s=>rp(s).replace(/<button class="card" style="display:block;width:100%" (data-a="sheet" data-s="report" data-w="\w+")><div class="fx">([\s\S]*?)(<button class="sw[\s\S]*?<\/button>)<\/div><\/button>/g,
    '<div class="card fx"><button class="rep fx fx1" $1>$2</button>$3</div>');
  COLORS[7]=COLORS[0];   /* the app's gold instead of lime ("Other") */
  /* An older build saved a sample notification. Remove it wherever it was kept. */
  const dr=dataRestore;dataRestore=o=>{dr(o);S.notifLog=(S.notifLog||[]).filter(n=>!n.r&&n.t!=='Test notification'&&(n.t!=='Netflix is due in 2 days'||n.b!=='Amounts stay hidden on your lock screen.'))};
  COLORS[10]=COLORS[0];   /* Personal care: the app's gold, not a pale peach */
  installNotifications();
  /* Banks start without the sample account digits. */
  Object.values(BANKS).forEach(b=>{b.last='';b.acct=''});
  const rv=SH.review;SH.review=()=>{const r=rv();r.body=r.body.replace(/ · ••(?=<\/b>)/,'');return r};

  const hv=homeView;homeView=()=>polishHome(hv());
  streak=()=>{const ex=new Set(S.txns.filter(t=>t.kind==='expense').map(t=>t.date)),first=countFrom();
    let n=0,d=addDays(TODAY,-1);while(d>=first&&!ex.has(d)&&n<400){n++;d=addDays(d,-1)}return n};
  bestStreak=P=>{const first=countFrom();let b=0,c=0;
    for(let d=P.start>first?P.start:first;d<TODAY;d=addDays(d,1)){if(S.txns.some(t=>t.date===d&&t.kind==='expense'))c=0;else{c++;b=Math.max(b,c)}}return b};
  const snap=snapshot;snapshot=()=>{const s=snap();if(!S.txns.length)s.nsDays=0;return s};
  const name=t=>t.merchant||t.note||t.sub||catOf(t.cat).name;
  leaks=r=>{const l=inR(r).filter(t=>t.kind==='expense'&&t.amt<=30000),m={};l.forEach(t=>{const k=name(t);m[k]=(m[k]||0)+t.amt});
    return{n:l.length,total:sum(l,t=>t.amt),top:Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,3)}};
  subsFound=()=>{const from=addDays(TODAY,-45),m={};S.txns.forEach(t=>{if(t.kind==='expense'&&t.recurring&&t.sub==='Subscriptions'&&t.date>=from)m[name(t)]=Math.max(m[name(t)]||0,t.amt)});
    return Object.entries(m).map(([n,a])=>({n,a})).sort((a,b)=>b.a-a.a)};

  /* ---------- insights without made-up numbers ---------- */
  grade=s=>{const c=[];
    if(s.budget)c.push({ok:s.proj<=s.budget,t:'On pace to finish under budget',d:`Projected ${mh(s.proj)} vs ${mh(s.budget)}`});
    if(s.inc)c.push({ok:s.rate>=20,t:'Saving at least 20% of income',d:`You are saving ${s.rate}%`});
    if(s.spent)c.push({ok:s.wants/s.spent<=.35,t:'Wants under 35% of spending',d:`Wants are ${pct(s.wants,s.spent)}% so far`});
    if(S.txns.length)c.push({ok:s.nsDays>=4,t:'At least 4 no-spend days',d:`${s.nsDays} so far this month`});
    const n=c.filter(x=>x.ok).length;
    return c.length?{checks:c,g:['D','C','B','B+','A'][Math.round(n/c.length*4)]}:{checks:[],g:'—'}};
  /* Before the first entry there are no "no spend" days to outline. */
  const hm=heatmap;heatmap=s=>{const d=frag(hm(s));if(!S.txns.length)d.querySelectorAll('button.ns').forEach(b=>b.classList.remove('ns'));return d.innerHTML};
  /* Every card stays; one without the data to draw it says what it needs. */
  const card=(d,title)=>[...d.querySelectorAll('.card')].find(c=>{const b=c.querySelector('b');return b&&b.textContent.includes(title)});
  const blank=(d,title,text)=>{const c=card(d,title);if(c)c.innerHTML=`<b style="font-size:16px">${title}</b><div class="mu" style="margin-top:4px">${text}</div>`};
  const ov=anOverview;anOverview=s=>{
    const d=frag(ov(Object.assign({},s,s.budget?{}:{proj:s.spent||1,budget:0})));
    if(!s.budget){
      blank(d,'Spending forecast','Set a monthly budget to see where this month is heading.');
      d.querySelectorAll('.ctile').forEach(c=>{const t=c.querySelector('small').textContent;if(/budget/i.test(t)){c.querySelector('b').textContent='—';const e=c.querySelector('em');if(e)e.textContent='No budget set'}});
      if(!s.spent)blank(d,'Daily spending','Add an expense to see one bar for each day.');
      else{d.querySelectorAll('svg line[stroke="var(--info)"]').forEach(l=>{const x=l.nextElementSibling;if(x&&/Daily budget/.test(x.textContent))x.remove();l.remove()});
        d.querySelectorAll('svg rect[fill="var(--exp)"]').forEach(r=>r.setAttribute('fill','var(--acc)'));
        d.querySelectorAll('.clg span').forEach(x=>{if(/budget/i.test(x.textContent))x.remove()})}}
    if(!S.txns.length){
      const g=card(d,'Month-end report card');if(g)g.querySelector('.mu').textContent='Your grade appears after your first entries.';
      d.querySelectorAll('.chk').forEach(x=>x.parentElement.remove());
      d.querySelectorAll('.dc.ns').forEach(x=>x.classList.remove('ns'))}
    return d.innerHTML};
  const ac=anCats;anCats=s=>{if(Object.values(s.cat).some(v=>v>0))return ac(s);
    return `<div class="card" style="display:flex;align-items:center;gap:16px"><div class="ring0"><div><div class="mu xs">Spent</div><div class="disp" style="font-size:21px;font-weight:800">${mh(0)}</div></div></div><div class="fx1 mu xs">Your categories appear here once you add an expense.</div></div>`+hint('No spending yet','Each category shows its share and every entry.','Add an expense','data-a="tab" data-t="add"')};
  const hab=anHabits;anHabits=s=>{const d=frag(hab(s));
    if(!wkday().some(x=>x.v))blank(d,'Which days cost you most','Add expenses to compare your weekdays.');
    if(!sum(Object.values(todPattern())))blank(d,'When you spend','Add expenses to see the times of day you spend.');
    if(!leaks(s.P).n)blank(d,'Leak finder','Small spends of ₹300 or less add up here.');
    if(!subsFound().length)blank(d,'Subscription finder','Charges that repeat every month are listed here.');
    if(spendCount()<10){dropSection(d,'Habits spotted');d.firstElementChild.parentElement.insertAdjacentHTML('beforeend',secH('Habits spotted')+hint('Still learning','Habits appear after about 10 expenses.'))}
    return d.innerHTML};
  const tl=txnListHtml;txnListHtml=l=>S.txns.length?tl(l):hint('No entries yet','Everything you add shows up here, newest first.',ACCTS.length?'Add entry':'Add an account',ACCTS.length?'data-a="tab" data-t="add"':'data-a="sheet" data-s="addAcct"');
  const mv=moreView;moreView=()=>{const d=frag(mv());
    if(!S.budgets.total){const t=d.querySelector('.mtile[data-p="budgets"]');t.querySelector('.bg').textContent='Not set';t.querySelector('small').textContent='Tap to set a monthly budget';const b=t.querySelector('.bar');if(b)b.remove()}
    return d.innerHTML};
  const am=SH.addmore;SH.addmore=()=>{const r=am();r.body=r.body.replace('Major currencies are in version 1. ','');return r};

  /* ---------- one quick-unlock switch: Android decides which sensor it shows ---------- */
  const sec=PG.security;PG.security=()=>{const d=frag(sec());
    const sw=k=>d.querySelector(`[data-a="secT"][data-k="${k}"]`);
    if(sw('face'))sw('face').closest('.row').remove();
    if(sw('finger')){const row=sw('finger').closest('.row');row.querySelector('b').textContent='Fingerprint or face unlock';
      const sm=row.querySelector('small');if(sm)sm.textContent='Opens by itself. Face works only if your phone lets apps use it securely'}
    return d.innerHTML};

  /* ---------- open on Home, ask for the fingerprint straight away ---------- */
  const la=lockApp;lockApp=function(){navReset();LOCK.autoTried=false;la();render(true);autoBio()};
  const rl=renderLock;renderLock=function(m){rl(m);autoBio()};
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(S.locked&&!LOCK.busy)LOCK.autoTried=false}else if(S.locked)autoBio()});

  /* ---------- remember where you have been, for Back ---------- */
  const rd=render;render=function(f){
    if(!S.locked&&!S.setup){const n=navSnap();
      if(NAV.cur&&n.k!==NAV.cur.k&&!NAV.going){const top=NAV.hist[NAV.hist.length-1];
        if(n.k==='home/')NAV.hist=[];else if(top&&top.k===n.k)NAV.hist.pop();else NAV.hist.push(NAV.cur)}
      NAV.cur=n}
    return rd(f)};
  installContacts();installBudgets();installExtras();installMaxSave();installCalendar();
  A.back=()=>{goBack()};
  window.vittaroBack=vittaroBack;
  watchKeyboard();
}
