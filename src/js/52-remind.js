/* Local reminders and the widget. This file only decides WHAT should be shown and WHEN; the Android layer fires it.
   Texts are generic on purpose (no names, no amounts) unless "Show amounts on lock screen" is switched on. */
function remHash(k){let h=7;for(let i=0;i<k.length;i++)h=(h*31+k.charCodeAt(i))|0;return Math.abs(h)%2000000000+1000}
function remAt(ds,hhmm){const [y,m,d]=ds.split('-').map(Number),[h,mi]=hhmm.split(':').map(Number);return new Date(y,m-1,d,h,mi,0,0).getTime()}
function remQuiet(ts){
  const n=S.notifSet;if(!n.quiet)return ts;const d=new Date(ts),mins=d.getHours()*60+d.getMinutes();
  const f=s=>{const [h,m]=s.split(':').map(Number);return h*60+m},qs=f(n.qs),qe=f(n.qe);
  const inside=qs>qe?(mins>=qs||mins<qe):(mins>=qs&&mins<qe);if(!inside)return ts;
  const e=new Date(ts);e.setHours(Math.floor(qe/60),qe%60,0,0);if(e.getTime()<=ts)e.setDate(e.getDate()+1);return e.getTime()}
function buildReminders(nowMs,days){
  nowMs=nowMs||Date.now();days=days||14;const n=S.notifSet,P=S.pref,out=[],today=TODAY,add=(key,at,title,body)=>{at=remQuiet(at);if(at>nowMs+30000)out.push({id:remHash(key),at,title,body})};
  if(n.nudge){const hasToday=S.txns.some(t=>t.date===today);for(let i=0;i<days;i++){const ds=addDays(today,i);if(i===0&&hasToday)continue;add('nudge'+ds,remAt(ds,P.nudge),'Anything to add from today?','Takes ten seconds. Cash spends are easy to forget.')}}
  if(n.bill){upcoming(days+(n.lead||2)).forEach(u=>{const at=remAt(addDays(u.date,-(n.lead||2)),'09:00');add('bill'+u.key,at,u.card?'A card bill is due soon':'A bill is due soon',n.lockAmt?(u.name+' is due on '+fdate(u.date)+'.'):'Open Vittaro to see which one.')})}
  if(n.recur)upcoming(days).forEach(u=>{if(u.auto&&!u.card&&u.date>today)add('rc'+u.key,remAt(u.date,'09:00'),'A recurring entry is due','Open Vittaro to add it to your ledger.')});
  if(n.summary){
    if(P.reportW)for(let i=0;i<days;i++){const ds=addDays(today,i);if(D(ds).getDay()===0)add('wk'+ds,remAt(ds,'18:00'),'Your weekly summary is ready','Open Vittaro to see how the week went.')}
    if(P.reportM)for(let i=0;i<days;i++){const ds=addDays(today,i);if(D(ds).getDate()===(P.startDay||1))add('mo'+ds,remAt(ds,'09:00'),'Your monthly summary is ready','Open Vittaro to see how the month went.')}}
  if(n.backup&&S.autoBackup==='off'){const last=(S.backups[0]||{}).d,due=last?addDays(last,7):addDays(today,1);add('bk'+due,remAt(due<today?addDays(today,1):due,'10:00'),'Time for a backup','Your last backup is more than a week old.')}
  if(n.udhar)udharList().filter(u=>u.get>0).forEach(u=>{
    const last=u.hist.filter(t=>t.kind==='lend').map(t=>t.date).sort().pop()||today;
    for(let w=1;w<=8;w++){const ds=addDays(last,14*w);if(ds<=today||ds>addDays(today,days))continue;
      add('ud'+u.n+ds,remAt(ds,'11:00'),'Someone still owes you money',n.lockAmt?(u.n+' still owes you '+mt(u.get)+'.'):'Open Vittaro to see who.')}});
  if(n.goal)S.goals.forEach(g=>{
    if(g.saved>=g.target)return;const m=String(g.by||'').match(/^([A-Za-z]{3})\s+(\d{4})$/),mi=m?MONTHS.indexOf(m[1]):-1;if(mi<0)return;
    const end=new Date(+m[2],mi+1,0),endS=end.getFullYear()+'-'+String(end.getMonth()+1).padStart(2,'0')+'-'+String(end.getDate()).padStart(2,'0');
    [30,7].forEach(b=>{const ds=addDays(endS,-b);if(ds>today&&ds<=addDays(today,days))add('gl'+g.id+b,remAt(ds,'10:00'),'A goal date is coming up',n.lockAmt?(g.name+' needs '+mt(g.target-g.saved)+' more by '+g.by+'.'):'Open Vittaro to see how your goals are doing.')})});
  if(n.budget&&S.budgets.total>0){const s=snapshot();if(s.proj>s.budget&&s.daysLeft>3){const ds=addDays(today,Math.min(3,s.daysLeft-1)||1);add('bp'+ds,remAt(ds,'19:30'),'Your budget needs a look','At this pace the month may end over budget. Open Vittaro for details.')}}
  out.sort((a,b)=>a.at-b.at);return out.slice(0,90)}
/* In-app alerts are also posted as a phone notification when Vittaro is open but in the background. */
function installAlertMirror(){
  const n0=notify;notify=function(o){n0(o);
    try{if(!document.hidden||!Native.p||!Native.p.notifyNow)return;if(o.k==='sms'&&!o.fresh)return;const ok={budget:'budget',unusual:'unusual',goal:'goal',udhar:'udhar',sms:'sms'}[o.k];if(!ok||!S.notifSet[ok])return;
      const g={budget:['Budget alert','Open Vittaro to see which budget.'],unusual:['Unusual spending','Open Vittaro to take a look.'],goal:['Goal milestone','Open Vittaro to celebrate.'],udhar:['Lent & borrowed reminder','Open Vittaro to see who.'],update:['Vittaro update available','Open Vittaro for details.'],sms:['Bank message to review','Open Vittaro to review it.']}[ok];
      Native.p.notifyNow({id:remHash(ok+Date.now()),title:S.notifSet.lockAmt?o.t:g[0],body:S.notifSet.lockAmt?o.b:g[1]}).catch(()=>{})}catch(e){}}}
function widgetState(){const s=snapshot();return S.widgetAmt?{title:'Safe to spend today',amount:mt(s.sts),sub:s.daysLeft+' days left this month'}:{title:'Safe to spend today',amount:'Rs ••••',sub:'Tap to open after unlock'}}
let REM={sig:'',wsig:'',timer:0};
function syncNative(){
  if(!Native.p||S.locked||S.setup||!APP.session)return;
  try{const items=buildReminders(),sig=JSON.stringify(items);if(sig!==REM.sig){REM.sig=sig;Native.p.scheduleReminders({items}).catch(()=>{REM.sig=''})}}catch(e){}
  try{const w=widgetState(),sig=JSON.stringify(w);if(sig!==REM.wsig){REM.wsig=sig;Native.p.setWidget(w).catch(()=>{REM.wsig=''})}}catch(e){}}
function syncSoon(){clearTimeout(REM.timer);REM.timer=setTimeout(syncNative,2500)}
function installRemind(){
  installAlertMirror();
  const r=render;render=function(f){const x=r(f);syncSoon();return x};
  /* Locking masks the widget only while "Show amounts on widget" is off. */
  const lk=lockApp;lockApp=function(){const w=S.widgetAmt&&APP.session?widgetState():{title:'Safe to spend today',amount:'Rs ••••',sub:'Tap to open after unlock'};lk();if(Native.p)Native.p.setWidget(w).catch(()=>{});REM.wsig=''};
  const wt=A.widgetT;A.widgetT=d=>{wt(d);syncNative()};
  setInterval(syncNative,3600000)}
