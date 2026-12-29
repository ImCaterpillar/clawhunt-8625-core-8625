let listings = [];
let market = null;
const state = {
  search: '', budget: 'all', districts: new Set(), rooms: 'all', tags: new Set(),
  sort: 'default', onlyHot: false, favOnly: false,
  view: 'split', metric: 'avg_unit_price_wan',
  favs: new Set(JSON.parse(localStorage.getItem('rh_favs') || '[]')),
  compare: new Set()
};
let toastTimer;

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function saveFavs() { localStorage.setItem('rh_favs', JSON.stringify([...state.favs])); }

async function loadData() {
  try {
    const [l, m] = await Promise.all([
      fetch('./listings.json').then(r => r.json()),
      fetch('./market_stats.json').then(r => r.json())
    ]);
    listings = l; market = m;
  } catch (e) {
    console.error('数据加载失败', e);
  }
}

function filteredListings() {
  let list = listings.filter(h => {
    const q = state.search.trim().toLowerCase();
    if (q && !(h.title.toLowerCase().includes(q) || h.district.toLowerCase().includes(q) || h.compound.toLowerCase().includes(q) || h.id.toLowerCase().includes(q) || h.tags.some(t => t.toLowerCase().includes(q)))) return false;
    if (state.budget !== 'all') {
      const [lo, hi] = state.budget.split('-');
      const min = Number(lo), max = hi ? Number(hi) : Infinity;
      if (h.price_wan < min || h.price_wan >= max) return false;
    }
    if (state.districts.size && !state.districts.has(h.district)) return false;
    if (state.rooms !== 'all' && h.rooms !== Number(state.rooms)) return false;
    if ([...state.tags].some(t => !h.tags.includes(t))) return false;
    if (state.onlyHot && !h.hot) return false;
    if (state.favOnly && !state.favs.has(h.id)) return false;
    return true;
  });
  const sorters = {
    price_asc: (a, b) => a.price_wan - b.price_wan,
    price_desc: (a, b) => b.price_wan - a.price_wan,
    unit_asc: (a, b) => a.unit_price_wan - b.unit_price_wan,
    area_desc: (a, b) => b.area - a.area,
    commute_asc: (a, b) => a.commute_min - b.commute_min,
    default: (a, b) => (b.hot - a.hot) || (b.views - a.views)
  };
  return list.sort(sorters[state.sort] || sorters.default);
}

function initFilterControls() {
  const districts = [...new Set(listings.map(h => h.district))];
  document.getElementById('districtPills').innerHTML = districts.map(d => `<button class="chip" data-district="${d}" type="button">${d}</button>`).join('');
  const tags = [...new Set(listings.flatMap(h => h.tags))];
  document.getElementById('tagPills').innerHTML = tags.map(t => `<button class="chip" data-tag="${t}" type="button">${t}</button>`).join('');

  document.getElementById('searchInput').addEventListener('input', e => { state.search = e.target.value; renderAll(); });
  document.getElementById('sortSelect').addEventListener('change', e => { state.sort = e.target.value; renderAll(); });
  document.getElementById('onlyHot').addEventListener('change', e => { state.onlyHot = e.target.checked; renderAll(); });

  document.getElementById('budgetPills').addEventListener('click', e => {
    const b = e.target.closest('[data-budget]'); if (!b) return;
    state.budget = b.dataset.budget;
    document.querySelectorAll('#budgetPills .chip').forEach(c => c.classList.toggle('active', c === b));
    renderAll();
  });
  document.getElementById('districtPills').addEventListener('click', e => {
    const b = e.target.closest('[data-district]'); if (!b) return;
    const d = b.dataset.district;
    state.districts.has(d) ? state.districts.delete(d) : state.districts.add(d);
    b.classList.toggle('active'); renderAll();
  });
  document.getElementById('roomPills').addEventListener('click', e => {
    const b = e.target.closest('[data-rooms]'); if (!b) return;
    state.rooms = b.dataset.rooms;
    document.querySelectorAll('#roomPills .chip').forEach(c => c.classList.toggle('active', c === b));
    renderAll();
  });
  document.getElementById('tagPills').addEventListener('click', e => {
    const b = e.target.closest('[data-tag]'); if (!b) return;
    const t = b.dataset.tag;
    state.tags.has(t) ? state.tags.delete(t) : state.tags.add(t);
    b.classList.toggle('active'); renderAll();
  });

  const reset = () => {
    state.search = ''; state.budget = 'all'; state.districts.clear(); state.rooms = 'all'; state.tags.clear();
    state.sort = 'default'; state.onlyHot = false; state.favOnly = false;
    document.getElementById('searchInput').value = '';
    document.getElementById('sortSelect').value = 'default';
    document.getElementById('onlyHot').checked = false;
    document.querySelectorAll('#budgetPills .chip').forEach(c => c.classList.toggle('active', c.dataset.budget === 'all'));
    document.querySelectorAll('#roomPills .chip').forEach(c => c.classList.toggle('active', c.dataset.rooms === 'all'));
    document.querySelectorAll('#districtPills .chip, #tagPills .chip').forEach(c => c.classList.remove('active'));
    renderAll();
    toast('已重置全部筛选条件');
  };
  document.getElementById('resetAllBtn').addEventListener('click', reset);
  document.getElementById('emptyResetBtn').addEventListener('click', reset);

  document.getElementById('favViewBtn').addEventListener('click', () => {
    state.favOnly = !state.favOnly;
    document.getElementById('favViewBtn').classList.toggle('accent', state.favOnly);
    renderAll();
    toast(state.favOnly ? '仅展示已收藏房源' : '已恢复全部房源视图');
  });
  document.getElementById('openCompareBtn').addEventListener('click', openCompare);

  document.querySelectorAll('.seg-tab').forEach(btn => btn.addEventListener('click', () => {
    state.view = btn.id === 'listViewBtn' ? 'list' : btn.id === 'mapViewBtn' ? 'map' : 'split';
    document.querySelectorAll('.seg-tab').forEach(b => b.classList.toggle('active', b === btn));
    renderAll();
  }));

  document.querySelectorAll('.seg-mini button').forEach(btn => btn.addEventListener('click', () => {
    state.metric = btn.dataset.metric;
    document.querySelectorAll('.seg-mini button').forEach(b => b.classList.toggle('active', b === btn));
    renderMarket();
  }));

  document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).hidden = true;
  }));
  document.querySelectorAll('.modal-backdrop').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.hidden = true; }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.modal-backdrop').forEach(m => m.hidden = true); });
}

function renderMarket() {
  if (!market) return;
  const vals = market.district_stats.map(d => d[state.metric]);
  const max = Math.max(...vals);
  const short = { avg_unit_price_wan: '', monthly_deals: '', inventory: '' }[state.metric];
  document.getElementById('marketBars').innerHTML = market.district_stats.map(d => {
    const h = Math.max(12, Math.round(d[state.metric] / max * 34));
    const label = state.metric === 'avg_unit_price_wan' ? d[state.metric].toFixed(1) : d[state.metric];
    return `<div class="mbar-wrap" title="${d.name}：${label}"><div class="mbar" style="height:${h}px"></div><span>${d.name.slice(0, 2)}</span></div>`;
  }).join('');
}

function sparklineSVG(trend) {
  const min = Math.min(...trend), max = Math.max(...trend), span = (max - min) || 1;
  const pts = trend.map((v, i) => `${20 + i * 66},${110 - (v - min) / span * 80}`).join(' ');
  return `<svg width="100%" height="130" viewBox="0 0 370 130" aria-label="半年单价走势">
    <line x1="20" y1="110" x2="350" y2="110" stroke="#ddd4c2" stroke-width="1"/>
    <polyline points="${pts}" fill="none" stroke="#c9a15b" stroke-width="3" stroke-linecap="round"/>
    ${trend.map((v, i) => `<circle cx="${20 + i * 66}" cy="${110 - (v - min) / span * 80}" r="4" fill="#173e35"/>`).join('')}
    <text x="20" y="127" font-size="11" fill="#6c7c76">7月</text><text x="332" y="127" font-size="11" fill="#6c7c76">12月</text>
  </svg>`;
}

function monthlyPayment(principalWan, annualRate, years) {
  const p = principalWan * 10000, r = annualRate / 100 / 12, n = years * 12;
  return p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
}

function openDetail(id) {
  const h = listings.find(x => x.id === id); if (!h) return;
  const calc = (ratio, years, rate) => {
    const loan = h.price_wan * ratio / 100;
    const m = monthlyPayment(loan, rate, years);
    return { loan: loan.toFixed(1), m: (m / 10000).toFixed(3), interest: (m * years * 12 / 10000 - loan).toFixed(1) };
  };
  let ratio = 70, years = 30, rate = 3.3;
  document.getElementById('detailBody').innerHTML = `
    <div class="detail-hero">
      <h2 id="detailTitle">${h.title}</h2>
      <p>${h.desc}</p>
    </div>
    <div class="detail-grid">
      <div class="box">
        <h3>房源档案 · ${h.id}</h3>
        <table class="spec-table">
          <tr><td>挂牌总价 / 单价</td><td><strong>${h.price_wan} 万</strong> · ${h.unit_price_wan} 万/㎡</td></tr>
          <tr><td>户型 / 面积 / 朝向</td><td>${h.layout} · ${h.area}㎡ · ${h.orientation}</td></tr>
          <tr><td>楼层 / 电梯 / 年代</td><td>${h.floor}/${h.total_floors}层 · ${h.elevator ? '有电梯' : '无电梯'} · ${h.year}年</td></tr>
          <tr><td>交通 / 教育</td><td>${h.metro}<br/>${h.school}</td></tr>
          <tr><td>专属经纪人</td><td>${h.agent}（评分 ${h.agent_rating}）</td></tr>
        </table>
        <div style="margin-top:12px"><strong style="font-size:13px">近6月单价走势（万元/㎡）</strong>${sparklineSVG(h.trend)}</div>
      </div>
      <div class="box">
        <h3>购房按揭精算器</h3>
        <div class="calc-row"><span>贷款成数 <b id="ratioVal">70</b>%</span><input id="calcRatio" type="range" min="30" max="85" step="5" value="70" /></div>
        <div class="calc-row"><span>贷款年限 <b id="yearsVal">30</b>年</span><input id="calcYears" type="range" min="5" max="30" step="5" value="30" /></div>
        <div class="calc-row"><span>年利率 <b id="rateVal">3.3</b>%</span><input id="calcRate" type="range" min="2.5" max="5" step="0.05" value="3.3" /></div>
        <div id="calcOut" class="calc-out"></div>
        <h3 style="margin-top:16px">预约实地看房</h3>
        <form id="bookForm" class="book-form">
          <input id="bookName" required placeholder="您的称呼（如：陈先生）" />
          <input id="bookPhone" required pattern="1[0-9]{10}" placeholder="11位手机号" />
          <input id="bookDate" type="date" required />
          <button class="primary-btn" type="submit">提交预约 · 经纪人 30 分钟内响应</button>
          <div id="bookMsg"></div>
        </form>
      </div>
    </div>`;
  const updateCalc = () => {
    ratio = Number(document.getElementById('calcRatio').value);
    years = Number(document.getElementById('calcYears').value);
    rate = Number(document.getElementById('calcRate').value);
    document.getElementById('ratioVal').textContent = ratio;
    document.getElementById('yearsVal').textContent = years;
    document.getElementById('rateVal').textContent = rate.toFixed(2);
    const r = calc(ratio, years, rate);
    document.getElementById('calcOut').innerHTML = `贷款总额：<b>${r.loan} 万元</b><br/>等额本息月供：<b>${r.m} 万元/月</b><br/>预计总利息：${r.interest} 万元`;
  };
  ['calcRatio', 'calcYears', 'calcRate'].forEach(cid => document.getElementById(cid).addEventListener('input', updateCalc));
  updateCalc();
  document.getElementById('bookForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('bookName').value.trim();
    const date = document.getElementById('bookDate').value;
    document.getElementById('bookMsg').innerHTML = `<span class="book-ok">✓ 预约成功！${name}，经纪人 ${h.agent} 将于 ${date} 陪同实地带看 ${h.compound}。</span>`;
    toast('看房预约已提交');
  });
  document.getElementById('detailModal').hidden = false;
}

function toggleFav(id) {
  if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
  saveFavs(); renderAll();
  toast(state.favs.has(id) ? '已加入收藏' : '已取消收藏');
}

function toggleCompare(id, checked) {
  if (checked && state.compare.size >= 3) { toast('最多同时对比 3 套房源'); renderAll(); return; }
  checked ? state.compare.add(id) : state.compare.delete(id);
  renderAll();
}

function openCompare() {
  const items = listings.filter(h => state.compare.has(h.id));
  if (!items.length) { toast('请先勾选房源卡片下方的「加入对比」'); return; }
  const rows = [
    ['总价（万元）', ...items.map(h => `<b>${h.price_wan}</b>`)],
    ['单价（万元/㎡）', ...items.map(h => h.unit_price_wan)],
    ['户型 / 面积', ...items.map(h => `${h.layout} / ${h.area}㎡`)],
    ['板块 / 小区', ...items.map(h => `${h.district} · ${h.compound}`)],
    ['楼层 / 朝向', ...items.map(h => `${h.floor}层 · ${h.orientation}`)],
    ['通勤 / 地铁', ...items.map(h => `${h.commute_min}分钟 · ${h.metro}`)],
    ['操作', ...items.map(h => `<button class="link-btn" data-open-detail="${h.id}" type="button">查看详情</button>`)]
  ];
  document.getElementById('compareBody').innerHTML = `<table class="compare-table">
    <thead><tr><th>对比维度</th>${items.map(h => `<th>${h.title}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr><th>${r[0]}</th>${r.slice(1).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  document.getElementById('compareBody').querySelectorAll('[data-open-detail]').forEach(b => b.addEventListener('click', () => {
    document.getElementById('compareModal').hidden = true; openDetail(b.dataset.openDetail);
  }));
  document.getElementById('compareModal').hidden = false;
}

function renderMap(hits) {
  const hitIds = new Set(hits.map(h => h.id));
  const centers = [
    ['陆家嘴', 220, 170], ['前滩', 470, 360], ['徐汇滨江', 150, 480],
    ['联洋', 660, 210], ['古北', 790, 480], ['碧云', 530, 620]
  ];
  const pins = listings.map(h => {
    const on = hitIds.has(h.id), faved = state.favs.has(h.id);
    return `<g class="map-pin" data-pin-id="${h.id}" style="cursor:pointer">
      ${faved ? `<circle cx="${h.x}" cy="${h.y}" r="15" fill="none" stroke="#d96c4f" stroke-width="2.5"/>` : ''}
      <circle cx="${h.x}" cy="${h.y}" r="${on ? 9 : 6}" fill="${on ? '#c9a15b' : '#cbd2cf'}" stroke="#173e35" stroke-width="2"/>
      <text x="${h.x + 12}" y="${h.y - 10}" font-size="10" fill="${on ? '#172b26' : '#8b968f'}">${h.price_wan}万</text>
      <title>${h.title} · ${h.price_wan}万</title>
    </g>`;
  }).join('');
  document.getElementById('cityMap').innerHTML = `
    <defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e7e0d2" stroke-width="1"/></pattern></defs>
    <rect width="920" height="760" fill="url(#grid)"/>
    <path d="M -20 300 C 200 250, 320 420, 540 300 S 820 260, 950 340" fill="none" stroke="#bcd6d2" stroke-width="58" opacity="0.8"/>
    <path d="M -20 300 C 200 250, 320 420, 540 300 S 820 260, 950 340" fill="none" stroke="#e8f2f0" stroke-width="3" stroke-dasharray="10 10"/>
    ${centers.map(([name, x, y]) => `<g><circle cx="${x}" cy="${y}" r="68" fill="rgba(201,161,91,0.08)" stroke="rgba(201,161,91,0.3)" stroke-dasharray="4 4"/><text x="${x}" y="${y - 78}" text-anchor="middle" font-size="15" font-weight="700" fill="#173e35">${name}</text></g>`).join('')}
    ${pins}`;
  document.querySelectorAll('.map-pin').forEach(p => p.addEventListener('click', () => openDetail(p.dataset.pinId)));
}

function renderAll() {
  const hits = filteredListings();
  const avgP = hits.length ? (hits.reduce((s, h) => s + h.price_wan, 0) / hits.length).toFixed(0) : 0;
  const avgU = hits.length ? (hits.reduce((s, h) => s + h.unit_price_wan, 0) / hits.length).toFixed(2) : 0;
  document.getElementById('kpiCount').textContent = hits.length;
  document.getElementById('kpiAvgPrice').textContent = `${avgP} 万`;
  document.getElementById('kpiAvgUnit').textContent = `${avgU}`;
  document.getElementById('favCount').textContent = state.favs.size;
  document.getElementById('compareCount').textContent = `${state.compare.size}/3`;
  const condCount = (state.search ? 1 : 0) + (state.budget !== 'all' ? 1 : 0) + state.districts.size + (state.rooms !== 'all' ? 1 : 0) + state.tags.size + (state.onlyHot ? 1 : 0) + (state.favOnly ? 1 : 0);
  document.getElementById('activeFilterCount').textContent = `${condCount} 项条件`;
  document.getElementById('resultMeta').textContent = `共 ${hits.length} 套符合条件 · 点击地图坐标点或卡片查看精算详情`;

  document.getElementById('mapPane').hidden = state.view === 'list';
  document.getElementById('listPane').hidden = state.view === 'map';
  document.getElementById('emptyState').hidden = hits.length > 0;

  renderMap(hits);
  document.getElementById('listPane').innerHTML = hits.map(h => `
    <article class="house-card" data-card-id="${h.id}">
      <div class="card-visual">
        <span class="visual-code">${h.id} · ${h.district}</span>
        <button class="fav-btn ${state.favs.has(h.id) ? 'faved' : ''}" data-fav="${h.id}" type="button" aria-label="收藏">${state.favs.has(h.id) ? '♥' : '♡'}</button>
        <div class="visual-price">${h.price_wan}<small>万元 · ${h.unit_price_wan}万/㎡</small></div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${h.title}</h3>
        <div class="card-specs">${h.layout} ｜ ${h.area}㎡ ｜ ${h.orientation} ｜ ${h.floor}层</div>
        <div class="tag-row">${h.tags.map(t => `<span class="mini-tag">${t}</span>`).join('')}</div>
        <div class="card-foot">
          <button class="link-btn" data-open="${h.id}" type="button">精算详情 →</button>
          <label class="compare-check"><input type="checkbox" data-cmp="${h.id}" ${state.compare.has(h.id) ? 'checked' : ''}/>加入对比</label>
        </div>
      </div>
    </article>`).join('');

  document.querySelectorAll('[data-fav]').forEach(b => b.addEventListener('click', () => toggleFav(b.dataset.fav)));
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.open)));
  document.querySelectorAll('[data-cmp]').forEach(c => c.addEventListener('change', () => toggleCompare(c.dataset.cmp, c.checked)));
}

async function boot() {
  await loadData();
  initFilterControls();
  renderMarket();
  renderAll();
}
boot();
