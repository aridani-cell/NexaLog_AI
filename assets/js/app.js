(function (N) {
  'use strict';
  const app={ state:null, host:document.getElementById('main'), page:'dashboard', role:'Pilotage', saving:false, storage:true, collapsed:false, theme:'light' };
  const sidebar=document.getElementById('sidebar'), toolbar=document.getElementById('toolbar'), dialog=document.getElementById('dialog'), content=document.getElementById('dialog-content'), toast=document.getElementById('toast');
  const pages={dashboard:N.dashboard,commandes:N.orders,stocks:N.stocks,transport:N.transport,retours:N.returns,intelligence:N.intelligence,exports:N.exportsView,...N.dossierViews};
  const names=[...N.modules,...N.sections];
  let timer, returnFocus, writeQueue=Promise.resolve();
  function prefsGet(key) { try { return localStorage.getItem(`nexalog-${key}`); } catch { return null; } }
  function prefsSet(key,value) { try { localStorage.setItem(`nexalog-${key}`,value); } catch { /* La session reste utilisable. */ } }
  function flash(message,error=false) { clearTimeout(timer);toast.textContent=message;toast.className=`visible${error?' error':''}`;timer=setTimeout(()=>toast.className='',5200); }
  function guard(fn) { return async (...args)=>{try{ return await fn(...args); }catch(error){ flash(error.message||String(error),true); }}; }
  function modal(title, body) {
    content.innerHTML=`<div class="dialog-head"><h2 id="modal-title">${N.esc(title)}</h2><button type="button" class="icon-btn" aria-label="Fermer">${N.icon('close')}</button></div><div class="dialog-body">${body}</div>`;
    content.querySelector('.dialog-head button').onclick=closeModal;
    if (!dialog.open) { returnFocus=document.activeElement;dialog.showModal(); }
    dialog.setAttribute('aria-labelledby','modal-title');
    content.querySelector('input:not([hidden]),select,.dialog-head button')?.focus();
  }
  function closeModal(){ if(dialog.open)dialog.close(); }
  dialog.addEventListener('close',()=>{ if(returnFocus?.isConnected)returnFocus.focus(); });
  dialog.addEventListener('click',(e)=>{ if(e.target===dialog)closeModal(); });
  function confirm(title,desc,yes){modal(title,`<div class="form-layout"><p>${N.esc(desc)}</p><div class="actions">${N.button('Confirmer','modal-yes','primary')}${N.button('Revenir','modal-no')}</div></div>`);document.getElementById('modal-yes').onclick=guard(yes);document.getElementById('modal-no').onclick=closeModal;}
  function persist() {
    if(!app.storage)return Promise.resolve(false);
    const next=app.state;
    writeQueue=writeQueue.catch(()=>{}).then(()=>N.storage('save',next));
    return writeQueue.then(()=>true).catch(()=>{flash('Échec de l’enregistrement navigateur. Exportez une sauvegarde JSON.',true);return false;});
  }
  async function commit(change,message){
    if(app.saving)return;
    app.saving=true;
    try{
      change();N.syncCalendar(app.state);const saved=await persist();closeModal();render();
      if(saved)flash(message);else flash(`${message} Session volatile. Utilisez la sauvegarde JSON.`,true);
    }finally{app.saving=false;}
  }
  function navigate(page){
    if(!Object.hasOwn(pages,page))page='dashboard';
    closeModal();
    if(location.hash === `#${page}`){app.page=page;render();}else location.hash=page;
  }
  function search(){
    modal('Recherche NexaLog AI',`<label class="field">Écran, référence ou commande<input type="search" id="search-all" placeholder="Rechercher…" autocomplete="off"></label><div id="search-results" class="search-results"></div>`);
    const input=document.getElementById('search-all'), host=document.getElementById('search-results');input.focus();
    const normalize=(s)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
    function show(){const value=normalize(input.value.trim());
      const matches=names.filter(([,label])=>normalize(label).includes(value)).slice(0,5);
      const orders=value.length>=3?[...app.state.tables.Fact_Commandes].reverse().filter((o)=>normalize(o.CommandeID).includes(value)).slice(0,4):[];
      const products=value.length>=3?app.state.tables.Dim_Produit.filter((p)=>normalize(`${p.ProduitID} ${p.Produit}`).includes(value)).slice(0,3):[];
      host.innerHTML=matches.map(([id,label])=>N.link(label,`#${id}`,'',names.find((r)=>r[0]===id)[2])).join('')+orders.map((o)=>`<button type="button" class="btn" data-order="${o.CommandeID}">${N.esc(o.CommandeID)} · ${N.esc(o.Statut)}</button>`).join('')+products.map((p)=>`<button type="button" class="btn" data-product="${p.ProduitID}">${N.esc(p.ProduitID)} · ${N.esc(p.Produit)}</button>`).join('') || '<p class="fine">Aucun résultat.</p>';
      host.querySelectorAll('[data-order]').forEach((b)=>b.onclick=guard(()=>N.orderDetails(b.dataset.order)));
      host.querySelectorAll('[data-product]').forEach((b)=>b.onclick=()=>{closeModal();navigate('stocks');const find=()=>{const s=document.querySelector('#stock-table input');if(s){s.value=b.dataset.product;s.dispatchEvent(new Event('input',{bubbles:true}));}};if(app.page==='stocks')find();else window.addEventListener('hashchange',find,{once:true});});
      host.querySelectorAll('a').forEach((a)=>a.onclick=closeModal);
    }input.oninput=show;show();
  }
  function notices(){
    const s=app.state;
    const stock=s.tables.Fact_Stocks.filter((o)=>N.available(o)<o.Seuil);
    const late=s.tables.Fact_Livraisons.filter((l)=>l.Statut==='En transit'&&N.stamp(l.PromisLe)<N.stamp(s.horloge));
    const anomaly=N.anomalies(s.tables.Fact_Inventaires).points.filter((r)=>r.alerte&&r.gravite==='Critique'&&!s.alertes[r.InventaireID]);
    modal('Notifications',`<div class="notifications"><article><h3>${N.icon('box')} ${N.num(stock.length)} références-site sous seuil</h3><p class="fine">Contrôlez les quantités disponibles et déclenchez un réapprovisionnement.</p>${N.link('Ouvrir les stocks','#stocks','ghost')}</article><article><h3>${N.icon('truck')} ${N.num(late.length)} expéditions ouvertes hors délai</h3>${N.link('Ouvrir le suivi','#transport','ghost')}</article><article><h3>${N.icon('alert')} ${N.num(anomaly.length)} anomalies critiques à examiner</h3>${N.link('Ouvrir le centre IA','#intelligence','ghost')}</article></div>`);
    content.querySelectorAll('a').forEach((a)=>a.onclick=closeModal);
  }
  function profile(){
    const roles=['Pilotage','Gestion ERP','Magasinier WMS','Transport TMS','Qualité données','Administrateur'];
    modal('Profil de simulation',`<form id="profile" class="form-layout">${N.field('Rôle affiché et journalisé',N.select('role',roles.map((r)=>N.option(r,r,r===app.role)).join('')))}<p class="fine">Ce choix attribue les écritures à un rôle fictif. Tous les modules restent accessibles dans le navigateur.</p><div><button type="submit" class="btn primary">Enregistrer le rôle</button></div></form>`);
    document.getElementById('profile').onsubmit=(e)=>{e.preventDefault();app.role=e.target.role.value;prefsSet('role',app.role);closeModal();render();};
  }
  function frame(){
    const item=names.find((entry)=>entry[0]===app.page);
    const nav=(list)=>list.map(([id,label,symbol])=>`<a class="nav-link${app.page===id?' active':''}" href="#${id}" title="${N.esc(label)}"${app.page===id?' aria-current="page"':''}>${N.icon(symbol)}<span>${N.esc(label)}</span></a>`).join('');
    sidebar.innerHTML=`<a class="brand" href="#dashboard" aria-label="NexaLog AI, tableau de bord"><img src="assets/icons/nexa.svg" alt=""><div><strong>NexaLog <span>AI</span></strong><small>NexaShop</small></div></a><nav aria-label="Navigation principale"><div class="nav-title">Espace opérationnel</div><div class="nav-group">${nav(N.modules)}</div><div class="nav-title">Dossier du projet</div><div class="nav-group">${nav(N.sections)}</div></nav><div class="footnote"><span class="status-dot"></span><div><strong>Mode local</strong><small>${app.storage?'Données fictives':'Session volatile'}</small></div></div>`;
    toolbar.innerHTML=`<div><button class="icon-btn" type="button" id="toggle-sidebar" aria-label="${app.collapsed?'Développer':'Réduire'} le menu" aria-pressed="${app.collapsed}">${N.icon('panel','sm')}</button><div class="crumb">${N.esc(N.modules.some(([k])=>k===app.page)?'Espace opérationnel':'Dossier du projet')} ${N.icon('chevron','sm')} <strong>${N.esc(item?.[1]||'Tableau de bord')}</strong></div></div><div><button class="search" type="button" id="open-search" aria-label="Ouvrir la recherche">${N.icon('search','sm')}<span>Rechercher dans NexaLog</span><kbd>Ctrl K</kbd></button><button class="icon-btn" type="button" id="theme" aria-label="${app.theme==='dark'?'Activer le mode clair':'Activer le mode sombre'}">${N.icon(app.theme==='dark'?'sun':'moon','sm')}</button><button class="icon-btn" type="button" id="notif" aria-label="Notifications">${N.icon('bell','sm')}<i class="dot"></i></button><div class="avatar-wrap"><button class="avatar" type="button" id="profile-button" aria-label="Profil simulé">NX</button><span><strong>NexaShop</strong><small>${N.esc(app.role)}</small></span></div></div>`;
    document.getElementById('toggle-sidebar').onclick=()=>{app.collapsed=!app.collapsed;document.documentElement.classList.toggle('collapsed',app.collapsed);prefsSet('collapsed',String(app.collapsed));frame();document.getElementById('toggle-sidebar').focus();};
    document.getElementById('theme').onclick=()=>{app.theme=app.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=app.theme;prefsSet('theme',app.theme);render();document.getElementById('theme').focus();};
    document.getElementById('open-search').onclick=search;document.getElementById('notif').onclick=notices;document.getElementById('profile-button').onclick=profile;
  }
  function render(){
    if(!app.state)return;
    N.clearCharts();frame();
    try { pages[app.page](); } catch(error) { app.host.innerHTML=`<section class="panel pad fatal"><h1>Écran indisponible</h1><p class="sub">${N.esc(error.message)}</p>${N.link('Retour au tableau de bord','#dashboard','primary')}</section>`;console.error(error); }
  }
  function route(){const page=location.hash.slice(1);if(page==='main')return;app.page=Object.hasOwn(pages,page)?page:'dashboard';closeModal();render();app.host.focus({preventScroll:true});window.scrollTo(0,0);}
  async function boot(){
    app.theme=prefsGet('theme')==='dark'?'dark':'light';app.role=prefsGet('role')||app.role;app.collapsed=prefsGet('collapsed')==='true';
    document.documentElement.dataset.theme=app.theme;document.documentElement.classList.toggle('collapsed',app.collapsed);
    try{app.state=await N.storage('load');}catch{app.storage=false;}
    if(!app.state){ app.state=N.generate();if(app.storage)await persist(); }
    route();if(!app.storage)flash('Stockage navigateur indisponible. Utilisez les sauvegardes JSON.',true);
    window.addEventListener('hashchange',route);
    document.addEventListener('keydown',(e)=>{
      if(e.key==='Escape'&&dialog.open){e.preventDefault();closeModal();return;}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search();}
    },true);
  }
  Object.assign(N,{app,flash,guard,modal,closeModal,confirm,persist,commit,navigate,render});
  boot().catch((e)=>{app.host.innerHTML=`<section class="panel pad fatal"><h1>Impossible de charger NexaLog AI</h1><p>${N.esc(e.message)}</p></section>`;console.error(e);});
})(globalThis.Nexa ||= {});
