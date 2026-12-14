// 澳洲六州官方门牌地址与地块边界查询（风水页地址搜索、地图点选共用）。放置位置：仓库里的 assets/au_address.js
//
// 为什么不用只靠 OpenStreetMap（Nominatim）：
//   Nominatim 在澳洲常常只有街道、没有门牌号和单元号（搜 "2/1 Perth Street" 只找到整条街）。
//   这里接入各州政府的公开地址与地籍服务（和找房页面用同一批公开接口，无需账号）：
//     · 西澳 WA：Landgate / SLIP（LGATE-002 地址与地块）
//     · 新州 NSW：Spatial Services（Property / Geocoded Addressing）
//     · 维州 VIC：Vicmap（Address + Property）
//     · 昆州 QLD：QSpatial（LandParcelPropertyFramework）
//     · 南澳 SA：Location SA（SAGAF GeocodeServer）
//     · 塔州 TAS：Land Tasmania theLIST（Address Geocodes + Cadastral Parcels）
//   用法：
//     1) 写了区名（如 "2/1 Perth St, Perth"）：直接去对应州政府地址库查门牌和地块边界；
//     2) 没写区名（如只写了 "2/1 Perth Street"）：先用 Nominatim 找出全澳有哪些区有这条街，再去这些州的政府地址库并行查门牌号；
//     3) 都不匹配（如地标、海外地址）：回退到 Nominatim 搜索结果。
(function () {
  "use strict";

  const T = window.T || (zh => zh);
  const sq = s => String(s).replace(/'/g, "''");
  const titleCase = s => String(s || "").toLowerCase().replace(/(^|[\s'-])([a-z])/g, (m, a, b) => a + b.toUpperCase());

  const SLIP = "https://public-services.slip.wa.gov.au/public/rest/services/SLIP_Public_Services";
  const NSW_SPATIAL = "https://portal.spatial.nsw.gov.au/server/rest/services";
  const VICMAP = "https://services-ap1.arcgis.com/P744lA0wf4LlBZ84/arcgis/rest/services";
  const QLPPF = "https://spatial-gis.information.qld.gov.au/arcgis/rest/services/PlanningCadastre/LandParcelPropertyFramework/MapServer";
  const SAGEO = "https://basemap.geohub.sa.gov.au/arcgis/rest/services/Locators/ALVS2CompositeSearch/GeocodeServer";
  const LIST_TAS = "https://services.thelist.tas.gov.au/arcgis/rest/services/Public/CadastreAndAdministrative/MapServer";

  const EP = {
    WA_ADDR:  `${SLIP}/Places_and_Addresses/MapServer/4`,
    NSW_PROP: `${NSW_SPATIAL}/NSW_Land_Parcel_Property_Theme/FeatureServer/12`,
    NSW_ADDR: `${NSW_SPATIAL}/NSW_Geocoded_Addressing_Theme/FeatureServer/3`,
    VIC_ADDR: `${VICMAP}/Vicmap_Address/FeatureServer/0`,
    VIC_PROP: `${VICMAP}/Vicmap_Property/FeatureServer/0`,
    VIC_PA:   `${VICMAP}/Vicmap_Property_Address/FeatureServer/0`,
    QLD_ADDR: `${QLPPF}/0`,
    QLD_BASE: `${QLPPF}/8`,
    TAS_PARC: `${LIST_TAS}/38`,
    TAS_ADDR: `${LIST_TAS}/43`
  };

  const WA_FIELDS = "land_id,road_number_type,road_number_1,road_number_2,lot_number,road_name,road_type,road_suffix,locality";
  const VIC_FIELDS = "property_pfi,blg_unit_prefix_1,blg_unit_id_1,blg_unit_suffix_1,house_prefix_1,house_number_1,house_suffix_1,house_number_2,house_suffix_2,road_name,road_type,road_suffix,locality_name,postcode";
  const QLD_FIELDS = "lot,plan,lotplan,unit_number,unit_suffix,street_no_1,street_no_1_suffix,street_no_2,street_no_2_suffix,street_name,street_type,street_suffix,locality,latitude,longitude";
  const TAS_FIELDS = "PID,UNIT_NUMB,ST_NO_FROM,NO1_SUFFIX,ST_NO_TO,NO2_SUFFIX,STREET,ST_TYPE,ST_SUFFIX,LOCALITY,POSTCODE,GEO_TYPE";

  const STREET_TYPES = {
    STREET: "ST", ST: "ST", ROAD: "RD", RD: "RD", AVENUE: "AV", AVE: "AV", AV: "AV", WAY: "WAY", CRESCENT: "CR", CRES: "CR", CR: "CR",
    PARADE: "PDE", PDE: "PDE", DRIVE: "DR", DR: "DR", PLACE: "PL", PL: "PL", COURT: "CT", CT: "CT", TERRACE: "TCE", TCE: "TCE",
    HIGHWAY: "HWY", HWY: "HWY", LANE: "LANE", LN: "LANE", CLOSE: "CL", CL: "CL", BOULEVARD: "BVD", BOULEVARDE: "BVD", BLVD: "BVD", BVD: "BVD",
    LOOP: "LOOP", GARDENS: "GDNS", GDNS: "GDNS", GROVE: "GR", GR: "GR", ESPLANADE: "ESP", ESP: "ESP", MEWS: "MEWS", RISE: "RISE",
    VIEW: "VIEW", VISTA: "VSTA", CIRCUIT: "CCT", CCT: "CCT", CIRCLE: "CIR", RETREAT: "RTT", LINK: "LINK", SQUARE: "SQ", SQ: "SQ",
    PROMENADE: "PROM", PARKWAY: "PWY", HEIGHTS: "HTS", HILL: "HILL", GLADE: "GLDE", GREEN: "GRN", GATE: "GTE", ENTRANCE: "ENT",
    CHASE: "CH", CONCOURSE: "CON", COVE: "COVE", BEND: "BEND", TRAIL: "TRL", TURN: "TURN", WALK: "WALK", PATH: "PATH",
    APPROACH: "APP", ALLEY: "ALLY", JUNCTION: "JNC", MALL: "MALL", MEANDER: "MNDR", OUTLOOK: "OTLK", RIDGE: "RDGE", CREST: "CRST", GRANGE: "GRA"
  };
  const STREET_FULL = {};
  for (const [word, abbr] of Object.entries(STREET_TYPES))
    if (word !== abbr && word.length > (STREET_FULL[abbr] || "").length) STREET_FULL[abbr] = word;

  const STATE_BY_WORD = {
    "WESTERN AUSTRALIA": "WA", "西澳大利亚州": "WA", "西澳": "WA",
    "NEW SOUTH WALES": "NSW", "新南威尔士州": "NSW", "新州": "NSW",
    "VICTORIA": "VIC", "维多利亚州": "VIC", "维州": "VIC",
    "QUEENSLAND": "QLD", "昆士兰州": "QLD", "昆州": "QLD",
    "SOUTH AUSTRALIA": "SA", "南澳大利亚州": "SA", "南澳": "SA",
    "TASMANIA": "TAS", "塔斯马尼亚州": "TAS", "塔州": "TAS"
  };
  const STATE_FROM_PC = pc => {
    const c = String(pc || "")[0];
    return { "6": "WA", "2": "NSW", "3": "VIC", "4": "QLD", "5": "SA", "7": "TAS" }[c] || null;
  };

  // ---------- 区域名单（第一次查地址时按需加载一次） ----------
  let suburbIndexPromise = null;
  function loadSuburbIndex() {
    if (suburbIndexPromise) return suburbIndexPromise;
    const files = [
      ["WA", "data/househunt/suburbs.json"],
      ["NSW", "data/househunt/nsw/suburbs.json"],
      ["VIC", "data/househunt/vic/suburbs.json"],
      ["QLD", "data/househunt/qld/suburbs.json"],
      ["SA", "data/househunt/sa/suburbs.json"],
      ["TAS", "data/househunt/tas/suburbs.json"]
    ];
    suburbIndexPromise = Promise.all(files.map(([st, url]) =>
      fetch(url).then(r => (r.ok ? r.json() : [])).catch(() => []).then(list => [st, list])
    )).then(groups => {
      const byName = new Map(), all = [];
      for (const [state, list] of groups) {
        for (const s of list) {
          const item = { state, n: s.n, upper: s.n.toUpperCase(), p: String(s.p || ""), q: s.q || null, bbox: s.bbox };
          all.push(item);
          if (!byName.has(item.upper)) byName.set(item.upper, []);
          byName.get(item.upper).push(item);
        }
      }
      return { byName, all };
    });
    return suburbIndexPromise;
  }

  // ---------- 几何与 ArcGIS 查询 ----------
  async function fetchTimeout(url, opts, ms = 14000) {
    const ac = new AbortController(), id = setTimeout(() => ac.abort(), ms);
    try { return await fetch(url, { ...opts, signal: ac.signal }); } finally { clearTimeout(id); }
  }
  // retryAfterTimeout = false：等满了还没回来就不再问第二遍（慢的服务器再问一遍通常一样慢）；连不上这类很快失败的照样再试一次
  async function arcQuery(layerUrl, params, timeoutMs = 14000, retryAfterTimeout = true) {
    const u = new URL(`${layerUrl}/query`);
    const all = { f: "json", returnGeometry: false, outFields: "*", ...params };
    for (const [k, v] of Object.entries(all)) u.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    const send = () => u.href.length > 1800
      ? fetchTimeout(`${layerUrl}/query`, { method: "POST", body: u.searchParams }, timeoutMs)
      : fetchTimeout(u.href, {}, timeoutMs);
    const res = await send().catch(e => {
      if (!retryAfterTimeout && e && e.name === "AbortError") throw e;
      return new Promise(r => setTimeout(r, 800)).then(send);
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    if (j.error) throw new Error(j.error.message || "ArcGIS query error");
    const rows = (j.features || []).map(f => ({ ...f.attributes, _geom: f.geometry }));
    rows.exceeded = !!j.exceededTransferLimit;   // 结果超过服务器一次给的上限（只给了一部分）
    return rows;
  }
  const atPoint = ([x, y], extra = {}) => ({
    geometry: { x, y, spatialReference: { wkid: 4326 } },
    geometryType: "esriGeometryPoint", inSR: 4326, spatialRel: "esriSpatialRelIntersects", ...extra
  });
  function pointInRing([x, y], ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function interiorPoint(ring) {
    // 先减去第一个顶点的经纬度再算面积重心，避免经纬度大数相乘相减造成浮点精度丢失落到角点上
    const [ox, oy] = ring[0];
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const x0 = ring[i][0] - ox, y0 = ring[i][1] - oy;
      const x1 = ring[i + 1][0] - ox, y1 = ring[i + 1][1] - oy;
      const f = x0 * y1 - x1 * y0;
      a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
    }
    if (Math.abs(a) < 1e-16) return ring[0];
    cx = ox + cx / (3 * a); cy = oy + cy / (3 * a);
    if (pointInRing([cx, cy], ring)) return [cx, cy];
    const xs = [];
    for (let i = 0; i < ring.length - 1; i++) {
      const [x0, y0] = ring[i], [x1, y1] = ring[i + 1];
      if ((y0 > cy) !== (y1 > cy)) xs.push(x0 + (cy - y0) * (x1 - x0) / (y1 - y0));
    }
    xs.sort((p, q) => p - q);
    let best = ring[0], w = -1;
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > w) { w = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, cy]; }
    return best;
  }
  function ringArea(ring) {
    const lat0 = ring[0][1] * Math.PI / 180, R = 6378137;
    let s = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const [x0, y0] = ring[i], [x1, y1] = ring[i + 1];
      s += (x0 * Math.cos(lat0)) * y1 - (x1 * Math.cos(lat0)) * y0;
    }
    return Math.abs(s / 2) * (Math.PI / 180) ** 2 * R * R;
  }
  function simplifyRing(ring) {
    if (ring.length <= 80) return ring;
    const step = Math.ceil(ring.length / 80), out = ring.filter((_, i) => i % step === 0);
    out.push(ring[ring.length - 1]);
    return out;
  }
  const mainRing = geom => geom.rings.reduce((a, b) => (ringArea(b) > ringArea(a) ? b : a));

  function formatAddr(r, state, postcode, forceUnit) {
    const unit = forceUnit || r.unit || "";
    const num = r.road_number_1 ? (r.road_number_2 ? `${r.road_number_1}-${r.road_number_2}` : r.road_number_1)
              : (r.lot_number ? `Lot ${r.lot_number}` : "");
    const street = [r.road_name, r.road_type ? (STREET_TYPES[r.road_type] ? titleCase(r.road_type) : r.road_type) : null, r.road_suffix]
      .filter(Boolean).map(titleCase).join(" ");
    const sub = titleCase(r.locality || "");
    const tail = [state, postcode || r.postcode || ""].filter(Boolean).join(" ");
    return `${unit ? unit + "/" : ""}${num} ${street}, ${sub}${tail ? " " + tail : ""}`.replace(/^\s+/, "").trim();
  }

  // ---------- 解析用户输入的澳洲地址 ----------
  function parseInput(raw, byName) {
    let s = String(raw || "").toUpperCase().replace(/[.,;]/g, " ").replace(/\s+/g, " ").trim();
    let state = null, postcode = null;
    // 地址末尾的州名（全称 / 缩写 / 中文）、邮编、国家，顺序不固定："PERTH WA 6000"、"PERTH 6000 WA"、
    // "ADELAIDE SOUTH AUSTRALIA 5000"、"…, 西澳, 澳大利亚"。州名只在末尾才认：
    // 街名里的 Victoria St、Queensland Rd、Tasmania Cres 不是州名；"SOUTH AUSTRALIA" 要在去掉 "AUSTRALIA" 之前认出来
    const stateWords = Object.keys(STATE_BY_WORD).sort((a, b) => b.length - a.length);
    for (let pass = 0; pass < 5; pass++) {
      let m;
      const w = stateWords.find(k => s === k || s.endsWith(" " + k) || (/[^\x00-\x7f]/.test(k) && s.endsWith(k)));
      if (w) { state = state || STATE_BY_WORD[w]; s = s.slice(0, -w.length).trim(); continue; }
      if ((m = s.match(/(?:^|\s)(?:AUSTRALIA|澳大利亚|澳洲)$/))) { s = s.slice(0, -m[0].length).trim(); continue; }
      if ((m = s.match(/\s(\d{4})$/))) { postcode = postcode || m[1]; s = s.slice(0, -m[0].length).trim(); continue; }
      if ((m = s.match(/\s(WA|NSW|VIC|QLD|SA|TAS|ACT|NT)$/))) { state = state || m[1]; s = s.slice(0, -m[0].length).trim(); continue; }
      break;
    }
    if (!state && postcode) state = STATE_FROM_PC(postcode);

    let tokens = s.split(" ").filter(Boolean);
    let suburb = null;
    if (byName) {
      for (let n = Math.min(4, tokens.length - 1); n >= 1; n--) {
        const cand = tokens.slice(-n).join(" ");
        const list = byName.get(cand);
        if (list && (!state || list.some(x => x.state === state)) && (!postcode || list.some(x => x.p === postcode))) {
          suburb = cand;
          tokens = tokens.slice(0, -n);
          break;
        }
      }
    }
    let rest = tokens.join(" ")
      .replace(/^(UNIT|APARTMENT|APT|VILLA|TOWNHOUSE|FLAT|SUITE|PENTHOUSE|U)\s*([A-Z]{0,3}\d+[A-Z]?)\s*(?:\/\s*|\s+)/, "$2/")
      .replace(/\s*\/\s*/g, "/");
    tokens = rest.split(" ").filter(Boolean);
    let unit = null, num = null, lot = null;
    if (tokens.length && (/^\d/.test(tokens[0]) || /^[A-Z]{1,3}\d+[A-Z]?\/\d/.test(tokens[0]))) {
      const m = tokens[0].match(/^(?:([A-Z]{0,3}\d+[A-Z]?)\/)?(\d+[A-Z]?)(?:-\d+[A-Z]?)?$/);
      if (m) { unit = m[1] || null; num = m[2]; tokens.shift(); }
    } else if (tokens[0] === "LOT" && /^\d+[A-Z]?$/.test(tokens[1] || "")) {
      lot = tokens[1]; tokens = tokens.slice(2);
    }
    let type = null;
    if (tokens.length > 1 && STREET_TYPES[tokens[tokens.length - 1]]) type = STREET_TYPES[tokens.pop()];
    return { unit, num, lot, street: tokens.join(" "), type, suburb, state, postcode };
  }

  // ---------- 各州查询 ----------
  function scoreRow(r, p) {
    let s = 0;
    if (p.type && STREET_TYPES[r.road_type || ""] === p.type) s += 3;
    if (r.road_name === p.street) s += 5;
    const n = p.num ? parseInt(p.num, 10) : null;
    const a = parseInt(r.road_number_1, 10), b = parseInt(r.road_number_2, 10);
    if (p.num && String(r.road_number_1).toUpperCase() === p.num) s += 30;
    else if (p.num && a && a === n) s += 24;
    else if (n != null && b && n >= a && n <= b) s += 20;
    if (p.lot && String(r.lot_number) === p.lot) s += 30;
    if (p.unit && r.unit && String(r.unit).toUpperCase() === p.unit) s += 8;
    return s;
  }

  function toCandidate(r, state, subEntry, p, opts = {}) {
    let ring = null, pt = r._pt || null, area = null;
    if (r._geom && r._geom.rings && r._geom.rings.length) {
      const mr = simplifyRing(mainRing(r._geom)).map(q => [+q[0].toFixed(7), +q[1].toFixed(7)]);
      ring = mr;
      area = Math.round(ringArea(mr));
      if (!pt) pt = interiorPoint(mr).map(v => +v.toFixed(7));
    }
    if (!pt) return null;
    const exact = !p || (!p.num && !p.lot) || scoreRow(r, p) >= 20;
    const matchedUnit = exact ? (p && p.unit) : null;
    // 如果用户写了单元号（如 2/4）且匹配到了对应门牌，而这个州的地籍只到整块地（如西澳 4 号整块地含两户），标记 sharedLot 提醒点选自己那栋屋顶
    const sharedLot = !!(matchedUnit && !opts.unitPoint);
    const postcode = r.postcode || (subEntry && subEntry.p) || (p && p.postcode) || "";
    const addr = formatAddr(r, state, postcode, matchedUnit);
    return {
      address: addr,
      lat: pt[1],
      lng: pt[0],
      ring,
      area,
      region: state,
      unit: matchedUnit || r.unit || null,
      sharedLot,
      exact,
      _score: p ? scoreRow(r, p) : 10,
      _dist: p && p.num ? Math.abs((parseInt(r.road_number_1, 10) || 9999) - (parseInt(p.num, 10) || 0)) : 0
    };
  }

  async function searchWA(subEntry, p) {
    const base = `locality='${sq(subEntry.upper)}'`;
    const q = where => arcQuery(EP.WA_ADDR, { where, outFields: WA_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 1000 });
    let rows = [];
    if (p.num) rows = await q(`${base} AND road_name='${sq(p.street)}' AND road_number_1='${sq(p.num)}'`).catch(() => []);
    if (!rows.length) rows = await q(`${base} AND road_name='${sq(p.street)}'`);
    if (!rows.length && p.street.length >= 4) rows = await q(`${base} AND road_name LIKE '${sq(p.street.slice(0, p.street.length - 1))}%'`);
    return rows.filter(r => r._geom && r._geom.rings).map(r => toCandidate(r, "WA", subEntry, p)).filter(Boolean);
  }

  function parseNswAddr(r, subUpper) {
    let a = String(r.address || "").toUpperCase().trim(), unit = null;
    const um = a.match(/^(\d+[A-Z]?)\/(.+)$/);
    if (um) { unit = um[1]; a = um[2]; }
    if (subUpper && a.endsWith(" " + subUpper)) a = a.slice(0, -(subUpper.length + 1)).trim();
    const toks = a.split(" ");
    let num1 = null, num2 = null, lot = null;
    if (toks[0] === "LOT" && toks[1]) { lot = toks[1]; toks.splice(0, 2); }
    else if (/^\d/.test(toks[0] || "")) {
      const m = toks[0].match(/^(\d+[A-Z]?)(?:-(\d+[A-Z]?))?$/);
      if (m) { num1 = m[1]; num2 = m[2] || null; toks.shift(); }
    }
    let type = null;
    if (toks.length > 1 && STREET_TYPES[toks[toks.length - 1]]) type = STREET_TYPES[toks.pop()];
    return { road_number_1: num1, road_number_2: num2, lot_number: lot, road_name: toks.join(" "), road_type: type,
             locality: subUpper, unit, _geom: r._geom };
  }
  async function searchNSW(subEntry, p) {
    const q = (where, n = 50) => arcQuery(EP.NSW_PROP, { where, outFields: "address,propid,valnetlotcount", returnGeometry: true, outSR: 4326, resultRecordCount: n });
    let rows = [];
    const fullType = p.type ? (STREET_FULL[p.type] || p.type) : "";
    if (p.num) {
      const tries = [];
      if (p.unit && fullType) tries.push(`address='${sq(`${p.unit}/${p.num} ${p.street} ${fullType} ${subEntry.upper}`)}'`);
      if (fullType) tries.push(`address='${sq(`${p.num} ${p.street} ${fullType} ${subEntry.upper}`)}'`);
      for (const w of tries) { rows = await q(w); if (rows.length) break; }
      if (!rows.length) {
        const prefix = p.unit ? `${p.unit}/${p.num} ${p.street}` : `${p.num} ${p.street}`;
        rows = (await q(`address LIKE '${sq(prefix)} %'`, 500)).filter(r => String(r.address).endsWith(" " + subEntry.upper));
        if (!rows.length && p.unit) {
          rows = (await q(`address LIKE '${sq(`${p.num} ${p.street}`)} %'`, 500)).filter(r => String(r.address).endsWith(" " + subEntry.upper));
        }
      }
    }
    if (!rows.length) {
      const n = p.num ? parseInt(p.num, 10) : 0;
      const baseWhere = `suburbname='${sq(subEntry.upper)}' AND roadname='${sq(p.street)}'`;
      let addrs = [];
      if (isFinite(n) && n > 0) {
        addrs = await arcQuery(EP.NSW_ADDR, {
          where: `${baseWhere} AND (housenumberfirst=${n} OR (housenumberfirst<=${n} AND housenumbersecond>=${n}))`,
          outFields: "propid,housenumberfirst", resultRecordCount: 500
        }).catch(() => []);
      }
      if (!addrs.length) {
        addrs = await arcQuery(EP.NSW_ADDR, { where: baseWhere, outFields: "propid,housenumberfirst", resultRecordCount: 500 });
      }
      addrs.sort((a, b) => Math.abs((a.housenumberfirst || 0) - n) - Math.abs((b.housenumberfirst || 0) - n));
      const ids = [...new Set(addrs.map(a => a.propid).filter(Boolean))].slice(0, 8);
      if (ids.length) rows = await q(`propid IN (${ids.join(",")})`);
    }
    return rows.filter(r => r._geom && r._geom.rings).map(r => toCandidate(parseNswAddr(r, subEntry.upper), "NSW", subEntry, p)).filter(Boolean);
  }

  async function searchVIC(subEntries, p) {
    const locs = [...new Set(subEntries.map(s => s.q || s.upper))];
    const inLoc = `locality_name IN (${locs.map(x => `'${sq(x)}'`).join(",")})`;
    // Vicmap 门牌服务有时很慢（2026-12-14 实测 11–15 秒才回来，原来等 14 秒就放弃、再问一遍，一个地址要转一分钟）：
    // 给它 25 秒、等满了不再问第二遍；这次搜索里只要超时一次，后面的门牌查询就不再问它，直接用 OpenStreetMap 找
    let vicSlow = false;
    const q = async where => {
      if (vicSlow) throw new Error("Vicmap timeout");
      try {
        return await arcQuery(EP.VIC_ADDR, { where, outFields: VIC_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 1000 }, 25000, false);
      } catch (e) {
        if (e && e.name === "AbortError") vicSlow = true;
        throw e;
      }
    };
    const n = p.num ? parseInt(p.num, 10) : null;
    const un = p.unit && /^\d+$/.test(p.unit) ? parseInt(p.unit, 10) : null;
    let addrs = [];
    if (isFinite(n) && n > 0) {
      const numClause = `(house_number_1=${n} OR (house_number_1<=${n} AND house_number_2>=${n}))`;
      if (isFinite(un) && un > 0) {
        addrs = await q(`${inLoc} AND road_name='${sq(p.street)}' AND ${numClause} AND blg_unit_id_1=${un}`).catch(() => []);
      }
      if (!addrs.length) addrs = await q(`${inLoc} AND road_name='${sq(p.street)}' AND ${numClause}`).catch(() => []);
    }
    if (!addrs.length) addrs = await q(`${inLoc} AND road_name='${sq(p.street)}'`);
    if (!addrs.length && p.street.length >= 4) addrs = await q(`${inLoc} AND road_name LIKE '${sq(p.street.slice(0, p.street.length - 1))}%'`);
    const part = (pr, n, x) => n == null || n === "" ? null : `${pr || ""}${n}${x || ""}`;
    const groups = new Map();
    for (const a of addrs) {
      if (!a._geom || a.house_number_1 == null) continue;
      const unit = part(a.blg_unit_prefix_1, a.blg_unit_id_1, a.blg_unit_suffix_1);
      if (p.unit && unit && unit.toUpperCase() !== p.unit) continue;
      const r = {
        road_number_1: part(a.house_prefix_1, a.house_number_1, a.house_suffix_1),
        road_number_2: part("", a.house_number_2, a.house_suffix_2),
        road_name: a.road_name, road_type: STREET_TYPES[a.road_type] || a.road_type, road_suffix: a.road_suffix || null,
        locality: String(a.locality_name || "").replace(/\s*\(.*\)$/, ""), postcode: a.postcode || null,
        unit: p.unit ? unit : null, _pt: [a._geom.x, a._geom.y]
      };
      const key = [r.road_number_1, r.road_name, r.road_type, r.locality, p.unit ? (unit || "") : ""].join("|");
      if (!groups.has(key) || (p.unit && unit && unit.toUpperCase() === p.unit))
        groups.set(key, { r, pt: [a._geom.x, a._geom.y], pfi: a.property_pfi, hasUnitPt: !!(p.unit && unit && unit.toUpperCase() === p.unit) });
    }
    const rank = g => (p.num && String(g.r.road_number_1).toUpperCase() === p.num ? 0 : 1) * 1e6 + (n == null ? 0 : Math.abs((parseInt(g.r.road_number_1, 10) || 9999) - n));
    const top = [...groups.values()].sort((a, b) => rank(a) - rank(b)).slice(0, 6);
    const out = await Promise.all(top.map(async g => {
      const props = await arcQuery(EP.VIC_PROP, atPoint(g.pt, { outFields: "prop_pfi", returnGeometry: true, outSR: 4326 })).catch(() => []);
      const hit = props.find(x => x.prop_pfi === g.pfi) || props[0];
      return toCandidate({ ...g.r, _geom: hit && hit._geom }, "VIC", subEntries[0], p, { unitPoint: g.hasUnitPt });
    }));
    return out.filter(Boolean);
  }

  async function searchQLD(subEntry, p) {
    const q = where => arcQuery(EP.QLD_ADDR, { where, outFields: QLD_FIELDS, resultRecordCount: 1000 });
    const base = `UPPER(locality)='${sq(subEntry.upper)}'`;
    let addrs = [];
    if (p.num) {
      if (p.unit) {
        addrs = await q(`${base} AND UPPER(street_name)='${sq(p.street)}' AND street_no_1='${sq(p.num)}' AND UPPER(unit_number)='${sq(p.unit)}'`).catch(() => []);
      }
      if (!addrs.length) addrs = await q(`${base} AND UPPER(street_name)='${sq(p.street)}' AND street_no_1='${sq(p.num)}'`).catch(() => []);
    }
    if (!addrs.length) addrs = await q(`${base} AND UPPER(street_name)='${sq(p.street)}'`);
    if (!addrs.length && p.street.length >= 4) addrs = await q(`${base} AND UPPER(street_name) LIKE '${sq(p.street.slice(0, p.street.length - 1))}%'`);
    const part = (num, x) => num == null || num === "" ? null : `${num}${x || ""}`;
    const n = p.num ? parseInt(p.num, 10) : null;
    const groups = new Map();
    for (const a of addrs) {
      if (!a.street_no_1 || !a.longitude) continue;
      const unit = part(a.unit_number, a.unit_suffix);
      if (p.unit && unit && unit.toUpperCase() !== p.unit) continue;
      const t = String(a.street_type || "").toUpperCase();
      const r = {
        road_number_1: part(a.street_no_1, a.street_no_1_suffix), road_number_2: part(a.street_no_2, a.street_no_2_suffix),
        road_name: String(a.street_name || "").toUpperCase(), road_type: STREET_TYPES[t] || t || null, road_suffix: a.street_suffix || null,
        locality: String(a.locality || "").toUpperCase(), unit: p.unit ? unit : null, _pt: [a.longitude, a.latitude]
      };
      const key = [r.road_number_1, r.road_name, r.road_type, p.unit ? (unit || "") : ""].join("|");
      if (!groups.has(key) || (p.unit && unit && unit.toUpperCase() === p.unit))
        groups.set(key, { r, pt: [a.longitude, a.latitude], lotplan: a.lotplan, plan: a.plan, hasUnitPt: !!(p.unit && unit && unit.toUpperCase() === p.unit) });
    }
    const rank = g => (p.num && String(g.r.road_number_1).toUpperCase() === p.num ? 0 : 1) * 1e6 + (n == null ? 0 : Math.abs((parseInt(g.r.road_number_1, 10) || 9999) - n));
    const top = [...groups.values()].sort((a, b) => rank(a) - rank(b)).slice(0, 6);
    const out = await Promise.all(top.map(async g => {
      const rows = (await arcQuery(EP.QLD_BASE, atPoint(g.pt, { outFields: "lot,plan,lotplan", returnGeometry: true, outSR: 4326 })).catch(() => [])).filter(r => r._geom && r._geom.rings);
      const hit = rows.find(r => r.lotplan === g.lotplan) || rows.find(r => r.plan === g.plan) || rows[0];
      return toCandidate({ ...g.r, _geom: hit && hit._geom }, "QLD", subEntry, p, { unitPoint: g.hasUnitPt });
    }));
    return out.filter(Boolean);
  }

  async function searchSA(subEntry, p) {
    const street = `${p.street} ${p.type ? (STREET_FULL[p.type] || p.type) : ""}`.trim();
    const u = new URL(`${SAGEO}/findAddressCandidates`);
    const q = { SingleLine: `${p.unit ? p.unit + "/" : ""}${p.num ? p.num + " " : ""}${street} ${subEntry.upper}`, outFields: "*", maxLocations: 30, outSR: 4326, f: "json" };
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, String(v));
    const j = await fetchTimeout(u.href, {}, 12000).then(r => r.json());
    const rows = (j.candidates || []).filter(c => c.attributes && c.attributes.Addr_type === "Address" && c.attributes.HouseNumber &&
      String(c.attributes.Locality).toUpperCase() === subEntry.upper);
    return rows.slice(0, 8).map(c => {
      const a = c.attributes, type = String(a.StreetType || "").toUpperCase(), num = String(a.HouseNumber || "");
      const m = num.match(/^(\d+[A-Z]?)(?:-(\d+[A-Z]?))?$/);
      const unit = a.UnitNumber ? String(a.UnitNumber) : null;
      const r = { road_number_1: m ? m[1] : num, road_number_2: (m && m[2]) || null, road_name: String(a.StreetName || "").toUpperCase(),
                  road_type: STREET_TYPES[type] || type || null, road_suffix: a.StreetDir || null, locality: subEntry.upper,
                  postcode: a.Postcode || subEntry.p, unit, _pt: [c.location.x, c.location.y] };
      return toCandidate(r, "SA", subEntry, p, { unitPoint: !!(p.unit && unit && unit.toUpperCase() === p.unit) });
    }).filter(Boolean);
  }

  async function searchTAS(subEntry, p) {
    const q = where => arcQuery(EP.TAS_ADDR, { where, outFields: TAS_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 1000 });
    const base = `LOCALITY='${sq(subEntry.upper)}'`;
    const n = p.num ? parseInt(p.num, 10) : null;
    let addrs = [];
    if (isFinite(n) && n > 0) {
      addrs = await q(`${base} AND STREET='${sq(p.street)}' AND (ST_NO_FROM=${n} OR (ST_NO_FROM<=${n} AND ST_NO_TO>=${n}))`).catch(() => []);
    }
    if (!addrs.length) addrs = await q(`${base} AND STREET='${sq(p.street)}'`);
    if (!addrs.length && p.street.length >= 4) addrs = await q(`${base} AND STREET LIKE '${sq(p.street.slice(0, p.street.length - 1))}%'`);
    const groups = new Map();
    for (const a of addrs) {
      if (!a.ST_NO_FROM || !a._geom) continue;
      const unit = a.UNIT_NUMB ? String(a.UNIT_NUMB) : null;
      if (p.unit && unit && unit.toUpperCase() !== p.unit) continue;
      const t = String(a.ST_TYPE || "").toUpperCase();
      const r = {
        road_number_1: `${a.ST_NO_FROM}${a.NO1_SUFFIX || ""}`, road_number_2: a.ST_NO_TO ? `${a.ST_NO_TO}${a.NO2_SUFFIX || ""}` : null,
        road_name: String(a.STREET || "").toUpperCase(), road_type: STREET_TYPES[t] || t || null, road_suffix: a.ST_SUFFIX || null,
        locality: subEntry.upper, postcode: a.POSTCODE ? String(a.POSTCODE).padStart(4, "0") : subEntry.p,
        unit: p.unit ? unit : null, _pt: [a._geom.x, a._geom.y]
      };
      const key = [r.road_number_1, r.road_name, r.road_type, p.unit ? (unit || "") : ""].join("|");
      if (!groups.has(key) || (p.unit && unit && unit.toUpperCase() === p.unit))
        groups.set(key, { r, pt: [a._geom.x, a._geom.y], pid: a.PID, hasUnitPt: !!(p.unit && unit && unit.toUpperCase() === p.unit) });
    }
    const rank = g => (p.num && String(g.r.road_number_1).toUpperCase() === p.num ? 0 : 1) * 1e6 + (n == null ? 0 : Math.abs((parseInt(g.r.road_number_1, 10) || 9999) - n));
    const top = [...groups.values()].sort((a, b) => rank(a) - rank(b)).slice(0, 6);
    const out = await Promise.all(top.map(async g => {
      let parcels = g.pid ? await arcQuery(EP.TAS_PARC, { where: `PID=${+g.pid}`, outFields: "PID,TENURE_TY", returnGeometry: true, outSR: 4326 }).catch(() => []) : [];
      if (!parcels.length) parcels = await arcQuery(EP.TAS_PARC, atPoint(g.pt, { outFields: "PID,TENURE_TY", returnGeometry: true, outSR: 4326 })).catch(() => []);
      const hit = parcels.find(x => x._geom && x._geom.rings);
      return toCandidate({ ...g.r, _geom: hit && hit._geom }, "TAS", subEntry, p, { unitPoint: g.hasUnitPt });
    }));
    return out.filter(Boolean);
  }

  async function searchInState(state, entries, p) {
    if (state === "VIC") return searchVIC(entries, p);
    const e = entries[0];
    if (state === "WA") return searchWA(e, p);
    if (state === "NSW") return searchNSW(e, p);
    if (state === "QLD") return searchQLD(e, p);
    if (state === "SA") return searchSA(e, p);
    if (state === "TAS") return searchTAS(e, p);
    return [];
  }

  // 没写区名时（例如只输了 "2/1 perth street"）：先问 Nominatim 全澳有哪些区有这条街
  async function discoverSuburbsForStreet(p, idx, preferState, mapCenter) {
    const found = [];
    const addSub = (name, stHint, pcHint) => {
      if (!name) return;
      const up = String(name).toUpperCase().trim();
      const list = idx.byName.get(up);
      if (!list) return;
      for (const e of list) {
        if (stHint && e.state !== stHint) continue;
        if (pcHint && e.p && e.p !== pcHint) continue;
        if (!found.some(x => x.state === e.state && x.upper === e.upper)) found.push(e);
      }
    };
    // 如果地图已经放大在某个区上，顺便把当前地图所在的区也加入候选
    if (mapCenter && isFinite(mapCenter[0]) && isFinite(mapCenter[1])) {
      const [lat, lng] = mapCenter;
      for (const s of idx.all) {
        if (s.bbox && lng >= s.bbox[0] && lng <= s.bbox[2] && lat >= s.bbox[1] && lat <= s.bbox[3]) addSub(s.upper, s.state, s.p);
      }
    }
    const streetQ = `${p.street} ${p.type ? (STREET_FULL[p.type] || p.type) : ""}`.trim();
    try {
      const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=au&addressdetails=1&limit=10&accept-language=en&q=" + encodeURIComponent(streetQ);
      const r = await fetchTimeout(url, {}, 10000);
      if (r.ok) {
        for (const x of await r.json()) {
          const a = x.address || {};
          const sub = a.suburb || a.town || a.village || a.city_district || a.hamlet || "";
          const st = STATE_BY_WORD[String(a.state || "").toUpperCase()] || STATE_FROM_PC(a.postcode);
          addSub(sub, st, a.postcode);
        }
      }
    } catch (e) {}
    found.sort((a, b) => (b.state === preferState ? 1 : 0) - (a.state === preferState ? 1 : 0));
    return found.slice(0, 6);
  }

  // 主搜索入口：返回 [{ address, lat, lng, ring, area, region, exact, sharedLot, streetOnly }]
  async function search(raw, { preferState = "WA", mapCenter = null, en = false } = {}) {
    const idx = await loadSuburbIndex();
    const p = parseInput(raw, idx.byName);

    let targets = [];   // [[state, [subEntry, ...]], ...]
    if (p.street && p.suburb) {
      let list = idx.byName.get(p.suburb) || [];
      if (p.state) list = list.filter(x => x.state === p.state);
      if (p.postcode) list = list.filter(x => x.p === p.postcode);
      const bySt = new Map();
      for (const e of list) { if (!bySt.has(e.state)) bySt.set(e.state, []); bySt.get(e.state).push(e); }
      targets = [...bySt.entries()].sort((a, b) => (b[0] === preferState ? 1 : 0) - (a[0] === preferState ? 1 : 0)).slice(0, 4);
    } else if (p.street && (p.num || p.lot)) {
      const subs = await discoverSuburbsForStreet(p, idx, preferState, mapCenter);
      targets = subs.map(e => [e.state, [e]]);
    }

    if (targets.length) {
      const settled = await Promise.allSettled(targets.map(([st, entries]) => searchInState(st, entries, p)));
      let all = settled.filter(s => s.status === "fulfilled").flatMap(s => s.value);
      if (all.length) {
        all.sort((a, b) =>
          (b._score - a._score) ||
          ((b.region === preferState ? 1 : 0) - (a.region === preferState ? 1 : 0)) ||
          (a._dist - b._dist));
        const exact = all.filter(x => x.exact);
        // 去掉重复项
        const seen = new Set(), dedup = [];
        for (const item of (exact.length ? exact : all)) {
          const k = item.region + "|" + item.address + "|" + (item.area || "");
          if (seen.has(k)) continue;
          seen.add(k);
          dedup.push(item);
          if (dedup.length >= 8) break;
        }
        if (dedup.length) return { source: "cadastre", items: dedup, parsed: p };
      }
    }

    // 回退：Nominatim（用于没写门牌号的街名、地标、或非六州地址）
    const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=au&addressdetails=1&limit=6&accept-language=" + (en ? "en" : "zh,en") + "&q=" + encodeURIComponent(raw);
    const r = await fetchTimeout(url, {}, 12000);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const list = await r.json();
    const items = list.map(x => {
      const a = x.address || {};
      const streetOnly = x.category === "highway" || ["road", "residential", "street"].includes(x.addresstype);
      const num = a.house_number ? a.house_number + " " : "";
      const cleanAddr = a.road ? `${num}${a.road}, ${a.suburb || a.town || a.city || ""}`.replace(/,\s*$/, "") : "";
      return {
        address: cleanAddr || x.display_name.split(",").slice(0, 3).join(","),
        display: x.display_name,
        lat: +x.lat,
        lng: +x.lon,
        ring: null,
        area: null,
        region: STATE_BY_WORD[String(a.state || "").toUpperCase()] || STATE_FROM_PC(a.postcode) || null,
        streetOnly,
        hasHouseNo: !!a.house_number
      };
    });
    return { source: "nominatim", items, parsed: p };
  }

  // 在地图上点选屋顶时：按经纬度反查这块地的官方边界和门牌地址（不改变用户点的屋顶中心坐标）
  async function lookupAt(lat, lng, state) {
    const pt = [lng, lat];
    try {
      if (state === "WA") {
        const rows = await arcQuery(EP.WA_ADDR, atPoint(pt, { outFields: WA_FIELDS, returnGeometry: true, outSR: 4326 }), 8000);
        const r = rows.find(x => x._geom && x._geom.rings);
        return r ? toCandidate(r, "WA", null, null) : null;
      }
      if (state === "NSW") {
        const rows = await arcQuery(EP.NSW_PROP, atPoint(pt, { outFields: "address,propid", returnGeometry: true, outSR: 4326 }), 8000);
        const r = rows.find(x => x._geom && x._geom.rings && x.address);
        if (!r) return null;
        // 从末尾匹配新州区名
        const idx = await loadSuburbIndex();
        let subUpper = "";
        const toks = String(r.address).toUpperCase().trim().split(" ");
        for (let n = Math.min(4, toks.length - 1); n >= 1; n--) {
          const cand = toks.slice(-n).join(" ");
          const list = idx.byName.get(cand);
          if (list && list.some(s => s.state === "NSW")) { subUpper = cand; break; }
        }
        const subEntry = (idx.byName.get(subUpper) || []).find(s => s.state === "NSW") || null;
        return toCandidate(parseNswAddr(r, subUpper), "NSW", subEntry, null);
      }
      if (state === "VIC") {
        const rows = await arcQuery(EP.VIC_PA, atPoint(pt, {
          outFields: VIC_FIELDS.replace(/(^|,)/g, "$1add_").replace("add_property_pfi", "prop_pfi"),
          returnGeometry: true, outSR: 4326
        }), 8000);
        const hit = rows.find(r => r._geom && r._geom.rings && r.add_house_number_1 != null);
        if (!hit) return null;
        const a = Object.fromEntries(Object.entries(hit).map(([k, v]) => [k.replace(/^add_/, ""), v]));
        const part = (pr, n, x) => n == null || n === "" ? null : `${pr || ""}${n}${x || ""}`;
        return toCandidate({
          road_number_1: part(a.house_prefix_1, a.house_number_1, a.house_suffix_1),
          road_number_2: part("", a.house_number_2, a.house_suffix_2),
          road_name: a.road_name, road_type: STREET_TYPES[a.road_type] || a.road_type, road_suffix: a.road_suffix || null,
          locality: String(a.locality_name || "").replace(/\s*\(.*\)$/, ""), postcode: a.postcode || null, _geom: hit._geom
        }, "VIC", null, null);
      }
      if (state === "QLD") {
        const base = (await arcQuery(EP.QLD_BASE, atPoint(pt, { outFields: "lot,plan,lotplan", returnGeometry: true, outSR: 4326 }), 8000)).filter(r => r._geom && r._geom.rings);
        if (!base.length) return null;
        const b = base[0], scheme = /^0+$/.test(b.lot || "");
        const addrs = await arcQuery(EP.QLD_ADDR, { where: scheme ? `plan='${sq(b.plan)}'` : `lotplan='${sq(b.lotplan)}'`, outFields: QLD_FIELDS, resultRecordCount: 50 }, 8000);
        const a = addrs.find(x => x.street_no_1 && !x.unit_number) || addrs.find(x => x.street_no_1);
        if (!a) return toCandidate({ road_name: "", locality: "", _geom: b._geom }, "QLD", null, null);
        const t = String(a.street_type || "").toUpperCase();
        return toCandidate({
          road_number_1: `${a.street_no_1}${a.street_no_1_suffix || ""}`,
          road_number_2: a.street_no_2 ? `${a.street_no_2}${a.street_no_2_suffix || ""}` : null,
          road_name: String(a.street_name || "").toUpperCase(), road_type: STREET_TYPES[t] || t || null,
          locality: String(a.locality || "").toUpperCase(), _geom: b._geom
        }, "QLD", null, null);
      }
      if (state === "SA") {
        const u = new URL(`${SAGEO}/reverseGeocode`);
        u.searchParams.set("location", `${pt[0]},${pt[1]}`);
        u.searchParams.set("distance", "40");
        u.searchParams.set("outSR", "4326");
        u.searchParams.set("f", "json");
        const j = await fetchTimeout(u.href, {}, 8000).then(r => r.json());
        const a = j.address;
        if (!a || !a.Street) return null;
        return { address: [a.Address || a.Street, a.Suburb || a.Locality, "SA", a.Postal].filter(Boolean).join(" "), lat, lng, ring: null, area: null, region: "SA" };
      }
      if (state === "TAS") {
        const parcels = (await arcQuery(EP.TAS_PARC, atPoint(pt, { outFields: "PID,PROP_ADD,TENURE_TY", returnGeometry: true, outSR: 4326 }), 8000)).filter(r => r._geom && r._geom.rings);
        if (!parcels.length) return null;
        const p0 = parcels[0];
        const ring = simplifyRing(mainRing(p0._geom)).map(q => [+q[0].toFixed(7), +q[1].toFixed(7)]);
        return { address: p0.PROP_ADD ? titleCase(p0.PROP_ADD) + " TAS" : "", lat, lng, ring, area: Math.round(ringArea(ring)), region: "TAS" };
      }
    } catch (e) {}
    return null;
  }

  // ---------- 反向选房第 2、3 级：区界、区里有门牌的路、按官方路名列门牌（2026-12-10 加） ----------
  // 以前第 2 级只用区的外接矩形挑街，邻区的街也混进来（Mount Pleasant 的前 8 条里有 5 条其实在 Brentwood、Booragoon、Applecross），
  // 第 3 级按本区查门牌就查不到。现在区界用各州政府公开的区（locality）多边形，路名用州政府门牌地址库里这个区真正有门牌的路
  // （西澳、新州、维州、昆州、塔州一次查完；南澳只有地址查找服务，第 2 级逐条核对）。
  const BOUNDARY = {
    WA:  { url: `${SLIP}/Boundaries/MapServer/16`, field: "name" },
    NSW: { url: `${NSW_SPATIAL}/NSW_Administrative_Boundaries_Theme/FeatureServer/2`, field: "suburbname" },
    VIC: { url: `${VICMAP}/Vicmap_Admin/FeatureServer/11`, field: "locality_name" },
    QLD: { url: `${QLPPF}/19`, field: "locality" },
    SA:  { url: "https://location.sa.gov.au/server6/rest/services/GrowthManagementPublic/CodeAmendments_BaseLayers_plansadb/MapServer/1", field: "suburb" },
    TAS: { url: `${LIST_TAS}/7`, field: "NAME" }
  };
  // 各州门牌地址库的字段：区名、路名、路的类型、后缀（North 等）、门牌号；upper = 这个库的路名大小写不统一，用 UPPER() 比
  const ROAD_FIELDS = {
    WA:  { url: EP.WA_ADDR,  loc: "locality",        name: "road_name",   type: "road_type",   suffix: "road_suffix",   num: "road_number_1" },
    NSW: { url: EP.NSW_ADDR, loc: "suburbname",      name: "roadname",    type: "roadtype",    suffix: "roadsuffix",    num: "housenumberfirst" },
    VIC: { url: EP.VIC_ADDR, loc: "locality_name",   name: "road_name",   type: "road_type",   suffix: "road_suffix",   num: "house_number_1" },
    QLD: { url: EP.QLD_ADDR, loc: "UPPER(locality)", name: "street_name", type: "street_type", suffix: "street_suffix", num: "street_no_1", upper: true },
    TAS: { url: EP.TAS_ADDR, loc: "LOCALITY",        name: "STREET",      type: "ST_TYPE",     suffix: "ST_SUFFIX",     num: "ST_NO_FROM" }
  };
  // 地址库里的区名：维州同名的区带括号（ASCOT (BALLARAT)），区域名单的 q 就是这个全名
  const locName = subEntry => (subEntry.state === "VIC" && subEntry.q) ? subEntry.q : subEntry.upper;

  // 区界多边形：{ rings: [[[经度, 纬度], …], …] }（含飞地和挖空的部分，判断用奇偶规则）；查不到返回 null，服务出错会抛出
  const boundaryCache = new Map();
  function suburbBoundary(subEntry) {
    const def = subEntry && BOUNDARY[subEntry.state];
    if (!def || !subEntry.bbox || subEntry.bbox.length < 4) return Promise.resolve(null);
    const key = `${subEntry.state}|${locName(subEntry)}|${subEntry.bbox.join(",")}`;
    if (!boundaryCache.has(key)) {
      const [w, s, e, n] = subEntry.bbox;
      const p = arcQuery(def.url, {
        where: `UPPER(${def.field})='${sq(locName(subEntry))}'`,
        // 同名的区（新州、昆州、塔州都有）用区域名单里的范围分开
        geometry: { xmin: w, ymin: s, xmax: e, ymax: n, spatialReference: { wkid: 4326 } },
        geometryType: "esriGeometryEnvelope", inSR: 4326, spatialRel: "esriSpatialRelIntersects",
        outFields: def.field, returnGeometry: true, outSR: 4326, geometryPrecision: 6, maxAllowableOffset: 0.00002
      }, 15000).then(rows => {
        const features = rows.map(r => ((r._geom && r._geom.rings) || []).filter(g => g.length >= 4)).filter(fs => fs.length);
        const rings = features.flat();
        return rings.length ? { rings, features } : null;
      });
      boundaryCache.set(key, p);
      p.catch(() => boundaryCache.delete(key));   // 出错的不留着，下次重查
    }
    return boundaryCache.get(key);
  }

  // 这个区里有门牌号的路：[{ name, type, suffix }]（原样照地址库，第 3 级直接拿去查）；partial = 服务器只给了一部分；
  // 南澳返回 null（没有能按区列路名的公开图层）；服务出错会抛出
  const roadsCache = new Map();
  function localityRoads(subEntry) {
    const f = subEntry && ROAD_FIELDS[subEntry.state];
    if (!f) return Promise.resolve(null);
    const key = `${subEntry.state}|${locName(subEntry)}`;
    if (!roadsCache.has(key)) {
      const p = arcQuery(f.url, {
        where: `${f.loc}='${sq(locName(subEntry))}' AND ${f.num} IS NOT NULL`,
        outFields: `${f.name},${f.type},${f.suffix}`, returnDistinctValues: true, returnGeometry: false,
        orderByFields: f.name
      }, 22000).then(rows => {   // 新州这张表没有区名索引，一次约 13 秒
        const clean = v => (v == null || String(v).trim() === "") ? null : String(v).trim();
        const roads = rows.filter(r => clean(r[f.name])).map(r => ({ name: clean(r[f.name]), type: clean(r[f.type]), suffix: clean(r[f.suffix]) }));
        roads.partial = rows.exceeded;
        return roads;
      });
      roadsCache.set(key, p);
      p.catch(() => roadsCache.delete(key));
    }
    return roadsCache.get(key);
  }

  // OpenStreetMap 的街名（"Mount View Terrace"、"The Esplanade"、"Mowbray Road West"）对上地址库的路名 + 类型 + 后缀
  const SUFFIX_WORDS = { N: "N", NORTH: "N", S: "S", SOUTH: "S", E: "E", EAST: "E", W: "W", WEST: "W", EX: "EX", EXT: "EX", EXTENSION: "EX" };
  const normName = s => String(s || "").toUpperCase().replace(/[’'`.]/g, "").replace(/[-–,/]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/(^| )SAINT(?= )/g, "$1ST").replace(/(^| )MOUNT(?= )/g, "$1MT");
  const typeCanon = t => { const u = String(t || "").toUpperCase().replace(/[^A-Z]/g, ""); return STREET_TYPES[u] || u; };
  const KNOWN_TYPES = new Set(Object.values(STREET_TYPES));
  // 路的类型：同一个缩写算 2 分；仅当至少一方不是已知标准路型时才用子序列匹配（VSTA/VISTA、BDWY/BROADWAY），避免把 COURT↔CIRCUIT、GROVE↔GREEN、ROAD↔RIDGE 跨类混配
  function typeScore(a, b) {
    const x = typeCanon(a), y = typeCanon(b);
    if (!x || !y) return 0;
    if (x === y) return 2;
    if (KNOWN_TYPES.has(x) && KNOWN_TYPES.has(y)) return 0;
    const [s, l] = x.length <= y.length ? [x, y] : [y, x];
    if (s.length < 2 || s[0] !== l[0]) return 0;
    let i = 0;
    for (const ch of l) if (ch === s[i]) i++;
    return i === s.length ? 1 : 0;
  }
  function matchRoad(roads, osmName) {
    if (!Array.isArray(roads) || !roads.length) return null;
    if (!roads._idx) {
      roads._idx = new Map();
      for (const r of roads) {
        const k = normName(r.name);
        if (!roads._idx.has(k)) roads._idx.set(k, []);
        roads._idx.get(k).push(r);
      }
    }
    const toks = normName(osmName).split(" ").filter(Boolean);
    if (!toks.length) return null;
    let suffix = null;
    if (toks.length >= 3 && SUFFIX_WORDS[toks[toks.length - 1]]) suffix = SUFFIX_WORDS[toks.pop()];
    // 两种读法：最后一个词是路的类型（Ogilvie Road）；或者整串都是路名、没有类型（The Esplanade、Broadway）
    const reads = [{ name: toks.join(" "), type: null }];
    if (toks.length >= 2) reads.push({ name: toks.slice(0, -1).join(" "), type: toks[toks.length - 1] });
    let best = null, bestPts = 0;
    for (const rd of reads) {
      for (const r of roads._idx.get(rd.name) || []) {
        let pts = (!rd.type && !r.type) ? 4 : (rd.type && r.type) ? typeScore(rd.type, r.type) * 2 : 0;
        if (!pts) continue;
        const rs = r.suffix ? (SUFFIX_WORDS[r.suffix.toUpperCase()] || r.suffix.toUpperCase()) : null;
        if (suffix && rs && rs !== suffix) continue;   // 拒绝冲突的方向后缀（East vs West）
        if (rs === suffix) pts += 2;
        if (pts > bestPts) { bestPts = pts; best = r; }
      }
    }
    return best;
  }

  // 第 3 级的查询条件：有官方路名（road，来自 localityRoads）时按路名 + 类型 + 后缀精确查，
  // 不会把同区的 Regent Avenue 和 Regent Way 混在一起；没有时退回只按路名查
  function streetWhere(subEntry, rName, road) {
    const f = ROAD_FIELDS[subEntry.state];
    const col = c => (f.upper ? `UPPER(${c})` : c);
    const val = v => `'${sq(f.upper ? String(v).toUpperCase() : v)}'`;
    let where = `${f.loc}='${sq(locName(subEntry))}' AND ${col(f.name)}=${val(road ? road.name : rName)}`;
    if (road) {
      where += road.type ? ` AND ${col(f.type)}=${val(road.type)}` : ` AND (${f.type} IS NULL OR ${f.type}='')`;
      where += road.suffix ? ` AND ${col(f.suffix)}=${val(road.suffix)}` : ` AND (${f.suffix} IS NULL OR ${f.suffix}='')`;
    }
    return where;
  }
  // 街名 → 路名 + 类型 + 后缀（第 3 级没有官方路名时用；正确处理 Mowbray Road West 与 The Parade / The Esplanade）
  function splitStreet(streetDisplayName) {
    const toks = String(streetDisplayName || "").toUpperCase().replace(/[’`]/g, "'").replace(/[.,]/g, " ").trim().split(/\s+/).filter(Boolean);
    let rSuffix = null, rType = null;
    if (toks.length >= 3 && SUFFIX_WORDS[toks[toks.length - 1]]) rSuffix = SUFFIX_WORDS[toks.pop()];
    // "THE PARADE" / "THE ESPLANADE" / "THE AVENUE" 等以 THE 开头且只有两个词的路名不拆类型
    if (toks.length > 1 && !(toks.length === 2 && toks[0] === "THE") && STREET_TYPES[toks[toks.length - 1]]) {
      rType = STREET_TYPES[toks.pop()];
    }
    return { rName: toks.join(" "), rType, rSuffix };
  }
  // 南澳地址查找：一次「街名 区名」最多给 50 个门牌
  function saCandidates(single, max) {
    const u = new URL(`${SAGEO}/findAddressCandidates`);
    u.searchParams.set("SingleLine", single);
    u.searchParams.set("outFields", "Addr_type,HouseNumber,StreetName,StreetType,Locality");
    u.searchParams.set("maxLocations", String(max));
    u.searchParams.set("outSR", "4326");
    u.searchParams.set("f", "json");
    return fetchTimeout(u.href, {}, 8000).then(r => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(j => j.candidates || []);
  }
  const saHit = (c, subEntry, rName, rType, rSuffix) => {
    const a = c.attributes;
    if (!(a && a.Addr_type === "Address" && a.HouseNumber && c.location)) return false;
    if (String(a.Locality || "").toUpperCase() !== subEntry.upper) return false;
    const sn = String(a.StreetName || "").toUpperCase().trim();
    const st = String(a.StreetType || "").toUpperCase().trim();
    const wantFull = [rName, rType ? (STREET_FULL[rType] || rType) : "", rSuffix || ""].filter(Boolean).join(" ");
    const gotFull = [sn, st].filter(Boolean).join(" ");
    if (sn === rName && (!rType || !st || typeScore(st, rType) > 0)) return true;
    // 兼容南澳将 "The Parade" 拆成 StreetName="THE" + StreetType="PARADE" 或带方向后缀
    if (gotFull === wantFull || gotFull === rName) return true;
    return false;
  };

  // 新州按街列门牌：地址字符串表（AddressString）没有坐标，而且按区名、路名查要 13 秒以上（这两个字段没有索引），
  // 所以用门牌点图层（AddressPoint）：区的范围（空间索引，快）+ 地址字符串结尾「路名 类型 [后缀] 区名」，约 0.5 秒（2026-12-10 起）。
  // 返回 [{ num, lat, lng }]；同一个门牌号有好几个单元（1/30、2/30）时留不带单元号的那个
  const NSW_POINTS = `${NSW_SPATIAL}/NSW_Geocoded_Addressing_Theme/FeatureServer/1`;
  async function nswStreetPoints(subEntry, rName, rType, road, rSuffix) {
    const sufFull = { N: "NORTH", S: "SOUTH", E: "EAST", W: "WEST", EX: "EXTENSION" };
    const street = road ? [road.name, road.type, road.suffix].filter(Boolean).join(" ")
                        : [rName, rType ? (STREET_FULL[rType] || rType) : "", rSuffix ? (sufFull[rSuffix] || rSuffix) : ""].filter(Boolean).join(" ");
    const tail = `${street} ${subEntry.upper}`;
    const [w, s, e, n] = subEntry.bbox;
    const rows = await arcQuery(NSW_POINTS, {
      where: `address LIKE '% ${sq(tail)}'`,
      geometry: { xmin: w - 0.002, ymin: s - 0.002, xmax: e + 0.002, ymax: n + 0.002, spatialReference: { wkid: 4326 } },
      geometryType: "esriGeometryEnvelope", inSR: 4326, spatialRel: "esriSpatialRelIntersects",
      outFields: "address,housenumber", returnGeometry: true, outSR: 4326, resultRecordCount: 2000
    }, 12000);
    const best = new Map();
    for (const r of rows) {
      if (!r._geom || r._geom.x == null || !r.housenumber) continue;
      const addr = String(r.address || "").toUpperCase().trim();
      if (addr.replace(/^\S+\s+/, "") !== tail) continue;   // 第一个词是门牌号（或 单元/门牌）：Lower Gibbes Street 不算 Gibbes Street
      // 门牌号取地址第一个词「/」后面的部分（单元地址的 housenumber 是「1/3」这样的，不能当成 1 号）
      const first = addr.split(" ")[0], isUnit = first.includes("/");
      const num = first.split("/").pop();
      if (!/^\d/.test(num)) continue;
      const prev = best.get(num);
      if (!prev || (prev.isUnit && !isUnit)) best.set(num, { num, isUnit, lat: r._geom.y, lng: r._geom.x, street: titleCase(street) });
    }
    const list = [...best.values()];
    if (rows.exceeded) list.exceeded = true;
    return list;
  }

  // 这条街在这个区里的门牌大概在哪：[[纬度, 经度], …]（第 2 级核对前几名的街旁边真有本区的门牌用；只要粗略位置，数据量小）；
  // 服务出错会抛出。西澳是地块多边形：取简化后地块的内部点（和第 3 级一样的算法）
  // 返回 [[纬度, 经度, 门牌号], …]（门牌号给第 2 级按单双号分两侧用，和第 3 级一样）
  async function streetAddressPoints(subEntry, streetDisplayName, road) {
    if (!subEntry || !streetDisplayName) return [];
    const { rName, rType, rSuffix } = splitStreet(streetDisplayName);
    if (!rName) return [];
    const state = subEntry.state;
    const sufFull = { N: "NORTH", S: "SOUTH", E: "EAST", W: "WEST", EX: "EXTENSION" };
    if (state === "SA") {
      const dispStreet = titleCase([rName, rType ? (STREET_FULL[rType] || rType) : "", rSuffix ? (sufFull[rSuffix] || rSuffix) : ""].filter(Boolean).join(" "));
      const hit = c => saHit(c, subEntry, rName, rType, rSuffix), toPt = c => [c.location.y, c.location.x, c.attributes.HouseNumber];
      const cands = await saCandidates(`${dispStreet} ${subEntry.upper}`, 50);
      let pts = cands.filter(hit).map(toPt);
      // 南澳地址查询只给最多 50 个候选，而且会偏向一侧（例 Norwood 的 Edward Street 给的 43 个全是单号，实际双号也有 7 个）：
      // 只有单号（或只有双号）时，再用第 3 级同一套查法（按 1、2、6、11…80 号分几次查）把这条街的门牌补全；还是只有一种，
      // 才算这条街只有一侧有门牌（例 Norwood 的 Sheppards Lane 只有 2、4 号）。只查「2 号」不够：Edward Street 的双号从大号开始。
      // 补查出错时 sideUnknown = true，第 2 级不判断只有一侧
      const par = new Set(pts.map(p => parseInt(p[2], 10) % 2).filter(x => x === 0 || x === 1));
      let sideUnknown = false;
      if (par.size === 1) {
        try { pts = pts.concat((await listStreetAddresses(subEntry, streetDisplayName, road)).map(a => [a.lat, a.lng, a.num])); }
        catch (e) { sideUnknown = true; }
      }
      pts.sample = true;   // 单双号的个数不准，不能按比例判断，只能看有没有
      pts.sideUnknown = sideUnknown;
      return pts;
    }
    if (state === "NSW") {
      const list = await nswStreetPoints(subEntry, rName, rType, road, rSuffix);
      const pts = list.map(p => [p.lat, p.lng, p.num]);
      if (list.exceeded) { pts.sample = true; pts.truncated = true; pts.sideUnknown = true; }
      return pts;
    }
    const f = ROAD_FIELDS[state];
    if (!f) return [];
    const where = `${streetWhere(subEntry, rName, road)} AND ${f.num} IS NOT NULL`;
    if (state === "QLD") {
      const b = subEntry.bbox;
      const qParams = { where, outFields: `latitude,longitude,${f.num}`, resultRecordCount: 400 };
      if (b && b.length >= 4) {
        Object.assign(qParams, {
          geometry: { xmin: b[0] - 0.01, ymin: b[1] - 0.01, xmax: b[2] + 0.01, ymax: b[3] + 0.01, spatialReference: { wkid: 4326 } },
          geometryType: "esriGeometryEnvelope", inSR: 4326, spatialRel: "esriSpatialRelIntersects"
        });
      }
      const rows = await arcQuery(f.url, qParams, 10000);
      const pts = rows.filter(a => a.latitude && a.longitude && (!b || (+a.longitude >= b[0] - 0.01 && +a.longitude <= b[2] + 0.01 && +a.latitude >= b[1] - 0.01 && +a.latitude <= b[3] + 0.01)))
        .map(a => [+a.latitude, +a.longitude, a[f.num]]);
      if (rows.exceeded) { pts.sample = true; pts.truncated = true; }   // 超过 400 个只拿到一部分
      return pts;
    }
    const rows = await arcQuery(f.url, { where, outFields: f.num, returnGeometry: true, outSR: 4326, geometryPrecision: 6, resultRecordCount: 400,
                                         ...(state === "WA" ? { maxAllowableOffset: 0.00005 } : {}) }, 10000);
    const out = [];
    for (const r of rows) {
      const g = r._geom;
      if (!g) continue;
      if (g.rings && g.rings.length) { const pt = interiorPoint(simplifyRing(mainRing(g))); out.push([pt[1], pt[0], r[f.num]]); }
      else if (g.x != null && g.y != null) out.push([g.y, g.x, r[f.num]]);
    }
    if (rows.exceeded) { out.sample = true; out.truncated = true; }   // 超过 400 个只拿到一部分
    return out;
  }

  // 按「州 + 区名 + 街名」一次性列出整条街真实存在的门牌号与坐标（供反向 AI 找房第 3 级“精确到几号”用）
  // road：第 2 级对上的官方路名 { name, type, suffix }（2026-12-10 起），有就按它精确查
  async function listStreetAddresses(subEntry, streetDisplayName, road = null) {
    if (!subEntry || !streetDisplayName) return [];
    const state = subEntry.state;
    const { rName, rType, rSuffix } = splitStreet(streetDisplayName);
    if (!rName) return [];
    const out = new Map();
    const pushItem = (numRaw, streetStr, lat, lng, ring = null) => {
      if (!numRaw || !isFinite(lat) || !isFinite(lng)) return;
      const numStr = String(numRaw).trim().toUpperCase();
      const numInt = parseInt(numStr, 10);
      if (!isFinite(numInt) || numInt <= 0) return;
      if (out.has(numStr)) return;
      const pc = subEntry.p ? " " + subEntry.p : "";
      const addr = `${numStr} ${streetStr}, ${subEntry.n} ${state}${pc}`.trim();
      out.set(numStr, { num: numStr, numInt, address: addr, lat: +lat.toFixed(7), lng: +lng.toFixed(7), ring });
    };
    const sufFull = { N: "NORTH", S: "SOUTH", E: "EAST", W: "WEST", EX: "EXTENSION" };
    const dispStreet = titleCase([rName, rType ? (STREET_FULL[rType] || rType) : "", rSuffix ? (sufFull[rSuffix] || rSuffix) : ""].filter(Boolean).join(" "));
    try {
      if (state === "WA") {
        const where = streetWhere(subEntry, rName, road);
        const rows = await arcQuery(EP.WA_ADDR, { where, outFields: WA_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 400 }, 10000);
        for (const r of rows) {
          if (!r.road_number_1 || !r._geom || !r._geom.rings || !r._geom.rings.length) continue;
          const mr = simplifyRing(mainRing(r._geom)).map(q => [+q[0].toFixed(7), +q[1].toFixed(7)]);
          const pt = interiorPoint(mr);
          const stName = titleCase([r.road_name, r.road_type, r.road_suffix].filter(Boolean).join(" "));
          pushItem(r.road_number_1, stName || dispStreet, pt[1], pt[0], mr);
        }
      } else if (state === "NSW") {
        // 以前查的地址字符串表没有坐标，这里一个门牌都留不下（新州第 3 级一直查不到门牌），2026-12-10 改查门牌点图层
        for (const p of await nswStreetPoints(subEntry, rName, rType, road, rSuffix)) pushItem(p.num, p.street || dispStreet, p.lat, p.lng);
      } else if (state === "VIC") {
        const rows = await arcQuery(EP.VIC_ADDR, {
          where: streetWhere(subEntry, rName, road),
          outFields: "house_prefix_1,house_number_1,house_suffix_1,road_name,road_type",
          returnGeometry: true, outSR: 4326, resultRecordCount: 400
        }, 10000);
        for (const a of rows) {
          if (a.house_number_1 == null || !a._geom || a._geom.x == null) continue;
          const num = `${a.house_prefix_1 || ""}${a.house_number_1}${a.house_suffix_1 || ""}`;
          const stName = titleCase([a.road_name, a.road_type].filter(Boolean).join(" "));
          pushItem(num, stName || dispStreet, a._geom.y, a._geom.x);
        }
      } else if (state === "QLD") {
        const b = subEntry.bbox;
        const qParams = {
          where: streetWhere(subEntry, rName, road),
          outFields: "street_no_1,street_no_1_suffix,street_name,street_type,latitude,longitude",
          resultRecordCount: 400
        };
        if (b && b.length >= 4) {
          Object.assign(qParams, {
            geometry: { xmin: b[0] - 0.01, ymin: b[1] - 0.01, xmax: b[2] + 0.01, ymax: b[3] + 0.01, spatialReference: { wkid: 4326 } },
            geometryType: "esriGeometryEnvelope", inSR: 4326, spatialRel: "esriSpatialRelIntersects"
          });
        }
        const rows = await arcQuery(EP.QLD_ADDR, qParams, 10000);
        for (const a of rows) {
          if (!a.street_no_1 || !a.longitude || !a.latitude) continue;
          if (b && (+a.longitude < b[0] - 0.01 || +a.longitude > b[2] + 0.01 || +a.latitude < b[1] - 0.01 || +a.latitude > b[3] + 0.01)) continue;
          const num = `${a.street_no_1}${a.street_no_1_suffix || ""}`;
          const stName = titleCase([a.street_name, a.street_type].filter(Boolean).join(" "));
          pushItem(num, stName || dispStreet, a.latitude, a.longitude);
        }
      } else if (state === "TAS") {
        const rows = await arcQuery(EP.TAS_ADDR, {
          where: streetWhere(subEntry, rName, road),
          outFields: "ST_NO_FROM,NO1_SUFFIX,STREET,ST_TYPE",
          returnGeometry: true, outSR: 4326, resultRecordCount: 400
        }, 10000);
        for (const a of rows) {
          if (!a.ST_NO_FROM || !a._geom || a._geom.x == null) continue;
          const num = `${a.ST_NO_FROM}${a.NO1_SUFFIX || ""}`;
          const stName = titleCase([a.STREET, a.ST_TYPE].filter(Boolean).join(" "));
          pushItem(num, stName || dispStreet, a._geom.y, a._geom.x);
        }
      } else if (state === "SA") {
        // 不带门牌号查一次（最多 50 个），再按几个门牌号各查一次补全；只留这个区、这条路（类型也要对上）的
        const probes = [null, 1, 2, 6, 11, 18, 25, 34, 45, 60, 80];
        const lists = await Promise.all(probes.map(n =>
          saCandidates(`${n == null ? "" : n + " "}${dispStreet} ${subEntry.upper}`, n == null ? 50 : 12).catch(() => null)));
        if (lists.every(l => l === null)) throw new Error("SA geocoder did not respond");
        for (const c of lists.filter(Boolean).flat()) {
          if (!saHit(c, subEntry, rName, rType, rSuffix)) continue;
          pushItem(c.attributes.HouseNumber, dispStreet, c.location.y, c.location.x);
        }
      }
    } catch (e) {
      // 服务没回应（超时、出错）和「真的没有门牌」分开说（2026-12-10 起；以前都显示成查不到门牌）
      throw new Error(T(`${state} 州政府地址服务这次没有回应，请稍后再点一次。`, `The ${state} government address service did not respond — please try again shortly.`));
    }
    return [...out.values()].sort((a, b) => a.numInt - b.numInt);
  }

  window.GEPAddr = { search, lookupAt, listStreetAddresses, parseInput, loadSuburbIndex, suburbBoundary, localityRoads, matchRoad, streetAddressPoints };
})();
