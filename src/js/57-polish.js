/* App-only polish: honest empty states, greeting, automatic quick unlock, Back button, typing layout.
   Demo mode never calls installPolish(), so the frozen design reference stays the same. */
const NAV={hist:[],cur:null,going:false};
const navSnap=()=>({tab:S.tab,nav:(S.nav[S.tab]||[]).slice(),k:S.tab+'/'+(S.nav[S.tab]||[]).map(x=>x.p).join('/')});
function navReset(){S.tab='home';S.nav={home:[],txns:[],analytics:[],more:[]};S.sheets=[];S.f={q:'',kind:'all',acct:'all',open:false};S.an.tab='overview';NAV.hist=[];NAV.cur=null}
function goBack(){
  const prev=NAV.hist.pop();
  if(prev){S.tab=prev.tab;if(S.nav[prev.tab])S.nav[prev.tab]=prev.nav.slice()}
  else if(navSnap().k!=='home/'){S.tab='home';S.nav.home=[]}
  else return false;
  NAV.going=true;S.sheets=[];render(true);NAV.going=false;return true}
/* The Android Back button calls this. false means "nothing left to go back to". */
function vittaroBack(){
  if(S.setup){if(S.setup.step>0&&S.setup.step<6){A.suBack();return true}return false}
  if(S.locked){if(LOCK.phase!=='enter'){A.lockBack();return true}return false}
  if(S.sheets.length){closeSheet();return true}
  return goBack()}

function greeting(h){return h>=5&&h<12?'Good morning':h>=12&&h<17?'Good afternoon':h>=17&&h<21?'Good evening':'Good night'}
const spendCount=()=>S.txns.filter(t=>t.kind==='expense').length;
const foodDeliveries=()=>S.txns.filter(t=>t.kind==='expense'&&t.sub==='Food delivery'&&t.date>=addDays(TODAY,-90)).length;
function frag(h){const d=document.createElement('div');d.innerHTML=h;return d}
function dropSection(d,title){const s=[...d.querySelectorAll('.sec')].find(x=>x.querySelector('h3').textContent===title);if(!s)return;const n=s.nextElementSibling;if(n)n.remove();s.remove()}
function insightCards(){
  const card=(c,i,t,p)=>`<div class="ins" style="--c:${c}"><span class="ci" style="--c:${c}">${ic(i)}</span><h4>${t}</h4><p>${p}</p></div>`;let h='';
  const lk=leaks(snapshot().P),sb=subsFound();
  if(lk.n>=3)h+=card('var(--acc)','search','Small things, big total',`${lk.n} spends of ₹300 or less added up to <b>${mh(lk.total)}</b> this month.${lk.top[0]&&lk.top[0][0]?' Most of it went to '+esc(lk.top[0][0])+'.':''}`);
  if(sb.length){const m=sum(sb,x=>x.a);h+=card('var(--info)','repeat',sb.length+(sb.length===1?' subscription':' subscriptions')+' found',`<b>${mh(m)}</b> a month, or ${mh(m*12)} a year.`)}
  if(foodDeliveries()>=3)h+=card('var(--exp)','flame','Weekend food habit',weekendDelivery()+'% of your food delivery spending happens Friday to Sunday.');
  return h}
function polishHome(html){
  const d=frag(html),s=snapshot();
  const t=d.querySelector('.hdr .t'),sub=d.querySelector('.hdr .s');
  if(t)t.textContent=greeting(new Date().getHours());
  if(sub&&!s.budget)sub.textContent=DAYS[D(TODAY).getDay()]+', '+fdate(TODAY);
  const st=d.querySelectorAll('.stat span');
  if(st.length===4){
    const prev=spendNet(inR(periodAt(1)).filter(x=>x.date<=addDays(periodAt(1).start,s.elapsed-1)));
    if(!prev){st[1].textContent='This month';st[1].className='mu'}
    if(!s.inc){st[2].textContent='Add income to see this';st[2].className='mu';d.querySelectorAll('.stat b')[2].textContent='—';const mini=d.querySelectorAll('.mini b')[2];if(mini)mini.textContent='—'}
    const n=streak();d.querySelectorAll('.stat b')[3].textContent=n+(n===1?' day':' days');if(!n)st[3].textContent='Days without spending'}
  if(!s.ups.length)dropSection(d,'Coming up');
  if(!Object.keys(S.budgets.cats).length)dropSection(d,'Budget watch');
  if(!S.goals.length)dropSection(d,'Goals');
  dropSection(d,'Noticed for you');
  const cards=insightCards(),recent=[...d.querySelectorAll('.sec')].find(x=>x.querySelector('h3').textContent==='Recent');
  if(cards&&recent)recent.insertAdjacentHTML('beforebegin',secH('Noticed for you')+`<div class="hs">${cards}</div>`);
  return d.innerHTML}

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

function installPolish(){
  /* Banks start without the sample account digits. */
  Object.values(BANKS).forEach(b=>{b.last='';b.acct=''});
  const rv=SH.review;SH.review=()=>{const r=rv();r.body=r.body.replace(/ · ••(?=<\/b>)/,'');return r};

  const hv=homeView;homeView=()=>polishHome(hv());
  streak=()=>{const ex=new Set(S.txns.filter(t=>t.kind==='expense').map(t=>t.date)),first=S.txns.reduce((a,t)=>t.date<a?t.date:a,TODAY);
    let n=0,d=addDays(TODAY,-1);while(d>=first&&!ex.has(d)&&n<400){n++;d=addDays(d,-1)}return n};
  bestStreak=P=>{const first=S.txns.reduce((a,t)=>t.date<a?t.date:a,TODAY);let b=0,c=0;
    for(let d=P.start>first?P.start:first;d<TODAY;d=addDays(d,1)){if(S.txns.some(t=>t.date===d&&t.kind==='expense'))c=0;else{c++;b=Math.max(b,c)}}return b};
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
    c.push({ok:s.nsDays>=4,t:'At least 4 no-spend days',d:`${s.nsDays} so far this month`});
    const n=c.filter(x=>x.ok).length;return{checks:c,g:['D','C','B','B+','A'][Math.round(n/c.length*4)]}};
  /* Days before your first entry are not "no-spend days". */
  const snap=snapshot;snapshot=()=>{const s=snap(),first=S.txns.reduce((a,t)=>t.date<a?t.date:a,TODAY);let n=0;
    for(let d=s.P.start>first?s.P.start:first;d<TODAY;d=addDays(d,1))if(!s.dm[d])n++;s.nsDays=n;return s};
  const ov=anOverview;anOverview=s=>{
    let h=ov(s);if(s.budget)return h;
    const d=frag(h);
    d.querySelectorAll('.card').forEach(c=>{const b=c.querySelector('b');if(b&&b.textContent==='Spending forecast')c.remove()});
    d.querySelectorAll('.ctile').forEach(c=>{if(/Over daily budget|Daily budget/.test(c.textContent))c.remove()});
    d.querySelectorAll('svg line[stroke="var(--info)"]').forEach(l=>{const x=l.nextElementSibling;if(x&&/Daily budget/.test(x.textContent))x.remove();l.remove()});
    d.querySelectorAll('svg rect[fill="var(--exp)"]').forEach(r=>r.setAttribute('fill','var(--acc)'));
    d.querySelectorAll('.clg span').forEach(x=>{if(/budget/i.test(x.textContent))x.remove()});
    return d.innerHTML};
  const hab=anHabits;anHabits=s=>{
    if(!spendCount())return `<div class="card"><b>No habits yet</b><div class="mu" style="margin-top:4px">They appear after you record some spending.</div></div>`;
    const d=frag(hab(s)),drop=title=>d.querySelectorAll('.card').forEach(c=>{const b=c.querySelector('b');if(b&&b.textContent===title)c.remove()});
    if(!wkday().some(x=>x.v))drop('Which days cost you most');
    if(!leaks(s.P).n)drop('Leak finder');
    if(!subsFound().length)drop('Subscription finder');
    if(spendCount()<10)dropSection(d,'Habits spotted');
    return d.innerHTML};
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
  A.back=()=>{goBack()};
  window.vittaroBack=vittaroBack;
  watchKeyboard();
}
