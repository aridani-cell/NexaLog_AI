const {chromium}=require((process.env.NEXALOG_RUNTIME?process.env.NEXALOG_RUNTIME+'/':'')+'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
const {N}=require('../../scripts/source.cjs');
const a={agile:{debut:{},journal:[]}};
assert.deepEqual([1,2,3].map(i=>N.agileProgress(a,i).total),[42,47,47]);
assert.throws(()=>N.agileMove(a,'US01','Terminé'));
N.startSprint(a,2,'2025-01-01');
assert.throws(()=>N.startSprint(a,3,'2025-01-07'));
const prove=day=>N.agileMove(a,'US01','Terminé',{day,proof:'test',po:'test'});
prove('2025-01-03');
N.agileMove(a,'US01','En cours',{day:'2025-01-04'});
prove('2025-01-06');
assert.equal(N.agileProgress(a,2).velocity,null);
a.agile.notes=[{sprint:2,kind:'Revue',day:'2025-01-07'}];
assert.equal(N.agileProgress(a,2).velocity,5);
assert.deepEqual(N.agileProgress(a,2).remaining,[47,47,42,47,47,42,42]);
assert.equal(N.agileRows({agile:{debut:{2:'2025-01-01'},journal:[]}}).filter(r=>r.Sprint===2).length,24);
console.log('Calculs et compatibilité OK');
(async()=>{
const b=await chromium.launch({executablePath:process.env.NEXALOG_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
const p=await b.newPage({offline:true,viewport:{width:1440,height:920}});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
await p.goto(pathToFileURL(path.resolve('index.html')).href+'#agile');
const cards=p.locator('[data-card]');
await cards.first().waitFor({timeout:15000});
const settle=()=>p.waitForFunction(()=>!Nexa.app.saving&&!document.querySelector('dialog[open]'));
for(const [i,n] of [[0,4],[1,10],[3,10],[2,13]]){
 await p.selectOption('#ag-form select',String(i));assert.equal(await cards.count(),n);
}
await p.locator('#suivi-de-sprint').screenshot({path:'.verification/kanban.png'});
await p.fill('#ag-form [name=start]','2025-01-01');await p.click('#ag-form button');await settle();
await p.selectOption('[data-card=US01] select','Terminé');
await p.fill('#ag-validation input[name=day]','2025-01-03');
await p.fill('#ag-validation input[name=po]','TEST');
await p.fill('#ag-validation input[name=proof]','TEST');
await p.click('#ag-validation button');await settle();
await p.click('#ag-note');await p.selectOption('#ag-note-form select','Revue');
await p.fill('#ag-note-form [name=day]','2025-01-07');
for(let i=0;i<3;i++)await p.fill('#ag-questions [name=n'+i+']','Exercice de test '+i);
await p.click('#ag-note-form button');await settle();
await p.reload();await p.waitForSelector('#burndown');
assert.equal(await p.evaluate(()=>Nexa.agileProgress(Nexa.app.state,2).velocity),5);
const book=await p.evaluate(()=>{let sheets; Nexa.download=(_,value)=>{sheets=XLSX.read(value,{type:'array'}).SheetNames};document.getElementById('ag-export').click();return sheets});
assert.equal(book.length,5);
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
await p.click('#ag-backlog');await p.waitForSelector('#ag-table table');
assert.deepEqual(errors,[]);console.log('Kanban, revue, persistance, Excel et mobile OK');
}finally{await b.close()}
})();
