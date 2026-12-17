const assert = require('node:assert/strict');
const {chromium}=require(process.env.NEXALOG_RUNTIME ? process.env.NEXALOG_RUNTIME+'/playwright':'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.NEXALOG_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
   const p=await b.newPage({viewport:{width:1440,height:900},offline:true});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
     Object.defineProperty(navigator,'webdriver',{get:()=>false});
     const draw=CanvasRenderingContext2D.prototype.drawImage;
     window.framesDepot=0;
     CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
       if(this.canvas.matches('.depot-scene') && image instanceof HTMLCanvasElement && image.width===1983) {
         window.framesDepot++;
       }
       return draw.call(this,image,...args);
     };
   });
   await p.goto(pathToFileURL(path.resolve('index.html')).href);
   await p.waitForFunction(()=>framesDepot>10);
   console.log('Rendu actif',await p.evaluate(()=>framesDepot));
   async function stopped() {
     await p.waitForTimeout(600);
     const n=await p.evaluate(()=>framesDepot);
     await p.waitForTimeout(600);
     assert.equal(await p.evaluate(()=>framesDepot),n);
     return n;
   }
   await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
   const offscreen=await stopped();
   await p.evaluate(()=>window.scrollTo(0,0));
   await p.waitForFunction(n=>framesDepot>n+3,offscreen);
   await p.evaluate(()=>Nexa.motion.setReducedPref(true));
   const reduced=await stopped();
   await p.evaluate(()=>Nexa.motion.setReducedPref(false));
   await p.waitForFunction(n=>framesDepot>n+3,reduced);
   await p.evaluate(()=>{location.hash='stocks'});
   await p.waitForSelector('#stock-table');
   const away=await stopped();
   await p.evaluate(()=>{location.hash='dashboard'});
   await p.waitForFunction(n=>framesDepot>n+3,away);
   assert.equal(await p.locator('.depot-scene').count(),1);
   assert.deepEqual(errors,[]);
   console.log('Pause, reprise, mode réduit et navigation PASS');
 }finally{await b.close()}
})();
