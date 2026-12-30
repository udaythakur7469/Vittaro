/* Teaching Vittaro a bank message format (real app only).
   The person taps the amount, the merchant and the word that shows direction in ONE message.
   Vittaro keeps what comes just before each of them as a small rule, and reads later messages from the same sender with it.
   Rules are plain text, saved inside the encrypted data, and included in backups. Nothing is sent anywhere. */
const FMT_STOP=/^(on|via|thru|through|using|ref|refno|upi|dt|date|avl|bal|if|not|call|towards|for)$/i;
const fmtEsc=s=>String(s).replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&');
const fmtTok=w=>String(w||'').toLowerCase().replace(/^[^a-z0-9₹@\/]+|[^a-z0-9₹@\/]+$/g,'');
function fmtHeader(sender){
  const parts=String(sender||'').toUpperCase().replace(/\s/g,'').split('-');
  return parts.length>=3?parts[1]:parts.length===2?(/^[A-Z]{2}$/.test(parts[0])?parts[1]:parts[0]):parts[0]}
function fmtPretty(h){return String(h||'').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())}
function fmtMake(raw,picks,sender,bank){
  const tk=raw.split(' '),a=picks.amt.i,m=picks.mer.i,d=picks.dir.i,pre=(i)=>tk.slice(Math.max(0,i-2),i).map(fmtTok).filter(Boolean);
  return{id:'f'+Date.now().toString(36)+Math.floor(Math.random()*1e4),sender:fmtHeader(sender),bank,amtPre:pre(a),merPre:pre(m),dirWord:fmtTok(tk[d]),dir:picks.dir.v,n:1}}
function fmtApply(rule,raw){
  const low=raw,amtRe=new RegExp((rule.amtPre.length?rule.amtPre.map(fmtEsc).join('\\W+')+'\\W{0,3}':'^')+'(?:rs\\.?|inr|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)','i');
  let am=low.match(amtRe),amt=am?smsMoney(am[1]):0;if(!(amt>0))amt=smsAmount(raw);
  let dir=null;if(rule.dirWord&&new RegExp('(?:^|\\W)'+fmtEsc(rule.dirWord)+'(?:\\W|$)','i').test(raw))dir=rule.dir;
  if(!amt||!dir)return null;
  const tk=raw.split(' '),tt=tk.map(fmtTok);let start=-1;
  if(!rule.merPre.length)start=0;else for(let j=0;j+rule.merPre.length<=tt.length;j++){if(rule.merPre.every((w,k)=>tt[j+k]===w)){start=j+rule.merPre.length;break}}
  const parts=[];if(start>=0)for(let i=start;i<tk.length&&parts.length<5;i++){const w=tk[i];if(i>start&&FMT_STOP.test(fmtTok(w)))break;parts.push(w.replace(/[^A-Za-z0-9 &'@._-]/g,'').replace(/[.]+$/,''));if(/[.,;:]$/.test(w))break}
  return{dir,amt,merchant:parts.join(' ').trim()}}
function fmtExtras(raw,today){
  const tm=raw.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/);
  return{last:(raw.match(/(?:a\/c|ac|acct?|account|card)(?:\s+(?:no\.?|ending|number|with))?\s*[:\-]?\s*(?:[x*•.]+\s*)?(\d{3,4})\b/i)||[])[1]||'',
    date:smsDate(raw,today),time:tm?String(tm[1]).padStart(2,'0')+':'+tm[2]:null,
    ref:(raw.match(/(?:ref(?:erence)?(?:\s*no\.?)?|upi|utr|rrn|txn\s*id|tid)\s*[:\-]?\s*(\d{6,})/i)||[])[1]||'',
    refund:/\b(refund|reversal|reversed|cashback)\b/i.test(raw)}}
/* Used by ingestSms in place of parseSms. */
function parseAny(msg,today){
  const raw=String(msg.body||'').replace(/\s+/g,' ').trim(),h=fmtHeader(msg.sender);
  for(const r of (S.fmtRules||[])){if(r.sender!==h)continue;const x=fmtApply(r,raw);
    if(x){r.n=(r.n||0)+1;return Object.assign({status:'parsed',bank:r.sender,bankName:r.bank,raw,learned:true},x,fmtExtras(raw,today))}}
  const p=parseSms(msg,today);
  if(p.status==='ignored'&&p.reason==='sender'&&/^[A-Z][A-Z0-9]{3,10}$/.test(h)){
    const q=parseSms({sender:'HDFCBK',body:msg.body},today);
    if(q.status==='parsed'||q.status==='unknown')return{status:'unknown',bank:h,bankName:fmtPretty(h)+' (new bank)',raw}}
  return p}
function fmtFill(st,x,raw,today,extras){
  Object.assign(st,{amt:x.amt,dir:x.dir,merchant:x.merchant,unknown:false,ago:'just now'},extras.date?{date:extras.date}:{},extras.time?{time:extras.time}:{},{ref:extras.ref,last:extras.last});
  st.guess=smsGuess({dir:x.dir,merchant:x.merchant,raw,refund:extras.refund})}
function installTeach(){
  const t0=SH.teach;
  SH.teach=()=>{const r=t0(),T=S.teach,st=T&&S.staged.find(x=>x.id===T.id);
    if(st&&BANKS[st.bank])r.body=r.body.replace('value="AU Small Finance Bank"','value="'+esc(String(BANKS[st.bank].n).replace(/ \(new bank\)$/,''))+'"');return r};
  A.teachSave=()=>{
    const T=S.teach,st=S.staged.find(x=>x.id===T.id);if(!T||!st)return;
    const nm=(($('#tbn')||{}).value||'').trim()||String(BANKS[st.bank].n).replace(/ \(new bank\)$/,'');
    const rule=fmtMake(st.raw,T.picks,st.sender||st.bank,nm);
    const same=(S.fmtRules||[]).find(x=>x.sender===rule.sender&&x.dirWord===rule.dirWord&&JSON.stringify(x.amtPre)===JSON.stringify(rule.amtPre)&&JSON.stringify(x.merPre)===JSON.stringify(rule.merPre));
    if(same){same.bank=nm;same.n=(same.n||0)+1}else{S.fmtRules=(S.fmtRules||[]).concat([rule])}
    const key=rule.sender;if(!BANKS[key])BANKS[key]={n:nm,acct:'',c:0,last:''};BANKS[key].n=nm;S.bankInfo=S.bankInfo||{};S.bankInfo[key]=BANKS[key];
    const ex=fmtExtras(st.raw,TODAY),x=fmtApply(rule,st.raw)||{amt:T.picks.amt.v,dir:T.picks.dir.v,merchant:T.picks.mer.v};
    if(!x.merchant)x.merchant=T.picks.mer.v;
    st.bank=key;fmtFill(st,x,st.raw,TODAY,ex);BANKS[key].acct=smsMatchAcct({bank:key,bankName:nm,last:ex.last});
    let more=0;S.staged.forEach(o=>{if(o===st||!o.unknown||fmtHeader(o.sender||o.bank)!==rule.sender)return;const y=fmtApply(rule,o.raw);if(y){o.bank=key;fmtFill(o,y,o.raw,TODAY,fmtExtras(o.raw,TODAY));more++}});
    if(!S.customBanks.includes(nm))S.customBanks.push(nm);
    S.teach=null;S.sheets=[];toast('Format saved'+(more?'. '+more+' waiting '+(more===1?'message was':'messages were')+' read too':'. Messages like this will be read automatically'),'sparkle');startReview(st.id)};
  A.fmtDel=d=>{S.fmtRules=(S.fmtRules||[]).filter(x=>x.id!==d.id);render();toast('Format removed. Those messages will need teaching again','trash')};
  const pr=PG.rules;
  PG.rules=()=>{const h=pr();if(!(S.fmtRules||[]).length)return h;const mark='<div class="sec"><h3>Merchants it learned</h3>',i=h.indexOf(mark);if(i<0)return h;
    const rows=S.fmtRules.map(r=>`<div class="row"><span class="ci sm" style="--c:var(--acc)">${ic('sms')}</span><div class="m"><b>${esc(r.bank)}</b><small>Messages from ${esc(r.sender)}</small></div><span class="badge" style="--c:var(--info)">${r.n||0}×</span><button class="btn sm ghost" data-a="fmtDel" data-id="${r.id}" aria-label="Remove format">${ic('trash')}</button></div>`).join('');
    return h.slice(0,i)+`<div class="sec"><h3>Formats you taught</h3><span class="mu xs">${S.fmtRules.length}</span></div><div class="list" style="margin-bottom:6px">${rows}</div>`+h.slice(i)}}
