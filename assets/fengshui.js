// 风水模块（风水页面、找房页面和首页共用）。放置位置：仓库里的 assets/fengshui.js
//
// 内容：
//   · 罗盘基础：二十四山、后天八卦、磁偏角（世界地磁模型 WMM2025）、坐向（正向 / 兼向 / 空亡）、罗盘图
//   · 玄空飞星：元运、下卦 / 替卦起星、格局（旺山旺向、上山下水、双星、伏吟反吟、合十、三般卦）、流年飞星
//   · 南半球"南北对调"：罗盘读数按南北镜像（东西不变）重新起盘，九宫再镜像回实际方位，和不对调的结果并排对比
//   · 梅花易数：年月日时起卦、数字（门牌号）起卦；本卦、互卦、变卦，体用生克
//   · 峦头（周边环境）：OpenStreetMap 的路、水、周边设施 + Open-Meteo 的地形高程 →
//     路冲、反弓 / 环抱、临大路、铁路、河湖海、前后高低、青龙白虎、靠山、医院、墓地、殡仪馆、宗教场所、变电站、高压线等
//   · evaluate()：把以上合在一起，分"不对调""对调"两套给分（风水页面用；以后找房页面的 check() 也用它）
// 历法部分（节气、农历、八字）在 assets/calendar.js。
(function () {
  "use strict";

  // ---------- 后天八卦：方位、五行、洛书数；lines 是卦象从下到上（1 = 阳爻，0 = 阴爻） ----------
  // el = 五行序号（0 木 1 火 2 土 3 金 4 水，和 assets/calendar.js 一样）；image = 卦象（天、泽、火……）
  const TRIGRAMS = {
    kan:  { name: "坎", py: "Kan",  dir: "北",   element: "水", element_en: "Water", el: 4, image: "水", image_en: "Water",    number: 1, lines: [0, 1, 0] },
    gen:  { name: "艮", py: "Gen",  dir: "东北", element: "土", element_en: "Earth", el: 2, image: "山", image_en: "Mountain", number: 8, lines: [0, 0, 1] },
    zhen: { name: "震", py: "Zhen", dir: "东",   element: "木", element_en: "Wood",  el: 0, image: "雷", image_en: "Thunder",  number: 3, lines: [1, 0, 0] },
    xun:  { name: "巽", py: "Xun",  dir: "东南", element: "木", element_en: "Wood",  el: 0, image: "风", image_en: "Wind",     number: 4, lines: [0, 1, 1] },
    li:   { name: "离", py: "Li",   dir: "南",   element: "火", element_en: "Fire",  el: 1, image: "火", image_en: "Fire",     number: 9, lines: [1, 0, 1] },
    kun:  { name: "坤", py: "Kun",  dir: "西南", element: "土", element_en: "Earth", el: 2, image: "地", image_en: "Earth",    number: 2, lines: [0, 0, 0] },
    dui:  { name: "兑", py: "Dui",  dir: "西",   element: "金", element_en: "Metal", el: 3, image: "泽", image_en: "Lake",     number: 7, lines: [1, 1, 0] },
    qian: { name: "乾", py: "Qian", dir: "西北", element: "金", element_en: "Metal", el: 3, image: "天", image_en: "Heaven",   number: 6, lines: [1, 1, 1] }
  };
  const TRIGRAM_ORDER = ["kan", "gen", "zhen", "xun", "li", "kun", "dui", "qian"];   // 从北开始顺时针，每卦 45°

  // ---------- 二十四山：从子（正北）开始顺时针，每山 15°；center 是这一山正中的罗盘度数 ----------
  // kind：支 = 地支，干 = 天干，卦 = 四维卦（乾坤艮巽）；py = 拼音
  const MOUNTAIN_NAMES = "子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬";
  const MOUNTAIN_KIND  = "支干支卦支干支干支卦支干支干支卦支干支干支卦支干";
  const MOUNTAIN_PY = ["Zi", "Gui", "Chou", "Gen", "Yin", "Jia", "Mao", "Yi", "Chen", "Xun", "Si", "Bing",
                       "Wu", "Ding", "Wei", "Kun", "Shen", "Geng", "You", "Xin", "Xu", "Qian", "Hai", "Ren"];
  const MOUNTAINS = [...MOUNTAIN_NAMES].map((name, i) => ({
    index: i, name, py: MOUNTAIN_PY[i], kind: MOUNTAIN_KIND[i], center: i * 15,
    trigram: TRIGRAM_ORDER[Math.floor(((i * 15 + 22.5) % 360) / 45)]
  }));

  // 中英文（assets/i18n.js 没加载时只用中文）
  const en = !!(window.GEP && window.GEP.en);
  const T = (zh, eng) => (en ? eng : zh);
  const mName = m => (en ? m.py + " " + m.name : m.name);   // 英文网页：Bing 丙
  const ELEMENTS = ["木", "火", "土", "金", "水"], ELEMENTS_EN = ["Wood", "Fire", "Earth", "Metal", "Water"];
  const elName = e => T(ELEMENTS[e], ELEMENTS_EN[e]);
  const tName = k => (en ? TRIGRAMS[k].py + " " + TRIGRAMS[k].name : TRIGRAMS[k].name);

  const RAD = Math.PI / 180;
  const norm = d => ((d % 360) + 360) % 360;
  const DIR8 = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
  const DIR8_EN = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const DIR8_LONG_EN = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  const dirIndex = deg => Math.floor(norm(deg + 22.5) / 45);
  const dir8 = deg => (en ? DIR8_EN : DIR8)[dirIndex(deg)];
  const dirName = i => T(DIR8[i], DIR8_LONG_EN[i]);
  const mountainAt = deg => MOUNTAINS[Math.floor(norm(deg + 7.5) / 15)];

  // 正向 / 兼向 / 空亡（常见的说法；不同流派的度数不一样）
  const ZHENG_MAX = 3;     // 离本山正中 3° 以内 = 正向（用下卦）；超过 3° = 兼向（用替卦）
  const VOID_EDGE = 1.5;   // 离两山交界 1.5° 以内 = 空亡（交界在两卦之间 = 大空亡，同一卦里 = 小空亡）
  // marginToNext = 离最近一条分界（3° 正向 / 兼向、6° 兼向 / 空亡、7.5° 两山交界）还有几度；sensitivity = 量偏一点会不会换判断
  // （< 1.5° 高、< 2.5° 中、其余低）。手机罗盘常见误差 ±2–5°，"high" 时页面应提醒多量几次（2026-12-19 加）
  function lineInfo(deg) {
    const m = mountainAt(deg);
    const off = ((norm(deg) - m.center + 540) % 360) - 180;   // -7.5 … +7.5，正数 = 偏向顺时针下一山
    const nb = MOUNTAINS[(m.index + (off >= 0 ? 1 : 23)) % 24];
    const a = Math.abs(off), voidAt = 7.5 - VOID_EDGE;
    const margin = a <= ZHENG_MAX ? ZHENG_MAX - a : a < voidAt ? Math.min(a - ZHENG_MAX, voidAt - a) : Math.min(a - voidAt, 7.5 - a);
    const marginToNext = Math.round(Math.max(0, margin) * 100) / 100;
    const sensitivity = marginToNext < 1.5 ? "high" : marginToNext < 2.5 ? "medium" : "low";
    const extra = { offset: off, marginToNext, sensitivity };
    if (a <= ZHENG_MAX) return { kind: "正向", ...extra, text: T("正" + m.name, "centred on " + mName(m)) };
    if (7.5 - a <= VOID_EDGE) {
      const big = nb.trigram !== m.trigram;
      return { kind: big ? "大空亡" : "小空亡", ...extra, neighbor: nb,
               text: T(`${m.name}、${nb.name}交界（${big ? "大空亡，出卦" : "小空亡"}）`,
                       `on the line between ${mName(m)} and ${mName(nb)} (${big ? "major void line, between two trigrams" : "minor void line"})`) };
    }
    return { kind: "兼向", ...extra, neighbor: nb, text: T(`${m.name}兼${nb.name}`, `${mName(m)} leaning towards ${mName(nb)}`) };
  }

  // ---------- 磁偏角：世界地磁模型 WMM2025（2025–2029 年有效；NOAA / BGS 公开发布） ----------
  // 每行 [n, m, g, h, g 每年变化, h 每年变化]，单位 nT；原始文件 WMM2025.COF（2024-11-13）
  const WMM_EPOCH = 2025.0;
  const WMM_COEF = [
    [1,0,-29351.8,0.0,12.0,0.0], [1,1,-1410.8,4545.4,9.7,-21.5], [2,0,-2556.6,0.0,-11.6,0.0],
    [2,1,2951.1,-3133.6,-5.2,-27.7], [2,2,1649.3,-815.1,-8.0,-12.1], [3,0,1361.0,0.0,-1.3,0.0],
    [3,1,-2404.1,-56.6,-4.2,4.0], [3,2,1243.8,237.5,0.4,-0.3], [3,3,453.6,-549.5,-15.6,-4.1],
    [4,0,895.0,0.0,-1.6,0.0], [4,1,799.5,278.6,-2.4,-1.1], [4,2,55.7,-133.9,-6.0,4.1],
    [4,3,-281.1,212.0,5.6,1.6], [4,4,12.1,-375.6,-7.0,-4.4], [5,0,-233.2,0.0,0.6,0.0],
    [5,1,368.9,45.4,1.4,-0.5], [5,2,187.2,220.2,0.0,2.2], [5,3,-138.7,-122.9,0.6,0.4],
    [5,4,-142.0,43.0,2.2,1.7], [5,5,20.9,106.1,0.9,1.9], [6,0,64.4,0.0,-0.2,0.0],
    [6,1,63.8,-18.4,-0.4,0.3], [6,2,76.9,16.8,0.9,-1.6], [6,3,-115.7,48.8,1.2,-0.4],
    [6,4,-40.9,-59.8,-0.9,0.9], [6,5,14.9,10.9,0.3,0.7], [6,6,-60.7,72.7,0.9,0.9],
    [7,0,79.5,0.0,-0.0,0.0], [7,1,-77.0,-48.9,-0.1,0.6], [7,2,-8.8,-14.4,-0.1,0.5],
    [7,3,59.3,-1.0,0.5,-0.8], [7,4,15.8,23.4,-0.1,0.0], [7,5,2.5,-7.4,-0.8,-1.0],
    [7,6,-11.1,-25.1,-0.8,0.6], [7,7,14.2,-2.3,0.8,-0.2], [8,0,23.2,0.0,-0.1,0.0],
    [8,1,10.8,7.1,0.2,-0.2], [8,2,-17.5,-12.6,0.0,0.5], [8,3,2.0,11.4,0.5,-0.4],
    [8,4,-21.7,-9.7,-0.1,0.4], [8,5,16.9,12.7,0.3,-0.5], [8,6,15.0,0.7,0.2,-0.6],
    [8,7,-16.8,-5.2,-0.0,0.3], [8,8,0.9,3.9,0.2,0.2], [9,0,4.6,0.0,-0.0,0.0],
    [9,1,7.8,-24.8,-0.1,-0.3], [9,2,3.0,12.2,0.1,0.3], [9,3,-0.2,8.3,0.3,-0.3],
    [9,4,-2.5,-3.3,-0.3,0.3], [9,5,-13.1,-5.2,0.0,0.2], [9,6,2.4,7.2,0.3,-0.1],
    [9,7,8.6,-0.6,-0.1,-0.2], [9,8,-8.7,0.8,0.1,0.4], [9,9,-12.9,10.0,-0.1,0.1],
    [10,0,-1.3,0.0,0.1,0.0], [10,1,-6.4,3.3,0.0,0.0], [10,2,0.2,0.0,0.1,-0.0],
    [10,3,2.0,2.4,0.1,-0.2], [10,4,-1.0,5.3,-0.0,0.1], [10,5,-0.6,-9.1,-0.3,-0.1],
    [10,6,-0.9,0.4,0.0,0.1], [10,7,1.5,-4.2,-0.1,0.0], [10,8,0.9,-3.8,-0.1,-0.1],
    [10,9,-2.7,0.9,-0.0,0.2], [10,10,-3.9,-9.1,-0.0,-0.0], [11,0,2.9,0.0,0.0,0.0],
    [11,1,-1.5,0.0,-0.0,-0.0], [11,2,-2.5,2.9,0.0,0.1], [11,3,2.4,-0.6,0.0,-0.0],
    [11,4,-0.6,0.2,0.0,0.1], [11,5,-0.1,0.5,-0.1,-0.0], [11,6,-0.6,-0.3,0.0,-0.0],
    [11,7,-0.1,-1.2,-0.0,0.1], [11,8,1.1,-1.7,-0.1,-0.0], [11,9,-1.0,-2.9,-0.1,0.0],
    [11,10,-0.2,-1.8,-0.1,0.0], [11,11,2.6,-2.3,-0.1,0.0], [12,0,-2.0,0.0,0.0,0.0],
    [12,1,-0.2,-1.3,0.0,-0.0], [12,2,0.3,0.7,-0.0,0.0], [12,3,1.2,1.0,-0.0,-0.1],
    [12,4,-1.3,-1.4,-0.0,0.1], [12,5,0.6,-0.0,-0.0,-0.0], [12,6,0.6,0.6,0.1,-0.0],
    [12,7,0.5,-0.1,-0.0,-0.0], [12,8,-0.1,0.8,0.0,0.0], [12,9,-0.4,0.1,0.0,-0.0],
    [12,10,-0.2,-1.0,-0.1,-0.0], [12,11,-1.3,0.1,-0.0,0.0], [12,12,-0.7,0.2,-0.1,-0.1]
  ];
  const decimalYear = date => {
    const y = date.getUTCFullYear(), s = Date.UTC(y, 0, 1), e = Date.UTC(y + 1, 0, 1);
    return y + (date.getTime() - s) / (e - s);
  };
  // 返回某地某时的地磁三个分量（X 北、Y 东、Z 下，nT）和磁偏角 D（度，东偏为正）
  // 算法和 NOAA 官方 C 程序（MAG_PcupLow、MAG_Summation）一样，用 WMM2025 的官方测试值核对过
  // 核心计算：t = 十进制年份，只返回 X、Y、Z（nT）
  function geomagXYZ(t, lat, lng, heightKm) {
    const N = 12, size = (N + 1) * (N + 2) / 2, rad = Math.PI / 180;
    const dt = t - WMM_EPOCH;
    const g = new Float64Array(size), h = new Float64Array(size);
    for (const [n, m, gnm, hnm, gd, hd] of WMM_COEF) {
      const i = n * (n + 1) / 2 + m;
      g[i] = gnm + dt * gd; h[i] = hnm + dt * hd;
    }
    // 大地坐标（GPS 的经纬度）→ 地心球坐标
    const a = 6378.137, f = 1 / 298.257223563, e2 = f * (2 - f), re = 6371.2;
    const phi = lat * rad, lam = lng * rad, sp = Math.sin(phi), cp = Math.cos(phi);
    const rc = a / Math.sqrt(1 - e2 * sp * sp);
    const xp = (rc + heightKm) * cp, zp = (rc * (1 - e2) + heightKm) * sp;
    const r = Math.hypot(xp, zp), phig = Math.asin(zp / r);
    // 连带勒让德函数（先算高斯归一化，再换成施密特半归一化）
    const x = Math.sin(phig), z = Math.cos(phig);
    const P = new Float64Array(size), dP = new Float64Array(size), S = new Float64Array(size);
    P[0] = 1;
    for (let n = 1; n <= N; n++) for (let m = 0; m <= n; m++) {
      const i = n * (n + 1) / 2 + m;
      if (n === m) {
        const i1 = (n - 1) * n / 2 + m - 1;
        P[i] = z * P[i1]; dP[i] = z * dP[i1] + x * P[i1];
      } else if (n === 1 && m === 0) {
        P[i] = x * P[0]; dP[i] = x * dP[0] - z * P[0];
      } else {
        const i1 = (n - 2) * (n - 1) / 2 + m, i2 = (n - 1) * n / 2 + m;
        if (m > n - 2) { P[i] = x * P[i2]; dP[i] = x * dP[i2] - z * P[i2]; }
        else {
          const k = ((n - 1) * (n - 1) - m * m) / ((2 * n - 1) * (2 * n - 3));
          P[i] = x * P[i2] - k * P[i1]; dP[i] = x * dP[i2] - z * P[i2] - k * dP[i1];
        }
      }
    }
    S[0] = 1;
    for (let n = 1; n <= N; n++) {
      const i = n * (n + 1) / 2;
      S[i] = S[(n - 1) * n / 2] * (2 * n - 1) / n;
      for (let m = 1; m <= n; m++) S[i + m] = S[i + m - 1] * Math.sqrt(((n - m + 1) * (m === 1 ? 2 : 1)) / (n + m));
    }
    for (let i = 1; i < size; i++) { P[i] *= S[i]; dP[i] = -dP[i] * S[i]; }
    // 求和
    let bx = 0, by = 0, bz = 0;
    for (let n = 1; n <= N; n++) {
      const rr = Math.pow(re / r, n + 2);
      for (let m = 0; m <= n; m++) {
        const i = n * (n + 1) / 2 + m, cm = Math.cos(m * lam), sm = Math.sin(m * lam);
        const gc = g[i] * cm + h[i] * sm;
        bz -= rr * gc * (n + 1) * P[i];
        by += rr * (g[i] * sm - h[i] * cm) * m * P[i];
        bx -= rr * gc * dP[i];
      }
    }
    by /= Math.cos(phig);
    // 转回大地坐标
    const psi = phig - phi;
    const X = bx * Math.cos(psi) - bz * Math.sin(psi), Z = bx * Math.sin(psi) + bz * Math.cos(psi), Y = by;
    return { X, Y, Z };
  }
  const toDecYear = date => (typeof date === "number" ? date : decimalYear(date || new Date()));
  // 返回 X、Y、Z、D（磁偏角）、I（磁倾角）、H（水平强度 nT）、F（总强度 nT）、dDeclPerYear（磁偏角每年变化，度/年）、
  // compassReliable（H ≥ 5000 nT 且 |I| < 82°：指南针读数可信；靠近磁极时水平分量太弱，罗盘会乱转）
  function geomag(lat, lng, date = new Date(), heightKm = 0) {
    const t = toDecYear(date);
    const { X, Y, Z } = geomagXYZ(t, lat, lng, heightKm);
    const H = Math.hypot(X, Y), F = Math.hypot(X, Y, Z);
    const D = Math.atan2(Y, X) / RAD, I = Math.atan2(Z, H) / RAD;
    const nx = geomagXYZ(t + 1, lat, lng, heightKm);
    const dRaw = ((Math.atan2(nx.Y, nx.X) / RAD - D + 540) % 360) - 180;
    return { X, Y, Z, H, F, D, I, dDeclPerYear: Math.round(dRaw * 1000) / 1000, dDeclPerYearRaw: dRaw,
             compassReliable: H >= 5000 && Math.abs(I) < 82, year: t,
             valid: t >= WMM_EPOCH && t < WMM_EPOCH + 5 };
  }
  // 只要磁偏角时不算年变化（找房页、反向选房一次要算几百个区）
  const declination = (lat, lng, date) => { const g = geomagXYZ(toDecYear(date), lat, lng, 0); return Math.atan2(g.Y, g.X) / RAD; };

  // ---------- 坐向：房子正面朝向的地图方位角（真北 = 0°，顺时针）→ 罗盘上的坐向 ----------
  function compass(trueDeg, lat, lng, date = new Date()) {
    const decl = declination(lat, lng, date);
    const mag = norm(trueDeg - decl);   // 罗盘读数 = 真方位 − 磁偏角
    const facing = mountainAt(mag), sitting = mountainAt(mag + 180);
    return { trueDeg: norm(trueDeg), declination: decl, magnetic: mag, facing, sitting,
             facingDir: dir8(mag), sittingDir: dir8(mag + 180),
             label: T(`坐${sitting.name}向${facing.name}`, `sitting ${mName(sitting)}, facing ${mName(facing)}`), line: lineInfo(mag) };
  }

  // 两点之间的方位角（从 a 看 b，真北 = 0°，顺时针），点是 [经度, 纬度]
  function bearing(a, b) {
    const r = Math.PI / 180, [l1, p1] = [a[0] * r, a[1] * r], [l2, p2] = [b[0] * r, b[1] * r];
    const y = Math.sin(l2 - l1) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(l2 - l1);
    return norm(Math.atan2(y, x) / r);
  }

  // ---------- 罗盘图（SVG）：外圈二十四山、中圈八卦、内圈八方；facing = 罗盘读数时标出坐和向 ----------
  // 上方是北（和地图一样）。颜色用页面的 CSS 变量，深色模式自动跟着变。
  // decl（可选，磁偏角，东偏为正）：罗盘是磁北朝上；不为 0 时加一条虚线标出真北（在罗盘上 −decl 的位置）和一行小字
  function luopanSvg({ size = 160, facing = null, decl = null, title = T("罗盘：二十四山、八卦、八方", "Compass: 24 mountains, eight trigrams, eight directions") } = {}) {
    const C = 100, R0 = 97, R1 = 75, R2 = 51, R3 = 30;
    const showDecl = decl != null && isFinite(decl) && Math.abs(decl) >= 0.05;
    const pt = (deg, r) => [C + r * Math.sin(deg * Math.PI / 180), C - r * Math.cos(deg * Math.PI / 180)];
    const f = v => v.toFixed(2);
    const line = (deg, r1, r2, style) => { const [x1, y1] = pt(deg, r1), [x2, y2] = pt(deg, r2); return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" style="${style}"/>`; };
    const sector = (from, to, r1, r2, style) => {
      const [a, b] = [pt(from, r2), pt(to, r2)], [c, d] = [pt(to, r1), pt(from, r1)];
      return `<path d="M${f(a[0])} ${f(a[1])}A${r2} ${r2} 0 0 1 ${f(b[0])} ${f(b[1])}L${f(c[0])} ${f(c[1])}A${r1} ${r1} 0 0 0 ${f(d[0])} ${f(d[1])}Z" style="${style}"/>`;
    };
    const thin = "stroke:var(--grid);stroke-width:1", ring = "fill:none;stroke:var(--axis);stroke-width:1";
    // 有磁偏角说明时四周多留 14 单位放真北标记和小字（图的实际大小不变）
    const vb = showDecl ? "-14 -14 228 228" : "0 0 200 200";
    let s = `<svg class="luopan" viewBox="${vb}" width="${size}" height="${size}" role="img" aria-label="${title}">`;
    s += `<circle cx="${C}" cy="${C}" r="${R0}" style="fill:var(--surface);stroke:var(--axis);stroke-width:1.4"/>`;
    if (facing != null) {
      const fm = mountainAt(facing), sm = mountainAt(facing + 180);
      s += sector(fm.center - 7.5, fm.center + 7.5, R1, R0, "fill:var(--c-red-bg)");
      // 坐方：跟着页面文字颜色走（深色模式也看得清），不再写死暖灰
      s += sector(sm.center - 7.5, sm.center + 7.5, R1, R0, "fill:var(--ink-2, currentColor);fill-opacity:0.13");
    }
    for (const r of [R1, R2, R3]) s += `<circle cx="${C}" cy="${C}" r="${r}" style="${ring}"/>`;
    for (let i = 0; i < 24; i++) s += line(i * 15 + 7.5, R1, R0, thin);
    for (let i = 0; i < 8; i++) s += line(i * 45 + 22.5, R2, R1, thin);
    // 二十四山
    for (const m of MOUNTAINS) {
      const [x, y] = pt(m.center, (R0 + R1) / 2);
      const color = m.kind === "卦" ? "var(--c-red)" : m.kind === "支" ? "var(--ink)" : "var(--ink-2)";
      s += `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" style="fill:${color};font-size:12.5px;font-weight:${m.kind === "干" ? 500 : 650}">${m.name}</text>`;
    }
    // 八卦（卦象：下面一爻朝向圆心）
    TRIGRAM_ORDER.forEach((key, i) => {
      const t = TRIGRAMS[key], w = 15, gap = 3.6, rm = (R1 + R2) / 2;
      let g = `<g transform="rotate(${i * 45} ${C} ${C})">`;
      t.lines.forEach((yang, j) => {
        const y = C - (rm - 4.6 + j * 4.6) - 1.2;
        g += yang ? `<rect x="${C - w / 2}" y="${f(y)}" width="${w}" height="2.4" rx="0.6" style="fill:var(--ink-2)"/>`
          : `<rect x="${C - w / 2}" y="${f(y)}" width="${(w - gap) / 2}" height="2.4" rx="0.6" style="fill:var(--ink-2)"/>` +
            `<rect x="${C + gap / 2}" y="${f(y)}" width="${(w - gap) / 2}" height="2.4" rx="0.6" style="fill:var(--ink-2)"/>`;
      });
      s += g + "</g>";
    });
    // 八方（英文网页显示 N、NE……）
    (en ? DIR8_EN : DIR8).forEach((d, i) => {
      const [x, y] = pt(i * 45, (R2 + R3) / 2 + 0.5);
      s += `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" style="fill:${i === 0 ? "var(--c-red)" : "var(--muted)"};font-size:${d.length > 1 ? 8.5 : 10}px;font-weight:600">${d}</text>`;
    });
    // 中心：指南针（红色一头指北）；有坐向时画一条指向"向"的线
    if (facing != null) {
      const [x1, y1] = pt(facing, R3 + 2), [x2, y2] = pt(facing, R0 - 2), [hx, hy] = pt(facing, R0 + 1);
      const [lx, ly] = pt(facing - 5, R0 - 10), [rx, ry] = pt(facing + 5, R0 - 10);
      s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" style="stroke:var(--c-red);stroke-width:2"/>`;
      s += `<path d="M${f(hx)} ${f(hy)}L${f(lx)} ${f(ly)}L${f(rx)} ${f(ry)}Z" style="fill:var(--c-red)"/>`;
    }
    // 真北标记（虚线）：罗盘读数 = 真方位 − 磁偏角，所以真北在罗盘上的 −decl 处；红色指针是磁北
    if (showDecl) {
      const tn = -decl;
      const [x1, y1] = pt(tn, R3 - 2), [x2, y2] = pt(tn, R0 + 9);
      const [ax, ay] = pt(tn, R0 + 12), [bx, by] = pt(tn - 2.6, R0 + 5), [cx2, cy2] = pt(tn + 2.6, R0 + 5);
      s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" style="stroke:var(--muted);stroke-width:1.1;stroke-dasharray:3 2.5"/>`;
      s += `<path d="M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}L${f(cx2)} ${f(cy2)}Z" style="fill:none;stroke:var(--muted);stroke-width:1"/>`;
      const dAbs = Math.abs(decl).toFixed(1), east = decl > 0;
      const lbl = T(`磁偏角 ${dAbs}° ${east ? "东" : "西"} · 虚线 = 真北`, `Decl. ${dAbs}°${east ? "E" : "W"} · dashed = true N`);
      s += `<text x="-11" y="209" text-anchor="start" dominant-baseline="central" style="fill:var(--muted);font-size:8.5px;font-weight:600">${lbl}</text>`;
    }
    s += `<path d="M${C} ${C - 22}L${C + 4.6} ${C}L${C - 4.6} ${C}Z" style="fill:var(--c-red)"/>`;
    s += `<path d="M${C} ${C + 22}L${C + 4.6} ${C}L${C - 4.6} ${C}Z" style="fill:var(--axis)"/>`;
    s += `<circle cx="${C}" cy="${C}" r="3" style="fill:var(--surface);stroke:var(--ink-2);stroke-width:1.2"/>`;
    return s + "</svg>";
  }

  const LUO_COLOR = "#a3160d";   // 地图罗盘的深红色（航拍图上也看得清）
  // ---------- 地图叠图专用：全透明红线二十四山大太极罗盘（无任何白底遮挡，0°–350° 刻度 + 二十四山 + 八宫分界线） ----------
  // rotate = 相对地图正北顺时针旋转的度数（选磁北罗盘时传入当地磁偏角 decl，选真北时传 0）
  // lines = 盘内的放射线："palace" 只画八宫分界；"mountain" 再加二十四山分界（虚线）；"center" 再加每山正中线（点线）
  // halo（默认开）：红线底下先画两层很淡的衬边（一层深色、一层白色），压在深色海面、树林航拍图上也看得清；halo: false 时和以前一样
  function mapLuopanSvg({ size = 320, rotate = 0, opacity = 0.92, lines = "mountain", halo = true } = {}) {
    const C = 200, R_OUT = 176, R_M_OUT = 165, R_M_IN = 132;
    const pt = (deg, r) => [C + r * Math.sin(deg * RAD), C - r * Math.cos(deg * RAD)];
    const f = v => v.toFixed(2);
    const KAI = "font-family:'STKaiti','Kaiti SC','Songti SC','Noto Serif CJK SC',serif;";
    // 画一层：col = 颜色，dw = 线宽加多少（衬边层 > 0），isHalo = 衬边层（字只描边、不画 1° 小刻度）
    const layer = (col, dw, isHalo) => {
      const ln = (x1, y1, x2, y2, w, extra = "") =>
        `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" style="stroke:${col};stroke-width:${f(w + dw)}${isHalo ? ";stroke-linecap:round" : ""}${extra}"/>`;
      const txtStyle = base => isHalo ? `${base}fill:none;stroke:${col};stroke-width:${f(dw * 1.1 + 0.6)};stroke-linejoin:round` : `${base}fill:${col}`;
      let s = "";
      for (const [r, w] of [[R_OUT, 1.35], [R_M_OUT, 1.25], [R_M_IN, 1.25]]) {
        s += `<circle cx="${C}" cy="${C}" r="${r}" style="fill:none;stroke:${col};stroke-width:${f(w + dw)}"/>`;
      }
      // 0°–359° 刻度与每 10° 度数标尺（全透明无白底）
      for (let d = 0; d < 360; d++) {
        const is10 = d % 10 === 0, is5 = d % 5 === 0;
        if (isHalo && !is5) continue;
        const r2 = is10 ? R_OUT : is5 ? R_M_OUT + 8 : R_M_OUT + 5;
        const [x1, y1] = pt(d, R_M_OUT), [x2, y2] = pt(d, r2);
        s += ln(x1, y1, x2, y2, is10 ? 1.3 : is5 ? 0.9 : 0.55);
        if (is10) {
          s += `<text x="${C}" y="${C - 187}" text-anchor="middle" dominant-baseline="central" transform="rotate(${d} ${C} ${C})" style="${txtStyle("font-size:11px;font-weight:700;")}">${d}</text>`;
        }
      }
      // 二十四山分格线与汉字（顺着圆周放射排布，全透明红字，底下区名一目了然）
      for (let i = 0; i < 24; i++) {
        const [x1, y1] = pt(i * 15 + 7.5, R_M_IN), [x2, y2] = pt(i * 15 + 7.5, R_M_OUT);
        s += ln(x1, y1, x2, y2, 1.1);
      }
      const rm = (R_M_OUT + R_M_IN) / 2;
      for (const m of MOUNTAINS) {
        s += `<text x="${C}" y="${f(C - rm)}" text-anchor="middle" dominant-baseline="central" transform="rotate(${m.center} ${C} ${C})" style="${txtStyle(KAI + "font-size:20px;font-weight:700;")}">${m.name}</text>`;
      }
      // 二十四山分界线（虚线，从圆心附近直通二十四山内圈；和八宫分界重合的三条留给下面的实线）
      if (lines === "mountain" || lines === "center") {
        for (let i = 0; i < 24; i++) {
          if (i % 3 === 1) continue;
          const [x1, y1] = pt(i * 15 + 7.5, 10), [x2, y2] = pt(i * 15 + 7.5, R_M_IN);
          s += ln(x1, y1, x2, y2, 1.15, ";stroke-dasharray:5 3");
        }
      }
      // 每山正中线（点线，例如午 180°、丙 165°、丁 195°），看"正向 / 兼向"用
      if (lines === "center") {
        for (let i = 0; i < 24; i++) {
          const [x1, y1] = pt(i * 15, 10), [x2, y2] = pt(i * 15, R_M_IN);
          s += ln(x1, y1, x2, y2, 1.05, ";stroke-dasharray:1.4 3");
        }
      }
      // 八宫内放射分界线（实线，从圆心直通二十四山内圈）
      for (let i = 0; i < 8; i++) {
        const [x2, y2] = pt(i * 45 + 22.5, R_M_IN);
        s += ln(C, C, x2, y2, 1.5);
      }
      // 正北 0° 醒目小三角与圆心十字准星
      const tri = `M${C} ${C - R_OUT - 3}L${C - 4} ${C - R_OUT + 4}L${C + 4} ${C - R_OUT + 4}Z`;
      s += isHalo ? `<path d="${tri}" style="fill:none;stroke:${col};stroke-width:${f(dw)};stroke-linejoin:round"/>` : `<path d="${tri}" style="fill:${col}"/>`;
      s += isHalo ? `<circle cx="${C}" cy="${C}" r="3.6" style="fill:none;stroke:${col};stroke-width:${f(dw)}"/>` : `<circle cx="${C}" cy="${C}" r="3.6" style="fill:${col}"/>`;
      return s;
    };
    let s = `<svg class="map-luopan" viewBox="0 0 400 400" width="${size}" height="${size}" style="opacity:${f(opacity)}" aria-hidden="true"><g transform="rotate(${f(rotate)} ${C} ${C})">`;
    if (halo) s += `<g class="luo-halo">${layer("rgba(0,0,0,0.24)", 3, true)}${layer("rgba(255,255,255,0.58)", 1.7, true)}</g>`;
    s += layer(LUO_COLOR, 0, false);
    return s + "</g></svg>";
  }

  // ============================================================
  //  玄空飞星
  // ============================================================
  // 洛书九宫：八方序号（0 = 北，顺时针）↔ 宫位数（坎 1、坤 2、震 3、巽 4、中 5、乾 6、兑 7、艮 8、离 9）
  const DIR_PALACE = [1, 8, 3, 4, 9, 2, 7, 6];
  const PALACE_DIR = [null, 0, 5, 2, 3, null, 7, 6, 1, 4];
  const PALACE_TRIGRAM = [null, "kan", "kun", "zhen", "xun", null, "qian", "dui", "gen", "li"];
  // 飞星路线（洛书轨迹）：中 → 乾 → 兑 → 艮 → 离 → 坎 → 坤 → 震 → 巽
  const FLY = [5, 6, 7, 8, 9, 1, 2, 3, 4];
  // 某颗星入中宫，顺飞（forward）或逆飞，返回各宫的星（下标 = 宫位数 1–9）
  function flyStars(center, forward) {
    const s = new Array(10).fill(0);
    FLY.forEach((pal, i) => { s[pal] = (((center - 1 + (forward ? i : -i)) % 9) + 9) % 9 + 1; });
    return s;
  }
  const palaceOf = m => DIR_PALACE[dirIndex(m.center)];
  // 三元龙：每宫三山，顺时针第一个是地元、中间天元、最后人元（0 / 1 / 2）
  const yuanOf = m => Math.round((((m.center - dirIndex(m.center) * 45 + 540) % 360) - 180) / 15) + 1;
  // 二十四山阴阳（玄空用）：四正宫（坎震离兑）地元阳、天人元阴；四隅宫（乾坤艮巽）地元阴、天人元阳
  const isYang = m => ([1, 3, 7, 9].includes(palaceOf(m)) ? yuanOf(m) === 0 : yuanOf(m) !== 0);
  const mountainIn = (p, y) => mountainAt(PALACE_DIR[p] * 45 + (y - 1) * 15);
  // 替卦（起星诀）：子癸甲申贪狼一；壬卯乙未坤巨门二；乾亥辰巽巳戌武曲六；酉辛丑艮丙破军七；寅午庚丁右弼九
  const TI = { 子: 1, 癸: 1, 甲: 1, 申: 1, 壬: 2, 卯: 2, 乙: 2, 未: 2, 坤: 2, 乾: 6, 亥: 6, 辰: 6, 巽: 6, 巳: 6, 戌: 6,
               酉: 7, 辛: 7, 丑: 7, 艮: 7, 丙: 7, 寅: 9, 午: 9, 庚: 9, 丁: 9 };

  // 三元九运：1864 年起每 20 年一运（以立春为界）。九运 = 2024–2043
  const period = year => ((Math.floor((year - 1864) / 20) % 9) + 9) % 9 + 1;
  const periodStart = year => year - ((((year - 1864) % 20) + 20) % 20);
  const PERIOD_CN = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const periodName = p => T(PERIOD_CN[p] + "运", "Period " + p);

  // 起盘：mag = 房子"向"的罗盘读数（磁北）；per = 元运；replace："auto"（兼向超过 3° 用替卦）、true、false
  function chart(mag, per, { replace = "auto" } = {}) {
    const face = mountainAt(mag), sit = mountainAt(mag + 180), line = lineInfo(mag);
    const useTi = replace === true || (replace === "auto" && line.kind !== "正向");
    const base = flyStars(per, true);
    const make = m => {
      const from = base[palaceOf(m)];
      let center = from, forward, ref = null;
      // 五黄到山 / 到向：以坐山 / 向首本身的阴阳定顺逆（不替）
      if (from === 5) forward = isYang(m);
      else { ref = mountainIn(from, yuanOf(m)); forward = isYang(ref); if (useTi) center = TI[ref.name]; }
      return { from, center, forward, ref, stars: flyStars(center, forward) };
    };
    const mt = make(sit), fc = make(face);
    const sp = palaceOf(sit), fp = palaceOf(face);
    const palaces = [null];
    for (let p = 1; p <= 9; p++) palaces.push({ palace: p, base: base[p], mtn: mt.stars[p], fac: fc.stars[p] });
    const kinds = [];
    if (mt.stars[sp] === per && fc.stars[fp] === per) kinds.push("wsw");          // 旺山旺向
    else if (mt.stars[fp] === per && fc.stars[sp] === per) kinds.push("ssxs");    // 上山下水
    else if (mt.stars[fp] === per && fc.stars[fp] === per) kinds.push("sxdx");    // 双星到向
    else if (mt.stars[sp] === per && fc.stars[sp] === per) kinds.push("sxdz");    // 双星到坐
    if (mt.center === 5) kinds.push(mt.forward ? "fy_m" : "fany_m");               // 山星伏吟 / 反吟
    if (fc.center === 5) kinds.push(fc.forward ? "fy_f" : "fany_f");               // 向星伏吟 / 反吟
    const all = f => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(f);
    if (all(p => base[p] + mt.stars[p] === 10)) kinds.push("hs_m");               // 山星与运星合十
    if (all(p => base[p] + fc.stars[p] === 10)) kinds.push("hs_f");               // 向星与运星合十
    const fumu = p => { const a = palaces[p]; return (a.base - 1) % 3 === (a.mtn - 1) % 3 && (a.mtn - 1) % 3 === (a.fac - 1) % 3; };
    const lianzhu = p => { const a = palaces[p], v = [a.base, a.mtn, a.fac]; return [0, 1, 2, 3, 4, 5, 6, 7, 8].some(x => [x, x + 1, x + 2].every(k => v.includes(k % 9 + 1))); };
    if (all(fumu)) kinds.push("sbg_fm");                                           // 父母三般卦
    else if (all(lianzhu)) kinds.push("sbg_lz");                                   // 连珠三般卦
    return { period: per, mag, face, sit, line, replaced: useTi, mountain: mt, facing: fc, sitPalace: sp, facePalace: fp, palaces, kinds };
  }
  const KIND_INFO = {
    wsw:    [10, "旺山旺向：当运旺星到坐山、到向首，人丁、财运两旺", "Prosperous mountain and facing: the period's star sits at both the back and the front — good for health and wealth"],
    ssxs:   [-10, "上山下水：旺山星跑到向首、旺向星跑到坐山，人丁财运都受影响（要靠峦头补救：前面有山、后面有水）",
             "Reversed stars: the period's stars are swapped between front and back — hurts health and wealth unless hills in front and water behind fix it"],
    sxdx:   [4, "双星到向：两颗旺星都在向首，利财；最好前面有水、远处有山", "Double stars at the front: good for wealth, best with water in front and distant hills beyond"],
    sxdz:   [2, "双星到坐：两颗旺星都在坐山，利人丁健康；最好后面有山、山后有水", "Double stars at the back: good for health and family, best with a hill behind and water beyond it"],
    fy_m:   [-5, "山星伏吟：山星和原来宫位一样，主人丁、健康不顺", "Mountain stars 'hidden chant': stars sit in their home palaces — unsettled health"],
    fany_m: [-5, "山星反吟：山星落在相对的宫位，主人丁、健康不顺", "Mountain stars 'reverse chant': stars sit in their opposite palaces — unsettled health"],
    fy_f:   [-5, "向星伏吟：向星和原来宫位一样，主财运反复", "Facing stars 'hidden chant': unsettled money"],
    fany_f: [-5, "向星反吟：向星落在相对的宫位，主财运反复", "Facing stars 'reverse chant': unsettled money"],
    hs_m:   [5, "山星合十：九宫山星与运星都相加为十，气运相通，利人丁", "Mountain stars sum to ten with the base stars: smooth flow, good for health"],
    hs_f:   [5, "向星合十：九宫向星与运星都相加为十，气运相通，利财", "Facing stars sum to ten with the base stars: smooth flow, good for wealth"],
    sbg_fm: [5, "父母三般卦：九宫都是 1-4-7 / 2-5-8 / 3-6-9，三元气通", "Parent string: every palace holds 1-4-7, 2-5-8 or 3-6-9"],
    sbg_lz: [5, "连珠三般卦：九宫的三颗星都是连续的数，气运连贯", "Pearl string: every palace holds three consecutive numbers"]
  };
  const kindText = k => T(KIND_INFO[k][1], KIND_INFO[k][2]);

  // 九星：名字、五行、旺时 / 衰时的意思
  const STARS = [null,
    ["一白", "贪狼", 4, "名声、事业、人缘", "肾、耳、漂泊不定", "1 White", "fame, career, relationships", "kidneys, ears, restlessness"],
    ["二黑", "巨门", 2, "置业、田宅", "病符：疾病", "2 Black", "property", "illness"],
    ["三碧", "禄存", 0, "进取、开拓", "是非、官非、争吵", "3 Jade", "drive and growth", "quarrels and lawsuits"],
    ["四绿", "文曲", 0, "文昌：读书、考试", "桃花是非、肝胆", "4 Green", "study and exams", "scandal, liver"],
    ["五黄", "廉贞", 2, "（只在五运当旺）", "五黄煞：灾病、意外，宜静不宜动", "5 Yellow", "(good only in period 5)", "misfortune, illness, accidents; keep it quiet"],
    ["六白", "武曲", 3, "权力、偏财、贵人", "孤寡、头部", "6 White", "authority, windfalls, helpers", "loneliness, head"],
    ["七赤", "破军", 3, "口才、进财", "盗劫、口舌、破财", "7 Red", "eloquence, income", "theft, arguments, losses"],
    ["八白", "左辅", 2, "财富、置业", "筋骨、小孩", "8 White", "wealth, property", "bones, children"],
    ["九紫", "右弼", 1, "喜庆、名气、当运", "火灾、眼疾、心血管", "9 Purple", "celebrations, fame", "fire, eyes, heart"]
  ];
  const starName = n => T(STARS[n][0], STARS[n][5]);
  const starEl = n => STARS[n][2];
  // 星在当运的状态：旺（当令）、生（未来一二运）、退（上一运）、衰、死、煞（五黄）
  function starState(s, per) {
    if (s === 5 && per !== 5) return "sha";
    const d = (s - per + 9) % 9;
    return d === 0 ? "wang" : d === 1 ? "sheng" : d === 2 ? "jin" : d === 8 ? "tui" : d === 7 ? "shuai" : "si";
  }
  const STATE = {
    wang:  { pts: 3,  zh: "旺", en: "prosperous", long: "当令旺星", long_en: "the period's prosperous star" },
    sheng: { pts: 2,  zh: "生", en: "growing",    long: "生气（下一运）", long_en: "growing (next period)" },
    jin:   { pts: 1,  zh: "进", en: "approaching", long: "进气（再下一运）", long_en: "approaching (period after next)" },
    tui:   { pts: 0,  zh: "退", en: "retreating", long: "退气（上一运）", long_en: "retreating (last period)" },
    shuai: { pts: -1, zh: "衰", en: "declining",  long: "衰气", long_en: "declining" },
    si:    { pts: -2, zh: "死", en: "dead",       long: "死气", long_en: "dead" },
    sha:   { pts: -3, zh: "煞", en: "harmful",    long: "五黄煞", long_en: "the harmful 5 Yellow" }
  };
  const goodState = s => s === "wang" || s === "sheng" || s === "jin";
  const badState = s => s === "shuai" || s === "si" || s === "sha";
  const stateText = s => T(STATE[s].zh, STATE[s].en);
  // 山向星组合（不分先后）：[吉凶 1 / 0 / -1 / -2, 中文, English]
  const COMBOS = {
    "1-4": [1, "文昌：利读书、考试、文职（也主桃花）", "scholar pair: study, exams, office work (also romance)"],
    "1-6": [1, "金水相生：利官运、贵人", "Metal feeds Water: career and helpful people"],
    "1-3": [1, "水生木：利名声、进取", "Water feeds Wood: reputation and drive"],
    "6-8": [1, "土生金：富贵、财运", "Earth feeds Metal: wealth and status"],
    "8-9": [1, "火生土：喜庆、置业", "Fire feeds Earth: celebrations and property"],
    "3-9": [1, "木火通明：聪明、名气", "Wood lights Fire: brightness and fame"],
    "4-9": [1, "木火通明：文名、才华", "Wood lights Fire: talent and recognition"],
    "1-8": [0, "土克水：8 旺时利财，但不利肾、中男", "Earth controls Water: money while 8 is strong, hard on the kidneys"],
    "2-8": [0, "土土比和：利田宅", "Earth with Earth: property"],
    "1-9": [0, "水火：调和则既济，不调则夫妻不和", "Water and Fire: harmony if balanced, friction if not"],
    "2-9": [0, "火生二黑：利田宅，也加重病符", "Fire feeds 2: property, but strengthens illness too"],
    "7-8": [0, "土生金：小财", "Earth feeds Metal: modest money"],
    "2-5": [-2, "病符遇五黄：最忌，防疾病、灾祸", "illness star meets 5 Yellow: the worst pair — illness and mishaps"],
    "5-9": [-2, "火生五黄：防火灾、急病", "Fire feeds 5 Yellow: fire and sudden illness"],
    "5-5": [-2, "五黄重叠：最忌动土", "double 5 Yellow: avoid renovating here"],
    "2-3": [-1, "斗牛煞：口舌、官非", "'bull fight': quarrels and lawsuits"],
    "3-7": [-1, "穿心煞：防盗劫、受伤", "'piercing heart': theft and injury"],
    "6-7": [-1, "交剑煞：争斗、刀伤", "'crossed swords': fights and cuts"],
    "7-9": [-1, "回禄之灾：防火", "fire hazard"],
    "6-9": [-1, "火烧天门：不利长辈、头部", "'fire at Heaven's Gate': hard on elders"],
    "4-6": [-1, "金克木：不利长女", "Metal cuts Wood: hard on the eldest daughter"],
    "4-7": [-1, "金克木：口舌、桃花是非", "Metal cuts Wood: gossip and romantic trouble"],
    "1-2": [-1, "土克水：夫妻不和、肾", "Earth blocks Water: marriage friction, kidneys"],
    "2-2": [-1, "二黑重叠：防病", "double illness star"]
  };
  function combo(a, b) {
    const k = Math.min(a, b) + "-" + Math.max(a, b), c = COMBOS[k];
    if (c) return { score: c[0], text: T(c[1], c[2]) };
    if (a === 5 || b === 5) return { score: -1, text: T("五黄同宫：宜静，忌动土", "with the 5 Yellow: keep it quiet, avoid renovating") };
    return null;
  }

  // 流年飞星：2026 丙午年一白入中，每年退一（以立春换年）
  const annualCenter = year => 1 + (((2026 - year) % 9) + 9) % 9;
  function fsYear(ms = Date.now()) {   // 风水上的年份：立春以前算上一年
    const y = new Date(ms).getUTCFullYear(), C = window.GEPCal;
    const lichun = C ? C.termMs(y, 315) : Date.UTC(y, 1, 3, 20);
    return ms < lichun ? y - 1 : y;
  }
  // 现在的元运（2024 年立春起是九运）。玄空的主流做法：盘按房子建成（或大修）那一运起，
  // 星的旺衰、零神正神按现在的元运看（2026-12-07 起；以前也按建成那一运看，八运的旧房子被看得太好）
  const nowPeriod = (ms = Date.now()) => period(fsYear(ms));
  // 只看当运旺星落在哪里的四种格局：过了运就不再算分（伏吟反吟、合十、三般卦是盘本身的结构，照算）
  const PERIOD_KINDS = ["wsw", "ssxs", "sxdx", "sxdz"];
  // 格局的简称；旧盘（建成那一运不是现在的元运）写成「八运的旺山旺向（已过运）」
  function kindShort(ch, nowPer) {
    const k = ch.kinds.find(x => PERIOD_KINDS.includes(x)), old = nowPer != null && ch.period !== nowPer;
    if (!k) return old ? T(`${periodName(ch.period)}的旺星不到山向`, `${periodName(ch.period)} star at neither front nor back`)
                       : T("旺星不到山向", "period star at neither front nor back");
    const name = kindText(k).split(/[：:]/)[0];
    return old ? T(`${periodName(ch.period)}的${name}（已过运）`, `${periodName(ch.period)} ${name.charAt(0).toLowerCase() + name.slice(1)} (period passed)`) : name;
  }

  // 南半球"南北对调"：罗盘读数按南北镜像（东西不变）
  const flipDeg = deg => norm(180 - deg);
  const mirrorDir = i => (12 - i) % 8;
  // 一个盘在"实际方位"（0 = 北）上的样子；flip = true 时实际的北用盘里的南（离宫），依此类推
  function view(ch, flip, annual) {
    const an = annual ? flyStars(annual, true) : null;
    const dirs = [];
    for (let i = 0; i < 8; i++) {
      const p = DIR_PALACE[flip ? mirrorDir(i) : i];
      dirs.push({ dir: i, palace: p, trigram: PALACE_TRIGRAM[p], ...ch.palaces[p], annual: an ? an[p] : null,
                  isSit: p === ch.sitPalace, isFace: p === ch.facePalace });
    }
    return { flip, dirs, center: { ...ch.palaces[5], annual: an ? an[5] : null } };
  }

  // ============================================================
  //  梅花易数
  // ============================================================
  // 先天数：乾 1 兑 2 离 3 震 4 巽 5 坎 6 艮 7 坤 8
  const XIAN = [null, "qian", "dui", "li", "zhen", "xun", "kan", "gen", "kun"];
  const XIAN_NUM = { qian: 1, dui: 2, li: 3, zhen: 4, xun: 5, kan: 6, gen: 7, kun: 8 };
  // 六十四卦（文王卦序）：行 = 上卦、列 = 下卦，都按先天数排
  const KW = [
    [1, 10, 13, 25, 44, 6, 33, 12], [43, 58, 49, 17, 28, 47, 31, 45], [14, 38, 30, 21, 50, 64, 56, 35],
    [34, 54, 55, 51, 32, 40, 62, 16], [9, 61, 37, 42, 57, 59, 53, 20], [5, 60, 63, 3, 48, 29, 39, 8],
    [26, 41, 22, 27, 18, 4, 52, 23], [11, 19, 36, 24, 46, 7, 15, 2]];
  const HEX = [null,
    ["乾", "The Creative", "刚健进取", "strong and creative"], ["坤", "The Receptive", "柔顺包容", "receptive and supportive"],
    ["屯", "Difficult Beginnings", "起步艰难", "a hard start"], ["蒙", "Youthful Folly", "蒙昧待启", "inexperience, learning"],
    ["需", "Waiting", "耐心等待", "patient waiting"], ["讼", "Conflict", "争讼不和", "disputes"],
    ["师", "The Army", "统众用兵", "organised effort"], ["比", "Holding Together", "亲近和睦", "closeness, alliance"],
    ["小畜", "Small Taming", "小有积蓄", "small savings"], ["履", "Treading", "谨慎行事", "tread carefully"],
    ["泰", "Peace", "通泰安和", "peace and flow"], ["否", "Standstill", "闭塞不通", "blocked"],
    ["同人", "Fellowship", "志同道合", "fellowship"], ["大有", "Great Possession", "丰盛富有", "abundance"],
    ["谦", "Modesty", "谦虚受益", "modesty pays"], ["豫", "Enthusiasm", "安乐愉悦", "ease and joy"],
    ["随", "Following", "随顺时势", "go with the times"], ["蛊", "Work on the Decayed", "积弊待治", "fix old problems"],
    ["临", "Approach", "渐进向好", "growing better"], ["观", "Contemplation", "观察审视", "observe first"],
    ["噬嗑", "Biting Through", "排除障碍", "clear the obstacle"], ["贲", "Grace", "文饰修美", "beauty, decoration"],
    ["剥", "Splitting Apart", "剥落衰退", "decline"], ["复", "Return", "一阳来复", "renewal"],
    ["无妄", "Innocence", "守正不妄为", "no rash moves"], ["大畜", "Great Taming", "大有积蓄", "great savings"],
    ["颐", "Nourishment", "颐养身心", "nourish yourself"], ["大过", "Great Exceeding", "负担过重", "too heavy a load"],
    ["坎", "The Abysmal", "重重险阻", "repeated danger"], ["离", "The Clinging", "光明依附", "brightness"],
    ["咸", "Influence", "感应相通", "mutual attraction"], ["恒", "Duration", "恒久稳定", "lasting and stable"],
    ["遁", "Retreat", "退避隐守", "step back"], ["大壮", "Great Power", "声势强盛", "great strength"],
    ["晋", "Progress", "晋升向上", "rising"], ["明夷", "Darkening of the Light", "光明受损", "light hidden"],
    ["家人", "The Family", "家庭和睦", "family harmony"], ["睽", "Opposition", "背离不合", "at odds"],
    ["蹇", "Obstruction", "行路艰难", "hard going"], ["解", "Deliverance", "困难化解", "relief"],
    ["损", "Decrease", "减损有益", "give a little"], ["益", "Increase", "增益得利", "gain"],
    ["夬", "Breakthrough", "果断决断", "be decisive"], ["姤", "Coming to Meet", "不期而遇", "unexpected meeting"],
    ["萃", "Gathering Together", "聚集汇合", "gathering"], ["升", "Pushing Upward", "步步上升", "step-by-step rise"],
    ["困", "Oppression", "困顿受阻", "hemmed in"], ["井", "The Well", "养人不穷", "steady supply"],
    ["革", "Revolution", "变革更新", "change"], ["鼎", "The Cauldron", "稳重革新", "a solid new start"],
    ["震", "The Arousing", "震动惊惧", "shock"], ["艮", "Keeping Still", "静止安守", "keep still"],
    ["渐", "Development", "循序渐进", "gradual progress"], ["归妹", "The Marrying Maiden", "时位不当", "bad timing"],
    ["丰", "Abundance", "盛大丰满", "at the peak"], ["旅", "The Wanderer", "漂泊在外", "away from home"],
    ["巽", "The Gentle", "顺从渗入", "gentle progress"], ["兑", "The Joyous", "喜悦沟通", "joy and talk"],
    ["涣", "Dispersion", "涣散离析", "scattering"], ["节", "Limitation", "节制有度", "moderation"],
    ["中孚", "Inner Truth", "诚信感通", "sincerity"], ["小过", "Small Exceeding", "小有过越", "small excess"],
    ["既济", "After Completion", "事成守成", "done — now keep it"], ["未济", "Before Completion", "事未成、待进", "not yet done"]];
  const triOf = lines => TRIGRAM_ORDER.find(k => TRIGRAMS[k].lines.join("") === lines.join(""));
  function hexagram(up, lo) {
    const n = KW[XIAN_NUM[up] - 1][XIAN_NUM[lo] - 1], h = HEX[n];
    const name = up === lo ? `${TRIGRAMS[up].name}为${TRIGRAMS[up].image}` : `${TRIGRAMS[up].image}${TRIGRAMS[lo].image}${h[0]}`;
    return { upper: up, lower: lo, n, short: h[0], name, name_en: h[1], gist: h[2], gist_en: h[3],
             lines: [...TRIGRAMS[lo].lines, ...TRIGRAMS[up].lines], label: T(name, `${n}. ${h[1]} (${name})`) };
  }
  // 体用生克（体 = 自己 / 这间房子，用 = 外面的事、物）：返回 { key, score, text }
  const TIYONG = {
    ysT: [2, "用生体：外来助力，大吉", "the other side feeds you: very good"],
    tkY: [1, "体克用：你能掌控，吉", "you control the other side: good"],
    bh:  [1, "体用比和：同气相求，顺利", "same element: smooth"],
    tsY: [-1, "体生用：耗费、破财，小凶", "you feed the other side: draining, slightly bad"],
    ykT: [-2, "用克体：受压制、阻碍，凶", "the other side controls you: pressure, bad"]
  };
  function tiyong(tiEl, yongEl) {
    const key = tiEl === yongEl ? "bh" : (yongEl + 1) % 5 === tiEl ? "ysT" : (tiEl + 2) % 5 === yongEl ? "tkY" :
                (tiEl + 1) % 5 === yongEl ? "tsY" : "ykT";
    return { key, score: TIYONG[key][0], text: T(TIYONG[key][1], TIYONG[key][2]) };
  }
  // 起卦：上卦数、下卦数、动爻（1–6，从下往上数）
  function cast(u, l, mv, how) {
    const up = XIAN[((u - 1) % 8 + 8) % 8 + 1], lo = XIAN[((l - 1) % 8 + 8) % 8 + 1];
    mv = ((mv - 1) % 6 + 6) % 6 + 1;
    const ben = hexagram(up, lo), lines = ben.lines;
    const hu = hexagram(triOf(lines.slice(2, 5)), triOf(lines.slice(1, 4)));
    const bl = lines.slice(); bl[mv - 1] ^= 1;
    const bian = hexagram(triOf(bl.slice(3)), triOf(bl.slice(0, 3)));
    const ti = mv <= 3 ? up : lo, yong = mv <= 3 ? lo : up;   // 动爻所在的卦是用卦
    const el = k => TRIGRAMS[k].el;
    const bianYong = mv <= 3 ? bian.lower : bian.upper;
    const main = tiyong(el(ti), el(yong)), huR = [tiyong(el(ti), el(hu.upper)), tiyong(el(ti), el(hu.lower))];
    const end = tiyong(el(ti), el(bianYong));
    const total = main.score * 2 + (huR[0].score + huR[1].score) / 2 + end.score * 1.5;
    return { how, nums: [u, l, mv], ben, hu, bian, moving: mv, ti, yong, bianYong, main, hu_rel: huR, end, total,
             verdict: total >= 2.5 ? "good" : total >= 0 ? "fair" : total > -2.5 ? "mixed" : "bad" };
  }
  // 年月日时起卦：（农历年支数 + 农历月 + 农历日）÷ 8 余数为上卦；再加时支数 ÷ 8 为下卦；总数 ÷ 6 为动爻。子 = 1 … 亥 = 12
  function castByTime(lunar, hourBranch, yearBranch) {
    const s1 = (yearBranch + 1) + lunar.month + lunar.day, s2 = s1 + hourBranch + 1;
    return cast(s1 % 8 || 8, s2 % 8 || 8, s2 % 6 || 6, "time");
  }
  // 数字起卦（门牌号）：一个数：数 ÷ 8 为上卦，数 + 时支数 ÷ 8 为下卦，÷ 6 为动爻；两个数（单元号 / 门牌号）：各为上下卦，和 + 时支数 ÷ 6 为动爻
  function castByNumber(a, b, hourBranch) {
    const h = hourBranch + 1;
    if (b == null) return cast(a % 8 || 8, (a + h) % 8 || 8, (a + h) % 6 || 6, "number");
    return cast(a % 8 || 8, b % 8 || 8, (a + b + h) % 6 || 6, "number");
  }

  // ============================================================
  //  峦头：周边环境（OpenStreetMap + Open-Meteo 地形高程）
  // ============================================================
  // OpenStreetMap 的公开查询服务器（Overpass），第一个忙就换下一个
  const OVERPASS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
                    "https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const ROAD_CLASS = { motorway: 3, trunk: 3, primary: 3, motorway_link: 3, trunk_link: 3, primary_link: 3,
                       secondary: 2, tertiary: 2, secondary_link: 2, tertiary_link: 2, unclassified: 1, residential: 1, living_street: 1 };
  // 一次查完：路（要节点编号，判断丁字路口、尽头路）、铁路、河湖海、周边设施。
  // 港湾、海湾（water=harbour 等）的轮廓很大、和海重叠，不查：海边用海岸线（natural=coastline）判断
  const SEA_WATER = "harbour|sea|strait|bay|sound";
  function overpassQuery(lat, lng) {
    const a = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    const dLat = 2700 / 110540, dLng = 2700 / (111320 * Math.cos(lat * RAD));
    const bb = [lat - dLat, lng - dLng, lat + dLat, lng + dLng].map(v => v.toFixed(5)).join(",");
    return `[out:json][timeout:25];way(around:220,${a})[highway~"^(${Object.keys(ROAD_CLASS).join("|")})$"]->.r;(` +
      `way(around:300,${a})[railway~"^(rail|light_rail|subway|tram)$"];` +
      `way(around:1000,${a})[waterway~"^(river|canal|stream)$"];` +
      `nwr(around:1000,${a})[natural=water][water!~"^(${SEA_WATER})$"];` +
      `way(around:2500,${a})[natural=coastline];` +
      `nwr(around:1000,${a})[amenity~"^(hospital|grave_yard|crematorium|funeral_hall|mortuary|prison)$"];` +
      `nwr(around:1000,${a})[healthcare=hospital];` +
      `nwr(around:500,${a})[amenity=place_of_worship];` +
      `nwr(around:150,${a})[amenity~"^(police|fire_station)$"];` +
      `nwr(around:100,${a})[amenity=fuel];` +
      `nwr(around:1000,${a})[landuse~"^(cemetery|landfill)$"];` +
      `nwr(around:800,${a})[shop=funeral_directors];` +
      `nwr(around:400,${a})[power~"^(substation|plant)$"];` +
      `way(around:400,${a})[power=line];` +
      `nwr(around:200,${a})[man_made~"^(mast|communications_tower)$"];` +
      `nwr(around:1500,${a})[man_made=wastewater_plant];` +
      `nwr(around:1000,${a})[amenity=waste_transfer_station];` +
      `nwr(around:250,${a})[landuse=industrial];` +
      `nwr(around:300,${a})[man_made~"^(works|chimney)$"];` +
      `way(around:45,${a})[building];` +
      // 2026-12-09 现代城市风水：高楼（以楼为山、高楼逼压、天斩煞）、门前公园（明堂）、施工（动土）
      `way(around:250,${a})[building]["building:levels"];` +
      `way(around:250,${a})[building][height];` +
      `nwr(around:200,${a})[leisure~"^(park|nature_reserve)$"];` +
      `nwr(around:200,${a})[landuse~"^(recreation_ground|village_green)$"];` +
      `nwr(around:150,${a})[landuse=construction];` +
      `way(around:150,${a})[building=construction];` +
      `)->.o;` +
      `.r out body geom(${bb});(node.o;way.o;)->.nw;.nw out tags geom(${bb});rel.o;out body geom(${bb});`;
  }
  async function fetchTimeout(url, opts, ms) {
    const ac = new AbortController(), id = setTimeout(() => ac.abort(), ms);
    try { return await fetch(url, { ...opts, signal: ac.signal }); } finally { clearTimeout(id); }
  }
  const osmCache = new Map();
  async function fetchSurroundings(lat, lng) {
    const key = lat.toFixed(5) + "," + lng.toFixed(5);
    if (osmCache.has(key)) return osmCache.get(key);
    const body = "data=" + encodeURIComponent(overpassQuery(lat, lng));
    let lastErr = null;
    for (const url of OVERPASS) {
      try {
        const r = await fetchTimeout(url, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" } }, 30000);
        if (!r.ok) { lastErr = "HTTP " + r.status; continue; }
        const j = await r.json();
        if (!j || !Array.isArray(j.elements) || (j.remark && /error|timed out/i.test(j.remark))) { lastErr = j && j.remark || "bad data"; continue; }
        const res = { elements: j.elements, server: new URL(url).host, osmTime: j.osm3s && j.osm3s.timestamp_osm_base };
        osmCache.set(key, res);
        return res;
      } catch (e) { lastErr = e.name === "AbortError" ? "timeout" : e.message; }
    }
    throw new Error(T(`周边数据暂时查不到（OpenStreetMap 的服务器都很忙：${lastErr}），过几分钟再试`,
                      `Couldn't get the surroundings right now (the OpenStreetMap servers are busy: ${lastErr}); try again in a few minutes`));
  }
  // 地形高程：房子 + 周围 16 个方向 × 6 圈（40 米到 1.5 公里），一次查完（Open-Meteo，Copernicus DEM 90 米格网）
  const RINGS = [40, 100, 200, 400, 800, 1500];
  const offsetLL = (lat, lng, deg, m) => [lat + m * Math.cos(deg * RAD) / 110540, lng + m * Math.sin(deg * RAD) / (111320 * Math.cos(lat * RAD))];
  const elevCache = new Map();
  async function fetchElevation(lat, lng) {
    const key = lat.toFixed(5) + "," + lng.toFixed(5);
    if (elevCache.has(key)) return elevCache.get(key);
    const pts = [[lat, lng]];
    for (let k = 0; k < 16; k++) for (const r of RINGS) pts.push(offsetLL(lat, lng, k * 22.5, r));
    const url = "https://api.open-meteo.com/v1/elevation?latitude=" + pts.map(p => p[0].toFixed(5)).join(",") +
                "&longitude=" + pts.map(p => p[1].toFixed(5)).join(",");
    const r = await fetchTimeout(url, {}, 20000);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const e = (await r.json()).elevation;
    if (!Array.isArray(e) || e.length !== pts.length) throw new Error(T("高程数据不完整", "incomplete elevation data"));
    const grid = [];
    for (let k = 0; k < 16; k++) grid.push(RINGS.map((_, ri) => e[1 + k * RINGS.length + ri]));
    const res = { center: e[0], grid, rings: RINGS };
    elevCache.set(key, res);
    return res;
  }

  // ---------- 平面几何（以房子为原点，x 向东、y 向北，单位米）----------
  const projector = (lat0, lng0) => { const kx = 111320 * Math.cos(lat0 * RAD), ky = 110540; return (lat, lng) => [(lng - lng0) * kx, (lat - lat0) * ky]; };
  const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const angleBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) / RAD;
  const signedAngle = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) / RAD;   // 正数 = 向左转（逆时针）
  const bearingXY = (x, y) => norm(Math.atan2(x, y) / RAD);
  function nearestOnSeg(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const x = a[0] + t * dx, y = a[1] + t * dy;
    return { x, y, t, d: Math.hypot(px - x, py - y) };
  }
  // 折线（中间可能有 null = 超出查询范围的点）上离 (px, py) 最近的点
  function nearestOnLine(pts, px = 0, py = 0) {
    let best = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      if (!pts[i] || !pts[i + 1]) continue;
      const n = nearestOnSeg(px, py, pts[i], pts[i + 1]);
      if (!best || n.d < best.d) best = { ...n, i };
    }
    if (!best && pts.length && pts[0]) best = { x: pts[0][0], y: pts[0][1], t: 0, i: 0, d: Math.hypot(pts[0][0] - px, pts[0][1] - py) };
    return best;
  }
  function inPolygon(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  const ringArea = ring => { let s = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]); return Math.abs(s / 2); };
  // 从折线上某点（第 i 段、比例 t）沿线走 len 米（负数 = 往回走），走不到 60% 就返回 null
  function walk(pts, i, t, len) {
    const fwd = len > 0; let remain = Math.abs(len);
    let cur = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    let k = fwd ? i + 1 : i;
    while (remain > 0) {
      const nxt = pts[k];
      if (!nxt) break;
      const d = Math.hypot(nxt[0] - cur[0], nxt[1] - cur[1]);
      if (d >= remain) { const f = remain / d; return [cur[0] + (nxt[0] - cur[0]) * f, cur[1] + (nxt[1] - cur[1]) * f]; }
      remain -= d; cur = nxt; k += fwd ? 1 : -1;
      if (k < 0 || k >= pts.length) break;
    }
    return remain <= Math.abs(len) * 0.4 ? cur : null;
  }
  // 折线在房子附近是弯的吗？返回 { inside（房子在弯的里面 = 环抱）, turn（转了多少度）, d, x, y }
  function curveAt(pts, maxDist, half) {
    const n = nearestOnLine(pts);
    if (!n || n.d > maxDist || n.i + 1 >= pts.length || !pts[n.i + 1]) return null;
    const A = walk(pts, n.i, n.t, -half), B = walk(pts, n.i, n.t, half);
    if (!A || !B) return null;
    const P = [n.x, n.y], d1 = unit(P[0] - A[0], P[1] - A[1]), d2 = unit(B[0] - P[0], B[1] - P[1]);
    const turn = signedAngle(d1, d2);
    if (Math.abs(turn) < 20) return null;
    const avg = unit(d1[0] + d2[0], d1[1] + d2[1]);
    const side = avg[0] * (0 - P[1]) - avg[1] * (0 - P[0]);   // 正数 = 房子在路的左边
    return { inside: (side > 0) === (turn > 0), turn: Math.abs(turn), d: n.d, x: n.x, y: n.y };
  }

  // 地址里的街名，例如 "13/5 Beach Rd, Sandy Bay TAS 7005" → "beach road"
  const ABBR = { rd: "road", st: "street", ave: "avenue", av: "avenue", dr: "drive", cres: "crescent", cr: "crescent", ct: "court",
                 pl: "place", hwy: "highway", pde: "parade", tce: "terrace", cl: "close", gr: "grove", ln: "lane", blvd: "boulevard",
                 cct: "circuit", esp: "esplanade", wy: "way", sq: "square", bvd: "boulevard", gdns: "gardens", hts: "heights", mt: "mount" };
  const normStreet = s => String(s || "").toLowerCase().replace(/[.,']/g, " ").split(/\s+/).filter(Boolean).map(w => ABBR[w] || w).join(" ");
  function streetFromAddress(addr) {
    const m = /^\s*(?:(?:unit|u|lot)\s*)?(?:[\w-]+\s*\/\s*)?\d+[a-z]?(?:\s*-\s*\d+[a-z]?)?\s+([^,]+)/i.exec(addr || "");
    return m ? normStreet(m[1]) : "";
  }

  // 楼高（米）：有 height 用 height，没有就按 building:levels × 3 米；都没有返回 null
  function buildingHeight(t) {
    const h = parseFloat(String(t.height || "").replace(",", "."));
    if (isFinite(h) && h > 0) return h;
    const lv = parseFloat(t["building:levels"]);
    return isFinite(lv) && lv > 0 ? lv * 3 : null;
  }
  // 隧道里的路 / 铁路（building_passage 是穿过楼底的路，在地面上，不算；只有 layer=-1 的下沉路看得见，也不算隧道）；高架路 = 车多的路（cls ≥ 2）上 60 米以上的桥段
  const isTunnel = r => !!(r.tags && r.tags.tunnel && r.tags.tunnel !== "no" && r.tags.tunnel !== "building_passage");
  const lineLen = pts => { let L = 0; for (let i = 0; i + 1 < pts.length; i++) if (pts[i] && pts[i + 1]) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return L; };
  const isElevated = r => r.cls >= 2 && !!r.tags.bridge && r.tags.bridge !== "no" && !isTunnel(r) && lineLen(r.pts || []) >= 60;

  // 把 OpenStreetMap 的结果整理成：路、铁路、水、周边设施（坐标都换成以房子为原点的米）
  function parseOsm(elements, P) {
    const geo = g => (g || []).map(p => (p ? P(p.lat, p.lon) : null));
    const out = { roads: [], rails: [], waters: [], pois: [], buildings: [], tall: [], parks: [] };
    const seenEl = new Set();
    for (const e of elements) {
      const uid = e.type + ":" + e.id;
      if (seenEl.has(uid)) continue;   // .r 与 .o 重叠命中的要素（如电车与机动车道共线）不重复收录
      seenEl.add(uid);
      const t = e.tags || {};
      let parts = [];
      if (e.type === "node") parts = [[P(e.lat, e.lon)]];
      else if (e.type === "way") parts = [geo(e.geometry)];
      else if (e.type === "relation") parts = (e.members || []).filter(m => m.type === "way" && m.geometry && m.role !== "inner").map(m => geo(m.geometry));
      parts = parts.filter(p => p.some(Boolean));
      if (!parts.length) continue;
      const rawGeo = e.type === "node" ? [[[e.lat, e.lon]]] : e.type === "way" ? [(e.geometry || []).filter(Boolean).map(p => [p.lat, p.lon])]
        : (e.members || []).filter(m => m.type === "way" && m.geometry && m.role !== "inner").map(m => m.geometry.filter(Boolean).map(p => [p.lat, p.lon]));
      const g0 = parts[0];
      const closed = e.type === "relation" || (e.type === "way" && (
        (e.nodes && e.nodes.length > 3 && e.nodes[0] === e.nodes[e.nodes.length - 1]) ||
        (g0 && g0.length > 3 && g0[0] && g0[g0.length - 1] && Math.hypot(g0[0][0] - g0[g0.length - 1][0], g0[0][1] - g0[g0.length - 1][1]) < 0.2)
      ));
      const base = { id: e.type[0] + e.id, osm: e.type + "/" + e.id, tags: t, name: t["name:" + (en ? "en" : "zh")] || t.name || "", parts, closed, raw: rawGeo, nodes: e.nodes || [] };
      const isCons = t.landuse === "construction" || t.building === "construction";
      const isBadLand = /^(industrial|cemetery|landfill|construction)$/.test(t.landuse || "");
      // 有楼高（height 或 building:levels）的楼另外记一份：天斩煞、高楼逼压、以楼为山都用（楼本身照下面的规则再分一次类）
      const hgt = buildingHeight(t);
      if (t.building && !isCons && closed && hgt != null) out.tall.push({ ...base, h: hgt });
      if (t.highway && ROAD_CLASS[t.highway]) out.roads.push({ ...base, cls: ROAD_CLASS[t.highway], name: t.name || t.ref || "", pts: parts[0] });
      else if (t.railway) out.rails.push(base);
      else if (t.natural === "coastline" || t.waterway || t.natural === "water") out.waters.push(base);
      else if (isCons) out.pois.push(base);
      else if (t.building && e.type === "way" && closed && parts[0].length >= 4 && !t.amenity && !t.healthcare && !t.power && !t.man_made && !t.shop && !isBadLand) out.buildings.push(base);
      else if (/^(park|nature_reserve)$/.test(t.leisure || "") || /^(recreation_ground|village_green)$/.test(t.landuse || "")) out.parks.push(base);
      else out.pois.push(base);
    }
    return out;
  }
  // 房子到某个东西的最近距离、最近点（面状的东西，房子在里面时距离 = 0）
  function nearestOf(item) {
    let best = null;
    for (const p of item.parts) {
      const n = nearestOnLine(p);
      if (n && (!best || n.d < best.d)) best = n;
    }
    if (best && item.closed && item.parts.some(p => p.length > 3 && inPolygon(0, 0, p.filter(Boolean)))) {
      // 在面里面：方向用面的中心
      const all = item.parts.flat().filter(Boolean), cx = all.reduce((s, q) => s + q[0], 0) / all.length, cy = all.reduce((s, q) => s + q[1], 0) / all.length;
      best = { ...best, d: 0, x: cx, y: cy, inside: true };
    }
    return best;
  }

  // 周边设施：[类别、匹配、中文、英文、距离门槛（较重 / 中等 / 轻微，米）、说明]
  const POI_TYPES = [
    { id: "hospital", match: t => t.amenity === "hospital" || t.healthcare === "hospital", zh: "医院", en: "Hospital", r: [150, 400, 1000],
      why: ["病气重，救护车进出、警笛多", "a place of illness, with ambulances and sirens"] },
    { id: "cemetery", match: t => t.landuse === "cemetery" || t.amenity === "grave_yard", zh: "墓地", en: "Cemetery", r: [200, 500, 1000],
      why: ["阴气重", "heavy yin energy"] },
    { id: "funeral", match: t => ["funeral_hall", "crematorium", "mortuary"].includes(t.amenity) || t.shop === "funeral_directors",
      zh: "殡仪馆 / 火葬场", en: "Funeral home / crematorium", r: [150, 400, 800], why: ["阴气、晦气重", "yin energy and mourning"] },
    // 宗教场所分两类（2026-12-08 核对 Gemini 时补上：它的说明说“区分传统寺庙与社区教堂”，程序却没分）：
    // 佛寺、道观、民间庙宇、印度教 / 神道寺庙按传统“神前庙后”算（紧贴算重煞）；教堂、清真寺等其他宗教场所从轻（不算重煞；用户 2026-12-09：好的教堂对能量有提升，理论会进化）
    { id: "temple", match: t => t.amenity === "place_of_worship" && /^(buddhist|taoist|chinese_folk|confucian|hindu|shinto)$/.test(t.religion || ""),
      zh: "寺庙 / 宫观", en: "Temple", r: [60, 200, 500],
      why: ["神前庙后不宜居：寺庙、宫观香火旺、气场强，正对或紧贴更忌", "traditionally you avoid living right in front of or behind a temple"] },
    { id: "worship", match: t => t.amenity === "place_of_worship", zh: "教堂等宗教场所", en: "Church / other place of worship", r: [-1, 60, 200],
      why: ["古书有“神前庙后”之忌；按现代的看法，平日清静、维护得好的教堂不一定是坏事，有人认为反而能让周边气场更好，所以本页从轻算（不算重煞），主要留意尖顶是否正对门窗、周日停车和钟声",
            "older texts warn against living right in front of or behind a place of worship; the modern view is that a quiet, well-kept church is not necessarily a bad neighbour, and some feel it lifts the area's energy, so this page treats it lightly (never a severe harm). Mainly check whether a spire faces your door or windows, Sunday parking and bells"] },
    { id: "substation", match: t => t.power === "substation" || t.power === "plant", zh: "变电站", en: "Substation", r: [50, 150, 400],
      why: ["电磁场和嗡嗡声，属火煞", "electromagnetic field and hum (a 'fire' harm)"] },
    { id: "powerline", match: t => t.power === "line", zh: "高压线", en: "High-voltage line", r: [50, 150, 400],
      why: ["电磁场、视觉压迫", "electromagnetic field and visual pressure"] },
    { id: "emergency", match: t => t.amenity === "police" || t.amenity === "fire_station", zh: "警察局 / 消防局", en: "Police / fire station", r: [0, 60, 150],
      why: ["警笛多，煞气重", "sirens and harsh energy"] },
    { id: "fuel", match: t => t.amenity === "fuel", zh: "加油站", en: "Petrol station", r: [0, 40, 100], why: ["火气重，也有安全隐患", "fire energy and a safety risk"] },
    { id: "prison", match: t => t.amenity === "prison", zh: "监狱", en: "Prison", r: [0, 300, 1000], why: ["怨气重", "resentful energy"] },
    { id: "waste", match: t => t.landuse === "landfill" || t.man_made === "wastewater_plant" || t.amenity === "waste_transfer_station",
      zh: "垃圾场 / 污水厂", en: "Tip / sewage plant", r: [300, 800, 1500], why: ["秽气、异味", "foul air and smells"] },
    { id: "mast", match: t => t.man_made === "mast" || t.man_made === "communications_tower", zh: "电信塔", en: "Telecom tower", r: [0, 60, 200],
      why: ["尖角煞", "a 'sharp point' harm"] },
    { id: "construction", match: t => t.landuse === "construction" || t.building === "construction", zh: "施工工地", en: "Construction site", r: [-1, 60, 150],
      why: ["动土施工：噪音、灰尘、工程车；风水上右边（白虎方）动土更忌。施工完就没有了，买房时问清楚工期和以后要盖什么",
            "building works: noise, dust and trucks, and feng shui dislikes digging on the right-hand (White Tiger) side. It ends when the works finish — ask how long it will take and what is being built"] },
    { id: "industrial", match: t => t.landuse === "industrial" || t.man_made === "works" || t.man_made === "chimney",
      zh: "工业区 / 厂房", en: "Industrial site / plant", r: [40, 120, 300],
      why: ["工业火象燥气较重，亦可能有噪音、货车或废气（化解：视觉遮挡、水/土色系与绿植缓冲）",
            "industrial activity brings concentrated fire imagery plus potential noise, trucks or fumes (buffer with planting and screening)"] }
  ];
  const LEVEL_PTS = { bad: -6, warn: -3, info: -1 };
  // 峦头优先（2026-12-06 起，用户说 10 米的丁字路口比豪宅分还高“逻辑不对”）：有“重煞”时总分最多 SEVERE_CAP（找房页显示红色）。
  // 重煞 = 30 米内的路冲（车多的路 60 米内）、35 米内的反弓路、100 米内的反弓水、在“较重”距离以内的周边设施（items 里 severe: true）
  const SEVERE_CAP = 44;
  // 水离得越远影响越小：100 米内算足，300 米内一半，600 米内四分之一，再远只提一句、不计分；
  // 海的距离放大 4 倍（400 米 / 1.2 公里 / 2.4 公里），小溪、池塘缩小一半（50 / 150 / 300 米）
  const WATER_SCALE = { sea: 4, river: 1, lake: 1, creek: 0.5, pond: 0.5 };
  const waterWeight = (d, k) => { const x = (d || 0) / (WATER_SCALE[k] || 1); return x <= 100 ? 1 : x <= 300 ? 0.5 : x <= 600 ? 0.25 : 0; };
  const waterWeightText = w => w === 0
    ? T("离得远，只提一句、不计分。", " It is far away, so it is noted but not scored.")
    : T(`离得比较远，按${w === 0.5 ? "一半" : "四分之一"}算分（100 米内算足、300 米内一半、600 米内四分之一；海的范围大 4 倍，小溪、池塘小一半）。`,
        ` It is some way off, so it counts ${w === 0.5 ? "half" : "a quarter"} (full within 100 m, half within 300 m, a quarter within 600 m; four times further for the sea, half as far for creeks and ponds).`);
  // 分数规则的版本：找房页存着的结果版本不一样就重查（1 = 2026-12-06 以前；2 = 峦头优先；3 = 2026-12-07 起星按现运；4 = 2026-12-08 剪刀煞/邻屋角煞/工业区/卷帘水/教堂中性校准；
  // 5 = 2026-12-08 核对后：寺庙和教堂分开算；环岛、匝道照旧算剪刀煞，用户 2026-12-09 定的；
  // 6 = 2026-12-09 现代城市风水：天斩煞、镰刀煞 / 高架、穿心煞（隧道）、以楼为山、高楼逼压、门前公园、施工动土；隧道里的路和铁路不再当地面的路算；
  // 7 = 2026-12-12 校准：天斩煞顶点无关前口/防穿楼/窄缝比例、双幅高架镰刀煞与电车共线去重、教堂不升级重扣、高楼逼压最小距离、多边形公园面积
  // 8 = 2026-12-19：全家八字紫微按角色加权（不再第一个人占 3/4）、双幅高架 / 有情路取最近的一条、房子对调不再连带对调八字月令
  const SCORE_VERSION = 8;
  // 全家加权（和 reverse_hunt.js 的 ROLE_WEIGHT 一样）：本人 1、配偶 0.88、孩子 0.75、其他 0.68；没写角色按 0.75
  const ROLE_WEIGHT = { self: 1.0, spouse: 0.88, child: 0.75, other: 0.68 };
  // 南北对调只对调房子的罗盘；家人的八字 / 紫微默认用不对调的（std）。只有 member.useChartFlip（或 ctx.useChartFlip）为真时，
  // 对调那一栏才用 member.flip / member.zwFlip（例如想同时试「月令也南北对调」）。北半球出生的人 flip 和 std 一样，结果不变
  const memberPv = (m, flip, useCF = false) => {
    if (!m) return null;
    const cf = m.useChartFlip != null ? !!m.useChartFlip : !!useCF;
    return flip && cf ? (m.flip || m.std) : (m.std || null);
  };
  const memberZw = (m, flip, useCF = false) => {
    if (!m) return null;
    const cf = m.useChartFlip != null ? !!m.useChartFlip : !!useCF;
    return flip && cf ? (m.zwFlip || m.zwStd) : (m.zwStd || null);
  };
  // 日照提示（不计分）：南半球温带北向客厅冬天进阳光、少潮湿，西向夏天下午晒；热带以遮阳、穿堂风为主；北半球温带南向冬天进阳光
  // facingTrue（可选）= 房子正面的真北方位角，太阳按真北算，不按罗盘
  function solarAdvice(lat, facingTrue = null) {
    if (lat == null || !isFinite(lat)) return null;
    const zone = lat <= -23.5 ? "sh-temperate" : lat >= 23.5 ? "nh-temperate" : "tropical";
    const subtropical = zone !== "tropical" && Math.abs(lat) < 30;
    let text;
    if (zone === "sh-temperate") text = T("南半球温带：北向的客厅、主要房间冬天进阳光最多，也比较不潮；西向的窗夏天下午晒得厉害，最好有遮阳（外百叶、深屋檐、落叶树）；南向的房间冬天偏冷偏潮。" +
                                         (subtropical ? "这里偏亚热带，夏天的遮阳和穿堂风也一样重要。" : ""),
                                         "Southern temperate: north-facing living areas get the most winter sun and stay drier; west-facing windows take harsh summer afternoon heat, so shade them (external blinds, deep eaves, deciduous trees); south-facing rooms run cold and damp in winter." +
                                         (subtropical ? " This area is subtropical, so summer shade and cross-ventilation matter just as much." : ""));
    else if (zone === "nh-temperate") text = T("北半球温带：南向的客厅、主要房间冬天进阳光最多；西向夏天下午晒，宜遮阳；北向房间偏冷。" + (subtropical ? "这里偏亚热带，夏天的遮阳和通风也一样重要。" : ""),
                                               "Northern temperate: south-facing living areas get the most winter sun; west-facing windows take summer afternoon heat, so shade them; north-facing rooms run cool." +
                                               (subtropical ? " This area is subtropical, so summer shade and ventilation matter just as much." : ""));
    else text = T("热带：太阳一年里大部分时间接近头顶，朝南朝北差别不大；遮阳（深屋檐、阳台）、穿堂风和防潮比冬天的阳光更要紧，西晒照样要挡。",
                  "Tropical: the sun is close to overhead most of the year, so north versus south matters little; shade (deep eaves, verandas), cross-ventilation and keeping damp out matter more than winter sun, and west sun still needs blocking.");
    let facingText = "", facingTag = null;
    if (facingTrue != null && isFinite(facingTrue)) {
      const fi = Math.floor(norm(facingTrue + 22.5) / 45);   // 0 北 … 6 西（真北）
      const sunSide = zone === "sh-temperate" ? 0 : zone === "nh-temperate" ? 4 : null;
      if (fi === 6 || fi === 5 || fi === 7) { facingTag = "west-heat"; facingText = T("正面偏西：夏天下午的太阳直晒正面，正面的窗要遮阳。", "The front faces west-ish: summer afternoon sun hits it directly, so shade the front windows."); }
      if (sunSide != null) {
        const off = Math.min(Math.abs(fi - sunSide), 8 - Math.abs(fi - sunSide));
        if (off === 0) { facingTag = "winter-sun"; facingText = T("正面朝向冬天的太阳那边：前面的房间冬天阳光足。", "The front faces the winter sun: front rooms get good winter light."); }
        else if (off === 4) { facingTag = facingTag || "winter-shade"; facingText = (facingText ? facingText + " " : "") + T("正面背着冬天的太阳：主要起居空间最好放到后面（向阳那边）。", "The front faces away from the winter sun: put the main living areas at the back (the sunny side) if you can."); }
      } else if (!facingTag) { facingTag = "tropical"; facingText = T("看朝向时多留意遮阳和能不能形成穿堂风。", "When checking the facing, look mainly at shade and whether breezes can cross the home."); }
    }
    return { zone, subtropical, lat: Math.round(lat * 100) / 100, facingTrue: facingTrue != null && isFinite(facingTrue) ? Math.round(norm(facingTrue) * 10) / 10 : null,
             text, facingText, facingTag, pts: 0, scoring: false };
  }
  const relPos = (b, facing) => { const r = norm(b - facing); return r <= 45 || r >= 315 ? "front" : r >= 135 && r <= 225 ? "back" : r < 180 ? "right" : "left"; };
  const REL_TEXT = { front: ["前方", "in front"], back: ["后方", "behind"], left: ["左边（青龙方）", "on the left (Green Dragon side)"],
                     right: ["右边（白虎方）", "on the right (White Tiger side)"] };
  const relText = r => T(REL_TEXT[r][0], REL_TEXT[r][1]);
  const fmtDist = d => d < 1000 ? Math.round(d / 5) * 5 + T(" 米", " m") : (d / 1000).toFixed(1) + T(" 公里", " km");

  // 估计房子朝向：门前的路（有地块边界时用地块对着路的那条边；忽略地下隧道）
  function estimateFacing({ lat, lng, ring, osm, address }) {
    const P = projector(lat, lng), d = parseOsm(osm, P), want = streetFromAddress(address);
    const roads = d.roads.filter(r => !isTunnel(r) && r.pts.filter(Boolean).length > 1);
    if (!roads.length) return null;
    const match = r => want && normStreet(r.name) === want;
    if (ring && ring.length > 3) {
      const R = ring.map(p => P(p[1], p[0]));
      const cx = R.reduce((s, q) => s + q[0], 0) / R.length, cy = R.reduce((s, q) => s + q[1], 0) / R.length;
      let best = null;
      for (let i = 0; i + 1 < R.length; i++) {
        const a = R[i], b = R[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 4) continue;
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        let nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
        if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }   // 法线朝外
        for (const r of roads) {
          const n = nearestOnLine(r.pts, mx, my);
          if (!n || n.d > 45) continue;
          const toward = (n.x - mx) * nx + (n.y - my) * ny;
          if (toward <= 0) continue;
          const score = n.d - (match(r) ? 25 : 0) - Math.min(len, 30) * 0.3 - r.cls;
          if (!best || score < best.score) best = { score, deg: bearingXY(nx, ny), road: r.name, dist: n.d, how: "lot" };
        }
      }
      if (best) return best;
    }
    let best = null;
    for (const r of roads) {
      const n = nearestOnLine(r.pts);
      if (!n) continue;
      const score = n.d - (match(r) ? 40 : 0);
      if (!best || score < best.score) best = { score, deg: bearingXY(n.x, n.y), road: r.name, dist: n.d, how: "road", onRoad: n.d < 4 };
    }
    return best;
  }

  // 峦头分析：返回 items（每一项：类别、等级、分数、标题、说明、方位、距离、地图坐标）和地形
  // 方位（dirIndex、mountain）按罗盘读数算：magBearing = 真方位 − 磁偏角
  function analyzeForm({ lat, lng, facing, ring, osm, elev, decl = 0 }) {
    const P = projector(lat, lng), items = [];
    const d = osm ? parseOsm(osm, P) : { roads: [], rails: [], waters: [], pois: [], buildings: [], tall: [], parks: [] };
    const house = ring && ring.length > 3 ? ring.map(p => P(p[1], p[0])) : null;
    const add = (it) => {
      const b = it.bearing;
      if (b != null) {
        const mb = norm(b - decl);
        it.magBearing = mb; it.dir = dirIndex(mb); it.mountain = mountainAt(mb); it.rel = it.rel || relPos(b, facing);
      }
      items.push(it);
    };
    const toLL = (x, y) => [lat + y / 110540, lng + x / (111320 * Math.cos(lat * RAD))];

    // ----- 路：路冲、反弓 / 环抱、角位、临大路 -----
    const nodeWays = new Map();
    for (const r of d.roads) r.nodes.forEach((n, i) => { if (!nodeWays.has(n)) nodeWays.set(n, []); nodeWays.get(n).push({ r, i }); });
    const hitDone = new Set();
    for (const r of d.roads) {
      const pts = r.pts, n = pts.length;
      if (n < 2 || isTunnel(r)) continue;   // 隧道里的路看不见，不算路冲（隧道另算穿心煞）
      for (const end of [0, 1]) {
        const idx = end ? n - 1 : 0, step = end ? -1 : 1, E = pts[idx], F = pts[idx + step];
        if (!E || !F) continue;
        const dir0 = unit(E[0] - F[0], E[1] - F[1]);
        let run = Math.hypot(E[0] - F[0], E[1] - F[1]), prev = F;
        for (let k = idx + 2 * step; k >= 0 && k < n; k += step) {
          const Q = pts[k];
          if (!Q || angleBetween(unit(prev[0] - Q[0], prev[1] - Q[1]), dir0) > 12) break;
          run += Math.hypot(prev[0] - Q[0], prev[1] - Q[1]); prev = Q;
        }
        if (run < 35) continue;
        const others = (nodeWays.get(r.nodes[idx]) || []).filter(o => o.r !== r);
        const continues = others.some(o => [o.i - 1, o.i + 1].some(j => {
          const Q = o.r.pts[j], S = o.r.pts[o.i];
          return Q && S && angleBetween(unit(Q[0] - S[0], Q[1] - S[1]), dir0) <= 25;
        }));
        if (continues) continue;
        const along = -E[0] * dir0[0] - E[1] * dir0[1];
        if (along < 3 || along > 110) continue;
        let hitAlong = null;
        if (house) {
          for (let s = 2; s <= 110; s += 2) {
            const x = E[0] + dir0[0] * s, y = E[1] + dir0[1] * s;
            if (inPolygon(x, y, house)) { hitAlong = s; break; }
          }
        } else {
          const lat2 = Math.abs(-E[0] * dir0[1] + E[1] * dir0[0]);
          if (lat2 <= Math.max(9, along * 0.12)) hitAlong = along;
        }
        if (hitAlong == null) continue;
        const key = (r.name || r.id) + ":" + Math.round(E[0] / 10) + "," + Math.round(E[1] / 10);
        if (hitDone.has(key)) continue;
        hitDone.add(key);
        const deadEnd = others.length === 0, busy = r.cls >= 2;
        // 2026-12-06 起按距离扣（峦头优先）：30 米内 −20、30–60 米 −12、60–110 米 −6，车多的路（cls ≥ 2）再重约 1/4。
        // 30 米内（车多的路 60 米内）= 重煞：总分最多 SEVERE_CAP（见 evaluate）
        const pts2 = (hitAlong <= 30 ? [-20, -25] : hitAlong <= 60 ? [-12, -15] : [-6, -8])[busy ? 1 : 0];
        const severe = hitAlong <= 30 || (busy && hitAlong <= 60);
        const level = busy || hitAlong <= 60 ? "bad" : "warn";
        const nm = r.name || T("一条路", "a road");
        add({ id: "hit:" + r.id + ":" + end, cat: "road", kind: "luchong", level, pts: pts2, sha: true, severe, bearing: bearingXY(E[0], E[1]), dist: hitAlong,
              title: T(`路冲：${nm} 正对着房子`, `Road pointing at the home: ${nm}`),
              detail: T(`${nm}${deadEnd ? "（直尽头路，按中轴几何判定）" : ""}有一段约 ${Math.round(run)} 米的直路，路的尽头正对房子，相距约 ${Math.round(hitAlong)} 米。路冲是峦头里最忌的一种：车灯、车流直冲大门，气急不聚。实勘三问：车速快慢？离门多远？正冲大门/卧室还是车库？` +
                        (severe ? `离得这么近是重煞：飞星再好，总分也最多 ${SEVERE_CAP} 分（亦容易影响未来转手流动性）。` : "") + `常见化解：土/木元素缓冲（门口种树、密绿篱、低屏或围墙）。`,
                        `${nm}${deadEnd ? " (straight cul-de-sac, judged by actual geometry)" : ""} runs straight for about ${Math.round(run)} m and ends pointing at the home, about ${Math.round(hitAlong)} m away. ` +
                        `This is one of the most-avoided forms: headlights and traffic rush straight at the door, and energy rushes in without settling. ` +
                        `On site, check three things: how fast the traffic is, how far it is, and whether it aims at the front door, a bedroom or the garage. ` +
                        (severe ? `This close it is a severe harm: score is capped at ${SEVERE_CAP} (and may hurt future resale liquidity). ` : "") + `Common fixes: dense hedge, trees, low screen or wall in front.`),
              geo: [[toLL(E[0] - dir0[0] * run, E[1] - dir0[1] * run), toLL(E[0], E[1]), toLL(E[0] + dir0[0] * hitAlong, E[1] + dir0[1] * hitAlong)]] });
      }
    }
    // 反弓 / 环抱 / 有情路（离房子 60 米以内的弯路）
    // 有情路只算一处：先收集所有候选，再取离房子最近的那条（2026-12-19 起；以前取 OpenStreetMap 先返回的那条，结果看返回顺序）
    let gentleBest = null;
    for (const r of d.roads) {
      if (isTunnel(r) || isElevated(r)) continue;   // 隧道不算；高架的弯在下面按「镰刀煞」另算
      const c = curveAt(r.pts, 60, 35);
      if (!c) {
        // 有情路（EF-13）：安静住宅小路 40 米内温和内抱弯（10°–20°），气缓而聚
        if (r.cls === 1) {
          const n = nearestOnLine(r.pts);
          if (n && n.d <= 40 && n.i + 1 < r.pts.length && r.pts[n.i + 1]) {
            const A = walk(r.pts, n.i, n.t, -35), B = walk(r.pts, n.i, n.t, 35);
            if (A && B) {
              const Q = [n.x, n.y], d1 = unit(Q[0] - A[0], Q[1] - A[1]), d2 = unit(B[0] - Q[0], B[1] - Q[1]);
              const turn = signedAngle(d1, d2);
              const absT = Math.abs(turn);
              if (absT >= 10 && absT < 20) {
                const avg = unit(d1[0] + d2[0], d1[1] + d2[1]);
                const side = avg[0] * (0 - Q[1]) - avg[1] * (0 - Q[0]);
                if ((side > 0) === (turn > 0) && (!gentleBest || n.d < gentleBest.n.d || (n.d === gentleBest.n.d && absT > gentleBest.absT)))
                  gentleBest = { r, n, absT };
              }
            }
          }
        }
        continue;
      }
      const nm = r.name || T("门前的路", "the road");
      const b = bearingXY(c.x, c.y), rel = relPos(b, facing);
      if (c.inside) add({ id: "hug:" + r.id, cat: "road", kind: "huanbao", level: "good", pts: rel === "front" ? 5 : 3, good: true, bearing: b, dist: c.d,
        title: T(`环抱：${nm} 弯向房子这边`, `Embraced: ${nm} curves around the home`),
        detail: T(`房子在弯路的内侧（转弯约 ${Math.round(c.turn)}°，离房子约 ${Math.round(c.d)} 米），叫“玉带环腰”，气聚，吉；宜保持内弯临街面开阔。`,
                  `The home sits on the inside of the bend (about ${Math.round(c.turn)}°, ${Math.round(c.d)} m away) — the 'jade belt' form: energy gathers here, which is good.`),
        geo: [[toLL(c.x, c.y)]] });
      else {
        const severe = c.d < 35;   // 35 米内的反弓路 = 重煞
        add({ id: "bow:" + r.id, cat: "road", kind: "fangong", level: severe || r.cls >= 2 ? "bad" : "warn", pts: rel === "front" ? -8 : -5, sha: true, severe, bearing: b, dist: c.d,
          title: T(`反弓：${nm} 弯背向房子`, `Reverse bow: ${nm} curves away from the home`),
          detail: T(`房子在弯路的外侧（转弯约 ${Math.round(c.turn)}°，离房子约 ${Math.round(c.d)} 米），像弓背对着房子，叫“反弓煞”，主是非、破财，夜间车灯与失控车辆也易扫向屋前。` +
                    (severe ? `离得这么近是重煞：总分最多 ${SEVERE_CAP} 分（亦可能影响转手流动性）。` : "") + `化解：围墙、密绿篱、遮光帘（木/水柔和围合）。`,
                    `The home sits on the outside of the bend (about ${Math.round(c.turn)}°, ${Math.round(c.d)} m away), like the back of a bow aimed at it. ` +
                    `Said to bring disputes and losses; at night headlights, and any car that runs wide, sweep towards the front of the home. ` +
                    (severe ? `This close it is a severe harm: the score is capped at ${SEVERE_CAP} (and may affect resale liquidity). ` : "") + `Fixes: wall, dense hedge and blackout curtains.`),
          geo: [[toLL(c.x, c.y)]] });
      }
    }
    if (gentleBest) {
      const { r, n, absT } = gentleBest, nm = r.name || T("门前的路", "the street");
      add({ id: "gentle:" + r.id, cat: "road", kind: "youqing", level: "good", pts: 2, good: true, bearing: bearingXY(n.x, n.y), dist: n.d,
        title: T(`有情路：${nm} 温和弯向房子`, `Gentle winding street: ${nm}`),
        detail: T(`安静住宅小路在门前柔和弯曲（约 ${Math.round(absT)}°，离房子约 ${Math.round(n.d)} 米），车速自然放缓、来气不急，宜保持临街面通透。`,
                  `The quiet residential street curves gently inward (about ${Math.round(absT)}°, ${Math.round(n.d)} m away), softening traffic and allowing qi to arrive smoothly.`),
        geo: [[toLL(n.x, n.y)]] });
    }
    // 剪刀煞（EF-08）：两条路以锐角（< 75°，经典共识 < 90°、< 60° 最重）交汇成 Y/X 型尖口，房子夹在锐角楔形内
    let bestScissor = null;
    for (const [nid, list] of nodeWays.entries()) {
      if (list.length < 2) continue;
      const sample = list[0], V = sample.r.pts[sample.i];
      if (!V) continue;
      const dv = Math.hypot(V[0], V[1]);
      if (dv < 8 || dv > 55) continue;
      const rays = [];
      for (const { r, i } of list) {
        if (isTunnel(r)) continue;
        for (const step of [-1, 1]) {
          let Q = null;
          if (step === 1 && i + 1 < r.pts.length && r.pts[i + 1]) Q = walk(r.pts, i, 0, 28);
          else if (step === -1 && i > 0 && r.pts[i - 1]) Q = walk(r.pts, i - 1, 1, -28);
          const Q2 = Q || r.pts[i + step];
          if (!Q2) continue;
          const l = Math.hypot(Q2[0] - V[0], Q2[1] - V[1]);
          if (l < 8) continue;
          rays.push({ r, u: unit(Q2[0] - V[0], Q2[1] - V[1]) });
        }
      }
      const toHome = unit(-V[0], -V[1]);
      for (let a = 0; a < rays.length; a++) {
        for (let b = a + 1; b < rays.length; b++) {
          const ra = rays[a], rb = rays[b];
          if (ra.r.id === rb.r.id) continue;
          if (ra.r.name && rb.r.name && ra.r.name === rb.r.name && ra.r.cls === rb.r.cls) continue;
          const ang = angleBetween(ra.u, rb.u);
          if (ang < 15 || ang >= 75) continue;
          const bis = unit(ra.u[0] + rb.u[0], ra.u[1] + rb.u[1]);
          if (angleBetween(bis, toHome) > ang * 0.48) continue;
          const score = ang + dv * 0.6;
          if (!bestScissor || score < bestScissor.score) bestScissor = { score, ang, dv, V, ra, rb };
        }
      }
    }
    if (bestScissor) {
      const { ang, dv, V, ra, rb } = bestScissor;
      const n1 = ra.r.name || T("一条路", "a road"), n2 = rb.r.name || T("另一条路", "another road");
      const sev = ang < 55 && dv <= 35;
      add({ id: "scissor:" + Math.round(V[0]) + "," + Math.round(V[1]), cat: "road", kind: "jiandao",
        level: sev ? "bad" : "warn", pts: sev ? -10 : -5, sha: true, severe: sev,
        bearing: bearingXY(V[0], V[1]), dist: dv,
        title: T(`剪刀煞：${n1} 与 ${n2} 锐角夹屋`, `Scissors junction: ${n1} & ${n2}`),
        detail: T(`两条路在距离约 ${Math.round(dv)} 米处呈约 ${Math.round(ang)}° 锐角交汇，房子落在尖角楔形内侧（现代风水书常说的“剪刀煞”；夹角越尖、离得越近越重。本页把小于 75° 算剪刀煞、小于 55° 且 35 米以内算重煞，这两个门槛是本页定的）。注意两面车流噪音与夜间车灯，卧室宜避开尖角侧。` +
                  (sev ? `夹角尖且离得近属重煞：总分最多 ${SEVERE_CAP} 分（亦影响转手流动性）。` : "") + `化解：尖端种密绿篱做圆弧围合（木）。`,
                  `Two roads meet at a sharp ~${Math.round(ang)}° wedge about ${Math.round(dv)} m away, with the home inside the acute fork (what modern feng shui books call 'scissors sha'. The sharper and closer, the stronger: this page counts under 75°, and treats under 55° within 35 m as severe — thresholds set by this page). Watch for traffic noise on two sides and headlights at night, and keep bedrooms away from the point. ` +
                  (sev ? `This sharp and close it is a severe harm: score is capped at ${SEVERE_CAP} (and may affect resale liquidity). ` : "") + `Fixes: rounded dense hedging at the apex.`),
        geo: [[toLL(V[0], V[1])]] });
    }
    // 邻屋角煞（EF-03）：OSM 45 米内邻栋建筑的凸出外墙尖角（45°–115°）正指自家
    if (d.buildings && d.buildings.length) {
      let bestCorner = null;
      for (const bld of d.buildings) {
        const ring = (bld.parts[0] || []).filter(Boolean);
        if (ring.length < 4) continue;
        const pts = (Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 0.2) ? ring.slice(0, -1) : ring;
        if (pts.length < 3 || ringArea(pts) < 20) continue;
        if (inPolygon(0, 0, pts)) continue;
        const bcx = pts.reduce((s, q) => s + q[0], 0) / pts.length, bcy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
        if (house && inPolygon(bcx, bcy, house)) continue;
        let sArea = 0;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) sArea += (pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]);
        const ccw = sArea > 0;
        for (let i = 0; i < pts.length; i++) {
          const prev = pts[(i - 1 + pts.length) % pts.length], cur = pts[i], nxt = pts[(i + 1) % pts.length];
          const e1 = [cur[0] - prev[0], cur[1] - prev[1]], e2 = [nxt[0] - cur[0], nxt[1] - cur[1]];
          if (Math.hypot(e1[0], e1[1]) < 2.5 || Math.hypot(e2[0], e2[1]) < 2.5) continue;
          const cross = e1[0] * e2[1] - e1[1] * e2[0];
          if ((ccw && cross <= 0) || (!ccw && cross >= 0)) continue;
          const u1 = unit(prev[0] - cur[0], prev[1] - cur[1]), u2 = unit(nxt[0] - cur[0], nxt[1] - cur[1]);
          const interior = angleBetween(u1, u2);
          if (interior < 45 || interior > 115) continue;
          const outBis = unit(-(u1[0] + u2[0]), -(u1[1] + u2[1]));
          const dv = Math.hypot(cur[0], cur[1]);
          if (dv < 4 || dv > 28) continue;
          const toHome = unit(-cur[0], -cur[1]);
          if (angleBetween(outBis, toHome) > 16) continue;
          if (!bestCorner || dv < bestCorner.dv) bestCorner = { dv, cur };
        }
      }
      if (bestCorner) {
        const { dv, cur } = bestCorner;
        const closeC = dv <= 14;
        add({ id: "bcorner:" + Math.round(cur[0]) + "," + Math.round(cur[1]), cat: "poi", kind: "corner_sha",
          level: closeC ? "warn" : "info", pts: closeC ? -3 : -1, sha: true, severe: false,
          bearing: bearingXY(cur[0], cur[1]), dist: dv,
          title: T("邻屋角煞：附近建筑外凸墙角指向屋体", "Corner sha: neighbouring building corner points at the home"),
          detail: T(`OpenStreetMap 建筑轮廓显示约 ${Math.round(dv)} 米处有邻栋建筑的外凸墙角朝向自家（不作重煞封顶，请结合航拍与现场三问核对：离窗多近？正对卧室还是过道？中间能否种树？）。化解：绿篱、圆润植栽或百叶/窗帘柔和视线。`,
                    `OSM building outlines show a protruding corner about ${Math.round(dv)} m away aimed toward the home (not hard-capped — verify on site whether it faces a bedroom or hallway). Fixes: hedge/plants or blinds to soften the sightline.`),
          geo: [[toLL(cur[0], cur[1])]] });
      }
    }
    // 角位、临大路
    const near = new Map();
    for (const r of d.roads) {
      if (isTunnel(r)) continue;
      const n = nearestOnLine(r.pts);
      if (!n) continue;
      const key = r.name || r.id;
      if (!near.has(key) || near.get(key).d > n.d) near.set(key, { ...n, r });
    }
    const close = [...near.values()].filter(n => n.d <= (house ? 25 : 30));
    if (new Set(close.map(n => n.r.name || n.r.id)).size >= 2)
      add({ id: "corner", cat: "road", kind: "corner", level: "info", pts: -1, title: T("角位：房子两面临路", "Corner block: roads on two sides"),
            detail: T(`附近有 ${close.map(n => n.r.name || T("无名路", "unnamed road")).join("、")}。两面受风受路，气比较散；好处是采光通风好。`,
                      `Near ${close.map(n => n.r.name || "an unnamed road").join(", ")}. Energy disperses more on a corner, though light and air are better.`) });
    const major = [...near.values()].filter(n => n.r.cls === 3).sort((a, b) => a.d - b.d)[0];
    const medium = [...near.values()].filter(n => n.r.cls === 2).sort((a, b) => a.d - b.d)[0];
    if (major && major.d <= 100) add({ id: "major", cat: "road", kind: "mainroad", level: major.d <= 50 ? "warn" : "info", pts: major.d <= 50 ? -4 : -1, sha: true,
      bearing: bearingXY(major.x, major.y), dist: major.d, title: T(`临大路：${major.r.name || "主干道"}`, `Near a main road: ${major.r.name || "arterial"}`),
      detail: T(`离主干道约 ${Math.round(major.d)} 米。车流急、噪音大，气不聚（“路如水”，急水不聚财）。`, `About ${Math.round(major.d)} m from a main road. Fast traffic and noise — energy rushes past instead of gathering.`),
      geo: [[toLL(major.x, major.y)]] });
    else if (medium && medium.d <= 30) add({ id: "medium", cat: "road", kind: "mainroad", level: "info", pts: -2, sha: true,
      bearing: bearingXY(medium.x, medium.y), dist: medium.d, title: T(`门前是较繁忙的路：${medium.r.name || ""}`, `Busier road out front: ${medium.r.name || ""}`),
      detail: T("车流比住宅小路多，注意噪音和安全。", "More traffic than a quiet street — mind the noise and safety."), geo: [[toLL(medium.x, medium.y)]] });
    // 铁路
    const rail = d.rails.filter(r => !isTunnel(r)).map(r => ({ r, n: nearestOf(r) })).filter(x => x.n).sort((a, b) => a.n.d - b.n.d)[0];
    if (rail && rail.n.d <= 200) add({ id: "rail", cat: "road", kind: "rail", level: rail.n.d <= 80 ? "warn" : "info", pts: rail.n.d <= 80 ? -4 : -1, sha: true,
      bearing: bearingXY(rail.n.x, rail.n.y), dist: rail.n.d, title: T("铁路 / 轻轨", "Railway / light rail"),
      detail: T(`离铁路约 ${Math.round(rail.n.d)} 米：震动、噪音，属“割脚”一类的动煞。`, `About ${Math.round(rail.n.d)} m from the line: vibration and noise.`),
      geo: [[toLL(rail.n.x, rail.n.y)]] });

    // ----- 现代城市风水（2026-12-09 加入，用户：「结合现代理论」）：高架（镰刀煞 / 拦腰煞）、隧道（穿心煞） -----
    // 镰刀煞：高架路的大弧形外侧对着房子（像镰刀的刀口）；现代说法里比地面的反弓路更重，和高架同高的楼层最受影响
    // 双幅分离高架（同路名 / 同编号）只算一次：先收集每条路的所有车道，再取离房子最近（最重）的那一幅
    // （2026-12-19 起；以前取 OpenStreetMap 先返回的那一幅，远的那幅先来就会少算、不算重煞）
    const sickleBest = new Map();
    for (const r of d.roads) {
      if (!isElevated(r)) continue;
      const c = curveAt(r.pts, 120, 50);
      if (!c || c.inside) continue;
      const key = r.name || r.tags.ref || r.id;
      const o = sickleBest.get(key);
      if (!o || c.d < o.c.d) sickleBest.set(key, { r, c });
    }
    const sickleRoads = new Set(sickleBest.keys());
    for (const { r, c } of [...sickleBest.values()].sort((a, b2) => a.c.d - b2.c.d)) {
      const b = bearingXY(c.x, c.y), rel = relPos(b, facing), sev = c.d <= 60;
      const nm = r.name || r.tags.ref || T("高架路", "the elevated road");
      add({ id: "sickle:" + r.id, cat: "road", kind: "liandao", level: "bad", pts: rel === "front" ? -8 : -6, sha: true, severe: sev, bearing: b, dist: c.d,
        title: T(`镰刀煞：高架 ${nm} 弯背向房子`, `Sickle sha: elevated ${nm} curves away from the home`),
        detail: T(`高架路 / 桥在约 ${Math.round(c.d)} 米处转弯约 ${Math.round(c.turn)}°，弧形的外侧对着房子，像镰刀的刀口（现代城市风水叫“镰刀煞”，比地面的反弓路更重；和高架差不多高的楼层最受影响）。车声、灰尘和夜里的车灯也直接对着这边。` +
                  (sev ? `离得这么近是重煞：总分最多 ${SEVERE_CAP} 分。` : "") + `化解：对着高架的一面少开窗或用厚窗帘、阳台种密植物；看房时站到窗前看一看是不是正对弧形外侧。`,
                  `The elevated road or bridge turns about ${Math.round(c.turn)}° roughly ${Math.round(c.d)} m away, with the outside of the curve facing the home like a sickle blade (modern urban feng shui calls this 'sickle sha' and rates it above a ground-level reverse bow; floors level with the road feel it most). Traffic noise, dust and headlights also face this side. ` +
                  (sev ? `This close it is a severe harm: the score is capped at ${SEVERE_CAP}. ` : "") + `Fixes: fewer or heavily curtained windows on that side and dense balcony planting; on site, check from the window whether you face the outside of the curve.`),
        geo: [[toLL(c.x, c.y)]] });
    }
    // 高架路贴近（拦腰煞 / 声煞）：80 米内有高架路或长桥，已经算了镰刀煞的那条不再重复
    const elevRd = d.roads.filter(r => isElevated(r) && !sickleRoads.has(r.name || r.tags.ref || r.id)).map(r => ({ r, n: nearestOnLine(r.pts) }))
      .filter(x => x.n && x.n.d <= 80).sort((a, b) => a.n.d - b.n.d)[0];
    if (elevRd) {
      const nm = elevRd.r.name || elevRd.r.tags.ref || T("高架路", "an elevated road"), close2 = elevRd.n.d <= 40;
      add({ id: "elev:" + elevRd.r.id, cat: "road", kind: "gaojia", level: close2 ? "warn" : "info", pts: close2 ? -3 : -1, sha: true,
        bearing: bearingXY(elevRd.n.x, elevRd.n.y), dist: elevRd.n.d,
        title: T(`高架路 / 桥：${nm}`, `Elevated road / bridge: ${nm}`),
        detail: T(`离高架路或长桥约 ${Math.round(elevRd.n.d)} 米。现代城市风水认为高架比同样的地面路更冲：和高架同高、正对着的楼层叫“拦腰煞”，车声、灰尘、夜里的车灯也更直接。平房、低楼层主要是噪音和视线压迫。`,
                  `About ${Math.round(elevRd.n.d)} m from an elevated road or long bridge. Modern urban feng shui rates elevated roads as harsher than the same road at ground level: floors level with it and facing it get the full force (the 'waist-cutting' sha), with more direct noise, dust and headlights. For single-storey or low floors it is mostly noise and a sense of pressure.`),
        geo: [[toLL(elevRd.n.x, elevRd.n.y)]] });
    }
    // 穿心煞：地铁、铁路隧道或大路隧道从房子下面（或紧挨着）穿过——现代风水的说法，低楼层影响较大；实际上是震动和低频噪音
    const tun = [...d.roads.filter(r => isTunnel(r) && r.cls >= 2), ...d.rails.filter(isTunnel)].map(r => ({ r, n: nearestOf(r) }))
      .filter(x => x.n && x.n.d <= 25).sort((a, b) => a.n.d - b.n.d)[0];
    if (tun) {
      const under = tun.n.d <= 10, isRail = !!tun.r.tags.railway, nm = tun.r.name || "";
      add({ id: "chuanxin:" + tun.r.id, cat: "road", kind: "chuanxin", level: under ? "bad" : "warn", pts: under ? -5 : -3, sha: true,
        bearing: bearingXY(tun.n.x, tun.n.y), dist: tun.n.d,
        title: T(`穿心煞：${isRail ? "地铁 / 铁路隧道" : "隧道"}${nm ? "（" + nm + "）" : ""}${under ? "从房子下面穿过" : "紧挨着房子"}`,
                 `Piercing-heart sha: ${isRail ? "rail tunnel" : "road tunnel"}${nm ? " (" + nm + ")" : ""} ${under ? "runs under the home" : "runs right beside the home"}`),
        detail: T(`${isRail ? "地铁 / 铁路" : "大路"}隧道离房子约 ${Math.round(tun.n.d)} 米（地图上的水平距离）。现代风水把建在隧道、地铁上面的房子叫“穿心煞”，车不停地从下面穿过，低楼层影响较大；实际上要留意的是震动和低频噪音，看房时可以在列车经过时站一会儿感受一下。`,
                  `A ${isRail ? "rail" : "road"} tunnel is about ${Math.round(tun.n.d)} m away on the map. Modern feng shui calls a home built over a tunnel or subway 'piercing-heart sha' — traffic constantly passing underneath, felt most on low floors. In practice, check for vibration and low rumble: stand inside for a while when a train goes past.`),
        geo: [[toLL(tun.n.x, tun.n.y)]] });
    }

    // ----- 水：河湖海 -----
    const waterKind = w => {
      const t = w.tags;
      if (t.natural === "coastline") return "sea";
      if (t.waterway === "river" || t.waterway === "canal" || t.water === "river" || t.water === "canal") return "river";
      if (t.waterway === "stream") return "creek";
      if (t.natural === "water") {
        if (t.water === "wastewater" || t.water === "reflecting_pool") return null;
        const a = Math.max(...w.parts.map(p => p.filter(Boolean).length > 3 ? ringArea(p.filter(Boolean)) : 0));
        return a < 20000 ? "pond" : "lake";
      }
      return null;
    };
    const WATER = { sea: ["海", "the sea", 2500], river: ["河", "a river", 1000], lake: ["湖", "a lake", 1000], creek: ["小河 / 溪", "a creek", 300], pond: ["池塘", "a pond", 300] };
    const wbest = new Map();
    for (const w of d.waters) {
      const k = waterKind(w); if (!k) continue;
      const n = nearestOf(w); if (!n || n.d > WATER[k][2]) continue;
      const name = k === "sea" ? "" : w.name;
      // 同类同名的只留最近的一个；没名字的（海岸线常分成很多段）每个方位留最近的一个
      const key = k + ":" + (name || "dir" + dirIndex(bearingXY(n.x, n.y)));
      if (!wbest.has(key) || wbest.get(key).n.d > n.d) wbest.set(key, { w, k, n, name });
    }
    // 同一片水常有一条线（河道）和一个面（河面）：最近点相距 40 米以内只留一个
    const wlist = [];
    for (const x of [...wbest.values()].sort((a, b) => a.n.d - b.n.d)) {
      if (wlist.some(y => Math.hypot(y.n.x - x.n.x, y.n.y - x.n.y) < 40)) continue;
      if (wlist.length < 6) wlist.push(x);
    }
    for (const { w, k, n, name } of wlist) {
      const b = bearingXY(n.x, n.y), rel = relPos(b, facing), big = k === "sea" || k === "lake" || k === "river";
      const nm = name ? `${name}（${T(WATER[k][0], WATER[k][1])}）` : T(WATER[k][0], WATER[k][1]);
      const wt = waterWeight(n.d, k);   // 离得越远算得越少（以前海在 1.2 公里外减半，现在统一按距离）
      let level = "info", pts = 0, title, detail;
      if (rel === "front") { level = "good"; pts = big ? 4 : 2;
        title = T(`前方有水：${nm}`, `Water in front: ${en ? (name || WATER[k][1]) : nm}`);
        detail = T("明堂见水，水主财，气在门前聚，吉。", "Water in front of the home (the 'bright hall') gathers energy and stands for wealth — good."); }
      else if (rel === "back") { level = big ? "bad" : "warn"; pts = big ? -4 : -2;
        title = T(`背后有水：${nm}`, `Water behind: ${en ? (name || WATER[k][1]) : nm}`);
        detail = T("背水而居，后无靠山，主不稳、人丁弱（峦头讲究前水后山）。", "Water behind means no backing — traditionally unsettled (the ideal is water in front, hills behind)."); }
      else { title = T(`${relText(rel).slice(0, 2)}有水：${nm}`, `Water ${relText(rel)}: ${en ? (name || WATER[k][1]) : nm}`);
        detail = T("水在侧面，吉凶主要看玄空飞星（下面“水的位置”）。", "Water to the side — whether it helps depends mostly on the flying stars (see below)."); }
      if ((k === "sea" && n.d < 60) || (k !== "sea" && n.d < 25)) {
        level = level === "good" ? "warn" : level; pts -= 2;
        detail += T("不过离水太近，容易潮湿，也要看洪水风险（找房页面有洪水图）。", " But it is very close: damp, and check the flood risk (the Home finder has flood maps).");
      }
      let wNote = "";
      if (wt < 1 && pts) {
        pts = Math.round(pts * wt * 100) / 100 || 0;
        if (wt === 0) level = "info"; else if (level === "bad" && pts > -3) level = "warn";
        wNote = waterWeightText(wt);
      }
      add({ id: "water:" + w.id, cat: "water", kind: k, kindName: T(WATER[k][0], WATER[k][1]), level, pts, good: pts > 0, water: true, w: wt, bearing: b, dist: n.d, name: name, title,
            detail: detail + T(` 距离约 ${fmtDist(n.d)}。`, ` About ${fmtDist(n.d)} away.`) + wNote, raw: w.raw, geo: [[toLL(n.x, n.y)]] });
      // 河流弯曲：玉带水 / 反弓水（也按距离打折；100 米内的反弓水 = 重煞）
      if (k === "river" || k === "creek") {
        for (const p of w.parts) {
          const c = curveAt(p, k === "river" ? 400 : 200, 120);
          if (!c) continue;
          const bb = bearingXY(c.x, c.y), cw = waterWeight(c.d, k), cNote = cw < 1 ? waterWeightText(cw) : "", sev = !c.inside && c.d <= 100;
          add(c.inside
            ? { id: "whug:" + w.id, cat: "water", kind: "yudai", level: cw > 0 ? "good" : "info", pts: 4 * cw, good: cw > 0, w: cw, bearing: bb, dist: c.d, name: w.name,
                title: T(`玉带水：${w.name || "河"} 弯向房子`, `Jade-belt water: ${w.name || "the river"} curves around the home`),
                detail: T(`河道在房子这边转了个弯（约 ${Math.round(c.turn)}°，离房子约 ${fmtDist(c.d)}），房子在弯的里面，叫“玉带缠腰”，聚气，吉。`,
                          `The river bends (about ${Math.round(c.turn)}°, ${fmtDist(c.d)} away) with the home on the inside — the 'jade belt' form: energy gathers, good.`) + cNote, geo: [[toLL(c.x, c.y)]] }
            : { id: "wbow:" + w.id, cat: "water", kind: "fangongshui", level: sev ? "bad" : cw > 0 ? "warn" : "info", pts: (-5 * cw) || 0, sha: cw > 0, severe: sev, w: cw, bearing: bb, dist: c.d, name: w.name,
                title: T(`反弓水：${w.name || "河"} 弯背向房子`, `Reverse-bow water: ${w.name || "the river"} bends away from the home`),
                detail: T(`河道转弯（约 ${Math.round(c.turn)}°，离房子约 ${fmtDist(c.d)}），房子在弯的外面，像弓背对着房子，叫“反弓水”，主破财、不稳；洪水时外侧也最容易被冲。` +
                          (sev ? `离得这么近是重煞：总分最多 ${SEVERE_CAP} 分。` : ""),
                          `The river bends (about ${Math.round(c.turn)}°, ${fmtDist(c.d)} away) with the home on the outside — like the back of a bow. Said to bring losses; in floods the outer bank also takes the hit.` +
                          (sev ? ` This close it is a severe harm: the score is capped at ${SEVERE_CAP}.` : "")) + cNote, geo: [[toLL(c.x, c.y)]] });
          break;
        }
      }
    }
    // 同一边（前 / 后 / 左 / 右）的水只算最重的一处；反弓水、玉带水另外只算一处（2026-12-06 起：
    // 以前同一条河分成几段、旁边再有个池塘，“背后有水”会重复扣好几次）。没算分的那几处还列出来，说明为什么不算
    for (const grp of [items.filter(i => i.water), items.filter(i => i.kind === "fangongshui" || i.kind === "yudai")]) {
      const bySide = new Map();
      for (const it of grp) { if (!it.pts) continue; if (!bySide.has(it.rel)) bySide.set(it.rel, []); bySide.get(it.rel).push(it); }
      for (const list of bySide.values()) {
        list.sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts) || a.dist - b.dist);
        const first = list[0], fn = first.name || first.kindName;
        for (const it of list.slice(1)) {
          Object.assign(it, { pts: 0, dup: true, level: "info", good: false, sha: false, severe: false });
          it.detail += T(`同一边已经算了${fn ? `「${fn}」` : "更重的那一处"}，这一处不重复计分。`,
                         ` ${fn ? `"${fn}"` : "A stronger one"} on the same side already counts, so this one isn't scored again.`);
        }
      }
    }

    // ----- 周边设施 -----
    const seen = [];
    for (const p of d.pois) {
      const type = POI_TYPES.find(x => x.match(p.tags));
      if (!type) continue;
      const n = nearestOf(p);
      if (!n) continue;
      const dist = n.d;
      if (dist > type.r[2]) continue;
      // 同一个地方常有一个点 + 一个建筑轮廓：同类（含寺庙与宗教场所）、同名、相距 80 米以内只算一次
      const grp = type.id === "temple" || type.id === "worship" ? "relig" : type.id;
      if (seen.some(s => s.grp === grp && s.name === p.name && Math.hypot(s.x - n.x, s.y - n.y) < 80)) continue;
      seen.push({ grp, type: type.id, name: p.name, x: n.x, y: n.y });
      let level = dist <= type.r[0] ? "bad" : dist <= type.r[1] ? "warn" : "info";
      const b = bearingXY(n.x, n.y), rel = relPos(b, facing);
      const facingIt = Math.abs(((norm(b - facing) + 180) % 360) - 180) <= 30;
      const behind = Math.abs(((norm(b - facing - 180) + 180) % 360) - 180) <= 30;
      let extra = "";
      if (type.id === "worship") {
        // 教堂等其他宗教场所按现代校准从轻，最高到 warn，不升级为 bad，也不标“庙后”
        if (facingIt) {
          if (level === "info") level = "warn";
          extra = T("正对房子前方，可实地留意尖顶是否正对门窗。", "It faces the front of the home — check on site whether any spire faces your door or windows.");
        }
      } else if (level !== "bad" && (facingIt || (type.id === "temple" && behind && dist <= type.r[1]))) {
        level = level === "info" ? "warn" : "bad";
        extra = facingIt ? T("正对房子的前方，影响更大。", "It is straight in front of the home, which makes it stronger.") : T("在房子正后方（庙后），也忌。", "It is right behind the home, which is also avoided.");
      }
      if (type.id === "construction" && rel === "right") {
        if (level === "info") level = "warn";
        extra = (extra ? extra + " " : "") + T("在右边（白虎方）动土，更忌。", "It is on the right-hand (White Tiger) side, which is avoided more.");
      }
      const volts = type.id === "powerline" && p.tags.voltage ? String(p.tags.voltage).split(";").map(Number).filter(v => isFinite(v) && v > 0) : [];
      const volt = volts.length ? ` ${Math.round(Math.max(...volts) / 1000)} kV` : "";
      const nm = p.name || "";
      const severe = dist <= type.r[0];   // 在“较重”那一档的距离以内（紧挨着）= 重煞
      add({ id: "poi:" + p.id, cat: "poi", kind: type.id, level, pts: LEVEL_PTS[level], sha: true, severe, bearing: b, dist, name: nm,
            title: T(`${type.zh}${nm ? "：" + nm : ""}${volt}`, `${type.en}${nm ? ": " + nm : ""}${volt}`),
            detail: T(`${type.why[0]}。距离约 ${fmtDist(dist)}，在${relText(rel)}。`, `${type.why[1]}. About ${fmtDist(dist)} away, ${relText(rel)}.`) + (extra ? " " + extra : "") +
                    (severe ? T(`离得这么近是重煞：总分最多 ${SEVERE_CAP} 分。`, ` This close it is a severe harm: the score is capped at ${SEVERE_CAP}.`) : ""),
            raw: p.raw, geo: [[toLL(n.x, n.y)]] });
    }

    // ----- 现代城市风水：以楼为山（背后高楼作靠）、高楼逼压、天斩煞、门前公园（明堂）（2026-12-09 加入） -----
    // OpenStreetMap 上要有楼高（height 或 building:levels）才算得出来：市中心、公寓区常有，郊区独立屋多半没有，看不出来时要现场看
    const talls = [];
    for (const tb of d.tall || []) {
      const ring = (tb.parts[0] || []).filter(Boolean);
      if (ring.length < 4 || inPolygon(0, 0, ring)) continue;   // 自己住的那栋不算
      const cx = ring.reduce((sm, q) => sm + q[0], 0) / ring.length, cy = ring.reduce((sm, q) => sm + q[1], 0) / ring.length;
      if (house && inPolygon(cx, cy, house)) continue;
      const n = nearestOnLine(ring);
      if (!n || n.d > 250) continue;
      const rad = Math.max(...ring.map(q => Math.hypot(q[0] - cx, q[1] - cy)));
      talls.push({ tb, ring, h: tb.h, n, cx, cy, rad, b: bearingXY(n.x, n.y) });
    }
    const offFacing = b => Math.abs(((norm(b - facing) + 180) % 360) - 180);
    const segX = (p1, p2, q1, q2) => {
      const c = (a, b2, o) => (a[0] - o[0]) * (b2[1] - o[1]) - (a[1] - o[1]) * (b2[0] - o[0]);
      return c(q1, q2, p1) * c(q1, q2, p2) < 0 && c(p1, p2, q1) * c(p1, p2, q2) < 0;
    };
    const segHitsRing = (p1, p2, ring) => ring.some((q, i) => i + 1 < ring.length && segX(p1, p2, q, ring[i + 1]));
    // 以楼为山：背后 15–150 米有 4 层（约 12 米）以上的楼作靠
    const backT = talls.filter(x => x.h >= 12 && x.n.d >= 15 && x.n.d <= 150 && relPos(x.b, facing) === "back").sort((a, b) => a.n.d - b.n.d)[0];
    if (backT) add({ id: "loukao:" + backT.tb.id, cat: "terrain", kind: "loukao", level: "good", pts: 2, good: true, bearing: backT.b, dist: backT.n.d,
      title: T(`以楼为山：背后有高楼作靠（约 ${Math.round(backT.h)} 米）`, `A building as the backing hill (about ${Math.round(backT.h)} m tall)`),
      detail: T(`房子后面约 ${Math.round(backT.n.d)} 米有一栋约 ${Math.round(backT.h)} 米高的楼。现代城市风水“以楼为山”：背后有稳固的高楼，等于有靠山，吉（背后的楼不要高得压过来、也不要是尖角对着房子）。`,
                `About ${Math.round(backT.n.d)} m behind the home stands a building about ${Math.round(backT.h)} m tall. Modern urban feng shui treats buildings as hills: a solid building behind acts as backing, which is good (as long as it doesn't loom right over you or point a corner at you).`),
      geo: [[toLL(backT.n.x, backT.n.y)]] });
    // 高楼逼压：前面 6–40 米内有 6 层（约 18 米）以上的楼正对着，明堂被挡（< 6 米通常是自家公寓轮廓边缘偏移，不算）
    const press = talls.filter(x => x.h >= 18 && x.n.d >= 6 && x.n.d <= 40 && offFacing(x.b) <= 30).sort((a, b) => a.n.d - b.n.d)[0];
    if (press) add({ id: "loupress:" + press.tb.id, cat: "terrain", kind: "loubiya", level: "warn", pts: -3, sha: true, bearing: press.b, dist: press.n.d,
      title: T(`高楼逼压：前面紧挨着约 ${Math.round(press.h)} 米高的楼`, `A tall building presses on the front (about ${Math.round(press.h)} m)`),
      detail: T(`正前方约 ${Math.round(press.n.d)} 米就是一栋约 ${Math.round(press.h)} 米高的楼，明堂被挡、采光和视野受压（古书说“前有高山逼压”，现代城市里高楼就是山）。住低楼层更明显。`,
                `A building about ${Math.round(press.h)} m tall stands only ${Math.round(press.n.d)} m in front: the open space in front (the 'bright hall') is blocked and light and views are squeezed — the city version of a hill pressing on the front. Lower floors feel it most.`),
      geo: [[toLL(press.n.x, press.n.y)]] });
    // 天斩煞：前方两栋高楼（都 15 米以上）之间一道窄缝正对着房子，像被刀从半空斩开；
    // 平行墙体有多个等距点时取离房子最近的前口，同时校验视线不穿过 A/B 自身，并要求缝宽与楼高成窄缝比例、两楼沿视线有一定纵深重合
    const gapOf = (A, B) => {
      const cands = [];
      let minW = Infinity;
      for (const p of A) { const n = nearestOnLine(B, p[0], p[1]); if (n) { if (n.d < minW) minW = n.d; cands.push({ w: n.d, p, q: [n.x, n.y] }); } }
      for (const q of B) { const n = nearestOnLine(A, q[0], q[1]); if (n) { if (n.d < minW) minW = n.d; cands.push({ w: n.d, p: [n.x, n.y], q }); } }
      if (!cands.length) return null;
      const near = cands.filter(c => c.w <= minW + 0.5);
      near.sort((u, v) => Math.hypot((u.p[0] + u.q[0]) / 2, (u.p[1] + u.q[1]) / 2) - Math.hypot((v.p[0] + v.q[0]) / 2, (v.p[1] + v.q[1]) / 2));
      return near[0];
    };
    const front2 = talls.filter(x => x.h >= 15 && offFacing(bearingXY(x.cx, x.cy)) <= 70);
    let slit = null;
    for (let i = 0; i < front2.length; i++) for (let j = i + 1; j < front2.length; j++) {
      const A = front2[i], B = front2[j];
      const maxGap = Math.min(12, Math.min(A.h, B.h) * 0.55);   // 正常 5 层公寓 12–15m 规范楼距不算天斩煞，必须是明显窄缝
      if (Math.hypot(A.cx - B.cx, A.cy - B.cy) > A.rad + B.rad + maxGap) continue;
      const g = gapOf(A.ring, B.ring);
      if (!g || g.w < 1.5 || g.w > maxGap) continue;
      const M = [(g.p[0] + g.q[0]) / 2, (g.p[1] + g.q[1]) / 2], dm = Math.hypot(M[0], M[1]);
      if (dm < 20 || dm > 250) continue;
      const across = unit(g.q[0] - g.p[0], g.q[1] - g.p[1]), toHome = unit(-M[0], -M[1]);
      if (Math.abs(across[0] * toHome[0] + across[1] * toHome[1]) > 0.34) continue;   // 缝要顺着对着房子
      const sideA = toHome[0] * (A.cy - M[1]) - toHome[1] * (A.cx - M[0]), sideB = toHome[0] * (B.cy - M[1]) - toHome[1] * (B.cx - M[0]);
      if (sideA * sideB >= 0) continue;   // 两栋楼要在缝的两边
      // 两栋楼要在缝口后面有一定纵深重合（至少 3 米），避免前后错落的两个建筑角点误判
      const fwd = [-toHome[0], -toHome[1]];
      const depthOf = ring => Math.max(...ring.map(v => (v[0] - M[0]) * fwd[0] + (v[1] - M[1]) * fwd[1]));
      if (depthOf(A.ring) < 3 || depthOf(B.ring) < 3) continue;
      const bm = bearingXY(M[0], M[1]);
      if (relPos(bm, facing) !== "front") continue;
      // 视线到缝口前（缩短 0.5 米避开边界接触点）不得穿过 A/B 自身或中间任何 3 层（9 米）以上的楼
      const Mshort = [M[0] * (1 - 0.5 / dm), M[1] * (1 - 0.5 / dm)];
      if (segHitsRing([0, 0], Mshort, A.ring) || segHitsRing([0, 0], Mshort, B.ring)) continue;
      if (talls.some(x => x !== A && x !== B && x.h >= 9 && segHitsRing([0, 0], M, x.ring))) continue;
      if (!slit || dm < slit.dm) slit = { dm, w: g.w, M, bm, A, B };
    }
    if (slit) {
      const sev = slit.dm <= 60 && offFacing(slit.bm) <= 25, lvl = slit.dm <= 120 ? "bad" : "warn";
      add({ id: "tianzhan:" + slit.A.tb.id + "-" + slit.B.tb.id, cat: "terrain", kind: "tianzhan", level: lvl, pts: sev ? -8 : lvl === "bad" ? -6 : -3, sha: true, severe: sev,
        bearing: slit.bm, dist: slit.dm,
        title: T(`天斩煞：前方两栋高楼之间的窄缝对着房子`, `Heaven-cut sha: a narrow gap between two tall buildings faces the home`),
        detail: T(`前方约 ${Math.round(slit.dm)} 米，两栋高楼（约 ${Math.round(slit.A.h)} 米、${Math.round(slit.B.h)} 米）之间只有约 ${Math.round(slit.w)} 米宽的缝，正对着房子，像被刀从半空斩开（现代城市风水的“天斩煞”；缝越窄越长、离得越近越凶，迎面的穿楼风也大）。现场核对：如果缝后面还有楼挡住、看不到天，就不算。` +
                  (sev ? `离得这么近是重煞：总分最多 ${SEVERE_CAP} 分。` : "") + `化解：对着缝的窗口用窗帘、百叶或高植物挡住视线。`,
                  `About ${Math.round(slit.dm)} m in front, two tall buildings (about ${Math.round(slit.A.h)} m and ${Math.round(slit.B.h)} m) leave a gap only about ${Math.round(slit.w)} m wide that lines up with the home, as if the sky were cut by a blade — modern urban feng shui's 'heaven-cut sha' (the narrower, deeper and closer, the worse; the wind funnelling through is stronger too). On site: if another building fills the gap behind so no sky shows, it doesn't count. ` +
                  (sev ? `This close it is a severe harm: the score is capped at ${SEVERE_CAP}. ` : "") + `Fixes: block the view of the gap with curtains, blinds or tall plants.`),
        geo: [[toLL(slit.M[0], slit.M[1])]] });
    }
    // 门前公园 / 绿地（明堂开阔）：现代把公园当明堂；正前方 150 米内最好，旁边 40 米内也加一点
    let bestPark = null;
    for (const pk of d.parks || []) {
      const n = nearestOf(pk);
      if (!n || n.inside) continue;
      // 关系型 multipolygon 公园常由多段开放边界组成，不能只拿 parts[0] 算环面积
      const ring0 = (pk.parts[0] || []).filter(Boolean);
      const isClosedRing = r => r.length >= 4 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 1;
      let area = Infinity;
      if (pk.parts.length === 1 && isClosedRing(ring0)) {
        area = ringArea(ring0);
      } else {
        const closedSum = pk.parts.map(p => p.filter(Boolean)).filter(isClosedRing).reduce((s, r) => s + ringArea(r), 0);
        if (closedSum > 0) area = closedSum;
        else {
          const allPts = pk.parts.flat().filter(Boolean);
          if (allPts.length >= 3) {
            const xs = allPts.map(q => q[0]), ys = allPts.map(q => q[1]);
            area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) * 0.5;
          }
        }
      }
      if (pk.closed && area < 1500) continue;   // 太小的街角绿地不算
      const pb = bearingXY(n.x, n.y), front = relPos(pb, facing) === "front";
      if (!(front && n.d <= 150) && n.d > 40) continue;
      const rank = (front ? 0 : 1000) + n.d;
      if (!bestPark || rank < bestPark.rank) bestPark = { rank, pk, n, pb, front };
    }
    if (bestPark) {
      const { pk, n, pb, front } = bestPark, nm = pk.name || "";
      add({ id: "park:" + pk.id, cat: "poi", kind: "park", level: "good", pts: front ? (n.d <= 80 ? 3 : 2) : 1, good: true, bearing: pb, dist: n.d, name: nm,
        title: T(`${front ? "门前有公园（明堂开阔）" : "旁边有公园 / 绿地"}${nm ? "：" + nm : ""}`, `${front ? "A park in front (an open bright hall)" : "A park or green space beside the home"}${nm ? ": " + nm : ""}`),
        detail: T(`${front ? "正前方" : "旁边"}约 ${Math.round(n.d)} 米有公园 / 绿地。门前开阔、有绿地是古今都认的好格局，现代把公园当成“明堂”：视线舒展、空气好、生气旺，吉。留意公园里夜间球场灯光、公厕和停车场的位置。`,
                  `There is a park or green space about ${Math.round(n.d)} m ${front ? "straight in front" : "beside the home"}. An open, green front is a good form old and new, and modern practice treats a park as the 'bright hall': open views, fresh air and lively energy — good. Check for floodlit sports fields, public toilets and car parks at night.`),
        geo: [[toLL(n.x, n.y)]] });
    }

    // ----- 地形：前后高低、青龙白虎、靠山、朝山、坡度 -----
    let terrain = null;
    if (elev && isFinite(elev.center)) {
      const { center: e0, grid } = elev;
      const at = (b, ri) => { const x = norm(b) / 22.5, k0 = Math.floor(x) % 16, k1 = (k0 + 1) % 16, w = x - Math.floor(x); return grid[k0][ri] * (1 - w) + grid[k1][ri] * w; };
      const near2 = b => (at(b, 1) + at(b, 2)) / 2 - e0;   // 100–200 米
      const front = near2(facing), back = near2(facing + 180), left = near2(facing - 90), right = near2(facing + 90);
      const farMax = b => Math.max(at(b, 3), at(b, 4), at(b, 5)) - e0;
      const backFar = Math.max(farMax(facing + 180), farMax(facing + 150), farMax(facing + 210));
      const frontFar = Math.max(farMax(facing), farMax(facing - 30), farMax(facing + 30));
      const frontClose = at(facing, 3) - e0;
      const grade = Math.max(...grid.map(g => Math.abs(g[1] - e0))) / 100 * 100;
      const hilltop = [2, 3].every(ri => grid.every(g => g[ri] <= e0 - 8));
      const hollow = [2, 3].every(ri => grid.every(g => g[ri] >= e0 + 8));
      const sectorRise = [];
      for (let i = 0; i < 8; i++) {
        // 按罗盘方位分八个扇区（magnetic → 真方位加回磁偏角）
        const c0 = norm(i * 45 + decl);
        let s = 0, w = 0;
        for (const [off, wk] of [[-22.5, 0.5], [0, 1], [22.5, 0.5]]) for (const ri of [2, 3, 4]) { s += at(c0 + off, ri) * wk; w += wk; }
        sectorRise.push(s / w - e0);
      }
      terrain = { e0, front, back, left, right, fb: back - front, lr: left - right, backFar, frontFar, frontClose, grade, hilltop, hollow, sectorRise };
      const m1 = v => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1) + T(" 米", " m");
      const steepDropFront = terrain.front <= -12;   // 100–200 米前方急降 ≥ 12 米：区分「前低后高」与「门前急下泄 / 卷帘水」
      if (terrain.fb >= 3 && !steepDropFront) add({ id: "t:fb", cat: "terrain", kind: "qiandihougao", level: "good", pts: 4, good: true,
        title: T("前低后高：后面有靠", "Lower in front, higher behind"),
        detail: T(`房子后面 100–200 米比房子高 ${m1(back)}，前面 ${m1(front)}。前低后高且坡势平缓，坐实朝空，吉。`,
                  `100–200 m behind the home the ground is ${m1(back)} relative to it, and ${m1(front)} in front: solid backing with a gentle open front — good.`) });
      else if (steepDropFront && terrain.back >= 3) add({ id: "t:fb", cat: "terrain", kind: "xieshui", level: "info", pts: 0,
        title: T("前低后高，但门前下泄较急（留意卷帘水）", "Backing behind, but steep drop in front"),
        detail: T(`后面高 ${m1(back)} 有靠山，但前面 100–200 米急降 ${m1(front)}。经典区分平缓“前低后高”（吉）与门前急跌“前倾下泄 / 卷帘水”（易泄气）。现场看大门前是否有平缓院子/平台缓冲，否则宜设门槛、缓步台阶或入户玄关收气。`,
                  `Ground rises ${m1(back)} behind (good backing) but drops steeply ${m1(front)} in front within 100–200 m. Check whether there is a flat front yard/landing to hold qi; otherwise use stepped terraces or an entry screen.`) });
      else if (steepDropFront) add({ id: "t:fb", cat: "terrain", kind: "xieshui", level: "warn", pts: -3, sha: true,
        title: T("门前急下泄（注意卷帘水 / 退财坡）", "Steep forward drop-off (qi draining away)"),
        detail: T(`前面 100–200 米急降 ${m1(front)}，而后面 ${m1(back)} 支撑偏弱。坡地若门口直对陡下坡，气随水泄、基础感偏虚。建议核查挡土墙与排水，门前以平缓台阶/围墙/绿篱及室内玄关收气。`,
                  `Ground plunges ${m1(front)} in front while behind is ${m1(back)}. Steep forward drop-offs drain qi downhill — verify retaining walls and drainage, and buffer with a flat landing, fence/hedge or foyer screen.`) });
      else if (terrain.fb <= -3) add({ id: "t:fb", cat: "terrain", kind: "qiangaohoudi", level: "bad", pts: -5, sha: true,
        title: T("前高后低：背后空", "Higher in front, lower behind"),
        detail: T(`前面 100–200 米 ${m1(front)}，后面 ${m1(back)}。前高后低，背后无靠、前面受压，主不稳、难守财。`,
                  `In front the ground is ${m1(front)}, behind it is ${m1(back)}: no backing and pressure from the front — traditionally unsettled.`) });
      else add({ id: "t:fb", cat: "terrain", kind: "flat", level: "info", pts: 0, title: T("前后地势差不多平", "Front and back about level"),
        detail: T(`前面 ${m1(front)}，后面 ${m1(back)}（100–200 米范围）。没有明显的靠山或压迫，可以用围墙、高树在后面做“靠”。`,
                  `${m1(front)} in front and ${m1(back)} behind (within 100–200 m). No clear backing; a fence or tall trees behind can act as one.`) });
      if (backFar >= 20) add({ id: "t:back", cat: "terrain", kind: "kaoshan", level: "good", pts: 3, good: true, hill: true, bearing: norm(facing + 180),
        title: T("后有靠山", "Hills behind"), detail: T(`后方远处（400 米到 1.5 公里）地势高出约 ${Math.round(backFar)} 米，可以做靠山。`, `Further behind (400 m to 1.5 km) the land rises about ${Math.round(backFar)} m — a backing hill.`) });
      if (frontClose >= 30) add({ id: "t:press", cat: "terrain", kind: "biya", level: "warn", pts: -3, sha: true, bearing: facing,
        title: T("前面近处地势高：有压迫", "High ground close in front"), detail: T(`前方约 400 米处比房子高 ${Math.round(frontClose)} 米，太近太高叫“逼压”，前面不开阔。`, `About 400 m in front the land is ${Math.round(frontClose)} m higher — too close and too high, the front feels pressed.`) });
      else if (frontFar >= 15) add({ id: "t:chao", cat: "terrain", kind: "chaoshan", level: "good", pts: 2, good: true, hill: true, bearing: facing,
        title: T("前有朝山（案山）", "Distant hills in front"), detail: T(`前方远处地势高出约 ${Math.round(frontFar)} 米，像书桌前的案台，有朝有应，吉。`, `The land rises about ${Math.round(frontFar)} m far in front — like a desk in front of you, a supportive 'facing hill'.`) });
      if (hilltop) add({ id: "t:top", cat: "terrain", kind: "gufeng", level: "warn", pts: -3, sha: true, title: T("房子在高处、四面无遮挡", "On a high point, exposed on all sides"),
        detail: T("四周 200–400 米都比房子低 8 米以上：风大、藏风不足（风水讲“藏风聚气”）。景观好是好处。", "Everything within 200–400 m is at least 8 m lower: windy and exposed (feng shui wants shelter). The view is a plus.") });
      if (hollow) add({ id: "t:low", cat: "terrain", kind: "diwa", level: "warn", pts: -3, sha: true, title: T("房子在低洼处", "In a hollow"),
        detail: T("四周 200–400 米都比房子高 8 米以上：雨水容易往这里流，潮湿、防积水。", "Everything within 200–400 m is at least 8 m higher: rain runs here — damp, watch for pooling water.") });
      if (grade >= 15) add({ id: "t:steep", cat: "terrain", kind: "steep", level: "info", pts: -1, title: T("坡比较陡", "Steep slope"),
        detail: T(`100 米范围内最大坡度约 ${Math.round(grade)}%。注意排水、挡土墙（实用方面）。`, `The steepest slope within 100 m is about ${Math.round(grade)}%. Check drainage and retaining walls.`) });
    }
    return { items, terrain, counts: { roads: d.roads.length, waters: d.waters.length, pois: d.pois.length } };
  }

  // ============================================================
  //  综合：不对调 / 对调两套
  // ============================================================
  // ctx = { lat, lng, facing（真北方位）, year（建成 / 大修年份）, ring, osm, elev, person, date, replace }
  //   person（可以不填）= { std: { fav, avoid }（八字喜用、忌神的五行序号）, flip: { fav, avoid }（南半球月令对调后的；出生在北半球时和 std 一样） }
  //   people（可以不填）= [{ name, role, std, flip, zwStd, zwFlip, useChartFlip }]：全家；对调那一栏默认仍用 std / zwStd（2026-12-19 起），
  //     useChartFlip（每人或 ctx.useChartFlip）为真时才用 flip / zwFlip
  //   familyWeight（可以不填）= "balanced"（默认，按角色加权）/ "equal"（每人一样）/ "lead"（以前的：第一个人 50% + 全家平均 50%）
  //   返回值多了 solarNote（日照提示，不计分）和 familyWeight
  function evaluate(ctx) {
    const date = ctx.date || new Date();
    const cp = compass(ctx.facing, ctx.lat, ctx.lng, date);
    const yr = fsYear(date.getTime()), ann = annualCenter(yr);
    const yNum = parseInt(ctx.year, 10), yearKnown = isFinite(yNum) && yNum > 1800;
    const per = period(yearKnown ? yNum : yr);   // 盘：按建成（或大修）那一运起
    // 星的旺衰、零神正神、当运旺星：按现在的元运看（2026-12-07 起）。旧盘（例如八运建的）在九运里，八白是退气，
    // 八运的旺山旺向、上山下水等格局已经过运，不再算分
    const nowPer = period(yr), oldChart = per !== nowPer;
    // 没填建成（或大修）年份：按现在的元运起盘，但盘不一定对，飞星这部分（格局、山向星、水和山配星、零神正神）只算一半（2026-12-06 起）
    const kStar = yearKnown ? 1 : 0.5;
    const r2 = x => Math.round(x * 100) / 100 || 0;
    const form = analyzeForm({ lat: ctx.lat, lng: ctx.lng, facing: ctx.facing, ring: ctx.ring, osm: ctx.osm, elev: ctx.elev, decl: cp.declination });
    // 水配飞星（玄空 × 峦头、零神正神）：每个方位只算一处水（算得最多、离得最近的那处），也按距离打折（远到不计分的不算）
    const waterByDir = new Map();
    for (const it of form.items) if (it.water && it.dir != null && it.w > 0) {
      const o = waterByDir.get(it.dir);
      if (!o || it.w > o.w || (it.w === o.w && it.dist < o.dist)) waterByDir.set(it.dir, it);
    }
    const dirWaters = [...waterByDir.values()];
    const farNote = it => it.w < 1 ? T(`（${fmtDist(it.dist)}，按距离打折）`, ` (${fmtDist(it.dist)} away, reduced for distance)`) : "";
    // 全家合分方式：ctx.familyWeight = "balanced"（默认，按角色）/ "equal" / "lead"
    const familyWeightMode = ctx.familyWeight === "equal" || ctx.familyWeight === "lead" ? ctx.familyWeight : "balanced";
    // 日照提示：只给信息、不计分（太阳按真北，所以用 ctx.facing 而不是罗盘读数）
    const solarNote = solarAdvice(ctx.lat, ctx.facing);
    const methods = {};
    for (const flip of [false, true]) {
      const mag = flip ? flipDeg(cp.magnetic) : cp.magnetic;
      const ch = chart(mag, per, { replace: ctx.replace == null ? "auto" : ctx.replace });
      const v = view(ch, flip, ann);
      const notes = [];
      const note = (key, group, level, pts, text) => notes.push({ key, group, level, pts: r2(pts), text });
      if (!yearKnown) note("half", "chart", "info", 0, T(`没填建成（或大修）年份：按现在的${periodName(per)}起盘，盘不一定对，所以飞星这部分（格局、山向星、水和山配星、零神正神）只算一半分；填了年份就算足`,
        `No build (or renovation) year: the chart uses the current ${periodName(per)}, which may be wrong, so the flying-star points (pattern, facing and mountain stars, water and hills meeting the stars, zero/main spirit) count half; enter the year for full weight`));
      if (oldChart) {
        const st = STATE[starState(per, nowPer)];
        note("old", "chart", "info", 0, T(`盘按建成（或大修）的 ${yNum} 年起（${periodName(per)}）；现在是${periodName(nowPer)}（${periodStart(yr)} 年起），所以星的好坏按${periodName(nowPer)}看：${starName(nowPer)}当旺，${starName(per)}现在是${st.long}。${periodName(per)}的格局（旺山旺向、上山下水等）已经过运，不再算分`,
          `The chart is cast for ${yNum} (${periodName(per)}); it is now ${periodName(nowPer)} (since ${periodStart(yr)}), so the stars are judged by ${periodName(nowPer)}: ${starName(nowPer)} is prosperous and ${starName(per)} is now ${st.long_en}. ${periodName(per)} patterns (prosperous mountain and facing, reversed stars and so on) have passed and no longer score`));
      }
      // 1. 格局（旧盘：只跟当运旺星有关的四种格局已过运，不算分；伏吟反吟、合十、三般卦照算）
      for (const k of ch.kinds) {
        if (oldChart && PERIOD_KINDS.includes(k)) {
          const s = starName(per);
          const where = { wsw: [`${s}在坐山（山星）和向首（向星）`, `${s} was at the back (mountain star) and the front (facing star)`],
                          ssxs: [`${s}的山星在向首、向星在坐山（前后颠倒）`, `${s} was swapped (mountain star at the front, facing star at the back)`],
                          sxdx: [`两颗${s}都在向首`, `both ${s} stars were at the front`],
                          sxdz: [`两颗${s}都在坐山`, `both ${s} stars were at the back`] }[k];
          note("kind:" + k, "chart", "info", 0, T(`${kindShort(ch, nowPer)}：${periodName(per)}时${where[0]}；现在是${periodName(nowPer)}，不再算分`,
            `${kindShort(ch, nowPer)}: in ${periodName(per)}, ${where[1]}; it is now ${periodName(nowPer)}, so this no longer scores`));
          continue;
        }
        let pts = KIND_INFO[k][0];
        if (k.startsWith("f") && ch.kinds.includes("wsw") && !oldChart) pts = Math.round(pts / 2);   // 当运的旺山旺向，伏吟反吟的害处减半
        note("kind:" + k, "chart", pts > 0 ? "good" : "bad", pts * kStar, kindText(k));
      }
      if (!oldChart && !ch.kinds.some(k => PERIOD_KINDS.includes(k)))
        note("kind:none", "chart", "info", 0, T("旺星没有到坐、到向（不算旺山旺向，也不是上山下水）：吉凶主要看各宫的星和峦头配合",
                                               "The period star is at neither the front nor the back palace — judge by the palaces and the surroundings"));
      // 2. 向首的向星（财）、坐山的山星（人丁）：按现在的元运看旺衰
      const fs = ch.palaces[ch.facePalace].fac, ms = ch.palaces[ch.sitPalace].mtn;
      const fst = starState(fs, nowPer), mst = starState(ms, nowPer);
      const nowTag = oldChart ? T(`，按${periodName(nowPer)}看`, `, judged by ${periodName(nowPer)}`) : "";
      note("face-star", "chart", goodState(fst) ? "good" : badState(fst) ? "bad" : "info", (STATE[fst].pts + 1) * kStar,
           T(`向首的向星是${starName(fs)}（${STATE[fst].long}${nowTag}）：管财运、外面的机会`, `The facing star at the front is ${starName(fs)} (${STATE[fst].long_en}${nowTag}) — money and opportunities`));
      note("sit-star", "chart", goodState(mst) ? "good" : badState(mst) ? "bad" : "info", (STATE[mst].pts + 1) * kStar,
           T(`坐山的山星是${starName(ms)}（${STATE[mst].long}${nowTag}）：管人丁、健康`, `The mountain star at the back is ${starName(ms)} (${STATE[mst].long_en}${nowTag}) — health and family`));
      if (ch.line.kind !== "正向" && ch.line.kind !== "兼向")
        note("void", "chart", "bad", -6, T(`房子朝向在空亡线上（${ch.line.text}）：气不纯，飞星盘也不准，最好重新量准朝向`,
                                           `The facing is on a void line (${ch.line.text}): the chart is unreliable — measure the direction again`));
      // 3. 玄空 × 峦头：水的位置（向星旺宜见水）、山的位置（山星旺宜见山）
      let xk = 0;
      const xkNote = (key, level, pts, text) => { const p = r2(Math.max(-12 - xk, Math.min(12 - xk, pts))); xk += p; note(key, "xk", level, p, text); };
      for (const it of dirWaters) {
        const dv = v.dirs[it.dir], fst2 = starState(dv.fac, nowPer), mst2 = starState(dv.mtn, nowPer), k = kStar * it.w;
        if (goodState(fst2)) xkNote("xkw:" + it.id, "good", 3 * k, T(`${dirName(it.dir)}的水（${it.name || it.kindName}）遇到向星${starName(dv.fac)}（${stateText(fst2)}）：旺星见水，利财${farNote(it)}`,
          `Water to the ${dirName(it.dir)} meets facing star ${starName(dv.fac)} (${stateText(fst2)}): prosperous star sees water — good for money${farNote(it)}`));
        else if (badState(fst2)) xkNote("xkw:" + it.id, "warn", -2 * k, T(`${dirName(it.dir)}的水遇到向星${starName(dv.fac)}（${stateText(fst2)}）：衰星见水，不利${farNote(it)}`,
          `Water to the ${dirName(it.dir)} meets facing star ${starName(dv.fac)} (${stateText(fst2)}): a weak star sees water — unhelpful${farNote(it)}`));
        if (mst2 === "wang") xkNote("xkm:" + it.id, "warn", -3 * k, T(`${dirName(it.dir)}的山星是当运旺星${starName(dv.mtn)}，却见水：“旺山星下水”，不利健康、人丁${farNote(it)}`,
          `To the ${dirName(it.dir)} the prosperous mountain star ${starName(dv.mtn)} falls into water — hard on health and family${farNote(it)}`));
      }
      if (form.terrain) form.terrain.sectorRise.forEach((rise, i) => {
        if (rise < 10) return;
        const dv = v.dirs[i], mst2 = starState(dv.mtn, nowPer), fst2 = starState(dv.fac, nowPer);
        if (goodState(mst2)) xkNote("xkh:" + i, "good", 2 * kStar, T(`${dirName(i)}地势高（约 ${Math.round(rise)} 米），山星${starName(dv.mtn)}（${stateText(mst2)}）：旺山见山，利人丁`,
          `Higher ground to the ${dirName(i)} (about ${Math.round(rise)} m) with mountain star ${starName(dv.mtn)} (${stateText(mst2)}): good for health and family`));
        if (fst2 === "wang") xkNote("xkf:" + i, "warn", -2 * kStar, T(`${dirName(i)}地势高，但那里的向星是当运旺星${starName(dv.fac)}：“旺向星被山挡”，财气受阻`,
          `Higher ground to the ${dirName(i)} blocks the prosperous facing star ${starName(dv.fac)} — money is held back`));
      });
      // 4. 零神、正神：现在这一运的宫位（正神）宜山不宜水，对面（零神）宜水不宜山（看现在的元运，不看建成那一运）
      if (nowPer !== 5) {
        const zheng = v.dirs.findIndex(x => x.palace === nowPer), ling = v.dirs.findIndex(x => x.palace === 10 - nowPer);
        let lz = 0;
        const lzNote = (key, level, pts, text) => { const p = r2(Math.max(-6 - lz, Math.min(6 - lz, pts))); lz += p; note(key, "lz", level, p, text); };
        for (const it of dirWaters) {
          if (it.dir === ling) lzNote("lzw:" + it.id, "good", 2 * kStar * it.w, T(`水在${dirName(it.dir)}，是${periodName(nowPer)}的零神方：零神见水，吉${farNote(it)}`, `Water to the ${dirName(it.dir)}, the 'zero spirit' direction of ${periodName(nowPer)} — good${farNote(it)}`));
          if (it.dir === zheng) lzNote("lzw:" + it.id, "warn", -2 * kStar * it.w, T(`水在${dirName(it.dir)}，是${periodName(nowPer)}的正神方：正神下水，不吉${farNote(it)}`, `Water to the ${dirName(it.dir)}, the 'main spirit' direction of ${periodName(nowPer)} — unlucky${farNote(it)}`));
        }
        if (form.terrain) {
          if (form.terrain.sectorRise[zheng] >= 10) lzNote("lzh:z", "good", 1 * kStar, T(`正神方（${dirName(zheng)}）地势高：正神见山，吉`, `High ground in the main-spirit direction (${dirName(zheng)}) — good`));
          if (form.terrain.sectorRise[ling] >= 10) lzNote("lzh:l", "warn", -1 * kStar, T(`零神方（${dirName(ling)}）地势高：零神见山，不吉`, `High ground in the zero-spirit direction (${dirName(ling)}) — unlucky`));
        }
      }
      // 5. 青龙白虎：不对调 = 左青龙右白虎；对调派认为南半球左右也要互换
      if (form.terrain) {
        const lr = flip ? -form.terrain.lr : form.terrain.lr, dragon = flip ? T("右边", "right") : T("左边", "left"), tiger = flip ? T("左边", "left") : T("右边", "right");
        if (lr >= 3) note("longhu", "terrain", "good", 2, T(`青龙（${dragon}）比白虎（${tiger}）高：龙高虎低，吉`, `Green Dragon side (${dragon}) higher than White Tiger (${tiger}) — good`));
        else if (lr <= -3) note("longhu", "terrain", "warn", -2, T(`白虎（${tiger}）比青龙（${dragon}）高：虎强压龙，不吉`, `White Tiger side (${tiger}) higher than Green Dragon (${dragon}) — unlucky`));
        else note("longhu", "terrain", "info", 0, T(`青龙（${dragon}）、白虎（${tiger}）两边差不多高`, `Green Dragon (${dragon}) and White Tiger (${tiger}) sides about level`));
      }
      // 6. 梅花 × 峦头：宅卦（坐山的卦）为体，周边东西所在方位的卦为用
      // 坐山的卦：对调时 ch.mag 已经是镜像过的读数，盘里的坐宫就是对调派的宅卦
      const zhai = PALACE_TRIGRAM[ch.sitPalace];
      let mh = 0;
      const mhItems = [];
      for (const it of form.items) if (it.dir != null && (it.sha || it.good)) {
        const tri = v.dirs[it.dir].trigram;
        if (!tri) continue;
        const ty = tiyong(TRIGRAMS[zhai].el, TRIGRAMS[tri].el);
        const pts = it.sha ? ({ ysT: 1, tkY: 1, bh: 0, tsY: -1, ykT: -2 })[ty.key] : ({ ysT: 2, tkY: 1, bh: 1, tsY: -1, ykT: -1 })[ty.key];
        const p = Math.max(-5 - mh, Math.min(5 - mh, pts)); mh += p;
        mhItems.push({ id: it.id, tri, rel: ty, pts: p, sha: !!it.sha });
      }
      // 7. 八字 + 紫微斗数（支持单人 ctx.person 或全家多人 ctx.people）
      let personNotes = null, familyResults = null, familyPts = 0;
      const peopleList = Array.isArray(ctx.people) && ctx.people.length ? ctx.people
        : (ctx.person ? [{ name: T("本人", "You"), role: "self", std: ctx.person.std, flip: ctx.person.flip, useChartFlip: ctx.person.useChartFlip }] : null);
      if (peopleList && peopleList.length) {
        personNotes = [];
        familyResults = [];
        const zEl = TRIGRAMS[zhai].el, fEl = TRIGRAMS[PALACE_TRIGRAM[ch.facePalace]].el, pEl = starEl(nowPer);
        const actualFaceDir = dirIndex(cp.magnetic), actualSitDir = dirIndex(cp.magnetic + 180);
        const ZW = window.GEPZiwei;
        peopleList.forEach((member, idx) => {
          // 房子南北对调 ≠ 八字月令对调：默认都用 std，只有明确要求（useChartFlip）才用 flip
          const pv = memberPv(member, flip, ctx.useChartFlip);
          if (!pv || !Array.isArray(pv.fav) || !Array.isArray(pv.avoid)) return;
          const mNotes = [];
          let baziPts = 0;
          const prefix = peopleList.length > 1 ? `${member.name}：` : "";
          const prefixEn = peopleList.length > 1 ? `${member.name}: ` : "";
          const pn = (key, el, good, bad, label, label_en) => {
            if (pv.fav.includes(el)) {
              baziPts += good;
              mNotes.push({ key: `${key}:${idx}`, group: "person", level: "good", pts: good,
                            text: T(`${prefix}${label}五行${elName(el)}合八字喜用神`, `${prefixEn}${label_en} (${elName(el)}) matches BaZi favourable elements`) });
            } else if (pv.avoid.includes(el)) {
              baziPts -= bad;
              mNotes.push({ key: `${key}:${idx}`, group: "person", level: "warn", pts: -bad,
                            text: T(`${prefix}${label}五行${elName(el)}逢八字忌神`, `${prefixEn}${label_en} (${elName(el)}) is a BaZi element to avoid`) });
            } else {
              mNotes.push({ key: `${key}:${idx}`, group: "person", level: "info", pts: 0,
                            text: T(`${prefix}${label}五行${elName(el)}对八字中性`, `${prefixEn}${label_en} (${elName(el)}) is neutral for BaZi`) });
            }
          };
          pn("p-sit", zEl, 5, 4, `宅卦（坐${tName(zhai)}）`, `Home trigram (sitting ${tName(zhai)})`);
          pn("p-face", fEl, 3, 2, `向首（${tName(PALACE_TRIGRAM[ch.facePalace])}）`, `Facing trigram (${tName(PALACE_TRIGRAM[ch.facePalace])})`);
          pn("p-period", pEl, 2, 2, `当运旺星${starName(nowPer)}`, `Period star ${starName(nowPer)}`);

          let ziweiPts = 0;
          const zwChart = memberZw(member, flip, ctx.useChartFlip);
          if (ZW && zwChart) {
            const zm = ZW.matchHouse(zwChart, { faceDir: actualFaceDir, sitDir: actualSitDir, flip });
            ziweiPts = zm.pts;
            for (const zn of zm.notes) {
              mNotes.push({ key: `zw:${idx}:${mNotes.length}`, group: "person", level: zn.level, pts: zn.pts,
                            text: (peopleList.length > 1 ? T(`${member.name}：`, `${member.name}: `) : "") + zn.text });
            }
          }
          const totalPts = Math.max(-10, Math.min(12, baziPts + ziweiPts));
          familyResults.push({ name: member.name, role: member.role || "self", baziPts, ziweiPts, totalPts, notes: mNotes });
        });
        if (familyResults.length === 1) {
          familyPts = familyResults[0].totalPts;
          for (const n of familyResults[0].notes) notes.push(n);
        } else if (familyResults.length > 1) {
          // 全家合分（2026-12-19 起）：默认 "balanced" 按角色加权（和反向选房一样）；"equal" 每人一样；
          // "lead" = 以前的算法（第一个人 50% + 全家平均 50%，两人时第一个人实际占 75%）
          if (familyWeightMode === "lead") {
            const avgAll = familyResults.reduce((s, r) => s + r.totalPts, 0) / familyResults.length;
            familyPts = Math.max(-10, Math.min(12, Math.round(familyResults[0].totalPts * 0.5 + avgAll * 0.5)));
          } else {
            const ws = familyResults.map(r => familyWeightMode === "equal" ? 1 : (ROLE_WEIGHT[r.role] || 0.75));
            const wSum = ws.reduce((a, b) => a + b, 0) || 1;
            familyPts = Math.max(-10, Math.min(12, Math.round(familyResults.reduce((s, r, i) => s + r.totalPts * ws[i], 0) / wSum)));
            familyResults.forEach((r, i) => { r.weight = Math.round(ws[i] / wSum * 1000) / 1000; });
          }
          for (const r of familyResults) {
            const lvl = r.totalPts >= 3 ? "good" : r.totalPts <= -3 ? "warn" : "info";
            const summaryText = T(
              `${r.name}：八字 ${r.baziPts >= 0 ? "+" : "−"}${Math.abs(r.baziPts)}${r.ziweiPts || peopleList.some(x => x.zwStd) ? `、紫微 ${r.ziweiPts >= 0 ? "+" : "−"}${Math.abs(r.ziweiPts)}` : ""} → 合计 ${r.totalPts >= 0 ? "+" : "−"}${Math.abs(r.totalPts)}`,
              `${r.name}: BaZi ${r.baziPts >= 0 ? "+" : "−"}${Math.abs(r.baziPts)}${r.ziweiPts || peopleList.some(x => x.zwStd) ? `, Zi Wei ${r.ziweiPts >= 0 ? "+" : "−"}${Math.abs(r.ziweiPts)}` : ""} → total ${r.totalPts >= 0 ? "+" : "−"}${Math.abs(r.totalPts)}`
            );
            notes.push({ key: `fam:${r.name}`, group: "personSummary", level: lvl, pts: r.totalPts, text: summaryText });
          }
        }
        personNotes = notes.filter(n => n.group === "person" || n.group === "personSummary");
      }
      // 合计：60 分起，峦头（不分南北的）最多加 25、最多扣 40（2026-12-06 以前是 ±25：几种煞同时有时扣不下去）
      const formPts = r2(Math.max(-40, Math.min(25, form.items.reduce((s, it) => s + (it.pts || 0), 0))));
      const sum = g => r2(notes.filter(n => n.group === g).reduce((s, n) => s + n.pts, 0));
      const parts = { chart: sum("chart"), form: formPts, xk: sum("xk"), lz: sum("lz"), terrain: sum("terrain"), meihua: mh, person: familyPts };
      let score = Math.max(0, Math.min(100, Math.round(60 + Object.values(parts).reduce((a, b) => a + b, 0))));
      // 峦头优先（先看峦头、后看理气）：有重煞时总分最多 SEVERE_CAP，飞星、八字再好也拉不上去
      const severe = form.items.filter(it => it.severe);
      const cap = severe.length ? { max: SEVERE_CAP, before: score, applied: score > SEVERE_CAP,
                                    items: severe.map(it => ({ id: it.id, title: it.title, dist: it.dist, dir: it.dir })) } : null;
      if (cap && cap.applied) score = SEVERE_CAP;
      methods[flip ? "flip" : "std"] = { flip, mag, chart: ch, view: v, notes, mhItems, zhai, score, parts, cap, personNotes, familyResults,
                                         familyWeight: familyResults && familyResults.length > 1 ? familyWeightMode : null };
    }
    // period = 起盘用的元运（建成那一运），nowPeriod = 现在的元运（看星的旺衰、零神正神、房间用法时用它）
    // solarNote：日照提示（不计分，pts 恒为 0）；form.solarNote 也放一份，方便只拿 form 的地方用
    form.solarNote = solarNote;
    return { compass: cp, period: per, nowPeriod: nowPer, fsYear: yr, annual: ann, form, methods, date, yearKnown, solarNote, familyWeight: familyWeightMode };
  }

  // 各方位适合做什么 & 适合哪位家人（按某一套方法的盘）：卧室、书房看山星；大门、客厅看向星；凶星的方位放厕所、储物
  function roomAdvice(dv, per, personEls, peopleList, dirIdx, flip) {
    const ms = starState(dv.mtn, per), fs = starState(dv.fac, per), c = combo(dv.mtn, dv.fac);
    const uses = [];
    if (goodState(ms)) uses.push(T("卧室、书房", "bedroom, study"));
    if (goodState(fs)) uses.push(T("大门、客厅、办公", "front door, living room, office"));
    if (!goodState(ms) && !goodState(fs) && (badState(ms) || badState(fs))) uses.push(T("厕所、储物、车库", "toilet, storage, garage"));
    const quiet = dv.mtn === 5 || dv.fac === 5 || dv.annual === 5 || dv.annual === 2 || (dv.mtn === 2 && dv.fac === 2);
    let score = (STATE[ms].pts + STATE[fs].pts) / 2 + (c ? c.score : 0);
    const triEl = TRIGRAMS[dv.trigram].el;
    let personal = 0;
    const forWho = { sleep: [], study: [], avoid: [] };
    if (Array.isArray(peopleList) && peopleList.length && dirIdx != null) {
      let sumP = 0;
      for (const m of peopleList) {
        const pv = memberPv(m, flip);   // 和 evaluate 一样：房子对调不连带对调八字（除非 m.useChartFlip）
        if (!pv) continue;
        const zw = memberZw(m, flip);
        const zd = zw ? (flip ? zw.dirsFlip : zw.dirsStd) : null;
        const baziFav = pv.fav.includes(triEl), baziAvoid = pv.avoid.includes(triEl);
        const zwFav = zd ? zd.favDirs.includes(dirIdx) : false;
        const zwStudy = zd ? zd.studyDirs.includes(dirIdx) : false;
        const zwJi = zd ? zd.jiDir === dirIdx : false;
        const pScore = (baziFav ? 1 : baziAvoid ? -1 : 0) + (zwFav ? 0.5 : 0) - (zwJi ? 0.5 : 0);
        sumP += pScore;
        if ((goodState(ms) || ms === "tui") && !badState(ms) && (baziFav || (zwFav && !baziAvoid)) && !zwJi) {
          forWho.sleep.push(m.name);
        }
        const starStudy = dv.mtn === 4 || dv.fac === 4 || (dv.mtn === 1 && dv.fac === 4) || (dv.mtn === 4 && dv.fac === 1);
        // 读书位不放在生年化忌方（原来文昌、化科和化忌同方位时，会同时说"适合读书"又说"化忌方"）
        if (!badState(ms) && !zwJi && ((zwStudy && !baziAvoid) || (m.role === "child" && (baziFav || starStudy)))) {
          forWho.study.push(m.name);
        }
        if ((baziAvoid && zwJi) || (badState(ms) && baziAvoid)) {
          forWho.avoid.push(m.name);
        }
      }
      personal = sumP / peopleList.length;
    } else if (personEls) {
      personal = personEls.fav.includes(triEl) ? 1 : personEls.avoid.includes(triEl) ? -1 : 0;
    }
    score += personal * 0.5;
    return { ms, fs, combo: c, uses, quiet, score, personal, forWho };
  }

  // ============================================================
  //  找房页面的接口：候选房源的「风水」一行 + 地图上的「风水」图层
  // ============================================================
  // 风水页对某个候选房源调过的朝向（真北度数）、建成年份：按候选房源 id 存在浏览器里。
  // 风水页写，找房页只读（两页都开着时不会互相覆盖找房页的资料）
  const HH_KEY = "ge_p_fengshui_hh";
  const hhAll = () => { try { return JSON.parse(localStorage.getItem(HH_KEY) || "{}") || {}; } catch (e) { return {}; } };
  const hhOverride = id => (id && hhAll()[id]) || null;
  function setHhOverride(id, val) {
    if (!id) return;
    try {
      const all = hhAll();
      if (val && (val.facing != null || val.year)) all[id] = { facing: val.facing != null ? Math.round(val.facing * 10) / 10 : null, year: val.year || "", at: Date.now() };
      else delete all[id];
      localStorage.setItem(HH_KEY, JSON.stringify(all));
    } catch (e) {}
  }
  const escHtml = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  // 一次只查一间（OpenStreetMap 的公开服务器很忙，候选房源多的时候不要同时发很多请求）
  let fsQueue = Promise.resolve();
  const enqueue = fn => { const p = fsQueue.then(fn, fn); fsQueue = p.catch(() => {}); return p; };

  // 候选房源的风水摘要。cand = 找房页的候选房源 { id, no, pt: [经度, 纬度], ring, address }
  // 返回 { level, text, detail, fs }：level / text / detail 和找房页其他检查一样；fs 是画地图图层和排序用的数据
  function check(cand) {
    return enqueue(async () => {
      const [lng, lat] = cand.pt;
      const [osmR, elevR] = await Promise.allSettled([fetchSurroundings(lat, lng), fetchElevation(lat, lng)]);
      if (osmR.status !== "fulfilled") throw osmR.reason;
      const osm = osmR.value.elements, elev = elevR.status === "fulfilled" ? elevR.value : null;
      const ov = hhOverride(cand.id) || {};
      let facing = ov.facing, how = "manual", est = null;
      if (facing == null) {
        est = estimateFacing({ lat, lng, ring: cand.ring, osm, address: cand.address });
        if (!est) return { v: SCORE_VERSION, level: "info", text: T("附近找不到路，估计不了朝向", "No street nearby, so the facing can't be estimated"),
                           detail: T("点「风水详情」到风水页手动设定朝向。", "Use 'Feng shui details' to set the facing by hand.") };
        facing = est.deg; how = est.how;
      }
      const yr = parseInt(ov.year, 10), hasYear = isFinite(yr) && yr > 1800;
      const ev = evaluate({ lat, lng, facing, year: hasYear ? yr : null, ring: cand.ring, osm, elev });
      const S = ev.methods.std, F = ev.methods.flip, cp = ev.compass;
      const kindTxt = kindShort(S.chart, ev.nowPeriod), oldChart = ev.period !== ev.nowPeriod;
      const items = ev.form.items;
      const bad = items.filter(i => i.level === "bad" || i.level === "warn").sort((a, b) => a.pts - b.pts);
      const good = items.filter(i => i.level === "good").sort((a, b) => b.pts - a.pts);
      let level = S.score >= 70 ? "ok" : S.score >= 58 ? "info" : S.score >= 45 ? "warn" : "bad";
      if (items.some(i => i.level === "bad") && (level === "ok" || level === "info")) level = "warn";   // 有明显的煞，至少标「注意」
      if (S.cap) level = "bad";   // 有重煞（门口的路冲等）：红色
      const where = i => i.dir != null ? T(`（${dirName(i.dir)} ${fmtDist(i.dist)}）`, ` (${dirName(i.dir)}, ${fmtDist(i.dist)})`) : "";
      // 分数拆开写：峦头（周边形势 + 青龙白虎）、飞星（格局、山向星、水和山配星、零神正神）、梅花；找房页不算八字（出生资料只在风水页）
      const P = S.parts, landPts = P.form + P.terrain, starPts = P.chart + P.xk + P.lz;
      const sg = x => (x >= 0 ? "+" : "−") + Math.round(Math.abs(x) * 10) / 10;
      const scoreLine = T(`分数（不对调）：60 起，峦头 ${sg(landPts)}、飞星 ${sg(starPts)}、梅花 ${sg(P.meihua)}，共 ${S.score} 分${S.cap && S.cap.applied ? `（本来 ${S.cap.before} 分，有重煞，最多 ${S.cap.max} 分）` : ""}。`,
                          `Score (standard): 60 to start, landforms ${sg(landPts)}, flying stars ${sg(starPts)}, Meihua ${sg(P.meihua)} = ${S.score}${S.cap && S.cap.applied ? ` (would be ${S.cap.before}; capped at ${S.cap.max} for a severe harm)` : ""}.`);
      const capLine = S.cap && T(`重煞：${S.cap.items.map(i => i.title + where(i)).join("；")}。先看峦头、后看理气：有这样的煞，飞星再好总分也最多 ${S.cap.max} 分。`,
                                 `Severe harm: ${S.cap.items.map(i => i.title + where(i)).join("; ")}. Landforms come first: with a harm like this the score is capped at ${S.cap.max}, however good the flying stars are.`);
      const deg = Math.round(norm(facing));
      const road = est && est.road ? est.road : T("门前的路", "the street");
      const facingLine = how === "manual" ? T(`朝向：用你在风水页设定的 ${deg}°。`, `Facing: the ${deg}° you set on the Feng shui page.`)
        : how === "lot" ? T(`朝向：按地块对着 ${road} 的那条边自动估计（${deg}°），不对的话点「风水详情」调整。`, `Facing: estimated from the lot boundary facing ${road} (${deg}°); use 'Feng shui details' if that's wrong.`)
        : T(`朝向：按门前的 ${road} 自动估计（${deg}°），不对的话点「风水详情」调整。`, `Facing: estimated from ${road} in front (${deg}°); use 'Feng shui details' if that's wrong.`);
      const fsy = ms => { const p = S.chart.palaces[ms ? S.chart.sitPalace : S.chart.facePalace][ms ? "mtn" : "fac"]; return starName(p) + T(`（${stateText(starState(p, ev.nowPeriod))}）`, ` (${stateText(starState(p, ev.nowPeriod))})`); };
      const lines = [
        facingLine,
        T(`飞星：按${periodName(ev.period)}起盘${hasYear ? `（建成 ${yr} 年）` : "（没填建成年份，按现在的元运，所以飞星的分只算一半；可在风水页填）"}${oldChart ? `，星的好坏按现在的${periodName(ev.nowPeriod)}看` : ""}，${kindTxt}；向首向星${fsy(false)}，坐山山星${fsy(true)}。`,
          `Flying stars: ${periodName(ev.period)} chart${hasYear ? ` (built ${yr})` : " (no build year — current period used, so flying-star points count half; set it on the Feng shui page)"}${oldChart ? `, stars judged by the current ${periodName(ev.nowPeriod)}` : ""}, ${kindTxt}; facing star at the front ${fsy(false)}, mountain star at the back ${fsy(true)}.`),
        scoreLine
      ];
      if (capLine) lines.push(capLine);
      if (bad.length) lines.push(T("要注意：", "Watch: ") + bad.slice(0, 3).map(i => i.title + where(i)).join(T("；", "; ")) + T("。", "."));
      if (good.length) lines.push(T("好的地方：", "Good: ") + good.slice(0, 2).map(i => i.title + where(i)).join(T("；", "; ")) + T("。", "."));
      lines.push(T("这个分数只看得到地图上的东西（路、水、地形、周边设施、朝向），看不到邻居、房子本身的状况和室内格局。",
                   "The score only sees what's on the map (streets, water, terrain, nearby places, facing) — not the neighbours, the condition of the house or its layout."));
      lines.push(T("全家八字、紫微、梅花和各方位用法，点「风水详情」看。", "For family BaZi, Zi Wei, Meihua and room-by-room advice, open 'Feng shui details'."));
      // 地图图层用：房子点、朝向、磁偏角、周边要注意 / 好的东西的位置
      const mapItems = [...bad.slice(0, 10), ...good.slice(0, 4)].filter(i => i.geo && i.geo[0] && i.geo[0].length).map(i => {
        const g = i.geo[0];
        return { level: i.level, title: i.title, where: where(i).trim(), at: g[g.length > 1 ? 1 : 0].map(v => +v.toFixed(6)), line: g.length > 1 ? g.map(p => p.map(v => +v.toFixed(6))) : null };
      });
      return {
        v: SCORE_VERSION,
        level,
        text: T(`${cp.label} · 不对调 ${S.score} / 对调 ${F.score} 分`, `${cp.label} · standard ${S.score} / flipped ${F.score}`) +
              (S.cap ? T(`；${S.cap.items[0].title}（重煞，最多 ${S.cap.max} 分）`, `; ${S.cap.items[0].title} (severe — capped at ${S.cap.max})`)
                     : bad.length ? T(`；${bad[0].title}`, `; ${bad[0].title}`) : ""),
        detail: lines.join("\n"),
        fs: { lat, lng, facing: Math.round(norm(facing) * 10) / 10, how, decl: Math.round(cp.declination * 10) / 10, year: hasYear ? yr : null,
              std: S.score, flip: F.score, cap: S.cap ? S.cap.max : null, items: mapItems }
      };
    });
  }

  // 地图上的「风水」图层：每个查过风水的候选房源画朝向箭头（红）、坐方虚线（灰）、罗盘八方分界线，
  // 以及周边要注意（红点）/ 好的（绿点）东西；随地图缩放调整长短。候选房源更新后调用 layer.refresh()
  function mapLayer({ state, L }) {
    const COLORS = { good: "#1a7f37", info: "#2a62c9", warn: "#b25e00", bad: "#c9302c" };
    const Layer = L.LayerGroup.extend({
      onAdd(m) { L.LayerGroup.prototype.onAdd.call(this, m); this.h = () => this.refresh(); m.on("zoomend", this.h); this.refresh(); },
      onRemove(m) { m.off("zoomend", this.h); this.clearLayers(); L.LayerGroup.prototype.onRemove.call(this, m); },
      refresh() {
        this.clearLayers();
        const m = this._map; if (!m) return;
        const k = Math.max(0.35, Math.min(3, Math.pow(2, 18 - m.getZoom())));
        for (const c of state.candidates || []) {
          const d = c.fengshui && c.fengshui.fs; if (!d) continue;
          const dest = (deg, mm) => [d.lat + mm * Math.cos(deg * RAD) / 110540, d.lng + mm * Math.sin(deg * RAD) / (111320 * Math.cos(d.lat * RAD))];
          const a = [d.lat, d.lng];
          for (let i = 0; i < 8; i++)
            this.addLayer(L.polyline([a, dest(i * 45 + 22.5 + d.decl, 70 * k)], { color: LUO_COLOR, weight: 1.2, opacity: 0.75, dashArray: "2 5", interactive: false }));
          this.addLayer(L.polyline([a, dest(d.facing + 180, 22 * k)], { color: "#6b6a66", weight: 3, dashArray: "5 5", interactive: false }));
          this.addLayer(L.polyline([a, dest(d.facing, 34 * k)], { color: LUO_COLOR, weight: 4, interactive: false }));
          this.addLayer(L.polygon([dest(d.facing, 43 * k), dest(d.facing - 10, 30 * k), dest(d.facing + 10, 30 * k)],
            { color: LUO_COLOR, weight: 1, fillColor: LUO_COLOR, fillOpacity: 1, interactive: false }));
          for (const it of d.items || []) {
            if (it.line) this.addLayer(L.polyline(it.line, { color: COLORS[it.level], weight: 3, opacity: 0.8, dashArray: "8 6", interactive: false }));
            this.addLayer(L.circleMarker(it.at, { radius: 7, color: "#fff", weight: 2, fillColor: COLORS[it.level] || "#6b6a66", fillOpacity: 1 })
              .bindPopup(`<b>#${escHtml(c.no)} ${escHtml(it.title)}</b>${it.where ? `<br>${escHtml(it.where)}` : ""}`, { maxWidth: 260 }));
          }
        }
      }
    });
    return new Layer();
  }

  window.FengShui = {
    version: "0.5",
    scoreVersion: SCORE_VERSION, SEVERE_CAP, waterWeight,   // 分数规则的版本（找房页存着的结果不一样就重查）、重煞封顶、水按距离打折
    ROLE_WEIGHT, memberPv, memberZw, solarAdvice,           // 全家角色权重、家人八字 / 紫微取哪一套（默认 std）、日照提示（不计分）
    ZHENG_MAX, VOID_EDGE, relPos,
    ready: true,   // 找房页面会显示「风水」一行和地图图层
    TRIGRAMS, TRIGRAM_ORDER, MOUNTAINS, DIR8, DIR8_EN, ELEMENTS, ELEMENTS_EN,
    norm, dir8, dirIndex, dirName, mountainAt, mName, tName, elName, lineInfo, geomag, declination, compass, bearing, luopanSvg, mapLuopanSvg, LUO_COLOR,
    // 玄空飞星
    DIR_PALACE, PALACE_DIR, PALACE_TRIGRAM, STARS, STATE, KIND_INFO, period, periodStart, periodName, flyStars, chart, kindText,
    starName, starEl, starState, stateText, goodState, badState, combo, annualCenter, fsYear, flipDeg, mirrorDir, view, roomAdvice,
    nowPeriod, PERIOD_KINDS, kindShort,   // 现在的元运；只跟元运有关的四种格局；格局简称（旧盘写「已过运」）
    // 梅花易数
    cast, castByTime, castByNumber, hexagram, tiyong, HEX,
    // 峦头
    fetchSurroundings, fetchElevation, analyzeForm, estimateFacing, streetFromAddress, projector, parseOsm, nearestOnLine, POI_TYPES, relText, fmtDist,
    evaluate,
    // 找房页面的接口
    //   check(candidate)：候选房源「风水」那一行（异步，会查 OpenStreetMap 和地形），返回 { level, text, detail, fs }
    //   mapLayer({ map, state, L })：地图上的「风水」图层，有 refresh()
    //   hhOverride(id) / setHhOverride(id, { facing, year })：风水页给某个候选房源调过的朝向和建成年份
    check, mapLayer, HH_KEY, hhOverride, setHhOverride
  };
})();
