// ============================================================
//  房价页「各区房价走势」（买房页，在主图下面，#subCard）
//  放置位置：仓库里的 assets/pages/houseprices_suburbs.js（在 houseprices.js 后面加载，用它的 money、pct、lineChart 等）
//
//  · 上面主图选了哪个首府（#monthlyCity），这里就列出那个城市每个统计区（SA2，一个区或几个相邻的区）的
//    成交中位价走势；也可以在卡片自己的「地区」下拉框里选，包括各州首府以外的地区；各城市表格里点城市名也会跳到这里。
//  · 搜索框：全澳的区名、邮编、统计区名（北领地和首都领地没有区名单，只能按统计区名字搜）。选中以后在上面打开详细框：
//    两种房子的中位价、成交宗数、1 / 5 / 10 年涨跌、在本地区排第几、和地区整体比、估计现在的价格、走势图（虚线是地区整体）。
//  · 网址后面的 #area=SA2 代码 可以直接打开某个区（只在浏览器里，不会发给服务器）。
//  数据：data/suburbs/<GCCSA>.json 和 index.json（scripts/update_suburb_prices.rb 每天写，格式见那个脚本的开头）；
//  「估计现在」用 data/prices.csv（ABS 首府季度成交中位价）：最近两个季度的平均 ÷ 最新财年四个季度的平均，
//  和找房页「按预算找区」的算法一样。
// ============================================================
(function () {
  const CITY_GCCSA = { Perth: "5GPER", Sydney: "1GSYD", Melbourne: "2GMEL", Brisbane: "3GBRI",
                       Adelaide: "4GADE", Hobart: "6GHOB", Darwin: "7GDAR", Canberra: "8ACTE" };
  // 下拉框的顺序和名字（数据文件里也有名字；这里先写好，不用等文件下载）
  const REGIONS = [
    ["5GPER", "大珀斯", "Greater Perth"], ["1GSYD", "大悉尼", "Greater Sydney"], ["2GMEL", "大墨尔本", "Greater Melbourne"],
    ["3GBRI", "大布里斯班", "Greater Brisbane"], ["4GADE", "大阿德莱德", "Greater Adelaide"], ["6GHOB", "大霍巴特", "Greater Hobart"],
    ["7GDAR", "大达尔文", "Greater Darwin"], ["8ACTE", "堪培拉（首都领地）", "Canberra (ACT)"],
    ["5RWAU", "西澳其他地区", "Rest of WA"], ["1RNSW", "新州其他地区", "Rest of NSW"], ["2RVIC", "维州其他地区", "Rest of Vic."],
    ["3RQLD", "昆州其他地区", "Rest of Qld"], ["4RSAU", "南澳其他地区", "Rest of SA"], ["6RTAS", "塔州其他地区", "Rest of Tas."],
    ["7RNTE", "北领地其他地区", "Rest of NT"]
  ];
  const REGION_NAME = Object.fromEntries(REGIONS.map(([c, zh, en]) => [c, T(zh, en)]));
  const CAPITAL = { 1: "1GSYD", 2: "2GMEL", 3: "3GBRI", 4: "4GADE", 5: "5GPER", 6: "6GHOB", 7: "7GDAR", 8: "8ACTE" };
  const STATE = { 1: "NSW", 2: "VIC", 3: "QLD", 4: "SA", 5: "WA", 6: "TAS", 7: "NT", 8: "ACT" };
  const KIND = { h: T("独立屋", "Houses"), u: T("联排 / 单元房", "Townhouses / units") };
  const KIND_SHORT = { h: T("独立屋", "house"), u: T("单元", "unit") };
  const KIND_ONE = { h: T("独立屋", "house"), u: T("联排 / 单元房", "townhouse / unit") };   // 英文句子中间用
  const FEW = 20;      // 成交少于这么多宗，数字波动大（列表里打 *）
  const PAGE = 20;     // 列表一次显示几个

  const st = { region: "5GPER", kind: "h", sort: "price", now: false, min: false, shown: PAGE, open: null };
  const files = {};    // 地区代码 → 下载中的 Promise
  const loaded = {};   // 地区代码 → 已经下载好的数据
  let index = null, indexP = null, absq = null, absqP = null;
  let sugg = [], active = -1, searchTimer = 0, lastSearchQ = "", openReq = 0;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fy = y => `${y - 1}-${String(y).slice(2)}`;                       // 2025 → "2024-25"
  const fyLong = y => T(`${y - 1} 年 7 月到 ${y} 年 6 月`, `July ${y - 1} to June ${y}`);
  const isCapital = g => g && g[1] === "G" || g === "8ACTE";
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const k1000 = v => Math.round(v / 1000) * 1000;
  const short = v => v == null ? "—" : moneyShort(v);
  const chg = (v, L, n) => L - n >= 0 && v[L] != null && v[L - n] != null ? (v[L] / v[L - n] - 1) * 100 : null;
  // 这个地区的城市名（标题用）：首府用城市名，其他地区用地区名
  const CITY_OF = Object.fromEntries(Object.entries(CITY_GCCSA).map(([c, g]) => [g, c]));
  const titleName = g => CITY_OF[g] ? (GEP.en ? CITY_OF[g] : M_CITIES[CITY_OF[g]]) : REGION_NAME[g];

  // ---------------- 数据 ----------------
  function getJson(path) {
    return fetch(path, { cache: "no-cache" }).then(r => {
      if (!r.ok) throw new Error(T("无法读取 ", "Could not load ") + path);
      return r.json();
    });
  }
  function loadRegion(g) {
    if (!files[g]) files[g] = getJson(`data/suburbs/${g}.json`).then(d => { loaded[g] = d; return d; }).catch(e => { delete files[g]; throw e; });
    return files[g];
  }
  function loadIndex() {
    if (!indexP) {
      indexP = getJson("data/suburbs/index.json").then(d => {
        d.sn = d.s.map(r => norm(r[0]));
        d.an = d.a.map(r => norm(r[1]));
        d.ap = d.a.map(r => r[1].split(/\s+-\s+/).map(norm));
        d.pos = new Map(d.a.map((r, i) => [r[0], i]));
        index = d;
        return d;
      }).catch(e => { indexP = null; throw e; });
    }
    return indexP;
  }
  // ABS 首府季度成交中位价（data/prices.csv，房价页上面的季度数据也是它）：{ 5GPER: { h: [[季度, 值, 状态]], u: [...] } }
  function loadQuarterly() {
    if (!absqP) {
      absqP = fetch("data/prices.csv", { cache: "no-cache" }).then(r => r.ok ? r.text() : "").then(text => {
        const out = {};
        for (const line of text.split("\n").slice(1)) {
          const f = line.trim().split(",");   // DATAFLOW, MEASURE（3 独立屋、4 其他住宅）, REGION, FREQ, TIME_PERIOD, OBS_VALUE（千元）, …, OBS_STATUS
          if (f.length < 6 || f[3] !== "Q" || (f[1] !== "3" && f[1] !== "4") || !(Number(f[5]) > 0)) continue;
          const g = out[f[2]] || (out[f[2]] = { h: [], u: [] });
          g[f[1] === "3" ? "h" : "u"].push([f[4], Number(f[5]) * 1000, f[8] || ""]);
        }
        for (const g of Object.values(out)) for (const k of ["h", "u"]) g[k].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
        absq = out;
      }).catch(() => { absq = {}; });
    }
    return absqP;
  }
  // 最新财年（year）的中位价推到现在要乘多少：{ f, from, to, prelim, rough }；没有更新的季度数字时返回 null
  const factorCache = new Map();
  function nowFactor(g, k, year) {
    if (!absq) return null;   // 季度数据还没加载完，不把 null 永久写进缓存
    const key = `${g}|${k}|${year}`;
    if (factorCache.has(key)) return factorCache.get(key);
    let out = null;
    const cap = CAPITAL[g.charAt(0)], s = absq[cap] && absq[cap][k];
    if (s && s.length) {
      const m = new Map(s.map(r => [r[0], r[1]]));
      const base = [`${year - 1}-Q3`, `${year - 1}-Q4`, `${year}-Q1`, `${year}-Q2`].map(q => m.get(q));
      const later = s.filter(r => r[0] > `${year}-Q2`).slice(-2);
      if (base.every(v => v > 0) && later.length) {
        const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
        out = { f: avg(later.map(r => r[1])) / avg(base), from: later[0][0], to: later[later.length - 1][0],
                prelim: later[later.length - 1][2] === "p", rough: cap !== g, cap };
      }
    }
    factorCache.set(key, out);
    return out;
  }
  // "2026-Q2" 到 "2026-Q3" → "2026 年 4–9 月" / "Apr–Sep 2026"
  function quarterSpan(a, b) {
    const y1 = a.slice(0, 4), y2 = b.slice(0, 4), m1 = (Number(a.slice(6)) - 1) * 3 + 1, m2 = Number(b.slice(6)) * 3;
    const mon = n => GEP.fmt.monthName(n);
    return y1 === y2 ? T(`${y1} 年 ${m1}–${m2} 月`, `${mon(m1)}–${mon(m2)} ${y1}`)
      : T(`${y1} 年 ${m1} 月到 ${y2} 年 ${m2} 月`, `${mon(m1)} ${y1} – ${mon(m2)} ${y2}`);
  }

  // 一个地区某种房子的每一行：{ code, a, n, v（最新一年）, c（宗数）, ch1, ch5, ch10, rank }
  function rowsFor(d, k) {
    d._rows = d._rows || {};
    if (d._rows[k]) return d._rows[k];
    const L = d.years.length - 1;
    const rows = Object.keys(d.sa2).map(code => {
      const a = d.sa2[code], v = a[k];
      return { code, a, n: a.n, v: v[L], c: a[k + "c"][L], ch1: chg(v, L, 1), ch5: chg(v, L, 5), ch10: chg(v, L, 10) };
    });
    const ranked = rows.filter(r => r.v != null).sort((x, y) => y.v - x.v);
    ranked.forEach((r, i) => { r.rank = i + 1; });
    d._rows[k] = { rows, byCode: new Map(rows.map(r => [r.code, r])), ranked: ranked.length };
    return d._rows[k];
  }
  const current = () => loaded[st.region];

  // ---------------- 小走势线（每一行自己的高低，只看形状） ----------------
  const narrow = matchMedia("(max-width: 520px)");   // 手机：走势线短一点
  function spark(vals, k) {
    const W = narrow.matches ? 56 : 92, H = 26, P = 2.5, n = vals.length;
    const have = vals.filter(v => v != null);
    if (have.length < 2) return "";
    const min = Math.min(...have), max = Math.max(...have);
    const x = i => P + i * (W - 2 * P) / (n - 1);
    const y = v => max === min ? H / 2 : H - P - (v - min) / (max - min) * (H - 2 * P);
    let d = "", pen = false, lastI = -1;
    vals.forEach((v, i) => {
      if (v == null) { pen = false; return; }
      d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1);
      pen = true; lastI = i;
    });
    return `<svg class="spark ${k}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">` +
      `<path d="${d}"/><circle cx="${x(lastI).toFixed(1)}" cy="${y(vals[lastI]).toFixed(1)}" r="2.2"/></svg>`;
  }

  // ---------------- 列表 ----------------
  const SORTS = {
    price: (a, b) => b.v - a.v,
    cheap: (a, b) => a.v - b.v,
    g1: (a, b) => nz(b.ch1) - nz(a.ch1),
    g5: (a, b) => nz(b.ch5) - nz(a.ch5),
    g10: (a, b) => nz(b.ch10) - nz(a.ch10),
    sales: (a, b) => (b.c || 0) - (a.c || 0),
    name: (a, b) => a.n.localeCompare(b.n)
  };
  const nz = v => v == null ? -Infinity : v;
  const tpct = v => pct(v).replace(/^([▲▼]) /, '<span class="arw">$1 </span>');   // 手机上箭头不显示（.arw）
  const SORT_COL = { g1: "c-1y", g5: "c-5y", g10: "c-10y", sales: "c-n" };

  function shownPrice(r, d) {
    if (r.v == null) return null;
    if (!st.now) return r.v;
    const f = nowFactor(st.region, st.kind, d.years[d.years.length - 1]);
    return f ? k1000(r.v * f.f) : r.v;
  }

  function renderHead() {
    $("subRegionName").textContent = REGION_NAME[st.region] || st.region;
    const d = current();
    const L = d ? d.years[d.years.length - 1] : null;
    const f = d && st.now ? nowFactor(st.region, st.kind, L) : null;
    // 手机上不显示年份（.yr），栏太窄
    $("subPriceHead").innerHTML = st.now && f ? T("估计现在", "Est. today")
      : L ? T(`<span class="yr">${fy(L)} </span>中位价`, `Median<span class="yr"> ${fy(L)}</span>`) : T("中位价", "Median");
    $("subSparkHead").innerHTML = d ? T(`走势<span class="yr"> ${d.years[0]}–${String(L).slice(2)}</span>`, `Trend<span class="yr"> ${d.years[0]}–${String(L).slice(2)}</span>`) : T("走势", "Trend");
    document.querySelectorAll(".sub-table thead th").forEach(th => th.classList.toggle("srt", th.classList.contains(SORT_COL[st.sort] || "c-price")));
    // 手机上按 1 年、10 年或成交排序时，用那一栏换掉「5 年」，免得表格太宽
    document.querySelector(".sub-table").classList.toggle("other", !!SORT_COL[st.sort] && st.sort !== "g5");
    const note = $("subNowNote");
    if (st.now && d) {
      note.hidden = false;
      note.textContent = f
        ? T(`估计现在 = ${fy(L)} 年度中位价 × ${f.f.toFixed(3)}：${REGION_NAME[f.cap]}${KIND[st.kind]}的季度成交中位价从 ${fy(L)} 到 ${quarterSpan(f.from, f.to)}${f.f >= 1 ? "涨了" : "跌了"} ${Math.abs((f.f - 1) * 100).toFixed(1)}%${f.prelim ? "（最近一季是初步数字）" : ""}，每个区都乘同一个比例${f.rough ? "（这个地区没有自己的季度数字，用首府的，更粗略）" : ""}，只是粗估。`,
            `Est. today = ${fy(L)} median × ${f.f.toFixed(3)}: ${REGION_NAME[f.cap]} ${KIND_ONE[st.kind]} quarterly median prices ${f.f >= 1 ? "rose" : "fell"} ${Math.abs((f.f - 1) * 100).toFixed(1)}% from ${fy(L)} to ${quarterSpan(f.from, f.to)}${f.prelim ? " (latest quarter preliminary)" : ""}. Every area gets the same factor${f.rough ? " (this area has no quarterly figures of its own, so the capital's are used, which is rougher)" : ""}, so it is a rough guide only.`)
        : T("还没有比这个财年更新的季度数字，显示的是年度中位价。", "There are no quarterly figures newer than this financial year yet, so the annual median is shown.");
    } else note.hidden = true;
  }

  function renderList() {
    renderHead();
    const d = current(), tbody = $("subRows");
    if (!d) return;
    const k = st.kind, { rows } = rowsFor(d, k);
    const all = rows.filter(r => r.v != null);
    const list = all.filter(r => !st.min || (r.c || 0) >= FEW).sort((a, b) => SORTS[st.sort](a, b) || a.n.localeCompare(b.n));
    const shown = list.slice(0, st.shown), L = d.years.length - 1;
    const open = st.open && st.open.g === st.region ? st.open.code : null;
    const col = SORT_COL[st.sort] || "c-price", c = name => name + (name === col ? " srt" : "");
    tbody.innerHTML = shown.length ? shown.map(r => {
      const few = r.c != null && r.c < FEW;
      return `<tr class="${r.code === open ? "on" : ""}" data-c="${r.code}">
        <td class="nm"><button type="button" class="sub-name" data-c="${r.code}">${esc(r.n)}</button>${few ? `<span class="few" title="${T(`成交只有 ${r.c} 宗`, `Only ${r.c} sales`)}">*</span>` : ""}</td>
        <td class="c-spark">${spark(r.a[k], k)}</td>
        <td class="${c("c-price")}">${short(shownPrice(r, d))}</td>
        <td class="${c("c-1y")}">${tpct(r.ch1)}</td>
        <td class="${c("c-5y")}">${tpct(r.ch5)}</td>
        <td class="${c("c-10y")}">${tpct(r.ch10)}</td>
        <td class="${c("c-n")}">${r.c == null ? "—" : r.c.toLocaleString("en-AU")}</td>
      </tr>`;
    }).join("") : `<tr><td colspan="7" class="sub-empty">${T(`这个地区 ${fy(d.years[L])} 没有公布${KIND[k]}的中位价。`, `No ${KIND_ONE[k]} medians were published for this area in ${fy(d.years[L])}.`)}</td></tr>`;

    const missing = rows.length - all.length;   // 这一年没有公布的
    const hid = all.length - list.length;
    $("subCount").textContent = T(`${REGION_NAME[st.region]}共 ${all.length} 个统计区有 ${fy(d.years[L])} 年度${KIND[k]}中位价` +
        (hid ? `，其中 ${hid} 个成交少于 ${FEW} 宗、没列出` : "") + `，显示 ${shown.length} 个`,
      `${all.length} areas in ${REGION_NAME[st.region]} have a ${fy(d.years[L])} ${KIND_ONE[k]} median` +
        (hid ? ` (${hid} with fewer than ${FEW} sales hidden)` : "") + `; showing ${shown.length}`);
    const left = list.length - shown.length;
    $("subMore").hidden = left <= 0;
    $("subMore").textContent = T(`再显示 ${Math.min(PAGE, left)} 个`, `Show ${Math.min(PAGE, left)} more`);
    $("subAll").hidden = left <= PAGE;
    $("subAll").textContent = T(`全部显示（${list.length}）`, `Show all (${list.length})`);
    $("subNote").textContent =
      T(`中位价是 ${fy(d.years[L])} 财年（${fyLong(d.years[L])}）的成交中位价；涨幅是这一年比 1 年、5 年、10 年前（只有一部分统计区有 10 年前的数字）。` +
        `* 表示这一年成交少于 ${FEW} 宗，数字容易大起大落。` + (missing ? `另有 ${missing} 个统计区这一年 ABS 没有公布（通常是成交太少），搜索还能看到它们以前的数字。` : "") +
        `点区名看详细走势。`,
        `Medians are for the ${fy(d.years[L])} financial year (${fyLong(d.years[L])}); changes compare it with 1, 5 and 10 years earlier (only some areas go back 10 years). ` +
        `* means fewer than ${FEW} sales that year, so the figure can jump around. ` + (missing ? `Another ${missing} areas have no ABS figure this year (usually too few sales); search still shows their earlier figures. ` : "") +
        `Click a name for the full trend.`);
  }

  // ---------------- 选地区 ----------------
  async function setRegion(g, opts) {
    opts = opts || {};
    if (!REGION_NAME[g]) return;
    const changed = g !== st.region;
    st.region = g;
    if (changed) st.shown = PAGE;
    $("subRegion").value = g;
    if (changed && st.open && st.open.g !== g && !opts.keepOpen) closeDetail();
    renderHead();
    if (!current()) $("subRows").innerHTML = `<tr><td colspan="7" class="sub-empty">${T("加载中…", "Loading…")}</td></tr>`;
    try {
      await Promise.all([loadRegion(g), loadQuarterly()]);
    } catch (e) {
      if (st.region === g) $("subRows").innerHTML = `<tr><td colspan="7" class="sub-empty error">${T("数据加载失败：", "Could not load the data: ")}${esc(e.message)}</td></tr>`;
      return;
    }
    if (st.region === g) renderList();
  }

  // ---------------- 详细框 ----------------
  // 首页「自选」的 ☆ 按钮：只建一次，每次画打开的区时放回标题栏
  const pinBtn = window.GEPWatch ? document.createElement("button") : null;
  const pinRefresh = pinBtn ? GEPWatch.bindPin(pinBtn, () => {
    const o = st.open, a = o && loaded[o.g] && loaded[o.g].sa2[o.code];
    return a ? { kind: "suburb", id: o.code, label: a.n, label_zh: a.n, g: o.g } : null;
  }) : () => {};
  async function openArea(g, code, via, scroll) {
    const req = ++openReq;
    st.open = { g, code, via: via || null };
    if (charts.subChart) { charts.subChart.destroy(); delete charts.subChart; }
    const box = $("subDetail");
    box.hidden = false;
    box.innerHTML = `<p class="hint">${T("加载中…", "Loading…")}</p>`;
    if (g !== st.region) await setRegion(g, { keepOpen: true });
    let d;
    try {
      await loadQuarterly();
      d = await loadRegion(g);
    } catch (e) {
      if (req !== openReq) return;
      box.innerHTML = `<p class="hint error">${T("数据加载失败：", "Could not load the data: ")}${esc(e.message)}</p>`;
      return;
    }
    if (req !== openReq || !st.open || st.open.code !== code) return;
    if (!d.sa2[code]) {
      box.innerHTML = `<p class="hint">${T("这个统计区没有成交数字（例如工业区、公园、机场）。", "This statistical area has no sales figures (for example an industrial area, park or airport).")}</p>`;
      return;
    }
    renderDetail(d, code, st.open.via);
    renderList();
    try { history.replaceState(null, "", location.pathname + location.search + "#area=" + code); } catch (e) {}
    if (scroll) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closeDetail() {
    st.open = null;
    const box = $("subDetail");
    box.hidden = true;
    box.innerHTML = "";
    if (charts.subChart) { charts.subChart.destroy(); delete charts.subChart; }
    if (/^#area=/.test(location.hash)) { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
  }

  function statBox(d, code, k) {
    const a = d.sa2[code], v = a[k], c = a[k + "c"], L = d.years.length - 1, R = rowsFor(d, k).byCode.get(code);
    const reg = d.region[k][L];
    const dot = `<i style="background:var(${k === "h" ? "--series-1" : "--series-2"})"></i>`;
    if (v[L] == null) {
      let j = L;
      while (j >= 0 && v[j] == null) j--;
      return `<div class="sub-stat"><div class="label">${dot}${KIND[k]}</div>
        <div class="value">—</div>
        <div class="line">${T(`${fy(d.years[L])} ABS 没有公布（通常是成交太少）`, `No ABS figure for ${fy(d.years[L])} (usually too few sales)`)}</div>
        ${j >= 0 ? `<div class="line">${T("最近一次：", "Last published: ")}<b>${money(v[j])}</b>${T("（", " (")}${fy(d.years[j])}${c[j] != null ? T(`，${c[j]} 宗`, `, ${c[j]} sales`) : ""}${T("）", ")")}</div>` : ""}
      </div>`;
    }
    const f = nowFactor(d.region.c, k, d.years[L]);
    const vsReg = reg ? (v[L] / reg - 1) * 100 : null;
    const few = c[L] != null && c[L] < FEW;
    return `<div class="sub-stat"><div class="label">${dot}${KIND[k]} · ${T(`${fy(d.years[L])} 中位价`, `median ${fy(d.years[L])}`)}</div>
      <div class="value">${money(v[L])}${c[L] != null ? `<small>${T(`${c[L].toLocaleString("en-AU")} 宗成交`, `${c[L].toLocaleString("en-AU")} sales`)}</small>` : ""}</div>
      ${f ? `<div class="line">${T("估计现在约", "Est. today about")} <b>${money(k1000(v[L] * f.f))}</b>${T(`（按${REGION_NAME[f.cap]}到 ${quarterSpan(f.from, f.to)}的涨跌${f.rough ? "，粗估" : ""}）`, ` (using ${REGION_NAME[f.cap]} to ${quarterSpan(f.from, f.to)}${f.rough ? ", rough" : ""})`)}</div>` : ""}
      <div class="deltas"><span>${T("1 年", "1 yr")} <b>${pct(R.ch1)}</b></span><span>${T("5 年", "5 yrs")} <b>${pct(R.ch5)}</b></span><span>${T("10 年", "10 yrs")} <b>${pct(R.ch10)}</b></span></div>
      <div class="line">${T(`在${REGION_NAME[d.region.c]} ${rowsFor(d, k).ranked} 个统计区里按价格从高到低排第 <b>${R.rank}</b>`, `Ranks <b>#${R.rank}</b> by price of ${rowsFor(d, k).ranked} areas in ${REGION_NAME[d.region.c]} (1 = dearest)`)}${vsReg != null ? T(`，比整体${vsReg >= 0 ? "高" : "低"} <b>${Math.abs(vsReg).toFixed(0)}%</b>（整体 ${short(reg)}）`, `; ${Math.abs(vsReg).toFixed(0)}% ${vsReg >= 0 ? "above" : "below"} the area as a whole (${short(reg)})`) : ""}</div>
      ${few ? `<div class="line">${T(`成交只有 ${c[L]} 宗，数字容易大起大落`, `Only ${c[L]} sales, so the figure can jump around`)}</div>` : ""}
    </div>`;
  }

  // 走势图上地区整体那两条虚线的名字：「大珀斯整体 独立屋」/ "Greater Perth houses"
  const wholeLabel = (g, k) => T(`${REGION_NAME[g]}整体 ${KIND[k]}`, `${REGION_NAME[g]} ${KIND_ONE[k]}s`).replace("townhouse / units", "townhouses / units");

  // Domain 的区名网址（和找房页一样的格式）：applecross-wa-6153（空邮编不加末尾连字符）
  const domainSlug = (n, code, p) => n.toLowerCase().replace(/'/g, "").replace(/\s+/g, "-") + "-" + STATE[code.charAt(0)].toLowerCase() + (p ? "-" + p : "");

  function renderDetail(d, code, via) {
    const a = d.sa2[code], L = d.years.length - 1;
    const st8 = STATE[code.charAt(0)];
    const subs = a.s || [];
    const subTxt = subs.length
      ? subs.slice(0, 14).map(([n, p, pc]) => `${esc(n)} ${esc(p)}${pc < 100 ? T(`（${pc}%）`, ` (${pc}%)`) : ""}`).join(T("、", ", ")) +
        (subs.length > 14 ? T(` 等 ${subs.length} 个区`, ` and ${subs.length - 14} more`) : "")
      : "";
    let split = "";
    if (via) {
      const me = via.links.find(x => x.code === code);
      const others = via.links.filter(x => x.code !== code);
      if (me && (me.pc < 100 || others.length)) {
        split = `<p class="sub-split">${T(`${esc(via.n)} ${esc(via.p)} 的住宅约 <b>${me.pc}%</b> 在这个统计区`, `About <b>${me.pc}%</b> of homes in ${esc(via.n)} ${esc(via.p)} are in this area`)}` +
          (others.length ? T("；其余在 ", "; the rest are in ") + others.map(o =>
            `<button type="button" class="link-btn" data-g="${o.g}" data-c="${o.code}">${esc(o.n)}</button>${T(`（${o.pc}%）`, ` (${o.pc}%)`)}`).join(T("、", ", ")) : "") + T("。", ".") + `</p>`;
      }
    }
    // 链接：搜到的那个区，或者这个统计区里占多数的区（最多 3 个）
    const linkSubs = via ? [[via.n, via.p]] : subs.filter(s => s[2] >= 50).slice(0, 2);
    const links = linkSubs.map(([n, p]) => {
      const slug = domainSlug(n, code, p);
      return `<a href="https://www.domain.com.au/sale/?suburb=${encodeURIComponent(slug)}&ptype=${st.kind === "u" ? "apartment-unit-flat,town-house,villa" : "house"}" target="_blank" rel="noopener">${esc(n)} ${T("在售房源（Domain）", "for sale (Domain)")} ↗</a>` +
             `<a href="https://www.domain.com.au/suburb-profile/${encodeURIComponent(slug)}" target="_blank" rel="noopener">${esc(n)} ${T("区域资料（Domain）", "suburb profile (Domain)")} ↗</a>`;
    }).join("");
    const lowSales = d.years.map((y, i) => ["h", "u"].some(k => a[k][i] != null && a[k + "c"][i] != null && a[k + "c"][i] < FEW));
    const firstIdx = d.years.findIndex((_, i) => a.h[i] != null || a.u[i] != null);
    const startFy = fy(d.years[firstIdx >= 0 ? firstIdx : 0]);
    const foot = [
      a.o ? "" : T(`这个统计区 2021 年重新划分过，旧数字接不上，所以从 ${startFy} 开始。`, `This area was redrawn in 2021, so earlier figures can't be joined on and the line starts in ${startFy}.`),
      lowSales.some(Boolean) ? T(`有些年份成交少于 ${FEW} 宗，那几年的数字容易大起大落，看大方向就好。`, `Some years had fewer than ${FEW} sales; those figures can jump around, so look at the overall direction.`) : "",
      T(`虚线是${REGION_NAME[d.region.c]}整体。鼠标移到图上（手机点一下）看每年的数字和成交宗数。`, `Dashed lines are ${REGION_NAME[d.region.c]} as a whole. Hover over the chart (tap on a phone) for each year's figures and number of sales.`)
    ].filter(Boolean).join(" ");

    $("subDetail").innerHTML = `
      <div class="sub-detail-head">
        <div>
          <h3>${esc(via ? via.n : a.n)}${via ? `<span class="city-cn">${esc(st8)} ${esc(via.p)}</span>` : ""}</h3>
          <p class="hint">${esc(REGION_NAME[d.region.c])} · ${T("统计区", "Statistical area")} <b>${esc(a.n)}</b>${subTxt ? T("，包括 ", ", covering ") + subTxt : ""}</p>
        </div>
        <div class="pin-row sub-acts"><button type="button" class="sub-close" id="subClose">✕ ${T("关闭", "Close")}</button></div>
      </div>
      ${split}
      <div class="sub-stats">${statBox(d, code, "h")}${statBox(d, code, "u")}</div>
      <div class="legend">
        <span><i style="background:var(--series-1)"></i>${KIND.h}</span>
        <span><i style="background:var(--series-2)"></i>${KIND.u}</span>
        <span><i class="dashed"></i>${esc(wholeLabel(d.region.c, "h"))}</span>
        <span><i class="dashed-2"></i>${esc(wholeLabel(d.region.c, "u"))}</span>
      </div>
      <div class="chart-box"><canvas id="subChart" role="img" aria-label="${T(`${esc(a.n)} 每年成交中位价走势`, `${esc(a.n)} median sale price each year`)}"></canvas></div>
      <p class="hint sub-foot">${foot}</p>
      <div class="sub-links">${links}<a href="househunt.html">${T("在找房助手里看学校、治安、通勤 →", "Schools, crime and commute in the Home finder →")}</a></div>`;
    if (pinBtn) { $("subDetail").querySelector(".sub-acts").prepend(pinBtn); pinRefresh(); }
    drawDetailChart(d, code);
  }

  function drawDetailChart(d, code) {
    const a = d.sa2[code], labels = d.years.map(fy), reg = d.region;
    const sets = [
      { label: KIND.h, values: a.h, color: "--series-1", counts: a.hc, points: true, spanGaps: false },
      { label: KIND.u, values: a.u, color: "--series-2", counts: a.uc, points: true, spanGaps: false },
      { label: wholeLabel(reg.c, "h"), values: reg.h, color: "--series-1", dash: [5, 4], width: 1.5, counts: reg.hc, points: false },
      { label: wholeLabel(reg.c, "u"), values: reg.u, color: "--series-2", dash: [5, 4], width: 1.5, counts: reg.uc, points: false }
    ];
    lineChart("subChart", labels, sets, {
      points: true, autoSkip: true,
      title: l => T(`${l} 财年`, `FY ${l}`),
      value: v => money(v),
      tick: l => l,
      axis: v => moneyShort(v)
    });
    const ch = charts.subChart;
    if (!ch) return;
    ch.options.plugins.tooltip.callbacks.label = item => {
      const s = sets[item.datasetIndex], c = s.counts ? s.counts[item.dataIndex] : null;
      // 手机上图窄，用 $1.55m 这种短写法，免得提示框被切掉
      const tip = narrow.matches ? s.label.replace("Townhouses / units", "Units").replace("townhouses / units", "units") : s.label;
      return " " + tip + T("：", ": ") + (narrow.matches ? moneyShort(item.raw) : money(item.raw)) +
        (c != null ? T(`（${c.toLocaleString("en-AU")} 宗）`, ` (${c.toLocaleString("en-AU")} sales)`) : "");
    };
    ch.update("none");
  }

  // ---------------- 搜索 ----------------
  function search(q) {
    const d = index, qn = norm(q);
    if (!d || !qn) return { list: [], more: 0 };
    const isPc = /^\d{3,4}$/.test(qn);
    const both = /^(.*\D)\s*(\d{4})$/.exec(qn);   // "box hill 3128"：区名加邮编
    const name = both ? both[1].trim() : qn, pc = both ? both[2] : null;
    const out = [];
    d.s.forEach((r, i) => {
      let score = null;
      if (isPc) { if (r[1].startsWith(qn)) score = r[1] === qn ? 0 : 1; }
      else if (!pc || r[1] === pc) {
        const n = d.sn[i];
        if (n === name) score = 0;
        else if (n.startsWith(name)) score = 1;
        else if (n.includes(" " + name)) score = 2;
        else if (name.length >= 3 && n.includes(name)) score = 3;
      }
      if (score != null) out.push({ t: "s", i, score, g: d.a[r[2]][2], n: r[0], main: r[2] });
    });
    if (!isPc && !pc) {
      const same = new Set(out.map(x => x.main + "|" + d.sn[x.i]));
      d.a.forEach((r, i) => {
        if (d.ap[i].some(p => same.has(i + "|" + p))) return;   // 搜到的区已经指向这个同名的统计区，不重复列
        let score = null;
        if (d.an[i] === qn || d.ap[i].includes(qn)) score = 0.5;
        else if (d.ap[i].some(p => p.startsWith(qn))) score = 1.5;
        else if (qn.length >= 3 && d.an[i].includes(qn)) score = 3.5;
        if (score != null) out.push({ t: "a", i, score, g: r[2], n: r[1] });
      });
    }
    out.sort((x, y) => (x.score > 1.5) - (y.score > 1.5) || (x.g !== st.region) - (y.g !== st.region) ||
      !isCapital(x.g) - !isCapital(y.g) || x.score - y.score || x.n.localeCompare(y.n));
    return { list: out.slice(0, 12), more: Math.max(0, out.length - 12) };
  }

  function suggestionHtml(x, i) {
    const d = index;
    let main, sub, ai;
    if (x.t === "s") {
      const r = d.s[x.i];
      ai = r[2];
      main = `${esc(r[0])}<span class="sg-pc">${STATE[d.a[ai][0].charAt(0)]} ${esc(r[1])}</span>`;
      sub = `${esc(REGION_NAME[d.a[ai][2]] || "")} · ${T("统计区", "area")} ${esc(d.a[ai][1])}${r[3] < 100 ? T(`（${r[3]}%）`, ` (${r[3]}%)`) : ""}`;
    } else {
      ai = x.i;
      main = `${esc(d.a[ai][1])}<span class="sg-pc">${STATE[d.a[ai][0].charAt(0)]}</span>`;
      sub = `${esc(REGION_NAME[d.a[ai][2]] || "")} · ${T("统计区", "statistical area")}`;
    }
    const h = d.a[ai][3], u = d.a[ai][4];
    const price = [h != null ? `${KIND_SHORT.h} ${short(h)}` : "", u != null ? `${KIND_SHORT.u} ${short(u)}` : ""].filter(Boolean).join(" · ");
    return `<li role="option" id="subOpt${i}" data-i="${i}" aria-selected="${i === active}">
      <span class="sg-main">${main}</span><span class="sg-sub">${sub}${price ? " · " + price : ""}</span></li>`;
  }

  function showSuggestions(html) {
    const ul = $("subSuggest"), inp = $("subSearch");
    ul.innerHTML = html;
    ul.hidden = !html;
    inp.setAttribute("aria-expanded", html ? "true" : "false");
    if (active >= 0) inp.setAttribute("aria-activedescendant", "subOpt" + active);
    else inp.removeAttribute("aria-activedescendant");
  }
  function hideSuggestions() { sugg = []; active = -1; showSuggestions(""); }

  async function runSearch() {
    const inp = $("subSearch"), q = inp.value;
    if (!norm(q)) { lastSearchQ = ""; hideSuggestions(); return; }
    if (!index) {
      showSuggestions(`<li class="sg-info">${T("加载区名…", "Loading suburbs…")}</li>`);
      try { await loadIndex(); }
      catch (e) { if (document.activeElement === inp) showSuggestions(`<li class="sg-info error">${T("数据加载失败：", "Could not load the data: ")}${esc(e.message)}</li>`); return; }
      if (inp.value !== q || document.activeElement !== inp) return;
    }
    const { list, more } = search(q);
    lastSearchQ = q;
    sugg = list;
    active = list.length ? 0 : -1;
    if (!list.length) {
      showSuggestions(`<li class="sg-info">${T(`没找到「${esc(q)}」。可以试试区名的开头几个字母或 4 位邮编；北领地和首都领地只能按统计区名字搜；也可能这个区没有成交数字。`,
        `Nothing found for "${esc(q)}". Try the first letters of the suburb or a 4-digit postcode; in the NT and ACT only statistical area names can be searched, and some places have no sales figures.`)}</li>`);
      return;
    }
    showSuggestions(list.map(suggestionHtml).join("") +
      (more ? `<li class="sg-info">${T(`还有 ${more} 个，多打几个字可以缩小范围`, `${more} more; keep typing to narrow it down`)}</li>` : ""));
  }

  function pick(i) {
    const x = sugg[i], d = index;
    if (!x) return;
    hideSuggestions();
    const inp = $("subSearch");
    if (x.t === "s") {
      const r = d.s[x.i], links = [];
      for (let j = 2; j < r.length; j += 2) {
        const ai = r[j];
        links.push({ code: d.a[ai][0], n: d.a[ai][1], g: d.a[ai][2], pc: r[j + 1] });
      }
      inp.value = `${r[0]} ${r[1]}`;
      openArea(links[0].g, links[0].code, { n: r[0], p: r[1], links }, true);
    } else {
      inp.value = d.a[x.i][1];
      openArea(d.a[x.i][2], d.a[x.i][0], null, true);
    }
    inp.blur();
  }

  function moveActive(step) {
    if (!sugg.length) return;
    active = (active + step + sugg.length) % sugg.length;
    $("subSuggest").querySelectorAll("li[data-i]").forEach(li => li.setAttribute("aria-selected", Number(li.dataset.i) === active));
    $("subSearch").setAttribute("aria-activedescendant", "subOpt" + active);
    const li = $("subOpt" + active);
    if (li) li.scrollIntoView({ block: "nearest" });
  }

  // ---------------- 启动 ----------------
  function init() {
    const sel = $("subRegion");
    const opt = ([c]) => `<option value="${c}">${esc(REGION_NAME[c])}</option>`;
    sel.innerHTML = `<optgroup label="${T("首府", "Capital cities")}">${REGIONS.slice(0, 8).map(opt).join("")}</optgroup>` +
      `<optgroup label="${T("各州首府以外", "Outside the capitals")}">${REGIONS.slice(8).map(opt).join("")}</optgroup>`;
    sel.addEventListener("change", () => setRegion(sel.value));

    // 上面主图的城市：选了首府就跟着换（八大首府合计、全国就不动）
    const main = $("monthlyCity");
    main.addEventListener("change", () => { if (CITY_GCCSA[main.value]) setRegion(CITY_GCCSA[main.value]); });

    // 各城市表格里点城市名：主图和这里都换成那个城市，再滚到这里
    $("cityTable").addEventListener("click", e => {
      const b = e.target.closest(".city-link");
      if (!b || !CITY_GCCSA[b.dataset.city]) return;
      if ([...main.options].some(o => o.value === b.dataset.city)) {
        main.value = b.dataset.city;
        main.dispatchEvent(new Event("change"));
      } else setRegion(CITY_GCCSA[b.dataset.city]);
      $("subCard").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    segButtons("subKind", btn => {
      st.kind = btn.dataset.v; st.shown = PAGE; renderList();
      if (st.open && loaded[st.open.g] && loaded[st.open.g].sa2[st.open.code] && !$("subDetail").hidden) {
        renderDetail(loaded[st.open.g], st.open.code, st.open.via);
      }
    });
    $("subSort").addEventListener("change", e => { st.sort = e.target.value; st.shown = PAGE; renderList(); });
    $("subNow").addEventListener("change", e => { st.now = e.target.checked; renderList(); });
    $("subMin").addEventListener("change", e => { st.min = e.target.checked; st.shown = PAGE; renderList(); });
    $("subMore").addEventListener("click", () => { st.shown += PAGE; renderList(); });
    $("subAll").addEventListener("click", () => { st.shown = Infinity; renderList(); });
    $("subRows").addEventListener("click", e => {
      const tr = e.target.closest("tr[data-c]");
      if (!tr) return;
      if (st.open && st.open.code === tr.dataset.c) { $("subDetail").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      $("subSearch").value = "";
      openArea(st.region, tr.dataset.c, null, true);
    });
    $("subDetail").addEventListener("click", e => {
      if (e.target.closest("#subClose")) { closeDetail(); renderList(); return; }
      const b = e.target.closest("button[data-c]");
      if (b) openArea(b.dataset.g || st.region, b.dataset.c, st.open && st.open.via, false);
    });

    const inp = $("subSearch");
    inp.addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 120); });
    inp.addEventListener("focus", () => { loadIndex().catch(() => {}); if (inp.value.trim()) runSearch(); });
    inp.addEventListener("keydown", e => {
      if (e.key === "ArrowDown") { e.preventDefault(); if ($("subSuggest").hidden) runSearch(); else moveActive(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); moveActive(-1); }
      else if (e.key === "Enter") {
        e.preventDefault();
        clearTimeout(searchTimer);
        if (lastSearchQ === inp.value && sugg.length && !$("subSuggest").hidden) pick(Math.max(0, active));
        else runSearch().then(() => { if (sugg.length) pick(0); });
      }
      else if (e.key === "Escape") hideSuggestions();
    });
    inp.addEventListener("blur", () => setTimeout(hideSuggestions, 150));
    const ul = $("subSuggest");
    ul.addEventListener("pointerdown", e => e.preventDefault());   // 点下拉提示时输入框不要先失去焦点
    ul.addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if (li) pick(Number(li.dataset.i)); });

    // 深色 / 浅色切换、从「租房」切回「买房」时重画详细框的图
    const redraw = () => { const d = st.open && loaded[st.open.g]; if (d && d.sa2[st.open.code] && !$("subDetail").hidden && $("subChart")) drawDetailChart(d, st.open.code); };
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
    window.addEventListener("gep:theme", redraw);
    narrow.addEventListener("change", () => { if (current()) renderList(); });
    window.addEventListener("hp:mode", e => { if (e.detail !== "rent") setTimeout(redraw, 0); });

    // 网址带 #area=SA2 代码：直接打开那个区（打开页面时，或者在这页里改了网址后面那一段）
    const fromHash = () => {
      const m = /^#area=(\d{9})$/.exec(location.hash);
      if (!m || (st.open && st.open.code === m[1])) return;
      loadIndex().then(d => {
        const i = d.pos.get(m[1]);
        if (i == null) return;
        if (document.documentElement.dataset.hpMode === "rent" && window.hpShowMode) {
          hpShowMode("buy");
          window.dispatchEvent(new CustomEvent("hp:mode", { detail: "buy" }));
        }
        $("subSearch").value = "";
        openArea(d.a[i][2], m[1], null, true);
      }).catch(() => {});
    };
    setRegion(CITY_GCCSA[main.value] || "5GPER");
    fromHash();
    window.addEventListener("hashchange", fromHash);
  }

  init();
})();
