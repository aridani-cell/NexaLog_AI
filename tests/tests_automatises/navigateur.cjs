const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '../..');
const { chromium } = process.env.NEXALOG_RUNTIME ? require(path.join(process.env.NEXALOG_RUNTIME, 'playwright')) : require('playwright');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const target = pathToFileURL(path.join(root, 'index.html')).href;
const out = process.env.NEXALOG_TEST_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'nexalog-qa-'));
fs.mkdirSync(out, { recursive: true });

const variants = {
  dashboard: 'Tableau de bord',
  commandes: 'Commandes',
  stocks: 'Stocks',
  transport: 'Transport',
  retours: 'Retours',
  intelligence: 'Centre IA',
  exports: 'Données & exports',
  besoin: 'Accueil et besoin',
  agile: 'Méthode Agile',
  fonctionnel: 'Spécifications fonctionnelles',
  'ia-projet': 'Fonctionnalités intelligentes (IA)',
  technique: 'Spécifications techniques',
  architecture: 'Architecture du SI',
  donnees: 'Base de données',
  demo: 'Démonstrateur',
  kpi: 'KPI et Power BI',
  bilan: 'Bilan',
};

const docPages = new Set(['besoin', 'agile', 'fonctionnel', 'ia-projet', 'technique', 'architecture', 'donnees', 'demo', 'kpi', 'bilan']);

async function suite() {
  const browser = await chromium.launch({
    headless: true,
    downloadsPath: out,
    executablePath: process.env.NEXALOG_CHROME || (fs.existsSync(chrome) ? chrome : undefined),
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
    const external = [];
    await context.route(/^https?:\/\//, (route) => { external.push(route.request().url()); return route.abort(); });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (error) => errors.push(error.message));
    p.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

    await p.goto(target);
    await p.locator('.crumb strong', { hasText: 'Tableau de bord' }).waitFor({ timeout: 8000 }).catch(async (error) => {
      console.error({ url: p.url(), body: (await p.locator('body').innerText()).slice(0, 1200), errors });
      throw error;
    });
    assert.ok(p.url().startsWith('file:'));
    assert.match(await p.locator('main h1').innerText(), /livraisons arrivent à l’heure|Tout est dans les temps/);
    assert.ok(await p.locator('#dash-chart').isVisible());
    assert.equal(await p.evaluate(() => Nexa.app.storage), true);
    await p.locator('.section-toc a').first().waitFor();
    await p.screenshot({ path: path.join(out, 'tableau-de-bord.png'), fullPage: true });
    await p.screenshot({ path: path.join(out, 'tableau-soutenance.png') });

    await p.locator('#vip-globe-canvas').evaluate((globe) => { window.testGlobe = globe; });
    await p.locator('.geo-stage').hover({ position: { x: 110, y: 120 } });
    await p.mouse.wheel(0, 220);
    await p.waitForFunction(() => scrollY > 100);
    assert.ok(await p.locator('#toolbar').evaluate((el) => Math.abs(el.getBoundingClientRect().top) < 1));

    const commandsJump = p.getByRole('navigation', { name: 'Sur cette page' }).getByRole('link', { name: 'Commandes récentes' });
    await commandsJump.click();
    assert.equal(await p.evaluate(() => location.hash), '#dashboard');
    await p.waitForFunction(() => document.querySelector('#dash-table').getBoundingClientRect().top < innerHeight * 0.65);
    assert.equal(await commandsJump.getAttribute('aria-current'), 'location');
    assert.match(await p.evaluate(() => document.activeElement.textContent), /Commandes récentes/);

    await p.locator('#back-to-top').click();
    await p.waitForFunction(() => scrollY === 0);
    await p.locator('[data-metric=otd]').click();
    assert.equal(await p.locator('[data-metric=otd]').getAttribute('aria-pressed'), 'true');
    assert.equal(await p.evaluate(() => window.testGlobe === document.getElementById('vip-globe-canvas')), true);
    console.log('T25 · Défilement sur le globe, barre fixe, accès à une section sans polluer le hash, retour en haut et graphique sans remontage du globe.');

    async function go(page) {
      if (await p.evaluate(() => matchMedia('(max-width: 899px)').matches)) await p.locator('#mobile-more').click();
      await p.locator(`#sidebar nav a[href="#${page}"]`).click();
      if (docPages.has(page)) {
        await p.getByRole('heading', { name: variants[page], exact: true, level: 1 }).waitFor();
      } else {
        await p.locator('.crumb strong', { hasText: variants[page] }).waitFor();
        await p.locator('main h1').waitFor();
      }
    }

    for (const key of Object.keys(variants)) await go(key);
    console.log('T22 · 17 écrans en file:// hors connexion, Chart.js actif.');

    await go('commandes');
    await p.locator('#new-order').click();
    await p.locator('#compare-order').click();
    await p.locator('#order-form select[name=chosen]').waitFor();
    await p.locator('#confirm-order').click();
    await p.getByRole('status').filter({ hasText: 'Commande confirmée' }).waitFor();
    const id = await p.evaluate(() => Nexa.app.state.tables.Fact_Commandes.at(-1).CommandeID);
    await p.reload();
    await p.locator('.crumb strong', { hasText: 'Commandes' }).waitFor();
    assert.equal(await p.evaluate(() => Nexa.app.state.tables.Fact_Commandes.at(-1).Statut), 'Confirmée');

    await p.getByRole('button', { name: id, exact: true }).click();
    await p.locator('#prepare-order').click();
    await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    await p.getByRole('button', { name: id, exact: true }).click();
    await p.locator('#ship-order').click();
    await p.getByRole('button', { name: 'Expédier et générer le suivi' }).click();
    await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    await p.getByRole('button', { name: id, exact: true }).click();
    await p.locator('#track-order').click();
    await p.locator('#deliver-form input').fill('100');
    await p.getByRole('button', { name: 'Enregistrer la livraison' }).click();
    await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    assert.equal(await p.evaluate(() => Nexa.app.state.tables.Fact_Livraisons.at(-1).ATemps), 0);
    console.log('T01/T05/T06/T14 · Saisie, liste, réservation, persistance après actualisation, tiroir, expédition et retard.');

    await go('stocks');
    await p.locator('#scan-stock').click();
    await p.locator('#scan-form input').fill('DEMO000000001');
    await p.getByRole('button', { name: 'Lire le code' }).click();
    await p.locator('#scan-next').click();
    await p.locator('.crumb strong', { hasText: 'Stocks' }).waitFor();
    assert.equal(await p.locator('#stock-table input[type="search"]').inputValue(), 'SKU-001');
    await p.locator('#movement-tab').click();
    await p.getByRole('columnheader', { name: 'Mouvement' }).waitFor();
    await p.locator('#stock-tab').click();
    await p.locator('#stock-table [data-sort=Physique]').click();
    assert.equal(await p.locator('#stock-table [data-sort=Physique]').locator('..').getAttribute('aria-sort'), 'ascending');
    console.log('T23 · Code fictif lu, filtres, tri et changement de registre.');

    await go('intelligence');
    await p.locator('[data-ai=optimizer]').click();
    assert.ok(await p.locator('#opt-results table').isVisible());
    await p.locator('[data-ai=anomaly]').click();
    await p.locator('#an-table tbody button').first().click();
    await p.locator('#an-review textarea').fill('Contrôle de la simulation via navigateur.');
    await p.getByRole('button', { name: 'Journaliser la revue' }).click();
    await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    assert.equal(await p.evaluate(() => Object.keys(Nexa.app.state.alertes).length), 1);

    await go('exports');
    await p.locator('#validate-data').click();
    await p.getByRole('heading', { name: 'Contrôle qualité', exact: true }).waitFor();
    const download = p.waitForEvent('download');
    await p.locator('#export-xlsx').click();
    const file = await download;
    assert.equal(file.suggestedFilename(), 'NexaLog_AI_Donnees.xlsx');
    assert.equal(await file.failure(), null);
    const XLSX = require('../../assets/vendor/xlsx.full.min.js');
    const book = XLSX.read(fs.readFileSync(await file.path()), {type:'buffer'});
    const orders = XLSX.utils.sheet_to_json(book.Sheets.Fact_Commandes);
    const defects = XLSX.utils.sheet_to_json(book.Sheets.Defauts_Injectes);
    assert.equal(orders.length, 5001 + defects.filter(d => d.Type === 'Doublon exact').length);
    assert.equal(new Set(orders.map(o => o.CommandeID)).size, 5001);
    assert.equal(orders[5000].CommandeID, id);
    const csv = p.waitForEvent('download');
    await p.click('#export-csv');
    const table = await csv;
    const lines = fs.readFileSync(await table.path(), 'utf8').trim().split(/\r?\n/);
    const sheet = book.Sheets[table.suggestedFilename().replace(/\.csv$/, '')];
    assert.equal(lines.length, XLSX.utils.sheet_to_json(sheet).length + 1);
    assert.ok(lines[0].includes(sheet.A1.v));

    const backup = p.waitForEvent('download');
    await p.locator('#backup').click();
    const json = await backup;
    const saved = path.join(out, 'sauvegarde.json');
    await json.saveAs(saved);
    await p.locator('#reset').click();
    await p.locator('#modal-yes').click();
    await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    assert.equal(await p.evaluate(() => Nexa.app.state.tables.Fact_Commandes.length), 5000);
    await p.locator('#restore-file').setInputFiles(saved);
    await p.locator('#modal-yes').waitFor();
    await p.locator('#modal-yes').click();
    await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    assert.equal(await p.evaluate(() => Nexa.app.state.tables.Fact_Commandes.length), 5001);
    console.log('T11/T14/T19 · Décision d’alerte, export XLSX, sauvegarde, réinitialisation et restauration JSON.');

    await go('agile');
    await p.locator('[data-card=US01] select').selectOption('En cours');
    await p.locator('[data-card=US01]').waitFor();
    assert.equal(await p.evaluate(() => Nexa.agileStatus(Nexa.app.state, 'US01')), 'En cours');

    assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark');
    await p.locator('#theme').click();
    assert.equal(await p.locator('html').getAttribute('data-theme'), 'light');
    await p.locator('#theme').click();
    assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark');
    await p.locator('#open-search').click();
    await p.locator('#search-all').fill(id);
    assert.ok(await p.locator('[data-order]').isVisible());
    await p.keyboard.press('Escape');
    await p.locator('#notif').click();
    await p.getByRole('heading', { name: 'Notifications', exact: true }).waitFor();
    await p.keyboard.press('Escape');

    await p.setViewportSize({ width: 390, height: 844 });
    await go('dashboard');
    assert.equal(await p.locator('#sidebar').evaluate((el) => el.inert), true);
    await p.locator('#mobile-more').click();
    await p.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Tableau de bord', exact: true }).waitFor();
    assert.equal(await p.locator('#mobile-more').getAttribute('aria-expanded'), 'true');
    await p.screenshot({ path: path.join(out, 'menu-mobile.png'), animations: 'disabled' });
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#mobile-more').getAttribute('aria-expanded'), 'false');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'mobile-more');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.screenshot({ path: path.join(out, 'tableau-mobile.png'), fullPage: true });

    const quiet = await context.newPage();
    await quiet.emulateMedia({ reducedMotion: 'reduce' });
    await quiet.goto(`${target}#fonctionnel/regles-de-gestion`);
    await quiet.getByRole('heading', { name: 'Spécifications fonctionnelles', exact: true, level: 1 }).waitFor();
    const rules = quiet.getByRole('navigation', { name: 'Sur cette page' }).getByRole('link', { name: 'Règles de gestion', exact: true });
    await quiet.waitForFunction(() => document.activeElement.textContent === 'Règles de gestion');
    assert.equal(await rules.getAttribute('aria-current'), 'location');
    assert.equal(await quiet.evaluate(() => document.getElementById('main').getAnimations({ subtree: true }).length), 0);
    await quiet.close();
    console.log('T25 · Menu mobile au clavier, ancre ouverte directement et préférence de mouvement réduit.');

    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log('T21/T22 · Kanban, mode sombre, recherche, notifications, mobile 390 px. Aucune erreur console.');
    console.log(`Captures de contrôle : ${out}`);
  } finally {
    await browser.close();
  }
}

suite().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
