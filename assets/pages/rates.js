"use strict";
// ============================================================
//  名称和格式
// ============================================================
const AREAS = ["AU", "US", "EA", "DE", "GB", "JP", "CN", "CA", "NZ", "CH", "KR", "HK"];
const NOW_AREAS = AREAS.filter(a => a !== "DE");           // 德国 1999 年起用欧元区的利率，“现在”里不列
const NAME = { AU: ["澳洲", "Australia"], US: ["美国", "US"], EA: ["欧元区", "Euro area"], DE: ["德国", "Germany"], GB: ["英国", "UK"],
               JP: ["日本", "Japan"], CN: ["中国", "China"], CA: ["加拿大", "Canada"], NZ: ["新西兰", "New Zealand"],
               CH: ["瑞士", "Switzerland"], KR: ["韩国", "Korea"], HK: ["香港", "Hong Kong"] };
const BANK = { AU: ["澳洲储备银行", "Reserve Bank of Australia"], US: ["美联储", "Federal Reserve"], EA: ["欧洲央行", "European Central Bank"],
               DE: ["德国央行（1999 年以前）", "Bundesbank (before 1999)"], GB: ["英格兰银行", "Bank of England"], JP: ["日本央行", "Bank of Japan"],
               CN: ["中国人民银行", "People's Bank of China"], CA: ["加拿大央行", "Bank of Canada"], NZ: ["新西兰储备银行", "Reserve Bank of New Zealand"],
               CH: ["瑞士央行", "Swiss National Bank"], KR: ["韩国央行", "Bank of Korea"], HK: ["香港金管局", "Hong Kong Monetary Authority"] };
const SHORT = { AU: ["澳储行", "RBA"], US: ["美联储", "Fed"], EA: ["欧洲央行", "ECB"], DE: ["德国央行", "Bundesbank"], GB: ["英格兰银行", "BoE"],
                JP: ["日本央行", "BoJ"], CN: ["人民银行", "PBOC"], CA: ["加拿大央行", "BoC"], NZ: ["新西兰央行", "RBNZ"], CH: ["瑞士央行", "SNB"],
                KR: ["韩国央行", "BoK"], HK: ["金管局", "HKMA"] };
// 各央行：政策利率叫什么、多久决定一次、通胀目标（中文、英文）
const BANK_INFO = {
  AU: [["现金利率目标", "Cash rate target"], ["一年 8 次（2024 年起）；2025 年 3 月起由专门的货币政策委员会决定", "8 a year (since 2024); set by a dedicated Monetary Policy Board from March 2025"], ["2–3%，以 2.5% 为中心", "2–3%, aiming for the 2.5% midpoint"]],
  US: [["联邦基金利率目标区间（图上用区间的中点）", "Federal funds target range (charts use the midpoint)"], ["一年 8 次", "8 a year"], ["2%（个人消费支出物价），同时要充分就业", "2% (PCE prices), alongside maximum employment"]],
  EA: [["存款便利利率（2024 年 9 月起正式作为政策利率，MRO−DFR 利差收窄至 15 bp）", "Deposit facility rate (formally the policy rate since Sep 2024; MRO–DFR spread narrowed to 15 bp)"], ["一年 8 次（约每 6 周）", "8 a year (about every six weeks)"], ["2%（中期）", "2% over the medium term"]],
  DE: [["贴现率、伦巴第利率、回购利率（不同时期）", "Discount, Lombard and repo rates at different times"], ["—", "—"], ["1999 年起由欧洲央行定利率", "Rates set by the ECB from 1999"]],
  GB: [["银行利率（Bank Rate）", "Bank Rate"], ["一年 8 次", "8 a year"], ["2%（消费物价，政府定）", "2% CPI, set by the government"]],
  JP: [["无担保隔夜拆借利率的引导水平", "Guideline for the uncollateralised overnight call rate"], ["一年 8 次", "8 a year"], ["2%（2013 年起）", "2% (since 2013)"]],
  CN: [["图上是 1 年期贷款利率（2019 年 8 月起是 1 年期 LPR）；人民银行主要短期政策利率 2024 年转向 7 天逆回购，2026 年 11 月 2 日起转向隔夜逆回购（1.25%）", "Charts use the 1-year lending rate (1-year LPR since Aug 2019); the PBOC shifted its primary short-term policy anchor to the 7-day reverse repo in 2024 and the overnight reverse repo (1.25%) from 2 Nov 2026"],
       ["货币政策委员会每季开会；隔夜逆回购每个工作日招标；LPR 每月 20 日公布", "Monetary policy committee meets quarterly; daily overnight reverse repo; LPR published on the 20th of each month"],
       ["政府每年定的物价涨幅目标（2025、2026 年都是 2% 左右，之前多年是 3% 左右）", "An annual consumer price goal set by the government (around 2% in 2025 and 2026, around 3% in earlier years)"]],
  CA: [["隔夜利率目标", "Target for the overnight rate"], ["一年 8 次", "8 a year"], ["2%（1–3% 区间的中点）", "2%, the midpoint of a 1–3% range"]],
  NZ: [["官方现金利率（OCR）", "Official Cash Rate (OCR)"], ["一年 7 次", "7 a year"], ["1–3%，以 2% 为中心", "1–3%, aiming for the 2% midpoint"]],
  CH: [["瑞士央行政策利率", "SNB policy rate"], ["一年 4 次（每季）", "4 a year (quarterly)"], ["0–2%（低于 2% 算物价稳定）", "0–2% (price stability means below 2%)"]],
  KR: [["基准利率", "Base rate"], ["一年 8 次", "8 a year"], ["2%", "2%"]],
  HK: [["基本利率", "Base rate"], ["不开会：美联储改利率后跟着调", "No meetings: it moves after the Fed does"],
       ["没有通胀目标。港元按约 7.8 盯住美元，基本利率 = 美联储目标区间下限 + 0.5 个百分点（或同业拆息的平均，取较高者）", "No inflation target. The Hong Kong dollar is pegged at about 7.8 to the US dollar, and the base rate = the bottom of the Fed's target range + 0.5 points (or average interbank rates, whichever is higher)"]]
};
// 每个国家的利率数据是怎么接起来的（据 BIS 的说明）
const SERIES_NOTE = {
  AU: ["1976 年 4 月到 1990 年 1 月是银行间隔夜拆借利率（那时澳储行没有公开的利率目标）；1990 年起是现金利率目标。", "April 1976 to January 1990: the interbank overnight cash rate (the RBA had no announced target then); the cash rate target from 1990."],
  US: ["1914 年 11 月到 1954 年 6 月是纽约联储的贴现率（NBER，月平均）；1954 年 7 月到 1985 年 12 月是联邦基金的实际成交利率；之后是联邦基金目标利率，2008 年 12 月起是目标区间的中点。", "November 1914 to June 1954: the New York Fed discount rate (NBER, monthly average); July 1954 to December 1985: the effective federal funds rate; then the federal funds target, using the midpoint of the target range from December 2008."],
  EA: ["1999 年起是欧洲央行的存款便利利率。BIS 的欧元区数据在 2024 年 9 月以前用的是主要再融资利率，它比存款利率高 0.5–1 个百分点（2014–2022 年存款利率是负数时，主要再融资利率是 0）；这一页统一用存款利率，因为 2008 年以后市场利率主要跟着它走，负利率也只有它看得出来。", "From 1999: the ECB deposit facility rate. The BIS euro area series uses the main refinancing rate before September 2024, which was 0.5–1 point higher (it was 0 while the deposit rate was negative in 2014–2022); this page uses the deposit rate throughout, since market rates have mainly followed it since 2008 and only it shows the negative rates."],
  DE: ["1948 年 7 月到 1978 年是贴现率，1979–1984 年是伦巴第利率，1985–1998 年是回购利率；1999 年起德国用欧元区的利率。", "July 1948 to 1978: the discount rate; 1979–1984: the Lombard rate; 1985–1998: the repo rate. Germany has used euro area rates since 1999."],
  GB: ["1836–1939 年是英格兰银行利率（NBER，月平均），1940–1945 年没有数据；1946 年起是银行利率，其中 1972 年 10 月到 1981 年 8 月是最低贷款利率，1981 年 8 月到 1997 年 5 月是英格兰银行一级交易利率的下限，1997 年 5 月到 2006 年 8 月是回购利率。", "1836–1939: Bank Rate (NBER, monthly average); no data for 1940–1945; Bank Rate from 1946, with the minimum lending rate from October 1972 to August 1981, the Bank's minimum band 1 dealing rate from August 1981 to May 1997, and the repo rate from May 1997 to August 2006."],
  JP: ["1946 年到 1998 年 9 月是官方贴现率，之后是隔夜拆借利率的引导水平。1999 年 2 月–2000 年 8 月、2001 年 3 月–2006 年 3 月、2013 年 4 月–2016 年 9 月日本央行没有利率目标（改用资金量做目标），图上这几段空着，那些年短期利率接近 0；2016 年 9 月到 2024 年 3 月是 −0.1% 的短期政策利率。", "1946 to September 1998: the official discount rate, then the guideline for the overnight call rate. From February 1999 to August 2000, March 2001 to March 2006 and April 2013 to September 2016 the Bank of Japan had no rate target (it targeted the quantity of money instead), so those stretches are blank; short-term rates were close to zero then. September 2016 to March 2024: the short-term policy rate of −0.1%."],
  CN: ["1996 年到 2019 年 8 月是 1 年期贷款基准利率，之后是 1 年期贷款市场报价利率（LPR）。", "1996 to August 2019: the 1-year benchmark lending rate; then the 1-year Loan Prime Rate (LPR)."],
  CA: ["1960 年 7 月到 1994 年 5 月是银行利率（1980–1994 年每周跟着国库券利率浮动）；1994 年 6 月起是隔夜利率目标。", "July 1960 to May 1994: the Bank Rate (which floated weekly with Treasury bill rates in 1980–1994); the overnight rate target from June 1994."],
  NZ: ["1985 年到 1999 年 3 月是隔夜现金利率（市场利率，1985 年放开金融管制时波动极大，3 月的月平均约 69%）；1999 年 3 月起是官方现金利率。", "1985 to March 1999: the overnight cash rate (a market rate that swung wildly when financial markets were deregulated in 1985 — the March average was about 69%); the Official Cash Rate from March 1999."],
  CH: ["1946–1999 年是贴现率，2000 年到 2019 年 6 月是目标区间的中点，之后是瑞士央行政策利率。", "1946–1999: the discount rate; 2000 to June 2019: the midpoint of the target range; then the SNB policy rate."],
  KR: ["1999 年 5 月起是基准利率（2008 年以前是隔夜拆借利率目标）。", "From May 1999: the base rate (a target for the overnight call rate before 2008)."],
  HK: ["1998 年 9 月起是金管局的基本利率。", "From September 1998: the HKMA base rate."]
};
const KINDS = { crisis: ["危机和冲击", "Crises and shocks"], inflation: ["通胀", "Inflation"], recession: ["衰退和萧条", "Recessions"], policy: ["央行和政策", "Policy"], war: ["战争", "Wars"] };
const REGION = { global: ["全球", "Global"], EU: ["欧洲", "Europe"] };
const COLORS = ["--series-1", "--series-2", "--series-3", "--series-4"];
const STORE = "ge_p_rates";
const CLIP_HI = 30, CLIP_LO = -25;       // 图的上下限：极端的月份（例如新西兰 1985 年 3 月 69%）画到边上，另外写出来

const nm = a => T(...NAME[a]);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const last = a => a[a.length - 1];
const $ = id => document.getElementById(id);
const sep = () => T("、", ", ");
const rate = v => v == null || isNaN(v) ? "—" : (v < 0 ? "−" : "") + (Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? Math.abs(v).toFixed(3) : Math.abs(v).toFixed(2)) + "%";
const pc = (v, d = 1) => v == null || isNaN(v) ? "—" : (v < 0 && v.toFixed(d) !== (0).toFixed(d) ? "−" : "") + Math.abs(v).toFixed(d) + "%";
const pts = (d, dec = 2) => {
  if (d == null || isNaN(d)) return "—";
  const thr = 0.5 * Math.pow(10, -dec);
  return (d >= thr ? "+" : d <= -thr ? "−" : "±") + Math.abs(d).toFixed(dec);
};
const realPc = (d, dec = 1) => d == null || isNaN(d) ? "—" : pts(d, dec) + "%";
const ptsTxt = (d, dec = 2) => pts(d, dec) + T(" 个百分点", " pts");
const chg = d => `<span class="chg ${d > 0.004 ? "up" : d < -0.004 ? "down" : ""}">${ptsTxt(d)}</span>`;
const chgS = d => `<span class="chg ${d > 0.004 ? "up" : d < -0.004 ? "down" : ""}">${pts(d)}</span>`;   // 表格里：单位写在表头
const when = p => !p ? "" : GEP.fmt.period(String(p));
const yr = p => Number(String(p).slice(0, 4));
const money = v => "$" + Math.round(v).toLocaleString("en-AU");
// 美联储 2008 年 12 月起是目标区间：显示成“3.75–4.00%”
const rateShow = (a, v, d) => a === "US" && d >= "2008-12-16" && v != null ? (v - 0.125).toFixed(2) + "–" + (v + 0.125).toFixed(2) + "%" : rate(v);
function periodX(p) {
  p = String(p);
  const y = Number(p.slice(0, 4));
  if (p.length === 4) return y + 0.5;
  if (p[5] === "Q") return y + (Number(p[6]) * 3 - 1.5) / 12;
  const m = Number(p.slice(5, 7));
  if (p.length === 7) return y + (m - 0.5) / 12;
  return y + (m - 1) / 12 + (Number(p.slice(8, 10)) - 1) / 365.25;
}
const monthsBetween = (a, b) => (periodX(b) - periodX(a)) * 12;
const addMonths = (m, n) => { const t = yr(m) * 12 + Number(m.slice(5, 7)) - 1 + n; return Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); };

// ============================================================
//  读数据
// ============================================================
const D = {};
function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/), head = lines.shift().split(",");
  const keys = [], cols = {};
  head.slice(1).forEach(h => cols[h] = []);
  for (const l of lines) {
    const c = l.split(",");
    keys.push(c[0]);
    head.forEach((h, i) => { if (i) cols[h].push(c[i] === "" || c[i] == null ? null : Number(c[i])); });
  }
  const idx = {};
  keys.forEach((k, i) => idx[k] = i);
  return { keys, cols, idx };
}
async function load() {
  const get = async p => { const r = await fetch(p, { cache: "no-cache" }); if (!r.ok) throw new Error(p + " " + r.status); return r; };
  const [sm, mo, qu, mg] = await Promise.all([
    get("data/rates/summary.json").then(r => r.json()), get("data/rates/monthly.csv").then(r => r.text()),
    get("data/rates/quarterly.csv").then(r => r.text()), get("data/rates/au_mortgage.csv").then(r => r.text())]);
  D.S = sm.areas; D.M = parseCsv(mo); D.Q = parseCsv(qu); D.MG = parseCsv(mg);
  // 事件：长期页那份里标了 "rates" 的，加上利率页自己的；找不到文件就不显示事件
  const evs = [];
  await Promise.all(["data/longrun/events.json", "data/rates/events.json"].map(p =>
    fetch(p, { cache: "no-cache" }).then(r => r.ok ? r.json() : []).then(list => list.forEach(e => { if (e.rates) evs.push(e); })).catch(() => {})));
  D.E = evs.map(e => ({ ...e, title: T(e.title, e.title_en), note: T(e.note, e.note_en), x: periodX(e.date) }))
    .sort((a, b) => a.x - b.x).map((e, i) => ({ ...e, n: i + 1 }));
  try { D.R = await get("data/househunt/rates.json").then(r => r.json()); } catch (e) { D.R = null; }
  get("data/last_checked.txt").then(r => r.text()).then(t => { const d = new Date(t.trim()); if (!isNaN(d)) $("lastChecked").textContent = d.toLocaleString(GEP.en ? "en-AU" : "zh-CN"); }).catch(() => {});
}
const mval = (col, m) => { const i = D.M.idx[m]; return i == null || !D.M.cols[col] ? null : D.M.cols[col][i]; };
const mser = col => (D.M.cols[col] || []).map((v, i) => v == null ? null : { p: D.M.keys[i], v }).filter(Boolean);
const qser = col => (D.Q.cols[col] || []).map((v, i) => v == null ? null : { p: D.Q.keys[i], v }).filter(Boolean);
// 最近一个有数的月份（不晚于 m）
function mlast(col, upto) {
  const c = D.M.cols[col];
  if (!c) return null;
  for (let i = D.M.keys.length - 1; i >= 0; i--) if (c[i] != null && (!upto || D.M.keys[i] <= upto)) return { p: D.M.keys[i], v: c[i] };
  return null;
}
function maxIn(col, from, to) {
  let best = null;
  mser(col).forEach(o => { if (o.p >= from && o.p <= to && (!best || o.v > best.v)) best = o; });
  return best;
}
// 政策利率减通胀（同一个月）
const realSer = a => mser(a + "pol").map(o => { const c = mval(a + "cpi", o.p); return c == null ? null : { p: o.p, v: o.v - c }; }).filter(Boolean);
// 一年之内，政策利率最后一个数的日子（各地区里最新的那天）
const asOfDay = () => NOW_AREAS.map(a => D.S[a] && D.S[a].asof).filter(Boolean).sort().pop();

// ============================================================
//  设置（记在浏览器里）
// ============================================================
const state = { sel: ["AU", "US", "GB", "JP"], slots: {}, mode: "nom", range: 1950, era: null, ev: true,
                kinds: Object.keys(KINDS), one: "AU", oneRange: 1970, lines: { cpi: true, y10: true, hp: false, mort: false }, shade: { rec: true, infl: true }, pay: 4000 };
try {
  const s = JSON.parse(localStorage.getItem(STORE) || "null");
  if (s) {
    if (Array.isArray(s.sel) && s.sel.length && s.sel.every(a => AREAS.includes(a))) state.sel = s.sel.slice(0, 4);
    if (["nom", "real"].includes(s.mode)) state.mode = s.mode;
    if ([1836, 1914, 1950, 1980, 2000, 2015].includes(s.range)) state.range = s.range;
    if (typeof s.ev === "boolean") state.ev = s.ev;
    if (Array.isArray(s.kinds)) state.kinds = s.kinds.filter(k => KINDS[k]);
    if (AREAS.includes(s.one)) state.one = s.one;
    if ([0, 1970, 1990, 2005, 2015].includes(s.oneRange)) state.oneRange = s.oneRange;
    if (s.lines) Object.keys(state.lines).forEach(k => { if (typeof s.lines[k] === "boolean") state.lines[k] = s.lines[k]; });
    if (s.shade) Object.keys(state.shade).forEach(k => { if (typeof s.shade[k] === "boolean") state.shade[k] = s.shade[k]; });
    if (s.pay >= 1000 && s.pay <= 10000) state.pay = s.pay;
  }
} catch (e) {}
state.sel.forEach((a, i) => state.slots[a] = i);
const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ sel: state.sel, mode: state.mode, range: state.range, ev: state.ev, kinds: state.kinds,
  one: state.one, oneRange: state.oneRange, lines: state.lines, shade: state.shade, pay: state.pay })); } catch (e) {} };
const colorOf = a => COLORS[state.slots[a]];
const dashOf = a => state.slots[a] === 3 ? [6, 4] : [];

// ============================================================
//  现在：各央行的小卡片和几个事实
// ============================================================
// 最近一年里加了几次、降了几次
function movesSince(a, fromDay) {
  const r = (D.S[a] && D.S[a].recent) || [];
  let up = 0, dn = 0;
  for (let i = 1; i < r.length; i++) {
    if (r[i][0] < fromDay || r[i][1] == null || r[i - 1][1] == null) continue;
    if (r[i][1] > r[i - 1][1]) up++; else if (r[i][1] < r[i - 1][1]) dn++;
  }
  return { up, dn };
}
// 现在的利率是哪一年以来最高（或最低）：在这次变动以前，最近一次月平均不低于（或不高于）它的月份
function sinceExtreme(a) {
  const s = D.S[a];
  if (!s || s.rate == null || !s.since || s.prev == null) return null;
  const hi = s.rate > s.prev, m0 = s.since.slice(0, 7);
  const ser = mser(a + "pol").filter(o => o.p < m0);
  for (let i = ser.length - 1; i >= 0; i--) {
    const v = ser[i].v;
    if (hi ? v >= s.rate - 1e-6 : v <= s.rate + 1e-6) return { hi, p: ser[i].p, years: monthsBetween(ser[i].p, m0) / 12 };
  }
  return ser.length ? { hi, p: null, first: ser[0].p } : null;
}
function renderNow() {
  const day = asOfDay(), yearAgo = (Number(day.slice(0, 4)) - 1) + day.slice(4);
  $("latest").textContent = T(`政策利率更新到 ${when(day)}；通胀是各地最新公布的月份。`, `Policy rates up to ${when(day)}; inflation is the latest month published for each.`);
  $("tiles").innerHTML = NOW_AREAS.map(a => {
    const s = D.S[a];
    if (!s || s.rate == null) return "";
    const mv = movesSince(a, yearAgo), cpi = s.cpi;
    const real = s.rate != null && cpi ? s.rate - cpi.v : null;
    const d = s.prev != null ? s.rate - s.prev : null;
    const lastMove = d == null ? "" : `<div class="line">${T("上一次：", "Last move: ")}${chg(d)}</div>`;
    const year = mv.up || mv.dn
      ? [mv.up ? T(`加息 ${mv.up} 次`, `${mv.up} rise${mv.up > 1 ? "s" : ""}`) : "", mv.dn ? T(`降息 ${mv.dn} 次`, `${mv.dn} cut${mv.dn > 1 ? "s" : ""}`) : ""].filter(Boolean).join(T("、", ", "))
      : T("没有变", "no change");
    const tag = d == null ? "" : s.since >= yearAgo
      ? `<span class="tag ${d > 0 ? "up" : "down"}">${d > 0 ? T("▲ 近一年有加息", "▲ Rising this year") : T("▼ 近一年有降息", "▼ Cutting this year")}</span>`
      : `<span class="tag">${T(`${Math.floor(monthsBetween(s.since, day))} 个月没动`, `On hold for ${Math.floor(monthsBetween(s.since, day))} months`)}</span>`;
    return `<div class="card tile">
      <div class="label"><span>${esc(nm(a))}</span><small>${esc(T(...SHORT[a]))}</small></div>
      <div class="value${a === "US" ? " range" : ""}" style="white-space:nowrap">${rateShow(a, s.rate, s.since)}</div>
      <div class="when">${esc(T(`${when(s.since)}起`, `since ${when(s.since)}`))}${s.asof && periodX(day) - periodX(s.asof) > 10 / 365.25 ? esc(T(` · 数据到 ${when(s.asof)}`, ` · data to ${when(s.asof)}`)) : ""}</div>
      ${lastMove}
      <div class="line">${T("过去一年：", "Past year: ")}${esc(year)}</div>
      <div class="line">${T("通胀", "Inflation")} <b>${pc(cpi && cpi.v)}</b>${cpi ? `<span class="muted">${esc(T(`（${when(cpi.m)}）`, ` (${when(cpi.m)})`))}</span>` : ""}</div>
      <div class="line">${T("实际利率", "Real rate")} <b>${realPc(real, 1)}</b></div>
      ${tag}
    </div>`;
  }).join("");

  // 几个事实（都按当天的数据现算）
  const facts = [];
  // 过去 12 个月：只加息、只降息、有加有降、没动
  const grp = { up: [], dn: [], both: [], hold: [] };
  NOW_AREAS.forEach(a => { const m = movesSince(a, yearAgo); grp[m.up && m.dn ? "both" : m.up ? "up" : m.dn ? "dn" : "hold"].push(a); });
  const G = [["up", "只加息的有", "rises only"], ["both", "有加有降的有", "both rises and cuts"], ["dn", "只降息的有", "cuts only"], ["hold", "没动的有", "no change"]]
    .filter(([k]) => grp[k].length);
  facts.push(T("<b>过去 12 个月</b>：" + G.map(([k, z]) => `${z}${grp[k].map(nm).join("、")}（${grp[k].length} 个）`).join("；") + "。",
    "<b>Past 12 months</b>: " + G.map(([k, , e]) => `${e} — ${grp[k].map(nm).join(", ")} (${grp[k].length})`).join("; ") + "."));
  const ext = NOW_AREAS.map(a => ({ a, e: sinceExtreme(a) })).filter(o => o.e && (o.e.p ? o.e.years >= 5 : true));
  const hiL = ext.filter(o => o.e.hi), loL = ext.filter(o => !o.e.hi);
  const extTxt = o => o.e.p ? T(`${nm(o.a)} ${rate(D.S[o.a].rate)}（${yr(o.e.p)} 年以来最${o.e.hi ? "高" : "低"}）`, `${nm(o.a)} ${rate(D.S[o.a].rate)} (${o.e.hi ? "highest" : "lowest"} since ${yr(o.e.p)})`)
                            : T(`${nm(o.a)} ${rate(D.S[o.a].rate)}（${yr(o.e.first)} 年有数据以来最${o.e.hi ? "高" : "低"}）`, `${nm(o.a)} ${rate(D.S[o.a].rate)} (the ${o.e.hi ? "highest" : "lowest"} since data began in ${yr(o.e.first)})`);
  if (hiL.length || loL.length) facts.push(T("<b>多少年来最高 / 最低</b>（月平均比较，只列 5 年以上的）：", "<b>Highest or lowest in years</b> (compared with monthly averages; 5 years or more only): ")
    + [...hiL, ...loL].map(extTxt).join(T("；", "; ")) + T("。", "."));
  const neg = NOW_AREAS.filter(a => D.S[a].rate != null && D.S[a].cpi && D.S[a].rate - D.S[a].cpi.v < 0);
  const posR = NOW_AREAS.filter(a => D.S[a].rate != null && D.S[a].cpi && !neg.includes(a)).sort((p, q) => (D.S[q].rate - D.S[q].cpi.v) - (D.S[p].rate - D.S[p].cpi.v));
  facts.push(T(`<b>实际利率为负</b>（利率低于最新通胀，存款的购买力在下降）：${neg.length ? neg.map(a => `${nm(a)} ${realPc(D.S[a].rate - D.S[a].cpi.v, 1)}`).join("、") : "没有"}。${posR.length ? `最高的是 ${posR.slice(0, 2).map(a => `${nm(a)} ${realPc(D.S[a].rate - D.S[a].cpi.v, 1)}`).join("、")}。` : ""}`,
    `<b>Negative real rates</b> (rate below latest inflation, so savings lose buying power): ${neg.length ? neg.map(a => `${nm(a)} ${realPc(D.S[a].rate - D.S[a].cpi.v, 1)}`).join(", ") : "none"}.${posR.length ? ` Highest: ${posR.slice(0, 2).map(a => `${nm(a)} ${realPc(D.S[a].rate - D.S[a].cpi.v, 1)}`).join(", ")}.` : ""}`));
  const byC = NOW_AREAS.filter(a => D.S[a].cpi).sort((p, q) => D.S[q].cpi.v - D.S[p].cpi.v);
  const over3 = byC.filter(a => D.S[a].cpi.v > 3);
  facts.push(T(`<b>通胀</b>：最高的是 ${nm(byC[0])} ${pc(D.S[byC[0]].cpi.v)}，最低的是 ${nm(last(byC))} ${pc(D.S[last(byC)].cpi.v)}；高于 3% 的有 ${over3.length ? over3.map(nm).join("、") : "没有"}。大多数央行的目标是 2% 左右。`,
    `<b>Inflation</b>: highest in ${nm(byC[0])} at ${pc(D.S[byC[0]].cpi.v)}, lowest in ${nm(last(byC))} at ${pc(D.S[last(byC)].cpi.v)}; above 3% in ${over3.length ? over3.map(nm).join(", ") : "none"}. Most central banks aim for about 2%.`));
  $("facts").innerHTML = facts.map(f => `<li>${f}</li>`).join("");
}
function renderBanks() {
  $("bankTable").innerHTML = AREAS.map(a => {
    const [n, f, t] = BANK_INFO[a];
    return `<tr><td>${esc(T(...BANK[a]))}<div class="sub">${esc(nm(a))}</div></td><td data-k="${esc(T("政策利率", "Policy rate"))}">${esc(T(...n))}</td>` +
      `<td data-k="${esc(T("多久一次", "Decisions"))}">${esc(T(...f))}</td><td data-k="${esc(T("通胀目标", "Target"))}">${esc(T(...t))}</td></tr>`;
  }).join("");
  $("seriesNotes").innerHTML = AREAS.map(a => `<li><b>${esc(nm(a))}</b>：${esc(T(...SERIES_NOTE[a]))}</li>`).join("").replace(/<\/b>：/g, T("</b>：", "</b>: "));
}

// ============================================================
//  图表（Chart.js）
// ============================================================
const charts = {};
// 每条线各取离鼠标最近的一个点（各条线的时间不一定一样：每月、每季）
if (window.Chart) {
Chart.Interaction.modes.eachNearest = function (chart, e) {
  const items = [];
  chart.data.datasets.forEach((ds, di) => {
    const meta = chart.getDatasetMeta(di), el = meta.data;
    if (meta.hidden || !el.length || ds.noTip) return;
    let lo = 0, hi = el.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (el[mid].x < e.x) lo = mid + 1; else hi = mid; }
    let best = -1, bd = Infinity;
    for (const k of [lo - 1, lo]) if (k >= 0 && k < el.length && ds.data[k] && ds.data[k].y != null) { const d = Math.abs(el[k].x - e.x); if (d < bd) { bd = d; best = k; } }
    if (best >= 0 && bd < 40) items.push({ element: el[best], datasetIndex: di, index: best });
  });
  return items;
};
}
// 线尾写名字
const endLabels = {
  id: "endLabels",
  afterDatasetsDraw(chart) {
    const opt = chart.options.plugins.endLabels;
    if (!opt || !opt.on) return;
    const { ctx, chartArea: a } = chart, list = [];
    chart.data.datasets.forEach((ds, i) => {
      const el = chart.getDatasetMeta(i).data;
      let k = ds.data.length - 1;
      while (k >= 0 && (ds.data[k].y == null || !el[k])) k--;
      if (!ds.endLabel || k < 0) return;
      const p = el[k];
      if (p.x < a.left || p.x > a.right + 1) return;
      list.push({ y: Math.max(a.top, Math.min(a.bottom, p.y)), x: p.x, text: ds.endLabel, color: ds.borderColor });
    });
    list.sort((p, q) => p.y - q.y);
    for (let k = 1; k < list.length; k++) if (list[k].y - list[k - 1].y < 13) list[k].y = list[k - 1].y + 13;
    ctx.save();
    ctx.font = "11.5px system-ui, -apple-system, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    list.forEach(l => {
      ctx.fillStyle = l.color; ctx.fillRect(l.x + 4, l.y - 1, 6, 2);
      ctx.fillStyle = css("--ink-2"); ctx.fillText(l.text, Math.min(l.x + 12, a.right + 12), l.y);
    });
    ctx.restore();
  }
};
// 0 线和阴影（衰退、通胀高的月份）
const bandsAndZero = {
  id: "bandsAndZero",
  beforeDatasetsDraw(chart) {
    const o = chart.options.plugins.bandsAndZero || {};
    const { ctx, chartArea: a, scales: { x, y } } = chart;
    ctx.save();
    (o.bands || []).forEach(b => {
      const x1 = Math.max(a.left, x.getPixelForValue(b.from)), x2 = Math.min(a.right, x.getPixelForValue(b.to));
      if (x2 <= x1) return;
      ctx.fillStyle = css(b.color);
      if (b.half === 1) ctx.fillRect(x1, a.top, x2 - x1, (a.bottom - a.top) / 2);
      else if (b.half === 2) ctx.fillRect(x1, a.top + (a.bottom - a.top) / 2, x2 - x1, (a.bottom - a.top) / 2);
      else ctx.fillRect(x1, a.top, x2 - x1, a.bottom - a.top);
    });
    if (o.zero) {
      const py = Math.round(y.getPixelForValue(0)) + 0.5;
      if (py >= a.top && py <= a.bottom) { ctx.strokeStyle = css("--zero"); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke(); }
    }
    ctx.restore();
  }
};

// ---------- 历史事件（和房价页一样的画法：竖虚线 + 图上方的编号标记） ----------
const eventWhen = e => when(e.date) + (e.end === "ongoing" ? T("起（持续中）", " – ongoing") : e.end ? " – " + when(e.end) : "");
const regionName = r => REGION[r] ? T(...REGION[r]) : NAME[r] ? nm(r) : r;
// 某个地区的事件：全球的 + 这个地区的；“欧洲”的事件算到欧元区、德国、英国
const regionHit = (r, areas) => r === "global" || areas.includes(r) || r === "EU" && areas.some(a => ["EA", "DE", "GB"].includes(a));
const eventsFor = areas => state.ev ? D.E.filter(e => state.kinds.includes(e.rates) && regionHit(e.region, areas)) : [];
function renderEventList(start, end) {
  const areas = state.sel;
  const list = D.E.filter(e => state.kinds.includes(e.rates));
  const inWin = e => regionHit(e.region, areas) && (start == null || (e.x >= start && e.x <= end));
  $("evCount").textContent = list.filter(inWin).length;
  $("evTable").innerHTML = list.map(e => `<tr style="${inWin(e) ? "" : "opacity:.4"}">
      <td>${e.n}</td><td>${esc(eventWhen(e))}<div class="sub">${esc(regionName(e.region))}</div></td>
      <td><span class="kind">${esc(T(...KINDS[e.rates]))}</span> <b>${esc(e.title)}</b><br>${esc(e.note)}</td></tr>`).join("");
}
function makeEventPlugin(getEvents) {
  return {
    id: "historyEvents",
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea: a, scales: { x } } = chart, list = getEvents();
      ctx.save();
      ctx.fillStyle = css("--event-band");
      if (chart.options.plugins.eventBands) list.forEach(e => {
        if (!e.end) return;
        const x1 = Math.max(a.left, x.getPixelForValue(e.x));
        const x2 = e.end === "ongoing" ? a.right : Math.min(a.right, x.getPixelForValue(periodX(e.end)));
        if (x2 > x1) ctx.fillRect(x1, a.top, x2 - x1, a.bottom - a.top);
      });
      ctx.strokeStyle = css("--event-line"); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      list.forEach(e => {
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
      // 标记排成上下两排，从右往左摆；正对竖线放不下时可以往左偏一点，两排都放不下才和左边的合并（如“10–12”）
      const MAX_SHIFT = 24, boxWidth = box.clientWidth, groups = [], rowLeft = [Infinity, Infinity];
      getEvents().slice().reverse().forEach(e => {
        const px = x.getPixelForValue(e.x);
        if (px < a.left - 1 || px > a.right + 1) return;
        const w = widthOf([e]);
        const ideal = Math.min(px + w / 2, boxWidth - 2);
        const options = [0, 1].map(r => ({ row: r, right: Math.min(ideal, rowLeft[r] - 2) }))
          .filter(o => ideal - o.right <= MAX_SHIFT && o.right - w >= 2).sort((p, q) => q.right - p.right);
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
               ` aria-label="${esc(T("历史事件", "Historical event"))} ${text}">${text}` +
               `<span class="ev-pop" style="left:${popLeft.toFixed(1)}px;width:${popWidth}px">${pop}</span></button>`;
      }).join("");
    }
  };
}

// sets: [{ label, color, points:[{x,y,p}], dash, endLabel, width }]
// opt: { start, end, value, events (函数), bands, zero, clip, title }
function timeChart(id, sets, opt) {
  if (!window.Chart) return false;
  const start = opt.start, endX = opt.end;
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
  const box = $(id).parentNode, oldLayer = box.querySelector(".ev-layer");
  if (oldLayer) oldLayer.remove();
  if (!isFinite(start) || !isFinite(endX) || endX <= start) return false;
  const evs = opt.events ? opt.events() : [];
  const surface = css("--surface");
  const anyEnd = sets.some(s => s.endLabel);
  // 极端值：画到边上
  const vis = sets.flatMap(s => s.points.filter(o => o.x >= start && o.x <= endX && o.y != null).map(o => o.y));
  let yMax = vis.length ? Math.max(...vis) : 1, yMin = vis.length ? Math.min(...vis) : 0;
  const clipped = yMax > CLIP_HI || yMin < CLIP_LO;
  charts[id] = new Chart($(id), {
    type: "line",
    plugins: [bandsAndZero, endLabels].concat(opt.events ? [makeEventPlugin(opt.events)] : []),
    data: {
      datasets: sets.map(s => ({
        label: s.label, data: s.points, endLabel: s.endLabel, noTip: s.noTip,
        borderColor: css(s.color), backgroundColor: css(s.color),
        borderWidth: s.width || 1.8, borderDash: s.dash || [],
        pointRadius: 0, pointHoverRadius: 4, pointHoverBorderWidth: 2, pointHoverBorderColor: surface,
        tension: 0, spanGaps: false, fill: false, clip: 4
      }))
    },
    options: {
      maintainAspectRatio: false, animation: false, parsing: false, normalized: true,
      layout: { padding: { right: anyEnd ? 70 : 6, top: evs.length ? 50 : 6 } },
      interaction: { mode: "eachNearest", intersect: false },
      plugins: {
        legend: { display: false }, endLabels: { on: anyEnd }, eventBands: !!opt.eventBands,
        bandsAndZero: { bands: opt.bands || [], zero: opt.zero !== false },
        tooltip: {
          backgroundColor: surface, titleColor: css("--ink"), bodyColor: css("--ink-2"), borderColor: css("--axis"), borderWidth: 1,
          padding: 10, boxPadding: 4, usePointStyle: true,
          callbacks: {
            title: items => !items.length ? "" : when(items[0].raw.p),
            label: item => {
              const p = item.raw.p, t0 = item.chart.tooltip.dataPoints[0].raw.p;
              return " " + item.dataset.label + T("：", ": ") + (opt.value || pc)(item.raw.y) + (p !== t0 ? T(`（${when(p)}）`, ` (${when(p)})`) : "");
            }
          }
        }
      },
      scales: {
        x: {
          type: "linear", min: start, max: endX, grid: { display: false }, border: { color: css("--axis") },
          ticks: { color: css("--muted"), maxRotation: 0, includeBounds: false, autoSkip: false, callback: v => Number.isInteger(Math.round(v * 1e6) / 1e6) ? String(Math.round(v)) : "" },
          afterBuildTicks: ax => {
            // 年份之间至少留 44 像素（手机上图窄，就隔得远一点）
            const perYear = (ax.width || ax.chart.width) / Math.max(1, ax.max - ax.min);
            const yearStep = [1, 2, 5, 10, 20, 25, 50, 100].find(st => st * perYear >= 44) || 100;
            const t = [];
            for (let y = Math.ceil(ax.min / yearStep) * yearStep; y <= ax.max + 1e-9; y += yearStep) t.push({ value: y });
            ax.ticks = t;
          }
        },
        y: { grid: { color: css("--grid") }, border: { display: false },
             max: yMax > CLIP_HI ? CLIP_HI : undefined, min: yMin < CLIP_LO ? CLIP_LO : undefined,
             ticks: { color: css("--muted"), maxTicksLimit: 7, callback: v => (v < 0 ? "−" + -v : v) + "%" } }
      }
    }
  });
  return clipped;
}
const legendHtml = list => list.map(([c, t, k]) => `<span><i class="${k || ""}" style="background:var(${c});border-color:var(${c})"></i>${esc(t)}</span>`).join("");
const toPts = arr => arr.map(o => ({ x: periodX(o.p), y: o.v, p: o.p }));
// 月度数据里的空档（例如日本没有利率目标的那几年、英国 1940–45 年）：插一个空点，线在那里断开
function withGaps(arr) {
  const out = [];
  arr.forEach((o, i) => {
    if (i && monthsBetween(arr[i - 1].p, o.p) > 2.5) out.push({ x: (periodX(arr[i - 1].p) + periodX(o.p)) / 2, y: null, p: o.p });
    out.push({ x: periodX(o.p), y: o.v, p: o.p });
  });
  return out;
}
// 画到边上的极端值，写出来
function clipNote(sets) {
  const notes = [];
  sets.forEach(s => {
    const out = s.points.filter(o => o.y != null && (o.y > CLIP_HI || o.y < CLIP_LO) && o.x >= s.from && (s.to == null || o.x <= s.to));
    if (!out.length) return;
    const ext = out.reduce((p, q) => Math.abs(q.y) > Math.abs(p.y) ? q : p);
    const uZh = s.unit === "q" ? "个季度" : "个月", uEn = s.unit === "q" ? `quarter${out.length > 1 ? "s" : ""}` : `month${out.length > 1 ? "s" : ""}`;
    notes.push(T(`${s.label}有 ${out.length} ${uZh}超出图的范围（最极端的是 ${when(ext.p)} ${pc(ext.y)}）`, `${s.label}: ${out.length} ${uEn} off the chart (most extreme ${when(ext.p)}, ${pc(ext.y)})`));
  });
  return notes.length ? T("图的范围是 −25% 到 30%：", "The chart runs from −25% to 30%: ") + notes.join(T("；", "; ")) + T("。", ".") : "";
}

// ============================================================
//  ③ 几十年的利率
// ============================================================
const ERAS = [
  { from: 1836, to: 1914, t: ["金本位时代", "The gold standard"],
    d: ["英国是世界的金融中心，英格兰银行用利率保住黄金储备：黄金流出就加息。遇到金融恐慌，利率会一下子提到 10%（1857、1866 年）。",
        "Britain was the world's financial centre, and the Bank of England used its rate to protect its gold reserves, raising it when gold flowed out. In panics the rate jumped to 10% (1857, 1866)."] },
  { from: 1914, to: 1946, t: ["两次世界大战和大萧条", "World wars and the Great Depression"],
    d: ["战争推高物价；1920–21 年战后萧条时物价大跌。1929–33 年大萧条，利率降到很低，物价连年下跌。二战时各国把利率压在低位，帮政府借钱打仗。",
        "War pushed prices up, and they fell sharply in the 1920–21 slump. In the Great Depression of 1929–33 rates fell very low and prices dropped year after year. In the Second World War rates were held down to help governments borrow."] },
  { from: 1946, to: 1971, t: ["布雷顿森林：固定汇率", "Bretton Woods: fixed exchange rates"],
    d: ["各国货币盯住美元、管制资本流动，利率波动不大，慢慢往上走。美联储 1951 年起重新可以自己定利率。",
        "Currencies were pegged to the dollar and capital flows were controlled; rates moved little and crept up. From 1951 the Fed could again set rates itself."] },
  { from: 1971, to: 1983, t: ["大通胀", "The Great Inflation"],
    d: ["美元和黄金脱钩、两次石油危机，很多国家通胀到两位数，1970 年代实际利率常常是负的。1979 年起美联储大幅加息，联邦基金利率月平均最高约 19%（1981 年），通胀随后降下来，但经济陷入衰退。",
        "After the dollar's link to gold ended and two oil shocks, inflation hit double digits in many countries and real rates were often negative in the 1970s. From 1979 the Fed raised rates sharply — the federal funds rate averaged about 19% at its 1981 peak — and inflation came down, at the cost of recession."] },
  { from: 1983, to: 2008, t: ["通胀目标和“大缓和”", "Inflation targets and the Great Moderation"],
    d: ["各国央行陆续独立、定下通胀目标（新西兰 1990 年最早），通胀和利率总体一路往下。1990 年前后澳洲、英国利率很高，随后衰退；日本泡沫破裂后 1999 年实行零利率。",
        "Central banks became independent and adopted inflation targets (New Zealand first, in 1990); inflation and rates trended down. Australian and UK rates were very high around 1990, and recessions followed; after its bubble burst, Japan went to zero rates in 1999."] },
  { from: 2008, to: 2016, t: ["金融危机和零利率", "The financial crisis and zero rates"],
    d: ["2008 年全球金融危机后，主要央行把利率降到接近 0，并大量买国债（量化宽松）。利率在低位停了很多年。",
        "After the 2008 global financial crisis the major central banks cut rates to near zero and bought large amounts of government bonds (quantitative easing). Rates stayed low for years."] },
  { from: 2014, to: 2022, t: ["负利率", "Negative rates"],
    d: ["欧元区（2014）、瑞士（2014–15）、日本（2016）等把政策利率降到 0 以下。2020 年疫情时，多数央行又把利率降到最低。",
        "The euro area (2014), Switzerland (2014–15), Japan (2016) and others took policy rates below zero. In the 2020 pandemic most central banks cut to record lows again."] },
  { from: 2021, to: 2024, t: ["通胀回来，快速加息", "Inflation returns; rapid rises"],
    d: ["疫情后通胀升到 40 年来最高，各国在一年多里加息 4–5 个百分点，是 1980 年代以来最快的一轮之一（见 ⑤）。",
        "Post-pandemic inflation reached 40-year highs, and many central banks raised rates by 4–5 points in little more than a year — among the fastest since the 1980s (see 5)."] },
  { from: 2024, to: null, t: ["降息与 2026 重新加息", "Cuts and the 2026 tightening"], d: null }
];
function eraText(i) {
  const e = ERAS[i];
  if (e.d) return T(...e.d);
  // 最近这段：按当天的数据写
  const day = asOfDay(), yearAgo = (Number(day.slice(0, 4)) - 1) + day.slice(4);
  const ups = NOW_AREAS.filter(a => movesSince(a, yearAgo).up);
  return T(`2024–25 年多数央行降息；2026 年通胀反弹后多家重新加息。最近 12 个月里加过息的有 ${ups.map(nm).join("、") || "没有"}（数据到 ${when(day)}）。`,
           `Most central banks cut in 2024–25 before several tightened again in 2026. Raised rates in the past 12 months: ${ups.map(nm).join(", ") || "none"} (data to ${when(day)}).`);
}
function renderEras() {
  $("eras").innerHTML = ERAS.map((e, i) => `<li><span class="yrs">${e.from}–${e.to ? e.to : T("现在", "now")}</span>
      <span class="txt"><b>${esc(T(...e.t))}</b>${esc(eraText(i))}</span>
      <button type="button" data-era="${i}" aria-pressed="${state.era === i}">${T("看这段", "Show")}</button></li>`).join("");
}
function renderHistPicks() {
  $("histPicks").innerHTML = AREAS.map(a => {
    const on = state.sel.includes(a);
    return `<button type="button" class="pick" data-a="${a}" aria-pressed="${on}"><i style="${on ? `background:var(${colorOf(a)})` : ""}"></i>${esc(nm(a))}</button>`;
  }).join("");
  $("evKinds").innerHTML = Object.keys(KINDS).map(k => `<button type="button" class="pick k" data-k="${k}" aria-pressed="${state.kinds.includes(k)}"${state.ev ? "" : " disabled"}><i style="${state.kinds.includes(k) ? "background:var(--ink-2)" : ""}"></i>${esc(T(...KINDS[k]))}</button>`).join("");
}
function renderHist() {
  document.querySelectorAll("#histMode button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === state.mode));
  document.querySelectorAll("#histRange button").forEach(b => b.setAttribute("aria-pressed", state.era == null && Number(b.dataset.v) === state.range));
  document.querySelectorAll("#eras button").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.era) === state.era));
  $("evShow").checked = state.ev;
  renderHistPicks();
  const real = state.mode === "real";
  const sets = [], legend = [];
  let endX = 0;
  state.sel.forEach(a => {
    const arr = real ? realSer(a) : mser(a + "pol");
    if (!arr.length) return;
    endX = Math.max(endX, periodX(last(arr).p));
    sets.push({ label: nm(a), color: colorOf(a), points: withGaps(arr), dash: dashOf(a), endLabel: nm(a), from: 0 });
    legend.push([colorOf(a), nm(a) + (real ? T("（减通胀）", " (minus inflation)") : ""), state.slots[a] === 3 ? "dash" : ""]);
  });
  const era = state.era != null ? ERAS[state.era] : null;
  let start = era ? era.from : state.range, end = era && era.to ? era.to + 0.5 : endX + 0.3;
  if (!era && state.ev) eventsFor(state.sel).forEach(e => { if (e.x > endX) end = Math.max(end, e.x + 0.3); });
  const first = sets.length ? Math.min(...sets.map(s => s.points[0].x)) : start;
  if (!era && first > start + 2) start = Math.floor(first);
  // 所选国家在当前年代已无数据时（例如单选德国且看 2000 年以后），保证横轴有效并明确提示
  const nowX = periodX(asOfDay() || `${new Date().getFullYear()}-12-31`) + 0.3;
  if (!isFinite(end) || end <= start) end = Math.max(start + 1, nowX);
  sets.forEach(s => { s.from = start; s.to = end; });
  const hasVisible = sets.some(s => s.points.some(o => o.y != null && o.x >= start && o.x <= end));
  $("histLegend").innerHTML = legendHtml(legend);
  if (hasVisible) {
    timeChart("histChart", sets, { start, end, events: () => eventsFor(state.sel).filter(e => e.x >= start && e.x <= end), eventBands: true, value: v => pc(v, 2) });
  } else if (charts.histChart) {
    charts.histChart.destroy(); delete charts.histChart;
    const oldL = $("histChart").parentNode.querySelector(".ev-layer"); if (oldL) oldL.remove();
  }
  const notes = [];
  if (!hasVisible) notes.push(T("所选地区在这段时间里没有政策利率数据（例如德国 1999 年起使用欧元区利率，请勾选“欧元区”或切换更早的年代）。", "No policy rate data for the selected area(s) in this period (for example, Germany has used euro area rates since 1999 — add “Euro area” or pick an earlier range)."));
  const cn = clipNote(sets);
  if (cn) notes.push(cn);
  const missing = state.sel.filter(a => !sets.some(s => s.label === nm(a)));
  if (missing.length) notes.push(T(`${missing.map(nm).join("、")}没有数据。`, `No data for ${missing.map(nm).join(", ")}.`));
  // 选中的国家的数据说明（只写和这段时间有关的）
  state.sel.forEach(a => {
    const s = D.S[a];
    if (s && s.first_month && periodX(s.first_month) > start + 1 && periodX(s.first_month) < end) notes.push(T(`${nm(a)}的数据从 ${when(s.first_month)}开始。`, `${nm(a)} data starts in ${when(s.first_month)}.`));
  });
  if (state.sel.includes("JP") && start < 2016 && end > 1999) notes.push(T("日本 1999–2000、2001–2006、2013–2016 年没有利率目标，线在那里断开（那些年短期利率接近 0）。", "Japan had no rate target in 1999–2000, 2001–2006 and 2013–2016, so its line breaks there (short-term rates were near zero)."));
  if (state.sel.includes("GB") && start < 1946 && end > 1940) notes.push(T("英国 1940–1945 年没有数据。", "No UK data for 1940–1945."));
  if (state.sel.includes("US") && start < 1955) notes.push(T("美国 1954 年 7 月以前是纽约联储贴现率，之后是联邦基金利率。", "US: the New York Fed discount rate before July 1954, the federal funds rate after."));
  if (real) notes.push(T("“减去通胀”：每个月的政策利率减去同一个月的通胀（比一年前），也就是大致的实际利率；在 0 以下表示利率追不上物价。", "“Minus inflation”: each month's policy rate minus that month's inflation (year on year) — roughly the real rate; below zero means rates were not keeping up with prices."));
  $("histNote").innerHTML = notes.map(n => `<p>${esc(n)}</p>`).join("");
  $("histHint").textContent = T("每月平均，最多选 4 个；点图上方的编号看事件。各国早年的利率口径不同，见页面最下方。", "Monthly averages; pick up to 4. Tap the numbers above the chart for events. Early series differ by country — see the bottom of the page.");
  renderEventList(start, end);
}

// ============================================================
//  ④ 一个国家看全貌
// ============================================================
const LINES = { cpi: ["通胀", "Inflation", "--series-2"], y10: ["10 年期国债", "10-year bond", "--series-1"], hp: ["房价涨幅（扣除通胀）", "House prices, after inflation", "--series-3"], mort: ["标准浮动房贷利率", "Standard variable mortgage rate", "--series-4"] };
function recessionsOf(a) {
  const s = D.S[a] || {};
  return (s.recessions || []).map(r => ({ from: r.from, to: r.to, q: r.q })).concat((s.recessions_early || []).map(r => ({ from: r.from, to: r.to, nber: true })))
    .sort((p, q) => p.from < q.from ? -1 : 1);
}
// 通胀 5% 以上的连续月份
function highInflation(a, th = 5) {
  const out = [];
  let cur = null;
  mser(a + "cpi").forEach(o => {
    if (o.v >= th) { if (cur && monthsBetween(cur.to, o.p) <= 1.5) cur.to = o.p; else { cur = { from: o.p, to: o.p }; out.push(cur); } }
  });
  return out;
}
function renderOnePicks() {
  const html = AREAS.map(a => `<button type="button" class="pick" data-a="${a}" aria-pressed="${state.one === a}"><i style="${state.one === a ? "background:var(--ink)" : ""}"></i>${esc(nm(a))}</button>`).join("");
  $("onePicks").innerHTML = html;
  $("cycPicks").innerHTML = html;
}
function renderOne() {
  const a = state.one;
  renderOnePicks();
  document.querySelectorAll("#oneRange button").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.v) === state.oneRange));
  const has = { cpi: mser(a + "cpi").length > 0, y10: mser(a + "10").length > 0, hp: qser(a + "hp").length > 0, mort: a === "AU" };
  $("oneLines").innerHTML = Object.keys(LINES).filter(k => has[k]).map(k => `<label><input type="checkbox" data-line="${k}"${state.lines[k] ? " checked" : ""}> ${esc(T(LINES[k][0], LINES[k][1]))}</label>`).join("")
    + `<label><input type="checkbox" data-shade="rec"${state.shade.rec ? " checked" : ""}> ${T("衰退", "Recessions")}</label>`
    + `<label><input type="checkbox" data-shade="infl"${state.shade.infl ? " checked" : ""}> ${T("通胀 ≥ 5%", "Inflation ≥ 5%")}</label>`;
  const pol = mser(a + "pol");
  const sets = [{ label: T("政策利率", "Policy rate"), color: "--ink", points: withGaps(pol), width: 2.2, endLabel: T("利率", "Rate") }];
  const legend = [["--ink", T("政策利率", "Policy rate") + ` · ${T(...SHORT[a])}`]];
  if (has.cpi && state.lines.cpi) { sets.push({ label: T("通胀", "Inflation"), color: "--series-2", points: withGaps(mser(a + "cpi")), endLabel: T("通胀", "Infl.") }); legend.push(["--series-2", T("通胀（比一年前）", "Inflation (year on year)")]); }
  if (has.y10 && state.lines.y10) { sets.push({ label: T("10 年期", "10-year"), color: "--series-1", points: withGaps(mser(a + "10")), endLabel: T("10 年", "10-yr") }); legend.push(["--series-1", a === "EA" ? T("德国 10 年期国债", "German 10-year bond") : T("10 年期国债", "10-year bond")]); }
  if (has.hp && state.lines.hp) { sets.push({ label: T("房价涨幅", "House prices"), color: "--series-3", points: toPts(qser(a + "hp")), unit: "q", endLabel: T("房价", "Homes") }); legend.push(["--series-3", T("房价比一年前（扣除通胀）", "House prices vs a year earlier, after inflation")]); }
  if (has.mort && state.lines.mort) {
    const mg = D.MG.keys.map((m, i) => ({ p: m, v: D.MG.cols.svr[i] })).filter(o => o.v != null);
    sets.push({ label: T("房贷利率", "Mortgage rate"), color: "--series-4", points: toPts(mg), dash: [6, 4], endLabel: T("房贷", "Mortgage") });
    legend.push(["--series-4", T("银行标准浮动房贷利率", "Banks' standard variable mortgage rate"), "dash"]);
  }
  const bands = [];
  const rec = recessionsOf(a), hi = highInflation(a);
  if (state.shade.rec) { rec.forEach(r => bands.push({ from: periodX(r.from) - 1 / 24, to: periodX(r.to) + 1 / 24, color: "--band-rec" })); legend.push(["--band-rec", T("衰退", "Recession"), "box"]); }
  if (state.shade.infl && has.cpi) { hi.forEach(r => bands.push({ from: periodX(r.from) - 1 / 24, to: periodX(r.to) + 1 / 24, color: "--band-infl" })); legend.push(["--band-infl", T("通胀 ≥ 5%", "Inflation ≥ 5%"), "box"]); }
  const endX = Math.max(...sets.map(s => { const p = s.points.filter(o => o.y != null); return p.length ? last(p).x : 0; })) + 0.3;
  const firstPol = pol.length ? periodX(pol[0].p) : endX - 30;
  // “全部”从政策利率开始；选了年份就从那年开始（政策利率开始得晚，就先看通胀、国债），但不早于最早的一条线
  const firstAny = Math.min(...sets.map(s => { const p = s.points.find(o => o.y != null); return p ? p.x : Infinity; }));
  const start = state.oneRange ? Math.max(state.oneRange, Math.floor(firstAny)) : Math.floor(firstPol);
  sets.forEach(s => { s.from = start; s.to = endX; });
  $("oneLegend").innerHTML = legendHtml(legend);
  $("oneTitle").textContent = T(`${nm(a)}：利率、通胀、国债和房价`, `${nm(a)}: rates, inflation, bonds and house prices`);
  timeChart("oneChart", sets, { start, end: endX, bands, events: () => eventsFor([a]).filter(e => e.x >= start && e.x <= endX) });
  const notes = [];
  const cn = clipNote(sets);
  if (cn) notes.push(cn);
  const s = D.S[a];
  const starts = [[T("政策利率", "policy rate"), pol[0] && pol[0].p], [T("通胀", "inflation"), (mser(a + "cpi")[0] || {}).p],
                  [T("10 年期", "10-year"), (mser(a + "10")[0] || {}).p], [T("房价", "house prices"), (qser(a + "hp")[0] || {}).p], [T("GDP（判断衰退）", "GDP (for recessions)"), s.gdp_from]]
    .filter(([, p]) => p).map(([n, p]) => T(`${n} ${yr(p)} 年`, `${n} ${yr(p)}`));
  notes.push(T("数据开始的年份：", "Data starts: ") + starts.join(T("、", ", ")) + T("。", "."));
  if (a === "US") notes.push(T("衰退：1947 年以后按季度 GDP 连续两季下降算；更早的用美国国家经济研究局（NBER）认定的衰退期。NBER 的判断看多种数据，和“两季下降”不完全一样（例如 2001 年 NBER 算衰退，但 GDP 没有连续两季下降）。", "Recessions: from 1947, two quarters in a row of falling GDP; earlier, the recessions dated by the NBER. The NBER looks at a range of data, so its dates differ somewhat from the two-quarter rule (it counts 2001 as a recession, for example, though GDP did not fall two quarters running)."));
  if (a === "CN") notes.push(T("中国的季度 GDP（OECD）2011 年才开始，之后没有连续两季下降；房价是 70 个大中城市的指数（BIS），不少研究认为它低估了涨幅。", "China's quarterly GDP (OECD) only starts in 2011 and has not fallen two quarters in a row since; house prices are the 70-city index (BIS), which many studies think understates gains."));
  if (a === "HK") notes.push(T("香港没有 10 年期国债和季度 GDP 的数据来源，所以不画这两项。", "There is no source here for Hong Kong 10-year yields or quarterly GDP, so those are not shown."));
  if (a === "EA") notes.push(T("欧元区的 10 年期用德国国债（欧元区最常用的基准）；通胀 1991 年起，GDP 1995 年起（欧盟统计局）。", "The euro area 10-year uses German bonds, the usual benchmark; inflation from 1991, GDP from 1995 (Eurostat)."));
  if (a === "DE") notes.push(T("德国 1999 年起用欧元区的利率（选“欧元区”看）。", "Germany has used euro area rates since 1999 (choose “Euro area”)."));
  $("oneNote").innerHTML = notes.map(n => `<p>${esc(n)}</p>`).join("");
  renderRelations(a);
}

// 四张小卡片里按所选国家算的数
function lastHike(a, minSize = 1) {
  const cy = (D.S[a] && D.S[a].cycles) || [];
  for (let i = cy.length - 1; i >= 0; i--) if (cy[i].dir > 0 && cy[i].size >= minSize) return cy[i];
  return null;
}
function renderRelations(a) {
  const s = D.S[a], na = nm(a), live = a !== "DE";   // 德国 1998 年以后没有自己的利率，不和“现在”比
  // 利率和通胀
  {
    const from = "1960-01";
    const upto = live ? "9999" : "1998-12";   // 德国只看有自己利率的年份
    const mx = maxIn(a + "cpi", from, upto);
    const parts = [];
    if (mx) {
      const p = mval(a + "pol", mx.p);
      parts.push(T(`${na} ${live ? "1960 年以来" : "1960–1998 年"}通胀最高是 <b>${pc(mx.v)}</b>（${when(mx.p)}）${p != null ? `，那时政策利率（月平均）${pc(p, 2)}` : ""}`, `${na}'s highest inflation ${live ? "since 1960" : "in 1960–1998"} was <b>${pc(mx.v)}</b> (${when(mx.p)})${p != null ? `, when the policy rate averaged ${pc(p, 2)}` : ""}`)
        + (p != null ? T(`，实际利率 ${realPc(p - mx.v, 1)}。`, `, a real rate of ${realPc(p - mx.v, 1)}.`) : T("（那时还没有政策利率的数据）。", " (before the policy rate data begins).")));
    }
    const rFrom = live ? "1990-01" : "1960-01";
    const rs = realSer(a).filter(o => o.p >= rFrom);
    if (rs.length > 24) {
      const neg = rs.filter(o => o.v < 0).length;
      const y0 = yr(rs[0].p);
      parts.push(T(`${live ? `${y0} 年以来` : `${y0}–1998 年`}，实际利率为负的月份占 <b>${Math.round(neg / rs.length * 100)}%</b>。`, `${live ? `Since ${y0}` : `In ${y0}–1998`} the real rate was negative in <b>${Math.round(neg / rs.length * 100)}%</b> of months.`));
    }
    if (live && s.rate != null && s.cpi) parts.push(T(`现在：利率 ${rate(s.rate)}，通胀 ${pc(s.cpi.v)}（${when(s.cpi.m)}），实际利率 <b>${realPc(s.rate - s.cpi.v, 1)}</b>。`, `Now: rate ${rate(s.rate)}, inflation ${pc(s.cpi.v)} (${when(s.cpi.m)}), real rate <b>${realPc(s.rate - s.cpi.v, 1)}</b>.`));
    $("relInfl").innerHTML = parts.join(" ") || T("这个地区没有通胀数据。", "No inflation data for this area.");
  }
  // 利率和国债
  {
    const parts = [];
    const y = s.y10;
    if (!y) parts.push(T(`${na}没有 10 年期国债的数据。`, `No 10-year yield data for ${na}.`));
    else if (!live) parts.push(T("德国 1999 年起用欧元区的利率，现在的比较请选“欧元区”（它的 10 年期就是德国国债）。", "Germany has used euro area rates since 1999; for today's comparison choose “Euro area” (its 10-year is the German bond)."));
    else {
      const p = s.rate != null ? s.rate : mval(a + "pol", y.m);
      parts.push(T(`现在 10 年期 ${pc(y.v, 2)}（${when(y.m)}平均）${p != null ? `，比政策利率${y.v >= p ? "高" : "低"} <b>${Math.abs(y.v - p).toFixed(2)}</b> 个百分点` : ""}。`,
                   `The 10-year is ${pc(y.v, 2)} (${when(y.m)} average)${p != null ? `, <b>${Math.abs(y.v - p).toFixed(2)}</b> points ${y.v >= p ? "above" : "below"} the policy rate` : ""}.`));
      const h = lastHike(a);
      if (h) {
        const m0 = addMonths(h.start.slice(0, 7), -1), m1 = h.end.slice(0, 7);
        const y0 = mval(a + "10", m0), y1 = mval(a + "10", m1);
        if (y0 != null && y1 != null) parts.push(T(`最近一轮加息（${when(h.start.slice(0, 7))}–${when(m1)}）政策利率 <b>${pts(h.size)}</b>，同期 10 年期从 ${pc(y0, 2)} 到 ${pc(y1, 2)}（<b>${pts(y1 - y0)}</b>）。`,
          `In the latest run of rises (${when(h.start.slice(0, 7))}–${when(m1)}) the policy rate moved <b>${pts(h.size)}</b> while the 10-year went from ${pc(y0, 2)} to ${pc(y1, 2)} (<b>${pts(y1 - y0)}</b>).`));
      }
      const pol = mser(a + "pol").filter(o => o.p >= "1990-01");
      const inv = pol.filter(o => { const t = mval(a + "10", o.p); return t != null && t < o.v; });
      const both = pol.filter(o => mval(a + "10", o.p) != null);
      if (a === "CN") parts.push(T("注意：中国图上的“政策利率”是 1 年期贷款利率（银行给企业的贷款利率），本来就比国债收益率高，所以不能用它判断倒挂。", "Note: China's chart rate is the 1-year lending rate (what banks charge borrowers), which is naturally above government bond yields, so it cannot be used to judge inversion."));
      else if (both.length > 60) { const y0 = yr(both[0].p); parts.push(T(`${y0} 年以来，10 年期低于政策利率（倒挂）的月份占 ${Math.round(inv.length / both.length * 100)}%。`, `Since ${y0} the 10-year has been below the policy rate (inverted) in ${Math.round(inv.length / both.length * 100)}% of months.`)); }
    }
    $("relBond").innerHTML = parts.join(" ");
  }
  // 利率和房价
  {
    const hp = qser(a + "hp"), parts = [];
    if (!hp.length) parts.push(T(`${na}没有房价数据。`, `No house price data for ${na}.`));
    else {
      const L = last(hp);
      parts.push(T(`扣除通胀后，${na}房价 ${when(L.p)}比一年前 <b>${pts(L.v, 1)}%</b>。`, `After inflation, ${na} house prices in ${when(L.p)} were <b>${pts(L.v, 1)}%</b> on a year earlier.`));
      const h = lastHike(a);
      const q = m => yr(m) + "-Q" + Math.ceil(Number(m.slice(5, 7)) / 3);
      const hv = qq => { const i = D.Q.idx[qq]; return i == null ? null : D.Q.cols[a + "hp"][i]; };
      if (h) {
        const qs = q(h.start.slice(0, 7)), qe = q(addMonths(h.end.slice(0, 7), 12));
        const v0 = hv(qs), v1 = hv(qe);
        if (v0 != null) parts.push(T(`最近一轮加息开始时（${when(qs)}）房价比一年前 ${pts(v0, 1)}%` + (v1 != null ? `，最后一次加息一年后（${when(qe)}）${pts(v1, 1)}%。` : "。"),
          `When the latest run of rises began (${when(qs)}) prices were ${pts(v0, 1)}% on a year earlier` + (v1 != null ? `; a year after the last rise (${when(qe)}) they were ${pts(v1, 1)}%.` : ".")));
      }
    }
    $("relHouse").innerHTML = parts.join(" ");
  }
  // 利率、衰退和危机
  {
    const rec = recessionsOf(a), parts = [];
    const gdpFrom = s.gdp_from || (rec.length ? rec[0].from : null);
    const hikes = ((s.cycles) || []).filter(c => c.dir > 0 && c.size >= 1);
    const judged = hikes.filter(c => addMonths(c.end.slice(0, 7), 24) <= (s.gdp_to ? qEnd(s.gdp_to) : "0000") && (!gdpFrom || c.end.slice(0, 7) >= qStartOf(gdpFrom)));
    const after = judged.filter(c => recAfter(a, c));
    if (judged.length) parts.push(T(`${na} ${yr(s.target_since)} 年以来（周期从这年算起，见 ⑤），合计 1 个百分点以上的加息有 ${hikes.length} 轮；能判断的 ${judged.length} 轮里，${after.length} 轮在最后一次加息后 2 年内出现了衰退。`,
      `Since ${yr(s.target_since)} (when cycles start being counted — see 5), ${na} has had ${hikes.length} runs of rises totalling 1 point or more; of the ${judged.length} that can be judged, ${after.length} were followed by a recession within 2 years of the last rise.`));
    const recent = rec.filter(r => !r.nber).slice(-4);
    if (recent.length) parts.push(T(`最近的衰退（GDP 连续两季下降）：${recent.map(r => `${when(r.q[0])}–${when(r.q[1])}`).join("、")}。`, `Latest recessions (two quarters of falling GDP): ${recent.map(r => `${when(r.q[0])}–${when(r.q[1])}`).join(", ")}.`));
    else if (s.gdp_from) parts.push(T(`${yr(s.gdp_from)} 年有季度 GDP 以来，没有出现连续两季下降。`, `No two-quarter fall in GDP since quarterly data began in ${yr(s.gdp_from)}.`));
    $("relRec").innerHTML = parts.join(" ") || T("没有判断衰退用的 GDP 数据。", "No GDP data to identify recessions.");
  }
}
const qEnd = q => yr(q) + "-" + String(Number(q.slice(6)) * 3).padStart(2, "0");
const qStartOf = q => yr(q) + "-" + String(Number(q.slice(6)) * 3 - 2).padStart(2, "0");
// 一轮加息结束后 2 年内（从最后一次加息的那个月算起）有没有衰退开始
function recAfter(a, c) {
  const e = c.end.slice(0, 7), lim = addMonths(e, 24);
  return recessionsOf(a).find(r => r.to >= e && r.from <= lim) || null;
}

// ============================================================
//  ⑤ 加息和降息周期
// ============================================================
function renderCycles() {
  const a = state.one, s = D.S[a] || {};
  $("cycTitle").textContent = T(`${nm(a)}：${T(...BANK[a])}的加息和降息`, `${nm(a)}: ${T(...BANK[a])} rises and cuts`);
  const cy = (s.cycles || []).filter(c => Math.abs(c.size) >= 0.25);
  const gdpTo = s.gdp_to ? qEnd(s.gdp_to) : null, gdpFrom = s.gdp_from ? qStartOf(s.gdp_from) : null;
  $("cycTable").innerHTML = cy.slice().reverse().map(c => {
    const s0 = c.start.slice(0, 7), e0 = c.end.slice(0, 7);
    const mx = maxIn(a + "cpi", s0, e0);
    let recTxt = "—";
    if (c.dir > 0) {
      const r = recAfter(a, c);
      if (r) recTxt = T("有：", "Yes: ") + (r.q ? `${when(r.q[0])}–${when(r.q[1])}` : `${when(r.from)}–${when(r.to)}`);
      else if (a === "US" && e0 < "1947-04") recTxt = "—";
      else if (!gdpFrom || e0 < gdpFrom) recTxt = T("没有 GDP 数据", "No GDP data");
      else if (!gdpTo || addMonths(e0, 24) > gdpTo) recTxt = T("还不到 2 年", "Under 2 years ago");
      else recTxt = T("没有", "No");
    }
    return `<tr><td>${c.dir > 0 ? `<span class="chg up">▲</span> ${T("加息", "Rises")}` : `<span class="chg down">▼</span> ${T("降息", "Cuts")}`}<div class="sub">${esc(when(c.start.slice(0, 7)))}${c.start.slice(0, 7) !== c.end.slice(0, 7) ? " – " + esc(when(c.end.slice(0, 7))) : ""}</div></td>
      <td>${c.n}</td><td>${rate(c.from)} → ${rate(c.to)}</td><td>${chgS(c.size)}</td>
      <td class="nw">${Math.round(c.months)}${T(" 个月", " mo")}</td>
      <td>${mx ? pc(mx.v) + `<div class="sub">${esc(when(mx.p))}</div>` : "—"}</td>
      <td class="txt">${esc(recTxt)}</td></tr>`;
  }).join("") || `<tr><td colspan="7" class="txt">${T("没有记录。", "None recorded.")}</td></tr>`;
  const hk = cy.filter(c => c.dir > 0), ct = cy.filter(c => c.dir < 0);
  const avg = (l, f) => l.length ? l.reduce((p, c) => p + f(c), 0) / l.length : null;
  $("cycTally").innerHTML = T(`${yr(s.target_since)} 年以来：加息 <b>${hk.length}</b> 轮，平均一轮 ${pts(avg(hk, c => c.size))} 个百分点、${Math.round(avg(hk, c => c.months) || 0)} 个月；降息 <b>${ct.length}</b> 轮，平均 ${pts(avg(ct, c => c.size))} 个百分点、${Math.round(avg(ct, c => c.months) || 0)} 个月。`,
    `Since ${yr(s.target_since)}: <b>${hk.length}</b> runs of rises averaging ${pts(avg(hk, c => c.size))} points over ${Math.round(avg(hk, c => c.months) || 0)} months; <b>${ct.length}</b> runs of cuts averaging ${pts(avg(ct, c => c.size))} points over ${Math.round(avg(ct, c => c.months) || 0)} months.`);
  const first = s.first_month && s.first_month < s.target_since.slice(0, 7);
  $("cycNote").textContent = (first ? T(`${nm(a)} ${yr(s.target_since)} 年以前的数据（市场利率或口径不同，见页面最下方）不算周期。`, `${nm(a)} data before ${yr(s.target_since)} (a market rate or a different measure — see the bottom of the page) is not counted.`) : "")
    + T(" “期间通胀最高”：从第一次到最后一次变动之间的最高通胀。“衰退”：最后一次加息后 24 个月内开始（或那时正在发生）的 GDP 连续两季下降；只是时间上的先后，不代表一定是加息造成的。",
        " “Peak inflation”: the highest inflation between the first and last move. “Recession”: two quarters of falling GDP starting within 24 months of the last rise (or under way then); this is timing only and does not mean the rises caused it.");
}
function renderHikes() {
  const rows = NOW_AREAS.map(a => {
    const cy = (D.S[a].cycles || []).find(c => c.dir > 0 && c.start <= "2022-12-31" && c.end >= "2022-06-01" && c.size >= 0.25);
    const mx = maxIn(a + "cpi", "2021-01", "2023-12");
    return { a, c: cy, mx };
  });
  rows.sort((p, q) => (q.c ? q.c.size : -9) - (p.c ? p.c.size : -9));
  $("hikeTable").innerHTML = rows.map(({ a, c, mx }) => c
    ? `<tr><td>${esc(T(...SHORT[a]))}<div class="sub">${esc(nm(a))}</div></td><td>${esc(when(c.start))}</td><td>${esc(when(c.end))}</td><td>${rate(c.from)} → ${rate(c.to)}</td><td>${chgS(c.size)}<div class="sub">${c.n}${T(" 次，", " moves, ")}${Math.round(c.months)}${T(" 个月", " mo")}</div></td><td class="nw">${mx ? pc(mx.v) + `<div class="sub">${esc(when(mx.p))}</div>` : "—"}</td></tr>`
    : `<tr><td>${esc(T(...SHORT[a]))}<div class="sub">${esc(nm(a))}</div></td><td colspan="4" class="txt">${esc(a === "CN" ? T("没有加息，2022–23 年继续降息", "No rises; it kept cutting in 2022–23") : a === "JP" ? T("没有加息；2024 年 3 月才开始", "No rises then; it started in March 2024") : T("没有加息", "No rises"))}</td><td class="nw">${mx ? pc(mx.v) + `<div class="sub">${esc(when(mx.p))}</div>` : "—"}</td></tr>`).join("");
  // 这一轮是不是这个央行有正式目标利率以来幅度最大的
  const biggest = rows.filter(r => r.c && !(D.S[r.a].cycles || []).some(c => c.dir > 0 && c.size > r.c.size + 1e-9)).map(r => nm(r.a) + T(`（${yr(D.S[r.a].target_since)} 年起）`, ` (since ${yr(D.S[r.a].target_since)})`));
  $("hikeNote").textContent = biggest.length ? T(`对这些央行来说，这是括号里的年份以来幅度最大的一轮加息：${biggest.join("、")}。`, `For these central banks this was the largest run of rises since the year in brackets: ${biggest.join(", ")}.`) : "";
}

// ============================================================
//  ⑥ 利率和你
// ============================================================
const loanFor = (pay, r, years = 30) => r <= 0 ? pay * years * 12 : pay * (1 - Math.pow(1 + r / 1200, -years * 12)) / (r / 1200);
function renderLoan() {
  const pay = state.pay;
  $("pay").value = pay;
  $("payOut").textContent = money(pay);
  const now = D.R && D.R.mortgage_variable_new ? D.R.mortgage_variable_new : null;
  const list = [2, 3, 4, 5, 6, 7, 8, 9].map(r => ({ r }));
  if (now && !list.some(o => Math.abs(o.r - now.value) < 1e-6)) list.push({ r: now.value, now: true });
  else if (now) list.find(o => Math.abs(o.r - now.value) < 1e-6).now = true;
  list.sort((p, q) => p.r - q.r);
  const max = loanFor(pay, list[0].r);
  $("bars").innerHTML = list.map(o => {
    const v = loanFor(pay, o.r);
    return `<span>${o.r.toFixed(o.r % 1 ? 2 : 0)}%</span><div class="bar${o.now ? " now" : ""}" style="width:${(v / max * 100).toFixed(1)}%"></div><span class="v">${money(v)}</span>`;
  }).join("");
  const a = loanFor(pay, 2), b = now ? loanFor(pay, now.value) : loanFor(pay, 6);
  $("barsNote").innerHTML = (now ? T(`橙色是现在澳洲新发放自住浮动房贷的平均利率 ${now.value.toFixed(2)}%（澳储行表 F6，${when(now.date.slice(0, 7))}）。`, `Orange is the current average rate on new owner-occupier variable loans in Australia, ${now.value.toFixed(2)}% (RBA table F6, ${when(now.date.slice(0, 7))}). `) : "")
    + T(`同样每月还 ${money(pay)}，利率 2% 能借 ${money(a)}，${now ? now.value.toFixed(2) : "6"}% 只能借 ${money(b)}，少了 <b>${Math.round((1 - b / a) * 100)}%</b>。这只是算术，实际能借多少还要看银行的审批标准（例如要按比贷款利率高 3 个百分点来测试还款能力）。`,
        `For the same ${money(pay)} a month, 2% borrows ${money(a)} but ${now ? now.value.toFixed(2) : "6"}% only ${money(b)} — <b>${Math.round((1 - b / a) * 100)}%</b> less. This is just arithmetic; what a bank will actually lend also depends on its rules (for example, testing repayments at a rate 3 points above the loan rate).`);
}
function renderMortgage() {
  const mg = D.MG.keys.map((m, i) => ({ p: m, v: D.MG.cols.svr[i] })).filter(o => o.v != null);
  const cash = mser("AUpol").filter(o => o.p >= "1959");
  const sets = [{ label: T("标准浮动房贷利率", "Standard variable rate"), color: "--series-4", points: toPts(mg), width: 2, endLabel: T("房贷", "Mortgage") },
                { label: T("现金利率", "Cash rate"), color: "--ink", points: withGaps(cash), endLabel: T("现金", "Cash") }];
  $("mortLegend").innerHTML = legendHtml([["--series-4", T("银行标准浮动房贷利率（自住）", "Banks' standard variable rate (owner-occupier)")], ["--ink", T("现金利率（1990 年以前是银行间拆借利率）", "Cash rate (interbank rate before 1990)")]]);
  const end = periodX(last(mg).p) + 0.3;
  timeChart("mortChart", sets, { start: 1959, end, zero: false });
  // 每十年平均差多少
  const by = {};
  mg.forEach(o => { const c = mval("AUpol", o.p); if (c == null) return; const d = Math.floor(yr(o.p) / 10) * 10; (by[d] = by[d] || []).push(o.v - c); });
  const dec = Object.keys(by).filter(d => d >= 1990).map(d => T(`${d} 年代 ${(by[d].reduce((p, q) => p + q, 0) / by[d].length).toFixed(1)}`, `${d}s ${(by[d].reduce((p, q) => p + q, 0) / by[d].length).toFixed(1)}`));
  const hi = mg.reduce((p, q) => q.v > p.v ? q : p), L = last(mg);
  const now = D.R && D.R.mortgage_variable_new;
  const nowM = now ? now.date.slice(0, 7) : null;
  const sameSvr = nowM && D.MG.idx[nowM] != null && D.MG.cols.svr[D.MG.idx[nowM]] != null ? D.MG.cols.svr[D.MG.idx[nowM]] : L.v;
  $("mortNote").innerHTML = T(`标准浮动利率最高是 ${pc(hi.v, 2)}（${when(hi.p)}），现在 ${pc(L.v, 2)}（${when(L.p)}）。它平均比现金利率高：${dec.join("、")} 个百分点。`,
                              `The standard variable rate peaked at ${pc(hi.v, 2)} (${when(hi.p)}) and is ${pc(L.v, 2)} now (${when(L.p)}). On average it was above the cash rate by: ${dec.join(", ")} points.`)
    + (now ? T(` 差距变大的一个原因是：现在大多数人拿到的利率比银行挂牌的标准利率低不少，例如新发放贷款的平均浮动利率是 ${now.value.toFixed(2)}%（澳储行表 F6，${when(nowM)}），比同期标准利率低约 ${(sameSvr - now.value).toFixed(1)} 个百分点。`,
               ` One reason the gap has widened is that most borrowers now pay well below the banks' advertised standard rate: the average variable rate on new loans is ${now.value.toFixed(2)}% (RBA table F6, ${when(nowM)}), about ${(sameSvr - now.value).toFixed(1)} points below the same month's standard rate.`) : "");
}

// ============================================================
//  开始
// ============================================================
function wire() {
  $("histPicks").addEventListener("click", e => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const a = b.dataset.a;
    if (state.sel.includes(a)) { if (state.sel.length === 1) return; state.sel = state.sel.filter(x => x !== a); delete state.slots[a]; }
    else {
      if (state.sel.length >= 4) { const drop = state.sel.shift(); delete state.slots[drop]; }
      const used = Object.values(state.slots);
      state.slots[a] = [0, 1, 2, 3].find(i => !used.includes(i));
      state.sel.push(a);
    }
    save(); renderHist();
  });
  $("histMode").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.mode = b.dataset.v; save(); renderHist(); });
  $("histRange").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.range = Number(b.dataset.v); state.era = null; save(); renderHist(); });
  $("eras").addEventListener("click", e => {
    const b = e.target.closest("[data-era]"); if (!b) return;
    const i = Number(b.dataset.era);
    state.era = state.era === i ? null : i;
    renderHist();
    if (state.era != null) $("history").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("evShow").addEventListener("change", e => { state.ev = e.target.checked; save(); renderHist(); renderOne(); });
  $("evKinds").addEventListener("click", e => {
    const b = e.target.closest("[data-k]"); if (!b) return;
    const k = b.dataset.k;
    state.kinds = state.kinds.includes(k) ? state.kinds.filter(x => x !== k) : state.kinds.concat(k);
    save(); renderHist(); renderOne();
  });
  const pickOne = e => { const b = e.target.closest("[data-a]"); if (!b) return; state.one = b.dataset.a; save(); renderOne(); renderCycles(); };
  $("onePicks").addEventListener("click", pickOne);
  $("cycPicks").addEventListener("click", pickOne);
  $("oneRange").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.oneRange = Number(b.dataset.v); save(); renderOne(); });
  $("oneLines").addEventListener("change", e => {
    const t = e.target;
    if (t.dataset.line) state.lines[t.dataset.line] = t.checked;
    if (t.dataset.shade) state.shade[t.dataset.shade] = t.checked;
    save(); renderOne();
  });
  $("pay").addEventListener("input", e => { state.pay = Number(e.target.value); save(); renderLoan(); });
  // 换了深色 / 浅色模式：重画图（颜色从 CSS 变量读）
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { renderHist(); renderOne(); renderMortgage(); });
  window.addEventListener("gep:theme", () => { renderHist(); renderOne(); renderMortgage(); });
}
(async () => {
  try {
    await load();
  } catch (e) {
    $("latest").innerHTML = `<span class="error">${esc(T("数据读取失败：", "Could not load the data: ") + e.message)}</span>`;
    return;
  }
  renderBanks(); renderNow(); renderEras(); renderHist(); renderOne(); renderCycles(); renderHikes(); renderLoan(); renderMortgage();
  wire();
})();
