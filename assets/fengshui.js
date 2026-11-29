// 风水模块（找房页面和首页共用）。放置位置：仓库里的 assets/fengshui.js
//
// 现在是"打好的地基"，还没有具体的风水判断：
//   · 罗盘基础数据：二十四山、后天八卦（方位、五行、洛书数、卦象）
//   · 磁偏角：地图上的"北"是正北（真北），罗盘指的是磁北。澳洲两者差得不少
//     （悉尼约 13°，差不多一个山 15°），所以用美国 NOAA / 英国 BGS 的世界地磁模型 WMM2025 换算
//   · 坐向：房子正面朝向（地图方位角）→ 罗盘读数 → 坐 X 向 Y、正向 / 兼向 / 空亡
//   · 罗盘图（SVG），以后放到找房地图上
//   · 和找房页面对接的接口：ready、check()、mapLayer()
//
// 下一步（按你的要求）：自动判断房子朝向（地块正面对着哪条路）、周边环境（路冲、水、山、医院、墓地等）、
// 选用的流派（八宅、玄空飞星等）。做好后把 ready 改成 true，找房页面就会显示「风水」检查和地图图层。
(function () {
  "use strict";

  // ---------- 后天八卦：方位、五行、洛书数；lines 是卦象从下到上（1 = 阳爻，0 = 阴爻） ----------
  // 英文网页显示拼音和英文（element_en、py）
  const TRIGRAMS = {
    kan:  { name: "坎", py: "Kan",  dir: "北",   element: "水", element_en: "Water", number: 1, lines: [0, 1, 0] },
    gen:  { name: "艮", py: "Gen",  dir: "东北", element: "土", element_en: "Earth", number: 8, lines: [0, 0, 1] },
    zhen: { name: "震", py: "Zhen", dir: "东",   element: "木", element_en: "Wood",  number: 3, lines: [1, 0, 0] },
    xun:  { name: "巽", py: "Xun",  dir: "东南", element: "木", element_en: "Wood",  number: 4, lines: [0, 1, 1] },
    li:   { name: "离", py: "Li",   dir: "南",   element: "火", element_en: "Fire",  number: 9, lines: [1, 0, 1] },
    kun:  { name: "坤", py: "Kun",  dir: "西南", element: "土", element_en: "Earth", number: 2, lines: [0, 0, 0] },
    dui:  { name: "兑", py: "Dui",  dir: "西",   element: "金", element_en: "Metal", number: 7, lines: [1, 1, 0] },
    qian: { name: "乾", py: "Qian", dir: "西北", element: "金", element_en: "Metal", number: 6, lines: [1, 1, 1] }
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

  const norm = d => ((d % 360) + 360) % 360;
  const DIR8 = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
  const DIR8_EN = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const dir8 = deg => (en ? DIR8_EN : DIR8)[Math.floor(norm(deg + 22.5) / 45)];
  const mountainAt = deg => MOUNTAINS[Math.floor(norm(deg + 7.5) / 15)];

  // 正向 / 兼向 / 空亡（常见的说法；不同流派的度数不一样，以后按你用的方法改这两个数）
  const ZHENG_MAX = 3;     // 离本山正中 3° 以内 = 正向
  const VOID_EDGE = 1.5;   // 离两山交界 1.5° 以内 = 空亡（交界在两卦之间 = 大空亡，同一卦里 = 小空亡）
  function lineInfo(deg) {
    const m = mountainAt(deg);
    const off = ((norm(deg) - m.center + 540) % 360) - 180;   // -7.5 … +7.5，正数 = 偏向顺时针下一山
    const nb = MOUNTAINS[(m.index + (off >= 0 ? 1 : 23)) % 24];
    if (Math.abs(off) <= ZHENG_MAX) return { kind: "正向", offset: off, text: T("正" + m.name, "centred on " + mName(m)) };
    if (7.5 - Math.abs(off) <= VOID_EDGE) {
      const big = nb.trigram !== m.trigram;
      return { kind: big ? "大空亡" : "小空亡", offset: off, neighbor: nb,
               text: T(`${m.name}、${nb.name}交界（${big ? "大空亡，出卦" : "小空亡"}）`,
                       `on the line between ${mName(m)} and ${mName(nb)} (${big ? "major void line, between two trigrams" : "minor void line"})`) };
    }
    return { kind: "兼向", offset: off, neighbor: nb, text: T(`${m.name}兼${nb.name}`, `${mName(m)} leaning towards ${mName(nb)}`) };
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
  function geomag(lat, lng, date = new Date(), heightKm = 0) {
    const N = 12, size = (N + 1) * (N + 2) / 2, rad = Math.PI / 180;
    const t = typeof date === "number" ? date : decimalYear(date);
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
    return { X, Y, Z, D: Math.atan2(Y, X) / rad, I: Math.atan2(Z, Math.hypot(X, Y)) / rad, year: t,
             valid: t >= WMM_EPOCH && t < WMM_EPOCH + 5 };
  }
  const declination = (lat, lng, date) => geomag(lat, lng, date).D;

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
  function luopanSvg({ size = 160, facing = null, title = T("罗盘：二十四山、八卦、八方", "Compass: 24 mountains, eight trigrams, eight directions") } = {}) {
    const C = 100, R0 = 97, R1 = 75, R2 = 51, R3 = 30;
    const pt = (deg, r) => [C + r * Math.sin(deg * Math.PI / 180), C - r * Math.cos(deg * Math.PI / 180)];
    const f = v => v.toFixed(2);
    const line = (deg, r1, r2, style) => { const [x1, y1] = pt(deg, r1), [x2, y2] = pt(deg, r2); return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" style="${style}"/>`; };
    const sector = (from, to, r1, r2, style) => {
      const [a, b] = [pt(from, r2), pt(to, r2)], [c, d] = [pt(to, r1), pt(from, r1)];
      return `<path d="M${f(a[0])} ${f(a[1])}A${r2} ${r2} 0 0 1 ${f(b[0])} ${f(b[1])}L${f(c[0])} ${f(c[1])}A${r1} ${r1} 0 0 0 ${f(d[0])} ${f(d[1])}Z" style="${style}"/>`;
    };
    const thin = "stroke:var(--grid);stroke-width:1", ring = "fill:none;stroke:var(--axis);stroke-width:1";
    let s = `<svg class="luopan" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="${title}">`;
    s += `<circle cx="${C}" cy="${C}" r="${R0}" style="fill:var(--surface);stroke:var(--axis);stroke-width:1.4"/>`;
    if (facing != null) {
      const fm = mountainAt(facing), sm = mountainAt(facing + 180);
      s += sector(fm.center - 7.5, fm.center + 7.5, R1, R0, "fill:var(--c-red-bg)");
      s += sector(sm.center - 7.5, sm.center + 7.5, R1, R0, "fill:rgba(127,127,120,0.14)");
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
    s += `<path d="M${C} ${C - 22}L${C + 4.6} ${C}L${C - 4.6} ${C}Z" style="fill:var(--c-red)"/>`;
    s += `<path d="M${C} ${C + 22}L${C + 4.6} ${C}L${C - 4.6} ${C}Z" style="fill:var(--axis)"/>`;
    s += `<circle cx="${C}" cy="${C}" r="3" style="fill:var(--surface);stroke:var(--ink-2);stroke-width:1.2"/>`;
    return s + "</svg>";
  }

  window.FengShui = {
    version: "0.1（地基）",
    ready: false,   // 风水功能做好以后改成 true：找房页面会显示「风水」检查和地图图层
    TRIGRAMS, TRIGRAM_ORDER, MOUNTAINS, DIR8,
    norm, dir8, mountainAt, lineInfo, geomag, declination, compass, bearing, luopanSvg,
    // 找房页面的接口（ready 是 true 时才会被调用）
    //   check(candidate, ctx)：候选房源「风水」那一行，返回 { level: "ok" | "info" | "warn" | "bad", text, detail }
    //   mapLayer(ctx)：地图上的「风水」图层（Leaflet 图层），ctx = { map, state, L }
    check() { return { level: "info", text: T("风水功能还在准备中", "Feng shui is still being prepared") }; },
    mapLayer(ctx) { return ctx && ctx.L ? ctx.L.layerGroup() : null; }
  };
})();
