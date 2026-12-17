"use strict";
const A = window.GEPAnalog;
const BASE = "data/stocks/";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LOCALE = GEP.en ? "en-AU" : "zh-CN";
const getJson = p => fetch(p, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
const pctS = (r, dp = 1) => r == null || !isFinite(r) ? "—" : (r > 0 ? "+" : "") + (r * 100).toFixed(dp) + "%";
const ud = r => r > 0 ? "up" : r < 0 ? "dn" : "";
const chg = (r, dp = 1) => `<span class="${ud(r)}">${pctS(r, dp)}</span>`;
const share = p => p == null ? "—" : Math.round(p * 100) + "%";
const ym = d => A.isoOf(d).slice(0, 7).replace("-", ".");
const dayStr = d => GEP.fmt.day(A.isoOf(d));
const monStr = d => GEP.fmt.month(A.isoOf(d).slice(0, 7));
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// 涨跌颜色跟股票页的设置
try {
  const s0 = JSON.parse(localStorage.getItem("ge_p_stocks") || "null");
  const updown = s0 && s0.updown || (GEP.en ? "green" : "red");
  document.documentElement.classList.toggle("ud-green", updown === "green");
} catch (e) {}

// ============================================================
//  设置（只存在这个浏览器里）
// ============================================================
const KEY = "ge_p_compare";
const HS = [[91, "3 个月", "3 months"], [182, "半年", "6 months"], [365, "1 年", "1 year"], [730, "2 年", "2 years"], [1095, "3 年", "3 years"], [1826, "5 年", "5 years"]];
const QUICK = [[182, "半年", "6M"], [365, "1年", "1Y"], [730, "2年", "2Y"], [1095, "3年", "3Y"], [1826, "5年", "5Y"], [3652, "10年", "10Y"]];
const SCALES = [0.67, 0.8, 1, 1.25, 1.5];
const DEF = { sym: "^GSPC", a: null, b: null, pool: "idx", h: 365, stretch: true, multi: true, amp: false, before: true, corrW: 60 };
let st;
try { st = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { st = Object.assign({}, DEF); }
if (!HS.some(h => h[0] === st.h)) st.h = DEF.h;
if (st.corrW !== 60 && st.corrW !== 250) st.corrW = DEF.corrW;   // 相关性矩阵的窗口：60 个或 250 个共同交易日
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

// ============================================================
//  数据
// ============================================================
const REAL = "SPX-REAL";   // 标普 500 扣除通胀（Shiller 月度），只在这一页
const D = { list: [], by: {}, markets: {}, wk: null, ser: {}, rates: null };
const nameOf = s => T(s.zh, s.en);
const mktOf = s => D.markets[s.m] ? T(D.markets[s.m].zh, D.markets[s.m].en) : "";
const isIdx = s => s.t === "index";

function series(y) {
  if (D.ser[y]) return D.ser[y];
  const sh = D.wk.shiller, info = D.by[y];
  let ser = null;
  if (y === REAL) {
    const m0 = sh.m0, pts = sh.r.map((v, k) => [A.dayOf(monthAdd(m0, k) + "-15"), v]);
    ser = A.makeSeries(y, pts, { step: 30.4 });
  } else {
    const w = D.wk.symbols[y];
    if (!w) return null;
    const d0 = A.dayOf(w.d0), last = A.dayOf(w.last);
    const pts = w.w.map((v, k) => [Math.min(d0 + 7 * k, last), v]);
    if (pts.length > 1 && pts[pts.length - 1][0] <= pts[pts.length - 2][0]) pts.splice(pts.length - 2, 1);
    let dense = d0;
    // 标普 500：日数据开始以前（1986 年）接上 Shiller 的月度数据（按接头那个月的比例换算）
    if (y === "^GSPC" && sh && sh.p.length) {
      const k0 = monthDiff(sh.m0, w.d0.slice(0, 7));
      if (k0 > 0 && k0 < sh.p.length) {
        const f = w.w[0] / sh.p[k0];
        const pre = [];
        for (let k = 0; k < k0; k++) pre.push([A.dayOf(monthAdd(sh.m0, k) + "-15"), sh.p[k] * f]);
        pts.unshift(...pre);
      }
    }
    ser = A.makeSeries(y, pts, { dense });
  }
  if (ser) { ser.info = info; D.ser[y] = ser; }
  return ser;
}
function monthAdd(m, k) { const t = +m.slice(0, 4) * 12 + (+m.slice(5, 7) - 1) + k; return Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); }
function monthDiff(a, b) { return (+b.slice(0, 4) * 12 + +b.slice(5, 7)) - (+a.slice(0, 4) * 12 + +a.slice(5, 7)); }

// ------------------------------------------------------------
//  利率背景（rates.json：国际清算银行 BIS 的月度政策利率）。只作对照，不算进相似度和综合可信度
// ------------------------------------------------------------
const BANK = { US: ["美联储", "the Federal Reserve"], CN: ["中国人民银行", "the People's Bank of China"], HK: ["香港金管局", "the Hong Kong Monetary Authority"],
  JP: ["日本银行", "the Bank of Japan"], KR: ["韩国银行", "the Bank of Korea"], XM: ["欧洲央行", "the European Central Bank"], DE: ["德国央行", "the Bundesbank"], FR: ["法国央行", "the Banque de France"] };
const CYC = { cut: ["↓", "降息周期", "cutting", "降息", "cut"], hike: ["↑", "加息周期", "hiking", "加息", "hike"], flat: ["→", "利率不变", "on hold", "不变", "hold"] };
// 用哪个央行：按市场；欧股 1999 年以前用德国（CAC 40 用法国）；ADR 按公司本国的市场
function areaOf(y, m) {
  const s = D.by[y];
  if (!s) return null;
  let c = s.y === REAL ? "US" : s.m === "EU" ? "XM" : s.m;
  if (c === "XM" && m < "1999-01") c = y === "^FCHI" ? "FR" : "DE";
  return c;
}
// 某个月的政策利率；最近几个月还没公布时，沿用最新公布的数（最多 3 个月）
function rateAt(y, m) {
  const c = areaOf(y, m), s = c && D.rates && D.rates.areas && D.rates.areas[c];
  if (!s) return null;
  const k = monthDiff(s.m0, m);
  for (let j = 0; j <= 3; j++) {
    const v = k - j >= 0 ? s.r[k - j] : null;
    if (v != null) return { v, m: monthAdd(s.m0, k - j), c };
  }
  return null;
}
// 某一天的利率周期：那天以前最后一个完整月份，和 12 个月以前比，升 0.25 个百分点以上 = 加息，降 0.25 以上 = 降息，否则不变
function rateInfo(y, day) {
  const m = monthAdd(A.isoOf(day).slice(0, 7), -1);
  const now = rateAt(y, m), before = rateAt(y, monthAdd(m, -12));
  if (!now || !before) return null;
  const d = Math.round((now.v - before.v) * 1000) / 1000;
  return { now, before, d, cyc: d <= -0.25 ? "cut" : d >= 0.25 ? "hike" : "flat" };
}
const cycleOf = (y, day) => { const r = rateInfo(y, day); return r ? r.cyc : null; };
const fmtR = v => +v.toFixed(3) + "%";
const cycChip = (g, same) => `<span class="cyc${same ? " same" : ""}">${CYC[g][0]} ${T(CYC[g][1], CYC[g][2])}</span>`;

function poolOf(kind, y) {
  const me = D.by[y];
  let ids;
  if (kind === "self") ids = [y];
  else if (kind === "idx") ids = D.list.filter(s => isIdx(s) && s.y !== REAL).map(s => s.y);   // 扣除通胀的那条只在选它的时候用（别的都是名义价格）
  else if (kind === "mkt") ids = D.list.filter(s => s.m === me.m && s.y !== REAL).map(s => s.y);
  else ids = D.list.filter(s => s.y !== REAL).map(s => s.y);
  if (!ids.includes(y)) ids.unshift(y);
  return ids.map(series).filter(Boolean);
}

// ============================================================
//  设置区
// ============================================================
function renderControls() {
  const groups = [];
  for (const [m, mk] of Object.entries(D.markets)) {
    const idx = D.list.filter(s => s.m === m && isIdx(s)), stk = D.list.filter(s => s.m === m && !isIdx(s));
    if (idx.length) groups.push([T(mk.zh + " · 指数", mk.en + " · indices"), idx]);
    if (stk.length) groups.push([stk.every(s => s.adr) ? T(mk.zh + " · 个股（美国上市 ADR，美元）", mk.en + " · stocks (US-listed ADRs, USD)") : T(mk.zh + " · 个股", mk.en + " · stocks"), stk]);
  }
  $("symSel").innerHTML = groups.map(([g, xs]) => `<optgroup label="${esc(g)}">${xs.map(s => `<option value="${esc(s.y)}">${esc(nameOf(s))}${s.y === REAL ? "" : " · " + esc(s.y)}</option>`).join("")}</optgroup>`).join("");
  $("symSel").value = st.sym;
  $("symSel").onchange = () => { st.sym = $("symSel").value; clampRange(true); save(); renderRange(); schedule(); };
  $("hSel").innerHTML = HS.map(([d, zh, en]) => `<option value="${d}">${T(zh, en)}</option>`).join("");
  $("hSel").value = String(st.h);
  $("hSel").onchange = () => { st.h = +$("hSel").value; save(); schedule(); };
  $("poolSel").value = st.pool;
  $("poolSel").onchange = () => { st.pool = $("poolSel").value; save(); schedule(); };
  for (const [id, k] of [["optStretch", "stretch"], ["optMulti", "multi"], ["optAmp", "amp"], ["optBefore", "before"]]) {
    $(id).checked = !!st[k];
    $(id).onchange = () => { st[k] = $(id).checked; save(); schedule(); };
  }
  $("quickSeg").innerHTML = QUICK.map(([d, zh, en]) => `<button type="button" data-d="${d}">${T(zh, en)}</button>`).join("");
  $("quickSeg").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    const ser = series(st.sym);
    st.b = A.isoOf(ser.last); st.a = A.isoOf(ser.last - +b.dataset.d);
    clampRange(false); save(); renderRange(); schedule();
  };
  const onDate = () => {
    if (!$("fromIn").value || !$("toIn").value) return;
    st.a = $("fromIn").value; st.b = $("toIn").value;
    clampRange(false); save(); renderRange(); schedule();
  };
  $("fromIn").onchange = onDate; $("toIn").onchange = onDate;
}

// 时段不能超出这只的数据；换了品种时，如果原来的时段在它的数据范围外，就改成最近两年
function clampRange(symChanged) {
  const ser = series(st.sym);
  let a = st.a ? A.dayOf(st.a) : NaN, b = st.b ? A.dayOf(st.b) : NaN;
  if (!Number.isFinite(a) || !Number.isFinite(b) || (symChanged && (b > ser.last + 7 || a < ser.d0 - 7)) || b <= a) { b = ser.last; a = b - 730; }
  b = Math.min(Math.max(b, ser.d0 + 30), ser.last);
  a = Math.max(Math.min(a, b - 30), ser.d0);
  st.a = A.isoOf(a); st.b = A.isoOf(b);
}

function renderRange() {
  const ser = series(st.sym);
  $("symSel").value = st.sym;
  for (const id of ["fromIn", "toIn"]) { $(id).min = A.isoOf(ser.d0); $(id).max = A.isoOf(ser.last); }
  $("fromIn").value = st.a; $("toIn").value = st.b;
  const len = A.dayOf(st.b) - A.dayOf(st.a), atEnd = A.dayOf(st.b) >= ser.last - 3;
  $("quickSeg").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", atEnd && Math.abs(+b.dataset.d - len) <= 3));
  renderOverview();
}

// ============================================================
//  长期走势图（可以拖动选时段）
// ============================================================
let OV = null;
function renderOverview() {
  const ser = series(st.sym), box = $("ov");
  const W = box.clientWidth || 600, H = innerWidth < 640 ? 84 : 100, pb = 16, n = 400;
  const d0 = ser.d0, d1 = ser.last;
  const ys = A.path(ser, d0, d1, n);
  let mn = Infinity, mx = -Infinity; for (const v of ys) { if (v < mn) mn = v; if (v > mx) mx = v; }
  const X = d => (d - d0) / (d1 - d0) * W, Y = v => 4 + (1 - (v - mn) / ((mx - mn) || 1)) * (H - pb - 8);
  const line = Array.from(ys, (v, i) => (i ? "L" : "M") + (i * W / (n - 1)).toFixed(1) + " " + Y(v).toFixed(1)).join("");
  const a = A.dayOf(st.a), b = A.dayOf(st.b);
  // 年份刻度
  const y0 = +A.isoOf(d0).slice(0, 4), y1 = +A.isoOf(d1).slice(0, 4), span = y1 - y0;
  const stepY = [1, 2, 5, 10, 20, 25, 50].find(s => span / s <= (W < 500 ? 5 : 9)) || 50;
  let ticks = "";
  for (let y = Math.ceil(y0 / stepY) * stepY; y <= y1; y += stepY) {
    const x = X(A.dayOf(y + "-01-01"));
    if (x < 14 || x > W - 14) continue;
    ticks += `<line x1="${x}" x2="${x}" y1="${H - pb}" y2="${H - pb + 3}" stroke="var(--axis)"/><text class="ax" x="${x}" y="${H - 3}" text-anchor="middle">${y}</text>`;
  }
  const hits = (RES && RES.matches || []).filter(m => m.id === st.sym)
    .map(m => `<rect x="${X(m.s)}" y="2" width="${Math.max(2, X(m.e) - X(m.s))}" height="${H - pb - 2}" fill="var(--hit-bg)"/>`).join("");
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(T("长期走势，灰色是选中的时段", "Long-term chart; the shaded part is the selected period"))}">
    ${hits}
    <rect id="ovSel" x="${X(a)}" y="1" width="${Math.max(2, X(b) - X(a))}" height="${H - pb - 1}" fill="var(--sel-bg)" stroke="var(--ink)" stroke-width="1" rx="2"/>
    <path d="${line}" fill="none" stroke="var(--ink-2)" stroke-width="1.4" stroke-linejoin="round"/>
    <line x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}" stroke="var(--grid)"/>
    ${ticks}
  </svg>`;
  OV = { X, W, d0, d1, toDay: x => d0 + Math.max(0, Math.min(W, x)) / W * (d1 - d0) };
}

// 拖动：在选中块里面 = 移动；在边上 = 改开始或结束；在外面 = 重新选
(function brush() {
  const box = $("ov");
  let drag = null;
  const xOf = e => { const r = box.getBoundingClientRect(); return (e.clientX - r.left) / r.width * OV.W; };
  box.addEventListener("pointerdown", e => {
    if (!OV) return;
    const x = xOf(e), a = A.dayOf(st.a), b = A.dayOf(st.b), xa = OV.X(a), xb = OV.X(b), edge = 7;
    if (Math.abs(x - xa) <= edge) drag = { mode: "a" };
    else if (Math.abs(x - xb) <= edge) drag = { mode: "b" };
    else if (x > xa && x < xb) drag = { mode: "move", x0: x, a, b };
    else drag = { mode: "new", x0: x };
    box.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  box.addEventListener("pointermove", e => {
    if (!OV) return;
    const x = xOf(e);
    if (!drag) {
      const xa = OV.X(A.dayOf(st.a)), xb = OV.X(A.dayOf(st.b));
      box.querySelector("svg").style.cursor = Math.abs(x - xa) <= 7 || Math.abs(x - xb) <= 7 ? "ew-resize" : x > xa && x < xb ? "grab" : "crosshair";
      return;
    }
    let a = A.dayOf(st.a), b = A.dayOf(st.b);
    if (drag.mode === "a") a = OV.toDay(x);
    else if (drag.mode === "b") b = OV.toDay(x);
    else if (drag.mode === "move") {
      const dd = OV.toDay(x) - OV.toDay(drag.x0), len = drag.b - drag.a;
      a = Math.max(OV.d0, Math.min(OV.d1 - len, drag.a + dd)); b = a + len;
    } else { a = OV.toDay(Math.min(x, drag.x0)); b = OV.toDay(Math.max(x, drag.x0)); }
    if (a > b) [a, b] = [b, a];
    st.a = A.isoOf(a); st.b = A.isoOf(b);
    const r = $("ovSel");
    if (r) { r.setAttribute("x", OV.X(a)); r.setAttribute("width", Math.max(2, OV.X(b) - OV.X(a))); }
    $("fromIn").value = st.a; $("toIn").value = st.b;
  });
  const end = () => {
    if (!drag) return;
    drag = null;
    if (A.dayOf(st.b) - A.dayOf(st.a) < 20) { st.a = A.isoOf(A.dayOf(st.b) - 182); }
    clampRange(false); save(); renderRange(); schedule();
  };
  box.addEventListener("pointerup", end);
  box.addEventListener("pointercancel", end);
})();

// ============================================================
//  计算
// ============================================================
let RES = null, RB = null, sel = 0, runT = null, runId = 0;
function schedule() { clearTimeout(runT); runT = setTimeout(run, 120); }
function opts() {
  return { scales: st.stretch ? SCALES : [1], multi: st.multi, amp: st.amp, before: st.before, H: st.h, K: 10 };
}
function checkRange() {
  const ser = series(st.sym), a = A.dayOf(st.a), b = A.dayOf(st.b), len = b - a;
  const minLen = ser.step > 20 ? 610 : 182;
  if (len < minLen) return ser.step > 20
    ? T("这条是月度数据，时段至少要选 20 个月。", "This series is monthly: pick at least 20 months.")
    : T("时段至少要选半年（太短的走势比不出什么）。", "Pick at least six months (shorter stretches are too noisy to compare).");
  return "";
}
function run() {
  const id = ++runId;
  const bad = checkRange();
  $("msg").textContent = bad;
  WF = null; renderWF();
  $("facCard").hidden = true;
  if (bad) { RES = null; $("res").hidden = true; $("loading").hidden = false; $("loading").textContent = bad; renderOverview(); return; }
  const u = new URL(location.href);
  u.searchParams.set("s", st.sym); u.searchParams.set("a", st.a); u.searchParams.set("b", st.b);
  history.replaceState(null, "", u.href);
  const tSer = series(st.sym), a = A.dayOf(st.a), b = A.dayOf(st.b);
  const pool = poolOf(st.pool, st.sym), o = opts();
  RES = A.search(tSer, a, b, pool, o);
  RB = null; sel = 0;
  if (!RES || !RES.matches.length) {
    $("res").hidden = true; $("loading").hidden = false;
    $("loading").textContent = RES ? T("在选的范围里没有找到可以比的历史时期。可以换“在哪里找”，或者把“只用这段之前的历史”关掉。", "No periods to compare with in this search. Try searching in more places, or untick “Only use earlier history”.")
      : T("这一段前面的数据不够，比不了。", "Not enough data around this period to compare.");
    renderOverview(); return;
  }
  RES.tSer = tSer; RES.pool = pool; RES.opt = o;
  $("loading").hidden = true; $("res").hidden = false;
  renderAll();
  // 随机对照慢一些，先把结果画出来再算
  setTimeout(() => {
    if (id !== runId) return;
    RB = A.randomBaseline(tSer, a, b, pool, o, pool.length > 30 ? 1 : 2);
    if (id === runId) { renderVerdict(); renderTiles(); renderFactors(); }
  }, 60);
}

function renderAll() { renderVerdict(); renderTiles(); renderLegend(); renderChart(); renderTable(); renderOverview(); renderFactors(); }

// ============================================================
//  结论和数字
// ============================================================
const hName = () => T(...(HS.find(h => h[0] === st.h) || HS[2]).slice(1));
const symName = y => D.by[y] ? nameOf(D.by[y]) : y;
function lean() {
  const s = RES.stats, b = RES.base;
  if (!s.n || s.n < 5 || !b) return null;
  if (s.ci[0] > b.up) return 1;
  if (s.ci[1] < b.up) return -1;
  return 0;
}
function renderVerdict() {
  const R = RES, m = R.matches[0], s = R.stats, b = R.base, h = hName();
  let t = T(`和 <b>${esc(symName(st.sym))}</b> 这一段（${ym(R.a)}–${ym(R.b)}）最像的是 <b>${esc(symName(m.id))} ${ym(m.s)}–${ym(m.e)}</b>，相似度 <b>${Math.round(m.score * 100)}%</b>。`,
    `The period most like <b>${esc(symName(st.sym))}</b> ${ym(R.a)}–${ym(R.b)} is <b>${esc(symName(m.id))} ${ym(m.s)}–${ym(m.e)}</b>, ${Math.round(m.score * 100)}% similar. `);
  const L = lean();
  if (R.matches.length < 5) t += T(` 但历史里只找到 ${R.matches.length} 段可以比的时期，太少，看不出之后怎么走。`, ` But only ${R.matches.length} comparable period${R.matches.length > 1 ? "s were" : " was"} found in history, too few to say what came next.`);
  else if (!s.n || s.n < 5) t += T(` 但只有 ${s.n || 0} 段之后有完整的 ${h} 数据，看不出之后怎么走。`, ` But only ${s.n || 0} of them have a full ${h} afterwards, too few to say what came next.`);
  else {
    t += T(` 最像的 ${s.n} 段之后 ${h}：<b>${s.up} 段上涨</b>，中间值 ${chg(s.med)}；平时同样的时间上涨的比例是 ${share(b && b.up)}。`,
      ` In the ${h} after the ${s.n} closest periods, <b>${s.up} rose</b>, with a middle result of ${chg(s.med)}; usually ${share(b && b.up)} of such stretches rose.`);
    t += " " + (L === 1 ? `<span class="pill up">${T("比平时更常上涨", "Rose more often than usual")}</span>`
      : L === -1 ? `<span class="pill dn">${T("比平时更常下跌", "Fell more often than usual")}</span>`
      : `<span class="pill">${T("和平时差不多，看不出方向", "No different from usual")}</span>`);
  }
  $("verdict").innerHTML = t;
}
function renderTiles() {
  const R = RES, m = R.matches[0], s = R.stats, b = R.base, h = hName();
  const tiles = [];
  tiles.push([T("最像的一段", "Closest match"), `${Math.round(m.score * 100)}%`,
    `${esc(symName(m.id))}<br>${ym(m.s)}–${ym(m.e)}${Math.abs(m.sc - 1) > 0.01 ? T(`（快慢 ×${m.sc}）`, ` (speed ×${m.sc})`) : ""}`]);
  tiles.push([T(`相似时期之后 ${h}`, `${h} after similar periods`), s.n ? `${s.up} / ${s.n} ${T("上涨", "rose")}` : "—",
    s.n ? T(`上涨比例 90% 可信范围 ${share(s.ci[0])}–${share(s.ci[1])}<br>中间值 ${chg(s.med)}，最好 ${chg(s.best)}，最差 ${chg(s.worst)}`,
      `90% range for the share that rose: ${share(s.ci[0])}–${share(s.ci[1])}<br>Middle ${chg(s.med)}, best ${chg(s.best)}, worst ${chg(s.worst)}`) : T("之后的数据还不够", "Not enough data afterwards yet")]);
  tiles.push([T(`平时之后 ${h}`, `Any day, ${h} later`), b ? share(b.up) + T(" 上涨", " rose") : "—",
    b ? T(`同一批历史里随便哪天开始<br>中间值 ${chg(b.med)}，一半在 ${pctS(b.q25)} 到 ${pctS(b.q75)} 之间`, `Starting on any day in the same history<br>Middle ${chg(b.med)}, half between ${pctS(b.q25)} and ${pctS(b.q75)}`) : ""]);
  if (RB) {
    const gap = m.score - RB.best;
    tiles.push([T("随机对照", "Random check"), `${Math.round(RB.best * 100)}%`,
      T(`随机走势里最像的一段也有这么像（第 10 像的 ${Math.round(RB.kth * 100)}%）。`, `How alike the best random path was (10th best ${Math.round(RB.kth * 100)}%). `) +
      (gap > 0.03 ? T("真实历史比随机巧合更像一些。", "Real history matched better than chance.") : T("真实历史<b>并不比</b>随机巧合更像。", "Real history matched <b>no better</b> than chance."))]);
  } else tiles.push([T("随机对照", "Random check"), "…", T("正在用随机走势再找一遍…", "Searching random paths…")]);
  $("tiles").innerHTML = tiles.map(([k, v, s2]) => `<div class="tile"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s2}</div></div>`).join("");
}

// ============================================================
//  主图：左边是这一段和选中的相似时期，右边是之后
// ============================================================
function renderLegend() {
  const R = RES, m = R.matches[sel];
  const k = scaleK(m);
  const items = [
    [`<span class="sw" style="border-color:var(--ink)"></span>`, T(`${esc(symName(st.sym))}（这一段${R.actual ? "和之后真实的走势" : ""}）`, `${esc(symName(st.sym))} (this period${R.actual ? " and what really came next" : ""})`)],
    [`<span class="sw" style="border-color:var(--s-blue)"></span>`, T(`第 ${sel + 1} 像：${esc(symName(m.id))} ${ym(m.s)}–${ym(m.e)}`, `No. ${sel + 1}: ${esc(symName(m.id))} ${ym(m.s)}–${ym(m.e)}`) + (Math.abs(k - 1) > 0.15 ? T(`（幅度缩放 ×${k.toFixed(2)}）`, ` (scaled ×${k.toFixed(2)})`) : "")],
    [`<span class="sw dash" style="border-color:var(--s-blue)"></span>`, T("它之后真实的涨跌", "What it did next")],
    [`<span class="sw band" style="background:var(--fan-1)"></span><span class="sw" style="border-color:var(--s-orange);margin-left:-4px"></span>`, T(`${R.stats.n || R.matches.length} 段相似时期之后：中间值和中间一半的范围`, `After the ${R.stats.n || R.matches.length} similar periods: middle and middle half`)],
  ];
  if (R.base) items.push([`<span class="sw dash" style="border-color:var(--s-gray)"></span>`, T("平时的中间值", "Usual middle")]);
  $("legend").innerHTML = items.map(([sw, t]) => `<span>${sw}${t}</span>`).join("");
  $("chartNote").textContent = T("左边的蓝线只是用来对比形状（结尾对在这一段的结尾，幅度按比例缩放到最贴合）；右边的“之后”都是那些历史时期真实的涨跌幅度，时间按它们的快慢换算过。浅橙色是十段里涨得第 2 到第 9 的范围。",
    "On the left the blue line is only there to compare shapes (its end placed on this period's end and its size scaled for the closest fit); on the right, everything is the real percentage move after those periods, with time stretched by their speed. The light orange band covers all but the best and worst.");
}
// 相似时期画在图上时的幅度缩放：结尾对齐，按最小二乘让两条线尽量重合
function scaleK(m) {
  const R = RES, t = A.path(R.tSer, R.a, R.b, 121), c = A.path(m.ser, m.s, m.e, 121), te = t[120], ce = c[120];
  let sxy = 0, sxx = 0;
  for (let i = 0; i < 121; i++) { sxy += (t[i] - te) * (c[i] - ce); sxx += (c[i] - ce) ** 2; }
  const k = sxx ? sxy / sxx : 1;
  return k > 0.05 ? k : 1;
}

let CH = null;
function renderChart() {
  const R = RES, m = R.matches[sel], box = $("chart");
  const W = box.clientWidth || 700, H = innerWidth < 640 ? 300 : 380;
  const pad = { l: 8, r: 58, t: 22, b: 24 };
  const NP = 241, NF = A.NF;
  const a = R.a, b = R.b, x1 = b + R.H;
  const X = d => pad.l + (d - a) / (x1 - a) * (W - pad.l - pad.r);
  const tp = A.path(R.tSer, a, b, NP), yb = A.at(R.tSer, b);
  const ap = A.path(m.ser, m.s, m.e, NP), k = scaleK(m), ae = ap[NP - 1];
  const mapped = Array.from(ap, v => (v - ae) * k + yb);
  const fd = j => b + R.H * j / (NF - 1);
  const lf = r => r == null || isNaN(r) ? null : yb + Math.log(1 + r);
  const selF = Array.from(m.fut, lf);
  const F = R.fan, q = key => F[key].map(lf);
  const q10 = q("q10"), q25 = q("q25"), q50 = q("q50"), q75 = q("q75"), q90 = q("q90");
  const act = R.actual ? Array.from(R.actual, lf) : null;
  const baseEnd = R.base ? yb + Math.log(1 + R.base.med) : null;
  // 纵轴范围
  let mn = Infinity, mx = -Infinity;
  const take = v => { if (v != null && isFinite(v)) { if (v < mn) mn = v; if (v > mx) mx = v; } };
  tp.forEach(take); mapped.forEach(take); selF.forEach(take); q10.forEach(take); q90.forEach(take); if (act) act.forEach(take); take(baseEnd);
  const padY = (mx - mn) * 0.06 || 0.05; mn -= padY; mx += padY;
  const Y = v => pad.t + (1 - (v - mn) / (mx - mn)) * (H - pad.t - pad.b);
  const P = (pts) => { let s = "", on = false; for (const [d, v] of pts) { if (v == null || !isFinite(v)) { on = false; continue; } s += (on ? "L" : "M") + X(d).toFixed(1) + " " + Y(v).toFixed(1); on = true; } return s; };
  const td = i => a + (b - a) * i / (NP - 1);
  const band = (lo, hi) => {
    const up = [], dn = [];
    for (let j = 0; j < NF; j++) if (lo[j] != null && hi[j] != null) { up.push([fd(j), hi[j]]); dn.unshift([fd(j), lo[j]]); }
    if (up.length < 2) return "";
    return "M" + up.concat(dn).map(([d, v]) => X(d).toFixed(1) + " " + Y(v).toFixed(1)).join("L") + "Z";
  };
  // 刻度
  const ticksY = priceTicks(Math.exp(mn), Math.exp(mx));
  const grid = ticksY.map(p => { const y = Y(Math.log(p)); return `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="var(--chart-grid)"/><text class="ax" x="${W - pad.r + 6}" y="${y + 4}">${fmtP(p)}</text>`; }).join("");
  const xt = timeTicks(a, x1, W < 520 ? 4 : 7).map(([d, t]) => `<line x1="${X(d)}" x2="${X(d)}" y1="${H - pad.b}" y2="${H - pad.b + 4}" stroke="var(--axis)"/><text class="ax" x="${X(d)}" y="${H - 6}" text-anchor="middle">${t}</text>`).join("");
  const now = b >= R.tSer.last - 3;
  box.querySelector("svg") && box.querySelector("svg").remove();
  box.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(T("这一段、最像的历史时期和之后的涨跌", "This period, the closest historical match and what followed"))}">
    <rect x="${X(b)}" y="${pad.t - 16}" width="${X(x1) - X(b)}" height="${H - pad.b - pad.t + 16}" fill="var(--after-bg)"/>
    ${grid}
    <line x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}" stroke="var(--axis)"/>
    ${xt}
    <line x1="${X(b)}" x2="${X(b)}" y1="${pad.t - 16}" y2="${H - pad.b}" stroke="var(--axis)" stroke-dasharray="3 3"/>
    <text class="lbl" x="${X(b) + 6}" y="${pad.t - 5}">${T("之后 " + hName(), hName() + " after")}</text>
    <text class="lbl" x="${X(b) - 6}" y="${pad.t - 5}" text-anchor="end">${now ? T("最新", "Latest") : T("这段结束", "Period ends")}</text>
    <path d="${band(q10, q90)}" fill="var(--fan-2)"/>
    <path d="${band(q25, q75)}" fill="var(--fan-1)"/>
    <path d="${P(q50.map((v, j) => [fd(j), v]))}" fill="none" stroke="var(--s-orange)" stroke-width="2" stroke-linejoin="round"/>
    ${baseEnd != null ? `<path d="M${X(b)} ${Y(yb)}L${X(x1)} ${Y(baseEnd)}" stroke="var(--s-gray)" stroke-width="1.5" stroke-dasharray="5 4" fill="none"/>` : ""}
    <path d="${P(mapped.map((v, i) => [td(i), v]))}" fill="none" stroke="var(--s-blue)" stroke-width="2" stroke-linejoin="round" opacity="0.9"/>
    <path d="${P(selF.map((v, j) => [fd(j), v]))}" fill="none" stroke="var(--s-blue)" stroke-width="2" stroke-dasharray="6 4" stroke-linejoin="round"/>
    ${act ? `<path d="${P(act.map((v, j) => [fd(j), v]))}" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>` : ""}
    <path d="${P(Array.from(tp, (v, i) => [td(i), v]))}" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="${X(b)}" cy="${Y(yb)}" r="4" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/>
    <line id="cx" x1="0" x2="0" y1="${pad.t - 16}" y2="${H - pad.b}" stroke="var(--ink-2)" stroke-width="1" visibility="hidden"/>
    <rect x="${pad.l}" y="0" width="${W - pad.l - pad.r}" height="${H}" fill="transparent" id="hit"/>
  </svg>`);
  CH = { X, a, b, x1, W, pad, tp, mapped, selF, q25, q50, q75, act, NP, m, yb };
}
function fmtP(p) {
  const a = Math.abs(p);
  return p.toLocaleString(LOCALE, { maximumFractionDigits: a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3 });
}
// 对数坐标的价格刻度：范围不大时用整齐的等差数，范围很大时用 1、2、5 × 10 的几次方
function priceTicks(lo, hi) {
  const out = [];
  if (hi / lo > 4) {
    for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++)
      for (const f of hi / lo > 60 ? [1] : [1, 2, 5]) { const v = f * 10 ** e; if (v >= lo && v <= hi) out.push(v); }
    return out;
  }
  const raw = (hi - lo) / 5, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(s => s >= raw);
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(+v.toPrecision(12));
  return out;
}
function timeTicks(d0, d1, max) {
  const yrs = (d1 - d0) / 365.25, out = [];
  if (yrs > 2.5) {
    const step = [1, 2, 5, 10, 20, 25, 50].find(s => yrs / s <= max) || 50;
    for (let y = Math.ceil(+A.isoOf(d0).slice(0, 4) / step) * step; ; y += step) { const d = A.dayOf(y + "-01-01"); if (d > d1) break; if (d >= d0) out.push([d, String(y)]); }
  } else {
    const step = [1, 2, 3, 6].find(s => yrs * 12 / s <= max) || 6;
    let m = A.isoOf(d0).slice(0, 7);
    for (let i = 0; i < 80; i++) {
      m = monthAdd(m, 1);
      const d = A.dayOf(m + "-01");
      if (d > d1) break;
      if ((+m.slice(5, 7) - 1) % step === 0) out.push([d, m.slice(5) === "01" ? m.slice(0, 4) : GEP.en ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m.slice(5) - 1] : +m.slice(5) + "月"]);
    }
  }
  return out;
}

// 鼠标移上去：这一天两条线各是多少
(function hover() {
  const box = $("chart"), tip = $("tip");
  const hide = () => { tip.hidden = true; const c = box.querySelector("#cx"); if (c) c.setAttribute("visibility", "hidden"); };
  box.addEventListener("pointerleave", hide);
  box.addEventListener("pointermove", e => {
    if (!CH) return;
    const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * CH.W;
    const d = CH.a + (x - CH.pad.l) / (CH.W - CH.pad.l - CH.pad.r) * (CH.x1 - CH.a);
    if (d < CH.a || d > CH.x1) return hide();
    const c = box.querySelector("#cx"); c.setAttribute("x1", x); c.setAttribute("x2", x); c.setAttribute("visibility", "visible");
    const m = CH.m, ex = Math.exp(CH.yb);
    let h;
    if (d <= CH.b) {
      const i = Math.round((d - CH.a) / (CH.b - CH.a) * (CH.NP - 1));
      const ad = m.e - (CH.b - d) * m.sc;
      h = `<div><b>${dayStr(d)}</b></div><div class="r"><span>${esc(symName(st.sym))}</span><b>${fmtP(Math.exp(CH.tp[i]))}</b></div>
        <div class="r"><span style="color:var(--s-blue)">${T("相似时期", "Match")}</span><span>${dayStr(ad)}</span></div>`;
    } else {
      const j = Math.round((d - CH.b) / (CH.x1 - CH.b) * (A.NF - 1)), rel = v => v == null ? null : Math.exp(v) / ex - 1;
      const mo = Math.round((d - CH.b) / 30.44);
      h = `<div><b>${T(`之后第 ${mo} 个月`, `${mo} month${mo === 1 ? "" : "s"} later`)}</b> <span class="muted">${monStr(d)}</span></div>
        <div class="r"><span style="color:var(--s-blue)">${T("第 " + (sel + 1) + " 像之后", "No. " + (sel + 1) + " after")}</span>${chg(rel(CH.selF[j]))}</div>
        <div class="r"><span style="color:var(--s-orange)">${T("中间值", "Middle")}</span>${chg(rel(CH.q50[j]))}</div>
        <div class="r"><span>${T("中间一半", "Middle half")}</span><span>${pctS(rel(CH.q25[j]))} ~ ${pctS(rel(CH.q75[j]))}</span></div>
        ${CH.act && CH.act[j] != null ? `<div class="r"><span>${T("真实", "Actual")}</span>${chg(rel(CH.act[j]))}</div>` : ""}`;
    }
    tip.innerHTML = h; tip.hidden = false;
    const tw = tip.offsetWidth, px = (x / CH.W) * r.width;
    tip.style.left = (px + 14 + tw > r.width ? px - tw - 14 : px + 14) + "px";
    tip.style.top = "8px";
  });
})();

// ============================================================
//  表：最像的十个历史时期
// ============================================================
function renderTable() {
  const R = RES, h = hName(), multi = R.levels.length > 1;
  const lvTxt = { 1: T("小", "S"), 2: T("中", "M"), 4: T("大", "L") };
  // 利率周期：那段结束时所在的利率周期，和这一段相同的标成蓝色（只作对照）
  const tc = D.rates ? cycleOf(st.sym, R.b) : null;
  const head = `<thead><tr><th>#</th><th>${T("历史时期", "Period")}</th><th>${T("相似度", "Similarity")}</th>
    <th class="hide-s" title="${esc(T("分成 10 小段，涨跌方向相同的有几段", "Of 10 parts, how many moved the same way"))}">${T("方向相同", "Same direction")}</th>
    ${multi ? `<th class="hide-s" title="${esc(T("小 = 这一段本身，中 = 往前 2 倍长，大 = 往前 4 倍长", "S = the period itself, M = 2× as long, L = 4× as long"))}">${T("大中小周期", "Cycles")}</th>` : ""}
    <th class="hide-s">${T("那段涨跌", "Its move")}</th>
    ${D.rates ? `<th class="hide-s" title="${esc(T("那段结束时的利率周期（和 12 个月前比）；蓝色 = 和这一段相同。只作对照，不影响相似度", "Interest-rate cycle when that period ended (against a year earlier); blue = same as this period. For comparison only; it doesn't affect the similarity"))}">${T("利率", "Rates")}</th>` : ""}
    <th>${T("之后 " + h, h + " after")}</th></tr></thead>`;
  const rows = R.matches.map((m, i) => {
    const s = D.by[m.id];
    const lv = multi ? `<td class="hide-s"><span class="lvls">${R.levels.slice().reverse().map(k => `<span title="${lvTxt[k]}">${lvTxt[k]} ${m.lv[k] == null ? "—" : Math.round(m.lv[k] * 100)}</span>`).join("")}</span></td>` : "";
    const g = D.rates ? cycleOf(m.id, m.e) : null;
    const rc = D.rates ? `<td class="hide-s">${g ? `<span class="cyc${g === tc ? " same" : ""}">${CYC[g][0]} ${T(CYC[g][3], CYC[g][4])}</span>` : "—"}</td>` : "";
    const after = m.done ? chg(m.fret) : `<small>${T("数据不够", "not yet")}</small>`;
    return `<tr data-i="${i}" aria-selected="${i === sel}" tabindex="0">
      <td>${i + 1}</td>
      <td><span class="nm">${esc(s ? nameOf(s) : m.id)}</span> <small>${esc(s ? mktOf(s) : "")}</small><br>
        <span class="num" style="white-space:nowrap">${ym(m.s)}–${ym(m.e)}</span>${Math.abs(m.sc - 1) > 0.01 ? ` <small>${T(m.sc > 1 ? "慢" : "快", m.sc > 1 ? "slower" : "faster")} ×${m.sc}</small>` : ""}</td>
      <td><span class="simbar"><i style="width:${Math.max(0, m.score) * 100}%"></i></span>${Math.round(m.score * 100)}%</td>
      <td class="hide-s">${m.dir} / 10</td>
      ${lv}
      <td class="hide-s">${chg(m.ret)}</td>
      ${rc}
      <td>${after}</td></tr>`;
  }).join("");
  $("tbl").innerHTML = head + `<tbody>${rows}</tbody>`;
  $("tbl").querySelectorAll("tbody tr").forEach(tr => {
    const pick = () => { sel = +tr.dataset.i; renderLegend(); renderChart(); renderFactors(); $("tbl").querySelectorAll("tbody tr").forEach(x => x.setAttribute("aria-selected", x === tr)); };
    tr.onclick = pick;
    tr.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } };
  });
  const lvNote = multi ? T(`大中小周期：这一段本身和往前 ${R.levels.includes(4) ? "2 倍、4 倍" : "2 倍"}长的走势各自的相似度。`, `Cycles: similarity of the period itself and of the run-up ${R.levels.includes(4) ? "2× and 4×" : "2×"} as long. `) :
    (st.multi ? T("这一段前面的数据不够长，没有比大中周期。", "Not enough data before this period to compare the longer cycles. ") : "");
  $("tblNote").textContent = T(`点一行，上面的图就换成那一段。共比较了 ${R.count.toLocaleString(LOCALE)} 段历史。`, `Click a row to show it in the chart. ${R.count.toLocaleString(LOCALE)} historical stretches were compared. `) + lvNote +
    (st.before ? T("只用了这一段开始以前的历史；“之后”只算到这一段结束为止已经知道的数据。", "Only history before this period was searched, and “after” only uses what was known when it ended.") : "");
}

// ============================================================
//  检验：这个方法在这只的历史上准不准
// ============================================================
let WF = null, wfBusy = false;
$("wfBtn").onclick = async () => {
  if (wfBusy || !RES) return;
  wfBusy = true; $("wfBtn").disabled = true;
  const id = runId, tSer = RES.tSer, W = RES.W, o = RES.opt;
  // 全部个股一起找太慢：检验时在全部指数加上它自己里找
  let pool = RES.pool;
  if (pool.length > 25) pool = poolOf("idx", st.sym);
  $("wfProg").hidden = false; $("wfProg").firstElementChild.style.width = "0";
  $("wfOut").innerHTML = "";
  // 有利率数据时，同时检验“只用利率周期相同的相似时期”
  const res = await A.walkForward(tSer, W, pool, Object.assign({}, o, { lvMax: Math.max(...RES.levels), cycleOf: D.rates ? cycleOf : null }), (i, n) => { $("wfProg").firstElementChild.style.width = (i / n * 100) + "%"; });
  wfBusy = false; $("wfBtn").disabled = false; $("wfProg").hidden = true;
  if (id !== runId) return;
  WF = { res, smaller: pool !== RES.pool };
  renderWF();
  renderFactors();
};
// “准不准”的结论：比一直猜同一个方向多对 5 个百分点以上，或者判断“跌”之后明显更差（可以当风险提示），算有一点参考价值
function wfJudge(r) {
  if (!r || r.n < 10) return null;
  const gap = r.hit - r.always;
  const sep = r.upAvg != null && r.dnAvg != null ? r.upAvg - r.dnAvg : null;
  const strongSep = sep != null && r.nUp >= 8 && r.nDn >= 8 && Math.abs(sep) > 0.05;
  const good = gap > 0.05 || strongSep;
  return { gap, sep, strongSep, good, useful: good && !(strongSep && sep < 0) };
}
function renderWF() {
  if (!WF) { $("wfOut").innerHTML = ""; return; }
  const r = WF.res, h = hName(), nm = esc(symName(st.sym));
  const J = wfJudge(r);
  if (!J) {
    $("wfOut").innerHTML = `<p class="note">${T(`${nm} 的历史不够长，只能测 ${r ? r.n : 0} 次，说明不了什么。可以选短一点的时段或者短一点的“之后”。`, `${nm} doesn't have enough history: only ${r ? r.n : 0} tests, too few to mean anything. Try a shorter period or a shorter look-ahead.`)}</p>`;
    return;
  }
  const { gap, sep, strongSep, good, useful } = J;
  const dirW = r.alwaysUp ? T("涨", "up") : T("跌", "down");
  let concl = gap > 0.05 ? T(`猜对的比例比一直猜“${dirW}”高 ${Math.round(gap * 100)} 个百分点。`, `It was right ${Math.round(gap * 100)} points more often than always guessing “${dirW}”. `)
    : T(`猜对的比例没有比一直猜“${dirW}”高多少。`, `It was not right much more often than always guessing “${dirW}”. `);
  if (strongSep) concl += sep > 0
    ? T(`不过判断“跌”的那些次，之后平均 ${pctS(r.dnAvg)}，比判断“涨”的 ${pctS(r.upAvg)} 差很多，可以当作一种风险提示。`, `But after the “down” calls the move averaged ${pctS(r.dnAvg)}, much worse than ${pctS(r.upAvg)} after the “up” calls, so it may work as a warning sign. `)
    : T(`而且判断“跌”的那些次之后反而涨得更多（${pctS(r.dnAvg)} 对 ${pctS(r.upAvg)}），说明判断方向常常是反的。`, `And the “down” calls were followed by bigger gains (${pctS(r.dnAvg)} vs ${pctS(r.upAvg)}), so the calls were often backwards. `);
  concl += useful ? T(`但次数有限、互相重叠，也可能是运气。`, `With few, overlapping tests, this may still be luck.`)
    : T(`在这只上，相似走势对之后的涨跌没有明显的参考价值。`, `On this symbol, similar patterns have not been a useful guide to what came next.`);
  // 利率周期：只用利率周期和那天相同的相似时期判断，和同样那几次的“全部十段”“一直猜同一个方向”比
  const rt = r.rate;
  let rateLi = "";
  if (D.rates) {
    if (rt && rt.n >= 10) {
      const dd = rt.hit - Math.max(rt.shapeHit, rt.always);
      rateLi = "<li>" + T(`<b>加上利率周期</b>：只用利率周期和那天相同的相似时期（至少 3 段）来判断，${rt.n} 次里对了 <b>${share(rt.hit)}</b>；同样这些次，用全部十段对了 ${share(rt.shapeHit)}，一直猜“${rt.alwaysUp ? "涨" : "跌"}”对了 ${share(rt.always)}。`,
        `<b>Adding the rate cycle</b>: calling from only the similar periods in the same rate cycle as that day (at least 3), ${rt.n} calls were <b>${share(rt.hit)} right</b>; on the same tests, all ten were ${share(rt.shapeHit)} right and always guessing “${rt.alwaysUp ? "up" : "down"}” ${share(rt.always)}. `) +
        (dd > 0.05 ? T("在这只上利率周期看起来有点帮助，但次数少，也可能是运气。", "Here the rate cycle seems to help a little, but with this few tests it may be luck.")
          : dd < -0.05 ? T("在这只上，加上利率周期反而更不准。", "Here, adding the rate cycle made the calls less accurate.")
          : T("差别不到 5 个百分点，说明不了什么。", "A difference of 5 points or less means nothing here.")) + "</li>";
    } else rateLi = `<li>${T(`<b>加上利率周期</b>：能这样判断的只有 ${rt ? rt.n : 0} 次（要有利率数据、至少 3 段相似时期的利率周期相同），太少，看不出来。`, `<b>Adding the rate cycle</b>: only ${rt ? rt.n : 0} tests could be called this way (rate data and at least 3 similar periods in the same rate cycle needed), too few to tell.`)}</li>`;
  }
  $("wfOut").innerHTML = `<ul>
    <li>${T(`从 ${monStr(r.from)} 到 ${monStr(r.to)} 测了 <b>${r.n}</b> 次（每次只用那天以前的数据）。`, `<b>${r.n}</b> tests from ${monStr(r.from)} to ${monStr(r.to)}, each using only earlier data.`)}</li>
    <li>${T(`相似时期多数之后上涨就判断“涨”，多数下跌就判断“跌”：判断了 ${r.decided} 次，<b>对了 ${share(r.hit)}</b>。`, `Calling “up” when most similar periods rose and “down” when most fell: ${r.decided} calls, <b>${share(r.hit)} right</b>.`)}</li>
    <li>${T(`同一段时间里一直猜“${r.alwaysUp ? "涨" : "跌"}”能对 <b>${share(r.always)}</b>。`, `Always guessing “${r.alwaysUp ? "up" : "down"}” over the same tests: <b>${share(r.always)}</b> right.`)}</li>
    ${r.upAvg != null && r.dnAvg != null ? `<li>${T(`判断“涨”的 ${r.nUp} 次，之后 ${h} 平均 ${chg(r.upAvg)}；判断“跌”的 ${r.nDn} 次，平均 ${chg(r.dnAvg)}。`, `After the ${r.nUp} “up” calls, the next ${h} averaged ${chg(r.upAvg)}; after the ${r.nDn} “down” calls, ${chg(r.dnAvg)}.`)}</li>` : ""}
    ${rateLi}
  </ul>
  <p class="concl"><span class="pill ${useful ? "ok" : ""}">${useful ? T("有一点参考价值", "Somewhat useful") : T("参考价值不大", "Not much use")}</span> ${concl}</p>
  <p class="note">${T("相邻的几次测试“之后”的时间互相重叠，实际上独立的次数比上面的少，所以差几个百分点不算数。", "The look-ahead windows of nearby tests overlap, so there are fewer truly independent tests than shown; a few points either way mean little.")}
  ${WF.smaller ? T("为了算得快，检验时只在全部指数和它自己的历史里找。", "To keep it quick, the check searches all indices plus this symbol only.") : ""}</p>`;
}

// ============================================================
//  背景因素和综合可信度
//  综合可信度只看这一页的三项检验：① 比随机走势更像 ② 之后和平时明显不同 ③ “准不准”检验里比一直猜同一个方向好。
//  三项都通过 = 较高；② 加上另外一项 = 中；其他 = 低。利率只作对照，不计分（2026 年 12 月检验过：加上它判断反而更差）。
// ============================================================
function renderFactors() {
  const card = $("facCard");
  if (!RES || !RES.matches || !RES.matches.length || $("res").hidden) { card.hidden = true; return; }
  card.hidden = false;
  const R = RES, m0 = R.matches[0], s = R.stats, b = R.base, h = hName();
  const ck = v => v === true ? `<span class="ck ok" aria-hidden="true">✓</span>` : v === false ? `<span class="ck no" aria-hidden="true">✗</span>` : `<span class="ck q" aria-hidden="true">?</span>`;
  // ① 形状
  const c1 = RB ? m0.score - RB.best > 0.03 : null;
  const t1 = !RB ? T("<b>形状</b>：正在和随机走势比…", "<b>Shape</b>: comparing with random paths…")
    : c1 ? T(`<b>形状</b>：真实历史里最像的一段（${Math.round(m0.score * 100)}%）比随机走势里最像的（${Math.round(RB.best * 100)}%）<b>明显更像</b>。`,
      `<b>Shape</b>: the best real match (${Math.round(m0.score * 100)}%) was <b>clearly closer</b> than the best random path (${Math.round(RB.best * 100)}%).`)
    : T(`<b>形状</b>：真实历史里最像的一段（${Math.round(m0.score * 100)}%）和随机走势里最像的（${Math.round(RB.best * 100)}%）<b>差不多</b>（要高出 3 个百分点以上才算更像）。`,
      `<b>Shape</b>: the best real match (${Math.round(m0.score * 100)}%) was <b>about as close</b> as the best random path (${Math.round(RB.best * 100)}%); it needs to be more than 3 points higher to count.`);
  // ② 之后和平时比
  const L = lean(), c2 = L != null && L !== 0;
  const t2 = L == null ? T(`<b>之后</b>：之后有完整 ${h} 数据的相似时期不到 5 段，看不出来。`, `<b>Afterwards</b>: fewer than 5 similar periods have a full ${h} afterwards, too few to tell.`)
    : T(`<b>之后</b>：相似时期之后 ${h} 上涨的比例 ${share(s.up / s.n)}（90% 可信范围 ${share(s.ci[0])}–${share(s.ci[1])}），${c2 ? "和平时的 " + share(b.up) + " <b>明显不同</b>" : "和平时的 " + share(b.up) + " <b>差不多</b>"}。`,
      `<b>Afterwards</b>: ${share(s.up / s.n)} of the similar periods rose over the next ${h} (90% range ${share(s.ci[0])}–${share(s.ci[1])}), ${c2 ? "<b>clearly different</b> from" : "<b>about the same</b> as"} the usual ${share(b.up)}.`);
  // ③ 过去准不准
  const J = WF ? wfJudge(WF.res) : null, W3 = WF && WF.res;
  const c3 = !WF ? null : J ? J.useful : false;
  let t3;
  if (!WF) t3 = T("<b>过去准不准</b>：还没检验，点上面的“开始检验”。", "<b>Track record</b>: not checked yet; use “Run the check” above.");
  else if (!J) t3 = T("<b>过去准不准</b>：这只的历史不够长，测不了。", "<b>Track record</b>: not enough history on this symbol to test.");
  else {
    const dir = W3.alwaysUp ? T("涨", "up") : T("跌", "down");
    const why = J.gap > 0.05 ? T(`比一直猜“${dir}”多对 ${Math.round(J.gap * 100)} 个百分点，<b>有一点参考价值</b>`, `${Math.round(J.gap * 100)} points better than always guessing “${dir}”: <b>somewhat useful</b>`)
      : c3 ? T(`和一直猜“${dir}”差不多，但判断“跌”之后明显更差（平均 ${pctS(W3.dnAvg)} 对 ${pctS(W3.upAvg)}），可以当风险提示，<b>有一点参考价值</b>`, `about the same as always guessing “${dir}”, but results after its “down” calls were clearly worse (${pctS(W3.dnAvg)} vs ${pctS(W3.upAvg)} on average), so it may work as a warning sign: <b>somewhat useful</b>`)
      : T(`没有比一直猜“${dir}”好，<b>参考价值不大</b>`, `no better than always guessing “${dir}”: <b>not much use</b>`);
    t3 = T(`<b>过去准不准</b>：在这只的历史上测了 ${W3.n} 次，猜对 ${share(W3.hit)}，一直猜“${dir}”对 ${share(W3.always)}；${why}。`,
      `<b>Track record</b>: ${W3.n} tests on this symbol's history, ${share(W3.hit)} right against ${share(W3.always)} for always guessing “${dir}”; ${why}.`);
  }
  const pass = [c1, c2, c3].filter(x => x === true).length;
  const lvl = c2 && pass === 3 ? 2 : c2 && pass === 2 ? 1 : 0;
  const pills = [[T("低", "Low"), ""], [T("中", "Medium"), "ok"], [T("较高", "Fairly high"), "ok"]];
  let conf = `<span class="pill ${pills[lvl][1]}">${pills[lvl][0]}</span> `;
  conf += lvl === 2 ? T("三项检验都通过：历史上这种走势之后的规律比较清楚。即使这样，也只是历史上的统计，不是预测。", "All three checks pass: what followed this kind of pattern has been fairly consistent. Even so, it is a statistic about the past, not a forecast.")
    : lvl === 1 ? T("有一点参考价值，但不够可靠。", "Somewhat informative, but not reliable.")
    : !c2 ? T("相似时期之后的涨跌和平时差不多，这次的对比<b>对判断之后的涨跌没有多少帮助</b>。", "What followed the similar periods was about the same as usual, so this match <b>says little</b> about what comes next.")
    : T("只有一项检验通过，<b>参考价值不大</b>。", "Only one check passes, so it is <b>not much use</b>.");
  if (c3 === null && c2 && lvl < 2) conf += T("（还没做“准不准”的检验，做完可能会变。）", " (The track-record check hasn't been run yet; the rating may change after it.)");
  $("facConf").innerHTML = conf;
  $("facChecks").innerHTML = [[c1, t1], [c2, t2], [c3, t3]].map(([c, t]) => `<li>${ck(c)}<span>${t}</span></li>`).join("");

  // 利率背景
  const ul = $("facRate"), m = R.matches[sel];
  if (!D.rates) {
    ul.innerHTML = `<li>${T("利率数据还没准备好（每天自动更新）。", "Rate data isn't ready yet (it updates daily).")}</li>`;
    $("facRateNote").textContent = "";
    return;
  }
  // 两个月份都写出来（最近的月份还没公布时，用的是最新公布的那个月）
  const line = (r, who) => T(`${who}：${BANK[r.now.c][0]}的政策利率 ${fmtR(r.before.v)}（${GEP.fmt.month(r.before.m)}）→ <b>${fmtR(r.now.v)}</b>（${GEP.fmt.month(r.now.m)}），`,
    `${who}: ${BANK[r.now.c][1]}'s policy rate went from ${fmtR(r.before.v)} (${GEP.fmt.month(r.before.m)}) to <b>${fmtR(r.now.v)}</b> (${GEP.fmt.month(r.now.m)}): `);
  const tr = rateInfo(st.sym, R.b), mr = rateInfo(m.id, m.e);
  const items = [];
  const tWho = T(`<b>${esc(symName(st.sym))}</b> 这一段结束时`, `When <b>${esc(symName(st.sym))}</b>'s period ended`);
  items.push(tr ? line(tr, tWho) + cycChip(tr.cyc, false) : T(`${tWho}：没有政策利率数据。`, `${tWho}: no policy-rate data.`));
  const mWho = T(`第 ${sel + 1} 像（${esc(symName(m.id))} ${ym(m.s)}–${ym(m.e)}）结束时`, `When No. ${sel + 1} (${esc(symName(m.id))} ${ym(m.s)}–${ym(m.e)}) ended`);
  const same1 = tr && tr.cyc === (mr && mr.cyc);
  items.push(mr ? line(mr, mWho) + (tr ? `<span style="white-space:nowrap">${cycChip(mr.cyc, same1)}${T("，", ",")}</span>` + T(same1 ? "和这一段<b>相同</b>。" : "和这一段<b>不同</b>。", same1 ? " <b>the same</b> as this period." : " <b>different</b> from this period.") : cycChip(mr.cyc, false))
    : T(`${mWho}：那时没有政策利率数据。`, `${mWho}: no policy-rate data for that time.`));
  if (tr) {
    const gs = R.matches.map(x => cycleOf(x.id, x.e));
    const same = gs.filter(g => g === tr.cyc).length, none = gs.filter(g => !g).length, diff = gs.length - same - none;
    items.push(T(`最像的 ${gs.length} 段里，结束时也在“${CYC[tr.cyc][1]}”的有 <b>${same}</b> 段，不同的 ${diff} 段${none ? `，没有利率数据的 ${none} 段` : ""}。（大屏幕上表里的“利率”一列是每一段的情况。）`,
      `Of the ${gs.length} closest periods, <b>${same}</b> ended in the same rate cycle (${CYC[tr.cyc][2]}), ${diff} in a different one${none ? ` and ${none} ${none === 1 ? "has" : "have"} no rate data` : ""}. (On a wide screen, the “Rates” column in the table shows each one.)`));
  }
  ul.innerHTML = items.map(t => `<li>${t}</li>`).join("");
  $("facRateNote").innerHTML = T("利率背景<b>不算进相似度，也不算进上面的综合可信度</b>：2026 年 12 月用 16 个指数的历史检验过（每种设置 400–800 次），只用利率周期相同的相似时期来判断涨跌，比用全部十段少对 0.5–4.5 个百分点，比一直猜同一个方向少对 7–10 个百分点。上面“准不准”的检验也会在这只上再算一次。",
    "The rate background is <b>not counted in the similarity or in the overall confidence above</b>: tested on 16 indices in December 2026 (400–800 tests per setting), calling the direction from only the similar periods in the same rate cycle was right 0.5–4.5 points less often than using all ten, and 7–10 points less often than always guessing the same direction. The track-record check above repeats this test on this symbol.");
}

// ============================================================
//  开始
// ============================================================
async function init() {
  const [L, Wk, Rt] = await Promise.all([getJson(BASE + "list.json"), getJson(BASE + "weekly.json"), getJson(BASE + "rates.json")]);
  if (!L || !Wk || !Wk.symbols || !Object.keys(Wk.symbols).length) {
    $("loading").textContent = T("股票数据还没准备好（每天自动更新），请明天再来看。", "Stock data isn't ready yet (it updates daily). Please check back tomorrow.");
    return;
  }
  D.markets = L.markets; D.wk = Wk;
  D.rates = Rt && Rt.areas ? Rt : null;   // 利率只作背景；没有这个文件也照常对比
  D.list = L.symbols.filter(s => Wk.symbols[s.y] && D.markets[s.m]);
  if (Wk.shiller && Wk.shiller.r && Wk.shiller.r.length > 100) {
    const at = D.list.findIndex(s => s.y === "^GSPC") + 1;
    D.list.splice(at, 0, { y: REAL, m: "US", t: "index", zh: "标普 500 扣除通胀（1871 起，月度）", en: "S&P 500 after inflation (from 1871, monthly)" });
  }
  D.list.forEach(s => D.by[s.y] = s);
  const q = new URLSearchParams(location.search);
  if (q.get("s") && D.by[q.get("s")]) { st.sym = q.get("s"); if (q.get("a") && q.get("b")) { st.a = q.get("a"); st.b = q.get("b"); } }
  if (!D.by[st.sym]) st.sym = D.by[DEF.sym] ? DEF.sym : D.list[0].y;
  renderControls();
  clampRange(false); save();
  renderRange();
  run();
  try {
    const t = await fetch("data/last_checked.txt", { cache: "no-store" });
    const d = t.ok ? new Date((await t.text()).trim()) : null;
    if (d && !isNaN(d)) $("lastChecked").textContent = d.toLocaleString(LOCALE, { timeZone: "Australia/Perth" }) + T("（珀斯时间）", " (Perth time)");
  } catch (e) {}
}

let lastW = innerWidth, rT = null;
addEventListener("resize", () => {
  clearTimeout(rT);
  rT = setTimeout(() => { if (innerWidth === lastW) return; lastW = innerWidth; if (D.wk) renderOverview(); if (RES) renderChart(); }, 150);
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (RES) renderChart(); });
window.addEventListener("gep:theme", () => { if (RES) renderChart(); });

if (!A) $("loading").textContent = T("计算程序没有加载成功，请刷新页面。", "The calculation script failed to load. Please refresh the page.");
else init().catch(e => { console.error(e); $("loading").textContent = T("加载失败，请刷新页面。", "Loading failed. Please refresh the page."); });

// ============================================================
//  跨资产相关性矩阵（2026-12-16 加入）：8 个基准品种每天涨跌的皮尔逊相关系数，在浏览器里现算。
//  数据：data/stocks/summary.json（股指最近约 300 个收盘价，日期由 assets/tradedays.js 还原）、
//        data/commodities/oil_daily.csv（布伦特）、fx_daily.csv（欧洲央行汇率）、data/bonds/recent.csv（美债 10 年期收益率）。
//  每一对单独对齐：只用两边都有数据的日子，在相邻的共同日子之间算对数涨跌（美债用收益率的变化），少于 20 个点显示“—”。
//  卡片滚到附近才下载（顶部行情条已经下载过的几份会直接用浏览器缓存）；哪份读不到，那一行就显示“—”。
// ============================================================
const CORR = [
  { k: "spx", zh: "标普 500", en: "S&P 500", sz: "标普", se: "S&P", us: true },
  { k: "ixic", zh: "纳斯达克", en: "NASDAQ", sz: "纳指", se: "Nasdaq", us: true },
  { k: "sse", zh: "上证指数", en: "SSE Composite", sz: "上证", se: "SSE", asia: true },
  { k: "hsi", zh: "恒生指数", en: "Hang Seng", sz: "恒生", se: "HSI", asia: true },
  { k: "brent", zh: "布伦特原油", en: "Brent oil", sz: "布油", se: "Brent" },
  { k: "audusd", zh: "澳元/美元", en: "AUD/USD", sz: "澳元/美元", se: "AUD/USD" },
  { k: "audcny", zh: "澳元/人民币", en: "AUD/CNY", sz: "澳元/人民币", se: "AUD/CNY" },
  { k: "us10", zh: "美债 10 年期", en: "US 10Y yield", sz: "美债10Y", se: "US10Y", yld: true }
];
const CORR_MIN = 20;
const CR = { ser: null, pin: null, mat: null, busy: false };
const getText = p => fetch(p, { cache: "no-cache" }).then(r => (r.ok ? r.text() : null)).catch(() => null);
const csvOf = t => (t ? t.trim().split(/\r?\n/).map(l => l.split(",")) : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const sgn2 = r => (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r).toFixed(2);

// 每个品种：{ d: 日期（升序）, v: 数值, exact }（只留最近约 15 个月，够算 1 年）
async function corrLoad() {
  const [sum, oil, fx, bd] = await Promise.all([getJson(BASE + "summary.json"), getText("data/commodities/oil_daily.csv"),
    getText("data/commodities/fx_daily.csv"), getText("data/bonds/recent.csv")]);
  const out = {}, cut = new Date(Date.now() - 460 * 864e5).toISOString().slice(0, 10);
  const put = (k, pts, exact = true) => {
    const ok = pts.filter(([d, v]) => ISO.test(d || "") && d >= cut && v != null && isFinite(v)).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    if (ok.length > CORR_MIN) out[k] = { d: ok.map(p => p[0]), v: ok.map(p => p[1]), exact };
  };
  const syms = sum && sum.symbols || {};
  for (const [k, y] of [["spx", "^GSPC"], ["ixic", "^IXIC"], ["sse", "000001.SS"], ["hsi", "^HSI"]]) {
    const s = syms[y], cd = s && window.GEPDays ? GEPDays.closeDates(s, y) : null;
    if (cd) put(k, cd.dates.map((d, i) => [d, s.closes[i] > 0 ? s.closes[i] : null]), cd.exact);
  }
  const num = v => (v === "" || v == null ? null : Number(v));
  const o = csvOf(oil);
  if (o.length) { const c = o[0].indexOf("brent_usd_bbl"); if (c > 0) put("brent", o.slice(1).map(r => [r[0], num(r[c]) > 0 ? num(r[c]) : null])); }
  const f = csvOf(fx);
  if (f.length) {
    const ca = f[0].indexOf("AUD"), cc = f[0].indexOf("CNY"), rows = f.slice(1);
    if (ca > 0) put("audusd", rows.map(r => [r[0], num(r[ca]) > 0 ? 1 / num(r[ca]) : null]));
    if (ca > 0 && cc > 0) put("audcny", rows.map(r => [r[0], num(r[ca]) > 0 && num(r[cc]) > 0 ? num(r[cc]) / num(r[ca]) : null]));
  }
  const b = csvOf(bd);
  if (b.length) { const c = b[0].indexOf("US10"); if (c > 0) put("us10", b.slice(1).map(r => [r[0], num(r[c])])); }
  return out;
}

// 一对：两边都有数据的日子 → 最近 N + 1 个 → N 个涨跌（股价、汇率、油价用对数涨跌，收益率用变化）→ 皮尔逊相关系数
function corrPair(A, B, ya, yb, N) {
  const mb = new Map();
  B.d.forEach((d, i) => mb.set(d, B.v[i]));
  const common = [];
  A.d.forEach((d, i) => { const v = mb.get(d); if (v != null) common.push([d, A.v[i], v]); });
  const use = common.slice(-(N + 1));
  const ra = [], rb = [];
  const ret = (y, p, q) => (y ? q - p : Math.log(q / p));
  for (let i = 1; i < use.length; i++) { ra.push(ret(ya, use[i - 1][1], use[i][1])); rb.push(ret(yb, use[i - 1][2], use[i][2])); }
  const n = ra.length;
  if (n < CORR_MIN) return { r: null, n };
  let ma = 0, mbv = 0;
  for (let i = 0; i < n; i++) { ma += ra[i]; mbv += rb[i]; }
  ma /= n; mbv /= n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const x = ra[i] - ma, y = rb[i] - mbv; sab += x * y; saa += x * x; sbb += y * y; }
  if (!(saa > 0) || !(sbb > 0)) return { r: null, n };
  return { r: Math.max(-1, Math.min(1, sab / Math.sqrt(saa * sbb))), n, from: use[0][0], to: use[use.length - 1][0] };
}
function corrMatrix(N) {
  const m = CORR.map(() => CORR.map(() => null));
  for (let i = 0; i < CORR.length; i++) for (let j = i + 1; j < CORR.length; j++) {
    const A = CR.ser[CORR[i].k], B = CR.ser[CORR[j].k];
    const c = A && B ? corrPair(A, B, !!CORR[i].yld, !!CORR[j].yld, N) : { r: null, n: 0 };
    m[i][j] = m[j][i] = c;
  }
  return m;
}
// 颜色档：正 = 青绿，负 = 珊瑚红，接近 0 = 中性灰；越强越深
const corrBin = r => {
  if (r == null) return "na";
  const a = Math.abs(r), lv = a >= 0.7 ? 4 : a >= 0.5 ? 3 : a >= 0.3 ? 2 : a >= 0.1 ? 1 : 0;
  return lv ? (r > 0 ? "p" : "n") + lv : "z";
};
// 用白话说这个相关系数是什么意思（美债那一行用的是收益率的变化，另外说明）
function corrRead(r, yld) {
  const lab = r >= 0.7 ? T("强同向", "Strong co-movement") : r >= 0.4 ? T("中度同向", "Moderate co-movement") : r >= 0.15 ? T("弱同向", "Weak co-movement")
    : r > -0.15 ? T("几乎无关", "Nearly independent")
    : yld ? (r > -0.4 ? T("弱反向", "Weakly opposite") : r > -0.7 ? T("中度反向", "Moderately opposite") : T("强反向", "Strongly opposite"))
    : r > -0.4 ? T("轻度对冲", "Mild hedge") : r > -0.7 ? T("中度对冲", "Moderate hedge") : T("强对冲", "Strong hedge");
  let why;
  if (yld) why = r >= 0.15 ? T("美债收益率上升的日子，它也多半上涨（收益率涨 = 债券价格跌，所以它和债券价格常常反着走）。", "On days US yields rose it usually rose too (yields up = bond prices down, so it tends to move against bond prices).")
    : r > -0.15 ? T("它和美债收益率每天的变化基本没有关系。", "Its daily moves are largely unrelated to changes in US yields.")
    : T("美债收益率上升的日子它多半下跌——也就是说它常常和债券价格一起涨跌，债券对它的对冲作用小。", "On days US yields rose it usually fell — so it tends to move with bond prices, and bonds hedge it less.");
  else why = r >= 0.7 ? T("两者经常同涨同跌，一起持有几乎分散不了风险。", "They tend to rise and fall together — holding both adds little diversification.")
    : r >= 0.4 ? T("多数日子方向一致，分散风险的作用有限。", "They usually move the same way, so the diversification benefit is limited.")
    : r >= 0.15 ? T("略有同向的倾向，但大部分涨跌各走各的，有一定分散作用。", "A slight tendency to move together, but mostly independent — some diversification.")
    : r > -0.15 ? T("每天的涨跌基本互不相干，放在一起分散风险的效果好。", "Their daily moves are largely unrelated — good for diversification.")
    : r > -0.4 ? T("略有反向的倾向：一个跌的日子另一个常常涨一点，有轻微的对冲作用。", "A slight tendency to move opposite ways — a mild hedge.")
    : r > -0.7 ? T("经常反向波动，能抵消相当一部分涨跌。", "They often move in opposite directions, offsetting a good part of each other's swings.")
    : T("几乎总是反向波动，互相抵消大部分涨跌。", "They almost always move opposite ways, offsetting most of each other's swings.");
  return [lab, why];
}
const corrName = i => T(CORR[i].zh, CORR[i].en);
function corrNoteHtml(i, j) {
  const c = CR.mat && CR.mat[i][j];
  if (!c) return "";
  const pair = `<b>${esc(corrName(i))} × ${esc(corrName(j))}</b>`;
  if (c.r == null) return pair + " " + esc(T(`两边都有数据的日子只有 ${c.n} 个涨跌（至少要 ${CORR_MIN} 个），不算。`, `Only ${c.n} overlapping daily moves (at least ${CORR_MIN} needed), so it isn't shown.`));
  const yld = CORR[i].yld || CORR[j].yld, [lab, why] = corrRead(c.r, yld), noise = 1.96 / Math.sqrt(c.n);
  const extra = [];
  if (Math.abs(c.r) < noise) extra.push(T(`按 ${c.n} 个点算，|r| 小于约 ${noise.toFixed(2)} 可能只是巧合（统计上和 0 分不开）。`, `With ${c.n} points, |r| below about ${noise.toFixed(2)} could be chance (not statistically different from 0).`));
  if ((CORR[i].us && CORR[j].asia) || (CORR[i].asia && CORR[j].us)) extra.push(T("亚洲股市收盘时美股还没开盘，同一天的涨跌其实不同步，所以这类组合的相关性会偏低：美股的大涨大跌常常第二天才反映到亚洲。", "Asian markets close before Wall Street opens, so same-day moves aren't simultaneous and this kind of pair understates the link — big US moves often show up in Asia the next day."));
  if (!CR.ser[CORR[i].k].exact || !CR.ser[CORR[j].k].exact) extra.push(T("股指日期是按工作日估算的，节假日前后有误差。", "Index dates are estimated from weekdays, so holidays add some error."));
  return `${pair} <span class="corr-r">r = ${sgn2(c.r)}</span> <span class="corr-tag ${corrBin(c.r)}">${esc(lab)}</span>`
    + `<span class="corr-n">${esc(T(`${c.n} 个共同交易日 · ${GEP.fmt.day(c.from)} – ${GEP.fmt.day(c.to)}`, `${c.n} shared trading days · ${GEP.fmt.day(c.from)} – ${GEP.fmt.day(c.to)}`))}</span>`
    + `<span class="corr-why">${esc(why)}${extra.length ? " " + esc(extra.join(" ")) : ""}</span>`;
}
// 没有选格子时：一句话总结最同步、最独立、最反向的组合
function corrSummaryHtml() {
  const all = [];
  for (let i = 0; i < CORR.length; i++) for (let j = i + 1; j < CORR.length; j++) { const c = CR.mat[i][j]; if (c && c.r != null) all.push({ i, j, r: c.r }); }
  if (!all.length) return esc(T("数据暂时不够，算不出相关系数。", "Not enough data to work out correlations right now."));
  const nm = p => `${esc(corrName(p.i))} × ${esc(corrName(p.j))}${T("（", " (")}${sgn2(p.r)}${T("）", ")")}`;
  const hi = all.reduce((a, b) => (b.r > a.r ? b : a)), lo = all.reduce((a, b) => (b.r < a.r ? b : a)), ind = all.reduce((a, b) => (Math.abs(b.r) < Math.abs(a.r) ? b : a));
  const parts = [T("最同步：", "Moves most alike: ") + nm(hi), T("最接近互不相关：", "Closest to independent: ") + nm(ind)];
  if (lo.r <= -0.15) parts.push(T("最反向：", "Most opposite: ") + nm(lo));
  return `<span class="corr-why">${parts.join(T("；", "; "))}${esc(T("。把鼠标移到格子上或点一下，看每一对的意思。", ". Hover over or tap any cell to see what each pair means."))}</span>`;
}
function corrShow(i, j) {
  const el = $("corrNote");
  if (!el || !CR.mat) return;
  el.innerHTML = i == null ? corrSummaryHtml() : corrNoteHtml(i, j);
  const tb = $("corrWrap").querySelector("table");
  if (!tb) return;
  tb.querySelectorAll(".is-hl").forEach(x => x.classList.remove("is-hl"));
  if (i == null) return;
  tb.querySelectorAll(`[data-row="${i}"], [data-col="${j}"]`).forEach(x => x.classList.add("is-hl"));
}
function corrRender() {
  const wrap = $("corrWrap");
  if (!wrap || !CR.ser) return;
  const N = st.corrW;
  CR.mat = corrMatrix(N);
  if (CR.pin && !(CR.mat[CR.pin[0]][CR.pin[1]])) CR.pin = null;
  $("corrWin").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.w === N)));
  const head = `<thead><tr><th scope="col" class="corr-corner"><span class="sr-only">${esc(T("品种", "Market"))}</span></th>${CORR.map((s, j) =>
    `<th scope="col" data-col="${j}" title="${esc(T(s.zh, s.en))}">${esc(T(s.sz, s.se))}</th>`).join("")}</tr></thead>`;
  const body = CORR.map((s, i) => `<tr><th scope="row" data-row="${i}">${esc(T(s.zh, s.en))}</th>${CORR.map((s2, j) => {
    if (i === j) return `<td class="corr-diag"><span aria-hidden="true">1.00</span></td>`;
    const c = CR.mat[i][j], bin = corrBin(c && c.r), pinned = CR.pin && CR.pin[0] === i && CR.pin[1] === j;
    const label = c && c.r != null ? T(`${s.zh}和${s2.zh}：相关系数 ${sgn2(c.r)}，${c.n} 个共同交易日`, `${s.en} and ${s2.en}: correlation ${sgn2(c.r)}, ${c.n} shared trading days`)
      : T(`${s.zh}和${s2.zh}：数据不够`, `${s.en} and ${s2.en}: not enough data`);
    return `<td><button type="button" class="corr-cell ${bin}" data-i="${i}" data-j="${j}" aria-pressed="${!!pinned}" aria-label="${esc(label)}">${c && c.r != null ? sgn2(c.r) : "—"}</button></td>`;
  }).join("")}</tr>`).join("");
  wrap.innerHTML = `<table class="corr-tbl"><caption class="sr-only">${esc(T(`跨资产相关系数（最近 ${N} 个共同交易日的每天涨跌）`, `Cross-asset correlations (daily moves over the last ${N} shared trading days)`))}</caption>${head}<tbody>${body}</tbody></table>`;
  corrShow(CR.pin ? CR.pin[0] : null, CR.pin ? CR.pin[1] : null);
  corrFoot();
}
function corrFoot() {
  const el = $("corrFoot");
  if (!el) return;
  const ends = Object.values(CR.ser).map(s => s.d[s.d.length - 1]).sort();
  const miss = CORR.filter(s => !CR.ser[s.k]).map(s => T(s.zh, s.en));
  el.textContent = T(`皮尔逊相关系数：+1 = 每天完全同涨同跌，0 = 互不相关，−1 = 完全反向。用每天的对数涨跌（美债用收益率每天的变化）；每一对只用两边都有收盘价的日子，60 交易日 = 最近 60 个共同交易日，1 年 = 最近 250 个，不足 ${CORR_MIN} 个显示“—”。相关性会随时间变化，过去的不代表以后。`,
      `Pearson correlation: +1 = always moving together, 0 = unrelated, −1 = always opposite. Uses daily log changes (daily yield changes for US 10Y); each pair uses only days when both have a close — 60D = the last 60 shared trading days, 1Y = the last 250; fewer than ${CORR_MIN} shows “—”. Correlations change over time; the past is no guide to the future.`)
    + (ends.length ? T(` 数据到 ${GEP.fmt.day(ends[ends.length - 1])}。`, ` Data to ${GEP.fmt.day(ends[ends.length - 1])}.`) : "")
    + (miss.length ? T(` 暂时读不到：${miss.join("、")}。`, ` Unavailable right now: ${miss.join(", ")}.`) : "");
}
(function corrInit() {
  const card = $("corrCard"), wrap = $("corrWrap"), win = $("corrWin");
  if (!card || !wrap || !win) return;
  const start = async () => {
    if (CR.ser || CR.busy) return;
    CR.busy = true;
    try { CR.ser = await corrLoad(); } catch (e) { CR.ser = {}; }
    CR.busy = false;
    corrRender();
  };
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: "400px 0px" });
    io.observe(card);
  } else start();
  win.addEventListener("click", e => {
    const b = e.target.closest("button[data-w]");
    if (!b || +b.dataset.w === st.corrW || ![60, 250].includes(+b.dataset.w)) return;
    st.corrW = +b.dataset.w; save();
    if (CR.ser) corrRender(); else { win.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); start(); }
  });
  win.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.w === st.corrW)));
  // 鼠标移上去 / 键盘移到格子上：看这一格；点一下：固定这一格（再点取消）；移开：回到固定的那格或总结
  const cellOf = e => e.target.closest && e.target.closest("button.corr-cell");
  const back = () => corrShow(CR.pin ? CR.pin[0] : null, CR.pin ? CR.pin[1] : null);
  wrap.addEventListener("pointerover", e => { const b = cellOf(e); if (b && e.pointerType === "mouse") corrShow(+b.dataset.i, +b.dataset.j); });
  wrap.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") back(); });
  wrap.addEventListener("focusin", e => { const b = cellOf(e); if (b) corrShow(+b.dataset.i, +b.dataset.j); });
  wrap.addEventListener("focusout", e => { if (!wrap.contains(e.relatedTarget)) back(); });
  wrap.addEventListener("click", e => {
    const b = cellOf(e);
    if (!b) return;
    const i = +b.dataset.i, j = +b.dataset.j, same = CR.pin && CR.pin[0] === i && CR.pin[1] === j;
    CR.pin = same ? null : [i, j];
    wrap.querySelectorAll("button.corr-cell").forEach(x => x.setAttribute("aria-pressed", String(!same && x === b)));
    corrShow(i, j);
  });
})();
