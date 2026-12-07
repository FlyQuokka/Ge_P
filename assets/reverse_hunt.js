// 反向 AI 选房模块：从全家人的八字 + 紫微斗数出发，按「全城筛区 → 区内筛街（含峦头避煞） → 街道精筛具体门牌号」三级漏斗反向推荐。
// 放置位置：仓库里的 assets/reverse_hunt.js（依赖 assets/fengshui.js、assets/ziwei.js、assets/au_address.js）
//
// 算力边界说明（页面上也会如实告知用户）：
//   一座首府城市有几十万至上百万套住宅，浏览器不可能一次性拉取全城每栋房的周边路网、水系与地籍多边形。
//   因此采用“三级漏斗”把正向风水知识逐层注入反向搜索：
//     第 1 级（毫秒级，零网络请求）：以城市太极中心（如珀斯市政厅、悉尼市政厅，或用户在第 1 步地图拖动的罗盘中心）立极，
//       结合全家八字喜用神 + 紫微田宅/财禄/文昌/化忌方位，毫秒级扫描全城数百个区（Suburb），选出高分区域、最佳坐向与门牌尾数；
//     第 2 级（约 2–4 秒，1 次周边查询 + 1 次高程查询）：针对选定的区，拉取真实路网、水系、嫌恶设施与地形，
//       按街道走向推算两侧房屋天然坐向（九运旺山旺向 + 全家喜用），剔除紧邻大路、铁路、变电站、高压线、医院墓地的街道；
//     第 3 级（约 1–3 秒，1 次州政府地籍查询 + 本地毫秒级精算）：拉取该街道在州政府地址库里的真实门牌号与坐标，
//       按门牌到道路中心线的真实朝向区分单双号两侧吉凶，逐号排查丁字路冲与反弓，叠加门牌梅花卦象与河图尾数五行，给出推荐门牌号。
(function () {
  "use strict";

  const en = () => !!(window.GEP && window.GEP.en);
  const T = (zh, eng) => (en() ? eng : zh);

  // 六大州首府「城市太极立极点」（传统风水研究城市格局常用的市政厅 / 原点坐标）
  const CITY_CENTERS = [
    { id: "perth",     state: "WA",  zh: "珀斯（珀斯市政厅 Perth Town Hall）",       en: "Perth (Perth Town Hall)",         shortZh: "珀斯市政厅",     shortEn: "Perth Town Hall",     lat: -31.9554, lng: 115.8605, defaultKm: 30 },
    { id: "sydney",    state: "NSW", zh: "悉尼（悉尼市政厅 Sydney Town Hall）",       en: "Sydney (Sydney Town Hall)",       shortZh: "悉尼市政厅",     shortEn: "Sydney Town Hall",    lat: -33.8732, lng: 151.2061, defaultKm: 35 },
    { id: "melbourne", state: "VIC", zh: "墨尔本（墨尔本市政厅 Melbourne Town Hall）", en: "Melbourne (Melbourne Town Hall)", shortZh: "墨尔本市政厅",   shortEn: "Melbourne Town Hall", lat: -37.8150, lng: 144.9665, defaultKm: 35 },
    { id: "brisbane",  state: "QLD", zh: "布里斯班（市政厅 Brisbane City Hall）",     en: "Brisbane (Brisbane City Hall)",   shortZh: "布里斯班市政厅", shortEn: "Brisbane City Hall",  lat: -27.4689, lng: 153.0235, defaultKm: 30 },
    { id: "adelaide",  state: "SA",  zh: "阿德莱德（市政厅 Adelaide Town Hall）",     en: "Adelaide (Adelaide Town Hall)",   shortZh: "阿德莱德市政厅", shortEn: "Adelaide Town Hall",  lat: -34.9258, lng: 138.6001, defaultKm: 25 },
    { id: "hobart",    state: "TAS", zh: "霍巴特（市政厅 Hobart Town Hall）",         en: "Hobart (Hobart Town Hall)",       shortZh: "霍巴特市政厅",   shortEn: "Hobart Town Hall",    lat: -42.8826, lng: 147.3302, defaultKm: 20 }
  ];

  // 河图尾数五行：1/6 水(4)，2/7 火(1)，3/8 木(0)，4/9 金(3)，5/0 土(2)
  const DIGIT_EL = { 1: 4, 6: 4, 2: 1, 7: 1, 3: 0, 8: 0, 4: 3, 9: 3, 5: 2, 0: 2 };
  const EL_DIGITS = { 0: [3, 8], 1: [2, 7], 2: [5, 0], 3: [4, 9], 4: [1, 6] };
  const ROLE_WEIGHT = { self: 1.0, spouse: 0.88, child: 0.75, other: 0.68 };

  const distKm = (lat1, lng1, lat2, lng2) => {
    const dy = (lat2 - lat1) * 110.54;
    const dx = (lng2 - lng1) * 111.32 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
    return Math.hypot(dx, dy);
  };

  // ---------- 汇总全家人的方位喜忌、最佳房屋坐向与旺运门牌尾数 ----------
  // main：以哪一种为主（"std" 不对调 / "flip" 南北对调），主看的占 2/3，和页面上的结果总览一样
  function buildFamilyProfile(people, period, main = "std") {
    const FS = window.FengShui, ZW = window.GEPZiwei;
    // period = 房子的盘（选「八运、七运」= 没大修的旧房子）；星的好坏、零神正神按现在的元运看（2026-12-07 起，和 fengshui.js 的 evaluate 一样）
    const nowP = FS.nowPeriod ? FS.nowPeriod() : period, oldChart = period !== nowP;
    const hasPeople = Array.isArray(people) && people.length > 0;
    const weights = hasPeople ? people.map(p => ROLE_WEIGHT[p.role] || 0.75) : [1];
    const wSum = weights.reduce((a, b) => a + b, 0);
    const flipMain = main === "flip";
    const mix = (s, f) => Math.round(flipMain ? (f * 2 + s) / 3 : (s * 2 + f) / 3);

    // 对单个实际罗盘八方 dirIdx (0=北..7=西北) 按不对调(flip=false)或南北对调(flip=true)打分
    function scoreDirection(dirIdx, flip) {
      const palaceNum = FS.DIR_PALACE[flip ? FS.mirrorDir(dirIdx) : dirIdx];
      const triKey = FS.PALACE_TRIGRAM[palaceNum];
      const triEl = FS.TRIGRAMS[triKey].el;
      let pts = 0;
      const reasons = [];

      if (hasPeople) {
        people.forEach((m, idx) => {
          const w = weights[idx] / wSum;
          const pv = flip ? (m.flip || m.std) : m.std;
          const zw = flip ? (m.zwFlip || m.zwStd) : m.zwStd;
          const zd = zw ? (flip ? zw.dirsFlip : zw.dirsStd) : null;
          let mPts = 0;
          const tags = [];

          if (pv) {
            if (pv.fav.includes(triEl)) { mPts += 20; tags.push(T(`合八字喜${FS.elName(triEl)}`, `matches BaZi ${FS.elName(triEl)}`)); }
            else if (pv.fav2 && pv.fav2.includes(triEl)) { mPts += 8; tags.push(T(`合八字次喜${FS.elName(triEl)}`, `suits secondary ${FS.elName(triEl)}`)); }
            else if (pv.avoid.includes(triEl)) { mPts -= 16; tags.push(T(`逢八字忌${FS.elName(triEl)}`, `hits avoided ${FS.elName(triEl)}`)); }
            if (pv.tiaohou === triEl) { mPts += 5; }
          }
          if (zd) {
            if (zd.wealthDirs.includes(dirIdx)) { mPts += 9; tags.push(T("紫微财禄/田宅位", "Zi Wei wealth/property")); }
            else if (zd.favDirs.includes(dirIdx)) { mPts += 5; tags.push(T("紫微命福吉位", "Zi Wei supportive")); }
            if (zd.studyDirs.includes(dirIdx)) {
              const bonus = m.role === "child" ? 8 : 4;
              mPts += bonus;
              tags.push(T("紫微文昌位", "Zi Wei study star"));
            }
            if (zd.jiDir === dirIdx) { mPts -= 10; tags.push(T("逢生年化忌位", "meets Hua Ji")); }
          }
          pts += mPts * w;
          if (tags.length) reasons.push({ name: m.name, pts: mPts, text: `${m.name}：${tags.join(T("、", ", "))}` });
        });
      }

      // 元运大局微调：正神当旺与零神催财催生气
      if (palaceNum === nowP) pts += 3;
      else if (palaceNum === 10 - nowP) pts += 2;

      // 平滑封顶（不再硬截在 98）：分数大的方位仍然分得出高低，不会一大片区都是 99 分
      const score = Math.round(66 + 32 * Math.tanh(pts / 32));
      return { dirIdx, flip, triKey, triEl, score, reasons };
    }

    const sectors = [];
    for (let d = 0; d < 8; d++) {
      const std = scoreDirection(d, false);
      const flp = scoreDirection(d, true);
      const combined = mix(std.score, flp.score);
      sectors.push({
        dir: d,
        dirName: FS.dirName(d),
        trigram: std.triKey,
        trigramName: FS.tName(std.triKey),
        el: std.triEl,
        elName: FS.elName(std.triEl),
        stdScore: std.score,
        flipScore: flp.score,
        score: combined,
        reasons: (flipMain ? flp : std).reasons   // 理由跟着主看的那一种
      });
    }
    const rankedSectors = [...sectors].sort((a, b) => b.score - a.score);

    // 评估二十四山坐向（找出最适合全家的旺山旺向好朝向）
    const orientations = [];
    for (let i = 0; i < 24; i++) {
      const mag = i * 15; // 向首度数
      const evalOne = flip => {
        const m = flip ? FS.flipDeg(mag) : mag;
        const ch = FS.chart(m, period, { replace: false });
        let p = 0;
        const tags = [];
        if (oldChart) {
          // 旧盘：建成那一运的格局（旺山旺向等）已过运，不算分；改看现在的元运下，向首的向星、坐山的山星好不好（和 evaluate 一样的分）
          const fs = ch.palaces[ch.facePalace].fac, ms = ch.palaces[ch.sitPalace].mtn;
          const fst = FS.starState(fs, nowP), mst = FS.starState(ms, nowP);
          p += (FS.STATE[fst].pts + 1) + (FS.STATE[mst].pts + 1);
          if (fst === "wang") tags.push(T(`向首向星${FS.starName(fs)}当运`, `prosperous ${FS.starName(fs)} facing star in front`));
          if (mst === "wang") tags.push(T(`坐山山星${FS.starName(ms)}当运`, `prosperous ${FS.starName(ms)} mountain star behind`));
        }
        else if (ch.kinds.includes("wsw")) { p += 18; tags.push(T("旺山旺向", "prosperous front & back")); }
        else if (ch.kinds.includes("sxdx")) { p += 7; tags.push(T("双星到向", "double stars in front")); }
        else if (ch.kinds.includes("sxdz")) { p += 5; tags.push(T("双星到坐", "double stars at back")); }
        else if (ch.kinds.includes("ssxs")) { p -= 18; tags.push(T("上山下水", "reversed stars")); }
        // 伏吟 / 反吟（fengshui.js 的 kinds 是 fy_m、fy_f、fany_m、fany_f）
        if (ch.kinds.some(k => k.startsWith("fy_") || k.startsWith("fany_"))) p -= 7;

        const zhaiTri = FS.PALACE_TRIGRAM[ch.sitPalace], faceTri = FS.PALACE_TRIGRAM[ch.facePalace];
        const zEl = FS.TRIGRAMS[zhaiTri].el, fEl = FS.TRIGRAMS[faceTri].el;
        const actualFaceDir = FS.dirIndex(mag), actualSitDir = FS.dirIndex(mag + 180);

        if (hasPeople) {
          people.forEach((mem, idx) => {
            const w = weights[idx] / wSum;
            const pv = flip ? (mem.flip || mem.std) : mem.std;
            let mp = 0;
            if (pv) {
              if (pv.fav.includes(zEl)) mp += 9; else if (pv.avoid.includes(zEl)) mp -= 8;
              if (pv.fav.includes(fEl)) mp += 6; else if (pv.avoid.includes(fEl)) mp -= 5;
            }
            const zw = flip ? (mem.zwFlip || mem.zwStd) : mem.zwStd;
            if (ZW && zw) mp += ZW.matchHouse(zw, { faceDir: actualFaceDir, sitDir: actualSitDir, flip }).pts * 1.5;
            p += mp * w;
          });
        }
        return { score: Math.round(64 + 34 * Math.tanh(p / 34)), ch, tags };
      };
      const std = evalOne(false), flp = evalOne(true);
      const faceM = FS.MOUNTAINS[i], sitM = FS.MOUNTAINS[(i + 12) % 24];
      orientations.push({
        index: i,
        magDeg: mag,
        faceM,
        sitM,
        faceDir: FS.dirIndex(mag),
        sitDir: FS.dirIndex(mag + 180),
        label: T(`坐${sitM.name}向${faceM.name}（坐${FS.dirName(FS.dirIndex(mag + 180))}朝${FS.dirName(FS.dirIndex(mag))}，约 ${mag}°）`,
                 `Sit ${FS.mName(sitM)}, face ${FS.mName(faceM)} (face ${FS.dirName(FS.dirIndex(mag))}, ~${mag}°)`),
        shortLabel: T(`坐${sitM.name}向${faceM.name}`, `Sit ${sitM.py} / Face ${faceM.py}`),
        stdScore: std.score,
        flipScore: flp.score,
        score: mix(std.score, flp.score),
        isWsw: !oldChart && (flipMain ? flp : std).ch.kinds.includes("wsw"),   // 旧盘的旺山旺向已过运，不标
        tags: (flipMain ? flp : std).tags
      });
    }
    const rankedOrientations = [...orientations].sort((a, b) => b.score - a.score);

    // 推荐门牌尾数（河图五行合全家喜用神；未填出生资料时不虚构五行尾数）
    const elScores = [0, 0, 0, 0, 0];
    if (hasPeople) {
      people.forEach((m, idx) => {
        const w = weights[idx] / wSum;
        const pv = flipMain ? (m.flip || m.std) : m.std;
        if (!pv) return;
        for (const e of pv.fav) elScores[e] += 3 * w;
        for (const e of (pv.fav2 || [])) elScores[e] += 1.2 * w;
        for (const e of pv.avoid) elScores[e] -= 2.5 * w;
      });
    }
    const rankedEls = [0, 1, 2, 3, 4].sort((a, b) => elScores[b] - elScores[a]);
    const topEl = hasPeople ? rankedEls[0] : null, secondEl = rankedEls[1];
    const goodDigits = hasPeople ? [...EL_DIGITS[topEl], ...(elScores[secondEl] > 0 ? EL_DIGITS[secondEl] : [])] : [];

    return {
      hasPeople,
      period,
      nowPeriod: nowP,
      main: flipMain ? "flip" : "std",
      sectors,
      rankedSectors,
      orientations,
      bestOrientations: rankedOrientations.slice(0, 5),
      avoidOrientations: rankedOrientations.slice(-3).reverse(),
      goodDigits,
      topEl,
      elScores
    };
  }

  // ---------- 第 1 级：全城扫描各区（Suburb） ----------
  function rankSuburbs({ suburbs, state, centerLat, centerLng, maxDistKm = 35, people, period, main = "std" }) {
    const FS = window.FengShui;
    const profile = buildFamilyProfile(people, period, main);
    const decl = FS.declination(centerLat, centerLng);
    const scored = [];

    for (const s of suburbs) {
      if (state && s.state !== state) continue;
      if (!s.bbox || s.bbox.length < 4) continue;
      if (/\bairport\b/i.test(s.n)) continue;   // 机场区（如 Perth Airport）没有住宅
      const lng = (s.bbox[0] + s.bbox[2]) / 2, lat = (s.bbox[1] + s.bbox[3]) / 2;
      const km = distKm(centerLat, centerLng, lat, lng);
      if (maxDistKm > 0 && km > maxDistKm) continue;

      const isCenter = km < 0.9;
      const trueBrg = isCenter ? 0 : FS.bearing([centerLng, centerLat], [lng, lat]);
      const magBrg = FS.norm(trueBrg - decl);
      const dIdx = FS.dirIndex(magBrg);
      const mtn = FS.mountainAt(magBrg);
      const sec = profile.sectors[dIdx];

      // 宜居圈微调：距市政中心 2–22 公里的成熟生活圈在同分时略微优先于 35+ 公里远郊
      const distBonus = isCenter ? 0 : (km >= 2 && km <= 18 ? 2 : km <= 28 ? 1 : -1);
      const stdScore = isCenter ? 68 : Math.min(99, sec.stdScore + distBonus);
      const flipScore = isCenter ? 68 : Math.min(99, sec.flipScore + distBonus);
      const total = Math.round(profile.main === "flip" ? (flipScore * 2 + stdScore) / 3 : (stdScore * 2 + flipScore) / 3);

      scored.push({
        subEntry: s,
        name: s.n,
        postcode: s.p,
        state: s.state,
        lat,
        lng,
        km: +km.toFixed(1),
        isCenter,
        trueBrg: +trueBrg.toFixed(1),
        magBrg: +magBrg.toFixed(1),
        dir: dIdx,
        dirName: isCenter ? T("中宫（市中心核心）", "Centre (CBD core)") : sec.dirName,
        trigramName: isCenter ? T("中宫", "Centre") : sec.trigramName,
        elName: isCenter ? T("土", "Earth") : sec.elName,
        mountain: mtn,
        mountainName: isCenter ? "—" : FS.mName(mtn),
        stdScore,
        flipScore,
        score: total,
        reasons: isCenter ? [{ name: "", pts: 0, text: T("位于立极中心附近（中宫），主要看具体房屋坐向与周边环境", "Right at the Taiji centre — judge mainly by building facing and surroundings") }] : sec.reasons
      });
    }

    // 排序：总分高优先；同分时优先距中心适中（4–16 km）的成熟区
    scored.sort((a, b) => (b.score - a.score) || (Math.abs(a.km - 9) - Math.abs(b.km - 9)));
    return { profile, decl, centerLat, centerLng, list: scored };
  }

  // 按整个区的边界框（限制最大半径约 2.2 km，外扩 300 m 兼顾区界外的大路/铁路/河湖/嫌恶设施）一次性高速拉取全区街道与周边要素
  const OVERPASS_URLS = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];
  async function fetchSuburbOsm(bbox) {
    const cLng = (bbox[0] + bbox[2]) / 2, cLat = (bbox[1] + bbox[3]) / 2;
    const maxDLat = 2200 / 110540, maxDLng = 2200 / (111320 * Math.cos(cLat * Math.PI / 180));
    const s = Math.max(bbox[1], cLat - maxDLat), n = Math.min(bbox[3], cLat + maxDLat);
    const w = Math.max(bbox[0], cLng - maxDLng), e = Math.min(bbox[2], cLng + maxDLng);
    const pLat = 320 / 110540, pLng = 320 / (111320 * Math.cos(cLat * Math.PI / 180));
    const bb = [s, w, n, e].map(v => v.toFixed(5)).join(",");
    const bbPad = [s - pLat, w - pLng, n + pLat, e + pLng].map(v => v.toFixed(5)).join(",");
    const q = `[out:json][timeout:20];(` +
      `way(${bb})[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)$"];` +
      `way(${bbPad})[highway~"^(motorway|trunk|primary)$"];` +
      `way(${bbPad})[railway~"^(rail|light_rail|subway|tram)$"];` +
      `way(${bbPad})[waterway~"^(river|canal|stream)$"];` +
      `nwr(${bbPad})[natural=water][water!~"^(harbour|sea|strait|bay|sound)$"];` +
      `way(${bbPad})[natural=coastline];` +
      `nwr(${bbPad})[amenity~"^(hospital|grave_yard|crematorium|funeral_hall|mortuary|prison|place_of_worship|police|fire_station|fuel|waste_transfer_station)$"];` +
      `nwr(${bbPad})[healthcare=hospital];` +
      `nwr(${bbPad})[landuse~"^(cemetery|landfill)$"];` +
      `nwr(${bbPad})[power~"^(substation|plant)$"];` +
      `way(${bbPad})[power=line];` +
      `);out body geom(${bbPad});`;
    let lastErr = null;
    for (const url of OVERPASS_URLS) {
      const ac = new AbortController(), tid = setTimeout(() => ac.abort(), 16000);
      try {
        const res = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ac.signal });
        clearTimeout(tid);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json && Array.isArray(json.elements)) return { elements: json.elements, server: new URL(url).hostname };
      } catch (err) {
        clearTimeout(tid);
        lastErr = err;
      }
    }
    throw new Error(T("周边路网服务暂时繁忙，请点一次重试", "Street map service is busy — click again to retry") + (lastErr ? ` (${lastErr.message || "timeout"})` : ""));
  }

  // ---------- 第 2 级：区内筛好街 + 峦头避煞 ----------
  async function scanSuburbStreets({ subEntry, people, period, profile }) {
    const FS = window.FengShui;
    const prof = profile || buildFamilyProfile(people, period);
    const b = subEntry.bbox;
    const cLng = (b[0] + b[2]) / 2, cLat = (b[1] + b[3]) / 2;
    const decl = FS.declination(cLat, cLng);

    const [osmRes, elevData] = await Promise.all([
      fetchSuburbOsm(b),
      FS.fetchElevation(cLat, cLng).catch(() => null)
    ]);
    const elements = osmRes ? osmRes.elements : [];
    const P = FS.projector(cLat, cLng);
    const parsed = FS.parseOsm(elements, P);

    // 边界框（略扩 150 米避免切掉界路），换算到以区中心为原点的米坐标
    const [minX, minY] = P(b[1], b[0]), [maxX, maxY] = P(b[3], b[2]);
    const pad = 120;
    const inSuburb = pt => pt && pt[0] >= minX - pad && pt[0] <= maxX + pad && pt[1] >= minY - pad && pt[1] <= maxY + pad;

    // 汇总嫌恶设施、主干道、铁路与水体，供逐街做峦头加减分
    const badPois = [];
    for (const poi of parsed.pois) {
      const def = FS.POI_TYPES.find(t => t.match(poi.tags || {}));
      if (!def) continue;
      const pts = poi.parts.flat().filter(Boolean);
      if (!pts.length) continue;
      const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
      badPois.push({ def, x: cx, y: cy, parts: poi.parts });
    }
    const heavyRoads = parsed.roads.filter(r => r.cls >= 3); // primary / trunk / motorway
    const rails = parsed.rails;
    const waters = parsed.waters;

    // 聚合区内住宅街道（按路名合并折线段）
    const RES_HWY = new Set(["residential", "living_street", "unclassified", "tertiary"]);
    const streetMap = new Map();
    for (const r of parsed.roads) {
      const hwy = (r.tags || {}).highway;
      if (!RES_HWY.has(hwy) || !r.name) continue;
      if (/^(unnamed|service|driveway)/i.test(r.name)) continue;
      const segPts = (r.pts || []).filter(Boolean);
      if (segPts.length < 2 || !segPts.some(inSuburb)) continue;
      const key = r.name.trim().toUpperCase();
      if (!streetMap.has(key)) streetMap.set(key, { name: r.name.trim(), hwy, segments: [], rawSegs: [] });
      const entry = streetMap.get(key);
      entry.segments.push(segPts);
      if (r.raw && r.raw[0]) entry.rawSegs.push(r.raw[0]);
    }

    const streets = [];
    for (const st of streetMap.values()) {
      // 计算街道总长度、主导走向（双向折叠到 0..180° 加权平均）与中心点
      let totalLen = 0, sumCos2 = 0, sumSin2 = 0, sumX = 0, sumY = 0, nPts = 0;
      for (const seg of st.segments) {
        for (let i = 0; i + 1 < seg.length; i++) {
          const [x1, y1] = seg[i], [x2, y2] = seg[i + 1];
          const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
          if (len < 2) continue;
          const brg = Math.atan2(dx, dy); // 弧度，正北=0 顺时针
          totalLen += len;
          sumCos2 += len * Math.cos(2 * brg);
          sumSin2 += len * Math.sin(2 * brg);
          sumX += (x1 + x2) / 2 * len;
          sumY += (y1 + y2) / 2 * len;
          nPts += len;
        }
      }
      if (totalLen < 45 || !nPts) continue; // 跳过极短小巷
      const cx = sumX / nPts, cy = sumY / nPts;
      const roadAxisTrue = FS.norm((Math.atan2(sumSin2, sumCos2) / 2) * 180 / Math.PI);
      // 街道两侧住宅的天然朝向（垂直指向马路中心）：一侧朝 roadAxis+90°，对侧朝 roadAxis-90°
      const faceTrueA = FS.norm(roadAxisTrue + 90), faceTrueB = FS.norm(roadAxisTrue + 270);
      const idxA = Math.floor(FS.norm(faceTrueA - decl + 7.5) / 15) % 24;
      const idxB = Math.floor(FS.norm(faceTrueB - decl + 7.5) / 15) % 24;
      const oriA = prof.orientations[idxA], oriB = prof.orientations[idxB];
      const bestOri = oriA.score >= oriB.score ? oriA : oriB;
      const otherOri = oriA.score >= oriB.score ? oriB : oriA;

      // 峦头环境检查（距主干道、铁路、嫌恶设施、水系）
      let formDelta = 0;
      const pros = [], cautions = [];
      if (st.hwy === "tertiary") {
        formDelta -= 2;
        cautions.push(T("属区内次干道，车流略多", "Collector street — slightly busier traffic"));
      } else {
        formDelta += 2;
        pros.push(T("安静住宅内街", "Quiet residential street"));
      }

      // 离大路 / 铁路过近
      let minHeavy = Infinity;
      for (const hr of heavyRoads) {
        const n = FS.nearestOnLine(hr.pts, cx, cy);
        if (n && n.d < minHeavy) minHeavy = n.d;
      }
      if (minHeavy < 55) { formDelta -= 7; cautions.push(T(`紧邻主干道（约 ${Math.round(minHeavy)} 米），注意车流声煞`, `Close to a main arterial (~${Math.round(minHeavy)} m)`)); }
      else if (minHeavy < 110) { formDelta -= 3; cautions.push(T(`距主干道约 ${Math.round(minHeavy)} 米`, `~${Math.round(minHeavy)} m from main road`)); }

      let minRail = Infinity;
      for (const rl of rails) {
        for (const p of rl.parts) { const n = FS.nearestOnLine(p, cx, cy); if (n && n.d < minRail) minRail = n.d; }
      }
      if (minRail < 90) { formDelta -= 7; cautions.push(T(`靠近铁路/轻轨（约 ${Math.round(minRail)} 米）`, `Near railway/light rail (~${Math.round(minRail)} m)`)); }

      // 周边嫌恶设施
      for (const bp of badPois) {
        const d = Math.hypot(bp.x - cx, bp.y - cy);
        if (d <= bp.def.r[1]) {
          const pen = d <= bp.def.r[0] ? 9 : 4;
          formDelta -= pen;
          cautions.push(T(`距${bp.def.zh}约 ${Math.round(d)} 米`, `~${Math.round(d)} m from ${bp.def.en.toLowerCase()}`));
        }
      }

      // 周边水体（60–550 米有河湖水景，且不紧贴割脚）
      let bestWater = null;
      for (const w of waters) {
        for (const p of w.parts) {
          const n = FS.nearestOnLine(p, cx, cy);
          if (n && (!bestWater || n.d < bestWater.d)) bestWater = { ...n, name: w.name || T("水系/河岸", "waterway") };
        }
      }
      if (bestWater && bestWater.d >= 35 && bestWater.d <= 500) {
        const wBrg = FS.norm(Math.atan2(bestWater.x - cx, bestWater.y - cy) * 180 / Math.PI - decl);
        const wDir = FS.dirIndex(wBrg);
        const lingPal = 10 - (prof.nowPeriod || period);   // 零神按现在的元运
        const isLing = FS.DIR_PALACE[prof.main === "flip" ? FS.mirrorDir(wDir) : wDir] === lingPal;
        formDelta += isLing ? 6 : 3;
        pros.push(T(`${FS.dirName(wDir)}约 ${Math.round(bestWater.d)} 米见水（${bestWater.name}${isLing ? " · 合零神催财水" : ""}）`,
                    `Water (${bestWater.name}) ~${Math.round(bestWater.d)} m to the ${FS.dirName(wDir)}${isLing ? " — zero-spirit wealth sector" : ""}`));
      }

      if (bestOri.isWsw) pros.unshift(T(`一侧房屋天然成「${FS.periodName(period)}旺山旺向」（${bestOri.shortLabel}）`, `One side naturally forms a ${FS.periodName(period)} prosperous chart (${bestOri.shortLabel})`));
      else pros.unshift(T(`优选侧天然朝向：${bestOri.label}`, `Best side orientation: ${bestOri.label}`));

      const streetScore = Math.max(20, Math.min(99, Math.round(bestOri.score + formDelta)));
      const sideDiff = Math.abs(oriA.score - oriB.score);
      const centerLL = [cLat + cy / 110540, cLng + cx / (111320 * Math.cos(cLat * Math.PI / 180))];

      streets.push({
        name: st.name,
        lengthM: Math.round(totalLen),
        lat: +centerLL[0].toFixed(6),
        lng: +centerLL[1].toFixed(6),
        roadAxisTrue: +roadAxisTrue.toFixed(1),
        bestOri,
        otherOri,
        sideDiff,
        score: streetScore,
        pros,
        cautions,
        segments: st.segments,
        rawSegs: st.rawSegs
      });
    }

    streets.sort((a, b) => (b.score - a.score) || (b.lengthM - a.lengthM));
    return {
      subEntry,
      centerLat: cLat,
      centerLng: cLng,
      decl,
      osmElements: elements,
      osmServer: osmRes ? osmRes.server : "",
      elevData,
      streets
    };
  }

  // ---------- 第 3 级：街道精筛具体门牌号（真实政府地址库 + 区分马路两侧朝向 + 逐号排路冲 + 门牌数理） ----------
  async function scanStreetNumbers({ subEntry, streetObj, suburbScan, people, period, profile }) {
    const FS = window.FengShui, Addr = window.GEPAddr;
    const prof = profile || buildFamilyProfile(people, period);
    const addrs = await Addr.listStreetAddresses(subEntry, streetObj.name);
    if (!addrs.length) return { street: streetObj, numbers: [], oddSummary: null, evenSummary: null, empty: true };

    const P = FS.projector(suburbScan.centerLat, suburbScan.centerLng);
    // 门牌梅花用“数 + 时”起卦，时辰用现在的（和风水页 ④ 选“门牌号”时一样）；换个时辰卦可能不同，这是梅花本来的做法，不是错误
    const now = new Date();
    const hb = Math.floor((now.getHours() + 1) / 2) % 12;

    // 对街上每个真实门牌算：房屋点→最近道路中心线的真实朝向、正向飞星与全家八字紫微配合、门牌梅花 + 河图尾数、以及丁字路冲/反弓排查
    const evaluated = addrs.slice(0, 140).map(item => {
      const [hx, hy] = P(item.lat, item.lng);
      let bestRoadPt = null;
      for (const seg of streetObj.segments) {
        const n = FS.nearestOnLine(seg, hx, hy);
        if (n && (!bestRoadPt || n.d < bestRoadPt.d)) bestRoadPt = n;
      }
      // 站在屋里朝门前马路看出去的真北方位角
      let faceTrue = streetObj.bestOri.magDeg + suburbScan.decl;
      if (bestRoadPt && bestRoadPt.d > 1.5) {
        faceTrue = FS.norm(Math.atan2(bestRoadPt.x - hx, bestRoadPt.y - hy) * 180 / Math.PI);
      }
      const mag = FS.norm(faceTrue - suburbScan.decl);
      const oriIdx = Math.floor(FS.norm(mag + 7.5) / 15) % 24;
      const ori = prof.orientations[oriIdx];

      // 局部峦头精检（直接复用已加载的该区 OSM 数据，毫秒级查这一个门牌有没有正对丁字路口路冲或反弓！）
      const form = FS.analyzeForm({
        lat: item.lat, lng: item.lng, facing: faceTrue,
        ring: item.ring || null, osm: suburbScan.osmElements, elev: suburbScan.elevData, decl: suburbScan.decl
      });
      const roadSha = form.items.filter(x => x.cat === "road" && (x.level === "bad" || x.level === "warn"));
      const poiSha = form.items.filter(x => x.cat === "poi" && (x.level === "bad" || x.level === "warn"));
      const formPts = Math.max(-20, Math.min(12, form.items.reduce((s, x) => s + (x.pts || 0), 0)));

      // 门牌数理：河图尾数五行 + 梅花门牌起卦体用（门牌数 + 现在的时辰，见上面的 hb）
      const lastDigit = item.numInt % 10;
      const digEl = DIGIT_EL[lastDigit];
      const digitBonus = prof.hasPeople ? (prof.elScores[digEl] > 1 ? 3 : prof.elScores[digEl] < -1 ? -2 : 0) : 0;
      const mh = FS.castByNumber(item.numInt, null, hb);
      const mhBonus = mh.verdict === "good" ? 3 : mh.verdict === "bad" ? -3 : mh.verdict === "mixed" ? -1 : 1;

      const totalScore = Math.max(15, Math.min(99, Math.round(ori.score + formPts * 0.65 + digitBonus + mhBonus)));
      const notes = [];
      notes.push(T(`朝向约 ${Math.round(faceTrue)}°（${ori.shortLabel}，向${FS.dirName(ori.faceDir)}）`, `Faces ~${Math.round(faceTrue)}° (${ori.shortLabel}, ${FS.dirName(ori.faceDir)})`));
      if (ori.isWsw) notes.push(T("旺山旺向", "Prosperous chart"));
      if (digitBonus > 0) notes.push(T(`尾数 ${lastDigit} 属${FS.elName(digEl)}合喜用`, `Ends in ${lastDigit} (${FS.elName(digEl)}, fav.)`));
      if (mh.verdict === "good") notes.push(T(`门牌卦「${mh.ben.label}」体用相生吉`, `Number hexagram ${mh.ben.label} auspicious`));
      for (const rs of roadSha) notes.push(`⚠ ${rs.title}`);
      for (const ps of poiSha) notes.push(`⚠ ${ps.title}`);

      return {
        ...item,
        isOdd: item.numInt % 2 === 1,
        faceTrue: +faceTrue.toFixed(1),
        mag: +mag.toFixed(1),
        ori,
        hasSha: roadSha.length > 0 || poiSha.length > 0,
        shaTitles: [...roadSha, ...poiSha].map(x => x.title),
        digitBonus,
        digElName: FS.elName(digEl),
        mhVerdict: mh.verdict,
        mhName: mh.ben.label,
        score: totalScore,
        notes
      };
    });

    // 归纳单号侧 vs 双号侧的平均表现，帮用户一眼看懂整条街哪一侧更好
    const summarizeSide = list => {
      if (!list.length) return null;
      const avg = Math.round(list.reduce((s, x) => s + x.score, 0) / list.length);
      // 众数朝向
      const counts = new Map();
      for (const x of list) counts.set(x.ori.index, (counts.get(x.ori.index) || 0) + 1);
      const topOriIdx = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      return { count: list.length, avgScore: avg, mainOri: prof.orientations[topOriIdx] };
    };
    const oddList = evaluated.filter(x => x.isOdd), evenList = evaluated.filter(x => !x.isOdd);
    const oddSummary = summarizeSide(oddList), evenSummary = summarizeSide(evenList);

    const ranked = [...evaluated].sort((a, b) => (b.score - a.score) || ((a.hasSha ? 1 : 0) - (b.hasSha ? 1 : 0)));
    const avoidList = evaluated.filter(x => x.hasSha).sort((a, b) => a.score - b.score).slice(0, 5);

    return {
      street: streetObj,
      totalCount: evaluated.length,
      oddSummary,
      evenSummary,
      recommended: ranked.filter(x => !x.hasSha).slice(0, 10),
      allRanked: ranked,
      avoidList,
      empty: false
    };
  }

  window.GEPReverse = {
    CITY_CENTERS,
    DIGIT_EL,
    EL_DIGITS,
    buildFamilyProfile,
    rankSuburbs,
    scanSuburbStreets,
    scanStreetNumbers
  };
})();
