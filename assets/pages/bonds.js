"use strict";
// ============================================================
//  名称和格式
// ============================================================
const CC = ["US", "DE", "FR", "IT", "GR", "GB", "JP", "CN", "AU"];
const DAILY = ["US", "DE", "GB", "JP", "CN", "AU"];
const NAME = { US: ["美国", "US"], DE: ["德国", "Germany"], FR: ["法国", "France"], IT: ["意大利", "Italy"], GR: ["希腊", "Greece"],
               GB: ["英国", "UK"], JP: ["日本", "Japan"], CN: ["中国", "China"], AU: ["澳洲", "Australia"] };
const POL = { US: "USpol", DE: "XMpol", FR: "XMpol", IT: "XMpol", GR: "XMpol", GB: "GBpol", JP: "JPpol", CN: "CNpol", AU: "AUpol" };
const BANK = { US: ["美联储", "Fed"], DE: ["欧洲央行", "ECB"], FR: ["欧洲央行", "ECB"], IT: ["欧洲央行", "ECB"], GR: ["欧洲央行", "ECB"],
               GB: ["英格兰银行", "Bank of England"], JP: ["日本央行", "Bank of Japan"], CN: ["中国人民银行", "PBOC"], AU: ["澳储行", "RBA"] };
const COLORS = ["--series-1", "--series-2", "--series-3", "--series-4"];
const STORE = "ge_p_bonds";
const nm = c => T(...NAME[c]);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const last = a => a[a.length - 1];
const $ = id => document.getElementById(id);
const r2 = v => v == null || isNaN(v) ? "—" : v.toFixed(2);
const pc = (v, d = 2) => v == null || isNaN(v) ? "—" : v.toFixed(d) + "%";
const sep = () => T("、", ", ");
// 百分点的变化：+0.84 个百分点
const pts = (d, short) => {
  if (d == null || isNaN(d)) return "—";
  const s = (d > 0.004 ? "+" : d < -0.004 ? "−" : "±") + Math.abs(d).toFixed(2);
  return short ? s : s + T(" 个百分点", " pts");
};
const chg = d => `<span class="chg ${d > 0.004 ? "up" : d < -0.004 ? "down" : ""}">${pts(d)}</span>`;
const when = p => !p ? "" : GEP.fmt.period(String(p));
const yr = p => Number(p.slice(0, 4));
const qtr = p => GEP.fmt.quarter(p.slice(0, 4) + "-Q" + (Math.floor((Number(p.slice(5, 7)) - 1) / 3) + 1));
// 两个日期之间相差几年（月份按月中算）
const yearsBetween = (a, b) => periodX(b) - periodX(a);
function periodX(p) {
  const y = Number(p.slice(0, 4)), m = Number(p.slice(5, 7)) || 1;
  if (p.length === 7) return y + (m - 0.5) / 12;
  const d = Number(p.slice(8, 10)) || 1;
  return y + (m - 1) / 12 + (d - 1) / 365.25;
}
// 钱：十亿美元 → “40.83 万亿美元” / “$40.83 trillion”
const usdB = b => b == null ? "—" : T(b >= 1000 ? (b / 1000).toFixed(2) + " 万亿美元" : (b / 1000 * 10000).toFixed(0) + " 亿美元",
                                     b >= 1000 ? "$" + (b / 1000).toFixed(2) + " trillion" : "$" + b.toFixed(0) + " billion");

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
  return { keys, cols };
}
async function load() {
  const get = async p => { const r = await fetch(p, { cache: "no-cache" }); if (!r.ok) throw new Error(p + " " + r.status); return r; };
  const [sm, mo, rc, cv, fi, us] = await Promise.all([
    get("data/bonds/summary.json").then(r => r.json()), get("data/bonds/monthly.csv").then(r => r.text()),
    get("data/bonds/recent.csv").then(r => r.text()), get("data/bonds/curves.json").then(r => r.json()),
    get("data/bonds/fiscal.json").then(r => r.json()), get("data/bonds/us.json").then(r => r.json())]);
  D.S = sm.summary; D.ep = sm.episodes || {}; D.M = parseCsv(mo); D.R = parseCsv(rc); D.C = cv.curves; D.F = fi; D.US = us;
  get("data/last_checked.txt").then(r => r.text()).then(t => { const d = new Date(t.trim()); if (!isNaN(d)) $("lastChecked").textContent = d.toLocaleString(GEP.en ? "en-AU" : "zh-CN"); }).catch(() => {});
}
// 月度表里某一列在某个月的值
const mval = (col, m) => { const i = D.M.keys.indexOf(m); return i < 0 || !D.M.cols[col] ? null : D.M.cols[col][i]; };
const mser = col => (D.M.cols[col] || []).map((v, i) => v == null ? null : { p: D.M.keys[i], v }).filter(Boolean);
// 10 年期月平均：OECD 的数到哪个月，之后接上每日数据的月平均（中国只有每日的）
function tenMonthly(cc) {
  const a = mser(cc + "10m"), b = mser(cc + "10d"), lastA = a.length ? last(a).p : "";
  return a.concat(b.filter(o => o.p > lastA));
}
// 某国某月 10 年期（优先 OECD）
const ten = (cc, m) => { const v = mval(cc + "10m", m); return v != null ? v : mval(cc + "10d", m); };

// ============================================================
//  设置（记在浏览器里）
// ============================================================
const state = { sel: ["US", "FR", "JP", "GB"], slots: {}, tenor: "10", range: 5, hiTenor: "10", curveCc: "US", inflCc: "US", spRange: 10 };
try {
  const s = JSON.parse(localStorage.getItem(STORE) || "null");
  if (s) {
    if (Array.isArray(s.sel) && s.sel.length && s.sel.every(c => CC.includes(c))) state.sel = s.sel.slice(0, 4);
    ["tenor", "hiTenor"].forEach(k => { if (["10", "30", "2"].includes(s[k])) state[k] = s[k]; });
    if ([1, 5, 20, 0].includes(s.range)) state.range = s.range;
    if (DAILY.includes(s.curveCc)) state.curveCc = s.curveCc;
    if (CC.includes(s.inflCc)) state.inflCc = s.inflCc;
  }
} catch (e) {}
state.sel.forEach((c, i) => state.slots[c] = i);
const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ sel: state.sel, tenor: state.tenor, range: state.range, hiTenor: state.hiTenor, curveCc: state.curveCc, inflCc: state.inflCc })); } catch (e) {} };
// 颜色跟着国家走：取消一个国家时，其他国家的颜色不变；新选的用空出来的颜色
const colorOf = c => COLORS[state.slots[c]];
const dashOf = c => state.slots[c] === 3 ? [6, 4] : [];

// ============================================================
//  “多少年来最高”的文字
// ============================================================
const MARK = { monthly: "†", alt25: "‡", alt20: "‡" };
const markOf = (s, h) => s.freq === "monthly" && h.src === "monthly" ? "" : MARK[h.src] || "";
// 表格里：上面一行“约 24 年来最高”，下面小字写那一天和数值（手机上窄一点）
function sinceCell(s, key, ref) {
  const h = s[key];
  if (!h) return "—";
  if (h.none) return esc(T("有数据以来最高", "Record high")) + `<div class="sub">${esc(T(`${yr(h.first)} 年起的数据`, `data since ${yr(h.first)}`))}</div>`;
  const yrs = yearsBetween(h.date, ref), y = Math.floor(yrs), mo = Math.max(1, Math.round(yrs * 12));
  const main = y >= 2 ? T(`约 ${y} 年来最高`, `${y}-year high`)
             : mo >= 11 ? T("约 1 年来最高", "1-year high")
             : T(`约 ${mo} 个月来最高`, `${mo}-month high`);
  return esc(main) + `<div class="sub">${esc(T(`${when(h.date)}（${pc(h.value)}）`, `${when(h.date)} (${pc(h.value)})`) + markOf(s, h))}</div>`;
}
const sinceYears = (s, key, ref) => { const h = s && s[key]; return !h ? null : h.none ? Infinity : yearsBetween(h.date, ref); };
const sinceShort = (s, key, ref) => {
  const h = s[key];
  if (h.none) return T(`有数据以来最高`, `a record`) + (h.first ? T(`（${yr(h.first)} 年起）`, ` (since ${yr(h.first)})`) : "");
  return T(`${yr(h.date)} 年以来最高`, `highest since ${yr(h.date)}`) + markOf(s, h);
};

// ============================================================
//  顶部：九个国家的 10 年期
// ============================================================
function renderTiles() {
  let latestDay = "";
  $("tiles").innerHTML = CC.map(c => {
    const s = D.S[c] && D.S[c]["10"];
    if (!s) return "";
    const L = s.latest, mon = s.freq === "monthly";
    if (!mon && L.date > latestDay) latestDay = L.date;
    const d1 = s.y1ago ? L.value - s.y1ago.value : null;
    const yrs = sinceYears(s, "hiSince", s.hi1y.date);
    const lowNow = s.min && s.min.date === L.date;
    const low1y = !lowNow && s.min && s.lo1y && s.min.date === s.lo1y.date;
    let badge = "";
    if (yrs >= 10) badge = `<span class="hot">▲ ${esc(T("近一年最高：", "Past-year peak: ") + sinceShort(s, "hiSince", s.hi1y.date).replace(/[†‡]$/, ""))}</span>`;
    else if (lowNow) badge = `<span class="cool">▼ ${esc(T(`有数据以来最低（${yr(s.first)} 年起）`, `Record low (data since ${yr(s.first)})`))}</span>`;
    else if (low1y) badge = `<span class="cool">▼ ${esc(T(`近一年创 ${yr(s.first)} 年来最低`, `Past-year low: record since ${yr(s.first)}`))}</span>`;
    return `<div class="card tile">
      <div class="label"><span>${esc(nm(c))}</span><small>${T("10 年期", "10-year")}</small></div>
      <div class="value">${pc(L.value)}</div>
      <div class="when">${esc(mon ? T(`${when(L.date)}平均`, `${when(L.date)} average`) : when(L.date))}</div>
      <div class="line">${T("比一年前", "vs a year ago")} ${chg(d1)}</div>
      <div class="line">${T("近一年最高", "Past-year high")} <b>${pc(s.hi1y.value)}</b>${mon ? "" : `<span class="muted">${esc(T("（", " (") + when(s.hi1y.date).replace(/^\d{4} 年 /, "").replace(/ \d{4}$/, "") + T("）", ")"))}</span>`}</div>
      ${badge}
    </div>`;
  }).join("");
  $("latest").textContent = T(`每日数据更新到 ${when(latestDay)}（法国、意大利、希腊是月平均）。`, `Daily data up to ${when(latestDay)} (France, Italy and Greece are monthly averages).`);
}

// ============================================================
//  几十年来最高的表
// ============================================================
function renderHighs() {
  const t = state.hiTenor;
  document.querySelectorAll("#hiTenor button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === t));
  const rows = CC.filter(c => D.S[c] && D.S[c][t]).map(c => {
    const s = D.S[c][t], mon = s.freq === "monthly";
    const d1 = s.y1ago ? s.latest.value - s.y1ago.value : null;
    return `<tr><td>${esc(nm(c))}${mon ? `<div class="sub">${T("月平均", "monthly avg")}</div>` : ""}</td>
      <td>${pc(s.latest.value)}<div class="sub">${esc(when(s.latest.date))}</div></td>
      <td class="nw">${chg(d1)}</td>
      <td>${pc(s.hi1y.value)}<div class="sub">${esc(when(s.hi1y.date))}</div></td>
      <td class="wrap">${sinceCell(s, "hiSince", s.hi1y.date)}</td></tr>`;
  });
  const miss = CC.filter(c => !(D.S[c] && D.S[c][t])).map(nm);
  $("hiTable").innerHTML = rows.join("");
  const notes = [T("“上一次这么高”：在近一年以前，最近一次收益率不低于近一年最高点的日子。", "“Last time it was this high”: the most recent day, before the past year, when the yield was at least as high as the past-year high.")];
  notes.push(T("† 每日数据不够早，接着在月平均里找（月平均会把短暂的高点抹平）。", "† Daily data does not go back far enough, so the search continues in monthly averages (which smooth out brief peaks)."));
  if (t === "30") notes.push(T("‡ 英国 2016 年以前、日本 1999 年以前没有 30 年期，用 25 / 20 年期代替。", "‡ No 30-year yield for the UK before 2016 or Japan before 1999, so the 25- or 20-year yield is used."));
  if (miss.length) notes.push(T(`没有 ${t} 年期免费官方数据的国家：`, `No free official ${t}-year data: `) + miss.join(sep()) + T("。", "."));
  $("hiNote").textContent = notes.join(" ");
}

// ============================================================
//  图表（Chart.js）
// ============================================================
const charts = {};
// 每条线各取离鼠标最近的一个点（各条线的日期不一定一样：每日、每月、每季）
if (window.Chart) {
Chart.Interaction.modes.eachNearest = function (chart, e) {
  const items = [];
  chart.data.datasets.forEach((ds, di) => {
    const meta = chart.getDatasetMeta(di), el = meta.data;
    if (meta.hidden || !el.length || ds.noTip) return;
    let lo = 0, hi = el.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (el[mid].x < e.x) lo = mid + 1; else hi = mid; }
    let best = -1, bd = Infinity;
    for (const k of [lo - 1, lo]) if (k >= 0 && k < el.length) { const d = Math.abs(el[k].x - e.x); if (d < bd) { bd = d; best = k; } }
    if (best >= 0 && bd < 60) items.push({ element: el[best], datasetIndex: di, index: best });
  });
  return items;
};
}
// 线尾写名字（色弱也分得清是哪一条）
const endLabels = {
  id: "endLabels",
  afterDatasetsDraw(chart) {
    const opt = chart.options.plugins.endLabels;
    if (!opt || !opt.on) return;
    const { ctx, chartArea: a } = chart, list = [];
    chart.data.datasets.forEach((ds, i) => {
      const el = chart.getDatasetMeta(i).data;
      if (!ds.endLabel || !el.length) return;
      const p = el[el.length - 1];
      list.push({ y: p.y, x: p.x, text: ds.endLabel, color: ds.borderColor });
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
// 0 线
const zeroLine = {
  id: "zeroLine",
  beforeDatasetsDraw(chart) {
    if (!chart.options.plugins.zeroLine || !chart.options.plugins.zeroLine.on) return;
    const { ctx, chartArea: a, scales: { y } } = chart;
    const py = Math.round(y.getPixelForValue(0)) + 0.5;
    if (py < a.top || py > a.bottom) return;
    ctx.save(); ctx.strokeStyle = css("--zero"); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke(); ctx.restore();
  }
};
// sets: [{ label, color, points:[{x,y,p}], dash, endLabel, stepped, width, dashAfter }]
function timeChart(id, sets, opt) {
  if (!window.Chart) return;
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
  const xs = sets.flatMap(s => s.points.map(o => o.x));
  if (!xs.length) return;
  const start = opt.start != null ? opt.start : Math.min(...xs);
  const endX = opt.end != null ? opt.end : Math.max(...xs) + 0.01;
  if (!isFinite(start) || !isFinite(endX) || endX <= start) return;
  const span = endX - start;
  const yearStep = span > 60 ? 20 : span > 30 ? 10 : span > 14 ? 5 : span > 6 ? 2 : 1;
  const tickLabel = v => {
    if (span <= 2) {
      const tm = Math.round(v * 12);
      if (Math.abs(v * 12 - tm) >= 1e-6) return "";
      const y = Math.floor(tm / 12), m = ((tm % 12) + 12) % 12;
      return T(String(y).slice(2) + "年" + (m + 1) + "月", GEP.fmt.monthName(m + 1) + " " + String(y).slice(2));
    }
    return Number.isInteger(Math.round(v * 1e6) / 1e6) ? String(Math.round(v)) : "";
  };
  if (charts[id]) charts[id].destroy();
  const surface = css("--surface");
  const anyEnd = opt.endLabels && sets.some(s => s.endLabel);
  charts[id] = new Chart($(id), {
    type: "line",
    plugins: [endLabels, zeroLine],
    data: {
      datasets: sets.map(s => ({
        label: s.label, data: s.points, endLabel: s.endLabel, noTip: s.noTip,
        borderColor: css(s.color), backgroundColor: css(s.color),
        borderWidth: s.width || (s.points.length > 600 ? 1.5 : 2), borderDash: s.dash || [],
        segment: s.dashAfter != null ? { borderDash: c => c.p1.parsed.x > s.dashAfter ? [5, 4] : (s.dash || undefined) } : undefined,
        pointRadius: s.dots ? 2.5 : 0, pointHoverRadius: 5, pointHoverBorderWidth: 2, pointHoverBorderColor: surface,
        tension: 0, spanGaps: s.spanGaps != null ? s.spanGaps : true, stepped: s.stepped || false, fill: false
      }))
    },
    options: {
      maintainAspectRatio: false, animation: false, parsing: false, normalized: true,
      layout: { padding: { right: anyEnd ? 64 : 4 } },
      interaction: { mode: "eachNearest", intersect: false },
      plugins: {
        legend: { display: false }, endLabels: { on: anyEnd }, zeroLine: { on: !!opt.zero },
        tooltip: {
          backgroundColor: surface, titleColor: css("--ink"), bodyColor: css("--ink-2"), borderColor: css("--axis"), borderWidth: 1,
          padding: 10, boxPadding: 4, usePointStyle: true,
          callbacks: {
            title: items => !items.length ? "" : opt.title ? opt.title(items[0].raw.p) : when(items[0].raw.p) + (items[0].raw.p.length === 7 && !opt.noAvg ? T("（月平均）", " (monthly avg)") : ""),
            label: item => {
              const p = item.raw.p, t0 = item.chart.tooltip.dataPoints[0].raw.p;
              return " " + item.dataset.label + T("：", ": ") + opt.value(item.raw.y) + (p !== t0 ? T(`（${when(p)}）`, ` (${when(p)})`) : "");
            }
          }
        }
      },
      scales: {
        x: {
          type: "linear", min: start, max: endX, grid: { display: false }, border: { color: css("--axis") },
          ticks: { color: css("--muted"), maxRotation: 0, includeBounds: false, autoSkip: span <= 2, autoSkipPadding: 14, callback: tickLabel },
          afterBuildTicks: ax => {
            const st = span <= 2 ? Math.max(1, Math.round(span * 2)) : yearStep * 12, t = [];
            for (let m = Math.ceil(ax.min * 12 / st - 1e-9) * st; m / 12 <= ax.max + 1e-9; m += st) t.push({ value: m / 12 });
            ax.ticks = t;
          }
        },
        y: { grid: { color: css("--grid") }, border: { display: false }, beginAtZero: !!opt.fromZero,
             ticks: { color: css("--muted"), maxTicksLimit: 6, callback: opt.axis || (v => v + "%") } }
      }
    }
  });
}
const legendHtml = list => list.map(([c, t, k]) => `<span><i class="${k || ""}" style="background:var(${c});border-color:var(${c})"></i>${esc(t)}</span>`).join("");
const toPts = arr => arr.map(o => ({ x: periodX(o.p), y: o.v, p: o.p }));

// ============================================================
//  走势图
// ============================================================
function renderPicks() {
  $("picks").innerHTML = CC.map(c => {
    const on = state.sel.includes(c);
    const has = state.tenor === "10" || DAILY.includes(c) && (state.tenor !== "30" || c !== "AU");
    return `<button type="button" class="pick" data-c="${c}" aria-pressed="${on}"${!has && !on ? " disabled" : ""}><i style="${on ? `background:var(${colorOf(c)})` : ""}"></i>${esc(nm(c))}</button>`;
  }).join("");
}
function trendSeries(c) {
  const t = state.tenor, daily = state.range > 0 && state.range <= 5;
  if (daily && D.R.cols[c + t]) {
    const col = D.R.cols[c + t];
    return { pts: D.R.keys.map((d, i) => col[i] == null ? null : { x: periodX(d), y: col[i], p: d }).filter(Boolean), monthly: false };
  }
  if (t === "10") return { pts: toPts(tenMonthly(c)), monthly: true };
  return { pts: toPts(mser(c + t + "d")), monthly: true };
}
function renderTrend() {
  document.querySelectorAll("#tenor button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === state.tenor));
  document.querySelectorAll("#range button").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.v) === state.range));
  renderPicks();
  const t = state.tenor;
  const hasTenor = c => state.tenor === "10" || (DAILY.includes(c) && (state.tenor !== "30" || c !== "AU"));
  const sets = [], legend = [], noData = [];
  let endX = 0;
  state.sel.forEach(c => {
    const s = trendSeries(c);
    if (!s.pts.length) { noData.push(nm(c)); return; }
    endX = Math.max(endX, last(s.pts).x);
    const label = nm(c) + (s.monthly && state.range > 0 && state.range <= 5 ? T("（月平均）", " (monthly avg)") : "");
    sets.push({ label, color: colorOf(c), points: s.pts, dash: dashOf(c), endLabel: nm(c) });
    legend.push([colorOf(c), label, state.slots[c] === 3 ? "dash" : ""]);
  });
  $("trendLegend").innerHTML = legendHtml(legend);
  $("trendTitle").textContent = T(`${t} 年期国债收益率`, `${t}-year government bond yields`);
  const daily = state.range > 0 && state.range <= 5;
  $("trendHint").textContent = (daily ? T("每日收益率；法国、意大利、希腊只有月平均。", "Daily yields; France, Italy and Greece are monthly averages only.")
    : T("月平均。10 年期用 OECD 的数（中国用中债每日数据的平均），最近一两个月用每日数据补上。", "Monthly averages. The 10-year uses OECD figures (China: averages of ChinaBond daily data), with the last month or two filled in from daily data."))
    + (noData.length ? T(` ${noData.join("、")}没有 ${t} 年期的免费官方数据${!sets.length ? "，请点选其他国家或切换期限" : ""}。`, ` No free official ${t}-year data for ${noData.join(", ")}${!sets.length ? " — pick another country or switch maturity" : ""}.`) : "")
    + T(" 最多选 4 个国家。", " Pick up to 4 countries.");
  if (!sets.length) {
    if (charts.trendChart) { charts.trendChart.destroy(); delete charts.trendChart; }
    return;
  }
  const start = state.range ? endX - state.range : Math.min(...sets.map(s => s.points[0].x));
  sets.forEach(s => { s.points = s.points.filter(o => o.x >= start - 0.05); });
  timeChart("trendChart", sets, { start, end: endX + (state.range === 1 ? 0.01 : 0.02), value: v => pc(v), endLabels: true });
}

// ============================================================
//  法国的利差
// ============================================================
function renderSpreads() {
  document.querySelectorAll("#spRange button").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.v) === state.spRange));
  const seriesFor = c => D.M.keys.filter(m => mval(c + "10m", m) != null && mval("DE10m", m) != null).map(m => ({ p: m, v: mval(c + "10m", m) - mval("DE10m", m) }));
  const months = D.M.keys.filter(m => ["FR", "DE", "IT", "GR"].every(c => mval(c + "10m", m) != null));
  const frDeMs = D.M.keys.filter(m => mval("FR10m", m) != null && mval("DE10m", m) != null);
  const lastM = last(frDeMs), lastAll = last(months);
  const pairs = [["FR", "DE", "--series-1", T("法国 − 德国", "France − Germany")], ["IT", "DE", "--series-2", T("意大利 − 德国", "Italy − Germany")], ["GR", "DE", "--series-3", T("希腊 − 德国", "Greece − Germany")]];
  const start = state.spRange ? periodX(lastM) - state.spRange : periodX(months[0]) - 0.05;
  const sets = pairs.map(([a, , col, lab]) => ({ label: lab, color: col, points: toPts(seriesFor(a)).filter(o => o.x >= start), endLabel: nm(a) }));
  $("spreadLegend").innerHTML = legendHtml(pairs.map(([, , c, l]) => [c, l + T("（百分点）", " (pts)")]));
  timeChart("spreadChart", sets, { start, value: v => pts(v), axis: v => v.toFixed(1), zero: true, endLabels: true });
  const streak = x => {
    const ms = D.M.keys.filter(m => mval("FR10m", m) != null && mval(x + "10m", m) != null);
    let k = ms.length - 1;
    if (k < 0 || !(mval("FR10m", ms[k]) > mval(x + "10m", ms[k]))) return null;
    while (k > 0 && mval("FR10m", ms[k - 1]) > mval(x + "10m", ms[k - 1])) k--;
    return ms[k];
  };
  const lastOf = c => last(D.M.keys.filter(m => mval(c + "10m", m) != null));
  const sGR = streak("GR"), sIT = streak("IT");
  const fr = mval("FR10m", lastM), de = mval("DE10m", lastM), itM = lastOf("IT"), grM = lastOf("GR");
  const it = mval("IT10m", itM), gr = mval("GR10m", grM);
  let txt = T(`${when(lastM)}平均：法国 ${pc(fr)}，德国 ${pc(de)}（差 +${(fr - de).toFixed(2)} 百分点）；希腊 ${pc(gr)}（${when(grM)}），意大利 ${pc(it)}（${when(itM)}）。`,
              `${when(lastM)} average: France ${pc(fr)}, Germany ${pc(de)} (+${(fr - de).toFixed(2)} pts); Greece ${pc(gr)} (${when(grM)}), Italy ${pc(it)} (${when(itM)}).`);
  txt += sGR ? T(`法国从 ${when(sGR)}起每个月都比希腊高；`, ` France has paid more than Greece every month since ${when(sGR)};`) : T("法国现在比希腊低；", " France currently pays less than Greece;");
  txt += sIT ? T(`从 ${when(sIT)}起比意大利高。`, ` and more than Italy since ${when(sIT)}.`) : T("比意大利低。", " and less than Italy.");
  $("spreadText").textContent = txt;
  D.spread = { lastM, fr, de, it, gr, sGR, sIT, lastAll };
  $("spMonthHead").textContent = T(`${when(lastM)}平均（标注各最新月）`, `${when(lastM)} avg (row month shown)`);
  $("spreadTable").innerHTML = ["FR", "DE", "IT", "GR"].map(c => {
    const cm = lastOf(c), v = mval(c + "10m", cm);
    const deAt = mval("DE10m", cm), frAt = mval("FR10m", cm);
    return `<tr><td>${esc(nm(c))}${cm !== lastM ? ` <small class="muted">${esc(when(cm))}</small>` : ""}</td><td>${pc(v)}</td><td>${c === "DE" || deAt == null ? "—" : pts(v - deAt, true)}</td><td>${c === "FR" || frAt == null ? "—" : pts(v - frAt, true)}</td></tr>`;
  }).join("");
}

// ============================================================
//  收益率曲线、央行利率
// ============================================================
const TEN_LABEL = t => t < 1 ? T(Math.round(t * 12) + " 个月", Math.round(t * 12) + "-month") : T(t + " 年", t + "-year");
// 首页「自选」的 ☆ 按钮：跟着收益率曲线卡选的国家走（只有每天有 10 年期数据的国家才显示）
const PIN_BOND = { US: ["US", "美债"], AU: ["Australia", "澳债"], CN: ["China", "中债"], JP: ["Japan", "日债"], GB: ["UK", "英债"], DE: ["Germany", "德债"] };
let bondPinRefresh = () => {};
if (window.GEPWatch) bondPinRefresh = GEPWatch.bindPin($("bondPin"), () => {
  const c = state.curveCc, n = PIN_BOND[c];
  return n && DAILY.includes(c) && D.C && D.C[c] ? { kind: "bond", id: c + "10Y", label: n[0] + " 10Y Yield", label_zh: n[1] + " 10Y" } : null;
});
function renderCurve() {
  const c = state.curveCc;
  $("curveCc").innerHTML = DAILY.map(k => `<button data-v="${k}" aria-pressed="${k === c}">${esc(nm(k))}</button>`).join("");
  bondPinRefresh();
  const cv = D.C[c];
  if (!cv) return;
  const xf = t => Math.sqrt(t);
  const toCurve = snap => Object.keys(snap.y).map(Number).sort((a, b) => a - b).map(t => ({ x: xf(t), y: snap.y[String(t)], p: snap.date, t }));
  const sets = [], legend = [];
  [["now", "--ink", T("最新", "Latest"), []], ["y1", "--series-1", T("1 年前", "A year ago"), []], ["y5", "--series-2", T("5 年前", "5 years ago"), [6, 4]]].forEach(([k, col, lab, dash]) => {
    if (!cv[k]) return;
    const label = lab + T(`（${when(cv[k].date)}）`, ` (${when(cv[k].date)})`);
    sets.push({ label, color: col, points: toCurve(cv[k]), dash, dots: true, width: k === "now" ? 2.5 : 2 });
    legend.push([col, label, dash.length ? "dash" : ""]);
  });
  const pol = mser(POL[c]), lp = pol.length ? last(pol) : null;
  if (lp) legend.push(["--muted", T(`${t2(BANK[c])}政策利率 ${pc(lp.v)}（${when(lp.p)}底）`, `${t2(BANK[c])} policy rate ${pc(lp.v)} (end ${when(lp.p)})`), "dash"]);
  $("curveLegend").innerHTML = legendHtml(legend);
  const tenors = [...new Set(sets.flatMap(s => s.points.map(o => o.t)))].sort((a, b) => a - b);
  if (!window.Chart) return;
  if (charts.curveChart) charts.curveChart.destroy();
  const surface = css("--surface");
  const polLine = {
    id: "polLine",
    beforeDatasetsDraw(chart) {
      if (!lp) return;
      const { ctx, chartArea: a, scales: { y } } = chart, py = Math.round(y.getPixelForValue(lp.v)) + 0.5;
      if (py < a.top || py > a.bottom) return;
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = css("--muted"); ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke(); ctx.restore();
    }
  };
  charts.curveChart = new Chart($("curveChart"), {
    type: "line", plugins: [polLine],
    data: { datasets: sets.map(s => ({ label: s.label, data: s.points, borderColor: css(s.color), backgroundColor: css(s.color), borderWidth: s.width, borderDash: s.dash,
      pointRadius: 3, pointHoverRadius: 6, pointHoverBorderColor: surface, pointHoverBorderWidth: 2, tension: 0 })) },
    options: {
      maintainAspectRatio: false, animation: false, parsing: false,
      interaction: { mode: "nearest", axis: "x", intersect: false },
      plugins: { legend: { display: false }, tooltip: {
        backgroundColor: surface, titleColor: css("--ink"), bodyColor: css("--ink-2"), borderColor: css("--axis"), borderWidth: 1, padding: 10, usePointStyle: true,
        callbacks: { title: it => it.length ? TEN_LABEL(it[0].raw.t) : "", label: it => " " + it.dataset.label + T("：", ": ") + pc(it.raw.y) } } },
      scales: {
        x: { type: "linear", min: 0, max: xf(Math.max(...tenors)) + 0.15, grid: { display: false }, border: { color: css("--axis") },
             afterBuildTicks: ax => { ax.ticks = tenors.filter(t => [0.25, 0.5, 1, 2, 5, 10, 20, 30, 40].includes(t)).map(t => ({ value: xf(t) })); },
             ticks: { color: css("--muted"), maxRotation: 0, autoSkip: false, callback: v => { const t = Math.round(v * v * 100) / 100; return t < 1 ? T(Math.round(t * 12) + "个月", Math.round(t * 12) + "m") : T(t + "年", t + "y"); } } },
        y: { grid: { color: css("--grid") }, border: { display: false }, ticks: { color: css("--muted"), maxTicksLimit: 6, callback: v => v + "%" } }
      }
    }
  });
  // 文字：短期 vs 长期
  const now = cv.now.y, short = now["0.25"] != null ? ["0.25", now["0.25"]] : now["0.5"] != null ? ["0.5", now["0.5"]] : now["1"] != null ? ["1", now["1"]] : ["2", now["2"]];
  const long = now["30"] != null ? ["30", now["30"]] : ["10", now["10"]];
  const s210 = now["2"] != null && now["10"] != null ? now["10"] - now["2"] : null;
  let txt = T(`${nm(c)}现在 ${TEN_LABEL(Number(short[0]))}期 ${pc(short[1])}，${TEN_LABEL(Number(long[0]))}期 ${pc(long[1])}`,
              `${nm(c)} now: ${TEN_LABEL(Number(short[0]))} ${pc(short[1])}, ${TEN_LABEL(Number(long[0]))} ${pc(long[1])}`);
  if (s210 != null) txt += T(`；10 年期比 2 年期${s210 >= 0 ? "高" : "低"} ${Math.abs(s210).toFixed(2)} 个百分点${s210 < 0 ? "（倒挂）" : ""}`, `; the 10-year is ${Math.abs(s210).toFixed(2)} pts ${s210 >= 0 ? "above" : "below"} the 2-year${s210 < 0 ? " (inverted)" : ""}`);
  if (lp) txt += T(`。${t2(BANK[c])}的政策利率是 ${pc(lp.v)}。`, `. The ${t2(BANK[c])} policy rate is ${pc(lp.v)}.`);
  $("curveText").textContent = txt;

  // 央行利率、2 年期、10 年期（月）
  $("polTitle").textContent = T(`${nm(c)}：央行利率、2 年期和 10 年期（月）`, `${nm(c)}: policy rate, 2-year and 10-year (monthly)`);
  $("polHint").textContent = T("央行利率是每月底的数，国债是月平均。2 年期跟着央行利率走得比较紧，10 年期还受通胀预期、政府借债多少、谁来买等影响。",
                              "Policy rates are end-of-month; bond yields are monthly averages. The 2-year tracks the policy rate closely; the 10-year also reflects inflation expectations, how much governments borrow and who is buying.");
  const startP = 2000;
  const ps = [
    [T(`${t2(BANK[c])}政策利率`, `${t2(BANK[c])} policy rate`), "--muted", toPts(pol), { stepped: true, dash: [4, 3] }],
    [T("2 年期", "2-year"), "--series-1", toPts(mser(c + "2d")), {}],
    [T("10 年期", "10-year"), "--series-2", toPts(tenMonthly(c)), {}]
  ].filter(x => x[2].length).map(([label, color, points, ex]) => ({ label, color, points: points.filter(o => o.x >= startP), ...ex }));
  $("polLegend").innerHTML = legendHtml(ps.map(s => [s.color, s.label, s.dash ? "dash" : ""]));
  timeChart("polChart", ps, { start: startP, value: v => pc(v), noAvg: true });
}
const t2 = a => T(a[0], a[1]);

// ============================================================
//  通胀
// ============================================================
function inflRows() {
  return CC.map(c => {
    const cpi = mser(c + "cpi");
    if (!cpi.length) return null;
    const win = cpi.filter(o => o.p >= "2021-01" && o.p <= "2023-12");
    const pk = win.reduce((b, o) => !b || o.v > b.v ? o : b, null);
    const lc = last(cpi);
    const s = D.S[c] && D.S[c]["10"];
    // 现在的 10 年期：和通胀同一个月的月平均（月平均才和“那时”可比）；没有就用最新
    const tenThen = pk ? ten(c, pk.p) : null;
    const tm = tenMonthly(c), tl = tm.length ? last(tm) : null;
    return { c, pk, tenThen, lc, tenNow: tl ? tl.v : s && s.latest.value, tenNowP: tl ? tl.p : "" };
  }).filter(Boolean);
}
function renderInflation() {
  const rows = inflRows();
  $("inflTable").innerHTML = rows.map(r => `<tr><td>${esc(nm(r.c))}</td>
    <td>${pc(r.pk && r.pk.v, 1)}<div class="sub">${esc(r.pk ? when(r.pk.p) : "")}</div></td>
    <td>${pc(r.tenThen)}</td>
    <td>${pc(r.lc.v, 1)}<div class="sub">${esc(when(r.lc.p))}</div></td>
    <td>${pc(r.tenNow)}<div class="sub">${esc(r.tenNowP ? when(r.tenNowP) : "")}</div></td></tr>`).join("");
  const match = rows.filter(r => r.pk && r.tenThen != null && r.lc.v < r.pk.v && r.tenNow > r.tenThen);
  D.infl = { rows, match };
  $("inflText").textContent = T(`${rows.length} 个国家里有 ${match.length} 个（${match.map(r => nm(r.c)).join("、")}）：现在通胀比 2021–23 年的高点低，10 年期却比那时高。`,
    `In ${match.length} of ${rows.length} countries (${match.map(r => nm(r.c)).join(", ")}), inflation is now below its 2021–23 peak, yet the 10-year yield is higher than it was then.`);
  const c = state.inflCc;
  $("inflCc").innerHTML = CC.map(k => `<button data-v="${k}" aria-pressed="${k === c}">${esc(nm(k))}</button>`).join("");
  const sets = [
    { label: T("通胀（同比）", "Inflation (year on year)"), color: "--series-2", points: toPts(mser(c + "cpi")) },
    { label: T("10 年期国债", "10-year yield"), color: "--series-1", points: toPts(tenMonthly(c)) }
  ].map(s => ({ ...s, points: s.points.filter(o => o.x >= 2000) })).filter(s => s.points.length);
  $("inflLegend").innerHTML = legendHtml(sets.map(s => [s.color, s.label]));
  timeChart("inflChart", sets, { start: 2000, value: v => pc(v, 1), zero: true, noAvg: true });
}

// ============================================================
//  政府债务（IMF）
// ============================================================
// 根据 IMF WEO 发布年份确定“最近一个完整实际年份”（例如 October 2026 → 2025，防止 2027-01-01 把 2026 预测误标为实际值）
function fiscalY0() {
  const src = D.F && D.F.sources && D.F.sources.debt || "";
  const m = /\((\w+\s+)?(\d{4})\)/.exec(src);
  return m ? Number(m[2]) - 1 : new Date().getFullYear() - 1;
}
const fv = (c, k, y) => { const d = D.F.data[c]; return d && d[k] && d[k][String(y)] != null ? d[k][String(y)] : null; };
const interestShare = (c, y) => { const p = fv(c, "primary", y), b = fv(c, "balance", y), r = fv(c, "revenue", y); return p != null && b != null && r ? (p - b) / r * 100 : null; };
function renderDebt() {
  const Y0 = fiscalY0();
  $("dHead1").textContent = T(`债务 ${Y0}`, `Debt ${Y0}`);
  $("dHead2").textContent = T(`${Y0 + 1}（预测）`, `${Y0 + 1} (fcst)`);
  $("dHead3").textContent = T(`财政收支 ${Y0}`, `Budget balance ${Y0}`);
  $("dHead4").textContent = T(`净利息占收入 ${Y0}`, `Net interest / revenue ${Y0}`);
  $("dHead5").textContent = T(`政府开支 ${Y0}`, `Spending ${Y0}`);
  const rows = CC.map(c => ({ c, d: fv(c, "debt", Y0), d1: fv(c, "debt", Y0 + 1), b: fv(c, "balance", Y0), i: interestShare(c, Y0), x: fv(c, "spending", Y0) }))
    .sort((a, b) => (b.d || 0) - (a.d || 0));
  $("debtTable").innerHTML = rows.map(r => `<tr><td>${esc(nm(r.c))}</td><td>${pc(r.d, 0)}</td><td>${pc(r.d1, 0)}</td>
    <td>${r.b == null ? "—" : (r.b < 0 ? "−" : "+") + pc(Math.abs(r.b), 1)}</td><td>${pc(r.i, 1)}</td><td class="nw">${pc(r.x, 0)}</td></tr>`).join("");
  const sets = state.sel.map(c => {
    const d = (D.F.data[c] || {}).debt || {};
    return { label: nm(c), color: colorOf(c), dash: dashOf(c), endLabel: nm(c), dashAfter: Y0 + 0.5,
             points: Object.keys(d).sort().map(y => ({ x: Number(y), y: d[y], p: y })) };
  }).filter(s => s.points.length);
  $("debtLegend").innerHTML = legendHtml(sets.map(s => [s.color, s.label, s.dash.length ? "dash" : ""]).concat([["--muted", T(`虚线部分：${Y0 + 1} 年起是 IMF 的预测`, `Dashed part: IMF forecasts from ${Y0 + 1}`), "dash"]]));
  timeChart("debtChart", sets, { title: p => GEP.fmt.year(p) + (Number(p) > Y0 ? T("（IMF 预测）", " (IMF forecast)") : ""), value: v => pc(v, 0), endLabels: true, noAvg: true, fromZero: true });
}

// ============================================================
//  美国
// ============================================================
function renderUS() {
  const U = D.US, fy = U.fy || [], lf = last(fy), pen = U.penny;
  const share = (a, b) => a != null && b ? a / b * 100 : null;
  $("usTiles").innerHTML = [
    [T("国债总额", "Total public debt"), usdB(pen && pen.total), pen ? T(`${when(pen.date)}；公众持有 ${usdB(pen.public)}`, `${when(pen.date)}; held by the public ${usdB(pen.public)}`) : ""],
    [T(`${lf.fy} 财年政府收入`, `FY${lf.fy} revenue`), usdB(lf.receipts), T("联邦政府全部收入", "All federal receipts")],
    [T(`${lf.fy} 财年全部利息`, `FY${lf.fy} all interest`), usdB(lf.gross_interest), T(`占收入 ${pc(share(lf.gross_interest, lf.receipts), 1)}`, `${pc(share(lf.gross_interest, lf.receipts), 1)} of revenue`)],
    [T(`${lf.fy} 财年净利息`, `FY${lf.fy} net interest`), usdB(lf.net_interest), T(`占收入 ${pc(share(lf.net_interest, lf.receipts), 1)}`, `${pc(share(lf.net_interest, lf.receipts), 1)} of revenue`)]
  ].map(([k, n, s]) => `<div><div class="k">${esc(k)}</div><div class="n">${esc(n)}</div><div class="s">${esc(s)}</div></div>`).join("");

  const ni = fy.filter(r => r.net_interest != null).map(r => ({ x: r.fy, y: share(r.net_interest, r.receipts), p: String(r.fy) }));
  const gi = fy.filter(r => r.gross_interest != null).map(r => ({ x: r.fy, y: share(r.gross_interest, r.receipts), p: String(r.fy) }));
  const sets = [{ label: T("净利息 ÷ 收入（1940 起同口径）", "Net interest ÷ revenue (consistent since 1940)"), color: "--series-1", points: ni },
                { label: T("全部利息 ÷ 收入（2015 起，含信托基金）", "All interest ÷ revenue (from 2015, incl. trust funds)"), color: "--series-2", points: gi, dots: true }];
  $("usIntLegend").innerHTML = legendHtml(sets.map(s => [s.color, s.label]));
  timeChart("usIntChart", sets, { title: p => T(p + " 财年", "FY" + p), start: 1940, value: v => pc(v, 1), noAvg: true, fromZero: true, axis: v => v + "%" });

  // 持有人
  const H = U.holders || [], lh = last(H), prevY = H.find(r => r.m === (Number(lh.m.slice(0, 4)) - 1) + lh.m.slice(4));
  $("holdHint").textContent = T(`财政部 TIC 数据，月底，十亿美元；最新是 ${when(lh.m)}。按托管机构所在地统计，例如存在比利时、卢森堡的美债不一定是这两个国家的。英国、开曼群岛 2012 年起才有。`,
    `Treasury TIC data, end of month, US$ billion; latest ${when(lh.m)}. Counted by where the bonds are held in custody — Treasuries held in Belgium or Luxembourg do not necessarily belong to those countries. The UK and Cayman Islands start in 2012.`);
  const hs = [["JP", "--series-1", T("日本", "Japan")], ["CN", "--series-2", T("中国大陆", "Mainland China")], ["GB", "--series-3", T("英国", "UK")], ["KY", "--series-4", T("开曼群岛", "Cayman Islands"), [6, 4]]]
    .map(([k, color, label, dash]) => ({ label, color, dash: dash || [], endLabel: label, points: H.filter(r => r[k] != null).map(r => ({ x: periodX(r.m), y: r[k], p: r.m })) }));
  $("holdLegend").innerHTML = legendHtml(hs.map(s => [s.color, s.label, s.dash.length ? "dash" : ""]));
  timeChart("holdChart", hs, { start: 2000, value: v => usdB(v), axis: v => (v / 1000).toFixed(1) + T(" 万亿", "tn"), noAvg: true, endLabels: true });
  $("hHead1").textContent = when(lh.m) + T("（亿美元）", " ($bn)"); $("hHead2").textContent = prevY ? when(prevY.m) : "";
  const bn = b => b == null ? "—" : T(Math.round(b * 10).toLocaleString("en-US"), Math.round(b).toLocaleString("en-US"));
  const hl = [["JP", T("日本", "Japan")], ["GB", T("英国", "UK")], ["CN", T("中国大陆", "Mainland China")], ["BE", T("比利时", "Belgium")], ["KY", T("开曼群岛", "Cayman Islands")],
              ["CA", T("加拿大", "Canada")], ["LU", T("卢森堡", "Luxembourg")], ["official", T("其中：各国政府和央行（外国官方）", "Of which: foreign official (governments and central banks)")], ["total", T("全部外国持有", "All foreign holders")]];
  $("holdTable").innerHTML = hl.map(([k, label]) => {
    const a = lh[k], b = prevY && prevY[k];
    return `<tr class="${k === "total" ? "total" : ""}"><td class="wrap">${esc(label)}</td><td>${bn(a)}</td><td>${bn(b)}</td><td>${a != null && b != null ? (a >= b ? "+" : "−") + bn(Math.abs(a - b)) : "—"}</td></tr>`;
  }).join("");

  // 外国、美联储占公众持有的比例（季度）
  const pub = {}; (U.public_q || []).forEach(([p, v]) => pub[p] = v);
  const ratio = arr => (arr || []).filter(([p]) => pub[p]).map(([p, v]) => ({ x: periodX(p), y: v / pub[p] * 100, p }));
  const ss = [{ label: T("外国和国际投资者", "Foreign and international"), color: "--series-1", points: ratio(U.foreign_q) },
              { label: T("美联储", "Federal Reserve"), color: "--series-2", points: ratio(U.fed_q) }];
  $("shareLegend").innerHTML = legendHtml(ss.map(s => [s.color, s.label]));
  timeChart("shareChart", ss, { title: qtr, start: 1970, value: v => pc(v, 1), noAvg: true, fromZero: true });

  // 美联储、日本央行
  const fw = U.fed_w || [];
  const fs = [{ label: T("总资产", "Total assets"), color: "--series-1", points: fw.map(([d, a]) => ({ x: periodX(d), y: a / 1000, p: d })) },
              { label: T("其中美国国债", "Of which Treasuries"), color: "--series-2", points: fw.filter(r => r[2] != null).map(([d, , t]) => ({ x: periodX(d), y: t / 1000, p: d })) }];
  $("fedLegend").innerHTML = legendHtml(fs.map(s => [s.color, s.label]));
  timeChart("fedChart", fs, { start: 2003, value: v => T(v.toFixed(2) + " 万亿美元", "$" + v.toFixed(2) + "tn"), axis: v => v, noAvg: true, fromZero: true });
  const bj = (U.boj_m || []).map(([p, v]) => ({ x: periodX(p), y: v, p }));
  $("bojLegend").innerHTML = legendHtml([["--series-3", T("总资产", "Total assets")]]);
  timeChart("bojChart", [{ label: T("总资产", "Total assets"), color: "--series-3", points: bj.filter(o => o.x >= 2003) }],
    { start: 2003, value: v => T(Math.round(v) + " 万亿日元", "¥" + Math.round(v) + "tn"), axis: v => v, noAvg: true, fromZero: true });
}

// ============================================================
//  知识部分：现金流示意图、收益率曲线的三种形状、价格计算器（不用下载的数据）
// ============================================================
function drawCashflow() {
  const cols = [];
  for (let k = 0; k <= 10; k++) {
    const up = k === 0 ? "" : (k === 10 ? `<span class="chip p">+100</span>` : "") + `<span class="chip c">+4</span>`;
    const dn = k === 0 ? `<span class="chip o">−100</span>` : "";
    cols.push(`<div><div class="up">${up}</div><i></i><div class="dn">${dn}</div><small>${k}</small></div>`);
  }
  $("cashflow").innerHTML = `<div class="cf">${cols.join("")}</div>` +
    `<div class="legend" style="margin-top:4px">${legendHtml([["--series-1", T("每年利息 4", "Interest, 4 a year"), "box"], ["--series-3", T("到期还本 100", "Principal back, 100"), "box"], ["--muted", T("买入时付出 100", "Paid to buy, 100"), "box"]])}<span>${esc(T("下面的数字是第几年", "Numbers below are years"))}</span></div>`;
}
function drawShapes() {
  const shapes = [
    ["M16 52 C 34 30, 60 22, 110 17", T("正常（向上）", "Normal (upward)"),
      T("长期比短期高。最常见，经济在扩张时很典型。", "Long rates above short ones. The most common shape, typical when the economy is growing.")],
    ["M16 36 C 40 34, 80 35, 110 34", T("平坦", "Flat"),
      T("长短差不多。常出现在利率方向转变的过渡期。", "Long and short rates about the same, often during a turn in the rate cycle.")],
    ["M16 18 C 34 38, 62 46, 110 50", T("倒挂（向下）", "Inverted (downward)"),
      T("短期比长期高，通常是市场预期以后会降息。在美国，倒挂以前常出现在经济衰退之前，但不是每次都准，也说不出什么时候。", "Short rates above long ones, usually because the market expects cuts. In the US an inversion has often come before a recession — but not every time, and it says little about when.")]
  ];
  $("shapes").innerHTML = shapes.map(([d, name, desc]) => `<div class="shape">
      <svg viewBox="0 0 120 70" aria-hidden="true"><path d="M12 6 V62 H114" fill="none" style="stroke:var(--axis)" stroke-width="1.5"/>
        <path d="${d}" fill="none" style="stroke:var(--ink)" stroke-width="2.5" stroke-linecap="round"/></svg>
      <b>${esc(name)}</b><p>${esc(desc)}</p></div>`).join("") +
    `<p class="hint" style="grid-column:1/-1">${esc(T("小图：横轴是期限（从短到长），纵轴是收益率。", "In each sketch the horizontal axis is the term (short to long) and the vertical axis is the yield."))}</p>`;
}

// 国债价格（面值 100，每年付一次利息 c，n 年，市场利率 y%）和修正久期
const bondPrice = (c, y, n) => { const r = y / 100; if (Math.abs(r) < 1e-9) return c * n + 100; const v = Math.pow(1 + r, -n); return c * (1 - v) / r + 100 * v; };
function bondDur(c, y, n) {
  const r = y / 100; let s = 0, p = 0;
  for (let t = 1; t <= n; t++) { const pv = (c + (t === n ? 100 : 0)) / Math.pow(1 + r, t); s += t * pv; p += pv; }
  return s / p / (1 + r);
}
const CALC = [[2, "--series-1"], [10, "--series-2"], [30, "--series-3"]];
const calcName = n => T(`${n} 年期`, `${n}-year`);
const signPct = v => (v > 0.005 ? "+" : v < -0.005 ? "−" : "±") + Math.abs(v).toFixed(1) + "%";
// 计算器图上：当前利率的竖线和三个点；面值 100 的横线
const calcMark = {
  id: "calcMark",
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: a, scales: { y } } = chart, py = Math.round(y.getPixelForValue(100)) + 0.5;
    if (py < a.top || py > a.bottom) return;
    ctx.save(); ctx.strokeStyle = css("--zero"); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
    ctx.font = "11.5px system-ui, -apple-system, sans-serif"; ctx.fillStyle = css("--muted"); ctx.textBaseline = "top"; ctx.textAlign = "left";
    ctx.fillText(T("面值 100", "Face value 100"), a.left + 4, py + 3); ctx.restore();
  },
  afterDatasetsDraw(chart) {
    const yv = chart.options.plugins.calcMark.y;
    const { ctx, chartArea: a, scales: { x, y } } = chart, px = x.getPixelForValue(yv);
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = css("--muted"); ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke(); ctx.setLineDash([]);
    CALC.forEach(([n, col]) => {
      const py = y.getPixelForValue(bondPrice(4, yv, n));
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fillStyle = css(col); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = css("--surface"); ctx.stroke();
    });
    ctx.restore();
  }
};
function calcChartInit() {
  if (!window.Chart) return;
  if (charts.calcChart) charts.calcChart.destroy();
  const xs = []; for (let i = 0; i <= 80; i++) xs.push(i / 10);
  const surface = css("--surface");
  $("calcLegend").innerHTML = legendHtml(CALC.map(([n, col]) => [col, calcName(n)]).concat([["--muted", T("现在的市场利率", "Market rate now"), "dash"]]));
  charts.calcChart = new Chart($("calcChart"), {
    type: "line", plugins: [endLabels, calcMark],
    data: { datasets: CALC.map(([n, col]) => ({ label: calcName(n), endLabel: calcName(n), data: xs.map(x => ({ x, y: bondPrice(4, x, n) })),
      borderColor: css(col), backgroundColor: css(col), borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, pointHoverBorderColor: surface, pointHoverBorderWidth: 2, tension: 0 })) },
    options: {
      maintainAspectRatio: false, animation: false, parsing: false, layout: { padding: { right: 56 } },
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false }, endLabels: { on: true }, calcMark: { y: 5 },
        tooltip: { backgroundColor: surface, titleColor: css("--ink"), bodyColor: css("--ink-2"), borderColor: css("--axis"), borderWidth: 1, padding: 10, usePointStyle: true,
          callbacks: { title: it => it.length ? T("市场利率 ", "Market rate ") + it[0].parsed.x.toFixed(1) + "%" : "", label: it => " " + it.dataset.label + T("：", ": ") + it.parsed.y.toFixed(2) } }
      },
      scales: {
        x: { type: "linear", min: 0, max: 8, grid: { display: false }, border: { color: css("--axis") },
             ticks: { color: css("--muted"), stepSize: 1, maxRotation: 0, callback: v => v + "%" },
             title: { display: true, text: T("市场利率", "Market rate"), color: css("--muted"), font: { size: 12 } } },
        y: { grid: { color: css("--grid") }, border: { display: false }, ticks: { color: css("--muted"), maxTicksLimit: 6 },
             title: { display: true, text: T("价格", "Price"), color: css("--muted"), font: { size: 12 } } }
      }
    }
  });
}
function renderCalc() {
  const y = Number($("calcR").value);
  $("calcY").textContent = y.toFixed(2) + "%";
  const rows = CALC.map(([n]) => ({ n, p: bondPrice(4, y, n), d: bondDur(4, y, n) }));
  $("calcTable").innerHTML = rows.map(r => `<tr><td>${esc(calcName(r.n))}</td><td>${r.p.toFixed(2)}</td><td>${signPct(r.p - 100)}</td><td>${r.d.toFixed(1)}</td></tr>`).join("");
  const p = rows.map(r => T(`${calcName(r.n)} ${r.p.toFixed(2)}（${signPct(r.p - 100)}）`, `${calcName(r.n)} ${r.p.toFixed(2)} (${signPct(r.p - 100)})`)).join(T("，", ", "));
  $("calcText").textContent = Math.abs(y - 4) < 1e-9
    ? T("市场利率和发行时一样是 4%，三只国债的价格都是 100。", "The market rate is 4%, the same as at issue, so all three bonds are worth 100.")
    : T(`市场利率从 4% ${y > 4 ? "升" : "降"}到 ${y.toFixed(2)}%：${p}。期限越长，价格变得越多。表里的“久期”是说：从这里利率再变 1 个百分点，价格大约再变百分之几。`,
        `With the market rate ${y > 4 ? "up" : "down"} from 4% to ${y.toFixed(2)}%: ${p}. The longer the term, the bigger the move. "Duration" in the table is roughly how many % the price would move for a further 1-point change in rates from here.`);
  if (charts.calcChart) { charts.calcChart.options.plugins.calcMark.y = y; charts.calcChart.update("none"); }
}

// ============================================================
//  用数据写的几段文字
// ============================================================
// 英国 2022 年 9 月：30 年期几天里急升，按计算器的算法折成价格
function renderTruss() {
  const tr = (D.ep.truss || []).filter(r => r[1] != null);
  const a = tr.find(r => r[0] === "2022-09-21");
  const pk = tr.filter(r => r[0] <= "2022-09-30").reduce((b, r) => !b || r[1] > b[1] ? r : b, null);
  if (!a || !pk || pk[1] <= a[1]) return;
  const days = tr.indexOf(pk) - tr.indexOf(a), p = bondPrice(a[1], pk[1], 30);
  $("trussText").innerHTML = T(
    `<b>真实的例子：</b>2022 年 9 月下旬，英国政府宣布大规模减税计划前后，英国 30 年期国债收益率从 ${esc(when(a[0]))}的 ${pc(a[1])} 升到 ${esc(when(pk[0]))}的 ${pc(pk[1])}，只用了 ${days} 个交易日（英格兰银行每天收盘时的估计）。按上面同样的算法，一只票面利率 ${pc(a[1])}、按面值发行的 30 年期国债，价格会从 100 跌到约 ${p.toFixed(1)}，跌了约 ${(100 - p).toFixed(0)}%。一些用国债做抵押、加了杠杆的养老金投资策略被迫卖债，英格兰银行 9 月 28 日宣布临时买入长期国债，才稳住了市场。`,
    `<b>A real example:</b> around the UK government's large tax-cut plan in late September 2022, the UK 30-year yield rose from ${pc(a[1])} on ${esc(when(a[0]))} to ${pc(pk[1])} on ${esc(when(pk[0]))} — in just ${days} trading days (Bank of England end-of-day estimates). By the same arithmetic as above, a 30-year bond issued at 100 with a ${pc(a[1])} coupon would have fallen to about ${p.toFixed(1)}, a drop of roughly ${(100 - p).toFixed(0)}%. Some leveraged pension investment strategies that used gilts as collateral were forced to sell, and on 28 September the Bank of England announced temporary purchases of long-dated gilts to steady the market.`);
}
// 2024 年美联储降息、10 年期反而上升
function cutEx() {
  const pv = m => mval("USpol", m), tv = m => ten("US", m);
  const a = pv("2024-08"), b = pv("2024-12"), t0 = tv("2024-09"), t1 = tv("2025-01");
  return [a, b, t0, t1].every(v => v != null) ? { a, b, t0, t1 } : null;
}
function renderCut() {
  const e = cutEx();
  if (!e) return;
  $("cutText").innerHTML = T(
    `<b>例子：</b>2024 年 9 月到 12 月，美联储把政策利率（目标区间的中间值）从 ${pc(e.a)} 降到 ${pc(e.b)}，一共降了 ${(e.a - e.b).toFixed(2)} 个百分点；同一段时间，美国 10 年期国债收益率反而从 ${pc(e.t0)} 升到 ${pc(e.t1)}（2024 年 9 月和 2025 年 1 月的月平均）。`,
    `<b>Example:</b> from September to December 2024 the Fed cut its policy rate (midpoint of the target range) from ${pc(e.a)} to ${pc(e.b)}, ${(e.a - e.b).toFixed(2)} points in all; over the same period the US 10-year yield rose from ${pc(e.t0)} to ${pc(e.t1)} (monthly averages for September 2024 and January 2025).`);
}
// 债务：2007 年到现在涨了多少
function debtRise() {
  return ["US", "FR", "GB", "JP", "IT"].map(c => [c, fv(c, "debt", 2007), fv(c, "debt", Y0)]).filter(r => r[1] != null && r[2] != null);
}
function renderDebtText() {
  const dd = debtRise();
  const avg = (c, a, b) => { const s = tenMonthly(c).filter(o => o.p >= a && o.p <= b); return s.length ? s.reduce((t, o) => t + o.v, 0) / s.length : null; };
  const lo = avg("US", "2009-01", "2021-12");
  $("debtText").textContent = T(
    `从 2007 年到 ${Y0} 年，政府债务占 GDP：${dd.map(([c, a, b]) => `${nm(c)} ${a.toFixed(0)}% → ${b.toFixed(0)}%`).join("、")}（IMF）。跳得最多的是 2008–09 年金融危机和 2020 年疫情期间。` +
      (lo != null ? `那段时间利率很低：美国 10 年期在 2009–2021 年平均只有 ${pc(lo)}；利率回升以后，同样多的债务要付的利息就多了。` : ""),
    `From 2007 to ${Y0}, government debt as a share of GDP went: ${dd.map(([c, a, b]) => `${nm(c)} ${a.toFixed(0)}% → ${b.toFixed(0)}%`).join(", ")} (IMF). The biggest jumps came in the 2008–09 financial crisis and the 2020 pandemic.` +
      (lo != null ? ` Rates were low through much of that time — the US 10-year averaged just ${pc(lo)} over 2009–2021 — so as rates have risen, the same debt costs more in interest.` : ""));
}
function fedStats() {
  const fw = D.US.fed_w || [];
  const in22 = fw.filter(r => r[0] >= "2021-06-01" && r[0] <= "2023-01-01");
  const pkA = in22.reduce((b, r) => !b || r[1] > b[1] ? r : b, null);
  const pkT = in22.filter(r => r[2] != null).reduce((b, r) => !b || r[2] > b[2] ? r : b, null);
  const afterA = fw.filter(r => r[0] > pkA[0]), afterT = fw.filter(r => r[0] > pkT[0] && r[2] != null);
  const loA = afterA.reduce((b, r) => !b || r[1] < b[1] ? r : b, null), loT = afterT.reduce((b, r) => !b || r[2] < b[2] ? r : b, null);
  return { pkA, pkT, loA, loT, now: last(fw) };
}
function bojStats() {
  const bj = D.US.boj_m || [];
  const pk = bj.reduce((b, r) => !b || r[1] > b[1] ? r : b, null);
  return { pk, now: last(bj) };
}
const tn = v => (v / 1000).toFixed(2);
function renderHoldText() {
  const U = D.US, H = U.holders || [], lh = last(H);
  const off = H.filter(r => r.official != null), lo = last(off), recent = off.filter(r => r.m >= (Number(lo.m.slice(0, 4)) - 2) + lo.m.slice(4));
  const pkO = recent.reduce((b, r) => !b || r.official > b.official ? r : b, null);
  const pub = {}; (U.public_q || []).forEach(([p, v]) => pub[p] = v);
  const fr = (U.foreign_q || []).filter(([p]) => pub[p]).map(([p, v]) => [p, v / pub[p] * 100, v]);
  const frPk = fr.reduce((b, r) => !b || r[1] > b[1] ? r : b, null), frL = last(fr);
  let zh = "", en = "";
  if (pkO && lo.official < pkO.official * 0.98) {
    zh += `各国政府和央行（外国官方）持有的美债从 ${when(pkO.m)}的 ${usdB(pkO.official)}降到 ${when(lo.m)}的 ${usdB(lo.official)}。`;
    en += `Holdings by foreign governments and central banks ("foreign official") fell from ${usdB(pkO.official)} in ${when(pkO.m)} to ${usdB(lo.official)} in ${when(lo.m)}. `;
  }
  zh += `日本仍是最大的外国持有者（${when(lh.m)} ${usdB(lh.JP)}）。`;
  en += `Japan is still the largest foreign holder (${usdB(lh.JP)} in ${when(lh.m)}). `;
  if (frPk && frL && frL[1] < frPk[1] - 3) {
    zh += `更长期看，外国投资者在公众持有的美债里所占的比例从 ${qtr(frPk[0])}的 ${pc(frPk[1], 0)} 降到 ${qtr(frL[0])}的 ${pc(frL[1], 0)}` + (frL[2] > frPk[2] ? `；外国持有的金额其实从 ${usdB(frPk[2])}增加到 ${usdB(frL[2])}，只是美债增加得更快。` : "。");
    en += `Over the longer run, the foreign share of debt held by the public fell from ${pc(frPk[1], 0)} (${qtr(frPk[0])}) to ${pc(frL[1], 0)} (${qtr(frL[0])})` + (frL[2] > frPk[2] ? ` — foreign holdings actually grew from ${usdB(frPk[2])} to ${usdB(frL[2])}, but the debt grew faster.` : ".");
  }
  $("holdText").textContent = T(zh, en);
  const f = fedStats(), b = bojStats();
  const back = f.now && f.now[2] != null && f.now[2] > f.loT[2] * 1.02;
  const bojPct = b.pk && b.now ? Math.round((b.now[1] / b.pk[1] - 1) * 100) : null;
  const bojPctStr = bojPct == null ? "" : (bojPct > 0 ? "+" : bojPct < 0 ? "−" : "±") + Math.abs(bojPct) + "%";
  $("cbText").textContent = T(
    `美联储持有的美债从 ${when(f.pkT[0].slice(0, 7))}的 ${tn(f.pkT[2])} 万亿美元减到 ${when(f.loT[0].slice(0, 7))}的 ${tn(f.loT[2])} 万亿，少了约 ${((f.pkT[2] - f.loT[2]) / 1000).toFixed(1)} 万亿` +
      (back ? `；2025 年 12 月 1 日正式停止缩表（QT）并启动短期国库券储备管理购买（RMPs，维持充足准备金的技术操作，不同于量化宽松 QE），最新（${when(f.now[0])}）为 ${tn(f.now[2])} 万亿。` : "。") +
      (b.pk && b.now ? `日本央行总资产从 ${when(b.pk[0])}的 ${Math.round(b.pk[1])} 万亿日元降到 ${when(b.now[0])}的 ${Math.round(b.now[1])} 万亿（${bojPctStr}）。` : ""),
    `Federal Reserve holdings of Treasuries fell from $${tn(f.pkT[2])}tn in ${when(f.pkT[0].slice(0, 7))} to $${tn(f.loT[2])}tn in ${when(f.loT[0].slice(0, 7))}, about $${((f.pkT[2] - f.loT[2]) / 1000).toFixed(1)}tn less` +
      (back ? `; QT officially ended on 1 Dec 2025 and was followed by T-bill Reserve Management Purchases (RMPs — technical liquidity ops to keep reserves ample, not QE), bringing holdings to $${tn(f.now[2])}tn (${when(f.now[0])}).` : ".") +
      (b.pk && b.now ? ` Bank of Japan total assets fell from ¥${Math.round(b.pk[1])}tn in ${when(b.pk[0])} to ¥${Math.round(b.now[1])}tn in ${when(b.now[0])} (${bojPctStr}).` : ""));
}

// ============================================================
//  最上面：眼下的几个事实（每天按数据重新算）
// ============================================================
const enList = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
function renderFacts() {
  const S = D.S, out = [];
  const add = (html, href) => out.push(`<li>${html} <a href="${href}">${esc(T("详细", "More"))} ↓</a></li>`);
  const us = S.US && S.US["10"];
  const hiList = ["US", "GB", "JP", "FR", "AU", "DE", "IT", "GR"].map(c => {
    const s = S[c] && S[c]["10"];
    if (!s || !s.hiSince) return null;
    if (s.hiSince.none) return s.hiSince.first && yearsBetween(s.hiSince.first, s.hi1y.date) >= 20 ? { c, y: yr(s.hiSince.first), rec: true } : null;
    return sinceYears(s, "hiSince", s.hi1y.date) >= 20 ? { c, y: yr(s.hiSince.date) } : null;
  }).filter(Boolean);
  if (hiList.length && us) add(T(
    `过去一年里，${hiList.map(o => `${esc(nm(o.c))}（${o.y} 年${o.rec ? "有数据" : ""}以来）`).join("、")}的 10 年期国债收益率都到过至少 20 年来的最高点。美国 10 年期最新 <b>${pc(us.latest.value)}</b>（${esc(when(us.latest.date))}）。`,
    `In the past year, 10-year yields in ${enList(hiList.map(o => `${esc({ US: "the US", GB: "the UK" }[o.c] || nm(o.c))} (${o.rec ? "data " : ""}since ${o.y})`))} all reached their highest in at least 20 years. The US 10-year is now <b>${pc(us.latest.value)}</b> (${esc(when(us.latest.date))}).`), "#now");
  const cn = S.CN && S.CN["10"];
  if (cn && cn.min && cn.min.date === cn.latest.date) add(T(
    `中国相反：10 年期 <b>${pc(cn.latest.value)}</b>，是 ${yr(cn.first)} 年有数据以来最低。`,
    `China is the opposite: its 10-year yield of <b>${pc(cn.latest.value)}</b> is the lowest since data began in ${yr(cn.first)}.`), "#now");
  else if (cn && cn.min && cn.lo1y && cn.min.date === cn.lo1y.date) add(T(
    `中国相反：10 年期最新 <b>${pc(cn.latest.value)}</b>，且在 ${esc(when(cn.lo1y.date))}创下 ${yr(cn.first)} 年有数据以来最低（<b>${pc(cn.lo1y.value)}</b>）。`,
    `China is the opposite: its 10-year yield is <b>${pc(cn.latest.value)}</b>, and hit a record low since ${yr(cn.first)} of <b>${pc(cn.lo1y.value)}</b> on ${esc(when(cn.lo1y.date))}.`), "#now");
  else if (cn && cn.y1ago && cn.latest.value < cn.y1ago.value) add(T(
    `中国相反：10 年期 <b>${pc(cn.latest.value)}</b>，比一年前低 ${(cn.y1ago.value - cn.latest.value).toFixed(2)} 个百分点。`,
    `China is the opposite: its 10-year yield is <b>${pc(cn.latest.value)}</b>, ${(cn.y1ago.value - cn.latest.value).toFixed(2)} pts lower than a year ago.`), "#now");
  const e = cutEx();
  if (e) add(T(
    `央行降息，长期利率不一定跟着降：2024 年 9–12 月美联储降息 ${(e.a - e.b).toFixed(2)} 个百分点，美国 10 年期反而从 ${pc(e.t0)} 升到 <b>${pc(e.t1)}</b>（月平均）。`,
    `A central bank cut doesn't always pull long rates down: the Fed cut by ${(e.a - e.b).toFixed(2)} pts in September–December 2024, yet the US 10-year rose from ${pc(e.t0)} to <b>${pc(e.t1)}</b> (monthly averages).`), "#curve");
  if (D.infl && D.infl.rows.length) add(T(
    `通胀不是唯一的因素：${D.infl.rows.length} 个国家里有 <b>${D.infl.match.length}</b> 个，现在的通胀比 2021–23 年的高点低，10 年期收益率却比那时高。`,
    `Inflation is not the only force: in <b>${D.infl.match.length}</b> of ${D.infl.rows.length} countries, inflation is below its 2021–23 peak while the 10-year yield is higher than it was then.`), "#inflation");
  const pen = D.US.penny, lf = last(D.US.fy || []);
  if (pen && lf) add(T(
    `美国国债总额 <b>${usdB(pen.total)}</b>（${esc(when(pen.date))}）；${lf.fy} 财年净利息 ${usdB(lf.net_interest)}，占联邦政府收入的 <b>${pc(lf.net_interest / lf.receipts * 100, 1)}</b>。`,
    `Total US debt is <b>${usdB(pen.total)}</b> (${esc(when(pen.date))}); net interest in FY${lf.fy} was ${usdB(lf.net_interest)}, <b>${pc(lf.net_interest / lf.receipts * 100, 1)}</b> of federal revenue.`), "#us");
  const sd = D.spread;
  if (sd) add(T(
    `欧元区里，法国 10 年期比德国高 <b>${(sd.fr - sd.de).toFixed(2)}</b> 个百分点（${esc(when(sd.lastM))}平均）` + (sd.sGR ? `；从 ${esc(when(sd.sGR))}起比希腊高` : "") + (sd.sIT ? `，从 ${esc(when(sd.sIT))}起比意大利高` : "") + "。",
    `In the euro area, France's 10-year yield is <b>${(sd.fr - sd.de).toFixed(2)}</b> pts above Germany's (${esc(when(sd.lastM))} average)` + (sd.sGR ? `; it has been above Greece's since ${esc(when(sd.sGR))}` : "") + (sd.sIT ? ` and above Italy's since ${esc(when(sd.sIT))}` : "") + "."), "#spreads");
  const f = fedStats(), b = bojStats();
  if (f.pkT && f.loT && b.pk && b.now) add(T(
    `央行不再大量买债：美联储持有的美债比 ${esc(when(f.pkT[0].slice(0, 7)))}的高峰最多少了约 <b>${((f.pkT[2] - f.loT[2]) / 1000).toFixed(1)} 万亿美元</b>；日本央行总资产比 ${esc(when(b.pk[0]))}的高峰少了 <b>${Math.round((1 - b.now[1] / b.pk[1]) * 100)}%</b>。`,
    `Central banks have stepped back: Fed holdings of Treasuries fell by up to about <b>$${((f.pkT[2] - f.loT[2]) / 1000).toFixed(1)} trillion</b> from their ${esc(when(f.pkT[0].slice(0, 7)))} peak, and Bank of Japan assets are <b>${Math.round((1 - b.now[1] / b.pk[1]) * 100)}%</b> below their ${esc(when(b.pk[0]))} peak.`), "#holders");
  $("facts").innerHTML = out.join("");
}

// ============================================================
//  开始
// ============================================================
function wire() {
  $("hiTenor").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.hiTenor = b.dataset.v; save(); renderHighs(); });
  $("tenor").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.tenor = b.dataset.v; save(); renderTrend(); });
  $("range").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.range = Number(b.dataset.v); save(); renderTrend(); });
  $("spRange").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.spRange = Number(b.dataset.v); renderSpreads(); });
  $("picks").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || b.disabled) return;
    const c = b.dataset.c, i = state.sel.indexOf(c);
    if (i >= 0) {
      const hasData = state.tenor === "10" || (DAILY.includes(c) && (state.tenor !== "30" || c !== "AU"));
      if (state.sel.length === 1 && hasData) return;
      state.sel.splice(i, 1); delete state.slots[c];
    } else {
      if (state.sel.length >= 4) { const drop = state.sel.shift(); delete state.slots[drop]; }
      const used = Object.values(state.slots);
      state.slots[c] = [0, 1, 2, 3].find(k => !used.includes(k));
      state.sel.push(c);
    }
    save(); renderTrend(); renderDebt();
  });
  $("curveCc").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.curveCc = b.dataset.v; save(); renderCurve(); });
  $("inflCc").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.inflCc = b.dataset.v; save(); renderInflation(); });
  // 系统切换深色 / 浅色模式时重绘全部图表（颜色从 CSS 变量读）
  const redrawAll = () => {
    for (const f of [calcChartInit, renderCalc, renderTrend, renderSpreads, renderCurve, renderInflation, renderDebt, renderUS]) {
      try { f(); } catch (e) {}
    }
  };
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redrawAll);
  window.addEventListener("gep:theme", redrawAll);
}
(async () => {
  for (const f of [drawCashflow, drawShapes, calcChartInit, renderCalc]) {
    try { f(); } catch (e) { console.error(f.name, e); }
  }
  $("calcR").addEventListener("input", renderCalc);
  try {
    await load();
  } catch (e) {
    $("latest").innerHTML = `<span class="error">${esc(T("数据读取失败，请稍后再试：", "Could not load the data, please try again later: ") + e.message)}</span>`;
    return;
  }
  wire();
  const steps = [renderTiles, renderHighs, renderTrend, renderSpreads, renderCurve, renderInflation, renderDebt, renderUS,
                 renderTruss, renderCut, renderDebtText, renderHoldText, renderFacts];
  for (const f of steps) {
    try { f(); } catch (e) { console.error(f.name, e); }
  }
})();
