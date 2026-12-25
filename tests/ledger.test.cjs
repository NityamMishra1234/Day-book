const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../app/src/main/assets/book.js');
function row(fields={}){return {id:B.id(),name:'Porter',scope:'Company',category:'Transport',kind:'out',method:'bank',amount:12050,source:'',app:'',origin:'manual',date:'2026-12-25',time:'13:00',note:'',...fields}}
test('Indian currency, paise, input bounds',()=>{
  assert.equal(B.money(12345678901),'₹12,34,56,789.01');
  assert.equal(B.money(-45050),'−₹450.50');
  assert.equal(B.parse('₹1,23,456.89'),12345689);
  assert.equal(B.parse('1,234,567.9'),123456790);
  assert.equal(B.parse('.01'),1);
  assert.equal(B.parse('-200.9',true),-20090);
  for(const input of ['-12','12,31','abc','1.012','2e5','00..9','1.2.3','10000000000','',Infinity,' '])assert.equal(B.parse(input),null);
  for(let i=0;i<2500;i++){const n=Math.floor(Math.random()*999999999990);assert.equal(B.parse(B.money(n)),n);assert.equal(B.parse(B.decimal(n)),n)}
});
test('Calendar boundaries, leap year, Monday weeks and year transitions',()=>{
  assert.deepEqual(B.period('month','2024-01-31',1),{start:'2024-02-01',end:'2024-02-29'});
  assert.deepEqual(B.period('month','2027-01-31',-1),{start:'2026-12-01',end:'2026-12-31'});
  assert.deepEqual(B.period('week','2027-01-03'),{start:'2026-12-28',end:'2027-01-03'});
  assert.deepEqual(B.period('day','2027-01-01',-1),{start:'2026-12-31',end:'2026-12-31'});
  assert.equal(B.shift('2024-03-01',-1),'2024-02-29');
});
test('Porter defaults, learned labels and overrides',()=>{
  assert.deepEqual(B.suggest('Company - Porter','out',[]),{scope:'Company',category:'Transport'});
  assert.deepEqual(B.suggest(' porter ','out',[row({category:'Office',scope:'Personal'})]),{category:'Office',scope:'Personal'});
  assert.deepEqual(B.suggest('Reimbursement','in',[]),{scope:'Company',category:'Reimbursement'});
  assert.equal(B.suggest('unknown','out',[]),null);
});
test('Wallet transfers, totals, filtering and buckets',()=>{
  const s=B.fresh();s.opening={bank:100000,cash:20000};
  s.rows.push(row(),row({kind:'in',amount:50000,scope:'Personal',category:'Salary',name:'ABC'}),
    row({kind:'move',scope:'',category:'Transfer',amount:10000,name:'Withdrawal'}),
    row({kind:'move',scope:'',category:'Transfer',amount:5000,name:'Deposit',method:'cash'}),
    row({method:'cash',name:'Lunch',category:'Food',scope:'Personal',amount:25000}));
  B.validate(s);
  assert.deepEqual(B.balance(s),{bank:132950,cash:0,all:132950});
  assert.deepEqual(B.total(s.rows),{in:50000,out:37050,bank:32950,cash:-20000,net:12950,moves:15000});
  assert.deepEqual(B.breakdown(s.rows),[['Food',25000],['Transport',12050]]);
  assert.equal(B.select(s.rows,{scope:'Company',kind:'out',q:'porTER'}).length,1);
  assert.equal(B.select(s.rows,{method:'cash'}).length,3);
  assert.equal(B.select(s.rows,{category:'Transport'}).length,1);
  assert.equal(B.select(s.rows,{start:'2026-12-26'}).length,0);
  for(const [mode,length] of [['day',6],['week',7],['month',31]]){
    const buckets=B.buckets(s.rows,mode,B.period(mode,'2026-12-25'));
    assert.equal(buckets.length,length);assert.equal(buckets.reduce((sum,x)=>sum+x.net,0),12950);
  }
});
test('Idempotent alert replay, review queue, automatic and manual credits',()=>{
  const s=B.fresh(),event={at:new Date(2026,11,25,14).getTime(),key:'abc',amount:10000,name:'Mira',source:'SMS',review:false};
  assert.deepEqual(B.ingest(s,[event,event]),{added:1,held:0});
  assert.deepEqual(B.ingest(s,[event]),{added:0,held:0});
  assert.deepEqual(B.ingest(s,[{...event,key:'def',source:'PhonePe'}]),{added:0,held:1});
  assert.equal(s.pending[0].duplicate,true);
  assert.deepEqual(B.ingest(s,[{...event,amount:999,key:'ghi',review:true}]),{added:0,held:1});
  assert.equal(B.balance(s).all,10000);
  assert.equal(B.validate(s),s);
  s.rows.push(row({kind:'in',amount:3333}));
  assert.deepEqual(B.ingest(s,[{...event,amount:3333,key:'jkl'}]),{added:0,held:1});
  assert.equal(B.balance(s).all,13333);
});
test('CSV uses decimal amounts, escapes quotes and guards against spreadsheet formulas',()=>{
  const csv=B.csv([row({note:'=1+1',name:'X, "LTD"'})]);
  assert.match(csv,/"120.50"/);assert.match(csv,/"'=1\+1"/);assert.match(csv,/"X, ""LTD"""/);
});
test('Backup validator rejects malformed data, duplicate IDs, unsafe numbers and invalid dates',()=>{
  const s=B.fresh();s.rows.push(row());
  assert.deepEqual(B.validate(JSON.parse(JSON.stringify(s))),s);
  for(const fields of [{id:'<script>'},{amount:-123},{amount:1.5},{date:'2026-02-29'},{time:'24:00'},{name:''},{method:'unknown'},{app:'Any app'}])assert.throws(()=>B.validate({...s,rows:[row(fields)]}));
  assert.throws(()=>B.validate({...s,rows:s.rows.concat(s.rows)}));
  assert.throws(()=>B.validate({...s,version:2}));
});
