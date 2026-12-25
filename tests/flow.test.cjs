// Test screen controllers without an Android device. A small DOM double stores
// controls by ID. These tests deliberately do not claim pixel/device coverage.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),a=require('node:assert/strict');
const dir=path.join(__dirname,'../app/src/main/assets');
function setup(ledger=''){
  const nodes={};
  class Field {
    constructor(id) {this.id=id;this.value='';this.hidden=false;this.scrollTop=0;this.classList={add(){},remove(){}};this.owned=[];nodes[id]=this}
    set innerHTML(html){
      this.html=html;for(const id of this.owned)delete nodes[id];this.owned=[];
      for(const m of html.matchAll(/<(\w+)\b([^>]*?\bid="([^"]+)"[^>]*)>/g)){
        const field=new Field(m[3]);this.owned.push(field.id);
        field.value=(m[2].match(/\bvalue="([^"]*)"/)||[])[1]||'';
        if(m[1]==='select'){
          const options=html.slice(m.index).split('</select>')[0];
          field.value=(options.match(/<option value="([^"]*)" selected/)||options.match(/<option value="([^"]*)"/)||[])[1];
        }
      }
    }
    get innerHTML(){return this.html||''}
    get firstElementChild(){return /^\s*<\w/.test(this.innerHTML)?{}:null}
    scrollIntoView(){} focus(){}
  }
  for(const n of ['page','nav','sheet','overlay','toast','body'])new Field(n);
  const listeners={};
  const context={crypto,console,setTimeout:()=>1,setInterval:()=>1,clearTimeout(){},innerWidth:390,scrollTo(){},
    document:{body:nodes.body,getElementById:id=>nodes[id],addEventListener:(k,h)=>listeners[k]=h,querySelector:()=>({})}};
  context.window=context;
  vm.createContext(context);
  const run=src=>vm.runInContext(src,context);
  run(fs.readFileSync(path.join(__dirname,'mock.js'),'utf8'));context.fake.ledger=ledger;
  if(process.env.DAYBOOK_APK_TEST){
    const folder=process.env.DAYBOOK_APK_TEST;
    const html=fs.readFileSync(path.join(folder,'offline.html'),'utf8');
    const scripts=[...html.matchAll(/<script nonce="[^"]+">([\s\S]*?)<\/script>/g)];
    a.equal(scripts.length,3);
    for(const script of scripts)run(script[1]);
    a.equal(run(fs.readFileSync(path.join(folder,'ready.js'),'utf8')),true);
    run('window.Daybook.resume()');
  }else for(const f of ['book.js','art.js','app.js'])run(fs.readFileSync(path.join(dir,f),'utf8'));
  a.equal(run('blocked'),false);
  const set=(k,v)=>{a.ok(nodes[k],k+' field missing');nodes[k].value=v;listeners.input({target:nodes[k]});listeners.change({target:nodes[k]})};
  return {run,nodes,set,press:(key,v='')=>context.handle(key,v),fake:context.fake,state:()=>run('state'),balance:()=>run('B.balance(state)')};
}
test('Set balances, pay Porter with Paytm, confirm, remember provider and choose not paid',()=>{
  const x=setup(),{nodes,set,press,fake,state,balance,run}=x;
  a.match(nodes.page.html,/Set your balances/);
  press('balances');set('bankBal','12000');set('cashBal','500');press('savebalances');
  a.equal(balance().all,1250000);a.equal(state().rows.length,0);
  press('newpay');set('amount','350.25');set('name','Porter');set('provider','Paytm');
  a.equal(nodes.category.value,'Transport');a.equal(run('form.r.scope'),'Company');press('submit');
  a.equal(fake.launched,'Paytm');a.equal(state().drafts.length,1);a.equal(balance().bank,1200000);
  run('Daybook.resume()');a.match(nodes.sheet.html,/Did the payment go through/);press('submit');
  a.equal(state().drafts.length,0);a.equal(state().rows.length,1);a.equal(balance().bank,1164975);
  a.equal(state().rows[0].scope,'Company');a.equal(state().rows[0].category,'Transport');
  press('newpay');a.equal(nodes.provider.value,'Paytm');set('name','Tea');set('amount','15');press('submit');run('Daybook.resume()');
  press('discarddraft',state().drafts[0].id);a.equal(state().drafts.length,0);a.equal(balance().bank,1164975);
  const rebooted=setup(fake.ledger);a.equal(rebooted.state().provider,'Paytm');a.equal(rebooted.balance().all,1214975);
});
test('Uninstalled provider, app launch failure, and recovery of drafts after restart',()=>{
  const {press,set,fake,state,run,nodes}=setup();fake.installed=false;
  press('newpay');set('amount','145');press('preset','Porter');press('submit');
  a.equal(state().drafts.length,0);a.match(nodes.error.textContent,/available/);
  fake.installed=true;press('submit');run('Daybook.launchFailed()');a.equal(state().drafts.length,0);
  a.equal(nodes.amount.value,'145');press('submit');const x=setup(fake.ledger);
  a.match(x.nodes.sheet.html,/Confirm payment/);x.press('close');x.press('inbox');a.match(x.nodes.sheet.html,/Pending payments/);
  x.press('draft',x.state().drafts[0].id);x.set('amount','140');x.press('submit');a.equal(x.balance().all,-14000);
});
test('Cash in/out, bank transfer, edit, delete, and correct without new income',()=>{
  const {press,set,state,balance,run}=setup();
  press('cash');press('cashkind','in');set('amount','1000');set('name','Aman');press('submit');
  press('cash');set('amount','25');set('name','Tea');press('submit');a.equal(balance().cash,97500);
  press('move');press('movemethod','cash');set('amount','500');press('submit');
  a.equal(balance().bank,50000);a.equal(balance().cash,47500);a.equal(run('B.total(state.rows).net'),97500);
  const id=state().rows.find(r=>r.name==='Tea').id;
  press('detail',id);press('edit',id);set('amount','20');press('submit');a.equal(balance().all,98000);
  press('delete',id);press('remove',id);a.equal(balance().all,100000);
  press('balances');set('bankBal','1500');set('cashBal','250');press('savebalances');
  a.equal(balance().all,175000);a.equal(run('B.total(state.rows).in'),100000);
});
test('Reports, custom types, search, CSV, PDF payload and no live payment for an already-paid entry',()=>{
  const {press,set,nodes,state,run,fake}=setup();
  press('newpay');press('paymode','paid');set('name','Metro');set('amount','150');press('scope','Company');
  set('category','*');set('custom','Local transport');press('submit');a.equal(fake.launched,'');a.equal(state().rows[0].category,'Local transport');
  press('tab','reports');press('period','day');press('period','week');press('period','month');
  press('repscope','Company');a.match(nodes.page.html,/Local transport/);
  press('export','report');press('pdf','report');const report=JSON.parse(fake.exports[0].data);
  a.equal(report.spent,'₹150');a.equal(report.rows.length,1);
  press('reportlist');set('search','Metro');a.match(nodes.results.html,/Metro/);
  press('export','activity');press('csv','activity');a.match(fake.exports[1].data,/150.00/);
  press('all');press('filters');press('quickdate','day');set('fScope','Personal');press('apply');
  a.match(nodes.page.html,/No matches/);press('tab','home');press('hide');a.doesNotMatch(nodes.page.html,/₹150/);press('hide');
  press('tab','settings');press('budget');set('limit','600');press('savebudget');press('tab','home');
  a.match(nodes.page.html,/₹450/);a.equal(run('state.limit'),60000);
});
test('Incoming credit, review, duplicate, manual paste, safe rendering and restore',()=>{
  const {press,set,fake,state,run,balance,nodes}=setup();
  const e={at:Date.now(),key:'k1',name:'<img src=x>',amount:80000,review:false,source:'SMS'};
  fake.alerts.push(e);run('Daybook.syncAlerts()');a.equal(balance().all,80000);a.doesNotMatch(nodes.page.html,/<img src=x>/);
  fake.alerts.push({...e,key:'k2'});run('Daybook.syncAlerts()');a.equal(state().pending.length,1);
  press('inbox');press('review',state().pending[0].id);a.match(nodes.sheet.html,/Possible duplicate/);press('dismiss',state().pending[0].id);
  press('paste');set('message','120 received');press('parse');press('submit');a.equal(balance().all,92000);
  press('backup');press('savebackup');a.equal(JSON.parse(fake.exports[0].data).rows.length,2);
  run('Daybook.restorePreview("bogus")');a.equal(state().rows.length,2);
  run('Daybook.restorePreview(JSON.stringify(B.fresh()))');press('replace');a.equal(state().rows.length,0);
  run('Daybook.restorePreview(fake.exports[0].data)');press('replace');a.equal(balance().all,92000);
});
test('Failed writes do not alter the in-memory balance',()=>{
  const {press,set,run,balance,nodes}=setup();
  run('Device.save=()=>false');press('receive');set('amount','445.50');set('name','Lata');press('submit');
  a.equal(balance().all,0);a.match(nodes.error.textContent,/Nothing was changed/);
});
test('Quick actions and same-day credit warning allow a true second payment with confirmation',()=>{
  const {run,press,set,balance,nodes}=setup();
  run('Daybook.shortcut("newpay")');a.match(nodes.sheet.html,/Pay now/);press('close');
  run('Daybook.shortcut("cash")');a.match(nodes.sheet.html,/Cash entry/);press('close');
  for(let i=0;i<2;i++){
    run('Daybook.shortcut("receive")');set('amount','500');set('name','Arjun');press('submit');
    a.equal(balance().all,50000);
  }
  a.match(nodes.error.textContent,/Another bank credit/);
  press('submit');a.equal(balance().all,100000);
});
test('Similar incoming credit from another source stays out of balances until explicitly approved',()=>{
  const {run,press,fake,state,balance}=setup();
  const e={at:Date.now(),amount:120000,name:'Meera',key:'01',review:true,source:'PhonePe'};
  fake.alerts.push(e);run('Daybook.syncAlerts()');a.equal(balance().all,0);
  press('review',state().pending[0].id);press('submit');a.equal(balance().bank,120000);
  fake.alerts.push({...e,key:'02',review:false,source:'SMS'});run('Daybook.syncAlerts()');
  a.equal(balance().bank,120000);a.equal(state().pending.length,1);
});
