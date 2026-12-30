// ============================================================
//  常量
// ============================================================
const GRAMS_PER_OZ = 31.1034768;      // 1 金衡盎司 = 多少克
const LITRES_PER_BBL = 158.987294928; // 1 桶 = 多少升
const CUR = {
  USD: { name: "美元", name_en: "US dollars", sym: "US$" }, AUD: { name: "澳元", name_en: "Australian dollars", sym: "A$" },
  CNY: { name: "人民币", name_en: "Chinese yuan", sym: "¥" }, EUR: { name: "欧元", name_en: "euros", sym: "€" }
};
const ITEMS = {
  gold:  { name: T("黄金", "Gold"), color: "--series-4", kind: "gold" },
  brent: { name: T("布伦特原油", "Brent crude"), color: "--series-1", kind: "oil" },
  wti:   { name: T("WTI 原油", "WTI crude"), color: "--series-2", kind: "oil" }
};

// ============================================================
//  数据
// ============================================================
// series[品种] = { monthly: [{ p: "2026-10", x, v }], daily: [{ p: "2026-11-12", x, v }] }，v 是美元价格
const series = { gold: { monthly: [], daily: [] }, brent: { monthly: [], daily: [] }, wti: { monthly: [], daily: [] } };
const fxDaily = { dates: [], AUD: [], CNY: [], EUR: [] };   // 按日期排好序，方便查"当天或之前最近一天"
const fxMonthly = {};                                       // fxMonthly["2026-10"] = { AUD, CNY, EUR }
const usCpi = [];                                           // [{ p: "2026-Q3", x, v }] 美国季度 CPI 指数（1913 起）
let events = [];
const state = { currency: "USD", goldUnit: "oz", oilUnit: "bbl", years: 5, log: false, real: false, ma: false, events: true };
const charts = {};

async function readCsv(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(T("无法读取 ", "Could not load ") + path);
  const lines = (await res.text()).trim().split(/\r?\n/);
  return lines.slice(1).map(l => l.split(","));
}

// 把 "1975"、"2002-Q1"、"2015-03"、"2026-11-12" 这样的时间变成一个数，方便画在同一条时间轴上
function periodX(p) {
  const y = Number(p.slice(0, 4));
  if (p.length === 4) return y + 0.5;
  if (p[5] === "Q") return y + (Number(p[6]) - 0.5) / 4;
  if (p.length === 7) return y + (Number(p.slice(5)) - 0.5) / 12;
  const d = new Date(p + "T00:00:00Z");
  const start = Date.UTC(y, 0, 1), end = Date.UTC(y + 1, 0, 1);
  return y + (d - start + 43200000) / (end - start);
}
const periodLabel = p => GEP.fmt.period(p);   // 2026 年 10 月 / Oct 2026（assets/i18n.js）
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function loadData() {
  const num = v => (v === "" || v == null ? null : Number(v));
  for (const [m, gold, brent, wti] of await readCsv("data/commodities/monthly.csv")) {
    const x = periodX(m);
    if (num(gold) != null) series.gold.monthly.push({ p: m, x, v: num(gold) });
    if (num(brent) != null) series.brent.monthly.push({ p: m, x, v: num(brent) });
    if (num(wti) != null) series.wti.monthly.push({ p: m, x, v: num(wti) });
  }
  for (const [d, brent, wti] of await readCsv("data/commodities/oil_daily.csv")) {
    const x = periodX(d);
    if (num(brent) != null) series.brent.daily.push({ p: d, x, v: num(brent) });
    if (num(wti) != null) series.wti.daily.push({ p: d, x, v: num(wti) });
  }
  for (const [d, gold] of await readCsv("data/commodities/gold_daily.csv")) {
    if (num(gold) != null) series.gold.daily.push({ p: d, x: periodX(d), v: num(gold) });
  }
  for (const [d, aud, cny, eur] of await readCsv("data/commodities/fx_daily.csv")) {
    fxDaily.dates.push(d); fxDaily.AUD.push(num(aud)); fxDaily.CNY.push(num(cny)); fxDaily.EUR.push(num(eur));
  }
  for (const [m, aud, cny, eur] of await readCsv("data/commodities/fx_monthly.csv")) {
    fxMonthly[m] = { AUD: num(aud), CNY: num(cny), EUR: num(eur) };
  }
  try {
    for (const [cc, p, idx] of await readCsv("data/longrun/cpi.csv")) {
      const v = num(idx);
      if (cc === "US" && v != null && v > 0) usCpi.push({ p, x: periodX(p), v });
    }
    usCpi.sort((a, b) => a.x - b.x);
  } catch (e) {}
  try {
    const res = await fetch("data/longrun/events.json", { cache: "no-store" });
    if (res.ok) events = (await res.json()).map(e => ({ ...e, title: T(e.title, e.title_en), note: T(e.note, e.note_en), x: periodX(e.date) }))
      .sort((a, b) => a.x - b.x).map((e, i) => ({ ...e, n: i + 1 }));
  } catch (e) {}
  try {
    const t = await fetch("data/last_checked.txt", { cache: "no-store" });
    const d = t.ok ? new Date((await t.text()).trim()) : null;
    if (d && !isNaN(d)) document.getElementById("lastChecked").textContent =
      d.toLocaleString(GEP.en ? "en-AU" : "zh-CN", { timeZone: "Australia/Perth" }) + T("（珀斯时间）", " (Perth time)");
  } catch (e) {}
}

// ============================================================
//  换算：货币和单位
// ============================================================
const last = arr => arr[arr.length - 1];
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const monthKeys = () => Object.keys(fxMonthly).sort();

// 1 美元兑多少所选货币。每日价格用当天（或之前最近一天）的欧洲央行汇率，月平均价用当月 BIS 平均汇率；缺数据时返回 null
function fxRate(cur, p) {
  if (cur === "USD") return 1;
  if (p.length === 10) {
    let lo = 0, hi = fxDaily.dates.length - 1, idx = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (fxDaily.dates[mid] <= p) { idx = mid; lo = mid + 1; } else hi = mid - 1; }
    for (let i = idx; i >= 0 && i > idx - 10; i--) if (fxDaily[cur][i] != null) return fxDaily[cur][i];
    p = p.slice(0, 7);   // 欧洲央行没有这一天（如 2005 年以前的人民币），改用当月平均汇率
  }
  const m = fxMonthly[p];
  if (m && m[cur] != null) return m[cur];
  const keys = monthKeys();
  if (p > last(keys)) { for (let i = keys.length - 1; i >= 0; i--) if (fxMonthly[keys[i]][cur] != null) return fxMonthly[keys[i]][cur]; }
  return null;
}
const unitFactor = kind => kind === "gold"
  ? (state.goldUnit === "g" ? 1 / GRAMS_PER_OZ : 1)
  : (state.oilUnit === "l" ? 1 / LITRES_PER_BBL : 1);
const unitName = kind => kind === "gold" ? (state.goldUnit === "g" ? T("克", "g") : T("盎司", "oz")) : (state.oilUnit === "l" ? T("升", "L") : T("桶", "bbl"));
// 美国季度 CPI 线性插值；超过最新季度则沿用最新值
function cpiAt(x) {
  if (!usCpi.length) return null;
  if (x <= usCpi[0].x) return usCpi[0].v;
  if (x >= last(usCpi).x) return last(usCpi).v;
  let lo = 0, hi = usCpi.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (usCpi[mid].x <= x) lo = mid; else hi = mid;
  }
  const a = usCpi[lo], b = usCpi[hi];
  return a.v + (b.v - a.v) * (x - a.x) / (b.x - a.x);
}
// 按最新美国 CPI 季度把历史美元价折算成今天的购买力
function deflateUsd(o) {
  if (!state.real || !usCpi.length) return o.v;
  const c = cpiAt(o.x);
  return c ? o.v * (last(usCpi).v / c) : o.v;
}
function quant(arr, q) {
  if (!arr.length) return null;
  const s = arr.slice().sort((a, b) => a - b), p = (s.length - 1) * q, i = Math.floor(p);
  return i + 1 < s.length ? s[i] + (s[i + 1] - s[i]) * (p - i) : s[i];
}
function pctRank(arr, val) {
  if (!arr.length || val == null || !isFinite(val)) return null;
  let le = 0;
  for (let i = 0; i < arr.length; i++) if (arr[i] <= val) le++;
  return le / arr.length * 100;
}
function movingAvg(pts, win) {
  const out = [];
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    sum += pts[i].y;
    if (i >= win) sum -= pts[i - win].y;
    if (i >= win - 1) out.push({ x: pts[i].x, p: pts[i].p, y: sum / win });
  }
  return out;
}
// 把一个美元价格换成所选货币和单位（可选扣除美国通胀）；换不了时返回 null
function convert(kind, o, cur = state.currency, useReal = state.real) {
  const r = fxRate(cur, o.p);
  if (r == null) return null;
  const usd = useReal && usCpi.length ? o.v * (last(usCpi).v / (cpiAt(o.x) || last(usCpi).v)) : o.v;
  return usd * r * unitFactor(kind);
}
function fmtMoney(v, cur = state.currency) {
  if (v == null || !isFinite(v)) return "—";
  const a = Math.abs(v), digits = a >= 1000 ? 0 : a >= 10 ? 2 : 3;
  return (v < 0 ? "−" : "") + CUR[cur].sym + a.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function pct(p) {
  if (p == null || !isFinite(p)) return "—";
  const arrow = p > 0 ? "▲" : p < 0 ? "▼" : "";
  return (arrow + " " + (p > 0 ? "+" : "") + p.toFixed(1) + "%").trim();
}

// 某个品种的时间序列：
// 只看最近几年（≤5 年）时，有每日数据的地方用每日数据；看更长时间时用月平均价。
// 世界银行月度数据还没覆盖到的最近几周，接上每日数据。
function itemSeries(item, startX) {
  const { monthly, daily } = series[item];
  const lastMonthX = monthly.length ? last(monthly).x + 1 / 24 : -Infinity;
  const useDaily = state.years > 0 && state.years <= 5;
  let pts;
  if (useDaily && daily.length) {
    const firstDailyX = daily[0].x;
    pts = monthly.filter(o => o.x < firstDailyX).concat(daily);
  } else {
    pts = monthly.concat(daily.filter(o => o.x > lastMonthX));
  }
  return pts.filter(o => o.x >= startX);
}

// 最新的价格，以及大约 1 个月前、1 年前的价格（用于算涨跌幅）
function latestInfo(item) {
  const { monthly, daily } = series[item];
  const all = monthly.concat(daily.filter(o => !monthly.length || o.x > last(monthly).x)).sort((a, b) => a.x - b.x);
  const now = daily.length && (!monthly.length || last(daily).x > last(monthly).x) ? last(daily) : last(monthly);
  const near = targetX => {   // 离目标时间最近的一个点（优先每日数据，没有就用月平均）
    const pool = daily.length && daily[0].x <= targetX + 0.02 ? daily : all;
    return pool.reduce((best, o) => Math.abs(o.x - targetX) < Math.abs(best.x - targetX) ? o : best, pool[0]);
  };
  return { now, monthAgo: near(now.x - 1 / 12), yearAgo: near(now.x - 1) };
}

// ============================================================
//  顶部数字和表格
// ============================================================
function renderTiles() {
  document.getElementById("tiles").innerHTML = Object.keys(ITEMS).map(item => {
    const it = ITEMS[item], info = latestInfo(item);
    const now = convert(it.kind, info.now), m = convert(it.kind, info.monthAgo), y = convert(it.kind, info.yearAgo);
    const ch = (a, b) => (a == null || b == null) ? null : (a / b - 1) * 100;
    return `<div class="card tile">
      <div class="label"><i style="background:var(${it.color})"></i>${it.name}</div>
      <div class="value">${fmtMoney(now)}<span class="unit">/ ${unitName(it.kind)}</span></div>
      <div class="when">${periodLabel(info.now.p)}${info.now.p.length === 7 ? T("（月平均）", " (monthly average)") : ""}</div>
      <div class="deltas">
        <span>${T("约 1 个月", "~1 month")} <b>${pct(ch(now, m))}</b></span>
        <span>${T("约 1 年", "~1 year")} <b>${pct(ch(now, y))}</b></span>
      </div>
    </div>`;
  }).join("");

  const g = latestInfo("gold").now, b = latestInfo("brent").now;
  document.getElementById("latest").textContent =
    T("最新：黄金 " + periodLabel(g.p) + "，原油 " + periodLabel(b.p) + " · 涨跌幅按所选货币计算",
      "Latest: gold " + periodLabel(g.p) + ", oil " + periodLabel(b.p) + " · changes are in the selected currency");
}

function renderTable() {
  const rows = [
    ["gold", ITEMS.gold.name, "oz"], ["gold", ITEMS.gold.name, "g"],
    ["brent", ITEMS.brent.name, "bbl"], ["brent", ITEMS.brent.name, "l"],
    ["wti", ITEMS.wti.name, "bbl"], ["wti", ITEMS.wti.name, "l"]
  ];
  const unitText = GEP.en ? { oz: "per ounce", g: "per gram", bbl: "per barrel", l: "per litre" } : { oz: "每盎司", g: "每克", bbl: "每桶", l: "每升" };
  const saved = { goldUnit: state.goldUnit, oilUnit: state.oilUnit };
  document.getElementById("priceTable").innerHTML = rows.map(([item, name, unit]) => {
    const it = ITEMS[item];
    if (it.kind === "gold") state.goldUnit = unit; else state.oilUnit = unit;
    const o = latestInfo(item).now;
    const cells = Object.keys(CUR).map(c =>
      `<td class="${c === state.currency ? "sel" : ""}">${fmtMoney(convert(it.kind, o, c, false), c)}</td>`).join("");
    Object.assign(state, saved);
    return `<tr><td>${name}<span class="name-sub">${unitText[unit]}</span></td>${cells}</tr>`;
  }).join("");
  document.querySelectorAll("thead th[data-cur]").forEach(th => th.classList.toggle("sel", th.dataset.cur === state.currency));
  const g = latestInfo("gold").now, b = latestInfo("brent").now;
  document.getElementById("tableHint").textContent =
    T("黄金 " + periodLabel(g.p) + "、原油 " + periodLabel(b.p) + " 的国际价格，按当天汇率折算。灰底是当前选择的货币",
      "International prices for gold (" + periodLabel(g.p) + ") and oil (" + periodLabel(b.p) + "), converted at that day's exchange rate. The shaded column is the selected currency.");
}

// 回撤、1/3/5/10 年年化收益与 1960 年起历史分位（按当前货币，勾了「扣除美国通胀」则同步扣通胀）
function renderPerf() {
  const tbody = document.getElementById("perfTable");
  if (!tbody) return;
  const cur = state.currency;
  const fmtChg = p => {
    if (p == null || !isFinite(p)) return "—";
    const cls = p > 0.05 ? "up" : p < -0.05 ? "down" : "";
    return `<span class="${cls}" style="color:var(${cls === "up" ? "--up" : cls === "down" ? "--down" : "--ink-2"})">${(p > 0 ? "+" : "") + p.toFixed(1)}%</span>`;
  };
  tbody.innerHTML = Object.keys(ITEMS).map(item => {
    const it = ITEMS[item];
    const mPts = series[item].monthly;
    const dPts = series[item].daily;
    const allRaw = mPts.concat(dPts.filter(o => !mPts.length || o.x > last(mPts).x)).sort((a, b) => a.x - b.x);
    const vals = allRaw.map(o => ({ x: o.x, p: o.p, y: convert(it.kind, o, cur, state.real) })).filter(o => o.y != null && o.y > 0);
    if (!vals.length) return `<tr><td>${it.name}</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>`;
    const curPt = last(vals);
    let ath = curPt;
    for (const o of vals) if (o.y > ath.y) ath = o;
    const dd = (curPt.y / ath.y - 1) * 100;
    const cagr = yrs => {
      const targetX = curPt.x - yrs;
      if (vals[0].x > targetX + 0.2) return null;
      const base = vals.reduce((best, o) => Math.abs(o.x - targetX) < Math.abs(best.x - targetX) ? o : best, vals[0]);
      const span = curPt.x - base.x;
      if (span < yrs * 0.8 || base.y <= 0) return null;
      return yrs === 1 ? (curPt.y / base.y - 1) * 100 : (Math.pow(curPt.y / base.y, 1 / span) - 1) * 100;
    };
    const histVals = mPts.map(o => convert(it.kind, o, cur, state.real)).filter(v => v != null);
    const rk = pctRank(histVals, curPt.y);
    return `<tr><td>${it.name}</td><td title="${esc(T("高点：", "Peak: ") + periodLabel(ath.p))}">${fmtChg(dd)}</td><td>${fmtChg(cagr(1))}</td><td>${fmtChg(cagr(3))}</td><td>${fmtChg(cagr(5))}</td><td>${fmtChg(cagr(10))}</td><td>${rk == null ? "—" : Math.round(rk) + "%"}</td></tr>`;
  }).join("");
  const hint = document.getElementById("perfHint");
  if (hint) {
    const mode = state.real && usCpi.length
      ? T("已按美国 CPI（截至 " + periodLabel(last(usCpi).p) + "）扣除通胀，折算为" + T(CUR[cur].name, CUR[cur].name_en), "Inflation-adjusted via US CPI (to " + periodLabel(last(usCpi).p) + "), shown in " + CUR[cur].name_en)
      : T("名义价格（未扣通胀），按" + CUR[cur].name + "计算", "Nominal prices in " + CUR[cur].name_en);
    hint.textContent = mode + T(" · 悬停「距高点回撤」可看历史高点时间；历史分位基于 1960 年起月度数据。", " · Hover 'From ATH' for the peak date; percentile uses monthly history since 1960.");
  }
}

// ============================================================
//  历史事件标记（和房价页一样，读同一份 data/longrun/events.json）
// ============================================================
const eventWhen = e => periodLabel(e.date) + (e.end === "ongoing" ? T("起（持续中）", " – ongoing") : e.end ? " – " + periodLabel(e.end) : "");
const visibleEvents = () => state.events ? events : [];

const eventPlugin = {
  id: "historyEvents",
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: a, scales: { x } } = chart;
    ctx.save();
    ctx.fillStyle = css("--event-band");
    visibleEvents().forEach(e => {
      if (!e.end) return;
      const x1 = Math.max(a.left, x.getPixelForValue(e.x));
      const x2 = e.end === "ongoing" ? a.right : Math.min(a.right, x.getPixelForValue(periodX(e.end)));
      if (x2 > x1) ctx.fillRect(x1, a.top, x2 - x1, a.bottom - a.top);
    });
    ctx.strokeStyle = css("--event-line");
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    visibleEvents().forEach(e => {
      const px = Math.round(x.getPixelForValue(e.x)) + 0.5;
      if (px < a.left || px > a.right) return;
      ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke();
    });
    ctx.restore();
  },
  afterRender(chart) {
    const box = chart.canvas.parentNode;
    let layer = box.querySelector(".ev-layer");
    if (!layer) { layer = document.createElement("div"); layer.className = "ev-layer"; box.appendChild(layer); }
    const { ctx, chartArea: a, scales: { x } } = chart;
    ctx.save();
    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    const labelOf = list => list.length === 1 ? String(list[0].n) : list[0].n + "–" + last(list).n;
    const widthOf = list => Math.max(20, Math.ceil(ctx.measureText(labelOf(list)).width) + 12);
    // 标记排成上下两排，从右往左摆；放不下时可往左偏一点（最多 24 像素），再放不下才合并（如"10–12"）
    const MAX_SHIFT = 24;
    const boxWidth = box.clientWidth;
    const groups = [];
    const rowLeft = [Infinity, Infinity];
    visibleEvents().slice().reverse().forEach(e => {
      const px = x.getPixelForValue(e.x);
      if (px < a.left - 1 || px > a.right + 1) return;
      const w = widthOf([e]);
      const ideal = Math.min(px + w / 2, boxWidth - 2);
      const options = [0, 1].map(r => ({ row: r, right: Math.min(ideal, rowLeft[r] - 2) }))
        .filter(o => ideal - o.right <= MAX_SHIFT && o.right - w >= 2)
        .sort((p, q) => q.right - p.right);
      if (options.length) {
        const { row, right } = options[0];
        groups.unshift({ list: [e], right, row });
        rowLeft[row] = right - w;
      } else if (groups.length) {
        const g = groups[0];
        g.list.unshift(e);
        rowLeft[g.row] = g.right - widthOf(g.list);
      } else {
        const right = Math.max(w + 2, ideal);
        groups.unshift({ list: [e], right, row: 0 });
        rowLeft[0] = right - w;
      }
    });
    groups.forEach(g => { g.w = widthOf(g.list); g.left = Math.max(2, g.right - g.w); });
    ctx.restore();
    const key = groups.map(g => labelOf(g.list) + "@" + Math.round(g.left) + "r" + g.row).join("|") + "#" + Math.round(a.top) + "w" + boxWidth;
    if (layer.dataset.key === key) return;
    layer.dataset.key = key;
    const popWidth = Math.min(260, boxWidth - 8);
    layer.innerHTML = groups.map(g => {
      const text = labelOf(g.list), left = g.left;
      const wanted = left + g.w / 2 > boxWidth / 2 ? left + g.w - popWidth : left;
      const popLeft = Math.max(4, Math.min(boxWidth - popWidth - 4, wanted)) - left;
      const pop = g.list.map(e => `<p><b>${e.n}. ${esc(eventWhen(e))} · ${esc(e.title)}</b><br>${esc(e.note)}</p>`).join("");
      return `<button type="button" class="ev-badge" style="left:${left.toFixed(1)}px;width:${g.w}px;top:${(a.top - 24 - g.row * 23).toFixed(1)}px"` +
             ` aria-label="${esc(T("历史事件", "Historical event"))} ${esc(text)}">${esc(text)}<span class="ev-pop" style="left:${popLeft.toFixed(1)}px;width:${popWidth}px">${pop}</span></button>`;
    }).join("");
  }
};

// 鼠标提示：每条线各找离鼠标最近的一个点（各条线的数据频率不同）
if (window.Chart) {
Chart.Interaction.modes.perDataset = function (chart, e, options, useFinalPosition) {
  const pos = Chart.helpers.getRelativePosition(e, chart);
  const items = [];
  chart.getSortedVisibleDatasetMetas().forEach(meta => {
    let best = null, bestDist = Infinity;
    meta.data.forEach((element, index) => {
      const dist = Math.abs(element.getProps(["x"], useFinalPosition).x - pos.x);
      if (dist < bestDist) { bestDist = dist; best = { element, datasetIndex: meta.index, index }; }
    });
    if (best && bestDist < 30) items.push(best);
  });
  return items;
};
}

// ============================================================
//  画图（横轴是连续的时间，月度和每日数据可以画在同一张图上）
// ============================================================
function timeChart(canvasId, sets, opt) {
  if (!window.Chart) return;
  const xs = sets.flatMap(s => s.points.map(o => o.x));
  let endX = xs.length ? Math.max(...xs) + 0.02 : opt.start + 1;
  const showEvents = state.events && visibleEvents().some(e => e.x >= opt.start);
  if (showEvents) visibleEvents().forEach(e => { if (e.x <= endX + 0.5) endX = Math.max(endX, e.x + 0.05); });
  const span = endX - opt.start;
  const yearStep = span > 40 ? 10 : span > 20 ? 5 : span > 10 ? 2 : 1;
  const niceLogTick = v => {
    const lead = v / Math.pow(10, Math.floor(Math.log10(v) + 1e-9));
    return [1, 2, 5].some(k => Math.abs(lead - k) < 1e-6);
  };
  // 一年以内：横轴按月份写，例如"26年3月"
  const tickLabel = v => {
    if (span <= 2) {
      const totalMonths = Math.round(v * 12);
      if (Math.abs(v * 12 - totalMonths) >= 1e-6) return "";
      const y = Math.floor(totalMonths / 12), m = ((totalMonths % 12) + 12) % 12;
      return T(String(y).slice(2) + "年" + (m + 1) + "月", GEP.fmt.monthName(m + 1) + " " + String(y).slice(2));
    }
    return Number.isInteger(v) ? String(v) : "";
  };

  const useLog = state.log && !opt.linearOnly;
  if (charts[canvasId]) charts[canvasId].destroy();
  charts[canvasId] = new Chart(document.getElementById(canvasId), {
    type: "line",
    plugins: [eventPlugin],
    data: {
      datasets: sets.map(s => ({
        label: s.label,
        data: s.points.map(o => ({ x: o.x, y: o.y, p: o.p })),
        borderColor: s.rawColor || css(s.color),
        backgroundColor: s.rawColor || css(s.color),
        borderWidth: s.width != null ? s.width : (s.points.length > 600 ? 1.5 : 2),
        borderDash: s.dash || [],
        pointRadius: 0,
        pointHoverRadius: s.ref ? 0 : 5,
        pointHoverBorderWidth: 2,
        pointHoverBorderColor: css("--surface"),
        tension: s.ref ? 0 : 0.1,
        spanGaps: true
      }))
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      parsing: false,
      layout: { padding: { top: showEvents ? 50 : 0 } },
      interaction: { mode: "perDataset", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: css("--surface"),
          titleColor: css("--ink"),
          bodyColor: css("--ink-2"),
          borderColor: css("--axis"),
          borderWidth: 1,
          padding: 10,
          boxPadding: 4,
          usePointStyle: true,
          filter: item => !sets[item.datasetIndex].ref,
          callbacks: {
            title: () => "",
            label: item => " " + item.dataset.label + T("（", " (") + periodLabel(item.raw.p) + (item.raw.p.length === 7 ? T("，月平均", ", monthly average") : "") + T("）：", "): ") + opt.value(item.raw.y)
          }
        }
      },
      scales: {
        x: {
          type: "linear", min: opt.start, max: endX,
          grid: { display: false },
          border: { color: css("--axis") },
          ticks: {
            color: css("--muted"), maxRotation: 0, includeBounds: false,
            stepSize: span <= 2 ? 1 / 12 * Math.max(1, Math.round(span * 2)) : yearStep,
            autoSkip: span <= 2,
            callback: tickLabel
          }
        },
        y: {
          type: useLog ? "logarithmic" : "linear",
          grid: { color: css("--grid") },
          border: { display: false },
          ticks: {
            color: css("--muted"), maxTicksLimit: useLog ? undefined : 6, autoSkip: !useLog,
            callback: v => (useLog && !niceLogTick(v)) ? "" : opt.axis(v)
          }
        }
      }
    }
  });
}

function startX() {
  if (!state.years) return 1960;
  const xOf = a => a && a.length ? last(a).x : 0;
  const latest = Math.max(xOf(series.brent.daily), xOf(series.gold.daily), xOf(series.gold.monthly), xOf(series.brent.monthly));
  return latest - state.years;
}

function renderCharts() {
  const start = startX();
  const cur = state.currency;
  const shortAxis = v => {
    const sym = CUR[cur].sym;
    if (Math.abs(v) >= 10000) return sym + (v / 1000).toFixed(0) + "k";
    if (Math.abs(v) >= 1000) return sym + (v / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    return sym + (Math.abs(v) < 10 ? v.toFixed(2).replace(/0$/, "") : v.toFixed(0));
  };
  const toSetFull = item => {
    const mPts = series[item].monthly, dPts = series[item].daily;
    const useDaily = state.years > 0 && state.years <= 5 && dPts.length;
    const raw = useDaily
      ? mPts.filter(o => o.x < dPts[0].x).concat(dPts)
      : mPts.concat(dPts.filter(o => !mPts.length || o.x > last(mPts).x + 1 / 24));
    const full = raw.map(o => ({ x: o.x, p: o.p, y: convert(ITEMS[item].kind, o, cur, state.real) })).filter(o => o.y != null);
    return { full, useDaily, vis: full.filter(o => o.x >= start) };
  };
  const maSets = (sObj, baseLabel, color1, color2) => {
    if (!state.ma || !sObj.full.length) return [];
    const wShort = sObj.useDaily ? 50 : 12, wLong = sObj.useDaily ? 200 : 36;
    const lShort = sObj.useDaily ? "MA50" : T("12月均线", "12M MA");
    const lLong = sObj.useDaily ? "MA200" : T("36月均线", "36M MA");
    const out = [];
    const s1 = movingAvg(sObj.full, wShort).filter(o => o.x >= start);
    const s2 = movingAvg(sObj.full, wLong).filter(o => o.x >= start);
    if (s1.length >= 2) out.push({ label: baseLabel + " " + lShort, rawColor: color1, width: 1.4, dash: [5, 3], points: s1 });
    if (s2.length >= 2) out.push({ label: baseLabel + " " + lLong, rawColor: color2, width: 1.4, dash: [2, 3], points: s2 });
    return out;
  };
  const realPeakNote = item => {
    if (!state.real || !usCpi.length) return "";
    const mPts = series[item].monthly;
    const allReal = mPts.map(o => ({ p: o.p, y: convert(ITEMS[item].kind, o, cur, true) })).filter(o => o.y != null);
    const allNom = mPts.map(o => ({ p: o.p, y: convert(ITEMS[item].kind, o, cur, false) })).filter(o => o.y != null);
    if (!allReal.length || !allNom.length) return "";
    const rMax = allReal.reduce((a, b) => b.y > a.y ? b : a), nMax = allNom.reduce((a, b) => b.y > a.y ? b : a);
    return T(` · 扣除通胀后历史高点 ${fmtMoney(rMax.y)}（${periodLabel(rMax.p)}），名义高点 ${fmtMoney(nMax.y)}（${periodLabel(nMax.p)}）`,
             ` · Real peak ${fmtMoney(rMax.y)} (${periodLabel(rMax.p)}) vs nominal peak ${fmtMoney(nMax.y)} (${periodLabel(nMax.p)})`);
  };

  const useDaily = state.years > 0 && state.years <= 5;
  document.getElementById("rangeHint").textContent = (useDaily
    ? T("最近几年：原油用每日价格；黄金在每日数据开始（2026 年 11 月）之前用月平均价。",
        "Recent years: oil uses daily prices; gold uses monthly averages until its daily data begins (November 2026).")
    : T("长期视图：用月平均价，最近几周接上每日价格。", "Long-run view: monthly averages, with daily prices for the last few weeks.")) +
    (state.real && usCpi.length ? T(" 已按美国 CPI 折算至 " + periodLabel(last(usCpi).p) + " 购买力。", " Deflated by US CPI to " + periodLabel(last(usCpi).p) + " purchasing power.") : "") +
    (state.log ? T(" 对数坐标：纵轴按倍数排列，同样的坡度代表同样的涨跌幅。", " Log scale: the vertical axis is in multiples, so the same slope means the same percentage change.") : "") +
    T(" 选人民币时，2005 年以前用的是 BIS 月平均汇率。", " In Chinese yuan, figures before 2005 use BIS monthly average exchange rates.");

  const unitLabel = kind => T(CUR[cur].name, CUR[cur].name_en) + " / " + unitName(kind) + (state.real && usCpi.length ? T("（扣除美国通胀）", " (real US CPI)") : "");
  document.getElementById("goldHint").textContent = T("单位：", "Unit: ") + unitLabel("gold") + realPeakNote("gold");
  document.getElementById("oilHint").textContent = T("单位：", "Unit: ") + unitLabel("oil") + realPeakNote("brent");

  const gObj = toSetFull("gold"), bObj = toSetFull("brent"), wObj = toSetFull("wti");
  const gMas = maSets(gObj, T("黄金", "Gold"), css("--tv-blue") || "#2962ff", css("--muted") || "#787b86");
  const gLeg = document.getElementById("goldLegend");
  if (gLeg) {
    gLeg.hidden = !gMas.length;
    gLeg.innerHTML = gMas.length ? `<span><i style="background:var(--series-4)"></i>${esc(T("黄金", "Gold"))}</span>` +
      gMas.map(s => `<span><i class="dash" style="color:${s.rawColor}"></i>${esc(s.label)}</span>`).join("") : "";
  }
  timeChart("goldChart", [{ label: T("黄金", "Gold"), color: "--series-4", points: gObj.vis }].concat(gMas),
    { start, value: v => fmtMoney(v), axis: shortAxis });

  const bMas = maSets(bObj, T("布伦特", "Brent"), css("--series-1") || "#2a78d6", css("--muted") || "#787b86");
  const oLeg = document.getElementById("oilLegend");
  if (oLeg) {
    oLeg.innerHTML = `<span><i style="background:var(--series-1)"></i>${esc(T("布伦特 Brent（国际基准）", "Brent (global benchmark)"))}</span>` +
      `<span><i style="background:var(--series-2)"></i>${esc(T("WTI（美国基准）", "WTI (US benchmark)"))}</span>` +
      bMas.map(s => `<span><i class="dash" style="color:${s.rawColor}"></i>${esc(s.label)}</span>`).join("");
  }
  timeChart("oilChart", [{ label: T("布伦特", "Brent"), color: "--series-1", points: bObj.vis }, { label: "WTI", color: "--series-2", points: wObj.vis }].concat(bMas),
    { start, value: v => fmtMoney(v), axis: shortAxis });

  // 布伦特 − WTI 价差（始终名义美元/桶；可为负，强制线性纵轴 + 0 虚线）
  const spreadSrc = useDaily ? series.brent.daily : series.brent.monthly;
  const wtiSrc = useDaily ? series.wti.daily : series.wti.monthly;
  const wtiMap = new Map(wtiSrc.map(o => [o.p, o.v]));
  const wtiDailyMap = new Map(series.wti.daily.map(o => [o.p, o.v]));
  const spreadHist = series.brent.daily.map(o => { const w = wtiDailyMap.get(o.p); return w != null ? o.v - w : null; }).filter(v => v != null);
  const spreadPts = spreadSrc.map(o => { const w = wtiMap.get(o.p); return w != null ? { x: o.x, p: o.p, y: o.v - w } : null; }).filter(o => o && o.x >= start);
  if (!useDaily && series.brent.monthly.length) {
    const cutX = last(series.brent.monthly).x + 1 / 24;
    series.brent.daily.forEach(o => { const w = wtiDailyMap.get(o.p); if (w != null && o.x > cutX && o.x >= start) spreadPts.push({ x: o.x, p: o.p, y: o.v - w }); });
  }
  const spEndX = spreadPts.length ? last(spreadPts).x + 0.02 : start + 1;
  const spRefs = [{ label: "0", rawColor: css("--axis") || "#888", width: 1, dash: [4, 4], ref: true, points: [{ x: start, p: "", y: 0 }, { x: spEndX, p: "", y: 0 }] }];
  const spStats = document.getElementById("spreadStats");
  if (spStats && spreadPts.length) {
    const latestSp = last(spreadPts), vals = spreadPts.map(o => o.y);
    const med = quant(spreadHist, 0.5), rk = pctRank(spreadHist, latestSp.y);
    const mn = Math.min(...vals), mx = Math.max(...vals);
    const fmtSp = v => (v > 0 ? "+" : v < 0 ? "−" : "") + "US$" + Math.abs(v).toFixed(2);
    spStats.innerHTML =
      `<span>${esc(T("最新", "Latest"))} <b>${fmtSp(latestSp.y)}</b> (${esc(periodLabel(latestSp.p))})</span>` +
      `<span>${esc(T("1987 起中位数", "Median since 1987"))} <b>${fmtSp(med)}</b></span>` +
      `<span>${esc(T("当前分位", "Percentile"))} <b>${rk != null ? Math.round(rk) + "%" : "—"}</b></span>` +
      `<span>${esc(T("区间低/高", "Range L/H"))} <b>${fmtSp(mn)} / ${fmtSp(mx)}</b></span>`;
  }
  timeChart("spreadChart", [{ label: T("布伦特 − WTI", "Brent − WTI"), color: "--series-1", points: spreadPts }].concat(spRefs),
    { start, linearOnly: true, value: v => (v > 0 ? "+" : "") + "US$" + v.toFixed(2) + T(" / 桶", " / bbl"), axis: v => (v > 0 ? "+" : "") + "$" + v.toFixed(0) });

  // 金油比：1960 起月度全历史分位与中位 / IQR 参考带
  const brentMonthly = new Map(series.gold.monthly.length ? series.brent.monthly.map(o => [o.p, o.v]) : []);
  const ratioHist = series.gold.monthly.filter(o => o.p >= "1972-01").map(o => { const oil = brentMonthly.get(o.p); return oil ? o.v / oil : null; }).filter(v => v != null);
  const goldPts = itemSeries("gold", start), brentPts = itemSeries("brent", start);
  const brentByP = new Map(brentPts.map(o => [o.p, o.v]));
  const brentDailyByP = new Map(series.brent.daily.map(o => [o.p, o.v]));
  const ratio = goldPts.map(o => {
    let oil = brentByP.get(o.p) ?? brentMonthly.get(o.p) ?? brentDailyByP.get(o.p);
    if (oil == null && o.p.length === 10) {
      const before = series.brent.daily.filter(d => d.p <= o.p);
      if (before.length && o.x - last(before).x < 0.05) oil = last(before).v;
    }
    return oil ? { x: o.x, p: o.p, y: o.v / oil } : null;
  }).filter(Boolean);
  const q25 = quant(ratioHist, 0.25), q50 = quant(ratioHist, 0.5), q75 = quant(ratioHist, 0.75);
  const rEndX = ratio.length ? last(ratio).x + 0.02 : start + 1;
  const bandColor = css("--muted") || "#787b86";
  const rRefs = q50 != null ? [
    { label: "P25", rawColor: bandColor, width: 1, dash: [3, 4], ref: true, points: [{ x: start, p: "", y: q25 }, { x: rEndX, p: "", y: q25 }] },
    { label: "P50", rawColor: bandColor, width: 1.2, dash: [6, 4], ref: true, points: [{ x: start, p: "", y: q50 }, { x: rEndX, p: "", y: q50 }] },
    { label: "P75", rawColor: bandColor, width: 1, dash: [3, 4], ref: true, points: [{ x: start, p: "", y: q75 }, { x: rEndX, p: "", y: q75 }] }
  ] : [];
  const rStats = document.getElementById("ratioStats");
  if (rStats && ratio.length && q50 != null) {
    const latestR = last(ratio).y, rk = pctRank(ratioHist, latestR);
    rStats.innerHTML =
      `<span>${esc(T("最新", "Latest"))} <b>${latestR.toFixed(1)}</b> ${esc(T("桶/盎司", "bbl/oz"))}</span>` +
      `<span>${esc(T("1972 起中位数", "Median since 1972"))} <b>${q50.toFixed(1)}</b></span>` +
      `<span>${esc(T("25%–75% 区间", "IQR (25%–75%)"))} <b>${q25.toFixed(1)} – ${q75.toFixed(1)}</b></span>` +
      `<span>${esc(T("当前分位", "Percentile"))} <b>${rk != null ? Math.round(rk) + "%" : "—"}</b></span>`;
  }
  timeChart("ratioChart", [{ label: T("金油比", "Gold/oil ratio"), color: "--series-3", points: ratio }].concat(rRefs),
    { start, value: v => v.toFixed(1) + T(" 桶", " barrels"), axis: v => v.toFixed(0) });
}

// ============================================================
//  黄金克价与持仓速算器
// ============================================================
const CALC_UNITS = {   // 每个单位多少克
  g: { g: 1, zh: "克", en: "g" },
  oz: { g: GRAMS_PER_OZ, zh: "盎司", en: "oz" },
  tael: { g: 37.429, zh: "港两", en: "tael" },
  liang: { g: 50, zh: "市两", en: "liang" }
};
const calc = { qty: "100", unit: "g", purity: "0.999", spread: "0" };
// 用户输入的重量 → 数字：全角数字、中文句号、千位逗号和空格都认（只用来计算，不改输入框里的字）
const parseQty = s => {
  const n = Number(String(s ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[,，\s]+/g, ""));
  return isFinite(n) && n > 0 ? n : 0;
};
const parseSpread = s => {
  const n = Number(String(s ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[%％,，\s]+/g, ""));
  return isFinite(n) && n >= 0 && n <= 50 ? n : 0;
};
const money2 = (v, dp) => v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
const moneyAuto = (v, cur) => CUR[cur].sym + money2(v, v >= 1000 ? 0 : 2);
function saveCalc() { try { localStorage.setItem("ge_p_goldcalc", JSON.stringify(calc)); } catch (e) {} }

function renderGoldCalc() {
  const out = document.getElementById("goldCalcOut");
  if (!out || !series.gold.monthly.length && !series.gold.daily.length) return;
  const qty = parseQty(calc.qty), U = CALC_UNITS[calc.unit] || CALC_UNITS.g;
  const purity = Number(calc.purity) > 0 && Number(calc.purity) <= 1 ? Number(calc.purity) : 0.999;
  const spread = parseSpread(calc.spread);
  document.querySelectorAll("#goldCalcUnit button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === calc.unit)));
  document.querySelectorAll("#goldPurity button").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.v) === purity)));
  document.querySelectorAll("#goldPresets button").forEach(b => b.setAttribute("aria-pressed", String(qty > 0 && Number(b.dataset.v) === qty)));
  if (!qty) { out.innerHTML = `<p class="hint" style="margin-top:12px">${esc(T("输入一个大于 0 的重量，就会显示价值。", "Enter a weight above zero to see its value."))}</p>`; return; }
  const grossG = qty * U.g, pureG = grossG * purity;
  const oz = pureG / GRAMS_PER_OZ;
  const info = latestInfo("gold"), now = info.now, ya = info.yearAgo;
  const qtyTxt = money2(qty, Number.isInteger(qty) ? 0 : 2);
  const unitTxt = T(U.zh, U.en);
  const kTxt = purity >= 0.995 ? "24K" : purity >= 0.91 ? "22K" : purity >= 0.74 ? "18K" : "14K";
  const whenNow = periodLabel(now.p) + (now.p.length === 7 ? T("（月平均）", " (monthly average)") : "");
  const tiles = Object.keys(CUR).map(c => {
    const r = fxRate(c, now.p);
    if (r == null) return "";
    const perG = now.v * r / GRAMS_PER_OZ * purity;
    return `<div class="calc-tile${c === state.currency ? " sel" : ""}">
      <div class="k">${esc(T(CUR[c].name + " " + c, c))}</div>
      <div class="v">${esc(CUR[c].sym + money2(oz * now.v * r, 2))}</div>
      <div class="s">${esc(T(`${kTxt} 每克 `, `${kTxt}/g `) + CUR[c].sym + money2(perG, 2))}</div></div>`;
  }).join("");
  // 1 年对比（所选货币）：1 年前那天 / 那个月的金价 × 当时的汇率
  const cur = state.currency, rNow = fxRate(cur, now.p), rThen = ya ? fxRate(cur, ya.p) : null;
  let call;
  if (!ya || rNow == null || rThen == null || ya === now || now.x - ya.x < 0.5) {
    call = `<div class="calc-call">${esc(T("没有 1 年前的金价或汇率，暂时没法比较。", "No gold price or exchange rate from a year ago, so no comparison yet."))}</div>`;
  } else {
    const vNow = oz * now.v * rNow, vThen = oz * ya.v * rThen, diff = vNow - vThen, pc = (vNow / vThen - 1) * 100;
    const same = Math.abs(diff) < 0.005, cls = same ? "" : diff > 0 ? "up" : "down";
    const whenThen = periodLabel(ya.p) + (ya.p.length === 7 ? T("，月平均价", ", monthly average") : "");
    const pctTxt = (pc > 0 ? "+" : "") + pc.toFixed(1) + "%";
    const spHtml = spread > 0
      ? ` ${T(`按 ±${spread}% 买卖点差估算：买入约 <b>${esc(moneyAuto(vNow * (1 + spread / 100), cur))}</b>，回购约 <b>${esc(moneyAuto(vNow * (1 - spread / 100), cur))}</b>。`,
               `With a ±${spread}% spread: buy est. <b>${esc(moneyAuto(vNow * (1 + spread / 100), cur))}</b>, buyback est. <b>${esc(moneyAuto(vNow * (1 - spread / 100), cur))}</b>.`)}`
      : "";
    const zh = `按最新金价（${esc(whenNow)}），${esc(qtyTxt)} ${esc(unitTxt)} ${kTxt}（纯金 ${esc(money2(pureG, 2))} 克 / ${esc(money2(oz, 3))} 盎司）现货价值约 <b>${esc(moneyAuto(vNow, cur))}</b>；` +
      `1 年前（${esc(whenThen)}）值 ${esc(moneyAuto(vThen, cur))}，` +
      (same ? "价值基本没变。" : `拿到现在${diff > 0 ? "赚了" : "亏了"} <b class="${cls}">${esc(moneyAuto(Math.abs(diff), cur))}</b>（<span class="${cls}">${esc(pctTxt)}</span>）。`) + spHtml;
    const en = `At the latest price (${esc(whenNow)}), ${esc(qtyTxt)} ${esc(unitTxt)} of ${kTxt} (${esc(money2(pureG, 2))} g / ${esc(money2(oz, 3))} oz pure gold) is worth about <b>${esc(moneyAuto(vNow, cur))}</b> spot. ` +
      `A year ago (${esc(whenThen)}) it was worth ${esc(moneyAuto(vThen, cur))}, ` +
      (same ? "barely changed." : `a ${diff > 0 ? "gain" : "loss"} of <b class="${cls}">${esc(moneyAuto(Math.abs(diff), cur))}</b> (<span class="${cls}">${esc(pctTxt)}</span>).`) + spHtml;
    const note = T(`总重 ${money2(grossG, 2)} 克 × 成色 ${purity} = 纯金 ${money2(pureG, 2)} 克（1 盎司 = 31.1035 克，1 港两 = 37.429 克，1 市两 = 50 克）。国际现货价折算，含汇率变化；不含加工费与税。`,
      `Gross ${money2(grossG, 2)} g × ${purity} fineness = ${money2(pureG, 2)} g pure gold (1 troy oz = 31.1035 g, 1 tael = 37.429 g, 1 liang = 50 g). International spot price including FX moves; excludes making charges and tax.`);
    call = `<div class="calc-call ${cls}">${T(zh, en)}<span class="note">${esc(note)}</span></div>`;
  }
  out.innerHTML = (tiles ? `<div class="calc-tiles">${tiles}</div>` : "") + call;
}

function renderAll() {
  renderTiles();
  renderTable();
  renderPerf();
  renderGoldCalc();
  renderCharts();
}

// ============================================================
//  启动
// ============================================================
function segButtons(id, onPick) {
  document.querySelectorAll("#" + id + " button").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#" + id + " button").forEach(b => b.setAttribute("aria-pressed", b === btn));
      onPick(btn.dataset.v);
    });
  });
}

(async function () {
  try {
    await loadData();
  } catch (e) {
    document.getElementById("latest").innerHTML = `<span class="error">${esc(T("数据加载失败：", "Could not load the data: ") + e.message)}</span>`;
    return;
  }
  // 记住上次选的货币（只存在这台设备的浏览器里）
  try { const saved = localStorage.getItem("ge_p_currency"); if (saved && CUR[saved]) state.currency = saved; } catch (e) {}
  const curSel = document.getElementById("currency");
  curSel.value = state.currency;
  curSel.addEventListener("change", () => {
    state.currency = curSel.value;
    try { localStorage.setItem("ge_p_currency", state.currency); } catch (e) {}
    renderAll();
  });
  segButtons("goldUnit", v => { state.goldUnit = v; renderAll(); });
  // 速算器：重量、单位、常用重量（输入时只重新计算，不改输入框里的字，光标不会跳）
  try {
    const sv = JSON.parse(localStorage.getItem("ge_p_goldcalc") || "null");
    if (sv && typeof sv === "object") {
      if (typeof sv.qty === "string" || typeof sv.qty === "number") calc.qty = String(sv.qty);
      if (CALC_UNITS[sv.unit]) calc.unit = sv.unit;
      if (["0.999", "0.916", "0.75", "0.585"].includes(String(sv.purity))) calc.purity = String(sv.purity);
      if (typeof sv.spread === "string" || typeof sv.spread === "number") calc.spread = String(sv.spread);
    }
  } catch (e) {}
  const qtyIn = document.getElementById("goldQty");
  qtyIn.value = calc.qty;
  qtyIn.addEventListener("input", () => { calc.qty = qtyIn.value; saveCalc(); renderGoldCalc(); });
  qtyIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); qtyIn.blur(); } });
  const spreadIn = document.getElementById("goldSpread");
  spreadIn.value = calc.spread;
  spreadIn.addEventListener("input", () => { calc.spread = spreadIn.value; saveCalc(); renderGoldCalc(); });
  spreadIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); spreadIn.blur(); } });
  segButtons("goldPurity", v => { calc.purity = v; saveCalc(); renderGoldCalc(); });
  segButtons("goldCalcUnit", v => { if (CALC_UNITS[v]) { calc.unit = v; saveCalc(); renderGoldCalc(); } });
  document.querySelectorAll("#goldPresets button").forEach(b => b.addEventListener("click", () => {
    qtyIn.value = b.dataset.v; calc.qty = b.dataset.v; saveCalc(); renderGoldCalc();
  }));
  segButtons("oilUnit", v => { state.oilUnit = v; renderAll(); });
  segButtons("range", v => { state.years = Number(v); renderCharts(); });
  document.getElementById("realScale").addEventListener("change", e => { state.real = e.target.checked; renderPerf(); renderCharts(); });
  document.getElementById("maShow").addEventListener("change", e => { state.ma = e.target.checked; renderCharts(); });
  document.getElementById("logScale").addEventListener("change", e => { state.log = e.target.checked; renderCharts(); });
  document.getElementById("evShow").addEventListener("change", e => { state.events = e.target.checked; renderCharts(); });
  renderAll();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", renderCharts);
  window.addEventListener("gep:theme", renderCharts);
  if (window.GEPWatch) {
    GEPWatch.bindPin(document.getElementById("goldPin"), () => ({ kind: "commodity", id: "GOLD", label: "Gold Spot", label_zh: "国际金价" }));
    GEPWatch.bindPin(document.getElementById("oilPin"), () => ({ kind: "commodity", id: "BRENT", label: "Brent Crude", label_zh: "布伦特原油" }));
  }
})();
