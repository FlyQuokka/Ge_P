// 出生资料（风水页和命理页共用）：出生地城市表（时区、经纬度）、读取 / 保存出生资料、按出生地算经纬度。
// 放置位置：仓库里的 assets/birth.js（在 assets/cn_districts.js 之后引用）
//
// 隐私：出生资料只在浏览器里用；勾选“记住”才存在这台设备的浏览器里（ge_p_fengshui_birth），不发送到任何地方。
// 两页共用同一份资料：在风水页填的全家人，命理页可以直接选；在命理页改了（勾选“记住”时），风水页也会用新的。
//
// 每位家人（member）的字段：
//   name 称呼, role（self / spouse / child / other）, gender（"M" / "F" / ""）, date "YYYY-MM-DD", time "HH:MM", noTime,
//   place（城市表里的 "组:序号"，或 "custom"）, dist（中国城市的区县序号）,
//   plng / plat / plabel（按地名查到的精确经纬度和地名）,
//   off / lng / clat / south（"custom" 时自己填的 UTC 时差、经度、纬度、是否南半球）
//   events（命理页第 5 步写下的经历：[{ id, type, date "YYYY[-MM[-DD]]", place, note }]）、asks（问过的问题），2026-12-03 起
// 整份资料还有：solar（真太阳时）、zi（换日）、sh（南半球出生的人八字怎么算：none / flip / season，2026-12-05 起，见 SOUTH）
(function () {
  "use strict";
  const T = (zh, en) => (window.T ? window.T(zh, en) : zh);
  const STORE = "ge_p_fengshui_birth";

  // 出生地城市表：[中文, 英文, 时区, 经度, 南半球, 纬度]（经纬度取市中心，纬度只在算上升星座、宫位时用）
  const CN = [["北京", "Beijing", 116.40, 39.90], ["上海", "Shanghai", 121.47, 31.23], ["天津", "Tianjin", 117.20, 39.13], ["重庆", "Chongqing", 106.55, 29.56],
    ["广州", "Guangzhou", 113.26, 23.13], ["深圳", "Shenzhen", 114.06, 22.54], ["杭州", "Hangzhou", 120.16, 30.27], ["南京", "Nanjing", 118.80, 32.06], ["苏州", "Suzhou", 120.59, 31.30],
    ["武汉", "Wuhan", 114.31, 30.59], ["成都", "Chengdu", 104.07, 30.66], ["西安", "Xi'an", 108.94, 34.34], ["长沙", "Changsha", 112.94, 28.23], ["郑州", "Zhengzhou", 113.63, 34.75],
    ["济南", "Jinan", 117.12, 36.65], ["青岛", "Qingdao", 120.38, 36.07], ["沈阳", "Shenyang", 123.43, 41.80], ["大连", "Dalian", 121.61, 38.91], ["哈尔滨", "Harbin", 126.53, 45.80],
    ["长春", "Changchun", 125.32, 43.82], ["石家庄", "Shijiazhuang", 114.51, 38.04], ["太原", "Taiyuan", 112.55, 37.87], ["呼和浩特", "Hohhot", 111.75, 40.84], ["合肥", "Hefei", 117.23, 31.82],
    ["福州", "Fuzhou", 119.30, 26.07], ["厦门", "Xiamen", 118.09, 24.48], ["南昌", "Nanchang", 115.86, 28.68], ["南宁", "Nanning", 108.37, 22.82], ["海口", "Haikou", 110.20, 20.04],
    ["昆明", "Kunming", 102.83, 25.04], ["贵阳", "Guiyang", 106.63, 26.65], ["兰州", "Lanzhou", 103.83, 36.06], ["西宁", "Xining", 101.78, 36.62], ["银川", "Yinchuan", 106.23, 38.49],
    ["乌鲁木齐", "Ürümqi", 87.62, 43.83], ["拉萨", "Lhasa", 91.11, 29.65]];
  const PLACES = [
    ["中国大陆", "Mainland China", CN.map(p => [p[0], p[1], "Asia/Shanghai", p[2], false, p[3]])],
    ["港澳台", "Hong Kong, Macau, Taiwan", [["香港", "Hong Kong", "Asia/Hong_Kong", 114.17, false, 22.32], ["澳门", "Macau", "Asia/Macau", 113.55, false, 22.20],
      ["台北", "Taipei", "Asia/Taipei", 121.56, false, 25.03], ["高雄", "Kaohsiung", "Asia/Taipei", 120.30, false, 22.63]]],
    ["东南亚", "South-East Asia", [["新加坡", "Singapore", "Asia/Singapore", 103.82, false, 1.35], ["吉隆坡", "Kuala Lumpur", "Asia/Kuala_Lumpur", 101.69, false, 3.14],
      ["曼谷", "Bangkok", "Asia/Bangkok", 100.50, false, 13.76], ["雅加达", "Jakarta", "Asia/Jakarta", 106.85, true, -6.21]]],
    ["澳洲、新西兰", "Australia & New Zealand", [["珀斯", "Perth", "Australia/Perth", 115.86, true, -31.95], ["阿德莱德", "Adelaide", "Australia/Adelaide", 138.60, true, -34.93],
      ["达尔文", "Darwin", "Australia/Darwin", 130.84, true, -12.46], ["布里斯班", "Brisbane", "Australia/Brisbane", 153.03, true, -27.47], ["悉尼", "Sydney", "Australia/Sydney", 151.21, true, -33.87],
      ["堪培拉", "Canberra", "Australia/Sydney", 149.13, true, -35.28], ["墨尔本", "Melbourne", "Australia/Melbourne", 144.96, true, -37.81], ["霍巴特", "Hobart", "Australia/Hobart", 147.33, true, -42.88],
      ["奥克兰", "Auckland", "Pacific/Auckland", 174.76, true, -36.85], ["惠灵顿", "Wellington", "Pacific/Auckland", 174.78, true, -41.29]]],
    ["其他", "Elsewhere", [["伦敦", "London", "Europe/London", -0.13, false, 51.51], ["纽约", "New York", "America/New_York", -74.01, false, 40.71],
      ["洛杉矶", "Los Angeles", "America/Los_Angeles", -118.24, false, 34.05], ["温哥华", "Vancouver", "America/Vancouver", -123.12, false, 49.28],
      ["多伦多", "Toronto", "America/Toronto", -79.38, false, 43.65], ["东京", "Tokyo", "Asia/Tokyo", 139.69, false, 35.68], ["首尔", "Seoul", "Asia/Seoul", 126.98, false, 37.57]]]
  ];
  const placeById = id => { const [g, i] = String(id).split(":").map(Number); return PLACES[g] && PLACES[g][2][i]; };

  // 南半球出生的八字怎么算（各派说法不同，让用户自己选；北半球出生的人不受影响）
  // [id, 中文名, 英文名, 中文说明, 英文说明]
  const SOUTH = [
    ["none", "不对调（主流）", "No change (most common)",
     "四柱照常排，冷暖（调候）按月支的季节。大多数命理师这样算。",
     "Pillars as usual; warmth and cold (climate balance) judged by the month branch. What most practitioners do."],
    ["flip", "月柱对调", "Flip the month pillar",
     "南北半球季节相反，所以月支换成对冲的地支（例如午月换成子月），月干重排；年、日、时柱不变。大运从新的月柱排，紫微斗数的出生月也加六个月。热带地区（例如达尔文约南纬 12°、雅加达约南纬 6°）没有温带那种冬夏颠倒，对调的理由弱很多。",
     "Seasons are reversed in the south, so the month branch swaps with its opposite (e.g. a Wu month becomes Zi) and the month stem is redone; year, day and hour stay. Luck pillars run from the new month, and Zi Wei moves the birth month by six. Tropical places (e.g. Darwin −12°, Jakarta −6°) have no temperate winter/summer to reverse, so the case for flipping is much weaker there."],
    ["season", "只按当地季节看冷暖", "Local season for warmth only",
     "四柱不变；只有看冷暖（调候）时按出生地真实的季节。例如在澳洲 7 月出生是冬天，调候要火，而不是按午月的夏天要水。热带地区（例如达尔文约南纬 12°、雅加达约南纬 6°）没有温带的冬夏，只分干季、雨季，所以不按冬夏对调看冷暖。",
     "Pillars unchanged; only the climate balance follows the real local season. Born in July in Australia is winter, so it needs Fire, not the Water a Wu (summer) month would suggest. Tropical places (e.g. Darwin −12°, Jakarta −6°) have no temperate winter or summer (just wet and dry seasons), so warmth is not swapped there."]
  ];
  const SOUTH_IDS = SOUTH.map(x => x[0]);
  const southName = id => { const x = SOUTH.find(y => y[0] === id) || SOUTH[0]; return T(x[1], x[2]); };
  const southDesc = id => { const x = SOUTH.find(y => y[0] === id) || SOUTH[0]; return T(x[3], x[4]); };
  const DISTRICTS = () => window.GEP_CN_DISTRICTS || {};
  const num = v => (v === "" || v == null ? NaN : parseFloat(v));

  // 气候带（只按纬度粗分，没算海拔、洋流）：|纬度| < 23.5° 热带，≥ 60° 极地，≥ 50° 高纬，其余温带；纬度不详返回 null
  // 热带没有温带那种冬夏（例如达尔文 −12°、雅加达 −6°），南半球"按当地季节看冷暖"在热带不适用
  function climateZone(lat) {
    const v = typeof lat === "number" ? lat : num(lat);
    if (!Number.isFinite(v)) return null;
    const a = Math.abs(v);
    return a < 23.5 ? "tropical" : a >= 60 ? "polar" : a >= 50 ? "high" : "temperate";
  }
  const isTropical = lat => climateZone(lat) === "tropical";

  function emptyMember(role = "self", name = "") {
    return { name, role, gender: "", date: "", time: "", noTime: false, place: "", off: "", lng: "", clat: "", south: false,
             dist: "", plng: "", plat: "", plabel: "", events: [], asks: [] };
  }
  // 命理页第 5 步的经历和问题：只留认得的字段，最多 60 件 / 20 个
  const cleanEvents = list => (Array.isArray(list) ? list : []).filter(e => e && typeof e.type === "string" && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(e.date || ""))
    .slice(0, 60).map(e => ({ id: String(e.id || Math.random().toString(36).slice(2, 9)), type: e.type, date: e.date, place: String(e.place || ""), note: String(e.note || "").slice(0, 200) }));
  const cleanAsks = list => (Array.isArray(list) ? list : []).filter(a => a && typeof a.text === "string").slice(0, 20)
    .map(a => ({ id: String(a.id || Math.random().toString(36).slice(2, 9)), text: a.text.slice(0, 200), types: Array.isArray(a.types) ? a.types.slice(0, 3).map(String) : [],
                 topics: Array.isArray(a.topics) ? a.topics.slice(0, 5).map(String) : [], q: String(a.q || "how"), range: a.range && a.range.from ? { from: String(a.range.from), to: String(a.range.to || a.range.from) } : null }));
  // 存的资料可能是旧格式（只有一个人），或缺字段：补齐
  function normalizeMember(m) {
    const e = emptyMember(m && m.role || "self");
    if (!m) return e;
    return {
      ...e, name: m.name || "", role: ["self", "spouse", "child", "other"].includes(m.role) ? m.role : "other",
      gender: m.gender === "M" || m.gender === "F" ? m.gender : "", date: m.date || "", time: m.time || "", noTime: !!m.noTime,
      place: m.place || "", off: m.off ?? "", lng: m.lng ?? "", clat: m.clat ?? "", south: !!m.south,
      dist: m.dist ?? "", plng: m.plng ?? "", plat: m.plat ?? "", plabel: m.plabel || "",
      events: cleanEvents(m.events), asks: cleanAsks(m.asks)
    };
  }
  function load() {
    try {
      const b = JSON.parse(localStorage.getItem(STORE) || "null");
      if (!b) return null;
      const members = Array.isArray(b.members) && b.members.length ? b.members.map(normalizeMember)
        : (b.date || b.time || b.place ? [normalizeMember({ ...b, role: "self" })] : []);
      return { members, solar: b.solar !== false, zi: b.zi || "23", sh: SOUTH_IDS.includes(b.sh) ? b.sh : "none" };
    } catch (e) { return null; }
  }
  function save(data) { try { localStorage.setItem(STORE, JSON.stringify(data)); } catch (e) {} }
  function clear() { try { localStorage.removeItem(STORE); } catch (e) {} }

  // 某位家人的出生地：时区、经度、纬度、南半球、地名。资料不全时返回 { error }
  function resolve(m) {
    if (!m || !m.place) return { error: T("请选出生地", "Choose a birthplace") };
    if (m.place === "custom") {
      const off = num(m.off), lng = num(m.lng), lat = num(m.clat);
      if (!isFinite(off)) return { error: T("请填出生地的时区（例如中国是 +8）", "Enter the birthplace's UTC offset (e.g. +8 for China)") };
      const h = Math.trunc(off), mi = Math.round(Math.abs(off - h) * 60);
      const tz = `UTC${off < 0 ? "-" : "+"}${Math.abs(h)}${mi ? ":" + String(mi).padStart(2, "0") : ""}`;
      const cl = isFinite(lat) ? lat : null;
      return { tz, lng: isFinite(lng) ? lng : null, lat: cl, south: isFinite(lat) ? lat < 0 : !!m.south,
               label: m.plabel || T("其他地方", "elsewhere"), src: "custom", zone: climateZone(cl) };
    }
    const p = placeById(m.place);
    if (!p) return { error: T("出生地不在列表里，请重新选", "Birthplace not found — choose again") };
    const city = T(p[0], p[1]), plng = num(m.plng), plat = num(m.plat);
    if (isFinite(plng) && plng >= -180 && plng <= 180) {
      const lat = isFinite(plat) ? plat : p[5];
      return { tz: p[2], lng: plng, lat, south: isFinite(plat) ? plat < 0 : p[4],
               label: m.plabel ? `${city} · ${m.plabel}` : city, src: "precise", zone: climateZone(lat) };
    }
    const ds = DISTRICTS()[p[0]], d = ds && m.dist !== "" && m.dist != null ? ds[Number(m.dist)] : null;
    if (d) return { tz: p[2], lng: d[2], lat: p[5], south: p[4], label: `${city} · ${T(d[0], d[1])}`, src: "district", zone: climateZone(p[5]) };
    return { tz: p[2], lng: p[3], lat: p[5], south: p[4], label: city, src: "city", zone: climateZone(p[5]) };
  }

  // 按地名查经纬度（OpenStreetMap Nominatim）：只发送地名，不发送出生日期时间
  async function geocode(q, en) {
    const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=0&limit=6&accept-language=" + (en ? "en" : "zh,en") + "&q=" + encodeURIComponent(q);
    const res = await fetch(url, { headers: { "Accept": "application/json" } });
    if (!res.ok) throw new Error(T("地名查询失败，请稍后再试或直接填经纬度", "Place lookup failed — try again or enter the coordinates"));
    const arr = await res.json();
    return arr.map(x => ({ name: x.display_name, lat: +x.lat, lng: +x.lon })).filter(x => isFinite(x.lng) && isFinite(x.lat));
  }

  window.GEPBirth = { STORE, PLACES, placeById, emptyMember, normalizeMember, load, save, clear, resolve, geocode, SOUTH, SOUTH_IDS, southName, southDesc,
                      climateZone, isTropical };
})();
