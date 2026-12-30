/* Budget and unusual-spending alerts while Vittaro is closed (real app, Android only).
   Each time the app syncs, it hands the Android layer a small "alert sheet": budget limits and what is spent so far,
   merchant rules, typical amounts, and bank formats you taught. No transactions, no account numbers, no message text.
   Android keeps it in Keystore-encrypted storage that does not need your PIN, and uses it when a bank message arrives
   while Vittaro is closed. Switch it off in Notifications and it is deleted. Details: GUIDE.md. */
function alertMs(ds,end){const [y,m,d]=ds.split('-').map(Number);return new Date(y,m-1,d+(end?1:0),0,0,0,0).getTime()}
function buildAlertSheet(){
  const s=snapshot(),P=s.P,catV=Object.assign({},s.cat);let spent=s.spent;
  /* messages waiting for review were already counted by Android, so count them here too */
  S.staged.forEach(x=>{if(x.unknown||x.dir!=='debit'||!x.amt||x.date<P.start||x.date>P.end)return;
    spent+=x.amt;const c=x.guess&&x.guess.cat;if(c)catV[c]=(catV[c]||0)+x.amt});
  const cats={};Object.keys(S.budgets.cats||{}).forEach(id=>{const b=S.budgets.cats[id];if(b>0)cats[id]={n:catOf(id).name,b,v:catV[id]||0}});
  const since=addDays(TODAY,-90),sums={},cnt={};
  S.txns.forEach(t=>{if(t.kind!=='expense'||t.recurring||t.date<since)return;sums[t.cat]=(sums[t.cat]||0)+t.amt;cnt[t.cat]=(cnt[t.cat]||0)+1});
  const avg={};Object.keys(sums).forEach(c=>{avg[c]=Math.round(sums[c]/cnt[c])});
  const rules={};S.rules.forEach(r=>{if(r.m&&r.cat)rules[String(r.m).toUpperCase()]=r.cat});
  const n=S.notifSet;
  return{v:1,startMs:alertMs(P.start,false),endMs:alertMs(P.end,true),budget:S.budgets.total>0?S.budgets.total:0,spent,cats,rules,avg,
    fmt:(S.fmtRules||[]).map(r=>({sender:r.sender,amtPre:r.amtPre,merPre:r.merPre,dirWord:r.dirWord,dir:r.dir})),
    set:{budget:!!n.budget,unusual:!!n.unusual,lockAmt:!!n.lockAmt,quiet:!!n.quiet,qs:n.qs,qe:n.qe,a80:!!S.budgets.alert80,a100:!!S.budgets.alert100}}}
let ALS={sig:''};
function alertsWanted(){return !!(Native.p&&Native.p.setAlertSheet&&S.smsOn&&S.notifSet.closed!==0)}
function syncAlertSheet(){
  if(!Native.p||!Native.p.setAlertSheet||S.locked||S.setup||!APP.session)return;
  try{
    if(!alertsWanted()){if(ALS.sig!=='off'){ALS.sig='off';Native.p.clearAlertSheet().catch(()=>{ALS.sig=''})}return}
    const json=JSON.stringify(buildAlertSheet());if(json===ALS.sig)return;ALS.sig=json;
    Native.p.setAlertSheet({json}).catch(()=>{ALS.sig=''})}catch(e){}}
function installAlertSheet(){
  const sn=syncNative;syncNative=function(){sn();syncAlertSheet()};
  const ww=wipeAll;wipeAll=async function(){try{Native.p&&Native.p.clearAlertSheet&&await Native.p.clearAlertSheet()}catch(e){}return ww()};
  const nt=A.notT;A.notT=d=>{if(d.k==='closed'&&S.notifSet.closed===undefined)S.notifSet.closed=1;nt(d)};
  const pn=PG.notifs;
  PG.notifs=()=>{if(S.notifSet.closed===undefined)S.notifSet.closed=1;const h=pn(),mark='<span class="flab">Privacy and timing</span>',i=h.indexOf(mark);if(i<0||!Native.p)return h;
    const row=`<span class="flab">While Vittaro is closed</span><div class="list">${srow('shield','var(--warn)','Budget and unusual-spending alerts','Needs bank messages switched on',toggle(S.notifSet.closed!==0,'notT','data-k="closed"'))}</div><div class="note" style="--c:var(--warn)">${ic('shield')}<div>Your data is locked behind your PIN, so Android cannot read it while Vittaro is closed. To warn you anyway, Vittaro keeps a small sheet of budget numbers, your merchant rules and typical amounts in Android's protected storage, which does not need your PIN. It has no list of transactions, no account numbers and no message text. Switch this off and it is deleted.</div></div>`;
    return h.slice(0,i)+row+h.slice(i)}}
