"use strict";
// 全球新闻页（news.html）的程序。数据：data/news/news.json（scripts/update_news.rb 每 3 小时写）；
// 央行一栏另外读 data/rates/summary.json（利率页）和 data/fx/calendar.json（汇率页的议息日程）。
// 只读本站自己的文件，不连外面的服务器（网站防火墙不用改）。外面来的文字放进页面前都经过 esc()。

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TZ = "Australia/Perth";
const KEY = "ge_p_news";

// ---------- 设置（存在浏览器里） ----------
const TABS = ["all", "hot", "politics", "finance", "cb", "saved"];
const RANGES = [1, 3, 7, 99];
// mkt：热度条上「市场异动」的筛选（只在这次打开页面时有效，不存）
const st = { tab: "all", range: 7, lang: "all", cbKind: "all", q: "", theme: "", region: "all", hiOnly: false, calF: "all", mkt: false };

// ---------- 地区：按来源、央行和中英文关键词归到 6 个地区（一条可以属于几个） ----------
// 每个地区：[中文名, 英文名, 来源, 央行代码, 不分大小写的英文词, 分大小写的缩写（可为 null）, 中文词]
const REGIONS = {
  us: ["美国", "US", ["fed"], ["US"], /\b(united states|america|american|wall street|washington|white house|congress|senate|treasur(y|ies)|federal reserve|fomc|s&p 500|nasdaq|dow jones|trump)\b/i, /\b(US|USA|U\.S\.|Fed|USD)\b/, /美国|美联储|华尔街|华盛顿|白宫|国会|美债|美元|标普|纳斯达克|纳指|道琼斯/],
  cn: ["中国", "China", [], ["CN", "HK"], /\b(china|chinese|beijing|shanghai|shenzhen|hong kong|taiwan|yuan|renminbi|pboc|hang seng|xi jinping)\b/i, /\b(PBOC|CNY|PRC)\b/, /中国|北京|上海|深圳|香港|台湾|人民币|人民银行|央行LPR|恒生|上证|国务院/],
  au: ["澳洲", "Australia", ["rba"], ["AU"], /\b(australian?|perth|sydney|melbourne|brisbane|adelaide|canberra|iron ore|albanese)\b/i, /\b(RBA|AUD|ASX)\b/, /澳洲|澳大利亚|澳储行|澳元|珀斯|悉尼|墨尔本|布里斯班|阿德莱德|堪培拉|铁矿/],
  eu: ["欧洲", "Europe", ["ecb", "boe", "snb"], ["EA", "GB", "CH"], /\b(europe|european|eurozone|euro area|britain|british|england|london|germany|german|france|french|italy|italian|spain|brussels|ukrain\w*|russia\w*|kremlin|nato|switzerland|swiss|gilts?|euro stoxx)\b/i, /\b(EU|UK|ECB|BoE|SNB|EUR|GBP)\b/, /欧洲|欧盟|欧元|英国|英格兰|伦敦|德国|法国|意大利|西班牙|布鲁塞尔|乌克兰|俄罗斯|俄乌|北约|瑞士/],
  apac: ["亚太", "APAC", ["boj", "rbnz"], ["JP", "NZ", "KR"], /\b(japan|japanese|tokyo|yen|nikkei|korea|korean|seoul|kospi|india|indian|new zealand|asean|indonesia|vietnam|thailand|philippines|singapore|malaysia|pacific)\b/i, /\b(BoJ|RBNZ|JPY|NZD|OCR)\b/, /日本|东京|日元|日经|韩国|首尔|朝鲜|印度|新西兰|东盟|印尼|印度尼西亚|越南|泰国|菲律宾|新加坡|马来西亚|太平洋/],
  me: ["中东", "Middle East", [], [], /\b(middle east|gaza|israel\w*|iran\w*|saudi|opec\+?|red sea|houthis?|yemen|syria\w*|lebanon|hezbollah|hamas|iraq\w*|qatar|emirates|dubai|tehran|west bank|strait of hormuz)\b/i, /\b(UAE|OPEC)\b/, /中东|加沙|以色列|伊朗|沙特|欧佩克|红海|胡塞|也门|叙利亚|黎巴嫩|真主党|哈马斯|伊拉克|卡塔尔|阿联酋|迪拜|霍尔木兹/]
};
const REGION_KEYS = Object.keys(REGIONS);
const REGION_ALL = ["全球", "Global"];
function classifyRegions(x) {
  if (x._rg) return x._rg;
  const s = [x.title, x.title_en, x.sum, x.sum_en, x.topic].filter(Boolean).join(" ");
  x._rg = REGION_KEYS.filter(k => {
    const [, , srcs, banks, en, caps, zh] = REGIONS[k];
    return srcs.includes(x.src) || banks.includes(x.bank) || en.test(s) || (caps && caps.test(s)) || zh.test(s);
  });
  return x._rg;
}

// ---------- 高影响信号：利率决定、本站的大涨大跌、安理会、战争停火、制裁关税、世贸争端、全国大选、RBA/FOMC 重要声明 ----------
const HI_EN = /\b(security council|wars?|ceasefire|truce|invasion|invades?|airstrikes?|missile strikes?|sanctions?|tariffs?|trade war|(general|presidential|parliamentary|national|federal|legislative|snap) elections?|monetary policy (decision|statement)|rate decision)\b/i;
const HI_CAPS = /\b(FOMC|UNSC)\b/;
const HI_ZH = /安理会|战争|开战|停火|停战|入侵|空袭|制裁|关税|贸易战|大选|总统选举|议会选举|国会选举|议息|利率决定|货币政策声明/;
function isHighImpact(x) {
  if (x._hi != null) return x._hi;
  const s = [x.title, x.title_en, x.sum, x.sum_en, x.topic].filter(Boolean).join(" ");
  let hi = !!x.dec
    || (x.src === "site" && x.kind === "market" && !String(x.id || "").startsWith("mkt-day-"))
    || (x.kind !== "speech" && (HI_EN.test(s) || HI_CAPS.test(s) || HI_ZH.test(s)))
    || (x.src === "wto" && /\b(disputes?|panel|appellate)\b/i.test(s))
    || (/\bWTO\b/.test(s) && /\bdisputes?\b/i.test(s)) || /世贸.{0,12}争端|争端.{0,12}世贸/.test(s)
    || ((x.src === "rba" || x.src === "fed") && x.kind !== "speech" && /\b(monetary policy|statement|decision|minutes)\b/i.test(s));
  x._hi = hi;
  return hi;
}

// ---------- 收藏：整条快照存在浏览器里，超过 7 天滚动窗口也还在 ----------
const SAVED_KEY = "ge_p_news_saved_v1";
const SAVED_MAX = 300;
const SNAP_FIELDS = ["id", "src", "kind", "lang", "cat", "d", "t", "k", "title", "title_en", "sum", "sum_en", "url", "topic", "topic_url", "via", "dec", "bank", "sec"];
const keyOf = x => String(x.id || `${x.src}|${x.k || x.d}|${x.title}`);
function snapshot(x) {
  const o = {};
  for (const f of SNAP_FIELDS) if (x[f] != null) o[f] = x[f];
  o.savedAt = new Date().toISOString();
  return o;
}
function loadSaved() {
  try {
    const a = JSON.parse(localStorage.getItem(SAVED_KEY));
    if (!Array.isArray(a)) return [];
    return a.filter(x => x && typeof x === "object" && typeof x.title === "string" && Array.isArray(x.cat) && typeof x.d === "string")
      .map(x => { const o = {}; for (const f of SNAP_FIELDS.concat("savedAt")) if (x[f] != null) o[f] = x[f]; o.cat = o.cat.filter(c => typeof c === "string"); if (!Array.isArray(o.via)) delete o.via; return o; })
      .slice(0, SAVED_MAX);
  } catch (e) { return []; }
}
let SAVED = loadSaved();
const savedKeys = () => new Set(SAVED.map(keyOf));
let SAVED_SET = savedKeys();
function storeSaved() {
  SAVED_SET = savedKeys();
  // 不存页面算出来的缓存（_hay、_th、_rg、_hi）
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(SAVED, (k, v) => k.charAt(0) === "_" ? undefined : v)); } catch (e) {}
}
function toggleSaved(x) {
  const k = keyOf(x);
  if (SAVED_SET.has(k)) SAVED = SAVED.filter(s => keyOf(s) !== k);
  else SAVED = [snapshot(x), ...SAVED].slice(0, SAVED_MAX);
  storeSaved();
}

// ---------- 话题雷达：按关键词把新闻归到 6 个话题（一条可以属于几个） ----------
// 每个话题：[中文名, 英文名, 不分大小写的英文词, 分大小写的缩写（可为 null）, 中文词]
const THEMES = {
  geo: ["地缘与冲突", "Geopolitics", /\b(conflicts?|wars?|warfare|sanctions?|united nations|security council|nato|diplomac\w*|diplomats?|middle east|ukrain\w*|taiwan|south china sea|ceasefire|truce|military|missiles?|airstrikes?)\b/i, /\bUN\b/, /战争|冲突|制裁|外交|联合国|安理会|中东|俄乌|军事|停火|领土/],
  trade: ["贸易与关税", "Trade & tariffs", /\b(wto|tariffs?|trade|exports?|imports?|customs|supply chains?)\b/i, null, /关税|贸易|世贸|出口|进口|供应链/],
  au: ["澳洲相关", "Australia", /\b(australian?|rba|perth|sydney|melbourne|canberra|iron ore)\b/i, /\bAUD\b/, /澳洲|澳大利亚|澳储行|澳元|珀斯|悉尼|墨尔本|堪培拉/],
  energy: ["能源与大宗", "Energy & metals", /\b(oil|crude|brent|wti|opec\+?|gold|lng|gas|copper|energy)\b/i, null, /石油|原油|布伦特|欧佩克|黄金|金价|能源|天然气/],
  tech: ["科技与AI", "Tech & AI", /\b(artificial intelligence|chips?|semiconductors?|nvidia|quantum|cyber\w*|space|tech|technology)\b/i, /\bAI\b/, /人工智能|芯片|半导体|科技|算力|航天/],
  election: ["政局与政策", "Politics & policy", /\b(elections?|votes?|voting|parliament\w*|presidents?|presidential|prime minister|ministers?|budgets?|fiscal|bills?|tax|taxes)\b/i, null, /选举|投票|议会|国会|总统|总理|首相|财政|预算|法案|政策/]
};
const THEME_KEYS = Object.keys(THEMES);
const rawText = x => [x.title, x.title_en, x.sum, x.sum_en, x.topic].filter(Boolean).join(" ");
function classifyThemes(x) {
  if (x._th) return x._th;
  const s = rawText(x);
  x._th = THEME_KEYS.filter(k => { const [, , en, caps, zh] = THEMES[k]; return en.test(s) || (caps && caps.test(s)) || zh.test(s); });
  if (x.bank === "AU" && !x._th.includes("au")) x._th.push("au");
  return x._th;
}

// ---------- 地缘与政策热度（Pulse）：近 7 天不含讲话的新闻，按类别、远近、是否高影响加权，压到 0–100 ----------
// 4 个分项：地缘冲突、贸易关税（话题雷达的 geo / trade 关键词）、央行政策（cat 含 cb）、市场异动（本站的大涨大跌提醒）
const PULSE_KEYS = ["geo", "trade", "cb", "market"];
const PULSE_NAME = { geo: ["地缘冲突", "Geopolitics"], trade: ["贸易关税", "Trade & tariffs"], cb: ["央行政策", "Central banks"], market: ["市场异动", "Market moves"] };
const PULSE_TIP = {
  geo: ["战争、冲突、制裁、外交、安理会等（点一下只看这一类）", "Wars, conflict, sanctions, diplomacy, UN Security Council (tap to filter)"],
  trade: ["关税、贸易、世贸、进出口、供应链（点一下只看这一类）", "Tariffs, trade, WTO, exports/imports, supply chains (tap to filter)"],
  cb: ["各央行的决定、声明和消息，不含官员讲话（点一下切到「央行利率」）", "Central bank decisions, statements and news, excluding speeches (tap for Central banks)"],
  market: ["本站数据算出的大涨大跌提醒（点一下只看这一类）", "Big-move alerts worked out from this site's market data (tap to filter)"]
};
const PULSE_W = { geo: 1.0, trade: 0.8, cb: 0.6, market: 0.9 };   // 每条按它所属分项里最大的权重算一次，不重复加
const PULSE_HALF = 2;    // 半衰期（天）：今天的算 1，两天前的算 0.5
const PULSE_K = 60;      // 加权和 → 分数的刻度：100 × (1 − e^(−和/60))，加权和 60 ≈ 63 分
// [分数上限（不含）, 中文, 英文, 样式]
const REGIMES = [[25, "平静", "Calm", "calm"], [50, "常规", "Normal", "normal"], [75, "升温", "Elevated", "elev"], [Infinity, "高度紧张", "High Alert", "high"]];
const regimeOf = s => REGIMES.find(r => s < r[0]);
const isMktAlert = x => x.src === "site" && x.kind === "market" && !String(x.id || "").startsWith("mkt-day-");
function pulseCats(x) {
  const th = classifyThemes(x), out = [];
  if (th.includes("geo")) out.push("geo");
  if (th.includes("trade")) out.push("trade");
  if (Array.isArray(x.cat) && x.cat.includes("cb")) out.push("cb");
  if (isMktAlert(x)) out.push("market");
  return out;
}

// ---------- 新闻 → 相关市场：最多 3 个小标签，链到本站对应的页面 ----------
const ASSETS = [
  ["黄金", "Gold", "commodities.html#gold", s => /\bgold\b/i.test(s) || /黄金|金价/.test(s)],
  ["原油", "Oil", "commodities.html#oil", s => /\b(oil|brent|wti|opec)\b/i.test(s) || /原油|石油|油价/.test(s)],
  ["澳元", "AUD", "fx.html?pair=AUDUSD", (s, x) => x.bank === "AU" || /\bAUD\b/.test(s) || /\b(australian dollar|rba)\b/i.test(s) || /澳元|澳储行/.test(s)],
  ["人民币", "CNY", "fx.html?pair=AUDCNY", (s, x) => x.bank === "CN" || /\b(yuan|renminbi|pboc)\b/i.test(s) || /人民币|央行LPR/.test(s)],
  ["国债", "Bonds", "bonds.html", s => /\b(treasur(y|ies)|bond yields?|gilts?)\b/i.test(s) || /国债|美债|收益率/.test(s)],
  ["利率", "Rates", "rates.html", (s, x) => !!x.dec || /\binterest rates?\b/i.test(s) || /\b(Fed|FOMC|ECB|BoE|BoJ|BoC|RBNZ|OCR)\b/.test(s) || /加息|降息|利率/.test(s)],
  ["股市", "Stocks", "stocks.html?s=%5EGSPC", s => /\b(S&P|Nasdaq|Dow|Nikkei|Hang Seng)\b/.test(s) || /股市|股票|标普|纳指|恒生|上证/.test(s)],
  ["澳洲房价", "AU Property", "houseprices.html", s => /\b(house prices?|housing|mortgages?|rents?|rental)\b/i.test(s) || /房价|房贷|楼市|租金/.test(s)]
];
function detectAssets(x) {
  const s = rawText(x);
  return ASSETS.filter(a => a[3](s, x)).slice(0, 3);
}
try {
  const o = JSON.parse(localStorage.getItem(KEY)) || {};
  if (TABS.includes(o.tab)) st.tab = o.tab;
  if (THEME_KEYS.includes(o.theme)) st.theme = o.theme;
  if (RANGES.includes(o.range)) st.range = o.range;
  if (["all", "zh", "en"].includes(o.lang)) st.lang = o.lang;
  if (["dec", "all", "speech"].includes(o.cbKind)) st.cbKind = o.cbKind;
  if (o.region === "all" || REGION_KEYS.includes(o.region)) st.region = o.region;
  if (typeof o.hiOnly === "boolean") st.hiOnly = o.hiOnly;
  if (["all", "cb", "macro"].includes(o.calF)) st.calF = o.calF;
} catch (e) {}
const h0 = location.hash.replace("#", "");
if (TABS.includes(h0)) st.tab = h0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ tab: st.tab, range: st.range, lang: st.lang, cbKind: st.cbKind, theme: st.theme, region: st.region, hiOnly: st.hiOnly, calF: st.calF })); } catch (e) {} };

// ---------- 名称 ----------
const TAB_NAME = { all: ["全部", "All"], hot: ["热点", "Top stories"], politics: ["政治", "Politics"], finance: ["财经", "Business"], cb: ["央行利率", "Central banks"], saved: ["★ 收藏", "★ Saved"] };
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
  boj: ["日本央行", "Bank of Japan"], snb: ["瑞士央行", "Swiss National Bank"],
  boe: ["英格兰银行", "Bank of England"], boc: ["加拿大央行", "Bank of Canada"], rbnz: ["新西兰储备银行", "Reserve Bank of NZ"],
  un_zh: ["联合国新闻", "UN News (Chinese)"], un_en: ["联合国新闻（英文）", "UN News"], wto: ["世界贸易组织 WTO", "WTO"],
  bis:["国际清算银行 · 央行官员讲话", "BIS · central bankers' speeches"],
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
let NEWS = null, RATES = null, CAL = null, MACRO = null;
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
const inTheme = x => !st.theme || classifyThemes(x).includes(st.theme);
const inRegion = x => st.region === "all" || classifyRegions(x).includes(st.region);
const inHi = x => !st.hiOnly || isHighImpact(x);
const inMkt = x => !st.mkt || isMktAlert(x);

// 当前要看的那一堆：「收藏」标签看浏览器里存的快照，其他标签看新闻数据
const pool = () => st.tab === "saved" ? SAVED : NEWS.items;
// 全部筛选条件；skip 里写上的那一项不看（用来算各个按钮上的数字）。收藏不受类别和时间范围限制
function pass(x, skip) {
  skip = skip || {};
  if (st.tab !== "saved" && !skip.tab && !inTab(x, st.tab)) return false;
  if (st.tab !== "saved" && !inRange(x)) return false;
  return inLang(x) && inQuery(x) && inMkt(x) && (skip.theme || inTheme(x)) && (skip.region || inRegion(x)) && (skip.hi || inHi(x));
}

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
  const base = NEWS.items.filter(x => inRange(x) && inLang(x) && inQuery(x) && inMkt(x) && inTheme(x) && inRegion(x) && inHi(x));
  $("tabs").innerHTML = TABS.map(t => {
    // 没停在「央行利率」标签时，cbKind 控件是隐藏的，计数按全部央行新闻算，免得之前选的「只看利率决定/官员讲话」悄悄影响数字
    const n = t === "saved" ? SAVED.length
      : base.filter(x => t === "cb" && st.tab !== "cb" ? (x.cat.includes("cb") && x.kind !== "speech") : inTab(x, t)).length;
    return `<button type="button" data-v="${t}" aria-pressed="${t === st.tab}"${t === "saved" ? ' class="tab-saved"' : ""}>${esc(nm(TAB_NAME[t]))}<small>${n}</small></button>`;
  }).join("");
}
// 地区按钮：数字按其他所有条件算（不受已选地区影响）
function renderRegions() {
  const base = pool().filter(x => pass(x, { region: true }));
  const n = { all: base.length };
  for (const k of REGION_KEYS) n[k] = 0;
  for (const x of base) for (const k of classifyRegions(x)) n[k]++;
  $("regionBar").innerHTML = ["all", ...REGION_KEYS].map(k =>
    `<button type="button" data-v="${k}" aria-pressed="${st.region === k}">${esc(nm(k === "all" ? REGION_ALL : REGIONS[k]))}<small>${n[k]}</small></button>`).join("");
  const hb = $("hiOnlyBtn");
  hb.setAttribute("aria-pressed", String(st.hiOnly));
  hb.textContent = st.hiOnly ? T("🔥 只看高影响 ✓", "🔥 High impact ✓") : T("🔥 只看高影响", "🔥 High impact");
}
// 话题按钮条和右边的热度雷达：数字按当前类别、时间、语言、搜索、地区算（不受已选话题影响）
function renderThemes() {
  const base = pool().filter(x => pass(x, { theme: true }));
  const n = {};
  for (const k of THEME_KEYS) n[k] = 0;
  for (const x of base) for (const k of classifyThemes(x)) n[k]++;
  const max = Math.max(1, ...THEME_KEYS.map(k => n[k]));
  $("themeBar").innerHTML = `<button type="button" data-v="" aria-pressed="${!st.theme}">${esc(T("全部话题", "All topics"))}</button>` +
    THEME_KEYS.map(k => `<button type="button" data-v="${k}" aria-pressed="${st.theme === k}">${esc(nm(THEMES[k]))}<small>${n[k]}</small></button>`).join("");
  $("radarBox").innerHTML = THEME_KEYS.map(k => `<button type="button" data-v="${k}" aria-pressed="${st.theme === k}">
      <span>${esc(nm(THEMES[k]))}</span><span class="bar"><i style="width:${Math.round(n[k] / max * 100)}%"></i></span><b>${n[k]}</b></button>`).join("");
}
function pressSeg(id, v) { document.querySelectorAll(`#${id} button`).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === String(v)))); }

const PAGE = 150;
let shown = PAGE;
const ITEM_BY_KEY = new Map();   // 收藏按钮 → 那一条（每次画列表时重建）
function itemHtml(x) {
  const url = safeUrl(x.url);
  const local = url && isLocal(url);
  const t = title(x), s = summary(x);
  const tags = [];
  if (isHighImpact(x)) tags.push(`<span class="tag hi" title="${esc(T("高影响：利率决定、大涨大跌、战争停火、制裁关税、大选等", "High impact: rate decisions, big market moves, war/ceasefire, sanctions/tariffs, elections"))}">${esc(T("高影响", "HIGH"))}</span>`);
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
  const assets = detectAssets(x).map(a => { const u = safeUrl(a[2]); return u ? `<a href="${esc(u)}">${esc(T(a[0], a[1]))} →</a>` : ""; }).join("");
  const key = keyOf(x), on = SAVED_SET.has(key);
  ITEM_BY_KEY.set(key, x);
  const bm = `<button type="button" class="bm" data-bm="${esc(key)}" aria-pressed="${on}" title="${esc(on ? T("取消收藏", "Remove from saved") : T("收藏到本机（超过 7 天也还在）", "Save on this device (kept past 7 days)"))}">${esc(on ? T("★ 已收藏", "★ Saved") : T("☆ 收藏", "☆ Save"))}</button>`;
  return `<article class="item${x.dec ? " dec" : ""}">
    <div class="when">${esc(when)}</div>
    <div class="body">
      <div class="meta">${tags.join("")}${bm}</div>
      <h3>${head}</h3>
      ${s ? `<p class="sum">${hl(s)}</p>` : ""}
      ${via.length ? `<p class="via">${via.join(" · ")}</p>` : ""}
      ${assets ? `<div class="assets" aria-label="${esc(T("相关市场", "Related markets"))}">${assets}</div>` : ""}
    </div>
  </article>`;
}

function renderList() {
  ITEM_BY_KEY.clear();
  const list = pool().filter(x => pass(x));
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
  if (!list.length && st.tab === "saved") {
    h = `<p class="empty">${esc(!SAVED.length
      ? T("还没有收藏。点任意一条新闻右上角的「☆ 收藏」，它就会存在这台设备的浏览器里，过了 7 天也不会消失。",
          "Nothing saved yet. Tap “☆ Save” at the top right of any story to keep it in this browser — it stays even after it drops out of the 7-day window.")
      : T("收藏里没有符合当前筛选（搜索、地区、话题、语言、高影响）的新闻。放宽条件看看。",
          "No saved stories match the current filters (search, region, topic, language, high impact). Try loosening them."))}</p>`;
  } else if (!list.length) {
    const moreInAll = st.tab === "cb" && st.range < 99 && NEWS.items.some(x => inTab(x, "cb") && inLang(x) && inQuery(x));
    h = `<p class="empty">${esc(st.mkt ? T("当前条件下没有本站的大涨大跌提醒。再点一次热度条上的「市场异动」取消筛选。", "No market-move alerts with the current filters. Tap “Market moves” on the pulse bar again to clear it.")
                                  : st.hiOnly || st.region !== "all" ? T("当前地区 / 高影响筛选下没有新闻。点「全球」或关掉「只看高影响」看看。", "No news with the current region / high-impact filter. Pick “Global” or turn off “High impact”.")
                                  : st.theme ? T("这个话题在当前条件下没有新闻。点「全部话题」或放宽时间范围看看。", "No news on this topic with the current filters. Pick “All topics” or a longer time range.")
                                  : st.q ? T("没有找到相关的新闻。换个词，或者把时间范围放宽一点。", "Nothing matches. Try another word or a longer time range.")
                                  : moreInAll ? T(st.cbKind === "speech" ? "这几天没有央行讲话；讲话保留 7 天，点上面“全部”可以查看更早的。" : "这几天没有央行消息；央行消息保留 45 天，点上面“全部”可以查看更早的利率决定。",
                                                  st.cbKind === "speech" ? "No central bank speeches in this window; speeches are kept for 7 days — pick “All” above to see earlier ones." : "No central bank news in this window; central bank items are kept for 45 days — pick “All” above to see earlier decisions.")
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
  // 右边「数据源状态」
  const src = Object.entries(NEWS.sources || {}).filter(([k, s]) => s && SRC_NAME[k]);
  $("sideSources").innerHTML = src.length ? src.map(([k, s]) => {
    const bad = s.ok === false;
    const tip = bad ? T("这次没读到", "Not reached this time") : T(`正常 · ${s.n || 0} 条`, `OK · ${s.n || 0} items`);
    return `<span class="src-pill${bad ? " bad" : ""}" title="${esc(tip)}">${bad ? "⚠ " : "● "}${esc(nm(SRC_NAME[k]))}</span>`;
  }).join("") : `<span class="muted">—</span>`;
}

// 右边：接下来 5 次议息（珀斯日期 + 倒计时）、主要央行利率
const SIDE_AREAS = [["AU", "澳洲", "AU"], ["US", "美国", "US"], ["EA", "欧元区", "Euro area"], ["GB", "英国", "UK"],
  ["JP", "日本", "Japan"], ["CN", "中国", "China"], ["NZ", "新西兰", "NZ"], ["CA", "加拿大", "Canada"]];
// ---------- 全球催化剂日历：央行议息（汇率页日程）+ 时政宏观大事（data/news/macro_calendar.json） ----------
const CAL_REGION = { RBA: "au", Fed: "us", ECB: "eu", PBOC: "cn" };
const CAT_PILL = { cb: ["央行", "CB"], macro: ["宏观", "Macro"], geo: ["时政", "Geo"] };
const CAL_F = [["all", "全部", "All"], ["cb", "央行", "CB"], ["macro", "时政宏观", "Macro/Geo"]];
const CAL_SHOW = 6, CAL_MAX = 16;
let calOpen = false;
function calEvents() {
  const t0 = todayP(), out = [];
  for (const e of (CAL && CAL.events) || []) {
    if (!e || !e.utc || isNaN(Date.parse(e.utc))) continue;
    const d = perthDay(e.utc);
    if (d < t0) continue;
    const b = CAL_BANK[e.bank] || [String(e.bank), String(e.bank)];
    out.push({ date: d, time: perthTime(e.utc), sort: e.utc, cat: "cb", impact: 3, region: CAL_REGION[e.bank] || "global", approx: !!e.approx,
      zh: `${b[0]}议息`, en: `${b[1]} rate decision`, note_zh: "央行利率决定（来自汇率页日程）", note_en: "Central bank rate decision (from the currencies page calendar)", link: "rates.html" });
  }
  for (const e of (MACRO && MACRO.events) || []) {
    if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || "") || e.date < t0 || typeof e.zh !== "string" || typeof e.en !== "string") continue;
    out.push({ date: e.date, time: "", sort: e.date + "T23:59", cat: CAT_PILL[e.cat] ? e.cat : "macro", impact: e.impact === 3 ? 3 : 2,
      region: e.region, approx: !!e.approx, zh: e.zh, en: e.en, note_zh: e.note_zh || "", note_en: e.note_en || "", link: e.link || null });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || b.impact - a.impact || a.sort.localeCompare(b.sort));
}
function renderCal() {
  if (!CAL && !MACRO) { $("sideCal").innerHTML = `<li class="muted">—</li>`; $("calMore").hidden = true; return; }
  const all = calEvents(), t0 = todayP();
  const inF = e => st.calF === "all" || (st.calF === "cb" ? e.cat === "cb" : e.cat !== "cb");
  const cnt = { all: all.length, cb: all.filter(e => e.cat === "cb").length, macro: all.filter(e => e.cat !== "cb").length };
  $("calFilter").innerHTML = CAL_F.map(([v, zh, en]) => `<button type="button" data-v="${v}" aria-pressed="${st.calF === v}">${esc(T(zh, en))}<small>${cnt[v]}</small></button>`).join("");
  const list = all.filter(inF).slice(0, CAL_MAX);
  const vis = calOpen ? list : list.slice(0, CAL_SHOW);
  $("sideCal").innerHTML = vis.length ? vis.map(e => {
    const n = Math.round((Date.parse(e.date) - Date.parse(t0)) / 864e5);
    const badge = n <= 0 ? T("今天", "Today") : n === 1 ? T("明天", "Tomorrow") : T(`${n} 天后`, `in ${n}d`);
    const u = safeUrl(e.link);
    const name = T(e.zh, e.en), note = T(e.note_zh, e.note_en);
    const head = u ? `<a href="${esc(u)}">${esc(name)}</a>` : esc(name);
    const when = shortDay(e.date) + (e.time ? " " + e.time : "") + (e.approx ? T("（约）", " (est.)") : "");
    const impLbl = e.impact === 3 ? T("影响：高", "Impact: high") : T("影响：中", "Impact: medium");
    return `<li class="cal-ev">
      <span class="imp imp${e.impact}" role="img" aria-label="${esc(impLbl)}" title="${esc(impLbl)}"><i></i><i></i><i></i></span>
      <div class="cal-body">
        <div class="cal-top"><span class="cpill c-${e.cat}">${esc(nm(CAT_PILL[e.cat]))}</span><span class="d">${esc(when)}</span><span class="badge${n <= 1 ? " soon" : ""}">${esc(badge)}</span></div>
        <div class="cal-title"${note ? ` title="${esc(note)}"` : ""}>${head}</div>
        ${note ? `<div class="cal-note">${esc(note)}</div>` : ""}
      </div>
    </li>`;
  }).join("") : `<li class="muted">${esc(T("这一类暂时没有日程", "No dates in this group yet"))}</li>`;
  const more = $("calMore");
  more.hidden = list.length <= CAL_SHOW;
  more.textContent = calOpen ? T("收起", "Show less") : T(`展开更多（${list.length - CAL_SHOW}）`, `Show more (${list.length - CAL_SHOW})`);
  more.setAttribute("aria-expanded", String(calOpen));
}
function renderSide() {
  renderCal();
  const cells = RATES ? SIDE_AREAS.filter(([a]) => RATES[a]).map(([a, zh, en]) =>
    `<div><span>${esc(T(zh, en))}</span><b>${esc(rate(a, RATES[a].rate))}</b></div>`) : [];
  $("sideRates").innerHTML = cells.length ? cells.join("") : `<div>—</div>`;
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

// ---------- 地缘与政策热度条 ----------
let PULSE = null, PULSE_PREV = null;
// end：珀斯日期；只看 end 和它前面 6 天（和「7 天」时间范围同一个窗口）
function pulseAt(end) {
  const from = addDays(end, -7), endMs = Date.parse(end), n = { geo: 0, trade: 0, cb: 0, market: 0 }, items = [];
  let raw = 0;
  for (const x of NEWS.items) {
    if (x.kind === "speech") continue;
    const d = itemDay(x);
    if (!d || d <= from || d > end) continue;
    const cats = pulseCats(x);
    if (!cats.length) continue;
    for (const c of cats) n[c]++;
    const age = Math.max(0, (endMs - Date.parse(d)) / 864e5);
    raw += Math.max(...cats.map(c => PULSE_W[c])) * Math.pow(0.5, age / PULSE_HALF) * (isHighImpact(x) ? 2 : 1);
    items.push(x);
  }
  return { score: Math.max(0, Math.min(100, Math.round(100 * (1 - Math.exp(-raw / PULSE_K))))), n, items };
}
const deltaText = d => d === 0 ? T("较昨天持平", "flat vs yesterday")
  : T(`较昨天 ${d > 0 ? "+" : "−"}${Math.abs(d)}`, `${d > 0 ? "+" : "−"}${Math.abs(d)} vs yesterday`);
// 热度条上哪个分项是「按下」的：从现在的筛选状态推出来，所以别的按钮改了筛选，这里也跟着变
function pulseActive() {
  if (st.mkt) return "market";
  if (st.tab === "cb") return "cb";
  return st.tab === "all" && (st.theme === "geo" || st.theme === "trade") ? st.theme : "";
}
function renderPulse() {
  if (!NEWS || !$("geoPulse")) return;
  const t0 = todayP();
  PULSE = pulseAt(t0);
  PULSE_PREV = pulseAt(addDays(t0, -1));
  const s = PULSE.score, rg = regimeOf(s), dl = s - PULSE_PREV.score;
  $("geoPulse").dataset.regime = rg[3];
  $("gpScore").textContent = String(s);
  $("gpRegime").textContent = T(rg[1], rg[2]);
  const de = $("gpDelta");
  de.textContent = deltaText(dl);
  de.className = "gp-delta" + (dl > 0 ? " up" : dl < 0 ? " down" : "");
  $("gpMark").style.left = s + "%";
  const m = $("gpMeter");
  m.setAttribute("aria-valuenow", String(s));
  m.setAttribute("aria-valuetext", `${s} / 100 · ${T(rg[1], rg[2])}`);
  $("newsDigestBtn").disabled = false;
  renderPulsePills();
}
function renderPulsePills() {
  if (!PULSE) return;
  const act = pulseActive();
  $("gpPills").innerHTML = PULSE_KEYS.map(k =>
    `<button type="button" class="gp-pill p-${k}" data-v="${k}" aria-pressed="${act === k}" title="${esc(nm(PULSE_TIP[k]))}"><span class="gp-dot" aria-hidden="true"></span>${esc(nm(PULSE_NAME[k]))}<b>${PULSE.n[k]}</b></button>`).join("");
}

// 一键复制时政摘要（Markdown）：热度分、4 个分项、最多 8 条地缘 / 贸易 / 央行头条（高影响在前，再按新到旧）
const mdText = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim().replace(/([\\`*_[\]<>|#])/g, "\\$1");
function mdUrl(u) {
  const s = safeUrl(u); if (!s) return null;
  try {
    const a = new URL(s, location.href);
    if (!/^https?:$/.test(a.protocol)) return null;   // 本机打开（file://）时不放本站链接，免得把电脑里的路径带出去
    return a.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  } catch (e) { return null; }
}
const byRecent = (a, b) => (itemDay(b) || "").localeCompare(itemDay(a) || "") || String(b.t || b.k || "").localeCompare(String(a.t || a.k || ""));
function digestMd() {
  const t0 = todayP(), s = PULSE.score, rg = regimeOf(s), colon = T("：", ": ");
  const top = PULSE.items.filter(x => pulseCats(x).some(c => c !== "market"))
    .sort((a, b) => (isHighImpact(b) ? 1 : 0) - (isHighImpact(a) ? 1 : 0) || byRecent(a, b)).slice(0, 8);
  const out = [
    `## ${T("地缘与政策热度", "Geopolitical & Policy Pulse")} · ${t0}${T("（珀斯时间）", " (Perth)")}`,
    "",
    `**${s} / 100 · ${T(rg[1], rg[2])}**` + T(`（${deltaText(s - PULSE_PREV.score)}）`, ` (${deltaText(s - PULSE_PREV.score)})`),
    "",
    ...PULSE_KEYS.map(k => `- ${nm(PULSE_NAME[k])}${colon}${PULSE.n[k]}`),
    "",
    `### ${T("重点头条", "Top headlines")}`,
    ""
  ];
  if (!top.length) out.push(T("_近 7 天没有地缘、贸易或央行头条。_", "_No geopolitical, trade or central bank headlines in the last 7 days._"));
  top.forEach((x, i) => {
    const u = mdUrl(x.url), t = mdText(title(x));
    const head = u ? `[${t}](${u})` : t;
    const tag = isHighImpact(x) ? T("🔥 高影响 · ", "🔥 HIGH · ") : "";
    out.push(`${i + 1}. ${tag}${head} — ${mdText(nm(SRC_NAME[x.src] || [x.src, x.src]))} · ${shortDay(itemDay(x))}`);
  });
  out.push("", T("_近 7 天、不含官员讲话；本站按关键词自动统计，可能不准，不是投资建议。_",
    "_Last 7 days, speeches excluded; counted automatically by keywords on this site and may be wrong. Not financial advice._"));
  const page = mdUrl("news.html");
  if (page) out.push(page);
  return out.join("\n") + "\n";
}
let digestTimer = 0;
const digestLabel = () => { const b = $("newsDigestBtn"); b.textContent = T("📋 复制时政摘要", "📋 Copy Digest"); b.classList.remove("is-done", "is-fail"); };
function digestDone(ok) {
  const b = $("newsDigestBtn");
  b.textContent = ok ? T("✓ 已复制", "✓ Copied") : T("复制被拦，请在下面手动选中", "Copy blocked — select below");
  b.classList.toggle("is-done", ok);
  b.classList.toggle("is-fail", !ok);
  clearTimeout(digestTimer);
  digestTimer = setTimeout(digestLabel, ok ? 2000 : 4000);
}
// 剪贴板被拦时：临时文本框 + execCommand；再不行就把摘要留在热度条下面的文本框里，方便手动选中复制
function digestFallback(md) {
  const old = $("gpCopybox"); if (old) old.remove();
  const ta = document.createElement("textarea");
  ta.id = "gpCopybox"; ta.className = "gp-copybox"; ta.value = md; ta.setAttribute("readonly", "");
  ta.setAttribute("aria-label", T("时政摘要（Markdown）", "Digest (Markdown)"));
  $("geoPulse").appendChild(ta);
  ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
  if (ok) ta.remove(); else { ta.focus(); ta.select(); }
  digestDone(ok);
}
function copyDigest() {
  if (!PULSE) return;
  const md = digestMd();
  const old = $("gpCopybox"); if (old) old.remove();
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(md).then(() => digestDone(true), () => digestFallback(md));
  else digestFallback(md);
}

function renderAll() {
  renderPulsePills();
  renderTabs();
  renderRegions();
  renderThemes();
  pressSeg("range", st.range);
  pressSeg("langSel", st.lang);
  renderCb();
  renderList();
}

// ---------- 操作 ----------
$("tabs").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !TABS.includes(b.dataset.v)) return;
  st.tab = b.dataset.v; st.mkt = false; shown = PAGE; save();
  history.replaceState(null, "", st.tab === "all" ? location.pathname + location.search : "#" + st.tab);
  renderAll();
});
$("range").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st.range = Number(b.dataset.v); shown = PAGE; save(); renderAll(); });
$("langSel").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st.lang = b.dataset.v; shown = PAGE; save(); renderAll(); });
$("cbKind").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; st.cbKind = b.dataset.v; shown = PAGE; save(); renderAll(); });
let qT = null;
$("q").addEventListener("input", () => {
  clearTimeout(qT);
  qT = setTimeout(() => { st.q = $("q").value.trim().toLowerCase(); shown = PAGE; renderTabs(); renderRegions(); renderThemes(); renderList(); }, 150);
});
$("regionBar").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const v = b.dataset.v;
  st.region = v !== "all" && v === st.region ? "all" : (v === "all" || REGION_KEYS.includes(v) ? v : "all");
  shown = PAGE; save(); renderAll();
});
$("hiOnlyBtn").addEventListener("click", () => { st.hiOnly = !st.hiOnly; shown = PAGE; save(); renderAll(); });
// 收藏按钮：用事件委托，不在 HTML 里写 onclick
$("list").addEventListener("click", e => {
  const b = e.target.closest("button.bm"); if (!b) return;
  const x = ITEM_BY_KEY.get(b.dataset.bm); if (!x) return;
  toggleSaved(x);
  renderTabs();
  if (st.tab === "saved") { renderRegions(); renderThemes(); renderList(); return; }
  const on = SAVED_SET.has(b.dataset.bm);
  b.setAttribute("aria-pressed", String(on));
  b.textContent = on ? T("★ 已收藏", "★ Saved") : T("☆ 收藏", "☆ Save");
  b.title = on ? T("取消收藏", "Remove from saved") : T("收藏到本机（超过 7 天也还在）", "Save on this device (kept past 7 days)");
});
// 别的标签页改了收藏，这里跟着更新
window.addEventListener("storage", e => {
  if (e.key !== SAVED_KEY || !NEWS) return;
  SAVED = loadSaved(); SAVED_SET = savedKeys(); renderAll();
});
$("calFilter").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (!CAL_F.some(f => f[0] === b.dataset.v)) return;
  st.calF = b.dataset.v; calOpen = false; save(); renderCal();
});
$("calMore").addEventListener("click", () => { calOpen = !calOpen; renderCal(); });
// 话题：按钮条和雷达都能点，再点一次取消
const pickTheme = e => {
  const b = e.target.closest("button"); if (!b) return;
  const v = b.dataset.v || "";
  st.theme = v && v === st.theme ? "" : (THEME_KEYS.includes(v) ? v : ""); st.mkt = false; shown = PAGE; save(); renderAll();
};
$("themeBar").addEventListener("click", pickTheme);
$("radarBox").addEventListener("click", pickTheme);
// 热度条的 4 个分项：一次只按下一个；地缘、贸易 → 话题筛选，央行 → 「央行利率」标签，市场异动 → 只看大涨大跌提醒。
// 再点一次回到「全部」。按下时时间范围至少放到 7 天，和热度条的统计窗口一致
$("gpPills").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !PULSE_KEYS.includes(b.dataset.v)) return;
  const v = b.dataset.v, off = pulseActive() === v;
  st.mkt = false;
  if (off) {
    if (st.theme === "geo" || st.theme === "trade") st.theme = "";
    if (st.tab === "cb") st.tab = "all";
  } else {
    st.tab = v === "cb" ? "cb" : "all";
    st.theme = v === "geo" || v === "trade" ? v : "";
    if (v === "cb") st.cbKind = "all";
    if (v === "market") st.mkt = true;
    if (st.range < 7) st.range = 7;
  }
  shown = PAGE; save();
  history.replaceState(null, "", st.tab === "all" ? location.pathname + location.search : "#" + st.tab);
  renderAll();
});
$("newsDigestBtn").addEventListener("click", copyDigest);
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
  renderPulse();
  renderAll();
  // 央行一栏的数据（读不到也不影响新闻）
  Promise.all([get("data/rates/summary.json").catch(() => null), get("data/fx/calendar.json").catch(() => null),
    get("data/news/macro_calendar.json").catch(() => null)]).then(([r, c, m]) => {
    RATES = r && r.areas; CAL = c; MACRO = m && Array.isArray(m.events) ? m : null;
    renderCb();
    renderSide();
  });
})();
