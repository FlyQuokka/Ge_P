// 个人命理和运势（命理页用）：排盘汇总、大运、年 / 月 / 日运势（八字、紫微斗数、七政四余、西洋占星四种方法分开算，再对照）、
// 八宅命卦、个人有利方位、流年方位宜忌、择日（搬家、签约）、和找房页候选房源的人宅配合。
// 放置位置：仓库里的 assets/fortune.js（依赖 calendar.js、ziwei.js、astro.js、birth.js、fengshui.js）
//
// 打分说明：每种方法按它自己的传统说法给每个话题（整体、事业、财运、感情、健康、家宅）打一个 −2 到 +2 的分，
// 只用来分"有利 / 平 / 要注意"三档；四种方法说法一致的地方比较可信，说法相反的地方页面上会标"说法不一"，不会硬凑成一个结论。
(function () {
  "use strict";
  const CAL = window.GEPCal, ZW = window.GEPZiwei, AS = window.GEPAstro, FS = window.FengShui, BIRTH = window.GEPBirth;
  const T = (zh, en) => (window.T ? window.T(zh, en) : zh);
  const mod = (n, m) => ((n % m) + m) % m;
  const clamp = v => Math.max(-2, Math.min(2, v));
  const DAY = 86400000;
  const sgn = v => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1);

  const TOPICS = ["overall", "career", "wealth", "love", "health", "home"];
  const TOPIC_NAMES = { overall: ["整体", "Overall"], career: ["事业", "Career"], wealth: ["财运", "Money"], love: ["感情", "Love"],
                        health: ["健康", "Health"], home: ["家宅置业", "Home & property"] };
  const topicName = k => T(...TOPIC_NAMES[k]);
  const SYSTEMS = ["bazi", "ziwei", "qizheng", "west"];
  const SYSTEM_NAMES = { bazi: ["八字", "BaZi"], ziwei: ["紫微斗数", "Zi Wei"], qizheng: ["七政四余", "Seven Governors"], west: ["西洋占星", "Western"] };
  const sysName = k => T(...SYSTEM_NAMES[k]);
  const DIR_ZH = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"], DIR_EN = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const dirName = d => T(DIR_ZH[d], DIR_EN[d]);
  const mirror = d => (12 - d) % 8;   // 南北对调：北↔南、东北↔东南、西北↔西南，东西不变
  const DIR_EL = [4, 2, 0, 0, 1, 2, 3, 3];   // 八方的五行：北水、东北土、东木、东南木、南火、西南土、西金、西北金
  const BRANCH_DIR8 = [0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7];

  // ---------- 干支关系 ----------
  const chong = (a, b) => mod(a - b, 12) === 6;
  const he6 = (a, b) => (a + b) % 12 === 1;
  const hai = (a, b) => (a + b) % 12 === 7;
  const sanhe = (a, b) => a !== b && a % 4 === b % 4;
  function xing(a, b) {
    if (a === b) return [4, 6, 9, 11].includes(a);   // 辰午酉亥自刑
    const g1 = [2, 5, 8], g2 = [1, 10, 7];
    return (g1.includes(a) && g1.includes(b)) || (g2.includes(a) && g2.includes(b)) || (a === 0 && b === 3) || (a === 3 && b === 0);
  }
  const stemClash = (a, b) => Math.abs(a - b) === 6;
  const TAOHUA = [9, 6, 3, 0];   // 申子辰见酉、巳酉丑见午、寅午戌见卯、亥卯未见子（按地支 % 4 分组）
  const YIMA = [2, 11, 8, 5];    // 申子辰马在寅、巳酉丑马在亥、寅午戌马在申、亥卯未马在巳
  const SANSHA = [4, 2, 0, 6];   // 申子辰年三煞在南、巳酉丑年在东、寅午戌年在北、亥卯未年在西

  // ---------- 八宅命卦 ----------
  // 每个命卦的八个方位：生气、天医、延年、伏位（吉），祸害、六煞、五鬼、绝命（凶）
  const KUA_DIRS = { 1: [3, 2, 4, 0, 6, 7, 1, 5], 2: [1, 6, 7, 5, 2, 4, 3, 0], 3: [4, 0, 3, 2, 5, 1, 7, 6], 4: [0, 4, 2, 3, 7, 6, 5, 1],
                     6: [6, 1, 5, 7, 3, 0, 2, 4], 7: [7, 5, 1, 6, 0, 3, 4, 2], 8: [5, 7, 6, 1, 4, 2, 0, 3], 9: [2, 3, 0, 4, 1, 5, 6, 7] };
  const KUA_ROLE = [["生气", "Sheng Qi (vitality)", 1.5, "good"], ["天医", "Tian Yi (health)", 1.2, "good"], ["延年", "Yan Nian (harmony)", 1.2, "good"], ["伏位", "Fu Wei (stability)", 0.6, "good"],
                    ["祸害", "Huo Hai (mishaps)", -0.6, "bad"], ["六煞", "Liu Sha (six killings)", -0.8, "bad"], ["五鬼", "Wu Gui (five ghosts)", -1.1, "bad"], ["绝命", "Jue Ming (total loss)", -1.5, "bad"]];
  const KUA_NAME = { 1: ["坎", "Kan"], 2: ["坤", "Kun"], 3: ["震", "Zhen"], 4: ["巽", "Xun"], 6: ["乾", "Qian"], 7: ["兑", "Dui"], 8: ["艮", "Gen"], 9: ["离", "Li"] };
  const EAST_DIRS = [0, 2, 3, 4];   // 东四宅：坐北、东、东南、南
  function kuaOf(year, gender) {
    if (!gender) return null;
    let k = gender === "M" ? mod(2 - year, 9) : mod(year - 5, 9);
    if (k === 0) k = 9;
    if (k === 5) k = gender === "M" ? 2 : 8;
    const group = [1, 3, 4, 9].includes(k) ? "east" : "west";
    return { num: k, name: T(`${KUA_NAME[k][0]}卦（${k}）`, `${KUA_NAME[k][1]} (${k})`), group,
             groupName: group === "east" ? T("东四命", "East group") : T("西四命", "West group"), dirs: KUA_DIRS[k] };
  }
  const kuaRole = (kua, d) => kua ? KUA_DIRS[kua.num].indexOf(d) : -1;

  // ---------- 大运（阳男阴女顺排，阴男阳女逆排；离出生最近的"节"每 3 天算 1 年）----------
  function luckPillars(b, gender) {
    if (!gender) return null;
    const yangYear = b.pillars.year.stem % 2 === 0, forward = (gender === "M") === yangYear;
    const target = forward ? b.nextJie.ms : b.prevJie.ms;
    const years = Math.abs(target - b.utc) / DAY / 3;
    const YEAR = 365.2422 * DAY, startMs = b.utc + years * YEAR;
    const list = [];
    for (let i = 1; i <= 9; i++) {
      const from = startMs + (i - 1) * 10 * YEAR;
      list.push({ p: CAL.gz(b.pillars.month.i + (forward ? i : -i)), from, to: from + 10 * YEAR, age: years + (i - 1) * 10 });
    }
    return { forward, years, startMs, list, at: ms => list.find(x => ms >= x.from && ms < x.to) || null };
  }

  // ---------- 排盘 ----------
  // opt = { solar（真太阳时）, zi（"23" / "0"）, sidereal（七政四余恒星制）, newLuoJi, houseSys, sh（南半球算法）, sihuaSchool（紫微四化派别，默认 "sanhe"） }
  // 结果多给：dstInfo（出生时是不是夏令时、钟点有没有落在拨钟的重复 / 空档）、hourEdge（离最近的时辰交界几分钟，按排时柱用的时间）、
  //   climateZone（出生地气候带）、noHourRange（不知道时辰时，十二个时辰逐个排的强弱、喜用神变化）
  function buildChart(m, opt = {}) {
    if (!m) return { error: T("请先填出生资料", "Enter birth details first") };
    if (!m.date) return { error: T("请填出生日期", "Enter the birth date") };
    if (!m.time && !m.noTime) return { error: T("请填出生时间，或勾选“不知道几点”", "Enter the birth time, or tick 'time unknown'") };
    const pl = BIRTH.resolve(m);
    if (pl.error) return { error: pl.error };
    const [y, mo, d] = m.date.split("-").map(Number);
    const [hh, mi] = m.noTime ? [12, 0] : m.time.split(":").map(Number);
    const b0 = CAL.bazi({ y, m: mo, d, h: hh, mi, tz: pl.tz, lng: pl.lng, trueSolar: opt.solar !== false && pl.lng != null, zi: opt.zi || "23", noHour: m.noTime });
    // 南半球出生：按 opt.sh 选的算法（不对调 / 月柱对调 / 只按当地季节看冷暖）。月柱对调时整页都用对调后的四柱（大运也跟着），
    // b.pillarsStd 留着原来的四柱；shAlt 是三种算法各自的分析，给页面并排列出来
    const sc = CAL.southChart(b0, pl.south, opt.sh, { lat: pl.lat });
    const b = sc.sh === "flip" ? { ...b0, pillars: sc.pillars, pillarsStd: b0.pillars } : b0;
    const an = sc.an;
    let zw = null, zwLunar = b.lunar;
    if (!m.noTime) {
      // 紫微用日柱那一天的农历（真太阳时、23 点换日都算进去）：calendar.js 的 solarLunar；旧版 calendar.js 没有时照原来的算法
      if (b0.solarLunar) zwLunar = b0.solarLunar;
      else {
        const zd = new Date(b.solarMs + (b.lateZi && opt.zi !== "0" ? DAY : 0));
        zwLunar = CAL.lunarFromDate(zd.getUTCFullYear(), zd.getUTCMonth() + 1, zd.getUTCDate());
      }
      zw = ZW.computeChart({ lunar: zwLunar, hourBranch: b.pillars.hour.branch, gender: m.gender, southFlipMonth: sc.sh === "flip",
                             sihuaSchool: opt.sihuaSchool || "sanhe", tz: pl.tz });
    }
    const hasAngles = !m.noTime && pl.lat != null && pl.lng != null;
    const natal = AS.natal(b.utc, hasAngles ? pl.lat : null, hasAngles ? pl.lng : null, opt.houseSys || "placidus");
    const qz = AS.qizheng(b.utc, hasAngles ? pl.lat : null, hasAngles ? pl.lng : null, { sidereal: opt.sidereal !== false, newLuoJi: !!opt.newLuoJi });
    const gy = new Date(b.utc + b.offMin * 60000).getUTCFullYear();
    const baziYear = b.utc < CAL.termMs(gy, 315) ? gy - 1 : gy;
    // 离最近的时辰交界（1、3、5……23 点，按排时柱用的时间：真太阳时或钟表时间）几分钟；出生时间常是约的，太近就提醒
    let hourEdge = null;
    if (!m.noTime && Number.isFinite(b0.solarMs)) {
      const mins = mod(b0.solarMs, DAY) / 60000, r = mod(mins - 60, 120);
      hourEdge = Math.round(Math.min(r, 120 - r));
    }
    const climateZone = BIRTH.climateZone ? BIRTH.climateZone(pl.lat) : CAL.climateZone ? CAL.climateZone(pl.lat) : null;
    const noHourRange = m.noTime && CAL.analyzeHourRange
      ? CAL.analyzeHourRange(b0, { lat: pl.lat, pillars: sc.pillars, localSeason: sc.sh === "season" }) : null;
    return { m, place: pl, opt, b, an, sh: sc.sh, shAlt: sc.alts, zw, zwLunar, natal, qz, hasAngles, baziYear,
             kua: kuaOf(baziYear, m.gender), luck: luckPillars(b, m.gender), gender: m.gender, noTime: !!m.noTime,
             dstInfo: b0.dstInfo || null, hourEdge, climateZone, noHourRange };
  }

  // ---------- 某一天（当地时间中午）的干支 ----------
  const localTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } };
  // dt 这一刻在时区 tz 的日期 [年, 月, 日]。不传 tz = 浏览器本地日期（和以前完全一样）；时区写错时也退回本地日期
  function ymdIn(dt, tz) {
    if (tz) {
      try { const z = new Date(dt.getTime() + CAL.tzOffsetMin(tz, dt.getTime()) * 60000); return [z.getUTCFullYear(), z.getUTCMonth() + 1, z.getUTCDate()]; }
      catch (e) { /* 退回本地日期 */ }
    }
    return [dt.getFullYear(), dt.getMonth() + 1, dt.getDate()];
  }
  // 某一天（那个地方的中午）的四柱。dt = Date；tz 可不传（= 浏览器所在时区）。传了 tz：日期按 dt 在 tz 的日期，中午也按 tz
  function pillarsOn(dt, tz) {
    const [y, m, d] = ymdIn(dt, tz);
    let zone = tz || localTz();
    if (tz) { try { CAL.tzOffsetMin(tz, dt.getTime()); } catch (e) { zone = localTz(); } }
    return CAL.bazi({ y, m, d, h: 12, mi: 0, tz: zone, trueSolar: false }).pillars;
  }
  const lunarOn = (dt, tz) => { const [y, m, d] = ymdIn(dt, tz); return CAL.lunarFromDate(y, m, d); };

  // 话题打分的小工具
  const mkTopics = () => Object.fromEntries(TOPICS.map(k => [k, { v: 0, why: [] }]));
  const add = (o, k, v, text) => { o[k].v += v; o[k].why.push({ v, text }); };
  const finish = o => { for (const k of TOPICS) o[k].v = clamp(o[k].v); return o; };

  // ---------- 八字：流年 / 流月 / 流日 ----------
  function baziPeriod(ch, P, level, ms) {
    const a = ch.an, dm = a.dm, nat = ch.b.pillars, o = mkTopics(), tags = new Set();
    const fv = e => a.fav.includes(e) ? 1 : (a.fav2 || []).includes(e) ? 0.5 : a.avoid.includes(e) ? -1 : 0;
    const favWord = f => f > 0 ? T("喜用", "favourable") : f < 0 ? T("忌", "unfavourable") : T("平", "neutral");
    const sEl = CAL.stemEl(P.stem), bEl = CAL.BRANCH_EL[P.branch];
    const gS = CAL.tenGod(dm, P.stem), gB = CAL.tenGod(dm, CAL.HIDDEN[P.branch][0]), fS = fv(sEl), fB = fv(bEl);
    const LV = { year: T("流年", "year"), month: T("流月", "month"), day: T("流日", "day") }[level];
    add(o, "overall", (fS + fB * 1.2) / 2.2 * 1.6,
      T(`${LV}${P.name}：天干${CAL.STEMS[P.stem]}（${CAL.elName(sEl)}，${CAL.tenName(gS)}，${favWord(fS)}），地支${CAL.BRANCHES[P.branch]}（${CAL.elName(bEl)}，本气${CAL.tenName(gB)}，${favWord(fB)}）`,
        `${LV} ${CAL.gzText(P)}: stem ${CAL.elName(sEl)} = ${CAL.tenName(gS)} (${favWord(fS)}), branch ${CAL.elName(bEl)} = ${CAL.tenName(gB)} (${favWord(fB)})`));
    const natGods = ["year", "month", "hour"].filter(k => nat[k]).map(k => CAL.tenGod(dm, nat[k].stem));
    for (const [g, f] of [[gS, fS], [gB, fB]]) {
      const rel = Math.floor(g / 2), nm = CAL.tenName(g);
      if (rel === 3) add(o, "career", 0.9 * f + 0.15, f >= 0 ? T(`${nm}（官杀，喜）：职位、责任、机会多`, `${nm} (power, favourable): more responsibility and openings`)
                                                       : T(`${nm}（官杀，忌）：压力、管束、是非多`, `${nm} (power, unfavourable): pressure and friction at work`));
      if (rel === 4) {
        add(o, "career", 0.4 * f, T(`${nm}（印星）：贵人、资历、考证`, `${nm} (resource): mentors, credentials`));
        add(o, "home", 0.8 * f + 0.2, f >= 0 ? T(`${nm}（印星，喜）：利房产、文书、合同、长辈帮忙`, `${nm} (resource, favourable): good for property, paperwork and family help`)
                                          : T(`${nm}（印星，忌）：房产文书容易拖延、手续多`, `${nm} (resource, unfavourable): property paperwork drags on`));
      }
      if (rel === 2) add(o, "wealth", 0.9 * f + 0.15, f >= 0 ? T(`${nm}（财星，喜）：收入、投资机会`, `${nm} (wealth, favourable): income and opportunities`)
                                                       : T(`${nm}（财星，忌）：为钱操心，开支大`, `${nm} (wealth, unfavourable): money worries, big outgoings`));
      if (rel === 1) add(o, "wealth", 0.4 * f, f > 0 ? T(`${nm}（食伤，喜）：靠手艺、表达赚钱`, `${nm} (output, favourable): earning through skills`)
                                                   : f < 0 ? T(`${nm}（食伤，忌）：想法多、花力气，收入跟不上付出`, `${nm} (output, unfavourable): lots of effort, income lags behind`)
                                                   : T(`${nm}（食伤）：靠手艺、表达赚钱`, `${nm} (output): earning through skills`));
      if (g === 1) add(o, "wealth", f > 0 ? -0.1 : -0.6, T("劫财：朋友合伙、借钱要小心", "Rob Wealth: be careful lending money or with partnerships"));
      if ((ch.gender === "M" && rel === 2) || (ch.gender === "F" && rel === 3))
        add(o, "love", 0.6 * f + 0.3, T(`${nm}是你的配偶星：感情上的事比较多`, `${nm} is your spouse star: relationships come into focus`));
    }
    if ((gS === 3 || gB === 3) && natGods.includes(7)) add(o, "career", -0.6, T("伤官见官：和上司、规矩容易起冲突，说话留余地", "Hurting Officer meets Officer: friction with bosses or rules — choose words carefully"));
    // 地支和原局四柱的冲、合、刑、害
    const NAT = { year: T("年支", "year branch"), month: T("月支", "month branch"), day: T("日支", "day branch"), hour: T("时支", "hour branch") };
    for (const key of ["year", "month", "day", "hour"]) {
      const np = nat[key]; if (!np) continue;
      const nb = np.branch, pb = P.branch;
      if (chong(pb, nb)) {
        if (key === "day") {
          add(o, "love", -0.8, T(`${CAL.BRANCHES[pb]}冲日支${CAL.BRANCHES[nb]}（夫妻宫）：感情、伴侣关系容易起波动`, `Clashes your day branch (spouse palace): relationship ups and downs`));
          add(o, "health", -0.4, T("冲日支：身体、作息容易受影响", "Clashes the day branch: watch rest and health"));
          if (stemClash(P.stem, np.stem)) { add(o, "health", -0.6, T("天克地冲日柱：这段时间特别注意安全和健康", "Stem and branch both clash your day pillar: take extra care")); add(o, "overall", -0.4, T("天克地冲日柱", "Full clash with the day pillar")); }
        } else if (key === "month") {
          add(o, "home", -0.3, T(`冲月支${CAL.BRANCHES[nb]}：住处、工作环境容易变动（搬家、换工作多在这种时候）`, `Clashes the month branch: changes of home or workplace are likely`)); tags.add("move");
        } else if (key === "year") {
          add(o, "overall", level === "year" ? -0.8 : -0.3, T(`冲年支${CAL.BRANCHES[nb]}（冲太岁）：变动多，大事多留余地`, `Clashes your year branch (Tai Sui clash): many changes — leave margin on big decisions`));
        } else add(o, "career", -0.2, T("冲时支：计划容易改", "Clashes the hour branch: plans may shift"));
      }
      if (he6(pb, nb)) {
        if (key === "day") add(o, "love", 0.5, T(`${CAL.BRANCHES[pb]}合日支${CAL.BRANCHES[nb]}：感情和合，有人缘`, `Combines with your day branch: harmony in relationships`));
        if (key === "month") add(o, "home", 0.3, T("合月支：家里、工作环境安稳", "Combines with the month branch: settled at home and work"));
        if (key === "year") add(o, "overall", 0.2, T("合年支：有长辈、贵人缘", "Combines with the year branch: help from elders"));
      }
      if (key === "day" && sanhe(pb, nb)) add(o, "love", 0.2, T("和日支三合：人际和顺", "Triple-harmony with the day branch: smooth relationships"));
      if (hai(pb, nb) && (key === "day" || key === "year")) add(o, key === "day" ? "love" : "overall", -0.3, T(`和${NAT[key]}相害：小人、暗中不顺`, `Harms your ${NAT[key]}: hidden friction`));
      if (xing(pb, nb) && key === "day") add(o, "health", -0.3, T("和日支相刑：注意意外、手术、口舌", "Punishment with the day branch: watch accidents and arguments"));
      if (key === "year" && level === "year" && pb === nb) add(o, "overall", -0.4, T("值太岁（本命年）：宜稳，不宜冒进", "Your own zodiac year (Tai Sui): steady beats bold"));
    }
    if (P.branch === TAOHUA[nat.year.branch % 4] || P.branch === TAOHUA[nat.day.branch % 4]) add(o, "love", 0.4, T("逢桃花：异性缘、人缘好", "Peach Blossom: popular and attractive"));
    if (P.branch === YIMA[nat.year.branch % 4] || P.branch === YIMA[nat.day.branch % 4]) { tags.add("move"); add(o, "home", 0, T("逢驿马：出行、搬迁、换环境的机会多", "Travelling Horse: travel and moves are likely")); }
    if (fS < 0 && fB < 0) add(o, "health", -0.5, T("天干地支都是忌神：容易劳累，量力而行", "Both stem and branch are unfavourable: pace yourself"));
    else if (fS > 0 && fB > 0) add(o, "health", 0.3, T("天干地支都是喜用：精神好", "Both stem and branch are favourable: good energy"));
    // 流年：再看所在的大运
    if (level === "year" && ch.luck) {
      const dy = ch.luck.at(ms);
      if (dy) {
        const f = (fv(CAL.stemEl(dy.p.stem)) + fv(CAL.BRANCH_EL[dy.p.branch])) / 2;
        add(o, "overall", f * 0.6, T(`所在大运${dy.p.name}（${f > 0.2 ? "喜用" : f < -0.2 ? "忌神" : "平"}，${Math.floor(dy.age)} 岁起的十年）`, `Current 10-year luck pillar ${CAL.gzText(dy.p)} (${f > 0.2 ? "favourable" : f < -0.2 ? "unfavourable" : "neutral"})`));
      }
    }
    return { P, gS, gB, fS, fB, topics: finish(o), tags: [...tags] };
  }

  // ---------- 紫微斗数：流年 / 流月 / 流日 ----------
  const ZW_TOPIC_PALACE = { overall: 0, career: 8, wealth: 4, love: 2, health: 5, home: 9 };
  const HUA_PTS = { lu: 1.2, quan: 0.6, ke: 0.5, ji: -1.4 };
  const BRIGHT_PTS = { M: 0.3, W: 0.3, D: 0.1, L: 0.1, P: 0, X: -0.3 };
  function zwPalaceScore(zw, br, hua, why) {
    const c = zw.cells[br];
    let v = 0;
    const push = (x, zh, en) => { v += x; why.push({ v: x, text: T(zh, en) }); };
    hua.forEach(([key, b, star]) => { if (b === br) push(HUA_PTS[key], `${star}化${{ lu: "禄", quan: "权", ke: "科", ji: "忌" }[key]}进来`, `${star} turns ${key === "lu" ? "Lu (prosperity)" : key === "quan" ? "Quan (power)" : key === "ke" ? "Ke (recognition)" : "Ji (obstacle)"} here`); });
    for (const s of c.majors) if (s.hua) { if (s.hua.key === "lu") push(0.4, `生年${s.zh}化禄在这一宫`, `natal ${s.en} Lu here`); if (s.hua.key === "ji") push(-0.5, `生年${s.zh}化忌在这一宫`, `natal ${s.en} Ji here`); }
    for (const s of c.minors) {
      if (s.id === "lucun") push(0.6, "禄存", "Lu Cun (savings)");
      else if (s.id === "tiankui" || s.id === "tianyue") push(0.3, `${s.zh}（贵人）`, `${s.en} (helpers)`);
      else if (s.id === "zuofu" || s.id === "youbi") push(0.2, `${s.zh}（助力）`, `${s.en} (support)`);
      else if ((s.id === "wenchang" || s.id === "wenqu") && !(s.hua && s.hua.key === "ji")) push(0.2, s.zh, s.en);
      else if (s.kind === "warn") push(-0.35, `${s.zh}（煞）`, `${s.en} (malefic)`);
      if (s.hua && s.hua.key === "ji") push(-0.5, `生年${s.zh}化忌在这一宫`, `natal ${s.en} Ji here`);
    }
    const eff = zw.effectiveMajors(c);
    if (eff.list.length) {
      const bp = eff.list.reduce((s, x) => s + BRIGHT_PTS[x.bright], 0) / eff.list.length * (eff.borrowed ? 0.5 : 1);
      if (Math.abs(bp) >= 0.1) push(bp, `${eff.borrowed ? "借对宫" : ""}${eff.list.map(s => s.zh + ZW.BRIGHT_LABEL[s.bright][0]).join("、")}`,
                                    `${eff.borrowed ? "borrowed " : ""}${eff.list.map(s => s.en.split(" (")[0]).join(", ")} (${bp > 0 ? "bright" : "dim"})`);
    }
    return v;
  }
  function zwPeriod(ch, dt, level, tz) {
    const zw = ch.zw; if (!zw) return null;
    const L = lunarOn(dt, tz), ys = mod(L.year - 4, 10), yb = mod(L.year - 4, 12);
    // 四化表跟本命盘选的派别（默认三合派）
    const SH = (ZW.SIHUA_SCHOOLS && zw.sihuaSchool && ZW.SIHUA_SCHOOLS[zw.sihuaSchool]) || ZW.SIHUA;
    let ming = yb, stem = ys;
    if (level !== "year") {
      const douJun = mod(yb - (zw.effMonth - 1) + zw.hourBranch, 12);   // 斗君：流年太岁宫起正月，逆数到生月，再顺数到生时
      // 闰月和 ziwei.js 的本命盘同一个规则：十五日及以前算本月，十六日起算下月
      const effM = L.leap && L.day > 15 ? (L.month % 12) + 1 : L.month;
      const mMing = mod(douJun + effM - 1, 12), mStem = ((ys % 5) * 2 + 2 + effM - 1) % 10;
      ming = mMing; stem = mStem;
      if (level === "day") { ming = mod(mMing + L.day - 1, 12); stem = pillarsOn(dt, tz).day.stem; }
    }
    const where = sid => zw.majorPos[sid] != null ? zw.majorPos[sid] : zw.minorPos[sid];
    const starNm = sid => { const info = ZW.MAJOR_INFO[sid] || ZW.MINOR_INFO[sid] || [sid, sid]; return T(info[0], info[1].split(" (")[0]); };
    const hua = SH[stem].map((sid, i) => [["lu", "quan", "ke", "ji"][i], where(sid), starNm(sid)]);
    // 大限（流年才看）：大限宫干的四化
    let dx = null, dxHua = [];
    if (level === "year" && ch.gender) {
      const age = L.year - zw.lunarYear + 1;
      dx = zw.cells.find(c => age >= c.daxian[0] && age <= c.daxian[1]) || null;
      if (dx) dxHua = SH[dx.stem].map((sid, i) => [["lu", "quan", "ke", "ji"][i], where(sid), starNm(sid)]);
    }
    const o = mkTopics(), LV = { year: T("流年", "Year"), month: T("流月", "Month"), day: T("流日", "Day") }[level];
    for (const k of TOPICS) {
      const idx = ZW_TOPIC_PALACE[k], pb = mod(ming - idx, 12), cell = zw.cells[pb];
      const why = [];
      const v = zwPalaceScore(zw, pb, hua, why);
      const pn = T(ZW.PALACES[idx][1], ZW.PALACES[idx][2]);
      o[k].v += v;
      // head + parts：页面上的分数明细会把这一宫里每颗星各加 / 扣多少分开列
      const head = T(`${LV}${pn}在${cell.branchZh}宫（本命${cell.palaceZh}）`, `${LV} ${pn} falls in ${cell.branchPy} (natal ${cell.palaceEn})`);
      o[k].why.push({ v, head, parts: why, text: head + T("：", ": ") + (why.length ? why.map(w => w.text).join(T("、", ", ")) : T("没有特别的吉凶星", "nothing notable")) });
      // 这个话题的本命宫有没有被流年 / 大限四化引动
      const nb = zw.byPalace[ZW.PALACES[idx][0]].branch;
      for (const [key, b, star] of hua) if (b === nb && nb !== pb) {
        const x = { lu: 0.8, quan: 0.4, ke: 0.4, ji: -1.0 }[key];
        add(o, k, x, T(`${LV}${star}化${{ lu: "禄", quan: "权", ke: "科", ji: "忌" }[key]}进本命${ZW.PALACES[idx][1]}宫`, `${LV} ${star} ${{ lu: "Lu", quan: "Quan", ke: "Ke", ji: "Ji" }[key]} enters your natal ${ZW.PALACES[idx][2]} palace`));
      }
      for (const [key, b, star] of dxHua) if (b === nb) {
        const x = { lu: 0.5, quan: 0.25, ke: 0.25, ji: -0.6 }[key];
        add(o, k, x, T(`大限${star}化${{ lu: "禄", quan: "权", ke: "科", ji: "忌" }[key]}进本命${ZW.PALACES[idx][1]}宫（十年的底色）`, `Decade ${star} ${key} in your natal ${ZW.PALACES[idx][2]} palace (10-year backdrop)`));
      }
    }
    return { lunar: L, ming, stem, hua, dx, dxHua, mingCell: zw.cells[ming], topics: finish(o) };
  }

  // ---------- 七政四余：行运的星落在本命哪一宫 ----------
  const QZ_TOPIC = { 0: [["overall", 1], ["health", 0.5]], 1: [["wealth", 1]], 3: [["home", 1]], 6: [["love", 1]], 7: [["health", 1]], 9: [["career", 1]], 10: [["overall", 0.5]] };
  const QZ_WEIGHTS = {
    year: { jupiter: 1.0, ziqi: 0.6, saturn: -0.8, luohou: -0.6, jidu: -0.5, yuebei: -0.4 },
    month: { venus: 0.6, sun: 0.3, mercury: 0.2, mars: -0.6 },
    day: { moon: 0.4 }
  };
  function qzPeriod(ch, dt, level) {
    const nat = ch.qz; if (!nat.ming) return null;
    const t0 = dt.getTime(), samples = level === "year" ? [t0, t0 + 182 * DAY] : level === "month" ? [t0, t0 + 14 * DAY] : [t0];
    const o = mkTopics(), W = QZ_WEIGHTS[level], opt = { sidereal: ch.opt.sidereal !== false, newLuoJi: !!ch.opt.newLuoJi };
    const qs = samples.map(ms => AS.qizheng(ms, null, null, opt));
    for (const [body, w] of Object.entries(W)) {
      // 这段时间里这颗星在哪几宫（年：现在和半年后；月：月初和月中）：按停留的比例算分
      const stays = new Map();
      qs.forEach((q, i) => { const br = q.bodies[body].gong.branch; if (!stays.has(br)) stays.set(br, { n: 0, i, dig: q.bodies[body].dignity }); stays.get(br).n++; });
      for (const [br, s] of stays) {
        const h = nat.houseOfBranch(br), frac = s.n / samples.length;
        const hn = T(AS.QZ_HOUSES[h][0], AS.QZ_HOUSES[h][1]), bn = T(AS.QZ_BODIES[body][0], AS.QZ_BODIES[body][1]);
        const dv = s.dig ? (s.dig.pts > 0 ? 0.2 : -0.2) : 0;   // 入垣、升殿的星力量好（吉星更吉、凶星减凶），失垣落陷相反
        const when = s.i > 0 ? T("（之后）", " (later)") : "";
        const txt = T(`${bn}行到${AS.GONG_NAMES[br]}（${CAL.BRANCHES[br]}宫）= 你的${hn.endsWith("宫") ? hn : hn + "宫"}${when}${s.dig ? "，" + s.dig.text : ""}`,
                      `${bn} transits ${CAL.BRANCHES_PY[br]} = your ${hn} house${when}${s.dig ? ", " + s.dig.text : ""}`);
        const topics = QZ_TOPIC[h];
        if (topics) for (const [k, f] of topics) add(o, k, (w + dv) * f * frac, txt);
        else o.overall.why.push({ v: 0, text: txt });
      }
    }
    return { topics: finish(o) };
  }

  // ---------- 西洋占星：行运 ----------
  const W_HOUSE_TOPIC = { 1: [["overall", 1], ["health", 0.5]], 2: [["wealth", 1]], 4: [["home", 1]], 5: [["love", 0.7]], 6: [["health", 1]],
                          7: [["love", 1]], 8: [["wealth", 0.6]], 10: [["career", 1]], 11: [["overall", 0.4]] };
  const W_POINT_TOPIC = { sun: [["overall", 1], ["career", 0.5]], moon: [["home", 1], ["health", 0.5]], asc: [["overall", 1], ["health", 0.7]],
                          mc: [["career", 1]], venus: [["love", 1], ["wealth", 0.5]], jupiter: [["wealth", 0.6], ["overall", 0.4]],
                          saturn: [["career", 0.5], ["health", 0.4]], mars: [["health", 0.6], ["career", 0.3]] };
  // 行运星的性质：[合相, 柔和相位（六分、三分）, 紧张相位（四分、对分）]
  const W_NATURE = { jupiter: [0.8, 0.8, 0.2], saturn: [-0.7, 0.3, -0.8], uranus: [-0.4, 0.3, -0.5], neptune: [-0.3, 0.2, -0.4], pluto: [-0.5, 0.2, -0.6],
                     mars: [-0.4, 0.3, -0.5], venus: [0.6, 0.5, 0.1], sun: [0.3, 0.2, -0.1], mercury: [0.1, 0.2, -0.1], moon: [0.2, 0.3, -0.3] };
  const W_LEVEL = {
    year: { houses: { jupiter: 0.9, saturn: -0.6 }, movers: ["jupiter", "saturn", "uranus", "neptune", "pluto"], orb: 2.5, targets: ["sun", "moon", "asc", "mc", "venus"] },
    month: { houses: { venus: 0.5, sun: 0.3, mars: -0.4 }, movers: ["sun", "venus", "mars", "mercury"], orb: 2, targets: ["sun", "moon", "asc", "mc", "venus", "jupiter", "saturn"] },
    day: { houses: { moon: 0.4 }, movers: ["moon", "venus", "mars", "mercury", "sun"], orb: 1, moonOrb: 5, targets: ["sun", "moon", "asc", "mc", "venus", "jupiter", "saturn", "mars"] }
  };
  function westPeriod(ch, dt, level) {
    const nat = ch.natal, cfg = W_LEVEL[level], o = mkTopics();
    // 取样：年 = 现在和半年后；月 = 现在、10 天后、20 天后（太阳、水星一个月能走一个星座，只看一个时刻不够）；日 = 当时
    const t0 = dt.getTime(), samples = level === "year" ? [t0, t0 + 182 * DAY] : level === "month" ? [t0, t0 + 10 * DAY, t0 + 20 * DAY] : [t0];
    const seenA = {}, posList = samples.map(ms => AS.positions(ms).bodies);
    // 行运星落在本命哪一宫：按这段时间里停留的比例算分
    if (nat.houses) for (const [body, w] of Object.entries(cfg.houses)) {
      const stays = new Map();
      posList.forEach((pos, i) => { const h = AS.houseOf(pos[body].lon, nat.houses.cusps); if (!stays.has(h)) stays.set(h, { n: 0, i }); stays.get(h).n++; });
      for (const [h, s] of stays) {
        const tp = W_HOUSE_TOPIC[h], bn = AS.bodyName(body), later = s.i > 0 ? T("（之后）", " (later)") : "";
        const txt = T(`${bn}走在你的第 ${h} 宫${later}`, `${bn} in your ${h}th house${later}`);
        if (tp) for (const [k, f] of tp) add(o, k, w * f * s.n / samples.length, txt);
        else o.overall.why.push({ v: 0, text: txt });
      }
    }
    // 10 分钟后的位置（只在相位很准、要说"正在靠近 / 刚过"时才算，按取样时刻缓存；步长短，月亮一天走 13° 也不会跨过精确点）
    const nextPos = [];
    const posLater = si => nextPos[si] || (nextPos[si] = AS.positions(samples[si] + 600000).bodies);
    for (let si = 0; si < samples.length; si++) {
      const pos = posList[si], later = si > 0 ? T("（之后）", " (later)") : "";
      for (const mover of cfg.movers) for (const tg of cfg.targets) {
        if (nat.pts[tg] == null) continue;   // 没有出生时间 / 地点时没有上升点、天顶
        const orb = mover === "moon" && cfg.moonOrb ? cfg.moonOrb : cfg.orb;
        const d = Math.abs(AS.angDiff(pos[mover].lon, nat.pts[tg]));
        let hit = null;
        for (const [ang, id, zh, en] of AS.ASPECTS) if (Math.abs(d - ang) <= orb) { hit = { ang, id, name: T(zh, en) }; break; }
        if (!hit) continue;
        const key = mover + tg + hit.id; if (seenA[key]) continue; seenA[key] = true;
        const nature = W_NATURE[mover], val = hit.id === "conj" ? nature[0] : hit.id === "sext" || hit.id === "trine" ? nature[1] : nature[2];
        const adj = (tg === "saturn" || tg === "mars") && val > 0 && hit.id !== "trine" && hit.id !== "sext" ? -0.2 : 0;
        // 越接近精确相位分量越重：容许度边上只算 35%，正中算 100%（以前不论远近都一样）
        const off = Math.abs(d - hit.ang), wOrb = Math.max(0.35, Math.min(1, 1 - off / (orb * 1.25)));
        let exact = "";
        if (off <= 0.5) {
          const d2 = Math.abs(AS.angDiff(posLater(si)[mover].lon, nat.pts[tg])), applying = Math.abs(d2 - hit.ang) < off;
          exact = T(`（几乎精确，差 ${off.toFixed(1)}°，${applying ? "正在靠近" : "刚过"}）`, ` (near-exact, ${off.toFixed(1)}° off, ${applying ? "applying" : "separating"})`);
        }
        const txt = T(`行运${AS.bodyName(mover)}${hit.name}本命${AS.bodyName(tg)}${exact}${later}`, `Transiting ${AS.bodyName(mover)} ${hit.name} natal ${AS.bodyName(tg)}${exact}${later}`);
        for (const [k, f] of W_POINT_TOPIC[tg] || []) add(o, k, (val + adj) * f * wOrb * (samples.length > 1 ? 0.7 : 1), txt);
      }
    }
    // 内行星逆行（月、日）：水星 = 合同文书，金星 = 感情和花钱，火星 = 冲劲变慢、事情返工
    if (level !== "year") {
      const rx = b => posList.some(pos => pos[b].retro), when = b => posList[0][b].retro ? T("中", "") : T("（这段时间里开始）", " (starts in this period)");
      if (rx("mercury")) {
        add(o, "career", -0.2, T(`水星逆行${when("mercury")}：合同、文书、沟通多核对`, `Mercury retrograde${when("mercury")}: double-check contracts and messages`));
        add(o, "home", -0.2, T(`水星逆行${when("mercury")}：签买房合同前多看几遍条款`, `Mercury retrograde${when("mercury")}: read property contracts twice`));
      }
      if (rx("venus")) {
        add(o, "love", -0.2, T(`金星逆行${when("venus")}：旧感情、旧关系容易重提，新关系慢慢看`, `Venus retrograde${when("venus")}: old ties resurface; go slowly with new ones`));
        add(o, "wealth", -0.2, T(`金星逆行${when("venus")}：大额消费、奢侈品先缓一缓`, `Venus retrograde${when("venus")}: hold off on big or luxury purchases`));
      }
      if (rx("mars")) {
        add(o, "career", -0.2, T(`火星逆行${when("mars")}：冲劲变慢，计划容易返工、延期`, `Mars retrograde${when("mars")}: momentum slows; expect rework and delays`));
        add(o, "health", -0.2, T(`火星逆行${when("mars")}：别硬撑、少逞强，运动注意拉伤`, `Mars retrograde${when("mars")}: don't push through; watch for strains`));
      }
    }
    return { topics: finish(o), noHouses: !nat.houses };
  }

  // ---------- 一个时间段：四种方法 + 对照 ----------
  // level = "year" / "month" / "day"；dt = 本地 Date（那一天）
  function period(ch, dt, level) {
    const P = pillarsOn(dt), ms = dt.getTime();
    const pil = level === "year" ? P.year : level === "month" ? P.month : P.day;
    const res = {
      bazi: baziPeriod(ch, pil, level, ms),
      ziwei: zwPeriod(ch, dt, level),
      qizheng: qzPeriod(ch, dt, level),
      west: westPeriod(ch, dt, level)
    };
    const cross = {};
    for (const k of TOPICS) {
      const vals = SYSTEMS.map(s => res[s] ? res[s].topics[k].v : null);
      const sig = vals.map(v => v == null ? null : v >= 0.5 ? 1 : v <= -0.5 ? -1 : 0);
      const pos = SYSTEMS.filter((s, i) => sig[i] === 1), neg = SYSTEMS.filter((s, i) => sig[i] === -1), n = sig.filter(x => x != null).length;
      let agree, text;
      if (pos.length && neg.length) {
        agree = "conflict";
        text = T(`说法不一：${pos.map(sysName).join("、")}说有利，${neg.map(sysName).join("、")}说要注意——两边都留意，不要只听好的`,
                 `Mixed: ${pos.map(sysName).join(" and ")} ${pos.length > 1 ? "say" : "says"} favourable, ${neg.map(sysName).join(" and ")} ${neg.length > 1 ? "say" : "says"} caution — keep both in mind`);
      } else if (pos.length >= 3) { agree = "good3"; text = T(`${pos.length} 种方法都说有利，比较可信`, `${pos.length} methods agree: favourable`); }
      else if (neg.length >= 3) { agree = "bad3"; text = T(`${neg.length} 种方法都说要注意，比较可信`, `${neg.length} methods agree: take care`); }
      else if (pos.length === 2) { agree = "good2"; text = T(`${pos.map(sysName).join("、")}说有利，其他方法看是平的`, `${pos.map(sysName).join(" and ")} say favourable; the rest are neutral`); }
      else if (neg.length === 2) { agree = "bad2"; text = T(`${neg.map(sysName).join("、")}说要注意，其他方法看是平的`, `${neg.map(sysName).join(" and ")} say caution; the rest are neutral`); }
      else if (pos.length === 1) { agree = "good1"; text = T(`只有${sysName(pos[0])}说有利，其他是平的`, `Only ${sysName(pos[0])} says favourable`); }
      else if (neg.length === 1) { agree = "bad1"; text = T(`只有${sysName(neg[0])}说要注意，其他是平的`, `Only ${sysName(neg[0])} says caution`); }
      else { agree = "flat"; text = n ? T("各方法都看是平的", "All methods: neutral") : T("资料不够，算不了", "Not enough data"); }
      const avg = vals.filter(v => v != null).reduce((s, v) => s + v, 0) / Math.max(1, n);
      cross[k] = { vals, sig, agree, text, avg };
    }
    return { level, dt, pillars: P, res, cross };
  }

  // ---------- 择日：某个月里适合搬家、入宅、签约的日子（个人化的简单择日）----------
  const JIANCHU = [["建", "Establish"], ["除", "Remove"], ["满", "Full"], ["平", "Balance"], ["定", "Stable"], ["执", "Initiate"],
                   ["破", "Destruction"], ["危", "Danger"], ["成", "Success"], ["收", "Receive"], ["开", "Open"], ["闭", "Close"]];
  // 天乙贵人（按日干）：甲戊庚牛羊、乙己鼠猴、丙丁猪鸡、壬癸兔蛇、六辛逢马虎；禄神（建禄）：甲寅乙卯、丙戊巳、丁己午、庚申辛酉、壬亥癸子
  const TIANYI = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [6, 2], [3, 5], [3, 5]];
  const LUSHEN = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
  // tz 可不传（= 浏览器所在时区，和以前一样）；传了就按那个时区的日期和中午排
  function pickDays(ch, year, month, tz) {
    const n = new Date(year, month, 0).getDate(), out = [], nat = ch.b.pillars, a = ch.an;
    const fv = e => a.fav.includes(e) ? 1 : (a.fav2 || []).includes(e) ? 0.5 : a.avoid.includes(e) ? -1 : 0;
    const dmStem = nat.day.stem, xk = Array.isArray(a.xunkong) ? a.xunkong : [];
    let useTz = null;
    if (tz) { try { CAL.tzOffsetMin(tz, Date.now()); useTz = tz; } catch (e) { useTz = null; } }
    for (let d = 1; d <= n; d++) {
      const dt = useTz ? new Date(CAL.localToUtc(year, month, d, 12, 0, useTz)) : new Date(year, month - 1, d, 12);
      const P = pillarsOn(dt, useTz || undefined), db = P.day.branch, jc = mod(db - P.month.branch, 12);
      const good = [], bad = [];
      let score = 0, avoid = false;
      if (chong(db, P.year.branch)) { avoid = true; bad.push(T("岁破日", "year-breaker day")); }
      if (jc === 6) { avoid = true; bad.push(T("月破日", "month-breaker day")); }
      if (chong(db, nat.year.branch)) { avoid = true; bad.push(T(`冲你的生肖（属${CAL.ZODIAC[nat.year.branch]}）`, `clashes your zodiac (${CAL.ZODIAC_EN[nat.year.branch]})`)); }
      if (chong(db, nat.day.branch)) { avoid = true; bad.push(T("冲你的日柱", "clashes your day pillar")); }
      if ([8, 10, 4].includes(jc)) { score += 1; good.push(T(`${JIANCHU[jc][0]}日（宜入宅、签约）`, `${JIANCHU[jc][1]} day (good for moving in and signing)`)); }
      if (jc === 11) { score -= 0.7; bad.push(T("闭日", "Close day")); }
      if (jc === 7) { score -= 0.3; bad.push(T("危日", "Danger day")); }
      const ef = (fv(CAL.stemEl(P.day.stem)) + fv(CAL.BRANCH_EL[db])) / 2;
      if (ef > 0.2) { score += ef; good.push(T("当天五行是你的喜用", "the day's elements suit you")); }
      if (ef < -0.2) { score += ef * 0.7; bad.push(T("当天五行是你的忌神", "the day's elements don't suit you")); }
      if (he6(db, nat.day.branch) || sanhe(db, nat.day.branch)) { score += 0.4; good.push(T("和你的日支相合", "combines with your day branch")); }
      // 神煞小加减：天乙贵人、禄神、驿马（利搬迁出行）加一点；日支落在你的旬空（空亡）减一点
      if (TIANYI[dmStem].includes(db)) { score += 0.3; good.push(T("天乙贵人日", "Heavenly Noble day")); }
      if (LUSHEN[dmStem] === db) { score += 0.3; good.push(T("禄神日", "Prosperity (Lu) day")); }
      if (db === YIMA[nat.year.branch % 4] || db === YIMA[nat.day.branch % 4]) { score += 0.2; good.push(T("驿马日（利搬迁、出行）", "Travelling Horse day (good for moving and travel)")); }
      if (xk.includes(db)) { score -= 0.3; bad.push(T("日支落在你的旬空（空亡）：事情容易落空，重要的事多确认", "the day branch is in your Void (Xun Kong): plans may fall through — double-check")); }
      if (ch.zw) {
        const zp = zwPeriod(ch, dt, "day", useTz || undefined), hv = zp.topics.home.v;
        if (hv >= 0.6) { score += 0.5; good.push(T("紫微流日田宅宫好", "Zi Wei daily property palace is good")); }
        if (hv <= -0.6) { score -= 0.5; bad.push(T("紫微流日田宅宫见忌、煞", "Zi Wei daily property palace is afflicted")); }
      }
      // 水星逆行：每天单独看（以前只看 15 号，月初、月底开始或结束的逆行会漏掉）
      const mercuryRetro = !!AS.positions(dt.getTime()).bodies.mercury.retro;
      if (mercuryRetro) { score -= 0.2; bad.push(T("水星逆行：签约多核对条款", "Mercury retrograde: read contracts twice")); }
      out.push({ date: dt, d, P, jc, jcName: T(JIANCHU[jc][0], JIANCHU[jc][1]), score, avoid, good, bad, mercuryRetro });
    }
    const mercuryRetroDays = out.filter(x => x.mercuryRetro).map(x => x.d), mercuryRetroAny = mercuryRetroDays.length > 0;
    return { days: out, best: out.filter(x => !x.avoid && x.score >= 1).sort((p, q) => q.score - p.score).slice(0, 6).sort((p, q) => p.d - q.d),
             avoid: out.filter(x => x.avoid), mercuryRetro: mercuryRetroAny, mercuryRetroAny, mercuryRetroDays };
  }

  // ---------- 个人有利方位（八宅、八字、紫微），不对调 / 南北对调 ----------
  function directions(ch, flip) {
    // flip 只把房子 / 方位南北对调；人的八字、紫微按出生资料里选的南半球算法（两栏一样）
    const an = ch.an;
    const zw = ch.zw, zd = zw ? (flip ? zw.dirsFlip : zw.dirsStd) : null;
    const rows = [];
    for (let d = 0; d < 8; d++) {
      const cd = flip ? mirror(d) : d, cells = {};
      const r = kuaRole(ch.kua, cd);
      cells.bazhai = r >= 0 ? { v: KUA_ROLE[r][2], text: T(KUA_ROLE[r][0], KUA_ROLE[r][1]) } : null;
      // 喜用 1、次喜（fav2）0.5、忌 −1，和 baziPeriod 一样
      const el = DIR_EL[cd], f = an.fav.includes(el) ? 1 : (an.fav2 || []).includes(el) ? 0.5 : an.avoid.includes(el) ? -1 : 0;
      cells.bazi = { v: f, text: T(`${CAL.elName(el)}${f >= 1 ? "（喜）" : f > 0 ? "（次喜）" : f < 0 ? "（忌）" : ""}`, `${CAL.elName(el)}${f >= 1 ? " (fav.)" : f > 0 ? " (2nd fav.)" : f < 0 ? " (avoid)" : ""}`) };
      if (zd) {
        const tags = [];
        let v = 0;
        if (zd.wealthDirs.includes(d)) { v += 0.8; tags.push(T("财禄", "wealth")); }
        else if (zd.favDirs.includes(d)) { v += 0.5; tags.push(T("吉方", "supportive")); }
        else if ((zd.helperDirs || []).includes(d)) { v += 0.25; tags.push(T("贵人辅助", "helpers")); }
        if (zd.studyDirs.includes(d)) { v += 0.2; tags.push(T("文昌", "study")); }
        if (zd.jiDir === d) { v -= 1; tags.push(T("化忌", "Ji")); }
        cells.ziwei = { v, text: tags.join(" · ") || "—" };
      } else cells.ziwei = null;
      const vals = Object.values(cells).filter(Boolean).map(c => c.v);
      const pos = vals.filter(v => v >= 0.5).length, neg = vals.filter(v => v <= -0.5).length;
      rows.push({ d, cells, total: vals.reduce((s, v) => s + v, 0), pos, neg, conflict: pos > 0 && neg > 0 });
    }
    return rows;
  }

  // ---------- 今年的方位宜忌（太岁、岁破、三煞、五黄、二黑）----------
  function yearSectors(ms, flip) {
    const fy = FS.fsYear(ms), yb = mod(fy - 4, 12), stars = FS.flyStars(FS.annualCenter(fy), true);
    const pd = s => { const p = stars.indexOf(s); return p === 5 ? null : FS.PALACE_DIR[p]; };
    const m = d => d == null ? null : flip ? mirror(d) : d;
    return { fy, gz: CAL.gz(fy - 4), taisui: m(BRANCH_DIR8[yb]), suipo: m(BRANCH_DIR8[(yb + 6) % 12]), sansha: m(SANSHA[yb % 4]),
             wuhuang: m(pd(5)), erhei: m(pd(2)) };
  }

  // ---------- 找房页候选房源 × 这个人 ----------
  function houseFit(ch, cand, flip) {
    const fs = cand && cand.fengshui && cand.fengshui.fs;
    if (!fs || fs.facing == null) return null;
    const mag = AS.norm(fs.facing - (fs.decl || 0));
    const faceDir = FS.dirIndex(mag), sitDir = FS.dirIndex(mag + 180);
    const cf = flip ? mirror(faceDir) : faceDir, cs = flip ? mirror(sitDir) : sitDir;
    const notes = [], parts = {};
    if (ch.kua) {
      const houseEast = EAST_DIRS.includes(cs), same = (ch.kua.group === "east") === houseEast;
      let v = same ? 1.5 : -1.5;
      notes.push({ v, text: T(`${ch.kua.groupName}住${houseEast ? "东四宅" : "西四宅"}（坐${dirName(sitDir)}）：${same ? "宅命相配" : "宅命不配"}`,
                              `${ch.kua.groupName} in a${houseEast ? "n East" : " West"}-group house (sitting ${dirName(sitDir)}): ${same ? "a match" : "not a match"}`) });
      const r = kuaRole(ch.kua, cf);
      if (r >= 0) { const rv = KUA_ROLE[r][2] * 0.6; v += rv; notes.push({ v: rv, text: T(`大门朝${dirName(faceDir)}是你的${KUA_ROLE[r][0]}方`, `Front faces ${dirName(faceDir)}: your ${KUA_ROLE[r][1]} direction`) }); }
      parts.bazhai = v;
    }
    const an = ch.an;   // 人的八字不随房子对调（见 directions）
    // 喜用 1、次喜（fav2）0.5、忌 −1，和 baziPeriod 一样
    const fv = e => an.fav.includes(e) ? 1 : (an.fav2 || []).includes(e) ? 0.5 : an.avoid.includes(e) ? -1 : 0;
    const fS = fv(DIR_EL[cs]), fF = fv(DIR_EL[cf]);
    const sv = fS * 1.2, fvv = fF * 0.6;
    const word = (f, zh, en) => f >= 1 ? T("是喜用", "is favourable") : f > 0 ? T("是次喜", "is mildly favourable") : f < 0 ? T("是忌神", "is unfavourable") : T(zh, en);
    parts.bazi = sv + fvv;
    notes.push({ v: sv, text: T(`坐方五行${CAL.elName(DIR_EL[cs])}${word(fS, "对八字中性", "is neutral")}`, `Sitting element ${CAL.elName(DIR_EL[cs])} ${word(fS, "对八字中性", "is neutral")} for BaZi`) });
    if (fvv) notes.push({ v: fvv, text: T(`向方五行${CAL.elName(DIR_EL[cf])}${word(fF, "", "")}`, `Facing element ${CAL.elName(DIR_EL[cf])} ${word(fF, "", "")}`) });
    const zw = ch.zw;
    if (zw) {
      const zm = ZW.matchHouse(zw, { faceDir, sitDir, flip });
      parts.ziwei = zm.pts / 2;
      for (const n of zm.notes) notes.push({ v: n.pts / 2, text: n.text });
      // matchHouse 把紫微这一项封顶在 ±4（这里折半 = ±2）：多出来的分单独列一行，列出来的分加起来才等于合计
      const over = zm.notes.reduce((s, n) => s + n.pts, 0) / 2 - parts.ziwei;
      if (Math.abs(over) > 1e-9) notes.push({ v: -over, text: T(`紫微这一项最多算 ±2，多出的 ${sgn(over)} 不计`, `Zi Wei counts at most ±2 here; the extra ${sgn(over)} is dropped`) });
    }
    const vals = Object.values(parts), total = vals.reduce((s, v) => s + v, 0);
    const pos = vals.filter(v => v >= 0.5).length, neg = vals.filter(v => v <= -0.5).length;
    return { faceDir, sitDir, parts, total, notes, conflict: pos > 0 && neg > 0, houseScore: flip ? fs.flip : fs.std };
  }

  // ---------- 居住地：长期住在出生地以外（例如北半球出生、以后几十年住南半球）----------
  // 本命盘（八字四柱、大运、紫微命盘、七政四余、西洋本命盘、八宅命卦）按出生那一刻和出生地定，搬家不会改变。
  // 跟着居住地变的：① 当地日期（流日、农历日子按当地时钟换日）；② 居住地在出生地的哪个方向、冷暖（八字喜用方位、调候）；
  // ③ 南半球“月令对调”一派会把当地的流月对调（有争议）；④ 西洋的搬迁盘（同一出生时刻换成居住地的经纬度）和太阳回归盘（生日那天人在哪里）；
  // ⑤ 房子的方位（南半球要不要对调，在第 3 步和风水页已经并排算）。
  const RAD = Math.PI / 180;
  // 两地距离（大圆，公里）和地图上的方向（恒向线：一直朝同一个罗盘方向走的那条线，和平常说“往南、往东”一致）
  function geoLeg(lat1, lng1, lat2, lng2) {
    const p1 = lat1 * RAD, p2 = lat2 * RAD;
    let dl = (lng2 - lng1) * RAD;
    if (Math.abs(dl) > Math.PI) dl -= Math.sign(dl) * 2 * Math.PI;
    const dpsi = Math.log(Math.tan(Math.PI / 4 + p2 / 2) / Math.tan(Math.PI / 4 + p1 / 2));
    const c = Math.acos(Math.min(1, Math.max(-1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl))));
    return { deg: AS.norm(Math.atan2(dl, dpsi) / RAD), km: c * 6371 };
  }
  // 冷暖只按纬度粗分：2 = 热带，1 = 温暖，0 = 温和，−1 = 偏冷，−2 = 寒冷（没算海拔、洋流）
  const warmth = lat => { const a = Math.abs(lat); return a < 23.5 ? 2 : a < 35 ? 1 : a < 45 ? 0 : a < 55 ? -1 : -2; };
  const WARM_NAME = { 2: ["炎热（热带）", "hot (tropical)"], 1: ["温暖", "warm"], 0: ["温和、四季分明", "temperate"], "-1": ["偏冷", "cool"], "-2": ["寒冷", "cold"] };
  const warmName = w => T(WARM_NAME[w][0], WARM_NAME[w][1]);
  // 当地季节（按月份和南北半球）
  function seasonAt(month, lat) {
    if (Math.abs(lat) < 23.5) return T("热带，四季不明显", "tropical, little seasonal change");
    const s = [3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3][month - 1];   // 北半球：0 春 1 夏 2 秋 3 冬
    const k = lat < 0 ? (s + 2) % 4 : s;
    return T(["春", "夏", "秋", "冬"][k], ["spring", "summer", "autumn", "winter"][k]);
  }
  // 南半球“月令对调”：月支换成对冲的地支，月干按五虎遁重排（和 calendar.js 里出生在南半球的对调一样）
  function flipMonth(yearP, monthP) {
    const k = mod(monthP.branch - 2, 12), k2 = (k + 6) % 12, st = ((yearP.stem % 5) * 2 + 2 + k2) % 10;
    return CAL.gz(CAL.gzIndex(st, (k2 + 2) % 12));
  }
  // 行星落在上升 / 下降 / 天顶 / 天底附近（5° 以内）：在这个地方特别突出
  const ANGLE_PLANET = { sun: 0.5, moon: 0.3, mercury: 0.2, venus: 1, mars: -0.6, jupiter: 1, saturn: -0.8, uranus: -0.3, neptune: -0.3, pluto: -0.5 };
  function angularPlanets(nat) {
    if (!nat || nat.pts.asc == null) return [];
    const out = [];
    for (const b of AS.BODY_ORDER) for (const [lon, k] of [[nat.pts.asc, "asc"], [nat.pts.asc + 180, "dsc"], [nat.pts.mc, "mc"], [nat.pts.mc + 180, "ic"]]) {
      const orb = Math.abs(AS.angDiff(nat.pts[b], lon));
      if (orb <= 5) out.push({ body: b, angle: k, orb, v: ANGLE_PLANET[b] });
    }
    return out.sort((x, y) => x.orb - y.orb);
  }
  // 最近一次太阳回归（太阳回到出生时的黄经；每年生日前后）
  // 一致性：本命盘的太阳 = AS.positions → AS.lonAt("sun") = CAL.sunLongitude(AS.jdeOf(ms))（已含章动和光行差，不再另加 dpsi）；
  //   AS.jdeOf 和 CAL.sunLongitudeAt 用同一个 ΔT 表和同一个年份换算，所以这里求出的回归时刻和出生时的太阳黄经是同一个参照系
  function solarReturn(birthMs, sunLon, nowMs) {
    const Y = 365.2422 * DAY, lonAt = ms => CAL.sunLongitude(AS.jdeOf(ms));
    const solve = k => { let ms = birthMs + k * Y; for (let i = 0; i < 5; i++) ms += AS.angDiff(sunLon, lonAt(ms)) / 0.98565 * DAY; return ms; };
    let k = Math.floor((nowMs - birthMs) / Y), ms = solve(k);
    if (ms > nowMs) ms = solve(k - 1);
    return ms;
  }
  function residence(ch, rp, nowMs = Date.now()) {
    const bp = ch.place, a = ch.an, out = { from: bp, to: rp, items: [] };
    const fv = e => a.fav.includes(e) ? 1 : (a.fav2 || []).includes(e) ? 0.5 : a.avoid.includes(e) ? -1 : 0;
    const hasB = bp.lat != null && bp.lng != null;
    out.crossEq = hasB && (bp.lat < 0) !== (rp.lat < 0);
    out.tzDiffMin = CAL.tzOffsetMin(rp.tz, nowMs) - CAL.tzOffsetMin(bp.tz, nowMs);
    // ① 八字：居住地在出生地的哪个方向（喜用方位）
    if (hasB) {
      const g = geoLeg(bp.lat, bp.lng, rp.lat, rp.lng);
      out.km = g.km; out.bearing = g.deg; out.dir = Math.floor(AS.norm(g.deg + 22.5) / 45);
      if (g.km >= 300) {
        const el = DIR_EL[out.dir], f = fv(el);
        out.dirEl = el;
        out.items.push({ key: "dir", v: f,
          text: T(`居住地在出生地的${dirName(out.dir)}方（约 ${Math.round(g.km).toLocaleString()} 公里）：${dirName(out.dir)}属${CAL.elName(el)}，${f > 0 ? "是你的喜用，往这个方向发展传统上认为有利" : f < 0 ? "是你的忌神，传统上认为往这个方向发展要多费力" : "对你的八字是平的"}`,
                  `Your home is ${dirName(out.dir)} of your birthplace (~${Math.round(g.km).toLocaleString()} km): ${dirName(out.dir)} is ${CAL.elName(el)}, ${f > 0 ? "a favourable element — traditionally a good direction to build your life in" : f < 0 ? "an unfavourable element — traditionally a harder direction" : "neutral for your chart"}`) +
                (out.crossEq && (out.dir === 0 || out.dir === 4) ? T("（跨过了赤道：对调一派认为南半球太阳在北边，南北的五行要对调，按那派这一项要反过来看）", " (you crossed the equator: the flip school swaps north and south in the southern hemisphere, which would reverse this item)") : "") });
      }
    }
    // ② 八字：冷暖（调候）
    if (hasB) {
      const wb = warmth(bp.lat), wr = warmth(rp.lat), d = Math.sign(wr - wb);
      const tropB = Math.abs(bp.lat) < 23.5, tropR = Math.abs(rp.lat) < 23.5;
      out.warmB = wb; out.warmR = wr; out.tropicalB = tropB; out.tropicalR = tropR;
      const needWarm = a.tiaohou === 1 || a.fav.includes(1), needCool = a.tiaohou === 4 || a.fav.includes(4);
      let v = 0;
      if (d) { if (needWarm) v += d; if (needCool) v -= d; if (a.avoid.includes(1)) v -= d * 0.5; if (a.avoid.includes(4)) v += d * 0.5; }
      v = Math.max(-1, Math.min(1, v));
      const need = needWarm && !needCool ? T("你的八字需要暖（火）", "your chart wants warmth (Fire)") : needCool && !needWarm ? T("你的八字需要润、降温（水）", "your chart wants cooling (Water)") : T("你的八字对冷暖要求不明显", "your chart has no strong need for heat or cold");
      // 热带没有温带那种冬夏：两地都在热带就直说；一边在热带，提醒冷暖只按纬度粗看；出生地热带而调候被跳过，也说明
      const tropNote = tropB && tropR ? T("（两地都在热带，四季不明显）", " (both places are tropical, with little seasonal change)")
        : tropB || tropR ? T(`（${tropB ? "出生地" : "居住地"}在热带，没有温带的冬夏，冷暖只按纬度粗看）`, ` (${tropB ? "your birthplace" : "your home"} is tropical — no temperate winter or summer, so warmth is judged by latitude only)`) : "";
      const skipNote = a.localSeasonSkipped === "tropical" ? T("；出生地在热带，“按当地季节调候”没有用", "; born in the tropics, so the local-season climate rule was not applied") : "";
      out.items.push({ key: "climate", v,
        text: (!d ? T(`两地冷暖差不多（${warmName(wb)}）：调候没有明显变化`, `Similar climate (${warmName(wb)}): no real change for the climate balance`)
          : T(`出生地${warmName(wb)}，居住地${warmName(wr)}（${d > 0 ? "更暖" : "更冷"}）；${need}，${v > 0 ? "所以换到这里是帮你" : v < 0 ? "所以这里的气候不太帮你" : "影响不大"}`,
              `Birthplace ${warmName(wb)}, home ${warmName(wr)} (${d > 0 ? "warmer" : "cooler"}); ${need}, ${v > 0 ? "so the move helps" : v < 0 ? "so this climate doesn't help much" : "so little effect"}`)) + tropNote + skipNote });
    }
    // ③ 南半球流月对调（只对住在南半球温带的人列出来；主看不对调）。热带（例如达尔文）没有冬夏可对调：monthsTropical = true，不列
    if (rp.lat < 0 && Math.abs(rp.lat) < 23.5) out.monthsTropical = true;
    else if (rp.lat < 0) {
      // 按居住地时区算“这个月”和每月 15 日中午（浏览器时区和居住地不同时也不会差一个月）
      const [Y0, M0] = ymdIn(new Date(nowMs), rp.tz);
      let useTz = null;
      if (rp.tz) { try { CAL.tzOffsetMin(rp.tz, nowMs); useTz = rp.tz; } catch (e) { useTz = null; } }
      out.months = Array.from({ length: 12 }, (_, i) => {
        const yy = Y0 + Math.floor((M0 - 1 + i) / 12), mm = ((M0 - 1 + i) % 12) + 1;
        const dt = useTz ? new Date(CAL.localToUtc(yy, mm, 15, 12, 0, useTz)) : new Date(yy, mm - 1, 15, 12);
        const P = pillarsOn(dt, useTz || undefined), fm = flipMonth(P.year, P.month);
        const tStd = baziPeriod(ch, P.month, "month", dt.getTime()).topics.overall, tFlip = baziPeriod(ch, fm, "month", dt.getTime()).topics.overall;
        return { dt, std: P.month, flip: fm, season: seasonAt(mm, rp.lat), vStd: tStd.v, vFlip: tFlip.v, tStd, tFlip };
      });
    }
    // ④ 紫微：迁移宫（在外地、离乡发展顺不顺）
    if (ch.zw) {
      const zw = ch.zw, c = zw.byPalace.qianyi, why = [];
      const v = Math.max(-1.5, Math.min(1.5, zwPalaceScore(zw, c.branch, [], why)));
      const tianma = [c, zw.byPalace.ming].some(x => x.minors.some(s => s.id === "tianma"));
      const dx = zw.cells.find(x => x.inDaxian) || null;
      out.zw = { cell: c, v, why, tianma, dx };
      out.items.push({ key: "ziwei", v,
        text: T(`迁移宫（管在外地、离乡发展）在${c.branchZh}宫：${why.length ? why.map(w => w.text).join("、") : "没有特别的吉凶星"}${tianma ? "；天马在命宫或迁移宫，命里本来就多走动" : ""}`,
                `Travel palace (life away from home) in ${c.branchPy}: ${why.length ? why.map(w => w.text).join(", ") : "nothing notable"}${tianma ? "; Tian Ma in the Ming or Travel palace — a life with movement" : ""}`) });
    }
    // ⑤ 西洋：搬迁盘、太阳回归盘（要出生时间）
    if (!ch.noTime && ch.natal && ch.natal.pts.asc != null) {
      const sys = (ch.opt && ch.opt.houseSys) || "placidus", ms = ch.natal.ms;
      const rel = AS.natal(ms, rp.lat, rp.lng, sys), angR = angularPlanets(rel);
      const now = new Date(nowMs), noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
      const srMs = solarReturn(ms, ch.natal.pts.sun, nowMs);
      out.west = { rel, angB: angularPlanets(ch.natal), angR,
        year: { birth: westPeriod(ch, noon, "year"), res: westPeriod({ ...ch, natal: rel }, noon, "year") },
        sr: { ms: srMs, here: AS.natal(srMs, rp.lat, rp.lng, sys), home: hasB ? AS.natal(srMs, bp.lat, bp.lng, sys) : null } };
      // 只算搬家带来的变化：在这里新落到角上的行星，减去出生地落在角上、到这里不再突出的
      const angB = out.west.angB, same = (x, y) => x.body === y.body && x.angle === y.angle;
      const gained = angR.filter(x => !angB.some(y => same(x, y))), lost = angB.filter(y => !angR.some(x => same(x, y)));
      const v = Math.max(-1.5, Math.min(1.5, gained.reduce((s, x) => s + x.v, 0) - lost.reduce((s, x) => s + x.v, 0)));
      const ascB = AS.signName(AS.signOf(ch.natal.pts.asc)), ascR = AS.signName(AS.signOf(rel.pts.asc));
      const nm = list => list.map(x => AS.bodyName(x.body)).join(T("、", ", "));
      const bits = [];
      if (gained.length) bits.push(T(`在这里${nm(gained)}落到四个角附近，变得突出`, `${nm(gained)} move onto an angle here and stand out`));
      if (lost.length) bits.push(T(`出生地突出的${nm(lost)}在这里不再落在角上`, `${nm(lost)}, prominent at your birthplace, are no longer on an angle here`));
      if (!bits.length) bits.push(angR.length ? T(`落在角上的行星和出生地一样（${nm(angR)}）`, `the same planets sit on the angles as at birth (${nm(angR)})`) : T("两地都没有行星落在四个角附近", "no planet sits on an angle in either place"));
      out.items.push({ key: "west", v,
        text: T(`搬迁盘：上升星座${ascB === ascR ? `还是${ascB}` : `从${ascB}变成${ascR}`}；${bits.join("；")}`,
                `Relocated chart: rising sign ${ascB === ascR ? `stays ${ascB}` : `${ascB} → ${ascR}`}; ${bits.join("; ")}`) });
      if (ch.qz && ch.qz.ming) out.qzReloc = AS.gongOf(rel.pts.asc, AS.jdeOf(ms), !ch.opt || ch.opt.sidereal !== false);
    }
    // 合起来：和第 2 步一样，只分有利 / 平 / 注意，说法相反就直说
    const vals = out.items.map(x => x.v), pos = vals.filter(v => v >= 0.5).length, neg = vals.filter(v => v <= -0.5).length;
    out.pos = pos; out.neg = neg;
    out.verdict = pos && neg ? "mixed" : pos >= 2 ? "good" : neg >= 2 ? "bad" : pos ? "lean-good" : neg ? "lean-bad" : "flat";
    return out;
  }

  // ---------- 一段时间里的星象：换星座、停滞转向（顺 ↔ 逆）、新月满月 ----------
  // 也就是“上升X座月运”视频按日期列的那些事；fromMs ~ toMs 之间的都列出来，顺逆转向再往后多看 aheadMs（预告）
  const SKY_BODIES = ["sun", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
  // 在 [a, b] 之间找 test 由 false 变 true 的时刻（二分 12 次：6 小时的区间精确到几秒）
  function bisect(a, b, test) { for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (test(m)) b = m; else a = m; } return b; }
  function skyEvents(fromMs, toMs, aheadMs = 0) {
    const STEP = 6 * 3600e3, end = toMs + aheadMs, out = [], at = ms => AS.positions(ms).bodies;
    let t = fromMs, prev = at(t);
    while (t < end) {
      const t2 = Math.min(t + STEP, end), cur = at(t2), main = t < toMs;
      for (const k of SKY_BODIES) {
        const s1 = Math.floor(cur[k].lon / 30);
        if (main && Math.floor(prev[k].lon / 30) !== s1) {
          const ms = bisect(t, t2, m => Math.floor(at(m)[k].lon / 30) === s1);
          if (ms < toMs) out.push({ ms, type: "ingress", body: k, sign: s1, back: AS.angDiff(cur[k].lon, prev[k].lon) < 0 });
        }
        if (k !== "sun" && prev[k].retro !== cur[k].retro) {
          const ms = bisect(t, t2, m => at(m)[k].retro === cur[k].retro), lon = at(ms)[k].lon;
          out.push({ ms, type: cur[k].retro ? "retro" : "direct", body: k, sign: Math.floor(lon / 30), deg: lon % 30, ahead: ms >= toMs });
        }
      }
      if (main) {
        const e0 = AS.norm(prev.moon.lon - prev.sun.lon), e1 = AS.norm(cur.moon.lon - cur.sun.lon), el = m => { const b = at(m); return AS.norm(b.moon.lon - b.sun.lon); };
        const lunation = (type, test) => {
          const ms = bisect(t, t2, test); if (ms >= toMs) return;
          const b = at(ms), lon = type === "new" ? b.sun.lon : b.moon.lon;
          // 太阳离月亮交点很近 = 日食 / 月食（日食约 16° 以内、月食约 11° 以内必有，粗算）
          const dn = Math.min(Math.abs(AS.angDiff(b.sun.lon, b.meanNode.lon)), Math.abs(AS.angDiff(b.sun.lon, AS.norm(b.meanNode.lon + 180))));
          out.push({ ms, type, body: "moon", sign: Math.floor(lon / 30), deg: lon % 30, eclipse: dn < (type === "new" ? 16 : 11) });
        };
        if (e0 > 270 && e1 < 90) lunation("new", m => el(m) < 90);
        if (e0 < 180 && e1 >= 180) lunation("full", m => el(m) >= 180);
      }
      prev = cur; t = t2;
    }
    return out.sort((x, y) => x.ms - y.ms);
  }
  // 上升点离星座交界多近：出生时间早 / 晚几分钟就会换一个上升星座（出生时间常常是约的）
  function ascEdge(ms, lat, lng, maxMin = 60) {
    const sign = AS.signOf(AS.angles(ms, lat, lng).asc);
    const find = dir => { for (let m = 1; m <= maxMin; m++) { const s = AS.signOf(AS.angles(ms + dir * m * 60000, lat, lng).asc); if (s !== sign) return { min: m, sign: s }; } return null; };
    return { sign, later: find(1), earlier: find(-1) };
  }

  window.GEPFortune = {
    TOPICS, TOPIC_NAMES, topicName, SYSTEMS, SYSTEM_NAMES, sysName, DIR_EL, dirName, mirror, KUA_ROLE, JIANCHU,
    chong, he6, hai, sanhe, xing, kuaOf, kuaRole, luckPillars, buildChart, pillarsOn, lunarOn,
    baziPeriod, zwPeriod, qzPeriod, westPeriod, period, pickDays, directions, yearSectors, houseFit, sgn,
    residence, flipMonth, seasonAt, warmth, warmName, angularPlanets, solarReturn, geoLeg, skyEvents, ascEdge
  };
})();
