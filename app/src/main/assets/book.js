/* Ledger rules. All stored amounts are integer paise, all day keys are local. */
(function (root) {
'use strict';
const apps=['PhonePe','Paytm','Google Pay','BHIM'];
const cats={
  out:['Transport','Food','Shopping','Office','Bills','Groceries','Rent','Health','Travel','Entertainment','Other'],
  in:['Income','Salary','Reimbursement','Refund','Business','Gift','Other']
};
const patterns=[
  [/\bporter\b/i, 'Company','Transport'],
  [/\b(uber|ola|rapido|auto|metro|cab|petrol|fuel|parking)\b/i,'Personal','Transport'],
  [/\b(swiggy|zomato|chai|tea|lunch|dinner|cafe|coffee)\b/i,'Personal','Food'],
  [/\b(zepto|blinkit|bigbasket|groceries|grocery)\b/i,'Personal','Groceries'],
  [/\b(amazon|flipkart|myntra|shopping)\b/i,'Personal','Shopping'],
  [/\b(dhl|fedex|courier|delhivery|logistics)\b/i,'Company','Transport'],
  [/\b(recharge|electricity|broadband|wifi)\b/i,'Personal','Bills'],
  [/\b(rent)\b/i,'Personal','Rent'],
  [/\b(pharmacy|doctor|hospital)\b/i,'Personal','Health'],
  [/\b(office|stationery|printing|components)\b/i,'Company','Office']
];
const z = i=>String(i).padStart(2,'0');
const day = (d=new Date())=>d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());
const clock = (d=new Date())=>z(d.getHours())+':'+z(d.getMinutes());
const local = key=>new Date(key+'T12:00:00');
function shift(key,days){const d=local(key);d.setDate(d.getDate()+days);return day(d)}
function period(mode,key=day(),n=0){
  if (mode==='day'){const start=shift(key,n);return {start,end:start}}
  const d=local(key);
  if(mode==='week'){
    const start=shift(key,7*n-((d.getDay()+6)%7));
    return {start,end:shift(start,6)};
  }
  d.setDate(1);d.setMonth(d.getMonth()+n);
  const start=day(d);d.setMonth(d.getMonth()+1); d.setDate(0);
  return {start,end:day(d)};
}
function parse(input,signed=false) {
  let s=String(input).trim().replace(/^₹\s*/,'');
  const neg = signed && s[0]==='-';
  if(neg)s=s.slice(1);
  if(s.includes(',')&&!/^(?:\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))return null;
  s=s.replace(/,/g,'');
  if(!/^(?:\d{1,10}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s))return null;
  const [one,two='']=s.split('.');
  return (neg?-1:1)*(Number(one)*100+Number(two.padEnd(2,'0')));
}
function decimal(n){return (n<0?'-':'')+Math.floor(Math.abs(n)/100)+'.'+z(Math.abs(n)%100)}
function money(n){
  let [rs,p]=decimal(Math.abs(n)).split('.');
  if(rs.length>3)rs=rs.slice(0,-3).replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+rs.slice(-3);
  return (n<0?'−':'')+'₹'+rs+(p!=='00'?'.'+p:'');
}
function fresh(){return {version:1,opening:{bank:0,cash:0},configured:false,limit:0,provider:apps[0],hidden:false,rows:[],drafts:[],pending:[],seen:[]}}
const id=()=>{let a=new Uint8Array(12);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('')};
const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
const newest=rows=>rows.slice().sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
function suggest(name,kind,rows) {
  if(!norm(name)||kind==='move')return null;
  const last=rows.find(r=>r.kind===kind&&norm(r.name)===norm(name));
  if(last)return {scope:last.scope,category:last.category};
  if(kind==='in'){
    if(/reimburse|expense claim/i.test(name))return {scope:'Company',category:'Reimbursement'};
    if(/salary/i.test(name))return {scope:'Personal',category:'Salary'};
    if(/refund/i.test(name))return {scope:'Personal',category:'Refund'};
    return null;
  }
  const p=patterns.find(r=>r[0].test(name));
  return p?{scope:p[1],category:p[2]}:null;
}
function select(rows,f={}){
  const q=norm(f.q||'');
  return rows.filter(r=>(!f.start||r.date>=f.start)&&(!f.end||r.date<=f.end)&&
    (!f.scope||r.scope===f.scope)&&(!f.method||r.method===f.method||r.kind==='move')&&
    (!f.kind||r.kind===f.kind)&&(!f.category||r.category===f.category)&&
    (!q||norm([r.name,r.note,r.category,r.scope,r.method,r.app,r.source,decimal(r.amount),r.date].join(' ')).includes(q)));
}
function total(rows){
  const t={in:0,out:0,net:0,bank:0,cash:0,moves:0};
  for(const r of rows){
    if(r.kind==='move'){
      t[r.method]-=r.amount;
      t[r.method==='cash'?'bank':'cash']+=r.amount;
      t.moves+=r.amount;
    }else{
      t[r.kind]+=r.amount;
      t[r.method]+=r.amount*(r.kind==='in'?1:-1);
    }
  }
  t.net=t.in-t.out;
  return t;
}
function balance(s){
  const t=total(s.rows),bank=s.opening.bank+t.bank,cash=s.opening.cash+t.cash;
  return {bank,cash,all:bank+cash};
}
function breakdown(rows,kind='out'){
  const m=new Map();
  for(const r of rows)if(r.kind===kind)m.set(r.category,(m.get(r.category)||0)+r.amount);
  return [...m].sort((a,b)=>b[1]-a[1]);
}
function buckets(rows,mode,range){
  const result=[];
  if(mode==='day'){
    for(let i=0;i<24;i+=4){
      const xs=rows.filter(r=>+r.time.slice(0,2)>=i&&+r.time.slice(0,2)<i+4);
      result.push({label:z(i),detail:z(i)+':00 – '+z(i+3)+':59',...total(xs)});
    }
  }else{
    for(let d=range.start;d<=range.end;d=shift(d,1)){
      const xs=rows.filter(r=>r.date===d);
      const label=mode==='week'?['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][local(d).getDay()]:String(+d.slice(-2));
      result.push({label,detail:local(d).toLocaleDateString('en-GB',{day:'numeric',month:'short'}),...total(xs)});
    }
  }
  return result;
}
function alertRow(s,e){
  const d=new Date(e.at), name=e.name||'Bank credit';
  return {id:id(),kind:'in',method:'bank',amount:e.amount,date:day(d),time:clock(d),name,
    note:'',app:'',source:e.source||'Message',origin:'alert',scope:'Personal',category:'Income',
    ...suggest(name,'in',s.rows),key:e.key||''};
}
// Replays are idempotent. Similar credits are held for review, never silently added twice.
function ingest(s,events) {
  let added=0,held=0;
  for(const e of events){
    if(!e.key||s.seen.includes(e.key))continue;
    if(!Number.isSafeInteger(e.amount)||e.amount<=0||e.amount>999999999999||!Number.isFinite(e.at))continue;
    const row=alertRow(s,e);
    const similar=s.rows.concat(s.pending).some(r=>r.kind==='in'&&r.method==='bank'&&r.amount===row.amount&&r.date===row.date);
    if(similar||e.review){
      row.duplicate=similar;
      s.pending.unshift(row);held++;
    }else{s.rows.unshift(row);added++}
    s.seen.unshift(e.key);
  }
  s.seen=s.seen.slice(0,4000);
  return {added,held};
}
function validate(s) {
  const check=ok=>{if(!ok)throw Error('Invalid or unsupported Daybook backup.')};
  const str=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
  const safe=(v,max=999999999999)=>Number.isSafeInteger(v)&&Math.abs(v)<=max;
  check(s&&s.version===1&&s.opening&&safe(s.opening.bank,9000000000000000)&&safe(s.opening.cash,9000000000000000));
  check(typeof s.hidden==='boolean'&&typeof s.configured==='boolean'&&safe(s.limit)&&s.limit>=0&&apps.includes(s.provider));
  check(Array.isArray(s.seen)&&s.seen.length<=4000&&s.seen.every(k=>str(k,100)));
  const validKeys=(obj,names)=>Object.keys(obj).every(k=>names.includes(k));
  check(validKeys(s,Object.keys(fresh()))&&validKeys(s.opening,['bank','cash']));
  const rowKeys=['id','kind','amount','name','category','scope','method','source','date','time','note','origin','app','key','duplicate'];
  const ids=new Set();
  for(const list of ['rows','pending','drafts']){
    check(Array.isArray(s[list])&&s[list].length<=60000);
    for(const r of s[list]){
      check(r&&validKeys(r,rowKeys)&&(r.duplicate===undefined||typeof r.duplicate==='boolean')&&str(r.id,40)&&/^[a-f0-9]{24}$/.test(r.id)&&!ids.has(r.id));ids.add(r.id);
      check(['out','in','move'].includes(r.kind)&&['cash','bank'].includes(r.method)&&safe(r.amount)&&r.amount>0);
      check(str(r.date,10)&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(r.date)&&day(local(r.date))===r.date&&str(r.time,5)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time));
      check(str(r.name,80)&&r.name.trim()&&str(r.note,240)&&str(r.category,32)&&r.category.trim()&&str(r.scope,10));
      check(r.kind==='move'?r.scope==='':['Personal','Company'].includes(r.scope));
      check(r.app===''||apps.includes(r.app));
      check(['alert','paste','manual','pay'].includes(r.origin)&&str(r.source,55)&&(r.key===undefined||str(r.key,100)));
      if(list==='pending')check(r.kind==='in'&&r.method==='bank');
      if(list==='drafts')check(r.kind==='out'&&r.method==='bank'&&apps.includes(r.app));
    }
  }
  const t=total(s.rows),b=balance(s);
  check([t.out,t.in,t.moves,b.bank,b.cash,b.all].every(Number.isSafeInteger)&&t.in+t.out+t.moves+Math.abs(s.opening.cash)+Math.abs(s.opening.bank)<Number.MAX_SAFE_INTEGER);
  return s;
}
const method=r=>r.kind==='move'?(r.method==='bank'?'Bank to cash':'Cash to bank'):(r.method==='cash'?'Cash':r.app||'Bank / UPI');
const kind=r=>({in:'Received',out:'Expense',move:'Transfer'})[r.kind];
function csv(rows){
  const fmt=v=>{let s=String(v);if(/^[\s\uFEFF]*[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  const head=['Date','Time','Type','Amount (INR)','Name / reason','Book','Category','Method','Note','Source'];
  return '\ufeff'+[head,...newest(rows).map(r=>[r.date,r.time,kind(r),decimal(r.amount),r.name,r.scope,r.category,method(r),r.note,r.source||'Manual'])].map(row=>row.map(fmt).join(',')).join('\r\n')+'\r\n';
}
const api={apps,cats,day,clock,local,shift,period,parse,decimal,money,fresh,id,norm,newest,suggest,select,total,balance,breakdown,buckets,alertRow,ingest,validate,method,kind,csv};
if(typeof module!=='undefined')module.exports=api;
else root.Book=api;
})(globalThis);
