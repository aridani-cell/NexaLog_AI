const fs = require('node:fs');
const path = require('node:path');
const { N, root } = require('./source.cjs');
const state = N.generate();
N.validateState(state);
const clean = state.tables;
const save = (name, data) => {
  const file = path.join(root,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,data);
};
function writeWorkbook(name,book) { save(name, XLSX.write(book,{bookType:'xlsx',type:'buffer',compression:true})); }
const agileOnly=process.argv.includes('--agile');
if(!agileOnly) {
writeWorkbook('data/NexaLog_AI_Donnees.xlsx',N.workbook(state,true));
writeWorkbook('data/reference_propre/NexaLog_AI_Reference_Propre.xlsx',N.workbook(state,false));
}
const csv=(name, rows, cols)=>save(name,'\uFEFF'+N.csv(rows,cols));
if(!agileOnly) {
csv('data/csv/Fact_Commandes.csv',N.dirty(clean).tables.Fact_Commandes,N.fields('Fact_Commandes').map((f)=>f.field));
csv('data/csv/Fact_Livraisons.csv',clean.Fact_Livraisons,N.fields('Fact_Livraisons').map((f)=>f.field));
csv('data/Dictionnaire.csv',N.dictionary(clean),Object.keys(N.dictionary(clean)[0]));
}
csv('agile/Product_Backlog.csv',N.backlog,Object.keys(N.backlog[0]));
const book=XLSX.utils.book_new();
function backlogSheet(name,rows){
  const sheet=XLSX.utils.json_to_sheet(rows);
  sheet['!cols']=Object.keys(rows[0]).map((key)=>({wch:Math.min(62,Math.max(key.length+3,...rows.map((r)=>String(r[key]).length+2)))}));
  sheet['!autofilter']={ref:sheet['!ref']};
  XLSX.utils.book_append_sheet(book,sheet,name);
}
backlogSheet('Product Backlog',N.backlog);
backlogSheet('Traçabilité',N.backlog.map(({ID,Processus,Regle,Ecran,Test})=>({ID,Processus,Regle,Ecran,Test})));
backlogSheet('Plan des sprints',N.sprints.map(([Sprint,Nom,Objectif,PO,ScrumMaster,Developpement])=>({Sprint,Nom,Objectif,PO,ScrumMaster,Developpement,Points:N.agileProgress(state,Number(Sprint)).total,Etat:'Rotation proposée'})));
backlogSheet('Kanban',N.agileRows(state).sort((a,b)=>a.Sprint-b.Sprint).map(({ID,Sprint,Story,Points,Responsable,Statut})=>({ID,Sprint,Story,Points,Responsable,Statut})));
backlogSheet('Burndown cible',[1,2,3].flatMap(Sprint=>Array.from({length:7},(_,i)=>({Sprint,Jour:i+1,Cible:Math.round(N.agileProgress(state,Sprint).total*(6-i)/6)}))));
writeWorkbook('agile/Product_Backlog.xlsx',book);
if(agileOnly) process.exit(0);
const qa=N.quality(state,true),a=N.anomalies(clean.Fact_Inventaires),f=N.forecast(N.series(state,'','').values);
const summary={ volume:Object.fromEntries(Object.entries(clean).map(([k,v])=>[k,v.length])),classiques:N.measure(state),parSite:clean.Dim_Entrepot.map((r)=>({Site:r.EntrepotID,...N.measure(state,{warehouse:r.EntrepotID})})),qualite:{...qa,journal:undefined},recommandations:N.recommendations(state),anomalies:{precision:a.precision,rappel:a.rappel,f1:a.f1,fpr:a.fpr,matrice:[a.tp,a.fp,a.fn,a.tn],taux:N.ratio(a.points.filter((x)=>x.alerte).length,a.points.filter((x)=>x.z!==null).length)},prevision:{...f.eval,mensuelle:clean.Fact_Prevision.reduce((a,row)=>{a[row.DateID]=(a[row.DateID]||0)+row.DemandePrevue;return a;},{})} };
save('tests/resultats_reference.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
