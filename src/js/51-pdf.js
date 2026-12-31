/* A small PDF writer with no libraries. Text only, built-in Helvetica, A4, plain ASCII bytes so it can be saved as text.
   The rupee sign is not in the built-in fonts, so amounts print as "Rs 1,234.00". */
function pdfEsc(s){
  s=String(s).replace(/\u20B9/g,'Rs ').replace(/[\u2013\u2014\u2212]/g,'-').replace(/\u00B7/g,'|').replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"').replace(/\u2026/g,'...');
  let o='';for(const ch of s){const c=ch.codePointAt(0);if(ch==='('||ch===')'||ch==='\\')o+='\\'+ch;else if(c<32)o+=' ';else if(c<127)o+=ch;else if(c<256)o+='\\'+c.toString(8).padStart(3,'0');else o+='?'}
  return o}
/* lines: [{t:'text', s:size, b:bold, g:gap before, x:left offset, r:'right aligned text'}] */
function makePdf(title,lines){
  const W=595,H=842,M=48,pages=[];let cur=[],y=H-M;
  const push=()=>{pages.push(cur);cur=[];y=H-M};
  for(const l of lines){const s=l.s||10,need=s*1.5+(l.g||0);if(y-need<M)push();y-=need;
    if(l.t!==undefined)cur.push(`BT /${l.b?'F2':'F1'} ${s} Tf ${M+(l.x||0)} ${y.toFixed(1)} Td (${pdfEsc(l.t)}) Tj ET`);
    if(l.r!==undefined){const w=String(l.r).length*s*0.5;cur.push(`BT /${l.rb?'F2':'F1'} ${s} Tf ${(W-M-w).toFixed(1)} ${y.toFixed(1)} Td (${pdfEsc(l.r)}) Tj ET`)}
    if(l.rule)cur.push(`0.7 w ${M} ${(y-3).toFixed(1)} m ${W-M} ${(y-3).toFixed(1)} l S`)}
  if(cur.length||!pages.length)pages.push(cur);
  const n=pages.length,objs=[];
  objs[1]='<< /Type /Catalog /Pages 2 0 R >>';
  objs[2]=`<< /Type /Pages /Kids [${pages.map((_,i)=>(5+i*2)+' 0 R').join(' ')}] /Count ${n} >>`;
  objs[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[4]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  pages.forEach((p,i)=>{const stream=p.concat([`BT /F1 8 Tf ${W/2-30} 24 Td (Page ${i+1} of ${n}) Tj ET`]).join('\n');
    objs[5+i*2]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6+i*2} 0 R >>`;
    objs[6+i*2]=`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`});
  let out='%PDF-1.4\n',offs=[];
  for(let i=1;i<objs.length;i++){offs[i]=out.length;out+=`${i} 0 obj\n${objs[i]}\nendobj\n`}
  const xr=out.length;out+=`xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for(let i=1;i<objs.length;i++)out+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
  out+=`trailer\n<< /Size ${objs.length} /Root 1 0 R /Info << /Title (${pdfEsc(title)}) /Producer (Vittaro) >> >>\nstartxref\n${xr}\n%%EOF\n`;
  return out}
function reportPdf(weekly){
  const r=weekly?{start:weekStart(TODAY),end:addDays(weekStart(TODAY),6)}:periodAt(1),l=inR(r),sp=spendNet(l),inc=incomeSum(l);
  const prev=weekly?spendNet(inR({start:addDays(weekStart(TODAY),-7),end:addDays(TODAY,-7)})):spendNet(inR(periodAt(2)));
  const ch=prev?Math.round((sp-prev)/prev*100):null,money=v=>mt(v).replace('\u20B9','Rs ');
  const cats=Object.entries(catMap(l)).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]);
  const L=[{t:'Vittaro',s:22,b:1},{t:(weekly?'Weekly':'Monthly')+' summary',s:14,g:4},{t:fdateY?fdateY(r.start)+' to '+fdateY(r.end):r.start+' to '+r.end,s:10,g:2,rule:1},
   {t:'Spent',s:11,g:14,r:money(sp),rb:1},{t:'Income',s:11,r:money(inc)},{t:'Saved',s:11,r:money(inc-sp)+(inc?'  ('+Math.round((inc-sp)/inc*100)+'%)':'')},
   {t:ch===null?'No earlier period to compare with.':(ch>0?'Up ':'Down ')+Math.abs(ch)+'% compared with the '+(weekly?'week':'month')+' before.',s:10,g:4},
   {t:'Where it went',s:13,b:1,g:16,rule:1}];
  if(!cats.length)L.push({t:'No spending in this period.',s:10,g:4});
  cats.forEach(e=>L.push({t:catOf(e[0]).name,s:10,r:money(e[1])+(sp?'  ('+Math.round(e[1]/sp*100)+'%)':'')}));
  L.push({t:'Entries',s:13,b:1,g:16,rule:1});
  const rows=l.slice().sort((a,b)=>(b.date+(b.time||'')).localeCompare(a.date+(a.time||'')));
  if(!rows.length)L.push({t:'No entries in this period.',s:10,g:4});
  rows.forEach(t=>{const name=(t.person||t.merchant||(t.cat?catOf(t.cat).name:'')||'').slice(0,34),k=KINDS[t.kind]?KINDS[t.kind].n:t.kind;
    L.push({t:t.date+'  '+k+'  '+name,s:9,r:money(t.amt)})});
  L.push({t:'Made by Vittaro on this phone. Nothing was sent anywhere.',s:8,g:18});
  return makePdf((weekly?'Weekly':'Monthly')+' summary',L)}
