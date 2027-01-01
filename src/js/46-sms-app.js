/* Real-app SMS handling: turns a parsed bank message into a staged transaction.
   The Android layer calls VittaroSms.ingest([...]) with raw messages after the app is unlocked.
   Messages that arrive while the app is locked are kept by the Android layer until then. */
function smsMinutes(date,time){const [y,m,d]=date.split('-').map(Number),[h,mi]=(time||'00:00').split(':').map(Number);return Math.round(Date.UTC(y,m-1,d,h,mi)/60000)}
function smsMatchAcct(p){
  if(!ACCTS.length)return '';
  const key=p.bank.toLowerCase(),nm=(p.bankName||'').toLowerCase().split(' ')[0];
  let a=p.last&&ACCTS.find(x=>x.last&&x.last.endsWith(p.last.slice(-4)));
  if(!a)a=ACCTS.find(x=>x.name.toLowerCase().includes(key)||(nm&&x.name.toLowerCase().includes(nm)));
  if(!a&&ACCTS.length===1)a=ACCTS[0];
  return (a||ACCTS[0]).id}
function smsGuess(p){
  const m=(p.merchant||'').toUpperCase(),rule=m&&S.rules.find(x=>x.m===m);
  if(p.dir==='debit'){
    if(rule)return{kind:'expense',cat:rule.cat,sub:rule.sub,why:'You filed '+p.merchant+' under '+rule.sub+' '+rule.n+(rule.n===1?' time.':' times.')};
    return{kind:'expense'}}
  if(p.refund)return Object.assign({kind:'refund',why:'Looks like a refund or reversal'+(p.merchant?' from '+p.merchant:'')+'.'},rule?{cat:rule.cat,sub:rule.sub}:{});
  const first=m.split(' ')[0],u=first&&udharList().find(x=>x.get>0&&x.n.toUpperCase().split(' ')[0]===first);
  if(u)return{kind:'receive',person:u.n,why:'Matches the '+mh(u.get)+' you lent '+u.n+'.'};
  if(/\bsalary\b/i.test(p.raw))return{kind:'income',why:'The message mentions salary.'};
  return{kind:null,why:'Not sure. Credits from a person are often shared costs, gifts or repayments.'}}
/* Money really moved: offers, requests, limits and failures are not payments (SmsParser.isPayment is the same list). */
const NOT_PAID=/\b(otp|offer|apply now|pre-?approved|eligible|will be (debited|credited|deducted)|has requested|is requesting|collect request|limit (is|has|was) (now |been )?(revised|increased|updated|changed)|transactions? limit|statement is|failed|declined)\b/i;
const isPayment=raw=>!NOT_PAID.test(String(raw||''));
function ingestSms(msg){
  if(S.locked||S.setup)return 'locked';
  const p=parseAny(msg,TODAY);
  if(p.status==='ignored')return 'ignored';
  const key=p.status==='parsed'?p.bank:p.bank;
  if(!BANKS[key]){const b=SMS_BANKS.find(x=>x.k===key);BANKS[key]={n:p.bankName||(b?b.n:key),acct:'',c:0,last:p.last||''}}
  S.bankInfo=S.bankInfo||{};S.bankInfo[key]=BANKS[key];
  if(S.staged.some(x=>x.raw===p.raw))return 'duplicate';
  if(p.status==='unknown'){BANKS[key].acct=smsMatchAcct({bank:key,bankName:BANKS[key].n,last:''});sendSMS(mkStaged({bank:key,dir:'debit',amt:0,merchant:'',unknown:true,raw:p.raw,sender:msg.sender}));return 'staged'}
  const acct=smsMatchAcct(p);BANKS[key].acct=acct;if(p.last)BANKS[key].last=p.last;
  if(p.ref&&(S.staged.some(x=>x.ref===p.ref&&x.amt===p.amt&&x.bank===key&&x.dir===p.dir)))return 'duplicate';
  const date=p.date||TODAY,time=p.time||NOWTIME;
  const st=mkStaged({bank:key,dir:p.dir,amt:p.amt,merchant:p.merchant,date,time,raw:p.raw,ref:p.ref,last:p.last,guess:smsGuess(p)});
  const near=S.txns.find(t=>t.amt===p.amt&&t.acct===acct&&t.date===date&&(p.ref&&t.ref===p.ref||Math.abs(smsMinutes(t.date,t.time)-smsMinutes(date,time))<=10));
  if(near)st.dup=near.id;
  const other=S.staged.find(o=>!o.pair&&!o.unknown&&o.amt===p.amt&&o.dir!==p.dir&&o.bank!==key&&o.date===date&&Math.abs(smsMinutes(o.date,o.time)-smsMinutes(date,time))<=10);
  if(other){st.pair=other.id;other.pair=st.id;const w='Money left one account and a matching amount reached another.';st.guess=Object.assign({},st.guess,{kind:'transfer',why:w});other.guess=Object.assign({},other.guess,{kind:'transfer',why:w})}
  sendSMS(st);return 'staged'}
window.VittaroSms={ingest(list){return (list||[]).map(m=>ingestSms(m))}};
