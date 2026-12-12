// 全站共用：顶部导航（按 assets/tools.js 的 GEP_PAGES 生成）、图标、标志。
// 放置位置：仓库里的 assets/site.js
//
// 每个页面在 <head> 里先引用 assets/i18n.js（中英文），在 <body> 后面放：
//   <header class="site-header" id="siteHeader" data-page="这一页的 id"></header>
//   <script src="assets/tools.js?v=3"></script>
//   <script src="assets/site.js?v=3"></script>
// header 里原来放的东西（例如黄金石油页的货币选择）会被移到导航栏的右边，旁边是中英文切换。
(function () {
  "use strict";
  const GEP = (window.GEP = window.GEP || {});

  // 线条图标（24×24，颜色跟文字走）
  const ICONS = {
    "house-chart": '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h13V9.6"/><path d="M9.5 17v-2.5M12 17v-4.5M14.5 17v-3.2"/>',
    "search-house": '<path d="M3 11 11 4.5l5.2 4.2"/><path d="M5 9.4V19.5h5"/><circle cx="16.3" cy="15.3" r="3.6"/><path d="m19 18 2.4 2.4"/>',
    "luopan": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21"/><path d="m12 8.2 1.5 3.8-1.5 3.8-1.5-3.8z" fill="currentColor" stroke="none"/>',
    "moon-star": '<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"/><path d="M17 3.2v4M15 5.2h4"/>',
    "gold": '<path d="M3 20 4.6 15h6.8L13 20z"/><path d="M11 20l1.6-5h6.8L21 20z"/><path d="M7 15l1.6-5h6.8L17 15"/>',
    "drop": '<path d="M12 3.5c3.4 4.2 6.2 7.5 6.2 10.8a6.2 6.2 0 0 1-12.4 0c0-3.3 2.8-6.6 6.2-10.8z"/><path d="M9.2 14.6A2.8 2.8 0 0 0 12 17.4"/>',
    "candles": '<path d="M7 3.5v3M7 15.5v5M17 3.5v5.5M17 17v3.5"/><rect x="5" y="6.5" width="4" height="9" rx="1"/><rect x="15" y="9" width="4" height="8" rx="1"/>',
    "twin-lines": '<path d="M3 12.5c2.2-4.6 4.2-4.6 6 0s3.8 4.6 6 0 4-4.6 6-1"/><path d="M3 18.5c2.2-4.6 4.2-4.6 6 0s3.8 4.6 6 0 4-4.6 6-1" opacity=".5"/>',
    "swap": '<path d="M5 8h13.5L15 4.5"/><path d="M19 16H5.5L9 19.5"/>',
    "bond": '<rect x="4.5" y="3.5" width="15" height="17" rx="2"/><path d="M8 7.5h8"/><circle cx="9.3" cy="12.3" r="1.2"/><circle cx="14.7" cy="16.7" r="1.2"/><path d="m15 11.6-6 5.8"/>',
    "percent": '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-7 7"/><circle cx="9" cy="9" r="1.3"/><circle cx="15" cy="15" r="1.3"/>',
    "news": '<rect x="3.5" y="4.5" width="13" height="15" rx="1.6"/><path d="M16.5 8.5h2.5a1.5 1.5 0 0 1 1.5 1.5v7.5a2 2 0 0 1-4 0"/><path d="M7 8.5h6M7 12h6M7 15.5h4"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    "check": '<path d="m5 12.5 4.2 4.2L19 7"/>',
    "alert": '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2M12 16.8v.2"/>'
  };
  GEP.icon = (name, cls) =>
    `<svg class="ic${cls ? " " + cls : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;

  // 网站标志：一条往上走的线（和 assets/favicon.svg 一样）
  GEP.logo = () =>
    '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="gepLogoGrad" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#2a78d6"/><stop offset="1" stop-color="#1baf7a"/></linearGradient></defs>' +
    '<rect width="32" height="32" rx="9" fill="url(#gepLogoGrad)"/>' +
    '<path d="M7.5 20.5l5.2-5.2 4.1 3.4 7.6-8.1" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="24.4" cy="10.6" r="2.3" fill="#fff"/></svg>';

  // 中英文（assets/i18n.js 没加载到时只显示中文）
  const T = window.T || (zh => zh);
  const en = !!GEP.en;

  // 顶部导航：左边网站标志，中间各页面，右边页面自己的控件（例如货币选择）和中英文切换
  const header = document.getElementById("siteHeader");
  if (!header) return;
  const extra = Array.from(header.children);   // 页面自己放在 header 里的控件
  const current = header.dataset.page;
  const links = (window.GEP_PAGES || []).map(p =>
    `<a href="${p.href}"${p.id === current ? ' aria-current="page"' : ""}>${T(p.label, p.label_en)}</a>`).join("");
  header.innerHTML =
    `<div class="site-bar">` +
      `<a class="brand" href="index.html" title="${T("Ge_P 工具箱首页", "Ge_P Toolbox home")}">${GEP.logo()}` +
        `<span class="brand-name">Ge_P<small>${T("工具箱", "Toolbox")}</small></span></a>` +
      `<nav class="site-nav" aria-label="${T("切换页面", "Pages")}">${links}</nav>` +
      `<div class="site-end"><div class="site-slot"></div>` +
        `<div class="lang-switch" role="group" aria-label="${T("语言", "Language")}">` +
          `<button type="button" lang="zh-CN" data-set-lang="zh" aria-pressed="${!en}" title="切换到中文">中文</button>` +
          `<button type="button" lang="en" data-set-lang="en" aria-pressed="${en}" title="Switch to English">EN</button>` +
        `</div></div>` +
    `</div>`;
  header.querySelector(".site-slot").append(...extra);
  header.querySelectorAll("[data-set-lang]").forEach(b => b.addEventListener("click", () => GEP.setLang && GEP.setLang(b.dataset.setLang)));
  // 窄屏或手机上导航可以左右滑：让当前页的按钮露出来，并在两侧加渐隐提示可滚动
  const nav = header.querySelector(".site-nav"), on = nav.querySelector('[aria-current="page"]');
  const syncFade = () => {
    const over = nav.scrollWidth - nav.clientWidth > 2;
    nav.classList.toggle("fade-l", over && nav.scrollLeft > 4);
    nav.classList.toggle("fade-r", over && nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 4);
  };
  if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, on.offsetLeft - nav.offsetLeft - 24);
  syncFade();
  nav.addEventListener("scroll", syncFade, { passive: true });
  window.addEventListener("resize", syncFade, { passive: true });
})();
