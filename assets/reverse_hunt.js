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

  // 八大州/领地首府「城市太极立极点」（传统风水研究城市格局常用的市政厅 / 原点坐标）
  const CITY_CENTERS = [
    { id: "perth",     state: "WA",  zh: "珀斯（珀斯市政厅 Perth Town Hall）",       en: "Perth (Perth Town Hall)",         shortZh: "珀斯市政厅",     shortEn: "Perth Town Hall",     lat: -31.9554, lng: 115.8605, defaultKm: 30 },
    { id: "sydney",    state: "NSW", zh: "悉尼（悉尼市政厅 Sydney Town Hall）",       en: "Sydney (Sydney Town Hall)",       shortZh: "悉尼市政厅",     shortEn: "Sydney Town Hall",    lat: -33.8732, lng: 151.2061, defaultKm: 35 },
    { id: "melbourne", state: "VIC", zh: "墨尔本（墨尔本市政厅 Melbourne Town Hall）", en: "Melbourne (Melbourne Town Hall)", shortZh: "墨尔本市政厅",   shortEn: "Melbourne Town Hall", lat: -37.8150, lng: 144.9665, defaultKm: 35 },
    { id: "brisbane",  state: "QLD", zh: "布里斯班（市政厅 Brisbane City Hall）",     en: "Brisbane (Brisbane City Hall)",   shortZh: "布里斯班市政厅", shortEn: "Brisbane City Hall",  lat: -27.4689, lng: 153.0235, defaultKm: 30 },
    { id: "adelaide",  state: "SA",  zh: "阿德莱德（市政厅 Adelaide Town Hall）",     en: "Adelaide (Adelaide Town Hall)",   shortZh: "阿德莱德市政厅", shortEn: "Adelaide Town Hall",  lat: -34.9258, lng: 138.6001, defaultKm: 25 },
    { id: "hobart",    state: "TAS", zh: "霍巴特（市政厅 Hobart Town Hall）",         en: "Hobart (Hobart Town Hall)",       shortZh: "霍巴特市政厅",   shortEn: "Hobart Town Hall",    lat: -42.8826, lng: 147.3302, defaultKm: 20 },
    { id: "canberra",  state: "ACT", zh: "堪培拉（市中心 Civic / City Hill）",       en: "Canberra (Civic / City Hill)",    shortZh: "堪培拉市中心",   shortEn: "Canberra Civic",      lat: -35.2809, lng: 149.1300, defaultKm: 20 },
    { id: "darwin",    state: "NT",  zh: "达尔文（达尔文市政厅 Civic Centre，热带）",  en: "Darwin (Civic Centre, tropical)", shortZh: "达尔文市政厅",   shortEn: "Darwin Civic Centre", lat: -12.4634, lng: 130.8456, defaultKm: 20 }
  ];

  // 河图尾数五行：1/6 水(4)，2/7 火(1)，3/8 木(0)，4/9 金(3)，5/0 土(2)
  const DIGIT_EL = { 1: 4, 6: 4, 2: 1, 7: 1, 3: 0, 8: 0, 4: 3, 9: 3, 5: 2, 0: 2 };
  const EL_DIGITS = { 0: [3, 8], 1: [2, 7], 2: [5, 0], 3: [4, 9], 4: [1, 6] };
  const ROLE_WEIGHT = { self: 1.0, spouse: 0.88, child: 0.75, other: 0.68 };

  const distKm = (lat1, lng1, lat2, lng2) => {
    const r = Math.PI / 180;
    const dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  };
  // 解析门牌号的主街道数字："1/15" 或 "Unit 2, 15" -> 15（单双号看门牌号，不看单元号）
  const parseStreetNum = raw => {
    const s = String(raw == null ? "" : raw).trim().toUpperCase();
    const slash = s.match(/^[A-Z0-9-]+\s*\/\s*(\d+)/);
    if (slash) return parseInt(slash[1], 10);
    const m = s.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : NaN;
  };
  const climateNoteOf = lat => {
    if (!isFinite(lat)) return null;
    if (Math.abs(lat) < 23.5) return T("热带地区（如达尔文）：全年偏暖湿，选房更重通风与遮阳，而非冬夏保暖翻转。", "Tropical latitude (e.g. Darwin): prioritise cross-ventilation and shading over temperate N/S winter sun.");
    if (lat < 0) return T("南半球温带：采光面朝北利于冬季日照、西向午后偏晒，南北对调派另供对比参考。", "Southern temperate: north-facing rooms get winter sun; west-facing takes harsh summer afternoon heat.");
    return T("北半球温带：采光面朝南利于冬季日照、西向午后偏晒。", "Northern temperate: south-facing rooms get winter sun; west-facing takes harsh summer afternoon heat.");
  };

  // ---------- 汇总全家人的方位喜忌、最佳房屋坐向与旺运门牌尾数 ----------
  // main：以哪一种为主（"std" 不对调 / "flip" 南北对调），主看的占 2/3，和页面上的结果总览一样
  function buildFamilyProfile(people, period, main = "std", opts = {}) {
    const FS = window.FengShui, ZW = window.GEPZiwei;
    // period = 房子的盘（选「八运、七运」= 没大修的旧房子）；星的好坏、零神正神按现在的元运看（和 fengshui.js 的 evaluate 一样）
    const nowP = FS.nowPeriod ? FS.nowPeriod() : period, oldChart = period !== nowP;
    const replaceMode = opts.replace == null ? "auto" : opts.replace;
    const hasPeople = Array.isArray(people) && people.length > 0;
    const fwMode = opts.familyWeight || "balanced";
    const weights = hasPeople
      ? people.map((p, idx) => people.length === 1 ? 1 : fwMode === "equal" ? 1 : fwMode === "lead" ? (idx === 0 ? 0.5 + 0.5 / people.length : 0.5 / people.length) : (ROLE_WEIGHT[p.role] || 0.75))
      : [1];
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
          // 房子南北对调 ≠ 出生月令对调；只有明确传了 useChartFlip 才切到 flip 命盘
          const useCF = !!m.useChartFlip;
          const pv = (flip && useCF) ? (m.flip || m.std) : m.std;
          const zw = (flip && useCF) ? (m.zwFlip || m.zwStd) : m.zwStd;
          const zd = zw ? (flip ? zw.dirsFlip : zw.dirsStd) : null;
          let mPts = 0;
          const tags = [];

          if (pv) {
            const isFav = pv.fav.includes(triEl);
            const isFav2 = !isFav && pv.fav2 && pv.fav2.includes(triEl);
            const isAvoid = pv.avoid.includes(triEl);
            if (isFav) { mPts += 20; tags.push(T(`合八字喜${FS.elName(triEl)}`, `matches BaZi ${FS.elName(triEl)}`)); }
            else if (isFav2) { mPts += 8; tags.push(T(`合八字次喜${FS.elName(triEl)}`, `suits secondary ${FS.elName(triEl)}`)); }
            else if (isAvoid) { mPts -= 16; tags.push(T(`逢八字忌${FS.elName(triEl)}`, `hits avoided ${FS.elName(triEl)}`)); }
            // 调候不与 fav 重复加分；与 avoid 冲突时保留提示不逆加
            if (pv.tiaohou === triEl && !isFav && !isAvoid) { mPts += 5; }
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
        const ch = FS.chart(m, period, { replace: replaceMode });
        let p = 0;
        const tags = [];
        // 统一按现运评向首向星与坐山山星（消除旧盘与现运盘之间的得分断层），并计入合十与三般卦
        const fsStar = ch.palaces[ch.facePalace].fac, msStar = ch.palaces[ch.sitPalace].mtn;
        const fst = FS.starState(fsStar, nowP), mst = FS.starState(msStar, nowP);
        p += (FS.STATE[fst].pts + 1) + (FS.STATE[mst].pts + 1);
        if (fst === "wang") tags.push(T(`向首向星${FS.starName(fsStar)}当运`, `prosperous ${FS.starName(fsStar)} facing star in front`));
        if (mst === "wang") tags.push(T(`坐山山星${FS.starName(msStar)}当运`, `prosperous ${FS.starName(msStar)} mountain star behind`));
        if (!oldChart) {
          if (ch.kinds.includes("wsw")) { p += 10; tags.push(T("旺山旺向", "prosperous front & back")); }
          else if (ch.kinds.includes("sxdx")) { p += 4; tags.push(T("双星到向", "double stars in front")); }
          else if (ch.kinds.includes("sxdz")) { p += 2; tags.push(T("双星到坐", "double stars at back")); }
          else if (ch.kinds.includes("ssxs")) { p -= 10; tags.push(T("上山下水", "reversed stars")); }
        }
        if (ch.kinds.includes("hs_m") || ch.kinds.includes("hs_f")) { p += 5; tags.push(T("合十", "sum-to-ten")); }
        if (ch.kinds.includes("sbg_fm") || ch.kinds.includes("sbg_lz")) { p += 5; tags.push(T("三般卦", "string-of-three")); }
        const fPen = ch.kinds.some(k => k.startsWith("fy_") || k.startsWith("fany_")) ? (ch.kinds.includes("wsw") && !oldChart ? -3 : -5) : 0;
        p += fPen;

        const zhaiTri = FS.PALACE_TRIGRAM[ch.sitPalace], faceTri = FS.PALACE_TRIGRAM[ch.facePalace];
        const zEl = FS.TRIGRAMS[zhaiTri].el, fEl = FS.TRIGRAMS[faceTri].el;
        const actualFaceDir = FS.dirIndex(mag), actualSitDir = FS.dirIndex(mag + 180);

        if (hasPeople) {
          people.forEach((mem, idx) => {
            const w = weights[idx] / wSum;
            const useCF = !!mem.useChartFlip;
            const pv = (flip && useCF) ? (mem.flip || mem.std) : mem.std;
            let mp = 0;
            if (pv) {
              if (pv.fav.includes(zEl)) mp += 9; else if (pv.fav2 && pv.fav2.includes(zEl)) mp += 4; else if (pv.avoid.includes(zEl)) mp -= 8;
              if (pv.fav.includes(fEl)) mp += 6; else if (pv.fav2 && pv.fav2.includes(fEl)) mp += 2.5; else if (pv.avoid.includes(fEl)) mp -= 5;
            }
            const zw = (flip && useCF) ? (mem.zwFlip || mem.zwStd) : mem.zwStd;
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
      replace: replaceMode,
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
  function rankSuburbs({ suburbs, state, centerLat, centerLng, maxDistKm = 35, people, period, main = "std", date = new Date(), replace = "auto", familyWeight = "balanced" }) {
    const FS = window.FengShui;
    const profile = buildFamilyProfile(people, period, main, { replace, familyWeight });
    const centerDecl = FS.declination(centerLat, centerLng, date);
    const scored = [];

    for (const s of suburbs) {
      if (state && s.state !== state) continue;
      if (!s.bbox || s.bbox.length < 4) continue;
      if (/\bairport\b/i.test(s.n)) continue;
      const lng = (s.bbox[0] + s.bbox[2]) / 2, lat = (s.bbox[1] + s.bbox[3]) / 2;
      const km = distKm(centerLat, centerLng, lat, lng);
      if (maxDistKm > 0 && km > maxDistKm) continue;

      const isCenter = km < 0.9;
      // 逐区算真实磁偏角（全州范围内磁偏角可差 5° 以上，不能拿市政厅一点通吃全州）
      const subDecl = FS.declination(lat, lng, date);
      const trueBrg = isCenter ? 0 : FS.bearing([centerLng, centerLat], [lng, lat]);
      const magBrg = FS.norm(trueBrg - subDecl);
      const dIdx = FS.dirIndex(magBrg);
      const sectorOffset = Math.abs(((magBrg - dIdx * 45 + 540) % 360) - 180);
      const sectorMargin = +(22.5 - sectorOffset).toFixed(1);
      const mtn = FS.mountainAt(magBrg);
      const sec = profile.sectors[dIdx];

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
        decl: +subDecl.toFixed(2),
        trueBrg: +trueBrg.toFixed(1),
        magBrg: +magBrg.toFixed(1),
        sectorMargin,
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

    scored.sort((a, b) => (b.score - a.score) || (Math.abs(a.km - 9) - Math.abs(b.km - 9)));
    return { profile, decl: centerDecl, centerLat, centerLng, solarNote: climateNoteOf(centerLat), list: scored };
  }

  // 按整个区的边界框（限制最大半径约 2.2 km，外扩 900 m 兼顾区界外的大路/铁路/河湖/嫌恶设施）拉取全区街道与周边要素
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
    const bboxTruncated = s > bbox[1] || n < bbox[3] || w > bbox[0] || e < bbox[2];
    const pLat = 900 / 110540, pLng = 900 / (111320 * Math.cos(cLat * Math.PI / 180));
    const bb = [s, w, n, e].map(v => v.toFixed(5)).join(",");
    const bbPad = [s - pLat, w - pLng, n + pLat, e + pLng].map(v => v.toFixed(5)).join(",");
    const q = `[out:json][timeout:25];(` +
      `way(${bb})[highway~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|unclassified|residential|living_street)$"];` +
      `way(${bbPad})[highway~"^(motorway|trunk|primary|motorway_link|trunk_link|primary_link)$"];` +
      `way(${bbPad})[railway~"^(rail|light_rail|subway|tram)$"];` +
      `way(${bbPad})[waterway~"^(river|canal|stream)$"];` +
      `nwr(${bbPad})[natural=water][water!~"^(harbour|sea|strait|bay|sound)$"];` +
      `way(${bbPad})[natural=coastline];` +
      `nwr(${bbPad})[amenity~"^(hospital|grave_yard|crematorium|funeral_hall|mortuary|prison|place_of_worship|police|fire_station|fuel|waste_transfer_station)$"];` +
      `nwr(${bbPad})[healthcare=hospital];` +
      `nwr(${bbPad})[shop=funeral_directors];` +
      `nwr(${bbPad})[landuse~"^(cemetery|landfill|industrial|construction)$"];` +
      `nwr(${bbPad})[man_made~"^(mast|communications_tower|wastewater_plant|works|chimney)$"];` +
      `nwr(${bbPad})[power~"^(substation|plant)$"];` +
      `way(${bbPad})[power=line];` +
      `way(${bb})[building=construction];` +
      `way(${bb})[building]["building:levels"];` +
      `way(${bb})[building][height];` +
      `nwr(${bbPad})[leisure~"^(park|nature_reserve)$"];` +
      `nwr(${bbPad})[landuse~"^(recreation_ground|village_green)$"];` +
      `);out body geom(${bbPad});`;
    let lastErr = null;
    for (const url of OVERPASS_URLS) {
      const ac = new AbortController(), tid = setTimeout(() => ac.abort(), 22000);
      try {
        const res = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ac.signal });
        clearTimeout(tid);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json && Array.isArray(json.elements) && !(json.remark && /error|timed out/i.test(json.remark))) {
          return { elements: json.elements, server: new URL(url).hostname, bboxTruncated };
        }
        lastErr = new Error((json && json.remark) || "partial overpass response");
      } catch (err) {
        clearTimeout(tid);
        lastErr = err;
      }
    }
    throw new Error(T("周边路网服务暂时繁忙，请点一次重试", "Street map service is busy — click again to retry") + (lastErr ? ` (${lastErr.message || "timeout"})` : ""));
  }

  // ---------- 区界：判断一个点在不在区里，把街切成区内的几段（2026-12-10 加） ----------
  const segDist = (px, py, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L)) : 0;
    return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
  };
  // groups：按要素分组的米坐标区界（逐要素做奇偶判断，避免多个重叠要素扁平化异或抵消）；离区界 tol 米以内也算在区里
  function makeInside(groups, tol) {
    const allRings = groups.flat();
    const inGroup = (x, y, rings) => {
      let inside = false;
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i], [xj, yj] = ring[j];
          if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
      }
      return inside;
    };
    return pt => {
      if (!pt) return false;
      const [x, y] = pt;
      for (const rings of groups) if (inGroup(x, y, rings)) return true;
      for (const ring of allRings) {
        for (let i = 0; i + 1 < ring.length; i++) {
          const a = ring[i], b = ring[i + 1];
          if (Math.min(a[0], b[0]) - tol > x || Math.max(a[0], b[0]) + tol < x || Math.min(a[1], b[1]) - tol > y || Math.max(a[1], b[1]) + tol < y) continue;
          if (segDist(x, y, a, b) <= tol) return true;
        }
      }
      return false;
    };
  }
  // 一条折线按每 10 米取点，留下连续落在区里的几段
  function clipLine(pts, keep) {
    const out = [];
    let cur = [];
    const flush = () => { if (cur.length >= 2) out.push(cur); cur = []; };
    const add = p => { if (keep(p)) cur.push(p); else flush(); };
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) {
        const q = pts[i - 1], p = pts[i], n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 10);
        for (let k = 1; k < n; k++) add([q[0] + (p[0] - q[0]) * k / n, q[1] + (p[1] - q[1]) * k / n]);
      }
      add(pts[i]);
    }
    flush();
    return out;
  }
  const lineLen = segs => segs.reduce((s, seg) => {
    for (let i = 0; i + 1 < seg.length; i++) s += Math.hypot(seg[i + 1][0] - seg[i][0], seg[i + 1][1] - seg[i][1]);
    return s;
  }, 0);

  // ---------- 第 2 级：区内筛好街 + 峦头避煞 ----------
  async function scanSuburbStreets({ subEntry, people, period, profile, main = "std", replace = "auto", familyWeight = "balanced", date = new Date() }) {
    const FS = window.FengShui, Addr = window.GEPAddr;
    const prof = profile || buildFamilyProfile(people, period, main, { replace, familyWeight });
    const b = subEntry.bbox;
    const cLng = (b[0] + b[2]) / 2, cLat = (b[1] + b[3]) / 2;
    const decl = FS.declination(cLat, cLng, date);

    // 区界和区里有门牌的路（州政府）与路网、地形一起查；roads：数组 = 整区路名单，null = 这个州没有（南澳），undefined = 这次没查到。
    // 州政府服务最多等 25 秒（新州的路名单一般要 13 秒左右），等不到就当这次没查到，走下面的退路，不让整页卡住
    const capped = (p, fallback) => Promise.race([p.catch(() => fallback), new Promise(r => setTimeout(() => r(fallback), 25000))]);
    const [osmRes, elevData, bound, roads] = await Promise.all([
      fetchSuburbOsm(b),
      FS.fetchElevation(cLat, cLng).catch(() => null),
      Addr && Addr.suburbBoundary ? capped(Addr.suburbBoundary(subEntry), null) : null,
      Addr && Addr.localityRoads ? capped(Addr.localityRoads(subEntry), undefined) : undefined
    ]);
    const roadList = Array.isArray(roads) && roads.length ? roads : null;
    if (!bound && !roadList) {
      throw new Error(T("州政府的区界和门牌地址服务这次没有回应，没法确认哪些街在这个区里，请稍后再点一次。",
                        "The state boundary and address services did not respond, so the streets can't be checked against this suburb — please try again shortly."));
    }
    const elements = osmRes ? osmRes.elements : [];
    const P = FS.projector(cLat, cLng);
    const parsed = FS.parseOsm(elements, P);

    // 哪些路段在区里：有区界就按州政府的区界（离区界 20 米内也算：区界常常就画在路中间，界路两边的房子各属一个区，第 3 级只查本区的门牌）；
    // 区界这次没查到时才退回区的外接矩形，再靠下面的门牌路名单把邻区的街去掉
    let inSuburb;
    if (bound) {
      const groups = (bound.features || [bound.rings]).map(fs => fs.map(r => r.map(([x, y]) => P(y, x))));
      inSuburb = makeInside(groups, 20);
    } else {
      const [minX, minY] = P(b[1], b[0]), [maxX, maxY] = P(b[3], b[2]);
      const pad = 120;
      inSuburb = pt => pt && pt[0] >= minX - pad && pt[0] <= maxX + pad && pt[1] >= minY - pad && pt[1] <= maxY + pad;
    }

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
    const isTunnel = r => !!(r.tags && r.tags.tunnel && r.tags.tunnel !== "no" && r.tags.tunnel !== "building_passage");
    const heavyRoads = parsed.roads.filter(r => r.cls >= 3 && !isTunnel(r)); // primary / trunk / motorway（排除地下隧道）
    const rails = parsed.rails.filter(r => !isTunnel(r));
    const waters = parsed.waters;

    // 聚合区内住宅街道（按路名合并折线段，只留区内的部分）；有整区门牌路名单时，对不上的街（在邻区、或这个区里这条街没有门牌）不列
    const RES_HWY = new Set(["residential", "living_street", "unclassified", "tertiary"]);
    const streetMap = new Map(), roadOf = new Map(), notHere = new Set();
    for (const r of parsed.roads) {
      if (isTunnel(r)) continue;
      const hwy = (r.tags || {}).highway;
      if (!RES_HWY.has(hwy) || !r.name) continue;
      const nm = r.name.trim();
      if (/^(unnamed|service|driveway)/i.test(nm)) continue;
      const segPts = (r.pts || []).filter(Boolean);
      if (segPts.length < 2) continue;
      const pieces = clipLine(segPts, inSuburb);
      if (!pieces.length) continue;
      if (!roadOf.has(nm)) roadOf.set(nm, roadList ? Addr.matchRoad(roadList, nm) : null);
      const road = roadOf.get(nm);
      if (roadList && !road && !roadList.partial) { notHere.add(nm.toUpperCase()); continue; }
      // 同一条官方路名的几种写法（Mount View Tce / Mt View Terrace）合成一条
      const key = road ? `R|${road.name}|${road.type || ""}|${road.suffix || ""}` : `O|${nm.toUpperCase()}`;
      if (!streetMap.has(key)) streetMap.set(key, { name: nm, hwy, road, segments: [], fullSegments: [], rawSegs: [] });
      const entry = streetMap.get(key);
      entry.segments.push(...pieces);
      entry.fullSegments.push(segPts);
      if (r.raw && r.raw[0]) entry.rawSegs.push(r.raw[0]);
    }

    // 卡片第一行：两侧都有房子时说较好的那一侧；本区门牌（几乎）都在一侧时说那一侧。
    // 对过门牌的街写明是单号还是双号那侧（parity），和第 3 级的「单号侧 / 双号侧」对得上
    const oriPro = (ori, oneSide, parity) => {
      const pz = parity === "odd" ? "（单号）" : parity === "even" ? "（双号）" : "";
      const pe = parity === "odd" ? " (odd numbers)" : parity === "even" ? " (even numbers)" : "";
      return ori.isWsw
        ? (oneSide ? T(`本区门牌所在的这一侧${pz}房屋天然成「${FS.periodName(period)}旺山旺向」（${ori.shortLabel}）`, `The side with this suburb's houses${pe} naturally forms a ${FS.periodName(period)} prosperous chart (${ori.shortLabel})`)
                   : T(`一侧${pz}房屋天然成「${FS.periodName(period)}旺山旺向」（${ori.shortLabel}）`, `One side${pe} naturally forms a ${FS.periodName(period)} prosperous chart (${ori.shortLabel})`))
        : (oneSide ? T(`本区门牌所在的这一侧${pz}天然朝向：${ori.label}`, `Side with this suburb's houses${pe} faces: ${ori.label}`)
                   : T(`优选侧${pz}天然朝向：${ori.label}`, `Best side${pe} faces: ${ori.label}`));
    };

    // 街的主导走向：找长度最多的方向（前后 15° 内的小段都算），只在这 ±15° 内加权平均（2026-12-10 起）。
    // 以前整条街平均，一头拐弯的街会被拐弯那段带偏。没对过门牌的街按它推两侧朝向；对过门牌的前 8 条再按真实门牌改（见下面）
    const mainAxis = brgs => {
      const fd = (a, b) => { const d = ((a - b) % 180 + 180) % 180; return Math.min(d, 180 - d); };
      let bestC = 0, bestL = -1;
      for (let c = 0; c < 180; c += 2.5) {
        let L = 0;
        for (const [b, len] of brgs) if (fd(b, c) <= 15) L += len;
        if (L > bestL) { bestL = L; bestC = c; }
      }
      let s2 = 0, c2 = 0;
      for (const [b, len] of brgs) {
        if (fd(b, bestC) > 15) continue;
        const r = b * Math.PI / 90;   // 两倍角，0° 和 180° 是同一个走向
        s2 += len * Math.sin(r); c2 += len * Math.cos(r);
      }
      return +((((Math.atan2(s2, c2) * 90 / Math.PI) % 180) + 180) % 180).toFixed(1);
    };

    const streets = [];
    for (const st of streetMap.values()) {
      // 计算街道总长度、主导走向与中心点
      let totalLen = 0, sumX = 0, sumY = 0, nPts = 0;
      const brgs = [];   // [走向（度，双向折叠到 0..180）, 长度]
      for (const seg of st.segments) {
        for (let i = 0; i + 1 < seg.length; i++) {
          const [x1, y1] = seg[i], [x2, y2] = seg[i + 1];
          const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
          if (len < 2) continue;
          brgs.push([((Math.atan2(dx, dy) * 180 / Math.PI) % 180 + 180) % 180, len]);   // 正北=0 顺时针
          totalLen += len;
          sumX += (x1 + x2) / 2 * len;
          sumY += (y1 + y2) / 2 * len;
          nPts += len;
        }
      }
      if (totalLen < 45 || !nPts) continue; // 跳过极短小巷
      const cx = sumX / nPts, cy = sumY / nPts;
      const roadAxisTrue = mainAxis(brgs);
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

      // 周边嫌恶设施：按折线/面最近点计算，避免长条高压线/大墓地质心偏远导致漏检
      for (const bp of badPois) {
        let d = Infinity;
        for (const p of (bp.parts || [])) {
          const n = FS.nearestOnLine(p, cx, cy);
          if (n && n.d < d) d = n.d;
        }
        if (d <= bp.def.r[1]) {
          const pen = d <= bp.def.r[0] ? 9 : 4;
          formDelta -= pen;
          cautions.push(T(`距${bp.def.zh}约 ${Math.round(d)} 米`, `~${Math.round(d)} m from ${bp.def.en.toLowerCase()}`));
        }
      }

      // 周边水体（35–500 米见水，按 fengshui.js 的 waterWeight 打折；现运五运无零神方）
      let bestWater = null;
      for (const w of waters) {
        const wt = w.tags || {};
        const wk = wt.natural === "coastline" ? "sea" : (wt.waterway === "stream" ? "creek" : "river");
        for (const p of w.parts) {
          const n = FS.nearestOnLine(p, cx, cy);
          if (n && (!bestWater || n.d < bestWater.d)) bestWater = { ...n, k: wk, name: w.name || T("水系/河岸", "waterway") };
        }
      }
      if (bestWater && bestWater.d >= 35 && bestWater.d <= 500) {
        const ww = FS.waterWeight ? FS.waterWeight(bestWater.d, bestWater.k) : 1;
        if (ww > 0) {
          const wBrg = FS.norm(Math.atan2(bestWater.x - cx, bestWater.y - cy) * 180 / Math.PI - decl);
          const wDir = FS.dirIndex(wBrg);
          const nowPer = prof.nowPeriod || period;
          const lingPal = nowPer !== 5 ? 10 - nowPer : null;
          const isLing = lingPal != null && FS.DIR_PALACE[prof.main === "flip" ? FS.mirrorDir(wDir) : wDir] === lingPal;
          formDelta += Math.round((isLing ? 6 : 3) * ww);
          pros.push(T(`${FS.dirName(wDir)}约 ${Math.round(bestWater.d)} 米见水（${bestWater.name}${isLing ? " · 合零神催财水" : ""}）`,
                      `Water (${bestWater.name}) ~${Math.round(bestWater.d)} m to the ${FS.dirName(wDir)}${isLing ? " — zero-spirit wealth sector" : ""}`));
        }
      }

      pros.unshift(oriPro(bestOri, false));

      const streetScore = Math.max(20, Math.min(99, Math.round(bestOri.score + formDelta)));
      const sideDiff = Math.abs(oriA.score - oriB.score);
      const centerLL = [cLat + cy / 110540, cLng + cx / (111320 * Math.cos(cLat * Math.PI / 180))];

      // 这条街有一部分在邻区（查到的路网里区外还有 40 米以上）：长度、走向、中心点只按区内的部分算
      const fullLen = lineLen(st.fullSegments);
      streets.push({
        name: st.name,
        road: st.road || null,           // 州政府门牌地址库里的路名（第 3 级按它查门牌）
        lengthM: Math.round(totalLen),
        partOutside: fullLen - totalLen > 40,
        lat: +centerLL[0].toFixed(6),
        lng: +centerLL[1].toFixed(6),
        roadAxisTrue: +roadAxisTrue.toFixed(1),
        bestOri,
        otherOri,
        sideDiff,
        oriA,                            // 沿走向左手一侧的房子（朝 走向+90°）
        oriB,                            // 右手一侧（朝 走向+270°）
        formDelta,
        score: streetScore,
        pros,
        cautions,
        segments: st.segments,
        fullSegments: st.fullSegments,
        rawSegs: st.rawSegs
      });
    }

    streets.sort((a, b) => (b.score - a.score) || (b.lengthM - a.lengthM));

    // 页面显示的前 8 条逐条向州政府地址服务核对：这条街评的这一段旁边 80 米内要真有本区的门牌（第 3 级也只评这些门牌）。
    // 例：Booragoon 和 Ardross 的界路 Almondbury Road，路边的房子都属 Ardross，Booragoon 只有两个离路 120 米以上的大地块，不列。
    // 南澳没有整区路名单，也靠这一步去掉别区的街。凑够 8 条为止，最多问 24 条；服务出错的那条照留（不因为网络问题删街）
    const nearStretch = (st, lat, lng) => {
      const [x, y] = P(lat, lng);
      return st.segments.some(seg => { const n = FS.nearestOnLine(seg, x, y); return n && n.d <= 80; });
    };
    // 本区每个门牌的真实朝向，和第 3 级同一个算法：门牌点 → 整条街路中线上最近的点；按单双号分两侧（和第 3 级一样）。
    // 离路中线 1.5 米内的分不清朝哪边，不算；没有门牌号的不算。同一个号有几个点的（塔州常见：Sandy Bay 的 Rose Court 13 号有 3 个点）
    // 只算第一个，和第 3 级一样，不然多点的那几户会把「主要朝向」带偏
    const parityFaces = (st, pts) => {
      const odd = [], even = [], seen = new Set();
      for (const [lat, lng, num] of pts) {
        const key = String(num == null ? "" : num).trim().toUpperCase();
        const n = parseStreetNum(key);
        if (!(n > 0) || seen.has(key)) continue;
        seen.add(key);
        if (!nearStretch(st, lat, lng)) continue;
        const [x, y] = P(lat, lng);
        let road = null;
        for (const sg of (st.fullSegments || st.segments)) { const r = FS.nearestOnLine(sg, x, y); if (r && (!road || r.d < road.d)) road = r; }
        if (!road || road.d <= 1.5) continue;
        (n % 2 ? odd : even).push(FS.norm(Math.atan2(road.x - x, road.y - y) * 180 / Math.PI));
      }
      return { odd, even };
    };
    const mainOri = faces => {
      const counts = new Map();
      for (const f of faces) { const i = Math.floor(FS.norm(f - decl + 7.5) / 15) % 24; counts.set(i, (counts.get(i) || 0) + 1); }
      return prof.orientations[[...counts.entries()].sort((p, q) => (q[1] - p[1]) || (prof.orientations[q[0]].score - prof.orientations[p[0]].score))[0][0]];
    };
    // 地址服务卡住时不一直等：一批 4 条全部出错就停，整个核对最多 25 秒
    let checks = 0;
    const until = Date.now() + 25000;
    while (Addr && Addr.streetAddressPoints && checks < 24 && Date.now() < until) {
      const todo = streets.filter(s => !s.noAddr).slice(0, 8).filter(s => s.addrChecked === undefined).slice(0, 4);
      if (!todo.length) break;
      checks += todo.length;
      const res = await Promise.all(todo.map(s => Addr.streetAddressPoints(subEntry, s.name, s.road).catch(() => null)));
      todo.forEach((s, k) => {
        // 核对时过滤无效门牌号（如 "0" 或 "LOT"），只认正整数门牌
        s.addrChecked = res[k] ? res[k].some(([lat, lng, num]) => parseInt(String(num == null ? "" : num).trim(), 10) > 0 && nearStretch(s, lat, lng)) : null;
        if (s.addrChecked === false) { s.noAddr = true; notHere.add(s.name.toUpperCase()); return; }
        if (!s.addrChecked) return;
        // 两侧的朝向改按本区房子的真实朝向：单号、双号两侧各取房子最多的那个朝向（和第 3 级「主要朝向」同一个算法），
        // 卡片写的朝向就是第 3 级那一侧的主要朝向。弯街上只拿到一侧门牌时，另一侧按实测一侧的 180° 对向推算（不沿用全局直轴）。
        const { odd, even } = parityFaces(s, res[k]);
        if (!odd.length && !even.length) return;
        const oppOri = ori => prof.orientations[Math.floor(FS.norm(ori.magDeg + 180 + 7.5) / 15) % 24];
        const oddO = odd.length ? mainOri(odd) : oppOri(mainOri(even));
        const evenO = even.length ? mainOri(even) : oppOri(mainOri(odd));
        // 本区门牌都在（或几乎都在，另一侧不超过 15%）街的一侧时只按这一侧评分；
        // 注意：若 ArcGIS 返回超上限截断（res[k].truncated，例如一侧大公寓占满 400/2000 条），不能仅凭 Math.min(a,b)===0 误删对侧！
        // 只有 1 个门牌且未截断时也只按实际存在的那一侧评，不凭空捏造并选中不存在的对侧。
        const a = odd.length, b = even.length;
        const one = a + b >= 1 && !res[k].sideUnknown && !res[k].truncated &&
          (Math.min(a, b) === 0 || (!res[k].sample && a + b >= 2 && Math.min(a, b) <= 0.15 * (a + b)));
        const bestIsOdd = one ? a > b : oddO.score >= evenO.score;
        const best = bestIsOdd ? oddO : evenO;
        s.oneSide = one;
        s.bestOri = best;
        s.otherOri = bestIsOdd ? evenO : oddO;
        s.bestParity = bestIsOdd ? "odd" : "even";
        s.sideDiff = one ? 0 : Math.abs(oddO.score - evenO.score);
        s.score = Math.max(20, Math.min(99, Math.round(best.score + s.formDelta)));
        s.pros[0] = oriPro(best, one, s.bestParity);
      });
      if (res.every(r => r === null)) break;
      streets.sort((a, b) => (b.score - a.score) || (b.lengthM - a.lengthM));   // 改了分数的街可能掉出前 8，后面的补上再核对
    }
    const listed = streets.filter(s => !s.noAddr);

    return {
      subEntry,
      centerLat: cLat,
      centerLng: cLng,
      decl,
      osmElements: elements,
      osmServer: osmRes ? osmRes.server : "",
      bboxTruncated: !!(osmRes && osmRes.bboxTruncated),
      solarNote: climateNoteOf(cLat),
      elevData,
      byBoundary: !!bound,                 // true = 按州政府区界切；false = 区界没查到，退回外接矩形 + 门牌路名单
      byRoadList: !!roadList && !roadList.partial,
      excludedCount: notHere.size,         // 查到的路网里、因为不在这个区（或这个区没有它的门牌）没列的街
      addrAllChecked: listed.slice(0, 8).every(s => s.addrChecked === true),   // 页面显示的前 8 条都对过门牌（地址服务没回应时为 false）
      streets: listed
    };
  }

  // ---------- 第 3 级：街道精筛具体门牌号（真实政府地址库 + 区分马路两侧朝向 + 逐号排路冲 + 门牌数理） ----------
  async function scanStreetNumbers({ subEntry, streetObj, suburbScan, people, period, profile, main = "std", replace = "auto" }) {
    const FS = window.FengShui, Addr = window.GEPAddr;
    const prof = profile || buildFamilyProfile(people, period, main, { replace });
    // 按第 2 级对上的州政府路名查，只查这个区的门牌
    const allAddrs = await Addr.listStreetAddresses(subEntry, streetObj.name, streetObj.road || null);
    if (!allAddrs.length) return { street: streetObj, numbers: [], oddSummary: null, evenSummary: null, empty: true };

    const P = FS.projector(suburbScan.centerLat, suburbScan.centerLng);
    const nearSeg = item => {
      const [hx, hy] = P(item.lat, item.lng);
      return streetObj.segments.some(seg => { const n = FS.nearestOnLine(seg, hx, hy); return n && n.d <= 80; });
    };
    const addrs = allAddrs.filter(nearSeg);
    const otherCount = allAddrs.length - addrs.length;
    if (!addrs.length) return { street: streetObj, numbers: [], oddSummary: null, evenSummary: null, empty: true, otherCount };
    const truncated = addrs.length > 140;
    const now = new Date();
    const hb = Math.floor((now.getHours() + 1) / 2) % 12;
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const SEV_CAP = FS.SEVERE_CAP || 44;
    let elevSkippedCount = 0;

    // 对街上每个真实门牌算：房屋点→最近道路中心线的真实朝向、正向飞星与全家八字紫微配合、门牌梅花 + 河图尾数、以及全量峦头重煞排查
    const evaluated = addrs.slice(0, 140).map(item => {
      const [hx, hy] = P(item.lat, item.lng);
      let bestRoadPt = null;
      for (const seg of (streetObj.fullSegments || streetObj.segments)) {
        const n = FS.nearestOnLine(seg, hx, hy);
        if (n && (!bestRoadPt || n.d < bestRoadPt.d)) bestRoadPt = n;
      }
      let faceTrue = FS.norm(streetObj.bestOri.magDeg + suburbScan.decl);
      if (bestRoadPt && bestRoadPt.d > 1.5) {
        faceTrue = FS.norm(Math.atan2(bestRoadPt.x - hx, bestRoadPt.y - hy) * 180 / Math.PI);
      }
      const mag = FS.norm(faceTrue - suburbScan.decl);
      const lineInfo = FS.lineInfo(mag);
      const oriIdx = Math.floor(FS.norm(mag + 7.5) / 15) % 24;
      const ori = prof.orientations[oriIdx];

      // 不把区中心高程格网套用到 300 米外的具体门牌（否则会误判坡向/靠山/低洼），只对区中心附近 300 米内复用
      const distCenterM = Math.hypot(hx, hy);
      const useElev = suburbScan.elevData && distCenterM <= 300 ? suburbScan.elevData : null;
      if (suburbScan.elevData && !useElev) elevSkippedCount++;

      const form = FS.analyzeForm({
        lat: item.lat, lng: item.lng, facing: faceTrue,
        ring: item.ring || null, osm: suburbScan.osmElements, elev: useElev, decl: suburbScan.decl
      });
      const shaItems = form.items.filter(x => (x.cat === "road" || x.cat === "poi" || x.cat === "water" || x.cat === "terrain") && (x.level === "bad" || x.level === "warn"));
      const severeItems = form.items.filter(x => x.severe);
      const formPts = Math.max(-40, Math.min(25, form.items.reduce((s, x) => s + (x.pts || 0), 0)));
      const voidPen = lineInfo && lineInfo.kind !== "正向" && lineInfo.kind !== "兼向" ? -6 : 0;

      // 门牌数理：河图尾数五行 + 梅花门牌起卦体用（标注当前钟表时间）
      const lastDigit = item.numInt % 10;
      const digEl = DIGIT_EL[lastDigit];
      const digitBonus = prof.hasPeople ? (prof.elScores[digEl] > 1 ? 3 : prof.elScores[digEl] < -1 ? -2 : 0) : 0;
      const mh = FS.castByNumber(item.numInt, null, hb);
      const mhBonus = mh.verdict === "good" ? 3 : mh.verdict === "bad" ? -3 : mh.verdict === "mixed" ? -1 : 1;

      const rawScore = Math.max(15, Math.min(99, Math.round(ori.score + formPts * 0.65 + voidPen + digitBonus + mhBonus)));
      const capped = severeItems.length > 0 && rawScore > SEV_CAP;
      const totalScore = capped ? SEV_CAP : rawScore;
      const notes = [];
      notes.push(T(`朝向约 ${Math.round(faceTrue)}°（${ori.shortLabel}，向${FS.dirName(ori.faceDir)}）`, `Faces ~${Math.round(faceTrue)}° (${ori.shortLabel}, ${FS.dirName(ori.faceDir)})`));
      if (voidPen) notes.push(T(`⚠ 朝向落${lineInfo.kind}（${lineInfo.text}）`, `⚠ Facing on void line (${lineInfo.text})`));
      if (ori.isWsw) notes.push(T("旺山旺向", "Prosperous chart"));
      if (digitBonus > 0) notes.push(T(`尾数 ${lastDigit} 属${FS.elName(digEl)}合喜用`, `Ends in ${lastDigit} (${FS.elName(digEl)}, fav.)`));
      else if (digitBonus < 0) notes.push(T(`尾数 ${lastDigit} 属${FS.elName(digEl)}偏忌`, `Ends in ${lastDigit} (${FS.elName(digEl)}, avoid)`));
      if (mh.verdict === "good") notes.push(T(`门牌卦「${mh.ben.label}」体用相生吉（按 ${hhmm}）`, `Number hexagram ${mh.ben.label} auspicious (${hhmm})`));
      else if (mh.verdict === "bad") notes.push(T(`门牌卦「${mh.ben.label}」体用受克偏凶（按 ${hhmm}）`, `Number hexagram ${mh.ben.label} challenging (${hhmm})`));
      else if (mh.verdict === "mixed") notes.push(T(`门牌卦「${mh.ben.label}」耗泄偏平（按 ${hhmm}）`, `Number hexagram ${mh.ben.label} draining/mixed (${hhmm})`));
      if (capped) notes.push(T(`⚠ 有重煞，按峦头优先封顶 ${SEV_CAP} 分（原 ${rawScore}）`, `⚠ Severe harm — capped at ${SEV_CAP} (was ${rawScore})`));
      for (const sh of shaItems) notes.push(`⚠ ${sh.title}`);

      return {
        ...item,
        isOdd: item.numInt % 2 === 1,
        faceTrue: +faceTrue.toFixed(1),
        mag: +mag.toFixed(1),
        lineInfo,
        ori,
        hasSha: shaItems.length > 0,
        severeCap: capped ? SEV_CAP : null,
        shaTitles: shaItems.map(x => x.title),
        digitBonus,
        digElName: FS.elName(digEl),
        mhVerdict: mh.verdict,
        mhName: mh.ben.label,
        mhTime: hhmm,
        score: totalScore,
        notes
      };
    });

    const summarizeSide = list => {
      if (!list.length) return null;
      const avg = Math.round(list.reduce((s, x) => s + x.score, 0) / list.length);
      const counts = new Map();
      for (const x of list) counts.set(x.ori.index, (counts.get(x.ori.index) || 0) + 1);
      const topOriIdx = [...counts.entries()].sort((a, b) => (b[1] - a[1]) || (prof.orientations[b[0]].score - prof.orientations[a[0]].score))[0][0];
      return { count: list.length, avgScore: avg, mainOri: prof.orientations[topOriIdx] };
    };
    const oddList = evaluated.filter(x => x.isOdd), evenList = evaluated.filter(x => !x.isOdd);
    const oddSummary = summarizeSide(oddList), evenSummary = summarizeSide(evenList);

    const ranked = [...evaluated].sort((a, b) => (b.score - a.score) || ((a.hasSha ? 1 : 0) - (b.hasSha ? 1 : 0)));
    const avoidList = evaluated.filter(x => x.hasSha).sort((a, b) => a.score - b.score).slice(0, 5);

    return {
      street: streetObj,
      totalCount: evaluated.length,
      truncated,
      otherCount,
      elevSkippedCount,
      solarNote: suburbScan.solarNote || climateNoteOf(suburbScan.centerLat),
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
