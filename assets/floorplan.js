// 平面公寓 / Unit 精准定位与户型图罗盘叠加模块（window.GEPFloorplan）
// 放置位置：仓库里的 assets/floorplan.js（由 fengshui.html 引入，纯浏览器本地运行，不上传户型图）
//
// 解决两个现实痛点：
//   1. 联排/别墅群（如 13/41 Hurlingham Rd）：澳洲 Built Strata 政府公开 GIS 只有母地块外框，需在航拍图点准自家屋顶或用户型图定朝向；
//   2. 高层平面公寓（如 41/89 Aberdeen St）：上下堆叠，卫星图看不到单户位于哪一角、阳台朝哪边、入户门开在哪里。
//      通过「大楼四面正交轴线一键定向」+「上传/粘贴广告户型图校准指北针并点选屋心、阳台、入户门及门开向」，
//      精确算出阳台朝向、入户门落宫（全屋九宫位置）、入户门开向（户内朝门外度数），并在分析后把九宫飞星直接叠画到户型图上。
(function () {
  "use strict";

  const en = () => !!(window.GEP && window.GEP.en);
  const T = (zh, eng) => (en() ? eng : zh);
  const RAD = Math.PI / 180;
  const DEG = 180 / Math.PI;
  const norm = d => ((d % 360) + 360) % 360;
  const r1 = v => Math.round(v * 10) / 10;

  // 河图楼层五行：1/6 水(4)，2/7 火(1)，3/8 木(0)，4/9 金(3)，5/0 土(2)
  const FLOOR_EL = { 1: 4, 6: 4, 2: 1, 7: 1, 3: 0, 8: 0, 4: 3, 9: 3, 5: 2, 0: 2 };

  // ---------- 解析地址里的 Unit / 单元号 ----------
  function detectUnitInfo(address) {
    const s = String(address || "").trim();
    if (!s) return { isUnit: false, unit: null, floorGuess: null, kindGuess: "house" };
    let unit = null, prefixWord = "";
    let m = s.match(/^\s*(UNIT|APT|APARTMENT|SUITE|FLAT|VILLA|TOWNHOUSE|PENTHOUSE|U)\s*\.?\s*([A-Z]{0,3}\d+[A-Z]?)\b/i);
    if (m) { prefixWord = m[1].toUpperCase(); unit = m[2].toUpperCase(); }
    else if ((m = s.match(/^\s*([A-Z]{0,3}\d+[A-Z]?)\s*\/\s*\d+/i))) unit = m[1].toUpperCase();
    if (!unit) return { isUnit: false, unit: null, floorGuess: null, kindGuess: "house" };
    const n = parseInt(unit.replace(/^[A-Z]+/, ""), 10);
    // 高层公寓常见编号：G01/G2 = 1 楼，101–9999（如 502 / 1205 / 1805）= 前 1–2 位为楼层；
    // 两位数如 41 可能是 9 层公寓第 41 户也可能是大联排小区，不强制填楼层，只交由用户确认
    let floorGuess = null;
    if (/^G\d/i.test(unit)) floorGuess = 1;
    else if (/^\d{3,4}[A-Z]?$/.test(unit) && isFinite(n) && n >= 100 && n < 10000) floorGuess = Math.floor(n / 100);
    const isAptHint = /^(APT|APARTMENT|SUITE|FLAT|PENTHOUSE)$/.test(prefixWord) ||
                      /^(G|LG|PH|L|B|M)\d/i.test(unit) ||
                      (floorGuess != null && floorGuess >= 1);
    const isVillaHint = /^(VILLA|TOWNHOUSE)$/.test(prefixWord);
    const kindGuess = isVillaHint ? "villa" : (isAptHint ? "apt" : "villa");
    return { isUnit: true, unit, floorGuess, kindGuess };
  }

  // ---------- 零网络几何回退：由地块多边形最长直边推算主轴法线（Overpass 繁忙时仍可即时给四面选项） ----------
  function ringPrimaryAxis(ring, lat, lng) {
    if (!ring || ring.length < 4 || lat == null || lng == null) return null;
    const FS = window.FengShui;
    const P = FS && FS.projector ? FS.projector(lat, lng) : (la, ln) => [(ln - lng) * 111320 * Math.cos(lat * RAD), (la - lat) * 110540];
    const R = ring.map(p => P(p[1], p[0]));
    const cx = R.reduce((s, q) => s + q[0], 0) / R.length;
    const cy = R.reduce((s, q) => s + q[1], 0) / R.length;
    let bestLen = 0, bestDeg = null;
    for (let i = 0; i + 1 < R.length; i++) {
      const a = R[i], b = R[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 4 || len <= bestLen) continue;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      let nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
      if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }
      bestLen = len;
      bestDeg = norm(Math.atan2(nx, ny) * DEG);
    }
    return bestDeg != null ? r1(bestDeg) : null;
  }

  // ---------- 由大楼门前街道/楼体正立面角度，推算整栋楼的 4 个正交面 ----------
  function buildingFaces(frontTrueDeg, roadName, lat, lng, isApprox = false) {
    const FS = window.FengShui;
    if (!FS || !isFinite(frontTrueDeg)) return [];
    const decl = lat != null && lng != null ? FS.declination(lat, lng) : 0;
    const road = roadName ? T(`（${roadName}）`, ` (${roadName})`) : "";
    const defs = isApprox && !roadName ? [
      { id: "front", off: 0,   zh: "楼体主轴面 A（按地块边）", en: "Building face A (lot edge)" },
      { id: "back",  off: 180, zh: "楼体对面 B（+180°）",     en: "Opposite face B (+180°)" },
      { id: "left",  off: 270, zh: "楼体侧面 C（−90°）",      en: "Side face C (−90°)" },
      { id: "right", off: 90,  zh: "楼体侧面 D（+90°）",      en: "Side face D (+90°)" }
    ] : [
      { id: "front", off: 0,   zh: `临街正面${road}`, en: `Street front${road}` },
      { id: "back",  off: 180, zh: "背街背面",        en: "Rear / away from street" },
      { id: "left",  off: 270, zh: "大楼左侧面",      en: "Left side of building" },
      { id: "right", off: 90,  zh: "大楼右侧面",      en: "Right side of building" }
    ];
    return defs.map(d => {
      const trueDeg = norm(frontTrueDeg + d.off);
      const magDeg = norm(trueDeg - decl);
      const mtn = FS.mountainAt(magDeg);
      const sit = FS.mountainAt(magDeg + 180);
      return {
        id: d.id,
        label: T(d.zh, d.en),
        trueDeg: r1(trueDeg),
        magDeg: r1(magDeg),
        dirName: FS.dir8(trueDeg),
        mountainLabel: T(`坐${sit.name}向${mtn.name}`, `Sit ${sit.py} / Face ${mtn.py}`)
      };
    });
  }

  // ---------- 河图楼层五行 ----------
  function floorElement(floorNum) {
    const n = parseInt(floorNum, 10);
    if (!isFinite(n) || n <= 0) return null;
    const FS = window.FengShui;
    const tail = n % 10;
    const el = FLOOR_EL[tail];
    return {
      floor: n,
      tail,
      el,
      elName: FS ? FS.elName(el) : String(el),
      rule: T(`尾数 ${tail}（河图：1/6 水、2/7 火、3/8 木、4/9 金、5/0 土）`, `last digit ${tail} (Hetu: 1/6 Water, 2/7 Fire, 3/8 Wood, 4/9 Metal, 5/0 Earth)`)
    };
  }

  // ---------- 高层/平面公寓专项诊断（入户门落宫 + 阳台/门向双盘对比 + 楼层五行） ----------
  function diagnoseApartment({ ev, mainKey, apt, family, evalCtx }) {
    const FS = window.FengShui;
    if (!FS || !ev || !apt) return null;
    const flp = mainKey === "flip";
    const M = ev.methods[mainKey];
    const nowP = ev.nowPeriod;
    const decl = ev.compass ? ev.compass.declination : 0;

    // 1. 入户门落宫诊断（门落在全屋九宫哪一宫）
    let doorPalace = null;
    let doorDirIdx = apt.doorDir != null && apt.doorDir !== "" ? Number(apt.doorDir) : null;
    if (doorDirIdx != null && isFinite(doorDirIdx) && doorDirIdx >= 0 && doorDirIdx < 8) {
      const dv = M.view.dirs[doorDirIdx];
      const fs = FS.starState(dv.fac, nowP), ms = FS.starState(dv.mtn, nowP);
      const comb = FS.combo(dv.mtn, dv.fac);
      const annBad = dv.annual === 5 || dv.annual === 2;
      const annGood = dv.annual === nowP || dv.annual === (nowP % 9) + 1;
      // 入户门重点看向星（动气纳财），其次看组合与流年五黄/二黑
      let level = "info", verdict = "";
      if (dv.fac === 5 || dv.mtn === 5 || (comb && comb.score <= -2)) {
        level = "bad";
        verdict = T("入户门落在煞星/凶组合宫位：门口每天开关走动易引动煞气，建议门垫选对应化解色、保持玄关明亮整洁、避免门口敲打装修。",
                    "The front door sits in a troubled star sector: daily movement activates it. Keep the foyer bright and calm, and avoid renovation here.");
      } else if (FS.goodState(fs)) {
        level = annBad ? "warn" : "good";
        verdict = annBad
          ? T(`入户门纳当运旺/生向星（${FS.starName(dv.fac)}），底子很利进财；但今年流年${FS.starName(dv.annual)}飞到门口，今年宜门边保持安静整洁、少动土。`,
              `The front door receives a prosperous facing star (${FS.starName(dv.fac)}), good for income; however this year's ${FS.starName(dv.annual)} visits the door, so keep the entry calm this year.`)
          : T(`入户门正开在旺/生向星（${FS.starName(dv.fac)}）宫位：大门为全屋动气口，纳吉气进屋，利财运与外缘。`,
              `The front door opens into a prosperous facing-star palace (${FS.starName(dv.fac)}): ideal for drawing active good qi, income and opportunities.`);
      } else if (FS.badState(fs)) {
        level = "warn";
        verdict = T(`入户门宫位向星为${FS.starName(dv.fac)}（${FS.stateText(fs)}），纳气偏弱；高层公寓日常可多开主阳台/客厅窗通风纳旺气，玄关保持长明暖光。`,
                    `The front door sits with a weak facing star (${FS.starName(dv.fac)}, ${FS.stateText(fs)}). Draw fresh qi mainly from your bright balcony/living windows and keep the entryway well-lit.`);
      } else {
        level = annBad ? "warn" : "info";
        verdict = T(`入户门宫位向星为${FS.starName(dv.fac)}（${FS.stateText(fs)}），整体平稳。${annBad ? `注意今年流年${FS.starName(dv.annual)}到门，保持门厅整洁安静。` : ""}`,
                    `The front door palace has a retreating/neutral facing star (${FS.starName(dv.fac)}): generally steady.${annBad ? ` Note that annual ${FS.starName(dv.annual)} visits the door this year.` : ""}`);
      }
      const stdDv = ev.methods.std && ev.methods.std.view && ev.methods.std.view.dirs[doorDirIdx];
      const triName = FS.tName(dv.trigram);
      const stdTriName = stdDv ? FS.tName(stdDv.trigram) : triName;
      const triFlipped = flp && triName !== stdTriName;
      doorPalace = {
        dirIdx: doorDirIdx,
        dirName: FS.dirName(doorDirIdx),
        trigramName: triName,
        triFlipped,
        palaceLabel: triFlipped
          ? T(`${FS.dirName(doorDirIdx)}宫（南北对调按${triName}宫算）`, `${FS.dirName(doorDirIdx)} sector (${triName} under N–S flip)`)
          : T(`${FS.dirName(doorDirIdx)}宫（${triName}）`, `${FS.dirName(doorDirIdx)} (${triName})`),
        mtn: dv.mtn, fac: dv.fac, base: dv.base, annual: dv.annual,
        mtnState: ms, facState: fs, combo: comb,
        annBad, annGood, level, verdict
      };
    }

    // 2. 双立向对比：以主采光/阳台立向 vs 以入户门开向立向（当两者都有度数且差 > 15° 时）
    let dual = null;
    const bDeg = apt.balconyDeg != null && isFinite(apt.balconyDeg) ? norm(apt.balconyDeg) : null;
    const dDeg = apt.doorFacingDeg != null && isFinite(apt.doorFacingDeg) ? norm(apt.doorFacingDeg) : null;
    if (bDeg != null && dDeg != null && evalCtx) {
      const diff = Math.abs(((bDeg - dDeg + 540) % 360) - 180);
      if (diff > 15) {
        const evBal = FS.evaluate({ ...evalCtx, facing: bDeg });
        const evDoor = FS.evaluate({ ...evalCtx, facing: dDeg });
        const pick = (e, deg) => {
          const s = e.methods.std, f = e.methods.flip;
          const mMain = e.methods[mainKey], mOther = e.methods[flp ? "std" : "flip"];
          return {
            trueDeg: r1(deg),
            magDeg: r1(e.compass.magnetic),
            label: e.compass.label,
            stdScore: s.score,
            flipScore: f.score,
            combined: Math.round((mMain.score * 2 + mOther.score) / 3),
            kind: FS.kindShort(mMain.chart, e.nowPeriod)
          };
        };
        const bal = pick(evBal, bDeg), door = pick(evDoor, dDeg);
        dual = {
          diff: Math.round(diff),
          balcony: bal,
          door,
          agree: Math.abs(bal.combined - door.combined) <= 8
        };
      }
    }

    // 3. 楼层河图五行参考
    const flInfo = floorElement(apt.floor);
    let floorFit = null;
    if (flInfo) {
      const members = (family && family.list && family.list.length) ? family.list.map((m, idx) => {
        const pf = family.peopleForEval && family.peopleForEval[idx];
        const pv = pf ? (flp ? (pf.flip || pf.std) : pf.std) : null;
        if (!pv) return null;
        const hit = pv.fav.includes(flInfo.el) ? "good" : pv.avoid.includes(flInfo.el) ? "warn" : "info";
        return {
          name: m.name,
          level: hit,
          text: hit === "good" ? T(`合喜用（喜${flInfo.elName}）`, `matches favourable ${flInfo.elName}`)
              : hit === "warn" ? T(`逢忌神（忌${flInfo.elName}）`, `meets avoided ${flInfo.elName}`)
              : T("中性", "neutral")
        };
      }).filter(Boolean) : [];
      floorFit = { ...flInfo, members };
    }

    // 4. 门开向本身的角度说明
    let doorHeading = null;
    if (dDeg != null) {
      const mag = norm(dDeg - decl);
      const sit = FS.mountainAt(mag + 180), fac = FS.mountainAt(mag);
      doorHeading = {
        trueDeg: r1(dDeg),
        magDeg: r1(mag),
        dirName: FS.dir8(dDeg),
        label: T(`门朝${FS.dir8(dDeg)}（坐${sit.name}向${fac.name}，地图 ${r1(dDeg)}° / 罗盘 ${r1(mag)}°）`,
                 `Door faces ${FS.dir8(dDeg)} (sit ${sit.py}, face ${fac.py}; map ${r1(dDeg)}° / mag ${r1(mag)}°)`)
      };
    }

    return { doorPalace, doorHeading, dual, floorFit };
  }

  // ---------- 内置示例澳洲公寓户型图（纯本地 SVG，零网络请求） ----------
  function sampleFloorplanDataUrl() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 540" width="760" height="540">
      <rect width="760" height="540" fill="#faf9f5"/>
      <!-- 外墙主轮廓（典型澳洲两房公寓） -->
      <rect x="120" y="95" width="480" height="360" fill="#ffffff" stroke="#222" stroke-width="6"/>
      <!-- 右侧大阳台 / 冬景阳台 Wintergarden -->
      <rect x="600" y="95" width="95" height="230" fill="#eef6ef" stroke="#2a7f46" stroke-width="3" stroke-dasharray="8 5"/>
      <text x="647" y="198" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#1d6636">BALCONY</text>
      <text x="647" y="218" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#1d6636">大阳台/主采光</text>
      <!-- 落地大推拉门 -->
      <line x1="600" y1="125" x2="600" y2="295" stroke="#2a78d6" stroke-width="7"/>
      <text x="588" y="210" text-anchor="end" font-family="sans-serif" font-size="11" fill="#2a78d6">Sliding Glass</text>

      <!-- 内墙隔断 -->
      <!-- 客厅与卧室分界 -->
      <line x1="360" y1="95" x2="360" y2="335" stroke="#333" stroke-width="4"/>
      <line x1="120" y1="265" x2="360" y2="265" stroke="#333" stroke-width="4"/>
      <!-- 厨房与卫浴/玄关 -->
      <line x1="360" y1="335" x2="600" y2="335" stroke="#333" stroke-width="4"/>
      <line x1="255" y1="265" x2="255" y2="455" stroke="#333" stroke-width="4"/>
      <line x1="470" y1="335" x2="470" y2="455" stroke="#333" stroke-width="4"/>

      <!-- 房间标注 -->
      <text x="480" y="205" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#222">LIVING / DINING</text>
      <text x="480" y="227" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#666">客厅 · 餐厅</text>

      <text x="240" y="175" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#222">MASTER BED</text>
      <text x="240" y="196" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#666">主卧 (带窗)</text>
      <line x1="170" y1="95" x2="300" y2="95" stroke="#2a78d6" stroke-width="6"/>

      <text x="187" y="355" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#222">BED 2</text>
      <text x="187" y="375" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#666">次卧</text>
      <line x1="120" y1="315" x2="120" y2="405" stroke="#2a78d6" stroke-width="6"/>

      <text x="415" y="395" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#222">KITCHEN</text>
      <text x="415" y="414" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#666">厨房</text>

      <text x="535" y="395" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#222">BATH / L'DRY</text>
      <text x="535" y="414" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#666">卫浴 / 洗衣</text>

      <!-- 入户门（底部偏左，朝下走廊开） -->
      <rect x="282" y="446" width="54" height="16" fill="#fff"/>
      <line x1="285" y1="455" x2="285" y2="408" stroke="#c8402a" stroke-width="3.5"/>
      <path d="M285 408 A47 47 0 0 1 332 455" fill="none" stroke="#c8402a" stroke-width="2" stroke-dasharray="4 3"/>
      <text x="308" y="484" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#c8402a">ENTRY 入户门 ↑</text>
      <text x="308" y="502" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#666">Corridor / 室内走廊</text>

      <!-- 模拟广告户型图倾斜指北针（偏右 25°，供用户测试旋转归北） -->
      <g transform="translate(65 82) rotate(25)">
        <circle cx="0" cy="0" r="32" fill="#fff" stroke="#333" stroke-width="1.5"/>
        <path d="M0 -24 L8 6 L0 0 L-8 6 Z" fill="#c8402a"/>
        <path d="M0 24 L8 6 L0 0 L-8 6 Z" fill="#ccc"/>
        <text x="0" y="-28" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="800" fill="#c8402a">N</text>
      </g>
      <text x="380" y="36" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#444">Sample Apartment Floorplan · 示例两房公寓平面图（图上指北针偏右 25°）</text>
      <text x="380" y="56" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#777">提示：先向左旋 −25°（或点“沿指北针归北”）把 N 调正朝上，再拖动屋心、阳台、入户门标记</text>
    </svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  // ---------- 交互式户型图罗盘工作台 ----------
  function createWorkbench({ canvas, onUpdate }) {
    const ctx = canvas.getContext("2d");
    const W = {
      img: null,
      imgW: 0,
      imgH: 0,
      rot: 0,               // 顺时针旋转度数，使户型图正北朝上
      mode: "drag",         // drag | center | balcony | door | north
      showCompass: true,
      showStars: true,
      northMode: "mag",     // mag | true
      decl: 0,              // 磁偏角
      ev: null,             // 当前分析结果（用于在户型图上叠画飞星）
      mainKey: "std",
      // 全部用图像归一化坐标 [0..1, 0..1]，旋转/缩放不丢位置
      center:  { x: 0.48, y: 0.50 },
      balcony: { x: 0.85, y: 0.40 },
      doorPos: { x: 0.41, y: 0.84 },
      doorOut: { x: 0.41, y: 0.96 },
      northA:  null,        // 校准指北针起点（屏幕坐标）
      northB:  null,        // 校准指北针终点（屏幕坐标）
      dragging: null,
      tf: { cx: 320, cy: 230, scale: 1 }
    };

    function resize() {
      const parentW = canvas.parentElement ? canvas.parentElement.clientWidth - 12 : 0;
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(220, Math.floor(parentW > 0 ? parentW : (rect.width || 640)));
      const cssH = Math.round(Math.min(500, Math.max(280, cssW * 0.68)));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = "100%";
      canvas.style.height = cssH + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      W.cssW = cssW; W.cssH = cssH;
      computeTransform();
    }

    function computeTransform() {
      if (!W.img) return;
      const rad = W.rot * RAD;
      const bw = Math.abs(W.imgW * Math.cos(rad)) + Math.abs(W.imgH * Math.sin(rad));
      const bh = Math.abs(W.imgW * Math.sin(rad)) + Math.abs(W.imgH * Math.cos(rad));
      const pad = 28;
      const scale = Math.min((W.cssW - pad * 2) / bw, (W.cssH - pad * 2) / bh);
      W.tf = { cx: W.cssW / 2, cy: W.cssH / 2, scale };
    }

    // 图像归一化坐标 -> 画布坐标
    function imgToCanvas(pt) {
      const lx = (pt.x - 0.5) * W.imgW * W.tf.scale;
      const ly = (pt.y - 0.5) * W.imgH * W.tf.scale;
      const rad = W.rot * RAD, c = Math.cos(rad), s = Math.sin(rad);
      return { x: W.tf.cx + lx * c - ly * s, y: W.tf.cy + lx * s + ly * c };
    }
    // 画布坐标 -> 图像归一化坐标
    function canvasToImg(cx, cy) {
      const dx = cx - W.tf.cx, dy = cy - W.tf.cy;
      const rad = -W.rot * RAD, c = Math.cos(rad), s = Math.sin(rad);
      const lx = (dx * c - dy * s) / W.tf.scale;
      const ly = (dx * s + dy * c) / W.tf.scale;
      return {
        x: Math.max(-0.08, Math.min(1.08, lx / W.imgW + 0.5)),
        y: Math.max(-0.08, Math.min(1.08, ly / W.imgH + 0.5))
      };
    }

    // 两画布点之间的真北方位角（画布上方 = 真北 0°，顺时针）
    function bearingCanvas(a, b) {
      return norm(Math.atan2(b.x - a.x, -(b.y - a.y)) * DEG);
    }

    function getMetrics() {
      if (!W.img) return null;
      const FS = window.FengShui;
      const c = imgToCanvas(W.center), b = imgToCanvas(W.balcony);
      const dp = imgToCanvas(W.doorPos), dout = imgToCanvas(W.doorOut);
      const balconyTrue = bearingCanvas(c, b);
      const doorPosTrue = bearingCanvas(c, dp);
      const doorFacingTrue = bearingCanvas(dp, dout);
      const doorPosMag = norm(doorPosTrue - W.decl);
      const doorDirIdx = FS ? FS.dirIndex(doorPosMag) : Math.floor(norm(doorPosMag + 22.5) / 45) % 8;
      return {
        rot: r1(norm(W.rot)),
        balconyTrue: r1(balconyTrue),
        balconyMag: r1(norm(balconyTrue - W.decl)),
        doorPosTrue: r1(doorPosTrue),
        doorPosMag: r1(doorPosMag),
        doorDirIdx,
        doorFacingTrue: r1(doorFacingTrue),
        doorFacingMag: r1(norm(doorFacingTrue - W.decl))
      };
    }

    function drawArrow(a, b, color, width = 3) {
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      const hl = 12;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - hl * Math.cos(ang - 0.42), b.y - hl * Math.sin(ang - 0.42));
      ctx.lineTo(b.x - hl * Math.cos(ang + 0.42), b.y - hl * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawHandle(pt, fill, stroke, label, radius = 8, below = false) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = stroke;
      ctx.stroke();
      if (label) {
        ctx.font = "600 11.5px system-ui, -apple-system, sans-serif";
        const tw = ctx.measureText(label).width;
        const bx = Math.max(4, Math.min(W.cssW - tw - 14, pt.x - tw / 2 - 5));
        const by = below ? Math.min(W.cssH - 22, pt.y + radius + 5) : Math.max(4, pt.y - radius - 22);
        ctx.fillStyle = "rgba(20, 20, 18, 0.84)";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, tw + 10, 18, 5);
        else ctx.rect(bx, by, tw + 10, 18);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, bx + (tw + 10) / 2, by + 9.5);
      }
      ctx.restore();
    }

    function drawCompassAndStars(c) {
      const FS = window.FengShui;
      if (!FS) return;
      const off = W.northMode === "mag" ? W.decl : 0;
      const R = Math.min(W.cssW, W.cssH) * 0.42;
      const col = FS.LUO_COLOR || "#c62828";

      ctx.save();
      // 外圆
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
      ctx.stroke();

      // 八宫放射线（22.5° + i*45° + off）
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 4]);
      for (let i = 0; i < 8; i++) {
        const a = (i * 45 + 22.5 + off - 90) * RAD;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(a) * R * 1.28, c.y + Math.sin(a) * R * 1.28);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 八方标签 + 可选九宫飞星叠画
      const ev = W.showStars ? W.ev : null;
      const M = ev && ev.methods ? ev.methods[W.mainKey] : null;
      const nowP = ev ? ev.nowPeriod : FS.nowPeriod();
      const STATE_COL = { wang: "#1a7f37", sheng: "#148a5f", jin: "#0f8a94", tui: "#8a5a00", shuai: "#b25e00", si: "#c8402a", sha: "#c8402a" };

      for (let i = 0; i < 8; i++) {
        const a = (i * 45 + off - 90) * RAD;
        const lx = c.x + Math.cos(a) * (R * 0.86);
        const ly = c.y + Math.sin(a) * (R * 0.86);
        ctx.globalAlpha = 0.94;
        ctx.font = "700 12.5px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const dn = FS.dirName(i);
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        const tw = ctx.measureText(dn).width;
        ctx.fillRect(lx - tw / 2 - 4, ly - 9, tw + 8, 18);
        ctx.fillStyle = col;
        ctx.fillText(dn, lx, ly);

        if (M && M.view && M.view.dirs[i]) {
          const dv = M.view.dirs[i];
          const sx = c.x + Math.cos(a) * (R * 0.48);
          const sy = c.y + Math.sin(a) * (R * 0.48);
          const ms = FS.starState(dv.mtn, nowP), fs = FS.starState(dv.fac, nowP);
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.strokeStyle = dv.mtn === 5 || dv.fac === 5 || dv.annual === 5 ? "#c8402a" : "rgba(0,0,0,0.22)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(sx - 27, sy - 17, 54, 34, 6);
          else ctx.rect(sx - 27, sy - 17, 54, 34);
          ctx.fill();
          ctx.stroke();

          ctx.font = "750 13px system-ui, -apple-system, sans-serif";
          ctx.fillStyle = STATE_COL[ms] || "#222";
          ctx.fillText(String(dv.mtn), sx - 12, sy - 5);
          ctx.fillStyle = STATE_COL[fs] || "#222";
          ctx.fillText(String(dv.fac), sx + 12, sy - 5);
          ctx.font = "600 10px system-ui, -apple-system, sans-serif";
          ctx.fillStyle = "#555";
          ctx.fillText(`${T("运", "B")}${dv.base} ${T("年", "Y")}${dv.annual}`, sx, sy + 10);
        }
      }
      ctx.restore();
    }

    function render() {
      ctx.clearRect(0, 0, W.cssW, W.cssH);
      // 浅色画布底
      ctx.fillStyle = "#f4f3ee";
      ctx.fillRect(0, 0, W.cssW, W.cssH);

      if (!W.img) {
        ctx.fillStyle = "#666";
        ctx.font = "500 14px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(T("上传、拖入或 Ctrl+V 粘贴公寓户型图（只在本地浏览器处理，不上传）", "Upload, drop or paste (Ctrl+V) a floorplan image (processed locally only)"), W.cssW / 2, W.cssH / 2 - 12);
        ctx.font = "12.5px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = "#888";
        ctx.fillText(T("也可点上方「加载示例公寓户型图」立即体验", "Or click 'Load sample apartment floorplan' above to try it now"), W.cssW / 2, W.cssH / 2 + 14);
        return;
      }

      computeTransform();
      // 1. 旋转绘制户型图
      ctx.save();
      ctx.translate(W.tf.cx, W.tf.cy);
      ctx.rotate(W.rot * RAD);
      ctx.drawImage(W.img, -W.imgW * W.tf.scale / 2, -W.imgH * W.tf.scale / 2, W.imgW * W.tf.scale, W.imgH * W.tf.scale);
      ctx.restore();

      // 顶部正北指示条
      ctx.save();
      ctx.fillStyle = "rgba(20,20,18,0.75)";
      ctx.fillRect(W.cssW / 2 - 42, 6, 84, 20);
      ctx.fillStyle = "#fff";
      ctx.font = "700 11.5px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(T("↑ 真北 0°", "↑ True N 0°"), W.cssW / 2, 16);
      ctx.restore();

      const c = imgToCanvas(W.center), b = imgToCanvas(W.balcony);
      const dp = imgToCanvas(W.doorPos), dout = imgToCanvas(W.doorOut);

      // 2. 透明罗盘 + 飞星叠画
      if (W.showCompass) drawCompassAndStars(c);

      // 3. 阳台采光向量（金橙色）
      drawArrow(c, b, "#d97706", 3.5);
      // 4. 屋心→入户门虚线（标识门落哪一宫）+ 入户门开向箭头（蓝绿色）
      ctx.save();
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(dp.x, dp.y); ctx.stroke();
      ctx.restore();
      drawArrow(dp, dout, "#0f766e", 3.5);

      // 5. 四个可拖动控制柄
      drawHandle(c, "#c8402a", "#fff", T("屋心", "Centre"), 8.5, false);
      drawHandle(b, "#f59e0b", "#fff", T("阳台/采光向", "Balcony"), 7.5, false);
      drawHandle(dp, "#2563eb", "#fff", T("入户门", "Door"), 7.5, false);
      drawHandle(dout, "#0f766e", "#fff", T("门开向", "Door faces"), 7, true);

      // 指北针校准辅助线
      if (W.mode === "north" && W.northA && W.northB) {
        drawArrow(W.northA, W.northB, "#dc2626", 3);
      }
    }

    function pointerPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    function nearestHandle(p) {
      const pts = [
        ["center", imgToCanvas(W.center)],
        ["balcony", imgToCanvas(W.balcony)],
        ["doorPos", imgToCanvas(W.doorPos)],
        ["doorOut", imgToCanvas(W.doorOut)]
      ];
      let best = null, minD = 22;
      for (const [k, q] of pts) {
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < minD) { minD = d; best = k; }
      }
      return best;
    }

    function notify() {
      render();
      if (onUpdate) onUpdate(getMetrics());
    }

    canvas.addEventListener("pointerdown", e => {
      if (!W.img) return;
      const p = pointerPos(e);
      canvas.setPointerCapture(e.pointerId);
      if (W.mode === "north") {
        W.northA = p; W.northB = p; W.dragging = "north"; render(); return;
      }
      const hit = nearestHandle(p);
      if (W.mode === "drag" && hit) {
        W.dragging = hit; return;
      }
      if (W.mode === "center") { W.center = canvasToImg(p.x, p.y); W.dragging = "center"; notify(); return; }
      if (W.mode === "balcony") { W.balcony = canvasToImg(p.x, p.y); W.dragging = "balcony"; notify(); return; }
      if (W.mode === "door") {
        // 点入户门位置时，同时保持原门开向向量平移，方便只拖一次门开向箭头
        const oldP = imgToCanvas(W.doorPos), oldO = imgToCanvas(W.doorOut);
        const dx = oldO.x - oldP.x, dy = oldO.y - oldP.y;
        const len = Math.hypot(dx, dy) || 46;
        const ux = dx / len, uy = dy / len;
        W.doorPos = canvasToImg(p.x, p.y);
        W.doorOut = canvasToImg(p.x + ux * 48, p.y + uy * 48);
        W.dragging = "doorPos";
        notify();
        return;
      }
      if (hit) { W.dragging = hit; }
    });

    canvas.addEventListener("pointermove", e => {
      if (!W.dragging || !W.img) return;
      const p = pointerPos(e);
      if (W.dragging === "north") { W.northB = p; render(); return; }
      if (W.dragging === "doorPos") {
        const oldP = imgToCanvas(W.doorPos), oldO = imgToCanvas(W.doorOut);
        const dx = oldO.x - oldP.x, dy = oldO.y - oldP.y;
        W.doorPos = canvasToImg(p.x, p.y);
        W.doorOut = canvasToImg(p.x + dx, p.y + dy);
      } else {
        W[W.dragging] = canvasToImg(p.x, p.y);
      }
      notify();
    });

    canvas.addEventListener("pointerup", e => {
      if (!W.dragging) return;
      if (W.dragging === "north" && W.northA && W.northB) {
        const dist = Math.hypot(W.northB.x - W.northA.x, W.northB.y - W.northA.y);
        if (dist > 14) {
          // 当前图上画出的 N 指向方位角 b：需要逆时针转 b（即 rot -= b）使 N 朝正上 0°
          const b = bearingCanvas(W.northA, W.northB);
          W.rot = norm(W.rot - b);
        }
        W.northA = null; W.northB = null; W.mode = "drag";
        W.dragging = null;
        notify();
        return;
      }
      W.dragging = null;
    });

    function loadSrc(src, preset) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          W.img = img;
          W.imgW = img.naturalWidth || img.width || 760;
          W.imgH = img.naturalHeight || img.height || 540;
          W.rot = preset && preset.rot != null ? preset.rot : 0;
          W.center = preset && preset.center ? { ...preset.center } : { x: 0.50, y: 0.50 };
          W.balcony = preset && preset.balcony ? { ...preset.balcony } : { x: 0.82, y: 0.50 };
          W.doorPos = preset && preset.doorPos ? { ...preset.doorPos } : { x: 0.38, y: 0.80 };
          W.doorOut = preset && preset.doorOut ? { ...preset.doorOut } : { x: 0.38, y: 0.94 };
          resize();
          notify();
          resolve(getMetrics());
        };
        img.onerror = () => reject(new Error(T("图片读取失败，请换一张 PNG/JPG/WebP 户型图", "Could not load image — try a PNG, JPG or WebP floorplan")));
        img.src = src;
      });
    }

    function loadFile(file) {
      if (!file) return Promise.resolve(null);
      return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => loadSrc(fr.result).then(resolve, reject);
        fr.onerror = () => reject(new Error(T("读取文件失败", "Failed to read file")));
        fr.readAsDataURL(file);
      });
    }

    function loadSample() {
      // 示例图里指北针偏右 25°，默认先保留 0° 或直接展示未归北状态让用户体验，也可一键归北；
      // 这里预置到合理初始坐标（屋心在户型正中、阳台在右、入户门在下偏左），rot = -25°（335°）直接对齐正北！
      return loadSrc(sampleFloorplanDataUrl(), {
        rot: 335,
        center:  { x: 0.48, y: 0.50 },
        balcony: { x: 0.88, y: 0.39 },
        doorPos: { x: 0.41, y: 0.84 },
        doorOut: { x: 0.41, y: 0.95 }
      });
    }

    function clear() {
      W.img = null; W.rot = 0; W.northA = null; W.northB = null;
      resize();
      if (onUpdate) onUpdate(null);
    }

    function exportPng(filename) {
      if (!W.img) return;
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = filename || "floorplan-luopan.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }

    resize();
    window.addEventListener("resize", () => { if (canvas.offsetWidth > 0) { resize(); render(); } });

    return {
      state: W,
      resize,
      render,
      getMetrics,
      loadFile,
      loadSample,
      clear,
      exportPng,
      setRot(deg) { W.rot = norm(deg); notify(); },
      setMode(m) { W.mode = m; W.northA = null; W.northB = null; render(); },
      setDecl(d) { W.decl = isFinite(d) ? d : 0; notify(); },
      setNorthMode(m) { W.northMode = m === "true" ? "true" : "mag"; render(); },
      setOverlays({ compass, stars } = {}) {
        if (compass != null) W.showCompass = !!compass;
        if (stars != null) W.showStars = !!stars;
        render();
      },
      setAnalysis(ev, mainKey) {
        W.ev = ev || null;
        W.mainKey = mainKey === "flip" ? "flip" : "std";
        if (ev && ev.compass) W.decl = ev.compass.declination;
        render();
      }
    };
  }

  window.GEPFloorplan = {
    detectUnitInfo,
    ringPrimaryAxis,
    buildingFaces,
    floorElement,
    diagnoseApartment,
    createWorkbench
  };
})();
