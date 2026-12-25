// Browser test adapter only. This file is never packaged into the Android app.
window.fake={ledger:'',alerts:[],installed:true,launched:'',exports:[],mode:'off',granted:true};
window.Device={
 load:()=>fake.ledger,save:t=>{fake.ledger=t;return true},
 status:()=>JSON.stringify({mode:fake.mode,granted:fake.granted}),installed:()=>fake.installed,
 launch:app=>{fake.launched=app},queued:()=>JSON.stringify(fake.alerts),
 acknowledge:()=>{fake.alerts=[]},capture:m=>{fake.mode=m;return true},permissions:()=>{},
 exportFile:(fmt,name,data)=>{fake.exports.push({fmt,name,data})},importBackup:()=>{},
 parseCredit:x=>x.includes('120')?JSON.stringify({amount:12000,name:'Mira',at:Date.now(),source:'Message',key:'msg1'}):'null'
};
