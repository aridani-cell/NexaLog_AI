(function (N) {
  'use strict';

  const motionOn = () => N.motion?.enabled?.() ?? true;
  const raf = globalThis.requestAnimationFrame?.bind(globalThis) || ((fn) => setTimeout(fn, 16));
  const caf = globalThis.cancelAnimationFrame?.bind(globalThis) || clearTimeout;

  const activeLoops = new Set();
  function clear3D() {
    for (const stop of activeLoops) stop();
    activeLoops.clear();
  }

  function bindStop(canvas, stopFn) {
    canvas._vipStop?.();
    const wrap = () => { stopFn(); activeLoops.delete(wrap); };
    canvas._vipStop = wrap;
    activeLoops.add(wrap);
  }

  function setupCanvas(canvas) {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || canvas.clientWidth || 380));
    const h = Math.max(180, Math.round(rect.height || canvas.clientHeight || 256));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function rrect(ctx, x, y, w, h, r) {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function getEarthTexture() {
    if (N._earthTex) return N._earthTex;
    const W = 1024, H = 512;
    const geo = N.GEO || { land: [], morocco: [] };
    const maskCan = document.createElement('canvas');
    maskCan.width = W; maskCan.height = H;
    const mctx = maskCan.getContext('2d');
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, W, H);
    const drawPolys = (polys, fill) => {
      mctx.fillStyle = fill;
      for (const flat of polys) {
        if (flat.length < 6) continue;
        mctx.beginPath();
        for (let i = 0; i < flat.length; i += 2) {
          const px = ((flat[i] + 180) / 360) * W, py = ((90 - flat[i + 1]) / 180) * H;
          if (i === 0) mctx.moveTo(px, py); else mctx.lineTo(px, py);
        }
        mctx.closePath();
        mctx.fill();
      }
    };
    drawPolys(geo.land, '#ffffff');
    if (geo.morocco?.length) drawPolys([geo.morocco], '#ffffff');
    const mask = mctx.getImageData(0, 0, W, H).data;
    const tex = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const land = mask[i * 4] > 140;
      const o = i * 4;
      tex[o] = land ? 62 : 12;
      tex[o + 1] = land ? 98 : 42;
      tex[o + 2] = land ? 58 : 96;
      tex[o + 3] = 255;
    }
    N._earthTex = { W, H, data: tex };
    return N._earthTex;
  }

  function statusForOtd(otd) {
    if (otd == null) return { color: '#94A3B8', glyph: '•' };
    if (otd >= 0.97) return { color: '#10B981', glyph: '✓' };
    if (otd >= 0.90) return { color: '#F59E0B', glyph: '!' };
    return { color: '#F43F5E', glyph: '▲' };
  }

  function mountGlobe(canvas, options = {}) {
    if (!canvas) return null;
    const stage = canvas.parentElement;
    let ctrl, activeCanvas = canvas;
    let mode = options.initialView || 'earth';
    let layer = options.initialLayer || 'network';
    const state = {
      ...options,
      onModeChange: (m) => {
        mode = m;
        options.onModeChange?.(m);
      },
    };
    function fallback() {
      activeCanvas._vipStop?.();
      stage?.querySelector('.vip-globe-hud-canvas')?.remove();
      // Un canvas ayant déjà reçu un contexte WebGL ne peut pas passer en 2D.
      const replacement = activeCanvas.cloneNode(false);
      activeCanvas.replaceWith(replacement);
      activeCanvas = replacement;
      if (stage && !(stage.nextElementSibling?.classList.contains('scene-status'))) {
        const status = document.createElement('p');
        status.className = 'scene-status';
        status.setAttribute('role', 'status');
        status.textContent = 'WebGL indisponible · Rendu cartographique de secours 2D.';
        stage.after(status);
      }
      ctrl = mountCanvasGlobe(replacement, { ...state, initialView: mode, initialLayer: layer });
    }
    if (N.GL?.supported()) {
      try {
        ctrl = N.GL.mountGlobeWebGL(canvas, state, (target, stop) => {
          target.addEventListener('webglcontextlost', fallback, { once: true });
          bindStop(target, () => {
            target.removeEventListener('webglcontextlost', fallback);
            stop();
          });
        });
      } catch (e) { console.warn('Globe 2D', e); }
    }
    if (!ctrl) fallback();
    return {
      setView(next) { mode = next; ctrl.setView?.(next); },
      setLayer(next) { layer = next; ctrl.setLayer?.(next); },
      focusHub(id) { ctrl.focusHub?.(id); },
      zoomBy(factor) { ctrl.zoomBy?.(factor); },
      recenterMorocco() { mode = 'morocco'; ctrl.recenterMorocco?.(); },
      resetCamera() { mode = 'earth'; ctrl.resetCamera?.(); },
      togglePause() { return ctrl.togglePause?.() ?? false; },
      isPaused() { return ctrl.isPaused?.() ?? false; },
      getState() { return ctrl.getState?.() ?? { viewMode: mode, activeLayer: layer }; },
      restoreState(st) {
        if (st?.viewMode) mode = st.viewMode;
        if (st?.activeLayer) layer = st.activeLayer;
        ctrl.restoreState?.(st);
      },
      update(next) { Object.assign(state, next); ctrl.update?.(next); },
    };
  }

  function mountCanvasGlobe(canvas, options) {
    const geo = N.GEO || { morocco: [], neighbors: [], warehouses: [], corridors: [] };
    const earthTex = getEarthTexture();
    const baseHubs = (geo.warehouses && geo.warehouses.length)
      ? geo.warehouses.map((w) => ({ ...w }))
      : [
          { id: 'WH-CAS', label: 'Casablanca', lat: 33.5731, lon: -7.5898, main: true, approx: true },
          { id: 'WH-TNG', label: 'Tanger', lat: 35.7595, lon: -5.8340, main: false, approx: true },
          { id: 'WH-MRK', label: 'Marrakech', lat: 31.6295, lon: -7.9811, main: false, approx: true },
        ];
    let currentSelected = options.selected || '';
    let hubs = [];
    const syncHubs = (list) => {
      hubs = baseHubs.map((b) => {
        const found = (list || []).find((h) => h.id === b.id);
        return {
          ...b,
          otd: found?.otd ?? null,
          delivered: found?.delivered ?? 0,
          late: found?.late ?? 0,
        };
      });
    };
    syncHubs(options.hubs);

    const toVec = (lat, lon) => {
      const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180, cl = Math.cos(la);
      return { x: cl * Math.sin(lo), y: -Math.sin(la), z: cl * Math.cos(lo) };
    };
    const parseRing = (flat) => {
      const out = [];
      for (let i = 0; i < flat.length; i += 2) out.push(toVec(flat[i + 1], flat[i]));
      return out;
    };
    const moroccoPoly = geo.morocco?.length ? parseRing(geo.morocco) : [];
    const corridorVecs = (geo.corridors || []).map((c) => ({
      ...c,
      pts: c.pts.map(([lo, la]) => toVec(la, lo)),
    }));
    const rot = (v, cy, sy, cp, sp) => {
      const x1 = v.x * cy - v.z * sy, z1 = v.x * sy + v.z * cy;
      return { x: x1, y: v.y * cp - z1 * sp, z: v.y * sp + z1 * cp };
    };

    const PRESETS = {
      earth: { yaw: -0.22, pitch: -0.38, zoom: 1.0 },
      morocco: { yaw: -0.125, pitch: -0.525, zoom: 3.15 },
      network: { yaw: -0.122, pitch: -0.57, zoom: 3.65 },
    };
    let viewMode = PRESETS[options.initialView] ? options.initialView : 'morocco';
    let activeLayer = options.initialLayer || 'network';
    let animPaused = false;
    let yaw = PRESETS[viewMode].yaw, pitch = PRESETS[viewMode].pitch, zoom = PRESETS[viewMode].zoom;
    let targetYaw = yaw, targetPitch = pitch, targetZoom = zoom;
    let dragging = false, movedDuringDrag = false, lastX = 0, lastY = 0;
    let hoverHub = null, hitBoxes = [], t = 0.5, frameId = 0, stopped = false;

    const sphereCan = document.createElement('canvas');
    let sphereImg = null, lastSize = 0;

    function renderSphereBuffer(dia, cosY, sinY, cosP, sinP) {
      if (lastSize !== dia) {
        sphereCan.width = dia; sphereCan.height = dia;
        sphereImg = sphereCan.getContext('2d').createImageData(dia, dia);
        lastSize = dia;
      }
      const out = sphereImg.data;
      const { W, H, data: tex } = earthTex;
      const rad = dia * 0.5, invR = 1 / rad, invPi = 1 / Math.PI, inv2Pi = 0.5 / Math.PI;
      for (let py = 0; py < dia; py++) {
        const sy = (py + 0.5 - rad) * invR;
        const sy2 = sy * sy;
        for (let px = 0; px < dia; px++) {
          const sx = (px + 0.5 - rad) * invR;
          const r2 = sx * sx + sy2;
          const oidx = (py * dia + px) * 4;
          if (r2 >= 1) { out[oidx + 3] = 0; continue; }
          const vx = sx / zoom, vy = sy / zoom;
          const v2 = Math.min(0.999, vx * vx + vy * vy);
          const vz = Math.sqrt(1 - v2);
          const ey = vy * cosP + vz * sinP, ez1 = -vy * sinP + vz * cosP;
          const ex = vx * cosY + ez1 * sinY, ez = -vx * sinY + ez1 * cosY;
          const lon = Math.atan2(ex, ez), lat = Math.asin(-Math.max(-1, Math.min(1, ey)));
          const tx = Math.max(0, Math.min(W - 1, (((lon * inv2Pi) + 0.5) * (W - 1)) | 0));
          const ty = Math.max(0, Math.min(H - 1, ((0.5 - lat * invPi) * (H - 1)) | 0));
          const ti = (ty * W + tx) * 4;
          const light = 0.38 + 0.62 * Math.sqrt(1 - r2);
          out[oidx] = (tex[ti] * light) | 0;
          out[oidx + 1] = (tex[ti + 1] * light) | 0;
          out[oidx + 2] = (tex[ti + 2] * light) | 0;
          out[oidx + 3] = 255;
        }
      }
      sphereCan.getContext('2d').putImageData(sphereImg, 0, 0);
    }

    function draw() {
      const { ctx, w, h } = setupCanvas(canvas);
      const tc = N.themeColors?.() || { dark: false, bg: '#EBF0F3', marine: '#0C2A5C', marineInk: '#EAF1FB', cobalt: '#0B5FD1' };
      const isZoomedMa = zoom > 1.85;
      ctx.fillStyle = !tc.dark && isZoomedMa ? '#DCE7F3' : (tc.dark ? '#080C17' : '#0E2447');
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5, cy = h * 0.5;
      const baseR = Math.min(w * 0.36, h * 0.42);
      const visualR = baseR * (zoom > 1 ? 1 + (zoom - 1) * 0.14 : 1);
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw), cosP = Math.cos(pitch), sinP = Math.sin(pitch);

      renderSphereBuffer(Math.max(160, Math.min(280, Math.round(visualR * 2))), cosY, sinY, cosP, sinP);
      ctx.drawImage(sphereCan, cx - visualR, cy - visualR, visualR * 2, visualR * 2);

      const Rproj = visualR * zoom;
      if (moroccoPoly.length) {
        const pts = moroccoPoly.map((v) => rot(v, cosY, sinY, cosP, sinP));
        if (pts.some((p) => p.z > 0.05)) {
          ctx.beginPath();
          let started = false;
          for (const p of pts) {
            if (p.z > -0.05) {
              const sx = cx + p.x * Rproj, sy = cy + p.y * Rproj;
              if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
            }
          }
          ctx.closePath();
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      const showRoutes = activeLayer === 'network' || activeLayer === 'flows' || activeLayer === 'delays' || viewMode === 'network';
      if (showRoutes) {
        for (const cor of corridorVecs) {
          const pts = cor.pts.map((v) => rot(v, cosY, sinY, cosP, sinP));
          if (!pts.some((p) => p.z > 0.05)) continue;
          ctx.beginPath();
          let stLine = false;
          for (const p of pts) {
            if (p.z > 0) {
              const sx = cx + p.x * Rproj, sy = cy + p.y * Rproj;
              if (!stLine) { ctx.moveTo(sx, sy); stLine = true; } else ctx.lineTo(sx, sy);
            }
          }
          const isHw = cor.kind === 'highway';
          ctx.strokeStyle = activeLayer === 'delays' && isHw ? '#F43F5E' : (activeLayer === 'flows' && isHw ? '#10B981' : (isHw ? '#38BDF8' : 'rgba(148,163,184,0.45)'));
          ctx.lineWidth = isHw ? 2.1 : 1.1;
          ctx.stroke();

          if (isHw && !animPaused && motionOn()) {
            const prog = (t * 0.14 + (cor.id === 'CAS-TNG' ? 0.1 : 0.45)) % 1;
            const idxF = prog * (pts.length - 1);
            const i0 = Math.min(pts.length - 2, Math.floor(idxF));
            const fr = idxF - i0;
            const p0 = pts[i0], p1 = pts[i0 + 1];
            const pz = p0.z + (p1.z - p0.z) * fr;
            if (pz > 0.05) {
              const px = cx + (p0.x + (p1.x - p0.x) * fr) * Rproj;
              const py = cy + (p0.y + (p1.y - p0.y) * fr) * Rproj;
              ctx.fillStyle = '#FFFFFF';
              ctx.strokeStyle = '#6D28D9';
              ctx.lineWidth = 1.5;
              ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
          }
        }
      }

      const placed = [];
      const overlaps = (x, y, bw, bh) => placed.some((b) => !(x + bw + 4 < b.x || x - 4 > b.x + b.w || y + bh + 4 < b.y || y - 4 > b.y + b.h));
      hitBoxes = [];
      const ordered = [...hubs].sort((a, b) => (a.id === currentSelected ? -1 : b.id === currentSelected ? 1 : a.main ? -1 : 1));
      for (const hub of ordered) {
        const p = rot(toVec(hub.lat, hub.lon), cosY, sinY, cosP, sinP);
        if (p.z < 0.02) continue;
        const sx = cx + p.x * Rproj, sy = cy + p.y * Rproj;
        const isSel = currentSelected === hub.id;
        const isActive = isSel || hoverHub === hub.id;
        const st = statusForOtd(hub.otd);

        ctx.fillStyle = isSel ? '#8B5CF6' : st.color;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx, sy, isSel ? 6 : 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        const otdTxt = hub.otd != null ? ` ${(hub.otd * 100).toFixed(1).replace('.', ',')}\u00a0%` : '';
        const text = `${st.glyph} ${hub.label}${otdTxt}`;
        ctx.font = '600 11.5px "Public Sans", "Segoe UI", sans-serif';
        const bw = ctx.measureText(text).width + 14, bh = 22;
        const cands = [
          [sx + 14, sy - bh * 0.5],
          [sx - bw - 14, sy - bh * 0.5],
          [sx - bw * 0.5, sy - bh - 12],
          [sx - bw * 0.5, sy + 12],
        ];
        let lx = cands[0][0], ly = cands[0][1];
        for (const [cx0, cy0] of cands) {
          const tx = Math.max(8, Math.min(w - bw - 8, cx0));
          const ty = Math.max(42, Math.min(h - bh - 28, cy0));
          if (!overlaps(tx, ty, bw, bh)) { lx = tx; ly = ty; break; }
          lx = tx; ly = ty;
        }
        placed.push({ x: lx, y: ly, w: bw, h: bh });
        ctx.fillStyle = isSel ? '#6D28D9' : 'rgba(15, 23, 42, 0.90)';
        ctx.strokeStyle = isSel ? '#DDD6FE' : st.color;
        ctx.lineWidth = isActive ? 1.4 : 1;
        rrect(ctx, lx, ly, bw, bh, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(text, lx + 7, ly + 15);
        hitBoxes.push({ hub, x: sx, y: sy, r: 18, lx, ly, bw, bh });
      }
    }

    function startLoop() {
      if (stopped || frameId || !motionOn() || !visibility.visible()) return;
      frameId = raf(tick);
    }

    function stopLoop() {
      if (frameId) { caf(frameId); frameId = 0; }
    }

    function setView(mode) {
      viewMode = PRESETS[mode] ? mode : 'morocco';
      const p = PRESETS[viewMode];
      targetYaw = p.yaw; targetPitch = p.pitch; targetZoom = p.zoom;
      if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; zoom = targetZoom; }
      options.onModeChange?.(viewMode);
      draw();
    }

    function setLayer(nextLayer) { activeLayer = nextLayer || 'network'; draw(); }

    function focusHub(id) {
      const hub = hubs.find((h) => h.id === id);
      if (!hub) return;
      viewMode = 'morocco';
      targetYaw = (hub.lon * Math.PI) / 180;
      targetPitch = -(hub.lat * Math.PI) / 180;
      targetZoom = 3.85;
      if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; zoom = targetZoom; }
      options.onModeChange?.('morocco');
      draw();
    }

    function zoomBy(factor) {
      // gl uses camDist*factor where <1 zooms in; in 2D zoom>1 zooms in so invert factor
      targetZoom = Math.max(0.85, Math.min(4.8, targetZoom / (factor || 1)));
      viewMode = targetZoom > 1.85 ? 'morocco' : 'earth';
      options.onModeChange?.(viewMode);
      if (!motionOn()) zoom = targetZoom;
      draw();
    }

    const visibility = N.motion.observeScene(canvas, (isVis) => {
      if (isVis && motionOn()) startLoop();
      else stopLoop();
    });

    function tick() {
      frameId = 0;
      if (stopped || !visibility.visible() || !motionOn()) return;
      if (!animPaused) t += 0.016;
      if (!dragging && !animPaused && viewMode === 'earth') {
        const autoYaw = -0.18 + Math.sin(t * 0.22) * 0.16;
        targetYaw += (autoYaw - targetYaw) * 0.01;
      }
      yaw += (targetYaw - yaw) * 0.12;
      pitch += (targetPitch - pitch) * 0.12;
      zoom += (targetZoom - zoom) * 0.12;
      draw();
      startLoop();
    }

    draw();
    startLoop();

    const resize = new ResizeObserver(() => draw());
    resize.observe(canvas);
    const themeObs = new MutationObserver(() => draw());
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true; movedDuringDrag = false; lastX = e.clientX; lastY = e.clientY;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        if (Math.hypot(dx, dy) > 3) movedDuringDrag = true;
        targetYaw -= dx * 0.006;
        targetPitch = Math.max(-1.2, Math.min(1.2, targetPitch - dy * 0.005));
        lastX = e.clientX; lastY = e.clientY;
        if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; draw(); }
        return;
      }
      const hit = hitBoxes.find((b) => Math.hypot(mx - b.x, my - b.y) <= b.r || (mx >= b.lx && mx <= b.lx + b.bw && my >= b.ly && my <= b.ly + b.bh));
      hoverHub = hit ? hit.hub.id : null;
      canvas.style.cursor = hit ? 'pointer' : 'grab';
    });
    const endDrag = () => { dragging = false; canvas.style.cursor = hoverHub ? 'pointer' : 'grab'; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', (e) => {
      if (!e.shiftKey && !options.freeWheel) return;
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      zoomBy((e.deltaY || e.deltaX) > 0 ? 1.12 : 0.89);
    }, { passive: false });
    canvas.addEventListener('click', (e) => {
      if (movedDuringDrag) return;
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const hit = hitBoxes.find((b) => Math.hypot(mx - b.x, my - b.y) <= b.r || (mx >= b.lx && mx <= b.lx + b.bw && my >= b.ly && my <= b.ly + b.bh));
      if (hit && options.onSelect) options.onSelect(hit.hub.id);
    });

    bindStop(canvas, () => { stopped = true; stopLoop(); visibility.stop(); resize.disconnect(); themeObs.disconnect(); });
    return {
      setView,
      setLayer,
      focusHub,
      zoomBy,
      recenterMorocco: () => setView('morocco'),
      resetCamera: () => setView('earth'),
      togglePause: () => { animPaused = !animPaused; if (!animPaused) startLoop(); draw(); return animPaused; },
      isPaused: () => animPaused,
      getState: () => ({ viewMode, activeLayer, yaw, pitch, zoom, animPaused }),
      restoreState(st) {
        if (!st) return;
        viewMode = PRESETS[st.viewMode] ? st.viewMode : viewMode;
        activeLayer = st.activeLayer || activeLayer;
        if (st.yaw != null) yaw = targetYaw = st.yaw;
        if (st.pitch != null) pitch = targetPitch = st.pitch;
        if (st.zoom != null) zoom = targetZoom = st.zoom;
        animPaused = Boolean(st.animPaused);
        draw();
      },
      update(next = {}) {
        if ('selected' in next) currentSelected = next.selected || '';
        if (next.hubs) syncHubs(next.hubs);
        draw();
      },
    };
  }

  function mountRoutes3D(canvas, targetCity = 'Casablanca') {
    if (!canvas) return;
    const geo = N.GEO || { morocco: [], neighbors: [] };
    const cities = {
      Tanger: { lat: 35.76, lon: -5.83, hub: 'WH-TNG' },
      Rabat: { lat: 34.02, lon: -6.84, hub: null },
      'Fès': { lat: 34.03, lon: -5.00, hub: null },
      Casablanca: { lat: 33.57, lon: -7.59, hub: 'WH-CAS' },
      Marrakech: { lat: 31.63, lon: -7.98, hub: 'WH-MRK' },
      Agadir: { lat: 30.42, lon: -9.60, hub: null },
    };
    const hubs = ['Casablanca', 'Tanger', 'Marrakech'];
    let stopped = false, frameId = 0, t = 0.45;

    const inTransit = (N.app?.state?.tables?.Fact_Livraisons || [])
      .filter((l) => l.Statut === 'En transit')
      .slice(0, 24);

    function draw() {
      const tc = N.themeColors?.() || { dark: false, bg: '#EBF0F3', s1: '#FBFCFD', ink: '#0A1B3D', ink2: '#44546F', line: '#D5DDE5', cobalt: '#0B5FD1', emerald: '#07785E', amber: '#AD6600', marine: '#0C2A5C', marineInk: '#EAF1FB' };
      const { ctx, w, h } = setupCanvas(canvas);
      ctx.clearRect(0, 0, w, h);

      const minLon = -17.8, maxLon = -0.5, minLat = 20.2, maxLat = 36.8;
      const cosMid = Math.cos((29 * Math.PI) / 180);
      const geoW = (maxLon - minLon) * cosMid, geoH = maxLat - minLat;
      const scale = Math.min((w - 28) / geoW, (h - 24) / geoH);
      const ox = (w - geoW * scale) * 0.5, oy = (h - geoH * scale) * 0.5;
      const proj = (lon, lat) => [ox + (lon - minLon) * cosMid * scale, oy + (maxLat - lat) * scale];

      ctx.fillStyle = tc.dark ? '#140e26' : '#e8e4f4';
      ctx.fillRect(0, 0, w, h);

      const drawFlatPoly = (flat, fill, stroke, lw = 1) => {
        if (!flat.length) return;
        ctx.beginPath();
        for (let i = 0; i < flat.length; i += 2) {
          const [px, py] = proj(flat[i], flat[i + 1]);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
      };

      for (const nb of geo.neighbors || []) {
        drawFlatPoly(nb, tc.dark ? '#241d38' : '#EBF0F3', tc.line, 0.8);
      }
      drawFlatPoly(geo.morocco || [], tc.dark ? '#37285c' : '#FFFFFF', tc.cobalt, 1.6);

      const dest = cities[targetCity] || cities.Casablanca;
      const [dx, dy] = proj(dest.lon, dest.lat);

      hubs.forEach((hubName, idx) => {
        const src = cities[hubName];
        const [sx, sy] = proj(src.lon, src.lat);
        const cpx = (sx + dx) * 0.5 - (idx - 1) * 14;
        const cpy = Math.min(sy, dy) - 22 - idx * 6;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 2);
        ctx.quadraticCurveTo(cpx, cpy + 12, dx, dy + 2);
        ctx.strokeStyle = tc.dark ? 'rgba(6, 4, 16, 0.42)' : 'rgba(20, 14, 48, 0.14)';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cpx, cpy, dx, dy);
        ctx.strokeStyle = idx === 0 ? tc.emerald : tc.cobalt;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // In-transit shipments (max 24 dots, static when reduced motion)
        const matching = inTransit.filter((_, mIdx) => mIdx % 3 === idx);
        const nowMs = N.stamp?.(N.app?.state?.horloge) || 0;
        matching.forEach((liv, lIdx) => {
          const expMs = N.stamp?.(liv.ExpedieLe) || nowMs;
          const promMs = N.stamp?.(liv.PromisLe) || (expMs + 86400000);
          const clockBase = Math.max(0.08, Math.min(0.92, (nowMs - expMs) / Math.max(1, promMs - expMs)));
          const prog = motionOn() ? (clockBase + t * 0.18 + lIdx * 0.11) % 1 : clockBase;
          const u = 1 - prog;
          const px = u * u * sx + 2 * u * prog * cpx + prog * prog * dx;
          const py = u * u * sy + 2 * u * prog * cpy + prog * prog * dy;
          ctx.fillStyle = idx === 0 ? tc.emerald : tc.cobalt;
          ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();
        });
      });

      for (const [name, info] of Object.entries(cities)) {
        const [px, py] = proj(info.lon, info.lat);
        const isDest = name === targetCity;
        const isHub = Boolean(info.hub);
        if (isDest && motionOn()) {
          const pulse = (t * 0.85) % 1;
          ctx.save();
          ctx.strokeStyle = tc.amber;
          ctx.globalAlpha = (1 - pulse) * 0.65;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, 6 + pulse * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = isDest ? tc.amber : isHub ? tc.emerald : tc.cobalt;
        ctx.beginPath(); ctx.arc(px, py, isDest ? 5 : isHub ? 4 : 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = tc.ink;
        ctx.font = `${isDest || isHub ? '700' : '500'} 12px "Public Sans", "Segoe UI", sans-serif`;
        const labelX = name === 'Casablanca' ? px - 74 : name === 'Rabat' ? px - 38 : name === 'Agadir' ? px - 44 : px + 8;
        const labelY = name === 'Rabat' ? py - 4 : py + 4;
        ctx.fillText(name, labelX, labelY);
      }
    }

    function startLoop() {
      if (stopped || frameId || !motionOn() || !visibility.visible()) return;
      frameId = raf(tick);
    }

    function stopLoop() {
      if (frameId) { caf(frameId); frameId = 0; }
    }

    const visibility = N.motion.observeScene(canvas, (isVis) => {
      if (isVis && motionOn()) startLoop();
      else stopLoop();
    });

    function tick() {
      frameId = 0;
      if (stopped || !visibility.visible() || !motionOn()) return;
      t += 0.016;
      draw();
      startLoop();
    }

    draw();
    startLoop();
    const resize = new ResizeObserver(() => draw());
    resize.observe(canvas);
    const themeObs = new MutationObserver(() => draw());
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    bindStop(canvas, () => { stopped = true; stopLoop(); visibility.stop(); resize.disconnect(); themeObs.disconnect(); });
  }

  N.VIP = { clear3D, mountGlobe, mountRoutes3D, bindStop };
})(globalThis.Nexa ||= {});
