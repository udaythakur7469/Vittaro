'use strict';
/* ============ helpers ============ */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let TODAY='2026-12-19', NOWTIME='09:15';
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const D=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const addDays=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)};
const diffDays=(a,b)=>Math.round((D(a)-D(b))/864e5);
function setClock(){const n=new Date();TODAY=iso(n);NOWTIME=String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0')}
const weekStart=s=>addDays(s,-((D(s).getDay()+6)%7));
const fdate=s=>{const d=D(s);return d.getDate()+' '+MONTHS[d.getMonth()]};
const fdateY=s=>fdate(s)+' '+D(s).getFullYear();
function dayLabel(s){const n=diffDays(TODAY,s);if(n===0)return 'Today';if(n===1)return 'Yesterday';const d=D(s);return DAYS[d.getDay()]+', '+d.getDate()+' '+MONTHS[d.getMonth()]}
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const CUR={INR:{s:'₹',n:'Indian rupee',r:1},USD:{s:'$',n:'US dollar',r:85.2},EUR:{s:'€',n:'Euro',r:92.4},GBP:{s:'£',n:'British pound',r:107.6},AED:{s:'د.إ',n:'UAE dirham',r:23.2},SGD:{s:'S$',n:'Singapore dollar',r:63.5},JPY:{s:'¥',n:'Japanese yen',r:.56,x:0},AUD:{s:'A$',n:'Australian dollar',r:55.4},CAD:{s:'C$',n:'Canadian dollar',r:61.1}};
function grp(n){const s=String(n);if(!S.pref.lakh)return s.replace(/\B(?=(\d{3})+(?!\d))/g,',');return s.length<=3?s:s.slice(0,-3).replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+s.slice(-3)}
function mt(m,o={}){const neg=m<0,a=Math.abs(m),r=Math.floor(a/100),p=a%100;let s=grp(r);if(o.dec||(p&&!o.nodec))s+='.'+String(p).padStart(2,'0');const sym=o.sym||'₹';return(neg?'−':o.sign?'+':'')+sym+s}
function mh(m,o={}){return S.hide?'₹ ••••':mt(m,o)}
function cm(m){const a=Math.abs(m)/100,n=m<0?'−':'';if(a>=1e7)return n+'₹'+(a/1e7).toFixed(1).replace('.0','')+'Cr';if(a>=1e5)return n+'₹'+(a/1e5).toFixed(1).replace('.0','')+'L';if(a>=1e3)return n+'₹'+(a/1e3).toFixed(a>=1e4?0:1).replace('.0','')+'k';return n+'₹'+Math.round(a)}
const pct=(a,b)=>b?Math.round(a/b*100):0;
const sum=(a,f)=>a.reduce((s,x)=>s+(f?f(x):x),0);

/* ============ icons ============ */
const IC={
home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
chart:'<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
unlock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
eyeoff:'<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
finger:'<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>',
face:'<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 10v1M15 10v1M9.5 15a3.5 3.5 0 0 0 5 0"/>',
bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
check:'<path d="M5 12.5l4.5 4.5L19 7"/>',
x:'<path d="M6 6l12 12M18 6 6 18"/>',
chev:'<path d="m9 6 6 6-6 6"/>',
chevd:'<path d="m6 9 6 6 6-6"/>',
back:'<path d="m15 6-6 6 6 6"/>',
up:'<path d="M7 17 17 7M8 7h9v9"/>',
down:'<path d="M17 7 7 17M16 17H7V8"/>',
swap:'<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
utensils:'<path d="M5 3v7a2 2 0 0 0 4 0V3M7 3v18M17 21V3c-2.5 1.5-4 4-4 8v2h4"/>',
cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L21 7H6"/>',
car:'<path d="M5 16H3v-4l2-5h14l2 5v4h-2"/><circle cx="7.5" cy="16" r="2"/><circle cx="16.5" cy="16" r="2"/><path d="M9.5 16h5M3 12h18"/>',
fuel:'<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12"/><path d="M14 10h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V8l-3-3"/><path d="M6 8h6"/>',
bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
wifi:'<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5h.01"/>',
film:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 12h18M3 7.5h4M3 16.5h4M17 7.5h4M17 16.5h4"/>',
music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
bag:'<path d="M5 8h14l1 13H4z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
pulse:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',
book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V4.5"/>',
plane:'<path d="M2 16l9-3V6.5a1.5 1.5 0 0 1 3 0V13l8 3v2l-8-1.5V20l2.5 1.5V23L12 22l-4.5 1v-1.5L10 20v-3.5L2 18z"/>',
gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
wrench:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
coffee:'<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2M7 2v3M11 2v3M15 2v3"/>',
briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
piggy:'<path d="M19 10c1.5-1 2-2.5 1-4-1.5 0-3 .5-4 1.5A8 8 0 0 0 12 7c-4 0-7.5 2.5-7.5 6.5 0 2 1 3.5 2.5 4.5V21h3v-1.5h4V21h3v-2.7c1.2-.7 2-1.7 2.3-3H22v-4z"/><path d="M15.5 11.5h.01"/>',
target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
repeat:'<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
coins:'<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5a6 6 0 1 1-6 6M9 6.5v5M7.5 8h3"/>',
card:'<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/>',
bank:'<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18M3 18h18"/>',
wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z"/><path d="M16 14h.01"/>',
shield:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
download:'<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
upload:'<path d="M12 15V3M7 8l5-5 5 5M4 20h16"/>',
sliders:'<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
flame:'<path d="M12 22c4 0 7-2.8 7-7 0-3-1.5-5-3-7-.5 2-1.5 3-3 3 0-3-1.5-6-4-8 0 4-4 6-4 12 0 4 3 7 7 7z"/>',
msg:'<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/>',
trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
clip:'<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/>',
tag:'<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v5M12 17.5h.01"/>',
trend:'<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
receipt:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
refresh:'<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5"/>',
more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
rupee:'<path d="M6 4h12M6 9h12M6 4c6 0 9 2 9 5s-3 5-9 5l8 6"/>',
heart:'<path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z"/>',
shirt:'<path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
percent:'<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
cloud:'<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 11 3.5 3.5 0 0 1 18 18z"/>',
flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
umbrella:'<path d="M3 12a9 9 0 0 1 18 0zM12 12v7a2 2 0 0 0 4 0"/>',
laptop:'<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 20h20"/>',
bus:'<rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 11h16M8 21v-4M16 21v-4"/>',
app:'<rect x="4" y="4" width="16" height="16" rx="5"/>',
play:'<path d="M7 4v16l13-8z"/>',
mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
sms:'<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
git:'<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="9" r="2.5"/><path d="M6 8.5v7M18 11.5c0 4-6 3-12 4"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
wifioff:'<path d="M3 3l18 18M2 9a15 15 0 0 1 5-3.2M22 9a15 15 0 0 0-8.5-4.9M5 12.5a10 10 0 0 1 3-2M19 12.5a10 10 0 0 0-4-2.6M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5h.01"/>',
signal:'<path d="M4 20v-4M9 20v-8M14 20V8M19 20V4"/>',
battery:'<rect x="2" y="7" width="17" height="10" rx="2.5"/><path d="M22 11v2"/><path d="M5 10v4h8v-4z" fill="currentColor"/>'
};
function ic(n,c){return `<svg class="i ${c||''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]||IC.more}</svg>`}
let MKN=0;function mark(sz){const g='vg'+(++MKN);return `<svg class="mark" style="width:${sz||40}px;height:${sz||40}px" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD58C"/><stop offset="1" stop-color="#E3902A"/></linearGradient></defs><circle cx="32" cy="32" r="30" fill="url(#${g})"/><circle cx="32" cy="32" r="25" fill="none" stroke="#7A4300" stroke-opacity=".35" stroke-width="1.5"/><path d="M19 20h8.5L32 35.5 36.5 20H45L35.5 46h-7z" fill="#2A1700"/><circle cx="32" cy="14" r="2.6" fill="#2A1700"/></svg>`}

/* ============ taxonomy ============ */
const COLORS=['#F3B04E','#FF7C6D','#4BDDAE','#75B9FF','#B796FF','#FF8FC6','#5CD9EA','#C9D660','#FF9F5E','#8FA6FF','#E6B9A2','#9DAAB1'];
const CATS=[
{id:'food',name:'Food & drink',ic:'utensils',c:0,need:true,subs:['Groceries','Restaurants','Food delivery','Coffee & snacks']},
{id:'trans',name:'Transport',ic:'car',c:3,need:true,subs:['Cab & auto','Fuel','Metro & bus','Parking & tolls']},
{id:'home',name:'Home',ic:'home',c:2,need:true,subs:['Rent','Electricity','Water & gas','Internet','Repairs']},
{id:'bills',name:'Bills & recharge',ic:'phone',c:9,need:true,subs:['Mobile','Subscriptions','Insurance']},
{id:'shop',name:'Shopping',ic:'bag',c:5,need:false,subs:['Clothes','Electronics','Online shopping','Gifts']},
{id:'health',name:'Health',ic:'pulse',c:1,need:true,subs:['Doctor','Pharmacy','Fitness']},
{id:'fun',name:'Entertainment',ic:'film',c:4,need:false,subs:['Movies & events','Games','Trips']},
{id:'edu',name:'Education',ic:'book',c:6,need:true,subs:['Courses','Books']},
{id:'care',name:'Personal care',ic:'sparkle',c:10,need:false,subs:['Salon','Grooming']},
{id:'family',name:'Family & friends',ic:'users',c:8,need:true,subs:['Support','Treats & gifts']},
{id:'fin',name:'Fees & taxes',ic:'percent',c:11,need:true,subs:['Bank charges','Interest','Taxes']},
{id:'other',name:'Other',ic:'more',c:7,need:false,subs:['Miscellaneous']}
];
const INCATS=[
{id:'salary',name:'Salary',ic:'briefcase',c:2,subs:['Monthly salary','Bonus']},
{id:'free',name:'Freelance',ic:'laptop',c:3,subs:['Projects','Consulting']},
{id:'intr',name:'Interest & dividends',ic:'trend',c:0,subs:['Savings interest','FD interest','Dividends']},
{id:'giftin',name:'Gifts received',ic:'gift',c:5,subs:['Family','Friends']},
{id:'rent',name:'Rental',ic:'home',c:6,subs:['Property rent']},
{id:'oinc',name:'Other income',ic:'cash',c:7,subs:['Cashback','Resale']}
];
const catOf=id=>CATS.find(c=>c.id===id)||INCATS.find(c=>c.id===id)||CATS[11];
const KINDS={
expense:{n:'Expense',p:'Spent',ic:'up',cl:'exp',sg:-1},income:{n:'Income',p:'Income',ic:'down',cl:'inc',sg:1},
refund:{n:'Refund',p:'Refund',ic:'refresh',cl:'inc',sg:1},transfer:{n:'Transfer',p:'Transfer',ic:'swap',cl:'info',sg:0},
lend:{n:'Lend',p:'Lent',ic:'coins',cl:'warn',sg:-1},borrow:{n:'Borrow',p:'Borrowed',ic:'coins',cl:'warn',sg:1},
receive:{n:'Receive',p:'Received back',ic:'down',cl:'inc',sg:1},repay:{n:'Repay',p:'Repaid',ic:'up',cl:'exp',sg:-1},
adjust:{n:'Adjustment',p:'Adjustment',ic:'sliders',cl:'info',sg:0}
};
const ACCTS=[
{id:'sbi',name:'SBI Salary',type:'bank',ic:'bank',c:3,last:'1234',target:3842050},
{id:'hdfc',name:'HDFC Savings',type:'bank',ic:'bank',c:9,last:'5521',target:16418000},
{id:'cash',name:'Cash',type:'cash',ic:'cash',c:7,target:235000},
{id:'wallet',name:'Paytm Wallet',type:'wallet',ic:'wallet',c:6,target:64000},
{id:'hdfcc',name:'HDFC Regalia',type:'card',ic:'card',c:4,last:'4417',limit:15000000,due:25,bill:21,target:-1864020},
{id:'iciccc',name:'ICICI Amazon Pay',type:'card',ic:'card',c:8,last:'9082',limit:10000000,due:7,bill:28,target:-423000}
];
const acct=id=>ACCTS.find(a=>a.id===id)||ACCTS[0];
const PEOPLE={Rohan:{c:3},Meera:{c:5},Sana:{c:2},Papa:{c:8}};
const BILLS=[
{id:'b1',name:'Rent',amt:1800000,day:5,acct:'hdfc',cat:'home',sub:'Rent',ic:'home',auto:true,on:true},
{id:'b2',name:'Internet · ACT Fibernet',amt:79900,day:3,acct:'hdfc',cat:'home',sub:'Internet',ic:'wifi',auto:true,on:true},
{id:'b3',name:'Mobile · Jio',amt:29900,day:8,acct:'sbi',cat:'bills',sub:'Mobile',ic:'phone',auto:true,on:true},
{id:'b4',name:'Spotify',amt:11900,day:12,acct:'hdfcc',cat:'bills',sub:'Subscriptions',ic:'music',auto:true,on:true},
{id:'b5',name:'iCloud',amt:7500,day:14,acct:'hdfcc',cat:'bills',sub:'Subscriptions',ic:'cloud',auto:true,on:true},
{id:'b6',name:'Electricity · PSPCL',amt:220000,day:15,acct:'sbi',cat:'home',sub:'Electricity',ic:'bolt',auto:false,on:true,var:true},
{id:'b7',name:'Netflix',amt:64900,day:21,acct:'hdfcc',cat:'bills',sub:'Subscriptions',ic:'play',auto:true,on:true},
{id:'b8',name:'Health insurance · LIC',amt:125000,day:28,acct:'sbi',cat:'bills',sub:'Insurance',ic:'shield',auto:false,on:true},
{id:'b9',name:'Gym · Cult.fit',amt:150000,day:2,acct:'hdfcc',cat:'health',sub:'Fitness',ic:'pulse',auto:true,on:true}
];

/* ============ mock ledger ============ */
function genTxns(){
  const R=rng(2026),out=[];let n=0;
  const P=a=>a[Math.floor(R()*a.length)],B=(a,b)=>Math.round(a+R()*(b-a));
  const add=o=>out.push(Object.assign({id:'t'+(++n),cur:'INR',tags:[],src:'sms',time:'12:00',note:'',merchant:'',nw:null},o));
  const nwOf=c=>(CATS.find(x=>x.id===c)||{}).need?'need':'want';
  const ex=(date,time,cat,sub,merchant,rs,ac,more)=>add(Object.assign({kind:'expense',date,time,cat,sub,merchant,amt:Math.round(rs*100),acct:ac,nw:nwOf(cat)},more||{}));
  const hm=(h,m)=>String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
  const quietDays=['2026-09-13','2026-09-27','2026-10-11','2026-11-02','2026-11-09','2026-11-23','2026-12-16','2026-12-17','2026-12-18'];
  for(let d=new Date(2026,8,1);iso(d)<=TODAY;d.setDate(d.getDate()+1)){
    const date=iso(d),dom=d.getDate(),dow=d.getDay(),past=date<TODAY;
    if(dom===1)add({kind:'income',date,time:'10:05',cat:'salary',sub:'Monthly salary',merchant:'Employer payroll',amt:9250000,acct:'sbi'});
    if(dom===2){add({kind:'transfer',date,time:'10:40',acct:'sbi',to:'hdfc',amt:2500000,note:'Monthly savings move'});
      BILLS.filter(b=>b.id==='b9').forEach(b=>ex(date,'06:30',b.cat,b.sub,'Cult.fit',b.amt/100,b.acct,{recurring:true}))}
    if(dom===3)ex(date,'09:00','home','Internet','ACT Fibernet',799,'hdfc',{recurring:true});
    if(dom===5)ex(date,'09:30','home','Rent','Mr. Khanna (landlord)',18000,'hdfc',{recurring:true,tags:['home']});
    if(dom===8)ex(date,'11:10','bills','Mobile','Jio',299,'sbi',{recurring:true});
    if(dom===12)ex(date,'03:00','bills','Subscriptions','Spotify',119,'hdfcc',{recurring:true});
    if(dom===14)ex(date,'03:00','bills','Subscriptions','iCloud',75,'hdfcc',{recurring:true});
    if(dom===15)ex(date,'18:20','home','Electricity','PSPCL',B(1800,2600),'sbi',{recurring:true});
    if(dom===21&&past)ex(date,'03:00','bills','Subscriptions','Netflix',649,'hdfcc',{recurring:true});
    if(dom===25&&past)add({kind:'transfer',date,time:'20:15',acct:'hdfc',to:'hdfcc',amt:B(1400000,2000000),note:'Credit card bill'});
    if(dom===28)ex(date,'10:00','bills','Insurance','LIC Health',1250,'sbi',{recurring:true}),add({kind:'income',date,time:'23:59',cat:'intr',sub:'Savings interest',merchant:'HDFC Bank',amt:41000,acct:'hdfc'});
    if(quietDays.includes(date))continue;
    if(R()<.45)ex(date,hm(B(8,9),B(10,50)),'food','Coffee & snacks',P(['Third Wave Coffee','Blue Tokai','Chaayos','Starbucks']),B(120,380),P(['hdfc','cash','wallet']));
    if(dow===6||(dow===3&&R()<.6))ex(date,hm(B(10,12),B(0,59)),'food','Groceries',P(['BigBasket','Blinkit','DMart','Zepto']),B(450,2400),P(['hdfc','hdfcc']));
    if(dow===0||dow===5||dow===6){if(R()<.8){const rest=R()<.4;ex(date,hm(B(19,22),B(0,59)),'food',rest?'Restaurants':'Food delivery',rest?P(['Barbeque Nation','Punjab Grill','Chilli Garden']):P(['Swiggy','Zomato',"Domino's"]),B(280,1400),P(['hdfc','hdfcc']))}}
    else if(R()<.25)ex(date,hm(B(13,14),B(0,59)),'food','Food delivery',P(['Swiggy','Zomato']),B(190,520),'hdfc');
    if(dow>0&&dow<6){if(R()<.5)ex(date,hm(B(8,9),B(0,59)),'trans','Cab & auto',P(['Uber','Ola','Rapido']),B(90,420),P(['hdfc','wallet']));
      if(R()<.35)ex(date,hm(B(17,19),B(0,59)),'trans','Metro & bus','CTU Bus',B(25,80),'cash')}
    if(dow===6&&R()<.7)ex(date,hm(B(9,10),B(0,59)),'trans','Fuel',P(['Indian Oil','HP Petrol Pump']),B(800,1600),'hdfcc');
    if(R()<.1)ex(date,hm(B(20,23),B(0,59)),'shop',P(['Online shopping','Clothes','Electronics']),P(['Amazon','Myntra','Flipkart']),B(499,3500),P(['hdfcc','iciccc']));
    if((dow===5||dow===6)&&R()<.25)ex(date,hm(B(18,20),B(0,59)),'fun','Movies & events',P(['PVR Cinemas','BookMyShow']),B(350,900),'hdfc');
    if(R()<.04)ex(date,hm(B(10,19),B(0,59)),'health','Pharmacy','Apollo Pharmacy',B(150,700),'cash');
    if(R()<.03)ex(date,hm(B(11,18),B(0,59)),'care','Salon','Looks Salon',B(300,900),'hdfc');
    if(R()<.04)ex(date,hm(B(17,20),B(0,59)),'family','Treats & gifts',P(['Archies','IGP Gifts']),B(300,1200),'hdfc');
    if(R()<.12)ex(date,hm(B(10,20),B(0,59)),'food','Coffee & snacks',P(['Haldiram','Bikanervala','Local chai stall']),B(30,90),'cash',{src:'manual'});
  }
  ex('2026-10-24','07:10','fun','Trips','IndiGo',8400,'hdfcc',{tags:['trip','goa'],note:'Goa flights'});
  ex('2026-10-24','15:30','fun','Trips','Treebo Hotels',9600,'hdfcc',{tags:['trip','goa'],note:'2 nights in Calangute'});
  ex('2026-10-25','21:00','food','Restaurants','Britto\'s, Baga',2250,'hdfcc',{tags:['trip','goa']});
  ex('2026-10-26','12:40','fun','Trips','Scooter rental',1400,'cash',{tags:['trip','goa'],src:'manual'});
  ex('2026-12-04','19:20','shop','Clothes','Myntra',1499,'hdfcc');
  add({kind:'refund',date:'2026-12-10',time:'11:30',cat:'shop',sub:'Clothes',merchant:'Myntra',amt:149900,acct:'hdfcc',note:'Size exchange refund'});
  add({kind:'income',date:'2026-11-14',time:'16:20',cat:'free',sub:'Projects',merchant:'Pixelcraft Studio',amt:1200000,acct:'hdfc',note:'Landing page project'});
  add({kind:'income',date:'2026-12-09',time:'14:05',cat:'free',sub:'Projects',merchant:'Pixelcraft Studio',amt:850000,acct:'hdfc',note:'Phase 2'});
  add({kind:'income',date:'2026-10-19',time:'12:00',cat:'oinc',sub:'Cashback',merchant:'HDFC Regalia',amt:62000,acct:'hdfcc'});
  add({kind:'lend',date:'2026-12-03',time:'20:12',person:'Rohan',amt:500000,acct:'sbi',note:'For flat deposit',src:'manual'});
  add({kind:'receive',date:'2026-12-15',time:'18:44',person:'Rohan',amt:200000,acct:'sbi',note:'First part back'});
  add({kind:'borrow',date:'2026-11-20',time:'13:00',person:'Meera',amt:300000,acct:'hdfc',note:'Laptop bag + deposit',src:'manual'});
  add({kind:'repay',date:'2026-12-12',time:'19:30',person:'Meera',amt:100000,acct:'hdfc'});
  add({kind:'lend',date:'2026-12-14',time:'21:10',person:'Sana',amt:80000,acct:'cash',note:'Trip share',src:'manual'});
  add({kind:'expense',date:'2026-12-07',time:'09:44',cat:'bills',sub:'Subscriptions',merchant:'Figma',amt:102240,cur:'USD',orig:{amt:1200,rate:85.2},acct:'hdfcc',nw:'need',recurring:true});
  add({kind:'adjust',date:'2026-12-01',time:'08:00',acct:'cash',amt:12000,sgn:-1,note:'Balance correction'});
  out.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  out.forEach((t,i)=>t.id='t'+(out.length-i));
  /* make opening balances land on the wanted current balances */
  ACCTS.forEach(a=>{const e=out.reduce((s,t)=>s+effect(t,a.id),0);a.open=a.target-e});
  return out;
}
function effect(t,id){const a=t.amt;
  if(t.kind==='transfer'){return(t.acct===id?-a:0)+(t.to===id?a:0)}
  if(t.acct!==id)return 0;
  if(t.kind==='adjust')return a*(t.sgn||1);
  return a*(KINDS[t.kind].sg||0)}
function bal(id){const a=acct(id);return a.open+S.txns.reduce((s,t)=>s+effect(t,id),0)}

/* ============ state ============ */
const S={
  locked:true,pin:'1234',pinBuf:'',tries:0,lockUntil:0,
  theme:'system',hide:false,tab:'home',nav:{home:[],txns:[],analytics:[],more:[]},
  pref:{startDay:1,lakh:true,week:'Mon',nudge:'21:00',reportW:true,reportM:true},
  security:{mode:'strong',autoLock:'1 min',erase:false,eraseN:10,shot:true,reask:true,finger:true,face:false,lockType:'PIN (4 digits)'},
  txns:[],staged:[],sheets:[],
  f:{q:'',kind:'all',acct:'all',open:false},
  an:{tab:'overview',drill:null},
  budgets:{total:6500000,cats:{food:1400000,trans:600000,home:2400000,bills:400000,shop:600000,health:300000,fun:400000},alert80:true,alert100:true},
  goals:[
    {id:'g1',name:'Emergency fund',ic:'umbrella',c:2,target:30000000,saved:18500000,by:'Jun 2027'},
    {id:'g2',name:'Goa trip, March',ic:'plane',c:3,target:4000000,saved:3100000,by:'Mar 2027'},
    {id:'g3',name:'New laptop',ic:'laptop',c:4,target:9000000,saved:4400000,by:'Feb 2027'}
  ],
  hidCats:{},needOver:{},rules:[
    {m:'SWIGGY',cat:'food',sub:'Food delivery',n:14},{m:'ZOMATO',cat:'food',sub:'Food delivery',n:9},{m:'UBER',cat:'trans',sub:'Cab & auto',n:11},
    {m:'BIGBASKET',cat:'food',sub:'Groceries',n:6},{m:'AMAZON',cat:'shop',sub:'Online shopping',n:5},{m:'INDIAN OIL',cat:'trans',sub:'Fuel',n:7},
    {m:'APOLLO PHARMACY',cat:'health',sub:'Pharmacy',n:3},{m:'IRCTC',cat:'fun',sub:'Trips',n:2}],
  customBanks:['AU Small Finance Bank'],
  notifSet:{sms:1,bill:1,recur:1,budget:1,nudge:1,summary:1,udhar:1,goal:1,unusual:1,update:1,backup:0,lockAmt:0,quiet:1,qs:'22:00',qe:'07:00',lead:2},
  backups:[{id:'bk1',d:'2026-12-19',t:'03:00',size:'412 KB',kind:'Auto, daily'},{id:'bk2',d:'2026-12-18',t:'03:00',size:'409 KB',kind:'Auto, daily'},{id:'bk3',d:'2026-12-10',t:'21:34',size:'388 KB',kind:'Manual'},{id:'bk4',d:'2026-12-01',t:'03:00',size:'371 KB',kind:'Before update 0.9.8'}],
  autoBackup:'daily',widgetAmt:false,
  paid:{},receipts:{},add:null,review:null,teach:null,setup:null,notifLog:[]
};
function resetAdd(kind){S.add={kind:kind||'expense',expr:'',cur:'INR',cat:null,sub:null,acct:IS_DEMO?'hdfc':((ACCTS[0]||{}).id||''),to:IS_DEMO?'sbi':((ACCTS[1]||ACCTS[0]||{}).id||''),person:IS_DEMO?'Rohan':'',date:TODAY,time:NOWTIME,note:'',tags:[],nw:null,recur:false,more:false,attach:false}}
