(function (N) {
  'use strict';
  const { esc, icon, num, dec, pct, amount, button, link, heading, chartPanel, kpiCard, pill, badge, cellTable, html, cardHead, interactiveTable, fromKey, humanDate, field, input, select, option, warehouseOptions, productOptions, rowButton, line, plot } = N;
  const q = (s) => document.querySelector(s);
  const listen = (s, event, cb) => q(s)?.addEventListener(event,N.guard(cb));
  const demoHeading = (title, desc, extra = '') => heading(title,desc,extra,'Espace opérationnel');
  const orderCols = [
    { key:'CommandeID',title:'Commande',format:(o) => rowButton(o.CommandeID) }, { key:'CreeLe',title:'Date',format:(o) => esc(humanDate(o.CreeLe)) }, { key:'ClientID',title:'Client' }, { key:'EntrepotID',title:'Entrepôt',format:(o) => esc(o.EntrepotID || '—') }, { key:'MontantMAD',title:'Montant',format:(o) => esc(amount(o.MontantMAD)) }, { key:'Statut',title:'Statut',format:(o) => badge(o.Statut) },
  ];
  const dash = { w:'', start:'', end:'', metric:'orders' };
  function dashboard() {
    const s = N.app.state, t = s.tables;
    const filt = { warehouse:dash.w, from:dash.start ? N.dateKey(dash.start) : 0, to:dash.end ? N.dateKey(dash.end) : 99999999 };
    const m = N.measure(s,filt);
    const totalPerSite = t.Dim_Entrepot.map((w) => [w,N.measure(s,{...filt,warehouse:w.EntrepotID})]);
    const anomaly = N.anomalies(t.Fact_Inventaires);
    const critical = anomaly.points.filter((x) => x.alerte && x.gravite==='Critique' && !s.alertes[x.InventaireID]);
    const dates = N.months(dash.start||s.cfg.debut,dash.end||s.cfg.fin).filter((d) => d>='2000-01'&&d<='2099-12');
    const future = t.Fact_Prevision.filter((x) => !dash.w || x.EntrepotID===dash.w);
    const kpiDelta = (value,target,greater=true) => value == null ? '' : pill(`${value>=target?'+':''}${num((value-target)*100)} pts`,(greater?value>=target:value<=target)?'green':'amber');
    const cards = [
      kpiCard('Commandes',num(m.orders),'Commandes dans le périmètre','cart','',`<span class="pill blue">${num(m.delivered)} livrées</span>`,'Toutes commandes enregistrées dans la période, selon leur date de saisie.'),
      kpiCard('Livraisons à temps',pct(m.otd),'Objectif 97 %','clock','teal',kpiDelta(m.otd,.97),'Livraisons à temps divisées par livraisons.'),
      kpiCard('Taux de rupture',pct(m.rupture),'Objectif ≤ 3 %','alert','amber',kpiDelta(m.rupture,.03,false),'Lignes non satisfaites pour insuffisance de stock divisées par la demande affectée.'),
      kpiCard('Coût par livraison',amount(m.cost),'Objectif ≤ 35 MAD','money','',m.cost===null?'':pill(`${m.cost>=35?'+':''}${dec(m.cost-35)} MAD`,m.cost<=35?'green':'amber'),'Moyenne du coût de transport des livraisons clôturées.'),
    ];
    N.app.host.innerHTML = `<div class="stack"><section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="status-dot"></span> Pilotage supply chain</div><h1>Vue d’ensemble</h1><p>Suivez vos commandes, vos stocks et vos livraisons sur les trois entrepôts NexaShop.</p><div class="actions">${button('Nouvelle commande','dash-new','primary','plus')}${link('Explorer le centre IA','#intelligence','hero-light','spark')}</div></div>${N.network()}</section>
      <section class="filters" aria-label="Périmètre du tableau de bord"><div class="period">${icon('calendar','sm')} ${esc(humanDate(dash.start||s.cfg.debut))} – ${esc(humanDate(dash.end||s.cfg.fin))}</div><form id="dash-filters" class="tool-strip"><label>Du ${input('start','date',dash.start,'min="2000-01-01" max="2099-12-31" aria-label="Date de début"')}</label><label>au ${input('end','date',dash.end,'min="2000-01-01" max="2099-12-31" aria-label="Date de fin"')}</label>${select('warehouse',warehouseOptions(s,dash.w,'Tous les entrepôts'),'aria-label="Entrepôt"')}<button class="btn small" type="submit" aria-label="Appliquer les filtres">${icon('filter','sm')} Appliquer</button></form></section>
      <section aria-label="Indicateurs principaux" class="grid four">${cards.join('')}</section>
      <div class="grid asymmetric">${chartPanel('dash-chart','Évolution de l’activité','Commandes et livraisons par mois de commande',`<div class="switch" aria-label="Indicateur du graphique"><button type="button" data-metric="orders" class="${dash.metric==='orders'?'active':''}">Volumes</button><button type="button" data-metric="otd" class="${dash.metric==='otd'?'active':''}">Ponctualité</button></div>`)}
      <section class="panel">${cardHead('Performance des entrepôts','Ponctualité des livraisons',icon('network'))}<div class="site-list">${totalPerSite.map(([w,k]) => `<button class="site-row" type="button" data-site="${w.EntrepotID}" aria-pressed="${w.EntrepotID===dash.w}"><span class="kpi-icon ${w.EntrepotID==='WH-CAS'?'teal':''}">${icon('box','sm')}</span><span><strong>${w.Entrepot}</strong><span class="site-detail"><small>${num(k.delivered)} livraisons</small><span class="bar ${w.EntrepotID==='WH-CAS'?'teal':''}"><i style="width:${100*(k.otd||0)}%"></i></span></span></span><strong>${pct(k.otd)}</strong></button>`).join('')}</div><div class="panel-footer"><span>Réseau NexaShop</span><a href="#transport">Voir le transport ${icon('arrow','sm')}</a></div></section></div>
      <section aria-label="Indicateurs complémentaires" class="grid four">${kpiCard('OTIF',pct(m.otif),'À temps et complet','check','teal')}${kpiCard('Exactitude des stocks',pct(m.exact),'Comptages conformes','layers')}${kpiCard('Prévision à 3 mois',`${num(N.sum(future.map((r) => r.DemandePrevue)))} u`,'Par produit et par site','spark')}${kpiCard('Alertes critiques',num(critical.filter((r) => !dash.w||r.EntrepotID===dash.w).length),'Anomalies à examiner','alert','amber')}</section>
      <section class="panel">${cardHead('Commandes récentes','Historique du périmètre sélectionné',link('Toutes les commandes','#commandes','ghost','arrow'))}<div id="dash-table"></div></section></div>`;
    const monthly = dates.map((d) => N.measure(s,{warehouse:dash.w,from:Math.max(filt.from,Number(`${d.replace('-','')}01`)),to:Math.min(filt.to,Number(`${d.replace('-','')}31`))}));
    const datasets = dash.metric==='otd' ? [line('OTD',monthly.map((x) => x.otd)),line('Objectif',dates.map(() => .97),'#14a394',{borderDash:[4,4],pointRadius:0})] : [line('Commandes',monthly.map((x) => x.orders),'#377cf2',{fill:true}),line('Livraisons',monthly.map((x) => x.delivered),'#14a394')];
    plot('dash-chart',dates.map(N.monthLabel),datasets,dash.metric==='otd'?{ min:0,max:1,format:pct }:{ zero:true });
    interactiveTable(q('#dash-table'),{ rows:[...t.Fact_Commandes].reverse().filter((o) => (!dash.w||o.EntrepotID===dash.w)&&o.DateID>=filt.from&&o.DateID<=filt.to).slice(0,36),cols:orderCols,limit:5,action:orderDetails,search:false });
    listen('#dash-new','click',() => orderForm());
    listen('#dash-filters','submit',(e) => {
      e.preventDefault(); const d=new FormData(e.target);
      if (d.get('start') && d.get('end') && d.get('start')>d.get('end')) throw new Error('La date de fin doit suivre le début.');
      Object.assign(dash,{start:d.get('start'),end:d.get('end'),w:d.get('warehouse')});N.render();
    });
    for (const b of document.querySelectorAll('[data-site]')) b.onclick=() => { dash.w=dash.w===b.dataset.site?'':b.dataset.site;N.render(); };
    for (const b of document.querySelectorAll('[data-metric]')) b.onclick=() => { dash.metric=b.dataset.metric;N.render(); };
  }
  function routeTable(result) {
    return cellTable(['Site','Admissibilité','Distance','Coût','Délai','Charge','Score / 1'],result.all.map((r) => [r.name,html(r.reason?pill(r.reason,'amber'):badge('Admissible')),`${r.km} km`,amount(r.cost),`${num(r.delay)} h`,pct(r.load),r.score===null?'—':dec(r.score)]));
  }
  function orders() {
    const s=N.app.state;
    N.app.host.innerHTML=`${demoHeading('Commandes','ERP simulé · Saisie, affectation, promesse et suivi des commandes.',button('Nouvelle commande','new-order','primary','plus'))}<section class="panel">${cardHead('Registre des commandes',`${num(s.tables.Fact_Commandes.length)} commandes saisies`)}<div id="orders-table"></div></section>`;
    interactiveTable(q('#orders-table'),{ rows:[...s.tables.Fact_Commandes].reverse(),cols:orderCols,filters:[{key:'Statut',label:'Tous les statuts',values:['Brouillon','Confirmée','En préparation','Expédiée','Livrée','Annulée']},{key:'EntrepotID',label:'Tous les entrepôts',values:s.tables.Dim_Entrepot.map((w)=>w.EntrepotID)}],action:orderDetails });
    listen('#new-order','click',() => orderForm());
  }
  function orderForm(existing, prefill = {}) {
    const s=N.app.state;
    const suggested = [...s.tables.Fact_Stocks].sort((a,b)=>N.available(b)-N.available(a))[0]?.ProduitID;
    const init=existing?N.orderLines(s,existing):prefill.lines || [{ProduitID:suggested,Quantite:1}];
    const clientOptions=s.tables.Dim_Client.map((c)=>option(c.ClientID,`${c.ClientID} · ${c.Ville}`,c.ClientID===(existing?.ClientID||prefill.clientID))).join('');
    N.modal(existing?'Modifier le brouillon':'Nouvelle commande',`<form id="order-form" class="form-layout"><div class="grid two">${field('Client fictif',select('client',clientOptions,'required'))}${field('Délai maximal de promesse (h)',input('promise','number',prefill.promise||72,'min="1" max="168" required'))}</div><div id="cart-lines" class="form-layout"></div><div class="actions">${button('Ajouter un produit','add-line','','plus')}<strong id="cart-total"></strong></div><div id="route-preview" class="form-layout"></div><div class="actions">${button('Comparer les sites','compare-order','','spark')}${button('Enregistrer en brouillon','save-draft')}${button('Confirmer et réserver','confirm-order','primary','check')}</div></form>`);
    const form=q('#order-form'), body=q('#cart-lines');
    function insert(item={}) {
      const row=document.createElement('div'); row.className='line-fields'; row.innerHTML=`${field('Produit',select('product',productOptions(s,item.ProduitID),'required'))}${field('Quantité',input('quantity','number',item.Quantite||1,'min="1" max="1000000" required'))}<button class="icon-btn" type="button" aria-label="Supprimer la ligne">${icon('close','sm')}</button>`;
      row.querySelector('button').onclick=() => { if (body.children.length>1) { row.remove();edit(); } };
      body.append(row);
    }
    const read=() => N.normalizeLines(s,[...body.children].map((row)=>({ProduitID:row.querySelector('select').value,Quantite:Number(row.querySelector('input').value)})));
    function edit(){q('#route-preview').replaceChildren();q('#cart-total').textContent=amount(N.sum([...body.children].map((r)=>Number(r.querySelector('input').value)*(N.lookup(s,'Dim_Produit','ProduitID',r.querySelector('select').value)?.PrixMAD||0))));}
    let refused = Boolean(prefill.warehouse && prefill.warehouse==='refus');
    function recommendation() {
      const c=N.lookup(s,'Dim_Client','ClientID',form.client.value);
      const r=N.routes(s,read(),c.Ville,Number(form.promise.value),prefill.weights);
      const choices=r.all.filter((w)=>!w.reason);
      const current=r.best&&!refused?r.best.key:'';
      const options=option('','Choisir un site',refused)+choices.map((w)=>option(w.key,w.name,w.key===current)).join('');
      q('#route-preview').innerHTML=`<p class="notice ${r.best?'good':'warning'}">${r.best?`Site recommandé : ${esc(r.best.name)} · ${amount(r.best.cost)} · ${num(r.best.delay)} h`:'Aucun entrepôt admissible pour ce panier.'}</p>${routeTable(r)}${choices.length?field('Site retenu par le gestionnaire',select('chosen',options)):''}${r.best?button('Refuser la présélection','decline-site','ghost'):''}`;
      listen('#decline-site','click',() => { refused=true;form.chosen.value='';N.flash('Présélection retirée. Choisissez un autre site ou conservez le brouillon.'); });
    }
    function save(confirm){
      if(!form.reportValidity())return;
      if(confirm&&(!form.chosen||!form.chosen.value)){ if(!q('#route-preview').children.length) recommendation(); else N.flash('Choisissez un site admissible.');return; }
      N.commit(()=>N.saveOrder(N.app.state,{existing,clientID:form.client.value,lines:read(),confirm,warehouse:form.chosen?.value,promise:Number(form.promise.value),weights:prefill.weights,role:N.app.role}),confirm?'Commande confirmée et stock réservé.':'Brouillon enregistré.');
    }
    init.forEach(insert);edit();if(prefill.lines)recommendation();
    form.addEventListener('input',(e) => { if(e.target.name!=='chosen'){refused=false;edit();} });
    listen('#add-line','click',()=>{insert();edit();});listen('#compare-order','click',recommendation);listen('#save-draft','click',()=>save(false));listen('#confirm-order','click',()=>save(true));
    form.addEventListener('submit',(e)=>e.preventDefault());
  }
  function orderDetails(key) {
    const s=N.app.state,o=N.lookup(s,'Fact_Commandes','CommandeID',key);
    if(!o)throw new Error('Commande inconnue.');
    const lines=N.orderLines(s,o), current=['Brouillon','Confirmée','En préparation'].includes(o.Statut);
    N.modal(o.CommandeID,`<div class="stack"><div class="actions">${badge(o.Statut)}${pill(o.ClientID,'blue')}${o.EntrepotID?pill(o.EntrepotID):''}<strong>${amount(o.MontantMAD)}</strong></div><p class="fine">Saisie le ${esc(humanDate(o.CreeLe,true))} UTC · Promesse ${esc(humanDate(o.PromisLe,true))}${o.PromisLe?' UTC':''}</p>${cellTable(['Produit','Demandé','Servi','Prix unitaire'],lines.map((l)=>[l.ProduitID,l.Quantite,l.Servie,amount(l.PrixMAD)]))}<div class="actions">${o.Statut==='Brouillon'?button('Modifier / confirmer','edit-order','primary','edit'):''}${o.Statut==='Confirmée'?button('Lancer la préparation','prepare-order','primary','check'):''}${o.Statut==='En préparation'?button('Créer l’expédition','ship-order','primary','truck'):''}${['Expédiée','Livrée'].includes(o.Statut)?button('Ouvrir le suivi','track-order','','truck'):''}${current?button('Annuler la commande','cancel-order','danger'):''}</div></div>`);
    listen('#edit-order','click',()=>orderForm(o));listen('#prepare-order','click',()=>N.commit(()=>N.transition(s,o,'préparer',{role:N.app.role}),'Préparation démarrée.'));
    listen('#ship-order','click',()=>shipForm(o));listen('#track-order','click',()=>deliveryDetails(`LIV-${o.CommandeID}`));
    listen('#cancel-order','click',()=>N.confirm(`Annuler ${o.CommandeID} ?`,'La réservation éventuelle sera libérée.',()=>N.commit(()=>N.transition(s,o,'annuler',{role:N.app.role}),'Commande annulée.')));
  }
  const inventoryTab={ current:'stocks', preset:'' };
  function stocks() {
    const s=N.app.state,t=s.tables;
    const names=new Map(t.Dim_Produit.map((p)=>[p.ProduitID,p.Produit]));
    const rows=t.Fact_Stocks.map((r)=>({...r,Produit:names.get(r.ProduitID),Disponible:N.available(r),Etat:N.available(r)===0?'Rupture':N.available(r)<r.Seuil?'Sous seuil':N.available(r)>r.Seuil*3?'Surstock':'Stable'}));
    N.app.host.innerHTML=`${demoHeading('Stocks','WMS simulé · Soldes, mouvements et lecture de codes fictifs.',button('Scanner un code','scan-stock','','scan')+button('Nouveau mouvement','new-stock','primary','plus'))}<div class="stack"><div class="grid three">${kpiCard('Unités disponibles',num(N.sum(rows.map((r)=>r.Disponible))),'Tous entrepôts','box')}${kpiCard('Références-site en rupture',num(rows.filter((r)=>r.Etat==='Rupture').length),'Disponible nul','alert','amber')}${kpiCard('Unités réservées',num(N.sum(rows.map((r)=>r.Reserve))),'Commandes et WMS','layers','teal')}</div><section class="panel">${cardHead('Registre WMS','Quantités par référence et par site',`<div class="switch"><button id="stock-tab" class="${inventoryTab.current==='stocks'?'active':''}">Stocks</button><button id="movement-tab" class="${inventoryTab.current==='moves'?'active':''}">Mouvements</button></div>`)}<div id="stock-table"></div></section></div>`;
    const defs=inventoryTab.current==='stocks'?{rows,cols:[{key:'ProduitID',title:'Référence',format:(r)=>rowButton(r.StockID,r.ProduitID)},{key:'Produit',title:'Désignation'},{key:'EntrepotID',title:'Entrepôt'},{key:'Physique',title:'Physique'},{key:'Reserve',title:'Réservé'},{key:'Disponible',title:'Disponible'},{key:'Securite',title:'Sécurité'},{key:'Seuil',title:'Seuil'},{key:'Etat',title:'État',format:(r)=>badge(r.Etat)}],filters:[{key:'Etat',label:'Tous les états',values:['Rupture','Sous seuil','Stable','Surstock']}],action:(key)=>stockForm(rows.find((r)=>r.StockID===key))}:{rows:[...t.Fact_MouvementsStocks].reverse(),cols:[{key:'MouvementID',title:'Mouvement'},{key:'Horodatage',title:'UTC',format:(r)=>esc(humanDate(r.Horodatage,true))},{key:'EntrepotID',title:'Entrepôt'},{key:'ProduitID',title:'Référence'},{key:'Type',title:'Type'},{key:'Variation',title:'Δ Physique'},{key:'VariationReserve',title:'Δ Réservé'},{key:'Reference',title:'Pièce liée'}],filters:[]};
    defs.filters.push({key:'EntrepotID',label:'Tous les entrepôts',values:t.Dim_Entrepot.map((w)=>w.EntrepotID)});
    interactiveTable(q('#stock-table'),defs);
    if(inventoryTab.preset){const el=q('#stock-table input');el.value=inventoryTab.preset;el.dispatchEvent(new Event('input',{bubbles:true}));inventoryTab.preset='';}
    listen('#stock-tab','click',()=>{inventoryTab.current='stocks';N.render();});listen('#movement-tab','click',()=>{inventoryTab.current='moves';N.render();});listen('#new-stock','click',()=>stockForm());listen('#scan-stock','click',scanForm);
  }
  function stockForm(row={}) {
    const s=N.app.state;
    N.modal('Mouvement de stock',`<form id="stock-form" class="form-layout"><div class="grid two">${field('Entrepôt',select('w',warehouseOptions(s,row.EntrepotID)))}${field('Produit',select('p',productOptions(s,row.ProduitID)))}</div><div class="grid two">${field('Opération',select('type',['Réception','Sortie','Réservation','Libération','Ajustement','Transfert'].map((a)=>option(a,a)).join('')))}${field('Quantité',input('q','number',1,'min="0" max="1000000" required'))}</div><div id="destination" hidden>${field('Entrepôt de destination',select('destination',warehouseOptions(s,'','Choisir un autre site')))}</div><p class="notice" id="stock-hint"></p><div class="actions"><button class="btn primary" type="submit">Valider le mouvement</button></div></form>`);
    const form=q('#stock-form');function hint(){const a=N.stock(s,form.w.value,form.p.value);q('#destination').hidden=form.type.value!=='Transfert';q('#stock-hint').textContent=`Physique ${num(a?.Physique)} · Réservé ${num(a?.Reserve)} · Disponible ${num(N.available(a))}${form.type.value==='Ajustement'?' · Saisissez le nouveau total physique.':''}`;}
    hint();listen('#stock-form','change',hint);listen('#stock-form','submit',(e)=>{e.preventDefault();const data=Object.fromEntries(new FormData(form));N.commit(()=>N.stockOperation(s,{...data,q:Number(data.q),role:N.app.role}),'Mouvement enregistré.');});
  }
  function scanForm() {
    const s=N.app.state;
    N.modal('Scanner un code fictif',`<form id="scan-form" class="form-layout">${field('Code produit ou suivi colis',input('code','text','','placeholder="DEMO000000001 ou NX-…" required'))}<p class="fine">Codes de démonstration inspirés du flux GS1. Exemple ${esc(s.tables.Dim_Produit[0].CodeDemo)}.</p><div id="scan-result"></div><div><button class="btn primary" type="submit">Lire le code</button></div></form>`);
    listen('#scan-form','submit',(e)=>{
      e.preventDefault();const code=e.target.code.value.trim().toUpperCase();const p=N.lookup(s,'Dim_Produit','CodeDemo',code);const l=N.lookup(s,'Fact_Livraisons','Suivi',code);
      if(!p&&!l)throw new Error('Code inconnu. Vérifiez la référence ou le numéro de suivi.');
      N.trail(s,'Lecture de code fictif',code,N.app.role);N.persist();
      q('#scan-result').innerHTML=`<p class="notice good">${esc(p?`${p.ProduitID} · ${p.Produit}`:`${l.CommandeID} · ${l.Statut}`)}</p><div class="actions">${button(p?'Voir les stocks':'Ouvrir le suivi','scan-next','ghost','arrow')}</div>`;
      listen('#scan-next','click',()=>{if(l){deliveryDetails(l.LivraisonID);return;}inventoryTab.current='stocks';inventoryTab.preset=p.ProduitID;N.closeModal();N.navigate('stocks');});
    });
  }
  function shipForm(o) {
    const s=N.app.state;
    N.modal('Créer une expédition',`<form id="ship-form" class="form-layout"><p>${esc(o.CommandeID)} · ${esc(o.EntrepotID)} · Promis le ${esc(humanDate(o.PromisLe,true))} UTC</p>${field('Transporteur',select('carrier',s.tables.Dim_Transporteur.map((c)=>option(c.TransporteurID,c.Transporteur)).join('')))}<p class="notice" id="shipment-estimate"></p><div><button type="submit" class="btn primary">Expédier et générer le suivi</button></div></form>`);
    const form=q('#ship-form');function estimate(){const c=N.lookup(s,'Dim_Transporteur','TransporteurID',form.carrier.value),r=N.transportEstimate(s,o,c);q('#shipment-estimate').textContent=`${amount(r.cout)} · ${r.delai} h de transport estimées · ${r.km} km fictifs`;}estimate();listen('#ship-form','change',estimate);listen('#ship-form','submit',(e)=>{e.preventDefault();N.commit(()=>N.transition(s,o,'expédier',{carrier:form.carrier.value,role:N.app.role}),'Expédition créée et unités déduites.');});
  }
  function deliveryDetails(key) {
    const s=N.app.state,l=N.lookup(s,'Fact_Livraisons','LivraisonID',key);
    if(!l)throw new Error('Expédition introuvable.');
    const o=N.lookup(s,'Fact_Commandes','CommandeID',l.CommandeID);
    N.modal(l.Suivi,`<div class="stack"><div class="actions">${badge(l.Statut)}${l.ATemps===0?badge('En retard'):l.ATemps===1?pill('À temps','green'):''}${pill(l.EntrepotID,'blue')}</div>${cellTable(['Commande','Transporteur','Coût','Expédition UTC','Promesse UTC','Livraison UTC'],[[l.CommandeID,N.lookup(s,'Dim_Transporteur','TransporteurID',l.TransporteurID)?.Transporteur,amount(l.CoutMAD),humanDate(l.ExpedieLe,true),humanDate(l.PromisLe,true),humanDate(l.LivreLe,true)]])}${l.Statut==='En transit'?`<form id="deliver-form" class="form-layout">${field('Heures à avancer dans la simulation',input('hours','number',24,'min="1" max="240" required'))}<p class="fine">Horloge actuelle ${esc(humanDate(s.horloge,true))} UTC. La date enregistrée est cette horloge augmentée de la durée choisie.</p><div><button class="btn primary" type="submit">Enregistrer la livraison</button></div></form>`:''}</div>`);
    listen('#deliver-form','submit',(e)=>{e.preventDefault();N.commit(()=>N.transition(s,o,'livrer',{heures:Number(e.target.hours.value),role:N.app.role}),'Livraison enregistrée.');});
  }
  function transport() {
    const s=N.app.state,t=s.tables;
    const rows=[...t.Fact_Livraisons].reverse().map((l)=>({...l,Transporteur:N.lookup(s,'Dim_Transporteur','TransporteurID',l.TransporteurID)?.Transporteur,Ponctualite:l.ATemps===1?'À temps':l.ATemps===0?'En retard':'En transit'}));
    const perf=t.Dim_Transporteur.map((c)=>{const a=rows.filter((l)=>l.Statut==='Livrée'&&l.TransporteurID===c.TransporteurID);return [c.Transporteur,num(a.length),pct(N.ratio(a.filter((l)=>l.ATemps).length,a.length)),amount(N.mean(a.map((l)=>l.CoutMAD))),N.mean(a.map((l)=>l.DelaiHeures))===null?'—':`${num(N.mean(a.map((l)=>l.DelaiHeures)))} h`];});
    N.app.host.innerHTML=`${demoHeading('Transport','TMS simulé · Suivi colis, ponctualité et transporteurs.',button('Créer une expédition','ship-select','primary','plus'))}<div class="stack"><div class="grid asymmetric"><section class="panel">${cardHead('Performance des transporteurs','Expéditions livrées dans le jeu fictif')}${cellTable(['Transporteur','Livraisons','OTD','Coût moyen','Délai'],perf)}</section><section class="panel pad"><h2>Réseau logistique</h2><p class="fine">Schéma. Distances routières fictives en kilomètres.</p><div class="form-layout" style="margin-top:9px">${field('Destination',select('route-city',N.citiesOptions(),'id="route-city"'))}<div id="routes-site"></div></div></section></div><section class="panel">${cardHead('Suivi des expéditions','Sélectionnez un suivi pour enregistrer une livraison') }<div id="shipping-table"></div></section></div>`;
    function show(){const city=q('#route-city').value;const i=N.cityOrder.indexOf(city);q('#routes-site').innerHTML=cellTable(['Origine','Distance vers '+city],t.Dim_Entrepot.map((w)=>[w.Entrepot,`${N.routeKm[w.EntrepotID][i]} km`]));}show();listen('#route-city','change',show);
    listen('#ship-select','click',()=>{
      const prep=t.Fact_Commandes.filter((o)=>o.Statut==='En préparation');
      if(!prep.length){ N.modal('Créer une expédition',`<p class="notice warning">Aucune commande en préparation.</p><div class="actions">${link('Ouvrir les commandes','#commandes','primary','cart')}</div>`); return; }
      N.modal('Sélectionner une commande',`<form id="pick-shipment" class="form-layout">${field('Commande préparée',select('order',prep.map((o)=>option(o.CommandeID,`${o.CommandeID} · ${o.EntrepotID}`)).join('')))}<div><button class="btn primary" type="submit">Continuer</button></div></form>`);
      listen('#pick-shipment','submit',(e)=>{e.preventDefault();shipForm(N.lookup(s,'Fact_Commandes','CommandeID',e.target.order.value));});
    });
    interactiveTable(q('#shipping-table'),{rows,cols:[{key:'Suivi',title:'Suivi',format:(r)=>rowButton(r.LivraisonID,r.Suivi)},{key:'CommandeID',title:'Commande'},{key:'Transporteur',title:'Transporteur'},{key:'EntrepotID',title:'Entrepôt'},{key:'CoutMAD',title:'Coût',format:(r)=>esc(amount(r.CoutMAD))},{key:'LivreLe',title:'Livraison',format:(r)=>esc(humanDate(r.LivreLe))},{key:'Ponctualite',title:'Ponctualité',format:(r)=>r.Ponctualite==='À temps'?pill('À temps','green'):badge(r.Ponctualite)}],filters:[{key:'Ponctualite',label:'Tous les statuts',values:['En transit','À temps','En retard']},{key:'Transporteur',label:'Tous les transporteurs',values:t.Dim_Transporteur.map((c)=>c.Transporteur)}],action:deliveryDetails});
  }
  function returns() {
    const s=N.app.state;
    N.app.host.innerHTML=`${demoHeading('Retours','Enregistrez les demandes et contrôlez la revendabilité avant réintégration.',button('Enregistrer un retour','new-return','primary','plus'))}<section class="panel">${cardHead('Historique des retours','Les retours en attente restent hors du stock disponible')}<div id="return-table"></div></section>`;
    interactiveTable(q('#return-table'),{rows:[...s.tables.Fact_Retours].reverse(),cols:[{key:'RetourID',title:'Retour',format:(r)=>rowButton(r.RetourID)},{key:'CommandeID',title:'Commande'},{key:'ProduitID',title:'Produit'},{key:'EntrepotID',title:'Entrepôt'},{key:'Quantite',title:'Unités'},{key:'Motif',title:'Motif',wrap:true},{key:'Statut',title:'Statut',format:(r)=>badge(r.Statut)}],filters:[{key:'Statut',label:'Tous les statuts',values:['À contrôler','Réintégré','Non revendable']}],action:returnDetails});
    listen('#new-return','click',()=>{
      N.modal('Enregistrer un retour',`<form id="return-form" class="form-layout"><div class="grid two">${field('Code de commande livrée',input('order','text','','placeholder="CMD-000001" required'))}${field('Produit',select('product',productOptions(s,''),'required'))}</div><div class="grid two">${field('Quantité',input('quantity','number',1,'min="1" required'))}${field('Motif',select('reason',['Rétractation','Endommagé','Erreur de préparation','Défaut produit'].map((x)=>option(x,x)).join('')))}</div><div><button class="btn primary" type="submit">Enregistrer pour contrôle</button></div></form>`);
      listen('#return-form','submit',(e)=>{e.preventDefault();const f=e.target;const order=N.lookup(s,'Fact_Commandes','CommandeID',f.order.value.trim().toUpperCase());N.commit(()=>N.recordReturn(s,{order,p:f.product.value,q:Number(f.quantity.value),reason:f.reason.value,role:N.app.role}),'Retour enregistré.');});
    });
  }
  function returnDetails(key){
    const s=N.app.state,r=N.lookup(s,'Fact_Retours','RetourID',key);
    N.modal(r.RetourID,`<div class="stack"><p>${badge(r.Statut)} ${esc(r.CommandeID)} · ${esc(r.ProduitID)} · ${num(r.Quantite)} unité(s)</p><p>${esc(r.Motif)}</p>${r.Statut==='À contrôler'?`<div class="actions">${button('Revendable · réintégrer','resell','primary','check')}${button('Non revendable','discard','danger')}</div>`:''}</div>`);
    for(const [id,resell] of [['#resell',true],['#discard',false]])listen(id,'click',()=>N.commit(()=>N.inspectReturn(s,r,resell,N.app.role),'Contrôle qualité enregistré.'));
  }
  Object.assign(N,{ dashboard,orders,stocks,transport,returns,orderForm,orderDetails,routeTable,deliveryDetails,listen,demoHeading });
})(globalThis.Nexa ||= {});
