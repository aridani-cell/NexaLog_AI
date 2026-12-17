(function (N) {
  'use strict';

  const {
    esc, icon, num, dec, pct, amount, button, link, heading, chartPanel, ruledStrip,
    pill, badge, cellTable, html, cardHead, interactiveTable, humanDate,
    field, input, select, option, warehouseOptions, productOptions, rowButton, copyId, line, plot,
  } = N;

  const q = (s) => document.querySelector(s);
  const listen = (s, event, cb) => q(s)?.addEventListener(event, N.guard(cb));
  const demoHeading = (title, desc, extra = '', kicker = 'Espace opérationnel') => heading(title, desc, extra, kicker);

  const orderCols = [
    { key: 'CommandeID', title: 'Commande', format: (o) => copyId(o.CommandeID) },
    { key: 'CreeLe', title: 'Date', format: (o) => esc(humanDate(o.CreeLe)) },
    { key: 'ClientID', title: 'Client' },
    { key: 'EntrepotID', title: 'Entrepôt', format: (o) => esc(o.EntrepotID || '—') },
    { key: 'MontantMAD', title: 'Montant', isNum: true, format: (o) => `<span class="num">${esc(amount(o.MontantMAD))}</span>` },
    { key: 'Statut', title: 'Statut', role: 'status', format: (o) => badge(o.Statut) },
  ];

  const dash = { w: '', start: '', end: '', metric: 'orders' };

  function splitBoardCells(text) {
    return [...String(text)].map((ch) => `<span class="board-cell" data-ch="${esc(ch)}"><span class="board-face">${esc(ch === ' ' ? '\u00a0' : ch)}</span></span>`).join('');
  }

  function formatBoardSlots(m) {
    const otdPct = m.otd == null ? '—' : num(m.otd * 100);
    const rupPct = m.rupture == null ? '—' : num(m.rupture * 100);
    const costVal = m.cost == null ? '—' : dec(m.cost);
    const gapOtd = m.otd == null ? '' : `${m.otd >= 0.97 ? '+' : ''}${num((m.otd - 0.97) * 100)}\u00a0pts`;
    const gapRup = m.rupture == null ? '' : `${m.rupture >= 0.03 ? '+' : ''}${num((m.rupture - 0.03) * 100)}\u00a0pts`;
    const gapCost = m.cost == null ? '' : `${m.cost >= 35 ? '+' : ''}${dec(m.cost - 35)}\u00a0MAD`;

    return [
      {
        key: 'orders',
        label: 'Commandes',
        rawNum: m.orders,
        digits: num(m.orders),
        unit: '',
        statusText: `${num(m.delivered)}\u00a0livrées`,
        statusCls: 'is-good',
        note: 'Périmètre saisi',
        jump: () => N.navigate('commandes'),
      },
      {
        key: 'otd',
        label: 'Livraisons à temps',
        rawNum: m.otd == null ? null : m.otd * 100,
        digits: otdPct,
        unit: '%',
        statusText: gapOtd || '—',
        statusCls: m.otd != null && m.otd >= 0.97 ? 'is-good' : 'is-warn',
        note: 'Objectif ≥ 97\u00a0%',
        jump: () => N.navigate('transport', { filter: { Ponctualite: 'En retard' } }),
      },
      {
        key: 'rupture',
        label: 'Taux de rupture',
        rawNum: m.rupture == null ? null : m.rupture * 100,
        digits: rupPct,
        unit: '%',
        statusText: gapRup || '—',
        statusCls: m.rupture != null && m.rupture <= 0.03 ? 'is-good' : 'is-crit',
        note: 'Objectif ≤ 3\u00a0%',
        jump: () => N.navigate('stocks', { filter: { Etat: 'Rupture' } }),
      },
      {
        key: 'cost',
        label: 'Coût par livraison',
        rawNum: m.cost,
        digits: costVal,
        unit: 'MAD',
        statusText: gapCost || '—',
        statusCls: m.cost != null && m.cost <= 35 ? 'is-good' : 'is-warn',
        note: 'Objectif ≤ 35\u00a0MAD',
        jump: () => N.navigate('transport'),
      },
    ];
  }

  /* Séries mensuelles déjà calculées pour le graphique d'activité. */
  function boardVisual(key, data, monthly) {
    if (key === 'otd') {
      if (data.otd == null) return '';
      const arc = 'M8 52 A44 44 0 0 1 96 52';
      return `<svg viewBox="0 0 104 60" fill="none" stroke="currentColor">
        <path d="${arc}" stroke="var(--line-strong)" stroke-width="10"/>
        <path d="${arc}" pathLength="100" stroke-dasharray="${data.otd * 100} 100" stroke-width="10"/>
        <path d="M2 52h13" stroke="var(--ink)" stroke-width="2" transform="rotate(174.6 52 52)"/>
        <path d="M52 52H16" stroke-width="5" stroke-linecap="round" transform="rotate(${data.otd * 180} 52 52)"/>
        <circle cx="52" cy="52" r="4" fill="currentColor"/></svg>`;
    }
    const values = monthly.map(m => m[key]);
    const valid = values.filter(Number.isFinite);
    if (valid.length < 2 || !data.orders) return '';
    const min = Math.min(...valid), range = Math.max(...valid) - min;
    let path = '', end;
    values.forEach((v, i) => {
      if (v == null) return;
      const x = 5 + i * 130 / (values.length - 1);
      const y = range ? 48 - (v - min) * 40 / range : 28;
      path += (values[i - 1] == null ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
      end = [x, y];
    });
    return `<svg viewBox="0 0 140 56" fill="none">
      <defs><linearGradient id="area-${key}" x2="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
      </linearGradient></defs>
      ${valid.length === values.length ? `<path d="${path}L135 56H5Z" fill="url(#area-${key})"/>` : ''}
      <path d="${path}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${end[0]}" cy="${end[1]}" r="4" fill="currentColor"/></svg>`;
  }

  function updateBoardDOM(boardEl, stickyEl, slots, prevDigits, introRoll = false) {
    slots.forEach((slot, idx) => {
      const btn = boardEl.querySelector(`[data-board-slot="${slot.key}"]`);
      if (!btn) return;
      btn.setAttribute('aria-label', [slot.label, slot.digits, slot.unit, slot.statusText, slot.note].join(' '));
      const digitsWrap = btn.querySelector('.board-digits-track');
      const unitEl = btn.querySelector('.board-unit');
      const statusEl = btn.querySelector('.board-status');

      cancelAnimationFrame(digitsWrap.roll);
      if (introRoll && N.motion.enabled() && slot.rawNum != null) {
        const formatVal = (val) => {
          if (slot.key === 'orders') return num(Math.round(val));
          if (slot.key === 'cost') return dec(val);
          return num(val);
        };
        const target = slot.rawNum;
        const startAt = performance.now() + idx * 30;
        const duration = 700;
        const step = (now) => {
          if (!digitsWrap.isConnected) return;
          if (now < startAt) { digitsWrap.roll = requestAnimationFrame(step); return; }
          const t = N.motion.enabled() ? Math.min(1, (now - startAt) / duration) : 1;
          const ease = 1 - Math.pow(1 - t, 3);
          const str = t < 1 ? formatVal(target * ease) : slot.digits;
          digitsWrap.innerHTML = splitBoardCells(str);
          if (t < 1 && N.motion.enabled()) digitsWrap.roll = requestAnimationFrame(step);
        };
        digitsWrap.roll = requestAnimationFrame(step);
      } else {
        const prevStr = prevDigits.get(slot.key);
        const nextStr = slot.digits;
        if (prevStr !== undefined && prevStr !== nextStr) {
          const oldChars = [...String(prevStr)].reverse();
          const newChars = [...String(nextStr)].reverse();
          const cellsHtml = newChars.map((ch, rIdx) => {
            const oldCh = oldChars[rIdx] ?? ' ';
            const changed = oldCh !== ch;
            return `<span class="board-cell${changed ? ' is-flipping' : ''}" data-ch="${esc(ch)}" data-prev="${esc(oldCh === ' ' ? '\u00a0' : oldCh)}"><span class="board-face">${esc(ch === ' ' ? '\u00a0' : ch)}</span></span>`;
          }).reverse().join('');
          digitsWrap.innerHTML = cellsHtml;
          setTimeout(() => {
            digitsWrap.querySelectorAll('.is-flipping').forEach((c) => c.classList.remove('is-flipping'));
          }, 380);
        } else {
          digitsWrap.innerHTML = splitBoardCells(nextStr);
        }
      }
      prevDigits.set(slot.key, slot.digits);
      if (unitEl) unitEl.textContent = slot.unit ? `\u00a0${slot.unit}` : '';
      if (statusEl) {
        statusEl.className = `board-status ${slot.statusCls}`;
        statusEl.textContent = slot.statusText;
      }

      if (stickyEl) {
        const sBtn = stickyEl.querySelector(`[data-sticky-slot="${slot.key}"]`);
        if (sBtn) {
          sBtn.querySelector('strong').textContent = slot.unit ? `${slot.digits}\u00a0${slot.unit}` : slot.digits;
          sBtn.querySelector('span').textContent = slot.label;
        }
      }
    });
  }

  function dashboardInsight(m) {
    if (m.otd == null) return 'Aucune livraison clôturée dans le périmètre choisi';
    if (m.otd >= 0.97) return 'Tout est dans les temps';
    const gapPts = Math.max(1, Math.round((0.97 - m.otd) * 100));
    return `${pct(m.otd)} des livraisons arrivent à l’heure, ${num(gapPts)}\u00a0points sous l’objectif`;
  }

  function dashboard() {
    const s = N.app.state;
    const t = s.tables;
    const stickyBand = document.getElementById('sticky-kpi-band');

    const TARGET_OTD = 0.97;
    const BASE_OPEN_LOAD = { 'WH-CAS': 76, 'WH-TNG': 15, 'WH-MRK': 27 };

    const siteStatus = (otd) => {
      if (otd == null) return { key: 'muted', cls: 'is-muted', label: 'Sans données', shortLabel: 'N/D', glyph: '•' };
      if (otd >= TARGET_OTD) return { key: 'good', cls: 'is-good', label: 'Cible atteinte', shortLabel: 'Cible', glyph: '✓' };
      if (otd >= 0.90) return { key: 'warn', cls: 'is-warn', label: 'Sous cible', shortLabel: 'Sous cible', glyph: '!' };
      return { key: 'crit', cls: 'is-crit', label: 'Écart critique', shortLabel: 'Critique', glyph: '▲' };
    };

    const computeSiteDetails = (d) => {
      const stockByWh = new Map();
      for (const row of t.Fact_Stocks) {
        const avail = Math.max(0, (row.Physique || 0) - (row.Reserve || 0));
        stockByWh.set(row.EntrepotID, (stockByWh.get(row.EntrepotID) || 0) + avail);
      }
      const openByWh = new Map();
      const prepByWh = new Map();
      for (const o of t.Fact_Commandes) {
        if (!o.EntrepotID) continue;
        if (['Confirmée', 'En préparation'].includes(o.Statut)) openByWh.set(o.EntrepotID, (openByWh.get(o.EntrepotID) || 0) + 1);
        if (o.DateID >= d.filt.from && o.DateID <= d.filt.to && ['Confirmée', 'En préparation', 'Nouvelle'].includes(o.Statut)) {
          prepByWh.set(o.EntrepotID, (prepByWh.get(o.EntrepotID) || 0) + 1);
        }
      }
      const delivStats = new Map();
      for (const l of t.Fact_Livraisons) {
        if (!l.EntrepotID || l.DateID < d.filt.from || l.DateID > d.filt.to) continue;
        let st = delivStats.get(l.EntrepotID);
        if (!st) { st = { onTime: 0, inTransit: 0 }; delivStats.set(l.EntrepotID, st); }
        if (l.Statut === 'Livrée' && l.ATemps) st.onTime += 1;
        else if (l.Statut === 'En transit') st.inTransit += 1;
      }
      const geoWh = (N.GEO?.warehouses || []);
      const trendDates = d.dates.slice(-6);
      const list = d.totalPerSite.map(([w, k]) => {
        const ds = delivStats.get(w.EntrepotID) || { onTime: 0, inTransit: 0 };
        const st = siteStatus(k.otd);
        const geoInfo = geoWh.find((g) => g.id === w.EntrepotID) || {};
        const cap = w.Capacite || 100;
        const load = Math.min(1.5, ((openByWh.get(w.EntrepotID) || 0) + (BASE_OPEN_LOAD[w.EntrepotID] || 0)) / cap);
        const late = Math.max(0, (k.delivered || 0) - ds.onTime);
        const trend = trendDates.map((dt) => N.measure(s, {
          warehouse: w.EntrepotID,
          from: Math.max(d.filt.from, Number(`${dt.replace('-', '')}01`)),
          to: Math.min(d.filt.to, Number(`${dt.replace('-', '')}31`)),
        }).otd);
        return {
          id: w.EntrepotID,
          name: w.Entrepot,
          region: w.Region || geoInfo.zone || '',
          lat: geoInfo.lat,
          lon: geoInfo.lon,
          approx: Boolean(geoInfo.approx ?? true),
          delivered: k.delivered || 0,
          onTime: ds.onTime,
          late,
          inTransit: ds.inTransit,
          preparing: prepByWh.get(w.EntrepotID) || 0,
          stockAvail: stockByWh.get(w.EntrepotID) || 0,
          occupancy: Math.min(1, load),
          avgCost: k.cost,
          otd: k.otd,
          gap: k.otd != null ? k.otd - TARGET_OTD : null,
          status: st,
          trend,
          rank: 1,
        };
      });
      const ranked = [...list].sort((a, b) => (b.otd ?? -1) - (a.otd ?? -1));
      ranked.forEach((item, idx) => { item.rank = idx + 1; });
      return list;
    };

    const computeDashData = () => {
      const filt = {
        warehouse: dash.w,
        from: dash.start ? N.dateKey(dash.start) : 0,
        to: dash.end ? N.dateKey(dash.end) : 99999999,
      };
      const m = N.measure(s, filt);
      const totalPerSite = t.Dim_Entrepot.map((w) => [w, N.measure(s, { ...filt, warehouse: w.EntrepotID })]);
      const anomaly = N.anomalies(t.Fact_Inventaires);
      const critical = anomaly.points.filter((x) => x.alerte && x.gravite === 'Critique' && !s.alertes[x.InventaireID] && (!dash.w || x.EntrepotID === dash.w));
      const dates = N.months(dash.start || s.cfg.debut, dash.end || s.cfg.fin).filter((d) => d >= '2000-01' && d <= '2099-12');
      const future = t.Fact_Prevision.filter((x) => !dash.w || x.EntrepotID === dash.w);
      const recentOrders = [...t.Fact_Commandes].reverse()
        .filter((o) => (!dash.w || o.EntrepotID === dash.w) && o.DateID >= filt.from && o.DateID <= filt.to)
        .slice(0, 36);
      const res = { filt, m, totalPerSite, critical, dates, future, recentOrders };
      res.siteDetails = computeSiteDetails(res);
      return res;
    };

    const initial = computeDashData();
    const initialSlots = formatBoardSlots(initial.m);
    const prevDigits = new Map();
    let prevSecondary = {
      otif: initial.m.otif,
      exact: initial.m.exact,
      prev: N.sum(initial.future.map((r) => r.DemandePrevue)),
      crit: initial.critical.length,
    };

    const boardHtml = `<section class="departure-board" aria-label="Tableau d’affichage des indicateurs clés">${initialSlots.map((slot) => `
      <button type="button" class="board-slot" data-board-slot="${slot.key}" aria-label="${esc(slot.label)} : ${esc(slot.digits)} ${esc(slot.unit)}">
        <span class="board-label">${esc(slot.label)} ${icon({orders:'truck',otd:'clock',rupture:'alert',cost:'money'}[slot.key])}</span>
        <span class="board-middle"><span class="board-digits"><span class="board-digits-track">${splitBoardCells(slot.digits)}</span><span class="board-unit">${slot.unit ? `\u00a0${esc(slot.unit)}` : ''}</span></span>
        <span class="board-visual" aria-hidden="true"></span></span>
        <span class="board-foot"><span class="board-status ${slot.statusCls}">${esc(slot.statusText)}</span><span>${esc(slot.note)}</span></span>
      </button>`).join('')}</section><div class="board-sentinel" aria-hidden="true"></div>`;

    if (stickyBand) {
      stickyBand.innerHTML = initialSlots.map((slot) => `
        <button type="button" class="sticky-kpi-btn" data-sticky-slot="${slot.key}">
          <strong class="num">${esc(slot.unit ? `${slot.digits}\u00a0${slot.unit}` : slot.digits)}</strong>
          <span>${esc(slot.label)}</span>
        </button>`).join('');
      stickyBand.querySelectorAll('.sticky-kpi-btn').forEach((btn) => {
        btn.onclick = () => {
          q('.departure-board')?.scrollIntoView({ block: 'center', behavior: N.motion.enabled() ? 'smooth' : 'instant' });
          q(`[data-board-slot="${btn.dataset.stickySlot}"]`)?.focus({ preventScroll: true });
        };
      });
    }

    const sitesHtml = `<section class="panel ct-panel">
      ${cardHead('Réseau logistique national', 'Supervision géographique et performance des entrepôts', `<span class="ct-target-chip" title="Cible de ponctualité configurée dans l’application">Objectif OTD : <strong>97\u00a0%</strong></span>`)}
      <div class="sites-table-wrap">
        <table class="sites-table">
          <thead>
            <tr>
              <th scope="col" class="is-rank">Rang</th>
              <th scope="col">Entrepôt</th>
              <th scope="col" class="is-num">Livrées</th>
              <th scope="col">OTD / Cible</th>
              <th scope="col" class="is-num">OTD &amp; Statut</th>
            </tr>
          </thead>
          <tbody>${initial.siteDetails.map((sd) => `
            <tr class="site-row${sd.id === dash.w ? ' is-selected' : ''}" data-site-row="${esc(sd.id)}">
              <td class="is-rank num" data-site-rank="${esc(sd.id)}"><span class="site-rank">#${sd.rank}</span></td>
              <td>
                <button type="button" class="site-pick" data-site="${esc(sd.id)}" aria-pressed="${sd.id === dash.w}">
                  <span class="site-pick-ico" aria-hidden="true">${icon('pin', 'xs')}</span>
                  <span class="site-pick-text">
                    <strong>${esc(sd.name)}</strong>
                    <small>${esc(sd.region || 'Maroc')}</small>
                  </span>
                </button>
              </td>
              <td class="is-num num" data-site-count="${esc(sd.id)}">${esc(num(sd.delivered))}</td>
              <td>
                <div class="inline-bar ${sd.status.cls}" title="OTD ${esc(pct(sd.otd))} · Objectif 97 %">
                  <i data-site-bar="${esc(sd.id)}" style="width:${(100 * (sd.otd || 0)).toFixed(1)}%"></i>
                  <span class="inline-bar-target" style="left:97%" aria-hidden="true"></span>
                </div>
              </td>
              <td class="is-num num" data-site-otd="${esc(sd.id)}">
                <div class="site-otd-cell">
                  <strong>${esc(pct(sd.otd))}</strong>
                  <span class="site-status ${sd.status.cls}" data-site-status="${esc(sd.id)}"><span aria-hidden="true">${sd.status.glyph}</span> ${esc(sd.status.shortLabel)}</span>
                </div>
              </td>
            </tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="geo-stage hero-stage">
        <img class="geo-stage-fallback geo-stage-parallax logo-light" src="assets/img/maroc-reseau-clair.webp" alt="Carte fixe du réseau NexaShop au Maroc">
        <img class="geo-stage-fallback geo-stage-parallax logo-dark" src="assets/img/maroc-reseau-sombre.webp" alt="Carte fixe du réseau NexaShop au Maroc">
        <canvas id="vip-globe-canvas" tabindex="0" role="img" aria-label="Tour de contrôle géospatiale du réseau NexaShop au Maroc"></canvas>
        <div class="geo-hud-top">
          <div class="switch geo-mode-switch" role="group" aria-label="Mode cartographique">
            <button type="button" id="globe-mode-earth" class="active" aria-pressed="true">Globe 3D</button>
            <button type="button" id="globe-mode-ma" aria-pressed="false">Maroc 3D</button>
            <button type="button" id="globe-mode-network" aria-pressed="false">Réseau</button>
          </div>
          <div class="geo-toolbar" role="toolbar" aria-label="Commandes de la carte">
            <button type="button" class="geo-tool" id="geo-zoom-in" title="Zoom avant (+)" aria-label="Zoom avant">${icon('plus', 'xs')}</button>
            <button type="button" class="geo-tool" id="geo-zoom-out" title="Zoom arrière (-)" aria-label="Zoom arrière">${icon('minus', 'xs')}</button>
            <button type="button" class="geo-tool" id="geo-recenter" title="Recentrer sur le Maroc (R)" aria-label="Recentrer sur le Maroc">${icon('pin', 'xs')}</button>
            <button type="button" class="geo-tool" id="geo-reset" title="Réinitialiser la caméra" aria-label="Réinitialiser la caméra">${icon('reset', 'xs')}</button>
            <button type="button" class="geo-tool" id="geo-pause" title="Mettre en pause les animations" aria-label="Mettre en pause les animations" aria-pressed="false">${icon('pause', 'xs')}</button>
            <button type="button" class="geo-tool" id="geo-fullscreen" title="Ouvrir la Tour de contrôle plein écran" aria-label="Ouvrir en plein écran">${icon('expand', 'xs')}</button>
            <button type="button" class="geo-tool" id="geo-help-btn" title="Aide de navigation" aria-label="Aide de navigation" aria-expanded="false">${icon('help', 'xs')}</button>
          </div>
        </div>
        <div class="geo-help-pop" id="geo-help-pop" hidden>
          Glisser : orbiter · Maj + molette ou +/- : zoomer · Cliquer un site : inspecter · R : Maroc
        </div>
        <div class="geo-hud-bottom">
          <div class="geo-layers" role="group" aria-label="Couches géographiques">
            <button type="button" class="geo-layer-btn active" data-geo-layer="network" aria-pressed="true">Réseau</button>
            <button type="button" class="geo-layer-btn" data-geo-layer="otd" aria-pressed="false">OTD</button>
            <button type="button" class="geo-layer-btn" data-geo-layer="flows" aria-pressed="false">Flux</button>
            <button type="button" class="geo-layer-btn" data-geo-layer="delays" aria-pressed="false">Retards</button>
            <button type="button" class="geo-layer-btn" data-geo-layer="activity" aria-pressed="false">Activité</button>
          </div>
          <div class="geo-attribution">Simulation des flux · Natural Earth</div>
        </div>
      </div>
      <div class="geo-wh-card" id="geo-wh-card" hidden></div>
    </section>`;

    const secondaryStrip = ruledStrip([
      { id: 'sec-otif', label: 'OTIF', value: pct(initial.m.otif), note: 'À temps et complet', jump: 'transport' },
      { id: 'sec-exact', label: 'Exactitude des stocks', value: pct(initial.m.exact), note: 'Comptages conformes', jump: 'stocks' },
      { id: 'sec-prev', label: 'Prévision à 3 mois', value: `${num(prevSecondary.prev)}\u00a0u`, note: 'Par produit et site', jump: 'intelligence' },
      { id: 'sec-crit', label: 'Alertes critiques', value: num(initial.critical.length), note: 'Anomalies à examiner', jump: 'intelligence' },
    ], 'Indicateurs complémentaires');

    N.app.host.innerHTML = `<div class="stack">
      <div class="depot-hero">
        ${demoHeading(dashboardInsight(initial.m), `${num(initial.m.orders)}\u00a0commandes suivies et ${num(initial.m.delivered)}\u00a0livraisons clôturées sur la période.`, button('Nouvelle commande', 'dash-new', 'primary', 'plus') + link('Centre IA', '#intelligence', '', 'spark'), 'Tableau de bord')}
        <div class="depot-media-wrap">
          <video class="depot-video" src="assets/video/nexalog-hub.mp4" poster="assets/video/nexalog-hub-poster.jpg" autoplay loop muted playsinline preload="metadata" aria-label="Visite immersive du hub logistique NexaShop"></video>
        </div>
      </div>
      <section class="dash-filters-bar" aria-label="Périmètre du tableau de bord">
        <div class="dash-period" id="dash-period">${icon('calendar', 'sm')} <span>${esc(humanDate(dash.start || s.cfg.debut))} – ${esc(humanDate(dash.end || s.cfg.fin))}</span></div>
        <form id="dash-filters" class="tool-strip">
          <label>Du ${input('start', 'date', dash.start, 'min="2000-01-01" max="2099-12-31" aria-label="Date de début"')}</label>
          <label>au ${input('end', 'date', dash.end, 'min="2000-01-01" max="2099-12-31" aria-label="Date de fin"')}</label>
          ${select('warehouse', warehouseOptions(s, dash.w, 'Tous les entrepôts'), 'aria-label="Entrepôt"')}
          <button class="btn small" type="submit" aria-label="Appliquer les filtres">${icon('filter', 'sm')} Appliquer</button>
        </form>
      </section>
      ${boardHtml}
      <div class="grid asymmetric">
        ${chartPanel('dash-chart', 'Évolution de l’activité', 'Commandes et livraisons par mois de commande', `<div class="switch" aria-label="Indicateur du graphique"><button type="button" data-metric="orders" class="${dash.metric === 'orders' ? 'active' : ''}" aria-pressed="${dash.metric === 'orders'}">Volumes</button><button type="button" data-metric="otd" class="${dash.metric === 'otd' ? 'active' : ''}" aria-pressed="${dash.metric === 'otd'}">Ponctualité</button></div>`)}
        ${sitesHtml}
      </div>
      ${secondaryStrip}
      <section class="panel mobile-card-list">
        ${cardHead('Commandes récentes', 'Historique du périmètre sélectionné', link('Toutes les commandes', '#commandes', 'ghost'))}
        <div id="dash-table"></div>
      </section>
    </div>`;

    const hubVideo = q('.depot-video');
    if (hubVideo) {
      if (!N.motion.enabled()) {
        hubVideo.removeAttribute('autoplay');
        hubVideo.pause();
      } else {
        hubVideo.play().catch(() => {});
      }
    }
    const isIntro = N.app.host.classList.contains('session-intro');
    updateBoardDOM(q('.departure-board'), stickyBand, initialSlots, prevDigits, isIntro);

    initialSlots.forEach((slot) => {
      q(`[data-board-slot="${slot.key}"]`)?.addEventListener('click', slot.jump);
    });

    q('.ruled-strip')?.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => N.navigate(btn.dataset.jump));
    });

    const mapHubs = (details) => details.map((sd) => ({
      id: sd.id,
      label: sd.name,
      lat: sd.lat,
      lon: sd.lon,
      otd: sd.otd,
      delivered: sd.delivered,
      late: sd.late,
    }));

    let activeViewMode = N._geoIntroPlayed ? 'morocco' : 'earth';
    let activeLayer = 'network';
    let cardDismissedFor = '';

    const syncModeButtons = (mode) => {
      activeViewMode = mode;
      const mapIds = { earth: '#globe-mode-earth', morocco: '#globe-mode-ma', network: '#globe-mode-network' };
      Object.entries(mapIds).forEach(([k, sel]) => {
        const el = q(sel);
        if (!el) return;
        const on = k === mode;
        el.classList.toggle('active', on);
        el.setAttribute('aria-pressed', String(on));
      });
      N.motion.syncSwitchThumb(q('.geo-mode-switch'));
    };

    const miniSparkSvg = (vals, color) => {
      const clean = vals.map((v, i) => (v == null ? null : { i, v })).filter(Boolean);
      if (clean.length < 2) return '';
      const W = 132, H = 30;
      const xs = clean.map((p) => (p.i / Math.max(1, vals.length - 1)) * (W - 8) + 4);
      const ys = clean.map((p) => H - 4 - Math.max(0, Math.min(1, p.v)) * (H - 8));
      const d = clean.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xs[idx].toFixed(1)},${ys[idx].toFixed(1)}`).join(' ');
      const targetY = (H - 4 - TARGET_OTD * (H - 8)).toFixed(1);
      return `<div class="wh-spark-wrap">
        <span class="wh-spark-title">Tendance OTD récente</span>
        <svg class="wh-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true">
          <line x1="2" y1="${targetY}" x2="${W - 2}" y2="${targetY}" stroke="currentColor" stroke-opacity="0.32" stroke-dasharray="3 3" stroke-width="1"/>
          <path d="${d}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>`;
    };

    const whCardHtml = (sd, compact = true) => {
      const gapPts = sd.gap != null ? `${sd.gap >= 0 ? '+' : ''}${num(sd.gap * 100)}\u00a0pts` : '—';
      const sparkColor = sd.status.key === 'good' ? '#10B981' : sd.status.key === 'warn' ? '#F59E0B' : '#F43F5E';
      return `<div class="wh-card-head">
        <div>
          <div class="wh-card-kicker">${esc(sd.region)} · Position indicative centre-ville</div>
          <h4>${esc(sd.name)} <span class="site-status ${sd.status.cls}"><span aria-hidden="true">${sd.status.glyph}</span> ${esc(sd.status.label)}</span></h4>
        </div>
        ${compact ? `<button type="button" class="icon-btn wh-card-close" id="geo-card-close" aria-label="Fermer la fiche">${icon('close', 'xs')}</button>` : ''}
      </div>
      <div class="wh-card-kpis">
        <div><span>Livrées</span><strong class="num">${esc(num(sd.delivered))}</strong></div>
        <div><span>À temps</span><strong class="num">${esc(num(sd.onTime))}</strong></div>
        <div><span>OTD</span><strong class="num">${esc(pct(sd.otd))}</strong></div>
        <div><span>Écart / 97 %</span><strong class="num wh-gap ${sd.status.cls}">${esc(gapPts)}</strong></div>
      </div>
      <div class="wh-card-meta">
        <span>Stock dispo : <strong>${esc(num(sd.stockAvail))} u</strong></span>
        <span>Occupation : <strong>${esc(pct(sd.occupancy))}</strong></span>
        <span>En prép. : <strong>${esc(num(sd.preparing))}</strong></span>
        <span>En retard : <strong>${esc(num(sd.late))}</strong></span>
        <span>En transit : <strong>${esc(num(sd.inTransit))}</strong></span>
        <span>Coût moy. : <strong>${esc(amount(sd.avgCost))}</strong></span>
      </div>
      ${miniSparkSvg(sd.trend, sparkColor)}
      <div class="wh-card-actions">
        <button type="button" class="btn small primary" data-explore-site="${esc(sd.id)}">${icon('box', 'xs')} Explorer l’entrepôt</button>
      </div>`;
    };

    const openWarehouseExplorer = (sd, triggerEl) => {
      const stocks = t.Fact_Stocks.filter((r) => r.EntrepotID === sd.id)
        .map((r) => {
          const p = t.Dim_Produit.find((x) => x.ProduitID === r.ProduitID);
          return { sku: r.ProduitID, name: p?.Produit || r.ProduitID, phys: r.Physique, res: r.Reserve, avail: Math.max(0, r.Physique - r.Reserve) };
        })
        .sort((a, b) => b.avail - a.avail)
        .slice(0, 6);
      const kmDestinations = N.cityOrder.map((city, i) => ({ city, km: N.routeKm[sd.id]?.[i] ?? '—' }));
      N.modal(`Entrepôt ${sd.name} (${sd.id})`, `
        <p class="muted" style="margin-top:0">${esc(sd.region)} · Données opérationnelles WMS &amp; TMS · Coordonnées indicatives ${sd.lat.toFixed(2)}° N, ${Math.abs(sd.lon).toFixed(2)}° O</p>
        <div class="wh-exp-summary">
          <div class="wh-exp-metric"><span>OTD actuel</span><strong>${esc(pct(sd.otd))}</strong></div>
          <div class="wh-exp-metric"><span>Livrées / À temps</span><strong>${esc(num(sd.delivered))} / ${esc(num(sd.onTime))}</strong></div>
          <div class="wh-exp-metric"><span>Stock disponible</span><strong>${esc(num(sd.stockAvail))} u</strong></div>
          <div class="wh-exp-metric"><span>Taux d’occupation</span><strong>${esc(pct(sd.occupancy))}</strong></div>
        </div>
        <div class="wh-exp-grid">
          <div>
            <h5>Principaux stocks disponibles (WMS)</h5>
            <table class="sites-table">
              <thead><tr><th>Produit</th><th class="is-num">Dispo</th><th class="is-num">Réservé</th></tr></thead>
              <tbody>${stocks.map((st) => `<tr><td>${esc(st.name)}</td><td class="is-num num">${esc(num(st.avail))}</td><td class="is-num num">${esc(num(st.res))}</td></tr>`).join('')}</tbody>
            </table>
          </div>
          <div>
            <h5>Distances routières desservies (TMS)</h5>
            <table class="sites-table">
              <thead><tr><th>Destination</th><th class="is-num">Distance</th></tr></thead>
              <tbody>${kmDestinations.map((d0) => `<tr><td>${esc(d0.city)}</td><td class="is-num num">${esc(num(d0.km))}\u00a0km</td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
        <div class="wh-exp-actions">
          <button type="button" class="btn small primary" data-exp-nav="stocks">${icon('box', 'xs')} Module WMS Stocks</button>
          <button type="button" class="btn small" data-exp-nav="transport">${icon('truck', 'xs')} Module TMS Transport</button>
        </div>`, { wide: true });
      document.querySelectorAll('[data-exp-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const dest = btn.dataset.expNav;
          N.closeModal?.();
          q('#ct-close')?.click();
          N.navigate(dest);
        });
      });
    };

    const updateFloatingCard = (d) => {
      const card = q('#geo-wh-card');
      if (!card) return;
      if (!dash.w || cardDismissedFor === dash.w) {
        card.hidden = true;
        card.innerHTML = '';
        return;
      }
      const sd = d.siteDetails.find((x) => x.id === dash.w);
      if (!sd) { card.hidden = true; return; }
      card.innerHTML = whCardHtml(sd, true);
      card.hidden = false;
      card.querySelector('#geo-card-close')?.addEventListener('click', () => {
        cardDismissedFor = dash.w;
        card.hidden = true;
      });
      card.querySelector('[data-explore-site]')?.addEventListener('click', (e) => {
        openWarehouseExplorer(sd, e.currentTarget);
      });
    };

    const globeCtrl = N.VIP?.mountGlobe(q('#vip-globe-canvas'), {
      hubs: mapHubs(initial.siteDetails),
      selected: dash.w,
      initialView: activeViewMode,
      initialLayer: activeLayer,
      onModeChange: (m) => syncModeButtons(m),
      onSelect: (siteId) => {
        cardDismissedFor = '';
        const nextSel = dash.w === siteId ? '' : siteId;
        dash.w = nextSel;
        N.refresh();
        if (nextSel) globeCtrl?.focusHub?.(nextSel);
      },
    });

    syncModeButtons(activeViewMode);
    updateFloatingCard(initial);

    listen('#globe-mode-earth', 'click', () => {
      syncModeButtons('earth');
      globeCtrl?.setView('earth');
    });
    listen('#globe-mode-ma', 'click', () => {
      syncModeButtons('morocco');
      globeCtrl?.setView('morocco');
    });
    listen('#globe-mode-network', 'click', () => {
      syncModeButtons('network');
      globeCtrl?.setView('network');
    });

    listen('#geo-zoom-in', 'click', () => globeCtrl?.zoomBy?.(0.84));
    listen('#geo-zoom-out', 'click', () => globeCtrl?.zoomBy?.(1.18));
    listen('#geo-recenter', 'click', () => { syncModeButtons('morocco'); globeCtrl?.recenterMorocco?.(); });
    listen('#geo-reset', 'click', () => { syncModeButtons('earth'); globeCtrl?.resetCamera?.(); });
    listen('#geo-pause', 'click', () => {
      const paused = globeCtrl?.togglePause?.() ?? false;
      const btn = q('#geo-pause');
      if (btn) {
        btn.setAttribute('aria-pressed', String(paused));
        btn.innerHTML = icon(paused ? 'play' : 'pause', 'xs');
        btn.title = paused ? 'Reprendre les animations' : 'Mettre en pause les animations';
      }
    });
    listen('#geo-help-btn', 'click', () => {
      const pop = q('#geo-help-pop');
      const btn = q('#geo-help-btn');
      const stg = pop?.parentElement;
      if (!pop || !btn || !stg) return;
      const next = pop.hidden;
      if (next) {
        const sr = stg.getBoundingClientRect(), br = btn.getBoundingClientRect();
        pop.style.top = `${Math.max(44, Math.round(br.bottom - sr.top + 6))}px`;
      }
      pop.hidden = !next;
      btn.setAttribute('aria-expanded', String(next));
    });

    for (const btn of document.querySelectorAll('[data-geo-layer]')) {
      btn.addEventListener('click', () => {
        activeLayer = btn.dataset.geoLayer;
        for (const other of document.querySelectorAll('[data-geo-layer]')) {
          const on = other === btn;
          other.classList.toggle('active', on);
          other.setAttribute('aria-pressed', String(on));
        }
        globeCtrl?.setLayer?.(activeLayer);
      });
    }

    const openControlTower = () => {
      const triggerEl = q('#geo-fullscreen');
      const savedState = globeCtrl?.getState?.();
      let fsStatusFilter = 'all';
      const overlay = document.createElement('div');
      overlay.className = 'ct-overlay';
      overlay.id = 'control-tower-modal';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'Tour de contrôle géospatiale — Réseau logistique national');
      const dNow = computeDashData();
      const renderFsBody = () => {
        const curData = computeDashData();
        const filteredSites = curData.siteDetails.filter((sd) => fsStatusFilter === 'all' || sd.status.key === fsStatusFilter);
        const selSite = curData.siteDetails.find((sd) => sd.id === dash.w) || curData.siteDetails[0];
        const leftList = overlay.querySelector('#ct-left-list');
        if (leftList) {
          leftList.innerHTML = filteredSites.length
            ? filteredSites.map((sd) => `
              <button type="button" class="ct-site-btn${sd.id === dash.w ? ' active' : ''}" data-ct-site="${esc(sd.id)}">
                <div class="ct-site-top"><strong>#${sd.rank} ${esc(sd.name)}</strong><span class="site-status ${sd.status.cls}">${sd.status.glyph} ${esc(pct(sd.otd))}</span></div>
                <div class="ct-site-sub"><span>${esc(num(sd.delivered))} livrées</span><span>Occ. ${esc(pct(sd.occupancy))}</span></div>
              </button>`).join('')
            : '<p class="muted" style="padding:12px">Aucun entrepôt pour ce filtre.</p>';
          leftList.querySelectorAll('[data-ct-site]').forEach((b) => {
            b.addEventListener('click', () => {
              dash.w = dash.w === b.dataset.ctSite ? '' : b.dataset.ctSite;
              N.refresh();
              fsGlobe?.update({ hubs: mapHubs(computeDashData().siteDetails), selected: dash.w });
              if (dash.w) fsGlobe?.focusHub?.(dash.w);
              renderFsBody();
            });
          });
        }
        const rightPane = overlay.querySelector('#ct-right-pane');
        if (rightPane) {
          rightPane.innerHTML = selSite
            ? `<div class="ct-detail-box">${whCardHtml(selSite, false)}</div>
               <div class="ct-corridors-box">
                 <h5>Corridors routiers principaux</h5>
                 <div class="ct-cor-row"><span>Casablanca ↔ Tanger</span><strong>342 km · Illustratif</strong></div>
                 <div class="ct-cor-row"><span>Casablanca ↔ Marrakech</span><strong>243 km · Illustratif</strong></div>
                 <div class="ct-cor-row"><span>Tanger ↔ Marrakech</span><strong>578 km · Illustratif</strong></div>
               </div>`
            : '';
          rightPane.querySelector('[data-explore-site]')?.addEventListener('click', (e) => openWarehouseExplorer(selSite, e.currentTarget));
        }
      };

      overlay.innerHTML = `
        <header class="ct-top">
          <div class="ct-title-wrap">
            <strong>Réseau logistique national — NexaShop</strong>
            <span>${esc(humanDate(dash.start || s.cfg.debut))} – ${esc(humanDate(dash.end || s.cfg.fin))} · Objectif OTD 97\u00a0%</span>
          </div>
          <div class="ct-top-actions">
            <div class="switch" role="group" aria-label="Mode Tour de contrôle">
              <button type="button" data-ct-mode="earth" class="${activeViewMode === 'earth' ? 'active' : ''}">Globe 3D</button>
              <button type="button" data-ct-mode="morocco" class="${activeViewMode === 'morocco' ? 'active' : ''}">Maroc 3D</button>
              <button type="button" data-ct-mode="network" class="${activeViewMode === 'network' ? 'active' : ''}">Réseau</button>
            </div>
            <button type="button" class="btn small" id="ct-close">${icon('close', 'xs')} Fermer (Échap)</button>
          </div>
        </header>
        <div class="ct-body">
          <aside class="ct-left">
            <div class="ct-filter-row" role="group" aria-label="Filtrer par statut OTD">
              <button type="button" class="ct-flt active" data-ct-flt="all">Tous</button>
              <button type="button" class="ct-flt" data-ct-flt="good">✓ Cible</button>
              <button type="button" class="ct-flt" data-ct-flt="warn">! Sous cible</button>
              <button type="button" class="ct-flt" data-ct-flt="crit">▲ Critique</button>
            </div>
            <div class="ct-left-list" id="ct-left-list"></div>
          </aside>
          <main class="ct-center">
            <div class="geo-stage ct-stage">
              <canvas id="ct-globe-canvas" tabindex="0" role="img" aria-label="Vue plein écran du réseau logistique NexaShop"></canvas>
              <div class="geo-hud-bottom">
                <div class="geo-layers">
                  <button type="button" class="geo-layer-btn${activeLayer === 'network' ? ' active' : ''}" data-ct-layer="network">Réseau</button>
                  <button type="button" class="geo-layer-btn${activeLayer === 'otd' ? ' active' : ''}" data-ct-layer="otd">OTD</button>
                  <button type="button" class="geo-layer-btn${activeLayer === 'flows' ? ' active' : ''}" data-ct-layer="flows">Flux</button>
                  <button type="button" class="geo-layer-btn${activeLayer === 'delays' ? ' active' : ''}" data-ct-layer="delays">Retards</button>
                  <button type="button" class="geo-layer-btn${activeLayer === 'activity' ? ' active' : ''}" data-ct-layer="activity">Activité</button>
                </div>
              </div>
            </div>
          </main>
          <aside class="ct-right" id="ct-right-pane"></aside>
        </div>
        <footer class="ct-bottom">
          <div class="ct-legend">
            <span><i style="background:#10B981"></i> ≥ 97 % Cible atteinte</span>
            <span><i style="background:#F59E0B"></i> 90–97 % Sous cible</span>
            <span><i style="background:#F43F5E"></i> &lt; 90 % Écart critique</span>
            <span><i style="background:#8B5CF6"></i> Entrepôt sélectionné</span>
          </div>
          <span>Simulation des flux logistiques · Données géo : Natural Earth</span>
        </footer>`;
      document.body.append(overlay);

      const fsCanvas = overlay.querySelector('#ct-globe-canvas');
      const fsGlobe = N.VIP?.mountGlobe(fsCanvas, {
        hubs: mapHubs(dNow.siteDetails),
        selected: dash.w,
        initialView: activeViewMode,
        initialLayer: activeLayer,
        skipIntro: true,
        freeWheel: true,
        onModeChange: (m) => {
          activeViewMode = m;
          overlay.querySelectorAll('[data-ct-mode]').forEach((b) => b.classList.toggle('active', b.dataset.ctMode === m));
        },
        onSelect: (siteId) => {
          dash.w = dash.w === siteId ? '' : siteId;
          N.refresh();
          fsGlobe?.update({ hubs: mapHubs(computeDashData().siteDetails), selected: dash.w });
          if (dash.w) fsGlobe?.focusHub?.(dash.w);
          renderFsBody();
        },
      });
      if (savedState) fsGlobe?.restoreState?.(savedState);
      renderFsBody();

      overlay.querySelectorAll('[data-ct-flt]').forEach((b) => {
        b.addEventListener('click', () => {
          fsStatusFilter = b.dataset.ctFlt;
          overlay.querySelectorAll('[data-ct-flt]').forEach((x) => x.classList.toggle('active', x === b));
          renderFsBody();
        });
      });
      overlay.querySelectorAll('[data-ct-mode]').forEach((b) => {
        b.addEventListener('click', () => {
          overlay.querySelectorAll('[data-ct-mode]').forEach((x) => x.classList.toggle('active', x === b));
          fsGlobe?.setView(b.dataset.ctMode);
          syncModeButtons(b.dataset.ctMode);
        });
      });
      overlay.querySelectorAll('[data-ct-layer]').forEach((b) => {
        b.addEventListener('click', () => {
          activeLayer = b.dataset.ctLayer;
          overlay.querySelectorAll('[data-ct-layer]').forEach((x) => x.classList.toggle('active', x === b));
          document.querySelectorAll('[data-geo-layer]').forEach((x) => {
            const on = x.dataset.geoLayer === activeLayer;
            x.classList.toggle('active', on);
            x.setAttribute('aria-pressed', String(on));
          });
          fsGlobe?.setLayer(activeLayer);
          globeCtrl?.setLayer(activeLayer);
        });
      });

      const closeOverlay = () => {
        const latest = fsGlobe?.getState?.();
        fsCanvas._vipStop?.();
        overlay.remove();
        document.removeEventListener('keydown', onEsc);
        if (latest) {
          globeCtrl?.restoreState?.(latest);
          syncModeButtons(latest.viewMode || activeViewMode);
        }
        triggerEl?.focus?.();
      };
      const onEsc = (e) => { if (e.key === 'Escape') closeOverlay(); };
      document.addEventListener('keydown', onEsc);
      overlay.querySelector('#ct-close')?.addEventListener('click', closeOverlay);
      overlay.querySelector('#ct-close')?.focus();
    };
    listen('#geo-fullscreen', 'click', openControlTower);

    function drawActivity(d, animate = false) {
      const monthly = d.dates.map((dt) => N.measure(s, {
        warehouse: dash.w,
        from: Math.max(d.filt.from, Number(`${dt.replace('-', '')}01`)),
        to: Math.min(d.filt.to, Number(`${dt.replace('-', '')}31`)),
      }));
      for (const key of ['orders','otd','rupture','cost']) {
        const visual = q(`[data-board-slot="${key}"] .board-visual`);
        visual.innerHTML = boardVisual(key, d.m, monthly);
      }
      const labels = d.dates.map(N.monthLabel);
      const punctuality = dash.metric === 'otd';
      const datasets = punctuality
        ? [line('OTD', monthly.map((x) => x.otd), 'cobalt'), line('Objectif 97\u00a0%', d.dates.map(() => 0.97), 'ink2', { borderDash: [5, 4] })]
        : [line('Commandes', monthly.map((x) => x.orders), 'cobalt'), line('Livraisons', monthly.map((x) => x.delivered), 'coral', { borderDash: [5, 4] })];
      const wrap = q('#dash-chart').parentElement;
      wrap.querySelector('.chart-empty')?.remove();
      if (!(punctuality ? d.m.delivered : d.m.orders)) {
        const empty = document.createElement('div');
        empty.className = 'chart-empty';
        empty.setAttribute('role','status');
        empty.textContent = 'Aucune donnée pour cet indicateur. Modifiez la période ou l’entrepôt.';
        wrap.append(empty);
      }
      plot('dash-chart', labels, datasets, punctuality ? { min: 0, max: 1, format: pct, animate } : { zero: true, animate });
      for (const toggle of document.querySelectorAll('[data-metric]')) {
        const active = toggle.dataset.metric === dash.metric;
        toggle.classList.toggle('active', active);
        toggle.setAttribute('aria-pressed', String(active));
      }
      N.motion.syncSwitchThumb(q('[data-metric]')?.closest('.switch'));
      const subEl = q('#dash-chart')?.closest('.panel')?.querySelector('.panel-head p');
      if (subEl) {
        subEl.textContent = punctuality
          ? 'Taux de livraison à temps comparé à l’objectif de 97\u00a0%'
          : 'Commandes et livraisons par mois de commande';
      }
    }

    drawActivity(initial, false);

    const tableCtrl = interactiveTable(q('#dash-table'), {
      rows: initial.recentOrders,
      cols: orderCols,
      limit: 5,
      action: (key, trigger) => orderDetails(key, trigger),
      search: false,
      mobileCards: true,
    });

    listen('#dash-new', 'click', () => orderForm());
    listen('#dash-filters', 'submit', (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      if (d.get('start') && d.get('end') && d.get('start') > d.get('end')) throw new Error('La date de fin doit suivre le début.');
      Object.assign(dash, { start: d.get('start'), end: d.get('end'), w: d.get('warehouse') });
      N.refresh();
    });

    for (const b of document.querySelectorAll('[data-site]')) {
      b.onclick = () => {
        cardDismissedFor = '';
        const nextSel = dash.w === b.dataset.site ? '' : b.dataset.site;
        dash.w = nextSel;
        N.refresh();
        if (nextSel) globeCtrl?.focusHub?.(nextSel);
        else globeCtrl?.recenterMorocco?.();
      };
    }
    for (const b of document.querySelectorAll('[data-metric]')) {
      b.onclick = () => {
        if (dash.metric === b.dataset.metric) return;
        dash.metric = b.dataset.metric;
        drawActivity(computeDashData(), true);
      };
    }

    N.app.screenRefresh = () => {
      const next = computeDashData();
      const h1 = N.app.host.querySelector('.heading h1');
      const sub = N.app.host.querySelector('.heading .sub');
      if (h1) h1.textContent = dashboardInsight(next.m);
      if (sub) sub.textContent = `${num(next.m.orders)}\u00a0commandes suivies et ${num(next.m.delivered)}\u00a0livraisons clôturées sur la période.`;

      const periodSpan = q('#dash-period span');
      if (periodSpan) periodSpan.textContent = `${humanDate(dash.start || s.cfg.debut)} – ${humanDate(dash.end || s.cfg.fin)}`;
      const whSelect = q('#dash-filters select[name="warehouse"]');
      if (whSelect) whSelect.value = dash.w;

      updateBoardDOM(q('.departure-board'), stickyBand, formatBoardSlots(next.m), prevDigits, false);

      next.siteDetails.forEach((sd) => {
        const row = q(`[data-site-row="${sd.id}"]`);
        if (row) row.classList.toggle('is-selected', sd.id === dash.w);
        const rankEl = q(`[data-site-rank="${sd.id}"] .site-rank`);
        if (rankEl) rankEl.textContent = `#${sd.rank}`;
        const pick = q(`[data-site="${sd.id}"]`);
        if (pick) pick.setAttribute('aria-pressed', String(sd.id === dash.w));
        const cnt = q(`[data-site-count="${sd.id}"]`);
        if (cnt) cnt.textContent = num(sd.delivered);
        const otdCell = q(`[data-site-otd="${sd.id}"] strong`);
        if (otdCell) otdCell.textContent = pct(sd.otd);
        const stBadge = q(`[data-site-status="${sd.id}"]`);
        if (stBadge) {
          stBadge.className = `site-status ${sd.status.cls}`;
          stBadge.innerHTML = `<span aria-hidden="true">${sd.status.glyph}</span> ${esc(sd.status.shortLabel)}`;
        }
        const bar = q(`[data-site-bar="${sd.id}"]`);
        if (bar) {
          bar.style.width = `${(100 * (sd.otd || 0)).toFixed(1)}%`;
          bar.parentElement.className = `inline-bar ${sd.status.cls}`;
          bar.parentElement.title = `OTD ${pct(sd.otd)} · Objectif 97 %`;
        }
      });

      updateFloatingCard(next);

      const nextPrev = N.sum(next.future.map((r) => r.DemandePrevue));
      N.motion.animateNumber(q('#sec-otif'), (prevSecondary.otif || 0) * 100, (next.m.otif || 0) * 100, (v) => next.m.otif == null ? '—' : `${num(v)}\u00a0%`);
      N.motion.animateNumber(q('#sec-exact'), (prevSecondary.exact || 0) * 100, (next.m.exact || 0) * 100, (v) => next.m.exact == null ? '—' : `${num(v)}\u00a0%`);
      N.motion.animateNumber(q('#sec-prev'), prevSecondary.prev, nextPrev, (v) => `${num(v)}\u00a0u`);
      N.motion.animateNumber(q('#sec-crit'), prevSecondary.crit, next.critical.length, (v) => num(Math.round(v)));
      prevSecondary = { otif: next.m.otif, exact: next.m.exact, prev: nextPrev, crit: next.critical.length };

      globeCtrl?.update?.({ hubs: mapHubs(next.siteDetails), selected: dash.w });
      drawActivity(next, true);
      tableCtrl?.updateRows(next.recentOrders);
    };
  }

  function routeTable(result) {
    return cellTable(
      ['Site', 'Admissibilité', 'Distance', 'Coût', 'Délai', 'Charge', 'Score / 1'],
      result.all.map((r) => [
        r.name,
        html(r.reason ? pill(r.reason, 'amber') : badge('Admissible')),
        `${r.km}\u00a0km`,
        amount(r.cost),
        `${num(r.delay)}\u00a0h`,
        pct(r.load),
        r.score === null ? '—' : dec(r.score),
      ]),
      [2, 3, 4, 5, 6]
    );
  }

  function orders() {
    const s = N.app.state;
    const insight = () => {
      const pending = s.tables.Fact_Commandes.filter((o) => o.Statut === 'Confirmée' || o.Statut === 'En préparation').length;
      return pending ? `${num(pending)}\u00a0commandes en attente d’expédition` : `${num(s.tables.Fact_Commandes.length)}\u00a0commandes enregistrées`;
    };
    N.app.host.innerHTML = `${demoHeading(insight(), 'ERP simulé — Saisie, affectation, promesse et suivi des commandes.', button('Nouvelle commande', 'new-order', 'primary', 'plus'), 'Commandes')}<section class="panel mobile-card-list">${cardHead('Registre des commandes', `${num(s.tables.Fact_Commandes.length)}\u00a0commandes saisies`)}<div id="orders-table"></div></section>`;

    let lastTopId = s.tables.Fact_Commandes.at(-1)?.CommandeID;
    const tableCtrl = interactiveTable(q('#orders-table'), {
      rows: [...s.tables.Fact_Commandes].reverse(),
      cols: orderCols,
      filters: [
        { key: 'Statut', label: 'Tous les statuts', values: ['Brouillon', 'Confirmée', 'En préparation', 'Expédiée', 'Livrée', 'Annulée'] },
        { key: 'EntrepotID', label: 'Tous les entrepôts', values: s.tables.Dim_Entrepot.map((w) => w.EntrepotID) },
      ],
      action: (key, trigger) => orderDetails(key, trigger),
      compactToggle: true,
      mobileCards: true,
    });

    listen('#new-order', 'click', () => orderForm());

    N.app.screenRefresh = () => {
      const h1 = N.app.host.querySelector('.heading h1');
      if (h1) h1.textContent = insight();
      const headSub = N.app.host.querySelector('.panel-head p');
      if (headSub) headSub.textContent = `${num(s.tables.Fact_Commandes.length)}\u00a0commandes saisies`;
      const nextTop = s.tables.Fact_Commandes.at(-1)?.CommandeID;
      const freshKey = nextTop && nextTop !== lastTopId ? nextTop : '';
      lastTopId = nextTop;
      tableCtrl?.updateRows([...s.tables.Fact_Commandes].reverse(), { freshKey });
    };
  }

  function orderForm(existing, prefill = {}) {
    const s = N.app.state;
    const suggested = [...s.tables.Fact_Stocks].sort((a, b) => N.available(b) - N.available(a))[0]?.ProduitID;
    const init = existing ? N.orderLines(s, existing) : prefill.lines || [{ ProduitID: suggested, Quantite: 1 }];
    const clientOptions = s.tables.Dim_Client.map((c) => option(c.ClientID, `${c.ClientID} — ${c.Ville}`, c.ClientID === (existing?.ClientID || prefill.clientID))).join('');
    N.modal(existing ? 'Modifier le brouillon' : 'Nouvelle commande', `<form id="order-form" class="form-layout">
      <div class="grid two">${field('Client fictif', select('client', clientOptions, 'required'))}${field('Délai maximal de promesse (h)', input('promise', 'number', prefill.promise || 72, 'min="1" max="168" required'))}</div>
      <div id="cart-lines" class="form-layout"></div>
      <div class="actions">${button('Ajouter un produit', 'add-line', '', 'plus')}<strong id="cart-total" class="num"></strong></div>
      <div id="route-preview" class="form-layout"></div>
      <div class="actions">${button('Comparer les sites', 'compare-order', '', 'spark')}${button('Enregistrer en brouillon', 'save-draft')}${button('Confirmer et réserver', 'confirm-order', 'primary', 'check')}</div>
    </form>`, { wide: true });

    const form = q('#order-form');
    const body = q('#cart-lines');
    function insert(item = {}) {
      const row = document.createElement('div');
      row.className = 'line-fields';
      row.innerHTML = `${field('Produit', select('product', productOptions(s, item.ProduitID), 'required'))}${field('Quantité', input('quantity', 'number', item.Quantite || 1, 'min="1" max="1000000" required'))}<button class="icon-btn" type="button" aria-label="Supprimer la ligne">${icon('close', 'sm')}</button>`;
      row.querySelector('button').onclick = () => { if (body.children.length > 1) { row.remove(); edit(); } };
      body.append(row);
    }
    const read = () => N.normalizeLines(s, [...body.children].map((row) => ({ ProduitID: row.querySelector('select').value, Quantite: Number(row.querySelector('input').value) })));
    function edit() {
      q('#route-preview').replaceChildren();
      q('#cart-total').textContent = amount(N.sum([...body.children].map((r) => Number(r.querySelector('input').value) * (N.lookup(s, 'Dim_Produit', 'ProduitID', r.querySelector('select').value)?.PrixMAD || 0))));
    }
    let refused = Boolean(prefill.warehouse && prefill.warehouse === 'refus');
    function recommendation() {
      const c = N.lookup(s, 'Dim_Client', 'ClientID', form.client.value);
      const r = N.routes(s, read(), c.Ville, Number(form.promise.value), prefill.weights);
      const choices = r.all.filter((w) => !w.reason);
      const current = r.best && !refused ? r.best.key : '';
      const options = option('', 'Choisir un site', refused) + choices.map((w) => option(w.key, w.name, w.key === current)).join('');
      q('#route-preview').innerHTML = `<p class="notice ${r.best ? 'good' : 'warning'}">${r.best ? `Site recommandé : ${esc(r.best.name)} — ${amount(r.best.cost)} (${num(r.best.delay)}\u00a0h)` : 'Aucun entrepôt admissible pour ce panier.'}</p>${routeTable(r)}${choices.length ? field('Site retenu par le gestionnaire', select('chosen', options)) : ''}${r.best ? button('Refuser la présélection', 'decline-site', 'ghost') : ''}`;
      listen('#decline-site', 'click', () => { refused = true; form.chosen.value = ''; N.flash('Présélection retirée. Choisissez un autre site ou conservez le brouillon.'); });
    }
    function save(confirm) {
      if (!form.reportValidity()) return;
      if (confirm && (!form.chosen || !form.chosen.value)) {
        if (!q('#route-preview').children.length) recommendation();
        else N.flash('Choisissez un site admissible.');
        return;
      }
      N.commit(
        () => N.saveOrder(N.app.state, { existing, clientID: form.client.value, lines: read(), confirm, warehouse: form.chosen?.value, promise: Number(form.promise.value), weights: prefill.weights, role: N.app.role }),
        confirm ? 'Commande confirmée et stock réservé.' : 'Brouillon enregistré.'
      );
    }
    init.forEach(insert);
    edit();
    if (prefill.lines) recommendation();
    form.addEventListener('input', (e) => { if (e.target.name !== 'chosen') { refused = false; edit(); } });
    listen('#add-line', 'click', () => { insert(); edit(); });
    listen('#compare-order', 'click', recommendation);
    listen('#save-draft', 'click', () => save(false));
    listen('#confirm-order', 'click', () => save(true));
    form.addEventListener('submit', (e) => e.preventDefault());
  }

  function orderDetails(key, triggerEl) {
    const s = N.app.state;
    const o = N.lookup(s, 'Fact_Commandes', 'CommandeID', key);
    if (!o) throw new Error('Commande inconnue.');
    const lines = N.orderLines(s, o);
    const current = ['Brouillon', 'Confirmée', 'En préparation'].includes(o.Statut);

    N.drawer(o.CommandeID, `<div class="stack">
      <div class="actions">${badge(o.Statut)}${pill(o.ClientID, 'blue')}${o.EntrepotID ? pill(o.EntrepotID) : ''}<strong class="num">${amount(o.MontantMAD)}</strong></div>
      <p class="fine">Saisie le ${esc(humanDate(o.CreeLe, true))} UTC — Promesse ${esc(humanDate(o.PromisLe, true))}${o.PromisLe ? ' UTC' : ''}</p>
      ${cellTable(['Produit', 'Demandé', 'Servi', 'Prix unitaire'], lines.map((l) => [l.ProduitID, l.Quantite, l.Servie, amount(l.PrixMAD)]), [1, 2, 3])}
      <div class="actions">
        ${o.Statut === 'Brouillon' ? button('Modifier / confirmer', 'edit-order', 'primary', 'edit') : ''}
        ${o.Statut === 'Confirmée' ? button('Lancer la préparation', 'prepare-order', 'primary', 'check') : ''}
        ${o.Statut === 'En préparation' ? button('Créer l’expédition', 'ship-order', 'primary', 'truck') : ''}
        ${['Expédiée', 'Livrée'].includes(o.Statut) ? button('Ouvrir le suivi', 'track-order', '', 'truck') : ''}
        ${current ? button('Annuler la commande', 'cancel-order', 'danger') : ''}
      </div>
    </div>`, triggerEl);

    const drawerRoot = document.getElementById('detail-drawer');
    drawerRoot.querySelector('#edit-order')?.addEventListener('click', N.guard(() => orderForm(o)));
    drawerRoot.querySelector('#prepare-order')?.addEventListener('click', N.guard(() =>
      N.commit(() => N.transition(s, o, 'préparer', { role: N.app.role }), 'Préparation démarrée.')
    ));
    drawerRoot.querySelector('#ship-order')?.addEventListener('click', N.guard(() => shipForm(o)));
    drawerRoot.querySelector('#track-order')?.addEventListener('click', N.guard(() => deliveryDetails(`LIV-${o.CommandeID}`)));
    drawerRoot.querySelector('#cancel-order')?.addEventListener('click', N.guard(() =>
      N.confirm(`Annuler ${o.CommandeID}\u00a0?`, 'La réservation éventuelle sera libérée.', () =>
        N.commit(() => N.transition(s, o, 'annuler', { role: N.app.role }), 'Commande annulée.')
      )
    ));
  }

  const inventoryTab = { current: 'stocks' };

  function stocks() {
    if (N.app.pendingHighlight) inventoryTab.current = 'stocks';
    const s = N.app.state;
    const t = s.tables;
    const prodNames = new Map(t.Dim_Produit.map((p) => [p.ProduitID, p.Produit]));

    const buildRows = () => t.Fact_Stocks.map((r) => ({
      ...r,
      Produit: prodNames.get(r.ProduitID),
      Disponible: N.available(r),
      Etat: N.available(r) === 0 ? 'Rupture' : N.available(r) < r.Seuil ? 'Sous seuil' : N.available(r) > r.Seuil * 3 ? 'Surstock' : 'Stable',
    }));

    const computeStocks = () => {
      const rows = buildRows();
      const ruptures = rows.filter((r) => r.Etat === 'Rupture');
      const low = rows.filter((r) => r.Etat === 'Sous seuil').length;
      const siteStats = t.Dim_Entrepot.map((w) => {
        const sr = rows.filter((r) => r.EntrepotID === w.EntrepotID);
        return { label: w.Entrepot, physique: N.sum(sr.map((x) => x.Physique)), reserve: N.sum(sr.map((x) => x.Reserve)), disponible: N.sum(sr.map((x) => x.Disponible)) };
      });
      return { rows, ruptures, low, siteStats };
    };

    const st = computeStocks();
    const insight = (d) => d.ruptures.length
      ? `${num(d.ruptures.length)}\u00a0références en rupture, ${num(d.low)}\u00a0sous seuil`
      : 'Tous les stocks sont disponibles';

    N.app.host.innerHTML = `${demoHeading(insight(st), 'WMS simulé — Soldes, mouvements et lecture de codes fictifs.', button('Scanner un code', 'scan-stock', '', 'scan') + button('Nouveau mouvement', 'new-stock', 'primary', 'plus'), 'Stocks')}
      <div class="stack">
        ${ruledStrip([
          { id: 'stk-disp', label: 'Unités disponibles', value: num(N.sum(st.rows.map((r) => r.Disponible))), note: 'Tous entrepôts' },
          { id: 'stk-rup', label: 'Références-site en rupture', value: num(st.ruptures.length), note: 'Disponible nul' },
          { id: 'stk-res', label: 'Unités réservées', value: num(N.sum(st.rows.map((r) => r.Reserve))), note: 'Commandes et WMS' },
          { id: 'stk-low', label: 'Sous seuil d’alerte', value: num(st.low), note: 'À réapprovisionner' },
        ], 'Indicateurs de stock')}
        ${chartPanel('wms-chart', 'Répartition des stocks par entrepôt', 'Unités disponibles, réservées et physiques par site', '', 'compact')}
        <section class="panel mobile-card-list">
          ${cardHead('Registre WMS', 'Quantités par référence et par site', `<div class="switch" aria-label="Vue du registre"><button type="button" id="stock-tab" class="${inventoryTab.current === 'stocks' ? 'active' : ''}" aria-pressed="${inventoryTab.current === 'stocks'}">Stocks</button><button type="button" id="movement-tab" class="${inventoryTab.current === 'moves' ? 'active' : ''}" aria-pressed="${inventoryTab.current === 'moves'}">Mouvements</button></div>`)}
          <div id="stock-table"></div>
        </section>
      </div>`;

    const drawWmsChart = (d) => {
      const tc = N.themeColors();
      plot('wms-chart', d.siteStats.map((x) => x.label), [
        { label: 'Disponible', data: d.siteStats.map((x) => x.disponible), colorKey: 'cobalt', borderRadius: 2 },
        { label: 'Réservé', data: d.siteStats.map((x) => x.reserve), colorKey: 'amber', borderRadius: 2 },
      ], { type: 'bar', zero: true });
      void tc;
    };
    drawWmsChart(st);

    const defs = inventoryTab.current === 'stocks'
      ? {
          rows: st.rows,
          rowKey: (r) => r.StockID,
          cols: [
            { key: 'ProduitID', title: 'Référence', format: (r) => rowButton(r.StockID, r.ProduitID) },
            { key: 'Produit', title: 'Désignation', wrap: true },
            { key: 'EntrepotID', title: 'Entrepôt' },
            { key: 'Physique', title: 'Physique', isNum: true },
            { key: 'Reserve', title: 'Réservé', isNum: true },
            { key: 'Disponible', title: 'Disponible', isNum: true },
            { key: 'Securite', title: 'Sécurité', isNum: true },
            { key: 'Seuil', title: 'Seuil', isNum: true },
            { key: 'Etat', title: 'État', role: 'status', format: (r) => badge(r.Etat) },
          ],
          filters: [{ key: 'Etat', label: 'Tous les états', values: ['Rupture', 'Sous seuil', 'Stable', 'Surstock'] }],
          action: (key, trigger) => stockForm(buildRows().find((r) => r.StockID === key), trigger),
          compactToggle: true,
          mobileCards: true,
        }
      : {
          rows: [...t.Fact_MouvementsStocks].reverse(),
          rowKey: (r) => r.MouvementID,
          cols: [
            { key: 'MouvementID', title: 'Mouvement' },
            { key: 'Horodatage', title: 'UTC', format: (r) => esc(humanDate(r.Horodatage, true)) },
            { key: 'EntrepotID', title: 'Entrepôt' },
            { key: 'ProduitID', title: 'Référence' },
            { key: 'Type', title: 'Type' },
            { key: 'Variation', title: 'Δ Physique', isNum: true },
            { key: 'VariationReserve', title: 'Δ Réservé', isNum: true },
            { key: 'Reference', title: 'Pièce liée' },
          ],
          filters: [],
          compactToggle: true,
          mobileCards: true,
        };
    defs.filters.push({ key: 'EntrepotID', label: 'Tous les entrepôts', values: t.Dim_Entrepot.map((w) => w.EntrepotID) });

    const tableCtrl = interactiveTable(q('#stock-table'), defs);

    const hl = N.app.pendingHighlight;
    if (hl?.product) {
      tableCtrl?.setSearch(hl.product);
      N.app.pendingHighlight = null;
    }
    if (hl?.filter?.Etat && inventoryTab.current === 'stocks') {
      N.app.pendingHighlight = null;
      tableCtrl?.setFilter('Etat', hl.filter.Etat);
      tableCtrl?.updateRows(st.rows, { highlightKeys: st.ruptures.map((r) => r.StockID) });
    }

    listen('#stock-tab', 'click', () => {
      if (inventoryTab.current === 'stocks') return;
      inventoryTab.current = 'stocks';
      N.renderRoute(false, { preserveScroll: window.scrollY });
    });
    listen('#movement-tab', 'click', () => {
      if (inventoryTab.current === 'moves') return;
      inventoryTab.current = 'moves';
      N.renderRoute(false, { preserveScroll: window.scrollY });
    });
    listen('#new-stock', 'click', () => stockForm());
    listen('#scan-stock', 'click', scanForm);

    N.app.screenRefresh = () => {
      const next = computeStocks();
      const h1 = N.app.host.querySelector('.heading h1');
      if (h1) h1.textContent = insight(next);
      q('#stk-disp').textContent = num(N.sum(next.rows.map((r) => r.Disponible)));
      q('#stk-rup').textContent = num(next.ruptures.length);
      q('#stk-res').textContent = num(N.sum(next.rows.map((r) => r.Reserve)));
      q('#stk-low').textContent = num(next.low);
      drawWmsChart(next);
      tableCtrl?.updateRows(inventoryTab.current === 'stocks' ? next.rows : [...t.Fact_MouvementsStocks].reverse());
    };
  }

  function stockForm(row = {}) {
    const s = N.app.state;
    N.modal('Mouvement de stock', `<form id="stock-form" class="form-layout">
      <div class="grid two">${field('Entrepôt', select('w', warehouseOptions(s, row.EntrepotID)))}${field('Produit', select('p', productOptions(s, row.ProduitID)))}</div>
      <div class="grid two">${field('Opération', select('type', ['Réception', 'Sortie', 'Réservation', 'Libération', 'Ajustement', 'Transfert'].map((a) => option(a, a)).join('')))}${field('Quantité', input('q', 'number', 1, 'min="0" max="1000000" required'))}</div>
      <div id="destination" hidden>${field('Entrepôt de destination', select('destination', warehouseOptions(s, '', 'Choisir un autre site')))}</div>
      <p class="notice" id="stock-hint"></p>
      <div class="actions"><button class="btn primary" type="submit">Enregistrer le mouvement</button></div>
    </form>`);
    const form = q('#stock-form');
    function hint() {
      const a = N.stock(s, form.w.value, form.p.value);
      q('#destination').hidden = form.type.value !== 'Transfert';
      q('#stock-hint').textContent = `Physique\u00a0: ${num(a?.Physique)} — Réservé\u00a0: ${num(a?.Reserve)} — Disponible\u00a0: ${num(N.available(a))}${form.type.value === 'Ajustement' ? ' — Saisissez le nouveau total physique.' : ''}`;
    }
    hint();
    listen('#stock-form', 'change', hint);
    listen('#stock-form', 'submit', (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      N.commit(() => N.stockOperation(s, { ...data, q: Number(data.q), role: N.app.role }), 'Mouvement enregistré.');
    });
  }

  function scanForm() {
    const s = N.app.state;
    N.modal('Scanner un code fictif', `<form id="scan-form" class="form-layout">
      ${field('Code produit ou suivi colis', input('code', 'text', '', 'placeholder="DEMO000000001 ou NX-…" required'))}
      <p class="fine">Codes de démonstration inspirés du flux GS1. Exemple\u00a0: ${esc(s.tables.Dim_Produit[0].CodeDemo)}.</p>
      <div id="scan-result"></div>
      <div><button class="btn primary" type="submit">Lire le code</button></div>
    </form>`);
    listen('#scan-form', 'submit', (e) => {
      e.preventDefault();
      const code = e.target.code.value.trim().toUpperCase();
      const p = N.lookup(s, 'Dim_Produit', 'CodeDemo', code);
      const l = N.lookup(s, 'Fact_Livraisons', 'Suivi', code);
      if (!p && !l) throw new Error('Code inconnu. Vérifiez la référence ou le numéro de suivi.');
      N.trail(s, 'Lecture de code fictif', code, N.app.role);
      N.persist();
      q('#scan-result').innerHTML = `<p class="notice good">${esc(p ? `${p.ProduitID} — ${p.Produit}` : `${l.CommandeID} — ${l.Statut}`)}</p><div class="actions">${button(p ? 'Voir les stocks' : 'Ouvrir le suivi', 'scan-next', 'ghost')}</div>`;
      listen('#scan-next', 'click', () => {
        if (l) { deliveryDetails(l.LivraisonID); return; }
        N.navigate('stocks', { product: p.ProduitID });
      });
    });
  }

  function shipForm(o) {
    const s = N.app.state;
    N.modal('Créer une expédition', `<form id="ship-form" class="form-layout">
      <p>${esc(o.CommandeID)} — ${esc(o.EntrepotID)} — Promis le ${esc(humanDate(o.PromisLe, true))} UTC</p>
      ${field('Transporteur', select('carrier', s.tables.Dim_Transporteur.map((c) => option(c.TransporteurID, c.Transporteur)).join('')))}
      <p class="notice" id="shipment-estimate"></p>
      <div><button type="submit" class="btn primary">Expédier et générer le suivi</button></div>
    </form>`);
    const form = q('#ship-form');
    function estimate() {
      const c = N.lookup(s, 'Dim_Transporteur', 'TransporteurID', form.carrier.value);
      const r = N.transportEstimate(s, o, c);
      q('#shipment-estimate').textContent = `${amount(r.cout)} — ${r.delai}\u00a0h de transport estimées (${r.km}\u00a0km fictifs)`;
    }
    estimate();
    listen('#ship-form', 'change', estimate);
    listen('#ship-form', 'submit', (e) => {
      e.preventDefault();
      N.commit(() => N.transition(s, o, 'expédier', { carrier: form.carrier.value, role: N.app.role }), 'Expédition créée et unités déduites.');
    });
  }

  function deliveryDetails(key, triggerEl) {
    const s = N.app.state;
    const l = N.lookup(s, 'Fact_Livraisons', 'LivraisonID', key);
    if (!l) throw new Error('Expédition introuvable.');
    const o = N.lookup(s, 'Fact_Commandes', 'CommandeID', l.CommandeID);
    N.drawer(l.Suivi, `<div class="stack">
      <div class="actions">${badge(l.Statut)}${l.ATemps === 0 ? badge('En retard') : l.ATemps === 1 ? pill('À temps', 'green') : ''}${pill(l.EntrepotID, 'blue')}</div>
      ${cellTable(
        ['Commande', 'Transporteur', 'Coût', 'Expédition UTC', 'Promesse UTC', 'Livraison UTC'],
        [[l.CommandeID, N.lookup(s, 'Dim_Transporteur', 'TransporteurID', l.TransporteurID)?.Transporteur, amount(l.CoutMAD), humanDate(l.ExpedieLe, true), humanDate(l.PromisLe, true), humanDate(l.LivreLe, true)]],
        [2]
      )}
      ${l.Statut === 'En transit' ? `<form id="deliver-form" class="form-layout">${field('Heures à avancer dans la simulation', input('hours', 'number', 24, 'min="1" max="240" required'))}<p class="fine">Horloge actuelle\u00a0: ${esc(humanDate(s.horloge, true))} UTC. La date enregistrée ajoute la durée saisie.</p><div><button class="btn primary" type="submit">Enregistrer la livraison</button></div></form>` : ''}
    </div>`, triggerEl);

    document.getElementById('detail-drawer').querySelector('#deliver-form')?.addEventListener('submit', N.guard((e) => {
      e.preventDefault();
      N.commit(() => N.transition(s, o, 'livrer', { heures: Number(e.target.hours.value), role: N.app.role }), 'Livraison enregistrée.');
    }));
  }

  function transport() {
    const s = N.app.state;
    const t = s.tables;
    const buildShipping = () => [...t.Fact_Livraisons].reverse().map((l) => ({
      ...l,
      Transporteur: N.lookup(s, 'Dim_Transporteur', 'TransporteurID', l.TransporteurID)?.Transporteur,
      Ponctualite: l.ATemps === 1 ? 'À temps' : l.ATemps === 0 ? 'En retard' : 'En transit',
    }));

    const buildPerf = (rows) => t.Dim_Transporteur.map((c) => {
      const a = rows.filter((l) => l.Statut === 'Livrée' && l.TransporteurID === c.TransporteurID);
      return [
        c.Transporteur,
        num(a.length),
        pct(N.ratio(a.filter((l) => l.ATemps).length, a.length)),
        amount(N.mean(a.map((l) => l.CoutMAD))),
        N.mean(a.map((l) => l.DelaiHeures)) === null ? '—' : `${num(N.mean(a.map((l) => l.DelaiHeures)))}\u00a0h`,
      ];
    });

    const rows = buildShipping();
    const inTransit = rows.filter((r) => r.Statut === 'En transit').length;
    const delivered = rows.filter((r) => r.Statut === 'Livrée');
    const otd = N.ratio(delivered.filter((r) => r.ATemps === 1).length, delivered.length);
    const insight = (list) => {
      const tr = list.filter((r) => r.Statut === 'En transit').length;
      const dl = list.filter((r) => r.Statut === 'Livrée');
      const rate = N.ratio(dl.filter((r) => r.ATemps === 1).length, dl.length);
      return `${num(tr)}\u00a0expéditions en transit, ponctualité à ${pct(rate)}`;
    };

    N.app.host.innerHTML = `${demoHeading(insight(rows), 'TMS simulé — Suivi colis, ponctualité et transporteurs.', button('Créer une expédition', 'ship-select', 'primary', 'plus'), 'Transport')}
      <div class="stack">
        <div class="grid asymmetric">
          <section class="panel" id="carrier-perf-panel">${cardHead('Performance des transporteurs', 'Expéditions livrées dans le jeu fictif')}${cellTable(['Transporteur', 'Livraisons', 'OTD', 'Coût moyen', 'Délai'], buildPerf(rows), [1, 2, 3, 4])}</section>
          <section class="panel">
            ${cardHead('Corridors logistiques Maroc', 'Distances depuis Casablanca, Tanger et Marrakech')}
            <div class="pad form-layout">
              ${field('Destination', select('route-city', N.citiesOptions(), 'id="route-city"'))}
            </div>
            <div class="geo-stage">
              <img class="geo-stage-fallback logo-light" src="assets/img/maroc-reseau-clair.webp" alt="Carte fixe des corridors Maroc">
              <img class="geo-stage-fallback logo-dark" src="assets/img/maroc-reseau-sombre.webp" alt="Carte fixe des corridors Maroc">
              <canvas id="vip-routes-3d" role="img" aria-label="Carte des corridors de livraison au Maroc"></canvas>
            </div>
            <div id="routes-site"></div>
          </section>
        </div>
        <section class="panel mobile-card-list">
          ${cardHead('Suivi des expéditions', 'Sélectionnez un suivi pour ouvrir le tiroir de livraison')}
          <div id="shipping-table"></div>
        </section>
      </div>`;

    function showRoutes() {
      const city = q('#route-city').value;
      const i = N.cityOrder.indexOf(city);
      q('#routes-site').innerHTML = cellTable(['Origine', `Distance vers ${city}`], t.Dim_Entrepot.map((w) => [w.Entrepot, `${N.routeKm[w.EntrepotID][i]}\u00a0km`]), [1]);
      N.VIP?.mountRoutes3D(q('#vip-routes-3d'), city);
    }
    showRoutes();
    listen('#route-city', 'change', showRoutes);

    listen('#ship-select', 'click', () => {
      const prep = t.Fact_Commandes.filter((o) => o.Statut === 'En préparation');
      if (!prep.length) {
        N.modal('Créer une expédition', `<p class="notice warning">Aucune commande en préparation.</p><div class="actions">${link('Ouvrir les commandes', '#commandes', 'primary', 'cart')}</div>`);
        return;
      }
      N.modal('Sélectionner une commande', `<form id="pick-shipment" class="form-layout">${field('Commande préparée', select('order', prep.map((o) => option(o.CommandeID, `${o.CommandeID} — ${o.EntrepotID}`)).join('')))}<div><button class="btn primary" type="submit">Continuer</button></div></form>`);
      listen('#pick-shipment', 'submit', (e) => {
        e.preventDefault();
        shipForm(N.lookup(s, 'Fact_Commandes', 'CommandeID', e.target.order.value));
      });
    });

    const tableCtrl = interactiveTable(q('#shipping-table'), {
      rows,
      rowKey: (r) => r.LivraisonID,
      cols: [
        { key: 'Suivi', title: 'Suivi', format: (r) => copyId(r.LivraisonID, r.Suivi) },
        { key: 'CommandeID', title: 'Commande' },
        { key: 'Transporteur', title: 'Transporteur' },
        { key: 'EntrepotID', title: 'Entrepôt' },
        { key: 'CoutMAD', title: 'Coût', isNum: true, format: (r) => `<span class="num">${esc(amount(r.CoutMAD))}</span>` },
        { key: 'LivreLe', title: 'Livraison', format: (r) => esc(humanDate(r.LivreLe)) },
        { key: 'Ponctualite', title: 'Ponctualité', role: 'status', format: (r) => r.Ponctualite === 'À temps' ? pill('À temps', 'green') : badge(r.Ponctualite) },
      ],
      filters: [
        { key: 'Ponctualite', label: 'Tous les statuts', values: ['En transit', 'À temps', 'En retard'] },
        { key: 'Transporteur', label: 'Tous les transporteurs', values: t.Dim_Transporteur.map((c) => c.Transporteur) },
      ],
      action: (key, trigger) => deliveryDetails(key, trigger),
      compactToggle: true,
      mobileCards: true,
    });

    const hl = N.app.pendingHighlight;
    if (hl?.filter?.Ponctualite) {
      N.app.pendingHighlight = null;
      tableCtrl?.setFilter('Ponctualite', hl.filter.Ponctualite);
      tableCtrl?.updateRows(rows, { highlightKeys: rows.filter((r) => r.Ponctualite === hl.filter.Ponctualite).slice(0, 12).map((r) => r.LivraisonID) });
    }

    N.app.screenRefresh = () => {
      const nextRows = buildShipping();
      const h1 = N.app.host.querySelector('.heading h1');
      if (h1) h1.textContent = insight(nextRows);
      const perfPanel = q('#carrier-perf-panel');
      if (perfPanel) {
        perfPanel.innerHTML = `${cardHead('Performance des transporteurs', 'Expéditions livrées dans le jeu fictif')}${cellTable(['Transporteur', 'Livraisons', 'OTD', 'Coût moyen', 'Délai'], buildPerf(nextRows), [1, 2, 3, 4])}`;
      }
      tableCtrl?.updateRows(nextRows);
    };
    void inTransit; void otd;
  }

  function returns() {
    const s = N.app.state;
    const insight = () => {
      const pending = s.tables.Fact_Retours.filter((r) => r.Statut === 'À contrôler').length;
      return pending ? `${num(pending)}\u00a0retours à contrôler` : 'Tous les retours sont traités';
    };

    N.app.host.innerHTML = `${demoHeading(insight(), 'Enregistrez les demandes et contrôlez la revendabilité avant réintégration.', button('Enregistrer un retour', 'new-return', 'primary', 'plus'), 'Retours')}<section class="panel mobile-card-list">${cardHead('Historique des retours', 'Les retours en attente restent hors du stock disponible')}<div id="return-table"></div></section>`;

    const tableCtrl = interactiveTable(q('#return-table'), {
      rows: [...s.tables.Fact_Retours].reverse(),
      rowKey: (r) => r.RetourID,
      cols: [
        { key: 'RetourID', title: 'Retour', format: (r) => copyId(r.RetourID) },
        { key: 'CommandeID', title: 'Commande' },
        { key: 'ProduitID', title: 'Produit' },
        { key: 'EntrepotID', title: 'Entrepôt' },
        { key: 'Quantite', title: 'Unités', isNum: true },
        { key: 'Motif', title: 'Motif', wrap: true },
        { key: 'Statut', title: 'Statut', role: 'status', format: (r) => badge(r.Statut) },
      ],
      filters: [{ key: 'Statut', label: 'Tous les statuts', values: ['À contrôler', 'Réintégré', 'Non revendable'] }],
      action: (key, trigger) => returnDetails(key, trigger),
      compactToggle: true,
      mobileCards: true,
    });

    listen('#new-return', 'click', () => {
      N.modal('Enregistrer un retour', `<form id="return-form" class="form-layout">
        <div class="grid two">${field('Code de commande livrée', input('order', 'text', '', 'placeholder="CMD-000001" required'))}${field('Produit', select('product', productOptions(s, ''), 'required'))}</div>
        <div class="grid two">${field('Quantité', input('quantity', 'number', 1, 'min="1" required'))}${field('Motif', select('reason', ['Rétractation', 'Endommagé', 'Erreur de préparation', 'Défaut produit'].map((x) => option(x, x)).join('')))}</div>
        <div><button class="btn primary" type="submit">Enregistrer pour contrôle</button></div>
      </form>`);
      listen('#return-form', 'submit', (e) => {
        e.preventDefault();
        const f = e.target;
        const order = N.lookup(s, 'Fact_Commandes', 'CommandeID', f.order.value.trim().toUpperCase());
        N.commit(() => N.recordReturn(s, { order, p: f.product.value, q: Number(f.quantity.value), reason: f.reason.value, role: N.app.role }), 'Retour enregistré.');
      });
    });

    N.app.screenRefresh = () => {
      const h1 = N.app.host.querySelector('.heading h1');
      if (h1) h1.textContent = insight();
      tableCtrl?.updateRows([...s.tables.Fact_Retours].reverse());
    };
  }

  function returnDetails(key, triggerEl) {
    const s = N.app.state;
    const r = N.lookup(s, 'Fact_Retours', 'RetourID', key);
    N.drawer(r.RetourID, `<div class="stack">
      <div class="actions">${badge(r.Statut)}${pill(r.CommandeID, 'blue')}${pill(r.ProduitID)}<strong class="num">${num(r.Quantite)}\u00a0unité(s)</strong></div>
      <p>${esc(r.Motif)}</p>
      ${r.Statut === 'À contrôler' ? `<div class="actions">${button('Revendable · réintégrer', 'resell', 'primary', 'check')}${button('Non revendable', 'discard', 'danger')}</div>` : ''}
    </div>`, triggerEl);

    const drawerRoot = document.getElementById('detail-drawer');
    for (const [id, resell] of [['#resell', true], ['#discard', false]]) {
      drawerRoot.querySelector(id)?.addEventListener('click', N.guard(() =>
        N.commit(() => N.inspectReturn(s, r, resell, N.app.role), 'Contrôle qualité enregistré.')
      ));
    }
  }

  Object.assign(N, { dashboard, orders, stocks, transport, returns, orderForm, orderDetails, routeTable, deliveryDetails, listen, demoHeading });
})(globalThis.Nexa ||= {});
