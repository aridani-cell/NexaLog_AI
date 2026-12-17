const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { N, root } = require('../../scripts/source.cjs');
const cfg={commandes:120,produits:20};
const state=()=>N.generate(cfg);
const orderConfig=(s)=>{
  N.stockOperation(s,{w:'WH-CAS',p:'SKU-001',type:'Réception',q:10});
  return {clientID:'CL-0001',lines:[{ProduitID:'SKU-001',Quantite:2}],confirm:true};
};
test('T01 · Brouillon multiligne modifiable, montant et promesse',()=>{
  const s=state(),cfg=orderConfig(s);const line2={ProduitID:'SKU-020',Quantite:1};
  const o=N.saveOrder(s,{...cfg,confirm:false,lines:[...cfg.lines,line2]});
  assert.equal(o.Statut,'Brouillon'); assert.equal(N.orderLines(s,o).length,2);
  const updated=N.saveOrder(s,{...cfg,existing:o});
  assert.equal(updated.CommandeID,o.CommandeID); assert.ok(N.stamp(updated.PromisLe)>N.stamp(o.CreeLe));assert.ok(o.MontantMAD>0);
  assert.throws(()=>N.saveOrder(s,{...cfg,existing:o}),/brouillon/);
});
test('T02 et T03 · Refus intact, réservation groupée et disponibilité',()=>{
  const s=state(),cfg=orderConfig(s),p=cfg.lines[0].ProduitID;
  const before=s.tables.Fact_Commandes.length;
  assert.throws(()=>N.saveOrder(s,{...cfg,lines:[{ProduitID:p,Quantite:100000}]}),/refusée/);
  assert.equal(s.tables.Fact_Commandes.length,before);
  const reserves=new Map(s.tables.Fact_Stocks.map((r)=>[r.StockID,{...r}]));
  const o=N.saveOrder(s,{...cfg,lines:[{ProduitID:p,Quantite:1},{ProduitID:p,Quantite:1}]});
  const stock=N.stock(s,o.EntrepotID,p),original=reserves.get(stock.StockID);
  assert.equal(stock.Physique,original.Physique);assert.equal(stock.Reserve,original.Reserve+2);assert.equal(N.available(stock),N.available(original)-2);
  assert.equal(N.orderLines(s,o).length,1);N.validateState(s);
});
test('T04 à T06 · Annulation, préparation, expédition unique et retard',()=>{
  const s=state(),cfg=orderConfig(s),p=cfg.lines[0].ProduitID;
  const o=N.saveOrder(s,cfg),stock=N.stock(s,o.EntrepotID,p),oldPhys=stock.Physique,oldRes=stock.Reserve;
  N.transition(s,o,'annuler');assert.equal(stock.Reserve,oldRes-2);assert.equal(stock.Physique,oldPhys);
  const other=N.saveOrder(s,cfg),a=N.stock(s,other.EntrepotID,p),before={...a};
  assert.throws(()=>N.transition(s,other,'expédier',{carrier:'TR-1'}),/Transition/);
  N.transition(s,other,'préparer');assert.throws(()=>N.transition(s,other,'expédier',{}),/transporteur/);
  N.transition(s,other,'expédier',{carrier:'TR-1'});assert.equal(a.Physique,before.Physique-2);assert.equal(a.Reserve,before.Reserve-2);
  assert.throws(()=>N.transition(s,other,'expédier',{carrier:'TR-1'}),/Transition/);
  N.transition(s,other,'livrer',{heures:120});const l=s.tables.Fact_Livraisons.at(-1);
  assert.equal(l.ATemps,0);assert.equal(l.Statut,'Livrée');assert.ok(l.Suivi);assert.ok(N.stamp(l.LivreLe)>N.stamp(l.ExpedieLe));N.syncCalendar(s);N.validateState(s);
});
test('T07 à T09 · Réception, comptage, séparation des réservations et transfert',()=>{
  const s=state(),w='WH-CAS',p='SKU-001',r=N.stock(s,w,p),before=r.Physique;
  N.stockOperation(s,{w,p,type:'Réception',q:10});assert.equal(r.Physique,before+10);
  N.stockOperation(s,{w,p,type:'Réservation',q:3});assert.equal(r.Reserve,3);
  assert.throws(()=>N.stockOperation(s,{w,p,type:'Ajustement',q:2}),/réservations/);
  N.stockOperation(s,{w,p,type:'Libération',q:2});assert.equal(r.Reserve,1);
  const other=N.stock(s,'WH-TNG',p),sum=r.Physique+other.Physique;
  const id=N.stockOperation(s,{w,p,type:'Transfert',q:4,destination:'WH-TNG'});assert.equal(r.Physique+other.Physique,sum);
  assert.equal(s.tables.Fact_MouvementsStocks.filter((m)=>m.Reference===id).length,2);
  N.stockOperation(s,{w,p,type:'Ajustement',q:r.Physique+1});assert.equal(s.tables.Fact_Inventaires.at(-1).Ecart,1);N.validateState(s);
});
test('T10 · Contrôle retour, réintégration et plafond livré',()=>{
  const s=state(),cfg=orderConfig(s),p=cfg.lines[0].ProduitID,o=N.saveOrder(s,cfg);
  N.transition(s,o,'préparer');N.transition(s,o,'expédier',{carrier:'TR-1'});N.transition(s,o,'livrer',{heures:12});
  const a=N.stock(s,o.EntrepotID,p),before=a.Physique;
  const ret=N.recordReturn(s,{order:o,p,q:1,reason:'Rétractation'});assert.equal(a.Physique,before);
  N.inspectReturn(s,ret,true);assert.equal(a.Physique,before+1);
  assert.throws(()=>N.inspectReturn(s,ret,true),/contrôlé/);
  assert.throws(()=>N.recordReturn(s,{order:o,p,q:2,reason:'Rétractation'}),/quantité/);
  const damaged=N.recordReturn(s,{order:o,p,q:1,reason:'Endommagé'});N.inspectReturn(s,damaged,false);assert.equal(a.Physique,before+1);N.validateState(s);
});
test('T11 · Anomalies, séries courtes, écart-type nul et étiquettes',()=>{
  const points=Array.from({length:30},(_,i)=>({EntrepotID:'WH-CAS',Ecart:i===0?20:i%3-1,Etiquette:Number(i===0)}));
  const a=N.anomalies(points);assert.equal(a.tp,1);assert.equal(a.fp,0);assert.equal(a.f1,1);
  assert.equal(N.anomalies(points.slice(0,3)).points[0].z,null);
  assert.equal(N.anomalies(Array(6).fill({Ecart:0,EntrepotID:'WH-CAS'})).points[0].z,null);
});
test('T12 · Prévision séquentielle, MAE/WAPE, alpha et demande nulle',()=>{
  const f=N.forecast([10,20,30,40,50,60,70,80],1);assert.equal(f.eval.split,6);assert.equal(f.eval.test,2);
  assert.equal(f.eval.mae,10);assert.equal(f.eval.wape,20/150);assert.equal(f.forecasts[0],80);
  assert.equal(N.forecast([0,0,0,0]).eval.wape,null);assert.throws(()=>N.forecast([1,2],-1),/Alpha/);
});
test('T13 · Normalisation, admissibilité et référence d’affectation',()=>{
  const s=state(),config=orderConfig(s);
  const r=N.routes(s,config.lines,'Casablanca',72);assert.ok(r.best);assert.ok(r.base);
  assert.ok(r.best.score>=0&&r.best.score<=1);
  assert.equal(N.routes(s,config.lines,'Casablanca',1).best,undefined);
  assert.throws(()=>N.routes(s,config.lines,'Casablanca',72,[35,30,20,10]),/100 %/);
});
test('T15 et T16 · Déterminisme, chronologie, mouvements et clés',()=>{
  const a=state(),b=state();assert.deepEqual(a,b);assert.notDeepEqual(a,N.generate({...cfg,graine:7}));
  const t=a.tables;N.validateState(a);
  for(const l of t.Fact_Livraisons){const o=N.lookup(a,'Fact_Commandes','CommandeID',l.CommandeID);assert.ok(o.CreeLe<o.PreparationLe&&o.PreparationLe<l.ExpedieLe&&l.ExpedieLe<=l.LivreLe);assert.equal(l.ATemps,Number(l.LivreLe<=l.PromisLe));}
  const balances=new Map();
  for(const m of t.Fact_MouvementsStocks){
    const key=N.stockKey(m.EntrepotID,m.ProduitID),[physical,reserved]=balances.get(key)||[0,0];
    const next=[physical+m.Variation,reserved+m.VariationReserve];
    assert.ok(next[0]>=next[1]&&next[1]>=0,`Quantités incohérentes après ${m.MouvementID}`);
    balances.set(key,next);
  }
  const invalid=structuredClone(a);invalid.tables.Fact_Livraisons[0].ClientID='ABSENT';assert.throws(()=>N.validateState(invalid),/rejetée/);
});
test('T24 · Structure du projet BI, couverture du modèle et de la mesure',()=>{
  const dir=path.join(root,'powerbi');
  const from=(name)=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
  const project=from('NexaLog_AI_PowerBI.pbip');
  const reportPath=project.artifacts[0].report.path;
  const report=from(`${reportPath}/definition.pbir`);
  const model=from(`${reportPath}/${report.datasetReference.byPath.path}/model.bim`).model;
  const order=from(`${reportPath}/definition/pages/pages.json`).pageOrder;
  const readPage=(id)=>from(`${reportPath}/definition/pages/${id}/page.json`);
  assert.equal(order.filter((name)=>readPage(name).visibility!=='HiddenInViewMode').length,3);
  assert.deepEqual(model.tables.slice(0,Object.keys(N.schema).length).map((t)=>t.name),Object.keys(N.schema));
  assert.equal(model.relationships.filter((r)=>r.isActive===false).map((r)=>r.fromColumn).join(','),'DateLivraisonID');
  assert.ok(model.relationships.every((r)=>r.crossFilteringBehavior==='oneDirection'&&r.toTable.startsWith('Dim_')));
  const measures=new Set(model.tables.find((t)=>t.name==='Mesures').measures.map((m)=>m.name));
  assert.ok(N.kpis.every(([, , , , measure])=>measures.has(measure)));
  for(const name of order){
    const base=path.join(reportPath,'definition','pages',name,'visuals');
    for(const id of fs.readdirSync(path.join(dir,base))) {
      const visual=from(path.join(base,id,'visual.json')).visual;
      const fields=Object.values(visual.query?.queryState||{}).flatMap((e)=>e.projections.map((p)=>p.field));
      for(const entry of fields){
        if(entry.Measure)assert.ok(measures.has(entry.Measure.Property));
        if(entry.Column){const table=model.tables.find((t)=>t.name===entry.Column.Expression.SourceRef.Entity);assert.ok(table.columns.some((c)=>c.name===entry.Column.Property));}
      }
    }
  }
});
test('T17 · KPI indépendants sur un échantillon calculable à la main',()=>{
  const s={tables:{Fact_Commandes:[{DateID:1,PrepHeures:2},{DateID:1,PrepHeures:3}],Fact_LignesCommandes:[{DateID:1,EntrepotID:'A',Rupture:0},{DateID:1,EntrepotID:'A',Rupture:1},{DateID:1,EntrepotID:'A',Rupture:0}],Fact_Livraisons:[{DateID:1,Statut:'Livrée',ATemps:1,Complet:0,CoutMAD:30,DelaiHeures:10},{DateID:1,Statut:'Livrée',ATemps:1,Complet:1,CoutMAD:50,DelaiHeures:20},{DateID:1,Statut:'Livrée',ATemps:0,Complet:1,CoutMAD:40,DelaiHeures:30},{DateID:1,Statut:'En transit',ATemps:null,Complet:1,CoutMAD:999}],Fact_Inventaires:[{DateID:1,Ecart:0},{DateID:1,Ecart:2}]}};
  const m=N.measure(s);assert.equal(m.otd,2/3);assert.equal(m.otif,1/3);assert.equal(m.rupture,1/3);assert.equal(m.exact,.5);assert.equal(m.cost,40);assert.equal(m.productivity,.4);assert.equal(m.delay,20);assert.equal(N.measure(s,{from:2}).otd,null);
});
test('T18 et T19 · Classeur, trois défauts et rapprochement ligne à ligne',()=>{
  const s=N.generate(),qa=N.quality(s,true);assert.equal(qa.journal.length,30);assert.equal(qa.qBefore.duplicates,10);assert.equal(qa.qBefore.missing,10);assert.equal(qa.qAfter.invalid+qa.qAfter.fk+qa.qAfter.missing+qa.qAfter.duplicates,0);
  const read=(file)=>XLSX.read(fs.readFileSync(path.join(root,file)),{type:'buffer'});
  const workbook=read('data/NexaLog_AI_Donnees.xlsx'),reference=read('data/reference_propre/NexaLog_AI_Reference_Propre.xlsx');assert.equal(workbook.SheetNames.length,18);
  const rows=(book,name)=>XLSX.utils.sheet_to_json(book.Sheets[name],{defval:''});
  const clean=rows(reference,'Fact_Commandes'), damaged=rows(workbook,'Fact_Commandes'), lines=rows(workbook,'Fact_LignesCommandes');
  assert.equal(clean.length,5000);assert.equal(damaged.length,5010);assert.deepEqual(N.repairCommands(damaged,lines),clean);
  for(const table of Object.keys(N.schema))assert.equal(rows(reference,table).length,s.tables[table].length);
  assert.equal(rows(workbook,'Fact_Livraisons').reduce((a,l)=>a+l.CoutMAD,0),s.tables.Fact_Livraisons.reduce((a,l)=>a+l.CoutMAD,0));
});
test('T20 · Stock de sécurité, premier épisode et plafond',()=>{
  const s=N.generate(), zero=N.safety(s,0), plus=N.safety(s,2);assert.equal(zero.rate,zero.base);assert.ok(plus.rate<plus.base);assert.equal(plus.cost,s.tables.Fact_Stocks.length*2*1.2);
});
