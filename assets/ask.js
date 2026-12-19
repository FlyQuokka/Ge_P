// 命理页第 5 步「提问模式」（2026-12-03 加入）：
//   ① 用户写下发生过的事（结婚、生孩子、搬家、换工作……）：每件事看四种方法在那个时间有没有对应的“应期”信号，
//      再和前后 11 年、前后 25 个月比一比排第几——不只看“有没有信号”（几乎每年都能找到一点），要看“是不是比平常强”；
//   ② 多件事合起来（样本越多越可信）：哪种方法、哪种设置（七政恒星 / 回归、罗计、西洋宫位制和搬迁盘、南半球流月对调）、
//      哪个出生时间对这个人最准，并和“随便挑日子也会碰上”的机会比；
//   ③ 往后看：同类信号下一次强的月份（按 ② 的结果给各方法加权），每月要注意什么、穿什么颜色、适合什么工作、找什么样的对象；
//   ④ 伴侣合盘（八字、紫微、七政、西洋）；⑤ 把一句话（中文或英文）拆成事件、家人出生资料或问题。
// 依赖 calendar.js、ziwei.js、astro.js、birth.js、fortune.js。放置位置：仓库里的 assets/ask.js
// 隐私：事件和出生资料一样只在浏览器里算；第 1 步勾选“记住”才和出生资料一起存在这台设备上。
(function () {
  "use strict";
  const CAL = window.GEPCal, ZW = window.GEPZiwei, AS = window.GEPAstro, F = window.GEPFortune, B = window.GEPBirth;
  const T = (zh, en) => (window.T ? window.T(zh, en) : zh);
  const mod = (n, m) => ((n % m) + m) % m;
  const DAY = 86400000, YEAR = 365.2422 * DAY;
  const r6 = v => Math.round(v * 1e6) / 1e6;
  const BZ = b => CAL.BRANCHES[b];
  const withGong = s => (s.endsWith("宫") ? s : s + "宫");
  const SYSTEMS = F.SYSTEMS;

  // ---------- 事件类型 ----------
  // topic：第 2 步的哪个话题（看那段时间命理说吉还是凶）
  const TYPES = [
    ["marry", "结婚 / 领证", "Marriage", "love"],
    ["romance", "恋爱 / 认识对象", "New relationship", "love"],
    ["breakup", "分手 / 离婚", "Break-up / divorce", "love"],
    ["child", "怀孕 / 生孩子", "Pregnancy / a child born", "overall"],
    ["move", "搬家 / 租房", "Moving house / renting", "home"],
    ["relocate", "出国 / 移居 / 换城市", "Moving abroad or to another city", "home"],
    ["buyhome", "买房 / 置业", "Buying a home", "home"],
    ["job", "入职 / 换工作 / 创业", "New job / job change / own business", "career"],
    ["promo", "升职 / 加薪", "Promotion / pay rise", "career"],
    ["jobloss", "离职 / 失业", "Leaving or losing a job", "career"],
    ["study", "考试 / 升学 / 毕业", "Exams / study / graduation", "career"],
    ["health", "生病 / 手术 / 受伤", "Illness / surgery / injury", "health"],
    ["gain", "进财 / 投资赚钱", "Windfall / investment gain", "wealth"],
    ["loss", "破财 / 亏钱", "Money loss", "wealth"],
    ["other", "其他大事", "Other major event", "overall"]
  ].map(([id, zh, en, topic]) => ({ id, zh, en, topic }));
  const TYPE = Object.fromEntries(TYPES.map(t => [t.id, t]));
  const typeName = id => (TYPE[id] ? T(TYPE[id].zh, TYPE[id].en) : id);
  const LOVE = new Set(["marry", "romance", "breakup"]);
  const MOVES = new Set(["move", "relocate"]);

  // ---------- 缓存（行星位置、七政、干支、农历只和日期有关，和是谁的盘无关）----------
  const POS = new Map(), QZC = new Map(), PIL = new Map(), LUN = new Map();
  const cacheGet = (map, k, fn) => { let v = map.get(k); if (v === undefined) { v = fn(); if (map.size > 6000) map.clear(); map.set(k, v); } return v; };
  const ymdKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const posAt = ms => cacheGet(POS, ms, () => AS.positions(ms).bodies);
  const qzAt = (ms, sid, nl) => cacheGet(QZC, `${ms}|${sid ? 1 : 0}${nl ? 1 : 0}`, () => AS.qizheng(ms, null, null, { sidereal: sid, newLuoJi: nl }).bodies);
  // 时区（Wave 2B）：干支、农历按“那个地方那一天的中午”取，时区默认用命盘的出生地（ch.place.tz），写错 / 没有时退回浏览器时区。
  //   用户写的日期 = dt 在浏览器里的年月日；有时区时换成那个时区同一天的中午再查（不会因为时差跨到前一天 / 后一天）
  const TZOK = new Map();
  const tzOk = tz => {
    if (!tz) return null;
    if (!TZOK.has(tz)) { let ok = tz; try { CAL.tzOffsetMin(tz, Date.now()); } catch (e) { ok = null; } TZOK.set(tz, ok); }
    return TZOK.get(tz);
  };
  const chTz = (ch, v) => tzOk((v && v.tz) || (ch && ch.place && ch.place.tz) || null);
  const noonIn = (dt, tz) => (tz && CAL.localToUtc ? new Date(CAL.localToUtc(dt.getFullYear(), dt.getMonth() + 1, dt.getDate(), 12, 0, tz)) : dt);
  const pilAt = (dt, tz) => cacheGet(PIL, `${ymdKey(dt)}|${tz || ""}`, () => (tz ? F.pillarsOn(noonIn(dt, tz), tz) : F.pillarsOn(dt)));
  const lunAt = (dt, tz) => cacheGet(LUN, `${ymdKey(dt)}|${tz || ""}`, () => (tz ? F.lunarOn(noonIn(dt, tz), tz) : F.lunarOn(dt)));

  // ============================================================
  //  一、各方法的“应期”信号：某个时间（流年 / 流月）对某类事有多少“引动”
  //  这里只算“动不动”（有没有被引动），不算吉凶；吉凶另外用第 2 步的话题打分看
  // ============================================================
  const HONGLUAN = yb => mod(3 - yb, 12);   // 红鸾：子年生人在卯，逆行
  const TIANXI = yb => mod(9 - yb, 12);     // 天喜：红鸾的对宫
  const TAOHUA = [9, 6, 3, 0], YIMA = [2, 11, 8, 5];   // 同 fortune.js：按地支 % 4 分组
  const WENCHANG = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];    // 文昌（按日干）：甲巳 乙午 丙申 丁酉 戊申 己酉 庚亥 辛子 壬寅 癸卯
  const stemHe = (a, b) => mod(a - b, 10) === 5;       // 天干五合：甲己、乙庚、丙辛、丁壬、戊癸
  const stemClash = (a, b) => Math.abs(a - b) === 6;
  const relOf = g => Math.floor(g / 2);                // 十神分类：0 比劫 1 食伤 2 财 3 官杀 4 印

  // ---------- 八字 ----------
  function sigBazi(ch, dt, type, level, v = {}) {
    const P0 = pilAt(dt, chTz(ch, v)), nat = ch.b.pillars, dm = nat.day.stem, g = ch.gender, a = ch.an;
    const P = level === "year" ? P0.year : v.flipMonth ? F.flipMonth(P0.year, P0.month) : P0.month;
    const out = [], push = (w, zh, en) => out.push({ w, text: T(zh, en) });
    const LVn = level === "year" ? T(`流年${P.name}`, `Year ${CAL.gzText(P)}`) : T(`流月${P.name}${v.flipMonth ? "（对调后）" : ""}`, `Month ${CAL.gzText(P)}${v.flipMonth ? " (flipped)" : ""}`);
    const hid = CAL.HIDDEN[P.branch];
    const gS = CAL.tenGod(dm, P.stem), gB = CAL.tenGod(dm, hid[0]);
    const gods = [[gS, T("天干", "stem"), 1], [gB, T("地支本气", "branch"), 0.8], ...hid.slice(1).map(s => [CAL.tenGod(dm, s), T("地支藏干", "hidden stem"), 0.3])];
    // 某类十神出现在天干 / 地支 / 藏干：取最明显的一处
    const godHit = (test, base, zh, en) => {
      let best = null;
      for (const [x, where, w] of gods) { const f = test(x); if (f && (!best || w * f > best.w)) best = { w: w * f, x, where }; }
      if (best) push(base * best.w, `${LVn}：${best.where}是${CAL.tenName(best.x)}${zh}`, `${LVn}: ${CAL.tenName(best.x)} in the ${best.where}${en}`);
    };
    const rel = key => {
      const np = nat[key]; if (!np) return {};
      const x = P.branch, y = np.branch;
      return { he: F.he6(x, y), san: F.sanhe(x, y), chong: F.chong(x, y), xing: F.xing(x, y), hai: F.hai(x, y), same: x === y, nb: y, ns: np.stem };
    };
    const rD = rel("day"), rM = rel("month"), rY = rel("year"), rH = rel("hour");
    const yb = nat.year.branch, db = nat.day.branch, pb = P.branch, pbz = BZ(pb);
    const spouseRel = g === "M" ? 2 : g === "F" ? 3 : null, childRel = g === "M" ? 3 : g === "F" ? 1 : null;
    const isTaohua = pb === TAOHUA[yb % 4] || pb === TAOHUA[db % 4], isYima = pb === YIMA[yb % 4] || pb === YIMA[db % 4];
    const fv = e => (a.fav.includes(e) ? 1 : (a.fav2 || []).includes(e) ? 0.5 : a.avoid.includes(e) ? -1 : 0);
    const t = type;
    if (t === "marry" || t === "romance") {
      if (spouseRel != null) godHit(x => relOf(x) === spouseRel ? (t === "marry" ? (x % 2 ? 1 : 0.7) : 1) : 0, 1,
        g === "M" ? "（男命以财星为妻：配偶星出现）" : "（女命以官星为夫：配偶星出现）", " (your spouse star appears)");
      if (rD.he) push(1, `${pbz}和日支${BZ(rD.nb)}六合：夫妻宫逢合`, `${CAL.BRANCHES_PY[pb]} combines with your day branch (spouse palace)`);
      else if (rD.san) push(0.5, `${pbz}和日支${BZ(rD.nb)}三合：夫妻宫逢合`, `${CAL.BRANCHES_PY[pb]} is in triple harmony with your day branch`);
      if (rD.chong) push(0.8, `${pbz}冲日支${BZ(rD.nb)}：夫妻宫被冲动（传统说“冲动婚姻宫”也主婚动）`, `${CAL.BRANCHES_PY[pb]} clashes your day branch: the spouse palace is stirred`);
      if (rD.same) push(0.4, `${pbz}和日支相同（伏吟）：夫妻宫被引动`, `Same branch as your day branch: the spouse palace is triggered`);
      if (stemHe(P.stem, dm)) push(0.7, `天干${CAL.STEMS[P.stem]}合日干${CAL.STEMS[dm]}：主有合、有缘`, `The stem combines with your Day Master: a bond forms`);
      if (pb === HONGLUAN(yb)) push(1, `${pbz}是你的红鸾星（属${CAL.ZODIAC[yb]}的人红鸾在${BZ(HONGLUAN(yb))}）：主婚恋喜事`, `${CAL.BRANCHES_PY[pb]} is your Hong Luan (romance) star`);
      if (pb === TIANXI(yb)) push(0.8, `${pbz}是你的天喜星：主喜事`, `${CAL.BRANCHES_PY[pb]} is your Tian Xi (celebration) star`);
      if (isTaohua) push(t === "romance" ? 1 : 0.6, `${pbz}是你的桃花：异性缘旺`, `${CAL.BRANCHES_PY[pb]} is your Peach Blossom`);
    } else if (t === "breakup") {
      if (rD.chong) push(1, `${pbz}冲日支${BZ(rD.nb)}：夫妻宫被冲`, `Clashes your day branch (spouse palace)`);
      if (rD.xing) push(0.6, `${pbz}和日支相刑：口角、不和`, `Punishment with your day branch: quarrels`);
      if (rD.hai) push(0.6, `${pbz}和日支相害：暗中不顺`, `Harm with your day branch: hidden friction`);
      if (g === "M") godHit(x => (x === 1 ? 1 : x === 0 ? 0.6 : 0), 0.8, "（比劫夺财：男命妻星受克）", " (Rob Wealth presses on the wife star)");
      if (g === "F") godHit(x => (x === 3 ? 1 : 0), 0.8, "（伤官见官：女命夫星受克）", " (Hurting Officer strikes the husband star)");
      if (isTaohua) push(0.3, `${pbz}是桃花：外面的缘分多`, `Peach Blossom: outside attractions`);
    } else if (t === "child") {
      if (childRel != null) godHit(x => (relOf(x) === childRel ? 1 : 0), 1, g === "M" ? "（男命以官杀为子女星）" : "（女命以食伤为子女星）", " (your children star appears)");
      if (rH.he) push(0.8, `${pbz}合时支${BZ(rH.nb)}：子女宫逢合`, `Combines with your hour branch (children palace)`);
      else if (rH.san) push(0.4, `${pbz}和时支三合：子女宫逢合`, `Triple harmony with your hour branch (children palace)`);
      if (rH.chong) push(0.6, `${pbz}冲时支${BZ(rH.nb)}：子女宫被冲动`, `Clashes your hour branch (children palace)`);
      if (pb === TIANXI(yb)) push(0.5, `${pbz}是你的天喜星：主添丁喜事`, `Tian Xi (celebration) star`);
      if (pb === HONGLUAN(yb)) push(0.3, `${pbz}是你的红鸾星`, `Hong Luan star`);
      if (rD.he) push(0.3, `${pbz}合日支：家里和合、添人`, `Combines with your day branch: the family grows`);
    } else if (t === "move" || t === "relocate") {
      if (isYima) push(t === "relocate" ? 1.2 : 1, `${pbz}是你的驿马：主走动、搬迁、出远门`, `${CAL.BRANCHES_PY[pb]} is your Travelling Horse: moves and travel`);
      if (rM.chong) push(0.8, `${pbz}冲月支${BZ(rM.nb)}：门户、生活环境变动`, `Clashes your month branch: your surroundings change`);
      if (rD.chong) push(0.5, `${pbz}冲日支：自身坐下被冲动`, `Clashes your day branch: you are uprooted`);
      if (rY.chong) push(0.5, `${pbz}冲年支（冲太岁）：离祖、离乡`, `Clashes your year branch: leaving your roots`);
      if (t === "move") godHit(x => (relOf(x) === 4 ? 1 : 0), 0.4, "（印星：住处、文书）", " (Resource: home and paperwork)");
      if (rM.same || rD.same) push(0.3, `${pbz}伏吟：反复、来回搬`, `Repeat branch: back-and-forth moves`);
    } else if (t === "buyhome") {
      godHit(x => (relOf(x) === 4 ? 1 : 0), 1, "（印星：房产、文书、合同）", " (Resource: property and contracts)");
      godHit(x => (relOf(x) === 2 ? 1 : 0), 0.5, "（财星：大笔花钱置产）", " (Wealth: a big purchase)");
      if (rM.he || rD.he) push(0.4, `${pbz}合${rM.he ? "月支" : "日支"}：安定下来`, `Combines with your ${rM.he ? "month" : "day"} branch: settling down`);
      if (isYima) push(0.3, `${pbz}是驿马：换住处`, `Travelling Horse: a change of home`);
    } else if (t === "job" || t === "promo" || t === "jobloss") {
      godHit(x => (relOf(x) === 3 ? (t === "promo" ? (x === 7 ? 1 : 0.7) : 1) : 0), t === "promo" ? 1 : 0.9, "（官杀：职位、上司、责任）", " (Power: position, bosses, duty)");
      if (t !== "promo") godHit(x => (x === 3 ? 1 : x === 2 ? 0.6 : 0), t === "jobloss" ? 1 : 0.5, "（食伤：想变动、不服管）", " (Output: restless, independent)");
      if (t === "promo") godHit(x => (relOf(x) === 4 ? 1 : 0), 0.7, "（印星：资历、提拔）", " (Resource: credentials, sponsorship)");
      if (t === "jobloss" && ["year", "month", "hour"].some(k => nat[k] && CAL.tenGod(dm, nat[k].stem) === 7) && (gS === 3 || gB === 3))
        push(0.5, "伤官见官：和上司、规矩冲突", "Hurting Officer meets Officer: clashes with bosses");
      if (rM.chong) push(t === "promo" ? 0.4 : 0.9, `${pbz}冲月支${BZ(rM.nb)}：工作环境变动`, `Clashes your month branch: your work setting changes`);
      if (rM.he) push(0.4, `${pbz}合月支：工作上有新的结合`, `Combines with your month branch: a new working tie`);
      if (isYima && t === "job") push(0.5, `${pbz}是驿马：换地方、换岗位`, `Travelling Horse: a change of place or role`);
    } else if (t === "study") {
      godHit(x => (relOf(x) === 4 ? 1 : 0), 1, "（印星：读书、考试、证书）", " (Resource: study, exams, credentials)");
      if (pb === WENCHANG[dm]) push(0.8, `${pbz}是你的文昌：利考试、读书`, `${CAL.BRANCHES_PY[pb]} is your Wen Chang (study) star`);
      godHit(x => (x === 2 ? 1 : 0), 0.4, "（食神：才华发挥）", " (Eating God: talent shows)");
      godHit(x => (x === 7 ? 1 : 0), 0.4, "（正官：功名）", " (Direct Officer: recognition)");
    } else if (t === "health") {
      if (rD.chong) push(0.8, `${pbz}冲日支${BZ(rD.nb)}：身体、作息受冲`, `Clashes your day branch: body and routine are disturbed`);
      if (rD.chong && stemClash(P.stem, rD.ns)) push(1, "天克地冲日柱：特别要注意安全和健康", "Stem and branch both clash your day pillar");
      if (rD.xing) push(0.6, `${pbz}刑日支：注意意外、手术`, `Punishment with your day branch: accidents, surgery`);
      if (rY.chong) push(0.4, `${pbz}冲年支（冲太岁）`, `Clashes your year branch`);
      if (level === "year" && rY.same) push(0.3, "值太岁（本命年）", "Your own zodiac year");
      godHit(x => (x === 6 ? 1 : 0), 0.5, "（七杀：压力、伤病）", " (Seven Killings: strain and injury)");
      if (fv(CAL.stemEl(P.stem)) < 0 && fv(CAL.BRANCH_EL[pb]) < 0) push(0.6, "天干地支都是你的忌神：容易劳累", "Stem and branch are both unfavourable: easily worn out");
    } else if (t === "gain") {
      godHit(x => (relOf(x) === 2 ? 1 : 0), 1, "（财星：进财）", " (Wealth star: income)");
      godHit(x => (relOf(x) === 1 ? 1 : 0), 0.4, "（食伤生财：靠本事赚钱）", " (Output feeds wealth)");
      if (fv((a.dmEl + 2) % 5) > 0 && (relOf(gS) === 2 || relOf(gB) === 2)) push(0.3, "财星是你的喜用", "Wealth is a favourable element for you");
    } else if (t === "loss") {
      godHit(x => (x === 1 ? 1 : x === 0 ? 0.6 : 0), 1, "（比劫：钱被分走、破财）", " (Rob Wealth: money slips away)");
      if (fv((a.dmEl + 2) % 5) < 0 && (relOf(gS) === 2 || relOf(gB) === 2)) push(0.4, "财星是你的忌神：为钱所累", "Wealth is unfavourable for you: money trouble");
      if (rD.chong) push(0.3, `${pbz}冲日支`, `Clashes your day branch`);
    } else {
      for (const [key, r, zh, en] of [["year", rY, "年支", "year"], ["month", rM, "月支", "month"], ["day", rD, "日支", "day"], ["hour", rH, "时支", "hour"]]) {
        if (r.chong) push(0.4, `${pbz}冲${zh}`, `Clashes your ${en} branch`);
        if (r.he) push(0.3, `${pbz}合${zh}`, `Combines with your ${en} branch`);
      }
      if (isYima) push(0.3, `${pbz}是驿马`, `Travelling Horse`);
    }
    // 流年再看大运：换大运那一年前后常有大事；这步大运本身带不带配偶星、子女星
    if (level === "year" && ch.luck) {
      const ms = dt.getTime(), chg = ch.luck.list.find(x => Math.abs(x.from - ms) < 0.75 * YEAR);
      if (chg && !["study", "gain", "loss"].includes(t)) push(0.5, `换大运（约 ${Math.round(chg.age)} 岁换到${chg.p.name}）：人生换一段节奏，大事常在交运前后`, `A new 10-year luck pillar (${CAL.gzText(chg.p)}, from about age ${Math.round(chg.age)}): big events often come around the change`);
      const dy = ch.luck.at(ms), want = LOVE.has(t) && t !== "breakup" ? spouseRel : t === "child" ? childRel : null;
      if (dy && want != null && [dy.p.stem, CAL.HIDDEN[dy.p.branch][0]].some(s => relOf(CAL.tenGod(dm, s)) === want))
        push(0.3, `所在大运${dy.p.name}带${t === "child" ? "子女星" : "配偶星"}（十年的底色）`, `The current luck pillar ${CAL.gzText(dy.p)} carries your ${t === "child" ? "children" : "spouse"} star`);
    }
    return out;
  }

  // ---------- 紫微斗数 ----------
  // 和 fortune.js 的 zwPeriod 一样起流年 / 流月命宫（流月按斗君），只是这里农历日期有缓存
  const PIDX = Object.fromEntries(ZW.PALACES.map((p, i) => [p[0], i]));
  const HUA_N = { lu: 1, quan: 0.7, ke: 0.6, ji: 0.9 }, HUA_F = { lu: 0.6, quan: 0.4, ke: 0.35, ji: 0.6 };
  const HUA_ZH = { lu: "禄", quan: "权", ke: "科", ji: "忌" }, HUA_EN = { lu: "Lu", quan: "Quan", ke: "Ke", ji: "Ji" };
  const ZW_KEYS = { marry: [["fuqi", 1]], romance: [["fuqi", 1]], breakup: [["fuqi", 1]], child: [["zinv", 1]],
    move: [["tianzhai", 1], ["qianyi", 0.7]], relocate: [["qianyi", 1], ["tianzhai", 0.6]], buyhome: [["tianzhai", 1], ["caibo", 0.5]],
    job: [["guanlu", 1], ["qianyi", 0.4]], promo: [["guanlu", 1]], jobloss: [["guanlu", 1]], study: [["guanlu", 1], ["fumu", 0.5]],
    health: [["jie", 1], ["ming", 0.5]], gain: [["caibo", 1]], loss: [["caibo", 1]], other: [["ming", 1]] };
  // 和 Wave 1 的 ziwei.js / fortune.js 同步：闰月十五日及以前算本月、十六日起算下月；四化表跟本命盘选的派别；农历按时区 tz 取
  function zwFlow(ch, dt, level, tz) {
    const zw = ch.zw, L = lunAt(dt, tz === undefined ? chTz(ch) : tzOk(tz)), ys = mod(L.year - 4, 10), yb = mod(L.year - 4, 12);
    const sihuaTab = (ZW.SIHUA_SCHOOLS && ZW.SIHUA_SCHOOLS[zw.sihuaSchool]) || ZW.SIHUA;
    let ming = yb, stem = ys, effM = null;
    if (level === "month") {
      const douJun = mod(yb - (zw.effMonth - 1) + zw.hourBranch, 12);
      effM = L.leap && L.day > 15 ? (L.month % 12) + 1 : L.month;
      ming = mod(douJun + effM - 1, 12); stem = ((ys % 5) * 2 + 2 + effM - 1) % 10;
    }
    const where = sid => (zw.majorPos[sid] != null ? zw.majorPos[sid] : zw.minorPos[sid]);
    const nm = sid => { const i = ZW.MAJOR_INFO[sid] || ZW.MINOR_INFO[sid] || [sid, sid]; return T(i[0], i[1].split(" (")[0]); };
    const hua = sihuaTab[stem].map((sid, i) => [["lu", "quan", "ke", "ji"][i], where(sid), nm(sid)]);
    let dx = null, dxHua = [];
    if (level === "year" && ch.gender) {
      const age = L.year - zw.lunarYear + 1;   // 虚岁按农历新年算（和 fortune.js、remedy.js 一样）
      dx = zw.cells.find(c => age >= c.daxian[0] && age <= c.daxian[1]) || null;
      if (dx) dxHua = sihuaTab[dx.stem].map((sid, i) => [["lu", "quan", "ke", "ji"][i], where(sid), nm(sid)]);
    }
    return { L, yb, ming, stem, effM, hua, dx, dxHua, school: zw.sihuaSchool || "sanhe" };
  }
  function sigZiwei(ch, dt, type, level, v = {}) {
    const zw = ch.zw; if (!zw) return null;
    const fl = zwFlow(ch, dt, level, chTz(ch, v)), out = [], push = (w, zh, en) => out.push({ w, text: T(zh, en) });
    const LV = level === "year" ? T("流年", "yearly ") : T("流月", "monthly ");
    for (const [pid, kw] of ZW_KEYS[type]) {
      const idx = PIDX[pid], nb = zw.byPalace[pid].branch, fb = mod(fl.ming - idx, 12);
      const pz = withGong(ZW.PALACES[idx][1]), pe = ZW.PALACES[idx][2];
      if (fl.ming === nb) push(1.2 * kw, `${LV}命宫走到本命${pz}（${BZ(nb)}）：这段时间的重心就在${pz}的事`, `The ${LV}Ming palace lands on your natal ${pe} palace (${CAL.BRANCHES_PY[nb]})`);
      else if (fl.ming === mod(nb + 6, 12)) push(0.5 * kw, `${LV}命宫在本命${pz}的对宫，正对着${pz}`, `The ${LV}Ming palace faces your natal ${pe} palace`);
      for (const [k, b, star] of fl.hua) {
        if (b === nb) push(HUA_N[k] * kw, `${LV}${star}化${HUA_ZH[k]}进本命${pz}`, `${LV}${star} ${HUA_EN[k]} enters your natal ${pe} palace`);
        else if (b === fb) push(HUA_F[k] * kw, `${LV}${star}化${HUA_ZH[k]}进${LV}${pz}`, `${LV}${star} ${HUA_EN[k]} enters the ${LV}${pe} palace`);
      }
      if (fl.dx) {
        if (fl.dx.branch === nb) push(0.6 * kw, `大限走在本命${pz}（${fl.dx.daxian[0]}–${fl.dx.daxian[1]} 岁这十年）`, `Your decade palace is the natal ${pe} palace (ages ${fl.dx.daxian[0]}–${fl.dx.daxian[1]})`);
        for (const [k, b, star] of fl.dxHua) if (b === nb) push(0.4 * kw, `大限${star}化${HUA_ZH[k]}进本命${pz}`, `Decade ${star} ${HUA_EN[k]} enters your natal ${pe} palace`);
      }
    }
    // 流年红鸾、天喜、天马（按流年地支起）：只在流年看，和【本命】的夫妻 / 命 / 子女 / 迁移宫比。
    //   以前和流年命宫、流年夫妻宫比：流年命宫 = 流年地支 yb，红鸾 = 3 − yb、天喜 = 9 − yb、流年夫妻宫 = yb − 2，
    //   “红鸾在流年命宫”要 2·yb ≡ 3 (mod 12)，“在流年夫妻宫”要 2·yb ≡ 5……都没有整数解，这几条永远不会出现；天马同理。
    //   流月不再挂“流年红鸾”之类的名字（那是整年的星，不是流月的）；流月只看“流月命宫走到本命红鸾 / 天喜 / 天马”
    const nyb = mod(zw.lunarYear - 4, 12), BP = zw.byPalace;
    if (level === "year") {
      const yStar = (b, places, base, zhS, enS, zhWhat, enWhat) => {
        const p = places.find(x => x[0] === b); if (!p) return;
        push(base * p[3], `流年${zhS}（按流年地支${BZ(fl.yb)}起）在${BZ(b)}，落在本命${p[1]}：${zhWhat}`,
          `The year's ${enS} (counted from the year branch) sits in ${CAL.BRANCHES_PY[b]}, your natal ${p[2]} palace: ${enWhat}`);
      };
      const hl = HONGLUAN(fl.yb), tx = TIANXI(fl.yb), ma = YIMA[fl.yb % 4];
      const FQ = [BP.fuqi.branch, "夫妻宫", "Spouse", 1], MG = [BP.ming.branch, "命宫", "Ming", 0.8];
      const ZN = [BP.zinv.branch, "子女宫", "Children", 1], QY = [BP.qianyi.branch, "迁移宫", "Travel", 1];
      if (type === "marry" || type === "romance") {
        yStar(hl, [FQ, MG], 1, "红鸾", "Hong Luan", "主婚恋喜事", "romance and weddings");
        yStar(tx, [FQ, MG], 0.8, "天喜", "Tian Xi", "主喜事", "celebrations");
      }
      if (type === "child") {
        yStar(tx, [ZN, MG], 0.6, "天喜", "Tian Xi", "主添丁", "a new arrival");
        yStar(hl, [ZN, MG], 0.4, "红鸾", "Hong Luan", "喜事", "happy news");
      }
      if (MOVES.has(type)) yStar(ma, [QY, MG], 0.8, "天马", "Tian Ma", "主走动、迁徙", "travel and moves");
    }
    if (type === "marry" || type === "romance") {
      if (fl.ming === HONGLUAN(nyb)) push(0.6, `${LV}命宫走到本命红鸾（${BZ(fl.ming)}）`, `The ${LV}Ming palace reaches your natal Hong Luan`);
      if (fl.ming === TIANXI(nyb)) push(0.5, `${LV}命宫走到本命天喜（${BZ(fl.ming)}）`, `The ${LV}Ming palace reaches your natal Tian Xi`);
    }
    if (MOVES.has(type) && zw.minorPos.tianma === fl.ming) push(0.5, `${LV}命宫走到本命天马（${BZ(fl.ming)}）`, `The ${LV}Ming palace reaches your natal Tian Ma`);
    return out;
  }

  // ---------- 七政四余：行运的星落在本命哪一宫 ----------
  const QZ_KEYS = { marry: [[6, 1], [0, 0.3]], romance: [[6, 1], [4, 0.4], [0, 0.3]], breakup: [[6, 1], [0, 0.3]], child: [[4, 1], [10, 0.3]],
    move: [[3, 1], [8, 0.8]], relocate: [[8, 1], [3, 0.6], [0, 0.3]], buyhome: [[3, 1], [1, 0.5]], job: [[9, 1], [8, 0.3]], promo: [[9, 1], [0, 0.3]],
    jobloss: [[9, 1], [3, 0.3]], study: [[9, 1], [8, 0.4]], health: [[7, 1], [0, 0.6]], gain: [[1, 1], [9, 0.3]], loss: [[1, 1], [7, 0.3]],
    other: [[0, 1], [9, 0.3], [6, 0.3], [3, 0.3]] };
  // 流月不算太阳（Wave 2B）：太阳每年同一天走到同一宫、和本命点成同一个相位，前后 ±12 个月里第 k 个月和第 k±12 个月一模一样——
  //   这是季节的周期，不是这个人的“应期”，留着只会让每年同一个月份显得特别强（七政、西洋都一样）
  const SEASONAL_SKIP = { month: new Set(["sun"]) };
  const QZ_W = { year: { jupiter: 1, saturn: 0.9, luohou: 0.7, jidu: 0.7, ziqi: 0.6, yuebei: 0.5 }, month: { venus: 0.8, mars: 0.8, sun: 0.6, mercury: 0.4 } };
  const QZ_MULT = { marry: { ziqi: 1.4, venus: 1.4, yuebei: 1.1 }, romance: { venus: 1.4, yuebei: 1.3, ziqi: 1.2 }, breakup: { saturn: 1.2, luohou: 1.2, jidu: 1.2, mars: 1.2 },
    child: { jupiter: 1.3, ziqi: 1.2, venus: 1.1 }, health: { saturn: 1.3, mars: 1.3, luohou: 1.2, jidu: 1.2 }, gain: { jupiter: 1.3, venus: 1.2, ziqi: 1.2 },
    loss: { saturn: 1.2, mars: 1.2, jidu: 1.2 }, move: { luohou: 1.2, jidu: 1.2 }, relocate: { luohou: 1.2, jidu: 1.2, saturn: 1.1 } };
  function sigQz(ch, dt, type, level, v = {}) {
    const nat = v.qzNat || ch.qz; if (!nat || !nat.ming) return null;
    const o = v.qzOpt || { sidereal: ch.opt.sidereal !== false, newLuoJi: !!ch.opt.newLuoJi };
    const bodies = qzAt(dt.getTime(), o.sidereal !== false, !!o.newLuoJi), out = [];
    for (const [body, w] of Object.entries(QZ_W[level])) {
      if (SEASONAL_SKIP[level] && SEASONAL_SKIP[level].has(body)) continue;
      const br = bodies[body].gong.branch, h = nat.houseOfBranch(br), kw = (QZ_KEYS[type].find(x => x[0] === h) || [0, 0])[1];
      if (!kw) continue;
      const hn = AS.QZ_HOUSES[h], m = (QZ_MULT[type] || {})[body] || 1;
      out.push({ w: w * kw * m, text: T(`${AS.QZ_BODIES[body][0]}行到${AS.GONG_NAMES[br]}（${BZ(br)}宫）= 你的${withGong(hn[0])}`,
        `${AS.QZ_BODIES[body][1].split(" (")[0]} transits the ${CAL.BRANCHES_PY[br]} (${CAL.BRANCHES[br]}) palace = your ${hn[1]} house`) });
    }
    return out;
  }

  // ---------- 西洋占星：行运过宫、行运和本命点的相位 ----------
  const W_KEYS = {
    marry: { h: { 7: 1, 5: 0.5 }, p: { venus: 1, dsc: 1, moon: 0.5, sun: 0.5 } }, romance: { h: { 5: 1, 7: 0.8 }, p: { venus: 1, dsc: 0.7, moon: 0.5, mars: 0.4 } },
    breakup: { h: { 7: 1, 5: 0.4 }, p: { venus: 1, dsc: 1, moon: 0.6 } }, child: { h: { 5: 1, 4: 0.3 }, p: { moon: 1, jupiter: 0.5, venus: 0.4 } },
    move: { h: { 4: 1, 3: 0.4 }, p: { ic: 1, moon: 0.8 } }, relocate: { h: { 9: 1, 4: 0.8, 1: 0.4 }, p: { ic: 0.8, asc: 0.6, moon: 0.6 } },
    buyhome: { h: { 4: 1, 2: 0.5 }, p: { ic: 1, moon: 0.6, venus: 0.3 } }, job: { h: { 10: 1, 6: 0.6 }, p: { mc: 1, sun: 0.6, saturn: 0.4 } },
    promo: { h: { 10: 1, 6: 0.3 }, p: { mc: 1, sun: 0.7, jupiter: 0.4 } }, jobloss: { h: { 10: 1, 6: 0.6 }, p: { mc: 1, sun: 0.6, saturn: 0.4 } },
    study: { h: { 9: 1, 3: 0.6 }, p: { mercury: 1, jupiter: 0.6 } }, health: { h: { 6: 1, 1: 0.6, 8: 0.4 }, p: { asc: 1, sun: 0.6, moon: 0.6, mars: 0.4 } },
    gain: { h: { 2: 1, 8: 0.6 }, p: { venus: 0.8, jupiter: 0.6 } }, loss: { h: { 2: 1, 8: 0.8 }, p: { venus: 0.8, jupiter: 0.4 } },
    other: { h: { 1: 1, 10: 0.5, 4: 0.5, 7: 0.5 }, p: { sun: 0.6, moon: 0.6, asc: 0.6, mc: 0.6 } }
  };
  const W_MOV = { year: { jupiter: 1, saturn: 1, uranus: 0.9, neptune: 0.6, pluto: 0.8 }, month: { venus: 0.8, mars: 0.8, sun: 0.6, mercury: 0.5 } };
  const W_MULT = { marry: { jupiter: 1.2, venus: 1.3 }, romance: { venus: 1.3, mars: 1.1 }, breakup: { saturn: 1.3, uranus: 1.3, pluto: 1.2 },
    health: { saturn: 1.2, mars: 1.3, neptune: 1.2, pluto: 1.2 }, relocate: { uranus: 1.3, jupiter: 1.1 }, move: { uranus: 1.2 }, gain: { jupiter: 1.3, venus: 1.2 }, loss: { saturn: 1.2, neptune: 1.2 } };
  const ASP_W = { conj: 1, opp: 0.8, square: 0.7, trine: 0.6, sext: 0.4 };
  const HOUSE_SHORT = [null, ["自己", "self"], ["钱财", "money"], ["沟通、学习", "communication"], ["家、住处", "home"], ["恋爱、子女", "romance, children"], ["工作日常、健康", "daily work, health"],
    ["伴侣", "partners"], ["共同财产、深层变化", "shared money, change"], ["远方、深造", "travel, higher study"], ["事业", "career"], ["朋友、团体", "friends"], ["幕后、休息", "retreat"]];
  const PT_NAME = { dsc: ["下降点（伴侣）", "Descendant (partners)"], ic: ["天底（家）", "IC (home)"], asc: ["上升点", "Ascendant"], mc: ["天顶（事业）", "Midheaven (career)"] };
  const ptName = k => (PT_NAME[k] ? T(PT_NAME[k][0], PT_NAME[k][1]) : AS.bodyName(k));
  function sigWest(ch, dt, type, level, v = {}) {
    const nat = v.westNat || ch.natal, pos = posAt(dt.getTime()), cfg = W_KEYS[type], out = [];
    if (!nat) return null;
    const pts = { ...nat.pts };
    if (pts.asc != null) { pts.dsc = AS.norm(pts.asc + 180); pts.ic = AS.norm(pts.mc + 180); }
    const orb = level === "year" ? 2.5 : 2;
    for (const [mv, w0] of Object.entries(W_MOV[level])) {
      if (SEASONAL_SKIP[level] && SEASONAL_SKIP[level].has(mv)) continue;   // 流月的太阳：过宫和对本命点的相位每 12 个月重复一次
      const w = w0 * ((W_MULT[type] || {})[mv] || 1), lon = pos[mv].lon;
      if (nat.houses) {
        const h = AS.houseOf(lon, nat.houses.cusps), kw = cfg.h[h];
        if (kw) out.push({ w: w * kw * 0.8, text: T(`行运${AS.bodyName(mv)}走在你的第 ${h} 宫（${HOUSE_SHORT[h][0]}）`, `Transiting ${AS.bodyName(mv)} in your ${h}th house (${HOUSE_SHORT[h][1]})`) });
      }
      for (const [tg, kw] of Object.entries(cfg.p)) {
        if (pts[tg] == null || tg === mv && level === "month" && mv === "sun") continue;   // 太阳每年同一天回到本命太阳，不算
        const d = Math.abs(AS.angDiff(lon, pts[tg]));
        for (const [ang, id, zh, en] of AS.ASPECTS) if (Math.abs(d - ang) <= orb) {
          out.push({ w: w * kw * ASP_W[id], text: T(`行运${AS.bodyName(mv)}${zh}本命${ptName(tg)}`, `Transiting ${AS.bodyName(mv)} ${en} natal ${ptName(tg)}`) });
          break;
        }
      }
    }
    return out;
  }
  const SIG = { bazi: sigBazi, ziwei: sigZiwei, qizheng: sigQz, west: sigWest };
  const sumW = list => r6(list.reduce((s, x) => s + x.w, 0));

  // ---------- 多时刻取样（Wave 2B，和 fortune.js 的 qzPeriod / westPeriod 一个思路）----------
  // 行星一年、一个月里会走动，只看一个时刻会漏掉这段时间里来过又走的行运。只有七政、西洋要取样；
  //   八字（流年 / 流月干支）、紫微（流年 / 流月命宫）按那一天就够了——在月初取样反而会混进上一个节气月。
  //   流年：只知道哪一年的事（锚在 7 月 1 日）取 4 个时刻（约 2 月中、5 月中、8 月中、11 月中）；知道月 / 日的取那天和前后 120 天
  //   流月：那天和前后 10 天（只知道哪个月的事锚在 15 日，正好是 5 / 15 / 25 日）
  //   每条信号按出现在几个时刻里打折：全部时刻都有 = 原分，只在 1 个时刻出现 ≈ 0.6–0.7 倍（同一条只算一次）
  const SAMPLE_SYS = new Set(["qizheng", "west"]);
  const sampleOffsets = (level, prec) => (level === "year" ? (prec === "year" ? [-135, -45, 45, 135] : [-120, 0, 120]) : [-10, 0, 10]);
  function sigSampled(sys, ch, d, type, level, v, prec) {
    const fn = SIG[sys];
    if (!SAMPLE_SYS.has(sys)) return fn(ch, d, type, level, v);
    const offs = sampleOffsets(level, prec), seen = new Map();
    for (const off of offs) {
      const list = fn(ch, off ? new Date(d.getTime() + off * DAY) : d, type, level, v);
      if (list == null) return null;
      for (const x of list) {
        const s = seen.get(x.text);
        if (s) { s.n++; s.w = Math.max(s.w, x.w); } else seen.set(x.text, { w: x.w, n: 1, text: x.text });
      }
    }
    const N = offs.length;
    return [...seen.values()].map(s => ({ w: r6(s.w * (0.6 + 0.4 * s.n / N)), frac: s.n / N,
      text: s.n < N ? s.text + T(`（${N} 个取样时刻里有 ${s.n} 个）`, ` (${s.n} of ${N} sample dates)`) : s.text }));
  }

  // ---------- 方法之间不独立（Wave 2B）----------
  // 八字和紫微都按农历 / 六十甲子循环走（同一年两者常一起“动”），七政和西洋用同一套星历、同一个上升点：
  //   p0（碰运气命中的机会）和合起来的概率只是粗略参考，不是严格独立的统计检验
  const CORR_GROUPS = [["bazi", "ziwei"], ["qizheng", "west"]];
  const CORR_OF = { bazi: "ziwei", ziwei: "bazi", qizheng: "west", west: "qizheng" };
  const corrCaveat = () => T("提醒：p0 和合起来的概率只是粗略参考，不是严格的独立检验——八字和紫微都按农历、六十甲子循环走（同一年两者常一起变），七政四余和西洋占星用同一套星历、同一个上升点；同一件事被几种方法一起“命中”，不等于几份互相独立的证据。",
    "Caution: p0 and the combined odds are rough indicators, not strict independent tests — BaZi and Zi Wei both run on the lunar / sexagenary cycle (their signals tend to move together), and the Seven Governors and Western astrology share the same ephemeris and Ascendant; one event 'hit' by several methods is not several independent pieces of evidence.");

  // ============================================================
  //  二、一件事：在前后 11 年、前后 25 个月里排第几（百分位），碰运气也能“命中”的机会
  // ============================================================
  const HIT = 0.7;   // 百分位平均 ≥ 0.7 算命中（大约是排在前三成）
  // 只写了年份：锚在那年 7 月 1 日（不变，保证结果可重复）。写的是今年（now 所在的年）时多给 ambiguous: true——
  //   今年的 7 月 1 日可能还没到，这时不能拿它判断“已经发生 / 还没发生”（parse() 改按句子里有没有“打算、准备”来分）
  function evDate(date, now) {
    const [y, m, d] = String(date || "").split("-").map(Number);
    if (!y) return null;
    const prec = d ? "day" : m ? "month" : "year", ny = (now instanceof Date ? now : new Date()).getFullYear();
    return { dt: new Date(y, (m || 7) - 1, d || (m ? 15 : 1), 12), prec, ambiguous: prec === "year" && y === ny };
  }
  // 挪年 / 挪月时保留几号：目标月份没有那一天（例如 31 日挪到 4 月、2 月 29 日挪到平年）时取那个月的最后一天（以前一律压到 28 日）
  const daysIn = (y, m0) => new Date(y, m0 + 1, 0).getDate();
  const atDay = (y, m0, day) => new Date(y, m0, Math.min(day, daysIn(y, m0)), 12);
  const shiftY = (dt, k) => (k ? atDay(dt.getFullYear() + k, dt.getMonth(), dt.getDate()) : dt);
  const shiftM = (dt, k) => { if (!k) return dt; const t = new Date(dt.getFullYear(), dt.getMonth() + k, 1, 12); return atDay(t.getFullYear(), t.getMonth(), dt.getDate()); };
  function pctOf(vals, i) {
    const x = vals[i]; let lt = 0, eq = 0;
    vals.forEach((v, j) => { if (j === i) return; if (v < x - 1e-9) lt++; else if (Math.abs(v - x) <= 1e-9) eq++; });
    return vals.length > 1 ? (lt + eq * 0.5) / (vals.length - 1) : 0.5;
  }
  const rankOf = (vals, i) => 1 + vals.filter(v => v > vals[i] + 1e-9).length;
  const tiesOf = (vals, i) => vals.filter(v => Math.abs(v - vals[i]) <= 1e-9).length;
  // ch：命盘；sys：方法；type：事件类型；e = { dt, prec }；v：设置（七政宫制、西洋用哪里的宫位、流月对调……）
  function fitTest(ch, sys, type, e, v = {}) {
    if (!SIG[sys]) return null;
    const born = ch.b.utc + 120 * DAY, vOf = d => (typeof v === "function" ? v(d) : v);
    const ys = [];
    for (let k = -5; k <= 5; k++) {
      const d = shiftY(e.dt, k);
      if (k && d.getTime() < born) continue;
      const list = sigSampled(sys, ch, d, type, "year", vOf(d), e.prec);
      if (list == null) return null;
      ys.push({ k, d, s: sumW(list), list });
    }
    const vY = ys.map(x => x.s), iY = ys.findIndex(x => x.k === 0);
    let ms = null, vM = null, iM = -1;
    if (e.prec !== "year") {
      ms = [];
      for (let k = -12; k <= 12; k++) {
        const d = shiftM(e.dt, k);
        if (k && d.getTime() < born) continue;
        const list = sigSampled(sys, ch, d, type, "month", vOf(d), e.prec);
        if (list == null) return null;
        ms.push({ k, d, s: sumW(list), list });
      }
      vM = ms.map(x => x.s); iM = ms.findIndex(x => x.k === 0);
    }
    const pY = pctOf(vY, iY), pM = vM ? pctOf(vM, iM) : null, fit = pM == null ? pY : (pY + pM) / 2;
    // 如果这件事其实发生在这些日子里的随便哪一天，有多大机会也算命中（“碰运气”的基线）
    const pYs = vY.map((_, j) => pctOf(vY, j)), pMs = vM ? vM.map((_, j) => pctOf(vM, j)) : null;
    let p0;
    if (!pMs) p0 = pYs.filter(p => p >= HIT - 1e-9).length / pYs.length;
    else { let c = 0; for (const a of pYs) for (const b of pMs) if ((a + b) / 2 >= HIT - 1e-9) c++; p0 = c / (pYs.length * pMs.length); }
    return { fit, pY, pM, p0, hit: fit >= HIT - 1e-9, rankY: rankOf(vY, iY), tieY: tiesOf(vY, iY), nY: vY.length, yFrom: ys[0].d.getFullYear(), yTo: ys[ys.length - 1].d.getFullYear(),
             rankM: vM ? rankOf(vM, iM) : null, tieM: vM ? tiesOf(vM, iM) : 0, nM: vM ? vM.length : 0, sY: vY[iY], sM: vM ? vM[iM] : null,
             sigY: ys[iY].list, sigM: ms ? ms[iM].list : [],
             samples: SAMPLE_SYS.has(sys) ? { year: sampleOffsets("year", e.prec).length, month: e.prec !== "year" ? sampleOffsets("month", e.prec).length : 0 } : null,
             p0Rough: true, corrWith: CORR_OF[sys] || null, ambiguous: !!e.ambiguous };
  }
  // 至少命中 k 次的机会（每次机会不同的二项分布）
  function tailProb(ps, k) {
    let dp = [1];
    for (const p of ps) { const nx = new Array(dp.length + 1).fill(0); dp.forEach((q, j) => { nx[j] += q * (1 - p); nx[j + 1] += q * p; }); dp = nx; }
    return dp.slice(k).reduce((s, x) => s + x, 0);
  }

  // ============================================================
  //  三、上下文：一个人的盘 + 事件 + 住过的地方
  // ============================================================
  function placeObj(id) {
    if (!id) return null;
    const x = B.resolve({ place: id, off: "", lng: "", clat: "", dist: "", plng: "", plat: "", plabel: "" });
    return x.error || x.lat == null ? null : x;
  }
  function prepEvents(list) {
    return (list || []).map(e => { const d = evDate(e.date); return d && TYPE[e.type] ? { ...e, ...d } : null; }).filter(Boolean).sort((a, b) => a.dt - b.dt);
  }
  // 住处时间线：写了地点的搬家 / 移居事件；第一件之前算住在出生地
  function timelineOf(events) {
    return events.filter(e => MOVES.has(e.type) && e.place).map(e => ({ ms: e.dt.getTime(), id: e.place, p: placeObj(e.place) })).filter(x => x.p);
  }
  function makeCtx(ch, events) {
    const evs = prepEvents(events), ctx = { ch, events: evs, timeline: timelineOf(evs), weights: { bazi: 1, ziwei: 1, qizheng: 1, west: 1 }, per: new Map() };
    ctx.livedAt = ms => { let p = null; for (const x of ctx.timeline) if (x.ms <= ms) p = x; return p; };
    return ctx;
  }
  function periodOf(ctx, dt, level) {
    const k = level + ymdKey(dt);
    return cacheGet(ctx.per, k, () => F.period(ctx.ch, dt, level));
  }

  // 一件事：四种方法各自的结果
  function analyzeEvent(ctx, ev) {
    const sys = {};
    for (const s of SYSTEMS) sys[s] = fitTest(ctx.ch, s, ev.type, ev);
    const per = periodOf(ctx, ev.dt, ev.prec === "year" ? "year" : "month");
    const lived = ctx.livedAt(ev.dt.getTime() - 1);   // 这件事发生时住在哪里（搬家事件本身算搬之前）
    const done = SYSTEMS.filter(s => sys[s]);
    return { ev, sys, per, lived, hits: done.filter(s => sys[s].hit).length, n: done.length };
  }
  // 多件事合起来：每种方法命中几件、碰运气平均会中几件、比碰运气好的把握
  function infer(results) {
    const out = {};
    for (const s of SYSTEMS) {
      const rs = results.map(r => r.sys[s]).filter(Boolean), hits = rs.filter(r => r.hit).length, ps = rs.map(r => r.p0);
      out[s] = { n: rs.length, hits, expect: ps.reduce((a, b) => a + b, 0), tail: rs.length ? tailProb(ps, hits) : 1,
                 meanFit: rs.length ? rs.reduce((a, r) => a + r.fit, 0) / rs.length : null };
    }
    const all = results.flatMap(r => SYSTEMS.map(s => r.sys[s]).filter(Boolean));
    out.all = { n: all.length, hits: all.filter(r => r.hit).length, expect: all.reduce((a, r) => a + r.p0, 0), tail: all.length ? tailProb(all.map(r => r.p0), all.filter(r => r.hit).length) : 1 };
    // 偏保守的另一种合法：每件事里互相相关的两种方法（八字 + 紫微、七政 + 西洋）合成一次试验——
    //   两种的平均百分位 ≥ HIT 算命中，碰运气的机会取两者 p0 的平均。只是粗略校正，页面上和 caveat 一起显示
    const grp = [];
    for (const r of results) for (const g of CORR_GROUPS) {
      const xs = g.map(s => r.sys[s]).filter(Boolean);
      if (!xs.length) continue;
      const fit = xs.reduce((a, x) => a + x.fit, 0) / xs.length, p0 = xs.reduce((a, x) => a + x.p0, 0) / xs.length;
      grp.push({ hit: fit >= HIT - 1e-9, p0 });
    }
    const gHits = grp.filter(x => x.hit).length;
    Object.assign(out.all, { rough: true, caveat: corrCaveat(), corrGroups: CORR_GROUPS, nEff: grp.length, hitsEff: gHits,
                             expectEff: grp.reduce((a, x) => a + x.p0, 0), tailGrouped: grp.length ? tailProb(grp.map(x => x.p0), gHits) : 1 });
    return out;
  }
  // 往后预测时各方法的权重：过去命中多的方法权重大（事件少于 3 件时一样大）
  function weightsFrom(inf) {
    const w = {};
    for (const s of SYSTEMS) { const x = inf[s]; w[s] = x && x.n >= 3 ? 0.25 + (x.hits + 1) / (x.n + 2) : 1; }
    return w;
  }

  // ---------- 设置和出生时间的比较（多件事才有意义）----------
  function variantRows(ctx, sys, list) {
    return list.map(r => {
      let hits = 0, n = 0, fit = 0;
      for (const ev of ctx.events) {
        const x = fitTest(r.ch || ctx.ch, sys, ev.type, ev, r.v ? r.v(ev) : {});
        if (!x) continue;
        n++; fit += x.fit; if (x.hit) hits++;
      }
      return { label: r.label, sub: r.sub || "", cur: !!r.cur, hits, n, meanFit: n ? fit / n : null };
    });
  }
  function variants(ctx) {
    const ch = ctx.ch, out = [];
    if (ctx.events.length < 2) return out;
    const sid = ch.opt.sidereal !== false, nl = !!ch.opt.newLuoJi;
    // 七政四余：恒星制 / 回归制，罗计旧法 / 新法
    if (ch.qz && ch.qz.ming) {
      const pl = ch.place, mk = (s, n) => ({ qzOpt: { sidereal: s, newLuoJi: n }, qzNat: AS.qizheng(ch.b.utc, pl.lat, pl.lng, { sidereal: s, newLuoJi: n }) });
      const vs = mk(true, nl), vt = mk(false, nl), vo = mk(sid, false), vn = mk(sid, true);
      out.push({ id: "qzSid", sys: "qizheng", title: T("七政四余：十二宫用恒星制还是回归制", "Seven Governors: sidereal or tropical palaces"), rows: variantRows(ctx, "qizheng", [
        { label: T("恒星制（随星宿）", "Sidereal (with the mansions)"), cur: sid, v: () => vs },
        { label: T("回归制（随节气，同西洋星座）", "Tropical (with the seasons, = Western signs)"), cur: !sid, v: () => vt }]) });
      out.push({ id: "qzLuo", sys: "qizheng", title: T("七政四余：罗睺、计都用旧法还是新法", "Seven Governors: old or Qing convention for Luohou / Jidu"), rows: variantRows(ctx, "qizheng", [
        { label: T("旧法（罗睺 = 降交点）", "Old (Luohou = descending node)"), cur: !nl, v: () => vo },
        { label: T("新法（罗睺 = 升交点）", "Qing (Luohou = ascending node)"), cur: nl, v: () => vn }]) });
    }
    // 西洋：宫位制；出生地宫位还是事件发生时住的地方（搬迁盘）
    if (ch.natal && ch.natal.houses && ch.place.lat != null) {
      const pl = ch.place, ms = ch.natal.ms, curSys = ch.opt.houseSys || "placidus";
      const np = AS.natal(ms, pl.lat, pl.lng, "placidus"), nw = AS.natal(ms, pl.lat, pl.lng, "whole");
      // 极圈附近普拉西度制求不出来时 astro.js 自动改用波菲利制（houses.system = "porphyry"、fallback = true）：照实标出来
      const nh = np.houses || {}, porph = nh.system === "porphyry";
      const pLabel = porph ? T("普拉西度制 → 实际用波菲利制", "Placidus → Porphyry used") : T("普拉西度制", "Placidus");
      const pSub = porph ? T("出生地纬度太高，普拉西度制求不出（或宫头顺序不对），自动改用波菲利制", "Placidus can't be solved at this latitude (or the cusps come out of order), so Porphyry is used instead") : "";
      out.push({ id: "wHouse", sys: "west", title: porph ? T("西洋：宫位用普拉西度制（这里实际是波菲利制）还是整宫制", "Western: Placidus (Porphyry here) or whole-sign houses") : T("西洋：宫位用普拉西度制还是整宫制", "Western: Placidus or whole-sign houses"),
        houseSystem: nh.system || "placidus", houseFallback: !!nh.fallback, rows: variantRows(ctx, "west", [
        { label: pLabel, sub: pSub, cur: curSys === "placidus", v: () => ({ westNat: np }) },
        { label: T("整宫制（上升星座 = 第 1 宫）", "Whole sign (rising sign = house 1)"), cur: curSys === "whole", v: () => ({ westNat: nw }) }]) });
      if (ctx.timeline.length) {
        const relCache = new Map();
        const rel = ev => { const x = ctx.livedAt(ev.dt.getTime() - 1); if (!x) return {}; if (!relCache.has(x.id)) relCache.set(x.id, AS.natal(ms, x.p.lat, x.p.lng, curSys)); return { westNat: relCache.get(x.id) }; };
        out.push({ id: "wReloc", sys: "west", title: T("西洋：按出生地的宫位，还是按事件发生时住的地方（搬迁盘）", "Western: birthplace houses, or houses for where you lived at the time"), rows: variantRows(ctx, "west", [
          { label: T("出生地", "Birthplace"), cur: true, v: () => ({}) },
          { label: T("当时住的地方", "Where you lived then"), v: rel }]) });
      }
    }
    // 八字：住在南半球时流月要不要对调。只有温带南半球（纬度 ≤ −23.5°）才有和北半球相反的冬夏；
    //   热带（达尔文 −12°、雅加达 −6° 这类）只分干季、雨季，不算“冬夏颠倒”，不对调，另外给 notes 说明
    const latEv = ev => { const x = ctx.livedAt(ev.dt.getTime() - 1); const lat = x ? x.p.lat : ch.place.lat; return lat == null || lat === "" ? null : Number(lat); };
    const southEv = ev => { const lat = latEv(ev); return Number.isFinite(lat) && lat < 0 && Math.abs(lat) >= 23.5; };
    const tropEv = ev => { const lat = latEv(ev); return Number.isFinite(lat) && lat < 0 && Math.abs(lat) < 23.5; };
    const monthEvs = ctx.events.filter(ev => ev.prec !== "year"), notes = [];
    const nTrop = monthEvs.filter(tropEv).length;
    if (nTrop) notes.push({ id: "southTropical", tropical: true, text: T(`有 ${nTrop} 件事发生时住在南半球的热带（纬度不到 23.5°）：那里没有和北半球相反的冬夏，这几件在两种设置里都不对调`,
      `${nTrop} event${nTrop > 1 ? "s" : ""} happened while living in the southern tropics (under 23.5° latitude): there's no reversed winter / summer there, so ${nTrop > 1 ? "they stay" : "it stays"} unflipped in both settings`) });
    if (monthEvs.some(southEv)) {
      if (ch.sh === "flip") notes.push({ id: "natalFlipped", text: T("你的本命盘已经按「月柱对调」排过（第 1 步选的南半球算法）：这里比较的只是流月要不要也跟着对调",
        "Your natal chart already uses the month-pillar flip (the southern method chosen in step 1): this only compares whether the flowing months should flip too") });
      out.push({ id: "bzFlip", sys: "bazi", title: T("八字：住在南半球时，流月要不要对调", "BaZi: flip the month pillar while living in the south?"), notes: notes.slice(), natalFlipped: ch.sh === "flip", rows: variantRows(ctx, "bazi", [
        { label: T("不对调（主流）", "No flip (standard)"), cur: true, v: () => ({}) },
        { label: T("在南半球（温带）时对调", "Flip while in the (temperate) south"), v: ev => (southEv(ev) ? { flipMonth: true } : {}) }]) });
    }
    out.notes = notes;   // 数组上的附加属性：Wave 3 页面可以显示；forEach / map 不受影响
    return out;
  }
  // 出生时间：前后 1、2 小时各排一张盘，看哪个和这些事对得最好（“定时辰”）
  function birthTimeRows(ctx) {
    const ch = ctx.ch, m = ch.m;
    if (ch.noTime || !m.time || ctx.events.length < 2) return null;
    const [y, mo, d] = m.date.split("-").map(Number), [hh, mi] = m.time.split(":").map(Number);
    const p2 = n => String(n).padStart(2, "0"), tz = tzOk(ch.place && ch.place.tz), base = ch.b && Number.isFinite(ch.b.utc) ? ch.b.utc : null;
    const fmt = t => ({ date: `${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}-${p2(t.getUTCDate())}`, time: `${p2(t.getUTCHours())}:${p2(t.getUTCMinutes())}` });
    // 前后挪 1、2 小时：先挪真正的时刻（出生的世界时），再按出生地时区换回当地钟表时间——
    //   以前直接在钟表时间上加减，遇到拨钟那天会落进不存在的钟点（春天拨快）或重复的钟点（秋天拨回）
    const wall = shift => {
      if (tz && base != null) {
        try {
          const u = base + shift * 60000, off = CAL.tzOffsetMin(tz, u), w = fmt(new Date(u + off * 60000));
          let dst = null;
          if (CAL.localToUtcInfo) {
            const [wy, wm, wd] = w.date.split("-").map(Number), [wh, wmi] = w.time.split(":").map(Number), info = CAL.localToUtcInfo(wy, wm, wd, wh, wmi, tz);
            // readsAs：页面重新排盘时，这个钟表时间会被读成哪一刻；重复的钟点可能读成另一次（差 1 小时），要提醒
            dst = { isDst: !!info.isDst, offMin: off, stdOffMin: info.stdOffMin, status: info.status, mismatch: Math.abs(info.utc - u) >= 60000 };
          }
          return { ...w, dst };
        } catch (e) { /* 时区算不了：退回旧算法 */ }
      }
      return { ...fmt(new Date(Date.UTC(y, mo - 1, d, hh, mi) + shift * 60000)), dst: null };
    };
    const dstNote = x => {
      if (!x) return "";
      if (x.mismatch || x.status === "ambiguous") return T("这个钟点在拨回夏令时那天出现两次：重新排盘可能读成另一次（差 1 小时）", "This clock time happens twice on the day DST ends: the chart may read it as the other occurrence (1 hour apart)");
      if (x.status === "nonexistent") return T("这个钟点在拨快夏令时那天不存在", "This clock time doesn't exist on the day DST starts");
      return x.isDst ? T("当时是夏令时", "daylight saving time was in effect") : "";
    };
    const rows = [];
    for (const shift of [-120, -60, 0, 60, 120]) {
      let c2 = ch, w = null;
      if (shift) {
        w = wall(shift);
        c2 = F.buildChart({ ...m, date: w.date, time: w.time }, ch.opt);
        if (c2.error) continue;
      } else if (tz && base != null && CAL.localToUtcInfo) {
        try { const info = CAL.localToUtcInfo(y, mo, d, hh, mi, tz); w = { dst: { isDst: !!info.isDst, offMin: info.offMin, stdOffMin: info.stdOffMin, status: info.status, mismatch: false } }; } catch (e) { w = null; }
      }
      let hits = 0, n = 0, fit = 0;
      const per = {};
      for (const s of SYSTEMS) {
        let h = 0, k = 0;
        for (const ev of ctx.events) { const x = fitTest(c2, s, ev.type, ev); if (!x) continue; k++; n++; fit += x.fit; if (x.hit) { h++; hits++; } }
        per[s] = { hits: h, n: k };
      }
      rows.push({ shift, time: c2.m.time, date: c2.m.date, hourBranch: c2.b.pillars.hour ? c2.b.pillars.hour.branch : null,
                  asc: c2.natal.pts.asc != null ? AS.signOf(c2.natal.pts.asc) : null, zwMing: c2.zw ? c2.zw.byPalace.ming.branch : null, hits, n, meanFit: n ? fit / n : null, per, cur: !shift,
                  dst: w ? w.dst : null, dstNote: dstNote(w && w.dst) });
    }
    return rows;
  }

  // ============================================================
  //  四、往后：同类信号下一次强的月份
  // ============================================================
  function windows(ctx, type, opt = {}) {
    const now = opt.from || new Date(), n = opt.months || 24, W = ctx.weights, out = [];
    for (let i = 0; i < n; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth() + i, 15, 12), per = {};
      let s = 0, sw = 0;
      for (const sys of SYSTEMS) {
        const r = fitTest(ctx.ch, sys, type, { dt, prec: "month" });
        if (!r) continue;
        per[sys] = r; s += W[sys] * r.fit; sw += W[sys];
      }
      out.push({ dt, per, fit: sw ? s / sw : 0, agree: SYSTEMS.filter(x => per[x] && per[x].hit) });
    }
    const pick = [];
    for (const x of [...out].sort((a, b) => b.fit - a.fit || b.agree.length - a.agree.length)) {
      if (pick.length >= (opt.top || 3)) break;
      if (x.fit < 0.6 && pick.length) break;
      if (pick.some(p => Math.abs((p.dt.getFullYear() - x.dt.getFullYear()) * 12 + p.dt.getMonth() - x.dt.getMonth()) < 2)) continue;
      pick.push(x);
    }
    return { all: out, top: pick.sort((a, b) => a.dt - b.dt) };
  }
  // 一段时间（例如“明年”）里这类信号强不强：这段时间的平均和全部 n 个月比
  function rangeCheck(ctx, type, from, to) {
    // 问的是以后：从这个月算起；整段都在过去（“2020 年为什么不顺”）就照原样看那一段
    const now = new Date(), start = from < now && to >= now ? new Date(now.getFullYear(), now.getMonth(), 15, 12) : from;
    const months = Math.max(1, (to.getFullYear() - start.getFullYear()) * 12 + to.getMonth() - start.getMonth() + 1);
    const w = windows(ctx, type, { from: start, months: Math.min(months, 36), top: 2 });
    return w;
  }

  // ============================================================
  //  五、应对：颜色、方位、工作、找对象、每月宜忌
  // ============================================================
  const EL_COLOR = [["绿色、青色", "green, teal"], ["红色、紫色、橙色", "red, purple, orange"], ["黄色、棕色、米色", "yellow, brown, beige"], ["白色、金色、银色、浅灰", "white, gold, silver, light grey"], ["黑色、深蓝、蓝色", "black, navy, blue"]];
  const EL_WORK = [["教育、出版、文化、设计、医药保健、园艺农林、家具、服装纺织", "education, publishing, culture, design, health products, gardening and forestry, furniture, textiles"],
    ["互联网和电子、能源电力、餐饮、传媒演艺、美容、照明、广告", "tech and electronics, energy, food service, media and performance, beauty, lighting, advertising"],
    ["房地产、建筑、物业、农业、仓储、行政管理、顾问中介", "real estate, construction, property management, agriculture, warehousing, administration, consulting and brokerage"],
    ["金融银行、法律、机械汽车、五金、工程硬件、珠宝", "finance and banking, law, machinery and cars, engineering and hardware, jewellery"],
    ["贸易物流、航运旅游、水产饮料、销售、传播咨询、跨境、流动性大的工作", "trade and logistics, shipping and travel, seafood and drinks, sales, communications and consulting, cross-border work, roles with lots of movement"]];
  const EL_ITEM = [["绿植、木质家具", "plants, wooden furniture"], ["暖色灯光、红色装饰", "warm lighting, red accents"], ["陶瓷、石头、土黄色摆设", "ceramics, stone, earthy tones"], ["金属饰品、白色系", "metal accessories, white tones"], ["鱼缸、水景、蓝黑色系", "a fish tank or water feature, blue and black tones"]];
  const EL_NUM = ["3、8", "2、7", "5、0", "4、9", "1、6"];
  const EL_MONTH = [["寅卯月（约公历 2、3 月）", "Yin and Mao months (about Feb–Mar)"], ["巳午月（约公历 5、6 月）", "Si and Wu months (about May–Jun)"], ["辰戌丑未月（约公历 4、7、10、1 月）", "Chen, Xu, Chou, Wei months (about Apr, Jul, Oct, Jan)"],
    ["申酉月（约公历 8、9 月）", "Shen and You months (about Aug–Sep)"], ["亥子月（约公历 11、12 月）", "Hai and Zi months (about Nov–Dec)"]];
  // 南半球「月柱对调」时（第 1 步选 flip）：五行当令的公历月份差半年（土月的四个月对调后还是那四个月）
  const EL_MONTH_FLIP = [["木当令的月份（对调后约公历 8、9 月）", "Wood months (flipped: about Aug–Sep)"], ["火当令的月份（对调后约公历 11、12 月）", "Fire months (flipped: about Nov–Dec)"],
    ["土当令的月份（对调后约公历 10、1、4、7 月）", "Earth months (flipped: about Oct, Jan, Apr, Jul)"], ["金当令的月份（对调后约公历 2、3 月）", "Metal months (flipped: about Feb–Mar)"],
    ["水当令的月份（对调后约公历 5、6 月）", "Water months (flipped: about May–Jun)"]];
  // 五行月份的显示（Wave 2B）：o = { flip（月柱对调）, south（住在 / 生在南半球）, tropical（热带）, lat }
  //   flip：换成对调后的月份；south 不对调：月份照旧（节气月北南半球是同一个公历月），但说明“火旺”说的是月支五行，
  //   不是当地天气（5、6 月在澳洲是秋冬）；热带：没有冬夏，月份只按月支五行
  function elMonth(e, o = {}) {
    const lat = o.lat == null || o.lat === "" ? NaN : Number(o.lat), tropical = !!o.tropical || (Number.isFinite(lat) && Math.abs(lat) < 23.5);
    const south = !!o.south || (Number.isFinite(lat) && lat < 0), flip = !!o.flip;
    const row = (flip ? EL_MONTH_FLIP : EL_MONTH)[e];
    let note = "";
    if (flip) note = T("按南半球「月柱对调」算：五行当令的月份和北半球差半年", "Using the southern month-pillar flip: the element months shift by half a year");
    else if (tropical) note = T("热带没有明显的冬夏：这些月份只按节气月（月支）的五行，不代表当地冷热", "The tropics have no real winter or summer: these months follow the month branch's element, not local weather");
    else if (south) note = T("月份按节气（月支）的五行，南北半球是同一个公历月；但南半球这时的季节和北半球相反（例如 5、6 月在澳洲是秋冬），“火旺”指月支五行，不是当地天气",
      "The months follow the solar-term month branch, which falls in the same calendar months in both hemispheres; but the southern seasons are reversed (May–Jun is late autumn / early winter in Australia), so 'Fire months' means the branch's element, not local weather");
    return { zh: row[0], en: row[1], text: T(row[0], row[1]), note, flip, south, tropical };
  }
  const EL_BODY = [["肝胆、筋骨", "liver, tendons"], ["心、血液循环、眼睛", "heart, circulation, eyes"], ["脾胃、消化", "stomach and digestion"], ["肺、呼吸、皮肤", "lungs, breathing, skin"], ["肾、泌尿、骨骼", "kidneys, bladder, bones"]];
  const ACT = {
    career: { good: ["争取升职、谈薪、跳槽、提方案", "go for a promotion, pay talk, a job move or a pitch"], bad: ["守住现有的位置，少和上司硬碰，换工作先找好下家", "hold your position, avoid head-on clashes with bosses, line up the next job before leaving"] },
    wealth: { good: ["按计划投资、谈加薪、收回欠款", "invest to plan, ask for a raise, collect what's owed"], bad: ["不借钱给人、不碰高风险投资，大额消费推后", "don't lend money or take big risks; postpone large purchases"] },
    love: { good: ["单身多参加聚会、相亲；有伴侣的适合谈婚论嫁、见家长", "singles: get out and meet people; couples: good for commitments and meeting family"], bad: ["多沟通、少冷战，重要的感情决定放一放", "talk more, avoid cold wars; hold off on big relationship decisions"] },
    health: { good: ["适合开始运动、调理作息", "a good time to start exercise or fix your routine"], bad: ["作息规律、少熬夜，避开危险运动，按时体检", "keep regular hours, avoid risky sports, keep up check-ups"] },
    home: { good: ["适合看房、搬家、签租约或买房合同", "good for house-hunting, moving, signing a lease or contract"], bad: ["房子的合同不急着签，签前多看条款；搬家挑第 3 步的好日子", "don't rush property contracts — read them twice; pick a good day from step 3 if you must move"] },
    overall: { good: ["大事可以往前推", "push ahead with big plans"], bad: ["大事多留余地，凡事留后路", "leave margin on big decisions"] }
  };
  // 某个五行太旺（忌）时，用哪个五行来化解：克它的或泄它的，优先挑喜用
  function counterEl(an, e) {
    const ctrl = (e + 3) % 5, drain = (e + 1) % 5, fav = [...an.fav, ...(an.fav2 || [])];
    return fav.includes(ctrl) ? ctrl : fav.includes(drain) ? drain : an.fav[0];
  }
  function monthlyPlan(ctx, months = 12) {
    const ch = ctx.ch, an = ch.an, W = ctx.weights, now = new Date(), out = [];
    for (let i = 0; i < months; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth() + i, 15, 12), p = periodOf(ctx, dt, "month");
      const wv = {};
      for (const k of F.TOPICS) {
        let s = 0, sw = 0, why = [];
        for (const sys of SYSTEMS) { const r = p.res[sys]; if (!r) continue; s += W[sys] * r.topics[k].v; sw += W[sys];
          why.push({ v: r.topics[k].v * W[sys] / 1, text: `${F.sysName(sys)} ${F.sgn(r.topics[k].v)}${Math.abs(W[sys] - 1) > 0.01 ? T(`（权重 ${W[sys].toFixed(2)}）`, ` (weight ${W[sys].toFixed(2)})`) : ""}` }); }
        wv[k] = { v: sw ? s / sw : 0, why: why.map(w => ({ ...w, v: sw ? w.v / sw : 0 })) };
      }
      const P = p.pillars.month, se = CAL.stemEl(P.stem), be = CAL.BRANCH_EL[P.branch];
      const fv = e => (an.fav.includes(e) ? 1 : (an.fav2 || []).includes(e) ? 0.5 : an.avoid.includes(e) ? -1 : 0);
      const bad = [se, be].filter(e => fv(e) < 0), color = bad.length ? counterEl(an, bad[bad.length - 1]) : an.fav[0];
      out.push({ dt, P, wv, care: F.TOPICS.filter(k => k !== "overall" && wv[k].v <= -0.4), good: F.TOPICS.filter(k => k !== "overall" && wv[k].v >= 0.4),
                 badEl: [...new Set(bad)], color, conflict: F.TOPICS.filter(k => p.cross[k].agree === "conflict") });
    }
    return out;
  }
  // 找对象：传统上看的几样（生肖六合三合、喜用五行、桃花方位、紫微夫妻宫、西洋下降星座和金星）
  function partnerGuide(ch) {
    const an = ch.an, yb = ch.b.pillars.year.branch, db = ch.b.pillars.day.branch;
    const zodiacGood = [mod(1 - yb, 12), mod(yb + 4, 12), mod(yb + 8, 12)], zodiacBad = [mod(yb + 6, 12), mod(7 - yb, 12)];
    const th = [...new Set([TAOHUA[yb % 4], TAOHUA[db % 4]])];
    const spouseEl = ch.gender === "M" ? (an.dmEl + 2) % 5 : ch.gender === "F" ? (an.dmEl + 3) % 5 : null;
    const zwSp = ch.zw ? ch.zw.effectiveMajors(ch.zw.byPalace.fuqi) : null;
    const nat = ch.natal, dsc = nat.pts.asc != null ? AS.signOf(AS.norm(nat.pts.asc + 180)) : null;
    return { zodiacGood, zodiacBad, taohua: th, favEl: an.fav, spouseEl, zwSp, zwSpCell: ch.zw ? ch.zw.byPalace.fuqi : null,
             dsc, venus: AS.signOf(nat.pts.venus), mars: AS.signOf(nat.pts.mars) };
  }
  // 工作类型：喜用五行的行业、紫微官禄宫主星、西洋天顶星座
  function workGuide(ch, reloc) {
    const zwG = ch.zw ? ch.zw.effectiveMajors(ch.zw.byPalace.guanlu) : null;
    return { favEl: ch.an.fav, fav2: ch.an.fav2 || [], avoid: ch.an.avoid, zwG, mc: ch.natal.pts.mc != null ? AS.signOf(ch.natal.pts.mc) : null,
             mcReloc: reloc && reloc.pts.mc != null ? AS.signOf(reloc.pts.mc) : null };
  }

  // ============================================================
  //  六、伴侣合盘
  // ============================================================
  const SYN_W = [["sun", "moon", 8, [0.8, 0.8, -0.3]], ["moon", "sun", 8, [0.8, 0.8, -0.3]], ["venus", "mars", 6, [0.8, 0.6, 0.2]], ["mars", "venus", 6, [0.8, 0.6, 0.2]],
    ["moon", "moon", 6, [0.5, 0.5, -0.3]], ["venus", "venus", 5, [0.4, 0.4, -0.1]], ["sun", "sun", 6, [0.3, 0.3, -0.2]],
    ["saturn", "venus", 5, [-0.4, 0.3, -0.5]], ["venus", "saturn", 5, [-0.4, 0.3, -0.5]], ["saturn", "moon", 5, [-0.4, 0.3, -0.5]], ["moon", "saturn", 5, [-0.4, 0.3, -0.5]],
    ["asc", "sun", 6, [0.5, 0.4, -0.2]], ["sun", "asc", 6, [0.5, 0.4, -0.2]], ["venus", "asc", 5, [0.5, 0.3, -0.1]], ["asc", "venus", 5, [0.5, 0.3, -0.1]]];
  function synastry(A, Bc) {
    const parts = { bazi: [], ziwei: [], qizheng: [], west: [] };
    const push = (s, v, zh, en) => parts[s].push({ v, text: T(zh, en) });
    const pa = A.b.pillars, pb = Bc.b.pillars, nameA = T("你", "you"), nameB = T("对方", "your partner");
    // 八字：日柱天合地合、生肖、五行互补
    if (stemHe(pa.day.stem, pb.day.stem)) push("bazi", 1, `日干${CAL.STEMS[pa.day.stem]}、${CAL.STEMS[pb.day.stem]}相合（天合）：彼此吸引、谈得来`, `Day stems combine: natural attraction`);
    const da = pa.day.branch, db = pb.day.branch;
    if (F.he6(da, db)) push("bazi", 1, `日支${BZ(da)}、${BZ(db)}六合（地合）：生活上合得来`, `Day branches combine: easy to live with`);
    else if (F.sanhe(da, db)) push("bazi", 0.6, `日支${BZ(da)}、${BZ(db)}三合：合得来`, `Day branches in triple harmony`);
    if (F.chong(da, db)) push("bazi", -1, `日支${BZ(da)}、${BZ(db)}相冲：生活习惯、节奏容易相反`, `Day branches clash: different rhythms`);
    if (F.hai(da, db)) push("bazi", -0.5, `日支${BZ(da)}、${BZ(db)}相害：小摩擦多`, `Day branches harm: small frictions`);
    if (F.xing(da, db)) push("bazi", -0.4, `日支${BZ(da)}、${BZ(db)}相刑：容易较劲`, `Day branches punish: tug of war`);
    const ya = pa.year.branch, yb = pb.year.branch, za = T(`属${CAL.ZODIAC[ya]}`, CAL.ZODIAC_EN[ya]), zb = T(`属${CAL.ZODIAC[yb]}`, CAL.ZODIAC_EN[yb]);
    if (F.he6(ya, yb) || F.sanhe(ya, yb)) push("bazi", 0.5, `生肖${za}和${zb}${F.he6(ya, yb) ? "六合" : "三合"}`, `Zodiac ${za} and ${zb} ${F.he6(ya, yb) ? "combine" : "are in triple harmony"}`);
    if (F.chong(ya, yb)) push("bazi", -0.6, `生肖${za}和${zb}相冲`, `Zodiac ${za} and ${zb} clash`);
    else if (F.hai(ya, yb)) push("bazi", -0.3, `生肖${za}和${zb}相害`, `Zodiac ${za} and ${zb} harm`);
    const ea = A.an.dmEl, eb = Bc.an.dmEl;
    if (A.an.fav.includes(eb)) push("bazi", 0.8, `对方日主属${CAL.elName(eb)}，正是你的喜用：对方补你的不足`, `Your partner's Day Master (${CAL.elName(eb)}) is your favourable element`);
    else if (A.an.avoid.includes(eb)) push("bazi", -0.6, `对方日主属${CAL.elName(eb)}，是你的忌神`, `Your partner's Day Master (${CAL.elName(eb)}) is unfavourable for you`);
    if (Bc.an.fav.includes(ea)) push("bazi", 0.8, `你的日主属${CAL.elName(ea)}，正是对方的喜用`, `Your Day Master (${CAL.elName(ea)}) is favourable for your partner`);
    else if (Bc.an.avoid.includes(ea)) push("bazi", -0.6, `你的日主属${CAL.elName(ea)}，是对方的忌神`, `Your Day Master (${CAL.elName(ea)}) is unfavourable for your partner`);
    // 配偶星两边都看（男命财为妻、女命官为夫）：对方日主是不是你的配偶星五行，你的日主是不是对方的
    const spOf = (g, e) => (g === "M" ? (e + 2) % 5 : g === "F" ? (e + 3) % 5 : null);
    const spEl = spOf(A.gender, ea), spElB = spOf(Bc.gender, eb);
    if (spEl != null && spEl === eb) push("bazi", 0.4, `对方日主属${CAL.elName(eb)}，正是你命里配偶星的五行`, `Your partner's Day Master is the element of your spouse star`);
    if (spElB != null && spElB === ea) push("bazi", 0.4, `你的日主属${CAL.elName(ea)}，正是对方命里配偶星的五行`, `Your Day Master is the element of your partner's spouse star`);
    // 紫微：你的夫妻宫主星和对方命宫主星对不对得上（“夫妻宫看配偶的样子”）
    if (A.zw && Bc.zw) {
      const sp = A.zw.effectiveMajors(A.zw.byPalace.fuqi).list.map(s => s.id), bm = Bc.zw.effectiveMajors(Bc.zw.byPalace.ming).list.map(s => s.id);
      const nm = id => T(ZW.MAJOR_INFO[id][0], ZW.MAJOR_INFO[id][1].split(" (")[0]);
      const same = sp.filter(x => bm.includes(x));
      if (same.length) push("ziwei", 0.8, `你的夫妻宫是${same.map(nm).join("、")}，对方命宫也是${same.map(nm).join("、")}：紫微说的“夫妻宫看配偶的性格”对上了`, `Your Spouse palace holds ${same.map(nm).join(", ")}, and so does your partner's Ming palace — a classic match`);
      else push("ziwei", 0, `你的夫妻宫是${sp.map(nm).join("、") || "空宫"}，对方命宫是${bm.map(nm).join("、") || "空宫"}，没有相同的主星`, `Your Spouse palace (${sp.map(nm).join(", ")}) and your partner's Ming palace (${bm.map(nm).join(", ")}) share no major star`);
      const sp2 = Bc.zw.effectiveMajors(Bc.zw.byPalace.fuqi).list.map(s => s.id), am = A.zw.effectiveMajors(A.zw.byPalace.ming).list.map(s => s.id), same2 = sp2.filter(x => am.includes(x));
      if (same2.length) push("ziwei", 0.6, `对方的夫妻宫是${same2.map(nm).join("、")}，正是你命宫的主星`, `Your partner's Spouse palace holds ${same2.map(nm).join(", ")}, your Ming palace star`);
      if (F.he6(A.zw.byPalace.ming.branch, Bc.zw.byPalace.ming.branch)) push("ziwei", 0.3, "两人命宫地支六合", "Your Ming palaces combine");
      if (F.chong(A.zw.byPalace.ming.branch, Bc.zw.byPalace.ming.branch)) push("ziwei", -0.3, "两人命宫地支相冲", "Your Ming palaces clash");
    }
    // 七政：对方命宫是不是落在你的夫妻宫
    if (A.qz && A.qz.ming && Bc.qz && Bc.qz.ming) {
      const fa = mod(A.qz.ming.gong.branch - 6, 12), fb = mod(Bc.qz.ming.gong.branch - 6, 12);
      if (Bc.qz.ming.gong.branch === fa) push("qizheng", 0.8, `对方命宫（${BZ(fa)}宫）正落在你的夫妻宫`, `Your partner's Life palace falls in your Marriage house`);
      if (A.qz.ming.gong.branch === fb) push("qizheng", 0.8, `你的命宫（${BZ(fb)}宫）正落在对方的夫妻宫`, `Your Life palace falls in your partner's Marriage house`);
      if (A.qz.ming.gong.branch === Bc.qz.ming.gong.branch) push("qizheng", 0.3, "两人命宫同宫", "Same Life palace");
      if (!parts.qizheng.length) push("qizheng", 0, "两人的命宫和夫妻宫没有互相落入", "Neither Life palace falls in the other's Marriage house");
    }
    // 西洋合盘：两人行星之间的相位
    const pA = A.natal.pts, pB = Bc.natal.pts;
    for (const [x, y, orb, val] of SYN_W) {
      if (pA[x] == null || pB[y] == null) continue;
      const d = Math.abs(AS.angDiff(pA[x], pB[y]));
      for (const [ang, id, zh, en] of AS.ASPECTS) if (Math.abs(d - ang) <= orb) {
        const v = id === "conj" ? val[0] : id === "trine" || id === "sext" ? val[1] : val[2];
        push("west", v, `${nameA}的${ptName(x)}${zh}${nameB}的${ptName(y)}`, `Your ${ptName(x)} ${en} your partner's ${ptName(y)}`);
        break;
      }
    }
    const res = {};
    // 总分封顶在 ±2：被截掉的部分单列一行（cap: true），让列出来的各行加起来正好等于总分
    for (const s of SYSTEMS) {
      if (!parts[s].length) { res[s] = null; continue; }
      const raw = r6(parts[s].reduce((a, w) => a + w.v, 0)), v = Math.max(-2, Math.min(2, raw)), why = parts[s].slice();
      if (Math.abs(raw - v) > 1e-9) why.push({ v: r6(v - raw), cap: true, text: T(`总分封顶在 ${v > 0 ? "+2" : "−2"}：原来合计 ${raw > 0 ? "+" : "−"}${Math.abs(raw).toFixed(1)}，多出的部分不计`, `Capped at ${v > 0 ? "+2" : "−2"}: the raw total was ${raw > 0 ? "+" : "−"}${Math.abs(raw).toFixed(1)}, the excess isn't counted`) });
      res[s] = { v, raw, capped: Math.abs(raw - v) > 1e-9, why };
    }
    return res;
  }

  // ============================================================
  //  七、把一句话拆成：发生过的事 / 家人的出生资料 / 问题
  // ============================================================
  const KW = [
    ["breakup", /离婚|分手|离异|分开了|分居|broke up|break[- ]?up|divorc|separated|split up/i],
    ["jobloss", /失业|被裁|裁员|辞职|离职|被炒|丢了?工作|没了工作|laid off|lost (my |the )?job|fired|quit|resign|redundan/i],
    ["promo", /升职|加薪|晋升|提拔|升了?(主管|经理|总监)|涨工资|promot|pay rise|\braise\b/i],
    ["buyhome", /买房|购房|置业|买了?(房|房子|公寓|别墅|一套)|交房|过户|房贷|bought (a |our |my )?(house|home|flat|apartment|property)|settlement|mortgage/i],
    ["relocate", /移民|出国|移居|定居|签证|下签|绿卡|永居|入籍|拿到.{0,4}(身份|居留)|\bvisa\b|\bPR\b|permanent resid|citizenship|搬到(了)?(国外|海外|另一个城市|别的城市|外地)|去了?(澳洲|澳大利亚|国外|海外|美国|英国|加拿大|新西兰|日本|新加坡)|来了?(澳洲|澳大利亚)|emigrat|moved (abroad|overseas|interstate|to another (city|country))|relocat/i],
    ["child", /生了?(孩子|娃|宝宝|儿子|女儿|小孩|老大|老二)|有了?(娃|孩子|宝宝|小孩)|怀孕|怀上|当了?(爸|妈|父亲|母亲)|添丁|宝宝出生|孩子出生|\bbaby\b|gave birth|had (a |our )?(son|daughter|child|kid)|(son|daughter|child|kid|baby) (was )?born|welcomed (a |our )?(son|daughter|baby|child)|pregnan|became (a )?(mum|mom|dad|father|mother|parent)/i],
    ["marry", /结了?婚|领了?证|成婚|成了家|婚礼|办酒|嫁给|嫁了|娶了|订了?婚|求婚|married|wedding|\bmarry\b|engaged/i],
    ["romance", /恋爱|在一起|谈对象|脱单|交往|表白|确定了?(恋爱)?关系|官宣|认识了?我?的?(未来的?|现在的?|后来的?)?(老婆|老公|对象|男朋友|女朋友|爱人|另一半|现任)|(老婆|老公|对象|男朋友|女朋友|爱人|另一半|现任).{0,12}(认识|相识|遇到|在一起)|start(ed)? dating|met (my )?(partner|wife|husband|girlfriend|boyfriend)|got together|relationship (began|started)/i],
    ["study", /考试|考上|毕业|升学|入学|读研|读博|留学|考研|高考|中考|雅思|拿到?(证|学位|文凭|offer)|graduat|\bexams?\b|\bdegree\b|admitted|enrol/i],
    ["health", /生病|病了|住院|手术|开刀|受伤|骨折|车祸|意外|确诊|大病|\bill\b|illness|\bsick\b|surgery|operation|hospital|injur|accident|diagnos/i],
    ["loss", /破财|亏了|亏钱|亏损|被骗|损失|赔了|赔钱|投资失败|套牢|lost money|\bloss\b|scam/i],
    ["gain", /发财|中奖|赚了|赚钱|赚到|投资(赚|成功)|奖金|进账|一笔钱|windfall|profit|bonus|\bwon\b|lottery/i],
    ["job", /入职|换了?(工作|公司)|跳了?槽|找到了?工作|找了?(份)?工作|新工作|上班|就业|工作变动|调岗|开始工作|第一份工作|创业|开了?公司|new job|started (a |my )?(job|work|business|company)|changed jobs?|got (a |the )?job|\bhired\b|\bjoined\b/i],
    ["move", /搬家|搬了?家|租房|租了?房|换了?房子|入住|搬进|搬到|搬去|搬来|moved (house|home|in|to|into|from|out|back)|\bmoving (house|home|to)|\brent(ed)?\b|\blease\b|new place/i]
  ];
  // 问题里只提到话题、没有具体动作时（“什么时候结婚”“财运”）
  const Q_TYPE = [["marry", /婚|嫁|娶|marr|wedding/i], ["romance", /桃花|脱单|对象|另一半|恋爱|男朋友|女朋友|partner|dating|relationship/i],
    ["child", /孩子|生育|怀孕|备孕|要娃|宝宝|二胎|baby|child|kids?\b|pregnan/i], ["buyhome", /买房|置业|买.{0,3}房|property|buy (a )?(house|home)/i],
    ["relocate", /出国|移民|移居|回国|换城市|abroad|emigrat|overseas/i], ["move", /搬家|搬|租房|\bmove\b|moving|\brent\b/i],
    ["promo", /升职|加薪|promot|raise/i], ["jobloss", /辞职|离职|quit|resign/i], ["job", /工作|跳槽|事业|创业|\bjobs?\b|careers?|business|\bwork\b/i],
    ["study", /考试|学习|读书|升学|留学|\bexams?\b|study/i], ["gain", /财运|发财|投资|收入|赚钱|money|invest|wealth|income/i], ["health", /健康|身体|生病|health|sick/i]];
  const Q_MARK = /[?？]|吗|呢$|为什么|为啥|怎么回事|\bwhy\b|什么(颜色|工作|行业|职业|方向|方位|样|属相|星座)|适合.{0,8}(什么|哪)|什么时候|何时|哪年|哪一年|哪个月|几时|会不会|能不能|可不可以|适不适合|要不要|应不应该|该不该|怎么|如何|怎样|好不好|有没有|是否|什么样|\bwhen\b|\bshould\b|\bwill i\b|\bcan i\b|\bcould i\b|\bhow\b|\bwhich\b|\bis it\b|\bgood time\b/i;
  const Q_WHEN = /什么时候|何时|哪年|哪一年|哪个月|几时|几月|when\b|what time|which (year|month)/i;
  const Q_HOW = /怎么|如何|怎样|应该怎么|该怎么|how\b|what should/i;
  const Q_TOPIC = [["colors", /颜色|穿什么|穿搭|戴什么|colou?r|wear/i], ["dirs", /方位|方向|朝向|direction/i],
    ["work", /(什么|哪种|哪类|哪些|哪个|哪一)(样的?|类的?|种的?)?(工作|行业|职业|专业|方向的工作)|(工作|行业|职业)(比较)?(适合我|合适我)|适合(做|干|从事|进|入)(什么|哪)|what (kind of |type of )?(job|work|career|industry)|which (job|career|industry)/i],
    ["partner", /(什么样|哪种|哪类|属什么|什么属相|什么星座).{0,6}(对象|另一半|伴侣|老婆|老公|男朋友|女朋友|人)|找.{0,4}(对象|老婆|老公|另一半|伴侣)|what (kind|type) of (partner|person)|who should i (date|marry)/i],
    ["outlook", /运势|运气|整体|总体|不顺|倒霉|顺不顺|fortune|outlook|\bluck\b|unlucky|rough/i]];
  // 问“某段时间某方面怎么样 / 为什么”：对应第 2 步的六个话题
  const Q_AREA = [["wealth", /钱|财|收入|投资|赚|亏|money|financ|income|invest|wealth/i], ["career", /事业|工作|职场|升职|career|\bjobs?\b|\bwork\b/i],
    ["love", /感情|婚姻|桃花|恋爱|夫妻|\blove\b|relationship|marriage/i], ["health", /身体|健康|生病|病|health|\bill\b|sick/i], ["home", /家宅|房子|住房|家里|\bhome\b|\bhouse\b|housing/i]];
  const ROLE_RE = [["spouse", "F", /老婆|妻子|太太|媳妇|夫人|女朋友|女友|未婚妻|\bwife\b|girlfriend|fianc[ée]e/i], ["spouse", "M", /老公|丈夫|先生|男朋友|男友|未婚夫|husband|boyfriend|fianc[ée]\b/i],
    ["spouse", "", /爱人|配偶|对象|伴侣|另一半|partner|spouse/i], ["child", "M", /儿子|\bson\b/i], ["child", "F", /女儿|daughter/i], ["child", "", /孩子|宝宝|小孩|\bchild\b|\bkid\b|\bbaby\b/i],
    ["other", "M", /爸爸|父亲|father|\bdad\b/i], ["other", "F", /妈妈|母亲|mother|\bmum\b|\bmom\b/i]];
  const BIRTH_RE = /出生|生日|生于|生的|出世|八字|生辰|\bborn\b|birthday|date of birth|\bdob\b/i;
  const CN_DIG = { 〇: 0, 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  function cnToNum(s) {
    if (/^[〇零一二三四五六七八九]{2,4}$/.test(s) && !s.includes("十")) return Number([...s].map(c => CN_DIG[c]).join(""));
    let n = 0, cur = 0;
    for (const c of s) { if (c === "十") { n += (cur || 1) * 10; cur = 0; } else if (c in CN_DIG) cur = CN_DIG[c]; else return NaN; }
    return n + cur;
  }
  function normText(s) {
    return String(s || "").replace(/\u{1F237}\uFE0F?/gu, "月").replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/：/g, ":").replace(/／/g, "/").replace(/[－—–]/g, "-")
      .replace(/([〇零一二两三四五六七八九十]+)(?=\s*(年|月|日|号|点|时|个月|岁))/g, m => { const n = cnToNum(m); return isNaN(n) ? m : String(n); });
  }
  const MON_EN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const MON_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
  const REL_Y = { 今年: 0, 去年: -1, 前年: -2, 大前年: -3, 明年: 1, 后年: 2 };
  const PART_M = { 初: 2, 年初: 2, 中: 6, 年中: 6, 底: 11, 年底: 11, 末: 11, 年末: 11, 上半年: 4, 下半年: 9 };
  function fullYear(ys, now) {
    let y = Number(ys);
    if (String(ys).length <= 2) { const cy = now.getFullYear() % 100; y += y <= cy + 10 ? 2000 : 1900; }
    return y;
  }
  const okDate = (y, m, d) => y >= 1900 && y <= 2100 && (!m || (m >= 1 && m <= 12)) && (!d || (d >= 1 && d <= new Date(y, m, 0).getDate()));
  const fmtDate = (y, m, d) => [y, m && String(m).padStart(2, "0"), d && String(d).padStart(2, "0")].filter(Boolean).join("-");
  // 找出一段话里的日期（可以有好几个）：精确到日 / 月 / 年；“去年”“三年前”这种按今天推
  function findDates(text, now = new Date()) {
    const out = [];
    let s = text;
    const take = (re, fn) => {
      s = s.replace(re, (...m) => {
        const off = m[m.length - 2], r = fn(m);
        if (r && okDate(r.y, r.m, r.d)) { out.push({ ...r, at: off, len: m[0].length, date: fmtDate(r.y, r.m, r.d) }); return " ".repeat(m[0].length); }
        return m[0];
      });
    };
    const ny = now.getFullYear();
    take(/(\d+)\s*年\s*(以)?前/g, m => ({ y: ny - Number(m[1]), approx: true }));
    take(/(\d+)\s*个\s*月\s*(以)?前/g, m => { const d = new Date(ny, now.getMonth() - Number(m[1]), 1); return { y: d.getFullYear(), m: d.getMonth() + 1, approx: true }; });
    take(/(\d+)\s+(years?|months?)\s+ago/gi, m => { const n = Number(m[1]); if (/^y/i.test(m[2])) return { y: ny - n, approx: true }; const d = new Date(ny, now.getMonth() - n, 1); return { y: d.getFullYear(), m: d.getMonth() + 1, approx: true }; });
    take(/(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})/g, m => ({ y: +m[1], m: +m[2], d: +m[3] }));
    take(/(\d{2,4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/g, m => ({ y: fullYear(m[1], now), m: +m[2], d: +m[3] }));
    take(/(大前年|前年|去年|今年|明年|后年)\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/g, m => ({ y: ny + REL_Y[m[1]], m: +m[2], d: +m[3] }));
    take(/(大前年|前年|去年|今年|明年|后年)\s*(\d{1,2})\s*月/g, m => ({ y: ny + REL_Y[m[1]], m: +m[2] }));
    take(/(\d{2,4})\s*年\s*(\d{1,2})\s*月/g, m => ({ y: fullYear(m[1], now), m: +m[2] }));
    take(/(\d{2,4})\s*年\s*(上半年|下半年|年初|年中|年底|年末|初|中|底|末)/g, m => ({ y: fullYear(m[1], now), m: PART_M[m[2]], approx: true }));
    take(/(大前年|前年|去年|今年|明年|后年)\s*(上半年|下半年|年初|年中|年底|年末|初|底|末)?/g, m => (m[2] ? { y: ny + REL_Y[m[1]], m: PART_M[m[2]], approx: true } : { y: ny + REL_Y[m[1]], rel: true }));
    take(/(上个月|上月|这个月|本月|下个月|下月)/g, m => { const k = /上/.test(m[1]) ? -1 : /下/.test(m[1]) ? 1 : 0; const d = new Date(ny, now.getMonth() + k, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; });
    take(/(\d{4})\s*[-/.]\s*(\d{1,2})(?!\d)/g, m => ({ y: +m[1], m: +m[2] }));
    take(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/g, m => ({ y: ny, m: +m[1], d: +m[2], noYear: true }));
    take(/(\d{2,4})\s*年(?!代|级|纪)/g, m => ({ y: fullYear(m[1], now) }));
    take(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON_RE},?\\s+(\\d{4})`, "gi"), m => ({ y: +m[3], m: MON_EN.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, d: +m[1] }));
    take(new RegExp(`${MON_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, "gi"), m => ({ y: +m[3], m: MON_EN.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, d: +m[2] }));
    take(new RegExp(`${MON_RE},?\\s+(\\d{4})`, "gi"), m => ({ y: +m[2], m: MON_EN.indexOf(m[1].slice(0, 3).toLowerCase()) + 1 }));
    take(/\b(last|this|next)\s+(year|month)\b/gi, m => { const k = { last: -1, this: 0, next: 1 }[m[1].toLowerCase()]; if (/y/i.test(m[2])) return { y: ny + k, rel: true }; const d = new Date(ny, now.getMonth() + k, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; });
    take(/(?:^|[^\d])((?:19|20)\d{2})(?!\d)/g, m => ({ y: +m[1] }));
    return out.sort((a, b) => a.at - b.at);
  }
  function findTime(s) {
    let m = s.match(/(\d{1,2})\s*:\s*(\d{2})\s*(am|pm)?/i);
    let h, mi = 0, approx = false;
    if (m) {
      h = +m[1]; mi = +m[2];
      if (m[3]) { if (/pm/i.test(m[3]) && h < 12) h += 12; if (/am/i.test(m[3]) && h === 12) h = 0; }
      else {   // “半夜 12:00”“下午 3:30”：前面的中文时段也算
        const pre = s.slice(Math.max(0, m.index - 4), m.index);
        if (/(凌晨|半夜|夜里)\s*$/.test(pre) && h === 12) h = 0;
        else if (/(下午|傍晚|晚上)\s*$/.test(pre) && h < 12 && !(/晚上\s*$/.test(pre) && h <= 3)) h += 12;
        else if (/晚上\s*$/.test(pre) && h === 12) h = 0;
      }
    }
    else if ((m = s.match(/(凌晨|早上|早晨|上午|中午|下午|傍晚|晚上|夜里|半夜)?\s*(\d{1,2})\s*[点时](?:\s*(\d{1,2})\s*分?|\s*(半))?/))) {
      h = +m[2]; mi = m[3] ? +m[3] : m[4] ? 30 : 0;
      const pre = m[1] || "";
      // 凌晨 / 半夜 12 点 = 0 点；夜里、晚上 12 点也是半夜 0 点；夜里 1–4 点、晚上 1–3 点是凌晨，不加 12
      if (/凌晨|半夜/.test(pre)) { if (h === 12) h = 0; }
      else if (/夜里/.test(pre)) { if (h === 12) h = 0; else if (h > 4 && h < 12) h += 12; }
      else if (/晚上/.test(pre)) { if (h === 12) h = 0; else if (h > 3 && h < 12) h += 12; }
      else if (/下午|傍晚/.test(pre) && h < 12) h += 12;
      else if (/中午/.test(pre) && h < 5) h += 12;
    } else if ((m = s.match(/(\d{1,2})\s*(am|pm)\b/i))) { h = +m[1]; if (/pm/i.test(m[2]) && h < 12) h += 12; if (/am/i.test(m[2]) && h === 12) h = 0; }
    else if ((m = s.match(/([子丑寅卯辰巳午未申酉戌亥])时/))) { h = (CAL.BRANCHES.indexOf(m[1]) * 2) % 24; approx = true; }
    if (h == null || h > 23 || mi > 59) return null;
    return { time: `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`, approx };
  }
  // 地名：城市表里的中文名或英文名。几个地名时（“从上海搬到墨尔本”）优先取“到 / 去 / 来 / to / in”后面的那个，再取靠后的
  function findPlace(s) {
    let best = null, fromHit = null;
    B.PLACES.forEach((g, gi) => g[2].forEach((p, i) => {
      for (const nm of [p[0], p[1]]) {
        const re = /^[\x00-\x7f]+$/.test(nm) ? new RegExp(`\\b${nm.replace(/[.*+?^${}()|[\]\\']/g, "\\$&")}\\b`, "gi") : new RegExp(nm, "g");
        let m;
        while ((m = re.exec(s))) {
          const before = s.slice(Math.max(0, m.index - 5), m.index), dest = /(到|去|来|至|往|移居|定居|回)\s*$|\b(to|in|into)\s+$/i.test(before) ? 1 : 0;
          const score = dest * 1e6 + nm.length * 1e3 + m.index;
          if (!best || score > best.score) best = { id: `${gi}:${i}`, score, name: T(p[0], p[1]) };
          if (/(从|离开|自)\s*$|\bfrom\s+$/i.test(before)) fromHit = { id: `${gi}:${i}` };
        }
      }
    }));
    if (best && fromHit && fromHit.id !== best.id) best.from = fromHit.id;
    return best;
  }
  // 拆句：句号、分号、问号、换行分开；一句里有几个日期、几件事时再按逗号拆
  const INTENT = /考虑|打算|准备要?|计划|想要?|正在等|在等|等待|还在等|还没(下|批|拿到|出)|thinking (about|of)|planning|plan to|want to|waiting (for|on)/i;   // 打算、在等：当问题
  // 先去掉含“想 / 准备 / 计划 / 打算 / 考虑”但不是打算的词（没想到、理想、计划生育、准备好了、考虑到……），再看 INTENT，
  //   免得“没想到 2019 年离婚了”被当成问题。不用后行断言（旧 Safari 不支持，整个脚本会报错）
  const INTENT_FALSE = /没想到|想不到|想起|想念|想必|想法|想是|理想|思想|感想|梦想|幻想|回想|计划生育|计划经济|准备好了|准备了|准备工作|计划好了|打算好了|考虑到|考虑过|family planning|didn'?t want to|never wanted to/gi;
  const isIntent = s => INTENT.test(String(s || "").replace(INTENT_FALSE, " "));
  const CONTRACT = /签(订|了)?.{0,4}(合同|约|租约)|signed (the |a )?(contract|lease)/i;
  function segments(text) {
    const out = [];
    for (const piece of text.replace(/([\n。；;！!？?])/g, "$1\u0000").replace(/\.(\s+|$)/g, ".\u0000").split("\u0000")) {
      const p = piece.trim(); if (!p) continue;
      // 按逗号拆；拼回去时用原来的逗号（英文句子里不会变成中文逗号）
      const bits = p.split(/([，,])/), clauses = [];
      for (let i = 0; i < bits.length; i += 2) { const c = bits[i].trim(); if (c) clauses.push({ c, join: (bits[i - 1] || "，") + bits[i].trimEnd() }); }
      let cur = null;
      // 一句里几件事：带日期的分句各算一件；“签合同”跟着前面那件事；打算 / 在等的话（问题）和已经发生的事分开
      for (const { c, join } of clauses) {
        const n = normText(c), hasDate = findDates(n).length > 0, hasKw = KW.some(([, re]) => re.test(n)), q = Q_MARK.test(n) || isIntent(n);
        const split = cur && !(CONTRACT.test(n) && !hasKw) && ((hasDate && (cur.hasDate || hasKw)) || q !== cur.q);
        if (split) { out.push(cur.text); cur = null; }
        if (!cur) cur = { text: c, hasDate, hasKw, q };
        else { cur.text += join; cur.hasDate = cur.hasDate || hasDate; cur.hasKw = cur.hasKw || hasKw; }
      }
      if (cur) out.push(cur.text);
    }
    return out;
  }
  const uid = () => Math.random().toString(36).slice(2, 9);
  function parse(text, opt = {}) {
    const now = opt.now || new Date(), items = [];
    let prev = opt.prev || null;   // 上一个住处的经纬度（出生地或上一次搬去的地方）
    for (const raw of segments(String(text || "").slice(0, 4000))) {
      const s = normText(raw), dates = findDates(s, now);
      // 只写了“今年”（没有月份）：锚点 7 月 1 日可能还没到，分不出已经发生还是打算——不拿它判断，交给句子里的“打算、准备”
      const isPast = d => { const x = evDate(d.date, now); return !!x && !x.ambiguous && x.dt <= now; };
      const isQ = Q_MARK.test(s) || (isIntent(s) && !dates.some(isPast));
      const role = ROLE_RE.find(([, , re]) => re.test(s));
      // 家人的出生资料：称呼 + 出生 + 完整日期
      if (!isQ && role && BIRTH_RE.test(s) && dates.some(d => d.d)) {
        const d = dates.find(x => x.d), rest = s.slice(0, d.at) + " ".repeat(d.len) + s.slice(d.at + d.len), tm = findTime(rest), pl = findPlace(s);
        items.push({ kind: "person", role: role[0], gender: role[1], date: d.date, time: tm ? tm.time : "", timeApprox: tm ? tm.approx : false, place: pl ? pl.id : "", placeName: pl ? pl.name : "", raw });
        if (role[0] === "child") items.push({ kind: "event", id: uid(), type: "child", date: d.date, place: "", note: raw, raw });
        continue;
      }
      const kw = KW.find(([, re]) => re.test(s));
      let type = kw ? kw[0] : null;
      const pl = findPlace(s);
      if (isQ) {
        const when = Q_WHEN.test(s);
        // 句子里明确写的事（丢了工作、生病……）优先；问句里泛泛提到的同一方面的类型不再重复
        let types = [...new Set([...(kw ? [kw[0]] : []), ...Q_TYPE.filter(([t, re]) => re.test(s) && !(kw && TYPE[kw[0]].topic === TYPE[t].topic && kw[0] !== t)).map(x => x[0])])];
        const topics = Q_TOPIC.filter(([, re]) => re.test(s)).map(x => x[0]);
        if (!when) for (const [k, re] of Q_AREA) if (re.test(s) && !topics.includes(k)) topics.push(k);
        if (topics.some(k => Q_AREA.some(([a]) => a === k))) { const oi = topics.indexOf("outlook"); if (oi >= 0) topics.splice(oi, 1); }   // “钱不顺”：只答钱
        // “明年身体 / 财运怎么样”：按那方面的吉凶来答，不当成“哪个月会生病 / 进财”
        if (!when) types = types.filter(t => !(["health", "gain", "loss"].includes(t) && topics.includes(TYPE[t].topic) && !(kw && kw[0] === t)));
        // “我适合什么工作”：问的是行业，不是时机
        if (!when && topics.includes("work")) { types = types.filter(t => t !== "job"); const ci = topics.indexOf("career"); if (ci >= 0) topics.splice(ci, 1); }
        types = types.slice(0, 3);
        const d = dates[0];
        let range = null;
        if (d) { const [y, m] = [d.y, d.m]; range = m ? { from: fmtDate(y, m), to: fmtDate(y, m) } : { from: fmtDate(y, 1), to: fmtDate(y, 12) }; }
        const q = when ? "when" : range ? "whether" : topics.length || Q_HOW.test(s) ? "how" : types.length ? "when" : "how";
        items.push({ kind: "ask", id: uid(), text: raw.trim().slice(0, 200), types, topics, q, range });
        continue;
      }
      if (!dates.length) { items.push({ kind: "unknown", raw, why: type ? "noDate" : "noIdea" }); continue; }
      if (!type) type = "other";
      // “搬到墨尔本”：离上一个住处 150 公里以上就算移居（换城市）
      const pa = pl && MOVES.has(type) ? placeObj(pl.id) : null;
      const pf = pa && pl.from ? placeObj(pl.from) : null;   // “从上海搬到墨尔本”：句子里写了从哪儿搬
      if (pf) prev = { lat: pf.lat, lng: pf.lng };
      if (type === "move" && pa && prev && F.geoLeg(pa.lat, pa.lng, prev.lat, prev.lng).km > 150) type = "relocate";
      if (pa) prev = { lat: pa.lat, lng: pa.lng };
      const d = dates[0], ed = evDate(d.date, now), future = !ed.ambiguous && ed.dt > now;
      if (future) {   // 写的是以后的打算：当作问题（那段时间适不适合）
        items.push({ kind: "ask", id: uid(), text: raw.trim().slice(0, 200), types: [type], topics: [], q: "whether", range: d.m ? { from: fmtDate(d.y, d.m), to: fmtDate(d.y, d.m) } : { from: fmtDate(d.y, 1), to: fmtDate(d.y, 12) } });
        continue;
      }
      items.push({ kind: "event", id: uid(), type, date: d.date, place: MOVES.has(type) && pl ? pl.id : "", note: raw.trim().slice(0, 200), approx: !!(d.approx || d.rel || d.noYear), ambiguous: !!ed.ambiguous, raw });
    }
    return items;
  }

  window.GEPAsk = {
    TYPES, TYPE, typeName, LOVE, MOVES, HIT, HOUSE_SHORT, EL_COLOR, EL_WORK, EL_ITEM, EL_NUM, EL_MONTH, EL_MONTH_FLIP, elMonth, EL_BODY, ACT, TAOHUA, HONGLUAN, TIANXI,
    evDate, fitTest, makeCtx, analyzeEvent, infer, weightsFrom, variants, birthTimeRows, windows, rangeCheck, monthlyPlan, partnerGuide, workGuide,
    synastry, counterEl, parse, findDates, findTime, findPlace, segments, placeObj, periodOf, uid, tailProb,
    // Wave 2B
    zwFlow, sampleOffsets, CORR_GROUPS, corrCaveat, isIntent
  };
})();
