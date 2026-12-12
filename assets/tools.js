// 全站的页面和工具清单：每页顶部的导航、首页的工具卡片，都从这里生成。
// 放置位置：仓库里的 assets/tools.js
//
// 加一个新工具（例如股票）：
//   1. 新建它的页面（例如 stocks.html）：开头照着其他页面引用 assets/i18n.js、site.css、tools.js、site.js，
//      <body> 后面放 <header class="site-header" id="siteHeader" data-page="stocks"></header>
//   2. 在下面 GEP_PAGES 加一行（顶部导航），把 GEP_TOOLS 里它那一项的 status 改成 "live"、填上 href
//   3. 想在首页卡片上显示最新数字：在 index.html 的 METRICS 里加一个同名函数
//   4. 改了 assets/ 里的文件，把各页面引用它们的 ?v= 数字加 1（浏览器才会马上用新的）
// 每一项都有中文和英文（_en），英文用在网页切换到 English 的时候。

// 顶部导航（按顺序显示）
window.GEP_PAGES = [
  { id: "home",        label: "首页",     label_en: "Home",         href: "index.html" },
  { id: "news",        label: "新闻",     label_en: "News",         href: "news.html" },
  { id: "houseprices", label: "房价",     label_en: "House prices", href: "houseprices.html" },
  { id: "commodities", label: "黄金石油", label_en: "Gold & oil",   href: "commodities.html" },
  { id: "fx",          label: "汇率",     label_en: "Currencies",   href: "fx.html" },
  { id: "rates",       label: "利率",     label_en: "Interest rates", href: "rates.html" },
  { id: "bonds",       label: "国债",     label_en: "Bonds",        href: "bonds.html" },
  { id: "stocks",      label: "股票",     label_en: "Stocks",       href: "stocks.html" },
  { id: "compare",     label: "走势对比", label_en: "Pattern match", href: "compare.html" },
  { id: "househunt",   label: "找房",     label_en: "Home finder",  href: "househunt.html" },
  { id: "fengshui",    label: "风水",     label_en: "Feng shui",    href: "fengshui.html" },
  { id: "mingli",      label: "命理",     label_en: "Birth chart",  href: "mingli.html" }
];

// 首页的工具卡片
//   status："live" = 已上线（卡片可以点开）；"next" = 下一步要做；"plan" = 计划中
//   group：类别（卡片左上角的小字）
//   icon：assets/site.js 里 ICONS 的名字；color：assets/site.css 里的 --c-颜色
//   sources：data/run_status.json 里对应的数据源（首页用来显示"数据正常 / 更新失败"）
window.GEP_GROUPS = { property: ["房产", "Property"], personal: ["个人", "Personal"], market: ["市场", "Markets"], news: ["资讯", "News"] };
window.GEP_TOOLS = [
  { id: "houseprices", group: "property", status: "live", icon: "house-chart", color: "blue", href: "houseprices.html",
    name: "房价监控", name_en: "House prices",
    desc: "澳洲八大首府城市每月的房价中位数、1970 年以来的长期走势，以及和世界各国的对比；切换到「租房」看各城市的租金。",
    desc_en: "Monthly median prices for Australia's eight capital cities, long-run trends since 1970, and comparisons with other countries; switch to Rent for each city's rents.",
    sources: ["monthly", "quarterly", "longrun", "rent"] },
  { id: "househunt", group: "property", status: "live", icon: "search-house", color: "green", href: "househunt.html",
    name: "找房助手", name_en: "Home finder",
    desc: "设好条件去看房源，对比各区房价走势；把看中的地址放进来，自动查洪水、山火、strata、学区、犯罪率，再算贷款和印花税。",
    desc_en: "Set your search, open the listings and compare suburb price trends; add the addresses you like to check flood, bushfire, strata, school zones and crime, then work out the loan and stamp duty.",
    sources: ["househunt", "househunt_nsw", "househunt_vic", "househunt_qld", "househunt_sa", "househunt_tas", "suburb_prices"] },
  { id: "fengshui", group: "property", status: "live", icon: "luopan", color: "red", href: "fengshui.html",
    name: "风水", name_en: "Feng shui",
    desc: "八字 + 紫微斗数（支持全家多人）、玄空飞星、梅花易数 + 峦头：看坐向、飞星盘、周边路水山煞与全家分房建议；南半球同时算不对调和南北对调。",
    desc_en: "BaZi & Zi Wei Dou Shu (whole family), flying stars, and Meihua with landforms: orientation, charts, surrounding roads/water/hills, and per-person room picks — both standard and flipped readings." },
  { id: "mingli", group: "personal", status: "live", icon: "moon-star", color: "violet", href: "mingli.html",
    name: "命理与运势", name_en: "Birth chart & outlook",
    desc: "按出生日期、时间、地点排八字、紫微斗数、七政四余和西洋星盘（上升星座等），看今年、本月、今天的运势，四种方法对照；再配个人风水方位、搬家日子和找房候选。",
    desc_en: "BaZi, Zi Wei, the Seven Governors and a Western chart (rising sign and more) from your birth details: this year's, month's and today's outlook with the four methods side by side, plus personal directions, moving days and your home-finder shortlist." },
  { id: "gold", group: "market", status: "live", icon: "gold", color: "amber", href: "commodities.html#gold",
    name: "黄金", name_en: "Gold",
    desc: "国际金价，可以换算成澳元、人民币、欧元，按盎司或按克看。",
    desc_en: "The international gold price in US, Australian, Chinese or euro currency, per ounce or per gram.",
    sources: ["commodities"] },
  { id: "oil", group: "market", status: "live", icon: "drop", color: "slate", href: "commodities.html#oil",
    name: "石油", name_en: "Oil",
    desc: "布伦特和 WTI 原油价格，按桶或按升看，还有金油比。",
    desc_en: "Brent and WTI crude prices per barrel or per litre, plus the gold-to-oil ratio.",
    sources: ["commodities"] },
  { id: "stocks", group: "market", status: "live", icon: "candles", color: "violet", href: "stocks.html",
    name: "股票", name_en: "Stocks",
    desc: "美股、A 股、港股、日股、韩股和欧元区的主要指数和大公司：TradingView 风格的 K 线图、三十多种指标、信号过去灵不灵、技术评分、选股扫描和热力图。",
    desc_en: "Indices and large companies in the US, China, Hong Kong, Japan, Korea and the euro area: TradingView-style charts, 30+ indicators, how reliable each signal has been, technical ratings, a screener and a heatmap.",
    sources: ["stocks"] },
  { id: "compare", group: "market", status: "live", icon: "twin-lines", color: "blue", href: "compare.html",
    name: "走势对比", name_en: "Pattern match",
    desc: "选一段指数或股票的走势，在 1871 年以来的历史里找形状最像的时期（可以快慢不同，大中小周期一起比），看它们之后怎么走、和平时有什么不同，并检验这种对比过去准不准。",
    desc_en: "Pick a stretch of an index or stock chart and find the most similar periods in history back to 1871 (allowing faster or slower versions, and matching longer cycles too); see what followed, how that differs from usual, and how reliable such comparisons have been.",
    sources: ["stocks"] },
  { id: "fx", group: "market", status: "live", icon: "swap", color: "teal", href: "fx.html",
    name: "汇率助手", name_en: "Exchange rates",
    desc: "澳元、人民币、美元、欧元之间的汇率：短期、中期、长期趋势，支撑和阻力价位，利差和央行议息，大事件前后怎么走，还有这些判断过去准不准。",
    desc_en: "The Australian dollar, Chinese yuan, US dollar and euro: short, medium and long-term trends, support and resistance levels, interest rate gaps and central bank meetings, how rates moved around big events — and how reliable each reading has been.",
    sources: ["commodities", "fx"] },
  { id: "rates", group: "market", status: "live", icon: "percent", color: "red", href: "rates.html",
    name: "利率", name_en: "Interest rates",
    desc: "利率知识：央行利率是什么、为什么升降；12 个央行几十年来的利率（英国从 1836 年起），标出经济危机、高通胀和衰退；利率和通胀、国债、房价、房贷的关系，以及加息降息周期。每天更新。",
    desc_en: "Interest rate basics: what central bank rates are and why they move; decades of rates for 12 central banks (the UK back to 1836) with crises, high inflation and recessions marked; how rates connect with inflation, bonds, house prices and mortgages; and rate cycles. Updated daily.",
    sources: ["rates"] },
  { id: "bonds", group: "market", status: "live", icon: "bond", color: "green", href: "bonds.html",
    name: "国债", name_en: "Government bonds",
    desc: "国债知识：国债是什么、价格和收益率为什么反着走、收益率曲线、什么推动长期利率、风险和利差；配上美、德、法、意、希、英、日、中、澳九国每天更新的国债收益率、政府债务和谁在买美债。",
    desc_en: "Government bond basics: what a bond is, why prices and yields move in opposite directions, the yield curve, what moves long-term rates, risks and spreads — with daily yields for the US, Germany, France, Italy, Greece, the UK, Japan, China and Australia, government debt and who buys US Treasuries.",
    sources: ["bonds"] },
  { id: "news", group: "news", status: "live", icon: "news", color: "slate", href: "news.html",
    name: "全球新闻", name_en: "World news",
    desc: "世界各地的热点、政治、财经和各国央行的利率决定，按时间排好，可以搜索；只收录允许转载的来源（维基百科每天的要闻、各国央行官网），每 3 小时自动更新。",
    desc_en: "Top stories, politics, business and central bank rate decisions from around the world, in time order and searchable. Only sources that allow reuse (Wikipedia's daily news summaries and central banks' own websites); refreshed every 3 hours.",
    sources: ["news"] }
];
