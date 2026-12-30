// ============================================================
//  小工具
// ============================================================
const $ = id => document.getElementById(id);
const last = arr => arr[arr.length - 1];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const once = fn => { let p; return () => p || (p = fn()); };
async function get(path) {
  const res = await fetch(path, { cache: "no-cache" });   // 有新数据就下载，没变就用浏览器里存的
  if (!res.ok) throw new Error(T("无法读取 ", "Could not load ") + path);
  return res;
}
const csv = async path => (await (await get(path)).text()).trim().split(/\r?\n/).slice(1).map(l => l.split(","));
const json = async path => (await get(path)).json();

const monthLabel = m => GEP.fmt.month(m);
const periodLabel = p => GEP.fmt.period(p);
// 把 "2015-03"、"2026-11-12" 变成一个数，方便比较远近（和黄金石油页的算法一样）
function periodX(p) {
  const y = Number(p.slice(0, 4));
  if (p.length === 7) return y + (Number(p.slice(5)) - 0.5) / 12;
  const d = Date.UTC(y, Number(p.slice(5, 7)) - 1, Number(p.slice(8)));
  return y + (d - Date.UTC(y, 0, 1) + 43200000) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1));
}
function pct(p) {
  if (p == null || !isFinite(p)) return "—";
  const arrow = p > 0 ? "▲" : p < 0 ? "▼" : "";
  return (arrow + " " + (p > 0 ? "+" : "") + p.toFixed(1) + "%").trim();
}
const aud = v => "$" + Math.round(v).toLocaleString("en-AU");
// 珀斯时间："今天 14:33"、"昨天 06:12"、"11月25日 06:30"（英文："today 2:33 pm"、"25 Nov 6:30 am"）
function perthTime(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return null;
  const tz = "Australia/Perth", loc = GEP.en ? "en-AU" : "zh-CN";
  const day = t => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(t);   // 2026-11-28，只用来比较是不是同一天
  const hm = new Intl.DateTimeFormat(loc, GEP.en ? { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }
                                                : { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  if (day(d) === day(new Date())) return T("今天 ", "today ") + hm;
  if (day(d) === day(new Date(Date.now() - 86400000))) return T("昨天 ", "yesterday ") + hm;
  return new Intl.DateTimeFormat(loc, { timeZone: tz, month: GEP.en ? "short" : "numeric", day: "numeric" }).format(d) + " " + hm;
}

// ============================================================
//  数据（每种只下载一次，几张卡片共用）
// ============================================================
const loadStatus = once(() => json("data/run_status.json").catch(() => null));
const loadRates = once(() => json("data/househunt/rates.json"));
// 卡片、宏观温度计、自选共用（每个文件只下载一次）
const loadStocks = once(async () => { const [list, summary] = await Promise.all([json("data/stocks/list.json"), json("data/stocks/summary.json")]); return { list, summary }; });
const loadBonds = once(async () => (await json("data/bonds/summary.json")).summary);
const loadCbRates = once(async () => (await json("data/rates/summary.json")).areas);
const loadNews = once(() => json("data/news/news.json"));
const loadCalendar = once(() => json("data/fx/calendar.json"));
const loadMonthly = once(() => csv("data/monthly.csv"));   // 房价卡片和今日早报共用

// 黄金、石油、汇率：和「黄金与石油」页面用同样的文件、同样的算法，两边的数字一致
const CUR = { USD: { name: "美元", sym: "US$" }, AUD: { name: "澳元", sym: "A$" }, CNY: { name: "人民币", sym: "¥" }, EUR: { name: "欧元", sym: "€" } };
const savedCurrency = () => { try { const c = localStorage.getItem("ge_p_currency"); return CUR[c] ? c : "USD"; } catch (e) { return "USD"; } };
const loadCommodities = once(async () => {
  const num = v => (v === "" || v == null ? null : Number(v));
  const series = { gold: { monthly: [], daily: [] }, brent: { monthly: [], daily: [] }, wti: { monthly: [], daily: [] } };
  const fxDaily = { dates: [], AUD: [], CNY: [], EUR: [] }, fxMonthly = {};
  const [mon, oil, gold, fxd, fxm] = await Promise.all([
    csv("data/commodities/monthly.csv"), csv("data/commodities/oil_daily.csv"), csv("data/commodities/gold_daily.csv"),
    csv("data/commodities/fx_daily.csv"), csv("data/commodities/fx_monthly.csv")]);
  for (const [m, g, b, w] of mon) {
    const x = periodX(m);
    if (num(g) != null) series.gold.monthly.push({ p: m, x, v: num(g) });
    if (num(b) != null) series.brent.monthly.push({ p: m, x, v: num(b) });
    if (num(w) != null) series.wti.monthly.push({ p: m, x, v: num(w) });
  }
  for (const [d, b, w] of oil) {
    const x = periodX(d);
    if (num(b) != null) series.brent.daily.push({ p: d, x, v: num(b) });
    if (num(w) != null) series.wti.daily.push({ p: d, x, v: num(w) });
  }
  for (const [d, g] of gold) if (num(g) != null) series.gold.daily.push({ p: d, x: periodX(d), v: num(g) });
  for (const [d, a, c, e] of fxd) { fxDaily.dates.push(d); fxDaily.AUD.push(num(a)); fxDaily.CNY.push(num(c)); fxDaily.EUR.push(num(e)); }
  for (const [m, a, c, e] of fxm) fxMonthly[m] = { AUD: num(a), CNY: num(c), EUR: num(e) };
  const monthKeys = Object.keys(fxMonthly).sort();
  // 1 美元兑多少所选货币：每日价格用当天（或之前最近一天）的欧洲央行汇率，月平均价用当月平均汇率
  function fxRate(cur, p) {
    if (cur === "USD") return 1;
    if (p.length === 10) {
      let lo = 0, hi = fxDaily.dates.length - 1, idx = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (fxDaily.dates[mid] <= p) { idx = mid; lo = mid + 1; } else hi = mid - 1; }
      for (let i = idx; i >= 0 && i > idx - 10; i--) if (fxDaily[cur][i] != null) return fxDaily[cur][i];
      p = p.slice(0, 7);
    }
    const m = fxMonthly[p];
    if (m && m[cur] != null) return m[cur];
    if (p > last(monthKeys)) for (let i = monthKeys.length - 1; i >= 0; i--) if (fxMonthly[monthKeys[i]][cur] != null) return fxMonthly[monthKeys[i]][cur];
    return null;
  }
  // 最新的价格，以及大约 1 个月前、3 个月前、1 年前的价格
  function latestInfo(item) {
    const { monthly, daily } = series[item];
    const all = monthly.concat(daily.filter(o => !monthly.length || o.x > last(monthly).x)).sort((a, b) => a.x - b.x);
    const now = daily.length && (!monthly.length || last(daily).x > last(monthly).x) ? last(daily) : last(monthly);
    const near = targetX => {
      const pool = daily.length && daily[0].x <= targetX + 0.02 ? daily : all;
      return pool.reduce((best, o) => Math.abs(o.x - targetX) < Math.abs(best.x - targetX) ? o : best, pool[0]);
    };
    return { now, monthAgo: near(now.x - 1 / 12), quarterAgo: near(now.x - 0.25), yearAgo: near(now.x - 1) };
  }
  return { series, fxDaily, fxRate, latestInfo };
});
function fmtMoney(v, cur) {
  if (v == null) return "—";
  const digits = v >= 1000 ? 0 : v >= 10 ? 2 : 3;
  return CUR[cur].sym + v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
// 黄金、石油卡片的数字：所选货币（跟「黄金与石油」页面的选择一样）的最新价、涨跌，和最近 3 年的走势
function commodityMetric(c, item, label, unit, extra) {
  const cur = savedCurrency(), info = c.latestInfo(item);
  const conv = (o, k = cur) => { const r = c.fxRate(k, o.p); return r == null ? null : o.v * r; };
  const now = conv(info.now), ch = (a, b) => (a == null || b == null) ? null : (a / b - 1) * 100;
  const pts = c.series[item].monthly.filter(o => o.x >= info.now.x - 3).concat(info.now.p.length === 10 ? [info.now] : []);
  const spark = pts.map(o => ({ v: conv(o), t: periodLabel(o.p) + (o.p.length === 7 ? T(" 月平均 ", " monthly avg ") : " ") + fmtMoney(conv(o), cur) })).filter(o => o.v != null);
  const others = ["USD", "AUD", "CNY"].filter(k => k !== cur).map(k => fmtMoney(conv(info.now, k), k));
  return {
    label, value: fmtMoney(now, cur), unit,
    deltas: [[T("约 1 个月", "1 month"), ch(now, conv(info.monthAgo))], [T("约 1 年", "1 year"), ch(now, conv(info.yearAgo))]],
    sub: "≈ " + others.join(" · ") + (extra ? " · " + extra : ""),
    spark, from: periodLabel(pts[0].p), to: periodLabel(info.now.p),
    asOf: periodLabel(info.now.p) + (info.now.p.length === 7 ? T("（月平均）", " (monthly average)") : "")
  };
}

// ============================================================
//  每张卡片上的最新数字（加新工具时在这里加一个同名函数）
// ============================================================
const METRICS = {
  async houseprices() {
    const rows = await loadMonthly();
    const pick = type => rows.filter(r => r[1] === "Perth" && r[2] === type)
      .map(r => ({ p: r[0], v: Number(r[3]), mo: Number(r[4]), an: Number(r[5]) })).sort((a, b) => a.p.localeCompare(b.p));
    const dw = pick("dwelling"), now = last(dw);
    const h = pick("house").find(o => o.p === now.p), u = pick("unit").find(o => o.p === now.p);
    return {
      label: T("珀斯 · 全部住宅中位价", "Perth · median, all dwellings"), value: aud(now.v),
      deltas: [[T("月度", "Month"), now.mo], [T("年度", "Year"), now.an]],
      sub: [h && T("独立屋 ", "Houses ") + aud(h.v), u && T("公寓 ", "Units ") + aud(u.v)].filter(Boolean).join(" · "),
      spark: dw.map(o => ({ v: o.v, t: monthLabel(o.p) + " " + aud(o.v) })),
      from: monthLabel(dw[0].p), to: monthLabel(now.p), asOf: monthLabel(now.p) + " · PropTrack"
    };
  },
  // 风水：今天的农历、干支年、元运、流年飞星、下一个节气（assets/calendar.js 和 fengshui.js 现算）
  async fengshui() {
    const C = window.GEPCal, FS = window.FengShui;
    const now = new Date(), y = now.getFullYear(), l = C.lunarFromDate(y, now.getMonth() + 1, now.getDate());
    const fy = FS.fsYear(now.getTime()), g = C.gz(fy - 4);
    const deg = (Math.floor(C.sunLongitudeAt(now.getTime()) / 15) + 1) * 15 % 360;
    let t = C.termMs(y, deg); if (t < now.getTime()) t = C.termMs(y + 1, deg);
    const d = new Date(t);
    return { label: T("今天 · 农历", "Today · Chinese calendar"),
             value: T(C.lunarText(l), `${l.leap ? "leap " : ""}month ${l.month}, day ${l.day}`),
             sub: T(`${g.name}${C.zodiac(g.branch)}年 · ${FS.periodName(FS.period(fy))} · 流年${FS.starName(FS.annualCenter(fy))}入中 · 下个节气${C.termName(deg)}（${d.getMonth() + 1} 月 ${d.getDate()} 日）`,
                    `${C.gzText(g)} (${C.zodiac(g.branch)}) year · ${FS.periodName(FS.period(fy))} · year star ${FS.starName(FS.annualCenter(fy))} · next solar term ${C.termName(deg)} on ${d.getDate()} ${GEP.fmt.monthName(d.getMonth() + 1)}`),
             chips: GEP.en ? ["BaZi", "Flying stars", "Meihua", "Landforms"] : ["八字", "玄空飞星", "梅花易数", "峦头"] };
  },
  async mingli() {
    const C = window.GEPCal, A = window.GEPAstro;
    if (!A) throw new Error("astro.js");
    const now = new Date(), b = A.positions(now.getTime()).bodies;
    const P = C.bazi({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(), h: 12, mi: 0, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", trueSolar: false }).pillars;
    return { label: T("今天 · 星象", "Today · the sky"),
             value: T(`月亮在${A.signName(A.signOf(b.moon.lon))}`, `Moon in ${A.signName(A.signOf(b.moon.lon))}`),
             sub: T(`太阳在${A.signName(A.signOf(b.sun.lon))} · 水星${b.mercury.retro ? "逆行中" : "顺行"} · ${P.day.name}日`,
                    `Sun in ${A.signName(A.signOf(b.sun.lon))} · Mercury ${b.mercury.retro ? "retrograde" : "direct"} · day ${C.gzText(P.day)}`),
             chips: GEP.en ? ["BaZi", "Zi Wei", "Seven Governors", "Western"] : ["八字", "紫微斗数", "七政四余", "西洋占星"] };
  },
  async househunt() {
    const states = GEP.en ? ["WA", "NSW", "VIC", "QLD", "SA", "TAS"] : ["西澳", "新州", "维州", "昆州", "南澳", "塔州"];
    return { label: T("已经可以用的州", "States covered"), value: states.length + T(" 个州", " states"), chips: states,
             sub: T("买房、租房都能用：自动查洪水、山火、strata、学区、犯罪率等；买房算贷款和印花税，租房按周租找区（西澳）",
                    "For buying or renting: checks flood, bushfire, strata, school zones and crime; works out the loan and stamp duty, or finds suburbs by weekly rent (WA)") };
  },
  async gold() {
    return commodityMetric(await loadCommodities(), "gold", T("国际金价 · 现货", "Gold · spot price"), T("每盎司", "oz"));
  },
  async oil() {
    const c = await loadCommodities(), w = c.latestInfo("wti").now, cur = savedCurrency(), r = c.fxRate(cur, w.p);
    return commodityMetric(c, "brent", T("布伦特原油 · 国际基准", "Brent crude · global benchmark"), T("每桶", "barrel"), r == null ? null : "WTI " + fmtMoney(w.v * r, cur));
  },
  // 股票：股票页自选里的第一只（ge_p_stocks，默认标普 500）的走势，再加六大指数最近一天的涨跌
  async stocks() {
    const { list: L, summary: Sm } = await loadStocks();
    const by = {}; L.symbols.forEach(x => by[x.y] = x);
    const sum = Sm.symbols, six = ["^GSPC", "000001.SS", "^HSI", "^N225", "^KS11", "^STOXX50E"].filter(y => sum[y] && by[y]);
    let y = "^GSPC";
    try { const st = JSON.parse(localStorage.getItem("ge_p_stocks") || "null"); const w = st && Array.isArray(st.watch) && st.watch.find(k => sum[k] && by[k]); if (w) y = w; } catch (e) {}
    if (!sum[y]) y = six[0];
    const r = sum[y], c = r.closes, n = c.length, s = by[y];
    const dp = v => (r.cur === "JPY" || r.cur === "KRW") && s.t !== "index" && v >= 100 ? 0 : 2;   // 指数两位小数，日元、韩元的股票不要小数
    const f = v => v.toLocaleString(GEP.en ? "en-AU" : "zh-CN", { minimumFractionDigits: dp(v), maximumFractionDigits: dp(v) });
    const ch = k => n > k ? (c[n - 1] / c[n - 1 - k] - 1) * 100 : null;
    const day = d => (r.p ? (r.c / r.p - 1) * 100 : null);
    const pts = c.slice(-250);
    return {
      label: T(s.zh, s.en) + (s.t === "index" ? T(" · 指数", " · index") : "") + " · " + (r.cur || ""), value: f(r.c),
      deltas: [[T("1 天", "1 day"), day()], [T("1 个月", "1 month"), ch(21)], [T("1 年", "1 year"), ch(250)]],
      chips: six.filter(k => k !== y).map(k => { const x = sum[k]; return T(by[k].zh, by[k].en) + " " + pct(x.p ? (x.c / x.p - 1) * 100 : null); }),
      spark: pts.map(v => ({ v, t: f(v) })),
      from: T("约一年前", "about a year ago"), to: periodLabel(r.last), asOf: periodLabel(r.last) + T(" 收盘", " close")
    };
  },
  // 汇率：和汇率页一样的货币对（记在 ge_p_fx，默认澳元兑人民币）、最近一年的走势和三个周期的趋势
  async fx() {
    const c = await loadCommodities(), F = window.GEPFx, fx = c.fxDaily;
    let a = "AUD", b = "CNY";
    try { const s = JSON.parse(localStorage.getItem("ge_p_fx") || "null"); if (s && F.CURS.includes(s.from) && F.CURS.includes(s.to) && s.from !== s.to) { a = s.from; b = s.to; } } catch (e) {}
    const rows = fx.dates.map((d, k) => ({ d, AUD: fx.AUD[k], CNY: fx.CNY[k], EUR: fx.EUR[k] }));
    const s = F.dailySeries(rows, a, b), ctx = F.makeCtx(s), i = ctx.n - 1, v = s.v[i];
    const nm = { AUD: T("澳元", "AUD"), CNY: T("人民币", "CNY"), USD: T("美元", "USD"), EUR: T("欧元", "EUR") };
    const sym = { AUD: "A$", CNY: "¥", USD: "US$", EUR: "€" };
    const f = x => x.toFixed(x >= 100 ? 2 : x >= 10 ? 3 : 4);
    const ch = n => i - n >= 0 ? (v / s.v[i - n] - 1) * 100 : null;
    const pts = []; for (let k = Math.max(0, i - 252); k <= i; k += 3) pts.push(k);
    if (last(pts) !== i) pts.push(i);
    const dirTxt = d => d > 0 ? T("▲ 上涨", "▲ up") : d < 0 ? T("▼ 下跌", "▼ down") : T("▶ 横盘", "▶ flat");
    const hz = [["short", T("短期", "Short")], ["mid", T("中期", "Medium")], ["long", T("长期", "Long")]];
    const others = F.CURS.filter(k => k !== a && k !== b).map(k => {
      const val = F.dailySeries(rows.slice(-10), a, k).v.slice(-1)[0];
      return isFinite(val) ? sym[k] + f(val) : null;
    }).filter(Boolean);
    return {
      label: T(`${nm[a]}兑${nm[b]} · 1 ${nm[a]}换多少${nm[b]}`, `${a}/${b} · ${b} per ${a}`), value: sym[b] + f(v), unit: nm[a],
      deltas: [[T("1 个月", "1 month"), ch(21)], [T("1 年", "1 year"), ch(252)]],
      sub: T(`1 ${nm[a]} ≈ `, `1 ${a} ≈ `) + others.join(" · "),
      chips: hz.map(([h, label]) => { const t = F.trendAt(ctx, i, h); return label + " " + (t ? dirTxt(t.dir) : "—"); }),
      spark: pts.map(k => ({ v: s.v[k], t: periodLabel(s.d[k]) + " " + f(s.v[k]) })),
      from: periodLabel(s.d[pts[0]]), to: periodLabel(s.d[i]), asOf: periodLabel(s.d[i])
    };
  },
  // 国债：美国 10 年期最新、比一年前、近一年高点是多少年来最高；其他国家的 10 年期放在小标签里
  async bonds() {
    const S = await loadBonds(), us = S.US["10"];
    const p2 = v => v.toFixed(2) + "%";
    const d1 = us.y1ago ? us.latest.value - us.y1ago.value : null;
    const hs = us.hiSince;
    const yrs = hs ? (hs.none ? Infinity : Number(us.hi1y.date.slice(0, 4)) - Number(hs.date.slice(0, 4))) : null;
    const hiTxt = hs && hs.none
      ? T(`近一年最高 ${p2(us.hi1y.value)}，${hs.first ? hs.first.slice(0, 4) + " 年" : ""}有数据以来最高`,
          `past-year high ${p2(us.hi1y.value)}, highest since data began${hs.first ? " in " + hs.first.slice(0, 4) : ""}`)
      : (yrs >= 10 ? T(`近一年最高 ${p2(us.hi1y.value)}，${hs.date.slice(0, 4)} 年以来最高`, `past-year high ${p2(us.hi1y.value)}, the highest since ${hs.date.slice(0, 4)}`) : "");
    const nm = { DE: T("德国", "Germany"), FR: T("法国", "France"), GB: T("英国", "UK"), JP: T("日本", "Japan"), CN: T("中国", "China"), AU: T("澳洲", "Australia") };
    const sp = us.spark || [];
    return {
      label: T("美国 10 年期国债收益率", "US 10-year Treasury yield"), value: p2(us.latest.value),
      sub: [d1 != null ? T(`比一年前 ${d1 >= 0 ? "+" : "−"}${Math.abs(d1).toFixed(2)} 个百分点`, `${d1 >= 0 ? "+" : "−"}${Math.abs(d1).toFixed(2)} pts on a year ago`) : "", hiTxt].filter(Boolean).join(" · "),
      chips: ["JP", "GB", "FR", "DE", "CN", "AU"].filter(c => S[c] && S[c]["10"]).map(c => nm[c] + " " + p2(S[c]["10"].latest.value)),
      spark: sp.map(([d, v]) => ({ v, t: periodLabel(d) + " " + p2(v) })),
      from: sp.length ? periodLabel(sp[0][0]) : "", to: periodLabel(us.latest.date), asOf: periodLabel(us.latest.date)
    };
  },
  async rates() {
    const S = await loadCbRates(), au = S.AU;
    const r = v => (Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? v.toFixed(3) : v.toFixed(2)) + "%";
    const d = au.prev != null ? au.rate - au.prev : null;
    const nm = { US: T("美国", "US"), EA: T("欧元区", "Euro area"), GB: T("英国", "UK"), JP: T("日本", "Japan"), CN: T("中国", "China"), NZ: T("新西兰", "NZ") };
    // 美联储从 2008 年 12 月起是一个区间（例如 3.75–4.00%），数据里是中点
    const us = v => (v - 0.125).toFixed(2) + "–" + (v + 0.125).toFixed(2) + "%";
    const sp = au.spark || [];
    const subParts = [];
    if (d != null) subParts.push(T(`${periodLabel(au.since)}${d > 0 ? "加息" : "降息"} ${Math.abs(d).toFixed(2)} 个百分点`, `${d > 0 ? "Up" : "Down"} ${Math.abs(d).toFixed(2)} pts on ${periodLabel(au.since)}`));
    if (au.cpi) subParts.push(T(`通胀 ${au.cpi.v.toFixed(1)}%（${periodLabel(au.cpi.m)}）`, `inflation ${au.cpi.v.toFixed(1)}% (${periodLabel(au.cpi.m)})`));
    return {
      label: T("澳洲现金利率", "Australian cash rate"), value: r(au.rate),
      sub: subParts.join(" · "),
      chips: ["US", "EA", "GB", "JP", "CN", "NZ"].filter(c => S[c] && S[c].rate != null).map(c => nm[c] + " " + (c === "US" ? us(S[c].rate) : r(S[c].rate))),
      spark: sp.map(([m, v]) => ({ v, t: periodLabel(m) + T(" 平均 ", " avg ") + r(v) })),
      from: sp.length ? periodLabel(sp[0][0]) : "", to: sp.length ? periodLabel(sp[sp.length - 1][0]) : "", asOf: periodLabel(au.asof)
    };
  },
  // 全球新闻：过去一天有几条、最新一条的标题（按当前语言挑）、各类别条数
  async news() {
    const j = await loadNews();
    const items = (j.items || []).filter(x => x.kind !== "speech");
    const now = Date.now();
    // 与 news.html 保持一致：按珀斯时区算“昨天”的日期，避免 00:00–08:00 珀斯时间跨日误差
    const y = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth" }).format(new Date(now - 864e5));
    const recent = items.filter(x => x.t ? now - Date.parse(x.t) <= 864e5 : x.d >= y);
    const pick = items.find(x => x.src !== "site" && (GEP.en ? x.lang !== "zh" : x.lang === "zh")) || items.find(x => x.src !== "site") || items[0];
    const n = c => recent.filter(x => x.cat.includes(c)).length;
    const t = pick ? (GEP.en && pick.title_en ? pick.title_en : pick.title) : "";
    const pt = perthTime(j.updated);
    const badSrc = Object.values(j.sources || {}).filter(s => s && s.ok === false).length;
    const statusHtmlStr = badSrc
      ? `<span class="status attn">${icon("alert")}${T(`有 ${badSrc} 个来源这次没读到`, `${badSrc} source${badSrc > 1 ? "s" : ""} unavailable`)}</span>`
      : `<span class="status ok">${icon("check")}${T("数据正常", "Data OK")}${pt ? " · " + T(pt + " 更新", "updated " + pt) : ""}</span>`;
    return {
      label: T("过去一天的新闻", "News in the last day"), value: T(`${recent.length} 条`, `${recent.length} items`),
      sub: t ? T("最新：", "Latest: ") + (t.length > 70 ? t.slice(0, 68) + "…" : t) : "",
      chips: [[T("政治", "Politics"), n("politics")], [T("财经", "Business"), n("finance")], [T("央行", "Central banks"), n("cb")]].map(([k, v]) => `${k} ${v}`),
      asOf: pt ? pt + T("（珀斯）", " Perth") : "",
      statusHtml: statusHtmlStr
    };
  }
};

// ============================================================
//  画卡片
// ============================================================
const TOOLS = window.GEP_TOOLS || [], GROUPS = window.GEP_GROUPS || {};
const icon = (n, cls) => window.GEP && GEP.icon ? GEP.icon(n, cls) : "";
function cardHtml(t) {
  const live = t.status === "live";
  const head = `<div class="tool-head">
      <span class="tool-ic">${icon(t.icon)}</span>
      <div class="tool-name"><span class="tool-group">${esc(T(...(GROUPS[t.group] || [""])))}</span><h3>${esc(T(t.name, t.name_en))}</h3></div>
      ${live ? `<span class="tool-go">${icon("arrow-right")}</span>`
             : `<span class="badge ${t.status}">${t.status === "next" ? T("下一步", "Next") : T("计划中", "Planned")}</span>`}
    </div>
    <p class="tool-desc">${esc(T(t.desc, t.desc_en))}</p>`;
  if (!live) return `<div class="tool ${t.status} c-${t.color}" id="tool-${t.id}">${head}</div>`;
  return `<a class="tool c-${t.color}" href="${esc(t.href)}" id="tool-${t.id}" data-g="${esc(t.group)}">${head}
    <div class="metric" id="metric-${t.id}">
      <div class="skel" style="height:14px;width:42%"></div>
      <div class="skel" style="height:34px;width:62%;margin-top:8px"></div>
      <div class="skel" style="height:56px;margin-top:16px"></div>
    </div>
    <div class="tool-foot"><span id="status-${t.id}"></span><span id="asof-${t.id}"></span></div>
  </a>`;
}
function metricHtml(m) {
  let h = `<div class="m-label">${esc(m.label)}</div>
    <div class="m-row"><span class="m-value">${esc(m.value)}${m.unit ? `<small>/ ${esc(m.unit)}</small>` : ""}</span>
      ${m.deltas ? `<span class="m-deltas">${m.deltas.map(([k, v]) => `<span>${esc(k)} <b>${pct(v)}</b></span>`).join("")}</span>` : ""}</div>
    ${m.sub ? `<div class="m-sub">${esc(m.sub)}</div>` : ""}`;
  if (m.chips) h += `<div class="chips">${m.chips.map(s => `<span class="chip">${esc(s)}</span>`).join("")}` +
    `${(m.chipsNext || []).map(s => `<span class="chip dashed">${esc(s)}</span>`).join("")}</div>`;
  if (m.spark && m.spark.length > 1) h += `<div class="spark" role="img" aria-label="${esc(T(`${m.label}，${m.from} 到 ${m.to} 的走势`, `${m.label}, trend from ${m.from} to ${m.to}`))}"></div>
    <div class="spark-axis"><span>${esc(m.from)}</span><span>${esc(m.to)}</span></div>`;
  return h;
}

// 小走势图：一条线 + 淡淡的面积；最后一个点画圆点；鼠标移上去显示那个点的日期和数字
function drawSpark(el, pts) {
  const W = 300, H = 62, n = pts.length, vs = pts.map(p => p.v);
  const min = Math.min(...vs), max = Math.max(...vs), span = (max - min) || 1;
  const X = i => i * W / (n - 1), Y = v => 3 + (1 - (v - min) / span) * (H - 6);
  const line = pts.map((p, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.v).toFixed(1)).join("");
  const gid = "g" + el.closest(".tool").id;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="currentColor" stop-opacity="0.22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
      <path d="${line}L${W} ${H}L0 ${H}Z" fill="url(#${gid})"/>
      <path d="${line}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>
    </svg>
    <span class="spark-dot" style="left:100%;top:${(Y(last(pts).v) / H * 100).toFixed(2)}%"></span>
    <span class="spark-cursor" hidden></span><span class="spark-hdot" hidden></span><span class="spark-tip" hidden></span>`;
  const cursor = el.querySelector(".spark-cursor"), hdot = el.querySelector(".spark-hdot"), tip = el.querySelector(".spark-tip");
  const show = e => {
    const r = el.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left) / r.width * (n - 1))));
    const x = X(i) / W * 100, y = Y(pts[i].v) / H * 100;
    cursor.style.left = x + "%"; hdot.style.left = x + "%"; hdot.style.top = y + "%";
    tip.textContent = pts[i].t;
    tip.hidden = cursor.hidden = hdot.hidden = false;
    const half = tip.offsetWidth / 2, px = X(i) / W * r.width;   // 提示框不要超出卡片
    tip.style.left = Math.max(half, Math.min(r.width - half, px)) + "px";
  };
  el.addEventListener("pointermove", show);
  el.addEventListener("pointerleave", () => { tip.hidden = cursor.hidden = hdot.hidden = true; });
}

// 数据源最近的更新情况（data/run_status.json）
function isPaused(st, s) {
  return !!(s && s.fail_days > 0 && s.paused_until && st && st.checked && st.checked.slice(0, 10) < s.paused_until);
}
function statusHtml(st, sources) {
  const list = (sources || []).map(k => st && st.sources && st.sources[k]).filter(Boolean);
  if (!list.length) return "";
  const bad = list.filter(s => s.fail_days > 0 && !isPaused(st, s));
  if (bad.length) {
    const days = Math.max(...bad.map(s => s.fail_days));
    return `<span class="status attn">${icon("alert")}${T(`最近 ${days} 天没更新成功，显示的是之前的数据`,
      `Not updated for ${days} day${days > 1 ? "s" : ""} — showing earlier data`)}</span>`;
  }
  const paused = list.filter(s => isPaused(st, s));
  if (paused.length) {
    const until = paused.map(s => s.paused_until).sort()[0];
    const reason = paused.map(s => s.pause_reason || s.last_error).filter(Boolean).join("；");
    return `<span class="status" title="${esc(reason)}">${icon("clock")}${T(`上游维护暂缓至 ${until}，暂显示旧数据`,
      `Upstream maintenance until ${until} — showing earlier data`)}</span>`;
  }
  const t = list.map(s => s.last_success).filter(Boolean).sort()[0];
  const pt = t ? perthTime(t) : null;
  return `<span class="status ok">${icon("check")}${T("数据正常", "Data OK")}${pt ? " · " + T(pt + " 更新", "updated " + pt) : ""}</span>`;
}

function render() {
  $("gridLive").innerHTML = TOOLS.filter(t => t.status === "live").map(cardHtml).join("");
  // 所有工具都上线了时，「正在准备」整块不显示（不留一个空标题）
  const soon = TOOLS.filter(t => t.status !== "live");
  $("gridSoon").innerHTML = soon.map(cardHtml).join("");
  $("soonHead").hidden = $("gridSoon").hidden = !soon.length;
  for (const t of TOOLS.filter(x => x.status === "live")) {
    const box = $("metric-" + t.id), fn = METRICS[t.id];
    let hasCustomStatus = false;
    if (!fn) {
      box.remove();
    } else {
      fn().then(m => {
        box.innerHTML = metricHtml(m);
        const sp = box.querySelector(".spark");
        if (sp) drawSpark(sp, m.spark);
        if (m.asOf) $("asof-" + t.id).textContent = m.asOf;
        if (m.statusHtml) { hasCustomStatus = true; $("status-" + t.id).innerHTML = m.statusHtml; }
      }).catch(e => { box.innerHTML = `<p class="m-err">${esc(T(`数据暂时读不到（${e.message}），点开页面看看。`, `Data unavailable right now (${e.message}). Open the page to check.`))}</p>`; });
    }
    loadStatus().then(st => { if (!hasCustomStatus && $("status-" + t.id)) $("status-" + t.id).innerHTML = statusHtml(st, t.sources); });
  }
}

// 顶部：更新情况、汇率和利率
async function renderHero() {
  const st = await loadStatus();
  if (st && st.sources) {
    const all = Object.values(st.sources);
    const bad = all.filter(s => s.fail_days > 0 && !isPaused(st, s));
    const paused = all.filter(s => isPaused(st, s));
    const when = perthTime(st.checked);
    $("heroStatus").textContent = bad.length
      ? T(`有 ${bad.length} 项数据最近没更新成功${paused.length ? `（另有 ${paused.length} 项上游维护中）` : ""}，其余正常`, `${bad.length} data source${bad.length > 1 ? "s" : ""} failed recently${paused.length ? ` (${paused.length} in upstream maintenance)` : ""}; the rest are fine`)
      : paused.length
        ? T(`其余正常 · ${paused.length} 项因官方上游维护暂显示旧数据`, `Core feeds OK · ${paused.length} source${paused.length > 1 ? "s" : ""} paused for upstream maintenance`)
        : T(`数据正常 · ${when ? when + "（珀斯时间）" : ""}自动更新`, `Data OK · updated automatically${when ? " " + when + " (Perth time)" : ""}`);
    if (bad.length) $("heroPulse").classList.add("attn");
    if (when) $("lastChecked").textContent = when + T("（珀斯时间）", " (Perth time)");
  }
  const facts = [], notes = [];
  try {
    const c = await loadCommodities(), fx = c.fxDaily;
    let i = fx.dates.length - 1;
    while (i > 0 && (fx.AUD[i] == null || fx.CNY[i] == null)) i--;
    facts.push([T("1 澳元兑人民币", "A$1 in Chinese yuan"), "¥" + (fx.CNY[i] / fx.AUD[i]).toFixed(3)]);
    facts.push([T("1 澳元兑美元", "A$1 in US dollars"), "US$" + (1 / fx.AUD[i]).toFixed(3)]);
    notes.push(T("汇率：欧洲央行 ", "Exchange rates: European Central Bank, ") + periodLabel(fx.dates[i]));
  } catch (e) {}
  try {
    const r = await loadRates();
    facts.push([T("房贷平均利率（浮动）", "Average mortgage rate (variable)"), r.mortgage_variable_new.value.toFixed(2) + "%"]);
    facts.push([T("澳储行现金利率", "RBA cash rate"), r.cash_rate.value.toFixed(2) + "%"]);
    // 房贷利率是月度数据（澳储行 F6，晚两三个月公布），现金利率是每天的：两个日期分开写，免得以为都是同一个月
    notes.push(T(`利率：澳洲储备银行（房贷 ${monthLabel(r.mortgage_variable_new.date)}，现金利率 ${GEP.fmt.day(r.cash_rate.date)}）`,
                 `Interest rates: Reserve Bank of Australia (mortgages ${monthLabel(r.mortgage_variable_new.date)}, cash rate ${GEP.fmt.day(r.cash_rate.date)})`));
  } catch (e) {}
  $("facts").innerHTML = facts.map(([k, v]) => `<div class="fact"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("");
  $("factsNote").textContent = notes.join(" · ");
}

// ============================================================
//  宏观温度计：4 个信号都从 data/ 现算，再机械地合成 0–100（0 = 避险，100 = 偏风险）
// ============================================================
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sgn = v => (v > 0 ? "+" : v < 0 ? "−" : "");
// 算一次，宏观温度计卡片和今日早报共用：{ cells, score, zone, line }，没有数据时 cells 为空
const computeMacro = once(async () => {
  const st = p => p.then(v => v, () => null);
  const [B, C, R, S] = await Promise.all([st(loadBonds()), st(loadCommodities()), st(loadCbRates()), st(loadStocks())]);
  const cells = [], scores = [];   // scores: [0–100, 权重]
  // 1. 美债 10Y − 2Y
  try {
    const bp = Math.round((B.US["10"].latest.value - B.US["2"].latest.value) * 100);
    const [cls, tag] = bp >= 25 ? ["ok", T("正常陡峭", "Normal")] : bp >= 0 ? ["warn", T("平坦警戒", "Flat")] : ["bad", T("倒挂预警", "Inverted")];
    cells.push({ k: T("美债利差 10Y–2Y", "US 10Y–2Y spread"), v: sgn(bp) + Math.abs(bp) + "bp", cls, tag,
                 sub: `10Y ${B.US["10"].latest.value.toFixed(2)}% · 2Y ${B.US["2"].latest.value.toFixed(2)}%`, href: "bonds.html" });
    scores.push([clamp(50 + bp, 0, 100), 0.25]);
  } catch (e) {}
  // 2. 金油比（每日金价 ÷ 布伦特）
  try {
    const g = C.latestInfo("gold").now.v, b = C.latestInfo("brent").now.v, r = g / b;
    const [cls, tag] = r > 40 ? ["bad", T("避险偏高", "Risk-off high")] : r >= 20 ? ["ok", T("区间均衡", "Balanced")] : ["warn", T("能源偏强", "Energy led")];
    cells.push({ k: T("金油比 黄金/布伦特", "Gold / Brent"), v: r.toFixed(1) + "x", cls, tag,
                 sub: T(`金 US$${Math.round(g).toLocaleString("en-US")} · 油 US$${b.toFixed(2)}`, `Gold US$${Math.round(g).toLocaleString("en-US")} · Brent US$${b.toFixed(2)}`), href: "commodities.html#oil" });
    scores.push([clamp(100 - (r - 20) * 2.5, 0, 100), 0.25]);
  } catch (e) {}
  // 3. 澳美利差（美联储用区间中点）
  try {
    const bp = Math.round((R.AU.rate - R.US.rate) * 100);
    const [cls, tag] = bp > 0 ? ["ok", T("澳元正套息", "AUD carry +")] : bp < 0 ? ["bad", T("澳元负套息", "AUD carry −")] : ["warn", T("利差持平", "No carry")];
    cells.push({ k: T("澳美利差 RBA − Fed", "RBA − Fed"), v: sgn(bp) + Math.abs(bp) + "bp", cls, tag,
                 sub: `RBA ${R.AU.rate.toFixed(2)}% · Fed ${R.US.rate.toFixed(3).replace(/0$/, "")}%`, href: "rates.html" });
    scores.push([clamp(50 + bp / 4, 0, 100), 0.15]);
  } catch (e) {}
  // 4. 标普 500 与 200 日均线
  try {
    const s = S.summary.symbols["^GSPC"], c = s.closes;
    if (c.length < 200) throw new Error("short");
    const ma = c.slice(-200).reduce((a, v) => a + v, 0) / 200, gap = (s.c / ma - 1) * 100;
    const [cls, tag] = gap >= 0 ? ["ok", T("多头区间", "Bullish")] : ["bad", T("承压回调", "Below 200D")];
    cells.push({ k: T("美股动量 标普 vs 200 日线", "S&P 500 vs 200D MA"), v: sgn(gap) + Math.abs(gap).toFixed(1) + "%", cls, tag,
                 sub: T(`收盘 ${s.c.toLocaleString("en-US")} · 200 日线 ${Math.round(ma).toLocaleString("en-US")}`, `Close ${s.c.toLocaleString("en-US")} · 200D ${Math.round(ma).toLocaleString("en-US")}`), href: "stocks.html?s=%5EGSPC" });
    scores.push([clamp(50 + gap * 5, 0, 100), 0.35]);
  } catch (e) {}
  if (!cells.length) return { cells };
  const wsum = scores.reduce((a, [, w]) => a + w, 0);
  const score = Math.round(scores.reduce((a, [v, w]) => a + v * w, 0) / wsum);
  const [zone, line] = score < 35
    ? ["bad", T("偏避险：多数信号显示市场谨慎", "Risk-off: most signals point to caution")]
    : score > 65 ? ["ok", T("偏风险：多数信号显示市场乐观", "Risk-on: most signals look constructive")]
    : ["warn", T("中性：信号互有分歧", "Neutral: the signals are mixed")];
  return { cells, score, zone, line };
});
async function renderMacro() {
  const box = $("macroPulse");
  if (!box) return;
  const { cells, score, zone, line } = await computeMacro();
  if (!cells.length) { box.innerHTML = `<p class="m-err">${esc(T("数据暂时读不到。", "Data unavailable right now."))}</p>`; return; }
  box.innerHTML = `<div class="mp-grid">${cells.map(c => `<a class="mp-cell" href="${esc(c.href)}">
        <span class="mp-k">${esc(c.k)}</span><span class="mp-v">${esc(c.v)}</span>
        <span class="mp-badge ${c.cls}">${esc(c.tag)}</span><span class="mp-sub">${esc(c.sub)}</span></a>`).join("")}</div>
    <div class="mp-baro">
      <div class="mp-baro-head"><span>${esc(T("宏观风险温度", "Macro risk barometer"))}</span><b class="mp-score ${zone}">${score}</b><span class="mp-line">${esc(line)}</span></div>
      <div class="mp-bar" role="img" aria-label="${esc(T(`风险温度 ${score} / 100`, `Risk barometer ${score} of 100`))}"><span class="mp-mark" style="left:${score}%"></span></div>
      <div class="mp-scale"><span>${esc(T("避险 0", "Risk-off 0"))}</span><span>${esc(T("中性 50", "Neutral 50"))}</span><span>${esc(T("偏风险 100", "Risk-on 100"))}</span></div>
      <p class="mp-note">${esc(T(`由 ${cells.length} 个信号按固定规则算出，只供参考，不是投资建议。`, `Computed by fixed rules from ${cells.length} signals — for reference only, not investment advice.`))}</p>
    </div>`;
}

// ============================================================
//  跨资产强弱热力图：14 个基准品种，只用上面已经下载过的数据（不多下载任何文件）
//  每个格子：{ zh, en, cls: 分类, href, v: 显示的价格, h: { "1D": 变动, "1M": …, "1Y": … }, unit: "%" 或 "bp", sub: { 周期: 小字 } }
// ============================================================
const HM_H = [["1D", "1 天", "1D"], ["1M", "1 个月", "1M"], ["3M", "3 个月", "3M"], ["1Y", "1 年", "1Y"]];
const HM_CLS = { eq: ["股指", "Equity"], cmd: ["商品", "Commodity"], fx: ["汇率", "FX"], bond: ["国债", "Bond"], prop: ["房产", "Property"] };
// 颜色深浅的分界：[小于这个算持平, 第 2 档起点, 第 3 档起点]
const HM_STEPS = { "%": { "1D": [0.05, 0.75, 1.75], "1M": [0.2, 2.5, 6], "3M": [0.35, 4, 10], "1Y": [0.5, 8, 20] },
                   bp: { "1D": [0.5, 4, 10], "1M": [1, 12, 30], "3M": [1.5, 20, 50], "1Y": [2, 35, 80] } };
const fin = v => v != null && isFinite(v);
const computeHeatmap = once(async () => {
  const st = p => p.then(v => v, () => null);
  const [S, C, B, H] = await Promise.all([st(loadStocks()), st(loadCommodities()), st(loadBonds()), st(loadMonthly())]);
  const tiles = [], rel = (a, b) => (fin(a) && fin(b) && b ? (a / b - 1) * 100 : null);
  const f2 = (v, d) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const add = fn => { try { const t = fn(); if (t) tiles.push(t); } catch (e) {} };
  // 1. 股指
  for (const [y, zh, en] of [["^GSPC", "标普 500", "S&P 500"], ["^IXIC", "纳斯达克", "NASDAQ"], ["000001.SS", "上证", "SSE"],
                             ["^HSI", "恒生", "HSI"], ["^N225", "日经", "Nikkei"], ["^STOXX50E", "欧股50", "STOXX 50"]])
    add(() => {
      const s = S.summary.symbols[y], c = (s.closes || []).filter(fin), n = c.length;
      if (!s || !fin(s.c)) return null;
      const back = k => (n > k ? c[n - 1 - k] : c[0]);
      return { zh, en, cls: "eq", href: "stocks.html?s=" + encodeURIComponent(y), v: f2(s.c, 2), unit: "%",
               h: { "1D": rel(s.c, s.p), "1M": n > 1 ? rel(c[n - 1], back(21)) : null, "3M": n > 1 ? rel(c[n - 1], back(63)) : null,
                    "1Y": n > 1 ? rel(c[n - 1], back(250)) : null } };
    });
  // 2. 商品（美元价）
  for (const [it, zh, en, hash] of [["gold", "黄金", "Gold", "gold"], ["brent", "布伦特原油", "Brent", "oil"]])
    add(() => {
      const s = C.series[it], pts = s.daily.length >= 2 ? s.daily : s.monthly, a = last(pts), b = pts[pts.length - 2];
      const info = C.latestInfo(it), now = info.now.v;
      return { zh, en, cls: "cmd", href: "commodities.html#" + hash, v: "US$" + f2(now, now >= 1000 ? 0 : 2), unit: "%",
               h: { "1D": rel(a.v, b && b.v), "1M": rel(now, info.monthAgo.v), "3M": rel(now, info.quarterAgo.v), "1Y": rel(now, info.yearAgo.v) } };
    });
  // 3. 汇率（欧洲央行每日价；fx_daily 里是 1 美元换多少澳元 / 人民币 / 欧元）
  const F = C && C.fxDaily;
  for (const [pair, zh, en, need, val, dp] of [
    ["AUDUSD", "澳元/美元", "AUD/USD", ["AUD"], i => 1 / F.AUD[i], 4],
    ["AUDCNY", "澳元/人民币", "AUD/CNY", ["AUD", "CNY"], i => F.CNY[i] / F.AUD[i], 4],
    ["EURUSD", "欧元/美元", "EUR/USD", ["EUR"], i => 1 / F.EUR[i], 4]])
    add(() => {
      const idx = [];
      for (let i = 0; i < F.dates.length; i++) if (need.every(k => fin(F[k][i]) && F[k][i] > 0)) idx.push(i);
      const n = idx.length;
      if (!n) return null;
      const at = k => val(idx[Math.max(0, n - 1 - k)]), now = at(0);
      return { zh, en, cls: "fx", href: "fx.html?pair=" + pair, v: f2(now, dp), unit: "%",
               h: { "1D": n > 1 ? rel(now, at(1)) : null, "1M": n > 1 ? rel(now, at(21)) : null, "3M": n > 1 ? rel(now, at(63)) : null,
                    "1Y": n > 1 ? rel(now, at(252)) : null } };
    });
  // 4. 国债 10 年期：变动用基点（bp）
  for (const [k, zh, en] of [["US", "美债10Y", "US 10Y"], ["AU", "澳债10Y", "AU 10Y"]])
    add(() => {
      const x = B[k]["10"], now = x.latest.value;
      if (!fin(now)) return null;
      const sp = (x.spark || []).filter(p => fin(p[1]));
      if (!sp.length || sp[sp.length - 1][0] < x.latest.date) sp.push([x.latest.date, now]);
      const bp = v => (fin(v) ? Math.round((now - v) * 100) : null);
      let m1 = null;
      if (sp.length > 1) {
        const tgt = Date.parse(x.latest.date) - 30 * 864e5;
        m1 = sp.reduce((best, p) => Math.abs(Date.parse(p[0]) - tgt) < Math.abs(Date.parse(best[0]) - tgt) ? p : best, sp[0])[1];
      }
      // 3 个月前：最接近 91 天前的那个点；走势线覆盖不到（差 20 天以上）就不显示
      let m3 = null;
      if (sp.length > 1) {
        const tgt = Date.parse(x.latest.date) - 91 * 864e5;
        const p = sp.reduce((best, q) => Math.abs(Date.parse(q[0]) - tgt) < Math.abs(Date.parse(best[0]) - tgt) ? q : best, sp[0]);
        if (Math.abs(Date.parse(p[0]) - tgt) <= 20 * 864e5) m3 = p[1];
      }
      return { zh, en, cls: "bond", href: "bonds.html", v: now.toFixed(2) + "%", unit: "bp",
               h: { "1D": sp.length > 1 ? bp(sp[sp.length - 2][1]) : null, "1M": bp(m1), "3M": bp(m3), "1Y": x.y1ago ? bp(x.y1ago.value) : null } };
    });
  // 5. 珀斯房价（月度数据：1 天那一栏也显示最近一个月的涨跌，并标上「月度」）
  add(() => {
    const r = H.filter(x => x[1] === "Perth" && x[2] === "dwelling").sort((a, b) => a[0].localeCompare(b[0])), n = last(r);
    const num = v => (v === "" || v == null ? null : Number(v)), mo = num(n[4]), an = num(n[5]);
    const q = r.length > 3 ? rel(num(n[3]), num(r[r.length - 4][3])) : null;   // 3 个月：和 3 个月前的中位价比
    return { zh: "珀斯房价", en: "Perth", cls: "prop", href: "houseprices.html", v: aud(Number(n[3])), unit: "%",
             h: { "1D": fin(mo) ? mo : null, "1M": fin(mo) ? mo : null, "3M": q, "1Y": fin(an) ? an : null },
             sub: { "1D": T("月度", "1M") }, steps: { "1D": "1M" } };
  });
  return tiles;
});
function hmLevel(v, unit, hz) {
  if (!fin(v)) return "hm-na";
  const [flat, l2, l3] = HM_STEPS[unit][hz], a = Math.abs(v);
  if (a < flat) return "hm-flat";
  const lv = a >= l3 ? 3 : a >= l2 ? 2 : 1;
  return (v > 0 ? "hm-up-" : "hm-dn-") + lv;
}
function hmChange(v, unit) {
  if (!fin(v)) return "—";
  const s = v > 0 ? "+" : v < 0 ? "−" : "";
  return unit === "bp" ? s + Math.abs(Math.round(v)) + "bp" : s + Math.abs(v).toFixed(2) + "%";
}
async function renderHeatmap() {
  const box = $("hmGrid"), bar = $("hmHorizon"), vbar = $("hmView"), wrap = $("hmChartWrap"), note = $("hmNote");
  if (!box || !bar) return;
  let hz = "1M", view = "heat";
  try { const s = sessionStorage.getItem("ge_p_hm_h"); if (HM_H.some(h => h[0] === s)) hz = s; } catch (e) {}
  try { if (vbar && wrap && sessionStorage.getItem("ge_p_hm_v") === "cmp") view = "cmp"; } catch (e) {}
  if (view === "cmp" && !HC_N[hz]) hz = "1M";
  bar.innerHTML = HM_H.map(([k, zh, en]) => `<button type="button" data-h="${k}" aria-pressed="false">${esc(T(zh, en))}</button>`).join("");
  let tiles = [], loaded = false;
  // 按钮状态和显示哪个视图：归一化走势至少看 1 个月，「1 天」变灰
  const sync = () => {
    bar.querySelectorAll("button").forEach(b => {
      const off = view === "cmp" && !HC_N[b.dataset.h];
      b.setAttribute("aria-pressed", String(b.dataset.h === hz));
      b.disabled = off;
      if (off) b.title = T("归一化走势至少看 1 个月", "Compare needs 1 month or more"); else b.removeAttribute("title");
    });
    if (vbar) vbar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === view)));
    box.hidden = view === "cmp";
    if (note) note.hidden = view === "cmp";
    if (wrap) wrap.hidden = view !== "cmp";
  };
  const paint = () => {
    sync();
    if (view === "cmp" || !loaded) return;   // 热力图的数字还没算好时，先留着骨架
    if (!tiles.length) { box.innerHTML = `<p class="m-err">${esc(T("数据暂时读不到。", "Data unavailable right now."))}</p>`; return; }
    box.innerHTML = tiles.map(t => {
      const v = t.h[hz], lvl = hmLevel(v, t.unit, (t.steps && t.steps[hz]) || hz), sub = t.sub && t.sub[hz];
      const name = T(t.zh, t.en), ch = hmChange(v, t.unit);
      const label = T(`${name}（${HM_CLS[t.cls][0]}）：${t.v}，${sub ? "月度" : HM_H.find(h => h[0] === hz)[1]} ${ch}`,
                      `${name} (${HM_CLS[t.cls][1]}): ${t.v}, ${sub ? "1M" : hz} ${ch}`);
      return `<a class="hm-tile ${lvl}" href="${esc(t.href)}" aria-label="${esc(label)}" title="${esc(label)}">
        <span class="hm-name">${esc(name)}</span><span class="hm-val">${esc(t.v)}</span>
        <span class="hm-ch">${esc(ch)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></a>`;
    }).join("");
  };
  bar.addEventListener("click", e => {
    const b = e.target.closest("button[data-h]");
    if (!b || b.disabled || b.dataset.h === hz) return;
    hz = b.dataset.h;
    try { sessionStorage.setItem("ge_p_hm_h", hz); } catch (e2) {}
    if (view === "cmp") { sync(); hcShow(hz); } else paint();
  });
  if (vbar) vbar.addEventListener("click", e => {
    const b = e.target.closest("button[data-v]");
    if (!b || b.dataset.v === view || !["heat", "cmp"].includes(b.dataset.v)) return;
    view = b.dataset.v;
    if (view === "cmp" && !HC_N[hz]) { hz = "1M"; try { sessionStorage.setItem("ge_p_hm_h", hz); } catch (e2) {} }
    try { sessionStorage.setItem("ge_p_hm_v", view); } catch (e2) {}
    if (view === "cmp") { sync(); hcShow(hz); } else paint();
  });
  sync();
  if (view === "cmp") hcShow(hz);
  try { tiles = await computeHeatmap(); } catch (e) { tiles = []; }
  loaded = true;
  paint();
}

// ============================================================
//  归一化走势（热力图卡片的第二个视图）：几个品种从窗口第一天起算涨跌 %（第一天 = 0%），按交易日期对齐。
//  只用上面已经下载过的数据（股票 summary.json、黄金石油、欧洲央行汇率），不多下载任何文件，也不用图表库（手画 SVG）。
//  股指的日期由 assets/tradedays.js 还原；某个市场休市的日子沿用它前一天的收盘价；数据结束以后不往后画。
// ============================================================
const HC_N = { "1M": 21, "3M": 63, "1Y": 250 };   // 窗口：多少个交易日（按周一到周五算）
// 颜色跟着品种走（关掉别的也不会换色），顺序固定
const HC = [
  { k: "spx", zh: "标普 500", en: "S&P 500", c: "#2962ff", on: true },
  { k: "ixic", zh: "纳斯达克", en: "NASDAQ", c: "#26a69a", on: true },
  { k: "sse", zh: "上证", en: "SSE", c: "#ef5350", on: true },
  { k: "gold", zh: "黄金", en: "Gold", c: "#f59e0b", on: true },
  { k: "brent", zh: "布伦特", en: "Brent", c: "#a78bfa", on: true },
  { k: "audusd", zh: "澳元/美元", en: "AUD/USD", c: "#06b6d4", on: true },
  { k: "hsi", zh: "恒生", en: "HSI", c: "#ec4899", on: false },
  { k: "audcny", zh: "澳元/人民币", en: "AUD/CNY", c: "#84cc16", on: false }
];
const HC_KEY = "ge_p_hm_cmp";   // 选了哪些品种（存在这个浏览器里，备份时一起导出）
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const hcPct = (v, dp) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(dp) + "%";
// 色块上的文字用深色还是白色：哪个对比度高用哪个（WCAG 相对亮度）
const hcInk = hex => {
  const n = parseInt(hex.slice(1), 16);
  const lin = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const L = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  return (L + 0.05) / 0.05 > 1.05 / (L + 0.05) ? "#131722" : "#ffffff";
};
const HCS = { data: null, active: null, hz: "1M", M: null, v: null, w: 0 };
function hcLoadActive() {
  const def = new Set(HC.filter(s => s.on).map(s => s.k));
  try {
    const a = JSON.parse(localStorage.getItem(HC_KEY) || "null");
    if (Array.isArray(a)) return new Set(a.filter(k => HC.some(s => s.k === k)));
  } catch (e) {}
  return def;
}
// 每个品种：{ d: 日期（升序）, v: 价格, ax: 这一天以前是估算的（黄金的月平均价），exact: 日期是不是准的 }
const computeCompare = once(async () => {
  const st = p => p.then(v => v, () => null);
  const [S, C] = await Promise.all([st(loadStocks()), st(loadCommodities())]);
  const out = {};
  const put = (k, d, v, extra) => {
    const pts = [];
    for (let i = 0; i < d.length; i++) if (ISO_DAY.test(d[i] || "") && fin(v[i]) && v[i] > 0) pts.push([d[i], v[i]]);
    pts.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    if (pts.length > 1) out[k] = Object.assign({ d: pts.map(p => p[0]), v: pts.map(p => p[1]), ax: null, exact: true }, extra);
  };
  for (const [k, y] of [["spx", "^GSPC"], ["ixic", "^IXIC"], ["sse", "000001.SS"], ["hsi", "^HSI"]]) {
    try {
      const s = S.summary.symbols[y], cd = window.GEPDays ? GEPDays.closeDates(s, y) : null;
      if (cd) put(k, cd.dates, s.closes, { exact: cd.exact });
    } catch (e) {}
  }
  try { const b = C.series.brent.daily; put("brent", b.map(o => o.p), b.map(o => o.v)); } catch (e) {}
  // 黄金：每日价格只从 2026 年 11 月开始；更早用月平均价（放在每月 15 日）两头插值，图上画虚线
  try {
    const g = C.series.gold, first = g.daily.length ? g.daily[0].p : null;
    const anchors = g.monthly.filter(o => !first || o.p + "-15" < first);
    put("gold", anchors.map(o => o.p + "-15").concat(g.daily.map(o => o.p)), anchors.map(o => o.v).concat(g.daily.map(o => o.v)),
        { ax: first || "9999-12-31" });
  } catch (e) {}
  // 汇率：fx_daily 是 1 美元换多少澳元、人民币（欧洲央行每天的参考价）
  try {
    const F = C.fxDaily, ok = v => fin(v) && v > 0;
    put("audusd", F.dates, F.AUD.map(a => (ok(a) ? 1 / a : null)));
    put("audcny", F.dates, F.dates.map((_, i) => (ok(F.AUD[i]) && ok(F.CNY[i]) ? F.CNY[i] / F.AUD[i] : null)));
  } catch (e) {}
  return out;
});
// 某一天的值：那天或之前最近一个交易日的收盘（休市沿用前一天）；早于第一天、晚于最后一天都是 null
function hcAt(s, day) {
  const d = s.d, n = d.length;
  if (!n || day < d[0] || day > d[n - 1]) return null;
  let lo = 0, hi = n - 1, i = 0;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (d[m] <= day) { i = m; lo = m + 1; } else hi = m - 1; }
  if (s.ax && day < s.ax && i + 1 < n) {
    const t0 = Date.parse(d[i]), t1 = Date.parse(d[i + 1]), t = Date.parse(day);
    return { v: s.v[i] + (s.v[i + 1] - s.v[i]) * (t1 > t0 ? (t - t0) / (t1 - t0) : 0), a: true };
  }
  return { v: s.v[i], a: false };
}
// 时间轴：截至 end 的 n + 1 个工作日（第一天是起算日）
function hcAxis(end, n) {
  const out = [];
  for (let t = Date.parse(end + "T00:00:00Z"); out.length <= n; t -= 864e5) {
    const w = new Date(t).getUTCDay();
    if (w !== 0 && w !== 6) out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out.reverse();
}
function hcModel(data, hz, active) {
  const ends = Object.values(data).map(s => s.d[s.d.length - 1]).sort();
  if (!ends.length || !HC_N[hz]) return null;
  const axis = hcAxis(ends[ends.length - 1], HC_N[hz]);
  const lines = [];
  for (const def of HC) {
    const s = data[def.k], base = s ? hcAt(s, axis[0]) : null;
    if (!base || !(base.v > 0)) { lines.push({ def, r: null, li: -1, on: active.has(def.k) }); continue; }
    // a = 这一天的价格是估算的（画虚线）；baseEst = 起算日的价格是估算的（之后每个涨跌 % 都标 ≈）
    const r = axis.map(day => { const p = hcAt(s, day); return p ? { v: (p.v / base.v - 1) * 100, a: p.a } : null; });
    let li = -1;
    for (let i = r.length - 1; i >= 0; i--) if (r[i]) { li = i; break; }
    lines.push({ def, r, li, end: r[li].v, lastDay: axis[li], exact: s.exact, ax: s.ax, baseEst: base.a, est: base.a || r[li].a,
                 dash: r.some(p => p && p.a), on: active.has(def.k) });
  }
  return { axis, lines };
}
async function hcShow(hz) {
  HCS.hz = hz;
  if (!HCS.active) HCS.active = hcLoadActive();
  const plot = $("hcPlot");
  if (!plot) return;
  if (!HCS.data) {
    plot.innerHTML = `<div class="skel" style="height:100%"></div>`;
    try { HCS.data = await computeCompare(); } catch (e) { HCS.data = {}; }
  }
  hcPaint();
}
function hcPaint() {
  const wrap = $("hmChartWrap");
  if (!wrap || wrap.hidden || !HCS.data) return;
  HCS.M = hcModel(HCS.data, HCS.hz, HCS.active);
  hcPills();
  hcRender();
  hcNote();
}
// 品种按钮：颜色点 + 名字 + 这段时间的涨跌（兼作图例）
function hcPills() {
  const box = $("hcPills"), M = HCS.M;
  if (!box) return;
  box.innerHTML = HC.map(def => {
    const l = M && M.lines.find(x => x.def.k === def.k), has = !!(l && l.r && l.li > 0), on = HCS.active.has(def.k);
    const val = has ? (l.est ? "≈" : "") + hcPct(l.end, 2) : "—";
    const name = T(def.zh, def.en);
    return `<button type="button" class="hc-pill" data-k="${esc(def.k)}" aria-pressed="${on && has}" style="--sc:${esc(def.c)}"${has ? "" : " disabled"}
      title="${esc(has ? T(`${name}：${val}（点一下${on ? "隐藏" : "显示"}）`, `${name}: ${val} (click to ${on ? "hide" : "show"})`) : T(`${name}：这段时间没有数据`, `${name}: no data for this period`))}">
      <i aria-hidden="true"></i><span>${esc(name)}</span><b>${esc(val)}</b></button>`;
  }).join("");
}
function hcNote() {
  const el = $("hcNote"), M = HCS.M;
  if (!el) return;
  if (!M) { el.textContent = ""; return; }
  const day = d => GEP.fmt.day(d), act = M.lines.filter(l => l.on && l.r && l.li > 0), endDay = M.axis[M.axis.length - 1];
  const parts = [T(`从 ${day(M.axis[0])} 起算（当天 = 0%），按交易日期对齐；某个市场休市的日子沿用它前一天的收盘价。`,
                   `Change since ${day(M.axis[0])} (= 0%), aligned by trading date; on a market's holidays its previous close is carried forward.`)];
  const g = act.find(l => l.def.k === "gold" && (l.dash || l.baseEst));
  if (g) {
    const gd = ISO_DAY.test(g.ax || "") && g.ax < "9999" ? day(g.ax) : null;   // 没有每日金价时整条都是月平均价估算的
    parts.push(!gd ? T("黄金只有月平均价，虚线是按月平均价估算的（标 ≈）。", "Gold has only monthly averages here; the dashed line is estimated from them (marked ≈).")
      : g.dash ? T(`黄金 ${gd} 以前只有月平均价，虚线是按月平均价估算的（标 ≈）。`, `Gold has only monthly averages before ${gd}; the dashed part is estimated from them (marked ≈).`)
      : T(`黄金 ${gd} 以前只有月平均价，起算日的金价是估算的（标 ≈）。`, `Gold has only monthly averages before ${gd}, so its starting price is estimated (marked ≈).`));
  }
  const lag = act.filter(l => l.li < M.axis.length - 2);
  if (lag.length) parts.push(lag.map(l => T(`${l.def.zh}数据到 ${day(l.lastDay)}`, `${l.def.en} data to ${day(l.lastDay)}`)).join(T("；", "; ")) + T("。", "."));
  if (act.some(l => l.exact === false)) parts.push(T("股指的日期是按工作日估算的，节假日前后可能差几天。", "Index dates are estimated from weekdays and may be a few days off around holidays."));
  parts.push(T(`数据到 ${day(endDay)} · 只供参考。`, `Data to ${day(endDay)} · for reference only.`));
  el.textContent = parts.join(" ");
}
// x 轴刻度：1 个月每周一一个；3 个月、1 年每月第一个交易日（窄屏隔开一些）
function hcTicks(axis, hz, pw) {
  const out = [], md = d => GEP.en ? `${Number(d.slice(8))} ${GEP.fmt.monthName(Number(d.slice(5, 7)))}` : `${Number(d.slice(5, 7))}月${Number(d.slice(8))}日`;
  if (hz === "1M") {
    axis.forEach((d, i) => { if (i > 0 && new Date(d + "T00:00:00Z").getUTCDay() === 1) out.push([i, md(d)]); });
    return out;
  }
  const every = hz === "1Y" ? (pw < 360 ? 3 : pw < 620 ? 2 : 1) : 1;
  let k = 0;
  axis.forEach((d, i) => {
    if (i === 0 || d.slice(0, 7) === axis[i - 1].slice(0, 7)) return;
    const m = Number(d.slice(5, 7));
    if (k++ % every) return;
    out.push([i, m === 1 ? d.slice(0, 4) : GEP.en ? GEP.fmt.monthName(m) : m + "月"]);
  });
  return out;
}
function hcRender() {
  const plot = $("hcPlot"), M = HCS.M;
  HCS.v = null;
  if (!plot) return;
  if (!M) { plot.innerHTML = `<p class="m-err hc-empty">${esc(T("数据暂时读不到。", "Data unavailable right now."))}</p>`; return; }
  const act = M.lines.filter(l => l.on && l.r && l.li > 0);
  if (!act.length) {
    plot.innerHTML = `<p class="m-err hc-empty">${esc(T("点上面的品种按钮，至少选一个。", "Tap a series above to show at least one."))}</p>`;
    plot.setAttribute("aria-label", T("归一化走势：没有选品种", "Normalised comparison: no series selected"));
    return;
  }
  const W = Math.max(240, Math.round(plot.clientWidth) || 600), H = Math.max(180, Math.round(plot.clientHeight) || 300);
  HCS.w = W;
  const P = { l: 4, r: 66, t: 10, b: 22 }, n = M.axis.length, pw = W - P.l - P.r, ph = H - P.t - P.b;
  const X = i => P.l + (n > 1 ? i / (n - 1) : 0) * pw;
  let lo = 0, hi = 0;
  for (const l of act) for (const p of l.r) if (p) { if (p.v < lo) lo = p.v; if (p.v > hi) hi = p.v; }
  if (hi - lo < 0.4) { const m = (hi + lo) / 2; lo = Math.min(lo, m - 0.2); hi = Math.max(hi, m + 0.2); }
  const padV = (hi - lo) * 0.08; lo -= padV; hi += padV;
  const Y = v => P.t + (hi - v) / (hi - lo) * ph;
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200].find(s => (hi - lo) / s <= (ph < 200 ? 4 : 6)) || 500;
  const dp = step >= 1 ? 0 : step === 0.25 ? 2 : 1;
  let grid = "", axisTxt = "";
  for (let k = Math.ceil(lo / step); k * step <= hi; k++) {
    const v = k * step, y = Y(v).toFixed(1);
    grid += `<line class="${k === 0 ? "hc-zero" : "hc-grid"}" x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}"/>`;
    axisTxt += `<text class="hc-ax" x="${W - P.r + 8}" y="${(+y + 3.5).toFixed(1)}">${esc(hcPct(k === 0 ? 0 : v, dp))}</text>`;
  }
  let xt = "";
  for (const [i, t] of hcTicks(M.axis, HCS.hz, pw)) {
    const x = X(i);
    if (x < P.l + 16 || x > W - P.r - 16) continue;
    xt += `<line class="hc-grid" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${P.t}" y2="${H - P.b}"/>`
        + `<text class="hc-ax" x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(t)}</text>`;
  }
  // 线：黄金估算的那一段画虚线；先画的在下面
  let paths = "", ends = "";
  for (const l of act) {
    let la = -1;
    l.r.forEach((p, i) => { if (p && p.a) la = i; });
    const seg = (a, b) => {
      let s = "", on = false;
      for (let i = a; i <= b; i++) { const p = l.r[i]; if (!p) { on = false; continue; } s += (on ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.v).toFixed(1); on = true; }
      return s;
    };
    const sty = `stroke:${l.def.c}`;
    if (la >= 0) paths += `<path class="hc-line hc-est" style="${sty}" d="${seg(0, Math.min(la + 1, l.li))}"/>`;
    if (la + 1 < l.li) paths += `<path class="hc-line" style="${sty}" d="${seg(la + 1, l.li)}"/>`;
    ends += `<circle class="hc-end" cx="${X(l.li).toFixed(1)}" cy="${Y(l.end).toFixed(1)}" r="2.5" style="fill:${l.def.c}"/>`;
  }
  // 右边的最新涨跌标签：按高低排开，挤在一起时往上下推开（细线连到真实位置）
  const PH = 17, GAP = 2, pills = act.map(l => ({ l, y0: Y(l.end), y: Y(l.end) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < pills.length; i++) pills[i].y = Math.max(pills[i].y, pills[i - 1].y + PH + GAP);
  const yMax = H - P.b - PH / 2, yMin = P.t + PH / 2 - 6;
  if (pills.length && pills[pills.length - 1].y > yMax) {
    pills[pills.length - 1].y = yMax;
    for (let i = pills.length - 2; i >= 0; i--) pills[i].y = Math.min(pills[i].y, pills[i + 1].y - PH - GAP);
  }
  if (pills.length && pills[0].y < yMin) {
    pills[0].y = yMin;
    for (let i = 1; i < pills.length; i++) pills[i].y = Math.max(pills[i].y, pills[i - 1].y + PH + GAP);
  }
  const px = W - P.r + 4, pwid = P.r - 6;
  const tags = pills.map(({ l, y0, y }) => `<g class="hc-tag">${Math.abs(y - y0) > 1 ? `<path class="hc-lead" d="M${W - P.r} ${y0.toFixed(1)}L${px} ${y.toFixed(1)}" style="stroke:${l.def.c}"/>` : ""}
      <rect x="${px}" y="${(y - PH / 2).toFixed(1)}" width="${pwid}" height="${PH}" rx="3" style="fill:${l.def.c}"/>
      <text x="${(px + pwid / 2).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" style="fill:${hcInk(l.def.c)}">${esc((l.est ? "≈" : "") + hcPct(l.end, Math.abs(l.end) >= 100 ? 0 : Math.abs(l.end) >= 10 ? 1 : 2))}</text></g>`).join("");
  const label = T(`归一化走势，${GEP.fmt.day(M.axis[0])} 到 ${GEP.fmt.day(M.axis[n - 1])}：`, `Normalised comparison, ${GEP.fmt.day(M.axis[0])} to ${GEP.fmt.day(M.axis[n - 1])}: `)
    + act.slice().sort((a, b) => b.end - a.end).map(l => `${T(l.def.zh, l.def.en)} ${hcPct(l.end, 2)}`).join(T("，", ", "))
    + T("。用左右方向键逐日查看。", ". Use the left and right arrow keys to step through the days.");
  plot.setAttribute("aria-label", label);
  plot.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" focusable="false">
      ${grid}${xt}
      <line class="hc-axisline" x1="${W - P.r}" x2="${W - P.r}" y1="${P.t}" y2="${H - P.b}"/>
      <line class="hc-axisline" x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}"/>
      ${axisTxt}${paths}${ends}${tags}
      <g class="hc-cross" visibility="hidden">
        <line class="hc-hair" data-r="v" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}"/>
        <line class="hc-hair" data-r="h" x1="${P.l}" x2="${W - P.r}" y1="0" y2="0"/>
        <g data-r="dots"></g>
        <g class="hc-xtag" data-r="xt"><rect height="17" rx="3" y="${H - P.b + 2}"/><text y="${H - P.b + 14}" text-anchor="middle"></text></g>
        <g class="hc-ytag" data-r="yt"><rect x="${px}" width="${pwid}" height="17" rx="3"/><text x="${(px + pwid / 2).toFixed(1)}" text-anchor="middle"></text></g>
      </g>
    </svg><div class="hc-tip" hidden></div>`;
  const svg = plot.querySelector("svg"), q = r => svg.querySelector(`[data-r="${r}"]`);
  HCS.v = { plot, M, act, X, Y, W, H, P, n, lo, hi, i: null,
    cross: svg.querySelector(".hc-cross"), vl: q("v"), hl: q("h"), dots: q("dots"), xt: q("xt"), yt: q("yt"), tip: plot.querySelector(".hc-tip") };
}
// 十字线：竖线、每条线上的点、底部日期、浮动的图例（按涨跌从高到低排）
function hcAtIndex(i, py) {
  const V = HCS.v;
  if (!V) return;
  i = Math.max(0, Math.min(V.n - 1, i));
  V.i = i;
  const x = V.X(i).toFixed(1), day = V.M.axis[i];
  V.vl.setAttribute("x1", x); V.vl.setAttribute("x2", x);
  let dots = "";
  const rows = V.act.map(l => ({ l, p: l.r[i] }));
  for (const { l, p } of rows) if (p) dots += `<circle class="hc-dot" cx="${x}" cy="${V.Y(p.v).toFixed(1)}" r="4" style="fill:${l.def.c}"/>`;
  V.dots.innerHTML = dots;
  const xtT = V.xt.querySelector("text"), xtR = V.xt.querySelector("rect");
  xtT.textContent = GEP.fmt.day(day);
  const tw = (xtT.getComputedTextLength ? xtT.getComputedTextLength() : 70) + 12;
  const cx = Math.max(V.P.l + tw / 2, Math.min(V.W - V.P.r - tw / 2, +x));
  xtT.setAttribute("x", cx.toFixed(1)); xtR.setAttribute("x", (cx - tw / 2).toFixed(1)); xtR.setAttribute("width", tw.toFixed(1));
  // 横线和右边的数字跟着鼠标的高度（键盘操作时不显示）
  const inPlot = py != null && py >= V.P.t && py <= V.H - V.P.b;
  V.hl.setAttribute("visibility", inPlot ? "visible" : "hidden");
  V.yt.setAttribute("visibility", inPlot ? "visible" : "hidden");
  if (inPlot) {
    V.hl.setAttribute("y1", py.toFixed(1)); V.hl.setAttribute("y2", py.toFixed(1));
    const v = V.hi - (py - V.P.t) / (V.H - V.P.t - V.P.b) * (V.hi - V.lo);
    V.yt.querySelector("rect").setAttribute("y", (py - 8.5).toFixed(1));
    const yT = V.yt.querySelector("text");
    yT.setAttribute("y", (py + 4).toFixed(1)); yT.textContent = hcPct(v, 2);
  }
  V.cross.setAttribute("visibility", "visible");
  rows.sort((a, b) => (b.p ? b.p.v : -Infinity) - (a.p ? a.p.v : -Infinity));
  V.tip.innerHTML = `<div class="hc-tip-d">${esc(GEP.fmt.day(day))}</div>` + rows.map(({ l, p }) =>
    `<div class="hc-tip-r"><i style="background:${esc(l.def.c)}"></i><span>${esc(T(l.def.zh, l.def.en))}</span>`
    + `<b class="${p ? (p.v > 0 ? "up" : p.v < 0 ? "dn" : "") : "na"}">${p ? esc((p.a || l.baseEst ? "≈" : "") + hcPct(p.v, 2)) : "—"}</b></div>`).join("");
  V.tip.hidden = false;
  const rect = V.plot.getBoundingClientRect(), k = rect.width / V.W, pxl = +x * k, tw2 = V.tip.offsetWidth;
  let left = pxl + 14;
  if (left + tw2 > rect.width - 2) left = pxl - 14 - tw2;
  V.tip.style.left = Math.max(2, left) + "px";
  V.tip.style.top = (V.P.t + 2) + "px";
}
function hcHide() {
  const V = HCS.v;
  if (!V) return;
  V.i = null;
  V.cross.setAttribute("visibility", "hidden");
  V.tip.hidden = true;
}
(function hcBind() {
  const plot = $("hcPlot"), pills = $("hcPills");
  if (!plot || !pills) return;
  const fromEvent = e => {
    const V = HCS.v;
    if (!V) return;
    const r = plot.getBoundingClientRect(), sx = V.W / (r.width || V.W);
    const x = (e.clientX - r.left) * sx, y = (e.clientY - r.top) * sx;
    hcAtIndex(Math.round((x - V.P.l) / (V.W - V.P.l - V.P.r) * (V.n - 1)), y);
  };
  plot.addEventListener("pointermove", fromEvent);
  plot.addEventListener("pointerdown", fromEvent);
  // 鼠标移出就收起；手指点完留着（点别处 = 失去焦点时收起），开始上下滚动（pointercancel）也收起
  plot.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") hcHide(); });
  plot.addEventListener("pointercancel", hcHide);
  plot.addEventListener("blur", hcHide);
  plot.addEventListener("focus", () => {
    let kb = false;
    try { kb = plot.matches(":focus-visible"); } catch (e) {}
    if (kb && HCS.v && HCS.v.i == null) hcAtIndex(HCS.v.n - 1);
  });
  plot.addEventListener("keydown", e => {
    const V = HCS.v;
    if (!V) return;
    const cur = V.i == null ? V.n - 1 : V.i;
    const to = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: V.n - 1 }[e.key];
    if (e.key === "Escape") { hcHide(); return; }
    if (to == null) return;
    e.preventDefault();
    hcAtIndex(V.i == null && (e.key === "ArrowLeft" || e.key === "ArrowRight") ? V.n - 1 : to);
  });
  pills.addEventListener("click", e => {
    const b = e.target.closest("button[data-k]");
    if (!b || b.disabled || !HCS.active) return;
    const k = b.dataset.k;
    if (HCS.active.has(k)) HCS.active.delete(k); else HCS.active.add(k);
    try { localStorage.setItem(HC_KEY, JSON.stringify(HC.map(s => s.k).filter(x => HCS.active.has(x)))); } catch (e2) {}
    hcPaint();
  });
  let rT = 0;
  window.addEventListener("resize", () => {
    clearTimeout(rT);
    rT = setTimeout(() => { if (HCS.M && !$("hmChartWrap").hidden && Math.abs(plot.clientWidth - HCS.w) > 2) hcRender(); }, 150);
  });
})();

// ============================================================
//  右栏：央行议息倒计时 + 最新新闻
// ============================================================
const perthDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth" }).format(t);
const BANK = { RBA: ["澳储行", "RBA"], Fed: ["美联储", "Fed"], ECB: ["欧洲央行", "ECB"], PBOC: ["中国央行 LPR", "PBOC LPR"], BoJ: ["日本央行", "BoJ"], BOJ: ["日本央行", "BoJ"], BoE: ["英国央行", "BoE"], BOE: ["英国央行", "BoE"], RBNZ: ["新西兰央行", "RBNZ"] };
const NEWS_CAT = { hot: ["热点", "Top"], politics: ["政治", "Politics"], finance: ["财经", "Business"], cb: ["央行", "Central bank"] };
// 接下来的 3 次议息（珀斯日期），n = 还有几天
function upcomingMeetings(cal) {
  const today = perthDay(new Date()), t0 = Date.parse(today + "T00:00:00Z");
  return (cal.events || []).map(e => ({ ...e, pd: e.utc ? perthDay(new Date(e.utc)) : e.date })).filter(e => e.pd >= today)
    .sort((a, b) => a.pd.localeCompare(b.pd)).slice(0, 3)
    .map(e => ({ ...e, n: Math.round((Date.parse(e.pd + "T00:00:00Z") - t0) / 864e5) }));
}
const countdown = n => n === 0 ? T("今天", "Today") : n === 1 ? T("明天", "Tomorrow") : T(`${n} 天后`, `in ${n}d`);
// 最新的 k 条新闻（不含讲话），优先当前语言
function pickHeadlines(j, k) {
  const key = x => x.t || x.d || "";
  const all = (j.items || []).filter(x => x.kind !== "speech" && x.title && /^https?:\/\//.test(x.url || "")).sort((a, b) => key(b).localeCompare(key(a)));
  const mine = x => (GEP.en ? x.lang !== "zh" || x.title_en : x.lang === "zh");
  const pick = all.filter(mine).slice(0, k);
  for (const x of all) { if (pick.length >= k) break; if (!pick.includes(x)) pick.push(x); }
  return pick.sort((a, b) => key(b).localeCompare(key(a)));
}
async function renderWire() {
  const cbEl = $("wireCb"), nEl = $("wireNews");
  if (!cbEl || !nEl) return;
  loadCalendar().then(cal => {
    const ev = upcomingMeetings(cal);
    cbEl.innerHTML = ev.length ? ev.map(e => {
      const n = e.n, pill = countdown(n);
      return `<a class="cb-item" href="fx.html"><span class="cb-bank">${esc(T(...(BANK[e.bank] || [e.bank, e.bank])))}</span>
        <span class="cb-date">${esc((e.approx ? "≈ " : "") + GEP.fmt.day(e.pd))}</span><span class="cb-pill${n <= 1 ? " soon" : ""}">${esc(pill)}</span></a>`;
    }).join("") : `<p class="m-err">${esc(T("近期没有议息会议数据", "No upcoming meetings listed"))}</p>`;
  }).catch(() => { cbEl.innerHTML = `<p class="m-err">${esc(T("议息日程暂时读不到", "Meeting calendar unavailable"))}</p>`; });
  loadNews().then(j => {
    const pick = pickHeadlines(j, 5);
    nEl.innerHTML = pick.map(x => {
      const when = x.t ? perthTime(x.t) : GEP.fmt.day(x.d);
      const cat = NEWS_CAT[(x.cat || []).find(c => NEWS_CAT[c])] || NEWS_CAT.hot;
      const title = GEP.en && x.title_en ? x.title_en : x.title;
      return `<li><span class="nw-meta"><span class="nw-cat">${esc(T(...cat))}</span>${esc(when || "")}</span>
        <a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(title.length > 120 ? title.slice(0, 118) + "…" : title)}</a></li>`;
    }).join("") || `<li class="m-err">${esc(T("暂时没有新闻", "No news right now"))}</li>`;
  }).catch(() => { nEl.innerHTML = `<li class="m-err">${esc(T("新闻暂时读不到", "News unavailable"))}</li>`; });
}

// ============================================================
//  工具分类筛选（这次打开网页期间记住）
// ============================================================
const FILTERS = [["all", "全部", "All"], ["market", "市场", "Markets"], ["property", "房产", "Property"], ["news", "资讯", "News"], ["personal", "个人", "Personal"]];
function renderFilter() {
  const bar = $("gridFilter");
  if (!bar) return;
  let cur = "all";
  try { const s = sessionStorage.getItem("ge_p_home_cat"); if (FILTERS.some(f => f[0] === s)) cur = s; } catch (e) {}
  const apply = () => {
    bar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.g === cur)));
    $("gridLive").querySelectorAll(".tool").forEach(c => { c.hidden = cur !== "all" && c.dataset.g !== cur; });
  };
  bar.innerHTML = FILTERS.map(([g, zh, en]) => `<button type="button" class="pill" data-g="${g}" aria-pressed="false">${esc(T(zh, en))}</button>`).join("");
  bar.addEventListener("click", e => {
    const b = e.target.closest("button[data-g]");
    if (!b) return;
    cur = b.dataset.g;
    try { sessionStorage.setItem("ge_p_home_cat", cur); } catch (e2) {}
    apply();
  });
  apply();
}

// ============================================================
//  今日早报：只用上面已经下载过的数据现拼（不再多下载任何文件），可复制成 Markdown
// ============================================================
const SRC_NAME = { wiki_en: ["维基百科", "Wikipedia"], wiki_zh: ["维基百科", "Wikipedia"], rba: ["澳储行", "RBA"], fed: ["美联储", "Fed"], ecb: ["欧洲央行", "ECB"],
  boj: ["日本央行", "BoJ"], boe: ["英国央行", "BoE"], boc: ["加拿大央行", "BoC"], snb: ["瑞士央行", "SNB"], bis: ["国际清算银行", "BIS"], site: ["本站", "This site"] };
const perthStamp = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Perth", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).replace(",", "") + T("（珀斯）", " Perth");
const mdText = s => String(s).replace(/([\\`*_[\]|<>])/g, "\\$1");
async function buildBrief() {
  const st = p => p.then(v => v, () => null);
  const [M, S, C, B, R, H, cal, news] = await Promise.all([st(computeMacro()), st(loadStocks()), st(loadCommodities()), st(loadBonds()),
    st(loadCbRates()), st(loadMonthly()), st(loadCalendar()), st(loadNews())]);
  const sec = [];
  // 1. 宏观温度计
  sec.push({ t: T("宏观温度计", "Macro Pulse"), k: "macro",
    score: M && M.cells.length ? M.score : null, zone: M && M.zone, line: M && M.line,
    rows: M ? M.cells.map(c => ({ k: c.k, v: c.v, tag: c.tag, cls: c.cls })) : [] });
  // 2. 核心行情
  const mk = [], f2 = (v, d) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const ch = (a, b) => (a != null && b ? (a / b - 1) * 100 : null);
  const add = fn => { try { const r = fn(); if (r) mk.push(r); } catch (e) {} };
  for (const [y, zh, en] of [["^GSPC", "标普 500", "S&P 500"], ["^IXIC", "纳斯达克", "NASDAQ"]])
    add(() => { const s = S.summary.symbols[y]; return { k: T(zh, en), v: f2(s.c, 2), d: pct(ch(s.c, s.p)), up: s.c - s.p }; });
  for (const [it, zh, en] of [["gold", "黄金", "Gold"], ["brent", "布伦特原油", "Brent"]])
    add(() => { const s = C.series[it], p = s.daily.length ? s.daily : s.monthly, a = last(p), b = p[p.length - 2];
      return { k: T(zh, en), v: "US$" + f2(a.v, a.v >= 1000 ? 0 : 2), d: pct(ch(a.v, b && b.v)), up: b ? a.v - b.v : 0 }; });
  add(() => {
    const F = C.fxDaily, got = [];
    for (let i = F.dates.length - 1; i >= 0 && got.length < 2; i--) if (F.AUD[i] != null && F.CNY[i] != null) got.push(i);
    const cny = i => F.CNY[i] / F.AUD[i], usd = i => 1 / F.AUD[i], [a, b] = got;
    mk.push({ k: T("澳元/人民币", "AUD/CNY"), v: "¥" + cny(a).toFixed(4), d: pct(b != null ? ch(cny(a), cny(b)) : null), up: b != null ? cny(a) - cny(b) : 0 });
    return { k: T("澳元/美元", "AUD/USD"), v: "US$" + usd(a).toFixed(4), d: pct(b != null ? ch(usd(a), usd(b)) : null), up: b != null ? usd(a) - usd(b) : 0 };
  });
  add(() => { const u = B.US["10"], d = u.y1ago ? Math.round((u.latest.value - u.y1ago.value) * 100) : null;
    return { k: T("美债 10Y", "US 10Y"), v: u.latest.value.toFixed(2) + "%", d: d == null ? "—" : sgn(d) + Math.abs(d) + "bp " + T("（1 年）", "(1Y)"), up: d || 0 }; });
  add(() => { const a = R.AU, d = a.prev != null && Math.abs(a.rate - a.prev) > 1e-9 ? a.rate - a.prev : null;
    return { k: T("澳储行利率", "RBA rate"), v: a.rate.toFixed(2) + "%", d: d ? sgn(d) + Math.abs(d).toFixed(2) + T(" 个百分点", " pts") : T("不变", "unchanged"), up: d || 0 }; });
  add(() => { const r = H.filter(x => x[1] === "Perth" && x[2] === "dwelling").sort((a, b) => a[0].localeCompare(b[0])), n = last(r), mo = Number(n[4]);
    return { k: T("珀斯房价中位数", "Perth median"), v: aud(Number(n[3])), d: pct(mo) + T("（月）", " (mo)"), up: mo }; });
  sec.push({ t: T("核心行情快照", "Key Markets"), k: "mkt", rows: mk });
  // 3. 自选（和首页自选同一套算法；地区房价用自选面板已经下载过的文件）
  const W = window.GEPWatch, wl = W ? W.list() : [], hits = [];
  if (W && W.quote) {
    const D = { stocks: S, commodities: C, bonds: B };
    const qs = await Promise.all(wl.map(it => W.quote(it, D).catch(() => null)));
    wl.forEach((it, i) => { if (W.hit(it, qs[i])) hits.push({ k: T(it.label_zh, it.label), v: qs[i].text, tgt: (it.alertDir === "above" ? "≥ " : "≤ ") + it.alertVal }); });
  }
  sec.push({ t: T("自选观察与触发", "Watchlist & Alerts"), k: "wl", hits, n: wl.length, alerts: wl.filter(x => x.alertDir && x.alertVal != null).length });
  // 4. 央行议息
  sec.push({ t: T("近期央行议息", "Upcoming CB Meetings"), k: "cb",
    rows: cal ? upcomingMeetings(cal).map(e => ({ k: T(...(BANK[e.bank] || [e.bank, e.bank])), v: (e.approx ? "≈ " : "") + GEP.fmt.day(e.pd), d: countdown(e.n), soon: e.n <= 1 })) : [] });
  // 5. 要闻
  sec.push({ t: T("今日要闻精选", "Top Headlines"), k: "news",
    rows: news ? pickHeadlines(news, 3).map(x => ({ k: GEP.en && x.title_en ? x.title_en : x.title, url: x.url,
      src: T(...(SRC_NAME[x.src] || [String(x.src || "").toUpperCase(), String(x.src || "").toUpperCase()])), when: x.t ? perthTime(x.t) : GEP.fmt.day(x.d) })) : [] });
  return sec;
}
const NA = () => T("暂无数据", "No data");
function briefHtml(sec) {
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  return sec.map((s, i) => {
    let b = "";
    if (s.k === "macro") {
      b = s.score == null ? `<p class="bf-empty">${esc(NA())}</p>`
        : `<div class="bf-score"><b class="mp-score ${esc(s.zone)}">${s.score}</b><span>/ 100 · ${esc(s.line)}</span></div>
           <div class="bf-chips">${s.rows.map(r => `<span class="bf-chip ${esc(r.cls)}">${esc(r.k)} <b>${esc(r.v)}</b> · ${esc(r.tag)}</span>`).join("")}</div>`;
    } else if (s.k === "mkt" || s.k === "cb") {
      b = s.rows.length ? `<table class="bf-tbl"><tbody>${s.rows.map(r => `<tr><th scope="row">${esc(r.k)}</th><td class="num">${esc(r.v)}</td>
          <td class="num ${s.k === "mkt" ? tone(r.up) : r.soon ? "soon" : ""}">${esc(r.d)}</td></tr>`).join("")}</tbody></table>` : `<p class="bf-empty">${esc(NA())}</p>`;
    } else if (s.k === "wl") {
      b = (s.hits.length ? `<ul class="bf-hits">${s.hits.map(h => `<li><span class="wl-tgt hit">${esc(T("🎯 触达目标", "🎯 Target Hit"))}</span><b>${esc(h.k)}</b><span class="num">${esc(h.v)}</span><small>${esc(h.tgt)}</small></li>`).join("")}</ul>` : "")
        + `<p class="bf-note">${esc(T(`自选 ${s.n} 项 · 设了目标 ${s.alerts} 项 · 触达 ${s.hits.length} 项`, `${s.n} watched · ${s.alerts} with targets · ${s.hits.length} hit`))}</p>`;
    } else {
      b = s.rows.length ? `<ol class="bf-news">${s.rows.map(r => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.k)}</a>
          <span class="bf-meta">${esc(r.src)}${r.when ? " · " + esc(r.when) : ""}</span></li>`).join("")}</ol>` : `<p class="bf-empty">${esc(NA())}</p>`;
    }
    return `<section class="bf-sec"><h3><span class="bf-n">${i + 1}</span>${esc(s.t)}</h3>${b}</section>`;
  }).join("") + `<p class="bf-foot">${esc(T("由本站已下载的数据现算，只供参考，不是投资建议。", "Built from data already on this page — for reference only, not investment advice."))}</p>`;
}
function briefMd(sec) {
  const out = [`# ${T("今日市场早报", "Daily Market Brief")}`, `_${mdText(perthStamp())}_`, ""];
  sec.forEach((s, i) => {
    out.push(`## ${i + 1}. ${mdText(s.t)}`);
    if (s.k === "macro") {
      if (s.score == null) out.push(NA());
      else { out.push(`**${s.score} / 100** — ${mdText(s.line)}`, ""); s.rows.forEach(r => out.push(`- ${mdText(r.k)}: **${mdText(r.v)}** (${mdText(r.tag)})`)); }
    } else if (s.k === "mkt" || s.k === "cb") {
      if (!s.rows.length) out.push(NA());
      else { out.push(s.k === "mkt" ? `| ${T("品种", "Market")} | ${T("最新", "Last")} | ${T("变动", "Move")} |` : `| ${T("央行", "Bank")} | ${T("日期", "Date")} | ${T("倒计时", "Countdown")} |`, "|---|---:|---:|");
        s.rows.forEach(r => out.push(`| ${mdText(r.k)} | ${mdText(r.v)} | ${mdText(r.d)} |`)); }
    } else if (s.k === "wl") {
      s.hits.forEach(h => out.push(`- ${T("🎯 触达目标", "🎯 Target Hit")}: **${mdText(h.k)}** ${mdText(h.v)} (${mdText(h.tgt)})`));
      out.push(T(`自选 ${s.n} 项 · 设了目标 ${s.alerts} 项 · 触达 ${s.hits.length} 项`, `${s.n} watched · ${s.alerts} with targets · ${s.hits.length} hit`));
    } else {
      if (!s.rows.length) out.push(NA());
      s.rows.forEach((r, k) => out.push(`${k + 1}. [${mdText(r.k)}](${r.url.replace(/[()\s<>]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0"))}) — ${mdText(r.src)}${r.when ? " · " + mdText(r.when) : ""}`));
    }
    out.push("");
  });
  return out.join("\n").trim() + "\n";
}
function initBrief() {
  const btn = $("briefBtn"), bd = $("briefBackdrop"), body = $("briefBody"), copyBtn = $("briefCopyBtn");
  if (!btn || !bd) return;
  let md = "", prevFocus = null, copyTimer = 0;
  const copyLabel = () => { copyBtn.textContent = T("复制 Markdown", "Copy Markdown"); copyBtn.classList.remove("is-done"); };
  const open = async () => {
    if (!bd.hidden) return;
    prevFocus = document.activeElement;
    $("briefTime").textContent = perthStamp();
    copyLabel(); copyBtn.disabled = true; md = "";
    body.innerHTML = `<div class="skel" style="height:90px"></div><div class="skel" style="height:160px;margin-top:12px"></div>`;
    bd.hidden = false; document.body.classList.add("brief-open");
    $("briefCloseBtn").focus();
    try { const sec = await buildBrief(); if (bd.hidden) return; body.innerHTML = briefHtml(sec); md = briefMd(sec); copyBtn.disabled = false; }
    catch (e) { body.innerHTML = `<p class="m-err">${esc(T("早报暂时生成不了。", "Could not build the brief right now."))}</p>`; }
  };
  const close = () => {
    if (bd.hidden) return;
    bd.hidden = true; document.body.classList.remove("brief-open");
    if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) {} }
  };
  const done = (ok) => {
    copyBtn.textContent = ok ? T("✓ 已复制", "✓ Copied") : T("复制失败，请手动选中", "Copy blocked — select manually");
    copyBtn.classList.toggle("is-done", ok);
    clearTimeout(copyTimer); copyTimer = setTimeout(copyLabel, 2000);
  };
  // 剪贴板被拦时：临时文本框 + execCommand；再不行就把 Markdown 放进可选中的文本框
  const fallback = () => {
    const ta = document.createElement("textarea");
    ta.value = md; ta.setAttribute("readonly", ""); ta.className = "bf-copybox";
    bd.querySelector(".brief-modal").appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    if (ok) ta.remove(); else { body.appendChild(ta); ta.select(); }
    done(ok);
  };
  copyBtn.addEventListener("click", () => {
    if (!md) return;
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(md).then(() => done(true), fallback);
    else fallback();
  });
  btn.addEventListener("click", open);
  $("briefCloseBtn").addEventListener("click", close);
  bd.addEventListener("click", e => { if (e.target === bd) close(); });
  document.addEventListener("keydown", e => {
    if (!bd.hidden) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      return;
    }
    if ((e.key === "b" || e.key === "B") && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const t = e.target, tag = t && t.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
      if (document.querySelector(".cmdk-backdrop:not([hidden]), .kbd-backdrop:not([hidden]), .bak-backdrop:not([hidden])")) return;
      e.preventDefault(); open();
    }
  });
}

render();
renderFilter();
initBrief();
renderHero();
renderMacro();
renderHeatmap();
renderWire();
if (window.GEPWatch) GEPWatch.render($("watchlistPanel"), { stocks: loadStocks(), commodities: loadCommodities(), bonds: loadBonds() });
