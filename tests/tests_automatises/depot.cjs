const assert = require('node:assert/strict');
const {chromium}=require(process.env.NEXALOG_RUNTIME ? process.env.NEXALOG_RUNTIME+'/playwright':'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const out='tests/preuves/depot/';
fs.mkdirSync(out,{recursive:true});
const url=pathToFileURL(path.resolve('index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.NEXALOG_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const p=await b.newPage({viewport:{width:1440,height:900},offline:true});
 const errors=[];
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto(url);
 const c=p.locator('.depot-scene');
 await c.waitFor();
 await p.waitForFunction(()=>document.querySelector('.depot-scene').width!==300);
 for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844]]){
   await p.setViewportSize({width,height});
   await p.waitForTimeout(200);
   console.log(width, await c.evaluate(el=>[el.width,el.height,el.clientWidth,el.clientHeight,devicePixelRatio]),errors);
   await p.waitForFunction(()=>{ const el=document.querySelector('.depot-scene'),dpr=Math.min(devicePixelRatio,2);return Math.abs(el.width-el.clientWidth*dpr)<2 && Math.abs(el.height-el.clientHeight*dpr)<2; });
   await p.locator('.depot-hero').screenshot({path:out+width+'.png'});
 }
 await p.setViewportSize({width:1440,height:900});
 for (const mode of ['morning','day','night','evening']) {
   await p.click('#profile-button');
   await p.selectOption('[name=depotLight]',mode);
   await p.click('#profile button[type=submit]');
   await p.waitForTimeout(200);
   assert.equal(await p.evaluate(()=>localStorage.getItem('nexalog-depot-light')),mode);
   await c.screenshot({path:out+mode+'.png'});
 }
 console.log('6 formats et 4 ambiances',errors);
 const go=async route=>{
   await p.evaluate(r=>{location.hash=r},route);
   await p.waitForFunction(r=>Nexa.app.page===r,route);
 };
 async function check(action){
   await go('dashboard');
   await p.waitForFunction(a=>document.querySelector('.depot-hero .heading-kicker')?.textContent.includes(a),action);
   await p.waitForTimeout(200);
   console.log(action);
 }
 await p.click('#dash-new');
 await p.click('#compare-order');
 await p.waitForSelector('#order-form select[name=chosen]');
 await p.click('#confirm-order');
 await p.waitForFunction(()=>!Nexa.app.saving&&!document.querySelector('dialog[open]'));
 await check('Commande confirmée');
 const id=await p.evaluate(()=>Nexa.app.state.tables.Fact_Commandes.at(-1).CommandeID);
 for (const [btn,action] of [['prepare-order','Préparation en cours'],['ship-order','Expédition créée'],['track-order','Livraison enregistrée']]) {
   await go('commandes');
   await p.getByRole('button',{name:id,exact:true}).click();
   await p.click('#'+btn);
   if (btn==='ship-order') await p.getByRole('button',{name:'Expédier et générer le suivi'}).click();
   if (btn==='track-order') {
     await p.fill('#deliver-form input','40');
     await p.getByRole('button',{name:'Enregistrer la livraison'}).click();
   }
   await p.waitForFunction(()=>!Nexa.app.saving&&!document.querySelector('dialog[open]'));
   await check(action);
   await c.screenshot({path:out+btn+'.png'});
 }
 await go('stocks');
 await p.click('#new-stock');
 await p.selectOption('#stock-form select[name=type]','Réception');
 await p.click('#stock-form button[type=submit]');
 await p.waitForFunction(()=>!Nexa.app.saving&&!document.querySelector('dialog[open]'));
 await check('Réception de stock');
 await c.screenshot({path:out+'reception.png'});
 assert.deepEqual(errors,[]);
 console.log('Dépôt PASS');
 }finally{await b.close()}
})();
