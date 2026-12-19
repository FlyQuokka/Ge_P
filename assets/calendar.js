// 历法（风水页面用）：二十四节气、农历、八字四柱。放置位置：仓库里的 assets/calendar.js
//
// 全部在浏览器里算，不连网，出生资料不会离开你的电脑或手机。
//   · 太阳位置：VSOP87 行星理论的简化版（天文算法书 Meeus《Astronomical Algorithms》附录里的项），
//     节气时刻误差约 1 分钟以内（已用天文台公布的春分、夏至、冬至、立春时刻核对）
//   · 朔（初一）：Meeus 第 49 章的算法，误差几秒钟
//   · 农历规则（现行国家标准 GB/T 33661-2017）：按北京时间定日；冬至所在的月是十一月；
//     两个冬至之间有 13 个月时，第一个没有中气的月是闰月
//   · 八字：年柱以立春换年，月柱以"节"换月，日柱按儒略日排 60 甲子，时柱按五鼠遁；
//     出生时间按出生地的时区换算（含历史夏令时），可以选用真太阳时
(function () {
  "use strict";
  const RAD = Math.PI / 180;
  const norm = d => ((d % 360) + 360) % 360;
  const T = window.T || (zh => zh);

  const STEMS = "甲乙丙丁戊己庚辛壬癸";
  const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
  const STEMS_PY = ["Jia", "Yi", "Bing", "Ding", "Wu", "Ji", "Geng", "Xin", "Ren", "Gui"];
  const BRANCHES_PY = ["Zi", "Chou", "Yin", "Mao", "Chen", "Si", "Wu", "Wei", "Shen", "You", "Xu", "Hai"];
  const ZODIAC = "鼠牛虎兔龙蛇马羊猴鸡狗猪";
  const ZODIAC_EN = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
  // 二十四节气，从春分（太阳黄经 0°）开始每 15° 一个；双数（0°、30°……）是"中气"，单数是"节"
  const TERMS = ["春分", "清明", "谷雨", "立夏", "小满", "芒种", "夏至", "小暑", "大暑", "立秋", "处暑", "白露",
                 "秋分", "寒露", "霜降", "立冬", "小雪", "大雪", "冬至", "小寒", "大寒", "立春", "雨水", "惊蛰"];
  const TERMS_EN = ["Spring Equinox", "Clear and Bright", "Grain Rain", "Start of Summer", "Grain Buds", "Grain in Ear",
                    "Summer Solstice", "Minor Heat", "Major Heat", "Start of Autumn", "End of Heat", "White Dew",
                    "Autumn Equinox", "Cold Dew", "Frost's Descent", "Start of Winter", "Minor Snow", "Major Snow",
                    "Winter Solstice", "Minor Cold", "Major Cold", "Start of Spring", "Rain Water", "Awakening of Insects"];
  const termName = deg => { const i = Math.round(norm(deg) / 15) % 24; return T(TERMS[i], TERMS_EN[i]); };

  // ---------- 儒略日（天文学用的连续日数）----------
  const jdFromMs = ms => ms / 86400000 + 2440587.5;
  const msFromJd = jd => (jd - 2440587.5) * 86400000;
  // 某个"当地时间"（已经加上时区的毫秒数）那一天的儒略日数（中午为准）
  const jdnFromLocalMs = ms => Math.floor(ms / 86400000) + 2440588;

  // ΔT：地球自转不均匀造成的"力学时 − 世界时"（秒）。表格取自 NASA / IERS 公布值，中间按直线插值
  const DT = [[1800, 13.7], [1850, 7.1], [1870, 1.6], [1880, -5.4], [1890, -5.9], [1900, -2.7], [1910, 10.4],
              [1920, 21.2], [1930, 24.0], [1940, 24.3], [1950, 29.1], [1960, 33.2], [1970, 40.2], [1980, 50.5],
              [1990, 56.9], [2000, 63.8], [2010, 66.1], [2020, 69.4], [2025, 69.2], [2030, 70.0], [2050, 75], [2100, 95]];
  function deltaT(year) {
    if (year <= DT[0][0]) { const u = (year - 1820) / 100; return -20 + 32 * u * u; }
    for (let i = 1; i < DT.length; i++) if (year <= DT[i][0]) {
      const [y0, v0] = DT[i - 1], [y1, v1] = DT[i];
      return v0 + (v1 - v0) * (year - y0) / (y1 - y0);
    }
    const u = (year - 1820) / 100; return -20 + 32 * u * u;
  }
  const yearOfJd = jd => 2000 + (jd - 2451545) / 365.25;
  const ttFromUt = jd => jd + deltaT(yearOfJd(jd)) / 86400;

  // ---------- 太阳视黄经（度）：VSOP87 地球日心黄经的简化版 + FK5 修正 + 章动 + 光行差 ----------
  // 每项 [A, B, C]：A × cos(B + C × τ)，τ = 离 J2000 的儒略千年数；结果 ÷ 10⁸ 得弧度
  const L0 = [[175347046, 0, 0], [3341656, 4.6692568, 6283.07585], [34894, 4.6261, 12566.1517], [3497, 2.7441, 5753.3849],
    [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715], [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097],
    [1324, 0.7425, 11506.7698], [1273, 2.0371, 529.691], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927],
    [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694], [753, 2.533, 5507.553], [505, 4.583, 18849.228],
    [492, 4.205, 775.523], [357, 2.92, 0.067], [317, 5.849, 11790.629], [284, 1.899, 796.298], [271, 0.315, 10977.079],
    [243, 0.345, 5486.778], [206, 4.806, 2544.314], [205, 1.869, 5573.143], [202, 2.458, 6069.777], [156, 0.833, 213.299],
    [132, 3.411, 2942.463], [126, 1.083, 20.775], [115, 0.645, 0.98], [103, 0.636, 4694.003], [102, 0.976, 15720.839],
    [102, 4.267, 7.114], [99, 6.21, 2146.17], [98, 0.68, 155.42], [86, 5.98, 161000.69], [85, 1.3, 6275.96],
    [85, 3.67, 71430.7], [80, 1.81, 17260.15], [79, 3.04, 12036.46], [75, 1.76, 5088.63], [74, 3.5, 3154.69],
    [74, 4.68, 801.82], [70, 0.83, 9437.76], [62, 3.98, 8827.39], [61, 1.82, 7084.9], [57, 2.78, 6286.6],
    [56, 4.39, 14143.5], [56, 3.47, 6279.55], [52, 0.19, 12139.55], [52, 1.33, 1748.02], [51, 0.28, 5856.48],
    [49, 0.49, 1194.45], [41, 5.37, 8429.24], [41, 2.4, 19651.05], [39, 6.17, 10447.39], [37, 6.04, 10213.29],
    [37, 2.57, 1059.38], [36, 1.71, 2352.87], [36, 1.78, 6812.77], [33, 0.59, 17789.85], [30, 0.44, 83996.85],
    [30, 2.74, 1349.87], [25, 3.16, 4690.48]];
  const L1 = [[628331966747, 0, 0], [206059, 2.678235, 6283.07585], [4303, 2.6351, 12566.1517], [425, 1.59, 3.523],
    [119, 5.796, 26.298], [109, 2.966, 1577.344], [93, 2.59, 18849.23], [72, 1.14, 529.69], [68, 1.87, 398.15],
    [67, 4.41, 5507.55], [59, 2.89, 5223.69], [56, 2.17, 155.42], [45, 0.4, 796.3], [36, 0.47, 775.52], [29, 2.65, 7.11],
    [21, 5.34, 0.98], [19, 1.85, 5486.78], [19, 4.97, 213.3], [17, 2.99, 6275.96], [16, 0.03, 2544.31],
    [16, 1.43, 2146.17], [15, 1.21, 10977.08], [12, 2.83, 1748.02], [12, 3.26, 5088.63], [12, 5.27, 1194.45],
    [12, 2.08, 4694], [11, 0.77, 553.57], [10, 1.3, 6286.6], [10, 4.24, 1349.87], [9, 2.7, 242.73], [9, 5.64, 951.72],
    [8, 5.3, 2352.87], [6, 2.65, 9437.76], [6, 4.67, 4690.48]];
  const L2 = [[52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.152], [27, 0.05, 3.52], [16, 5.19, 26.3],
    [16, 3.68, 155.42], [10, 0.76, 18849.23], [9, 2.06, 77713.77], [7, 0.83, 775.52], [5, 4.66, 1577.34],
    [4, 1.03, 7.11], [4, 3.44, 5573.14], [3, 5.14, 796.3], [3, 6.05, 5507.55], [3, 1.19, 242.73], [3, 6.12, 529.69],
    [3, 0.31, 398.15], [3, 2.28, 553.57], [2, 4.38, 5223.69], [2, 3.75, 0.98]];
  const L3 = [[289, 5.844, 6283.076], [35, 0, 0], [17, 5.49, 12566.15], [3, 5.2, 155.42], [1, 4.72, 3.52],
    [1, 5.3, 18849.23], [1, 5.97, 242.73]];
  const L4 = [[114, 3.142, 0], [8, 4.13, 6283.08], [1, 3.84, 12566.15]];
  const L5 = [[1, 3.14, 0]];
  const series = (terms, tau) => { let s = 0; for (const [a, b, c] of terms) s += a * Math.cos(b + c * tau); return s; };
  function sunLongitude(jde) {
    const tau = (jde - 2451545) / 365250, t = tau * 10;
    const L = (series(L0, tau) + tau * (series(L1, tau) + tau * (series(L2, tau) + tau * (series(L3, tau) +
              tau * (series(L4, tau) + tau * series(L5, tau)))))) / 1e8;
    let lon = L / RAD + 180 - 0.09033 / 3600;                       // 地心黄经，换到 FK5 坐标
    const om = (125.04452 - 1934.136261 * t) * RAD;                 // 月球升交点
    const ls = (280.4665 + 36000.7698 * t) * RAD, lm = (218.3165 + 481267.8813 * t) * RAD;
    lon += (-17.20 * Math.sin(om) - 1.32 * Math.sin(2 * ls) - 0.23 * Math.sin(2 * lm) + 0.21 * Math.sin(2 * om)) / 3600;   // 章动
    const m = (357.52911 + 35999.05029 * t) * RAD;
    const r = 1.000140 - 0.016708 * Math.cos(m) - 0.000139 * Math.cos(2 * m);   // 日地距离（天文单位）
    lon += -20.4898 / 3600 / r;                                    // 光行差
    return norm(lon);
  }
  const sunLongitudeAt = ms => sunLongitude(ttFromUt(jdFromMs(ms)));

  // 某一年里太阳黄经到达 deg 度的时刻（儒略日，世界时）。小寒 285° … 惊蛰 345° 在 1–3 月，其余在 3–12 月
  const termCache = new Map();
  function termJd(year, deg) {
    const key = year * 1000 + deg;
    if (termCache.has(key)) return termCache.get(key);
    const a = norm(deg);
    let jd = jdFromMs(Date.UTC(year, 2, 20, 12)) + (a >= 285 ? a - 360 : a) * 365.2422 / 360;
    for (let i = 0; i < 8; i++) {
      const diff = ((a - sunLongitude(ttFromUt(jd)) + 540) % 360) - 180;
      jd += diff * 365.2422 / 360;
      if (Math.abs(diff) < 1e-7) break;
    }
    termCache.set(key, jd);
    return jd;
  }
  const termMs = (year, deg) => msFromJd(termJd(year, deg));

  // ---------- 朔（新月）时刻：Meeus 第 49 章，k = 离 2000 年 1 月 6 日那次新月的月数 ----------
  function newMoonJde(k) {
    const t = k / 1236.85, t2 = t * t, t3 = t2 * t, t4 = t3 * t, s = Math.sin;
    let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * t2 - 0.00000015 * t3 + 0.00000000073 * t4;
    const e = 1 - 0.002516 * t - 0.0000074 * t2;
    const m = (2.5534 + 29.1053567 * k - 0.0000014 * t2 - 0.00000011 * t3) * RAD;
    const mp = (201.5643 + 385.81693528 * k + 0.0107582 * t2 + 0.00001238 * t3 - 0.000000058 * t4) * RAD;
    const f = (160.7108 + 390.67050284 * k - 0.0016118 * t2 - 0.00000227 * t3 + 0.000000011 * t4) * RAD;
    const om = (124.7746 - 1.56375588 * k + 0.0020672 * t2 + 0.00000215 * t3) * RAD;
    jde += -0.40720 * s(mp) + 0.17241 * e * s(m) + 0.01608 * s(2 * mp) + 0.01039 * s(2 * f) + 0.00739 * e * s(mp - m)
      - 0.00514 * e * s(mp + m) + 0.00208 * e * e * s(2 * m) - 0.00111 * s(mp - 2 * f) - 0.00057 * s(mp + 2 * f)
      + 0.00056 * e * s(2 * mp + m) - 0.00042 * s(3 * mp) + 0.00042 * e * s(m + 2 * f) + 0.00038 * e * s(m - 2 * f)
      - 0.00024 * e * s(2 * mp - m) - 0.00017 * s(om) - 0.00007 * s(mp + 2 * m) + 0.00004 * s(2 * mp - 2 * f)
      + 0.00004 * s(3 * m) + 0.00003 * s(mp + m - 2 * f) + 0.00003 * s(2 * mp + 2 * f) - 0.00003 * s(mp + m + 2 * f)
      + 0.00003 * s(mp - m + 2 * f) - 0.00002 * s(mp - m - 2 * f) - 0.00002 * s(3 * mp + m) + 0.00002 * s(4 * mp);
    const A = [[299.77, 0.107408, -0.009173], [251.88, 0.016321], [251.83, 26.651886], [349.42, 36.412478], [84.66, 18.206239],
               [141.74, 53.303771], [207.14, 2.453732], [154.84, 7.30686], [34.52, 27.261239], [207.19, 0.121824],
               [291.34, 1.844379], [161.72, 24.198154], [239.56, 25.513099], [331.55, 3.592518]];
    const AC = [0.000325, 0.000165, 0.000164, 0.000126, 0.00011, 0.000062, 0.00006, 0.000056, 0.000047, 0.000042,
                0.00004, 0.000037, 0.000035, 0.000023];
    A.forEach(([a, b, c], i) => { jde += AC[i] * s((a + b * k + (c || 0) * t2) * RAD); });
    return jde;
  }
  const newMoonJd = k => { const jde = newMoonJde(k); return jde - deltaT(yearOfJd(jde)) / 86400; };

  // ---------- 农历 ----------
  // 北京时间（UTC+8）那一天的日数
  const cnDay = jd => Math.floor(jd + 0.5 + 8 / 24);
  // 一个"岁"：从含冬至（Y−1 年）的十一月到含冬至（Y 年）的十一月之前，共 12 或 13 个月
  const suiCache = new Map();
  function sui(Y) {
    if (suiCache.has(Y)) return suiCache.get(Y);
    const ws1 = cnDay(termJd(Y - 1, 270)), ws2 = cnDay(termJd(Y, 270));
    let k = Math.floor((termJd(Y - 1, 270) - 2451550.09766) / 29.530588861) + 1;
    while (cnDay(newMoonJd(k)) > ws1) k--;
    while (cnDay(newMoonJd(k + 1)) <= ws1) k++;
    const starts = [];
    for (let i = 0; i < 15; i++) starts.push(cnDay(newMoonJd(k + i)));
    let n = 0; while (starts[n + 1] <= ws2) n++;   // starts[n] 是含冬至（Y 年）的十一月
    // 中气（黄经 0°、30°……）落在北京时间哪一天
    const zq = [];
    for (const deg of [300, 330]) zq.push(cnDay(termJd(Y, deg)));
    for (let deg = 0; deg <= 270; deg += 30) zq.push(cnDay(termJd(Y, deg)));
    let leap = -1;
    if (n === 13) for (let i = 1; i <= 12; i++) {
      if (!zq.some(d => d >= starts[i] && d < starts[i + 1])) { leap = i; break; }
    }
    const months = [];
    let num = 11, prev = 11;
    for (let i = 0; i < n; i++) {
      if (i === leap) months.push({ start: starts[i], num: prev, leap: true });
      else { months.push({ start: starts[i], num, leap: false }); prev = num; num = num % 12 + 1; }
    }
    months.push({ start: starts[n], num: 11, leap: false, next: true });   // 下一岁的十一月（只用来算月底）
    const res = { Y, months, leapIndex: leap };
    suiCache.set(Y, res);
    return res;
  }
  // 公历日期（当地日期）→ 农历。返回 { year（农历年）, month, day, leap, days（这个月有几天） }
  function lunarFromJdn(jdn) {
    const greg = new Date(msFromJd(jdn)).getUTCFullYear();
    let s = sui(greg + 1);
    if (jdn < s.months[0].start) s = sui(greg);
    if (jdn < s.months[0].start) s = sui(greg - 1);
    const ms = s.months;
    let i = 0; while (i < ms.length - 2 && ms[i + 1].start <= jdn) i++;
    const m = ms[i];
    const firstZheng = ms.findIndex(x => x.num === 1 && !x.leap);
    const year = i < firstZheng ? s.Y - 1 : s.Y;
    return { year, month: m.num, day: jdn - m.start + 1, leap: m.leap, days: ms[i + 1].start - m.start };
  }
  const lunarFromDate = (y, m, d) => lunarFromJdn(jdnFromLocalMs(Date.UTC(y, m - 1, d)));
  // 春节（正月初一）的公历日期 "YYYY-MM-DD"
  function newYearDate(Y) {
    const s = sui(Y), m = s.months.find(x => x.num === 1 && !x.leap);
    return new Date(msFromJd(m.start)).toISOString().slice(0, 10);
  }
  const leapMonthOf = Y => {   // 农历 Y 年的闰月（0 = 没有）
    const a = sui(Y), b = sui(Y + 1);
    const inYear = [...a.months.filter((x, i) => !x.next && i >= a.months.findIndex(z => z.num === 1 && !z.leap)),
                    ...b.months.filter((x, i) => !x.next && i < b.months.findIndex(z => z.num === 1 && !z.leap))];
    const l = inYear.find(x => x.leap);
    return l ? l.num : 0;
  };
  const MONTH_CN = ["", "正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
  const DAY_CN = n => n === 10 ? "初十" : n === 20 ? "二十" : n === 30 ? "三十" :
    ["初", "十", "廿"][Math.floor(n / 10)] + "一二三四五六七八九"[(n % 10) - 1];
  const ORD = n => n + (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");
  const lunarText = l => T(`${l.leap ? "闰" : ""}${MONTH_CN[l.month]}月${DAY_CN(l.day)}`,
                           `${l.leap ? "leap " : ""}${ORD(l.month)} lunar month, day ${l.day}`);

  // ---------- 时区：出生地当地时间 → 世界时（用浏览器的时区数据库，含各地历史上的夏令时）----------
  const dtfCache = new Map();
  function tzOffsetMin(tz, utcMs) {
    const m = /^UTC([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(tz || "");
    if (m) return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0));
    let dtf = dtfCache.get(tz);
    if (!dtf) {
      dtf = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit",
                                               day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
      dtfCache.set(tz, dtf);
    }
    const p = {};
    for (const x of dtf.formatToParts(new Date(utcMs))) p[x.type] = x.value;
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
  }
  function localToUtc(y, mo, d, h, mi, tz) {
    const guess = Date.UTC(y, mo - 1, d, h, mi);
    const off = tzOffsetMin(tz, guess);
    let t = guess - off * 60000;
    const off2 = tzOffsetMin(tz, t);
    if (off2 !== off) t = guess - off2 * 60000;
    return t;
  }
  // 同上，但多给夏令时信息（澳洲新州 / 维州 / 南澳 / 塔州、新西兰、欧美，以及中国 1986–1991 年的夏令时）：
  //   status："ok" 正常；"ambiguous" 秋天拨回一小时，这个钟点出现两次；"nonexistent" 春天拨快一小时，这个钟点根本不存在
  //   utc 永远和 localToUtc() 一样（旧盘不变）；altUtc / altOffMin 是另一种读法（重复的另一次，或按拨钟后时区读）
  //   offMin 是 utc 那一刻实际用的时差；stdOffMin = 这一年 1 月、7 月两个时差里小的那个（南北半球都成立），isDst = offMin ≠ stdOffMin
  // 检验方法：把候选的世界时用浏览器时区库（formatToParts）换回当地钟表时间，看能不能对回 y-mo-d h:mi（容许 1 分钟内，
  //   照顾 1900 年前带秒的地方平时）；切换前后两个时差都对得上 = 重复，都对不上 = 不存在
  function localToUtcInfo(y, mo, d, h, mi, tz) {
    const guess = Date.UTC(y, mo - 1, d, h, mi || 0);
    const utc = localToUtc(y, mo, d, h, mi || 0, tz);
    const offMin = tzOffsetMin(tz, utc);
    const H3 = 3 * 3600000;
    const offBefore = tzOffsetMin(tz, utc - H3), offAfter = tzOffsetMin(tz, utc + H3);
    const fits = t => Math.abs(t + tzOffsetMin(tz, t) * 60000 - guess) < 60000;
    let status = "ok", altUtc = null, altOffMin = null;
    if (offBefore !== offAfter) {
      const tB = guess - offBefore * 60000, tA = guess - offAfter * 60000;
      const okB = fits(tB), okA = fits(tA);
      if (okB && okA) status = "ambiguous";
      else if (!okB && !okA) status = "nonexistent";
      if (status !== "ok") {
        altUtc = Math.abs(utc - tB) < 1000 ? tA : tB;
        altOffMin = tzOffsetMin(tz, altUtc);
      }
    }
    const stdOffMin = Math.min(tzOffsetMin(tz, Date.UTC(y, 0, 15, 12)), tzOffsetMin(tz, Date.UTC(y, 6, 15, 12)));
    return { utc, offMin, stdOffMin, isDst: offMin !== stdOffMin, dstMin: offMin - stdOffMin, status, altUtc, altOffMin,
             offBefore, offAfter, shiftMin: offAfter - offBefore };
  }

  // 均时差（分钟）：真太阳时 = 平太阳时 + 均时差（NOAA 太阳计算器的公式）
  function equationOfTime(jd) {
    const t = (jd - 2451545) / 36525;
    const l0 = norm(280.46646 + t * (36000.76983 + 0.0003032 * t)) * RAD;
    const m = (357.52911 + t * (35999.05029 - 0.0001537 * t)) * RAD;
    const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const eps = (23.439291 - 0.0130042 * t) * RAD;
    const y = Math.tan(eps / 2) ** 2;
    const E = y * Math.sin(2 * l0) - 2 * e * Math.sin(m) + 4 * e * y * Math.sin(m) * Math.cos(2 * l0)
            - 0.5 * y * y * Math.sin(4 * l0) - 1.25 * e * e * Math.sin(2 * m);
    return 4 * E / RAD;
  }

  // ---------- 干支 ----------
  const gz = i => { i = ((i % 60) + 60) % 60; return { i, stem: i % 10, branch: i % 12, name: STEMS[i % 10] + BRANCHES[i % 12] }; };
  // 天干序号 s、地支序号 b → 六十甲子序号
  const gzIndex = (s, b) => { for (let i = 0; i < 60; i++) if (i % 10 === s && i % 12 === b) return i; return -1; };
  const gzText = p => T(p.name, `${STEMS_PY[p.stem]}-${BRANCHES_PY[p.branch]} ${p.name}`);

  // ---------- 八字四柱 ----------
  // b = { y, m, d, h, mi（出生地的当地钟表时间）, tz（时区，例如 "Asia/Shanghai"、"Australia/Sydney"、"UTC+8"）,
  //       lng（出生地经度，可以不填）, trueSolar（用真太阳时）, zi（"23" = 23 点换日（子初换日，默认）；"0" = 0 点换日，夜子时）,
  //       noHour（不知道几点出生：只排三柱） }
  function bazi(b) {
    const h = b.noHour ? 12 : b.h, mi = b.noHour ? 0 : (b.mi || 0);
    // dstInfo：这个钟点当时是不是夏令时、有没有落在拨钟的重复 / 空档里（utc 和以前的 localToUtc 完全一样）
    const dstInfo = localToUtcInfo(b.y, b.m, b.d, h, mi, b.tz);
    const utc = dstInfo.utc;
    const offMin = dstInfo.offMin;
    const jd = jdFromMs(utc);
    // 排日柱、时柱用的时间：钟表时间，或真太阳时（经度 × 4 分钟 + 均时差）
    let solarMs = utc + offMin * 60000, solarNote = null;
    if (b.trueSolar && b.lng != null && isFinite(b.lng)) {
      const eot = equationOfTime(jd);
      solarMs = utc + (b.lng * 4 + eot) * 60000;
      solarNote = { lng: b.lng, eot, diffMin: Math.round((solarMs - (utc + offMin * 60000)) / 60000) };
    }
    const sd = new Date(solarMs);
    const sh = sd.getUTCHours();
    // 年柱：立春换年
    const lon = sunLongitudeAt(utc);
    const gy = new Date(utc + offMin * 60000).getUTCFullYear();
    const lichun = termMs(gy, 315);
    const by = utc < lichun ? gy - 1 : gy;
    const year = gz(by - 4);
    // 月柱：寅月从立春（315°）开始，每过一个"节"（30°）换一个月；月干按五虎遁
    const k = Math.floor(norm(lon - 315) / 30);
    const monthStem = ((year.stem % 5) * 2 + 2 + k) % 10;
    const month = gz(gzIndex(monthStem, (k + 2) % 12));
    // 日柱
    let jdn = jdnFromLocalMs(solarMs);
    const lateZi = !b.noHour && sh >= 23;
    if (lateZi && b.zi !== "0") jdn += 1;
    const day = gz(jdn - 11);
    // 时柱：五鼠遁；夜子时（0 点换日时 23 点以后）用第二天的日干起时
    let hour = null;
    if (!b.noHour) {
      const hb = Math.floor((sh + 1) / 2) % 12;
      const dayStemForHour = lateZi && b.zi === "0" ? (day.stem + 1) % 10 : day.stem;
      hour = gz(gzIndex(((dayStemForHour % 5) * 2 + hb) % 10, hb));
    }
    // 出生前后的"节"（换月的时刻），离得太近时提醒核对出生时间
    const jieDeg = norm(315 + k * 30), nextDeg = norm(jieDeg + 30);
    let prevJie = termMs(gy, jieDeg); if (prevJie > utc) prevJie = termMs(gy - 1, jieDeg);
    let nextJie = termMs(gy, nextDeg); if (nextJie <= utc) nextJie = termMs(gy + 1, nextDeg);
    const nearMin = Math.min(utc - prevJie, nextJie - utc) / 60000;
    // lunar 按出生地钟表上的日期（和以前一样）；solarLunar 按日柱那一天（真太阳时、23 点换日都算进去），
    // 两者不同（例如 23 点后出生、或真太阳时跨过半夜）时 lateZiLunarDiff = true，紫微斗数应该用 solarLunar
    const lunar = lunarFromJdn(jdnFromLocalMs(utc + offMin * 60000));
    const solarLunar = lunarFromJdn(jdn);
    const lateZiLunarDiff = solarLunar.year !== lunar.year || solarLunar.month !== lunar.month || solarLunar.day !== lunar.day || solarLunar.leap !== lunar.leap;
    return {
      pillars: { year, month, day, hour }, utc, offMin, solarMs, solarNote, sunLon: lon, k, lateZi,
      prevJie: { name: termName(jieDeg), ms: prevJie }, nextJie: { name: termName(nextDeg), ms: nextJie },
      nearTerm: nearMin < 120 ? Math.round(nearMin) : null,
      lunar, solarLunar, lateZiLunarDiff, dstInfo,
      // 南半球"月令对调"一派：季节相反，月支换成对冲的地支（寅↔申等），月干按五虎遁重排；年、日、时柱不变
      flipped: (() => {
        const k2 = (k + 6) % 12, st = ((year.stem % 5) * 2 + 2 + k2) % 10;
        return { year, month: gz(gzIndex(st, (k2 + 2) % 12)), day, hour };
      })()
    };
  }

  // ---------- 八字五行、十神、强弱、喜用神（简化的常见算法，只作参考）----------
  const ELEMENTS = ["木", "火", "土", "金", "水"];
  const ELEMENTS_EN = ["Wood", "Fire", "Earth", "Metal", "Water"];
  const elName = e => T(ELEMENTS[e], ELEMENTS_EN[e]);
  const stemEl = s => Math.floor(s / 2);
  const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  // 地支藏干（第一个是本气）
  const HIDDEN = [[9], [5, 9, 7], [0, 2, 4], [1], [4, 1, 9], [2, 6, 4], [3, 5], [5, 3, 1], [6, 8, 4], [7], [4, 7, 3], [8, 0]];
  const HIDDEN_W = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
  const TEN = ["比肩", "劫财", "食神", "伤官", "偏财", "正财", "七杀", "正官", "偏印", "正印"];
  const TEN_EN = ["Friend", "Rob Wealth", "Eating God", "Hurting Officer", "Indirect Wealth", "Direct Wealth",
                  "Seven Killings", "Direct Officer", "Indirect Resource", "Direct Resource"];
  // 十神：日干 dm 看另一个天干 s
  function tenGod(dm, s) {
    const d = stemEl(dm), e = stemEl(s), same = (dm % 2) === (s % 2);
    let g;
    if (e === d) g = 0; else if ((d + 1) % 5 === e) g = 2; else if ((d + 2) % 5 === e) g = 4;
    else if ((e + 2) % 5 === d) g = 6; else g = 8;
    return g + (same ? 0 : 1);
  }
  const tenName = i => T(TEN[i], TEN_EN[i]);
  // 五行和日主的关系：0 同我（比劫）1 我生（食伤）2 我克（财）3 克我（官杀）4 生我（印）
  const relOf = (d, e) => e === d ? 0 : (d + 1) % 5 === e ? 1 : (d + 2) % 5 === e ? 2 : (e + 2) % 5 === d ? 3 : 4;
  const REL = ["比劫", "食伤", "财星", "官杀", "印星"];
  const REL_EN = ["Companion", "Output", "Wealth", "Power", "Resource"];

  // 气候带（和 birth.js 的 climateZone 一样，只按纬度粗分）：热带 < 23.5°，极地 ≥ 60°，高纬 ≥ 50°，其余温带；纬度不详 = null
  function climateZone(lat) {
    const v = typeof lat === "number" ? lat : (lat === "" || lat == null ? NaN : parseFloat(lat));
    if (!Number.isFinite(v)) return null;
    const a = Math.abs(v);
    return a < 23.5 ? "tropical" : a >= 60 ? "polar" : a >= 50 ? "high" : "temperate";
  }

  // 旬空（空亡）：这一柱所在的那一旬（10 个干支）轮不到的两个地支。甲子旬空戌亥、甲戌旬空申酉、甲申旬空午未……
  // 公式：(10 − 天干 + 地支) mod 12 和它的下一个。pillar 可以是 { stem, branch }，也可以是六十甲子序号
  function xunkongOf(pillar) {
    const p = typeof pillar === "number" ? gz(pillar) : pillar;
    if (!p || !Number.isInteger(p.stem) || !Number.isInteger(p.branch)) return null;
    const b1 = (((10 - p.stem + p.branch) % 12) + 12) % 12;
    return [b1, (b1 + 1) % 12];
  }

  // 人元司令分野（《渊海子平》《子平真诠》通行的月令分日用事）：每个月支从“节”那天起，[天干, 天数]，合计 30 天。
  // 第一段是上个月留下的余气，最后一段是本气。只作参考资料，不改原来的五行分数和强弱（见 analyze 的 siquan / refined）
  const SIQUAN = [
    [[8, 10], [9, 20]],          // 子：壬 10、癸 20
    [[9, 9], [7, 3], [5, 18]],   // 丑：癸 9、辛 3、己 18
    [[4, 7], [2, 7], [0, 16]],   // 寅：戊 7、丙 7、甲 16
    [[0, 10], [1, 20]],          // 卯：甲 10、乙 20
    [[1, 9], [9, 3], [4, 18]],   // 辰：乙 9、癸 3、戊 18
    [[4, 5], [6, 9], [2, 16]],   // 巳：戊 5、庚 9、丙 16
    [[2, 10], [5, 9], [3, 11]],  // 午：丙 10、己 9、丁 11
    [[3, 9], [1, 3], [5, 18]],   // 未：丁 9、乙 3、己 18
    [[4, 10], [8, 3], [6, 17]],  // 申：戊 10、壬 3、庚 17
    [[6, 10], [7, 20]],          // 酉：庚 10、辛 20
    [[7, 9], [3, 3], [4, 18]],   // 戌：辛 9、丁 3、戊 18
    [[4, 7], [0, 5], [8, 18]]    // 亥：戊 7、甲 5、壬 18
  ];
  const SIQUAN_ROLE = { residual: ["余气", "residual qi"], middle: ["中气", "middle qi"], main: ["本气", "main qi"] };
  // progress = 在这个月里走了多少（0..1，按太阳黄经从“节”算起）
  function siquanOf(branch, progress) {
    const segs = SIQUAN[branch];
    if (!segs || !Number.isFinite(progress)) return null;
    const pr = Math.min(Math.max(progress, 0), 0.999999), day = pr * 30;
    let idx = segs.length - 1, from = 0;
    for (let i = 0, acc = 0; i < segs.length; i++) {
      if (day < acc + segs[i][1]) { idx = i; from = acc; break; }
      acc += segs[i][1];
    }
    if (idx === segs.length - 1) from = 30 - segs[idx][1];
    const [stem, days] = segs[idx], el = stemEl(stem), dayNo = Math.floor(day) + 1;
    const role = idx === segs.length - 1 ? "main" : idx === 0 ? "residual" : "middle";
    return {
      stem, el, pct: Math.round(pr * 100), progress: pr, day: dayNo, from: from + 1, to: from + days, role, isMain: role === "main",
      segments: segs.map(([s, n]) => ({ stem: s, el: stemEl(s), days: n })),
      label: T(`${STEMS[stem]}${ELEMENTS[el]}司令（${BRANCHES[branch]}月第 ${dayNo} 天前后，${SIQUAN_ROLE[role][0]}，管第 ${from + 1}–${from + days} 天）`,
               `${STEMS_PY[stem]} ${STEMS[stem]} (${ELEMENTS_EN[el]}) in command — about day ${dayNo} of the ${BRANCHES_PY[branch]} month (${SIQUAN_ROLE[role][1]}, days ${from + 1}–${from + days})`)
    };
  }

  const PILLAR_KEYS = ["year", "month", "day", "hour"];
  const KEY_NAME = { year: ["年", "year"], month: ["月", "month"], day: ["日", "day"], hour: ["时", "hour"] };
  const STEM_HE_EL = [2, 3, 4, 0, 1];                 // 天干五合（按较小的天干）：甲己土、乙庚金、丙辛水、丁壬木、戊癸火
  const HE6_EL = { 0: 2, 2: 0, 3: 1, 4: 3, 5: 4, 6: 2 };   // 六合（按较小的地支）：子丑土、寅亥木、卯戌火、辰酉金、巳申水、午未土（也有说火）
  const SANHE_EL = [4, 3, 1, 0];                      // 三合局（地支 % 4）：申子辰水、巳酉丑金、寅午戌火、亥卯未木

  // o.localSeason = true：南半球出生、按出生地当地真实的季节看寒暖（月支是冬天的月份，当地其实是夏天）。
  //   只改"生在哪个季节"和调候，四柱、强弱、喜用神都不变（陈益峰等人的说法，见 CONTEXT.md）
  //   o.lat（出生地纬度，可不填）：热带（|纬度| < 23.5°）没有温带的冬夏，localSeason 时不对调，也不调候（season = "tropical"）
  // o.sunLon（出生时太阳黄经，度）或 o.dayInTerm（节后第几天，0..30）：算人元司令（siquan），只作附加资料
  function analyze(p, o = {}) {
    o = o || {};
    const dm = p.day.stem, d = stemEl(dm);
    const score = [0, 0, 0, 0, 0];
    const parts = [];
    for (const key of ["year", "month", "hour"]) if (p[key]) { score[stemEl(p[key].stem)] += 1; parts.push(p[key].stem); }
    for (const key of ["year", "month", "day", "hour"]) if (p[key]) {
      const hs = HIDDEN[p[key].branch], w = HIDDEN_W[hs.length], mult = key === "month" ? 2 : 1;
      hs.forEach((s, i) => { score[stemEl(s)] += w[i] * mult; });
    }
    const total = score.reduce((a, b) => a + b, 0);
    const byRel = [0, 0, 0, 0, 0];
    score.forEach((v, e) => { byRel[relOf(d, e)] += v; });
    const support = byRel[0] + byRel[4], share = support / total;
    const monthMain = BRANCH_EL[p.month.branch];
    const deLing = monthMain === d || (monthMain + 1) % 5 === d;   // 得令：月令是同我或生我
    const strength = share >= 0.55 ? "strong" : share <= 0.45 ? "weak" : "balanced";
    const elOfRel = r => [d, (d + 1) % 5, (d + 2) % 5, (d + 3) % 5, (d + 4) % 5][r];
    // 关系 r 对应的五行：0 同我 d；1 我生 d+1；2 我克 d+2；3 克我 d+3；4 生我 d+4
    let fav = [], avoid = [];
    if (strength === "strong") {
      fav = [1, 2, 3].sort((a, b) => byRel[a] - byRel[b]).map(elOfRel);
      avoid = [4, 0].map(elOfRel);
    } else if (strength === "weak") {
      // 身弱：克泄耗里哪个最重，就先用能化解它的（官杀重用印，财重用比劫，食伤重用印）
      const heavy = [1, 2, 3].sort((a, b) => byRel[b] - byRel[a])[0];
      fav = (heavy === 2 ? [0, 4] : [4, 0]).map(elOfRel);
      avoid = [1, 2, 3].sort((a, b) => byRel[b] - byRel[a]).map(elOfRel);
    } else {
      // 中和：补最弱的五行
      fav = [0, 1, 2, 3, 4].sort((a, b) => score[a] - score[b]).slice(0, 2);
      avoid = [0, 1, 2, 3, 4].sort((a, b) => score[b] - score[a]).slice(0, 1);
    }
    // 调候：冬天（亥子丑月）出生偏寒，喜火；夏天（巳午未月）出生偏热，喜水
    const mb = p.month.branch;
    let season = [11, 0, 1].includes(mb) ? "winter" : [5, 6, 7].includes(mb) ? "summer" :
                 [2, 3, 4].includes(mb) ? "spring" : "autumn";
    const zone = climateZone(o.lat), tropical = zone === "tropical";
    let tiaohou, localSeasonSkipped = null, seasonNote = null;
    if (o.localSeason && tropical) {
      // 热带出生（例如达尔文、雅加达）：没有温带那种冬夏，不能把月支的冬天对调成“当地夏天”再去调候；四柱、强弱、喜用神照常
      const latV = typeof o.lat === "number" ? o.lat : parseFloat(o.lat);
      const SZ = { winter: "冬", summer: "夏", spring: "春", autumn: "秋" };
      seasonNote = T(`出生地在热带（纬度约 ${Math.abs(latV).toFixed(1)}°${latV < 0 ? "S" : "N"}），没有温带那种冬夏，只分干季、雨季：“按当地季节看冷暖”在这里不适用，不把月支的${SZ[season]}季对调，也不另外调候；四柱、强弱、喜用神照常按月支。`,
                     `Born in the tropics (about ${Math.abs(latV).toFixed(1)}°${latV < 0 ? "S" : "N"}): there is no temperate winter or summer, only wet and dry seasons, so the “local season” rule does not apply — the month branch’s ${season} is not swapped and no climate adjustment is made; pillars, strength and favourable elements follow the month branch as usual.`);
      season = "tropical"; localSeasonSkipped = "tropical"; tiaohou = null;
    } else {
      if (o.localSeason) season = { winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" }[season];
      tiaohou = season === "winter" ? 1 : season === "summer" ? 4 : null;
    }

    // ---- 以下都是附加资料：不改上面的 score / share / strength / fav / avoid（旧页面的结论不变）----
    const present = PILLAR_KEYS.filter(k => p[k]);
    // 人元司令：出生时月令里正在当令的那个藏干（按节后走了多少；同一个月支，早、中、晚出生的司令不同）
    let progress = null;
    if (Number.isFinite(o.dayInTerm)) progress = Math.min(Math.max(o.dayInTerm, 0), 30) / 30;
    else if (Number.isFinite(o.sunLon)) progress = (norm(o.sunLon - 315) % 30) / 30;
    const siquan = progress == null ? null : siquanOf(mb, progress);
    // 细算（只作参考）：司令的那个五行再加 1 分，看强弱会不会变
    let refined = null;
    if (siquan) {
      const rs = score.slice(); rs[siquan.el] += 1;
      const rt = rs.reduce((a, b) => a + b, 0), rSup = rs[d] + rs[(d + 4) % 5], rShare = rSup / rt;
      refined = { score: rs, total: rt, share: rShare, strength: rShare >= 0.55 ? "strong" : rShare <= 0.45 ? "weak" : "balanced",
                  bonusEl: siquan.el, supportsDm: siquan.el === d || (siquan.el + 1) % 5 === d };
      refined.changed = refined.strength !== strength;
    }
    // 旬空（按日柱；也给年柱的），以及原局哪几柱的地支落空
    const xunkong = xunkongOf(p.day), xunkongYear = xunkongOf(p.year);
    const xunkongHits = present.filter(k => k !== "day" && xunkong.includes(p[k].branch));
    // 通根：地支藏干里有没有和日主同五行的（dmBranches），以及生我的（resourceBranches）
    const rootList = [], resList = [];
    for (const k of present) {
      const hs = HIDDEN[p[k].branch];
      const iR = hs.findIndex(s => stemEl(s) === d), iS = hs.findIndex(s => stemEl(s) === (d + 4) % 5);
      if (iR >= 0) rootList.push({ key: k, branch: p[k].branch, stem: hs[iR], main: iR === 0 });
      if (iS >= 0) resList.push({ key: k, branch: p[k].branch, stem: hs[iS], main: iS === 0 });
    }
    const roots = { dmBranches: rootList.length, mainRoots: rootList.filter(r => r.main).length, keys: rootList.map(r => r.key), list: rootList,
                    resourceBranches: resList.length, resourceList: resList };
    // 透干：年、月、时干各自在哪几支有根；月令藏干透出了哪几个（看格局用）
    const heav = ["year", "month", "hour"].filter(k => p[k]);
    const revealed = {
      month: HIDDEN[mb].filter(s => heav.some(k => p[k].stem === s)),
      stems: heav.map(k => ({ key: k, stem: p[k].stem, el: stemEl(p[k].stem),
                              rootedIn: present.filter(j => HIDDEN[p[j].branch].some(s => stemEl(s) === stemEl(p[k].stem))) }))
    };
    // 天干五合（相差 5：甲己、乙庚、丙辛、丁壬、戊癸）
    const stemCombos = [];
    for (let i = 0; i < present.length; i++) for (let j = i + 1; j < present.length; j++) {
      const ka = present[i], kb = present[j], sa = p[ka].stem, sb = p[kb].stem;
      if (Math.abs(sa - sb) !== 5) continue;
      const el = STEM_HE_EL[Math.min(sa, sb)];
      stemCombos.push({ a: ka, b: kb, stems: [sa, sb], el, adjacent: PILLAR_KEYS.indexOf(kb) - PILLAR_KEYS.indexOf(ka) === 1, withDm: ka === "day" || kb === "day",
                        label: T(`${KEY_NAME[ka][0]}干${STEMS[sa]}合${KEY_NAME[kb][0]}干${STEMS[sb]}（合${ELEMENTS[el]}）`,
                                 `${KEY_NAME[ka][1]} stem ${STEMS_PY[sa]} combines with ${KEY_NAME[kb][1]} stem ${STEMS_PY[sb]} (${ELEMENTS_EN[el]})`) });
    }
    // 地支六冲、六合、三合（两两出现的半合；三个都在 = 三合局）
    const branchRelations = [];
    for (let i = 0; i < present.length; i++) for (let j = i + 1; j < present.length; j++) {
      const ka = present[i], kb = present[j], x = p[ka].branch, y = p[kb].branch;
      const nm = (zh, en, el) => ({ a: ka, b: kb, branches: [x, y], el,
        label: T(`${KEY_NAME[ka][0]}支${BRANCHES[x]}${zh}${KEY_NAME[kb][0]}支${BRANCHES[y]}${el != null ? `（${ELEMENTS[el]}）` : ""}`,
                 `${KEY_NAME[ka][1]} ${BRANCHES_PY[x]} ${en} ${KEY_NAME[kb][1]} ${BRANCHES_PY[y]}${el != null ? ` (${ELEMENTS_EN[el]})` : ""}`) });
      if ((((x - y) % 12) + 12) % 12 === 6) branchRelations.push({ type: "chong", ...nm("冲", "clashes", null) });
      if ((x + y) % 12 === 1) branchRelations.push({ type: "he6", ...nm("合", "combines with", HE6_EL[Math.min(x, y)]) });
      if (x !== y && x % 4 === y % 4) branchRelations.push({ type: "sanhe", ...nm("半合", "half-combines with", SANHE_EL[x % 4]) });
    }
    const brSet = new Set(present.map(k => p[k].branch));
    const sanheFull = [0, 1, 2, 3].filter(g => [g, g + 4, g + 8].every(x => brSet.has(x))).map(g => ({ el: SANHE_EL[g], branches: [g, g + 4, g + 8] }));
    // 极端格局提示（只提示，喜忌仍按主流扶抑法）
    let specialPattern = null, specialNote = null;
    if (share <= 0.16 && !deLing && roots.dmBranches === 0) {
      specialPattern = "cong_candidate";
      specialNote = T("日主极弱、不得令、地支里也没有同五行的根：传统“从格”一派可能把喜忌反过来看（顺从盘里最旺的五行）。这里仍按主流的扶抑法给喜用和忌神，只作提示，重要决定请找专业命理师核对。",
                      "Day Master extremely weak, out of season and with no same-element root: the traditional ‘follow’ (cong) school may reverse the favourable and unfavourable elements (going with the strongest element). The mainstream support/restrain reading is kept here — advisory only; have a practitioner check before big decisions.");
    } else if (share >= 0.85) {
      specialPattern = "zhuanwang_candidate";
      specialNote = T("日主极旺（同我、生我占 85% 以上）：传统“专旺格”一派可能认为宜顺其旺势、不宜克泄。这里仍按主流（身强喜克泄耗）给喜用和忌神，只作提示。",
                      "Day Master overwhelmingly strong (support ≥ 85%): the traditional ‘dominant’ (zhuanwang) school may prefer to follow that strength rather than drain it. The mainstream reading (strong → favour output, wealth and power) is kept — advisory only.");
    }
    return { dm, dmEl: d, score, total, byRel, share, strength, deLing, fav: fav.slice(0, 2), fav2: fav.slice(2),
             avoid, tiaohou, season, localSeason: !!o.localSeason, tiaohouConflict: tiaohou != null && avoid.includes(tiaohou),
             climateZone: zone, tropical, localSeasonSkipped, seasonNote, noHour: !p.hour,
             siquan, refined, xunkong, xunkongYear, xunkongHits, roots, revealed, stemCombos, branchRelations, sanheFull, specialPattern, specialNote };
  }

  // ---------- 不知道出生时辰：十二个时辰逐个排，看强弱、喜用神会不会变 ----------
  // b = bazi() 的结果；opts = { lat, pillars（用哪套年月日柱，默认 b.pillars；月柱对调时传 b.flipped）, localSeason, sunLon }
  // 子时按早子时（0–1 点，同一天）排，时干按五鼠遁
  function analyzeHourRange(b, opts = {}) {
    if (!b || !b.pillars) return null;
    opts = opts || {};
    const base = opts.pillars || b.pillars, ds = base.day.stem;
    const o = { localSeason: !!opts.localSeason, lat: opts.lat, sunLon: Number.isFinite(opts.sunLon) ? opts.sunLon : b.sunLon };
    const hours = [];
    for (let hb = 0; hb < 12; hb++) {
      const hour = gz(gzIndex(((ds % 5) * 2 + hb) % 10, hb));
      const a = analyze({ year: base.year, month: base.month, day: base.day, hour }, o);
      hours.push({ branch: hb, pillar: hour, share: a.share, strength: a.strength, fav: a.fav, fav2: a.fav2, avoid: a.avoid,
                   tiaohou: a.tiaohou, specialPattern: a.specialPattern });
    }
    const strengthCounts = { strong: 0, balanced: 0, weak: 0 };
    hours.forEach(h => { strengthCounts[h.strength]++; });
    const kinds = Object.keys(strengthCounts).filter(k => strengthCounts[k] > 0);
    const stableStrength = kinds.length === 1 ? kinds[0] : null;
    const favKey = h => [...h.fav].sort().join(",");
    const favStable = hours.every(h => favKey(h) === favKey(hours[0]));
    const shares = hours.map(h => h.share), minShare = Math.min(...shares), maxShare = Math.max(...shares);
    const favCommon = [0, 1, 2, 3, 4].filter(e => hours.every(h => h.fav.includes(e)));
    const avoidCommon = [0, 1, 2, 3, 4].filter(e => hours.every(h => h.avoid.includes(e)));
    const pct = v => Math.round(v * 100), c = strengthCounts;
    const SN = { strong: ["身强", "strong"], balanced: ["中和", "balanced"], weak: ["身弱", "weak"] };
    const els = list => list.map(elName).join(T("、", " and "));
    const swingSummary = T(
      `十二个时辰逐个排：身强 ${c.strong} 个、中和 ${c.balanced} 个、身弱 ${c.weak} 个，日主（同我、生我）占 ${pct(minShare)}%–${pct(maxShare)}%。` +
      (stableStrength ? `不管几点出生都是${SN[stableStrength][0]}；` : "强弱随出生时辰变化；") +
      (favStable ? `喜用神都是${els(hours[0].fav)}。` : favCommon.length ? `喜用神有变化，但每个时辰都喜${els(favCommon)}。` : "喜用神随时辰变化，结论只作参考。"),
      `All 12 double-hours: ${c.strong} strong, ${c.balanced} balanced, ${c.weak} weak; support ranges ${pct(minShare)}%–${pct(maxShare)}%. ` +
      (stableStrength ? `The Day Master is ${SN[stableStrength][1]} whatever the hour; ` : "Strength depends on the birth hour; ") +
      (favStable ? `favourable elements are always ${els(hours[0].fav)}.` : favCommon.length ? `favourable elements vary, but every hour favours ${els(favCommon)}.` : "favourable elements vary with the hour — treat them as tentative.")
    );
    return { noHour: !!b.noHour, actual: b.pillars.hour ? b.pillars.hour.branch : null, hours, strengthCounts, stableStrength, favStable,
             favCommon, avoidCommon, minShare, maxShare, swingSummary };
  }

  // ---------- 南半球出生：三种算法 ----------
  // none   不对调（主流，默认）：四柱照排，调候按月支
  // flip   月柱对调：月支换成对冲的地支（寅↔申、子↔午…），月干按五虎遁重排；年、日、时柱不变；大运从新的月柱排
  // season 只按当地季节调候：四柱不变，寒暖按出生地真实的季节判断（热带出生不对调，见 analyze）
  // 北半球出生的人永远按 none。返回这个人实际用的四柱和分析；south 时也返回三种算法各自的分析，给页面并排列出来
  // opts = { lat（出生地纬度，可不填）}；太阳黄经取 b.sunLon（算人元司令）。不传 opts 和以前一样
  const SOUTH_METHODS = ["none", "flip", "season"];
  function southChart(b, south, method, opts = {}) {
    const sh = south && SOUTH_METHODS.includes(method) ? method : "none";
    const pillars = sh === "flip" ? b.flipped : b.pillars;
    const base = { lat: (opts || {}).lat, sunLon: b.sunLon };
    const an = analyze(pillars, { ...base, localSeason: sh === "season" });
    const alts = south ? { none: analyze(b.pillars, base), flip: analyze(b.flipped, base), season: analyze(b.pillars, { ...base, localSeason: true }) } : null;
    return { sh, pillars, an, alts };
  }

  window.GEPCal = {
    STEMS, BRANCHES, STEMS_PY, BRANCHES_PY, ZODIAC, ZODIAC_EN, TERMS, TERMS_EN, ELEMENTS, ELEMENTS_EN, HIDDEN, BRANCH_EL,
    norm, jdFromMs, msFromJd, deltaT, sunLongitude, sunLongitudeAt, termJd, termMs, termName, newMoonJde, newMoonJd,
    sui, lunarFromJdn, lunarFromDate, lunarText, newYearDate, leapMonthOf, tzOffsetMin, localToUtc, localToUtcInfo, equationOfTime,
    gz, gzIndex, gzText, bazi, analyze, southChart, SOUTH_METHODS, tenGod, tenName, relOf, REL, REL_EN, elName, stemEl,
    climateZone, xunkongOf, analyzeHourRange, SIQUAN, siquanOf,
    zodiac: b => T(ZODIAC[b], ZODIAC_EN[b]),
    // 农历年的地支（梅花易数起卦用：子 = 1 … 亥 = 12）
    yearBranch: lunarYear => (((lunarYear - 4) % 12) + 12) % 12
  };
})();
