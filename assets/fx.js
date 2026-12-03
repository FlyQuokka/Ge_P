// 汇率分析（汇率页 fx.html 用，首页卡片也用它的 dailySeries）。放置位置：仓库里的 assets/fx.js → window.GEPFx
//
// 数据（页面读进来后交给这里）：
//   data/commodities/fx_daily.csv   每日：1 美元兑多少澳元 / 人民币 / 欧元（欧洲央行，1999 起；人民币 2005-04 起）
//   data/commodities/fx_monthly.csv 月平均（BIS，1957 起）
//   data/fx/policy_rates.csv        四家央行政策利率的每次变动（BIS）
//   data/fx/calendar.json           接下来的议息日期
//   data/longrun/events.json + data/fx/events.json   历史大事件（带 fx 类别的才用）
//
// 这里只有计算，没有网页上的文字。所有“交易日”都是欧洲央行有报价的工作日（一年约 255 个）。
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
  function rsi(v, n = 14) {   // 相对强弱指数（Wilder 算法）
    const out = new Array(v.length).fill(null);
    let g = 0, l = 0;
    for (let i = 1; i < v.length; i++) {
      const ch = v[i] - v[i - 1], up = Math.max(ch, 0), dn = Math.max(-ch, 0);
      if (i <= n) { g += up / n; l += dn / n; if (i === n) out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); continue; }
      g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n;
      out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    }
    return out;
  }

  // 一对货币的所有指标，算一次反复用
  function makeCtx(s) {
    const v = s.v;
    const ma = {}; for (const n of [20, 50, 60, 200, 250]) ma[n] = sma(v, n);
    const ctx = { s, v, n: v.length, ma, vol: rollingVol(v, 250), rsi: rsi(v, 14), sd20: rollingStd(v, 20), _pct: {} };
    return ctx;
  }

  // ---------- 趋势 ----------
  // 三项各投一票：价格在均线上方 / 下方、均线往上 / 往下、这段时间涨跌够不够大（和平时的波动比）
  function trendAt(ctx, i, h) {
    const H = HZ[h], v = ctx.v, ma = ctx.ma[H.ma];
    if (i < H.ret || i - H.lag < 0 || ma[i] == null || ma[i - H.lag] == null) return null;
    const sig = ctx.vol[i];
    if (!sig) return null;
    const dev = Math.log(v[i] / ma[i]), zDev = dev / (sig * Math.sqrt(H.lag));
    const zSlope = Math.log(ma[i] / ma[i - H.lag]) / (sig * Math.sqrt(H.lag));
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
  // 现在的汇率在最近 win 个交易日里排第几（0 = 最低，1 = 最高）
  function pctAt(ctx, i, win) {
    const key = win + ":" + i;
    if (ctx._pct[key] != null) return ctx._pct[key];
    const v = ctx.v, lo = Math.max(0, i - win + 1);
    let below = 0, eq = 0;
    for (let j = lo; j <= i; j++) { if (v[j] < v[i]) below++; else if (v[j] === v[i]) eq++; }
    const n = i - lo + 1;
    return (ctx._pct[key] = n > 1 ? (below + (eq - 1) / 2) / (n - 1) : 0.5);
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
    if (xs.length < 12) return null;
    const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, y) => s + y, 0) / ys.length;
    let sxy = 0, sxx = 0, syy = 0, same = 0, moved = 0;
    xs.forEach((x, k) => {
      sxy += (x - mx) * (ys[k] - my); sxx += (x - mx) ** 2; syy += (ys[k] - my) ** 2;
      if (Math.abs(x) >= 0.1) { moved++; if (Math.sign(x) === Math.sign(ys[k])) same++; }
    });
    return { corr: sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0, n: xs.length, moved, same: moved ? same / moved : null, from: ctx.s.d[span], span };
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
        const size = list[k].rate - list[k - 1].rate;
        if (Math.abs(size) < 0.01) continue;
        const dir = Math.sign(size);
        const turn = lastDir !== 0 && dir !== lastDir || (lastDate && (Date.parse(list[k].date) - Date.parse(lastDate)) / 864e5 > 365);
        out.push({ bank, date: list[k].date, day: addDays(list[k].date, NEWS_LAG[bank] || 0), dir, size, rate: list[k].rate, prev: list[k - 1].rate, turn: !!turn });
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
    sma, rsi, rollingStd, rollingVol, makeCtx, trendAt, backtest,
    pctAt, rangeAt, levels, lastCross, positionStats, summary,
    rateBook, rateOn, rateLink, reaction, eventDay, rateEvents, groupReaction, addDays
  };
})();
