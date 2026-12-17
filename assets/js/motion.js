(function (N) {
  'use strict';

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const toolbar = document.getElementById('toolbar');
  const topButton = document.getElementById('back-to-top');
  const stickyBand = document.getElementById('sticky-kpi-band');
  const scrollProgress = document.getElementById('scroll-progress');

  const scrollPositions = new Map();
  let pageTargets = [];
  let sectionBar;
  let sideToc;
  let activeSection;
  let scrollFrame;
  let spyObserver;
  let revealObserver;
  let sentinelObserver;
  let currentRoutePage = 'dashboard';
  // ===== MOTION-PRO : début =====
  let mainObserver;
  let mainScanFrame;
  let pendingScanNodes = new Set();
  let saveScrollTimer;
  let scrollIdleTimer;
  let bootExitTimer;
  let cachedScrollLimit = 1;
  let isFlippingRows = false;
  let routeEntering = true;
  let routeGen = 0;

  // Interrupteur maître de la nouvelle couche d'animation
  function proEnabled() {
    return root.dataset.motionPro !== 'off';
  }
  // ===== MOTION-PRO : fin =====

  function getReducedPref() {
    try { return localStorage.getItem('nexalog-reduce-motion') === 'true'; } catch { return false; }
  }

  function enabled() {
    return !(preference.matches || getReducedPref() || Boolean(navigator.webdriver));
  }

  function syncReduceMotionAttr() {
    const reduced = !enabled();
    if (reduced) {
      root.dataset.reduceMotion = 'true';
      root.classList.remove('shell-boot');
      // ===== MOTION-PRO : début =====
      root.classList.remove('shell-boot-exiting');
      revealAllPending();
      // ===== MOTION-PRO : fin =====
    } else {
      delete root.dataset.reduceMotion;
    }
    window.dispatchEvent(new Event('motionchange'));
  }

  function setReducedPref(value) {
    try { localStorage.setItem('nexalog-reduce-motion', value ? 'true' : 'false'); } catch {}
    syncReduceMotionAttr();
    if (!enabled()) cancelRunningAnimations();
  }

  function cancelRunningAnimations() {
    const main = document.getElementById('main');
    if (main) {
      for (const a of main.getAnimations({ subtree: true })) a.cancel();
    }
  }

  function slug(text) {
    return String(text || '')
      .normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function saveScroll(page = currentRoutePage) {
    const y = Math.max(0, Math.round(window.scrollY));
    scrollPositions.set(page, y);
    // ===== MOTION-PRO : début =====
    // Évite une écriture synchrone dans sessionStorage à chaque image de scroll
    clearTimeout(saveScrollTimer);
    saveScrollTimer = setTimeout(() => {
      try { sessionStorage.setItem(`nexalog-scroll:${page}`, String(scrollPositions.get(page) ?? y)); } catch {}
    }, 240);
    // ===== MOTION-PRO : fin =====
  }

  // ===== MOTION-PRO : début =====
  function toggleHiddenSmooth(el, show) {
    if (!el) return;
    const want = Boolean(show);
    if (el._mpWantShow === want && (want ? !el.hidden && el.classList.contains('is-visible') : el.hidden)) return;
    clearTimeout(el._mpHideTimer);
    el._mpWantShow = want;
    if (want) {
      if (el.hidden) el.hidden = false;
      el.classList.add('is-visible');
      return;
    }
    el.classList.remove('is-visible');
    if (!enabled() || !proEnabled()) {
      el.hidden = true;
      return;
    }
    el._mpHideTimer = setTimeout(() => {
      if (!el._mpWantShow && !el.classList.contains('is-visible')) el.hidden = true;
    }, 240);
  }
  // ===== MOTION-PRO : fin =====

  function getSavedScroll(page) {
    if (scrollPositions.has(page)) return scrollPositions.get(page);
    try {
      const raw = sessionStorage.getItem(`nexalog-scroll:${page}`);
      return raw ? Number(raw) : 0;
    } catch {
      return 0;
    }
  }

  function consumeSessionIntro() {
    if (!enabled()) return false;
    try {
      if (sessionStorage.getItem('nexalog-intro-played') === '1') return false;
      sessionStorage.setItem('nexalog-intro-played', '1');
      return true;
    } catch {
      return false;
    }
  }

  function refreshScrollLimit() {
    cachedScrollLimit = Math.max(1, root.scrollHeight - root.clientHeight);
  }

  function readScroll() {
    scrollFrame = undefined;
    const limit = cachedScrollLimit > 1 ? cachedScrollLimit : (cachedScrollLimit = Math.max(1, root.scrollHeight - root.clientHeight));
    const position = Math.max(0, window.scrollY);
    const progress = Math.min(1, position / limit);
    if (toolbar) toolbar.classList.toggle('is-scrolled', position > 24);
    if (scrollProgress) {
      scrollProgress.style.setProperty('--scroll-progress', progress.toFixed(4));
      scrollProgress.classList.toggle('is-visible', position > 8 && limit > 40);
    }
    if (topButton) {
      topButton.style.setProperty('--scroll-progress', progress.toFixed(4));
      // ===== MOTION-PRO : début =====
      const showTop = position > Math.min(400, window.innerHeight * 0.55);
      if (proEnabled()) toggleHiddenSmooth(topButton, showTop);
      else topButton.classList.toggle('is-visible', showTop);
      topButton.inert = !showTop;
    }
    if (proEnabled()) {
      clearTimeout(scrollIdleTimer);
      scrollIdleTimer = setTimeout(checkPendingInViewport, 160);
      // ===== MOTION-PRO : fin =====
    }
    saveScroll(currentRoutePage);
  }

  function scheduleScroll() {
    if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(readScroll);
  }

  function setActiveTarget(target) {
    if (!target || target === activeSection) return;
    const prev = activeSection;
    activeSection = target;

    // Lectures géométriques regroupées AVANT toute écriture DOM/style (zéro reflow forcé)
    let barOps = null;
    if (sectionBar && target.link) {
      const rail = sectionBar.querySelector('.section-toc-rail');
      const marker = sectionBar.querySelector('.section-toc-marker');
      if (rail && marker) {
        const lx = target.link.offsetLeft;
        const lw = target.link.offsetWidth;
        const bounds = rail.getBoundingClientRect();
        const item = target.link.getBoundingClientRect();
        const offset = item.left < bounds.left ? item.left - bounds.left - 8
          : item.right > bounds.right ? item.right - bounds.right + 8 : 0;
        barOps = { rail, marker, lx, lw, offset };
      }
    }
    let sideOps = null;
    if (sideToc && target.sideLink) {
      const marker = sideToc.querySelector('.doc-toc-marker');
      if (marker) {
        sideOps = {
          marker,
          y: target.sideLink.offsetTop,
          h: Math.max(8, target.sideLink.offsetHeight),
        };
      }
    }

    if (prev) {
      prev.link?.removeAttribute('aria-current');
      prev.sideLink?.removeAttribute('aria-current');
    }
    target.link?.setAttribute('aria-current', 'location');
    target.sideLink?.setAttribute('aria-current', 'location');

    if (barOps) {
      barOps.marker.style.setProperty('--toc-x', `${barOps.lx}px`);
      barOps.marker.style.setProperty('--toc-w', `${barOps.lw}`);
      if (barOps.offset) barOps.rail.scrollBy({ left: barOps.offset, behavior: enabled() ? 'smooth' : 'instant' });
    }
    // ===== MOTION-PRO : début =====
    if (sideOps) {
      sideOps.marker.style.setProperty('--doc-toc-y', `${sideOps.y}px`);
      sideOps.marker.style.setProperty('--doc-toc-s', (sideOps.h / 24).toFixed(3));
      sideOps.marker.classList.add('is-ready');
    }
    // ===== MOTION-PRO : fin =====
  }

  function goTo(id, instant = false) {
    const target = pageTargets.find((item) => item.id === id);
    if (!target) return false;
    setActiveTarget(target);
    const focus = target.element.querySelector('h1, h2') || target.element;
    focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
    target.element.scrollIntoView({ block: 'start', behavior: instant || !enabled() ? 'instant' : 'smooth' });
    return true;
  }

  function collectSections(host, page) {
    if (page === 'dashboard') {
      const items = [
        ['Tableau d’affichage', '.departure-board'],
        ['Activité et entrepôts', '.grid.asymmetric'],
        ['Indicateurs complémentaires', '.ruled-strip'],
        ['Commandes récentes', '.panel:has(#dash-table)'],
      ];
      return items.map(([label, selector]) => ({ label, element: host.querySelector(selector) }))
        .filter(({ element }) => element);
    }
    return [...host.querySelectorAll('.doc-column > .panel, :scope > .stack.doc > .panel')]
      .map((element) => ({ element, label: element.querySelector('h2')?.textContent.trim() }))
      .filter(({ label }) => label);
  }

  function updateScrollEdges(wrap) {
    const left = wrap.scrollLeft > 4;
    const right = wrap.scrollLeft + wrap.clientWidth < wrap.scrollWidth - 4;
    wrap.dataset.scrollLeft = String(left);
    wrap.dataset.scrollRight = String(right);
    wrap.classList.toggle('is-stuck-top', wrap.scrollTop > 2);
  }

  const tableResize = globalThis.ResizeObserver && new ResizeObserver(entries => {
    for (const entry of entries) updateScrollEdges(entry.target);
  });

  function observeTables(rootEl = document) {
    for (const wrap of rootEl.querySelectorAll('.tablewrap')) {
      tableResize?.observe(wrap);
      if (wrap.dataset.edgeBound) {
        updateScrollEdges(wrap);
        continue;
      }
      wrap.dataset.edgeBound = '1';
      wrap.addEventListener('scroll', () => updateScrollEdges(wrap), { passive: true });
      updateScrollEdges(wrap);
    }
  }

  function syncSwitchThumb(sw) {
    if (!sw) return;
    const active = sw.querySelector('button.active') || sw.querySelector('button[aria-pressed="true"]');
    let thumb = sw.querySelector('.switch-thumb');
    if (!active) return;
    if (!thumb) {
      thumb = document.createElement('span');
      thumb.className = 'switch-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      sw.prepend(thumb);
    }
    const trackW = Math.max(1, sw.clientWidth - 6);
    const left = Math.max(0, active.offsetLeft - 3);
    const right = Math.max(0, trackW - (left + active.offsetWidth));
    thumb.style.setProperty('--thumb-l', `${left}px`);
    thumb.style.setProperty('--thumb-r', `${right}px`);
    // ===== MOTION-PRO : début =====
    // Curseur glissant piloté uniquement par transform (translate3d + scaleX)
    thumb.style.setProperty('--thumb-x', `${left}px`);
    thumb.style.setProperty('--thumb-w', `${Math.max(1, active.offsetWidth)}`);
    // ===== MOTION-PRO : fin =====
  }

  function syncAllSwitches(rootEl = document) {
    requestAnimationFrame(() => {
      for (const sw of rootEl.querySelectorAll('.switch')) syncSwitchThumb(sw);
    });
  }

  function syncNavBar(sidebar) {
    if (!sidebar) return;
    const nav = sidebar.querySelector('nav');
    const active = sidebar.querySelector('.nav-link.active');
    let bar = nav?.querySelector('.nav-active-bar');
    if (!nav || !active) return;
    if (!bar) {
      bar = document.createElement('span');
      bar.className = 'nav-active-bar';
      bar.setAttribute('aria-hidden', 'true');
      nav.prepend(bar);
    }
    const y = active.offsetTop + 7;
    const s = Math.max(0.6, (active.offsetHeight - 14) / 24);
    bar.style.setProperty('--nav-bar-y', `${y}px`);
    bar.style.setProperty('--nav-bar-s', s.toFixed(3));
    bar.classList.add('is-ready');
  }

  function bindStickyKpi(host) {
    sentinelObserver?.disconnect();
    if (!stickyBand) return;
    const sentinel = host.querySelector('.board-sentinel');
    if (!sentinel || !globalThis.IntersectionObserver) {
      // ===== MOTION-PRO : début =====
      clearTimeout(stickyBand._mpHideTimer);
      stickyBand._mpWantShow = false;
      stickyBand.hidden = true;
      stickyBand.classList.remove('is-visible');
      // ===== MOTION-PRO : fin =====
      return;
    }
    // ===== MOTION-PRO : début =====
    if (proEnabled()) {
      clearTimeout(stickyBand._mpHideTimer);
      stickyBand._mpWantShow = false;
      stickyBand.hidden = true;
      stickyBand.classList.remove('is-visible');
      stickyBand.inert = true;
      sentinelObserver = new IntersectionObserver(([entry]) => {
        const passed = !entry.isIntersecting && entry.boundingClientRect.top < 110;
        toggleHiddenSmooth(stickyBand, passed);
        stickyBand.inert = !passed;
      }, { threshold: 0 });
      sentinelObserver.observe(sentinel);
      return;
    }
    // ===== MOTION-PRO : fin =====
    stickyBand.hidden = false;
    stickyBand.inert = true;
    sentinelObserver = new IntersectionObserver(([entry]) => {
      const passed = !entry.isIntersecting && entry.boundingClientRect.top < 110;
      stickyBand.classList.toggle('is-visible', passed);
      stickyBand.inert = !passed;
    }, { threshold: 0 });
    sentinelObserver.observe(sentinel);
  }

  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  let disposeTilt = () => {};
  // ===== MOTION-PRO : début =====
  // Parallaxe globale légère sur .ambient-grid-3d (pointeur fin uniquement)
  let gridBound = false;
  function bindAmbientParallax() {
    if (gridBound) return;
    gridBound = true;
    const grid = document.querySelector('.ambient-grid-3d');
    if (!grid) return;
    let gFrame = 0;
    let gx = 0;
    let gy = 0;
    const resetGrid = () => {
      cancelAnimationFrame(gFrame);
      gFrame = 0;
      grid.style.setProperty('--gpx', '0px');
      grid.style.setProperty('--gpy', '0px');
    };
    const paintGrid = () => {
      gFrame = 0;
      if (!enabled() || !proEnabled() || !fine.matches) return resetGrid();
      grid.style.setProperty('--gpx', `${(gx * -14).toFixed(2)}px`);
      grid.style.setProperty('--gpy', `${(gy * -10).toFixed(2)}px`);
    };
    document.addEventListener('pointermove', (e) => {
      if (!enabled() || !proEnabled() || !fine.matches || e.pointerType !== 'mouse') return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      gx = Math.max(-0.5, Math.min(0.5, e.clientX / vw - 0.5));
      gy = Math.max(-0.5, Math.min(0.5, e.clientY / vh - 0.5));
      if (!gFrame) gFrame = requestAnimationFrame(paintGrid);
    }, { passive: true });
    for (const ev of ['mouseleave', 'blur']) window.addEventListener(ev, resetGrid, { passive: true });
    window.addEventListener('motionchange', () => { if (!enabled() || !proEnabled()) resetGrid(); });
  }
  bindAmbientParallax();
  // ===== MOTION-PRO : fin =====
  function initNebula3DExperience(host) {
    disposeTilt();
    const cards = host.querySelectorAll('.board-slot, .kan-card, .ruled-item, .demo-card-3d');
    const hero = host.querySelector('.depot-hero');
    if (!cards.length && !hero) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let card, box, frame, x, y;
    let heroFrame, hx, hy, heroBox;

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      card?.classList.remove('tilting');
      card = null;
    }

    function resetHero() {
      cancelAnimationFrame(heroFrame);
      heroFrame = 0;
      hero?.classList.remove('hero-active');
    }

    function paint() {
      frame = 0;
      if (!card || !box || !box.width || !box.height) return;
      const clamp = v => Math.max(-.5, Math.min(.5, v - .5));
      const px = clamp((x - box.left) / box.width);
      const py = clamp((y - box.top) / box.height);
      const maxTilt = card.classList.contains('board-slot') ? 7
        : card.classList.contains('ruled-item') ? 3.5 : 5;
      card.style.setProperty('--mx', (50 + 100 * px) + '%');
      card.style.setProperty('--my', (50 + 100 * py) + '%');
      card.style.setProperty('--px', px.toFixed(4));
      card.style.setProperty('--py', py.toFixed(4));
      card.style.setProperty('--rx', (-maxTilt * py).toFixed(2) + 'deg');
      card.style.setProperty('--ry', (maxTilt * px).toFixed(2) + 'deg');
      card.classList.add('tilting');
    }

    function paintHero() {
      heroFrame = 0;
      if (!hero || !heroBox || !heroBox.width || !heroBox.height) return;
      const clamp = v => Math.max(-.5, Math.min(.5, v - .5));
      const px = clamp((hx - heroBox.left) / heroBox.width);
      const py = clamp((hy - heroBox.top) / heroBox.height);
      hero.style.setProperty('--hx', px.toFixed(4));
      hero.style.setProperty('--hy', py.toFixed(4));
      hero.style.setProperty('--hmx', (50 + 100 * px) + '%');
      hero.style.setProperty('--hmy', (50 + 100 * py) + '%');
      hero.classList.add('hero-active');
    }

    for (const item of cards) {
      item.addEventListener('pointermove', e => {
        if (root.dataset.reduceMotion || !fine.matches || e.pointerType !== 'mouse' || e.buttons) return reset();
        if (item !== card) {
          reset();
          card = item;
          box = item.getBoundingClientRect();
        }
        x = e.clientX;
        y = e.clientY;
        if (!frame) frame = requestAnimationFrame(paint);
      }, options);
      for (const event of ['pointerleave', 'pointercancel', 'pointerdown']) item.addEventListener(event, reset, options);
    }

    if (hero) {
      hero.addEventListener('pointermove', e => {
        if (root.dataset.reduceMotion || !fine.matches || e.pointerType !== 'mouse' || e.buttons) return resetHero();
        if (!heroBox) heroBox = hero.getBoundingClientRect();
        hx = e.clientX;
        hy = e.clientY;
        if (!heroFrame) heroFrame = requestAnimationFrame(paintHero);
      }, options);
      for (const event of ['pointerleave', 'pointercancel']) hero.addEventListener(event, () => { heroBox = null; resetHero(); }, options);
    }

    for (const event of ['blur', 'scroll', 'resize', 'motionchange']) {
      window.addEventListener(event, () => { reset(); heroBox = null; resetHero(); }, options);
    }
    document.addEventListener('visibilitychange', () => { reset(); resetHero(); }, options);
    fine.addEventListener('change', () => { reset(); resetHero(); }, options);
    disposeTilt = () => { reset(); resetHero(); controller.abort(); };
  }

  document.addEventListener('visibilitychange', () => root.classList.toggle('paused', document.hidden));

  // ===== MOTION-PRO : début =====
  // Compteurs KPI prudents (format français exact préservé, hors aria-live)
  function animateRuledCounter(valEl) {
    if (!valEl || valEl.dataset.mpCounted === '1' || valEl.closest('[aria-live]')) return;
    if (!enabled() || !proEnabled()) return;
    valEl.dataset.mpCounted = '1';
    const raw = valEl.textContent;
    if (!raw || raw.includes('–') || raw.includes('—') || raw.includes('/')) return;
    const match = raw.match(/^(\s*)([-−+]?\d[\d\u00a0\s]*?(?:,\d+)?)(\s*(?:%|MAD|SKU|u|h|j|pts)?\s*)$/);
    if (!match) return;
    const [, lead, numStr, tail] = match;
    if (lead) return;
    const norm = numStr.replace(/\u2212/g, '-').replace(/[\u00a0\s]/g, '').replace(',', '.');
    const target = Number(norm);
    if (!Number.isFinite(target) || target === 0) return;

    const decPart = numStr.includes(',') ? numStr.split(',')[1].length : 0;
    const usesSep = /[\u00a0\s]/.test(numStr);
    const usesNbsp = numStr.includes('\u00a0');
    const sep = usesNbsp ? '\u00a0' : ' ';
    const fmt = (n) => {
      const sign = n < 0 ? '-' : '';
      const fixed = Math.abs(n).toFixed(decPart);
      const [intPart, frac] = fixed.split('.');
      const grouped = usesSep ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : intPart;
      return sign + grouped + (decPart ? ',' + frac : '') + tail;
    };
    if (fmt(target) !== raw) return;

    cancelAnimationFrame(valEl.mpCounterFrame);
    valEl.setAttribute('aria-label', raw);
    const duration = 560;
    const start = performance.now();
    const step = (now) => {
      if (!valEl.isConnected || !enabled() || !proEnabled()) {
        valEl.textContent = raw;
        valEl.removeAttribute('aria-label');
        return;
      }
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      if (t < 1) {
        valEl.textContent = fmt(target * ease);
        valEl.mpCounterFrame = requestAnimationFrame(step);
      } else {
        valEl.textContent = raw;
        valEl.removeAttribute('aria-label');
      }
    };
    valEl.mpCounterFrame = requestAnimationFrame(step);
  }

  // Révélation d'un élément ciblé + nettoyage de will-change + compatibilité nebula.cjs
  function revealElement(el, immediate = false, vtSnapshot = false) {
    if (!el || !el.isConnected) return;
    if (el.dataset.mpRevealed === '1') return;
    el.dataset.mpRevealed = '1';
    el.classList.remove('mp-pending');
    revealObserver?.unobserve(el);

    if (!enabled() || !proEnabled()) {
      el.classList.remove('mp-will-animate', 'mp-revealed');
      delete el.dataset.mpVt;
      el.classList.add('is-drawing');
      el.querySelectorAll('.corridor-line').forEach((l) => l.classList.add('is-drawing'));
      return;
    }

    if (vtSnapshot) el.dataset.mpVt = '1';
    if (immediate && !vtSnapshot) el.style.setProperty('--i', '0');

    const cleanupWillChange = () => {
      el.classList.remove('mp-will-animate');
      clearTimeout(el._mpWcTimer);
    };

    if (el.dataset.mpReveal) {
      const heavyLayer = el.dataset.mpReveal === 'card' || el.dataset.mpReveal === 'media' || el.dataset.mpReveal === 'left' || el.dataset.mpReveal === 'right';
      if (heavyLayer) {
        el.classList.add('mp-will-animate');
        el.addEventListener('animationend', (e) => {
          if (e.target === el) cleanupWillChange();
        }, { once: true });
        el._mpWcTimer = setTimeout(cleanupWillChange, 950);
      }
      el.classList.add('mp-revealed');
    }

    if (el.matches('.board-slot, .kan-card, .ruled-item, .demo-card-3d')) {
      el.classList.add('card-enter');
      if (el.classList.contains('ruled-item') && (!immediate || vtSnapshot)) {
        const val = el.querySelector('.ruled-val');
        if (val) animateRuledCounter(val);
      }
    } else if (el.matches('.panel, .doc h2, h2')) {
      el.classList.add('section-enter');
    }

    if (el.matches('.steps-svg, .geo-corridor-svg')) {
      el.classList.add('is-drawing');
      el.querySelectorAll('.corridor-line').forEach((l) => l.classList.add('is-drawing'));
    }
  }

  function revealAllPending(scope = document.getElementById('main')) {
    if (!scope) return;
    for (const el of scope.querySelectorAll('.mp-pending')) revealElement(el, true);
  }

  function checkPendingInViewport() {
    const main = document.getElementById('main');
    if (!main) return;
    const pendings = main.querySelectorAll('.mp-pending');
    if (!pendings.length) return;
    const vh = window.innerHeight || 900;
    const toReveal = [];
    for (const el of pendings) {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 1.02 && r.bottom > -40) toReveal.push(el);
    }
    for (const el of toReveal) revealElement(el, false);
  }

  let fallbackSafetyTimer;
  function scheduleRevealSafety() {
    clearTimeout(fallbackSafetyTimer);
    fallbackSafetyTimer = setTimeout(() => {
      if (!enabled() || !proEnabled() || !globalThis.IntersectionObserver) {
        revealAllPending();
        return;
      }
      checkPendingInViewport();
    }, 1600);
  }

  // Un seul IntersectionObserver central (seuil ~0.12, rootMargin légèrement négatif)
  function getCentralObserver() {
    if (revealObserver || !globalThis.IntersectionObserver) return revealObserver;
    revealObserver = new IntersectionObserver((entries) => {
      let wave = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        if (!el.style.getPropertyValue('--i') && el.dataset.mpReveal === 'card') {
          el.style.setProperty('--i', String(Math.min(wave++, 7)));
        }
        revealElement(el, false);
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });
    return revealObserver;
  }

  function classifyRevealType(el, vh, panelHeight) {
    if (el.closest('.boot-stage, [hidden]')) return null;
    if (el.parentElement?.classList.contains('asymmetric')) {
      const idx = [...el.parentElement.children].indexOf(el);
      return idx === 0 ? 'left' : 'right';
    }
    if (el.matches('.doc-side-toc')) return 'right';
    if (el.matches('.board-slot, .kan-card, .ruled-item, .demo-card-3d, .acc-item, .depot-hero, .dash-filters-bar, .ag-summary, .grid > .panel')) {
      return 'card';
    }
    if (el.matches('.stack > .panel, .doc-column > .panel')) {
      if (panelHeight > vh * 0.85 || el.querySelector('.tablewrap, .acc-item, .chart-wrap, .geo-stage')) {
        return 'section-only';
      }
      return 'card';
    }
    if (el.matches('.chart-wrap, .depot-scene, .geo-stage, .report-capture, .doc-intro-logo, .steps-svg, .geo-corridor-svg')) {
      return 'media';
    }
    if (el.matches('.heading h1, .heading .heading-kicker, .doc-h2-wrap h2, .panel-head h2, .lane h3')) {
      if (el.closest('.grid > .panel')) return null;
      return 'heading';
    }
    if (el.matches('.heading .sub, .doc > p, .doc > ul, .doc > ol, .doc > pre, .notice')) {
      if (el.closest('.grid > .panel')) return null;
      return 'copy';
    }
    if (el.matches('.data-table tbody tr, .sites-table tbody tr')) {
      if (isFlippingRows || el.closest('[data-mp-no-row-reveal="1"]')) return null;
      return 'row';
    }
    return null;
  }

  const REVEAL_SELECTOR = [
    '.grid.asymmetric > *',
    '.doc-side-toc',
    '.board-slot',
    '.kan-card',
    '.ruled-item',
    '.demo-card-3d',
    '.acc-item',
    '.depot-hero',
    '.dash-filters-bar',
    '.ag-summary',
    '.grid > .panel',
    '.stack > .panel',
    '.doc-column > .panel',
    '.chart-wrap',
    '.depot-scene',
    '.geo-stage',
    '.report-capture',
    '.doc-intro-logo',
    '.steps-svg',
    '.geo-corridor-svg',
    '.heading h1',
    '.heading .heading-kicker',
    '.doc-h2-wrap h2',
    '.panel-head h2',
    '.lane h3',
    '.heading .sub',
    '.doc > p',
    '.doc > ul',
    '.doc > ol',
    '.doc > pre',
    '.notice',
    '.data-table tbody tr',
    '.sites-table tbody tr',
  ].join(',');

  function scanRevealScope(scope, enteringNow = routeEntering) {
    const main = document.getElementById('main');
    if (!scope || !main || !scope.isConnected) return;
    const candidates = [];
    if (scope.matches?.(REVEAL_SELECTOR)) candidates.push(scope);
    for (const el of scope.querySelectorAll(REVEAL_SELECTOR)) candidates.push(el);
    if (!candidates.length) return;

    const activeMotion = enabled() && proEnabled();
    const vh = window.innerHeight || 900;
    const io = getCentralObserver();
    const siblingCounters = new WeakMap();
    const rowPerTable = new WeakMap();

    // Phase READ pure : aucune écriture DOM avant d'avoir mesuré les positions (zéro layout thrashing)
    const measured = [];
    for (const el of candidates) {
      if (el.dataset.mpObserved === '1') continue;
      const isSectionPanel = el.matches('.stack > .panel, .doc-column > .panel');
      const panelHeight = isSectionPanel ? el.offsetHeight : 0;
      const type = classifyRevealType(el, vh, panelHeight);
      if (!type) {
        measured.push({ el, type: null, inView: true });
        continue;
      }
      if (type === 'row') {
        const tb = el.closest('tbody') || el.parentElement;
        const count = (rowPerTable.get(tb) || 0) + 1;
        rowPerTable.set(tb, count);
        if (count > 8) {
          measured.push({ el, type: null, inView: true });
          continue;
        }
      }
      const rect = activeMotion ? el.getBoundingClientRect() : null;
      const inView = !rect || (rect.top < vh * 0.96 && rect.bottom > -20);
      measured.push({ el, type, inView });
    }

    // Phase WRITE pure : marquage et enregistrement sans relire la géométrie
    const visibleToReveal = [];
    const useVtSnapshot = enteringNow && !root.classList.contains('shell-boot') && Boolean(document.startViewTransition);

    for (const item of measured) {
      const { el, type, inView } = item;
      el.dataset.mpObserved = '1';
      if (!type) continue;
      if (type === 'section-only') {
        el.classList.add('section-enter');
        continue;
      }

      el.dataset.mpReveal = type;
      const parent = el.parentElement || main;
      const idx = siblingCounters.get(parent) || 0;
      siblingCounters.set(parent, idx + 1);
      el.style.setProperty('--i', String(Math.min(idx, 7)));

      if (!activeMotion || !io) {
        revealElement(el, true);
        continue;
      }

      if (inView) {
        if (!useVtSnapshot && (enteringNow || el.closest('#ai-body, #ag-detail, #data-result, #arch-diagram-host'))) {
          el.classList.add('mp-pending');
          visibleToReveal.push(el);
        } else {
          revealElement(el, useVtSnapshot, useVtSnapshot);
        }
      } else {
        el.classList.add('mp-pending');
        io.observe(el);
      }
    }

    if (visibleToReveal.length && !root.classList.contains('shell-boot')) {
      requestAnimationFrame(() => {
        for (const el of visibleToReveal) {
          if (el.classList.contains('mp-pending')) revealElement(el, false);
        }
      });
    }
    scheduleRevealSafety();
  }

  let focusHooked = false;
  function ensureMainObservers() {
    const main = document.getElementById('main');
    if (!main) return;
    if (!focusHooked) {
      focusHooked = true;
      main.addEventListener('focusin', (e) => {
        let cur = e.target;
        while (cur && cur !== main) {
          if (cur.classList?.contains('mp-pending')) revealElement(cur, true);
          cur = cur.parentElement;
        }
      });
    }
    if (mainObserver) return;
    mainObserver = new MutationObserver((mutations) => {
      if (!proEnabled()) return;
      for (const m of mutations) {
        if (!m.addedNodes.length) continue;
        // Ignorer les mises à jour internes des chiffres/compteurs pour ne pas rescanner pendant l'animation
        const tgt = m.target?.nodeType === 1 ? m.target : m.target?.parentElement;
        if (tgt?.closest?.('.board-digits, .ruled-val, .boot-stage')) continue;
        for (const node of m.addedNodes) {
          if (node.nodeType === 1 && !node.classList?.contains('mp-ignored')) {
            pendingScanNodes.add(node);
          }
        }
      }
      if (!pendingScanNodes.size) return;
      if (mainScanFrame) cancelAnimationFrame(mainScanFrame);
      mainScanFrame = requestAnimationFrame(() => {
        mainScanFrame = 0;
        const roots = [...pendingScanNodes];
        pendingScanNodes.clear();
        refreshScrollLimit();
        for (const node of roots) scanRevealScope(node, false);
      });
    });
    mainObserver.observe(main, { childList: true, subtree: true });
  }
  ensureMainObservers();
  // ===== MOTION-PRO : fin =====

  function bindReveals(host, entering) {
    // ===== MOTION-PRO : début =====
    if (proEnabled()) {
      routeEntering = Boolean(entering);
      ensureMainObservers();
      scanRevealScope(host, Boolean(entering));
      return;
    }
    // ===== MOTION-PRO : fin =====
    revealObserver?.disconnect();
    const targets = host.querySelectorAll(entering
      ? '.steps-svg, .geo-corridor-svg, .board-slot, .kan-card, .ruled-item, .demo-card-3d, .stack > .panel, .stack > .grid > .panel, .doc-column > .panel, .doc h2'
      : '.steps-svg, .geo-corridor-svg');
    if (!targets.length) return;
    if (!enabled() || !globalThis.IntersectionObserver) {
      for (const svg of targets) {
        svg.classList.add('is-drawing');
        svg.querySelectorAll('.corridor-line').forEach((l) => l.classList.add('is-drawing'));
      }
      return;
    }
    revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        revealObserver.unobserve(entry.target);
        if (!enabled()) continue;
        if (entry.target.matches('.board-slot, .kan-card, .ruled-item, .demo-card-3d')) {
          const idx = entry.target.parentElement
            ? [...entry.target.parentElement.children].indexOf(entry.target)
            : 0;
          entry.target.style.setProperty('--stagger', `${Math.min(idx, 6) * 42}ms`);
          entry.target.classList.add('card-enter');
        } else if (!entry.target.matches('svg')) {
          entry.target.classList.add('section-enter');
        }
        entry.target.classList.add('is-drawing');
        entry.target.querySelectorAll('.corridor-line').forEach((l) => l.classList.add('is-drawing'));
      }
    }, { threshold: 0.12 });
    for (const el of targets) revealObserver.observe(el);
  }

  function refresh3D(scope = document.getElementById('main')) {
    const main = document.getElementById('main');
    if (main) initNebula3DExperience(main);
    // ===== MOTION-PRO : début =====
    if (proEnabled()) {
      if (scope) scanRevealScope(scope, false);
      return;
    }
    // ===== MOTION-PRO : fin =====
    if (!scope || !enabled()) return;
    const cards = scope.querySelectorAll('.kan-card, .ruled-item, .demo-card-3d');
    cards.forEach((el, idx) => {
      el.style.setProperty('--stagger', `${Math.min(idx, 6) * 35}ms`);
      el.classList.remove('card-enter');
      void el.offsetWidth;
      el.classList.add('card-enter');
    });
  }

  function transitionPanel(el) {
    if (!el) return;
    if (enabled()) {
      el.classList.remove('tab-enter-3d');
      void el.offsetWidth;
      el.classList.add('tab-enter-3d');
    }
    refresh3D(el);
  }

  function prepare(host, page, entering, options = {}) {
    tableResize?.disconnect();
    currentRoutePage = page;
    spyObserver?.disconnect();
    pageTargets = collectSections(host, page);
    sectionBar = undefined;
    sideToc = host.querySelector('.doc-side-toc-links');
    activeSection = undefined;

    host.querySelectorAll('.section-toc').forEach((n) => n.remove());

    if (pageTargets.length > 1) {
      if (sideToc) {
        sideToc.replaceChildren();
        // ===== MOTION-PRO : début =====
        if (proEnabled()) {
          const marker = document.createElement('span');
          marker.className = 'doc-toc-marker';
          marker.setAttribute('aria-hidden', 'true');
          sideToc.append(marker);
        }
        // ===== MOTION-PRO : fin =====
        for (const target of pageTargets) {
          target.id = slug(target.label);
          target.element.id ||= target.id;
          target.element.classList.add('section-target');
          target.sideLink = document.createElement('a');
          target.sideLink.textContent = target.label;
          target.sideLink.href = `#${target.id}`;
          target.sideLink.addEventListener('click', (event) => {
            event.preventDefault();
            goTo(target.id);
          });
          sideToc.append(target.sideLink);
        }
      } else {
        sectionBar = document.createElement('nav');
        sectionBar.className = 'section-toc';
        sectionBar.setAttribute('aria-label', 'Sur cette page');
        const caption = document.createElement('span');
        caption.className = 'section-toc-label';
        caption.textContent = 'Sur cette page';
        const rail = document.createElement('div');
        rail.className = 'section-toc-rail';
        const marker = document.createElement('span');
        marker.className = 'section-toc-marker';
        marker.setAttribute('aria-hidden', 'true');
        rail.append(marker);
        sectionBar.append(caption, rail);

        for (const target of pageTargets) {
          target.id = slug(target.label);
          target.element.id ||= target.id;
          target.element.classList.add('section-target');
          target.link = document.createElement('a');
          target.link.textContent = target.label;
          target.link.href = `#${target.id}`;
          target.link.addEventListener('click', (event) => {
            event.preventDefault();
            goTo(target.id);
          });
          rail.append(target.link);
        }

        const after = page === 'dashboard'
          ? host.querySelector('.dash-filters-bar') || host.querySelector('.heading')
          : host.querySelector('.heading');
        after?.after(sectionBar);
      }

      if (globalThis.IntersectionObserver) {
        spyObserver = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const found = pageTargets.find((t) => t.element === entry.target);
              if (found) setActiveTarget(found);
            }
          }
        }, { rootMargin: '-88px 0px -60% 0px', threshold: 0 });
        for (const t of pageTargets) spyObserver.observe(t.element);
      }
      requestAnimationFrame(() => {
        if (!activeSection && pageTargets.length) setActiveTarget(pageTargets[0]);
      });
    }

    if (page === 'dashboard' && entering && options.sessionIntro) {
      host.classList.add('session-intro');
      setTimeout(() => host.classList.remove('session-intro'), 900);
    } else {
      host.classList.remove('session-intro');
    }

    observeTables(host);
    syncAllSwitches(host);
    bindStickyKpi(host);
    initNebula3DExperience(host);
    bindReveals(host, entering);
    refreshScrollLimit();
    scheduleScroll();

    // ===== MOTION-PRO : début =====
    // Enchaîne la fin de shell-boot avec la première vague d'apparition du contenu
    if (proEnabled() && root.classList.contains('shell-boot')) {
      clearTimeout(bootExitTimer);
      root.classList.add('shell-boot-exiting');
      bootExitTimer = setTimeout(() => {
        root.classList.remove('shell-boot', 'shell-boot-exiting');
        checkPendingInViewport();
      }, 160);
    }
    // ===== MOTION-PRO : fin =====
  }

  function toTop(instant = false) {
    // ===== MOTION-PRO : début =====
    const forceInstant = instant || !enabled() || !proEnabled();
    if (forceInstant) root.dataset.scrollInstant = 'true';
    window.scrollTo({ top: 0, behavior: forceInstant ? 'instant' : 'smooth' });
    if (forceInstant) requestAnimationFrame(() => { delete root.dataset.scrollInstant; });
    // ===== MOTION-PRO : fin =====
    scheduleScroll();
  }

  function observeScene(element, onChange) {
    let visible = element ? element.getBoundingClientRect().top < window.innerHeight + 80 : true;
    const isActive = () => visible && !document.hidden;
    if (!element || !globalThis.IntersectionObserver) {
      return { visible: isActive, stop() {} };
    }
    const scene = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      onChange?.(isActive());
    }, { rootMargin: '60px 0px' });
    scene.observe(element);
    const onVis = () => onChange?.(isActive());
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('motionchange', onVis);
    return {
      visible: isActive,
      stop() {
        scene.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('motionchange', onVis);
      },
    };
  }

  function animateNumber(el, fromVal, toVal, formatter, duration = 400) {
    if (!el) return;
    cancelAnimationFrame(el.numberFrame);
    if (!enabled() || fromVal === toVal || !Number.isFinite(fromVal) || !Number.isFinite(toVal)) {
      el.textContent = formatter(toVal);
      return;
    }
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      el.textContent = formatter(fromVal + (toVal - fromVal) * ease);
      if (t < 1 && enabled()) el.numberFrame = requestAnimationFrame(step);
      else el.textContent = formatter(toVal);
    }
    el.numberFrame = requestAnimationFrame(step);
  }

  function flipRows(tbody, updateFn) {
    // ===== MOTION-PRO : début =====
    isFlippingRows = true;
    if (tbody) tbody.dataset.mpNoRowReveal = '1';
    try {
      if (!tbody || !enabled()) { updateFn(); return; }
      const rows = [...tbody.querySelectorAll('tr[data-key]')].slice(0, 25);
      const before = new Map(rows.map((r) => [r.dataset.key, r.getBoundingClientRect().top]));
      updateFn();
      const nextRows = [...tbody.querySelectorAll('tr[data-key]')].slice(0, 25);
      for (const row of nextRows) {
        const oldTop = before.get(row.dataset.key);
        if (oldTop === undefined) continue;
        const dy = oldTop - row.getBoundingClientRect().top;
        if (Math.abs(dy) < 1) continue;
        row.style.willChange = 'transform';
        const anim = row.animate(
          [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
          { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
        anim.onfinish = anim.oncancel = () => { row.style.willChange = ''; };
      }
    } finally {
      isFlippingRows = false;
      if (tbody) requestAnimationFrame(() => { delete tbody.dataset.mpNoRowReveal; });
    }
    // ===== MOTION-PRO : fin =====
  }

  addEventListener('scroll', scheduleScroll, { passive: true });
  addEventListener('resize', () => {
    refreshScrollLimit();
    scheduleScroll();
    observeTables(document);
    syncAllSwitches(document);
  }, { passive: true });
  // ===== MOTION-PRO : début =====
  addEventListener('pagehide', () => {
    clearTimeout(saveScrollTimer);
    try { sessionStorage.setItem(`nexalog-scroll:${currentRoutePage}`, String(scrollPositions.get(currentRoutePage) ?? Math.round(window.scrollY))); } catch {}
  });
  // ===== MOTION-PRO : fin =====
  preference.addEventListener('change', () => {
    syncReduceMotionAttr();
    if (!enabled()) cancelRunningAnimations();
  });

  if (topButton) {
    topButton.innerHTML = `<svg class="back-to-top-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20"/></svg><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>`;
    // ===== MOTION-PRO : début =====
    if (!proEnabled()) topButton.hidden = false;
    // ===== MOTION-PRO : fin =====
    topButton.inert = true;
    topButton.addEventListener('click', () => {
      document.getElementById('main')?.focus({ preventScroll: true });
      toTop();
    });
  }

  syncReduceMotionAttr();
  if (root.classList.contains('shell-boot')) {
    // ===== MOTION-PRO : début =====
    bootExitTimer = setTimeout(() => {
      root.classList.remove('shell-boot', 'shell-boot-exiting');
      checkPendingInViewport();
    }, 750);
    // ===== MOTION-PRO : fin =====
  }

  N.motion = {
    enabled,
    // ===== MOTION-PRO : début =====
    proEnabled,
    cancelRunningAnimations,
    setMotionPro(on) {
      if (on) delete root.dataset.motionPro;
      else {
        root.dataset.motionPro = 'off';
        revealAllPending();
      }
      syncAllSwitches(document);
    },
    // ===== MOTION-PRO : fin =====
    getReducedPref,
    setReducedPref,
    consumeSessionIntro,
    saveScroll,
    getSavedScroll,
    prepare,
    refresh3D,
    transitionPanel,
    goTo,
    toTop,
    observeScene,
    observeTables,
    syncSwitchThumb,
    syncAllSwitches,
    syncNavBar,
    animateNumber,
    flipRows,
    slug,
  };
})(globalThis.Nexa ||= {});
