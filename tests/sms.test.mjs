import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../src/js/12-sms.js',import.meta.url),'utf8')+';this.parseSms=parseSms;this.smsBankOf=smsBankOf;',ctx);
const P=(sender,body)=>JSON.parse(JSON.stringify(ctx.parseSms({sender,body},'2026-12-19')));
const OK=[
 ['AD-HDFCBK-S','Rs.486.00 debited from HDFC Bank A/c XX5521 on 19-12-26 for UPI-SWIGGY. Ref 635212908841. Not you? Call 18002586161.',{bank:'HDFC',dir:'debit',amt:48600,merchant:'SWIGGY',last:'5521',date:'2026-12-19',ref:'635212908841'}],
 ['VM-HDFCBK-S','Sent Rs.640.00 from HDFC Bank A/c *5521 to ZOMATO on 19-12-26. UPI Ref 635277103365. If not you, call 18002586161.',{dir:'debit',amt:64000,merchant:'ZOMATO',last:'5521',date:'2026-12-19',ref:'635277103365'}],
 ['AX-HDFCBK-S','Rs.7,361.93 debited from A/c XX1489 on 03-11-25. VPA netmeds@icici. UPI Ref: 549264265572. Not you? Call 18002586161',{dir:'debit',amt:736193,merchant:'Netmeds',last:'1489',date:'2025-11-03',ref:'549264265572'}],
 ['VK-SBIUPI-S','Dear UPI user A/C X1234 credited by Rs 1850.00 on date 19Dec26 trf from ANKIT VERMA Refno 635301774092. -SBI',{bank:'SBI',dir:'credit',amt:185000,merchant:'ANKIT VERMA',last:'1234',date:'2026-12-19',ref:'635301774092'}],
 ['JD-ICICIB-S','ICICI Bank Acct XX280 debited for Rs 598.10 on 02-Jun-26; Dominos Pizza credited. UPI:207554339160. Call 18002662 for dispute.',{bank:'ICICI',dir:'debit',amt:59810,merchant:'Dominos Pizza',last:'280',date:'2026-06-02',ref:'207554339160'}],
 ['JD-ICICIB-S','Dear Customer, Acct XX280 is credited with Rs 21000.00 on 04-May-26 from ASHISH MAHENDRA. UPI:122599212796-ICICI Bank.',{dir:'credit',amt:2100000,merchant:'ASHISH MAHENDRA',date:'2026-05-04',ref:'122599212796'}],
 ['AD-PNBSMS-S','A/c X0298 debited INR 141.50 Dt 28-05-26 00:51:33 to ABHISHEK PANWA thru UPI:002507445616.Bal INR 263.50 -PNB',{bank:'PNB',dir:'debit',amt:14150,merchant:'ABHISHEK PANWA',last:'0298',date:'2026-05-28',time:'00:51'}],
 ['AD-PNBSMS-S','A/c X0298 credited for INR 593.00 on 30-05-26 19:01:10 by ABHISHEK PANWA thru UPI.AvlBal INR 856.50 -PNB',{dir:'credit',amt:59300,merchant:'ABHISHEK PANWA',date:'2026-05-30',time:'19:01'}],
 ['VM-AXISBK-S','INR 500.00 spent on Axis Bank Card no. XX1234 on 12-12-25 14:10:11 at AMAZON. Avl Limit: INR 50,000.',{bank:'AXIS',dir:'debit',amt:50000,merchant:'AMAZON',last:'1234',date:'2025-12-12',time:'14:10'}],
 ['AD-KOTAKB-S','Sent Rs.100.00 from Kotak Bank AC X1234 to merchant@upi on 12-12-25.UPI Ref 123456789012.',{bank:'KOTAK',dir:'debit',amt:10000,last:'1234',date:'2025-12-12',ref:'123456789012'}],
 ['AD-SBICRD-S','Rs.1,200.00 spent on your SBI Credit Card ending 1234 at SWIGGY on 12/12/25.',{bank:'SBI',dir:'debit',amt:120000,merchant:'SWIGGY',last:'1234',date:'2025-12-12'}],
 ['AD-ICICIB-S','INR 899.00 credited to your ICICI Bank Credit Card XX9082 on 19-Dec-26 towards refund from AMAZON PAY INDIA.',{dir:'credit',amt:89900,merchant:'AMAZON PAY INDIA',last:'9082',date:'2026-12-19',refund:true}],
 ['AD-HDFCBK-S','Rs.25,000.00 transferred from HDFC Bank A/c *5521 to SBI A/c XX1234 via IMPS on 19-12-26. Ref 635299001234.',{dir:'debit',amt:2500000,merchant:'SBI A/c XX1234',last:'5521',ref:'635299001234'}],
 ['AD-AUBANK-S','Rs.50,000 credited to a/c **1234 on 30-APR-26 by NEFT/REF-XXX. Avl bal Rs.62,540',{bank:'AU',dir:'credit',amt:5000000,last:'1234',date:'2026-04-30'}],
 ['AD-CANBNK-S','INR 280,173 credited to Acct ending 2578 on Feb 18, 2025 from VPA brijesh.sharma@okaxis (UPI TID: 116652175)',{bank:'CANARA',dir:'credit',amt:28017300,merchant:'Brijesh Sharma',last:'2578',date:'2025-02-18'}],
 ['AD-BARODA-S','Rs.2500.00 Dr. to A/c XXXXXX1234 on 12-12-25 by UPI Ref 123456789012',{bank:'BOB',dir:'debit',amt:250000}],
];
for(const [s,b,exp] of OK)test('reads: '+b.slice(0,52),()=>{const r=P(s,b);assert.equal(r.status,'parsed',JSON.stringify(r));for(const k of Object.keys(exp))assert.equal(r[k],exp[k],k+' in '+JSON.stringify(r))});
const NO=[
 ['AD-HDFCBK-S','123456 is your OTP for transaction of Rs.500.00 at AMAZON. Do not share it with anyone.'],
 ['AD-HDFCBK-S','Rs.800.00 will be debited from your A/c XX5521 on 25-12-26 towards NETFLIX mandate.'],
 ['AD-HDFCBK-S','Txn of Rs.1,000.00 on HDFC Bank Card 1234 at FLIPKART declined due to insufficient funds.'],
 ['AD-HDFCBK-S','Your HDFC Bank Credit Card statement is generated. Total amt due Rs.12,300.00, due date 05-01-27.'],
 ['AD-HDFCBK-S','Get a pre-approved loan of Rs.5,00,000 now! Offer valid for limited period. T&C apply.'],
 ['AD-HDFCBK-S','Your A/c XX5521 balance is Rs.12,044.12 as on 19-12-26.'],
 ['AX-SWIGGY-S','Rs.500 debited from wallet for order.'],
 ['+919876543210','Rs.500.00 debited from your account.'],
 ['AD-SBIINB-S',''],
];
for(const [s,b] of NO)test('ignores: '+(b||'(empty)').slice(0,50),()=>{assert.equal(P(s,b).status,'ignored')});
test('known bank, unreadable message is kept as unknown with its text',()=>{const r=P('AD-AUBANK-S','AU SFB: paid at ZEPTO on 19-12-2026 12:10 for INR 2,340 a/c credited? txn ok');assert.ok(['unknown','parsed'].includes(r.status));
  const u=P('AD-AUBANK-S','Your UPI txn with ZEPTO was successful. Txn id 998877.');assert.equal(u.status,'unknown');assert.equal(u.bank,'AU');assert.match(u.raw,/ZEPTO/)});
test('sender header forms are recognised',()=>{for(const [s,k] of [['AD-HDFCBK-S','HDFC'],['HDFCBK','HDFC'],['VM-SBIUPI','SBI'],['JK-ICICIB-T','ICICI'],['BP-YESBNK-S','YES'],['AX-FEDBNK-S','FEDERAL']])assert.equal(ctx.smsBankOf(s)&&ctx.smsBankOf(s).k,k,s);assert.equal(ctx.smsBankOf('AD-ZOMATO-S'),null)});
