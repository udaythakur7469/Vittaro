/* App-only: Max savings. No target amount: keep as much of this month's income as you can and beat your own past months. */
const wholeRupees=v=>Math.round(v/100)*100;
/* Everyday spending only: recurring entries and single purchases above a tenth of income happen once, so they are
   never multiplied across the rest of the month. Bills still due are added separately. */
const EARLY_DAYS=7;
const everyday=(l,limit)=>sum(l.filter(t=>t.kind==='expense'&&!t.recurring&&t.amt<=limit),t=>t.amt);
/* Your usual everyday spend per day over the last three months that have entries, or null without any. */
function usualPace(limit){
  const first=S.txns.reduce((a,t)=>t.date<a?t.date:a,TODAY);let total=0,days=0;
  for(let k=1;k<=3;k++){const P=periodAt(k),l=inR(P);if(!l.some(t=>t.kind==='expense'))continue;
    total+=everyday(l,limit);days+=diffDays(P.end,first>P.start?first:P.start)+1}
  return days>=EARLY_DAYS?total/days:null}
function savingsNow(){
  const s=snapshot(),has=s.inc>0;
  const past=[];
  for(let k=1;k<=12;k++){const P=periodAt(k),l=inR(P),inc=incomeSum(l);if(inc>0)past.push({k,P,saved:inc-spendNet(l)})}
  const last=past.find(x=>x.k===1)||null,best=past.length?past.reduce((a,b)=>b.saved>a.saved?b:a):null;
  /* This month's pace, steadied by your usual pace. With no history, wait for a week of this month. */
  const limit=s.inc/10,mine=everyday(s.L,limit),usual=has?usualPace(limit):null,left=s.daysLeft-1;
  const pace=usual!==null?(mine+usual*EARLY_DAYS)/(s.elapsed+EARLY_DAYS):s.elapsed>=EARLY_DAYS?mine/s.elapsed:null;
  const known=has&&(pace!==null||left===0),further=known?(pace||0)*left:0;
  return{has,inc:s.inc,spent:s.spent,bills:s.billsAhead,further,
    saved:s.inc-s.spent,known,expected:known?wholeRupees(s.inc-s.spent-s.billsAhead-further):0,
    rate:has?Math.round((s.inc-s.spent)/s.inc*100):0,early:s.elapsed<EARLY_DAYS,last,best,P:s.P,daysLeft:s.daysLeft}}
const periodName=P=>fdate(P.start)+' – '+fdate(P.end);
function savingsVerdict(m){
  if(!m.known)return'The month-end estimate starts on day '+EARLY_DAYS+'.';
  if(m.expected<0)return'You are on course to spend more than you earn this month.';
  if(!m.best)return'Your first month. Next month you will have this one to beat.';
  if(m.expected>m.best.saved)return'On course for your best month yet.';
  if(m.last&&m.expected>=m.last.saved)return`Ahead of last month. Best so far: ${mh(m.best.saved)}.`;
  const t=m.last||m.best;return`${mh(t.saved-m.expected)} behind ${m.last?'last month':'your best month'}.`}
const expectedText=m=>!m.known?'—':m.expected<0?'Over by '+mh(-m.expected):mh(m.expected);
function savingsHomeCard(){
  const card=(body,attrs)=>`<div class="card msave tap" role="button" ${attrs}><div class="fx"><span class="ci sm" style="--c:var(--acc)">${ic('piggy')}</span><b class="fx1">Max savings</b></div>${body}</div>`;
  if(!S.maxSave)return card('<div class="mu">Keep as much of your income as you can, without setting a goal.</div><button class="btn sm" data-a="maxT">Turn on</button>','data-a="goMore" data-p="goals"');
  const m=savingsNow();
  if(!m.has)return card('<div class="mu">Add this month’s income to see how much you are saving.</div><button class="btn sm" data-a="addKind" data-k="income">Add income</button>','data-a="addKind" data-k="income"');
  return card(`<div class="msrow"><div><small class="mu">Saved so far</small><b class="disp">${m.saved<0?'Over by '+mh(-m.saved):mh(m.saved)}</b></div><div><small class="mu">Expected by ${fdate(m.P.end)}</small><b class="disp">${expectedText(m)}</b></div></div><div class="mu">${savingsVerdict(m)}</div>`,'data-a="goMore" data-p="goals"')}
function savingsPanel(){
  const head=`<div class="row"><span class="ci" style="--c:var(--acc)">${ic('piggy')}</span><div class="m"><b>Max savings</b><small>No target needed</small></div>${toggle(!!S.maxSave,'maxT','')}</div>`;
  if(!S.maxSave)return`<div class="list">${head}</div>`;
  const m=savingsNow(),line=(l,v)=>`<div class="msline"><span class="mu">${l}</span><b>${v}</b></div>`;
  if(!m.has)return`<div class="list">${head}</div><div class="card none"><b>No income yet this month</b><div class="mu">Record your salary or other income and this fills in.</div><button class="btn sm" data-a="addKind" data-k="income">Add income</button></div>`;
  return`<div class="list">${head}</div><div class="card msave"><b>${periodName(m.P)}</b>
    ${line('Income',mh(m.inc))}${line('Spent so far',mh(m.spent))}
    ${line('Saved so far',(m.saved<0?'Over by '+mh(-m.saved):mh(m.saved)+' · '+m.rate+'%'))}
    ${line('Bills still due',mh(m.bills))}${line('Likely further spending',m.known?mh(wholeRupees(m.further)):'—')}
    ${line('Expected savings',expectedText(m))}
    ${line('Last month',m.last?mh(m.last.saved):'No record')}${line('Best month',m.best?mh(m.best.saved)+' · '+periodName(m.best.P):'No record')}
    <div class="mu">${savingsVerdict(m)}${m.early&&m.known?' It is early in the month, so the estimate is rough.':''}</div>
    <div class="mu xs">The estimate repeats your everyday spending, not purchases above a tenth of your income. Add rent and other large payments under Bills so they are counted.</div></div>`}
/* After money goes out, say what it did to the month's expected savings. */
function reportSpend(before){
  if(!before)return;const m=savingsNow();
  if(m.has&&m.spent>before.spent)toast(m.known?'Expected savings now '+expectedText(m):'Saved so far now '+mh(m.saved),'piggy')}
function installMaxSave(){
  const hv=homeView;homeView=()=>{const d=frag(hv()),hero=d.querySelector('.hero');hero.insertAdjacentHTML('afterend',savingsHomeCard());return d.innerHTML};
  const pg=PG.goals;PG.goals=()=>{
    if(!S.goals.length)return hdr('Goals','Small steps, real money','<button class="ib" data-a="sheet" data-s="goalNew" aria-label="New goal">'+ic('plus')+'</button>',true)+savingsPanel()
      +zeroCard('flag','No goals yet','Save towards something you want, such as a trip or a new laptop, and watch it grow.','New goal','data-a="sheet" data-s="goalNew"');
    const d=frag(pg());d.querySelector('.hdr').insertAdjacentHTML('afterend',savingsPanel());return d.innerHTML};
  A.maxT=()=>{S.maxSave=!S.maxSave;render();toast(S.maxSave?'Max savings is on':'Max savings is off','piggy')};
  const watch=name=>{const f=A[name];A[name]=d=>{const before=S.maxSave?savingsNow():null;f(d);reportSpend(before)}};
  watch('save');watch('rvConfirm')}
