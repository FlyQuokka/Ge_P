"use strict";
const A = window.GEPAnalog;
const BASE = "data/stocks/";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LOCALE = GEP.en ? "en-AU" : "zh-CN";
const getJson = p => fetch(p, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
// 当前结果的序列类型：log = 价格、指数（涨跌幅，%）；level = 利率、收益率、利差（变化了多少个百分点，pp）
let MODE = "log";
const ppS = r => (Math.abs(r) < 0.005 ? "0.00" : (r > 0 ? "+" : "") + r.toFixed(2)) + " pp";
const bpS = r => r == null || !isFinite(r) ? "—" : (Math.round(r * 100) > 0 ? "+" : "") + Math.round(r * 100) + " bp";
const pctS = (r, dp = 1) => r == null || !isFinite(r) ? "—" : MODE === "level" ? ppS(r) : (r > 0 ? "+" : "") + (r * 100).toFixed(dp) + "%";
// 中文里的涨跌用词（level 序列说“升 / 降”）；英文的 rose / fell / up / down 两种都通用
const ZW = () => MODE === "level" ? { up: "上行", dn: "下行", u: "升", d: "降", ud: "升降" } : { up: "上涨", dn: "下跌", u: "涨", d: "跌", ud: "涨跌" };

// 读 CSV：空格子 = null；支持带引号的格子；去掉 \r。每份文件只下载一次（几个类别共用），下载失败下次再试
const TXT = {};
const fetchText = p => TXT[p] || (TXT[p] = fetch(p, { cache: "no-cache" }).then(r => r.ok ? r.text() : null).catch(() => null)
  .then(t => { if (t == null) delete TXT[p]; return t; }));
function parseCSV(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
    else if (c !== "\r") f += c;
  }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.length > 1 || r[0].trim() !== "");
}
function csvTable(text) {
  const rows = text ? parseCSV(text) : [], head = (rows.shift() || []).map(h => h.trim());
  return { head, rows, ix: name => head.indexOf(name) };
}
const numOf = s => { if (s == null) return null; const t = String(s).trim(); if (t === "") return null; const v = Number(t); return Number.isFinite(v) ? v : null; };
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
// 月度（国债、利率、黄金原油汇率）和季度（房价）数据的“之后看多久”和“最近一段”
const HS_M = [[182, "半年", "6 months"], [365, "1 年", "1 year"], [730, "2 年", "2 years"], [1095, "3 年", "3 years"], [1826, "5 年", "5 years"], [3652, "10 年", "10 years"]];
const HS_Q = [[365, "1 年", "1 year"], [730, "2 年", "2 years"], [1095, "3 年", "3 years"], [1826, "5 年", "5 years"], [3652, "10 年", "10 years"]];
const QUICK_M = [[365, "1年", "1Y"], [730, "2年", "2Y"], [1095, "3年", "3Y"], [1826, "5年", "5Y"], [3652, "10年", "10Y"], [7305, "20年", "20Y"]];
const QUICK_Q = [[1095, "3年", "3Y"], [1826, "5年", "5Y"], [3652, "10年", "10Y"], [5479, "15年", "15Y"], [7305, "20年", "20Y"]];
// 五个类别。pools：[值, 中文, 英文, 这条序列算不算在里面 (mt = 候选, me = 选中的那条)]；股票的“在哪里找”由 poolOf 处理
const CATS = {
  stocks: { hs: HS, quick: QUICK, def: { sym: "^GSPC", pool: "idx", h: 365, len: 730 },
    pools: [["idx", "全部指数（标普 500 从 1871 年起）", "All indices (S&P 500 back to 1871)"], ["self", "只找它自己的历史", "Only its own history"],
      ["mkt", "同一个市场（指数和个股）", "Same market (indices and stocks)"], ["all", "全部（指数和个股）", "Everything (indices and stocks)"]] },
  housing: { hs: HS_Q, quick: QUICK_Q, def: { sym: "h:AU", pool: "all", h: 1095, len: 3652 },
    pools: [["all", "全部房价（名义）", "All housing (nominal)", mt => mt.grp !== "natr"],
      ["nat", "全部全国指数", "All national indices", (mt, me) => mt.grp === (me.grp === "natr" ? "natr" : "nat")],
      ["au", "澳洲各城市", "Australian cities", mt => mt.grp === "au"], ["us", "美国各城市", "US cities", mt => mt.grp === "us"],
      ["eu", "欧元区各城市", "Euro-area cities", mt => mt.grp === "eu"], ["self", "只找它自己的历史", "Only its own history"]] },
  bonds: { hs: HS_M, quick: QUICK_M, def: { sym: "b:US10", pool: "kind", h: 365, len: 1826 },
    pools: [["kind", "同一种（同期限或利差）", "Same kind (tenor or spread)", (mt, me) => mt.grp === me.grp],
      ["all", "全部国债收益率和利差", "All bond yields and spreads", () => true], ["self", "只找它自己的历史", "Only its own history"]] },
  rates: { hs: HS_M, quick: QUICK_M, def: { sym: "r:AU", pool: "all", h: 365, len: 1826 },
    pools: [["all", "全部利率（央行和房贷）", "All policy and mortgage rates", () => true], ["self", "只找它自己的历史", "Only its own history"]] },
  macro: { hs: HS_M, quick: QUICK_M, def: { sym: "m:gold", pool: "kind", h: 365, len: 1826 },
    pools: [["kind", "同一类（商品或汇率）", "Same kind (commodity or FX)", (mt, me) => mt.grp === me.grp],
      ["all", "全部黄金、原油和汇率", "All gold, oil and FX", () => true], ["self", "只找它自己的历史", "Only its own history"]] }
};
const SLOT = ["sym", "a", "b", "pool", "h"];   // 每个类别各自记住的设置
const DEF = { sym: "^GSPC", a: null, b: null, pool: "idx", h: 365, stretch: true, multi: true, amp: false, before: true, corrW: 60, cat: "stocks", by: {} };
let st;
try { st = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { st = Object.assign({}, DEF); }
if (!CATS[st.cat]) st.cat = "stocks";
if (!st.by || typeof st.by !== "object") st.by = {};
const cfg = () => CATS[st.cat];
const isStk = () => st.cat === "stocks";
function fixSlot() {
  const c = cfg();
  if (!c.hs.some(h => h[0] === st.h)) st.h = c.def.h;
  if (!c.pools.some(p => p[0] === st.pool)) st.pool = c.def.pool;
}
fixSlot();
if (st.corrW !== 60 && st.corrW !== 250) st.corrW = DEF.corrW;   // 相关性矩阵的窗口：60 个或 250 个共同交易日
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
// 换类别：先把这个类别的设置存起来，再换成那个类别上次的设置（没有就用默认）
function switchSlot(to) {
  const cur = {}; SLOT.forEach(k => cur[k] = st[k]); st.by[st.cat] = cur;
  st.cat = to;
  const s = st.by[to] || {}, d = CATS[to].def;
  st.sym = s.sym || d.sym; st.a = s.a || null; st.b = s.b || null; st.pool = s.pool || d.pool; st.h = s.h || d.h;
  fixSlot();
}

// ============================================================
//  数据
// ============================================================
const REAL = "SPX-REAL";   // 标普 500 扣除通胀（Shiller 月度），只在这一页
// meta：房价、国债、利率、黄金原油汇率每条序列的说明（名字、单位、来源、数据点）；cat：每个类别已经准备好的序列
const D = { list: [], by: {}, markets: {}, wk: null, ser: {}, rates: null, meta: {}, cat: {}, polAreas: null };
const nameOf = s => T(s.zh, s.en);
const mktOf = s => D.markets[s.m] ? T(D.markets[s.m].zh, D.markets[s.m].en) : "";
const isIdx = s => s.t === "index";

function series(y) {
  if (D.ser[y]) return D.ser[y];
  const mt = D.meta[y];
  if (mt) {
    const s = A.makeSeries(y, mt.pts, Object.assign({ mode: mt.mode }, mt.info));
    s.info = mt; D.ser[y] = s;
    return s;
  }
  if (!D.wk) return null;   // 股票数据还没下载
  const sh = D.wk.shiller, info = D.by[y];
  let ser = null;
  if (y === REAL) {
    const m0 = sh.m0, pts = sh.r.map((v, k) => [A.dayOf(monthAdd(m0, k) + "-15"), v]);
    ser = A.makeSeries(y, pts, { mode: "log", step: 30.4 });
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

// ============================================================
//  房价、国债、利率、黄金原油汇率（2026-12-21 加入）：切到那个类别时才下载
//  月度数据放在每月 15 号，季度数据放在季度中间那个月的 15 号，年度数据放在 7 月 1 日
// ============================================================
const MON = 30.44, QTR = 91.31, YR = 365.25;
const MRE = /^\d{4}-\d{2}$/, QRE = /^\d{4}-Q[1-4]$/, YRE = /^\d{4}$/;
const dayM = m => A.dayOf(m + "-15");
const dayQ = p => A.dayOf(p.slice(0, 4) + "-" + ["02", "05", "08", "11"][+p.slice(6) - 1] + "-15");
const dayY = y => A.dayOf(y + "-07-01");
const avgOf = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
const byDay = (p, q) => p[0] - q[0];
const FREQ = { m: ["月度", "monthly"], q: ["季度", "quarterly"] };
const freqT = f => T(...(FREQ[f] || FREQ.m));
const symMeta = y => D.meta[y] || null;
const unitOf = y => D.meta[y] ? D.meta[y].unit : null;
const kindOf = y => D.meta[y] ? D.meta[y].kind : null;

// 中间有缺口（超过 maxGap 天没有数据）就分成几段：选的那条用最近的一段（太短就用最长的一段），
// 其他够长的段只放进“在哪里找”（同一个名字，编号后面加 ~1、~2…），不在缺口里硬连直线
function splitGaps(pts, maxGap) {
  const segs = [];
  let cur = [];
  for (const p of pts) {
    if (cur.length && p[0] - cur[cur.length - 1][0] > maxGap) { segs.push(cur); cur = []; }
    cur.push(p);
  }
  if (cur.length) segs.push(cur);
  return segs;
}
function newCat(cat) { return { cat, ids: [], hidden: [], groups: [] }; }
function reg(C, gi, def, gLabel) {
  const pts = def.pts.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1])).sort(byDay);
  if (!pts.length) return;
  const minN = def.info.minPts || A.MINPTS;
  const segs = splitGaps(pts, def.maxGap);
  let main = segs[segs.length - 1];
  const longest = segs.reduce((x, s) => s.length > x.length ? s : x, segs[0]);
  if (main.length < minN * 3 && longest.length > main.length) main = longest;
  if (main.length < minN * 2) return;
  const meta = Object.assign({}, def, { cat: C.cat, base: def.id, pts: main, d0: main[0][0], d1: main[main.length - 1][0], gaps: segs.length > 1 });
  D.meta[def.id] = meta;
  if (!C.groups[gi]) C.groups[gi] = [gLabel[0], gLabel[1], []];
  C.groups[gi][2].push(def.id); C.ids.push(def.id);
  let k = 0;
  const extra = segs.filter(s => s !== main && s.length >= minN * 2).map(s => ({ pts: s }));
  for (const x of extra.concat(def.extra || [])) {
    const xp = x.pts.slice().sort(byDay), xi = x.info || def.info;
    if (xp.length < (xi.minPts || A.MINPTS) * 2) continue;
    const id = def.id + "~" + (++k);
    D.meta[id] = Object.assign({}, meta, { id, hidden: true, pts: xp, info: xi, d0: xp[0][0], d1: xp[xp.length - 1][0], sub: x.sub || meta.sub, extra: null });
    C.hidden.push(id);
  }
}

// ---------- 房价：全国指数（BIS）、澳洲各城市（ABS 中位价 + Abelson）、美国各城市（FHFA）、欧元区城市和北京（BIS） ----------
const HG = [["全国房价指数", "National indices"], ["澳洲各城市（中位价，澳元）", "Australian cities (median price, A$)"], ["美国各城市（FHFA 指数）", "US cities (FHFA index)"],
  ["欧元区各城市（BIS 指数）", "Euro-area cities (BIS index)"], ["中国城市（BIS 指数）", "Chinese cities (BIS index)"]];
const CITY = { Perth: "珀斯", Sydney: "悉尼", Melbourne: "墨尔本", Brisbane: "布里斯班", Adelaide: "阿德莱德", Hobart: "霍巴特", Darwin: "达尔文", Canberra: "堪培拉",
  "New York": "纽约", "Los Angeles": "洛杉矶", Chicago: "芝加哥", Dallas: "达拉斯", Houston: "休斯敦", "Washington DC": "华盛顿", Miami: "迈阿密", "San Francisco": "旧金山",
  Paris: "巴黎", Berlin: "柏林", Madrid: "马德里", Rome: "罗马", Milan: "米兰", Amsterdam: "阿姆斯特丹", Vienna: "维也纳", Brussels: "布鲁塞尔", Beijing: "北京" };
const EU_PRE99 = { Paris: "FR", Berlin: "DE" };   // 1999 年以前用本国央行的利率作背景（只有这两个国家有数）
// 澳洲：ABS 季度中位价（2002 年起）和 Abelson（2004）年度中位价（1971–2003）是两个来源。
// 只有在完整重叠的年份（ABS 当年四个季度都有）里，ABS 四个季度的平均和 Abelson 当年的数每年都差不到 5%、
// 而且各年的比例相差不到 3 个百分点，才按平均比例把 Abelson 接在 ABS 前面；否则不接，Abelson 那段只作为单独的历史。
function stitchAU(absQ, abelY) {
  const q = absQ.filter(([p, v]) => QRE.test(p) && v > 0).sort((x, y) => x[0] < y[0] ? -1 : 1);
  const y = abelY.filter(([p, v]) => YRE.test(p) && v > 0).sort((x, z) => x[0] < z[0] ? -1 : 1);
  if (!q.length) return null;
  const qPts = q.map(([p, v]) => [dayQ(p), v]), firstY = q[0][0].slice(0, 4);
  const byY = {};
  q.forEach(([p, v]) => (byY[p.slice(0, 4)] = byY[p.slice(0, 4)] || []).push(v));
  const ov = y.filter(([yy]) => byY[yy] && byY[yy].length === 4).map(([yy, v]) => ({ yy, r: avgOf(byY[yy]) / v }));
  const pre = y.filter(([yy]) => yy < firstY);
  const rs = ov.map(o => o.r);
  const ok = ov.length >= 2 && rs.every(r => Math.abs(r - 1) <= 0.05) && Math.max(...rs) - Math.min(...rs) <= 0.03 &&
    pre.length >= 12 && +pre[pre.length - 1][0] === +firstY - 1;
  const dev = rs.length ? Math.max(...rs.map(r => Math.abs(r - 1))) : null;
  return { qPts, ok, f: ok ? avgOf(rs) : null, ov, dev, firstY, pre, preFrom: pre.length ? pre[0][0] : null };
}
async function buildHousing() {
  const [nt, ct] = await Promise.all([fetchText("data/longrun/national.csv"), fetchText("data/longrun/cities.csv")]);
  if (!nt && !ct) return null;
  const C = newCat("housing");
  const Q = { freq: "q", maxGap: 190, mode: "log", info: { step: QTR, minPts: 12 } };
  if (nt) {
    const NAT = { AU: ["澳洲", "Australia"], US: ["美国", "United States"], XM: ["欧元区", "Euro area"], CN: ["中国", "China"] };
    const t = csvTable(nt), ic = t.ix("country"), ip = t.ix("period"), inm = t.ix("nominal"), irl = t.ix("real");
    const by = {};
    for (const r of t.rows) {
      const c = r[ic], p = (r[ip] || "").trim();
      if (!NAT[c] || !QRE.test(p)) continue;
      by[c] = by[c] || { n: [], r: [] };
      const vn = numOf(r[inm]), vr = numOf(r[irl]);
      if (vn > 0) by[c].n.push([dayQ(p), vn]);
      if (vr > 0) by[c].r.push([dayQ(p), vr]);
    }
    for (const c of ["AU", "US", "XM", "CN"]) {
      if (!by[c]) continue;
      const base = Object.assign({}, Q, { unit: "idx", area: c, pre99: c === "XM" ? "DE" : null, sub: T("全国指数", "national index") });
      reg(C, 0, Object.assign({}, base, { id: "h:" + c, zh: NAT[c][0] + " · 全国房价", en: NAT[c][1] + " · national house prices", grp: "nat",
        src: ["国际清算银行（BIS）住宅价格指数（名义）", "BIS residential property prices (nominal)"], pts: by[c].n }), HG[0]);
      reg(C, 0, Object.assign({}, base, { id: "h:" + c + "r", zh: NAT[c][0] + " · 全国房价（扣除通胀）", en: NAT[c][1] + " · national house prices (after inflation)", grp: "natr",
        src: ["国际清算银行（BIS）住宅价格指数（扣除通胀）", "BIS residential property prices (real, after inflation)"], pts: by[c].r }), HG[0]);
    }
  }
  if (ct) {
    const t = csvTable(ct), [ic, iy, ity, ip, iv, is] = ["country", "city", "type", "period", "value", "source"].map(t.ix);
    const g = {};
    for (const r of t.rows) {
      const k = r[ic] + "|" + r[iy] + "|" + r[ity], s = (r[is] || "").trim();
      g[k] = g[k] || {}; (g[k][s] = g[k][s] || []).push([(r[ip] || "").trim(), numOf(r[iv])]);
    }
    const TYPE = { house: ["独立屋", "houses"], unit: ["公寓", "units"] };
    for (const city of ["Perth", "Sydney", "Melbourne", "Brisbane", "Adelaide", "Hobart", "Darwin", "Canberra"]) for (const ty of ["house", "unit"]) {
      const src = g["AU|" + city + "|" + ty];
      if (!src || !src.abs) continue;
      const s = stitchAU(src.abs, src.abelson2004 || []);
      if (!s) continue;
      const def = Object.assign({}, Q, { id: "h:AU-" + city.toLowerCase() + "-" + ty, zh: CITY[city] + " · " + TYPE[ty][0], en: city + " · " + TYPE[ty][1],
        sub: T("澳洲 · " + TYPE[ty][0] + "中位价", "Australia · median " + TYPE[ty][1].replace(/s$/, "") + " price"), grp: "au", unit: "aud", area: "AU" });
      const pct = v => (v * 100).toFixed(1) + "%";
      if (s.ok) {
        def.pts = s.pre.map(([yy, v]) => [dayY(yy), v * s.f]).concat(s.qPts);
        def.info = { step: QTR, pre: YR, dense: s.qPts[0][0], minPts: 12 };
        def.maxGap = 400;
        def.src = ["Abelson（2004）年度中位价 + 澳洲统计局（ABS）季度中位价", "Abelson (2004) annual medians + ABS quarterly medians"];
        def.note = [`${s.preFrom}–${+s.firstY - 1} 年是 Abelson 的年度中位价，${s.ov.map(o => o.yy).join("、")} 年和 ABS 四个季度的平均只差 ${pct(s.dev)} 以内，按平均比例 ×${s.f.toFixed(3)} 接上；${s.firstY} 年起是 ABS 季度中位价。`,
          `${s.preFrom}–${+s.firstY - 1} uses Abelson's annual medians; in ${s.ov.map(o => o.yy).join(" and ")} they were within ${pct(s.dev)} of the ABS quarterly average, so they are joined at the average ratio ×${s.f.toFixed(3)}. ABS quarterly medians from ${s.firstY}.`];
      } else {
        def.pts = s.qPts;
        def.src = ["澳洲统计局（ABS）季度中位价", "ABS quarterly median prices"];
        const why = s.ov.length ? T(`重叠的年份差到 ${pct(s.dev)}`, `in the overlapping years they differ by up to ${pct(s.dev)}`) : T("没有完整重叠的年份可以核对", "there is no full overlapping year to check them against");
        if (s.pre.length >= 24) {
          def.extra = [{ pts: s.pre.map(([yy, v]) => [dayY(yy), v]), info: { step: YR, minPts: 12 }, sub: T("Abelson 年度中位价（单独一段）", "Abelson annual medians (separate)") }];
          def.note = [`${s.firstY} 年起是 ABS 季度中位价。Abelson 的年度中位价（${s.preFrom}–${+s.firstY - 1}）和 ABS ${why}，口径不一致，所以没有接成一条；那段只作为单独的历史放进“在哪里找”（年度数据，只能和 12 年以上的时段比）。`,
            `ABS quarterly medians from ${s.firstY}. Abelson's annual medians (${s.preFrom}–${+s.firstY - 1}) were not joined on: ${why}, so the two don't measure the same thing. That stretch is only used as separate history when searching (annual data, so only periods of 12 years or more can match it).`];
        } else def.note = [`${s.firstY} 年起是 ABS 季度中位价（中位价每季度跳动较大）。`, `ABS quarterly medians from ${s.firstY} (medians are noisy from quarter to quarter).`];
      }
      reg(C, 1, def, HG[1]);
    }
    const CN_EN = { Beijing: "Beijing (existing homes)" };
    for (const [cc, gi, grp, srcKey, srcT] of [["US", 2, "us", "fhfa", ["美国联邦住房金融局（FHFA）都会区房价指数", "FHFA metro house price index"]],
      ["XM", 3, "eu", "bis_dpp", ["国际清算银行（BIS）城市房价指数", "BIS city property price index"]], ["CN", 4, "cn", "bis_dpp", ["国际清算银行（BIS）城市房价指数（二手住宅）", "BIS city property price index (existing homes)"]]]) {
      const cities = Object.keys(g).filter(k => k.startsWith(cc + "|")).map(k => k.split("|")).filter(([, , ty]) => ty === "index");
      for (const [, city] of cities) {
        const rows = (g[cc + "|" + city + "|index"] || {})[srcKey];
        if (!rows) continue;
        reg(C, gi, Object.assign({}, Q, { id: "h:" + cc + "-" + city.toLowerCase().replace(/\s+/g, "-"), zh: (CITY[city] || city) + (cc === "CN" ? "（二手住宅）" : ""), en: CN_EN[city] || city,
          sub: T({ US: "美国", XM: "欧元区", CN: "中国" }[cc], { US: "US", XM: "euro area", CN: "China" }[cc]), grp, unit: "idx", area: cc, pre99: EU_PRE99[city] || null, src: srcT,
          pts: rows.filter(([p, v]) => QRE.test(p) && v > 0).map(([p, v]) => [dayQ(p), v]) }), HG[gi]);
      }
    }
  }
  return C.ids.length ? C : null;
}

// ---------- 国债：10 年期（OECD 月平均，最近几个月接本国收益率曲线）、2 年、30 年、10 年 − 2 年利差 ----------
const BC = [["US", "美国", "US"], ["DE", "德国", "Germany"], ["FR", "法国", "France"], ["IT", "意大利", "Italy"], ["GR", "希腊", "Greece"],
  ["GB", "英国", "UK"], ["JP", "日本", "Japan"], ["CN", "中国", "China"], ["AU", "澳洲", "Australia"]];
const CURVE = { US: ["美国财政部", "US Treasury"], DE: ["德国央行", "Bundesbank"], GB: ["英格兰银行", "Bank of England"], JP: ["日本财务省", "Japan's Ministry of Finance"],
  CN: ["中债国债收益率曲线", "ChinaBond yield curve"], AU: ["澳洲储备银行", "Reserve Bank of Australia"] };
// 利率背景用哪个央行（欧元区国家 1999 年起用欧洲央行，希腊 2001 年起；之前用本国央行，没有数就不显示）
const BAREA = { US: ["US"], DE: ["XM", "DE"], FR: ["XM", "FR"], IT: ["XM", null], GR: ["XM", null, "2001-01"], GB: ["GB"], JP: ["JP"], CN: ["CN"], AU: ["AU"] };
// 10 年期：优先用 OECD 月平均（XX10m，历史长）；它最后一个月以后，接上本国收益率曲线每日数的月平均（XX10d）。
// 两种口径不完全一样：先看最近 24 个两边都有的月份，至少 12 个月、平均差不到 0.5 个百分点、差的波动小于 0.15，才接，并按平均差校正；否则不接。
function stitch10(cc, m, d) {
  const cv = CURVE[cc];
  if (!m.length && !d.length) return null;
  if (!m.length) return { pts: d, src: [`${cv[0]}（每日收益率的月平均）`, `${cv[1]} (monthly average of daily yields)`] };
  const srcM = ["经济合作与发展组织（OECD）10 年期国债收益率月平均（经 FRED）", "OECD 10-year government bond yield, monthly average (via FRED)"];
  const lastM = m[m.length - 1][0], tail = d.filter(p => p[0] > lastM);
  if (!tail.length) return { pts: m, src: srcM };
  const dm = new Map(d);
  const ov = m.filter(p => dm.has(p[0])).slice(-24).map(p => p[1] - dm.get(p[0]));
  const off = ov.length ? avgOf(ov) : 0, sd = ov.length ? Math.sqrt(avgOf(ov.map(x => (x - off) ** 2))) : Infinity;
  if (ov.length < 12 || Math.abs(off) >= 0.5 || sd >= 0.15)
    return { pts: m, src: srcM, note: [`OECD 月平均到 ${lastM}；之后${cv[0]}的日数和 OECD 口径差得较多（最近 ${ov.length} 个重叠月份平均差 ${off.toFixed(2)}），没有接上。`, `OECD monthly averages to ${lastM}; the ${cv[1]} daily data differ too much from the OECD series (average gap ${off.toFixed(2)} over ${ov.length} overlapping months), so they are not joined on.`] };
  const sgn = (off >= 0 ? "+" : "") + off.toFixed(2);
  return { pts: m.concat(tail.map(([mm, v]) => [mm, Math.round((v + off) * 1000) / 1000])), src: [srcM[0] + " + " + cv[0], srcM[1] + " + " + cv[1]],
    note: [`OECD 月平均到 ${lastM}；之后 ${tail.length} 个月接${cv[0]}每日收益率的月平均（最近 ${ov.length} 个两边都有的月份平均差 ${sgn} 个百分点，已按这个差校正）。`,
      `OECD monthly averages to ${lastM}; the last ${tail.length} month${tail.length > 1 ? "s use" : " uses"} the monthly average of ${cv[1]} daily yields, shifted by ${sgn} points (their average gap over the last ${ov.length} overlapping months).`] };
}
async function buildBonds() {
  const text = await fetchText("data/bonds/monthly.csv");
  if (!text) return null;
  const t = csvTable(text), C = newCat("bonds");
  const col = name => { const i = t.ix(name); if (i < 0) return []; const out = []; for (const r of t.rows) { const m = (r[0] || "").trim(), v = numOf(r[i]); if (MRE.test(m) && v != null) out.push([m, v]); } return out; };
  const days = ps => ps.map(([m, v]) => [dayM(m), v]);
  const M = { freq: "m", maxGap: 95, mode: "level", unit: "pct", info: { step: MON, minPts: 12 } };
  const BG = [["10 年期国债收益率", "10-year yields"], ["2 年期国债收益率", "2-year yields"], ["30 年期国债收益率", "30-year yields"], ["10 年 − 2 年利差", "10Y − 2Y spreads"]];
  const ar = cc => ({ area: BAREA[cc][0], pre99: BAREA[cc][1] || null, xmFrom: BAREA[cc][2] || null });
  const daySrc = cc => [`${CURVE[cc][0]}（每日收益率的月平均）`, `${CURVE[cc][1]} (monthly average of daily yields)`];
  for (const [cc, zh, en] of BC) {
    const s = stitch10(cc, col(cc + "10m"), CURVE[cc] ? col(cc + "10d") : []);
    if (s) reg(C, 0, Object.assign({}, M, ar(cc), { id: "b:" + cc + "10", zh: zh + " · 10 年期", en: en + " · 10-year", sub: T("10 年期收益率", "10-year yield"), grp: "y10", kind: "yield", src: s.src, note: s.note, pts: days(s.pts) }), BG[0]);
  }
  for (const [cc, zh, en] of BC) {
    if (!CURVE[cc]) continue;
    reg(C, 1, Object.assign({}, M, ar(cc), { id: "b:" + cc + "2", zh: zh + " · 2 年期", en: en + " · 2-year", sub: T("2 年期收益率", "2-year yield"), grp: "y2", kind: "yield", src: daySrc(cc), pts: days(col(cc + "2d")) }), BG[1]);
  }
  for (const [cc, zh, en] of BC) {
    if (!CURVE[cc]) continue;
    reg(C, 2, Object.assign({}, M, ar(cc), { id: "b:" + cc + "30", zh: zh + " · 30 年期", en: en + " · 30-year", sub: T("30 年期收益率", "30-year yield"), grp: "y30", kind: "yield", src: daySrc(cc), pts: days(col(cc + "30d")) }), BG[2]);
  }
  // 利差：同一条收益率曲线的 10 年期减 2 年期（两个都是每日数的月平均，口径一致）
  for (const [cc, zh, en] of BC) {
    if (!CURVE[cc]) continue;
    const two = new Map(col(cc + "2d")), sp = col(cc + "10d").filter(([m]) => two.has(m)).map(([m, v]) => [m, Math.round((v - two.get(m)) * 1000) / 1000]);
    reg(C, 3, Object.assign({}, M, ar(cc), { id: "b:" + cc + "s", zh: zh + " · 10 年 − 2 年利差", en: en + " · 10Y − 2Y spread", sub: T("10 年 − 2 年利差", "10Y − 2Y spread"), grp: "spr", kind: "spread",
      src: [`${CURVE[cc][0]}：10 年期减 2 年期（每日收益率的月平均）`, `${CURVE[cc][1]}: 10-year minus 2-year (monthly averages of daily yields)`], pts: days(sp) }), BG[3]);
  }
  return C.ids.length ? C : null;
}

// ---------- 利率：各央行政策利率（利率页的同一份数据）+ 澳洲银行标准浮动房贷利率 ----------
const RA = [["AU", "澳洲", "Australia"], ["US", "美国", "US"], ["EA", "欧元区", "Euro area"], ["DE", "德国", "Germany"], ["GB", "英国", "UK"], ["JP", "日本", "Japan"],
  ["CN", "中国", "China"], ["CA", "加拿大", "Canada"], ["NZ", "新西兰", "New Zealand"], ["CH", "瑞士", "Switzerland"], ["KR", "韩国", "Korea"], ["HK", "香港", "Hong Kong"]];
// rates/monthly.csv 的政策利率 → 利率背景用的 { 地区: { m0, r: [每月一个数或 null] } }（欧元区记作 XM，和 rates.json 一样）
function polAreasOf(text) {
  const t = csvTable(text), out = {};
  for (const [cc] of RA) {
    const i = t.ix(cc + "pol");
    if (i < 0) continue;
    const pts = t.rows.filter(r => MRE.test((r[0] || "").trim()) && numOf(r[i]) != null).map(r => [r[0].trim(), numOf(r[i])]);
    if (!pts.length) continue;
    const m0 = pts[0][0], r = [];
    for (const [m, v] of pts) r[monthDiff(m0, m)] = v;
    for (let k = 0; k < r.length; k++) if (r[k] === undefined) r[k] = null;
    out[cc === "EA" ? "XM" : cc] = { m0, r };
  }
  return out;
}
function loadPolAreas() {
  if (D.polAreas) return Promise.resolve(D.polAreas);
  return fetchText("data/rates/monthly.csv").then(t => { if (t) D.polAreas = polAreasOf(t); return D.polAreas; });
}
async function buildRates() {
  const [rt, mt] = await Promise.all([fetchText("data/rates/monthly.csv"), fetchText("data/rates/au_mortgage.csv")]);
  if (!rt && !mt) return null;
  const C = newCat("rates"), M = { freq: "m", maxGap: 95, mode: "level", unit: "pct", info: { step: MON, minPts: 12 } };
  if (rt) {
    if (!D.polAreas) D.polAreas = polAreasOf(rt);
    const t = csvTable(rt);
    for (const [cc, zh, en] of RA) {
      const i = t.ix(cc + "pol");
      if (i < 0) continue;
      const pts = t.rows.filter(r => MRE.test((r[0] || "").trim()) && numOf(r[i]) != null).map(r => [dayM(r[0].trim()), numOf(r[i])]);
      const nm = cc === "EA" ? ["欧元区 · 欧洲央行存款利率", "Euro area · ECB deposit rate"] : cc === "DE" ? ["德国 · 德国央行利率（欧元以前）", "Germany · Bundesbank rate (pre-euro)"] : [zh + " · 央行政策利率", en + " · policy rate"];
      reg(C, 0, Object.assign({}, M, { id: "r:" + cc, zh: nm[0], en: nm[1], sub: T("政策利率", "policy rate"), grp: "pol", kind: "pol",
        src: cc === "EA" ? ["欧洲央行（ECB）存款便利利率，月平均", "ECB deposit facility rate, monthly average"] : ["国际清算银行（BIS）央行政策利率，月平均（更早的美国、英国来自 NBER，经 FRED）", "BIS central-bank policy rates, monthly average (early US and UK from NBER via FRED)"],
        pts }), ["央行政策利率", "Central-bank policy rates"]);
    }
  }
  if (mt) {
    const t = csvTable(mt), i = t.ix("svr");
    if (i > 0) reg(C, 1, Object.assign({}, M, { id: "r:AUsvr", zh: "澳洲 · 银行标准浮动房贷利率", en: "Australia · standard variable mortgage rate", sub: T("房贷利率（自住）", "mortgage rate (owner-occupier)"), grp: "mort", kind: "mort",
      src: ["澳洲储备银行（RBA）表 F5：银行标准浮动房贷利率（自住）", "RBA table F5: banks' standard variable mortgage rate (owner-occupier)"],
      pts: t.rows.filter(r => MRE.test((r[0] || "").trim()) && numOf(r[i]) != null).map(r => [dayM(r[0].trim()), numOf(r[i])]) }), ["房贷利率", "Mortgage rates"]);
  }
  return C.ids.length ? C : null;
}

// ---------- 黄金、原油（世界银行，月平均，美元）和汇率（BIS，月平均） ----------
// fx_monthly.csv 的写法是“1 美元换多少澳元 / 人民币 / 欧元”：澳元/美元 = 1 ÷ AUD，欧元/美元 = 1 ÷ EUR，美元/人民币 = CNY
// 开头固定不动的那段（金本位时的 35 美元、固定汇率）去掉，从第一次变动开始
function trimFlatHead(pts) { let i = 0; while (i + 1 < pts.length && pts[i + 1][1] === pts[0][1]) i++; return pts.slice(i); }
async function buildMacro() {
  const [ct, ft] = await Promise.all([fetchText("data/commodities/monthly.csv"), fetchText("data/commodities/fx_monthly.csv")]);
  if (!ct && !ft) return null;
  const C = newCat("macro"), M = { freq: "m", maxGap: 95, mode: "log", info: { step: MON, minPts: 12 } };
  const col = (t, name, f) => { const i = t.ix(name); if (i < 0) return []; const out = []; for (const r of t.rows) { const m = (r[0] || "").trim(), v = numOf(r[i]); if (MRE.test(m) && v != null && v > 0) out.push([dayM(m), f ? f(v) : v]); } return trimFlatHead(out); };
  const G0 = ["黄金和原油（美元）", "Gold and oil (US$)"], G1 = ["汇率（月平均）", "Exchange rates (monthly average)"];
  if (ct) {
    const t = csvTable(ct), wb = ["世界银行（World Bank）大宗商品价格，月平均", "World Bank commodity prices, monthly average"];
    reg(C, 0, Object.assign({}, M, { id: "m:gold", zh: "黄金（美元/盎司）", en: "Gold (US$/oz)", sub: T("大宗商品", "commodity"), grp: "cmd", unit: "usd", area: "US", src: wb, pts: col(t, "gold_usd_oz") }), G0);
    reg(C, 0, Object.assign({}, M, { id: "m:brent", zh: "布伦特原油（美元/桶）", en: "Brent crude (US$/bbl)", sub: T("大宗商品", "commodity"), grp: "cmd", unit: "usd", area: "US", src: wb, pts: col(t, "brent_usd_bbl") }), G0);
    reg(C, 0, Object.assign({}, M, { id: "m:wti", zh: "WTI 原油（美元/桶）", en: "WTI crude (US$/bbl)", sub: T("大宗商品", "commodity"), grp: "cmd", unit: "usd", area: "US", src: wb, pts: col(t, "wti_usd_bbl") }), G0);
  }
  if (ft) {
    const t = csvTable(ft), bis = ["国际清算银行（BIS）汇率，月平均", "BIS exchange rates, monthly average"];
    reg(C, 1, Object.assign({}, M, { id: "m:audusd", zh: "澳元/美元（1 澳元换多少美元）", en: "AUD/USD (US$ per A$1)", sub: T("汇率", "exchange rate"), grp: "fx", unit: "fx", area: "AU", src: bis, pts: col(t, "AUD", v => 1 / v) }), G1);
    reg(C, 1, Object.assign({}, M, { id: "m:usdcny", zh: "美元/人民币（1 美元换多少人民币）", en: "USD/CNY (yuan per US$1)", sub: T("汇率", "exchange rate"), grp: "fx", unit: "fx", area: "CN", src: bis, pts: col(t, "CNY") }), G1);
    reg(C, 1, Object.assign({}, M, { id: "m:eurusd", zh: "欧元/美元（1 欧元换多少美元）", en: "EUR/USD (US$ per €1)", sub: T("汇率", "exchange rate"), grp: "fx", unit: "fx", area: "XM", pre99: "DE", src: bis,
      note: ["1999 年以前是国际清算银行按欧元区货币折算的数。", "Before 1999 it is the BIS's synthetic euro rate."], pts: col(t, "EUR", v => 1 / v) }), G1);
  }
  return C.ids.length ? C : null;
}

// 股票：和以前一样（list.json + weekly.json）
async function loadStocks() {
  const [L, Wk] = await Promise.all([getJson(BASE + "list.json"), getJson(BASE + "weekly.json")]);
  if (!L || !Wk || !Wk.symbols || !Object.keys(Wk.symbols).length) return null;
  D.markets = L.markets; D.wk = Wk;
  D.list = L.symbols.filter(s => Wk.symbols[s.y] && D.markets[s.m]);
  if (Wk.shiller && Wk.shiller.r && Wk.shiller.r.length > 100) {
    const at = D.list.findIndex(s => s.y === "^GSPC") + 1;
    D.list.splice(at, 0, { y: REAL, m: "US", t: "index", zh: "标普 500 扣除通胀（1871 起，月度）", en: "S&P 500 after inflation (from 1871, monthly)" });
  }
  D.list.forEach(s => D.by[s.y] = s);
  return { ids: D.list.map(s => s.y), hidden: [], groups: [] };
}
const BUILD = { stocks: loadStocks, housing: buildHousing, bonds: buildBonds, rates: buildRates, macro: buildMacro };
const LOADING = {};
// 准备好一个类别（只下载一次）；房价、国债、黄金原油汇率顺便读利率页的政策利率作背景（读不到也照常对比）
function ensureCat(cat) {
  if (D.cat[cat]) return Promise.resolve(true);
  if (!LOADING[cat]) {
    const bg = cat === "stocks" || cat === "rates" ? Promise.resolve() : loadPolAreas().catch(() => null);
    LOADING[cat] = Promise.all([BUILD[cat](), bg])
      .then(([C]) => { if (C) D.cat[cat] = C; return !!C; }, e => { console.error(e); return false; })
      .then(ok => { delete LOADING[cat]; return ok; });
  }
  return LOADING[cat];
}
const inCat = y => !!y && (isStk() ? !!D.by[y] : !!(D.meta[y] && !D.meta[y].hidden && D.meta[y].cat === st.cat));

// ------------------------------------------------------------
//  利率背景（rates.json：国际清算银行 BIS 的月度政策利率）。只作对照，不算进相似度和综合可信度
// ------------------------------------------------------------
const BANK = { US: ["美联储", "the Federal Reserve"], CN: ["中国人民银行", "the People's Bank of China"], HK: ["香港金管局", "the Hong Kong Monetary Authority"],
  JP: ["日本银行", "the Bank of Japan"], KR: ["韩国银行", "the Bank of Korea"], XM: ["欧洲央行", "the European Central Bank"], DE: ["德国央行", "the Bundesbank"], FR: ["法国央行", "the Banque de France"],
  AU: ["澳洲储备银行", "the Reserve Bank of Australia"], GB: ["英格兰银行", "the Bank of England"], CA: ["加拿大央行", "the Bank of Canada"], NZ: ["新西兰储备银行", "the Reserve Bank of New Zealand"], CH: ["瑞士央行", "the Swiss National Bank"] };
const CYC = { cut: ["↓", "降息周期", "cutting", "降息", "cut"], hike: ["↑", "加息周期", "hiking", "加息", "hike"], flat: ["→", "利率不变", "on hold", "不变", "hold"] };
// 用哪个央行：按市场；欧股 1999 年以前用德国（CAC 40 用法国）；ADR 按公司本国的市场
// 房价、国债、黄金原油汇率：按序列说明里的 area（欧元区 1999 年以前用 pre99 那个国家，没有就不显示）
function areaOf(y, m) {
  const s = D.by[y];
  if (!s) {
    const mt = D.meta[y];
    if (!mt || !mt.area) return null;
    return mt.area === "XM" && m < (mt.xmFrom || "1999-01") ? mt.pre99 || null : mt.area;
  }
  let c = s.y === REAL ? "US" : s.m === "EU" ? "XM" : s.m;
  if (c === "XM" && m < "1999-01") c = y === "^FCHI" ? "FR" : "DE";
  return c;
}
// 利率数据：股票用 rates.json（和以前一样）；其他类别优先用利率页的 monthly.csv（地区多、历史长），没有的地区再用 rates.json
let BGA = null, BGA_src = null;
function areasFor(y) {
  if (D.by[y]) return D.rates && D.rates.areas;
  if (!D.polAreas && !D.rates) return null;
  if (!BGA || BGA_src !== D.polAreas) { BGA = Object.assign({}, D.rates ? D.rates.areas : {}, D.polAreas || {}); BGA_src = D.polAreas; }
  return BGA;
}
// 这个类别显示不显示利率背景（利率类别本身就是利率，不显示）
const rateBg = () => isStk() ? !!D.rates : st.cat !== "rates" && !!(D.rates || D.polAreas);
// 某个月的政策利率；最近几个月还没公布时，沿用最新公布的数（最多 3 个月）
function rateAt(y, m) {
  const c = areaOf(y, m), ar = c && areasFor(y), s = ar && ar[c];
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
  if (!isStk()) return poolOfMeta(kind, y);
  const me = D.by[y];
  let ids;
  if (kind === "self") ids = [y];
  else if (kind === "idx") ids = D.list.filter(s => isIdx(s) && s.y !== REAL).map(s => s.y);   // 扣除通胀的那条只在选它的时候用（别的都是名义价格）
  else if (kind === "mkt") ids = D.list.filter(s => s.m === me.m && s.y !== REAL).map(s => s.y);
  else ids = D.list.filter(s => s.y !== REAL).map(s => s.y);
  if (!ids.includes(y)) ids.unshift(y);
  return ids.map(series).filter(Boolean);
}
// 房价、国债、利率、黄金原油汇率：按 CATS 里“在哪里找”的规则；“只找它自己的历史”= 它自己和它被缺口分开的更早几段
function poolOfMeta(kind, y) {
  const me = D.meta[y], C = D.cat[st.cat];
  if (!me || !C) return [];
  const all = C.ids.concat(C.hidden), p = cfg().pools.find(x => x[0] === kind);
  const ids = all.filter(id => id !== y && (kind === "self" || !p || !p[3] ? D.meta[id].base === me.base : p[3](D.meta[id], me)));
  ids.unshift(y);
  return ids.map(series).filter(Boolean);
}

// ============================================================
//  设置区
// ============================================================
// 选中的那条准备好了没有（切换类别、下载数据的时候还没有）
const ready = () => !!D.cat[st.cat] && !!series(st.sym);
function symOptions() {
  if (isStk()) {
    const groups = [];
    for (const [m, mk] of Object.entries(D.markets)) {
      const idx = D.list.filter(s => s.m === m && isIdx(s)), stk = D.list.filter(s => s.m === m && !isIdx(s));
      if (idx.length) groups.push([T(mk.zh + " · 指数", mk.en + " · indices"), idx]);
      if (stk.length) groups.push([stk.every(s => s.adr) ? T(mk.zh + " · 个股（美国上市 ADR，美元）", mk.en + " · stocks (US-listed ADRs, USD)") : T(mk.zh + " · 个股", mk.en + " · stocks"), stk]);
    }
    return groups.map(([g, xs]) => `<optgroup label="${esc(g)}">${xs.map(s => `<option value="${esc(s.y)}">${esc(nameOf(s))}${s.y === REAL ? "" : " · " + esc(s.y)}</option>`).join("")}</optgroup>`).join("");
  }
  return D.cat[st.cat].groups.filter(Boolean).map(([zh, en, ids]) => `<optgroup label="${esc(T(zh, en))}">${ids.map(y => `<option value="${esc(y)}">${esc(symName(y))}</option>`).join("")}</optgroup>`).join("");
}
function renderControls() {
  const c = cfg();
  $("symSel").innerHTML = symOptions();
  $("symSel").value = st.sym;
  $("symSel").onchange = () => { if (!D.cat[st.cat]) return; st.sym = $("symSel").value; clampRange(true); save(); renderRange(); schedule(); };
  $("hSel").innerHTML = c.hs.map(([d, zh, en]) => `<option value="${d}">${T(zh, en)}</option>`).join("");
  $("hSel").value = String(st.h);
  $("hSel").onchange = () => { st.h = +$("hSel").value; save(); if (ready()) schedule(); };
  $("poolSel").innerHTML = c.pools.map(([v, zh, en]) => `<option value="${v}">${esc(T(zh, en))}</option>`).join("");
  $("poolSel").value = st.pool;
  $("poolSel").onchange = () => { st.pool = $("poolSel").value; save(); if (ready()) schedule(); };
  for (const [id, k] of [["optStretch", "stretch"], ["optMulti", "multi"], ["optAmp", "amp"], ["optBefore", "before"]]) {
    $(id).checked = !!st[k];
    $(id).onchange = () => { st[k] = $(id).checked; save(); if (ready()) schedule(); };
  }
  $("quickSeg").innerHTML = c.quick.map(([d, zh, en]) => `<button type="button" data-d="${d}">${T(zh, en)}</button>`).join("");
  $("quickSeg").onclick = e => {
    const b = e.target.closest("button"); if (!b || !ready()) return;
    const ser = series(st.sym);
    st.b = A.isoOf(ser.last); st.a = A.isoOf(ser.last - +b.dataset.d);
    clampRange(false); save(); renderRange(); schedule();
  };
  const onDate = () => {
    if (!$("fromIn").value || !$("toIn").value || !ready()) return;
    st.a = $("fromIn").value; st.b = $("toIn").value;
    clampRange(false); save(); renderRange(); schedule();
  };
  $("fromIn").onchange = onDate; $("toIn").onchange = onDate;
}

// 时段不能超出这只的数据；换了品种时，如果原来的时段在它的数据范围外，就改成最近一段（股票两年，其他类别见 CATS 的 len）
function clampRange(symChanged) {
  const ser = series(st.sym);
  let a = st.a ? A.dayOf(st.a) : NaN, b = st.b ? A.dayOf(st.b) : NaN;
  if (!Number.isFinite(a) || !Number.isFinite(b) || (symChanged && (b > ser.last + 7 || a < ser.d0 - 7)) || b <= a) { b = ser.last; a = b - cfg().def.len; }
  b = Math.min(Math.max(b, ser.d0 + 30), ser.last);
  a = Math.max(Math.min(a, b - 30), ser.d0);
  st.a = A.isoOf(a); st.b = A.isoOf(b);
}

// 选中那条的来源、单位、时间范围（股票不显示，和以前一样）
function renderMeta() {
  const el = $("symMeta"), mt = symMeta(st.sym);
  if (!mt) { el.hidden = true; el.innerHTML = ""; return; }
  const span = mt.freq === "q" ? `${GEP.fmt.quarter(qOf(mt.d0))} – ${GEP.fmt.quarter(qOf(mt.d1))}` : `${monStr(mt.d0)} – ${monStr(mt.d1)}`;
  const unit = { pct: T("单位：%；变化用百分点（pp）表示，1 pp = 100 bp", "Unit: %; changes are in percentage points (pp), 1 pp = 100 bp"),
    idx: T("单位：指数", "Unit: index"), aud: T("单位：澳元（中位价）", "Unit: A$ (median price)"), usd: T("单位：美元", "Unit: US$"), fx: T("单位：汇率", "Unit: exchange rate") }[mt.unit] || "";
  const parts = [`<b>${freqT(mt.freq)}</b>`, span, esc(T(mt.src[0], mt.src[1])), unit];
  let extra = "";
  if (mt.kind === "yield") extra += " " + T("收益率上行 = 债券价格下跌。", "Yields up = bond prices down.");
  if (mt.kind === "spread") extra += " " + T("利差变大 = 收益率曲线变陡；小于 0 = 倒挂。", "A wider spread = a steeper curve; below 0 = inverted.");
  if (mt.note) extra += " " + esc(T(mt.note[0], mt.note[1]));
  if (mt.gaps) extra += " " + T("中间有缺口（例如没有利率目标的年份），这里用的是最近一段连续的数据（太短时用最长的一段），其他够长的几段只放进“在哪里找”。", "There are gaps in the data (for example years without a rate target): this uses the latest unbroken stretch (or the longest, if the latest is too short), and other long-enough stretches are only used when searching.");
  el.innerHTML = parts.filter(Boolean).join(" · ") + (extra ? `<br>${extra.trim()}` : "");
  el.hidden = false;
}
const qOf = d => { const s = A.isoOf(d); return s.slice(0, 4) + "-Q" + (Math.floor((+s.slice(5, 7) - 1) / 3) + 1); };

function renderRange() {
  const ser = series(st.sym);
  renderMeta();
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
  if (!ser) { OV = null; box.innerHTML = ""; return; }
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
  // 相似时期里属于它自己的（包括被缺口分开的更早几段，只画在图的范围里的）
  const mine = m => m.id === st.sym || (D.meta[m.id] && D.meta[m.id].base === st.sym && m.e > d0 && m.s < d1);
  const hits = (RES && RES.matches || []).filter(mine)
    .map(m => { const xs = Math.max(0, X(m.s)), xe = Math.min(W, X(m.e)); return `<rect x="${xs}" y="2" width="${Math.max(2, xe - xs)}" height="${H - pb - 2}" fill="var(--hit-bg)"/>`; }).join("");
  // 利率、收益率：范围跨过 0 时画一条 0 线
  const zero = ser.mode === "level" && mn < 0 && mx > 0 ? `<line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--axis)" stroke-dasharray="2 3"/>` : "";
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(T("长期走势，灰色是选中的时段", "Long-term chart; the shaded part is the selected period"))}">
    ${hits}
    <rect id="ovSel" x="${X(a)}" y="1" width="${Math.max(2, X(b) - X(a))}" height="${H - pb - 1}" fill="var(--sel-bg)" stroke="var(--ink)" stroke-width="1" rx="2"/>
    ${zero}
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
    if (!ready()) return;
    if (A.dayOf(st.b) - A.dayOf(st.a) < 20) { st.a = A.isoOf(A.dayOf(st.b) - (isStk() ? 182 : cfg().def.len)); }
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
  if (!isStk()) {
    // 月度、季度数据：这一段里至少要有 minPts 个真实的数据点（澳洲城市 2002 年以前是年度数据）
    const need = ser.minPts || A.MINPTS, have = A.nativePts(ser, a, b), eps = ser.step > 7 ? 0.05 : 0;
    if (have + eps < need) return T(`这一段只有大约 ${Math.max(0, Math.floor(have))} 个数据点，至少要 ${need} 个（${freqT(symMeta(st.sym).freq)}数据）。请选长一点的时段。`,
      `This stretch has only about ${Math.max(0, Math.floor(have))} data points; at least ${need} are needed (${freqT(symMeta(st.sym).freq)} data). Pick a longer period.`);
    return "";
  }
  const minLen = ser.step > 20 ? 610 : 182;
  if (len < minLen) return ser.step > 20
    ? T("这条是月度数据，时段至少要选 20 个月。", "This series is monthly: pick at least 20 months.")
    : T("时段至少要选半年（太短的走势比不出什么）。", "Pick at least six months (shorter stretches are too noisy to compare).");
  return "";
}
function run() {
  const id = ++runId;
  if (!ready()) return;
  MODE = series(st.sym).mode === "level" ? "level" : "log";
  const bad = checkRange();
  $("msg").textContent = bad;
  WF = null; renderWF();
  $("facCard").hidden = true;
  if (bad) { RES = null; $("res").hidden = true; $("loading").hidden = false; $("loading").textContent = bad; renderOverview(); return; }
  const u = new URL(location.href);
  u.searchParams.set("s", st.sym); u.searchParams.set("a", st.a); u.searchParams.set("b", st.b);
  if (isStk()) u.searchParams.delete("c"); else u.searchParams.set("c", st.cat);   // 股票的网址和以前一样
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
    RB = A.randomBaseline(tSer, a, b, pool, o, pool.length > 30 ? 1 : 2) || false;   // false = 算完了但没法比（例如随机走势全是平的）
    if (id === runId) { renderVerdict(); renderTiles(); renderFactors(); }
  }, 60);
}

function renderAll() { renderVerdict(); renderTiles(); renderLegend(); renderChart(); renderTable(); renderOverview(); renderFactors(); }

// ============================================================
//  结论和数字
// ============================================================
const hName = () => { const hs = cfg().hs; return T(...(hs.find(h => h[0] === st.h) || hs[Math.min(2, hs.length - 1)]).slice(1)); };
const symName = y => D.by[y] ? nameOf(D.by[y]) : D.meta[y] ? T(D.meta[y].zh, D.meta[y].en) : y;
// 表里名字下面那行小字：股票是市场，其他类别是种类
const subOf = y => D.by[y] ? mktOf(D.by[y]) : D.meta[y] ? D.meta[y].sub || "" : "";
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
    const z = ZW(), lv = MODE === "level";
    t += T(` 最像的 ${s.n} 段之后 ${h}：<b>${s.up} 段${z.up}</b>，中间值 ${chg(s.med)}；平时同样的时间${z.up}的比例是 ${share(b && b.up)}。`,
      ` In the ${h} after the ${s.n} closest periods, <b>${s.up} ${lv ? "went higher" : "rose"}</b>, with a middle result of ${chg(s.med)}; usually ${share(b && b.up)} of such stretches ${lv ? "went higher" : "rose"}.`);
    t += " " + (L === 1 ? `<span class="pill up">${T(`比平时更常${z.up}`, lv ? "Went higher more often than usual" : "Rose more often than usual")}</span>`
      : L === -1 ? `<span class="pill dn">${T(`比平时更常${z.dn}`, lv ? "Went lower more often than usual" : "Fell more often than usual")}</span>`
      : `<span class="pill">${T("和平时差不多，看不出方向", "No different from usual")}</span>`);
    if (kindOf(st.sym) === "yield") t += ` <small class="muted">${T("（收益率上行 = 债券价格下跌）", "(yields up = bond prices down)")}</small>`;
  }
  $("verdict").innerHTML = t;
}
function renderTiles() {
  const R = RES, m = R.matches[0], s = R.stats, b = R.base, h = hName(), z = ZW(), lv = MODE === "level";
  const tiles = [];
  tiles.push([T("最像的一段", "Closest match"), `${Math.round(m.score * 100)}%`,
    `${esc(symName(m.id))}<br>${ym(m.s)}–${ym(m.e)}${Math.abs(m.sc - 1) > 0.01 ? T(`（快慢 ×${m.sc}）`, ` (speed ×${m.sc})`) : ""}`]);
  tiles.push([T(`相似时期之后 ${h}`, `${h} after similar periods`), s.n ? `${s.up} / ${s.n} ${T(z.up, lv ? "higher" : "rose")}` : "—",
    s.n ? T(`${z.up}比例 90% 可信范围 ${share(s.ci[0])}–${share(s.ci[1])}<br>中间值 ${chg(s.med)}，${lv ? "最高" : "最好"} ${chg(s.best)}，${lv ? "最低" : "最差"} ${chg(s.worst)}`,
      `90% range for the share that ${lv ? "went higher" : "rose"}: ${share(s.ci[0])}–${share(s.ci[1])}<br>Middle ${chg(s.med)}, ${lv ? "highest" : "best"} ${chg(s.best)}, ${lv ? "lowest" : "worst"} ${chg(s.worst)}`) : T("之后的数据还不够", "Not enough data afterwards yet")]);
  tiles.push([T(`平时之后 ${h}`, `Any day, ${h} later`), b ? share(b.up) + T(" " + z.up, lv ? " higher" : " rose") : "—",
    b ? T(`同一批历史里随便哪天开始<br>中间值 ${chg(b.med)}，一半在 ${pctS(b.q25)} 到 ${pctS(b.q75)} 之间`, `Starting on any day in the same history<br>Middle ${chg(b.med)}, half between ${pctS(b.q25)} and ${pctS(b.q75)}`) : ""]);
  if (RB === false) tiles.push([T("随机对照", "Random check"), "—", T("没法生成可以比的随机走势（这条序列几乎不动）。", "Couldn't build comparable random paths (this series barely moves).")]);
  else if (RB) {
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
    [`<span class="sw dash" style="border-color:var(--s-blue)"></span>`, T(`它之后真实的${ZW().ud}`, "What it did next")],
    [`<span class="sw band" style="background:var(--fan-1)"></span><span class="sw" style="border-color:var(--s-orange);margin-left:-4px"></span>`, T(`${R.stats.n || R.matches.length} 段相似时期之后：中间值和中间一半的范围`, `After the ${R.stats.n || R.matches.length} similar periods: middle and middle half`)],
  ];
  if (R.base) items.push([`<span class="sw dash" style="border-color:var(--s-gray)"></span>`, T("平时的中间值", "Usual middle")]);
  $("legend").innerHTML = items.map(([sw, t]) => `<span>${sw}${t}</span>`).join("");
  if (MODE === "level") {
    // 利率、收益率、利差：“之后”是变化了多少个百分点，不是涨跌幅
    const k2 = kindOf(st.sym);
    $("chartNote").textContent = T("左边的蓝线只是用来对比形状（结尾对在这一段的结尾，幅度按比例缩放到最贴合）；右边的“之后”都是那些历史时期真实升降了多少个百分点（pp，1 pp = 100 bp），时间按它们的快慢换算过。浅橙色是十段里升得第 2 到第 9 的范围。",
      "On the left the blue line is only there to compare shapes (its end placed on this period's end and its size scaled for the closest fit); on the right, everything is the real change in percentage points after those periods (pp; 1 pp = 100 bp), with time stretched by their speed. The light orange band covers all but the highest and lowest.")
      + (k2 === "yield" ? T(" 收益率上行 = 债券价格下跌。", " Yields up = bond prices down.") : k2 === "spread" ? T(" 利差小于 0 = 收益率曲线倒挂。", " A spread below 0 = an inverted curve.") : "");
  } else $("chartNote").textContent = T("左边的蓝线只是用来对比形状（结尾对在这一段的结尾，幅度按比例缩放到最贴合）；右边的“之后”都是那些历史时期真实的涨跌幅度，时间按它们的快慢换算过。浅橙色是十段里涨得第 2 到第 9 的范围。",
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
  // 变化 → 图上的值：log 序列是对数价格，level 序列是原来的数（利率可以是 0 或负数）
  const lvl = MODE === "level";
  const lf = r => r == null || isNaN(r) ? null : lvl ? yb + r : yb + Math.log(1 + r);
  const selF = Array.from(m.fut, lf);
  const F = R.fan, q = key => F[key].map(lf);
  const q10 = q("q10"), q25 = q("q25"), q50 = q("q50"), q75 = q("q75"), q90 = q("q90");
  const act = R.actual ? Array.from(R.actual, lf) : null;
  const baseEnd = R.base ? lf(R.base.med) : null;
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
  let grid;
  if (lvl) {
    // 等差刻度（单位 %），跨过 0 时 0 线画得深一点
    const lt = linTicks(mn, mx), stp = lt.length > 1 ? lt[1] - lt[0] : 1;
    grid = lt.map(v => { const y = Y(v), z = Math.abs(v) < stp / 1000; return `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="${z ? "var(--axis)" : "var(--chart-grid)"}"/><text class="ax" x="${W - pad.r + 6}" y="${y + 4}">${fmtAx(st.sym, z ? 0 : v, stp)}</text>`; }).join("");
  } else {
    const ticksY = priceTicks(Math.exp(mn), Math.exp(mx));
    grid = ticksY.map(p => { const y = Y(Math.log(p)); return `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="var(--chart-grid)"/><text class="ax" x="${W - pad.r + 6}" y="${y + 4}">${fmtAx(st.sym, p)}</text>`; }).join("");
  }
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
// 按单位写一个数（股票没有单位，和以前一样用 fmtP）：收益率、利率 4.25%，黄金 $3,821，汇率 1.4745，中位价 $930,000，指数 158.8
function fmtV(y, v) {
  const u = unitOf(y);
  if (u === "pct") return (Math.abs(v) < 0.005 ? 0 : v).toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
  if (u === "fx") return v.toLocaleString(LOCALE, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  if (u === "aud") return "$" + Math.round(v).toLocaleString(LOCALE);
  if (u === "usd") return "$" + fmtP(v);
  return fmtP(v);
}
// 纵轴刻度上的数（短一些）：stp 是 level 序列的刻度间隔，决定小数位
function fmtAx(y, v, stp) {
  const u = unitOf(y);
  if (u === "pct") { const dp = stp >= 1 ? 0 : stp >= 0.1 && Math.abs(stp * 10 - Math.round(stp * 10)) < 1e-9 ? 1 : 2; return v.toLocaleString(LOCALE, { minimumFractionDigits: dp, maximumFractionDigits: dp }) + "%"; }
  if (u === "aud") return "$" + (Math.abs(v) >= 1e4 ? new Intl.NumberFormat(LOCALE, { notation: "compact", maximumFractionDigits: 2 }).format(v) : fmtP(v));
  if (u === "usd") return "$" + fmtP(v);
  return fmtP(v);
}
// 等差刻度：大约 5 格，间隔取 1、2、2.5、5 × 10 的几次方（可以有负数）
function linTicks(lo, hi) {
  const out = [];
  const raw = (hi - lo) / 5, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(s => s >= raw);
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(+v.toPrecision(12));
  return out;
}
// 对数坐标的价格刻度：范围不大时用整齐的等差数，范围很大时用 1、2、5 × 10 的几次方
function priceTicks(lo, hi) {
  const out = [];
  if (hi / lo > 4) {
    for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++)
      for (const f of hi / lo > 60 ? [1] : [1, 2, 5]) { const v = f * 10 ** e; if (v >= lo && v <= hi) out.push(v); }
    return out;
  }
  return linTicks(lo, hi);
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
    const m = CH.m, ex = Math.exp(CH.yb), lvl = MODE === "level";
    let h;
    if (d <= CH.b) {
      const i = Math.round((d - CH.a) / (CH.b - CH.a) * (CH.NP - 1));
      const ad = m.e - (CH.b - d) * m.sc;
      h = `<div><b>${dayStr(d)}</b></div><div class="r"><span>${esc(symName(st.sym))}</span><b>${fmtV(st.sym, lvl ? CH.tp[i] : Math.exp(CH.tp[i]))}</b></div>
        <div class="r"><span style="color:var(--s-blue)">${T("相似时期", "Match")}</span><span>${dayStr(ad)}</span></div>`;
    } else {
      // level 序列：变化写成基点（bp）
      const j = Math.round((d - CH.b) / (CH.x1 - CH.b) * (A.NF - 1)), rel = v => v == null ? null : lvl ? v - CH.yb : Math.exp(v) / ex - 1;
      const cs = r => lvl ? `<span class="${ud(r)}">${bpS(r)}</span>` : chg(r), ps = r => lvl ? bpS(r) : pctS(r);
      const mo = Math.round((d - CH.b) / 30.44);
      h = `<div><b>${T(`之后第 ${mo} 个月`, `${mo} month${mo === 1 ? "" : "s"} later`)}</b> <span class="muted">${monStr(d)}</span></div>
        <div class="r"><span style="color:var(--s-blue)">${T("第 " + (sel + 1) + " 像之后", "No. " + (sel + 1) + " after")}</span>${cs(rel(CH.selF[j]))}</div>
        <div class="r"><span style="color:var(--s-orange)">${T("中间值", "Middle")}</span>${cs(rel(CH.q50[j]))}</div>
        <div class="r"><span>${T("中间一半", "Middle half")}</span><span>${ps(rel(CH.q25[j]))} ~ ${ps(rel(CH.q75[j]))}</span></div>
        ${CH.act && CH.act[j] != null ? `<div class="r"><span>${T("真实", "Actual")}</span>${cs(rel(CH.act[j]))}</div>` : ""}`;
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
  const rb = rateBg(), z = ZW();
  const tc = rb ? cycleOf(st.sym, R.b) : null;
  const head = `<thead><tr><th>#</th><th>${T("历史时期", "Period")}</th><th>${T("相似度", "Similarity")}</th>
    <th class="hide-s" title="${esc(T(`分成 10 小段，${z.ud}方向相同的有几段`, "Of 10 parts, how many moved the same way"))}">${T("方向相同", "Same direction")}</th>
    ${multi ? `<th class="hide-s" title="${esc(T("小 = 这一段本身，中 = 往前 2 倍长，大 = 往前 4 倍长", "S = the period itself, M = 2× as long, L = 4× as long"))}">${T("大中小周期", "Cycles")}</th>` : ""}
    <th class="hide-s">${T(MODE === "level" ? "那段变化" : "那段涨跌", MODE === "level" ? "Its change" : "Its move")}</th>
    ${rb ? `<th class="hide-s" title="${esc(T("那段结束时的利率周期（和 12 个月前比）；蓝色 = 和这一段相同。只作对照，不影响相似度", "Interest-rate cycle when that period ended (against a year earlier); blue = same as this period. For comparison only; it doesn't affect the similarity"))}">${T("利率", "Rates")}</th>` : ""}
    <th>${T("之后 " + h, h + " after")}</th></tr></thead>`;
  const rows = R.matches.map((m, i) => {
    const lv = multi ? `<td class="hide-s"><span class="lvls">${R.levels.slice().reverse().map(k => `<span title="${lvTxt[k]}">${lvTxt[k]} ${m.lv[k] == null ? "—" : Math.round(m.lv[k] * 100)}</span>`).join("")}</span></td>` : "";
    const g = rb ? cycleOf(m.id, m.e) : null;
    const rc = rb ? `<td class="hide-s">${g ? `<span class="cyc${g === tc ? " same" : ""}">${CYC[g][0]} ${T(CYC[g][3], CYC[g][4])}</span>` : "—"}</td>` : "";
    const after = m.done ? chg(m.fret) : `<small>${T("数据不够", "not yet")}</small>`;
    return `<tr data-i="${i}" aria-selected="${i === sel}" tabindex="0">
      <td>${i + 1}</td>
      <td><span class="nm">${esc(symName(m.id))}</span> <small>${esc(subOf(m.id))}</small><br>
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
  // （房价、国债这些月度、季度数据算得快，不用缩小）
  let pool = RES.pool;
  if (isStk() && pool.length > 25) pool = poolOf("idx", st.sym);
  $("wfProg").hidden = false; $("wfProg").firstElementChild.style.width = "0";
  $("wfOut").innerHTML = "";
  // 有利率数据时，同时检验“只用利率周期相同的相似时期”
  const res = await A.walkForward(tSer, W, pool, Object.assign({}, o, { lvMax: Math.max(...RES.levels), cycleOf: rateBg() ? cycleOf : null }), (i, n) => { $("wfProg").firstElementChild.style.width = (i / n * 100) + "%"; });
  wfBusy = false; $("wfBtn").disabled = false; $("wfProg").hidden = true;
  if (id !== runId) return;
  WF = { res, smaller: pool !== RES.pool };
  renderWF();
  renderFactors();
};
// “准不准”的结论：比一直猜同一个方向多对 5 个百分点以上，或者判断“跌”之后明显更差（可以当风险提示），算有一点参考价值
// “明显”：涨跌幅差 5 个百分点以上；利率、收益率（level）差 0.25 个百分点以上
function wfJudge(r) {
  if (!r || r.n < 10) return null;
  const gap = r.hit - r.always;
  const sep = r.upAvg != null && r.dnAvg != null ? r.upAvg - r.dnAvg : null;
  const strongSep = sep != null && r.nUp >= 8 && r.nDn >= 8 && Math.abs(sep) > (MODE === "level" ? 0.25 : 0.05);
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
  const z = ZW(), lv = MODE === "level";
  const dirW = r.alwaysUp ? T(z.u, "up") : T(z.d, "down");
  let concl = gap > 0.05 ? T(`猜对的比例比一直猜“${dirW}”高 ${Math.round(gap * 100)} 个百分点。`, `It was right ${Math.round(gap * 100)} points more often than always guessing “${dirW}”. `)
    : T(`猜对的比例没有比一直猜“${dirW}”高多少。`, `It was not right much more often than always guessing “${dirW}”. `);
  if (strongSep) concl += lv
    ? (sep > 0 ? T(`不过判断“${z.d}”的那些次，之后平均 ${pctS(r.dnAvg)}，比判断“${z.u}”的 ${pctS(r.upAvg)} 低很多，说明判断有一定区分度。`, `But after the “down” calls the change averaged ${pctS(r.dnAvg)}, well below ${pctS(r.upAvg)} after the “up” calls, so the calls did separate the two. `)
      : T(`而且判断“${z.d}”的那些次之后反而${z.u}得更多（${pctS(r.dnAvg)} 对 ${pctS(r.upAvg)}），说明判断方向常常是反的。`, `And the “down” calls were followed by bigger rises (${pctS(r.dnAvg)} vs ${pctS(r.upAvg)}), so the calls were often backwards. `))
    : sep > 0
    ? T(`不过判断“跌”的那些次，之后平均 ${pctS(r.dnAvg)}，比判断“涨”的 ${pctS(r.upAvg)} 差很多，可以当作一种风险提示。`, `But after the “down” calls the move averaged ${pctS(r.dnAvg)}, much worse than ${pctS(r.upAvg)} after the “up” calls, so it may work as a warning sign. `)
    : T(`而且判断“跌”的那些次之后反而涨得更多（${pctS(r.dnAvg)} 对 ${pctS(r.upAvg)}），说明判断方向常常是反的。`, `And the “down” calls were followed by bigger gains (${pctS(r.dnAvg)} vs ${pctS(r.upAvg)}), so the calls were often backwards. `);
  concl += useful ? T(`但次数有限、互相重叠，也可能是运气。`, `With few, overlapping tests, this may still be luck.`)
    : T(`在这只上，相似走势对之后的${z.ud}没有明显的参考价值。`, `On this symbol, similar patterns have not been a useful guide to what came next.`);
  // 利率周期：只用利率周期和那天相同的相似时期判断，和同样那几次的“全部十段”“一直猜同一个方向”比
  const rt = r.rate;
  let rateLi = "";
  if (rateBg()) {
    if (rt && rt.n >= 10) {
      const dd = rt.hit - Math.max(rt.shapeHit, rt.always);
      rateLi = "<li>" + T(`<b>加上利率周期</b>：只用利率周期和那天相同的相似时期（至少 3 段）来判断，${rt.n} 次里对了 <b>${share(rt.hit)}</b>；同样这些次，用全部十段对了 ${share(rt.shapeHit)}，一直猜“${rt.alwaysUp ? z.u : z.d}”对了 ${share(rt.always)}。`,
        `<b>Adding the rate cycle</b>: calling from only the similar periods in the same rate cycle as that day (at least 3), ${rt.n} calls were <b>${share(rt.hit)} right</b>; on the same tests, all ten were ${share(rt.shapeHit)} right and always guessing “${rt.alwaysUp ? "up" : "down"}” ${share(rt.always)}. `) +
        (dd > 0.05 ? T("在这只上利率周期看起来有点帮助，但次数少，也可能是运气。", "Here the rate cycle seems to help a little, but with this few tests it may be luck.")
          : dd < -0.05 ? T("在这只上，加上利率周期反而更不准。", "Here, adding the rate cycle made the calls less accurate.")
          : T("差别不到 5 个百分点，说明不了什么。", "A difference of 5 points or less means nothing here.")) + "</li>";
    } else rateLi = `<li>${T(`<b>加上利率周期</b>：能这样判断的只有 ${rt ? rt.n : 0} 次（要有利率数据、至少 3 段相似时期的利率周期相同），太少，看不出来。`, `<b>Adding the rate cycle</b>: only ${rt ? rt.n : 0} tests could be called this way (rate data and at least 3 similar periods in the same rate cycle needed), too few to tell.`)}</li>`;
  }
  $("wfOut").innerHTML = `<ul>
    <li>${T(`从 ${monStr(r.from)} 到 ${monStr(r.to)} 测了 <b>${r.n}</b> 次（每次只用那天以前的数据）。`, `<b>${r.n}</b> tests from ${monStr(r.from)} to ${monStr(r.to)}, each using only earlier data.`)}</li>
    <li>${T(`相似时期多数之后${z.up}就判断“${z.u}”，多数${z.dn}就判断“${z.d}”：判断了 ${r.decided} 次，<b>对了 ${share(r.hit)}</b>。`, `Calling “up” when most similar periods rose and “down” when most fell: ${r.decided} calls, <b>${share(r.hit)} right</b>.`)}</li>
    <li>${T(`同一段时间里一直猜“${r.alwaysUp ? z.u : z.d}”能对 <b>${share(r.always)}</b>。`, `Always guessing “${r.alwaysUp ? "up" : "down"}” over the same tests: <b>${share(r.always)}</b> right.`)}</li>
    ${r.upAvg != null && r.dnAvg != null ? `<li>${T(`判断“${z.u}”的 ${r.nUp} 次，之后 ${h} 平均 ${chg(r.upAvg)}；判断“${z.d}”的 ${r.nDn} 次，平均 ${chg(r.dnAvg)}。`, `After the ${r.nUp} “up” calls, the next ${h} averaged ${chg(r.upAvg)}; after the ${r.nDn} “down” calls, ${chg(r.dnAvg)}.`)}</li>` : ""}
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
  const z = ZW(), lv = MODE === "level";
  const c1 = RB ? m0.score - RB.best > 0.03 : null;
  const t1 = RB === false ? T("<b>形状</b>：没法生成可以比的随机走势，这一项不算。", "<b>Shape</b>: couldn't build comparable random paths, so this check is skipped.")
    : !RB ? T("<b>形状</b>：正在和随机走势比…", "<b>Shape</b>: comparing with random paths…")
    : c1 ? T(`<b>形状</b>：真实历史里最像的一段（${Math.round(m0.score * 100)}%）比随机走势里最像的（${Math.round(RB.best * 100)}%）<b>明显更像</b>。`,
      `<b>Shape</b>: the best real match (${Math.round(m0.score * 100)}%) was <b>clearly closer</b> than the best random path (${Math.round(RB.best * 100)}%).`)
    : T(`<b>形状</b>：真实历史里最像的一段（${Math.round(m0.score * 100)}%）和随机走势里最像的（${Math.round(RB.best * 100)}%）<b>差不多</b>（要高出 3 个百分点以上才算更像）。`,
      `<b>Shape</b>: the best real match (${Math.round(m0.score * 100)}%) was <b>about as close</b> as the best random path (${Math.round(RB.best * 100)}%); it needs to be more than 3 points higher to count.`);
  // ② 之后和平时比
  const L = lean(), c2 = L != null && L !== 0;
  const t2 = L == null ? T(`<b>之后</b>：之后有完整 ${h} 数据的相似时期不到 5 段，看不出来。`, `<b>Afterwards</b>: fewer than 5 similar periods have a full ${h} afterwards, too few to tell.`)
    : T(`<b>之后</b>：相似时期之后 ${h} ${z.up}的比例 ${share(s.up / s.n)}（90% 可信范围 ${share(s.ci[0])}–${share(s.ci[1])}），${c2 ? "和平时的 " + share(b.up) + " <b>明显不同</b>" : "和平时的 " + share(b.up) + " <b>差不多</b>"}。`,
      `<b>Afterwards</b>: ${share(s.up / s.n)} of the similar periods ${lv ? "went higher" : "rose"} over the next ${h} (90% range ${share(s.ci[0])}–${share(s.ci[1])}), ${c2 ? "<b>clearly different</b> from" : "<b>about the same</b> as"} the usual ${share(b.up)}.`);
  // ③ 过去准不准
  const J = WF ? wfJudge(WF.res) : null, W3 = WF && WF.res;
  const c3 = !WF ? null : J ? J.useful : false;
  let t3;
  if (!WF) t3 = T("<b>过去准不准</b>：还没检验，点上面的“开始检验”。", "<b>Track record</b>: not checked yet; use “Run the check” above.");
  else if (!J) t3 = T("<b>过去准不准</b>：这只的历史不够长，测不了。", "<b>Track record</b>: not enough history on this symbol to test.");
  else {
    const dir = W3.alwaysUp ? T(z.u, "up") : T(z.d, "down");
    const why = J.gap > 0.05 ? T(`比一直猜“${dir}”多对 ${Math.round(J.gap * 100)} 个百分点，<b>有一点参考价值</b>`, `${Math.round(J.gap * 100)} points better than always guessing “${dir}”: <b>somewhat useful</b>`)
      : c3 && lv ? T(`和一直猜“${dir}”差不多，但判断“${z.d}”之后明显更低（平均 ${pctS(W3.dnAvg)} 对 ${pctS(W3.upAvg)}），判断有一定区分度，<b>有一点参考价值</b>`, `about the same as always guessing “${dir}”, but the change after its “down” calls was clearly lower (${pctS(W3.dnAvg)} vs ${pctS(W3.upAvg)} on average), so the calls did separate the two: <b>somewhat useful</b>`)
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
    : !c2 ? T(`相似时期之后的${z.ud}和平时差不多，这次的对比<b>对判断之后的${z.ud}没有多少帮助</b>。`, "What followed the similar periods was about the same as usual, so this match <b>says little</b> about what comes next.")
    : T("只有一项检验通过，<b>参考价值不大</b>。", "Only one check passes, so it is <b>not much use</b>.");
  if (c3 === null && c2 && lvl < 2) conf += T("（还没做“准不准”的检验，做完可能会变。）", " (The track-record check hasn't been run yet; the rating may change after it.)");
  $("facConf").innerHTML = conf;
  $("facChecks").innerHTML = [[c1, t1], [c2, t2], [c3, t3]].map(([c, t]) => `<li>${ck(c)}<span>${t}</span></li>`).join("");

  // “没有放进来的”（资金流向、政策事件）说的是股市，只在股票类别显示
  $("facNotIn").hidden = !isStk();
  // 利率背景
  const ul = $("facRate"), m = R.matches[sel];
  if (st.cat === "rates") {
    ul.innerHTML = `<li>${T("这条序列本身就是央行政策利率（或房贷利率），所以这里不再另外列央行利率背景。", "This series is itself a policy (or mortgage) rate, so no separate central-bank background is listed here.")}</li>`;
    $("facRateNote").textContent = "";
    return;
  }
  if (!rateBg()) {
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
  if (!isStk()) {
    $("facRateNote").innerHTML = T("利率背景<b>不算进相似度，也不算进上面的综合可信度</b>。这里用的是利率页的同一份政策利率（国际清算银行 BIS 月平均，欧元区是欧洲央行存款利率；那里没有的地区，例如法国，用股票这边 rates.json 里的 BIS 月度数）。“利率周期相同的相似时期判断得更不准”这个结论是在股票指数上检验的，房价、国债、黄金原油汇率上没有单独检验过；上面“准不准”的检验会在这条序列上再算一次。",
      "The rate background is <b>not counted in the similarity or in the overall confidence above</b>. It uses the same policy rates as the Rates page (BIS monthly averages; the ECB deposit rate for the euro area; for areas missing there, such as France, the BIS monthly figures used for stocks). The finding that same-rate-cycle matches call the direction less accurately was tested on stock indices, not on housing, bonds, gold, oil or FX; the track-record check above repeats the test on this series.");
    return;
  }
  $("facRateNote").innerHTML = T("利率背景<b>不算进相似度，也不算进上面的综合可信度</b>：2026 年 12 月用 16 个指数的历史检验过（每种设置 400–800 次），只用利率周期相同的相似时期来判断涨跌，比用全部十段少对 0.5–4.5 个百分点，比一直猜同一个方向少对 7–10 个百分点。上面“准不准”的检验也会在这只上再算一次。",
    "The rate background is <b>not counted in the similarity or in the overall confidence above</b>: tested on 16 indices in December 2026 (400–800 tests per setting), calling the direction from only the similar periods in the same rate cycle was right 0.5–4.5 points less often than using all ten, and 7–10 points less often than always guessing the same direction. The track-record check above repeats this test on this symbol.");
}

// ============================================================
//  开始
// ============================================================
// 每个类别读不到数据时的说明
const FAIL = {
  stocks: ["股票数据还没准备好（每天自动更新），请明天再来看。", "Stock data isn't ready yet (it updates daily). Please check back tomorrow."],
  housing: ["房价数据读不到，请稍后再试或者刷新页面。", "Couldn't load the house-price data. Please try again later or refresh the page."],
  bonds: ["国债数据读不到，请稍后再试或者刷新页面。", "Couldn't load the bond data. Please try again later or refresh the page."],
  rates: ["利率数据读不到，请稍后再试或者刷新页面。", "Couldn't load the interest-rate data. Please try again later or refresh the page."],
  macro: ["黄金、原油和汇率数据读不到，请稍后再试或者刷新页面。", "Couldn't load the gold, oil and FX data. Please try again later or refresh the page."]
};
let catTok = 0;
function markCat() { $("catSeg").querySelectorAll("button[data-cat]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cat === st.cat))); }
// 打开或切换到 st.cat：先清掉上一个类别的结果，下载这个类别的数据，再画（快速连点时只画最后一次点的）
async function openCat(q) {
  const tok = ++catTok;
  runId++; clearTimeout(runT);
  RES = null; RB = null; WF = null; CH = null; OV = null;
  renderWF();
  $("res").hidden = true; $("facCard").hidden = true; $("msg").textContent = ""; $("tip").hidden = true;
  $("loading").hidden = false; $("loading").textContent = T("加载中…", "Loading…");
  $("ov").innerHTML = ""; $("symMeta").hidden = true;
  markCat();
  const ok = await ensureCat(st.cat);
  if (tok !== catTok) return;
  if (!ok) { $("loading").textContent = T(...FAIL[st.cat]); return; }
  // 网址里带的品种和时段（只在打开页面时用一次）
  if (q && q.get("s") && inCat(q.get("s"))) { st.sym = q.get("s"); if (q.get("a") && q.get("b")) { st.a = q.get("a"); st.b = q.get("b"); } }
  if (!inCat(st.sym)) st.sym = inCat(cfg().def.sym) ? cfg().def.sym : D.cat[st.cat].ids[0];
  renderControls();
  clampRange(false); save();
  renderRange();
  run();
}
$("catSeg").addEventListener("click", e => {
  const b = e.target.closest("button[data-cat]");
  if (!b || !CATS[b.dataset.cat] || b.dataset.cat === st.cat) return;
  switchSlot(b.dataset.cat); save();
  openCat(null);
});

async function init() {
  const q = new URLSearchParams(location.search);
  // 网址里写了类别（股票的网址不写）就用它；只写了股票代码时是股票
  const qc = q.get("c");
  if (qc && CATS[qc] && qc !== st.cat) switchSlot(qc);
  else if (!qc && q.get("s") && !isStk()) switchSlot("stocks");
  markCat();
  // 利率背景和这个类别的数据一起下载
  const [Rt] = await Promise.all([getJson(BASE + "rates.json"), ensureCat(st.cat)]);
  D.rates = Rt && Rt.areas ? Rt : null;   // 利率只作背景；没有这个文件也照常对比
  await openCat(q);
  try {
    const t = await fetch("data/last_checked.txt", { cache: "no-store" });
    const d = t.ok ? new Date((await t.text()).trim()) : null;
    if (d && !isNaN(d)) $("lastChecked").textContent = d.toLocaleString(LOCALE, { timeZone: "Australia/Perth" }) + T("（珀斯时间）", " (Perth time)");
  } catch (e) {}
}

let lastW = innerWidth, rT = null;
addEventListener("resize", () => {
  clearTimeout(rT);
  rT = setTimeout(() => { if (innerWidth === lastW) return; lastW = innerWidth; if (ready()) renderOverview(); if (RES) renderChart(); }, 150);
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
