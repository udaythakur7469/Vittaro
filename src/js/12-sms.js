/* Bank SMS parser. Plain deterministic rules, no AI, no DOM access, no network.
   parseSms({sender, body}) returns one of:
     {status:'ignored', reason}
     {status:'unknown', bank, raw}                                   known bank, message not understood
     {status:'parsed', bank, dir, amt, merchant, last, date, time, ref, refund, raw}
   amt is in paise. date is 'YYYY-MM-DD' or null. time is 'HH:MM' or null.
   The sender patterns and message shapes come from public examples. They are a starting
   point and must be confirmed against real messages on a real phone. */

const SMS_BANKS=[
  {k:'SBI',n:'State Bank of India',re:/^(SBI|CBSSBI|ATMSBI|SBMSMS)/},
  {k:'PNB',n:'Punjab National Bank',re:/^PNB/},
  {k:'HDFC',n:'HDFC Bank',re:/^HDFC/},
  {k:'ICICI',n:'ICICI Bank',re:/^ICICI/},
  {k:'AXIS',n:'Axis Bank',re:/^AXIS/},
  {k:'KOTAK',n:'Kotak Mahindra Bank',re:/^(KOTAK|KMBL)/},
  {k:'BOB',n:'Bank of Baroda',re:/^(BOB|BARODA)/},
  {k:'CANARA',n:'Canara Bank',re:/^CAN(ARA|BNK)/},
  {k:'IDFC',n:'IDFC First Bank',re:/^IDFC/},
  {k:'INDUSIND',n:'IndusInd Bank',re:/^INDUS/},
  {k:'YES',n:'Yes Bank',re:/^YES(BNK|BK|BANK)/},
  {k:'UNION',n:'Union Bank of India',re:/^(UNIONB|UBOI|UNIBNK)/},
  {k:'BOI',n:'Bank of India',re:/^(BOI|BANKOF)/},
  {k:'INDIAN',n:'Indian Bank',re:/^(INDBNK|INDIANB)/},
  {k:'PSB',n:'Punjab and Sind Bank',re:/^(PSB|PUNSIN)/},
  {k:'FEDERAL',n:'Federal Bank',re:/^(FEDBNK|FEDERAL)/},
  {k:'IPPB',n:'India Post Payments Bank',re:/^(IPPB|IPBMSG)/},
  {k:'AU',n:'AU Small Finance Bank',re:/^(AUBANK|AUSFB)/}
];
const SMS_MONTHS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};

function smsBankOf(sender){
  if(!sender)return null;const parts=String(sender).toUpperCase().replace(/\s/g,'').split('-');
  const tok=parts.length>=3?parts[1]:parts.length===2?(/^[A-Z]{2}$/.test(parts[0])?parts[1]:parts[0]):parts[0];
  for(const b of SMS_BANKS)if(b.re.test(tok))return b;return null}

function smsMoney(s){return Math.round(parseFloat(String(s).replace(/,/g,''))*100)}

function smsAmount(t){
  const re=/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/ig;let m;
  while((m=re.exec(t))){const before=t.slice(Math.max(0,m.index-16),m.index).toLowerCase();
    if(/(bal|balance|limit|avl|available|clr|outstanding|due)\W*$/.test(before))continue;
    const v=smsMoney(m[1]);if(v>0)return v}
  const re2=/([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr)\b/ig;
  while((m=re2.exec(t))){const v=smsMoney(m[1]);if(v>0)return v}
  return 0}

function smsDate(t,today){
  let m=t.match(/\b(\d{1,2})[-\/. ]?([A-Za-z]{3})[a-z]*[-\/. ,]*(\d{2,4})\b/);
  if(m&&SMS_MONTHS[m[2].toLowerCase()])return smsYmd(+m[3],SMS_MONTHS[m[2].toLowerCase()],+m[1]);
  m=t.match(/\b([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})\b/);
  if(m&&SMS_MONTHS[m[1].toLowerCase()])return smsYmd(+m[3],SMS_MONTHS[m[1].toLowerCase()],+m[2]);
  m=t.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})\b/);
  if(m)return smsYmd(+m[3],+m[2],+m[1]);
  m=t.match(/\b(\d{1,2})[-\/]([A-Za-z]{3})\b/);
  if(m&&SMS_MONTHS[m[2].toLowerCase()]&&today)return smsYmd(+today.slice(0,4),SMS_MONTHS[m[2].toLowerCase()],+m[1]);
  return null}
function smsYmd(y,mo,d){if(y<100)y+=2000;if(mo<1||mo>12||d<1||d>31||y<2000||y>2100)return null;return y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0')}

function smsMerchant(t,dir){
  let m=t.match(/\bfor\s+UPI[-\/]\s*([A-Za-z0-9][A-Za-z0-9 &'_-]{1,30}?)(?=\s+(?:ref|on|if|not|call)|[.;,]|$)/i);if(m)return m[1].trim();
  m=t.match(/;\s*([A-Za-z0-9][A-Za-z0-9 &'_.-]{1,30}?)\s+credited\b/i);if(m)return m[1].trim();
  m=t.match(/\bVPA\s+([\w.\-]+)@[\w]+/i);if(m)return smsPretty(m[1]);
  m=t.match(/\b(?:to|at)\s+([\w.\-]+)@[\w]+/i);if(dir==='debit'&&m)return smsPretty(m[1]);
  m=t.match(/\b(?:from|by)\s+([\w.\-]+)@[\w]+/i);if(dir==='credit'&&m)return smsPretty(m[1]);
  const re=new RegExp('\\b(?:'+(dir==='credit'?'from|by':'to|at')+')\\s+(?:VPA\\s+)?([A-Za-z0-9@][^.;,\\n]*?)(?=\\s+(?:on|via|thru|through|using|ref|refno|upi|dt|date|avl|bal|if|not|call|towards|for)\\b|\\s*\\(|[.;,]|$)','ig');let x;
  while((x=re.exec(t))){const c=x[1].trim();
    if(!c||/^(a\/c|acct|account|card|your|the|rs|inr|₹|neft|imps|rtgs|mobile|\d)/i.test(c))continue;
    if(/^(NEFT|IMPS|RTGS)\b/i.test(c))continue;
    return c.replace(/@[\w.]+$/,m2=>'').trim()}
  return ''}
function smsPretty(s){return String(s).replace(/[._\-]+/g,' ').replace(/\d{6,}/g,'').trim().replace(/\b\w/g,c=>c.toUpperCase())}

function parseSms(msg,today){
  const raw=String(msg.body||'').replace(/\s+/g,' ').trim(),bank=smsBankOf(msg.sender);
  if(!bank)return{status:'ignored',reason:'sender'};
  if(!raw)return{status:'ignored',reason:'empty'};
  const low=raw.toLowerCase();
  if(/\b(otp|one[- ]time|verification code|do not share|never share|cvv)\b/.test(low))return{status:'ignored',reason:'otp'};
  if(/\b(failed|declined|unsuccessful|not successful|could not be processed|reversal failed|insufficient)\b/.test(low))return{status:'ignored',reason:'failed'};
  if(/\b(will be debited|to be debited|will be auto|scheduled|e-?mandate|mandate|upcoming|payment due|minimum (?:amount )?due|total (?:amt|amount) due|due (?:date|on|by)|statement|bill (?:is )?(?:generated|due))\b/.test(low))return{status:'ignored',reason:'notice'};
  const di=low.search(/\b(debited|debit|spent|sent|paid|withdrawn|purchase|purchased|payment of|transferred from|dr)\b/),ci=low.search(/\b(credited|credit|received|deposited|refund|refunded|reversed|reversal|cr)\b/);
  const hasAcct=/\b(a\/c|acct|account|card|upi)\b/i.test(raw);
  if(/\b(offer|reward points|limited period|pre-?approved|click here|apply now|win )\b/.test(low)&&!hasAcct)return{status:'ignored',reason:'promo'};
  const amt=smsAmount(raw);
  let dir=null;
  if(di>=0&&(ci<0||di<ci))dir='debit';else if(ci>=0&&(di<0||ci<di))dir='credit';
  if(/\bcredit card\b/.test(low)&&dir==='credit'&&di<0&&!/\b(credited|refund|reversed|received)\b/.test(low))dir=null;
  if(!amt||!dir){
    if(/\b(debit|credit|paid|spent|sent|received|withdraw|transfer|purchase|txn|transaction)/.test(low)&&/\d/.test(low)&&!/\b(bal(ance)?|avl)\b[^.]*$/.test(low.slice(0,25)))return{status:'unknown',bank:bank.k,raw};
    return{status:'ignored',reason:'not a transaction'}}
  const last=(raw.match(/(?:a\/c|ac|acct?|account|card)(?:\s+(?:no\.?|ending|number|with))?\s*[:\-]?\s*(?:[x*•.]+\s*)?(\d{3,4})\b/i)||[])[1]||'';
  const tm=raw.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/);
  const ref=(raw.match(/(?:ref(?:erence)?(?:\s*no\.?)?|upi|utr|rrn|txn\s*id|tid)\s*[:\-]?\s*(\d{6,})/i)||[])[1]||'';
  return{status:'parsed',bank:bank.k,bankName:bank.n,dir,amt,merchant:smsMerchant(raw,dir),last,date:smsDate(raw,today),time:tm?String(tm[1]).padStart(2,'0')+':'+tm[2]:null,ref,refund:/\b(refund|reversal|reversed|cashback)\b/.test(low),raw}}
