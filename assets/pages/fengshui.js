"use strict";
// ============================================================
//  设置、小工具
// ============================================================
const FS = window.FengShui, CAL = window.GEPCal, ZW = window.GEPZiwei, REV = window.GEPReverse, FP = window.GEPFloorplan, en = !!GEP.en;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const STORE = "ge_p_fengshui";              // 房子的位置、朝向、年份、起卦方法（不是个人资料）
const BIRTH_STORE = "ge_p_fengshui_birth";  // 出生资料：只有勾选"记住"才存
const HUNT_STORE = "ge_p_househunt";        // 找房页的候选房源（只读）
const LANG_SWAP_STORE = "ge_p_fengshui_lang_swap"; // 切换中英文刷新时一次性暂存表单状态（读完即删，不落盘）
const r1 = v => (Math.round(v * 10) / 10).toFixed(1);
const signed = v => (v >= 0 ? "+" : "−") + r1(Math.abs(v));
const seg = (el, v) => el.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
const onSeg = (el, fn) => el.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b) { seg(el, b.dataset.v); fn(b.dataset.v); } });
const LV = { good: ["✓", "吉", "good"], info: ["i", "提示", "note"], warn: ["!", "注意", "caution"], bad: ["✕", "凶", "bad"] };
const lvIcon = l => `<span class="lv ${l}" aria-hidden="true">${LV[l][0]}</span>`;
const lvText = l => T(LV[l][1], LV[l][2]);
const par = x => (en ? ` (${x})` : `（${x}）`);
// 点 (x, y) 在多边形 ring（[[经度, 纬度], …]）里面吗
function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// 出生地：[中文, English, 时区, 经度, 南半球]
// 出生地城市表（时区、经纬度）在 assets/birth.js，和命理页共用
const PLACES = window.GEPBirth.PLACES;
const placeById = id => { const [g, i] = String(id).split(":").map(Number); return PLACES[g] && PLACES[g][2][i]; };

// ============================================================
//  保存的设置
// ============================================================
const st = { lat: null, lng: null, label: "", address: "", ring: null, region: null, facing: null, facingAuto: false, degMode: "true",
             year: "", mhHow: "time", mhNum: "", mhAt: "", basemap: "street",
             luoOn: false, luoLat: null, luoLng: null, luoCityId: "", luoLabel: "", luoNorth: "mag", luoLines: "mountain", luoSize: 320, luoAlpha: 0.88, hhId: null, hhNo: null,
             main: "std", familyWeight: "balanced", useChartFlip: false,
             propType: "house", aptBasis: "balcony", aptBldgDeg: null, aptBldgRoad: "", aptBalconyDeg: null, aptDoorDir: "", aptDoorDeg: null, aptFloor: "" };   // main：房子以哪一种为主（std 不对调 / flip 南北对调）；propType：house / villa / apt
let langSwap = null;
function load() {
  try {
    const raw = sessionStorage.getItem(LANG_SWAP_STORE);
    if (raw) { sessionStorage.removeItem(LANG_SWAP_STORE); langSwap = JSON.parse(raw); }
  } catch (e) {}
  if (langSwap && langSwap.st) { Object.assign(st, langSwap.st); return; }
  try { Object.assign(st, JSON.parse(localStorage.getItem(STORE) || "{}")); } catch (e) {}
  // 网址里的参数（找房页面以后可以直接带位置过来）：?lat=…&lng=…&facing=…&year=…&addr=…
  const u = new URLSearchParams(location.search);
  if (u.has("lat") && u.has("lng") && isFinite(+u.get("lat")) && isFinite(+u.get("lng"))) {
    Object.assign(st, { lat: +u.get("lat"), lng: +u.get("lng"), label: u.get("addr") || "", address: u.get("addr") || "", ring: null, region: null, facing: null, facingAuto: false });
    if (u.has("facing") && isFinite(+u.get("facing"))) st.facing = FS.norm(+u.get("facing"));
    if (u.has("year")) st.year = u.get("year");
  }
  // 从找房页某个候选房源的「风水详情」进来：?hh=候选房源 id（地块边界、地址都从找房页的资料里读；以前在这里调过的朝向和年份也带上）
  const hh = u.get("hh");
  if (hh) {
    const c = huntCandidates().find(x => x.id === hh);
    if (c) {
      const ov = FS.hhOverride(c.id) || {};
      Object.assign(st, { lat: c.pt[1], lng: c.pt[0], label: c.address, address: c.address, ring: c.ring || null, region: c.region,
                          hhId: c.id, hhNo: c.no, facing: null, facingAuto: false, year: ov.year || "" });
      if (ov.facing != null) st.facing = st.degMode === "mag" ? FS.norm(ov.facing - FS.declination(st.lat, st.lng)) : ov.facing;
      openedFromHunt = true;
    }
    // 网址里的 hh 用完就去掉：之后刷新页面不会又跳回这间房
    u.delete("hh");
    try { history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : "") + location.hash); } catch (e) {}
  }
}
let openedFromHunt = false;
const save = () => {
  try { localStorage.setItem(STORE, JSON.stringify(st)); } catch (e) {}
  // 这间房是找房页的候选房源：手动调过的朝向（真北度数）和建成年份同步给找房页（找房页的「风水」一行会自动重查）
  if (st.hhId) FS.setHhOverride(st.hhId, { facing: st.facingAuto || st.facing == null ? null : trueFacing(), year: st.year });
};
function loadBirth() { try { return JSON.parse(localStorage.getItem(BIRTH_STORE) || "null"); } catch (e) { return null; } }
function saveBirth() {
  try {
    if (!$("bRemember").checked) { localStorage.removeItem(BIRTH_STORE); return; }
    localStorage.setItem(BIRTH_STORE, JSON.stringify(readBirthForm()));
  } catch (e) {}
}

// ============================================================
//  地图
// ============================================================
let map, baseLayers = {}, houseMarker = null, facingHandle = null, draggingFacing = false, lotLayer, facingLayer, featureLayer, featureMarkers = {};
let luoLayer = null, luoHub = null, draggingLuo = false;
// 把政府地图服务的图片切成地图瓦片（西澳航拍图用；和找房页面一样）
const ArcExport = window.L ? L.TileLayer.extend({
  getTileUrl(c) {
    const ts = this.getTileSize(), crs = this._map.options.crs;
    const nw = crs.project(this._map.unproject(c.scaleBy(ts), c.z));
    const se = crs.project(this._map.unproject(c.add([1, 1]).scaleBy(ts), c.z));
    return this._url + "&bbox=" + [nw.x, se.y, se.x, nw.y].map(v => v.toFixed(2)).join(",");
  }
}) : null;
// 房子在哪个州（大致范围，只用来选航拍图）：昆州 / 新州边界约南纬 29°（东段到 28.2°）；新州 / 维州边界大致沿墨累河
const MURRAY = [[141, -34.0], [142.2, -34.15], [143.3, -34.7], [144.75, -36.13], [146.92, -36.08], [148.2, -36.8], [149.98, -37.5]];
function stateOf(lat, lng) {
  if (lat < -39.3) return "TAS";
  if (lng < 129) return "WA";
  if (lng < 138) return lat > -26 ? "NT" : "SA";
  if (lng < 141) return lat > -26 ? "QLD" : "SA";
  if (lat > (lng < 149 ? -29 : -29 + (lng - 149) * 0.18)) return "QLD";
  let top = -37.5;
  for (let i = 0; i + 1 < MURRAY.length; i++) {
    const [x1, y1] = MURRAY[i], [x2, y2] = MURRAY[i + 1];
    if (lng >= x1 && lng <= x2) { top = y1 + (y2 - y1) * (lng - x1) / (x2 - x1); break; }
  }
  return lat < top ? "VIC" : "NSW";
}
function initMap() {
  if (!window.L) {
    const el = $("map");
    if (el) el.innerHTML = `<div class="none" style="padding:36px 16px">${esc(T("地图库暂时无法加载（网络或 CDN 波动），下方的朝向、户型图罗盘、八字与反向选房仍可正常使用。", "Map library could not load right now — facing input, floorplan compass, BaZi and reverse hunt below still work."))}</div>`;
    return;
  }
  const c = st.lat != null ? [st.lat, st.lng] : [-31.95, 115.86];
  map = L.map("map", { scrollWheelZoom: false, zoomSnap: 0.5 }).setView(c, st.lat != null ? 18 : 11);
  baseLayers.street = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 20, maxNativeZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
  const SLIP = "https://public-services.slip.wa.gov.au/public/rest/services/SLIP_Public_Services";
  baseLayers.WA = new ArcExport(`${SLIP}/Locate/MapServer/export?f=image&bboxSR=3857&imageSR=3857&size=256,256&dpi=96&format=jpg`,
    { maxZoom: 20, attribution: T("航拍图", "Aerial") + " &copy; Landgate / SLIP" });
  baseLayers.NSW = L.tileLayer("https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 20, maxNativeZoom: 19, attribution: T("航拍图", "Aerial") + " &copy; Spatial Services NSW" });
  baseLayers.QLD = L.tileLayer("https://spatial-img.information.qld.gov.au/arcgis/rest/services/Basemaps/LatestStateProgram_AllUsers/ImageServer/tile/{z}/{y}/{x}",
    { maxZoom: 20, attribution: T("航拍图", "Aerial") + " &copy; State of Queensland" });
  baseLayers.VIC = L.tileLayer("https://base.maps.vic.gov.au/wmts/AERIAL_WM_256/EPSG:3857:256/{z}/{x}/{y}.png",
    { maxZoom: 20, maxNativeZoom: 19, attribution: T("航拍图 &copy; Vicmap（维州政府）", "Aerial &copy; Vicmap (Victorian Government)") });
  baseLayers.TAS = L.tileLayer("https://services.thelist.tas.gov.au/arcgis/rest/services/Basemaps/Orthophoto/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 20, maxNativeZoom: 19, attribution: T("航拍图 &copy; State of Tasmania（theLIST，CC BY-NC-ND 3.0 AU）", "Aerial &copy; State of Tasmania (theLIST, CC BY-NC-ND 3.0 AU)") });
  lotLayer = L.layerGroup().addTo(map);
  facingLayer = L.layerGroup().addTo(map);
  luoLayer = L.layerGroup().addTo(map);
  featureLayer = L.layerGroup().addTo(map);
  seg($("basemap"), st.basemap);
  onSeg($("basemap"), v => { st.basemap = v; save(); showBasemap(); });
  showBasemap();
  map.on("click", e => setHouse({ lat: e.latlng.lat, lng: e.latlng.lng, keepAddress: true, lookupLot: true }));
  map.on("zoomend", () => { if (st.lat != null && st.facing != null) drawFacing(); });
  map.on("moveend", () => { if (st.basemap === "aerial") showBasemap(); });
  map.on("focus", () => map.scrollWheelZoom.enable());
  map.on("blur", () => map.scrollWheelZoom.disable());
}
// 航拍图按当前地图视野所在的州；南澳、北领地没有公开的航拍图，用街道图
function showBasemap() {
  if (!map) return;
  const c = map ? map.getCenter() : (st.lat != null ? { lat: st.lat, lng: st.lng } : { lat: -31.95, lng: 115.86 });
  const s = stateOf(c.lat, c.lng);
  const want = st.basemap === "aerial" && baseLayers[s] ? s : "street";
  for (const [k, layer] of Object.entries(baseLayers)) { if (k === want) layer.addTo(map); else if (map.hasLayer(layer)) map.removeLayer(layer); }
  const aerialBtn = $("basemap").querySelector('[data-v="aerial"]');
  aerialBtn.title = baseLayers[s] ? "" : T("这个州没有公开的航拍图", "No public aerial photos for this state");
}
const destLL = (lat, lng, deg, m) => [lat + m * Math.cos(deg * Math.PI / 180) / 110540, lng + m * Math.sin(deg * Math.PI / 180) / (111320 * Math.cos(lat * Math.PI / 180))];
const houseName = () => st.label || T("地图上点的位置", "Spot picked on the map");
function drawHouse() {
  if (lotLayer) lotLayer.clearLayers();
  if (st.lat == null) return;
  if (map && window.L) {
    if (!houseMarker) {
      houseMarker = L.marker([st.lat, st.lng], { draggable: true, icon: L.divIcon({ className: "hmk", html: "<span></span>", iconSize: [24, 24], iconAnchor: [12, 12] }),
                                                 title: T("房子屋顶中心（可拖动；不要点在大门口）", "Centre of the roof (drag to move; not the front door)") }).addTo(map);
      houseMarker.on("dragend", () => { const p = houseMarker.getLatLng(); setHouse({ lat: p.lat, lng: p.lng, keepAddress: true, lookupLot: true }); });
    } else houseMarker.setLatLng([st.lat, st.lng]);
    if (st.ring && lotLayer) L.polygon(st.ring.map(p => [p[1], p[0]]), { color: "#c8402a", weight: 2, fillOpacity: 0.06, interactive: false }).addTo(lotLayer);
  }
  $("houseLabel").innerHTML = `<b>${esc(houseName())}</b> · ${st.lat.toFixed(5)}, ${st.lng.toFixed(5)}`;
  if (st.luoOn) updateLuoReadout();
  updateHhBanner();
}
// 这间房来自找房页的候选清单：说明朝向和年份会同步回去，并给一个返回找房页的链接
function updateHhBanner() {
  const el = $("hhBanner"); if (!el) return;
  const c = st.hhId ? huntCandidates().find(x => x.id === st.hhId) : null;
  el.hidden = !c;
  if (!c) return;
  el.innerHTML = T(`这是<b>找房页${c.rent ? "租房" : ""}候选清单里的 #${esc(c.no)} ${esc(c.address)}</b>。在这里调整的朝向（拖红箭头或填度数）和建成年份，会自动同步回找房页，那边的「风水」一行会按新的重算。`,
                   `This is <b>#${esc(c.no)} ${esc(c.address)} from your Home finder ${c.rent ? "rental " : ""}shortlist</b>. Any facing (drag the red arrow or type the degrees) or build year you set here syncs back, and its feng shui row there is recalculated.`) +
    // 回到找房页那间房的卡片（买房还是租房的清单、哪个州，找房页按 id 自己找）
    ` <a href="househunt.html#cand-${encodeURIComponent(c.id)}" class="btn small" style="margin-left:6px">${T("← 回到找房页", "← Back to Home finder")}</a>`;
}

// ---------- 第 1 步地图上的「大太极二十四山透明罗盘」叠图（可隐藏、可拖圆心、支持市政厅立极） ----------
function ensureLuoCenter() {
  if (st.luoLat != null && st.luoLng != null) return;
  if (st.lat != null && st.lng != null) {
    st.luoLat = st.lat; st.luoLng = st.lng; st.luoCityId = ""; st.luoLabel = houseName();
  } else {
    const pth = REV.CITY_CENTERS[0];
    st.luoLat = pth.lat; st.luoLng = pth.lng; st.luoCityId = pth.id; st.luoLabel = T(pth.shortZh, pth.shortEn);
  }
}
function luoOriginName() {
  if (st.luoCityId) {
    const c = REV.CITY_CENTERS.find(x => x.id === st.luoCityId);
    if (c) return T(c.shortZh, c.shortEn);
  }
  return st.luoLabel || T("自定义立极点", "Custom Taiji origin");
}
function updateLuoReadout() {
  const el = $("luoReadout");
  if (!el || !st.luoOn || st.luoLat == null) return;
  const decl = FS.declination(st.luoLat, st.luoLng);
  const name = luoOriginName();
  let html = `<b>${T("当前立极中心：", "Current Taiji origin: ")}${esc(name)}</b>（${st.luoLat.toFixed(5)}, ${st.luoLng.toFixed(5)} · ${T(`当地磁偏角 ${decl >= 0 ? "东偏" : "西偏"} ${r1(Math.abs(decl))}°`, `magnetic declination ${r1(Math.abs(decl))}° ${decl >= 0 ? "E" : "W"}`)}）`;
  if (st.lat != null && st.lng != null) {
    const dy = (st.lat - st.luoLat) * 110.54, dx = (st.lng - st.luoLng) * 111.32 * Math.cos(((st.lat + st.luoLat) / 2) * Math.PI / 180);
    const km = Math.hypot(dx, dy);
    if (km >= 0.03) {
      const tb = FS.bearing([st.luoLng, st.luoLat], [st.lng, st.lat]);
      const mb = FS.norm(tb - decl);
      const dIdx = FS.dirIndex(mb), mtn = FS.mountainAt(mb), tri = FS.TRIGRAMS[FS.TRIGRAM_ORDER[dIdx]];
      const distStr = km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(2)} km`;
      html += `<br>${T(`📍 当前选中的房子位于此立极点的：<b>${FS.dirName(dIdx)}（${tri.name}宫 · ${mtn.name}山，罗盘 ${r1(mb)}° / 真北 ${r1(tb)}°，距离 ${distStr}）</b>`,
                       `📍 Selected home from this origin: <b>${FS.dirName(dIdx)} (${tri.py} ${tri.name} palace · ${FS.mName(mtn)}, compass ${r1(mb)}° / true ${r1(tb)}°, ${distStr} away)</b>`)}`;
    }
  }
  el.innerHTML = html;
}
function drawMapLuopan() {
  const btn = $("luoToggleBtn"), panel = $("luoPanel");
  if (btn) {
    btn.setAttribute("aria-pressed", String(!!st.luoOn));
    btn.textContent = st.luoOn ? T("🧭 隐藏罗盘", "🧭 Hide compass") : T("🧭 显示罗盘", "🧭 Show 24-mountain compass");
  }
  if (panel) panel.hidden = !st.luoOn;
  if (!luoLayer) return;
  luoLayer.clearLayers();
  if (!st.luoOn) {
    if (luoHub && map.hasLayer(luoHub)) map.removeLayer(luoHub);
    return;
  }
  ensureLuoCenter();
  seg($("luoNorth"), st.luoNorth || "mag");
  $("luoSize").value = st.luoSize || 320;
  $("luoAlpha").value = st.luoAlpha != null ? st.luoAlpha : 0.88;
  const c = [st.luoLat, st.luoLng];
  const decl = FS.declination(st.luoLat, st.luoLng);
  const rot = (st.luoNorth || "mag") === "mag" ? decl : 0;
  const sz = Number(st.luoSize) || 320;
  const alpha = st.luoAlpha != null ? Number(st.luoAlpha) : 0.88;

  // 向全城延伸的放射线（45 公里），把罗盘放在市政厅缩小时能一眼看清各区、河流落在哪一卦、哪一山：
  // 八宫分界（粗虚线）一直有；选了二十四山线再加二十四山分界（细虚线）；选了正中线再加每山正中线（点线）
  const lines = st.luoLines || "mountain";
  seg($("luoLines"), lines);
  for (let i = 0; i < 24; i++) {
    const isPalace = i % 3 === 1;
    if (!isPalace && lines === "palace") continue;
    L.polyline([c, destLL(st.luoLat, st.luoLng, i * 15 + 7.5 + rot, 45000)], isPalace
      ? { color: FS.LUO_COLOR, weight: 1.7, opacity: alpha * 0.85, dashArray: "6 6", interactive: false }
      : { color: FS.LUO_COLOR, weight: 1.25, opacity: alpha * 0.7, dashArray: "4 6", interactive: false }).addTo(luoLayer);
  }
  if (lines === "center") {
    for (let i = 0; i < 24; i++)
      L.polyline([c, destLL(st.luoLat, st.luoLng, i * 15 + rot, 45000)], { color: FS.LUO_COLOR, weight: 1.2, opacity: alpha * 0.6, dashArray: "1 6", interactive: false }).addTo(luoLayer);
  }
  // 二十四山精细全透明矢量罗盘（无任何白底，不拦截鼠标点击，方便透过盘面直接看区名或点选屋顶）
  L.marker(c, {
    interactive: false, keyboard: false,
    icon: L.divIcon({ className: "luo-ring-mk", html: FS.mapLuopanSvg({ size: sz, rotate: rot, opacity: alpha, lines }), iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] })
  }).addTo(luoLayer);

  // 圆心可拖动立极准星
  if (!luoHub) {
    luoHub = L.marker(c, {
      draggable: true, zIndexOffset: 950,
      icon: L.divIcon({ className: "", html: '<div class="luo-hub"><i></i></div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
      title: T("拖动圆心红圈，可把二十四山罗盘移到任意立极点（如市政厅）", "Drag the bullseye to move the 24-mountain compass anywhere")
    });
    luoHub.on("dragstart", () => { draggingLuo = true; });
    luoHub.on("drag", () => {
      const p = luoHub.getLatLng();
      st.luoLat = p.lat; st.luoLng = p.lng; st.luoCityId = ""; st.luoLabel = T("地图拖动立极点", "Dragged Taiji point");
      drawMapLuopan();
    });
    luoHub.on("dragend", () => {
      draggingLuo = false;
      save();
      drawMapLuopan();
      syncRevCenterHint();
    });
  }
  if (!map.hasLayer(luoHub)) luoHub.addTo(map);
  if (!draggingLuo) luoHub.setLatLng(c);
  updateLuoReadout();
}
function setLuoOrigin(lat, lng, label, zoom, cityId = "") {
  st.luoOn = true;
  st.luoLat = lat;
  st.luoLng = lng;
  st.luoCityId = cityId;
  st.luoLabel = label || "";
  save();
  if (zoom != null && map) map.setView([lat, lng], zoom);
  else if (map) map.panTo([lat, lng]);
  showBasemap();
  drawMapLuopan();
  syncRevCenterHint();
}
// 朝向线（红 = 向，可直接拖箭头尖端调方向；灰虚线 = 坐）和八方分界线（随地图缩放自适应长度，放大看屋顶时也都在视野内）
function drawFacing() {
  if (!facingLayer || !map) return;
  facingLayer.clearLayers();
  if (st.lat == null || st.facing == null) {
    if (facingHandle && map.hasLayer(facingHandle)) map.removeLayer(facingHandle);
    return;
  }
  const t = trueFacing(), cp = FS.compass(t, st.lat, st.lng);
  const a = [st.lat, st.lng];
  const z = map ? map.getZoom() : 18;
  // 缩放到全城视角（< 15.5 级，如用市政厅大太极罗盘看全城）时隐藏单栋屋顶的微观朝向文字，避免叠成一团
  if (z < 15.5) {
    if (facingHandle && map.hasLayer(facingHandle)) map.removeLayer(facingHandle);
    return;
  }
  const k = Math.max(0.28, Math.min(2.4, Math.pow(2, 18 - z)));
  const shaftM = 34 * k, tipM = 40 * k, wingM = 30 * k, backM = 24 * k, secM = 115 * k, lblM = 62 * k;
  L.polyline([a, destLL(st.lat, st.lng, t, shaftM)], { color: "#c8402a", weight: 4, interactive: false }).addTo(facingLayer);
  const tip = destLL(st.lat, st.lng, t, tipM), l = destLL(st.lat, st.lng, t - 9, wingM), r = destLL(st.lat, st.lng, t + 9, wingM);
  L.polygon([tip, l, r], { color: "#c8402a", weight: 1, fillColor: "#c8402a", fillOpacity: 1, interactive: false }).addTo(facingLayer);
  L.polyline([a, destLL(st.lat, st.lng, t + 180, backM)], { color: "#6b6a66", weight: 3, dashArray: "5 6", interactive: false }).addTo(facingLayer);
  for (let i = 0; i < 8; i++) {
    const b = i * 45 + 22.5 + cp.declination;   // 罗盘的扇区边界 → 地图方位
    L.polyline([a, destLL(st.lat, st.lng, b, secM)], { color: "#c8402a", weight: 1, opacity: 0.45, dashArray: "2 6", interactive: false }).addTo(facingLayer);
    L.marker(destLL(st.lat, st.lng, i * 45 + cp.declination, lblM), { interactive: false, keyboard: false,
      icon: L.divIcon({ className: "dirlbl", html: `<span>${esc(FS.dirName(i))}</span>`, iconSize: [60, 14], iconAnchor: [30, 7] }) }).addTo(facingLayer);
  }
  if (!facingHandle) {
    facingHandle = L.marker(tip, {
      draggable: true,
      icon: L.divIcon({ className: "fhandle", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 11] }),
      title: T("拖动红色箭头尖端，对准大门或客厅朝外的方向", "Drag the arrow tip to match the direction the front door faces")
    });
    facingHandle.on("dragstart", () => { draggingFacing = true; });
    facingHandle.on("drag", () => {
      if (st.lat == null) return;
      const p = facingHandle.getLatLng();
      const deg = Math.round(FS.bearing([st.lng, st.lat], [p.lng, p.lat]) * 2) / 2;
      st.facing = st.degMode === "mag" ? FS.norm(deg - FS.declination(st.lat, st.lng)) : FS.norm(deg);
      st.facingAuto = false;
      $("autoNote").textContent = T("已在地图上手动调整朝向", "Adjusted on the map");
      updateFacingUI();
    });
    facingHandle.on("dragend", () => {
      draggingFacing = false;
      save();
      drawFacing();
      if (lastRun) scheduleRun();
    });
  }
  if (!map.hasLayer(facingHandle)) facingHandle.addTo(map);
  if (!draggingFacing) facingHandle.setLatLng(tip);
}

// ============================================================
//  ① 房子：设定位置、地址搜索、从找房导入
// ============================================================
let osmData = null, osmErr = null, osmKey = null, osmPromise = null, lotSeq = 0;
function showLotTip(msg) {
  const el = $("lotTip");
  if (!el) return;
  el.textContent = msg || "";
  el.hidden = !msg;
}
function setHouse({ lat, lng, label, address, ring = null, region = null, keepAddress = false, lookupLot = false, tip = "" }) {
  const moved = st.lat == null || Math.abs(lat - st.lat) > 1e-6 || Math.abs(lng - st.lng) > 1e-6;
  // 在地图上点到别的地方（离原来 150 米以上）：原来的地址不再适用
  const far = st.lat == null || Math.hypot((lat - st.lat) * 110540, (lng - st.lng) * 111320 * Math.cos(lat * Math.PI / 180)) > 150;
  // 在同一块地皮里面微调屋顶中心位置：继续保留这块地的红框边界和门牌地址
  const stayInLot = keepAddress && !ring && st.ring && inRing(lng, lat, st.ring);
  if (stayInLot) { ring = st.ring; region = st.region; }
  // 换到别的房子了（地址搜索、点隔壁地块或反向选房）：不再是找房页的那个候选房源，不再同步朝向；同一地块内微调屋顶中心时才保留
  const sameHome = st.ring ? stayInLot : (keepAddress && !far);
  if (!sameHome) {
    st.hhId = null; st.hhNo = null;
    st.aptBldgDeg = (FP && ring) ? FP.ringPrimaryAxis(ring, lat, lng) : null;
    st.aptBldgApprox = st.aptBldgDeg != null;
    st.aptBldgRoad = ""; st.aptBalconyDeg = null; st.aptDoorDir = ""; st.aptDoorDeg = null; st.aptFloor = ""; st.fpInterior = null;
    const uinfo = FP ? FP.detectUnitInfo(address || label || "") : { isUnit: false };
    st.propType = uinfo.isUnit ? (uinfo.kindGuess || "villa") : "house";
    if (uinfo.floorGuess) st.aptFloor = String(uinfo.floorGuess);
    if (fpWb && fpWb.state.img) fpWb.clear();
    if ($("fpDetails")) {
      $("fpDetails").open = st.propType === "apt";
      if (st.propType === "apt" && fpWb) setTimeout(() => { fpWb.resize(); fpWb.render(); }, 30);
    }
  }
  if (label == null) label = stayInLot ? st.label : (keepAddress && !far ? st.label : "");
  const prevAddr = st.address;
  Object.assign(st, { lat, lng, label, ring, region });
  if (stayInLot) st.address = prevAddr;
  else if (!keepAddress || far) st.address = keepAddress ? "" : (address || "");
  // 换了一间房子（离原来 150 米以上）：朝向重新估计；只是挪一点：自动估计的朝向重新估计，自己填的保留
  if (moved) { osmData = null; osmErr = null; if (far) { st.facing = null; st.facingAuto = false; } }
  showLotTip(tip || (stayInLot ? T("已将红点移到此处（屋顶中心）；红箭头尖端可直接拖动来微调大门朝向。", "Moved the red dot to this roof spot; drag the red arrow tip if the front door faces another way.") : ""));
  save();
  drawHouse();
  if (map) map.setView([lat, lng], Math.max(map.getZoom(), 18.5));
  showBasemap();
  if (moved) prefetch(true);
  updateFacingUI();
  if (typeof updateAptUI === "function") updateAptUI();
  if (lastRun) scheduleRun();
  // 在地图上直接点选新房子（不在已有地块红框内）时：自动向州政府地籍服务反查这块地的边界红框和门牌号（不移动用户点的屋顶坐标）
  if (lookupLot && !stayInLot && window.GEPAddr) {
    const mySeq = ++lotSeq, s = stateOf(lat, lng);
    GEPAddr.lookupAt(lat, lng, s).then(found => {
      if (mySeq !== lotSeq || !found) return;
      if (found.ring) {
        st.ring = found.ring;
        if (st.aptBldgDeg == null && FP) {
          st.aptBldgDeg = FP.ringPrimaryAxis(st.ring, lat, lng);
          st.aptBldgApprox = st.aptBldgDeg != null;
        }
      }
      if (found.region) st.region = found.region;
      if (found.address) { st.label = found.address; st.address = found.address; }
      save();
      drawHouse();
      if (typeof renderBldgAxes === "function") renderBldgAxes();
      if (osmData && (st.facing == null || st.facingAuto)) autoFacing();
    });
  }
}
// 一设定位置就先查周边的路（自动估计朝向用），分析时就不用再等
function prefetch(estimate) {
  if (st.lat == null) return Promise.resolve();
  const key = st.lat.toFixed(5) + "," + st.lng.toFixed(5);
  if (osmKey === key && osmPromise) return osmPromise;
  osmKey = key;
  if (estimate) $("autoNote").textContent = T("正在查门前的路……", "Looking up the streets…");
  osmPromise = FS.fetchSurroundings(st.lat, st.lng).then(d => {
    if (osmKey !== key) return;
    osmData = d; osmErr = null;
    if (estimate && (st.facing == null || st.facingAuto)) autoFacing();
    else $("autoNote").textContent = "";
  }).catch(e => {
    if (osmKey !== key) return;
    osmErr = e; osmPromise = null;
    $("autoNote").textContent = e.message;
  });
  return osmPromise;
}
async function searchAddress() {
  const q = $("addrInput").value.trim(), box = $("addrResults");
  if (!q) return;
  // 直接输入坐标："-33.79, 151.28"
  const m = /^\s*(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{2,3}\.\d+)\s*$/.exec(q);
  if (m) { box.innerHTML = ""; setHouse({ lat: +m[1], lng: +m[2], label: q, address: "", lookupLot: true }); return; }
  box.innerHTML = `<p class="hint">${T("正在查询门牌与地块……", "Searching addresses and lots…")}</p>`;
  try {
    const c = map ? map.getCenter() : { lat: -31.95, lng: 115.86 };
    const preferState = st.lat != null ? stateOf(st.lat, st.lng) : stateOf(c.lat, c.lng);
    const res = await window.GEPAddr.search(q, { preferState, mapCenter: map && map.getZoom() >= 13 ? [c.lat, c.lng] : null, en });
    const list = res.items || [];
    if (!list.length) {
      box.innerHTML = `<p class="hint error">${T("没找到这个地址。建议在末尾加上区名（如 2/1 Perth St, Perth），或直接在地图上点选。", "Couldn't find that address. Try adding the suburb at the end (e.g. 2/1 Perth St, Perth), or click the map.")}</p>`;
      return;
    }
    if (res.source === "cadastre") {
      const noExact = list.every(x => !x.exact);
      box.innerHTML = (noExact ? `<p class="hint">${T("没有找到完全一样的门牌号，同街最接近的是：", "No exact street number found; closest on that street:")}</p>` : "") +
        list.map((x, i) => {
          const meta = [];
          if (x.area) meta.push(T(`地块约 ${x.area.toLocaleString()} m²`, `lot ~${x.area.toLocaleString()} m²`));
          if (x.sharedLot) meta.push(T("多户共用一块地：选后请在航拍图点你那栋屋顶中心", "multi-unit lot: click your unit's roof centre on aerial view"));
          return `<div class="result"><span><b>${esc(x.address)}</b>${meta.length ? `<br><span class="hint">${esc(meta.join(" · "))}</span>` : ""}</span>
            <button class="btn small primary" type="button" data-pick="${i}">${T("选这个", "Choose")}</button></div>`;
        }).join("");
      box.onclick = e => {
        const b = e.target.closest("button[data-pick]"); if (!b) return;
        const x = list[+b.dataset.pick];
        box.innerHTML = "";
        // 一地多户（例如 2/4 后屋）时自动切到航拍图，方便一眼看到自己的屋顶
        if ((x.sharedLot || x.unit) && baseLayers[x.region]) { st.basemap = "aerial"; seg($("basemap"), "aerial"); }
        const tip = x.sharedLot
          ? T("已定位到该门牌地皮（红框）并切到航拍图：请点一下（或把红点拖到）你住的那一栋屋顶正中心；若后屋大门不朝马路，可拖动红箭头尖端调朝向。",
              "Zoomed to the lot (red outline) in aerial view: click or drag the red dot onto the centre of your unit's roof, and drag the red arrow tip if your front door faces another way.")
          : T("已定位到地块（红框）：如房屋偏在地块一侧，可切到航拍图把红点微调到屋顶正中心。",
              "Zoomed to the lot (red outline): switch to aerial view if you want to nudge the red dot onto the exact centre of the roof.");
        setHouse({ lat: x.lat, lng: x.lng, label: x.address, address: x.address, ring: x.ring || null, region: x.region || null, tip });
        if (x.ring) map.fitBounds(L.polygon(x.ring.map(p => [p[1], p[0]])).getBounds(), { maxZoom: 19.5, padding: [36, 36] });
      };
      return;
    }
    // 回退：OpenStreetMap Nominatim 结果
    box.innerHTML = list.map((x, i) => `<div class="result"><span>${esc(x.display)}${x.streetOnly ? `<br><span class="hint">${T("只找到这条街：建议在地址后加上区名重搜，或点选后切到航拍图点屋顶中心", "Only the street was found — add the suburb name and search again, or choose it and click the roof in aerial view")}</span>` : ""}</span>
      <button class="btn small primary" type="button" data-pick="${i}">${T("选这个", "Choose")}</button></div>`).join("");
    box.onclick = e => {
      const b = e.target.closest("button[data-pick]"); if (!b) return;
      const x = list[+b.dataset.pick];
      box.innerHTML = "";
      setHouse({ lat: x.lat, lng: x.lng, label: x.address, address: x.hasHouseNo ? x.address : q, lookupLot: !x.streetOnly });
    };
  } catch (err) {
    box.innerHTML = `<p class="hint error">${T("查找失败：", "Search failed: ")}${esc(err.message)}</p>`;
  }
}
// 找房页面的候选房源（同一个网站存在这台设备的浏览器里）。每个州有买房的一份（regions[州].candidates）
// 和租房的一份（regions[州].rent.candidates，2026-12-07 加入）；租房的标 rent: true
function huntCandidates() {
  try {
    const s = JSON.parse(localStorage.getItem(HUNT_STORE) || "null");
    if (!s || !s.regions) return [];
    const out = [];
    // 编号和找房页一样：每个州、买房和租房各自从 1 开始连续编（找房页删过候选房源、之后还没打开过找房页时，存着的编号可能有空号）
    const key = c => Number.isFinite(c.no) ? c.no : Infinity;
    for (const [code, r] of Object.entries(s.regions))
      for (const [list, rent] of [[r.candidates, false], [r.rent && r.rent.candidates, true]])
        (list || []).map((c, i) => ({ c, i })).sort((a, b) => (key(a.c) - key(b.c)) || a.i - b.i)
          .forEach(({ c }, k) => { if (c.pt) out.push({ ...c, no: k + 1, region: code, rent }); });
    return out;
  } catch (e) { return []; }
}
function setupImport() {
  const list = huntCandidates();
  $("importRow").hidden = !list.length;
  if (!list.length) return;
  $("importSel").innerHTML = `<option value="">${T(`从找房页的候选房源里选（${list.length} 个）`, `Choose from your Home finder list (${list.length})`)}</option>` +
    list.map((c, i) => `<option value="${i}">#${c.no} ${esc(c.address)} (${c.region}${c.rent ? T(" · 租", " · rental") : ""})</option>`).join("");
  $("importSel").onchange = () => {
    const c = list[+$("importSel").value]; if (!c) return;
    setHouse({ lat: c.pt[1], lng: c.pt[0], label: c.address, address: c.address, ring: c.ring || null, region: c.region });
    // 记住这是找房页的哪个候选房源；以前在这里给它调过的朝向和年份也带上
    st.hhId = c.id; st.hhNo = c.no;
    const ov = FS.hhOverride(c.id);
    if (ov && ov.year) st.year = ov.year;
    if (ov && ov.facing != null) setFacingTrue(ov.facing, false);
    save(); updateFacingUI(); drawHouse();
    if (c.ring) map.fitBounds(L.polygon(c.ring.map(p => [p[1], p[0]])).getBounds(), { maxZoom: 19, padding: [40, 40] });
  };
}

// ============================================================
//  ② 朝向
// ============================================================
// 输入框里的度数 → 地图方位（真北）
function trueFacing() {
  if (st.facing == null) return null;
  return st.degMode === "mag" && st.lat != null ? FS.norm(st.facing + FS.declination(st.lat, st.lng)) : st.facing;
}
function setFacingTrue(t, auto) {
  st.facing = st.degMode === "mag" && st.lat != null ? FS.norm(t - FS.declination(st.lat, st.lng)) : FS.norm(t);
  st.facingAuto = !!auto;
  save(); updateFacingUI();
  if (lastRun) scheduleRun();
}
function autoFacing() {
  if (st.lat == null) { $("autoNote").textContent = T("先设定房子的位置", "Set the home's position first"); return; }
  if (!osmData) {
    if (osmErr) { $("autoNote").textContent = osmErr.message; osmKey = null; }
    prefetch(true); return;
  }
  const est = FS.estimateFacing({ lat: st.lat, lng: st.lng, ring: st.ring, osm: osmData.elements, address: st.address });
  if (!est) { $("autoNote").textContent = T("附近 200 米内没有找到路，请自己填朝向", "No street within 200 m — enter the facing yourself"); return; }
  st.aptBldgDeg = est.deg; st.aptBldgRoad = est.road || ""; st.aptBldgApprox = false;
  setFacingTrue(est.deg, true);
  if (typeof renderBldgAxes === "function") renderBldgAxes();
  const road = est.road || T("无名路", "an unnamed road");
  $("autoNote").textContent = est.onRoad
    ? T(`标记好像就在路上（${road}），请把它移到房子上再估计一次`, `The marker seems to be on the road (${road}); move it onto the house and estimate again`)
    : est.how === "lot" ? T(`按地块对着 ${road} 的那条边估计`, `Estimated from the lot boundary facing ${road}`)
                        : T(`按门前的 ${road} 估计（约 ${Math.round(est.dist)} 米）`, `Estimated from ${road} in front (about ${Math.round(est.dist)} m)`);
}
function updateFacingUI() {
  const has = st.facing != null;
  if (document.activeElement !== $("degIn")) $("degIn").value = has ? r1(st.facing) : "";
  $("degRange").value = has ? st.facing : 0;
  seg($("degMode"), st.degMode);
  const t = trueFacing();
  let html = "";
  if (has && st.lat != null) {
    const cp = FS.compass(t, st.lat, st.lng), flip = FS.compass(FS.norm(180 - cp.magnetic + cp.declination), st.lat, st.lng);
    const gm = FS.geomag(st.lat, st.lng);
    const kind = { "正向": T("正向", "centred"), "兼向": T("兼向", "leaning"), "大空亡": T("大空亡", "major void line"), "小空亡": T("小空亡", "minor void line") }[cp.line.kind];
    const marginTxt = cp.line.marginToNext != null ? T(` · 距边界 ${cp.line.marginToNext.toFixed(1)}°${cp.line.sensitivity === "high" ? "（偏敏感）" : ""}`, ` · ${cp.line.marginToNext.toFixed(1)}° to edge${cp.line.sensitivity === "high" ? " (sensitive)" : ""}`) : "";
    const dRate = gm.dDeclPerYear != null ? T(`（每年约 ${gm.dDeclPerYear >= 0 ? "+" : ""}${gm.dDeclPerYear.toFixed(2)}°）`, ` (${gm.dDeclPerYear >= 0 ? "+" : ""}${gm.dDeclPerYear.toFixed(2)}°/yr)`) : "";
    $("luopan").innerHTML = FS.luopanSvg({ size: 200, facing: cp.magnetic, decl: cp.declination });
    html = `<div><b>${esc(cp.label)}</b> · ${esc(kind + par(cp.line.text))}${esc(marginTxt)}</div>
      <div>${T(`地图方位 ${r1(t)}°（${FS.dir8(t)}），罗盘读数 ${r1(cp.magnetic)}°；磁偏角 ${cp.declination >= 0 ? "东偏" : "西偏"} ${r1(Math.abs(cp.declination))}°${dRate}`,
                `Map bearing ${r1(t)}° (${FS.dir8(t)}), luopan reading ${r1(cp.magnetic)}°; magnetic declination ${r1(Math.abs(cp.declination))}° ${cp.declination >= 0 ? "east" : "west"}${dRate}`)}</div>
      <div class="flipline">${T(`南北对调后：${flip.label}（对调派的读法）`, `Flipped north–south: ${flip.label} (the flipping school's reading)`)}</div>` +
      (gm.compassReliable === false ? `<div class="error">${T("⚠ 该纬度地磁水平分量偏弱，实体指南针读数不可靠，建议以航拍/测绘真北为准。", "⚠ Weak horizontal geomagnetic field here — physical compasses are unreliable; prefer surveyed true north.")}</div>` : "") +
      (cp.line.kind.includes("空亡") ? `<div class="error">${T("朝向落在空亡线上：气不纯，飞星盘也不准。最好用罗盘实地再量一次。", "The facing is on a void line: the chart is unreliable. Measure it again on site with a compass.")}</div>` : "");
  } else {
    $("luopan").innerHTML = FS.luopanSvg({ size: 200 });
    html = `<div class="hint">${st.lat == null ? T("先在上面设定房子的位置", "Set the home's position above first") : T("填朝向度数，或者按“自动估计”", "Enter the facing, or press 'Estimate from the street'")}</div>`;
  }
  $("readout").innerHTML = html;
  const y = parseInt(st.year, 10);
  $("yearIn").value = st.year || "";
  const now = FS.nowPeriod(), yy = isFinite(y) && y > 1800 ? y : null, p = yy ? FS.period(yy) : now, s = yy ? FS.periodStart(yy) : 0;
  // 盘按建成（或大修）那一运起，星的好坏按现在的元运看（2026-12-07 起）
  $("periodNote").textContent = yy ? T(`${FS.periodName(p)}（${s}–${s + 19} 年）${p !== now ? `：盘按${FS.periodName(p)}起，星的好坏按现在的${FS.periodName(now)}看` : ""}`,
                                        `${FS.periodName(p)} (${s}–${s + 19})${p !== now ? `: chart for ${FS.periodName(p)}, stars judged by the current ${FS.periodName(now)}` : ""}`)
    : T(`不知道就留空：按现在的${FS.periodName(p)}起盘（相当于刚大修过），飞星的分只算一半`, `Leave blank if unknown: the chart uses the current ${FS.periodName(p)} (as if just renovated), and flying-star points count half`);
  drawFacing();
  if (typeof renderBldgAxes === "function") renderBldgAxes();
}

// ============================================================
//  ②-B 平面公寓 / Unit 精准定位与户型图罗盘工作台
// ============================================================
let fpWb = null, fpLastMetrics = null;
function renderBldgAxes() {
  const box = $("bldgAxes");
  if (!box || !FP) return;
  if (st.aptBldgDeg == null && st.ring && st.lat != null && st.lng != null) {
    st.aptBldgDeg = FP.ringPrimaryAxis(st.ring, st.lat, st.lng);
    if (st.aptBldgDeg != null) st.aptBldgApprox = true;
  }
  const baseDeg = st.aptBldgDeg != null ? st.aptBldgDeg : trueFacing();
  if (baseDeg == null) {
    box.innerHTML = `<span class="hint">${T("请先设定位置并点击“按门前的路自动估计”，或拖动地图上的红箭头对齐大楼正面，系统会自动推算整栋楼的 4 个正交面度数。", "Set the address and click 'Estimate from the street' (or drag the red map arrow to align with the building front) to compute its 4 orthogonal faces.")}</span>`;
    return;
  }
  const faces = FP.buildingFaces(baseDeg, st.aptBldgRoad, st.lat, st.lng, !!st.aptBldgApprox);
  const curT = trueFacing();
  box.innerHTML = faces.map(f => {
    const active = curT != null && Math.abs(((curT - f.trueDeg + 540) % 360) - 180) < 2;
    return `<button type="button" class="axis-btn${active ? " active" : ""}" data-axis-deg="${f.trueDeg}">
      <b>${esc(f.label)}</b>
      <span>${esc(f.dirName)} · ${f.trueDeg}° · ${esc(f.mountainLabel)}</span>
    </button>`;
  }).join("") + `<button type="button" class="axis-btn" id="setBldgFrontBtn">
    <b>${T("↺ 设当前箭头为大楼正面", "↺ Use current arrow as front")}</b>
    <span>${T("若地图估偏，可先拖红箭头对准主街正面再点此重算四面", "Drag the red arrow to match the building front, then click to recalc 4 faces")}</span>
  </button>`;
}

function updateAptUI() {
  const gbtn = $("gmapsBtn");
  if (gbtn) {
    if (st.lat != null && st.lng != null) {
      gbtn.href = `https://www.google.com/maps/search/?api=1&query=${st.lat.toFixed(6)},${st.lng.toFixed(6)}`;
      gbtn.hidden = false;
    } else gbtn.hidden = true;
  }
  const ub = $("unitBanner");
  const uinfo = FP ? FP.detectUnitInfo(st.address || st.label || "") : { isUnit: false };
  if (ub) {
    if (st.lat != null && uinfo.isUnit) {
      ub.hidden = false;
      ub.innerHTML = T(
        `<b>检测到单元号（Unit ${esc(uinfo.unit)}）</b>：澳洲 Built Strata 政府地图只提供整块母地块外框，无法自动识别具体哪一户或入户门开向。` +
        `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">` +
        `<button type="button" class="btn small${st.propType === "villa" ? " primary" : ""}" data-set-pt="villa">联排 / 地面 Unit（航拍点自家屋顶）</button>` +
        `<button type="button" class="btn small${st.propType === "apt" ? " primary" : ""}" data-set-pt="apt">高层 / 平面公寓（用大楼四面 + 户型图定门向）</button></div>`,
        `<b>Unit ${esc(uinfo.unit)} detected</b>: Australian public Built Strata maps only outline the parent lot and cannot see individual unit roofs or interior doors.` +
        `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">` +
        `<button type="button" class="btn small${st.propType === "villa" ? " primary" : ""}" data-set-pt="villa">Townhouse / Villa (click your roof on aerial)</button>` +
        `<button type="button" class="btn small${st.propType === "apt" ? " primary" : ""}" data-set-pt="apt">Multi-storey Apartment (4 building faces + floorplan)</button></div>`
      );
    } else ub.hidden = true;
  }
  const pt = st.propType || "house";
  seg($("propTypeSeg"), pt);
  $("aptPanel").hidden = pt !== "apt";
  const hints = {
    house: T("按屋顶正中心 + 大门朝向分析。", "Analysed from the roof centre and front door facing."),
    villa: T("请先点上方「Google 地图核对门牌」确认哪一栋是您的 Unit，再在航拍图点该栋屋顶中心、拖红箭头对准入户门/客厅主采光；也可在下方传户型图叠加罗盘。",
             "Check which building is your unit (use Google Maps above if needed), click its roof centre on the aerial view, and drag the red arrow — or overlay a floorplan below."),
    apt:   T("高层公寓卫星图只用于测外峦头与大楼轴线；单户朝向请直接点下方「大楼四面速选」或上传广告户型图校准指北针，同时测出阳台向与入户门开向。",
             "For multi-storey flats, the map gives surroundings and the building's axis; use the 4 building faces or the floorplan workbench below to get exact balcony & front-door bearings.")
  };
  $("propTypeHint").textContent = hints[pt] || "";
  seg($("aptBasisSeg"), st.aptBasis || "balcony");
  $("aptDoorDir").value = st.aptDoorDir == null ? "" : String(st.aptDoorDir);
  if (document.activeElement !== $("aptDoorDeg")) $("aptDoorDeg").value = st.aptDoorDeg != null && isFinite(st.aptDoorDeg) ? r1(st.aptDoorDeg) : "";
  $("aptFloor").value = st.aptFloor || "";
  renderBldgAxes();
  if (fpWb && st.lat != null && st.lng != null) fpWb.setDecl(FS.declination(st.lat, st.lng));
}

function updateFpReadout(m) {
  fpLastMetrics = m;
  const has = !!m;
  $("fpSyncBtn").disabled = !has;
  $("fpExportBtn").disabled = !has;
  $("fpClearBtn").disabled = !has;
  const inn = m && m.interior;
  const hasPins = !!(inn && (inn.stove || inn.toilet || inn.stairs));
  if ($("fpClearInBtn")) $("fpClearInBtn").disabled = !hasPins;
  const box = $("fpReadout");
  if (!has) { box.hidden = true; $("fpRotRange").value = 0; $("fpRotVal").textContent = "0°"; return; }
  $("fpRotRange").value = m.rot;
  $("fpRotVal").textContent = m.rot + "°";
  const bSit = FS.mountainAt(m.balconyMag + 180), bFac = FS.mountainAt(m.balconyMag);
  const dSit = FS.mountainAt(m.doorFacingMag + 180), dFac = FS.mountainAt(m.doorFacingMag);
  const pinLine = [];
  if (inn && inn.stove)  pinLine.push(`🔥 ${T("灶台", "Stove")}：${inn.stove.inCenter ? T("中宫", "centre") : FS.dirName(inn.stove.dirIdx) + T("宫", "")}`);
  if (inn && inn.toilet) pinLine.push(`🚽 ${T("卫浴", "Bath")}：${inn.toilet.inCenter ? T("中宫", "centre") : FS.dirName(inn.toilet.dirIdx) + T("宫", "")}`);
  if (inn && inn.stairs) pinLine.push(`🪜 ${T("楼梯", "Stairs")}：${inn.stairs.inCenter ? T("中宫", "centre") : FS.dirName(inn.stairs.dirIdx) + T("宫", "")}`);
  box.hidden = false;
  if (m && m.mode && $("fpModeSeg")) seg($("fpModeSeg"), m.mode);
  box.innerHTML =
    `<div>☀️ <b>${T("主采光 / 阳台朝向", "Balcony / main window facing")}</b>：${FS.dir8(m.balconyTrue)} · ${T(`坐${bSit.name}向${bFac.name}`, `sit ${bSit.py} / face ${bFac.py}`)}（${T("真北", "true")} ${m.balconyTrue}° / ${T("磁北", "mag")} ${m.balconyMag}°）</div>` +
    `<div>🚪 <b>${T("入户门位置（落宫）", "Front door sector")}</b>：${T(`全屋<b>${FS.dirName(m.doorDirIdx)}宫</b>（罗盘 ${m.doorPosMag}°）`, `<b>${FS.dirName(m.doorDirIdx)} palace</b> (mag ${m.doorPosMag}°)`)}</div>` +
    `<div>🧭 <b>${T("入户门开向（户内朝门外）", "Front door facing (looking out)")}</b>：${FS.dir8(m.doorFacingTrue)} · ${T(`坐${dSit.name}向${dFac.name}`, `sit ${dSit.py} / face ${dFac.py}`)}（${T("真北", "true")} ${m.doorFacingTrue}° / ${T("磁北", "mag")} ${m.doorFacingMag}°）</div>` +
    (pinLine.length ? `<div>🏠 <b>${T("室内形煞体检标点", "Interior check pins")}</b>：${pinLine.join(" · ")} <span class="hint">${T("（点“同步”并分析后出体检结论）", "(sync & analyse to run interior check)")}</span></div>`
                    : `<div class="hint">${T("可选：点上方 🔥 灶台 / 🚽 卫浴 / 🪜 楼梯 并在图上点击，分析时会自动体检穿堂煞、开门见灶 / 见厕、火烧天门、厨卫紧邻与中宫煞。", "Optional: place Stove / Bath / Stairs pins above to auto-check through-hall, stove or toilet in view from the door, Qian-palace stove, adjacent kitchen-bath and central core sha.")}</div>`);
}

function setupApartmentUI() {
  if (!FP) return;
  fpWb = FP.createWorkbench({ canvas: $("fpCanvas"), onUpdate: updateFpReadout });
  if (st.lat != null && st.lng != null) fpWb.setDecl(FS.declination(st.lat, st.lng));

  onSeg($("propTypeSeg"), v => {
    st.propType = v;
    if (v === "apt") $("fpDetails").open = true;
    save(); updateAptUI();
    if (v === "apt" && fpWb) setTimeout(() => { fpWb.resize(); fpWb.render(); }, 30);
    if (lastRun) render();
  });
  $("unitBanner").addEventListener("click", e => {
    const b = e.target.closest("[data-set-pt]"); if (!b) return;
    st.propType = b.dataset.setPt;
    if (st.propType === "apt") $("fpDetails").open = true;
    save(); updateAptUI();
    if (st.propType === "apt" && fpWb) setTimeout(() => { fpWb.resize(); fpWb.render(); }, 30);
    $("cardFacing").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  onSeg($("aptBasisSeg"), v => {
    st.aptBasis = v;
    if (v === "balcony" && st.aptBalconyDeg != null) setFacingTrue(st.aptBalconyDeg, false);
    else if (v === "door" && st.aptDoorDeg != null) setFacingTrue(st.aptDoorDeg, false);
    else if (v === "building" && st.aptBldgDeg != null) setFacingTrue(st.aptBldgDeg, false);
    save(); updateAptUI();
    if (lastRun) scheduleRun();
  });
  $("bldgAxes").addEventListener("click", e => {
    if (e.target.closest("#setBldgFrontBtn")) {
      const t = trueFacing();
      if (t != null) { st.aptBldgDeg = t; st.aptBldgApprox = false; st.aptBldgRoad = ""; save(); renderBldgAxes(); }
      return;
    }
    const b = e.target.closest("[data-axis-deg]"); if (!b) return;
    const deg = Number(b.dataset.axisDeg);
    if (st.aptBasis === "balcony") st.aptBalconyDeg = deg;
    else if (st.aptBasis === "door") st.aptDoorDeg = deg;
    setFacingTrue(deg, false);
    updateAptUI();
  });
  $("aptDoorDir").addEventListener("change", e => { st.aptDoorDir = e.target.value; save(); if (lastRun) render(); });
  const cleanDec = v => String(v ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[＋]/g, "+").replace(/[－—]/g, "-").replace(/[,，\s°]+/g, "");
  $("aptDoorDeg").addEventListener("change", e => {
    const v = parseFloat(cleanDec(e.target.value));
    st.aptDoorDeg = isFinite(v) ? FS.norm(v) : null;
    e.target.value = st.aptDoorDeg != null ? r1(st.aptDoorDeg) : "";
    if (st.aptBasis === "door" && st.aptDoorDeg != null) setFacingTrue(st.aptDoorDeg, false);
    save(); if (lastRun) render();
  });
  $("aptDoorDeg").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
  $("aptFloor").addEventListener("change", e => { st.aptFloor = e.target.value.trim(); save(); if (lastRun) render(); });

  $("fpDetails").addEventListener("toggle", () => {
    if ($("fpDetails").open && fpWb) setTimeout(() => { fpWb.resize(); fpWb.render(); }, 30);
  });
  $("fpFile").addEventListener("change", e => {
    const f = e.target.files && e.target.files[0];
    if (f) fpWb.loadFile(f).catch(err => alert(err.message));
    e.target.value = "";
  });
  $("fpSampleBtn").addEventListener("click", () => { fpWb.loadSample(); });
  $("fpClearBtn").addEventListener("click", () => { fpWb.clear(); st.fpInterior = null; save(); if (lastRun) render(); });
  if ($("fpClearInBtn")) $("fpClearInBtn").addEventListener("click", () => { fpWb.clearInterior(); st.fpInterior = null; save(); if (lastRun) render(); });
  $("fpExportBtn").addEventListener("click", () => {
    const nm = (st.address || "apartment").replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, "_").slice(0, 32);
    fpWb.exportPng(`floorplan-luopan-${nm}.png`);
  });
  $("fpSyncBtn").addEventListener("click", () => {
    if (!fpLastMetrics) return;
    st.aptBalconyDeg = fpLastMetrics.balconyTrue;
    st.aptDoorDir = String(fpLastMetrics.doorDirIdx);
    st.aptDoorDeg = fpLastMetrics.doorFacingTrue;
    st.fpInterior = fpLastMetrics.interior || null;
    if (st.propType === "house") st.propType = "apt";
    const targetDeg = st.aptBasis === "door" ? fpLastMetrics.doorFacingTrue : fpLastMetrics.balconyTrue;
    setFacingTrue(targetDeg, false);
    save(); updateAptUI();
    $("autoNote").textContent = T("已从户型图同步阳台朝向、入户门与室内标点！", "Synced balcony facing, front door and interior pins from floorplan!");
    if (lastRun) scheduleRun();
  });
  onSeg($("fpModeSeg"), v => fpWb.setMode(v));
  $("fpRotRange").addEventListener("input", e => fpWb.setRot(Number(e.target.value)));
  $("fpDetails").addEventListener("click", e => {
    const b = e.target.closest("[data-fp-rot]"); if (!b) return;
    fpWb.setRot(fpWb.state.rot + Number(b.dataset.fpRot));
  });
  $("fpShowCompass").addEventListener("change", e => fpWb.setOverlays({ compass: e.target.checked }));
  $("fpShowStars").addEventListener("change", e => fpWb.setOverlays({ stars: e.target.checked }));

  // 拖拽上传 + Ctrl+V 粘贴截图到户型图画布
  const drop = $("fpDrop");
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", e => {
    e.preventDefault(); drop.classList.remove("over");
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f && f.type.startsWith("image/")) { $("fpDetails").open = true; fpWb.loadFile(f).catch(err => alert(err.message)); }
  });
  document.addEventListener("paste", e => {
    const items = e.clipboardData && e.clipboardData.items; if (!items) return;
    for (const it of items) {
      if (it.type && it.type.startsWith("image/")) {
        const f = it.getAsFile();
        if (f) { $("fpDetails").open = true; setTimeout(() => fpWb.loadFile(f).catch(err => alert(err.message)), 40); break; }
      }
    }
  });
  updateAptUI();
}

// ============================================================
//  ③ 八字 + 紫微斗数（支持全家多人）
// ============================================================
const ROLE_LABELS = {
  self:   ["本人 / 户主", "Me / Main"],
  spouse: ["配偶 / 伴侣", "Partner / Spouse"],
  child:  ["孩子", "Child"],
  other:  ["长辈 / 家人", "Elder / Family"]
};
const ROLE_DEFAULT_NAMES = {
  self:   ["本人", "Me"],
  spouse: ["配偶", "Partner"],
  child:  ["孩子", "Child"],
  other:  ["家人", "Family"]
};
const AUTO_NAMES = new Set(["本人", "Me", "配偶", "Partner", "孩子", "Child", "家人", "Family"]);
for (let i = 1; i <= 8; i++) { AUTO_NAMES.add(`孩子 ${i}`); AUTO_NAMES.add(`Child ${i}`); AUTO_NAMES.add(`家人 ${i}`); AUTO_NAMES.add(`Family ${i}`); }

function defaultMemberName(role, members) {
  const base = ROLE_DEFAULT_NAMES[role] || ROLE_DEFAULT_NAMES.other;
  if (role === "child" || role === "other") {
    const count = (members || []).filter(m => m.role === role).length;
    if (count >= 1) return T(`${base[0]} ${count + 1}`, `${base[1]} ${count + 1}`);
  }
  return T(base[0], base[1]);
}
function localizeAutoName(name, role, idxInRole, totalInRole) {
  const trimmed = String(name || "").trim();
  if (!trimmed || AUTO_NAMES.has(trimmed)) {
    const base = ROLE_DEFAULT_NAMES[role] || ROLE_DEFAULT_NAMES.other;
    if ((role === "child" || role === "other") && totalInRole > 1) return T(`${base[0]} ${idxInRole + 1}`, `${base[1]} ${idxInRole + 1}`);
    return T(base[0], base[1]);
  }
  return trimmed;
}
function emptyMember(role = "self", members = []) {
  return { name: defaultMemberName(role, members), role, gender: "", date: "", time: "", noTime: false, place: "", off: "", lng: "", south: false,
           dist: "", plng: "", plat: "", plabel: "", clat: "" };
}

// ---------- 出生地精确到区县 / 经度 ----------
const DISTRICTS = window.GEP_CN_DISTRICTS || {};
const districtsOf = placeId => { const p = placeById(placeId); return p ? DISTRICTS[p[0]] || null : null; };
// 某位家人实际用的出生地经度：手填 / 查到的精确经度 > 区县 > 城市中心
function resolveBirthLng(m) {
  if (m.place === "custom") {
    const v = parseFloat(m.lng);
    return { lng: isFinite(v) ? v : null, src: "custom", label: m.plabel || T("其他地方", "elsewhere") };
  }
  const p = placeById(m.place);
  if (!p) return null;
  const cityName = T(p[0], p[1]), plng = parseFloat(m.plng);
  if (m.plng !== "" && m.plng != null && isFinite(plng) && plng >= -180 && plng <= 180)
    return { lng: plng, src: "precise", label: m.plabel ? `${cityName} · ${m.plabel}` : cityName, cityLng: p[3] };
  const ds = DISTRICTS[p[0]], d = ds && m.dist !== "" ? ds[Number(m.dist)] : null;
  if (d) return { lng: d[2], src: "district", label: `${cityName} · ${T(d[0], d[1])}`, cityLng: p[3] };
  return { lng: p[3], src: "city", label: cityName, cityLng: p[3], spread: ds ? Math.max(...ds.map(x => Math.abs(x[2] - p[3]))) : null };
}
// 给表单下面的一行说明：现在按哪个经度算、和市中心差几分钟
function lngReadout(m) {
  const r = resolveBirthLng(m);
  if (!r || r.lng == null) return "";
  const ew = r.lng >= 0 ? T("东经", "E") : T("西经", "W"), abs = Math.abs(r.lng).toFixed(2);
  const lngTxt = en ? `${abs}°${ew}` : `${ew} ${abs}°`;
  let tail = "";
  if (r.cityLng != null && r.src !== "city") {
    const dm = (r.lng - r.cityLng) * 4;
    tail = Math.abs(dm) < 0.05 ? T("，和市中心几乎一样", ", same as the city centre")
      : T(`，比市中心${dm > 0 ? "早" : "晚"}约 ${Math.abs(dm).toFixed(1)} 分钟`, `, about ${Math.abs(dm).toFixed(1)} min ${dm > 0 ? "ahead of" : "behind"} the city centre`);
  } else if (r.src === "city" && r.spread) {
    tail = T(`（按市中心算；全市各区县最多相差约 ${(r.spread * 4).toFixed(1)} 分钟，出生时间在时辰交界附近时请选到区县）`,
             ` (city centre; districts differ by up to about ${(r.spread * 4).toFixed(1)} min — pick the district if the birth time is near an hour boundary)`);
  }
  return T(`真太阳时用：${r.label}，${lngTxt}${tail}`, `True solar time uses: ${r.label}, ${lngTxt}${tail}`);
}
// 按地名查经度（OpenStreetMap Nominatim）：只发送地名，不发送出生日期时间
async function geocodeBirthplace(q) {
  const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=0&limit=6&accept-language=" + (en ? "en" : "zh,en") + "&q=" + encodeURIComponent(q);
  const res = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!res.ok) throw new Error(T("地名查询失败，请稍后再试或直接填经度", "Place lookup failed — try again or enter the longitude"));
  const arr = await res.json();
  return arr.map(x => ({ name: x.display_name, lat: +x.lat, lng: +x.lon })).filter(x => isFinite(x.lng));
}

let birthMembers = [emptyMember("self", [])];
let activeMemberIdx = 0;

function placeOptionsHtml(selected) {
  return `<option value="">${T("选择出生地", "Choose a birthplace")}</option>` +
    PLACES.map((g, gi) => `<optgroup label="${esc(T(g[0], g[1]))}">${g[2].map((p, i) => {
      const val = `${gi}:${i}`;
      return `<option value="${val}"${selected === val ? " selected" : ""}>${esc(T(p[0], p[1]))}</option>`;
    }).join("")}</optgroup>`).join("") +
    `<option value="custom"${selected === "custom" ? " selected" : ""}>${T("其他地方（自己填时区和经度）", "Somewhere else (enter time zone and longitude)")}</option>`;
}

function renderMemberList() {
  const box = $("memberList");
  const canDel = birthMembers.length > 1;
  box.innerHTML = birthMembers.map((m, idx) => {
    const roleOpts = Object.entries(ROLE_LABELS).map(([k, v]) => `<option value="${k}"${m.role === k ? " selected" : ""}>${esc(T(v[0], v[1]))}</option>`).join("");
    return `<div class="mcard" data-m-idx="${idx}">
      <div class="mcard-head">
        <span class="mcard-no">#${idx + 1}</span>
        <select data-m-field="role" aria-label="${esc(T("家庭角色", "Family role"))}">${roleOpts}</select>
        <input type="text" data-m-field="name" value="${esc(m.name)}" style="width:128px" placeholder="${esc(T("称呼，如：我 / 妻子 / 大宝", "Name, e.g. Me / Partner / Leo"))}" aria-label="${esc(T("称呼", "Name"))}">
        <select data-m-field="gender" aria-label="${esc(T("性别（排紫微大限用）", "Gender (for Zi Wei 10-yr cycles)"))}">
          <option value=""${!m.gender ? " selected" : ""}>${T("性别（可选，算大限）", "Gender (optional)")}</option>
          <option value="M"${m.gender === "M" ? " selected" : ""}>${T("男", "Male")}</option>
          <option value="F"${m.gender === "F" ? " selected" : ""}>${T("女", "Female")}</option>
        </select>
        ${canDel ? `<button type="button" class="btn small mcard-del" data-m-del="${idx}">${T("移除", "Remove")}</button>` : ""}
      </div>
      <div class="form">
        <div class="row"><span class="lbl">${T("出生日期时间", "Birth date & time")}</span>
          <div class="ctl"><input type="date" data-m-field="date" min="1901-01-01" max="2099-12-31" value="${esc(m.date)}" aria-label="${esc(T("出生日期", "Birth date"))}">
            <input type="time" data-m-field="time" value="${esc(m.time)}" ${m.noTime ? "disabled" : ""} aria-label="${esc(T("出生时间", "Birth time"))}">
            <label class="check"><input type="checkbox" data-m-field="noTime"${m.noTime ? " checked" : ""}><span>${T("不知道几点（只排八字三柱）", "Time unknown (BaZi 3 pillars only)")}</span></label></div></div>
        <div class="row"><span class="lbl">${T("出生地", "Birthplace")}</span>
          <div class="ctl"><select data-m-field="place" aria-label="${esc(T("出生地", "Birthplace"))}">${placeOptionsHtml(m.place)}</select>
            ${(() => { const ds = districtsOf(m.place); return ds ? `<select data-m-field="dist" aria-label="${esc(T("区县", "District"))}">
              <option value=""${m.dist === "" ? " selected" : ""}>${T("区县（不选 = 市中心）", "District (blank = city centre)")}</option>
              ${ds.map((d, i) => `<option value="${i}"${String(m.dist) === String(i) ? " selected" : ""}>${esc(T(d[0], d[1]))}</option>`).join("")}</select>` : ""; })()}</div></div>
        <div class="row" data-m-precise${m.place && m.place !== "custom" ? "" : " hidden"}><span class="lbl">${T("精确位置（可选）", "Exact spot (optional)")}</span>
          <div class="ctl" style="display:grid;gap:6px;justify-items:start">
            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
              <input type="text" data-m-geo-q style="width:210px" value="${esc(m.plabel || "")}" placeholder="${esc(T("如：萧山区瓜沥镇 / 某某县人民医院", "e.g. a town, county or hospital"))}" aria-label="${esc(T("出生地地名", "Birthplace name"))}">
              <button type="button" class="btn small" data-m-geo-btn>${T("按地名查经度", "Look up longitude")}</button>
              <span>${T("或直接填经度", "or longitude")}</span>
              <input type="text" inputmode="decimal" data-m-field="plng" style="width:96px" placeholder="${esc(T("如 120.26", "e.g. 120.26"))}" value="${esc(m.plng ?? "")}" aria-label="${esc(T("精确经度", "Exact longitude"))}">
            </div>
            <div data-m-geo-res style="justify-self:stretch;max-width:640px"></div>
            <span class="hint" data-m-lng-readout>${esc(lngReadout(m))}</span>
          </div></div>
        <div class="row" data-m-custom${m.place === "custom" ? "" : " hidden"}><span class="lbl">${T("时区和经纬度", "Time zone & lng/lat")}</span>
          <div class="ctl"><span>UTC</span><input type="text" inputmode="decimal" data-m-field="off" style="width:86px" placeholder="+8" value="${esc(m.off ?? "")}" aria-label="${esc(T("出生地时区（UTC 时差）", "Birthplace UTC offset"))}">
            <span>${T("经度", "Lng")}</span><input type="text" inputmode="decimal" data-m-field="lng" style="width:96px" placeholder="116.4" value="${esc(m.lng ?? "")}" aria-label="${esc(T("出生地经度", "Birthplace longitude"))}">
            <span>${T("纬度", "Lat")}</span><input type="text" inputmode="decimal" data-m-field="clat" style="width:86px" placeholder="-31.95" value="${esc(m.clat ?? "")}" aria-label="${esc(T("出生地纬度（可选，填了按它判断南北半球和热带）", "Birthplace latitude (optional; sets hemisphere and tropical check)"))}">
            <label class="check"><input type="checkbox" data-m-field="south"${m.south ? " checked" : ""}><span>${T("在南半球", "Southern hemisphere")}</span></label></div></div>
      </div>
    </div>`;
  }).join("");
}

function normalizeLoadedBirth(b) {
  if (!b) return null;
  let members;
  if (Array.isArray(b.members) && b.members.length) {
    members = b.members.map(m => ({
      name: m.name || "", role: ROLE_LABELS[m.role] ? m.role : "other", gender: m.gender === "M" || m.gender === "F" ? m.gender : "",
      date: m.date || "", time: m.time || "", noTime: !!m.noTime, place: m.place || "",
      off: m.off ?? "", lng: m.lng ?? "", south: !!m.south,
      dist: m.dist ?? "", plng: m.plng ?? "", plat: m.plat ?? "", plabel: m.plabel || "", clat: m.clat ?? "",
      // 命理页第 5 步写下的经历和问题：这一页不用，原样留着，保存时才不会丢
      events: Array.isArray(m.events) ? m.events : [], asks: Array.isArray(m.asks) ? m.asks : []
    }));
  } else if (b.date || b.time || b.place) {
    members = [{
      name: T("本人", "Me"), role: "self", gender: "", date: b.date || "", time: b.time || "",
      noTime: !!b.noTime, place: b.place || "", off: b.off ?? "", lng: b.lng ?? "", south: !!b.south, dist: "", plng: "", plat: "", plabel: "", clat: ""
    }];
  } else {
    members = [emptyMember("self", [])];
  }
  const roleCounts = {}, roleSeen = {};
  for (const m of members) roleCounts[m.role] = (roleCounts[m.role] || 0) + 1;
  for (const m of members) {
    const idxInRole = roleSeen[m.role] || 0;
    roleSeen[m.role] = idxInRole + 1;
    m.name = localizeAutoName(m.name, m.role, idxInRole, roleCounts[m.role]);
  }
  return { members, solar: b.solar !== false, zi: b.zi || "23", sh: window.GEPBirth.SOUTH_IDS.includes(b.sh) ? b.sh : "none" };
}

function setupBirth() {
  $("bSh").innerHTML = window.GEPBirth.SOUTH.map(x => `<option value="${x[0]}">${esc(T(x[1], x[2]))}</option>`).join("");
  const saved = loadBirth(), raw = (langSwap && langSwap.birth) || saved;
  const loaded = normalizeLoadedBirth(raw);
  if (loaded) {
    birthMembers = loaded.members;
    $("bSolar").checked = loaded.solar;
    $("bZi").value = loaded.zi;
    $("bSh").value = loaded.sh;
    $("bRemember").checked = langSwap ? !!langSwap.remember : !!saved;
  } else {
    birthMembers = [emptyMember("self", [])];
  }
  renderMemberList();

  const syncField = (el, triggerRun) => {
    const card = el.closest(".mcard");
    if (!card) return;
    const idx = Number(card.dataset.mIdx);
    const m = birthMembers[idx];
    if (!m) return;
    const f = el.dataset.mField;
    if (!f) return;
    if (el.type === "checkbox") m[f] = el.checked;
    else if (f === "plng" || f === "off" || f === "lng" || f === "clat") {
      const cleaned = String(el.value ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[＋]/g, "+").replace(/[－—]/g, "-").replace(/[,，\s]+/g, "");
      m[f] = cleaned;
      if (document.activeElement !== el) el.value = cleaned;
    } else m[f] = el.value;
    if (f === "role") {
      const nameIn = card.querySelector('[data-m-field="name"]');
      if (nameIn && (!nameIn.value.trim() || AUTO_NAMES.has(nameIn.value.trim()))) {
        const others = birthMembers.filter((_, j) => j !== idx);
        m.name = defaultMemberName(m.role, others);
        nameIn.value = m.name;
      }
    }
    if (f === "noTime") {
      const timeIn = card.querySelector('[data-m-field="time"]');
      if (timeIn) timeIn.disabled = m.noTime;
    }
    if (f === "place") {
      // 换城市：区县和精确经度作废，重画这一张卡片的区县下拉
      m.dist = ""; m.plng = ""; m.plat = ""; m.plabel = "";
      renderMemberList();
    }
    if (f === "plng") { m.plat = ""; if (m.plng === "") m.plabel = ""; }   // 手改经度：查到的纬度不一定对，命理页改用城市纬度
    if (f === "dist" || f === "plng" || f === "place") {
      const c2 = $("memberList").querySelector(`.mcard[data-m-idx="${idx}"]`);
      const ro = c2 && c2.querySelector("[data-m-lng-readout]");
      if (ro) ro.textContent = lngReadout(m);
    }
    saveBirth();
    syncShRow();
    if (triggerRun && lastRun) scheduleRun();
  };

  $("memberList").addEventListener("input", e => {
    const el = e.target.closest("[data-m-field]");
    if (el && el.dataset.mField === "name") syncField(el, false);
  });
  $("memberList").addEventListener("change", e => {
    const el = e.target.closest("[data-m-field]");
    if (el) syncField(el, true);
  });
  $("memberList").addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.matches("[data-m-geo-q]")) {
      e.preventDefault();
      const btn = e.target.closest(".mcard").querySelector("[data-m-geo-btn]");
      if (btn) btn.click();
    }
  });
  $("memberList").addEventListener("click", async e => {
    // 按地名查经度
    const gbtn = e.target.closest("[data-m-geo-btn]");
    if (gbtn) {
      const card = gbtn.closest(".mcard"), idx = Number(card.dataset.mIdx), m = birthMembers[idx];
      const resBox = card.querySelector("[data-m-geo-res]");
      let q = card.querySelector("[data-m-geo-q]").value.trim();
      if (!q) { resBox.innerHTML = `<span class="hint">${T("先输入地名，例如“萧山区瓜沥镇”", "Type a place name first")}</span>`; return; }
      const p = placeById(m.place);
      // 只写了区镇名时，自动带上所选城市，减少同名地方
      if (p && !q.includes(p[0]) && !q.toLowerCase().includes(p[1].toLowerCase())) q = `${p[0]} ${q}`;
      resBox.innerHTML = `<span class="hint">${T("正在查……", "Searching…")}</span>`;
      gbtn.disabled = true;
      try {
        const list = await geocodeBirthplace(q);
        if (!list.length) resBox.innerHTML = `<span class="error">${T("没找到这个地名，换个写法或直接填经度", "Not found — try another spelling or enter the longitude")}</span>`;
        else resBox.innerHTML = `<div class="items">${list.map((x, i) => `<div class="it" style="grid-template-columns:minmax(0,1fr) auto;align-items:center"><div>${esc(x.name)}
            <div class="m">${T("经度", "Lng")} ${x.lng.toFixed(3)}°</div></div>
            <button type="button" class="btn small" data-m-geo-pick="${i}" data-lng="${x.lng.toFixed(3)}" data-lat="${x.lat.toFixed(3)}" data-name="${esc(x.name.split(",")[0])}">${T("用这个", "Use")}</button></div>`).join("")}</div>
          <span class="hint">${T("只把地名发给 OpenStreetMap（Nominatim），不会发送出生日期和时间。", "Only the place name is sent to OpenStreetMap (Nominatim) — never the birth date or time.")}</span>`;
      } catch (err) {
        resBox.innerHTML = `<span class="error">${esc(err.message)}</span>`;
      } finally { gbtn.disabled = false; }
      return;
    }
    const pick = e.target.closest("[data-m-geo-pick]");
    if (pick) {
      const card = pick.closest(".mcard"), idx = Number(card.dataset.mIdx), m = birthMembers[idx];
      m.plng = pick.dataset.lng; m.plat = pick.dataset.lat || ""; m.plabel = pick.dataset.name || "";
      card.querySelector('[data-m-field="plng"]').value = m.plng;
      card.querySelector("[data-m-geo-res]").innerHTML = "";
      card.querySelector("[data-m-lng-readout]").textContent = lngReadout(m);
      saveBirth();
      if (lastRun) scheduleRun();
      return;
    }
    const del = e.target.closest("[data-m-del]");
    if (!del) return;
    const idx = Number(del.dataset.mDel);
    if (birthMembers.length <= 1) return;
    birthMembers.splice(idx, 1);
    if (activeMemberIdx >= birthMembers.length) activeMemberIdx = Math.max(0, birthMembers.length - 1);
    renderMemberList();
    saveBirth();
    if (lastRun) scheduleRun();
  });

  document.querySelectorAll("[data-add-role]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (birthMembers.length >= 8) return;
      const role = btn.dataset.addRole || "other";
      birthMembers.push(emptyMember(role, birthMembers));
      renderMemberList();
      saveBirth();
      const cards = $("memberList").querySelectorAll(".mcard");
      const last = cards[cards.length - 1];
      if (last) { const inp = last.querySelector('[data-m-field="date"]'); if (inp) inp.focus(); }
    });
  });

  // 全家合分方式、对调栏是否连带对调南半球家人的月令：存在 st（房子的设置），不放进出生资料
  $("bFamilyWeight").value = ["balanced", "equal", "lead"].includes(st.familyWeight) ? st.familyWeight : "balanced";
  $("bUseChartFlip").checked = !!st.useChartFlip;
  $("bFamilyWeight").addEventListener("change", e => { st.familyWeight = e.target.value; save(); if (lastRun) scheduleRun(); });
  $("bUseChartFlip").addEventListener("change", e => { st.useChartFlip = e.target.checked; save(); if (lastRun) scheduleRun(); });
  for (const id of ["bSolar", "bZi", "bSh", "bRemember"]) {
    $(id).addEventListener("change", () => {
      saveBirth();
      syncShRow();
      if (lastRun) scheduleRun();
    });
  }
  $("bClear").addEventListener("click", () => {
    birthMembers = [emptyMember("self", [])];
    activeMemberIdx = 0;
    $("bRemember").checked = false;
    renderMemberList();
    syncShRow();
    try { localStorage.removeItem(BIRTH_STORE); } catch (e) {}
    if (lastRun) scheduleRun();
  });
  syncShRow();
}

function readBirthForm() {
  return { members: birthMembers.map(m => ({ ...m })), solar: $("bSolar").checked, zi: $("bZi").value, sh: $("bSh").value || "none" };
}
// 这位家人是不是在南半球出生（和 computeFamily 的判断一样）
function memberSouth(m) {
  if (!m || !m.place) return false;
  if (m.place === "custom") { const lat = parseFloat(m.clat); return isFinite(lat) ? lat < 0 : !!m.south; }
  const p = placeById(m.place);
  return !!(p && p[4]);
}
// 有南半球出生的家人时，才显示"八字怎么算"的选择（整份出生资料共用一个设置，命理页也用它）
function syncShRow() {
  $("bShRow").hidden = !birthMembers.some(memberSouth);
  $("bShNote").textContent = window.GEPBirth.southDesc($("bSh").value || "none") + T("（命理页也用这个设置）", " The Birth chart page uses this too.");
}

// 排全家人的八字与紫微斗数
function computeFamily() {
  const f = readBirthForm();
  const list = [], peopleForEval = [], warnings = [];
  f.members.forEach((m, idx) => {
    const label = (m.name && m.name.trim()) || defaultMemberName(m.role, []);
    const anyFilled = !!(m.date || m.time || m.place);
    if (!anyFilled) return;
    const missing = [];
    if (!m.date) missing.push(T("出生日期", "birth date"));
    if (!m.time && !m.noTime) missing.push(T("出生时间（或勾选不知道几点）", "birth time (or tick 'time unknown')"));
    if (!m.place) missing.push(T("出生地", "birthplace"));
    if (missing.length) {
      warnings.push(T(`${label}：还差${missing.join("、")}，暂时没算进合参`, `${label}: missing ${missing.join(", ")} — skipped for now`));
      return;
    }
    let tz, lng, south, placeName;
    if (m.place === "custom") {
      const off = parseFloat(m.off);
      if (!isFinite(off)) {
        warnings.push(T(`${label}：请填出生地的时区（例如中国是 +8）`, `${label}: enter the birthplace's UTC offset (e.g. +8 for China)`));
        return;
      }
      const h = Math.trunc(off), miOff = Math.round(Math.abs(off - h) * 60);
      tz = `UTC${off < 0 ? "-" : "+"}${Math.abs(h)}${miOff ? ":" + String(miOff).padStart(2, "0") : ""}`;
      // 南北半球：填了有效纬度就按纬度判断，否则看「在南半球」勾选（和 birth.js resolve 一样）
      const clat = parseFloat(m.clat);
      lng = isFinite(parseFloat(m.lng)) ? parseFloat(m.lng) : null; south = isFinite(clat) ? clat < 0 : !!m.south; placeName = T("其他地方", "elsewhere");
    } else {
      const p = placeById(m.place);
      if (!p) return;
      const r = resolveBirthLng(m);
      tz = p[2]; lng = r ? r.lng : p[3]; south = p[4]; placeName = r ? r.label : T(p[0], p[1]);
    }
    const lngInfo = resolveBirthLng(m);
    const [y, mo, d] = m.date.split("-").map(Number);
    const [hh, mi] = m.noTime ? [12, 0] : m.time.split(":").map(Number);
    const b = CAL.bazi({ y, m: mo, d, h: hh, mi, tz, lng, trueSolar: f.solar && lng != null, zi: f.zi, noHour: m.noTime });
    // 时辰交界提醒：真太阳时离单数整点（时辰交界）有多近；只按市中心算、全市区县经度差又够大时，提醒选到区县
    let hourEdge = null;
    if (!m.noTime) {
      const sd = new Date(b.solarMs), mins = sd.getUTCHours() * 60 + sd.getUTCMinutes() + sd.getUTCSeconds() / 60;
      const x = ((mins - 60) % 120 + 120) % 120, dist = Math.min(x, 120 - x);
      const spreadMin = lngInfo && lngInfo.src === "city" && lngInfo.spread ? lngInfo.spread * 4 : 0;
      if (dist < Math.max(6, spreadMin + 1)) hourEdge = { dist: Math.round(dist * 10) / 10, spreadMin: Math.round(spreadMin * 10) / 10, src: lngInfo ? lngInfo.src : "custom" };
    }
    // 南半球出生：按第 3 步选的算法（不对调 / 月柱对调 / 只按当地季节看冷暖）。房子"南北对调"那一栏默认只对调房子，
    // 人的八字、紫微两栏一样；勾了「对调栏也对调家人月令」（st.useChartFlip）才在对调那一栏用月柱对调的八字和紫微
    // 纬度传给 southChart：热带出生（例如达尔文）不按冬夏对调看冷暖
    const birthLat = (window.GEPBirth.resolve(m) || {}).lat;
    const tropical = window.GEPBirth.isTropical(birthLat);
    const sc = CAL.southChart(b, south, f.sh, { lat: birthLat });
    const std = sc.an;
    const useCF = !!st.useChartFlip;
    // 对调用的八字：南半球、非热带才对调月柱；没勾时和以前一样等于 std（反向选房等处也读 flip，保持不变）
    const flipAn = useCF && south && !tropical && sc.alts ? sc.alts.flip : std;
    let zwStd = null, zwFlip = null, zwLunar = b.lunar;
    if (!m.noTime && ZW && b.pillars.hour) {
      const zwDate = new Date(b.solarMs + (b.lateZi && f.zi !== "0" ? 86400000 : 0));
      zwLunar = CAL.lunarFromDate(zwDate.getUTCFullYear(), zwDate.getUTCMonth() + 1, zwDate.getUTCDate());
      zwStd = ZW.computeChart({ lunar: zwLunar, hourBranch: b.pillars.hour.branch, gender: m.gender, southFlipMonth: sc.sh === "flip" });
      zwFlip = useCF && south && !tropical && sc.sh !== "flip"
        ? ZW.computeChart({ lunar: zwLunar, hourBranch: b.pillars.hour.branch, gender: m.gender, southFlipMonth: true }) : zwStd;
    }
    const item = { ...b, pillars: sc.pillars, pillarsStd: b.pillars, sh: sc.sh, alts: sc.alts, zwLunar, std, flip: flipAn, zwStd, zwFlip, south, tropical, placeName, tz, lng, hourEdge,
                   name: label, role: m.role, gender: m.gender, input: m, memberIdx: idx };
    list.push(item);
    peopleForEval.push({ name: label, role: m.role, std, flip: flipAn, zwStd, zwFlip, useChartFlip: useCF });
  });
  return { list, peopleForEval, warnings };
}

// ============================================================
//  ④ 梅花起卦
// ============================================================
function setupMeihua() {
  seg($("mhHow"), st.mhHow);
  $("mhNum").value = st.mhNum || "";
  $("mhAt").value = st.mhAt || "";
  const sync = () => { $("mhNumRow").hidden = st.mhHow !== "number"; $("mhAtRow").hidden = st.mhHow !== "at"; };
  sync();
  onSeg($("mhHow"), v => { st.mhHow = v; save(); sync(); if (lastRun) scheduleRun(); });
  $("mhNum").addEventListener("change", () => { st.mhNum = $("mhNum").value.trim(); save(); if (lastRun) scheduleRun(); });
  $("mhAt").addEventListener("change", () => { st.mhAt = $("mhAt").value; save(); if (lastRun) scheduleRun(); });
}
function computeMeihua() {
  let when = new Date();
  if (st.mhHow === "at") {
    const val = $("mhAt").value || st.mhAt;
    if (!val) return { error: T("请先选择起卦时间，或改选“现在的时间”", "Choose a time first, or switch to 'Now'") };
    when = new Date(val);
    if (isNaN(when)) return { error: T("起卦时间格式不对", "Invalid date/time") };
  }
  // 23 点起算下一天的子时（与传统干支历和梅花起卦一致）
  const dayForLunar = when.getHours() >= 23 ? new Date(when.getFullYear(), when.getMonth(), when.getDate() + 1) : when;
  const lunar = CAL.lunarFromDate(dayForLunar.getFullYear(), dayForLunar.getMonth() + 1, dayForLunar.getDate());
  const hb = Math.floor((when.getHours() + 1) / 2) % 12;
  if (st.mhHow === "number") {
    const raw = st.mhNum || (st.address.match(/^\s*(?:(?:unit|u|apt|apartment|flat|lot)\s*)?(\d+\s*\/\s*\d+|\d+)/i) || [])[1] || "";
    const nums = raw.split("/").map(s => parseInt(s, 10)).filter(n => isFinite(n) && n > 0);
    if (!nums.length) return { error: T("请填门牌号（例如 13/5 或 21）", "Enter a house number (e.g. 13/5 or 21)") };
    const r = FS.castByNumber(nums[0], nums[1], hb);
    return { ...r, when, lunar, hb, raw };
  }
  const r = FS.castByTime(lunar, hb, CAL.yearBranch(lunar.year));
  return { ...r, when, lunar, hb };
}

// ============================================================
//  分析
// ============================================================
let lastRun = null, runTimer = null, elevData = null, elevErr = null, elevKey = null;
const scheduleRun = () => { clearTimeout(runTimer); runTimer = setTimeout(() => run(false), 350); };
async function run(scroll) {
  const status = $("goStatus");
  if (st.lat == null) { status.innerHTML = `<span class="error">${T("先设定房子的位置（第 1 步）", "Set the home's position first (step 1)")}</span>`; return; }
  if (st.facing == null) { status.innerHTML = `<span class="error">${T("先设定房子的朝向（第 2 步）", "Set which way the home faces first (step 2)")}</span>`; return; }
  $("goBtn").disabled = true;
  status.textContent = T("正在查周边环境和地形……", "Looking up the surroundings and terrain…");
  const key = st.lat.toFixed(5) + "," + st.lng.toFixed(5);
  if (osmErr) { osmKey = null; }
  const tasks = [prefetch(false)];
  if (elevKey !== key || !elevData) {
    elevKey = key; elevData = null; elevErr = null;
    tasks.push(FS.fetchElevation(st.lat, st.lng).then(d => { if (elevKey === key) elevData = d; }).catch(e => { elevErr = e; }));
  }
  await Promise.allSettled(tasks);
  $("goBtn").disabled = false;
  const year = parseInt(st.year, 10);
  const family = computeFamily();
  const mh = computeMeihua();
  const evalCtx = { lat: st.lat, lng: st.lng, facing: trueFacing(), year: isFinite(year) && year > 1800 ? year : null,
                    ring: st.ring, osm: osmData ? osmData.elements : null, elev: elevData, people: family.peopleForEval,
                    familyWeight: st.familyWeight || "balanced", useChartFlip: !!st.useChartFlip };
  const ev = FS.evaluate(evalCtx);
  lastRun = { ev, family, mh, year: isFinite(year) && year > 1800 ? year : null, evalCtx };
  const warn = [];
  if (!osmData) warn.push(osmErr ? osmErr.message : T("周边数据没查到", "No surroundings data"));
  if (!elevData) warn.push(T("地形高程没查到", "No elevation data") + (elevErr ? par(elevErr.message) : ""));
  status.innerHTML = warn.length ? `<span class="error">${esc(warn.join("；"))}</span>` : T("分析完成。", "Done.");
  render();
  if (scroll) $("results").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ============================================================
//  显示结果
// ============================================================
function render() {
  const { ev, family, mh } = lastRun;
  $("results").hidden = false;
  renderSummary(ev, family);
  renderApartment(ev, family);
  renderCharts(ev);
  renderForm(ev);
  renderBazi(ev, family);
  renderMeihua(ev, mh);
  renderRooms(ev, family);
  drawFeatures(ev);
  if (fpWb) fpWb.setAnalysis(ev, mainKey());
}
const verdictOf = s => s >= 75 ? T("较好", "good") : s >= 62 ? T("中等偏好", "fairly good") : s >= 48 ? T("一般", "average") : T("较差", "poor");
// 房子的方位要不要南北对调，各派说法不同：用户可以选以哪一种为主（st.main：std 不对调，默认；flip 南北对调）。
// 只影响"主看 / 参考"、综合分的权重（主看占 2/3）、白话结论和最适合睡的方位；两种都照样算出来并排给人看
const mainKey = () => st.main === "flip" ? "flip" : "std";
const otherKey = () => mainKey() === "flip" ? "std" : "flip";
const methodName = k => k === "flip" ? T("南北对调", "Flipped") : T("不对调", "Standard");
const roleTag = k => k === mainKey() ? T("（主看）", " (main)") : T("（参考）", " (reference)");
const combinedScore = ev => Math.round((ev.methods[mainKey()].score * 2 + ev.methods[otherKey()].score) / 3);
// 格局简称；旧盘（建成那一运不是现在的元运）写成「八运的旺山旺向（已过运）」
const kindsShort = (m, ev) => FS.kindShort(m.chart, ev.nowPeriod);
function partLine(m, group) {
  const ns = m.notes.filter(n => n.group === group);
  if (!ns.length) return { text: "—", pts: 0 };
  const good = ns.filter(n => n.pts > 0).length, bad = ns.filter(n => n.pts < 0).length;
  const pts = ns.reduce((s, n) => s + n.pts, 0);
  return { text: T(`${good} 项吉、${bad} 项不吉`, `${good} good, ${bad} unhelpful`), pts };
}

// 生成给非专业人士看的白话总结要点
function buildPlainTakeaways(ev, family) {
  const S = ev.methods[mainKey()], F = ev.methods[otherKey()], avg = combinedScore(ev);
  const bullets = [];
  const sameBand = Math.abs(S.score - F.score) <= 10;
  bullets.push(T(
    `<b>整体底子${verdictOf(avg)}（综合 ${avg} 分）</b>：主看的“${methodName(mainKey())}”得 ${S.score} 分（${kindsShort(S, ev)}），参考的“${methodName(otherKey())}”得 ${F.score} 分（${kindsShort(F, ev)}）——${sameBand ? "两派结论大体一致，不用纠结门派差异" : "两派分差较大，建议重点把下面两派都一致看好的方位用做主卧和客厅"}。`,
    `<b>Overall rating: ${verdictOf(avg)} (combined ${avg}/100)</b> — the main ${methodName(mainKey()).toLowerCase()} reading scores ${S.score} (${kindsShort(S, ev)}) and the ${methodName(otherKey()).toLowerCase()} reading scores ${F.score} (${kindsShort(F, ev)}). ${sameBand ? "Both schools broadly agree." : "The two schools differ noticeably, so prioritise directions that look good under both."}`
  ));

  const cap = S.cap || F.cap;
  if (cap) {
    const what = cap.items.map(i => `${i.title}${i.dist != null ? par(`${FS.dirName(i.dir)} ${FS.fmtDist(i.dist)}`) : ""}`).join(T("、", ", "));
    bullets.push(T(
      `<b>有重煞，分数最多 ${cap.max} 分</b>：<b>${esc(what)}</b>。看风水先看峦头（房子外面的形势），后看理气（飞星）：门口有这样的煞，飞星再好也压不住，所以总分封顶。这类问题只能遮挡缓冲、很难完全化解，买之前要想清楚。`,
      `<b>Severe harm — score capped at ${cap.max}</b>: <b>${esc(what)}</b>. Landforms (what is around the house) come before the flying stars: a harm this close outweighs any good chart, so the score is capped. It can be screened but rarely fully fixed, so think hard before buying.`
    ));
  }
  const items = ev.form.items;
  const badForm = items.filter(i => i.level === "bad" || i.level === "warn").sort((a, b) => a.pts - b.pts);
  const goodForm = items.filter(i => i.level === "good").sort((a, b) => b.pts - a.pts);
  if (badForm.length) {
    const names = badForm.slice(0, 2).map(i => `${i.title}${i.dist != null ? par(`${FS.dirName(i.dir)} ${FS.fmtDist(i.dist)}`) : ""}`).join(T("、", ", "));
    bullets.push(T(
      `<b>外环境要注意</b>：附近有 <b>${esc(names)}</b>。看房或入住时建议实地站到窗前看有无视线直冲或噪音；若有视线直冲，可用厚窗帘、绿植或磨砂贴遮挡缓冲。`,
      `<b>Outside environment to check</b>: nearby <b>${esc(names)}</b>. Inspect sightlines and noise in person; if directly visible from windows, buffer with greenery, sheer/heavy curtains or screening.`
    ));
  } else {
    bullets.push(T(
      `<b>外环境较干净</b>：200 米内未见明显路冲、反弓或紧邻嫌恶设施${goodForm.length ? `，且有<b>${esc(goodForm[0].title)}</b>加分` : ""}，居住安静度不错。`,
      `<b>Clean surroundings</b>: no obvious road-rush, reverse-bow or major negative facilities mapped within 200 m${goodForm.length ? `, plus <b>${esc(goodForm[0].title)}</b>` : ""}.`
    ));
  }

  if (family && family.list.length && S.familyResults && S.familyResults.length) {
    const parts = S.familyResults.map((r, idx) => {
      const m = family.list[idx];
      const tag = r.totalPts >= 3 ? T("很合", "strong fit") : r.totalPts <= -3 ? T("偏冲（靠选房调和）", "needs room matching") : T("平稳", "balanced");
      // 找最适合此人睡的方位（按主看的那一种盘）
      const bestSleep = [];
      for (let d = 0; d < 8; d++) {
        const adv = FS.roomAdvice(S.view.dirs[d], ev.nowPeriod, null, [family.peopleForEval[idx]], d, mainKey() === "flip");
        if (adv.forWho.sleep.length) bestSleep.push(FS.dirName(d));
      }
      const roomBit = bestSleep.length ? T(`（宜住${bestSleep.slice(0, 3).join("/")}侧房间）`, ` (best in ${bestSleep.slice(0, 3).join("/")} rooms)`) : "";
      return `<b>${esc(m.name)}</b> ${tag}${roomBit}`;
    });
    bullets.push(T(
      `<b>全家八字 + 紫微合参</b>：${parts.join("；")}。${family.list.length > 1 ? "具体谁住哪一间、孩子书桌放哪边，直接看最下方「各方位适合做什么」。" : ""}`,
      `<b>Family BaZi &amp; Zi Wei fit</b>: ${parts.join("; ")}. ${family.list.length > 1 ? "See 'What each direction suits' at the bottom for per-person bedroom and study picks." : ""}`
    ));
  } else {
    bullets.push(T(
      `<b>想看全家人谁适合住哪间房？</b>可以在上面第 3 步填上你、配偶和孩子的出生资料，页面会自动用八字 + 紫微斗数给出每人的吉方与分房建议。`,
      `<b>Want per-person bedroom &amp; study picks?</b> Add yourself, your partner and your children in step 3 above to unlock family BaZi + Zi Wei matching.`
    ));
  }

  const ann = FS.flyStars(ev.annual, true), annFlip = mainKey() === "flip";
  if (FP && (st.propType === "apt" || st.aptDoorDir !== "")) {
    const diag = FP.diagnoseApartment({ ev, mainKey: mainKey(), apt: {
      doorDir: st.aptDoorDir, balconyDeg: st.aptBalconyDeg, doorFacingDeg: st.aptDoorDeg, floor: st.aptFloor
    }, family, evalCtx: null });
    if (diag && diag.doorPalace) {
      const dp = diag.doorPalace;
      bullets.push(T(
        `<b>平面公寓入户门诊断 · ${dp.palaceLabel}</b>：门位山星 ${dp.mtn}、向星 ${dp.fac}（${FS.stateText(dp.facState)}）、今年流年 ${dp.annual}。${dp.verdict}`,
        `<b>Apartment front door · ${dp.palaceLabel}</b>: mountain ${dp.mtn}, facing ${dp.fac} (${FS.stateText(dp.facState)}), annual ${dp.annual}. ${dp.verdict}`
      ));
    }
  }
  bullets.push(T(
    `<b>今年（${ev.fsYear} 年）居家提醒</b>：流年五黄在<b>${dirOfStar(ann, 5, annFlip)}</b>、二黑病符在<b>${dirOfStar(ann, 2, annFlip)}</b>，这两个角落今年宜保持安静整洁，尽量少敲墙动土。`,
    `<b>This year (${ev.fsYear}) tip</b>: the annual 5 Yellow sits in the <b>${dirOfStar(ann, 5, annFlip)}</b> and 2 Black in the <b>${dirOfStar(ann, 2, annFlip)}</b> — keep those areas calm and tidy, and avoid heavy drilling/renovation there this year.`
  ));
  return bullets;
}

function renderSummary(ev, family) {
  const S = ev.methods.std, F = ev.methods.flip, avg = combinedScore(ev);
  const tile = (title, score, cls, sub) => `<div class="tile ${cls}"><div class="t">${title}</div>
      <div class="num">${score}<small>/ 100</small></div><div class="v">${verdictOf(score)}</div><div class="meter"><i style="width:${score}%"></i></div>
      ${sub ? `<div class="hint" style="margin-top:6px">${sub}</div>` : ""}</div>`;
  const rows = [];
  const row = (label, a, b, same, note) => rows.push(`<tr><th>${label}</th><td data-k="${T("不对调", "Standard")}">${a}</td><td data-k="${T("南北对调", "Flipped")}">${b}</td><td class="agree">${same == null ? "" : same ? `<span class="same">✓ ${T("一致", "agree")}</span>` : `<span class="diff">≠ ${T("不同", "differ")}</span>`}${note ? `<div class="pts">${note}</div>` : ""}</td></tr>`);
  const lbl = m => `${T("坐", "sit ")}${esc(FS.mName(m.chart.sit))}${T("向", ", face ")}${esc(FS.mName(m.chart.face))}`;
  row(T("盘上的坐向", "Chart orientation"), lbl(S), lbl(F), null);
  row(T("飞星格局", "Chart pattern"), esc(kindsShort(S, ev)), esc(kindsShort(F, ev)), kindsShort(S, ev) === kindsShort(F, ev));
  const fs = m => { const p = m.chart.palaces[m.chart.facePalace].fac, s = FS.starState(p, ev.nowPeriod); return FS.starName(p) + par(FS.stateText(s)); };
  const ms = m => { const p = m.chart.palaces[m.chart.sitPalace].mtn, s = FS.starState(p, ev.nowPeriod); return FS.starName(p) + par(FS.stateText(s)); };
  row(T("向首向星（财）", "Facing star at the front (money)"), fs(S), fs(F), fs(S) === fs(F));
  row(T("坐山山星（人丁）", "Mountain star at the back (health)"), ms(S), ms(F), ms(S) === ms(F));
  for (const [g, label] of [["xk", T("水和山落在哪颗星", "Which stars the water and hills meet")], ["lz", T("零神正神（水、山）", "Zero / main spirit (water, hills)")],
                            ["terrain", T("青龙白虎", "Dragon and Tiger sides")]]) {
    const a = partLine(S, g), b = partLine(F, g);
    row(label, `${a.text} <span class="pts">${signed(a.pts)}</span>`, `${b.text} <span class="pts">${signed(b.pts)}</span>`, Math.sign(a.pts) === Math.sign(b.pts));
  }
  row(T("梅花 × 峦头", "Meihua × landforms"), `<span class="pts">${signed(S.parts.meihua)}</span>`, `<span class="pts">${signed(F.parts.meihua)}</span>`, Math.sign(S.parts.meihua) === Math.sign(F.parts.meihua));
  if (S.personNotes) {
    const a = S.parts.person, b = F.parts.person;
    const southers = family ? family.list.filter(x => x.south) : [];
    const label = family && family.list.length > 1
      ? T(`全家八字 + 紫微（${family.list.length}人）`, `Family BaZi & Zi Wei (${family.list.length})`)
      : T("八字 + 紫微配合", "Fit with BaZi & Zi Wei");
    const fw = S.familyWeight || F.familyWeight;
    const fwNote = fw ? ({ balanced: T("全家合分：按角色加权", "Family score: weighted by role"), equal: T("全家合分：每人等权", "Family score: equal weight"),
                           lead: T("全家合分：第一人 50% + 全家平均 50%", "Family score: first person 50% + family average 50%") })[fw] : "";
    const shNote = !southers.length ? ""
      : st.useChartFlip ? T(`南半球出生的家人：不对调栏按「${window.GEPBirth.southName(southers[0].sh)}」，南北对调栏也对调月令与紫微月（热带出生不对调；第 3 步可以改）`,
                            `Southern-born members: standard column uses "${window.GEPBirth.southName(southers[0].sh)}"; the flipped column also flips their month pillar and Zi Wei month (not for tropical births; change in step 3)`)
      : T(`南半球出生的家人八字按「${window.GEPBirth.southName(southers[0].sh)}」算，两栏一样（第 3 步可以换）`,
          `Southern-born members' BaZi uses "${window.GEPBirth.southName(southers[0].sh)}" in both columns (change it in step 3)`);
    row(label, `<span class="pts">${signed(a)}</span>`, `<span class="pts">${signed(b)}</span>`, Math.sign(a) === Math.sign(b),
        [fwNote, shNote].filter(Boolean).join(T("；", "; ")));
  }
  row(T("峦头（两种一样）", "Landforms (same for both)"), `<span class="pts">${signed(S.parts.form)}</span>`, `<span class="pts">${signed(F.parts.form)}</span>`, true);
  if (S.cap || F.cap) {
    const capCell = m => !m.cap ? "—" : m.cap.applied ? T(`最多 ${m.cap.max} 分（本来 ${m.cap.before}）`, `capped at ${m.cap.max} (was ${m.cap.before})`) : T(`最多 ${m.cap.max} 分（没超过）`, `cap ${m.cap.max} (not reached)`);
    row(T("重煞封顶", "Severe-harm cap"), capCell(S), capCell(F), null,
        T("有重煞（很近的路冲、反弓路、反弓水或嫌恶设施），先看峦头：总分最多 44", "With a severe harm (a very close T-junction, curving road, curving water or bad facility) landforms come first: the score is capped at 44"));
  }
  // 最需要注意、好的地方（不分南北的峦头 + 两种都有的盘面结论）
  const items = ev.form.items;
  const worst = items.filter(i => i.level === "bad" || i.level === "warn").sort((a, b) => a.pts - b.pts).slice(0, 4);
  const best = items.filter(i => i.level === "good").sort((a, b) => b.pts - a.pts).slice(0, 4);
  const both = (lvl) => S.notes.filter(n => n.level === lvl && F.notes.some(x => x.key === n.key && x.level === lvl && x.text === n.text));
  const li = (i) => `<div class="it">${lvIcon(i.level)}<div><b>${esc(i.title)}</b>${i.dist != null ? `<div class="m">${esc(FS.dirName(i.dir))} · ${esc(FS.fmtDist(i.dist))}${i.rel ? " · " + esc(FS.relText(i.rel)) : ""}</div>` : ""}</div></div>`;
  const ni = (n) => `<div class="it">${lvIcon(n.level)}<div>${esc(n.text)}</div></div>`;
  const agreeGood = both("good"), agreeBad = both("bad").concat(both("warn"));
  const plainBullets = buildPlainTakeaways(ev, family);
  $("rSummary").innerHTML = `<div class="card-head"><div><h2>${T("结果总览", "Overview")}</h2>
      <p class="hint">${esc(houseName())} · ${T(`按${FS.periodName(ev.period)}起盘`, `${FS.periodName(ev.period)} chart`)}${ev.period !== ev.nowPeriod ? T(`，星的好坏按现在的${FS.periodName(ev.nowPeriod)}看`, `, stars judged by the current ${FS.periodName(ev.nowPeriod)}`) : ""} · ${T(`流年 ${ev.fsYear}`, `year ${ev.fsYear}`)}${ev.yearKnown ? "" : T(" · 没填建成年份，飞星分只算一半", " · no build year, so flying-star points count half")}</p></div></div>
    <div class="tiles">
      ${tile(T("不对调", "Standard") + roleTag("std"), S.score, mainKey() === "std" ? "main" : "", T("罗盘方位照用", "compass directions as they are"))}
      ${tile(T("南北对调", "Flipped") + roleTag("flip"), F.score, mainKey() === "flip" ? "main" : "", T("坐向、九宫、青龙白虎南北对调", "orientation, palaces and sides flipped"))}
      ${tile(T("综合", "Combined"), avg, "", T(`${methodName(mainKey())}占 2/3、${methodName(otherKey())}占 1/3`, `${methodName(mainKey()).toLowerCase()} 2/3, ${methodName(otherKey()).toLowerCase()} 1/3`))}
    </div>
    <div class="main-pick"><span>${st.lat != null && st.lat >= 0 ? T("房子在北半球，以哪一种为主（通常不对调）：", "In the northern hemisphere, which reading leads (normally standard):") : T("房子在南半球，以哪一种为主：", "In the southern hemisphere, which reading leads:")}</span>
      <div class="seg" id="mainSeg" role="group" aria-label="${esc(T("以哪一种为主", "Which reading leads"))}">
        <button type="button" data-v="std" aria-pressed="${mainKey() === "std"}">${T("不对调（多数人用）", "Standard (most common)")}</button>
        <button type="button" data-v="flip" aria-pressed="${mainKey() === "flip"}">${T("南北对调", "Flipped")}</button></div>
      <span class="hint">${T("换了以后，综合分、白话结论和最适合睡的方位跟着换；两种都照样算。", "Switching changes the combined score, the takeaway and the best bedroom directions; both are still worked out.")}</span></div>
    ${ev.solarNote ? `<div class="note-box" style="margin:8px 0 4px"><b>${T("日照与通风（不计分）：", "Sun & ventilation (non-scoring): ")}</b>${esc(ev.solarNote.text)}${ev.solarNote.facingText ? ` ${esc(ev.solarNote.facingText)}` : ""}</div>` : ""}
    <div class="plain-box">
      <h3>${T("通俗结论（先看这里）", "Plain-English takeaway")}<small>${T("不需要懂术语，直接看重点与做法；专业排盘细节在下方各栏", "Key points in everyday language; full practitioner charts follow below")}</small></h3>
      <ul class="plain-list">${plainBullets.map(b => `<li>${b}</li>`).join("")}</ul>
    </div>
    <h3>${T("两种算法对比", "The two readings side by side")}</h3>
    <div class="tablewrap"><table class="cmp stack"><thead><tr><th></th><th>${T("不对调", "Standard")}</th><th>${T("南北对调", "Flipped")}</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table></div>
    <div class="lists2" style="margin-top:14px">
      <div><h3>${T("两种都认为好的", "Both readings say good")}</h3><div class="items">${agreeGood.length ? agreeGood.map(ni).join("") : `<div class="none">${T("没有", "None")}</div>`}</div>
        <h3>${T("峦头的好处", "Good landforms")}</h3><div class="items">${best.length ? best.map(li).join("") : `<div class="none">${T("没有特别的", "Nothing in particular")}</div>`}</div></div>
      <div><h3>${T("两种都认为不好的", "Both readings say unhelpful")}</h3><div class="items">${agreeBad.length ? agreeBad.map(ni).join("") : `<div class="none">${T("没有", "None")}</div>`}</div>
        <h3>${T("峦头要注意的", "Landforms to watch")}</h3><div class="items">${worst.length ? worst.map(li).join("") : `<div class="none">${T("附近没有明显的煞", "No obvious problems nearby")}</div>`}</div></div>
    </div>
    <p class="hint" style="margin-top:12px">${T("分数是本页按常见规则加减得出的参考分（60 分起），细节在下面各部分。先看峦头、后看理气：路冲按离门口多远扣分，很近的路冲、反弓路、锐角剪刀煞、高架镰刀煞、天斩煞、反弓水和紧贴重嫌恶设施（教堂从轻、不算）算重煞，有重煞总分最多 44 分（外局重煞买后难改，亦影响转手流动性）；水按离多远打折（100 米内算足、300 米内一半、600 米内四分之一，再远不计分），同一边的水只算一次；没填建成年份时飞星分只算一半。盘按建成（或大修）那一运起，星的好坏按现在的元运（2024–2043 年是九运）看，旧房子当年的旺山旺向等格局过了运就不再算分。分数只看得到地图上的东西，看不到邻居、房子本身的状况和室内格局，也不能拿房价来对。",
      "Scores are this page's reference scores from common rules (starting at 60); the details are below. Landforms come before the flying stars: a T-junction loses more the closer it is to the door, and a very close T-junction, reverse-bow road, acute scissors fork, sickle-shaped elevated road, heaven-cut gap between towers, curving water or adjacent heavy negative facility (churches are treated lightly) is a severe harm that caps the score at 44 (and may affect resale liquidity). Water counts less with distance (full within 100 m, half within 300 m, a quarter within 600 m, nothing beyond), and water on one side counts once. Without a build year the flying-star points count half. The chart is cast for the build (or renovation) period but its stars are judged by the current one (Period 9, 2024–2043), so an older home's patterns stop scoring once their period has passed. The score only sees what's on the map — not the neighbours, the condition of the house or its layout — and it can't be checked against sale prices.")}</p>`;
}

// ---------- 高层/平面公寓专项诊断卡片 ----------
function renderApartment(ev, family) {
  const box = $("rApt");
  if (!box || !FP) return;
  const hasAptData = st.propType === "apt" || st.aptDoorDir !== "" || st.aptDoorDeg != null || !!st.aptFloor || !!st.fpInterior;
  if (!hasAptData) { box.hidden = true; return; }
  const bDeg = st.aptBalconyDeg != null ? st.aptBalconyDeg : (st.aptBasis === "balcony" ? trueFacing() : null);
  const diag = FP.diagnoseApartment({
    ev, mainKey: mainKey(),
    apt: { doorDir: st.aptDoorDir, balconyDeg: bDeg, doorFacingDeg: st.aptDoorDeg, floor: st.aptFloor },
    family,
    evalCtx: lastRun ? lastRun.evalCtx : null
  });
  if (!diag) { box.hidden = true; return; }
  box.hidden = false;
  const basisLabel = {
    balcony: T("以阳台 / 主采光面立向（现代高层玄空主流“以阳为向”）", "Balcony / main window facing (modern high-rise standard)"),
    door:    T("以入户门开向立向（传统“以门为向”派）", "Front-door facing (traditional door-facing school)"),
    building:T("以整栋大楼正门立向（大太极整栋楼盘）", "Whole-building entrance (macro building chart)")
  }[st.aptBasis || "balcony"];

  let html = `<h2>${T("平面公寓 / Unit 专项诊断", "Apartment &amp; Unit Specialist Diagnosis")}</h2>
    <p class="hint">${T(`当前主盘立向基准：<b>${basisLabel}</b>（主看“${methodName(mainKey())}”）。`, `Current main-chart basis: <b>${basisLabel}</b> (${methodName(mainKey()).toLowerCase()} leading).`)}</p>`;
  // 户型图标点的精度提示（st.fpInterior 在「同步到第 2 步」时从户型图工作台存下来）
  const fi = st.fpInterior;
  if (fi) {
    const badges = [];
    if (fi.distBasis === "unit") badges.push(`<span class="tag fav">${T("比例基准：按单元轮廓", "Scale: unit bounds")}</span>`);
    else if (fi.distBasis === "image") badges.push(`<span class="tag avoid">${T("比例基准：按整图（图边留白多时室内距离偏小，仅供参考；尽量把户型图裁到本户再上传）", "Scale: whole image (wide margins shrink room distances — crop the plan to the unit before uploading)")}</span>`);
    if (fi.doorInwardWarning === true) badges.push(`<span class="tag bad">${T("⚠ 门开向箭头疑似朝屋里，请拖回「户内朝外」", "⚠ Door arrow appears to point inward — drag it outward")}</span>`);
    if (fi.doorBalconyAngle != null && isFinite(fi.doorBalconyAngle)) badges.push(`<span class="tag">${T(`门阳夹角 ${Math.round(fi.doorBalconyAngle)}°`, `Door–balcony angle ${Math.round(fi.doorBalconyAngle)}°`)}</span>`);
    if (badges.length) html += `<div class="prec-badges" role="note" aria-label="${esc(T("户型图标点精度", "Floorplan pin precision"))}">${badges.join("")}</div>
      <p class="hint" style="margin:2px 0 0;font-size:12px">${T("按最近一次「同步」记录：在户型图里拖动标点后，要再点一次同步才会更新。", "From the last Sync — after dragging pins on the floorplan, click Sync again to update these.")}</p>`;
  }

  const items = [];
  if (diag.doorPalace) {
    const dp = diag.doorPalace;
    items.push(`<div class="it">${lvIcon(dp.level)}<div><b>${T(`入户门落宫：全屋${dp.palaceLabel}`, `Front door palace: ${dp.palaceLabel}`)}</b>
      <div class="d">${T(`山星 ${FS.starName(dp.mtn)}（${FS.stateText(dp.mtnState)}） · 向星 ${FS.starName(dp.fac)}（${FS.stateText(dp.facState)}） · 运星 ${dp.base} · 今年流年 ${FS.starName(dp.annual)}`,
                         `Mountain ${FS.starName(dp.mtn)} (${FS.stateText(dp.mtnState)}) · Facing ${FS.starName(dp.fac)} (${FS.stateText(dp.facState)}) · Base ${dp.base} · Annual ${FS.starName(dp.annual)}`)}${dp.combo ? ` · ${esc(dp.combo.text)}` : ""}</div>
      <div class="d" style="margin-top:3px;color:var(--ink)">${esc(dp.verdict)}</div></div></div>`);
  } else {
    items.push(`<div class="it">${lvIcon("info")}<div><b>${T("尚未指定入户门所在宫位", "Front-door palace not set yet")}</b>
      <div class="d">${T("在第 2 步选择「门在全屋哪一宫」，或在户型图罗盘工作台点一下入户门并点「同步」，即可查看入户门纳气吉凶。", "Select the door's palace in step 2 or place the Door handle on the floorplan workbench and sync to check front-door qi.")}</div></div></div>`);
  }
  if (diag.doorHeading) {
    items.push(`<div class="it">${lvIcon("info")}<div><b>${T("入户门开向（站在户内面向门外）", "Front door facing (looking outward)")}</b>
      <div class="d">${esc(diag.doorHeading.label)}</div></div></div>`);
  }
  if (diag.floorFit) {
    const fl = diag.floorFit;
    const mTxt = fl.members.length ? fl.members.map(m => `${esc(m.name)}${T("：", ": ")}${esc(m.text)}`).join(T("；", "; ")) : T("填好第 3 步八字后自动比对全家人喜忌", "Add birth details in step 3 to match against family BaZi");
    items.push(`<div class="it">${lvIcon(fl.members.some(m => m.level === "good") ? "good" : "info")}<div><b>${T(`楼层五行参考：第 ${fl.floor} 层属「${fl.elName}」`, `Floor element reference: Level ${fl.floor} = ${fl.elName}`)}</b>
      <div class="d">${esc(fl.rule)}${T("。", ". ")}${mTxt}${T("（属传统河图参考，不影响上方总分）。", " (Traditional Hetu reference; does not alter the score above).")}</div></div></div>`);
  }
  html += `<div class="items" style="margin-top:10px">${items.join("")}</div>`;

  if (diag.dual) {
    const b = diag.dual.balcony, d = diag.dual.door;
    html += `<h3 style="margin-top:14px">${T(`双立向对照：阳台采光向 vs 入户门开向（相差 ${diag.dual.diff}°）`, `Dual-basis check: Balcony facing vs Front-door facing (${diag.dual.diff}° apart)`)}</h3>
      <div class="dual-grid">
        <div class="dual-card${st.aptBasis === "balcony" ? " lead" : ""}">
          <b>☀️ ${T("以阳台 / 主采光立向", "By balcony / main windows")}</b>${st.aptBasis === "balcony" ? ` <span class="pts">${T("当前主盘", "active")}</span>` : ""}
          <div>${esc(b.label)}${par(b.trueDeg + "°")}</div>
          <div>${T("格局：", "Pattern: ")}<b>${esc(b.kind)}</b></div>
          <div>${T("综合 ", "Combined ")}<b>${b.combined}</b>${T(" 分", "/100")}${par(`${T("不对调", "std")} ${b.stdScore} / ${T("对调", "flip")} ${b.flipScore}`)}</div>
        </div>
        <div class="dual-card${st.aptBasis === "door" ? " lead" : ""}">
          <b>🚪 ${T("以入户门开向立向", "By front-door facing")}</b>${st.aptBasis === "door" ? ` <span class="pts">${T("当前主盘", "active")}</span>` : ""}
          <div>${esc(d.label)}${par(d.trueDeg + "°")}</div>
          <div>${T("格局：", "Pattern: ")}<b>${esc(d.kind)}</b></div>
          <div>${T("综合 ", "Combined ")}<b>${d.combined}</b>${T(" 分", "/100")}${par(`${T("不对调", "std")} ${d.stdScore} / ${T("对调", "flip")} ${d.flipScore}`)}</div>
        </div>
      </div>
      <p class="hint" style="margin-top:6px">${diag.dual.agree
        ? T("两套立向总分接近：不管按阳台还是按入户门论，这套公寓的整体底子比较一致。", "Both orientations score similarly — the apartment's overall quality is consistent under either school.")
        : T("两套立向分差较大：现代高层公寓若门开在密闭无窗走廊、阳台采光视野极佳，通常以「阳台立向」为主盘，同时看上面「入户门落宫」是否避开五黄二黑与衰星。", "The two orientations differ noticeably: when a high-rise door opens into a closed corridor while the balcony brings in light and views, modern Xuan Kong usually leads with the balcony chart while checking the door's palace above.")}</p>`;
  }
  const interiorFindings = (st.fpInterior && FP.diagnoseInterior) ? FP.diagnoseInterior({ interior: st.fpInterior, ev, mainKey: mainKey() }) : [];
  if (interiorFindings.length) {
    html += `<h3 style="margin-top:14px">${T("户型室内形煞体检（按户型图标点 · 不影响上方总分）", "Floorplan interior sha check (from your pins · reference only)")}</h3>
      <div class="items" style="margin-top:6px">${interiorFindings.map(it =>
        `<div class="it">${lvIcon(it.level)}<div><b>${esc(it.title)}</b><div class="d" style="margin-top:2px">${esc(it.detail)}</div></div></div>`
      ).join("")}</div>`;
  }
  box.innerHTML = html;
}

// 飞星盘：北在上（和地图一样）
function chartGrid(ev, key) {
  const m = ev.methods[key], v = m.view, per = ev.nowPeriod;   // 星的颜色（旺 / 生 / 退 / 衰）按现在的元运
  const order = [7, 0, 1, 6, -1, 2, 5, 4, 3];   // 西北 北 东北 / 西 中 东 / 西南 南 东南
  const cell = i => {
    const d = i < 0 ? { ...v.center, center: true } : v.dirs[i];
    const ms = FS.starState(d.mtn, per), fs = FS.starState(d.fac, per);
    const tri = !d.center && d.trigram ? FS.tName(d.trigram) : T("中宫", "centre");
    const tag = d.isFace ? `<b>${T("向", "front")}</b>` : d.isSit ? `<b style="color:var(--ink-2)">${T("坐", "back")}</b>` : "";
    const tip = T(`山星 ${FS.starName(d.mtn)}（${FS.stateText(ms)}）、向星 ${FS.starName(d.fac)}（${FS.stateText(fs)}）、运星 ${d.base}、流年 ${d.annual}`,
                  `mountain ${FS.starName(d.mtn)} (${FS.stateText(ms)}), facing ${FS.starName(d.fac)} (${FS.stateText(fs)}), base ${d.base}, year ${d.annual}`);
    return `<div class="pal${d.center ? " center" : ""}${d.isFace ? " face" : ""}${d.isSit ? " sit" : ""}" title="${esc(tip)}">
      <div class="dn"><span>${d.center ? "" : esc(FS.dirName(i)) + " · "}${esc(tri)}</span>${tag}</div>
      <div class="ss"><span class="s-${ms}">${d.mtn}</span><span class="s-${fs}">${d.fac}</span></div>
      <div class="bs">${d.base}</div><div class="yr">${T("年", "yr")} ${d.annual}</div></div>`;
  };
  const ch = m.chart;
  const how = ch.replaced ? T("替卦", "replacement stars") : T("下卦", "standard stars");
  return `<div><div class="chart-h">${(key === "std" ? T("不对调", "Standard") : T("南北对调", "Flipped north–south")) + roleTag(key)}
      <small>${T(`坐${ch.sit.name}向${ch.face.name}`, `sitting ${FS.mName(ch.sit)}, facing ${FS.mName(ch.face)}`)} · ${FS.periodName(ev.period)}${ev.period !== ev.nowPeriod ? T(`（星按${FS.periodName(ev.nowPeriod)}看）`, ` (stars by ${FS.periodName(ev.nowPeriod)})`) : ""} · ${how}</small></div>
    <div class="fsgrid" role="img" aria-label="${esc(T("九宫飞星盘", "Nine-palace flying star chart"))}">${order.map(cell).join("")}</div></div>`;
}
function renderCharts(ev) {
  const S = ev.methods.std, F = ev.methods.flip;
  const notes = m => m.notes.filter(n => n.group === "chart").map(n => `<div class="it">${lvIcon(n.level)}<div>${esc(n.text)} <span class="pts">${signed(n.pts)}</span></div></div>`).join("");
  const comboList = m => {
    const out = [];
    for (const d of m.view.dirs) { const c = FS.combo(d.mtn, d.fac); if (c && c.score !== 0) out.push(`<div class="it">${lvIcon(c.score > 0 ? "good" : c.score <= -2 ? "bad" : "warn")}<div><b>${esc(FS.dirName(d.dir))} ${d.mtn}-${d.fac}</b>：${esc(c.text)}</div></div>`); }
    return out.join("") || `<div class="none">${T("没有特别的山向星组合", "No notable star pairs")}</div>`;
  };
  const ann = FS.flyStars(ev.annual, true);
  $("rChart").innerHTML = `<h2>${T("玄空飞星", "Flying stars")}</h2>
    <p class="hint">${T("每格：左上大字 = 山星（人丁、健康），右上 = 向星（财运），中间 = 运星，右下 = 今年的流年星。北在上，和地图一样。", "Each palace: top left = mountain star (health, family), top right = facing star (money), middle = base star, bottom right = this year's star. North is at the top, like the map.")}</p>
    <div class="charts" style="margin-top:10px">${chartGrid(ev, "std")}${chartGrid(ev, "flip")}</div>
    <div class="keys">
      <span><b class="s-wang">9</b> ${T("旺（当运）", "prosperous")}</span><span><b class="s-sheng">1</b> ${T("生 / 进（未来）", "growing")}</span>
      <span><b class="s-tui">8</b> ${T("退（上一运）", "retreating")}</span><span><b class="s-si">3</b> ${T("衰 / 死", "declining / dead")}</span><span><b class="s-sha">5</b> ${T("五黄煞", "5 Yellow")}</span>
      <span>${T(`流年 ${ev.fsYear}：${FS.starName(ev.annual)}入中（立春换年）`, `Year ${ev.fsYear}: ${FS.starName(ev.annual)} in the centre (changes at Lichun, about 4 Feb)`)}</span>
    </div>
    <div class="lists2" style="margin-top:6px">
      <div><h3>${T("不对调", "Standard")}</h3><div class="items">${notes(S)}</div><h3>${T("山向星组合", "Star pairs")}</h3><div class="items">${comboList(S)}</div></div>
      <div><h3>${T("南北对调", "Flipped")}</h3><div class="items">${notes(F)}</div><h3>${T("山向星组合", "Star pairs")}</h3><div class="items">${comboList(F)}</div></div>
    </div>
    <p class="hint" style="margin-top:10px">${T(`今年五黄在${dirOfStar(ann, 5)}、二黑在${dirOfStar(ann, 2)}（南北对调的读法是${dirOfStar(ann, 5, true)}、${dirOfStar(ann, 2, true)}）：这些方位今年宜静，不宜动土装修。`,
      `This year the 5 Yellow is in the ${dirOfStar(ann, 5)} and the 2 Black in the ${dirOfStar(ann, 2)} (flipped reading: ${dirOfStar(ann, 5, true)} and ${dirOfStar(ann, 2, true)}): keep those areas quiet this year and avoid renovating there.`)}</p>`;
}
// 某颗星在哪个方位；flip = true 时按南北对调的读法（盘里的南 = 实际的北）
const dirOfStar = (stars, n, flip) => { const p = stars.indexOf(n); return p === 5 ? T("中宫", "centre") : FS.dirName(flip ? FS.mirrorDir(FS.PALACE_DIR[p]) : FS.PALACE_DIR[p]); };

function renderForm(ev) {
  const f = ev.form, S = ev.methods.std, F = ev.methods.flip;
  const it = i => `<div class="it">${lvIcon(i.level)}<div><b>${esc(i.title)}</b> <span class="pts">${i.pts ? signed(i.pts) : ""}</span>
      <div class="d">${esc(i.detail)}</div>${i.dir != null || i.dist != null ? `<div class="m">${i.dir != null ? esc(FS.dirName(i.dir) + par(FS.mName(i.mountain))) : ""}${i.dist != null ? " · " + esc(FS.fmtDist(i.dist)) : ""}${i.geo ? ` · <a data-focus="${esc(i.id)}">${T("在地图上看", "show on map")}</a>` : ""}</div>` : ""}</div></div>`;
  const group = (cat, title, emptyText) => {
    const list = f.items.filter(i => i.cat === cat);
    return `<div class="group-h">${title}</div><div class="items">${list.length ? list.map(it).join("") : `<div class="none">${emptyText}</div>`}</div>`;
  };
  // 周边设施：查过、但附近没有的类别也列出来
  const found = new Set(f.items.filter(i => i.cat === "poi").map(i => i.kind));
  const missing = FS.POI_TYPES.filter(p => !found.has(p.id)).map(p => T(p.zh, p.en) + par(FS.fmtDist(p.r[2])));
  const tr = f.terrain;
  const terrainLine = tr ? T(`房子所在地面海拔约 ${Math.round(tr.e0)} 米；100–200 米范围：前面 ${signed(tr.front)} 米、后面 ${signed(tr.back)} 米、左边 ${signed(tr.left)} 米、右边 ${signed(tr.right)} 米。`,
                             `The ground at the home is about ${Math.round(tr.e0)} m above sea level; within 100–200 m: front ${signed(tr.front)} m, back ${signed(tr.back)} m, left ${signed(tr.left)} m, right ${signed(tr.right)} m.`) : "";
  const xk = m => m.notes.filter(n => ["xk", "lz", "terrain"].includes(n.group)).map(n => `<div class="it">${lvIcon(n.level)}<div>${esc(n.text)} <span class="pts">${signed(n.pts)}</span></div></div>`).join("") || `<div class="none">${T("附近没有明显的水或高地可以配合", "No clear water or high ground to match")}</div>`;
  const src = osmData ? T(`OpenStreetMap 数据（${osmData.server}，更新到 ${String(osmData.osmTime || "").slice(0, 10)}）`, `OpenStreetMap data (${osmData.server}, updated to ${String(osmData.osmTime || "").slice(0, 10)})`)
                      : `<span class="error">${esc(osmErr ? osmErr.message : T("周边数据没查到", "No surroundings data"))}</span>`;
  $("rForm").innerHTML = `<h2>${T("峦头：周边环境", "Landforms: the surroundings")}</h2>
    <p class="hint">${src}${tr ? " · " + T("地形：Copernicus DEM 90 米", "terrain: Copernicus DEM 90 m") : ""}</p>
    ${group("road", T("路", "Roads"), T("附近 200 米内没有路冲、反弓，也不临大路", "Within 200 m: no road pointing at the home, no reverse bow, not on a main road"))}
    ${group("water", T("河、湖、海", "Rivers, lakes and the sea"), T("附近没有河湖海（海 2.5 公里、河湖 1 公里、小河池塘 300 米以内）", "No water nearby (sea within 2.5 km, rivers and lakes within 1 km, creeks and ponds within 300 m)"))}
    ${group("terrain", T("山和坡度", "Hills and slope"), tr ? T("地势平平", "Fairly flat") : T("地形高程没查到", "No elevation data"))}
    ${tr ? `<p class="hint" style="margin-top:4px">${terrainLine}</p>` : ""}
    ${group("poi", T("周边设施", "Nearby places"), T("附近没有下面这些设施", "None of the places below are nearby"))}
    <p class="hint" style="margin-top:6px">${T("查过、附近没有的：", "Checked and not found nearby: ")}${esc(missing.join(en ? ", " : "、")) || "—"}</p>
    <h3>${T("峦头配合飞星（这一部分两种算法不同）", "Landforms with the flying stars (this part differs between the readings)")}</h3>
    <div class="lists2"><div><div class="group-h">${T("不对调", "Standard")}</div><div class="items">${xk(S)}</div></div>
      <div><div class="group-h">${T("南北对调", "Flipped")}</div><div class="items">${xk(F)}</div></div></div>
    <details style="margin-top:14px;font-size:13px;color:var(--ink-2)">
      <summary style="cursor:pointer;font-weight:600">${T("📋 澳洲实地看房自查清单（地图看不到、要现场看的 15 项）", "📋 On-site Australian inspection checklist (15 things to check in person)")}</summary>
      <div style="margin:8px 0 0;font-weight:600">${T("屋外", "Outside")}</div>
      <ul style="margin:4px 0 0;padding-left:20px;line-height:1.7">
        <li>${T("<b>独杆 / 树干冲门（枪煞）</b>：站大门内往外看，门口近处是否有孤立电线杆、路灯、指示牌或大树干正对门中轴？（化解：门口双盆高植或矮屏偏开中轴）", "<b>Pole or trunk at the door (pole sha)</b>: looking out the front door, is a streetlamp, power pole, sign pole or big tree trunk right on the door centreline? (Fix: a pair of tall pot plants at the door, or a low screen set off the centreline.)")}</li>
        <li>${T("<b>日常主气口与斧头柄车道</b>：全家若天天从车库内门进出，需留意车库朝向；Battle-axe（斧头柄后屋）留意长直私家车道是否直冲入户门。", "<b>Everyday entry &amp; battle-axe driveway</b>: note if the family enters daily via the garage internal door, and whether a long straight private driveway aims directly at a rear-lot entry.")}</li>
        <li>${T("<b>光煞（反光煞）</b>：对面玻璃幕墙、金属屋顶、太阳能板在下午反射阳光照进屋里？晚上路灯、广告灯、球场灯照进卧室？（化解：遮光帘、百叶、窗前绿植）", "<b>Glare sha</b>: does a glass facade, metal roof or solar panels across the way throw afternoon sun into the home? Do streetlights, signs or floodlit sports fields shine into bedrooms at night? (Fix: blockout curtains, blinds, plants at the window.)")}</li>
        <li>${T("<b>壁刀煞 / 角煞</b>：邻屋墙的窄边（侧面那条棱）、围墙或屋角直线对着大门、卧室窗？离得越近越明显。（化解：绿篱、百叶挡住视线）", "<b>Wall-blade / corner sha</b>: does the thin edge of a neighbour's wall, a fence line or a building corner point straight at your front door or bedroom window? Closer is stronger. (Fix: hedge or blinds to break the line.)")}</li>
        <li>${T("<b>天斩煞</b>：门窗正对两栋高楼之间的一道窄缝，像被刀从半空斩开？缝后面还有楼挡住、看不到天就不算。（地图上有楼高时本页会自动查，郊区多半没有楼高，要现场看）", "<b>Heaven-cut sha</b>: do your door or windows face a narrow gap between two tall buildings, like the sky cut by a blade? If another building fills the gap behind, it doesn't count. (This page checks it automatically where the map has building heights; suburbs usually don't, so look on site.)")}</li>
        <li>${T("<b>高架、天桥</b>：和高架同高、正对着的楼层最受影响（拦腰煞）；高架弯的外侧对着家是镰刀煞。看房时到对着高架的窗前站一站，听听噪音。", "<b>Elevated roads &amp; overpasses</b>: floors level with and facing an elevated road feel it most (waist-cutting sha); the outside of its curve facing you is sickle sha. Stand at the window that faces it and listen to the noise.")}</li>
      </ul>
      <div style="margin:8px 0 0;font-weight:600">${T("屋内", "Inside")}</div>
      <ul style="margin:4px 0 0;padding-left:20px;line-height:1.7">
        <li>${T("<b>穿堂直视</b>：站在大门能否一眼直穿后门或大阳台玻璃（阿德莱德 Character Home、墨尔本排屋、公寓高发）？（化解：玄关屏风/矮柜/绿植）", "<b>Through-hall sightline</b>: can you see straight from the front door out a back door or balcony glass? If so, break the line with a foyer screen or console.")}</li>
        <li>${T("<b>开门见灶 / 开门见厕</b>：一进大门是否正对灶台或卫生间？（户型图上标了灶台、卫浴，本页会自动查；化解：屏风、半高墙、卫生间门常关）", "<b>Stove or toilet in view from the door</b>: do you face the stove or the bathroom as you walk in? (The page checks this automatically if you pin them on the floorplan. Fix: a screen or half-wall; keep the bathroom door shut.)")}</li>
        <li>${T("<b>楼梯压门 / 压卧</b>：澳洲两层 Project Home / Townhouse 常见楼梯直冲大门或压在床上方；睡床宜直接移出楼梯投影区。", "<b>Stairs facing door / above bed</b>: common in two-storey project homes &amp; townhouses; keep beds clear of the stair footprint.")}</li>
        <li>${T("<b>跨层叠压（二楼卫浴）</b>：检查二楼马桶是否正压在一楼大门上方（秽气压门）或一楼灶台上方（跨层灶厕同宫）。", "<b>Two-storey vertical stacking</b>: check whether an upstairs toilet sits directly above the ground-floor front door or stove.")}</li>
        <li>${T("<b>横梁压顶</b>：床、沙发、书桌、灶台正上方有没有露出来的横梁？现代钢筋混凝土梁不会掉，主要是压迫感、睡不安稳；挪开家具或用吊顶包起来就好。", "<b>Exposed beam overhead</b>: is there a beam right above the bed, sofa, desk or stove? Modern concrete beams won't fall — it's the feeling of pressure and poorer sleep; move the furniture or box the beam into the ceiling.")}</li>
        <li>${T("<b>门对门</b>：公寓入户门正对邻居的门（对门煞）、卧室门正对卧室门或厕所门？（化解：门口放地垫、门帘，卫生间门常关）", "<b>Door facing door</b>: does your apartment door face a neighbour's door, or a bedroom door face another bedroom or the bathroom? (Fix: a doormat or door curtain; keep the bathroom door shut.)")}</li>
        <li>${T("<b>镜子对床、对大门</b>：衣柜镜、梳妆镜是否正对床，或一进门就照到镜子？现代说法主要是夜里看到影子容易惊醒、睡不好；移开或用布遮住即可。", "<b>Mirror facing the bed or front door</b>: does a wardrobe or dressing-table mirror face the bed, or catch you as you walk in? The modern reason is being startled by reflections at night and poorer sleep — move or cover it.")}</li>
        <li>${T("<b>公寓：电梯、长走廊直冲门</b>：电梯门正对入户门，或一条长走廊直通到你家门口？（化解：玄关屏风、门口绿植）", "<b>Apartments — lift or long corridor at the door</b>: does a lift open straight onto your door, or a long corridor run straight at it? (Fix: a foyer screen or plants at the door.)")}</li>
        <li>${T("<b>缺角、架空与流动性提醒</b>：L 型户型留意缺角，昆士兰高架木屋/陡坡屋留意“头重脚轻”；明显外局硬伤（路冲、反弓、高压线）往往折价出售，但也直接影响未来转手流动性，<b>便宜莫贪</b>。", "<b>Missing corners, elevated frames &amp; liquidity</b>: note pronounced L-shape cutouts or top-heavy elevated homes; major external defects (T-junction, reverse bow, high-voltage lines) often come with a price discount but can hurt future resale liquidity — <b>cheap is not always a bargain</b>.")}</li>
      </ul>
      <p class="hint" style="margin:6px 0 0">${T("这些是现代风水和澳洲看房经验的做法——古书写不到现代的车库、高架、玻璃幕墙、斧头柄地块和两层新房，所以按现代的做法看；现场看到了再结合距离、是否正对来判断，不必一见到就慌。", "These follow modern feng shui and Australian inspection practice — the old texts never met garages, elevated roads, glass towers, battle-axe blocks or two-storey project homes, so modern practice leads here. Judge what you see by distance and whether it truly lines up — no need to panic at first sight.")}</p>
    </details>`;
  $("rForm").onclick = e => { const a = e.target.closest("a[data-focus]"); if (a) focusFeature(a.dataset.focus); };
}

// 地图上的周边东西
function drawFeatures(ev) {
  if (!featureLayer || !window.L) return;
  featureLayer.clearLayers(); featureMarkers = {};
  for (const i of ev.form.items) {
    if (!i.geo || !i.geo[0] || !i.geo[0].length) continue;
    const g = i.geo[0];
    if (g.length > 1) L.polyline(g, { color: i.level === "good" ? "#1a7f37" : "#c9302c", weight: 4, opacity: 0.8, dashArray: "8 6" }).addTo(featureLayer);
    const at = g[g.length > 1 ? 1 : 0];
    const mk = L.marker(at, { icon: L.divIcon({ className: "fmk " + i.level, html: `<span>${LV[i.level][0]}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }), title: i.title })
      .bindPopup(`<b>${esc(i.title)}</b><br>${esc(i.detail)}`, { maxWidth: 280 }).addTo(featureLayer);
    featureMarkers[i.id] = mk;
  }
}
function focusFeature(id) {
  const mk = featureMarkers[id]; if (!mk) return;
  $("map").scrollIntoView({ behavior: "smooth", block: "center" });
  const b = L.latLngBounds([mk.getLatLng(), [st.lat, st.lng]]);
  map.fitBounds(b, { maxZoom: 18, padding: [50, 50] });
  setTimeout(() => mk.openPopup(), 400);
}

// 渲染传统 4×4 紫微斗数十二宫方盘（巳午未申 / 辰 [中] 酉 / 卯 [中] 戌 / 寅丑子亥）
function renderZiweiBoard(zw, bz) {
  if (!zw) {
    return `<div class="note-box" style="margin-top:10px">${T("未填写具体出生时间（时辰），因此只排八字三柱，未排紫微斗数十二宫命盘。如果知道大概几点出生，在上面填上即可同时看紫微命盘与田宅宫。", "Birth hour was marked unknown, so only the 3-pillar BaZi chart is shown. Add a birth time above to unlock the 12-palace Zi Wei Dou Shu chart.")}</div>`;
  }
  // 星名后的小字：庙旺得利平陷（英文版不显示）；四化标记：禄 / 权 / 科 / 忌（英文 Lu / Quan / Ke / Ji）
  const brightTxt = s => (en ? "" : ((ZW.BRIGHT_LABEL[s.bright] || [""])[0]));
  const huaTxt = h => (en ? String(h.en).split(" ")[0] : h.zh);
  const cellHtml = bIdx => {
    const c = zw.cells[bIdx];
    const isTz = c.palaceId === "tianzhai";
    const maj = c.majors.length
      ? c.majors.map(s => `<span>${esc(T(s.zh, s.en.split(" (")[0]))}<small>${esc(brightTxt(s))}</small>${s.hua ? `<i class="hua hua-${s.hua.key}">${esc(huaTxt(s.hua))}</i>` : ""}</span>`).join("")
      : `<span style="color:var(--muted);font-weight:500;font-size:12px">${T("无主星（借对宫）", "empty (borrow opp.)")}</span>`;
    const min = c.minors.map(s => `<span class="${s.kind === "warn" ? "sha" : ""}">${esc(T(s.zh, s.en))}${s.hua ? `<i class="hua hua-${s.hua.key}">${esc(huaTxt(s.hua))}</i>` : ""}</span>`).join("");
    const shenTag = c.isShen ? ` · <b>${T("身", "Body")}</b>` : "";
    const dx = `${c.daxian[0]}–${c.daxian[1]}`;
    return `<div class="zw-cell${c.isMing ? " is-ming" : ""}${isTz ? " is-tz" : ""}">
      <div>
        <div class="zw-maj">${maj}</div>
        ${min ? `<div class="zw-min">${min}</div>` : ""}
      </div>
      <div class="zw-foot">
        <span><span class="zw-pname">${esc(c.palaceName)}</span>${shenTag}</span>
        <span>${dx} · ${esc(en ? `${c.stemPy}-${c.branchPy} ${c.gz}` : c.gz)}</span>
      </div>
    </div>`;
  };
  const hw = zw.huaWhere;
  const huaLine = ["lu", "quan", "ke", "ji"].map(k => {
    const h = hw[k];
    const lbl = { lu: T("禄", "Lu"), quan: T("权", "Quan"), ke: T("科", "Ke"), ji: T("忌", "Ji") }[k];
    return `<span><i class="hua hua-${k}">${lbl}</i> ${esc(h.starName + par(h.cell.palaceName))}</span>`;
  }).join(" · ");
  const midHtml = `<div class="zw-mid">
    <div><b>${esc(bz.name)} · ${T("紫微斗数十二宫盘", "Zi Wei Dou Shu 12-Palace Chart")}</b></div>
    <div>${esc(zw.mingSummary)} · ${T(`生年干支 ${zw.yearGz}`, `Lunar year ${zw.yearGzEn || zw.yearGz}`)}</div>
    <div style="font-size:12px">${T("生年四化：", "Four transformations: ")}${huaLine}</div>
    <div style="font-size:12.5px;border-top:1px dashed var(--grid);padding-top:5px;margin-top:2px">${esc(zw.tianzhaiSummary)}</div>
    <div class="hint" style="font-size:11.5px">${T("红框 = 命宫，绿框 = 田宅宫；星名后小字为庙旺得利平陷；右下角数字为十年大限虚岁（未选性别时按顺行示意）。", "Red border = Ming (Self), green border = Tianzhai (Property); numbers show 10-year cycle ages.")}</div>
  </div>`;

  // 4×4 外圈顺序：顶行 巳(5) 午(6) 未(7) 申(8)；第2行 辰(4) [中宫2×2] 酉(9)；第3行 卯(3) 戌(10)；底行 寅(2) 丑(1) 子(0) 亥(11)
  const cells = [
    cellHtml(5), cellHtml(6), cellHtml(7), cellHtml(8),
    cellHtml(4), midHtml,                  cellHtml(9),
    cellHtml(3),                           cellHtml(10),
    cellHtml(2), cellHtml(1), cellHtml(0), cellHtml(11)
  ];
  return `<div class="zw-wrap"><div class="zw-board">${cells.join("")}</div></div>`;
}

// 南半球出生：三种算法（不对调 / 月柱对调 / 只按当地季节看冷暖）各自的月柱、调候、喜用、有利方位，标出正在用的那一种
function southCompare(bz) {
  const A = bz.alts, B = window.GEPBirth, orig = bz.pillarsStd.month, flipM = bz.flipped.month;
  const SEASON = { spring: T("春", "spring"), summer: T("夏", "summer"), autumn: T("秋", "autumn"), winter: T("冬", "winter"), tropical: T("热带", "tropical") };
  const DIRS = mainKey() === "flip" ? [[2, 1], [0], [3, 7], [6, 5], [4]] : [[2, 3], [4], [1, 5], [6, 7], [0]];
  const dirs = els => [...new Set(els.flatMap(e => DIRS[e]))].map(FS.dirName).join(T("、", ", "));
  const row = k => {
    const a = A[k], mp = k === "flip" ? flipM : orig;
    return `<tr class="${k === bz.sh ? "on" : ""}"><td><b>${esc(B.southName(k))}</b>${k === bz.sh ? `<br><small>${T("正在用", "in use")}</small>` : ""}</td>
      <td>${esc(CAL.gzText(mp))}</td>
      <td>${SEASON[a.season]}${a.localSeason ? T("（当地）", " (local)") : ""}${a.tiaohou != null ? T(`，要${CAL.elName(a.tiaohou)}`, `, needs ${CAL.elName(a.tiaohou)}`) : T("，不用调候", ", no adjustment")}</td>
      <td>${a.fav.map(CAL.elName).join(T("、", ", "))}</td><td>${esc(dirs(a.fav))}</td></tr>`;
  };
  const same = [...A.none.fav].sort().join() === [...A.flip.fav].sort().join() && A.none.tiaohou === A.flip.tiaohou && A.none.tiaohou === A.season.tiaohou;
  return `<div><div class="group-h">${T("南半球出生：三种算法对照", "Born in the south: three ways to read it")}</div>
    <p class="hint" style="margin:4px 0 6px">${T("各派说法不同：多数人不对调；有人把月柱换成对冲的月（大运、紫微跟着换）；也有人四柱不变，只按出生地真实的季节看冷暖。在第 3 步“南半球出生”选用哪一种，命理页也跟着用。",
      "Schools differ: most change nothing; some swap the month pillar for its opposite (luck pillars and Zi Wei follow); others keep the pillars but judge warmth and cold by the real local season. Choose in step 3 under 'Born in the south'; the Birth chart page follows it.")}</p>
    <div class="tablewrap"><table class="cmp sh-cmp"><thead><tr><th>${T("算法", "Method")}</th><th>${T("月柱", "Month")}</th><th>${T("季节和调候", "Season & climate")}</th><th>${T("喜用", "Favourable")}</th><th>${T("有利方位（主看）", "Helpful directions (main)")}</th></tr></thead>
    <tbody>${["none", "flip", "season"].map(row).join("")}</tbody></table></div>
    <p class="hint" style="margin-top:6px">${same ? T("三种算法的喜用和调候都一样，不用纠结。", "All three give the same favourable elements and climate balance, so the choice doesn't matter here.")
      : T("三种算法的结果不完全一样：三种都说好的方位最可信。", "The three don't fully agree: directions that all three like are the safest bet.")}</p></div>`;
}

function renderBazi(ev, family) {
  const box = $("rBazi");
  const warnHtml = family && family.warnings && family.warnings.length
    ? family.warnings.map(w => `<p class="error" style="font-size:13px;margin:6px 0">${esc(w)}</p>`).join("")
    : "";
  if (!family || !family.list.length) {
    box.innerHTML = `<h2>${T("八字 + 紫微斗数", "BaZi & Zi Wei Dou Shu")}</h2>${warnHtml}<p class="hint">${T("没有填完整的出生资料（第 3 步），这部分不算。可以填你一个人，也可以把配偶、孩子一起填上，填完会自动更新。", "No complete birth details yet (step 3), so this part is skipped. Add yourself and your family above and it will update automatically.")}</p>`;
    return;
  }
  if (activeMemberIdx >= family.list.length) activeMemberIdx = 0;

  const DIRS_STD = [[2, 3], [4], [1, 5], [6, 7], [0]], DIRS_FLIP = [[2, 1], [0], [3, 7], [6, 5], [4]];
  const dirsOf = (els, table) => [...new Set(els.flatMap(e => table[e]))].map(FS.dirName).join(en ? ", " : "、");
  const strength = a => ({ strong: T("身强", "strong"), weak: T("身弱", "weak"), balanced: T("中和", "balanced") })[a.strength];
  const SEASON = { spring: T("春", "spring"), summer: T("夏", "summer"), autumn: T("秋", "autumn"), winter: T("冬", "winter"), tropical: T("热带", "the tropics") };

  // 全家总览卡片（多人或单人都清晰呈现每个人的核心结论）
  const S = ev.methods.std, F = ev.methods.flip;
  const famCards = family.list.map((m, idx) => {
    const sr = S.familyResults && S.familyResults[idx];
    const fr = F.familyResults && F.familyResults[idx];
    const mr = mainKey() === "flip" ? fr : sr, or = mainKey() === "flip" ? sr : fr;   // 主看的、参考的
    const roleLabel = ROLE_LABELS[m.role] ? T(ROLE_LABELS[m.role][0], ROLE_LABELS[m.role][1]) : "";
    // 主看「南北对调」且勾了「对调栏也对调家人月令」时，卡片按月柱对调后的八字 / 紫微（第 3 步已选月柱对调的不再重复对调）
    const useFlipMain = mainKey() === "flip" && !!st.useChartFlip && !!m.flip && m.flip !== m.std && m.sh !== "flip";
    const mainAn = useFlipMain ? m.flip : m.std;
    const mainZw = useFlipMain && m.zwFlip ? m.zwFlip : m.zwStd;
    const flipNote = useFlipMain ? T("（月令已对调）", " (month flipped)") : "";
    const zwLine = mainZw
      ? `<div style="margin-top:4px;color:var(--ink-2)"><b>${T("紫微：", "Zi Wei: ")}</b>${esc(mainZw.tianzhaiSummary)}</div>`
      : `<div class="hint" style="margin-top:4px">${T("未填出生时间，仅按八字三柱合参", "No birth hour — 3-pillar BaZi only")}</div>`;
    return `<div class="fam-card">
      <div class="fh"><b>${esc(m.name)}</b><span class="pts">${esc(roleLabel)}</span></div>
      <div>${T(`八字日主 <b>${CAL.STEMS[mainAn.dm]}${CAL.elName(mainAn.dmEl)}</b>（${strength(mainAn)}）· 喜 <b>${mainAn.fav.map(CAL.elName).join("、")}</b>`,
               `Day Master <b>${CAL.STEMS_PY[mainAn.dm]} (${CAL.elName(mainAn.dmEl)}, ${strength(mainAn)})</b> · fav. <b>${mainAn.fav.map(CAL.elName).join(", ")}</b>`)}${flipNote}</div>
      ${zwLine}
      <div class="hint" style="margin-top:4px">${T("出生地：", "Born: ")}${esc(m.placeName || "")}${m.pillars.hour ? ` · ${T("时柱", "hour")} ${esc(CAL.gzText(m.pillars.hour))}` : ""}${m.south ? ` · ${T("八字按", "BaZi: ")}${esc(window.GEPBirth.southName(m.sh))}` : ""}</div>
      ${m.hourEdge ? `<div class="error" style="font-size:12.5px;margin-top:3px">${T(`⚠ 离时辰交界约 ${m.hourEdge.dist} 分钟${m.hourEdge.src === "city" && m.hourEdge.spreadMin ? "，建议选到区县" : "，请核对出生时间"}`, `⚠ ${m.hourEdge.dist} min from an hour boundary${m.hourEdge.src === "city" && m.hourEdge.spreadMin ? " — pick the district" : " — double-check the time"}`)}</div>` : ""}
      <div class="hint" style="margin-top:5px">${T(`有利方位（主看）：${dirsOf(mainAn.fav, mainKey() === "flip" ? DIRS_FLIP : DIRS_STD)}`, `Helpful directions (main): ${dirsOf(mainAn.fav, mainKey() === "flip" ? DIRS_FLIP : DIRS_STD)}`)}${mr ? ` · ${T("人宅配合", "fit")} <b>${signed(mr.totalPts)}</b>${or ? `${T(`（${methodName(otherKey())} `, ` (${methodName(otherKey()).toLowerCase()} `)}${signed(or.totalPts)}${T("）", ")")}` : ""}` : ""}</div>
      <div style="margin-top:6px"><a href="mingli.html?m=${m.memberIdx}">${T("看这个人的命理和运势 →", "This person's birth chart & outlook →")}</a>${$("bRemember").checked ? "" : `<span class="hint">${T("（先勾选上面的“在这台设备上记住”，命理页才能带过去）", " (tick 'Remember on this device' above so the Birth chart page gets these details)")}</span>`}</div>
    </div>`;
  }).join("");

  // 成员切换标签（超过 1 人时显示）
  const tabsHtml = family.list.length > 1
    ? `<div class="mtabs" role="tablist" aria-label="${esc(T("选择查看哪位家人的详细排盘", "Choose family member chart"))}">${family.list.map((m, idx) =>
        `<button type="button" role="tab" data-member-tab="${idx}" aria-selected="${idx === activeMemberIdx}">${esc(m.name)}${m.zwStd ? "" : T("（三柱）", " (3p)")}</button>`).join("")}</div>`
    : "";

  // 当前选中成员的详细排盘（八字四柱 + 五行条 + 紫微十二宫盘 + 人宅配合细项）
  const bz = family.list[activeMemberIdx];
  const P = bz.pillars, dm = P.day.stem;
  const cols = [["year", T("年柱", "Year")], ["month", T("月柱", "Month")], ["day", T("日柱", "Day")], ["hour", T("时柱", "Hour")]];
  const tenOf = (key, p) => key === "day" ? `<span class="dm">${T("日主", "Day Master")}</span>` : esc(CAL.tenName(CAL.tenGod(dm, p.stem)));
  const pillarTable = (pp, flipMonth) => `<div class="tablewrap"><table class="pillars"><tr><th></th>${cols.map(c => `<td class="ten">${c[1]}${flipMonth && c[0] === "month" ? T("（对调）", " (flipped)") : ""}</td>`).join("")}</tr>
      <tr><th>${T("十神", "Ten gods")}</th>${cols.map(([k]) => `<td class="ten">${pp[k] ? tenOf(k, pp[k]) : "—"}</td>`).join("")}</tr>
      <tr><th>${T("干支", "Pillar")}</th>${cols.map(([k]) => `<td class="gz${k === "day" ? " dm" : ""}">${pp[k] ? esc(pp[k].name) + (en ? `<div class="hid">${CAL.STEMS_PY[pp[k].stem]}-${CAL.BRANCHES_PY[pp[k].branch]}</div>` : "") : "?"}</td>`).join("")}</tr>
      <tr><th>${T("五行", "Elements")}</th>${cols.map(([k]) => `<td class="hid">${pp[k] ? esc(CAL.elName(CAL.stemEl(pp[k].stem)) + " " + CAL.elName(CAL.BRANCH_EL[pp[k].branch])) : ""}</td>`).join("")}</tr>
      <tr><th>${T("藏干", "Hidden stems")}</th>${cols.map(([k]) => `<td class="hid">${pp[k] ? CAL.HIDDEN[pp[k].branch].map(s => esc(CAL.STEMS[s]) + " " + `<span style="font-size:10.5px">${esc(CAL.tenName(CAL.tenGod(dm, s)))}</span>`).join("<br>") : ""}</td>`).join("")}</tr>
    </table></div>`;
  const bars = a => {
    const max = Math.max(...a.score);
    return `<div class="bars">${a.score.map((v, e) => `<div class="bar"><span>${esc(CAL.elName(e))}</span><div class="track"><i style="width:${(v / max * 100).toFixed(1)}%"></i></div>
      <span class="val">${r1(v)}${a.fav.includes(e) ? `<span class="tag fav">${T("喜", "fav.")}</span>` : a.avoid.includes(e) ? `<span class="tag avoid">${T("忌", "avoid")}</span>` : ""}</span></div>`).join("")}</div>`;
  };
  // flipA：勾了「对调栏也对调家人月令」时南北对调那一栏用的八字（月柱对调）；没勾或一样时就是 a
  const analysis = (a, title, flipA = a) => {
    const fa = flipA || a, favDiff = fa !== a && [...fa.fav].sort().join() !== [...a.fav].sort().join();
    const flipLbl = fa === a ? T("南北对调", "flipped")
      : favDiff ? T(`南北对调（月令也对调，喜${fa.fav.map(CAL.elName).join("、")}）`, `flipped (month flipped too, fav. ${fa.fav.map(CAL.elName).join(", ")})`)
      : T("南北对调（月令也对调）", "flipped (month flipped too)");
    return `<div><div class="group-h">${title}</div>
      <p style="margin:4px 0 8px;font-size:14px">${T(`日主 <b>${CAL.STEMS[a.dm]}${CAL.elName(a.dmEl)}</b>，${strength(a)}（同我、生我的力量占 ${Math.round(a.share * 100)}%${a.deLing ? "，得令" : "，不得令"}），生在${a.season === "tropical" ? "热带（无冬夏）" : SEASON[a.season] + "季"}。`,
        `Day Master <b>${CAL.STEMS_PY[a.dm]} ${CAL.STEMS[a.dm]} (${CAL.elName(a.dmEl)})</b>, ${strength(a)} (support ${Math.round(a.share * 100)}%${a.deLing ? ", in season" : ", out of season"}), born in ${SEASON[a.season]}.`)}</p>
      ${bars(a)}
      <p style="margin:10px 0 0;font-size:14px">${T(`喜用神：<b>${a.fav.map(CAL.elName).join("、")}</b>${a.fav2.length ? "（次喜 " + a.fav2.map(CAL.elName).join("、") + "）" : ""}；忌：${a.avoid.map(CAL.elName).join("、")}`,
        `Favourable: <b>${a.fav.map(CAL.elName).join(", ")}</b>${a.fav2.length ? " (then " + a.fav2.map(CAL.elName).join(", ") + ")" : ""}; avoid: ${a.avoid.map(CAL.elName).join(", ")}`)}
      ${a.tiaohou != null ? `<br>${T(`调候：${a.localSeason ? "按出生地当地的季节，" : ""}生在${SEASON[a.season]}季，${a.localSeason ? "天气" : "八字"}偏${a.season === "winter" ? "寒" : "热"}，需要${CAL.elName(a.tiaohou)}${a.tiaohouConflict ? "（和喜用神有冲突，两者兼顾）" : ""}`, `Climate balance: ${a.localSeason ? "by the local season, " : ""}born in ${SEASON[a.season]}, ${a.localSeason ? "the weather was" : "the chart runs"} ${a.season === "winter" ? "cold" : "hot"} and needs ${CAL.elName(a.tiaohou)}${a.tiaohouConflict ? " (conflicts with the favourable elements — balance both)" : ""}`)}` : ""}</p>
      <p class="hint" style="margin-top:6px">${T(`八字有利方位：不对调 ${dirsOf(a.fav, DIRS_STD)}；${flipLbl} ${dirsOf(fa.fav, DIRS_FLIP)}`, `BaZi helpful directions: standard ${dirsOf(a.fav, DIRS_STD)}; ${flipLbl} ${dirsOf(fa.fav, DIRS_FLIP)}`)}</p></div>`;
  };

  const born = bz.input;
  const solar = bz.solarNote ? T(`真太阳时 ${new Date(bz.solarMs).toISOString().slice(11, 16)}（比钟表时间${bz.solarNote.diffMin >= 0 ? "快" : "慢"} ${Math.abs(bz.solarNote.diffMin)} 分钟）`,
                                 `true solar time ${new Date(bz.solarMs).toISOString().slice(11, 16)} (${Math.abs(bz.solarNote.diffMin)} min ${bz.solarNote.diffMin >= 0 ? "ahead of" : "behind"} the clock)`) : "";
  const lunar = CAL.lunarText(bz.zwLunar || bz.lunar);
  const near = (bz.nearTerm != null ? `<p class="error" style="font-size:13px;margin-top:6px">${T(`出生时间离节气交接只有约 ${bz.nearTerm} 分钟，月柱（或年柱）可能不同，请核对出生时间。`, `The birth time is only about ${bz.nearTerm} minutes from a solar-term change, so the month (or year) pillar may differ — check the birth time.`)}</p>` : "")
    + (bz.hourEdge ? `<p class="error" style="font-size:13px;margin-top:6px">${bz.hourEdge.src === "city" && bz.hourEdge.spreadMin
        ? T(`真太阳时离时辰交界只有约 ${bz.hourEdge.dist} 分钟，而这个城市各区县经度最多相差约 ${bz.hourEdge.spreadMin} 分钟——请在第 3 步选到出生的区县（或填精确经度），时柱可能会变。`,
            `True solar time is only about ${bz.hourEdge.dist} min from an hour-pillar boundary, and districts in this city differ by up to ${bz.hourEdge.spreadMin} min — pick the birth district (or enter the exact longitude) in step 3; the hour pillar may change.`)
        : T(`真太阳时离时辰交界只有约 ${bz.hourEdge.dist} 分钟：出生证明上的时间若有几分钟误差，时柱就可能是相邻的那一个，请核对。`,
            `True solar time is only about ${bz.hourEdge.dist} min from an hour-pillar boundary: a few minutes' error in the recorded time could give the neighbouring hour pillar — please double-check.`)}</p>` : "");
  const lngTxt = bz.lng != null ? T(`（经度 ${Math.abs(bz.lng).toFixed(2)}°${bz.lng >= 0 ? "E" : "W"}）`, ` (lng ${Math.abs(bz.lng).toFixed(2)}°${bz.lng >= 0 ? "E" : "W"})`) : "";
  const memberDetailNotes = (mMethod, title) => {
    const r = mMethod.familyResults && mMethod.familyResults[activeMemberIdx];
    const notes = r ? r.notes : [];
    return `<div><div class="group-h">${title}${r ? `<small>${T("合计", "total")} ${signed(r.totalPts)}</small>` : ""}</div><div class="items">${notes.map(n => `<div class="it">${lvIcon(n.level)}<div>${esc(n.text)} <span class="pts">${signed(n.pts)}</span></div></div>`).join("")}</div></div>`;
  };

  box.innerHTML = `<h2>${T("八字 + 紫微斗数", "BaZi & Zi Wei Dou Shu")}</h2>
    ${warnHtml}
    <div class="fam-grid">${famCards}</div>
    ${tabsHtml}
    <h3 style="margin-top:14px">${esc(bz.name)} · ${T("八字四柱与五行", "Four Pillars (BaZi) & Five Elements")}</h3>
    <p class="hint">${T(`${born.date}${born.noTime ? "（时辰不详，只排三柱）" : " " + born.time}，${bz.placeName}${lngTxt}；农历${(bz.zwLunar || bz.lunar).year}年${lunar}，属${CAL.zodiac(P.year.branch)}${solar ? "；" + solar : ""}。出生在${bz.prevJie.name}之后、${bz.nextJie.name}之前。`,
      `${born.date}${born.noTime ? " (hour unknown — three pillars only)" : " " + born.time}, ${bz.placeName}${lngTxt}; lunar year ${(bz.zwLunar || bz.lunar).year}, ${lunar}, ${CAL.zodiac(P.year.branch)}${solar ? "; " + solar : ""}. Born after ${bz.prevJie.name} and before ${bz.nextJie.name}.`)}</p>
    ${near}
    <div style="margin-top:10px">${pillarTable(P, bz.sh === "flip")}</div>
    <div class="lists2" style="margin-top:12px">${analysis(bz.std, T("五行和喜用神", "Elements and favourable elements"), st.useChartFlip && bz.flip && bz.flip !== bz.std && bz.sh !== "flip" ? bz.flip : bz.std)}
      ${bz.south ? southCompare(bz) : `<div class="note-box">${T("此人在北半球出生，八字和紫微不用考虑南半球的算法；下面“南北对调”一栏只把房子的方位对调。", "Born in the northern hemisphere, so the birth chart needs no southern-hemisphere method; the flipped column below only flips the home's directions.")}</div>`}</div>
    <h3>${esc(bz.name)} · ${T("紫微斗数命盘与阳宅合参", "Zi Wei Dou Shu Chart & Home Sectors")}</h3>
    ${renderZiweiBoard(bz.zwStd, bz)}
    <h3>${esc(bz.name)} · ${T("人宅配合（八字 + 紫微）", "How the home fits (BaZi + Zi Wei)")}</h3>
    <div class="lists2">${memberDetailNotes(S, T("不对调", "Standard") + roleTag("std"))}${memberDetailNotes(F, T("南北对调", "Flipped") + roleTag("flip"))}</div>
    <p class="hint" style="margin-top:10px">${T("注：八字按节气“立春”换年、按十二节气换月；紫微斗数按农历正月初一换年、按农历月排盘（闰月十五日及以前作本月，十六日起作下月）。不同流派在喜用神、四化（如戊庚壬年）和闰月上取法略有差异，仅供置业与分房参考。",
      "Note: BaZi changes year at Lichun (~4 Feb) and months by solar terms; Zi Wei Dou Shu changes year at Lunar New Year and uses lunar months (leap months split on the 15th). Schools vary slightly on favourable elements and certain transformations — treat as a practical reference.")}</p>`;

  box.onclick = e => {
    const tab = e.target.closest("[data-member-tab]");
    if (!tab) return;
    activeMemberIdx = Number(tab.dataset.memberTab) || 0;
    renderBazi(ev, family);
  };
}

function hexSvg(lines, moving) {
  const W = 54, lh = 6, gap = 4.6, H = 6 * lh + 5 * gap;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">`;
  for (let i = 0; i < 6; i++) {
    const y = H - (i + 1) * lh - i * gap, c = moving === i + 1 ? "var(--c-red)" : "var(--ink-2)";
    s += lines[i] ? `<rect x="0" y="${y}" width="${W}" height="${lh}" rx="1.5" style="fill:${c}"/>`
                  : `<rect x="0" y="${y}" width="${W * 0.42}" height="${lh}" rx="1.5" style="fill:${c}"/><rect x="${W * 0.58}" y="${y}" width="${W * 0.42}" height="${lh}" rx="1.5" style="fill:${c}"/>`;
  }
  return s + "</svg>";
}
function renderMeihua(ev, mh) {
  const box = $("rMeihua");
  if (mh.error) { box.innerHTML = `<h2>${T("梅花易数", "Meihua")}</h2><p class="error">${esc(mh.error)}</p>`; return; }
  const tri = k => FS.tName(k) + par(FS.elName(FS.TRIGRAMS[k].el));
  const hx = (h, label, mv) => `<div class="hex"><div class="k">${label}</div>${hexSvg(h.lines, mv)}<div class="nm">${esc(h.label)}</div><div class="gs">${esc(T(h.gist, h.gist_en))}</div></div>`;
  const how = mh.how === "number" ? T(`门牌号 ${mh.raw} + ${CAL.BRANCHES[mh.hb]}时`, `house number ${mh.raw} + the ${CAL.BRANCHES_PY[mh.hb]} hour`)
    : T(`${mh.when.getFullYear()} 年 ${mh.when.getMonth() + 1} 月 ${mh.when.getDate()} 日 ${CAL.BRANCHES[mh.hb]}时（农历${CAL.lunarText(mh.lunar)}）`,
        `${mh.when.toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })} (${CAL.lunarText(mh.lunar)}, ${CAL.BRANCHES_PY[mh.hb]} hour)`);
  const V = { good: T("吉", "good"), fair: T("中平", "fair"), mixed: T("有阻滞", "mixed"), bad: T("凶", "poor") };
  const VL = { good: "good", fair: "info", mixed: "warn", bad: "bad" };
  const bridge = key => {
    const m = ev.methods[key];
    const rows = m.mhItems.map(x => {
      const i = ev.form.items.find(y => y.id === x.id);
      return `<div class="it">${lvIcon(x.pts > 0 ? "good" : x.pts < 0 ? (x.pts <= -2 ? "bad" : "warn") : "info")}<div><b>${esc(i ? i.title : x.id)}</b>
        <div class="d">${T(`在${tri(x.tri)}方`, `in the ${tri(x.tri)} direction`)}${T("：", ": ")}${esc(x.rel.text)}${x.sha ? T(x.pts > 0 ? "——煞气减轻" : x.pts < 0 ? "——煞气更重" : "", x.pts > 0 ? " — the harm is eased" : x.pts < 0 ? " — the harm is stronger" : "") : ""} <span class="pts">${signed(x.pts)}</span></div></div></div>`;
    }).join("");
    return `<div><div class="group-h">${key === "std" ? T("不对调", "Standard") : T("南北对调", "Flipped")}<small>${T(`宅卦 ${tri(m.zhai)} 为体`, `home trigram ${tri(m.zhai)} as self`)}</small></div>
      <div class="items">${rows || `<div class="none">${T("附近没有需要看的东西", "Nothing nearby to read")}</div>`}</div></div>`;
  };
  box.innerHTML = `<h2>${T("梅花易数", "Meihua (Plum Blossom)")}</h2>
    <p class="hint">${T("起卦：", "Cast from: ")}${esc(how)} · ${T(`上卦数 ${mh.nums[0]}、下卦数 ${mh.nums[1]}、动爻 ${mh.moving}`, `upper ${mh.nums[0]}, lower ${mh.nums[1]}, moving line ${mh.moving}`)}</p>
    <div class="hexes">${hx(mh.ben, T("本卦（现在）", "Main (now)"), mh.moving)}${hx(mh.hu, T("互卦（过程）", "Nuclear (process)"))}${hx(mh.bian, T("变卦（结果）", "Changed (outcome)"))}</div>
    <div class="items" style="margin-top:10px">
      <div class="it">${lvIcon(mh.main.score > 0 ? "good" : mh.main.score < -1 ? "bad" : "warn")}<div><b>${T("体用", "Self and other")}</b>${T("：", ": ")}${T(`体卦 ${tri(mh.ti)}，用卦 ${tri(mh.yong)}`, `self ${tri(mh.ti)}, other ${tri(mh.yong)}`)} → ${esc(mh.main.text)}</div></div>
      <div class="it">${lvIcon(mh.hu_rel[0].score + mh.hu_rel[1].score >= 0 ? "info" : "warn")}<div><b>${T("过程（互卦）", "Process (nuclear)")}</b>${T("：", ": ")}${esc(mh.hu_rel[0].text)}${T("；", "; ")}${esc(mh.hu_rel[1].text)}</div></div>
      <div class="it">${lvIcon(mh.end.score > 0 ? "good" : mh.end.score < -1 ? "bad" : mh.end.score < 0 ? "warn" : "info")}<div><b>${T("结果（变卦）", "Outcome (changed)")}</b>${T("：", ": ")}${T(`变出 ${tri(mh.bianYong)}`, `becomes ${tri(mh.bianYong)}`)} → ${esc(mh.end.text)}</div></div>
      <div class="it">${lvIcon(VL[mh.verdict])}<div><b>${T("总的来看", "Overall")}${T("：", ": ")}${V[mh.verdict]}</b></div></div>
    </div>
    <h3>${T("梅花 × 峦头：周边东西对房子是生还是克", "Meihua × landforms: does each nearby feature support or control the home?")}</h3>
    <p class="hint">${T("以房子坐山的卦（宅卦）为体，周边每样东西所在方位的后天八卦为用，看体用生克。这是本页把梅花和峦头结合的做法。", "The home's sitting trigram is the self; the trigram of the direction where each feature sits is the other. This is this page's way of combining Meihua with the landforms.")}</p>
    <div class="lists2" style="margin-top:6px">${bridge("std")}${bridge("flip")}</div>`;
}

function renderRooms(ev, family) {
  const S = ev.methods.std, F = ev.methods.flip, per = ev.nowPeriod;   // 星的好坏按现在的元运看
  const people = family && family.peopleForEval && family.peopleForEval.length ? family.peopleForEval : null;
  // 每个方位一张小卡片：上一行不对调、下一行南北对调（手机上也不挤），加全家分房与书桌标签
  const line = (m, i, k) => {
    const isFlip = k === "flip";
    const d = m.view.dirs[i], a = FS.roomAdvice(d, per, null, people, i, isFlip);
    const uses = a.uses.length ? a.uses.join(en ? ", " : "、") : T("一般", "ordinary");
    const extra = [];
    if (a.combo) extra.push(a.combo.text);
    // 五黄组合的说明里已经有"宜静，忌动土"时不再重复
    if (a.quiet && !extra.some(x => /宜静|keep quiet/i.test(x))) extra.push(T("宜静，忌动土", "keep quiet, avoid renovating"));
    if (people && people.length === 1) {
      if (a.personal > 0.2) extra.push(T("合你的八字/紫微", "suits your BaZi/Zi Wei"));
      if (a.personal < -0.2) extra.push(T("偏冲你的忌方", "less suited to your chart"));
    }
    const tags = [];
    if (people) {
      if (a.forWho.sleep.length) tags.push(`<span class="wtag sleep">${T("宜住：", "Sleep: ")}${esc(a.forWho.sleep.join(en ? ", " : "、"))}</span>`);
      if (a.forWho.study.length) tags.push(`<span class="wtag study">${T("利读书/书桌：", "Study/desk: ")}${esc(a.forWho.study.join(en ? ", " : "、"))}</span>`);
      if (a.forWho.avoid.length) tags.push(`<span class="wtag avoid">${T("少久睡：", "Avoid bedroom: ")}${esc(a.forWho.avoid.join(en ? ", " : "、"))}</span>`);
    }
    return `<div class="rm-line"><span class="rm-k">${k === "std" ? T("不对调", "Standard") : T("对调", "Flipped")}</span>
      <span><b class="s-${a.ms}">${d.mtn}</b>-<b class="s-${a.fs}">${d.fac}</b> <span class="pts">${T("年", "yr")} ${d.annual}</span> → <b>${esc(uses)}</b>
      ${extra.length ? `<span class="rm-x">${esc(extra.join(en ? "; " : "；"))}</span>` : ""}
      ${tags.length ? `<span class="who-tags">${tags.join("")}</span>` : ""}</span></div>`;
  };
  const cards = [];
  for (let i = 0; i < 8; i++) {
    const sa = FS.roomAdvice(S.view.dirs[i], per, null, people, i, false), fa = FS.roomAdvice(F.view.dirs[i], per, null, people, i, true);
    // 两派"一致"按建议的用法比（有一样相同就算一致），不按分数正负比：以前一边说放厕所、一边说做客厅，也会显示"一致"
    const agree = (!sa.uses.length && !fa.uses.length) || sa.uses.some(u => fa.uses.includes(u));
    const where = S.view.dirs[i].isFace ? T("前面（向）", "front") : S.view.dirs[i].isSit ? T("后面（坐）", "back") : "";
    cards.push(`<div class="rm"><div class="rm-h"><b>${esc(FS.dirName(i))}</b>${where ? `<span class="pts">${where}</span>` : ""}
        <span class="${agree ? "same" : "diff"}" style="margin-left:auto">${agree ? "✓ " + T("用法一致", "same use") : "≠ " + T("用法不同", "different use")}</span></div>
      ${line(S, i, "std")}${line(F, i, "flip")}</div>`);
  }
  $("rRooms").innerHTML = `<h2>${T("各方位适合做什么（含全家分房建议）", "What each direction suits (with family room guide)")}</h2>
    <p class="hint">${T("方位站在屋顶中心往外看（实际的罗盘八方）。山星好的宜卧室、书房（静）；向星好的宜大门、客厅、办公（动）；两颗星都差的放厕所、储物。填了家人出生资料后，会结合每人的八字喜用神 + 紫微命宫/田宅宫/文昌位标出适合谁住、谁放书桌。",
      "Directions are measured outward from the centre of the roof. A good mountain star suits bedrooms and studies (quiet); a good facing star suits the front door, living room and office (active); where both are weak, put toilets and storage. With family birth details entered, tags show which room/study suits each member based on BaZi + Zi Wei.")}</p>
    <div class="rooms">${cards.join("")}</div>`;
}

// ============================================================
//  ⑤ 大太极罗盘交互 & 反向 AI 选房（区 → 街道 → 具体门牌号）
// ============================================================
let revState = { stage1: null, stage2: null, stage3: null, activeSubIdx: -1, activeStIdx: -1 };

function syncRevCenterHint() {
  const sel = $("revCity"), hint = $("revCenterHint");
  if (!sel || !hint) return;
  if (sel.value === "luopan") {
    ensureLuoCenter();
    const s = stateOf(st.luoLat, st.luoLng);
    hint.textContent = T(`当前用地图罗盘圆心：${st.luoLabel || "自定义点"}（${st.luoLat.toFixed(4)}, ${st.luoLng.toFixed(4)} · ${s}）`,
                         `Using map compass centre: ${st.luoLabel || "Custom"} (${st.luoLat.toFixed(4)}, ${st.luoLng.toFixed(4)} · ${s})`);
  } else {
    const c = REV.CITY_CENTERS.find(x => x.id === sel.value) || REV.CITY_CENTERS[0];
    hint.textContent = T(`立极坐标：${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}（可在第 1 步点“显示罗盘”查看全城方位线）`,
                         `Origin: ${c.lat.toFixed(4)}, ${c.lng.toFixed(4)} (click 'Show compass' in step 1 to view on map)`);
  }
}

function setupLuopanUI() {
  $("luoToggleBtn").addEventListener("click", () => {
    st.luoOn = !st.luoOn;
    if (st.luoOn) ensureLuoCenter();
    save();
    drawMapLuopan();
  });
  document.querySelectorAll("[data-luo-city]").forEach(btn => {
    btn.addEventListener("click", () => {
      const c = REV.CITY_CENTERS.find(x => x.id === btn.dataset.luoCity);
      if (!c) return;
      setLuoOrigin(c.lat, c.lng, T(c.shortZh, c.shortEn), 12, c.id);
      if ($("revCity")) { $("revCity").value = c.id; syncRevCenterHint(); }
    });
  });
  $("luoToMapBtn").addEventListener("click", () => {
    const c = map.getCenter();
    setLuoOrigin(c.lat, c.lng, T("当前画面中心", "Map centre"), null);
  });
  $("luoToHouseBtn").addEventListener("click", () => {
    if (st.lat == null) { showLotTip(T("请先搜索地址或在地图上点选一套房子", "Pick or search a house on the map first")); return; }
    setLuoOrigin(st.lat, st.lng, houseName(), Math.max(map.getZoom(), 17));
  });
  onSeg($("luoNorth"), v => { st.luoNorth = v; save(); drawMapLuopan(); });
  onSeg($("luoLines"), v => { st.luoLines = v; save(); drawMapLuopan(); });
  $("luoSize").addEventListener("input", e => { st.luoSize = Number(e.target.value) || 320; drawMapLuopan(); });
  $("luoSize").addEventListener("change", () => save());
  $("luoAlpha").addEventListener("input", e => { st.luoAlpha = Number(e.target.value); drawMapLuopan(); });
  $("luoAlpha").addEventListener("change", () => save());
}

function domainSuburbUrl(sub) {
  const slug = String(sub.n || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `https://www.domain.com.au/sale/${slug}-${String(sub.state || "").toLowerCase()}-${sub.p}/`;
}

function resolveRevOrigin() {
  const val = $("revCity").value;
  if (val === "luopan") {
    ensureLuoCenter();
    const s = stateOf(st.luoLat, st.luoLng);
    return { state: s, lat: st.luoLat, lng: st.luoLng, label: st.luoLabel || T("地图罗盘中心", "Compass centre") };
  }
  const c = REV.CITY_CENTERS.find(x => x.id === val) || REV.CITY_CENTERS[0];
  return { state: c.state, lat: c.lat, lng: c.lng, label: T(c.shortZh, c.shortEn) };
}

async function runReverseStage1(scrollToIt) {
  const status = $("revStatus");
  status.textContent = T("正在加载区域库并计算全家八字紫微方位……", "Loading suburbs and matching your family's charts…");
  $("revGoBtn").disabled = true;
  try {
    const idx = await window.GEPAddr.loadSuburbIndex();
    const family = computeFamily();
    const orig = resolveRevOrigin();
    const maxDistKm = Number($("revRadius").value) || 0;
    const period = Number($("revPeriod").value) || FS.nowPeriod();
    const res = REV.rankSuburbs({
      suburbs: idx.all, state: orig.state, centerLat: orig.lat, centerLng: orig.lng,
      maxDistKm, people: family.peopleForEval, period, main: mainKey(), familyWeight: st.familyWeight
    });
    revState = { stage1: { ...res, family, orig, period }, stage2: null, stage3: null, activeSubIdx: -1, activeStIdx: -1 };
    $("revStage2Box").hidden = true;
    $("revStage3Box").hidden = true;
    renderReverseProfile();
    renderReverseStage1();
    status.textContent = T(`已扫描 ${res.list.length} 个区（毫秒级完成）。点下面任意区的「深挖好街与门牌」继续精确到街道和几号。`,
                           `Scanned ${res.list.length} suburbs. Click 'Scan streets & numbers' on any suburb below to narrow down to streets and house numbers.`);
    if (scrollToIt) $("cardReverse").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    status.innerHTML = `<span class="error">${esc(e.message || T("计算失败", "Failed"))}</span>`;
  } finally {
    $("revGoBtn").disabled = false;
  }
}

function renderReverseProfile() {
  const s1 = revState.stage1;
  if (!s1) return;
  const p = s1.profile, fam = s1.family;
  const box = $("revProfileBox");
  box.hidden = false;

  const whoNote = fam.list.length
    ? T(`当前按全家 <b>${fam.list.length} 人（${fam.list.map(x => esc(x.name)).join("、")}）</b>的八字喜用神 + 紫微斗数合参`,
        `Matched for <b>${fam.list.length} family member(s) (${fam.list.map(x => esc(x.name)).join(", ")})</b> using BaZi + Zi Wei`)
    : `<span class="error">${T("提示：第 3 步还未填写完整的出生资料，下面先按元运通用吉方演示；填好第 3 步出生资料后再点一次「按八字开始反向找区」，就会定制出专属于你们全家的结果！",
                               "Tip: Step 3 has no complete birth details yet, so general period sectors are shown. Fill in step 3 above and click 'Find best suburbs' again for personalised family results!")}</span>`;

  const topSecs = p.rankedSectors.slice(0, 3).map(s =>
    `<b>${esc(s.dirName + par(`${s.trigramName} · ${s.elName}${T("，", ", ")}${s.score}${T("分", "")}`))}</b>`
  ).join(en ? ", " : "、");
  const topOris = p.bestOrientations.slice(0, 4).map(o =>
    `<span><b>${esc(o.shortLabel)}</b>${T("（", " (")}${T(`朝${FS.dirName(o.faceDir)}`, `face ${FS.dirName(o.faceDir)}`)}${o.isWsw ? ` · <span style="color:var(--good)">${T("旺山旺向", "prosperous")}</span>` : ""}${T("）", ")")}</span>`
  ).join(en ? " · " : "；");
  const digits = p.goodDigits.join(T("、", ", "));

  box.innerHTML = `<div class="plain-box" style="margin-top:14px;margin-bottom:0">
    <h3>${T("全家选房画像（反向推算基准）", "Your Family Home-Hunting Blueprint")}</h3>
    <ul class="plain-list">
      <li>${whoNote}${T("。", ".")}</li>
      <li><b>${T(`相对「${esc(s1.orig.label)}」最旺你们的大方位`, `Best city sectors from ${esc(s1.orig.label)}`)}</b>${T("：", ": ")}${topSecs}${T("。", ".")}</li>
      <li><b>${s1.period === FS.nowPeriod() ? T(`选房优先看的房屋朝向（${FS.periodName(s1.period)}）`, `Best house orientations (${FS.periodName(s1.period)})`)
        : T(`选房优先看的房屋朝向（${FS.periodName(s1.period)}的旧房子，星的好坏按现在的${FS.periodName(FS.nowPeriod())}看）`, `Best house orientations (${FS.periodName(s1.period)} homes, stars judged by the current ${FS.periodName(FS.nowPeriod())})`)}</b>${T("：", ": ")}${topOris}${T("。", ".")}</li>
      <li>${(() => { const pm = p.main === "flip" ? "flip" : "std", po = pm === "flip" ? "std" : "flip";
        return T(`分数两种都算：${methodName(pm)}占 2/3、${methodName(po)}占 1/3${pm === "flip" ? "；方位和卦名仍按实际罗盘写" : ""}（点「开始分析」后，可以在结果总览里换以哪一种为主）。`,
                 `Both readings are scored: ${methodName(pm).toLowerCase()} 2/3, ${methodName(po).toLowerCase()} 1/3${pm === "flip" ? "; directions and trigrams are still named by the real compass" : ""} (after Analyse you can switch which leads in the summary).`); })()}</li>
      ${p.hasPeople && p.goodDigits.length ? `<li><b>${T("契合喜用神的门牌尾数（河图五行）", "Auspicious house-number last digits (Hetu)")}</b>${T("：", ": ")}<b>${esc(digits)}</b>${esc(par(T(`主旺${FS.elName(p.topEl)}气`, `supports ${FS.elName(p.topEl)}`)))}${T("。", ".")}</li>` : ""}
    </ul>
  </div>`;
}

function renderReverseStage1() {
  const s1 = revState.stage1;
  const box = $("revStage1Box");
  if (!s1) { box.hidden = true; return; }
  box.hidden = false;
  const top = s1.list.slice(0, 12);
  if (!top.length) {
    box.innerHTML = `<div class="rev-stage"><p class="none">${T("这个距离范围内没有找到区域，请把“距离范围”调大再试。", "No suburbs within this radius — widen the search radius above.")}</p></div>`;
    return;
  }
  const cards = top.map((it, idx) => {
    const why = it.reasons.length
      ? (s1.profile.main === "flip" && !it.isCenter ? esc(T("按南北对调看：", "Flipped reading:")) + "<br>" : "") + it.reasons.map(r => esc(r.text)).join("<br>")
      : esc(T(`合${FS.periodName(FS.nowPeriod())}吉方气场`, `Aligns with ${FS.periodName(FS.nowPeriod())} sector`));
    return `<div class="rev-card${revState.activeSubIdx === idx ? " active" : ""}">
      <div class="rev-top"><b>${idx + 1}. ${esc(it.name)} <small style="font-weight:500;color:var(--muted)">${esc(it.postcode)}</small></b>
        <span class="rev-score">${it.score}<small style="font-size:11.5px;font-weight:500;color:var(--muted)"> / 100</small></span></div>
      <div class="rev-meta">${esc(it.dirName)}${it.isCenter ? "" : ` · ${esc(it.trigramName)} · ${esc(it.mountainName)}${T("山", "")}`} · ${T(`距立极点 ${it.km} km`, `${it.km} km from origin`)} · ${T(`不对调 ${it.stdScore} / 对调 ${it.flipScore}`, `std ${it.stdScore} / flip ${it.flipScore}`)}</div>
      <div style="font-size:12.5px;color:var(--ink-2)">${why}</div>
      <div class="rev-actions">
        <button type="button" class="btn small primary" data-rev-sub-idx="${idx}">${T("② 深挖好街与门牌 →", "2. Scan streets & numbers →")}</button>
        <button type="button" class="btn small" data-rev-pan="${idx}">${T("在罗盘地图看", "Show on compass map")}</button>
        <a class="btn small" href="${esc(domainSuburbUrl(it.subEntry))}" target="_blank" rel="noopener">${T("在售房源 ↗", "Listings ↗")}</a>
      </div>
    </div>`;
  }).join("");

  box.innerHTML = `<div class="rev-stage">
    <h3>${T(`第 1 级 · 推荐居住区（前 ${top.length} 名，共扫描 ${s1.list.length} 个区）`, `Stage 1 · Top ${top.length} Matching Suburbs (out of ${s1.list.length})`)}</h3>
    <p class="hint">${T("说明：第 1 级只看各区在立极点的哪个方位（八个方向）合不合全家，同一方向的区分数相同、按离立极点的距离排先后，并不代表区本身的好坏。点任意区的「深挖好街与门牌」，系统会实时拉取该区的真实路网、水系与地形，找出朝向最好、避开路冲和嫌恶设施的住宅街与具体门牌号。",
                        "Note: stage 1 only scores which of the eight directions from the origin each suburb lies in, so suburbs in the same direction share a score and are ordered by distance — it says nothing about the suburb itself. Click 'Scan streets & numbers' on any suburb to fetch its real streets, waterways and terrain, and narrow down to specific streets and house numbers.")}</p>
    <div class="rev-grid">${cards}</div>
  </div>`;
}

async function runReverseStage2(subEntry, subIdx = -1) {
  const box2 = $("revStage2Box"), box3 = $("revStage3Box");
  revState.activeSubIdx = subIdx;
  revState.activeStIdx = -1;
  if (revState.stage1) renderReverseStage1();
  box2.hidden = false;
  box3.hidden = true;
  box2.innerHTML = `<div class="rev-stage"><p class="hint">${T(`正在实时拉取 ${esc(subEntry.n)} (${esc(subEntry.state)} ${esc(subEntry.p)}) 的街道走向、水系、坡度与周边设施，请稍候约 2–4 秒……`,
                                                                `Scanning streets, waterways, slope and nearby facilities in ${esc(subEntry.n)} (${esc(subEntry.state)} ${esc(subEntry.p)}) — about 2–4 s…`)}</p></div>`;
  box2.scrollIntoView({ behavior: "smooth", block: "nearest" });

  try {
    // 直接输入区名跳进第 2 级（subIdx < 0）时，按当前八字表单与元运重算全家画像，不沿用旧的 stage1 缓存
    const direct = subIdx < 0 || !revState.stage1;
    const family = direct ? computeFamily() : revState.stage1.family;
    const period = Number($("revPeriod").value) || (revState.stage1 && revState.stage1.period) || FS.nowPeriod();
    const profile = direct ? REV.buildFamilyProfile(family.peopleForEval, period, mainKey(), { familyWeight: st.familyWeight }) : revState.stage1.profile;
    if (direct) {
      const orig = resolveRevOrigin();
      revState.stage1 = { profile, family, orig, period, list: revState.stage1 ? revState.stage1.list : [] };
      renderReverseProfile();
    }
    const s2 = await REV.scanSuburbStreets({ subEntry, people: family.peopleForEval, period, profile });
    revState.stage2 = s2;
    renderReverseStage2();
    // 自动对排名第 1 的好街接着跑第 3 级“精确到几号”，一步到位呈现 区 + 街 + 具体几号！
    if (s2.streets.length) await runReverseStage3(0, false);
  } catch (e) {
    box2.innerHTML = `<div class="rev-stage"><p class="error">${esc(e.message || T("读取该区路网数据失败，请稍后再试", "Could not load street data for this suburb — please try again"))}</p></div>`;
  }
}

function renderReverseStage2() {
  const s2 = revState.stage2, box = $("revStage2Box");
  if (!s2) return;
  const sub = s2.subEntry;
  const top = s2.streets.slice(0, 8);
  if (!top.length) {
    box.innerHTML = `<div class="rev-stage"><h3>${esc(sub.n)}</h3><p class="none">${T("该区域内未检出足够的住宅内街数据。", "Not enough mapped residential streets found in this suburb.")}</p></div>`;
    return;
  }
  const cards = top.map((stItem, idx) => {
    const prosHtml = stItem.pros.map(p => `<div style="color:var(--good)">✓ ${esc(p)}</div>`).join("");
    const warnHtml = stItem.cautions.map(w => `<div style="color:var(--warn)">! ${esc(w)}</div>`).join("");
    return `<div class="rev-card${revState.activeStIdx === idx ? " active" : ""}">
      <div class="rev-top"><b>${idx + 1}. ${esc(stItem.name)}</b>
        <span class="rev-score">${stItem.score}<small style="font-size:11.5px;font-weight:500;color:var(--muted)"> / 100</small></span></div>
      <div class="rev-meta">${stItem.partOutside
        ? T(`区内长约 ${stItem.lengthM} m（这条街另一部分在邻区，不算）`, `~${stItem.lengthM} m inside the suburb (the rest is in a neighbouring suburb)`)
        : T(`全长约 ${stItem.lengthM} m`, `Length ~${stItem.lengthM} m`)} · ${T(`道路走向 ${stItem.roadAxisTrue}°`, `axis ${stItem.roadAxisTrue}°`)}${stItem.oneSide ? ` · <b>${T("本区门牌（几乎）都在街的一侧，只按这一侧评", "(almost) all addresses here are on one side — rated on that side")}</b>` : stItem.sideDiff >= 8 ? ` · <b>${T("单双号两侧吉凶差大", "180° sides differ strongly")}</b>` : ""}</div>
      <div style="font-size:12.5px">${prosHtml}${warnHtml}</div>
      <div class="rev-actions">
        <button type="button" class="btn small primary" data-rev-st-idx="${idx}">${T("③ 查这条街推荐几号 →", "3. Check house numbers →")}</button>
      </div>
    </div>`;
  }).join("");

  box.innerHTML = `<div class="rev-stage">
    <h3>${T(`第 2 级 · ${esc(sub.n)} (${esc(sub.state)} ${esc(sub.p)}) 区内优选住宅街（共筛查 ${s2.streets.length} 条街）`,
            `Stage 2 · Top Residential Streets in ${esc(sub.n)} (${s2.streets.length} streets analysed)`)}</h3>
    <p class="hint">${T("已按街道两侧房屋天然坐向（旺山旺向 + 全家喜用）、安静度、水景吉位，以及避开主干道/铁路/变电站/医院墓地排序。",
                        "Ranked by natural house orientations (prosperous charts + family elements), street quietness, water alignment, and distance from main roads, rail and negative facilities.")}
      ${s2.byBoundary && s2.addrAllChecked
        ? T(`只列这个区里的街：按州政府公开的区界，并对过州政府门牌地址库，下面每条街评的这一段旁边都有 ${esc(sub.n)} 的门牌${s2.excludedCount ? `（去掉了 ${s2.excludedCount} 条在邻区、或在这个区里没有门牌的街）` : ""}。`,
            `Only streets inside this suburb are listed: checked against the official state suburb boundary and the state address records — each street below has ${esc(sub.n)} addresses along the rated stretch${s2.excludedCount ? ` (${s2.excludedCount} ${s2.excludedCount === 1 ? "street" : "streets"} in neighbouring suburbs or without addresses here ${s2.excludedCount === 1 ? "was" : "were"} left out)` : ""}.`)
        : s2.byBoundary
        ? T(`只列这个区里的街：按州政府公开的区界切${s2.excludedCount ? `（去掉了 ${s2.excludedCount} 条在邻区、或在这个区里没有门牌的街）` : ""}；州政府门牌地址库这次没有及时回应，下面有的街没能再逐条核对门牌，第 3 级查不到时请稍后再点一次。`,
            `Only streets inside this suburb are listed, cut by the official state suburb boundary${s2.excludedCount ? ` (${s2.excludedCount} ${s2.excludedCount === 1 ? "street" : "streets"} in neighbouring suburbs or without addresses here ${s2.excludedCount === 1 ? "was" : "were"} left out)` : ""}. The state address service was slow this time, so some streets below could not be checked address by address — if stage 3 finds nothing, try again shortly.`)
        : T(`州政府区界这次没查到，已按门牌地址库只留在 ${esc(sub.n)} 有门牌的街${s2.excludedCount ? `（去掉了 ${s2.excludedCount} 条）` : ""}；街的长度可能含邻区的一段。`,
            `The state boundary service did not respond, so streets were kept only if the address records list them in ${esc(sub.n)}${s2.excludedCount ? ` (${s2.excludedCount} left out)` : ""}; lengths may include a stretch in a neighbouring suburb.`)}</p>
    <div class="rev-grid">${cards}</div>
  </div>`;
}

async function runReverseStage3(stIdx, scroll) {
  const s1 = revState.stage1, s2 = revState.stage2, box3 = $("revStage3Box");
  if (!s1 || !s2 || !s2.streets[stIdx]) return;
  revState.activeStIdx = stIdx;
  renderReverseStage2();
  const streetObj = s2.streets[stIdx];
  box3.hidden = false;
  box3.innerHTML = `<div class="rev-stage"><p class="hint">${T(`正在向 ${esc(s2.subEntry.state)} 州政府官方地籍地址库查询 ${esc(streetObj.name)} 的真实门牌号并逐号排查路冲与门牌卦象……`,
                                                                `Querying official ${esc(s2.subEntry.state)} government address records on ${esc(streetObj.name)} and checking road-rush & number hexagrams…`)}</p></div>`;
  if (scroll) box3.scrollIntoView({ behavior: "smooth", block: "nearest" });

  try {
    const s3 = await REV.scanStreetNumbers({
      subEntry: s2.subEntry, streetObj, suburbScan: s2,
      people: s1.family.peopleForEval, period: s1.period, profile: s1.profile
    });
    revState.stage3 = s3;
    renderReverseStage3();
  } catch (e) {
    box3.innerHTML = `<div class="rev-stage"><p class="error">${esc(e.message || T("查询门牌库失败", "Address database lookup failed"))}</p></div>`;
  }
}

function renderReverseStage3() {
  const s2 = revState.stage2, s3 = revState.stage3, box = $("revStage3Box");
  if (!s2 || !s3) return;
  const sub = s2.subEntry, stName = s3.street.name;
  if (s3.empty) {
    box.innerHTML = `<div class="rev-stage"><h3>${esc(stName)}, ${esc(sub.n)}</h3>
      <p class="none">${s3.otherCount
        ? T(`州政府地址库里这条街在 ${esc(sub.n)} 的 ${s3.otherCount} 个门牌都不在第 2 级评的这一段旁边（例如在车多的大路段、或是离路很远的大地块），没有可以推荐的门牌。你可在上方第 1 步直接搜索或在航拍图点选屋顶详测。`,
            `${s3.otherCount === 1 ? `The only ${esc(sub.n)} address on this street is` : `The ${s3.otherCount} ${esc(sub.n)} addresses on this street are all`} away from the stretch rated in stage 2 (for example on a busier main-road section, or large lots set far back), so there are no numbers to recommend. You can inspect roofs directly on the aerial map in step 1.`)
        : T("在州政府公开地址库中未查到这条街的独立门牌记录（可能是新建道路或路名缩写不同），你可在上方第 1 步直接搜索或在航拍图点选屋顶详测。",
            "No individual street numbers returned from the state address service for this street name — you can inspect roofs directly on the aerial map in step 1.")}</p></div>`;
    return;
  }

  const odd = s3.oddSummary, even = s3.evenSummary;
  let sideHtml = "";
  if (odd || even) {
    // 两侧都有门牌、分数又分得出高低时才标“优先看这一侧”；只有一侧时没什么可比的
    const both = !!(odd && even);
    const oddBetter = both && odd.avgScore > even.avgScore;
    const evenBetter = both && even.avgScore > odd.avgScore;
    const sideCard = (title, sum, better) => sum ? `<div class="side-box${better ? " better" : ""}">
      <b>${title}${better ? ` · <span style="color:var(--good)">${T("优先看这一侧", "Preferred side")}</span>` : ""}</b>
      <div style="margin-top:3px;color:var(--ink-2)">${T(`共 ${sum.count} 个门牌 · 平均 <b>${sum.avgScore}</b> 分`, `${sum.count} addresses · avg <b>${sum.avgScore}</b>/100`)}</div>
      <div class="hint">${T(`主要朝向：${sum.mainOri.label}`, `Main orientation: ${sum.mainOri.label}`)}</div>
    </div>` : "";
    sideHtml = `<div class="side-cmp">${sideCard(T("单号侧（1, 3, 5…）", "Odd numbers (1, 3, 5…)"), odd, oddBetter)}${sideCard(T("双号侧（2, 4, 6…）", "Even numbers (2, 4, 6…)"), even, evenBetter)}</div>`
      + (both ? "" : `<p class="hint">${odd ? T("地址库里这条街只查到单号一侧的门牌。", "The address records only list the odd side of this street.")
                                             : T("地址库里这条街只查到双号一侧的门牌。", "The address records only list the even side of this street.")}</p>`);
  }

  const list = s3.recommended.length ? s3.recommended : s3.allRanked.slice(0, 8);
  const numCards = list.map((n, i) => `<div class="rev-card">
    <div class="rev-top"><b>#${esc(n.num)} ${esc(stName)}</b>
      <span class="rev-score">${n.score}<small style="font-size:11.5px;font-weight:500;color:var(--muted)"> / 100</small></span></div>
    <div class="rev-meta">${esc(n.address)}</div>
    <div style="font-size:12.5px;color:var(--ink-2)">${n.notes.map(esc).join(" · ")}</div>
    <div class="rev-actions">
      <button type="button" class="btn small primary" data-rev-pick-num="${i}">${T("带入第 1 步看航拍与完整九宫 ↑", "Load into step 1 & analyse ↑")}</button>
    </div>
  </div>`).join("");

  const avoidHtml = s3.avoidList.length
    ? `<p class="hint" style="margin-top:10px;color:var(--warn)"><b>${T("同街需留意的门牌（检出疑似路冲/反弓或近距离嫌恶设施，实地看房请多核对）：", "Numbers on this street to inspect carefully (mapped road-rush, curve or nearby facility): ")}</b>${s3.avoidList.map(x => `#${esc(x.num)}（${esc(x.shaTitles.join(en ? ", " : "、"))}）`).join(en ? ", " : "；")}</p>`
    : `<p class="hint" style="margin-top:10px">${T("这条街已检出的门牌均未发现明显的丁字路口路冲。", "No obvious T-junction road-rush detected among the mapped numbers on this street.")}</p>`;

  box.innerHTML = `<div class="rev-stage">
    <h3>${T(`第 3 级 · ${esc(stName)}, ${esc(sub.n)} 推荐具体门牌号（共实测 ${s3.totalCount} 个官方门牌）`,
            `Stage 3 · Recommended House Numbers on ${esc(stName)}, ${esc(sub.n)} (${s3.totalCount} official addresses tested)`)}</h3>
    <p class="hint">${T("结合政府地籍坐标算出的门前真实朝向、单双号分侧、逐号路冲排查、门牌梅花卦象与河图尾数选出。注：若是后屋（Battle-axe）或单元房且大门朝车道开，带入第 1 步后微调红色箭头即可。",
                        "Scored using official address coordinates, street-side facing, per-lot road-rush checks, Meihua number hexagrams and Hetu digits. For rear/battle-axe units with side doors, load into step 1 and adjust the facing arrow.")}</p>
    ${s3.otherCount ? `<p class="hint">${T(`这条街在 ${esc(sub.n)} 另有 ${s3.otherCount} 个门牌在第 2 级没有评的路段上（例如车多的大路段），离上面评的这一段太远，没有一起评。`,
                                         `${s3.otherCount} more ${esc(sub.n)} ${s3.otherCount === 1 ? "address on this street lies" : "addresses on this street lie"} along a stretch stage 2 did not rate (for example a busier main-road section), so ${s3.otherCount === 1 ? "it is" : "they are"} not scored here.`)}</p>` : ""}
    ${sideHtml}
    <div class="rev-grid">${numCards}</div>
    ${avoidHtml}
  </div>`;
}

function setupReverse() {
  const sel = $("revCity");
  sel.innerHTML = REV.CITY_CENTERS.map(c => `<option value="${c.id}">${esc(T(c.zh, c.en))}</option>`).join("") +
    `<option value="luopan">${T("按第 1 步地图上「大太极罗盘」的当前圆心立极", "Use the 24-mountain compass centre on the map above")}</option>`;
  // 如果当前房子在别的州（如悉尼/墨尔本），默认自动切到对应州首府
  if (st.lat != null) {
    const s = stateOf(st.lat, st.lng);
    const hit = REV.CITY_CENTERS.find(c => c.state === s);
    if (hit) sel.value = hit.id;
  }
  syncRevCenterHint();
  sel.addEventListener("change", () => syncRevCenterHint());

  $("jumpReverseBtn").addEventListener("click", () => runReverseStage1(true));
  $("revGoBtn").addEventListener("click", () => runReverseStage1(false));

  const runDirectSuburb = async () => {
    const q = $("revDirectInput").value.trim();
    if (!q) { $("revStatus").textContent = T("请先输入想深挖的区名（英文，如 Willetton 或 Chatswood）", "Enter a suburb name first (e.g. Willetton or Chatswood)"); return; }
    const idx = await window.GEPAddr.loadSuburbIndex();
    const orig = resolveRevOrigin();
    const upper = q.toUpperCase();
    let matches = idx.byName.get(upper) || idx.all.filter(s => s.upper.includes(upper));
    if (!matches.length) { $("revStatus").innerHTML = `<span class="error">${T(`没找到名为 "${esc(q)}" 的澳洲区域，请核对英文拼写`, `No Australian suburb matching "${esc(q)}" — check spelling`)}</span>`; return; }
    // 优先同州，否则取第一个
    const chosen = matches.find(s => s.state === orig.state) || matches[0];
    $("revStatus").textContent = T(`已定位 ${chosen.n} (${chosen.state} ${chosen.p})，正在深挖街道与门牌……`, `Found ${chosen.n} (${chosen.state} ${chosen.p}) — scanning streets & numbers…`);
    await runReverseStage2(chosen, -1);
  };
  $("revDirectBtn").addEventListener("click", runDirectSuburb);
  $("revDirectInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); runDirectSuburb(); } });

  $("cardReverse").addEventListener("click", async e => {
    const subBtn = e.target.closest("[data-rev-sub-idx]");
    if (subBtn && revState.stage1) {
      const it = revState.stage1.list[Number(subBtn.dataset.revSubIdx)];
      if (it) await runReverseStage2(it.subEntry, Number(subBtn.dataset.revSubIdx));
      return;
    }
    const panBtn = e.target.closest("[data-rev-pan]");
    if (panBtn && revState.stage1) {
      const it = revState.stage1.list[Number(panBtn.dataset.revPan)];
      if (!it) return;
      const orig = revState.stage1.orig;
      setLuoOrigin(orig.lat, orig.lng, orig.label, null);
      if (map && window.L) {
        const bounds = L.latLngBounds([[orig.lat, orig.lng], [it.lat, it.lng]]);
        map.fitBounds(bounds, { maxZoom: 13, padding: [55, 55] });
      }
      $("map").scrollIntoView({ behavior: "smooth", block: "center" });
      showLotTip(T(`已在地图开启大太极罗盘（圆心：${orig.label}）—— ${it.name} 位于立极点的 ${it.dirName}（${it.mountainName}山，${it.km} km）`,
                   `Compass centred at ${orig.label} — ${it.name} lies to the ${it.dirName} (${it.mountainName}, ${it.km} km)`));
      return;
    }
    const stBtn = e.target.closest("[data-rev-st-idx]");
    if (stBtn) {
      await runReverseStage3(Number(stBtn.dataset.revStIdx), true);
      return;
    }
    const pickNum = e.target.closest("[data-rev-pick-num]");
    if (pickNum && revState.stage3) {
      const list = revState.stage3.recommended.length ? revState.stage3.recommended : revState.stage3.allRanked.slice(0, 8);
      const n = list[Number(pickNum.dataset.revPickNum)];
      if (!n) return;
      $("addrInput").value = n.address;
      // 同步元运对应的参考建成年份（若原年份为空）：暂填一个该运的年份，并在提示里说明，让用户改成实际年份
      let yearNote = "";
      if (!st.year && revState.stage1) {
        const p = revState.stage1.period;
        if (p === 8) st.year = "2012";
        else if (p === 7) st.year = "1996";
        if (st.year) yearNote = T(`建成年份没填，已按${FS.periodName(p)}暂填 ${st.year} 年，请在第 2 步改成实际年份。`,
                                  ` The build year was blank, so ${st.year} (${FS.periodName(p)}) was filled in for now — enter the real year in step 2.`);
      }
      setHouse({
        lat: n.lat, lng: n.lng, label: n.address, address: n.address,
        ring: n.ring || null, region: revState.stage2 ? revState.stage2.subEntry.state : null,
        lookupLot: !n.ring,
        tip: T(`已从反向选房带入 ${n.address}（预估朝向 ${n.faceTrue}°），正在做完整九宫详测……`, `Loaded ${n.address} (estimated facing ${n.faceTrue}°) — running full analysis…`) + yearNote
      });
      st.basemap = "aerial";
      seg($("basemap"), "aerial");
      map.setView([n.lat, n.lng], 19);
      showBasemap();
      setFacingTrue(n.faceTrue, false);
      $("map").scrollIntoView({ behavior: "smooth", block: "center" });
      await run(false);
    }
  });
}

// ============================================================
//  启动
// ============================================================
load();
initMap();
setupLuopanUI();
setupApartmentUI();
setupImport();
setupBirth();
setupMeihua();
setupReverse();
drawHouse();
drawMapLuopan();
updateFacingUI();
if (langSwap && langSwap.hadRun) run(false);
else if (openedFromHunt) {
  // 从找房页的「风水详情」进来：先查周边（需要时自动估计朝向），然后直接出结果
  map.setView([st.lat, st.lng], 18.5);
  if (st.ring) map.fitBounds(L.polygon(st.ring.map(p => [p[1], p[0]])).getBounds(), { maxZoom: 19, padding: [36, 36] });
  Promise.resolve(prefetch(st.facing == null || st.facingAuto)).then(() => { if (st.facing != null) run(true); });
}
else if (st.lat != null) prefetch(st.facing == null || st.facingAuto);
if (langSwap && langSwap.hadRev) runReverseStage1(false);
document.addEventListener("click", e => {
  const b = e.target.closest("[data-set-lang]");
  if (!b || b.dataset.setLang === GEP.lang) return;
  try { sessionStorage.setItem(LANG_SWAP_STORE, JSON.stringify({ st, birth: readBirthForm(), remember: $("bRemember").checked, hadRun: !!lastRun, hadRev: !!revState.stage1 })); } catch (err) {}
}, true);
$("addrBtn").addEventListener("click", searchAddress);
$("addrInput").addEventListener("keydown", e => { if (e.key === "Enter") searchAddress(); });
$("autoBtn").addEventListener("click", () => autoFacing());
$("flip180Btn").addEventListener("click", () => {
  if (st.facing == null) { $("autoNote").textContent = T("先填或自动估计一个朝向", "Enter or estimate a facing first"); return; }
  st.facing = FS.norm(st.facing + 180);
  st.facingAuto = false;
  $("autoNote").textContent = T("已反转 180°", "Flipped 180°");
  save(); updateFacingUI();
  if (lastRun) scheduleRun();
});
const onDeg = v => { const s = String(v ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[,，\s°]+/g, ""); const x = parseFloat(s); if (!isFinite(x)) return; st.facing = FS.norm(x); st.facingAuto = false; save(); updateFacingUI(); $("autoNote").textContent = ""; if (lastRun) scheduleRun(); };
$("degIn").addEventListener("change", e => { onDeg(e.target.value); if (st.facing != null) e.target.value = r1(st.facing); });
$("degIn").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
$("degRange").addEventListener("input", e => onDeg(e.target.value));
onSeg($("degMode"), v => {
  // 换"真北 / 磁北"时，度数跟着换算，房子的朝向不变
  const t = trueFacing();
  st.degMode = v;
  if (t != null) st.facing = v === "mag" && st.lat != null ? FS.norm(t - FS.declination(st.lat, st.lng)) : t;
  save(); updateFacingUI();
});
$("yearIn").addEventListener("change", e => { st.year = e.target.value.trim(); save(); updateFacingUI(); if (lastRun) scheduleRun(); });
$("rSummary").addEventListener("click", e => {
  const b = e.target.closest("#mainSeg button[data-v]");
  if (!b || b.dataset.v === mainKey()) return;
  st.main = b.dataset.v; save();
  if (lastRun) render();
  if (revState.stage1) runReverseStage1(false);   // 反向选房的排名也按新的主看重排（第 1 级不联网，毫秒级）
});
$("goBtn").addEventListener("click", () => run(true));
