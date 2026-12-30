"use strict";
const S = window.GEPStocks, LW = window.LightweightCharts;
const BASE = "data/stocks/";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const t2 = a => T(a[0], a[1]);
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const LOCALE = GEP.en ? "en-AU" : "zh-CN";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ============================================================
//  设置（只存在这个浏览器里）
// ============================================================
const KEY = "ge_p_stocks";
const SIX = ["^GSPC", "000001.SS", "^HSI", "^N225", "^KS11", "^STOXX50E"];
const DEF_IND = { vol: true, ma: true, macd: true };
// 均线周期：三个数字都是 K 线的根数（周线上 10 = 10 周，月线上 = 10 个月）。
// 「默认」在日、周、月线上各不相同（20/60/250、10/26/52、6/12/60，和以前一样）；其他预设和自定义在三种周期上用同样的根数。
// 存在 st.ma（选了哪一个）和 st.maC（自定义的三个数，从小到大）；旧设置里没有就是默认。
const MA_DEF = { D: [20, 60, 250], W: [10, 26, 52], M: [6, 12, 60] };
const MA_SETS = [["def", null], ["10-30-200", [10, 30, 200]], ["5-20-100", [5, 20, 100]], ["custom", null]];
const MA_MIN = 2, MA_MAX = 400;
// 检查自定义的三个数：都要填、整数、在 MA_MIN–MA_MAX 之间、互不相同。合格 → { p: 从小到大 }；不合格 → { msg, bad: 出错的是第几个 }
function maCheck(vals) {
  const s = [0, 1, 2].map(k => String(vals && vals[k] != null ? vals[k] : "").trim());
  const which = f => [0, 1, 2].filter(f);
  let bad = which(k => s[k] === "" || !isFinite(+s[k]));
  if (bad.length) return { bad, msg: T("三个都要填数字。", "Fill in all three numbers.") };
  const n = s.map(Number);
  bad = which(k => !Number.isInteger(n[k]));
  if (bad.length) return { bad, msg: T("要填整数，例如 10、30、200。", "Use whole numbers, e.g. 10, 30, 200.") };
  bad = which(k => n[k] < MA_MIN || n[k] > MA_MAX);
  if (bad.length) return { bad, msg: T(`每个数字要在 ${MA_MIN} 到 ${MA_MAX} 之间。`, `Each number must be between ${MA_MIN} and ${MA_MAX}.`) };
  bad = which(k => n.indexOf(n[k]) !== n.lastIndexOf(n[k]));
  if (bad.length) return { bad, msg: T("三个数字不能相同。", "The three numbers must be different.") };
  return { p: n.slice().sort((a, z) => a - z) };
}

const DEF = {
  sym: "^GSPC", tf: "D", type: "candle", range: "1y", log: false, mk: "td", ind: { ...DEF_IND }, ma: "def", maC: null,
  watch: SIX.slice(), updown: GEP.en ? "green" : "red", side: "watch",
  scan: "all", scanM: "all", scanT: "all", sort: ["d1", -1], heat: "d1"
};
let st;
try { st = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { st = { ...DEF }; }
if (!st.ind || typeof st.ind !== "object") st.ind = { ...DEF_IND };
if (!Array.isArray(st.watch)) st.watch = SIX.slice();
if (!MA_SETS.some(m => m[0] === st.ma)) st.ma = "def";
st.maC = st.maC == null ? null : maCheck(st.maC).p || null;   // 存的自定义不合格（例如手改坏了）就不用
if (st.ma === "custom" && !st.maC) st.ma = "def";
// 现在这个周期（日 / 周 / 月）要画的三条均线
function maPeriods(tf) {
  if (st.ma === "custom") return st.maC;
  const m = MA_SETS.find(x => x[0] === st.ma);
  return m && m[1] ? m[1] : MA_DEF[tf];
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
const applyUpdown = () => document.documentElement.classList.toggle("ud-green", st.updown === "green");
applyUpdown();

// ============================================================
//  格式
// ============================================================
const nf = (v, d) => v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
const decOf = (v, cur) => { const a = Math.abs(v); return (cur === "JPY" || cur === "KRW") && a >= 100 ? 0 : a >= 1 ? 2 : 4; };
const fp = (v, cur) => v == null || !isFinite(v) ? "—" : nf(v, decOf(v, cur));
const pctS = (r, dp = 2) => r == null || !isFinite(r) ? "—" : (r > 0 ? "+" : "") + (r * 100).toFixed(dp) + "%";
const ud = r => r > 0 ? "up" : r < 0 ? "dn" : "";
const arrow = r => r > 0 ? "▲ " : r < 0 ? "▼ " : "";
const chg = (r, dp = 2) => `<span class="${ud(r)}">${arrow(r)}${pctS(r, dp)}</span>`;
const share = p => p == null ? "—" : Math.round(p * 100) + "%";
const fvol = v => {
  if (!v) return "0";
  const a = Math.abs(v), s = v < 0 ? "-" : "";
  if (GEP.en) return s + (a >= 1e9 ? (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? (a / 1e6).toFixed(2) + "M" : a >= 1e3 ? (a / 1e3).toFixed(1) + "K" : Math.round(a));
  return s + (a >= 1e8 ? (a / 1e8).toFixed(2) + "亿" : a >= 1e4 ? (a / 1e4).toFixed(1) + "万" : Math.round(a));
};
const day = d => GEP.fmt.day(d);
const tStr = t => typeof t === "string" ? t : typeof t === "number" ? new Date(t * 1000).toISOString().slice(0, 10)
  : `${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`;
const shortDay = d => GEP.en ? +d.slice(8, 10) + " " + MON[+d.slice(5, 7) - 1] + " " + d.slice(0, 4) : d;
const barDate = (d, tf) => tf === "M" ? GEP.fmt.month(d.slice(0, 7)) : tf === "W" ? T(shortDay(d) + " 那一周", "week to " + shortDay(d)) : shortDay(d);

// ============================================================
//  名称
// ============================================================
const TF_NAME = { D: ["日线", "Daily"], W: ["周线", "Weekly"], M: ["月线", "Monthly"] };
const TF_SHORT = { D: ["日", "D"], W: ["周", "W"], M: ["月", "M"] };
const TYPES = [["candle", "K 线", "Candles"], ["hollow", "空心 K 线", "Hollow candles"], ["heikin", "平均 K 线", "Heikin-Ashi"], ["bars", "美国线", "OHLC bars"], ["line", "折线", "Line"]];
const RANGES = [["3m", "3月", "3M", 3], ["6m", "6月", "6M", 6], ["1y", "1年", "1Y", 12], ["3y", "3年", "3Y", 36], ["5y", "5年", "5Y", 60], ["10y", "10年", "10Y", 120], ["all", "全部", "All", 0]];
const OVER = [
  ["ma", "均线 MA", "Moving averages (MA)"], ["ema", "指数均线 EMA 20 / 50", "EMA 20 / 50"], ["boll", "布林带 BOLL", "Bollinger Bands"],
  ["ichi", "一目均衡表（云图）", "Ichimoku cloud"], ["st", "超级趋势 SuperTrend", "SuperTrend"], ["sar", "抛物线转向 SAR", "Parabolic SAR"],
  ["don", "唐奇安通道", "Donchian channel"], ["avwap", "锚定 VWAP（点图换起点）", "Anchored VWAP (click to move)"],
  ["vp", "成交量分布（筹码）", "Volume profile"], ["fib", "斐波那契回撤", "Fibonacci retracement"],
  ["sr", "支撑 / 阻力位", "Support / resistance"], ["vol", "成交量", "Volume"]
];
const SUBS = [
  ["macd", "MACD", "MACD"], ["rsi", "RSI 相对强弱", "RSI"], ["kdj", "KDJ 随机指标", "KDJ"], ["srsi", "随机 RSI", "Stochastic RSI"],
  ["dmi", "DMI / ADX 趋向指标", "DMI / ADX"], ["atr", "ATR 真实波幅", "ATR"], ["obv", "OBV 能量潮", "OBV"],
  ["cci", "CCI 顺势指标", "CCI"], ["wr", "W%R 威廉指标", "Williams %R"], ["mfi", "MFI 资金流量", "MFI"]
];
const MARKS = [
  ["off", "不标", "None", []],
  ["td", "神奇九转", "TD setup 9", ["td_buy", "td_sell"]],
  ["macd", "MACD 金叉 / 死叉", "MACD crosses", ["macd_gold", "macd_dead"]],
  ["ma", "均线金叉 / 死叉（50 / 200 根）", "Golden / death crosses", ["ma_gold", "ma_dead"]],
  ["div", "背离（MACD、RSI）", "Divergences (MACD, RSI)", ["div_macd_bull", "div_macd_bear", "div_rsi_bull", "div_rsi_bear"]],
  ["st", "超级趋势翻转", "SuperTrend flips", ["st_up", "st_dn"]],
  ["brk", "突破（放量、一年新高新低）", "Breakouts (volume, 52-week)", ["vol_break", "vol_breakdown", "high52", "low52"]]
];
const MARK_TXT = {
  td_buy: ["9", "9"], td_sell: ["9", "9"], macd_gold: ["金叉", "Bull"], macd_dead: ["死叉", "Bear"],
  ma_gold: ["金叉", "Golden"], ma_dead: ["死叉", "Death"], div_macd_bull: ["底背离", "Bull div"], div_macd_bear: ["顶背离", "Bear div"],
  div_rsi_bull: ["RSI 底背离", "RSI bull div"], div_rsi_bear: ["RSI 顶背离", "RSI bear div"], st_up: ["翻多", "Up"], st_dn: ["翻空", "Down"],
  vol_break: ["放量突破", "Breakout"], vol_breakdown: ["放量跌破", "Breakdown"], high52: ["新高", "High"], low52: ["新低", "Low"]
};
const H_OF = { D: [5, 20, 60], W: [4, 13, 26], M: [3, 6, 12] };
const H_NAME = { D: [["1 周", "1 week"], ["1 个月", "1 month"], ["3 个月", "3 months"]], W: [["1 个月", "1 month"], ["3 个月", "3 months"], ["半年", "6 months"]], M: [["3 个月", "3 months"], ["半年", "6 months"], ["1 年", "1 year"]] };
const RECENT = { D: 10, W: 4, M: 3 };
const CUT = { D: "2000-01-01", W: "1990-01-01", M: "1990-01-01" };   // 信号、评分的历史检验从这一年开始算（更早的指数数据常常只有收盘价）
const PERIODS = [["d1", "1日", "1D", 0.03], ["w1", "1周", "1W", 0.06], ["m1", "1月", "1M", 0.1], ["m3", "3月", "3M", 0.18], ["ytd", "今年", "YTD", 0.3], ["y1", "1年", "1Y", 0.4]];

// ============================================================
//  数据
// ============================================================
const D = { list: [], by: {}, markets: {}, sectors: {}, sum: {}, updated: null };
const QS = {};
const getJson = p => fetch(p, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
const nameOf = s => T(s.zh, s.en);
const mktOf = s => t2([D.markets[s.m].zh, D.markets[s.m].en]);
const currency = y => (D.sum[y] && D.sum[y].cur) || (D.by[y] && D.markets[D.by[y].m].cur) || "";
const curOf = y => D.by[y] && isIdx(D.by[y]) ? "IDX" : currency(y);   // 给数字格式用：指数一律两位小数，日元、韩元的股票不要小数
const isIdx = s => s.t === "index";

// summary.json 里最近约 300 个收盘价 → 各段涨跌和快速指标
function quick(y) {
  if (y in QS) return QS[y];
  const r = D.sum[y];
  if (!r) return (QS[y] = null);
  const c = r.closes, n = c.length, at = k => n > k ? c[n - 1] / c[n - 1 - k] - 1 : null;
  const q = Object.assign({}, S.quick(c) || {}, {
    c: r.c, d1: r.p ? r.c / r.p - 1 : at(1), w1: at(5), m1: at(21), m3: at(63), y1: at(250), ytd: r.y0 ? r.c / r.y0 - 1 : null, last: r.last
  });
  return (QS[y] = q);
}

const barCache = new Map();
function getBars(y) {
  if (!barCache.has(y)) {
    const p = fetch(BASE + "daily/" + D.sum[y].file, { cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(S.parseCsv);
    p.catch(() => barCache.delete(y));
    barCache.set(y, p);
  }
  return barCache.get(y);
}
function sliceFrom(b, from) {
  const i = b.t.findIndex(t => t >= from);
  if (i <= 0) return b;
  const s = a => a.slice(i);
  return { t: s(b.t), o: s(b.o), h: s(b.h), l: s(b.l), c: s(b.c), v: s(b.v), n: b.n - i };
}

// ============================================================
//  当前这一只
// ============================================================
const CUR = { y: null, b0: null, tfb: {}, sigb: {}, sig: {}, rate: {}, av: null };
let chart = null, CH = null;

function tfBars(tf) { return CUR.tfb[tf] || (CUR.tfb[tf] = S.resample(CUR.b0, tf)); }
function sigBars(tf) { return CUR.sigb[tf] || (CUR.sigb[tf] = sliceFrom(tfBars(tf), CUT[tf])); }
function signals(tf) { return CUR.sig[tf] || (CUR.sig[tf] = S.scanSignals(sigBars(tf), H_OF[tf])); }

async function loadSymbol(y, scroll) {
  if (!D.by[y]) y = D.by[DEF.sym] ? DEF.sym : D.list[0].y;
  st.sym = y; save();
  const u = new URL(location.href);
  if (u.searchParams.get("s") !== y) { u.searchParams.set("s", y); history.replaceState(null, "", u.href); }
  renderHead(); renderSide(); renderStripSel();
  if (scroll) $("ws").scrollIntoView({ behavior: "smooth", block: "start" });
  if (CUR.y === y && CUR.b0) return;
  $("chartMsg").hidden = false; $("chartMsg").textContent = T("加载中…", "Loading…");
  let b0;
  try { b0 = await getBars(y); }
  catch (e) { if (st.sym === y) $("chartMsg").textContent = T("这只的数据读不到，请稍后再试。", "Could not load this symbol. Please try again later."); return; }
  if (st.sym !== y) return;
  Object.assign(CUR, { y, b0, tfb: {}, sigb: {}, sig: {}, rate: {}, av: null });
  $("chartMsg").hidden = true;
  refresh();
}

// 换了这一只或换了周期：图、信号、评分、价位、TradingView 都重来
function refresh() {
  build(false);
  applyRange();
  renderRates(); renderLevels(); renderSignals(); renderFund(); renderTv();
}

// ============================================================
//  顶部：名称、价格
// ============================================================
// 首页「自选」的 ☆ 按钮：只建一次，每次画顶部时放回去
const pinBtn = window.GEPWatch ? document.createElement("button") : null;
const pinRefresh = pinBtn ? GEPWatch.bindPin(pinBtn, () => {
  const s = D.by[st.sym];
  return s ? { kind: "stock", id: s.y, label: isIdx(s) ? s.en : `${s.en} (${s.y})`, label_zh: isIdx(s) ? s.zh : `${s.zh} ${s.y}` } : null;
}) : () => {};
function renderHead() {
  const s = D.by[st.sym], r = D.sum[st.sym], q = quick(st.sym), cur = curOf(st.sym), money = currency(st.sym);
  const watched = st.watch.includes(st.sym);
  $("qhead").innerHTML = `
    <div class="qname"><b>${esc(nameOf(s))}</b><span class="code">${esc(s.y)} · ${esc(mktOf(s))}${isIdx(s) ? T(" · 指数", " · index") : ""}${s.adr ? T(" · 美国上市 ADR", " · US-listed ADR") : ""} · ${esc(money)}</span></div>
    <div class="qpx"><span class="px">${fp(r.c, cur)}</span><span class="chg">${chg(q.d1)}</span>
      <span class="qwhen">${T("收盘 ", "Close ")}${day(r.last)}</span></div>
    <span class="qact"><button type="button" class="star" id="starBtn" aria-pressed="${watched}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>
      ${watched ? T("已加自选", "In watchlist") : T("加自选", "Add to watchlist")}</button>
    <a class="star cmp" id="cmpLink" href="compare.html?s=${encodeURIComponent(st.sym)}" title="${esc(T("用图上现在看到的这一段，在历史里找最像的时期", "Find the periods in history most like the stretch shown on the chart"))}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 10.5c2.2-4.6 4.2-4.6 6 0s3.8 4.6 6 0 4-4.6 6-1"/><path d="M3 17c2.2-4.6 4.2-4.6 6 0s3.8 4.6 6 0 4-4.6 6-1" opacity=".5"/></svg>
      ${T("走势对比", "Pattern match")}</a></span>`;
  $("starBtn").onclick = () => {
    const i = st.watch.indexOf(st.sym);
    if (i >= 0) st.watch.splice(i, 1); else st.watch.push(st.sym);
    save(); renderHead(); renderSide();
  };
  // 走势对比：带上图上现在看到的时间段
  $("cmpLink").onclick = () => {
    try {
      const r = chart && chart.timeScale().getVisibleRange();
      if (r) {
        const last = D.sum[st.sym].last, a = tStr(r.from), b = tStr(r.to) > last ? last : tStr(r.to);
        $("cmpLink").href = `compare.html?s=${encodeURIComponent(st.sym)}&a=${a}&b=${b}`;
      }
    } catch (e) {}
  };
  if (pinBtn) { $("qhead").querySelector(".qact").appendChild(pinBtn); pinRefresh(); }
  $("symBtnText").textContent = nameOf(s);
  document.title = nameOf(s) + " · " + T("股票", "Stocks");
}

// ============================================================
//  工具栏
// ============================================================
function seg(el, items, cur, onPick) {
  el.innerHTML = items.map(([id, zh, en]) => `<button type="button" data-v="${id}" aria-pressed="${id === cur}">${esc(T(zh, en))}</button>`).join("");
  el.onclick = e => { const b = e.target.closest("button[data-v]"); if (b) onPick(b.dataset.v); };
}
function renderToolbar() {
  seg($("tfSeg"), [["D", "日", "D"], ["W", "周", "W"], ["M", "月", "M"]], st.tf, v => {
    if (v === st.tf) return;
    st.tf = v; save(); renderToolbar(); if (CUR.b0) { build(false); applyRange(); renderSignals(); renderRates(); }
  });
  $("tfSeg").querySelectorAll("button").forEach(b => b.title = t2(TF_NAME[b.dataset.v]));
  seg($("rangeSeg"), RANGES.map(r => r.slice(0, 3)), st.range, v => { st.range = v; save(); renderToolbar(); if (CH) applyRange(); });
  $("typeSel").innerHTML = TYPES.map(([id, zh, en]) => `<option value="${id}"${id === st.type ? " selected" : ""}>${esc(T(zh, en))}</option>`).join("");
  $("logBtn").setAttribute("aria-pressed", st.log);
  $("indCount").textContent = [...OVER, ...SUBS].filter(([id]) => st.ind[id]).length;
}
$("typeSel").onchange = e => { st.type = e.target.value; save(); if (CUR.b0) build(true); };
$("logBtn").onclick = () => { st.log = !st.log; save(); renderToolbar(); if (chart) chart.priceScale("right", 0).applyOptions({ mode: st.log ? LW.PriceScaleMode.Logarithmic : LW.PriceScaleMode.Normal }); };

function renderIndChecks() {
  const box = (list, el) => { el.innerHTML = list.map(([id, zh, en]) => `<label><input type="checkbox" data-id="${id}"${st.ind[id] ? " checked" : ""}> <span>${esc(T(zh, en))}${id === "ma" ? ` <span class="muted num ma-per">${maPeriods(st.tf).join(" / ")}</span>` : ""}</span></label>`).join(""); };
  box(OVER, $("indMain")); box(SUBS, $("indSub"));
}
function renderIndPop() {
  renderIndChecks(); renderMaSet();
  $("mkSel").innerHTML = MARKS.map(([id, zh, en]) => `<option value="${id}"${id === st.mk ? " selected" : ""}>${esc(T(zh, en))}</option>`).join("");
  $("udSel").value = st.updown;
}

// 均线周期：预设按钮、自定义的三个数字、说明
function renderMaSet() {
  const tf = st.tf;
  $("maSeg").innerHTML = MA_SETS.map(([id, p]) => {
    const txt = id === "custom" ? esc(T("自定义", "Custom"))
      : id === "def" ? `<span class="ma-def">${esc(T("默认 ", "Default "))}</span>${MA_DEF[tf].join("/")}` : p.join("/");
    return `<button type="button" data-v="${id}" aria-pressed="${id === st.ma}"${id === "def" ? ` title="${esc(T("默认", "Default"))}"` : ""}>${txt}</button>`;
  }).join("");
  showMaCustom(true);
}
function maNote() {
  const d = MA_DEF, j = a => a.join(" / ");
  return (st.ma === "custom" ? T(`填 ${MA_MIN} 到 ${MA_MAX} 之间的整数，会从短到长排好：蓝线、橙线、灰线。`, `Whole numbers from ${MA_MIN} to ${MA_MAX}, sorted shortest first: blue, orange, grey. `) : "")
    + T(`数字是 K 线的根数：周线上 10 就是 10 周，月线上就是 10 个月；默认是日线 ${j(d.D)}、周线 ${j(d.W)}、月线 ${j(d.M)}。`,
      `The numbers count bars: 10 means 10 weeks on the weekly chart and 10 months on the monthly. Default: ${j(d.D)} daily, ${j(d.W)} weekly, ${j(d.M)} monthly. `)
    + T("信号、技术评分和选股扫描用固定的标准均线（金叉看 50 / 200 日，年线是 250 日），不跟着变。", "Signals, ratings and the screener keep their standard fixed averages (50 / 200-day for the golden cross, 250-day line).");
}
// fill：把自定义的三个数填进输入框（刚切到“自定义”或打开面板时）
function showMaCustom(fill) {
  const on = st.ma === "custom";
  $("maCustom").hidden = !on;
  $("maErr").hidden = true;
  if (on && fill) [0, 1, 2].forEach(k => { const x = $("maC" + k); x.value = st.maC[k]; x.setAttribute("aria-invalid", "false"); });
  $("maNote").textContent = maNote();
}
function setMa(v, fill) {
  st.ma = v; st.ind.ma = true; save();
  // 原地改按下的状态，不重画这组按钮：点中的按钮要留在页面上，否则“点面板外面就关”的判断会把面板关掉
  $("maSeg").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  showMaCustom(fill);
  renderIndChecks(); renderToolbar();
  if (CUR.b0) { build(true); renderLevels(); }
}
$("maSeg").onclick = e => {
  const b = e.target.closest("button[data-v]");
  if (!b || (b.dataset.v === st.ma && st.ind.ma)) return;
  const v = b.dataset.v, entering = v === "custom" && st.ma !== "custom";
  if (v === "custom" && !st.maC) st.maC = maPeriods(st.tf).slice();   // 第一次用自定义：先填上现在的三个数
  setMa(v, entering);
};
function applyMaCustom() {
  const ins = [0, 1, 2].map(k => $("maC" + k)), r = maCheck(ins.map(x => x.value));
  ins.forEach((x, k) => x.setAttribute("aria-invalid", String(!!r.bad && r.bad.includes(k))));
  if (r.msg) { $("maErr").textContent = "⚠ " + r.msg; $("maErr").hidden = false; return; }
  st.maC = r.p;
  ins.forEach((x, k) => x.value = r.p[k]);
  setMa("custom", false);
}
$("maApply").onclick = applyMaCustom;
$("maCustom").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); applyMaCustom(); } });

$("indPop").addEventListener("change", e => {
  if (e.target.closest("#maSet")) return;   // 均线周期的输入框按“应用”才生效
  const id = e.target.dataset && e.target.dataset.id;
  if (id) { st.ind[id] = e.target.checked; }
  else if (e.target.id === "mkSel") st.mk = e.target.value;
  else if (e.target.id === "udSel") { st.updown = e.target.value; applyUpdown(); renderAllLists(); }
  save(); renderToolbar(); if (CUR.b0) build(true);
});
$("indReset").onclick = () => {   // 自定义的三个数留着（st.maC），下次点“自定义”还在
  st.ind = { ...DEF_IND }; st.mk = DEF.mk; st.ma = DEF.ma; save(); renderIndPop(); renderToolbar();
  if (CUR.b0) { build(true); renderLevels(); }
};

// 弹出面板：点按钮开关，点外面或按 Esc 关
function popToggle(btn, pop, open) {
  const show = open == null ? pop.hidden : open;
  for (const [b, p] of [[$("symBtn"), $("symPop")], [$("indBtn"), $("indPop")]]) { p.hidden = true; b.setAttribute("aria-expanded", "false"); }
  pop.hidden = !show; btn.setAttribute("aria-expanded", String(show));
  if (show && pop === $("symPop")) { $("symInput").value = ""; renderSearch(); $("symInput").focus(); }
  if (show && pop === $("indPop")) renderIndPop();
}
$("symBtn").onclick = () => popToggle($("symBtn"), $("symPop"));
$("indBtn").onclick = () => popToggle($("indBtn"), $("indPop"));
document.addEventListener("click", e => {
  if (!e.target.closest(".pop") && !e.target.closest("#symBtn") && !e.target.closest("#indBtn")) {
    popToggle($("symBtn"), $("symPop"), false);
  }
});
document.addEventListener("keydown", e => { if (e.key === "Escape") popToggle($("symBtn"), $("symPop"), false); });

// 搜索
let srSel = 0, srItems = [];
function renderSearch() {
  const q = $("symInput").value.trim().toLowerCase();
  srItems = D.list.filter(s => !q || [s.y, s.zh, s.en].some(x => x.toLowerCase().includes(q)) || s.y.replace(/^\^/, "").replace(/\.\w+$/, "").replace(/^0+/, "") === q.replace(/^0+/, ""));
  srSel = 0;
  let html = "", lastM = null;
  srItems.slice(0, 60).forEach((s, k) => {
    if (s.m !== lastM) { html += `<li class="grp">${esc(mktOf(s))}</li>`; lastM = s.m; }
    const qq = quick(s.y);
    html += `<li><button type="button" role="option" data-y="${esc(s.y)}" data-k="${k}" class="${k === 0 ? "sel" : ""}">
      <span>${esc(nameOf(s))} <span class="c">${esc(s.y)}${isIdx(s) ? T(" · 指数", " · index") : ""}${s.adr ? " · ADR" : ""}</span></span>
      <span class="num">${qq ? chg(qq.d1) : ""}</span></button></li>`;
  });
  $("symList").innerHTML = html || `<li class="grp">${T(`没有找到。这一页有 ${D.list.filter(isIdx).length} 个指数和 ${D.list.filter(s => !isIdx(s)).length} 只大公司。`, `Nothing found. This page covers ${D.list.filter(isIdx).length} indices and ${D.list.filter(s => !isIdx(s)).length} large companies.`)}</li>`;
}
$("symInput").addEventListener("input", renderSearch);
$("symInput").addEventListener("keydown", e => {
  const btns = [...$("symList").querySelectorAll("button")];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    srSel = Math.max(0, Math.min(btns.length - 1, srSel + (e.key === "ArrowDown" ? 1 : -1)));
    btns.forEach((b, k) => b.classList.toggle("sel", k === srSel));
    if (btns[srSel]) btns[srSel].scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter" && btns[srSel]) { e.preventDefault(); btns[srSel].click(); }
});
$("symList").onclick = e => {
  const b = e.target.closest("button[data-y]");
  if (b) { popToggle($("symBtn"), $("symPop"), false); loadSymbol(b.dataset.y); }
};

// ============================================================
//  K 线图
// ============================================================
// 画在价格图后面的东西（布林带的填充、云图、成交量分布、斐波那契）：Lightweight Charts 的 primitive 插件
class Painter {
  constructor(fn) {
    this.fn = fn;
    this.view = { zOrder: () => "bottom", renderer: () => ({ draw: target => target.useMediaCoordinateSpace(sc => { try { this.fn(sc.context, sc.mediaSize); } catch (e) { console.error(e); } }) }) };
  }
  paneViews() { return [this.view]; }
  updateAllViews() {}
}
function colors() {
  return {
    bg: css("--surface"), text: css("--ink-2"), ink: css("--ink"), muted: css("--muted"), grid: css("--chart-grid"), sep: css("--grid"), axis: css("--axis"),
    up: css("--c-up"), dn: css("--c-dn"), upSoft: css("--c-up-soft"), dnSoft: css("--c-dn-soft"),
    blue: css("--s-blue"), orange: css("--s-orange"), gray: css("--s-gray"), teal: css("--s-teal"), pink: css("--s-pink"), violet: css("--s-violet"), amber: css("--s-amber"),
    band: css("--band"), vpIn: css("--vp-in"), vpOut: css("--vp-out"), font: css("--font")
  };
}
const fade = (c, a) => {   // "#rrggbb" → rgba
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return c;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const tick = (t, type) => {
  const s = tStr(t), y = s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
  if (type === 0) return y;
  if (type === 1) return GEP.en ? MON[m - 1] : m + "月";
  if (type === 2) return String(d);
  return null;
};
function chartSize() { const small = innerWidth < 640; return { main: small ? 330 : 430, sub: small ? 92 : 112 }; }

function build(keep) {
  if (!CUR.b0) return;
  const C = colors(), tf = st.tf, cur = curOf(CUR.y);
  labelFont = "11px " + C.font;
  const b = tfBars(tf), n = b.n, time = b.t;
  const disp = st.type === "heikin" ? S.heikin(b) : b;
  const hasVol = b.v.some(v => v > 0);
  const keepRange = keep && chart && CH && CH.tf === tf ? chart.timeScale().getVisibleLogicalRange() : null;
  if (chart) { chart.remove(); chart = null; }
  const subs = SUBS.filter(([id]) => st.ind[id]);
  const sz = chartSize();
  $("chart").style.height = (sz.main + subs.length * sz.sub + 28) + "px";
  chart = LW.createChart($("chart"), {
    autoSize: true,
    layout: { background: { type: "solid", color: C.bg }, textColor: C.text, fontSize: 11, fontFamily: C.font, attributionLogo: true,
      panes: { separatorColor: C.sep, separatorHoverColor: fade(C.axis, 0.5), enableResize: true } },
    grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
    rightPriceScale: { borderColor: C.sep, mode: st.log ? LW.PriceScaleMode.Logarithmic : LW.PriceScaleMode.Normal },
    timeScale: { borderColor: C.sep, rightOffset: st.ind.ichi ? 28 : 5, minBarSpacing: 0.02, tickMarkFormatter: tick },
    crosshair: { mode: LW.CrosshairMode.Normal },
    localization: { locale: LOCALE, timeFormatter: t => barDate(tStr(t), tf) }
  });
  const last = b.c[n - 1];
  const pf = { type: "custom", formatter: p => fp(p, cur), minMove: last < 10 ? 0.0001 : 0.01 };
  const LG = [], SUB = [];

  // 主图
  let main;
  if (st.type === "line") {
    main = chart.addSeries(LW.LineSeries, { color: C.ink, lineWidth: 2, priceFormat: pf, crosshairMarkerRadius: 3 });
    main.setData(time.map((t, i) => ({ time: t, value: b.c[i] })));
  } else if (st.type === "bars") {
    main = chart.addSeries(LW.BarSeries, { upColor: C.up, downColor: C.dn, thinBars: false, priceFormat: pf });
    main.setData(time.map((t, i) => ({ time: t, open: b.o[i], high: b.h[i], low: b.l[i], close: b.c[i] })));
  } else {
    const hollow = st.type === "hollow";
    main = chart.addSeries(LW.CandlestickSeries, {
      upColor: hollow ? "rgba(0,0,0,0)" : C.up, downColor: C.dn, borderUpColor: C.up, borderDownColor: C.dn, wickUpColor: C.up, wickDownColor: C.dn, priceFormat: pf
    });
    main.setData(time.map((t, i) => ({ time: t, open: disp.o[i], high: disp.h[i], low: disp.l[i], close: disp.c[i] })));
  }
  chart.priceScale("right", 0).applyOptions({ scaleMargins: { top: 0.08, bottom: st.ind.vol && hasVol ? 0.2 : 0.06 } });

  const pts = (arr, shift = 0) => {
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const j = i + shift;
      if (j < 0 || j >= n || arr[i] == null || !isFinite(arr[i])) continue;
      out.push({ time: time[j], value: arr[i] });
    }
    return out;
  };
  const line = (arr, color, pane = 0, o = {}) => {
    const s = chart.addSeries(LW.LineSeries, Object.assign({
      color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: pane ? subPf : pf
    }, o), pane);
    s.setData(o.data || pts(arr, o.shift || 0));
    return s;
  };
  const subPf = { type: "price", precision: 2, minMove: 0.01 };

  // 成交量（叠在主图下面）
  if (st.ind.vol && hasVol) {
    const vs = chart.addSeries(LW.HistogramSeries, { priceScaleId: "vol", priceFormat: { type: "custom", formatter: fvol }, lastValueVisible: false, priceLineVisible: false }, 0);
    chart.priceScale("vol", 0).applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false });
    const cu = fade(C.up, 0.45), cd = fade(C.dn, 0.45);
    vs.setData(time.map((t, i) => ({ time: t, value: b.v[i], color: b.c[i] >= b.o[i] ? cu : cd })));
    LG.push({ l: T("量", "Vol"), c: null, a: b.v, f: fvol });
  }
  if (st.ind.ma) maPeriods(tf).forEach((p, k) => {   // 从短到长：蓝、橙、灰（设置在指标面板最上面）
    const a = S.sma(b.c, p), c = [C.blue, C.orange, C.gray][k];
    line(a, c); LG.push({ l: "MA" + p, c, a });
  });
  if (st.ind.ema) [[20, C.teal], [50, C.pink]].forEach(([p, c]) => { const a = S.ema(b.c, p); line(a, c); LG.push({ l: "EMA" + p, c, a }); });
  let bollD = null, ichiD = null;
  if (st.ind.boll) {
    bollD = S.boll(b.c);
    line(bollD.up, C.teal); line(bollD.lo, C.teal); line(bollD.mid, C.teal, 0, { lineStyle: LW.LineStyle.Dashed });
    LG.push({ l: "BOLL", c: C.teal, a: bollD.mid, x: i => [bollD.up[i], bollD.lo[i]] });
  }
  if (st.ind.ichi) {
    ichiD = S.ichimoku(b);
    line(ichiD.tenkan, C.blue); line(ichiD.kijun, C.pink);
    line(null, C.amber, 0, { data: pts(b.c, -ichiD.shift) });   // 迟行线：收盘价画在 26 根以前
    LG.push({ l: T("转换", "Conv"), c: C.blue, a: ichiD.tenkan }, { l: T("基准", "Base"), c: C.pink, a: ichiD.kijun });
  }
  if (st.ind.st) {
    const s = S.supertrend(b);
    const part = d => time.map((t, i) => s.dir[i] === d && s.line[i] != null ? { time: t, value: s.line[i] } : { time: t });
    line(null, C.up, 0, { data: part(1), lineWidth: 2 }); line(null, C.dn, 0, { data: part(-1), lineWidth: 2 });
    LG.push({ l: "SuperTrend", c: C.ink, a: s.line });
  }
  if (st.ind.sar) {
    const s = S.psar(b);
    line(null, C.gray, 0, { data: time.map((t, i) => s.sar[i] == null ? { time: t } : { time: t, value: s.sar[i], color: s.dir[i] > 0 ? C.up : C.dn }), lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 1.6 });
    LG.push({ l: "SAR", c: C.gray, a: s.sar });
  }
  if (st.ind.don) {
    const d = S.donchian(b);
    line(d.up, C.amber); line(d.lo, C.amber); line(d.mid, C.amber, 0, { lineStyle: LW.LineStyle.Dotted });
    LG.push({ l: T("唐奇安", "Donchian"), c: C.amber, a: d.mid, x: i => [d.up[i], d.lo[i]] });
  }
  let avSeries = null, avData = null;
  if (st.ind.avwap && hasVol) {
    if (!CUR.av || CUR.av < time[0]) {   // 默认从最近一年的最低点开始
      let k = Math.max(0, n - (tf === "D" ? 250 : tf === "W" ? 52 : 12));
      for (let i = k; i < n; i++) if (b.l[i] < b.l[k]) k = i;
      CUR.av = time[k];
    }
    let from = time.findIndex(t => t >= CUR.av); if (from < 0) from = n - 1;
    avData = S.anchoredVwap(b, from);
    avSeries = line(avData, C.violet, 0, { lineWidth: 2 });
    LG.push({ l: "VWAP", c: C.violet, a: avData });
  }

  // 背后的填充：布林带、云图、成交量分布、斐波那契
  const ts = chart.timeScale();
  const painter = new Painter((ctx, size) => {
    const vr = ts.getVisibleLogicalRange();
    if (!vr) return;
    const i0 = Math.max(0, Math.floor(vr.from)), i1 = Math.min(n - 1, Math.ceil(vr.to));
    const X = i => ts.logicalToCoordinate(i), Y = p => main.priceToCoordinate(p);
    if (bollD) fillBetween(ctx, bollD.up, bollD.lo, i0, i1, 0, () => C.band, X, Y);
    if (ichiD) {
      const sh = ichiD.shift;
      fillBetween(ctx, ichiD.spanA, ichiD.spanB, Math.max(0, i0 - sh - 1), Math.min(n - 1, Math.ceil(vr.to) - sh + 1), sh, (a, z) => a >= z ? C.upSoft : C.dnSoft, X, Y, [fade(C.up, 0.7), fade(C.dn, 0.7)]);
    }
    if (st.ind.vp && hasVol && i1 > i0 + 5) {
      const vp = S.volumeProfile(b, i0, i1, 36);
      if (vp) {
        const maxV = Math.max(...vp.vol), W = size.width * 0.22;
        vp.vol.forEach((v, k) => {
          const pLo = vp.lo + k * vp.size, pHi = pLo + vp.size, y1 = Y(pHi), y2 = Y(pLo);
          if (y1 == null || y2 == null) return;
          const w = W * v / maxV, tol = vp.size * 1e-6, inVA = pLo >= vp.vaLo - tol && pHi <= vp.vaHi + tol;
          ctx.fillStyle = inVA ? C.vpIn : C.vpOut;
          ctx.fillRect(size.width - w, Math.min(y1, y2) + 0.5, w, Math.max(1, Math.abs(y2 - y1) - 1));
        });
        const yp = Y(vp.pocPrice);
        if (yp != null) {
          ctx.strokeStyle = C.amber; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(0, yp); ctx.lineTo(size.width, yp); ctx.stroke(); ctx.setLineDash([]);
          label(ctx, "POC " + fp(vp.pocPrice, cur), size.width - W - 4, yp - 3, C.amber, "right");
        }
      }
    }
    if (st.ind.fib && i1 > i0 + 5) {
      const f = S.fibonacci(b, i0, i1), xs = X(Math.min(f.iH, f.iL));
      if (xs != null) f.levels.forEach(lv => {
        const y = Y(lv.price); if (y == null) return;
        ctx.strokeStyle = fade(C.amber, lv.r === 0 || lv.r === 1 ? 0.9 : 0.6); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(xs, y); ctx.lineTo(size.width, y); ctx.stroke();
        label(ctx, (lv.r * 100).toFixed(1) + "%  " + fp(lv.price, cur), xs + 4, y - 3, C.amber, "left");
      });
    }
  });
  main.attachPrimitive(painter);

  // 支撑 / 阻力
  if (st.ind.sr) {
    const lv = S.levels(b, tf === "D" ? 250 : tf === "W" ? 104 : 60);
    lv.res.forEach(x => main.createPriceLine({ price: x.price, color: C.gray, lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: true, title: T("阻力", "R") }));
    lv.sup.forEach(x => main.createPriceLine({ price: x.price, color: C.gray, lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: true, title: T("支撑", "S") }));
  }

  // 信号标记
  const mk = MARKS.find(m => m[0] === st.mk);
  if (mk && mk[3].length) {
    const sb = sigBars(tf), ms = [];
    for (const s of signals(tf)) if (mk[3].includes(s.id)) for (const i of s.list) {
      ms.push({ time: sb.t[i], position: s.dir > 0 ? "belowBar" : "aboveBar", color: s.dir > 0 ? C.up : C.dn, shape: s.dir > 0 ? "arrowUp" : "arrowDown", text: t2(MARK_TXT[s.id] || [s.zh, s.en]), size: 0.8 });
    }
    ms.sort((a, z) => a.time < z.time ? -1 : a.time > z.time ? 1 : 0);
    LW.createSeriesMarkers(main, ms);
  }

  // 副图
  let pane = 0;
  for (const [id] of subs) {
    if ((id === "obv" || id === "mfi") && !hasVol) continue;
    pane++;
    const items = [];
    const L = (arr, c, l, o) => { const s = line(arr, c, pane, o); items.push({ l, c, a: arr, f: o && o.fmt }); return s; };
    const guide = (s, v) => s.createPriceLine({ price: v, color: C.axis, lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: false });
    let title = "";
    if (id === "macd") {
      const m = S.macd(b.c), dp = Math.abs(last) >= 1000 ? 1 : Math.abs(last) >= 100 ? 2 : 3;
      const mf = { type: "custom", formatter: p => p.toFixed(dp), minMove: Math.pow(10, -dp) };
      const h = chart.addSeries(LW.HistogramSeries, { priceFormat: mf, priceLineVisible: false, lastValueVisible: false }, pane);
      h.setData(time.map((t, i) => m.hist[i] == null ? { time: t } : {
        time: t, value: m.hist[i], color: m.hist[i] >= 0 ? (i && m.hist[i] < m.hist[i - 1] ? fade(C.up, 0.45) : C.up) : (i && m.hist[i] > m.hist[i - 1] ? fade(C.dn, 0.45) : C.dn) }));
      L(m.dif, C.blue, "DIF", { priceFormat: mf, fmt: p => p.toFixed(dp) }); L(m.dea, C.orange, "DEA", { priceFormat: mf, fmt: p => p.toFixed(dp) });
      items.push({ l: T("柱", "Hist"), c: null, a: m.hist, f: p => p.toFixed(dp) });
      title = "MACD 12 26 9";
    } else if (id === "rsi") {
      const s = L(S.rsi(b.c), C.violet, "RSI"); guide(s, 70); guide(s, 30); title = "RSI 14";
    } else if (id === "kdj") {
      const k = S.kdj(b), s = L(k.k, C.blue, "K"); L(k.d, C.orange, "D"); L(k.j, C.violet, "J"); guide(s, 80); guide(s, 20); title = "KDJ 9 3 3";
    } else if (id === "srsi") {
      const k = S.stochRsi(b.c), s = L(k.k, C.blue, "K"); L(k.d, C.orange, "D"); guide(s, 80); guide(s, 20); title = T("随机 RSI 14 14 3 3", "Stoch RSI 14 14 3 3");
    } else if (id === "dmi") {
      const d = S.dmi(b), s = L(d.pdi, C.up, "+DI"); L(d.mdi, C.dn, "−DI"); L(d.adx, C.ink, "ADX", { lineWidth: 2 }); guide(s, 20); title = "DMI 14";
    } else if (id === "atr") {
      L(S.atr(b), C.teal, "ATR", { priceFormat: pf }); items[0].f = p => fp(p, cur); title = "ATR 14";
    } else if (id === "obv") {
      L(S.obv(b), C.blue, "OBV", { priceFormat: { type: "custom", formatter: fvol } }); items[0].f = fvol; title = "OBV";
    } else if (id === "cci") {
      const s = L(S.cci(b), C.violet, "CCI"); guide(s, 100); guide(s, -100); title = "CCI 20";
    } else if (id === "wr") {
      const s = L(S.willr(b), C.violet, "%R"); guide(s, -20); guide(s, -80); title = T("威廉 %R 14", "Williams %R 14");
    } else if (id === "mfi") {
      const s = L(S.mfi(b), C.teal, "MFI"); guide(s, 80); guide(s, 20); title = "MFI 14";
    }
    chart.priceScale("right", pane).applyOptions({ scaleMargins: { top: 0.12, bottom: 0.08 } });
    SUB.push({ title, items });
  }
  const panes = chart.panes();
  panes.forEach((p, k) => p.setStretchFactor(k ? sz.sub : sz.main));
  $("chart").style.height = (sz.main + SUB.length * sz.sub + 28) + "px";

  CH = { tf, b, disp, n, cur, main, LG, SUB, avSeries, setAv: i => {
    CUR.av = time[i]; avData = S.anchoredVwap(b, i); avSeries.setData(pts(avData));
    const it = LG.find(x => x.l === "VWAP"); if (it) it.a = avData; legend(null);
  } };
  $("subLegends").innerHTML = SUB.map((s, k) => `<div class="sublg" id="sublg${k}"></div>`).join("");
  chart.subscribeCrosshairMove(p => legend(p && p.time !== undefined && p.logical != null ? Math.round(p.logical) : null));
  chart.subscribeClick(p => { if (st.ind.avwap && CH.avSeries && p && p.logical != null && p.time !== undefined) CH.setAv(Math.max(0, Math.min(n - 1, Math.round(p.logical)))); });
  if (keepRange) ts.setVisibleLogicalRange(keepRange);
  legend(null);
  requestAnimationFrame(placeSubLegends);
  $("chartNote").textContent = chartNote();
}

let labelFont = "11px sans-serif";
function label(ctx, text, x, y, color, align) {
  ctx.font = labelFont;
  ctx.textAlign = align; ctx.textBaseline = "bottom";
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
// 两条线之间填色（遇到空值断开）；shift：第 j 个值画在第 j + shift 根 K 线的位置（云图往后挪 26 根）
function fillBetween(ctx, a, z, j0, j1, shift, colorOf, X, Y, edge) {
  let seg = [];
  const flush = () => {
    if (seg.length > 1) {
      for (let k = 1; k < seg.length; k++) {
        const p = seg[k - 1], q = seg[k];
        ctx.fillStyle = colorOf(p.av, p.zv);
        ctx.beginPath(); ctx.moveTo(p.x, p.ya); ctx.lineTo(q.x, q.ya); ctx.lineTo(q.x, q.yz); ctx.lineTo(p.x, p.yz); ctx.closePath(); ctx.fill();
      }
      if (edge) {
        ctx.lineWidth = 1;
        [["ya", edge[0]], ["yz", edge[1]]].forEach(([key, c]) => {
          ctx.strokeStyle = c; ctx.beginPath(); seg.forEach((p, k) => k ? ctx.lineTo(p.x, p[key]) : ctx.moveTo(p.x, p[key])); ctx.stroke();
        });
      }
    }
    seg = [];
  };
  for (let j = j0; j <= j1; j++) {
    const av = a[j], zv = z[j];
    const x = X(j + shift), ya = av == null ? null : Y(av), yz = zv == null ? null : Y(zv);
    if (x == null || ya == null || yz == null) { flush(); continue; }
    seg.push({ x, ya, yz, av, zv });
  }
  flush();
}

function legend(i) {
  if (!CH) return;
  const { b, n, cur, tf } = CH;
  if (i == null || i < 0 || i >= n) i = n - 1;
  const pc = i ? b.c[i - 1] : null, r = pc ? b.c[i] / pc - 1 : null;
  const o = CH.disp;   // 平均 K 线时图上显示的是平均后的开高低收
  const row1 = `<span class="lgi"><b>${esc(nameOf(D.by[CUR.y]))}</b> · ${t2(TF_NAME[tf])} · ${esc(barDate(b.t[i], tf))}</span>
    <span class="lgi ohl">${T("开", "O")} <b>${fp(o.o[i], cur)}</b></span><span class="lgi ohl">${T("高", "H")} <b>${fp(o.h[i], cur)}</b></span>
    <span class="lgi ohl">${T("低", "L")} <b>${fp(o.l[i], cur)}</b></span><span class="lgi">${T("收", "C")} <b>${fp(st.type === "heikin" ? o.c[i] : b.c[i], cur)}</b></span>
    <span class="lgi">${chg(r)}</span>`;
  const val = (it) => {
    const v = it.a[i];
    if (v == null) return "—";
    const f = it.f || (x => fp(x, cur));
    return f(v) + (it.x ? " " + it.x(i).map(x => x == null ? "—" : f(x)).join(" / ") : "");
  };
  const sw = c => c ? `<i class="sw" style="background:${c}"></i>` : "";
  const row2 = CH.LG.map(it => `<span class="lgi">${sw(it.c)}${esc(it.l)} <b>${val(it)}</b></span>`).join("");
  $("legend").innerHTML = `<div class="row">${row1}</div>${row2 ? `<div class="row">${row2}</div>` : ""}`;
  CH.SUB.forEach((s, k) => {
    const el = $("sublg" + k); if (!el) return;
    el.innerHTML = `<span class="lgi"><b>${esc(s.title)}</b></span>` + s.items.map(it => {
      const v = it.a[i];
      return `<span class="lgi">${sw(it.c)}${esc(it.l)} <b>${v == null ? "—" : (it.f ? it.f(v) : v.toFixed(2))}</b></span>`;
    }).join("");
  });
}
function placeSubLegends() {
  if (!chart || !CH) return;
  const panes = chart.panes(), top0 = $("chartWrap").getBoundingClientRect().top;
  let acc = 0;
  panes.forEach((p, k) => {
    const h = p.getHeight();
    if (k) {
      const el = $("sublg" + (k - 1)), pe = p.getHTMLElement && p.getHTMLElement();
      const y = pe ? pe.getBoundingClientRect().top - top0 : acc;
      if (el) el.style.top = (y + 2) + "px";
    }
    acc += h + 1;
  });
}
function chartNote() {
  const b = CH.b, s = D.by[CUR.y];
  const parts = [T(`${t2(TF_NAME[CH.tf])}，${GEP.fmt.day(b.t[0])} 起，共 ${b.n} 根`, `${t2(TF_NAME[CH.tf])} bars from ${GEP.fmt.day(b.t[0])}, ${b.n} in all`)];
  if (!b.v.some(v => v > 0)) parts.push(T("数据源没有这个指数的成交量", "The data source has no volume for this index"));
  const tooLong = st.ind.ma ? maPeriods(CH.tf).filter(p => p > b.n) : [];
  if (tooLong.length) parts.push(T(`只有 ${b.n} 根，不够画 ${tooLong.map(p => "MA" + p).join("、")}`, `only ${b.n} bars, too few for ${tooLong.map(p => "MA" + p).join(", ")}`));
  if (st.ind.avwap) parts.push(T("VWAP 从 ", "VWAP from ") + barDate(CUR.av, CH.tf) + T(" 开始（点图上任意一根 K 线可以换）", " (click any bar to move it)"));
  if (isIdx(s) && st.ind.vp) parts.push(T("指数的成交量分布只作参考", "volume profile on an index is only a rough guide"));
  return parts.join(" · ");
}
function applyRange() {
  if (!chart || !CH) return;
  const { n, b, tf } = CH, ts = chart.timeScale(), right = n - 1 + (st.ind.ichi ? 28 : 4);
  const R = RANGES.find(r => r[0] === st.range) || RANGES[2];
  if (!R[3]) { ts.setVisibleLogicalRange({ from: -1, to: right }); return; }
  const lastD = b.t[n - 1];
  const cut = new Date(Date.UTC(+lastD.slice(0, 4), +lastD.slice(5, 7) - 1 - R[3], +lastD.slice(8, 10))).toISOString().slice(0, 10);
  let i0 = b.t.findIndex(t => t >= cut);
  if (i0 < 0) i0 = 0;
  i0 = Math.min(i0, Math.max(0, n - (tf === "D" ? 40 : 24)));   // 至少显示几十根
  ts.setVisibleLogicalRange({ from: i0 - 0.5, to: right });
}

// ============================================================
//  技术面评分（日、周、月）
// ============================================================
const LEVEL = { 2: ["强烈看多", "Strongly bullish", "up"], 1: ["偏多", "Bullish", "up"], 0: ["中性", "Neutral", ""], "-1": ["偏空", "Bearish", "dn"], "-2": ["强烈看空", "Strongly bearish", "dn"] };
const RB_H = { D: 20, W: 4, M: 3 };
function rateOf(tf) {
  if (CUR.rate[tf]) return CUR.rate[tf];
  const b = sigBars(tf), rs = S.ratingSeries(b), i = b.n - 1;
  return (CUR.rate[tf] = { all: rs.all[i], ma: rs.ma[i], osc: rs.osc[i], bt: S.ratingBacktest(b, rs.all, RB_H[tf], tf === "D" ? 5 : 1) });
}
function renderRates() {
  const hName = { D: ["20 个交易日（约 1 个月）", "20 trading days (about a month)"], W: ["4 周", "4 weeks"], M: ["3 个月", "3 months"] };
  $("rates").innerHTML = ["D", "W", "M"].map(tf => {
    const r = rateOf(tf), lv = LEVEL[S.ratingLevel(r.all)], x = r.all == null ? 50 : (r.all + 1) * 50;
    const bt = r.bt;
    const btTxt = !bt ? T("历史太短，没法检验。", "Not enough history to check.")
      : T(`过去 ${bt.calls} 次评分偏多或偏空时，${hName[tf][0]}后方向对了 <b>${share(bt.acc)}</b>（照常见涨跌比例瞎猜约 ${share(bt.base)}）${bt.acc - bt.base >= 0.05 ? "，比瞎猜好一些" : bt.acc - bt.base <= -0.03 ? "，还不如瞎猜" : "，和瞎猜差不多"}。`,
          `Of ${bt.calls} past bullish or bearish readings, <b>${share(bt.acc)}</b> got the direction right ${hName[tf][1]} later (a blind guess at the usual up/down odds: about ${share(bt.base)})${bt.acc - bt.base >= 0.05 ? ", a little better than guessing" : bt.acc - bt.base <= -0.03 ? ", worse than guessing" : ", about the same as guessing"}.`);
    const f = v => v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(2);
    return `<div class="rate${tf === st.tf ? " cur" : ""}">
      <b>${t2(TF_NAME[tf])}</b>
      <div class="gauge" role="img" aria-label="${esc(T("评分 ", "Rating ") + f(r.all))}"><i style="left:${x.toFixed(1)}%"></i></div>
      <span class="dir ${lv[2]}">${lv[2] === "up" ? "▲" : lv[2] === "dn" ? "▼" : "■"} ${T(lv[0], lv[1])}</span>
      <div class="gauge-ends"><span>−1</span><span>0</span><span>+1</span></div>
      <div class="sub2">${T("综合", "Overall")} <b>${f(r.all)}</b> · ${T("均线", "MAs")} ${f(r.ma)} · ${T("震荡指标", "Oscillators")} ${f(r.osc)}<br><span class="muted">${btTxt}</span></div>
    </div>`;
  }).join("");
}

// ============================================================
//  基本面：美国证监会 SEC 的财报数字（美股和日、韩、欧 ADR；scripts/update_fundamentals.rb）
// ============================================================
const CUR_NAME = { USD: ["美元", "USD"], EUR: ["欧元", "EUR"], JPY: ["日元", "JPY"], KRW: ["韩元", "KRW"] };
const FRAC = { 0.5: "1/2", 0.25: "1/4", 0.2: "1/5", 0.6: "3/5", 0.555556: "5/9" };
// 大数：中文用 亿 / 万亿，英文用 M / B / T
function money(v, cur) {
  if (v == null || !isFinite(v)) return "—";
  const a = Math.abs(v), c = CUR_NAME[cur] || [cur, cur];
  const [d, u] = GEP.en ? (a >= 1e12 ? [1e12, "T"] : a >= 1e9 ? [1e9, "B"] : [1e6, "M"])
    : (a >= 1e12 ? [1e12, " 万亿"] : a >= 1e8 ? [1e8, " 亿"] : [1e4, " 万"]);
  const x = v / d, dp = Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2;
  return GEP.en ? `${nf(x, dp)}${u} ${c[1]}` : `${nf(x, dp)}${u}${c[0]}`;
}
const FORM_NAME = { "10-K": ["年报（10-K）", "annual report (10-K)"], "10-Q": ["季报（10-Q）", "quarterly report (10-Q)"],
  "20-F": ["年报（20-F）", "annual report (20-F)"], "40-F": ["年报（40-F）", "annual report (40-F)"] };
function renderFund() {
  const f = D.fund && D.fund[st.sym];
  $("fundCard").hidden = !f;
  if (!f) return;
  const s = D.by[st.sym], cur = f.cur, cn = CUR_NAME[cur] || [cur, cur], fy = f.basis === "fy";
  const per = fy ? T("年度", "full year") : T("近四季", "last 4 quarters");
  const yoy = r => r == null || !isFinite(r) ? "" : T("比上一年 ", "vs a year earlier ") + chg(r, 0);
  const tile = (k, v, sub) => `<div><span class="k">${k}</span><span class="v">${v}</span><small>${sub || ""}</small></div>`;
  const epsTxt = f.eps == null ? "—" : `${fp(f.eps, cur)} ${T(cn[0], cn[1])}`;
  const ads = f.ads != null ? (FRAC[f.ads] || String(f.ads)) : null;
  let peSub = "";
  if (f.eps == null) peSub = T("SEC 的数据里没有这家的每股收益（几类股份分开报），所以不算", "SEC's data has no earnings per share for this company (it reports several share classes separately)");
  else if (s.adr && (cur !== "USD" || f.ads !== 1))
    peSub = T(`股价 ÷ 每份 ADR 的收益 ${fp(f.eps_usd, "USD")} 美元（每股 ${epsTxt} × ${ads} 股${cur !== "USD" ? ` ÷ 汇率 ${nf(f.fx, cur === "EUR" ? 4 : 2)}` : ""}）`,
              `price ÷ earnings per ADR, ${fp(f.eps_usd, "USD")} USD (${epsTxt} per share × ${ads}${cur !== "USD" ? ` ÷ ${nf(f.fx, cur === "EUR" ? 4 : 2)}` : ""})`);
  else peSub = T(`股价 ÷ 每股收益（${per} ${epsTxt}）`, `price ÷ earnings per share (${per}: ${epsTxt})`);
  const epsYoy = f.eps != null && f.eps0 > 0 ? f.eps / f.eps0 - 1 : null;
  $("fund").innerHTML = [
    tile(T("市盈率", "P/E"), f.eps == null ? "—" : f.pe == null ? T("亏损", "Loss") : nf(f.pe, 1), peSub),
    tile(T("市净率", "P/B"), f.pb == null ? "—" : nf(f.pb, f.pb >= 10 ? 1 : 2), f.pb == null ? "" : T("股价 ÷ 每股净资产（约）", "price ÷ book value per share (approx.)")),
    tile(T(`营收（${per}）`, `Revenue (${per})`), money(f.rev, cur), f.rev == null ? T("银行等金融公司的财报里没有通常的“营收”一项", "banks and similar firms don't report a usual revenue line") : yoy(f.rev_yoy)),
    tile(T(`净利润（${per}）`, `Net income (${per})`), money(f.ni, cur), yoy(f.ni_yoy)),
    tile(T("净利率", "Net margin"), f.margin == null ? "—" : (f.margin * 100).toFixed(1) + "%", f.margin == null ? "" : T("净利润 ÷ 营收", "net income ÷ revenue")),
    tile(T(`每股收益（${per}）`, `EPS (${per})`), epsTxt, yoy(epsYoy))
  ].join("");
  const fx = D.fundFx;
  $("fundHint").innerHTML = T(`美国证监会（SEC）收到的公司财报里的数字（公开的 XBRL 数据），每周自动更新。${fy ? "这家在美国只交年报，只有每年的数字。" : "美股用最近四个季度合计。"}市盈率、市净率用最新收盘价 ${fp(f.px, "USD")} 美元（${day(f.px_date)}）算。`
      + (cur !== "USD" && fx ? `金额是${cn[0]}；换成美元用欧洲央行 ${day(fx.date)} 的汇率（1 美元 = ${nf(f.fx, cur === "EUR" ? 4 : 2)} ${cn[0]}）。` : "")
      + (s.adr ? `1 份 ADR = ${ads} 股原股。` : ""),
    `Figures from the filings companies make with the US Securities and Exchange Commission (SEC; public XBRL data), updated weekly. ${fy ? "This company files only annual reports in the US, so the figures are yearly." : "US companies' figures add up the last four quarters."} P/E and P/B use the latest close, ${fp(f.px, "USD")} USD (${day(f.px_date)}).`
      + (cur !== "USD" && fx ? ` Amounts are in ${cn[1]}; converted to US dollars at the ECB rate of ${day(fx.date)} (1 USD = ${nf(f.fx, cur === "EUR" ? 4 : 2)} ${cn[1]}).` : "")
      + (s.adr ? ` 1 ADR = ${ads} ${f.ads < 1 ? "of an ordinary share" : f.ads === 1 ? "ordinary share" : "ordinary shares"}.` : ""));
  const fn = FORM_NAME[f.form.replace("/A", "")] || [f.form, f.form];
  const stale = (Date.now() - new Date(f.end + "T00:00:00Z")) / 864e5 > (fy ? 470 : 200);
  $("fundNote").innerHTML = T(`财报：${fn[0]}，截至 ${day(f.end)}，${day(f.filed)} 交给 SEC · <a href="${esc(f.url)}" target="_blank" rel="noopener">看原文</a>。`,
      `Filing: ${fn[1]} for the period to ${day(f.end)}, filed with the SEC on ${day(f.filed)} · <a href="${esc(f.url)}" target="_blank" rel="noopener">view the filing</a>.`)
    + (stale ? ` <span class="stale">${T("⚠ SEC 的数据里这家最新只到这一期，更新的财报还没被收录，数字可能过时。", "⚠ This is the latest period in SEC's data; newer reports haven't been added yet, so the figures may be out of date.")}</span>` : "")
    + `<br>${T("只看财报数字不能决定买卖；不是投资建议。", "Financial figures alone can't tell you whether to buy or sell. Not financial advice.")}`;
}

// ============================================================
//  关键价位（日 K）
// ============================================================
function renderLevels() {
  const b = tfBars("D"), n = b.n, cur = curOf(CUR.y), p = b.c[n - 1];
  const lv = S.levels(b, 250);
  const pctFrom = x => ` <small class="muted">${pctS(x / p - 1, 1)}</small>`;
  const lst = (arr, word) => arr.length ? arr.map(x => `<span>${fp(x.price, cur)}${pctFrom(x.price)} <small class="muted">${T(`碰过 ${x.touches} 次`, `${x.touches} touch${x.touches > 1 ? "es" : ""}`)}</small></span>`).join("")
    : `<span class="muted">${word}</span>`;
  const i0 = Math.max(0, n - 250), hasVol = b.v.some(v => v > 0);
  const vp = hasVol ? S.volumeProfile(b, i0, n - 1, 40) : null;
  const fib = S.fibonacci(b, i0, n - 1);
  const atr = S.atr(b)[n - 1];
  const mas = maPeriods("D").map(k => ({ k, v: S.sma(b.c, k)[n - 1] })).filter(m => m.v != null);   // 跟着均线设置（这张卡片看日 K，用日线的三条）
  const pos = Math.max(0, Math.min(1, lv.pos));
  $("levels").innerHTML = `
    <div class="lv-row"><b>${T("一年区间", "1-year range")}</b><div>
      <div class="rbar"><div class="rbar-track"><span class="rbar-dot" style="left:${(pos * 100).toFixed(1)}%"></span></div>
      <div class="rbar-ends"><span>${T("最低 ", "Low ")}${fp(lv.lo, cur)}<br>${day(lv.loDate)}</span><span>${T("最高 ", "High ")}${fp(lv.hi, cur)}<br>${day(lv.hiDate)}</span></div></div>
      ${T(`现在 ${fp(p, cur)}，在一年区间的 ${Math.round(pos * 100)}% 位置，离最高 ${pctS(p / lv.hi - 1, 1)}。`, `Now ${fp(p, cur)}, ${Math.round(pos * 100)}% of the way up the year's range, ${pctS(p / lv.hi - 1, 1)} from the high.`)}
    </div></div>
    <div class="lv-row"><b>${T("上方阻力", "Resistance")}</b><div class="pp">${lst(lv.res, T("上方没有明显的阻力（接近新高）", "none clear above (near a new high)"))}</div></div>
    <div class="lv-row"><b>${T("下方支撑", "Support")}</b><div class="pp">${lst(lv.sup, T("下方没有明显的支撑（接近新低）", "none clear below (near a new low)"))}</div></div>
    ${vp ? `<div class="lv-row"><b>${T("成交最密集", "Most traded")}</b><div>${fp(vp.pocPrice, cur)}${pctFrom(vp.pocPrice)}<br><span class="muted">${T(`一年里七成的成交在 ${fp(vp.vaLo, cur)} – ${fp(vp.vaHi, cur)} 之间（价值区）`, `70% of the year's volume traded between ${fp(vp.vaLo, cur)} and ${fp(vp.vaHi, cur)} (value area)`)}</span></div></div>` : ""}
    <div class="lv-row"><b>${T("斐波那契", "Fibonacci")}</b><div class="pp">${fib.levels.filter(x => x.r > 0 && x.r < 1).map(x => `<span>${(x.r * 100).toFixed(1)}% <b>${fp(x.price, cur)}</b></span>`).join("")}
      <span class="muted" style="flex-basis:100%">${fib.upMove ? T("一年里先低后高：上面是从最高点回落的回撤位", "the year went from low to high: these are pullback levels from the high") : T("一年里先高后低：上面是从最低点反弹的回升位", "the year went from high to low: these are bounce levels from the low")}</span></div></div>
    <div class="lv-row"><b>${T("均线位置", "vs averages")}</b><div class="pp">${mas.map(m => `<span>${T(m.k + " 日线", m.k + "-day")} ${fp(m.v, cur)} <span class="${ud(p - m.v)}">${p >= m.v ? T("在上方", "above") : T("在下方", "below")} ${pctS(p / m.v - 1, 1)}</span></span>`).join("")}</div></div>
    ${atr ? `<div class="lv-row"><b>${T("日常波动", "Daily swing")}</b><div>${T(`平均每天高低差约 ${fp(atr, cur)}（${(atr / p * 100).toFixed(1)}%，ATR 14）`, `about ${fp(atr, cur)} between high and low on an average day (${(atr / p * 100).toFixed(1)}%, ATR 14)`)}</div></div>` : ""}`;
}

// ============================================================
//  信号和历史检验
// ============================================================
function verdict(st0, dir, min = 8) {
  if (!st0 || st0.n < min) return [T("次数太少，看不出规律", "too few to judge"), ""];
  const e = S.edgeOf(st0, dir);
  // 结论按"方向对了几次"算；如果平均涨跌反而比平时更往相反方向走（例如看跌信号后平均涨得比平时还多），要说出来
  const against = st0.mean != null && st0.baseMean != null && (dir > 0 ? st0.mean < st0.baseMean : st0.mean > st0.baseMean);
  const but = against ? T("（按次数算；平均涨跌反而不如平时）", " (by count; the average move was worse than usual)") : "";
  if (e >= 0.08) return [T("过去明显比平时好", "clearly better than usual") + but, against ? "" : "b"];
  if (e >= 0.03) return [T("过去稍好于平时", "a little better than usual") + but, ""];
  if (e > -0.03) return [T("过去和平时差不多", "about the same as usual"), ""];
  return [T("过去反而不如平时", "worse than usual"), ""];
}
function hit(stx, dir) { return stx.n ? (dir > 0 ? stx.up : 1 - stx.up) : null; }
function base(stx, dir) { return stx.baseUp == null ? null : dir > 0 ? stx.baseUp : 1 - stx.baseUp; }
function agoText(k, tf) {
  if (k === 0) return T("最新一根", "latest bar");
  return tf === "D" ? T(`${k} 个交易日前`, `${k} trading day${k > 1 ? "s" : ""} ago`) : tf === "W" ? T(`${k} 周前`, `${k} week${k > 1 ? "s" : ""} ago`) : T(`${k} 个月前`, `${k} month${k > 1 ? "s" : ""} ago`);
}
function renderSignals() {
  const tf = st.tf, b = sigBars(tf), H = H_OF[tf], HN = H_NAME[tf], all = signals(tf), s0 = D.by[CUR.y];
  const recent = all.filter(s => s.last != null && s.last >= b.n - RECENT[tf]).sort((a, z) => z.last - a.last || z.dir - a.dir);
  $("sigHint").innerHTML = T(`${t2(TF_NAME[tf])}最近 ${RECENT[tf]} 根 K 线里出现的信号。每个信号下面是它 ${b.t[0].slice(0, 4)} 年以来在这只${isIdx(s0) ? "指数" : "股票"}上每次出现后，${HN[1][0]}后的结果，和“随便哪天买入”比。`,
    `Signals on the last ${RECENT[tf]} ${t2(TF_NAME[tf]).toLowerCase()} bars. Under each: what happened ${HN[1][1]} after every time it fired on this ${isIdx(s0) ? "index" : "stock"} since ${b.t[0].slice(0, 4)}, compared with buying on any day.`);
  const mid = H[1];
  $("sigs").innerHTML = recent.length ? recent.map(s => {
    const bt = s.bt[mid], vd = verdict(bt, s.dir), h = hit(bt, s.dir), bs = base(bt, s.dir);
    const word = s.dir > 0 ? T("上涨", "higher") : T("下跌", "lower");
    return `<li class="sig">
      <div class="sig-h"><span class="dir ${s.dir > 0 ? "up" : "dn"}">${s.dir > 0 ? "▲ " + T("看涨", "Bullish") : "▼ " + T("看跌", "Bearish")}</span><b>${esc(T(s.zh, s.en))}</b>
        <span class="muted">${agoText(b.n - 1 - s.last, tf)} · ${esc(barDate(b.t[s.last], tf))}</span></div>
      <div class="why">${esc(t2(s.note))}</div>
      <div class="bt">${bt.n ? T(`过去 ${bt.n} 次，${HN[1][0]}后${word}的有 <b>${share(h)}</b>（平时 ${share(bs)}），平均 ${pctS(bt.mean, 1)}（平时 ${pctS(bt.baseMean, 1)}）→ `,
        `${bt.n} times before: ${word} ${HN[1][1]} later <b>${share(h)}</b> of the time (usually ${share(bs)}), average ${pctS(bt.mean, 1)} (usually ${pctS(bt.baseMean, 1)}) → `) : T("以前没出现过 → ", "never seen before → ")}<b>${vd[0]}</b></div>
    </li>`;
  }).join("") : `<li class="none">${T(`最近 ${RECENT[tf]} 根 K 线里没有出现这 ${S.SIGNALS.length} 种信号中的任何一种。`, `None of the ${S.SIGNALS.length} signals fired on the last ${RECENT[tf]} bars.`)}</li>`;

  // 全部信号的表
  const rows = all.map(s => ({ s, e: S.edgeOf(s.bt[mid], s.dir) })).sort((a, z) => (z.s.bt[mid].n >= 8) - (a.s.bt[mid].n >= 8) || (z.e ?? -9) - (a.e ?? -9));
  $("sigTable").innerHTML = `<thead><tr><th>${T("信号", "Signal")}</th><th>${T("次数", "Times")}</th>${H.map((x, k) => `<th class="${k === 1 ? "" : "hide-s"}">${T(HN[k][0] + "后", HN[k][1] + " later")}</th>`).join("")}<th class="hide-s">${T("最近一次", "Last")}</th></tr></thead><tbody>` +
    rows.map(({ s }) => {
      const cells = H.map((x, k) => {
        const bt = s.bt[x], h = hit(bt, s.dir), bs = base(bt, s.dir), e = S.edgeOf(bt, s.dir);
        const strong = bt.n >= 8 && e >= 0.05;
        return `<td class="${k === 1 ? "" : "hide-s"}">${bt.n ? (strong ? "<b>" : "") + share(h) + (strong ? "</b>" : "") + ` <small>${T("平时", "usual")} ${share(bs)}</small>` : "—"}</td>`;
      }).join("");
      return `<tr><td><span class="${s.dir > 0 ? "up" : "dn"}">${s.dir > 0 ? "▲" : "▼"}</span> ${esc(T(s.zh, s.en))}</td><td>${s.list.length}</td>${cells}<td class="hide-s">${s.last == null ? "—" : esc(barDate(b.t[s.last], tf))}</td></tr>`;
    }).join("") + "</tbody>";
}

// ============================================================
//  六大指数、自选列表
// ============================================================
function sparkSvg(closes) {
  const c = closes.slice(-60), lo = Math.min(...c), hi = Math.max(...c), w = 100, h = 26;
  const pts = c.map((v, i) => `${(i / (c.length - 1) * w).toFixed(1)},${(h - 2 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * (h - 4)).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline class="spark" points="${pts}" vector-effect="non-scaling-stroke"/></svg>`;
}
function renderStrip() {
  $("strip").innerHTML = SIX.filter(y => D.by[y]).map(y => {
    const s = D.by[y], q = quick(y);
    return `<button type="button" class="idx" data-y="${esc(y)}" aria-current="${y === st.sym}">
      <span class="nm">${esc(nameOf(s))}</span><span class="px">${fp(q.c, curOf(y))}</span><span class="ch">${chg(q.d1)}</span>${sparkSvg(D.sum[y].closes)}</button>`;
  }).join("");
}
function renderStripSel() { $("strip").querySelectorAll(".idx").forEach(b => b.setAttribute("aria-current", b.dataset.y === st.sym)); }
$("strip").onclick = e => { const b = e.target.closest("button[data-y]"); if (b) loadSymbol(b.dataset.y); };

function renderSide() {
  const tabs = [["watch", "☆ 自选", "☆ Watchlist"], ...Object.entries(D.markets).map(([m, x]) => [m, x.zh, x.en])];
  $("sideTabs").innerHTML = tabs.map(([id, zh, en]) => `<button type="button" data-v="${id}" aria-pressed="${id === st.side}">${esc(T(zh, en))}</button>`).join("");
  const list = st.side === "watch" ? st.watch.map(y => D.by[y]).filter(Boolean) : D.list.filter(s => s.m === st.side);
  $("wl").innerHTML = list.length ? list.map(s => {
    const q = quick(s.y);
    return `<li><button type="button" data-y="${esc(s.y)}" aria-current="${s.y === st.sym}">
      <span class="n">${isIdx(s) ? "◆ " : ""}${esc(nameOf(s))}</span><span class="p">${fp(q.c, curOf(s.y))}</span>
      <span class="c">${esc(s.y)}${st.side === "watch" ? " · " + esc(mktOf(s)) : ""}</span><span class="ch">${chg(q.d1)}</span></button></li>`;
  }).join("") : `<li class="empty">${T("还没有自选。打开一只，点右上角的“加自选”。", "Your watchlist is empty. Open a symbol and click “Add to watchlist”.")}</li>`;
  $("sideFoot").textContent = st.side === "watch" ? T("自选只存在这个浏览器里。", "The watchlist is saved in this browser only.")
    : T(`${list.length} 只 · ◆ 是指数 · 涨跌是最近一个交易日`, `${list.length} symbols · ◆ marks an index · change is for the latest trading day`);
}
$("sideTabs").onclick = e => { const b = e.target.closest("button[data-v]"); if (b) { st.side = b.dataset.v; save(); renderSide(); } };
$("wl").onclick = e => { const b = e.target.closest("button[data-y]"); if (b) loadSymbol(b.dataset.y); };

// ============================================================
//  选股扫描
// ============================================================
const SCANS = [
  ["all", "全部", "All", () => true],
  ["bull", "技术评分偏多", "Rated bullish", q => q.rating >= 0.1],
  ["bear", "技术评分偏空", "Rated bearish", q => q.rating <= -0.1],
  ["macdx", "MACD 刚金叉", "MACD just crossed up", q => q.macdCross === 1],
  ["macdd", "MACD 刚死叉", "MACD just crossed down", q => q.macdCross === -1],
  ["os", "RSI 超卖 (<30)", "RSI oversold (<30)", q => q.rsi < 30],
  ["ob", "RSI 超买 (>70)", "RSI overbought (>70)", q => q.rsi > 70],
  ["hi", "接近一年新高", "Near 52-week high", q => q.price >= q.hi52 * 0.97],
  ["lo", "接近一年新低", "Near 52-week low", q => q.price <= q.lo52 * 1.03],
  ["above", "站在年线上方", "Above 250-day MA", q => q.ma250 != null && q.price > q.ma250],
  ["below", "跌到年线下方", "Below 250-day MA", q => q.ma250 != null && q.price < q.ma250],
  ["bbx", "布林带外", "Outside Bollinger Bands", q => q.pctB != null && (q.pctB > 1 || q.pctB < 0)],
  ["td9", "神奇九转", "TD setup 9", q => q.tdUp >= 9 || q.tdDn >= 9]
];
const COLS = [
  ["name", "名称", "Name"], ["c", "最新价", "Last"], ["d1", "1日", "1D"], ["m1", "1月", "1M"], ["ytd", "今年", "YTD"], ["y1", "1年", "1Y"],
  ["rsi", "RSI", "RSI"], ["pos52", "一年位置", "52-wk range"], ["rating", "评分", "Rating"]
];
const HIDE_S = new Set(["m1", "ytd", "y1", "rsi", "pos52"]);
const SCAN_SHOW = 25;
let scanAll = false;
$("scanMore").onclick = () => { scanAll = !scanAll; renderScan(); };
function renderScanControls() {
  $("scanChips").innerHTML = SCANS.map(([id, zh, en]) => `<button type="button" class="chip" data-v="${id}" aria-pressed="${id === st.scan}">${esc(T(zh, en))}</button>`).join("");
  $("scanM").innerHTML = `<option value="all">${T("全部", "All")}</option>` + Object.entries(D.markets).map(([m, x]) => `<option value="${m}">${esc(T(x.zh, x.en))}</option>`).join("");
  $("scanM").value = st.scanM; $("scanT").value = st.scanT;
}
$("scanChips").onclick = e => { const b = e.target.closest("button[data-v]"); if (b) { st.scan = b.dataset.v; save(); renderScanControls(); renderScan(); } };
$("scanM").onchange = e => { st.scanM = e.target.value; save(); renderScan(); };
$("scanT").onchange = e => { st.scanT = e.target.value; save(); renderScan(); };
function renderScan() {
  const f = (SCANS.find(s => s[0] === st.scan) || SCANS[0])[3];
  let rows = D.list.filter(s => (st.scanM === "all" || s.m === st.scanM) && (st.scanT === "all" || s.t === st.scanT))
    .map(s => ({ s, q: quick(s.y) })).filter(r => r.q && r.q.price != null && f(r.q));
  const [key, dir] = st.sort;
  const v = r => key === "name" ? nameOf(r.s) : r.q[key];
  rows.sort((a, z) => {
    const x = v(a), y = v(z);
    if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
    return (typeof x === "string" ? x.localeCompare(y, LOCALE) : x - y) * dir;
  });
  $("scanCount").textContent = T(`找到 ${rows.length} 只`, `${rows.length} found`);
  const total = rows.length;
  if (!scanAll && total > SCAN_SHOW) rows = rows.slice(0, SCAN_SHOW);
  $("scanMore").hidden = total <= SCAN_SHOW;
  $("scanMore").textContent = scanAll ? T("只显示前 " + SCAN_SHOW + " 只", "Show top " + SCAN_SHOW + " only") : T(`显示全部 ${total} 只`, `Show all ${total}`);
  const head = COLS.map(([id, zh, en]) => `<th class="${HIDE_S.has(id) ? "hide-s" : ""}"${id === key ? ` aria-sort="${dir > 0 ? "ascending" : "descending"}"` : ""}><button type="button" data-k="${id}">${esc(T(zh, en))}${id === key ? (dir > 0 ? " ↑" : " ↓") : ""}</button></th>`).join("");
  const body = rows.map(({ s, q }) => {
    const lv = LEVEL[S.ratingLevel(q.rating)];
    return `<tr class="go" data-y="${esc(s.y)}" tabindex="0">
      <td><span class="nm">${isIdx(s) ? "◆ " : ""}${esc(nameOf(s))}</span><span class="cd">${esc(s.y)}</span></td>
      <td>${fp(q.c, curOf(s.y))}</td><td>${chg(q.d1)}</td><td class="hide-s">${chg(q.m1, 1)}</td><td class="hide-s">${chg(q.ytd, 1)}</td><td class="hide-s">${chg(q.y1, 1)}</td>
      <td class="hide-s">${q.rsi == null ? "—" : q.rsi.toFixed(0)}</td>
      <td class="hide-s"><span class="posbar" title="${Math.round(q.pos52 * 100)}%"><i style="left:${(Math.max(0, Math.min(1, q.pos52)) * 100).toFixed(0)}%"></i></span></td>
      <td><span class="${lv[2]}">${lv[2] === "up" ? "▲" : lv[2] === "dn" ? "▼" : "■"} ${T(lv[0], lv[1])}</span></td></tr>`;
  }).join("");
  $("scanTable").innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="9" class="muted">${T("现在没有符合条件的。", "Nothing matches right now.")}</td></tr>`}</tbody>`;
}
$("scanTable").addEventListener("click", e => {
  const h = e.target.closest("th button[data-k]");
  if (h) { const k = h.dataset.k; st.sort = st.sort[0] === k ? [k, -st.sort[1]] : [k, k === "name" ? 1 : -1]; save(); renderScan(); return; }
  const r = e.target.closest("tr[data-y]"); if (r) loadSymbol(r.dataset.y, true);
});
$("scanTable").addEventListener("keydown", e => { const r = e.target.closest("tr[data-y]"); if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); loadSymbol(r.dataset.y, true); } });

// ============================================================
//  热力图、指数排行
// ============================================================
function renderHeat() {
  const P = PERIODS.find(p => p[0] === st.heat) || PERIODS[0], cap = P[3], key = P[0];
  seg($("heatSeg"), PERIODS.map(p => p.slice(0, 3)), key, v => { st.heat = v; save(); renderHeat(); });
  const tile = s => {
    const r = quick(s.y)[key];
    let bg = "var(--heat-0)", light = false;
    if (r != null && r !== 0) {
      const a = Math.min(1, Math.abs(r) / cap), pct = Math.round(12 + a * 78);
      bg = `color-mix(in srgb, var(${r > 0 ? "--c-up" : "--c-dn"}) ${pct}%, var(--heat-0))`;
      light = pct >= 58;
    }
    return `<button type="button" class="ht${isIdx(s) ? " ix" : ""}${light ? " light" : ""}" data-y="${esc(s.y)}" style="background:${bg}" title="${esc(nameOf(s) + " " + pctS(r))}">
      <span class="n">${esc(nameOf(s))}</span><span class="v">${r == null ? "—" : arrow(r) + pctS(r, 1)}</span></button>`;
  };
  $("heat").innerHTML = Object.entries(D.markets).map(([m, x]) => {
    const list = D.list.filter(s => s.m === m);
    return list.length ? `<div class="heat-m"><h3>${esc(T(x.zh, x.en))}</h3><div class="heat-tiles">${list.map(tile).join("")}</div></div>` : "";
  }).join("");
  $("heatKey").innerHTML = `<span>${pctS(-cap, 0)}</span><span class="bar"></span><span>${pctS(cap, 0)}${T(" 或更多", " or more")}</span>`;
  const idx = D.list.filter(isIdx).map(s => ({ s, r: quick(s.y)[key] })).filter(x => x.r != null).sort((a, z) => z.r - a.r);
  const mx = Math.max(...idx.map(x => Math.abs(x.r)), 1e-9);
  $("rank").innerHTML = idx.map(({ s, r }) => {
    const w = Math.abs(r) / mx * 50;
    return `<button type="button" class="rank-row" data-y="${esc(s.y)}"><span class="rk-n">${esc(nameOf(s))}<small>${esc(T(D.markets[s.m].zh, D.markets[s.m].en))}</small></span>
      <span class="rk-bar"><span style="${r >= 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`};background:var(${r >= 0 ? "--c-up" : "--c-dn"})"></span></span>
      <span class="rk-v">${chg(r, 1)}</span></button>`;
  }).join("");
}
$("heat").onclick = e => { const b = e.target.closest("button[data-y]"); if (b) loadSymbol(b.dataset.y, true); };
$("rank").onclick = e => { const b = e.target.closest("button[data-y]"); if (b) loadSymbol(b.dataset.y, true); };

// ============================================================
//  TradingView 官方图（点了才加载）
// ============================================================
let tvOn = false;
function tvPage(s) {   // 交易所不允许嵌入的，给 TradingView 网站上的链接
  const y = s.y, code = y.replace(/\.\w+$/, "");
  const sym = { "^KS11": "KRX-KOSPI", "^KQ11": "KRX-KOSDAQ" }[y]
    || (/\.HK$/.test(y) ? "HKEX-" + (+code) : /\.T$/.test(y) ? "TSE-" + code : /\.K[SQ]$/.test(y) ? "KRX-" + code : null);
  return sym ? "https://www.tradingview.com/symbols/" + sym + "/" : null;
}
function renderTv() {
  const s = D.by[CUR.y || st.sym];
  if (!s) return;
  const link = tvPage(s);
  if (!s.tv) {
    $("tvBox").hidden = true; $("tvBox").innerHTML = "";
    $("tvRow").innerHTML = `<span>${T(`${esc(nameOf(s))} 所在的交易所不允许 TradingView 把行情嵌到别的网站里。`, `The exchange for ${esc(nameOf(s))} does not let TradingView embed its prices on other websites.`)}</span>` +
      (link ? `<a href="${link}" target="_blank" rel="noopener">${T("在 TradingView 网站上看 ↗", "View it on TradingView ↗")}</a>` : "");
    return;
  }
  const cfd = /^OANDA:/.test(s.tv);
  $("tvRow").innerHTML = `<button type="button" class="btn" id="tvLoad"${tvOn ? " hidden" : ""}>${T("加载 TradingView 图", "Load TradingView chart")}</button>
    <span>${T("代码", "Symbol")} <b>${esc(s.tv)}</b>${cfd ? T("（交易所不允许嵌入指数本身，用 OANDA 的差价合约 CFD 代替：走势和指数基本一样，数值略有不同）", " (the exchange doesn't allow the index itself to be embedded, so this is OANDA's CFD: it moves with the index but the level differs slightly)") : ""}</span>`;
  $("tvLoad").onclick = () => { tvOn = true; renderTv(); };
  if (tvOn) loadTv(s);
}
function loadTv(s) {
  const dark = GEP.isDark ? GEP.isDark() : document.documentElement.dataset.theme === "dark";
  const box = $("tvBox");
  box.hidden = false;
  box.innerHTML = `<div class="tradingview-widget-container" style="height:100%;width:100%"><div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div></div>`;
  const sc = document.createElement("script");
  sc.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
  sc.async = true;
  sc.textContent = JSON.stringify({
    autosize: true, symbol: s.tv, interval: "D", timezone: "Etc/UTC", theme: dark ? "dark" : "light", style: "1",
    locale: GEP.en ? "en" : "zh_CN", allow_symbol_change: true, calendar: false, support_host: "https://www.tradingview.com"
  });
  box.firstChild.appendChild(sc);
}

// ============================================================
//  开始
// ============================================================
function renderAllLists() { renderStrip(); renderSide(); renderScan(); renderHeat(); if (CUR.b0) { renderHead(); renderSignals(); renderRates(); renderLevels(); renderFund(); } }

async function init() {
  const [L, Sm, Fu] = await Promise.all([getJson(BASE + "list.json"), getJson(BASE + "summary.json"), getJson(BASE + "fundamentals.json")]);
  if (!L || !Sm || !Sm.symbols || !Object.keys(Sm.symbols).length) {
    $("latest").textContent = T("股票数据还没准备好（每天自动更新），请明天再来看。", "Stock data isn't ready yet (it updates daily). Please check back tomorrow.");
    $("ws").hidden = true; document.querySelectorAll(".ana, #sigCard, #scanCard, #heatCard, #tvCard, #strip").forEach(el => el.hidden = true);
    return;
  }
  D.markets = L.markets; D.sectors = L.sectors; D.sum = Sm.symbols; D.updated = Sm.updated;
  D.fund = (Fu && Fu.symbols) || {}; D.fundFx = Fu && Fu.fx;
  D.list = L.symbols.filter(s => D.sum[s.y] && D.markets[s.m]);
  D.list.forEach(s => D.by[s.y] = s);
  const lastDays = D.list.map(s => D.sum[s.y].last).sort();
  const nIdx = D.list.filter(isIdx).length;
  $("latest").innerHTML = T(`美股、A 股、港股、日股、韩股和欧元区的 ${nIdx} 个指数和 ${D.list.length - nIdx} 只大公司（日、韩、欧的个股是美国上市的 ADR，美元价）。日 K 数据更新到 ${day(lastDays[lastDays.length - 1])}（各市场收盘时间不同），每天自动更新。<b>不是投资建议。</b>`,
    `${nIdx} indices and ${D.list.length - nIdx} large companies in the US, China, Hong Kong, Japan, Korea and the euro area (Japanese, Korean and European stocks are US-listed ADRs in US dollars). Daily prices up to ${day(lastDays[lastDays.length - 1])} (markets close at different times), updated every day. <b>Not financial advice.</b>`);
  renderToolbar(); renderStrip(); renderScanControls(); renderScan(); renderHeat();
  const want = new URLSearchParams(location.search).get("s");
  await loadSymbol(want && D.by[want] ? want : st.sym);
  try {
    const t = await fetch("data/last_checked.txt", { cache: "no-store" });
    const d = t.ok ? new Date((await t.text()).trim()) : null;
    if (d && !isNaN(d)) $("lastChecked").textContent = d.toLocaleString(GEP.en ? "en-AU" : "zh-CN", { timeZone: "Australia/Perth" }) + T("（珀斯时间）", " (Perth time)");
  } catch (e) {}
}

// 深浅色切换、窗口大小变化时重画
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (CUR.b0) build(true); if (tvOn) renderTv(); });
window.addEventListener("gep:theme", () => { if (CUR.b0) build(true); if (tvOn) renderTv(); });
let lastSize = chartSize().main, rT = null;
addEventListener("resize", () => {
  clearTimeout(rT);
  rT = setTimeout(() => { const m = chartSize().main; if (m !== lastSize && CUR.b0) { lastSize = m; build(true); } else placeSubLegends(); }, 150);
});
$("chartWrap").addEventListener("pointerup", () => setTimeout(placeSubLegends, 30));

if (!LW || !S) $("latest").textContent = T("图表程序没有加载成功，请刷新页面。", "The chart library failed to load. Please refresh the page.");
else init().catch(e => { console.error(e); $("latest").textContent = T("加载失败，请刷新页面。", "Loading failed. Please refresh the page."); });
