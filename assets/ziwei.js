// 紫微斗数模块（风水页面用：排十二宫命盘、十四主星、六吉六煞、禄存天马、红鸾天喜、生年四化（可选派别），以及「紫微阳宅」人宅方位合参）
// 放置位置：仓库里的 assets/ziwei.js（依赖 assets/calendar.js 的农历与干支）
//
// 全部在浏览器本地计算，出生资料不会发送到任何地方。
//   · 年份分界：紫微斗数传统按农历正月初一换年（八字按立春换年，页面上会注明两者区别）
//   · 闰月处理：按通行规则，闰月十五日及以前作本月论，十六日起作下月论
//   · 紫微阳宅合参：十二地支宫位对应罗盘八方（子=北，丑寅=东北，卯=东，辰巳=东南，午=南，未申=西南，酉=西，戌亥=西北），
//     重点看命宫、田宅宫（房产根基）、财帛宫、官禄宫、福德宫，以及禄存/化禄（财位）、文昌文曲/化科（读书文昌位）、化忌（避忌位）与住宅坐向及房间的配合。
(function () {
  "use strict";

  const en = () => !!(window.GEP && window.GEP.en);
  const T = (zh, eng) => (en() ? eng : zh);

  const STEMS = "甲乙丙丁戊己庚辛壬癸";
  const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
  const STEMS_PY = ["Jia", "Yi", "Bing", "Ding", "Wu", "Ji", "Geng", "Xin", "Ren", "Gui"];
  const BRANCHES_PY = ["Zi", "Chou", "Yin", "Mao", "Chen", "Si", "Wu", "Wei", "Shen", "You", "Xu", "Hai"];

  // 十二地支对应的八方序号（0=北, 1=东北, 2=东, 3=东南, 4=南, 5=西南, 6=西, 7=西北；和 assets/fengshui.js 的 DIR8 一致）
  const BRANCH_DIR8 = [0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7];

  // 十二人事宫（从命宫起逆时针排列）
  const PALACES = [
    ["ming",    "命宫", "Self (Ming)",       "先天性格与核心运势", "core temperament and overall fortune"],
    ["xiongdi", "兄弟", "Siblings",          "手足与现金流周转",   "siblings, peers and cash reserve"],
    ["fuqi",    "夫妻", "Spouse",            "婚姻感情与伴侣相处", "marriage and partnership"],
    ["zinv",    "子女", "Children",          "子女缘分与晚辈互动", "children and family vitality"],
    ["caibo",   "财帛", "Wealth",            "正偏财运与理财方式", "earning power and cash flow"],
    ["jie",     "疾厄", "Health",            "体质强弱与身心状态", "physical health and body"],
    ["qianyi",  "迁移", "Travel / Outward",  "外出发展与第一印象", "outward luck and environment"],
    ["jiaoyou", "交友", "Friends",           "人际助力与合作关系", "friends and social support"],
    ["guanlu",  "官禄", "Career",            "事业学业与工作状态", "career, study and work"],
    ["tianzhai","田宅", "Property (Home)",   "房产置业、家宅安稳与藏财", "housing, property and family harmony"],
    ["fude",    "福德", "Well-being",        "精神享受与内心安宁", "peace of mind and rest"],
    ["fumu",    "父母", "Parents",           "长辈缘分与文书契约", "elders, documents and contracts"]
  ];

  // 五行局（按命宫干支纳音）：[局数, 中文名, 英文名, 五行序号（0木 1火 2土 3金 4水，同 calendar.js）]
  const BUREAU_BY_SUM = {
    1: [3, "木三局", "Wood 3rd Bureau", 0],
    2: [4, "金四局", "Metal 4th Bureau", 3],
    3: [2, "水二局", "Water 2nd Bureau", 4],
    4: [6, "火六局", "Fire 6th Bureau", 1],
    5: [5, "土五局", "Earth 5th Bureau", 2]
  };
  function bureauOf(stem, branch) {
    const a = Math.floor(stem / 2) + 1;
    const c = (Math.floor(branch / 2) % 3) + 1;
    let sum = a + c;
    if (sum > 5) sum -= 5;
    const [num, zh, eng, el] = BUREAU_BY_SUM[sum];
    return { num, zh, en: eng, name: T(zh, eng), el };
  }

  // 安紫微星诀：农历日 day（1–30）、局数 ju（2/3/4/5/6）→ 地支序号（0=子 … 11=亥）
  function ziweiBranch(day, ju) {
    let steps;
    if (day % ju === 0) {
      steps = day / ju - 1;
    } else {
      const add = ju - (day % ju);
      const q = (day + add) / ju;
      steps = q - 1 + (add % 2 === 1 ? -add : add);
    }
    return ((2 + steps) % 12 + 12) % 12;
  }

  // 十四主星：[id, 中文, English, 简述中文, 简述英文]
  const MAJOR_INFO = {
    ziwei:   ["紫微", "Zi Wei (Emperor)",    "尊贵稳重、统御镇宅", "dignity, leadership and stability"],
    tianji:  ["天机", "Tian Ji (Advisor)",   "灵动善思、利读书策划", "wit, planning and study"],
    taiyang: ["太阳", "Tai Yang (Sun)",      "光明开朗、利名声男主", "brightness, reputation and yang energy"],
    wuqu:    ["武曲", "Wu Qu (Finance)",     "正财刚毅、利置业进财", "solid wealth, discipline and property"],
    tiantong:["天同", "Tian Tong (Harmony)", "福气安逸、利居家休养", "comfort, harmony and family ease"],
    lianzhen:["廉贞", "Lian Zhen (Upright)", "敏锐守规、忌煞冲动火", "precision; avoid clutter and electrical/fire clutter"],
    tianfu:  ["天府", "Tian Fu (Treasury)",  "财库稳厚、最利置业守财", "treasury star — excellent for property and savings"],
    taiyin:  ["太阴", "Tai Yin (Moon)",      "田宅财星、利置业女主安宁", "the property & calm wealth star — great for homes"],
    tanlang: ["贪狼", "Tan Lang (Desire)",   "人缘才艺、社交活跃", "social charm, vitality and growth"],
    jumen:   ["巨门", "Ju Men (Gate)",       "研究口才、化忌防口舌暗湿", "research & speech; keep bright and ventilated"],
    tianxiang:["天相","Tian Xiang (Seal)",   "印星稳妥、邻里和睦", "balance, order and helpful neighbours"],
    tianliang:["天梁","Tian Liang (Canopy)", "荫庇长寿、利长辈康宁", "protection, longevity and elder care"],
    qisha:   ["七杀", "Qi Sha (General)",    "果断魄力、宜开阔忌压迫", "decisive drive; prefers open space"],
    pojun:   ["破军", "Po Jun (Pioneer)",    "除旧布新、买二手翻新反吉", "renovation & renewal — good if remodelling"]
  };

  // 十四主星在十二地支（子..亥）的庙旺利陷：M=庙 W=旺 D=得 L=利 P=平 X=陷（中州/全书通行表）
  const BRIGHTNESS = {
    ziwei:    ["P","M","M","W","D","W","M","M","W","W","D","W"],
    tianji:   ["M","X","D","W","L","P","M","X","D","W","L","P"],
    taiyang:  ["X","X","W","M","W","W","M","D","D","P","X","X"],
    wuqu:     ["W","M","D","L","M","P","W","M","D","L","M","P"],
    tiantong: ["W","X","L","P","P","M","X","X","W","P","P","M"],
    lianzhen: ["P","L","M","P","L","X","P","L","M","P","L","X"],
    tianfu:   ["M","M","M","D","M","D","W","M","D","W","M","D"],
    taiyin:   ["M","M","P","X","X","X","X","P","L","W","W","M"],
    tanlang:  ["W","M","P","L","M","X","W","M","P","L","M","X"],
    jumen:    ["W","P","M","M","X","P","W","X","M","M","W","W"],
    tianxiang:["M","M","M","X","D","D","W","D","M","X","D","D"],
    tianliang:["M","W","M","M","W","X","M","W","X","D","W","X"],
    qisha:    ["W","M","M","W","D","P","W","M","M","W","M","P"],
    pojun:    ["M","W","D","X","W","P","M","W","D","X","W","P"]
  };
  const BRIGHT_LABEL = {
    M: ["庙", "Miao (peak)"], W: ["旺", "Wang (strong)"], D: ["得", "De (good)"],
    L: ["利", "Li (fair)"], P: ["平", "Ping (neutral)"], X: ["陷", "Xian (weak)"]
  };

  // 辅佐吉星与煞星说明
  const MINOR_INFO = {
    wenchang: ["文昌", "Wen Chang", "good", "读书考试、文书学业"],
    wenqu:    ["文曲", "Wen Qu",    "good", "才艺灵思、口才学习"],
    zuofu:    ["左辅", "Zuo Fu",    "good", "助力稳健、贵人帮扶"],
    youbi:    ["右弼", "You Bi",    "good", "人际圆融、左右逢源"],
    tiankui:  ["天魁", "Tian Kui",  "good", "阳贵人、长辈提拔"],
    tianyue:  ["天钺", "Tian Yue",  "good", "阴贵人、暗中助力"],
    lucun:    ["禄存", "Lu Cun",    "good", "正财禄库、稳健积蓄"],
    tianma:   ["天马", "Tian Ma",   "info", "走动迁徙、远方机遇"],
    qingyang: ["擎羊", "Qing Yang", "warn", "刚烈碰撞、忌尖角动土"],
    tuoluo:   ["陀罗", "Tuo Luo",   "warn", "拖延纠缠、忌杂乱潮暗"],
    huoxing:  ["火星", "Huo Xing",  "warn", "突发火气、注意炉灶电器"],
    lingxing: ["铃星", "Ling Xing", "warn", "暗火焦躁、宜安静收纳"],
    // 六煞的另外两颗（擎羊、陀罗、火星、铃星、地空、地劫）：亥宫起子时，地劫顺数、地空逆数到生时
    dikong:   ["地空", "Di Kong",   "warn", "想法落空、忌投机冒进"],
    dijie:    ["地劫", "Di Jie",    "warn", "破耗劫财、守成为上"],
    // 桃花喜庆星：红鸾卯宫起子年逆数到生年，天喜在红鸾对宫
    hongluan: ["红鸾", "Hong Luan", "good", "婚恋喜庆、人缘桃花"],
    tianxi:   ["天喜", "Tian Xi",   "good", "喜事添丁、心情愉快"]
  };

  // 十干四化：[化禄, 化权, 化科, 化忌]（三合派 / 通行本，默认）
  const SIHUA = [
    ["lianzhen", "pojun",    "wuqu",     "taiyang"],   // 甲
    ["tianji",   "tianliang","ziwei",    "taiyin"],    // 乙
    ["tiantong", "tianji",   "wenchang", "lianzhen"],  // 丙
    ["taiyin",   "tiantong", "tianji",   "jumen"],     // 丁
    ["tanlang",  "taiyin",   "youbi",    "tianji"],    // 戊
    ["wuqu",     "tanlang",  "tianliang","wenqu"],     // 己
    ["taiyang",  "wuqu",     "taiyin",   "tiantong"],  // 庚
    ["jumen",    "taiyang",  "wenqu",    "wenchang"],  // 辛
    ["tianliang","ziwei",    "zuofu",    "wuqu"],      // 壬
    ["pojun",    "jumen",    "taiyin",   "tanlang"]    // 癸
  ];
  // 各派四化表（只有戊、庚、壬三干有分歧；派名和对应的表按本站的选项，各书归属说法不一）：
  //   sanhe     默认（上面的 SIHUA）：戊贪阴弼机、庚阳武阴同、壬梁紫左武
  //   zhongzhou 戊贪阴阳机（太阳化科）、庚阳武府同（天府化科）、壬梁紫府武（天府化科）
  //   quanshu   庚阳武同阴（天同化科、太阴化忌）
  const withRows = rows => SIHUA.map((r, i) => (rows[i] ? rows[i].slice() : r.slice()));
  const SIHUA_SCHOOLS = {
    sanhe: SIHUA,
    zhongzhou: withRows({ 4: ["tanlang", "taiyin", "taiyang", "tianji"], 6: ["taiyang", "wuqu", "tianfu", "tiantong"], 8: ["tianliang", "ziwei", "tianfu", "wuqu"] }),
    quanshu: withRows({ 6: ["taiyang", "wuqu", "tiantong", "taiyin"] })
  };
  const SIHUA_SCHOOL_NAMES = { sanhe: ["三合派（通行）", "San He (common)"], zhongzhou: ["中州派", "Zhong Zhou"], quanshu: ["全书派", "Quan Shu"] };
  const HUA_NAMES = [
    ["lu",   "禄", "Lu (prosperity)"],
    ["quan", "权", "Quan (authority)"],
    ["ke",   "科", "Ke (fame/study)"],
    ["ji",   "忌", "Ji (friction)"]
  ];

  // 禄存、魁钺、天马、火铃查表
  const LUCUN_BRANCH = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
  const KUI_YUE = [
    [1, 7], [0, 8], [11, 9], [11, 9], [1, 7],
    [0, 8], [1, 7], [6, 2],  [3, 5],  [3, 5]
  ];
  const TIANMA_BY_MOD4 = [2, 11, 8, 5];   // 申子辰->寅(2), 巳酉丑->亥(11), 寅午戌->申(8), 亥卯未->巳(5)
  const HUO_LING_START = [
    [2, 10], // 申子辰：火寅、铃戌
    [3, 10], // 巳酉丑：火卯、铃戌
    [1, 3],  // 寅午戌：火丑、铃卯
    [9, 10]  // 亥卯未：火酉、铃戌
  ];

  const mod12 = n => ((n % 12) + 12) % 12;

  // 排紫微命盘：输入 { lunar: { year, month, day, leap }, hourBranch（0..11）, gender（"M" | "F" | ""）, southFlipMonth（布尔，可选）,
  //   sihuaSchool（"sanhe" 默认 / "zhongzhou" / "quanshu"，见 SIHUA_SCHOOLS）, tz（算虚岁用的时区，可选）, nowLunarYear（直接指定今年的农历年，可选） }
  function computeChart(args) {
    const { lunar, hourBranch, gender = "", southFlipMonth = false, currentYear = new Date().getFullYear(),
            sihuaSchool = "sanhe", tz: timeZone = null, nowLunarYear: nowLY = null } = args || {};
    if (!lunar || hourBranch == null || hourBranch < 0) return null;
    const school = Object.prototype.hasOwnProperty.call(SIHUA_SCHOOLS, sihuaSchool) ? sihuaSchool : "sanhe";
    // 闰月：15 日及以前按本月，16 日起按下月（超过 12 则进 1）
    const baseEffMonth = lunar.leap && lunar.day > 15 ? (lunar.month % 12) + 1 : lunar.month;
    let effMonth = baseEffMonth;
    if (southFlipMonth) effMonth = ((effMonth - 1 + 6) % 12) + 1;

    const yStem = (((lunar.year - 4) % 10) + 10) % 10;
    const yBranch = (((lunar.year - 4) % 12) + 12) % 12;

    // 命宫与身宫地支
    const mingBranch = mod12(2 + (effMonth - 1) - hourBranch);
    const shenBranch = mod12(2 + (effMonth - 1) + hourBranch);

    // 十二地支宫干（五虎遁：寅宫起正月）
    const yinStem = ((yStem % 5) * 2 + 2) % 10;
    const stemAt = b => (yinStem + mod12(b - 2)) % 10;

    // 五行局（按命宫干支纳音）
    const bureau = bureauOf(stemAt(mingBranch), mingBranch);

    // 十四主星落宫
    const zw = ziweiBranch(Math.min(30, Math.max(1, lunar.day)), bureau.num);
    const tf = mod12(4 - zw);
    const majorPos = {
      ziwei: zw,
      tianji: mod12(zw - 1),
      taiyang: mod12(zw - 3),
      wuqu: mod12(zw - 4),
      tiantong: mod12(zw - 5),
      lianzhen: mod12(zw - 8),
      tianfu: tf,
      taiyin: mod12(tf + 1),
      tanlang: mod12(tf + 2),
      jumen: mod12(tf + 3),
      tianxiang: mod12(tf + 4),
      tianliang: mod12(tf + 5),
      qisha: mod12(tf + 6),
      pojun: mod12(tf + 10)
    };

    // 辅佐、六煞、红鸾天喜落宫
    const lucun = LUCUN_BRANCH[yStem];
    const [kui, yue] = KUI_YUE[yStem];
    const [huo0, ling0] = HUO_LING_START[yBranch % 4];
    const minorPos = {
      wenchang: mod12(10 - hourBranch),
      wenqu: mod12(4 + hourBranch),
      zuofu: mod12(4 + effMonth - 1),
      youbi: mod12(10 - (effMonth - 1)),
      tiankui: kui,
      tianyue: yue,
      lucun,
      tianma: TIANMA_BY_MOD4[yBranch % 4],
      qingyang: mod12(lucun + 1),
      tuoluo: mod12(lucun - 1),
      huoxing: mod12(huo0 + hourBranch),
      lingxing: mod12(ling0 + hourBranch),
      dikong: mod12(11 - hourBranch),
      dijie: mod12(11 + hourBranch),
      hongluan: mod12(3 - yBranch),
      tianxi: mod12(9 - yBranch)
    };

    // 生年四化（按选的派别；默认三合派，和以前一样）
    const huaIds = SIHUA_SCHOOLS[school][yStem];   // [禄, 权, 科, 忌] 对应的星 id
    const starHua = {};
    huaIds.forEach((sid, idx) => { starHua[sid] = HUA_NAMES[idx]; });

    // 顺逆大限（阳男阴女顺行，阴男阳女逆行）
    const yangYear = yStem % 2 === 0;
    const forward = gender === "M" ? yangYear : gender === "F" ? !yangYear : true;
    // 虚岁按农历年算（春节前还是上一个农历年）；没有 calendar.js 时退回用公历年。
    // 传了 tz：按那个时区的“今天”算（春节前后跨时区不会差一天）；传了 nowLunarYear：直接用
    let nowLunarYear = currentYear;
    if (Number.isFinite(nowLY)) nowLunarYear = nowLY;
    else if (window.GEPCal && (args || {}).currentYear == null) {
      let y = null, m = null, dd = null;
      if (timeZone && window.GEPCal.tzOffsetMin) {
        try {
          const now = Date.now(), z = new Date(now + window.GEPCal.tzOffsetMin(timeZone, now) * 60000);
          y = z.getUTCFullYear(); m = z.getUTCMonth() + 1; dd = z.getUTCDate();
        } catch (e) { y = null; }
      }
      if (y == null) { const d = new Date(); y = d.getFullYear(); m = d.getMonth() + 1; dd = d.getDate(); }
      nowLunarYear = window.GEPCal.lunarFromDate(y, m, dd).year;
    }
    const nominalAge = Math.max(1, nowLunarYear - lunar.year + 1);   // 虚岁
    // 闰月出生：各派分法不同（本站按十五日及以前算本月、十六日起算下月），给页面提示用
    const leapSplit = lunar.leap ? { month: lunar.month, day: lunar.day, splitUsed: lunar.day > 15 ? "next" : "current", effMonth: baseEffMonth,
      note: T(`闰${lunar.month}月${lunar.day}日出生：本站按“十五日及以前算本月、十六日起算下月”排，这次算作${lunar.day > 15 ? "下个月" : "本月"}（${baseEffMonth} 月）；也有派别整个闰月都算本月或都算下月，命宫、身宫可能不同。`,
              `Born on day ${lunar.day} of leap month ${lunar.month}: this site counts days 1–15 as that month and day 16 on as the next, so it uses month ${baseEffMonth}${lunar.day > 15 ? " (the next month)" : ""}; some schools treat the whole leap month as one or the other, which can move the Ming and Body palaces.`) } : null;

    // 组装 12 个地支宫位（下标 0=子 … 11=亥）
    const cells = Array.from({ length: 12 }, (_, b) => {
      const pIdx = mod12(mingBranch - b);   // 逆时针第几宫
      const [pid, pZh, pEn, pDescZh, pDescEn] = PALACES[pIdx];
      const dStep = forward ? mod12(b - mingBranch) : mod12(mingBranch - b);
      const daxian = [bureau.num + dStep * 10, bureau.num + dStep * 10 + 9];
      const majors = Object.entries(majorPos).filter(([, pb]) => pb === b).map(([id]) => {
        const info = MAJOR_INFO[id], br = BRIGHTNESS[id][b], h = starHua[id] || null;
        return {
          id, zh: info[0], en: info[1], name: T(info[0], info[1]),
          gist: T(info[2], info[3]), bright: br, brightText: T(BRIGHT_LABEL[br][0], BRIGHT_LABEL[br][1]),
          hua: h ? { key: h[0], zh: h[1], en: h[2], text: T("化" + h[1], h[2]) } : null
        };
      });
      const minors = Object.entries(minorPos).filter(([id, pb]) => pb === b && MINOR_INFO[id]).map(([id]) => {
        const info = MINOR_INFO[id], h = starHua[id] || null;
        return {
          id, zh: info[0], en: info[1], name: T(info[0], info[1]), kind: info[2],
          hua: h ? { key: h[0], zh: h[1], en: h[2], text: T("化" + h[1], h[2]) } : null
        };
      });
      const st = stemAt(b);
      return {
        branch: b, branchZh: BRANCHES[b], branchPy: BRANCHES_PY[b],
        stem: st, stemZh: STEMS[st], stemPy: STEMS_PY[st],
        gz: STEMS[st] + BRANCHES[b],
        dir8: BRANCH_DIR8[b],
        palaceIndex: pIdx, palaceId: pid, palaceZh: pZh, palaceEn: pEn, palaceName: T(pZh, pEn),
        palaceDesc: T(pDescZh, pDescEn),
        isMing: b === mingBranch, isShen: b === shenBranch,
        daxian, inDaxian: gender ? (nominalAge >= daxian[0] && nominalAge <= daxian[1]) : false,
        majors, minors
      };
    });

    const byPalace = Object.fromEntries(cells.map(c => [c.palaceId, c]));
    // 某宫无主星时借对宫主星参看
    const effectiveMajors = cell => cell.majors.length ? { list: cell.majors, borrowed: false }
                                                       : { list: cells[mod12(cell.branch + 6)].majors, borrowed: true };

    // 四化落在哪一宫、哪个八方
    const huaWhere = {};
    HUA_NAMES.forEach(([key], idx) => {
      const sid = huaIds[idx];
      const b = majorPos[sid] != null ? majorPos[sid] : minorPos[sid];
      const info = MAJOR_INFO[sid] || MINOR_INFO[sid] || [sid, sid];
      huaWhere[key] = { starId: sid, starName: T(info[0], info[1]), branch: b, cell: cells[b], dir8: BRANCH_DIR8[b] };
    });

    // 田宅宫与命宫概要解读（给非专业人士看懂的白话 + 专业星曜依据）
    const tz = byPalace.tianzhai, mg = byPalace.ming;
    const tzMaj = effectiveMajors(tz), mgMaj = effectiveMajors(mg);
    const propertyStars = ["taiyin", "tianfu", "wuqu", "tiantong", "ziwei", "tianliang", "tianxiang"];
    const tzGoodMaj = tzMaj.list.filter(s => propertyStars.includes(s.id) && s.bright !== "X");
    const tzHasLu = tz.majors.some(s => s.hua && s.hua.key === "lu") || tz.minors.some(s => s.id === "lucun" || (s.hua && s.hua.key === "lu"));
    const tzHasJi = tz.majors.some(s => s.hua && s.hua.key === "ji") || tz.minors.some(s => s.hua && s.hua.key === "ji");
    const tzSha = tz.minors.filter(s => s.kind === "warn");

    let tianzhaiSummary;
    if (tzGoodMaj.length && !tzHasJi) {
      // 吉星坐守但同宫有两颗以上煞星：仍说根基稳，但要加一句提醒（不然和下面"见煞要留意"的说法互相矛盾）
      const shaNote = tzSha.length >= 2;
      tianzhaiSummary = T(
        `田宅宫在${tz.branchZh}宫（${tzMaj.borrowed ? "借对宫" : ""}${tzMaj.list.map(s => s.zh).join("、")}坐守${tzHasLu ? "，且见禄星" : ""}）：置业根基稳，适合长期持有、居家聚财${shaNote ? `；但同宫见${tzSha.map(s => s.zh).join("、")}，买房入住时多核对房屋状况和产权` : ""}。`,
        `Property palace in ${tz.branchPy} (${tzMaj.borrowed ? "borrowing " : ""}${tzMaj.list.map(s => s.en).join(", ")}${tzHasLu ? ", with prosperity star" : ""}): steady property luck, good for long-term living and building equity${shaNote ? "; with active sha stars here too, check the building and title carefully" : ""}.`
      );
    } else if (tzHasJi || tzSha.length >= 2) {
      tianzhaiSummary = T(
        `田宅宫在${tz.branchZh}宫（见${tzHasJi ? "生年化忌" : ""}${tzHasJi && tzSha.length ? "、" : ""}${tzSha.map(s => s.zh).join("、")}）：买房和入住时多留意水管电路、采光通风与产权细节，保持家中整洁明亮即可化解。`,
        `Property palace in ${tz.branchPy} (with ${tzHasJi ? "the friction transformation" : "active sha stars"}): check plumbing, wiring, drainage and title details carefully, and keep the home bright and uncluttered.`
      );
    } else if (tzMaj.list.some(s => s.id === "pojun")) {
      tianzhaiSummary = T(
        `田宅宫在${tz.branchZh}宫（破军坐守）：属“先整修后安居”之象，买二手房翻新改造或重新布置后住进去反而更顺。`,
        `Property palace in ${tz.branchPy} (Po Jun): 'renovate first, settle well after' — established homes that you refresh or remodel suit you well.`
      );
    } else {
      const names = tzMaj.list.map(s => T(s.zh, s.en)).join(T("、", ", "));
      tianzhaiSummary = T(
        `田宅宫在${tz.branchZh}宫（${tzMaj.borrowed ? "本宫无主星，借对宫" : ""}${names}）：家宅气场平稳，重在挑选采光周正、周边安静的户型。`,
        `Property palace in ${tz.branchPy} (${tzMaj.borrowed ? "borrowing " : ""}${names}): balanced home luck — focus on a bright, regular layout and quiet surroundings.`
      );
    }
    // 地空、地劫在田宅宫：置业忌投机、借贷过度（补在上面那句后面）
    const tzKongJie = tzSha.filter(s => s.id === "dikong" || s.id === "dijie");
    if (tzKongJie.length) {
      tianzhaiSummary += T(`另见${tzKongJie.map(s => s.zh).join("、")}：买房量力而行，不炒房、不过度借贷。`,
                           ` ${tzKongJie.map(s => s.en).join(" and ")} here too: buy within your means — avoid speculation and over-borrowing.`);
    }

    // 个人紫微吉方、文昌方、财位、避忌方（按八方序号 0..7，未镜像的本盘地支方向）
    const dirMap = flip => d => (flip ? (12 - d) % 8 : d);
    // 以前 favDirs 把 8 个宫 / 星合在一起，常常 8 个方位占 6–7 个，等于没有分别。现在分两层：
    //   coreFavDirs（= favDirs）：命宫、田宅、财帛、化禄、禄存 —— 真正的“紫微吉方”
    //   helperDirs：福德、天魁、天钺 —— 辅助（贵人、安宁），分数低一档
    //   dirScores：8 个方位各自的分数（命 / 田宅 / 财帛 / 化禄 1 分，禄存 0.8，福德 / 魁 / 钺 0.4，文昌位 0.3，化忌 −1.5），给页面细分显示
    //   neutralDirs：上面都不沾、也不是化忌的方位
    function dirsFor(flip = false) {
      const map = dirMap(flip);
      const uniq = list => [...new Set(list.filter(d => d != null).map(map))];
      const coreFavDirs = uniq([mg.dir8, tz.dir8, byPalace.caibo.dir8, huaWhere.lu.dir8, BRANCH_DIR8[lucun]]);
      const helperDirs = uniq([byPalace.fude.dir8, BRANCH_DIR8[kui], BRANCH_DIR8[yue]]);
      const favDirs = coreFavDirs.slice();
      // 文昌、文曲本身化忌（辛年文昌忌、己年文曲忌）时，它的方位不当读书位用
      const studyDirs = uniq([
        starHua.wenchang && starHua.wenchang[0] === "ji" ? null : BRANCH_DIR8[minorPos.wenchang],
        starHua.wenqu && starHua.wenqu[0] === "ji" ? null : BRANCH_DIR8[minorPos.wenqu],
        huaWhere.ke.dir8
      ]);
      const wealthDirs = uniq([byPalace.caibo.dir8, tz.dir8, huaWhere.lu.dir8, BRANCH_DIR8[lucun]]);
      const jiDir = map(huaWhere.ji.dir8);
      // 同一个方位既是财禄 / 吉方又是化忌方（两个地支合成一个方位，常有这种情况）：标出来，读的时候算"吉凶参半"
      const mixedDirs = [...new Set([...favDirs, ...wealthDirs, ...studyDirs, ...helperDirs])].filter(d => d === jiDir);
      // 每个方位的分数（同一个方位有几个来源就累加；方位按 flip 换算后再加）
      const dirScores = [0, 0, 0, 0, 0, 0, 0, 0];
      const addScore = (d8, v) => { if (d8 != null) dirScores[map(d8)] += v; };
      [mg.dir8, tz.dir8, byPalace.caibo.dir8, huaWhere.lu.dir8].forEach(d8 => addScore(d8, 1));
      addScore(BRANCH_DIR8[lucun], 0.8);
      [byPalace.fude.dir8, BRANCH_DIR8[kui], BRANCH_DIR8[yue]].forEach(d8 => addScore(d8, 0.4));
      studyDirs.forEach(d => { dirScores[d] += 0.3; });   // studyDirs 已经换算过方位
      dirScores[jiDir] -= 1.5;
      for (let i = 0; i < 8; i++) dirScores[i] = Math.round(dirScores[i] * 10) / 10;
      const neutralDirs = [0, 1, 2, 3, 4, 5, 6, 7].filter(d => d !== jiDir && !coreFavDirs.includes(d) && !helperDirs.includes(d) && !studyDirs.includes(d));
      return { favDirs, coreFavDirs, helperDirs, studyDirs, wealthDirs, avoidDirs: [jiDir], jiDir, mixedDirs, neutralDirs, dirScores };
    }

    return {
      lunarYear: lunar.year, effMonth, lunarDay: lunar.day, hourBranch, gender, southFlipMonth,
      sihuaSchool: school, sihuaSchoolName: T(SIHUA_SCHOOL_NAMES[school][0], SIHUA_SCHOOL_NAMES[school][1]),
      leapSplit, nominalAge, nowLunarYear,
      yearGz: STEMS[yStem] + BRANCHES[yBranch],
      // 英文页的写法：拼音 + 汉字（和八字盘一样，例如 Ji-Hai 己亥）
      yearGzEn: window.GEPCal ? `${window.GEPCal.STEMS_PY[yStem]}-${window.GEPCal.BRANCHES_PY[yBranch]} ${STEMS[yStem]}${BRANCHES[yBranch]}` : STEMS[yStem] + BRANCHES[yBranch],
      bureau, mingBranch, shenBranch, cells, byPalace, effectiveMajors,
      majorPos, minorPos, huaWhere, tianzhaiSummary,
      mingSummary: T(
        `命宫在${mg.branchZh}（${mgMaj.borrowed ? "借" : ""}${mgMaj.list.map(s => s.zh).join("、")}），身宫在${cells[shenBranch].branchZh}（${cells[shenBranch].palaceZh}），${bureau.zh}`,
        `Ming in ${mg.branchPy} (${mgMaj.borrowed ? "borrowing " : ""}${mgMaj.list.map(s => s.en).join(", ")}), Body in ${cells[shenBranch].branchPy} (${cells[shenBranch].palaceEn}), ${bureau.en}`
      ),
      dirsStd: dirsFor(false),
      dirsFlip: dirsFor(true)
    };
  }

  // 评估某一个人的紫微盘与当前房屋坐向的配合（返回 { pts, notes, level }）
  // faceDir / sitDir 是实际方位序号 0..7；flip = 是否按南半球南北对调读方位
  function matchHouse(zw, { faceDir, sitDir, flip = false }) {
    if (!zw) return { pts: 0, notes: [] };
    const d = flip ? zw.dirsFlip : zw.dirsStd;
    const notes = [];
    let pts = 0;
    const DIR_ZH = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
    const DIR_EN = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
    const dName = i => T(DIR_ZH[i], DIR_EN[i]);

    const jiStar = zw.huaWhere.ji.starName;
    // 先看核心吉方（coreFavDirs = favDirs），再看辅助方（福德、魁钺）；都不沾的方位算中性
    const core = d.coreFavDirs || d.favDirs, helper = d.helperDirs || [];
    const faceGood = d.wealthDirs.includes(faceDir) ? "wealth" : core.includes(faceDir) ? "fav" : helper.includes(faceDir) ? "helper" : null;
    const GOOD_ZH = { wealth: "财禄 / 田宅", fav: "命宫吉", helper: "福德贵人" }, GOOD_EN = { wealth: "wealth/property", fav: "supportive", helper: "helper (well-being / patrons)" };
    if (faceGood && d.jiDir === faceDir) {
      // 禄忌同方：吉方和化忌方是同一个方位，不能同时说"正好引动财禄"又说"落在化忌方"，合成一条"吉凶参半"
      notes.push({ level: "info", pts: 0, text: T(`向首朝${dName(faceDir)}：既是紫微${GOOD_ZH[faceGood]}方，也是生年化忌方（${jiStar}化忌），吉凶参半；入户玄关保持整洁明亮`,
        `Facing ${dName(faceDir)} is both a Zi Wei ${GOOD_EN[faceGood]} sector and your Hua Ji sector (${jiStar}) — mixed; keep the entrance bright and tidy`) });
    } else if (faceGood === "wealth") {
      pts += 3;
      notes.push({ level: "good", pts: 3, text: T(`向首朝${dName(faceDir)}，正好引动紫微财禄/田宅吉位，利进财置业`, `Facing ${dName(faceDir)} activates your Zi Wei wealth/property sector`) });
    } else if (faceGood === "fav") {
      pts += 2;
      notes.push({ level: "good", pts: 2, text: T(`向首朝${dName(faceDir)}，合紫微命宫吉方，出入顺遂`, `Facing ${dName(faceDir)} aligns with your Zi Wei supportive sector`) });
    } else if (faceGood === "helper") {
      pts += 1;
      notes.push({ level: "good", pts: 1, text: T(`向首朝${dName(faceDir)}，是紫微福德 / 贵人辅助方，小吉`, `Facing ${dName(faceDir)} is a Zi Wei helper sector (well-being / patrons) — mildly good`) });
    } else if (d.jiDir === faceDir) {
      pts -= 3;
      notes.push({ level: "warn", pts: -3, text: T(`向首朝${dName(faceDir)}落在生年化忌方（${jiStar}化忌）：入户玄关宜保持整洁明亮、少堆杂物`, `Facing ${dName(faceDir)} sits in your Hua Ji sector (${jiStar}): keep the entrance bright and clutter-free`) });
    }
    const tzDir = flip ? (12 - zw.byPalace.tianzhai.dir8) % 8 : zw.byPalace.tianzhai.dir8;
    const mgDir = flip ? (12 - zw.byPalace.ming.dir8) % 8 : zw.byPalace.ming.dir8;
    if ((sitDir === tzDir || sitDir === mgDir) && d.jiDir === sitDir) {
      notes.push({ level: "info", pts: 0, text: T(`坐山在${dName(sitDir)}：与紫微${sitDir === tzDir ? "田宅宫" : "命宫"}同方位，但也是生年化忌方（${jiStar}化忌），吉凶参半；后方宜安静稳固`,
        `Sitting ${dName(sitDir)} matches your Zi Wei ${sitDir === tzDir ? "Property" : "Ming"} palace but is also your Hua Ji sector (${jiStar}) — mixed; keep the back quiet and solid`) });
    } else if (sitDir === tzDir || sitDir === mgDir) {
      pts += 2;
      notes.push({ level: "good", pts: 2, text: T(`坐山在${dName(sitDir)}，与紫微${sitDir === tzDir ? "田宅宫" : "命宫"}同气，坐得稳、睡眠安宁`, `Sitting ${dName(sitDir)} matches your Zi Wei ${sitDir === tzDir ? "Property" : "Ming"} palace — restful and grounding`) });
    } else if (d.jiDir === sitDir) {
      pts -= 2;
      notes.push({ level: "info", pts: -2, text: T(`坐山在${dName(sitDir)}逢生年化忌位：后方靠山/后院宜安静稳固`, `Sitting ${dName(sitDir)} meets your Hua Ji sector — keep the back of the home quiet and tidy`) });
    }
    if (!notes.length) {
      notes.push({ level: "info", pts: 0, text: T(`紫微命盘与房屋坐向平稳中性，重点按下方“分房建议”挑选适合你的卧室/书房方位`, `Neutral Zi Wei alignment with the main axis — pick your bedroom/study using the direction guide below`) });
    }
    return { pts: Math.max(-4, Math.min(4, pts)), notes };
  }

  window.GEPZiwei = {
    PALACES, MAJOR_INFO, MINOR_INFO, BRIGHT_LABEL, BRANCH_DIR8, SIHUA, SIHUA_SCHOOLS, SIHUA_SCHOOL_NAMES, HUA_NAMES,
    bureauOf, ziweiBranch, computeChart, matchHouse
  };
})();
