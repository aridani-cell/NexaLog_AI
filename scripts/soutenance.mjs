import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { N, root } = require('./source.cjs');
const runtime = process.env.NEXALOG_RUNTIME;
if (!runtime) throw new Error('NEXALOG_RUNTIME doit indiquer le dossier des dépendances de présentation.');
process.env.RUNTIME_NODE_MODULES ??= runtime;
const tool = path.join(runtime,'@oai','artifact-tool','dist','artifact_tool.mjs');
const { Presentation, PresentationFile } = await import(pathToFileURL(tool).href);
const output = path.join(root,'presentation','Presentation_NexaLog_AI.pptx');
const verification = path.join(root,'.verification','slides');
await fs.mkdir(verification,{recursive:true});
await fs.mkdir(path.dirname(output),{recursive:true});
const p = Presentation.create({slideSize:{width:1280,height:720}});
const c = { ink:'#10203C', muted:'#4C607B', soft:'#F2F6FD', line:'#DCE6F4', white:'#FFFFFF', blue:'#2563EB', turquoise:'#14B8A6', dark:'#0F1E39', deep:'#172D4E', pale:'#A8BEDD', accent:'#78E6D9' };
const fontFamily='Segoe UI';
const data = JSON.parse(await fs.readFile(path.join(root,'tests','resultats_reference.json'),'utf8'));
const p2=(v)=>`${new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2,minimumFractionDigits:2}).format(v*100)} %`;
const amount=(v)=>`${N.dec(v)} MAD`;
const noop={style:'solid',fill:'none',width:0};
function text(s,name,value,left,top,width,height,pt,opt={}){
  const element=s.shapes.add({name,geometry:'textbox',position:{left,top,width,height},fill:'none',line:noop});
  element.text=value;
  element.text.style={typeface:fontFamily,fontSize:`${pt}pt`,color:opt.color||c.ink,bold:opt.bold||false,alignment:opt.align||'left',verticalAlignment:'top',wrap:opt.wrap===false?'none':'square',insets:0};
  return element;
}
function rect(s,name,left,top,width,height,fill,stroke='none'){
  return s.shapes.add({name,geometry:'rect',position:{left,top,width,height},fill,line:{style:'solid',fill:stroke,width:stroke==='none'?0:1}});
}
async function picture(s,file,alt,left,top,width,height){
  const b=await fs.readFile(file);
  s.images.add({blob:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),contentType:'image/png',alt,fit:'contain',position:{left,top,width,height}});
}
function make(title,category,subtitle,notes){
  const s=p.slides.add();s.background.fill=c.white;
  rect(s,'Accent couleur',65,43,29,3,c.turquoise);
  text(s,'Rubrique',category.toUpperCase(),104,34,1130,26,10,{color:c.muted,bold:true});
  text(s,'Title',title,65,77,1150,67,31,{bold:true});
  text(s,'Subtitle',subtitle.replace(/\.$/,''),67,148,1140,54,14,{color:c.muted});
  rect(s,'Bordure du pied de page',66,662,1150,1,c.line);
  text(s,'Pied de page','NEXALOG AI   /   NEXASHOP',66,675,900,19,9,{color:c.muted,bold:true});
  text(s,'Folio',String(p.slides.items.length).padStart(2,'0'),1149,670,65,24,11,{color:c.muted,align:'right'});
  s.speakerNotes.text=notes;
  return s;
}
function tile(s,x,y,w,h,title,value,body,accent=c.blue){
  rect(s,`Carte ${title}`,x,y,w,h,c.soft,c.line);rect(s,`Accent ${title}`,x,y,4,h,accent);
  text(s,`Libellé ${title}`,title,x+20,y+17,w-40,26,12,{bold:true,color:c.muted});
  text(s,`Valeur ${title}`,value,x+20,y+53,w-40,61,30,{bold:true});
  text(s,`Explication ${title}`,body,x+20,y+126,w-40,h-132,12,{color:c.muted});
}
function blocks(s,items,y=235){
  const gap=15,w=Math.floor((1150-gap*(items.length-1))/items.length);
  for(const [i,[title,body]] of items.entries()){
    const x=65+i*(w+gap);rect(s,`Carte ${title}`,x,y,w,212,i%2?c.soft:'#E8F6F5');
    text(s,`En-tête ${title}`,title,x+18,y+23,w-36,54,16,{bold:true});
    text(s,`Texte ${title}`,body,x+18,y+87,w-36,111,13,{color:c.muted});
  }
}
function rows(s,heads,data,x=65,y=223,widths=[350,320,440],rh=57){
  const total=widths.reduce((a,b)=>a+b,0);rect(s,'En-tête du tableau',x,y,total,40,c.dark);
  let offset=x;
  heads.forEach((h,i)=>{text(s,`Colonne ${h}`,h,offset+15,y+10,widths[i]-29,24,11,{color:c.white,bold:true});offset+=widths[i];});
  data.forEach((row,i)=>{const yy=y+40+i*rh;rect(s,`Ligne ${i+1}`,x,yy,total,rh,i%2?c.white:c.soft,c.line);let xx=x;row.forEach((v,j)=>{text(s,`Cellule ${i+1}.${j+1}`,v,xx+15,yy+11,widths[j]-30,rh-14,13,{color:j===0?c.ink:c.muted,bold:j===0});xx+=widths[j];});});
}
const cover=p.slides.add();cover.background.fill=c.dark;
rect(cover,'Accent de marque',68,82,64,5,c.turquoise);
text(cover,'Rubrique','PROJET DE GÉNIE INDUSTRIEL',68,110,680,28,12,{color:c.accent,bold:true});
text(cover,'Title','NexaLog AI',68,212,705,100,59,{color:c.white,bold:true});
text(cover,'Subtitle','Fiabiliser les stocks et les promesses de livraison sur trois entrepôts',72,326,640,115,23,{color:'#D9E5F7'});
text(cover,'Contexte','NexaShop · Distributeur e-commerce fictif au Maroc',73,548,715,45,14,{color:c.pale});
rect(cover,'Fond du logotype',835,144,345,345,c.white);
await picture(cover,path.join(root,'Logo logistique NexaShop au Maroc.png'),'Logo NexaShop fourni',853,162,309,309);
cover.speakerNotes.text='Formation ingénieur en génie industriel. Sujet A du cahier des charges officiel. Présenter le besoin avant les écrans.';

const k=data.classiques, r=data.recommandations;
const s2=make('Le niveau de service reste sous les cibles','Le besoin','Jeu fictif de 5 000 commandes. Cibles à 12 mois et mesures issues de la génération.', 'Source : tests/resultats_reference.json, classiques et data/notice_generation.md. Préciser que la colonne Mesure provient de la simulation et que les objectifs sont des hypothèses.');
rows(s2,['Indicateur','Mesure sur 24 mois','Cible à 12 mois'],[['Livraison à temps',p2(k.otd),'≥ 97 %'],['Taux de rupture',p2(k.rupture),'≤ 3 %'],['Exactitude des stocks',p2(k.exact),'≥ 99 %'],['Délai moyen de livraison',`${N.dec(k.delay)} h`,'≤ 24 h'],['Coût moyen par livraison',amount(k.cost),'≤ 35 MAD']],65,219,[415,360,375],66);

const s3=make('Trois entrepôts pour un même distributeur','Périmètre','De la réception à la réintégration d’un retour, avec un suivi par référence et par site.','Casablanca est le site principal. Les deux autres couvrent le Nord et le Sud. Site Besoin et données réelles du prototype.');
blocks(s3,[['Casablanca','WH-CAS · Entrepôt principal et distribution du Centre.'],['Tanger','WH-TNG · Entrepôt régional pour le Nord.'],['Marrakech','WH-MRK · Entrepôt régional pour le Sud.']]);
text(s3,'Volume catalogue','150 références  /  1 200 codes clients  /  5 transporteurs  /  15 fournisseurs',66,524,1150,66,16,{bold:true});

const s4=make('ERP, WMS et TMS se partagent les événements','Architecture','Le navigateur simule les modules. En production, huit systèmes terminaux échangeraient via un middleware.','Source : section Architecture du SI. Les 28 liens du scénario point à point complet et les 8 liens du scénario en étoile comptent des liens bidirectionnels, pas des événements.');
blocks(s4,[['ERP','Commande, promesse et décision d’affectation.'],['WMS','Quantités, réservations, comptages et mouvements.'],['TMS','Suivi, coût et horodatage de livraison.'],['BI et IA','Traitement analytique, prévisions et alertes.']]);
text(s4,'Comparaison architecture','Point à point complet  28 liens          Via middleware  8 liens',66,524,1150,52,19,{bold:true,color:c.blue});

const s5=make('Une commande réserve le stock à la confirmation','Démonstrateur','Le physique est déduit lors de l’expédition. Une annulation avant expédition libère le réservé.','Démontrer avec la commande créée pendant la soutenance, puis montrer le registre des mouvements WMS. Source : moteur operations.js et tests T03 à T06.');
blocks(s5,[['Créer','Saisir le panier et comparer les sites admissibles.'],['Confirmer','Fixer la promesse et réserver les quantités automatiquement.'],['Expédier','Choisir le transporteur, débiter le physique et générer le suivi.'],['Livrer','Comparer le réel à la date promise et mettre à jour l’OTD.']]);
text(s5,'Conservation','Stock disponible = stock physique − stock réservé',66,518,1150,50,19,{bold:true,color:c.blue});

const s6=make('Les données du site alimentent Excel et Power BI','Qualité des données','Une génération unique et reproductible produit chaque table au grain documenté.','Source : data/notice_generation.md et tests T18/T19. Mentionner le retrait des dix duplications exactes et le rapprochement ligne à ligne.');
tile(s6,65,236,365,230,'Tables reliées','15','6 dimensions et 9 faits dans l’export.');
tile(s6,457,236,365,230,'Lignes de faits','43 142','24 mois historiques. Graine 20261210.',c.turquoise);
tile(s6,850,236,365,230,'Défauts documentés','30','Doublons, codes clients vides et formats de site.');
text(s6,'Résultat ETL','5 010 lignes de commandes brutes → 5 000 commandes après correction',66,528,1150,62,17,{bold:true});

const s7=make('La prévision se mesure sur les mois suivants','Intelligence · Prévision','Lissage exponentiel et dernière valeur comme référence, à un pas sur six mois de validation.','Source : tests/resultats_reference.json, prevision. Expliquer que le WAPE de 19,67 % concerne la série agrégée et ne garantit pas le résultat de chaque produit.');
tile(s7,65,236,365,230,'WAPE · Lissage',p2(data.prevision.wape),'Objectif initial inférieur à 20 %.');
tile(s7,457,236,365,230,'WAPE · Référence',p2(data.prevision.baseline),'Dernière valeur observée.',c.turquoise);
tile(s7,850,236,365,230,'Biais',p2(data.prevision.biais),'La prévision sous-estime la demande sur le test.');
text(s7,'Précaution modèle','Les bornes sont indicatives. Le planificateur tranche après examen par référence.',66,524,1150,62,15,{color:c.muted});

const s8=make('L’affectation propose un site admissible','Intelligence · Optimisation','Le score pondère délai, coût, distance et charge. Le gestionnaire conserve la décision finale.','Source : tests/resultats_reference.json, recommandations.allocation. Les 240 demandes sont évaluées une à une sur une photographie de stocks. Un pilote doit tester des commandes successives.');
tile(s8,65,236,365,230,'Paniers admissibles',`${r.allocation.eligible} / ${r.allocation.total}`,'Même disponibilité et même délai maximal pour les deux méthodes.');
tile(s8,457,236,365,230,'Sites différents',String(r.allocation.changes),'Rejeu comparé au site admissible le plus proche.',c.turquoise);
tile(s8,850,236,365,230,'Coût moyen',amount(r.allocation.cout),'Écart par commande admissible. Gain estimé, à vérifier sur le terrain.');
text(s8,'Paramètres du score','Délai 35 %  /  coût 30 %  /  distance 20 %  /  charge 15 %',66,524,1150,62,17,{bold:true});

const s9=make('Les comptages atypiques déclenchent une revue','Intelligence · Anomalies','Z-score par entrepôt, au seuil absolu de 3, puis validation ou rejet motivé.','Source : tests/resultats_reference.json, anomalies. Les écarts rares sont injectés et nettement séparés du bruit : le score ne peut pas être extrapolé à un inventaire réel.');
tile(s9,65,236,365,230,'Anomalies étiquetées',String(data.anomalies.matrice[0]),'Écarts injectés détectés avec le seuil initial.');
tile(s9,457,236,365,230,'Précision / Rappel',`${N.num(data.anomalies.precision*100)} %`, 'Score de chaque métrique sur cet échantillon fictif.',c.turquoise);
tile(s9,850,236,365,230,'Fausses alertes',p2(data.anomalies.fpr),'Comparer avec un inventaire indépendant avant généralisation.');
text(s9,'Action humaine','Le responsable vérifie le comptage avant de modifier un solde.',66,524,1150,62,15,{color:c.muted});

const s10=make('Le rapport relie service, coûts et décisions','Pilotage décisionnel','Six KPI classiques, quatre KPI intelligents et une table de mesures DAX.', 'Source : Guide Power BI, modèle sémantique et fiches K01–K10. L’illustration présente l’organisation des trois pages.');
blocks(s10,[['Vue Direction','Cartes OTD et OTIF, cibles, tendance et score par site.'],['Analyse opérationnelle','Ventilation par période, catégorie, entrepôt et transporteur.'],['Intelligence','Prévision, taux d’anomalies, score composite et stock de sécurité.']]);
text(s10,'Règle analytique','Le coût est compté par livraison. La rupture est comptée par ligne de demande.',66,525,1150,60,15,{color:c.muted});

const s11=make('Trois décisions peuvent être testées en pilote','Recommandations','Résultats estimés sur le jeu fictif. Chaque essai doit contrôler le périmètre et le service.', 'Source : tests/resultats_reference.json, recommandations. Les 197 réallocations représentent 20 % du périmètre de Médina Transit. Le mix constant est une hypothèse.');
rows(s11,['Levier','Résultat simulé','Vérification'],[['Affectation pondérée',`${amount(r.allocation.cout)} par panier admissible`,'Pilote de 2 semaines, OTD et coûts à mix comparable.'],['Stock de sécurité +2',`${p2(r.security.base)} → ${p2(r.security.rate)} de ruptures`,'1 080 MAD/mois. Contrôler surstock et disponibilité sur 1 mois.'],['Réallocation transport',`≈ ${Math.round(r.shift.ots)} livraisons à temps de plus`,'197 volumes ciblés, sur 4 semaines à liaisons comparables.']],65,219,[310,405,435],95);

const s12=make('Scrum rend les décisions et les contributions traçables','Démarche Agile','Un sprint de cadrage, puis trois sprints d’une semaine avec rotation des rôles.', 'Le backlog et les modèles sont prêts. Si l’équipe a des preuves réelles, ouvrir son Kanban et son dépôt, puis montrer un compte rendu signé ou daté. Les rôles A, B, C sont des emplacements à attribuer.');
blocks(s12,[['Planifier','33 user stories, MoSCoW, points Fibonacci et critères Given/When/Then.'],['Démontrer','Montrer l’incrément, publier le retour réel et garder le journal.'],['Améliorer','Choisir un changement par rétrospective et vérifier au sprint suivant.']]);
text(s12,'Preuves terrain','Contributions, revues et dates réelles à inscrire par l’équipe dans les modèles fournis.',66,524,1150,65,15,{color:c.muted});

const s13=make('Étendre le prototype après validation des hypothèses','Conclusion','Le projet couvre la chaîne de la commande, du stock et de la livraison jusqu’au pilotage.', 'Rappeler que la simulation locale n’utilise aucune donnée personnelle réelle. Source conformité : CNDP, loi 09-08, https://www.cndp.ma/textes-et-lois/ ; RGPD articles 3 et 4, https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX%3A32016R0679 ; règlement IA, https://eur-lex.europa.eu/eli/reg/2024/1689/oj.');
blocks(s13,[['Données','Tester la robustesse sur de nouvelles distributions et sur des prévisions par segment.'],['Système','Valider les réservations concurrentes, la sécurité et les sauvegardes dans un environnement cible.'],['Décisions','Suivre le résultat des pilotes avec un indicateur, un propriétaire et une échéance.']]);
text(s13,'Clôture','Ouvrir le démonstrateur et présenter le trajet complet d’une commande.',66,523,1150,52,17,{bold:true,color:c.blue});

const draft=path.join(verification,'draft.pptx');
await (await PresentationFile.exportPptx(p)).save(draft);
const skill=process.env.NEXALOG_SLIDES_SKILL;
if (skill && process.env.NEXALOG_PYTHON) {
  const { finalizePresentation }=await import(pathToFileURL(path.join(skill,'container_tools','artifact_tool_utils.mjs')).href);
  try {
    await finalizePresentation({workspaceDir:root,candidatePath:draft,finalPath:output,pythonExecutable:process.env.NEXALOG_PYTHON,integrityValidatorPath:path.join(skill,'container_tools','inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(skill,'container_tools','inspect_presentation_layout_geometry.py'),layoutArgs:['--expected-slide-size-emu','12192000,6858000'],explicitTotalSlideCount:13,fontPolicy:{basis:'design',families:[fontFamily]},verifyArtifactToolImport:true,receiptPath:path.join(verification,'validation.json')});
  } catch (error) {
    if (error?.code!=='EPERM'||error.syscall!=='link'||error.dest!==output) throw error;
    // The Windows sandbox can reject the publication link after all validators pass.
    await fs.copyFile(draft,output,1);
  }
} else await fs.copyFile(draft,output);
for(const [i,slide] of p.slides.items.entries()){
  const png=await p.export({slide,format:'png',scale:1});
  await fs.writeFile(path.join(verification,`slide-${String(i+1).padStart(2,'0')}.png`),new Uint8Array(await png.arrayBuffer()));
}
console.log(path.basename(fileURLToPath(import.meta.url)),p.slides.items.length,'diapositives');
