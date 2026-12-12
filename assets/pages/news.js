"use strict";
// 全球新闻页（news.html）的程序。数据：data/news/news.json（scripts/update_news.rb 每 3 小时写）；
// 央行一栏另外读 data/rates/summary.json（利率页）和 data/fx/calendar.json（汇率页的议息日程）。
// 只读本站自己的文件，不连外面的服务器（网站防火墙不用改）。外面来的文字放进页面前都经过 esc()。

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TZ = "Australia/Perth";
const KEY = "ge_p_news";

// ---------- 设置（存在浏览器里） ----------
const TABS = ["all", "hot", "politics", "finance", "cb"];
const RANGES = [1, 3, 7, 99];
const st = { tab: "all", range: 7, lang: "all", cbKind: "all", q: "" };
try {
  const o = JSON.parse(localStorage.getItem(KEY)) || {};
  if (TABS.includes(o.tab)) st.tab = o.tab;
  if (RANGES.includes(o.range)) st.range = o.range;
  if (["all", "zh", "en"].includes(o.lang)) st.lang = o.lang;
  if (["dec", "all", "speech"].includes(o.cbKind)) st.cbKind = o.cbKind;
} catch (e) {}
const h0 = location.hash.replace("#", "");
if (TABS.includes(h0)) st.tab = h0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ tab: st.tab, range: st.range, lang: st.lang, cbKind: st.cbKind })); } catch (e) {} };

// ---------- 名称 ----------
const TAB_NAME = { all: ["全部", "All"], hot: ["热点", "Top stories"], politics: ["政治", "Politics"], finance: ["财经", "Business"], cb: ["央行利率", "Central banks"] };
const CAT_NAME = { hot: ["热点", "Top"], politics: ["政治", "Politics"], finance: ["财经", "Business"], cb: ["央行", "Central bank"] };
const SEC_NAME = {
  conflict: ["冲突和袭击", "Armed conflicts"], politics: ["政治和选举", "Politics and elections"], intl: ["国际关系", "International relations"],
  business: ["商业和经济", "Business and economy"], disaster: ["灾难和事故", "Disasters and accidents"], law: ["法律和犯罪", "Law and crime"],
  health: ["健康和环境", "Health and environment"], science: ["科学和技术", "Science and technology"], arts: ["文化和艺术", "Arts and culture"],
  sports: ["体育", "Sports"], other: ["其他", "Other"]
};
const SRC_NAME = {
  wiki_en: ["维基百科", "Wikipedia"], wiki_zh: ["维基百科（中文）", "Wikipedia (Chinese)"],
  rba: ["澳洲储备银行", "Reserve Bank of Australia"], fed: ["美联储", "Federal Reserve"], ecb: ["欧洲央行", "European Central Bank"],
  boj: ["日本央行", "Bank of Japan"], snb: ["瑞士央行", "Swiss National Bank"], bis: ["国际清算银行 · 央行官员讲话", "BIS · central bankers' speeches"],
  site: ["本站数据", "This site's data"]
};
const BANK = {
  AU: ["澳洲储备银行", "Reserve Bank of Australia", "现金利率", "Cash rate"], US: ["美联储", "Federal Reserve", "联邦基金利率", "Fed funds"],
  EA: ["欧洲央行", "European Central Bank", "存款利率", "Deposit rate"], GB: ["英格兰银行", "Bank of England", "银行利率", "Bank Rate"],
  JP: ["日本央行", "Bank of Japan", "政策利率", "Policy rate"], CN: ["中国人民银行", "People's Bank of China", "1 年期 LPR", "1-year LPR"],
  CA: ["加拿大央行", "Bank of Canada", "隔夜利率", "Overnight rate"], NZ: ["新西兰储备银行", "Reserve Bank of NZ", "官方现金利率", "OCR"],
  CH: ["瑞士央行", "Swiss National Bank", "政策利率", "Policy rate"], KR: ["韩国央行", "Bank of Korea", "基准利率", "Base rate"],
  HK: ["香港金管局", "HK Monetary Authority", "基本利率", "Base rate"]
};
const CAL_BANK = { RBA: ["澳储行", "RBA"], Fed: ["美联储", "Fed"], ECB: ["欧洲央行", "ECB"], PBOC: ["中国 LPR", "China LPR"] };
const nm = a => T(a[0], a[1]);

// ---------- 时间 ----------
const perthDay = iso => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const perthTime = iso => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const todayP = () => perthDay(new Date().toISOString());
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const WEEK = [["日", "Sun"], ["一", "Mon"], ["二", "Tue"], ["三", "Wed"], ["四", "Thu"], ["五", "Fri"], ["六", "Sat"]];
function dayLabel(d) {
  const wd = WEEK[new Date(d + "T12:00:00Z").getUTCDay()];
  const md = GEP.en ? `${wd[1]} ${Number(d.slice(8))} ${GEP.fmt.monthName(Number(d.slice(5, 7)))}` : `${Number(d.slice(5, 7))} 月 ${Number(d.slice(8))} 日 星期${wd[0]}`;
  const t = todayP();
  if (d === t) return T("今天 · ", "Today · ") + md;
  if (d === addDays(t, -1)) return T("昨天 · ", "Yesterday · ") + md;
  return md;
}
const shortDay = d => GEP.en ? `${Number(d.slice(8))} ${GEP.fmt.monthName(Number(d.slice(5, 7)))}` : `${Number(d.slice(5, 7))} 月 ${Number(d.slice(8))} 日`;
const fullTime = iso => new Date(iso).toLocaleString(GEP.en ? "en-AU" : "zh-CN", { timeZone: TZ, year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

// 一条新闻显示在哪一天：有准确时间的按珀斯时间；维基百科只有日期（那一天按世界时）
const itemDay = x => x.t ? perthDay(x.t) : x.d;

// ---------- 网址：只放 http(s) 和本站页面 ----------
const safeUrl = u => (/^https?:\/\//i.test(u || "") || /^[a-z_]+\.html(\?[\w=%.^&-]*)?(#[\w-]*)?$/i.test(u || "")) ? u : null;
const isLocal = u => !/^https?:/i.test(u);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function wikiDayUrl(x) {
  const y = x.d.slice(0, 4), m = Number(x.d.slice(5, 7)), d = Number(x.d.slice(8));
  return x.src === "wiki_zh"
    ? `https://zh.wikipedia.org/wiki/${encodeURIComponent(`${y}年${m}月`)}#${encodeURIComponent(`${m}月${d}日`)}`
    : `https://en.wikipedia.org/wiki/Portal:Current_events/${y}_${MONTHS[m - 1]}_${d}`;
}

// ---------- 数据 ----------
let NEWS = null, RATES = null, CAL = null;
const get = url => fetch(url, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });

const title = x => (GEP.en && x.title_en) ? x.title_en : x.title;
const summary = x => (GEP.en && x.sum_en) ? x.sum_en : x.sum;
function hay(x) {
  if (!x._hay) x._hay = [x.title, x.title_en, x.sum, x.sum_en, x.topic, nm(SRC_NAME[x.src] || ["", ""]),
    ...(x.via || []).map(v => v[0])].filter(Boolean).join(" ").toLowerCase();
  return x._hay;
}

// 这一条在不在当前的类别（不看搜索、时间、语言）
function inTab(x, tab) {
  if (tab === "cb") {
    if (!x.cat.includes("cb")) return false;
    if (st.cbKind === "speech") return x.kind === "speech";
    if (x.kind === "speech") return false;
    return st.cbKind === "dec" ? !!x.dec : true;
  }
  if (x.kind === "speech") return false;   // 官员讲话很多，只在「央行利率 → 官员讲话」里看
  return tab === "all" || x.cat.includes(tab);
}
function inRange(x) {
  if (st.range >= 99) return true;
  if (st.range === 1) {
    if (x.t) return Date.now() - Date.parse(x.t) <= 864e5;
    return x.d >= addDays(todayP(), -1);
  }
  return itemDay(x) > addDays(todayP(), -st.range);
}
const inLang = x => st.lang === "all" || x.lang === "both" || x.lang === st.lang;
const inQuery = x => !st.q || hay(x).includes(st.q);

// 搜索词标黄：先在原文里找位置，再分段转义（不会把转义后的符号拆开）
function hl(text) {
  text = String(text == null ? "" : text);
  if (!st.q) return esc(text);
  const low = text.toLowerCase(), q = st.q;
  let out = "", i = 0, j;
  while ((j = low.indexOf(q, i)) >= 0) { out += esc(text.slice(i, j)) + "<mark>" + esc(text.slice(j, j + q.length)) + "</mark>"; i = j + q.length; }
  return out + esc(text.slice(i));
}

// ---------- 画 ----------
function renderTabs() {
  const base = NEWS.items.filter(x => inRange(x) && inLang(x) && inQuery(x));
  $("tabs").innerHTML = TABS.map(t => {
    // 没停在「央行利率」标签时，cbKind 控件是隐藏的，计数按全部央行新闻算，免得之前选的「只看利率决定/官员讲话」悄悄影响数字
    const n = base.filter(x => t === "cb" && st.tab !== "cb" ? (x.cat.includes("cb") && x.kind !== "speech") : inTab(x, t)).length;
    return `<button type="button" data-v="${t}" aria-pressed="${t === st.tab}">${esc(nm(TAB_NAME[t]))}<small>${n}</small></button>`;
  }).join("");
}
function pressSeg(id, v) { document.querySelectorAll(`#${id} button`).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === String(v)))); }

const PAGE = 150;
let shown = PAGE;
function itemHtml(x) {
  const url = safeUrl(x.url);
  const local = url && isLocal(url);
  const t = title(x), s = summary(x);
  const tags = [];
  tags.push(`<span>${esc(nm(SRC_NAME[x.src] || [x.src, x.src]))}</span>`);
  if (x.dec) tags.push(`<span class="tag dec">${esc(T("利率决定", "Rate decision"))}</span>`);
  for (const c of ["politics", "finance", "cb"]) if (x.cat.includes(c) && !(c === "cb" && x.dec)) tags.push(`<span class="tag t-${c}">${esc(nm(CAT_NAME[c]))}</span>`);
  if (x.sec && SEC_NAME[x.sec] && x.sec !== "other") tags.push(`<span class="tag t-hot">${esc(nm(SEC_NAME[x.sec]))}</span>`);
  if (x.kind === "speech") tags.push(`<span class="tag t-hot">${esc(T("讲话", "Speech"))}</span>`);
  if (x.lang === "en" && !GEP.en) tags.push(`<span class="tag lang">English</span>`);
  if (x.lang === "zh" && GEP.en) tags.push(`<span class="tag lang">中文</span>`);
  const when = x.t ? perthTime(x.t) : (x.kind === "market" ? T("收盘", "Close") : x.kind === "rate" ? T("生效", "Effective") : "");
  const head = url
    ? `<a href="${esc(url)}"${local ? "" : ' target="_blank" rel="noopener noreferrer"'}>${hl(t)}</a>`
    : hl(t);
  const via = [];
  if (x.topic) {
    const tu = safeUrl(x.topic_url);
    via.push(T("话题：", "Topic: ") + (tu ? `<a href="${esc(tu)}" target="_blank" rel="noopener noreferrer">${hl(x.topic)}</a>` : hl(x.topic)));
  }
  if (x.via && x.via.length) {
    via.push(T("报道：", "Reported by: ") + x.via.map(([n, u]) => safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${hl(n)}</a>` : hl(n)).join(T("、", ", ")));
  }
  if (x.src === "wiki_en" || x.src === "wiki_zh") via.push(`<a href="${esc(wikiDayUrl(x))}" target="_blank" rel="noopener noreferrer">${esc(T("维基百科这一天", "Wikipedia for this day"))}</a> · CC BY-SA`);
  return `<article class="item${x.dec ? " dec" : ""}">
    <div class="when">${esc(when)}</div>
    <div class="body">
      <div class="meta">${tags.join("")}</div>
      <h3>${head}</h3>
      ${s ? `<p class="sum">${hl(s)}</p>` : ""}
      ${via.length ? `<p class="via">${via.join(" · ")}</p>` : ""}
    </div>
  </article>`;
}

function renderList() {
  const list = NEWS.items.filter(x => inTab(x, st.tab) && inRange(x) && inLang(x) && inQuery(x));
  // 先按珀斯日期倒序、再按“有准确时间在前、时间倒序”排好全局顺序，再分页切片，避免把有时间戳的条目挤出分页或乱序
  list.sort((a, b) => (itemDay(b) || "").localeCompare(itemDay(a) || "") || (b.t ? 1 : 0) - (a.t ? 1 : 0) || (b.k || "").localeCompare(a.k || ""));
  const dayTotals = new Map();
  for (const x of list) { const d = itemDay(x); dayTotals.set(d, (dayTotals.get(d) || 0) + 1); }
  const groups = new Map();
  for (const x of list.slice(0, shown)) {
    const d = itemDay(x);
    if (!groups.has(d)) groups.set(d, []);
    groups.get(d).push(x);
  }
  const days = [...groups.keys()].sort().reverse();
  let h = "";
  for (const d of days) {
    const arr = groups.get(d), tot = dayTotals.get(d) || arr.length;
    const cnt = arr.length < tot
      ? T(`已显示 ${arr.length}/${tot} 条`, `showing ${arr.length} of ${tot}`)
      : T(`${arr.length} 条`, `${arr.length} item${arr.length > 1 ? "s" : ""}`);
    h += `<div class="day-head"><span>${esc(dayLabel(d))}</span><small>${esc(cnt)}</small></div>`;
    h += arr.map(itemHtml).join("");
  }
  if (!list.length) {
    const moreInAll = st.tab === "cb" && st.range < 99 && NEWS.items.some(x => inTab(x, "cb") && inLang(x) && inQuery(x));
    h = `<p class="empty">${esc(st.q ? T("没有找到相关的新闻。换个词，或者把时间范围放宽一点。", "Nothing matches. Try another word or a longer time range.")
                                  : moreInAll ? T("这几天没有央行消息；央行消息保留 45 天，点上面“全部”可以查看更早的利率决定。", "No central bank news in this window; central bank items are kept for 45 days — pick “All” above to see earlier decisions.")
                                              : T("这段时间里这一类没有新闻。把时间范围放宽一点看看。", "No news in this category for this period. Try a longer time range."))}</p>`;
  }
  $("list").innerHTML = h;
  const rest = list.length - shown;
  $("more").hidden = rest <= 0;
  if (rest > 0) $("more").textContent = T(`再显示 ${Math.min(rest, PAGE)} 条（还有 ${rest} 条）`, `Show ${Math.min(rest, PAGE)} more (${rest} left)`);
}

function renderStatus() {
  const parts = [];
  parts.push(`<span>${esc(T("更新于 ", "Updated ") + fullTime(NEWS.updated) + T("（珀斯时间）", " (Perth time)"))}</span>`);
  parts.push(`<span>${esc(T(`每 3 小时自动更新 · 收录最近 ${NEWS.keep_days} 天（央行消息 ${NEWS.keep_cb_days} 天）`, `Refreshed every 3 hours · last ${NEWS.keep_days} days kept (${NEWS.keep_cb_days} for central bank news)`))}</span>`);
  const bad = Object.entries(NEWS.sources || {}).filter(([, s]) => s && s.ok === false);
  if (bad.length) {
    const names = bad.map(([k]) => nm(SRC_NAME[k] || [k, k])).join(T("、", ", "));
    parts.push(`<span class="warn">⚠ ${esc(T(`这次没读到：${names}（显示的是之前读到的）`, `Not reached this time: ${names} (showing what was read before)`))}</span>`);
  }
  $("status").innerHTML = parts.join("");
  $("lastChecked").textContent = fullTime(NEWS.updated) + T("（珀斯时间）", " (Perth time)");
}

// 央行一栏：现在的利率、接下来的议息
const rate = (area, v) => v == null ? "—" : area === "US" ? `${(v - 0.125).toFixed(2)}–${(v + 0.125).toFixed(2)}%` : `${v.toFixed(2)}%`;
function renderCb() {
  const show = st.tab === "cb";
  $("cbPanel").hidden = !show;
  if (!show) return;
  if (RATES && !$("cbTable").dataset.done) {
    const rows = Object.keys(BANK).filter(a => RATES[a]).map(a => {
      const s = RATES[a], diff = s.rate != null && s.prev != null ? s.rate - s.prev : null;
      const arrow = diff == null || Math.abs(diff) < 1e-6 ? "" : diff > 0 ? `<span class="up" aria-hidden="true">▲</span> ` : `<span class="down" aria-hidden="true">▼</span> `;
      const chg = diff == null || !s.since ? "—" : Math.abs(diff) < 1e-6 ? T("持平", "unchanged")
        : T(`${shortDay(s.since)} ${diff > 0 ? "加" : "降"} ${Math.abs(diff).toFixed(2)}`, `${shortDay(s.since)}, ${diff > 0 ? "up" : "down"} ${Math.abs(diff).toFixed(2)}`)
          + `<span class="muted"> ${esc(T(`（${s.since.slice(0, 4)}）`, ` (${s.since.slice(0, 4)})`))}</span>`;
      const stale = !s.asof ? "—" : (Date.parse(todayP()) - Date.parse(s.asof)) / 864e5 > 10 ? shortDay(s.asof) : T("最新", "latest");
      return `<tr><td>${esc(T(BANK[a][0], BANK[a][1]))}<br><span class="muted" style="font-size:12px">${esc(T(BANK[a][2], BANK[a][3]))}</span></td>
        <td class="r">${arrow}${esc(rate(a, s.rate))}</td><td>${chg}</td><td class="muted">${esc(stale)}</td></tr>`;
    });
    $("cbTable").innerHTML = `<thead><tr><th>${esc(T("央行", "Central bank"))}</th><th>${esc(T("现在", "Now"))}</th><th>${esc(T("上次变动（百分点）", "Last change (pts)"))}</th><th>${esc(T("数据到", "Data to"))}</th></tr></thead><tbody>${rows.join("")}</tbody>`;
    $("cbTable").dataset.done = "1";
  }
  if (CAL && !$("cbNext").dataset.done) {
    const now = Date.now();
    const next = (CAL.events || []).filter(e => Date.parse(e.utc) > now - 6 * 3600e3).slice(0, 8);
    $("cbNext").innerHTML = next.length ? next.map(e => {
      const passed = Date.parse(e.utc) <= now;
      const when = shortDay(perthDay(e.utc)) + " " + perthTime(e.utc) + (e.approx ? T("（推算）", " (est.)") : "");
      return `<li><b>${esc(nm(CAL_BANK[e.bank] || [e.bank, e.bank]))}</b><span class="when">${esc(when)}${passed ? esc(T(" · 刚公布", " · just out")) : ""}</span></li>`;
    }).join("") : `<li>${esc(T("暂时没有日程", "No dates yet"))}</li>`;
    $("cbNext").dataset.done = "1";
  }
  pressSeg("cbKind", st.cbKind);
}

function renderAll() {
  renderTabs();
  pressSeg("range", st.range);
  pressSeg("langSel", st.lang);
  renderCb();
  renderList();
}

// ---------- 操作 ----------
$("tabs").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  st.tab = b.dataset.v; shown = PAGE; save();
  history.replaceState(null, "", st.tab === "all" ? location.pathname + location.search : "#" + st.tab);
  renderAll();
});
$("range").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st.range = Number(b.dataset.v); shown = PAGE; save(); renderAll(); });
$("langSel").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st.lang = b.dataset.v; shown = PAGE; save(); renderAll(); });
$("cbKind").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st.cbKind = b.dataset.v; shown = PAGE; save(); renderAll(); });
let qT = null;
$("q").addEventListener("input", () => {
  clearTimeout(qT);
  qT = setTimeout(() => { st.q = $("q").value.trim().toLowerCase(); shown = PAGE; renderTabs(); renderList(); }, 150);
});
$("more").addEventListener("click", () => { shown += PAGE; renderList(); });

// ---------- 开始 ----------
(async function init() {
  try {
    NEWS = await get("data/news/news.json");
  } catch (e) {
    $("status").textContent = T(`新闻数据暂时读不到（${e.message}），过一会儿再试。`, `News data is unavailable right now (${e.message}). Please try again later.`);
    return;
  }
  NEWS.items = (NEWS.items || []).filter(x => x && x.title && Array.isArray(x.cat));
  renderStatus();
  renderAll();
  // 央行一栏的数据（读不到也不影响新闻）
  Promise.all([get("data/rates/summary.json").catch(() => null), get("data/fx/calendar.json").catch(() => null)]).then(([r, c]) => {
    RATES = r && r.areas; CAL = c;
    renderCb();
  });
})();
