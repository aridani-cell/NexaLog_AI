const fs = require('node:fs');
const path = require('node:path');
const { N, root } = require('./source.cjs');
const dir=path.join(root,'powerbi');
const modelName='NexaLog_AI.SemanticModel', reportName='NexaLog_AI.Report';
const types={s:'string',i:'int64',n:'double',d:'dateTime',t:'dateTime'};
const mTypes={s:'type text',i:'Int64.Type',n:'type number'};
const displayFormats={d:'yyyy-MM-dd',t:'yyyy-MM-dd HH:mm:ss'};
const maxHistory=N.dateKey(N.bounds.fin), minHistory=N.dateKey(N.bounds.debut), firstProjection=N.dateKey('2026-12-01');
const targetSource=path.join(root,'data','NexaLog_AI_Donnees.xlsx');
const mParameter=`"${targetSource.replaceAll('"','""')}" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]`;
const schemaRoot='https://developer.microsoft.com/json-schemas/fabric/item/report/definition';
const save=(name,content)=>{const target=path.join(dir,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,content);};
const json=(name,obj)=>save(name,JSON.stringify(obj,null,2)+'\n');
const raw='Excel.Workbook(File.Contents(pClasseur), null, true)';
const quote=(strings)=>strings.map((x)=>`"${x}"`).join(', ');
const primary=(name)=>N.fields(name)[0].field;
const cDate='each if _ = null or _ = "" then null else Date.From(_, "fr-MA")';
const cTime='each if _ = null or _ = "" then null else DateTimeZone.RemoveZone(DateTimeZone.From(Text.Trim(Text.From(_)), "fr-MA"))';
const mPairs=(pairs)=>`{${pairs.join(', ')}}`;
function mFor(name){
  const fields=N.fields(name), text=fields.filter((f)=>f.code==='s'), numbers=fields.filter((f)=>['i','n'].includes(f.code));
  const dates=fields.filter((f)=>['d','t'].includes(f.code));
  const foreign=fields.filter((f)=>f.target&&f.target.startsWith('Dim')&&name.startsWith('Fact'));
  const steps=[
    `    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="${name}", Kind="Sheet"]}[Data], [PromoteAllScalars=true])`,
    `    Colonnes = Table.SelectColumns(EnTetes, {${quote(fields.map((f)=>f.field))}})`,
    '    SansDoublonsExacts = Table.Distinct(Colonnes)',
  ];
  let previous='SansDoublonsExacts';
  if(text.length){
    steps.push(`    Textes = Table.TransformColumns(${previous}, ${mPairs(text.map((f)=>`{"${f.field}", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else ${f.field.endsWith('ID')?'Text.Upper(t, "fr-MA")':'t'}, type nullable text}`))})`);
    previous='Textes';
  }
  if(numbers.length){steps.push(`    Nombres = Table.TransformColumnTypes(${previous}, ${mPairs(numbers.map((f)=>`{"${f.field}", ${mTypes[f.code]}}`))}, "fr-MA")`);previous='Nombres';}
  if(dates.length){steps.push(`    Dates = Table.TransformColumns(${previous}, ${mPairs(dates.map((f)=>`{"${f.field}", ${f.code==='d'?cDate:cTime}, type nullable ${f.code==='d'?'date':'datetime'}}`))})`);previous='Dates';}
  if(name==='Fact_Commandes'){
    steps.push('    ClientsDesLignes = Table.Group(Fact_LignesCommandes, {"CommandeID"}, {{"Clients", each List.Distinct(List.RemoveNulls([ClientID])), type list}})',
      '    ClientsUniques = Table.AddColumn(ClientsDesLignes, "ClientConnu", each if List.Count([Clients]) = 1 then [Clients]{0} else error "Client introuvable ou contradictoire dans les lignes", type text)',
      `    Fusion = Table.NestedJoin(${previous}, {"CommandeID"}, ClientsUniques, {"CommandeID"}, "Jointure", JoinKind.LeftOuter)`,
      '    ClientEtendu = Table.ExpandTableColumn(Fusion, "Jointure", {"ClientConnu"}, {"ClientConnu"})',
      '    ClientCorrige = Table.AddColumn(ClientEtendu, "ClientComplet", each if [ClientID] = null then [ClientConnu] else if [ClientConnu] <> null and [ClientID] <> [ClientConnu] then error "Client contradictoire" else [ClientID], type text)',
      '    ClientRetabli = Table.RenameColumns(Table.RemoveColumns(ClientCorrige, {"ClientConnu", "ClientID"}), {{"ClientComplet", "ClientID"}})');
    previous='ClientRetabli';
  }
  const required=fields.filter((f)=>!f.optional).map((f)=>f.field);
  steps.push(`    RequisVides = Table.SelectRows(${previous}, each List.Contains(Record.ToList(Record.SelectFields(_, {${quote(required)}})), null))`,
    `    CleUnique = if Table.RowCount(RequisVides) > 0 then error "${name}: champs requis manquants" else if Table.RowCount(${previous}) <> List.Count(List.Distinct(Table.Column(${previous}, "${primary(name)}"))) then error "${name}: doublons contradictoires" else ${previous}`);
  previous='CleUnique';
  if(foreign.length){
    for(const f of foreign){
      const key=f.field,target=f.target,check=`FK_${key}`;
      steps.push(`    ${check} = Table.NestedJoin(Table.SelectRows(${previous}, each [${key}] <> null), {"${key}"}, ${target}, {"${primary(target)}"}, "Absent", JoinKind.LeftAnti)`,
        `    Controle_${key} = if Table.RowCount(${check}) > 0 then error "${name}: référence ${key} absente" else ${previous}`);
      previous=`Controle_${key}`;
    }
  }
  if(name==='Fact_Livraisons'){
    steps.push(`    Ponctualite = Table.AddColumn(${previous}, "ATempsCalcule", each if [LivreLe] = null then null else if [LivreLe] <= [PromisLe] then 1 else 0, Int64.Type)`,
      '    ControlePonctualite = if Table.RowCount(Table.SelectRows(Ponctualite, each [ATemps] <> [ATempsCalcule])) > 0 then error "Écart de ponctualité entre le site et Power Query" else Table.RenameColumns(Table.RemoveColumns(Ponctualite, {"ATemps"}), {{"ATempsCalcule", "ATemps"}})');
    previous='ControlePonctualite';
  }
  if(name==='Fact_Stocks') { steps.push(`    Disponible = Table.AddColumn(${previous}, "Disponible", each [Physique] - [Reserve], Int64.Type)`);previous='Disponible'; }
  if(name==='Fact_LignesCommandes') {
    steps.push(`    MoisEpisode = Table.AddColumn(${previous}, "MoisEpisode", each Number.IntegerDivide([DateID],100), Int64.Type)`);previous='MoisEpisode';
  }
  return ['let',steps.join(',\n'),'in',`    ${previous}`].join('\n');
}
const qaM=[
  'let',
  '    Source = Table.PromoteHeaders(SourceExcel{[Item="Fact_Commandes", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),',
  '    Corrige = Fact_Commandes,',
  '    Avant = Table.RowCount(Source), Apres = Table.RowCount(Corrige),',
  '    VidesAvant = Table.RowCount(Table.SelectRows(Source, each [ClientID] = null or [ClientID] = "")),',
  '    VidesApres = Table.RowCount(Table.SelectRows(Corrige, each [ClientID] = null or [ClientID] = "")),',
  '    FormatAvant = Table.RowCount(Table.SelectRows(Source, each [EntrepotID] <> null and [EntrepotID] <> Text.Upper(Text.Trim([EntrepotID]), "fr-MA"))),',
  '    FormatApres = Table.RowCount(Table.SelectRows(Corrige, each [EntrepotID] <> null and [EntrepotID] <> Text.Upper(Text.Trim([EntrepotID]), "fr-MA"))),',
  '    Sortie = #table(type table [Controle = text, Avant = Int64.Type, Apres = Int64.Type], {{"Commandes", Avant, Apres},{"Doublons exacts", Avant-Table.RowCount(Table.Distinct(Source)), 0},{"Clients manquants", VidesAvant, VidesApres},{"Formats sites invalides", FormatAvant, FormatApres}})',
  'in', '    Sortie',
].join('\n');
const pct='0.0 %', decimal='0.00', integer='#,0';
const ms=[];
const measure=(name,expression,formatString,displayFolder='KPI classiques')=>ms.push({name,expression:expression.split('\n'),formatString,displayFolder});
measure('Commandes','COUNTROWS(Fact_Commandes)',integer);
measure('Livraisons',`CALCULATE(COUNTROWS(Fact_Livraisons), Fact_Livraisons[Statut] = "Livrée")`,integer);
measure('À temps',`CALCULATE([Livraisons], Fact_Livraisons[ATemps] = 1)`,integer);
measure('OTD','DIVIDE(COALESCE([À temps], 0), [Livraisons])',pct);
measure('OTIF',`DIVIDE(COALESCE(CALCULATE([Livraisons], Fact_Livraisons[ATemps] = 1, Fact_Livraisons[Complet] = 1), 0), [Livraisons])`,pct);
measure('Lignes de demande',`CALCULATE(COUNTROWS(Fact_LignesCommandes), NOT ISBLANK(Fact_LignesCommandes[EntrepotID]))`,integer);
measure('Lignes en rupture',`CALCULATE(SUM(Fact_LignesCommandes[Rupture]), NOT ISBLANK(Fact_LignesCommandes[EntrepotID]))`,integer);
measure('Taux de rupture','DIVIDE([Lignes en rupture], [Lignes de demande])',pct);
measure('Exactitude des stocks',`DIVIDE(COALESCE(CALCULATE(COUNTROWS(Fact_Inventaires), Fact_Inventaires[Ecart] = 0), 0), COUNTROWS(Fact_Inventaires))`,pct);
measure('Coût moyen par livraison',`DIVIDE(CALCULATE(SUM(Fact_Livraisons[CoutMAD]), Fact_Livraisons[Statut] = "Livrée"), [Livraisons])`,'0.00 "MAD"');
measure('Délai moyen de livraison',`CALCULATE(AVERAGE(Fact_Livraisons[DelaiHeures]), Fact_Livraisons[Statut] = "Livrée")`,'0.0 "h"');
measure('Productivité de préparation',`VAR Prep = FILTER(Fact_Commandes, Fact_Commandes[PrepHeures] > 0)
RETURN DIVIDE(COUNTROWS(Prep), SUMX(Prep, Fact_Commandes[PrepHeures]))`,'0.00 "cmd/h"');
measure('OTD par date de livraison','CALCULATE([OTD], USERELATIONSHIP(Fact_Livraisons[DateLivraisonID], Dim_Date[DateID]))',pct,'Analyses');
measure('Cible OTD','0.97',pct,'Objectifs');
measure('Cible rupture','0.03',pct,'Objectifs');
measure('Cible exactitude','0.99',pct,'Objectifs');
measure('Cible coût','35','0 "MAD"','Objectifs');
measure('Cible délai','24','0 "h"','Objectifs');
measure('Écart OTD','IF(NOT ISBLANK([OTD]), [OTD] - [Cible OTD])',pct,'Objectifs');
measure('Alertes de service',`VAR A = IF(NOT ISBLANK([OTD]) && [OTD] < [Cible OTD], 1, 0)
VAR B = IF(NOT ISBLANK([Taux de rupture]) && [Taux de rupture] > [Cible rupture], 1, 0)
VAR C = IF(NOT ISBLANK([Exactitude des stocks]) && [Exactitude des stocks] < [Cible exactitude], 1, 0)
VAR D = IF(NOT ISBLANK([Coût moyen par livraison]) && [Coût moyen par livraison] > [Cible coût], 1, 0)
VAR E = IF(NOT ISBLANK([Délai moyen de livraison]) && [Délai moyen de livraison] > [Cible délai], 1, 0)
RETURN A + B + C + D + E`,integer,'Objectifs');
measure('Score des entrepôts',`VAR Ponctuel = [OTD]
VAR Stock = [Taux de rupture]
VAR Comptage = [Exactitude des stocks]
VAR Cout = [Coût moyen par livraison]
RETURN IF(ISBLANK(Ponctuel) || ISBLANK(Stock) || ISBLANK(Comptage) || ISBLANK(Cout), BLANK(), 100 * (0.35 * Ponctuel + 0.25 * (1 - Stock) + 0.25 * Comptage + 0.15 * MAX(0, MIN(1, DIVIDE(60 - Cout, 25)))))`,'0.0 "/100"','KPI intelligents');
measure('Demande prévisionnelle','SUM(Fact_Prevision[DemandePrevue])',integer,'KPI intelligents');
measure('Prévision borne basse','SUM(Fact_Prevision[BorneBasse])',integer,'KPI intelligents');
measure('Prévision borne haute','SUM(Fact_Prevision[BorneHaute])',integer,'KPI intelligents');
measure('Seuil Z choisi','SELECTEDVALUE(Param_SeuilZ[Valeur], 3)',decimal,'Paramètres');
measure('Unités de sécurité choisies','SELECTEDVALUE(Param_Securite[Valeur], 2)',integer,'Paramètres');
measure('Taux d’anomalies',`VAR Seuil = [Seuil Z choisi]
VAR Valeurs = ADDCOLUMNS(Fact_Inventaires,
  "@Z", VAR Site = Fact_Inventaires[EntrepotID]
        VAR Ref = FILTER(ALL(Fact_Inventaires), Fact_Inventaires[EntrepotID] = Site)
        VAR Nb = COUNTROWS(Ref)
        VAR Moy = AVERAGEX(Ref, Fact_Inventaires[Ecart])
        VAR Sigma = IF(Nb >= 5, STDEVX.S(Ref, Fact_Inventaires[Ecart]))
        RETURN IF(Sigma > 0, DIVIDE(Fact_Inventaires[Ecart] - Moy, Sigma)))
VAR Eligibles = FILTER(Valeurs, NOT ISBLANK([@Z]))
RETURN DIVIDE(COALESCE(COUNTROWS(FILTER(Eligibles, ABS([@Z]) > Seuil)), 0), COUNTROWS(Eligibles))`,pct,'KPI intelligents');
measure('Ruptures évitables',`VAR Plus = [Unités de sécurité choisies]
VAR Ruptures = FILTER(Fact_LignesCommandes, Fact_LignesCommandes[Rupture] = 1 && NOT ISBLANK(Fact_LignesCommandes[EntrepotID]))
VAR Episodes = SUMMARIZE(Ruptures, Fact_LignesCommandes[EntrepotID], Fact_LignesCommandes[ProduitID], Fact_LignesCommandes[MoisEpisode])
RETURN COALESCE(SUMX(Episodes,
  VAR Site = Fact_LignesCommandes[EntrepotID]
  VAR SKU = Fact_LignesCommandes[ProduitID]
  VAR Mois = Fact_LignesCommandes[MoisEpisode]
  VAR Premier = TOPN(1, FILTER(Ruptures, Fact_LignesCommandes[EntrepotID] = Site && Fact_LignesCommandes[ProduitID] = SKU && Fact_LignesCommandes[MoisEpisode] = Mois), Fact_LignesCommandes[DateID], ASC, Fact_LignesCommandes[LineID], ASC)
  VAR Manque = MAXX(Premier, Fact_LignesCommandes[Quantite] - Fact_LignesCommandes[Servie])
  RETURN IF(Manque <= Plus, 1, 0)), 0)`,integer,'KPI intelligents');
measure('Rupture simulée','DIVIDE([Lignes en rupture] - [Ruptures évitables], [Lignes de demande])',pct,'KPI intelligents');
measure('Impact stock de sécurité','DIVIDE([Ruptures évitables], [Lignes de demande])',pct,'KPI intelligents');
measure('Surcoût de sécurité mensuel','CALCULATE(COUNTROWS(Fact_Stocks), REMOVEFILTERS(Dim_Date)) * [Unités de sécurité choisies] * 1.2','0.00 "MAD"','KPI intelligents');
measure('Couverture simulée',`VAR Jours = CALCULATE(COUNTROWS(Dim_Date), Dim_Date[DateID] >= ${minHistory}, Dim_Date[DateID] <= ${maxHistory})
VAR DemandeJ = DIVIDE(SUM(Fact_LignesCommandes[Quantite]), Jours)
VAR Q = CALCULATE(SUM(Fact_Stocks[Disponible]) + COUNTROWS(Fact_Stocks) * [Unités de sécurité choisies], REMOVEFILTERS(Dim_Date))
RETURN DIVIDE(Q, DemandeJ)`,'0.0 "j"','KPI intelligents');
const tables=Object.keys(N.schema).map((name)=>{
  const expression=mFor(name);
  save(`Power_Query_M/${name}.m`,expression+'\n');
  const columns=N.fields(name).map((f)=>({ name:f.field,sourceColumn:f.field,dataType:types[f.code],isHidden:f.field.endsWith('ID')&&f.field!=='EntrepotID'&&!f.primary, ...(displayFormats[f.code]?{formatString:displayFormats[f.code]}:{}),summarizeBy:'none', ...(f.primary&&(name.startsWith('Dim')&&name!=='Dim_Date')?{isUnique:true,isKey:true}:{}) }));
  if(name==='Dim_Date'){
    columns.find((f)=>f.name==='Date').isKey=true;columns.find((f)=>f.name==='Date').isUnique=true;
  }
  if(name==='Fact_Stocks')columns.push({name:'Disponible',sourceColumn:'Disponible',dataType:'int64',summarizeBy:'sum'});
  if(name==='Fact_LignesCommandes')columns.push({name:'MoisEpisode',sourceColumn:'MoisEpisode',dataType:'int64',isHidden:true,summarizeBy:'none'});
  return {name,columns,partitions:[{name,mode:'import',source:{type:'m',expression:expression.split('\n')}}], ...(name==='Dim_Date'?{dataCategory:'Time',hierarchies:[{name:'Calendrier',levels:[{name:'Année',ordinal:0,column:'Annee'},{name:'Mois',ordinal:1,column:'Mois'},{name:'Jour',ordinal:2,column:'Date'}]}]}:{})};
});
function extraTable(name,cols,expression,hidden=false){
  return {name, ...(hidden?{isHidden:true}:{}), columns:cols.map(([n,t])=>({name:n,sourceColumn:n,dataType:t,summarizeBy:'none'})),partitions:[{name,mode:'import',source:{type:'m',expression:expression.split('\n')}}]};
}
const pZ='Table.FromColumns({List.Transform({10..60}, each _ / 10)}, type table [Valeur = number])';
const pSec='Table.FromColumns({{0..20}}, type table [Valeur = Int64.Type])';
const mMs='#table(type table [TableMesures = text], {{"NexaLog AI"}})';
tables.push(extraTable('Param_SeuilZ',[['Valeur','double']],pZ),extraTable('Param_Securite',[['Valeur','int64']],pSec),extraTable('Controle_Qualite',[['Controle','string'],['Avant','int64'],['Apres','int64']],qaM), {...extraTable('Mesures',[['TableMesures','string']],mMs), measures:ms});
tables.at(-1).columns[0].isHidden=true;
const relationships=Object.keys(N.schema).flatMap((name)=>name.startsWith('Fact')?N.fields(name).filter((f)=>f.target?.startsWith('Dim')).map((f)=>({ name:`${name}_${f.field}`,fromTable:name,fromColumn:f.field,toTable:f.target,toColumn:primary(f.target),crossFilteringBehavior:'oneDirection',...(f.field==='DateLivraisonID'?{isActive:false}:{}) })):[]);
const mExtras={pClasseur:mParameter,SourceExcel:raw,Controle_Qualite:qaM,Param_SeuilZ:pZ,Param_Securite:pSec,Mesures:mMs};
for(const [name,expression] of Object.entries(mExtras))save(`Power_Query_M/${name}.m`,expression+'\n');
const model={name:'NexaLog_AI',compatibilityLevel:1600,model:{culture:'fr-FR',sourceQueryCulture:'fr-FR',defaultPowerBIDataSourceVersion:'powerBI_V3', discourageImplicitMeasures:false, dataAccessOptions:{legacyRedirects:true,returnErrorValuesAsNull:false}, tables,relationships,expressions:[{name:'pClasseur',kind:'m',expression:[mParameter],annotations:[{name:'PBI_ResultType',value:'Text'}]},{name:'SourceExcel',kind:'m',expression:[raw],annotations:[{name:'PBI_ResultType',value:'Table'}]}],annotations:[{name:'PBI_QueryOrder',value:JSON.stringify(['pClasseur','SourceExcel',...tables.map((t)=>t.name)])},{name:'__PBI_TimeIntelligenceEnabled',value:'0'}]}};
json(`${modelName}/model.bim`,model);
json(`${modelName}/definition.pbism`,{version:'1.0',settings:{}});
save('mesures_DAX.txt',ms.map((m)=>`${m.name} =\n${m.expression.join('\n')}\n`).join('\n'));
const surface={solid:{color:'#FFFFFF'}};
const theme={name:'NexaLog AI',dataColors:['#2563EB','#14B8A6','#845DD7','#F59E0B','#DC2626','#516784'],background:'#F5F7FB',foreground:'#0F172A',tableAccent:'#2563EB',good:'#087C72',neutral:'#A9680B',bad:'#B42330',textClasses:{title:{fontFace:'Segoe UI Semibold',fontSize:13,color:'#0F172A'},label:{fontFace:'Segoe UI',fontSize:10,color:'#54657C'},callout:{fontFace:'Segoe UI Semibold',fontSize:26,color:'#0F172A'}},visualStyles:{'*':{'*':{background:[{show:true,color:surface,transparency:0}],border:[{show:true,color:{solid:{color:'#DCE5F2'}},radius:9}]}}}};
json('theme.json',theme);
json(`${reportName}/StaticResources/RegisteredResources/NexaLog.json`,theme);
json('NexaLog_AI_PowerBI.pbip',{$schema:'https://developer.microsoft.com/json-schemas/fabric/pbip/pbipProperties/1.0.0/schema.json',version:'1.0',artifacts:[{report:{path:reportName}}],settings:{enableAutoRecovery:true}});
json(`${reportName}/definition.pbir`,{$schema:'https://developer.microsoft.com/json-schemas/fabric/item/report/definitionProperties/2.0.0/schema.json',version:'4.0',datasetReference:{byPath:{path:`../${modelName}`}}});
const reportDir=`${reportName}/definition`;
json(`${reportDir}/version.json`,{$schema:`${schemaRoot}/versionMetadata/1.0.0/schema.json`,version:'2.0.0'});
json(`${reportDir}/report.json`,{$schema:`${schemaRoot}/report/2.0.0/schema.json`,themeCollection:{baseTheme:{name:'CY24SU06',reportVersionAtImport:'5.60',type:'SharedResources'},customTheme:{name:'NexaLog.json',reportVersionAtImport:'5.60',type:'RegisteredResources'}},resourcePackages:[{name:'RegisteredResources',type:'RegisteredResources',items:[{name:'NexaLog.json',path:'NexaLog.json',type:'CustomTheme'}]}],settings:{useEnhancedTooltips:true,defaultDrillFilterOtherVisuals:true,allowChangeFilterTypes:true}});
const col=(entity,property)=>({ Column:{Expression:{SourceRef:{Entity:entity}},Property:property} });
const met=(property)=>({ Measure:{Expression:{SourceRef:{Entity:'Mesures'}},Property:property} });
const group=(entity,hierarchy,level)=>({HierarchyLevel:{Expression:{Hierarchy:{Expression:{SourceRef:{Entity:entity}},Hierarchy:hierarchy}},Level:level}});
const expr=(value)=>({expr:{Literal:{Value:typeof value==='string'?`'${value.replaceAll("'","''")}'`:typeof value==='number'?`${value}D`:String(value)}}});
const color=(hex)=>({solid:{color:expr(hex)}});
const projection=(field)=>{
  const f=field.Column||field.Measure||field.HierarchyLevel;
  const q=f.Property?`${f.Expression.SourceRef.Entity}.${f.Property}`:`${f.Expression.Hierarchy.Expression.SourceRef.Entity}.${f.Expression.Hierarchy.Hierarchy}.${f.Level}`;
  return {field,queryRef:q,nativeQueryRef:f.Property||f.Level,active:true};
};
const defs=[['Direction','Vue Direction'],['Operations','Analyse opérationnelle'],['Intelligence','Intelligence'],['DetailSite','Détail entrepôt']];
json(`${reportDir}/pages/pages.json`,{$schema:`${schemaRoot}/pagesMetadata/1.0.0/schema.json`,pageOrder:defs.map(([id])=>id),activePageName:'Direction'});
function page(id,label,hidden=false){
  const b=hidden?{visibility:'HiddenInViewMode',pageBinding:{name:'DetailSite',type:'Drillthrough',parameters:[{name:'Entrepot',fieldExpr:col('Dim_Entrepot','Entrepot')}]}}:{};
  json(`${reportDir}/pages/${id}/page.json`,{$schema:`${schemaRoot}/page/2.0.0/schema.json`,name:id,displayName:label,displayOption:'FitToPage',height:740,width:1280,objects:{background:[{properties:{color:color('#F5F7FB'),transparency:expr(0)}}]},...b});
}
function visual(page,id,kind,name,x,y,w,h,roles={},extra={}){
  const {container,objects,syncGroup,sortDefinition,filterConfig}=extra;
  const queryState=Object.fromEntries(Object.entries(roles).map(([k,fields])=>[k,{projections:fields.map(projection)}]));
  const visualContainerObjects={title:[{properties:{show:expr(Boolean(name)),text:expr(name),fontColor:color('#0F172A'),fontSize:expr(12)}}],...(container||{})};
  const v={visualType:kind, ...(Object.keys(roles).length?{query:{queryState,...(sortDefinition?{sortDefinition}:{})}}:{}),visualContainerObjects,drillFilterOtherVisuals:true,...(objects?{objects}:{}),...(syncGroup?{syncGroup}:{})};
  json(`${reportDir}/pages/${page}/visuals/${id}/visual.json`,{$schema:`${schemaRoot}/visualContainer/2.0.0/schema.json`,name:id,position:{x,y,z:1,width:w,height:h},visual:v,...(filterConfig?{filterConfig}:{})});
}
function textBox(p,id,lines,x,y,w,h){
  const paragraphs=lines.map(([value,fontSize,fontWeight,color])=>({textRuns:[{value,textStyle:{fontSize:`${fontSize}pt`,fontWeight,color}}]}));
  visual(p,id,'textbox','',x,y,w,h,{}, {objects:{general:[{properties:{paragraphs}}]}});
}
const card=(p,id,title,measure,x,y,w=229)=>visual(p,id,'card',title,x,y,w,100,{Values:[met(measure)]});
const site=col('Dim_Entrepot','Entrepot'), month=col('Dim_Date','Mois');
const slicer=(p,id,title,field,x,y,w,sync)=>visual(p,id,'slicer',title,x,y,w,63,{Values:[field]},{objects:{data:[{properties:{mode:expr('Dropdown')}}]},...(sync?{syncGroup:{groupName:sync,fieldChanges:true,filterChanges:true}}:{})});
const table=(p,id,title,x,y,w,h,fields)=>visual(p,id,'tableEx',title,x,y,w,h,{Values:fields});
function banner(p,title,subtitle){
  textBox(p,'entete',[[`NexaLog AI    /    ${title}`,24,'bold','#122342'],[subtitle,10,'normal','#54657C']],20,13,1240,78);
}
for(const [id,label] of defs)page(id,label,id==='DetailSite');
banner('Direction','Performance du réseau','NexaShop · Données fictives · Pilotage par date de commande');
slicer('Direction','site','Entrepôt',site,20,100,240,'Entrepots');
slicer('Direction','periode','Mois de commande',month,275,100,240,'MoisHistoriques');
[['OTD','OTD'],['OTIF','OTIF'],['Rupture','Taux de rupture'],['Exactitude','Exactitude des stocks'],['Coût par livraison','Coût moyen par livraison']].forEach(([title,m],i)=>card('Direction',`kpi${i}`,title,m,20+i*250,178,240));
visual('Direction','tendance','lineChart','OTD mensuel et objectif',20,298,750,278,{Category:[group('Dim_Date','Calendrier','Année'),group('Dim_Date','Calendrier','Mois')],Y:[met('OTD'),met('Cible OTD')],Tooltips:[met('Livraisons'),met('Écart OTD')]});
table('Direction','sites','Performance par entrepôt',790,298,470,278,[site,met('OTD'),met('Score des entrepôts'),met('Alertes de service')]);
card('Direction','delai','Délai moyen','Délai moyen de livraison',20,595,240);
card('Direction','prep','Préparation','Productivité de préparation',270,595,240);
card('Direction','score','Score du réseau','Score des entrepôts',520,595,240);
card('Direction','cibles','Cibles non atteintes','Alertes de service',790,595,225);
card('Direction','nb','Livraisons clôturées','Livraisons',1035,595,225);
banner('Operations','Analyse opérationnelle','Comparer les transporteurs, entrepôts et références.');
slicer('Operations','site','Entrepôt',site,20,100,240,'Entrepots');
slicer('Operations','periode','Mois de commande',month,275,100,240,'MoisHistoriques');
slicer('Operations','produit','Catégorie produit',col('Dim_Produit','Categorie'),530,100,240);
visual('Operations','retards','clusteredBarChart','Ponctualité par transporteur',20,177,605,250,{Category:[col('Dim_Transporteur','Transporteur')],Y:[met('OTD')],Tooltips:[met('Livraisons'),met('Délai moyen de livraison'),met('Coût moyen par livraison')]});
table('Operations','cout','Coûts et délais par transporteur',643,177,617,250,[col('Dim_Transporteur','Transporteur'),met('Livraisons'),met('Coût moyen par livraison'),met('Délai moyen de livraison')]);
visual('Operations','hierarchie','lineChart','Volumes par année, mois et jour',20,445,605,245,{Category:[group('Dim_Date','Calendrier','Année'),group('Dim_Date','Calendrier','Mois'),group('Dim_Date','Calendrier','Jour')],Y:[met('Commandes'),met('Livraisons')]});
table('Operations','references','Stocks et demande par entrepôt et produit',643,445,617,245,[site,col('Dim_Produit','Categorie'),col('Dim_Produit','Produit'),met('Lignes de demande'),met('Taux de rupture'),met('Exactitude des stocks')]);
banner('Intelligence','Indicateurs intelligents','Horizon à trois mois · Détection statistique · Simulation de sécurité');
slicer('Intelligence','site','Entrepôt',site,20,100,240,'Entrepots');
slicer('Intelligence','paramz','Seuil absolu Z',col('Param_SeuilZ','Valeur'),275,100,240);
slicer('Intelligence','paramstock','Unités de sécurité',col('Param_Securite','Valeur'),530,100,240);
card('Intelligence','anomalies','Taux d’anomalies','Taux d’anomalies',20,180,230);
card('Intelligence','taux','Rupture simulée','Rupture simulée',265,180,230);
card('Intelligence','impact','Impact sécurité','Impact stock de sécurité',510,180,230);
card('Intelligence','charge','Surcoût mensuel','Surcoût de sécurité mensuel',755,180,230);
card('Intelligence','couv','Couverture simulée','Couverture simulée',1000,180,260);
visual('Intelligence','projection','lineChart','Prévision et bornes indicatives',20,300,750,301,{Category:[month],Y:[met('Demande prévisionnelle'),met('Prévision borne basse'),met('Prévision borne haute')]});
table('Intelligence','facteurs','Composantes du score',790,300,470,301,[site,met('Score des entrepôts'),met('OTD'),met('Taux de rupture'),met('Exactitude des stocks'),met('Coût moyen par livraison')]);
textBox('Intelligence','leviers',[['Priorités opérationnelles',13,'bold','#0F172A'],['Tester une affectation pondérée, cibler les couples produit–site en rupture et comparer les transporteurs à mix constant.',10,'normal','#54657C']],20,619,1240,81);
banner('DetailSite','Détail entrepôt','Ouvrir depuis le menu Exploration détaillée d’une ligne d’entrepôt.');
table('DetailSite','details','Mesures par catégorie et référence',20,110,1240,450,[site,col('Dim_Produit','Categorie'),col('Dim_Produit','Produit'),met('Lignes de demande'),met('Lignes en rupture'),met('Taux de rupture'),met('Exactitude des stocks')]);
textBox('DetailSite','grain',[['Grain analytique',13,'bold','#0F172A'],['Le tableau ventile par référence les faits dont le lien produit est direct, sans répliquer les coûts au grain ligne.',10,'normal','#54657C']],20,578,1240,84);
console.log(`Power BI : ${tables.length} tables, ${relationships.length} relations, ${ms.length} mesures, ${defs.length} pages.`);
