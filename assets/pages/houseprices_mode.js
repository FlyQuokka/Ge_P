  // 买 / 租 两个按钮：切换显示、记住选择；页面下面的程序听 hp:mode 事件再去画图
  (function () {
    const root = document.documentElement, btns = document.querySelectorAll("#modeSeg button");
    window.hpShowMode = m => {
      root.dataset.hpMode = m;
      btns.forEach(b => b.setAttribute("aria-pressed", b.dataset.v === m));
      document.title = m === "rent" ? T("Perth 租金监控", "Perth rents") : T("Perth 房价监控", "Perth house prices");
    };
    hpShowMode(root.dataset.hpMode === "rent" ? "rent" : "buy");
    // 切到 m，再通知下面的程序画图。点按钮才记住选择；网址带 #rent / #buy 只是这一次这样看
    const switchTo = (m, save) => {
      if (m === root.dataset.hpMode) return;
      hpShowMode(m);
      if (save) {
        try { localStorage.setItem("ge_p_houseprices", JSON.stringify({ mode: m })); } catch (e) {}
        if (location.hash === "#rent" || location.hash === "#buy" || (m === "rent" && /^#area=/.test(location.hash))) {
          history.replaceState(null, "", location.pathname + location.search);
        }
      }
      window.dispatchEvent(new CustomEvent("hp:mode", { detail: m }));
    };
    btns.forEach(b => b.addEventListener("click", () => switchTo(b.dataset.v, true)));
    // 已经在这页时，网址后面改成 #rent 或 #buy（例如在地址栏里改）也照着切换
    window.addEventListener("hashchange", () => {
      if (location.hash === "#rent" || location.hash === "#buy") switchTo(location.hash.slice(1), false);
    });
  })();
  
