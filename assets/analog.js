// 走势对比（历史相似走势）的计算：window.GEPAnalog。放置位置：仓库里的 assets/analog.js，compare.html 用它。
//
// 思路：选一段走势（某只指数或股票的一段时间），在历史里找形状最像的时期，看那些时期“之后”怎么走。
//   1. 每条价格序列先变成“每天一个点”的对数价格（周收盘之间按直线补齐），这样任何一段都能很快取样。
//   2. 每一段都取 61 个等距的点：比“形状”（对数价格的相关系数）和“节奏”（分成 10 小段，每小段涨跌的相关系数）。
//      相似度 = 0.7 × 形状 + 0.3 × 节奏（都是 −1 到 1，显示成百分比）。
//   3. 时间伸缩：历史上同样的走势可能走得快一点或慢一点，所以也比 0.67 到 1.5 倍长的时段（缩放到同样 61 个点）。
//   4. 大中小周期：除了这一段本身（小），也比往前 2 倍（中）和 4 倍（大）长的走势，三个按 0.5 / 0.3 / 0.2 加权。
//   5. 同一个历史时期只留最像的一段（不同市场同一时期也算同一件事），免得一件事算好几次。
//   6. 之后怎么走：每一段相似时期之后真实的涨跌（按同样的时间伸缩），合起来看中位数、范围和上涨的比例，
//      再和“平时”（同一批历史里随便哪一天之后的涨跌）比。上涨比例给 90% 的可信范围（Wilson 区间）。
//   7. 随机对照：把历史换成同样长度、同样涨跌幅度的随机走势，看最像的能有多像——说明“很像”本身有多少是巧合。
//   8. 检验：在这只自己的历史里每隔一段时间假装站在那一天，只用那天以前的数据找相似时期、判断之后的涨跌，再和真实结果对比。
//      页面给了 opt.cycleOf（利率周期：降息 / 加息 / 不变）时，同时检验“只用利率周期相同的相似时期”判断得准不准。
// 相似度只用历史价格；利率只在页面上作背景对照和检验，不算进相似度。不是预测，更不是投资建议。
//
// 两种序列（2026-12-21 加入，给房价、国债、利率、黄金原油汇率用）：
//   mode "log"（默认）：价格、指数。存对数价格，“之后”是涨跌幅（exp(差) − 1）。
//   mode "level"：利率、收益率、利差、房贷利率（可以是 0 或负数）。存原来的数，“之后”是变化了多少个百分点（差）。
//   info.minPts：一段里至少要几个真实数据点（默认 20；月度、季度数据可以用 12）。
//   明确传了 info.mode 的序列，用自己的数据间隔（info.step）算平均涨跌和波动、取样、做随机对照；
//   股票页原有的序列不传 mode，算法和以前一模一样（包括标普 500 扣除通胀那条月度序列）。

(function () {
  "use strict";
  const DAY = 86400000;
  const N = 61, NSEG = 10, SEGW = 6;       // 每段取 61 个点，分成 10 小段
  const NF = 41;                           // “之后”取 41 个点（第 0 个是起点）
  const MINPTS = 20;                       // 一段里至少要有 20 个真实数据点（周线或月线）
  const W_SHAPE = 0.7, W_RHYTHM = 0.3;
  const W_LEVEL = { 1: 0.5, 2: 0.3, 4: 0.2 };

  const dayOf = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +(iso.slice(8, 10) || 1)) / DAY);
  const isoOf = d => new Date(Math.round(d) * DAY).toISOString().slice(0, 10);

  // ------------------------------------------------------------
  //  序列：points = [[day, close], ...]（按日期排好）→ 每天一个点的对数价格
  // ------------------------------------------------------------
  //  info.dense：从这一天起数据是 info.step 天一个点（默认 7，周线）；之前是 info.pre 天一个点（默认 30.4，月线）
  function makeSeries(id, points, info) {
    const level = !!info && info.mode === "level";
    const pts = points.filter(p => level ? Number.isFinite(p[1]) : p[1] > 0 && isFinite(p[1]));
    const tf = level ? v => v : Math.log;
    const d0 = pts[0][0], last = pts[pts.length - 1][0], n = last - d0 + 1;
    const g = new Float32Array(n);
    for (let i = 0; i < pts.length - 1; i++) {
      const [da, ca] = pts[i], [db, cb] = pts[i + 1], la = tf(ca), lb = tf(cb);
      for (let d = da; d < db; d++) g[d - d0] = la + (lb - la) * (d - da) / (db - da);
    }
    g[n - 1] = tf(pts[pts.length - 1][1]);
    const o = Object.assign({ dense: d0, step: 7, pre: 30.4, mode: "log", minPts: MINPTS }, info || {});
    // 用自己的数据间隔（只给明确传了 mode 的序列）；股票页原有的序列仍按每周（7 天）
    const own = !!info && info.mode != null && (level || o.step > 7);
    const ms = own ? Math.max(7, Math.round(o.step)) : 7;
    // 每个间隔涨跌（level：变化）的平均和标准差（随机对照用）
    let s = 0, s2 = 0, k = 0;
    for (let d = Math.max(d0, o.dense) + ms; d <= last; d += ms) { const r = g[d - d0] - g[d - ms - d0]; s += r; s2 += r * r; k++; }
    const mu = k ? s / k : 0, sd = k > 1 ? Math.sqrt(Math.max(0, s2 / k - mu * mu)) : 0.02;
    return Object.assign(o, { id, d0, last, n, g, mu, sd, ms, own });
  }
  // 两个点之间的变化：level = 差（百分点），log = 涨跌幅
  const diffOf = (ser, y1, y0) => ser.mode === "level" ? y1 - y0 : Math.exp(y1 - y0) - 1;

  // 这一段 [s, e] 里大概有几个真实的数据点
  function nativePts(ser, s, e) {
    if (s >= ser.dense) return (e - s) / ser.step;
    if (e <= ser.dense) return (e - s) / ser.pre;
    return (ser.dense - s) / ser.pre + (e - ser.dense) / ser.step;
  }
  function inRange(ser, s, e) { return s >= ser.d0 && e <= ser.last; }
  function at(ser, d) {           // 第 d 天的对数价格（d 可以不是整数）
    const x = d - ser.d0, i = Math.floor(x);
    if (i >= ser.n - 1) return ser.g[ser.n - 1];
    if (i < 0) return ser.g[0];
    const f = x - i;
    return f ? ser.g[i] * (1 - f) + ser.g[i + 1] * f : ser.g[i];
  }

  // 一段 [e − L, e] 的特征：标准化的形状（61 个点）和标准化的 10 小段涨跌；写进 out（Float32Array(N + NSEG)），返回振幅或 −1
  const tmp = new Float64Array(N);
  function feat(ser, e, L, out) {
    const s = e - L, st = L / (N - 1);
    let sum = 0, mn = Infinity, mx = -Infinity;
    for (let i = 0; i < N; i++) {
      const v = at(ser, s + i * st);
      tmp[i] = v; sum += v; if (v < mn) mn = v; if (v > mx) mx = v;
    }
    const mean = sum / N;
    let ss = 0;
    for (let i = 0; i < N; i++) { const d = tmp[i] - mean; ss += d * d; }
    const sd = Math.sqrt(ss / N);
    if (sd < 1e-6) return -1;
    for (let i = 0; i < N; i++) out[i] = (tmp[i] - mean) / sd;
    let sm = 0;
    for (let k = 0; k < NSEG; k++) { const r = tmp[(k + 1) * SEGW] - tmp[k * SEGW]; out[N + k] = r; sm += r; }
    sm /= NSEG;
    let sv = 0;
    for (let k = 0; k < NSEG; k++) { const d = out[N + k] - sm; sv += d * d; }
    sv = Math.sqrt(sv / NSEG) || 1e-9;
    for (let k = 0; k < NSEG; k++) out[N + k] = (out[N + k] - sm) / sv;
    return mx - mn;
  }
  function sim(a, b) {
    let d1 = 0, d2 = 0;
    for (let i = 0; i < N; i++) d1 += a[i] * b[i];
    for (let k = N; k < N + NSEG; k++) d2 += a[k] * b[k];
    return W_SHAPE * d1 / N + W_RHYTHM * d2 / NSEG;
  }
  // 10 小段里涨跌方向相同的有几段
  function dirAgree(serA, eA, LA, serB, eB, LB) {
    let c = 0;
    for (let k = 0; k < NSEG; k++) {
      const ra = at(serA, eA - LA + (k + 1) * LA / NSEG) - at(serA, eA - LA + k * LA / NSEG);
      const rb = at(serB, eB - LB + (k + 1) * LB / NSEG) - at(serB, eB - LB + k * LB / NSEG);
      if ((ra >= 0) === (rb >= 0)) c++;
    }
    return c;
  }

  // 目标的特征（各周期一份）
  function targetFeat(ser, a, b, multi, lvMax) {
    const L = b - a, lv = {}, amp = {};
    for (const m of multi ? [1, 2, 4] : [1]) {
      if (lvMax && m > lvMax) continue;
      const eps = ser.step > 7 ? 0.05 : 0;
      if (!inRange(ser, b - m * L, b) || nativePts(ser, b - m * L, b) + eps < (ser.minPts || MINPTS)) continue;
      const f = new Float32Array(N + NSEG), am = feat(ser, b, m * L, f);
      if (am < 0) continue;
      lv[m] = f; amp[m] = am;
    }
    return lv[1] ? { L, lv, amp, levels: Object.keys(lv).map(Number) } : null;
  }

  // ------------------------------------------------------------
  //  在一批序列里找最像的段
  //  opt: { scales, multi, amp, before, a, b, H, K, stepDiv }
  // ------------------------------------------------------------
  function scan(T, pool, opt, onCand) {
    const { lv, amp: tAmp, levels, L: W } = T;
    const f = {}; for (const m of levels) f[m] = new Float32Array(N + NSEG);
    const wsum = levels.reduce((s, m) => s + W_LEVEL[m], 0);
    let count = 0;
    for (let si = 0; si < pool.length; si++) {
      const ser = pool[si];
      for (const sc of opt.scales) {
        const L = W * sc, ctx = L * Math.max(...levels);
        // 取样间隔：至少一个数据间隔（季度数据不必每 7 天取一次）；股票页原有的序列 ms = 7，和以前一样
        const step = Math.max(ser.ms || 7, L / (opt.stepDiv || 50));
        const minPts = ser.minPts || MINPTS;
        let eMax = ser.last;
        if (opt.endMax != null) eMax = Math.min(eMax, opt.endMax);
        for (let e = ser.d0 + ctx; e <= eMax; e += step) {
          // 不能和目标那一段在时间上重叠（同一时期的其他市场也不算“历史”）
          if (!opt.before && e > opt.a && e - L < opt.b) continue;
          const eps = ser.step > 7 ? 0.05 : 0;
          if (nativePts(ser, e - L, e) + eps < minPts) continue;
          let score = 0, ok = true, r = {};
          for (const m of levels) {
            const am = feat(ser, e, L * m, f[m]);
            if (am < 0) { ok = false; break; }
            r[m] = sim(lv[m], f[m]);
            // 振幅都大于 0（feat 已经跳过了几乎不动的段，包括利率长期不变的时期）
            if (m === 1 && opt.amp) r.ampF = am > 0 && tAmp[1] > 0 ? Math.sqrt(Math.exp(-0.8 * Math.abs(Math.log(am / tAmp[1])))) : 0;
          }
          if (!ok) continue;
          for (const m of levels) score += W_LEVEL[m] * r[m];
          score /= wsum;
          if (opt.amp) score = (score + 1) * r.ampF - 1;
          count++;
          onCand(score, si, e, sc, r);
        }
      }
    }
    return count;
  }

  // 收集最好的一批（分数门槛随着候选变多自动提高，免得占太多内存）
  function collector() {
    let arr = [], thr = -Infinity;
    return {
      add(score, si, e, sc, r) {
        if (score < thr) return;
        arr.push({ score, si, e, sc, r });
        if (arr.length > 30000) { arr.sort((x, y) => y.score - x.score); arr.length = 6000; thr = arr[arr.length - 1].score; }
      },
      sorted() { return arr.sort((x, y) => y.score - x.score); }
    };
  }

  // 同一时期只留最像的一段：和已选的任何一段在时间上重叠超过一半就跳过
  function pickDistinct(sorted, W, K) {
    const out = [];
    for (const c of sorted) {
      const L = W * c.sc, s = c.e - L;
      if (out.some(o => { const ov = Math.min(o.e, c.e) - Math.max(o.e - o.L, s); return ov > 0.5 * Math.min(o.L, L); })) continue;
      out.push(Object.assign({}, c, { L }));
      if (out.length >= K) break;
    }
    return out;
  }

  // 之后 H 天（按时间伸缩）的涨跌路径：NF 个点，超过能用的数据（cut）就是 NaN
  function future(ser, e, len, cut) {
    const out = new Float32Array(NF), y0 = at(ser, e), lim = Math.min(ser.last, cut == null ? Infinity : cut);
    for (let j = 0; j < NF; j++) {
      const d = e + len * j / (NF - 1);
      out[j] = d <= lim + 0.5 ? diffOf(ser, at(ser, d), y0) : NaN;
    }
    return out;
  }

  const quant = (xs, q) => {
    if (!xs.length) return null;
    const s = xs.slice().sort((a, b) => a - b), p = (s.length - 1) * q, i = Math.floor(p);
    return i + 1 < s.length ? s[i] + (s[i + 1] - s[i]) * (p - i) : s[i];
  };
  // 上涨比例的 90% 可信范围（Wilson 区间）
  function wilson(k, n, z = 1.645) {
    if (!n) return [0, 1];
    const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), w = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
    return [(c - w) / d, (c + w) / d];
  }

  // 平时：同一批序列里随便哪一天之后 H 天的涨跌（遵守同样的“只用之前的数据”规则）
  function baseRate(pool, H, endMax, cut) {
    const rs = [];
    for (const ser of pool) {
      const lim = Math.min(ser.last, cut == null ? Infinity : cut), step = Math.max(ser.ms || 7, H / 25);
      const from = ser.d0;
      for (let e = from; e + H <= lim && (endMax == null || e <= endMax); e += step) rs.push(diffOf(ser, at(ser, e + H), at(ser, e)));
    }
    if (rs.length < 20) return null;
    return { n: rs.length, up: rs.filter(r => r > 0).length / rs.length, med: quant(rs, 0.5), q25: quant(rs, 0.25), q75: quant(rs, 0.75) };
  }

  function search(tSer, a, b, pool, opt) {
    const T = targetFeat(tSer, a, b, opt.multi);
    if (!T) return null;
    const before = opt.before !== false;
    const H = opt.H, K = opt.K || 10;
    const o = Object.assign({}, opt, { a, b, before, endMax: before ? a : null });
    const col = collector();
    const count = scan(T, pool, o, col.add);
    const picked = pickDistinct(col.sorted(), T.L, K);
    const cut = before ? b : null;
    const matches = picked.map(c => {
      const ser = pool[c.si], fut = future(ser, c.e, H * c.sc, cut);
      const done = !isNaN(fut[NF - 1]);
      return {
        ser, id: ser.id, e: c.e, s: c.e - c.L, L: c.L, sc: c.sc, score: c.score,
        lv: { 1: c.r[1], 2: c.r[2], 4: c.r[4] },
        dir: dirAgree(tSer, b, T.L, ser, c.e, c.L),
        ret: diffOf(ser, at(ser, c.e), at(ser, c.e - c.L)),
        fut, done, fret: done ? fut[NF - 1] : null
      };
    });
    // 之后的分布（每个点用还有数据的那几段）
    const fan = { q10: [], q25: [], q50: [], q75: [], q90: [], n: [] };
    for (let j = 0; j < NF; j++) {
      const xs = matches.map(m => m.fut[j]).filter(v => !isNaN(v));
      for (const [k, q] of [["q10", 0.1], ["q25", 0.25], ["q50", 0.5], ["q75", 0.75], ["q90", 0.9]]) fan[k].push(xs.length >= 3 ? quant(xs, q) : null);
      fan.n.push(xs.length);
    }
    const fin = matches.filter(m => m.done).map(m => m.fret);
    const up = fin.filter(r => r > 0).length;
    const stats = fin.length ? {
      n: fin.length, up, upShare: up / fin.length, ci: wilson(up, fin.length),
      med: quant(fin, 0.5), q25: quant(fin, 0.25), q75: quant(fin, 0.75), best: Math.max(...fin), worst: Math.min(...fin)
    } : { n: 0 };
    const base = baseRate(pool, H, before ? a : null, cut);
    const actual = tSer.last > b ? future(tSer, b, H, null) : null;
    return { T, W: T.L, H, a, b, levels: T.levels, count, matches, fan, stats, base, actual };
  }

  // ------------------------------------------------------------
  //  随机对照：同样长度、同样平均涨跌和波动的随机走势里，最像的一段和第 K 像的有多像
  // ------------------------------------------------------------
  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function randomBaseline(tSer, a, b, pool, opt, reps = 2) {
    const T = targetFeat(tSer, a, b, opt.multi);
    if (!T) return null;
    const best = [], kth = [], K = opt.K || 10;
    for (let r = 0; r < reps; r++) {
      const rand = rng(12345 + r * 7919);
      const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
      const fake = pool.map(ser => {
        const pts = [];
        const dense = Math.min(ser.last, Math.max(ser.d0, ser.dense));
        if (!ser.own) {
          let c = 100;
          if (ser.d0 < dense) {
            const S0 = Math.max(7, Math.round(ser.pre || 30.4)), ratio = S0 / 7;
            for (let d = ser.d0; d < dense; d += S0) { pts.push([d, c]); c *= Math.exp(ser.mu * ratio + ser.sd * Math.sqrt(ratio) * gauss()); }
          }
          for (let d = dense; d <= ser.last; d += 7) { pts.push([d, c]); c *= Math.exp(ser.mu + ser.sd * gauss()); }
          return pts.length > 30 ? makeSeries(ser.id, pts, { dense, pre: ser.pre }) : null;
        }
        // 明确传了 mode 的序列：按自己的数据间隔；level 是从 0 开始逐步加减（利率可以变成负数），log 是逐步乘
        const S = Math.max(7, Math.round(ser.step)), lv = ser.mode === "level";
        let c = lv ? 0 : 100;
        if (ser.d0 < dense) {
          const S0 = Math.max(7, Math.round(ser.pre || S)), ratio = S0 / S;
          for (let d = ser.d0; d < dense; d += S0) {
            pts.push([d, c]);
            if (lv) c += ser.mu * ratio + ser.sd * Math.sqrt(ratio) * gauss();
            else c *= Math.exp(ser.mu * ratio + ser.sd * Math.sqrt(ratio) * gauss());
          }
        }
        for (let d = dense; d <= ser.last; d += S) {
          pts.push([d, c]);
          if (lv) c += ser.mu + ser.sd * gauss(); else c *= Math.exp(ser.mu + ser.sd * gauss());
        }
        return pts.length >= (ser.minPts || MINPTS) + 2 ? makeSeries(ser.id, pts, { mode: ser.mode, step: S, dense, pre: ser.pre, minPts: ser.minPts }) : null;
      }).filter(Boolean);
      const col = collector();
      scan(T, fake, Object.assign({}, opt, { before: false, endMax: null, a: Infinity, b: -Infinity }), col.add);   // 随机走势不用避开目标那一段
      const picked = pickDistinct(col.sorted(), T.L, K);
      if (picked.length) { best.push(picked[0].score); kth.push(picked[picked.length - 1].score); }
    }
    if (!best.length) return null;
    const avg = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
    return { best: avg(best), kth: avg(kth) };
  }

  // ------------------------------------------------------------
  //  检验：在 tSer 自己的历史里每隔一段时间做一次（只用那天以前的数据），看判断的涨跌对不对
  //  一次一次算，算完一次让浏览器喘口气；onProgress(done, total)
  // ------------------------------------------------------------
  function walkForward(tSer, W, pool, opt, onProgress) {
    const H = opt.H;
    // 和正式对比用同样的大中小周期（opt.lvMax：目标那一段实际用到的最大一级）；前面要有这么长的数据。找不到 5 段相似的那几次不算
    const lvMax = opt.multi ? (opt.lvMax || 4) : 1;
    const first = tSer.d0 + W * lvMax + 30;
    const lastT = tSer.last - H;
    if (lastT <= first) return Promise.resolve(null);
    let step = Math.max(30, H / 2);
    while ((lastT - first) / step > 150) step *= 1.25;
    const ends = [];
    for (let e = lastT; e >= first; e -= step) ends.unshift(Math.round(e));
    const o = Object.assign({}, opt, { stepDiv: 25, scales: opt.scales.length > 3 ? [0.8, 1, 1.25] : opt.scales });
    const rows = [];
    return new Promise(resolve => {
      let i = 0;
      const next = () => {
        const t0 = performance.now();
        while (i < ends.length && performance.now() - t0 < 40) {
          const b = ends[i++], a = b - W;
          const T = targetFeat(tSer, a, b, o.multi, lvMax);
          if (T && T.levels.length === (opt.multi ? [1, 2, 4].filter(m => m <= lvMax).length : 1)) {
            const col = collector();
            scan(T, pool, Object.assign({}, o, { a, b, before: true, endMax: a }), col.add);
            const picked = pickDistinct(col.sorted(), T.L, o.K || 10);
            const fp = picked.map(c => { const ser = pool[c.si], f = future(ser, c.e, H * c.sc, b); return { id: ser.id, e: c.e, r: f[NF - 1] }; }).filter(x => !isNaN(x.r));
            const fr = fp.map(x => x.r);
            if (fr.length >= 5) {
              const upShare = fr.filter(r => r > 0).length / fr.length, med = quant(fr, 0.5);
              const actual = diffOf(tSer, at(tSer, b + H), at(tSer, b));
              const row = { b, upShare, med, actual, sim: picked[0].score };
              // 利率周期（页面给了 cycleOf 才算）：只看和这一天利率周期相同的相似时期，至少 3 段才判断
              const g = opt.cycleOf ? opt.cycleOf(tSer.id, b) : null;
              if (g) {
                const same = fp.filter(x => opt.cycleOf(x.id, x.e) === g);
                if (same.length >= 3) row.sameUp = same.filter(x => x.r > 0).length / same.length;
              }
              rows.push(row);
            }
          }
        }
        if (onProgress) onProgress(i, ends.length);
        if (i < ends.length) setTimeout(next, 0);
        else resolve(summarizeWF(rows));
      };
      next();
    });
  }
  function summarizeWF(rows) {
    if (rows.length < 10) return { n: rows.length, rows };
    const n = rows.length;
    const callUp = rows.filter(r => r.upShare > 0.5), callDn = rows.filter(r => r.upShare < 0.5);
    const hits = rows.filter(r => (r.upShare > 0.5 && r.actual > 0) || (r.upShare < 0.5 && r.actual <= 0)).length;
    const decided = callUp.length + callDn.length;
    // 一直猜同一个方向的准确率，用同样那几次（一半涨一半跌、没法判断的那几次不算）
    const dec = rows.filter(r => r.upShare !== 0.5);
    const actualUp = dec.length ? dec.filter(r => r.actual > 0).length / dec.length : 0.5;
    const avg = xs => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
    // 判断的中位数和真实涨跌的相关系数
    const mx = avg(rows.map(r => r.med)), my = avg(rows.map(r => r.actual));
    let sxy = 0, sxx = 0, syy = 0;
    for (const r of rows) { sxy += (r.med - mx) * (r.actual - my); sxx += (r.med - mx) ** 2; syy += (r.actual - my) ** 2; }
    // 只用利率周期相同的相似时期判断：和“用全部相似时期”“一直猜同一个方向”比，用同样那几次
    const rr = rows.filter(r => r.sameUp != null && r.sameUp !== 0.5 && r.upShare !== 0.5);
    let rate = null;
    if (rr.length) {
      const up = rr.filter(r => r.actual > 0).length / rr.length;
      rate = {
        n: rr.length, hit: rr.filter(r => (r.sameUp > 0.5) === (r.actual > 0)).length / rr.length,
        shapeHit: rr.filter(r => (r.upShare > 0.5) === (r.actual > 0)).length / rr.length,
        always: Math.max(up, 1 - up), alwaysUp: up >= 0.5
      };
    }
    return {
      n, rows, decided, hit: decided ? hits / decided : null, actualUp,
      always: Math.max(actualUp, 1 - actualUp), alwaysUp: actualUp >= 0.5,
      upAvg: avg(callUp.map(r => r.actual)), dnAvg: avg(callDn.map(r => r.actual)), nUp: callUp.length, nDn: callDn.length,
      corr: sxx && syy ? sxy / Math.sqrt(sxx * syy) : null,
      from: rows[0].b, to: rows[rows.length - 1].b, rate
    };
  }

  // 画图用：一段的对数价格（level 序列是原来的数；n 个等距点）
  function path(ser, s, e, n) {
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) out[i] = at(ser, s + (e - s) * i / (n - 1));
    return out;
  }

  window.GEPAnalog = { DAY, N, NF, MINPTS, dayOf, isoOf, makeSeries, diffOf, nativePts, inRange, at, path, search, randomBaseline, walkForward, wilson, quant };
})();
