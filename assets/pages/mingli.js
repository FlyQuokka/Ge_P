"use strict";
GEP.applyLang();
const CAL = window.GEPCal, ZW = window.GEPZiwei, AS = window.GEPAstro, F = window.GEPFortune, B = window.GEPBirth, FS = window.FengShui, en = !!GEP.en;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const par = x => (en ? ` (${x})` : `（${x}）`);
const SEP = en ? ", " : "、";
const STORE = "ge_p_mingli";                      // 这一页的设置（不是出生资料）
const LANG_SWAP = "ge_p_mingli_lang_swap";        // 切换中英文刷新时暂存表单（读完即删）
const HUNT_STORE = "ge_p_househunt";              // 找房页的候选房源（只读）
const seg = (el, v) => el.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
const onSeg = (el, fn) => el.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b) { seg(el, b.dataset.v); fn(b.dataset.v); } });
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dateText = d => en ? d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
const WEEK = en ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["日", "一", "二", "三", "四", "五", "六"];

// ============================================================
//  设置和出生资料
// ============================================================
const st = { active: 0, sidereal: true, newLuoJi: false, houseSys: "placidus", sihuaSchool: "sanhe", per: "year", pick: "", dirFlip: false, dayMonth: 0, res: { place: "" } };
try { Object.assign(st, JSON.parse(localStorage.getItem(STORE) || "{}")); } catch (e) {}
const saveSt = () => { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch (e) {} };

const defaultName = role => ({ self: T("本人", "Me"), spouse: T("配偶", "Partner"), child: T("孩子", "Child"), other: T("家人", "Family") })[role] || T("家人", "Family");
let data = null, remember = false;
(function loadData() {
  let swap = null;
  try { const raw = sessionStorage.getItem(LANG_SWAP); if (raw) { sessionStorage.removeItem(LANG_SWAP); swap = JSON.parse(raw); } } catch (e) {}
  if (swap && swap.data) { data = swap.data; remember = !!swap.remember; return; }
  const saved = B.load();
  if (saved && saved.members.length) { data = saved; remember = true; }
  else data = { members: [B.emptyMember("self", defaultName("self"))], solar: true, zi: "23" };
  // 风水页链接过来：?m=第几位家人
  const u = new URLSearchParams(location.search);
  if (u.has("m")) {
    const i = parseInt(u.get("m"), 10);
    if (i >= 0 && i < data.members.length) st.active = i;
    u.delete("m");
    try { history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : "") + location.hash); } catch (e) {}
  }
})();
// 自动起的名字（本人 / Me、孩子 2 / Child 2、家人 1 / Family 1）跟着语言换；自己改过的名字不动（风水页也是这样）
const AUTO_NAME = /^(本人|Me|配偶|Partner|孩子|Child|家人|Family|Person)(?: (\d+))?$/;
const AUTO_WORD = { 本人: ["本人", "Me"], Me: ["本人", "Me"], 配偶: ["配偶", "Partner"], Partner: ["配偶", "Partner"], 孩子: ["孩子", "Child"], Child: ["孩子", "Child"],
                    家人: ["家人", "Family"], Family: ["家人", "Family"], Person: ["家人", "Family"] };
const localName = name => { const mm = AUTO_NAME.exec(String(name || "").trim()); if (!mm) return name; const w = AUTO_WORD[mm[1]]; return T(w[0], w[1]) + (mm[2] ? " " + mm[2] : ""); };
data.members.forEach(m => { m.name = m.name ? localName(m.name) : defaultName(m.role); });
if (st.active >= data.members.length) st.active = 0;
const cur = () => data.members[st.active];
const persist = () => { if (remember) B.save(data); };

// 另一个分页（例如风水页）改了出生资料：跟着更新
window.addEventListener("storage", e => {
  if (e.key !== B.STORE || !remember) return;
  const saved = B.load();
  if (!saved || !saved.members.length) return;
  data = saved;
  if (st.active >= data.members.length) st.active = 0;
  fillForm(); schedule();
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-set-lang]");
  if (!b || b.dataset.setLang === GEP.lang) return;
  try { sessionStorage.setItem(LANG_SWAP, JSON.stringify({ data, remember })); } catch (err) {}
}, true);

// ============================================================
//  出生资料表单
// ============================================================
function placeOptions(sel) {
  return `<option value="">${T("选择出生地", "Choose a birthplace")}</option>` +
    B.PLACES.map((g, gi) => `<optgroup label="${esc(T(g[0], g[1]))}">${g[2].map((p, i) =>
      `<option value="${gi}:${i}"${sel === `${gi}:${i}` ? " selected" : ""}>${esc(T(p[0], p[1]))}</option>`).join("")}</optgroup>`).join("") +
    `<option value="custom"${sel === "custom" ? " selected" : ""}>${T("其他地方（自己填时区和经纬度）", "Somewhere else (enter time zone and coordinates)")}</option>`;
}
function renderPeople() {
  $("people").innerHTML = data.members.map((m, i) =>
    `<button type="button" role="tab" data-p="${i}" aria-selected="${i === st.active}">${esc(m.name || defaultName(m.role))}</button>`).join("") +
    (data.members.length < 8 ? `<button type="button" class="add" data-p="add">${T("＋ 加一个人", "+ Add a person")}</button>` : "");
  $("fRemove").hidden = data.members.length <= 1;
}
function fillForm() {
  const m = cur();
  renderPeople();
  $("fName").value = m.name || "";
  $("fGender").value = m.gender || "";
  $("fDate").value = m.date || "";
  $("fTime").value = m.time || "";
  $("fTime").disabled = !!m.noTime;
  $("fNoTime").checked = !!m.noTime;
  $("fPlace").innerHTML = placeOptions(m.place);
  const p = m.place && m.place !== "custom" ? B.placeById(m.place) : null;
  const ds = p && (window.GEP_CN_DISTRICTS || {})[p[0]];
  $("fDist").hidden = !ds;
  if (ds) $("fDist").innerHTML = `<option value="">${T("区县（不选 = 市中心）", "District (blank = city centre)")}</option>` +
    ds.map((d, i) => `<option value="${i}"${String(m.dist) === String(i) ? " selected" : ""}>${esc(T(d[0], d[1]))}</option>`).join("");
  $("rowPrecise").hidden = !p;
  $("rowCustom").hidden = m.place !== "custom";
  $("fGeoQ").value = m.plabel || "";
  $("fGeoRes").innerHTML = "";
  $("fOff").value = m.off ?? ""; $("fLng").value = m.lng ?? ""; $("fLat").value = m.clat ?? "";
  $("fSolar").checked = data.solar !== false;
  $("fZi").value = data.zi || "23";
  $("fSh").innerHTML = B.SOUTH.map(x => `<option value="${x[0]}">${esc(T(x[1], x[2]))}</option>`).join("");
  $("fSh").value = data.sh || "none";
  $("fRemember").checked = remember;
  placeNote();
}
function placeNote() {
  const r = B.resolve(cur());
  // 南半球出生才有"八字怎么算"的选择（整份资料共用一个设置，风水页也用它）
  $("rowSouth").hidden = !!r.error || !r.south;
  $("shNote").textContent = B.southDesc(data.sh || "none") + T("（风水页也用这个设置）", " The Feng shui page uses this too.");
  if (r.error) { $("placeNote").textContent = ""; return; }
  const ll = (v, a, b) => v == null ? T("（未填）", " (not set)") : `${Math.abs(v).toFixed(2)}°${v >= 0 ? a : b}`;
  $("placeNote").textContent = T(`排盘用：${r.label}，经度 ${ll(r.lng, "E", "W")}、纬度 ${ll(r.lat, "N", "S")}，时区 ${r.tz}。上升星座、宫位要用纬度。`,
                                 `Using ${r.label}: longitude ${ll(r.lng, "E", "W")}, latitude ${ll(r.lat, "N", "S")}, time zone ${r.tz}. The rising sign and houses need the latitude.`);
}
function setupForm() {
  fillForm();
  $("people").addEventListener("click", e => {
    const b = e.target.closest("[data-p]"); if (!b) return;
    if (b.dataset.p === "add") {
      data.members.push(B.emptyMember("other", T(`家人 ${data.members.length}`, `Family ${data.members.length}`)));
      st.active = data.members.length - 1;
    } else st.active = Number(b.dataset.p);
    askMsg = null;
    saveSt(); persist(); fillForm(); schedule(true);
  });
  const on = (id, ev, fn) => $(id).addEventListener(ev, () => { fn(); persist(); placeNote(); schedule(); });
  on("fName", "input", () => { cur().name = $("fName").value; renderPeople(); });
  on("fGender", "change", () => { cur().gender = $("fGender").value; });
  on("fDate", "change", () => { cur().date = $("fDate").value; });
  on("fTime", "change", () => { cur().time = $("fTime").value; });
  on("fNoTime", "change", () => { cur().noTime = $("fNoTime").checked; $("fTime").disabled = cur().noTime; });
  on("fPlace", "change", () => { const m = cur(); m.place = $("fPlace").value; m.dist = ""; m.plng = ""; m.plat = ""; m.plabel = ""; fillForm(); });
  on("fDist", "change", () => { cur().dist = $("fDist").value; });
  const cleanDec = v => String(v ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[＋]/g, "+").replace(/[－—]/g, "-").replace(/[,，\s]+/g, "");
  on("fOff", "change", () => { const s = cleanDec($("fOff").value); cur().off = s; $("fOff").value = s; });
  on("fLng", "change", () => { const s = cleanDec($("fLng").value); cur().lng = s; $("fLng").value = s; });
  on("fLat", "change", () => { const s = cleanDec($("fLat").value); cur().clat = s; $("fLat").value = s; const v = parseFloat(s); if (isFinite(v)) cur().south = v < 0; });
  on("fSolar", "change", () => { data.solar = $("fSolar").checked; });
  on("fZi", "change", () => { data.zi = $("fZi").value; });
  on("fSh", "change", () => { data.sh = $("fSh").value; });
  $("fRemember").addEventListener("change", () => { remember = $("fRemember").checked; if (remember) B.save(data); else B.clear(); });
  $("fClear").addEventListener("click", () => {
    if (!confirm(T("清除这台设备上保存的出生资料（风水页也会一起清掉）？", "Clear the birth details saved on this device (the Feng shui page uses the same data)?"))) return;
    data = { members: [B.emptyMember("self", defaultName("self"))], solar: true, zi: "23" };
    remember = false; B.clear(); st.active = 0; saveSt(); fillForm(); schedule(true);
  });
  $("fRemove").addEventListener("click", () => {
    if (data.members.length <= 1) return;
    const removed = st.active;
    data.members.splice(removed, 1);
    if (st.askPartner != null && st.askPartner !== "" && st.askPartner !== "auto" && st.askPartner !== "none") {
      const pi = Number(st.askPartner);
      if (pi === removed) st.askPartner = "auto";
      else if (pi > removed) st.askPartner = String(pi - 1);
    }
    st.active = 0; askMsg = null; saveSt(); persist(); fillForm(); schedule(true);
  });
  const geo = async () => {
    const m = cur(), p = B.placeById(m.place);
    let q = $("fGeoQ").value.trim();
    if (!q) { $("fGeoRes").innerHTML = `<span class="hint">${T("先输入地名", "Type a place name first")}</span>`; return; }
    if (p && !q.includes(p[0]) && !q.toLowerCase().includes(p[1].toLowerCase())) q = `${en ? p[1] : p[0]} ${q}`;
    $("fGeoRes").innerHTML = `<span class="hint">${T("正在查……", "Searching…")}</span>`;
    $("fGeoBtn").disabled = true;
    try {
      const list = await B.geocode(q, en);
      $("fGeoRes").innerHTML = list.length ? list.map((x, i) => `<div class="g"><span>${esc(x.name)}<br><span class="hint">${x.lat.toFixed(3)}, ${x.lng.toFixed(3)}</span></span>
        <button type="button" class="btn small" data-g="${i}" data-lat="${x.lat.toFixed(3)}" data-lng="${x.lng.toFixed(3)}" data-name="${esc(x.name.split(",")[0])}">${T("用这个", "Use")}</button></div>`).join("")
        : `<span class="error">${T("没找到，换个写法试试", "Not found — try another spelling")}</span>`;
    } catch (err) { $("fGeoRes").innerHTML = `<span class="error">${esc(err.message)}</span>`; }
    finally { $("fGeoBtn").disabled = false; }
  };
  $("fGeoBtn").addEventListener("click", geo);
  $("fGeoQ").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); geo(); } });
  $("fGeoRes").addEventListener("click", e => {
    const b = e.target.closest("[data-g]"); if (!b) return;
    const m = cur(); m.plng = b.dataset.lng; m.plat = b.dataset.lat; m.plabel = b.dataset.name || "";
    $("fGeoRes").innerHTML = ""; persist(); placeNote(); schedule();
  });
}

// ============================================================
//  排盘和画结果
// ============================================================
let chart = null, timer = null;
function schedule(now) { clearTimeout(timer); timer = setTimeout(run, now ? 0 : 300); }
function run() {
  const m = cur();
  const filled = m.date && (m.time || m.noTime) && m.place;
  if (!filled) { $("results").hidden = true; $("formErr").hidden = true; return; }
  const ch = F.buildChart(m, { solar: data.solar !== false, zi: data.zi, sh: data.sh, sidereal: st.sidereal, newLuoJi: st.newLuoJi, houseSys: st.houseSys, sihuaSchool: st.sihuaSchool || "sanhe" });
  if (ch.error) { $("formErr").textContent = ch.error; $("formErr").hidden = false; $("results").hidden = true; return; }
  $("formErr").hidden = true;
  chart = ch;
  $("results").hidden = false;
  renderAll();
}
function renderAll() {
  const now = new Date(), noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const periods = { year: F.period(chart, noon, "year"), month: F.period(chart, noon, "month"), day: F.period(chart, noon, "day") };
  renderSummary(periods);
  renderRemedy();
  renderFortune(periods);
  renderHome();
  renderRes();
  renderAskLists();
  renderAsk();
  renderBazi();
  renderZiwei(periods.year);
  renderQz();
  renderWest();
}

// ---------- 小工具 ----------
const chipKind = v => v >= 0.5 ? "good" : v <= -0.5 ? "bad" : "flat";
const chipText = k => ({ good: T("▲ 有利", "▲ Good"), bad: T("▼ 注意", "▼ Care"), flat: T("● 平", "● Neutral") }[k]);
// tip = tipHtml(...) 的结果：有的话鼠标停上去（手机上点一下）显示分数明细
function chip(v, label, tip) {
  if (v == null) return `<span class="chip">—</span>`;
  const k = chipKind(v);
  const attrs = tip ? ` tabindex="0" role="button" aria-label="${esc(chipText(k) + " " + F.sgn(v) + T("，看分数明细", ", see the score breakdown"))}" data-tip="${esc(tip)}"` : ` title="${F.sgn(v)}"`;
  return `<span class="chip ${k}"${attrs}>${label ? `<small>${esc(label)}</small>` : ""}${chipText(k)}</span>`;
}
// 分数：一位小数；不是 0.1 的整数倍时（例如 0.35、0.23）显示两位，免得四舍五入后看起来对不上
const fmtV = v => { const a = Math.abs(v), d = Math.abs(Math.round(a * 10) - a * 10) < 1e-6 ? 1 : 2; return (v < 0 ? "−" : "+") + a.toFixed(d); };
// 分数明细：t = { v（合计，已限制在 ±2）, why: [{ v, text, head?, parts? }] }；同一句理由出现几次就合并
// unit：分数的尺度（找房候选的“人宅配合”是 ±4 的尺度，unit = 2，有利 / 注意的界线是 ±1）
function tipHtml(head, t, unit = 1) {
  if (!t) return "";
  const m = new Map();
  for (const w of t.why || []) {
    const key = w.head || w.text, x = m.get(key);
    if (x) x.v += w.v || 0; else m.set(key, { v: w.v || 0, text: key, parts: w.parts || null });
  }
  const all = [...m.values()], eps = 0.005;
  const pos = all.filter(x => x.v > eps).sort((a, b) => b.v - a.v), neg = all.filter(x => x.v < -eps).sort((a, b) => a.v - b.v), info = all.filter(x => Math.abs(x.v) <= eps);
  const raw = all.reduce((s, x) => s + x.v, 0), k = chipKind(t.v / unit), cut = fmtV(0.5 * unit).slice(1);
  const cls = v => v > eps ? "good" : v < -eps ? "bad" : "";
  const row = x => `<div class="tip-row"><span class="tv ${cls(x.v)}">${Math.abs(x.v) > eps ? fmtV(x.v) : "·"}</span><span>${esc(x.text)}</span></div>` +
    (x.parts && x.parts.length ? x.parts.map(p => `<div class="tip-row tip-part"><span class="tv ${cls(p.v)}">${fmtV(p.v)}</span><span>${esc(p.text)}</span></div>`).join("") : "");
  const sec = (title, list, c) => list.length ? `<div class="tip-sec ${c}">${title}</div>${list.map(row).join("")}` : "";
  const capped = Math.abs(raw - t.v) > 0.01;
  return `<div class="tip-h">${esc(head)}</div>
    <div class="tip-total">${T("合计", "Total")} <b>${fmtV(t.v)}</b> → ${chipText(k)}${capped ? esc(T(`（加起来是 ${fmtV(raw)}，最多按 ±2 算）`, ` (adds up to ${fmtV(raw)}, capped at ±2)`)) : ""}</div>
    ${sec(T("加分", "Adds"), pos, "good")}${sec(T("扣分", "Takes away"), neg, "bad")}${sec(T("只作说明，不计分", "Noted, no score"), info, "")}
    ${all.length ? "" : `<div class="hint">${T("这段时间这个话题没有加分或扣分的事，所以是平。", "Nothing adds or takes away for this topic in this period, so it's neutral.")}</div>`}
    <div class="tip-foot">${T(`合计到 +${cut} 以上算有利，−${cut} 以下算注意，中间是平。`, `+${cut} or more = good, −${cut} or less = care, in between = neutral.`)}${all.some(x => x.parts && x.parts.length) ? T("缩进的小字是上面那一行里各颗星的分。", " Indented lines are the stars that make up the line above.") : ""}</div>`;
}
// 弹出框：一个页面只放一个，跟着鼠标 / 焦点 / 点击走
const tipEl = document.createElement("div");
tipEl.id = "gepTip"; tipEl.className = "tip"; tipEl.setAttribute("role", "tooltip"); tipEl.hidden = true;
document.body.appendChild(tipEl);
let tipFor = null, tipPinned = false;
function placeTip() {
  if (!tipFor || !document.body.contains(tipFor)) { hideTip(); return; }
  const r = tipFor.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const w = Math.min(380, vw - 32);
  tipEl.style.width = w + "px";
  const h = tipEl.offsetHeight;
  const left = Math.min(Math.max(16, r.left + r.width / 2 - w / 2), vw - w - 16);
  let top = r.bottom + 8;
  if (top + h > vh - 8) top = r.top - h - 8 >= 8 ? r.top - h - 8 : Math.max(8, vh - h - 8);
  tipEl.style.left = left + "px"; tipEl.style.top = top + "px";
}
function showTip(el, pin) {
  if (tipFor && tipFor !== el) tipFor.removeAttribute("aria-describedby");
  tipFor = el; tipPinned = !!pin;
  tipEl.innerHTML = el.dataset.tip; tipEl.hidden = false; tipEl.scrollTop = 0;
  el.setAttribute("aria-describedby", tipEl.id);
  placeTip();
}
function hideTip() {
  if (tipFor) tipFor.removeAttribute("aria-describedby");
  tipFor = null; tipPinned = false; tipEl.hidden = true;
}
const tipChip = t => t && t.closest ? t.closest(".chip[data-tip]") : null;
document.addEventListener("pointerover", e => { if (e.pointerType !== "mouse" || tipPinned) return; const c = tipChip(e.target); if (c && c !== tipFor) showTip(c); });
document.addEventListener("pointerout", e => {
  if (e.pointerType !== "mouse" || tipPinned || !tipFor || tipChip(e.target) !== tipFor) return;
  if (e.relatedTarget && tipFor.contains(e.relatedTarget)) return;
  hideTip();
});
// 点一下：固定显示（手机、或想滚动看长内容）；再点一下或点别处：关掉
document.addEventListener("click", e => {
  const c = tipChip(e.target);
  if (c) { if (tipFor === c && tipPinned) hideTip(); else showTip(c, true); return; }
  if (!tipEl.contains(e.target)) hideTip();
});
document.addEventListener("focusin", e => { const c = tipChip(e.target); if (c && c !== tipFor) showTip(c); });
document.addEventListener("focusout", e => { if (tipFor && e.target === tipFor && !tipPinned) hideTip(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape") hideTip();
  else if ((e.key === "Enter" || e.key === " ") && tipChip(e.target) === e.target) { e.preventDefault(); e.target.click(); }
});
window.addEventListener("scroll", () => { if (tipFor) placeTip(); }, { passive: true, capture: true });
window.addEventListener("resize", () => { if (tipFor) placeTip(); });
const AGREE_CLASS = { conflict: "conflict", good3: "good", bad3: "bad", good2: "good", bad2: "bad" };
function noteBits(ch) {
  const out = [];
  if (ch.noTime) out.push(T("没有出生时间：只排八字三柱；紫微斗数、上升星座、宫位和七政四余的命宫都排不了，月亮位置可能差几度。", "No birth time: only three BaZi pillars; Zi Wei, the rising sign, houses and the Seven Governors' Life palace can't be drawn, and the Moon may be off by a few degrees."));
  else if (!ch.hasAngles) out.push(T("出生地没有纬度：上升星座、宫位、七政四余命宫排不了。在上面选城市或填纬度。", "No latitude for the birthplace: the rising sign, houses and Life palace need it — choose a city or enter the latitude above."));
  if (!ch.gender) out.push(T("没选性别：大运、紫微大限、八宅命卦要用性别。", "No gender chosen: luck pillars, Zi Wei decades and the Ming Gua need it."));
  return out;
}

// ---------- 总览 ----------
function renderSummary(periods) {
  const ch = chart, a = ch.an, P = ch.b.pillars, nat = ch.natal, qz = ch.qz;
  const strength = { strong: T("身强", "strong"), weak: T("身弱", "weak"), balanced: T("中和", "balanced") }[a.strength];
  const dy = ch.luck && ch.luck.at(Date.now());
  const cards = [];
  cards.push(`<div class="sum-card"><div class="h">${T("八字", "BaZi")}</div><div class="big">${esc(Object.values(P).filter(Boolean).map(p => p.name).join(" "))}</div>
    ${T(`日主 <b>${CAL.STEMS[a.dm]}${CAL.elName(a.dmEl)}</b>，${strength}；喜 <b>${a.fav.map(CAL.elName).join("、")}</b>，忌 ${a.avoid.map(CAL.elName).join("、")}`,
        `Day Master <b>${CAL.STEMS_PY[a.dm]} ${CAL.elName(a.dmEl)}</b>, ${strength}; favours <b>${a.fav.map(CAL.elName).join(", ")}</b>, avoid ${a.avoid.map(CAL.elName).join(", ")}`)}
    ${dy ? `<br>${T(`现在走 <b>${dy.p.name}</b> 大运`, `Now in the <b>${CAL.gzText(dy.p)}</b> luck pillar`)}` : ""}</div>`);
  if (ch.zw) {
    const mg = ch.zw.byPalace.ming, eff = ch.zw.effectiveMajors(mg);
    cards.push(`<div class="sum-card"><div class="h">${T("紫微斗数", "Zi Wei Dou Shu")}</div>
      <div class="big">${T(`命宫 ${mg.branchZh}`, `Ming in ${mg.branchPy}`)} · ${esc(eff.list.map(s => T(s.zh, s.en.split(" (")[0])).join(SEP))}${eff.borrowed ? T("（借对宫）", " (borrowed)") : ""}</div>
      ${esc(ch.zw.bureau.name)}${T(`，身宫在${ch.zw.cells[ch.zw.shenBranch].palaceZh}`, `, Body palace in ${ch.zw.cells[ch.zw.shenBranch].palaceEn}`)}</div>`);
  }
  if (qz.ming) {
    const g = qz.ming.gong;
    cards.push(`<div class="sum-card"><div class="h">${T("七政四余", "Seven Governors")}</div>
      <div class="big">${T(`命宫 ${CAL.BRANCHES[g.branch]}宫（${AS.GONG_NAMES[g.branch]}）`, `Life palace ${CAL.BRANCHES_PY[g.branch]} (${AS.SIGNS_EN[g.sign]})`)}</div>
      ${T(`命度 ${qz.ming.xiu.text}；命主${AS.QZ_BODIES[qz.ming.lord][0]}、度主${AS.QZ_BODIES[qz.ming.duLord][0]}`, `Life degree ${qz.ming.xiu.text}; ruler ${AS.QZ_BODIES[qz.ming.lord][1]}, mansion ruler ${AS.QZ_BODIES[qz.ming.duLord][1]}`)}</div>`);
  }
  const sunS = AS.signOf(nat.pts.sun), moonS = AS.signOf(nat.pts.moon);
  cards.push(`<div class="sum-card"><div class="h">${T("西洋占星", "Western astrology")}</div>
    <div class="big"><span class="glyph">☉︎</span> ${AS.signName(sunS)} · <span class="glyph">☽︎</span> ${AS.signName(moonS)}${nat.pts.asc != null ? ` · ${T("上升", "Rising")} ${AS.signName(AS.signOf(nat.pts.asc))}` : ""}</div>
    ${T("太阳星座 · 月亮星座 · 上升星座", "Sun · Moon · Rising")}</div>`);
  if (ch.kua) cards.push(`<div class="sum-card"><div class="h">${T("八宅命卦（个人风水）", "Ming Gua (personal feng shui)")}</div>
    <div class="big">${esc(ch.kua.name)} · ${esc(ch.kua.groupName)}</div>
    ${T("吉方：", "Good directions: ")}${ch.kua.dirs.slice(0, 4).map((d, i) => `${F.dirName(d)}${par(T(F.KUA_ROLE[i][0], F.KUA_ROLE[i][1].split(" (")[0]))}`).join(SEP)}</div>`);

  // 通俗结论：今年 / 本月 / 今天，挑出几种方法说法一致或相反的话题
  const lines = [];
  for (const [lv, name] of [["year", T("今年", "This year")], ["month", T("本月", "This month")], ["day", T("今天", "Today")]]) {
    const cr = periods[lv].cross, good = [], bad = [], conf = [];
    for (const k of F.TOPICS) {
      const c = cr[k];
      if (c.agree === "conflict") conf.push(F.topicName(k));
      else if (c.agree === "good3" || c.agree === "good2") good.push(F.topicName(k));
      else if (c.agree === "bad3" || c.agree === "bad2") bad.push(F.topicName(k));
    }
    const bits = [];
    if (good.length) bits.push(T(`<b>有利</b>：${good.join("、")}`, `<b>favourable</b>: ${good.join(", ")}`));
    if (bad.length) bits.push(T(`<b>要注意</b>：${bad.join("、")}`, `<b>take care</b>: ${bad.join(", ")}`));
    if (conf.length) bits.push(T(`<span class="agree conflict">说法不一：${conf.join("、")}</span>`, `<span class="agree conflict">methods disagree: ${conf.join(", ")}</span>`));
    if (!bits.length) bits.push(T("各方面大致平稳，没有几种方法同时指向的事", "broadly steady — no topic where several methods agree"));
    lines.push(`<li><b>${name}</b>${T("：", ": ")}${bits.join(T("；", "; "))}</li>`);
  }
  const notes = noteBits(ch);
  const precisionTags = [];
  if (ch.dstInfo && ch.dstInfo.status === "ambiguous") precisionTags.push(`<span class="pill conf">⚠ ${T(`夏令时回拨重时：出现过两次（差 1 小时，另一时刻 UTC 偏移 ${ch.dstInfo.altOffMin}m）`, `DST fall-back ambiguous hour: occurred twice (1h apart, alt offset ${ch.dstInfo.altOffMin}m)`)}</span>`);
  else if (ch.dstInfo && ch.dstInfo.status === "nonexistent") precisionTags.push(`<span class="pill conf">⚠ ${T("夏令时拨快跳时：当地钟表跳过该时间，请核对出生记录", "DST spring-forward skipped hour: wall-clock time did not exist locally")}</span>`);
  else if (ch.dstInfo && ch.dstInfo.isDst) precisionTags.push(`<span class="pill">${T(`夏令时生效（UTC${ch.dstInfo.offMin >= 0 ? "+" : ""}${(ch.dstInfo.offMin / 60).toFixed(ch.dstInfo.offMin % 60 ? 1 : 0)}，已换算）`, `DST active (UTC${ch.dstInfo.offMin >= 0 ? "+" : ""}${(ch.dstInfo.offMin / 60).toFixed(ch.dstInfo.offMin % 60 ? 1 : 0)}, adjusted)`)}</span>`);
  if (ch.hourEdge != null && ch.hourEdge <= 20) precisionTags.push(`<span class="pill bad">⏱ ${T(`距换时辰仅约 ${Math.round(ch.hourEdge)} 分钟`, `${Math.round(ch.hourEdge)} min from next double-hour`)}</span>`);
  if (ch.climateZone === "tropical") precisionTags.push(`<span class="pill">${T("热带纬度（无冬夏翻转）", "Tropical latitude")}</span>`);
  if (ch.zw && ch.zw.leapSplit) precisionTags.push(`<span class="pill">${esc(T(`闰月分界：按${ch.zw.leapSplit.splitUsed === "next" ? "下月" : "本月"}`, `Leap month: ${ch.zw.leapSplit.splitUsed}`))}</span>`);
  if (ch.qz && ch.qz.sect) precisionTags.push(`<span class="pill">${ch.qz.sect === "day" ? T("昼生盘", "Day chart") : T("夜生盘", "Night chart")}</span>`);
  if (ch.noHourRange) precisionTags.push(`<span class="pill">${esc(T(`无时辰强弱区间：${Math.round(ch.noHourRange.minShare * 100)}–${Math.round(ch.noHourRange.maxShare * 100)}%（${ch.noHourRange.favStable ? "喜用稳定" : "喜用随出生时辰会变"}）`, `No-hour range: ${Math.round(ch.noHourRange.minShare * 100)}–${Math.round(ch.noHourRange.maxShare * 100)}% (${ch.noHourRange.favStable ? "fav. stable" : "varies by hour"})`))}</span>`);
  if (ch.natal && ch.natal.houses && ch.natal.houses.highLatWarning) precisionTags.push(`<span class="pill bad">${T("高纬度宫位畸变提醒", "High-latitude house warning")}</span>`);
  const schoolChips = [
    data.solar !== false ? T("真太阳时", "True solar") : T("钟表时", "Clock time"),
    data.zi === "0" ? T("0 点换日", "00:00 day roll") : T("23 点换日", "23:00 day roll"),
    st.houseSys === "whole" ? T("整宫制", "Whole sign") : (ch.natal.houses && ch.natal.houses.fallback ? T("波菲利制（回退）", "Porphyry (fallback)") : T("普拉西度制", "Placidus")),
    st.sidereal ? T("七政恒星制", "QZ Sidereal") : T("七政回归制", "QZ Tropical"),
    T(`紫微四化：${{ sanhe: "三合", zhongzhou: "中州", quanshu: "全书" }[st.sihuaSchool || "sanhe"]}`, `ZW Sihua: ${st.sihuaSchool || "sanhe"}`)
  ];
  const nearJieMs = ch.b.nearTerm != null && ch.b.prevJie && ch.b.nextJie
    ? (Math.abs(ch.b.utc - ch.b.prevJie.ms) < Math.abs(ch.b.nextJie.ms - ch.b.utc) ? ch.b.prevJie.ms : ch.b.nextJie.ms) : null;
  const nearJieStr = nearJieMs ? new Date(nearJieMs).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "";
  $("cSummary").innerHTML = `<h2>${esc(ch.m.name || defaultName(ch.m.role))} · ${T("命盘总览", "Chart overview")}</h2>
    <p class="hint" style="margin:2px 0 8px">${esc(ch.m.date)} ${ch.m.noTime ? T("（时间不详）", "(time unknown)") : esc(ch.m.time)} · ${esc(ch.place.label)}${ch.b.solarNote ? T(` · 真太阳时 ${new Date(ch.b.solarMs).toISOString().slice(11, 16)}`, ` · true solar time ${new Date(ch.b.solarMs).toISOString().slice(11, 16)}`) : ""}
      · ${T(`农历${ch.zwLunar.year}年${CAL.lunarText(ch.zwLunar)}，属${CAL.zodiac(P.year.branch)}`, `${CAL.lunarText(ch.zwLunar)}, ${CAL.zodiac(P.year.branch)}`)}</p>
    <div class="pill-strip">${schoolChips.map(s => `<span class="pill">${esc(s)}</span>`).join("")}${precisionTags.join("")}</div>
    ${notes.map(n => `<p class="error" style="font-size:13px;margin:4px 0">${esc(n)}</p>`).join("")}
    ${ch.shAlt ? `<p class="hint" style="font-size:13px;margin:4px 0">${esc(southLine(ch))}</p>` : ""}
    ${ch.b.nearTerm != null ? `<p class="error" style="font-size:13px;margin:4px 0">${T(`出生时间离节气交接${nearJieStr ? `（${nearJieStr}）` : ""}只有约 ${ch.b.nearTerm} 分钟，月柱/年柱可能不同，请核对出生时间。`, `Born only ~${ch.b.nearTerm} min from a solar-term boundary${nearJieStr ? ` (${nearJieStr})` : ""} — the month/year pillar may differ.`)}</p>` : ""}
    <div class="sum-grid">${cards.join("")}</div>
    <h3>${T("通俗结论（只列几种方法一起指向、或说法相反的话题）", "Plain summary (only topics where methods agree or clash)")}</h3>
    <ul class="bullets">${lines.join("")}</ul>
    <p class="hint" style="margin-top:8px">${T("下面第 2 步可以看每个话题、每种方法的理由；也可以选某一天（例如打算搬家、签约的日子）来看。", "Step 2 below shows each method's reasons per topic; you can also pick a specific day (say, a planned moving or signing day).")}</p>`;
}

// ---------- 补运：怎么补八字和紫微的不足（2026-12-05，assets/remedy.js） ----------
let remedyOpen = new Set();   // 重画时保留展开的组（不保存）
function renderRemedy() {
  const box = $("cRemedy");
  if (box.querySelector("details[data-g]")) remedyOpen = new Set([...box.querySelectorAll("details[data-g]")].filter(d => d.open).map(d => d.dataset.g));
  const r = window.GEPRemedy.build(chart);
  const card = c => `<div class="sum-card rm-card ${c.kind || ""}">${c.tag ? `<div class="h">${esc(c.tag)}</div>` : ""}<div class="rm-t">${esc(c.title)}</div>
    ${c.basis ? `<div class="rm-basis">${T("依据：", "Based on: ")}${esc(c.basis)}</div>` : ""}<ul>${c.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
  const group = (g, title, cards) => `<details class="sys rm-g" data-g="${g}"${remedyOpen.has(g) ? " open" : ""}><summary>${esc(title)}${T(`（${cards.length} 项）`, ` (${cards.length})`)}<span class="rm-sum">${esc(cards.map(c => c.short || c.title).join(SEP))}</span></summary>
    <div class="fix-grid" style="margin:10px 0 4px">${cards.map(card).join("")}</div></details>`;
  const daily = `<div class="rm-daily"><div class="rm-t">${T("先从这几件做起", "Start with these")}</div>
    <ol>${r.daily.map(x => `<li>${esc(x.text)}<span class="hint">${esc(par(x.src))}</span></li>`).join("")}</ol></div>`;
  $("cRemedy").innerHTML = `<h2>${T("补运：怎么补八字和紫微的不足", "Making up for gaps in your BaZi and Zi Wei charts")}</h2>
    <p class="hint" style="margin:2px 0 0">${T("按这个人的八字和紫微斗数，先找出盘里不足的地方，再看传统上怎么补、自己平时能做什么。每一条都写了依据（盘里的哪一部分）；点开下面每一组看详细。",
      "From this person's BaZi and Zi Wei charts: where the charts are thin, how tradition makes up for it, and what you can do day to day. Each item says what in the chart it comes from; open a group below for details.")}</p>
    ${daily}
    ${group("bazi", T("八字：五行、喜用、身强身弱、十神", "BaZi: elements, favourable elements, strength, ten gods"), r.bazi)}
    ${r.ziwei ? group("ziwei", T("紫微：化忌、命宫、煞星、空宫、落陷", "Zi Wei: Ji, Ming palace, malefics, empty and weak palaces"), r.ziwei)
      : `<details class="sys"><summary>${T("紫微", "Zi Wei")}</summary><p class="hint">${T("没有出生时间，排不了紫微斗数，所以这一部分没有。在第 1 步填上出生时间就能看到。", "No birth time, so there's no Zi Wei chart and this part is skipped. Add the birth time in step 1 to see it.")}</p></details>`}
    ${group("plus", T("用长补短、这十年的重点", "Use your strengths; this decade's focus"), r.plus)}
    ${r.south ? `<p class="hint" style="margin-top:8px">${esc(southLine(chart))}</p>` : ""}
    <p class="hint" style="margin-top:8px">${T("这些都是传统命理的说法，供参考，不保证效果，不是建议；不能代替医疗、心理、理财方面的专业意见。不需要买任何开运物品——用家里已有的颜色和东西、改改作息习惯就够了。喜用神是简化算法，不同流派会有出入。",
      "These are traditional sayings for reference only — no guarantees, and not advice. They are no substitute for medical, mental-health or financial professionals. You don't need to buy any lucky charms: colours and things you already own, and small changes to your routine, are enough. The favourable elements use a simplified method; schools differ.")}</p>`;
}

// ---------- 南半球出生：用的是哪种算法、三种算法对照 ----------
const favKey = a => [...a.fav].sort().join();
function southSame(ch) {
  const A = ch.shAlt;
  return favKey(A.none) === favKey(A.flip) && A.none.tiaohou === A.flip.tiaohou && A.none.tiaohou === A.season.tiaohou;
}
function southLine(ch) {
  if (!ch.shAlt) return "";
  return T(`南半球出生：八字按「${B.southName(ch.sh)}」算（第 1 步可以换）。`, `Born in the southern hemisphere: the BaZi uses "${B.southName(ch.sh)}" (change it in step 1). `) +
    (southSame(ch) ? T("三种算法的喜用和调候都一样，不用纠结。", "All three methods give the same favourable elements and climate balance, so it doesn't matter here.")
                   : T("三种算法的结果不完全一样，对照见下面的八字盘。", "The three methods don't fully agree — see the comparison under the BaZi chart below."));
}
function southTable(ch) {
  if (!ch.shAlt) return "";
  const A = ch.shAlt, orig = (ch.b.pillarsStd || ch.b.pillars).month, flipM = ch.b.flipped.month;
  const SEASON = { winter: T("冬", "winter"), summer: T("夏", "summer"), spring: T("春", "spring"), autumn: T("秋", "autumn"), tropical: T("热带（无明显冬夏）", "tropical (no winter/summer)") };
  const row = k => {
    const a = A[k], mp = k === "flip" ? flipM : orig;
    return `<tr class="${k === ch.sh ? "now" : ""}"><td><b>${esc(B.southName(k))}</b>${k === ch.sh ? `<br><small>${T("正在用", "in use")}</small>` : ""}</td>
      <td>${esc(CAL.gzText(mp))}</td>
      <td>${SEASON[a.season]}${a.localSeason ? T("（当地）", " (local)") : ""}${a.tiaohou != null ? T(`，要${CAL.elName(a.tiaohou)}`, `, needs ${CAL.elName(a.tiaohou)}`) : T("，不用调候", ", no adjustment")}</td>
      <td>${a.fav.map(CAL.elName).join(SEP)}</td><td>${a.avoid.map(CAL.elName).join(SEP)}</td></tr>`;
  };
  return `<div style="margin-top:12px"><div style="font-weight:650;font-size:14px;margin-bottom:4px">${T("南半球出生：三种算法对照", "Born in the south: three ways to read it")}</div>
    <p class="hint" style="margin:0 0 6px">${T("各派说法不同：多数人不对调；有人把月柱换成对冲的月；也有人四柱不变，只按出生地真实的季节看冷暖。三种都列出来，在第 1 步选用哪一种（风水页也跟着用）。三种都一样的结论最可信。",
      "Schools differ: most change nothing; some swap the month pillar for its opposite; others keep the pillars but judge warmth and cold by the real local season. All three are shown — pick one in step 1 (the Feng shui page follows it). Conclusions all three share are the most reliable.")}</p>
    <div class="tablewrap"><table class="t"><tr><th>${T("算法", "Method")}</th><th>${T("月柱", "Month")}</th><th>${T("季节和调候", "Season & climate")}</th><th>${T("喜用", "Favourable")}</th><th>${T("忌", "Avoid")}</th></tr>
    ${["none", "flip", "season"].map(row).join("")}</table></div></div>`;
}

// ---------- 运势 ----------
function renderFortune(periods) {
  seg($("perSeg"), st.per);
  $("perDate").hidden = st.per !== "pick";
  if (st.per === "pick" && !$("perDate").value) $("perDate").value = st.pick || ymd(new Date());
  let p;
  if (st.per === "pick") {
    const [y, m, d] = ($("perDate").value || ymd(new Date())).split("-").map(Number);
    p = F.period(chart, new Date(y, m - 1, d, 12), "day");
  } else p = periods[st.per];
  const ch = chart, P = p.pillars, L = F.lunarOn(p.dt);
  const pos = AS.positions(p.dt.getTime()).bodies;
  let ctx;
  if (p.level === "year") {
    const zp = p.res.ziwei;
    ctx = T(`流年 <b>${P.year.name}</b>（${CAL.zodiac(P.year.branch)}年，立春换年）· 紫微流年命宫在 <b>${zp ? zp.mingCell.branchZh + "宫（本命" + zp.mingCell.palaceZh + "）" : "—"}</b>${zp && zp.dx ? ` · 大限在${zp.dx.palaceZh}宫（${zp.dx.daxian[0]}–${zp.dx.daxian[1]} 岁）` : ""}
             · 木星在${AS.signName(AS.signOf(pos.jupiter.lon))}、土星在${AS.signName(AS.signOf(pos.saturn.lon))}`,
             `Year pillar <b>${CAL.gzText(P.year)}</b> (from Lichun) · Zi Wei year palace <b>${zp ? zp.mingCell.branchPy + " (natal " + zp.mingCell.palaceEn + ")" : "—"}</b>${zp && zp.dx ? ` · decade palace ${zp.dx.palaceEn} (ages ${zp.dx.daxian[0]}–${zp.dx.daxian[1]})` : ""}
             · Jupiter in ${AS.signName(AS.signOf(pos.jupiter.lon))}, Saturn in ${AS.signName(AS.signOf(pos.saturn.lon))}`);
  } else if (p.level === "month") {
    const zp = p.res.ziwei;
    ctx = T(`流月 <b>${P.month.name}</b>（按节气换月）· 农历${L.leap ? "闰" : ""}${["", "正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"][L.month]}月 · 紫微流月命宫在 <b>${zp ? zp.mingCell.branchZh + "宫（本命" + zp.mingCell.palaceZh + "）" : "—"}</b> · 太阳在${AS.signName(AS.signOf(pos.sun.lon))}${pos.mercury.retro ? " · 水星逆行中" : ""}`,
            `Month pillar <b>${CAL.gzText(P.month)}</b> (by solar terms) · ${CAL.lunarText(L)} · Zi Wei month palace <b>${zp ? zp.mingCell.branchPy + " (natal " + zp.mingCell.palaceEn + ")" : "—"}</b> · Sun in ${AS.signName(AS.signOf(pos.sun.lon))}${pos.mercury.retro ? " · Mercury retrograde" : ""}`);
  } else {
    const zp = p.res.ziwei;
    ctx = T(`${dateText(p.dt)}（星期${WEEK[p.dt.getDay()]}）· 流日 <b>${P.day.name}</b> · 农历${CAL.lunarText(L)} · 紫微流日命宫在 <b>${zp ? zp.mingCell.branchZh + "宫（本命" + zp.mingCell.palaceZh + "）" : "—"}</b> · 月亮在${AS.signName(AS.signOf(pos.moon.lon))}`,
            `${dateText(p.dt)} (${WEEK[p.dt.getDay()]}) · day pillar <b>${CAL.gzText(P.day)}</b> · ${CAL.lunarText(L)} · Zi Wei day palace <b>${zp ? zp.mingCell.branchPy + " (natal " + zp.mingCell.palaceEn + ")" : "—"}</b> · Moon in ${AS.signName(AS.signOf(pos.moon.lon))}`);
  }
  const head = `<div class="frow head"><span>${T("话题", "Topic")}</span>${F.SYSTEMS.map(s => `<span>${esc(F.sysName(s))}</span>`).join("")}<span>${T("对照", "Cross-check")}</span></div>`;
  const perName = st.per === "pick" ? dateText(p.dt) : { year: T("今年", "this year"), month: T("本月", "this month"), day: T("今天", "today") }[p.level];
  const tipOf = (s, k) => p.res[s] ? tipHtml(`${F.sysName(s)} · ${F.topicName(k)} · ${perName}`, p.res[s].topics[k]) : "";
  const rows = F.TOPICS.map(k => {
    const c = p.cross[k];
    return `<div class="frow"><span class="tn">${esc(F.topicName(k))}</span>${F.SYSTEMS.map((s, i) => `<span><span class="sl">${esc(F.sysName(s))}</span>${chip(c.vals[i], null, tipOf(s, k))}</span>`).join("")}
      <span class="agree ${AGREE_CLASS[c.agree] || ""}">${c.agree === "conflict" ? "⚠ " : ""}${esc(c.text)}</span></div>`;
  }).join("");
  const missing = [];
  if (!p.res.ziwei) missing.push(T("紫微斗数要出生时间", "Zi Wei needs the birth time"));
  if (!p.res.qizheng) missing.push(T("七政四余要出生时间和纬度（排命宫）", "the Seven Governors need the birth time and latitude"));
  if (p.res.west && p.res.west.noHouses) missing.push(T("西洋占星没有出生时间时只看相位、不看宫位", "Western uses aspects only (no houses) without a birth time"));
  const details = F.SYSTEMS.map(s => {
    const r = p.res[s];
    if (!r) return "";
    const body = F.TOPICS.map(k => {
      const t = r.topics[k];
      if (!t.why.length) return "";
      return `<div class="t">${esc(F.topicName(k))} ${chip(t.v, null, tipOf(s, k))}</div>${t.why.map(w => `<div>· ${esc(w.text)}${w.v ? `<span class="v">${F.sgn(w.v)}</span>` : ""}</div>`).join("")}`;
    }).join("");
    return `<details class="sys"><summary>${esc(F.sysName(s))}${T(" 的理由", " — reasons")}</summary><div class="why">${body || T("没有特别的事", "Nothing notable")}</div></details>`;
  }).join("");
  $("fortuneBody").innerHTML = `<p class="ctx">${ctx}</p>
    ${missing.length ? `<p class="hint" style="margin-top:6px">${esc(missing.join(T("；", "; ")))}</p>` : ""}
    <div class="ftable" role="table">${head}${rows}</div>
    <div style="margin-top:10px">${details}</div>
    <p class="hint" style="margin-top:10px">${T("“有利 / 平 / 注意”只是方向，不是精确预测。鼠标停在上面（手机上点一下）可以看分数明细：哪些加分、哪些扣分、各多少，合计在 −2 到 +2 之间。同一件事几种方法说法相反时，不要只挑好听的信。", "Good / neutral / care are only directions, not precise predictions. Hover over one (tap on a phone) to see the score breakdown: what adds, what takes away and by how much; totals run from −2 to +2. When methods disagree, don't just believe the pleasant one.")}</p>`;
  renderSky();
}

// ---------- 本月星象 × 你的宫位：“上升X座月运”的算法（整宫制），换成这个人自己的上升 ----------
let skyOff = 0;   // 往前 / 往后翻几个月（不保存）
const withGong = s => s.endsWith("宫") ? s : s + "宫";   // 七政人事宫：“命宫”本身带“宫”，其他（财帛、田宅……）要补
const wsHouse = (lon, asc) => ((AS.signOf(lon) - AS.signOf(asc) + 12) % 12) + 1;   // 整宫制：上升所在的星座 = 第 1 宫
const skyDay = ms => { const d = new Date(ms); return en ? `${d.getDate()} ${GEP.fmt.monthName(d.getMonth() + 1)}` : `${d.getMonth() + 1} 月 ${d.getDate()} 日`; };
const skyTime = ms => { const d = new Date(ms); return `${skyDay(ms)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const signDeg = lon => `${AS.signName(AS.signOf(lon))} ${(AS.norm(lon) % 30).toFixed(0)}°`;
// 上升靠近星座交界时的提醒（出生时间早 / 晚 20 分钟以内就会换星座）
function edgeNote(e, who, asc) {
  const x = e.later && e.later.min <= 20 ? ["later", e.later] : e.earlier && e.earlier.min <= 20 ? ["earlier", e.earlier] : null;
  if (!x) return "";
  return T(`${who}的上升${signDeg(asc)}靠近星座交界：出生时间${x[0] === "later" ? "晚" : "早"} ${x[1].min} 分钟就是${AS.signName(x[1].sign)}。出生时间如果是约的（很多记录按 5 或 10 分钟取整），两个都看看。`,
           `${who}'s rising sign, ${signDeg(asc)}, sits near a sign boundary: ${x[1].min} min ${x[0]} it would be ${AS.signName(x[1].sign)}. If the birth time was rounded (many records round to 5 or 10 minutes), read both.`);
}
function renderSky() {
  const box = $("skyBody");
  if (!chart || st.per !== "month") { box.innerHTML = ""; return; }
  const ch = chart, now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() + skyOff, 1), to = new Date(now.getFullYear(), now.getMonth() + skyOff + 1, 1);
  const f0 = from.getTime(), t0 = to.getTime(), ev = F.skyEvents(f0, t0, 30 * 86400000);
  const P0 = AS.positions(f0).bodies;
  const ascB = ch.natal.pts.asc, rp = resolveRes();
  const ascR = ascB != null && rp && !rp.error ? AS.angles(ch.b.utc, rp.lat, rp.lng).asc : null;
  const showR = ascR != null && AS.signOf(ascR) !== AS.signOf(ascB);
  const hc = (lon, asc) => { const h = wsHouse(lon, asc); return `<span class="nw">${T(`第 ${h} 宫`, `House ${h}`)}</span> <span class="hint hm">${esc(T(HOUSE_MEAN[h][0], HOUSE_MEAN[h][1]))}</span>`; };
  const houseCells = lons => ascB == null ? "" : `<td class="hs">${lons.map(l => hc(l, ascB)).join("<br>→ ")}</td>${showR ? `<td class="hs">${lons.map(l => hc(l, ascR)).join("<br>→ ")}</td>` : ""}`;
  const rows = [];
  // 每颗星：月初在哪，这个月里换星座、转逆 / 转顺的日期
  for (const k of ["sun", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"]) {
    const mine = ev.filter(e => e.body === k && !e.ahead);
    const lons = [P0[k].lon, ...mine.filter(e => e.type === "ingress").map(e => e.sign * 30 + 0.5)];
    const bits = mine.map(e => e.type === "ingress" ? (e.back ? T(`${skyDay(e.ms)}退回${AS.signName(e.sign)}`, `back into ${AS.signName(e.sign)} ${skyDay(e.ms)}`) : T(`${skyDay(e.ms)}进入${AS.signName(e.sign)}`, `enters ${AS.signName(e.sign)} ${skyDay(e.ms)}`))
      : e.type === "retro" ? T(`${skyDay(e.ms)}开始逆行`, `turns retrograde ${skyDay(e.ms)}`) : T(`${skyDay(e.ms)}转顺行`, `turns direct ${skyDay(e.ms)}`));
    rows.push(`<tr><td><span class="glyph">${AS.glyph(k)}</span> <b>${esc(AS.bodyName(k))}</b></td><td class="ev">${esc(signDeg(P0[k].lon))}${P0[k].retro ? " ℞" : ""}${bits.length ? T("；", "; ") + esc(bits.join(T("；", "; "))) : ""}</td>${houseCells(lons)}</tr>`);
  }
  // 新月、满月（日食 / 月食）
  for (const e of ev.filter(e => e.type === "new" || e.type === "full")) {
    const lon = e.sign * 30 + e.deg;
    const name = e.type === "new" ? T(`新月${e.eclipse ? " · 日食" : ""}`, `New Moon${e.eclipse ? " · solar eclipse" : ""}`) : T(`满月${e.eclipse ? " · 月食" : ""}`, `Full Moon${e.eclipse ? " · lunar eclipse" : ""}`);
    rows.push(`<tr><td><b>${esc(name)}</b></td><td class="ev">${esc(skyTime(e.ms))} · ${esc(e.type === "full" ? T("月亮在", "Moon in ") : "")}${esc(signDeg(lon))}</td>${houseCells([lon])}</tr>`);
  }
  // 下个月头上的顺逆转向（预告）：例如火星快要逆行时，这个月就会慢下来
  for (const e of ev.filter(e => e.ahead)) {
    const lon = e.sign * 30 + e.deg;
    rows.push(`<tr><td><b>${T("预告", "Coming up")}</b></td><td class="ev">${esc(T(`${AS.bodyName(e.body)} ${skyDay(e.ms)}在${signDeg(lon)}${e.type === "retro" ? "开始逆行（这个月已经越走越慢）" : "转顺行"}`,
      `${AS.bodyName(e.body)} turns ${e.type === "retro" ? "retrograde" : "direct"} ${skyDay(e.ms)} at ${signDeg(lon)}${e.type === "retro" ? " (already slowing this month)" : ""}`))}</td>${houseCells([lon])}</tr>`);
  }
  const th = `<tr><th>${T("星", "Body")}</th><th>${T("这个月", "This month")}</th>${ascB == null ? "" : `<th>${esc(T(`出生地 · 上升${AS.signName(AS.signOf(ascB))}`, `Birthplace · ${AS.signName(AS.signOf(ascB))} rising`))}</th>`}${showR ? `<th>${esc(T(`${rp.label} · 上升${AS.signName(AS.signOf(ascR))}`, `${rp.label} · ${AS.signName(AS.signOf(ascR))} rising`))}</th>` : ""}</tr>`;
  // 七政四余的四余：和下面七政四余盘同一套宫制（恒星制 / 回归制）、同一个罗计定义
  let yu = "";
  if (ch.qz && ch.qz.ming) {
    const opt = { sidereal: ch.opt.sidereal !== false, newLuoJi: !!ch.opt.newLuoJi }, q = AS.qizheng(f0 + 15 * 86400000, null, null, opt);
    // 七政恒星宫和西洋星座相差多少度（宫界是“子宫起女宿二度”，所以不是印度占星常说的 24°）
    const gs = AS.gongOf(q.bodies.sun.lon, q.jde, true), off = Math.round(AS.norm(q.bodies.sun.lon - (gs.sign * 30 + gs.deg)));
    const list = ["ziqi", "yuebei", "luohou", "jidu"].map(k => { const b = q.bodies[k], br = b.gong.branch, h = ch.qz.houseOfBranch(br);
      return T(`${AS.QZ_BODIES[k][0]}在${CAL.BRANCHES[br]}宫 = 你的${withGong(AS.QZ_HOUSES[h][0])}${opt.sidereal ? `（西洋星座${signDeg(b.lon)}）` : ""}`,
               `${AS.QZ_BODIES[k][1]} in ${CAL.BRANCHES_PY[br]} = your ${AS.QZ_HOUSES[h][1]} house${opt.sidereal ? ` (tropical ${signDeg(b.lon)})` : ""}`); });
    yu = `<p style="font-size:13.5px;margin:10px 0 0"><b>${T("七政四余的四余", "The Four Remainders")}</b>${esc(T(`（${opt.sidereal ? "恒星制" : "回归制"}，罗睺 = ${opt.newLuoJi ? "升交点" : "降交点"}，跟着下面七政四余盘的设置）：`, ` (${opt.sidereal ? "sidereal" : "tropical"}, Luohou = ${opt.newLuoJi ? "ascending" : "descending"} node, as set in the Seven Governors chart below): `))}${esc(list.join(SEP))}</p>
      <p class="hint">${T(`四余走得慢，一年才换一两个宫，算是这个月的背景。四余要和七政用同一套宫制：这里的恒星宫和西洋星座差约 ${off}°，七政用西洋星座、紫气却按恒星宫算，常常会差出一宫。`,
        `The Remainders move slowly (a palace or two a year), so they're background. Keep them in the same frame as the seven bodies: the sidereal palaces here sit about ${off}° from the Western signs, so mixing frames often shifts a body by a whole palace.`)}</p>`;
  }
  // 看“上升X座”的月运，用哪一个上升
  let which = "";
  if (ascB != null) {
    const edges = [edgeNote(F.ascEdge(ch.b.utc, ch.place.lat, ch.place.lng), T("出生地", "Birthplace"), ascB)];
    if (ascR != null) edges.push(edgeNote(F.ascEdge(ch.b.utc, rp.lat, rp.lng), rp.label, ascR));
    which = `<p class="agree" style="margin:10px 0 0;font-size:13.5px"><b>${T("看“上升X座”的月运时：", "Reading 'X rising' monthly horoscopes: ")}</b>${T(`以<b>上升${AS.signName(AS.signOf(ascB))}</b>为主${showR ? `；长住${esc(rp.label)}可以把<b>上升${AS.signName(AS.signOf(ascR))}</b>当第二参考` : ""}。生日那天太阳回归盘的上升只管那一年的重心，不用来看月运（见第 4 步）。`,
      `go by <b>${AS.signName(AS.signOf(ascB))} rising</b>${showR ? `; living in ${esc(rp.label)}, use <b>${AS.signName(AS.signOf(ascR))} rising</b> as a second reference` : ""}. The solar-return rising sign only sets the theme of that year; it isn't used for monthly readings (see step 4).`)} ${esc(edges.filter(Boolean).join(" "))}</p>`;
  }
  const title = en ? `The sky in ${GEP.fmt.monthName(from.getMonth() + 1)} ${from.getFullYear()} × your houses` : `${from.getFullYear()} 年 ${from.getMonth() + 1} 月的星象 × 你的宫位`;
  box.innerHTML = `<div class="seg-row" style="justify-content:space-between;margin-top:18px"><h3 style="margin:0">${esc(title)}</h3>
      <div class="seg-row"><button type="button" class="btn small" data-sky="-1">‹ ${T("上个月", "Previous")}</button>${skyOff ? `<button type="button" class="btn small" data-sky="0">${T("本月", "This month")}</button>` : ""}<button type="button" class="btn small" data-sky="1">${T("下个月", "Next")} ›</button></div></div>
    <p class="hint" style="margin-top:6px">${T("“上升X座月运”就是这样算的：把上升星座当第 1 宫，行星走到哪个星座就算哪一宫（整宫制）。这里换成你自己的上升，日期按这台设备的时区。上面的打分用普拉西度分宫，偶尔会和这里差一宫。",
      "This is how 'X rising' monthly horoscopes work: the rising sign is house 1 and each sign is one house (whole-sign houses). Here it uses your own rising sign; dates are in this device's time zone. The scores above use Placidus houses, which can differ by one house.")}</p>
    ${ascB == null ? `<p class="hint">${T("没有出生时间或出生地纬度：只列星象，不分宫。", "No birth time or latitude: positions only, no houses.")}</p>` : ""}
    <div class="tablewrap"><table class="t sky">${th}${rows.join("")}</table></div>${yu}${which}`;
  box.onclick = e => { const b = e.target.closest("[data-sky]"); if (!b) return; skyOff = b.dataset.sky === "0" ? 0 : skyOff + Number(b.dataset.sky); renderSky(); };
}

// ---------- 个人风水、择日、找房 ----------
function huntCandidates() {
  try {
    const s = JSON.parse(localStorage.getItem(HUNT_STORE) || "null");
    if (!s || !s.regions) return [];
    const out = [];
    // 买房的候选（regions[州].candidates）和租房的候选（regions[州].rent.candidates，2026-12-07 加入，标 rent: true）
    for (const [code, r] of Object.entries(s.regions))
      for (const [list, rent] of [[r.candidates, false], [r.rent && r.rent.candidates, true]])
        for (const c of (list || [])) if (c.pt) out.push({ ...c, region: code, rent });
    return out;
  } catch (e) { return []; }
}
function renderHome() {
  const ch = chart, flip = !!st.dirFlip, rows = F.directions(ch, flip);
  const cellTxt = c => c ? `<span class="pill ${c.v >= 0.5 ? "good" : c.v <= -0.5 ? "bad" : ""}">${esc(c.text)}</span>` : `<span class="hint">—</span>`;
  // 合起来：多数说了算，但把唱反调的方法点名；一好一坏打平才算“说法不一”
  const SYS3 = { bazhai: T("八宅", "Ming Gua"), bazi: T("八字", "BaZi"), ziwei: T("紫微", "Zi Wei") };
  const dissent = (r, sign) => Object.entries(r.cells).filter(([, c]) => c && (sign > 0 ? c.v >= 0.5 : c.v <= -0.5)).map(([k]) => SYS3[k]).join(SEP);
  const verdict = r => {
    if (r.pos >= 2 && !r.neg) return `<span class="pill good">${T("首选", "best")}</span>`;
    if (r.neg >= 2 && !r.pos) return `<span class="pill bad">${T("避开", "avoid")}</span>`;
    if (r.pos > r.neg && r.neg) return `<span class="pill good">${T("可以", "fine")}</span> <span class="hint">${T(`（${dissent(r, -1)}不赞成）`, `(${dissent(r, -1)} disagrees)`)}</span>`;
    if (r.neg > r.pos && r.pos) return `<span class="pill bad">${T("少用", "weak")}</span> <span class="hint">${T(`（${dissent(r, 1)}说好）`, `(${dissent(r, 1)} likes it)`)}</span>`;
    if (r.conflict) return `<span class="pill conf">${T("⚠ 说法不一", "⚠ mixed")}</span>`;
    return r.total >= 0.8 ? `<span class="pill good">${T("可以", "fine")}</span>` : r.total <= -0.8 ? `<span class="pill bad">${T("少用", "weak")}</span>` : `<span class="hint">${T("平", "neutral")}</span>`;
  };
  const rank = r => (r.pos - r.neg) * 2 + r.total;
  const sorted = [...rows].sort((a, b) => rank(b) - rank(a));
  const dirTable = `<div class="tablewrap"><table class="t dtable"><tr><th>${T("方位", "Direction")}</th><th>${T("八宅命卦", "Ming Gua")}</th><th>${T("八字五行", "BaZi element")}</th><th>${T("紫微", "Zi Wei")}</th><th>${T("合起来", "Together")}</th></tr>
    ${sorted.map(r => `<tr><td><b>${F.dirName(r.d)}</b></td><td>${cellTxt(r.cells.bazhai)}</td><td>${cellTxt(r.cells.bazi)}</td><td>${cellTxt(r.cells.ziwei)}</td><td>${verdict(r)}</td></tr>`).join("")}</table></div>`;
  // 今年方位
  const ys = F.yearSectors(Date.now(), flip), nat = ch.b.pillars;
  const secs = [[ys.taisui, T("太岁", "Tai Sui")], [ys.suipo, T("岁破", "Year Breaker")], [ys.sansha, T("三煞", "Three Killings")], [ys.wuhuang, T("五黄", "Five Yellow")], [ys.erhei, T("二黑", "Two Black")]]
    .filter(([d]) => d != null).map(([d, n]) => `${n} ${F.dirName(d)}`);
  const clash = F.chong(nat.year.branch, ys.gz.branch), same = nat.year.branch === ys.gz.branch;
  // 择日
  const now = new Date(), mOff = st.dayMonth || 0, md = new Date(now.getFullYear(), now.getMonth() + mOff, 1);
  const pk = F.pickDays(ch, md.getFullYear(), md.getMonth() + 1);
  if (!mOff) {   // 这个月已经过去的日子不列
    const today = now.getDate();
    pk.best = pk.best.filter(x => x.d >= today);
    pk.avoid = pk.avoid.filter(x => x.d >= today);
  }
  const dayCard = x => `<div class="day ${x.avoid ? "" : "good"}"><b>${md.getMonth() + 1}/${x.d}</b> ${T("周", "")}${WEEK[x.date.getDay()]} · ${esc(en ? CAL.gzText(x.P.day) : x.P.day.name)} · ${esc(x.jcName)}
    <div>${x.good.map(esc).join(SEP)}${x.bad.length ? `<div class="hint">${x.bad.map(esc).join(SEP)}</div>` : ""}</div></div>`;
  // 找房候选（合并风水页保存的手动朝向覆盖）
  const FS = window.FengShui;
  const cands = huntCandidates().map(c => {
    const ov = FS && FS.hhOverride ? FS.hhOverride(c.id) : null;
    if (ov && ov.facing != null && c.fengshui && c.fengshui.fs) {
      return { ...c, fengshui: { ...c.fengshui, fs: { ...c.fengshui.fs, facing: ov.facing } } };
    }
    return c;
  });
  const fits = cands.map(c => ({ c, std: F.houseFit(ch, c, false), flp: F.houseFit(ch, c, true) })).filter(x => x.std);
  fits.sort((a, b) => b.std.total - a.std.total);
  const hhHtml = !cands.length
    ? `<p class="hint">${T("找房页还没有候选房源。在找房页加入看中的房子、等“风水”那一行查完，这里就会按这个人的命盘排出最合适的。", "No candidate homes yet. Add homes on the Home finder page; once their feng shui check finishes, they'll be ranked here for this person.")} <a href="househunt.html">${T("去找房页 →", "Home finder →")}</a></p>`
    : !fits.length ? `<p class="hint">${T(`找房页有 ${cands.length} 个候选房源，但风水（朝向）还没查完。打开找房页等一会儿，再回来看。`, `${cands.length} candidate homes, but their feng shui (facing) isn't checked yet. Open the Home finder and wait a moment, then come back.`)} <a href="househunt.html">${T("去找房页 →", "Home finder →")}</a></p>`
    : `<div class="hh">${fits.map(({ c, std: s, flp: f }) => `<div class="hh-card"><div class="top"><span><b>${esc(c.address || "")}</b>${c.rent ? ` <span class="hint">${T("（租房）", "(rental)")}</span>` : ""}</span>
        <span>${T("人宅配合", "Personal fit")} ${chip(s.total / 2, null, tipHtml(T(`人宅配合 · ${c.address || ""}`, `Personal fit · ${c.address || ""}`), { v: s.total, why: s.notes }, 2))} <span class="hint">${T("对调", "flipped")} ${F.sgn(f ? f.total : 0)}</span> · ${T("房子风水", "House feng shui")} ${s.houseScore != null ? s.houseScore : "—"}${T(" 分", "")}</span></div>
        <div class="hint">${T(`坐${F.dirName(s.sitDir)}朝${F.dirName(s.faceDir)}`, `sits ${F.dirName(s.sitDir)}, faces ${F.dirName(s.faceDir)}`)}${s.conflict ? ` · <span class="agree conflict">${T("⚠ 几种方法说法不一", "⚠ methods disagree")}</span>` : ""}</div>
        <ul>${s.notes.map(n => `<li>${esc(n.text)} <span class="hint">${F.sgn(n.v)}</span></li>`).join("")}</ul>
        <div class="ctl" style="margin-top:6px"><a class="btn small" href="fengshui.html?hh=${encodeURIComponent(c.id)}">${T("风水详情 →", "Feng shui details →")}</a>
          <a class="btn small" href="househunt.html#cand-${encodeURIComponent(c.id)}">${T("在找房页看 →", "On the Home finder →")}</a></div></div>`).join("")}</div>
      ${cands.length > fits.length ? `<p class="hint" style="margin-top:6px">${T(`另有 ${cands.length - fits.length} 个候选房源的风水（朝向）还没查完，查完后会出现在这里。`, `${cands.length - fits.length} more candidate(s) are still waiting for their feng shui (facing) check.`)}</p>` : ""}`;
  $("cHome").innerHTML = `<h2><span class="step">3</span>${T("个人风水：方位、今年宜忌、搬家签约的日子、看中的房子", "Personal feng shui: directions, this year, moving days, your shortlisted homes")}</h2>
    <div class="seg-row" style="margin:8px 0 6px"><div class="seg" id="dirSeg" role="group" aria-label="${T("读法", "Reading")}">
      <button type="button" data-v="std">${T("不对调（主看）", "Standard (main)")}</button><button type="button" data-v="flip">${T("南北对调（参考）", "North–south flipped")}</button></div>
      <span class="hint">${T("房子在南半球时，风水页默认以“不对调”为主（那里可以换），“对调”作参考（两种都说好的方位最可信）。这个人的八字两栏一样，按第 1 步选的南半球算法。", "For homes in the southern hemisphere the Feng shui page leads with the standard reading by default (you can switch there), with the flipped one as a cross-check. This person's BaZi is the same in both columns, using the southern-hemisphere method chosen in step 1.")}</span></div>
    ${ch.kua ? `<p style="font-size:14px;margin:6px 0">${T(`命卦 <b>${esc(ch.kua.name)}</b>，${esc(ch.kua.groupName)}：住“${ch.kua.group === "east" ? "东四宅（坐北、东、东南、南）" : "西四宅（坐西、西北、西南、东北）"}”最配；大门、床头、书桌朝生气、天医、延年方最好。`,
      `Ming Gua <b>${esc(ch.kua.name)}</b>, ${esc(ch.kua.groupName)}: best suited to ${ch.kua.group === "east" ? "East-group homes (sitting N, E, SE or S)" : "West-group homes (sitting W, NW, SW or NE)"}; face the door, bed head and desk toward Sheng Qi, Tian Yi or Yan Nian.`)}</p>` : `<p class="hint">${T("选了性别才能算八宅命卦。", "Choose a gender to get the Ming Gua.")}</p>`}
    ${dirTable}
    <p class="hint" style="margin-top:6px">${T("八宅看出生年和性别；八字看方位的五行是不是喜用神；紫微看命盘里财禄、吉方、文昌和化忌的方位。三种方法看法不同很正常——表里“说法不一”的方位，不要只因为一种方法说好就用。", "Ming Gua uses birth year and gender; BaZi asks whether the direction's element is favourable; Zi Wei uses the sectors of wealth, support, study and Ji in your chart. Disagreement is normal — don't pick a 'mixed' direction just because one method likes it.")}</p>
    <h3>${T(`${ys.fy} 年（${ys.gz.name}${CAL.zodiac(ys.gz.branch)}年）方位宜忌`, `${ys.fy} (${CAL.gzText(ys.gz)}) directions to treat gently`)}</h3>
    <p style="font-size:14px;margin:4px 0">${esc(secs.join(SEP))}</p>
    <p class="hint">${T("传统做法：今年在这几个方位尽量不动土、不大装修；搬家时新家大门不正对这些方向更稳。立春换年。", "Traditionally, avoid digging or major renovation in these sectors this year, and prefer a new home whose front door doesn't face them. The year changes at Lichun (~4 Feb).")}
      ${clash ? `<br><span class="error">${T(`你属${CAL.zodiac(nat.year.branch)}，今年冲太岁：买房、搬家更要挑日子，签约前多核对。`, `Your zodiac (${CAL.zodiac(nat.year.branch)}) clashes with this year: choose dates for moving or signing carefully.`)}</span>` : same ? `<br><span class="error">${T("今年是你的本命年：大事求稳。", "It's your own zodiac year: keep big moves steady.")}</span>` : ""}</p>
    <h3>${T("搬家、入宅、签约的日子", "Days for moving in or signing")}</h3>
    <div class="seg-row"><div class="seg" id="monSeg" role="group" aria-label="${T("月份", "Month")}">
      ${[0, 1, 2].map(i => { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); return `<button type="button" data-v="${i}">${en ? GEP.fmt.monthName(d.getMonth() + 1) + " " + d.getFullYear() : `${d.getMonth() + 1} 月`}</button>`; }).join("")}</div>
      ${pk.mercuryRetroAny ? `<span class="hint">${T(`本月有 ${pk.mercuryRetroDays.length} 天处于水星逆行：签合同多核对条款。`, `Mercury is retrograde on ${pk.mercuryRetroDays.length} day(s) this month: read contracts twice.`)}</span>` : ""}</div>
    ${pk.best.length ? `<div class="days">${pk.best.map(dayCard).join("")}</div>` : `<p class="hint">${T("这个月没有特别合适的日子，可以看下个月。", "No standout days this month — try the next one.")}</p>`}
    <p class="hint" style="margin-top:6px">${T(`避开：${pk.avoid.map(x => `${x.d} 日`).join("、") || "无"}（岁破、月破、冲生肖或冲日柱）。按建除十二神、你的喜用/次喜五行、日支相合、旬空、天乙贵人/禄神/驿马、逐日水逆和紫微流日田宅宫挑选；重要日子可以再找专业择日核对。`,
      `Avoid: ${pk.avoid.map(x => x.d).join(", ") || "none"} (year/month breaker, or clashing your zodiac or day pillar). Scored using the 12 day officers, primary/secondary favourable elements, day-branch harmony, Xunkong empty branches, Tianyi/Lucun/Yima, daily Mercury retrograde and the Zi Wei daily property palace — check important dates with a professional.`)}</p>
    <h3>${T("找房页的候选房源 × 这个人", "Home finder candidates × this person")}</h3>
    ${hhHtml}
    <p class="hint" style="margin-top:8px">${T("想看某一间房的飞星、峦头和全家分房：点“风水详情”。风水页用同一份出生资料（勾选“记住”时）。", "For flying stars, surroundings and room-by-room advice for a home, open 'Feng shui details'. The Feng shui page uses the same birth details (when 'Remember' is ticked).")}
      <a href="fengshui.html">${T("打开风水页 →", "Open Feng shui →")}</a></p>`;
  seg($("dirSeg"), flip ? "flip" : "std");
  onSeg($("dirSeg"), v => { st.dirFlip = v === "flip"; saveSt(); renderHome(); });
  seg($("monSeg"), String(mOff));
  onSeg($("monSeg"), v => { st.dayMonth = Number(v); saveSt(); renderHome(); });
}

// ---------- 居住地 ----------
const HOUSE_MEAN = [null, ["自己、身体、给人的印象", "self, body, first impressions"], ["收入、钱财", "income and money"], ["学习、沟通、短途", "learning, talk, short trips"],
  ["家、房子、家人", "home, property, family"], ["恋爱、子女、乐趣", "romance, children, fun"], ["日常工作、健康", "daily work and health"],
  ["伴侣、合作", "partners and agreements"], ["共同财产、贷款、深层变化", "shared money, loans, deep change"], ["远方、深造、出国", "travel abroad, higher study"],
  ["事业、名声", "career and standing"], ["朋友、团体、愿望", "friends, groups, hopes"], ["休息、内心、幕后", "rest, inner life, behind the scenes"]];
const ANGLE_MEAN = { sun: ["自信、被看见", "confidence, visibility"], moon: ["家、情绪、归属感", "home, feelings, belonging"], mercury: ["学习、沟通、交易", "study, talk, trade"],
  venus: ["人缘、享受、感情", "warmth, pleasure, love"], mars: ["冲劲足，也容易起冲突", "drive — and friction"], jupiter: ["机会、扩张、贵人", "opportunity, growth, luck"],
  saturn: ["责任、压力、要靠苦干", "duty, pressure, hard work"], uranus: ["变动多、意外", "sudden change"], neptune: ["理想化、也容易迷惘", "ideals — and confusion"], pluto: ["深刻的转变", "deep transformation"] };
const ANGLE_NAME = { asc: ["上升", "rising"], dsc: ["下降", "setting"], mc: ["天顶", "midheaven"], ic: ["天底", "IC"] };
function resolveRes() {
  const r = st.res || {};
  if (!r.place) return null;
  const x = B.resolve({ place: r.place, off: r.off, lng: r.lng, clat: r.lat, dist: "", plng: "", plat: "", plabel: "" });
  if (x.error) return { error: T("请填居住地的时区（例如珀斯是 +8）", "Enter the time zone (e.g. +8 for Perth)") };
  if (x.lat == null || x.lng == null) return { error: T("请填居住地的经纬度", "Enter the latitude and longitude") };
  if (r.place === "custom") x.label = T("居住地", "your home");
  return x;
}
function setupRes() {
  const r = st.res || (st.res = { place: "" });
  $("rPlace").innerHTML = `<option value="">${T("还没选：选你现在或以后长住的城市", "Not chosen — pick where you live or will live")}</option>` +
    B.PLACES.map((g, gi) => `<optgroup label="${esc(T(g[0], g[1]))}">${g[2].map((p, i) =>
      `<option value="${gi}:${i}"${r.place === `${gi}:${i}` ? " selected" : ""}>${esc(T(p[0], p[1]))}</option>`).join("")}</optgroup>`).join("") +
    `<option value="custom"${r.place === "custom" ? " selected" : ""}>${T("其他地方（自己填时区和经纬度）", "Somewhere else (enter time zone and coordinates)")}</option>`;
  $("rowRCustom").hidden = r.place !== "custom";
  $("rOff").value = r.off ?? ""; $("rLng").value = r.lng ?? ""; $("rLat").value = r.lat ?? "";
  const upd = () => { saveSt(); if (chart) { renderRes(); renderSky(); } };
  $("rPlace").addEventListener("change", () => { st.res.place = $("rPlace").value; $("rowRCustom").hidden = st.res.place !== "custom"; upd(); });
  const cleanRDec = v => String(v ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[。．]/g, ".").replace(/[＋]/g, "+").replace(/[－—]/g, "-").replace(/[,，\s]+/g, "");
  for (const [id, k] of [["rOff", "off"], ["rLng", "lng"], ["rLat", "lat"]]) $(id).addEventListener("change", () => { const s = cleanRDec($(id).value); st.res[k] = s; $(id).value = s; upd(); });
}
// 本命盘、搬迁盘、太阳回归盘的上升各管什么：看“上升X座”运势时到底用哪一个
function whichAscHtml(ch, rp, w, sr, birthAsc, relocAsc) {
  const nat = ch.natal, bp = ch.place, DAYMS = 86400000;
  const nextMs = F.solarReturn(ch.b.utc, nat.pts.sun, sr.ms + 380 * DAYMS), nextAsc = AS.angles(nextMs, rp.lat, rp.lng).asc;
  const loc = ms => new Date(ms + CAL.tzOffsetMin(rp.tz, ms) * 60000).toISOString().slice(0, 10);
  const srAsc = sr.here.pts.asc, srSign = AS.signName(AS.signOf(srAsc)), moved = birthAsc !== relocAsc;
  const hN = wsHouse(srAsc, nat.pts.asc), hR = wsHouse(srAsc, w.rel.pts.asc);
  const shift = (AS.signOf(nat.pts.asc) - AS.signOf(w.rel.pts.asc) + 12) % 12, eg = ((10 - 1 + shift) % 12) + 1;
  const edges = [edgeNote(F.ascEdge(ch.b.utc, bp.lat, bp.lng), T("出生地", "Birthplace"), nat.pts.asc), edgeNote(F.ascEdge(ch.b.utc, rp.lat, rp.lng), rp.label, w.rel.pts.asc)].filter(Boolean);
  const row = (name, sub, asc, span, use) => `<tr><td><b>${name}</b><br><span class="hint">${sub}</span></td><td class="num">${esc(signDeg(asc))}</td><td>${span}</td><td>${use}</td></tr>`;
  return `<h3>${T("看“上升X座”运势时，用哪一个上升？", "Which rising sign do you read 'X rising' horoscopes for?")}</h3>
    <div class="tablewrap"><table class="t"><tr><th>${T("盘", "Chart")}</th><th>${T("上升", "Rising")}</th><th>${T("管多久", "Covers")}</th><th>${T("怎么用", "How to use it")}</th></tr>
    ${row(T("本命盘", "Natal chart"), esc(T(`${bp.label}，出生那一刻`, `${bp.label}, the birth moment`)), nat.pts.asc, T("一辈子", "Your whole life"),
      esc(T(`主看。“上升X座”的月运、年运看“上升${birthAsc}”那一篇。`, `Main. Read the '${birthAsc} rising' horoscopes.`)))}
    ${row(T("搬迁盘", "Relocated chart"), esc(T(`同一个出生时刻，换成${rp.label}`, `same birth moment, cast for ${rp.label}`)), w.rel.pts.asc, esc(T(`住在${rp.label}的这些年`, `While you live in ${rp.label}`)),
      esc(moved ? T(`参考。每颗行星落进的宫会挪一挪（例如本命第 10 宫的星，在这里算第 ${eg} 宫）；“上升${relocAsc}”那一篇可以当第二参考。`, `Reference. Every planet's house shifts (e.g. natal house 10 counts as house ${eg} here); the '${relocAsc} rising' horoscope is a second reference.`)
        : T("和本命盘同一个上升，不用另看。", "Same rising sign as the natal chart.")))}
    ${row(T("太阳回归盘", "Solar return"), esc(T(`生日 ${loc(sr.ms)}，人在${rp.label}`, `birthday ${loc(sr.ms)}, spent in ${rp.label}`)), srAsc, `${loc(sr.ms)} → ${loc(nextMs)}`,
      esc(T(`只看这一年的重心，不代替你的上升星座。回归上升${srSign}落在你本命的第 ${hN} 宫${moved ? `、搬迁盘的第 ${hR} 宫` : ""}（整宫制）：这一年“${HOUSE_MEAN[hN][0]}”${moved ? `和“${HOUSE_MEAN[hR][0]}”` : ""}方面的事比较突出。`,
        `Only the theme of this year; it doesn't replace your rising sign. The return's ${srSign} rising falls in your natal house ${hN}${moved ? ` and relocated house ${hR}` : ""} (whole-sign): ${HOUSE_MEAN[hN][1]}${moved ? ` and ${HOUSE_MEAN[hR][1]}` : ""} come forward this year.`)))}
    ${row(T("下一次太阳回归", "Next solar return"), esc(T(`假设下个生日也在${rp.label}过`, `assuming you're in ${rp.label} again`)), nextAsc, esc(T(`${loc(nextMs)} 起一年`, `A year from ${loc(nextMs)}`)),
      esc(T("每年生日都会换一个，所以它不能当“上升星座”用。", "It changes every birthday, so it can't serve as your rising sign.")))}
    </table></div>
    <p class="agree" style="margin:8px 0 0;font-size:14px"><b>${T("结论：", "In short: ")}</b>${esc(T(`看“上升X座”的月运，以上升${birthAsc}为主${moved ? `，上升${relocAsc}为辅` : ""}；回归盘的上升${srSign}只管 ${loc(sr.ms)} 到 ${loc(nextMs)} 这一年的主题。`,
      `for 'X rising' monthly horoscopes go by ${birthAsc} rising${moved ? `, with ${relocAsc} rising as a second reference` : ""}; the return's ${srSign} rising only sets the theme from ${loc(sr.ms)} to ${loc(nextMs)}.`))}${edges.length ? " " + esc(edges.join(" ")) : ""}</p>`;
}
function renderRes() {
  const ch = chart, rp = resolveRes();
  const rel = rp && !rp.error ? F.residence(ch, rp) : null, w = rel && rel.west;
  const relocAsc = w ? AS.signName(AS.signOf(w.rel.pts.asc)) : null, birthAsc = ch.natal.pts.asc != null ? AS.signName(AS.signOf(ch.natal.pts.asc)) : null;
  // 哪些会变、哪些不变
  const rows = [
    [T("八字", "BaZi"), T("四柱（按出生地的真太阳时）、喜用神、大运；流年、流月的干支（按节气，全世界同一时刻交接）", "The four pillars (birthplace solar time), favourable elements, luck pillars; the year and month pillars (solar terms change at the same instant worldwide)"),
      T("流日按当地日期换日；居住地在出生地的哪个方向、冷暖如何，对喜用有没有帮助；南半球“月令对调”一派会把当地流月对调（有争议）", "The day pillar follows your local date; the direction and climate of where you live versus your favourable elements; the southern 'month flip' school flips the local month pillar (disputed)")],
    [T("紫微斗数", "Zi Wei"), T("命盘、大限、流年、流月（按农历）", "The chart, decades, yearly and monthly palaces (Chinese calendar)"),
      T("流日按当地日期；适不适合离乡发展看本命的迁移宫（命里就有，不是搬家后才变）", "Daily palaces follow your local date; whether life away from home suits you is read from the natal Travel palace (already in the chart)")],
    [T("七政四余", "Seven Governors"), T("命宫、命度、各星宿度按出生时刻和出生地；行运星的位置全世界一样", "Life palace and mansions from the birth moment and place; transiting positions are the same everywhere"),
      T(`传统不做“搬迁盘”；有人借用西洋做法，按居住地重排命宫${rel && rel.qzReloc ? `（参考：会变成${T(CAL.BRANCHES[rel.qzReloc.branch] + "宫", CAL.BRANCHES_PY[rel.qzReloc.branch])}）` : ""}`,
        `Traditionally no relocation; some borrow the Western idea and recast the Life palace for where you live${rel && rel.qzReloc ? ` (for reference: ${CAL.BRANCHES_PY[rel.qzReloc.branch]})` : ""}`)],
    [T("西洋占星", "Western"), T("本命盘（太阳、月亮星座等）；行运行星的位置全世界一样", "The natal chart (Sun and Moon signs etc.); transiting planets are the same everywhere"),
      T(`搬迁盘：同一个出生时刻换成居住地，上升、天顶和宫位会变${relocAsc && birthAsc ? `（上升${birthAsc} → ${relocAsc}）` : ""}；太阳回归盘按生日那天人在哪里`,
        `Relocated chart: the same birth moment cast for where you live changes the rising sign, midheaven and houses${relocAsc && birthAsc ? ` (rising ${birthAsc} → ${relocAsc})` : ""}; the solar return depends on where you are on your birthday`)],
    [T("风水", "Feng shui"), T("八宅命卦（出生年和性别）", "Ming Gua (birth year and gender)"),
      T("房子的方位要不要南北对调、今年太岁三煞的方位对调（第 3 步和风水页已经并排算）", "Whether a home's directions and this year's sectors flip in the south (step 3 and the Feng shui page show both)")]];
  const table = `<div class="tablewrap"><table class="t"><tr><th>${T("方法", "Method")}</th><th>${T("不会因为搬家改变", "Fixed at birth")}</th><th>${T("跟着居住地变（或有争议）", "Follows where you live (or disputed)")}</th></tr>
    ${rows.map(r => `<tr><td><b>${r[0]}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("")}</table></div>`;
  if (!rp || rp.error) {
    $("resBody").innerHTML = `${rp && rp.error ? `<p class="error">${esc(rp.error)}</p>` : `<p class="hint" style="margin-top:8px">${T("先在上面选居住地，下面会算出对这个人的具体影响。", "Choose where you live above to see the effect for this person.")}</p>`}
      <h3>${T("哪些会变、哪些不变", "What changes and what doesn't")}</h3>${table}`;
    return;
  }
  const bp = ch.place, ITEM = { dir: T("八字 · 方位", "BaZi · direction"), climate: T("八字 · 冷暖（调候）", "BaZi · climate"), ziwei: T("紫微 · 迁移宫", "Zi Wei · Travel palace"), west: T("西洋 · 搬迁盘", "Western · relocated chart") };
  const hd = Math.abs(rel.tzDiffMin) / 60, hdTxt = Number.isInteger(hd) ? String(hd) : hd.toFixed(1);
  const tz = rel.tzDiffMin ? T(`居住地的钟表比出生地${rel.tzDiffMin > 0 ? "快" : "慢"} ${hdTxt} 小时`, `clocks there are ${hdTxt} h ${rel.tzDiffMin > 0 ? "ahead of" : "behind"} your birthplace`) : T("两地现在没有时差", "no time difference now");
  const head = rel.km != null
    ? (rel.km < 50 ? T(`居住地就在出生地（${esc(rp.label)}）附近：方位、冷暖没有变化，下面主要看西洋搬迁盘的细微差别。`, `You live near your birthplace (${esc(rp.label)}): direction and climate don't change.`)
      : T(`从${esc(bp.label)}到${esc(rp.label)}：在地图上往<b>${F.dirName(rel.dir)}</b>约 ${Math.round(rel.km).toLocaleString()} 公里${rel.crossEq ? `，跨过赤道到了<b>${rp.lat < 0 ? "南" : "北"}半球</b>` : ""}；${tz}。`,
          `From ${esc(bp.label)} to ${esc(rp.label)}: about ${Math.round(rel.km).toLocaleString()} km <b>${F.dirName(rel.dir)}</b> on the map${rel.crossEq ? `, across the equator into the <b>${rp.lat < 0 ? "southern" : "northern"} hemisphere</b>` : ""}; ${tz}.`))
    : T(`出生地没有经纬度，算不了方向和冷暖；在第 1 步选城市或填经纬度。`, `The birthplace has no coordinates, so direction and climate can't be worked out — choose a city in step 1.`);
  const cards = rel.items.map(x => `<div class="sum-card"><div class="h">${ITEM[x.key]}</div><div style="margin:2px 0 4px">${chip(x.v, null, tipHtml(ITEM[x.key], { v: x.v, why: [{ v: x.v, text: x.text }] }))}</div>${esc(x.text)}</div>`).join("");
  const names = sign => rel.items.filter(x => sign > 0 ? x.v >= 0.5 : x.v <= -0.5).map(x => ITEM[x.key]).join(SEP);
  const verdict = {
    good: T("几种方法都说这个居住地对你有帮助。", "Several methods say this place helps you."),
    "lean-good": T(`${names(1)}说有帮助，其他看是平的。`, `${names(1)} says it helps; the others are neutral.`),
    bad: T("几种方法都说这个居住地不太帮你，在这里更要顺势、稳着来。", "Several methods say this place doesn't help much — go steadily."),
    "lean-bad": T(`${names(-1)}说不太帮你，其他看是平的。`, `${names(-1)} says it doesn't help much; the others are neutral.`),
    mixed: T(`说法不一：${names(1)}说有帮助，${names(-1)}说不太帮你——两边都看看，不要只听好的。`, `Mixed: ${names(1)} says it helps, ${names(-1)} says it doesn't — keep both in mind.`),
    flat: T("几种方法看都差不多：住在哪里对你影响不大，主要还是看本命和大运。", "Broadly neutral: where you live matters little here; the natal chart and luck pillars carry the weight.")
  }[rel.verdict];
  // 南半球流月对调
  const monthsHtml = rel.months ? `<h3>${T("住在南半球：流月要不要对调（有争议的一派）", "Living in the south: should the month pillar flip? (a disputed school)")}</h3>
    <p class="hint">${T("流年、流月的干支按节气交接，全世界一样，主看“不对调”（第 2 步也是这样算的）。南半球“月令对调”一派认为在南半球过日子，季节相反，当地的月气要换成对冲的地支（寅↔申、卯↔酉……）。下面把两种算法并排，两种都说好的月份最可信。",
      "Year and month pillars change with the solar terms, the same worldwide; the standard reading (used in step 2) doesn't flip. The southern 'month flip' school says that living south of the equator the seasons reverse, so the local month branch swaps with its opposite (Yin↔Shen, Mao↔You…). Both are shown; months both readings like are the most reliable.")}</p>
    <div class="tablewrap"><table class="t"><tr><th>${T("月份", "Month")}</th><th>${T(`${esc(rp.label)}的季节`, `Season in ${esc(rp.label)}`)}</th><th>${T("流月（主看）", "Month pillar (main)")}</th><th>${T("对调后（参考）", "Flipped (reference)")}</th></tr>
    ${rel.months.map(x => `<tr><td class="num">${en ? GEP.fmt.monthName(x.dt.getMonth() + 1) + " " + x.dt.getFullYear() : `${x.dt.getFullYear()} 年 ${x.dt.getMonth() + 1} 月`}</td><td>${esc(x.season)}</td>
      <td>${esc(en ? CAL.gzText(x.std) : x.std.name)} ${chip(x.vStd, null, tipHtml(T(`八字 · 整体 · ${x.std.name}月（不对调）`, `BaZi · overall · ${CAL.gzText(x.std)} month (standard)`), x.tStd))}</td><td>${esc(en ? CAL.gzText(x.flip) : x.flip.name)} ${chip(x.vFlip, null, tipHtml(T(`八字 · 整体 · ${x.flip.name}月（对调后）`, `BaZi · overall · ${CAL.gzText(x.flip)} month (flipped)`), x.tFlip))}${(x.vStd >= 0.5 && x.vFlip <= -0.5) || (x.vStd <= -0.5 && x.vFlip >= 0.5) ? ` <span class="pill conf">${T("相反", "opposite")}</span>` : ""}</td></tr>`).join("")}</table></div>` : "";
  // 紫微迁移宫
  const zwHtml = rel.zw ? `<h3>${T("紫微：迁移宫（在外地、离乡发展）", "Zi Wei: the Travel palace (life away from home)")}</h3>
    <p style="font-size:14px;margin:4px 0">${chip(rel.zw.v, null, tipHtml(ITEM.ziwei, { v: rel.zw.v, why: [{ v: rel.zw.v, text: rel.items.find(x => x.key === "ziwei").text }] }))} ${esc(rel.items.find(x => x.key === "ziwei").text)}</p>
    <p class="hint">${T(`紫微斗数不因搬家重排命盘：迁移宫是命里本来就有的“出外运”。${rel.zw.dx ? `现在走的大限在${esc(rel.zw.dx.palaceZh)}宫（${rel.zw.dx.daxian[0]}–${rel.zw.dx.daxian[1]} 岁）${rel.zw.dx.palaceId === "qianyi" ? "，正好是迁移宫，这十年外出、移居的事特别多" : rel.zw.dx.palaceId === "ming" ? "，是命宫，这十年看自己" : ""}。` : ""}流日按你所在地的日期换日。`,
      `Zi Wei doesn't recast the chart when you move: the Travel palace is the 'luck abroad' you were born with.${rel.zw.dx ? ` Your current decade is in the ${esc(rel.zw.dx.palaceEn)} palace (ages ${rel.zw.dx.daxian[0]}–${rel.zw.dx.daxian[1]})${rel.zw.dx.palaceId === "qianyi" ? " — the Travel palace itself, a decade of moves and life abroad" : ""}.` : ""} Daily palaces follow your local date.`)}</p>` : "";
  // 西洋：搬迁盘、太阳回归
  let westHtml = "";
  if (w) {
    const nat = ch.natal, hB = n => nat.houses ? AS.houseOf(nat.pts[n], nat.houses.cusps) : "—", hR = n => AS.houseOf(w.rel.pts[n], w.rel.houses.cusps);
    const prow = AS.BODY_ORDER.map(n => { const a = hB(n), b = hR(n), chg = a !== b;
      return `<tr><td><span class="glyph">${AS.glyph(n)}</span> ${esc(AS.bodyName(n))}</td><td class="num">${a}</td><td class="num">${chg ? `<b>${b}</b>` : b}</td><td>${chg ? esc(T(`${HOUSE_MEAN[a] ? HOUSE_MEAN[a][0] : ""} → ${HOUSE_MEAN[b][0]}`, `${HOUSE_MEAN[a] ? HOUSE_MEAN[a][1] : ""} → ${HOUSE_MEAN[b][1]}`)) : `<span class="hint">${T("不变", "same")}</span>`}</td></tr>`; }).join("");
    const angTxt = list => list.length ? list.map(x => `${AS.bodyName(x.body)}${T("在", " on the ")}${T(ANGLE_NAME[x.angle][0], ANGLE_NAME[x.angle][1])}${T("线", " line")}${par(T(ANGLE_MEAN[x.body][0], ANGLE_MEAN[x.body][1]))}`).join(SEP) : T("没有", "none");
    const yr = w.year, yrows = F.TOPICS.map(k => `<tr><td>${esc(F.topicName(k))}</td><td>${chip(yr.birth.topics[k].v, null, tipHtml(T(`西洋 · ${F.topicName(k)} · 今年 · 按出生地宫位`, `Western · ${F.topicName(k)} · this year · birthplace houses`), yr.birth.topics[k]))}</td><td>${chip(yr.res.topics[k].v, null, tipHtml(T(`西洋 · ${F.topicName(k)} · 今年 · 按${rp.label}宫位`, `Western · ${F.topicName(k)} · this year · ${rp.label} houses`), yr.res.topics[k]))}</td></tr>`).join("");
    const sr = w.sr, srDate = new Date(sr.ms), srSunH = n => AS.houseOf(n.pts.sun, n.houses.cusps);
    const srLocal = new Date(sr.ms + CAL.tzOffsetMin(rp.tz, sr.ms) * 60000).toISOString().slice(0, 16).replace("T", " ");
    westHtml = `<h3>${T("西洋：搬迁盘（同一个出生时刻，换成居住地）", "Western: the relocated chart (same birth moment, cast for where you live)")}</h3>
      <div class="sum-grid">
        <div class="sum-card"><div class="h">${T("上升星座", "Rising sign")}</div><div class="big">${birthAsc} → ${relocAsc}</div>${esc(T(SIGN_TRAITS[AS.signOf(w.rel.pts.asc)][0], SIGN_TRAITS[AS.signOf(w.rel.pts.asc)][1]))}<div class="hint">${T("在这里给人的印象、做事方式", "how you come across here")}</div></div>
        <div class="sum-card"><div class="h">${T("天顶（事业方向）", "Midheaven (career)")}</div><div class="big">${AS.signName(AS.signOf(nat.pts.mc))} → ${AS.signName(AS.signOf(w.rel.pts.mc))}</div>${esc(T(SIGN_TRAITS[AS.signOf(w.rel.pts.mc)][0], SIGN_TRAITS[AS.signOf(w.rel.pts.mc)][1]))}</div>
        <div class="sum-card"><div class="h">${T("在这里特别突出的行星", "Planets on an angle here")}</div>${esc(angTxt(w.angR))}<div class="hint">${T("在出生地：", "At birthplace: ")}${esc(angTxt(w.angB))}</div></div></div>
      <div class="lists2" style="margin-top:10px">
        <div><div class="tablewrap"><table class="t"><tr><th>${T("行星", "Planet")}</th><th>${T("出生地宫位", "Birth house")}</th><th>${T("居住地宫位", "Here")}</th><th>${T("管的事变成", "Now about")}</th></tr>${prow}</table></div></div>
        <div><div style="font-weight:650;font-size:14px;margin-bottom:4px">${T("今年西洋运势：按哪里的宫位", "This year's Western outlook, by which houses")}</div>
          <div class="tablewrap"><table class="t"><tr><th>${T("话题", "Topic")}</th><th>${T("出生地", "Birthplace")}</th><th>${T("居住地", "Where you live")}</th></tr>${yrows}</table></div>
          <p class="hint">${T("行运星的位置两边一样，差别只在落进哪一宫、和上升天顶的相位。用搬迁盘的人认为住久了要看居住地这一栏；第 2 步的西洋一栏按出生地。", "Transits are identical; only the houses and aspects to the angles differ. Relocation users read the right column once you've settled; step 2 uses the birthplace.")}</p></div></div>
      <h3>${T("太阳回归盘（每年生日那一刻，看这一年）", "Solar return (the moment of your birthday, for the year ahead)")}</h3>
      <p style="font-size:14px;margin:4px 0">${T(`最近一次是 ${srLocal}（${esc(rp.label)}时间）。在${esc(rp.label)}过这个生日：回归盘上升${AS.signName(AS.signOf(sr.here.pts.asc))}，太阳落第 ${srSunH(sr.here)} 宫（这一年重心在${HOUSE_MEAN[srSunH(sr.here)][0]}）${sr.home ? `；如果人在${esc(bp.label)}：上升${AS.signName(AS.signOf(sr.home.pts.asc))}，太阳第 ${srSunH(sr.home)} 宫（${HOUSE_MEAN[srSunH(sr.home)][0]}）` : ""}。`,
        `Most recent: ${srLocal} (${esc(rp.label)} time). Spent in ${esc(rp.label)}: return rising ${AS.signName(AS.signOf(sr.here.pts.asc))}, Sun in house ${srSunH(sr.here)} (the year centres on ${HOUSE_MEAN[srSunH(sr.here)][1]})${sr.home ? `; if you were in ${esc(bp.label)}: rising ${AS.signName(AS.signOf(sr.home.pts.asc))}, Sun in house ${srSunH(sr.home)} (${HOUSE_MEAN[srSunH(sr.home)][1]})` : ""}.`)}</p>
      <p class="hint">${T("太阳回归盘按生日那天你人在哪里排，所以这一项是真正“跟着人走”的；不少西洋占星师会建议在想要的地方过生日。这里用最常见的回归黄道算法；少数人用岁差修正的回归盘，出生后每过 10 年时刻约晚 3.4 小时，上升也会跟着变。", "The solar return is cast for wherever you are on your birthday, so this one truly follows you; some astrologers even suggest choosing where to spend it. This uses the usual tropical method; a minority precession-correct the return, which moves it about 3.4 hours later for every 10 years of age and changes the rising sign.")}</p>
      ${whichAscHtml(ch, rp, w, sr, birthAsc, relocAsc)}`;
  } else if (!ch.noTime) westHtml = "";
  else westHtml = `<p class="hint">${T("没有出生时间：排不了西洋搬迁盘和太阳回归盘。", "No birth time: no relocated chart or solar return.")}</p>`;
  $("resBody").innerHTML = `<p style="font-size:14.5px;margin:10px 0 8px">${head}</p>
    ${rel.items.length ? `<div class="sum-grid">${cards}</div><p class="agree ${rel.verdict === "mixed" ? "conflict" : ""}" style="margin:8px 0 0;font-size:14px"><b>${T("合起来：", "Together: ")}</b>${rel.verdict === "mixed" ? "⚠ " : ""}${esc(verdict)}</p>` : ""}
    <h3>${T("哪些会变、哪些不变", "What changes and what doesn't")}</h3>${table}
    ${monthsHtml}${zwHtml}${westHtml}
    <p class="hint" style="margin-top:10px">${T(`时间：流日、农历日子按当地的日期换日，这一页按这台设备的时区算“今天”。${rp.lat < 0 ? "家里的方位（第 3 步）住在南半球时，“南北对调”一栏也值得看。" : ""}冷暖只按纬度粗分，没算海拔、海洋；这些都是传统说法，仅供参考。`,
      `Time: daily pillars and lunar days change at local midnight; this page uses this device's time zone for 'today'. ${rp.lat < 0 ? "Living in the south, also look at the flipped column for home directions (step 3). " : ""}Climate is a rough latitude band (no altitude or ocean); all traditional views, for reference only.`)}</p>`;
}

// ============================================================
//  第 5 步 提问模式：写下发生过的事 → 命理上为什么在那个时候；问以后 → 怎么应对（算法在 assets/ask.js）
//  经历和问题跟着每个人存（member.events / member.asks），和出生资料一样：勾选“记住”才存在这台设备上
// ============================================================
const A = window.GEPAsk;
let askMsg = null, askToken = 0, askTimer = null;
const monthText = dt => (en ? `${GEP.fmt.monthName(dt.getMonth() + 1)} ${dt.getFullYear()}` : `${dt.getFullYear()} 年 ${dt.getMonth() + 1} 月`);
function evDateText(date) {
  const [y, m, d] = String(date).split("-").map(Number);
  return d ? dateText(new Date(y, m - 1, d)) : m ? monthText(new Date(y, m - 1, 1)) : (en ? String(y) : `${y} 年`);
}
const placeName = id => { const p = id && id !== "custom" ? B.placeById(id) : null; return p ? T(p[0], p[1]) : ""; };
const evsOf = m => (Array.isArray(m.events) ? m.events : (m.events = []));
const asksOf = m => (Array.isArray(m.asks) ? m.asks : (m.asks = []));
const typeOpts = sel => A.TYPES.map(t => `<option value="${t.id}"${t.id === sel ? " selected" : ""}>${esc(T(t.zh, t.en))}</option>`).join("");
const placeSel = (sel, attrs) => `<select ${attrs}><option value="">${T("（没写地点）", "(no place)")}</option>${B.PLACES.map((g, gi) => `<optgroup label="${esc(T(g[0], g[1]))}">${g[2].map((p, i) =>
  `<option value="${gi}:${i}"${sel === `${gi}:${i}` ? " selected" : ""}>${esc(T(p[0], p[1]))}</option>`).join("")}</optgroup>`).join("")}</select>`;
// 日期框：2024、2024-05、2024-05-18（也认 2024年5月18日、2024/5/18）
function normDate(s) {
  const m = String(s || "").trim().replace(/[年月/.]/g, "-").replace(/[日号\s]/g, "").replace(/-+$/, "").match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
  if (!m) return null;
  const y = +m[1], mo = m[2] ? +m[2] : 0, d = m[3] ? +m[3] : 0;
  if (y < 1900 || y > 2100 || (mo && (mo < 1 || mo > 12)) || (d && (d < 1 || d > new Date(y, mo, 0).getDate()))) return null;
  return [String(y), mo && String(mo).padStart(2, "0"), d && String(d).padStart(2, "0")].filter(Boolean).join("-");
}
// 伴侣是谁：自己选的；没选就找“配偶”（当前的人是配偶时找“本人”）
function partnerIdx() {
  const p = st.askPartner;
  if (p === "none") return -1;
  if (p != null && p !== "" && p !== "auto") { const i = Number(p); if (i >= 0 && i < data.members.length && i !== st.active) return i; }
  const want = cur().role === "spouse" ? "self" : "spouse";
  return data.members.findIndex((m, i) => i !== st.active && m.role === want);
}
const chartOf = m => F.buildChart(m, { solar: data.solar !== false, zi: data.zi, sh: data.sh, sidereal: st.sidereal, newLuoJi: st.newLuoJi, houseSys: st.houseSys });

function setupAsk() {
  $("askGo").addEventListener("click", askSubmit);
  $("askIn").addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); askSubmit(); } });
  $("askEx").addEventListener("click", () => {
    $("askIn").value = T("2019 年 3 月搬到墨尔本。2022 年 10 月 8 日结婚。2024 年 6 月生了女儿。什么时候适合换工作？我适合穿什么颜色？",
      "Moved to Melbourne in March 2019. Married on 8 October 2022. Had a daughter in June 2024. When is a good time to change jobs? Which colours suit me?");
    $("askIn").focus();
  });
  $("cAsk").addEventListener("change", onAskEdit);
  $("cAsk").addEventListener("click", onAskClick);
}
function askSubmit() {
  const text = $("askIn").value.trim();
  if (!text) { $("askIn").focus(); return; }
  const m = cur(), msg = [], left = [];
  const moves = evsOf(m).filter(e => A.MOVES.has(e.type) && e.place).sort((a, b) => (a.date < b.date ? -1 : 1));
  const lastP = moves.length ? A.placeObj(moves[moves.length - 1].place) : null;
  const bp = B.resolve(m);   // 出生地（不等排盘算完也能用）
  const prev = lastP ? { lat: lastP.lat, lng: lastP.lng } : !bp.error && bp.lat != null ? { lat: bp.lat, lng: bp.lng } : chart && chart.place.lat != null ? { lat: chart.place.lat, lng: chart.place.lng } : null;
  for (const it of A.parse(text, { prev })) {
    if (it.kind === "event") {
      const dup = evsOf(m).some(e => e.type === it.type && e.date === it.date);
      if (!dup) evsOf(m).push({ id: it.id, type: it.type, date: it.date, place: it.place || "", note: it.note || "" });
      msg.push({ ok: true, text: T(`经历：${evDateText(it.date)} · ${A.typeName(it.type)}${it.place ? " · " + placeName(it.place) : ""}${it.approx ? "（日期是推算的，下面可以改）" : ""}${dup ? "（已经有这一条）" : ""}`,
        `Event: ${evDateText(it.date)} · ${A.typeName(it.type)}${it.place ? " · " + placeName(it.place) : ""}${it.approx ? " (date inferred — edit below if needed)" : ""}${dup ? " (already listed)" : ""}`) });
    } else if (it.kind === "person") {
      let idx = data.members.findIndex(x => x.date === it.date && x.role === it.role);
      const isNew = idx < 0;
      if (isNew && data.members.length < 8) {
        const me = cur(), nm = B.emptyMember(it.role, it.role === "spouse" ? T("伴侣", "Partner") : it.role === "child" ? T("孩子", "Child") : T("家人", "Family"));
        Object.assign(nm, { gender: it.gender, date: it.date, time: it.time, noTime: !it.time });
        if (it.place) nm.place = it.place;
        else Object.assign(nm, { place: me.place, dist: me.dist, off: me.off, lng: me.lng, clat: me.clat, south: me.south, plng: me.plng, plat: me.plat, plabel: me.plabel });
        data.members.push(nm); idx = data.members.length - 1;
      }
      if (it.role === "spouse" && idx >= 0) { st.askPartner = String(idx); saveSt(); }
      const who = { spouse: T("伴侣", "partner"), child: T("孩子", "child"), other: T("家人", "family member") }[it.role] || T("家人", "family member");
      msg.push({ ok: idx >= 0, text: idx < 0 ? T("最多 8 个人，没有再加。", "Up to 8 people — not added.")
        : T(`${who}的出生资料：${it.date}${it.time ? " " + it.time : "（没写时间，按“不知道几点”排）"}${it.placeName ? " · " + it.placeName : "（没写出生地，先用你的出生地，可到第 1 步改）"}${isNew ? "，已加到第 1 步的人里" : "，第 1 步已经有这个人"}`,
            `${who[0].toUpperCase() + who.slice(1)}'s birth details: ${it.date}${it.time ? " " + it.time : " (no time — treated as unknown)"}${it.placeName ? " · " + it.placeName : " (no place — using your birthplace for now; edit in step 1)"}${isNew ? ", added in step 1" : ", already in step 1"}`) });
    } else if (it.kind === "ask") {
      asksOf(m).push({ id: it.id, text: it.text, types: it.types, topics: it.topics, q: it.q, range: it.range });
      msg.push({ ok: true, text: T(`问题：${it.text}`, `Question: ${it.text}`) });
    } else {
      left.push(it.raw.trim());
      msg.push({ ok: false, text: it.why === "noDate" ? T(`“${it.raw.trim()}”：看懂了是什么事，但没找到日期——加上年月，例如“2024 年 5 月”`, `"${it.raw.trim()}": no date found — add a year and month, e.g. "May 2024"`)
        : T(`“${it.raw.trim()}”：没看懂，换个说法（写清楚哪年哪月、发生了什么），或者用下面的表格加`, `"${it.raw.trim()}": not understood — say what happened and when, or use the table below`) });
    }
  }
  evsOf(m).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (m.events.length > 60) m.events.length = 60;
  if (asksOf(m).length > 20) m.asks.splice(0, m.asks.length - 20);
  askMsg = msg;
  $("askIn").value = left.join("\n");
  persist(); renderPeople(); renderAskLists(); scheduleAsk();
}
function onAskEdit(e) {
  const t = e.target, m = cur(), ev = t.dataset.ev ? evsOf(m).find(x => x.id === t.dataset.ev) : null;
  if (t.id === "askPartner") { st.askPartner = t.value; saveSt(); scheduleAsk(); return; }
  if (!ev) return;
  if (t.dataset.f === "type") ev.type = t.value;
  else if (t.dataset.f === "place") ev.place = t.value;
  else if (t.dataset.f === "date") {
    const d = normDate(t.value);
    if (!d) { t.setCustomValidity(T("写成 2024、2024-05 或 2024-05-18", "Use 2024, 2024-05 or 2024-05-18")); t.reportValidity(); return; }
    t.setCustomValidity(""); ev.date = d; evsOf(m).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }
  askMsg = null; persist(); renderAskLists(); scheduleAsk();
}
function onAskClick(e) {
  const b = e.target.closest("button"); if (!b || !$("cAsk").contains(b)) return;
  const m = cur();
  if (b.dataset.evDel) { m.events = evsOf(m).filter(x => x.id !== b.dataset.evDel); }
  else if (b.dataset.askDel) { m.asks = asksOf(m).filter(x => x.id !== b.dataset.askDel); }
  else if (b.id === "askAddBtn") {
    const d = normDate($("askAddDate").value);
    if (!d) { $("askAddDate").setCustomValidity(T("写成 2024、2024-05 或 2024-05-18", "Use 2024, 2024-05 or 2024-05-18")); $("askAddDate").reportValidity(); return; }
    evsOf(m).push({ id: A.uid(), type: $("askAddType").value, date: d, place: "", note: "" });
    evsOf(m).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  } else if (b.dataset.askClear) {
    if (!confirm(T("清空这个人写下的经历和问题？", "Clear this person's events and questions?"))) return;
    m.events = []; m.asks = [];
  } else if (b.dataset.apply) {
    const [k, v] = b.dataset.apply.split(":");
    if (k === "sidereal") st.sidereal = v === "1"; else if (k === "newLuoJi") st.newLuoJi = v === "1"; else if (k === "houseSys") st.houseSys = v;
    saveSt(); run(); return;
  } else return;
  askMsg = null; persist(); renderAskLists(); scheduleAsk();
}
function renderAskLists() {
  const m = cur(), evs = evsOf(m), asks = asksOf(m);
  const msgHtml = askMsg && askMsg.length ? `<ul class="ask-msg">${askMsg.map(x => `<li class="${x.ok ? "ok" : "no"}">${esc(x.text)}</li>`).join("")}</ul>` : "";
  const rows = evs.map(ev => `<tr><td><input type="text" data-ev="${esc(ev.id)}" data-f="date" value="${esc(ev.date)}" aria-label="${T("日期", "Date")}"></td>
    <td><select data-ev="${esc(ev.id)}" data-f="type" aria-label="${T("什么事", "What happened")}">${typeOpts(ev.type)}</select></td>
    <td>${A.MOVES.has(ev.type) ? placeSel(ev.place, `data-ev="${esc(ev.id)}" data-f="place" aria-label="${T("搬到哪里", "Moved to")}"`) : `<span class="hint">—</span>`}</td>
    <td class="note">${esc(ev.note || "")}</td>
    <td><button type="button" class="xbtn" data-ev-del="${esc(ev.id)}" aria-label="${T("删除这一条", "Delete")}" title="${T("删除", "Delete")}">×</button></td></tr>`).join("");
  const others = data.members.map((x, i) => [x, i]).filter(([, i]) => i !== st.active);
  const pi = partnerIdx();
  const partnerHtml = others.length ? `<div class="ctl" style="margin-top:10px"><span class="hint">${T("伴侣（合盘用）：", "Partner (for compatibility): ")}</span>
    <select id="askPartner" aria-label="${T("伴侣", "Partner")}"><option value="auto"${!st.askPartner || st.askPartner === "auto" ? " selected" : ""}>${T("自动（第 1 步里的“配偶”）", "Auto (the 'partner' in step 1)")}</option>
      ${others.map(([x, i]) => `<option value="${i}"${String(st.askPartner) === String(i) ? " selected" : ""}>${esc(x.name || defaultName(x.role))}</option>`).join("")}
      <option value="none"${st.askPartner === "none" ? " selected" : ""}>${T("不看合盘", "None")}</option></select>
    ${pi >= 0 ? `<span class="hint">${T(`现在用：${esc(data.members[pi].name || defaultName(data.members[pi].role))}`, `Using: ${esc(data.members[pi].name || defaultName(data.members[pi].role))}`)}</span>` : ""}</div>`
    : `<p class="hint" style="margin-top:10px">${T("想看合盘：在上面写“我老婆 1993 年 3 月 2 日 10 点 20 分在成都出生”，或者在第 1 步加一个人。", "For compatibility, write e.g. \"My wife was born on 2 March 1993 at 10:20 in Chengdu\", or add a person in step 1.")}</p>`;
  $("askList").innerHTML = `${msgHtml}
    <h3>${T(`写下的经历（${evs.length} 件）`, `Your events (${evs.length})`)}</h3>
    ${evs.length ? `<div class="tablewrap"><table class="t ev-edit"><tr><th>${T("日期", "Date")}</th><th>${T("什么事", "What")}</th><th>${T("搬到哪里", "Moved to")}</th><th>${T("原话", "As written")}</th><th></th></tr>${rows}</table></div>` : `<p class="hint">${T("还没有。在上面的框里写，或者用下面一行直接加。", "None yet — write them above, or add one below.")}</p>`}
    <div class="ctl" style="margin-top:8px"><select id="askAddType" aria-label="${T("什么事", "What happened")}">${typeOpts("marry")}</select>
      <input type="text" id="askAddDate" placeholder="${T("2024-05 或 2024-05-18", "2024-05 or 2024-05-18")}" style="width:11em" aria-label="${T("日期", "Date")}">
      <button type="button" class="btn small" id="askAddBtn">${T("加一条", "Add")}</button>
      ${evs.length || asks.length ? `<button type="button" class="btn small" data-ask-clear="1">${T("全部清空", "Clear all")}</button>` : ""}</div>
    ${asks.length ? `<h3>${T("问的问题", "Your questions")}</h3><div class="qchips">${asks.map(a => `<span class="qchip">${esc(a.text)}<button type="button" class="xbtn" data-ask-del="${esc(a.id)}" aria-label="${T("删除这个问题", "Delete this question")}">×</button></span>`).join("")}</div>` : ""}
    ${partnerHtml}
    ${evs.length || asks.length ? `<p class="hint" style="margin-top:8px">${remember ? T("经历和问题跟出生资料一起存在这台设备上（第 1 步勾了“记住”）。", "Events and questions are saved with the birth details on this device (step 1 'Remember' is on).") : T("经历和问题现在只在这个页面里；想下次还在，到第 1 步勾选“记住”。", "Events and questions are only on this page for now; tick 'Remember' in step 1 to keep them.")}</p>` : ""}`;
}
function scheduleAsk() { clearTimeout(askTimer); askTimer = setTimeout(renderAsk, 60); }

// ---------- 小工具：命中的标记和信号明细 ----------
const hitKind = f => (f >= A.HIT - 1e-9 ? "hit" : f >= 0.55 ? "some" : "none");
const hitText = f => ({ hit: T("✓ 命中", "✓ Hit"), some: T("◐ 有一点", "◐ Some"), none: T("· 不明显", "· Weak") })[hitKind(f)];
const pct = p => `${Math.round(p * 100)}%`;
function sigTip(head, r) {
  const rows = list => list.length ? list.slice().sort((a, b) => b.w - a.w).map(x => `<div class="tip-row"><span class="tv">${x.w.toFixed(1)}</span><span>${esc(x.text)}</span></div>`).join("")
    : `<div class="hint">${T("没有信号", "No signals")}</div>`;
  return `<div class="tip-h">${esc(head)}</div>
    <div class="tip-total">${T("合起来", "Overall")} <b>${pct(r.fit)}</b> → ${hitText(r.fit)}</div>
    <div class="tip-sec">${esc(T(`这一年：${r.sY.toFixed(1)} 分，在 ${r.yFrom}–${r.yTo} 这 ${r.nY} 年里排第 ${r.rankY}${r.tieY > 1 ? `（${r.tieY} 年并列）` : ""}`,
      `This year: ${r.sY.toFixed(1)}, rank ${r.rankY} of ${r.nY} years (${r.yFrom}–${r.yTo})${r.tieY > 1 ? `, ${r.tieY} tied` : ""}`))}</div>${rows(r.sigY)}
    ${r.sM != null ? `<div class="tip-sec">${esc(T(`这个月：${r.sM.toFixed(1)} 分，在前后 ${r.nM} 个月里排第 ${r.rankM}${r.tieM > 1 ? `（${r.tieM} 个月并列）` : ""}`,
      `This month: ${r.sM.toFixed(1)}, rank ${r.rankM} of ${r.nM} months${r.tieM > 1 ? `, ${r.tieM} tied` : ""}`))}</div>${rows(r.sigM)}` : ""}
    <div class="tip-foot">${esc(T(`分数是“引动”有多强，不分吉凶。名次换成百分比（第 1 名 = 100%），年和月取平均，70% 以上算命中。如果随便挑一个日子，也有约 ${pct(r.p0)} 的机会算命中。`,
      `Scores measure how strongly the topic is triggered, not good or bad. Ranks become percentiles (1st = 100%), year and month are averaged, and 70% or more counts as a hit. A random date would also hit about ${pct(r.p0)} of the time.`))}</div>`;
}
const hitChip = (r, head) => (r ? `<span class="chip ${hitKind(r.fit) === "hit" ? "good" : ""}" tabindex="0" role="button" aria-label="${esc(hitText(r.fit) + T("，看信号明细", ", see the signals"))}" data-tip="${esc(sigTip(head, r))}">${hitText(r.fit)}</span>` : `<span class="chip">—</span>`);
const noSys = s => ({ ziwei: T("要出生时间", "needs the birth time"), qizheng: T("要出生时间和纬度", "needs the birth time and latitude") })[s] || T("算不了", "not available");
const topSigs = (r, n = 2) => [...r.sigY, ...r.sigM].sort((a, b) => b.w - a.w).slice(0, n).map(x => x.text);
// 某个月某个话题：四种方法按权重平均（有分数明细）
function wTopic(ctx, dt, topic) {
  const p = A.periodOf(ctx, dt, "month"), W = ctx.weights;
  let s = 0, sw = 0;
  const parts = [];
  for (const sys of F.SYSTEMS) { const r = p.res[sys]; if (!r) continue; s += W[sys] * r.topics[topic].v; sw += W[sys]; parts.push([sys, r.topics[topic].v, W[sys]]); }
  const why = parts.map(([sys, v, w]) => ({ v: sw ? (v * w) / sw : 0, text: `${F.sysName(sys)} ${F.sgn(v)}${Math.abs(w - 1) > 0.01 ? T(`，权重 ${w.toFixed(2)}`, `, weight ${w.toFixed(2)}`) : ""}` }));
  return { v: sw ? s / sw : 0, why };
}
const wChip = (ctx, dt, topic) => { const t = wTopic(ctx, dt, topic); return chip(t.v, null, tipHtml(T(`${F.topicName(topic)} · ${monthText(dt)} · 四种方法加权平均`, `${F.topicName(topic)} · ${monthText(dt)} · weighted average of the four methods`), t)); };
const sysList = list => list.map(F.sysName).join(SEP);

// ---------- 每件事 ----------
function evCard(ctx, r, wins) {
  const ev = r.ev, tn = A.typeName(ev.type), topic = A.TYPE[ev.type].topic, head = `${evDateText(ev.date)} · ${tn}`;
  const hitS = F.SYSTEMS.filter(s => r.sys[s] && r.sys[s].hit), someS = F.SYSTEMS.filter(s => r.sys[s] && !r.sys[s].hit && hitKind(r.sys[s].fit) === "some");
  const rows = F.SYSTEMS.map(s => {
    const x = r.sys[s], vr = r.per.res[s];
    return `<tr><td><b>${esc(F.sysName(s))}</b></td><td>${hitChip(x, `${F.sysName(s)} · ${head}`)}</td>
      <td>${x ? esc(topSigs(x).join(T("；", "; ")) || T("没有信号", "no signals")) : `<span class="hint">${esc(noSys(s))}</span>`}</td>
      <td>${vr ? chip(vr.topics[topic].v, null, tipHtml(`${F.sysName(s)} · ${F.topicName(topic)} · ${evDateText(ev.date)}`, vr.topics[topic])) : "—"}</td></tr>`;
  }).join("");
  // 为什么：命中的方法里最强的几条信号
  const why = hitS.map(s => `${F.sysName(s)}${T("：", ": ")}${topSigs(r.sys[s], 1)[0] || ""}`).filter(Boolean);
  const verdict = r.n === 0 ? T("资料不够，算不了。", "Not enough data.")
    : r.hits >= 3 ? T(`${r.n} 种方法里 ${r.hits} 种在这个时间有明显的信号（${sysList(hitS)}），命盘上有迹可循。`, `${r.hits} of ${r.n} methods show a clear signal at this time (${sysList(hitS)}): the chart saw it coming.`)
    : r.hits === 2 ? T(`${sysList(hitS)}在这个时间有明显信号，另外的方法不明显。`, `${sysList(hitS)} show a clear signal here; the others don't.`)
    : r.hits === 1 ? T(`只有${sysList(hitS)}有明显信号${someS.length ? `，${sysList(someS)}有一点` : ""}。可能出生时间有出入，也可能这件事更多是自己的安排（例如择日结婚、公司调动）。`,
                       `Only ${sysList(hitS)} shows a clear signal${someS.length ? `; ${sysList(someS)} a little` : ""}. The birth time may be off, or this was more of a planned choice (a chosen wedding date, a company transfer).`)
    : T(`四种方法在这个时间都没有比平常更强的信号${someS.length ? `（${sysList(someS)}有一点）` : ""}：可能出生时间或日期不准，也可能这件事不太“走命”。`,
        `No method shows a stronger-than-usual signal here${someS.length ? ` (${sysList(someS)} a little)` : ""}: the birth time or date may be off, or this event simply wasn't 'in the chart'.`);
  const vals = F.SYSTEMS.map(s => r.per.res[s] && r.per.res[s].topics[topic].v).filter(v => v != null), avg = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
  const tone = avg >= 0.4 ? T("偏有利", "leaned favourable") : avg <= -0.4 ? T("偏要注意", "leaned towards caution") : T("平", "was neutral");
  const lived = r.lived ? T(`那时你住在${placeName(r.lived.id)}。`, `You were living in ${placeName(r.lived.id)}. `) : "";
  const w = wins && wins[ev.type], nx = w ? w.top.filter(x => x.dt > new Date()).slice(0, 2) : [];
  return `<div class="ev-card"><div class="top"><b>${esc(head)}</b><span class="pill ${r.hits >= 2 ? "good" : ""}">${T(`${r.hits} / ${r.n} 种方法命中`, `${r.hits} of ${r.n} methods hit`)}</span></div>
    ${ev.note ? `<div class="hint">${esc(T(`原话：${ev.note}`, `As written: ${ev.note}`))}</div>` : ""}
    <p><b>${T("为什么：", "Why: ")}</b>${esc(verdict)}${why.length ? `<br>${esc(T("主要的信号：", "Main signals: ") + why.join(T("；", "; ")))}` : ""}</p>
    <div class="tablewrap"><table class="t"><tr><th>${T("方法", "Method")}</th><th>${T("那个时候", "At the time")}</th><th>${T("最强的信号", "Strongest signals")}</th><th>${esc(T(`${F.topicName(topic)}吉凶`, `${F.topicName(topic)} tone`))}</th></tr>${rows}</table></div>
    <p class="hint">${esc(T(`${lived}吉凶一栏是第 2 步的打分：那段时间“${F.topicName(topic)}”整体${tone}。“引动”和吉凶是两回事——传统上夫妻宫被冲也会结婚，事情发生了不等于是好是坏。`,
      `${lived}The tone column is step 2's score: '${F.topicName(topic)}' ${tone} then. Being triggered and being good are different things — a clash on the spouse palace traditionally also brings marriage.`))}
      ${nx.length ? `<br>${esc(T(`同类信号下一次强的时候：${nx.map(x => `${monthText(x.dt)}${x.agree.length ? `（${sysList(x.agree)}）` : ""}`).join("、")}。`,
        `Next time this kind of signal is strong: ${nx.map(x => `${monthText(x.dt)}${x.agree.length ? ` (${sysList(x.agree)})` : ""}`).join(", ")}.`))}` : ""}</p></div>`;
}
function evsHtml(ctx, results, wins) {
  const h = `<h3>${T("每件事：命理上为什么在那个时候", "Each event: why then, by each method")}</h3>`;
  if (!results.length) return `${h}<p class="hint">${T("还没写经历。写几件人生大事（结婚、生孩子、搬家、换工作、生病……），写清楚年月，这里会逐件分析，并看出哪种方法对你最准。", "No events yet. Add a few big life events (marriage, a child, moves, job changes, illness…) with the year and month; each will be analysed here, and the page will learn which method suits you.")}</p>`;
  return `${h}<p class="hint">${T("“命中”= 那个时候这类事的信号比前后 11 年、前后 25 个月里的大多数时候都强（排前三成左右）。鼠标停在“命中 / 有一点 / 不明显”上（手机点一下）看每条信号和排名。", "'Hit' = the signal for this kind of event was stronger than most of the surrounding 11 years and 25 months (roughly the top 30%). Hover (or tap) a mark to see each signal and the ranks.")}</p>
    <div class="evs">${results.map(r => evCard(ctx, r, wins)).join("")}</div>`;
}
// ---------- 合起来：哪种方法对你准 ----------
function infHtml(inf, results, W) {
  if (!results.length) return "";
  const n = results.length;
  const verdictOf = x => x.n < 3 ? T("事件太少，先不下结论", "too few events to judge") : x.tail < 0.05 ? T("明显比碰运气准", "clearly better than chance")
    : x.tail < 0.2 ? T("比碰运气好一些", "somewhat better than chance") : x.hits <= x.expect - 1 ? T("还不如碰运气", "worse than chance") : T("和碰运气差不多", "about the same as chance");
  const rows = F.SYSTEMS.map(s => {
    const x = inf[s];
    if (!x.n) return `<tr><td><b>${esc(F.sysName(s))}</b></td><td colspan="4" class="hint">${esc(noSys(s))}</td></tr>`;
    return `<tr><td><b>${esc(F.sysName(s))}</b></td><td class="num">${x.hits} / ${x.n}</td><td class="num">${x.expect.toFixed(1)}</td><td>${esc(verdictOf(x))}</td>
      <td class="num marks">${results.map(r => (r.sys[s] ? (r.sys[s].hit ? "✓" : "·") : "—")).join("")}</td></tr>`;
  }).join("");
  const ranked = F.SYSTEMS.filter(s => inf[s].n).sort((a, b) => (inf[b].hits - inf[b].expect) - (inf[a].hits - inf[a].expect));
  const best = ranked.filter(s => inf[s].n >= 3 && inf[s].tail < 0.2);
  const all = inf.all;
  const concl = n < 3 ? T(`现在只有 ${n} 件事，每种方法命中或没中都可能是巧合。再多写几件（最好 5 件以上、不同类型），结论才有参考价值。`, `With only ${n} event${n > 1 ? "s" : ""}, any hit or miss could be luck. Add more (ideally 5+, of different kinds) for this to mean something.`)
    : best.length ? T(`按你写的 ${n} 件事，<b>${sysList(best)}</b>对你最准。往后看时间、给建议都会更看重${best.length > 1 ? "它们" : "它"}。`, `Across your ${n} events, <b>${sysList(best)}</b> ${best.length > 1 ? "fit" : "fits"} you best, so the outlook and advice below lean on ${best.length > 1 ? "them" : "it"}.`)
    : T(`按你写的 ${n} 件事，还没有哪种方法明显比碰运气准（四种方法一共命中 ${all.hits} 次，碰运气平均也会中 ${all.expect.toFixed(1)} 次）。可能出生时间不准，或者事件还不够多。`, `Across your ${n} events, no method beats chance yet (${all.hits} hits in total; luck alone would give about ${all.expect.toFixed(1)}). The birth time may be off, or there aren't enough events yet.`);
  const wTxt = n >= 3 ? `<p class="hint">${esc(T(`往后的预测按这个结果加权：${F.SYSTEMS.map(s => `${F.sysName(s)} ${W[s].toFixed(2)}`).join("、")}（没有事件时都是 1）。`, `The outlook below is weighted by this: ${F.SYSTEMS.map(s => `${F.sysName(s)} ${W[s].toFixed(2)}`).join(", ")} (all 1 without events).`))}</p>` : "";
  return `<h3>${T(`合起来（${n} 件事）：哪种方法对你最准`, `Together (${n} event${n > 1 ? "s" : ""}): which method suits you`)}</h3>
    <div class="tablewrap"><table class="t"><tr><th>${T("方法", "Method")}</th><th>${T("命中", "Hits")}</th><th>${T("碰运气平均也会中", "By luck alone")}</th><th>${T("结论", "Verdict")}</th><th>${T("每件事（按时间）", "Each event (by date)")}</th></tr>${rows}</table></div>
    <p style="font-size:14px;margin:8px 0 0">${concl}</p>${wTxt}
    <p class="hint">${T("“碰运气平均也会中”：假设这些事发生在前后几年、几个月里随便哪一天，平均也会有几件算命中。命中数要明显多过它，才说明这种方法对你真的有用。这是在你自己的经历里做“样本推断”：事件越多、类型越不同，越可信。", "'By luck alone': if each event had happened on a random nearby date, this many would still count as hits on average. A method is only useful for you if it clearly beats that. This is inference from your own life as the sample: more events, and more varied ones, make it more reliable.")}</p>`;
}
// ---------- 设置和出生时间 ----------
const APPLY = { qzSid: ["sidereal:1", "sidereal:0"], qzLuo: ["newLuoJi:0", "newLuoJi:1"], wHouse: ["houseSys:placidus", "houseSys:whole"] };
function varHtml(vs, bt, nEv) {
  if (!vs.length && !bt) return "";
  const groups = vs.map(g => {
    const cur0 = g.rows.find(r => r.cur) || g.rows[0];
    const best = g.rows.slice().sort((a, b) => b.hits - a.hits || (b.meanFit || 0) - (a.meanFit || 0))[0], bi = g.rows.indexOf(best), diff = best.hits - cur0.hits;
    const note = best === cur0 || diff <= 0 ? T("差不多，或者现在用的已经是对得最好的。", "About the same, or the current setting already fits best.")
      : diff === 1 ? T(`“${best.label}”多中 1 件，差别不大。`, `'${best.label}' gets 1 more hit — not much difference.`)
      : T(`“${best.label}”多中 ${diff} 件。`, `'${best.label}' gets ${diff} more hits.`);
    const btn = diff >= 2 && APPLY[g.id] ? ` <button type="button" class="btn small" data-apply="${APPLY[g.id][bi]}">${T("改用这个设置", "Use this setting")}</button>` : "";
    return `<div><div style="font-weight:650;font-size:14px;margin:10px 0 4px">${esc(g.title)}</div>
      <div class="tablewrap"><table class="t"><tr><th>${T("设置", "Setting")}</th><th>${T("命中", "Hits")}</th><th>${T("平均名次", "Mean percentile")}</th></tr>
      ${g.rows.map(r => `<tr${r.cur ? ` class="now"` : ""}><td>${esc(r.label)}${r.cur ? T("（现在用的）", " (current)") : ""}</td><td class="num">${r.hits} / ${r.n}</td><td class="num">${r.meanFit != null ? pct(r.meanFit) : "—"}</td></tr>`).join("")}</table></div>
      <p class="hint" style="margin:4px 0 0">${esc(note)}${btn}</p></div>`;
  }).join("");
  let btHtml = "";
  if (bt && bt.length) {
    const cur0 = bt.find(r => r.cur), best = bt.slice().sort((a, b) => b.hits - a.hits || (b.meanFit || 0) - (a.meanFit || 0))[0], diff = best.hits - cur0.hits;
    const hz = b => (b == null ? "—" : T(`${CAL.BRANCHES[b]}时`, `${CAL.BRANCHES_PY[b]} hour`));
    const note = nEv < 5 ? T("事件少于 5 件时，这张表多半是巧合，先别改出生时间。", "With fewer than 5 events this table is mostly luck — don't change the birth time on it.")
      : best === cur0 || diff < 2 ? T("你填的出生时间和这些事对得不比前后一两个小时差，不用改。", "Your recorded time fits these events as well as the hours around it — no reason to change it.")
      : T(`按你写的事，${best.time} 前后（${hz(best.hourBranch)}）的盘多中 ${diff} 次。如果出生时间是估的，可以向家里人或出生证明核对一下；本页不会自动改。`, `By your events, a chart around ${best.time} (${hz(best.hourBranch)}) gets ${diff} more hits. If your birth time was an estimate, check it with family or the birth certificate; this page won't change it for you.`);
    btHtml = `<div><div style="font-weight:650;font-size:14px;margin:10px 0 4px">${T("出生时间：前后一两个小时，哪个和这些事对得最好（定时辰）", "Birth time: which nearby time fits these events best (rectification)")}</div>
      <div class="tablewrap"><table class="t"><tr><th>${T("出生时间", "Time")}</th><th>${T("时辰", "Hour")}</th><th>${T("上升", "Rising")}</th><th>${T("紫微命宫", "Zi Wei Ming")}</th><th>${T("命中", "Hits")}</th><th>${T("平均名次", "Mean percentile")}</th></tr>
      ${bt.map(r => `<tr${r.cur ? ` class="now"` : ""}><td class="num">${esc(r.time)}${r.date !== chart.m.date ? ` <span class="hint">${esc(r.date)}</span>` : ""}${r.cur ? T("（你填的）", " (yours)") : ""}</td><td>${hz(r.hourBranch)}</td>
        <td>${r.asc != null ? AS.signName(r.asc) : "—"}</td><td>${r.zwMing != null ? T(CAL.BRANCHES[r.zwMing] + "宫", CAL.BRANCHES_PY[r.zwMing]) : "—"}</td><td class="num">${r.hits} / ${r.n}</td><td class="num">${r.meanFit != null ? pct(r.meanFit) : "—"}</td></tr>`).join("")}</table></div>
      <p class="hint" style="margin:4px 0 0">${esc(note)} ${T("（命中是四种方法 × 每件事一起算的。）", "(Hits count every method × every event.)")}</p></div>`;
  }
  return `<h3>${T("设置和出生时间：用你的经历来比", "Settings and birth time, compared on your events")}</h3>
    <p class="hint">${T("各派做法不同的地方（七政四余的宫制、罗计，西洋的宫位制和搬迁盘，南半球流月对调），还有出生时间差一点会怎样——都拿你写的事来比一比。", "Where schools differ (Seven Governors palaces and nodes, Western house systems and relocation, the southern month flip), and what a slightly different birth time would do — all compared on your events.")}</p>
    <div class="lists2">${groups}${btHtml}</div>`;
}
// ---------- 以后：同类信号强的月份 ----------
function winTypes(m, asks) {
  const t = [];
  for (const e of evsOf(m)) if (!t.includes(e.type) && e.type !== "other") t.push(e.type);
  for (const a of asks) for (const x of a.types || []) if (!t.includes(x)) t.push(x);
  if (!t.length) { t.push("job", "gain", "move"); if (partnerIdx() < 0) t.unshift("romance"); }
  return t.slice(0, 6);
}
function winHtml(ctx, types, wins) {
  const rows = types.map(ty => {
    const w = wins[ty]; if (!w) return "";
    const topic = A.TYPE[ty].topic;
    return `<tr><td><b>${esc(A.typeName(ty))}</b>${NEG_TYPES.has(ty) ? `<div class="hint">${T("不想发生的事：信号强 = 要多留心", "unwanted: strong = take care")}</div>` : ""}</td><td>${w.top.map(x => `<div style="margin:2px 0">${esc(monthText(x.dt))} <span class="hint">${pct(x.fit)}${x.agree.length ? T(`，${sysList(x.agree)}`, `, ${sysList(x.agree)}`) : ""}</span> ${wChip(ctx, x.dt, topic)}</div>`).join("")}</td></tr>`;
  }).join("");
  return `<h3>${T("以后：类似的事什么时候信号强（未来 24 个月）", "Ahead: when each kind of event is most triggered (next 24 months)")}</h3>
    <p class="hint">${T("同样的算法往后看：每个月和它前后几年、几个月比，排得越前信号越强（百分比 = 四种方法按上面的权重平均）。后面的“有利 / 注意”是那个月这个话题的吉凶（第 2 步的打分，加权平均）——信号强又有利，是比较好的时机；信号强但要注意，事情可能会来，但要多留心。", "The same method looking forward: each month is ranked against the years and months around it (percent = the four methods averaged with the weights above). The good / care mark is that month's tone for the topic (step 2's scores, weighted) — strong and good is a better window; strong but 'care' means it may come, handle with care.")}</p>
    <div class="tablewrap"><table class="t"><tr><th>${T("哪类事", "Kind")}</th><th>${T("信号最强的月份", "Strongest months")}</th></tr>${rows}</table></div>`;
}
// ---------- 问题的回答 ----------
const NEG_TYPES = new Set(["health", "loss", "jobloss", "breakup"]);   // 不想发生的事
const ymToDate = (s, end) => { const [y, m] = s.split("-").map(Number); return end ? new Date(y, m, 0, 12) : new Date(y, m - 1, 15, 12); };
function qaHtml(ctx, asks, wins, plan, guide) {
  if (!asks.length) return "";
  const items = asks.map(a => {
    const lines = [];
    for (const ty of a.types || []) {
      const topic = A.TYPE[ty] ? A.TYPE[ty].topic : "overall";
      if (!A.TYPE[ty]) continue;
      if (a.range) {
        const from = ymToDate(a.range.from), to = ymToDate(a.range.to, true), w = A.rangeCheck(ctx, ty, from, to), best = w.all.slice().sort((x, y) => y.fit - x.fit)[0];
        const span = a.range.from === a.range.to ? monthText(from) : a.range.from.slice(0, 4) === a.range.to.slice(0, 4) && a.range.from.endsWith("-01") && a.range.to.endsWith("-12") ? T(`${a.range.from.slice(0, 4)} 年`, a.range.from.slice(0, 4)) : `${monthText(from)} – ${monthText(to)}`;
        const tv = w.all.map(x => wTopic(ctx, x.dt, topic).v), tAvg = tv.reduce((s, v) => s + v, 0) / Math.max(1, tv.length);
        const neg = NEG_TYPES.has(ty);
        if (neg) {   // 生病、破财、失业、分手：信号强 = 要多留心，不是“适合去做”
          lines.push(T(`「${A.typeName(ty)}」在${span}：${best && best.fit >= A.HIT ? `${monthText(best.dt)} 这类事的信号偏强（${pct(best.fit)}${best.agree.length ? "，" + sysList(best.agree) : ""}），那段时间多留心` : `没有特别容易出这类事的月份${best ? `，相对要留意的是 ${monthText(best.dt)}（${pct(best.fit)}）` : ""}`}；“${F.topicName(topic)}”的吉凶${tAvg >= 0.4 ? "偏有利" : tAvg <= -0.4 ? "偏要注意" : "平"}。` + (to < new Date() ? "" : `建议：${A.ACT[topic].bad[0]}。`),
            `'${A.typeName(ty)}' in ${span}: ${best && best.fit >= A.HIT ? `signals for this run high in ${monthText(best.dt)} (${pct(best.fit)}${best.agree.length ? ", " + sysList(best.agree) : ""}) — take extra care then` : `no month stands out${best ? `; relatively, watch ${monthText(best.dt)} (${pct(best.fit)})` : ""}`}; the tone for '${F.topicName(topic)}' ${tAvg >= 0.4 ? "leans favourable" : tAvg <= -0.4 ? "leans towards caution" : "is neutral"}.` + (to < new Date() ? "" : ` Advice: ${A.ACT[topic].bad[1]}.`)));
          continue;
        }
        lines.push(T(`「${A.typeName(ty)}」在${span}：${best && best.fit >= A.HIT ? `有信号强的月份，最强是 ${monthText(best.dt)}（${pct(best.fit)}${best.agree.length ? "，" + sysList(best.agree) : ""}）` : `信号不算强${best ? `，相对最强的是 ${monthText(best.dt)}（${pct(best.fit)}）` : ""}`}；这段时间“${F.topicName(topic)}”的吉凶${tAvg >= 0.4 ? "偏有利" : tAvg <= -0.4 ? "偏要注意" : "平"}。`,
          `'${A.typeName(ty)}' in ${span}: ${best && best.fit >= A.HIT ? `there are strong months — the strongest is ${monthText(best.dt)} (${pct(best.fit)}${best.agree.length ? ", " + sysList(best.agree) : ""})` : `signals are not strong${best ? `; relatively strongest ${monthText(best.dt)} (${pct(best.fit)})` : ""}`}; the tone for '${F.topicName(topic)}' ${tAvg >= 0.4 ? "leans favourable" : tAvg <= -0.4 ? "leans towards caution" : "is neutral"}.`) +
          (to < new Date() ? "" : " " + (() => {
            if (tAvg <= -0.4) return T(`建议：${A.ACT[topic].bad[0]}。`, `Advice: ${A.ACT[topic].bad[1]}.`);
            if ((best && best.fit >= A.HIT) || tAvg >= 0.4) return T(`建议：${A.ACT[topic].good[0]}。`, `Advice: ${A.ACT[topic].good[1]}.`);
            // 信号弱、吉凶也平：不算特别的时机，告诉他挑哪个月，或者等下一次信号强的时候
            const nx = (wins[ty] || (wins[ty] = A.windows(ctx, ty))).top.find(x => x.dt > to && wTopic(ctx, x.dt, topic).v > -0.4);
            return T(`不算特别的时机：要做的话挑 ${best ? monthText(best.dt) : "信号相对强的月份"} 前后；不急的话${nx ? `，下一次信号强是 ${monthText(nx.dt)}` : "可以再等等"}。`,
                     `Not a standout time: if you go ahead, aim for ${best ? monthText(best.dt) : "the relatively strongest month"}; if it can wait, ${nx ? `the next strong window is ${monthText(nx.dt)}` : "waiting may be better"}.`);
          })()));
      } else {
        const w = wins[ty] || (wins[ty] = A.windows(ctx, ty));
        if (NEG_TYPES.has(ty)) {
          lines.push(T(`「${A.typeName(ty)}」：接下来 24 个月这类事信号偏强、要多留心的是 ${w.top.map(x => `${monthText(x.dt)}（${pct(x.fit)}）`).join("、")}。建议：${A.ACT[topic].bad[0]}。`,
            `'${A.typeName(ty)}': over the next 24 months, take extra care around ${w.top.map(x => `${monthText(x.dt)} (${pct(x.fit)})`).join(", ")}. Advice: ${A.ACT[topic].bad[1]}.`));
          continue;
        }
        const good = w.top.filter(x => wTopic(ctx, x.dt, topic).v > -0.4);
        lines.push(T(`「${A.typeName(ty)}」：接下来 24 个月信号最强的是 ${w.top.map(x => `${monthText(x.dt)}（${pct(x.fit)}${x.agree.length ? "，" + sysList(x.agree) : ""}）`).join("、")}。${good.length && good.length < w.top.length ? `其中吉凶不差的是 ${good.map(x => monthText(x.dt)).join("、")}，更适合主动去做。` : ""}`,
          `'${A.typeName(ty)}': over the next 24 months the strongest signals are ${w.top.map(x => `${monthText(x.dt)} (${pct(x.fit)}${x.agree.length ? ", " + sysList(x.agree) : ""})`).join(", ")}.${good.length && good.length < w.top.length ? ` Of these, ${good.map(x => monthText(x.dt)).join(", ")} also have a decent tone — better for acting on purpose.` : ""}`));
      }
    }
    const tp = a.topics || [];
    if (tp.includes("colors")) lines.push(T(`颜色：多用 ${guide.fav.map(e => A.EL_COLOR[e][0]).join("；")}（你的喜用 ${guide.fav.map(CAL.elName).join("、")}），少用 ${guide.avoid.map(e => A.EL_COLOR[e][0]).join("；")}。每个月怎么调，看下面“每个月怎么应对”。`,
      `Colours: lean on ${guide.fav.map(e => A.EL_COLOR[e][1]).join("; ")} (your favourable ${guide.fav.map(CAL.elName).join(", ")}); go easy on ${guide.avoid.map(e => A.EL_COLOR[e][1]).join("; ")}. See the month-by-month table below.`));
    if (tp.includes("work")) lines.push(T(`工作类型：喜用五行对应的行业——${guide.fav.map(e => A.EL_WORK[e][0]).join("；")}。详见下面“应对方法 · 工作”。`, `Work: fields matching your favourable elements — ${guide.fav.map(e => A.EL_WORK[e][1]).join("; ")}. See 'What to do · work' below.`));
    if (tp.includes("partner")) lines.push(T("找什么样的对象：看下面“应对方法 · 感情”里的生肖、五行、桃花方位和星盘。", "What kind of partner: see 'What to do · love' below for zodiac, elements, Peach Blossom direction and the chart."));
    if (tp.includes("dirs")) lines.push(T(`方位：喜用的方向是 ${guide.dirs.map(F.dirName).join("、")}；八宅吉方看第 3 步。`, `Directions: your favourable ones are ${guide.dirs.map(F.dirName).join(", ")}; for Ba Zhai see step 3.`));
    // 某段时间某方面（钱、事业、感情、身体、家宅、整体）怎么样、为什么：按月加权平均，再列出那一年里各方法给的主要原因
    const areas = [...new Set([...tp.filter(k => F.TOPICS.includes(k)), ...(tp.includes("outlook") && a.range ? ["overall"] : [])])];
    if (areas.length) {
      const now = new Date(), f0 = a.range ? ymToDate(a.range.from) : new Date(now.getFullYear(), now.getMonth(), 15, 12), t0 = a.range ? ymToDate(a.range.to, true) : new Date(now.getFullYear(), now.getMonth() + 11, 15, 12);
      const months = [];
      for (let d = new Date(f0.getFullYear(), f0.getMonth(), 15, 12); d <= t0 && months.length < 24; d = new Date(d.getFullYear(), d.getMonth() + 1, 15, 12)) months.push(d);
      const past = t0 < now, span = a.range ? (a.range.from === a.range.to ? monthText(f0) : a.range.from.slice(0, 4) === a.range.to.slice(0, 4) && a.range.from.endsWith("-01") && a.range.to.endsWith("-12") ? T(`${a.range.from.slice(0, 4)} 年`, a.range.from.slice(0, 4)) : `${monthText(f0)} – ${monthText(t0)}`) : T("接下来 12 个月", "the next 12 months");
      for (const k of areas) {
        if (!months.length) break;
        const vs = months.map(d => ({ d, v: wTopic(ctx, d, k).v })), avg = vs.reduce((s, x) => s + x.v, 0) / vs.length;
        const lo = vs.reduce((m, x) => x.v < m.v ? x : m), hi = vs.reduce((m, x) => x.v > m.v ? x : m);
        const tone = avg >= 0.4 ? T("偏有利", "leans favourable") : avg <= -0.4 ? T("偏要注意", "leans towards caution") : T("平", "is neutral");
        const sign = avg <= -0.4 ? -1 : avg >= 0.4 ? 1 : 0, reasons = [];
        for (const y of [...new Set(months.map(d => d.getFullYear()))].slice(0, 2)) {
          const p = A.periodOf(ctx, new Date(y, 6, 1, 12), "year");
          for (const sys of F.SYSTEMS) { const r = p.res[sys]; if (!r) continue; for (const w of r.topics[k].why) if (w.v && (!sign || Math.sign(w.v) === sign)) reasons.push({ sys, v: w.v * ctx.weights[sys], text: w.text }); }
        }
        reasons.sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
        const why = reasons.slice(0, 3).map(r => `${F.sysName(r.sys)}${T("：", ": ")}${r.text}`).join(T("；", "; "));
        const adv = past ? "" : avg <= -0.4 ? T(`建议：${A.ACT[k].bad[0]}。`, `Advice: ${A.ACT[k].bad[1]}.`) : avg >= 0.4 ? T(`建议：${A.ACT[k].good[0]}。`, `Advice: ${A.ACT[k].good[1]}.`) : "";
        lines.push(T(`${span}的“${F.topicName(k)}”：四种方法加权平均${tone}（${F.sgn(avg)}）${months.length > 1 ? `，最差是 ${monthText(lo.d)}（${F.sgn(lo.v)}），最好是 ${monthText(hi.d)}（${F.sgn(hi.v)}）` : ""}。${why ? `${past ? "那时" : ""}主要${sign < 0 ? "扣分" : sign > 0 ? "加分" : ""}的原因——${why}。` : ""}${adv}`,
          `'${F.topicName(k)}' in ${span}: the weighted average ${tone} (${F.sgn(avg)})${months.length > 1 ? `; weakest ${monthText(lo.d)} (${F.sgn(lo.v)}), strongest ${monthText(hi.d)} (${F.sgn(hi.v)})` : ""}.${why ? ` Main reasons — ${why}.` : ""}${adv ? " " + adv : ""}`));
      }
    }
    if (tp.includes("outlook") && !a.range || (!lines.length && !(a.types || []).length)) {
      const p = A.periodOf(ctx, new Date(), "year"), good = F.TOPICS.filter(k => ["good3", "good2"].includes(p.cross[k].agree)).map(F.topicName), bad = F.TOPICS.filter(k => ["bad3", "bad2"].includes(p.cross[k].agree)).map(F.topicName);
      lines.push(T(`今年：${good.length ? `有利的是${good.join("、")}` : "没有几种方法一起说好的方面"}；${bad.length ? `要注意${bad.join("、")}` : "没有几种方法一起说要注意的方面"}。每个月的细节看下面的表。`,
        `This year: ${good.length ? `favourable — ${good.join(", ")}` : "no topic where several methods agree it's good"}; ${bad.length ? `take care — ${bad.join(", ")}` : "no topic where several agree on caution"}. Month by month is below.`));
    }
    if (!lines.length) lines.push(T("这个问题我能从这几方面答：什么时候（结婚、搬家、换工作……）、某段时间适不适合、穿什么颜色、什么方位、什么工作、找什么样的对象、今年运势。换个说法试试。", "I can answer: when (marriage, a move, a job change…), whether a period suits something, colours, directions, work, what partner, this year's outlook. Try rephrasing."));
    return `<div class="ans"><div class="q">${T("问：", "Q: ")}${esc(a.text)}</div><ul>${lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul></div>`;
  }).join("");
  return `<h3>${T("你问的问题", "Your questions")}</h3>${items}<p class="hint">${T("回答用的是同一套算法（每种方法按你的经历加权）；只是传统说法的推算，仅供参考。", "Answers use the same method (each system weighted by your events); traditional reckoning, for reference only.")}</p>`;
}
// ---------- 每个月怎么应对 ----------
function planHtml(ctx, plan, guide) {
  const rows = plan.map(x => {
    const care = x.care.map(k => `<div><b>${esc(F.topicName(k))}</b>${T("：", ": ")}${esc(T(A.ACT[k].bad[0], A.ACT[k].bad[1]))}</div>`).join("") || `<span class="hint">${T("没有特别要注意的", "nothing in particular")}</span>`;
    const good = x.good.map(k => `<div><b>${esc(F.topicName(k))}</b>${T("：", ": ")}${esc(T(A.ACT[k].good[0], A.ACT[k].good[1]))}</div>`).join("") || `<span class="hint">—</span>`;
    const col = T(A.EL_COLOR[x.color][0], A.EL_COLOR[x.color][1]) + (x.badEl.length ? T(`（这个月${x.badEl.map(CAL.elName).join("、")}偏旺，是你的忌神，用${CAL.elName(x.color)}来化）`, ` (this month's ${x.badEl.map(CAL.elName).join(", ")} is unfavourable for you; ${CAL.elName(x.color)} balances it)`) : T(`（${CAL.elName(x.color)}，你的喜用）`, ` (${CAL.elName(x.color)}, favourable)`));
    const ov = x.wv.overall;
    return `<tr${x === plan[0] ? ` class="now"` : ""}><td class="num">${esc(monthText(x.dt))}<br><span class="hint">${esc(en ? CAL.gzText(x.P) : x.P.name)}</span></td>
      <td>${chip(ov.v, null, tipHtml(T(`整体 · ${monthText(x.dt)} · 四种方法加权平均`, `Overall · ${monthText(x.dt)} · weighted average`), ov))}${x.conflict.length ? `<div class="hint">${T("说法不一：", "Mixed: ")}${esc(x.conflict.map(F.topicName).join(SEP))}</div>` : ""}</td>
      <td>${care}</td><td>${good}</td><td>${esc(col)}</td></tr>`;
  }).join("");
  return `<h3>${T("以后：每个月怎么应对（未来 12 个月）", "Ahead: what to do each month (next 12 months)")}</h3>
    <div class="tablewrap"><table class="t"><tr><th>${T("月份", "Month")}</th><th>${T("整体", "Overall")}</th><th>${T("要注意", "Take care")}</th><th>${T("可以做", "Good for")}</th><th>${T("穿 / 用的颜色", "Colours")}</th></tr>${rows}</table></div>
    <p class="hint">${T("每个月的话题吉凶是四种方法按你的经历加权平均（只有一种方法说的，分数会被拉平）；颜色按你的喜用神，那个月的五行如果是你的忌神，就用克它或泄它的喜用五行来化。", "Each month's topics are the four methods averaged with your weights (a lone voice gets averaged down); colours follow your favourable elements — when the month's element is unfavourable, use the favourable element that controls or drains it.")}</p>`;
}
// ---------- 应对方法：颜色、方位和居住地、工作、感情、身体 ----------
const BRANCH_DIR8_ASK = [0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7];   // 地支 → 八方（桃花方位用）
function fixHtml(ctx, guide, wins) {
  const ch = ctx.ch, an = ch.an, li = arr => `<ul>${arr.filter(Boolean).map(x => `<li>${x}</li>`).join("")}</ul>`;
  const cards = [];
  cards.push(`<div class="sum-card"><div class="h">${T("颜色、布置、数字", "Colours, objects, numbers")}</div>${li([
    esc(T(`多用：${an.fav.map(e => `${A.EL_COLOR[e][0]}（${CAL.elName(e)}）`).join("；")}`, `Lean on: ${an.fav.map(e => `${A.EL_COLOR[e][1]} (${CAL.elName(e)})`).join("; ")}`)),
    esc(T(`少用：${an.avoid.map(e => `${A.EL_COLOR[e][0]}（${CAL.elName(e)}）`).join("；")}`, `Go easy on: ${an.avoid.map(e => `${A.EL_COLOR[e][1]} (${CAL.elName(e)})`).join("; ")}`)),
    esc(T(`家里、办公桌：${an.fav.map(e => A.EL_ITEM[e][0]).join("；")}`, `At home or work: ${an.fav.map(e => A.EL_ITEM[e][1]).join("; ")}`)),
    esc(T(`数字：${an.fav.map(e => A.EL_NUM[e]).join("、")}；对你比较顺的月份：${an.fav.map(e => A.EL_MONTH[e][0]).join("、")}`, `Numbers: ${an.fav.map(e => A.EL_NUM[e]).join(", ")}; smoother months: ${an.fav.map(e => A.EL_MONTH[e][1]).join(", ")}`))])}</div>`);
  // 方位和居住地
  const rp = resolveRes(), dirs = guide.dirs;
  const resBits = [esc(T(`喜用的方向：${dirs.map(F.dirName).join("、")}（${an.fav.map(CAL.elName).join("、")}）；坐、睡、办公朝这些方向，出门发展也优先这些方向。八宅吉方见第 3 步。`, `Favourable directions: ${dirs.map(F.dirName).join(", ")} (${an.fav.map(CAL.elName).join(", ")}) — sit, sleep, work facing them; also good directions to grow towards. Ba Zhai directions are in step 3.`))];
  if (rp && !rp.error) {
    const rel = F.residence(ch, rp), it = k => rel.items.find(x => x.key === k);
    const d = it("dir"), c = it("climate"), wv = it("west");
    resBits.push(`<b>${esc(T(`你现在住在${rp.label}`, `You live in ${rp.label}`))}</b>${esc(T("（第 4 步）：", " (step 4): "))}${esc(d ? (d.v > 0 ? T(`在出生地的${F.dirName(rel.dir)}方，是你的喜用方向，传统上有利，可以安心扎根。`, `${F.dirName(rel.dir)} of your birthplace — a favourable direction, traditionally good for putting down roots.`) : d.v < 0 ? T(`在出生地的${F.dirName(rel.dir)}方，属${CAL.elName(rel.dirEl)}，是你的忌神方向：在当地更要用喜用来补——穿喜用色、家里多放喜用的东西、工作选喜用行业。`, `${F.dirName(rel.dir)} of your birthplace (${CAL.elName(rel.dirEl)}), an unfavourable direction: make up for it locally — favourable colours, objects and fields of work.`) : T(`在出生地的${F.dirName(rel.dir)}方，对你的八字是平的。`, `${F.dirName(rel.dir)} of your birthplace, neutral for your chart.`)) : "")}`);
    if (c && c.v < 0) resBits.push(esc(an.tiaohou === 1 || an.fav.includes(1) ? T("当地气候不太帮你（你的八字喜暖）：多晒太阳、多运动，家里用暖色、暖光。", "The local climate doesn't help (your chart wants warmth): get sun and exercise, use warm colours and light at home.")
      : T("当地气候不太帮你（你的八字喜润、喜凉）：多补水、少熬夜，家里用蓝黑、白色，放点水景。", "The local climate doesn't help (your chart wants cooling): hydrate, avoid late nights, use blue, black and white at home, maybe a water feature.")));
    else if (c && c.v > 0) resBits.push(esc(T("当地的冷暖对你的八字是帮忙的。", "The local climate suits your chart.")));
    if (rp.lat < 0) {
      const fl = ctx.variants && ctx.variants.find(g => g.id === "bzFlip");
      const flTxt = fl ? (fl.rows[1].hits > fl.rows[0].hits + 1 ? T("按你写的事，“对调”那一派对你更准，第 4 步的对调一栏值得多看。", "By your events the 'flip' reading fits you better — the flipped column in step 4 is worth a look.") : fl.rows[0].hits > fl.rows[1].hits + 1 ? T("按你写的事，“不对调”对你更准，按第 2 步的主流算法看就好。", "By your events the standard (no flip) reading fits better — stick with step 2.") : T("按你写的事，对调和不对调差不多。", "By your events, flipped and standard months fit about equally.")) : T("在这里写几件住在南半球时发生的事，就能比出对调准不准。", "Add a few events from your time in the south to test the flip.");
      resBits.push(esc(T(`住在南半球：流月有“对调”一派（第 4 步并排算了）。${flTxt}`, `Living in the south: some flip the month pillar (step 4 shows both). ${flTxt}`)));
    }
    if (wv && rel.west) {
      const a1 = AS.signOf(ch.natal.pts.asc), a2 = AS.signOf(rel.west.rel.pts.asc);
      if (a1 !== a2) resBits.push(esc(T(`西洋搬迁盘：在这里上升从${AS.signName(a1)}变成${AS.signName(a2)}，给人的印象更“${SIGN_TRAITS[a2][0]}”；想让人看到你本来的一面，多发挥上升${AS.signName(a1)}的特点（${SIGN_TRAITS[a1][0]}）。`,
        `Relocated chart: rising moves from ${AS.signName(a1)} to ${AS.signName(a2)} here, so you come across as more ${SIGN_TRAITS[a2][1]}; to show your natural side, lean on your ${AS.signName(a1)} rising (${SIGN_TRAITS[a1][1]}).`)));
    }
  } else resBits.push(esc(T("在第 4 步选了居住地，这里会按当地给建议（方向、冷暖、南半球、搬迁盘）。", "Choose where you live in step 4 for local advice (direction, climate, southern hemisphere, relocated chart).")));
  cards.push(`<div class="sum-card"><div class="h">${T("方位和居住地", "Directions and where you live")}</div>${li(resBits)}</div>`);
  // 工作
  const wg = A.workGuide(ch, rp && !rp.error && !ch.noTime && ch.natal.pts.asc != null ? AS.natal(ch.natal.ms, rp.lat, rp.lng, st.houseSys) : null);
  const jw = wins.job || wins.promo;
  cards.push(`<div class="sum-card"><div class="h">${T("工作类型和时机", "Work and timing")}</div>${li([
    esc(T(`适合的行业（喜用 ${wg.favEl.map(CAL.elName).join("、")}）：${wg.favEl.map(e => A.EL_WORK[e][0]).join("；")}`, `Fields that suit you (favourable ${wg.favEl.map(CAL.elName).join(", ")}): ${wg.favEl.map(e => A.EL_WORK[e][1]).join("; ")}`)),
    esc(T(`少碰的（忌 ${wg.avoid.map(CAL.elName).join("、")}）：${wg.avoid.map(e => A.EL_WORK[e][0].split("、").slice(0, 3).join("、")).join("；")}`, `Less suited (unfavourable ${wg.avoid.map(CAL.elName).join(", ")}): ${wg.avoid.map(e => A.EL_WORK[e][1].split(", ").slice(0, 3).join(", ")).join("; ")}`)),
    wg.zwG ? esc(T(`紫微官禄宫：${wg.zwG.list.map(s => `${s.zh}（${ZW.MAJOR_INFO[s.id][2]}）`).join("、")}${wg.zwG.borrowed ? "（借对宫）" : ""}`, `Zi Wei Career palace: ${wg.zwG.list.map(s => `${s.en.split(" (")[0]} (${ZW.MAJOR_INFO[s.id][3]})`).join(", ")}${wg.zwG.borrowed ? " (borrowed)" : ""}`)) : "",
    wg.mc != null ? esc(T(`西洋天顶${AS.signName(wg.mc)}：适合“${SIGN_TRAITS[wg.mc][0]}”的角色${wg.mcReloc != null && wg.mcReloc !== wg.mc ? `；在居住地天顶变成${AS.signName(wg.mcReloc)}（${SIGN_TRAITS[wg.mcReloc][0]}）` : ""}`, `Western midheaven ${AS.signName(wg.mc)}: roles that are ${SIGN_TRAITS[wg.mc][1]}${wg.mcReloc != null && wg.mcReloc !== wg.mc ? `; where you live it becomes ${AS.signName(wg.mcReloc)} (${SIGN_TRAITS[wg.mcReloc][1]})` : ""}`)) : "",
    jw ? esc(T(`换工作、争取机会信号强的月份：${jw.top.map(x => monthText(x.dt)).join("、")}`, `Strongest months for job moves: ${jw.top.map(x => monthText(x.dt)).join(", ")}`)) : ""])}</div>`);
  // 感情
  const pg = A.partnerGuide(ch), pi = partnerIdx(), rw = wins.romance || wins.marry;
  const zod = b => T(`属${CAL.ZODIAC[b]}`, CAL.ZODIAC_EN[b]);
  const pnm = pi >= 0 && data.members[pi].name && ![defaultName(data.members[pi].role), "伴侣", "Partner"].includes(data.members[pi].name) ? data.members[pi].name : "";
  const loveBits = pi >= 0 ? [esc(T(`已经有伴侣${pnm ? `（${pnm}）` : ""}：看下面的合盘。`, `You have a partner${pnm ? ` (${pnm})` : ""}: see the compatibility below.`))] : [];
  loveBits.push(esc(T(`生肖合得来：${pg.zodiacGood.map(zod).join("、")}；相冲、相害：${pg.zodiacBad.map(zod).join("、")}`, `Zodiac matches: ${pg.zodiacGood.map(zod).join(", ")}; clashes: ${pg.zodiacBad.map(zod).join(", ")}`)));
  loveBits.push(esc(T(`对方日主（日柱天干）属${pg.favEl.map(CAL.elName).join("或")}，最能补你${pg.spouseEl != null ? `；你命里配偶星的五行是${CAL.elName(pg.spouseEl)}` : ""}`, `A partner whose Day Master is ${pg.favEl.map(CAL.elName).join(" or ")} balances you best${pg.spouseEl != null ? `; your spouse star's element is ${CAL.elName(pg.spouseEl)}` : ""}`)));
  loveBits.push(esc(T(`桃花方位：${pg.taohua.map(b => `${F.dirName(BRANCH_DIR8_ASK[b])}（${CAL.BRANCHES[b]}）`).join("、")}——传统上说在这些方向的场所多社交`, `Peach Blossom direction: ${pg.taohua.map(b => F.dirName(BRANCH_DIR8_ASK[b])).join(", ")} — traditionally, socialise in places that way`)));
  if (pg.zwSp) loveBits.push(esc(T(`紫微夫妻宫：${pg.zwSp.list.map(s => `${s.zh}（${ZW.MAJOR_INFO[s.id][2]}）`).join("、")}${pg.zwSp.borrowed ? "（借对宫）" : ""}——传统上看配偶的性格`, `Zi Wei Spouse palace: ${pg.zwSp.list.map(s => `${s.en.split(" (")[0]} (${ZW.MAJOR_INFO[s.id][3]})`).join(", ")}${pg.zwSp.borrowed ? " (borrowed)" : ""} — traditionally your partner's character`)));
  if (pg.dsc != null) loveBits.push(esc(T(`西洋下降星座${AS.signName(pg.dsc)}（容易被“${SIGN_TRAITS[pg.dsc][0]}”的人吸引），金星${AS.signName(pg.venus)}（你表达爱的方式：${SIGN_TRAITS[pg.venus][0]}）`, `Western Descendant ${AS.signName(pg.dsc)} (drawn to people who are ${SIGN_TRAITS[pg.dsc][1]}), Venus in ${AS.signName(pg.venus)} (how you love: ${SIGN_TRAITS[pg.venus][1]})`)));
  if (rw) loveBits.push(esc(T(`感情信号强的月份：${rw.top.map(x => monthText(x.dt)).join("、")}`, `Strongest months for love: ${rw.top.map(x => monthText(x.dt)).join(", ")}`)));
  cards.push(`<div class="sum-card"><div class="h">${T("感情、找对象", "Love and finding a partner")}</div>${li(loveBits)}</div>`);
  // 身体
  const hw = wins.health;
  cards.push(`<div class="sum-card"><div class="h">${T("身体和作息（传统五行对应）", "Health and routine (traditional element links)")}</div>${li([
    esc(T(`你的忌神是${an.avoid.map(CAL.elName).join("、")}：传统上对应${an.avoid.map(e => A.EL_BODY[e][0]).join("；")}，这些方面平时多留意`, `Your unfavourable ${an.avoid.map(CAL.elName).join(", ")} are traditionally linked to ${an.avoid.map(e => A.EL_BODY[e][1]).join("; ")} — keep an eye on these`)),
    esc(T("忌神旺的月份（看上面每个月的表）少熬夜、少冒险，按时体检", "In months when unfavourable elements are strong (see the table above) avoid late nights and risks, keep up check-ups")),
    hw ? esc(T(`健康方面信号强的月份：${hw.top.map(x => monthText(x.dt)).join("、")}`, `Months when health is most triggered: ${hw.top.map(x => monthText(x.dt)).join(", ")}`)) : "",
    esc(T("这只是传统说法，不是医疗意见；身体不舒服请看医生。", "Traditional associations only — not medical advice; see a doctor if unwell."))])}</div>`);
  return `<h3>${T("应对方法：颜色、方位、工作、感情、身体", "What to do: colours, directions, work, love, health")}</h3><div class="fix-grid">${cards.join("")}</div>`;
}
// ---------- 伴侣合盘 ----------
function pairHtml(ctx, pch, pm) {
  if (!pch) return "";
  if (pch.error) return `<h3>${T("伴侣合盘", "Compatibility")}</h3><p class="hint">${esc(T(`${pm.name || defaultName(pm.role)}的出生资料还不全：${pch.error}（到第 1 步点这个人补上）`, `${pm.name || defaultName(pm.role)}'s birth details are incomplete: ${pch.error} (fill them in step 1)`))}</p>`;
  const syn = A.synastry(ctx.ch, pch), nm = pm.name || defaultName(pm.role);
  const rows = F.SYSTEMS.map(s => { const x = syn[s]; return `<tr><td><b>${esc(F.sysName(s))}</b></td><td>${x ? chip(x.v, null, tipHtml(T(`${F.sysName(s)} · 和${nm}合盘`, `${F.sysName(s)} · with ${nm}`), x)) : "—"}</td><td>${x ? esc(x.why.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 3).map(w => w.text).join(T("；", "; "))) : `<span class="hint">${esc(noSys(s))}</span>`}</td></tr>`; }).join("");
  // 结婚那件事：对方的盘那时也有没有婚动（两个人的盘同时应验，传统上更可信）
  const mar = ctx.events.filter(e => e.type === "marry");
  const sync = mar.map(ev => {
    const mine = F.SYSTEMS.filter(s => { const r = A.fitTest(ctx.ch, s, "marry", ev); return r && r.hit; });
    const theirs = F.SYSTEMS.filter(s => { const r = A.fitTest(pch, s, "marry", ev); return r && r.hit; });
    return esc(T(`${evDateText(ev.date)} 结婚：你的盘 ${mine.length ? sysList(mine) : "没有方法"}命中，${nm}的盘 ${theirs.length ? sysList(theirs) : "没有方法"}命中${mine.length && theirs.length ? "——两个人的盘同时有婚动，传统上说这段缘分是“命里带的”" : ""}。`,
      `Married ${evDateText(ev.date)}: your chart hits on ${mine.length ? sysList(mine) : "no method"}, ${nm}'s on ${theirs.length ? sysList(theirs) : "no method"}${mine.length && theirs.length ? " — both charts show it, which tradition takes as a bond 'written in the stars'" : ""}.`));
  });
  const vals = F.SYSTEMS.map(s => syn[s] && syn[s].v).filter(v => v != null), pos = vals.filter(v => v >= 0.5).length, neg = vals.filter(v => v <= -0.5).length;
  const verdict = pos && neg ? T("说法不一：有的方法说很合，有的说要磨合——两边都看看。", "Mixed: some methods say a great match, others say you'll need to work at it.")
    : pos >= 2 ? T("几种方法都说你们合得来。", "Several methods say you're well matched.") : neg >= 2 ? T("几种方法都说需要多磨合：多体谅彼此的节奏。", "Several methods say it takes work — make room for each other's rhythm.")
    : T("大体平稳，没有特别合或特别冲的地方。", "Broadly steady — nothing strongly for or against.");
  return `<h3>${T(`伴侣合盘：你和${esc(nm)}`, `Compatibility: you and ${esc(nm)}`)}</h3>
    <div class="tablewrap"><table class="t"><tr><th>${T("方法", "Method")}</th><th>${T("合不合", "Match")}</th><th>${T("主要的几条", "Main points")}</th></tr>${rows}</table></div>
    <p class="agree ${pos && neg ? "conflict" : ""}" style="margin:8px 0 0;font-size:14px"><b>${T("合起来：", "Together: ")}</b>${esc(verdict)}</p>
    ${sync.length ? `<p style="font-size:14px;margin:6px 0 0">${sync.join("<br>")}</p>` : `<p class="hint">${T("写上结婚的日子，还能看两个人的盘那时是不是同时有婚动。", "Add your wedding date to see whether both charts showed it at the time.")}</p>`}
    <p class="hint">${T("八字看日柱天合地合、生肖、五行互补；紫微看你的夫妻宫和对方命宫的主星；七政看对方命宫是否落在你的夫妻宫；西洋看两人太阳月亮、金星火星等的相位。", "BaZi: day pillars, zodiac, elements; Zi Wei: your Spouse palace vs their Ming palace; Seven Governors: whether their Life palace falls in your Marriage house; Western: Sun–Moon, Venus–Mars and other cross-aspects.")}</p>`;
}

// ---------- 分几步算（每步之后先画出来，页面不会卡住）----------
function renderAsk() {
  if (!chart) {
    ++askToken;
    $("askBody").innerHTML = evsOf(cur()).length || asksOf(cur()).length ? `<p class="hint">${T("先在第 1 步填好这个人的出生日期、时间和地点，上面写的经历和问题才能拿去对照。", "Fill in this person's birth date, time and place in step 1 first; then the events and questions above can be checked.")}</p>` : "";
    return;
  }
  const tok = ++askToken, ch = chart, m = cur(), asks = asksOf(m), out = $("askBody");
  const ctx = A.makeCtx(ch, evsOf(m));
  const an = ch.an, guide = { fav: an.fav, avoid: an.avoid, dirs: [0, 1, 2, 3, 4, 5, 6, 7].filter(d => an.fav.includes(F.DIR_EL[d])) };
  const H = { qa: "", ev: "", inf: "", vr: "", win: "", plan: "", fix: "", pair: "" };
  let busy = true, results = [], wins = {};
  const paint = () => {
    if (tok !== askToken) return;
    out.innerHTML = [H.qa, H.ev, H.inf, H.vr, H.win, H.plan, H.fix, H.pair].join("") + (busy ? `<p class="hint">${T("还在算……", "Still working…")}</p>` : "");
  };
  const steps = [
    () => {
      results = ctx.events.map(ev => A.analyzeEvent(ctx, ev));
      const inf = A.infer(results);
      ctx.weights = A.weightsFrom(inf);
      H.ev = evsHtml(ctx, results, wins); H.inf = infHtml(inf, results, ctx.weights);
    },
    () => { ctx.variants = A.variants(ctx); H.vr = varHtml(ctx.variants, A.birthTimeRows(ctx), ctx.events.length); },
    () => {
      const types = winTypes(m, asks);
      for (const ty of new Set([...types, "job", "romance", "health"])) wins[ty] = A.windows(ctx, ty);
      H.win = winHtml(ctx, types, wins); H.ev = evsHtml(ctx, results, wins);
    },
    () => { H.qa = qaHtml(ctx, asks, wins, null, guide); },
    () => { H.plan = planHtml(ctx, A.monthlyPlan(ctx), guide); },
    () => { H.fix = fixHtml(ctx, guide, wins); },
    () => { const pi = partnerIdx(); if (pi >= 0) { const pm = data.members[pi]; H.pair = pairHtml(ctx, chartOf(pm), pm); } }
  ];
  const step = i => {
    if (tok !== askToken) return;
    if (i >= steps.length) { busy = false; paint(); return; }
    try { steps[i](); } catch (err) { console.error(err); H.pair += `<p class="error">${esc(T("这一部分算错了：", "This part failed: ") + err.message)}</p>`; }
    paint(); setTimeout(() => step(i + 1), 0);
  };
  paint(); setTimeout(() => step(0), 0);
}

// ---------- 八字 ----------
function renderBazi() {
  const ch = chart, P = ch.b.pillars, dm = P.day.stem, a = ch.an;
  const cols = [["year", T("年柱", "Year")], ["month", T("月柱", "Month")], ["day", T("日柱", "Day")], ["hour", T("时柱", "Hour")]];
  const tenOf = (k, p) => k === "day" ? `<span class="dm">${T("日主", "Day Master")}</span>` : esc(CAL.tenName(CAL.tenGod(dm, p.stem)));
  const table = `<div class="tablewrap"><table class="pillars"><tr><th></th>${cols.map(c => `<td class="ten">${c[1]}</td>`).join("")}</tr>
    <tr><th>${T("十神", "Ten gods")}</th>${cols.map(([k]) => `<td class="ten">${P[k] ? tenOf(k, P[k]) : "—"}</td>`).join("")}</tr>
    <tr><th>${T("干支", "Pillar")}</th>${cols.map(([k]) => `<td class="gz${k === "day" ? " dm" : ""}">${P[k] ? esc(P[k].name) + (en ? `<div class="hid">${CAL.STEMS_PY[P[k].stem]}-${CAL.BRANCHES_PY[P[k].branch]}</div>` : "") : "?"}</td>`).join("")}</tr>
    <tr><th>${T("五行", "Elements")}</th>${cols.map(([k]) => `<td class="hid">${P[k] ? esc(CAL.elName(CAL.stemEl(P[k].stem)) + " " + CAL.elName(CAL.BRANCH_EL[P[k].branch])) : ""}</td>`).join("")}</tr>
    <tr><th>${T("藏干", "Hidden")}</th>${cols.map(([k]) => `<td class="hid">${P[k] ? CAL.HIDDEN[P[k].branch].map(s => esc(CAL.STEMS[s]) + " " + esc(CAL.tenName(CAL.tenGod(dm, s)))).join("<br>") : ""}</td>`).join("")}</tr></table></div>`;
  const max = Math.max(...a.score);
  const bars = `<div class="bars">${a.score.map((v, e) => `<div class="bar"><span>${esc(CAL.elName(e))}</span><div class="track"><i style="width:${(v / max * 100).toFixed(1)}%"></i></div>
    <span class="val">${v.toFixed(1)}${a.fav.includes(e) ? `<span class="tag fav">${T("喜", "fav.")}</span>` : a.avoid.includes(e) ? `<span class="tag avoid">${T("忌", "avoid")}</span>` : ""}</span></div>`).join("")}</div>`;
  const strength = { strong: T("身强", "strong"), weak: T("身弱", "weak"), balanced: T("中和", "balanced") }[a.strength];
  const fvTxt = p => {
    const f = e => a.fav.includes(e) ? 1 : a.avoid.includes(e) ? -1 : 0;
    const fn = x => x > 0 ? T("是喜用", "favourable") : x < 0 ? T("是忌神", "unfavourable") : T("不喜不忌", "neutral");
    const se = CAL.stemEl(p.stem), be = CAL.BRANCH_EL[p.branch], vs = f(se) / 2, vb = f(be) / 2, v = vs + vb;
    const why = [{ v: vs, text: T(`天干${CAL.STEMS[p.stem]}属${CAL.elName(se)}，${fn(vs)}`, `Stem ${CAL.STEMS_PY[p.stem]} (${CAL.elName(se)}) is ${fn(vs)}`) },
                 { v: vb, text: T(`地支${CAL.BRANCHES[p.branch]}属${CAL.elName(be)}，${fn(vb)}`, `Branch ${CAL.BRANCHES_PY[p.branch]} (${CAL.elName(be)}) is ${fn(vb)}`) }];
    return chip(v, null, tipHtml(T(`八字 · ${p.name} 的喜忌`, `BaZi · fit of ${CAL.gzText(p)}`), { v, why }));
  };
  const now = Date.now();
  const luck = ch.luck ? `<div class="tablewrap"><table class="t"><tr><th>${T("大运", "Luck pillar")}</th><th>${T("起始年龄", "From age")}</th><th>${T("年份", "Years")}</th><th>${T("十神", "Ten god")}</th><th>${T("喜忌", "Fit")}</th></tr>
    ${ch.luck.list.map(x => `<tr class="${now >= x.from && now < x.to ? "now" : ""}"><td><b>${esc(en ? CAL.gzText(x.p) : x.p.name)}</b></td><td class="num">${x.age.toFixed(1)}</td>
      <td class="num">${new Date(x.from).getFullYear()}–${new Date(x.to).getFullYear()}</td><td>${esc(CAL.tenName(CAL.tenGod(dm, x.p.stem)))}</td><td>${fvTxt(x.p)}</td></tr>`).join("")}</table></div>
    <p class="hint">${T(`${ch.luck.forward ? "顺排" : "逆排"}：离出生最近的节气 ${ch.luck.forward ? ch.b.nextJie.name : ch.b.prevJie.name} 每 3 天算 1 年，约 ${ch.luck.years.toFixed(1)} 岁起运。`, `${ch.luck.forward ? "Forward" : "Backward"}: 3 days to the nearest solar term (${ch.luck.forward ? ch.b.nextJie.name : ch.b.prevJie.name}) = 1 year; luck starts at about ${ch.luck.years.toFixed(1)}.`)}</p>`
    : `<p class="hint">${T("选了性别才能排大运（阳男阴女顺排、阴男阳女逆排）。", "Choose a gender to see the luck pillars.")}</p>`;
  // 用每年年中（7 月 1 日，已过立春）取当年公历年对应的流年干支，避免 1 月–立春前整表错位一年
  const curY = new Date().getFullYear();
  const years = Array.from({ length: 10 }, (_, i) => { const y = curY + i; return { y, g: F.pillarsOn(new Date(y, 6, 1)).year }; });
  const yearRows = `<div class="tablewrap"><table class="t"><tr><th>${T("年份", "Year")}</th><th>${T("流年", "Pillar")}</th><th>${T("十神", "Ten god")}</th><th>${T("喜忌", "Fit")}</th><th>${T("和原局", "With your chart")}</th></tr>
    ${years.map(({ y, g }) => {
      const rel = [];
      for (const [k, n] of [["year", T("年支", "year")], ["month", T("月支", "month")], ["day", T("日支", "day")]]) {
        if (F.chong(g.branch, P[k].branch)) rel.push(T(`冲${n}`, `clashes ${n}`));
        if (F.he6(g.branch, P[k].branch)) rel.push(T(`合${n}`, `combines ${n}`));
      }
      if (g.branch === P.year.branch) rel.push(T("本命年", "own zodiac year"));
      return `<tr><td class="num">${y}</td><td><b>${esc(en ? CAL.gzText(g) : g.name)}</b></td><td>${esc(CAL.tenName(CAL.tenGod(dm, g.stem)))}</td><td>${fvTxt(g)}</td><td>${esc(rel.join(SEP)) || "—"}</td></tr>`;
    }).join("")}</table></div>`;
  $("cBazi").innerHTML = `<h2>${T("八字（四柱）", "BaZi (Four Pillars)")}<small>${T("立春换年、节气换月", "year from Lichun, months by solar terms")}</small></h2>
    ${table}
    <div class="lists2" style="margin-top:12px"><div>
      <p style="font-size:14px;margin:0 0 8px">${T(`日主 <b>${CAL.STEMS[a.dm]}${CAL.elName(a.dmEl)}</b>，${strength}（同我、生我的力量占 ${Math.round(a.share * 100)}%${a.deLing ? "，得令" : "，不得令"}）`,
        `Day Master <b>${CAL.STEMS_PY[a.dm]} ${CAL.elName(a.dmEl)}</b>, ${strength} (support ${Math.round(a.share * 100)}%${a.deLing ? ", in season" : ", out of season"})`)}</p>
      <div class="dm-meter" title="${esc(T(`同我+生我占比 ${Math.round(a.share * 100)}%（45–55% 为中和带）`, `Support share ${Math.round(a.share * 100)}% (45–55% balanced band)`))}"><i style="width:${Math.max(4, Math.min(100, a.share * 100)).toFixed(1)}%"></i><span class="mk" style="left:45%"></span><span class="mk" style="left:55%"></span></div>
      ${bars}
      <p style="font-size:14px;margin:10px 0 0">${T(`喜用：<b>${a.fav.map(CAL.elName).join("、")}</b>${a.fav2 && a.fav2.length ? `（次喜 ${a.fav2.map(CAL.elName).join("、")}）` : ""}；忌：${a.avoid.map(CAL.elName).join("、")}`, `Favourable: <b>${a.fav.map(CAL.elName).join(", ")}</b>${a.fav2 && a.fav2.length ? ` (secondary ${a.fav2.map(CAL.elName).join(", ")})` : ""}; avoid: ${a.avoid.map(CAL.elName).join(", ")}`)}
        ${a.xunkong ? `<br><span class="hint">${T(`日柱旬空：${a.xunkong.map(b => CAL.BRANCHES[b]).join("、")}`, `Day-pillar Xunkong (empty branches): ${a.xunkong.map(b => CAL.BRANCHES_PY[b]).join(", ")}`)}</span>` : ""}
        ${a.siquan ? `<br><span class="hint">${esc(a.siquan.label)}</span>` : ""}
        ${a.specialPattern ? `<br><span class="error" style="font-size:12.5px">⚠ ${esc(a.specialPattern.note || a.specialPattern)}</span>` : ""}
        ${a.tiaohou != null ? `<br><span class="hint">${T(`调候：${a.localSeason ? "按出生地当地的季节，" : ""}生在${a.season === "winter" ? "冬" : "夏"}季，需要${CAL.elName(a.tiaohou)}${a.tiaohouConflict ? "（和喜用神有冲突，两者兼顾）" : ""}`, `Climate: ${a.localSeason ? "by the local season, " : ""}born in ${a.season}, needs ${CAL.elName(a.tiaohou)}${a.tiaohouConflict ? " (conflicts with the favourable elements — balance both)" : ""}`)}</span>` : a.localSeasonSkipped === "tropical" ? `<br><span class="hint">${esc(a.seasonNote || T("热带地区无明显冬夏寒暖翻转，不做温带调候。", "Tropical latitude — no temperate winter/summer climate flip."))}</span>` : ""}</p>
      ${southTable(ch)}
    </div><div><div style="font-weight:650;font-size:14px;margin-bottom:6px">${T("大运（十年一步）", "10-year luck pillars")}</div>${luck}</div></div>
    <h3>${T("未来十年流年", "The next ten years")}</h3>${yearRows}
    <p class="hint" style="margin-top:6px">${T("喜用神是简化算法（和风水页一样），不同流派取法会有出入。", "Favourable elements use the same simplified method as the Feng shui page; schools differ.")}</p>`;
}

// ---------- 紫微斗数 ----------
function renderZiwei(yp) {
  const ch = chart, zw = ch.zw;
  if (!zw) { $("cZiwei").innerHTML = `<h2>${T("紫微斗数", "Zi Wei Dou Shu")}</h2><p class="hint">${T("没有出生时间，排不了紫微斗数命盘。", "No birth time, so there's no Zi Wei chart.")}</p>`; return; }
  const zp = yp.res.ziwei;
  const lnHua = {};   // 流年四化：地支 → [[key, star]]
  if (zp) for (const [key, b, star] of zp.hua) (lnHua[b] = lnHua[b] || []).push([key, star]);
  const brightTxt = s => en ? "" : ((ZW.BRIGHT_LABEL[s.bright] || [""])[0]);
  const huaTxt = h => en ? String(h.en).split(" ")[0] : h.zh;
  const HZ = { lu: "禄", quan: "权", ke: "科", ji: "忌" }, HE = { lu: "Lu", quan: "Quan", ke: "Ke", ji: "Ji" };
  const cellHtml = b => {
    const c = zw.cells[b], isTz = c.palaceId === "tianzhai";
    const maj = c.majors.length ? c.majors.map(s => `<span>${esc(T(s.zh, s.en.split(" (")[0]))}<small>${esc(brightTxt(s))}</small>${s.hua ? `<i class="hua hua-${s.hua.key}">${esc(huaTxt(s.hua))}</i>` : ""}</span>`).join("")
      : `<span style="color:var(--muted);font-weight:500;font-size:12px">${T("无主星（借对宫）", "empty (borrow opp.)")}</span>`;
    const min = c.minors.map(s => `<span class="${s.kind === "warn" ? "sha" : ""}">${esc(T(s.zh, s.en))}${s.hua ? `<i class="hua hua-${s.hua.key}">${esc(huaTxt(s.hua))}</i>` : ""}</span>`).join("");
    const ln = (lnHua[b] || []).map(([k, star]) => `<i class="hua hua-${k} ln" title="${esc(T(`流年${star}化${HZ[k]}`, `Year ${star} ${HE[k]}`))}">${T("年", "Y")}${T(HZ[k], HE[k])}</i>`).join("");
    const isLn = zp && zp.ming === b;
    return `<div class="zw-cell${c.isMing ? " is-ming" : ""}${isTz ? " is-tz" : ""}">${isLn ? `<span class="flag">${T("流年命宫", "Year")}</span>` : ""}
      <div><div class="zw-maj">${maj}</div>${min || ln ? `<div class="zw-min">${min}${ln}</div>` : ""}</div>
      <div class="zw-foot"><span><span class="zw-pname">${esc(c.palaceName)}</span>${c.isShen ? ` · <b>${T("身", "Body")}</b>` : ""}</span><span>${c.daxian[0]}–${c.daxian[1]} · ${esc(en ? `${c.stemPy}-${c.branchPy}` : c.gz)}</span></div></div>`;
  };
  const hw = zw.huaWhere;
  const huaLine = ["lu", "quan", "ke", "ji"].map(k => `<span><i class="hua hua-${k}">${T(HZ[k], HE[k])}</i> ${esc(hw[k].starName + par(hw[k].cell.palaceName))}</span>`).join(" · ");
  const lnLine = zp ? zp.hua.map(([k, b, star]) => `<span><i class="hua hua-${k} ln">${T(HZ[k], HE[k])}</i> ${esc(star + par(zw.cells[b].palaceName))}</span>`).join(" · ") : "";
  const mid = `<div class="zw-mid"><div><b>${esc(ch.m.name || "")} · ${T("紫微斗数命盘", "Zi Wei Dou Shu chart")}</b></div>
    <div>${esc(zw.mingSummary)} · ${T(`生年 ${zw.yearGz}`, `year ${zw.yearGzEn || zw.yearGz}`)}</div>
    <div style="font-size:12px">${T("生年四化：", "Natal: ")}${huaLine}</div>
    ${zp ? `<div style="font-size:12px">${T(`${zp.lunar.year} 流年四化：`, `${zp.lunar.year} year: `)}${lnLine}</div>` : ""}
    <div style="font-size:12.5px;border-top:1px dashed var(--grid);padding-top:5px">${esc(zw.tianzhaiSummary)}</div>
    <div class="hint" style="font-size:11.5px">${T("红框 = 命宫，绿框 = 田宅宫；虚线框“年禄 / 年忌”= 今年流年四化；右下角数字是十年大限的虚岁。", "Red = Ming, green = Property; dashed 'Y' badges are this year's transformations; bottom-right numbers are decade ages.")}</div></div>`;
  const cells = [cellHtml(5), cellHtml(6), cellHtml(7), cellHtml(8), cellHtml(4), mid, cellHtml(9), cellHtml(3), cellHtml(10), cellHtml(2), cellHtml(1), cellHtml(0), cellHtml(11)];
  $("cZiwei").innerHTML = `<h2>${T("紫微斗数", "Zi Wei Dou Shu")}<small>${T("农历正月初一换年；含六煞（羊陀火铃空劫）与红鸾天喜", "year from Lunar New Year; 6 malefics incl. Dikong/Dijie")}</small></h2>
    <div class="seg-row" style="margin:6px 0"><div class="seg" id="zwSchool" role="group" aria-label="${esc(T("四化派别", "Sihua school"))}">
      <button type="button" data-v="sanhe">${T("三合/北派（默认）", "Sanhe (default)")}</button>
      <button type="button" data-v="zhongzhou">${T("中州派（庚阳武府同）", "Zhongzhou")}</button>
      <button type="button" data-v="quanshu">${T("全书派（庚阳武同阴）", "Quanshu")}</button></div>
      ${zw.leapSplit ? `<span class="hint">⚠ ${esc(zw.leapSplit.note)}</span>` : ""}</div>
    <div class="zw-wrap"><div class="zw-board">${cells.join("")}</div></div>
    ${!ch.gender ? `<p class="hint" style="margin-top:6px">${T("没选性别：大限按顺行示意，流年大限四化不算。", "No gender: decade ages assume forward order, and decade transformations are skipped.")}</p>` : ""}
    <p class="hint" style="margin-top:6px">${T("戊、庚、壬年的四化各派不同，上方可切换对比；三合派为全站默认表。", "Schools differ on Wu, Geng and Ren year transformations — switch above to compare.")}</p>`;
  seg($("zwSchool"), st.sihuaSchool || "sanhe");
  onSeg($("zwSchool"), v => { st.sihuaSchool = v; saveSt(); run(); });
}

// ---------- 七政四余 ----------
function renderQz() {
  const ch = chart, qz = ch.qz, bodies = Object.entries(qz.bodies);
  const nm = k => T(AS.QZ_BODIES[k][0], AS.QZ_BODIES[k][1]);
  const byBranch = {};
  for (const [k, b] of bodies) (byBranch[b.gong.branch] = byBranch[b.gong.branch] || []).push([k, b]);
  const roleOf = br => { const h = qz.houseOfBranch(br); return h == null ? "" : T(AS.QZ_HOUSES[h][0], AS.QZ_HOUSES[h][1]); };
  const cellHtml = br => {
    const list = (byBranch[br] || []).sort((x, y) => x[1].gong.deg - y[1].gong.deg);
    const isMing = qz.ming && qz.ming.gong.branch === br;
    return `<div class="zw-cell${isMing ? " is-ming" : ""}">${qz.shen.branch === br ? `<span class="flag">${T("身宫", "Body")}</span>` : ""}
      <div>${list.map(([k, b]) => `<span class="qz-body${b.retro && !["luohou", "jidu"].includes(k) ? " rx" : ""}">${esc(nm(k))} <small>${esc(b.xiu.text)}${b.dignity ? " · " + esc(b.dignity.text) : ""}</small></span>`).join("") || `<span class="hint">—</span>`}</div>
      <div class="zw-foot"><span class="zw-pname">${esc(roleOf(br))}</span><span>${T(`${CAL.BRANCHES[br]}宫 ${AS.GONG_NAMES[br]}`, `${CAL.BRANCHES_PY[br]} · ${AS.SIGNS_EN[(10 - br + 12) % 12]}`)}</span></div></div>`;
  };
  let mid;
  if (qz.ming) {
    const lord = qz.bodies[qz.ming.lord] || null, du = qz.bodies[qz.ming.duLord] || null;
    const where = b => b ? T(`在${CAL.BRANCHES[b.gong.branch]}宫（你的${withGong(roleOf(b.gong.branch))}）${b.dignity ? "，" + b.dignity.text : ""}`, `in ${CAL.BRANCHES_PY[b.gong.branch]} (your ${roleOf(b.gong.branch)} house)${b.dignity ? ", " + b.dignity.text : ""}`) : "";
    mid = `<div class="zw-mid"><div><b>${T("七政四余盘", "Seven Governors chart")}</b> · ${st.sidereal ? T("恒星制", "sidereal") : T("回归制", "tropical")}</div>
      <div>${T(`命宫 <b>${CAL.BRANCHES[qz.ming.gong.branch]}宫（${AS.GONG_NAMES[qz.ming.gong.branch]}）</b>，命度 ${qz.ming.xiu.text}`, `Life palace <b>${CAL.BRANCHES_PY[qz.ming.gong.branch]}</b>, degree ${qz.ming.xiu.text}`)}</div>
      <div>${T(`命主 <b>${nm(qz.ming.lord)}</b> ${where(lord)}`, `Ruler <b>${nm(qz.ming.lord)}</b> ${where(lord)}`)}</div>
      <div>${T(`度主 <b>${nm(qz.ming.duLord)}</b> ${where(du)}`, `Mansion ruler <b>${nm(qz.ming.duLord)}</b> ${where(du)}`)}</div>
      <div>${T(`身宫 ${CAL.BRANCHES[qz.shen.branch]}宫（太阴所在），身主${nm(qz.shen.lord)}`, `Body palace ${CAL.BRANCHES_PY[qz.shen.branch]} (where the Moon is), ruler ${nm(qz.shen.lord)}`)}</div>
      <div class="hint" style="font-size:11.5px">${T("红框 = 命宫；格子下面是人事宫和地支宫；星名后是宿度；℞ = 逆行（罗计永远逆行）。", "Red = Life palace; ℞ = retrograde (Luohou and Jidu always move backward).")}</div></div>`;
  } else mid = `<div class="zw-mid">${T("没有出生时间或纬度，排不了命宫和人事宫，只列出各星的位置。", "Without a birth time or latitude there's no Life palace — only the positions are shown.")}</div>`;
  const cells = [cellHtml(5), cellHtml(6), cellHtml(7), cellHtml(8), cellHtml(4), mid, cellHtml(9), cellHtml(3), cellHtml(10), cellHtml(2), cellHtml(1), cellHtml(0), cellHtml(11)];
  const table = `<div class="tablewrap" style="margin-top:12px"><table class="t"><tr><th>${T("星", "Body")}</th><th>${T("宫", "Palace")}</th><th>${T("宿度", "Mansion")}</th><th>${T("庙旺", "Dignity")}</th><th>${T("人事宫", "House")}</th></tr>
    ${bodies.map(([k, b]) => `<tr><td><b>${esc(nm(k))}</b>${b.retro && !["luohou", "jidu"].includes(k) ? " ℞" : ""}</td><td>${T(`${CAL.BRANCHES[b.gong.branch]}宫 ${b.gong.deg.toFixed(1)}°`, `${CAL.BRANCHES_PY[b.gong.branch]} ${b.gong.deg.toFixed(1)}°`)}</td>
      <td>${esc(b.xiu.text)}</td><td>${b.dignity ? esc(b.dignity.text) : "—"}</td><td>${esc(roleOf(b.gong.branch)) || "—"}</td></tr>`).join("")}</table></div>`;
  $("cQz").innerHTML = `<h2>${T("七政四余", "Seven Governors & Four Remainders")}<small>${T("日月五星 + 罗睺、计都、月孛、紫气", "Sun, Moon, five planets + Luohou, Jidu, Yuebei, Ziqi")}</small></h2>
    <div class="seg-row" style="margin:8px 0">
      <div class="seg" id="qzGong" role="group" aria-label="${T("宫制", "Palaces")}"><button type="button" data-v="sid">${T("恒星制（宫随星宿）", "Sidereal")}</button><button type="button" data-v="trop">${T("回归制（宫随节气）", "Tropical")}</button></div>
      <div class="seg" id="qzLuo" role="group" aria-label="${T("罗计", "Nodes")}"><button type="button" data-v="old">${T("罗睺 = 降交点（星命家）", "Luohou = desc. node")}</button><button type="button" data-v="new">${T("罗睺 = 升交点（清新法）", "Luohou = asc. node")}</button></div>
    </div>
    <div class="zw-wrap"><div class="zw-board">${cells.join("")}</div></div>
    ${table}
    <p class="hint" style="margin-top:8px">${T("恒星制：宫和二十八宿一起随星空走（传统星命家多用）；回归制：宫随节气（清代时宪历），和西洋星座同界。罗睺、计都的定义历史上换过：星命家多沿用旧法（罗睺 = 降交点），清代新法反过来。紫气没有对应的天体，按《授时历》记载推算，各家起点不同。网上“上升X座 + 七政四余”的月运多半用回归制（和西洋星座同界），对照时把上面切到回归制。",
      "Sidereal: palaces move with the mansions and stars (most traditional astrologers); tropical: palaces follow the solar terms (Qing calendar), matching Western signs. The node names swapped in history: astrologers mostly keep the old use (Luohou = descending node), the Qing reform reversed it. Ziqi has no physical body; it follows the Shoushi calendar's record, and starting points differ between schools. Online 'X rising + Seven Governors' monthly readings mostly use the tropical frame — switch to it above when comparing.")}</p>`;
  seg($("qzGong"), st.sidereal ? "sid" : "trop");
  seg($("qzLuo"), st.newLuoJi ? "new" : "old");
  onSeg($("qzGong"), v => { st.sidereal = v === "sid"; saveSt(); run(); });
  onSeg($("qzLuo"), v => { st.newLuoJi = v === "new"; saveSt(); run(); });
}

// ---------- 西洋占星 ----------
const SIGN_TRAITS = [["主动、直接、敢闯", "bold, direct, pioneering"], ["稳重、务实、重享受", "steady, practical, sensual"], ["好奇、灵活、善沟通", "curious, versatile, talkative"],
  ["重感情、顾家、敏感", "caring, home-loving, sensitive"], ["自信、热情、重面子", "confident, warm, proud"], ["细致、讲条理、爱完善", "precise, orderly, improving"],
  ["讲和谐、重关系、有审美", "harmonious, relational, aesthetic"], ["专注、深沉、意志强", "intense, private, determined"], ["乐观、爱自由、看得远", "optimistic, free, far-seeing"],
  ["有耐心、重目标、负责任", "patient, ambitious, responsible"], ["独立、理性、有新想法", "independent, rational, inventive"], ["体贴、想象力强、随缘", "empathetic, imaginative, flowing"]];
const ELEM = [["火", "Fire"], ["土", "Earth"], ["风", "Air"], ["水", "Water"]], MODE = [["本位", "Cardinal"], ["固定", "Fixed"], ["变动", "Mutable"]];
function wheelSvg(nat) {
  const S = 360, C = S / 2, R1 = 172, R2 = 146, R3 = 122, R4 = 66;
  const asc = nat.pts.asc != null ? nat.pts.asc : 0;
  const ang = lon => (180 + (lon - asc)) * Math.PI / 180;
  const xy = (lon, r) => [C + r * Math.cos(ang(lon)), C - r * Math.sin(ang(lon))];
  const f = v => v.toFixed(1);
  const EL_FILL = ["rgba(242,54,69,0.10)", "rgba(178,94,0,0.09)", "rgba(41,98,255,0.09)", "rgba(8,153,129,0.10)"];
  const ASP_COL = { conj: "var(--info)", sext: "var(--good)", trine: "var(--good)", square: "var(--bad)", opp: "var(--bad)" };
  let s = `<svg class="wheel" viewBox="-20 -20 ${S + 40} ${S + 40}" role="img" aria-label="${esc(T("西洋星盘", "Western birth chart wheel"))}">`;
  for (let i = 0; i < 12; i++) {
    const [x1, y1] = xy(i * 30, R1), [x2, y2] = xy((i + 1) * 30, R1);
    const [x3, y3] = xy((i + 1) * 30, R2), [x4, y4] = xy(i * 30, R2);
    s += `<path d="M${f(x1)} ${f(y1)} A${R1} ${R1} 0 0 0 ${f(x2)} ${f(y2)} L${f(x3)} ${f(y3)} A${R2} ${R2} 0 0 1 ${f(x4)} ${f(y4)} Z" fill="${EL_FILL[i % 4]}"/>`;
  }
  s += `<circle cx="${C}" cy="${C}" r="${R1}" fill="none" stroke="var(--axis)" stroke-width="1.2"/><circle cx="${C}" cy="${C}" r="${R2}" fill="none" stroke="var(--axis)"/><circle cx="${C}" cy="${C}" r="${R4}" fill="none" stroke="var(--grid)" stroke-width="1.1"/>`;
  for (let d = 0; d < 360; d += 5) {
    const len = d % 30 === 0 ? R1 - R2 : d % 10 === 0 ? 5 : 3;
    const [x1, y1] = xy(d, R2), [x2, y2] = xy(d, d % 30 === 0 ? R1 : R2 - len);
    s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${d % 30 === 0 ? "var(--axis)" : "var(--grid)"}" stroke-width="${d % 30 === 0 ? 1 : 0.7}"/>`;
  }
  for (let i = 0; i < 12; i++) {
    const [tx, ty] = xy(i * 30 + 15, (R1 + R2) / 2);
    s += `<text x="${f(tx)}" y="${f(ty)}" text-anchor="middle" dominant-baseline="central" font-size="14.5" fill="var(--ink-2)" class="glyph">${AS.SIGN_GLYPH[i]}</text>`;
  }
  if (nat.houses) nat.houses.cusps.forEach((c, i) => {
    const [x1, y1] = xy(c, R4), [x2, y2] = xy(c, R2), axis = i % 3 === 0;
    s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${axis ? "var(--ink-2)" : "var(--grid)"}" stroke-width="${axis ? 1.5 : 0.9}"${axis ? "" : ' stroke-dasharray="3 3"'}/>`;
    const span = AS.angDiff(nat.houses.cusps[(i + 1) % 12], c);
    const mid = c + (span < 0 ? span + 360 : span) / 2;
    const [hx, hy] = xy(mid, R4 + 10);
    s += `<text x="${f(hx)}" y="${f(hy)}" text-anchor="middle" dominant-baseline="central" font-size="9.5" fill="var(--muted)">${i + 1}</text>`;
  });
  const aspList = (nat.aspects || []).filter(x => x.a !== "node" && x.b !== "node" && nat.pts[x.a] != null && nat.pts[x.b] != null).slice(0, 18);
  for (const x of aspList) {
    const [x1, y1] = xy(nat.pts[x.a], R4 - 2), [x2, y2] = xy(nat.pts[x.b], R4 - 2);
    const op = Math.max(0.24, Math.min(0.92, 1 - x.orb / 9)).toFixed(2);
    const dash = x.id === "sext" ? ' stroke-dasharray="3 2"' : "";
    s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${ASP_COL[x.id] || "var(--muted)"}" stroke-opacity="${op}" stroke-width="${x.orb < 2 ? 1.7 : 1.1}"${dash}><title>${esc(AS.bodyName(x.a) + " " + x.name + " " + AS.bodyName(x.b) + " (" + x.orb.toFixed(1) + "°)")}</title></line>`;
  }
  const placed = [];
  const list = AS.BODY_ORDER.map(n => ({ n, lon: nat.pts[n], retro: !!(nat.pos && nat.pos.bodies[n] && nat.pos.bodies[n].retro) })).sort((a, b) => a.lon - b.lon);
  for (const p of list) {
    let lvl = 0;
    while (lvl < 4 && placed.some(q => q.lvl === lvl && Math.abs(AS.angDiff(p.lon, q.lon)) < 8.5)) lvl++;
    placed.push({ ...p, lvl });
    const r = R3 - Math.min(lvl, 3) * 14.5, [x, y] = xy(p.lon, r), [mx, my] = xy(p.lon, R2), [mx2, my2] = xy(p.lon, R2 - 6);
    s += `<line x1="${f(mx)}" y1="${f(my)}" x2="${f(mx2)}" y2="${f(my2)}" stroke="var(--ink)" stroke-width="1.3"/>`;
    s += `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" font-size="14" fill="var(--ink)" class="glyph"><title>${esc(AS.bodyName(p.n) + " " + AS.posText(p.lon) + (p.retro ? " ℞" : ""))}</title>${AS.glyph(p.n)}${p.retro ? '<tspan font-size="8" dy="-4" fill="var(--warn)">℞</tspan>' : ""}</text>`;
  }
  if (nat.pts.asc != null) {
    const [ax, ay] = xy(asc, R1 + 3), [mx, my] = xy(nat.pts.mc, R1 + 3);
    s += `<text x="${f(ax - 4)}" y="${f(ay)}" text-anchor="end" dominant-baseline="central" font-size="10.5" font-weight="700" fill="var(--c-red)">AC</text>`;
    s += `<text x="${f(mx)}" y="${f(my - 5)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--c-red)">MC</text>`;
  }
  return s + `</svg>`;
}
function renderWest() {
  const ch = chart, nat = ch.natal, pts = nat.pts;
  const big = [["sun", T("太阳星座", "Sun sign"), T("你是什么样的人、想成为什么", "who you are and want to be")],
               ["moon", T("月亮星座", "Moon sign"), T("情绪、安全感、在家里的样子", "feelings, comfort, you at home")],
               ["asc", T("上升星座", "Rising sign"), T("给人的第一印象、做事的方式", "first impressions, how you start things")]]
    .filter(([k]) => pts[k] != null).map(([k, h, d]) => { const s = AS.signOf(pts[k]); return `<div class="sum-card"><div class="h">${h}</div><div class="big">${AS.signName(s)} <span class="glyph">${AS.SIGN_GLYPH[s]}</span></div>
      ${esc(T(SIGN_TRAITS[s][0], SIGN_TRAITS[s][1]))}<div class="hint">${esc(d)} · ${AS.degText(pts[k])}</div></div>`; }).join("");
  const rows = [...AS.BODY_ORDER, "node"].map(n => {
    const b = n === "node" ? null : nat.pos.bodies[n], h = nat.houses ? AS.houseOf(pts[n], nat.houses.cusps) : null;
    return `<tr><td><span class="glyph">${AS.glyph(n)}</span> ${esc(AS.bodyName(n))}${b && b.retro ? " ℞" : ""}</td><td>${esc(AS.posText(pts[n]))}</td><td class="num">${h || "—"}</td></tr>`;
  }).join("") + (pts.asc != null ? `<tr><td><b>AC</b> ${T("上升点", "Ascendant")}</td><td>${esc(AS.posText(pts.asc))}</td><td class="num">1</td></tr><tr><td><b>MC</b> ${T("天顶", "Midheaven")}</td><td>${esc(AS.posText(pts.mc))}</td><td class="num">10</td></tr>` : "");
  const asp = nat.aspects.filter(x => x.a !== "node" && x.b !== "node").slice(0, 14).map(x => `<tr><td>${esc(AS.bodyName(x.a))} ${esc(x.name)} ${esc(AS.bodyName(x.b))}</td><td class="num">${x.orb.toFixed(1)}°</td></tr>`).join("");
  // 元素、模式：十颗星各 1 分，上升点 1 分
  const el = [0, 0, 0, 0], md = [0, 0, 0];
  for (const n of [...AS.BODY_ORDER, ...(pts.asc != null ? ["asc"] : [])]) { const s = AS.signOf(pts[n]); el[s % 4]++; md[s % 3]++; }
  const barsOf = (arr, names) => { const mx = Math.max(...arr); return `<div class="bars">${arr.map((v, i) => `<div class="bar"><span>${esc(T(names[i][0], names[i][1]))}</span><div class="track"><i style="width:${(v / mx * 100).toFixed(0)}%"></i></div><span class="val">${v}</span></div>`).join("")}</div>`; };
  $("cWest").innerHTML = `<h2>${T("西洋占星（本命盘）", "Western astrology (natal chart)")}<small>${T("回归黄道", "tropical zodiac")}</small></h2>
    <div class="seg-row" style="margin:8px 0"><div class="seg" id="hsSeg" role="group" aria-label="${T("宫位制", "House system")}">
      <button type="button" data-v="placidus">${T("普拉西度制", "Placidus")}</button><button type="button" data-v="whole">${T("整宫制", "Whole sign")}</button></div>
      ${nat.houses && nat.houses.fallback ? `<span class="hint">${T("出生地在极圈附近，普拉西度制求不出来，改用波菲利制。", "Placidus fails this close to the poles; Porphyry is used.")}</span>` : ""}</div>
    <div class="big3">${big}</div>
    <div class="wheel-wrap"><div>${wheelSvg(nat)}</div>
      <div><div class="tablewrap"><table class="t"><tr><th>${T("星体", "Body")}</th><th>${T("位置", "Position")}</th><th>${T("宫", "House")}</th></tr>${rows}</table></div></div></div>
    <div class="lists2" style="margin-top:12px">
      <div><h3 style="margin-top:0">${T("主要相位（容许度从小到大）", "Main aspects (tightest first)")}</h3><div class="tablewrap"><table class="t">${asp || `<tr><td class="hint">—</td></tr>`}</table></div></div>
      <div><h3 style="margin-top:0">${T("元素和模式", "Elements and modes")}</h3>${barsOf(el, ELEM)}<div style="height:10px"></div>${barsOf(md, MODE)}</div></div>
    ${ch.noTime ? `<p class="hint" style="margin-top:8px">${T("没有出生时间：按中午排，没有上升点和宫位，月亮位置可能差几度。", "No birth time: drawn for noon, with no rising sign or houses; the Moon may be off by a few degrees.")}</p>` : ""}`;
  seg($("hsSeg"), st.houseSys);
  onSeg($("hsSeg"), v => { st.houseSys = v; saveSt(); run(); });
}

// ============================================================
//  开始
// ============================================================
setupForm();
setupRes();
setupAsk();
onSeg($("perSeg"), v => { st.per = v; saveSt(); if (chart) renderFortune({ year: F.period(chart, noonToday(), "year"), month: F.period(chart, noonToday(), "month"), day: F.period(chart, noonToday(), "day") }); });
$("perDate").addEventListener("change", () => { st.pick = $("perDate").value; saveSt(); if (chart) renderFortune({}); });
function noonToday() { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12); }
if (st.per === "pick" && st.pick) $("perDate").value = st.pick;
run();
