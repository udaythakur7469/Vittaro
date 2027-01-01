/* App-only: type any budget amount, and make a new category straight from Budgets. */
const rupees=v=>{const n=Number(String(v||'').replace(/[,\s₹]/g,''));return n>0&&n<=1e9?Math.round(n*100):0};
function installBudgets(){
  const field=(id,icon,value,ph,mode)=>`<label class="field">${ic(icon)}<input id="${id}" value="${esc(value)}" placeholder="${ph}" inputmode="${mode}" maxlength="${mode==='decimal'?14:24}" autocomplete="off"></label>`;
  const pg=PG.budgets;PG.budgets=()=>{const d=frag(pg()),big=d.querySelector('.card .disp[style*="26px"]');
    if(big){const b=document.createElement('button');b.className='amt disp';b.dataset.a='sheet';b.dataset.s='amount';b.setAttribute('aria-label','Type the monthly budget');b.innerHTML=big.innerHTML+' '+ic('edit');big.replaceWith(b)}
    let chips=d.querySelector('[data-a="budgetAdd"]');chips=chips&&chips.parentElement;
    if(!chips){const list=d.querySelector('.list');list.insertAdjacentHTML('afterend','<span class="flab">Add a budget</span><div class="who"></div>');chips=list.nextElementSibling.nextElementSibling}
    chips.insertAdjacentHTML('beforeend',`<button class="chip" data-a="sheet" data-s="budgetCat">${ic('plus')}New</button>`);
    /* The −/+ control shows the exact figure: "13k" for 12,500 reads as the wrong amount. */
    const step=d.querySelector('.stp b');if(step)step.textContent=mt(S.budgets.total);
    if(S.pref.startDay>1){const s=snapshot(),sub=d.querySelector('.hdr .s');if(sub)sub.textContent=fdate(s.P.start)+' – '+fdate(addDays(s.P.start,s.P.days-1))}
    return d.innerHTML};
  const be=SH.budgetEdit;SH.budgetEdit=p=>{const o=be(p);o.body+=`<button class="btn" style="margin-top:10px" data-a="sheet" data-s="amount" data-c="${p.c}">${ic('edit')}Type an amount</button>`;return o};
  SH.amount=p=>{const v=p.c?S.budgets.cats[p.c]:S.budgets.total;return{title:p.c?esc(catOf(p.c).name)+' budget':'Monthly budget',
    body:field('amt','coins',v?String(v/100):'','Amount in rupees','decimal'),foot:`<button class="btn pri" data-a="amountSave">Save</button>`}};
  A.amountSave=()=>{const p=topSheet().p,v=rupees(($('#amt')||{}).value);if(!v){toast('Type an amount','alert');return}
    if(p.c)S.budgets.cats[p.c]=v;else S.budgets.total=v;closeSheet();render();toast('Budget saved')};
  SH.budgetCat=()=>({title:'New category',body:field('bn','tag','','Category name','text')+field('amt','coins','','Monthly budget in rupees','decimal'),foot:`<button class="btn pri" data-a="budgetCatSave">Save</button>`});
  A.budgetCatSave=()=>{const n=(($('#bn')||{}).value||'').trim(),v=rupees(($('#amt')||{}).value);
    if(!n){toast('Type a name','alert');return}if(!v){toast('Type an amount','alert');return}
    let c=CATS.find(x=>x.name.toLowerCase()===n.toLowerCase());
    if(!c){c={id:'u'+Date.now(),name:n,ic:'tag',c:CATS.length%12,need:false,subs:['General']};CATS.push(c)}
    delete S.hidCats[c.id];S.budgets.cats[c.id]=v;closeSheet();render();toast('Budget saved')};
  /* "−" must never raise an amount you typed below the usual minimum. */
  A.totalBudget=d=>{const t=S.budgets.total;S.budgets.total=Math.max(Math.min(t,500000),t+(+d.d)*250000);render()};
}
