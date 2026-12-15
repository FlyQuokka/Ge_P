// 中英文切换（全站共用）。放置位置：仓库里的 assets/i18n.js
// 每个页面在 <head> 里最先引用它（不要放到页面后面），这样页面显示出来之前语言就已经定好了。
//
// 用哪种语言：
//   网址里有 ?lang=en 或 ?lang=zh（会记住，方便把英文版链接发给别人）
//   → 以前在顶部切换过（记在浏览器里，ge_p_lang）
//   → 浏览器的语言设置里有中文就用中文，否则用英文
//
// 页面里怎么写：
//   · 短文字：<h2 data-en="Monthly median">月度中位价</h2>（英文时整段文字换掉，所以元素里不要再有别的标签）
//   · 带链接、粗体的段落：<p data-l="zh">中文……</p><p data-l="en">English……</p>（只显示当前语言那一段）
//   · 属性：data-en-placeholder、data-en-title、data-en-aria-label、data-en-content（<meta>）
//   · 程序里的文字：T("中文", "English")（不叫 L，因为找房页面的地图库 Leaflet 已经用了 L）
//   · 日期：GEP.fmt.month("2026-10") → "2026 年 10 月" / "Oct 2026"（还有 day、quarter、year、period）
//   每个页面在 </main> 后面调用一次 GEP.applyLang()，把固定的文字换成当前语言。
(function () {
  "use strict";
  const KEY = "ge_p_lang";
  const save = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  const saved = () => { try { const v = localStorage.getItem(KEY); return v === "en" || v === "zh" ? v : null; } catch (e) { return null; } };
  const fromUrl = new URLSearchParams(location.search).get("lang");
  let lang;
  if (fromUrl === "en" || fromUrl === "zh") { lang = fromUrl; save(lang); }
  else {
    const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    lang = saved() || (langs.some(l => /^zh/i.test(l)) ? "zh" : "en");
  }
  const en = lang === "en";
  const root = document.documentElement;
  root.lang = en ? "en-AU" : "zh-CN";
  root.dataset.lang = lang;

  const GEP = (window.GEP = window.GEP || {});

  // 深色 / 浅色：在页面画出来之前定好（不闪）。记在 ge_p_theme；没选过就跟系统
  const THEME_KEY = "ge_p_theme", THEME_BG = { dark: "#131722", light: "#f4f6fa" };
  let theme = null;
  try { const t = localStorage.getItem(THEME_KEY); if (t === "dark" || t === "light") theme = t; } catch (e) {}
  if (!theme) theme = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const paintTheme = t => {
    root.dataset.theme = t;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", THEME_BG[t]);
  };
  paintTheme(theme);
  GEP.theme = theme;
  GEP.isDark = () => root.dataset.theme === "dark";
  GEP.setTheme = mode => {
    if (mode !== "dark" && mode !== "light") return;
    try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
    GEP.theme = mode;
    paintTheme(mode);
    window.dispatchEvent(new CustomEvent("gep:theme", { detail: { theme: mode } }));
  };

  GEP.lang = lang;
  GEP.en = en;
  // T("中文", "English")：按当前语言返回其中一个（没写英文时用中文）
  window.T = (zh, eng) => (en && eng != null ? eng : zh);

  // 切换语言：记住，再重新打开这一页（各页面的设置、候选房源都存在浏览器里，不会丢）
  GEP.setLang = v => {
    if (v === lang || (v !== "en" && v !== "zh")) return;
    save(v);
    const u = new URL(location.href);
    if (u.searchParams.has("lang")) { u.searchParams.set("lang", v); location.replace(u.href); }
    else location.reload();
  };

  // 把网页里固定的文字换成英文（中文是网页本来的文字，不用换）
  GEP.applyLang = (scope = document) => {
    if (!en) return;
    scope.querySelectorAll("[data-en]").forEach(el => { el.textContent = el.getAttribute("data-en"); });
    for (const a of ["placeholder", "title", "aria-label", "content", "alt"])
      scope.querySelectorAll(`[data-en-${a}]`).forEach(el => el.setAttribute(a, el.getAttribute("data-en-" + a)));
  };

  // 日期的写法：中文"2026 年 10 月"，英文"Oct 2026"
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmt = {
    month: m => en ? MON[Number(m.slice(5, 7)) - 1] + " " + m.slice(0, 4) : m.slice(0, 4) + " 年 " + Number(m.slice(5, 7)) + " 月",
    day: d => en ? Number(d.slice(8, 10)) + " " + MON[Number(d.slice(5, 7)) - 1] + " " + d.slice(0, 4)
                 : d.slice(0, 4) + " 年 " + Number(d.slice(5, 7)) + " 月 " + Number(d.slice(8, 10)) + " 日",
    quarter: q => en ? "Q" + q.slice(6) + " " + q.slice(0, 4) : q.replace("-Q", " 年第 ") + " 季度",
    year: y => en ? String(y) : y + " 年",
    period: p => p.length === 4 ? fmt.year(p) : p[5] === "Q" ? fmt.quarter(p) : p.length === 7 ? fmt.month(p) : fmt.day(p),
    monthName: n => MON[n - 1]
  };
  GEP.fmt = fmt;
})();
