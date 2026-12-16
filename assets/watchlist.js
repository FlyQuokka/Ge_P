// 首页「自选」：本机保存的自选清单 + 目标价提醒（不上传任何东西，只存在这台设备的浏览器里）
// 放置位置：assets/watchlist.js（index.html 引用；对外是 window.GEPWatch）
//   存储：localStorage "ge_p_watchlist_v1" = [{ kind, id, label, label_zh, g?, alertDir: "above"|"below"|null, alertVal: Number|null }, …]
//   kind：stock（data/stocks）、commodity（GOLD/BRENT/WTI）、fx（AUDCNY 这样 6 个字母）、bond（US10Y）、suburb（ABS SA2 代码，g = 所属首府区）
//   render(el, ctx)：ctx = { stocks: Promise<{list, summary}>, commodities: Promise<首页 loadCommodities() 的结果>, bonds: Promise<summary> }
//   区域房价：自选里的区读 data/suburbs/<g>.json；搜索时才下载 data/suburbs/index.json（600 KB，打字才加载）
(function () {
  "use strict";
  const KEY = "ge_p_watchlist_v1";
  const T = window.T || (zh => zh);
  const en = () => !!(window.GEP && GEP.en);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DEFAULTS = [
    { kind: "stock", id: "^GSPC", label: "S&P 500", label_zh: "标普 500" },
    { kind: "stock", id: "AAPL", label: "Apple (AAPL)", label_zh: "苹果 AAPL" },
    { kind: "commodity", id: "GOLD", label: "Gold Spot", label_zh: "国际金价" },
    { kind: "fx", id: "AUDCNY", label: "AUD / CNY", label_zh: "澳元/人民币" },
    { kind: "bond", id: "US10Y", label: "US 10Y Yield", label_zh: "美债 10Y" },
    { kind: "suburb", id: "503011035", label: "Nedlands - Dalkeith - Crawley", label_zh: "Nedlands - Dalkeith - Crawley", g: "5GPER" }
  ];
  const KINDS = ["stock", "commodity", "fx", "bond", "suburb"];
  const COMMOD = { GOLD: ["gold", "Gold Spot", "国际金价"], BRENT: ["brent", "Brent Crude", "布伦特原油"], WTI: ["wti", "WTI Crude", "WTI 原油"] };
  const PAIRS = ["AUDCNY", "AUDUSD", "USDCNY", "EURUSD", "EURAUD"];
  const CUR_ZH = { AUD: "澳元", CNY: "人民币", USD: "美元", EUR: "欧元" };
  // 汇率页能选的任意两种货币都能进自选（fxDaily 以美元为基准，有哪种货币就能算哪对）
  const ALL_PAIRS = PAIRS.concat(Object.keys(CUR_ZH).flatMap(a => Object.keys(CUR_ZH).filter(b => b !== a).map(b => a + b)).filter(p => !PAIRS.includes(p)));
  const isPair = id => /^[A-Z]{6}$/.test(String(id));
  const BONDS = { US: ["US", "美债"], AU: ["Australia", "澳债"], CN: ["China", "中债"], JP: ["Japan", "日债"], GB: ["UK", "英债"], DE: ["Germany", "德债"] };

  // ---------- 存储 ----------
  const clean = it => ({
    kind: it.kind, id: String(it.id), label: String(it.label || it.id), label_zh: String(it.label_zh || it.label || it.id),
    ...(it.g ? { g: String(it.g) } : {}),
    alertDir: it.alertDir === "above" || it.alertDir === "below" ? it.alertDir : null,
    alertVal: it.alertDir && isFinite(it.alertVal) && it.alertVal !== null && it.alertVal !== "" ? Number(it.alertVal) : null
  });
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw == null) return DEFAULTS.map(clean);
      const a = JSON.parse(raw);
      if (Array.isArray(a)) return a.filter(x => x && KINDS.includes(x.kind) && x.id).map(clean);
    } catch (e) {}
    return DEFAULTS.map(clean);
  }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} return list; }
  const same = (x, kind, id) => x.kind === kind && x.id === String(id);
  const W = {
    list: () => load(),
    add(item) {
      if (!item || !KINDS.includes(item.kind) || !item.id) return load();
      const l = load();
      if (!l.some(x => same(x, item.kind, item.id))) l.push(clean(item));
      return save(l);
    },
    remove: (kind, id) => save(load().filter(x => !same(x, kind, id))),
    setAlert(kind, id, dir, val) {
      const v = Number(val);
      if ((dir !== "above" && dir !== "below") || !isFinite(v)) return load();
      return save(load().map(x => same(x, kind, id) ? { ...x, alertDir: dir, alertVal: v } : x));
    },
    clearAlert: (kind, id) => save(load().map(x => same(x, kind, id) ? { ...x, alertDir: null, alertVal: null } : x)),
    reset() { try { localStorage.removeItem(KEY); } catch (e) {} return load(); },
    has: (kind, id) => load().some(x => same(x, kind, id)),
    toggle(item) {
      if (!item || !KINDS.includes(item.kind) || !item.id) return false;
      if (W.has(item.kind, item.id)) { W.remove(item.kind, item.id); return false; }
      W.add(item);
      return true;
    },
    // 各页面的「☆ 加入自选」按钮：getItem() 返回当前选中项（返回 null 就藏起按钮）；返回 refresh()，换了选中项就调用一次
    bindPin(btn, getItem) {
      if (!btn) return () => {};
      btn.type = "button";
      btn.classList.add("pin-btn");
      const refresh = () => {
        const it = getItem();
        btn.hidden = !it;
        if (!it) return;
        const on = W.has(it.kind, it.id);
        btn.classList.toggle("is-pinned", on);
        btn.setAttribute("aria-pressed", String(on));
        btn.textContent = on ? T("★ 已自选", "★ Watched") : T("☆ 加入自选", "☆ Watch");
        btn.title = on ? T("已在首页自选里，点一下移除", "On your Home watchlist — click to remove") : T("加到首页自选", "Add to your Home watchlist");
      };
      btn.addEventListener("click", () => { const it = getItem(); if (it) W.toggle(it); refresh(); });
      window.addEventListener("storage", e => { if (e.key === KEY) refresh(); });
      refresh();
      return refresh;
    }
  };

  // ---------- 数字 ----------
  const loc = () => (en() ? "en-AU" : "zh-CN");
  const fnum = (v, d) => v.toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d });
  const getJson = path => fetch(path, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(path); return r.json(); });
  const regionCache = {};
  const loadRegion = g => regionCache[g] || (regionCache[g] = getJson("data/suburbs/" + encodeURIComponent(g) + ".json").catch(e => { delete regionCache[g]; throw e; }));
  let indexP = null;
  const loadIndex = () => indexP || (indexP = getJson("data/suburbs/index.json").catch(e => { indexP = null; throw e; }));
  const lastTwo = arr => { const out = []; for (let i = arr.length - 1; i >= 0 && out.length < 2; i--) if (arr[i] != null) out.push(arr[i]); return out; };

  function href(it) {
    if (it.kind === "stock") return "stocks.html?s=" + encodeURIComponent(it.id);
    if (it.kind === "commodity") return "commodities.html#" + (it.id === "GOLD" ? "gold" : "oil");
    if (it.kind === "fx") return isPair(it.id) ? "fx.html?pair=" + encodeURIComponent(it.id) : "fx.html";
    if (it.kind === "bond") return "bonds.html";
    return "houseprices.html#area=" + encodeURIComponent(it.id);
  }

  // 每一行的数字：{ v: 用来比较目标的数, text, ch: 涨跌（% 或 bp）, chText, chLabel }
  async function quote(it, D) {
    if (it.kind === "stock") {
      const S = D.stocks && D.stocks.summary.symbols[it.id];
      if (!S) return null;
      const meta = (D.stocks.list.symbols || []).find(x => x.y === it.id) || {};
      const d = (S.cur === "JPY" || S.cur === "KRW") && meta.t !== "index" && S.c >= 100 ? 0 : 2;
      const ch = S.p ? (S.c / S.p - 1) * 100 : null;
      return { v: S.c, text: fnum(S.c, d), dp: d, ch, chText: pctTxt(ch), chLabel: T("1 天", "1D") };
    }
    if (it.kind === "commodity") {
      const k = COMMOD[it.id], C = D.commodities;
      if (!k || !C) return null;
      const s = C.series[k[0]], pts = s.daily.length ? s.daily : s.monthly;
      if (!pts.length) return null;
      const a = pts[pts.length - 1], b = pts[pts.length - 2];
      const ch = b ? (a.v / b.v - 1) * 100 : null;
      const d = a.v >= 1000 ? 0 : 2;
      return { v: a.v, text: "US$" + fnum(a.v, d), dp: d, ch, chText: pctTxt(ch), chLabel: s.daily.length ? T("1 天", "1D") : T("1 月", "1M") };
    }
    if (it.kind === "fx") {
      const F = D.commodities && D.commodities.fxDaily, A = it.id.slice(0, 3), B = it.id.slice(3);
      if (!F || !isPair(it.id) || A === B) return null;
      const r = (cur, i) => (cur === "USD" ? 1 : F[cur] ? F[cur][i] : null);
      const val = i => { const x = r(A, i), y = r(B, i); return x != null && y != null ? y / x : null; };
      const got = [];
      for (let i = F.dates.length - 1; i >= 0 && got.length < 2; i--) { const v = val(i); if (v != null) got.push(v); }
      if (!got.length) return null;
      const ch = got[1] ? (got[0] / got[1] - 1) * 100 : null;
      return { v: got[0], text: fnum(got[0], 4), dp: 4, ch, chText: pctTxt(ch), chLabel: T("1 天", "1D") };
    }
    if (it.kind === "bond") {
      const S = D.bonds && D.bonds[it.id.slice(0, 2)], b = S && S["10"];
      if (!b) return null;
      const ch = b.y1ago ? (b.latest.value - b.y1ago.value) * 100 : null;
      return { v: b.latest.value, text: b.latest.value.toFixed(2) + "%", dp: 2, ch,
               chText: ch == null ? "—" : (ch > 0 ? "+" : ch < 0 ? "−" : "") + Math.abs(Math.round(ch)) + "bp", chLabel: T("1 年", "1Y") };
    }
    if (it.kind === "suburb") {
      if (!it.g) return null;
      const R = await loadRegion(it.g), s = R.sa2 && R.sa2[it.id];
      if (!s) return null;
      const useH = (s.h || []).some(v => v != null), [a, b] = lastTwo(useH ? s.h : s.u || []);
      if (a == null) return null;
      const ch = b ? (a / b - 1) * 100 : null;
      const fy = R.years ? R.years[R.years.length - 1] : "";
      return { v: a, text: "$" + (a >= 1e6 ? fnum(a / 1e6, 2) + "M" : Math.round(a / 1000) + "k"), dp: 0, ch, chText: pctTxt(ch),
               chLabel: (useH ? T("独立屋 ", "House ") : T("单元 ", "Unit ")) + "FY" + String(fy).slice(-2) };
    }
    return null;
  }
  const pctTxt = p => (p == null || !isFinite(p) ? "—" : (p > 0 ? "+" : p < 0 ? "−" : "") + Math.abs(p).toFixed(2) + "%");
  const hit = (it, q) => q && it.alertDir && it.alertVal != null && (it.alertDir === "above" ? q.v >= it.alertVal : q.v <= it.alertVal);
  const name = it => (en() ? it.label : it.label_zh);

  // ---------- 搜索候选 ----------
  function staticCands(D) {
    const out = [];
    if (D.stocks) {
      const sum = D.stocks.summary.symbols;
      for (const s of D.stocks.list.symbols || []) if (sum[s.y]) out.push({ kind: "stock", id: s.y,
        label: s.t === "index" ? s.en : `${s.en} (${s.y})`, label_zh: s.t === "index" ? s.zh : `${s.zh} ${s.y}`, hay: (s.y + " " + s.en + " " + s.zh).toLowerCase() });
    }
    for (const id in COMMOD) out.push({ kind: "commodity", id, label: COMMOD[id][1], label_zh: COMMOD[id][2], hay: (id + " " + COMMOD[id][1] + " " + COMMOD[id][2] + " oil gold 石油 黄金").toLowerCase() });
    for (const id of ALL_PAIRS) { const a = id.slice(0, 3), b = id.slice(3);
      out.push({ kind: "fx", id, label: `${a} / ${b}`, label_zh: `${CUR_ZH[a]}/${CUR_ZH[b]}`, hay: (id + " " + a + "/" + b + " " + CUR_ZH[a] + CUR_ZH[b] + " fx 汇率").toLowerCase() }); }
    for (const c in BONDS) out.push({ kind: "bond", id: c + "10Y", label: `${BONDS[c][0]} 10Y Yield`, label_zh: `${BONDS[c][1]} 10Y`,
      hay: (c + "10y " + BONDS[c][0] + " " + BONDS[c][1] + " bond yield 国债").toLowerCase() });
    return out;
  }
  function suburbCands(I, q) {
    const out = [], seen = new Set(), st = { 1: "NSW", 2: "VIC", 3: "QLD", 4: "SA", 5: "WA", 6: "TAS", 7: "NT", 8: "ACT" };
    const push = (r, extra) => { if (seen.has(r[0]) || out.length >= 8) return; seen.add(r[0]);
      out.push({ kind: "suburb", id: r[0], g: r[2], label: r[1], label_zh: r[1], sub: (extra ? extra + " · " : "") + (st[r[0].charAt(0)] || "") }); };
    for (const r of I.s || []) if (out.length < 8 && String(r[0]).toLowerCase().startsWith(q) && I.a[r[2]]) push(I.a[r[2]], r[0] + " " + r[1]);
    for (const r of I.a || []) if (out.length < 8 && r[1].toLowerCase().includes(q)) push(r);
    return out;
  }
  const KIND_TAG = { stock: ["股票", "Stock"], commodity: ["商品", "Cmdty"], fx: ["汇率", "FX"], bond: ["国债", "Bond"], suburb: ["区域", "Suburb"] };

  // ---------- 画 ----------
  function render(el, ctx) {
    if (!el) return;
    ctx = ctx || {};
    const D = {};
    let ready = false, editing = null, addOpen = false, cands = null, query = "";
    el.classList.add("wl");
    el.innerHTML = `<div class="wl-head"><h2>${esc(T("自选", "Watchlist"))}<span class="wl-count"></span></h2>
        <button type="button" class="wl-addbtn" data-act="toggle-add" aria-expanded="false">${esc(T("+ 添加自选", "+ Add"))}</button></div>
      <div class="wl-add" hidden>
        <input type="search" class="wl-q" autocomplete="off" spellcheck="false" placeholder="${esc(T("搜股票、黄金、汇率、国债、区名…", "Search stocks, gold, FX, bonds, suburbs…"))}" aria-label="${esc(T("搜索要添加的项目", "Search items to add"))}">
        <div class="wl-res" role="listbox"></div>
      </div>
      <div class="wl-cols" aria-hidden="true"><span>${esc(T("名称", "Symbol"))}</span><span>${esc(T("最新", "Last"))}</span><span>${esc(T("涨跌", "Chg"))}</span><span>${esc(T("目标", "Alert"))}</span><span></span></div>
      <div class="wl-rows"><div class="skel" style="height:120px"></div></div>
      <p class="wl-note">${esc(T("只存在这台设备的浏览器里 · 数据跟各页面同一份", "Saved only in this browser · same data as each page"))} · <button type="button" class="wl-link" data-act="reset">${esc(T("恢复默认", "Reset"))}</button></p>`;
    const rowsEl = el.querySelector(".wl-rows"), addEl = el.querySelector(".wl-add"), qEl = el.querySelector(".wl-q"), resEl = el.querySelector(".wl-res");

    async function drawRows() {
      const list = load();
      el.querySelector(".wl-count").textContent = list.length ? " " + list.length : "";
      if (!list.length) { rowsEl.innerHTML = `<p class="wl-empty">${esc(T("还没有自选，点「+ 添加自选」。", "Nothing here yet — tap “+ Add”."))}</p>`; return; }
      const qs = await Promise.all(list.map(it => quote(it, D).catch(() => null)));
      rowsEl.innerHTML = list.map((it, i) => {
        const q = qs[i], key = it.kind + "|" + it.id, isHit = hit(it, q);
        const cls = !q || q.ch == null ? "" : q.ch > 0 ? "up" : q.ch < 0 ? "down" : "";
        const tgt = it.alertDir && it.alertVal != null
          ? (isHit ? `<span class="wl-tgt hit">${esc(T("🎯 触达目标", "🎯 Target Hit"))}</span>`
                   : `<span class="wl-tgt">${it.alertDir === "above" ? "≥" : "≤"} ${esc(fnum(it.alertVal, q ? Math.min(q.dp, 4) : 2))}</span>`)
          : `<span class="wl-tgt none">—</span>`;
        let h = `<div class="wl-row${isHit ? " is-hit" : ""}" data-k="${esc(key)}">
          <a class="wl-name" href="${esc(href(it))}"><span class="wl-tag">${esc(T(...KIND_TAG[it.kind]))}</span><b>${esc(name(it))}</b></a>
          <span class="wl-val">${q ? esc(q.text) : "—"}</span>
          <span class="wl-ch ${cls}" title="${q ? esc(q.chLabel) : ""}">${q ? esc(q.chText) : "—"}<small>${q ? esc(q.chLabel) : ""}</small></span>
          ${tgt}
          <span class="wl-act"><button type="button" class="wl-ib" data-act="edit" aria-label="${esc(T("设置目标提醒", "Set alert"))}" title="${esc(T("设置目标提醒", "Set alert"))}">🎯</button><button type="button" class="wl-ib" data-act="remove" aria-label="${esc(T("移除", "Remove"))}" title="${esc(T("移除", "Remove"))}">✕</button></span>
        </div>`;
        if (editing === key) h += `<form class="wl-form" data-k="${esc(key)}">
            <select name="dir" aria-label="${esc(T("方向", "Direction"))}"><option value="above"${it.alertDir !== "below" ? " selected" : ""}>${esc(T("涨到 ≥", "Above ≥"))}</option><option value="below"${it.alertDir === "below" ? " selected" : ""}>${esc(T("跌到 ≤", "Below ≤"))}</option></select>
            <input name="val" type="number" step="any" inputmode="decimal" required value="${it.alertVal != null ? esc(it.alertVal) : q ? esc(Number(q.v.toFixed(q.dp))) : ""}" aria-label="${esc(T("目标值", "Target value"))}">
            <button type="submit" class="wl-btn pri">${esc(T("保存", "Save"))}</button>
            ${it.alertDir ? `<button type="button" class="wl-btn" data-act="clear">${esc(T("清除", "Clear"))}</button>` : ""}
            <button type="button" class="wl-btn" data-act="cancel">${esc(T("取消", "Cancel"))}</button>
          </form>`;
        return h;
      }).join("");
      const f = rowsEl.querySelector(".wl-form input[name=val]");
      if (f) f.focus();
    }

    async function drawResults() {
      const q = query.trim().toLowerCase();
      if (!q) { resEl.innerHTML = ""; return; }
      const pool = ready ? cands || (cands = staticCands(D)) : staticCands(D);   // 数据到了才缓存，免得少了股票
      const have = new Set(load().map(x => x.kind + "|" + x.id));
      let list = pool.filter(c => c.hay.includes(q)).slice(0, 10);
      if (q.length >= 2) {
        resEl.dataset.loading = "1";
        try { const I = await loadIndex(); if (query.trim().toLowerCase() !== q) return; list = list.concat(suburbCands(I, q)); } catch (e) {}
        delete resEl.dataset.loading;
      }
      resEl._items = list;
      resEl.innerHTML = list.length ? list.map((c, i) => {
        const had = have.has(c.kind + "|" + c.id);
        return `<button type="button" class="wl-opt" data-i="${i}"${had ? " disabled" : ""}><span class="wl-tag">${esc(T(...KIND_TAG[c.kind]))}</span><b>${esc(en() ? c.label : c.label_zh)}</b><small>${esc(had ? T("已在自选", "Added") : c.sub || c.id)}</small></button>`;
      }).join("") : `<p class="wl-empty">${esc(T("没找到", "No matches"))}</p>`;
    }

    el.addEventListener("click", e => {
      const b = e.target.closest("[data-act]");
      if (b && el.contains(b)) {
        const act = b.dataset.act, row = b.closest("[data-k]"), k = row ? row.dataset.k.split("|") : null;
        const kind = k && k[0], id = k && k.slice(1).join("|");
        if (act === "toggle-add") {
          addOpen = !addOpen; addEl.hidden = !addOpen; b.setAttribute("aria-expanded", String(addOpen));
          b.textContent = addOpen ? T("× 收起", "× Close") : T("+ 添加自选", "+ Add");
          if (addOpen) qEl.focus();
          return;
        }
        if (act === "reset") { W.reset(); editing = null; drawRows(); drawResults(); return; }
        if (act === "edit") editing = editing === kind + "|" + id ? null : kind + "|" + id;
        else if (act === "remove") { W.remove(kind, id); if (editing === kind + "|" + id) editing = null; drawResults(); }
        else if (act === "clear") { W.clearAlert(kind, id); editing = null; }
        else if (act === "cancel") editing = null;
        if (ready) drawRows();
        return;
      }
      const o = e.target.closest(".wl-opt");
      if (o && resEl._items) {
        const c = resEl._items[Number(o.dataset.i)];
        if (c) { W.add({ kind: c.kind, id: c.id, label: c.label, label_zh: c.label_zh, g: c.g }); if (ready) drawRows(); drawResults(); }
      }
    });
    el.addEventListener("submit", e => {
      const f = e.target.closest(".wl-form");
      if (!f) return;
      e.preventDefault();
      const k = f.dataset.k.split("|"), v = f.elements.val.value;
      if (v === "" || !isFinite(Number(v))) { f.elements.val.focus(); return; }
      W.setAlert(k[0], k.slice(1).join("|"), f.elements.dir.value, Number(v));
      editing = null;
      drawRows();
    });
    el.addEventListener("keydown", e => {
      if (e.key === "Escape" && editing) { editing = null; drawRows(); }
    });
    let timer = 0;
    qEl.addEventListener("input", () => { query = qEl.value; clearTimeout(timer); timer = setTimeout(drawResults, 120); });

    const settle = p => Promise.resolve(p).then(v => v, () => null);
    Promise.all([settle(ctx.stocks), settle(ctx.commodities), settle(ctx.bonds)]).then(([s, c, b]) => {
      D.stocks = s; D.commodities = c; D.bonds = b;
      ready = true;
      drawRows();
    });
  }

  W.render = render;
  W.quote = quote;   // 首页「今日早报」用同一套算法判断是否触达目标
  W.hit = hit;
  window.GEPWatch = W;
})();
