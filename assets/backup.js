// 数据备份与恢复（2026-12-16 加入）：把浏览器里本站存的设置（localStorage 里 ge_p_ 开头的键）导出成一个 .json 文件，
// 换电脑、换浏览器时再导入。全部在浏览器里完成，不经过任何服务器，也不上传。
// 放置位置：仓库里的 assets/backup.js
//
//   首页：<script src="assets/backup.js?v=1"></script>，按钮 #backupBtn 点了打开
//   其他页：⌘K 搜索框里的「数据备份与恢复」会按需加载本文件，然后调用 GEPBackup.open()
//
// 备份文件格式：{ app: "Ge_P", version: 1, exportedAt: ISO 时间, keys: { "ge_p_…": 原样的字符串 } }
(function () {
  "use strict";
  if (window.GEPBackup) return;

  const T = window.T || (zh => zh);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PREFIX = "ge_p_";
  const KEY_RE = /^ge_p_[A-Za-z0-9_]{1,60}$/;
  const MAX_KEYS = 50;
  const MAX_BYTES = 5 * 1024 * 1024;   // localStorage 一般只有 5MB，再大的文件肯定不是本站导出的
  const WATCH_KEY = "ge_p_watchlist_v1", NEWS_KEY = "ge_p_news_saved_v1", NEWS_MAX = 300;
  const RELOAD_MS = 1600;

  // ---------- 读写本机存储 ----------
  function localKeys() {
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) { const v = localStorage.getItem(k); if (typeof v === "string") out[k] = v; }
      }
    } catch (e) {}
    return out;
  }
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };

  // 一份键值表里各有多少东西（本机和备份文件都用这个）
  function summarize(map) {
    const arrLen = k => { const a = parse(map[k]); return Array.isArray(a) ? a.length : null; };
    let shortlist = null;
    const hh = parse(map.ge_p_househunt);
    if (hh && hh.regions && typeof hh.regions === "object") {
      shortlist = 0;
      for (const r of Object.values(hh.regions)) {
        if (!r || typeof r !== "object") continue;
        if (Array.isArray(r.candidates)) shortlist += r.candidates.length;
        if (r.rent && Array.isArray(r.rent.candidates)) shortlist += r.rent.candidates.length;
      }
    }
    let profiles = null;
    const b = parse(map.ge_p_fengshui_birth);
    if (b && typeof b === "object") profiles = Array.isArray(b.members) ? b.members.length : (b.date || b.time || b.place ? 1 : 0);
    const house = map.ge_p_fengshui != null && parse(map.ge_p_fengshui) != null;
    return { watch: arrLen(WATCH_KEY), news: arrLen(NEWS_KEY), shortlist, profiles, house, total: Object.keys(map).length };
  }
  function summaryHTML(s) {
    const row = (label, val) => `<li><span>${esc(label)}</span><b>${esc(val)}</b></li>`;
    const n = v => (v == null ? T("未保存", "None saved") : String(v));
    let html = row(T("自选列表", "Watchlist items"), s.watch == null ? T("默认", "Default") : s.watch) + row(T("收藏的新闻", "Saved news"), n(s.news));
    if (s.shortlist != null) html += row(T("找房候选房源", "Home Finder shortlist"), s.shortlist);
    if (s.profiles != null || s.house) {
      const parts = [];
      if (s.profiles != null) parts.push(T(`出生资料 ${s.profiles} 人`, `${s.profiles} birth profile${s.profiles === 1 ? "" : "s"}`));
      if (s.house) parts.push(T("风水房子 1 处", "1 feng shui home"));
      html += row(T("出生 / 风水资料", "Birth / Feng shui profiles"), parts.join(" · "));
    }
    html += row(T("ge_p_ 开头的键（合计）", "Total ge_p_* keys"), s.total);
    return `<ul class="bak-sum">${html}</ul>`;
  }

  // ---------- 导出 ----------
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  function exportBackup() {
    const keys = localKeys(), n = Object.keys(keys).length;
    if (!n) return { ok: false, msg: T("这台设备上还没有本站保存的数据，没有可导出的内容。", "Nothing saved on this device yet — nothing to export.") };
    const data = { app: "Ge_P", version: 1, exportedAt: new Date().toISOString(), keys };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url;
    a.download = `ge_p_backup_${today()}.json`;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return { ok: true, msg: T(`已导出 ${n} 项设置到 ${a.download}`, `Exported ${n} keys to ${a.download}`) };
  }

  // ---------- 导入：检查文件 ----------
  function validate(text) {
    const bad = msg => ({ ok: false, msg });
    const data = parse(text);
    if (!data || typeof data !== "object" || Array.isArray(data)) return bad(T("文件不是有效的 JSON 备份。", "This file isn't a valid JSON backup."));
    if (data.app !== undefined && data.app !== "Ge_P") return bad(T("这不是 Ge_P 的备份文件。", "This isn't a Ge_P backup file."));
    if (data.version !== undefined && data.version !== 1) return bad(T("备份文件的版本不认识（只支持第 1 版）。", "Unsupported backup version (only version 1 is supported)."));
    const k = data.keys;
    if (!k || typeof k !== "object" || Array.isArray(k)) return bad(T("文件里没有 keys 设置表。", "The file has no \"keys\" map."));
    const names = Object.keys(k);
    if (!names.length) return bad(T("备份文件是空的。", "The backup is empty."));
    if (names.length > MAX_KEYS) return bad(T(`键太多（${names.length} 个，最多 ${MAX_KEYS} 个），不像本站导出的文件。`, `Too many keys (${names.length}, max ${MAX_KEYS}) — this doesn't look like a Ge_P export.`));
    const wrongName = names.filter(n => !KEY_RE.test(n));
    if (wrongName.length) return bad(T(`有 ${wrongName.length} 个键不是 ge_p_ 开头，已拒绝整个文件。`, `${wrongName.length} key(s) don't start with ge_p_ — file rejected.`));
    const wrongVal = names.filter(n => typeof k[n] !== "string");
    if (wrongVal.length) return bad(T(`有 ${wrongVal.length} 个键的值不是文字，已拒绝整个文件。`, `${wrongVal.length} key(s) have non-string values — file rejected.`));
    const keys = {};
    names.forEach(n => { keys[n] = k[n]; });
    return { ok: true, keys, exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : "" };
  }

  // ---------- 导入：合并 / 覆盖 ----------
  const asArr = s => { const a = parse(s); return Array.isArray(a) ? a : []; };
  function mergeList(localStr, backupStr, idOf) {
    const out = [], seen = new Set();
    for (const x of asArr(localStr).concat(asArr(backupStr))) {
      if (!x || typeof x !== "object") continue;
      const id = idOf(x);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(x);
    }
    return out;
  }
  const newsId = x => String(x.id || `${x.src}|${x.k || x.d}|${x.title}`);
  function applyBackup(keys, mode) {
    const local = localKeys(), next = {};
    if (mode === "merge") {
      Object.assign(next, local);
      for (const [k, v] of Object.entries(keys)) {
        if (k === WATCH_KEY && local[k] != null) next[k] = JSON.stringify(mergeList(local[k], v, x => x.kind && x.id != null ? x.kind + "|" + x.id : ""));
        else if (k === NEWS_KEY && local[k] != null) {
          const list = mergeList(local[k], v, newsId);
          list.sort((a, b) => String(b.savedAt || "").localeCompare(String(a.savedAt || "")));
          next[k] = JSON.stringify(list.slice(0, NEWS_MAX));
        } else next[k] = v;
      }
    } else Object.assign(next, keys);
    try {
      if (mode === "replace") Object.keys(local).forEach(k => { if (!(k in next)) localStorage.removeItem(k); });
      for (const [k, v] of Object.entries(next)) if (local[k] !== v) localStorage.setItem(k, v);
    } catch (e) {
      return { ok: false, msg: T("浏览器存储空间不够或被禁用，没能全部写入。", "Browser storage is full or disabled — not everything could be written.") };
    }
    return { ok: true, n: Object.keys(keys).length };
  }

  // ---------- 弹窗 ----------
  let bd = null, modal = null, prevFocus = null, pending = null, reloadTimer = 0;
  const $ = id => modal.querySelector("#" + id);
  const setStatus = (id, msg, kind) => {
    const el = $(id);
    el.className = "bak-status" + (kind ? " is-" + kind : "");
    el.textContent = msg || "";
    el.hidden = !msg;
  };

  function build() {
    bd = document.createElement("div");
    bd.className = "bak-backdrop";
    bd.id = "bakBackdrop";
    bd.hidden = true;
    bd.innerHTML =
      `<div class="bak-modal" id="bakModal" role="dialog" aria-modal="true" aria-labelledby="bakTitle">` +
        `<div class="bak-head"><h2 id="bakTitle">${esc(T("💾 数据备份与恢复", "💾 Backup & Restore"))}</h2>` +
          `<button type="button" class="kbd-x" id="bakCloseBtn" aria-label="${esc(T("关闭", "Close"))}">✕</button></div>` +
        `<div class="bak-body">` +
          `<p class="bak-privacy">🔒 ${esc(T("备份和恢复 100% 在你的浏览器里完成：导出的文件直接存到你的设备，导入时只在本机读取，绝不上传到任何服务器。",
            "Backup and restore happen 100% locally in your browser: the export is saved straight to your device and imports are read on this device only — nothing is ever uploaded to any server."))}</p>` +
          `<section class="bak-sec"><h3>${esc(T("这台设备上保存的内容", "Saved on this device"))}</h3><div id="bakLocal"></div>` +
            `<div class="bak-row"><button type="button" class="bak-btn is-primary" id="bakExportBtn">${esc(T("导出备份 (.json)", "Export Backup (.json)"))}</button></div>` +
            `<p class="bak-status" id="bakExportStatus" role="status" hidden></p></section>` +
          `<section class="bak-sec"><h3>${esc(T("从备份文件恢复", "Restore from a backup"))}</h3>` +
            `<label class="bak-file"><span class="bak-btn">${esc(T("选择备份文件导入", "Import Backup (.json)"))}</span>` +
              `<input type="file" id="bakFile" accept=".json,application/json"><span class="bak-fname" id="bakFname">${esc(T("未选择文件", "No file chosen"))}</span></label>` +
            `<p class="bak-status" id="bakImportStatus" role="status" hidden></p>` +
            `<div id="bakPreview" hidden></div>` +
          `</section>` +
        `</div>` +
      `</div>`;
    document.body.appendChild(bd);
    modal = bd.querySelector("#bakModal");
    bd.addEventListener("mousedown", e => { if (e.target === bd) close(); });
    $("bakCloseBtn").addEventListener("click", close);
    $("bakExportBtn").addEventListener("click", () => { const r = exportBackup(); setStatus("bakExportStatus", r.msg, r.ok ? "ok" : "err"); });
    $("bakFile").addEventListener("change", onFile);
    $("bakPreview").addEventListener("click", e => {
      const b = e.target.closest("[data-bak]");
      if (!b) return;
      if (b.dataset.bak === "reload") { reloadNow(); return; }
      if (!pending) return;
      const r = applyBackup(pending.keys, b.dataset.bak);
      if (!r.ok) { setStatus("bakImportStatus", r.msg, "err"); return; }
      pending = null;
      $("bakFile").disabled = true;
      setStatus("bakImportStatus", "", "");
      $("bakPreview").innerHTML =
        `<div class="bak-toast" role="status">✓ ${esc(b.dataset.bak === "merge" ? T(`已合并导入 ${r.n} 项设置。`, `Merged ${r.n} keys.`) : T(`已覆盖恢复 ${r.n} 项设置。`, `Restored ${r.n} keys (replaced all).`))} ` +
          `${esc(T("马上刷新页面…", "Reloading…"))}</div>` +
        `<div class="bak-row"><button type="button" class="bak-btn is-primary" data-bak="reload">${esc(T("立即刷新", "Reload now"))}</button></div>`;
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(reloadNow, RELOAD_MS);
    });
    document.addEventListener("keydown", onKey, true);
  }
  function reloadNow() { clearTimeout(reloadTimer); location.reload(); }

  function onFile() {
    const input = $("bakFile"), f = input.files && input.files[0], prev = $("bakPreview");
    pending = null;
    prev.hidden = true;
    prev.innerHTML = "";
    setStatus("bakImportStatus", "", "");
    $("bakFname").textContent = f ? f.name : T("未选择文件", "No file chosen");
    if (!f) return;
    if (!/\.json$/i.test(f.name)) { setStatus("bakImportStatus", T("请选择 .json 文件。", "Please choose a .json file."), "err"); input.value = ""; return; }
    if (f.size > MAX_BYTES) { setStatus("bakImportStatus", T("文件太大（超过 5MB），不像本站导出的备份。", "File is too large (over 5 MB) — not a Ge_P backup."), "err"); input.value = ""; return; }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const r = validate(String(reader.result || ""));
      input.value = "";   // 同一个文件可以再选一次
      if (!r.ok) { setStatus("bakImportStatus", r.msg, "err"); return; }
      pending = r;
      let when = "";
      if (r.exportedAt) { const d = new Date(r.exportedAt); if (!isNaN(d)) when = d.toLocaleString(window.GEP && GEP.en ? "en-AU" : "zh-CN"); }
      prev.innerHTML =
        `<p class="bak-ok">✓ ${esc(T("文件有效", "Valid backup"))}${when ? ` · ${esc(T("导出于 ", "exported "))}${esc(when)}` : ""}</p>` +
        summaryHTML(summarize(r.keys)) +
        `<div class="bak-row">` +
          `<button type="button" class="bak-btn is-primary" data-bak="merge">${esc(T("合并导入", "Merge"))}</button>` +
          `<button type="button" class="bak-btn is-danger" data-bak="replace">${esc(T("覆盖恢复", "Replace all"))}</button></div>` +
        `<p class="bak-hint">${esc(T("合并：保留这台设备上备份里没有的设置，自选列表和收藏新闻会去重合并，其他同名设置用备份的。覆盖：先清空这台设备上所有 ge_p_ 设置，再换成备份里的。",
          "Merge keeps settings that aren't in the backup; watchlist and saved news are combined without duplicates, other matching keys take the backup's value. Replace all clears every ge_p_* key on this device first, then restores the backup."))}</p>`;
      prev.hidden = false;
    });
    reader.addEventListener("error", () => { setStatus("bakImportStatus", T("读取文件失败。", "Couldn't read the file."), "err"); input.value = ""; });
    reader.readAsText(f);
  }

  function onKey(e) {
    if (!bd || bd.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === "Tab") {   // 焦点留在弹窗里
      const f = Array.from(modal.querySelectorAll("button:not([disabled]), input:not([disabled])")).filter(el => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function open() {
    if (!bd) build();
    if (!bd.hidden) return;
    prevFocus = document.activeElement;
    pending = null;
    $("bakLocal").innerHTML = summaryHTML(summarize(localKeys()));
    $("bakFile").disabled = false;
    $("bakFname").textContent = T("未选择文件", "No file chosen");
    $("bakPreview").hidden = true;
    $("bakPreview").innerHTML = "";
    setStatus("bakExportStatus", "", "");
    setStatus("bakImportStatus", "", "");
    bd.hidden = false;
    document.body.classList.add("bak-open");
    $("bakCloseBtn").focus();
  }
  function close() {
    if (!bd || bd.hidden) return;
    bd.hidden = true;
    document.body.classList.remove("bak-open");
    if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) {} }
  }

  window.GEPBackup = { open, close, exportBackup, validate, summarize };

  const btn = document.getElementById("backupBtn");
  if (btn) btn.addEventListener("click", open);
})();
