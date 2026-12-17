(function (N) {
  'use strict';
  const paths = {
    home:'<path d="M3 10l9-7 9 7v10H3zM9 20v-7h6v7"/>', dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>', cart:'<path d="M3 3h2l2 12h12l2-8H6M8 20h.01M18 20h.01"/>', box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zm0 0 9 4 9-4m-9 4v10m-4-16 8 4"/>', truck:'<path d="M2 6h12v11H2zm12 4h4l4 4v3h-8M6 19h.01M18 19h.01"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>', return:'<path d="M9 10l-5-5 5-5" transform="translate(0 6)"/><path d="M4 11h11a5 5 0 0 1 0 10h-3"/>', spark:'<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5zM5 3v4m-2-2h4"/>', database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>', kanban:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8v7m4-7v9m4-9v4"/>', list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', code:'<path d="m8 6-5 6 5 6m8-12 5 6-5 6m-2-14-4 16"/>', network:'<path d="M12 7v5M5 17v-5h14v5"/><rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/>', play:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>', chart:'<path d="M3 3v18h18M7 16v-5m5 5V7m5 9v-7"/>', clipboard:'<path d="M8 5H5v16h14V5h-3M9 12h6m-6 4h6"/><rect x="8" y="3" width="8" height="4" rx="1"/>', search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>', panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>', moon:'<path d="M20 15A8 8 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z"/>', bell:'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 6-3 8h18c0-2-3-1-3-8m-8 11a2 2 0 0 0 4 0"/>', plus:'<path d="M12 5v14m-7-7h14"/>', arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>', chevron:'<path d="m9 6 6 6-6 6"/>', left:'<path d="m15 6-6 6 6 6"/>', calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>', clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', alert:'<path d="m12 3 10 17H2zm0 5v5m0 3h.01"/>', check:'<path d="m4 13 5 5L20 7"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>', pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>', download:'<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>', scan:'<path d="M3 7V3h4m10 0h4v4M3 17v4h4m14-4v4h-4M6 12h12"/>', money:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>', layers:'<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/>', upload:'<path d="M12 17V4m-5 5 5-5 5 5M4 17v4h16v-4"/>', edit:'<path d="m14 6 4 4M5 15 17 3l4 4L9 19l-5 1z"/>', sort:'<path d="m8 9 4-4 4 4m-8 6 4 4 4-4"/>', filter:'<path d="M4 7h16m-13 5h10m-7 5h4"/>',
  };
  const icon = (name, size = '') => `<svg class="icon ${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.box}</svg>`;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const nf = new Intl.NumberFormat('fr-FR',{ maximumFractionDigits:1 });
  const f2 = new Intl.NumberFormat('fr-FR',{ maximumFractionDigits:2 });
  const num = (v) => v == null ? '—' : nf.format(v);
  const dec = (v) => v == null ? '—' : f2.format(v);
  const pct = (v) => v == null ? '—' : `${num(v*100)} %`;
  const amount = (v) => v == null ? '—' : `${dec(v)} MAD`;
  const humanDate = (v, time = false) => v ? new Intl.DateTimeFormat('fr-FR',{ day:'2-digit',month:'short',year:'numeric', timeZone:'UTC', ...(time ? {hour:'2-digit',minute:'2-digit'} : {}) }).format(new Date(v)) : '—';
  const fromKey = (v) => { const k = String(v); return `${k.slice(0,4)}-${k.slice(4,6)}-${k.slice(6,8)}`; };
  const monthLabel = (v) => new Intl.DateTimeFormat('fr-FR',{ month:'short',year:'2-digit',timeZone:'UTC' }).format(new Date(`${v}-01`));
  const button = (text, id, type = '', symbol = '') => `<button type="button" id="${id}" class="btn ${type}">${symbol ? icon(symbol,'sm') : ''}${esc(text)}</button>`;
  const link = (text, href, type = '', symbol = '') => `<a class="btn ${type}" href="${esc(href)}">${symbol ? icon(symbol,'sm') : ''}${esc(text)}</a>`;
  const pill = (text, type = '') => `<span class="pill ${type}">${esc(text)}</span>`;
  function badge(status) {
    const valid = ['Livrée','Réintégré','Confirmée','Terminé','Validée','Admissible','Stable'];
    const warn = ['En préparation','À contrôler','En transit','En cours','Sous seuil','Surstock','À vérifier'];
    const bad = ['Annulée','Rupture','Non revendable','Critique','En retard'];
    return pill(status,valid.includes(status)?'green':warn.includes(status)?'amber':bad.includes(status)?'red':status==='Expédiée'?'blue':'');
  }
  const option = (value, label, selected = false) => `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
  const field = (label, input) => `<label class="field">${esc(label)}${input}</label>`;
  const input = (name, type, value = '', attrs = '') => `<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}>`;
  const select = (name, options, attrs = '') => `<select name="${name}" ${attrs}>${options}</select>`;
  const cardHead = (title, desc = '', extra = '') => `<div class="panel-head"><div><h2>${esc(title)}</h2>${desc ? `<p>${esc(desc)}</p>` : ''}</div>${extra}</div>`;
  const heading = (title, desc = '', extra = '', area = '') => `<div class="heading"><div>${area ? `<p class="eyebrow">${esc(area)}</p>` : ''}<h1>${esc(title)}</h1>${desc ? `<p class="sub">${esc(desc)}</p>` : ''}</div>${extra ? `<div class="actions">${extra}</div>` : ''}</div>`;
  const chartPanel = (id, title, subtitle, extra = '', type = '') => `<section class="panel">${cardHead(title,subtitle,extra)}<div class="chart ${type}"><canvas id="${id}" aria-label="${esc(title)}" role="img"></canvas></div></section>`;
  const kpiCard = (title, value, context, symbol, theme = '', badgeHtml = '', tooltip = '') => `<article class="panel kpi"${tooltip ? ` title="${esc(tooltip)}"` : ''}><div class="kpi-label"><span class="kpi-icon ${theme}">${icon(symbol,'sm')}</span>${esc(title)}</div><div class="kpi-value">${esc(value)}</div><div class="kpi-foot">${badgeHtml}${esc(context)}</div></article>`;
  const cellTable = (headers, rows) => `<div class="tablewrap"><table class="data-table"><thead><tr>${headers.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td${c?.wrap ? ' class="wrap"' : ''}>${c && typeof c==='object' ? c.html || '—' : esc(c ?? '—')}</td>`).join('')}</tr>`).join('') : `<tr><td class="empty" colspan="${headers.length}">Aucune donnée dans ce périmètre.</td></tr>`}</tbody></table></div>`;
  const html = (value, wrap = false) => ({ html:value, wrap });
  function interactiveTable(host, { rows, cols, filters = [], action, limit = 12, search = true }) {
    if (!host) return;
    let page = 0, sorted = { key:'', order:1 };
    host.innerHTML = `<div class="tabletools">${search ? '<input type="search" aria-label="Rechercher dans le tableau" placeholder="Rechercher dans le tableau…">' : ''}${filters.map((f) => select(f.key,option('',f.label)+f.values.map((v) => option(v,v)).join(''),`aria-label="${esc(f.label)}"`)).join('')}</div><div class="tablewrap"><table class="data-table"><thead><tr>${cols.map((c) => `<th scope="col"><button type="button" data-sort="${esc(c.key)}">${esc(c.title)} ${icon('sort','sm')}</button></th>`).join('')}</tr></thead><tbody></tbody></table></div><div class="pager"><span data-summary></span><div><button type="button" class="icon-btn" data-page="-1" aria-label="Page précédente">${icon('left','sm')}</button><span data-count></span><button type="button" class="icon-btn" data-page="1" aria-label="Page suivante">${icon('chevron','sm')}</button></div></div>`;
    const inputEl = host.querySelector('input');
    const filterEls = [...host.querySelectorAll('select')];
    const normalize = (x) => String(x ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
    const searchable = rows.map((r) => [r,normalize(cols.map((c) => r[c.key]).join(' '))]);
    function update() {
      const needle = normalize(inputEl?.value.trim() || '');
      const selected = searchable.filter(([r,s]) => (!needle || s.includes(needle)) && filterEls.every((sel) => !sel.value || String(r[sel.name]) === sel.value)).map(([r]) => r);
      if (sorted.key) selected.sort((a,b) => sorted.order * (typeof a[sorted.key] === 'number' && typeof b[sorted.key] === 'number' ? a[sorted.key]-b[sorted.key] : String(a[sorted.key] ?? '').localeCompare(String(b[sorted.key] ?? ''),'fr',{numeric:true})));
      const pages = Math.max(1,Math.ceil(selected.length/limit));
      page = Math.min(page,pages-1);
      const items = selected.slice(page*limit,(page+1)*limit);
      host.querySelector('tbody').innerHTML = items.length ? items.map((r) => `<tr>${cols.map((c) => `<td${c.wrap ? ' class="wrap"' : ''}>${c.format ? c.format(r) : esc(r[c.key] ?? '—')}</td>`).join('')}</tr>`).join('') : `<tr><td class="empty" colspan="${cols.length}">Aucun résultat.</td></tr>`;
      host.querySelector('[data-summary]').textContent = `${num(selected.length)} résultat${selected.length === 1 ? '' : 's'}`;
      host.querySelector('[data-count]').textContent = `${page+1} / ${pages}`;
      host.querySelector('[data-page="-1"]').disabled = page === 0;
      host.querySelector('[data-page="1"]').disabled = page >= pages-1;
      for (const b of host.querySelectorAll('[data-sort]')) b.closest('th').setAttribute('aria-sort', b.dataset.sort === sorted.key ? sorted.order === 1 ? 'ascending' : 'descending' : 'none');
    }
    host.addEventListener('input',(e) => { if (e.target===inputEl || filterEls.includes(e.target)) { page=0; update(); } });
    host.addEventListener('click',(e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.sort) { const key=b.dataset.sort; sorted={key,order:sorted.key===key?-sorted.order:1}; page=0;update(); }
      if (b.dataset.page) { page+=Number(b.dataset.page);update(); }
      if (b.dataset.row && action) action(b.dataset.row);
    });
    update();
  }
  const rowButton = (value,label=value) => `<button type="button" class="link-button" data-row="${esc(value)}">${esc(label)}</button>`;
  let charts = [];
  function clearCharts() { for (const chart of charts) chart.destroy(); charts = []; }
  function plot(id, labels, datasets, settings = {}) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    if (!globalThis.Chart) { canvas.replaceWith(document.createTextNode('Bibliothèque graphique indisponible.')); return; }
    const style = getComputedStyle(document.documentElement);
    const muted = style.getPropertyValue('--muted').trim(), grid = style.getPropertyValue('--line').trim();
    const chart = new Chart(canvas, {
      type:settings.type || 'line', data:{ labels, datasets },
      options:{ responsive:true, maintainAspectRatio:false, animation:false, interaction:{mode:'index',intersect:false},
        plugins:{ legend:{display:datasets.length>1, position:'top',align:'end',labels:{color:muted,boxWidth:8,boxHeight:8,usePointStyle:true,font:{size:10}}}, tooltip:{padding:10,callbacks:settings.format ? {label:(ctx) => `${ctx.dataset.label} · ${settings.format(ctx.parsed.y)}`} : {}} },
        scales:{x:{grid:{display:false},ticks:{color:muted,maxTicksLimit:settings.ticks||9,font:{size:10},maxRotation:0}},y:{min:settings.min, max:settings.max, beginAtZero:settings.zero, ticks:{color:muted,maxTicksLimit:5,callback:settings.format || ((v) => num(v)),font:{size:10}},grid:{color:grid}}},
      },
    });
    charts.push(chart);
    return chart;
  }
  const line = (label, data, color = '#377cf2', extra = {}) => ({label,data,borderColor:color,backgroundColor:`${color}28`,tension:.34,borderWidth:2,pointRadius:2,pointHoverRadius:5,spanGaps:false,...extra});
  const warehouseOptions = (s, selected, all = '') => (all ? option('',all,!selected) : '') + s.tables.Dim_Entrepot.map((w) => option(w.EntrepotID,w.Entrepot,selected===w.EntrepotID)).join('');
  const productOptions = (s, selected, all = '') => (all ? option('',all,!selected) : '') + s.tables.Dim_Produit.map((p) => option(p.ProduitID,`${p.ProduitID} · ${p.Produit}`,selected===p.ProduitID)).join('');
  const citiesOptions = () => N.cityOrder.map((c) => option(c,c)).join('');
  function network() {
    return `<svg class="hero-network" viewBox="0 0 425 182" role="img" aria-label="Réseau schématique NexaShop reliant Casablanca, Tanger et Marrakech">
      <defs><pattern id="dots-network" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#7694b8" opacity=".36"/></pattern></defs>
      <path class="world" d="M142 136l31-33 21-13 12-22 33-21 5-22 13 1 8 13 21 5 10 17-11 13-1 16-19 11-16 25-20 0-7 15-32 8-20 22-39-1z"/>
      <path fill="url(#dots-network)" d="M82 21h307v143H82z"/>
      <path class="wire" fill="none" d="M101 153Q165 106 222 87T300 32M222 87Q281 95 365 124M222 87Q145 83 82 61"/>
      <circle class="halo" cx="222" cy="87" r="30"/><circle class="main-site" cx="222" cy="87" r="19"/><path d="m214 85 8-5 8 5v9h-16zm4 9v-5h8v5" stroke="#e6fffa" fill="none" stroke-linejoin="round" stroke-width="1.4"/>
      <circle class="halo" cx="300" cy="32" r="19"/><circle class="site" cx="300" cy="32" r="9"/><circle cx="300" cy="32" r="2.5" fill="#d5eaff"/>
      <circle class="halo" cx="101" cy="153" r="18"/><circle class="site" cx="101" cy="153" r="8"/><circle cx="101" cy="153" r="2.5" fill="#d5eaff"/>
      <circle cx="365" cy="124" r="4" fill="#6993c6"/><circle cx="82" cy="61" r="4" fill="#6993c6"/>
      <text x="247" y="92">Casablanca</text><text x="325" y="36">Tanger</text><text x="125" y="158">Marrakech</text>
    </svg>`;
  }
  Object.assign(N,{ icon,esc,num,dec,pct,amount,humanDate,fromKey,monthLabel,button,link,pill,badge,option,field,input,select,cardHead,heading,chartPanel,kpiCard,cellTable,html,interactiveTable,rowButton,clearCharts,plot,line,warehouseOptions,productOptions,citiesOptions,network });
})(globalThis.Nexa ||= {});
