# CONTEXT — Ge_P 工具箱（房价、黄金石油、汇率、找房……）

> 这份文件说明项目是做什么的、文件放在哪里、怎么运作。以后无论是自己还是 AI 助手接手，先读这份。

## 目标

**首页（`index.html`，2026-11-28 起）是各种查询工具的集合**：房价、黄金、石油、汇率（2026-12-03 加入）、找房、风水（2026-11-30 加入）、命理、股票和走势对比（2026-12-04 加入）。每个工具一张卡片，显示最新数字；全站用同一套样式和顶部导航（`assets/`）。
**全站有中文和英文两种语言（2026-11-29 起）**：右上角「中文 / EN」切换，英文版给珀斯本地居民看（见下方「中英文」）。

最早做的是 **Perth（珀斯）房价监控网页**（现在的 `houseprices.html`），同时对比澳洲八大首府城市的房价。
「黄金与石油」页监控 **黄金和石油**（2026-11-13 加入），可换算成美元 / 澳元 / 人民币 / 欧元。
「找房助手」页（2026-11-14 加入，现在支持六个州）：按条件去 Domain / realestate 找房，自动查候选房子的
strata、洪水、山火等隐藏信息，并算贷款和印花税。

- 网页部署在 **GitHub Pages**（免费、无需服务器）
- 数据由 **GitHub Actions** 每天自动检查更新，不需要手动操作
- 重点看 **月度数据**（realestate.com.au），能及时反映涨跌；季度官方数据用来看长期走势

## 文件结构（每个文件放在哪里）

```
Ge_P/                              ← 仓库根目录
├── index.html                     ← 首页：各种查询工具的集合（卡片按 assets/tools.js 生成，显示各工具的最新数字）
├── houseprices.html               ← 房价（2026-11-28 以前叫 index.html；页面、样式、图表都在这一个文件里）
├── commodities.html               ← 黄金与石油（同样是一个文件）
├── househunt.html                 ← 找房助手（西澳 / 新州 / 维州 / 昆州 / 南澳 / 塔州，页面上方切换；同样是一个文件）
├── fengshui.html                  ← 风水（八字 + 紫微斗数支持全家多人、玄空飞星、梅花易数 + 峦头；2026-11-30 加入；同样是一个文件）
├── mingli.html                    ← 命理：八字、紫微斗数、七政四余、西洋占星排盘，年 / 月 / 日运势四法对照，个人风水和找房候选（2026-12-02 加入）
├── fx.html                        ← 汇率助手：澳元 / 人民币 / 美元 / 欧元的短中长期趋势、参考价位、利差、央行议息和大事件（2026-12-03 加入）
├── stocks.html                    ← 股票：六个市场的指数和大公司，TradingView 风格的 K 线图、指标、信号检验、评分、选股、热力图（2026-12-04 加入）
├── compare.html                   ← 走势对比：选一段走势，在 1871 年以来的历史里找最像的时期，看之后怎么走、和平时比、检验准不准（2026-12-04 加入）；背景因素（利率周期）和综合可信度（2026-12-06 加入）
├── CONTEXT.md                     ← 本文件：项目说明
├── assets/                        ← 全站共用的文件（2026-11-28 加入）
│   ├── i18n.js                    ← 中英文切换：选语言、T()、data-en、日期写法（每页 <head> 里最先引用，2026-11-29 加入）
│   ├── site.css                   ← 共用样式：颜色、字体、顶部导航、卡片、按钮
│   ├── site.js                    ← 共用：顶部导航（按 tools.js 生成）、图标、网站标志
│   ├── tools.js                   ← 页面和工具清单：顶部导航、首页卡片都从这里来（加新工具从这里开始）
│   ├── calendar.js                ← 历法：二十四节气、农历、八字四柱（风水页和首页用，2026-11-30 加入）
│   ├── ziwei.js                   ← 紫微斗数：十二宫、纳音五行局、十四主星庙旺利陷、六吉四煞禄马、生年四化、阳宅人宅合参（2026-12-01 加入）
│   ├── cn_districts.js            ← 出生地区县经度表（京沪津渝广深杭宁苏汉蓉西安的区县），八字真太阳时细到区县用（2026-12-01 加入）
│   ├── birth.js                   ← 出生资料：出生地城市表（含经纬度）、读写 ge_p_fengshui_birth、地名查经纬度（风水页和命理页共用，2026-12-02 加入）
│   ├── astro.js                   ← 天文和占星：月亮、行星位置，上升点、天顶、宫位、相位，二十八宿和七政四余（命理页和首页用，2026-12-02 加入）
│   ├── fortune.js                 ← 运势：大运、流年 / 流月 / 流日四法打分和对照、命卦、方位、择日、找房候选 × 个人（命理页用，2026-12-02 加入）
│   ├── fx.js                      ← 汇率计算：交叉汇率、均线、RSI、趋势三票和历史检验、支撑阻力、位置统计、利差关系、事件前后涨跌（汇率页和首页用，2026-12-03 加入）
│   ├── analog.js                  ← 走势对比计算：每天一个点的对数价格、形状 + 节奏相似度、时间伸缩、大中小周期、同一时期去重、之后的分布、平时、随机对照、逐年检验；检验时也比“只用利率周期相同的相似时期”（走势对比页用，2026-12-04 加入，2026-12-06 加利率检验）
│   ├── stocks.js                  ← 股票计算：周线 / 月线合成、30 多种指标、支撑阻力、背离、九转、30 种信号和历史检验、技术评分（股票页用，2026-12-04 加入）
│   ├── ask.js                     ← 命理页第 5 步「提问模式」：经历 / 问题的文字解析、四法“应期”信号、和前后几年几个月比的命中检验、加权、设置和出生时间对比、以后的时机和应对（2026-12-03 加入）
│   ├── remedy.js                  ← 命理页「补运」：按八字和紫微找出盘里的不足，给传统补法和生活习惯，每条带依据（2026-12-05 加入）
│   ├── fengshui.js                ← 风水模块：罗盘、磁偏角、坐向、玄空飞星、梅花易数、峦头分析、全家八字+紫微评分与分房建议，和找房页面的接口
│   ├── au_address.js              ← 澳洲六州官方门牌地址、地块边界与整街门牌列表查询（风水页搜门牌、地图反查、反向找房第 3 级用，2026-12-01 加入）
│   ├── reverse_hunt.js            ← 反向 AI 选房：按全家八字 + 紫微从城市立极点筛区 → 区内筛好街与峦头 → 街道精筛门牌号（2026-12-01 加入）
│   └── favicon.svg                ← 网站图标
├── data/
│   ├── monthly.csv                ← 月度数据：各城市每月中位价、月度/年度变化（自动累积）
│   ├── annual_growth.csv          ← 月度数据：各城市年度涨幅历史，2015 年至今（每次整份重写）
│   ├── prices.csv                 ← 季度数据：ABS 成交中位价，2002 年至今（自动更新）
│   ├── last_checked.txt           ← 上次自动检查的时间（自动生成）
│   ├── longrun/                   ← 长期数据（1970 年至今）
│   │   ├── countries.json         ← 国家清单（代码、名称、货币）：想加国家就在这里加一行（手动维护）
│   │   ├── cities.json            ← 城市清单（国家、城市、中文名、英文名（可选）、来源、编号）：想加城市就加一行（手动维护）
│   │   ├── history_au_cities.csv  ← 澳洲各城市 1970–2003 年度中位价（手工整理，不会变）
│   │   ├── history_cn_national.csv← 中国全国新房均价 1991–2015（手工整理，不会变）
│   │   ├── events.json            ← 历史事件清单（1970 年起的金融危机等，中英文，手动维护）
│   │   ├── national.csv           ← 各国全国房价指数，季度（自动更新，BIS）
│   │   ├── fx.csv                 ← 各货币兑美元汇率，季度平均（自动更新，BIS）
│   │   ├── cpi.csv                ← 各国物价指数，季度（自动更新，BIS）
│   │   └── cities.csv             ← 各城市房价 = 历史数据 + ABS + FHFA + BIS 城市指数（自动生成）
│   ├── commodities/               ← 黄金与石油（第二页用，全部自动更新）
│   │   ├── monthly.csv            ← 月平均价（美元）：黄金每盎司、布伦特和 WTI 每桶，1960 年起（世界银行）
│   │   ├── oil_daily.csv          ← 每日原油现货价（美元/桶），1986 年起（EIA）
│   │   ├── gold_daily.csv         ← 每日金价（美元/盎司），周一到周五每天记一笔，从 2026-11-13 开始积累（gold-api.com）
│   │   ├── fx_daily.csv           ← 每日汇率：1 美元兑澳元 / 人民币 / 欧元，1999 年起（欧洲央行）
│   │   └── fx_monthly.csv         ← 月平均汇率，1957 年起（BIS）
│   ├── fx/                        ← 汇率页用（2026-12-03 加入；每日汇率本身在 commodities/fx_daily.csv）
│   │   ├── policy_rates.csv       ← 四家央行的政策利率，每次变动一行（date,bank,rate；BIS，自动更新）
│   │   ├── calendar.json          ← 接下来约 13 个月的议息日期和公布时间（UTC；各央行官网，自动更新）
│   │   └── events.json            ← 只和汇率有关的大事（人民币汇改、德拉吉、缩减恐慌等 9 件，中英文，手动维护）
│   └── househunt/                 ← 找房（第三页用，全部自动更新；新州、维州、昆州、南澳、塔州的在 househunt/nsw/、vic/、qld/、sa/、tas/ 里）
│       ├── prices.json            ← 区域房价（西澳；其他州在各自文件夹里）：ABS 按统计区 SA2 的成交中位价（每天检查，ABS 每年更新）
│       └── suburb_sa2.json        ← 每个区在哪些 ABS 统计区（SA2）、各占多少（scripts/build_suburb_sa2.rb 一次性生成，每天的脚本会补新区）
│       ├── suburbs.json           ← 珀斯和皮尔地区 465 个区域：名称、邮编、范围（Landgate）
│       └── rates.json             ← 平均房贷利率和现金利率（澳洲储备银行）
├── scripts/
│   ├── update_monthly.rb          ← 抓取月度数据的脚本（由 Actions 运行）
│   ├── update_longrun.rb          ← 更新长期数据的脚本（由 Actions 运行）
│   ├── update_commodities.rb      ← 更新黄金和石油数据的脚本（由 Actions 运行）
│   ├── househunt_lib.rb           ← 两个找房脚本共用的小工具（下载、shapefile、多边形、写 JSON）
│   ├── update_househunt.rb        ← 更新找房页面西澳数据的脚本（由 Actions 运行）
│   ├── update_househunt_nsw.rb    ← 更新找房页面新州数据的脚本（由 Actions 运行）
│   ├── update_househunt_vic.rb    ← 更新找房页面维州数据的脚本（由 Actions 运行）
│   ├── update_househunt_qld.rb    ← 更新找房页面昆州数据的脚本（由 Actions 运行）
│   ├── update_househunt_sa.rb     ← 更新找房页面南澳数据的脚本（由 Actions 运行）
│   ├── update_househunt_tas.rb    ← 更新找房页面塔州区域名单的脚本（由 Actions 运行；其他资料网页直接查 theLIST）
│   ├── update_suburb_prices.rb    ← 更新找房页面「区域房价」（六个州的 prices.json，ABS Data by Region；由 Actions 运行）
│   ├── update_fx.rb               ← 更新汇率页的央行利率和议息日程（data/fx/ 的前两个文件；由 Actions 运行）
│   ├── build_suburb_sa2.rb        ← 一次性生成 data/househunt/suburb_sa2.json（区 → 统计区对照，手动运行，约 5 分钟）
│   └── track_failures.rb          ← 记录各数据源连续失败几天，连续 3 天才报警（写 data/run_status.json）
└── .github/
    └── workflows/
        └── update-data.yml        ← 定时任务：每天运行一次
```

没有需要安装的东西，也没有"编译"步骤。`data/` 里的文件都不用手改。

## 怎么运作

1. **每天 UTC 0:10（珀斯早上 8:10）**，GitHub Actions 运行 `update-data.yml`（2026-12-05 以前是 UTC 22:00 = 珀斯早上 6 点；改晚是因为新浪要到珀斯 7–8 点才出美股前一天的日 K。
   不放整点是因为 GitHub 整点最忙，定时任务常常推迟）
2. 第 ① 步运行 `scripts/update_monthly.rb`，读取 PropTrack 最新一个月的数据（PropTrack 网页的图表；2026-11 起图表不更新了，
   我们的数据落后时改读 realestate.com.au 每月的房价报告文章，见下方第 ① 部分）：
   - 这个月的数据写进 `data/monthly.csv`（已有的月份覆盖，新月份追加 —— 所以历史会越积越长）
   - 年度涨幅历史整份写进 `data/annual_growth.csv`
   - 每月 7 号以后还没有上个月的数据，这一步算失败（连续 3 天就提醒），免得数据停了也没人知道
3. 第 ② 步从 ABS 下载季度数据，保存为 `data/prices.csv`
4. 第 ③ 步运行 `scripts/update_longrun.rb`：按 `countries.json` 和 `cities.json` 下载各国全国指数、汇率、物价、
   外国城市指数，并把历史数据和刚更新的 ABS 数据合并成 `data/longrun/cities.csv`（所以必须排在第 ② 步之后）
5. 第 ④ 步运行 `scripts/update_commodities.rb`：下载黄金、石油价格和汇率（见下方第 ⑦ 部分）
6. 第 ⑤ 步运行 `scripts/update_househunt.rb`（西澳），第 ⑥ 步运行 `scripts/update_househunt_nsw.rb`（新州），第 ⑦ 步运行 `scripts/update_househunt_vic.rb`（维州），第 ⑧ 步运行 `scripts/update_househunt_qld.rb`（昆州），第 ⑨ 步运行 `scripts/update_househunt_sa.rb`（南澳），第 ⑩ 步运行 `scripts/update_househunt_tas.rb`（塔州）：更新找房页面用的区域名单和平均房贷利率（见下方第 ⑧ 部分）
   第 ⑪ 步运行 `scripts/update_suburb_prices.rb`（找房页的区域房价），第 ⑫ 步运行 `scripts/update_fx.rb`（汇率页的央行利率和议息日程，见「汇率」一节），
   第 ⑬ 步运行 `scripts/update_stocks.rb`（股票页和走势对比的日 K，新浪财经 + 腾讯财经；还有走势对比页「背景因素」用的各国央行政策利率，BIS；见「股票」一节），
   第 ⑭ 步运行 `scripts/update_fundamentals.rb`（股票页的基本面卡片，美国证监会 SEC 的财报，见「股票」一节的「基本面」）
7. 各步互不影响：一个失败，其他照常更新，失败的那一项保留旧数据不动。
   `scripts/track_failures.rb` 把每个数据源连续失败的天数记在 `data/run_status.json`；**连续失败 3 天**才让运行显示红色 ✗（GitHub 发邮件），
   偶尔一天的网站故障不再报警（2026-11-27 改，之前 11 月 16、19、24 日的三次失败都是外部网站临时故障）
8. 自动提交（commit），GitHub Pages 随后自动重新发布

## 数据来源

> **数据来源的原则（2026-12-06 改）**：以前全站只用政府等公开数据；2026-12-06 用户取消了这条原则，全站都适用。
> 现在可以用 realestate.com.au 等商业网站公开的网页，但仍然：不绕过登录、验证码、人机检查、403 或限流（被挡住就保留旧数据）；
> 只在我们的数据落后时才去读，请求尽量少；网页上写明数字从哪来；要不要用新的来源（例如抓房源）由用户决定。

### ① 月度：realestate.com.au / PropTrack Home Price Index

- PropTrack 是 realestate.com.au（REA Group）旗下的数据部门，每月 1–3 号发布上个月的房价指数
- 页面：https://www.proptrack.com.au/home-price-index/
- 抓取方式：该页面嵌入了 4 个 Flourish 图表，数据直接写在图表网页的源码里，脚本读取的就是它们：
  - `9981590` 各首府城市年度涨幅（按月，2015 年至今；不含 Darwin）
  - `9981562` 全部住宅表 · `9981587` 独立屋表 · `9981583` 公寓表（月度变化 / 年度变化 / 中位价）
  - 网址格式：`https://flo.uri.sh/visualisation/<编号>/embed`
- **2026-11 起这 4 个图表不再更新**（停在 2026-10，2026-12-06 检查时发现：11 月的报告 12-01 已经发布，图表最后一次更新是 11-03）。
  PropTrack 改成每月在 realestate.com.au 发一篇房价报告文章，每个月的图表都是新编号。所以脚本（2026-12-06 起）在**我们的数据落后时**去读这篇文章：
  - 文章网址：`https://www.realestate.com.au/insights/realestate-com-au-home-price-report-<月份英文小写>-<年>/`（例如 `...-november-2026/`）；
    网址找不到时再到目录页 `https://www.realestate.com.au/insights/` 里找这个月的房价报告。普通 `curl` 就能打开，没有人机检查。
  - 文章里嵌入了几个 Flourish 故事（`data-src="story/<编号>?…"`，网址 `https://flo.uri.sh/story/<编号>/embed`），其中一个里有三张表
    「<Month> <Year> Home price growth by GCCSA for dwellings / houses / units」（名字里的月份必须对得上）；
    数据写在故事网页的源码里：`<表的编号>: {"rows": (function(array, column_names, metadata, timestamps){…})([{"columns":[名称, 月度, 年度, 中位价]}, …]`，
    表名在 `new Flourish.Visualisation(<编号>, <版本>, {"id":…,"name":"…"…})` 里。表里还有 "Regional Areas"、"Rest of NSW" 等，脚本只取首府、首府合计和全国（共 30 行）。
    直接打开表的网址 `flo.uri.sh/visualisation/<编号>/embed` 会回 403（不公开），所以要从故事里读。
  - 文章在每月最后一天 13:01 UTC（东部时间 1 号凌晨）发布；还没发布时网站回 404，脚本就说「还没发布，明天再试」，不算失败；
    7 号以后还没有才算失败。被网站挡住（403、429 等）也算失败，不重试、不绕过，保留旧数据。
  - 年度涨幅（`annual_growth.csv`）：图表有的月份用图表；之后的月份用报告里各城市「全部住宅」的年度涨幅接上（两者是同一个数，脚本一直拿 Perth 核对）。
  - 核对：2026-10 的数据用两个来源各读了一次，30 行完全一样；2026-11 的数字也和 PropTrack 的 PDF 报告对过（Perth 全部住宅 −0.5% / −2.3% / $924,000）。
  - 旧图表还在读（年度涨幅 2015 年起的历史从那里来）；如果哪天读不到了，脚本照常用报告文章，只是不再更新旧的历史。
- `data/monthly.csv` 的列：`month, region, type, median, monthly_pct, annual_pct`
  - `type`：`dwelling` 全部住宅 / `house` 独立屋 / `unit` 公寓
  - `region`：8 个首府城市 + `Capital cities`（首府合计）+ `National`（全国）
- **历史数据怎么来的**：2025-09 至 2026-09 是从 PropTrack 每月的 PDF 报告里手工整理的（全部住宅）；
  独立屋/公寓从 2026-09 开始有。2026-10 起由脚本自动获取（2026-10 来自图表，2026-11 起来自报告文章）。
- **重要局限**：
  - PropTrack 每个月都会修订历史数据。我们存的是"当月报告公布的数值"，所以相邻两个月中位价的差距，
    可能和公布的"月度变化"对不上（例如 Perth 2026 年 8→9→10 月公布的月度变化都是约 -0.3%，
    但公布的中位价是 $980k → $968k → $949k）。网页上的"较近期高点"是用公布的中位价直接算的，仅供参考。
  - 2026-09 全国中位价：报告表格写 $886,000，报告首页写 $881,000，这里采用首页的 $881,000。
  - 如果报告文章改版（网址变了、找不到三张表、表名变了），这一步会失败、保留旧数据，需要按新的样子改脚本（`REPORT_URL`、表名的规则）。
  - realestate.com.au 主站的房源 / 区域页面有反爬虫保护，不抓（我们不绕过）；2026-12 起读的是它的月度房价报告文章（普通新闻页，见上面）。

### ② 季度：ABS（澳大利亚统计局）

- **Total Value of Dwellings**（目录号 6432.0），数据集 `RES_DWELL`，免费、官方、无需 API key
- 接口：`https://data.api.abs.gov.au/rest/data/ABS,RES_DWELL,1.0.0/...`
- 指标：`3` = 独立屋成交中位价，`4` = 公寓/联排成交中位价（单位"千澳元"，网页里乘以 1000）
- 地区代码：`5GPER` Perth · `1GSYD` Sydney · `2GMEL` Melbourne · `3GBRI` Brisbane ·
  `4GADE` Adelaide · `6GHOB` Hobart · `7GDAR` Darwin · `8ACTE` Canberra
- 每季度发布一次（季度结束后约 2–3 个月），所以比月度数据滞后很多；最新一季是初步数据

> 两个来源统计方法不同（PropTrack 是估值模型指数，ABS 是实际成交中位价），数字不能直接比较。

### ③ 长期：各城市 1970–2003 年度中位价（学术论文）

- 来源：Peter Abelson & Demi Chung (2004)《Housing Prices in Australia: 1970 to 2003》，
  Macquarie University 经济系研究论文，表 1（独立屋）和表 3（公寓）。
  原网址已失效，用的是 Internet Archive 存档：
  `https://web.archive.org/web/2005/http://www.econ.mq.edu.au/research/Abelson_9_04.pdf`
- **这不是官方统计**。ABS 没有 2002 年以前各城市的成交中位价；作者根据各州土地登记/估价部门 (VG/LTO)、
  房地产协会 (REIA)、联邦银行 (CBA) 的记录拼接整理，早年部分数字是由均价折算（减 8–9%）的估计值。
- 存在 `data/longrun/history_au_cities.csv`，格式 `country,city,type,period,value,source`，一次整理，不会自动更新。
- 各城市起始年份：
  - 独立屋：Sydney / Melbourne / Perth 1970，Adelaide / Hobart / Canberra 1971，Brisbane 1973，Darwin 1986
  - 公寓：Sydney 1970，Melbourne / Adelaide 1974，Brisbane / Perth / Canberra 1980，Hobart 1984，Darwin 1997
- **与 ABS 的衔接**：网页上 2001 年及以前用论文的年度数据，2002 年起用 ABS 季度数据（公寓：2003 年及以前用论文，
  2003 年第 3 季度起用 ABS）。两者口径不同，衔接处有落差。用两者都有的 2002 年比较（ABS 四个季度平均 ÷ 论文）：
  Sydney +4%，Melbourne +1%，Brisbane −6%，Adelaide 0%，**Perth +3%**，Hobart −10%，Darwin −6%，Canberra +14%。
  公寓的落差更大（Perth 约 +20%，部分原因是 ABS 的"attached dwellings"包含联排）。跨越 2002 年的比较只能看大趋势。
- 涨幅图不跨来源计算：2002 年及以前 = 论文的当年 ÷ 上一年；2003 年起 = ABS 当季 ÷ 去年同季。
- 已知疑点：论文表 1 里 Perth 1973 和 1974 年都是 $18,850（可能是原文笔误），照原样保留。
  Hobart 1982 年原文印作 "40.325"，按 40,325 处理；Hobart 1982–83 是作者插值。

### ④ 长期：全国房价指数（BIS，1970 年至今）

- 来源：国际清算银行 (BIS) "Selected residential property prices"，数据集 `WS_SPP`，季度，免费、无需 API key
- 接口：`https://stats.bis.org/api/v1/data/WS_SPP/Q.<国家代码>..?format=csv`
  - `VALUE`：`N` 名义、`R` 实际（扣除通胀）；`UNIT_MEASURE`：`628` 指数（2010 = 100）、`771` 同比 %
- 存在 `data/longrun/national.csv`，格式 `country,period,nominal,real`
- 网页上"扣除通胀"用的物价指数来自 BIS 物价数据 `cpi.csv`（见第 ⑤ 部分）。澳洲 1970 → 2026 年第 2 季度物价约涨了 15 倍。
- BIS 只有全国数字，没有分城市。
- 目前清单里有 4 个：澳大利亚 `AU`、美国 `US`、中国 `CN`、欧元区 `XM`（2026-11-12 加入后三个）。
  各国口径不同（据 BIS 文档 https://www.bis.org/statistics/pp_selected_documentation.pdf ）：
  - 澳大利亚：1970–1986Q2 各首府中位价；1986Q3–2003Q2 八大首府独立屋；2003Q3–2021 八大首府全部住宅；2022 起全国全部住宅
  - 美国：1970–1975Q3 现有独栋住宅平均售价；1975Q4 起现有住宅价格指数
  - 中国：**2005Q2 才开始**；2005Q2–2015 是 70 城新建住宅，2016 起是 70 城二手住宅（国家统计局数据，BIS 计算）。
    这组数据显示 2005 年以来名义只涨约 49%、扣除通胀后略低于 2005 年，不少研究认为 70 城指数低估了实际涨幅，使用时要留意
  - 欧元区：1975–1991 是 BIS 估算；1992 起各成员国全部住宅

### ⑤ 国际对比：各国大城市、汇率、物价（2026-11-12 加入）

用户的目标：**找不同国家、不同城市房价曲线的规律**（涨跌周期是否相似），只要大城市。

| 内容 | 来源 | 频率 | 起始 |
|---|---|---|---|
| 美国 8 个都会区：纽约、洛杉矶、芝加哥、达拉斯、休斯敦、华盛顿、迈阿密、旧金山 | FHFA House Price Index（All-Transactions，独栋住宅，美国政府公开数据） | 季度 | 1975–76 |
| 欧元区 8 城：巴黎、柏林、马德里、罗马、米兰、阿姆斯特丹、维也纳、布鲁塞尔 | BIS 详细房价数据 `WS_DPP`（各国统计局 / 央行的数据） | 季度 | 布鲁塞尔 1973、维也纳 1986、巴黎 1992、阿姆斯特丹 1995、柏林 2003、马德里 2007、罗马 / 米兰 2010（到 2023 年底为止） |
| 北京（二手住宅） | BIS `WS_DPP`（国家统计局 70 城数据） | 月度 → 换算成季度 | 2011 |
| 中国全国新房均价（元 / 平方米） | 国家统计局"新建商品住宅平均销售价格"，经聚汇数据 (fangjia.gotohui.com) 转载 | 年度 | 1991–2015 |
| 汇率（1 美元兑多少澳元 / 人民币 / 欧元） | BIS `WS_XRU`，季度平均；欧元 1999 年以前是 BIS 的合成欧元 | 季度 | 澳元、人民币 1957；欧元 1974 |
| 物价指数（澳、美、中、欧元区） | BIS `WS_LONG_CPI`，月度换算成季度；欧元区 1990 年以前用"名义房价指数 ÷ 实际房价指数"推算后接上 | 季度 | 澳 1922、美 1913、中 1995、欧元区 1975 |

- 接口：
  - FHFA：`https://www.fhfa.gov/hpi/download/quarterly_datasets/hpi_at_metro.csv`（一个文件含所有都会区，按 CBSA 编号筛选）
  - BIS 城市：`https://stats.bis.org/api/v1/data/WS_DPP/<编号>?format=csv&detail=dataonly`，编号见 `cities.json`
  - BIS 汇率：`WS_XRU/Q.<国家>.<货币>.A`；BIS 物价：`WS_LONG_CPI/M.<国家>.628`
- 外国城市都是**指数**（type = `index`），不是价格，所以只出现在"国际对比"图里，不出现在澳洲的中位价图里。
- **各城市口径差别很大**，只适合比较走势和周期：巴黎是二手公寓，布鲁塞尔是二手独栋，维也纳含新旧公寓和独栋，
  柏林是自住房（vdp 银行协会），美国是独栋住宅的重复交易指数，北京是二手住宅。
- 美国大都会区在 FHFA 里按"分区 (MSAD)"统计，如纽约用的是 New York-Jersey City-White Plains 分区。

**中国数据的缺口（重要）**

- **中国城市目前只有北京**。BIS 只收录了北京。上海、广州、深圳等要用国家统计局 70 城数据，
  但统计局数据库的旧接口 (data.stats.gov.cn/easyquery.htm) 现在返回 403，新版门户没有公开接口，
  用程序抓取被判定为未授权访问，所以没有做。可行的办法：
  用户自己在统计局网站 https://data.stats.gov.cn 查询并导出 Excel，放进项目后整理成 `history_cn_cities.csv`；
  或用浏览器在该网站上逐个城市手动查看后抄录。
- **"往前再找 10 年"**：中国全国指数（BIS）2005 年才开始。更早的只找到全国新房均价（1991–2015，年度）。
  它是成交总额 ÷ 成交面积，不调整质量和地段（新房越卖越偏远时会被拉低），与 BIS 的指数不是同一种口径，
  所以作为单独的一条线"全国新房均价（年度）"放在中国城市分组里，没有和 BIS 指数拼接。
  2016 年以后的数值在转载网站上需要登录才显示，没有收录。2010–2015 年的数值未能与统计局原始出版物核对。
- 两条中国全国线可以互相印证：2005–2015 年新房均价涨了约 125%，同期 BIS 的 70 城指数只涨约 41%。

**国际对比图的算法**

- 最多 4 条线，每条线可选任一国家的全国指数或任一城市。
- 货币：各自本币 / 美元 / 人民币 / 澳元 / 欧元。换算 = 本币数值 × 当期平均汇率。默认美元。
- 扣除通胀：本币模式下用各自国家的物价；换算成同一种货币后，用该货币所在国的物价（如美元用美国物价）。
- 指数模式：所有要画的线都有数据的第一个时点算作 100。数据比所选起点晚两年以上的线不画，并提示。
- 年度涨幅模式：年度数据比上一年，季度数据比去年同一季度；不需要统一起点，所以所有线都会画。
- **看周期建议用"年度涨幅 + 各自本币 + 扣除通胀"**。换算成同一种货币后，曲线里混入了汇率本身的涨跌
  （澳元兑美元常有 ±30% 的波动），会掩盖房价自身的周期。
- 鼠标提示：各条线频率不同（年 / 季），所以每条线各显示离鼠标最近的一个点，并标明它是哪个时期。

### ⑥ 历史事件标记（2026-11-12 加入）

- 清单在 `data/longrun/events.json`，手动维护，不会自动更新。每个事件一行：
  `{ "date": "2008-09", "region": "global", "title": "全球金融危机（雷曼破产）", "note": "一两句说明", "title_en": "Global financial crisis (Lehman collapse)", "note_en": "English note" }`
  - `title_en`、`note_en`：英文版显示的标题和说明（2026-11-29 起 41 个事件都有；新加的事件也要写，没写时英文版会显示中文）
  - `date`：年份 `"1981"` 或年月 `"2008-09"`
  - `region`：`global` 全球 / `AU` 澳洲 / `US` 美国 / `CN` 中国 / `EU` 欧洲
  - `end`（可选）：仍在持续的事件写 `"ongoing"`，图上会从开始到今天涂一层浅红色底；已结束的可写结束年月，如 `"2009-06"`
  - 编号按时间自动排，不用手写
- 显示在：Perth 独立屋与公寓、Perth 与其他城市、年度涨幅 · 长期、国际对比（共 4 张图），月度图表不显示。
- 图上画竖虚线；图的上方放编号标记，排成上下两排，从右往左摆（最新的事件最密）。
  放不下时标记可以稍微偏离竖线（最多约 24 像素），再放不下才合并（如"11–13"）；鼠标移上去 / 手机点一下显示说明。
- 显示事件时，横轴会延长到最新的事件（如 2026 年 10 月），所以数据右边会有一小段空白：这表示事件已经发生，但数据还没更新到那个时候。
- "历史事件"卡片里可以：开关、按地区筛选（选某地区时也会显示全球事件）、展开完整列表。
  近几年事件很密，长期图表加了「2015 起」的时间范围，用它看最清楚。
- 目前 41 个事件（1973 石油危机 → 2026 年 10 月 AI 股票大跌），其中 18 个在 2022 年以后。
  持续中的有两个：俄乌战争（2022-02 起）、伊朗战争（2026-02-28 起，美国和以色列对伊朗，伊朗封锁霍尔木兹海峡）。
  2022 年以后的事件：俄乌战争、全球加息、ChatGPT、硅谷银行倒闭、以色列—哈马斯战争、碧桂园违约、恒大清盘、
  美联储降息、中国一揽子刺激、DeepSeek、澳洲降息、美国"解放日"关税、以伊 12 日战争、澳洲重新加息（2026 年 5 次到 4.85%）、
  伊朗战争、澳洲预算收紧负扣税和资本利得税（2026-05）、美联储重新加息（2026-09）、AI 股票见顶后大跌（2026-10）。
- 日期和数字据公开资料（新闻、维基百科、各国央行公告）核对；"持续中"的状态截至 2026 年 11 月中，以后要手动更新。
- 没有放入的：中国 2016 年"930 新政"、中国 2026 年 9 月购房补贴（都没找到可靠来源确认）。
- **注意**：事件只是时间参考，标在图上不代表它导致了房价变化。
- 如果不想要这个功能：删掉 `events.json` 即可（网页找不到这个文件就不显示事件，其他图表不受影响）。
  旧版网页备份在本机（会话文件夹里的 `backup-v3/`）。

### ⑦ 第二页：黄金与石油（2026-11-13 加入）

两个页面之间用最上方的切换栏跳转（"房价" / "黄金与石油"）。第二页的切换栏右边还有货币选择，
所选货币会记在这台设备的浏览器里，下次打开不用重选。

| 内容 | 来源 | 频率 | 起始 | 更新 |
|---|---|---|---|---|
| 黄金、布伦特、WTI 月平均价（美元） | 世界银行 Commodity Markets "Pink Sheet"（CMO-Historical-Data-Monthly.xlsx） | 月 | 1960（WTI 1982） | 每月初发布上个月 |
| 布伦特、WTI 每日现货价（美元/桶） | 美国能源信息署 EIA（网页表格 RBRTE、RWTC） | 日 | 1986–87 | 通常每周三发布到上周 |
| 每日金价（美元/盎司） | gold-api.com 的最新现货价（免费、无需账号） | 日 | **2026-11-13**，周一到周五每天记一笔慢慢积累（周末休市不记，2026-12-06 起） | 每个工作日 |
| 每日汇率 | 欧洲央行 ECB 参考汇率（eurofxref-hist.zip，以欧元为基准换算成"1 美元兑多少"） | 日 | 1999（人民币约 2005 起有） | 每个工作日 |
| 月平均汇率 | BIS `WS_XRU` 月度 | 月 | 1957（欧元 1974，1999 前为 BIS 合成欧元） | 每月 |

- 世界银行的下载地址每个月会变，脚本会先打开 https://www.worldbank.org/en/research/commodity-markets 找最新的文件链接。
  Excel 文件用 `unzip` 读取（GitHub Actions 自带），不需要安装任何库。
- 核对：EIA 每日布伦特 2026 年 10 月平均 123.9 美元，世界银行月平均 125.0 美元，基本一致。
- **没找到免费的每日金价历史**：伦敦金银市场协会 LBMA 的官方数据接口拒绝程序访问；gold-api.com 的历史数据要注册账号拿密钥；
  上海黄金交易所的数据接口被判定为不能用程序访问。所以每日金价从 2026-11-13 起由自动任务每天积累，更早的只有月平均价。
- **"各国价格"是换算出来的**：国际价格 × 当天汇率，不是当地市场的实际成交价。
  中国国内金价（上金所）常有溢价或折价；各地金店零售价要另加加工费和税；1 桶原油 ≠ 加油站汽油价。
  每日价格用 ECB 当天汇率（找不到当天就用之前最近一天），月平均价用 BIS 当月平均汇率。
- 单位：1 金衡盎司 = 31.1034768 克；1 桶 = 158.987 升。

**页面内容**
1. 顶部：黄金、布伦特、WTI 最新价（所选货币和单位）+ 约 1 个月、约 1 年的涨跌幅
2. 表格：四种货币下的最新价格（黄金每盎司 / 每克，原油每桶 / 每升）
3. 时间范围 1 年 / 5 年 / 20 年 / 全部（1960 起），对数坐标，历史事件开关（用同一份 `events.json`）
4. 黄金价格图、原油价格图（布伦特 + WTI）、金油比（1 盎司黄金能换几桶布伦特，和货币无关）
5. 黄金图和原油图右上角有「实时行情」链接，在新窗口打开 Trading Economics / Barchart 的对应页面（只是跳转，不读取它们的数据）
- 5 年以内的视图用每日价格（黄金在 2026-11 之前仍是月平均）；更长的视图用月平均价，最近几周接上每日价格。

**为什么不直接用 Trading Economics / Barchart 的数据**（2026-11-13 查过）
- Trading Economics：免费测试账号已停用；数据接口最便宜每月 $199，且只有企业版允许把数据放到公开网站上；使用条款只给个人分析用。
- Barchart：免费数据接口已下线，现在要找销售报价；网站条款只允许个人非商业使用，并明确禁止用程序抓取。
- 本网站是公开的，放它们的数据属于"转发"，所以只加了跳转链接。

**以后可以加的**
- 白银、铜等（世界银行同一个文件里就有，加几行即可）
- 每日金价历史：如果用户愿意注册 gold-api.com 拿免费密钥（存在 GitHub 的 Secrets 里），可以补上历史
- 各国加油站汽油零售价：美国 EIA 每周、澳洲 AIP 每周、欧盟 Weekly Oil Bulletin 每周、中国发改委调价

### ⑧ 第三页：Perth 找房助手（2026-11-14 加入）

**用法**：① 设条件 → 一键打开 Domain / realestate.com.au 的搜索结果 → ② 地图上看洪水区、山火区等 →
③ 把看中的房子地址贴进候选清单（或在地图上点那栋房子）→ 自动查隐藏信息（含面积）→ ④ 算贷款、印花税和前期现金 → ⑤ 面积换算和每平米价格（2026-12-05 加入）。

**房源从哪来**：本页**不读取任何房源数据**，只生成带条件的搜索链接。
- Domain 链接（已在浏览器里验证，Domain 能正确识别全部条件）：
  `https://www.domain.com.au/sale/?suburb=como-wa-6152&ptype=house,town-house&bedrooms=3-any&bathrooms=2-any&carspaces=1-any&price=0-750000&landsize=300-any&establishedtype=established&keywords=pool&excludeunderoffer=1&ssubs=0`
  （已成交用 `/sold-listings/`；多个区域用逗号分开；`ssubs=0` = 不含附近区域）
- realestate.com.au 链接：每个区域一个，格式如 `/buy/property-house-with-3-bedrooms-between-0-750000-in-como,+wa+6152/list-1?numBaths=2&numParkingSpaces=1&misc=ex-under-contract`。
  **这个网站在 Claude 的浏览器里打不开，所以链接格式没能实际测试**（格式参考了公开资料）；如果打开后条件不对，要再调整。
  土地面积、新旧条件没放进 realestate 链接，需要在网站上再选。
- 为什么不直接抓房源：realestate.com.au 和 Domain 都禁止程序抓取；Domain 的官方 API 条款不允许把房源给第三方看，
  上线前还要 Domain 审核。本网站是公开的，所以只做跳转链接。
  （2026-12-06 用户取消了“只用公开数据”的原则，但两家的房源页都有反爬虫保护，我们不绕过；要不要换别的办法由用户决定。）

**隐藏信息怎么查**：网页在浏览器里直接查询西澳政府的公开地图服务 SLIP
（`https://public-services.slip.wa.gov.au/public/rest/services/SLIP_Public_Services`，不需要账号，允许网页直接访问）。

| 检查项 | 图层（数据集编号） | 怎么判断 |
|---|---|---|
| 找地址、画地块、算面积 | Places_and_Addresses/4（LGATE-002 地址和地块） | 按区域 + 街名查整条街，再匹配门牌号（支持 5/12、12-14 这种写法） |
| Strata | Property_and_Planning/135（LGATE-284 规划图范围） | 地块中心落在 "SP" 开头、状态不是 Retired 的规划图里 = strata（含 survey-strata） |
| 洪水 | Water/23（DWER-014 行洪道、洪泛边缘）、Water/21（DWER-020 各频率洪泛区） | 行洪道、河道、≤20 年一遇 = 风险；百年一遇范围 = 注意；更罕见的 = 信息 |
| 山火 | Bush_Fire_Prone_Areas/23（OBRM-026） | 地块碰到山火易发区 = 注意 |
| 规划 | Property_and_Planning/112、111、48（DPLH-071 分区、DPLH-070 R-Codes、DPLH-023 区域规划） | 区域规划保留地（如公园、道路保留地）= 风险；R-Code 按平均面积粗算能分几户 |
| 遗产 | People_and_Society/7、16、15（DPLH-006、090、089） | 在州遗产名录、本地遗产名单或遗产区 = 注意 |
| 污染场地 | Environment/5（DWER-059） | 地块本身登记 = 风险；200 米内有 = 信息 |
| 交通噪音 | Property_and_Planning/100（SPP 5.4，DPLH-057） | 在噪音评估范围 = 注意 |
| 机场噪音 | Property_and_Planning/77、78（SPP 5.1 珀斯机场、5.3 Jandakot） | 在 ANEF 噪音区 = 注意 |
| 河流管控区 | Property_and_Planning/11（DBCA-028） | 在天鹅河 / 坎宁河开发管控区 = 信息 |
| 酸性土 | Soil_Risk_Map/3（DWER-055） | 有风险记录 = 信息 |

- 洪水、山火、交通噪音按"整块地"判断（地块稍微往里收一点，避免只是擦边）；其他按地块中心点判断。
- 地图图层用同一个服务的 `export` 接口画成瓦片；洪水、山火等用 `dynamicLayers` 参数自己定颜色（政府默认颜色太淡）。
  地图上的洪水只画百年一遇及更常见的范围。底图：OpenStreetMap；航拍图：Landgate Locate（免费公开）。
- 这些是规划用的参考信息，不能代替产权调查、strata 报告、建筑检查（网页底部有提醒）。

**贷款计算**
- 印花税按 WA Treasury 2026 年 5 月 7 日起的税率（写在 `househunt.html` 的 `transferDuty` 里）：
  一般税率 5 档；自住且 ≤ $20 万的优惠税率；首次置业：房屋 ≤ $60 万免、$60–80 万每 $100 交 $16.15；
  空地 ≤ $45 万免、$45–55 万每 $100 交 $20.14。**州政府改税率时（通常在 5 月预算），要改这里。**
- 默认利率 = 澳洲储备银行表 F6 的"新贷款 · 自住 · 浮动利率"平均值（`data/househunt/rates.json`，每天自动更新）；
  用户自己改过的利率会记住。
- 还显示：利率高 3% 时的月供（银行审批的压力测试）、LVR > 80% 时的 LMI 提醒、首次置业补助（FHOG）提醒。

**个人数据只在本机**：找房条件、候选房源、贷款设置都存在浏览器的 localStorage（键名 `ge_p_househunt`），
不会上传到 GitHub。换设备用页面上的「导出备份 / 导入备份」（JSON 文件）。网页代码里的默认条件是空的，不写任何个人信息。

**候选房源的编号（2026-12-06 起接力编号）**：用户说“我已经删除 1 和 2 了，但是跳出来就是 3 和 4，我需要的是继续接力”。现在每个州从 1 开始**连续**编：
删掉一间，后面的往前补上（删了 1、2，原来的 3、4 变成 1、2）；新加的接在最后（编号 = 现在一共几间）；导入备份的接在已有的后面。
做法：`househunt.html` 的 `renumber(某个州)`（按原来的编号排、编号一样时保持原来的先后，重新编 1…N，`nextNo` = N + 1），在载入（`loadState`，有改动就马上存回去）、
加入（`addCandidate`）、删除、导入时调用。以前存的数据（有空号的）打开找房页时自动重新编好。只改编号，候选房源的 `id` 不变（风水页的 `hh=id`、`ge_p_fengshui_hh`、`#cand-id` 都用 id，不受影响）。
地图上的数字、卡片、「⑤ 面积换算」的「从候选带入」、地图「风水」图层的弹出框都直接读 `c.no`，跟着变。
风水页的 `huntCandidates()` 读找房页的资料时也按同样的规则现算编号（找房页删过、之后还没打开过找房页时，存着的编号可能还有空号），所以「从找房页的候选房源里选」和上方「这是找房页候选清单里的 #N」都和找房页一致。

**怎么扩展（已留好位置）**
- 新的隐藏信息检查：在 `househunt.html` 的 `CHECKS` 里加一项（写一个 `run` 函数，返回等级和说明）。以前加的候选房源打开页面时会自动只补查新的这一项（`fillMissingChecks`）。
- 新的地图图层：在 `OVERLAYS` 里加一行。
- 风水（2026-12-02 已融入，见「风水」一节）和区域房价（2026-12-02 加入，见下面）都做好了，页面上的「以后会加的」卡片已经去掉。
- **区域房价（2026-12-02 加入）**
  - 来源：澳洲统计局 **ABS Data by Region**（数据集 `ABS_REGIONAL_ASGS2021`，CC BY 4.0），经 ABS Data API 下载
    （`https://data.api.abs.gov.au/rest/data/ABS,ABS_REGIONAL_ASGS2021/HOUSES_2+HOUSES_3+HOUSES_4+HOUSES_5.SA2..A?format=csvfile`，不写版本号 = 最新版）：
    独立屋（established house transfers）和联排 / 单元房（attached dwelling transfers）的成交中位价、成交宗数，
    按统计区 SA2（通常是一个区或两三个相邻的区，例如 "Applecross - Ardross"）和首府 / 州其他地区（GCCSA，例如大珀斯 5GPER），
    **每个财年（7 月到次年 6 月）一个数**，目前是 2019-20 到 2024-25（文件里年份写财年结束的那年：2020 … 2025）。ABS 每年更新一次（通常年中以后），成交太少的统计区不公布（null）。
  - 为什么用 ABS：各州政府自己公开的区级房价只有维州（Victorian Property Sales Report，按区每季）和南澳（data.sa.gov.au，阿德莱德都会区每季）；
    新州 Valuer General 的批量成交资料用程序下载会被拒绝（403），西澳 Landgate 的区级报告要付费，昆州、塔州没找到开放的区级资料；
    Domain、realestate、REIWA 不能用。ABS 六个州都有、口径一样，所以先用它（缺点：一年一个数、按统计区不是按区）。
  - 每天由 `scripts/update_suburb_prices.rb` 下载，写成各州的 `prices.json`（西澳在 `data/househunt/prices.json`，其他州在各自文件夹）：
    `{ source, years, city: { GCCSA: { n, zh, h, u } }, sa2: { 代码: { n, g, h, hc, u, uc } }, sub: { "区名大写|邮编": [[SA2, 百分比], …] } }`。
    没变化时文件内容不变（不会每天都提交）。检查：最新一年至少 1500 个统计区有独立屋中位价，否则当作失败、保留旧文件。
    失败记录在 `track_failures.rb` 的 `suburb_prices`，首页找房卡片的数据状态也包括它。
  - 区 → 统计区对照：`data/househunt/suburb_sa2.json`，由 `scripts/build_suburb_sa2.rb` **一次性**生成：
    ABS 的 mesh block 分配表（`MB_2021_AUST.xlsx` 每个小街区属于哪个 SA2，`SAL_2021_AUST.xlsx` 属于哪个区）
    加 2021 年人口普查每个 mesh block 的住宅数（Mesh Block Counts），算出每个区的住宅有多少落在每个 SA2。
    名字对不上（2021 年以后新设的区）或同州有同名区的，用 ABS 公开地图服务（`geo.abs.gov.au/arcgis/rest/services/ASGS2021/SA2/MapServer/0`）查区范围中心点在哪个 SA2。
    以后 suburbs.json 多了新区，每天的脚本会自己补（每次最多 80 个）；查不到的（中心点在海上，例如 Botany Bay、Pittwater）记成空的，不再重查。
    **ABS 换成 2026 年版地理分区（ASGS Edition 4）时**，Data by Region 会换数据集和统计区代码：要改 `update_suburb_prices.rb` 的 `ABS_API`、
    `househunt_lib.rb` 的 `ABS_SA2_LAYER`，并重跑 `build_suburb_sa2.rb`（分配表网址也要换成新版的）。
  - 找房页：
    ① 「所选区域对比」下面多了「所选区域房价」：每个所选区域对应的统计区、独立屋和联排 / 单元房中位价、成交宗数、5 年涨跌，加上首府整体一行；
       一个区跨几个统计区时主行用住宅占多数的那个，并注明「这个区约 N% 在这里」，另外占 25% 以上的统计区各多一行
       （例如 Parramatta 的 CBD 部分没有独立屋成交，North Parramatta 部分有）。下面是走势图（SVG，自己画）：按钮切换独立屋 / 联排·单元房，
       每个统计区一条线（几个区在同一统计区时合成一条，最多 6 条），颜色按所选区域的顺序固定（`--s1`…`--s6`，深色模式另有一组），虚线是首府整体；
       鼠标移上去（手机点一下）显示那一年每条线的数字；线不多、屏幕够宽时线的末端写名字。选择存在 `state.ui.priceKind`。
    ② 每个候选房源多一个「区域房价」大方框（现算的 `live` 检查，`priceCheck(c)`）：中位价、小走势图，说明里有成交宗数、5 年涨跌、
       另一种房子的中位价、和首府整体比、和自己填的价格比。房型填了公寓 / 联排 / villa 时先看联排 / 单元房的中位价。
       候选房源所在的统计区按它的位置查 ABS 地图服务（`ensureSa2(c)`，结果存在 `c.sa2`；查不到就按区名对照）。地图弹出框里也有这一行。
    ③ 页面底部写了数据来源和授权（ABS Data by Region，CC BY 4.0）。
- **面积（2026-12-05 加入）**：用户说想知道房子的**总面积**和**实际使用面积**来帮助选房。
  - 各州官方公开数据能给的（2026-12-05 查过，用真实地址测过）：

    | 州 | 土地面积 | 房屋占地（屋顶轮廓） | strata 单位面积 |
    |---|---|---|---|
    | 西澳 | 按地块边界算（LGATE-002 没有面积字段，许可是 Landgate 自定的） | 没有（DPIRD-084 只有农业区的「房屋群」，不能用） | 没有 |
    | 新州 | Lot 图层的 `planlotarea` + `planlotareaunits`：**只有近年新登记的地块有**（例如 DP126xxxx），老地块是空的 → 按边界算 | 没找到 | 没有 |
    | 维州 | 按边界算（Vicmap Parcel 只有 `Shape__Area`，是网络墨卡托投影的面积，在墨尔本偏大约 1.6 倍，不能用）；公寓每个单位都画成整栋楼的地 | WFS 的 `building_polygon` 只有大楼，住宅没有 | 没有 |
    | 昆州 | 地籍第 4 层 `lot_area`（**全州都有**，和边界算的一般差 1% 左右） | **有**：`Structure/BuildingsAndSettlements/MapServer/11`（Buildings – Queensland series，激光扫描自动生成，按项目区、不是全州，`status='Current'` 是最新的；`bsm_max − dtm_centre` ≈ 最高处离地面的高度，`capturestartdate` = 扫描日期；CC BY 4.0） | 没有（楼房式 strata 的单位不在平面图上） |
    | 南澳 | 没有（没有公开地籍） | 没有 | 没有 |
    | 塔州 | 第 38 层 `MEAS_AREA`（部分地块有，0 = 没有；`COMP_AREA` 是按图算的） | **有**：`TopographyAndRelief/MapServer/35` Building Footprints（城镇住宅有；CC BY 3.0 AU；`MEAN_HGT` 基本是空的） | **有**：Vertical / Horizontal Strata 地块的 `MEAS_AREA`（strata plan 上的面积，可能比图上画的大，例如 198 对 131 m²，含庭院等）；Body Corporate 那块就是整块地（单位都在它里面） |

  - **实际使用面积（室内居住面积）哪个州都没有公开数据**：只能看房源平面图、卖房合同（新州 contract for sale、维州 Section 32 一般附 strata plan / plan of subdivision）、建筑商图纸，或者自己量。
  - 页面：
    ① 候选房源多一个「面积」大方框（`CHECKS` 里的 `area`，六个州共用一项，`areaCheck(site, cand)`；在 `candCard` 里排在 strata 后面）：
       土地面积（官方登记优先，`officialLand`；和按边界算的差 10% 以上时提醒「可能包括几块地」）；strata 写「整块地，多户共用」；
       房屋占地（`buildingsOn`：地块范围里的建筑，`shareInLot` 在每个建筑上取 20×20 个点数有多少在地块里，跨界的只算里面那部分，不到 8 m² 的不算）；昆州另写高度和扫描年份；
       塔州 strata 单位面积（`tasUnitAreas`：按单位号在地址库里找产权编号 PID，再找那个 strata 地块；没写单位号时写整个 plan 的单位数和面积范围）。
       结果存在 `c.checks.area`（`land`、`official`、`footprint`、`unitArea`）。以前加的候选房源没有这一项，打开页面时 `fillMissingChecks` 只补查这一项。
       地图弹出框（点地图、点候选）也有这一行；点地图的弹出框不再写按边界算的「地块约 X m²」（会和官方面积对不上）。南澳直接写「查不到」。
    ② 「填写 / 修改房源信息」加「建筑总面积」「室内居住面积」（`c.floor`、`c.internal`）；三个面积栏都可以带单位（`parseArea`：30 squares、2000 sqft、60坪、1 亩、0.5 acre、1 ha），存成平方米。
       卡片上多一行每平米价格（按土地 / 建筑 / 室内）和室内占建筑总面积的比例（`perM2Line`）；条件里的「土地面积」也优先用官方面积（`landFor`）。
    ③ 新卡片「⑤ 面积换算和每平米价格」（`#areaCard`，`renderAreaCalc` / `wireAreaCalc`，数字存在 `state.ui.area`）：房价 + 土地 / 建筑总面积 / 室内面积，各自选单位（m²、平方英尺、squares、坪、亩、英亩、公顷；英文版不列坪和亩），可以从候选房源带入；
       算每平米（和每坪 / 每平方英尺）价格、室内 ÷ 建筑总面积、建筑 ÷ 土地（类似容积率）。下面是「面积怎么看」说明：土地面积、建筑总面积（含车库、alfresco；squares）、室内居住面积、房屋占地、strata 单位面积（可能含阳台、车位、储藏间），
       和国内的建筑面积 / 套内 / 公摊 / 得房率对照（英文版没有这一段），去哪里找真实数字（六个州土地登记处的链接）。候选卡片上的「面积怎么看 ↓」会跳过来并打开说明。
    ④ 页脚加了面积数据的来源和授权。
  - 单位：1 square = 100 平方英尺 = 9.290304 m²；1 坪 = 400/121 ≈ 3.3058 m²；1 亩 = 10000/15 ≈ 666.7 m²；1 英亩 = 4046.856 m²。
- **犯罪率和学校（2026-11-14 加入，当天已上传 GitHub）**
  - 数据由 `scripts/update_househunt.rb` 的第 3–5 步生成，放在 `data/househunt/`：
    `schools_wa.json`（西澳教育部每年第一学期学校名单，SLIP Education 图层，公立 + 私立，只留珀斯和皮尔一带）、
    `wa_police_districts.json`（每个区属于哪个警区 + 各警区人口）、`wa_police_districts.geojson`（珀斯 8 个警区的简化边界）、
    `crime_wa.json`（各警区最近 12 个月和前 12 个月的罪案数、每千人比率）。
  - 犯罪数据：西澳警察局 crime time series（`https://www.wa.gov.au/media/48429/download?inline`，xlsx 里的 Data 页，每季度更新）。
    **警方只公布到警区**（珀斯都会区 8 个：Armadale、Cannington、Fremantle、Joondalup、Mandurah、Midland、Mirrabooka、Perth），没有每个区（suburb）的数字。
  - 人口：澳洲统计局 SA2 估计人口（最新一年，数据接口 `ABS_ANNUAL_ERP_ASGS2021`），按 2021 年人口普查各区人口的比例分到警区；
    警区边界是 WAPOL-002（data.wa.gov.au 的 shapefile，脚本自己解析）。边界或人口年份没变时脚本会跳过重算；警方没发布新数据时也跳过。
  - 「跟珀斯平均比」= 全部罪案和入室盗窃两项比率的平均（1 = 平均），分 5 档：≤0.75 明显偏低、≤0.9 偏低、≤1.1 接近、≤1.25 偏高、>1.25 明显偏高。
  - 学校分类（脚本里的 `school_kind`）：P 小学、S 中学、K12 小学到中学、X 特殊学校 / 高年级学院 / 幼儿园（不参与"最近学校"）。
    Perth Modern 是全部考试入学，标 `sel`，不算普通公立中学。西澳的学区（local intake area）没有公开的地图数据，
    所以网页只算直线距离，并链接到教育部 Schools Online 的学校页让用户核对。**My School（ACARA）的成绩数据不允许转载，网页只放链接。**（这是 ACARA 自己的条款；2026-12-06 取消“只用公开数据”后，要不要用由用户决定。）
  - 网页里：这两项是"现算"的检查（`CHECKS` 里带 `live` 的两项），不存进候选房源，数据更新后自动跟着变；
    隐藏条件多了犯罪率、公立小学 / 中学距离、目标学校；条件下面有「所选区域对比」表；地图多了「犯罪率（警区）」和「学校」两个图层。
    用户说明过不需要车站（珀斯大部分人开车）。
- **新州（NSW）版（2026-11-27 加入）**：页面上方「西澳 WA / 新州 NSW」切换；两个州的条件和候选房源分开保存
  （localStorage 里 `regions.WA` / `regions.NSW`，贷款和界面设置共用；以前只有西澳时的保存格式会自动转成 `regions.WA`）。
  - 每个州的设置在 `househunt.html` 的 `REGIONS` 里；检查在 `CHECKS` 里用 `region` 区分（犯罪率、学校两项共用，按州分别计算）；
    地图图层是 `OVERLAYS_WA` / `OVERLAYS_NSW`。加一个州 = 在这三处各加一份，再写一个数据脚本。
  - 地址：NSW Spatial Services 的 Property 图层。先按完整地址查（例如 `10 ESSEX STREET EPPING`，很快），
    再按「门牌 + 街名」开头查，最后才按街道查地址库（AddressString，慢，十几秒）。strata 楼在 Property 里有整栋一条和每个单位一条。
  - 检查：strata（Lot 图层 planlabel 以 SP 开头 + StrataHub 单位数）、洪水（Planning Portal 洪水规划图，**只覆盖少数市政府**，
    所以查不到时显示「信息」而不是绿勾，并提醒看 10.7 规划证书）、山火、规划（分区、最小地块面积——乡村地区单位是公顷——、限高、规划保留地）、
    遗产（LEP + 州遗产名录）、矿区沉降区、滑坡、酸性土。新州没有公开的污染场地地图服务，只在页脚给 EPA 名单链接。
  - 学校：教育部公立学校名单 + **学区边界**（local enrolment area，CC BY）。学区边界全州有 10 MB，脚本把它切成 211 块
    （`data/househunt/nsw/catchments/t*.json` + `index.json`，每块不超过 150 KB），网页只下载地址所在的那一块。
    目标学校在新州按「在不在学区里」判断；精英中学（fully selective）没有学区，不能设为目标。私立学校来自 Spatial Services 地名库（去掉公立的）。
  - 犯罪率：BOCSAR 每个区（suburb）每月罪案数（SuburbData.zip，约 440 MB 的 CSV，每年更新一次左右），按区算每千人比率，跟新州平均比；
    人口 = 2021 年人口普查 × 所在 SA2 的估计人口增长。BOCSAR 同名的区写成「名字 (地方政府)」，脚本按区所在的地方政府对上。人口不到 1000 的区标「仅供参考」。
  - 印花税：Revenue NSW 2026/27 财年税率（每年 7 月 1 日按通胀调整，**每年 7 月要更新 `transferDutyNSW`**）；
    首次置业 $80 万以下免、$80–100 万减免（按直线估算，页面上写明是估算并链接 Revenue NSW 计算器）；外国买家附加 9%。
  - 航拍图用 Spatial Services 的 NSW_Imagery 瓦片。
- **维州（VIC）版（2026-11-27 加入）**：做法和新州一样（犯罪率按区、学区按边界），`REGIONS.VIC` 里 `crimeBy: "suburb"`、`zones: true`；
  页面里按州区分的地方尽量用这些设置（`R().crimeBy`、`R().zones`、`R().finder`、`R().edu`），不再写死 "NSW"。
  - 地图服务：Vicmap（`services-ap1.arcgis.com/P744lA0wf4LlBZ84`，页面里的 `LYV`）。**按地图上的点查很快，按编号或属性查地块很慢**（10–55 秒），
    所以找地址是：先在 Vicmap Address 按街道查（快），挑出最接近的 8 个，再按地址点查 Vicmap Property 拿地块范围。
    地图上点选用 Vicmap_Property_Address（地块 + 地址，按点查）。同名的区地址库写成 "ASCOT (BALLARAT)"，`suburbs.json` 里的 `q` 就是这个名字。
  - Vicmap 的网址长度有限：带整块地边界的查询太长会返回 404，所以 `arcQuery` 网址超过 1800 个字符时改用表单（POST）发送（所有州通用）。
  - 检查：owners corporation（Vicmap Parcel：同一个 plan 有 lot "CM…" 公共部分，或旧的 SP / RP plan）、洪水（规划覆盖区 LSIO / SBO / FO / RFO）、
    山火（BPA 山火易发区 + BMO 覆盖区）、规划（分区 + 公共征地 PAO + 其他覆盖区）、遗产（HO 覆盖区 + 维州遗产名录 WFS）、
    污染（EAO / PCLO 覆盖区 + EPA 环境审计 WFS）、侵蚀滑坡（EMO）、机场噪音（AEO / MAEO）、沿海酸性硫酸盐土（WFS）。
    覆盖区每个地址只查一次（`vicOverlays`），几项检查共用。WFS 在 `opendata.maps.vic.gov.au/geoserver`，CQL 里的点是"纬度 经度"顺序。
  - 地图图层用同一个 geoserver 的 WMS（`OVERLAYS_VIC` 里的 `wms`），`CQL_FILTER` 选画哪些、`SLD_BODY` 定颜色。航拍图：`base.maps.vic.gov.au` AERIAL_WM_256。
  - 学校：教育部 School Locations（每年一个数据集，脚本从明年往前找最新的；有的年份文件不是 UTF-8）。精英中学只有 4 所，学校编号写在脚本的 `VIC_SELECTIVE` 里。
  - 学区：教育部 Victorian Government School Zones（每年一个数据集，一般是下一学年的），小学、7 年级、单性别中学、初中、高中部各一种（ct：P / Y7 / SS / JS / SR）。
    学区的 ENTITY_CODE = "1" + 学校编号 + 两位校区号（1795001 → 7950）。切块方法和新州共用（`househunt_lib.rb` 的 `build_tiles`）。
    网页下载学区块时带 `?v=索引更新时间`，学区更新后不会用到浏览器里旧的缓存块。
  - 犯罪率：CSA（维州犯罪统计局）每季度的 "Recorded offences by LGA" Excel 里按区（Suburb/Town Name + 邮编）的那一页，解压后 300 多 MB，
    脚本逐行读（`each_xlsx_row`），只读最近两年。罪名按 CSA 代码对到和西澳、新州一样的类别。区的邮编按 Vicmap 地址最多的那个（2026-12-06 起：上次用的邮编只要这个区还有地址在里面就继续用，
    因为地址库重新发布后各邮编的地址数会变——12-05 那次 Melbourne 的 3004 变得比 3000 多，链接和区域房价就变成只看 3004 了）；
    人口普查里同名的区写成 "Bellfield (Banyule)"（地方政府名），按区所在的地方政府对上。
  - 印花税：SRO 现行税率（2021 年 7 月起，**不按年调整**）；自住 $55 万以下优惠税率；首次置业 $60 万以下免、$60–75 万按比例减免，
    空地 2026 年 5 月 7 日起是 $45 万 / $55 万；外国买家附加 8%。
- **昆州（QLD）版（2026-11-27 加入）**：`REGIONS.QLD` 里 `crimeBy: "suburb"`、`zones: true`，犯罪统计的 `unit` 是 `"division"`（见下）。
  - 地图服务：昆州政府 QSpatial（`spatial-gis.information.qld.gov.au`，页面里的 `LYQ`），名字是大小写混合的（"Toowong"），查询用 `UPPER(...)`。
    地址库（LandParcelPropertyFramework 第 0 层）**没有邮编**，所以 `suburbs.json` 的邮编是脚本用澳洲统计局邮编区（POA）算的：区里面取一些点，看大多数落在哪个邮编
    （2026-12-06 起：上次的邮编只要还有点落在里面就继续用，不因为边界小改、票数此消彼长就换来换去）。
    找地址：先按街道查地址库（快），挑出最接近的 8 个，再按地址点查基础地块（第 8 层）。
  - Community titles scheme（昆州的 strata）：整块地在地籍图上是 **lot 0 / 00000**（单位是一层层的 lot，不在平面图上）；旧的 BUP / GTP plan 也算。
    单位数 = 地址库里这个 plan 有单位号的地址数。
  - 布里斯班市内另外查市政府 City Plan 2014 的公开数据（`LYB`，arcgis.com 上的 FeatureServer）：分区、洪水规划区、洪水风险等级（Flood Awareness）、
    1974 / 2011 / 2022 年洪水范围、山火、遗产、传统建筑风貌（character）、滑坡、机场噪音。查到分区或在 Brisbane City 地方政府边界里 = 在布里斯班（`qldInBrisbane`）。
    布里斯班以外的市政府没有统一的公开服务，只用州的图层（粗略洪泛区、东南昆州区域规划等），页面上写明请看市政府的地图。
  - 山火：州的山火易发区（QFES / CSIRO）**只有地图图片**（tiles.arcgis.com，没有可以查询的服务），`qldBushfireAt` 下载地址所在那块图片，
    看周围 9×9 像素的颜色（深红 = 很高、红 = 高、橙 = 中等、斜线 = 缓冲区）。没有图片（404）= 不在山火易发区，所以控制台会有一些 404，正常。
  - 地图图层用 `parts`：州政府地图图片 + 山火瓦片 + 布里斯班要素（`FeatureLite`：放大后按地图范围下载 GeoJSON 来画）。
  - 酸性土用州土壤调查的 1:25,000 / 1:50,000 / 1:100,000 图（不要用"州规划政策调查范围"，那是整个地方政府）。
  - 学校：QSpatial 的州立学校（小学、初中、高中、其他、特殊）和非公立学校（NSSAB）；3 所 Queensland Academies 申请入学，当作"精英中学"（没有学区）。
    学区：小学、初中（7–9 年级，ct "Y7"）、高中（10–12 年级，ct "SR"）；高中学区跟初中一样的就去掉（页面上同一所中学也只列一次）。学区文件约 16 MB、295 块。
  - 犯罪率：QPS 每月的"按警务分区"罪案数（335 个分区，S3 上的大 CSV），全部罪案 = 三个大类相加；人口 = 罪案数 ÷ QPS 公布的每 10 万人比率。
    每个区对应它大部分面积所在的警务分区，所以网页显示"XX 警务分区"（一个分区包括附近几个区）。家暴类用"违反家暴保护令"。
  - 印花税：QRO 现行税率（每 $100 或不足 $100 计）；自住（home concession）；首次置业买二手房 = 自住税率减固定额（$71 万以下 $17,350，每 $1 万少 $1,735，$80 万起没有）；
    首次置业买新房、买地自建（2025 年 5 月 1 日起）免、不限价；2026 年 8 月 1 日起只有公民 / 永久居民等能享受自住优惠；外国买家附加 8%。
- **南澳（SA）版（2026-11-28 加入）**：`REGIONS.SA` 里 `crimeBy: "suburb"`、`zones: true`、`zonesPartial: true`（只有部分学校有学区）、`noLots: true`。
  - **南澳没有公开的地籍（地块边界、strata）和航拍图**。SAPPA 用的地图服务（lsa2.geohub.sa.gov.au）只允许政府自己的网站访问，不要用。
    所以南澳版按门牌地址的点查：找地址和地图点选用 basemap.geohub.sa.gov.au 的地址库（`ALVS2CompositeSearch` GeocodeServer，`findAddressSA`、`saRow`），
    每条地址没有 `_geom`，只有 `_pt`；`siteFromRow` 遇到这种地址返回 `ring: null`。
    Strata 按"同一个门牌有没有单位地址"判断（地址库只列出一部分单位，所以不显示单位数），页面上写明以产权证明为准。
    「地块图」底图是南澳政府街道图（`StreetMapCased_wmas`，有地块边界和门牌号），代替航拍图（`REGIONS.SA.aerialLabel`）。
  - 公开的地图服务：location.sa.gov.au/server6 的 `CodeAmendments_BaseLayers_plansadb`（1 区、2 规划分区）和 `ePlanningPublic/ConsultFlooding`（6/7/8 是现行洪水覆盖区）。
    同一个服务器的 `ePlanning/CurrentOverlays` 等在列表里但打不开（404）。
  - 其他覆盖区（山火 6 种、遗产、历史保护区、风貌区、酸性土、机场噪音、道路拓宽、海岸）来自 PlanSA 的 Planning and Design Code 覆盖区 GeoJSON：
    整个 zip 有 1.1 GB，脚本只读 zip 最后的目录，再用 Range 只下载 GDA94 那一份（压缩后 5 亿字节），边下载边解压，按每行开头的 "name" 只留要用的覆盖区，
    简化后切成小块（`data/househunt/sa/overlays/`，约 11 MB、193 块）。原文件几乎每天更新，脚本**最多每 7 天处理一次**（`OVERLAY_MAX_DAYS`）。
    网页用 `saOverlays(site)` 查一个点在哪些覆盖区里（几项检查共用），地图上的山火、遗产用 `LocalTiles` 按地图范围读切块来画。
  - 学校：教育部公立学校名单（最新的是 2023 年）和 school zone（最新 2025 学年，只有约 130 所热门学校）；`catchments/index.json` 里的 `zoned` 是有学区的学校编号，
    目标学校没有学区时按"最近的公立学校是它"判断。南澳没有公开的私立学校名单。
  - 犯罪率：SAPOL 每季度的 CSV（每个财政年度一个文件，取最新三个），按区和邮编；**只有针对人身和财产的罪案**（`scope: person_property`），
    没有车内财物、家暴、毒品这几类（`c` 里是 null，网页不显示）。人口 = 2021 年人口普查 × SA2 估计人口增长。
  - 印花税：RevenueSA 现行税率（直接按比例，不按每 $100 取整）；南澳没有自住优惠；首次置业买新房或买地（2024 年 6 月 6 日起）免、不限价，买二手房没有减免；外国买家附加 7%。
  - `arcQuery` 第一次连不上（政府服务器刚醒来）会等一秒再试一次（所有州通用）。
- **塔州（TAS）版（2026-11-29 加入）**：`REGIONS.TAS` 里 `crimeBy: "none"`（没有犯罪数据）、`zones: false`（学校按最近的算，跟西澳一样）、`liveSchools: true`。
  - **几乎全部在网页上直接查** Land Tasmania 的 theLIST 公开地图服务（`services.thelist.tas.gov.au`，页面里的 `LYT`，不需要账号）。
    使用条款（LIST Web Services Terms and Conditions，2014 年 12 月）：用了就算接受，没有保证，许可以每个服务 / 图层写的版权说明为准。
    地址、地块、区边界是 CC BY 3.0 AU；遗产名录、应急管理图层 CC BY 3.0 AU；**航拍图（Basemaps/Orthophoto）是 CC BY-NC-ND 3.0 AU：只能非商业使用、不能改图**，网站以后要是放广告或收费，要换掉航拍图。
  - `scripts/update_househunt_tas.rb` 只生成 `data/househunt/tas/suburbs.json`（773 个区：名称、邮编、范围，来自 Localities 图层；4 个没有邮编的无人小岛不放）。
  - 地址：Address Geocodes（图层 43，街道类型是全称，例如 ROAD；PID = 产权编号）。地块：Cadastral Parcels（图层 38），`TENURE_TY` 直接写产权类型：
    Freehold Title 独立产权；Vertical / Horizontal Strata 是 strata 的单位（`VOLUME` = strata plan 编号，**是文字字段，查询要加引号**；`FOLIO` = 单位号）；
    Body Corporate 是 strata 的公共部分（整个 strata 的土地，`FOLIO` 0）；Share Title 是公司产权。单位数 = 同一个 VOLUME、FOLIO > 0 的 strata 地块数。
    "Parent Property Centroid" 的门牌（一块地上分成几户）没有自己的地块，用地址点所在的地块（`tasLand`）。
  - 规划：28 个市政府用全州统一的 Tasmanian Planning Scheme（PlanningOnline 13 分区、14 规划覆盖区 code overlay、15 特定地区规划等）；
    **Kingborough 还在用临时规划**（图层 4 分区、3 覆盖区，代码 120.FRE 山火、120.LDS 滑坡、120.HER 遗产、120.CEH / 120.SLR 海岸等）。`tasPlan` 每个地址只查一次，几项检查共用。
    覆盖区按 `CODE_NO`：3 道路铁路（含未来主要道路）、4 输电线路、6 本地遗产、7 自然资产、8 风景、9 attenuation、10 海岸侵蚀、11 海水淹没、12 洪水易发区、13 山火易发区、14 可能污染、15 滑坡、16 机场。
  - 洪水：规划的洪水易发区（code 12）+ 特定地区规划里跟洪水有关的（例如 Launceston 的 Flood Levee Protected Areas、Flood Risk Precincts）+
    **SES 全州洪水图**（Tasmanian Strategic Flood Map，栅格，用 identify 按点查：2/3 = 50 年一遇深度，12/13 = 百年一遇，22/23 = 两百年一遇，10/11 = 危险等级 H1–H6；
    地块取中间和四边共 5 个点，`tasFloodMap`）。地图上 SES 洪水图把河口也画成深蓝，所以调淡了（opacity 0.45）。
  - 其他检查：山火（规划的山火易发区 + 最近 10 个火季烧过的山火 EmergencyManagementPublic/14）、规划、遗产（塔州遗产名录 HT_Public/0 + 本地遗产）、
    滑坡（矿产资源局的危险等级）、海岸、可能污染的土地、道路铁路噪音、机场噪音、沿海酸性硫酸盐土（GeologicalAndSoils/20）。
  - 学校：网页直接查 theLIST 的 Education 服务（5 公立、10 天主教、11 独立学校），**不转存**（没有写明许可）。公立学校名字是全大写，网页里换成一般写法。
    High School 是 7–10 年级，College 是 11–12 年级（不算"最近的中学"），District School 是小学到中学；infant school 只到 2 年级。
    **学区图层不能用**：2024 年的学区图层（Education/13）注明"只限教育部内部使用"，旧的（2005 年）已经过时，所以按最近的学校算，并链接教育部的 Find your local school。
  - 犯罪率：塔州警察局只公布全州的年度统计（Crime Statistics Supplement，PDF），没有按区的数据，所以塔州不显示犯罪率条件，检查结果写明没有数据。
  - 印花税：SRO Tasmania 现行税率（2013 年 10 月 21 日起没变，每 $100 或不足 $100 计，`transferDutyTAS`）；没有自住优惠；
    首次置业买二手房的免税只到 2026 年 6 月 30 日交割（已结束）；买新房有 $20,000 首次置业补助（2026/27 年度）；外国买家附加 8%。
- **推广到全澳的可行性（2026-11-14 测试）**：本地测试页 `states_test.html`（不上传）从浏览器实时查询各州政府地图服务，32 项全部通过。
  新州、维州、昆州、塔州、首都领地都有可以让网页直接查的地块 / strata / 分区 / 洪水 / 山火服务（维州是 WFS，其余是 ArcGIS）；
  南澳的服务在线但地块和分区图层还没找全；北领地没有找到。每个州的图层名、字段名、印花税、犯罪和学区数据都不一样，
  要做成全国版需要每个州写一份配置（像现在的 `LY` 和 `CHECKS`），是按州逐个加的工作量，不是改个开关。

### 怎么加一个国家或城市

**全国指数**：在 `data/longrun/countries.json` 里加一行即可，脚本和网页都读这个文件，不用改代码。例如：

```json
{ "code": "GB", "name": "英国", "name_en": "United Kingdom", "currency": "GBP" }
```

- `code` 用 BIS 的国家代码；`currency` 是货币代码，脚本会据此下载汇率和物价。
- 网页对比图的下拉框和货币选项会自动出现新国家 / 新货币（新货币的名字要在 `houseprices.html` 的 `CUR_CN` 里补一个，中文表和英文表各一个）。
- `name_en` 是英文版显示的国家名。城市也可以加 `name_en`（不写就显示 `city` 本身，例如 "Boston"）。

**能自动下载的城市**：在 `data/longrun/cities.json` 里加一行，例如
`{ "country": "US", "city": "Boston", "name": "波士顿", "source": "fhfa", "id": "14454" }`。
`source` 目前支持 `fhfa`（id = 都会区 CBSA 编号）和 `bis_dpp`（id = BIS 序列编号）；`local` 表示数据来自 history 文件，不用下载。
已查到但没加入的大城市编号：波士顿 14454、西雅图 42644、亚特兰大 12054、费城 37964、凤凰城 38060。

**只能手工整理的城市数据**：在 `data/longrun/` 里放一个 `history_xx_cities.csv`（列同 `history_au_cities.csv`；
`period` 可以是年 `1975` 或季度 `2002-Q1`），脚本会自动并入 `cities.csv`；再在 `cities.json` 里加一行（`source` 写 `local`），
网页的对比图下拉框就会列出它。

## 网页内容（房价页 houseprices.html）

**月度部分（realestate.com.au）**
1. Perth 全部住宅 / 独立屋 / 公寓中位价 + 月度、年度变化 + 距近期高点跌幅
2. 月度中位价走势图（可切换城市）
3. 年度涨幅走势图：Perth 对比任一城市（3 年 / 5 年 / 全部）
4. 各城市本月数据表（Perth 高亮）

**长期部分（1970 年至今：论文年度数据 + ABS 季度数据）**
统一选项：名义价格 / 扣除通胀；全部 / 1990 起 / 2002 起 / 2015 起；对数坐标；历史事件标记
5. Perth 独立屋与公寓
6. Perth 与任一城市对比（可选独立屋 / 公寓）
7. 年度涨幅 · 长期（跟随第 6 项的城市和类型）

**国际对比 · 国家与城市**
8. 房价走势对比：最多 4 条线，每条可选任一国家（全国）或任一城市；
   指数 / 年度涨幅；货币（各自本币 / 美元 / 人民币 / 澳元 / 欧元，默认美元）；名义 / 扣除通胀；
   起点 1970 / 1980 / 1990 / 2000 / 2005 / 2015（默认 2005）

图表使用 Chart.js（从 cdnjs 加载，无需安装）。网页支持手机和深色模式。

## 首页和全站共用的部分（2026-11-28 加入）

- **`.nojekyll`（2026-12-05 加入，别删）**：仓库根目录的空文件，让 GitHub Pages 不经过 Jekyll、原样发布所有文件。没有它，下划线开头的文件（股票页指数的 `data/stocks/daily/_GSPC.csv` 等）不会发布。

- **首页 `index.html`** 是各种查询工具的集合：上面是今天的汇率和利率，下面每个工具一张卡片，显示最新数字和小走势图
  （鼠标移上去看每个点的日期和数字），以及这个工具的数据最近是否更新成功（读 `data/run_status.json`）。
  - 卡片按 `assets/tools.js` 的 `GEP_TOOLS` 生成：`status` 是 `live`（已上线，能点开）、`next`（下一步要做）、`plan`（计划中）。
  - 卡片上的数字由 `index.html` 里的 `METRICS` 计算，直接读 `data/` 里的文件，和各工具页用同样的文件、同样的算法，所以数字一致。
    黄金和石油用的货币跟着「黄金与石油」页面的选择（浏览器里的 `ge_p_currency`）。
- **全站共用**：每页 `<head>` 里最先引用 `assets/i18n.js`（中英文），再引用 `assets/site.css`；`<body>` 后面放 `<header class="site-header" id="siteHeader" data-page="这一页的 id"></header>`，
  再引用 `assets/tools.js` 和 `assets/site.js`，顶部导航就会自动生成（导航项在 `GEP_PAGES`）。
  header 里原来放的控件（例如黄金石油页的货币选择）会被移到导航栏右边，旁边是「中文 / EN」切换；手机上导航换到单独一行。
  各页自己的 `<style>` 只放这一页专用的样式（图表颜色等）。基础颜色（`--page`、`--ink` 等）只在 `site.css` 里，图表的对比度是按这些颜色检查过的，改之前要重新检查。
- **改了 `assets/` 里的文件**：把所有页面引用它的版本号加 1（例如 `?v=3` 改成 `?v=4`），否则浏览器可能要 10 分钟后才会用新的。
  2026-12-02（命理页）起：`site.css` 是 `?v=3`，`site.js` 是 `?v=4`，`tools.js` 是 `?v=9`（2026-12-03 起），`fengshui.js` 是 `?v=11`（首页、风水页、找房页、命理页都引用），`ziwei.js` 是 `?v=2`，`au_address.js` 是 `?v=4`，`reverse_hunt.js` 是 `?v=3`，`calendar.js`、`cn_districts.js`、`i18n.js`、`astro.js` 是 `?v=1`，`fortune.js` 现在是 `?v=4`（2026-12-03），`birth.js` 是 `?v=2`、`ask.js` 是 `?v=3`（2026-12-03，提问模式；风水页和命理页都引用 `birth.js`），`fx.js` 是 `?v=1`（2026-12-03，汇率页和首页引用），`stocks.js` 是 `?v=1`（2026-12-04，股票页引用）；`analog.js` 是 `?v=2`（2026-12-06 起；走势对比页引用）；`remedy.js` 是 `?v=1`（2026-12-05，命理页「补运」）；2026-12-04（晚）起 `tools.js` 是 `?v=11`、`site.js` 是 `?v=5`（加了 `twin-lines` 图标）。
  **2026-12-05（全站检查和南半球三种算法）起**：`calendar.js` 是 `?v=2`、`birth.js` 是 `?v=3`、`ziwei.js` 是 `?v=3`、`fortune.js` 是 `?v=5`、`remedy.js` 是 `?v=2`、`reverse_hunt.js` 是 `?v=4`（其余不变）。
- **加一个新工具**（例如股票）：① 新建页面（照着现有页面的开头和 header）；② 在 `tools.js` 的 `GEP_PAGES` 加一行，`GEP_TOOLS` 里那一项改成 `live` 并填上 `href`；
  ③ 想在首页卡片上显示数字，就在 `index.html` 的 `METRICS` 里加一个同名函数；④ 需要每天更新数据的话，照着其他 `scripts/update_*.rb` 写脚本，
  在 `.github/workflows/update-data.yml` 加一步，并在 `scripts/track_failures.rb` 的 `SOURCES` 里登记（首页卡片的 `sources` 也填上）；
  ⑤ 页面上的文字都写中英文两种（见下方「中英文」），`tools.js` 里填 `label_en`、`name_en`、`desc_en`。
- 房价页以前叫 `index.html`，现在是 `houseprices.html`。以前收藏的 `…/Ge_P/` 或 `…/Ge_P/index.html` 现在打开首页，从首页或顶部导航点「房价」进去。

## 中英文（2026-11-29 加入）

- **用哪种语言**（`assets/i18n.js`）：网址里有 `?lang=en` 或 `?lang=zh` 就用它并记住；否则用以前在右上角切换过的（浏览器里的 `ge_p_lang`）；
  都没有就看浏览器的语言设置：有中文用中文，否则用英文。所以珀斯本地人第一次打开看到的就是英文版。
  想把英文版发给别人：`https://flyquokka.github.io/Ge_P/?lang=en`（任何一页后面加 `?lang=en` 都可以）。
- 右上角「中文 / EN」：记住选择，再重新打开这一页（找房条件、候选房源、货币选择都存在浏览器里，不会丢）。
- **中文是网页本来的文字，英文模式下才替换**，所以中文版和以前一样
  （2026-11-29 把四个页面、找房的五个州逐页和线上旧版对比过，文字一字不差，只多了切换按钮）。
- 页面里怎么写：
  - 短文字：`<h2 data-en="Monthly median">月度中位价</h2>`（英文时整段换掉，所以元素里不要再放别的标签）
  - 带链接、粗体的段落：`<p data-l="zh">中文……</p><p data-l="en">English……</p>`（`site.css` 只显示当前语言那一段）
  - 属性：`data-en-placeholder`、`data-en-title`、`data-en-aria-label`、`data-en-alt`、`data-en-content`（`<meta>`）
  - 程序里的文字：`T("中文", "English")`（不叫 `L`，因为找房页的地图库 Leaflet 已经用了 `L`）；列表分隔符用 `T("、", ", ")`
  - 日期：`GEP.fmt.month("2026-10")` → "2026 年 10 月" / "Oct 2026"（还有 `day`、`quarter`、`year`、`period`）
  - 每页在 `</main>` 后面调用一次 `GEP.applyLang()`，把固定文字换成英文
- 数据文件里的英文：`events.json` 的 `title_en` / `note_en`，`countries.json` / `cities.json` 的 `name_en`，`tools.js` 的 `label_en` / `name_en` / `desc_en`。
- 找房页：
  - 政府数据里的英文名（分区、覆盖区、学校类型等）：中文版翻成中文；英文版直接显示原文（对照表在英文模式下是空的，例如 `ZONE_CN`），
    或者换成英文说明（例如 `VIC_OVERLAY_CN`、`QLD_RISK`、`SA_OVL_CN`）。犯罪类别的英文名在 `CRIME_EN`。
  - 候选房源存的检查结果是查询时那种语言的文字，所以同时记下 `checkedLang`；换了语言再打开会自动重新查一次（以前没记的当作中文）。
  - 价格：中文写"75 万（$750k）"，英文写"$750k"。
  - **加塔州（或别的州）时**：`REGIONS`、`CHECKS`、印花税说明里的文字都要用 `T("中文", "English")` 写两种。
  - 手机上选州的按钮：中文只显示"西澳"等（`.rc` 里的 " WA" 在窄屏隐藏），以后六个州也放得下。
- 风水：英文版用拼音（Zi、Gui、Ren……）和 N / NE 等方向；罗盘图上二十四山的汉字、八字四柱的汉字（下面加拼音）、卦名后面括号里的汉字，两种语言都保留。
  括号：中文用全角“（）”，英文用半角“ ()”（`fengshui.html` 里的 `par()`）。
- 检查英文版有没有漏翻：英文模式下页面上不应该看得见汉字（「中文」按钮和罗盘图除外）。

## 风水（2026-11-30 加入：`fengshui.html`）

页面 `fengshui.html`（顶部导航「风水」）。用户 2026-11-29 定的做法：**八字 + 玄空飞星、梅花易数 + 峦头**；房子在南半球时**主看“不对调”**（2026-12-05 起可以换成以对调为主），
同时算**“南北对调”**并排对比（两种都说好、或都说不好的地方最可信）；周边要看路冲、反弓、河湖海、山和坡度、医院、墓地、殡仪馆、教堂寺庙、
变电站、高压线等；2026-12-02 已经融入找房页面（见下面「和找房页融合」）。

**怎么用（四步）**
1. 房子位置：输入地址（OpenStreetMap 的 Nominatim；澳洲常常只找到街道，页面会提示再在地图上点屋顶）、从找房页的候选房源导入（带地块边界，最准）、或直接点地图（标记可以拖）。
   可以换航拍图（按房子在哪个州用那个州政府的航拍图，和找房页一样；南澳、北领地没有公开航拍图，用街道图）。
2. 朝向：自动按门前的路估计（有地块边界时用地块对着路的那条边的法线方向；地址里的街名优先），可以手动改度数，输入可选“真北（地图、手机）”或“磁北（罗盘）”。
   建成（或大修）年份 → 元运；不填就按现在的元运（相当于刚大修过）。盘按那一运起，星的好坏按现在的元运看（2026-12-07 起，见「分数逻辑」E）。
3. 八字（可选）：出生日期、时间（可选“不知道几点”，只排三柱）、出生地（城市列表带时区和经度；“其他地方”自己填 UTC 时差和经度），
   真太阳时（默认开）、23 点换日（默认）或 0 点换日（夜子时）。
4. 梅花起卦：现在的时间（默认）、门牌号（“13/5” = 单元号 / 门牌号各为上下卦）、指定时间。

**结果**：总览（不对调、对调、综合三个参考分，综合 = 主看的 2/3 + 另一种 1/3；**以哪一种为主可以换**（2026-12-05 起，`st.main` = `"std"` 默认 / `"flip"`，总览里的「房子在南半球，以哪一种为主」按钮；换了以后主看 / 参考的标签、综合分、白话结论、最适合睡的方位、反向选房的排名都跟着换，两种都照样算）；两种算法逐项对比，标“一致 / 不同”；两种都认为好 / 不好的；峦头的好处和要注意的）、
玄空飞星（两个盘并排，北在上；每格山星、向星、运星、流年星，颜色 = 旺 / 生 / 退 / 衰死 / 五黄；格局和山向星组合）、
峦头（路、河湖海、山和坡度、周边设施，地图上标出；“峦头配合飞星”两种分开列）、八字（四柱、十神、藏干、五行分数、强弱、喜用神、调候、有利方位两种；南半球出生的人用第 3 步「南半球出生」选的算法，并列出三种算法的对照表，见下面「南半球出生的八字」）、
梅花（本卦、互卦、变卦、体用，梅花 × 峦头）、各方位适合做什么（每个方位一张小卡片：两种读法各一行）。

**文件**
- `assets/calendar.js`（`window.GEPCal`，2026-11-30 新增）：二十四节气、农历、八字，全部在浏览器里算。
  - 太阳视黄经：VSOP87 简化版（Meeus《Astronomical Algorithms》附录的项）+ FK5 + 章动 + 光行差；朔：Meeus 第 49 章；ΔT 查表插值。
  - 农历按现行国家标准 GB/T 33661-2017：北京时间定日，冬至所在的月是十一月，两个冬至之间 13 个月时第一个没有中气的月是闰月。
  - 八字：立春换年、“节”换月（五虎遁）、儒略日排日柱、五鼠遁排时柱；出生地时区用浏览器的 `Intl`（含历史夏令时，例如中国 1986–1991、澳洲各州）；
    真太阳时 = 经度 × 4 分钟 + 均时差（NOAA 公式）。出生时间离节气交接不到 2 小时会提醒核对。
  - 喜用神是简化算法：天干 1 分，藏干按 1 / 0.7、0.3 / 0.6、0.3、0.1 计分，月令 ×2；同我 + 生我 ≥ 55% 身强、≤ 45% 身弱；再看调候（冬生喜火、夏生喜水）。
  - 核对过：春分 / 夏至 / 冬至时刻（2000、2024–2026）误差 1 分钟以内，立春（2000、2023–2026）分钟一致，Meeus 例题 25.b、49.a；
    21 个春节日期、21 个闰月（含 2033 闰十一月）全对；八字 2000-01-01 12:00 = 己卯 丙子 戊午 戊午、1893-12-26 辰时 = 癸巳 甲子 丁酉 甲辰、
    2008-08-08 20:00 = 戊子 庚申 庚辰 丙戌；2024 立春（16:27）前后、子时换日两种都对。
- `assets/fengshui.js`（`window.FengShui`，v0.2）：原来的二十四山、八卦、磁偏角（WMM2025）、坐向、罗盘图之外，加了：
  - **玄空飞星** `chart(罗盘读数, 元运)`：下卦；离本山正中超过 3°（兼向）自动用替卦（起星诀：子癸甲申一，壬卯乙未坤二，乾亥辰巽巳戌六，酉辛丑艮丙七，寅午庚丁九）；
    五黄到山 / 到向不替，按坐山 / 向首本身的阴阳定顺逆。格局：旺山旺向、上山下水、双星到向 / 到坐、伏吟反吟、合十、三般卦。
    核对过：八运丑山未向、未山丑向 = 旺山旺向，八运子山午向 = 双星到向、午山子向 = 双星到坐，九运子山午向 = 双星到坐。
    九运（2024–2043）的下卦盘只有双星到向或双星到坐（九运本来的特点，不是程序错）。
  - 流年 `annualCenter(年)`（2026 一白入中、2027 九紫）和 `fsYear()`（立春换年）。星的旺衰 `starState`（旺 / 生 / 进 / 退 / 衰 / 死 / 五黄煞）、山向星组合 `combo`、各方位用途 `roomAdvice`。
  - **南北对调**：罗盘读数按南北镜像（`flipDeg` = 180° − 读数，东西不变）重新起盘，`view(盘, true)` 再把九宫镜像回实际方位（实际的北用盘里的离宫），
    流年星也一起镜像；青龙白虎左右互换。**房子的“南北对调”只对调房子**：两栏用同一份个人八字和紫微（2026-12-05 起；原来对调一栏同时把南半球出生的人的月令也对调了，没法分开选）。
  - **梅花易数** `castByTime(农历, 时支, 年支)`、`castByNumber(数, 数, 时支)`、`tiyong`（体用生克）；观梅占例题（辰年十二月十七日申时 → 泽火革、初爻动、变泽山咸）核对过。
  - **峦头** `fetchSurroundings`（OpenStreetMap 的 Overpass 公开查询服务器，按顺序试 overpass.openstreetmap.fr → maps.mail.ru → overpass-api.de → kumi；
    主服务器 overpass-api.de 常常“满载”；一次查询约 80 KB）、`fetchElevation`（Open-Meteo 高程：房子 + 16 个方向 × 6 圈 = 97 个点，一次查完）、`analyzeForm`、`estimateFacing`：
    - 路冲：路的尽头（丁字路口、尽头路、急弯）有 35 米以上的直路正对房子、110 米以内（有地块边界时看延长线有没有穿过地块，没有时看是否在 9 米或 7° 以内）；
      路在路口继续直行的不算（OSM 常把一条路分成几段）。在悉尼 Manly 的真实数据上测过：真正的丁字路口都找到了，路边的点没有误报。
      扣分按离门口多远（2026-12-06 起）：30 米内 −20、30–60 米 −12、60–110 米 −6，大路（`cls` ≥ 2）分别 −25 / −15 / −8。
    - 反弓 / 环抱：离房子 60 米内的路，前后各 35 米内转弯 20° 以上；房子在弯外 = 反弓，弯内 = 环抱。河流同理（玉带水 / 反弓水，范围大一些）。还有角位、临大路、铁路。
    - 水：海（海岸线 2.5 公里内）、河、湖（1 公里）、小河、池塘（300 米）；前方 = 明堂见水（吉），后方 = 背水（不吉）。
      水按距离打折（2026-12-06 起，`waterWeight`）：100 米内算足、300 米内一半、600 米内四分之一、再远只提不扣分（海的距离看成 1/4，小溪、池塘看成 2 倍）；
      同一边（`rel`）的水只算最重的一项，反弓 / 玉带水另算一项（其余写“同一边已经算了…，不重复计分”）。港湾、海湾的大轮廓（water=harbour 等）不查：太大，而且和海重叠（Port Jackson 的范围连 Manly 海滩那边都包进去了，名字不可靠）。没有名字的水每个方位只留最近的一个。
    - 地形：100–200 米前后左右的高低（前低后高、青龙白虎）、400 米–1.5 公里的靠山和朝山、孤峰、低洼、坡度。Copernicus DEM 是 90 米格网，只看大的地势。
    - 周边设施 `POI_TYPES`：医院、墓地、殡仪馆 / 火葬场、教堂寺庙、变电站、高压线、警察局 / 消防局、加油站、监狱、垃圾场 / 污水厂、电信塔；
      每种三档距离（较重 / 中等 / 轻微），正对前方加重一档，宗教场所在正后方（庙后）也加重。同类、同名、相距 80 米内的只算一次（一个点 + 一个建筑轮廓）。
  - **`evaluate()`**：两套（不对调 / 对调）各给一个参考分：60 分起，加减格局、向首的向星和坐山的山星、峦头（不分南北，合计 −40 到 +25）、
    玄空 × 峦头（旺向星见水、旺山星见山为吉，反过来不吉，最多 ±12；水每个方位只算一处，也按距离打折）、零神正神（正神宜山、零神宜水，最多 ±6）、青龙白虎、
    梅花 × 峦头（宅卦 = 坐山的卦为体，每样东西所在方位的后天八卦为用，体用生克，最多 ±5）、八字配合（宅卦、向首、当运星的五行是不是喜用神）。
    2026-12-06 起（见下面「分数逻辑」）：没填建成年份（`ctx.year` 空）时飞星部分只算一半（返回 `yearKnown`）；有重煞时总分最多 `SEVERE_CAP` = 44（每套的 `cap`）。
    2026-12-07 起：盘按建成（或大修）那一运起（返回 `period`），星的旺衰、零神正神、八字里的“当运旺星”、各方位用法按**现在的元运**看（`nowPeriod()`，返回 `nowPeriod`）；
    旧盘（建成那一运不是现在的元运）的旺山旺向、上山下水、双星到向 / 到坐（`PERIOD_KINDS`）写“已过运”、不算分，伏吟反吟、合十、三般卦照算（伏吟反吟只在当运的旺山旺向时减半）。
    `kindShort(盘, 现在的元运)` 给格局简称（旧盘写「八运的旺山旺向（已过运）」）。
  - `ready: true`（2026-12-02 起）：找房页显示「风水」一行和地图图层（见下面「和找房页融合」）。
- 首页风水卡片（`index.html` 的 `METRICS.fengshui`）：今天的农历、干支年、元运、流年星、下一个节气（首页也引用 `calendar.js`）。

**南半球出生的八字（2026-12-05 加入，用户问“南半球的风水这里我能进行选择吗……出生在南半球的孩子，月柱需要更换……有人说需要调候”）**：
出生资料多了 `sh`（整份共用，风水页第 3 步和命理页第 1 步都能改，互相同步）：
- `"none"` 不对调（默认，多数命理师这样算）；
- `"flip"` 月柱对调：月支换成对冲的地支，月干按五虎遁重排，年、日、时柱不变；大运从新的月柱起排（顺逆不变）；紫微斗数 `southFlipMonth`（出生月加六个月）；
- `"season"` 只按当地季节看冷暖：四柱不变，只有调候（和季节说明）按出生地真实的季节（`analyze(p, { localSeason: true })`，冬夏、春秋互换）。
  依据：调候出自《穷通宝鉴》（看寒暖燥湿）；南半球要不要换月柱各派一直有争论（不对调是主流；有人对调月柱，有的还把大运顺逆也反过来；也有人四柱不变、只按当地季节论调候）。
共用函数 `CAL.southChart(bazi结果, 是否南半球, sh)` 返回 `{ sh, pillars, an, alts }`（`alts` = 三种算法各自的 `analyze` 结果，北半球出生是 `null`）。
风水页：第 3 步的「南半球出生」一行只在有家人生在南半球时出现（`memberSouth`：城市表的南北，或“其他地方”的勾选框）；八字卡片里的「南半球出生：三种算法对照」表（月柱、季节和调候、喜用、有利方位（主看））标出正在用的一行和三种是否一致；
家人卡片写「八字按 X」。命理页见「命理」一节。

**隐私**：出生资料只在浏览器里算，不发送到任何地方；勾选“记住”才存在这台设备的浏览器里（`ge_p_fengshui_birth`），“清除出生资料”按钮会删掉。
房子位置、朝向、年份、起卦方法存在 `ge_p_fengshui`（不是个人资料）。地址搜索会发给 Nominatim（页面上写了）。
网址参数 `fengshui.html?lat=…&lng=…&facing=…&year=…&addr=…` 可以直接带一间房子过来（以后找房页用），不带出生资料。

**数据和许可**（页脚都写了）：OpenStreetMap（ODbL，注明 © OpenStreetMap 贡献者）、Open-Meteo（CC BY 4.0）+ Copernicus DEM GLO-90（© DLR、© Airbus，Copernicus 计划）、
Nominatim（使用规定：每秒最多 1 次、不能做输入联想，所以只在按“查找”时查）、各州航拍图（同找房页）。OpenStreetMap 是志愿者画的，可能漏掉新的变电站、私人医院等。

**和找房页融合（2026-12-02）**：`FengShui.ready` = true，找房页引用 `calendar.js` 和 `fengshui.js`。
- 每个候选房源多一个「风水」大方框：坐向、不对调 / 对调两个分数、最需要注意的一条；说明里写朝向是怎么来的（按地块对着路的那条边自动估计，或用风水页设定的）、
  按哪一运起盘、向首向星和坐山山星、要注意的和好的峦头。风水要查 OpenStreetMap 和地形（一间约 3–5 秒），所以**不放在 `c.checks` 里**：
  其他检查先显示，风水在后台一间一间地查（`fengshui.js` 里排队，不同时发很多请求），结果存在候选房源的 `c.fengshui`（带 `lang`，换语言会重查）。
  函数：找房页的 `refreshFengshui(id)`、`fsNeedsRefresh(c)`、`syncFengshui()`；`fengshui.js` 的 `check(cand)` 返回 `{ v, level, text, detail, fs }`（`fs` = 地图图层和排序用的数据）。
  `v` 是评分规则的版本（`FengShui.scoreVersion`，2026-12-06 起 = 2，2026-12-07 起 = 3）：存着的结果版本不一样（以前的没有 `v`，当 1），`fsNeedsRefresh` 就重查。**以后改评分规则要把 `SCORE_VERSION` 加 1。**
- 卡片上的「风水详情 →」打开 `fengshui.html?hh=候选房源 id`：风水页从找房页的资料读地址、地块边界，自动估计朝向、直接出结果，上方说明这是哪一间并有「回到找房页」。
  网址里的 `hh` 读完就去掉（刷新不会又跳回去）。在风水页拖箭头 / 填度数 / 填建成年份，会写进浏览器的 `ge_p_fengshui_hh`（`{ 候选房源 id: { facing 真北度数, year } }`），
  **只由风水页写、找房页只读**（两页同时开着也不会互相覆盖找房页的资料）；找房页在载入、切回这个分页、另一个分页改了（`storage` 事件）时比对，有变化的那间只重查风水。
  在风水页把房子换到 150 米以外就不再算是那个候选房源。找房页删除候选房源时，`ge_p_fengshui_hh` 里它的那条也删掉。
- 地图「风水」图层（放大到 15 级以上）：每个查过风水的候选房源画红色朝向箭头、灰色坐方虚线、罗盘八方分界线，以及要注意（红点）/ 好的（绿点）周边东西，点开有说明；图例在地图下面。
- 排序多了「按风水分（高到低）」（按不对调的分数）。地图弹出框也有风水一行。
- 找房页没有建成年份：在风水页填（会同步回来）；没填就按现在的元运，飞星分只算一半。全家八字 / 紫微只在风水页算（出生资料不进找房页）。

**分数逻辑（2026-12-06 用户反馈后改，用户：「全部照改」）**：用户说“这个风水逻辑本身就不太对”：10 Marden Rd, Thornlie（门口正对 Levine Court 的丁字路口，
用户说 2026-12-02 以 37 万成交、旁边邻居问题很大）原来不对调 59 / 对调 47 分，比 93 Hope Av, Salter Point（用户说是明显的豪宅）的 46 / 37 还高。原来的拆分（不对调）：
- Thornlie 59 = 60 + 飞星 +11（双星到坐 +2、山星合十 +5、坐山山星九紫旺 +4、向首向星七赤衰 0）+ 水配向星 +3 + 梅花 +2 − 峦头 17（**路冲 10 米只扣 9**、反弓水 Canning River 179 米 −5、700 多米外的殡仪馆 / 墓地 / 365 米的教堂各 −1）。
- Salter Point 46 = 60 + 飞星 +4 − 水配向星 6 + 梅花 +1 + 青龙白虎 +2 − 峦头 15（背后有水算了 3 次：池塘 177 米、Shelley Water 271 米、Canning River 739 米；反弓水 Shelley Water 271 米 −5）。
- 毛病：① 理气（飞星：朝向是按地块估计的，没填建成年份就当九运）的加分盖过了 10 米的路冲，和“先看峦头、后看理气”相反；② 同一条河（Shelley Water 是 Canning River 的一段）
  重复算了 7 次（峦头 4 次 + 水配向星 3 次）共 −21；③ 有水、反弓水不按距离打折；④ 峦头合计最多只扣 25。
- 成交价：REIWA 的 10 Marden Road 页面写 2026-10-15 成交、价格没公开（装修过的 4 房 2 卫、692 m²），没看到 37 万；RateMyAgent 回 403，没有绕过（用户说的 12-02 也许是交割日）。
  成交价主要看地块大小、地段和房子本身，**不拿房价来校准风水分**；但形煞明显的房子分数应该明显变低。

现在的规则（`fengshui.js` 0.5，`SCORE_VERSION` = 3；风水页、找房页、命理页的「房子风水」、风水页的反向选房都用）：
- **A 峦头优先**：路冲按距离扣（见上面「峦头」）；**重煞**（`severe`）= 30 米内的路冲、60 米内的大路路冲、35 米内的反弓路、100 米内的反弓水（房子在弯外）、
  周边设施在“较重”那一档距离内（`dist <= r[0]`）。有重煞时总分最多 44（`SEVERE_CAP`，`cap = { max, before, applied, items }`），找房页显示红色；峦头合计最多扣 40。
- **B 水**：按距离打折、同一边只算一次（见上面「水」）；玄空 × 峦头、零神正神里的水每个方位只算一处（打折后算得最多、离得最近的那处），分数也乘同样的折扣。
- **C 没填建成年份**：格局、向首向星、坐山山星、水和山配星、零神正神都乘 0.5（空亡不减）；风水页年份旁边和结果总览标题都写了。风水页没填年份时不再传今年（以前传今年，等于当成刚建好）。
- **D 写清楚**：找房页风水说明多了「分数（不对调）：60 起，峦头 ±、飞星 ±、梅花 ±，共 X 分（有重煞时写本来多少）」、「重煞：…最多 44 分」、
  「这个分数只看得到地图上的东西（路、水、地形、周边设施、朝向），看不到邻居、房子本身的状况和室内格局」；有重煞时标题后面写「（重煞，最多 44 分）」。
  风水页：对比表多一行「重煞封顶」（最多 44 分，本来多少 / 没超过）、通俗结论第二条「有重煞，分数最多 44 分」、标题旁写“没填建成年份，飞星分只算一半”、最下面的说明写了这些规则。
  峦头清单里每一处水写离多远、按几成算，重复的写“同一边已经算了…”。对比表最右一栏的说明可以换行（`td.agree div.pts`，手机上原来会被截断）。
- 反向选房（`reverse_hunt.js`）直接加 `analyzeForm` 的分（自己限在 −20 到 +12、再乘 0.65），所以路冲扣得比以前重，没有改它的代码。
- **E 星按现在的元运看（2026-12-07，用户：「按九运改」）**：回答用户的一个问题时发现：网站用建成那一运判断星的旺衰，
  八运的旧房子在九运里仍说门口向星八白“旺”、旺山旺向 +10。玄空主流：盘按建成（或大修）那一运起，旺衰按现在的元运（2024–2043 九运）看。现在：
  向首向星、坐山山星、水和山配星、零神正神、八字的“当运旺星”、各方位用法（`roomAdvice`）、飞星盘的颜色都按 `nowPeriod`；旧盘的四种当运格局不算分（写“已过运”）；
  风水页总览标题、盘的标题、年份旁边、通俗结论、最下面的规则说明、「这几种方法是什么」都写了“星的好坏按现在的九运看”；找房页说明写「按八运起盘（建成 2016 年），星的好坏按现在的九运看，八运的旺山旺向（已过运）」。
  反向选房选「八运 / 七运」（没大修的旧房子）时：旧盘格局不算分，改看九运下向首向星、坐山山星（和 `evaluate` 一样的分）；方位的零神正神、街道的零神水都按现在的元运；`isWsw` 只标当运的。
  没填年份、或建成年份在九运的房子分数完全不变（本机新旧代码 144 种朝向 × 年份逐项比对一样）。2016 年建的房子：八运旺山旺向 78 → 62、八运上山下水 47 → 60（只算飞星、没有峦头的测试点）。
- 本机测试（没填年份、朝向按地块估计）：Thornlie 59 / 47 → **43 / 34**（红色，重煞：路冲 Levine Court 东南 10 米；峦头 −25.5、飞星 +6.3、梅花 +2）；
  Salter Point 46 / 37 → **60 / 52**（峦头 −2.5、飞星 +1.5、梅花 +1）；对照的 10 Preston St, Como 54 / 62 → 55 / 61。

## 命理（2026-12-02 加入：`mingli.html`）

页面 `mingli.html`（顶部导航「命理」，在「风水」右边）。用户要的：按出生年月日时 + 地点，结合八字、紫微、七政四余、西洋占星（上升星座等），看年 / 月 / 日运势，主要讲个人，再和风水、找房连起来。

- **出生资料**和风水页共用（`ge_p_fengshui_birth`，`assets/birth.js`，格式 `{ members, solar, zi, sh }`）：只有勾选“记住”才存；可以多人（`?m=第几位` 直接选人，风水页每个人的卡片有链接过来）。
  南半球出生（2026-12-05 起）：第 1 步多一行「南半球出生」（`#rowSouth`、`#fSh`，只在当前这个人生在南半球时出现），三种算法见「风水」一节的「南半球出生的八字」；
  `fortune.js` 的 `buildChart(…, { sh })` 按所选算法排八字（`ch.sh`、`ch.shAlt`），命盘总览和补运写明按哪一种算，八字卡片下面有三种算法的对照表（`southTable`）。
  自动起的名字跟着语言换（本人 ↔ Me、家人 2 ↔ Family 2；自己改过的名字不动）。
  这一页自己的设置存在 `ge_p_mingli`（选中第几个人、宫制、罗计、宫位制、看哪个时间、方位读法、择日月份），不含出生资料。出生资料不发送到任何地方（只有“按地名查经纬度”把地名发给 OpenStreetMap）。
- **第 2 步 运势**：今年 / 本月 / 今天 / 选一天；六个话题（整体、事业、财运、感情、健康、家宅置业）× 四种方法，每格只显示 ▲有利 / ●平 / ▼注意（−2…+2 分，±0.5 为界），最后一栏“对照”：
  说法相反的标「⚠ 说法不一」，不硬凑成一个结论。每种方法的理由可以点开看。
  **分数明细**（2026-12-03 加入）：页面上每个「有利 / 平 / 注意」（第 2 步表格和理由、第 4 步各表、八字大运流年喜忌、找房候选的人宅配合）鼠标停上去、手机上点一下，弹出加分 / 扣分 / 只作说明三组，
  每行带分数，同一句理由合并；紫微一宫里各颗星的分缩进列在那一行下面（`zwPeriod` 的 `why` 多了 `head`、`parts`）；合计超过 ±2 时注明“加起来是多少，最多按 ±2 算”。
  做法：`chip(v, label, tipHtml(标题, {v, why}, unit))` 把明细放进 `data-tip`，全页一个浮动框（`#gepTip`）跟着鼠标 / 焦点 / 点击显示，点一下固定、再点或点别处或 Esc 关掉。
  - 八字：流年 / 流月 / 流日干支的喜忌、十神、和原局的冲合刑害、桃花驿马、所在大运。年按立春，月按节气。
  - 紫微：流年命宫 = 流年地支；流月按“斗君”（流年地支 − (生月 − 1) + 生时）起正月；流日从流月命宫顺数；流年 / 流月 / 流日四化和大限四化；话题看对应的流年宫（官禄、财帛、夫妻、疾厄、田宅）。
  - 七政四余：行运七政四余（木、土、罗、计、孛、气……）落在本命的哪个人事宫；西洋：行运外行星过宫和对本命星、上升、天顶的相位。月、日的打分按这段时间里在各宫停留的比例算。
    西洋月运取现在、10 天后、20 天后三个时刻（2026-12-03 起；以前只看现在一个时刻，太阳、水星一个月就能换星座）；月、日另外提示水星、金星、火星逆行（这段时间里有一刻在逆行就算）。
  - **本月星象 × 你的宫位**（选「本月」时显示，2026-12-03 加入）：就是网上“上升X座月运”的算法（整宫制：上升星座 = 第 1 宫），换成这个人自己的上升；
    `fortune.js` 的 `skyEvents(from, to, ahead)` 每 6 小时取样、二分法求准时刻：太阳到冥王星换星座、顺逆转向（另外预告下个月头 30 天内的转向，例如火星快逆行）、新月满月（太阳离月交点日食 16°、月食 11° 以内标日食 / 月食，半影月食不标）。
    表格列出生地上升、居住地上升（第 4 步选了且星座不同时）两栏宫位；下面一行列四余（跟着七政四余盘的宫制和罗计设置，恒星制时附西洋星座，并算出恒星宫和西洋星座差几度，约 13°）；
    最后一句说看“上升X座”月运用哪个上升，上升离星座交界 20 分钟以内时提醒（`ascEdge`）。可以翻上个月 / 下个月（不保存）。
- **第 3 步 个人风水**：八宅命卦（男 `(2 − 年) mod 9`、女 `(年 − 5) mod 9`，5 寄坤 / 艮，年按立春）、八方位三法对照（八宅、八字五行、紫微财禄 / 吉方 / 文昌 / 化忌），
  “合起来”按多数，点名唱反调的方法；今年太岁、岁破、三煞、五黄、二黑方位；搬家签约的日子（建除十二神、岁破月破、冲生肖、冲日柱、喜用五行、日支相合、紫微流日田宅；水逆提示）；
  找房页候选房源 × 这个人（`fortune.js` 的 `houseFit`：宅命相配、门向在命卦的哪一方、坐向五行、`ziwei.js` 的 `matchHouse`），链接到「风水详情」和找房页（`househunt.html#cand-<id>` 会切到那个州并跳到那张卡片）。
- **第 4 步 居住地**（2026-12-02 用户问：北半球出生、以后几十年住南半球，命理会不会变）：选现在 / 以后长住的城市（存在 `ge_p_mingli` 的 `res`，全页共用），`fortune.js` 的 `residence(ch, place)` 算：
  ① 居住地在出生地的哪个方向（地图恒向线方向，300 公里以上才算）→ 方位五行是不是喜用；跨过赤道时注明对调一派会反过来看；
  ② 冷暖（按纬度粗分 5 档）和八字调候 / 喜用水火比；③ 住在南半球时，未来 12 个月流月“不对调 / 对调”并排（主看不对调）；
  ④ 紫微迁移宫（`zwPalaceScore`）、天马、现在的大限；⑤ 西洋搬迁盘（同一出生时刻换居住地经纬度：上升、天顶、行星换宫、落在四角 5° 内的行星，只按“搬家带来的变化”打分）、今年西洋运势按出生地 / 居住地宫位对照、最近一次太阳回归盘（在居住地 vs 在出生地）；
  七政四余按居住地重排的命宫只作参考。合起来只分有利 / 平 / 注意，说法相反标“说法不一”。另列一张“哪些会变、哪些不变”的表：本命盘、大运、流年流月干支、命卦都不因搬家改变；流日按当地日期。
  2026-12-03 加「看“上升X座”运势时，用哪一个上升？」表（`whichAscHtml`）：本命盘上升 = 一辈子、主看；搬迁盘上升 = 住在那里时参考（行星的宫挪几格）；
  太阳回归盘上升 = 只管这个生日到下个生日（列出落在本命 / 搬迁盘整宫制第几宫），下一次回归的上升也列出来，说明每年都换、不能当上升星座；上升靠近星座交界时提醒出生时间差几分钟就换星座。
  太阳回归用回归黄道（最常见）；页面注明少数人用岁差修正的回归盘（每过 10 年约晚 3.4 小时）。
- **第 5 步 提问模式**（2026-12-03 加入，`assets/ask.js` = `window.GEPAsk`；用户要的：输入“某年某月结婚 / 生娃 / 搬家”、伴侣八字和问题，用经历反推“为什么”，再给以后的月份 / 年份怎么应对——颜色、工作、找对象、居住地）：
  - **输入**：一个文字框，可以一次写很多句（Ctrl + Enter 提交）。`parse()` 是固定规则，不是 AI：先把全角数字、中文数字、“去年 / 前年 / 明年”换成日期（`findDates`、`findTime`），
    按句号 / 问号 / 换行（英文按 ". "）切句，再按关键词分成：经历（15 类，`TYPES`：结婚、恋爱、分手、生孩子、搬家、移居、买房、入职、升职、离职、升学、生病、进财、破财、其他）、
    人（老婆 / 老公 / 孩子……的出生日期时间地点 → 加到第 1 步的人里，伴侣自动选为合盘对象）、问题（什么时候 / 某段时间适不适合 / 为什么 / 颜色 / 方位 / 工作类型 / 找什么样的对象 / 某方面怎么样）。
    地名取城市表里的（“从上海搬到墨尔本”取“到”后面的墨尔本，离上一个住处 150 公里以上算“移居”）；写的是以后的事就当成“那段时间适不适合”的问题。认不出的句子留在文字框里，下面也能手动加、改日期 / 类型 / 地点、删除。
  - **存储**：经历存在这个人的 `events`、问题存在 `asks`（`birth.js` 的 `cleanEvents` / `cleanAsks`，最多 60 条 / 20 条），和出生资料一起，只有勾了“记住”才存；风水页读写时原样保留这两项。伴侣选择存在 `ge_p_mingli` 的 `askPartner`。
  - **每件事“为什么在那时”**：每种方法只找这类事的“引动”信号（不分吉凶）：八字看配偶星 / 子女星等十神、和日支 / 年支的冲合刑害、红鸾天喜桃花驿马、换大运；紫微看流年 / 流月命宫和四化进对应宫、大限；
    七政看行运落在对应人事宫；西洋看行运过宫和对本命星、上升、天顶、下降、天底的相位。年的信号分数和前后 5 年（共 11 年）比、月的和前后 12 个月（共 25 个月）比，名次换成百分比、两者平均，**70% 以上算命中**（`fitTest`）；
    同时算“随便挑一天也会命中”的机会（约 20%）。吉凶另列一栏（第 2 步的打分），说明引动和吉凶是两回事。事件时住在哪里按写过的搬家经历推（`timeline`）。
  - **合起来哪种方法准**（`infer`）：每种方法命中几件 vs 碰运气平均会中几件，用泊松二项分布算“比碰运气准”的把握；往后的预测按 `0.25 + (命中 + 1) / (件数 + 2)` 加权（3 件以上才加权）。这是用用户自己的经历做样本，不用别人的资料。
  - **设置和出生时间**（`variants`、`birthTimeRows`）：七政恒星制 / 回归制、罗计新旧法、西洋普拉西度 / 整宫制、出生地 / 当时住处（搬迁盘）、南半球流月对调——各算一遍命中；差 2 件以上才出现「改用这个设置」按钮。出生时间 −2…+2 小时各算一遍（只提示，不自动改）。
  - **以后**：未来 24 个月每类事信号最强的 3 个月（`windows`，互相隔开 2 个月以上），附那个月这个话题的吉凶；生病、破财、离职、分手是“不想发生的事”，信号强 = 要多留心。
    未来 12 个月每月（`monthlyPlan`）：整体吉凶、要注意的 / 可以做的话题（按权重平均，两种以上方法说法相反标“说法不一”）、穿 / 用的颜色（喜用神；那个月五行是忌神时用克它或泄它的喜用五行，`counterEl`）。
  - **应对方法**：颜色、布置、数字、顺的月份；喜用方向和第 4 步居住地（方向是否喜用、南半球流月、搬迁盘上升）；喜用 / 忌五行对应的行业、紫微官禄宫、西洋天顶；
    感情（生肖三合六合 / 冲害、配偶星五行、桃花方位、紫微夫妻宫、下降星座和金星，`partnerGuide`）；身体（忌神五行对应的脏腑，不是医疗意见）。
  - **伴侣合盘**（`synastry`）：八字日干合、日支合冲、喜用互补；紫微夫妻宫和对方命宫主星；七政对方命宫是否在你的夫妻宫；西洋太阳月亮金星火星上升的相位；结婚那天两人的盘各命中几种方法。
  - 计算分 7 步用 `setTimeout` 逐步画出来（`askToken` 防止旧的结果覆盖新的），5 件事 + 问题约 3 秒。
- **补运：怎么补八字和紫微的不足**（2026-12-05 加入，`assets/remedy.js` = `window.GEPRemedy`；放在「命盘总览」下面单独一张卡片 `#cRemedy`，没有步骤编号）：
  用户原话“怎么补充或者弥补自己的八字缺陷 / 紫薇缺陷？我该怎么补才能让自己变得更好？”，用户选了四部分全要、放在总览下面、用小卡片。
  每张小卡片 = 标签 + 标题（不足是什么）+ 灰字「依据」（盘里的哪一部分）+ 怎么做；左边一条颜色：橙 = 要补，绿 = 强项，灰 = 说明。
  最上面「先从这几件做起」（最多 6 条，从下面各卡片里挑最容易每天做到的，括号注明来源），下面三组 `<details>` 默认收起、标题下面一行列出各项的短标题；
  重算时（改出生资料等）保留已经展开的组（`remedyOpen`，不保存）。`GEPRemedy.build(chart)` 返回 `{ bazi, ziwei, plus, daily, flip }`，页面的 `renderRemedy()` 负责画。
  - **八字**：五行多少（八个字里的个数 + 连藏干的分数；缺 = 八个字里没有，少 = 不到 10%，多 = 30% 以上；**缺的不一定补**：是喜用才补，是忌神就写“缺了反而不是坏事”）；
    每个喜用五行一张「补X」（颜色、方位、作息时段、饮食五色五味、运动和习惯、家里摆设（用已有的，不用买）、适合发力的月份、行业）；「少碰忌神」（颜色、习惯、忌神当令的月份、传统对应的身体部位）；
    调候（冬生要暖、夏生要润，和忌神冲突时注明）；身强 / 身弱 / 中和；十神短板（某一类不到 8% 且不是忌神 = 少，35% 以上且不是喜用 = 太重；最多 3 张，列出是八字里哪几个字）。
  - **紫微**（没有出生时间就说明为什么没有）：生年化忌所在的宫（每宫的传统说法和做法、化忌的那颗星、冲对宫）；命宫主星的短处（借对宫、落陷时注明）；
    煞星扎堆（一宫两颗以上，或命宫见煞，最多 3 张）；空宫（命宫以外没有主星的宫，借对宫）；关键宫（财帛、官禄、夫妻、疾厄、田宅、福德、迁移）主星落陷。
  - **用长补短、这十年**：喜用对应的十神（多靠什么）、化禄 / 权 / 科、禄存、魁钺辅弼（同一宫合成一行）在哪一宫；这十年 = 八字现在和下一步大运的喜忌 + 紫微大限的宫、宫里的化忌 / 煞 / 吉星、大限四化（宫干起）化禄和化忌进哪一宫。
  - 南半球出生：按第 1 步选的算法（2026-12-05 起；选「只按当地季节看冷暖」时调候卡片写“生在当地的冬天 / 夏天”），并写明三种算法的喜用和调候是否一致（`build()` 返回 `south`）。最下面写明：传统说法、供参考、不保证效果、不是建议、不能代替医疗 / 心理 / 理财专业意见、不需要买开运物品。
  - 测过：400 个随机出生资料（有 / 没有时间、有 / 没有性别、南北半球）都不出错，每种卡片都出现过；中文、英文、手机宽度（375）都看过，英文里只有干支保留汉字（和页面其他地方一样）。
- **排盘**：八字（四柱、十神、藏干、五行条、喜用、大运、未来十年流年）、紫微命盘（叠今年流年四化，虚线标）、七政四余盘、西洋星盘（圆盘图、行星表、相位、元素模式）。
- **流派选择**（页面上都能切换，默认值是多数人用的）：
  - 七政四余十二宫默认**恒星制**（子宫从女宿二度起，各宫 30°，随星宿走）；可换**回归制**（随节气，和西洋星座同界：戌宫 = 白羊……子宫 = 宝瓶）。
  - 罗睺、计都默认**旧法**（罗睺 = 月亮降交点、计都 = 升交点，星命家多沿用）；可换清代**新法**（反过来）。月孛 = 月亮平均远地点；紫气按《授时历》（1280-12-14 在女宿二度，每年 13.05046 古度）。
  - 二十八宿用授时历黄道宿度（古度，共 365.2575），以角宿距星 Spica 的实际位置为起点并按岁差推到当时。命主 = 命宫宫主，度主 = 命度所在宿的七曜，身宫 = 太阴所在宫。
  - 西洋：回归黄道，宫位默认普拉西度制（极圈内改波菲利制），可换整宫制；北交点用真交点。
- **精度**：太阳约 1″；月亮约 10″（Meeus 第 47 章）；水星到冥王星用 JPL 近似轨道根数（1800–2050 年，一般 0.1° 以内）；上升点主要受出生时间精度影响（4 分钟约 1°）。
- 首页卡片（`METRICS.mingli`）：今天月亮、太阳星座，水星顺 / 逆行，日柱（不含任何个人资料；首页也引用 `astro.js`）。

## 汇率（2026-12-03 加入：`fx.html`）

用户要的：参考汇率短期 / 中期 / 长期趋势，看交易点（支撑、阻力等），结合大事件判断汇率走势，单独一页。
**页面最下方写明不是投资建议**；每个判断旁边都写这个方法过去对这对货币准不准，不准的不算进结论。

- **货币**：澳元、人民币、美元、欧元，任意两种一对（`?pair=AUDCNY` 可以直接打开某一对；选择存在浏览器 `ge_p_fx`）。
  每日汇率用欧洲央行参考汇率（`data/commodities/fx_daily.csv`，黄金石油页的脚本下载，1 美元兑各货币），两种非美元货币之间用 `cross()` 换算；
  20 年和「全部」的图用 BIS 月平均（`fx_monthly.csv`，1957 年起）接上最近几周的每日数。人民币每日数从 2005 年 4 月开始。
- **计算都在 `assets/fx.js`（`window.GEPFx`）**，页面和首页卡片用同一套：
  - **趋势**：短期（20 日均线、看 21 天）、中期（60 日、63 天）、长期（250 日、250 天）。每个时期三票：现价偏离均线、均线斜率、这段时间的涨跌，
    都除以平时的波动（z 值，门槛 0.25 / 0.3 / 0.5）；两票同方向 = 上涨 / 下跌，否则横盘。
  - **历史检验**（`backtest`）：从头到尾每 5 个交易日判断一次，看之后同样长的时间是否真的这样走，和“照涨跌的常见比例去猜”比：
    多 8 个百分点以上 = 有一定参考价值，3–8 = 略有，±3 以内 = 和猜差不多，更差 = 常常反着走。例：美元 / 人民币三个时期都在 66–70%（有用），澳元 / 人民币 45–48%（没用），欧元 / 澳元长期 32%（常反转）。
  - **参考价位**：近一年里的转折点（前后各 10 天的最高 / 最低），0.6% 以内的合成一个价位，转折次数多的更重要；加上一年最高 / 最低、200 日均线。
    另外列 RSI（14 日）、布林带（20 日 ±2 标准差）、50 / 200 日均线金叉死叉（近 120 个交易日）。
  - **位置**：现在在近一年（和近五年）里的百分位；历史上同样位置（按五档）之后 1 个月、3 个月更高的比例（`positionStats`）。
  - **利差**：`rateBook` / `rateOn` 读 `policy_rates.csv`；`rateLink` 看每半年利差变化和汇率变化同方向的比例（≥58% 且变化够 12 次才算“关系明显”）。
  - **事件**：`events.json`（长期页那份）里和汇率有关的事件加了 `"fx"` 类别——`risk` 危机和避险、`trade` 贸易摩擦、`ease` 刺激和救市、`cnfx` 人民币汇改、`rate` 利率里程碑、`other`——
    和可选的 `"fx_day"`（消息出来的那一天；没有就用月份的第一天）。另外 `data/fx/events.json` 放 9 件只和汇率有关的事（同样格式）。
    央行每次加息 / 降息由 `rateEvents` 从利率变动自动生成（`turn` = 转向后第一次，或隔了一年以上）；欧洲央行的日期往前挪 5 天、澳储行挪 1 天（BIS 记的是生效日，不是公布日）。
    事件前后的变化都从**消息出来之前最后一个交易日**算起，看 5、21、63 个交易日后（`reaction`、`groupReaction`）。
- **页面各块**：换算 → 现价和一年位置 → 综合判断（趋势、位置、利差、事件，最后“合起来”：只把过去对这对货币有用的信号相加，
  ≥2 偏涨、≤−2 偏跌，并分开列出看涨 / 看跌的理由）→ 三个时期的趋势卡片（三票 + 历史检验）→ 参考价位表、指标、换汇时机（用 A 换 B，汇率越高越划算）
  → 走势图（3 个月 / 1 年 / 5 年 / 20 年 / 全部，均线、布林带、参考价位、大事件可开关）→ 利率图（两边央行，美元不在这对里时美联储画虚线）
  → 接下来的议息（北京 / 珀斯时间）、各类事件之后的平均涨跌表、每件大事的明细。
- **图表颜色**：汇率线用正文颜色（`--ink`），均线和利率线只用蓝 / 橙 / 绿三种（按位置分：20 日 / 50 日 / 200 日；利率图里我有的货币 / 想换成的货币 / 美联储），
  这三种两两之间色弱和深色模式下都检查过分得清；加第四种颜色会有两条分不清，所以每张图最多三种。
- **议息日程**（`scripts/update_fx.rb`，每日第 ⑫ 步）：澳储行读官网 Board meeting schedule 表（第二天 14:30 悉尼时间公布），美联储读 FOMC 日程（第二天 14:00 纽约时间），
  欧洲央行读会议日程里带 press conference 的那天（14:15 法兰克福时间）；中国 LPR 按每月 20 日 9:00 推算（遇周末顺延，节假日没算，标 `approx`）。
  某家读不到时沿用上次存的日期。政策利率：BIS `WS_CBPOL` 每日数只留变动的那天——澳洲现金利率目标（1990-01-23 起）、美国联邦基金目标区间中值、
  欧元区存款便利利率（2024 年 9 月以前用主要再融资利率）、中国 1 年期 LPR（2019 年 8 月以前用 1 年期贷款基准利率）。
- **首页卡片**（`METRICS.fx`）：显示浏览器里存的那一对（默认澳元 / 人民币）、1 个月和 1 年涨跌、短中长期三个趋势、一年走势小图。

## 首次设置步骤（只做一次）

1. 把上面的文件上传到 GitHub 仓库 `Ge_P`，保持同样的文件夹结构
2. **开启 Pages**：仓库 → Settings → Pages → Source 选 "Deploy from a branch" → Branch 选 `main`、文件夹 `/ (root)` → Save
   - ⚠️ 私有仓库使用 GitHub Pages 需要付费账户（GitHub Pro）。免费账户需要把仓库改为 Public，或改用其他托管方式
3. **允许 Actions 写入**：Settings → Actions → General → Workflow permissions → 选 "Read and write permissions" → Save
4. **股票页基本面要的 Secret**：Settings → Secrets and variables → Actions → New repository secret，名字 `SEC_CONTACT`，值是给美国证监会的联系邮箱（用户自己填，不写进任何文件）
5. **手动运行一次测试**：仓库 → Actions → "Update house price data" → Run workflow
6. 几分钟后打开 `https://<你的用户名>.github.io/Ge_P/`

## 本地预览

网页需要通过网址打开（直接双击 index.html 会读不到数据）。在 Ge_P 文件夹里运行：

```bash
ruby -run -e httpd . -p 8000
```

然后浏览器打开 http://localhost:8000 （首页），房价页是 http://localhost:8000/houseprices.html

手动更新一次月度数据（在 Ge_P 文件夹里运行）：

```bash
ruby scripts/update_monthly.rb
```

手动更新一次长期数据：

```bash
ruby scripts/update_longrun.rb
```

## 股票（2026-12-04 加入：`stocks.html`）

用户要的：做成类似 TradingView 的界面，先做美股、A 股、港股、日股、韩股、欧元区，加上现在流行的各种炒股指标的高级功能。
用户选了“两个都用”：**本站自己的图和计算用自己下载的日 K**（先是雅虎财经，2026-12-04 晚改成东方财富，深夜又改成新浪财经 + 腾讯财经），另外可以加载 **TradingView 官方免费嵌入图**；范围是“指数 + 每个市场约 20 只大公司”。
**页面开头和最下方都写明不是投资建议**；每个信号、评分旁边都写它过去在这只上灵不灵。

- **数据来源的例外**：当时项目原则是只用公开数据（2026-12-06 用户取消了这条原则，见「数据来源」开头）。六个市场没有公开免费的数据源，用户 2026-12-04 同意**只在股票页和走势对比页**用非正式接口。
  先用雅虎财经，结果雅虎对一切自动请求都回 429（本机和 GitHub 的服务器都是，第 35 次运行 137 只全部失败），不绕过就用不了；
  用户当天改选 **东方财富**（`push2his.eastmoney.com` 的日 K 接口，不用登录）。同样的规矩：不绕过任何限制或验证码（Stooq 有人机验证，不用；
  不换域名、不伪装浏览器指纹、不用 cookie），读不到时那几只保留旧数据。
  东方财富的服务器经常直接断开连接（2026-12-04 下午 A 股交易时间本机测试，一半到四分之三的请求被断开），所以每次请求最多试 8 次、越等越久，
  每只之间等 1 秒，连着五只都下载不到就停下（剩下的明天再试）。结果 GitHub 的服务器也被东方财富全部断开（第 36 次运行 40 次请求全断），当晚用户同意改用**新浪财经 + 腾讯财经**（见下面「脚本」）。
  **2026-12-05 用户决定彻底放弃雅虎和东方财富**（那天再测还是被屏蔽），以后不要再测试或改回它们。
- **清单**：`data/stocks/list.json`（手动维护，一只一行）：16 个指数（含 QQQ）+ 美股、A 股、港股各 20 只 + 日本 7、韩国 8、欧元区 15 只 ADR，共 106 只。
  字段 `y` 本站代码（网址 `?s=`、文件名、自选股用；沿用雅虎的写法，所以旧的自选还能用）、`src` 每天从哪里下载（见「脚本」）、`em` 东方财富代码（历史是用它下载的；脚本现在只用它的市场号显示交易所：105 纳斯达克、106 纽交所、
  1 上交所、0 深交所、116 港交所、100 / 124 指数）、`m` 市场、`t` index / stock、`s` 行业、`zh` / `en` 名称、`tv` TradingView 代码（`null` = 交易所不让嵌入：港股个股、韩国指数）、
  `adr` 美国上市的存托凭证、`cur` 和市场不同的币种（ADR 是 USD）、`full` 个股也下载完整历史、`splits` 来源没记录的拆股（`[[日期, 1 拆几]]`，下载完整历史时用）、
  `cik` 美国证监会 SEC 的公司编号（美股和 ADR 有；埃克森美孚 2026 年改成控股公司，写新旧两个 `[2115436, 34088]`）、`ads` 一份 ADR 等于几股本地股票（见「基本面」）。指数在 TradingView 上用 OANDA 的差价合约代替（SPX500USD、NAS100USD、US30USD、JP225USD、EU50EUR）。
  换成东方财富时的取舍：**东方财富没有日、韩、欧本地上市的个股**，换成这些公司在美国上市的 ADR（美元价，页面上标“美国上市 ADR”；基恩士、三星电子、LVMH 这类没有在美国正式上市的就没了）；
  没有 KOSDAQ（删了）；纳斯达克 100 指数只有 2019 年起的，改用 **QQQ ETF**（2001 年起，`full`）；沃尔玛 2025-12 从纽交所转到纳斯达克后东方财富只有转板后的一年，换成宝洁 PG。
  东方财富的美股多数从 1984–2001 年起有数据，标普 500 从 1986 年、纳斯达克综合从 1991 年起。加一只：加一行，第二天自动下载完整历史。
- **脚本** `scripts/update_stocks.rb`（每日第 ⑬ 步，`stocks`）：2026-12-04 深夜起用**新浪财经 + 腾讯财经**。用户同意试新浪和通达信、也测腾讯：
  通达信的服务器不给第三方程序 K 线（连不上或只回两个字节）；新浪和腾讯在本机能连，手动测试任务（GitHub 上，6 个接口）全通。`list.json` 的 `src` 写从哪里下载：
  `sina_us`（新浪美股，含 ADR、QQQ、`.INX` `.IXIC` `.DJI`；`US_MinKService.getDailyK`，完整历史、不复权）、`sina_cn`（新浪 A 股和指数；`CN_MarketData.getKLineData`，最近 N 根，成交量是股）、
  `sina_gi`（新浪全球指数 NKY、KOSPI、SX5E、DAX、CAC；最多最近 1000 根，没有成交量）、`tx_hk` / `tx_hki`（腾讯港股和恒指、国企、恒生科技；每次最多 640 根，按两年一段取）。
  **已存的历史大部分是东方财富那时下载的，保留**（新浪、腾讯的指数历史比已存的短）：每天下载最近约 130 天，和已存的收盘价比，重叠的日子对得上（差 1.5% 以上的不超过两天）才接上；
  整体差一个比例 = 中间有新的拆股、送转，已存的按比例换算；**来源这次没给的日子（还没更新到那天，或者那天的数据坏了）保留已存的**（2026-12-05 起，见更新记录）；个股对不上就重新下载完整历史（比已存的短就不换），指数对不上就保留原来的、算失败。还没有文件的下载完整历史。
  每只之间等 1.5 秒，同一只的几个请求之间等 0.5–1 秒，请求失败最多试 4 次，同一个来源连着五只读不到就停下那个来源。不换 IP、不伪装来源、不解密新浪加密的数据（新浪的港股只有加密的，所以港股用腾讯）。
  交易时间还没结束的那根 K 线不存（按各市场的收盘时间判断，ADR 按美股）。
  **拆股、送转**：美股用新浪的 `reinstatement/<代码>_qfq.js`（`f` 变的那天就是拆股日，比例 = 新 f / 旧 f；`c` 是分红，不用；没有这个文件 = 没拆过股）；
  A 股用新浪的 `<代码>/hfq.js` 后复权因子（分红、送转都在里面）：一次涨 8% 以上算送转，比例取到不超过它的 0.05 的倍数（去掉同一天的现金分红）；
  港股用腾讯的不复权和前复权比较（前复权是加法式的：原价 × F + C，F 在拆股 / 送转时变，C 在分红时变，早年会是负数）：两者当天涨跌差 4% 以上的日子是候选，比较前后 60 天的 F
  （跨 1–5 天、变动够大的那些对的 Δ前复权 / Δ原价 的中位数），变了 3% 以上才算拆股，比例 = 新 F / 旧 F（东方财富那时验证过的方法）。之前的价格除以比例、成交量乘以比例。
  下载完整历史时，调整后还有一天跌到四成以下或涨到 2.5 倍以上的，当作来源没记录的拆股，只留那天以后的（新浪没有伯克希尔的拆股文件，2010-01-21 的 1 拆 50 就这样处理）。
  2026-12-04 测试：苹果、茅台、腾讯、比亚迪用新浪 / 腾讯完整重下，和东方财富那时存的收盘价、成交量逐日一样（差都不到 0.5%），拆股都找对（苹果 2014 ×7、2020 ×4，
  茅台 2011 / 2014 / 2015 ×1.1，比亚迪 2025 ×3，腾讯 2014 ×5）；模拟新拆股（已存价格整体 ×4 → 自动换算回来）、对不上（个股重下、指数保留）都按预期。
  完整下载时把找到的拆股打印出来，调整后单日涨跌超过 40% 的个股日子也列出来方便检查。
  写 `data/stocks/daily/<代码>.csv`（`^` 换成 `_`；`date,open,high,low,close,volume`，按拆股、送转调整、不按分红调整）和 `data/stocks/summary.json`
  （每只的最新价 `c`、前一天 `p`、去年最后一个收盘价 `y0`、最近 300 个收盘价、20 日均量、货币、交易所）。失败超过五分之一这一步才算失败。
  同一步还写走势对比页用的 `data/stocks/weekly.json`（每只每周五那一周最后一个收盘价，五位有效数字，从有数据开始；整周休市用上一周的；一只一行）
  和 `data/stocks/shiller.csv`（标普 500 1871 年起的月度数据：`month,close,real`，见「走势对比」一节；从 GitHub 下载，读不到就保留原来的），
  weekly.json 最后的 `shiller` 是同一份数据（`m0` 起始月、`p` 名义、`r` 扣除通胀）。
  还写 `data/stocks/rates.json`（2026-12-06 加入，走势对比页的「背景因素」用）：美、中、港、日、韩、欧元区（1999 年以前是德国 `DE`、法国 `FR`）央行的政策利率，每月一个数，
  来自**国际清算银行 BIS 的公开数据 WS_CBPOL**（`stats.bis.org/api/v1/data/WS_CBPOL/M.US+CN+HK+JP+KR+XM+DE+FR?format=csv&detail=dataonly`，不用登录和密钥）。
  格式 `{"src":…,"areas":{"KR":{"m0":"1999-05","r":[…]}}}`：`m0` 起始月，`r` 每月一个数（没有的月份是 `null`，例如日本 1999–2000、2001–2006、2013–2016 年没有利率目标）。
  文件里不写日期，数字没变就不改文件（git 里没有每天的改动）；读不到或格式变了就保留原来的文件，不影响这一步的其他部分。BIS 的月度数通常晚一两个月（例如 2026-12-06 韩国只到 10 月）。
- **基本面**（2026-12-04 深夜加入；每日第 ⑭ 步 `fundamentals`，`scripts/update_fundamentals.rb` → `data/stocks/fundamentals.json`）：
  用户的朋友给了一包数据源清单，用户选先试 **美国证监会 SEC EDGAR**（官方公开数据，`data.sec.gov/api/xbrl/companyfacts/CIK##########.json`，每家 0.1–8 MB），然后要“美股和 ADR 都做”（20 只美股 + 30 只 ADR）。
  - **SEC 要求自动程序在请求里写联系邮箱**：用户专门开了一个邮箱，**只放在 GitHub 仓库的 Secret `SEC_CONTACT`（用户自己添加）和本机的环境变量里，绝不写进仓库、文档、提交记录**。
    没设置时脚本只用新股价重算、不下载，并让这一步算失败（连续 3 天会发邮件提醒）。
  - 每天轮流下载 8 家（`fetched` 最旧的先来，`PER_DAY` 可改），每次请求之间等 1.5 秒；连着两家失败就停。读到的财报存下来，市盈率、市净率每天按 `summary.json` 的最新收盘价重算。
    本机手动全部重下：`SEC_CONTACT=邮箱 PER_DAY=60 FORCE=1 ruby scripts/update_fundamentals.rb`（`SEC_CACHE=目录` 先读已下载的原始文件）。
  - **怎么取数**：营收、净利润（归属母公司）、每股收益（摊薄）、股东权益，各有几个备选名目（`CONCEPTS`），选最新一期的那个，同样新就按清单顺序。
    美股用**最近四个季度（TTM）**：有一整年的就用，没有就“上一财年 + 今年到目前 − 去年同期”；和一年前的同样算法比同比。ADR 只有年报（20-F，本地货币）。
    同一个期间以最晚提交的为准；只用不分股份类别的数字，所以**伯克希尔（BRK-B）和 Visa 没有每股收益**（两类股票分开报），也就没有市盈率、市净率。
    同一个名目有两种货币的（道达尔的每股收益）只用财报货币。银行没有“营收”这一行（显示不了）。
  - **ADR 换算**：`ads` 是一份 ADR 等于几股本地股票，从各公司 20-F 封面和附件 2（存托协议）核对：日本 TM 10、SONY 1、MUFG 1、SMFG 0.6、MFG 0.2、HMC 3、TAK 0.5；
    韩国 KB 1、SHG 1、WF 3、PKX 0.25、SKM 5/9、KT 0.5、LPL 0.5、KEP 0.5；欧洲 E（埃尼）2、SNY 0.5，其他 13 只都是 1。
    **瑞穗（MFG）的 20-F 写“两股”，但 2020-10 本地 10 合 1 时 ADR 价格没有跳，按现在 ADR 价推算的本地股价也只对得上 0.2**，所以用 0.2（`list.json` 的说明里有写）。
    本地货币换美元用**欧洲央行每天的参考汇率**（`eurofxref-daily.xml`，欧元、日元、韩元；读不到用上次的）。ADR 市盈率 = ADR 价 ÷（本地每股收益 × `ads` ÷ 汇率）；
    市净率的股数用 净利润 ÷ 每股收益 估。
  - **已知的滞后**：用国际会计准则（IFRS）的公司，SEC 的这个接口缺最新一份 20-F 的数字：丰田、索尼、本田、武田、三井住友到 2025-03 财年，韩国 8 家到 2024 年，德意志银行到 2023 年。
    卡片上标“较旧”（年报超过 470 天、季度超过 200 天）。ASML 等用美国会计准则的 ADR 是最新的。
  - **卡片**（股票页信号卡上面，指数不显示）：市盈率、市净率、营收、净利润、净利率、每股收益（带同比），说明写财报类型、期间、提交日期、SEC 原文链接、用的股价和汇率、ADR 比例，和“不是投资建议”。
    2026-12-04 第一次下载 50 家（约 130 次请求，全部成功）：苹果市盈率 38.6、摩根大通 13.5、丰田 9.5。
- **计算都在 `assets/stocks.js`（`window.GEPStocks`）**：
  - 指标：MA、EMA、BOLL、RSI、MACD、KDJ、随机、随机 RSI、ATR、OBV、CCI、W%R、DMI/ADX、MFI、AO、UO、VWMA、SuperTrend、SAR、一目均衡表、唐奇安、锚定 VWAP、成交量分布（POC、价值区）、斐波那契。
  - `levels`：最近一年的转折点（前后各 5 根），1.5% 以内合成一个价位，上方三个阻力、下方三个支撑。`divergences`：MACD 柱 / RSI 的顶底背离。`tdSetup`：神奇九转。
  - **30 种信号**（`SIGNALS`，看涨看跌各 15）：均线金叉死叉、站上 / 跌破 200 日线、MACD、RSI、KDJ、布林、一年新高新低、放量突破、SuperTrend、SAR、云带、九转、背离。
    `backtest`：每种信号出现后 H 根 K 线的涨跌，和同一段时间“随便哪天买入”比（3 根以内重复出现只算一次）；日线看 5 / 20 / 60 根，周线 4 / 13 / 26，月线 3 / 6 / 12。
    信号和评分的检验只用 2000 年以后（周线、月线 1990 年以后）的数据——更早的指数数据常常只有收盘价。
  - **技术评分**（`ratingSeries`，参照 TradingView 的 Technical Ratings）：14 条均线 + 一目基准线 + VWMA 投“价格在上 / 下”，10 个震荡指标按常用规则投票，
    合起来 −1 到 +1，五档（≥0.5 强烈看多、≥0.1 偏多……）。`ratingBacktest`：每 5 根（周线、月线每根）看一次，偏多 / 偏空之后 20 天（4 周、3 个月）方向对不对，和照涨跌比例瞎猜比。
  - `quick`：只用 summary.json 的 300 个收盘价算的简化版（选股扫描、列表用）。
- **页面**：六大指数小卡 → 工作区（左边图表，右边自选 / 各市场列表）→ 基本面（美股和 ADR）→ 技术面评分（日 / 周 / 月）、关键价位 → 最近的信号和它们过去灵不灵（展开看全部 30 种的表）
  → 选股扫描（13 种条件 + 市场 / 类型，表头可排序）→ 市场热力图（1 日 / 1 周 / 1 月 / 3 月 / 今年 / 1 年）和指数涨跌排行 → TradingView 官方图（点了才加载）。
  - 图表用 TradingView 开源的 **Lightweight Charts 5.2.1**（jsdelivr；Apache-2.0，保留它的标志）。日 / 周 / 月，K 线、空心 K 线、平均 K 线、美国线、折线，
    3 月到全部的范围，对数坐标。主图 12 种、副图 10 种指标；布林带填充、云图、成交量分布、斐波那契用 primitive 插件画在 K 线后面（`Painter`）。
    锚定 VWAP 默认从最近一年的最低点开始，点图上任意一根可以换起点。信号标记可选九转、MACD、均线、背离、SuperTrend、突破。
  - 涨跌颜色：中文默认红涨绿跌，英文默认绿涨红跌，可以在指标面板里换（`--c-up` / `--c-dn`）。均线蓝 / 橙 / 灰（从短到长；第三条用中性灰，色弱时也分得清）。
  - **均线周期可以自己选**（2026-12-05 加入；指标面板最上面「均线周期」，按钮组 `.seg`）：「默认」、「10/30/200」、「5/20/100」、「自定义」（三个 2–400 的整数，不能重复，自动从小到大排；
    填错时框变橙色并提示：没填 / 不是整数 / 超出范围 / 重复）。三个数字都是 **K 线根数**：周线上 10 = 10 周，月线上 = 10 个月；
    只有「默认」在三种周期上不同：日线 20 / 60 / 250、周线 10 / 26 / 52、月线 6 / 12 / 60（和以前一样，`MA_DEF`）。选了预设会顺手打开「均线 MA」。
    图上的三条线、左上角图例、鼠标 / 手指移上去的数值、勾选框旁边的数字都跟着变；K 线不够长时图下方写“只有 N 根，不够画 MA400”。
    「关键价位」卡片的「均线位置」也跟着变（它看日 K，用日线的三条）。「恢复默认」也把均线周期恢复成默认（自定义的三个数留着）。
    **不跟着变的**（固定的标准算法）：30 种信号里的均线金叉 / 死叉（50 / 200 日）和站上 / 跌破 200 日线、它们的历史检验和图上的标记；技术评分的 14 条均线（参照 TradingView）；
    选股扫描的「站在年线上方 / 跌到年线下方」（250 日；用 summary.json 的 300 个收盘价算，算不了更长的自定义周期）。走势对比页和首页股票卡片本来就没有用均线。
  - 设置存在浏览器 `ge_p_stocks`（当前这只、周期、图表类型、范围、指标、均线周期 `ma` / `maC`、信号标记、自选、涨跌颜色、扫描条件）；`?s=AAPL` 可以直接打开某一只。自选默认是六大指数，只存在浏览器里。
    旧设置里没有 `ma` 就是默认；存的值不合格（例如手改坏了）也回到默认。
- **首页卡片**（`METRICS.stocks`）：自选里的第一只（默认标普 500）的价格、1 天 / 1 个月 / 1 年涨跌、一年小图，加其他五个大指数最近一天的涨跌。

## 走势对比（2026-12-04 晚加入：`compare.html`）

用户说 K 线图很多地方都免费，做这个意义不大；**真正想要的是“对比”**：设定一个区间（例如 QQQ 2008-05-01 到 2016-05-30），
在历史上找走势最像的时期，看“置信度”，再根据那些时期之后怎么走来反推可行性。用户的看法：历史不会走出一样的 K 线，但涨跌的趋势、
甚至大 / 中 / 小周期（康波）的走势会相似，即使中间有人为干扰（例如总统换届），最终走势也类似，因为这是经济规律。
用户说如果雅虎不够用就换数据源（moomoo、Barchart、Trading Economics、IBKR 之类）：这些都要登录账号或付费 API，而且条款不让公开转发，
不适合每天自动更新的公开网站，所以**用股票页那份数据**（雅虎用不了以后先换东方财富，又换新浪 + 腾讯，见「股票」一节）；对比的计算全在浏览器里做，用户比多少次都不会多请求一次。
用户举的例子 QQQ 2008-05-01 到 2016-05-30：清单里的 `QQQ`（ETF，2001 年起）。

- **数据**：`data/stocks/weekly.json`（股票页那 106 只的周收盘价）。标普 500 在 1986 年（东方财富的日数据开始）以前接上
  **Robert Shiller 的月度数据**（月平均价；`datasets/s-and-p-500`，ODC-PDDL 公共领域许可，符合“只用公开数据”），按接头那个月的比例换算，
  所以能比到 1871 年。另外有一条只在这一页的 **「标普 500 扣除通胀（1871 起，月度）」**（`SPX-REAL`，Shiller 的 Real Price），只在选它的时候用（别的都是名义价格）。
- **计算都在 `assets/analog.js`（`window.GEPAnalog`）**：
  - `makeSeries`：周（或月）收盘价 → 每天一个点的对数价格（中间按直线补齐），任何一段都能很快取样。`dense` 之前是月线（`pre` 30.4 天一个点），之后是周线（`step` 7）。
    一段里至少要有 20 个真实数据点（所以周线至少约 5 个月，月线至少 20 个月；页面要求至少选半年，月线至少 20 个月）。
  - 相似度：两段各取 61 个等距点，**形状**（标准化对数价格的相关系数）× 0.7 + **节奏**（分 10 小段，每段涨跌的相关系数）× 0.3。
  - **时间伸缩**（默认开）：也比 0.67 / 0.8 / 1.25 / 1.5 倍长的历史时期。**大中小周期**（默认开）：这一段（小）、往前 2 倍（中）、4 倍（大）三个相似度按 0.5 / 0.3 / 0.2 加权，
    目标前面数据不够长的那一级自动不用。**涨跌幅度也要接近**（默认关）：振幅（对数价格最高减最低）相差越多分数越低。
  - 每段历史的结束点每隔 max(7 天, 长度 / 50) 取一个。**只用这段之前的历史**（默认开）：历史时期必须在这段开始以前结束，“之后”只算到这段结束为止；
    关掉时可以在任何不和这段重叠的时期里找（任何市场同一时期都不算）。
  - **同一时期只留最像的一段**：和已选的任何一段（不管哪个市场）时间重叠超过一半就跳过，留 10 段。
  - **之后**：每段结束后 H 天（按它的快慢换算）真实的涨跌，41 个点；合起来的中位数、25–75%、10–90%；上涨比例的 90% Wilson 区间；
    **平时**：同一批历史里每隔 max(7, H/25) 天取一天，之后 H 天的涨跌（同样遵守“只用之前”）。上涨比例的区间整个在平时之上 / 之下才说“比平时更常上涨 / 下跌”。
  - **随机对照**：每条序列换成同样长度、同样周涨跌均值和标准差的随机走势（固定种子），再找一遍，看最像的和第 10 像的有多像（几千段里挑，随机也常常有 85–90%）。
  - **检验**（点按钮才算）：在目标自己的历史里每隔 max(30 天, H/2) 假装站在那天，只用之前的数据找 10 段，多数之后涨就判断“涨”，和真实比；
    和“一直猜同一个方向”比（同样那几次），再看判断涨 / 跌之后的平均涨跌差多少。大中小周期用和正式对比一样的级数。全部个股一起找太慢，检验时用全部指数 + 它自己。
- **页面**：设置（品种、日期、最近半年–10 年、长期走势图上拖动选时段、在哪里找：全部指数 / 只找它自己 / 同市场 / 全部、之后看多久 3 个月–5 年、四个开关）
  → 结论一句话 + 四个数字（最像的一段、相似时期之后、平时之后、随机对照）→ 图（左边这一段和选中的相似时期，结尾对齐、幅度按最小二乘缩放；右边之后的中位数和范围、
  选中那段之后、平时的中位数，过去的时段还画出真实的之后）→ 最像的十个历史时期（点一行换图）→ 检验 → 怎么算的 → 不是投资建议、数据来源。
  设置存在浏览器 `ge_p_compare`；`?s=QQQ&a=2008-05-01&b=2016-05-30` 可以直接打开。股票页 K 线图上方有「走势对比」按钮，带上图上现在看到的时间段。
- 首页卡片（`GEP_TOOLS` 里的 `compare`）暂时没有数字（要读 1 MB 的 weekly.json 再算一遍，首页太重）。
- **背景因素和综合可信度**（2026-12-06 加入，卡片在「准不准」检验下面）：用户和研究员觉得 2015 年 A 股和 2026 年韩股（散户热情、事件推动、主力 / 外资进出、高点出货）几乎一模一样，
  要在走势对比里加政策、资金走向、利率的综合影响，做数学上的置信分析。先做了研究（见下一条），按结果只加了站得住的部分：
  - **综合可信度**：三项检验合起来——① 最像的一段比随机走势里最像的高 3 个百分点以上；② 之后上涨比例的 90% 区间不包括平时的比例（`lean()`）；
    ③ 「准不准」检验有一点参考价值（`wfJudge()`：比一直猜同一个方向多对 5 个百分点以上，或者判断“跌”之后明显更差）。三项都过 = 较高，② 加另外一项 = 中，其他 = 低；③ 没跑时提示去跑，跑完自动更新。
  - **利率背景（只作对照，不计分）**：读 `data/stocks/rates.json`（见「股票」一节）。某天的利率周期 = 那天以前最后一个完整月份和 12 个月以前比，升 / 降 0.25 个百分点以上算加息 / 降息，否则不变；
    最近几个月没公布时沿用最新的数（最多 3 个月）。按市场选央行（ADR 按本国；欧股 1999 年以前用德国，CAC 40 用法国；「标普 500 扣除通胀」用美国；港股 1998-09、韩股 1999-05 以前没有数）。
    卡片里写这一段和选中那一段结束时的利率（两个月份都写出来）、十段里几段利率周期相同；表里多一列「利率」（手机上和其他次要列一样隐藏），相同的标蓝。
    **不算进相似度、“之后”的统计和可信度**，因为检验过没用（见下一条）。「准不准」检验多一行：只用利率周期相同的相似时期（至少 3 段）判断，和同样那几次的全部十段、一直猜同一方向比
    （`analog.js` 的 `walkForward` 收到 `opt.cycleOf` 时才算，结果在 `rate`）。
  - **没放进来的**（卡片里写明了原因）：资金流向（外资、融资余额、新开户）——这几个市场没有统一的、每天能免费下载又不用登录的官方数据（韩国交易所只能在网页上一次一次下载；
    沪深港通每日净买入 2024 年 8 月起不公布；上交所的数据要带来源网页才给，算绕过限制，不用）；政策和事件——每次不一样，没法变成能检验的数字。
  - 没有 `rates.json` 时页面照常对比，卡片只写“利率数据还没准备好”，检验里也不比利率。
- **2015 A 股 vs 2026 韩股（2026-12-06 的研究，结论已告诉用户；不是投资建议）**：
  - 形状确实像：KOSPI 2025-04-09 → 2026-12-04 和上证单独比，最像的是上证 2013-11 → 2016-02（时间长 1.35 倍），93.7%（包括 2016 年 1 月熔断那一跌，按这个对法“跌的那段已经走完了”；
    按高点对齐则上证 2016 年 1 月那一跌还在前面——对法不同，结论相反）。KOSPI 这段的涨跌幅度比上证大（对数振幅 1.26 对 0.90）。
    页面默认设置（全部指数、大中小周期、只用之前的历史）下上证 2014.06–2015.10 排第 3（89%），第 1 是深证成指 2005.12–2008.06（93%）。
  - 但“很像”不特别：全部指数里 ≥ 90% 的不同时期有 17 段；随机走势里最像的也有 95%（大中小周期 89%），页面的随机对照是 90%。
  - 相似走势判断之后的涨跌没有用：16 个指数逐年检验，每种设置 1,600–3,000 次，比一直猜“涨”少对 3.5–6 个百分点（按年分块 bootstrap 的 90% 区间都在 0 以下），判断和真实涨跌的相关系数约 0。
  - 加上利率周期更差：只用利率周期相同的相似时期，比用全部十段少对 0.5–4.5 个百分点，比一直猜同一方向少对 7–10 个百分点（三种设置，每种 400–830 次；改用 3 个月平均利率，结论一样）。
    相似时期里利率周期和目标相同的只有 19–23%（随便挑约三分之一）。
  - 利率背景本身就不同：A 股 2015 在降息周期（人民银行 2014-11 到 2015-10 降了 6 次，6% → 4.35%），韩国 2026 在加息周期（韩国银行 2.5% → 3%，2026-11-26 又升到 3.25%，BIS 还没收录）。
  - 参照组（大涨后见顶的历史案例）：见顶后 6 个月内再创新低约 67%（90% 区间 45–83%），但同样波动的随机走势也有 66–76%，所以主要是波动大，不是“泡沫规律”；5 年内回到高点约 39%。
  - 结论：“KOSPI 2026 会照着 A 股 2015 走”作为预测站不住；页面对 KOSPI 这一段的综合可信度是“低”。

## 以后可以加的功能（想法）

- 中国其他大城市（上海、广州、深圳等）：用户决定暂不补充，等以后能拿到准确的数据再说（见上方"中国数据的缺口"）
- 更多美国大城市：编号见"怎么加一个国家或城市"，加一行即可
- 1970 年以前：Stapledon 的研究有 1880 年起的澳洲（主要是 Sydney、Melbourne）房价；
  Jordà-Schularick-Taylor Macrohistory Database 有 1870 年起 18 个国家的年度房价指数（含澳、美、欧洲多国，不含中国）
- 1986–2001 年各城市的季度数据：ABS 旧版"已建成房屋价格指数"（6416.0）是季度指数，可以让这段从年度变成季度
- 补充更早的月度历史（PropTrack 的 PDF 报告可追溯到 2022 年 3 月）
- 加入 Cotality（原 CoreLogic）月度指数作对照 —— 它和 PropTrack 的数字经常不同
- 区域房价补充更新更快的数字：维州（Victorian Property Sales Report，按区每季，CC BY 4.0）、南澳（data.sa.gov.au metro-median-house-sales，按区每季，CC BY）。要读 XLS / XLSX，并说明和 ABS 的口径不同（季度、按区）
- 租金数据、租金回报率
- 房价页、风水页提到面积（例如「中位价不看面积大小，比较两套房看每平米价格」，链接到找房页的 ⑤）：2026-12-05 用户没选，暂时不做
- 价格变化超过某个幅度时发邮件提醒
- 走势对比：用 Shiller 的数据画长周期（康波、朱格拉、基钦）分解，看现在在各个周期的什么位置；首页卡片显示“标普 500 最近两年最像哪一段”（在脚本里预先算好）
- 走势对比：「大涨见顶以后」参照组卡片（历史上大涨后见顶的案例：多久再创新低、多久回到高点，并和同样波动的随机走势比；2026-12-06 研究里算过，用户还没决定要不要）；
  资金流向（融资余额、外资买卖）以后如果有统一、免费、不用登录的官方数据再考虑
- 股票页：加澳股（ASX 200 和大公司）；更多股票（用户可以在清单里加）；A 股、港股的基本面（美股和 ADR 已用 SEC 做了；朋友清单里的 BaoStock 有 A 股市盈率、市净率，但不是官方数据，要用户同意）
- 汇率页加更多货币（欧洲央行也有英镑、日元、新西兰元、港币等）：`update_commodities.rb` 多存几列，`fx.js` 的 `CURS` / `BANK_OF` 和页面的货币名加上；BIS 的政策利率也有这些国家

## 更新记录

- 2026-11-11：第一版。Perth + 八大首府城市成交中位价，ABS 季度数据。
- 2026-11-11：第二版。加入 realestate.com.au (PropTrack) 月度数据作为主要内容（2025-09 至 2026-10），
  新增年度涨幅走势图；自动更新从每周改为每天；ABS 季度数据保留为长期走势。已部署到 GitHub。
- 2026-11-12：第三版，当天已部署到 GitHub，自动更新任务在 GitHub 上运行成功。长期数据延伸到 1970 年：
  各城市年度中位价（Abelson & Chung 论文）+ 全国季度指数（BIS）；新增扣除通胀、对数坐标、国际对比图；
  数据和代码改为按国家清单驱动；随后在清单里加入了美国、中国、欧元区的全国指数。
  再之后加入各国大城市（美国 8、欧元区 8、北京）、汇率、物价，国际对比图改为可选 4 条线、可换货币、可看年度涨幅。
  已验证 GitHub 的服务器可以正常访问 FHFA 和 BIS。中国其他大城市暂不补充。
- 2026-11-12：加入"历史事件标记"（`events.json` + 网页改动），用户决定保留；事件扩充到 41 个（含 2022 年后的战争、
  AI、利率、政策），支持"持续中"的事件，长期图表加「2015 起」。当天已上传 GitHub。
- 2026-11-13：加入第二页"黄金与石油"（`commodities.html`、`scripts/update_commodities.rb`、`data/commodities/`），
  两页之间加了切换栏，自动任务加了第 ④ 步；黄金图和原油图旁加了 Trading Economics / Barchart 实时行情链接。
  当天已上传 GitHub；黄金石油数据由自动任务第一次运行时生成。
- 2026-11-14：加入第三页"找房助手"（`househunt.html`、`scripts/update_househunt.rb`、`data/househunt/`），
  三个页面的切换栏加了「找房」，自动任务加了第 ⑤ 步。当天已上传 GitHub；`data/househunt/` 的两个文件由自动任务第一次运行时生成。
- 2026-11-28：找房页加入南澳（SA）：新增 `scripts/update_househunt_sa.rb`、`data/househunt/sa/`、自动任务第 ⑨ 步；页面加了没有地块边界的地址（`_pt`）、`LocalTiles` 覆盖区图层、`arcQuery` 自动重试一次。
- 2026-11-28（下午）：首页改成各种查询工具的集合（新的 `index.html`），房价页改名为 `houseprices.html`；新增 `assets/`（共用样式、顶部导航、工具清单、网站图标），三个页面去掉重复的样式、换成共用的顶部导航；黄金石油页的黄金图、原油图加了 `#gold`、`#oil` 位置；新增 `assets/fengshui.js`（风水地基：二十四山、八卦、WMM2025 磁偏角、坐向、罗盘图），找房页的风水预留位置接到这个模块（还没打开）。
- 2026-11-29（下午）：找房页加入塔州（TAS）：新增 `scripts/update_househunt_tas.rb`、`data/househunt/tas/suburbs.json`、自动任务第 ⑩ 步；页面加了 `LYT`（theLIST）、
  塔州的 11 项检查、SES 全州洪水图按点查、学校名单网页现查、没有犯罪数据时的说明；首页找房卡片变成 6 个州；`tools.js` 升到 `?v=4`。
- 2026-11-29：全站加入中英文切换（新增 `assets/i18n.js`；四个页面、`site.js`、`site.css`、`tools.js`、`fengshui.js`、`events.json`、`cities.json` 加了英文），
  共用文件升到 `?v=3`；找房页手机上选州按钮放不下（看不到「南澳」）的问题修好了。
- 2026-12-07：风水分**星的好坏按现在的九运看**（回答用户的一个问题时发现网站按建成那一运看星；用户：「按九运改」）：盘仍按建成（或大修）那一运起，
  向首向星、坐山山星、水和山配星、零神正神、当运旺星、各方位用法、盘的颜色都按现在的元运；旧盘的旺山旺向 / 上山下水 / 双星到向 / 到坐写“已过运”、不算分。
  `fengshui.js` 0.5（`SCORE_VERSION` 3，找房页存着的旧结果自动重查），四个页面引用 `fengshui.js?v=13`；反向选房的八运 / 七运选项同样按九运看（`reverse_hunt.js?v=5`）。见「风水」一节「分数逻辑」E。
  本机测试：没填年份、2025、2030 年三种 × 48 个朝向，新旧代码的分数和每一条说明完全一样；测试点（珀斯市政厅的坐标、没有峦头）2016 年建、坐巽向乾：78 → 62（向首、坐山八白都是“退”）；
  找房页说明、版本 2 的旧结果会重查；反向选房九运的排名和以前一样，八运选项的推荐朝向变成九紫到向 / 到坐的；中英文、手机宽度 375 正常，首页、命理页、找房页、风水页控制台没有新的报错；
  测试前后浏览器里存的设置一样（SHA-256 逐项对过）。
  当天上传（85906c6），约 40 秒后网站更新（`fengshui.js` 比其他文件晚十几秒才换成新的）。上线后在正式网站上复测：六个文件和本机逐字节一样（SHA-256）；
  读到 `fengshui.js?v=13`（0.5、`scoreVersion` 3、`nowPeriod()` = 9）；测试点 2016 年建、坐巽向乾 62 / 60，和本机一样；风水页中文、英文、手机宽度 375 正常（标题、盘标题、对比表、说明都写“按九运看”）；
  找房页说明「按八运起盘（建成 2016 年），星的好坏按现在的九运看，八运的旺山旺向（已过运）；向首向星八白（退），坐山山星八白（退）」，版本 2 的旧结果会重查；
  反向选房八运选项推荐九紫到向 / 到坐的朝向，九运选项和以前一样；首页、找房页、风水页、命理页控制台都没有报错；测试前后浏览器里存的设置一样（SHA-256 逐项对过）。
- 2026-12-06（三）：找房页候选房源**接力编号**（用户：“我已经删除 1 和 2 了，但是跳出来就是 3 和 4，我需要的是继续接力”）：`househunt.html` 加 `renumber()`，载入、加入、删除、导入时
  每个州重新连续编 1…N（以前存的有空号的数据打开页面时自动编好并存回去）；风水页 `huntCandidates()` 按同样的规则现算编号。见「⑧ 第三页」的「候选房源的编号」。
  同时改了风水分（用户说 Thornlie 丁字路口的房子比 Salter Point 的豪宅分高，逻辑不对；用户看了原因和提议后说「全部照改」）：峦头优先（路冲按距离扣、重煞总分最多 44）、
  水按距离打折并且只算一次、没填建成年份飞星分只算一半、卡片写分项和看不到的东西；`fengshui.js` 0.4（`SCORE_VERSION` 2，找房页存着的旧结果自动重查），
  四个页面引用 `fengshui.js?v=12`。见「风水」一节的「分数逻辑」。Thornlie 59 → 43（红色），Salter Point 46 → 60，Como 54 → 55。
  本机测试：存着的编号 3、4（`nextNo` 5）→ 风水页还没开找房页时就显示 #1、#2；打开找房页变成 1、2 并存回去（`nextNo` 3）；加一间 = 3；删 1 → 其余变 1、2；
  导入编号是 5、9 的备份 → 接成 3、4；卡片、地图数字、「从候选带入」、风水页的下拉选单和上方说明都一致；
  风水分：三间房在找房页和风水页分数一致，把存着的结果去掉版本号再打开会自动重查，换语言也重查；中英文、手机宽度 375 正常（重煞那行说明原来在手机上被截断，已改成换行），
  首页、命理页、找房页、风水页控制台都没有报错；测试前后浏览器里存的设置一样。
  当天上传（6a58e3f），约 36 秒后网站更新。上线后在正式网站上复测：读到 `fengshui.js?v=12`（0.4、`scoreVersion` 2）；三间房 Thornlie 43 / 34（红色、重煞）、
  Salter Point 60 / 52、Como 55 / 61，和本机一样；风水页英文、手机宽度 375：标题写“没填建成年份”、通俗结论有重煞一条、「重煞封顶」一行的说明能换行，没有撑宽；
  删掉 1 号后其余变成 1、2（地图数字也是），存回去的 `nextNo` = 3；首页、找房页、风水页、命理页控制台都没有报错；测试前后浏览器里存的设置一样（逐项 SHA-256 对过）。
- 2026-12-06（二）：走势对比页加「背景因素和综合可信度」。用户和研究员觉得 2015 年 A 股和 2026 年韩股的涨跌几乎一样，要加政策 / 资金走向 / 利率的综合影响，做数学上的置信分析、参考论文和历史事件。
  先用网站自己的数据和公开研究检验（见「走势对比」一节的「2015 A 股 vs 2026 韩股」）：形状像但不特别，相似走势判断涨跌比一直猜“涨”还差，加上利率周期更差，资金流向没有统一的官方免费数据。
  所以只加了：综合可信度（三项检验合起来：低 / 中 / 较高）、利率背景（只作对照、写明不计分和原因）、表里的「利率」列、「准不准」检验里比一次“只用利率周期相同的”、卡片里写明资金流向和政策事件为什么没放进来。
  `update_stocks.rb` 加写 `data/stocks/rates.json`（BIS 月度政策利率，读不到就保留原来的）；`analog.js` → `?v=2`。
  本机测试（Ruby 2.6）：利率那一段单独跑，读到 8 个地区（美 2026-11 3.875%、中 3%、港 4.25%、日 1.25%、韩 2026-10 3%、欧元区 2.5%），第二次跑没有改文件。
  页面：KOSPI 2025-04-09 → 2026-12-04（可信度“低”，利率 2.5% → 3% 加息周期，第 3 像上证 2015 是降息周期）、标普 500 扣除通胀 1925–1929（没有利率数据）、日经 2003–2005（日本没有利率目标的年份）、
  CAC 40 1995–1998（法国央行）、DAX 1999–2001（欧洲央行）、上证 2014-06 → 2015-06-12（降息周期）、没有 rates.json 时照常对比；「准不准」检验约 2 秒，利率那一行正常；
  中英文、手机宽度 375 都没有撑宽，控制台没有报错；测试前后浏览器里存的设置一样。
  当天上传（0174ffa），约 1 分钟后网站更新。上线后在正式网站上复测 KOSPI 2025-04-09 → 2026-12-04：读到 `analog.js?v=2` 和 `rates.json`，可信度“低”、利率 2.5% → 3% 加息周期、
  表里的利率列、「准不准」检验和里面的利率那一行都和本机一样；中英文、手机宽度 375 都没有撑宽，控制台没有报错；测试前后正式网站上浏览器存的设置一样。
  以后要看：2026-12-07 起每天的自动任务日志（第 ⑬ 步）有「政策利率（BIS）：……」那一行；BIS 收录新的月份（例如韩国 11 月的 3.25%）时 `rates.json` 会跟着自动提交。
- 2026-12-06：检查每天的自动任务（第 39、40 次运行全部成功）时发现两个问题和三个小毛病。用户说「取消只用公开数据的原则，并把这个apply到所有项目中。然后再进行抓取……and fix them all」：
  ① **数据来源的原则**：取消“只用公开数据”，全站适用（见「数据来源」开头；仍然不绕过登录、验证码、403 等限制）。
  ② **月度房价停在 2026-10**：PropTrack 网页的图表 11 月起不更新了。`update_monthly.rb` 加了第二个来源——realestate.com.au 每月的房价报告文章（见第 ① 部分），
  读到了 2026-11（Perth 全部住宅 $924,000，月 −0.5%，年 −2.3%，和 PDF 报告一样）；每月 7 号以后还没有上个月的数据就算失败（以前脚本拿旧数据也算成功，看不出停了）。
  房价页底部的来源说明加了一句。
  ③ **维州 Melbourne 的邮编从 3000 变成 3004**：Vicmap 地址库 12-05 重新发布后 3004 的地址比 3000 多了，Domain / realestate 链接只搜 3004 那一块，
  区域房价也只对到 Southbank - East。`update_househunt_vic.rb` 改成上次的邮编还有地址就继续用（昆州 `update_househunt_qld.rb` 的投票法也一样）；
  用新脚本对正式数据重跑了维州区域名单（和当天自动任务的结果比，只有 Melbourne 这一行不同）和区域房价（Melbourne 又对到原来的 8 个统计区）。
  Creek View 3551 → 3558 是真的改了（3551 已经没有地址），保留。西澳、新州、南澳、塔州的邮编直接来自官方边界的属性，不会这样跳；昆州重跑结果不变。
  ④ 小毛病：每日金价只记周一到周五（周末市场休市，gold-api 给的是周五的价，首页日期还会显示成周日），删掉了已存的 8 个周末；
  股票脚本日志的标题改成「和已存的数据合并时……」（以前「来源缺几天，保留已存的」也写在「按新的拆股、送转换算」下面）；本文件里风水两处过时的说法改了。
  ⑤ 跟着原则一起改的显示：首页副标题「数据来自政府和官方机构」改成「每个工具都写明数据从哪来」，首页底部的来源清单补上 gold-api.com、新浪财经和腾讯财经、美国证监会 SEC。
  本机测试（Ruby 2.6）：月度脚本用存下来的 10 月、11 月网页离线跑了 6 种情况（读到 11 月 / 已有 11 月不再读 / 7 号以前还没发布不算失败 / 7 号以后算失败 /
  旧图表没了也能补上 / 被网站挡住算失败、保留旧数据），离线结果和真的联网跑一次完全一样；金价周六、周日不记、周一照记；
  页面：首页、房价页、找房页（维州 Melbourne：Domain 和 realestate 链接都是 3000，区域房价是 CBD West 32% + CBD North 31%……）、黄金石油页，
  中英文、手机宽度 375 都没有撑宽，控制台没有报错；测试前后浏览器里存的设置一样。
  当天上传（60df7dd），约 45 秒后网站更新。上线后在正式网站上复测：首页（新副标题、来源清单、房价 2026 年 11 月、金价 12 月 4 日）、房价页（11 月、年度涨幅图到 11 月、底部说明）、
  找房页维州 Melbourne（选项是 Melbourne 3000，Domain / realestate 链接都是 3000，区域房价是 CBD West + CBD North，犯罪率那行正常）、黄金石油页，
  中英文、手机宽度 375 都没有撑宽，控制台没有报错；测试前后正式网站上浏览器存的设置一样。
  以后要看：2027-01-01 左右 12 月的报告文章能不能自动读到（`run_status.json` 的 `monthly`）。
- 2026-12-05（五）：股票页的**均线可以自己选**（用户的习惯是 10 / 30 / 200 日）：指标面板最上面加「均线周期」——默认、10/30/200、5/20/100、自定义（三个 2–400 的整数，填错有提示）。
  图上的三条线、图例、鼠标 / 手指移上去的数值、「关键价位」的均线位置都跟着变；周线、月线按 K 线根数算（「默认」仍是 10 / 26 / 52 周、6 / 12 / 60 个月），面板上有一句说明。
  信号统计、技术评分、选股扫描的均线是固定的标准算法，不跟着变（理由见「股票」一节）；走势对比页和首页股票卡片本来就没有用均线。记在 `ge_p_stocks` 的 `ma` / `maC`。
  只改了 `stocks.html`（`assets/` 没改，版本号不变）。本机测试：中英文、手机宽度 375（英文版也没有撑宽）、控制台没有报错；
  抽查标普 500 最近 10 根收盘价的平均 7,268.216 = 图上 MA10 7,268.22（MA30、MA200、周线 MA7、鼠标移到 2026-07-21 时的数值也都和价格文件算的一样）。
  当天上传（22a85ac）。上传后在正式网站上复测：中英文、电脑宽度和手机宽度 375 都没有撑宽，控制台没有报错；旧设置（没有 `ma`）自动用默认 20 / 60 / 250；
  预设、自定义（四种错误提示、乱序自动排好、刷新后还在）都正常；标普 500 日线 MA10 / 30 / 200、周线 MA5 / 20 / 100、月线 MA6 / 12 / 60 都和价格文件算的一样；道达尔能源月线只有 67 根时提示「不够画 MA150」。
- 2026-12-05（四）：**全站检查**（用户要求测试所有代码，看显示、逻辑和漏洞）和**南半球出生的三种八字算法**。
  南半球：先查了“南半球要不要换月柱”和“调候”的各派说法（见「风水」一节的「南半球出生的八字」）。出生资料加 `sh`（不对调 / 月柱对调 / 只按当地季节看冷暖），风水页第 3 步和命理页第 1 步都能选、互相同步；
  两页都加三种算法的对照表；风水页房子的“南北对调”只对调房子（两栏用同一份个人八字），总览加「以哪一种为主」（`st.main`），反向选房的排名跟着换。
  检查修正：首页所有工具都上线时不再显示空的「正在准备」标题，利率说明分开写房贷月份和现金利率日期；汇率页利差为负时“扩大 / 缩小”说反了（改成“半年前是 X，升高 / 降低了 Y”）；
  股票页信号结论按次数算、平均涨跌却相反时加一句说明；找房页利率限制在 0–20%（负数时“利率高 3%”那行原来显示 0.00%），很小的面积保留两位小数（原来显示 0 m²）；
  风水页各方位卡片“宜静，忌动土”不再重复，“一致 / 不同”改成比较用法（原来只比好坏，厕所对大门也算一致），英文版干支加拼音、括号改半角，手机上罗盘设置的“磁北 / 真北”按钮不再撑出屏幕，
  反向选房第 3 级只有一侧有门牌时不再标“优先看这一侧”；命理页英文版年份干支加拼音、自动起的名字跟着语言换；
  每天自动任务的结果摘要加上股票页和基本面两步；`update_longrun.rb` 月度换季度时去掉还没满的最后一个季度（12 月初只有 10 月的物价，会被当成“现在的物价”）。
  中英文、手机宽度（375）、所有页面载入都没有报错。版本号见「首页和全站共用的部分」。
  当天上传（4477f14）。上传后在正式网站上复测时发现：英文版风水页的「三种算法对照」表头太长，手机上把整页撑宽到 539px（中文版没事）；
  改成两栏列表 `.lists2` 用 `minmax(0, 1fr)`（宽表格在自己的格子里左右滑）、对照表的表头可以换行（fea15b6）。之后正式网站上 9 个页面中英文、手机宽度都复测过，没有报错、没有撑出屏幕。
- 2026-12-05（三）：命理页加「补运：怎么补八字和紫微的不足」（用户问怎么弥补八字 / 紫微的缺陷、怎么补才能变得更好；用户选了四部分全要、放在总览下面、用小卡片）：
  新增 `assets/remedy.js`，`mingli.html` 在「命盘总览」下面加一张卡片。八字看五行多少（缺的不一定补）、补喜用的日常做法、少碰忌神、调候、身强身弱、十神短板；
  紫微看生年化忌、命宫主星短处、煞星扎堆、空宫、关键宫落陷；再加用长补短和这十年（大运 + 紫微大限和大限四化），最上面「先从这几件做起」。每条都写依据。详见「命理」一节。
- 2026-12-05（二）：找房页加「面积」（用户说想知道房子的总面积和实际使用面积）：先查了六个州官方公开数据能给什么，用户选了 ① 候选房源显示面积、② 面积说明、③ 面积计算小工具
  （没选「其他房屋页面提一句」）。候选房源的「面积」检查（官方登记的土地面积、昆州和塔州的房屋占地、塔州 strata 单位面积）、填写建筑总面积和室内面积后算每平米价格、
  新卡片「⑤ 面积换算和每平米价格」和「面积怎么看」说明，详见第 ⑧ 部分的「面积」。只改了 `househunt.html`（没有新数据文件，也不用改每天的自动任务）。
- 2026-12-05：检查第 38 次运行（自动，全部成功）时发现两个问题：
  ① 新浪的 KOSPI 12-04 那根 K 线收盘价变成 0（下午第 37 次运行时还是 5241.55），脚本跳过坏的这根，但合并时把已存的 12-04 删了。
  `update_stocks.rb` 的 `merge` 改成：来源缺的日子保留已存的，只有来源有的日子才替换；补回了 KOSPI 12-04。查过其他 105 只，没有别的日子丢失。
  ② 美股、ADR 没有 12-04（周五）的数据：珀斯早上 6:42 运行时新浪还没出美股前一天的日 K（7:53 再看已经有了），所以美股总是晚一天。
  同一天测试雅虎和东方财富（本机各 2 次请求）：雅虎还是立刻回 429，东方财富还是直接断开，都还不能用。
  上传后发现**正式网站上 10 个指数的图一直打不开**（从股票页上线起）：GitHub Pages 默认用 Jekyll，下划线开头的文件不发布，`data/stocks/daily/_GSPC.csv` 这类都是 404
  （本机预览的服务器会发布，所以本机测试没发现）。在仓库根目录加了空文件 `.nojekyll`，让 Pages 原样发布所有文件（网站没用到 Jekyll 的任何功能）。
  **用户决定彻底放弃雅虎和东方财富，以后不再测试它们**（已存的东方财富历史照样保留）。每天的自动任务改到 UTC 0:10（珀斯早上 8:10），美股、ADR 当天早上就有前一晚的收盘。
- 2026-12-04（深夜，之后）：股票页加「基本面」卡片：美股和 ADR 的市盈率、市净率、营收、净利润等，来自美国证监会 SEC 的公开财报（新增 `scripts/update_fundamentals.rb`、`data/stocks/fundamentals.json`、每日第 ⑭ 步 `fundamentals`）；
  `list.json` 加 `cik`、`ads`；联系邮箱放在 GitHub Secret `SEC_CONTACT`（用户添加）。详见「股票」一节的「基本面」。
- 2026-12-04（深夜）：东方财富把 GitHub 的服务器也全部断开（第 36 次运行 40 次全断），用户同意改用新浪财经 + 腾讯财经（先上传一个手动测试任务确认 GitHub 能连，6 个接口全通；通达信不给 K 线）。
  `update_stocks.rb` 重写：`list.json` 加 `src`；已存的历史保留，每天只接新的日子；缺的 35 只（5 只港股和全部 ADR）由 GitHub 运行时下载完整历史；
  股票页、走势对比页的数据来源说明改成新浪 + 腾讯（较早的历史来自东方财富）；删掉测试任务（`source-test.yml`、`test_sources.rb`）。详见「股票」一节。
  第 37 次运行（手动）：277 次请求没有一次失败，35 只完整下载，106 只都有数据。日志里的提醒逐个查过：新韩金融（SHG）2012-10-15 的 ADR 1 拆 2 新浪没记录（SEC 6-K 确认），
  用新的 `splits` 字段补上、已存的价格换算好；桑坦德（SAN）2012-06-14 以前新浪给的是“SAN”这个代码原来的主人（智利桑坦德）的价格，已自动截掉；
  SK 电讯（SKM）2021-12-27 −40% 是分拆出 SK Square 那部分离开 ADR（真实的价值转移，不是拆股，本站不按分红调整，保持原样）；argenx 2017-12-11 +79% 是真实的（试验结果）。
- 2026-12-04（夜）：股票数据从雅虎换成东方财富（雅虎对 GitHub 的服务器也一律回 429，第 35 次运行全部失败）。`update_stocks.rb` 重写：
  不复权 + 后复权两份自己算拆股、送转；`list.json` 加 `em` 东方财富代码，日、韩、欧个股换成美国上市的 ADR（`adr`、`cur`），删 KOSDAQ，`^NDX` 换成 `QQQ`，沃尔玛换成宝洁；
  股票页、走势对比页的数据来源说明改成东方财富并标出 ADR；标普 500 接 Shiller 月度数据的接头从 1928 年改成 1986 年。在本机下载了 71 只的真实数据（请求 326 次，199 次被断开；之后东方财富把这台电脑的请求全部断开，40 次全断），剩下 35 只（美团、安踏、新鸿基、长和、百度这 5 只港股和全部 ADR）没有文件，等 GitHub 每天运行时自动下载完整历史。
- 2026-12-04（晚）：加入走势对比页（`compare.html`、`assets/analog.js`）；`update_stocks.rb` 加写 `weekly.json` 和 `shiller.csv`；清单加纳斯达克 100（`^NDX`）；
  股票页加「走势对比」按钮；导航和首页加「走势对比」；`tools.js` → `?v=11`，`site.js` → `?v=5`。雅虎当天一直限流本机，真实数据要等上传后 GitHub 自动下载。详见「走势对比」一节。
- 2026-12-04（下午）：加入股票页（`stocks.html`、`assets/stocks.js`、`scripts/update_stocks.rb`、`data/stocks/`，每日第 ⑬ 步 `stocks`）；导航加「股票」，首页股票卡片上线、首页文字加上股票；`tools.js` → `?v=10`。详见「股票」一节。
- 2026-12-04：汇率页第一次每日自动更新成功（第 ⑫ 步）。小修：① 首页「澳储行现金利率」改读 RBA 每日表 F1 的现金利率目标（`FIRMMCRTD`）——原来读月度表 F1.1，
  那是当月平均，11 月中途加息后显示 4.83%（4.60% 和 4.85% 的平均），和汇率页的 4.85% 对不上；② 汇率页「合起来」是“方向不明”时写出原因（哪些信号过去不准、哪些现在没方向）；
  ③ 议息时间改成和全站一样的中文日期写法（2026 年 12 月 8 日（周二）11:30）。
- 2026-12-03（五）：加入汇率页（`fx.html`，顶部导航「汇率」，首页「汇率助手」卡片从计划中变成上线）：澳元 / 人民币 / 美元 / 欧元任意一对的短中长期趋势（每个都附历史检验，看过去准不准）、
  支撑阻力和 RSI / 布林带 / 均线交叉、在一年里的位置和之后通常怎么走、利差、接下来的央行议息、各类大事件之后的平均涨跌，最后只用过去有用的信号给一个“偏涨 / 偏跌 / 方向不明”。
  新增 `assets/fx.js`、`scripts/update_fx.rb`（每日第 ⑫ 步，`fx`）、`data/fx/`（央行利率、议息日程、9 件汇率大事）；`events.json` 41 件里 32 件加了 `fx` / `fx_day`。`tools.js` → `?v=9`。
- 2026-12-03（四）：提问模式的文字解析按真实输入改进：一句里几件带日期的事分开算；“签合同”并入同一句的搬家；“考虑 / 打算 / 在等”当成问题；
  认得“确定关系”“认识未来老婆”、签证 / 下签 / 永居（算“移居”）、🈷️（= 月）；拆开的分句拼回去时用原来的逗号（英文句子里不再变成中文逗号）。`ask.js` → `?v=3`。
- 2026-12-03（三）：命理页加第 5 步「提问模式」（新增 `assets/ask.js`）：输入经历（结婚、生娃、搬家、换工作……）、伴侣出生资料和问题，四种方法逐件解释“为什么在那时”（和前后 11 年、25 个月比，70% 以上算命中，并和碰运气比），
  合起来看哪种方法对这个人准并据此加权；比较七政宫制 / 罗计、西洋宫位制 / 搬迁盘、南半球流月对调和出生时间 ±2 小时；未来 24 个月各类事的时机、未来 12 个月每月宜忌和颜色、应对方法（颜色、方位和居住地、行业、找对象、身体）、伴侣合盘。
  经历和问题跟出生资料存在一起（勾“记住”才存），`birth.js` → `?v=2`（风水页、命理页），风水页保存时保留这两项。
- 2026-12-03（二）：命理页每个「有利 / 平 / 注意」加分数明细弹出框（用户说只看一个总分不直观，要看哪里加分、哪里扣分）。顺带：找房候选的人宅配合里紫微一项封顶 ±2 时，原来列出的分加起来比合计多，现在多列一行“多出的不计”；
  紫微四化的英文理由把 lu / quan 写成 Lu / Quan。`fortune.js` → `?v=4`。
- 2026-12-03：用户发来一位博主的“上升射手 2026 年 12 月运势”视频请我核对。核对结果（英文自动配音把紫气、月孛、罗睺误译成木星、海王星、婚神星等，以视频里烧录的中文字幕为准）：
  日期和星位基本都对；她用回归黄道 + 整宫制 + 七政人事宫名；“事业宫有火星和紫气”按本页的紫气推法要火星用回归制、紫气用恒星宫才成立（混用宫制，或她的紫气起点不同）；总结里把“木星逆行”说成“土星逆行”；没提火星 2027-01-10 在处女座开始逆行。
  据此命理页加：「本月星象 × 你的宫位」表（`skyEvents`、`ascEdge`）、第 4 步「用哪一个上升」表、西洋月运改成三个时刻取样并提示金星 / 火星逆行、七政四余说明加“网上月运多半用回归制”；
  修好七政“你的命宫宫”多一个“宫”的问题。`fortune.js` → `?v=3`。
- 2026-12-02（七）：命理页加第 4 步「居住地」：出生地以外长住（例如北半球出生、住南半球）对各方法有什么影响——八字方位和冷暖、南半球流月对调对照、紫微迁移宫、西洋搬迁盘和太阳回归盘，以及“哪些会变、哪些不变”的表。`fortune.js` → `?v=2`。
- 2026-12-02（六）：加入命理页（`mingli.html`，顶部导航「命理」）：八字、紫微斗数、七政四余、西洋占星排盘，今年 / 本月 / 今天 / 选一天的运势四法对照（说法不一直接标出），个人风水（命卦、八方位三法对照、今年方位宜忌、搬家签约择日）和找房候选房源 × 个人排序。新增 `assets/birth.js`、`assets/astro.js`、`assets/fortune.js`；风水页每个人的卡片加「看这个人的命理和运势」链接、出生地表移到 `birth.js`（多了纬度）；找房页支持 `#cand-<id>` 直接跳到那间房（自动切州）；首页加命理卡片（今天的星象）。
  顺带检查修正了风水 / 紫微的几处内部矛盾：紫微虚岁按当前农历年算（原来按公历年，春节前会差一岁）；文昌 / 文曲本身化忌时不再当作读书吉方；同一个方位既是财禄吉方又是化忌方时改成“吉凶参半”（原来同时加分又扣分）；田宅宫吉星同宫见两颗以上煞星时加提醒；风水页分房建议的书桌方位排除化忌方；页面文字“左下角”改成“右下角”（和盘面一致）。`tools.js` → `?v=8`，`site.js` → `?v=4`，`ziwei.js` → `?v=2`，`fengshui.js` → `?v=11`。
- 2026-12-02（五）：找房页加「区域房价」：数据用 ABS Data by Region 按统计区（SA2）的独立屋、联排 / 单元房成交中位价和宗数（每年一个数，2019-20 到 2024-25），新脚本 `scripts/update_suburb_prices.rb`（每日工作流 ⑪，`suburb_prices`）写出六个州的 `prices.json`；区 → 统计区对照 `data/househunt/suburb_sa2.json` 由一次性脚本 `scripts/build_suburb_sa2.rb` 按 2021 年人口普查住宅数算出。页面：「所选区域房价」表格 + 走势图、每个候选房源的「区域房价」大方框（按位置查所在统计区，`c.sa2`）、地图弹出框一行、页脚来源；去掉「以后会加的」卡片。`tools.js` 升到 `?v=7`。
- 2026-12-02（四）：找房页 ① 手机上按钮组放不下时按钮里的字换行（英文版犯罪率「No higher than the … average」、学校「Within 5 km」原来被截掉）；② 候选房源的检查改成查完一项就先显示一项（`runChecks` 的 `onEach`、内存里的 `partialChecks`），「符合 / 不符合」等全部查完才判断；③ `arcQuery` 每次最多等 10 秒，不行再试一次（第二次最多 15 秒）。原因：西澳 SLIP 的污染场地图层（Environment/MapServer/5，DWER-059）偶尔卡住约 20 秒后报错，其他 9 项都在 0.1–0.4 秒内回来，以前整张卡片要等它；不是整个政府网站坏了。
- 2026-12-02（三）：风水融入找房页：每个候选房源加「风水」大方框（后台查、结果存 `c.fengshui`）、「风水详情 →」打开风水页（`?hh=`）、地图「风水」图层和图例、按风水分排序；风水页调的朝向和建成年份经 `ge_p_fengshui_hh` 同步回找房页。地图罗盘线条改成深红（`FS.LUO_COLOR`）、更粗、不透明。`fengshui.js` 升到 v0.3（`?v=10`）。
- 2026-12-02（二）：地图大太极罗盘加「线条」开关：八宫线 / 二十四山线（默认）/ 加正中线。盘内画二十四山分界（虚线）和每山正中线（点线），向全城延伸的放射线也跟着加；选择存在 `st.luoLines`。`fengshui.js` 的 `mapLuopanSvg()` 多了 `lines` 参数，升到 `?v=9`。
- 2026-12-02：风水页检查修正：紫微命盘的庙旺利陷和禄权科忌标记原来显示成空白（页面读了 ziwei.js 里没有的字段）；`au_address.js` 的地址解析只在地址末尾认州名
  （原来 Victoria St、Queensland Rd、Tasmania Cres 会被当成州名把街名吃掉，"Western / South Australia" 全称也认不出），升到 `?v=4`；
  `reverse_hunt.js` 方位和坐向分数改成平滑封顶（原来硬截在 98，第 1 级一大片区并列 99 分）、排除机场区、伏吟反吟扣分改对 kinds 名（fy_ / fany_），升到 `?v=3`；
  第 1 级加说明（只按方位分组）、带入门牌时自动暂填的建成年份会提示用户改；英文版几处中文标点。
- 2026-12-01：风水页（`fengshui.html`）优化：新增 `assets/au_address.js`（直查澳洲六州官方门牌与单元号、地图点选反查地块红框，修好小地块多边形中心浮点精度问题）；地图坐向箭头尖端支持直接拖动、八方罗盘线随缩放自适应，加「反转 180°」按钮；新增 `assets/ziwei.js`（紫微斗数十二宫、十四主星、六吉四煞禄马、生年四化与田宅/阳宅合参），第 3 步升级为全家多人合参（本人 + 配偶 + 孩子等），结果总览加「通俗结论」白话速读框，分房建议标出每位家人适合住的卧室与读书书桌方位；`tools.js`、`fengshui.js` 升到 `?v=6`。
- 2026-11-30：加入风水页（`fengshui.html`）：八字 + 玄空飞星、梅花易数 + 峦头，南半球不对调 / 南北对调并排对比；新增 `assets/calendar.js`（节气、农历、八字），`assets/fengshui.js` 升到 v0.2（飞星、替卦、对调、梅花、OpenStreetMap 周边和 Open-Meteo 地形分析、综合评分）；顶部导航加「风水」，首页风水卡片上线（今天的农历、元运、流年、节气）；`tools.js` 升到 `?v=5`、`fengshui.js` 升到 `?v=4`。找房页的风水检查还没接上（`ready` 仍是 false）。
- 2026-11-27（深夜）：找房页加入昆州（QLD）：新增 `scripts/update_househunt_qld.rb`、`data/househunt/qld/`、自动任务第 ⑧ 步；页面加了 `parts` 组合图层和 `FeatureLite`（布里斯班要素）。
- 2026-11-27（夜）：找房页加入维州（VIC）：新增 `scripts/update_househunt_vic.rb`、`data/househunt/vic/`、自动任务第 ⑦ 步；切学区、ArcGIS 翻页等小工具移到 `househunt_lib.rb`；页面里按州区分的代码改用 `REGIONS` 里的设置；长查询改用 POST。
- 2026-11-27（晚）：找房页加入新州（NSW）：页面上方切换州；新增 `scripts/update_househunt_nsw.rb`、`scripts/househunt_lib.rb`（共用小工具）、`data/househunt/nsw/`、自动任务第 ⑥ 步。同一天西澳警察局把犯罪统计 Excel 换了格式（去掉了隐藏的 Data 页，改成每个地区一页、每行一个月），`update_househunt.rb` 的 `read_wapol_sheets` 已改成读新格式（数据到 2026 年 9 月）。
- 2026-11-27：自动任务改为某个数据源连续失败 3 天才报警（新增 `scripts/track_failures.rb`、`data/run_status.json`）；
  找房脚本里"边界 / 人口 / 犯罪统计有没有新版本"的检查连不上时先用现有数据，不算失败；`actions/checkout` 升到 v5。
- 2026-11-14（晚）：找房页加入犯罪率（按警区）和学校（距离、目标学校）、区域对比表、两个地图图层；
  `update_househunt.rb` 增加第 3–5 步和 4 个数据文件；另做了本地测试页 `states_test.html` 评估推广到其他州。当天已上传 GitHub（`states_test.html` 除外，只在本地）；4 个新数据文件由自动任务在 GitHub 上生成，运行成功。
