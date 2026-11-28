// 全站的页面和工具清单：每页顶部的导航、首页的工具卡片，都从这里生成。
// 放置位置：仓库里的 assets/tools.js
//
// 加一个新工具（例如股票）：
//   1. 新建它的页面（例如 stocks.html）：开头照着其他页面引用 assets/site.css、tools.js、site.js，
//      <body> 后面放 <header class="site-header" id="siteHeader" data-page="stocks"></header>
//   2. 在下面 GEP_PAGES 加一行（顶部导航），把 GEP_TOOLS 里它那一项的 status 改成 "live"、填上 href
//   3. 想在首页卡片上显示最新数字：在 index.html 的 METRICS 里加一个同名函数
//   4. 改了 assets/ 里的文件，把各页面引用它们的 ?v= 数字加 1（浏览器才会马上用新的）

// 顶部导航（按顺序显示）
window.GEP_PAGES = [
  { id: "home",        label: "首页",     href: "index.html" },
  { id: "houseprices", label: "房价",     href: "houseprices.html" },
  { id: "commodities", label: "黄金石油", href: "commodities.html" },
  { id: "househunt",   label: "找房",     href: "househunt.html" }
];

// 首页的工具卡片
//   status："live" = 已上线（卡片可以点开）；"next" = 下一步要做；"plan" = 计划中
//   group：类别（卡片左上角的小字）
//   icon：assets/site.js 里 ICONS 的名字；color：assets/site.css 里的 --c-颜色
//   sources：data/run_status.json 里对应的数据源（首页用来显示"数据正常 / 更新失败"）
window.GEP_GROUPS = { property: "房产", market: "市场" };
window.GEP_TOOLS = [
  { id: "houseprices", group: "property", status: "live", name: "房价监控", icon: "house-chart", color: "blue",
    href: "houseprices.html",
    desc: "澳洲八大首府城市每月的房价中位数、1970 年以来的长期走势，以及和世界各国的对比。",
    sources: ["monthly", "quarterly", "longrun"] },
  { id: "househunt", group: "property", status: "live", name: "找房助手", icon: "search-house", color: "green",
    href: "househunt.html",
    desc: "设好条件去看房源；把看中的地址放进来，自动查洪水、山火、strata、学区、犯罪率，再算贷款和印花税。",
    sources: ["househunt", "househunt_nsw", "househunt_vic", "househunt_qld", "househunt_sa"] },
  { id: "gold", group: "market", status: "live", name: "黄金", icon: "gold", color: "amber",
    href: "commodities.html#gold",
    desc: "国际金价，可以换算成澳元、人民币、欧元，按盎司或按克看。",
    sources: ["commodities"] },
  { id: "oil", group: "market", status: "live", name: "石油", icon: "drop", color: "slate",
    href: "commodities.html#oil",
    desc: "布伦特和 WTI 原油价格，按桶或按升看，还有金油比。",
    sources: ["commodities"] },
  { id: "fengshui", group: "property", status: "next", name: "风水", icon: "luopan", color: "red",
    desc: "在找房地图上看房子的坐向（二十四山）和周边环境，按你选的方法给出提示。" },
  { id: "stocks", group: "market", status: "plan", name: "股票", icon: "candles", color: "violet",
    desc: "澳股、美股、A 股的主要指数和走势。" },
  { id: "fx", group: "market", status: "plan", name: "汇率", icon: "swap", color: "teal",
    desc: "澳元、人民币、美元、欧元之间的汇率走势。" }
];
