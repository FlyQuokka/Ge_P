// 汇率分析（汇率页 fx.html 用，首页卡片也用它的 dailySeries）。放置位置：仓库里的 assets/fx.js → window.GEPFx
//
// 数据（页面读进来后交给这里）：
//   data/commodities/fx_daily.csv   每日：1 美元兑多少澳元 / 人民币 / 欧元（欧洲央行，1999 起；人民币 2005-04 起）
//   data/commodities/fx_monthly.csv 月平均（BIS，1957 起）
//   data/fx/policy_rates.csv        四家央行政策利率的每次变动（BIS）
//   data/fx/calendar.json           接下来的议息日期
//   data/longrun/events.json + data/fx/events.json   历史大事件（带 fx 类别的才用）
//   data/bonds/daily/{US,DE,CN,AU}.csv   每日国债收益率（列名就是期限：2、10）；欧元用德国国债作基准（利差切换用，切过去才下载）
//   data/rates/monthly.csv          月度政策利率和同比 CPI（实际利率 = 政策利率 − CPI，近似、滞后）
//
// 这里只有计算，没有网页上的文字。所有“交易日”都是欧洲央行有报价的工作日（一年约 255 个）。
// 对称：RSI、波动率、百分位都用对数涨跌或排名，倒过来的汇率（B/A）得到 100 − RSI、同样的波动率、1 − 百分位（symmetryCheck 可以自检）。
(function () {
  "use strict";

  const CURS = ["AUD", "CNY", "USD", "EUR"];
  const BANK_OF = { AUD: "AU", USD: "US", CNY: "CN", EUR: "XM" };   // BIS 的地区代码
  // 三个周期：均线天数、均线斜率看几天、涨跌看几天、往后验证几天
  const HZ = {
    short: { ma: 20, lag: 5, ret: 21, fwd: 21 },
    mid:   { ma: 60, lag: 15, ret: 63, fwd: 63 },
    long:  { ma: 250, lag: 60, ret: 250, fwd: 250 }
  };

  // ---------- 序列 ----------
  // usd = { AUD, CNY, EUR }（1 美元兑多少）；返回 1 a 兑多少 b
  function cross(usd, a, b) {
    const ua = a === "USD" ? 1 : usd[a], ub = b === "USD" ? 1 : usd[b];
    return ua && ub ? ub / ua : null;
  }
  // rows: [{ d: "2026-12-02", AUD, CNY, EUR }] → { d: [...], v: [...] }，只留两种货币都有报价的日子
  function dailySeries(rows, a, b) {
    const d = [], v = [];
    for (const r of rows) { const x = cross(r, a, b); if (x != null && isFinite(x) && x > 0) { d.push(r.d); v.push(x); } }
    return { d, v };
  }
  function monthlySeries(rows, a, b) {
    const p = [], v = [];
    for (const r of rows) { const x = cross(r, a, b); if (x != null && isFinite(x) && x > 0) { p.push(r.p); v.push(x); } }
    return { p, v };
  }
  // 第一个日期 ≥ day 的位置（没有就是长度）
  function firstAtOrAfter(dates, day) {
    let lo = 0, hi = dates.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (dates[mid] < day) lo = mid + 1; else hi = mid; }
    return lo;
  }

  // ---------- 指标 ----------
  function sma(v, n) {
    const out = new Array(v.length).fill(null);
    let s = 0;
    for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) out[i] = s / n; }
    return out;
  }
  function rollingStd(v, n) {   // 价格本身的标准差（布林带用）
    const out = new Array(v.length).fill(null);
    let s = 0, s2 = 0;
    for (let i = 0; i < v.length; i++) {
      s += v[i]; s2 += v[i] * v[i];
      if (i >= n) { s -= v[i - n]; s2 -= v[i - n] * v[i - n]; }
      if (i >= n - 1) out[i] = Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
    }
    return out;
  }
  function rollingVol(v, n) {   // 每日对数涨跌的标准差（波动率），用来把涨跌换算成“算不算大”
    const out = new Array(v.length).fill(null);
    let s = 0, s2 = 0;
    const r = i => Math.log(v[i] / v[i - 1]);
    for (let i = 1; i < v.length; i++) {
      const x = r(i); s += x; s2 += x * x;
      if (i > n) { const y = r(i - n); s -= y; s2 -= y * y; }
      if (i >= Math.min(n, 60)) { const k = Math.min(i, n); out[i] = Math.sqrt(Math.max(0, s2 / k - (s / k) ** 2)); }
    }
    return out;
  }
  // 相对强弱指数（Wilder 平滑：前 n 天取平均，之后 新均值 = (旧均值 × (n − 1) + 今天) ÷ n）
  // 用对数涨跌 ln(v[i] / v[i−1])：倒过来的汇率（1 ÷ v）每天的对数涨跌正好是相反数，涨变跌、跌变涨，
  // 所以 RSI(B/A) = 100 − RSI(A/B)。RSI = 100 × 平均涨 ÷ (平均涨 + 平均跌)，和 100 − 100 / (1 + RS) 是同一个数；完全没动时算 50
  function rsi(v, n = 14) {
    const out = new Array(v.length).fill(null);
    let g = 0, l = 0;
    const val = () => g + l > 0 ? 100 * g / (g + l) : 50;
    for (let i = 1; i < v.length; i++) {
      const ch = Math.log(v[i] / v[i - 1]), up = ch > 0 ? ch : 0, dn = ch < 0 ? -ch : 0;
      if (i <= n) { g += up / n; l += dn / n; if (i === n) out[i] = val(); continue; }
      g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n;
      out[i] = val();
    }
    return out;
  }
  // RSI 的五档：2 超买（≥70）、1 偏强（55–70）、0 中性（45–55）、−1 偏弱（30–45）、−2 超卖（≤30）
  const rsiZone = r => r == null || !isFinite(r) ? null : r >= 70 ? 2 : r > 55 ? 1 : r <= 30 ? -2 : r < 45 ? -1 : 0;

  // 已实现波动率（年化）：最近 n 个每日对数涨跌的样本标准差 × √252。倒过来的汇率涨跌只是变号，所以波动率完全一样
  function realizedVol(v, n, i = v.length - 1, ann = 252) {
    if (!(n >= 2) || i - n < 0 || i >= v.length) return null;
    let s = 0, s2 = 0;
    for (let k = i - n + 1; k <= i; k++) { const x = Math.log(v[k] / v[k - 1]); s += x; s2 += x * x; }
    const out = Math.sqrt(Math.max(0, (s2 - s * s / n) / (n - 1)) * ann);
    return isFinite(out) ? out : null;
  }
  // 同样的算法，每天一个数（拿来比“现在的波动在近一年里算大还是小”）
  function realizedVolSeries(v, n, ann = 252) {
    const out = new Array(v.length).fill(null);
    if (!(n >= 2)) return out;
    let s = 0, s2 = 0;
    for (let i = 1; i < v.length; i++) {
      const x = Math.log(v[i] / v[i - 1]); s += x; s2 += x * x;
      if (i > n) { const y = Math.log(v[i - n] / v[i - n - 1]); s -= y; s2 -= y * y; }
      if (i >= n) out[i] = Math.sqrt(Math.max(0, (s2 - s * s / n) / (n - 1)) * ann);
    }
    return out;
  }

  // 一对货币的所有指标，算一次反复用
  function makeCtx(s) {
    const v = s.v;
    const ma = {}; for (const n of [20, 50, 60, 200, 250]) ma[n] = sma(v, n);
    const ctx = { s, v, n: v.length, ma, vol: rollingVol(v, 250), rsi: rsi(v, 14), sd20: rollingStd(v, 20), rv20: realizedVolSeries(v, 20), _pct: {} };
    return ctx;
  }

  // ---------- 趋势 ----------
  // 三项各投一票：价格在均线上方 / 下方、均线往上 / 往下、这段时间涨跌够不够大（和平时的波动比）
  // 随机游走下均线斜率与偏离度的精确标准差系数（单位每日波动率 σ = 1）
  function rwDevSd(N) {
    let s = 0; for (let j = 1; j < N; j++) { const w = j / N; s += w * w; }
    return Math.sqrt(s);
  }
  function rwSlopeSd(N, k) {
    let s = (N - k + 1) * k * k;
    for (let m = 1; m < k; m++) s += 2 * m * m;
    return Math.sqrt(s) / N;
  }
  function trendAt(ctx, i, h) {
    const H = HZ[h], v = ctx.v, ma = ctx.ma[H.ma];
    if (i < H.ret || i - H.lag < 0 || ma[i] == null || ma[i - H.lag] == null) return null;
    const sig = ctx.vol[i];
    if (!sig) return null;
    const dev = Math.log(v[i] / ma[i]), zDev = dev / (sig * rwDevSd(H.ma));
    const zSlope = Math.log(ma[i] / ma[i - H.lag]) / (sig * rwSlopeSd(H.ma, H.lag));
    const zRet = Math.log(v[i] / v[i - H.ret]) / (sig * Math.sqrt(H.ret));
    const s1 = zDev > 0.25 ? 1 : zDev < -0.25 ? -1 : 0;
    const s2 = zSlope > 0.3 ? 1 : zSlope < -0.3 ? -1 : 0;
    const s3 = zRet > 0.5 ? 1 : zRet < -0.5 ? -1 : 0;
    const score = s1 + s2 + s3;
    return {
      dir: score >= 2 ? 1 : score <= -2 ? -1 : 0, score, votes: [s1, s2, s3],
      price: v[i], ma: ma[i], maDays: H.ma, dev: v[i] / ma[i] - 1,
      slope: ma[i] / ma[i - H.lag] - 1, lag: H.lag, ret: v[i] / v[i - H.ret] - 1, retDays: H.ret, zRet
    };
  }

  // 用同样的方法回头检验：过去每隔 5 个交易日判断一次，看之后那段时间是不是真的往那个方向走
  // base：如果每次都按“这段历史里涨和跌各占多少”去猜同一个方向，平均能猜对多少（比它高才算有用）
  function backtest(ctx, h, step = 5) {
    const H = HZ[h], v = ctx.v;
    let total = 0, totalUp = 0, up = 0, dn = 0, hitUp = 0, hitDn = 0, first = null, last = null;
    for (let i = 0; i + H.fwd < ctx.n; i += step) {
      const t = trendAt(ctx, i, h);
      if (!t) continue;
      const f = v[i + H.fwd] / v[i] - 1;
      total++; if (f > 0) totalUp++;
      if (first == null) first = i;
      last = i;
      if (t.dir === 1) { up++; if (f > 0) hitUp++; }
      else if (t.dir === -1) { dn++; if (f < 0) hitDn++; }
    }
    if (!total) return null;
    const pUp = totalUp / total, calls = up + dn;
    return {
      calls, hits: hitUp + hitDn, acc: calls ? (hitUp + hitDn) / calls : null,
      base: calls ? (up * pUp + dn * (1 - pUp)) / calls : null,
      upCalls: up, upAcc: up ? hitUp / up : null, dnCalls: dn, dnAcc: dn ? hitDn / dn : null,
      total, from: ctx.s.d[first], to: ctx.s.d[last], fwd: H.fwd
    };
  }

  // ---------- 位置和参考价位 ----------
  // v[i] 在 v[i−win+1 … i] 里排第几（0 = 最低，1 = 最高；一样的值取中间；空值跳过）
  // 倒过来的汇率比它低的正好是原来比它高的，所以结果正好是 1 − 原来的
  function pctRank(v, i, win) {
    if (i < 0 || i >= v.length || v[i] == null) return null;
    const lo = Math.max(0, i - win + 1);
    let below = 0, eq = 0, n = 0;
    for (let j = lo; j <= i; j++) { const x = v[j]; if (x == null) continue; n++; if (x < v[i]) below++; else if (x === v[i]) eq++; }
    return n > 1 ? (below + (eq - 1) / 2) / (n - 1) : 0.5;
  }
  // 现在的汇率在最近 win 个交易日里排第几（0 = 最低，1 = 最高）
  function pctAt(ctx, i, win) {
    const key = win + ":" + i;
    if (ctx._pct[key] != null) return ctx._pct[key];
    return (ctx._pct[key] = pctRank(ctx.v, i, win));
  }
  function rangeAt(ctx, i, win) {
    const lo = Math.max(0, i - win + 1);
    let min = Infinity, max = -Infinity, iMin = lo, iMax = lo;
    for (let j = lo; j <= i; j++) { if (ctx.v[j] < min) { min = ctx.v[j]; iMin = j; } if (ctx.v[j] > max) { max = ctx.v[j]; iMax = j; } }
    return { min, max, minDate: ctx.s.d[iMin], maxDate: ctx.s.d[iMax], pct: pctAt(ctx, i, win), days: i - lo + 1 };
  }

  // 支撑和阻力：最近一年里的转折点（前后各 10 个交易日里最高 / 最低的那天），离得很近（0.6% 以内）的合成一个价位
  function levels(ctx, i, win = 252, k = 10) {
    const v = ctx.v, d = ctx.s.d, lo = Math.max(0, i - win + 1), piv = [];
    for (let j = lo + k; j <= i - k; j++) {
      let hi = true, low = true;
      for (let t = j - k; t <= j + k; t++) { if (v[t] > v[j]) hi = false; if (v[t] < v[j]) low = false; }
      if (hi) piv.push({ v: v[j], d: d[j], kind: "hi" });
      if (low) piv.push({ v: v[j], d: d[j], kind: "lo" });
    }
    piv.sort((a, b) => a.v - b.v);
    const clusters = [];
    for (const p of piv) {
      const c = clusters[clusters.length - 1];
      if (c && p.v / c.min - 1 < 0.006) { c.pts.push(p); c.max = p.v; }
      else clusters.push({ pts: [p], min: p.v, max: p.v });
    }
    const out = clusters.map(c => ({
      level: c.pts.reduce((s, p) => s + p.v, 0) / c.pts.length, touches: c.pts.length,
      last: c.pts.map(p => p.d).sort().pop(), kinds: [...new Set(c.pts.map(p => p.kind))], src: "pivot"
    }));
    const r = rangeAt(ctx, i, win);
    const near = x => out.some(c => Math.abs(c.level / x - 1) < 0.003);
    if (!near(r.max)) out.push({ level: r.max, touches: 1, last: r.maxDate, kinds: ["hi"], src: "high" });
    if (!near(r.min)) out.push({ level: r.min, touches: 1, last: r.minDate, kinds: ["lo"], src: "low" });
    const p = v[i];
    const res = out.filter(c => c.level > p * 1.001).sort((a, b) => a.level - b.level).slice(0, 2);
    const sup = out.filter(c => c.level < p * 0.999).sort((a, b) => b.level - a.level).slice(0, 2);
    const m20 = ctx.ma[20][i], sd = ctx.sd20[i];
    return {
      res, sup, price: p, hi: r.max, lo: r.min,
      ma200: ctx.ma[200][i], bbUp: m20 != null ? m20 + 2 * sd : null, bbLo: m20 != null ? m20 - 2 * sd : null, ma20: m20
    };
  }

  // 50 日均线和 200 日均线最近一次交叉（金叉：50 日从下往上穿过 200 日）
  function lastCross(ctx, i, within = 120) {
    const a = ctx.ma[50], b = ctx.ma[200];
    for (let j = i; j > Math.max(0, i - within); j--) {
      if (a[j] == null || b[j] == null || a[j - 1] == null || b[j - 1] == null) break;
      const now = a[j] - b[j], before = a[j - 1] - b[j - 1];
      if (now > 0 && before <= 0) return { kind: "golden", date: ctx.s.d[j], daysAgo: i - j };
      if (now < 0 && before >= 0) return { kind: "death", date: ctx.s.d[j], daysAgo: i - j };
    }
    return null;
  }

  // 历史上处在“一年里差不多位置”的时候，之后 fwd 个交易日怎么走
  function positionStats(ctx, i, fwd, win = 252, step = 3) {
    const cur = pctAt(ctx, i, win), band = Math.min(4, Math.floor(cur * 5));
    const fs = [];
    for (let j = win; j + fwd < ctx.n; j += step) {
      if (Math.min(4, Math.floor(pctAt(ctx, j, win) * 5)) !== band) continue;
      fs.push(ctx.v[j + fwd] / ctx.v[j] - 1);
    }
    return { band, pct: cur, fwd, ...summary(fs) };
  }

  function summary(xs) {
    if (!xs.length) return { n: 0 };
    const s = [...xs].sort((a, b) => a - b);
    return { n: xs.length, mean: xs.reduce((a, b) => a + b, 0) / xs.length, median: s[s.length >> 1], up: xs.filter(x => x > 0).length / xs.length };
  }

  // ---------- 动能、波动、位置（技术指标卡片） ----------
  // 1 年 = 252、5 年 = 1260 个交易日；“全部”= 这对货币有每日数据以来。数据不够长时 days 会比窗口短，页面上照实写
  function technicals(ctx, i = ctx.n - 1) {
    if (i < 1) return null;
    const r = ctx.rsi[i], rv = ctx.rv20 || (ctx.rv20 = realizedVolSeries(ctx.v, 20));
    const span = win => Math.min(win, i + 1);
    return {
      rsi: r, zone: rsiZone(r),
      vol20: realizedVol(ctx.v, 20, i), vol60: realizedVol(ctx.v, 60, i), vol252: realizedVol(ctx.v, 252, i),
      // 现在的 20 日波动率在近一年（每天一个 20 日波动率）里排第几；不满半年不算
      vol20Pct: rv[i] != null && i - 20 >= 126 ? pctRank(rv, i, 252) : null,
      p1: pctAt(ctx, i, 252), p5: pctAt(ctx, i, 1260), pAll: pctAt(ctx, i, ctx.n),
      days1: span(252), days5: span(1260), daysAll: i + 1, from: ctx.s.d[0],
      range: rangeAt(ctx, i, 252)
    };
  }

  // 一对货币的快照（顶部交叉汇率一览用）：最新价、1 日 / 1 个月（21）/ 1 年（252 个交易日）涨跌、52 周区间
  function snapshot(s) {
    const n = s.v.length, i = n - 1;
    if (n < 2) return null;
    const v = s.v, ch = k => i - k >= 0 ? v[i] / v[i - k] - 1 : null;
    const r = rangeAt({ s, v, n, _pct: {} }, i, 252);
    return { d: s.d[i], v: v[i], ch1d: ch(1), ch1m: ch(21), ch1y: ch(252), range: r, pos: r.max > r.min ? (v[i] - r.min) / (r.max - r.min) : 0.5 };
  }

  // 自检：一对货币和倒过来的那一对，上面的指标应该对称。控制台里跑：
  //   GEPFx.symmetryCheck(GEPFx.dailySeries(rows, "AUD", "CNY"), GEPFx.dailySeries(rows, "CNY", "AUD"))
  // 返回每一项的偏差（RSI 看 RSI + RSI倒 − 100，百分位看 p + p倒 − 1，波动率看两者之差），都应该接近 0
  function symmetryCheck(s, inv = { d: s.d, v: s.v.map(x => 1 / x) }) {
    const a = technicals(makeCtx(s)), b = technicals(makeCtx(inv));
    if (!a || !b) return null;
    const sum = (k, total) => a[k] == null || b[k] == null ? null : Math.abs(a[k] + b[k] - total);   // 应该加起来等于 total
    const same = k => a[k] == null || b[k] == null ? null : Math.abs(a[k] - b[k]);                   // 应该一样
    return { rsi: sum("rsi", 100), vol20: same("vol20"), vol60: same("vol60"), p1: sum("p1", 1), p5: sum("p5", 1), pAll: sum("pAll", 1) };
  }

  // ---------- 利率 ----------
  // rows: [{ date, bank, rate }]（每次变动一行）→ { AU: [{date, rate}], ... }
  function rateBook(rows) {
    const book = {};
    for (const r of rows) (book[r.bank] = book[r.bank] || []).push({ date: r.date, rate: r.rate });
    for (const k in book) book[k].sort((a, b) => a.date.localeCompare(b.date));
    return book;
  }
  function rateOn(book, bank, day) {
    const list = book[bank];
    if (!list || !list.length || day < list[0].date) return null;
    let lo = 0, hi = list.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (list[mid].date <= day) lo = mid; else hi = mid - 1; }
    return list[lo].rate;
  }
  // 利差（a 的利率 − b 的利率）的变化，和汇率的变化是不是同方向：每隔一个月看一次“过去半年”
  function rateLink(ctx, book, a, b, span = 126, step = 21) {
    const ba = BANK_OF[a], bb = BANK_OF[b], xs = [], ys = [];
    for (let i = span; i < ctx.n; i += step) {
      const d0 = ctx.s.d[i - span], d1 = ctx.s.d[i];
      const r0a = rateOn(book, ba, d0), r0b = rateOn(book, bb, d0), r1a = rateOn(book, ba, d1), r1b = rateOn(book, bb, d1);
      if ([r0a, r0b, r1a, r1b].some(x => x == null)) continue;
      xs.push((r1a - r1b) - (r0a - r0b)); ys.push(Math.log(ctx.v[i] / ctx.v[i - span]));
    }
    return linkStats(xs, ys, ctx.s.d[span], span);
  }
  // xs = 利差半年变化（百分点），ys = 汇率半年对数涨跌 → 相关系数、利差明显变化（≥0.1 个百分点）时汇率同方向的比例
  function linkStats(xs, ys, from, span) {
    if (xs.length < 12) return null;
    const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, y) => s + y, 0) / ys.length;
    let sxy = 0, sxx = 0, syy = 0, same = 0, moved = 0;
    xs.forEach((x, k) => {
      sxy += (x - mx) * (ys[k] - my); sxx += (x - mx) ** 2; syy += (ys[k] - my) ** 2;
      if (Math.abs(x) >= 0.1) { moved++; if (Math.sign(x) === Math.sign(ys[k])) same++; }
    });
    return { corr: sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0, n: xs.length, moved, same: moved ? same / moved : null, from, span };
  }
  // 和 rateLink 一样，只是利差从 gapOn(日子) 来（国债收益率差、实际利率差）；from 是第一次真正算进来的日子
  function gapLink(ctx, gapOn, span = 126, step = 21) {
    const xs = [], ys = [];
    let from = null;
    for (let i = span; i < ctx.n; i += step) {
      const g0 = gapOn(ctx.s.d[i - span]), g1 = gapOn(ctx.s.d[i]);
      if (g0 == null || g1 == null || !isFinite(g0) || !isFinite(g1)) continue;
      if (from == null) from = ctx.s.d[i];
      xs.push(g1 - g0); ys.push(Math.log(ctx.v[i] / ctx.v[i - span]));
    }
    return linkStats(xs, ys, from, span);
  }

  // ---------- 国债收益率、实际利率这类“按日期排好的序列” ----------
  // s = { d: ["2026-12-21" 或 "2026-12", …]（升序）, v: [...] }。月份当作那个月 15 日
  const dayMs = d => Date.parse(d.length === 7 ? d + "-15" : d.slice(0, 10));
  // day 这天或之前最近的一个数；离得超过 maxDays 天就当没有
  function valueAt(s, day, maxDays = 10) {
    if (!s || !s.d.length || s.d[0] > day) return null;
    let lo = 0, hi = s.d.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (s.d[mid] <= day) lo = mid; else hi = mid - 1; }
    return (dayMs(day) - dayMs(s.d[lo])) / 864e5 > maxDays ? null : s.v[lo];
  }
  // 两条序列对齐：两边任何一边有新数的日子，都取两边“这天或之前最近的一个数”（两边都不超过 maxDays 天）→ a − b
  function alignGap(a, b, maxDays = 10) {
    const out = { d: [], a: [], b: [], v: [] };
    if (!a || !b) return out;
    let i = 0, j = 0, va = null, vb = null, da = null, db = null;
    while (i < a.d.length || j < b.d.length) {
      const day = j >= b.d.length || (i < a.d.length && a.d[i] <= b.d[j]) ? a.d[i] : b.d[j];
      while (i < a.d.length && a.d[i] === day) { va = a.v[i]; da = day; i++; }
      while (j < b.d.length && b.d[j] === day) { vb = b.v[j]; db = day; j++; }
      if (va == null || vb == null || !isFinite(va) || !isFinite(vb)) continue;
      const t = dayMs(day);
      if ((t - dayMs(da)) / 864e5 > maxDays || (t - dayMs(db)) / 864e5 > maxDays) continue;
      out.d.push(day); out.a.push(va); out.b.push(vb); out.v.push(va - vb);
    }
    return out;
  }
  // 实际利率（近似、滞后）：每个月的政策利率 − 最近一次公布的同比 CPI（最多往回找 maxLag 个月；澳洲 CPI 一个季度一次）
  // months 升序，pol / cpi 和它一一对应（没有就是 null）→ { d: 月份, v: 实际利率, pol, cpi, cpiP: CPI 是哪个月的 }
  function realRate(months, pol, cpi, maxLag = 6) {
    const out = { d: [], v: [], pol: [], cpi: [], cpiP: [] };
    const mi = m => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7));
    let lastC = null, lastP = null;
    for (let k = 0; k < months.length; k++) {
      if (cpi[k] != null && isFinite(cpi[k])) { lastC = cpi[k]; lastP = months[k]; }
      if (pol[k] == null || !isFinite(pol[k]) || lastC == null || mi(months[k]) - mi(lastP) > maxLag) continue;
      out.d.push(months[k]); out.v.push(pol[k] - lastC); out.pol.push(pol[k]); out.cpi.push(lastC); out.cpiP.push(lastP);
    }
    return out;
  }

  // ---------- 大事件 ----------
  // 事件那天之前最后一个报价作基准，看之后 5 / 21 / 63 个交易日的涨跌
  function reaction(s, day, hs = [5, 21, 63]) {
    const k = firstAtOrAfter(s.d, day), base = k - 1;
    if (base < 0 || k >= s.d.length) return null;
    // 基准离事件太远（数据还没开始），不算
    if ((Date.parse(day) - Date.parse(s.d[base])) / 864e5 > 6) return null;
    const out = { baseDate: s.d[base], base: s.v[base] };
    for (const h of hs) out[h] = base + h < s.v.length ? s.v[base + h] / s.v[base] - 1 : null;
    return out;
  }
  const eventDay = e => e.fx_day || (e.date && e.date.length === 7 ? e.date + "-01" : null);

  const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
  // 每次利率变动：变动日是 BIS 记的“生效日”，换成市场知道消息的那天
  //   澳储行：公布在生效前一天下午（欧洲央行定价之前）；美联储：公布在生效前一天、欧洲央行定价之后；
  //   欧洲央行：周四公布（定价之后），下周三生效；中国：当天早上 9 点公布并生效
  const NEWS_LAG = { AU: -1, US: 0, XM: -5, CN: 0 };
  function rateEvents(book, banks) {
    const out = [];
    for (const bank of banks) {
      const list = book[bank] || [];
      let lastDir = 0, lastDate = null;
      for (let k = 1; k < list.length; k++) {
        // 欧洲央行 2024-09-18 从 MRO（4.25%）切换为 DFR（3.50%）：真实操作是 DFR 下调 25 bp（3.75%→3.50%），同时利差从 50 bp 收窄到 15 bp
        const isEcbSwitch = bank === "XM" && list[k - 1].date < "2024-09-18" && list[k].date === "2024-09-18";
        const size = isEcbSwitch ? -0.25 : list[k].rate - list[k - 1].rate;
        if (Math.abs(size) < 0.01) continue;
        const dir = Math.sign(size);
        const turn = lastDir !== 0 && dir !== lastDir || (lastDate && (Date.parse(list[k].date) - Date.parse(lastDate)) / 864e5 > 365);
        out.push({ bank, date: list[k].date, day: addDays(list[k].date, NEWS_LAG[bank] || 0), dir, size, rate: list[k].rate, prev: isEcbSwitch ? 3.75 : list[k - 1].rate, turn: !!turn, regimeBreak: isEcbSwitch || undefined });
        lastDir = dir; lastDate = list[k].date;
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }

  // 一组事件的平均反应
  function groupReaction(s, items, hs = [5, 21, 63]) {
    const rows = items.map(it => ({ it, r: reaction(s, it.day) })).filter(x => x.r);
    const stat = {};
    for (const h of hs) stat[h] = summary(rows.map(x => x.r[h]).filter(x => x != null));
    return { rows, stat, n: rows.length };
  }

  window.GEPFx = {
    CURS, BANK_OF, HZ, cross, dailySeries, monthlySeries, firstAtOrAfter,
    sma, rsi, rsiZone, rollingStd, rollingVol, realizedVol, realizedVolSeries, makeCtx, trendAt, backtest,
    pctRank, pctAt, rangeAt, levels, lastCross, positionStats, summary, technicals, snapshot, symmetryCheck,
    rateBook, rateOn, rateLink, linkStats, gapLink, valueAt, alignGap, realRate,
    reaction, eventDay, rateEvents, groupReaction, addDays
  };
})();
