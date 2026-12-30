// 股票页的计算（window.GEPStocks）：K 线整理、各种技术指标、信号、信号的历史检验、技术评分
// 股票页（stocks.html）和首页卡片共用。只做计算，不碰页面。
// 所有数组都和 K 线一一对应；还算不出来的位置是 null。
(function () {
  "use strict";

  // ---------- K 线 ----------
  // data/stocks/daily/*.csv → { t: 日期, o, h, l, c, v, n }
  function parseCsv(text) {
    const lines = text.trim().split(/\r?\n/);
    lines.shift();
    const t = [], o = [], h = [], l = [], c = [], v = [];
    for (const ln of lines) {
      const a = ln.split(",");
      if (a.length < 5 || a[4] === "") continue;
      const cc = +a[4];
      t.push(a[0]); c.push(cc);
      o.push(a[1] === "" ? cc : +a[1]); h.push(a[2] === "" ? cc : +a[2]); l.push(a[3] === "" ? cc : +a[3]);
      v.push(a[5] ? +a[5] : 0);
    }
    return { t, o, h, l, c, v, n: t.length };
  }

  // 自然周（周一开始）的编号
  const weekKey = d => { const x = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); return Math.floor((x / 864e5 + 3) / 7); };
  // 周线 / 月线：同一周 / 同一个月的日 K 合成一根，日期用那一段的最后一个交易日
  function resample(b, tf) {
    if (tf === "D") return b;
    const key = tf === "M" ? (d => d.slice(0, 7)) : weekKey;
    const r = { t: [], o: [], h: [], l: [], c: [], v: [] };
    let cur = null;
    for (let i = 0; i < b.n; i++) {
      const k = key(b.t[i]);
      if (k !== cur) {
        cur = k;
        r.t.push(b.t[i]); r.o.push(b.o[i]); r.h.push(b.h[i]); r.l.push(b.l[i]); r.c.push(b.c[i]); r.v.push(b.v[i]);
      } else {
        const j = r.t.length - 1;
        r.t[j] = b.t[i]; r.h[j] = Math.max(r.h[j], b.h[i]); r.l[j] = Math.min(r.l[j], b.l[i]); r.c[j] = b.c[i]; r.v[j] += b.v[i];
      }
    }
    r.n = r.t.length;
    return r;
  }

  // 平均 K 线（Heikin-Ashi）：把每根 K 线和前一根平均一下，趋势更容易看
  function heikin(b) {
    const o = [], h = [], l = [], c = [];
    for (let i = 0; i < b.n; i++) {
      c[i] = (b.o[i] + b.h[i] + b.l[i] + b.c[i]) / 4;
      o[i] = i ? (o[i - 1] + c[i - 1]) / 2 : (b.o[0] + b.c[0]) / 2;
      h[i] = Math.max(b.h[i], o[i], c[i]);
      l[i] = Math.min(b.l[i], o[i], c[i]);
    }
    return { t: b.t, o, h, l, c, v: b.v, n: b.n };
  }

  // ---------- 基本运算 ----------
  const nulls = n => new Array(n).fill(null);
  // 简单移动平均（遇到 null 重新开始）
  function sma(a, n) {
    const out = nulls(a.length);
    let s = 0, cnt = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (x == null) { s = 0; cnt = 0; continue; }
      s += x; cnt++;
      if (cnt > n) { s -= a[i - n]; cnt = n; }
      if (cnt === n) out[i] = s / n;
    }
    return out;
  }
  // 指数移动平均；k = 2/(n+1)。wilder = true 时 k = 1/n（RSI、ATR 用的那种）
  function ema(a, n, wilder) {
    const out = nulls(a.length), k = wilder ? 1 / n : 2 / (n + 1);
    let prev = null, s = 0, cnt = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (x == null) { prev = null; s = 0; cnt = 0; continue; }
      if (prev == null) { s += x; cnt++; if (cnt === n) { prev = s / n; out[i] = prev; } }
      else { prev = x * k + prev * (1 - k); out[i] = prev; }
    }
    return out;
  }
  const rma = (a, n) => ema(a, n, true);
  // 最近 n 根里的最大 / 最小（窗口里有 null 就是 null）
  function rolling(a, n, fn) {
    const out = nulls(a.length);
    for (let i = n - 1; i < a.length; i++) {
      let m = null;
      for (let j = i - n + 1; j <= i; j++) { if (a[j] == null) { m = null; break; } m = m == null ? a[j] : fn(m, a[j]); }
      out[i] = m;
    }
    return out;
  }
  const highest = (a, n) => rolling(a, n, Math.max);
  const lowest = (a, n) => rolling(a, n, Math.min);
  function stdev(a, n) {
    const out = nulls(a.length);
    for (let i = n - 1; i < a.length; i++) {
      let s = 0, s2 = 0;
      for (let j = i - n + 1; j <= i; j++) { s += a[j]; s2 += a[j] * a[j]; }
      out[i] = Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
    }
    return out;
  }
  const sub = (a, b) => a.map((x, i) => x == null || b[i] == null ? null : x - b[i]);
  const sum = (a, n) => { const m = sma(a, n); return m.map(x => x == null ? null : x * n); };
  function trueRange(b) {
    return b.c.map((_, i) => i ? Math.max(b.h[i] - b.l[i], Math.abs(b.h[i] - b.c[i - 1]), Math.abs(b.l[i] - b.c[i - 1])) : b.h[i] - b.l[i]);
  }

  // ---------- 指标 ----------
  function boll(c, n = 20, k = 2) {
    const mid = sma(c, n), sd = stdev(c, n);
    return { mid, up: mid.map((m, i) => m == null ? null : m + k * sd[i]), lo: mid.map((m, i) => m == null ? null : m - k * sd[i]) };
  }
  function rsi(c, n = 14) {
    const out = nulls(c.length);
    let ag = 0, al = 0;
    for (let i = 1; i < c.length; i++) {
      const d = c[i] - c[i - 1], g = d > 0 ? d : 0, l = d < 0 ? -d : 0;
      if (i <= n) { ag += g; al += l; if (i < n) continue; ag /= n; al /= n; }
      else { ag = (ag * (n - 1) + g) / n; al = (al * (n - 1) + l) / n; }
      out[i] = al === 0 ? (ag === 0 ? 50 : 100) : 100 - 100 / (1 + ag / al);
    }
    return out;
  }
  // MACD：DIF = 12 日 EMA − 26 日 EMA，DEA = DIF 的 9 日 EMA，柱 = DIF − DEA
  function macd(c, f = 12, s = 26, g = 9) {
    const dif = sub(ema(c, f), ema(c, s)), dea = ema(dif, g);
    return { dif, dea, hist: sub(dif, dea) };
  }
  // KDJ（A 股常用）：RSV 是收盘价在最近 9 根高低之间的位置，K、D 是它的平滑，J = 3K − 2D
  function kdj(b, n = 9, m1 = 3, m2 = 3) {
    const hh = highest(b.h, n), ll = lowest(b.l, n);
    const K = nulls(b.n), D = nulls(b.n), J = nulls(b.n);
    let k = 50, d = 50;
    for (let i = n - 1; i < b.n; i++) {
      const rsv = hh[i] === ll[i] ? 50 : (b.c[i] - ll[i]) / (hh[i] - ll[i]) * 100;
      k = ((m1 - 1) * k + rsv) / m1; d = ((m2 - 1) * d + k) / m2;
      K[i] = k; D[i] = d; J[i] = 3 * k - 2 * d;
    }
    return { k: K, d: D, j: J };
  }
  // 随机指标（国际版，TradingView 默认 14,3,3）
  function stoch(b, n = 14, sk = 3, sd = 3) {
    const hh = highest(b.h, n), ll = lowest(b.l, n);
    const raw = b.c.map((x, i) => hh[i] == null ? null : hh[i] === ll[i] ? 50 : (x - ll[i]) / (hh[i] - ll[i]) * 100);
    const k = sma(raw, sk);
    return { k, d: sma(k, sd) };
  }
  function stochRsi(c, n = 14, sk = 3, sd = 3) {
    const r = rsi(c, n), hh = highest(r, n), ll = lowest(r, n);
    const raw = r.map((x, i) => hh[i] == null ? null : hh[i] === ll[i] ? 50 : (x - ll[i]) / (hh[i] - ll[i]) * 100);
    const k = sma(raw, sk);
    return { k, d: sma(k, sd) };
  }
  const atr = (b, n = 14) => rma(trueRange(b), n);
  function obv(b) {
    const out = [0];
    for (let i = 1; i < b.n; i++) out[i] = out[i - 1] + (b.c[i] > b.c[i - 1] ? b.v[i] : b.c[i] < b.c[i - 1] ? -b.v[i] : 0);
    return out;
  }
  function cci(b, n = 20) {
    const tp = b.c.map((c, i) => (b.h[i] + b.l[i] + c) / 3), m = sma(tp, n), out = nulls(b.n);
    for (let i = n - 1; i < b.n; i++) {
      let md = 0;
      for (let j = i - n + 1; j <= i; j++) md += Math.abs(tp[j] - m[i]);
      md /= n;
      out[i] = md === 0 ? 0 : (tp[i] - m[i]) / (0.015 * md);
    }
    return out;
  }
  function willr(b, n = 14) {
    const hh = highest(b.h, n), ll = lowest(b.l, n);
    return b.c.map((x, i) => hh[i] == null ? null : hh[i] === ll[i] ? -50 : (hh[i] - x) / (hh[i] - ll[i]) * -100);
  }
  // DMI / ADX：+DI、−DI 看多空哪边强，ADX 看趋势强不强（20 以上算有趋势）
  function dmi(b, n = 14) {
    const pdm = [0], mdm = [0];
    for (let i = 1; i < b.n; i++) {
      const up = b.h[i] - b.h[i - 1], dn = b.l[i - 1] - b.l[i];
      pdm[i] = up > dn && up > 0 ? up : 0; mdm[i] = dn > up && dn > 0 ? dn : 0;
    }
    const tr = rma(trueRange(b), n), p = rma(pdm, n), m = rma(mdm, n);
    const pdi = p.map((x, i) => x == null || !tr[i] ? null : 100 * x / tr[i]);
    const mdi = m.map((x, i) => x == null || !tr[i] ? null : 100 * x / tr[i]);
    const dx = pdi.map((x, i) => x == null || mdi[i] == null || x + mdi[i] === 0 ? null : 100 * Math.abs(x - mdi[i]) / (x + mdi[i]));
    return { pdi, mdi, adx: rma(dx, n) };
  }
  function mfi(b, n = 14) {
    const tp = b.c.map((c, i) => (b.h[i] + b.l[i] + c) / 3), out = nulls(b.n);
    for (let i = n; i < b.n; i++) {
      let pos = 0, neg = 0;
      for (let j = i - n + 1; j <= i; j++) { const f = tp[j] * b.v[j]; if (tp[j] > tp[j - 1]) pos += f; else if (tp[j] < tp[j - 1]) neg += f; }
      out[i] = neg === 0 ? (pos === 0 ? 50 : 100) : 100 - 100 / (1 + pos / neg);
    }
    return out;
  }
  const ao = b => { const md = b.h.map((h, i) => (h + b.l[i]) / 2); return sub(sma(md, 5), sma(md, 34)); };
  function uo(b, a = 7, m = 14, s = 28) {
    const bp = [], tr = [];
    for (let i = 0; i < b.n; i++) {
      const pc = i ? b.c[i - 1] : b.c[0];
      bp.push(b.c[i] - Math.min(b.l[i], pc)); tr.push(Math.max(b.h[i], pc) - Math.min(b.l[i], pc));
    }
    const A = (n) => { const x = sum(bp, n), y = sum(tr, n); return x.map((v, i) => v == null || !y[i] ? null : v / y[i]); };
    const r1 = A(a), r2 = A(m), r3 = A(s);
    return r1.map((v, i) => v == null || r2[i] == null || r3[i] == null ? null : 100 * (4 * v + 2 * r2[i] + r3[i]) / 7);
  }
  function vwma(b, n = 20) {
    const pv = sum(b.c.map((c, i) => c * b.v[i]), n), vv = sum(b.v, n);
    return pv.map((x, i) => x == null || !vv[i] ? null : x / vv[i]);
  }
  // 超级趋势（SuperTrend）：ATR 通道，价格收在通道外就翻转方向
  function supertrend(b, n = 10, mult = 3) {
    const a = atr(b, n), line = nulls(b.n), dir = nulls(b.n);
    let fub = null, flb = null, d = 1;
    for (let i = 0; i < b.n; i++) {
      if (a[i] == null) continue;
      const hl2 = (b.h[i] + b.l[i]) / 2, ub = hl2 + mult * a[i], lb = hl2 - mult * a[i];
      const pc = i ? b.c[i - 1] : b.c[i];
      fub = fub == null || ub < fub || pc > fub ? ub : fub;
      flb = flb == null || lb > flb || pc < flb ? lb : flb;
      if (d === 1 && b.c[i] < flb) d = -1; else if (d === -1 && b.c[i] > fub) d = 1;
      dir[i] = d; line[i] = d === 1 ? flb : fub;
    }
    return { line, dir };
  }
  // 抛物线转向（SAR）
  function psar(b, step = 0.02, max = 0.2) {
    const out = nulls(b.n), dir = nulls(b.n);
    if (b.n < 3) return { sar: out, dir };
    let up = b.c[1] >= b.c[0], sar = up ? b.l[0] : b.h[0], ep = up ? b.h[1] : b.l[1], af = step;
    for (let i = 1; i < b.n; i++) {
      sar = sar + af * (ep - sar);
      if (up) {
        sar = Math.min(sar, b.l[i - 1], i > 1 ? b.l[i - 2] : b.l[i - 1]);
        if (b.l[i] < sar) { up = false; sar = Math.max(ep, b.h[i], b.h[i - 1]); ep = b.l[i]; af = step; }
        else if (b.h[i] > ep) { ep = b.h[i]; af = Math.min(max, af + step); }
      } else {
        sar = Math.max(sar, b.h[i - 1], i > 1 ? b.h[i - 2] : b.h[i - 1]);
        if (b.h[i] > sar) { up = true; sar = Math.min(ep, b.l[i], b.l[i - 1]); ep = b.l[i]; af = step; }
        else if (b.l[i] < ep) { ep = b.l[i]; af = Math.min(max, af + step); }
      }
      out[i] = sar; dir[i] = up ? 1 : -1;
    }
    return { sar: out, dir };
  }
  // 一目均衡表：转换线、基准线、先行带 A / B（画在 26 根以后）、迟行线（收盘价画在 26 根以前）
  function ichimoku(b, t = 9, k = 26, s = 52) {
    const mid = n => { const hh = highest(b.h, n), ll = lowest(b.l, n); return hh.map((x, i) => x == null ? null : (x + ll[i]) / 2); };
    const tenkan = mid(t), kijun = mid(k), spanB = mid(s);
    const spanA = tenkan.map((x, i) => x == null || kijun[i] == null ? null : (x + kijun[i]) / 2);
    return { tenkan, kijun, spanA, spanB, shift: k };   // spanA[i]、spanB[i] 对应第 i + shift 根
  }
  function donchian(b, n = 20) { const up = highest(b.h, n), lo = lowest(b.l, n); return { up, lo, mid: up.map((x, i) => x == null ? null : (x + lo[i]) / 2) }; }
  // 锚定 VWAP：从某一根 K 线开始，按成交量加权的平均成本
  function anchoredVwap(b, from) {
    const out = nulls(b.n);
    let pv = 0, vv = 0;
    for (let i = Math.max(0, from); i < b.n; i++) {
      const tp = (b.h[i] + b.l[i] + b.c[i]) / 3, v = b.v[i] || 0;
      pv += tp * v; vv += v;
      out[i] = vv > 0 ? pv / vv : tp;
    }
    return out;
  }
  // 成交量分布（筹码分布的简化版）：把 i0..i1 每根 K 线的成交量平均摊到它的最高价和最低价之间
  function volumeProfile(b, i0, i1, bins = 30) {
    let lo = Infinity, hi = -Infinity, total = 0;
    for (let i = i0; i <= i1; i++) { lo = Math.min(lo, b.l[i]); hi = Math.max(hi, b.h[i]); }
    if (!(hi > lo)) return null;
    const size = (hi - lo) / bins, vol = new Array(bins).fill(0);
    for (let i = i0; i <= i1; i++) {
      const v = b.v[i]; if (!v) continue;
      const a = Math.min(bins - 1, Math.floor((b.l[i] - lo) / size)), z = Math.min(bins - 1, Math.floor((b.h[i] - lo) / size));
      for (let k = a; k <= z; k++) vol[k] += v / (z - a + 1);
      total += v;
    }
    if (!total) return null;
    let poc = 0; vol.forEach((v, k) => { if (v > vol[poc]) poc = k; });
    // 价值区：从成交最多的价位往两边扩，直到包含 70% 的成交量
    let a = poc, z = poc, acc = vol[poc];
    while (acc < total * 0.7 && (a > 0 || z < bins - 1)) {
      const down = a > 0 ? vol[a - 1] : -1, up = z < bins - 1 ? vol[z + 1] : -1;
      if (up >= down) acc += vol[++z]; else acc += vol[--a];
    }
    return { lo, hi, size, vol, poc, vaLo: lo + a * size, vaHi: lo + (z + 1) * size, pocPrice: lo + (poc + 0.5) * size, total };
  }
  // 斐波那契回撤：区间里最高和最低之间的 23.6%、38.2%、50%、61.8%、78.6%
  function fibonacci(b, i0, i1) {
    let iH = i0, iL = i0;
    for (let i = i0; i <= i1; i++) { if (b.h[i] > b.h[iH]) iH = i; if (b.l[i] < b.l[iL]) iL = i; }
    const hi = b.h[iH], lo = b.l[iL], upMove = iL < iH;     // 先低后高 = 上涨后的回撤
    const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].map(r => ({ r, price: upMove ? hi - (hi - lo) * r : lo + (hi - lo) * r }));
    return { hi, lo, iH, iL, upMove, levels };
  }

  // ---------- 转折点、支撑阻力、背离、九转 ----------
  // 前后各 k 根里最高（最低）的那根
  function pivots(b, k = 5) {
    const out = [];
    for (let i = k; i < b.n - k; i++) {
      let isH = true, isL = true;
      for (let j = i - k; j <= i + k; j++) {
        if (j === i) continue;
        if (b.h[j] > b.h[i]) isH = false;
        if (b.l[j] < b.l[i]) isL = false;
        if (!isH && !isL) break;
      }
      if (isH) out.push({ i, type: "H", v: b.h[i] });
      if (isL) out.push({ i, type: "L", v: b.l[i] });
    }
    return out;
  }
  // 支撑 / 阻力：最近 win 根里的转折点，相差 tol 以内的合成一个价位，转折次数越多越重要
  function levels(b, win = 250, k = 5, tol = 0.015) {
    const i1 = b.n - 1, i0 = Math.max(0, b.n - win), price = b.c[i1];
    const part = { t: b.t.slice(i0), h: b.h.slice(i0), l: b.l.slice(i0), c: b.c.slice(i0), n: b.n - i0 };
    const pts = pivots(part, k).map(p => ({ ...p, i: p.i + i0 })).sort((x, y) => x.v - y.v);
    const groups = [];
    for (const p of pts) {
      const g = groups[groups.length - 1];
      if (g && p.v / g.lo - 1 < tol) { g.pts.push(p); g.hi = p.v; } else groups.push({ lo: p.v, hi: p.v, pts: [p] });
    }
    const lv = groups.map(g => ({ price: g.pts.reduce((s, p) => s + p.v, 0) / g.pts.length, touches: g.pts.length, last: b.t[Math.max(...g.pts.map(p => p.i))] }));
    const res = lv.filter(x => x.price > price * 1.002).sort((x, y) => x.price - y.price).slice(0, 3);
    const sup = lv.filter(x => x.price < price * 0.998).sort((x, y) => y.price - x.price).slice(0, 3);
    let hi = -Infinity, lo = Infinity, iH = i1, iL = i1;
    for (let i = i0; i <= i1; i++) { if (b.h[i] > hi) { hi = b.h[i]; iH = i; } if (b.l[i] < lo) { lo = b.l[i]; iL = i; } }
    return { res, sup, price, hi, lo, hiDate: b.t[iH], loDate: b.t[iL], pos: hi > lo ? (price - lo) / (hi - lo) : 0.5 };
  }
  // 背离：价格创新低、指标却没创新低 = 底背离（看涨）；价格创新高、指标没创新高 = 顶背离（看跌）
  // 第二个转折点确认（k 根以后）那天算信号出现
  function divergences(b, osc, k = 5, minGap = 5, maxGap = 60) {
    const out = [], pv = pivots(b, k);
    const lows = pv.filter(p => p.type === "L"), highs = pv.filter(p => p.type === "H");
    for (let q = 1; q < lows.length; q++) {
      const p1 = lows[q - 1], p2 = lows[q], gap = p2.i - p1.i;
      if (gap < minGap || gap > maxGap || osc[p1.i] == null || osc[p2.i] == null) continue;
      if (b.l[p2.i] < b.l[p1.i] && osc[p2.i] > osc[p1.i]) out.push({ i: p2.i + k, dir: 1, from: p1.i, to: p2.i });
    }
    for (let q = 1; q < highs.length; q++) {
      const p1 = highs[q - 1], p2 = highs[q], gap = p2.i - p1.i;
      if (gap < minGap || gap > maxGap || osc[p1.i] == null || osc[p2.i] == null) continue;
      if (b.h[p2.i] > b.h[p1.i] && osc[p2.i] < osc[p1.i]) out.push({ i: p2.i + k, dir: -1, from: p1.i, to: p2.i });
    }
    return out.filter(x => x.i < b.n).sort((x, y) => x.i - y.i);
  }
  // 神奇九转（TD 序列的 Setup）：连续 9 根收盘价都低于 4 根以前 = 下跌九转（可能见底）；都高于 = 上涨九转（可能见顶）
  function tdSetup(c) {
    const up = new Array(c.length).fill(0), dn = new Array(c.length).fill(0);
    for (let i = 4; i < c.length; i++) {
      up[i] = c[i] > c[i - 4] ? up[i - 1] + 1 : 0;
      dn[i] = c[i] < c[i - 4] ? dn[i - 1] + 1 : 0;
    }
    return { up, dn };
  }

  // ---------- 信号 ----------
  const crossUp = (a, b, i) => a[i] != null && b[i] != null && a[i - 1] != null && b[i - 1] != null && a[i] > b[i] && a[i - 1] <= b[i - 1];
  const crossDn = (a, b, i) => crossUp(b, a, i);
  const lvl = (n, x) => new Array(n).fill(x);

  // 一次把信号要用的指标都算好（同一组 K 线只算一次）
  function context(b) {
    const ctx = { b };
    const lazy = (name, fn) => Object.defineProperty(ctx, name, { get() { const v = fn(); Object.defineProperty(ctx, name, { value: v }); return v; }, configurable: true });
    lazy("ma20", () => sma(b.c, 20)); lazy("ma50", () => sma(b.c, 50)); lazy("ma60", () => sma(b.c, 60));
    lazy("ma200", () => sma(b.c, 200)); lazy("ma250", () => sma(b.c, 250));
    lazy("macd", () => macd(b.c)); lazy("rsi", () => rsi(b.c)); lazy("kdj", () => kdj(b)); lazy("boll", () => boll(b.c));
    lazy("st", () => supertrend(b)); lazy("sar", () => psar(b)); lazy("ichi", () => ichimoku(b)); lazy("td", () => tdSetup(b.c));
    lazy("hh252", () => highest(b.h, 252)); lazy("ll252", () => lowest(b.l, 252));
    lazy("hh20", () => highest(b.h, 20)); lazy("ll20", () => lowest(b.l, 20)); lazy("v20", () => sma(b.v, 20));
    lazy("vol", () => b.v.some(x => x > 0));
    return ctx;
  }

  // 每种信号：id、名称、方向（1 看涨 / −1 看跌）、找出所有出现的位置
  const SIGNALS = [
    { id: "ma_gold", dir: 1, zh: "均线金叉", en: "Golden cross", note: ["50 日均线上穿 200 日均线", "50-day average crosses above the 200-day"],
      find: x => idx(x, i => crossUp(x.ma50, x.ma200, i)) },
    { id: "ma_dead", dir: -1, zh: "均线死叉", en: "Death cross", note: ["50 日均线下穿 200 日均线", "50-day average crosses below the 200-day"],
      find: x => idx(x, i => crossDn(x.ma50, x.ma200, i)) },
    { id: "ma200_up", dir: 1, zh: "站上 200 日线", en: "Back above 200-day", note: ["收盘价从下往上穿过 200 日均线", "close crosses above the 200-day average"],
      find: x => idx(x, i => crossUp(x.b.c, x.ma200, i)) },
    { id: "ma200_dn", dir: -1, zh: "跌破 200 日线", en: "Below 200-day", note: ["收盘价从上往下穿过 200 日均线", "close crosses below the 200-day average"],
      find: x => idx(x, i => crossDn(x.b.c, x.ma200, i)) },
    { id: "macd_gold", dir: 1, zh: "MACD 金叉", en: "MACD bullish cross", note: ["DIF 上穿 DEA", "MACD line crosses above signal"],
      find: x => idx(x, i => crossUp(x.macd.dif, x.macd.dea, i)) },
    { id: "macd_dead", dir: -1, zh: "MACD 死叉", en: "MACD bearish cross", note: ["DIF 下穿 DEA", "MACD line crosses below signal"],
      find: x => idx(x, i => crossDn(x.macd.dif, x.macd.dea, i)) },
    { id: "rsi_os", dir: 1, zh: "RSI 超卖回升", en: "RSI leaves oversold", note: ["RSI 从 30 以下回到 30 以上", "RSI rises back above 30"],
      find: x => idx(x, i => crossUp(x.rsi, lvl(x.b.n, 30), i)) },
    { id: "rsi_ob", dir: -1, zh: "RSI 超买回落", en: "RSI leaves overbought", note: ["RSI 从 70 以上回到 70 以下", "RSI falls back below 70"],
      find: x => idx(x, i => crossDn(x.rsi, lvl(x.b.n, 70), i)) },
    { id: "kdj_gold", dir: 1, zh: "KDJ 低位金叉", en: "KDJ low cross", note: ["K 在 20 以下上穿 D", "K crosses above D below 20"],
      find: x => idx(x, i => crossUp(x.kdj.k, x.kdj.d, i) && x.kdj.k[i - 1] < 20) },
    { id: "kdj_dead", dir: -1, zh: "KDJ 高位死叉", en: "KDJ high cross", note: ["K 在 80 以上下穿 D", "K crosses below D above 80"],
      find: x => idx(x, i => crossDn(x.kdj.k, x.kdj.d, i) && x.kdj.k[i - 1] > 80) },
    { id: "boll_lo", dir: 1, zh: "布林下轨反弹", en: "Back inside lower band", note: ["收盘价跌出下轨后回到带内", "close returns above the lower Bollinger band"],
      find: x => idx(x, i => crossUp(x.b.c, x.boll.lo, i)) },
    { id: "boll_up", dir: -1, zh: "布林上轨回落", en: "Back inside upper band", note: ["收盘价冲出上轨后回到带内", "close returns below the upper Bollinger band"],
      find: x => idx(x, i => crossDn(x.b.c, x.boll.up, i)) },
    { id: "high52", dir: 1, zh: "创一年新高", en: "New 52-week high", note: ["收盘价高过之前一年的最高价（20 根内只算第一次）", "close above the prior year's high (first in 20 bars)"],
      find: x => gapFilter(idx(x, i => x.hh252[i - 1] != null && x.b.c[i] > x.hh252[i - 1]), 20) },
    { id: "low52", dir: -1, zh: "创一年新低", en: "New 52-week low", note: ["收盘价低过之前一年的最低价（20 根内只算第一次）", "close below the prior year's low (first in 20 bars)"],
      find: x => gapFilter(idx(x, i => x.ll252[i - 1] != null && x.b.c[i] < x.ll252[i - 1]), 20) },
    { id: "vol_break", dir: 1, zh: "放量突破", en: "Breakout on volume", note: ["收盘价突破前 20 根最高价，成交量是平时 2 倍以上", "close above the prior 20-bar high on 2× average volume"],
      find: x => x.vol ? idx(x, i => x.hh20[i - 1] != null && x.b.c[i] > x.hh20[i - 1] && x.v20[i - 1] > 0 && x.b.v[i] > 2 * x.v20[i - 1]) : [] },
    { id: "vol_breakdown", dir: -1, zh: "放量跌破", en: "Breakdown on volume", note: ["收盘价跌破前 20 根最低价，成交量是平时 2 倍以上", "close below the prior 20-bar low on 2× average volume"],
      find: x => x.vol ? idx(x, i => x.ll20[i - 1] != null && x.b.c[i] < x.ll20[i - 1] && x.v20[i - 1] > 0 && x.b.v[i] > 2 * x.v20[i - 1]) : [] },
    { id: "st_up", dir: 1, zh: "超级趋势翻多", en: "SuperTrend turns up", note: ["SuperTrend（10, 3）由空翻多", "SuperTrend (10, 3) flips up"],
      find: x => idx(x, i => x.st.dir[i] === 1 && x.st.dir[i - 1] === -1) },
    { id: "st_dn", dir: -1, zh: "超级趋势翻空", en: "SuperTrend turns down", note: ["SuperTrend（10, 3）由多翻空", "SuperTrend (10, 3) flips down"],
      find: x => idx(x, i => x.st.dir[i] === -1 && x.st.dir[i - 1] === 1) },
    { id: "sar_up", dir: 1, zh: "SAR 翻多", en: "SAR turns up", note: ["抛物线转向点翻到价格下方", "Parabolic SAR flips below price"],
      find: x => idx(x, i => x.sar.dir[i] === 1 && x.sar.dir[i - 1] === -1) },
    { id: "sar_dn", dir: -1, zh: "SAR 翻空", en: "SAR turns down", note: ["抛物线转向点翻到价格上方", "Parabolic SAR flips above price"],
      find: x => idx(x, i => x.sar.dir[i] === -1 && x.sar.dir[i - 1] === 1) },
    { id: "ichi_up", dir: 1, zh: "向上穿过云带", en: "Above the cloud", note: ["一目均衡表：收盘价从云带下方或里面升到云带上方", "Ichimoku: close moves above the cloud"],
      find: x => idx(x, i => { const t = cloudTop(x, i), p = cloudTop(x, i - 1); return t != null && p != null && x.b.c[i] > t && x.b.c[i - 1] <= p; }) },
    { id: "ichi_dn", dir: -1, zh: "向下穿过云带", en: "Below the cloud", note: ["一目均衡表：收盘价从云带上方或里面跌到云带下方", "Ichimoku: close moves below the cloud"],
      find: x => idx(x, i => { const t = cloudBot(x, i), p = cloudBot(x, i - 1); return t != null && p != null && x.b.c[i] < t && x.b.c[i - 1] >= p; }) },
    { id: "td_buy", dir: 1, zh: "下跌九转", en: "TD buy setup 9", note: ["神奇九转：连续 9 根收盘价低于 4 根以前", "nine closes in a row below the close four bars earlier"],
      find: x => idx(x, i => x.td.dn[i] === 9) },
    { id: "td_sell", dir: -1, zh: "上涨九转", en: "TD sell setup 9", note: ["神奇九转：连续 9 根收盘价高于 4 根以前", "nine closes in a row above the close four bars earlier"],
      find: x => idx(x, i => x.td.up[i] === 9) },
    { id: "div_macd_bull", dir: 1, zh: "MACD 底背离", en: "MACD bullish divergence", note: ["价格创新低，MACD 柱没有创新低", "price makes a lower low, MACD histogram does not"],
      find: x => divergences(x.b, x.macd.hist).filter(d => d.dir === 1).map(d => d.i) },
    { id: "div_macd_bear", dir: -1, zh: "MACD 顶背离", en: "MACD bearish divergence", note: ["价格创新高，MACD 柱没有创新高", "price makes a higher high, MACD histogram does not"],
      find: x => divergences(x.b, x.macd.hist).filter(d => d.dir === -1).map(d => d.i) },
    { id: "div_rsi_bull", dir: 1, zh: "RSI 底背离", en: "RSI bullish divergence", note: ["价格创新低，RSI 没有创新低", "price makes a lower low, RSI does not"],
      find: x => divergences(x.b, x.rsi).filter(d => d.dir === 1).map(d => d.i) },
    { id: "div_rsi_bear", dir: -1, zh: "RSI 顶背离", en: "RSI bearish divergence", note: ["价格创新高，RSI 没有创新高", "price makes a higher high, RSI does not"],
      find: x => divergences(x.b, x.rsi).filter(d => d.dir === -1).map(d => d.i) }
  ];
  function idx(x, test) { const out = []; for (let i = 1; i < x.b.n; i++) if (test(i)) out.push(i); return out; }
  function gapFilter(list, gap) { const out = []; for (const i of list) if (!out.length || i - out[out.length - 1] > gap) out.push(i); return out; }
  function cloudTop(x, i) { const j = i - x.ichi.shift; if (j < 0) return null; const a = x.ichi.spanA[j], b = x.ichi.spanB[j]; return a == null || b == null ? null : Math.max(a, b); }
  function cloudBot(x, i) { const j = i - x.ichi.shift; if (j < 0) return null; const a = x.ichi.spanA[j], b = x.ichi.spanB[j]; return a == null || b == null ? null : Math.min(a, b); }

  // 每种信号出现以后，H 根 K 线后的涨跌，和“任意一天买入”比（同一只、同一段时间）
  function backtest(b, list, horizons) {
    const out = {};
    for (const H of horizons) {
      let n = 0, up = 0, s = 0, bn = 0, bup = 0, bs = 0;
      for (let i = 0; i + H < b.n; i++) { const r = b.c[i + H] / b.c[i] - 1; bn++; bs += r; if (r > 0) bup++; }
      let lastI = -Infinity;
      for (const i of list) {
        if (i + H >= b.n || i - lastI < 3) continue;    // 3 根以内重复出现的只算一次
        lastI = i;
        const r = b.c[i + H] / b.c[i] - 1; n++; s += r; if (r > 0) up++;
      }
      out[H] = { n, up: n ? up / n : null, mean: n ? s / n : null, baseUp: bn ? bup / bn : null, baseMean: bn ? bs / bn : null };
    }
    return out;
  }
  // 一个信号过去有没有用：看涨信号比平时更容易涨（看跌信号更容易跌）多少个百分点
  function edgeOf(st, dir) {
    if (!st || !st.n || st.up == null) return null;
    return dir > 0 ? st.up - st.baseUp : st.baseUp - st.up;
  }
  // 当前这组 K 线上所有信号：每种出现的位置、最近一次、历史检验
  function scanSignals(b, horizons) {
    const x = context(b);
    return SIGNALS.map(s => {
      const list = s.find(x);
      return { ...s, list, last: list.length ? list[list.length - 1] : null, bt: backtest(b, list, horizons) };
    });
  }

  // ---------- 技术评分（参照 TradingView 的 Technical Ratings） ----------
  // 均线类：收盘价在均线上方 +1、下方 −1（SMA / EMA 10、20、30、50、100、200，一目基准线，VWMA 20）
  // 震荡类：RSI、随机指标、CCI、ADX/DMI、动量震荡 AO、动量、MACD、随机 RSI、威廉指标、终极震荡 UO，各按常用规则投 +1 / 0 / −1
  // 评分 = （均线类平均 + 震荡类平均）/ 2，在 −1 到 1 之间
  function ratingSeries(b) {
    const c = b.c, n = b.n;
    const mas = [10, 20, 30, 50, 100, 200].flatMap(p => [sma(c, p), ema(c, p)]);
    const ich = ichimoku(b), vw = b.v.some(v => v > 0) ? vwma(b) : null;
    mas.push(ich.kijun); if (vw) mas.push(vw);
    const r = rsi(c), st = stoch(b), cc = cci(b), dm = dmi(b), a = ao(b), md = macd(c), sr = stochRsi(c), wr = willr(b), u = uo(b);
    const mom = c.map((x, i) => i >= 10 ? x - c[i - 10] : null);
    const ma = nulls(n), osc = nulls(n), all = nulls(n);
    for (let i = 1; i < n; i++) {
      let sv = 0, cnt = 0;
      for (const m of mas) if (m[i] != null) { sv += c[i] > m[i] ? 1 : c[i] < m[i] ? -1 : 0; cnt++; }
      const maR = cnt ? sv / cnt : null;
      const votes = [];
      const add = (cond, v) => { if (cond) votes.push(v); };
      add(r[i] != null && r[i - 1] != null, r[i] < 30 && r[i] > r[i - 1] ? 1 : r[i] > 70 && r[i] < r[i - 1] ? -1 : 0);
      add(st.k[i] != null && st.d[i] != null, st.k[i] < 20 && st.k[i] > st.d[i] ? 1 : st.k[i] > 80 && st.k[i] < st.d[i] ? -1 : 0);
      add(cc[i] != null && cc[i - 1] != null, cc[i] < -100 && cc[i] > cc[i - 1] ? 1 : cc[i] > 100 && cc[i] < cc[i - 1] ? -1 : 0);
      add(dm.adx[i] != null, dm.adx[i] > 20 && dm.pdi[i] > dm.mdi[i] ? 1 : dm.adx[i] > 20 && dm.pdi[i] < dm.mdi[i] ? -1 : 0);
      add(a[i] != null && a[i - 1] != null, a[i] > 0 && a[i] > a[i - 1] ? 1 : a[i] < 0 && a[i] < a[i - 1] ? -1 : 0);
      add(mom[i] != null && mom[i - 1] != null, mom[i] > mom[i - 1] ? 1 : mom[i] < mom[i - 1] ? -1 : 0);
      add(md.dif[i] != null && md.dea[i] != null, md.dif[i] > md.dea[i] ? 1 : md.dif[i] < md.dea[i] ? -1 : 0);
      add(sr.k[i] != null && sr.d[i] != null, sr.k[i] < 20 && sr.k[i] > sr.d[i] ? 1 : sr.k[i] > 80 && sr.k[i] < sr.d[i] ? -1 : 0);
      add(wr[i] != null && wr[i - 1] != null, wr[i] < -80 && wr[i] > wr[i - 1] ? 1 : wr[i] > -20 && wr[i] < wr[i - 1] ? -1 : 0);
      add(u[i] != null, u[i] > 70 ? 1 : u[i] < 30 ? -1 : 0);
      const oscR = votes.length >= 5 ? votes.reduce((s, v) => s + v, 0) / votes.length : null;
      ma[i] = maR; osc[i] = oscR;
      all[i] = maR != null && oscR != null ? (maR + oscR) / 2 : null;
    }
    return { ma, osc, all };
  }
  // 评分 → 五档
  const ratingLevel = v => v == null ? 0 : v >= 0.5 ? 2 : v >= 0.1 ? 1 : v > -0.1 ? 0 : v > -0.5 ? -1 : -2;
  // 评分过去准不准：每 step 根看一次，评分偏多（≥0.1）就当作看涨、偏空（≤−0.1）当作看跌，H 根以后对了没有
  // 和“照涨跌的常见比例去猜”比（猜涨的次数 × 上涨的比例 + 猜跌的次数 × 下跌的比例）
  function ratingBacktest(b, series, H, step = 5) {
    let calls = 0, hits = 0, ups = 0, upCalls = 0, total = 0, first = null, last = null;
    for (let i = 0; i + H < b.n; i += step) {
      const v = series[i];
      const r = b.c[i + H] / b.c[i] - 1;
      if (v == null) continue;
      total++; if (r > 0) ups++;
      const d = v >= 0.1 ? 1 : v <= -0.1 ? -1 : 0;
      if (!d) continue;
      calls++; if (d > 0) upCalls++;
      if ((r > 0 ? 1 : -1) === d) hits++;
      if (first == null) first = b.t[i]; last = b.t[i];
    }
    if (!calls || !total) return null;
    const pUp = ups / total, pc = upCalls / calls;
    return { calls, acc: hits / calls, base: pc * pUp + (1 - pc) * (1 - pUp), from: first, to: last, H };
  }

  // ---------- 只用收盘价的快速版（选股扫描、自选股、首页用 summary.json 里的 300 个收盘价） ----------
  function quick(closes) {
    const c = closes, n = c.length, i = n - 1;
    if (n < 30) return null;
    const pseudo = { t: c.map(() => ""), o: c, h: c, l: c, c, v: c.map(() => 0), n };
    const r = rsi(c), m = macd(c), b = boll(c), ma20 = sma(c, 20), ma60 = sma(c, 60), ma250 = sma(c, 250), td = tdSetup(c);
    const win = c.slice(-252), hi = Math.max(...win), lo = Math.min(...win);
    let cross = 0, crossAgo = null;
    for (let k = i; k > i - 5 && k > 0; k--) {
      if (crossUp(m.dif, m.dea, k)) { cross = 1; crossAgo = i - k; break; }
      if (crossDn(m.dif, m.dea, k)) { cross = -1; crossAgo = i - k; break; }
    }
    const rs = ratingSeries(pseudo).all[i];
    const ch = k => n > k ? c[i] / c[i - k] - 1 : null;
    return {
      price: c[i], ch1: ch(1), ch5: ch(5), ch20: ch(20), ch60: ch(60), ch250: ch(250),
      rsi: r[i], macdCross: cross, macdCrossAgo: crossAgo, macdUp: m.dif[i] != null && m.dif[i] > m.dea[i],
      pctB: b.up[i] != null && b.up[i] > b.lo[i] ? (c[i] - b.lo[i]) / (b.up[i] - b.lo[i]) : null,
      ma20: ma20[i], ma60: ma60[i], ma250: ma250[i], hi52: hi, lo52: lo, pos52: hi > lo ? (c[i] - lo) / (hi - lo) : 0.5,
      newHigh: c[i] >= hi, newLow: c[i] <= lo, tdUp: td.up[i], tdDn: td.dn[i], rating: rs
    };
  }

  window.GEPStocks = {
    parseCsv, resample, heikin, sma, ema, rma, highest, lowest, stdev, boll, rsi, macd, kdj, stoch, stochRsi, atr, obv, cci, willr, dmi, mfi, ao, uo, vwma,
    supertrend, psar, ichimoku, donchian, anchoredVwap, volumeProfile, fibonacci, pivots, levels, divergences, tdSetup,
    SIGNALS, context, scanSignals, backtest, edgeOf, ratingSeries, ratingLevel, ratingBacktest, quick
  };
})();
