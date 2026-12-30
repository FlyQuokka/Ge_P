// ============================================================
//  名称对照
// ============================================================
// 月度数据里的城市（data/monthly.csv 的 region 列）
const M_CITIES = {
  "Perth": "珀斯", "Sydney": "悉尼", "Melbourne": "墨尔本", "Brisbane": "布里斯班",
  "Adelaide": "阿德莱德", "Hobart": "霍巴特", "Darwin": "达尔文", "Canberra": "堪培拉"
};
const M_TOTALS = GEP.en ? { "Capital cities": "Capital cities", "National": "National" } : { "Capital cities": "八大首府合计", "National": "全国" };
// 长期数据里的类型和来源
const TYPE_CN = GEP.en ? { house: "Houses", unit: "Units" } : { house: "独立屋", unit: "公寓" };
const SOURCE_CN = {
  abelson2004: T("Abelson & Chung (2004) 论文整理", "Abelson & Chung (2004) paper"),
  abs: T("ABS 季度成交中位价", "ABS quarterly median sale prices"),
  proptrack: T("PropTrack 月度报告中位价", "PropTrack monthly report median"),
  proptrack_est: T("按 PropTrack 年度涨幅反推", "Back-derived from PropTrack annual growth"),
  cpi_q: T("ABS 旧版 CPI（每季度）", "ABS CPI, old quarterly series"),   // 租房：长期租金涨幅图
  cpi_m: T("ABS 新版 CPI（每月）", "ABS monthly CPI")
};
const SERIES_COLORS = ["--series-1", "--series-2", "--series-3", "--series-4"];
const escHtml = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ============================================================
//  数据
// ============================================================
let monthly = {};   // monthly[城市][类型] = [{ m: "2026-10", v: 949000, mo: -0.3, an: 2.4 }, ...]
let growth = { months: [], cities: {} };   // growth.cities[城市] = [年度涨幅, ...]
let mortgageRate = null;   // data/househunt/rates.json 里的 RBA 平均浮动房贷利率
let countries = [];   // data/longrun/countries.json：[{ code: "AU", name: "澳大利亚" }, ...]
let nat = {};         // 全国指数：nat[国家] = [{ p: "1970-Q1", x: 1970.125, n: 名义, r: 实际 }, ...]
let cityData = {};    // 城市长期数据：cityData[国家][城市][类型] = { annual: [...], sub: [...] }，每项 { p, x, v, src }
let charts = {};
let monthlyView = { type: "dwelling", months: 60 };
let growthView = { metric: "price", type: "house", months: 60 };
let lr = { price: "nominal", start: 1970, log: false, type: "house" };   // 长期图表当前的选项
let fx = {};          // 汇率：fx[货币][季度] = 1 美元兑多少该货币
let cpiIdx = {};      // 物价指数：cpiIdx[国家][季度]
let cityNames = {};   // 城市中文名：cityNames["US|New York"] = "纽约"
let cmp = { mode: "level", currency: "USD", price: "nominal", start: 2005,   // 国际对比当前的选项
            slots: ["N|AU", "N|US", "N|CN", "N|XM"] };                       // 4 条线各自选了什么

async function readCsv(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(T("无法读取 ", "Could not load ") + path);
  const lines = (await res.text()).trim().split(/\r?\n/);
  return { head: lines[0].split(","), rows: lines.slice(1).map(l => l.split(",")) };
}

async function loadMonthly() {
  const { rows } = await readCsv("data/monthly.csv");
  for (const [m, region, type, median, mo, an] of rows) {
    monthly[region] ??= {};
    monthly[region][type] ??= [];
    monthly[region][type].push({ m, v: Number(median), mo: Number(mo), an: Number(an) });
  }
  for (const r in monthly) for (const t in monthly[r]) monthly[r][t].sort((a, b) => a.m.localeCompare(b.m));
}

async function loadGrowth() {
  const { head, rows } = await readCsv("data/annual_growth.csv");
  growth.months = rows.map(r => r[0]);
  head.slice(1).forEach((city, i) => growth.cities[city] = rows.map(r => Number(r[i + 1])));
}

async function loadRates() {
  try {
    const res = await fetch("data/househunt/rates.json", { cache: "no-store" });
    if (!res.ok) return;
    const j = await res.json();
    if (j && j.mortgage_variable_new && isFinite(j.mortgage_variable_new.value)) {
      mortgageRate = Number(j.mortgage_variable_new.value);
    }
  } catch (e) {}
}

// 把 "1975"、"2002-Q1"、"2015-03" 这样的时间变成一个数（1975.5、2002.125…），方便画在同一条时间轴上
function periodX(p) {
  const y = Number(p.slice(0, 4));
  if (p.length === 4) return y + 0.5;
  if (p[5] === "Q") return y + (Number(p[6]) - 0.5) / 4;
  return y + (Number(p.slice(5)) - 0.5) / 12;
}
const periodLabel = p => GEP.fmt.period(p);   // 2026 年 10 月 / Oct 2026（assets/i18n.js）

async function loadLongrun() {
  const res = await fetch("data/longrun/countries.json", { cache: "no-store" });
  if (!res.ok) throw new Error(T("无法读取 ", "Could not load ") + "data/longrun/countries.json");
  countries = await res.json();

  const national = await readCsv("data/longrun/national.csv");
  for (const [country, p, n, r] of national.rows) {
    nat[country] ??= [];
    nat[country].push({ p, x: periodX(p), n: Number(n), r: Number(r) });
  }
  for (const c in nat) nat[c].sort((a, b) => a.x - b.x);

  const cities = await readCsv("data/longrun/cities.csv");
  for (const [country, city, type, p, value, src] of cities.rows) {
    cityData[country] ??= {};
    cityData[country][city] ??= {};
    cityData[country][city][type] ??= { annual: [], sub: [] };
    cityData[country][city][type][p.length === 4 ? "annual" : "sub"].push({ p, x: periodX(p), v: Number(value), src });
  }
  for (const c in cityData) for (const city in cityData[c]) for (const t in cityData[c][city]) {
    cityData[c][city][t].annual.sort((a, b) => a.x - b.x);
    cityData[c][city][t].sub.sort((a, b) => a.x - b.x);
  }
}

async function loadCompareData() {
  const res = await fetch("data/longrun/cities.json", { cache: "no-store" });
  if (!res.ok) throw new Error(T("无法读取 ", "Could not load ") + "data/longrun/cities.json");
  for (const c of await res.json()) cityNames[c.country + "|" + c.city] = T(c.name, c.name_en || c.city);

  for (const [cur, p, v] of (await readCsv("data/longrun/fx.csv")).rows) {
    fx[cur] ??= {};
    fx[cur][p] = Number(v);
  }
  for (const [country, p, v] of (await readCsv("data/longrun/cpi.csv")).rows) {
    cpiIdx[country] ??= {};
    cpiIdx[country][p] = Number(v);
  }
}

async function loadLastChecked() {
  try {
    const t = await fetch("data/last_checked.txt", { cache: "no-store" });
    if (!t.ok) return;
    const d = new Date((await t.text()).trim());
    if (!isNaN(d)) document.getElementById("lastChecked").textContent =
      d.toLocaleString(GEP.en ? "en-AU" : "zh-CN", { timeZone: "Australia/Perth" }) + T("（珀斯时间）", " (Perth time)");
  } catch (e) {}
}

// ============================================================
//  小工具
// ============================================================
const mSeries = (region, type) => (monthly[region] && monthly[region][type]) || [];
const last = arr => arr[arr.length - 1];
const quarterLabel = q => GEP.fmt.quarter(q);
const monthLabel = m => GEP.fmt.month(m);
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function money(v) {
  if (v == null) return "—";
  return "$" + Math.round(v).toLocaleString("en-AU");
}
function moneyShort(v) {
  if (v === 0) return "$0";
  if (v >= 1e6) return "$" + (v / 1e6).toFixed(2).replace(/0$/, "").replace(/\.0$/, "") + "m";
  return "$" + Math.round(v / 1000) + "k";
}
function pct(p) {
  if (p == null || isNaN(p)) return "—";
  const arrow = p > 0 ? "▲" : p < 0 ? "▼" : "";
  return (arrow + " " + (p > 0 ? "+" : "") + p.toFixed(1) + "%").trim();
}
// 横轴只在每年第一个月/季度的位置写年份；时间跨度长时隔几年写一次
function yearTick(label, years) {
  if (!/-(01|Q1)$/.test(label)) return "";
  const year = Number(label.slice(0, 4));
  const step = years > 16 ? 4 : years > 8 ? 2 : 1;
  return year % step === 0 ? year : "";
}
// 在已有的月度记录里找最高的中位价
function peakOf(arr) {
  let peak = arr[0];
  for (const p of arr) if (p.v >= peak.v) peak = p;   // 相同时取较晚的月份
  const now = last(arr);
  return { month: peak.m, value: peak.v, drop: (now.v - peak.v) / peak.v * 100, atPeak: peak.v === now.v };
}

// 80% 贷款、30 年等额本息的估算月供（用于顶部「实际买房价格」卡片）
function estMonthlyPayment(price, ratePct) {
  if (!price || !ratePct) return null;
  const principal = price * 0.8;
  const r = ratePct / 100 / 12, n = 360;
  return principal * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

// 延展后的月度「全部住宅」中位价序列：
//   2025-09 起为每月报告实际公布值（est: false）；
//   更早月份以最新 12 个月为基准，结合 PropTrack 官方历年同比涨幅逐年反推至 2014-02（est: true）。
function extendedMonthly(city) {
  const pub = mSeries(city, "dwelling");
  if (!pub.length) return [];
  const gArr = growth.cities[city];
  if (!gArr || !growth.months.length) return pub.map(p => ({ m: p.m, v: p.v, est: false }));
  const gMap = {};
  growth.months.forEach((m, i) => { if (isFinite(gArr[i])) gMap[m] = gArr[i]; });
  const estMap = {};
  pub.slice(-12).forEach(p => { estMap[p.m] = p.v; });
  for (let i = growth.months.length - 1; i >= 0; i--) {
    const m = growth.months[i], g = gMap[m];
    const prev = shiftPeriod(m, -12);
    if (estMap[m] != null && estMap[prev] == null && g != null && (1 + g / 100) > 0) {
      estMap[prev] = Math.round(estMap[m] / (1 + g / 100));
    }
  }
  const firstPub = pub[0].m;
  const hist = Object.keys(estMap).filter(m => m < firstPub).sort()
    .map(m => ({ m, v: estMap[m], est: true }));
  return hist.concat(pub.map(p => ({ m: p.m, v: p.v, est: false })));
}

// 独立屋 / 公寓的真实成交价序列：ABS 季度成交中位价（2002 起）+ 晚于最新 ABS 季度的 PropTrack 月度公布值
function actualTypePoints(city, type) {
  const absSub = cityEntry("AU", city, type).sub || [];
  const pts = absSub.map(o => ({ p: o.p, x: o.x, y: o.v, src: o.src }));
  let lastAbsEnd = -Infinity;
  if (absSub.length) {
    const lp = last(absSub).p;
    lastAbsEnd = Number(lp.slice(0, 4)) + Number(lp[6]) / 4;
  }
  const mp = mSeries(city, type);
  for (const o of mp) {
    const x = periodX(o.m);
    if (x > lastAbsEnd) pts.push({ p: o.m, x, y: o.v, src: "proptrack" });
  }
  return pts;
}

// ============================================================
//  顶部数字（月度）
// ============================================================
function renderTiles() {
  const dw = mSeries("Perth", "dwelling");
  const now = last(dw);
  const houseArr = mSeries("Perth", "house").filter(p => p.m === now.m);
  const unitArr = mSeries("Perth", "unit").filter(p => p.m === now.m);
  const houseNow = houseArr.length ? last(houseArr) : null;
  const unitNow = unitArr.length ? last(unitArr) : null;

  document.getElementById("latest").textContent =
    T("最新数据：", "Latest data: ") + monthLabel(now.m) + T(" · 来源 realestate.com.au (PropTrack)、ABS", " · sources: realestate.com.au (PropTrack), ABS");

  const peak = peakOf(dw);
  const peakLine = peak.atPeak
    ? `<p class="peak">${T(`目前处于 ${monthLabel(dw[0].m)}以来的最高点`, `At the highest level since ${monthLabel(dw[0].m)}`)}</p>`
    : `<p class="peak">${T(`比 ${monthLabel(peak.month)}的高点 ${money(peak.value)} 低 <b>${Math.abs(peak.drop).toFixed(1)}%</b>（少 ${money(peak.value - now.v)}）`,
        `<b>${Math.abs(peak.drop).toFixed(1)}%</b> below the ${monthLabel(peak.month)} peak of ${money(peak.value)} (${money(peak.value - now.v)} less)`)}</p>`;

  const buyCostLine = (price, extra) => {
    const dep = money(price * 0.2);
    const pmt = estMonthlyPayment(price, mortgageRate);
    const pmtTxt = pmt
      ? T(` · 月供约 <b>${money(pmt)}</b>（${mortgageRate.toFixed(1)}%）`, ` · ~<b>${money(pmt)}</b>/mo (${mortgageRate.toFixed(1)}%)`)
      : "";
    return `<p class="peak">${T(`20% 首付约 <b>${dep}</b>`, `20% deposit ~<b>${dep}</b>`)}${pmtTxt}${extra || ""}</p>`;
  };

  const houseExtra = houseNow ? buyCostLine(houseNow.v, "") : "";
  const gapTxt = (houseNow && unitNow)
    ? T(` · 比独立屋少 ${money(houseNow.v - unitNow.v)}`, ` · ${money(houseNow.v - unitNow.v)} less than houses`)
    : "";
  const unitExtra = unitNow ? buyCostLine(unitNow.v, gapTxt) : "";

  const tile = (title, arr, extra) => {
    if (!arr.length) return "";
    const p = last(arr);
    return `<div class="card tile">
      <div class="label">${title}</div>
      <div class="value">${money(p.v)}</div>
      <div class="deltas">
        <span>${T("月度", "Month")} <b>${pct(p.mo)}</b></span>
        <span>${T("年度", "Year")} <b>${pct(p.an)}</b></span>
      </div>${extra || ""}
    </div>`;
  };
  document.getElementById("tiles").innerHTML =
    tile(T("Perth 独立屋 House", "Perth houses"), houseArr, houseExtra) +
    tile(T("Perth 公寓 Unit", "Perth units"), unitArr, unitExtra) +
    tile(T("Perth 全部住宅中位价", "Perth all dwellings"), dw, peakLine);
}

// ============================================================
//  通用折线图
// ============================================================
function lineChart(canvasId, labels, datasets, opt) {
  if (!window.Chart) return;
  if (charts[canvasId]) charts[canvasId].destroy();
  charts[canvasId] = new Chart(document.getElementById(canvasId), {
    type: "line",
    data: {
      labels,
      datasets: datasets.map(d => {
        const showPts = d.points != null ? d.points : opt.points;
        return {
          label: d.label,
          data: d.values,
          borderColor: css(d.color),
          backgroundColor: css(d.color),
          borderWidth: d.width || 2,
          borderDash: d.dash || [],
          pointRadius: showPts ? 3.5 : 0,
          pointBorderWidth: showPts ? 2 : 0,
          pointBorderColor: css("--surface"),
          pointHoverRadius: 6,
          pointHoverBorderWidth: 2,
          pointHoverBorderColor: css("--surface"),
          tension: 0.2,
          spanGaps: d.spanGaps != null ? d.spanGaps : true
        };
      })
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: css("--surface"),
          titleColor: css("--ink"),
          bodyColor: css("--ink-2"),
          borderColor: css("--axis"),
          borderWidth: 1,
          padding: 10,
          boxPadding: 4,
          usePointStyle: true,
          filter: item => item.raw != null,
          callbacks: {
            title: items => items.length ? opt.title(items[0].label) : "",
            label: item => " " + item.dataset.label + T("：", ": ") + (item.raw == null ? "—" : opt.value(item.raw))
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: css("--axis") },
          ticks: {
            color: css("--muted"), maxRotation: 0,
            autoSkip: !!opt.autoSkip, maxTicksLimit: opt.autoSkip ? 7 : undefined,
            callback: function (v) { return opt.tick(this.getLabelForValue(v), labels.length); }
          }
        },
        y: {
          grid: { color: ctx => (opt.zeroLine && ctx.tick.value === 0) ? css("--axis") : css("--grid"),
                  lineWidth: ctx => (opt.zeroLine && ctx.tick.value === 0) ? 1.5 : 1 },
          border: { display: false },
          ticks: { color: css("--muted"), maxTicksLimit: 6, callback: v => opt.axis(v) }
        }
      }
    }
  });
}

// ============================================================
//  主图 ①：Perth / 各城市 实际中位价走势（拉长月度 + 独立屋/公寓成交价）
// ============================================================
function renderMonthlyChart() {
  const city = document.getElementById("monthlyCity").value;
  const displayCity = city === "Perth" ? "Perth" : (M_CITIES[city] ? city : M_TOTALS[city]);
  document.getElementById("monthlyCityName").textContent = displayCity;

  const isTotal = !M_CITIES[city];
  const type = isTotal ? "dwelling" : monthlyView.type;
  document.querySelectorAll("#monthlyType button").forEach(b => {
    const dis = isTotal && b.dataset.v !== "dwelling";
    b.disabled = dis;
    b.setAttribute("aria-pressed", b.dataset.v === type);
  });

  const leg = document.getElementById("monthlyLegend");
  const hint = document.getElementById("monthlyHint");
  const sum = document.getElementById("monthlySummary");

  if (type === "dwelling") {
    const full = extendedMonthly(city);
    const n = monthlyView.months ? Math.min(monthlyView.months, full.length) : full.length;
    const arr = full.slice(-n);
    const hasEst = arr.some(p => p.est);
    const hasPub = arr.some(p => !p.est);
    const firstPub = mSeries(city, "dwelling")[0];

    document.getElementById("monthlyTitleSuffix").textContent = T("月度实际中位价", "monthly median price");
    hint.textContent = hasEst
      ? T(`全部住宅（独立屋 + 公寓）：实线为每月报告公布值（${monthLabel(firstPub.m)}起），虚线按 PropTrack 历年年度涨幅反推（最早至 ${monthLabel(full[0].m)}）`,
          `All dwellings (houses + units): solid line from monthly reports (since ${monthLabel(firstPub.m)}), dashed line back-derived from PropTrack annual growth (back to ${monthLabel(full[0].m)})`)
      : T(`全部住宅（独立屋 + 公寓），每月报告公布的数值（该地区无 2015 起年度涨幅历史，仅显示已公布的月度数据）`,
          `All dwellings (houses + units), as published in monthly reports (longer annual-growth history is not published for this region)`);

    leg.innerHTML = hasEst
      ? `<span><i style="background:var(--series-1)"></i>${T("每月报告公布", "Published monthly")}</span>` +
        `<span><i class="dashed"></i>${T("按年度涨幅反推", "Back-derived from annual growth")}</span>`
      : `<span><i style="background:var(--series-1)"></i>${T("每月报告公布", "Published monthly")}</span>`;

    const datasets = [];
    if (hasEst) {
      datasets.push({
        label: T("中位价（反推）", "Median (est.)"),
        color: "--series-1",
        dash: [5, 4],
        points: false,
        spanGaps: false,
        values: arr.map(p => p.est ? p.v : null)
      });
    }
    if (hasPub) {
      datasets.push({
        label: T("中位价（公布）", "Median (published)"),
        color: "--series-1",
        points: arr.length <= 24,
        spanGaps: false,
        values: arr.map(p => !p.est ? p.v : null)
      });
    }

    const shortTick = m => T(m.slice(2, 4) + "年" + Number(m.slice(5)) + "月", GEP.fmt.monthName(Number(m.slice(5))) + " " + m.slice(2, 4));
    lineChart("monthlyChart", arr.map(p => p.m), datasets, {
      autoSkip: arr.length <= 24,
      title: monthLabel,
      value: money,
      axis: moneyShort,
      tick: (m, len) => len <= 24 ? shortTick(m) : yearTick(m, len / 12)
    });

    if (arr.length >= 2) {
      const a = arr[0], b = last(arr), diff = b.v - a.v, chg = (diff / a.v) * 100;
      const sign = diff >= 0 ? "+" : "-";
      sum.innerHTML = T(
        `所选区间（${monthLabel(a.m)} → ${monthLabel(b.m)}）：从 <b>${money(a.v)}</b> 到 <b>${money(b.v)}</b>（<b>${sign}${money(Math.abs(diff))}</b>，${pct(chg)}）`,
        `Selected span (${monthLabel(a.m)} → ${monthLabel(b.m)}): <b>${money(a.v)}</b> to <b>${money(b.v)}</b> (<b>${sign}${money(Math.abs(diff))}</b>, ${pct(chg)})`
      );
    } else sum.textContent = "";
    return;
  }

  // 独立屋 / 公寓 / 独立屋 vs 公寓：使用 ABS 季度真实成交价 + 最新 PropTrack 月度价
  const hPts = actualTypePoints(city, "house");
  const uPts = actualTypePoints(city, "unit");
  const sets = [];
  const pushSplit = (pts, baseLabel, color) => {
    const abs = pts.filter(o => o.src !== "proptrack");
    const pt = pts.filter(o => o.src === "proptrack");
    if (abs.length) sets.push({ label: `${baseLabel} (ABS)`, color, points: abs });
    if (pt.length) sets.push({ label: `${baseLabel} (PropTrack)`, color, dash: [5, 4], pointRadius: 3, points: pt });
  };
  if (type === "split" || type === "house") pushSplit(hPts, T("独立屋", "Houses"), "--series-1");
  if (type === "split" || type === "unit") pushSplit(uPts, T("公寓", "Units"), type === "split" ? "--series-2" : "--series-1");

  const allX = sets.flatMap(s => s.points.map(o => o.x));
  const maxX = allX.length ? Math.max(...allX) : 2027;
  const minX = allX.length ? Math.min(...allX) : 2002;
  const years = monthlyView.months ? monthlyView.months / 12 : 0;
  const start = years ? Math.max(minX, maxX - years) : Math.floor(minX);

  document.getElementById("monthlyTitleSuffix").textContent =
    type === "split" ? T("独立屋 vs 公寓实际成交价", "houses vs units median price")
    : type === "house" ? T("独立屋实际成交价", "house median price")
    : T("公寓实际成交价", "unit median price");
  hint.textContent = T("实线 = ABS 季度过户成交中位价（2002 起）；虚线/圆点 = PropTrack 月度报告中位价（两者统计口径不同，不直接连线）",
                       "Solid = ABS quarterly settlement medians (from 2002); dashed/dots = PropTrack monthly report medians (different methodology, shown unjoined)");
  leg.innerHTML = (type === "split" || type === "house" ? `<span><i style="background:var(--series-1)"></i>${T("独立屋 House", "Houses")}</span>` : "") +
    (type === "split" || type === "unit" ? `<span><i style="background:var(${type === "split" ? "--series-2" : "--series-1"})"></i>${T("公寓 Unit", "Units")}</span>` : "") +
    `<span><i class="dashed"></i>${T("PropTrack 月度报告（不同口径）", "PropTrack monthly (different basis)")}</span>`;

  xyChart("monthlyChart", sets, { start, value: money, axis: moneyShort, showSource: true, events: false, perDataset: true });

  if (type === "split" && hPts.length && uPts.length) {
    const lh = last(hPts), lu = last(uPts), gap = lh.y - lu.y, pctGap = (gap / lu.y) * 100;
    sum.innerHTML = T(
      `最新（${periodLabel(lh.p)}）：独立屋 <b>${money(lh.y)}</b> vs 公寓 <b>${money(lu.y)}</b>，买独立屋比买公寓多花 <b>${money(gap)}</b>（高 ${pctGap.toFixed(0)}%）`,
      `Latest (${periodLabel(lh.p)}): houses <b>${money(lh.y)}</b> vs units <b>${money(lu.y)}</b> — houses cost <b>${money(gap)}</b> (${pctGap.toFixed(0)}%) more`
    );
  } else {
    const pts = (type === "unit" ? uPts : hPts).filter(o => o.x >= start);
    if (pts.length >= 2) {
      const a = pts[0], b = last(pts), diff = b.y - a.y, chg = (diff / a.y) * 100;
      const sign = diff >= 0 ? "+" : "-";
      sum.innerHTML = T(
        `所选区间（${periodLabel(a.p)} → ${periodLabel(b.p)}）：从 <b>${money(a.y)}</b> 到 <b>${money(b.y)}</b>（<b>${sign}${money(Math.abs(diff))}</b>，${pct(chg)}）`,
        `Selected span (${periodLabel(a.p)} → ${periodLabel(b.p)}): <b>${money(a.y)}</b> to <b>${money(b.y)}</b> (<b>${sign}${money(Math.abs(diff))}</b>, ${pct(chg)})`
      );
    } else sum.textContent = "";
  }
}

// ============================================================
//  主图 ③：Perth 与其他城市对比（默认实际买房价格，可一键切年度涨幅）
// ============================================================
function renderGrowthChart() {
  const other = document.getElementById("growthCity").value;
  const metric = growthView.metric;
  const type = growthView.type;
  const typeWrap = document.getElementById("growthType");
  const titleEl = document.getElementById("growthCardTitle");
  const hintEl = document.getElementById("growthHint");
  const legEl = document.getElementById("growthLegend");
  const sumEl = document.getElementById("growthSummary");

  typeWrap.style.display = metric === "price" ? "" : "none";

  if (metric === "growth") {
    titleEl.textContent = T("年度涨幅走势", "Annual growth");
    hintEl.textContent = T("每个月与一年前相比的涨跌幅，全部住宅。线往下走 = 涨势减弱；低于 0% = 比一年前便宜",
                           "Change in each month compared with a year earlier, all dwellings. A falling line = growth slowing; below 0% = cheaper than a year ago");
    legEl.innerHTML = `<span><i style="background:var(--series-1)"></i>Perth</span><span><i style="background:var(--series-2)"></i>${other}</span>`;
    const n = growthView.months || growth.months.length;
    const cut = arr => arr.slice(-n);
    const pCut = cut(growth.cities["Perth"]), oCut = cut(growth.cities[other]), mCut = cut(growth.months);
    lineChart("growthChart", mCut, [
      { label: "Perth", color: "--series-1", values: pCut },
      { label: other, color: "--series-2", values: oCut }
    ], { zeroLine: true,
         title: monthLabel, value: v => (v > 0 ? "+" : "") + v.toFixed(1) + "%", axis: v => v + "%",
         tick: (m, len) => yearTick(m, len / 12) });
    if (mCut.length) {
      const lm = last(mCut), pv = last(pCut), ov = last(oCut);
      sumEl.innerHTML = T(
        `最新（${monthLabel(lm)}）：Perth <b>${pct(pv)}</b> · ${other} <b>${pct(ov)}</b>`,
        `Latest (${monthLabel(lm)}): Perth <b>${pct(pv)}</b> · ${other} <b>${pct(ov)}</b>`
      );
    } else sumEl.textContent = "";
    return;
  }

  // 实际购买价格对比（澳元）
  const typeLabel = type === "house" ? T("独立屋", "houses") : type === "unit" ? T("公寓", "units") : T("全部住宅", "all dwellings");
  titleEl.textContent = T(`Perth vs ${other}：${typeLabel}实际买房价格`, `Perth vs ${other}: actual ${typeLabel} prices`);

  if (type === "dwelling") {
    const pFull = extendedMonthly("Perth"), oFull = extendedMonthly(other);
    const pMap = Object.fromEntries(pFull.map(x => [x.m, x]));
    const oMap = Object.fromEntries(oFull.map(x => [x.m, x]));
    const allM = [...new Set(pFull.map(x => x.m).concat(oFull.map(x => x.m)))].sort();
    const n = growthView.months ? Math.min(growthView.months, allM.length) : allM.length;
    const months = allM.slice(-n);
    const hasEst = months.some(m => (pMap[m] && pMap[m].est) || (oMap[m] && oMap[m].est));

    hintEl.textContent = hasEst
      ? T("全部住宅月度中位价（澳元）：实线为每月报告公布值，虚线按 PropTrack 历年年度涨幅反推",
          "Monthly median for all dwellings (AUD): solid = published monthly reports, dashed = back-derived from PropTrack annual growth")
      : T("全部住宅月度中位价（澳元），每月报告公布值", "Monthly median for all dwellings (AUD), published monthly");
    legEl.innerHTML = `<span><i style="background:var(--series-1)"></i>Perth</span>` +
      `<span><i style="background:var(--series-2)"></i>${other}</span>` +
      (hasEst ? `<span><i class="dashed"></i>${T("虚线 = 按年度涨幅反推", "dashed = back-derived")}</span>` : "");

    const datasets = [];
    if (hasEst) {
      datasets.push({ label: T("Perth（反推）", "Perth (est.)"), color: "--series-1", dash: [5, 4], spanGaps: false, values: months.map(m => pMap[m] && pMap[m].est ? pMap[m].v : null) });
      datasets.push({ label: T(`${other}（反推）`, `${other} (est.)`), color: "--series-2", dash: [5, 4], spanGaps: false, values: months.map(m => oMap[m] && oMap[m].est ? oMap[m].v : null) });
    }
    datasets.push({ label: "Perth", color: "--series-1", spanGaps: false, values: months.map(m => pMap[m] && !pMap[m].est ? pMap[m].v : null) });
    datasets.push({ label: other, color: "--series-2", spanGaps: false, values: months.map(m => oMap[m] && !oMap[m].est ? oMap[m].v : null) });

    lineChart("growthChart", months, datasets, {
      title: monthLabel, value: money, axis: moneyShort,
      tick: (m, len) => yearTick(m, len / 12)
    });

    const lp = last(pFull), lo = last(oFull);
    if (lp && lo) {
      const diff = lp.v - lo.v;
      const cmpTxt = diff === 0 ? T("两者相同", "the same")
        : diff > 0 ? T(`Perth 贵 <b>${money(diff)}</b>`, `Perth is <b>${money(diff)}</b> more`)
        : T(`Perth 便宜 <b>${money(-diff)}</b>`, `Perth is <b>${money(-diff)}</b> cheaper`);
      sumEl.innerHTML = T(
        `最新（${monthLabel(lp.m)}）：Perth <b>${money(lp.v)}</b> vs ${other} <b>${money(lo.v)}</b>（${cmpTxt}）`,
        `Latest (${monthLabel(lp.m)}): Perth <b>${money(lp.v)}</b> vs ${other} <b>${money(lo.v)}</b> (${cmpTxt})`
      );
    } else sumEl.textContent = "";
    return;
  }

  // 独立屋 / 公寓实际成交价对比
  const pPts = actualTypePoints("Perth", type);
  const oPts = actualTypePoints(other, type);
  const allX = pPts.concat(oPts).map(o => o.x);
  const maxX = allX.length ? Math.max(...allX) : 2027;
  const minX = allX.length ? Math.min(...allX) : 2002;
  const years = growthView.months ? growthView.months / 12 : 0;
  const start = years ? Math.max(minX, maxX - years) : Math.floor(minX);

  hintEl.textContent = T("实线 = ABS 季度过户成交中位价（2002 起）；虚线/圆点 = PropTrack 月度报告中位价（口径不同，不直接连线）",
                         "Solid = ABS quarterly settlement medians (from 2002); dashed/dots = PropTrack monthly report medians (different basis, unjoined)");
  legEl.innerHTML = `<span><i style="background:var(--series-1)"></i>Perth</span><span><i style="background:var(--series-2)"></i>${other}</span><span><i class="dashed"></i>${T("PropTrack 月度报告", "PropTrack monthly")}</span>`;
  xyChart("growthChart", [
    { label: "Perth (ABS)", color: "--series-1", points: pPts.filter(o => o.src !== "proptrack") },
    { label: "Perth (PropTrack)", color: "--series-1", dash: [5, 4], pointRadius: 3, points: pPts.filter(o => o.src === "proptrack") },
    { label: `${other} (ABS)`, color: "--series-2", points: oPts.filter(o => o.src !== "proptrack") },
    { label: `${other} (PropTrack)`, color: "--series-2", dash: [5, 4], pointRadius: 3, points: oPts.filter(o => o.src === "proptrack") }
  ].filter(s => s.points.length), { start, value: money, axis: moneyShort, showSource: true, events: false, perDataset: true });

  if (pPts.length && oPts.length) {
    const lp = last(pPts), lo = last(oPts), diff = lp.y - lo.y;
    const cmpTxt = diff === 0 ? T("两者相同", "the same")
      : diff > 0 ? T(`Perth 贵 <b>${money(diff)}</b>`, `Perth is <b>${money(diff)}</b> more`)
      : T(`Perth 便宜 <b>${money(-diff)}</b>`, `Perth is <b>${money(-diff)}</b> cheaper`);
    sumEl.innerHTML = T(
      `最新（${periodLabel(lp.p)}）：Perth ${typeLabel} <b>${money(lp.y)}</b> vs ${other} <b>${money(lo.y)}</b>（${cmpTxt}）`,
      `Latest (${periodLabel(lp.p)}): Perth ${typeLabel} <b>${money(lp.y)}</b> vs ${other} <b>${money(lo.y)}</b> (${cmpTxt})`
    );
  } else sumEl.textContent = "";
}

function renderTable() {
  const month = last(mSeries("Perth", "dwelling")).m;
  const first = mSeries("Perth", "dwelling")[0].m;
  document.getElementById("tableHint").textContent =
    T(`${monthLabel(month)} · 独立屋、公寓与全部住宅实际买房中位价，按独立屋价格从高到低排列；点城市名看它各区的房价`,
      `${monthLabel(month)} · actual median prices for houses, units and all dwellings, sorted by house price; click a city to see its suburb prices`);
  document.getElementById("tablePeakNote").textContent =
    T(`月度 / 年度变化及「较近期高点」（${monthLabel(first)}以来）按全部住宅统计`,
      `Monthly / annual changes and 'vs recent peak' (since ${monthLabel(first)}) are for all dwellings`);

  const latestVal = (region, type) => {
    const arr = mSeries(region, type).filter(p => p.m === month);
    return arr.length ? last(arr).v : null;
  };
  const row = (region, cn, cls) => {
    const arr = mSeries(region, "dwelling");
    if (!arr.length) return "";
    const p = last(arr), peak = peakOf(arr);
    const hv = latestVal(region, "house"), uv = latestVal(region, "unit");
    const peakCell = peak.atPeak ? T("处于高点", "At peak")
      : `${pct(peak.drop)}<span class="city-cn">(${T(peak.month.slice(2, 4) + "年" + Number(peak.month.slice(5)) + "月", GEP.fmt.monthName(Number(peak.month.slice(5))) + " " + peak.month.slice(2, 4))})</span>`;
    const name = M_TOTALS[region] || GEP.en ? cn : region + `<span class="city-cn">${cn}</span>`;
    // 城市名是按钮：点了看这个城市的各区房价（assets/pages/houseprices_suburbs.js 接手）
    return `<tr class="${cls}">
      <td>${M_TOTALS[region] ? name : `<button type="button" class="city-link" data-city="${region}" title="${T("看这个城市各区的房价", "See this city's suburb prices")}">${name}</button>`}</td>
      <td>${money(hv)}</td>
      <td>${money(uv)}</td>
      <td>${money(p.v)}</td>
      <td>${pct(p.mo)}</td>
      <td>${pct(p.an)}</td>
      <td>${peakCell}</td>
    </tr>`;
  };
  const sortVal = c => latestVal(c, "house") ?? last(mSeries(c, "dwelling")).v;
  const cities = Object.keys(M_CITIES).filter(c => mSeries(c, "dwelling").length)
    .sort((a, b) => sortVal(b) - sortVal(a));

  document.getElementById("cityTable").innerHTML =
    cities.map(c => row(c, GEP.en ? c : M_CITIES[c], c === "Perth" ? "perth" : "")).join("") +
    Object.keys(M_TOTALS).map((t, i) => row(t, M_TOTALS[t], "total" + (i === 0 ? " first-total" : ""))).join("");
}

// ============================================================
//  长期数据：计算
// ============================================================
const yearOf = p => Number(p.slice(0, 4));
const isYearStart = p => /-(Q1|01)$/.test(p);
const cityEntry = (country, city, type) =>
  (cityData[country] && cityData[country][city] && cityData[country][city][type]) || { annual: [], sub: [] };
const countryName = code => { const c = countries.find(x => x.code === code) || {}; return T(c.name, c.name_en) || code; };

// 从"按季度存的数据"里取某个时期的数：年份取各季度平均，月份取所在季度。
// 比最后一个季度还晚的时期，用最后一个季度的数；比第一个季度还早的，返回 null（没有数据）
function periodValue(byQuarter, p) {
  if (!byQuarter) return null;
  let keys;
  if (p.length === 4) keys = [1, 2, 3, 4].map(q => p + "-Q" + q);
  else if (p[5] === "Q") keys = [p];
  else keys = [p.slice(0, 4) + "-Q" + Math.ceil(Number(p.slice(5)) / 3)];
  const hits = keys.filter(k => byQuarter[k] != null).map(k => byQuarter[k]);
  if (hits.length) return hits.reduce((a, b) => a + b, 0) / hits.length;
  const all = Object.keys(byQuarter).sort();
  return keys[0] > last(all) ? byQuarter[last(all)] : null;
}
const cpiAt = (country, p) => periodValue(cpiIdx[country], p);
const lastCpiQuarter = country => last(Object.keys(cpiIdx[country] || {}).sort());
// 把某个时期的价钱，按物价换算成最新一个季度的购买力
function toReal(country, p, v) {
  const then = cpiAt(country, p);
  return then ? v * cpiIdx[country][lastCpiQuarter(country)] / then : v;
}
const priceOf = (country, o) => lr.price === "real" ? toReal(country, o.p, o.v) : o.v;

// 价格序列：有季度数据的年份用季度数据，更早的年份用年度数据。val(o) 负责换算（扣除通胀、换货币），算不出来时返回 null
function levelFrom(entry, val) {
  const { annual, sub } = entry;
  let pts = annual;
  if (sub.length) {
    const cutoff = isYearStart(sub[0].p) ? yearOf(sub[0].p) - 1 : yearOf(sub[0].p);
    pts = annual.filter(o => yearOf(o.p) <= cutoff).concat(sub);
  }
  return pts.map(o => ({ x: o.x, p: o.p, src: o.src, y: val(o) })).filter(o => o.y != null);
}

// 涨幅序列：只在同一个来源内部比较（年度比上一年，季度比去年同一季度），不跨来源计算
function growthFrom(entry, val) {
  const { annual, sub } = entry;
  const oneYearEarlier = p => (yearOf(p) - 1) + p.slice(4);
  const yoy = arr => {
    const byPeriod = Object.fromEntries(arr.map(o => [o.p, o]));
    return arr.map(o => {
      const before = byPeriod[oneYearEarlier(o.p)];
      const now = val(o), then = before ? val(before) : null;
      return (now == null || then == null) ? null : { x: o.x, p: o.p, src: o.src, y: (now / then - 1) * 100 };
    }).filter(Boolean);
  };
  const a = yoy(annual), s = yoy(sub);
  if (!s.length) return a;
  const cutoff = isYearStart(s[0].p) ? yearOf(s[0].p) - 1 : yearOf(s[0].p);
  return a.filter(o => yearOf(o.p) <= cutoff).concat(s);
}

const levelSeries = (country, city, type) => levelFrom(cityEntry(country, city, type), o => priceOf(country, o));
const growthSeries = (country, city, type) => growthFrom(cityEntry(country, city, type), o => priceOf(country, o));

// ============================================================
//  历史事件（data/longrun/events.json）
// ============================================================
const REGION_CN = GEP.en ? { global: "Global", AU: "Australia", US: "US", CN: "China", EU: "Europe" }
                         : { global: "全球", AU: "澳洲", US: "美国", CN: "中国", EU: "欧洲" };
let events = [];   // [{ n: 编号, date, region, title, note, x }]，按时间排序
let ev = { show: true, region: "all" };

async function loadEvents() {
  try {
    const res = await fetch("data/longrun/events.json", { cache: "no-store" });
    if (!res.ok) return;   // 没有这个文件就不显示事件，不影响其他图表
    events = (await res.json())
      .map(e => ({ ...e, title: T(e.title, e.title_en), note: T(e.note, e.note_en), x: periodX(e.date) }))
      .sort((a, b) => a.x - b.x)
      .map((e, i) => ({ ...e, n: i + 1 }));
  } catch (e) {}
}

// 事件的时间文字，如"2022 年 2 月起（持续中）"
const eventWhen = e => periodLabel(e.date) +
  (e.end === "ongoing" ? T("起（持续中）", " – ongoing") : e.end ? " – " + periodLabel(e.end) : "");
const eventMatches = e => ev.region === "all" || e.region === ev.region || e.region === "global";
const visibleEvents = () => ev.show ? events.filter(eventMatches) : [];

function renderEventList() {
  document.getElementById("evCount").textContent = events.length;
  document.getElementById("evTable").innerHTML = events.map(e => `
    <tr class="${eventMatches(e) ? "" : "dim"}">
      <td>${e.n}</td><td>${escHtml(eventWhen(e))}</td><td>${escHtml(REGION_CN[e.region] || e.region)}</td>
      <td><b>${escHtml(e.title)}</b><br>${escHtml(e.note)}</td>
    </tr>`).join("");
}

// 图表插件：在图里画竖虚线，并在图的上方放编号标记（离得太近的事件合并成一个标记，如"10–12"）
const eventPlugin = {
  id: "historyEvents",
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: a, scales: { x } } = chart;
    ctx.save();
    // 持续中（或写了结束时间）的事件：从开始到结束涂一层浅色底
    ctx.fillStyle = css("--event-band");
    visibleEvents().forEach(e => {
      if (!e.end) return;
      const x1 = Math.max(a.left, x.getPixelForValue(e.x));
      const x2 = e.end === "ongoing" ? a.right : Math.min(a.right, x.getPixelForValue(periodX(e.end)));
      if (x2 > x1) ctx.fillRect(x1, a.top, x2 - x1, a.bottom - a.top);
    });
    ctx.strokeStyle = css("--event-line");
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    visibleEvents().forEach(e => {
      const px = Math.round(x.getPixelForValue(e.x)) + 0.5;
      if (px < a.left || px > a.right) return;
      ctx.beginPath();
      ctx.moveTo(px, a.top);
      ctx.lineTo(px, a.bottom);
      ctx.stroke();
    });
    ctx.restore();
  },
  afterRender(chart) {
    const box = chart.canvas.parentNode;
    let layer = box.querySelector(".ev-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "ev-layer";
      box.appendChild(layer);
    }
    const { ctx, chartArea: a, scales: { x } } = chart;
    // 量出每个标记文字的实际宽度，用来判断会不会和旁边的标记重叠
    ctx.save();
    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    const labelOf = list => list.length === 1 ? String(list[0].n) : list[0].n + "–" + last(list).n;
    const widthOf = list => Math.max(20, Math.ceil(ctx.measureText(labelOf(list)).width) + 12);
    // 标记排成上下两排，从右往左摆（最新的事件最密，先给它们占位置）：
    // 正对竖线放不下时，允许往左偏一点（最多 MAX_SHIFT 像素）；两排都偏太远才和左边紧挨着的标记合并（如"10–12"）
    const MAX_SHIFT = 24;
    const boxWidth = box.clientWidth;
    const groups = [];                          // 按从左到右的顺序
    const rowLeft = [Infinity, Infinity];       // 每一排最左边已经占到哪里
    visibleEvents().slice().reverse().forEach(e => {
      const px = x.getPixelForValue(e.x);
      if (px < a.left - 1 || px > a.right + 1) return;
      const w = widthOf([e]);
      const ideal = Math.min(px + w / 2, boxWidth - 2);   // 正对着竖线时标记的右边缘（不超出图表右边）
      const options = [0, 1].map(r => ({ row: r, right: Math.min(ideal, rowLeft[r] - 2) }))
        .filter(o => ideal - o.right <= MAX_SHIFT && o.right - w >= 2)
        .sort((p, q) => q.right - p.right);                 // 偏得最少的那一排优先
      if (options.length) {
        const { row, right } = options[0];
        groups.unshift({ list: [e], right, row });
        rowLeft[row] = right - w;
      } else if (groups.length) {
        const g = groups[0];                    // 最近摆上去的、也就是最靠左的那个标记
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

    // 位置没变就不重画标记（鼠标在图上移动时图表会不断重画）
    const key = groups.map(g => labelOf(g.list) + "@" + Math.round(g.left) + "r" + g.row).join("|") + "#" + Math.round(a.top) + "w" + boxWidth;
    if (layer.dataset.key === key) return;
    layer.dataset.key = key;

    // 说明框的宽度和位置：尽量靠着标记展开，但不超出图表左右两边（手机上图表很窄）
    const popWidth = Math.min(260, boxWidth - 8);
    layer.innerHTML = groups.map(g => {
      const text = labelOf(g.list);
      const left = g.left;
      const wanted = left + g.w / 2 > boxWidth / 2 ? left + g.w - popWidth : left;
      const popLeft = Math.max(4, Math.min(boxWidth - popWidth - 4, wanted)) - left;
      const pop = g.list.map(e => `<p><b>${e.n}. ${escHtml(eventWhen(e))} · ${escHtml(e.title)}</b><br>${escHtml(e.note)}</p>`).join("");
      return `<button type="button" class="ev-badge" style="left:${left.toFixed(1)}px;width:${g.w}px;top:${(a.top - 24 - g.row * 23).toFixed(1)}px"` +
             ` aria-label="${escHtml(T("历史事件", "Historical event"))} ${escHtml(text)}">${escHtml(text)}` +
             `<span class="ev-pop" style="left:${popLeft.toFixed(1)}px;width:${popWidth}px">${pop}</span></button>`;
    }).join("");
  }
};

// ============================================================
//  长期数据：画图（横轴是连续的年份，年度和季度数据可以画在一起）
// ============================================================
function xyChart(canvasId, sets, opt) {
  if (!window.Chart) return;
  const xs = [...new Set(sets.flatMap(s => s.points.map(o => o.x)))]
    .filter(x => x >= opt.start).sort((a, b) => a - b);
  const info = {};   // info[x] = { p: 时期, src: 来源 }
  sets.forEach(s => s.points.forEach(o => {
    info[o.x] ??= { p: o.p, src: new Set() };
    info[o.x].src.add(o.src);
  }));
  const niceLogTick = v => {
    const lead = v / Math.pow(10, Math.floor(Math.log10(v) + 1e-9));
    return [1, 2, 5].some(k => Math.abs(lead - k) < 1e-6);
  };
  const isZero = ctx => opt.zeroLine && ctx.tick && ctx.tick.value === 0;
  let endX = xs.length ? last(xs) + 0.25 : opt.start + 1;
  // 显示历史事件时，横轴延长到最新的事件，这样数据还没覆盖到的新事件也能看到（右边会留出一段空白）
  if (opt.events && xs.length) visibleEvents().forEach(e => { endX = Math.max(endX, e.x + 0.15); });
  const span = endX - opt.start;
  const yearStep = span > 40 ? 10 : span > 20 ? 5 : span > 10 ? 2 : 1;   // 横轴每隔几年写一个年份

  if (charts[canvasId]) charts[canvasId].destroy();
  const showEvents = opt.events && visibleEvents().length > 0;
  charts[canvasId] = new Chart(document.getElementById(canvasId), {
    type: "line",
    plugins: opt.events ? [eventPlugin] : [],
    data: {
      datasets: sets.map(s => {
        const byX = new Map(s.points.map(o => [o.x, o.y]));
        return {
          label: s.label,
          // 对比图：每条线只放自己的点；其他图：所有线按同一组时间点对齐，缺的地方留空
          data: opt.perDataset
            ? s.points.filter(o => o.x >= opt.start).map(o => ({ x: o.x, y: o.y, p: o.p }))
            : xs.map(x => ({ x, y: byX.has(x) ? byX.get(x) : null })),
          borderColor: css(s.color),
          backgroundColor: css(s.color),
          borderWidth: 2,
          borderDash: s.dash || [],
          pointRadius: s.pointRadius || 0,
          pointHoverRadius: 5,
          pointHoverBorderWidth: 2,
          pointHoverBorderColor: css("--surface"),
          tension: 0.15,
          spanGaps: s.spanGaps !== false
        };
      })
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      layout: { padding: { top: showEvents ? 50 : 0 } },   // 给事件标记留出位置
      interaction: { mode: opt.perDataset ? "perDataset" : "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: css("--surface"),
          titleColor: css("--ink"),
          bodyColor: css("--ink-2"),
          footerColor: css("--muted"),
          footerFont: { weight: "normal", size: 11 },
          borderColor: css("--axis"),
          borderWidth: 1,
          padding: 10,
          boxPadding: 4,
          usePointStyle: true,
          filter: item => item.parsed.y != null,
          callbacks: {
            title: items => {
              if (!items.length || opt.perDataset) return "";
              const p = info[items[0].parsed.x].p;
              return periodLabel(p) + (p.length === 4 ? T("（全年）", " (full year)") : "");
            },
            label: item => " " + item.dataset.label + (opt.perDataset ? T("（", " (") + periodLabel(item.raw.p) + T("）", ")") : "") + T("：", ": ") + opt.value(item.parsed.y),
            footer: items => {
              if (!opt.showSource || !items.length) return "";
              return T("来源：", "Source: ") + [...info[items[0].parsed.x].src].map(s => SOURCE_CN[s] || s).join(T("；", "; "));
            }
          }
        }
      },
      scales: {
        x: {
          type: "linear",
          min: opt.start,
          max: endX,
          grid: { display: false },
          border: { color: css("--axis") },
          ticks: {
            color: css("--muted"), maxRotation: 0, stepSize: span <= 2.5 ? 0.25 : yearStep, includeBounds: false,
            callback: v => {
              if (span <= 2.5) {
                const yr = Math.floor(v + 1e-6), q = Math.round((v - yr) * 4) + 1;
                if (q < 1 || q > 4) return "";
                return q === 1 ? String(yr) : (span <= 1.6 ? "Q" + q : "");
              }
              return Number.isInteger(v) ? String(v) : "";
            }
          }
        },
        y: {
          type: opt.log ? "logarithmic" : "linear",
          grid: { color: ctx => isZero(ctx) ? css("--axis") : css("--grid"),
                  lineWidth: ctx => isZero(ctx) ? 1.5 : 1 },
          border: { display: false },
          ticks: {
            color: css("--muted"),
            maxTicksLimit: opt.log ? undefined : 6,
            autoSkip: !opt.log,
            callback: v => (opt.log && !niceLogTick(v)) ? "" : opt.axis(v)
          }
        }
      }
    }
  });
}

function renderLongrun() {
  // 说明文字
  const baseQuarter = cpiIdx["AU"] ? periodLabel(lastCpiQuarter("AU")) : "";
  document.getElementById("lrHint").textContent =
    (lr.price === "real"
      ? T("扣除通胀：把过去的价钱按物价换算成今天（" + baseQuarter + "）的购买力，更适合跨几十年比较。",
          "Inflation-adjusted: past prices are converted into today's (" + baseQuarter + ") purchasing power, which is better for comparing across decades.")
      : T("名义价格：当年实际成交的价钱，没有考虑这些年物价上涨。", "Nominal: the actual sale prices at the time, without allowing for inflation since then.")) +
    (lr.log ? T(" 对数坐标：纵轴按倍数排列，线的坡度代表涨得快慢，能看清早年的变化。",
                " Log scale: the vertical axis is in multiples, so the slope shows how fast prices grew and early years are easier to see.") : "");

  const abs = cityEntry("AU", "Perth", "house").sub;
  if (abs.length) document.getElementById("quarter").textContent = T("最新：", "latest: ") + quarterLabel(last(abs).p);

  const priceOpt = { start: lr.start, log: lr.log, value: money, axis: moneyShort, showSource: true, events: true };

  // ① Perth 独立屋与公寓
  xyChart("lrTypeChart", [
    { label: T("独立屋", "Houses"), color: "--series-1", points: levelSeries("AU", "Perth", "house") },
    { label: T("公寓", "Units"), color: "--series-2", points: levelSeries("AU", "Perth", "unit") }
  ], priceOpt);

  // ② Perth 与另一个城市
  const [country, city] = document.getElementById("lrCity").value.split("|");
  document.getElementById("lrCityName").textContent = city;
  document.getElementById("lrGrowthName").textContent = city;
  xyChart("lrCityChart", [
    { label: "Perth", color: "--series-1", points: levelSeries("AU", "Perth", lr.type) },
    { label: city, color: "--series-2", points: levelSeries(country, city, lr.type) }
  ], priceOpt);

  // ③ 年度涨幅
  xyChart("lrGrowthChart", [
    { label: "Perth", color: "--series-1", points: growthSeries("AU", "Perth", lr.type) },
    { label: city, color: "--series-2", points: growthSeries(country, city, lr.type) }
  ], { start: lr.start, zeroLine: true, showSource: true, events: true,
       value: v => (v > 0 ? "+" : "") + v.toFixed(1) + "%", axis: v => v + "%" });
}

// ============================================================
//  国际对比：国家与城市
// ============================================================
const CUR_CN = GEP.en ? { USD: "US dollars", CNY: "Chinese yuan", AUD: "Australian dollars", EUR: "euros" }
                      : { USD: "美元", CNY: "人民币", AUD: "澳元", EUR: "欧元" };
const currencyOf = country => (countries.find(c => c.code === country) || {}).currency;
const countryOfCurrency = cur => (countries.find(c => c.currency === cur) || {}).code;
const cityLabel = (country, city) => cityNames[country + "|" + city] || city;

// 1 美元兑多少某种货币（美元自己是 1）；没有数据时返回 null
const fxPerUsd = (cur, p) => cur === "USD" ? 1 : periodValue(fx[cur], p);

// 鼠标提示：每条线各找离鼠标最近的一个点（各条线的数据频率不同，不能按"第几个点"对齐）
if (window.Chart) {
Chart.Interaction.modes.perDataset = function (chart, e, options, useFinalPosition) {
  const pos = Chart.helpers.getRelativePosition(e, chart);
  const items = [];
  chart.getSortedVisibleDatasetMetas().forEach(meta => {
    let best = null, bestDist = Infinity;
    meta.data.forEach((element, index) => {
      if (element.skip) return;
      const dist = Math.abs(element.getProps(["x"], useFinalPosition).x - pos.x);
      if (dist < bestDist) { bestDist = dist; best = { element, datasetIndex: meta.index, index }; }
    });
    if (best && bestDist < 30) items.push(best);
  });
  return items;
};
}

// 一条线的原始数据。key 形如 "N|US"（美国全国指数）或 "C|US|New York"（纽约）
function cmpSource(key) {
  const [kind, country, city] = key.split("|");
  if (kind === "N") {
    return { country, label: countryName(country),
             entry: { annual: [], sub: (nat[country] || []).map(o => ({ p: o.p, x: o.x, v: o.n, src: "bis" })) } };
  }
  const types = (cityData[country] && cityData[country][city]) || {};
  const type = ["house", "index", "avg_price", "unit"].find(t => types[t]);
  return { country, label: cityLabel(country, city), entry: types[type] || { annual: [], sub: [] } };
}

// 把一个数换算成所选的货币，并按需要扣除通胀；缺汇率或物价数据时返回 null（这个点就不画）
function cmpValue(country, o) {
  let v = o.v, cpiCountry = country;
  if (cmp.currency !== "local") {
    const from = fxPerUsd(currencyOf(country), o.p), to = fxPerUsd(cmp.currency, o.p);
    if (from == null || to == null) return null;
    v = v * to / from;
    cpiCountry = countryOfCurrency(cmp.currency);   // 换成同一种货币后，用这种货币所在国的物价来扣除通胀
  }
  if (cmp.price === "real") {
    const c = cpiAt(cpiCountry, o.p);
    if (c == null) return null;
    v = v / c;
  }
  return v;
}

function renderCompare() {
  const late = [];
  let sets = [];
  cmp.slots.forEach((key, i) => {
    if (!key) return;
    const src = cmpSource(key);
    const val = o => cmpValue(src.country, o);
    const pts = (cmp.mode === "growth" ? growthFrom(src.entry, val) : levelFrom(src.entry, val))
      .filter(o => o.x >= cmp.start);
    if (!pts.length) return;
    if (cmp.mode === "level" && pts[0].x > cmp.start + 2) {   // 数据比所选起点晚两年以上：不画，提示换起点
      late.push(src.label + T("（" + yearOf(pts[0].p) + " 年起）", " (from " + yearOf(pts[0].p) + ")"));
      return;
    }
    sets.push({ label: src.label, color: SERIES_COLORS[i], points: pts });
  });

  // 指数模式：所有要画的线都有数据的第一个时点算作 100
  let chartStart = cmp.start, baseLabel = "";
  if (cmp.mode === "level" && sets.length) {
    const baseSet = sets.reduce((a, b) => (b.points[0].x > a.points[0].x ? b : a));
    const baseX = baseSet.points[0].x;
    baseLabel = periodLabel(baseSet.points[0].p);
    chartStart = Math.floor(baseX);
    sets.forEach(s => {
      s.points = s.points.filter(o => o.x >= baseX);
      const base = s.points.length ? s.points[0].y : 1;
      s.points = s.points.map(o => ({ ...o, y: o.y / base * 100 }));
    });
    sets = sets.filter(s => s.points.length);
  }

  const currencyText = cmp.currency === "local" ? T("各自本币", "each in its own currency")
    : T("换算成", "converted to ") + (CUR_CN[cmp.currency] || cmp.currency);
  const priceText = cmp.price !== "real" ? T("名义价格", "nominal prices")
    : cmp.currency === "local" ? T("扣除各自的通胀", "each adjusted for its own inflation")
    : T("按" + countryName(countryOfCurrency(cmp.currency)) + "的物价扣除通胀", "adjusted for inflation in " + countryName(countryOfCurrency(cmp.currency)));
  document.getElementById("cmpHint").textContent = cmp.mode === "level"
    ? T("把 " + baseLabel + "的房价算作 100，看之后涨到多少（" + currencyText + "，" + priceText + "）",
        "House prices in " + baseLabel + " = 100, showing how far they have risen since (" + currencyText + ", " + priceText + ")")
    : T("与一年前相比的涨跌幅（" + currencyText + "，" + priceText + "）", "Change on a year earlier (" + currencyText + ", " + priceText + ")");
  document.getElementById("cmpNote").textContent =
    (late.length ? T("未显示：" + late.join("、") + "。请选择更晚的起点，或改看年度涨幅。 ",
                     "Not shown: " + late.join(", ") + ". Choose a later start year, or switch to annual change. ") : "") +
    T("想比较涨跌周期，建议选「年度涨幅 + 各自本币 + 扣除通胀」，这样不受汇率波动影响；换算成同一种货币后，曲线里包含了汇率本身的涨跌。",
      "To compare cycles, choose 'Annual change + own currency + inflation-adjusted', which removes exchange-rate swings; once everything is converted to one currency, the lines also include that currency's own ups and downs.");

  xyChart("cmpChart", sets, cmp.mode === "level"
    ? { start: chartStart, perDataset: true, events: true, value: v => v.toFixed(0), axis: v => v }
    : { start: chartStart, perDataset: true, events: true, zeroLine: true,
        value: v => (v > 0 ? "+" : "") + v.toFixed(1) + "%", axis: v => v + "%" });
}

function renderAllCharts() {
  renderMonthlyChart();
  renderGrowthChart();
  renderLongrun();
  renderCompare();
}

// ============================================================
//  租房（2026-12-07 加入）：data/rent/ 里的 CSV，由 scripts/update_rent.rb 每天更新
//    monthly.csv / quarterly.csv：新租约周租中位数（各州政府的押金 / 租金数据）
//    cpi_monthly.csv / cpi_quarterly.csv：ABS CPI 里的租金指数（这里只用"比一年前 %"）
//  第一次切到「租房」时才读这些文件
// ============================================================
const RENT_CITIES = ["Perth", "Sydney", "Melbourne", "Brisbane", "Adelaide", "Hobart"];   // 有新租约中位数的城市
const CAPITALS = ["Sydney", "Melbourne", "Brisbane", "Adelaide", "Perth", "Hobart", "Darwin", "Canberra"];
const RENT_COLORS = { Perth: "--series-1", Sydney: "--series-2", Melbourne: "--series-3", Brisbane: "--series-4", Adelaide: "--c-violet", Hobart: "--c-slate" };
let rent = null;          // rent.monthly[城市][房型] = [{ p: "2026-09", v: 中位数, n: 笔数 }]，quarterly 一样；rent.cpiM[城市]._ = [{ p, yoy }]，cpiQ 一样
let rentLoading = null;
let rentType = "all", rentCpiYears = 20;
let buyReady = false;     // 「买房」的数据读好、画过图了

// 新租约的城市名：布里斯班的数字只有布里斯班市，写明
const rentCityName = c => c === "Brisbane" ? T("布里斯班市", "Brisbane City") : (GEP.en ? c : M_CITIES[c] || c);
// 租金指数的城市名（ABS 的布里斯班是整个大布里斯班）
const cpiCityName = c => c === "Australia" ? T("全澳（八大首府）", "Australia (8 capitals)") : (GEP.en ? c : M_CITIES[c] || c);
const rs = (table, city, type = "_") => (rent[table][city] && rent[table][city][type]) || [];
const perWeek = v => money(v) + T(" / 周", " a week");
const signedPct = v => v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(1) + "%";
const quarterShort = q => T(q.slice(0, 4) + " 年第 " + q[6] + " 季", "Q" + q[6] + " " + q.slice(0, 4));
const ordinal = n => n + ([, "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || "th");
// "2026-09" 往前 / 往后 n 个月；"2026-Q3" 往前 / 往后 n 个季度
function shiftPeriod(p, n) {
  const y = Number(p.slice(0, 4));
  if (p[5] === "Q") { const t = y * 4 + Number(p[6]) - 1 + n; return Math.floor(t / 4) + "-Q" + (t % 4 + 1); }
  const t = y * 12 + Number(p.slice(5)) - 1 + n;
  return Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0");
}

async function loadRent() {
  const num = s => (s == null || s === "") ? null : Number(s);
  const table = async name => {
    const { head, rows } = await readCsv(`data/rent/${name}.csv`);
    const out = {};
    for (const r of rows) {
      const o = {};
      head.forEach((h, i) => { o[h] = r[i]; });
      ((out[o.city] ??= {})[o.type || "_"] ??= []).push({ p: o.month || o.quarter, v: num(o.median), n: num(o.count), yoy: num(o.yoy) });
    }
    for (const c in out) for (const t in out[c]) out[c][t].sort((a, b) => a.p.localeCompare(b.p));
    return out;
  };
  const [m, q, cm, cq] = await Promise.all(["monthly", "quarterly", "cpi_monthly", "cpi_quarterly"].map(table));
  rent = { monthly: m, quarterly: q, cpiM: cm, cpiQ: cq };
}

// 最新一个月 ABS 租金指数比一年前涨了多少
function cpiLatest() {
  const month = last(rs("cpiM", "Perth").filter(p => p.yoy != null)).p;
  return { month, of: c => { const p = rs("cpiM", c).find(x => x.p === month); return p ? p.yoy : null; } };
}

function renderRentTiles() {
  const pm = rs("monthly", "Perth", "all").filter(p => p.v != null);
  if (!pm.length || !rs("cpiM", "Perth").length) throw new Error(T("租金数据不完整", "the rent data is incomplete"));
  const now = last(pm), prev = pm.find(p => p.p === shiftPeriod(now.p, -1)), ago = pm.find(p => p.p === shiftPeriod(now.p, -12));
  const change = (a, b) => b ? (a.v - b.v) / b.v * 100 : null;
  const cpi = cpiLatest();
  const ranked = CAPITALS.filter(c => cpi.of(c) != null).sort((a, b) => cpi.of(b) - cpi.of(a));
  const rank = ranked.indexOf("Perth") + 1;
  document.getElementById("rentLatest").textContent =
    T(`最新数据：珀斯新租约 ${monthLabel(now.p)} · ABS 租金指数 ${monthLabel(cpi.month)} · 来源：各州政府押金 / 租金数据、ABS`,
      `Latest data: Perth new leases ${monthLabel(now.p)} · ABS rent index ${monthLabel(cpi.month)} · sources: state government bond and rent data, ABS`);
  const diff = ago ? now.v - ago.v : null;
  const diffText = diff == null ? "" : diff >= 0
    ? T(` · 比一年前每周多 <b>${money(diff)}</b>（一年约多付 ${money(diff * 52)}）`, ` · <b>${money(diff)}</b> a week more than a year ago (about ${money(diff * 52)} a year)`)
    : T(` · 比一年前每周少 <b>${money(-diff)}</b>`, ` · <b>${money(-diff)}</b> a week less than a year ago`);
  document.getElementById("rentTiles").innerHTML = `
    <div class="card tile">
      <div class="label">${T("Perth 新租约周租中位数 · ", "Perth median rent on new leases · ")}${monthLabel(now.p)}</div>
      <div class="value">${money(now.v)}<span class="unit">${T("/ 周", "a week")}</span></div>
      <div class="deltas">
        <span>${T("月度", "Month")} <b>${pct(change(now, prev))}</b></span>
        <span>${T("年度", "Year")} <b>${pct(change(now, ago))}</b></span>
      </div>
      <p class="peak">${T(`约合每月 <b>${money(now.v * 52 / 12)}</b>（周租 × 52 ÷ 12）`, `About <b>${money(now.v * 52 / 12)}</b> a month (weekly × 52 ÷ 12)`)}${diffText}</p>
    </div>
    <div class="card tile">
      <div class="label">${T("Perth 所有租约的租金 · 比一年前", "Perth rent on all leases · vs a year earlier")}</div>
      <div class="value">${signedPct(cpi.of("Perth"))}</div>
      <div class="deltas">
        <span>${T("全澳", "Australia")} <b>${signedPct(cpi.of("Australia"))}</b></span>
        ${rank ? `<span>${T(`八大首府里第 <b>${rank}</b> 高`, `<b>${ordinal(rank)}</b> highest of the ${ranked.length} capitals`)}</span>` : ""}
      </div>
      <p class="peak">${T(`ABS 租金指数，${monthLabel(cpi.month)}。它包括已经在租的老租约，所以比新租约涨得慢、也更平稳`,
        `ABS rent index, ${monthLabel(cpi.month)}. It includes existing leases, so it rises more slowly and smoothly than rent on new leases`)}</p>
    </div>`;
}

function renderRentTable() {
  const cpi = cpiLatest();
  document.getElementById("rentCpiMonth").textContent = T(`（${monthLabel(cpi.month)}）`, ` (${monthLabel(cpi.month)})`);
  const rows = CAPITALS.map(c => {
    const all = rs("quarterly", c, "all").filter(p => p.v != null);
    const q = all.length ? last(all) : null;
    const ago = q && all.find(p => p.p === shiftPeriod(q.p, -4));
    const typ = t => { const p = q && rs("quarterly", c, t).find(x => x.p === q.p); return p && p.v != null ? p.v : null; };
    return { c, q, yoy: ago ? (q.v - ago.v) / ago.v * 100 : null, h3: typ("house3"), u2: typ("unit2"), cpi: cpi.of(c) };
  }).sort((a, b) => (b.q ? b.q.v : -1) - (a.q ? a.q.v : -1));
  const name = c => (GEP.en ? rentCityName(c) : c + `<span class="city-cn">${rentCityName(c)}</span>`) + (c === "Brisbane" ? " *" : "");
  const cell = v => v == null ? "—" : money(v);
  document.getElementById("rentTable").innerHTML = rows.map(r => `<tr class="${r.c === "Perth" ? "perth" : ""}">
      <td>${name(r.c)}</td>
      <td>${r.q ? quarterShort(r.q.p) : "—"}</td>
      <td>${r.q ? money(r.q.v) : "—"}</td>
      <td>${pct(r.yoy)}</td>
      <td>${cell(r.h3)}</td>
      <td>${cell(r.u2)}</td>
      <td>${pct(r.cpi)}</td>
    </tr>`).join("") +
    `<tr class="total first-total"><td>${cpiCityName("Australia")}</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>${pct(cpi.of("Australia"))}</td></tr>`;
}

function renderRentMonthly() {
  const pm = rs("monthly", "Perth", "all").filter(p => p.v != null);
  const count = {};
  pm.forEach(p => { count[p.p] = p.n; });
  lineChart("rentMonthlyChart", pm.map(p => p.p),
    [{ label: T("周租中位数", "Median weekly rent"), color: "--series-1", values: pm.map(p => p.v) }],
    { points: true, autoSkip: true, value: perWeek, axis: v => "$" + v,
      title: m => monthLabel(m) + (count[m] ? T(`（${count[m].toLocaleString("en-AU")} 笔新租约）`, ` (${count[m].toLocaleString("en-AU")} new leases)`) : ""),
      tick: m => T(m.slice(2, 4) + "年" + Number(m.slice(5)) + "月", GEP.fmt.monthName(Number(m.slice(5))) + " " + m.slice(2, 4)) });
}

function renderRentCities() {
  const sets = RENT_CITIES.map(c => ({ c, list: rs("quarterly", c, rentType).filter(p => p.v != null) })).filter(s => s.list.length);
  const quarters = [...new Set(sets.flatMap(s => s.list.map(p => p.p)))].sort();
  document.getElementById("rentLegend").innerHTML = sets.map(s =>
    `<span><i style="background:var(${RENT_COLORS[s.c]})"></i>${rentCityName(s.c)}</span>`).join("");
  const typeName = T({ all: "全部住宅", house3: "三房独立屋", unit2: "两房公寓" }[rentType], { all: "All homes", house3: "3-bedroom houses", unit2: "2-bedroom units" }[rentType]);
  document.getElementById("rentCityHint").textContent = typeName + T("，每季度新签租约的周租中位数", ": median weekly rent on leases signed each quarter") +
    (rentType === "all" ? "" : T("。珀斯的公开数据没有房型，所以这里没有珀斯", ". Perth's open data has no home types, so Perth is not shown"));
  lineChart("rentCityChart", quarters, sets.map(s => {
    const by = new Map(s.list.map(p => [p.p, p.v]));
    return { label: rentCityName(s.c), color: RENT_COLORS[s.c], values: quarters.map(q => by.has(q) ? by.get(q) : null) };
  }), { title: quarterLabel, value: perWeek, axis: v => "$" + v, tick: q => q.endsWith("Q1") ? q.slice(0, 4) : "" });
}

function renderRentCpi() {
  const other = document.getElementById("rentCpiCity").value;
  // 2023 年 6 月以前用旧版每季度的 CPI，之后用新版每月的
  const pts = c => rs("cpiQ", c).filter(p => p.yoy != null && p.p < "2023-Q3").map(p => ({ p: p.p, x: periodX(p.p), y: p.yoy, src: "cpi_q" }))
    .concat(rs("cpiM", c).filter(p => p.yoy != null && p.p >= "2023-07").map(p => ({ p: p.p, x: periodX(p.p), y: p.yoy, src: "cpi_m" })));
  const perth = pts("Perth");
  const end = Math.floor(last(perth).x);
  document.getElementById("rentCpiName").textContent = cpiCityName(other);
  xyChart("rentCpiChart", [
    { label: cpiCityName("Perth"), color: "--series-1", points: perth },
    { label: cpiCityName(other), color: "--series-2", points: pts(other) }
  ], { start: rentCpiYears ? end - rentCpiYears + 1 : Math.floor(perth[0].x), zeroLine: true, showSource: true,
       value: v => (v > 0 ? "+" : "") + v.toFixed(1) + "%", axis: v => v + "%" });
}

function renderRentCharts() {
  renderRentMonthly();
  renderRentCities();
  renderRentCpi();
}

// 切到「租房」：第一次先读数据、放好按钮，之后每次重画图（隐藏时画的图大小不对）
async function showRent() {
  if (!rentLoading) {
    rentLoading = loadRent().then(() => {
      const sel = document.getElementById("rentCpiCity");
      sel.innerHTML = ["Australia", ...CAPITALS.filter(c => c !== "Perth")]
        .map(c => `<option value="${c}">${c === "Australia" || GEP.en ? cpiCityName(c) : c + " " + cpiCityName(c)}</option>`).join("");
      sel.addEventListener("change", renderRentCpi);
      segButtons("rentType", btn => { rentType = btn.dataset.v; renderRentCities(); });
      segButtons("rentCpiRange", btn => { rentCpiYears = Number(btn.dataset.v); renderRentCpi(); });
      renderRentTiles();
      renderRentTable();
    }).catch(e => {
      rent = null;
      document.getElementById("rentLatest").innerHTML = `<span class="error">${escHtml(T("租金数据加载失败：", "Could not load the rent data: ") + e.message)}</span>`;
    });
  }
  await rentLoading;
  if (rent) renderRentCharts();
}

// ============================================================
//  启动
// ============================================================
function segButtons(id, onPick) {
  document.querySelectorAll("#" + id + " button").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#" + id + " button").forEach(b => b.setAttribute("aria-pressed", b === btn));
      onPick(btn);
    });
  });
}

(async function () {
  try {
    await Promise.all([loadMonthly(), loadGrowth(), loadLongrun(), loadCompareData(), loadEvents(), loadRates()]);
  } catch (e) {
    document.getElementById("latest").innerHTML = `<span class="error">${escHtml(T("数据加载失败：", "Could not load the data: ") + e.message)}</span>`;
    return;
  }
  loadLastChecked();

  // 下拉框
  const monthlyCity = document.getElementById("monthlyCity");
  monthlyCity.innerHTML =
    Object.keys(M_CITIES).map(c => `<option value="${c}">${GEP.en ? c : c + " " + M_CITIES[c]}</option>`).join("") +
    Object.keys(M_TOTALS).map(c => `<option value="${c}">${M_TOTALS[c]}</option>`).join("");
  monthlyCity.addEventListener("change", renderMonthlyChart);

  const growthCity = document.getElementById("growthCity");
  growthCity.innerHTML = Object.keys(growth.cities).filter(c => c !== "Perth")
    .map(c => `<option value="${c}">${GEP.en ? c : c + " " + (M_CITIES[c] || "")}</option>`).join("");
  growthCity.addEventListener("change", renderGrowthChart);

  // 长期图表：对比城市下拉框（澳洲各城市）
  const lrCity = document.getElementById("lrCity");
  lrCity.innerHTML = Object.keys(cityData["AU"]).sort().filter(city => city !== "Perth")
    .map(city => `<option value="AU|${city}">${GEP.en ? city : city + " " + cityLabel("AU", city)}</option>`).join("");
  lrCity.value = "AU|Sydney";
  lrCity.addEventListener("change", renderLongrun);
  segButtons("lrPrice", btn => { lr.price = btn.dataset.v; renderLongrun(); });
  segButtons("lrRange", btn => { lr.start = Number(btn.dataset.v); renderLongrun(); });
  segButtons("lrType", btn => { lr.type = btn.dataset.v; renderLongrun(); });
  document.getElementById("lrLog").addEventListener("change", e => { lr.log = e.target.checked; renderLongrun(); });

  // 国际对比：4 条线各一个下拉框（国家来自 countries.json，城市来自 cities.json，有数据的才列出）
  const cityOption = (code, city) => {
    const name = cityLabel(code, city);
    return `<option value="C|${code}|${city}">${GEP.en || name === city || /average/.test(city) ? name : name + " " + city}</option>`;
  };
  const optionGroups =
    `<optgroup label="${T("全国指数", "National indices")}">` +
    countries.map(c => `<option value="N|${c.code}">${T(c.name + "（全国）", (c.name_en || c.code) + " (national)")}</option>`).join("") + `</optgroup>` +
    countries.filter(c => cityData[c.code]).map(c =>
      `<optgroup label="${T(c.name + "的城市", "Cities: " + (c.name_en || c.code))}">` +
      Object.keys(cityNames).map(k => k.split("|")).filter(([code, city]) => code === c.code && cityData[code][city])
        .map(([code, city]) => cityOption(code, city)).join("") + `</optgroup>`).join("");
  const picker = document.getElementById("cmpPicker");
  picker.innerHTML = cmp.slots.map((key, i) =>
    `<label class="slot"><i style="background:var(${SERIES_COLORS[i]})"></i>` +
    `<select data-slot="${i}" aria-label="${T(`第 ${i + 1} 条线`, `Line ${i + 1}`)}"><option value="">${T("（不显示）", "(none)")}</option>${optionGroups}</select></label>`).join("");
  picker.querySelectorAll("select").forEach(sel => {
    sel.value = cmp.slots[sel.dataset.slot];
    sel.addEventListener("change", () => { cmp.slots[sel.dataset.slot] = sel.value; renderCompare(); });
  });

  // 国际对比：货币下拉框（countries.json 里出现过的货币）
  const cmpCurrency = document.getElementById("cmpCurrency");
  const currencies = [...new Set(countries.map(c => c.currency).filter(Boolean))].sort((a, b) => (b === "USD") - (a === "USD"));
  cmpCurrency.innerHTML = `<option value="local">${T("各自本币", "Own currency")}</option>` +
    currencies.map(c => `<option value="${c}">${GEP.en ? c : (CUR_CN[c] || c) + " " + c}</option>`).join("");
  cmpCurrency.value = cmp.currency;
  cmpCurrency.addEventListener("change", () => { cmp.currency = cmpCurrency.value; renderCompare(); });
  segButtons("cmpMode", btn => { cmp.mode = btn.dataset.v; renderCompare(); });
  segButtons("cmpPrice", btn => { cmp.price = btn.dataset.v; renderCompare(); });
  segButtons("cmpStart", btn => { cmp.start = Number(btn.dataset.v); renderCompare(); });

  // 历史事件：开关和地区筛选
  const evShow = document.getElementById("evShow"), evRegion = document.getElementById("evRegion");
  const onEventChange = () => { ev.show = evShow.checked; ev.region = evRegion.value; renderEventList(); renderLongrun(); renderCompare(); };
  evShow.addEventListener("change", onEventChange);
  evRegion.addEventListener("change", onEventChange);
  renderEventList();

  // 主图 ① 和对比图 ③ 的切换按钮
  segButtons("monthlyType", btn => { monthlyView.type = btn.dataset.v; renderMonthlyChart(); });
  segButtons("monthlyRange", btn => { monthlyView.months = Number(btn.dataset.n); renderMonthlyChart(); });
  segButtons("growthMetric", btn => { growthView.metric = btn.dataset.v; renderGrowthChart(); });
  segButtons("growthType", btn => { growthView.type = btn.dataset.v; renderGrowthChart(); });
  segButtons("growthRange", btn => { growthView.months = Number(btn.dataset.n); renderGrowthChart(); });

  renderTiles();
  renderTable();
  renderAllCharts();
  buyReady = true;

  // 系统切换深色/浅色模式时重新画图
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", renderAllCharts);
  window.addEventListener("gep:theme", renderAllCharts);
})();

// 买 / 租 切换（按钮在页面顶部）：切到哪一种就重画那一种的图
window.addEventListener("hp:mode", e => {
  if (e.detail === "rent") showRent();
  else if (buyReady) renderAllCharts();
});
if (document.documentElement.dataset.hpMode === "rent") showRent();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (rent) renderRentCharts(); });
window.addEventListener("gep:theme", () => { if (rent) renderRentCharts(); });
