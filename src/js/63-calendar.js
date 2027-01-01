/* App-only: step the spending calendar through earlier and later months. CAL.k counts months back. */
const CAL={k:0};
function installCalendar(){
  const hm=heatmap;heatmap=s=>{
    const view=CAL.k?Object.assign({},s,{P:periodAt(CAL.k),dm:dailySpend(periodAt(CAL.k))}):s,d=frag(hm(view)),from=countFrom();
    /* Months from before you started using Vittaro are blank, not "no spend". */
    d.querySelectorAll('button.ns').forEach(b=>{if(b.dataset.d<from)b.classList.remove('ns')});return d.innerHTML};
  const ov=anOverview;anOverview=s=>{
    const d=frag(ov(s)),card=d.querySelector('.card'),P=periodAt(CAL.k);
    const label=card.querySelector('.fx .mu');
    label.outerHTML=`<span class="calnav"><button data-a="calMove" data-d="1" aria-label="Previous month">‹</button><b>${P.label}</b><button data-a="calMove" data-d="-1" aria-label="Next month">›</button></span>`;
    if(CAL.k){
      const dm=dailySpend(P),days=Object.entries(dm),top=days.reduce((a,b)=>b[1]>a[1]?b:a,['',0]),from=countFrom();let none=0;
      if(S.txns.length)for(let x=P.start>from?P.start:from;x<=P.end&&x<TODAY;x=addDays(x,1))if(!dm[x])none++;
      const over=S.budgets.total?days.filter(v=>v[1]>S.budgets.total/P.days).length:null;
      const tiles=card.querySelectorAll('.ctile'),put=(i,v,e)=>{tiles[i].querySelector('b').textContent=v;const em=tiles[i].querySelector('em');if(em&&e!==undefined)em.textContent=e};
      put(0,none,'that month');put(1,top[0]?fdate(top[0]):'None',cmh(top[1]));put(2,over===null?'—':over+' days',over===null?'No budget set':'that month')}
    return d.innerHTML};
  A.calMove=d=>{CAL.k=Math.max(-12,Math.min(120,CAL.k+(+d.d)));render()};
  const tab=A.tab;A.tab=d=>{CAL.k=0;tab(d)}}
