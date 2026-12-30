// 全站共用：顶部导航（按 assets/tools.js 的 GEP_PAGES 生成）、图标、标志。
// 放置位置：仓库里的 assets/site.js
//
// 每个页面在 <head> 里先引用 assets/i18n.js（中英文），在 <body> 后面放：
//   <header class="site-header" id="siteHeader" data-page="这一页的 id"></header>
//   <script src="assets/tools.js?v=3"></script>
//   <script src="assets/site.js?v=3"></script>
// header 里原来放的东西（例如黄金石油页的货币选择）会被移到导航栏的右边，旁边是中英文切换。
(function () {
  "use strict";
  const GEP = (window.GEP = window.GEP || {});

  // 线条图标（24×24，颜色跟文字走）
  const ICONS = {
    "house-chart": '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h13V9.6"/><path d="M9.5 17v-2.5M12 17v-4.5M14.5 17v-3.2"/>',
    "search-house": '<path d="M3 11 11 4.5l5.2 4.2"/><path d="M5 9.4V19.5h5"/><circle cx="16.3" cy="15.3" r="3.6"/><path d="m19 18 2.4 2.4"/>',
    "luopan": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21"/><path d="m12 8.2 1.5 3.8-1.5 3.8-1.5-3.8z" fill="currentColor" stroke="none"/>',
    "moon-star": '<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"/><path d="M17 3.2v4M15 5.2h4"/>',
    "gold": '<path d="M3 20 4.6 15h6.8L13 20z"/><path d="M11 20l1.6-5h6.8L21 20z"/><path d="M7 15l1.6-5h6.8L17 15"/>',
    "drop": '<path d="M12 3.5c3.4 4.2 6.2 7.5 6.2 10.8a6.2 6.2 0 0 1-12.4 0c0-3.3 2.8-6.6 6.2-10.8z"/><path d="M9.2 14.6A2.8 2.8 0 0 0 12 17.4"/>',
    "candles": '<path d="M7 3.5v3M7 15.5v5M17 3.5v5.5M17 17v3.5"/><rect x="5" y="6.5" width="4" height="9" rx="1"/><rect x="15" y="9" width="4" height="8" rx="1"/>',
    "twin-lines": '<path d="M3 12.5c2.2-4.6 4.2-4.6 6 0s3.8 4.6 6 0 4-4.6 6-1"/><path d="M3 18.5c2.2-4.6 4.2-4.6 6 0s3.8 4.6 6 0 4-4.6 6-1" opacity=".5"/>',
    "swap": '<path d="M5 8h13.5L15 4.5"/><path d="M19 16H5.5L9 19.5"/>',
    "bond": '<rect x="4.5" y="3.5" width="15" height="17" rx="2"/><path d="M8 7.5h8"/><circle cx="9.3" cy="12.3" r="1.2"/><circle cx="14.7" cy="16.7" r="1.2"/><path d="m15 11.6-6 5.8"/>',
    "percent": '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-7 7"/><circle cx="9" cy="9" r="1.3"/><circle cx="15" cy="15" r="1.3"/>',
    "news": '<rect x="3.5" y="4.5" width="13" height="15" rx="1.6"/><path d="M16.5 8.5h2.5a1.5 1.5 0 0 1 1.5 1.5v7.5a2 2 0 0 1-4 0"/><path d="M7 8.5h6M7 12h6M7 15.5h4"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    "check": '<path d="m5 12.5 4.2 4.2L19 7"/>',
    "alert": '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2M12 16.8v.2"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "search": '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    "moon": '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    "chevron-up": '<path d="m6 15 6-6 6 6"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "keyboard": '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7.5 14h9"/>',
    "bell": '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z"/><path d="M10 20.5a2.1 2.1 0 0 0 4 0"/>',
    "save": '<path d="M5 3.5h11.5L20.5 7.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M7.5 3.5v5h8v-5"/><rect x="7" y="13" width="10" height="7.5" rx="1"/>'
  };
  GEP.icon = (name, cls) =>
    `<svg class="ic${cls ? " " + cls : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;

  // 网站标志：一条往上走的线（和 assets/favicon.svg 一样）
  GEP.logo = () =>
    '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="gepLogoGrad" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#2a78d6"/><stop offset="1" stop-color="#1baf7a"/></linearGradient></defs>' +
    '<rect width="32" height="32" rx="9" fill="url(#gepLogoGrad)"/>' +
    '<path d="M7.5 20.5l5.2-5.2 4.1 3.4 7.6-8.1" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="24.4" cy="10.6" r="2.3" fill="#fff"/></svg>';

  // 中英文（assets/i18n.js 没加载到时只显示中文）
  const T = window.T || (zh => zh);
  const en = !!GEP.en;

  // 顶部导航：左边网站标志，中间各页面，右边页面自己的控件（例如货币选择）和中英文切换
  const header = document.getElementById("siteHeader");
  if (!header) return;
  const extra = Array.from(header.children);   // 页面自己放在 header 里的控件
  const current = header.dataset.page;
  const links = (window.GEP_PAGES || []).map(p =>
    `<a href="${p.href}"${p.id === current ? ' aria-current="page"' : ""}>${T(p.label, p.label_en)}</a>`).join("");
  header.innerHTML =
    `<div class="site-bar">` +
      `<a class="brand" href="index.html" title="${T("Ge_P 工具箱首页", "Ge_P Toolbox home")}">${GEP.logo()}` +
        `<span class="brand-name">Ge_P<small>${T("工具箱", "Toolbox")}</small></span></a>` +
      `<nav class="site-nav" aria-label="${T("切换页面", "Pages")}">${links}</nav>` +
      `<div class="site-end"><div class="site-slot"></div>` +
        `<button type="button" class="hdr-btn" id="cmdkBtn" title="${T("搜索 (⌘K / /)", "Search (⌘K / /)")}" aria-label="${T("搜索", "Search")}" aria-haspopup="dialog">${GEP.icon("search")}</button>` +
        `<button type="button" class="hdr-btn" id="themeBtn"></button>` +
        `<div class="lang-switch" role="group" aria-label="${T("语言", "Language")}">` +
          `<button type="button" lang="zh-CN" data-set-lang="zh" aria-pressed="${!en}" title="切换到中文">中文</button>` +
          `<button type="button" lang="en" data-set-lang="en" aria-pressed="${en}" title="Switch to English">EN</button>` +
        `</div></div>` +
    `</div>`;
  header.querySelector(".site-slot").append(...extra);
  header.querySelectorAll("[data-set-lang]").forEach(b => b.addEventListener("click", () => GEP.setLang && GEP.setLang(b.dataset.setLang)));
  // 窄屏或手机上导航可以左右滑：让当前页的按钮露出来，并在两侧加渐隐提示可滚动
  const nav = header.querySelector(".site-nav"), on = nav.querySelector('[aria-current="page"]');
  const syncFade = () => {
    const over = nav.scrollWidth - nav.clientWidth > 2;
    nav.classList.toggle("fade-l", over && nav.scrollLeft > 4);
    nav.classList.toggle("fade-r", over && nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 4);
  };
  if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, on.offsetLeft - nav.offsetLeft - 24);
  syncFade();
  nav.addEventListener("scroll", syncFade, { passive: true });
  window.addEventListener("resize", syncFade, { passive: true });

  // ---------- 共用的小工具 ----------
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const getJSON = url => fetch(url, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
  const getText = url => fetch(url, { cache: "no-cache" }).then(r => r.ok ? r.text() : null).catch(() => null);
  const nf = (v, d) => Number(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (a, b) => (isFinite(a) && isFinite(b) && b) ? (a / b - 1) * 100 : null;

  // ---------- 深色 / 浅色切换 ----------
  const themeBtn = header.querySelector("#themeBtn");
  const syncThemeBtn = () => {
    const dark = GEP.isDark ? GEP.isDark() : false;
    const label = dark ? T("切换到浅色", "Switch to light theme") : T("切换到深色", "Switch to dark theme");
    themeBtn.innerHTML = GEP.icon(dark ? "sun" : "moon");
    themeBtn.title = label;
    themeBtn.setAttribute("aria-label", label);
  };
  const toggleTheme = () => { if (GEP.setTheme) GEP.setTheme(GEP.isDark() ? "light" : "dark"); };
  syncThemeBtn();
  themeBtn.addEventListener("click", toggleTheme);
  window.addEventListener("gep:theme", syncThemeBtn);

  // ---------- 行情条（导航下面一条：股指、黄金、石油、汇率、国债、利率、珀斯房价） ----------
  const TICK_KEY = "ge_p_ticker_v3", TICK_COLLAPSED = "ge_p_ticker_collapsed", TICK_TTL = 5 * 60 * 1000;
  const ticker = document.createElement("div");
  ticker.className = "gep-ticker";
  ticker.id = "gepTicker";
  ticker.innerHTML = `<div class="ticker-track" role="list" aria-label="${T("行情", "Markets")}"><span class="tk-empty">${T("行情加载中…", "Loading markets…")}</span></div>` +
    `<button type="button" class="tk-alert-btn" id="alertBtn" aria-haspopup="dialog" aria-expanded="false" aria-controls="alertPanel">${GEP.icon("bell")}<span class="tk-alert-badge" hidden></span></button>` +
    `<button type="button" class="ticker-toggle"></button>`;
  header.insertAdjacentElement("afterend", ticker);
  const track = ticker.querySelector(".ticker-track"), tickBtn = ticker.querySelector(".ticker-toggle");
  const alertBtn = ticker.querySelector("#alertBtn"), alertBadge = alertBtn.querySelector(".tk-alert-badge");
  const setCollapsed = c => {
    ticker.classList.toggle("is-collapsed", c);
    lsSet(TICK_COLLAPSED, c ? "1" : "0");
    const label = c ? T("展开行情条", "Show market ticker") : T("收起行情条", "Hide market ticker");
    tickBtn.innerHTML = GEP.icon(c ? "chevron-down" : "chevron-up") + `<span class="tt-label">${T("行情", "Markets")}</span>`;
    tickBtn.title = label;
    tickBtn.setAttribute("aria-label", label);
    tickBtn.setAttribute("aria-expanded", String(!c));
  };
  const toggleTicker = () => setCollapsed(!ticker.classList.contains("is-collapsed"));
  setCollapsed(lsGet(TICK_COLLAPSED) === "1");
  tickBtn.addEventListener("click", toggleTicker);

  // CSV 最后两行有数的值（col = 第几列）
  const lastTwo = (text, col) => {
    if (!text) return null;
    const out = [], lines = text.trim().split("\n");
    for (let i = lines.length - 1; i > 0 && out.length < 2; i--) {
      const v = parseFloat(lines[i].split(",")[col]);
      if (isFinite(v)) out.push(v);
    }
    return out.length === 2 ? out : null;
  };
  const csvRows = (text, cols) => {
    if (!text) return null;
    const out = [], lines = text.trim().split("\n");
    for (let i = lines.length - 1; i > 0 && out.length < 2; i--) {
      const p = lines[i].split(","), vs = cols.map(c => parseFloat(p[c]));
      if (vs.every(isFinite)) out.push(vs);
    }
    return out.length === 2 ? out : null;
  };
  // 每一项：{ zh, en, v: 显示的数, chg: 涨跌 %（没有就是 null）, href }
  // quotes：提醒中心拿来对自选目标的数 { "stock|^GSPC": { v, c: 涨跌 % }, "commodity|GOLD", "fx|AUDCNY", "bond|US10Y" … }
  const buildTicker = async () => {
    const [stocks, gold, oil, fx, bonds, rates, monthly] = await Promise.all([
      getJSON("data/stocks/summary.json"), getText("data/commodities/gold_daily.csv"), getText("data/commodities/oil_daily.csv"),
      getText("data/commodities/fx_daily.csv"), getJSON("data/bonds/summary.json"), getJSON("data/rates/summary.json"), getText("data/monthly.csv")
    ]);
    const items = [], quotes = {};
    const q = (k, v, c) => { if (isFinite(v)) quotes[k] = { v, c: c == null || !isFinite(c) ? null : c }; };
    const sy = stocks && stocks.symbols || {};
    for (const [s, x] of Object.entries(sy)) if (x && isFinite(x.c)) q("stock|" + s, x.c, pct(x.c, x.p));
    [["^GSPC", "标普500", "S&P 500"], ["^IXIC", "纳指", "NASDAQ"], ["000001.SS", "上证", "SSE"], ["^HSI", "恒生", "HSI"]].forEach(([s, zh, en_]) => {
      const x = sy[s];
      if (x && isFinite(x.c)) items.push({ zh, en: en_, v: nf(x.c, 2), chg: pct(x.c, x.p), href: "stocks.html?s=" + encodeURIComponent(s) });
    });
    const g = lastTwo(gold, 1);
    if (g) { items.push({ zh: "黄金", en: "Gold", v: "$" + nf(g[0], 0), chg: pct(g[0], g[1]), href: "commodities.html#gold" }); q("commodity|GOLD", g[0], pct(g[0], g[1])); }
    const o = lastTwo(oil, 1);
    if (o) { items.push({ zh: "布伦特", en: "Brent", v: "$" + nf(o[0], 2), chg: pct(o[0], o[1]), href: "commodities.html#oil" }); q("commodity|BRENT", o[0], pct(o[0], o[1])); }
    const w = lastTwo(oil, 2);
    if (w) q("commodity|WTI", w[0], pct(w[0], w[1]));
    const f = csvRows(fx, [1, 2]);   // 每 1 美元换多少澳元、人民币
    if (f) {
      const [[a0, c0], [a1, c1]] = f;
      items.push({ zh: "澳元/人民币", en: "AUD/CNY", v: nf(c0 / a0, 4), chg: pct(c0 / a0, c1 / a1), href: "fx.html?pair=AUDCNY" });
      items.push({ zh: "澳元/美元", en: "AUD/USD", v: nf(1 / a0, 4), chg: pct(a1, a0), href: "fx.html?pair=AUDUSD" });
    }
    // 美元、澳元、人民币、欧元之间任意两种（和自选列表能选的一样）
    const f3 = csvRows(fx, [1, 2, 3]) || (f && f.map(r => r.concat(NaN)));
    if (f3) {
      const per = r => ({ USD: 1, AUD: r[0], CNY: r[1], EUR: r[2] });   // 每 1 美元换多少
      const [p0, p1] = f3.map(per), curs = Object.keys(p0);
      curs.forEach(a => curs.forEach(b => {
        if (a === b) return;
        const v0 = p0[b] / p0[a], v1 = p1[b] / p1[a];
        if (isFinite(v0)) q("fx|" + a + b, v0, pct(v0, v1));
      }));
    }
    const bs = bonds && (bonds.summary || bonds);
    if (bs && typeof bs === "object") for (const [k, b] of Object.entries(bs)) { const x = b && b["10"] && b["10"].latest; if (x && isFinite(x.value)) q("bond|" + k + "10Y", x.value, null); }
    const by = (k, zh, en_) => { const x = bs && bs[k] && bs[k]["10"] && bs[k]["10"].latest; if (x && isFinite(x.value)) items.push({ zh, en: en_, v: nf(x.value, 2) + "%", chg: null, href: "bonds.html" }); };
    by("US", "美债10年", "US 10Y"); by("AU", "澳债10年", "AU 10Y");
    const ar = rates && rates.areas || {};
    [["AU", "澳联储", "RBA"], ["US", "美联储", "Fed"]].forEach(([k, zh, en_]) => {
      if (ar[k] && isFinite(ar[k].rate)) {
        const rv = k === "US" ? `${nf(ar[k].rate - 0.125, 2)}–${nf(ar[k].rate + 0.125, 2)}%` : `${nf(ar[k].rate, 2)}%`;
        items.push({ zh, en: en_, v: rv, chg: null, href: "rates.html" });
      }
    });
    if (monthly) {
      let best = null;
      monthly.trim().split("\n").forEach(l => { const p = l.split(","); if (p[1] === "Perth" && p[2] === "dwelling" && (!best || p[0] > best[0])) best = p; });
      if (best && isFinite(+best[3])) items.push({ zh: "珀斯房价", en: "Perth", v: "A$" + nf(best[3] / 1000, 0) + "k", chg: isFinite(parseFloat(best[5])) ? parseFloat(best[5]) : null, href: "houseprices.html", yoy: true });
    }
    return { items, quotes };
  };
  const renderTicker = items => {
    if (!items || !items.length) { track.innerHTML = `<span class="tk-empty">${T("暂时没有行情", "Market data unavailable")}</span>`; return; }
    track.innerHTML = items.map(it => {
      const c = it.chg, cls = c == null ? "" : c > 0 ? " up" : c < 0 ? " down" : "";
      const badge = c == null ? "" : `<span class="tk-chg${cls}" title="${esc(it.yoy ? T("比去年同期", "Year on year") : T("比前一天", "Day on day"))}">${c > 0 ? "+" : c < 0 ? "−" : ""}${nf(Math.abs(c), 2)}%</span>`;
      return `<a class="tk" role="listitem" href="${esc(it.href)}"><span class="tk-name">${esc(T(it.zh, it.en))}</span><span class="tk-val">${esc(it.v)}</span>${badge}</a>`;
    }).join("");
  };
  let tickItems = [], tickQuotes = {};
  const tickerReady = (async () => {
    try {
      const c = JSON.parse(sessionStorage.getItem(TICK_KEY) || "null");
      if (c && Date.now() - c.t < TICK_TTL && Array.isArray(c.items) && c.items.length && c.quotes && typeof c.quotes === "object") {
        tickItems = c.items; tickQuotes = c.quotes; renderTicker(tickItems); return;
      }
    } catch (e) {}
    let r = null;
    try { r = await buildTicker(); } catch (e) {}
    tickItems = r ? r.items : []; tickQuotes = r ? r.quotes : {};
    renderTicker(tickItems);
    if (tickItems.length) { try { sessionStorage.setItem(TICK_KEY, JSON.stringify({ t: Date.now(), items: tickItems, quotes: tickQuotes })); } catch (e) {} }
  })();

  // ---------- 提醒中心（行情条右边的 🔔）：自选目标触发、未来 7 天重磅日程、今日显著异动 ----------
  const WATCH_KEY = "ge_p_watchlist_v1", CAL_KEY = "ge_p_alerts_cal_v1", CAL_TTL = 5 * 60 * 1000, CAL_DAYS = 7;
  const CAL_BANK = { RBA: ["澳储行议息", "RBA rate decision", 3], Fed: ["美联储议息", "Fed rate decision", 3], ECB: ["欧洲央行议息", "ECB rate decision", 3], PBOC: ["中国 LPR 报价", "China LPR fixing", 2] };
  const perthDay = d => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth", year: "numeric", month: "2-digit", day: "2-digit" }).format(d); } catch (e) { return d.toISOString().slice(0, 10); } };
  const dayNum = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : NaN; };

  const watchHref = it => {
    if (it.kind === "stock") return "stocks.html?s=" + encodeURIComponent(it.id);
    if (it.kind === "commodity") return "commodities.html#" + (it.id === "GOLD" ? "gold" : "oil");
    if (it.kind === "fx") return "fx.html?pair=" + encodeURIComponent(it.id);
    if (it.kind === "bond") return "bonds.html";
    return "index.html#watchlistPanel";
  };
  // 自选里设了目标、而且行情条里有这个数的，看有没有到
  const targetHits = () => {
    let list = [];
    try { const a = JSON.parse(lsGet(WATCH_KEY) || "null"); if (Array.isArray(a)) list = a; } catch (e) {}
    const out = [];
    for (const it of list) {
      if (!it || typeof it !== "object" || (it.alertDir !== "above" && it.alertDir !== "below")) continue;
      const tv = Number(it.alertVal), qt = tickQuotes[it.kind + "|" + it.id];
      if (it.alertVal == null || it.alertVal === "" || !isFinite(tv) || !qt || !isFinite(qt.v)) continue;
      if (it.alertDir === "above" ? qt.v >= tv : qt.v <= tv) out.push({ it, v: qt.v, tv });
    }
    return out;
  };

  let calPromise = null;
  const loadCalendar = () => calPromise || (calPromise = (async () => {
    try {
      const c = JSON.parse(sessionStorage.getItem(CAL_KEY) || "null");
      if (c && Date.now() - c.t < CAL_TTL && Array.isArray(c.events)) return c.events;
    } catch (e) {}
    const [cb, macro] = await Promise.all([getJSON("data/fx/calendar.json"), getJSON("data/news/macro_calendar.json")]);
    const ev = [];
    ((cb && cb.events) || []).forEach(e => {
      const b = e && CAL_BANK[e.bank];
      if (!b) return;
      const t = e.utc ? new Date(e.utc) : null;
      const date = t && !isNaN(t) ? perthDay(t) : String(e.date || "");
      ev.push({ date, zh: b[0], en: b[1], impact: b[2], cb: true, approx: !!e.approx });
    });
    ((macro && macro.events) || []).forEach(e => {
      if (!e || typeof e.zh !== "string" || !e.date) return;
      ev.push({ date: String(e.date), zh: e.zh, en: String(e.en || e.zh), impact: Math.max(1, Math.min(3, Math.round(+e.impact) || 1)), cb: e.cat === "cb", approx: !!e.approx });
    });
    if (cb || macro) { try { sessionStorage.setItem(CAL_KEY, JSON.stringify({ t: Date.now(), events: ev })); } catch (e) {} }
    else calPromise = null;   // 两个都没读到：下次再试
    return ev;
  })());
  // 未来 7 天（按珀斯日期），近的在前、重要的在前
  const upcoming = events => {
    const today = dayNum(perthDay(new Date()));
    return (events || []).map(e => ({ ...e, days: dayNum(e.date) - today }))
      .filter(e => e.days >= 0 && e.days <= CAL_DAYS)
      .sort((a, b) => a.days - b.days || b.impact - a.impact);
  };
  const movers = () => tickItems.filter(it => it.chg != null && isFinite(it.chg) && !it.yoy)
    .sort((a, b) => Math.abs(b.chg) - Math.abs(a.chg)).slice(0, 3);

  let alertState = { hits: [], events: [] };
  const syncBadge = () => {
    const n = alertState.hits.length + alertState.events.length;
    const hot = alertState.hits.length > 0 || alertState.events.some(e => e.cb && e.days <= 3);
    alertBadge.hidden = n <= 0;
    alertBadge.textContent = n > 99 ? "99+" : String(n);
    alertBtn.classList.toggle("has-hit", hot);
    const label = T("提醒中心", "Alert center") + (n > 0 ? T(`（${n} 条）`, ` (${n})`) : "");
    alertBtn.title = label;
    alertBtn.setAttribute("aria-label", label);
  };
  const refreshAlerts = async () => {
    await tickerReady;
    let events = [];
    try { events = upcoming(await loadCalendar()); } catch (e) {}
    alertState = { hits: targetHits(), events };
    syncBadge();
    return alertState;
  };
  GEP.refreshAlerts = refreshAlerts;
  syncBadge();
  refreshAlerts();
  window.addEventListener("storage", e => { if (e.key === WATCH_KEY) refreshAlerts().then(() => { if (alertOpen()) renderAlerts(); }); });

  let alertEl = null;
  const alertOpen = () => !!(alertEl && !alertEl.hidden);
  const signed = c => `${c > 0 ? "+" : c < 0 ? "−" : ""}${nf(Math.abs(c), 2)}%`;
  const fmtNum = v => nf(v, Math.abs(v) >= 10 ? 2 : 4);
  const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const shortDay = s => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(s); return !m ? s : en ? `${+m[2]} ${MON3[+m[1] - 1]}` : `${+m[1]} 月 ${+m[2]} 日`; };
  const renderAlerts = () => {
    if (!alertEl) return;
    const body = alertEl.querySelector(".al-body");
    const { hits, events } = alertState;
    const sec = (title, inner) => `<section class="al-sec"><h3>${esc(title)}</h3>${inner}</section>`;
    let h1;
    if (hits.length) {
      h1 = `<ul class="al-list">${hits.map(({ it, v, tv }) =>
        `<li><a class="al-row is-hit" href="${esc(watchHref(it))}"><span class="al-main">${esc(String((en ? it.label : it.label_zh) || it.label || it.id))}</span>` +
        `<span class="al-meta">${esc(it.alertDir === "above" ? "≥" : "≤")} ${esc(fmtNum(tv))}</span><span class="al-val">${esc(fmtNum(v))}</span></a></li>`).join("")}</ul>`;
    } else {
      h1 = `<p class="al-empty">${esc(T("暂无触发", "No targets hit yet"))} · <a href="index.html#watchlistPanel">${esc(T("去自选列表设目标", "Set targets in your watchlist"))}</a></p>`;
    }
    let h2;
    if (events.length) {
      const pill = d => d === 0 ? T("今天", "Today") : d === 1 ? T("明天", "Tomorrow") : T(`${d} 天后`, `in ${d} days`);
      h2 = `<ul class="al-list">${events.map(e => {
        const dots = "●".repeat(e.impact) + "○".repeat(3 - e.impact);
        return `<li><a class="al-row" href="news.html"><span class="al-dots imp-${e.impact}" title="${esc(T("重要程度", "Impact"))}">${dots}</span>` +
          `<span class="al-main">${esc(T(e.zh, e.en))}${e.approx ? `<small>${esc(T(" · 推算", " · est."))}</small>` : ""}</span>` +
          `<span class="al-meta">${esc(shortDay(e.date))}</span>` +
          `<span class="al-pill${e.days <= 1 ? " is-soon" : ""}">${esc(pill(e.days))}</span></a></li>`;
      }).join("")}</ul>`;
    } else {
      h2 = `<p class="al-empty">${esc(T("未来 7 天没有重磅日程", "No major events in the next 7 days"))}</p>`;
    }
    h2 += `<a class="al-more" href="news.html">${esc(T("查看全部日程和新闻 →", "All events & news →"))}</a>`;
    const mv = movers();
    const h3 = mv.length ? `<ul class="al-list">${mv.map(it => {
      const cls = it.chg > 0 ? " up" : it.chg < 0 ? " down" : "";
      return `<li><a class="al-row" href="${esc(it.href)}"><span class="al-main">${esc(T(it.zh, it.en))}</span><span class="al-val">${esc(it.v)}</span>` +
        `<span class="tk-chg${cls}">${esc(signed(it.chg))}</span></a></li>`;
    }).join("")}</ul>` : `<p class="al-empty">${esc(T("行情加载中或暂时没有数据", "Market data loading or unavailable"))}</p>`;
    body.innerHTML = sec(T("🎯 自选目标触发", "🎯 Watchlist Target Hits"), h1) + sec(T("📅 未来 7 天重磅日程", "📅 Upcoming Catalysts (7d)"), h2) + sec(T("⚡ 今日显著异动", "⚡ Top Market Movers"), h3);
  };
  const placeAlerts = () => {
    if (!alertOpen()) return;
    const r = (ticker.classList.contains("is-collapsed") ? alertBtn : ticker).getBoundingClientRect();
    alertEl.style.top = Math.max(8, Math.round(r.bottom + 6)) + "px";
  };
  const buildAlerts = () => {
    alertEl = document.createElement("div");
    alertEl.className = "al-panel";
    alertEl.id = "alertPanel";
    alertEl.hidden = true;
    alertEl.setAttribute("role", "dialog");
    alertEl.setAttribute("aria-labelledby", "alertTitle");
    alertEl.innerHTML =
      `<div class="al-head"><h2 id="alertTitle">${GEP.icon("bell")}${esc(T("提醒中心", "Alert center"))}</h2>` +
        `<button type="button" class="kbd-x" id="alertCloseBtn" aria-label="${esc(T("关闭", "Close"))}">✕</button></div>` +
      `<div class="al-body"><p class="al-empty">${esc(T("加载中…", "Loading…"))}</p></div>`;
    document.body.appendChild(alertEl);
    alertEl.querySelector("#alertCloseBtn").addEventListener("click", () => closeAlerts(true));
    document.addEventListener("mousedown", e => {
      if (alertOpen() && !alertEl.contains(e.target) && !alertBtn.contains(e.target)) closeAlerts(false);
    });
    window.addEventListener("resize", placeAlerts, { passive: true });
    window.addEventListener("scroll", placeAlerts, { passive: true });
  };
  function openAlerts() {
    if (!alertEl) buildAlerts();
    alertEl.hidden = false;
    alertBtn.setAttribute("aria-expanded", "true");
    placeAlerts();
    renderAlerts();
    alertEl.querySelector("#alertCloseBtn").focus();
    refreshAlerts().then(() => { if (alertOpen()) renderAlerts(); });
  }
  function closeAlerts(refocus) {
    if (!alertOpen()) return;
    alertEl.hidden = true;
    alertBtn.setAttribute("aria-expanded", "false");
    if (refocus) { try { alertBtn.focus(); } catch (e) {} }
  }
  alertBtn.addEventListener("click", () => { if (alertOpen()) closeAlerts(true); else openAlerts(); });

  // ---------- 搜索框（⌘K / Ctrl+K / "/"）：页面、股票、各区、汇率、新闻、快捷操作 ----------
  const STOCK_NAMES = {
    "^GSPC": ["标普500", "S&P 500"], "^IXIC": ["纳斯达克", "NASDAQ"], "^DJI": ["道琼斯", "Dow Jones"], "000001.SS": ["上证指数", "SSE Composite"],
    "399001.SZ": ["深证成指", "SZSE Component"], "000300.SS": ["沪深300", "CSI 300"], "399006.SZ": ["创业板指", "ChiNext"], "^HSI": ["恒生指数", "Hang Seng"],
    "HSTECH.HK": ["恒生科技", "Hang Seng Tech"], "^HSCE": ["国企指数", "HS China Enterprises"], "^N225": ["日经225", "Nikkei 225"], "^KS11": ["韩国综合", "KOSPI"],
    "^STOXX50E": ["欧洲斯托克50", "Euro Stoxx 50"], "^GDAXI": ["德国DAX", "DAX"], "^FCHI": ["法国CAC40", "CAC 40"]
  };
  const FX_PAIRS = [["AUDCNY", "澳元 → 人民币", "AUD → CNY"], ["AUDUSD", "澳元 → 美元", "AUD → USD"], ["USDCNY", "美元 → 人民币", "USD → CNY"],
    ["EURUSD", "欧元 → 美元", "EUR → USD"], ["EURAUD", "欧元 → 澳元", "EUR → AUD"]];
  let cmdData = null, cmdLoading = null, cmdEl = null, cmdInput = null, cmdList = null, cmdItems = [], cmdSel = 0, cmdPrevFocus = null;

  const loadCmdData = () => cmdLoading || (cmdLoading = Promise.all([
    getJSON("data/stocks/summary.json"), getJSON("data/suburbs/index.json"), getJSON("data/news/news.json")
  ]).then(([s, sub, news]) => { cmdData = { s, sub, news }; if (cmdEl && !cmdEl.hidden) renderCmd(); }));

  const pagesItems = () => {
    const seen = new Set(), out = [];
    (window.GEP_PAGES || []).forEach(p => {
      seen.add(p.href);
      const tool = (window.GEP_TOOLS || []).find(t => t.href === p.href);
      out.push({ g: "pages", icon: tool ? tool.icon : "arrow-right", title: T(p.label, p.label_en), sub: tool ? T(tool.name, tool.name_en) : "",
        href: p.href, keys: [p.id, p.label, p.label_en, tool && tool.name, tool && tool.name_en].join(" ") });
    });
    (window.GEP_TOOLS || []).forEach(t => {
      if (t.status !== "live" || !t.href || seen.has(t.href)) return;
      seen.add(t.href);
      out.push({ g: "pages", icon: t.icon, title: T(t.name, t.name_en), sub: "", href: t.href, keys: [t.id, t.name, t.name_en].join(" ") });
    });
    return out;
  };
  const actionItems = () => [
    { g: "actions", icon: GEP.isDark && GEP.isDark() ? "sun" : "moon", title: T("切换深色 / 浅色", "Toggle dark / light theme"), run: toggleTheme, keys: "theme dark light 深色 浅色 主题 夜间" },
    { g: "actions", icon: "swap", title: en ? "切换到中文" : "Switch to English", sub: "中文 / EN", run: () => GEP.setLang && GEP.setLang(en ? "zh" : "en"), keys: "language lang 中文 english 语言 zh en" },
    { g: "actions", icon: "candles", title: T("显示 / 收起行情条", "Toggle market ticker"), run: toggleTicker, keys: "ticker markets 行情 行情条" },
    { g: "actions", icon: "keyboard", title: T("快捷键说明 (?)", "Keyboard shortcuts (?)"), run: () => openKbd(), keys: "keyboard shortcuts hotkeys keys help 快捷键 键盘 帮助 ?" },
    { g: "actions", icon: "save", title: T("数据备份与恢复", "Backup & Restore"), sub: ".json", run: openBackup, keys: "backup restore export import json data sync 备份 恢复 导出 导入 数据 换电脑" },
    { g: "actions", icon: "bell", title: T("提醒中心", "Alert center"), run: () => openAlerts(), keys: "alerts alert bell notifications targets catalysts movers 提醒 通知 目标 日程 异动" }
  ];
  // 数据备份与恢复：首页已经加载了 assets/backup.js；别的页面按需加载（本站文件，防火墙允许）
  let backupLoading = null;
  function openBackup() {
    if (window.GEPBackup) { window.GEPBackup.open(); return; }
    if (!backupLoading) {
      backupLoading = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "assets/backup.js?v=1";
        s.addEventListener("load", resolve);
        s.addEventListener("error", () => { backupLoading = null; s.remove(); reject(new Error("load")); });
        document.head.appendChild(s);
      });
    }
    backupLoading.then(() => { if (window.GEPBackup) window.GEPBackup.open(); }).catch(() => {});
  }
  GEP.openBackup = openBackup;
  const GROUPS = { pages: ["页面", "Pages"], stocks: ["股票", "Stocks"], suburbs: ["澳洲各区", "AU suburbs"], fx: ["汇率", "FX"], news: ["新闻", "News"], actions: ["快捷操作", "Quick actions"] };

  const buildCmdItems = q => {
    const ql = q.trim().toLowerCase();
    const hit = keys => !ql || String(keys).toLowerCase().includes(ql);
    const out = [];
    out.push(...pagesItems().filter(i => hit(i.keys)));
    if (ql && cmdData && cmdData.s && cmdData.s.symbols) {
      const st = [];
      for (const [sym, v] of Object.entries(cmdData.s.symbols)) {
        const nm = STOCK_NAMES[sym] || [];
        if (!hit([sym, sym.replace(/^\^/, ""), nm[0], nm[1]].join(" "))) continue;
        const c = pct(v.c, v.p);
        st.push({ g: "stocks", icon: "candles", title: nm.length ? `${T(nm[0], nm[1])} · ${sym}` : sym,
          sub: isFinite(v.c) ? nf(v.c, 2) + (c == null ? "" : `  ${c >= 0 ? "+" : "−"}${nf(Math.abs(c), 2)}%`) : "",
          href: "stocks.html?s=" + encodeURIComponent(sym), rank: sym.toLowerCase().startsWith(ql) ? 0 : 1 });
      }
      out.push(...st.sort((a, b) => a.rank - b.rank).slice(0, 8));
    }
    if (ql && cmdData && cmdData.sub && Array.isArray(cmdData.sub.a)) {
      const regs = cmdData.sub.regions || {}, sb = [];
      for (const e of cmdData.sub.a) {
        const name = String(e[1] || "").toLowerCase(), at = name.indexOf(ql);
        if (at < 0) continue;
        const r = regs[e[2]], med = e[3] || e[4];
        sb.push({ g: "suburbs", icon: "house-chart", title: e[1],
          sub: (r ? T(r[1], r[0]) : "") + (med ? ` · A$${nf(med / 1000, 0)}k` : ""), href: "houseprices.html#area=" + encodeURIComponent(e[0]), rank: at });
      }
      out.push(...sb.sort((a, b) => a.rank - b.rank).slice(0, 8));
    }
    out.push(...FX_PAIRS.filter(p => hit(p.join(" ") + " fx 汇率")).map(p => ({ g: "fx", icon: "swap", title: T(p[1], p[2]), sub: p[0], href: "fx.html?pair=" + p[0] })));
    if (ql && cmdData && cmdData.news && Array.isArray(cmdData.news.items)) {
      out.push(...cmdData.news.items.filter(n => n && n.title && hit(n.title + " " + (n.topic || ""))).slice(0, 5).map(n => {
        const ext = /^https:\/\//.test(n.url || "");
        return { g: "news", icon: "news", title: n.title, sub: n.d ? GEP.fmt ? GEP.fmt.day(n.d) : n.d : "", href: ext ? n.url : "news.html", ext };
      }));
    }
    out.push(...actionItems().filter(i => hit(i.keys + " " + i.title)));
    return out;
  };

  const renderCmd = () => {
    if (!cmdEl) return;
    cmdItems = buildCmdItems(cmdInput.value);
    if (cmdSel >= cmdItems.length) cmdSel = Math.max(0, cmdItems.length - 1);
    if (!cmdItems.length) {
      cmdList.innerHTML = `<div class="cmdk-empty">${cmdData ? T("没有找到", "No results") : T("加载中…", "Loading…")}</div>`;
      cmdInput.removeAttribute("aria-activedescendant");
      return;
    }
    let html = "", g = "";
    cmdItems.forEach((it, i) => {
      if (it.g !== g) { g = it.g; html += `<div class="cmdk-group" role="presentation">${esc(T(GROUPS[g][0], GROUPS[g][1]))}</div>`; }
      const inner = GEP.icon(it.icon || "arrow-right") + `<span class="ci-main">${esc(it.title)}</span>` + (it.sub ? `<span class="ci-sub">${esc(it.sub)}</span>` : "");
      const attrs = `class="cmdk-item" role="option" id="cmdk-i-${i}" data-i="${i}" aria-selected="${i === cmdSel}"`;
      html += it.href ? `<a ${attrs} href="${esc(it.href)}"${it.ext ? ' target="_blank" rel="noopener noreferrer"' : ""} tabindex="-1">${inner}</a>`
                      : `<div ${attrs}>${inner}</div>`;
    });
    cmdList.innerHTML = html;
    cmdInput.setAttribute("aria-activedescendant", "cmdk-i-" + cmdSel);
  };
  const selectCmd = i => {
    if (!cmdItems.length) return;
    cmdSel = (i + cmdItems.length) % cmdItems.length;
    cmdList.querySelectorAll('.cmdk-item[aria-selected="true"]').forEach(el => el.setAttribute("aria-selected", "false"));
    const el = cmdList.querySelector(`#cmdk-i-${cmdSel}`);
    if (el) { el.setAttribute("aria-selected", "true"); el.scrollIntoView({ block: "nearest" }); }
    cmdInput.setAttribute("aria-activedescendant", "cmdk-i-" + cmdSel);
  };
  const runCmd = (i, newTab) => {
    const it = cmdItems[i];
    if (!it) return;
    closeCmd();
    if (it.run) it.run();
    else if (it.ext || newTab) window.open(it.href, "_blank", "noopener");
    else location.href = it.href;
  };

  const buildCmd = () => {
    cmdEl = document.createElement("div");
    cmdEl.className = "cmdk-backdrop";
    cmdEl.hidden = true;
    cmdEl.innerHTML =
      `<div class="cmdk-modal" role="dialog" aria-modal="true" aria-label="${T("搜索", "Search")}">` +
        `<div class="cmdk-head">${GEP.icon("search")}<input type="text" id="cmdkInput" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="cmdkList" ` +
          `placeholder="${T("搜索页面、股票、澳洲各区、汇率、新闻…", "Search pages, stocks, suburbs, FX, news…")}"><span class="cmdk-kbd">Esc</span></div>` +
        `<div class="cmdk-list" id="cmdkList" role="listbox"></div>` +
        `<div class="cmdk-foot"><span><span class="cmdk-kbd">↑</span> <span class="cmdk-kbd">↓</span> ${T("选择", "Navigate")}</span>` +
          `<span><span class="cmdk-kbd">↵</span> ${T("打开", "Open")}</span><span><span class="cmdk-kbd">Esc</span> ${T("关闭", "Close")}</span></div>` +
      `</div>`;
    document.body.appendChild(cmdEl);
    cmdInput = cmdEl.querySelector("input");
    cmdList = cmdEl.querySelector(".cmdk-list");
    cmdEl.addEventListener("mousedown", e => { if (e.target === cmdEl) closeCmd(); });
    cmdInput.addEventListener("input", () => { cmdSel = 0; renderCmd(); });
    cmdInput.addEventListener("keydown", e => {
      if (e.key === "ArrowDown") { e.preventDefault(); selectCmd(cmdSel + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); selectCmd(cmdSel - 1); }
      else if (e.key === "Enter") { e.preventDefault(); runCmd(cmdSel, e.metaKey || e.ctrlKey); }
      else if (e.key === "Escape") { e.preventDefault(); closeCmd(); }
      else if (e.key === "Tab") e.preventDefault();   // 焦点留在搜索框里
    });
    cmdList.addEventListener("mousemove", e => { const el = e.target.closest(".cmdk-item"); if (el && +el.dataset.i !== cmdSel) selectCmd(+el.dataset.i); });
    cmdList.addEventListener("click", e => {
      const el = e.target.closest(".cmdk-item");
      if (!el) return;
      const it = cmdItems[+el.dataset.i];
      if (it && it.href && (e.metaKey || e.ctrlKey || e.shiftKey || it.ext)) { closeCmd(); return; }   // 让浏览器自己开新标签页
      e.preventDefault();
      runCmd(+el.dataset.i);
    });
  };
  const openCmd = () => {
    if (!cmdEl) buildCmd();
    if (!cmdEl.hidden) return;
    closeAlerts(false);
    cmdPrevFocus = document.activeElement;
    cmdEl.hidden = false;
    cmdInput.value = "";
    cmdSel = 0;
    renderCmd();
    cmdInput.focus();
    loadCmdData();
  };
  const closeCmd = () => {
    if (!cmdEl || cmdEl.hidden) return;
    cmdEl.hidden = true;
    if (cmdPrevFocus && cmdPrevFocus.focus) { try { cmdPrevFocus.focus(); } catch (e) {} }
  };
  GEP.openSearch = openCmd;
  header.querySelector("#cmdkBtn").addEventListener("click", openCmd);

  // ---------- 快捷键说明（? 打开，Esc 或点背景关闭） ----------
  let kbdEl = null, kbdPrevFocus = null;
  const KBD_ROWS = () => [
    [["⌘K", "/"], T("全站搜索", "Global search")],
    [["T"], T("切换深色 / 浅色", "Toggle dark / light theme")],
    [["B"], T("今日早报（首页）", "Daily brief (home page)")],
    [["?"], T("快捷键说明", "Keyboard shortcuts")],
    [["Esc"], T("关闭弹窗", "Close dialog")]
  ];
  const buildKbd = () => {
    kbdEl = document.createElement("div");
    kbdEl.className = "kbd-backdrop";
    kbdEl.id = "kbdBackdrop";
    kbdEl.hidden = true;
    const or = `<span>${esc(T("或", "or"))}</span>`;
    kbdEl.innerHTML =
      `<div class="kbd-modal" id="kbdModal" role="dialog" aria-modal="true" aria-labelledby="kbdTitle">` +
        `<div class="kbd-head"><h2 id="kbdTitle">${esc(T("⌨️ 快捷键", "⌨️ Keyboard shortcuts"))}</h2>` +
          `<button type="button" class="kbd-x" id="kbdCloseBtn" aria-label="${esc(T("关闭", "Close"))}">✕</button></div>` +
        `<ul class="kbd-list">${KBD_ROWS().map(([keys, desc]) =>
          `<li><span class="kbd-desc">${esc(desc)}</span><span class="kbd-keys">${keys.map(k => `<kbd class="cmdk-kbd">${esc(k)}</kbd>`).join(or)}</span></li>`).join("")}</ul>` +
        `<p class="kbd-foot">${esc(T("在输入框里打字时快捷键不起作用。Windows 上 ⌘K 是 Ctrl+K。", "Shortcuts are off while typing in a text box. On Windows, ⌘K is Ctrl+K."))}</p>` +
      `</div>`;
    document.body.appendChild(kbdEl);
    kbdEl.addEventListener("mousedown", e => { if (e.target === kbdEl) closeKbd(); });
    kbdEl.querySelector("#kbdCloseBtn").addEventListener("click", () => closeKbd());
  };
  const kbdOpen = () => !!(kbdEl && !kbdEl.hidden);
  const openKbd = () => {
    if (!kbdEl) buildKbd();
    if (!kbdEl.hidden) return;
    closeCmd();
    kbdPrevFocus = document.activeElement;
    kbdEl.hidden = false;
    document.body.classList.add("kbd-open");
    kbdEl.querySelector("#kbdCloseBtn").focus();
  };
  const closeKbd = () => {
    if (!kbdOpen()) return;
    kbdEl.hidden = true;
    document.body.classList.remove("kbd-open");
    if (kbdPrevFocus && kbdPrevFocus.focus) { try { kbdPrevFocus.focus(); } catch (e) {} }
  };
  GEP.openShortcuts = openKbd;
  const isTyping = t => { const tag = t && t.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!(t && t.isContentEditable); };
  // 有没有弹窗开着（搜索框、今日早报、快捷键说明）
  const anyModalOpen = () => !!document.querySelector(".cmdk-backdrop:not([hidden]), .brief-backdrop:not([hidden]), .kbd-backdrop:not([hidden]), .bak-backdrop:not([hidden])");

  document.addEventListener("keydown", e => {
    if (alertOpen() && e.key === "Escape") { e.preventDefault(); closeAlerts(true); return; }
    if (kbdOpen()) {
      if (e.key === "Escape") { e.preventDefault(); closeKbd(); return; }
      if (e.key === "Tab") { e.preventDefault(); return; }   // 焦点留在弹窗里（只有一个关闭按钮）
      if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); closeKbd(); return; }
      if (!((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === "k" || e.key === "K"))) return;
      closeKbd();
    }
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      if (cmdEl && !cmdEl.hidden) closeCmd(); else openCmd();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
    if (e.key === "/") {
      if (anyModalOpen()) return;
      e.preventDefault();
      openCmd();
    } else if (e.key === "?") {
      if (anyModalOpen()) return;
      e.preventDefault();
      openKbd();
    } else if ((e.key === "t" || e.key === "T") && !e.repeat) {
      if (anyModalOpen()) return;
      e.preventDefault();
      toggleTheme();
    }
  });
})();
