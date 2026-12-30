"use strict";
const F = window.GEPFx;
// ============================================================
//  名称和格式
// ============================================================
const NAME = { AUD: ["澳元", "Australian dollar"], CNY: ["人民币", "Chinese yuan"], USD: ["美元", "US dollar"], EUR: ["欧元", "Euro"] };
const SYM = { AUD: "A$", CNY: "¥", USD: "US$", EUR: "€" };
const BANK = { AU: ["澳储行", "RBA"], US: ["美联储", "Fed"], CN: ["中国人民银行", "PBOC"], XM: ["欧洲央行", "ECB"] };
const CUR_OF = { AU: "AUD", US: "USD", CN: "CNY", XM: "EUR" };
const BANK_PLACE = { AU: ["澳洲", "Australia"], US: ["美国", "US"], CN: ["中国", "China"], XM: ["欧元区", "euro area"] };
const CAL_BANK = { RBA: "AU", Fed: "US", ECB: "XM", PBOC: "CN" };
const REGION_OF = { AUD: "AU", CNY: "CN", USD: "US", EUR: "EU" };
const KIND = {
  risk: ["危机和避险", "Crises and risk-off"], trade: ["贸易摩擦", "Trade fights"],
  ease: ["刺激和救市", "Stimulus and rescues"], cnfx: ["人民币汇改", "Yuan regime changes"],
  rate: ["利率周期", "Rate cycles"], other: ["其他", "Other"]
};
const HZ_NAME = { short: [["短期", "约 1 个月"], ["Short term", "about 1 month"]], mid: [["中期", "约 3 个月"], ["Medium term", "about 3 months"]], long: [["长期", "约 1 年"], ["Long term", "about 1 year"]] };
const t2 = a => T(a[0], a[1]);
const nm = c => t2(NAME[c]);
const bk = b => t2(BANK[b]);
const last = arr => arr[arr.length - 1];
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const day = d => GEP.fmt.day(d);
const digits = v => v >= 100 ? 2 : v >= 10 ? 3 : 4;
const fmtRate = v => v == null ? "—" : v.toFixed(digits(v));
const pct = (p, dp = 1) => (p == null || !isFinite(p)) ? "—" : ((p > 0 ? "▲ +" : p < 0 ? "▼ " : "") + (p * 100).toFixed(dp) + "%");
const pctPlain = (p, dp = 1) => (p == null || !isFinite(p)) ? "—" : (p > 0 ? "+" : "") + (p * 100).toFixed(dp) + "%";
const share = p => p == null ? "—" : Math.round(p * 100) + "%";
const ord = x => { const n = Math.round(x * 100), t = n % 100; return n + (t >= 11 && t <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"); };   // 0.02 → "2nd"（英文序数）
const enList = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const pp = x => (x > 0 ? "+" : "") + x.toFixed(2);
const rt = r => (Math.abs(r * 100 - Math.round(r * 100)) > 1e-6 ? r.toFixed(3) : r.toFixed(2)) + "%";   // 利率：3.875% 保留三位
const rt3 = r => rt(Math.round(r * 1000) / 1000);   // 两个数相减以后先去掉浮点尾巴（4.85 − 3.92 → 0.93%）
const pp3 = r => pp(Math.round(r * 1000) / 1000);
// 涨跌的颜色（总是和 + / − 号一起用，不只靠颜色）
const tone = p => p == null || !isFinite(p) || Math.abs(p) < 5e-5 ? "" : p > 0 ? "t-up" : "t-down";

// ============================================================
//  数据
// ============================================================
const D = { daily: [], monthly: [], book: {}, cal: [], events: [] };
const RATE_MODES = ["policy", "y10", "y2", "real"];
const state = { from: "AUD", to: "CNY", amt: 10000, calcAmt: "10000", fee: "0", years: 1, ma: true, bb: false, lv: true, ev: true, rateMode: "policy" };
// 用户输入的金额 → 数字：全角数字、中文句号、千位逗号和空格都认（只用来计算，不改输入框里的字）
const cleanAmt = s => String(s ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[,，\s]+/g, "");
const parseAmt = s => { const n = Number(cleanAmt(s)); return isFinite(n) && n > 0 ? n : 0; };
// 点差 / 手续费（百分比）：空着 = 0；“0.”、“.”、“0.3%” 这种正在输入的样子也认；不在 0–20 之间就是 null（提示一下，按 0 算）
const parseFee = s => {
  const c = cleanAmt(s).replace(/[%％]$/, "");
  if (c === "" || c === ".") return 0;
  const n = Number(c);
  return isFinite(n) && n >= 0 && n < 20 ? n : null;
};
let P = null;   // 当前这一对货币算好的结果
const charts = {};

async function readCsv(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(T("无法读取 ", "Could not load ") + path);
  return (await res.text()).trim().split(/\r?\n/).slice(1).map(l => l.split(","));
}
const num = v => (v === "" || v == null ? null : Number(v));
async function loadData() {
  const [fxd, fxm, pr] = await Promise.all([
    readCsv("data/commodities/fx_daily.csv"), readCsv("data/commodities/fx_monthly.csv"), readCsv("data/fx/policy_rates.csv")]);
  D.daily = fxd.map(([d, a, c, e]) => ({ d, AUD: num(a), CNY: num(c), EUR: num(e) }));
  D.monthly = fxm.map(([p, a, c, e]) => ({ p, AUD: num(a), CNY: num(c), EUR: num(e) }));
  D.book = F.rateBook(pr.map(([date, bank, rate]) => ({ date, bank, rate: Number(rate) })));
  const getJson = p => fetch(p, { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
  const [cal, ev1, ev2] = await Promise.all([getJson("data/fx/calendar.json"), getJson("data/longrun/events.json"), getJson("data/fx/events.json")]);
  D.cal = (cal && cal.events) || [];
  D.events = [...(ev1 || []), ...(ev2 || [])].filter(e => e.fx)
    .map(e => ({ ...e, title: T(e.title, e.title_en), note: T(e.note, e.note_en), x: periodX(F.eventDay(e) || e.date) }))
    .sort((a, b) => a.x - b.x).map((e, i) => ({ ...e, n: i + 1 }));
  try {
    const t = await fetch("data/last_checked.txt", { cache: "no-store" });
    const d = t.ok ? new Date((await t.text()).trim()) : null;
    if (d && !isNaN(d)) document.getElementById("lastChecked").textContent =
      d.toLocaleString(GEP.en ? "en-AU" : "zh-CN", { timeZone: "Australia/Perth" }) + T("（珀斯时间）", " (Perth time)");
  } catch (e) {}
}

// "2015"、"2015-03"、"2026-11-12" → 连续的时间轴上的一个数
function periodX(p) {
  const y = Number(p.slice(0, 4));
  if (p.length === 4) return y + 0.5;
  if (p.length === 7) return y + (Number(p.slice(5)) - 0.5) / 12;
  const d = Date.parse(p + "T00:00:00Z"), start = Date.UTC(y, 0, 1), end = Date.UTC(y + 1, 0, 1);
  return y + (d - start + 43200000) / (end - start);
}

// ============================================================
//  算一对货币
// ============================================================
function computePair() {
  const A = state.from, B = state.to;
  const s = F.dailySeries(D.daily, A, B), ctx = F.makeCtx(s), i = ctx.n - 1;
  const banks = [F.BANK_OF[A], F.BANK_OF[B]];
  const tr = {}, bt = {};
  for (const h of ["short", "mid", "long"]) { tr[h] = F.trendAt(ctx, i, h); bt[h] = F.backtest(ctx, h); }
  P = {
    A, B, s, ctx, i, m: F.monthlySeries(D.monthly, A, B), tr, bt, banks,
    lv: F.levels(ctx, i), r1: F.rangeAt(ctx, i, 252), r5: F.rangeAt(ctx, i, 1260), cross: F.lastCross(ctx, i),
    pos21: F.positionStats(ctx, i, 21), pos63: F.positionStats(ctx, i, 63),
    link: F.rateLink(ctx, D.book, A, B),
    rateEv: F.rateEvents(D.book, [...new Set([...banks, "US"])])
  };
}
const ago = n => P.i - n >= 0 ? P.s.v[P.i] / P.s.v[P.i - n] - 1 : null;
const pairShort = () => GEP.en ? `${P.A}/${P.B}` : `${nm(P.A)}兑${nm(P.B)}`;
const upMeans = () => T(`1 ${nm(P.A)}能换更多${nm(P.B)}`, `one ${P.A} buys more ${P.B}`);
const dirChip = (d, small, words) => {
  const w = words || [["▲ 上涨", "▲ Rising"], ["▼ 下跌", "▼ Falling"], ["▶ 横盘", "▶ Sideways"]];
  const [cls, [zh, en]] = d > 0 ? ["up", w[0]] : d < 0 ? ["down", w[1]] : ["", w[2]];
  return `<span class="dir ${cls}${small ? " small" : ""}">${T(zh, en)}</span>`;
};
// 历史检验的结论
function relWord(b) {
  if (!b || b.acc == null || b.calls < 30) return [0, T("样本太少，看不出准不准", "too few cases to tell")];
  const edge = b.acc - b.base;
  if (edge >= 0.08) return [2, T("有一定参考价值", "has been fairly useful")];
  if (edge >= 0.03) return [1, T("略有参考价值", "has been slightly useful")];
  if (edge > -0.03) return [0, T("和随便猜差不多", "no better than guessing")];
  return [-1, T("常常反着走（趋势容易反转）", "often went the other way (trends tend to reverse)")];
}

// ============================================================
//  顶部：换算、最新汇率、区间
// ============================================================
function renderTop() {
  const v = P.s.v[P.i], d = P.s.d[P.i];
  document.getElementById("latest").textContent = T(
    `最新：${day(d)}（欧洲央行参考汇率，每个工作日更新）· 数据从 ${GEP.fmt.year(P.s.d[0].slice(0, 4))}开始`,
    `Latest: ${day(d)} (ECB reference rate, updated each working day) · daily data since ${P.s.d[0].slice(0, 4)}`);
  const amt = parseAmt(state.amt);
  document.getElementById("conv").innerHTML = amt > 0
    ? `<span>${SYM[P.A]}${amt.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${esc(nm(P.A))} ≈</span><b>${SYM[P.B]}${(amt * v).toLocaleString("en-US", { maximumFractionDigits: 2 })}</b><span>${esc(nm(P.B))}</span>`
    : "";
  const tile = (label, value, unit, when, deltas, extra = "") => `<div class="card tile">
      <div class="label">${label}</div>
      <div class="value">${value}<span class="unit">${unit}</span></div>
      <div class="when">${when}</div>
      ${deltas ? `<div class="deltas">${deltas.map(([k, x]) => `<span>${k} <b>${pct(x)}</b></span>`).join("")}</div>` : ""}${extra}</div>`;
  const deltas = [[T("1 周", "1 wk"), ago(5)], [T("1 个月", "1 mth"), ago(21)], [T("1 年", "1 yr"), ago(252)]];
  const r = P.r1, pos = Math.max(0, Math.min(100, (v - r.min) / ((r.max - r.min) || 1) * 100));
  const bar = `<div class="rbar"><div class="rbar-track"><span class="rbar-dot" style="left:${pos.toFixed(1)}%"></span></div>
      <div class="rbar-ends"><span>${T("最低", "Low")} ${fmtRate(r.min)}<br>${day(r.minDate)}</span><span>${T("最高", "High")} ${fmtRate(r.max)}<br>${day(r.maxDate)}</span></div></div>`;
  document.getElementById("tiles").innerHTML =
    tile(T(`1 ${nm(P.A)} =`, `1 ${P.A} =`), fmtRate(v), " " + esc(T(nm(P.B), P.B)), T("最新 ", "As of ") + day(d), deltas) +
    tile(T(`1 ${nm(P.B)} =`, `1 ${P.B} =`), fmtRate(1 / v), " " + esc(T(nm(P.A), P.A)), T("反过来算", "The other way round"),
      deltas.map(([k, x]) => [k, x == null ? null : 1 / (1 + x) - 1])) +
    tile(T("近一年的位置", "Where it sits in the past year"),
      T(`第 ${Math.round(r.pct * 100)}%`, `${ord(r.pct)} pct`), "",
      T(`0% = 一年里最低，100% = 最高 · 近五年在第 ${Math.round(P.r5.pct * 100)}%`, `0% = lowest of the year, 100% = highest · ${ord(P.r5.pct)} percentile over 5 years`), null, bar);
}

// ============================================================
//  交叉汇率一览：6 对（按市场常用的写法），点一下切换“我有 / 想换成”
// ============================================================
const XR_PAIRS = [["AUD", "USD"], ["USD", "CNY"], ["EUR", "USD"], ["AUD", "CNY"], ["EUR", "AUD"], ["EUR", "CNY"]];
let xrBuilt = false;
// 数据读进来以后只画一次（之后切换货币只改哪一张是“选中”，按钮不重画，键盘焦点不会丢）
function buildXr() {
  const grid = document.getElementById("xrGrid");
  if (!grid || xrBuilt) return;
  let latest = "";
  const cell = (k, x, dp) => `<span><span class="k">${k}</span><span class="q ${tone(x)}">${esc(pctPlain(x, dp))}</span></span>`;
  grid.innerHTML = XR_PAIRS.map(([a, b]) => {
    const q = F.snapshot(F.dailySeries(D.daily, a, b));
    if (!q) return "";
    if (q.d > latest) latest = q.d;
    const r = q.range, pos = Math.max(0, Math.min(100, q.pos * 100));
    const name = T(`${NAME[a][0]}/${NAME[b][0]}`, `${SYM[a]} → ${SYM[b]}`);
    const aria = T(`${a}/${b}（${NAME[a][0]}兑${NAME[b][0]}）${fmtRate(q.v)}，1 日 ${pctPlain(q.ch1d, 2)}，1 个月 ${pctPlain(q.ch1m)}，1 年 ${pctPlain(q.ch1y)}，近 52 周 ${fmtRate(r.min)} 到 ${fmtRate(r.max)}。点一下切换到这一对`,
      `${a}/${b} ${fmtRate(q.v)}; 1 day ${pctPlain(q.ch1d, 2)}, 1 month ${pctPlain(q.ch1m)}, 1 year ${pctPlain(q.ch1y)}; 52-week range ${fmtRate(r.min)} to ${fmtRate(r.max)}. Select to switch to this pair`);
    return `<button type="button" class="xr" data-a="${a}" data-b="${b}" aria-pressed="false" aria-label="${esc(aria)}">
      <span class="xr-h"><b>${a}/${b}</b><span>${esc(name)}</span></span>
      <span class="xr-v">${esc(fmtRate(q.v))}</span>
      <span class="xr-ch">${cell(T("1 日", "1D"), q.ch1d, 2)}${cell(T("1 月", "1M"), q.ch1m, 1)}${cell(T("1 年", "1Y"), q.ch1y, 1)}</span>
      <span class="mini-bar" aria-hidden="true"><i style="left:${pos.toFixed(1)}%"></i></span>
      <span class="xr-ends" aria-hidden="true"><span>${esc(fmtRate(r.min))}</span><span>${esc(fmtRate(r.max))}</span></span>
    </button>`;
  }).join("");
  document.getElementById("xrWhen").textContent = latest
    ? T(`欧洲央行参考汇率 · ${day(latest)} · 两种非欧元货币之间按欧元换算 · 条形两端是近 52 周最低 / 最高`, `ECB reference rates · ${day(latest)} · rates between two non-euro currencies are worked out through the euro · bar ends are the 52-week low / high`)
    : "";
  xrBuilt = true;
}
function markXr() {
  document.querySelectorAll("#xrGrid .xr").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.a === state.from && b.dataset.b === state.to)));
}

// ============================================================
//  即时换汇 & 1 年差价测算器
// ============================================================
const money = (v, dp) => v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
const moneyAuto = v => money(v, v >= 1000 ? 0 : 2);   // 句子里：大数不带小数
function renderCalc() {
  const out = document.getElementById("fxCalcOut");
  if (!out || !P) return;
  const A = P.A, B = P.B, amt = parseAmt(state.calcAmt);
  const sel = document.getElementById("fxCalcCur");
  if (sel && sel.value !== A) sel.value = A;
  document.querySelectorAll("#fxPresets button").forEach(b => b.setAttribute("aria-pressed", String(amt > 0 && Number(b.dataset.v) === amt)));
  // 点差：只读输入框（state.fee），不改它的字，这样输入 0.35、1.25 的时候光标不会跳
  const feeIn = parseFee(state.fee), fee = feeIn == null ? 0 : feeIn;
  document.querySelectorAll("#fxFeePresets button").forEach(b => b.setAttribute("aria-pressed", String(feeIn != null && Math.abs(Number(b.dataset.v) - fee) < 1e-9)));
  if (!amt) { out.innerHTML = `<p class="hint" style="margin-top:12px">${esc(T("输入一个大于 0 的金额，就会显示换算结果。", "Enter an amount above zero to see the conversion."))}</p>`; return; }
  // 最近一个四种货币都有汇率的工作日
  let row = null;
  for (let k = D.daily.length - 1; k >= 0 && k >= D.daily.length - 15; k--) { const r = D.daily[k]; if (r.AUD && r.CNY && r.EUR) { row = r; break; } }
  const amtTxt = money(amt, Number.isInteger(amt) ? 0 : 2);
  const tiles = row ? F.CURS.filter(c => c !== A).map(c => {
    const rate = F.cross(row, A, c);
    if (rate == null) return "";
    return `<div class="calc-tile${c === B ? " sel" : ""}">
      <div class="k">${esc(T(nm(c) + " " + c, c + " · " + NAME[c][1]))}</div>
      <div class="v">${esc(SYM[c] + money(amt * rate, 2))}</div>
      <div class="s">1 ${esc(A)} = ${esc(fmtRate(rate))} ${esc(c)} · ${esc(day(row.d))}</div></div>`;
  }).join("") : "";
  // 1 年对比：这一对货币的每日序列里往回数 252 个交易日（和上面“1 年”涨跌用的是同一个点）
  const i1 = P.i, i0 = P.i - 252;
  let call;
  if (i0 < 0) {
    call = `<div class="calc-call">${esc(T("这对货币的每日数据还不满 1 年，暂时没法比较。", "There is less than a year of daily data for this pair, so no comparison yet."))}</div>`;
  } else {
    const v1 = P.s.v[i1], v0 = P.s.v[i0], now = amt * v1, then = amt * v0, diff = now - then, pc = now / then - 1;
    const same = Math.abs(diff) < 0.005, cls = same ? "" : diff > 0 ? "up" : "down";
    const sb = SYM[B], d1 = day(P.s.d[i1]), d0 = day(P.s.d[i0]);
    const zh = `按今日汇率（${esc(d1)}），${esc(amtTxt)} ${esc(nm(A))}可换 <b>${esc(sb + moneyAuto(now))}</b>，` +
      (same ? `和 1 年前（${esc(d0)}）一样多。`
        : `比 1 年前（${esc(d0)}）${diff > 0 ? "多" : "少"}换 <b class="${cls}">${esc(sb + moneyAuto(Math.abs(diff)))}</b>（<span class="${cls}">${esc(pctPlain(pc))}</span>）。`);
    const en = `At today's rate (${esc(d1)}), ${esc(SYM[A] + amtTxt)} converts to <b>${esc(sb + moneyAuto(now))}</b>` +
      (same ? ` — the same as 1 year ago (${esc(d0)}).`
        : ` — <b class="${cls}">${esc(sb + moneyAuto(Math.abs(diff)))}</b> ${diff > 0 ? "more" : "less"} than 1 year ago (${esc(d0)}, <span class="${cls}">${esc(pctPlain(pc))}</span>).`);
    const note = T(`1 年前 1 ${nm(A)} = ${fmtRate(v0)} ${nm(B)}，现在 = ${fmtRate(v1)} ${nm(B)}。按中间价计算，银行实际报价会差一些。`,
      `A year ago 1 ${A} = ${fmtRate(v0)} ${B}; now 1 ${A} = ${fmtRate(v1)} ${B}. Mid-market rates; bank quotes will be a little worse.`);
    // 近一年最好 / 最差的一天（和上面“近一年的位置”同一个区间）
    const r = P.r1;
    const best = T(`近一年最好的一天（${day(r.maxDate)}）1 ${nm(A)} = ${fmtRate(r.max)} ${nm(B)}，可换 ${sb}${moneyAuto(amt * r.max)}；最差的一天（${day(r.minDate)}）= ${fmtRate(r.min)}，可换 ${sb}${moneyAuto(amt * r.min)}。`,
      `Best day of the past year (${day(r.maxDate)}): 1 ${A} = ${fmtRate(r.max)} ${B}, ${sb}${moneyAuto(amt * r.max)}; worst day (${day(r.minDate)}): ${fmtRate(r.min)}, ${sb}${moneyAuto(amt * r.min)}.`);
    // 点差比汇率一年的变化还大：先比报价，比等汇率更省
    const big = fee > 0 && fee / 100 > Math.abs(pc)
      ? T(`这次的点差 ${fee}% 比这对汇率一年来的变化（${pctPlain(pc)}）还大：多比几家报价，往往比等汇率更省钱。`,
        `The ${fee}% spread is bigger than this pair's move over the past year (${pctPlain(pc)}): shopping around for a better quote often saves more than waiting for the rate.`)
      : "";
    call = `<div class="calc-call ${cls}">${T(zh, en)}<span class="note">${esc(note)}</span><span class="note">${esc(best)}</span>${big ? `<span class="note">${esc(big)}</span>` : ""}</div>`;
  }
  out.innerHTML = (tiles ? `<div class="calc-tiles">${tiles}</div>` : "") + feeBlock(A, B, amt, feeIn) + call;
}
// 扣掉点差 / 手续费以后：到手 = 金额 × 中间价 × (1 − f)，成本 = 金额 × 中间价 × f（约合 金额 × f 的“我有”货币），实际汇率 = 中间价 × (1 − f)
function feeBlock(A, B, amt, feeIn) {
  if (feeIn == null) return `<p class="hint" style="margin-top:12px;color:var(--down-ink)">${esc(T("点差 / 手续费请填 0 到 20 之间的百分比，例如 0.35。现在先按 0% 算。", "Enter the spread or fee as a percentage between 0 and 20, such as 0.35. Using 0% for now."))}</p>`;
  const f = feeIn / 100, mid = P.s.v[P.i], gross = amt * mid, net = gross * (1 - f), costB = gross * f, costA = amt * f, eff = mid * (1 - f);
  const sa = SYM[A], sb = SYM[B], feeTxt = (+feeIn.toFixed(4)) + "%";
  const k = f > 0 ? T(`扣 ${feeTxt} 以后到手`, `You receive after ${feeTxt}`) : T("到手（按中间价，没扣点差）", "You receive (mid rate, no spread)");
  return `<p class="calc-sub">${esc(T(`换成${nm(B)}的实际到手（${day(P.s.d[P.i])} 的中间价）`, `What you actually get in ${B} (mid rate of ${day(P.s.d[P.i])})`))}</p>
    <div class="calc-tiles">
      <div class="calc-tile sel"><div class="k">${esc(k)}</div><div class="v">${esc(sb + money(net, 2))}</div>
        <div class="s">${esc(T(`中间价可换 ${sb}${money(gross, 2)}`, `${sb}${money(gross, 2)} at the mid rate`))}</div></div>
      <div class="calc-tile"><div class="k">${esc(T("点差 / 手续费成本", "Spread / fee cost"))}</div><div class="v${costB >= 0.005 ? " down" : ""}">${esc((costB >= 0.005 ? "−" : "") + sb + money(costB, 2))}</div>
        <div class="s">${esc(T(`约合 ${sa}${money(costA, 2)} ${nm(A)}`, `about ${sa}${money(costA, 2)} in ${A}`))}</div></div>
      <div class="calc-tile"><div class="k">${esc(T("实际汇率", "Effective rate"))}</div><div class="v">${esc(fmtRate(eff))}</div>
        <div class="s">${esc(T(`1 ${A} = ${fmtRate(eff)} ${B}（中间价 ${fmtRate(mid)}）`, `1 ${A} = ${fmtRate(eff)} ${B} (mid ${fmtRate(mid)})`))}</div></div>
    </div>`;
}

// ============================================================
//  三个周期
// ============================================================
function renderTrend() {
  const html = ["short", "mid", "long"].map(h => {
    const t = P.tr[h], b = P.bt[h], H = F.HZ[h], [name, span] = HZ_NAME[h][GEP.en ? 1 : 0];
    if (!t) return `<div class="trend"><div class="trend-h"><b>${name}</b><span class="muted">${span}</span></div><p class="hint">${T("数据还不够长", "Not enough data yet")}</p></div>`;
    const mark = s => s > 0 ? "▲" : s < 0 ? "▼" : "–";
    const size = Math.abs(t.zRet) > 1.5 ? T("明显大于平时的波动", "much bigger than usual swings") : Math.abs(t.zRet) > 0.5 ? T("比平时的波动大", "bigger than usual swings") : T("在平时的波动范围内", "within usual swings");
    const votes = [
      T(`现价比 ${t.maDays} 日均线${t.dev >= 0 ? "高" : "低"} ${Math.abs(t.dev * 100).toFixed(1)}%`, `${Math.abs(t.dev * 100).toFixed(1)}% ${t.dev >= 0 ? "above" : "below"} the ${t.maDays}-day average`),
      T(`${t.maDays} 日均线 ${t.lag} 个交易日内${t.slope >= 0 ? "向上" : "向下"} ${Math.abs(t.slope * 100).toFixed(2)}%`, `${t.maDays}-day average ${t.slope >= 0 ? "up" : "down"} ${Math.abs(t.slope * 100).toFixed(2)}% in ${t.lag} trading days`),
      T(`近 ${t.retDays} 个交易日 ${pctPlain(t.ret)}，${size}`, `${pctPlain(t.ret)} over ${t.retDays} trading days, ${size}`)
    ];
    const [lvl, word] = relWord(b);
    const fwd = h === "short" ? T("1 个月", "month") : h === "mid" ? T("3 个月", "3 months") : T("1 年", "year");
    const rel = b && b.acc != null
      ? T(`历史检验（${b.from.slice(0, 4)}–${b.to.slice(0, 4)}，每 5 个交易日判断一次）：判断出方向 ${b.calls} 次，之后 ${fwd}真的这样走的占 ${share(b.acc)}；照涨跌的常见比例去猜约 ${share(b.base)}。<b>${word}</b>`,
          `Track record (${b.from.slice(0, 4)}–${b.to.slice(0, 4)}, checked every 5 trading days): ${b.calls} directional calls, ${share(b.acc)} right over the next ${fwd}, against about ${share(b.base)} by guessing from how often it rose or fell. <b>${word[0].toUpperCase() + word.slice(1)}</b>.`)
      : T("没有判断出方向的时候", "No directional calls in the past");
    return `<div class="trend" data-rel="${lvl}">
      <div class="trend-h"><b>${name}</b><span class="muted">${span}</span></div>
      <div>${dirChip(t.dir)}</div>
      <ul class="votes">${votes.map((x, k) => `<li><span aria-hidden="true">${mark(t.votes[k])}</span><span>${x}</span></li>`).join("")}</ul>
      <p class="rel">${rel}</p></div>`;
  }).join("");
  document.getElementById("trendGrid").innerHTML = html;
}

// ============================================================
//  参考价位和信号
// ============================================================
function renderLevels() {
  const L = P.lv, v = L.price;
  const rows = [];
  const why = c => c.src === "high" ? T(`近一年最高（${day(c.last)}）`, `High of the past year (${day(c.last)})`)
    : c.src === "low" ? T(`近一年最低（${day(c.last)}）`, `Low of the past year (${day(c.last)})`)
    : T(`近一年在这附近掉头 ${c.touches} 次（最近 ${day(c.last)}）`, `Turned near here ${c.touches}× in the past year (latest ${day(c.last)})`);
  L.res.slice().reverse().forEach((c, k, arr) => rows.push(`<tr><td>${T("阻力", "Resistance")} ${arr.length - k} · ${fmtRate(c.level)}</td><td>${pctPlain(c.level / v - 1)}</td><td class="wrap">${why(c)}</td></tr>`));
  rows.push(`<tr class="now"><td>${T("现价", "Now")} · ${fmtRate(v)}</td><td>—</td><td class="wrap">${day(P.s.d[P.i])}</td></tr>`);
  L.sup.forEach((c, k) => rows.push(`<tr><td>${T("支撑", "Support")} ${k + 1} · ${fmtRate(c.level)}</td><td>${pctPlain(c.level / v - 1)}</td><td class="wrap">${why(c)}</td></tr>`));
  if (!L.res.length) rows.unshift(`<tr><td colspan="3" class="wrap muted">${T("上方一年内没有阻力：现在就在一年最高附近", "No resistance above within the past year: the rate is near its 12-month high")}</td></tr>`);
  if (!L.sup.length) rows.push(`<tr><td colspan="3" class="wrap muted">${T("下方一年内没有支撑：现在就在一年最低附近", "No support below within the past year: the rate is near its 12-month low")}</td></tr>`);
  document.getElementById("lvTable").innerHTML = rows.join("");

  const sig = [];
  const r = P.ctx.rsi[P.i];
  if (r != null) {
    const w = r >= 70 ? T("超买：短期涨得多，常见回落，但强势时也可能继续涨", "overbought: it has risen a lot in the short run; pullbacks are common, though strong trends can keep going")
      : r <= 30 ? T("超卖：短期跌得多，常见反弹，但弱势时也可能继续跌", "oversold: it has fallen a lot in the short run; bounces are common, though weak trends can keep going")
      : r < 45 ? T("偏弱", "on the weak side") : r > 55 ? T("偏强", "on the strong side") : T("中性", "neutral");
    sig.push(T(`<b>RSI（14 日）${r.toFixed(0)}</b>：${w}。70 以上算超买、30 以下算超卖。`, `<b>RSI (14-day) ${r.toFixed(0)}</b>: ${w}. Above 70 counts as overbought, below 30 as oversold.`));
  }
  if (L.bbUp != null) {
    const bw = L.bbUp - L.bbLo;
    const where = v > L.bbUp ? T("在上轨之上（短期涨得很急）", "above the upper band (a sharp short-term rise)")
      : v < L.bbLo ? T("在下轨之下（短期跌得很急）", "below the lower band (a sharp short-term fall)")
      : bw > 1e-12 ? T(`在带内 ${Math.round((v - L.bbLo) / bw * 100)}% 的位置`, `${Math.round((v - L.bbLo) / bw * 100)}% of the way up the band`)
      : T("与 20 日均线几乎重合", "right on the 20-day average");
    sig.push(T(`<b>布林带</b>（20 日均线 ±2 个标准差）：${fmtRate(L.bbLo)} – ${fmtRate(L.bbUp)}，现价${where}。`, `<b>Bollinger bands</b> (20-day average ±2 standard deviations): ${fmtRate(L.bbLo)} – ${fmtRate(L.bbUp)}; the rate is ${where}.`));
  }
  if (L.ma200 != null) sig.push(T(`<b>200 日均线</b> ${fmtRate(L.ma200)}：现价在它${v >= L.ma200 ? "上方" : "下方"} ${Math.abs((v / L.ma200 - 1) * 100).toFixed(1)}%，常被看作长期的分界线。`,
    `<b>200-day average</b> ${fmtRate(L.ma200)}: the rate is ${Math.abs((v / L.ma200 - 1) * 100).toFixed(1)}% ${v >= L.ma200 ? "above" : "below"} it; it is often treated as the long-term dividing line.`));
  const c = P.cross, m50 = P.ctx.ma[50][P.i], m200 = P.ctx.ma[200][P.i];
  if (c) sig.push(c.kind === "golden"
    ? T(`<b>金叉</b>：${day(c.date)} 50 日均线从下往上穿过 200 日均线，常被看作转强的信号。`, `<b>Golden cross</b>: on ${day(c.date)} the 50-day average crossed above the 200-day, often read as turning stronger.`)
    : T(`<b>死叉</b>：${day(c.date)} 50 日均线从上往下穿过 200 日均线，常被看作转弱的信号。`, `<b>Death cross</b>: on ${day(c.date)} the 50-day average crossed below the 200-day, often read as turning weaker.`));
  else if (m50 != null && m200 != null) sig.push(T(`<b>均线</b>：近半年 50 日和 200 日均线没有交叉，50 日均线在 200 日均线${m50 >= m200 ? "上方（偏强）" : "下方（偏弱）"}。`,
    `<b>Averages</b>: the 50-day and 200-day averages have not crossed in the past six months; the 50-day is ${m50 >= m200 ? "above the 200-day (stronger)" : "below the 200-day (weaker)"}.`));
  document.getElementById("sigList").innerHTML = sig.map(x => `<li>${x}</li>`).join("");

  // 换汇时机：用 A 换 B，汇率越高越划算
  const p1 = P.r1.pct, p5 = P.r5.pct;
  const place = p1 >= 0.8 ? T("近一年的高位", "near the top of its 12-month range") : p1 <= 0.2 ? T("近一年的低位", "near the bottom of its 12-month range") : T("近一年的中间", "in the middle of its 12-month range");
  const verdict = p1 >= 0.8 ? T("现在换相对划算", "a relatively good time to exchange") : p1 <= 0.2 ? T("现在换相对不划算", "a relatively poor time to exchange") : T("不算特别好也不算特别差", "neither especially good nor bad");
  const band = ["0–20%", "20–40%", "40–60%", "60–80%", "80–100%"][P.pos21.band];
  const st = (o, span) => o.n ? T(`${span}后更高（对你更有利）的占 ${share(o.up)}，平均 ${pctPlain(o.mean, 2)}`, `${share(o.up)} of the time it was higher ${span} later (better for you), average ${pctPlain(o.mean, 2)}`) : "";
  // 过去在这个位置之后多数往哪边走（样本够多才算）
  const pz = P.pos21, goesOn = pz.n >= 30 ? (pz.up >= 0.58 ? 1 : pz.up <= 0.42 ? -1 : 0) : 0;
  const tip = p1 <= 0.2
    ? (goesOn < 0
      ? T("这对货币过去在低位时常常还会再跌一段，等回升不一定等得到：不急的话分几次换，急用就直接换。", "In the past this pair often kept falling from a low like this, so waiting for a rebound may not pay off: if you are not in a hurry, exchange in stages; if you need the money soon, just exchange.")
      : T("不急用钱的话，可以先换一部分、剩下的分几次换或等价格回升；急用就不要为了一点差价拖太久。", "If you are not in a hurry, you could exchange part now and the rest in stages or after a recovery; if you need the money soon, don't hold out too long for a small difference."))
    : p1 >= 0.8
      ? (goesOn > 0
        ? T("这对货币过去在高位时常常还会再涨一段：可以先换一部分，剩下的分几次换。", "In the past this pair often kept rising from a high like this: you could exchange part now and the rest in stages.")
        : T("价格在高位时，常见做法是先换掉一部分锁定，不必等到最高点。", "When the rate is high, a common approach is to lock in part of the amount rather than wait for the very top."))
      : T("价格在中间时，按自己用钱的时间分几次换，可以避免全部换在最差的那天。", "With the rate mid-range, exchanging in stages on your own timetable avoids doing it all on the worst day.");
  document.getElementById("timing").innerHTML = `
    <p>${T(`<b>你要用${nm(P.A)}换${nm(P.B)}</b>：汇率越高越划算。现在 1 ${nm(P.A)} = ${fmtRate(P.s.v[P.i])} ${nm(P.B)}，在${place}（第 ${Math.round(p1 * 100)}%，近五年第 ${Math.round(p5 * 100)}%），<b>${verdict}</b>。`,
      `<b>Exchanging ${P.A} into ${P.B}</b>: the higher the rate, the better. One ${P.A} buys ${fmtRate(P.s.v[P.i])} ${P.B}, ${place} (${ord(p1)} percentile; ${ord(p5)} over five years): <b>${verdict}</b>.`)}</p>
    <p>${T(`历史上这对汇率处在一年里 ${band} 位置的时候：${st(P.pos21, "1 个月")}（${P.pos21.n} 次）；${st(P.pos63, "3 个月")}。`,
      `In the past, when this pair sat in the ${band} band of its 12-month range: ${st(P.pos21, "a month")} (${P.pos21.n} cases); ${st(P.pos63, "three months")}.`)}</p>
    <p>${tip}</p>`;
}

// ============================================================
//  综合判断
// ============================================================
function renderSummary() {
  const items = [];
  const word = d => d > 0 ? T("上涨", "rising") : d < 0 ? T("下跌", "falling") : T("横盘", "sideways");
  const trs = ["short", "mid", "long"].map(h => [h, P.tr[h]]).filter(([, t]) => t);
  const useful = trs.filter(([h]) => relWord(P.bt[h])[0] > 0);
  const notUseful = trs.filter(([h]) => relWord(P.bt[h])[0] <= 0);
  const trendLine = trs.map(([h, t]) => `${HZ_NAME[h][GEP.en ? 1 : 0][0]} ${dirChip(t.dir, true)}`).join(" ");
  let trendNote = "";
  if (!useful.length) trendNote = T(`对${pairShort()}，过去这样判断趋势的准确率和随便猜差不多，不要只看趋势。`, `For ${pairShort()}, this way of reading trends has been no better than guessing in the past, so don't rely on it alone.`);
  else trendNote = T(`其中${useful.map(([h]) => HZ_NAME[h][0][0]).join("、")}的判断过去对这对货币有一定参考价值${notUseful.length ? "，" + notUseful.map(([h]) => HZ_NAME[h][0][0]).join("、") + "的和随便猜差不多" : ""}。`,
    `The ${enList(useful.map(([h]) => HZ_NAME[h][1][0].toLowerCase()))} ${useful.length > 1 ? "readings have" : "reading has"} been of some use for this pair in the past${notUseful.length ? "; the " + enList(notUseful.map(([h]) => HZ_NAME[h][1][0].toLowerCase())) + (notUseful.length > 1 ? " readings have" : " reading has") + " been no better than guessing" : ""}.`);
  items.push([T("趋势", "Trend"), `${trendLine}<div class="note">${T(`“上涨” = ${upMeans()}。`, `"Rising" = ${upMeans()}. `)}${trendNote}</div>`]);

  const p1 = P.r1.pct, pos = P.pos21;
  const placeTxt = p1 >= 0.8 ? T("在近一年的高位", "near its 12-month high") : p1 <= 0.2 ? T("在近一年的低位", "near its 12-month low") : T("在近一年的中间", "in the middle of its 12-month range");
  const revert = pos.n >= 30 && (pos.up >= 0.58 || pos.up <= 0.42);
  items.push([T("位置", "Level"), T(`现在${placeTxt}（第 ${Math.round(p1 * 100)}%）。` + (revert ? `历史上在这个位置时，1 个月后更高的占 ${share(pos.up)}，${pos.up >= 0.58 ? "多数时候往上走" : "多数时候往下走"}。` : `历史上在这个位置时，之后涨跌差不多各一半（1 个月后更高的占 ${share(pos.up)}）。`),
    `It is ${placeTxt} (${ord(p1)} percentile). ` + (revert ? `In the past, from this level it was higher a month later ${share(pos.up)} of the time — ${pos.up >= 0.58 ? "more often up than down" : "more often down than up"}.` : `In the past, from this level it was roughly a coin toss a month later (higher ${share(pos.up)} of the time).`))]);

  const ba = F.BANK_OF[P.A], bb = F.BANK_OF[P.B], today = P.s.d[P.i];
  const ra = F.rateOn(D.book, ba, today), rb = F.rateOn(D.book, bb, today);
  const half = F.addDays(today, -182), ra0 = F.rateOn(D.book, ba, half), rb0 = F.rateOn(D.book, bb, half);
  let rateDir = 0, rateQuiet = T("没有利率数据", "no interest-rate data");
  if (ra != null && rb != null) {
    const gap = ra - rb, ch = ra0 != null && rb0 != null ? gap - (ra0 - rb0) : null;
    rateDir = ch == null || Math.abs(ch) < 0.1 ? 0 : Math.sign(ch);
    const L = P.link, works = L && L.same != null && L.moved >= 12 && L.same >= 0.58;
    items.push([T("利差", "Rate gap"), T(`${t2(BANK_PLACE[ba])} ${rt(ra)} − ${t2(BANK_PLACE[bb])} ${rt(rb)} = ${pp(gap)} 个百分点` + (ch == null ? "。" : `，半年前是 ${pp(gap - ch)}，${Math.abs(ch) < 0.1 ? "基本没变" : (ch > 0 ? "升高了 " : "降低了 ") + Math.abs(ch).toFixed(2)}，${rateDir > 0 ? `按道理对${nm(P.A)}有利` : rateDir < 0 ? `按道理对${nm(P.A)}不利` : "影响不大"}。`) +
      (L ? `<div class="note">${L.from.slice(0, 4)} 年以来，利差变化和这对汇率同方向的时候占 ${share(L.same)}，${works ? "关系比较明显" : "关系不明显"}。</div>` : ""),
      `${t2(BANK_PLACE[ba]).replace(/^./, c => c.toUpperCase())} ${rt(ra)} − ${t2(BANK_PLACE[bb])} ${rt(rb)} = ${pp(gap)} percentage points` + (ch == null ? "." : `; six months ago it was ${pp(gap - ch)}, so it has ${Math.abs(ch) < 0.1 ? "barely changed" : (ch > 0 ? "risen by " : "fallen by ") + Math.abs(ch).toFixed(2)}, which in theory is ${rateDir > 0 ? "good for the " + P.A : rateDir < 0 ? "bad for the " + P.A : "neutral"}.`) +
      (L ? `<div class="note">Since ${L.from.slice(0, 4)}, changes in the gap and in this rate have moved the same way ${share(L.same)} of the time — ${works ? "a fairly clear link" : "not a clear link"}.</div>` : ""))]);
    rateQuiet = rateDir === 0 ? T("利差半年来变化不大", "the rate gap has barely moved in six months") : T("利差和这对汇率过去关系不明显", "the rate gap hasn't tracked this pair");
    if (!works) rateDir = 0;
  }

  const now = Date.now(), soon = D.cal.filter(e => { const t = Date.parse(e.utc); return t > now && t < now + 31 * 864e5 && relevantBank(CAL_BANK[e.bank]); });
  const ongoing = D.events.filter(e => e.end === "ongoing" && e.fx === "risk");
  const riskStat = kindStats().find(k => k.key === "risk");
  let evTxt = soon.length
    ? T(`未来 30 天：${soon.map(e => `${bk(CAL_BANK[e.bank])} ${shortWhen(e.utc)}`).join("、")}。`, `Next 30 days: ${soon.map(e => `${bk(CAL_BANK[e.bank])} ${shortWhen(e.utc)}`).join(", ")}.`)
    : T("未来 30 天没有相关央行议息。", "No relevant central bank decisions in the next 30 days.");
  if (ongoing.length) evTxt += T(` 持续中的大事：${ongoing.map(e => e.title).join("、")}。`, ` Still going on: ${ongoing.map(e => e.title).join(", ")}.`);
  if (riskStat && riskStat.n >= 5) evTxt += `<div class="note">${T(`过去 ${riskStat.n} 次危机和避险事件以后，${pairShort()} 1 个月后平均 ${pctPlain(riskStat.stat[21].mean)}，上涨的占 ${share(riskStat.stat[21].up)}。`,
    `After ${riskStat.n} past crises and risk-off events, ${pairShort()} averaged ${pctPlain(riskStat.stat[21].mean)} a month later and rose ${share(riskStat.stat[21].up)} of the time.`)}</div>`;
  items.push([T("大事件", "Events"), evTxt]);

  // 合起来：只算过去对这对货币有用的信号
  let score = 0; const why = [];
  for (const [h, t] of useful) if (t.dir) { score += t.dir; why.push([t.dir, T(`${HZ_NAME[h][0][0]}趋势${word(t.dir)}`, `${HZ_NAME[h][1][0].toLowerCase()} trend ${word(t.dir)}`)]); }
  if (revert) { const d = pos.up >= 0.58 ? 1 : -1; score += d; why.push([d, T(`这个位置过去常${d > 0 ? "上涨" : "下跌"}`, d > 0 ? "from this level it has tended to rise" : "from this level it has tended to fall")]); }
  if (rateDir) { score += rateDir; why.push([rateDir, T(`利差${rateDir > 0 ? "对" + nm(P.A) + "有利" : "对" + nm(P.A) + "不利"}`, `rate gap ${rateDir > 0 ? "favours the " + P.A : "works against the " + P.A}`)]); }
  const overall = score >= 2 ? 1 : score <= -2 ? -1 : 0;
  const side = d => why.filter(w => w[0] === d).map(w => w[1]).join(T("、", ", "));
  const parts = [[1, T("看涨：", "pointing up: ")], [-1, T("看跌：", "pointing down: ")]].filter(([d]) => side(d)).map(([d, lab]) => lab + side(d));
  const quiet = [];   // 没有算进来的信号和原因
  if (!useful.length) quiet.push(T("趋势判断过去不准", "trend readings haven't worked for this pair"));
  else if (!useful.some(([, t]) => t.dir)) quiet.push(T("过去有用的趋势现在横盘", "the trend readings that have worked are flat now"));
  if (!revert) quiet.push(T("这个位置之后涨跌各半", "from this level it has gone either way"));
  if (!rateDir) quiet.push(rateQuiet);
  const whyTxt = parts.length ? T("（" + parts.join("；") + "）", " (" + parts.join("; ") + ")")
    : T(`（${quiet.join("，")}，没有可以加起来的信号）`, ` (${quiet.join("; ")} — nothing to add up)`);
  items.push([T("合起来", "Overall"), `${dirChip(overall, false, [["▲ 偏涨", "▲ Leaning up"], ["▼ 偏跌", "▼ Leaning down"], ["● 方向不明", "● No clear direction"]])}${whyTxt}<div class="note">${T("只把上面过去对这对货币有用的信号加在一起，不是预测；遇到突发大事，什么信号都可能失灵。", "This only adds up the signals above that have worked for this pair before. It is not a forecast, and any signal can fail when something big and sudden happens.")}</div>`, "overall"]);

  document.getElementById("sumHint").textContent = T(`${pairShort()}：把趋势、位置、利差和大事件放在一起看`, `${pairShort()}: trend, level, interest rates and events together`);
  document.getElementById("sumList").innerHTML = items.map(([k, v, cls]) => `<li${cls ? ` class="${cls}"` : ""}><b>${k}</b><div>${v}</div></li>`).join("");
}

// ============================================================
//  大事件
// ============================================================
const relevantBank = b => P.banks.includes(b) || b === "US";
// 北京时间（= 珀斯时间）的年月日、星期、时分
const bj = utc => { const o = {}; new Intl.DateTimeFormat("en-AU", { timeZone: "Asia/Shanghai", year: "numeric", month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(utc)).forEach(p => { o[p.type] = p.value; }); o.day = String(+o.day); o.month = String(+o.month); return o; };
const WEEK_ZH = { Sun: "日", Mon: "一", Tue: "二", Wed: "三", Thu: "四", Fri: "五", Sat: "六" };
const shortWhen = utc => { const o = bj(utc); return GEP.en ? `${o.day} ${GEP.fmt.monthName(+o.month)}, ${o.hour}:${o.minute}` : `${o.month} 月 ${o.day} 日 ${o.hour}:${o.minute}`; };
const fullWhen = utc => { const o = bj(utc); return GEP.en ? `${o.weekday}, ${o.day} ${GEP.fmt.monthName(+o.month)} ${o.year}, ${o.hour}:${o.minute}` : `${o.year} 年 ${o.month} 月 ${o.day} 日（周${WEEK_ZH[o.weekday] || o.weekday}）${o.hour}:${o.minute}`; };

let _kindCache = null;
function kindStats() {
  if (_kindCache && _kindCache.key === P.A + P.B) return _kindCache.rows;
  const rows = [];
  for (const k of ["risk", "trade", "ease", "cnfx"]) {
    if (k === "cnfx" && P.A !== "CNY" && P.B !== "CNY") continue;
    const items = D.events.filter(e => e.fx === k && F.eventDay(e)).map(e => ({ ...e, day: F.eventDay(e) }));
    const g = F.groupReaction(P.s, items);
    rows.push({ key: k, label: t2(KIND[k]), ...g });
  }
  for (const b of [...new Set([...P.banks, "US"])]) {
    for (const dir of [1, -1]) {
      const g = F.groupReaction(P.s, P.rateEv.filter(e => e.bank === b && e.dir === dir));
      rows.push({ key: b + dir, bank: b, dir, label: T(`${bk(b)}${dir > 0 ? "加息" : "降息"}`, `${bk(b)} ${dir > 0 ? "rate rise" : "rate cut"}`), ...g });
      const turns = F.groupReaction(P.s, P.rateEv.filter(e => e.bank === b && e.dir === dir && e.turn));
      if (turns.n >= 2) rows.push({ key: b + dir + "t", bank: b, dir, sub: true, label: T(`　其中：转向后第一次${dir > 0 ? "加息" : "降息"}`, `  of which: first ${dir > 0 ? "rise" : "cut"} after a turn`), ...turns });
    }
  }
  _kindCache = { key: P.A + P.B, rows };
  return rows;
}

function renderEvents() {
  // 接下来
  const now = Date.now();
  const up = D.cal.filter(e => Date.parse(e.utc) > now - 3600e3 && relevantBank(CAL_BANK[e.bank])).slice(0, 10);
  const stats = kindStats();
  document.getElementById("upcoming").innerHTML = up.length ? up.map(e => {
    const b = CAL_BANK[e.bank], list = D.book[b] || [], cur = list.length ? last(list) : null, prev = list.length > 1 ? list[list.length - 2] : null;
    const lastCh = cur && prev ? T(`${day(cur.date)} ${cur.rate > prev.rate ? "加息" : "降息"} ${Math.abs(cur.rate - prev.rate).toFixed(2)}`, `${day(cur.date)}: ${cur.rate > prev.rate ? "raised" : "cut"} ${Math.abs(cur.rate - prev.rate).toFixed(2)}`) : "—";
    return `<tr><td class="wrap"><b>${bk(b)}${e.bank === "PBOC" ? " LPR" : ""}</b><div class="muted sub">${fullWhen(e.utc)}${e.approx ? T("（遇节假日顺延）", " (later if a holiday)") : ""}</div></td><td>${cur ? rt(cur.rate) : "—"}</td><td class="wrap">${lastCh}</td></tr>`;
  }).join("") : `<tr><td colspan="3" class="muted">${T("没有读到议息日程", "No meeting calendar available")}</td></tr>`;

  document.getElementById("evStatsTitle").textContent = T(`这类事件以后，${pairShort()} 通常怎么走`, `How ${pairShort()} usually moved after these events`);
  const cell = o => o && o.n ? `${pctPlain(o.mean, 2)}` : "—";
  document.getElementById("evStats").innerHTML = stats.map(r => {
    const few = r.n < 5;
    return `<tr${r.sub ? ' class="small-n"' : ""}><td class="wrap">${esc(r.label.trim())}<div class="muted sub">${T(`${r.n} 次${few && r.n ? "（少）" : ""}`, `${r.n} time${r.n === 1 ? "" : "s"}${few && r.n ? " (few)" : ""}`)}</div></td><td class="nw">${cell(r.stat[5])}</td><td>${cell(r.stat[21])}</td><td>${cell(r.stat[63])}</td><td>${r.stat[21].n ? share(r.stat[21].up) : "—"}</td></tr>`;
  }).join("");
  document.getElementById("evStatsHint").textContent = T(
    `平均涨跌；“涨” = ${upMeans()}，最后一列是 1 个月后比事件前高的次数占比。只算 ${P.s.d[0].slice(0, 4)} 年以后（有每日汇率的年份）。次数少于 5 次的只作参考。`,
    `Average change; "up" = ${upMeans()}; the last column is the share of cases where it was higher a month later. Only events since ${P.s.d[0].slice(0, 4)} (when daily rates begin). Treat anything with fewer than 5 cases as anecdotal.`);

  // 明细：大事（不含利率，利率已经在上面的表里）
  const list = D.events.filter(e => e.fx !== "rate" && e.fx !== "other" && F.eventDay(e) && (e.region === "global" || [REGION_OF[P.A], REGION_OF[P.B]].includes(e.region) || e.fx === "risk"))
    .map(e => ({ e, r: F.reaction(P.s, F.eventDay(e)) })).filter(x => x.r).reverse();
  document.getElementById("evList").innerHTML = list.map(({ e, r }) =>
    `<tr><td class="wrap">${esc(e.title)}<div class="muted sub">${e.fx_day ? day(e.fx_day) : GEP.fmt.month(e.date)} · ${esc(t2(KIND[e.fx]))}</div></td><td>${pctPlain(r[5])}</td><td>${pctPlain(r[21])}</td><td>${pctPlain(r[63])}</td></tr>`).join("")
    || `<tr><td colspan="4" class="muted">${T("没有", "None")}</td></tr>`;
}

// ============================================================
//  画图
// ============================================================
const eventWhen = e => (e.fx_day ? day(e.fx_day) : GEP.fmt.period(e.date)) + (e.end === "ongoing" ? T("起（持续中）", " – ongoing") : e.end ? " – " + GEP.fmt.period(e.end) : "");
const chartEvents = () => state.ev ? D.events.filter(e => e.fx !== "rate" && (e.region === "global" || [REGION_OF[P.A], REGION_OF[P.B]].includes(e.region))) : [];

// 历史事件：竖虚线 + 图上方的编号（和黄金石油页一样的摆法）
const eventPlugin = {
  id: "fxEvents",
  beforeDatasetsDraw(chart) {
    const evs = chart.options.plugins.fxEvents.list;
    if (!evs.length) return;
    const { ctx, chartArea: a, scales: { x } } = chart;
    ctx.save();
    ctx.fillStyle = css("--event-band");
    evs.forEach(e => {
      if (!e.end) return;
      const x1 = Math.max(a.left, x.getPixelForValue(e.x));
      const x2 = e.end === "ongoing" ? a.right : Math.min(a.right, x.getPixelForValue(periodX(e.end)));
      if (x2 > x1) ctx.fillRect(x1, a.top, x2 - x1, a.bottom - a.top);
    });
    ctx.strokeStyle = css("--event-line"); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    evs.forEach(e => {
      const px = Math.round(x.getPixelForValue(e.x)) + 0.5;
      if (px < a.left || px > a.right) return;
      ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke();
    });
    ctx.restore();
  },
  afterRender(chart) {
    const evs = chart.options.plugins.fxEvents.list;
    const box = chart.canvas.parentNode;
    let layer = box.querySelector(".ev-layer");
    if (!layer) { layer = document.createElement("div"); layer.className = "ev-layer"; box.appendChild(layer); }
    const { ctx, chartArea: a, scales: { x } } = chart;
    ctx.save();
    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    const labelOf = list => list.length === 1 ? String(list[0].n) : list[0].n + "–" + last(list).n;
    const widthOf = list => Math.max(20, Math.ceil(ctx.measureText(labelOf(list)).width) + 12);
    const MAX_SHIFT = 24, boxWidth = box.clientWidth, groups = [], rowLeft = [Infinity, Infinity];
    evs.slice().reverse().forEach(e => {
      const px = x.getPixelForValue(e.x);
      if (px < a.left - 1 || px > a.right + 1) return;
      const w = widthOf([e]), ideal = Math.min(px + w / 2, boxWidth - 2);
      const options = [0, 1].map(r => ({ row: r, right: Math.min(ideal, rowLeft[r] - 2) }))
        .filter(o => ideal - o.right <= MAX_SHIFT && o.right - w >= 2).sort((p, q) => q.right - p.right);
      if (options.length) { const { row, right } = options[0]; groups.unshift({ list: [e], right, row }); rowLeft[row] = right - w; }
      else if (groups.length) { const g = groups[0]; g.list.unshift(e); rowLeft[g.row] = g.right - widthOf(g.list); }
      else { const right = Math.max(w + 2, ideal); groups.unshift({ list: [e], right, row: 0 }); rowLeft[0] = right - w; }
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
      const pop = g.list.map(e => `<p><b>${e.n}. ${eventWhen(e)} · ${esc(e.title)}</b><br>${esc(e.note)}</p>`).join("");
      return `<button type="button" class="ev-badge" style="left:${left.toFixed(1)}px;width:${g.w}px;top:${(a.top - 24 - g.row * 23).toFixed(1)}px"` +
             ` aria-label="${T("大事件", "Major event")} ${text}">${text}<span class="ev-pop" style="left:${popLeft.toFixed(1)}px;width:${popWidth}px">${pop}</span></button>`;
    }).join("");
  }
};
// 参考价位：横虚线 + 右边的文字
const levelPlugin = {
  id: "fxLevels",
  afterDatasetsDraw(chart) {
    const lines = chart.options.plugins.fxLevels.list;
    if (!lines.length) return;
    const { ctx, chartArea: a, scales: { y } } = chart;
    ctx.save();
    ctx.setLineDash([5, 4]); ctx.lineWidth = 1; ctx.strokeStyle = css("--level");
    ctx.font = "11px system-ui, -apple-system, sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "bottom";
    const placed = [];   // 已经写上的文字（上下位置），两个价位很近时第二个写到线的下方
    for (const l of lines.slice().sort((p, q) => q.v - p.v)) {
      const py = Math.round(y.getPixelForValue(l.v)) + 0.5;
      if (py < a.top || py > a.bottom) continue;
      ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
      const w = ctx.measureText(l.label).width + 8;
      const free = top => !placed.some(t => top < t + 14 && top + 14 > t);
      const top = [py - 15, py + 2, py + 16].find(free);
      if (top == null) continue;
      placed.push(top);
      ctx.fillStyle = css("--surface"); ctx.fillRect(a.right - w, top, w, 13);
      ctx.fillStyle = css("--ink-2"); ctx.fillText(l.label, a.right - 4, top + 12);
    }
    ctx.restore();
  }
};

function timeChart(id, sets, opt) {
  const xs = sets.flatMap(s => s.points.map(o => o.x));
  let endX = xs.length ? Math.max(...xs) + 0.005 : opt.start + 1;
  const evs = (opt.events || []).filter(e => e.x >= opt.start && e.x <= endX + 0.5);
  evs.forEach(e => { endX = Math.max(endX, e.x + 0.01); });
  const span = endX - opt.start;
  const yearStep = span > 40 ? 10 : span > 20 ? 5 : span > 10 ? 2 : 1;
  const tickLabel = v => {
    if (span <= 2) {
      const tm = Math.round(v * 12);
      if (Math.abs(v * 12 - tm) >= 1e-6) return "";
      const y = Math.floor(tm / 12), m = ((tm % 12) + 12) % 12;
      return T(String(y).slice(2) + "年" + (m + 1) + "月", GEP.fmt.monthName(m + 1) + " " + String(y).slice(2));
    }
    return Number.isInteger(v) ? String(v) : "";
  };
  if (charts[id]) charts[id].destroy();
  const surface = css("--surface");
  charts[id] = new Chart(document.getElementById(id), {
    type: "line",
    plugins: [eventPlugin, levelPlugin],
    data: {
      datasets: sets.map(s => ({
        label: s.label, data: s.points, hidden: !!s.hidden,
        borderColor: s.band ? "transparent" : css(s.color), backgroundColor: s.band ? css("--band") : css(s.color),
        borderWidth: s.width || (s.points.length > 600 ? 1.5 : 2), borderDash: s.dash || [],
        pointRadius: 0, pointHoverRadius: s.band ? 0 : 5, pointHoverBorderWidth: 2, pointHoverBorderColor: surface,
        tension: 0, spanGaps: true, stepped: s.stepped || false, fill: s.fill || false, order: s.order || 0
      }))
    },
    options: {
      maintainAspectRatio: false, animation: false, parsing: false, normalized: true,
      layout: { padding: { top: evs.length ? 50 : 0 } },
      interaction: { mode: "nearest", axis: "x", intersect: false },
      plugins: {
        legend: { display: false },
        fxEvents: { list: evs }, fxLevels: { list: opt.levels || [] },
        tooltip: {
          filter: item => !sets[item.datasetIndex].band,
          backgroundColor: surface, titleColor: css("--ink"), bodyColor: css("--ink-2"), borderColor: css("--axis"), borderWidth: 1,
          padding: 10, boxPadding: 4, usePointStyle: true,
          callbacks: {
            title: items => items.length ? GEP.fmt.period(items[0].raw.p) + (items[0].raw.p.length === 7 ? T("（月平均）", " (monthly average)") : "") : "",
            label: item => " " + item.dataset.label + T("：", ": ") + opt.value(item.raw.y)
          }
        }
      },
      scales: {
        x: {
          type: "linear", min: opt.start, max: endX, grid: { display: false }, border: { color: css("--axis") },
          ticks: { color: css("--muted"), maxRotation: 0, includeBounds: false, autoSkip: span <= 2, autoSkipPadding: 14,
            stepSize: span <= 2 ? 1 / 12 * Math.max(1, Math.round(span * 2)) : yearStep, callback: tickLabel },
          // 刻度对齐到整月 / 整年（否则跨度刚好是步长整数倍时，Chart.js 会从起点开始标，标在年中间就没有文字）
          afterBuildTicks: ax => {
            const st = span <= 2 ? Math.max(1, Math.round(span * 2)) : yearStep * 12, t = [];
            for (let m = Math.ceil(ax.min * 12 / st - 1e-9) * st; m / 12 <= ax.max + 1e-9; m += st) t.push({ value: m / 12 });
            ax.ticks = t;
          }
        },
        y: { grid: { color: css("--grid") }, border: { display: false }, ticks: { color: css("--muted"), maxTicksLimit: 6, callback: opt.axis } }
      }
    }
  });
}

function renderChart() {
  const daily = state.years > 0 && state.years <= 5;
  const s = P.s, ctx = P.ctx, endX = periodX(s.d[P.i]);
  const start = state.years ? endX - state.years : periodX(P.m.p[0] || s.d[0]);
  const pts = [];
  if (daily) {
    for (let k = F.firstAtOrAfter(s.d, dateOfX(start)); k <= P.i; k++) pts.push(k);
  }
  const ser = (arr, label, color, extra = {}) => ({ label, color, points: pts.map(k => arr[k] == null ? null : { x: periodX(s.d[k]), y: arr[k], p: s.d[k] }).filter(Boolean), ...extra });
  const sets = [];
  const legend = [];
  if (daily) {
    sets.push(ser(s.v, pairShort(), "--ink", { width: 2, order: -1 }));
    legend.push(["--ink", pairShort()]);
    if (state.ma) {
      sets.push(ser(ctx.ma[20], T("20 日均线", "20-day average"), "--series-1", { width: 1.5 }));
      sets.push(ser(ctx.ma[50], T("50 日均线", "50-day average"), "--series-2", { width: 1.5 }));
      sets.push(ser(ctx.ma[200], T("200 日均线", "200-day average"), "--series-3", { width: 1.5 }));
      legend.push(["--series-1", T("20 日均线", "20-day average")], ["--series-2", T("50 日均线", "50-day average")], ["--series-3", T("200 日均线", "200-day average")]);
    }
    if (state.bb) {
      const upper = ctx.ma[20].map((m, k) => m == null ? null : m + 2 * ctx.sd20[k]), lower = ctx.ma[20].map((m, k) => m == null ? null : m - 2 * ctx.sd20[k]);
      sets.push(ser(upper, T("布林带上轨", "Upper band"), "--band", { band: true, fill: "+1", order: 2 }));
      sets.push(ser(lower, T("布林带下轨", "Lower band"), "--band", { band: true, order: 2 }));
      legend.push(["--band", T("布林带（20 日 ±2 标准差）", "Bollinger bands (20-day ±2 sd)"), "box"]);
    }
  } else {
    // 长期：BIS 月平均，最后几周接上每日数据
    const lastM = P.m.p.length ? last(P.m.p) : "";
    const mp = P.m.p.map((p, k) => ({ x: periodX(p), y: P.m.v[k], p })).filter(o => o.x >= start);
    const tail = s.d.map((d, k) => ({ x: periodX(d), y: s.v[k], p: d })).filter(o => o.p.slice(0, 7) > lastM);
    sets.push({ label: pairShort(), color: "--ink", points: mp.concat(tail), width: 1.8 });
    legend.push(["--ink", pairShort() + T("（月平均）", " (monthly average)")]);
  }
  const levels = daily && state.lv ? [
    ...P.lv.res.map((c, k) => ({ v: c.level, label: T("阻力", "Res. ") + (k + 1) + " " + fmtRate(c.level) })),
    ...P.lv.sup.map((c, k) => ({ v: c.level, label: T("支撑", "Sup. ") + (k + 1) + " " + fmtRate(c.level) }))] : [];
  if (levels.length) legend.push(["--level", T("参考价位（支撑 / 阻力）", "Reference levels (support / resistance)"), "dash"]);
  document.getElementById("legend").innerHTML = legend.map(([c, t, k]) => `<span><i class="${k || ""}" style="background:var(${c})"></i>${esc(t)}</span>`).join("");
  document.getElementById("chartTitle").textContent = T(`${pairShort()}：1 ${nm(P.A)}换多少${nm(P.B)}`, `${pairShort()}: ${P.B} per one ${P.A}`);
  const avail = (P.m.p[0] || "").slice(0, 4);
  document.getElementById("chartHint").textContent = daily
    ? T("每日汇率（欧洲央行）。图上方的编号是大事件，鼠标移上去或点一下看说明。", "Daily rates (ECB). Numbers above the chart are major events: hover or tap for details.")
    : T(`月平均汇率（BIS，${avail} 年起），最近几周接上每日汇率。均线、布林带、参考价位只在 5 年以内的图上显示。`, `Monthly averages (BIS, since ${avail}) with daily rates for the latest weeks. Averages, bands and levels only show on charts of five years or less.`);
  timeChart("fxChart", sets, { start, value: fmtRate, axis: v => fmtRate(v), levels, events: chartEvents() });
  document.querySelectorAll("#maShow, #bbShow, #lvShow").forEach(el => { el.disabled = !daily; el.parentNode.style.opacity = daily ? "" : "0.5"; });
}
const dateOfX = x => { const y = Math.floor(x), ms = Date.UTC(y, 0, 1) + (x - y) * (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); return new Date(ms).toISOString().slice(0, 10); };

function renderTech() {
  const box = document.getElementById("techGrid");
  if (!box) return;
  const t = F.technicals(P.ctx, P.i);
  if (!t) { box.innerHTML = ""; return; }
  const zMap = {
    2: ["up", T("超买（≥70）", "Overbought (≥70)")],
    1: ["up", T("偏强", "Firm")],
    0: ["", T("中性", "Neutral")],
    "-1": ["down", T("偏弱", "Soft")],
    "-2": ["down", T("超卖（≤30）", "Oversold (≤30)")]
  };
  const [zCls, zTxt] = t.zone != null ? zMap[t.zone] : ["", "—"];
  const rsiPos = t.rsi != null ? Math.max(0, Math.min(100, t.rsi)) : 50;
  const vPct = x => x == null || !isFinite(x) ? "—" : (x * 100).toFixed(1) + "%";
  const vRank = t.vol20Pct != null ? Math.round(t.vol20Pct * 100) + "%" : "—";
  const pRow = (lbl, val, note) => {
    const pos = val != null ? Math.max(0, Math.min(100, val * 100)) : 50;
    return `<div class="prow" title="${esc(note || "")}"><span>${esc(lbl)}</span><span class="mini-bar" aria-hidden="true"><i style="left:${pos.toFixed(1)}%"></i></span><span class="r">${val == null ? "—" : Math.round(val * 100) + "%"}</span></div>`;
  };
  box.innerHTML = `
    <div class="tech">
      <div class="tech-h"><b>${esc(T("RSI（14 日）", "RSI (14-day)"))}</b><span class="dir ${zCls} small">${esc(zTxt)}</span></div>
      <div class="tech-v">${t.rsi == null ? "—" : t.rsi.toFixed(1)}</div>
      <div class="gauge" aria-hidden="true"><i style="left:${rsiPos.toFixed(1)}%"></i></div>
      <div class="gauge-lab" aria-hidden="true"><span style="left:0">0</span><span style="left:30%">30</span><span style="left:50%">50</span><span style="left:70%">70</span><span style="left:100%">100</span></div>
      <p class="tech-note">${esc(T("Wilder 平滑 · 对数涨跌（对调货币 = 100 − 当前值）。", "Wilder smoothing on log changes (swapping currencies = 100 minus this)."))}</p>
    </div>
    <div class="tech">
      <div class="tech-h"><b>${esc(T("年化波动率", "Annualised volatility"))}</b><span class="dir small">${esc(T("近 1 年分位 ", "1Y pct ") + vRank)}</span></div>
      <div class="tech-2">
        <div class="tech-v"><small>20D</small>${vPct(t.vol20)}</div>
        <div class="tech-v"><small>60D</small>${vPct(t.vol60)}</div>
      </div>
      <p class="tech-note">${esc(T(`252 日波动率 ${vPct(t.vol252)} · 衡量平时一天晃多大，数字越高波动越大，对调货币不变。`, `252D vol ${vPct(t.vol252)} · Measures typical swing size; unchanged when currencies are swapped.`))}</p>
    </div>
    <div class="tech">
      <div class="tech-h"><b>${esc(T("历史位置（分位）", "Where the rate sits"))}</b><span class="dir small">${esc(day(t.from) + T(" 起", "+"))}</span></div>
      ${pRow(T("近 1 年", "1 year"), t.p1, `${t.days1} ${T("交易日", "days")}`)}
      ${pRow(T("近 5 年", "5 years"), t.p5, `${t.days5} ${T("交易日", "days")}`)}
      ${pRow(T("全部", "All"), t.pAll, `${t.daysAll} ${T("交易日", "days")}`)}
      <p class="tech-note">${esc(T("0% = 区间最低，100% = 区间最高（对调货币 = 100% − 当前值）。", "0% = lowest, 100% = highest of period (swapping = 100% minus this)."))}</p>
    </div>`;
}

const BOND_CC = { AUD: "AU", USD: "US", CNY: "CN", EUR: "DE" };
const RATE_CC = { AUD: "AU", USD: "US", CNY: "CN", EUR: "EA" };
const _bondsCache = {};
let _ratesMonthly = null, _rateReqId = 0;

async function loadBondSeries(cc) {
  if (_bondsCache[cc]) return _bondsCache[cc];
  const res = await fetch(`data/bonds/daily/${cc}.csv`, { cache: "no-store" });
  if (!res.ok) throw new Error(T("无法读取国债数据 ", "Could not load bond data ") + cc);
  const lines = (await res.text()).trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const i2 = head.indexOf("2"), i10 = head.indexOf("10");
  const y2 = { d: [], v: [] }, y10 = { d: [], v: [] };
  for (let k = 1; k < lines.length; k++) {
    const c = lines[k].split(","), d = c[0];
    if (!d) continue;
    const v2 = i2 >= 0 ? num(c[i2]) : null, v10 = i10 >= 0 ? num(c[i10]) : null;
    if (v2 != null && isFinite(v2)) { y2.d.push(d); y2.v.push(v2); }
    if (v10 != null && isFinite(v10)) { y10.d.push(d); y10.v.push(v10); }
  }
  return (_bondsCache[cc] = { y2, y10 });
}

async function loadRealMonthly() {
  if (_ratesMonthly) return _ratesMonthly;
  const res = await fetch("data/rates/monthly.csv", { cache: "no-store" });
  if (!res.ok) throw new Error(T("无法读取月度利率和通胀数据", "Could not load monthly rate & CPI data"));
  const lines = (await res.text()).trim().split(/\r?\n/);
  const head = lines[0].split(","), idx = {};
  head.forEach((h, i) => { idx[h] = i; });
  const months = [], raw = {};
  for (const cc of ["AU", "US", "CN", "EA"]) raw[cc] = { pol: [], cpi: [] };
  for (let k = 1; k < lines.length; k++) {
    const c = lines[k].split(","), m = c[0];
    if (!m || m.length !== 7) continue;
    months.push(m);
    for (const cc of ["AU", "US", "CN", "EA"]) {
      const ip = idx[cc + "pol"], ic = idx[cc + "cpi"];
      raw[cc].pol.push(ip != null ? num(c[ip]) : null);
      raw[cc].cpi.push(ic != null ? num(c[ic]) : null);
    }
  }
  const out = {};
  for (const cc of ["AU", "US", "CN", "EA"]) out[cc] = F.realRate(months, raw[cc].pol, raw[cc].cpi, 6);
  return (_ratesMonthly = out);
}

async function renderRates() {
  const reqId = ++_rateReqId;
  const mode = RATE_MODES.includes(state.rateMode) ? state.rateMode : "policy";
  document.querySelectorAll("#rateMode button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === mode)));
  const hintEl = document.getElementById("rateHint");
  const textEl = document.getElementById("rateText");
  const legEl = document.getElementById("rateLegend");
  const endX = periodX(P.s.d[P.i]);
  const yrs = state.years ? Math.max(5, state.years) : 0;
  const start = yrs ? endX - yrs : (mode === "policy" ? 1990 : 1995);
  const today = P.s.d[P.i];

  if (mode === "policy") {
    if (hintEl) hintEl.textContent = T("口径：BIS 央行政策利率（步骤线，反映每次加息 / 降息）。", "Basis: BIS central-bank policy rates (step line showing each hike or cut).");
    const banks = [...new Set([...P.banks, ...(P.banks.includes("US") ? [] : ["US"])])];
    const sets = banks.map((b, k) => {
      const list = D.book[b] || [];
      const pts = [];
      const r0 = F.rateOn(D.book, b, dateOfX(start));
      if (r0 != null) pts.push({ x: start, y: r0, p: dateOfX(start) });
      for (const c of list) { const x = periodX(c.date); if (x > start) pts.push({ x, y: c.rate, p: c.date }); }
      if (pts.length) pts.push({ x: endX, y: last(pts).y, p: today });
      return { label: bk(b), color: ["--series-1", "--series-2", "--series-3"][k], points: pts, stepped: "after", width: 2, dash: P.banks.includes(b) ? [] : [5, 4] };
    });
    legEl.innerHTML = sets.map((s, k) => `<span><i class="${P.banks.includes(banks[k]) ? "" : "dash"}" style="background:var(${s.color})"></i>${esc(s.label)}${P.banks.includes(banks[k]) ? T(`（${nm(CUR_OF[banks[k]])}）`, ` (${CUR_OF[banks[k]]})`) : T("（美元，影响全球）", " (USD, moves all currencies)")}</span>`).join("");
    timeChart("rateChart", sets, { start, value: rt, axis: v => v + "%" });

    const ba = F.BANK_OF[P.A], bb = F.BANK_OF[P.B], ra = F.rateOn(D.book, ba, today), rb = F.rateOn(D.book, bb, today);
    const L = P.link;
    let txt = ra != null && rb != null ? T(`现在：${t2(BANK_PLACE[ba])} ${rt(ra)}，${t2(BANK_PLACE[bb])} ${rt(rb)}，利差 ${pp(ra - rb)} 个百分点（${ra >= rb ? nm(P.A) : nm(P.B)}利息更高）。`,
      `Now: ${t2(BANK_PLACE[ba])} ${rt(ra)}, ${t2(BANK_PLACE[bb])} ${rt(rb)}, a gap of ${pp(ra - rb)} percentage points (the ${ra >= rb ? P.A : P.B} pays more).`) : "";
    if (L) txt += " " + T(`${L.from.slice(0, 4)} 年以来每个月看一次“过去半年”：利差变化和汇率变化的相关系数 ${L.corr.toFixed(2)}；利差明显变化（≥0.1 个百分点）的 ${L.moved} 次里，汇率同方向走的占 ${share(L.same)}。`,
      `Looking at each six-month stretch since ${L.from.slice(0, 4)} (checked monthly): the correlation between changes in the gap and in the exchange rate is ${L.corr.toFixed(2)}; of the ${L.moved} times the gap moved by 0.1 points or more, the rate moved the same way ${share(L.same)} of the time.`);
    textEl.innerHTML = txt;
    return;
  }

  textEl.textContent = T("正在加载数据…", "Loading data…");
  try {
    let sa, sb, lblA, lblB, maxDays = 10, hint = "";
    const curLabel = c => c === "EUR" && (mode === "y10" || mode === "y2") ? T("德国（欧元基准）", "Germany (EUR proxy)") : nm(c);
    if (mode === "y10" || mode === "y2") {
      const ca = BOND_CC[P.A], cb = BOND_CC[P.B];
      const [ba, bb] = await Promise.all([loadBondSeries(ca), loadBondSeries(cb)]);
      if (reqId !== _rateReqId) return;
      sa = ba[mode]; sb = bb[mode];
      const tenor = mode === "y2" ? T("2 年期", "2Y") : T("10 年期", "10Y");
      lblA = `${curLabel(P.A)} ${tenor}`; lblB = `${curLabel(P.B)} ${tenor}`;
      hint = mode === "y2"
        ? T("口径：2 年期国债每日收益率（反映市场对未来两年利率的预期，是汇率定价最常看的利差）；欧元以德国国债（Schatz）为基准。",
            "Basis: daily 2Y sovereign yields (the market's rate expectation — the #1 driver of FX); German Schatz proxies EUR.")
        : T("口径：10 年期国债每日收益率；欧元以德国国债（Bund）为基准。",
            "Basis: daily 10Y sovereign yields; German Bund proxies EUR.");
    } else {
      const rm = await loadRealMonthly();
      if (reqId !== _rateReqId) return;
      sa = rm[RATE_CC[P.A]]; sb = rm[RATE_CC[P.B]];
      maxDays = 45;
      lblA = `${nm(P.A)} ${T("实际利率", "real rate")}`; lblB = `${nm(P.B)} ${T("实际利率", "real rate")}`;
      hint = T("口径：近似、滞后的实际利率（BIS 月度政策利率 − 最近一次公布的同比 CPI，澳洲 CPI 为季度）；欧元用欧元区数据。",
               "Basis: approximate lagging real rate (BIS monthly policy rate minus latest published annual CPI; AU CPI is quarterly); euro area used for EUR.");
    }
    if (hintEl) hintEl.textContent = hint;
    const gap = F.alignGap(sa, sb, maxDays);
    if (!gap.d.length) {
      legEl.innerHTML = "";
      textEl.textContent = T("这一对货币暂无足够的同口径数据。", "Not enough overlapping data for this currency pair.");
      return;
    }
    const toPts = s => s.d.map((d, k) => ({ x: periodX(d), y: s.v[k], p: d })).filter(o => o.x >= start);
    const sets = [
      { label: lblA, color: "--series-1", points: toPts(sa), width: 1.8 },
      { label: lblB, color: "--series-2", points: toPts(sb), width: 1.8 },
      { label: T(`${P.A} − ${P.B} 利差`, `${P.A} − ${P.B} spread`), color: "--series-3", points: toPts(gap), width: 2, dash: [4, 3] }
    ];
    legEl.innerHTML = sets.map(s => `<span><i class="${s.dash ? "dash" : ""}" style="background:var(${s.color});color:var(${s.color})"></i>${esc(s.label)}</span>`).join("");
    timeChart("rateChart", sets, { start, value: rt3, axis: v => v.toFixed(1) + "%" });

    const latestG = last(gap.v), latestA = last(gap.a), latestB = last(gap.b), latestD = last(gap.d);
    const latestTxt = latestD.length === 7 ? GEP.fmt.month(latestD) : day(latestD);
    const L = F.gapLink(P.ctx, d => F.valueAt(gap, d, maxDays));
    let txt = T(`最新（${latestTxt}）：${lblA} ${rt3(latestA)}，${lblB} ${rt3(latestB)}，利差 <b>${pp3(latestG)} pp</b>。`,
                `Latest (${latestTxt}): ${lblA} ${rt3(latestA)}, ${lblB} ${rt3(latestB)}, spread <b>${pp3(latestG)} pp</b>.`);
    if (L) txt += " " + T(`${L.from.slice(0, 4)} 年以来每月看“过去半年”：利差变化与汇率变化相关系数 ${L.corr.toFixed(2)}；利差变动 ≥0.1 pp 的 ${L.moved} 次中同向占 ${share(L.same)}。`,
                          `Six-month rolling check since ${L.from.slice(0, 4)}: correlation ${L.corr.toFixed(2)}; moved the same way ${share(L.same)} of ${L.moved} moves ≥0.1 pp.`);
    textEl.innerHTML = txt;
  } catch (e) {
    if (reqId !== _rateReqId) return;
    textEl.innerHTML = `<span class="error">${esc(e.message)}</span>`;
  }
}

function updateCmpLink() {
  const el = document.getElementById("cmpLink");
  if (!el) return;
  const map = { AUDUSD: "m:audusd", USDAUD: "m:audusd", USDCNY: "m:usdcny", CNYUSD: "m:usdcny", EURUSD: "m:eurusd", USDEUR: "m:eurusd" };
  const s = map[P.A + P.B];
  el.href = s ? "compare.html?c=macro&s=" + encodeURIComponent(s) : "compare.html?c=macro";
}

// ============================================================
//  启动
// ============================================================
// 首页「自选」的 ☆ 按钮：跟着当前这对货币走
let pinRefresh = () => {};
function renderAll() {
  pinRefresh();
  computePair();
  _kindCache = null;
  buildXr();
  markXr();
  updateCmpLink();
  renderTop(); renderCalc(); renderSummary(); renderTrend(); renderTech(); renderLevels(); renderChart(); renderRates(); renderEvents();
}
function save() { try { localStorage.setItem("ge_p_fx", JSON.stringify(state)); } catch (e) {} }
function fillSelects() {
  for (const id of ["from", "to"]) {
    const el = document.getElementById(id);
    el.innerHTML = F.CURS.map(c => `<option value="${c}">${esc(T(NAME[c][0] + " " + c, c + " · " + NAME[c][1]))}</option>`).join("");
    el.value = state[id];
  }
  // 测算器的货币选择：跟着“我有”的货币走
  const cs = document.getElementById("fxCalcCur");
  if (cs) {
    cs.innerHTML = F.CURS.map(c => `<option value="${c}">${esc(c)}</option>`).join("");
    cs.value = state.from;
  }
}
function segButtons(id, onPick) {
  document.querySelectorAll("#" + id + " button").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll("#" + id + " button").forEach(b => b.setAttribute("aria-pressed", b === btn));
    onPick(btn.dataset.v);
  }));
}

(async function () {
  try {
    const saved = JSON.parse(localStorage.getItem("ge_p_fx") || "null");
    if (saved && typeof saved === "object") for (const k of Object.keys(state)) if (saved[k] != null) state[k] = saved[k];
  } catch (e) {}
  if (!F.CURS.includes(state.from)) state.from = "AUD";
  if (!F.CURS.includes(state.to) || state.to === state.from) state.to = state.from === "CNY" ? "AUD" : "CNY";
  if (!RATE_MODES.includes(state.rateMode)) state.rateMode = "policy";
  if (typeof state.fee !== "string" && typeof state.fee !== "number") state.fee = "0";
  // 网址里可以直接带货币：fx.html?pair=AUDCNY
  const q = new URLSearchParams(location.search).get("pair");
  const qa = q && q.length === 6 ? q.slice(0, 3).toUpperCase() : "", qb = q && q.length === 6 ? q.slice(3).toUpperCase() : "";
  if (qa && qb && F.CURS.includes(qa) && F.CURS.includes(qb) && qa !== qb) {
    state.from = qa; state.to = qb;
  }
  try { await loadData(); }
  catch (e) { document.getElementById("latest").innerHTML = `<span class="error">${T("数据加载失败：", "Could not load the data: ")}${esc(e.message)}</span>`; return; }

  fillSelects();
  const amt = document.getElementById("amt");
  amt.value = state.amt;
  document.getElementById("from").addEventListener("change", e => {
    if (e.target.value === state.to) state.to = state.from;
    state.from = e.target.value; fillSelects(); save(); renderAll();
  });
  document.getElementById("to").addEventListener("change", e => {
    if (e.target.value === state.from) state.from = state.to;
    state.to = e.target.value; fillSelects(); save(); renderAll();
  });
  document.getElementById("swap").addEventListener("click", () => { [state.from, state.to] = [state.to, state.from]; fillSelects(); save(); renderAll(); });
  amt.addEventListener("input", () => { state.amt = amt.value; save(); renderTop(); });
  amt.addEventListener("blur", () => {
    const cleaned = String(amt.value || "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[,，\s]+/g, "");
    if (cleaned && isFinite(Number(cleaned)) && Number(cleaned) >= 0) { amt.value = cleaned; state.amt = cleaned; save(); renderTop(); }
  });
  amt.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); amt.blur(); } });
  // 测算器：输入时只重新计算，不改输入框里的字（光标不会跳）
  const cAmt = document.getElementById("fxAmt");
  if (typeof state.calcAmt !== "string" && typeof state.calcAmt !== "number") state.calcAmt = "10000";
  cAmt.value = String(state.calcAmt);
  cAmt.addEventListener("input", () => { state.calcAmt = cAmt.value; save(); renderCalc(); });
  cAmt.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); cAmt.blur(); } });
  document.querySelectorAll("#fxPresets button").forEach(b => b.addEventListener("click", () => {
    cAmt.value = b.dataset.v; state.calcAmt = b.dataset.v; save(); renderCalc();
  }));
  const feeIn = document.getElementById("fxFee");
  if (feeIn) {
    feeIn.value = String(state.fee);
    feeIn.addEventListener("input", () => { state.fee = feeIn.value; save(); renderCalc(); });
    feeIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); feeIn.blur(); } });
  }
  document.querySelectorAll("#fxFeePresets button").forEach(b => b.addEventListener("click", () => {
    if (feeIn) feeIn.value = b.dataset.v;
    state.fee = b.dataset.v; save(); renderCalc();
  }));
  const xrGrid = document.getElementById("xrGrid");
  if (xrGrid) xrGrid.addEventListener("click", e => {
    const btn = e.target.closest(".xr");
    if (!btn || !btn.dataset.a || !btn.dataset.b) return;
    state.from = btn.dataset.a; state.to = btn.dataset.b; fillSelects(); save(); renderAll();
  });
  segButtons("rateMode", v => { if (RATE_MODES.includes(v)) { state.rateMode = v; save(); renderRates(); } });
  document.getElementById("fxCalcCur").addEventListener("change", e => {
    const c = e.target.value;
    if (!F.CURS.includes(c) || c === state.from) return;
    if (c === state.to) state.to = state.from;
    state.from = c; fillSelects(); save(); renderAll();
  });
  document.querySelectorAll("#range button").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.v) === Number(state.years)));
  segButtons("range", v => { state.years = Number(v); save(); renderChart(); renderRates(); });
  for (const [id, k] of [["maShow", "ma"], ["bbShow", "bb"], ["lvShow", "lv"], ["evShow", "ev"]]) {
    const el = document.getElementById(id);
    el.checked = !!state[k];
    el.addEventListener("change", () => { state[k] = el.checked; save(); renderChart(); });
  }
  if (window.GEPWatch) pinRefresh = GEPWatch.bindPin(document.getElementById("fxPin"), () => state.from && state.to && state.from !== state.to
    ? { kind: "fx", id: state.from + state.to, label: state.from + " / " + state.to, label_zh: (NAME[state.from] ? NAME[state.from][0] : state.from) + "/" + (NAME[state.to] ? NAME[state.to][0] : state.to) } : null);
  renderAll();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { renderChart(); renderRates(); });
  window.addEventListener("gep:theme", () => { renderChart(); renderRates(); });
})();
