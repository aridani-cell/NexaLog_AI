const assert = require('node:assert/strict');
const { chromium } = require(process.env.NEXALOG_RUNTIME ? process.env.NEXALOG_RUNTIME + '/playwright' : 'playwright');
const url = require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
const errors = [];
const routes = 'dashboard commandes stocks transport retours intelligence exports besoin agile fonctionnel ia-projet technique architecture donnees demo kpi bilan'.split(' ');

(async () => {
  const browser = await chromium.launch({ executablePath:process.env.NEXALOG_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const open = async (init) => {
      const p = await browser.newPage({offline:true, viewport:{width:1440,height:960}});
      p.setDefaultTimeout(9000);
      p.on('pageerror', e => errors.push(e.message));
      p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      if (init) await p.addInitScript(init);
      await p.goto(url);
      await p.waitForSelector('.board-slot');
      return p;
    };
    const p = await open();
    const kpis = () => p.locator('.board-digits').allTextContents();
    console.log('Référence', await kpis());
    assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
    for (const [width,height] of [[1440,960],[390,844]]) {
      await p.setViewportSize({width,height});
      for (const theme of ['dark','light']) {
        if (await p.locator('html').getAttribute('data-theme') !== theme) await p.click('#theme');
        await p.waitForTimeout(350);
        await p.screenshot({path:'tests/preuves/nebula/apres-'+width+'-'+theme+'.png'});
      }
    }
    await p.reload();
    await p.waitForSelector('.board-slot');
    assert.equal(await p.locator('html').getAttribute('data-theme'),'light');
    await p.click('#theme');
    for (const width of [360,390,768,1024,1280,1440,1536,1920]) {
      await p.setViewportSize({width,height:width > 1280 ? 1000 : 740});
      await p.waitForTimeout(180);
      const layout = await p.evaluate(() => ({
        overflow:document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cards:[...document.querySelectorAll('.board-slot')].every(e => e.scrollWidth <= e.clientWidth + 1),
        cols:getComputedStyle(document.querySelector('.departure-board')).gridTemplateColumns.split(' ').length,
      }));
      console.log(width,layout);
      if (layout.overflow > 0 || !layout.cards) errors.push('Largeur '+width);
    }
    await p.click('#toggle-sidebar');
    assert.equal(await p.evaluate(() => Nexa.app.collapsed),true);
    await p.click('#toggle-sidebar');
    await p.keyboard.press('Control+k');
    await p.fill('#search-all','SKU-001');
    await p.waitForSelector('[data-product]');
    await p.locator('[data-product]').first().click();
    await p.waitForSelector('#stock-table');
    assert.equal(await p.inputValue('#stock-table input[type="search"]'),'SKU-001');
    await p.goBack();
    await p.waitForSelector('.board-slot');
    await p.goForward();
    await p.waitForSelector('#stock-table');
    await p.goBack();
    await p.waitForSelector('.board-slot');
    const filter = (start,end,warehouse) => p.evaluate(([start,end,warehouse])=>{
      const f = document.getElementById('dash-filters');
      for (const [key,value] of Object.entries({start,end,warehouse})) f.elements[key].value = value;
      f.requestSubmit();
    },[start,end,warehouse]);
    const before = await kpis();
    await filter('2026-02-01','2025-01-01','');
    assert.deepEqual(await kpis(),before);
    await filter('2030-01-01','2030-01-31','');
    await p.waitForSelector('.chart-empty');
    await filter('2025-01-01','2025-01-31','WH-CAS');
    console.log('Casablanca janvier',await kpis());
    assert.equal((await kpis())[0],await p.evaluate(()=>Nexa.num(Nexa.measure(Nexa.app.state,{warehouse:'WH-CAS',from:20250101,to:20250131}).orders)));
    await filter('','','');
    assert.deepEqual(await kpis(),before);
    await p.click('#globe-mode-ma');
    await p.click('#globe-mode-earth');
    console.log('WebGL', await p.evaluate(()=>Nexa.GL.supported()));
    if (await p.evaluate(()=>Nexa.GL.supported())) {
      await p.evaluate(()=>document.querySelector('#vip-globe-canvas').dispatchEvent(new Event('webglcontextlost')));
      await p.waitForSelector('.scene-status');
      await p.click('#globe-mode-ma');
    }
    for (const width of [360,1280]) {
      await p.setViewportSize({width,height:800});
      for (const route of [...routes.slice(1),'dashboard']) {
        await p.evaluate(r => { location.hash = r; },route);
        await p.waitForFunction(r => Nexa.app.page === r && document.querySelector('main h1'),route);
        const check = await p.evaluate(()=>[document.documentElement.scrollWidth-document.documentElement.clientWidth,Object.values(Chart.instances).filter(c=>!c.canvas?.isConnected).length]);
        if (check.some(v=>v>0)) errors.push([width,route,check]);
      }
      console.log('Routes',width,errors);
    }
    const totals = await p.evaluate(() => {
      const form = document.getElementById('dash-filters');
      const dates = [];
      for (let i=0; i<20; i++) {
        form.elements.warehouse.value = i%2 ? '' : 'WH-CAS';
        const start = performance.now();
        form.requestSubmit();
        dates.push(performance.now()-start);
      }
      return [dates.sort((a,b)=>a-b)[10],Object.keys(Chart.instances).length];
    });
    console.log('20 filtres, médiane synchrone (ms), instances Chart', totals);
    assert.equal(totals[1],1);
    assert.deepEqual(await kpis(),before);
    await p.close();
    const quiet = await open(() => {
      Object.defineProperty(window,'localStorage',{get(){throw Error('Stockage indisponible')}});
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {return type.includes('webgl') ? null : get.call(this,type,...args)};
    });
    await quiet.waitForSelector('.scene-status');
    await quiet.click('#globe-mode-ma');
    assert.equal(await quiet.locator('html').getAttribute('data-theme'),'dark');
    await quiet.close();
    // Profil de test isolé, l’application de production garde la protection webdriver.
    const touch = await browser.newPage({offline:true, viewport:{width:720,height:480}, deviceScaleFactor:2, hasTouch:true});
    await touch.goto(url);
    await touch.tap('#dash-new');
    await touch.waitForSelector('#order-form');
    assert.ok(await touch.locator('#dialog').evaluate(el => el.scrollWidth <= el.clientWidth));
    await touch.keyboard.press('Escape');
    await touch.tap('#mobile-more');
    await touch.waitForSelector('#sidebar .nav-link.active');
    await touch.keyboard.press('Escape');
    await touch.close();
    const active = await open(()=>Object.defineProperty(navigator,'webdriver',{get:()=>false}));
    await active.waitForTimeout(1200);
    const intervals = await active.evaluate(async () => {
      const stamps = [];
      for (let i=0; i<31; i++) stamps.push(await new Promise(requestAnimationFrame));
      return stamps.slice(1).map((v,i)=>Math.round(v-stamps[i])).sort((a,b)=>a-b);
    });
    console.log('Intervalle médian RAF (ms)',intervals[15]);
    const card = active.locator('.board-slot').first();
    await card.hover({position:{x:24,y:24}});
    await active.waitForTimeout(250);
    const effects = await card.evaluate(el => [getComputedStyle(document.body,'::before').animationName,getComputedStyle(el).transform,getComputedStyle(el).getPropertyValue('--mx'),el.className]);
    console.log('Animation',effects);
    assert.equal(effects[0],'nebulaDrift');
    assert.match(effects[1],/matrix3d/);
    assert.match(effects[3],/card-enter/);
    assert.deepEqual(await active.locator('.board-digits').allTextContents(),before);
    await active.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    await active.waitForSelector('.section-enter');
    await active.evaluate(()=>Nexa.motion.setReducedPref(true));
    assert.equal(await active.evaluate(()=>Nexa.motion.enabled()),false);
    await active.evaluate(()=>Nexa.motion.setReducedPref(false));
    await active.emulateMedia({reducedMotion:'reduce'});
    await active.waitForFunction(()=>document.documentElement.dataset.reduceMotion === 'true');
    assert.equal(await active.evaluate(()=>getComputedStyle(document.body,'::before').animationName),'none');
    assert.deepEqual(errors,[]);
    console.log('Nebula PASS');
  } finally { await browser.close(); }
})();

