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
  async function arcQuery(layerUrl, params, timeoutMs = 14000) {
    const u = new URL(`${layerUrl}/query`);
    const all = { f: "json", returnGeometry: false, outFields: "*", ...params };
    for (const [k, v] of Object.entries(all)) u.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    const send = () => u.href.length > 1800
      ? fetchTimeout(`${layerUrl}/query`, { method: "POST", body: u.searchParams }, timeoutMs)
      : fetchTimeout(u.href, {}, timeoutMs);
    const res = await send().catch(() => new Promise(r => setTimeout(r, 800)).then(send));
    if (!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    if (j.error) throw new Error(j.error.message || "ArcGIS query error");
    return (j.features || []).map(f => ({ ...f.attributes, _geom: f.geometry }));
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
    const q = where => arcQuery(EP.VIC_ADDR, { where, outFields: VIC_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 1000 });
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

  // 按「州 + 区名 + 街名」一次性列出整条街真实存在的门牌号与坐标（供反向 AI 找房第 3 级“精确到几号”用）
  async function listStreetAddresses(subEntry, streetDisplayName) {
    if (!subEntry || !streetDisplayName) return [];
    const state = subEntry.state;
    const toks = String(streetDisplayName).toUpperCase().replace(/[.,']/g, " ").trim().split(/\s+/).filter(Boolean);
    let rType = null;
    if (toks.length > 1 && STREET_TYPES[toks[toks.length - 1]]) rType = STREET_TYPES[toks.pop()];
    const rName = toks.join(" ");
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
    const dispStreet = titleCase([rName, rType ? (STREET_FULL[rType] || rType) : ""].filter(Boolean).join(" "));
    try {
      if (state === "WA") {
        const where = `locality='${sq(subEntry.upper)}' AND road_name='${sq(rName)}'`;
        const rows = await arcQuery(EP.WA_ADDR, { where, outFields: WA_FIELDS, returnGeometry: true, outSR: 4326, resultRecordCount: 400 }, 10000);
        for (const r of rows) {
          if (!r.road_number_1 || !r._geom || !r._geom.rings || !r._geom.rings.length) continue;
          const mr = simplifyRing(mainRing(r._geom)).map(q => [+q[0].toFixed(7), +q[1].toFixed(7)]);
          const pt = interiorPoint(mr);
          const stName = titleCase([r.road_name, r.road_type, r.road_suffix].filter(Boolean).join(" "));
          pushItem(r.road_number_1, stName || dispStreet, pt[1], pt[0], mr);
        }
      } else if (state === "NSW") {
        const rows = await arcQuery(EP.NSW_ADDR, {
          where: `suburbname='${sq(subEntry.upper)}' AND roadname='${sq(rName)}'`,
          outFields: "housenumberfirst,housenumberfirstsuffix,roadname,roadtype",
          returnGeometry: true, outSR: 4326, resultRecordCount: 400
        }, 10000);
        for (const r of rows) {
          if (!r.housenumberfirst || !r._geom || r._geom.x == null) continue;
          const num = `${r.housenumberfirst}${r.housenumberfirstsuffix || ""}`;
          const stName = titleCase([r.roadname, r.roadtype].filter(Boolean).join(" "));
          pushItem(num, stName || dispStreet, r._geom.y, r._geom.x);
        }
      } else if (state === "VIC") {
        const loc = subEntry.q || subEntry.upper;
        const rows = await arcQuery(EP.VIC_ADDR, {
          where: `locality_name='${sq(loc)}' AND road_name='${sq(rName)}'`,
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
        const rows = await arcQuery(EP.QLD_ADDR, {
          where: `UPPER(locality)='${sq(subEntry.upper)}' AND UPPER(street_name)='${sq(rName)}'`,
          outFields: "street_no_1,street_no_1_suffix,street_name,street_type,latitude,longitude",
          resultRecordCount: 400
        }, 10000);
        for (const a of rows) {
          if (!a.street_no_1 || !a.longitude || !a.latitude) continue;
          const num = `${a.street_no_1}${a.street_no_1_suffix || ""}`;
          const stName = titleCase([a.street_name, a.street_type].filter(Boolean).join(" "));
          pushItem(num, stName || dispStreet, a.latitude, a.longitude);
        }
      } else if (state === "TAS") {
        const rows = await arcQuery(EP.TAS_ADDR, {
          where: `LOCALITY='${sq(subEntry.upper)}' AND STREET='${sq(rName)}'`,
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
        const probes = [1, 2, 6, 11, 18, 25, 34, 45, 60, 80];
        const lists = await Promise.all(probes.map(n => {
          const u = new URL(`${SAGEO}/findAddressCandidates`);
          u.searchParams.set("SingleLine", `${n} ${dispStreet} ${subEntry.upper}`);
          u.searchParams.set("outFields", "Addr_type,HouseNumber,StreetName,StreetType,Locality");
          u.searchParams.set("maxLocations", "12");
          u.searchParams.set("outSR", "4326");
          u.searchParams.set("f", "json");
          return fetchTimeout(u.href, {}, 8000).then(r => r.json()).then(j => j.candidates || []).catch(() => []);
        }));
        for (const c of lists.flat()) {
          const a = c.attributes;
          if (!a || a.Addr_type !== "Address" || !a.HouseNumber || !c.location) continue;
          if (String(a.Locality || "").toUpperCase() !== subEntry.upper) continue;
          if (String(a.StreetName || "").toUpperCase() !== rName) continue;
          pushItem(a.HouseNumber, dispStreet, c.location.y, c.location.x);
        }
      }
    } catch (e) {}
    return [...out.values()].sort((a, b) => a.numInt - b.numInt);
  }

  window.GEPAddr = { search, lookupAt, listStreetAddresses, parseInput, loadSuburbIndex };
})();
