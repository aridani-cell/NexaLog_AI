(function (N) {
  'use strict';

  const app = {
    state: null,
    host: document.getElementById('main'),
    page: 'dashboard',
    role: 'Pilotage',
    saving: false,
    storage: true,
    collapsed: false,
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    screenRefresh: null,
    pendingHighlight: null,
  };

  const sidebar = document.getElementById('sidebar');
  const toolbar = document.getElementById('toolbar');
  const mobileNav = document.getElementById('mobile-nav');
  const dialog = document.getElementById('dialog');
  const content = document.getElementById('dialog-content');
  const drawerEl = document.getElementById('detail-drawer');
  const drawerContent = document.getElementById('drawer-content');
  const toastRegion = document.getElementById('toast');
  const soutenanceBar = document.getElementById('soutenance-bar');
  const backdrop = document.getElementById('nav-backdrop');
  const navTooltip = document.getElementById('nav-tooltip');
  const mobile = matchMedia('(max-width: 899px)');

  const pages = {
    dashboard: N.dashboard,
    commandes: N.orders,
    stocks: N.stocks,
    transport: N.transport,
    retours: N.returns,
    intelligence: N.intelligence,
    exports: N.exportsView,
    ...N.dossierViews,
  };
  const names = [...N.modules, ...N.sections];

  let returnFocusModal;
  let returnFocusDrawer;
  let menuOpen = false;
  let writeQueue = Promise.resolve();
  let activeVT = null;
  let lastPointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let lastCriticalCount = -1;
  const recentItems = [];

  document.addEventListener('pointerdown', (e) => {
    lastPointer = { x: e.clientX, y: e.clientY };
  }, { passive: true, capture: true });

  function prefsGet(key) {
    try { return localStorage.getItem(`nexalog-${key}`); } catch { return null; }
  }

  function prefsSet(key, value) {
    try { localStorage.setItem(`nexalog-${key}`, value); } catch {}
  }

  function syncBackgroundInert() {
    const anyModal = dialog.open || drawerEl.open || menuOpen;
    const hideChrome = dialog.open || drawerEl.open;
    const shell = document.querySelector('.shell');
    const skip = document.querySelector('.skip');
    const topBtn = document.getElementById('back-to-top');
    const stickyBand = document.getElementById('sticky-kpi-band');

    if (shell) shell.inert = anyModal;
    if (skip) skip.inert = anyModal;
    if (mobileNav) mobileNav.inert = anyModal;
    if (stickyBand) stickyBand.inert = anyModal || !stickyBand.classList.contains('is-visible');
    if (topBtn) topBtn.inert = anyModal || !topBtn.classList.contains('is-visible');
    if (soutenanceBar) soutenanceBar.inert = anyModal || soutenanceBar.hidden;
    if (sidebar) sidebar.inert = hideChrome || (mobile.matches && !menuOpen);
  }

  function flash(message, opts = {}) {
    const config = typeof opts === 'boolean' ? { error: opts } : opts;
    const error = Boolean(config.error);
    const undo = typeof config.undo === 'function' ? config.undo : null;
    const duration = config.duration ?? (undo ? 6000 : 4800);

    while (toastRegion.children.length >= 3) {
      toastRegion.firstElementChild?.remove();
    }

    const item = document.createElement('div');
    item.className = `toast-item${error ? ' is-error' : ''}`;
    item.setAttribute('role', 'status');

    const text = document.createElement('span');
    text.textContent = message;
    item.append(text);

    let timerId;
    let remaining = duration;
    let startedAt = Date.now();
    let paused = false;
    let dismissed = false;

    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timerId);
      if (N.motion?.enabled?.() && item.animate && item.isConnected) {
        const anim = item.animate(
          [
            { opacity: 1, transform: 'perspective(700px) translate3d(0, 0, 0) scale(1)' },
            { opacity: 0, transform: 'perspective(700px) translate3d(0, 10px, -16px) scale(0.97)' },
          ],
          { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
        );
        anim.onfinish = anim.oncancel = () => item.remove();
      } else {
        item.remove();
      }
    };

    const scheduleDismiss = () => {
      clearTimeout(timerId);
      if (paused) return;
      startedAt = Date.now();
      timerId = setTimeout(dismiss, remaining);
    };

    item.addEventListener('mouseenter', () => {
      paused = true;
      remaining = Math.max(400, remaining - (Date.now() - startedAt));
      clearTimeout(timerId);
    });
    item.addEventListener('mouseleave', () => {
      paused = false;
      scheduleDismiss();
    });
    item.addEventListener('focusin', () => {
      paused = true;
      remaining = Math.max(400, remaining - (Date.now() - startedAt));
      clearTimeout(timerId);
    });
    item.addEventListener('focusout', () => {
      paused = false;
      scheduleDismiss();
    });

    if (undo) {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'toast-undo';
      undoBtn.textContent = 'Annuler';
      undoBtn.onclick = guard(async () => {
        dismiss();
        await undo();
      });
      item.append(undoBtn);
    }

    toastRegion.append(item);
    scheduleDismiss();
  }

  function guard(fn) {
    return async (...args) => {
      try {
        return await fn(...args);
      } catch (error) {
        flash(error.message || String(error), { error: true });
      }
    };
  }

  function trapTab(container, event) {
    if (event.key !== 'Tab') return;
    const focusable = [...container.querySelectorAll('a[href], button:not(:disabled), input:not([disabled]):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function modal(title, body, opts = {}) {
    content.innerHTML = `<div class="dialog-head"><h2 id="modal-title">${N.esc(title)}</h2><button type="button" class="icon-btn" aria-label="Fermer">${N.icon('close')}</button></div><div class="dialog-body">${body}</div>`;
    content.querySelector('.dialog-head button').onclick = closeModal;
    dialog.className = `modal${opts.wide ? ' modal-wide' : ''}`;
    dialog.style.setProperty('--origin-x', `${Math.round(lastPointer.x)}px`);
    dialog.style.setProperty('--origin-y', `${Math.round(lastPointer.y)}px`);
    if (!dialog.open) {
      returnFocusModal = document.activeElement;
      dialog.showModal();
    }
    dialog.setAttribute('aria-labelledby', 'modal-title');
    syncBackgroundInert();
    (content.querySelector('input:not([hidden]),select,textarea,.dialog-head button') || dialog).focus();
  }

  function closeModal() {
    if (dialog.open) dialog.close();
  }

  function drawer(title, body, triggerEl) {
    drawerContent.innerHTML = `<div class="dialog-head"><h2 id="drawer-title">${N.esc(title)}</h2><button type="button" class="icon-btn" aria-label="Fermer">${N.icon('close')}</button></div><div class="dialog-body">${body}</div>`;
    drawerContent.querySelector('.dialog-head button').onclick = closeDrawer;
    if (!drawerEl.open) {
      returnFocusDrawer = triggerEl || document.activeElement;
      drawerEl.showModal();
    }
    drawerEl.setAttribute('aria-labelledby', 'drawer-title');
    syncBackgroundInert();
    (drawerContent.querySelector('button, a, input, select') || drawerEl).focus();
  }

  function closeDrawer() {
    if (drawerEl.open) drawerEl.close();
  }

  function closeDialogs() {
    closeModal();
    closeDrawer();
  }

  dialog.addEventListener('close', () => {
    syncBackgroundInert();
    if (returnFocusModal?.isConnected) returnFocusModal.focus({ preventScroll: true });
    returnFocusModal = null;
  });

  drawerEl.addEventListener('close', () => {
    syncBackgroundInert();
    if (returnFocusDrawer?.isConnected) returnFocusDrawer.focus({ preventScroll: true });
    returnFocusDrawer = null;
  });

  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeModal(); });
  drawerEl.addEventListener('click', (e) => { if (e.target === drawerEl) closeDrawer(); });
  dialog.addEventListener('keydown', (e) => trapTab(dialog, e));
  drawerEl.addEventListener('keydown', (e) => trapTab(drawerEl, e));

  function confirm(title, desc, yes) {
    modal(title, `<div class="form-layout"><p>${N.esc(desc)}</p><div class="actions">${N.button('Confirmer', 'modal-yes', 'primary')}${N.button('Revenir', 'modal-no')}</div></div>`);
    document.getElementById('modal-yes').onclick = guard(yes);
    document.getElementById('modal-no').onclick = closeModal;
  }

  function persist() {
    if (!app.storage) return Promise.resolve(false);
    const next = app.state;
    writeQueue = writeQueue.catch(() => {}).then(() => N.storage('save', next));
    return writeQueue.then(() => true).catch(() => {
      flash('Échec de l’enregistrement navigateur. Exportez une sauvegarde JSON.', { error: true });
      return false;
    });
  }

  async function commit(change, message, opts = {}) {
    if (app.saving) return;
    app.saving = true;
    const trigger = opts.trigger || document.activeElement?.closest?.('.btn');
    let savedHTML = '';
    if (trigger && trigger.isConnected) {
      const rect = trigger.getBoundingClientRect();
      if (rect.width) trigger.style.minWidth = `${Math.round(rect.width)}px`;
      savedHTML = trigger.innerHTML;
      trigger.setAttribute('aria-busy', 'true');
      trigger.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>En cours…</span>`;
    }

    try {
      const before = app.state;
      const auditSize = before.audit?.length || 0;
      change();
      N.syncCalendar(app.state);
      const saved = await persist();
      if (before !== app.state) N.depot.record(app.state, null);
      else if (app.state.audit?.length > auditSize) N.depot.record(app.state, app.state.audit.at(-1));
      if (!opts.keepOpen) closeDialogs();
      refresh(opts.refreshMeta || {});

      if (trigger && trigger.isConnected && !opts.keepOpen) {
        trigger.removeAttribute('aria-busy');
        trigger.innerHTML = `<svg class="btn-check-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5"/></svg><span>Effectué</span>`;
        setTimeout(() => {
          if (trigger.isConnected) {
            trigger.innerHTML = savedHTML;
            trigger.style.minWidth = '';
          }
        }, 500);
      } else if (trigger && trigger.isConnected) {
        trigger.removeAttribute('aria-busy');
        trigger.innerHTML = savedHTML;
        trigger.style.minWidth = '';
      }

      if (saved) flash(message, { undo: opts.undo });
      else flash(`${message} Session volatile. Utilisez la sauvegarde JSON.`, { error: true });
    } catch (err) {
      if (trigger && trigger.isConnected) {
        trigger.removeAttribute('aria-busy');
        trigger.innerHTML = savedHTML;
        trigger.style.minWidth = '';
      }
      throw err;
    } finally {
      app.saving = false;
    }
  }

  function navigate(page, highlight = null) {
    if (!Object.hasOwn(pages, page)) page = 'dashboard';
    app.pendingHighlight = highlight;
    closeDialogs();
    if (app.page === page) {
      if (location.hash !== `#${page}`) history.replaceState(history.state, '', `#${page}`);
      if (highlight) renderRoute(false);
      else refresh();
      N.motion.toTop();
    } else {
      location.hash = page;
    }
  }

  function recordRecent(entry) {
    const idx = recentItems.findIndex((r) => r.id === entry.id && r.kind === entry.kind);
    if (idx >= 0) recentItems.splice(idx, 1);
    recentItems.unshift(entry);
    if (recentItems.length > 5) recentItems.length = 5;
  }

  function highlightMatch(text, needle) {
    const str = String(text ?? '');
    if (!needle) return N.esc(str);
    const normStr = str.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    const pos = normStr.indexOf(needle);
    if (pos < 0) return N.esc(str);
    return `${N.esc(str.slice(0, pos))}<mark>${N.esc(str.slice(pos, pos + needle.length))}</mark>${N.esc(str.slice(pos + needle.length))}`;
  }

  function search() {
    modal('Recherche NexaLog AI', `<label class="field">Écran, commande ou référence<input type="search" id="search-all" placeholder="Tapez un écran, CMD-… ou SKU-…" autocomplete="off" aria-autocomplete="list" aria-controls="search-results"></label><div id="search-results" class="search-results" role="listbox" aria-label="Résultats de recherche"></div>`);
    const inputEl = document.getElementById('search-all');
    const resultsHost = document.getElementById('search-results');
    let selectedIndex = 0;
    const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

    function getItems() {
      return [...resultsHost.querySelectorAll('.palette-item')];
    }

    function setSelected(nextIndex) {
      const items = getItems();
      if (!items.length) { selectedIndex = -1; inputEl.removeAttribute('aria-activedescendant'); return; }
      selectedIndex = ((nextIndex % items.length) + items.length) % items.length;
      items.forEach((el, idx) => {
        const isSel = idx === selectedIndex;
        el.setAttribute('aria-selected', String(isSel));
        if (isSel) {
          el.id ||= `pal-opt-${idx}`;
          inputEl.setAttribute('aria-activedescendant', el.id);
          el.scrollIntoView({ block: 'nearest' });
        }
      });
    }

    function show() {
      const raw = inputEl.value.trim();
      const value = normalize(raw);
      const matches = names.filter(([, label]) => normalize(label).includes(value)).slice(0, 6);
      const warehouses = value.length >= 2 ? app.state.tables.Dim_Entrepot.filter((w) => normalize(`${w.EntrepotID} ${w.Entrepot} ${w.Ville || ''}`).includes(value)) : [];
      const orders = value.length >= 2 ? [...app.state.tables.Fact_Commandes].reverse().filter((o) => normalize(o.CommandeID).includes(value)).slice(0, 4) : [];
      const products = value.length >= 2 ? app.state.tables.Dim_Produit.filter((p) => normalize(`${p.ProduitID} ${p.Produit}`).includes(value)).slice(0, 4) : [];
      const rules = value.length >= 2 && N.rules ? N.rules.filter(([id, txt]) => normalize(`${id} ${txt}`).includes(value)).slice(0, 4) : [];
      const kpis = value.length >= 2 && N.kpis ? N.kpis.filter(([id, name]) => normalize(`${id} ${name}`).includes(value)).slice(0, 4) : [];

      const parts = [];
      if (!value && recentItems.length) {
        parts.push(`<div class="palette-group-title">Récents</div>`);
        parts.push(...recentItems.map((r) => `<button type="button" role="option" class="palette-item" data-kind="${r.kind}" data-id="${N.esc(r.id)}"><span>${N.esc(r.label)}</span><span class="palette-item-meta">${N.esc(r.meta)}</span></button>`));
      }
      if (matches.length) {
        parts.push(`<div class="palette-group-title">Écrans</div>`);
        parts.push(...matches.map(([id, label]) => `<button type="button" role="option" class="palette-item" data-kind="page" data-id="${N.esc(id)}"><span>${highlightMatch(label, value)}</span><span class="palette-item-meta">${N.modules.some((m) => m[0] === id) ? 'Espace op.' : 'Dossier'}</span></button>`));
      }
      if (warehouses.length) {
        parts.push(`<div class="palette-group-title">Entrepôts</div>`);
        parts.push(...warehouses.map((w) => `<button type="button" role="option" class="palette-item" data-kind="warehouse" data-id="${N.esc(w.EntrepotID)}"><span>${highlightMatch(w.Entrepot, value)}</span><span class="palette-item-meta">${N.esc(w.EntrepotID)}</span></button>`));
      }
      if (orders.length) {
        parts.push(`<div class="palette-group-title">Commandes</div>`);
        parts.push(...orders.map((o) => `<button type="button" role="option" class="palette-item" data-kind="order" data-id="${N.esc(o.CommandeID)}" data-order="${N.esc(o.CommandeID)}"><span>${highlightMatch(o.CommandeID, value)}</span><span class="palette-item-meta">${N.esc(o.Statut)}</span></button>`));
      }
      if (products.length) {
        parts.push(`<div class="palette-group-title">Produits</div>`);
        parts.push(...products.map((p) => `<button type="button" role="option" class="palette-item" data-kind="product" data-id="${N.esc(p.ProduitID)}" data-product="${N.esc(p.ProduitID)}"><span>${highlightMatch(`${p.ProduitID} — ${p.Produit}`, value)}</span><span class="palette-item-meta">${N.esc(p.Categorie)}</span></button>`));
      }
      if (rules.length) {
        parts.push(`<div class="palette-group-title">Règles de gestion</div>`);
        parts.push(...rules.map(([id, txt]) => `<button type="button" role="option" class="palette-item" data-kind="rule" data-id="${N.esc(id)}"><span>${highlightMatch(`${id} — ${txt}`, value)}</span><span class="palette-item-meta">Règle</span></button>`));
      }
      if (kpis.length) {
        parts.push(`<div class="palette-group-title">Indicateurs KPI</div>`);
        parts.push(...kpis.map(([id, name]) => `<button type="button" role="option" class="palette-item" data-kind="kpi" data-id="${N.esc(id)}"><span>${highlightMatch(`${id} — ${name}`, value)}</span><span class="palette-item-meta">KPI</span></button>`));
      }

      resultsHost.innerHTML = parts.join('') || '<p class="fine">Aucun résultat.</p>';
      resultsHost.querySelectorAll('.palette-item').forEach((btn, idx) => {
        btn.id = `pal-opt-${idx}`;
        btn.onclick = () => activateItem(btn);
      });
      setSelected(0);
    }

    function activateItem(btn) {
      if (!btn) return;
      const { kind, id } = btn.dataset;
      const label = btn.querySelector('span')?.textContent || id;
      if (kind === 'page') {
        recordRecent({ kind, id, label, meta: 'Écran' });
        closeModal();
        navigate(id);
      } else if (kind === 'order') {
        recordRecent({ kind, id, label: id, meta: 'Commande' });
        closeModal();
        N.orderDetails(id);
      } else if (kind === 'product') {
        recordRecent({ kind, id, label, meta: 'Produit' });
        closeModal();
        navigate('stocks', { product: id });
      } else if (kind === 'warehouse') {
        recordRecent({ kind, id, label, meta: 'Entrepôt' });
        closeModal();
        navigate('stocks');
      } else if (kind === 'rule') {
        recordRecent({ kind, id, label, meta: 'Règle' });
        closeModal();
        location.hash = 'fonctionnel/regles-de-gestion';
      } else if (kind === 'kpi') {
        recordRecent({ kind, id, label, meta: 'KPI' });
        closeModal();
        navigate('kpi');
      }
    }

    inputEl.oninput = show;
    inputEl.onkeydown = (e) => {
      const items = getItems();
      if (!items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(selectedIndex + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSelected(selectedIndex - 1); }
      else if (e.key === 'Home') { e.preventDefault(); setSelected(0); }
      else if (e.key === 'End') { e.preventDefault(); setSelected(items.length - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); activateItem(items[selectedIndex]); }
    };

    inputEl.focus();
    show();
  }

  function shortcutsModal() {
    modal('Raccourcis clavier', `<div class="shortcut-list">
      <div class="shortcut-row"><span>Ouvrir la palette de commandes</span><kbd>Ctrl K</kbd></div>
      <div class="shortcut-row"><span>Activer / quitter le mode soutenance</span><kbd>P</kbd></div>
      <div class="shortcut-row"><span>Étape soutenance précédente / suivante</span><kbd>Alt ← / →</kbd></div>
      <div class="shortcut-row"><span>Afficher l’aide des raccourcis</span><kbd>?</kbd></div>
      <div class="shortcut-row"><span>Fermer le dialogue, tiroir ou menu</span><kbd>Échap</kbd></div>
      <div class="shortcut-row"><span>Naviguer dans la palette</span><kbd>↑ / ↓ / Entrée</kbd></div>
      <div class="shortcut-row"><span>Aller au contenu principal</span><kbd>Tab</kbd></div>
    </div>`);
  }

  function getAlertCounts() {
    const s = app.state;
    if (!s) return { stock: 0, late: 0, anomaly: 0 };
    const stock = s.tables.Fact_Stocks.filter((o) => N.available(o) < o.Seuil).length;
    const late = s.tables.Fact_Livraisons.filter((l) => l.Statut === 'En transit' && N.stamp(l.PromisLe) < N.stamp(s.horloge)).length;
    const anomaly = N.anomalies(s.tables.Fact_Inventaires).points.filter((r) => r.alerte && r.gravite === 'Critique' && !s.alertes[r.InventaireID]).length;
    return { stock, late, anomaly };
  }

  function notices() {
    const { stock, late, anomaly } = getAlertCounts();
    modal('Notifications', `<div class="notifications">
      <article class="${anomaly ? 'critical' : ''}"><h3>${N.icon('alert')} ${N.num(anomaly)}\u00a0anomalies critiques à examiner</h3><div>${N.link('Ouvrir le centre IA', '#intelligence', 'ghost')}</div></article>
      <article class="${late ? 'warning' : ''}"><h3>${N.icon('truck')} ${N.num(late)}\u00a0expéditions ouvertes hors délai</h3><div>${N.link('Ouvrir le suivi', '#transport', 'ghost')}</div></article>
      <article><h3>${N.icon('box')} ${N.num(stock)}\u00a0références-site sous seuil</h3><p class="fine">Contrôlez les quantités disponibles et déclenchez un réapprovisionnement.</p><div>${N.link('Ouvrir les stocks', '#stocks', 'ghost')}</div></article>
    </div>`);
    content.querySelectorAll('a').forEach((a) => { a.onclick = closeModal; });
  }

  function profile() {
    const roles = ['Pilotage', 'Gestion ERP', 'Magasinier WMS', 'Transport TMS', 'Qualité données', 'Administrateur'];
    const reducedPref = N.motion.getReducedPref();
    modal('Profil de simulation', `<form id="profile" class="form-layout">
      ${N.field('Rôle affiché et journalisé', N.select('role', roles.map((r) => N.option(r, r, r === app.role)).join('')))}
      ${N.field('Éclairage de l’entrepôt', N.select('depotLight', Object.entries(N.depot.options).map(([key,label]) => N.option(key,label,key === (prefsGet('depot-light') || 'auto'))).join('')))}
      <label class="toggle-label"><span>Réduire les animations</span><input type="checkbox" name="reduceMotion" class="toggle-switch"${reducedPref ? ' checked' : ''}></label>
      <p class="fine">Ce choix attribue les écritures à un rôle fictif et conserve la préférence de mouvement dans ce navigateur.</p>
      <div><button type="submit" class="btn primary">Enregistrer le profil</button></div>
    </form>`);
    const form = document.getElementById('profile');
    form.reduceMotion.onchange = (e) => {
      N.motion.setReducedPref(e.target.checked);
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      app.role = e.target.role.value;
      prefsSet('role', app.role);
      prefsSet('depot-light', form.depotLight.value);
      N.depot.change(form.depotLight.value);
      N.motion.setReducedPref(e.target.reduceMotion.checked);
      closeModal();
      refreshFrame();
      flash('Profil mis à jour.');
    };
  }

  function updateMenuButton() {
    const toggle = document.getElementById('toggle-sidebar');
    const mobileMore = document.getElementById('mobile-more');
    const expanded = mobile.matches ? menuOpen : !app.collapsed;
    toggle?.setAttribute('aria-expanded', String(expanded));
    toggle?.setAttribute('aria-label', mobile.matches ? `${expanded ? 'Fermer' : 'Ouvrir'} le menu` : `${expanded ? 'Réduire' : 'Développer'} le menu`);
    mobileMore?.setAttribute('aria-expanded', String(mobile.matches && menuOpen));
  }

  function setMenu(open, restoreFocus = false) {
    menuOpen = mobile.matches && open;
    document.documentElement.classList.toggle('menu-open', menuOpen);
    backdrop.hidden = !menuOpen;
    if (menuOpen) {
      sidebar.setAttribute('role', 'dialog');
      sidebar.setAttribute('aria-modal', 'true');
      syncBackgroundInert();
      sidebar.querySelector('.nav-link.active')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      document.getElementById('close-sidebar')?.focus({ preventScroll: true });
    } else {
      sidebar.removeAttribute('role');
      sidebar.removeAttribute('aria-modal');
      syncBackgroundInert();
      if (restoreFocus) {
        const target = mobile.matches ? document.getElementById('mobile-more') : document.getElementById('toggle-sidebar');
        target?.focus({ preventScroll: true });
      }
    }
    updateMenuButton();
  }

  function showNavPopover(link) {
    if (!app.collapsed || mobile.matches || !navTooltip) return;
    const label = link.dataset.tooltip || link.getAttribute('aria-label');
    if (!label) return;
    const rect = link.getBoundingClientRect();
    navTooltip.textContent = label;
    navTooltip.style.left = `${Math.round(rect.right + 10)}px`;
    navTooltip.style.top = `${Math.round(rect.top + rect.height / 2 - 14)}px`;
    link.setAttribute('aria-describedby', 'nav-tooltip');
    try { if (!navTooltip.matches(':popover-open')) navTooltip.showPopover(); } catch { navTooltip.hidden = false; }
  }

  function hideNavPopover(link) {
    if (link) link.removeAttribute('aria-describedby');
    try { if (navTooltip?.matches(':popover-open')) navTooltip.hidePopover(); } catch { if (navTooltip) navTooltip.hidden = true; }
  }

  function buildFrame() {
    const nav = (list) => list.map(([id, label, symbol]) =>
      `<a class="nav-link" data-page="${id}" href="#${id}" data-tooltip="${N.esc(label)}" aria-label="${N.esc(label)}">${N.icon(symbol)}<span class="nav-label">${N.esc(label)}</span><span class="nav-badge" data-badge="${id}" hidden></span></a>`
    ).join('');

    sidebar.innerHTML = `<div class="sidebar-head">
      <a class="brand" href="#dashboard" aria-label="NexaLog AI, tableau de bord">
        <img class="brand-logo brand-full logo-light" src="assets/img/nexashop-full-clair.webp" alt="NexaShop" width="132" height="58">
        <img class="brand-logo brand-full logo-dark" src="assets/img/nexashop-full-sombre.webp" alt="NexaShop" width="132" height="58">
        <img class="brand-logo brand-mark logo-light" src="assets/img/nexashop-mark-clair.webp" alt="NexaShop" width="30" height="30">
        <img class="brand-logo brand-mark logo-dark" src="assets/img/nexashop-mark-sombre.webp" alt="NexaShop" width="30" height="30">
        <span class="brand-tag">NexaLog AI</span>
      </a>
      <button class="icon-btn menu-close" id="close-sidebar" type="button" aria-label="Fermer le menu">${N.icon('close', 'sm')}</button>
    </div>
    <nav aria-label="Navigation principale">
      <div class="nav-section-title">Espace opérationnel</div>
      <div class="nav-group">${nav(N.modules)}</div>
      <div class="nav-section-title">Dossier du projet</div>
      <div class="nav-group">${nav(N.sections)}</div>
    </nav>
    <div class="footnote"><span class="status-dot" id="shell-status-dot"></span><div class="footnote-copy"><strong>Mode local</strong><span>${app.storage ? 'Données fictives' : 'Session volatile'}</span></div></div>`;

    toolbar.innerHTML = `<div class="toolbar-location">
      <button class="icon-btn" type="button" id="toggle-sidebar" aria-controls="sidebar">${N.icon('panel', 'sm')}</button>
      <span class="toolbar-brand-swap" aria-hidden="true">
        <img class="brand-logo toolbar-brand-mark logo-light" src="assets/img/nexashop-mark-clair.webp" alt="" width="24" height="24">
        <img class="brand-logo toolbar-brand-mark logo-dark" src="assets/img/nexashop-mark-sombre.webp" alt="" width="24" height="24">
      </span>
      <div class="crumb"><span></span>${N.icon('chevron', 'sm')}<strong></strong></div>
    </div>
    <div class="toolbar-actions">
      <button class="search" type="button" id="open-search" aria-label="Ouvrir la recherche">${N.icon('search', 'sm')}<span>Rechercher dans NexaLog</span><kbd>Ctrl K</kbd></button>
      <button class="icon-btn" type="button" id="soutenance-toggle" aria-label="Mode soutenance" aria-pressed="false">${N.icon('play', 'sm')}</button>
      <button class="icon-btn" type="button" id="theme" aria-label="${app.theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}">${N.icon(app.theme === 'dark' ? 'sun' : 'moon', 'sm')}</button>
      <button class="icon-btn" type="button" id="notif" aria-label="Notifications">${N.icon('bell', 'sm')}<i class="dot" hidden></i></button>
      <div class="avatar-wrap"><button class="avatar" type="button" id="profile-button" aria-label="Profil simulé">NX</button><span><strong>NexaShop</strong><small></small></span></div>
    </div>`;

    const primaryMobile = [
      ['dashboard', 'Tableau', 'dashboard'],
      ['commandes', 'Commandes', 'cart'],
      ['stocks', 'Stocks', 'box'],
      ['transport', 'Transport', 'truck'],
    ];
    mobileNav.innerHTML = primaryMobile.map(([id, label, symbol]) =>
      `<a class="mobile-nav-btn" data-mobile-page="${id}" href="#${id}">${N.icon(symbol, 'sm')}<span>${escMobile(label)}</span></a>`
    ).join('') + `<button type="button" class="mobile-nav-btn" id="mobile-more" aria-controls="sidebar" aria-expanded="false">${N.icon('more', 'sm')}<span>Plus</span></button>`;

    function escMobile(t) { return N.esc(t); }

    document.getElementById('toggle-sidebar').onclick = () => {
      if (mobile.matches) { setMenu(!menuOpen); return; }
      app.collapsed = !app.collapsed;
      document.documentElement.classList.toggle('collapsed', app.collapsed);
      prefsSet('collapsed', String(app.collapsed));
      hideNavPopover();
      updateMenuButton();
      setTimeout(() => N.rethemeCharts(), 260);
    };

    document.getElementById('mobile-more').onclick = () => setMenu(!menuOpen);
    document.getElementById('soutenance-toggle').onclick = () => toggleSoutenance();
    document.getElementById('theme').onclick = toggleTheme;
    document.getElementById('open-search').onclick = search;
    document.getElementById('notif').onclick = notices;
    document.getElementById('profile-button').onclick = profile;
    document.getElementById('close-sidebar').onclick = () => setMenu(false, true);
    backdrop.onclick = () => setMenu(false, true);
    mobile.addEventListener('change', () => setMenu(false));

    sidebar.addEventListener('transitionend', (e) => {
      if (e.target === sidebar && e.propertyName === 'width') N.rethemeCharts();
    });

    sidebar.addEventListener('pointerenter', (e) => {
      const link = e.target.closest('.nav-link');
      if (link) showNavPopover(link);
    }, true);
    sidebar.addEventListener('pointerleave', (e) => {
      const link = e.target.closest('.nav-link');
      if (link) hideNavPopover(link);
    }, true);
    sidebar.addEventListener('focusin', (e) => {
      const link = e.target.closest('.nav-link');
      if (link) showNavPopover(link);
    });
    sidebar.addEventListener('focusout', (e) => {
      const link = e.target.closest('.nav-link');
      if (link) hideNavPopover(link);
    });

    sidebar.addEventListener('click', (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (link.hash === location.hash) {
        event.preventDefault();
        setMenu(false);
        N.motion.toTop();
        app.host.focus({ preventScroll: true });
      }
    });

    setMenu(false);
  }

  function toggleTheme() {
    const nextTheme = app.theme === 'dark' ? 'light' : 'dark';
    const savedY = window.scrollY;
    const apply = () => {
      app.theme = nextTheme;
      document.documentElement.dataset.theme = nextTheme;
      document.querySelector('meta[name="theme-color"]').content = nextTheme === 'dark' ? '#0b0716' : '#f4f3fa';
      prefsSet('theme', nextTheme);
      refreshFrame();
      N.rethemeCharts();
      window.scrollTo({ top: savedY, behavior: 'instant' });
    };

    if (N.motion.enabled() && document.startViewTransition) {
      activeVT?.skipTransition?.();
      document.documentElement.classList.add('theme-switching');
      const vt = document.startViewTransition(apply);
      activeVT = vt;
      vt.finished.finally(() => {
        document.documentElement.classList.remove('theme-switching');
        if (activeVT === vt) activeVT = null;
        window.scrollTo({ top: savedY, behavior: 'instant' });
        document.getElementById('theme')?.focus({ preventScroll: true });
      });
    } else {
      if (N.motion.enabled()) {
        // ===== MOTION-PRO : début =====
        const dur = N.motion.proEnabled?.() ? 210 : 320;
        document.documentElement.classList.add('theme-fallback');
        setTimeout(() => document.documentElement.classList.remove('theme-fallback'), dur);
        // ===== MOTION-PRO : fin =====
      }
      apply();
      document.getElementById('theme')?.focus({ preventScroll: true });
    }
  }

  const soutenanceSteps = [
    ['besoin', 'Besoin & sites', '0:00 — Contexte NexaShop (3 sites), cibles SMART et état mesuré'],
    ['architecture', 'Architecture SI', '0:55 — ERP / WMS / TMS, 28 liens point à point vs 8 via middleware'],
    ['dashboard', 'Tableau de bord', '1:35 — Vue réseau, entrepôt 3D et création de commande'],
    ['commandes', 'Commandes & WMS', '2:30 — Réservation, préparation et expédition'],
    ['transport', 'Suivi Transport', '3:30 — Suivi unique, ponctualité OTD et simulation de retard'],
    ['intelligence', 'Centre IA', '4:10 — Prévision 3 mois, WAPE, affectation et anomalies Z-score'],
    ['exports', 'Données & ETL', '5:30 — Contrôle qualité, défauts injectés et export Excel'],
    ['kpi', 'KPI & Power BI', '6:15 — Modèle en étoile, DAX et rapport Power BI interactif'],
    ['bilan', 'Bilan & Agile', '7:20 — Recommandations chiffrées, risques et suivi Scrum'],
  ];
  let soutenanceActive = false;
  let soutenanceIdx = 0;

  function renderSoutenanceBar() {
    if (!soutenanceBar) return;
    const toggleBtn = document.getElementById('soutenance-toggle');
    if (toggleBtn) toggleBtn.setAttribute('aria-pressed', String(soutenanceActive));
    document.documentElement.classList.toggle('is-soutenance', soutenanceActive);
    soutenanceBar.hidden = !soutenanceActive;
    if (!soutenanceActive) {
      soutenanceBar.innerHTML = '';
      syncBackgroundInert();
      return;
    }
    const [pageId, title, cue] = soutenanceSteps[soutenanceIdx];
    const dots = soutenanceSteps.map(([id, label], i) =>
      `<button type="button" class="soutenance-dot${i === soutenanceIdx ? ' is-current' : ''}" data-step="${i}" aria-label="${N.esc(label)}" title="${N.esc(label)}"></button>`
    ).join('');
    soutenanceBar.innerHTML = `
      <div class="soutenance-meta">
        <span class="soutenance-badge">${soutenanceIdx + 1} / ${soutenanceSteps.length}</span>
        <div>
          <strong>${N.esc(title)}</strong>
          <p>${N.esc(cue)}</p>
        </div>
      </div>
      <div class="soutenance-dots">${dots}</div>
      <div class="soutenance-controls">
        <button type="button" class="btn ghost small" id="soutenance-prev" aria-label="Étape précédente">${N.icon('left', 'sm')}Précédent</button>
        <button type="button" class="btn primary small" id="soutenance-next" aria-label="Étape suivante">Suivant${N.icon('chevron', 'sm')}</button>
        <button type="button" class="icon-btn" id="soutenance-close" aria-label="Quitter le mode soutenance">${N.icon('close', 'sm')}</button>
      </div>`;
    soutenanceBar.querySelectorAll('[data-step]').forEach((b) => {
      b.onclick = () => goSoutenanceStep(Number(b.dataset.step));
    });
    document.getElementById('soutenance-prev').onclick = () => goSoutenanceStep(soutenanceIdx - 1);
    document.getElementById('soutenance-next').onclick = () => goSoutenanceStep(soutenanceIdx + 1);
    document.getElementById('soutenance-close').onclick = () => toggleSoutenance(false);
    syncBackgroundInert();
    if (app.page !== pageId) navigate(pageId);
  }

  function goSoutenanceStep(nextIdx) {
    soutenanceIdx = ((nextIdx % soutenanceSteps.length) + soutenanceSteps.length) % soutenanceSteps.length;
    renderSoutenanceBar();
  }

  function toggleSoutenance(force) {
    soutenanceActive = typeof force === 'boolean' ? force : !soutenanceActive;
    if (soutenanceActive) {
      const currentIdx = soutenanceSteps.findIndex(([id]) => id === app.page);
      soutenanceIdx = currentIdx >= 0 ? currentIdx : 0;
    }
    renderSoutenanceBar();
  }

  function refreshFrame() {
    if (soutenanceActive) {
      const matchIdx = soutenanceSteps.findIndex(([id]) => id === app.page);
      if (matchIdx >= 0 && matchIdx !== soutenanceIdx) {
        soutenanceIdx = matchIdx;
        queueMicrotask(renderSoutenanceBar);
      }
    }
    const item = names.find(([id]) => id === app.page);
    toolbar.querySelector('.crumb span').textContent = N.modules.some(([id]) => id === app.page) ? 'Espace opérationnel' : 'Dossier du projet';
    toolbar.querySelector('.crumb strong').textContent = item?.[1] || 'Tableau de bord';
    toolbar.querySelector('.avatar-wrap small').textContent = app.role;

    const themeBtn = document.getElementById('theme');
    const dark = app.theme === 'dark';
    themeBtn.setAttribute('aria-label', dark ? 'Activer le mode clair' : 'Activer le mode sombre');
    if (themeBtn.dataset.mode !== app.theme) {
      themeBtn.innerHTML = N.icon(dark ? 'sun' : 'moon', 'sm');
      themeBtn.dataset.mode = app.theme;
    }

    for (const link of sidebar.querySelectorAll('[data-page]')) {
      const current = link.dataset.page === app.page;
      link.classList.toggle('active', current);
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }

    for (const link of mobileNav.querySelectorAll('[data-mobile-page]')) {
      const current = link.dataset.mobilePage === app.page;
      link.classList.toggle('active', current);
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }

    const counts = getAlertCounts();
    const stockBadge = sidebar.querySelector('[data-badge="stocks"]');
    const iaBadge = sidebar.querySelector('[data-badge="intelligence"]');
    const notifDot = toolbar.querySelector('#notif .dot');
    const statusDot = document.getElementById('shell-status-dot');

    if (stockBadge) {
      stockBadge.hidden = counts.stock === 0;
      stockBadge.textContent = counts.stock > 99 ? '99+' : String(counts.stock);
    }
    if (iaBadge) {
      iaBadge.hidden = counts.anomaly === 0;
      iaBadge.textContent = String(counts.anomaly);
      iaBadge.classList.toggle('is-critical', counts.anomaly > 0);
      if (counts.anomaly > lastCriticalCount && lastCriticalCount >= 0 && N.motion.enabled()) {
        iaBadge.classList.remove('is-pulsing');
        void iaBadge.offsetWidth;
        iaBadge.classList.add('is-pulsing');
      }
    }
    if (statusDot) {
      statusDot.classList.toggle('is-critical', counts.anomaly > 0);
      if (counts.anomaly > lastCriticalCount && lastCriticalCount >= 0 && N.motion.enabled()) {
        statusDot.classList.remove('is-pulsing');
        void statusDot.offsetWidth;
        statusDot.classList.add('is-pulsing');
      }
    }
    if (notifDot) notifDot.hidden = (counts.stock + counts.late + counts.anomaly) === 0;
    lastCriticalCount = counts.anomaly;

    requestAnimationFrame(() => N.motion.syncNavBar(sidebar));
  }

  function refresh(meta = {}) {
    if (!app.state) return;
    const savedY = window.scrollY;
    refreshFrame();
    if (typeof app.screenRefresh === 'function') {
      try {
        app.screenRefresh(meta);
        N.motion.observeTables(app.host);
        N.motion.syncAllSwitches(app.host);
        window.scrollTo({ top: savedY, behavior: 'instant' });
        return;
      } catch (error) {
        console.error(error);
      }
    }
    renderRoute(false, { preserveScroll: savedY });
  }

  function renderRoute(entering = true, opts = {}) {
    if (!app.state) return;
    const active = document.activeElement;
    const restoreId = !entering && app.host.contains(active) ? active.id : '';
    const restoreTab = !entering && app.host.contains(active) ? active.dataset.ai : null;
    const sessionIntro = entering && app.page === 'dashboard' && N.motion.consumeSessionIntro();

    const mount = () => {
      app.screenRefresh = null;
      N.clearCharts();
      N.VIP?.clear3D();
      refreshFrame();
      try {
        app.host.classList.toggle('session-intro', Boolean(sessionIntro));
        pages[app.page]();
        N.motion.prepare(app.host, app.page, entering, { sessionIntro });
        if (opts.section) N.motion.goTo(opts.section, true);
        else if (opts.preserveScroll !== undefined) {
          window.scrollTo({ top: opts.preserveScroll, behavior: 'instant' });
        } else if (opts.restoreScroll) {
          window.scrollTo({ top: N.motion.getSavedScroll(app.page), behavior: 'instant' });
        } else if (entering && !opts.section) {
          N.motion.toTop(true);
        }
        const focusEl = restoreId ? document.getElementById(restoreId) : restoreTab ? app.host.querySelector(`[data-ai="${CSS.escape(restoreTab)}"]`) : null;
        focusEl?.focus({ preventScroll: true });
      } catch (error) {
        app.host.innerHTML = `<section class="panel pad fatal"><h1>Écran indisponible</h1><p class="sub">${N.esc(error.message)}</p>${N.link('Retour au tableau de bord', '#dashboard', 'primary')}</section>`;
        console.error(error);
      }
    };

    if (entering && N.motion.enabled() && document.startViewTransition) {
      activeVT?.skipTransition?.();
      // ===== MOTION-PRO : début =====
      N.motion.cancelRunningAnimations?.();
      const vt = document.startViewTransition(mount);
      activeVT = vt;
      vt.finished.finally(() => { if (activeVT === vt) activeVT = null; });
    } else {
      N.motion.cancelRunningAnimations?.();
      mount();
      if (entering && N.motion.enabled() && N.motion.proEnabled?.()) {
        const children = [...app.host.children];
        const targets = children.length ? children : [app.host];
        for (const el of targets) {
          if (!el.animate) continue;
          el.style.willChange = 'transform, opacity';
          const anim = el.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
          const clear = () => { el.style.willChange = ''; el.style.opacity = ''; el.style.transform = ''; };
          anim.onfinish = anim.oncancel = clear;
        }
      } else if (entering && N.motion.enabled() && app.host.animate) {
        app.host.animate(
          [
            { opacity: 0, transform: 'perspective(1200px) rotateX(-2.5deg) translate3d(0, 12px, -24px)' },
            { opacity: 1, transform: 'perspective(1200px) rotateX(0deg) translate3d(0, 0, 0)' },
          ],
          { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
      // ===== MOTION-PRO : fin =====
    }
  }

  let rendered = false;
  let lastNavType = 'link';

  window.addEventListener('popstate', () => { lastNavType = 'pop'; });

  function route() {
    const fragment = location.hash.slice(1);
    if (fragment === 'main') { app.host.focus({ preventScroll: true }); return; }
    const [page, section] = fragment.split('/');
    const next = Object.hasOwn(pages, page) ? page : 'dashboard';
    const entering = !rendered || next !== app.page;

    if (rendered && next !== app.page) N.motion.saveScroll(app.page);

    closeDialogs();
    setMenu(false);

    const isRestore = lastNavType === 'pop' || !rendered;
    lastNavType = 'link';

    if (entering) {
      app.page = next;
      renderRoute(true, { restoreScroll: isRestore && !section, section });
      if (!section) app.host.focus({ preventScroll: true });
      rendered = true;
    }

    if (section && (entering || N.motion.goTo(section))) return;
    if (!entering) N.motion.toTop();
  }

  async function boot() {
    app.role = prefsGet('role') || app.role;
    app.collapsed = prefsGet('collapsed') === 'true';
    document.documentElement.classList.toggle('collapsed', app.collapsed);

    try { app.state = await N.storage('load'); } catch { app.storage = false; }
    if (!app.state) {
      app.state = N.generate();
      if (app.storage) await persist();
    }

    buildFrame();
    if (!location.hash) history.replaceState(history.state, '', '#dashboard');
    route();
    if (!app.storage) flash('Stockage navigateur indisponible. Utilisez les sauvegardes JSON.', { error: true });

    window.addEventListener('hashchange', route);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dialog.open) { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Escape' && drawerEl.open) { e.preventDefault(); closeDrawer(); return; }
      if (e.key === 'Escape' && menuOpen) { e.preventDefault(); setMenu(false, true); return; }
      if (e.key === 'Tab' && menuOpen) {
        const first = sidebar.querySelector('.brand');
        const last = sidebar.querySelector('.nav-group:last-child .nav-link:last-child');
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search(); return; }
      if (e.key === 'Escape' && soutenanceActive && !dialog.open && !drawerEl.open && !menuOpen) {
        e.preventDefault();
        toggleSoutenance(false);
        return;
      }
      if (soutenanceActive && e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === 'ArrowRight') { e.preventDefault(); goSoutenanceStep(soutenanceIdx + 1); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); goSoutenanceStep(soutenanceIdx - 1); return; }
      }
      if ((e.key === '?' || e.key.toLowerCase() === 'p') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = document.activeElement?.tagName;
        if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && !dialog.open && !drawerEl.open) {
          e.preventDefault();
          if (e.key === '?') shortcutsModal();
          else toggleSoutenance();
        }
      }
    }, true);
  }

  Object.assign(N, {
    app,
    flash,
    guard,
    modal,
    closeModal,
    drawer,
    closeDrawer,
    closeDialogs,
    confirm,
    persist,
    commit,
    navigate,
    render: () => refresh(),
    refresh,
    renderRoute,
  });

  boot().catch((e) => {
    app.host.innerHTML = `<section class="panel pad fatal"><h1>Impossible de charger NexaLog AI</h1><p>${N.esc(e.message)}</p></section>`;
    console.error(e);
  });
})(globalThis.Nexa ||= {});
