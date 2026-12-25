'use strict';
const B=Book,$=id=>document.getElementById(id);
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pretty=(key,opts={day:'numeric',month:'short',year:'numeric'})=>B.local(key).toLocaleDateString('en-GB',opts);
const dateLabel=k=>k===B.day()?'Today':k===B.shift(B.day(),-1)?'Yesterday':pretty(k);
const timeLabel=t=>`${+t.slice(0,2)%12||12}:${t.slice(-2)} ${+t.slice(0,2)<12?'am':'pm'}`;
const value=n=>n===0?'':B.decimal(n).replace(/\.00$/,'');
const btn=(label,action,ic='',cls='',val='')=>`<button type="button" class="${cls}" data-action="${action}" data-v="${esc(val)}">${ic?icon(ic,19):''}${esc(label)}</button>`;
const round=(ic,action,label,cls='',v='')=>`<button aria-label="${esc(label)}" class="round ${cls}" data-action="${action}" data-v="${esc(v)}">${icon(ic,21)}</button>`;
const link=(label,action,val='')=>`<button class="link" data-action="${action}" data-v="${esc(val)}">${esc(label)}${icon('right',15)}</button>`;
const field=(label,name,body,extra='')=>`<div class="field"><div class="fieldhead"><label for="${name}">${label}</label>${extra}</div>${body}</div>`;
const input=(id,x='',placeholder='',max=80)=>`<input id="${id}" maxlength="${max}" placeholder="${esc(placeholder)}" autocomplete="off" value="${esc(x)}">`;
const cashInput=(id,n,large=false,signed=false)=>`<div class="moneyinput ${large?'big':''}"><span>₹</span><input id="${id}" aria-label="Amount in rupees" inputmode="${signed?'text':'decimal'}" placeholder="0.00" maxlength="17" value="${esc(value(n))}" autocomplete="off"></div>`;
const opts=(items,v)=>items.map(i=>{const [key,name]=Array.isArray(i)?i:[i,i];return `<option value="${esc(key)}" ${key===v?'selected':''}>${esc(name)}</option>`}).join('');
const select=(id,items,v,label='')=>`<select id="${id}" ${label?'aria-label="'+esc(label)+'"':''}>${opts(items,v)}</select>`;
const seg=(a,items,v,cls='')=>`<div class="seg ${cls}">${items.map(([k,l,i])=>`<button data-action="${a}" data-v="${esc(k)}" aria-pressed="${k===v}" class="${k===v?'sel':''}">${i?icon(i,16):''}${esc(l)}</button>`).join('')}</div>`;
const mini=(ic,cls='')=>`<span class="mini ${cls}">${icon(ic,22)}</span>`;
const line=(ic,title,sub,a,v='',shade='',active=false)=>`<button class="line ${active?'active':''}" data-action="${a}" data-v="${esc(v)}">${mini(ic,shade)}<span class="grow">${esc(title)}${sub?`<small class="sub">${esc(sub)}</small>`:''}</span>${icon(active?'check':'right',18)}</button>`;
const notice=(text,ic='info',cls='plain')=>`<div class="notice ${cls}">${icon(ic,18)}<p class="grow">${esc(text)}</p></div>`;
const empty=(ic,title,text,extra='')=>`<div class="empty card">${mini(ic)}<h3>${esc(title)}</h3><p>${esc(text)}</p>${extra}</div>`;
const pair=(k,v)=>`<div class="pair"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
const errorBox='<p class="error" role="alert" id="error"></p>';
const money=(n,hide=true)=>hide&&state.hidden?'••••':B.money(n);
const cashSize=(s,max,scale=1)=>Math.max(11,Math.min(max,Math.floor((innerWidth<366?165:192)*scale/Math.max(s.length,1))));
const color=['#18795d','#e99759','#91babb','#9292cc','#dbbd66','#66ab93','#cd7b74','#98a668'];
let state,tab='home',overview='month',filters={},search='',repMode='month',anchor=B.day(),repScope='',repMethod='',repKind='out',selectedBar=-1;
let sheetName='',form=null,restoreCandidate=null,toastTimer,openDraft='',dateAtRender='',blocked=false;
const apps=()=>B.apps.map(k=>[k,k]);
const listName=kind=>kind==='in'?'Received':kind==='out'?'Expenses':'Transfers';
const bookOptions=[['','All'],['Personal','Personal'],['Company','Company']];
const status=()=>JSON.parse(Device.status());
function toast(text){
  $('toast').textContent=text;$('toast').classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3400);
}
function error(text,id){
  if($('error')){$('error').textContent=text;$('error').scrollIntoView({block:'nearest'})}else toast(text);
  if(id&&$(id))$(id).focus();
}
function commit(fn){
  if(blocked)return false;
  try{
    const next=JSON.parse(JSON.stringify(state));
    fn(next);B.validate(next);
    if(!Device.save(JSON.stringify(next)))throw Error('Storage failed');
    state=next;return true;
  }catch(e){error('Nothing was changed. Check the amounts and available phone storage.');return false}
}
function modal(name,title,body,keep=0){
  sheetName=name;
  $('sheet').innerHTML=`<div class="sheethead between"><h2 id="sheet-title">${esc(title)}</h2>${round('x','close','Close','dense')}</div>${body}`;
  $('overlay').hidden=false;document.body.classList.add('modal');$('page').inert=true;$('nav').inert=true;
  $('sheet').scrollTop=keep;
}
function closeSheet(){
  $('overlay').hidden=true;$('sheet').innerHTML='';sheetName='';form=null;restoreCandidate=null;
  document.body.classList.remove('modal');$('page').inert=false;$('nav').inert=false;
}
function done(text){closeSheet();render();if(text)toast(text)}
function go(to){closeSheet();tab=to;window.scrollTo(0,0);render()}
function activityWith(f={}){showCount=80;filters=f;search='';go('activity')}
function render(){
  if(blocked)return;
  dateAtRender=B.day();
  $('page').innerHTML=({home,activity,reports,settings}[tab])();
  $('nav').innerHTML=['home','activity','reports','settings'].map(k=>`<button data-action="tab" data-v="${k}" ${tab===k?'aria-current="page"':''}><span>${icon(k,22)}</span>${k[0].toUpperCase()+k.slice(1)}</button>`).join('');
}
function fatal(){
  blocked=true;
  $('page').innerHTML=' <div class="top brand">'+mark+'Daybook</div>'+empty('lock','Couldn’t open this ledger','Unlock your phone and reopen Daybook. Your saved files have been left untouched.');
  $('nav').hidden=true;
}
function rowArt(r){
  if(r.kind==='move')return mini('swap','office');
  if(r.kind==='in')return mini('arrowdown');
  const k=B.cats.out.indexOf(r.category),ic=['truck','food','bag','work','activity','bag','home','cross','plane','play'][k]||'tag';
  return mini(ic,['transport','food','shopping','office','bills','other','office','food','office','shopping'][k]||'other');
}
function row(r,detail='recent',act='detail'){
  const sign=state.hidden?'':r.kind==='out'?'−':r.kind==='in'?'+':'';
  const sub=r.kind==='move'?B.method(r):[r.scope,r.category].join(' · ');
  const when=detail==='recent'?(r.date===B.day()?timeLabel(r.time):pretty(r.date,{day:'numeric',month:'short'})):detail==='alert'?(r.duplicate?'Check duplicate':r.source):B.method(r);
  return `<button data-action="${act}" data-v="${r.id}" class="entry">${rowArt(r)}<span class="grow"><span class="title">${esc(r.name)}</span><span class="sub truncate">${esc(sub)}${detail==='all'?' · '+timeLabel(r.time):''}</span></span><span class="amt ${r.kind==='in'?'good':''}">${sign}${money(r.amount)}<small>${esc(when)}</small></span></button>`;
}
function spark(xs,kind){
  const c=kind==='out'?'#e58758':'#51a789';
  if(!xs.some(x=>x[kind]))return `<svg class="spark" viewBox="0 0 170 34" preserveAspectRatio="none" aria-hidden="true"><path d="M8 24H162" stroke="${c}" stroke-opacity=".65" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2 4"/></svg>`;
  const max=Math.max(...xs.map(x=>x[kind]));
  const w=166/xs.length;
  return `<svg class="spark" viewBox="0 0 170 34" preserveAspectRatio="none" aria-hidden="true">${xs.map((x,i)=>{const h=2+x[kind]/max*27;return `<rect x="${3+i*w}" y="${34-h}" width="${w*.76}" height="${h+4}" fill="${c}" fill-opacity="${x[kind]?'.8':'.34'}" rx="${Math.min(4,w*.35)}"/>`}).join('')}</svg>`;
}
function home(){
  const bal=B.balance(state),range=B.period(overview),xs=B.select(state.rows,range),t=B.total(xs),buckets=B.buckets(xs,overview,range);
  const review=state.pending.length+state.drafts.length, latest=B.newest(state.rows).slice(0,5);
  const cash=money(bal.all),parts=cash.split('.');
  const showCents=!state.hidden&&cash.length<11;
  const cell=(ic,label,n)=>`<span class="wcell"><small>${icon(ic,15)}${label}</small><span class="amount" style="font-size:${cashSize(money(n),16,1)}px">${money(n)}</span></span>`;
  return `<header class="top"><div class="brand">${mark}Daybook</div><div class="row"><span class="day">${pretty(B.day(),{weekday:'short',day:'numeric',month:'short'})}</span><button class="round" data-action="inbox" aria-label="Inbox, ${review} to review">${icon('bell',20)}${review?`<span class="dot">${Math.min(9,review)}</span>`:''}</button></div></header>
  <div class="hero">${hills()}
    <button class="herolabel" data-action="hide" aria-label="${state.hidden?'Show':'Hide'} amounts">Current balance ${icon(state.hidden?'blind':'eye',17)}</button>
    <button class="amount balance" style="font-size:${cashSize(cash,39,1.7)}px" data-action="balances" aria-label="Adjust balances">${parts[0]}${(showCents||parts.length>1)?`<span class="paisa">.${parts[1]||'00'}</span>`:''}</button>
    <button class="walletrow" data-action="balances">${cell('bank','Bank',bal.bank)}${cell('wallet','Cash',bal.cash)}<span class="edit">${icon('edit',15)}</span></button>
  </div>
  <div class="actions">${btn('Pay','newpay','arrowup','pay')}${btn('Cash','cash','cash')}${btn('Receive','receive','arrowdown')}</div>
  ${review?`<button class="notice wide mt" data-action="inbox">${icon('clock')}<span class="grow">${review} ${review===1?'entry needs':'entries need'} your review</span>${icon('right',18)}</button>`:''}
  <div class="between section"><h2>Overview</h2><span class="select-sm">${select('overview',[['day','Today'],['week','This week'],['month','This month']],overview,'Overview period')}${icon('chevron',14)}</span></div>
  <div class="two">${['in','out'].map(k=>`<button class="stat ${k}" data-action="stat" data-v="${k}"><span class="lab">${icon(k==='in'?'arrowdown':'arrowup',21)}${listName(k)}</span><span class="amount" style="font-size:${cashSize(money(t[k]),24,1.04)}px">${money(t[k])}</span>${state.hidden?'':spark(buckets,k)}</button>`).join('')}</div>
  ${state.limit?budgetCard():''}
  <div class="between section"><h2>${latest.length?'Recent activity':state.configured?'Recent activity':'Get started'}</h2>${latest.length?link('See all','all'):btn('Add entry','add','plus','link')}</div>
  ${latest.length?`<div class="card">${latest.map(r=>row(r)).join('')}</div>`:!state.configured?`<div class="card">${line('wallet','Set your balances','Add your bank balance and cash in hand.','balances')}${line('sms','Track incoming money','Use alerts or paste a bank message.','alerts','','office')}</div>`:empty('activity','No transactions yet','Pay through Daybook or record your first cash entry.',btn('Add entry','add','plus','link'))}`;
}
function budgetCard(){
  const out=B.total(B.select(state.rows,B.period('month'))).out,left=state.limit-out,pc=Math.round(out/state.limit*100);
  return `<button class="card pad mt wide" style="display:block;text-align:left" data-action="budget"><div class="between"><h3>Monthly budget</h3><span class="small ${left<0?'bad':''}">${money(Math.abs(left))} ${left<0?'over':'left'}</span></div><div class="progress"><i style="width:${Math.min(100,pc)}%;background:${left<0?'#d6754e':'#409570'}"></i></div><div class="small">${money(out)} spent of ${money(state.limit)}</div></button>`;
}
function balances(){
  const b=B.balance(state);
  modal('balances','Bank & cash',`<div class="stack"><p class="muted">Enter what you have right now, including payments you already logged. Daybook adjusts your opening balances and keeps your reports unchanged.</p>${field('Bank balance','bankBal',cashInput('bankBal',b.bank,false,true))}${field('Cash in hand','cashBal',cashInput('cashBal',b.cash,false,true))}${notice('Balances are calculated from your entries. Daybook doesn’t connect to your bank.','lock','soft')}${errorBox}${btn('Save balances','savebalances','check','btn')}${btn('Move money between bank and cash','move','swap','link')}</div>`);
}
function saveBalances(){
  const bank=B.parse($('bankBal').value||'0',true),cash=B.parse($('cashBal').value||'0',true);
  if(bank===null||cash===null)return error('Use amounts with up to two decimal places.');
  const t=B.total(state.rows);
  if(commit(s=>{s.opening={bank:bank-t.bank,cash:cash-t.cash};s.configured=true}))done('Balances updated');
}
function budget(){
  modal('budget','Monthly budget',`<div class="stack"><p class="muted">Set one spending limit for all personal and company expenses. It resets on the 1st of each month.</p>${field('Monthly limit','limit',cashInput('limit',state.limit,true))}${errorBox}${btn('Save budget','savebudget','check','btn')}${state.limit?btn('Remove limit','clearbudget','','link bad'):''}</div>`);
}

function addMenu(){
  modal('add','Add an entry',`<div class="card">${line('arrowup','Pay now','Open a UPI app and confirm when you return.','newpay')}${line('activity','Already paid','Log a bank, card or UPI expense.','paid','','food')}${line('cash','Cash','Cash paid or received.','cash','','transport')}${line('arrowdown','Money received','Bank credit, salary or reimbursement.','receive')}${line('swap','Move money','Withdraw or deposit cash.','move','','office')}${line('sms','Paste a message','Read the amount from a credit alert.','paste','','shopping')}</div>`);
}
function startForm(mode,existing=null){
  const kind=mode==='receive'?'in':mode==='move'?'move':'out';
  const r=existing?{...existing}:{id:B.id(),kind,method:mode==='cash'?'cash':'bank',name:'',amount:0,note:'',scope:kind==='move'?'':'Personal',category:kind==='in'?'Income':kind==='move'?'Transfer':'Other',date:B.day(),time:B.clock(),app:mode==='pay'?state.provider:'',origin:'manual',source:''};
  form={mode,r,raw:value(r.amount),scopeLock:!!existing,catLock:!!existing,custom:false,more:mode!=='pay'};
  drawForm();
}
function categories(){
  const r=form.r, base=B.cats[r.kind]||[], saved=state.rows.filter(x=>x.kind===r.kind).map(x=>x.category);
  return [...new Set([...base,...saved,r.category].filter(Boolean))];
}
function categoryField(){
  return field('Category','category',select('category',[...categories(),['*','+ New category']],form.custom?'*':form.r.category));
}
function drawForm(keep=0){
  const f=form,r=f.r,pay=f.mode==='pay',move=r.kind==='move',isIn=r.kind==='in',cash=f.mode==='cash';
  const titles={pay:'Pay',paid:'Log an expense',cash:'Cash entry',move:'Move money',receive:'Money received',review:'Review credit',paste:'Check this credit',edit:'Edit entry',confirm:'Confirm payment'};
  const labels={pay:'Open '+r.app,paid:'Save expense',cash:isIn?'Save cash received':'Save cash expense',receive:'Save received money',review:'Add to received',paste:'Add to received',move:'Save transfer',edit:'Save changes',confirm:'Yes, I paid'};
  const heading=titles[f.mode];
  const presets=[...new Set([...state.rows.filter(x=>x.kind===r.kind).slice(0,25).map(x=>x.name),...(isIn?['Salary','Reimbursement']:['Porter','Lunch','Uber'])])].slice(0,6);
  let toggles='';
  if(cash)toggles=seg('cashkind',[['out','Paid','arrowup'],['in','Received','arrowdown']],r.kind);
  if(pay||f.mode==='paid')toggles=seg('paymode',[['pay','Pay now'],['paid','Already paid']],f.mode);
  if(move)toggles=seg('movemethod',[['bank','Bank → Cash'],['cash','Cash → Bank']],r.method);
  if(['edit','receive'].includes(f.mode)&&!move)toggles=seg('method',[['bank','Bank / UPI','bank'],['cash','Cash','cash']],r.method);
  const payChoice=pay?field('Payment app','provider',select('provider',apps(),r.app),'<span class="small">Remembered next time</span>'):'';
  const details=`<div id="details" class="stack" ${f.more?'':'hidden'}>
    ${!pay?`<div class="two">${field('Date','date',`<input id="date" type="date" min="1900-01-01" max="${B.day()}" value="${r.date}">`)}${field('Time','time',`<input id="time" type="time" value="${r.time}">`)}</div>`:''}
    ${field('Note (optional)','note',input('note',r.note,move?'ATM, bank branch…':'Trip, invoice, project…',240))}</div>`;
  const example=isIn?'Salary, client, person…':'Porter, lunch, shop…';
  const nameField=field(isIn?'Received from / reason':'Paid to / reason','name',input('name',r.name,example),isIn&&f.mode==='receive'?btn('Paste SMS','paste','sms','link'):'');
  modal('form',heading,`<div class="stack">
    ${toggles}
    ${f.mode==='confirm'?notice('Did the payment go through in '+r.app+'? Check the amount and status there before you confirm.','clock',''):''}
    ${['review','paste'].includes(f.mode)?notice(r.duplicate?'Possible duplicate. A similar credit is already listed. Check the transaction before adding it.':'Check the sender, date and amount against your bank before you add this credit.','info',r.duplicate?'':'soft'):''}
    ${field('Amount','amount',cashInput('amount',r.amount,true))}
    ${!move?`<div>${nameField}${['pay','paid','cash','receive'].includes(f.mode)?`<div class="chips tight">${presets.map(n=>btn(n,'preset','','chip',n)).join('')}</div>`:''}</div>
    <div>${field('Expense book','scope',`<div id="scope">${seg('scope',bookOptions.slice(1),r.scope,'tint')}</div>`).replace('Expense book',isIn?'Record under':'Expense book')}</div>
    <div id="categories">${categoryField()}</div>
    <div id="newCat" ${f.custom?'':'hidden'}>${field('Category name','custom',input('custom',f.custom?r.category:'','e.g. Parking',32))}</div>`:notice('This changes your bank and cash balances without affecting your income or expenses.','swap','soft')}
    ${payChoice}
    ${pay&&!f.more?btn('Add a note','more','plus','link'):''}
    ${details}
    ${pay?`<p class="hint">Choose the recipient and enter the amount in ${esc(r.app)}. Return to Daybook to confirm. Your note stays here.</p>`:''}
    ${errorBox}
    ${btn(labels[f.mode],'submit',pay?'arrowup':'check','btn')}
    ${f.mode==='confirm'?`<div class="two">${btn('Not paid','discarddraft','','btn white',r.id)}${btn('Keep pending','close','','btn light')}</div>`:''}
    ${f.mode==='review'?btn('Dismiss this alert','dismiss','','link bad',r.id):''}
  </div>`,keep);
  $('amount').value=f.raw;
}
function readForm(){
  const f=form,r=f.r;
  f.raw=$('amount').value;
  if($('name'))r.name=$('name').value;
  if($('provider'))r.app=$('provider').value;
  if($('time'))r.time=$('time').value;
  if($('date'))r.date=$('date').value;
  if($('note'))r.note=$('note').value;
  if($('category'))r.category=f.custom?$('custom').value:$('category').value;
}
function suggest(){
  const r=form.r;
  r.name=$('name').value;
  const guess=B.suggest(r.name,r.kind,state.rows);
  if(!form.scopeLock)r.scope=guess?guess.scope:'Personal';
  if(!form.catLock)r.category=guess?guess.category:r.kind==='in'?'Income':'Other';
  $('scope').innerHTML=seg('scope',bookOptions.slice(1),r.scope,'tint');
  if(!form.catLock)$('category').value=r.category;
}
function formAction(a,v){
  const f=form;if(!f)return;
  const r=f.r;
  if(a==='preset'){$('name').value=v;f.scopeLock=false;f.catLock=false;f.custom=false;$('newCat').hidden=true;suggest();return}
  if(a==='scope'){r.scope=v;f.scopeLock=true;$('scope').innerHTML=seg('scope',bookOptions.slice(1),r.scope,'tint');return}
  if(a==='more'){f.more=true;$('details').hidden=false;document.querySelector('[data-action="more"]').hidden=true;$('note').focus();return}
  readForm();
  const keep=$('sheet').scrollTop;
  switch(a){
    case 'paymode':f.mode=v;r.app=v==='pay'?state.provider:'';f.more=v!=='pay'||!!r.note;break;
    case 'cashkind':if(r.kind===v)return;r.kind=v;r.name='';r.category=v==='in'?'Income':'Other';f.custom=false;f.catLock=false;break;
    case 'movemethod':case 'method':r.method=v;if(v==='cash')r.app='';break;
  }
  drawForm(keep);
}
function submit(){
  if(!form)return;
  readForm();
  const f=form,r={...f.r},mode=f.mode,pay=mode==='pay';
  r.amount=B.parse(f.raw);r.name=r.name.trim();r.note=r.note.trim();r.category=r.category.trim();
  if(!r.amount)return error('Enter an amount above ₹0 with up to two decimal places.','amount');
  if(r.kind==='move')r.name=r.method==='bank'?'Cash withdrawal':'Cash deposit';
  if(!r.name)return error('Enter a name or reason for this entry.','name');
  if(!r.category||r.category==='*')return error('Enter a category name.','custom');
  if(!r.date||r.date>B.day()||r.date<'1900-01-01'||!r.time)return error('Choose a valid date up to today and a time.');
  if(pay){
    if(!Device.installed(r.app))return error(r.app+' isn’t available. Choose another installed app, or use Already paid after paying separately.');
    r.date=B.day();r.time=B.clock();r.origin='pay';r.source=r.app;
    if(!commit(s=>{s.provider=r.app;s.drafts.unshift(r)}))return;
    openDraft=r.id;closeSheet();render();
    Device.launch(r.app);
    return;
  }
  if(r.kind==='in'&&r.method==='bank'&&mode!=='edit'&&mode!=='review'){
    if(r.key&&state.seen.includes(r.key))return error('This alert was already processed. Check your Inbox and Activity.');
    const similar=state.rows.concat(state.pending).some(x=>x.kind==='in'&&x.method==='bank'&&x.amount===r.amount&&x.date===r.date);
    const same=r.date+'|'+r.amount;
    if(similar&&f.acceptedDuplicate!==same){
      f.acceptedDuplicate=same;
      return error('Another bank credit for this amount is already listed on this date. Check Activity and Inbox. Tap save again only if these are separate payments.');
    }
  }
  if(mode==='paste')r.origin='paste';
  if(mode==='confirm')r.origin='pay';
  if(!commit(s=>{
    s.rows=s.rows.filter(x=>x.id!==r.id);s.rows.unshift(r);
    s.drafts=s.drafts.filter(x=>x.id!==r.id);s.pending=s.pending.filter(x=>x.id!==r.id);
    if(r.key&&!s.seen.includes(r.key)){s.seen.unshift(r.key);s.seen=s.seen.slice(0,4000)}
  }))return;
  done(mode==='edit'?'Entry updated':r.kind==='move'?'Transfer recorded':r.kind==='in'?'Added to received':'Expense recorded');
}
function showDraft(id){
  const r=state.drafts.find(x=>x.id===id); if(r)startForm('confirm',r);
}
function launchFailed(){
  const r=state.drafts.find(x=>x.id===openDraft);openDraft='';
  if(r&&commit(s=>{s.drafts=s.drafts.filter(x=>x.id!==r.id)})){
    render();startForm('pay',r);error('Couldn’t open '+r.app+'. Select another payment app. No expense has been added.');
  }
}
function detail(id){
  const r=state.rows.find(x=>x.id===id);if(!r)return;
  modal('detail',B.kind(r),`<div class="detail">${rowArt(r)}<h2>${esc(r.name)}</h2><div class="amount ${r.kind==='in'?'good':''}">${money(r.amount)}</div></div>
   <div class="card pad">${pair('When',pretty(r.date)+' · '+timeLabel(r.time))}${pair('Method',B.method(r))}${r.scope?pair('Book',r.scope)+pair('Category',r.category):''}${r.note?pair('Note',r.note):''}${r.origin==='alert'||r.origin==='paste'?pair('Detected via',r.source):''}</div>
   <div class="two mt">${btn('Edit','edit','edit','btn light',r.id)}${btn('Delete','delete','delete','btn danger',r.id)}</div>
   ${r.kind==='out'&&r.method==='bank'?btn('Pay again','again','repeat','btn mt',r.id):''}`);
}
function confirmDelete(id){
  const r=state.rows.find(x=>x.id===id);if(!r)return;
  modal('delete','Delete this entry?',`<div class="stack"><div class="card pad">${esc(r.name)} · ${money(r.amount)}<div class="small">${pretty(r.date)} · ${B.method(r)}</div></div><p>Daybook will update your balances and reports. This cannot cancel a payment or return money.</p>${btn('Delete entry','remove','delete','btn danger',id)}${btn('Cancel','detail','','btn white',id)}</div>`);
}

function activity(){
  const has=!!(filters.start||filters.end||filters.scope||filters.method||filters.category);
  return `<header class="top"><h1>Activity</h1>${round('plus','add','Add entry','solid')}</header>
  <div class="row"><div class="search">${icon('search',19)}<input type="search" id="search" maxlength="70" autocomplete="off" placeholder="Search name, reason or amount" value="${esc(search)}" aria-label="Search activity"></div>${round('filter','filters','Filters',has?'solid':'')}</div>
  <div class="chips mt">${[['','All'],['out','Expenses'],['in','Received'],['move','Transfers']].map(([k,l])=>btn(l,'kind','','chip '+((filters.kind||'')===k?'sel':''),k)).join('')}</div>
  ${has?`<div class="between tight"><span class="small">${esc([filters.start&&pretty(filters.start),filters.end&&'to '+pretty(filters.end),filters.scope,filters.method,filters.category].filter(Boolean).join(' · '))}</span>${btn('Reset','all','','link')}</div>`:''}
  <div id="results">${activityList()}</div>`;
}
let showCount=80;
function matching(){return B.newest(B.select(state.rows,{...filters,q:search}))}
function activityList(){
  const xs=matching(),t=B.total(xs);
  if(!xs.length){
    const filtered=search||Object.values(filters).some(Boolean);
    return `<div class="mt">${filtered?empty('search','No matches','Try a different name or change the filters.',btn('Clear filters','all','','link')):empty('activity','No entries yet','Your payments, cash and incoming money will appear here.',btn('Add your first entry','add','plus','link'))}</div>`;
  }
  let out=`<div class="between mt"><span class="small">${xs.length} ${xs.length===1?'entry':'entries'} · ${t.moves&&!t.in&&!t.out?money(t.moves)+' moved':'Net '+money(t.net)}</span>${btn('Export','export','down','link','activity')}</div>`;
  let d='',groups=new Map();
  for(const r of xs)groups.set(r.date,(groups.get(r.date)||0)+r.amount*(r.kind==='move'?0:r.kind==='out'?-1:1));
  for(const r of xs.slice(0,showCount)){
    if(r.date!==d){
      out+=(d?'</div>':'')+`<div class="between dayhead"><span>${dateLabel(r.date)}</span><span>${money(groups.get(r.date))}</span></div><div class="card">`;
      d=r.date;
    }
    out+=row(r,'all');
  }
  return out+'</div>'+(xs.length>showCount?btn('Show more','moreactivity','chevron','btn light mt'):'');
}
function filterSheet(){
  const categories=[...new Set(state.rows.filter(x=>x.kind!=='move').map(x=>x.category))].sort();
  modal('filter','Filter activity',`<div class="stack">
    <div class="chips">${[['day','Today'],['week','This week'],['month','This month']].map(([k,l])=>btn(l,'quickdate','','chip',k)).join('')}</div>
    <div class="two">${field('From','from',`<input type="date" id="from" min="1900-01-01" value="${filters.start||''}">`)}${field('To','to',`<input type="date" id="to" min="1900-01-01" value="${filters.end||''}">`)}</div>
    ${field('Book','fScope',select('fScope',bookOptions,filters.scope))}
    ${field('Payment method','fMethod',select('fMethod',[['','All methods'],['bank','Bank / UPI'],['cash','Cash']],filters.method))}
    ${field('Category','fCat',select('fCat',[['','All categories'],...categories],filters.category))}
    ${errorBox}${btn('Apply filters','apply','','btn')}${btn('Clear all','all','','link')}</div>`);
}
function applyFilters(){
  const start=$('from').value,end=$('to').value;
  if((start&&start<'1900-01-01')||(end&&end<'1900-01-01')||(start&&end&&start>end))return error('Choose a valid range with the earlier date first.');
  filters={...filters,start,end,scope:$('fScope').value,method:$('fMethod').value,category:$('fCat').value};
  showCount=80;go('activity');
}
function rangeTitle(mode,p){
  const a=B.local(p.start),b=B.local(p.end);
  if(mode==='day')return pretty(p.start);
  if(mode==='month')return pretty(p.start,{year:'numeric',month:'long'});
  return pretty(p.start,a.getFullYear()!==b.getFullYear()?{day:'numeric',month:'short',year:'numeric'}:a.getMonth()===b.getMonth()?{day:'numeric'}:{day:'numeric',month:'short'})+' – '+pretty(p.end);
}
function reportFilter(){return {...B.period(repMode,anchor),scope:repScope,method:repMethod}}
function chart(buckets){
  const max=Math.max(1,...buckets.flatMap(t=>[t.in,t.out]));
  const title=repMode==='day'?'By time of day':repMode==='week'?'By weekday':'By date';
  const active=buckets[selectedBar];
  return `<div class="card pad mt">
  <div class="between wrap"><h3>${title}</h3><div class="legend"><span><i class="swatch" style="background:#249071"></i>In</span><span><i class="swatch" style="background:#e98b55"></i>Out</span></div></div>
  <div class="chart ${repMode}">${buckets.map((t,i)=>`<button class="bucket ${selectedBar===i?'sel':''}" data-action="bar" data-v="${i}" aria-label="${t.detail}, received ${money(t.in)}, spent ${money(t.out)}"><i style="background:#249071;height:${t.in?Math.max(2,t.in/max*100):0}%"></i><i style="background:#e98b55;height:${t.out?Math.max(2,t.out/max*100):0}%"></i><span>${repMode!=='month'||[0,4,9,14,19,24,29].includes(i)?t.label:''}</span></button>`).join('')}</div>
  <div class="small">${active?`<strong>${active.detail}</strong> · In ${money(active.in)} · Out ${money(active.out)}`:repMode==='day'?'Tap a bar to check a four-hour period.':'Tap a bar to see the amounts for that day.'}</div></div>`;
}
function breakdown(xs){
  const data=B.breakdown(xs,repKind),sum=B.total(xs)[repKind];
  let pc=0;
  const swatches=data.map(([k,n],i)=>{const prev=pc;pc+=n*100/sum;return color[i%color.length]+' '+prev+'% '+pc+'%'}).join(',');
  const company=B.total(xs.filter(r=>r.scope==='Company'))[repKind];
  const catLink=(k,n,i)=>`<button class="catr" data-action="cat" data-v="${esc(k)}"><i class="swatch" style="background:${color[i%color.length]}"></i><span class="grow">${esc(k)}</span><small>${Math.round(n*100/sum)}%</small><b>${money(n)}</b>${icon('right',15)}</button>`;
  return `<div class="between section"><h2>Categories</h2><div class="select-sm">${select('breakKind',[['out','Expenses'],['in','Received']],repKind,'Category type')}${icon('chevron',15)}</div></div>
  ${data.length?`<div class="card pad"><div class="split"><div class="donut" style="background:conic-gradient(${swatches})"><div>${data.length}<small>${data.length===1?'category':'categories'}</small></div></div>
    <div class="stack"><div><small>Company</small><h3>${money(company)}</h3></div><div><small>Personal</small><h3>${money(sum-company)}</h3></div></div></div>
    ${data.map(([k,n],i)=>catLink(k,n,i)).join('')}</div>`:empty('tag',repKind==='out'?'No expenses':'No income','Change the period or category type to see a breakdown.')}`;
}
function reports(){
  const p=reportFilter(),xs=B.select(state.rows,p),t=B.total(xs);
  const title=rangeTitle(repMode,p);
  return `<header class="top"><h1>Reports</h1>${round('down','export','Export report','','report')}</header>
    ${seg('period',[['day','Daily'],['week','Weekly'],['month','Monthly']],repMode)}
    <div class="between range">${round('left','prev','Previous period')}<button data-action="pickdate">${icon('calendar',18)}${title}</button><button aria-label="Next period" class="round" data-action="next" ${p.end>=B.day()?'disabled':''}>${icon('right',20)}</button></div>
    <div class="between mb"><div class="chips">${bookOptions.map(([k,l])=>btn(l,'repscope','','chip '+(repScope===k?'sel':''),k)).join('')}</div><span class="select-sm">${select('repMethod',[['','All methods'],['bank','Bank'],['cash','Cash']],repMethod,'Report method')}${icon('chevron',14)}</span></div>
    <div class="summary"><div class="between"><span class="small">Net cash flow</span><span class="small">${xs.length} ${xs.length===1?'entry':'entries'}</span></div><div class="amount">${money(t.net)}</div>
    <div class="two">${['in','out'].map(k=>`<div><span class="inline small">${icon(k==='in'?'arrowdown':'arrowup',15)}${listName(k)}</span><div class="amount" style="font-size:${cashSize(money(t[k]),18,1.03)}px">${money(t[k])}</div></div>`).join('')}</div></div>
    ${t.moves?'<p class="small tight">Internal transfers are excluded from income and expenses.</p>':''}
    ${t.out||t.in?chart(B.buckets(xs,repMode,p))+breakdown(xs):`<div class="mt">${empty('reports','No income or spending','Pick another period or add an entry to see your breakdown.',btn('Add entry','add','plus','link'))}</div>`}
    ${xs.length?`<div class="two mt">${btn('View entries','reportlist','activity','btn white sml')}${btn('Export','export','down','btn sml','report')}</div>`:''}`;
}
function exportMenu(source){
  const xs=source==='report'?B.select(state.rows,reportFilter()):matching();
  if(!xs.length)return toast('No transactions to export for this selection.');
  modal('export','Export '+(source==='report'?'report':'activity'),`<div class="stack"><p class="muted">${xs.length} selected ${xs.length===1?'entry':'entries'}. Exports include the full amounts and notes, even when your dashboard is hidden. Save them somewhere private.</p><div class="card">${line('activity','PDF report','Summary, categories and transactions.','pdf',source)}${line('reports','CSV spreadsheet','Open in Excel or Google Sheets.','csv',source,'office')}</div></div>`);
}
function exportData(source,fmt){
  const f=source==='report'?reportFilter():{...filters,q:search},xs=B.newest(B.select(state.rows,f)),t=B.total(xs);
  if(!xs.length)return toast('Nothing to export.');
  const period=source==='report'?rangeTitle(repMode,f):'Activity';
  const subtitle=[period,f.scope||'All books',f.method||'Bank + cash',f.category,f.kind&&listName(f.kind),f.q].filter(Boolean).join('  ·  ');
  const file='Daybook-'+(source==='report'?repMode+'-'+f.start:'activity-'+B.day());
  const payload=fmt==='csv'?B.csv(xs):JSON.stringify({
    subtitle, generated:pretty(B.day()),received:B.money(t.in),spent:B.money(t.out),net:B.money(t.net),
    categories:B.breakdown(xs).map(([k,v])=>[k,B.money(v)]),
    rows:xs.map(r=>[pretty(r.date),timeLabel(r.time),r.name,r.note,r.scope||'Transfer',r.category,B.method(r),B.kind(r),B.money(r.amount)])
  });
  closeSheet();Device.exportFile(fmt,file+'.'+fmt,payload);
}

function alertStatus(d=status()){
  return d.mode==='off'?'Off':!d.granted?'Permission needed':d.mode==='auto'?'Auto-add clear credits':'Review first';
}
function settings(){
  const b=B.balance(state);
  return `<header class="top"><h1>Settings</h1></header>
  <div class="card">${line('wallet','Bank & cash',money(b.bank)+' in bank · '+money(b.cash)+' in cash','balances')}${line('swap','Move money','Withdraw or deposit cash.','move','','office')}${line('target','Monthly budget',state.limit?money(state.limit):'Set a spending limit.','budget','','transport')}</div>
  <div class="caption">Payments & alerts</div>
  <div class="card">${line('arrowup','Preferred payment app',state.provider,'apps')}${line('bell','Incoming alerts',alertStatus(),'alerts','','office')}${line('sms','Paste a credit message','Check an SMS without giving access.','paste','','shopping')}</div>
  <div class="caption">Your data</div>
  <div class="card">${line('down','Back up entries','Save a file before changing phones.','backup')}${line('upload','Restore a backup','Load a Daybook JSON file.','restore','','office')}${line('lock','Privacy & help','Storage, payments and alert support.','help','','other')}</div>
  <div class="brandstamp">${icon('lock',14)}Daybook 1.0.1 · Stored on this device</div>`;
}
function appList(){
  modal('apps','Preferred app',`<p class="muted mb">Choose which app opens when you pay. You can switch it for any payment.</p><div class="card">${B.apps.map(k=>line('arrowup',k,Device.installed(k)?'Available':'Not installed','provider',k,'',state.provider===k)).join('')}</div>`);
}
function inbox(){
  const alerts=B.newest(state.rows.filter(r=>r.origin==='alert')).slice(0,12);
  modal('inbox','Inbox',`<div class="stack">
    ${state.drafts.length?`<h3>Pending payments</h3><div class="card">${state.drafts.map(r=>row(r,'all','draft')).join('')}</div>`:''}
    ${state.pending.length?`<h3>Review incoming money</h3><div class="card">${state.pending.map(r=>row(r,'alert','review')).join('')}</div>`:''}
    ${!state.drafts.length&&!state.pending.length?empty('circle','All caught up','No payments or incoming alerts need your review.'):''}
    <div class="card">${line('sms','Paste a credit message','Extract the amount from a bank alert.','paste')}${line('bell','Incoming alerts',alertStatus(),'alerts','','office')}</div>
    ${alerts.length?`<h3>Recent credits from alerts</h3><div class="card">${alerts.map(r=>row(r)).join('')}</div>`:''}</div>`);
}
function alerts(){
  const st=status();
  modal('alerts','Incoming alerts',`<div class="stack">
    <p>Daybook can read new payment alerts from supported UPI apps and SMS notifications. It looks for incoming rupees and checks for duplicates when you open the app.</p>
    ${notice('Android grants broad notification access. Daybook checks only supported apps, skips OTP patterns and saves extracted credit details locally. It never reads your SMS history.','lock','soft')}
    <div class="card">${line('x','Off','Ignore new alerts.','setmode','off','other',st.mode==='off')}${line('activity','Review first','Check each credit before adding it.','setmode','review','office',st.mode==='review')}${line('arrowdown','Auto-add clear credits','Uncertain senders and similar amounts go to your inbox.','setmode','auto','',st.mode==='auto')}</div>
    <p class="hint">Notification access is ${st.granted?'granted':'off'}. ${st.mode!=='off'&&!st.granted?'Turn it on for Daybook in Android settings to use this feature. ':''}You can revoke access at any time. Alerts may be delayed, hidden, incorrect or spoofed. Verify credits with your bank.</p>
    ${st.mode!=='off'||st.granted?btn('Android notification settings','access','settings','btn '+(st.granted?'light':'')):''}
    ${btn('Paste a message instead','paste','sms','link')}</div>`);
}
function paste(){
  modal('paste','Paste a credit message',`<div class="stack"><p>Paste one transaction alert, for example “₹1,250 received from Aman”. You can correct the details before saving.</p>
    ${field('Bank or UPI message','message','<textarea id="message" maxlength="2500" autocomplete="off" spellcheck="false" placeholder="Paste a message here…"></textarea>')}
    ${notice('Leave out OTPs, PINs and security codes. Message text is processed here and discarded.','lock','soft')}${errorBox}
    ${btn('Check message','parse','search','btn')}${btn('Enter manually','receive','','link')}</div>`);
}
function parseMessage(){
  const e=JSON.parse(Device.parseCredit($('message').value));
  if(!e)return error('No clear INR credit found. Use one completed credit message or enter the amount manually.');
  const r=B.alertRow(state,e);r.origin='paste';
  if(state.seen.includes(e.key)||state.pending.some(x=>x.key===e.key))return error('This alert has already been processed. Check Activity and your Inbox first.');
  r.duplicate=state.rows.concat(state.pending).some(x=>x.kind==='in'&&x.amount===r.amount&&x.date===r.date);
  $('message').value='';startForm('paste',r);
}
function syncAlerts(){
  if(blocked||!state)return;
  try{
    const events=JSON.parse(Device.queued());
    if(events.length){
      let changes;
      if(!commit(s=>{changes=B.ingest(s,events)}))return;
      Device.acknowledge(JSON.stringify(events.map(x=>x.key)));
      if(sheetName==='inbox')inbox();
      if(!sheetName||tab==='home')render();
      if(changes.added+changes.held)toast([changes.added&&changes.added+' added to received',changes.held&&changes.held+' to review'].filter(Boolean).join(' · '));
    }
  }catch(e){toast('Incoming alerts couldn’t be loaded. Check your entries manually.')}
}
function resume(){
  if(blocked||!state)return;
  syncAlerts();
  if(sheetName==='alerts')alerts();
  if(!sheetName&&(dateAtRender!==B.day()||tab==='settings'))render();
  if(openDraft){
    const id=openDraft;openDraft='';showDraft(id);
  }
}
function help(){
  modal('help','Privacy & help',`<div class="stack">
  <h3>Balances</h3><p>Bank combines UPI, bank and other non-cash payments. Set the current balances after logging earlier payments. Withdrawals and deposits only move money between bank and cash.</p>
  <h3>Payments</h3><p>Long-press the Daybook launcher icon for quick actions on supported launchers. Start in Pay, select a reason and finish in your UPI app. Daybook doesn’t send the recipient, amount or note, or check the bank’s result. Return and confirm only after a successful payment. Check the bell for pending entries. Use Already paid for outside purchases.</p>
  <h3>Alerts</h3><p>Optional, for new English INR credits shown by PhonePe, Paytm, Google Pay, BHIM, Google Messages, Samsung Messages, Android Messages and SMS Organizer. Android and your settings may hide alerts. Other currencies, debits and unclear messages are skipped. You can paste a credit manually and adjust its date.</p>
  <h3>Private storage</h3><p>Your ledger and incoming queue are encrypted on this phone. Daybook has no internet permission. It stores a credit’s amount, date, detected name, source and duplicate-check code. Exported files are unencrypted. Uninstalling or clearing app storage removes local data. Make a backup before reinstalling.</p>
  <h3>About</h3><p class="small">Daybook 1.0.1 · Inter, copyright 2016 The Inter Project Authors. SIL Open Font License 1.1.</p>
  ${btn('Close','close','','btn light')}</div>`);
}
function backup(){
  modal('backup','Back up your daybook',`<div class="stack"><p>Save your balances, entries, notes, pending payments, budget and payment preference. The backup excludes notification permissions and unprocessed alerts.</p>${notice('This JSON file is unencrypted. Anyone with access to it can read the amounts and notes. Choose a private location.','lock','')}${btn('Choose where to save','savebackup','down','btn')}</div>`);
}
function restorePreview(text){
  try{
    const obj=B.validate(JSON.parse(text));
    if(obj.rows.concat(obj.pending,obj.drafts).some(x=>x.date>B.day()))throw Error('Future entries');
    restoreCandidate=obj;
    modal('restore','Replace current entries?',`<div class="stack"><p>The selected backup contains <b>${obj.rows.length} transactions</b>, ${obj.drafts.length} pending payments and ${obj.pending.length} credits for review.</p>${notice('Restoring replaces all '+state.rows.length+' current entries and your balances. Save a separate backup first if you want to keep them.','info','')}${btn('Replace with backup','replace','upload','btn danger')}${btn('Cancel','close','','btn white')}</div>`);
  }catch(e){restoreCandidate=null;toast('This is not a valid Daybook backup. Nothing was changed.')}
}
function shortcut(action){
  if(blocked||sheetName)return;
  if(['newpay','cash','receive'].includes(action)){go('home');handle(action,'')}
}
function back(){
  if(sheetName){closeSheet();return true}
  if(tab!=='home'){go('home');return true}
  return false;
}
function handle(a,v){
  switch(a){
    case 'tab':if(v==='activity'){activityWith();break}go(v);break;
    case 'all':showCount=80;activityWith();break;
    case 'close':closeSheet();break;
    case 'balances':balances();break;
    case 'savebalances':saveBalances();break;
    case 'hide':if(commit(s=>s.hidden=!s.hidden))render();break;
    case 'stat':activityWith({...B.period(overview),kind:v});break;
    case 'budget':budget();break;
    case 'clearbudget':case 'savebudget':{
      const limit=a==='clearbudget'?0:B.parse($('limit').value);
      if(limit===null)return error('Enter a valid monthly amount.','limit');
      if(commit(s=>s.limit=limit))done(limit?'Budget updated':'Budget removed');break}
    case 'add':addMenu();break;
    case 'newpay':startForm('pay');break;
    case 'cash':case 'move':case 'paid':case 'receive':startForm(a);break;
    case 'scope':case 'method':case 'movemethod':case 'paymode':case 'cashkind':case 'preset':case 'more':formAction(a,v);break;
    case 'submit':submit();break;
    case 'draft':showDraft(v);break;
    case 'discarddraft':if(commit(s=>s.drafts=s.drafts.filter(x=>x.id!==v)))done('Draft discarded. Balance unchanged.');break;
    case 'detail':detail(v);break;
    case 'edit':startForm('edit',state.rows.find(x=>x.id===v));break;
    case 'again':{
      const x=state.rows.find(x=>x.id===v);
      startForm('pay',{...x,id:B.id(),date:B.day(),time:B.clock(),note:'',app:state.provider,origin:'manual',source:''});break}
    case 'delete':confirmDelete(v);break;
    case 'remove':if(commit(s=>s.rows=s.rows.filter(x=>x.id!==v)))done('Entry deleted');break;
    case 'kind':filters.kind=v;showCount=80;render();break;
    case 'filters':filterSheet();break;
    case 'quickdate':{const p=B.period(v);$('from').value=p.start;$('to').value=p.end;break}
    case 'apply':applyFilters();break;
    case 'moreactivity':showCount+=80;$('results').innerHTML=activityList();break;
    case 'period':repMode=v;selectedBar=-1;render();break;
    case 'prev':case 'next':{
      const p=B.period(repMode,anchor,a==='next'?1:-1);if(p.start>B.day()||p.start<'1900-01-01')return;
      anchor=p.end>B.day()?B.day():p.end;selectedBar=-1;render();break}
    case 'pickdate':modal('date','Choose a date',`<div class="stack">${field('Show the period containing','anchor',`<input type="date" id="anchor" min="1900-01-01" value="${anchor}" max="${B.day()}">`)}${errorBox}${btn('View report','showdate','calendar','btn')}${btn('Go to today','today','','link')}</div>`);break;
    case 'showdate':case 'today':{
      const when=a==='today'?B.day():$('anchor').value;
      if(!when||when>B.day()||when<'1900-01-01')return error('Choose a date up to today.');
      anchor=when;selectedBar=-1;done();break}
    case 'bar':selectedBar=+v===selectedBar?-1:+v;render();break;
    case 'repscope':repScope=v;selectedBar=-1;render();break;
    case 'cat':activityWith({...reportFilter(),kind:repKind,category:v});break;
    case 'reportlist':activityWith(reportFilter());break;
    case 'export':exportMenu(v);break;
    case 'csv':case 'pdf':exportData(v,a);break;
    case 'apps':appList();break;
    case 'provider':if(commit(s=>s.provider=v))done(v+' selected');break;
    case 'alerts':alerts();break;
    case 'access':Device.permissions();break;
    case 'setmode':
      if(!Device.capture(v))return toast('Couldn’t change incoming alerts.');
      render();alerts();
      if(v!=='off'&&!status().granted)Device.permissions();
      if(v==='off')toast('New alerts are off.');
      break;
    case 'inbox':inbox();break;
    case 'paste':paste();break;
    case 'parse':parseMessage();break;
    case 'review':startForm('review',state.pending.find(x=>x.id===v));break;
    case 'dismiss':if(commit(s=>s.pending=s.pending.filter(x=>x.id!==v)))done('Alert dismissed. Balance unchanged.');break;
    case 'help':help();break;
    case 'backup':backup();break;
    case 'savebackup':closeSheet();Device.exportFile('json','Daybook-backup-'+B.day()+'.json',JSON.stringify(state));break;
    case 'restore':Device.importBackup();break;
    case 'replace':
      if(restoreCandidate&&commit(s=>Object.assign(s,restoreCandidate)))done('Backup restored.');
      break;
  }
}
document.addEventListener('click',e=>{
  if(blocked)return;
  if(e.target===$('overlay'))return closeSheet();
  const b=e.target.closest('button[data-action]');
  if(b&&!b.disabled)handle(b.dataset.action,b.dataset.v);
});
document.addEventListener('input',e=>{
  if(e.target.id==='name'&&form)suggest();
  if(e.target.id==='search'){search=e.target.value;showCount=80;$('results').innerHTML=activityList()}
});
document.addEventListener('change',e=>{
  const v=e.target.value;
  switch(e.target.id){
    case 'overview':overview=v;render();break;
    case 'breakKind':repKind=v;render();break;
    case 'repMethod':repMethod=v;selectedBar=-1;render();break;
    case 'provider':readForm();drawForm($('sheet').scrollTop);break;
    case 'category':form.catLock=true;form.custom=v==='*';$('newCat').hidden=!form.custom;if(form.custom)$('custom').focus();break;
  }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')back()});
window.Daybook={back,shortcut,resume,syncAlerts,restorePreview,launchFailed,toast};
try{
  const text=Device.load();
  state=text===''?B.fresh():B.validate(JSON.parse(text));
  render();syncAlerts();
  if(state.drafts.length)showDraft(state.drafts[0].id);
  setInterval(()=>{if(!document.hidden&&!sheetName&&dateAtRender!==B.day()){anchor=B.day();render()}},30000);
}catch(e){fatal()}
