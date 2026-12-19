// 天文和占星计算（命理页用）：月亮、行星的位置，上升点、天顶、十二宫，相位，二十八宿和七政四余。
// 放置位置：仓库里的 assets/astro.js（依赖 assets/calendar.js 的太阳位置和 ΔT）
//
// 全部在浏览器里算，不连网。精度（够排盘用，星座 / 宫位交界附近请看度数）：
//   · 太阳：calendar.js 的 VSOP87 简化版，约 1 角秒级
//   · 月亮：Meeus《Astronomical Algorithms》第 47 章（ELP-2000/82 的主要项），约 10 角秒
//   · 水星到冥王星：美国 JPL 公布的行星近似轨道根数（Standish，1800–2050 年有效），地心黄经误差一般在 0.1° 以内，木星土星最多约 0.2°
//   · 月亮交点（罗睺 / 计都）、远地点（月孛）：Meeus 第 47 章的平均值公式
//   · 上升点、天顶：格林尼治恒星时（IAU 1982）+ 真黄赤交角；宫位默认普拉西度制（Placidus），极圈内改用波菲利制（Porphyry）
//   · 二十八宿：《元史·历志》授时历黄道宿度（古度），以角宿距星（室女座 α，Spica）的实际位置为起点，按岁差推到出生那天
//   · 紫气：没有对应的天体，按《授时历》记载（1280 年 12 月 14 日紫气在女宿二度，每年行 13.05046 古度）推算
(function () {
  "use strict";
  const CAL = window.GEPCal;
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const norm = d => ((d % 360) + 360) % 360;
  const T = (zh, en) => (window.T ? window.T(zh, en) : zh);
  const sin = x => Math.sin(x * RAD), cos = x => Math.cos(x * RAD);
  const angDiff = (a, b) => ((a - b + 540) % 360) - 180;   // a − b，换算到 −180…180

  // ---------- 时间 ----------
  const jdUT = ms => ms / 86400000 + 2440587.5;
  const jdeOf = ms => { const jd = jdUT(ms); return jd + CAL.deltaT(2000 + (jd - 2451545) / 365.25) / 86400; };
  const cent = jd => (jd - 2451545) / 36525;

  // 章动（Meeus 第 22 章简化版）和黄赤交角
  function nutation(jde) {
    const t = cent(jde);
    const om = 125.04452 - 1934.136261 * t, ls = 280.4665 + 36000.7698 * t, lm = 218.3165 + 481267.8813 * t;
    const dpsi = (-17.20 * sin(om) - 1.32 * sin(2 * ls) - 0.23 * sin(2 * lm) + 0.21 * sin(2 * om)) / 3600;
    const deps = (9.20 * cos(om) + 0.57 * cos(2 * ls) + 0.10 * cos(2 * lm) - 0.09 * cos(2 * om)) / 3600;
    const eps0 = 23.4392911 - 0.0130042 * t - 1.64e-7 * t * t + 5.036e-7 * t * t * t;
    return { dpsi, deps, eps0, eps: eps0 + deps };
  }
  // J2000 → 某天：黄经总岁差（度）
  const precession = t => (5029.0966 * t + 1.11113 * t * t) / 3600;
  // J2000 黄道直角坐标 (x, y, z) → 某天的平黄道、平春分点：黄经、黄纬（度）。Meeus 第 21 章式 21.5–21.7（起始历元 J2000，T = 0）：
  //   η = 两个黄道的夹角，Π = 交线的黄经，p = 黄经总岁差。黄纬高的天体（冥王星轨道倾角 17°、水星 7°）
  //   用三维旋转比直接给黄经加 p 准（1800–2100 年差十几角秒）；黄纬为 0 时两者完全一样
  function precessEcliptic(x, y, z, t) {
    const s = 1 / 3600, t2 = t * t, t3 = t2 * t;
    const eta = (47.0029 * t - 0.03302 * t2 + 0.000060 * t3) * s;
    const Pi = 174.876384 + (-869.8089 * t + 0.03536 * t2) * s;
    const p = (5029.0966 * t + 1.11113 * t2 - 0.000006 * t3) * s;
    const ce = cos(eta), se = sin(eta), cP = cos(Pi), sP = sin(Pi);
    const u = sP * x - cP * y;                  // r·cosβ0·sin(Π − λ0)
    const A = ce * u - se * z, B = cP * x + sP * y, C = ce * z + se * u;
    const r = Math.hypot(x, y, z) || 1;
    return { lon: norm(p + Pi - Math.atan2(A, B) * DEG), lat: Math.asin(Math.max(-1, Math.min(1, C / r))) * DEG, r };
  }

  // ---------- 月亮（Meeus 第 47 章）----------
  // 每项 [D, M, M′, F, 系数（10⁻⁶ 度）]
  const MOON_L = [[0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],[0,1,0,0,-185116],[0,0,0,2,-114332],
    [2,0,-2,0,58793],[2,-1,-1,0,57066],[2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],[0,1,1,0,-30383],
    [2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],[4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],
    [2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],[2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689],
    [2,0,-1,2,-2602],[2,-1,-2,0,2390],[1,0,1,0,-2348],[2,-2,0,0,2236],[0,1,2,0,-2120],[0,2,0,0,-2069],[2,-2,-1,0,2048],
    [2,0,1,-2,-1773],[2,0,0,2,-1595],[4,-1,-1,0,1215],[0,0,2,2,-1110],[3,0,-1,0,-892],[2,1,1,0,-810],[4,-1,-2,0,759],
    [0,2,-1,0,-713],[2,2,-1,0,-700],[2,1,-2,0,691],[2,-1,0,-2,596],[4,0,1,0,549],[0,0,4,0,537],[4,-1,0,0,520],[1,0,-2,0,-487],
    [2,1,0,-2,-399],[0,0,2,-2,-381],[1,1,1,0,351],[3,0,-2,0,-340],[4,0,-3,0,330],[2,-1,2,0,327],[0,2,1,0,-323],[1,1,-1,0,299],[2,0,3,0,294]];
  function moonArgs(t) {
    const t2 = t * t, t3 = t2 * t, t4 = t3 * t;
    return {
      Lp: 218.3164477 + 481267.88123421 * t - 0.0015786 * t2 + t3 / 538841 - t4 / 65194000,
      D: 297.8501921 + 445267.1114034 * t - 0.0018819 * t2 + t3 / 545868 - t4 / 113065000,
      M: 357.5291092 + 35999.0502909 * t - 0.0001536 * t2 + t3 / 24490000,
      Mp: 134.9633964 + 477198.8675055 * t + 0.0087414 * t2 + t3 / 69699 - t4 / 14712000,
      F: 93.2720950 + 483202.0175233 * t - 0.0036539 * t2 - t3 / 3526000 + t4 / 863310000
    };
  }
  function moonLongitude(jde) {   // 当天平春分点的黄经（没加章动）
    const t = cent(jde), { Lp, D, M, Mp, F } = moonArgs(t);
    const E = 1 - 0.002516 * t - 0.0000074 * t * t;
    let s = 0;
    for (const [d, m, mp, f, c] of MOON_L) s += c * (m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E) * sin(d * D + m * M + mp * Mp + f * F);
    s += 3958 * sin(119.75 + 131.849 * t) + 1962 * sin(Lp - F) + 318 * sin(53.09 + 479264.290 * t);
    return norm(Lp + s / 1e6);
  }
  // 月亮升交点（北交点）：mean = true 用平均值，否则加主要周期项（真交点）
  function lunarNode(jde, mean) {
    const t = cent(jde);
    let om = 125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + t * t * t / 467441 - t ** 4 / 60616000;
    if (!mean) {
      const { D, M, Mp, F } = moonArgs(t);
      om += -1.4979 * sin(2 * (D - F)) - 0.1500 * sin(M) - 0.1226 * sin(2 * D) + 0.1176 * sin(2 * F) - 0.0801 * sin(2 * (Mp - F));
    }
    return norm(om);
  }
  // 月亮平均远地点（七政四余的月孛；西洋占星的「黑月莉莉斯」）
  const lunarApogee = jde => { const t = cent(jde); return norm(83.3532465 + 4069.0137287 * t - 0.01032 * t * t - t ** 3 / 80053 + t ** 4 / 18999000 + 180); };

  // ---------- 行星（JPL 近似轨道根数，J2000 黄道和春分点）----------
  // [a, e, I, L, 近日点黄经 ϖ, 升交点黄经 Ω] 和每世纪的变化
  const ORB = {
    mercury: [[0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
    venus:   [[0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255], [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418]],
    earth:   [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
    mars:    [[1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
    jupiter: [[5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
    saturn:  [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
    uranus:  [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
    neptune: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]],
    pluto:   [[39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684], [-0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482]]
  };
  function helio(name, t) {   // 日心黄道直角坐标（天文单位）
    const [el, rt] = ORB[name], v = el.map((x, i) => x + rt[i] * t);
    const [a, e, I, L, w, O] = v, om = w - O;
    let M = norm(L - w); if (M > 180) M -= 360;
    const eDeg = e * DEG;
    let E = M + eDeg * sin(M);
    for (let i = 0; i < 12; i++) {
      const dE = (M - (E - eDeg * sin(E))) / (1 - e * cos(E));
      E += dE; if (Math.abs(dE) < 1e-9) break;
    }
    const xp = a * (cos(E) - e), yp = a * Math.sqrt(1 - e * e) * sin(E);
    const co = cos(om), so = sin(om), cO = cos(O), sO = sin(O), cI = cos(I), sI = sin(I);
    return [(co * cO - so * sO * cI) * xp + (-so * cO - co * sO * cI) * yp,
            (co * sO + so * cO * cI) * xp + (-so * sO + co * cO * cI) * yp,
            so * sI * xp + co * sI * yp];
  }
  // 地心黄经、黄纬、距离（J2000 → 当天平黄道、平春分点，三维岁差旋转，没加章动），含光行时
  function planetEcliptic(name, jde) {
    const t = cent(jde), E = helio("earth", t);
    let P = helio(name, t);
    const d0 = Math.hypot(P[0] - E[0], P[1] - E[1], P[2] - E[2]);
    P = helio(name, cent(jde - 0.0057755183 * d0));
    return precessEcliptic(P[0] - E[0], P[1] - E[1], P[2] - E[2], t);
  }
  const planetLongitude = (name, jde) => planetEcliptic(name, jde).lon;   // 地心黄经（当天平春分点，没加章动）

  // ---------- 某个时刻所有天体的视黄经（当天真春分点）----------
  const BODY_ORDER = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
  function lonAt(name, jde, dpsi) {
    if (name === "sun") return CAL.sunLongitude(jde);
    if (name === "moon") return norm(moonLongitude(jde) + dpsi);
    return norm(planetLongitude(name, jde) + dpsi);
  }
  function positions(ms) {
    const jde = jdeOf(ms), nu = nutation(jde), out = {};
    for (const n of BODY_ORDER) {
      const lon = lonAt(n, jde, nu.dpsi);
      // 每天走多少度（负数 = 逆行）
      const speed = n === "sun" || n === "moon" ? null : angDiff(lonAt(n, jde + 0.5, nu.dpsi), lonAt(n, jde - 0.5, nu.dpsi));
      out[n] = { lon, speed, retro: speed != null && speed < 0 };
    }
    out.trueNode = { lon: lunarNode(jde, false) };
    out.meanNode = { lon: lunarNode(jde, true) };
    out.apogee = { lon: lunarApogee(jde) };
    return { jde, nu, bodies: out };
  }

  // ---------- 上升点、天顶、宫位 ----------
  // 格林尼治平恒星时（度，IAU 1982），jd 为世界时
  const gmstDeg = jd => { const t = cent(jd); return norm(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * t * t - t * t * t / 38710000); };
  // highLatWarning：|纬度| ≥ 58°（例如北欧、阿拉斯加）时上升点一天里走得很不均匀，宫位制容易失真
  function angles(ms, lat, lng) {
    const jd = jdUT(ms), jde = jdeOf(ms), nu = nutation(jde);
    const gmst = gmstDeg(jd);
    const ramc = norm(gmst + nu.dpsi * cos(nu.eps) + lng), eps = nu.eps;
    const mc = norm(Math.atan2(sin(ramc), cos(ramc) * cos(eps)) * DEG);
    const asc = norm(Math.atan2(cos(ramc), -(sin(ramc) * cos(eps) + Math.tan(lat * RAD) * sin(eps))) * DEG);
    return { ramc, mc, asc, eps, lat, highLatWarning: lat != null && Math.abs(lat) >= 58 };
  }
  // 太阳的地平高度（度）：视黄经 → 赤经赤纬，再用当地视恒星时和纬度（南半球纬度是负数，公式照样成立）；缺经纬度返回 null
  function sunAltitude(ms, lat, lng) {
    if (!(typeof lat === "number" && Number.isFinite(lat) && typeof lng === "number" && Number.isFinite(lng))) return null;
    const jd = jdUT(ms), jde = jdeOf(ms), nu = nutation(jde), eps = nu.eps, lam = CAL.sunLongitude(jde);
    const ra = norm(Math.atan2(cos(eps) * sin(lam), cos(lam)) * DEG), dec = Math.asin(sin(eps) * sin(lam)) * DEG;
    const lst = norm(gmstDeg(jd) + nu.dpsi * cos(eps) + lng);
    const s = sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(lst - ra);
    return Math.asin(Math.max(-1, Math.min(1, s))) * DEG;
  }
  // 日生 / 夜生（占星的 sect）：太阳在地平线以上 = "day"
  const sectOf = alt => alt == null ? null : alt > 0 ? "day" : "night";
  const raToLon = (ra, eps) => norm(Math.atan2(sin(ra), cos(ra) * cos(eps)) * DEG);
  // 普拉西度制：11、12 宫按上半弧的 1/3、2/3，2、3 宫按下半弧；极圈内求不出来时返回 null
  function placidus(a) {
    const { ramc, eps, lat } = a, tphi = Math.tan(lat * RAD);
    const cusp = (k, below) => {
      let lam = raToLon(ramc + (below ? 90 + 90 * k : 90 * k), eps);
      for (let i = 0; i < 50; i++) {
        const dec = Math.asin(sin(eps) * sin(lam));
        const x = tphi * Math.tan(dec);
        if (Math.abs(x) >= 1) return null;
        const sad = 90 + Math.asin(x) * DEG;   // 昼半弧
        const ra = below ? ramc + 180 * k + (1 - k) * sad : ramc + k * sad;
        const nl = raToLon(ra, eps);
        if (Math.abs(angDiff(nl, lam)) < 1e-8) return nl;
        lam = nl;
      }
      return lam;
    };
    const c11 = cusp(1 / 3, false), c12 = cusp(2 / 3, false), c2 = cusp(1 / 3, true), c3 = cusp(2 / 3, true);
    if ([c11, c12, c2, c3].some(v => v == null)) return null;
    return [a.asc, c2, c3, norm(a.mc + 180), norm(c11 + 180), norm(c12 + 180), norm(a.asc + 180), norm(c2 + 180), norm(c3 + 180), a.mc, c11, c12];
  }
  function porphyry(a) {
    const q1 = norm(a.asc - a.mc) / 3, q2 = norm(a.mc + 180 - a.asc) / 3;
    const c = [a.asc, a.asc + q2, a.asc + 2 * q2, a.mc + 180, a.mc + 180 + q1, a.mc + 180 + 2 * q1];
    return [...c, ...c.map(v => v + 180)].map(norm);
  }
  const wholeSign = a => Array.from({ length: 12 }, (_, i) => norm(Math.floor(a.asc / 30) * 30 + i * 30));
  // 宫头必须按黄经顺序一圈排下来：每一宫宽度在 0°–180° 之间，加起来正好 360°
  function cuspsMonotonic(c) {
    if (!Array.isArray(c) || c.length !== 12 || c.some(v => !Number.isFinite(v))) return false;
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const w = norm(c[(i + 1) % 12] - c[i]);
      if (w <= 0 || w >= 180) return false;
      sum += w;
    }
    return Math.abs(sum - 360) < 1e-6;
  }
  // 普拉西度制求不出来（极圈内）或求出来的宫头顺序不对（高纬度时可能），改用波菲利制：fallback = true
  function houses(a, system = "placidus") {
    const highLatWarning = !!(a && a.lat != null && Math.abs(a.lat) >= 58);
    if (system === "whole") return { system: "whole", cusps: wholeSign(a), highLatWarning };
    if (system === "placidus") {
      const p = placidus(a);
      if (p && cuspsMonotonic(p)) return { system: "placidus", cusps: p, highLatWarning };
      return { system: "porphyry", cusps: porphyry(a), fallback: true, fallbackReason: "polar_or_nonmono", highLatWarning };
    }
    return { system: "porphyry", cusps: porphyry(a), fallback: false, highLatWarning };
  }
  function houseOf(lon, cusps) {   // 1–12
    for (let i = 0; i < 12; i++) {
      const a = cusps[i], b = cusps[(i + 1) % 12];
      if (norm(lon - a) < norm(b - a)) return i + 1;
    }
    return 1;
  }

  // ---------- 星座、相位 ----------
  const SIGNS = ["白羊", "金牛", "双子", "巨蟹", "狮子", "处女", "天秤", "天蝎", "射手", "摩羯", "水瓶", "双鱼"];
  const SIGNS_EN = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
  const SIGN_GLYPH = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map(g => g + "︎");
  const signOf = lon => Math.floor(norm(lon) / 30);
  const signName = s => T(SIGNS[s] + "座", SIGNS_EN[s]);
  const degText = lon => { const d = norm(lon) % 30, i = Math.floor(d), m = Math.floor((d - i) * 60); return `${i}°${String(m).padStart(2, "0")}′`; };
  const posText = lon => `${signName(signOf(lon))} ${degText(lon)}`;
  const BODY_NAMES = {
    sun: ["太阳", "Sun", "☉"], moon: ["月亮", "Moon", "☽"], mercury: ["水星", "Mercury", "☿"], venus: ["金星", "Venus", "♀"],
    mars: ["火星", "Mars", "♂"], jupiter: ["木星", "Jupiter", "♃"], saturn: ["土星", "Saturn", "♄"], uranus: ["天王星", "Uranus", "♅"],
    neptune: ["海王星", "Neptune", "♆"], pluto: ["冥王星", "Pluto", "♇"], node: ["北交点", "North Node", "☊"], asc: ["上升点", "Ascendant", "AC"], mc: ["天顶", "Midheaven", "MC"]
  };
  const bodyName = n => T(BODY_NAMES[n][0], BODY_NAMES[n][1]);
  const glyph = n => BODY_NAMES[n][2].length === 1 ? BODY_NAMES[n][2] + "︎" : BODY_NAMES[n][2];
  // 相位：[角度, id, 中文, 英文, 容许度]
  const ASPECTS = [[0, "conj", "合相", "conjunction", 8], [60, "sext", "六分相", "sextile", 5], [90, "square", "四分相", "square", 7],
                   [120, "trine", "三分相", "trine", 7], [180, "opp", "对分相", "opposition", 8]];
  function aspectBetween(a, b, orbScale = 1, luminary = false) {
    const d = Math.abs(angDiff(a, b));
    for (const [ang, id, zh, en, orb] of ASPECTS) {
      const o = (orb + (luminary ? 2 : 0)) * orbScale;
      if (Math.abs(d - ang) <= o) return { id, angle: ang, orb: Math.abs(d - ang), name: T(zh, en) };
    }
    return null;
  }
  // 本命盘内部的相位
  function natalAspects(pts) {
    const keys = Object.keys(pts), out = [];
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i], b = keys[j];
      if ((a === "asc" && b === "mc") || (a === "mc" && b === "asc")) continue;
      const lum = ["sun", "moon"].includes(a) || ["sun", "moon"].includes(b);
      const asp = aspectBetween(pts[a], pts[b], ["asc", "mc", "node"].includes(a) || ["asc", "mc", "node"].includes(b) ? 0.6 : 1, lum);
      if (asp) out.push({ a, b, ...asp });
    }
    return out.sort((x, y) => x.orb - y.orb);
  }

  // ---------- 二十八宿（授时历黄道宿度，古度）----------
  // [宿名, 拼音, 七曜（日 月 火 水 木 金 土）, 动物, 宽度（古度）]
  const XIU = [["角", "Jiao", "木", "蛟", 12.87], ["亢", "Kang", "金", "龙", 9.56], ["氐", "Di", "土", "貉", 16.40], ["房", "Fang", "日", "兔", 5.48],
    ["心", "Xin", "月", "狐", 6.27], ["尾", "Wei", "火", "虎", 17.95], ["箕", "Ji", "水", "豹", 9.59], ["斗", "Dou", "木", "獬", 23.47],
    ["牛", "Niu", "金", "牛", 6.90], ["女", "Nü", "土", "蝠", 11.12], ["虚", "Xu", "日", "鼠", 9.0075], ["危", "Wei", "月", "燕", 15.95],
    ["室", "Shi", "火", "猪", 18.32], ["壁", "Bi", "水", "㺄", 9.34], ["奎", "Kui", "木", "狼", 17.87], ["娄", "Lou", "金", "狗", 12.36],
    ["胃", "Wei", "土", "雉", 15.81], ["昴", "Mao", "日", "鸡", 11.08], ["毕", "Bi", "月", "乌", 16.50], ["觜", "Zi", "火", "猴", 0.05],
    ["参", "Shen", "水", "猿", 10.28], ["井", "Jing", "木", "犴", 31.03], ["鬼", "Gui", "金", "羊", 2.11], ["柳", "Liu", "土", "獐", 13.00],
    ["星", "Xing", "日", "马", 6.31], ["张", "Zhang", "月", "鹿", 17.79], ["翼", "Yi", "火", "蛇", 20.09], ["轸", "Zhen", "水", "蚓", 18.75]];
  const XIU_TOTAL = XIU.reduce((s, x) => s + x[4], 0);
  const XIU_START = XIU.reduce((a, x, i) => (a.push(i ? a[i - 1] + XIU[i - 1][4] : 0), a), []);
  // 角宿距星 Spica（室女座 α）J2000 赤经 13h25m11.58s、赤纬 −11°09′40.8″ → 黄经
  const SPICA_LON2000 = (() => {
    const ra = 201.29824, dec = -11.16133, e = 23.4392911;
    return norm(Math.atan2(sin(ra) * cos(e) + Math.tan(dec * RAD) * sin(e), cos(ra)) * DEG);
  })();
  // 角宿起点（当天黄经）：岁差 + 章动，和 lonAt() 的视黄经（当天真春分点）同一个参照系（以前少了章动，差约 17″）
  const jiaoStart = jde => norm(SPICA_LON2000 + precession(cent(jde)) + nutation(jde).dpsi);
  function xiuOf(lon, jde) {
    const q = norm(lon - jiaoStart(jde)) * XIU_TOTAL / 360;
    let i = 27; while (i > 0 && XIU_START[i] > q) i--;
    return { i, du: q - XIU_START[i], name: XIU[i][0], ruler: XIU[i][2], text: T(`${XIU[i][0]}宿 ${(q - XIU_START[i]).toFixed(1)} 度`, `${XIU[i][1]} ${(q - XIU_START[i]).toFixed(1)}`) };
  }
  // 紫气：《授时历》至元十七年天正冬至（儒略历 1280 年 12 月 14 日 01:29:36，北京时间）在女宿二度，每年行 13.05046 古度（顺行）
  const ZIQI_EPOCH = 2188925.2289;   // 上面那个时刻的儒略日（世界时）
  function ziqiLongitude(jde) {
    const q = XIU_START[9] + 2 + 13.050460 * (jde - ZIQI_EPOCH) / 365.2425;
    return norm(jiaoStart(jde) + norm(q * 360 / XIU_TOTAL));
  }
  // 七政四余的十二宫：恒星制（宫随星宿：子宫从女宿二度六分起，每宫 30°）或回归制（宫随节气，和西洋星座同界）
  const ZI_GONG_OFFSET = (XIU_START[9] + 2.06) * 360 / XIU_TOTAL;
  // 黄道十二宫（0 = 白羊）→ 地支宫：白羊 = 戌、金牛 = 酉 …… 宝瓶 = 子、双鱼 = 亥
  const signToBranch = s => (10 - s + 12) % 12;
  function gongOf(lon, jde, sidereal) {
    if (!sidereal) return { sign: signOf(lon), branch: signToBranch(signOf(lon)), deg: norm(lon) % 30 };
    const rel = norm(lon - jiaoStart(jde) - ZI_GONG_OFFSET), s = (10 + Math.floor(rel / 30)) % 12;
    return { sign: s, branch: signToBranch(s), deg: rel % 30 };
  }
  // 十二宫的名字（地支宫）：玄枵（子）……；宫主（七政）
  const GONG_NAMES = ["玄枵", "星纪", "析木", "大火", "寿星", "鹑尾", "鹑火", "鹑首", "实沈", "大梁", "降娄", "娵訾"];
  const GONG_LORD = ["saturn", "saturn", "jupiter", "mars", "venus", "mercury", "sun", "moon", "mercury", "venus", "mars", "jupiter"];
  // 七政四余的人事十二宫（从命宫起，按地支逆排）
  const QZ_HOUSES = [["命宫", "Life"], ["财帛", "Wealth"], ["兄弟", "Siblings"], ["田宅", "Property"], ["男女", "Children"], ["奴仆", "Helpers"],
                     ["夫妻", "Marriage"], ["疾厄", "Health"], ["迁移", "Travel"], ["官禄", "Career"], ["福德", "Fortune"], ["相貌", "Appearance"]];
  // 七政：入垣（本宫）、升殿（旺）、失垣、落陷（按地支宫）
  const DIGNITY = {
    sun: { home: [6], exalt: [10], detr: [0], fall: [4] }, moon: { home: [7], exalt: [9], detr: [1], fall: [3] },
    mercury: { home: [5, 8], exalt: [5], detr: [11, 2], fall: [11] }, venus: { home: [4, 9], exalt: [11], detr: [10, 3], fall: [5] },
    mars: { home: [3, 10], exalt: [1], detr: [9, 4], fall: [7] }, jupiter: { home: [2, 11], exalt: [7], detr: [8, 5], fall: [1] },
    saturn: { home: [0, 1], exalt: [4], detr: [6, 7], fall: [10] }
  };
  function dignityOf(body, branch) {
    const d = DIGNITY[body]; if (!d) return null;
    if (d.home.includes(branch)) return { key: "home", text: T("入垣", "domicile"), pts: 2 };
    if (d.exalt.includes(branch)) return { key: "exalt", text: T("升殿", "exalted"), pts: 2 };
    if (d.detr.includes(branch)) return { key: "detr", text: T("失垣", "detriment"), pts: -1 };
    if (d.fall.includes(branch)) return { key: "fall", text: T("落陷", "fall"), pts: -2 };
    return null;
  }
  const QZ_BODIES = {
    sun: ["太阳", "Sun (Taiyang)", "日"], moon: ["太阴", "Moon (Taiyin)", "月"], mercury: ["水星", "Mercury (Chenxing)", "水"], venus: ["金星", "Venus (Taibai)", "金"],
    mars: ["火星", "Mars (Yinghuo)", "火"], jupiter: ["木星", "Jupiter (Suixing)", "木"], saturn: ["土星", "Saturn (Zhenxing)", "土"],
    luohou: ["罗睺", "Luohou", "罗"], jidu: ["计都", "Jidu", "计"], yuebei: ["月孛", "Yuebei", "孛"], ziqi: ["紫气", "Ziqi", "炁"]
  };
  const RULER_BODY = { 日: "sun", 月: "moon", 火: "mars", 水: "mercury", 木: "jupiter", 金: "venus", 土: "saturn" };
  // 七政四余盘。opt = { sidereal（恒星制，默认 true）, newLuoJi（清代新法：罗睺 = 升交点；默认按星命家旧法：罗睺 = 降交点）}
  function qizheng(ms, lat, lng, opt = {}) {
    const sidereal = opt.sidereal !== false, jde = jdeOf(ms), p = positions(ms);
    const node = p.bodies.meanNode.lon;
    const lons = {
      sun: p.bodies.sun.lon, moon: p.bodies.moon.lon, mercury: p.bodies.mercury.lon, venus: p.bodies.venus.lon,
      mars: p.bodies.mars.lon, jupiter: p.bodies.jupiter.lon, saturn: p.bodies.saturn.lon,
      luohou: opt.newLuoJi ? node : norm(node + 180), jidu: opt.newLuoJi ? norm(node + 180) : node,
      yuebei: p.bodies.apogee.lon, ziqi: ziqiLongitude(jde)
    };
    const bodies = {};
    for (const [k, lon] of Object.entries(lons)) {
      const g = gongOf(lon, jde, sidereal), x = xiuOf(lon, jde), b = p.bodies[k];
      bodies[k] = { lon, gong: g, xiu: x, retro: k === "luohou" || k === "jidu" ? true : !!(b && b.retro), dignity: dignityOf(k, g.branch) };
    }
    let ming = null, shen = null, sunAlt = null;
    if (lat != null && lng != null) {
      const a = angles(ms, lat, lng), g = gongOf(a.asc, jde, sidereal), x = xiuOf(a.asc, jde);
      ming = { lon: a.asc, gong: g, xiu: x, lord: GONG_LORD[g.branch], duLord: RULER_BODY[x.ruler] };
      sunAlt = sunAltitude(ms, lat, lng);
    }
    const mg = bodies.moon.gong;
    shen = { branch: mg.branch, lord: GONG_LORD[mg.branch] };   // 身宫：太阴所在的宫
    const houseOfBranch = br => ming ? ((ming.gong.branch - br + 12) % 12) : null;   // 0 = 命宫
    return { jde, sidereal, newLuoJi: !!opt.newLuoJi, bodies, ming, shen, houseOfBranch, sunAlt, sect: sectOf(sunAlt) };
  }

  // ---------- 本命盘 ----------
  // 有经纬度时多给 sunAlt（出生时太阳的地平高度）和 sect（"day" 日生 / "night" 夜生）
  function natal(ms, lat, lng, system = "placidus") {
    const p = positions(ms), a = lat != null && lng != null ? angles(ms, lat, lng) : null;
    const h = a ? houses(a, system) : null;
    const pts = {};
    for (const n of BODY_ORDER) pts[n] = p.bodies[n].lon;
    pts.node = p.bodies.trueNode.lon;
    if (a) { pts.asc = a.asc; pts.mc = a.mc; }
    const sunAlt = a ? sunAltitude(ms, lat, lng) : null;
    return { ms, pos: p, angles: a, houses: h, pts, aspects: natalAspects(pts), sunAlt, sect: sectOf(sunAlt) };
  }

  window.GEPAstro = {
    norm, angDiff, jdUT, jdeOf, nutation, precession, precessEcliptic, moonLongitude, lunarNode, lunarApogee, planetLongitude, planetEcliptic, positions,
    angles, houses, houseOf, sunAltitude, sectOf, SIGNS, SIGNS_EN, SIGN_GLYPH, signOf, signName, degText, posText, BODY_ORDER, BODY_NAMES, bodyName, glyph,
    ASPECTS, aspectBetween, natalAspects, natal,
    XIU, XIU_TOTAL, XIU_START, SPICA_LON2000, jiaoStart, xiuOf, ziqiLongitude, gongOf, signToBranch, GONG_NAMES, GONG_LORD,
    QZ_HOUSES, QZ_BODIES, RULER_BODY, DIGNITY, dignityOf, qizheng
  };
})();
